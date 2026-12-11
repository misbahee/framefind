from fastapi import APIRouter

from app.core.schemas import HealthResponse

health_router = APIRouter()


@health_router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    """Unauthenticated readiness probe for container health checks."""
    return HealthResponse(status="ok")
