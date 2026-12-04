from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.users.models import User


class UserRepository:
    """Data-access layer for User records."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_or_create_by_external_auth_id(self, external_auth_id: str) -> User:
        """
        Finds the user by matching the external id if not found it creates a new user.
        """
        statement = select(User).where(User.external_auth_id == external_auth_id)
        user = await self.db.scalar(statement)
        if user is not None:
            return user

        user = User(external_auth_id=external_auth_id)
        self.db.add(user)
        try:
            await self.db.commit()
            await self.db.refresh(user)
            return user
        except IntegrityError as exc:
            await self.db.rollback()
            existing = await self.db.scalar(statement)
            if existing is None:
                raise RuntimeError("Failed to load user after concurrent insert") from exc
            return existing
