import json
from collections.abc import Generator
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.v1.leetcode import get_leetcode_client
from app.core.database import get_db
from app.main import create_app
from app.models import Base
from app.services.leetcode.client import AlfaLeetCodeClient


def make_mock_leetcode_client(
    *,
    fail_on_sync: bool = False,
    not_found_users: set[str] | None = None,
    submissions: list[dict[str, Any]] | None = None,
    solved: dict[str, Any] | None = None,
    problem_difficulties: dict[str, str] | None = None,
    difficulty_calls: list[str] | None = None,
) -> AlfaLeetCodeClient:
    not_found = not_found_users or set()
    difficulties = problem_difficulties or {}

    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path.strip("/")

        if path == "select":
            slug = request.url.params.get("titleSlug", "")
            if difficulty_calls is not None:
                difficulty_calls.append(slug)
            if slug in difficulties:
                return httpx.Response(
                    200, json={"titleSlug": slug, "difficulty": difficulties[slug]}
                )
            return httpx.Response(404, json={"errors": [{"message": "Problem not found"}]})

        parts = path.split("/")
        username = parts[0]

        if username in not_found:
            return httpx.Response(404, json={"errors": [{"message": "User not found"}]})

        if len(parts) == 1:
            return httpx.Response(200, json={"username": username, "name": f"User {username}"})

        if fail_on_sync:
            return httpx.Response(503, json={"message": "Upstream temporarily unavailable"})

        endpoint = parts[1]
        if endpoint == "solved":
            return httpx.Response(
                200,
                json=solved
                or {
                    "solvedProblem": 120,
                    "easySolved": 60,
                    "mediumSolved": 45,
                    "hardSolved": 15,
                },
            )
        if endpoint == "contest":
            return httpx.Response(200, json={"contestRating": 1650.4})
        if endpoint == "acSubmission":
            payload = {"submission": submissions if submissions is not None else []}
            return httpx.Response(200, json=payload)
        if endpoint == "calendar":
            return httpx.Response(
                200,
                json={"submissionCalendar": json.dumps({"1733011200": 2, "1733097600": 3})},
            )
        return httpx.Response(404, json={"detail": "Not found"})

    return AlfaLeetCodeClient(
        base_url="https://mock.leetcode.local",
        transport=httpx.MockTransport(handler),
    )


@pytest.fixture()
def db_session() -> Generator[Session, None, None]:
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(
        bind=engine, autoflush=False, autocommit=False, expire_on_commit=False
    )
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    app = create_app()

    def _override_get_db() -> Generator[Session, None, None]:
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = _override_get_db
    app.dependency_overrides[get_leetcode_client] = lambda: make_mock_leetcode_client()

    with TestClient(app) as test_client:
        yield test_client
