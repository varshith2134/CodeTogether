import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class LeetCodeConnectRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100, pattern=r"^[A-Za-z0-9_-]+$")


class SnapshotOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    total_solved: int
    easy_solved: int
    medium_solved: int
    hard_solved: int
    contest_rating: float | None = None
    captured_at: datetime


class SubmissionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    question_slug: str
    question_title: str | None = None
    difficulty: str | None = None
    submitted_at: datetime


class HeatmapDay(BaseModel):
    date: str
    count: int


class WeeklyProgressPoint(BaseModel):
    week_start: str
    label: str
    unique_solved: int
    easy: int
    medium: int
    hard: int
    coverage_complete: bool


class LeetCodeStatsResponse(BaseModel):
    connected: bool
    username: str | None = None
    profile_url: str | None = None
    sync_status: str = "not_connected"
    last_synced_at: datetime | None = None
    last_sync_error: str | None = None
    cooldown_remaining_seconds: int = 0
    total_solved: int = 0
    easy_solved: int = 0
    medium_solved: int = 0
    hard_solved: int = 0
    contest_rating: float | None = None
    weekly_solved: int = 0
    weekly_coverage_complete: bool = False
    coverage_start: datetime | None = None
    current_streak: int = 0
    heatmap: list[HeatmapDay] = []
    recent_submissions: list[SubmissionOut] = []


class LeetCodeSyncResponse(BaseModel):
    status: str
    synced_at: datetime
    new_submissions_added: int
    snapshot: SnapshotOut
    stats: LeetCodeStatsResponse


class LeetCodeHistoryResponse(BaseModel):
    snapshots: list[SnapshotOut]
    weekly_progress: list[WeeklyProgressPoint]
    recent_submissions: list[SubmissionOut]
