from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.events.models import Event, EventMembership, EventStatus
from app.events.schemas import EventCreateRequest


class EventRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    def _accessible_events_query(self, user_id: UUID):
        return (
            select(Event)
            .outerjoin(
                EventMembership,
                EventMembership.event_id == Event.id,
            )
            .where(
                or_(
                    Event.organizer_id == user_id,
                    EventMembership.user_id == user_id,
                )
            )
        )

    async def get_for_user(self, event_id: UUID, user_id: UUID) -> Event | None:
        statement = self._accessible_events_query(user_id).where(Event.id == event_id)
        return await self.db.scalar(statement)

    async def get_by_id(self, event_id: UUID) -> Event | None:
        """Fetch an Event by ID without membership filtering."""
        return await self.db.get(Event, event_id)

    async def is_member(self, event_id: UUID, user_id: UUID) -> bool:
        statement = select(EventMembership).where(
            EventMembership.event_id == event_id,
            EventMembership.user_id == user_id,
        )
        membership = await self.db.scalar(statement)
        return membership is not None

    async def create_membership(self, event_id: UUID, user_id: UUID) -> EventMembership:
        membership = EventMembership(
            event_id=event_id,
            user_id=user_id,
        )
        self.db.add(membership)
        await self.db.commit()
        await self.db.refresh(membership)

        return membership

    async def create(
        self,
        *,
        organizer_id: UUID,
        event_data: EventCreateRequest,
        invitation_token: str,
        status: EventStatus = EventStatus.CREATED,
    ) -> Event:
        """Insert a new Event row and return the persisted instance."""
        event = Event(
            organizer_id=organizer_id,
            name=event_data.name,
            date=event_data.date,
            location=event_data.location,
            description=event_data.description,
            invitation_token=invitation_token,
            status=status,
        )
        self.db.add(event)
        await self.db.commit()
        await self.db.refresh(event)
        return event

    async def list_for_user(self, user_id: UUID) -> list[Event]:
        """List all Events where the user is Organizer or Participant, newest first."""
        statement = (
            self._accessible_events_query(user_id)
            .distinct()
            .order_by(Event.created_at.desc())
        )
        result = await self.db.scalars(statement)
        return list(result.all())
