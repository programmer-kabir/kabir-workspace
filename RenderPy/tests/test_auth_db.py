"""
tests/test_auth_db.py
=====================
Unit tests for SQLite authentication, sessions, path safety, and per-user video storage.
"""
import os
import pytest

from desktop.auth_db import (
    AuthConflictError,
    AuthDB,
    AuthValidationError,
    hash_password,
    verify_password,
)


@pytest.fixture
def db(tmp_path) -> AuthDB:
    return AuthDB(
        db_path=str(tmp_path / "data" / "test.db"),
        renders_root=str(tmp_path / "renders"),
    )


def test_password_hashing_and_verification():
    hashed = hash_password("StrongPass123!")
    assert hashed.startswith("scrypt$")
    assert verify_password("StrongPass123!", hashed) is True
    assert verify_password("WrongPass123!", hashed) is False
    assert verify_password("", hashed) is False
    assert verify_password("StrongPass123!", "corrupted-hash") is False


def test_register_validation_and_conflicts(db: AuthDB):
    with pytest.raises(AuthValidationError):
        db.register_user("a", "user@example.com", "StrongPass123!")
    with pytest.raises(AuthValidationError):
        db.register_user("validuser", "bad-email", "StrongPass123!")
    with pytest.raises(AuthValidationError):
        db.register_user("validuser", "user@example.com", "short")

    user = db.register_user("KabirDev", "Kabir@Example.COM", "SecretPass99!")
    assert user["username"] == "KabirDev"
    assert user["email"] == "kabir@example.com"
    assert "password_hash" not in user

    # Duplicate username (case-insensitive)
    with pytest.raises(AuthConflictError):
        db.register_user("kabirdev", "other@example.com", "SecretPass99!")

    # Duplicate email (case-insensitive)
    with pytest.raises(AuthConflictError):
        db.register_user("other_user", "KABIR@example.com", "SecretPass99!")


def test_login_and_session_lifecycle(db: AuthDB):
    created = db.register_user("alice", "alice@example.com", "AlicePass123!")

    assert db.authenticate_user("alice", "WrongPass123!") is None
    assert db.authenticate_user("nobody", "AlicePass123!") is None

    by_name = db.authenticate_user("ALICE", "AlicePass123!")
    by_email = db.authenticate_user("Alice@Example.com", "AlicePass123!")
    assert by_name is not None and by_name["id"] == created["id"]
    assert by_email is not None and by_email["id"] == created["id"]

    token = db.create_session(created["id"])
    resolved = db.get_user_by_session_token(token)
    assert resolved is not None
    assert resolved["id"] == created["id"]

    db.delete_session(token)
    assert db.get_user_by_session_token(token) is None


def test_video_crud_and_owner_isolation(db: AuthDB):
    alice = db.register_user("alice", "alice@example.com", "AlicePass123!")
    bob = db.register_user("bob", "bob@example.com", "BobPass123!")

    v1 = db.create_video_record(
        user_id=alice["id"],
        title="Hydrogen Launch",
        source_mode="svg",
        rel_path=f"users/{alice['id']}/vid_1.mp4",
        fmt="mp4",
        width=1920,
        height=1080,
        fps=60,
        duration=8.0,
        file_size_bytes=123456,
        svg_content="<svg><circle/></svg>",
        choreography_plan={"cards": []},
        video_id="vid_1",
    )
    assert v1["has_project_data"] is True
    assert v1["stream_url"] == "/api/videos/vid_1/stream"

    # List returns summary without heavy blobs
    alice_list = db.list_user_videos(alice["id"])
    assert alice_list["total"] == 1
    assert "svg_content" not in alice_list["videos"][0]

    # Bob sees nothing and cannot inspect, rename, or delete Alice's video
    assert db.list_user_videos(bob["id"])["total"] == 0
    assert db.get_user_video(bob["id"], "vid_1") is None
    assert db.rename_user_video(bob["id"], "vid_1", "Stolen") is None
    assert db.delete_user_video(bob["id"], "vid_1") is None

    # Alice can fetch full detail, rename, search, and delete
    detail = db.get_user_video(alice["id"], "vid_1")
    assert detail is not None
    assert detail["svg_content"] == "<svg><circle/></svg>"
    assert detail["choreography_plan"] == {"cards": []}

    renamed = db.rename_user_video(alice["id"], "vid_1", "Hydrogen Pro")
    assert renamed is not None and renamed["title"] == "Hydrogen Pro"

    search_hit = db.list_user_videos(alice["id"], q="pro", mode="svg")
    assert search_hit["total"] == 1
    assert db.list_user_videos(alice["id"], mode="ai")["total"] == 0

    deleted = db.delete_user_video(alice["id"], "vid_1")
    assert deleted is not None and deleted["id"] == "vid_1"
    assert db.list_user_videos(alice["id"])["total"] == 0


def test_safe_user_path_blocks_traversal_and_cross_user(db: AuthDB):
    alice = db.register_user("alice", "alice@example.com", "AlicePass123!")
    bob = db.register_user("bob", "bob@example.com", "BobPass123!")

    good = db.resolve_safe_user_path(f"users/{alice['id']}/vid_1.mp4", alice["id"])
    assert good is not None and good.endswith(os.path.join(alice["id"], "vid_1.mp4"))

    assert db.resolve_safe_user_path(f"users/{bob['id']}/vid_1.mp4", alice["id"]) is None
    assert db.resolve_safe_user_path("../../etc/passwd", alice["id"]) is None
    assert db.is_path_in_user_dir(good, bob["id"]) is False
