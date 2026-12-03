import uuid
from datetime import datetime

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.weekly_leaderboard_snapshot import WeeklyLeaderboardSnapshot


class StatsRepository:
    def __init__(self, db: Session):
        self.db = db

    def upsert_weekly_snapshot(
        self,
        *,
        group_id: uuid.UUID,
        week_start: datetime,
        week_end: datetime,
        rankings_json: dict,
        computed_at: datetime,
    ) -> WeeklyLeaderboardSnapshot:
        existing = self.db.scalar(
            select(WeeklyLeaderboardSnapshot).where(
                WeeklyLeaderboardSnapshot.group_id == group_id,
                WeeklyLeaderboardSnapshot.week_start == week_start,
            )
        )
        if existing is None:
            existing = WeeklyLeaderboardSnapshot(
                group_id=group_id,
                week_start=week_start,
                week_end=week_end,
                rankings_json=rankings_json,
                computed_at=computed_at,
            )
            self.db.add(existing)
        else:
            existing.week_end = week_end
            existing.rankings_json = rankings_json
            existing.computed_at = computed_at
        self.db.flush()
        return existing

    def list_weekly_snapshots(
        self, group_id: uuid.UUID, limit: int = 8
    ) -> list[WeeklyLeaderboardSnapshot]:
        stmt = (
            select(WeeklyLeaderboardSnapshot)
            .where(WeeklyLeaderboardSnapshot.group_id == group_id)
            .order_by(desc(WeeklyLeaderboardSnapshot.week_start))
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())
