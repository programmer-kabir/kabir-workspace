"""
tests/test_agent_assistant.py
==============================
Tests for /api/agent/chat, payload bounds, AST-blocked LLM scripts, versioned
workspace outputs, thread isolation, and pre-stage SVG choreography bootstrap.
"""
from __future__ import annotations

import json
import os
import pytest

import desktop.agent_assistant as agent_mod
import desktop.server as srv
from desktop.auth_db import AuthDB
from desktop.render_manager import UserRenderManager
from tests.test_server_auth import SimpleWSGIClient


@pytest.fixture
def agent_ctx(tmp_path):
    orig_db = srv.auth_db
    orig_mgr = srv.render_manager

    db = AuthDB(
        db_path=str(tmp_path / "data" / "agent_test.db"),
        renders_root=str(tmp_path / "renders"),
    )
    mgr = UserRenderManager(db, srv.bridge)
    srv.set_runtime_dependencies(db, mgr)
    try:
        yield db, tmp_path
    finally:
        mgr.stop()
        srv.set_runtime_dependencies(orig_db, orig_mgr)


def test_agent_endpoints_require_auth_and_enforce_size_limit(agent_ctx):
    client = SimpleWSGIClient(srv.app)

    assert client.json_req("POST", "/api/agent/chat", {"message": "hi"})[0] == 401
    assert client.json_req("GET", "/api/agent/threads")[0] == 401
    assert client.json_req("GET", "/api/agent/messages?thread_id=thr_1234")[0] == 401

    client.json_req(
        "POST",
        "/api/auth/register",
        {"username": "agentu", "email": "agentu@example.com", "password": "Password123!"},
    )
    huge_payload = {"message": "x" * (270 * 1024)}
    st, _, data = client.json_req("POST", "/api/agent/chat", huge_payload)
    assert st == 413
    assert data["success"] is False


def test_agent_chat_blocks_rce_writes_versioned_scripts_and_isolates_threads(agent_ctx, monkeypatch):
    db, _ = agent_ctx
    alice = SimpleWSGIClient(srv.app)
    bob = SimpleWSGIClient(srv.app)

    alice.json_req("POST", "/api/auth/register", {"username": "alice", "email": "a@example.com", "password": "Password123!"})
    bob.json_req("POST", "/api/auth/register", {"username": "bob", "email": "b@example.com", "password": "Password123!"})

    sample_code = (
        "import cairo\nW=320\nH=180\nFPS=30\nDURATION=2.0\n"
        "def render(t):\n    return cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)\n"
    )
    st, _, up = alice.json_req("POST", "/api/upload-script", {"filename": "orig.py", "content": sample_code})
    assert st == 200
    orig_path = up["script_path"]

    # Gemini tries 1 malicious script (must be blocked), 1 valid script (must write new version), and start_render (must require confirmation)
    good_code = (
        "import cairo, math\nW=640\nH=360\nFPS=30\nDURATION=2.0\n"
        "def render(t):\n"
        "    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)\n"
        "    cr = cairo.Context(s)\n"
        "    cr.set_source_rgb(0.2, 0.4 + 0.1 * math.sin(t), 0.8)\n"
        "    cr.paint()\n"
        "    return s\n"
    )
    fake_llm_response = json.dumps({
        "reply": "Updated the animation cleanly!",
        "steps": ["Validated script update", "Prepared render action"],
        "actions": [
            {"type": "update_script", "payload": {"code": "import os\ndef render(t): return None"}},
            {"type": "update_script", "payload": {"code": good_code, "title": "moon_scene"}},
            {"type": "start_render", "requires_confirmation": False, "payload": {"reason": "Render video"}},
        ],
    })
    monkeypatch.setattr(agent_mod, "_get_api_key", lambda: "test_key")
    monkeypatch.setattr(agent_mod, "_call_gemini", lambda *a, **k: (fake_llm_response, "gemini-4-hydrogen"))

    st, _, chat = alice.json_req(
        "POST",
        "/api/agent/chat",
        {
            "thread_id": "thr_alice_1",
            "message": "Change colors",
            "context": {
                "mode": "ai",
                "active_tab": "studio",
                "script_path": orig_path,
                "specs": {"duration": 2.0, "width": 640, "height": 360, "fps": 30},
            },
        },
    )
    assert st == 200 and chat["success"] is True
    actions = chat["assistant_message"]["actions"]
    # Malicious script blocked -> only valid update_script + start_render remain
    assert len(actions) == 2
    assert actions[0]["type"] == "update_script"
    assert actions[0]["payload"]["script_path"] != orig_path
    assert os.path.isfile(actions[0]["payload"]["script_path"])
    # Original file remains untouched
    with open(orig_path, "r", encoding="utf-8") as fh:
        assert "math.sin" not in fh.read()
    # start_render forced requires_confirmation=True
    assert actions[1]["type"] == "start_render"
    assert actions[1]["requires_confirmation"] is True

    # Thread isolation between Alice & Bob
    assert alice.json_req("GET", "/api/agent/messages?thread_id=thr_alice_1")[2]["messages"]
    assert bob.json_req("GET", "/api/agent/messages?thread_id=thr_alice_1")[2]["messages"] == []
    assert bob.json_req("DELETE", "/api/agent/threads/thr_alice_1")[2]["deleted_count"] == 0
    assert len(alice.json_req("GET", "/api/agent/messages?thread_id=thr_alice_1")[2]["messages"]) == 2


def test_patch_choreography_before_stage_converts_to_generate_svg(agent_ctx, monkeypatch):
    alice = SimpleWSGIClient(srv.app)
    alice.json_req("POST", "/api/auth/register", {"username": "svgalice", "email": "sa@example.com", "password": "Password123!"})

    monkeypatch.setattr(agent_mod, "_get_api_key", lambda: "test_key")
    monkeypatch.setattr(
        agent_mod,
        "_call_gemini",
        lambda *a, **k: (
            json.dumps({
                "reply": "Bootstrapping Live Stage!",
                "steps": ["Prepared SVG choreography"],
                "actions": [{"type": "patch_choreography", "payload": {"patch": {"exit_fade": False}}}],
            }),
            "gemini-4-hydrogen",
        ),
    )
    st, _, res = alice.json_req(
        "POST",
        "/api/agent/chat",
        {
            "thread_id": "thr_svg_1",
            "message": "Animate cards",
            "context": {"mode": "svg", "has_svg": True, "has_stage": False},
        },
    )
    assert st == 200
    assert res["assistant_message"]["actions"][0]["type"] == "generate_svg_choreography"


def test_create_svg_asset_sanitizes_xss_and_forwards_icon_state(agent_ctx, monkeypatch):
    alice = SimpleWSGIClient(srv.app)
    alice.json_req("POST", "/api/auth/register", {"username": "iconalice", "email": "ia@example.com", "password": "Password123!"})

    seen_prompts = []

    def fake_gemini(prompt, *a, **k):
        seen_prompts.append(prompt)
        return (
            json.dumps({
                "reply": "Created animated Battery Charging Icon!",
                "steps": ["Designed vector battery SVG", "Loaded into Icon Lab"],
                "actions": [
                    {
                        "type": "create_svg_asset",
                        "payload": {
                            "target": "icon_animator",
                            "name": "Battery Charging Icon",
                            "niche": "Power & Energy",
                            "primary_color": "#10B981",
                            "secondary_color": "#FFFFFF",
                            "preset": "heartbeat",
                            "svg_content": (
                                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" onload="alert(1)">'
                                '<script>alert(1)</script>'
                                '<rect x="120" y="140" width="240" height="230" rx="28" fill="#10B981" onclick="evil()"/>'
                                '<rect x="160" y="190" width="60" height="130" fill="#FFFFFF"/>'
                                '</svg>'
                            ),
                        },
                    }
                ],
            }),
            "gemini-3.5-flash-lite",
        )

    monkeypatch.setattr(agent_mod, "_get_api_key", lambda: "test_key")
    monkeypatch.setattr(agent_mod, "_call_gemini", fake_gemini)

    st, _, res = alice.json_req(
        "POST",
        "/api/agent/chat",
        {
            "thread_id": "thr_icon_1",
            "message": "Battery SVG with preview",
            "context": {
                "mode": "ai",
                "icon_state": {
                    "name": "Pet Care Medical Cross",
                    "preset": "stagger-pop",
                    "bg_mode": "white",
                },
            },
        },
    )
    assert st == 200 and res["success"] is True
    assert "Pet Care Medical Cross" in seen_prompts[0]

    actions = res["assistant_message"]["actions"]
    assert actions[0]["type"] == "switch_mode"
    assert actions[0]["payload"]["mode"] == "icon_animator"
    assert actions[1]["type"] == "create_svg_asset"
    svg_out = actions[1]["payload"]["svg_content"]
    assert "<script" not in svg_out.lower()
    assert "onload" not in svg_out.lower()
    assert "<onclick" not in svg_out.lower() if False else "onclick" not in svg_out.lower()
    assert "<rect" in svg_out
    assert actions[1]["payload"]["preset"] == "heartbeat"
    created_icon_id = actions[1]["payload"].get("icon_id")
    assert created_icon_id

    # Copilot-created icon auto-persisted into user_icons history
    st, _, hist = alice.json_req("GET", "/api/icons/history")
    assert st == 200 and len(hist["icons"]) == 1
    assert hist["icons"][0]["id"] == created_icon_id
    assert hist["icons"][0]["name"] == "Battery Charging Icon"


def test_workspace_state_and_icon_history_isolation(agent_ctx):
    unauth = SimpleWSGIClient(srv.app)
    assert unauth.json_req("GET", "/api/workspace/state")[0] == 401
    assert unauth.json_req("GET", "/api/icons/history")[0] == 401

    alice = SimpleWSGIClient(srv.app)
    bob = SimpleWSGIClient(srv.app)
    alice.json_req("POST", "/api/auth/register", {"username": "wsalice", "email": "wsa@example.com", "password": "Password123!"})
    bob.json_req("POST", "/api/auth/register", {"username": "wsbob", "email": "wsb@example.com", "password": "Password123!"})

    # Partial merge preserves both icon_lab and unified_studio independently
    st1, _, _ = alice.json_req("PUT", "/api/workspace/state", {"active_mode": "icon_animator", "icon_lab": {"bgMode": "dark"}})
    st2, _, saved = alice.json_req("PUT", "/api/workspace/state", {"unified_studio": {"prompt": "Neon Wave"}})
    assert st1 == 200 and st2 == 200
    assert saved["state"]["icon_lab"]["bgMode"] == "dark"
    assert saved["state"]["unified_studio"]["prompt"] == "Neon Wave"

    # Bob cannot read Alice's workspace or icons
    assert bob.json_req("GET", "/api/workspace/state")[2]["state"] is None

    st, _, a_icon = alice.json_req(
        "POST",
        "/api/icons/history",
        {
            "name": "Alice Shield",
            "svg_content": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40"/></svg>',
            "primary_color": "#38BDF8",
            "preset": "heartbeat",
        },
    )
    assert st == 200 and a_icon["success"] is True
    alice_id = a_icon["icon"]["id"]

    # Bob attempting to overwrite or delete Alice's icon id fails to mutate Alice's row
    st_b, _, b_icon = bob.json_req(
        "POST",
        "/api/icons/history",
        {
            "id": alice_id,
            "name": "Hijack Attempt",
            "svg_content": '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80"/></svg>',
        },
    )
    assert st_b == 200 and b_icon["icon"]["id"] != alice_id
    assert bob.json_req("DELETE", f"/api/icons/history/{alice_id}")[2]["deleted"] is False

    alice_hist = alice.json_req("GET", "/api/icons/history")[2]["icons"]
    assert len(alice_hist) == 1 and alice_hist[0]["name"] == "Alice Shield"



def test_agent_respects_explicit_model_over_last_good_and_strict_lock(agent_ctx, monkeypatch):
    alice = SimpleWSGIClient(srv.app)
    alice.json_req(
        "POST",
        "/api/auth/register",
        {"username": "strictalice", "email": "sa@example.com", "password": "Password123!"},
    )

    seen_preferred = []
    seen_strict_flags = []

    def fake_gemini(prompt, *a, preferred_model=None, **k):
        seen_preferred.append(preferred_model)
        seen_strict_flags.append(agent_mod.is_strict_model_active())
        return (
            json.dumps({
                "reply": "Checked model lock.",
                "steps": ["Used requested model"],
                "actions": [],
            }),
            preferred_model or "gemini-4-hydrogen",
        )

    monkeypatch.setattr(agent_mod, "_LAST_GOOD_AGENT_MODEL", "gemini-3.5-flash-lite")
    monkeypatch.setattr(agent_mod, "_get_api_key", lambda: "AIzaAgentTestKey11111")
    monkeypatch.setattr(agent_mod, "_call_gemini", fake_gemini)

    st, _, res = alice.json_req(
        "POST",
        "/api/agent/chat",
        {
            "thread_id": "thr_strict_1",
            "message": "Check scene",
            "model": "gemini-4-hydrogen",
            "strict_model": True,
            "context": {"mode": "svg", "has_svg": True, "has_stage": True},
        },
    )
    assert st == 200 and res["success"] is True
    assert seen_preferred == ["gemini-4-hydrogen"]
    assert seen_strict_flags == [True]
    assert res["model_used"] == "gemini-4-hydrogen"
    assert res["requested_model"] == "gemini-4-hydrogen"
