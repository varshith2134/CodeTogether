from datetime import datetime

from sqlalchemy import DateTime, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, utcnow


class ProblemDifficulty(Base):
    """Cache of slug -> difficulty; the accepted-submission feed omits difficulty."""

    __tablename__ = "problem_difficulties"

    slug: Mapped[str] = mapped_column(String(255), primary_key=True)
    difficulty: Mapped[str] = mapped_column(String(20), nullable=False)
    fetched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
