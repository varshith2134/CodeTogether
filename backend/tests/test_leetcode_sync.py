import asyncio
from datetime import UTC, datetime, timedelta

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.v1.leetcode import get_leetcode_client
from app.core.exceptions import ExternalServiceError
from app.models.user import User
from app.repositories.leetcode_repo import LeetCodeRepository
from app.services.leetcode.client import AlfaLeetCodeClient
from tests.conftest import make_mock_leetcode_client


def _register_and_get_user(client: TestClient, db_session: Session, email: str) -> User:
    res = client.post(
        "/api/v1/auth/register",
        json={"name": "Coder", "email": email, "password": "password123"},
    )
    assert res.status_code == 201
    user = db_session.query(User).filter(User.email == email).one()
    return user


def test_connect_invalid_username_returns_404(client: TestClient, db_session: Session):
    _register_and_get_user(client, db_session, "badlc@example.com")
    client.app.dependency_overrides[get_leetcode_client] = lambda: make_mock_leetcode_client(
        not_found_users={"ghost_user"}
    )
    res = client.post("/api/v1/leetcode/connect", json={"username": "ghost_user"})
    assert res.status_code == 404


def test_sync_deduplication_cooldown_and_failure_preservation(
    client: TestClient, db_session: Session
):
    user = _register_and_get_user(client, db_session, "sync@example.com")
    now_ts = int(datetime.now(UTC).timestamp())
    subs_batch = [
        {
            "title": "Two Sum",
            "titleSlug": "two-sum",
            "timestamp": str(now_ts - 120),
            "statusDisplay": "Accepted",
            "difficulty": "Easy",
        },
        {
            "title": "Two Sum",
            "titleSlug": "two-sum",
            "timestamp": str(now_ts - 60),
            "statusDisplay": "Accepted",
            "difficulty": "Easy",
        },
    ]

    client.app.dependency_overrides[get_leetcode_client] = lambda: make_mock_leetcode_client(
        submissions=subs_batch,
        solved={"solvedProblem": 50, "easySolved": 30, "mediumSolved": 15, "hardSolved": 5},
    )

    connect_res = client.post("/api/v1/leetcode/connect", json={"username": "valid_coder"})
    assert connect_res.status_code == 200

    first_sync = client.post("/api/v1/leetcode/sync")
    assert first_sync.status_code == 200
    body = first_sync.json()
    assert body["new_submissions_added"] == 2
    assert body["stats"]["total_solved"] == 50
    # Unique problem count for weekly_solved counts "two-sum" once!
    assert body["stats"]["weekly_solved"] == 1

    # Immediate second sync triggers cooldown
    cooldown_res = client.post("/api/v1/leetcode/sync")
    assert cooldown_res.status_code == 429

    # Move last_synced_at backward past cooldown to test re-sync deduplication & upstream failure
    repo = LeetCodeRepository(db_session)
    profile = repo.get_profile_by_user_id(user.id)
    assert profile is not None
    profile.last_synced_at = datetime.now(UTC) - timedelta(minutes=31)
    db_session.commit()

    # Re-syncing identical batch should add 0 duplicates
    second_sync = client.post("/api/v1/leetcode/sync")
    assert second_sync.status_code == 200
    assert second_sync.json()["new_submissions_added"] == 0

    # Simulate upstream failure: previous snapshot & submissions must remain intact
    profile.last_synced_at = datetime.now(UTC) - timedelta(minutes=31)
    db_session.commit()
    client.app.dependency_overrides[get_leetcode_client] = lambda: make_mock_leetcode_client(
        fail_on_sync=True
    )
    failed_sync = client.post("/api/v1/leetcode/sync")
    assert failed_sync.status_code == 502

    stats_after = client.get("/api/v1/leetcode/stats")
    assert stats_after.status_code == 200
    assert stats_after.json()["sync_status"] == "failed"
    assert stats_after.json()["total_solved"] == 50
    assert stats_after.json()["weekly_solved"] == 1

    # History preserves all snapshots
    history_res = client.get("/api/v1/leetcode/history")
    assert history_res.status_code == 200
    assert len(history_res.json()["snapshots"]) == 2


def test_sync_resolves_unknown_difficulty_and_caches(
    client: TestClient, db_session: Session
):
    user = _register_and_get_user(client, db_session, "diff@example.com")
    now_ts = int(datetime.now(UTC).timestamp())
    subs = [
        {
            "title": "Two Sum",
            "titleSlug": "two-sum",
            "timestamp": str(now_ts - 60),
            "statusDisplay": "Accepted",
        },
        {
            "title": "Add Two Numbers",
            "titleSlug": "add-two-numbers",
            "timestamp": str(now_ts - 30),
            "statusDisplay": "Accepted",
        },
    ]
    calls: list[str] = []
    client.app.dependency_overrides[get_leetcode_client] = lambda: make_mock_leetcode_client(
        submissions=subs,
        problem_difficulties={"two-sum": "Easy", "add-two-numbers": "Medium"},
        difficulty_calls=calls,
    )

    assert (
        client.post("/api/v1/leetcode/connect", json={"username": "diff_coder"}).status_code
        == 200
    )
    assert client.post("/api/v1/leetcode/sync").status_code == 200
    assert sorted(calls) == ["add-two-numbers", "two-sum"]

    repo = LeetCodeRepository(db_session)
    stored = {row.question_slug: row.difficulty for row in repo.get_submissions(user.id)}
    assert stored == {"two-sum": "Easy", "add-two-numbers": "Medium"}

    profile = repo.get_profile_by_user_id(user.id)
    assert profile is not None
    profile.last_synced_at = datetime.now(UTC) - timedelta(minutes=31)
    db_session.commit()

    # A second sync reuses the cache instead of calling /select again
    assert client.post("/api/v1/leetcode/sync").status_code == 200
    assert sorted(calls) == ["add-two-numbers", "two-sum"]


def test_client_retries_once_on_429_then_succeeds():
    calls: list[int] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(1)
        if len(calls) == 1:
            return httpx.Response(429, headers={"Retry-After": "0"})
        return httpx.Response(200, json={"ok": True})

    client = AlfaLeetCodeClient(transport=httpx.MockTransport(handler))
    data = asyncio.run(client._get_json("/user/solved"))
    assert data == {"ok": True}
    assert len(calls) == 2


def test_client_gives_friendly_error_after_repeated_429():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(429, headers={"Retry-After": "0"})

    client = AlfaLeetCodeClient(transport=httpx.MockTransport(handler))
    with pytest.raises(ExternalServiceError, match="rate limit"):
        asyncio.run(client._get_json("/user/solved"))


def test_group_sync_respects_cooldown_and_reports_members(
    client: TestClient, db_session: Session
):
    _register_and_get_user(client, db_session, "gsync@example.com")
    client.app.dependency_overrides[get_leetcode_client] = lambda: make_mock_leetcode_client()

    connect_res = client.post("/api/v1/leetcode/connect", json={"username": "group_coder"})
    assert connect_res.status_code == 200

    group_res = client.post(
        "/api/v1/groups", json={"name": "Sync Crew", "timezone": "UTC", "weekly_target": 3}
    )
    assert group_res.status_code == 201
    group_id = group_res.json()["id"]

    invite = client.post(
        f"/api/v1/groups/{group_id}/invite", json={"expires_in_hours": 24}
    ).json()
    _register_and_get_user(client, db_session, "noprofile@example.com")
    join_res = client.post("/api/v1/groups/join", json={"invite_code": invite["invite_code"]})
    assert join_res.status_code == 200

    client.post(
        "/api/v1/auth/login",
        json={"email": "gsync@example.com", "password": "password123"},
    )

    first = client.post(f"/api/v1/groups/{group_id}/sync")
    assert first.status_code == 200
    body = first.json()
    assert body["synced_count"] == 1
    assert body["not_connected_count"] == 1
    assert body["cooldown_count"] == 0

    # Inside the 30-minute rest window the linked member is skipped, not re-synced
    second = client.post(f"/api/v1/groups/{group_id}/sync")
    assert second.status_code == 200
    body2 = second.json()
    assert body2["synced_count"] == 0
    assert body2["cooldown_count"] == 1
    assert body2["not_connected_count"] == 1
    cooldown_result = next(r for r in body2["results"] if r["status"] == "cooldown")
    assert cooldown_result["retry_after_seconds"] > 1700
