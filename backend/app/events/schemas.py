from datetime import date
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from app.events.models import EventStatus


class EventCreateRequest(BaseModel):
    """Request payload for creating a new Event."""

    name: str
    date: date
    location: str | None = None
    description: str | None = None


class EventCoverRequest(BaseModel):
    photo_id: UUID


class EventResponse(BaseModel):
    id: UUID
    name: str
    date: date
    location: str | None
    description: str | None
    cover_photo_id: UUID | None = None
    cover_url: str | None = None
    invitation_token: str
    status: EventStatus
    is_organizer: bool

    model_config = ConfigDict(from_attributes=True)


class EventJoinRequest(BaseModel):
    invitation_token: str


class EventJoinResponse(BaseModel):
    message: str
    event_id: UUID
