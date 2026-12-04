from uuid import uuid4

import httpx
import pytest

from app.core.config import settings
from app.photos.dependencies import get_s3_storage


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
