from app.auth.clerk import TokenVerifier
from app.users.models import User
from app.users.repository import UserRepository


class AuthService:
    def __init__(self, repo: UserRepository, verify_token: TokenVerifier):
        self.repo = repo
        self.verify_token = verify_token

    async def authenticate_bearer_token(self, token: str) -> User:
        external_auth_id = self.verify_token(token)
        return await self.repo.get_or_create_by_external_auth_id(external_auth_id)
