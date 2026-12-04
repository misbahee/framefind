from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.events.repository import EventRepository
from app.events.service import EventService
from app.photos.dependencies import get_s3_storage
from app.storage.s3 import S3Storage


def get_event_service(
    db: Annotated[AsyncSession, Depends(get_db)],
    storage: Annotated[S3Storage, Depends(get_s3_storage)],
) -> EventService:
    """Provide an EventService wired with EventRepository and S3Storage."""
    return EventService(repo=EventRepository(db), storage=storage)
