import httpx
import pytest


@pytest.mark.integration
async def test_auth_me_requires_bearer_token(client: httpx.AsyncClient) -> None:
    response = await client.get("/api/v1/auth/me")
    assert response.status_code == 401


@pytest.mark.integration
async def test_auth_me_rejects_invalid_or_expired_token(
    client: httpx.AsyncClient,
    mint_clerk_jwt,
) -> None:
    bad_resp = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer not-a-real-jwt"},
    )
    assert bad_resp.status_code == 401

    expired_token = mint_clerk_jwt(clerk_user_id="user_expired", expires_minutes=-5)
    exp_resp = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert exp_resp.status_code == 401


@pytest.mark.integration
async def test_auth_me_lazy_creates_and_reuses_user(
    client: httpx.AsyncClient,
    mint_clerk_jwt,
) -> None:
    token = mint_clerk_jwt(clerk_user_id="user_clerk_abc123")
    headers = {"Authorization": f"Bearer {token}"}

    first = await client.get("/api/v1/auth/me", headers=headers)
    assert first.status_code == 200
    body_1 = first.json()
    assert body_1["external_auth_id"] == "user_clerk_abc123"
    assert "id" in body_1
    assert "created_at" in body_1

    second = await client.get("/api/v1/auth/me", headers=headers)
    assert second.status_code == 200
    body_2 = second.json()
    assert body_2["id"] == body_1["id"]
    assert body_2["external_auth_id"] == "user_clerk_abc123"


@pytest.mark.integration
async def test_protected_events_route_rejects_unauthenticated(
    client: httpx.AsyncClient,
) -> None:
    response = await client.get("/api/v1/events")
    assert response.status_code == 401


@pytest.mark.integration
async def test_protected_invitations_route_rejects_unauthenticated(
    client: httpx.AsyncClient,
) -> None:
    response = await client.get("/api/v1/invitations/some-token")
    assert response.status_code == 401
