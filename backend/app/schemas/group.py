import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.leetcode import SubmissionOut, WeeklyProgressPoint


class GroupCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=1000)
    timezone: str = Field(default="UTC", max_length=64)
    weekly_target: int = Field(default=5, ge=1, le=200)


class GroupUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=1000)
    timezone: str | None = Field(default=None, max_length=64)
    weekly_target: int | None = Field(default=None, ge=1, le=200)


class GroupOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    description: str | None = None
    owner_id: uuid.UUID
    timezone: str
    weekly_target: int
    created_at: datetime
    member_count: int = 0
    my_role: str = "member"


class GroupMemberOut(BaseModel):
    user_id: uuid.UUID
    name: str
    email: str
    avatar_url: str | None = None
    role: str
    joined_at: datetime
    leetcode_username: str | None = None
    last_synced_at: datetime | None = None
    sync_status: str = "not_connected"
    total_solved: int = 0
    easy_solved: int = 0
    medium_solved: int = 0
    hard_solved: int = 0
    weekly_solved: int = 0


class MemberProfileOut(BaseModel):
    group_id: uuid.UUID
    group_name: str
    timezone: str
    weekly_target: int
    user_id: uuid.UUID
    name: str
    avatar_url: str | None = None
    role: str
    joined_at: datetime
    leetcode_username: str | None = None
    leetcode_profile_url: str | None = None
    sync_status: str = "not_connected"
    last_synced_at: datetime | None = None
    total_solved: int = 0
    easy_solved: int = 0
    medium_solved: int = 0
    hard_solved: int = 0
    contest_rating: float | None = None
    weekly_solved: int = 0
    weekly_coverage_complete: bool = False
    coverage_start: datetime | None = None
    current_streak: int = 0
    weekly_progress: list[WeeklyProgressPoint] = []
    recent_submissions: list[SubmissionOut] = []


class InviteCreateRequest(BaseModel):
    expires_in_hours: int | None = Field(default=168, ge=1, le=8760)
    max_uses: int | None = Field(default=None, ge=1, le=1000)


class InviteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    group_id: uuid.UUID
    code_prefix: str
    invite_code: str | None = None
    expires_at: datetime | None = None
    revoked_at: datetime | None = None
    max_uses: int | None = None
    use_count: int
    created_at: datetime
    is_active: bool = True


class JoinGroupRequest(BaseModel):
    invite_code: str = Field(min_length=4, max_length=128)


class GroupSyncMemberResult(BaseModel):
    user_id: uuid.UUID
    name: str
    leetcode_username: str | None = None
    status: str
    message: str | None = None
    retry_after_seconds: int | None = None


class GroupSyncResponse(BaseModel):
    group_id: uuid.UUID
    synced_count: int = 0
    cooldown_count: int = 0
    failed_count: int = 0
    not_connected_count: int = 0
    results: list[GroupSyncMemberResult] = []


class GroupDetailOut(GroupOut):
    members: list[GroupMemberOut] = []
    active_invites: list[InviteOut] = []
