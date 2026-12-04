from app.celery_app import celery_app
from app.photos.processing import mark_photo_failed, process_single_photo


@celery_app.task(
    bind=True,
    max_retries=2,
    name="app.tasks.photo_tasks.process_photo",
)
def process_photo(self, photo_id: str):
    """Celery task wrapper that processes a single Photo with retries."""
    try:
        process_single_photo(photo_id)

    except Exception as exc:
        if self.request.retries < self.max_retries:
            raise self.retry(
                exc=exc,
                countdown=30 if self.request.retries == 0 else 120,
            ) from exc

        mark_photo_failed(photo_id)
