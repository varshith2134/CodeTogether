from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.accepted_submission import AcceptedSubmission
from app.models.invitation import Invitation
from app.models.leetcode_profile import LeetCodeProfile
from app.models.stats_snapshot import StatsSnapshot
from app.models.user import User


def _create_user_session(db_session: Session, client: TestClient, name: str, email: str) -> str:
    res = client.post(
        "/api/v1/auth/register",
        json={"name": name, "email": email, "password": "password123"},
    )
    assert res.status_code == 201
    return res.json()["user"]["id"]


def test_private_groups_invitations_and_authorization(client: TestClient, db_session: Session):
    owner_id = _create_user_session(db_session, client, "Owner", "owner@example.com")

    group_res = client.post(
        "/api/v1/groups",
        json={
            "name": "Algo Crew",
            "description": "Weekly grind",
            "timezone": "America/New_York",
            "weekly_target": 3,
        },
    )
    assert group_res.status_code == 201
    group_id = group_res.json()["id"]

    # Generate invite
    inv_res = client.post(f"/api/v1/groups/{group_id}/invite", json={"expires_in_hours": 24})
    assert inv_res.status_code == 201
    invite_code = inv_res.json()["invite_code"]
    invite_id = inv_res.json()["id"]

    # Register outsider (now cookie is outsider's)
    outsider_id = _create_user_session(db_session, client, "Outsider", "outsider@example.com")
    assert client.get(f"/api/v1/groups/{group_id}").status_code == 403
    assert client.get(f"/api/v1/groups/{group_id}/leaderboard").status_code == 403
    assert client.get(f"/api/v1/groups/{group_id}/members").status_code == 403

    # Join with valid invite
    join_res = client.post("/api/v1/groups/join", json={"invite_code": invite_code})
    assert join_res.status_code == 200
    assert client.get(f"/api/v1/groups/{group_id}").status_code == 200

    # Switch back to owner, revoke invite, remove outsider, verify revoked invite fails
    client.post(
        "/api/v1/auth/login",
        json={"email": "owner@example.com", "password": "password123"},
    )
    rev_res = client.delete(f"/api/v1/groups/{group_id}/invites/{invite_id}")
    assert rev_res.status_code == 200
    assert rev_res.json()["is_active"] is False

    del_res = client.delete(f"/api/v1/groups/{group_id}/members/{outsider_id}")
    assert del_res.status_code == 204

    # Create third user and test revoked + expired invites
    _create_user_session(db_session, client, "Third", "third@example.com")
    revoked_join = client.post("/api/v1/groups/join", json={"invite_code": invite_code})
    assert revoked_join.status_code == 422

    # Switch to owner, issue new invite, expire it in DB, test rejection
    client.post(
        "/api/v1/auth/login",
        json={"email": "owner@example.com", "password": "password123"},
    )
    inv2 = client.post(f"/api/v1/groups/{group_id}/invite", json={"expires_in_hours": 1}).json()
    inv_row = db_session.query(Invitation).order_by(Invitation.created_at.desc()).first()
    assert inv_row is not None
    inv_row.expires_at = datetime.now(UTC) - timedelta(minutes=1)
    db_session.commit()

    client.post(
        "/api/v1/auth/login",
        json={"email": "third@example.com", "password": "password123"},
    )
    exp_join = client.post("/api/v1/groups/join", json={"invite_code": inv2["invite_code"]})
    assert exp_join.status_code == 422
    assert owner_id != outsider_id


def test_member_profiles_scoped_to_shared_groups(client: TestClient, db_session: Session):
    _create_user_session(db_session, client, "Owner", "owner@example.com")
    group = client.post(
        "/api/v1/groups",
        json={"name": "Profile Group", "timezone": "UTC", "weekly_target": 4},
    ).json()
    group_id = group["id"]
    inv = client.post(f"/api/v1/groups/{group_id}/invite", json={}).json()

    _create_user_session(db_session, client, "Bob", "bob@example.com")
    bob = db_session.query(User).filter(User.email == "bob@example.com").one()
    client.post("/api/v1/groups/join", json={"invite_code": inv["invite_code"]})

    now = datetime.now(UTC)
    db_session.add(
        LeetCodeProfile(
            user_id=bob.id,
            username="bob_lc",
            profile_url="https://leetcode.com/u/bob_lc/",
            last_synced_at=now,
            sync_status="success",
            submission_window_start=now - timedelta(days=30),
        )
    )
    db_session.add(
        StatsSnapshot(
            user_id=bob.id,
            total_solved=77,
            easy_solved=40,
            medium_solved=30,
            hard_solved=7,
            contest_rating=1800.5,
            captured_at=now,
        )
    )
    db_session.add(
        AcceptedSubmission(
            user_id=bob.id,
            dedup_key="b1",
            question_slug="two-sum",
            question_title="Two Sum",
            difficulty="Easy",
            submitted_at=now - timedelta(hours=2),
        )
    )
    db_session.commit()
    # The join flow loaded User rows earlier; drop cached state so the profile
    # relationship reflects rows inserted above.
    db_session.expire_all()

    # The owner (a different member) can view Bob's profile within the group.
    res = client.get(f"/api/v1/groups/{group_id}/members/{bob.id}/profile")
    assert res.status_code == 200
    profile = res.json()
    assert profile["name"] == "Bob"
    assert profile["group_name"] == "Profile Group"
    assert profile["timezone"] == "UTC"
    assert profile["weekly_target"] == 4
    assert profile["leetcode_username"] == "bob_lc"
    assert profile["total_solved"] == 77
    assert profile["contest_rating"] == 1800.5
    assert profile["weekly_solved"] == 1
    assert len(profile["weekly_progress"]) == 12
    assert profile["recent_submissions"][0]["question_title"] == "Two Sum"
    assert "email" not in profile

    # Bob can view the owner's profile too.
    owner = db_session.query(User).filter(User.email == "owner@example.com").one()
    assert (
        client.get(f"/api/v1/groups/{group_id}/members/{owner.id}/profile").status_code == 200
    )

    # A user outside the group cannot view member profiles.
    _create_user_session(db_session, client, "Mallory", "mallory@example.com")
    assert (
        client.get(f"/api/v1/groups/{group_id}/members/{bob.id}/profile").status_code == 403
    )


def test_weekly_leaderboard_dedup_timezone_and_coverage(client: TestClient, db_session: Session):
    _create_user_session(db_session, client, "Alice", "alice@example.com")
    alice = db_session.query(User).filter(User.email == "alice@example.com").one()

    group = client.post(
        "/api/v1/groups",
        json={"name": "TZ Group", "timezone": "UTC", "weekly_target": 2},
    ).json()
    group_id = group["id"]
    inv = client.post(f"/api/v1/groups/{group_id}/invite", json={}).json()

    _create_user_session(db_session, client, "Bob", "bob@example.com")
    bob = db_session.query(User).filter(User.email == "bob@example.com").one()
    client.post("/api/v1/groups/join", json={"invite_code": inv["invite_code"]})

    # Seed Alice with full week coverage and 2 unique problems (one submitted twice)
    now = datetime.now(UTC)
    monday_this_week = (now - timedelta(days=now.weekday())).replace(
        hour=0, minute=0, second=0, microsecond=0
    )
    db_session.add(
        LeetCodeProfile(
            user_id=alice.id,
            username="alice_lc",
            profile_url="https://leetcode.com/u/alice_lc/",
            last_synced_at=now,
            sync_status="success",
            submission_window_start=monday_this_week - timedelta(days=10),
        )
    )
    db_session.add(
        StatsSnapshot(
            user_id=alice.id,
            total_solved=40,
            easy_solved=20,
            medium_solved=15,
            hard_solved=5,
            captured_at=now,
        )
    )
    # Two submissions for same problem in current week + one Hard problem + one last week
    db_session.add_all(
        [
            AcceptedSubmission(
                user_id=alice.id,
                dedup_key="s1",
                question_slug="two-sum",
                difficulty="Easy",
                submitted_at=monday_this_week + timedelta(hours=2),
            ),
            AcceptedSubmission(
                user_id=alice.id,
                dedup_key="s2",
                question_slug="two-sum",
                difficulty="Easy",
                submitted_at=monday_this_week + timedelta(hours=4),
            ),
            AcceptedSubmission(
                user_id=alice.id,
                dedup_key="s3",
                question_slug="merge-k-sorted-lists",
                difficulty="Hard",
                submitted_at=monday_this_week + timedelta(hours=6),
            ),
            AcceptedSubmission(
                user_id=alice.id,
                dedup_key="s_prev",
                question_slug="valid-parentheses",
                difficulty="Easy",
                submitted_at=monday_this_week - timedelta(days=2),
            ),
        ]
    )
    # Bob has no LeetCode linked -> must be marked incomplete coverage
    db_session.commit()

    lb_res = client.get(f"/api/v1/groups/{group_id}/leaderboard")
    assert lb_res.status_code == 200
    lb = lb_res.json()
    assert lb["is_complete"] is False
    assert lb["incomplete_member_count"] == 1

    alice_entry = lb["entries"][0]
    assert alice_entry["name"] == "Alice"
    assert alice_entry["unique_solved"] == 2
    assert alice_entry["target_met"] is True
    assert alice_entry["coverage_complete"] is True
    assert alice_entry["hard_solved"] == 1

    bob_entry = lb["entries"][1]
    assert bob_entry["user_id"] == str(bob.id)
    assert bob_entry["coverage_complete"] is False

    # Previous week leaderboard retrieves last week's unique solved (1)
    prev_lb = client.get(f"/api/v1/groups/{group_id}/leaderboard?week_offset=-1").json()
    assert prev_lb["entries"][0]["unique_solved"] == 1
