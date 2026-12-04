import httpx
import pytest
from sqlalchemy import text

from app.core.exceptions import DomainError
from app.main import EXCEPTION_STATUS_MAP, app


def test_all_domain_errors_mapped_in_main() -> None:
    """Ensure every DomainError subclass is explicitly mapped in EXCEPTION_STATUS_MAP."""
    unmapped = [
        exc_cls.__name__
        for exc_cls in DomainError.__subclasses__()
        if exc_cls not in EXCEPTION_STATUS_MAP
    ]
    assert unmapped == []


def test_app_routes_registered() -> None:
    """Smoke check that the FastAPI app initializes and mounts /api/v1 routes."""
    paths = set(app.openapi()["paths"].keys())
    assert any(path.startswith("/api/v1") for path in paths)


def test_clerk_jwt_helper_mints_valid_shape(mint_clerk_jwt) -> None:
    """Smoke check that the test Clerk JWT helper produces a 3-part RS256 token."""
    token = mint_clerk_jwt(clerk_user_id="user_smoke_1")
    assert len(token.split(".")) == 3


@pytest.mark.integration
async def test_postgres_pgvector_and_rustfs_ready(
    client: httpx.AsyncClient,
    db_session,
    s3_client,
    test_bucket: str,
) -> None:
    """Verify Docker Postgres+pgvector, ASGI client, and RustFS bucket work end-to-end."""
    result = await db_session.execute(
        text("SELECT extname FROM pg_extension WHERE extname = 'vector'")
    )
    assert result.scalar_one() == "vector"

    key = "smoke/hello.txt"
    s3_client.put_object(Bucket=test_bucket, Key=key, Body=b"framefind-ok")
    head = s3_client.head_object(Bucket=test_bucket, Key=key)
    assert head["ContentLength"] == 12

    response = await client.get("/docs")
    assert response.status_code == 200
