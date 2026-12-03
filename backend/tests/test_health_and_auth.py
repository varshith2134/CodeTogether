from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.user import User


def test_health_endpoints(client: TestClient):
    res_root = client.get("/health")
    assert res_root.status_code == 200
    assert res_root.json() == {"status": "ok", "database": "connected"}

    res_v1 = client.get("/api/v1/health")
    assert res_v1.status_code == 200
    assert res_v1.json()["status"] == "ok"


def test_register_login_logout_and_password_hashing(client: TestClient, db_session: Session):
    # Protected endpoint rejects unauthenticated user
    assert client.get("/api/v1/users/me").status_code == 401

    reg = client.post(
        "/api/v1/auth/register",
        json={"name": "Alex", "email": "alex@example.com", "password": "strongpassword1"},
    )
    assert reg.status_code == 201
    assert reg.json()["user"]["email"] == "alex@example.com"

    # Password is never stored in plaintext
    db_user = db_session.scalar(select(User).where(User.email == "alex@example.com"))
    assert db_user is not None
    assert db_user.password_hash != "strongpassword1"
    assert db_user.password_hash.startswith("scrypt$")

    # Duplicate email rejected
    dup = client.post(
        "/api/v1/auth/register",
        json={"name": "Alex 2", "email": "alex@example.com", "password": "strongpassword1"},
    )
    assert dup.status_code == 409

    # Authenticated /users/me succeeds
    me = client.get("/api/v1/users/me")
    assert me.status_code == 200
    assert me.json()["name"] == "Alex"

    # Update profile
    upd = client.put("/api/v1/users/me", json={"name": "Alex Rivera"})
    assert upd.status_code == 200
    assert upd.json()["name"] == "Alex Rivera"

    # Logout clears cookie
    client.post("/api/v1/auth/logout")
    assert client.get("/api/v1/users/me").status_code == 401

    # Wrong password rejected
    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "alex@example.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    # Valid login restores access
    good_login = client.post(
        "/api/v1/auth/login",
        json={"email": "alex@example.com", "password": "strongpassword1"},
    )
    assert good_login.status_code == 200
    assert client.get("/api/v1/users/me").status_code == 200


def test_auth_rate_limit_blocks_burst(client: TestClient):
    payload = {"email": "nobody@example.com", "password": "whatever123"}
    responses = [
        client.post("/api/v1/auth/login", json=payload) for _ in range(11)
    ]
    assert responses[0].status_code == 401
    assert responses[-1].status_code == 429
    assert responses[-1].headers.get("Retry-After") is not None
