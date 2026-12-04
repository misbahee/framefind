from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.auth.dependencies import get_current_user
from app.photos.dependencies import get_photo_service
from app.photos.schemas import (
    PhotoPresignRequest,
    PhotoPresignResponse,
    PhotoResponse,
    PhotoUrlResponse,
)
from app.photos.service import PhotoService
from app.users.models import User

router = APIRouter(tags=["Photos"])


@router.post(
    "/events/{event_id}/photos/presign",
    response_model=PhotoPresignResponse,
    status_code=status.HTTP_201_CREATED,
)
async def presign_photo_upload(
    event_id: UUID,
    presign_data: PhotoPresignRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[PhotoService, Depends(get_photo_service)],
):
    return await service.presign_upload(
        event_id=event_id,
        organizer_id=current_user.id,
        request=presign_data,
    )


@router.post(
    "/events/{event_id}/photos/{photo_id}/confirm",
    response_model=PhotoResponse,
)
async def confirm_photo_upload(
    event_id: UUID,
    photo_id: UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[PhotoService, Depends(get_photo_service)],
):
    return await service.confirm_upload(
        event_id=event_id,
        photo_id=photo_id,
        organizer_id=current_user.id,
    )


@router.get("/events/{event_id}/photos", response_model=list[PhotoResponse])
async def list_event_photos(
    event_id: UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[PhotoService, Depends(get_photo_service)],
):
    """List confirmed Photos belonging to an Event."""
    return await service.list_event_photos(
        event_id=event_id,
        user_id=current_user.id,
    )


@router.get("/photos/{photo_id}", response_model=PhotoUrlResponse)
async def get_photo_url(
    photo_id: UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[PhotoService, Depends(get_photo_service)],
):
    """Return a short-lived Presigned GET URL for viewing or downloading a Photo."""
    return await service.get_photo_url(
        photo_id=photo_id,
        user_id=current_user.id,
    )


@router.delete("/photos/{photo_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_photo(
    photo_id: UUID,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[PhotoService, Depends(get_photo_service)],
):
    """Delete a Photo from storage and the database (Organizer only)."""
    await service.delete_photo(
        photo_id=photo_id,
        organizer_id=current_user.id,
    )
