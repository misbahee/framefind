from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth.dependencies import get_current_user
from app.invitations.schemas import InvitationLinkResponse, InvitationResponse
from app.users.models import User

router = APIRouter(tags=["Invitations"])


@router.get(
    "/invitations/{invitation_token}",
    response_model=InvitationResponse,
)
async def get_invitation(
    invitation_token: str,
    current_user: Annotated[User, Depends(get_current_user)],
):
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="Not implemented yet",
    )


@router.get(
    "/events/{event_id}/invitation",
    response_model=InvitationLinkResponse,
)
async def get_invitation_link(
    event_id: UUID,
    current_user: Annotated[User, Depends(get_current_user)],
):
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="Not implemented yet",
    )
