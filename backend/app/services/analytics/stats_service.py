import uuid
from datetime import UTC, date, datetime, timedelta

from app.core.config import get_settings
from app.models.accepted_submission import AcceptedSubmission
from app.repositories.leetcode_repo import LeetCodeRepository
from app.schemas.leetcode import (
    HeatmapDay,
    LeetCodeHistoryResponse,
    LeetCodeStatsResponse,
    SnapshotOut,
    SubmissionOut,
    WeeklyProgressPoint,
)
from app.utils.cooldown import remaining_cooldown_seconds
from app.utils.timezone import ensure_utc, get_week_bounds


class StatsService:
    def __init__(self, leetcode_repo: LeetCodeRepository):
        self.leetcode_repo = leetcode_repo
        self.settings = get_settings()

    @staticmethod
    def compute_current_streak(
        calendar_json: dict | None, reference_date: date | None = None
    ) -> int:
        if not calendar_json:
            return 0
        active_days = {k for k, v in calendar_json.items() if int(v or 0) > 0}
        if not active_days:
            return 0

        today = reference_date or datetime.now(UTC).date()
        cursor = today
        if cursor.isoformat() not in active_days:
            yesterday = today - timedelta(days=1)
            if yesterday.isoformat() not in active_days:
                return 0
            cursor = yesterday

        streak = 0
        while cursor.isoformat() in active_days:
            streak += 1
            cursor -= timedelta(days=1)
        return streak

    @staticmethod
    def count_unique_problems(
        submissions: list[AcceptedSubmission],
    ) -> tuple[int, int, int, int, int]:
        unique_by_slug: dict[str, str] = {}
        for sub in submissions:
            diff = sub.difficulty or "Unknown"
            if sub.question_slug not in unique_by_slug:
                unique_by_slug[sub.question_slug] = diff
            elif unique_by_slug[sub.question_slug] == "Unknown" and diff != "Unknown":
                unique_by_slug[sub.question_slug] = diff

        easy = sum(1 for d in unique_by_slug.values() if d == "Easy")
        medium = sum(1 for d in unique_by_slug.values() if d == "Medium")
        hard = sum(1 for d in unique_by_slug.values() if d == "Hard")
        unknown = sum(1 for d in unique_by_slug.values() if d == "Unknown")
        return len(unique_by_slug), easy, medium, hard, unknown

    @staticmethod
    def is_week_coverage_complete(
        submission_window_start: datetime | None,
        last_synced_at: datetime | None,
        week_start_utc: datetime,
    ) -> bool:
        if last_synced_at is None or submission_window_start is None:
            return False
        window_start = ensure_utc(submission_window_start)
        assert window_start is not None
        return window_start <= week_start_utc

    def get_personal_stats(self, user_id: uuid.UUID, tz_name: str = "UTC") -> LeetCodeStatsResponse:
        profile = self.leetcode_repo.get_profile_by_user_id(user_id)
        if profile is None:
            return LeetCodeStatsResponse(connected=False)

        latest = self.leetcode_repo.get_latest_snapshot(user_id)
        week_start_utc, week_end_exclusive_utc, _ = get_week_bounds(tz_name=tz_name, week_offset=0)
        weekly_subs = self.leetcode_repo.get_submissions(
            user_id,
            start_at=week_start_utc,
            end_at_exclusive=week_end_exclusive_utc,
        )
        weekly_unique, _, _, _, _ = self.count_unique_problems(weekly_subs)
        coverage_complete = self.is_week_coverage_complete(
            profile.submission_window_start,
            profile.last_synced_at,
            week_start_utc,
        )

        recent_subs = self.leetcode_repo.get_submissions(user_id, limit=20)
        calendar_data = profile.calendar_json or {}
        heatmap = [
            HeatmapDay(date=d, count=int(c)) for d, c in sorted(calendar_data.items())
        ][-180:]
        cooldown = remaining_cooldown_seconds(
            profile.last_synced_at,
            self.settings.leetcode_sync_cooldown_seconds,
        )

        return LeetCodeStatsResponse(
            connected=True,
            username=profile.username,
            profile_url=profile.profile_url,
            sync_status=profile.sync_status,
            last_synced_at=profile.last_synced_at,
            last_sync_error=profile.last_sync_error,
            cooldown_remaining_seconds=cooldown,
            total_solved=latest.total_solved if latest else 0,
            easy_solved=latest.easy_solved if latest else 0,
            medium_solved=latest.medium_solved if latest else 0,
            hard_solved=latest.hard_solved if latest else 0,
            contest_rating=latest.contest_rating if latest else None,
            weekly_solved=weekly_unique,
            weekly_coverage_complete=coverage_complete,
            coverage_start=profile.submission_window_start,
            current_streak=self.compute_current_streak(profile.calendar_json),
            heatmap=heatmap,
            recent_submissions=[SubmissionOut.model_validate(s) for s in recent_subs],
        )

    def get_personal_history(
        self,
        user_id: uuid.UUID,
        *,
        weeks: int = 8,
        tz_name: str = "UTC",
    ) -> LeetCodeHistoryResponse:
        profile = self.leetcode_repo.get_profile_by_user_id(user_id)
        snapshots = list(reversed(self.leetcode_repo.get_snapshots(user_id, limit=60)))
        recent_subs = self.leetcode_repo.get_submissions(user_id, limit=50)

        weekly_points: list[WeeklyProgressPoint] = []
        for offset in range(-(weeks - 1), 1):
            w_start, w_end_excl, _ = get_week_bounds(tz_name=tz_name, week_offset=offset)
            subs = self.leetcode_repo.get_submissions(
                user_id, start_at=w_start, end_at_exclusive=w_end_excl
            )
            unique_cnt, easy, medium, hard, _ = self.count_unique_problems(subs)
            coverage = (
                self.is_week_coverage_complete(
                    profile.submission_window_start, profile.last_synced_at, w_start
                )
                if profile
                else False
            )
            weekly_points.append(
                WeeklyProgressPoint(
                    week_start=w_start.date().isoformat(),
                    label=w_start.strftime("%b %d"),
                    unique_solved=unique_cnt,
                    easy=easy,
                    medium=medium,
                    hard=hard,
                    coverage_complete=coverage,
                )
            )

        return LeetCodeHistoryResponse(
            snapshots=[SnapshotOut.model_validate(s) for s in snapshots],
            weekly_progress=weekly_points,
            recent_submissions=[SubmissionOut.model_validate(s) for s in recent_subs],
        )
