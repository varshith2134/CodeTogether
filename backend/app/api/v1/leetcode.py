from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.repositories.leetcode_repo import LeetCodeRepository
from app.schemas.leetcode import (
    LeetCodeConnectRequest,
    LeetCodeHistoryResponse,
    LeetCodeStatsResponse,
    LeetCodeSyncResponse,
    SnapshotOut,
)
from app.schemas.user import LeetCodeProfileSummary
from app.services.analytics.stats_service import StatsService
from app.services.leetcode.client import AlfaLeetCodeClient
from app.services.leetcode.sync_service import LeetCodeSyncService
from app.utils.timezone import validate_timezone

router = APIRouter(prefix="/leetcode", tags=["leetcode"])


def get_leetcode_client() -> AlfaLeetCodeClient:
    return AlfaLeetCodeClient()


@router.post("/connect", response_model=LeetCodeProfileSummary)
async def connect_leetcode(
    payload: LeetCodeConnectRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    client: AlfaLeetCodeClient = Depends(get_leetcode_client),
) -> LeetCodeProfileSummary:
    repo = LeetCodeRepository(db)
    service = LeetCodeSyncService(repo, client=client)
    profile = await service.connect_username(current_user, payload.username)
    db.commit()
    db.refresh(profile)
    return LeetCodeProfileSummary.model_validate(profile)


@router.post("/sync", response_model=LeetCodeSyncResponse)
async def sync_leetcode(
    tz: str = Query(default="UTC"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    client: AlfaLeetCodeClient = Depends(get_leetcode_client),
) -> LeetCodeSyncResponse:
    validate_timezone(tz)
    repo = LeetCodeRepository(db)
    service = LeetCodeSyncService(repo, client=client)
    result = await service.sync_user(current_user)
    db.commit()
    db.refresh(result["snapshot"])

    stats = StatsService(repo).get_personal_stats(current_user.id, tz_name=tz)
    return LeetCodeSyncResponse(
        status="success",
        synced_at=result["synced_at"],
        new_submissions_added=result["new_submissions_added"],
        snapshot=SnapshotOut.model_validate(result["snapshot"]),
        stats=stats,
    )


@router.get("/stats", response_model=LeetCodeStatsResponse)
def get_stats(
    tz: str = Query(default="UTC"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LeetCodeStatsResponse:
    validate_timezone(tz)
    repo = LeetCodeRepository(db)
    return StatsService(repo).get_personal_stats(current_user.id, tz_name=tz)


@router.get("/history", response_model=LeetCodeHistoryResponse)
def get_history(
    weeks: int = Query(default=8, ge=1, le=26),
    tz: str = Query(default="UTC"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LeetCodeHistoryResponse:
    validate_timezone(tz)
    repo = LeetCodeRepository(db)
    return StatsService(repo).get_personal_history(current_user.id, weeks=weeks, tz_name=tz)
