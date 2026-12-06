"""
tests/test_ai_generator_sandbox.py
==================================
Security & validation tests for AST script sandboxing, isolated subprocess
verification, hex clamping, and UI choreography deep-merging.
"""
import pytest

from desktop.ai_generator import _validate_script, validate_script_ast
from desktop.svg_animator import _apply_card_wave_order, _hex_to_rgb01, validate_and_clamp_ui_choreo_patch


def test_ast_blocks_dangerous_imports_and_builtins():
    for bad_code in [
        "import os\ndef render(t): return None",
        "from subprocess import run\ndef render(t): return None",
        "import cairo\ndef render(t):\n    open('/etc/passwd')\n    return cairo.ImageSurface(cairo.FORMAT_ARGB32, 64, 64)",
        "import cairo\ndef render(t):\n    eval('1+1')\n    return cairo.ImageSurface(cairo.FORMAT_ARGB32, 64, 64)",
        "import cairo\ndef render(t):\n    return ().__class__.__bases__",
    ]:
        err = validate_script_ast(bad_code)
        assert err is not None, f"Expected AST block for: {bad_code}"


def test_ast_blocks_excessive_canvas_dos_and_accepts_valid_script():
    huge = (
        "import cairo\nW=60000\nH=60000\nFPS=30\nDURATION=5\n"
        "def render(t):\n    return cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)\n"
    )
    assert validate_script_ast(huge) is not None

    valid = (
        "import cairo, math\nW=320\nH=180\nFPS=30\nDURATION=2.0\n"
        "def render(t):\n"
        "    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)\n"
        "    cr = cairo.Context(surf)\n"
        "    cr.set_source_rgb(0.1, 0.2, 0.3 + 0.1 * math.sin(t))\n"
        "    cr.paint()\n"
        "    return surf\n"
    )
    assert _validate_script(valid) is None


def test_subprocess_sandbox_catches_infinite_loop_timeout():
    loop_code = (
        "import cairo\nW=64\nH=64\nFPS=30\nDURATION=1.0\n"
        "def render(t):\n"
        "    while True:\n"
        "        pass\n"
    )
    err = _validate_script(loop_code, sandbox_timeout_s=0.6)
    assert err is not None and "timed out" in err.lower()


def test_hex_to_rgb01_and_card_wave_restore_and_deep_patch_merge():
    # Invalid hex returns explicit fallback, NOT white
    assert _hex_to_rgb01("dark blue", (0.1, 0.2, 0.3)) == (0.1, 0.2, 0.3)
    assert _hex_to_rgb01("#12345", (0.1, 0.2, 0.3)) == (0.1, 0.2, 0.3)

    # _apply_card_wave_order restores hover_lift when re-enabling from off
    plan_internal = {
        "card_wave_order": "off",
        "groups": [
            {"name": "c1", "role": "card", "pivot": [100, 100], "hover_lift": 0.0, "hover_idx": 0},
            {"name": "c2", "role": "card", "pivot": [300, 100], "hover_lift": 0.0, "hover_idx": 1},
        ],
    }
    _apply_card_wave_order(plan_internal, "right_to_left")
    # c2 (x=300) gets wave index 0, c1 (x=100) gets wave index 1; hover_lift restored
    assert plan_internal["groups"][1]["hover_idx"] == 0
    assert plan_internal["groups"][0]["hover_idx"] == 1
    assert plan_internal["groups"][0]["hover_lift"] == pytest.approx(-0.024)

    # validate_and_clamp_ui_choreo_patch preserves sibling gesture & camera fields
    ui_plan = {
        "scene_summary": "Demo",
        "duration": 5.0,
        "exit_fade": True,
        "background": {"top_hex": "#112233", "bottom_hex": "#223344"},
        "camera_motion": {"zoom_amp": 0.04, "pan_x": 0.02, "pan_y": -0.01},
        "card_wave_order": "left_to_right",
        "flow_links": [],
        "groups": [
            {
                "name": "hero",
                "label": "Hero",
                "role": "hero",
                "visible": True,
                "grounded": False,
                "shadow": True,
                "halo_ripple": True,
                "enter_delay": 0.1,
                "enter_dur": 0.2,
                "enter_from": "zoom",
                "hover_idx": 0,
                "hover_lift": 0.0,
                "bob_y": 0.01,
                "levitate_y": 0.0,
                "tilt_rot": 0.0,
                "spin_cycles": 0.0,
                "sway_x": 0.0,
                "breath": 0.0,
                "phase": 0.0,
                "gestures": {
                    "0": {"kind": "pulse", "freq": 1.5, "amp": 0.05},
                    "1": {"kind": "wiggle", "freq": 2.0, "amp": 0.04},
                },
            }
        ],
    }
    patched = validate_and_clamp_ui_choreo_patch(
        ui_plan,
        {
            "exit_fade": "false",
            "background": {"top_hex": "not-a-color", "bottom_hex": "#0f172a"},
            "camera_motion": {"zoom_amp": 0.9},
            "groups": [
                {
                    "name": "hero",
                    "spin_cycles": 1.6,
                    "gestures": {"0": {"freq": 3.0}, "999": {"kind": "spin"}},
                }
            ],
        },
    )
    assert patched["exit_fade"] is False
    assert patched["background"]["top_hex"] == "#112233"
    assert patched["background"]["bottom_hex"] == "#0f172a"
    assert patched["camera_motion"]["zoom_amp"] == 0.12
    assert patched["camera_motion"]["pan_x"] == 0.02
    assert patched["groups"][0]["spin_cycles"] == 2.0
    # Sibling key "1" preserved, hallucinated "999" dropped
    assert patched["groups"][0]["gestures"]["0"]["freq"] == 3.0
    assert patched["groups"][0]["gestures"]["1"]["kind"] == "wiggle"
    assert "999" not in patched["groups"][0]["gestures"]
