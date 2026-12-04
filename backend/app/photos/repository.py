from uuid import UUID

from sqlalchemy import delete, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Session

from app.events.models import Event, EventMembership, EventStatus
from app.photos.models import FaceEmbedding, Photo, PhotoStatus


class PhotoRepository:
    """Data-access layer for Photo records and related Event lookups."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def get_event(self, event_id: UUID) -> Event | None:
        """Fetch an Event by ID."""
        return await self.db.get(Event, event_id)

    async def create_uploading_photo(
        self,
        *,
        photo_id: UUID,
        event_id: UUID,
        object_key: str,
        filename: str,
        mime_type: str,
        file_size: int,
    ) -> Photo:
        """Insert a new Photo row in UPLOADING status."""
        photo = Photo(
            id=photo_id,
            event_id=event_id,
            object_key=object_key,
            filename=filename,
            mime_type=mime_type,
            file_size=file_size,
            processing_status=PhotoStatus.UPLOADING,
        )
        self.db.add(photo)
        await self.db.commit()
        await self.db.refresh(photo)
        return photo

    async def get_for_event(self, photo_id: UUID, event_id: UUID) -> Photo | None:
        """Fetch a Photo belonging to the given Event."""
        statement = select(Photo).where(
            Photo.id == photo_id,
            Photo.event_id == event_id,
        )
        return await self.db.scalar(statement)

    async def mark_pending(self, photo: Photo) -> Photo:
        """Transition a Photo's processing_status to PENDING and persist it."""
        photo.processing_status = PhotoStatus.PENDING
        await self.db.commit()
        await self.db.refresh(photo)
        return photo

    async def get_by_id(self, photo_id: UUID) -> Photo | None:
        """Fetch a Photo by ID."""
        return await self.db.get(Photo, photo_id)

    async def user_has_event_access(self, event_id: UUID, user_id: UUID) -> bool:
        """Return True if user_id is the Event Organizer or a joined Participant."""
        statement = (
            select(Event.id)
            .outerjoin(
                EventMembership,
                (EventMembership.event_id == Event.id)
                & (EventMembership.user_id == user_id),
            )
            .where(
                Event.id == event_id,
                or_(
                    Event.organizer_id == user_id,
                    EventMembership.user_id == user_id,
                ),
            )
        )
        return (await self.db.scalar(statement)) is not None

    async def list_for_event(self, event_id: UUID) -> list[Photo]:
        """List confirmed Photos belonging to an Event, newest first."""
        statement = (
            select(Photo)
            .where(
                Photo.event_id == event_id,
                Photo.processing_status != PhotoStatus.UPLOADING,
            )
            .order_by(Photo.created_at.desc())
        )
        return list((await self.db.scalars(statement)).all())

    async def delete_photo_and_sync_event_status(self, photo: Photo) -> None:
        """Delete a Photo row (cascading FaceEmbeddings) and revert READY -> CREATED if empty."""
        event_id = photo.event_id
        await self.db.delete(photo)
        await self.db.flush()

        remaining_completed = await self.db.scalar(
            select(Photo.id)
            .where(
                Photo.event_id == event_id,
                Photo.processing_status == PhotoStatus.COMPLETED,
            )
            .limit(1)
        )
        if remaining_completed is None:
            event = await self.db.get(Event, event_id)
            if event is not None and event.status == EventStatus.READY:
                event.status = EventStatus.CREATED

        await self.db.commit()


class PhotoWorkerRepository:
    """Synchronous data-access layer for Celery Photo processing tasks."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_processing_target(self, photo_id: UUID) -> tuple[str, str] | None:
        """Return (object_key, filename) if the Photo is currently in PROCESSING state."""
        photo = self.db.get(Photo, photo_id)
        if photo is None or photo.processing_status != PhotoStatus.PROCESSING:
            return None
        return photo.object_key, photo.filename

    def complete_with_embeddings(
        self,
        photo_id: UUID,
        embeddings: list[list[float]],
    ) -> None:
        """Replace FaceEmbeddings, mark Photo COMPLETED, and transition Event to READY."""
        photo = self.db.get(Photo, photo_id)
        if photo is None or photo.processing_status != PhotoStatus.PROCESSING:
            return

        self.db.execute(delete(FaceEmbedding).where(FaceEmbedding.photo_id == photo_id))
        self.db.add_all(
            [
                FaceEmbedding(photo_id=photo_id, embedding=embedding)
                for embedding in embeddings
            ]
        )
        photo.processing_status = PhotoStatus.COMPLETED
        if photo.event.status == EventStatus.PROCESSING:
            photo.event.status = EventStatus.READY
        self.db.commit()

    def mark_failed(self, photo_id: UUID) -> None:
        """Mark a Photo as FAILED after retries are exhausted."""
        photo = self.db.get(Photo, photo_id)
        if photo is not None:
            photo.processing_status = PhotoStatus.FAILED
            self.db.commit()
