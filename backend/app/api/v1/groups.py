import logging
import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.api.v1.leetcode import get_leetcode_client
from app.core.config import get_settings
from app.core.database import get_db
from app.core.exceptions import AppError, ForbiddenError, NotFoundError
from app.models.user import User
from app.repositories.group_repo import GroupRepository
from app.repositories.leetcode_repo import LeetCodeRepository
from app.repositories.stats_repo import StatsRepository
from app.schemas.group import (
    GroupCreateRequest,
    GroupDetailOut,
    GroupMemberOut,
    GroupOut,
    GroupSyncMemberResult,
    GroupSyncResponse,
    GroupUpdateRequest,
    InviteCreateRequest,
    InviteOut,
    JoinGroupRequest,
    MemberProfileOut,
)
from app.schemas.leaderboard import WeeklyLeaderboardOut
from app.services.group_service import GroupService
from app.services.leaderboard.weekly_service import WeeklyLeaderboardService
from app.services.leetcode.client import AlfaLeetCodeClient
from app.services.leetcode.sync_service import LeetCodeSyncService
from app.utils.cooldown import remaining_cooldown_seconds

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/groups", tags=["groups"])


@router.post("", response_model=GroupOut, status_code=status.HTTP_201_CREATED)
def create_group(
    payload: GroupCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GroupOut:
    service = GroupService(GroupRepository(db), LeetCodeRepository(db))
    result = service.create_group(current_user, payload)
    db.commit()
    return result


@router.get("", response_model=list[GroupOut])
def list_groups(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[GroupOut]:
    service = GroupService(GroupRepository(db), LeetCodeRepository(db))
    return service.list_user_groups(current_user.id)


@router.post("/join", response_model=GroupOut)
def join_group(
    payload: JoinGroupRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GroupOut:
    service = GroupService(GroupRepository(db), LeetCodeRepository(db))
    result = service.join_by_invite_code(current_user.id, payload.invite_code)
    db.commit()
    return result


@router.get("/{group_id}", response_model=GroupDetailOut)
def get_group_detail(
    group_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GroupDetailOut:
    service = GroupService(GroupRepository(db), LeetCodeRepository(db))
    return service.get_group_detail(group_id, current_user.id)


@router.put("/{group_id}", response_model=GroupOut)
def update_group(
    group_id: uuid.UUID,
    payload: GroupUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GroupOut:
    service = GroupService(GroupRepository(db), LeetCodeRepository(db))
    result = service.update_group(group_id, current_user.id, payload)
    db.commit()
    return result


@router.post("/{group_id}/invite", response_model=InviteOut, status_code=status.HTTP_201_CREATED)
def create_invite(
    group_id: uuid.UUID,
    payload: InviteCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InviteOut:
    service = GroupService(GroupRepository(db), LeetCodeRepository(db))
    invite = service.create_invitation(group_id, current_user.id, payload)
    db.commit()
    return invite


@router.delete("/{group_id}/invites/{invite_id}", response_model=InviteOut)
def revoke_invite(
    group_id: uuid.UUID,
    invite_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InviteOut:
    service = GroupService(GroupRepository(db), LeetCodeRepository(db))
    invite = service.revoke_invitation(group_id, invite_id, current_user.id)
    db.commit()
    return invite


@router.get("/{group_id}/members", response_model=list[GroupMemberOut])
def list_members(
    group_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[GroupMemberOut]:
    service = GroupService(GroupRepository(db), LeetCodeRepository(db))
    return service.list_members(group_id, current_user.id)


@router.get("/{group_id}/members/{target_user_id}/profile", response_model=MemberProfileOut)
def get_member_profile(
    group_id: uuid.UUID,
    target_user_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MemberProfileOut:
    service = GroupService(GroupRepository(db), LeetCodeRepository(db))
    return service.get_member_profile(group_id, target_user_id, current_user.id)


@router.delete("/{group_id}/members/{target_user_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_member(
    group_id: uuid.UUID,
    target_user_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    service = GroupService(GroupRepository(db), LeetCodeRepository(db))
    service.remove_member(group_id, target_user_id, current_user.id)
    db.commit()


@router.get("/{group_id}/leaderboard", response_model=WeeklyLeaderboardOut)
def get_weekly_leaderboard(
    group_id: uuid.UUID,
    week_offset: int = Query(default=0, ge=-52, le=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WeeklyLeaderboardOut:
    service = WeeklyLeaderboardService(
        GroupRepository(db),
        LeetCodeRepository(db),
        StatsRepository(db),
    )
    result = service.get_weekly_leaderboard(
        group_id=group_id,
        actor_user_id=current_user.id,
        week_offset=week_offset,
    )
    db.commit()
    return result


@router.post("/{group_id}/sync", response_model=GroupSyncResponse)
async def sync_group_members(
    group_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    client: AlfaLeetCodeClient = Depends(get_leetcode_client),
) -> GroupSyncResponse:
    group_repo = GroupRepository(db)
    if group_repo.get_by_id(group_id) is None:
        raise NotFoundError("Study group not found.")
    if group_repo.get_membership(group_id, current_user.id) is None:
        raise ForbiddenError("You are not a member of this private study group.")

    settings = get_settings()
    sync_service = LeetCodeSyncService(LeetCodeRepository(db), client=client)
    results: list[GroupSyncMemberResult] = []
    synced = cooldown = failed = not_connected = 0

    for member in group_repo.list_members(group_id):
        profile = member.user.leetcode_profile
        if profile is None:
            not_connected += 1
            results.append(
                GroupSyncMemberResult(
                    user_id=member.user_id, name=member.user.name, status="not_connected"
                )
            )
            continue

        remaining = remaining_cooldown_seconds(
            profile.last_synced_at, settings.leetcode_sync_cooldown_seconds
        )
        if remaining > 0:
            cooldown += 1
            results.append(
                GroupSyncMemberResult(
                    user_id=member.user_id,
                    name=member.user.name,
                    leetcode_username=profile.username,
                    status="cooldown",
                    retry_after_seconds=remaining,
                )
            )
            continue

        try:
            await sync_service.sync_user(member.user)
            db.commit()
        except AppError as exc:
            failed += 1
            results.append(
                GroupSyncMemberResult(
                    user_id=member.user_id,
                    name=member.user.name,
                    leetcode_username=profile.username,
                    status="failed",
                    message=exc.message,
                )
            )
            continue
        except Exception:
            db.rollback()
            logger.exception("Group sync failed for user %s", member.user_id)
            failed += 1
            results.append(
                GroupSyncMemberResult(
                    user_id=member.user_id,
                    name=member.user.name,
                    leetcode_username=profile.username,
                    status="failed",
                    message="Unexpected error while syncing.",
                )
            )
            continue

        synced += 1
        results.append(
            GroupSyncMemberResult(
                user_id=member.user_id,
                name=member.user.name,
                leetcode_username=profile.username,
                status="synced",
            )
        )

    return GroupSyncResponse(
        group_id=group_id,
        synced_count=synced,
        cooldown_count=cooldown,
        failed_count=failed,
        not_connected_count=not_connected,
        results=results,
    )
