from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.events.models import Event, EventMembership


class InvitationRepository:
    """Data-access layer for Invitation lookups and membership checks."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def get_event(self, event_id: UUID) -> Event | None:
        """Fetch an Event by ID."""
        return await self.db.get(Event, event_id)

    async def get_by_token_with_membership(
        self,
        invitation_token: str,
        user_id: UUID,
    ) -> tuple[Event, bool] | None:
        """Fetch an Event by invitation_token and whether user_id is already a Participant."""
        statement = (
            select(Event, EventMembership.id)
            .outerjoin(
                EventMembership,
                (EventMembership.event_id == Event.id)
                & (EventMembership.user_id == user_id),
            )
            .where(Event.invitation_token == invitation_token)
        )
        row = (await self.db.execute(statement)).one_or_none()
        if row is None:
            return None
        event, membership_id = row
        return event, (event.organizer_id == user_id or membership_id is not None)
