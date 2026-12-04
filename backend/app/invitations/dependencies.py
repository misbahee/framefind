from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.invitations.repository import InvitationRepository
from app.invitations.service import InvitationService


def get_invitation_service(
    db: Annotated[AsyncSession, Depends(get_db)],
) -> InvitationService:
    """FastAPI dependency that constructs an InvitationService for the request."""
    return InvitationService(repo=InvitationRepository(db))
