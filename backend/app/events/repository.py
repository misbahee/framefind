from uuid import UUID

from app.events.models import Event, EventMembership
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession


class EventRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_for_user(self, event_id: UUID, user_id: UUID) -> Event | None:
        statement = (
            select(Event)
            .outerjoin(
                EventMembership,
                EventMembership.event_id == Event.id,
            )
            .where(
                Event.id == event_id,
                or_(
                    Event.owner_id == user_id,
                    EventMembership.user_id == user_id,
                ),
            )
        )
        return await self.db.scalar(statement)

    async def find_for_user(self, event_id: UUID, user_id: UUID) -> Event | None:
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
