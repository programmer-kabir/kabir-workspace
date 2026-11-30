"""
tests/test_svg_animator.py
==========================
Tests for SVG Vector Motion Engine (parsing, geometry decomposition, code generation).
"""
import cairo
import pytest
from desktop.svg_animator import (
    parse_color,
    parse_svg_path,
    parse_svg_document,
    generate_svg_animation_code,
    generate_svg_animation,
)


def test_parse_color():
    assert parse_color("#ff0000") == (1.0, 0.0, 0.0, 1.0)
    assert parse_color("#00ff00") == (0.0, 1.0, 0.0, 1.0)
    assert parse_color("white") == (1.0, 1.0, 1.0, 1.0)
    assert parse_color("none") == (0.0, 0.0, 0.0, 0.0)
    assert parse_color("rgb(0, 128, 255)")[0] == 0.0


def test_parse_svg_path():
    d = "M 10 20 L 50 60 C 70 80 90 100 110 120 Z"
    calls = parse_svg_path(d)
    assert len(calls) == 4
    assert calls[0][0] == "move_to"
    assert calls[1][0] == "line_to"
    assert calls[2][0] == "curve_to"
    assert calls[3][0] == "close_path"


def test_parse_svg_document():
    svg_text = """
    <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
        <rect x="10" y="10" width="80" height="80" fill="#38bdf8" />
        <circle cx="150" cy="50" r="30" fill="#f43f5e" />
        <path d="M 20 120 L 180 120" stroke="#10b981" stroke-width="4" />
    </svg>
    """
    res = parse_svg_document(svg_text)
    assert res["success"] is True
    assert res["elements_count"] == 3
    assert res["viewBox"] == [0.0, 0.0, 200.0, 200.0]
    assert len(res["palette"]) >= 2


@pytest.mark.parametrize("preset", ["outline_draw", "cyber_neon", "float_3d", "elastic_bounce"])
def test_generate_svg_animation_presets(preset):
    svg_text = """
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <circle cx="50" cy="50" r="40" fill="#6366f1" />
        <path d="M 30 50 L 50 70 L 70 30" stroke="#ffffff" stroke-width="5" fill="none" />
    </svg>
    """
    res = generate_svg_animation(
        svg_content=svg_text,
        preset=preset,
        duration=2.0,
        width=640,
        height=360,
        fps=24,
    )
    assert res["success"] is True
    assert "script_path" in res
    assert "code" in res
    assert res["preset"] == preset

    # Test rendering a frame with PyCairo
    local_env = {}
    exec(res["code"], local_env)
    assert "render" in local_env
    surf0 = local_env["render"](0.0)
    surf1 = local_env["render"](0.5)
    assert isinstance(surf0, cairo.ImageSurface)
    assert isinstance(surf1, cairo.ImageSurface)
    assert surf0.get_width() == 640
    assert surf0.get_height() == 360


def test_svg_server_api_endpoints():
    import io
    import json
    from desktop.server import app

    test_svg = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="30" fill="#38bdf8"/></svg>'

    # Test /api/svg/parse
    body = json.dumps({"svg_content": test_svg}).encode("utf-8")
    env = {
        "REQUEST_METHOD": "POST",
        "PATH_INFO": "/api/svg/parse",
        "CONTENT_TYPE": "application/json",
        "CONTENT_LENGTH": str(len(body)),
        "wsgi.input": io.BytesIO(body),
        "wsgi.errors": io.StringIO(),
    }
    status_captured = []
    def start_response(status, headers, exc_info=None):
        status_captured.append(status)

    out = json.loads(b"".join(app(env, start_response)))
    assert out["success"] is True
    assert out["elements_count"] == 1
    assert out["viewBox"] == [0.0, 0.0, 100.0, 100.0]

    # Test /api/svg/generate
    gen_body = json.dumps({
        "svg_content": test_svg,
        "preset": "cyber_neon",
        "duration": 2.0,
        "width": 640,
        "height": 360,
        "fps": 24,
    }).encode("utf-8")
    env2 = {
        "REQUEST_METHOD": "POST",
        "PATH_INFO": "/api/svg/generate",
        "CONTENT_TYPE": "application/json",
        "CONTENT_LENGTH": str(len(gen_body)),
        "wsgi.input": io.BytesIO(gen_body),
        "wsgi.errors": io.StringIO(),
    }
    out2 = json.loads(b"".join(app(env2, start_response)))
    assert out2["success"] is True
    assert "script_path" in out2
    assert out2["preset"] == "cyber_neon"


def test_svg_render_preview_frame():
    from desktop.bridge import RenderPyBridge

    test_svg = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="30" fill="#38bdf8"/></svg>'
    res = generate_svg_animation(
        svg_content=test_svg,
        preset="float_3d",
        duration=2.0,
        width=640,
        height=360,
        fps=24,
    )
    assert res["success"] is True

    bridge = RenderPyBridge()
    preview = bridge.render_preview_frame(res["script_path"], timestamp=1.0, max_width=320)
    assert preview["success"] is True
    assert preview["data_url"].startswith("data:image/png;base64,")


