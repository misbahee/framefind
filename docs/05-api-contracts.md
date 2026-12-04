# FrameFind — API Contracts (v1)

**Base URL:** `/api/v1`  
**Authentication:** `Authorization: Bearer <clerk_jwt>` (Clerk RS256 JWT verified via JWKS). All endpoints below require authentication.  
**Errors:** Domain errors return `{ "detail": "<message>" }` with standard HTTP status codes (`400`, `401`, `403`, `404`, `409`).

---

## 1. Authentication (`/auth`)

### `GET /api/v1/auth/me`
Verifies the Clerk Bearer JWT and performs a Lazy/JIT lookup or creation of the local `User` record from the JWT `sub` claim (`external_auth_id`).

- **Response `200 OK` (`UserResponse`):**
  ```json
  {
    "id": "uuid",
    "external_auth_id": "user_2abc...",
    "created_at": "2026-12-02T09:30:00Z"
  }
  ```

---

## 2. Events (`/events`)

### `POST /api/v1/events`
Creates a new Event owned by the authenticated Organizer (`status: "CREATED"`).

- **Request (`EventCreate`):**
  ```json
  {
    "name": "Convocation 2026",
    "date": "2026-11-28",
    "location": "Main Auditorium",
    "description": "Optional description"
  }
  ```
- **Response `201 Created` (`EventResponse`):**
  ```json
  {
    "id": "uuid",
    "name": "Convocation 2026",
    "date": "2026-11-28",
    "location": "Main Auditorium",
    "description": "Optional description",
    "cover_photo_id": null,
    "cover_url": null,
    "invitation_token": "urlsafe-token",
    "status": "CREATED",
    "is_organizer": true
  }
  ```

### `GET /api/v1/events`
Lists all Events where the authenticated user is either the Organizer or a joined Participant.

- **Response `200 OK`:** `list[EventResponse]`

### `GET /api/v1/events/{event_id}`
Returns details for a single Event if the user is the Organizer or a joined Participant (`404` otherwise).

- **Response `200 OK`:** `EventResponse`

### `PATCH /api/v1/events/{event_id}/cover`
Organizer only. Sets or updates the Event's thumbnail (`cover_photo_id`) to an existing confirmed Photo belonging to that Event (`400` if Photo is `UPLOADING` or belongs to another Event).

- **Request (`EventCoverRequest`):** `{ "photo_id": "uuid" }`
- **Response `200 OK`:** `EventResponse` (with signed `cover_url`)

### `DELETE /api/v1/events/{event_id}`
Organizer only. Deletes all S3/RustFS objects under `events/{event_id}/` and cascades deletion of `FaceEmbedding`, `Photo`, `EventMembership`, and `Event`.

- **Response `204 No Content`** (`403` if not Organizer, `404` if not found)

### `POST /api/v1/events/{event_id}/join`
Joins the authenticated user as a Participant using the Event's `invitation_token`.

- **Request (`EventJoinRequest`):** `{ "invitation_token": "urlsafe-token" }`
- **Response `200 OK` (`EventJoinResponse`):**
  ```json
  {
    "message": "Successfully joined event",
    "event_id": "uuid"
  }
  ```
  *(Errors: `403` invalid invitation token, `404` event not found)*

---

## 3. Invitations (`/invitations`)

### `GET /api/v1/invitations/{invitation_token}`
Requires Clerk auth. Previews Event metadata for an Invitation link and indicates whether the user has already joined.

- **Response `200 OK` (`InvitationResponse`):**
  ```json
  {
    "event_id": "uuid",
    "event_name": "Convocation 2026",
    "date": "2026-11-28",
    "location": "Main Auditorium",
    "description": "Optional description",
    "already_joined": false
  }
  ```

### `GET /api/v1/events/{event_id}/invitation`
Organizer only. Returns the Event's `invitation_token` and shareable frontend URL.

- **Response `200 OK` (`InvitationLinkResponse`):**
  ```json
  {
    "invitation_token": "urlsafe-token",
    "invitation_url": "http://localhost:5173/join/urlsafe-token"
  }
  ```

---

## 4. Photos & Presigned Storage (`/events/{event_id}/photos`, `/photos`)

### `POST /api/v1/events/{event_id}/photos/presign`
Organizer only. Validates filename, MIME type (`image/jpeg`, `image/png`, `image/webp`, `image/heic`), and file size; creates a `Photo` row in `UPLOADING` status; returns a short-lived Presigned `PUT` URL.

- **Request (`PhotoPresignRequest`):**
  ```json
  {
    "filename": "IMG_001.jpg",
    "content_type": "image/jpeg",
    "file_size": 2450120
  }
  ```
- **Response `201 Created` (`PhotoPresignResponse`):**
  ```json
  {
    "photo_id": "uuid",
    "upload_url": "http://localhost:9000/framefind-photos/events/...?X-Amz-Signature=...",
    "expires_in": 300
  }
  ```

### `POST /api/v1/events/{event_id}/photos/{photo_id}/confirm`
Organizer only. Verifies the object exists in S3/RustFS via `head_object` (`400` if missing) and idempotently transitions `Photo.processing_status` from `UPLOADING` to `PENDING`.

- **Response `200 OK` (`PhotoResponse`):**
  ```json
  {
    "id": "uuid",
    "event_id": "uuid",
    "filename": "IMG_001.jpg",
    "mime_type": "image/jpeg",
    "file_size": 2450120,
    "processing_status": "PENDING",
    "url": "http://localhost:9000/framefind-photos/events/...?X-Amz-Signature=..."
  }
  ```

### `GET /api/v1/events/{event_id}/photos`
Organizer or Participant. Lists confirmed Photos belonging to the Event (excludes `UPLOADING`).

- **Response `200 OK`:** `list[PhotoResponse]`

### `GET /api/v1/photos/{photo_id}`
Organizer or Participant. Returns a short-lived Presigned `GET` URL for viewing or downloading the original Photo directly from S3/RustFS.

- **Response `200 OK` (`PhotoUrlResponse`):**
  ```json
  {
    "photo_id": "uuid",
    "filename": "IMG_001.jpg",
    "mime_type": "image/jpeg",
    "url": "http://localhost:9000/framefind-photos/events/...?X-Amz-Signature=...",
    "expires_in": 300
  }
  ```

### `DELETE /api/v1/photos/{photo_id}`
Organizer only. Deletes the S3/RustFS object, removes the `Photo` and its `FaceEmbedding` rows, and reverts `Event.status` from `READY` to `CREATED` if zero `COMPLETED` Photos remain.

- **Response `204 No Content`**

---

## 5. Scanning & Selfie Search

### `POST /api/v1/events/{event_id}/scan`
Organizer only. Claims `PENDING` Photos (and `FAILED` Photos when `?retry_failed=true`), ignores `UPLOADING` Photos, transitions claimed Photos to `PROCESSING`, transitions `CREATED` Events to `PROCESSING` (leaving `READY` Events `READY`), and enqueues Celery tasks.

- **Query params:** `retry_failed: bool = false`
- **Response `202 Accepted` (`ScanResponse`):**
  ```json
  {
    "event_id": "uuid",
    "queued_count": 12,
    "event_status": "PROCESSING"
  }
  ```

### `POST /api/v1/events/{event_id}/search`
Organizer or Participant. Requires `Event.status == "READY"` (`409` otherwise). Accepts a `multipart/form-data` `file` (Selfie), extracts a 512-dim embedding strictly in RAM (never persisted), and returns matching Photos ordered by cosine similarity.

- **Request:** `multipart/form-data` with `file`
- **Response `200 OK` (`SearchResponse`):**
  ```json
  {
    "event_id": "uuid",
    "match_count": 3,
    "matches": [
      {
        "photo_id": "uuid",
        "filename": "IMG_001.jpg",
        "similarity": 0.84,
        "url": "http://localhost:9000/framefind-photos/events/...?X-Amz-Signature=..."
      }
    ]
  }
  ```
