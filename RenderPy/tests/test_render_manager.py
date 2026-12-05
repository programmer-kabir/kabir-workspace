"""
tests/test_render_manager.py
============================
Unit tests for multi-user render job queueing, owner isolation, and DB auto-save.
"""
import os
import time
import pytest

from core.progress import RenderResult
from desktop.auth_db import AuthDB
from desktop.bridge import RenderPyBridge
from desktop.render_manager import ManagedRenderJob, UserRenderManager


@pytest.fixture
def env_setup(tmp_path):
    db = AuthDB(
        db_path=str(tmp_path / "data" / "test.db"),
        renders_root=str(tmp_path / "renders"),
    )
    bridge = RenderPyBridge()
    root = os.path.dirname(os.path.dirname(__file__))
    sample_script = os.path.join(root, "examples", "bouncing_ball.py")
    alice = db.register_user("alice", "alice@example.com", "AlicePass123!")
    bob = db.register_user("bob", "bob@example.com", "BobPass123!")
    return db, bridge, sample_script, alice, bob


def _wait_until(predicate, timeout=5.0):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if predicate():
            return True
        time.sleep(0.03)
    return False


def test_submit_and_auto_save_video_per_user(env_setup):
    db, bridge, sample_script, alice, bob = env_setup

    def fake_runner(job: ManagedRenderJob, on_event):
        on_event("progress", {"percent": 50.0, "frame": 1, "total_frames": 2, "fps": 30.0, "eta_seconds": 0.1})
        os.makedirs(os.path.dirname(job.final_path), exist_ok=True)
        with open(job.final_path, "wb") as fh:
            fh.write(b"FAKE_MP4_BYTES")
        res = RenderResult(
            frames_rendered=2,
            frames_errored=0,
            elapsed_seconds=0.1,
            output_path=job.final_path,
            cancelled=False,
            output_size_bytes=14,
        )
        on_event("finish", {"frames_rendered": 2, "elapsed_seconds": 0.1})
        return res

    mgr = UserRenderManager(db, bridge, job_runner=fake_runner)
    try:
        sub = mgr.submit_render(
            alice["id"],
            {
                "script_path": sample_script,
                "title": "Alice Clip",
                "source_mode": "svg",
                "svg_content": "<svg/>",
                "choreography_plan": {"fps": 60},
                "duration": 1.0,
                "width": 640,
                "height": 360,
                "fps": 30,
                "format": "mp4",
            },
        )
        assert sub["success"] is True
        job_id = sub["job_id"]

        assert _wait_until(lambda: mgr.get_status(alice["id"], job_id).get("status") == "completed")
        st = mgr.get_status(alice["id"], job_id)
        assert st["running"] is False
        assert st["result"]["video_id"] == sub["video_id"]

        # Bob cannot view or cancel Alice's job
        bob_view = mgr.get_status(bob["id"], job_id)
        assert bob_view["status"] == "not_found"
        assert mgr.cancel_job(bob["id"], job_id)["success"] is False

        # Auto-saved in SQLite videos table without extra HTTP call
        alice_videos = db.list_user_videos(alice["id"])
        assert alice_videos["total"] == 1
        assert alice_videos["videos"][0]["title"] == "Alice Clip"
        assert alice_videos["videos"][0]["file_size_bytes"] == 14
        assert db.list_user_videos(bob["id"])["total"] == 0
    finally:
        mgr.stop()


def test_queued_second_user_job_can_be_cancelled(env_setup):
    db, bridge, sample_script, alice, bob = env_setup
    gate_started = False

    def blocking_runner(job: ManagedRenderJob, on_event):
        nonlocal gate_started
        gate_started = True
        for _ in range(40):
            if job.cancel_event.is_set():
                return RenderResult(0, 0, 0.0, job.final_path, cancelled=True)
            time.sleep(0.02)
        with open(job.final_path, "wb") as fh:
            fh.write(b"OK")
        return RenderResult(1, 0, 0.1, job.final_path, cancelled=False, output_size_bytes=2)

    mgr = UserRenderManager(db, bridge, job_runner=blocking_runner)
    try:
        j1 = mgr.submit_render(alice["id"], {"script_path": sample_script, "duration": 1.0})
        assert j1["success"] is True
        assert _wait_until(lambda: gate_started)

        j2 = mgr.submit_render(bob["id"], {"script_path": sample_script, "duration": 1.0})
        assert j2["success"] is True
        assert mgr.get_status(bob["id"], j2["job_id"])["queued"] is True

        # Bob cancels only his own queued job; Alice stays unaffected
        cancel_res = mgr.cancel_job(bob["id"], j2["job_id"])
        assert cancel_res["success"] is True
        assert mgr.get_status(bob["id"], j2["job_id"])["status"] == "cancelled"

        assert _wait_until(lambda: mgr.get_status(alice["id"], j1["job_id"])["status"] == "completed")
        assert db.list_user_videos(alice["id"])["total"] == 1
        assert db.list_user_videos(bob["id"])["total"] == 0
    finally:
        mgr.stop()
