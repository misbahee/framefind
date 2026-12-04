from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.events.repository import EventRepository
from app.events.service import EventService


def get_event_service(db: Annotated[AsyncSession, Depends(get_db)]) -> EventService:
    return EventService(repo=EventRepository(db))
