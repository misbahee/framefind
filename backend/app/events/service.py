import secrets
from uuid import UUID

from app.core.exceptions import EventNotFoundError, InvalidInvitationError
from app.events.models import Event, EventMembership
from app.events.schemas import EventJoinResponse
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession


class EventService:
    def __init__(self, repo=None):
        self.repo = repo

    async def create_event(
        self,
        db: AsyncSession,
        owner_id,
        name: str,
        date,
        location: str | None,
        description: str | None,
        drive_folder_id: str,
    ):
        event = Event(
            owner_id=owner_id,
            name=name,
            date=date,
            location=location,
            description=description,
            drive_folder_id=drive_folder_id,
            invitation_token=secrets.token_urlsafe(32),
            status="CREATED",
        )

        db.add(event)
        await db.commit()
        await db.refresh(event)

        return event

    async def get_user_events(self, db: AsyncSession, user_id):
        """Finds all the events where the user is owner or member."""

        statement = (
            select(Event)
            .outerjoin(
                EventMembership,
                EventMembership.event_id == Event.id,
            )
            .where(
                or_(
                    Event.owner_id == user_id,
                    EventMembership.user_id == user_id,
                )
            )
            .distinct()
            .order_by(Event.created_at.desc())
        )

        result = await db.scalars(statement)
        return result.all()

    async def get_user_event(self, event_id: UUID, user_id: UUID):
        """Gives details about a specific event if the user is owner or member."""

        event = await self.repo.get_for_user(event_id, user_id)
        if event is None:
            raise EventNotFoundError("Event not found")
        return event

    async def get_invitation_link(
        self,
        db: AsyncSession,
        event_id: UUID,
        user_id: UUID,
    ):
        """Return the invitation token of the event for the owner."""

        statement = select(Event).where(
            Event.id == event_id,
            Event.owner_id == user_id,
        )

        event = await db.scalar(statement)

        if event is None:
            return None

        return event.invitation_token

    async def get_invitation(
        self,
        db: AsyncSession,
        invitation_token: str,
        user_id,
    ):
        """Returns event details for the valid invitation token and the membership status."""

        statement = (
            select(Event, EventMembership)
            .outerjoin(
                EventMembership,
                (EventMembership.event_id == Event.id)
                & (EventMembership.user_id == user_id),
            )
            .where(Event.invitation_token == invitation_token)
        )

        result = (await db.execute(statement)).one_or_none()

        if result is None:
            return None

        event, membership = result

        return {
            "event_id": event.id,
            "event_name": event.name,
            "date": event.date,
            "location": event.location,
            "description": event.description,
            "already_joined": (event.owner_id == user_id or membership is not None),
        }

    async def join_event(
        self,
        event_id: UUID,
        user_id: UUID,
        invitation_token: str,
    ):
        # 1. Find the event
        event = await self.repo.find_for_user(event_id, user_id)

        if event is None:
            raise EventNotFoundError("Event not found")

        # 2. Verify that the invitation token belongs to this event
        if event.invitation_token != invitation_token:
            raise InvalidInvitationError("Invalid invitation token.")

        # 3. Owner already has access
        if event.owner_id == user_id:
            return EventJoinResponse(
                message="You are the organizer of this event", event_id=event.id
            )

        # 4. Check whether the user is already a member
        is_member = await self.repo.is_member(event.id, user_id)

        if is_member:
            return EventJoinResponse(message="already_joined", event_id=event.id)

        # 5. Create membership
        await self.repo.create_membership(event.id, user_id)

        return EventJoinResponse(message="Successfully joined event", event_id=event.id)


event_service = EventService()
