from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Response payload for the readiness health check."""

    status: str
