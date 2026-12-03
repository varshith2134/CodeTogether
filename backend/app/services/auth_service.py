from app.core.exceptions import ConflictError, UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User
from app.repositories.user_repo import UserRepository
from app.schemas.auth import LoginRequest, RegisterRequest


class AuthService:
    def __init__(self, user_repo: UserRepository):
        self.user_repo = user_repo

    def register(self, payload: RegisterRequest) -> tuple[User, str]:
        existing = self.user_repo.get_by_email(payload.email)
        if existing is not None:
            raise ConflictError("An account with this email already exists.")

        password_hash = hash_password(payload.password)
        user = self.user_repo.create(
            name=payload.name,
            email=payload.email,
            password_hash=password_hash,
        )
        token = create_access_token(str(user.id))
        return user, token

    def login(self, payload: LoginRequest) -> tuple[User, str]:
        user = self.user_repo.get_by_email(payload.email)
        if user is None or not verify_password(payload.password, user.password_hash):
            raise UnauthorizedError("Invalid email or password.")
        token = create_access_token(str(user.id))
        return user, token
