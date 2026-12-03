import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class LeetCodeProfileSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    username: str
    profile_url: str
    last_synced_at: datetime | None = None
    sync_status: str
    last_sync_error: str | None = None
    submission_window_start: datetime | None = None


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    email: EmailStr
    avatar_url: str | None = None
    created_at: datetime
    leetcode_profile: LeetCodeProfileSummary | None = None


class UserUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    avatar_url: str | None = Field(default=None, max_length=500)
