from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.photos.models import FaceEmbedding, Photo, PhotoStatus
from app.photos.schemas import SearchMatch


async def search_similar_photos(
    db: AsyncSession,
    event_id: UUID,
    query_embedding: list[float],
    limit: int = 50,
) -> list[SearchMatch]:
    """Return COMPLETED Photos in event_id matching query_embedding by cosine similarity."""
    distance = FaceEmbedding.embedding.cosine_distance(query_embedding)
    max_distance = 1.0 - settings.SIMILARITY_THRESHOLD

    stmt = (
        select(
            Photo.id,
            Photo.filename,
            func.min(distance).label("distance"),
        )
        .join(FaceEmbedding, FaceEmbedding.photo_id == Photo.id)
        .where(
            Photo.event_id == event_id,
            Photo.processing_status == PhotoStatus.COMPLETED,
            distance <= max_distance,
        )
        .group_by(Photo.id, Photo.filename)
        .order_by(func.min(distance))
        .limit(limit)
    )

    rows = (await db.execute(stmt)).all()
    return [
        SearchMatch(
            photo_id=row.id,
            filename=row.filename,
            similarity=1.0 - float(row.distance),
        )
        for row in rows
    ]
