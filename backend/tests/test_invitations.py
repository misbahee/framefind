import httpx
import pytest

from app.core.config import settings


@pytest.mark.integration
async def test_invitation_link_preview_and_participant_join_flow(
    client: httpx.AsyncClient,
    mint_clerk_jwt,
) -> None:
    """Verify Organizer invitation link, Participant preview, join, and non-organizer 403."""
    organizer_token = mint_clerk_jwt(clerk_user_id="user_inv_org")
    participant_token = mint_clerk_jwt(clerk_user_id="user_inv_part")
    org_headers = {"Authorization": f"Bearer {organizer_token}"}
    part_headers = {"Authorization": f"Bearer {participant_token}"}

    event_resp = await client.post(
        "/api/v1/events",
        json={"name": "Invite Gala", "date": "2026-11-01", "location": "Hall B"},
        headers=org_headers,
    )
    assert event_resp.status_code == 201
    event_id = event_resp.json()["id"]

    # Non-organizer cannot fetch invitation link
    forbidden_link = await client.get(
        f"/api/v1/events/{event_id}/invitation",
        headers=part_headers,
    )
    assert forbidden_link.status_code == 403

    # Organizer gets invitation_token and shareable URL
    link_resp = await client.get(
        f"/api/v1/events/{event_id}/invitation",
        headers=org_headers,
    )
    assert link_resp.status_code == 200
    link_data = link_resp.json()
    invitation_token = link_data["invitation_token"]
    assert link_data["invitation_url"] == f"{settings.FRONTEND_URL}/join/{invitation_token}"

    # Unknown token returns 404
    missing_preview = await client.get(
        "/api/v1/invitations/nonexistent-token",
        headers=part_headers,
    )
    assert missing_preview.status_code == 404

    # Participant previews invitation before joining
    preview_before = await client.get(
        f"/api/v1/invitations/{invitation_token}",
        headers=part_headers,
    )
    assert preview_before.status_code == 200
    assert preview_before.json()["event_id"] == event_id
    assert preview_before.json()["event_name"] == "Invite Gala"
    assert preview_before.json()["already_joined"] is False

    # Participant joins event
    join_resp = await client.post(
        f"/api/v1/events/{event_id}/join",
        json={"invitation_token": invitation_token},
        headers=part_headers,
    )
    assert join_resp.status_code == 200
    assert join_resp.json()["event_id"] == event_id

    # Preview now shows already_joined=True and GET /events lists event with is_organizer=False
    preview_after = await client.get(
        f"/api/v1/invitations/{invitation_token}",
        headers=part_headers,
    )
    assert preview_after.status_code == 200
    assert preview_after.json()["already_joined"] is True

    events_resp = await client.get("/api/v1/events", headers=part_headers)
    assert events_resp.status_code == 200
    assert len(events_resp.json()) == 1
    assert events_resp.json()[0]["id"] == event_id
    assert events_resp.json()[0]["is_organizer"] is False
