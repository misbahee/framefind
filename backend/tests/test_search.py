from uuid import UUID, uuid4

import cv2
import httpx
import numpy as np
import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.events.models import Event, EventStatus
from app.photos.models import FaceEmbedding, Photo, PhotoStatus


def _make_jpeg_bytes() -> bytes:
    ok, encoded = cv2.imencode(".jpg", np.zeros((64, 64, 3), dtype=np.uint8))
    assert ok
    return encoded.tobytes()


@pytest.mark.integration
async def test_selfie_search_returns_matches_without_persisting_selfie(
    client: httpx.AsyncClient,
    db_session: AsyncSession,
    mint_clerk_jwt,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify 403 outsider, 409 non-READY, 400 invalid selfie, and RAM-only pgvector search."""
    organizer_token = mint_clerk_jwt(clerk_user_id="user_search_org")
    participant_token = mint_clerk_jwt(clerk_user_id="user_search_part")
    outsider_token = mint_clerk_jwt(clerk_user_id="user_search_outsider")

    org_headers = {"Authorization": f"Bearer {organizer_token}"}
    part_headers = {"Authorization": f"Bearer {participant_token}"}
    outsider_headers = {"Authorization": f"Bearer {outsider_token}"}

    event_resp = await client.post(
        "/api/v1/events",
        json={"name": "Search Gala", "date": "2026-12-01"},
        headers=org_headers,
    )
    assert event_resp.status_code == 201
    event_id = event_resp.json()["id"]
    invitation_token = event_resp.json()["invitation_token"]

    # Participant joins
    join_resp = await client.post(
        f"/api/v1/events/{event_id}/join",
        json={"invitation_token": invitation_token},
        headers=part_headers,
    )
    assert join_resp.status_code == 200

    jpeg_bytes = _make_jpeg_bytes()

    # Outsider gets 403
    forbidden = await client.post(
        f"/api/v1/events/{event_id}/search",
        files={"file": ("selfie.jpg", jpeg_bytes, "image/jpeg")},
        headers=outsider_headers,
    )
    assert forbidden.status_code == 403

    # Non-READY event gets 409
    not_ready = await client.post(
        f"/api/v1/events/{event_id}/search",
        files={"file": ("selfie.jpg", jpeg_bytes, "image/jpeg")},
        headers=part_headers,
    )
    assert not_ready.status_code == 409

    # Mark Event READY and seed 1 matching COMPLETED Photo + 1 non-matching Photo
    event = await db_session.get(Event, UUID(event_id))
    assert event is not None
    event.status = EventStatus.READY

    match_vec = [1.0] + [0.0] * 511
    other_vec = [0.0, 1.0] + [0.0] * 510
    match_photo_id = uuid4()
    other_photo_id = uuid4()
    db_session.add_all(
        [
            Photo(
                id=match_photo_id,
                event_id=UUID(event_id),
                object_key=f"events/{event_id}/photos/{match_photo_id}/match.jpg",
                filename="match.jpg",
                mime_type="image/jpeg",
                file_size=100,
                processing_status=PhotoStatus.COMPLETED,
            ),
            Photo(
                id=other_photo_id,
                event_id=UUID(event_id),
                object_key=f"events/{event_id}/photos/{other_photo_id}/other.jpg",
                filename="other.jpg",
                mime_type="image/jpeg",
                file_size=100,
                processing_status=PhotoStatus.COMPLETED,
            ),
        ]
    )
    await db_session.flush()
    db_session.add_all(
        [
            FaceEmbedding(photo_id=match_photo_id, embedding=match_vec),
            FaceEmbedding(photo_id=other_photo_id, embedding=other_vec),
        ]
    )
    await db_session.commit()

    # Invalid image bytes -> 400
    bad_selfie = await client.post(
        f"/api/v1/events/{event_id}/search",
        files={"file": ("bad.jpg", b"not-an-image", "image/jpeg")},
        headers=part_headers,
    )
    assert bad_selfie.status_code == 400

    # Stub InsightFace embedding extraction to return match_vec in RAM
    monkeypatch.setattr(
        "app.photos.face_recognition.face_recognition_service.extract_embeddings",
        lambda _img: [match_vec],
    )

    search_resp = await client.post(
        f"/api/v1/events/{event_id}/search",
        files={"file": ("selfie.jpg", jpeg_bytes, "image/jpeg")},
        headers=part_headers,
    )
    assert search_resp.status_code == 200
    body = search_resp.json()
    assert body["event_id"] == event_id
    assert body["match_count"] == 1
    assert len(body["matches"]) == 1
    assert body["matches"][0]["photo_id"] == str(match_photo_id)
    assert body["matches"][0]["filename"] == "match.jpg"
    assert body["matches"][0]["similarity"] > 0.99
    match_url = body["matches"][0]["url"]
    assert match_url.startswith("http")
    assert "X-Amz-Signature=" in match_url
    assert str(match_photo_id) in match_url
    assert "match.jpg" in match_url

    # Verify Selfie and query embedding were NEVER persisted
    photo_count = await db_session.scalar(
        select(func.count(Photo.id)).where(Photo.event_id == UUID(event_id))
    )
    emb_count = await db_session.scalar(select(func.count(FaceEmbedding.id)))
    assert photo_count == 2
    assert emb_count == 2
