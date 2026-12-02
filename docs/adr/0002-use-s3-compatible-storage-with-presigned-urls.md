# Use S3-Compatible Object Storage with Presigned URLs

We are replacing Google Drive storage with S3-compatible object storage (RustFS in local development, AWS S3 in production) accessed directly by clients via presigned URLs.

## Considered Options

- **Google Drive API (Organizer's Drive)**: Avoids cloud storage bills, but couples authentication to Drive OAuth scopes, risks token expiry during background Celery jobs, enforces Drive rate limits, and forces FastAPI to proxy all uploads and image downloads.
- **S3-Compatible Storage with Backend Proxy**: Decouples from Google Drive, but still bottlenecks FastAPI on large binary upload/download streams.
- **S3-Compatible Storage with Presigned PUT/GET URLs (Chosen)**: Organizers upload photos directly to RustFS/S3 via backend-issued presigned PUT URLs (`UPLOADING` → `head_object` verification → `PENDING`), and authorized users view/download photos via short-lived presigned GET URLs.

## Consequences

- Removes `google-api-python-client`, per-user Drive folders (`framefind_folder_id`, `drive_folder_id`), and `drive_file_id` from the domain model in favor of a single bucket (`S3_BUCKET_NAME`) and `object_key` (`events/{event_id}/photos/{photo_id}/{filename}`).
- Local development uses RustFS via `docker-compose.yml` with zero cloud storage cost, using the same `boto3` S3 API as production AWS S3.
- FrameFind now hosts event photographs directly rather than relying on the Organizer's personal Google Drive quota.
