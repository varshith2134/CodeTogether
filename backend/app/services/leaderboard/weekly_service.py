import uuid
from datetime import UTC, datetime

from app.core.exceptions import ForbiddenError, NotFoundError
from app.repositories.group_repo import GroupRepository
from app.repositories.leetcode_repo import LeetCodeRepository
from app.repositories.stats_repo import StatsRepository
from app.schemas.leaderboard import LeaderboardEntryOut, WeeklyLeaderboardOut
from app.services.analytics.stats_service import StatsService
from app.utils.timezone import get_week_bounds


class WeeklyLeaderboardService:
    def __init__(
        self,
        group_repo: GroupRepository,
        leetcode_repo: LeetCodeRepository,
        stats_repo: StatsRepository,
    ):
        self.group_repo = group_repo
        self.leetcode_repo = leetcode_repo
        self.stats_repo = stats_repo
        self.stats_service = StatsService(leetcode_repo)

    def get_weekly_leaderboard(
        self,
        *,
        group_id: uuid.UUID,
        actor_user_id: uuid.UUID,
        week_offset: int = 0,
    ) -> WeeklyLeaderboardOut:
        group = self.group_repo.get_by_id(group_id)
        if group is None:
            raise NotFoundError("Study group not found.")
        if self.group_repo.get_membership(group_id, actor_user_id) is None:
            raise ForbiddenError("You are not a member of this private study group.")

        week_start_utc, week_end_excl_utc, week_end_incl_utc = get_week_bounds(
            tz_name=group.timezone, week_offset=week_offset
        )
        members = self.group_repo.list_members(group_id)
        member_ids = [m.user_id for m in members]

        submissions = self.leetcode_repo.get_submissions_for_users(
            member_ids,
            start_at=week_start_utc,
            end_at_exclusive=week_end_excl_utc,
        )
        subs_by_user: dict[uuid.UUID, list] = {uid: [] for uid in member_ids}
        for sub in submissions:
            subs_by_user[sub.user_id].append(sub)

        raw_entries: list[dict] = []
        incomplete_count = 0

        for m in members:
            u = m.user
            lc = u.leetcode_profile
            latest = self.leetcode_repo.get_latest_snapshot(u.id)
            user_subs = subs_by_user.get(u.id, [])
            unique_solved, easy, medium, hard, unknown = self.stats_service.count_unique_problems(
                user_subs
            )

            coverage_complete = (
                self.stats_service.is_week_coverage_complete(
                    lc.submission_window_start, lc.last_synced_at, week_start_utc
                )
                if lc
                else False
            )

            coverage_note: str | None = None
            if lc is None:
                coverage_note = "LeetCode profile not linked yet."
                incomplete_count += 1
            elif lc.last_synced_at is None:
                coverage_note = "User has not synced LeetCode statistics yet."
                incomplete_count += 1
            elif not coverage_complete:
                start_iso = (
                    lc.submission_window_start.isoformat() if lc.submission_window_start else "N/A"
                )
                coverage_note = f"Partial submission window (records begin {start_iso})."
                incomplete_count += 1

            raw_entries.append(
                {
                    "user_id": u.id,
                    "name": u.name,
                    "avatar_url": u.avatar_url,
                    "leetcode_username": lc.username if lc else None,
                    "unique_solved": unique_solved,
                    "easy_solved": easy,
                    "medium_solved": medium,
                    "hard_solved": hard,
                    "unknown_difficulty_solved": unknown,
                    "cumulative_total_solved": latest.total_solved if latest else 0,
                    "target_met": unique_solved >= group.weekly_target,
                    "last_synced_at": lc.last_synced_at if lc else None,
                    "sync_status": lc.sync_status if lc else "not_connected",
                    "coverage_complete": coverage_complete,
                    "coverage_start": lc.submission_window_start if lc else None,
                    "coverage_note": coverage_note,
                }
            )

        # Sort by unique solved, hard, medium, cumulative total, then name
        raw_entries.sort(
            key=lambda e: (
                -e["unique_solved"],
                -e["hard_solved"],
                -e["medium_solved"],
                -e["cumulative_total_solved"],
                e["name"].lower(),
            )
        )

        # Competition ranking with ties (1, 1, 3...)
        ranked_entries: list[LeaderboardEntryOut] = []
        prev_score_key = None
        current_rank = 0
        for idx, item in enumerate(raw_entries, start=1):
            score_key = (
                item["unique_solved"],
                item["hard_solved"],
                item["medium_solved"],
            )
            if score_key != prev_score_key:
                current_rank = idx
                prev_score_key = score_key
            ranked_entries.append(LeaderboardEntryOut(rank=current_rank, **item))

        now = datetime.now(UTC)
        snapshot_payload = {
            "is_complete": incomplete_count == 0,
            "incomplete_member_count": incomplete_count,
            "entries": [
                {
                    "rank": e.rank,
                    "user_id": str(e.user_id),
                    "name": e.name,
                    "leetcode_username": e.leetcode_username,
                    "unique_solved": e.unique_solved,
                    "hard_solved": e.hard_solved,
                    "coverage_complete": e.coverage_complete,
                }
                for e in ranked_entries
            ],
        }
        self.stats_repo.upsert_weekly_snapshot(
            group_id=group.id,
            week_start=week_start_utc,
            week_end=week_end_incl_utc,
            rankings_json=snapshot_payload,
            computed_at=now,
        )

        historical = self.stats_repo.list_weekly_snapshots(group.id, limit=8)
        historical_out = [
            {
                "week_start": snap.week_start.isoformat(),
                "week_end": snap.week_end.isoformat(),
                "computed_at": snap.computed_at.isoformat(),
                "is_complete": snap.rankings_json.get("is_complete", False),
                "entries": snap.rankings_json.get("entries", []),
            }
            for snap in historical
        ]

        return WeeklyLeaderboardOut(
            group_id=group.id,
            group_name=group.name,
            timezone=group.timezone,
            weekly_target=group.weekly_target,
            week_start=week_start_utc,
            week_end=week_end_incl_utc,
            is_complete=incomplete_count == 0,
            incomplete_member_count=incomplete_count,
            methodology_note=(
                "Counts unique accepted problems within Monday 00:00 through Sunday 23:59 "
                f"({group.timezone}). Members with incomplete submission history are flagged "
                "rather than inferred as zero."
            ),
            entries=ranked_entries,
            historical_snapshots=historical_out,
        )
