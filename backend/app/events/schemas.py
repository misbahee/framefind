from datetime import date
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class EventCreate(BaseModel):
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
    status: str

    model_config = ConfigDict(from_attributes=True)


class EventJoinRequest(BaseModel):
    invitation_token: str


class EventJoinResponse(BaseModel):
    message: str
    event_id: UUID
