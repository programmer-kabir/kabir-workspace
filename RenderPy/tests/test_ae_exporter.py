"""
tests/test_ae_exporter.py
=========================
Tests for Adobe After Effects ExtendScript (.jsx) generation and /api/svg/export-ae.
"""
from __future__ import annotations

import json
import re
import pytest

import desktop.server as srv
from desktop.ae_exporter import build_after_effects_jsx
from desktop.auth_db import AuthDB
from desktop.render_manager import UserRenderManager
from tests.test_server_auth import SimpleWSGIClient


SAMPLE_SVG = """
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 120">
  <g id="card_hero">
    <rect x="10" y="10" width="180" height="100" rx="12" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/>
    <path d="M40 40 C60 20, 90 20, 110 40 L110 80 L40 80 Z" fill="#38bdf8"/>
    <circle cx="150" cy="60" r="18" fill="#10b981"/>
    <polygon points="150,48 158,64 142,64" fill="#ffffff"/>
  </g>
</svg>
"""


def _extract_embedded_json(jsx_code: str, var_name: str):
    m = re.search(rf"var {var_name} = (\{{.*?\}});\n", jsx_code)
    assert m is not None, f"Missing {var_name} JSON block in JSX output"
    return json.loads(m.group(1))


def test_build_ae_jsx_shapes_trim_camera_and_security():
    inj_svg = """
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g id="bad&quot;};alert(1);//">
        <path d="M20 20 L100 20 L100 100 Z" fill="#38bdf8" stroke="#ffffff" stroke-width="3"/>
      </g>
      <g id="badge_target">
        <circle cx="90" cy="30" r="12" fill="#f59e0b"/>
      </g>
    </svg>
    """
    res = build_after_effects_jsx(
        svg_content=inj_svg,
        choreography_plan={
            "scene_summary": "Quote\"; alert(2); //",
            "background": {"top_hex": "#0f172a", "bottom_hex": "#1e293b"},
            "camera_motion": {"zoom_amp": 0.08, "pan_x": 0.03, "pan_y": -0.02},
            "groups": [
                {
                    "name": 'bad"};alert(1);//',
                    "enter_from": "left",
                    "enter_delay": 0.1,
                    "enter_dur": 0.25,
                    "bob_y": 0.03,
                    "gestures": {
                        "0": {"kind": "stroke_draw", "start_u": 0.2, "dur_u": 0.3}
                    },
                }
            ],
        },
        width=1920,
        height=1080,
        fps=60,
        duration=4.0,
        project_name='evil");alert(9);//Hero',
    )
    assert res["success"] is True
    assert res["filename"].endswith("_ae.jsx")
    assert res["layer_count"] >= 1

    jsx = res["jsx_code"]
    assert "ADBE Vector Shape - Group" in jsx
    assert "ADBE Vector Graphic - Fill" in jsx
    assert "ADBE Vector Filter - Trim" in jsx
    assert "ADBE Ramp" in jsx
    assert "RenderPy Camera Control" in jsx

    specs = _extract_embedded_json(jsx, "SPECS")
    assert specs["width"] == 1920 and specs["height"] == 1080 and specs["fps"] == 60 and specs["duration"] == 4.0

    scene = _extract_embedded_json(jsx, "SCENE")
    assert scene["camera"]["enabled"] is True
    assert len(scene["layers"]) >= 1
    first_layer = scene["layers"][0]
    first_subpath = first_layer["elements"][0]["subpaths"][0]
    assert first_subpath["c"] is True
    assert len(first_subpath["v"]) == len(first_subpath["i"]) == len(first_subpath["o"])
    # Ensure no raw unescaped alert payload broke out of JSON strings
    assert 'evil");alert(9)' not in jsx


def test_build_ae_jsx_rejects_invalid_svg():
    bad = build_after_effects_jsx("<svg xmlns='http://www.w3.org/2000/svg'></svg>")
    assert bad["success"] is False

    empty = build_after_effects_jsx("not an svg")
    assert empty["success"] is False


@pytest.fixture
def ae_srv_ctx(tmp_path):
    orig_db = srv.auth_db
    orig_mgr = srv.render_manager
    db = AuthDB(
        db_path=str(tmp_path / "data" / "ae_srv.db"),
        renders_root=str(tmp_path / "renders"),
    )
    mgr = UserRenderManager(db, srv.bridge)
    srv.set_runtime_dependencies(db, mgr)
    try:
        yield db
    finally:
        mgr.stop()
        srv.set_runtime_dependencies(orig_db, orig_mgr)


def test_api_svg_export_ae_auth_validation_and_download(ae_srv_ctx):
    client = SimpleWSGIClient(srv.app)

    assert client.json_req("POST", "/api/svg/export-ae", {"svg_content": SAMPLE_SVG})[0] == 401

    st_reg, _, _ = client.json_req(
        "POST",
        "/api/auth/register",
        {"username": "aeuser", "email": "ae@example.com", "password": "Password1!"},
    )
    assert st_reg == 201

    st_bad, _, err_res = client.json_req("POST", "/api/svg/export-ae", {"svg_content": "<svg></svg>"})
    assert st_bad == 400 and err_res["success"] is False

    st_ok, hdrs, raw_jsx = client.request(
        "POST",
        "/api/svg/export-ae",
        json_body={
            "svg_content": SAMPLE_SVG,
            "width": 1280,
            "height": 720,
            "fps": 30,
            "duration": 5.0,
            "project_name": "Hero Rocket",
        },
    )
    assert st_ok == 200
    assert "application/javascript" in "".join(hdrs.get("content-type", [])).lower()
    disp = "".join(hdrs.get("content-disposition", []))
    assert "Hero_Rocket_ae.jsx" in disp
    jsx_text = raw_jsx.decode("utf-8")
    assert "app.beginUndoGroup" in jsx_text and "ADBE Vector Shape" in jsx_text
