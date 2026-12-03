import uuid
from datetime import datetime

from sqlalchemy import desc, or_, select, update
from sqlalchemy.orm import Session

from app.models.accepted_submission import AcceptedSubmission
from app.models.leetcode_profile import LeetCodeProfile
from app.models.problem_difficulty import ProblemDifficulty
from app.models.stats_snapshot import StatsSnapshot


class LeetCodeRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_profile_by_user_id(self, user_id: uuid.UUID) -> LeetCodeProfile | None:
        return self.db.scalar(select(LeetCodeProfile).where(LeetCodeProfile.user_id == user_id))

    def get_profile_by_username(self, username: str) -> LeetCodeProfile | None:
        return self.db.scalar(
            select(LeetCodeProfile).where(LeetCodeProfile.username == username.strip())
        )

    def upsert_profile(
        self,
        *,
        user_id: uuid.UUID,
        username: str,
        profile_url: str,
    ) -> LeetCodeProfile:
        profile = self.get_profile_by_user_id(user_id)
        if profile is None:
            profile = LeetCodeProfile(
                user_id=user_id,
                username=username,
                profile_url=profile_url,
                sync_status="never_synced",
            )
            self.db.add(profile)
        else:
            if profile.username != username:
                profile.username = username
                profile.profile_url = profile_url
                profile.sync_status = "never_synced"
                profile.last_synced_at = None
                profile.last_sync_error = None
                profile.submission_window_start = None
                profile.calendar_json = None
            else:
                profile.profile_url = profile_url
        self.db.flush()
        return profile

    def create_snapshot(
        self,
        *,
        user_id: uuid.UUID,
        total_solved: int,
        easy_solved: int,
        medium_solved: int,
        hard_solved: int,
        contest_rating: float | None,
        captured_at: datetime,
    ) -> StatsSnapshot:
        snapshot = StatsSnapshot(
            user_id=user_id,
            total_solved=total_solved,
            easy_solved=easy_solved,
            medium_solved=medium_solved,
            hard_solved=hard_solved,
            contest_rating=contest_rating,
            captured_at=captured_at,
        )
        self.db.add(snapshot)
        self.db.flush()
        return snapshot

    def get_latest_snapshot(self, user_id: uuid.UUID) -> StatsSnapshot | None:
        stmt = (
            select(StatsSnapshot)
            .where(StatsSnapshot.user_id == user_id)
            .order_by(desc(StatsSnapshot.captured_at))
            .limit(1)
        )
        return self.db.scalar(stmt)

    def get_snapshots(self, user_id: uuid.UUID, limit: int = 60) -> list[StatsSnapshot]:
        stmt = (
            select(StatsSnapshot)
            .where(StatsSnapshot.user_id == user_id)
            .order_by(desc(StatsSnapshot.captured_at))
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())

    def upsert_accepted_submissions(
        self,
        *,
        user_id: uuid.UUID,
        items: list[dict],
    ) -> int:
        if not items:
            return 0

        existing_rows = self.db.scalars(
            select(AcceptedSubmission).where(AcceptedSubmission.user_id == user_id)
        ).all()

        by_dedup = {row.dedup_key: row for row in existing_rows}
        by_sub_id = {
            row.submission_id: row for row in existing_rows if row.submission_id is not None
        }

        added = 0
        for item in items:
            dedup_key = item["dedup_key"]
            sub_id = item.get("submission_id")
            existing = by_sub_id.get(sub_id) if sub_id else None
            if existing is None:
                existing = by_dedup.get(dedup_key)

            if existing is not None:
                if (existing.difficulty in (None, "Unknown")) and item.get("difficulty"):
                    existing.difficulty = item["difficulty"]
                if not existing.question_title and item.get("question_title"):
                    existing.question_title = item["question_title"]
                continue

            sub = AcceptedSubmission(
                user_id=user_id,
                submission_id=sub_id,
                dedup_key=dedup_key,
                question_slug=item["question_slug"],
                question_title=item.get("question_title"),
                difficulty=item.get("difficulty"),
                submitted_at=item["submitted_at"],
            )
            self.db.add(sub)
            by_dedup[dedup_key] = sub
            if sub_id:
                by_sub_id[sub_id] = sub
            added += 1

        self.db.flush()
        return added

    def get_problem_difficulties(self, slugs: list[str]) -> dict[str, str]:
        if not slugs:
            return {}
        rows = self.db.scalars(
            select(ProblemDifficulty).where(ProblemDifficulty.slug.in_(slugs))
        ).all()
        return {row.slug: row.difficulty for row in rows}

    def set_problem_difficulty(self, slug: str, difficulty: str) -> None:
        row = self.db.get(ProblemDifficulty, slug)
        if row is None:
            self.db.add(ProblemDifficulty(slug=slug, difficulty=difficulty))
        else:
            row.difficulty = difficulty
        self.db.flush()

    def apply_difficulty_to_submissions(self, slug: str, difficulty: str) -> int:
        result = self.db.execute(
            update(AcceptedSubmission)
            .where(
                AcceptedSubmission.question_slug == slug,
                or_(
                    AcceptedSubmission.difficulty.is_(None),
                    AcceptedSubmission.difficulty == "Unknown",
                ),
            )
            .values(difficulty=difficulty)
        )
        return int(result.rowcount or 0)

    def get_submissions(
        self,
        user_id: uuid.UUID,
        *,
        start_at: datetime | None = None,
        end_at_exclusive: datetime | None = None,
        limit: int | None = None,
    ) -> list[AcceptedSubmission]:
        stmt = select(AcceptedSubmission).where(AcceptedSubmission.user_id == user_id)
        if start_at is not None:
            stmt = stmt.where(AcceptedSubmission.submitted_at >= start_at)
        if end_at_exclusive is not None:
            stmt = stmt.where(AcceptedSubmission.submitted_at < end_at_exclusive)
        stmt = stmt.order_by(desc(AcceptedSubmission.submitted_at))
        if limit is not None:
            stmt = stmt.limit(limit)
        return list(self.db.scalars(stmt).all())

    def get_submissions_for_users(
        self,
        user_ids: list[uuid.UUID],
        *,
        start_at: datetime,
        end_at_exclusive: datetime,
    ) -> list[AcceptedSubmission]:
        if not user_ids:
            return []
        stmt = (
            select(AcceptedSubmission)
            .where(
                AcceptedSubmission.user_id.in_(user_ids),
                AcceptedSubmission.submitted_at >= start_at,
                AcceptedSubmission.submitted_at < end_at_exclusive,
            )
            .order_by(desc(AcceptedSubmission.submitted_at))
        )
        return list(self.db.scalars(stmt).all())
