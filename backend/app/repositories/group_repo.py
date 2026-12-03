import uuid
from datetime import datetime

from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session, joinedload

from app.models.group import Group
from app.models.group_member import GroupMember
from app.models.invitation import Invitation
from app.models.user import User


class GroupRepository:
    def __init__(self, db: Session):
        self.db = db

    def create_group(
        self,
        *,
        name: str,
        description: str | None,
        owner_id: uuid.UUID,
        timezone_name: str,
        weekly_target: int,
    ) -> Group:
        group = Group(
            name=name.strip(),
            description=description.strip() if description else None,
            owner_id=owner_id,
            timezone=timezone_name,
            weekly_target=weekly_target,
        )
        self.db.add(group)
        self.db.flush()

        owner_member = GroupMember(group_id=group.id, user_id=owner_id, role="owner")
        self.db.add(owner_member)
        self.db.flush()
        return group

    def get_by_id(self, group_id: uuid.UUID) -> Group | None:
        return self.db.scalar(select(Group).where(Group.id == group_id))

    def list_user_groups(self, user_id: uuid.UUID) -> list[tuple[Group, str, int]]:
        member_count_sq = (
            select(GroupMember.group_id, func.count(GroupMember.id).label("member_count"))
            .group_by(GroupMember.group_id)
            .subquery()
        )
        stmt = (
            select(Group, GroupMember.role, member_count_sq.c.member_count)
            .join(GroupMember, GroupMember.group_id == Group.id)
            .join(member_count_sq, member_count_sq.c.group_id == Group.id)
            .where(GroupMember.user_id == user_id)
            .order_by(desc(Group.created_at))
        )
        return list(self.db.execute(stmt).all())

    def get_membership(self, group_id: uuid.UUID, user_id: uuid.UUID) -> GroupMember | None:
        stmt = select(GroupMember).where(
            GroupMember.group_id == group_id,
            GroupMember.user_id == user_id,
        )
        return self.db.scalar(stmt)

    def list_members(self, group_id: uuid.UUID) -> list[GroupMember]:
        stmt = (
            select(GroupMember)
            .options(joinedload(GroupMember.user).joinedload(User.leetcode_profile))
            .where(GroupMember.group_id == group_id)
            .order_by(GroupMember.joined_at)
            .execution_options(populate_existing=True)
        )
        return list(self.db.scalars(stmt).all())

    def add_member(
        self, group_id: uuid.UUID, user_id: uuid.UUID, role: str = "member"
    ) -> GroupMember:
        member = GroupMember(group_id=group_id, user_id=user_id, role=role)
        self.db.add(member)
        self.db.flush()
        return member

    def remove_member(self, member: GroupMember) -> None:
        self.db.delete(member)
        self.db.flush()

    def create_invitation(
        self,
        *,
        group_id: uuid.UUID,
        created_by: uuid.UUID,
        code_hash: str,
        code_prefix: str,
        expires_at: datetime | None,
        max_uses: int | None,
    ) -> Invitation:
        invite = Invitation(
            group_id=group_id,
            created_by=created_by,
            code_hash=code_hash,
            code_prefix=code_prefix,
            expires_at=expires_at,
            max_uses=max_uses,
        )
        self.db.add(invite)
        group = self.get_by_id(group_id)
        if group is not None:
            group.invite_code_hash = code_hash
        self.db.flush()
        return invite

    def list_invitations(self, group_id: uuid.UUID) -> list[Invitation]:
        stmt = (
            select(Invitation)
            .where(Invitation.group_id == group_id)
            .order_by(desc(Invitation.created_at))
        )
        return list(self.db.scalars(stmt).all())

    def get_invitation_by_id(self, invite_id: uuid.UUID, group_id: uuid.UUID) -> Invitation | None:
        return self.db.scalar(
            select(Invitation).where(Invitation.id == invite_id, Invitation.group_id == group_id)
        )

    def get_invitation_by_hash(self, code_hash: str) -> Invitation | None:
        return self.db.scalar(select(Invitation).where(Invitation.code_hash == code_hash))
