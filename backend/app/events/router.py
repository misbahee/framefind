from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, UploadFile, status

from app.auth.dependencies import get_current_user
from app.events.dependencies import get_event_service
from app.events.schemas import (
    EventCoverRequest,
    EventCreateRequest,
    EventJoinRequest,
    EventJoinResponse,
    EventResponse,
)
from app.events.service import EventService
from app.photos.schemas import ScanResponse, SearchResponse
from app.users.models import User

router = APIRouter(
    prefix="/events",
    tags=["Events"],
)


@router.post(
    "",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_event(
    event_data: EventCreateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EventService, Depends(get_event_service)],
):
    return await service.create_event(
        organizer_id=current_user.id,
        event_data=event_data,
    )


@router.get("", response_model=list[EventResponse])
async def list_events(
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EventService, Depends(get_event_service)],
):
    return await service.get_user_events(user_id=current_user.id)


@router.get("/{event_id}", response_model=EventResponse)
async def get_event(
    event_id: UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EventService, Depends(get_event_service)],
):
    return await service.get_user_event(
        event_id=event_id,
        user_id=current_user.id,
    )


@router.patch("/{event_id}/cover", response_model=EventResponse)
async def set_event_cover(
    event_id: UUID,
    cover_data: EventCoverRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EventService, Depends(get_event_service)],
):
    """Set or update an Event's cover Photo (Organizer only)."""
    return await service.set_event_cover(
        event_id=event_id,
        organizer_id=current_user.id,
        photo_id=cover_data.photo_id,
    )


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_event(
    event_id: UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EventService, Depends(get_event_service)],
):
    """Delete an Event, all its S3/RustFS objects, and cascaded DB records."""
    await service.delete_event(
        event_id=event_id,
        organizer_id=current_user.id,
    )


@router.post("/{event_id}/join", response_model=EventJoinResponse)
async def join_event(
    event_id: UUID,
    join_data: EventJoinRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EventService, Depends(get_event_service)],
):
    return await service.join_event(
        event_id=event_id,
        user_id=current_user.id,
        invitation_token=join_data.invitation_token,
    )


@router.post(
    "/{event_id}/scan",
    response_model=ScanResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def scan_event_photos(
    event_id: UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EventService, Depends(get_event_service)],
    retry_failed: bool = False,
):
    return await service.scan_event_photos(
        event_id=event_id,
        organizer_id=current_user.id,
        retry_failed=retry_failed,
    )


@router.post("/{event_id}/search", response_model=SearchResponse)
async def search_event_photos(
    event_id: UUID,
    file: Annotated[UploadFile, File(...)],
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EventService, Depends(get_event_service)],
):
    """Search for matching Event Photos using an ephemeral Selfie."""
    selfie_bytes = await file.read()
    return await service.search_event_photos(
        event_id=event_id,
        user_id=current_user.id,
        selfie_bytes=selfie_bytes,
    )
