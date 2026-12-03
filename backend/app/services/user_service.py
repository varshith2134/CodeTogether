from app.models.user import User
from app.repositories.user_repo import UserRepository
from app.schemas.user import UserUpdateRequest


class UserService:
    def __init__(self, user_repo: UserRepository):
        self.user_repo = user_repo

    def update_profile(self, user: User, payload: UserUpdateRequest) -> User:
        return self.user_repo.update(
            user,
            name=payload.name,
            avatar_url=payload.avatar_url,
        )
