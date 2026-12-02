from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class UserResponse(BaseModel):
    id: UUID
    external_auth_id: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
