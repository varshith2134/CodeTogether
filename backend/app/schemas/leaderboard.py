import uuid
from datetime import datetime

from pydantic import BaseModel


class LeaderboardEntryOut(BaseModel):
    rank: int
    user_id: uuid.UUID
    name: str
    avatar_url: str | None = None
    leetcode_username: str | None = None
    unique_solved: int
    easy_solved: int
    medium_solved: int
    hard_solved: int
    unknown_difficulty_solved: int = 0
    cumulative_total_solved: int = 0
    target_met: bool = False
    last_synced_at: datetime | None = None
    sync_status: str = "not_connected"
    coverage_complete: bool = False
    coverage_start: datetime | None = None
    coverage_note: str | None = None


class WeeklyLeaderboardOut(BaseModel):
    group_id: uuid.UUID
    group_name: str
    timezone: str
    weekly_target: int
    week_start: datetime
    week_end: datetime
    is_complete: bool
    incomplete_member_count: int
    methodology_note: str
    entries: list[LeaderboardEntryOut]
    historical_snapshots: list[dict] = []
