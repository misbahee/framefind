from uuid import UUID

import cv2

from app.core.database_sync import SessionLocal
from app.photos.face_recognition import FaceRecognitionService
from app.photos.image_decoder import decode_image
from app.photos.repository import PhotoWorkerRepository
from app.storage.s3 import S3Storage

face_recognition = FaceRecognitionService()


def process_single_photo(photo_id: str) -> None:
    """Download a Photo from S3/RustFS, extract face embeddings, and transition Event to READY."""
    photo_uuid = UUID(photo_id)

    with SessionLocal() as db:
        target = PhotoWorkerRepository(db).get_processing_target(photo_uuid)
        if target is None:
            return
        object_key, filename = target

    image_bytes = S3Storage().download_bytes(object_key)
    if not image_bytes:
        raise ValueError("Downloaded image is empty")

    image = decode_image(image_bytes)
    if image is None:
        raise ValueError(f"Could not decode image: {filename}")

    image = cv2.cvtColor(image, cv2.COLOR_RGB2BGR)
    embeddings = face_recognition.extract_embeddings(image)

    with SessionLocal() as db:
        PhotoWorkerRepository(db).complete_with_embeddings(photo_uuid, embeddings)


def mark_photo_failed(photo_id: UUID | str) -> None:
    """Mark a Photo as FAILED after worker retries are exhausted."""
    photo_uuid = UUID(str(photo_id))
    with SessionLocal() as db:
        PhotoWorkerRepository(db).mark_failed(photo_uuid)
