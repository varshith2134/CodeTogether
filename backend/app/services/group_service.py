import uuid
from datetime import UTC, datetime, timedelta

from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError, ValidationError
from app.core.security import generate_invite_code, hash_invite_code
from app.models.group import Group
from app.models.invitation import Invitation
from app.models.user import User
from app.repositories.group_repo import GroupRepository
from app.repositories.leetcode_repo import LeetCodeRepository
from app.schemas.group import (
    GroupCreateRequest,
    GroupDetailOut,
    GroupMemberOut,
    GroupOut,
    GroupUpdateRequest,
    InviteCreateRequest,
    InviteOut,
    MemberProfileOut,
)
from app.services.analytics.stats_service import StatsService
from app.utils.timezone import ensure_utc, get_week_bounds, validate_timezone


class GroupService:
    def __init__(self, group_repo: GroupRepository, leetcode_repo: LeetCodeRepository):
        self.group_repo = group_repo
        self.leetcode_repo = leetcode_repo
        self.stats_service = StatsService(leetcode_repo)

    def _require_membership(self, group_id: uuid.UUID, user_id: uuid.UUID) -> tuple[Group, str]:
        group = self.group_repo.get_by_id(group_id)
        if group is None:
            raise NotFoundError("Study group not found.")
        membership = self.group_repo.get_membership(group_id, user_id)
        if membership is None:
            raise ForbiddenError("You are not a member of this private study group.")
        return group, membership.role

    def create_group(self, user: User, payload: GroupCreateRequest) -> GroupOut:
        validate_timezone(payload.timezone)
        group = self.group_repo.create_group(
            name=payload.name,
            description=payload.description,
            owner_id=user.id,
            timezone_name=payload.timezone,
            weekly_target=payload.weekly_target,
        )
        return GroupOut(
            id=group.id,
            name=group.name,
            description=group.description,
            owner_id=group.owner_id,
            timezone=group.timezone,
            weekly_target=group.weekly_target,
            created_at=group.created_at,
            member_count=1,
            my_role="owner",
        )

    def list_user_groups(self, user_id: uuid.UUID) -> list[GroupOut]:
        rows = self.group_repo.list_user_groups(user_id)
        return [
            GroupOut(
                id=group.id,
                name=group.name,
                description=group.description,
                owner_id=group.owner_id,
                timezone=group.timezone,
                weekly_target=group.weekly_target,
                created_at=group.created_at,
                member_count=int(member_count),
                my_role=role,
            )
            for group, role, member_count in rows
        ]

    def update_group(
        self, group_id: uuid.UUID, user_id: uuid.UUID, payload: GroupUpdateRequest
    ) -> GroupOut:
        group, role = self._require_membership(group_id, user_id)
        if role != "owner":
            raise ForbiddenError("Only the group owner can update group settings.")
        if payload.timezone is not None:
            validate_timezone(payload.timezone)
            group.timezone = payload.timezone
        if payload.name is not None:
            group.name = payload.name.strip()
        if payload.description is not None:
            group.description = payload.description.strip() or None
        if payload.weekly_target is not None:
            group.weekly_target = payload.weekly_target
        self.group_repo.db.add(group)
        self.group_repo.db.flush()
        members = self.group_repo.list_members(group.id)
        return GroupOut(
            id=group.id,
            name=group.name,
            description=group.description,
            owner_id=group.owner_id,
            timezone=group.timezone,
            weekly_target=group.weekly_target,
            created_at=group.created_at,
            member_count=len(members),
            my_role=role,
        )

    def list_members(self, group_id: uuid.UUID, user_id: uuid.UUID) -> list[GroupMemberOut]:
        group, _ = self._require_membership(group_id, user_id)
        members = self.group_repo.list_members(group_id)
        w_start, w_end_excl, _ = get_week_bounds(tz_name=group.timezone, week_offset=0)
        member_ids = [m.user_id for m in members]
        week_subs = self.leetcode_repo.get_submissions_for_users(
            member_ids, start_at=w_start, end_at_exclusive=w_end_excl
        )
        subs_by_user: dict[uuid.UUID, list] = {uid: [] for uid in member_ids}
        for sub in week_subs:
            subs_by_user[sub.user_id].append(sub)

        result: list[GroupMemberOut] = []
        for m in members:
            u = m.user
            lc = u.leetcode_profile
            latest = self.leetcode_repo.get_latest_snapshot(u.id)
            weekly_unique, _, _, _, _ = self.stats_service.count_unique_problems(
                subs_by_user.get(u.id, [])
            )
            result.append(
                GroupMemberOut(
                    user_id=u.id,
                    name=u.name,
                    email=u.email,
                    avatar_url=u.avatar_url,
                    role=m.role,
                    joined_at=m.joined_at,
                    leetcode_username=lc.username if lc else None,
                    last_synced_at=lc.last_synced_at if lc else None,
                    sync_status=lc.sync_status if lc else "not_connected",
                    total_solved=latest.total_solved if latest else 0,
                    easy_solved=latest.easy_solved if latest else 0,
                    medium_solved=latest.medium_solved if latest else 0,
                    hard_solved=latest.hard_solved if latest else 0,
                    weekly_solved=weekly_unique,
                )
            )
        return result

    def get_member_profile(
        self,
        group_id: uuid.UUID,
        target_user_id: uuid.UUID,
        actor_user_id: uuid.UUID,
    ) -> MemberProfileOut:
        group, _ = self._require_membership(group_id, actor_user_id)
        membership = self.group_repo.get_membership(group_id, target_user_id)
        if membership is None:
            raise NotFoundError("Member not found in this group.")

        target = membership.user
        profile = target.leetcode_profile
        stats = self.stats_service.get_personal_stats(target.id, tz_name=group.timezone)
        history = self.stats_service.get_personal_history(
            target.id, weeks=12, tz_name=group.timezone
        )
        return MemberProfileOut(
            group_id=group.id,
            group_name=group.name,
            timezone=group.timezone,
            weekly_target=group.weekly_target,
            user_id=target.id,
            name=target.name,
            avatar_url=target.avatar_url,
            role=membership.role,
            joined_at=membership.joined_at,
            leetcode_username=profile.username if profile else None,
            leetcode_profile_url=profile.profile_url if profile else None,
            sync_status=profile.sync_status if profile else "not_connected",
            last_synced_at=profile.last_synced_at if profile else None,
            total_solved=stats.total_solved,
            easy_solved=stats.easy_solved,
            medium_solved=stats.medium_solved,
            hard_solved=stats.hard_solved,
            contest_rating=stats.contest_rating,
            weekly_solved=stats.weekly_solved,
            weekly_coverage_complete=stats.weekly_coverage_complete,
            coverage_start=stats.coverage_start,
            current_streak=stats.current_streak,
            weekly_progress=history.weekly_progress,
            recent_submissions=history.recent_submissions[:20],
        )

    @staticmethod
    def _is_invite_active(invite: Invitation, now: datetime | None = None) -> bool:
        current = ensure_utc(now) or datetime.now(UTC)
        if invite.revoked_at is not None:
            return False
        exp = ensure_utc(invite.expires_at)
        if exp is not None and exp <= current:
            return False
        if invite.max_uses is not None and invite.use_count >= invite.max_uses:
            return False
        return True

    def get_group_detail(self, group_id: uuid.UUID, user_id: uuid.UUID) -> GroupDetailOut:
        group, role = self._require_membership(group_id, user_id)
        members = self.list_members(group_id, user_id)
        invites = self.group_repo.list_invitations(group_id) if role == "owner" else []
        now = datetime.now(UTC)
        invite_outs = [
            InviteOut(
                id=inv.id,
                group_id=inv.group_id,
                code_prefix=inv.code_prefix,
                expires_at=inv.expires_at,
                revoked_at=inv.revoked_at,
                max_uses=inv.max_uses,
                use_count=inv.use_count,
                created_at=inv.created_at,
                is_active=self._is_invite_active(inv, now),
            )
            for inv in invites
        ]
        return GroupDetailOut(
            id=group.id,
            name=group.name,
            description=group.description,
            owner_id=group.owner_id,
            timezone=group.timezone,
            weekly_target=group.weekly_target,
            created_at=group.created_at,
            member_count=len(members),
            my_role=role,
            members=members,
            active_invites=invite_outs,
        )

    def create_invitation(
        self, group_id: uuid.UUID, user_id: uuid.UUID, payload: InviteCreateRequest
    ) -> InviteOut:
        group, role = self._require_membership(group_id, user_id)
        if role != "owner":
            raise ForbiddenError("Only the group owner can generate invitations.")

        raw_code = generate_invite_code()
        code_hash = hash_invite_code(raw_code)
        expires_at = (
            datetime.now(UTC) + timedelta(hours=payload.expires_in_hours)
            if payload.expires_in_hours is not None
            else None
        )
        inv = self.group_repo.create_invitation(
            group_id=group.id,
            created_by=user_id,
            code_hash=code_hash,
            code_prefix=raw_code[:6],
            expires_at=expires_at,
            max_uses=payload.max_uses,
        )
        return InviteOut(
            id=inv.id,
            group_id=inv.group_id,
            code_prefix=inv.code_prefix,
            invite_code=raw_code,
            expires_at=inv.expires_at,
            revoked_at=inv.revoked_at,
            max_uses=inv.max_uses,
            use_count=inv.use_count,
            created_at=inv.created_at,
            is_active=True,
        )

    def revoke_invitation(
        self, group_id: uuid.UUID, invite_id: uuid.UUID, user_id: uuid.UUID
    ) -> InviteOut:
        _, role = self._require_membership(group_id, user_id)
        if role != "owner":
            raise ForbiddenError("Only the group owner can revoke invitations.")
        inv = self.group_repo.get_invitation_by_id(invite_id, group_id)
        if inv is None:
            raise NotFoundError("Invitation not found.")
        inv.revoked_at = datetime.now(UTC)
        self.group_repo.db.add(inv)
        self.group_repo.db.flush()
        return InviteOut(
            id=inv.id,
            group_id=inv.group_id,
            code_prefix=inv.code_prefix,
            expires_at=inv.expires_at,
            revoked_at=inv.revoked_at,
            max_uses=inv.max_uses,
            use_count=inv.use_count,
            created_at=inv.created_at,
            is_active=False,
        )

    def join_by_invite_code(self, user_id: uuid.UUID, raw_code: str) -> GroupOut:
        code_hash = hash_invite_code(raw_code)
        inv = self.group_repo.get_invitation_by_hash(code_hash)
        if inv is None:
            raise NotFoundError("Invalid invitation code.")

        now = datetime.now(UTC)
        if inv.revoked_at is not None:
            raise ValidationError("This invitation has been revoked.")
        exp = ensure_utc(inv.expires_at)
        if exp is not None and exp <= now:
            raise ValidationError("This invitation has expired.")
        if inv.max_uses is not None and inv.use_count >= inv.max_uses:
            raise ValidationError("This invitation has reached its maximum number of uses.")

        group = self.group_repo.get_by_id(inv.group_id)
        if group is None:
            raise NotFoundError("Group no longer exists.")

        existing = self.group_repo.get_membership(group.id, user_id)
        if existing is not None:
            raise ConflictError("You are already a member of this group.")

        self.group_repo.add_member(group.id, user_id, role="member")
        inv.use_count += 1
        self.group_repo.db.add(inv)
        self.group_repo.db.flush()

        members = self.group_repo.list_members(group.id)
        return GroupOut(
            id=group.id,
            name=group.name,
            description=group.description,
            owner_id=group.owner_id,
            timezone=group.timezone,
            weekly_target=group.weekly_target,
            created_at=group.created_at,
            member_count=len(members),
            my_role="member",
        )

    def remove_member(
        self, group_id: uuid.UUID, target_user_id: uuid.UUID, actor_user_id: uuid.UUID
    ) -> None:
        group, actor_role = self._require_membership(group_id, actor_user_id)
        target_member = self.group_repo.get_membership(group_id, target_user_id)
        if target_member is None:
            raise NotFoundError("Member not found in this group.")

        if target_user_id == group.owner_id:
            raise ValidationError("The group owner cannot be removed from the group.")

        is_self_leave = target_user_id == actor_user_id
        if actor_role != "owner" and not is_self_leave:
            raise ForbiddenError("Only the group owner can remove other members.")

        self.group_repo.remove_member(target_member)
