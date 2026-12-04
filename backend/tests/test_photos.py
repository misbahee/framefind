from uuid import UUID, uuid4

import httpx
import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.events.models import Event, EventStatus
from app.photos.dependencies import get_s3_storage
from app.photos.models import FaceEmbedding, Photo, PhotoStatus


async def _create_event(
    client: httpx.AsyncClient,
    token: str,
    name: str = "RustFS Test Event",
) -> str:
    resp = await client.post(
        "/api/v1/events",
        json={"name": name, "date": "2026-08-01"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 201
    return resp.json()["id"]


@pytest.mark.integration
async def test_presign_upload_and_confirm_photo_end_to_end(
    client: httpx.AsyncClient,
    mint_clerk_jwt,
    test_bucket: str,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "S3_BUCKET_NAME", test_bucket)
    organizer_token = mint_clerk_jwt(clerk_user_id="user_photo_organizer")
    headers = {"Authorization": f"Bearer {organizer_token}"}
    event_id = await _create_event(client, organizer_token, "RustFS Upload Gala")

    payload_bytes = b"fake-jpeg-bytes-for-rustfs"
    presign_resp = await client.post(
        f"/api/v1/events/{event_id}/photos/presign",
        json={
            "filename": "IMG_001.jpg",
            "content_type": "image/jpeg",
            "file_size": len(payload_bytes),
        },
        headers=headers,
    )
    assert presign_resp.status_code == 201
    presigned = presign_resp.json()
    photo_id = presigned["photo_id"]
    upload_url = presigned["upload_url"]
    assert presigned["expires_in"] > 0
    assert test_bucket in upload_url

    # Confirming before PUT into RustFS must fail with 400
    missing_confirm = await client.post(
        f"/api/v1/events/{event_id}/photos/{photo_id}/confirm",
        headers=headers,
    )
    assert missing_confirm.status_code == 400

    # Upload real bytes directly to RustFS via Presigned PUT URL
    async with httpx.AsyncClient() as s3_http:
        put_resp = await s3_http.put(
            upload_url,
            content=payload_bytes,
            headers={"Content-Type": "image/jpeg"},
        )
    assert put_resp.status_code in (200, 204)

    # Confirm transitions UPLOADING -> PENDING
    confirm_resp = await client.post(
        f"/api/v1/events/{event_id}/photos/{photo_id}/confirm",
        headers=headers,
    )
    assert confirm_resp.status_code == 200
    confirmed = confirm_resp.json()
    assert confirmed["id"] == photo_id
    assert confirmed["event_id"] == event_id
    assert confirmed["filename"] == "IMG_001.jpg"
    assert confirmed["mime_type"] == "image/jpeg"
    assert confirmed["file_size"] == len(payload_bytes)
    assert confirmed["processing_status"] == "PENDING"

    # Confirming again is idempotent
    repeat_confirm = await client.post(
        f"/api/v1/events/{event_id}/photos/{photo_id}/confirm",
        headers=headers,
    )
    assert repeat_confirm.status_code == 200
    assert repeat_confirm.json()["processing_status"] == "PENDING"


@pytest.mark.integration
async def test_presign_and_confirm_validation_and_authz(
    client: httpx.AsyncClient,
    mint_clerk_jwt,
    test_bucket: str,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "S3_BUCKET_NAME", test_bucket)
    organizer_token = mint_clerk_jwt(clerk_user_id="user_photo_org_2")
    other_token = mint_clerk_jwt(clerk_user_id="user_photo_other_2")
    event_id = await _create_event(client, organizer_token, "Authz Event")

    # Non-organizer rejected with 403 on presign
    forbidden_resp = await client.post(
        f"/api/v1/events/{event_id}/photos/presign",
        json={
            "filename": "IMG_002.jpg",
            "content_type": "image/jpeg",
            "file_size": 100,
        },
        headers={"Authorization": f"Bearer {other_token}"},
    )
    assert forbidden_resp.status_code == 403

    # Unsupported MIME type rejected with 400
    bad_mime_resp = await client.post(
        f"/api/v1/events/{event_id}/photos/presign",
        json={
            "filename": "doc.pdf",
            "content_type": "application/pdf",
            "file_size": 100,
        },
        headers={"Authorization": f"Bearer {organizer_token}"},
    )
    assert bad_mime_resp.status_code == 400

    # Non-positive file size rejected with 400
    bad_size_resp = await client.post(
        f"/api/v1/events/{event_id}/photos/presign",
        json={
            "filename": "IMG_003.jpg",
            "content_type": "image/jpeg",
            "file_size": 0,
        },
        headers={"Authorization": f"Bearer {organizer_token}"},
    )
    assert bad_size_resp.status_code == 400

    # Overlong filename (>255 chars) rejected with 400
    long_name_resp = await client.post(
        f"/api/v1/events/{event_id}/photos/presign",
        json={
            "filename": f"{'a' * 252}.jpg",
            "content_type": "image/jpeg",
            "file_size": 100,
        },
        headers={"Authorization": f"Bearer {organizer_token}"},
    )
    assert long_name_resp.status_code == 400

    # Path traversal / separator in filename rejected with 400
    traversal_resp = await client.post(
        f"/api/v1/events/{event_id}/photos/presign",
        json={
            "filename": "../evil.jpg",
            "content_type": "image/jpeg",
            "file_size": 100,
        },
        headers={"Authorization": f"Bearer {organizer_token}"},
    )
    assert traversal_resp.status_code == 400

    # Non-organizer rejected with 403 on confirm
    forbidden_confirm = await client.post(
        f"/api/v1/events/{event_id}/photos/{uuid4()}/confirm",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    assert forbidden_confirm.status_code == 403

    # Unknown photo_id rejected with 404 on confirm
    missing_photo_confirm = await client.post(
        f"/api/v1/events/{event_id}/photos/{uuid4()}/confirm",
        headers={"Authorization": f"Bearer {organizer_token}"},
    )
    assert missing_photo_confirm.status_code == 404


@pytest.mark.integration
async def test_presign_uses_public_endpoint_url_when_configured(
    client: httpx.AsyncClient,
    mint_clerk_jwt,
    test_bucket: str,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "S3_BUCKET_NAME", test_bucket)
    monkeypatch.setattr(
        settings, "S3_PUBLIC_ENDPOINT_URL", "http://public-s3.example.test:9000"
    )
    get_s3_storage.cache_clear()
    try:
        organizer_token = mint_clerk_jwt(clerk_user_id="user_photo_public_url")
        event_id = await _create_event(client, organizer_token, "Public URL Event")

        resp = await client.post(
            f"/api/v1/events/{event_id}/photos/presign",
            json={
                "filename": "IMG_004.jpg",
                "content_type": "image/jpeg",
                "file_size": 256,
            },
            headers={"Authorization": f"Bearer {organizer_token}"},
        )
        assert resp.status_code == 201
        assert resp.json()["upload_url"].startswith(
            f"http://public-s3.example.test:9000/{test_bucket}/"
        )
    finally:
        get_s3_storage.cache_clear()


@pytest.mark.integration
async def test_authorized_photo_viewing_and_presigned_get_download(
    client: httpx.AsyncClient,
    mint_clerk_jwt,
    test_bucket: str,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify Organizer/Participant can list and download Photos via Presigned GET URL; 403 for outsiders."""
    monkeypatch.setattr(settings, "S3_BUCKET_NAME", test_bucket)
    organizer_token = mint_clerk_jwt(clerk_user_id="user_view_org")
    participant_token = mint_clerk_jwt(clerk_user_id="user_view_part")
    outsider_token = mint_clerk_jwt(clerk_user_id="user_view_outsider")

    org_headers = {"Authorization": f"Bearer {organizer_token}"}
    part_headers = {"Authorization": f"Bearer {participant_token}"}
    outsider_headers = {"Authorization": f"Bearer {outsider_token}"}

    event_resp = await client.post(
        "/api/v1/events",
        json={"name": "Photo View Gala", "date": "2026-11-15"},
        headers=org_headers,
    )
    assert event_resp.status_code == 201
    event_id = event_resp.json()["id"]
    invitation_token = event_resp.json()["invitation_token"]

    payload_bytes = b"real-photo-bytes-for-presigned-get"
    presign_resp = await client.post(
        f"/api/v1/events/{event_id}/photos/presign",
        json={
            "filename": "view_test.jpg",
            "content_type": "image/jpeg",
            "file_size": len(payload_bytes),
        },
        headers=org_headers,
    )
    assert presign_resp.status_code == 201
    photo_id = presign_resp.json()["photo_id"]
    async with httpx.AsyncClient() as s3_http:
        put_resp = await s3_http.put(
            presign_resp.json()["upload_url"],
            content=payload_bytes,
            headers={"Content-Type": "image/jpeg"},
        )
    assert put_resp.status_code in (200, 204)
    confirm_resp = await client.post(
        f"/api/v1/events/{event_id}/photos/{photo_id}/confirm",
        headers=org_headers,
    )
    assert confirm_resp.status_code == 200

    # Participant joins
    join_resp = await client.post(
        f"/api/v1/events/{event_id}/join",
        json={"invitation_token": invitation_token},
        headers=part_headers,
    )
    assert join_resp.status_code == 200

    # Outsider gets 403 on list and photo URL
    assert (
        await client.get(f"/api/v1/events/{event_id}/photos", headers=outsider_headers)
    ).status_code == 403
    assert (
        await client.get(f"/api/v1/photos/{photo_id}", headers=outsider_headers)
    ).status_code == 403

    # Unknown photo_id gets 404
    assert (
        await client.get(f"/api/v1/photos/{uuid4()}", headers=org_headers)
    ).status_code == 404

    # Participant lists photos and downloads original bytes via Presigned GET URL
    list_resp = await client.get(f"/api/v1/events/{event_id}/photos", headers=part_headers)
    assert list_resp.status_code == 200
    assert len(list_resp.json()) == 1
    assert list_resp.json()[0]["id"] == photo_id

    url_resp = await client.get(f"/api/v1/photos/{photo_id}", headers=part_headers)
    assert url_resp.status_code == 200
    body = url_resp.json()
    assert body["photo_id"] == photo_id
    assert body["filename"] == "view_test.jpg"
    assert body["mime_type"] == "image/jpeg"
    assert body["expires_in"] > 0

    async with httpx.AsyncClient() as s3_http:
        download_resp = await s3_http.get(body["url"])
    assert download_resp.status_code == 200
    assert download_resp.content == payload_bytes

    # Organizer can also view photo URL, and S3_PUBLIC_ENDPOINT_URL is honored on GET
    monkeypatch.setattr(
        settings, "S3_PUBLIC_ENDPOINT_URL", "http://public-s3.example.test:9000"
    )
    get_s3_storage.cache_clear()
    try:
        org_url_resp = await client.get(
            f"/api/v1/photos/{photo_id}", headers=org_headers
        )
        assert org_url_resp.status_code == 200
        assert org_url_resp.json()["url"].startswith(
            f"http://public-s3.example.test:9000/{test_bucket}/"
        )
    finally:
        get_s3_storage.cache_clear()


async def _assert_photo_purged(
    db_session: AsyncSession,
    photo_id: str,
) -> None:
    db_session.expire_all()
    assert await db_session.get(Photo, UUID(photo_id)) is None
    emb_rows = (
        await db_session.execute(
            select(FaceEmbedding).where(FaceEmbedding.photo_id == UUID(photo_id))
        )
    ).scalars().all()
    assert emb_rows == []


@pytest.mark.integration
async def test_delete_photo_purges_s3_db_and_reverts_ready_event(
    client: httpx.AsyncClient,
    db_session: AsyncSession,
    test_bucket: str,
    monkeypatch: pytest.MonkeyPatch,
    create_event_with_roles,
    upload_test_photos,
) -> None:
    """Verify Organizer photo deletion purges S3/DB and reverts READY -> CREATED when empty."""
    monkeypatch.setattr(settings, "S3_BUCKET_NAME", test_bucket)
    event_id, org_headers, part_headers, outsider_headers = await create_event_with_roles(
        "user_del_photo", name="Delete Photo Event", date="2026-10-01"
    )

    # Upload and confirm two photos to RustFS
    photo_ids = await upload_test_photos(event_id, org_headers, count=2, prefix="del")

    # Mark both photos COMPLETED with FaceEmbedding rows and Event READY
    object_keys: list[str] = []
    for pid in photo_ids:
        photo = await db_session.get(Photo, UUID(pid))
        assert photo is not None
        photo.processing_status = PhotoStatus.COMPLETED
        object_keys.append(photo.object_key)
        db_session.add(FaceEmbedding(photo_id=photo.id, embedding=[0.1] * 512))
    event = await db_session.get(Event, UUID(event_id))
    assert event is not None
    event.status = EventStatus.READY
    await db_session.commit()

    # Non-organizers (Participant and outsider) receive 403 Forbidden
    assert (
        await client.delete(f"/api/v1/photos/{photo_ids[0]}", headers=part_headers)
    ).status_code == 403
    assert (
        await client.delete(f"/api/v1/photos/{photo_ids[0]}", headers=outsider_headers)
    ).status_code == 403

    # Unknown photo_id returns 404 Not Found
    assert (
        await client.delete(f"/api/v1/photos/{uuid4()}", headers=org_headers)
    ).status_code == 404

    # Delete first photo -> 204, S3 + DB cleaned, Event stays READY (1 COMPLETED photo left)
    del1 = await client.delete(f"/api/v1/photos/{photo_ids[0]}", headers=org_headers)
    assert del1.status_code == 204

    storage = get_s3_storage()
    assert await storage.get_object_metadata(object_keys[0]) is None
    assert await storage.get_object_metadata(object_keys[1]) is not None
    await _assert_photo_purged(db_session, photo_ids[0])

    event_after_1 = await client.get(f"/api/v1/events/{event_id}", headers=org_headers)
    assert event_after_1.status_code == 200
    assert event_after_1.json()["status"] == EventStatus.READY

    # Delete second (last) photo -> 204, S3 + DB cleaned, Event reverts READY -> CREATED
    del2 = await client.delete(f"/api/v1/photos/{photo_ids[1]}", headers=org_headers)
    assert del2.status_code == 204
    assert await storage.get_object_metadata(object_keys[1]) is None
    await _assert_photo_purged(db_session, photo_ids[1])

    event_after_2 = await client.get(f"/api/v1/events/{event_id}", headers=org_headers)
    assert event_after_2.status_code == 200
    assert event_after_2.json()["status"] == EventStatus.CREATED


@pytest.mark.integration
async def test_list_event_photos_includes_presigned_url_only_for_confirmed_photos(
    client: httpx.AsyncClient,
    mint_clerk_jwt,
    test_bucket: str,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Confirmed Photos in GET /events/{id}/photos include presigned GET url."""
    monkeypatch.setattr(settings, "S3_BUCKET_NAME", test_bucket)
    organizer_token = mint_clerk_jwt(clerk_user_id="user_list_url_org")
    headers = {"Authorization": f"Bearer {organizer_token}"}
    event_id = await _create_event(client, organizer_token, "List URL Gala")

    payload_bytes = b"confirmed-photo-bytes"
    presign_confirmed = await client.post(
        f"/api/v1/events/{event_id}/photos/presign",
        json={
            "filename": "confirmed.jpg",
            "content_type": "image/jpeg",
            "file_size": len(payload_bytes),
        },
        headers=headers,
    )
    assert presign_confirmed.status_code == 201
    confirmed_id = presign_confirmed.json()["photo_id"]

    async with httpx.AsyncClient() as s3_http:
        put_resp = await s3_http.put(
            presign_confirmed.json()["upload_url"],
            content=payload_bytes,
            headers={"Content-Type": "image/jpeg"},
        )
    assert put_resp.status_code in (200, 204)

    confirm_resp = await client.post(
        f"/api/v1/events/{event_id}/photos/{confirmed_id}/confirm",
        headers=headers,
    )
    assert confirm_resp.status_code == 200
    assert confirm_resp.json()["url"] is not None

    # Second photo stays UPLOADING (never uploaded or confirmed)
    presign_uploading = await client.post(
        f"/api/v1/events/{event_id}/photos/presign",
        json={
            "filename": "pending_upload.jpg",
            "content_type": "image/jpeg",
            "file_size": 1234,
        },
        headers=headers,
    )
    assert presign_uploading.status_code == 201
    uploading_id = presign_uploading.json()["photo_id"]

    list_resp = await client.get(f"/api/v1/events/{event_id}/photos", headers=headers)
    assert list_resp.status_code == 200
    by_id = {item["id"]: item for item in list_resp.json()}

    assert by_id[confirmed_id]["processing_status"] == PhotoStatus.PENDING
    assert by_id[confirmed_id]["url"] is not None
    async with httpx.AsyncClient() as s3_http:
        download_resp = await s3_http.get(by_id[confirmed_id]["url"])
    assert download_resp.status_code == 200
    assert download_resp.content == payload_bytes

    # UPLOADING photos are excluded from list_for_event
    assert uploading_id not in by_id
