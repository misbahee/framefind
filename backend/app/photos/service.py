from uuid import UUID, uuid4

from app.core.exceptions import (
    EventNotFoundError,
    InvalidUploadError,
    NoPhotoAccessError,
    NotEventOrganizerError,
    PhotoNotFoundError,
    StorageObjectMissingError,
)
from app.events.models import Event
from app.photos.models import Photo, PhotoStatus
from app.photos.repository import PhotoRepository
from app.photos.schemas import (
    PhotoPresignRequest,
    PhotoPresignResponse,
    PhotoResponse,
    PhotoUrlResponse,
)
from app.storage.s3 import S3Storage

ALLOWED_IMAGE_MIME_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/heic",
}
MAX_PHOTO_FILE_SIZE = 50 * 1024 * 1024
PRESIGN_EXPIRES_IN = 300


class PhotoService:
    """Orchestrates photo upload presigning and confirmation for events."""

    def __init__(self, repo: PhotoRepository, storage: S3Storage) -> None:
        self.repo = repo
        self.storage = storage

    async def _require_organizer_event(
        self, event_id: UUID, organizer_id: UUID
    ) -> Event:
        event = await self.repo.get_event(event_id)
        if event is None:
            raise EventNotFoundError("Event not found")
        if event.organizer_id != organizer_id:
            raise NotEventOrganizerError("Only the event organizer can manage photos")
        return event

    async def presign_upload(
        self,
        event_id: UUID,
        organizer_id: UUID,
        request: PhotoPresignRequest,
    ) -> PhotoPresignResponse:
        """Validate upload metadata, create an UPLOADING Photo row, and return a PUT URL."""
        await self._require_organizer_event(event_id, organizer_id)

        safe_filename = request.filename.strip()
        if (
            not safe_filename
            or "/" in safe_filename
            or "\\" in safe_filename
            or safe_filename in {".", ".."}
        ):
            raise InvalidUploadError("Invalid filename")
        if len(safe_filename) > 255:
            raise InvalidUploadError("Filename is too long")
        if request.content_type not in ALLOWED_IMAGE_MIME_TYPES:
            raise InvalidUploadError("Unsupported content type")
        if request.file_size <= 0 or request.file_size > MAX_PHOTO_FILE_SIZE:
            raise InvalidUploadError("Invalid file size")

        photo_id = uuid4()
        object_key = f"events/{event_id}/photos/{photo_id}/{safe_filename}"
        if len(object_key) > 512:
            raise InvalidUploadError("Object key exceeds maximum length")

        upload_url = self.storage.generate_presigned_put_url(
            object_key=object_key,
            content_type=request.content_type,
            expires_in=PRESIGN_EXPIRES_IN,
        )

        await self.repo.create_uploading_photo(
            photo_id=photo_id,
            event_id=event_id,
            object_key=object_key,
            filename=safe_filename,
            mime_type=request.content_type,
            file_size=request.file_size,
        )

        return PhotoPresignResponse(
            photo_id=photo_id,
            upload_url=upload_url,
            expires_in=PRESIGN_EXPIRES_IN,
        )

    def _to_response(self, photo: Photo) -> PhotoResponse:
        url = self.storage.generate_presigned_get_url(
            object_key=photo.object_key,
            expires_in=PRESIGN_EXPIRES_IN,
        )
        return PhotoResponse(
            id=photo.id,
            event_id=photo.event_id,
            filename=photo.filename,
            mime_type=photo.mime_type,
            file_size=photo.file_size,
            processing_status=PhotoStatus(photo.processing_status),
            url=url,
        )

    async def confirm_upload(
        self,
        event_id: UUID,
        photo_id: UUID,
        organizer_id: UUID,
    ) -> PhotoResponse:
        """Verify the photo exists in S3/RustFS and idempotently transition UPLOADING to PENDING."""
        await self._require_organizer_event(event_id, organizer_id)

        photo = await self.repo.get_for_event(photo_id, event_id)
        if photo is None:
            raise PhotoNotFoundError("Photo not found")

        if photo.processing_status == PhotoStatus.UPLOADING:
            metadata = await self.storage.get_object_metadata(photo.object_key)
            if metadata is None:
                raise StorageObjectMissingError(
                    "Uploaded photo object not found in storage"
                )
            if metadata.get("ContentLength") != photo.file_size:
                raise InvalidUploadError(
                    "Uploaded file size does not match presigned metadata"
                )
            photo = await self.repo.mark_pending(photo)
        elif photo.processing_status != PhotoStatus.PENDING:
            raise InvalidUploadError("Photo cannot be confirmed in its current state")

        return self._to_response(photo)

    async def list_event_photos(
        self,
        event_id: UUID,
        user_id: UUID,
    ) -> list[PhotoResponse]:
        """List Photos for an Event if user_id is Organizer or Participant."""
        event = await self.repo.get_event(event_id)
        if event is None:
            raise EventNotFoundError("Event not found")
        if not await self.repo.user_has_event_access(event_id, user_id):
            raise NoPhotoAccessError("You do not have access to this event's photos")
        photos = await self.repo.list_for_event(event_id)
        return [self._to_response(photo) for photo in photos]

    async def get_photo_url(
        self,
        photo_id: UUID,
        user_id: UUID,
    ) -> PhotoUrlResponse:
        """Return a short-lived Presigned GET URL if user_id has access to the Photo's Event."""
        photo = await self.repo.get_by_id(photo_id)
        if photo is None:
            raise PhotoNotFoundError("Photo not found")
        if photo.processing_status == PhotoStatus.UPLOADING:
            raise InvalidUploadError("Photo upload has not been confirmed")
        if not await self.repo.user_has_event_access(photo.event_id, user_id):
            raise NoPhotoAccessError("You do not have access to this photo")

        url = self.storage.generate_presigned_get_url(
            object_key=photo.object_key,
            expires_in=PRESIGN_EXPIRES_IN,
        )
        return PhotoUrlResponse(
            photo_id=photo.id,
            filename=photo.filename,
            mime_type=photo.mime_type,
            url=url,
            expires_in=PRESIGN_EXPIRES_IN,
        )

    async def delete_photo(self, photo_id: UUID, organizer_id: UUID) -> None:
        """Verify Organizer ownership, delete the S3 object, and purge the Photo row."""
        photo = await self.repo.get_by_id(photo_id)
        if photo is None:
            raise PhotoNotFoundError("Photo not found")
        await self._require_organizer_event(photo.event_id, organizer_id)

        await self.storage.delete_object(photo.object_key)
        await self.repo.delete_photo_and_sync_event_status(photo)
