from functools import lru_cache
from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.photos.repository import PhotoRepository
from app.photos.service import PhotoService
from app.storage.s3 import S3Storage


@lru_cache(maxsize=1)
def get_s3_storage() -> S3Storage:
    """Return a cached S3Storage adapter instance."""
    return S3Storage()


def get_photo_service(
    db: Annotated[AsyncSession, Depends(get_db)],
    storage: Annotated[S3Storage, Depends(get_s3_storage)],
) -> PhotoService:
    """FastAPI dependency that constructs a PhotoService for the request."""
    return PhotoService(repo=PhotoRepository(db), storage=storage)
