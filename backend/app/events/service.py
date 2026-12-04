import asyncio
import secrets
from uuid import UUID

from app.core.config import settings
from app.core.exceptions import (
    EventNotFoundError,
    EventNotReadyError,
    InvalidInvitationError,
    InvalidSelfieError,
    InvalidUploadError,
    NoPhotoAccessError,
    NotEventOrganizerError,
    SelfieTooLargeError,
)
from app.events.models import Event, EventStatus
from app.events.repository import EventRepository
from app.events.schemas import EventCreateRequest, EventJoinResponse, EventResponse
from app.photos.face_recognition import extract_selfie_embedding
from app.photos.models import PhotoStatus
from app.photos.schemas import ScanResponse, SearchMatch, SearchResponse
from app.photos.tasks import process_photo
from app.storage.s3 import S3Storage


class EventService:
    def __init__(self, repo: EventRepository, storage: S3Storage):
        self.repo = repo
        self.storage = storage

    def _to_response(self, event: Event, user_id: UUID) -> EventResponse:
        cover_url = (
            self.storage.generate_presigned_get_url(event.cover_photo.object_key)
            if event.cover_photo_id is not None and event.cover_photo is not None
            else None
        )
        return EventResponse(
            id=event.id,
            name=event.name,
            date=event.date,
            location=event.location,
            description=event.description,
            cover_photo_id=event.cover_photo_id,
            cover_url=cover_url,
            invitation_token=event.invitation_token,
            status=EventStatus(event.status),
            is_organizer=event.organizer_id == user_id,
        )

    async def create_event(
        self,
        organizer_id: UUID,
        event_data: EventCreateRequest,
    ) -> EventResponse:
        """Create a new Event owned by the authenticated Organizer."""
        event = await self.repo.create(
            organizer_id=organizer_id,
            event_data=event_data,
            invitation_token=secrets.token_urlsafe(32),
            status=EventStatus.CREATED,
        )
        return self._to_response(event, organizer_id)

    async def get_user_events(self, user_id: UUID) -> list[EventResponse]:
        """Finds all events where the user is Organizer or Participant."""
        events = await self.repo.list_for_user(user_id)
        return [self._to_response(event, user_id) for event in events]

    async def get_user_event(self, event_id: UUID, user_id: UUID) -> EventResponse:
        """Returns details for a specific event if the user is Organizer or Participant."""

        event = await self.repo.get_for_user(event_id, user_id)
        if event is None:
            raise EventNotFoundError("Event not found")
        return self._to_response(event, user_id)

    async def join_event(
        self,
        event_id: UUID,
        user_id: UUID,
        invitation_token: str,
    ):
        # 1. Find the event
        event = await self.repo.get_by_id(event_id)

        if event is None:
            raise EventNotFoundError("Event not found")

        # 2. Verify that the invitation token belongs to this event
        if event.invitation_token != invitation_token:
            raise InvalidInvitationError("Invalid invitation token.")

        # 3. Organizer already has access
        if event.organizer_id == user_id:
            return EventJoinResponse(
                message="You are the organizer of this event", event_id=event.id
            )

        # 4. Check whether the user is already a member
        is_member = await self.repo.is_member(event.id, user_id)

        if is_member:
            return EventJoinResponse(message="already_joined", event_id=event.id)

        # 5. Create membership
        await self.repo.create_membership(event.id, user_id)

        return EventJoinResponse(message="Successfully joined event", event_id=event.id)

    async def _require_organizer_event(
        self,
        event_id: UUID,
        organizer_id: UUID,
        message: str,
    ) -> Event:
        event = await self.repo.get_by_id(event_id)
        if event is None:
            raise EventNotFoundError("Event not found")
        if event.organizer_id != organizer_id:
            raise NotEventOrganizerError(message)
        return event

    async def scan_event_photos(
        self,
        event_id: UUID,
        organizer_id: UUID,
        retry_failed: bool = False,
    ) -> ScanResponse:
        """Claim PENDING (and optionally FAILED) Photos and enqueue worker tasks."""
        event = await self._require_organizer_event(
            event_id, organizer_id, "Only the event organizer can scan photos"
        )

        target_statuses: tuple[PhotoStatus, ...] = (
            (PhotoStatus.PENDING, PhotoStatus.FAILED)
            if retry_failed
            else (PhotoStatus.PENDING,)
        )
        claimed_ids = await self.repo.claim_photos_for_scan(event, target_statuses)
        for photo_id in claimed_ids:
            process_photo.delay(str(photo_id))

        return ScanResponse(
            event_id=event_id,
            queued_count=len(claimed_ids),
            event_status=event.status,
        )

    async def search_event_photos(
        self,
        event_id: UUID,
        user_id: UUID,
        selfie_bytes: bytes,
    ) -> SearchResponse:
        """Search READY Event Photos matching an ephemeral Selfie strictly in RAM."""
        event = await self.repo.get_by_id(event_id)
        if event is None:
            raise EventNotFoundError("Event not found")
        if not await self.repo.user_has_access(event_id, user_id):
            raise NoPhotoAccessError("You do not have access to this event")
        if event.status != EventStatus.READY:
            raise EventNotReadyError("Event is not ready for search")

        if not selfie_bytes:
            raise InvalidSelfieError("Selfie file is empty")
        if len(selfie_bytes) > settings.MAX_SELFIE_SIZE:
            raise SelfieTooLargeError("Selfie exceeds maximum allowed size")

        query_embedding = await asyncio.to_thread(
            extract_selfie_embedding, selfie_bytes
        )

        match_rows = await self.repo.search_similar_photos(event_id, query_embedding)
        matches = [
            SearchMatch(
                photo_id=row.photo_id,
                filename=row.filename,
                similarity=row.similarity,
                url=self.storage.generate_presigned_get_url(row.object_key),
            )
            for row in match_rows
        ]
        return SearchResponse(
            event_id=event_id,
            match_count=len(matches),
            matches=matches,
        )

    async def delete_event(self, event_id: UUID, organizer_id: UUID) -> None:
        """Verify Organizer ownership, purge S3 prefix objects, and delete the Event."""
        event = await self._require_organizer_event(
            event_id, organizer_id, "Only the event organizer can delete this event"
        )

        await self.storage.delete_prefix(f"events/{event_id}/")
        await self.repo.delete(event)

    async def set_event_cover(
        self,
        event_id: UUID,
        organizer_id: UUID,
        photo_id: UUID,
    ) -> EventResponse:
        """Set an Event's cover Photo to a confirmed Photo belonging to that Event."""
        event = await self._require_organizer_event(
            event_id, organizer_id, "Only the event organizer can update the cover photo"
        )

        photo = await self.repo.get_photo_for_event(event_id, photo_id)
        if photo is None or photo.processing_status == PhotoStatus.UPLOADING:
            raise InvalidUploadError(
                "Cover photo must be a confirmed photo belonging to this event"
            )

        updated = await self.repo.set_cover_photo(event, photo)
        return self._to_response(updated, organizer_id)
