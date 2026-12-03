"""Initial CodeTogether schema

Revision ID: 20261202_0001
Revises:
Create Date: 2026-12-02 22:30:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20261202_0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("avatar_url", sa.String(length=500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "leetcode_profiles",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
            unique=True,
        ),
        sa.Column("username", sa.String(length=100), nullable=False),
        sa.Column("profile_url", sa.String(length=500), nullable=False),
        sa.Column("last_synced_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("sync_status", sa.String(length=32), nullable=False),
        sa.Column("last_sync_error", sa.Text(), nullable=True),
        sa.Column("submission_window_start", sa.DateTime(timezone=True), nullable=True),
        sa.Column("calendar_json", sa.JSON(), nullable=True),
    )
    op.create_index("ix_leetcode_profiles_username", "leetcode_profiles", ["username"], unique=True)

    op.create_table(
        "groups",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column(
            "owner_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("invite_code_hash", sa.String(length=255), nullable=True),
        sa.Column("timezone", sa.String(length=64), nullable=False),
        sa.Column("weekly_target", sa.Integer(), nullable=False, server_default="5"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "group_members",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "group_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("groups.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("role", sa.String(length=20), nullable=False),
        sa.Column("joined_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("group_id", "user_id", name="uq_group_members_group_user"),
    )
    op.create_index("ix_group_members_group_id", "group_members", ["group_id"])
    op.create_index("ix_group_members_user_id", "group_members", ["user_id"])

    op.create_table(
        "invitations",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "group_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("groups.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "created_by",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("code_hash", sa.String(length=128), nullable=False),
        sa.Column("code_prefix", sa.String(length=16), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("max_uses", sa.Integer(), nullable=True),
        sa.Column("use_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_invitations_group_id", "invitations", ["group_id"])
    op.create_index("ix_invitations_code_hash", "invitations", ["code_hash"], unique=True)

    op.create_table(
        "stats_snapshots",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("total_solved", sa.Integer(), nullable=False),
        sa.Column("easy_solved", sa.Integer(), nullable=False),
        sa.Column("medium_solved", sa.Integer(), nullable=False),
        sa.Column("hard_solved", sa.Integer(), nullable=False),
        sa.Column("contest_rating", sa.Float(), nullable=True),
        sa.Column("captured_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_stats_snapshots_user_id", "stats_snapshots", ["user_id"])
    op.create_index("ix_stats_snapshots_captured_at", "stats_snapshots", ["captured_at"])

    op.create_table(
        "accepted_submissions",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("submission_id", sa.String(length=128), nullable=True),
        sa.Column("dedup_key", sa.String(length=255), nullable=False),
        sa.Column("question_slug", sa.String(length=255), nullable=False),
        sa.Column("question_title", sa.String(length=255), nullable=True),
        sa.Column("difficulty", sa.String(length=20), nullable=True),
        sa.Column("submitted_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "dedup_key", name="uq_accepted_submissions_user_dedup"),
    )
    op.create_index("ix_accepted_submissions_user_id", "accepted_submissions", ["user_id"])
    op.create_index(
        "ix_accepted_submissions_question_slug", "accepted_submissions", ["question_slug"]
    )
    op.create_index("ix_accepted_submissions_submitted_at", "accepted_submissions", ["submitted_at"])
    op.create_index(
        "uq_accepted_submissions_user_submission_id",
        "accepted_submissions",
        ["user_id", "submission_id"],
        unique=True,
        sqlite_where=sa.text("submission_id IS NOT NULL"),
        postgresql_where=sa.text("submission_id IS NOT NULL"),
    )

    op.create_table(
        "weekly_leaderboard_snapshots",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "group_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("groups.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("week_start", sa.DateTime(timezone=True), nullable=False),
        sa.Column("week_end", sa.DateTime(timezone=True), nullable=False),
        sa.Column("rankings_json", sa.JSON(), nullable=False),
        sa.Column("computed_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("group_id", "week_start", name="uq_weekly_leaderboard_group_week"),
    )
    op.create_index(
        "ix_weekly_leaderboard_snapshots_group_id", "weekly_leaderboard_snapshots", ["group_id"]
    )


def downgrade() -> None:
    op.drop_table("weekly_leaderboard_snapshots")
    op.drop_table("accepted_submissions")
    op.drop_table("stats_snapshots")
    op.drop_table("invitations")
    op.drop_table("group_members")
    op.drop_table("groups")
    op.drop_table("leetcode_profiles")
    op.drop_table("users")
