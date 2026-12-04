from uuid import UUID

from sqlalchemy import or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.events.models import Event, EventMembership, EventStatus
from app.events.schemas import EventCreateRequest
from app.photos.models import Photo, PhotoStatus
from app.photos.search import SearchMatchRow
from app.photos.search import search_similar_photos as run_similarity_search


class EventRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    def _accessible_events_query(self, user_id: UUID):
        return (
            select(Event)
            .options(selectinload(Event.cover_photo))
            .outerjoin(
                EventMembership,
                (EventMembership.event_id == Event.id)
                & (EventMembership.user_id == user_id),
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

    async def claim_photos_for_scan(
        self,
        event: Event,
        statuses: tuple[PhotoStatus, ...],
    ) -> list[UUID]:
        """Atomically claim scan-eligible Photos, mark PROCESSING, and update Event status."""
        statement = (
            select(Photo.id)
            .where(
                Photo.event_id == event.id,
                Photo.processing_status.in_(statuses),
            )
            .with_for_update(skip_locked=True)
        )
        claimed_ids = list((await self.db.scalars(statement)).all())
        if not claimed_ids:
            return []

        await self.db.execute(
            update(Photo)
            .where(Photo.id.in_(claimed_ids))
            .values(processing_status=PhotoStatus.PROCESSING)
        )
        if event.status == EventStatus.CREATED:
            event.status = EventStatus.PROCESSING

        await self.db.commit()
        await self.db.refresh(event)
        return claimed_ids

    async def user_has_access(self, event_id: UUID, user_id: UUID) -> bool:
        """Return True if user_id is the Event Organizer or a joined Participant."""
        statement = self._accessible_events_query(user_id).where(Event.id == event_id)
        return (await self.db.scalar(statement)) is not None

    async def search_similar_photos(
        self,
        event_id: UUID,
        query_embedding: list[float],
        limit: int = 50,
    ) -> list[SearchMatchRow]:
        """Search COMPLETED Photos in an Event matching query_embedding."""
        return await run_similarity_search(
            self.db,
            event_id=event_id,
            query_embedding=query_embedding,
            limit=limit,
        )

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

    async def delete(self, event: Event) -> None:
        """Delete an Event row and cascade its Photos, FaceEmbeddings, and Memberships."""
        await self.db.delete(event)
        await self.db.commit()

    async def get_photo_for_event(self, event_id: UUID, photo_id: UUID) -> Photo | None:
        """Fetch a Photo belonging to the given Event."""
        statement = select(Photo).where(
            Photo.id == photo_id,
            Photo.event_id == event_id,
        )
        return await self.db.scalar(statement)

    async def set_cover_photo(self, event: Event, photo: Photo) -> Event:
        """Persist Event.cover_photo_id and return the Event with cover_photo loaded."""
        event.cover_photo_id = photo.id
        await self.db.commit()
        statement = (
            select(Event)
            .options(selectinload(Event.cover_photo))
            .where(Event.id == event.id)
        )
        refreshed = await self.db.scalar(statement)
        assert refreshed is not None
        return refreshed
