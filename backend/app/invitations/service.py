from uuid import UUID

from app.core.config import settings
from app.core.exceptions import (
    EventNotFoundError,
    InvitationNotFoundError,
    NotEventOrganizerError,
)
from app.invitations.repository import InvitationRepository
from app.invitations.schemas import InvitationLinkResponse, InvitationResponse


class InvitationService:
    """Orchestrates Invitation preview and Organizer link retrieval."""

    def __init__(self, repo: InvitationRepository) -> None:
        self.repo = repo

    async def get_invitation(
        self,
        invitation_token: str,
        user_id: UUID,
    ) -> InvitationResponse:
        """Return Event preview metadata and whether the user has already joined."""
        result = await self.repo.get_by_token_with_membership(invitation_token, user_id)
        if result is None:
            raise InvitationNotFoundError("Invitation not found")
        event, already_joined = result
        return InvitationResponse(
            event_id=event.id,
            event_name=event.name,
            date=event.date,
            location=event.location,
            description=event.description,
            already_joined=already_joined,
        )

    async def get_invitation_link(
        self,
        event_id: UUID,
        organizer_id: UUID,
    ) -> InvitationLinkResponse:
        """Return the Event's invitation_token and shareable frontend URL for the Organizer."""
        event = await self.repo.get_event(event_id)
        if event is None:
            raise EventNotFoundError("Event not found")
        if event.organizer_id != organizer_id:
            raise NotEventOrganizerError(
                "Only the event organizer can view the invitation link"
            )
        base_url = settings.FRONTEND_URL.rstrip("/")
        return InvitationLinkResponse(
            invitation_token=event.invitation_token,
            invitation_url=f"{base_url}/join/{event.invitation_token}",
        )
