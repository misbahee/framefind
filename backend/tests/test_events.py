import httpx
import pytest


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
