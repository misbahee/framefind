from uuid import UUID

from pydantic import BaseModel, ConfigDict

from app.photos.models import PhotoStatus


class PhotoPresignRequest(BaseModel):
    filename: str
    content_type: str
    file_size: int


class PhotoPresignResponse(BaseModel):
    photo_id: UUID
    upload_url: str
    expires_in: int


class PhotoResponse(BaseModel):
    id: UUID
    event_id: UUID
    filename: str
    mime_type: str
    file_size: int
    processing_status: PhotoStatus
    url: str

    model_config = ConfigDict(from_attributes=True)


class PhotoUrlResponse(BaseModel):
    photo_id: UUID
    filename: str
    mime_type: str
    url: str
    expires_in: int


class ScanResponse(BaseModel):
    event_id: UUID
    queued_count: int
    event_status: str


class SearchMatch(BaseModel):
    photo_id: UUID
    filename: str
    similarity: float
    url: str


class SearchResponse(BaseModel):
    event_id: UUID
    match_count: int
    matches: list[SearchMatch]
