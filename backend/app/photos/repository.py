from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.events.models import Event
from app.photos.models import Photo, PhotoStatus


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
