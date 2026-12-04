from uuid import UUID, uuid4

import httpx
import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.photos.models import Photo, PhotoStatus


async def _create_event(client: httpx.AsyncClient, token: str, name: str) -> str:
    resp = await client.post(
        "/api/v1/events",
        json={"name": name, "date": "2026-09-01"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 201
    return resp.json()["id"]


@pytest.mark.integration
async def test_scan_claims_pending_and_retry_failed_while_ignoring_uploading(
    client: httpx.AsyncClient,
    db_session: AsyncSession,
    mint_clerk_jwt,
    test_bucket: str,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify scan authz, status transitions, UPLOADING ignore, and retry_failed."""
    monkeypatch.setattr(settings, "S3_BUCKET_NAME", test_bucket)
    enqueued_ids: list[str] = []
    monkeypatch.setattr(
        "app.photos.tasks.process_photo.delay",
        lambda photo_id: enqueued_ids.append(photo_id),
    )

    organizer_token = mint_clerk_jwt(clerk_user_id="user_scan_org_1")
    other_token = mint_clerk_jwt(clerk_user_id="user_scan_other_1")
    org_headers = {"Authorization": f"Bearer {organizer_token}"}
    event_id = await _create_event(client, organizer_token, "Scan Gala")

    # 1. Create an unconfirmed UPLOADING photo
    uploading_resp = await client.post(
        f"/api/v1/events/{event_id}/photos/presign",
        json={"filename": "uploading.jpg", "content_type": "image/jpeg", "file_size": 10},
        headers=org_headers,
    )
    assert uploading_resp.status_code == 201
    uploading_id = UUID(uploading_resp.json()["photo_id"])

    # 2. Create and confirm a PENDING photo
    pending_bytes = b"pending-photo-bytes"
    presign_resp = await client.post(
        f"/api/v1/events/{event_id}/photos/presign",
        json={
            "filename": "pending.jpg",
            "content_type": "image/jpeg",
            "file_size": len(pending_bytes),
        },
        headers=org_headers,
    )
    assert presign_resp.status_code == 201
    pending_id = UUID(presign_resp.json()["photo_id"])
    async with httpx.AsyncClient() as s3_http:
        put_resp = await s3_http.put(
            presign_resp.json()["upload_url"],
            content=pending_bytes,
            headers={"Content-Type": "image/jpeg"},
        )
    assert put_resp.status_code in (200, 204)
    confirm_resp = await client.post(
        f"/api/v1/events/{event_id}/photos/{pending_id}/confirm",
        headers=org_headers,
    )
    assert confirm_resp.status_code == 200

    # 3. Insert a FAILED photo directly for retry_failed verification
    failed_id = uuid4()
    db_session.add(
        Photo(
            id=failed_id,
            event_id=UUID(event_id),
            object_key=f"events/{event_id}/photos/{failed_id}/failed.jpg",
            filename="failed.jpg",
            mime_type="image/jpeg",
            file_size=50,
            processing_status=PhotoStatus.FAILED,
        )
    )
    await db_session.commit()

    # Non-organizer cannot trigger scan
    forbidden = await client.post(
        f"/api/v1/events/{event_id}/scan",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    assert forbidden.status_code == 403

    # Default scan (retry_failed=false) claims only PENDING, transitions Event -> PROCESSING
    scan_resp = await client.post(f"/api/v1/events/{event_id}/scan", headers=org_headers)
    assert scan_resp.status_code == 202
    assert scan_resp.json() == {
        "event_id": event_id,
        "queued_count": 1,
        "event_status": "PROCESSING",
    }
    assert enqueued_ids == [str(pending_id)]

    await db_session.refresh(await db_session.get(Photo, uploading_id))
    await db_session.refresh(await db_session.get(Photo, pending_id))
    await db_session.refresh(await db_session.get(Photo, failed_id))
    assert (await db_session.get(Photo, uploading_id)).processing_status == PhotoStatus.UPLOADING
    assert (await db_session.get(Photo, pending_id)).processing_status == PhotoStatus.PROCESSING
    assert (await db_session.get(Photo, failed_id)).processing_status == PhotoStatus.FAILED

    # retry_failed=true claims FAILED, still ignores UPLOADING
    enqueued_ids.clear()
    retry_resp = await client.post(
        f"/api/v1/events/{event_id}/scan?retry_failed=true",
        headers=org_headers,
    )
    assert retry_resp.status_code == 202
    assert retry_resp.json()["queued_count"] == 1
    assert retry_resp.json()["event_status"] == "PROCESSING"
    assert enqueued_ids == [str(failed_id)]
    assert (await db_session.get(Photo, uploading_id)).processing_status == PhotoStatus.UPLOADING
    assert (await db_session.get(Photo, failed_id)).processing_status == PhotoStatus.PROCESSING


@pytest.mark.integration
async def test_scan_keeps_ready_event_in_ready_status(
    client: httpx.AsyncClient,
    db_session: AsyncSession,
    mint_clerk_jwt,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify incremental scan on an already-READY Event keeps Event.status == READY."""
    monkeypatch.setattr("app.photos.tasks.process_photo.delay", lambda photo_id: None)
    organizer_token = mint_clerk_jwt(clerk_user_id="user_scan_ready_org")
    org_headers = {"Authorization": f"Bearer {organizer_token}"}
    event_id = await _create_event(client, organizer_token, "Ready Event")

    from app.events.models import Event, EventStatus

    event = await db_session.get(Event, UUID(event_id))
    assert event is not None
    event.status = EventStatus.READY
    new_photo_id = uuid4()
    db_session.add(
        Photo(
            id=new_photo_id,
            event_id=UUID(event_id),
            object_key=f"events/{event_id}/photos/{new_photo_id}/incremental.jpg",
            filename="incremental.jpg",
            mime_type="image/jpeg",
            file_size=42,
            processing_status=PhotoStatus.PENDING,
        )
    )
    await db_session.commit()

    resp = await client.post(f"/api/v1/events/{event_id}/scan", headers=org_headers)
    assert resp.status_code == 202
    assert resp.json() == {
        "event_id": event_id,
        "queued_count": 1,
        "event_status": "READY",
    }
