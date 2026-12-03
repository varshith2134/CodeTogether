import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.user import User


class UserRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, user_id: uuid.UUID) -> User | None:
        stmt = select(User).options(joinedload(User.leetcode_profile)).where(User.id == user_id)
        return self.db.scalar(stmt)

    def get_by_email(self, email: str) -> User | None:
        stmt = (
            select(User)
            .options(joinedload(User.leetcode_profile))
            .where(User.email == email.strip().lower())
        )
        return self.db.scalar(stmt)

    def create(self, *, name: str, email: str, password_hash: str) -> User:
        user = User(
            name=name.strip(),
            email=email.strip().lower(),
            password_hash=password_hash,
        )
        self.db.add(user)
        self.db.flush()
        self.db.refresh(user)
        return user

    def update(self, user: User, *, name: str | None = None, avatar_url: str | None = None) -> User:
        if name is not None:
            user.name = name.strip()
        if avatar_url is not None:
            user.avatar_url = avatar_url.strip() or None
        self.db.add(user)
        self.db.flush()
        return user
