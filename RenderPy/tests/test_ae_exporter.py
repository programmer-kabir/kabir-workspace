"""
tests/test_ae_exporter.py
=========================
Tests for Adobe After Effects ExtendScript (.jsx) generation and /api/svg/export-ae.
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import pytest

import desktop.ae_exporter as ae_mod
import desktop.server as srv
from desktop.ae_exporter import (
    build_after_effects_aep,
    build_after_effects_jsx,
    detect_after_effects,
)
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
                    "shadow": True,
                    "gestures": {
                        "0": {"kind": "stroke_draw", "start_u": 0.2, "dur_u": 0.3}
                    },
                },
                {
                    "name": "badge_target",
                    "role": "card",
                    "shadow": True,
                    "gestures": {
                        "1": {"kind": "wiggle", "amp": 0.08, "freq": 1.2}
                    },
                },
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
    assert "ADBE Drop Shadow" in jsx
    assert "ADBE Vector Transform Group" in jsx
    assert "for (var eIdx = elems.length - 1; eIdx >= 0; eIdx--)" in jsx
    assert "// 5A. Wire Parent-Child Hierarchy" in jsx
    assert "// 5B. Apply Keyframes & Expressions" in jsx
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


def test_detect_after_effects_override_and_disabled(tmp_path, monkeypatch):
    fake_bin = tmp_path / "Adobe After Effects 2025" / "Support Files" / "AfterFX.exe"
    fake_bin.parent.mkdir(parents=True)
    fake_bin.write_bytes(b"stub")

    monkeypatch.delenv("RENDERPY_DISABLE_LOCAL_AE_EXEC", raising=False)
    info = detect_after_effects(str(fake_bin))
    assert info["installed"] is True
    assert info["aep_supported"] is True
    assert info["version"] == "Adobe After Effects 2025"
    assert info["binary_path"] == os.path.realpath(str(fake_bin))

    monkeypatch.setenv("RENDERPY_DISABLE_LOCAL_AE_EXEC", "1")
    disabled_info = detect_after_effects(str(fake_bin))
    assert disabled_info["installed"] is False
    assert disabled_info["disabled"] is True
    assert disabled_info["aep_supported"] is False


def test_headless_jsx_and_consent_gated_aep_compiler(tmp_path, monkeypatch):
    jsx_headless = build_after_effects_jsx(
        svg_content=SAMPLE_SVG,
        project_name="Headless Hero",
        headless_aep_path="C:/tmp/out.aep",
    )
    assert jsx_headless["success"] is True
    specs = _extract_embedded_json(jsx_headless["jsx_code"], "SPECS")
    assert specs["headlessAepPath"] == "C:/tmp/out.aep"
    assert "app.beginSuppressDialogs" in jsx_headless["jsx_code"]
    assert "app.project.save" in jsx_headless["jsx_code"]
    assert "app.quit" in jsx_headless["jsx_code"]

    # Must block unless explicit consent is granted
    no_consent = build_after_effects_aep(SAMPLE_SVG, allow_local_ae_exec=False)
    assert no_consent["success"] is False
    assert no_consent["code"] == "AE_CONSENT_REQUIRED"

    # Must report AE_NOT_FOUND cleanly if After Effects is absent
    monkeypatch.delenv("RENDERPY_DISABLE_LOCAL_AE_EXEC", raising=False)
    monkeypatch.setattr(
        ae_mod,
        "detect_after_effects",
        lambda override_path=None: {
            "installed": False,
            "binary_path": None,
            "version": None,
            "aep_supported": False,
            "disabled": False,
        },
    )
    not_found = build_after_effects_aep(SAMPLE_SVG, allow_local_ae_exec=True)
    assert not_found["success"] is False
    assert not_found["code"] == "AE_NOT_FOUND"

    # Mock installed AE and verify timeout + happy path .aep compilation
    fake_bin = tmp_path / "AfterFX.exe"
    fake_bin.write_bytes(b"stub")
    monkeypatch.setattr(
        ae_mod,
        "detect_after_effects",
        lambda override_path=None: {
            "installed": True,
            "binary_path": str(fake_bin),
            "version": "Adobe After Effects 2024",
            "aep_supported": True,
            "disabled": False,
        },
    )

    def _timeout_run(cmd, **kwargs):
        raise subprocess.TimeoutExpired(cmd=cmd, timeout=kwargs.get("timeout", 10))

    monkeypatch.setattr(ae_mod.subprocess, "run", _timeout_run)
    timed_out = build_after_effects_aep(SAMPLE_SVG, allow_local_ae_exec=True, timeout_s=15)
    assert timed_out["success"] is False
    assert timed_out["code"] == "AE_TIMEOUT"

    captured_cmds = []

    def _ok_run(cmd, **kwargs):
        captured_cmds.append(cmd)
        jsx_path = cmd[-1]
        with open(jsx_path, "r", encoding="utf-8") as fh:
            jsx_src = fh.read()
        m = re.search(r'"headlessAepPath":\s*"([^"]+)"', jsx_src)
        assert m is not None
        out_aep = m.group(1)
        with open(out_aep, "wb") as out_fh:
            out_fh.write(b"RIFX\x00\x00\x00\x10Egg!svapTESTAEP")
        return subprocess.CompletedProcess(args=cmd, returncode=0, stdout="", stderr="")

    monkeypatch.setattr(ae_mod.subprocess, "run", _ok_run)
    ok = build_after_effects_aep(
        SAMPLE_SVG,
        project_name="Hero Shield",
        allow_local_ae_exec=True,
    )
    assert ok["success"] is True
    assert ok["filename"] == "Hero_Shield.aep"
    assert ok["aep_bytes"].startswith(b"RIFX")
    assert ok["ae_version"] == "Adobe After Effects 2024"
    assert captured_cmds and captured_cmds[0][1:4] == ["-m", "-noui", "-r"]


def test_api_ae_status_and_aep_consent_routes(ae_srv_ctx, monkeypatch):
    client = SimpleWSGIClient(srv.app)
    assert client.json_req("GET", "/api/ae/status")[0] == 401

    st_reg, _, _ = client.json_req(
        "POST",
        "/api/auth/register",
        {"username": "aeconsent", "email": "aeconsent@example.com", "password": "Password1!"},
    )
    assert st_reg == 201

    monkeypatch.setattr(
        srv,
        "detect_after_effects",
        lambda override_path=None: {
            "installed": True,
            "binary_path": r"C:\Program Files\Adobe\Adobe After Effects 2024\Support Files\AfterFX.exe",
            "version": "Adobe After Effects 2024",
            "aep_supported": True,
            "disabled": False,
        },
    )
    st_info, _, status_body = client.json_req("GET", "/api/ae/status")
    assert st_info == 200
    assert status_body["installed"] is True
    assert status_body["aep_supported"] is True
    assert status_body["version"] == "Adobe After Effects 2024"
    assert "binary_path" not in status_body

    # Reject .aep request without consent
    st_noconsent, _, noconsent_body = client.json_req(
        "POST",
        "/api/svg/export-ae",
        {
            "svg_content": SAMPLE_SVG,
            "target_format": "aep",
            "allow_local_ae_exec": False,
        },
    )
    assert st_noconsent == 400
    assert noconsent_body["code"] == "AE_CONSENT_REQUIRED"

    # Reject unknown target_format
    st_fmt, _, _ = client.json_req(
        "POST",
        "/api/svg/export-ae",
        {"svg_content": SAMPLE_SVG, "target_format": "exe"},
    )
    assert st_fmt == 400

    # Approve consent + mocked compiler -> returns binary .aep attachment
    monkeypatch.setattr(
        srv,
        "build_after_effects_aep",
        lambda **kwargs: {
            "success": True,
            "filename": "Client_Hero.aep",
            "layer_count": 2,
            "ae_version": "Adobe After Effects 2024",
            "aep_bytes": b"RIFX\x00\x00\x00\x10Egg!svapMOCK",
        }
        if kwargs.get("allow_local_ae_exec")
        else {"success": False, "code": "AE_CONSENT_REQUIRED", "error": "Consent required"},
    )
    st_aep, hdrs_aep, raw_aep = client.request(
        "POST",
        "/api/svg/export-ae",
        json_body={
            "svg_content": SAMPLE_SVG,
            "target_format": "aep",
            "allow_local_ae_exec": True,
            "project_name": "Client Hero",
        },
    )
    assert st_aep == 200
    assert "application/octet-stream" in "".join(hdrs_aep.get("content-type", [])).lower()
    assert "Client_Hero.aep" in "".join(hdrs_aep.get("content-disposition", []))
    assert raw_aep.startswith(b"RIFX")


def test_split_parent_linked_layers_and_opacity_safe_expressions(monkeypatch):
    nested_svg = """
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
      <g id="badge_outer">
        <rect x="100" y="50" width="200" height="200" rx="24" fill="#e1ecff"/>
        <circle cx="200" cy="150" r="65" fill="#5b9ffb"/>
        <polygon points="200,115 225,165 175,165" fill="#ffffff"/>
      </g>
    </svg>
    """
    plan = {
        "fit_viewBox": [0.0, 0.0, 400.0, 300.0],
        "background": {"top_rgb": [0.58, 0.72, 1.0, 1.0], "bottom_rgb": [0.54, 0.67, 0.99, 1.0]},
        "camera_motion": {"zoom_amp": 0.0, "pan_x": 0.0, "pan_y": 0.0},
        "exit_fade": True,
        "groups": [
            {
                "name": "side_badge_0",
                "role": "floating_badge",
                "elements": [0, 1, 2],
                "pivot": [200.0, 150.0],
                "enter_delay": 0.25,
                "enter_dur": 0.15,
                "shadow": True,
                "gestures": {
                    "2": {"kind": "clipped_rise", "clip_from": 1, "amp": 0.04, "freq": 1.0},
                },
            }
        ],
    }

    monkeypatch.setattr(ae_mod, "resolve_internal_choreography_plan", lambda parse_res, cp: cp)

    split_res = build_after_effects_jsx(nested_svg, plan, separate_layers=True)
    assert split_res["success"] is True
    assert split_res["layer_count"] == 3
    scene_split = _extract_embedded_json(split_res["jsx_code"], "SCENE")
    l0, l1, l2 = scene_split["layers"]
    assert l0["label"].startswith("Floating Badge 1")
    assert l0["shadow"] is True and l0["parent_group"] is None
    assert l1["parent_group"] == "side_badge_0" and l1["shadow"] is False
    assert l2["parent_group"] == "side_badge_0__sub_1" and l2["shadow"] is False
    assert l2["anim"]["opacity_keys"][0] == [0.0, 0.0]

    # Verify shimmer/twinkle never clamp 0% opacity up above 0% before parent entrance
    shimmer_plan = {
        **plan,
        "groups": [
            {
                "name": "grid_card_0",
                "role": "card",
                "elements": [0, 2],
                "pivot": [200.0, 150.0],
                "enter_delay": 0.2,
                "gestures": {"2": {"kind": "shimmer_bar", "freq": 1.2}},
            }
        ],
    }
    shim_res = build_after_effects_jsx(nested_svg, shimmer_plan, separate_layers=True)
    shim_scene = _extract_embedded_json(shim_res["jsx_code"], "SCENE")
    bar_expr = shim_scene["layers"][1]["anim"]["opacity_expr"]
    assert "value * Math.max(0.72" in bar_expr
    assert not bar_expr.startswith("Math.max(72")

    compact_res = build_after_effects_jsx(nested_svg, plan, separate_layers=False)
    assert compact_res["success"] is True
    assert compact_res["layer_count"] == 1
