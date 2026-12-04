from uuid import uuid4

import cv2
import numpy as np
import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.events.models import Event, EventStatus
from app.photos.models import FaceEmbedding, Photo, PhotoStatus
from app.photos.processing import mark_photo_failed, process_single_photo
from app.users.models import User
from tests.conftest import get_test_database_url


@pytest.mark.integration
def test_process_single_photo_downloads_from_rustfs_and_marks_event_ready(
    s3_client,
    test_bucket: str,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify worker downloads bytes from RustFS, stores embeddings, and marks Event READY."""
    sync_url = get_test_database_url().replace(
        "postgresql+asyncpg://", "postgresql+psycopg://"
    )
    engine = create_engine(sync_url)
    TestSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    monkeypatch.setattr(settings, "S3_BUCKET_NAME", test_bucket)
    monkeypatch.setattr("app.photos.processing.SessionLocal", TestSessionLocal)
    monkeypatch.setattr(
        "app.photos.processing.face_recognition.extract_embeddings",
        lambda _image: [[0.05] * 512],
    )

    ok, encoded = cv2.imencode(".jpg", np.zeros((64, 64, 3), dtype=np.uint8))
    assert ok
    jpeg_bytes = encoded.tobytes()

    user_id = uuid4()
    event_id = uuid4()
    photo_id = uuid4()
    failed_photo_id = uuid4()
    object_key = f"events/{event_id}/photos/{photo_id}/sample.jpg"

    s3_client.put_object(
        Bucket=test_bucket,
        Key=object_key,
        Body=jpeg_bytes,
        ContentType="image/jpeg",
    )

    with TestSessionLocal() as db:
        db.add(User(id=user_id, external_auth_id=f"user_worker_{user_id}"))
        db.add(
            Event(
                id=event_id,
                organizer_id=user_id,
                name="Worker Event",
                date=np.datetime64("2026-10-01").astype("O"),
                invitation_token=f"tok_{event_id}",
                status=EventStatus.PROCESSING,
            )
        )
        db.add_all(
            [
                Photo(
                    id=photo_id,
                    event_id=event_id,
                    object_key=object_key,
                    filename="sample.jpg",
                    mime_type="image/jpeg",
                    file_size=len(jpeg_bytes),
                    processing_status=PhotoStatus.PROCESSING,
                ),
                Photo(
                    id=failed_photo_id,
                    event_id=event_id,
                    object_key=f"events/{event_id}/photos/{failed_photo_id}/bad.jpg",
                    filename="bad.jpg",
                    mime_type="image/jpeg",
                    file_size=10,
                    processing_status=PhotoStatus.PROCESSING,
                ),
            ]
        )
        db.commit()

    try:
        process_single_photo(str(photo_id))
        mark_photo_failed(failed_photo_id)

        with TestSessionLocal() as db:
            photo = db.get(Photo, photo_id)
            failed_photo = db.get(Photo, failed_photo_id)
            event = db.get(Event, event_id)
            embeddings = db.scalars(
                select(FaceEmbedding).where(FaceEmbedding.photo_id == photo_id)
            ).all()

            assert photo is not None
            assert photo.processing_status == PhotoStatus.COMPLETED
            assert len(embeddings) == 1
            assert event is not None
            assert event.status == EventStatus.READY
            assert failed_photo is not None
            assert failed_photo.processing_status == PhotoStatus.FAILED
    finally:
        with TestSessionLocal() as db:
            user = db.get(User, user_id)
            if user is not None:
                db.delete(user)
                db.commit()
        engine.dispose()
