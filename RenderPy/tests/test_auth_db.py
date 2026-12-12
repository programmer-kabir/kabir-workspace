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


def test_user_api_key_pool_rules_and_isolation(db: AuthDB):
    alice = db.register_user("keyalice", "keyalice@example.com", "AlicePass123!")
    bob = db.register_user("keybob", "keybob@example.com", "BobPass123!")

    # Initial setup enforces >=3 unique valid keys
    with pytest.raises(AuthValidationError):
        db.save_user_api_keys(alice["id"], ["AIzaKeyAlpha1111", "AIzaKeyBeta2222"], mode="append")
    with pytest.raises(AuthValidationError):
        db.save_user_api_keys(
            alice["id"],
            ["AIzaKeyAlpha1111", "AIzaKeyAlpha1111", "AIzaKeyBeta2222"],
            mode="replace",
        )
    with pytest.raises(AuthValidationError):
        db.save_user_api_keys(alice["id"], ["short", "AIzaKeyBeta2222", "AIzaKeyGamma3333"], mode="replace")

    saved = db.save_user_api_keys(
        alice["id"],
        [
            {"api_key": "AIzaKeyAlpha111111", "label": "Primary"},
            {"api_key": "AIzaKeyBeta222222", "label": "Backup 1"},
            {"api_key": "AIzaKeyGamma333333", "label": "Backup 2"},
        ],
        mode="replace",
    )
    assert len(saved) == 3
    assert all("api_key" not in item and "••••" in item["masked_key"] for item in saved)
    assert db.get_raw_user_api_keys(alice["id"]) == [
        "AIzaKeyAlpha111111",
        "AIzaKeyBeta222222",
        "AIzaKeyGamma333333",
    ]
    assert db.list_user_api_keys(bob["id"]) == []

    # Later the user can add 1 or more keys anytime ("pore ja ditam pair")
    expanded = db.save_user_api_keys(
        alice["id"],
        [{"api_key": "AIzaKeyDelta444444", "label": "Extra 4"}],
        mode="append",
    )
    assert len(expanded) == 4

    # Deleting above floor works; dropping below 3 is rejected unless clearing all
    remaining = db.delete_user_api_key(alice["id"], expanded[3]["id"])
    assert len(remaining) == 3
    with pytest.raises(AuthValidationError):
        db.delete_user_api_key(alice["id"], remaining[0]["id"])
    with pytest.raises(AuthValidationError):
        db.delete_user_api_key(bob["id"], remaining[0]["id"])

    assert db.clear_user_api_keys(alice["id"]) == 3
    assert db.list_user_api_keys(alice["id"]) == []


def test_api_key_usage_telemetry_and_shared_bucket_detection(db: AuthDB):
    alice = db.register_user("telemetry_alice", "talice@example.com", "AlicePass123!")
    db.save_user_api_keys(
        alice["id"],
        [
            {"api_key": "AIzaKeyAlpha1111111", "label": "K1"},
            {"api_key": "AIzaKeyBeta2222222", "label": "K2"},
            {"api_key": "AIzaKeyGamma333333", "label": "K3"},
        ],
        mode="replace",
    )

    err_msg_1 = "Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 20, model: gemini-4-hydrogen. Please retry in 3h7m26s."
    err_msg_2 = "Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 20, model: gemini-4-hydrogen. Please retry in 3h7m24s."
    db.record_api_key_event("AIzaKeyAlpha1111111", "gemini-4-hydrogen", 429, err_msg_1)
    db.record_api_key_event("AIzaKeyBeta2222222", "gemini-4-hydrogen", 429, err_msg_2)
    db.record_api_key_event("AIzaKeyGamma333333", "gemini-4-hydrogen", 200, "")

    recs = db.get_user_api_key_records(alice["id"])
    rows, summary = db.get_keys_usage_details(
        recs,
        focus_model="gemini-4-hydrogen",
        known_limits={"gemini-4-hydrogen": 20},
    )
    assert len(rows) == 3
    assert all("api_key" not in r for r in rows)

    k1 = next(r for r in rows if r["label"] == "K1")
    k3 = next(r for r in rows if r["label"] == "K3")
    assert k1["focus_usage"]["daily_limit"] == 20
    assert k1["focus_usage"]["limit_verified"] is True
    assert k1["focus_usage"]["remaining_est"] == 0
    assert k1["focus_usage"]["cooldown_active"] is True
    assert k1["focus_usage"]["reset_in_seconds"] > 10000
    assert k3["requests_today"] == 1
    assert k3["focus_usage"]["remaining_est"] == 19
    assert k3["focus_usage"]["cooldown_active"] is False

    assert summary["focus_working"] == 1
    assert summary["focus_exhausted"] == 2
    assert summary["focus_remaining_est"] == 19
    assert summary["shared_bucket_suspected"] is True
