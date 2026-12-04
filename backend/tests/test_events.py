from uuid import UUID, uuid4

import httpx
import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.events.models import Event, EventMembership
from app.photos.dependencies import get_s3_storage
from app.photos.models import FaceEmbedding, Photo


@pytest.mark.integration
async def test_create_and_list_events_for_organizer(
    client: httpx.AsyncClient,
    mint_clerk_jwt,
) -> None:
    organizer_token = mint_clerk_jwt(clerk_user_id="user_organizer_1")
    other_token = mint_clerk_jwt(clerk_user_id="user_other_1")

    payload = {
        "name": "Summer Gala 2026",
        "date": "2026-07-15",
        "location": "Main Hall",
        "description": "Annual photography showcase",
    }

    create_resp = await client.post(
        "/api/v1/events",
        json=payload,
        headers={"Authorization": f"Bearer {organizer_token}"},
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["name"] == payload["name"]
    assert created["date"] == payload["date"]
    assert created["location"] == payload["location"]
    assert created["description"] == payload["description"]
    assert created["status"] == "CREATED"
    assert created["cover_photo_id"] is None
    assert created["cover_url"] is None
    assert created["invitation_token"]
    assert created["is_organizer"] is True

    list_resp = await client.get(
        "/api/v1/events",
        headers={"Authorization": f"Bearer {organizer_token}"},
    )
    assert list_resp.status_code == 200
    events = list_resp.json()
    assert len(events) == 1
    assert events[0]["id"] == created["id"]
    assert events[0]["is_organizer"] is True

    other_list_resp = await client.get(
        "/api/v1/events",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    assert other_list_resp.status_code == 200
    assert other_list_resp.json() == []

    detail_resp = await client.get(
        f"/api/v1/events/{created['id']}",
        headers={"Authorization": f"Bearer {organizer_token}"},
    )
    assert detail_resp.status_code == 200
    assert detail_resp.json()["id"] == created["id"]
    assert detail_resp.json()["is_organizer"] is True


@pytest.mark.integration
async def test_delete_event_cascades_db_and_deletes_s3_prefix(
    client: httpx.AsyncClient,
    db_session: AsyncSession,
    test_bucket: str,
    monkeypatch: pytest.MonkeyPatch,
    create_event_with_roles,
    upload_test_photos,
) -> None:
    """Verify Organizer event deletion removes all S3 prefix objects and cascades DB rows."""
    monkeypatch.setattr(settings, "S3_BUCKET_NAME", test_bucket)
    event_id, org_headers, part_headers, outsider_headers = await create_event_with_roles(
        "user_del_event", name="Cascade Delete Event", date="2026-11-01"
    )

    photo_ids = await upload_test_photos(event_id, org_headers, count=2, prefix="ev_del")

    object_keys: list[str] = []
    for pid in photo_ids:
        photo = await db_session.get(Photo, UUID(pid))
        assert photo is not None
        object_keys.append(photo.object_key)
        db_session.add(FaceEmbedding(photo_id=photo.id, embedding=[0.2] * 512))
    await db_session.commit()

    # Non-organizers receive 403 Forbidden
    assert (
        await client.delete(f"/api/v1/events/{event_id}", headers=part_headers)
    ).status_code == 403
    assert (
        await client.delete(f"/api/v1/events/{event_id}", headers=outsider_headers)
    ).status_code == 403

    # Unknown event_id returns 404 Not Found
    assert (
        await client.delete(f"/api/v1/events/{uuid4()}", headers=org_headers)
    ).status_code == 404

    # Organizer deletes the Event -> 204 No Content
    del_resp = await client.delete(f"/api/v1/events/{event_id}", headers=org_headers)
    assert del_resp.status_code == 204

    # All S3 objects under events/{event_id}/ are removed
    storage = get_s3_storage()
    for key in object_keys:
        assert await storage.get_object_metadata(key) is None

    # DB rows (Event, EventMembership, Photo, FaceEmbedding) are cascaded/removed
    db_session.expire_all()
    assert await db_session.get(Event, UUID(event_id)) is None
    assert (
        await db_session.execute(
            select(EventMembership).where(EventMembership.event_id == UUID(event_id))
        )
    ).scalars().all() == []
    assert (
        await db_session.execute(
            select(Photo).where(Photo.event_id == UUID(event_id))
        )
    ).scalars().all() == []
    assert (
        await db_session.execute(
            select(FaceEmbedding).where(
                FaceEmbedding.photo_id.in_([UUID(pid) for pid in photo_ids])
            )
        )
    ).scalars().all() == []

    # Subsequent GET returns 404
    assert (
        await client.get(f"/api/v1/events/{event_id}", headers=org_headers)
    ).status_code == 404


@pytest.mark.integration
async def test_set_event_cover_validation_and_signed_url(
    client: httpx.AsyncClient,
    mint_clerk_jwt,
    test_bucket: str,
    monkeypatch: pytest.MonkeyPatch,
    upload_test_photos,
) -> None:
    """Verify Organizer can set Event cover to a confirmed Photo and receive a signed URL."""
    monkeypatch.setattr(settings, "S3_BUCKET_NAME", test_bucket)
    org_token = mint_clerk_jwt(clerk_user_id="user_cover_org")
    part_token = mint_clerk_jwt(clerk_user_id="user_cover_part")
    outsider_token = mint_clerk_jwt(clerk_user_id="user_cover_out")
    org_headers = {"Authorization": f"Bearer {org_token}"}
    part_headers = {"Authorization": f"Bearer {part_token}"}
    outsider_headers = {"Authorization": f"Bearer {outsider_token}"}

    ev1_resp = await client.post(
        "/api/v1/events",
        json={"name": "Cover Event 1", "date": "2026-12-01"},
        headers=org_headers,
    )
    assert ev1_resp.status_code == 201
    ev1_id = ev1_resp.json()["id"]
    inv1_token = ev1_resp.json()["invitation_token"]

    ev2_resp = await client.post(
        "/api/v1/events",
        json={"name": "Cover Event 2", "date": "2026-12-02"},
        headers=org_headers,
    )
    assert ev2_resp.status_code == 201
    ev2_id = ev2_resp.json()["id"]

    join_resp = await client.post(
        f"/api/v1/events/{ev1_id}/join",
        json={"invitation_token": inv1_token},
        headers=part_headers,
    )
    assert join_resp.status_code == 200

    # Presign an unconfirmed (UPLOADING) photo on event 1
    uploading_presign = await client.post(
        f"/api/v1/events/{ev1_id}/photos/presign",
        json={"filename": "unconfirmed.jpg", "content_type": "image/jpeg", "file_size": 16},
        headers=org_headers,
    )
    assert uploading_presign.status_code == 201
    uploading_photo_id = uploading_presign.json()["photo_id"]

    # Confirm 1 photo on event 1 and 1 photo on event 2
    ev1_photo_id = (await upload_test_photos(ev1_id, org_headers, count=1, prefix="c1"))[0]
    ev2_photo_id = (await upload_test_photos(ev2_id, org_headers, count=1, prefix="c2"))[0]

    # Non-organizers receive 403 Forbidden
    assert (
        await client.patch(
            f"/api/v1/events/{ev1_id}/cover",
            json={"photo_id": ev1_photo_id},
            headers=part_headers,
        )
    ).status_code == 403
    assert (
        await client.patch(
            f"/api/v1/events/{ev1_id}/cover",
            json={"photo_id": ev1_photo_id},
            headers=outsider_headers,
        )
    ).status_code == 403

    # Unknown event returns 404 Not Found
    assert (
        await client.patch(
            f"/api/v1/events/{uuid4()}/cover",
            json={"photo_id": ev1_photo_id},
            headers=org_headers,
        )
    ).status_code == 404

    # UPLOADING, foreign, or unknown photo returns 400 Bad Request
    for bad_photo_id in (uploading_photo_id, ev2_photo_id, str(uuid4())):
        bad_resp = await client.patch(
            f"/api/v1/events/{ev1_id}/cover",
            json={"photo_id": bad_photo_id},
            headers=org_headers,
        )
        assert bad_resp.status_code == 400

    # Valid confirmed photo sets cover_photo_id and returns a downloadable cover_url
    ok_resp = await client.patch(
        f"/api/v1/events/{ev1_id}/cover",
        json={"photo_id": ev1_photo_id},
        headers=org_headers,
    )
    assert ok_resp.status_code == 200
    body = ok_resp.json()
    assert body["cover_photo_id"] == ev1_photo_id
    assert body["cover_url"] is not None

    async with httpx.AsyncClient() as s3_http:
        dl = await s3_http.get(body["cover_url"])
    assert dl.status_code == 200
    assert dl.content == b"fake-jpeg-bytes!"

    # GET event & list events also include signed cover_url
    get_resp = await client.get(f"/api/v1/events/{ev1_id}", headers=part_headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["cover_photo_id"] == ev1_photo_id
    assert get_resp.json()["cover_url"] is not None
