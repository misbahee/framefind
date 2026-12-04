from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends

from app.auth.dependencies import get_current_user
from app.invitations.dependencies import get_invitation_service
from app.invitations.schemas import InvitationLinkResponse, InvitationResponse
from app.invitations.service import InvitationService
from app.users.models import User

router = APIRouter(tags=["Invitations"])


@router.get(
    "/invitations/{invitation_token}",
    response_model=InvitationResponse,
)
async def get_invitation(
    invitation_token: str,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[InvitationService, Depends(get_invitation_service)],
):
    """Preview Event metadata for an Invitation token."""
    return await service.get_invitation(
        invitation_token=invitation_token,
        user_id=current_user.id,
    )


@router.get(
    "/events/{event_id}/invitation",
    response_model=InvitationLinkResponse,
)
async def get_invitation_link(
    event_id: UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[InvitationService, Depends(get_invitation_service)],
):
    """Return the shareable Invitation link for the Event Organizer."""
    return await service.get_invitation_link(
        event_id=event_id,
        organizer_id=current_user.id,
    )
