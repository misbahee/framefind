from datetime import date
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class EventCreate(BaseModel):
    name: str
    date: date
    location: str | None = None
    description: str | None = None


class EventResponse(BaseModel):
    id: UUID
    name: str
    date: date
    location: str | None
    description: str | None
    drive_folder_id: str
    invitation_token: str
    status: str

    model_config = ConfigDict(from_attributes=True)


class EventJoinResponse(BaseModel):
    message: str
    event_id: UUID


class EventJoinRequest(BaseModel):
    invitation_token: str
