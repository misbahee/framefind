import httpx
import pytest
from fastapi import FastAPI

from app.core.config import Settings
from app.main import app, create_app


def _client(target_app: FastAPI) -> httpx.AsyncClient:
    """Create an ASGI test client for the given FastAPI application."""
    return httpx.AsyncClient(
        transport=httpx.ASGITransport(app=target_app),
        base_url="http://testserver",
    )


async def test_health_returns_ok_without_auth() -> None:
    """Verify GET /health returns 200 OK without authentication."""
    async with _client(app) as client:
        response = await client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


async def test_cors_allows_configured_origin_and_preflight() -> None:
    """Verify configured origins pass preflight and credentialed CORS requests."""
    cors_app = create_app(cors_origins=["https://framefind.vercel.app"])
    async with _client(cors_app) as client:
        preflight = await client.options(
            "/api/v1/events",
            headers={
                "Origin": "https://framefind.vercel.app",
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "Authorization",
            },
        )
        actual = await client.get(
            "/api/v1/events",
            headers={
                "Origin": "https://framefind.vercel.app",
                "Authorization": "Bearer test-token",
            },
        )

    assert preflight.status_code == 200
    assert preflight.headers.get("access-control-allow-origin") == "https://framefind.vercel.app"
    assert preflight.headers.get("access-control-allow-credentials") == "true"
    assert "authorization" in preflight.headers.get("access-control-allow-headers", "").lower()
    assert actual.headers.get("access-control-allow-origin") == "https://framefind.vercel.app"
    assert actual.headers.get("access-control-allow-credentials") == "true"


async def test_cors_blocks_unconfigured_origin() -> None:
    """Verify unconfigured origins do not receive Access-Control-Allow-Origin."""
    cors_app = create_app(cors_origins=["https://framefind.vercel.app"])
    async with _client(cors_app) as client:
        response = await client.get(
            "/health",
            headers={"Origin": "https://evil.example.com"},
        )

    assert response.status_code == 200
    assert "access-control-allow-origin" not in response.headers


async def test_cors_disabled_when_origins_empty() -> None:
    """Verify no CORS headers are emitted when configured origins are empty."""
    cors_app = create_app(cors_origins=[])
    async with _client(cors_app) as client:
        response = await client.get(
            "/health",
            headers={"Origin": "https://framefind.vercel.app"},
        )

    assert response.status_code == 200
    assert "access-control-allow-origin" not in response.headers


def test_cors_origins_list_parses_and_normalizes_entries() -> None:
    """Verify CORS_ORIGINS splits on commas and strips whitespace and trailing slashes."""
    cfg = Settings(
        DATABASE_URL="postgresql+asyncpg://localhost/test",
        CORS_ORIGINS=" https://framefind.vercel.app/ , https://preview.vercel.app , / , ",
    )

    assert cfg.cors_origins_list == [
        "https://framefind.vercel.app",
        "https://preview.vercel.app",
    ]


def test_cors_origins_list_rejects_wildcard() -> None:
    """Verify wildcard '*' is rejected in CORS_ORIGINS when credentials are enabled."""
    cfg = Settings(
        DATABASE_URL="postgresql+asyncpg://localhost/test",
        CORS_ORIGINS="*",
    )

    with pytest.raises(ValueError, match="Wildcard"):
        _ = cfg.cors_origins_list
