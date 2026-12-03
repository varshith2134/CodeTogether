"""Add problem difficulty cache

Revision ID: 20261203_0001
Revises: 20261202_0001
Create Date: 2026-12-03 14:40:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261203_0001"
down_revision: Union[str, None] = "20261202_0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "problem_difficulties",
        sa.Column("slug", sa.String(length=255), primary_key=True),
        sa.Column("difficulty", sa.String(length=20), nullable=False),
        sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("problem_difficulties")
