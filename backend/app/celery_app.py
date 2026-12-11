from celery import Celery

# Register all ORM models so SQLAlchemy mappers (e.g. Event -> User) resolve in worker tasks.
import app.events.models  # noqa: F401
import app.photos.models  # noqa: F401
import app.users.models  # noqa: F401
from app.core.config import settings

celery_app = Celery(
    "framefind",
    broker=settings.BROKER_URL,
    include=[
        "app.photos.tasks",
    ],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Kolkata",
    enable_utc=True,
)
