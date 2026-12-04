from typing import Protocol

import httpx
from clerk_backend_api import Clerk
from clerk_backend_api.security import AuthenticateRequestOptions

from app.core.config import settings
from app.core.exceptions import AuthenticationError


class TokenVerifier(Protocol):
    """Callable protocol that verifies a Bearer token and returns the external user ID."""

    def __call__(self, token: str) -> str: ...


def verify_clerk_jwt(token: str) -> str:
    """Verify a Clerk Bearer token using the official Clerk SDK and return `sub`."""
    if not settings.CLERK_SECRET_KEY:
        raise AuthenticationError("Clerk secret key is not configured")

    clerk = Clerk(bearer_auth=settings.CLERK_SECRET_KEY)
    request = httpx.Request(
        "GET",
        settings.BACKEND_URL,
        headers={"Authorization": f"Bearer {token}"},
    )
    options = AuthenticateRequestOptions(
        authorized_parties=[settings.FRONTEND_URL] if settings.FRONTEND_URL else None,
    )
    request_state = clerk.authenticate_request(request, options)

    if not request_state.is_signed_in or not request_state.payload:
        raise AuthenticationError("Could not validate credentials")

    sub = request_state.payload.get("sub")
    if not sub or not isinstance(sub, str):
        raise AuthenticationError("Could not validate credentials")

    return sub


def get_token_verifier() -> TokenVerifier:
    """FastAPI dependency returning the active Clerk token verifier."""
    return verify_clerk_jwt
