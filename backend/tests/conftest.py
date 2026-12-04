import asyncio
import os
from collections.abc import AsyncGenerator
from datetime import UTC, datetime, timedelta
from typing import Any

import boto3
import httpx
import jwt
import pytest
from botocore.config import Config as BotoConfig
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from jwt import PyJWTError
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.auth.clerk import get_token_verifier
from app.core.base import Base
from app.core.config import settings
from app.core.database import get_db
from app.core.exceptions import AuthenticationError
from app.events.models import Event, EventMembership  # noqa: F401
from app.main import app
from app.photos.models import FaceEmbedding, Photo  # noqa: F401
from app.users.models import User  # noqa: F401


def get_test_database_url() -> str:
    return os.getenv("TEST_DATABASE_URL", settings.DATABASE_URL)


def get_test_s3_config() -> dict[str, str]:
    return {
        "endpoint_url": os.getenv("S3_ENDPOINT_URL", "http://localhost:9000"),
        "access_key_id": os.getenv("S3_ACCESS_KEY_ID", "rustfsadmin"),
        "secret_access_key": os.getenv("S3_SECRET_ACCESS_KEY", "rustfsadmin"),
        "bucket_name": os.getenv("TEST_S3_BUCKET_NAME", "framefind-test"),
        "region_name": os.getenv("S3_REGION", "us-east-1"),
    }


@pytest.fixture(scope="session")
def rsa_keypair() -> dict[str, Any]:
    """Generate an ephemeral RSA keypair for signing test Clerk JWTs."""
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    private_pem = private_key.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    ).decode("utf-8")
    public_pem = (
        private_key.public_key()
        .public_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PublicFormat.SubjectPublicKeyInfo,
        )
        .decode("utf-8")
    )
    return {"private_pem": private_pem, "public_pem": public_pem, "kid": "test-key-1"}


@pytest.fixture
def mint_clerk_jwt(rsa_keypair: dict[str, Any]):
    """Return a helper that signs Clerk-shaped RS256 Bearer tokens for tests."""

    def _mint(
        clerk_user_id: str = "user_test_1",
        email: str = "organizer@framefind.test",
        name: str = "Test User",
        image_url: str = "https://example.com/avatar.png",
        expires_minutes: int = 15,
    ) -> str:
        now = datetime.now(UTC)
        payload = {
            "sub": clerk_user_id,
            "email": email,
            "name": name,
            "image_url": image_url,
            "iat": int(now.timestamp()),
            "exp": int((now + timedelta(minutes=expires_minutes)).timestamp()),
        }
        return jwt.encode(
            payload,
            rsa_keypair["private_pem"],
            algorithm="RS256",
            headers={"kid": rsa_keypair["kid"]},
        )

    return _mint


@pytest.fixture(scope="session", autouse=True)
def prepare_test_database() -> None:
    """Reset and create test database tables once per test session."""

    async def _init() -> None:
        engine = create_async_engine(get_test_database_url(), echo=False)
        async with engine.begin() as conn:
            await conn.execute(text("DROP SCHEMA IF EXISTS public CASCADE"))
            await conn.execute(text("CREATE SCHEMA public"))
            await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
            await conn.run_sync(Base.metadata.create_all)
        await engine.dispose()

    asyncio.run(_init())


@pytest.fixture
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    """Provide an isolated AsyncSession rolled back after each test."""
    engine = create_async_engine(get_test_database_url(), echo=False)

    async with engine.connect() as connection:
        transaction = await connection.begin()
        session_maker = async_sessionmaker(
            bind=connection,
            expire_on_commit=False,
            autoflush=False,
            autocommit=False,
        )
        async with session_maker() as session:
            yield session
        await transaction.rollback()

    await engine.dispose()


@pytest.fixture
async def client(
    db_session: AsyncSession,
    rsa_keypair: dict[str, Any],
) -> AsyncGenerator[httpx.AsyncClient, None]:
    """Async HTTP client bound to the FastAPI ASGI app with test DB & Clerk seams."""

    async def _override_get_db() -> AsyncGenerator[AsyncSession, None]:
        yield db_session

    def _override_token_verifier():
        def _verify(token: str) -> str:
            try:
                payload = jwt.decode(
                    token,
                    rsa_keypair["public_pem"],
                    algorithms=["RS256"],
                    options={"verify_aud": False},
                )
            except PyJWTError as exc:
                raise AuthenticationError("Could not validate credentials") from exc

            sub = payload.get("sub")
            if not sub or not isinstance(sub, str):
                raise AuthenticationError("Could not validate credentials")
            return sub

        return _verify

    app.dependency_overrides[get_db] = _override_get_db
    app.dependency_overrides[get_token_verifier] = _override_token_verifier
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()


@pytest.fixture(scope="session")
def s3_client():
    """Real boto3 S3 client pointed at local RustFS for integration tests."""
    cfg = get_test_s3_config()
    return boto3.client(
        "s3",
        endpoint_url=cfg["endpoint_url"],
        aws_access_key_id=cfg["access_key_id"],
        aws_secret_access_key=cfg["secret_access_key"],
        region_name=cfg["region_name"],
        config=BotoConfig(
            signature_version="s3v4",
            s3={"addressing_style": "path"},
        ),
    )


@pytest.fixture
def test_bucket(s3_client) -> str:
    """Ensure the test RustFS bucket exists and clean up objects after each test."""
    bucket = get_test_s3_config()["bucket_name"]
    existing = {b["Name"] for b in s3_client.list_buckets().get("Buckets", [])}
    if bucket not in existing:
        s3_client.create_bucket(Bucket=bucket)

    yield bucket

    listed = s3_client.list_objects_v2(Bucket=bucket)
    objects = [{"Key": obj["Key"]} for obj in listed.get("Contents", [])]
    if objects:
        s3_client.delete_objects(Bucket=bucket, Delete={"Objects": objects})
