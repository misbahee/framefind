from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.clerk import TokenVerifier, get_token_verifier
from app.auth.service import AuthService
from app.core.database import get_db
from app.core.exceptions import AuthenticationError
from app.users.models import User
from app.users.repository import UserRepository

bearer_scheme = HTTPBearer(auto_error=False)


def get_auth_service(
    db: Annotated[AsyncSession, Depends(get_db)],
    verify_token: Annotated[TokenVerifier, Depends(get_token_verifier)],
) -> AuthService:
    """FastAPI dependency that constructs an AuthService for the request."""
    return AuthService(repo=UserRepository(db), verify_token=verify_token)


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> User:
    """Authenticate the Bearer token and return the current User."""
    if credentials is None or not credentials.credentials:
        raise AuthenticationError("Authentication credentials were not provided")

    return await service.authenticate_bearer_token(credentials.credentials)
