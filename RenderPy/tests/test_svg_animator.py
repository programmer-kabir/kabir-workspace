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


@pytest.mark.parametrize("preset", ["ui_stagger", "outline_draw", "cyber_neon", "float_3d", "elastic_bounce"])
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

    # Test rendering frames across the full normalized timeline with PyCairo
    local_env = {}
    exec(res["code"], local_env)
    assert "render" in local_env
    surfaces = [local_env["render"](ts) for ts in (0.0, 0.5, 1.5, 1.95)]
    for surf in surfaces:
        assert isinstance(surf, cairo.ImageSurface)
        assert surf.get_width() == 640
        assert surf.get_height() == 360
    assert bytes(surfaces[1].get_data()) != bytes(surfaces[0].get_data())


def test_ui_stagger_saas_cloud_drive():
    svg_text = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <style>.dot { fill: #dbeafe; }</style>
        <rect width="800" height="450" fill="#8bb0f9" />
        <path d="M 220 120 C 310 40, 520 60, 580 180 C 640 300, 480 410, 310 380 C 170 350, 140 200, 220 120 Z" fill="#bfd6fc" />
        <circle class="dot" cx="310" cy="55" r="8" />
        <rect x="230" y="105" width="340" height="240" rx="18" fill="#ffffff" />
        <rect x="230" y="105" width="340" height="32" rx="10" fill="#a8c9f8" />
        <rect x="255" y="160" width="90" height="75" rx="8" fill="#f1f5f9" />
        <rect x="355" y="160" width="90" height="75" rx="8" fill="#f1f5f9" />
        <rect x="455" y="160" width="90" height="75" rx="8" fill="#f1f5f9" />
        <rect x="115" y="75" width="76" height="76" rx="16" fill="#ffffff" />
        <rect x="610" y="210" width="84" height="84" rx="18" fill="#ffffff" />
        <path d="M 652 268 L 652 238 M 640 250 L 652 238 L 664 250" fill="none" stroke="#3b82f6" stroke-width="5" stroke-linecap="round" />
    </svg>
    """
    res = generate_svg_animation(
        svg_content=svg_text,
        preset="ui_stagger",
        duration=5.0,
        width=960,
        height=540,
        fps=30,
    )
    assert res["success"] is True
    assert res["preset"] == "ui_stagger"
    assert res["elements_count"] >= 10

    local_env = {}
    exec(res["code"], local_env)
    frames = [local_env["render"](ts) for ts in (0.0, 0.25, 0.75, 1.5, 3.0, 4.95)]
    for surf in frames:
        assert isinstance(surf, cairo.ImageSurface)
        assert surf.get_width() == 960
        assert surf.get_height() == 540
    assert bytes(frames[3].get_data()) != bytes(frames[0].get_data())


def test_svg_server_api_endpoints(tmp_path):
    import io
    import json
    import desktop.server as srv
    from desktop.auth_db import AuthDB
    from desktop.server import app

    orig_db, orig_mgr = srv.auth_db, srv.render_manager
    db = AuthDB(str(tmp_path / "test.db"), str(tmp_path / "renders"))
    user = db.register_user("svguser", "svg@example.com", "Password123!")
    token = db.create_session(user["id"])
    srv.set_runtime_dependencies(db)
    try:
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
            "HTTP_COOKIE": f"{srv.SESSION_COOKIE_NAME}={token}",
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
            "HTTP_COOKIE": f"{srv.SESSION_COOKIE_NAME}={token}",
        }
        out2 = json.loads(b"".join(app(env2, start_response)))
        assert out2["success"] is True
        assert "script_path" in out2
        assert out2["preset"] == "cyber_neon"
    finally:
        srv.render_manager.stop()
        srv.set_runtime_dependencies(orig_db, orig_mgr)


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


def test_saas_cloud_drive_choreography_fixes():
    import pathlib
    import re
    from desktop.svg_animator import _build_default_choreography, parse_svg_document

    tsx_path = pathlib.Path(__file__).resolve().parent.parent / "frontend" / "src" / "components" / "UnifiedStudio.tsx"
    tsx_text = tsx_path.read_text(encoding="utf-8")
    m = re.search(r"(?s)SaaS Cloud Drive.*?svg:\s*`([\s\S]*?)`", tsx_text)
    assert m is not None

    parsed = parse_svg_document(m.group(1))
    assert parsed["success"] is True
    plan = _build_default_choreography(parsed)

    # Tight fit_viewBox trims outer whitespace so 16:9 canvas fills cleanly
    fx, fy, fw, fh = plan["fit_viewBox"]
    assert fw < 750.0 and fh < 420.0

    groups = {g["name"]: g for g in plan["groups"]}
    # Header bar (12..15) stays synced at t=0.0 with main_window (11), never a delayed grid card
    assert "main_window" in groups and groups["main_window"]["shadow"] is True
    assert "window_header" in groups
    hdr = groups["window_header"]
    assert hdr["parent_group"] == "main_window"
    assert hdr["enter_delay"] == 0.0
    assert set(hdr["elements"]) == {12, 13, 14, 15}

    # Horizontal search bar (16..19) merges into one control row with pulse on lens
    ctrl_groups = [g for g in plan["groups"] if g["role"] == "control_row"]
    assert len(ctrl_groups) == 1
    assert set(ctrl_groups[0]["elements"]) == {16, 17, 18, 19}
    assert ctrl_groups[0]["parent_group"] == "main_window"
    assert ctrl_groups[0]["gestures"]["18"]["kind"] == "pulse"

    # All 4 ambient dots (1..4) drift together in ambient_particles
    assert set(groups["ambient_particles"]["elements"]) == {1, 2, 3, 4}

    # Both side badges cast drop shadows and upload arrow rises smoothly inside cloud mask
    badges = [g for g in plan["groups"] if g["role"] == "floating_badge"]
    assert len(badges) == 2
    assert all(b["shadow"] is True for b in badges)
    assert badges[1]["gestures"]["10"]["kind"] == "clipped_rise"
    assert badges[1]["gestures"]["10"]["clip_from"] == 9

    # Exactly 6 grid cards (no header bar counted as card)
    cards = [g for g in plan["groups"] if g["role"] == "card"]
    assert len(cards) == 6
    assert all(c["parent_group"] == "main_window" for c in cards)


def test_vision_choreography_with_mocked_gemini(monkeypatch):
    import json
    import desktop.svg_animator as svg_anim

    svg_text = """
    <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <path d="M50 15 C40 30 35 55 35 70 L65 70 C65 55 60 30 50 15 Z" fill="#38bdf8"/>
        <circle cx="50" cy="40" r="8" fill="#ffffff"/>
        <path d="M42 70 L50 88 L58 70 Z" fill="#fbbf24"/>
    </svg>
    """
    captured = {}

    def fake_gemini(prompt, system_instruction, api_key, preferred_model=None, image_png_bytes=None, response_mime_type=None, images_png=None):
        captured["images_png"] = images_png or ([image_png_bytes] if image_png_bytes else [])
        captured["response_mime_type"] = response_mime_type
        captured["prompt"] = prompt
        if "QA" in system_instruction or "Contact Sheet" in system_instruction:
            return json.dumps({"passed": True, "issues": [], "refined_plan": None}), "mock-gemini-qa"
        plan = {
            "scene_summary": "Rocket body rising with glowing thrust flame",
            "background": {"top_hex": "#0f172a", "bottom_hex": "#1e293b"},
            "groups": [
                {
                    "name": "rocket_hull",
                    "role": "hero",
                    "parent_group": None,
                    "elements": [0, 1],
                    "shadow": True,
                    "enter_delay": 0.0,
                    "enter_dur": 0.12,
                    "bob_y": 0.02,
                    "tilt_rot": 0.03,
                }
                # Intentionally omit element 2 so repair recovery is exercised too
            ],
        }
        return json.dumps(plan), "mock-gemini-vision"

    monkeypatch.setattr(svg_anim, "_call_gemini", fake_gemini)

    res = generate_svg_animation(
        svg_content=svg_text,
        preset="auto",
        prompt="Gentle hover launch",
        duration=4.0,
        width=640,
        height=360,
        fps=24,
        api_key="test-key",
    )
    assert res["success"] is True
    assert res["model_used"] == "mock-gemini-vision"
    assert res["choreography_summary"] == "Rocket body rising with glowing thrust flame"
    assert len(captured["images_png"]) == 2
    assert all(img.startswith(b"\x89PNG") for img in captured["images_png"])
    assert captured["response_mime_type"] == "application/json"

    ns = {}
    exec(res["code"], ns)
    frames = [ns["render"](ts) for ts in (0.0, 0.35, 1.5, 3.0, 3.95)]
    for surf in frames:
        assert isinstance(surf, cairo.ImageSurface)
        assert surf.get_width() == 640
        assert surf.get_height() == 360

    # Fallback gracefully if Vision call raises
    def broken_gemini(*args, **kwargs):
        raise RuntimeError("network down")

    monkeypatch.setattr(svg_anim, "_call_gemini", broken_gemini)
    res_fb = generate_svg_animation(svg_content=svg_text, preset="auto", duration=3.0, api_key="test-key")
    assert res_fb["success"] is True
    assert res_fb["model_used"] == "structural-choreographer"


def test_laptop_sight_map_primitives_and_qa_heal(monkeypatch):
    import json
    import desktop.svg_animator as svg_anim

    laptop_svg = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <rect width="800" height="450" fill="#4ad0f0" />
        <rect x="210" y="90" width="380" height="230" rx="14" fill="#0f172a" />
        <rect x="224" y="104" width="352" height="202" rx="6" fill="#ffffff" />
        <rect x="224" y="104" width="352" height="26" fill="#3b82f6" />
        <rect x="280" y="265" width="240" height="12" rx="6" fill="#e2e8f0" />
        <rect x="280" y="265" width="150" height="12" rx="6" fill="#14b8a6" />
        <rect x="610" y="180" width="76" height="86" rx="14" fill="#14b8a6" />
        <circle cx="648" cy="222" r="24" fill="#ffffff" />
        <path d="M648 232 L648 212 M640 220 L648 212 L656 220" stroke="#3b82f6" stroke-width="4" fill="none" />
        <path d="M520 200 L535 215 L560 185" stroke="#14b8a6" stroke-width="5" fill="none" />
    </svg>
    """

    parsed = svg_anim.parse_svg_document(laptop_svg)
    assert parsed["success"] is True
    plan = svg_anim._build_default_choreography(parsed)

    # White screen liner (index 2) stays inside main_window at enter_delay=0.0
    groups = {g["name"]: g for g in plan["groups"]}
    assert 2 in groups["main_window"]["elements"]
    assert groups["main_window"]["enter_delay"] == 0.0

    # Progress bar pair detects clip_fill
    prog = [g for g in plan["groups"] if "5" in (g.get("gestures") or {})]
    assert len(prog) == 1
    assert prog[0]["gestures"]["5"]["kind"] == "clip_fill"

    # Clipped conveyor rise attached to upload arrow inside enclosing circle (index 7)
    badges = [g for g in plan["groups"] if g["role"] == "floating_badge"]
    assert len(badges) == 1
    assert badges[0]["gestures"]["8"]["kind"] == "clipped_rise"
    assert badges[0]["gestures"]["8"]["clip_from"] == 7

    # Clean vs Annotated sight map PNGs differ cleanly
    clean_png, ann_png = svg_anim._render_svg_sight_images(parsed, plan["background"])
    assert clean_png.startswith(b"\x89PNG")
    assert ann_png.startswith(b"\x89PNG")
    assert clean_png != ann_png

    # Exercise 2-pass Vision Director + Self-QA Heal loop via mock
    call_log = []

    def fake_multimodal(prompt, system_instruction, api_key, preferred_model=None, image_png_bytes=None, response_mime_type=None, images_png=None):
        call_log.append(len(images_png or []))
        if len(call_log) == 1:
            # First pass intentionally returns static-looking plan without rich gestures
            static_plan = {
                "scene_summary": "Laptop cloud backup screen with shield",
                "background": {"top_hex": "#4ad0f0", "bottom_hex": "#37bee0"},
                "groups": [
                    {"name": "laptop", "role": "container", "elements": [1, 2, 3], "grounded": True, "enter_delay": 0.0, "enter_dur": 0.1},
                    {"name": "bar", "role": "control_row", "parent_group": "laptop", "elements": [4, 5], "enter_delay": 0.05},
                    {"name": "badge", "role": "floating_badge", "elements": [6, 7, 8], "enter_delay": 0.12},
                    {"name": "chk", "role": "detail", "parent_group": "laptop", "elements": [9], "enter_delay": 0.15},
                ],
            }
            return json.dumps(static_plan), "mock-director"
        else:
            # QA inspection spots frozen bar/arrow and heals with clip_fill, clipped_rise, stroke_draw, burst_ring & flow_links
            healed = {
                "passed": False,
                "issues": ["Progress bar static and upload arrow idle"],
                "refined_plan": {
                    "scene_summary": "Laptop cloud backup with filling bar and rising upload arrow",
                    "background": {"top_hex": "#4ad0f0", "bottom_hex": "#37bee0"},
                    "flow_links": [{"from": "laptop", "to": "badge", "color_hex": "#2563eb"}],
                    "groups": [
                        {"name": "laptop", "role": "container", "elements": [1, 2, 3], "grounded": True, "enter_delay": 0.0, "enter_dur": 0.1, "bob_y": 0.002},
                        {"name": "bar", "role": "control_row", "parent_group": "laptop", "elements": [4, 5], "enter_delay": 0.06, "gestures": {"5": {"kind": "clip_fill", "direction": "right"}}},
                        {"name": "badge", "role": "floating_badge", "elements": [6, 7, 8], "enter_delay": 0.12, "levitate_y": 0.03, "tilt_rot": 0.04, "gestures": {"6": {"kind": "burst_ring", "start_u": 0.30, "dur_u": 0.25}, "8": {"kind": "clipped_rise", "clip_from": 7, "freq": 2.0}}},
                        {"name": "chk", "role": "detail", "parent_group": "laptop", "elements": [9], "enter_delay": 0.16, "gestures": {"9": {"kind": "stroke_draw", "start_u": 0.22, "dur_u": 0.18}}},
                    ],
                },
            }
            return json.dumps(healed), "mock-qa"

    monkeypatch.setattr(svg_anim, "_call_gemini", fake_multimodal)
    res = svg_anim.generate_svg_animation(laptop_svg, preset="auto", duration=5.0, width=640, height=360, fps=24, api_key="fake-key")
    assert res["success"] is True
    assert len(call_log) == 2
    assert all(cnt == 2 for cnt in call_log)
    assert res["qa_report"]["healed"] is True
    assert res["qa_report"]["motion_score"] > 0.01

    ns = {}
    exec(res["code"], ns)
    f0 = ns["render"](0.3)
    f1 = ns["render"](1.4)
    f2 = ns["render"](3.2)
    assert bytes(f2.get_data()) != bytes(f1.get_data())
    assert bytes(f1.get_data()) != bytes(f0.get_data())


def test_laptop_chassis_filled_arrow_and_folder_safety():
    import desktop.svg_animator as svg_anim

    full_laptop_svg = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <rect width="800" height="450" fill="#5ce1f6" />
        <ellipse cx="400" cy="368" rx="235" ry="26" fill="#319bc4" />
        <rect x="230" y="76" width="340" height="204" rx="14" fill="#0f172a" />
        <rect x="242" y="88" width="316" height="180" rx="6" fill="#ffffff" />
        <rect x="242" y="88" width="316" height="24" fill="#2563eb" />
        <circle cx="520" cy="100" r="4" fill="#22d3ee" />
        <circle cx="534" cy="100" r="4" fill="#facc15" />
        <circle cx="548" cy="100" r="4" fill="#fb7185" />
        <path d="M350 198 C332 198 320 185 320 169 C320 155 330 144 344 142 C352 124 374 114 396 120 C414 124 426 138 430 152 C448 153 460 166 460 182 C460 192 452 198 440 198 Z" fill="#1d6fd6" />
        <circle cx="390" cy="164" r="22" fill="#ffffff" />
        <path d="M390 150 L400 162 L394 162 L394 176 L386 176 L386 162 L380 162 Z" fill="#1d6fd6" />
        <rect x="288" y="236" width="224" height="12" rx="6" fill="#e2e8f0" />
        <rect x="288" y="236" width="144" height="12" rx="6" fill="#14b8a6" />
        <polygon points="230,280 570,280 618,354 182,354" fill="#4f8ef7" />
        <rect x="355" y="316" width="90" height="24" rx="5" fill="#1e40af" />
        <!-- Left overlapping golden folder badge -->
        <g>
            <rect x="184" y="132" width="92" height="72" rx="10" fill="#f59e0b" />
            <rect x="196" y="122" width="66" height="44" rx="5" fill="#3b82f6" />
            <rect x="184" y="150" width="92" height="54" rx="9" fill="#fbbf24" />
            <rect x="210" y="166" width="40" height="8" rx="4" fill="#ffffff" />
        </g>
        <!-- Right overlapping teal shield badge -->
        <g>
            <path d="M540 198 L576 184 L612 198 L612 232 C612 254 576 268 576 268 C576 268 540 254 540 232 Z" fill="#14b8a6" />
            <path d="M560 226 L571 237 L593 213" stroke="#ffffff" stroke-width="5" fill="none" />
        </g>
    </svg>
    """

    parsed = svg_anim.parse_svg_document(full_laptop_svg)
    assert parsed["success"] is True
    plan = svg_anim._build_default_choreography(parsed)
    groups = {g["name"]: g for g in plan["groups"]}

    # Connected keyboard chassis anchors main_window as grounded
    assert groups["main_window"]["grounded"] is True
    assert groups["main_window"]["shadow"] is False
    assert "chassis_base" in groups
    assert groups["chassis_base"]["role"] == "chassis"
    assert groups["chassis_base"]["parent_group"] == "main_window"
    assert groups["chassis_base"]["grounded"] is True

    # Overlapping folder & shield straddle laptop bezel edges -> two distinct floating badges
    badges = [g for g in plan["groups"] if g["role"] == "floating_badge"]
    assert len(badges) == 2

    # Outer folder pocket flap must never get peek_y; upper cool paper gets peek_y (never clipped_rise)
    folder_badge = [b for b in badges if any(parsed["elements"][e].get("fill", "").lower() == "#f59e0b" for e in b["elements"])][0]
    assert not any(gs.get("kind") == "clipped_rise" for gs in folder_badge["gestures"].values())
    assert any(gs.get("kind") == "peek_y" for gs in folder_badge["gestures"].values())
    for e_idx, gspec in folder_badge["gestures"].items():
        if gspec.get("kind") == "peek_y":
            assert parsed["elements"][int(e_idx)].get("fill", "").lower() == "#3b82f6"

    # Filled upload arrow (and NOT white circle) gets clipped_rise clipped to circle
    emblems = [g for g in plan["groups"] if g["role"] == "emblem"]
    assert len(emblems) == 1
    clipped = [int(k) for k, gs in emblems[0]["gestures"].items() if gs.get("kind") == "clipped_rise"]
    assert len(clipped) == 1
    assert parsed["elements"][clipped[0]].get("type") != "circle"

    # Shield checkmark gets stroke_draw
    shield_badge = [b for b in badges if any(gs.get("kind") == "stroke_draw" for gs in b["gestures"].values())]
    assert len(shield_badge) == 1

    # Compile and verify arrow pixels inside circle remain visible across full 5s loop
    code = svg_anim._compile_choreography_script(parsed, plan, 5.0, 640, 360, 24)
    ns = {}
    exec(code, ns)
    for t_probe in (0.6, 1.5, 2.5, 3.6, 4.4):
        surf = ns["render"](t_probe)
        data = surf.get_data()
        stride = surf.get_stride()
        # Circle at svg (390, 164) in 800x450 -> ~ (312, 131) in 640x360; check wide center patch
        blue_arrow_px = 0
        for yy in range(105, 160):
            row_off = yy * stride
            for xx in range(285, 345):
                off = row_off + xx * 4
                b_val = data[off]
                r_val = data[off + 2]
                if (b_val - r_val) > 40:
                    blue_arrow_px += 1
        assert blue_arrow_px >= 12, f"Arrow disappeared at t={t_probe}: blue_arrow_px={blue_arrow_px}"


def test_component_overrides_preserve_six_cards(monkeypatch):
    import json
    import pathlib
    import re
    import desktop.svg_animator as svg_anim

    tsx_path = pathlib.Path(__file__).resolve().parent.parent / "frontend" / "src" / "components" / "UnifiedStudio.tsx"
    tsx_text = tsx_path.read_text(encoding="utf-8")
    m = re.search(r"(?s)SaaS Cloud Drive.*?svg:\s*`([\s\S]*?)`", tsx_text)
    assert m is not None
    saas_svg = m.group(1)

    parsed = svg_anim.parse_svg_document(saas_svg)
    default_plan = svg_anim._build_default_choreography(parsed)
    components, _ = svg_anim._build_semantic_components(parsed, default_plan)
    main_cid = next(c["id"] for c in components if c["name"] == "main_window")
    badge_cid = next(c["id"] for c in components if c["role"] == "floating_badge")

    def fake_multimodal(prompt, system_instruction, api_key, preferred_model=None, image_png_bytes=None, response_mime_type=None, images_png=None):
        if "Contact Sheet" in system_instruction or "Measured mid-video pixel change" in prompt:
            return json.dumps({"passed": True, "issues": [], "component_overrides": {}}), "mock-qa"
        return json.dumps({
            "scene_summary": "SaaS Cloud Drive dashboard with staggered cards and rising upload icon",
            "background": {"top_hex": "#1e3a8a", "bottom_hex": "#312e81"},
            "component_overrides": {
                badge_cid: {"levitate_y": 0.035, "tilt_rot": 0.045, "freq": 2.5},
            },
            "flow_links": [
                {"from": badge_cid, "to": main_cid, "color_hex": "#38bdf8"},  # Forbidden main_window target
                {"from": main_cid, "to": badge_cid, "color_hex": "#38bdf8"},  # Allowed badge target
            ],
        }), "mock-director"

    monkeypatch.setattr(svg_anim, "_call_gemini", fake_multimodal)
    res = svg_anim.generate_svg_animation(saas_svg, preset="auto", duration=5.0, width=640, height=360, fps=24, api_key="fake-key")
    assert res["success"] is True
    assert res["qa_report"]["passed"] is True
    assert res["qa_report"]["motion_score"] > 0.01

    ns = {}
    exec(res["code"], ns)
    cards = [g for g in ns["_CHOREO_GROUPS"] if g["role"] == "card"]
    assert len(cards) == 6
    assert len({c["hover_idx"] for c in cards}) == 6
    assert all(fl["to"] != "main_window" for fl in ns["_FLOW_LINKS"])


def test_split_two_tone_shield_and_cloud_emblem_stay_unified():
    import desktop.svg_animator as svg_anim

    # Two-tone Illustrator shield: left half stops flush at main_window right edge (570),
    # right darker half extends outside (570..606), checkmark crosses the vertical fold seam.
    split_laptop_svg = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <rect width="800" height="450" fill="#5ce1f6" />
        <ellipse cx="400" cy="368" rx="235" ry="26" fill="#319bc4" />
        <rect x="230" y="76" width="340" height="204" rx="14" fill="#0f172a" />
        <rect x="242" y="88" width="316" height="180" rx="6" fill="#ffffff" />
        <rect x="242" y="88" width="316" height="24" fill="#2563eb" />
        <circle cx="520" cy="100" r="4" fill="#22d3ee" />
        <circle cx="534" cy="100" r="4" fill="#facc15" />
        <circle cx="548" cy="100" r="4" fill="#fb7185" />
        <!-- Two-tone center cloud + white circle + filled blue arrow -->
        <path d="M350 198 C332 198 320 185 320 169 C320 155 330 144 344 142 C352 124 374 114 396 120 C414 124 426 138 430 152 C448 153 460 166 460 182 C460 192 452 198 440 198 Z" fill="#2563eb" />
        <circle cx="390" cy="164" r="22" fill="#ffffff" />
        <path d="M390 150 L400 162 L394 162 L394 176 L386 176 L386 162 L380 162 Z" fill="#1d4ed8" />
        <rect x="288" y="236" width="224" height="12" rx="6" fill="#e2e8f0" />
        <rect x="288" y="236" width="144" height="12" rx="6" fill="#14b8a6" />
        <polygon points="230,280 570,280 618,354 182,354" fill="#4f8ef7" />
        <rect x="355" y="316" width="90" height="24" rx="5" fill="#1e40af" />
        <!-- Split two-tone shield straddling right edge x=570 -->
        <path d="M534 198 L570 184 L570 268 C570 268 534 254 534 232 Z" fill="#2dd4bf" />
        <path d="M570 184 L606 198 L606 232 C606 254 570 268 570 268 Z" fill="#0d9488" />
        <path d="M552 224 L564 236 L588 212" stroke="#ffffff" stroke-width="5" fill="none" />
    </svg>
    """

    parsed = svg_anim.parse_svg_document(split_laptop_svg)
    plan = svg_anim._build_default_choreography(parsed)

    # All 3 pieces (left shield half, right shield half, checkmark) MUST unify into 1 floating_badge
    badges = [g for g in plan["groups"] if g["role"] == "floating_badge"]
    assert len(badges) == 1
    assert len(badges[0]["elements"]) == 3
    assert any(gs.get("kind") == "stroke_draw" for gs in badges[0]["gestures"].values())
    assert any(gs.get("kind") == "burst_ring" for gs in badges[0]["gestures"].values())

    # Header dots stay in window_header (synced with main_window), no split dot items
    headers = [g for g in plan["groups"] if g["role"] == "header"]
    assert len(headers) == 1
    assert len(headers[0]["elements"]) == 4

    # Center cloud emblem has NO burst_ring and NO clip_fill on white circle
    emblems = [g for g in plan["groups"] if g["role"] == "emblem"]
    assert len(emblems) == 1
    assert not any(gs.get("kind") in ("burst_ring", "clip_fill") for gs in emblems[0]["gestures"].values())


def test_filled_arrow_inside_cloud_path_gets_clipped_rise(monkeypatch):
    import json
    import desktop.svg_animator as svg_anim

    # Mirrors user's real 50-element Illustrator SaaS SVG: white badge + blue <path> cloud + flush bottom filled arrow
    saas_cloud_badge_svg = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <rect width="800" height="450" fill="#7da7fc" />
        <rect x="220" y="95" width="360" height="270" rx="14" fill="#ffffff" />
        <rect x="220" y="95" width="360" height="28" fill="#9ec5fe" />
        <circle cx="242" cy="109" r="5" fill="#2563eb" />
        <circle cx="258" cy="109" r="5" fill="#60a5fa" />
        <!-- Left floating doc badge -->
        <rect x="115" y="75" width="84" height="84" rx="14" fill="#eef4ff" />
        <rect x="135" y="90" width="44" height="54" rx="4" fill="#ffffff" />
        <!-- Right floating cloud card with <path> cloud and filled bottom-flush arrow -->
        <rect x="605" y="210" width="86" height="86" rx="14" fill="#eef4ff" />
        <path d="M620 272 C611 272 606 264 606 256 C606 248 612 242 620 241 C624 230 636 225 648 228 C657 230 663 237 666 245 C675 246 681 253 681 261 C681 267 676 272 670 272 Z" fill="#3b82f6" />
        <path d="M644 246 L654 257 L648 257 L648 272 L640 272 L640 257 L634 257 Z" fill="#ffffff" />
    </svg>
    """

    def fake_multimodal(prompt, system_instruction, api_key, preferred_model=None, image_png_bytes=None, response_mime_type=None, images_png=None):
        if "Contact Sheet" in system_instruction or "Measured mid-video pixel change" in prompt:
            return json.dumps({"passed": True, "issues": [], "component_overrides": {}}), "mock-qa"
        return json.dumps({
            "scene_summary": "Cloud file window with document card and cloud upload arrow card",
            "component_overrides": {},
            "flow_links": [],  # Intentionally empty to exercise default narrative link fallback
        }), "mock-director"

    monkeypatch.setattr(svg_anim, "_call_gemini", fake_multimodal)
    res = svg_anim.generate_svg_animation(saas_cloud_badge_svg, preset="auto", duration=5.0, width=640, height=360, fps=24, api_key="fake-key")
    assert res["success"] is True

    ns = {}
    exec(res["code"], ns)
    badges = [g for g in ns["_CHOREO_GROUPS"] if g["role"] == "floating_badge"]
    assert len(badges) == 2
    cloud_badges = [b for b in badges if any(gs.get("kind") == "clipped_rise" for gs in b["gestures"].values())]
    assert len(cloud_badges) == 1
    assert len(ns["_FLOW_LINKS"]) >= 1


def test_gemini_multi_key_rotation_and_thinking_parts(monkeypatch):
    import io
    import json
    import urllib.error
    import urllib.request
    import desktop.ai_generator as ai_gen

    seen_keys = []

    class DummyResp:
        def __init__(self, body_dict):
            self._raw = json.dumps(body_dict).encode("utf-8")

        def read(self):
            return self._raw

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

    def fake_urlopen(req, timeout=20):
        key_part = req.full_url.split("key=")[-1]
        seen_keys.append(key_part)
        if len(seen_keys) == 1:
            raise urllib.error.HTTPError(
                req.full_url, 429, "Quota exceeded", {}, io.BytesIO(b'{"error":{"code":429}}')
            )
        # Simulate Gemini 3 thinking response: parts[0] is thought block, parts[1] is final JSON answer
        return DummyResp({
            "candidates": [{
                "content": {
                    "parts": [
                        {"thought": True, "text": "thinking internally..."},
                        {"text": '{"scene_summary":"ok"}'},
                    ]
                }
            }]
        })

    monkeypatch.setenv("GEMINI_API_KEYS", "test-key-alpha,test-key-beta")
    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    text, used_model = ai_gen._call_gemini("hello", "sys", api_key="", preferred_model="gemini-3-flash-preview")
    assert len(seen_keys) == 2
    assert len(set(seen_keys)) == 2
    assert text == '{"scene_summary":"ok"}'
    assert used_model == "gemini-3-flash-preview"


def test_director_primitives_halo_shimmer_and_folder_sync():
    import pathlib
    import re
    import desktop.svg_animator as svg_anim

    # 1. Verify SaaS Cloud Drive search bar gets shimmer_bar and doc lines shimmer while lens pulses
    tsx_path = pathlib.Path(__file__).resolve().parent.parent / "frontend" / "src" / "components" / "UnifiedStudio.tsx"
    tsx_text = tsx_path.read_text(encoding="utf-8")
    m = re.search(r"(?s)SaaS Cloud Drive.*?svg:\s*`([\s\S]*?)`", tsx_text)
    assert m is not None
    parsed_saas = svg_anim.parse_svg_document(m.group(1))
    plan_saas = svg_anim._build_default_choreography(parsed_saas)
    ctrls = [g for g in plan_saas["groups"] if g["role"] == "control_row"]
    assert len(ctrls) == 1
    assert any(gs.get("kind") == "shimmer_bar" for gs in ctrls[0]["gestures"].values())
    assert any(gs.get("kind") == "pulse" for gs in ctrls[0]["gestures"].values())

    # 2. Verify golden folder upper blue paper AND folded corner triangle get synced peek_y, plus emblem halo_ripple
    folder_laptop_svg = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <rect width="800" height="450" fill="#5ce1f6" />
        <rect x="230" y="76" width="340" height="204" rx="14" fill="#0f172a" />
        <rect x="242" y="88" width="316" height="180" rx="6" fill="#ffffff" />
        <rect x="242" y="88" width="316" height="24" fill="#2563eb" />
        <circle cx="520" cy="100" r="4" fill="#22d3ee" />
        <path d="M350 198 C332 198 320 185 320 169 C320 155 330 144 344 142 C352 124 374 114 396 120 C414 124 426 138 430 152 C448 153 460 166 460 182 C460 192 452 198 440 198 Z" fill="#2563eb" />
        <circle cx="390" cy="164" r="22" fill="#ffffff" />
        <path d="M390 150 L400 162 L394 162 L394 176 L386 176 L386 162 L380 162 Z" fill="#1d4ed8" />
        <polygon points="230,280 570,280 618,354 182,354" fill="#4f8ef7" />
        <!-- Golden folder with blue upper paper AND pale blue folded corner triangle -->
        <rect x="184" y="132" width="92" height="72" rx="10" fill="#f59e0b" />
        <path d="M196 120 L246 120 L262 136 L262 164 L196 164 Z" fill="#3b82f6" />
        <path d="M246 120 L262 136 L246 136 Z" fill="#93c5fd" />
        <rect x="184" y="150" width="92" height="54" rx="9" fill="#fbbf24" />
    </svg>
    """
    parsed = svg_anim.parse_svg_document(folder_laptop_svg)
    plan = svg_anim._build_default_choreography(parsed)

    emblems = [g for g in plan["groups"] if g["role"] == "emblem"]
    assert len(emblems) == 1
    assert emblems[0].get("halo_ripple") is True

    badges = [g for g in plan["groups"] if g["role"] == "floating_badge"]
    assert len(badges) == 1
    peek_gests = [(int(k), gs) for k, gs in badges[0]["gestures"].items() if gs.get("kind") == "peek_y"]
    # Both blue paper (#3b82f6) and folded corner triangle (#93c5fd) share identical peek_y sync!
    assert len(peek_gests) == 2
    assert {gs.get("phase") for _, gs in peek_gests} == {0.0}

    code = svg_anim._compile_choreography_script(parsed, plan, 5.0, 640, 360, 24)
    ns = {}
    exec(code, ns)
    f0 = ns["render"](0.8)
    f1 = ns["render"](2.1)
    assert bytes(f0.get_data()) != bytes(f1.get_data())


def test_non_window_bar_chart_and_multi_card_clusters():
    import desktop.svg_animator as svg_anim

    # Vertical bar chart + KPI side badge with NO outer browser main_panel
    chart_svg = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <rect width="800" height="450" fill="#f8fafc" />
        <!-- 4 vertical bars sharing baseline y=340 -->
        <rect x="160" y="210" width="48" height="130" rx="6" fill="#3b82f6" />
        <rect x="240" y="160" width="48" height="180" rx="6" fill="#2563eb" />
        <rect x="320" y="110" width="48" height="230" rx="6" fill="#1d4ed8" />
        <rect x="400" y="140" width="48" height="200" rx="6" fill="#14b8a6" />
        <!-- Side KPI growth badge cluster -->
        <rect x="520" y="130" width="140" height="110" rx="14" fill="#ffffff" />
        <circle cx="590" cy="175" r="24" fill="#14b8a6" />
        <path d="M578 175 L587 184 L604 166" stroke="#ffffff" stroke-width="4" fill="none" />
        <rect x="545" y="212" width="90" height="8" rx="4" fill="#cbd5e1" />
    </svg>
    """
    parsed = svg_anim.parse_svg_document(chart_svg)
    plan = svg_anim._build_default_choreography(parsed)

    chart_bars = [g for g in plan["groups"] if g["role"] == "progress_row"]
    assert len(chart_bars) == 4
    assert all(
        any(gs.get("kind") == "clip_fill" and gs.get("direction") == "up" for gs in b["gestures"].values())
        for b in chart_bars
    )
    # KPI card stayed unified (not split into individual shapes) and checkmark draws cleanly (never arrow-risen)
    unified = [g for g in plan["groups"] if len(g["elements"]) >= 3]
    assert len(unified) == 1
    assert any(gs.get("kind") == "stroke_draw" for gs in unified[0]["gestures"].values())
    assert not any(gs.get("kind") == "clipped_rise" for gs in unified[0]["gestures"].values())

    # 3-column non-window feature cards
    cards_svg = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <rect width="800" height="450" fill="#eef2ff" />
        <rect x="80" y="110" width="190" height="230" rx="16" fill="#ffffff" />
        <circle cx="175" cy="180" r="32" fill="#f59e0b" />
        <rect x="120" y="250" width="110" height="14" rx="7" fill="#cbd5e1" />
        <rect x="305" y="110" width="190" height="230" rx="16" fill="#ffffff" />
        <circle cx="400" cy="180" r="32" fill="#3b82f6" />
        <rect x="345" y="250" width="110" height="14" rx="7" fill="#cbd5e1" />
        <rect x="530" y="110" width="190" height="230" rx="16" fill="#ffffff" />
        <circle cx="625" cy="180" r="32" fill="#14b8a6" />
        <rect x="570" y="250" width="110" height="14" rx="7" fill="#cbd5e1" />
    </svg>
    """
    parsed_cards = svg_anim.parse_svg_document(cards_svg)
    plan_cards = svg_anim._build_default_choreography(parsed_cards)
    grid_cards = [g for g in plan_cards["groups"] if g["role"] == "card"]
    assert len(grid_cards) == 3
    assert len({c["hover_idx"] for c in grid_cards}) == 3


def test_illustrator_transforms_gradients_and_bitmap_mask_pruning():
    import desktop.svg_animator as svg_anim

    svg_text = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
        <style type="text/css">
            .hdr { fill: url(#HdrGrad); }
            .invis { fill: none; stroke: none; }
            .mask_wrap { opacity: 0.75; mask: url(#GlowMask); }
        </style>
        <defs>
            <linearGradient id="HdrGrad" gradientUnits="userSpaceOnUse" x1="100" y1="60" x2="700" y2="60">
                <stop offset="0" stop-color="#1B91F5" />
                <stop offset="1" stop-color="#A645E2" />
            </linearGradient>
            <mask id="GlowMask" x="0" y="0" width="100" height="50">
                <image width="10" height="10" xlink:href="data:image/jpeg;base64,/9j/4AAQSkZJRg==" />
            </mask>
        </defs>
        <path class="hdr" d="M100 40 L700 40 L700 90 L100 90 Z" />
        <!-- 90-deg rotated ellipse (vertical rx=12, ry=65 -> becomes wide horizontal highlight!) -->
        <g transform="translate(10, 5)">
            <ellipse transform="matrix(0 -1 1 0 100 300)" cx="200" cy="100" rx="12" ry="65" fill="#ffffff" />
        </g>
        <!-- Crisp base stroke vs Adobe bitmap-masked duplicate white matte + empty path -->
        <path d="M180 220 Q200 240 220 220" stroke="#39FCF7" stroke-width="6" fill="none" />
        <g class="mask_wrap">
            <path d="M180 220 Q200 240 220 220" stroke="#ffffff" stroke-width="9" fill="none" />
        </g>
        <polygon class="invis" points="0,0 100,0 100,100" />
    </svg>
    """
    parsed = svg_anim.parse_svg_document(svg_text)
    assert parsed["success"] is True
    # Only header, rotated ellipse, and crisp base stroke remain (masked duplicate + invis polygon pruned)
    assert parsed["elements_count"] == 3

    hdr_el = parsed["elements"][0]
    assert hdr_el.get("fill_gradient") is not None
    assert hdr_el["fill_gradient"]["kind"] == "linear"

    rot_ell = parsed["elements"][1]
    bw = rot_ell["bbox"][2] - rot_ell["bbox"][0]
    bh = rot_ell["bbox"][3] - rot_ell["bbox"][1]
    assert bw > 100.0 and bh < 40.0  # horizontal after transform!

    code = svg_anim._compile_choreography_script(
        parsed, svg_anim._build_default_choreography(parsed), duration=3.0, width=320, height=180, fps=24
    )
    assert "cairo.LinearGradient" in code
    ns = {}
    exec(code, ns)
    surf = ns["render"](1.0)
    assert surf.get_width() == 320 and surf.get_height() == 180


def test_illustrator_dashboard_mascot_split_header_bars_wave_and_orbital():
    import desktop.svg_animator as svg_anim

    # Split-cap browser body (>30% area path), 3 reversed dots, left mascot (>=10 parts, >=35% h),
    # checklist card, bar chart card, wave card, and 6-node orbital ring card.
    svg_text = """
    <svg viewBox="0 0 1000 600" xmlns="http://www.w3.org/2000/svg">
        <rect width="1000" height="600" fill="#90dfff" />
        <!-- Split cap header directly above white browser body path (area ~ 36%) -->
        <path d="M360 70 H920 V120 H360 Z" fill="#3b82f6" />
        <path d="M360 120 H920 V520 H360 Z" fill="#fffffe" stroke="#cbd5e1" stroke-width="2" />

        <!-- Checklist card with 2 horizontal track+fill rows -->
        <rect x="650" y="310" width="240" height="180" rx="10" fill="#ffffff" stroke="#e2e8f0" />
        <rect x="670" y="350" width="200" height="12" rx="6" fill="#bfdbfe" />
        <rect x="670" y="350" width="140" height="12" rx="6" fill="#2563eb" />
        <rect x="670" y="400" width="200" height="12" rx="6" fill="#bfdbfe" />
        <rect x="670" y="400" width="110" height="12" rx="6" fill="#2563eb" />

        <!-- Bar chart card with 3 vertical bars -->
        <rect x="650" y="140" width="240" height="150" rx="10" fill="#ffffff" stroke="#e2e8f0" />
        <rect x="690" y="210" width="24" height="60" fill="#3b82f6" />
        <rect x="740" y="180" width="24" height="90" fill="#3b82f6" />
        <rect x="790" y="160" width="24" height="110" fill="#3b82f6" />

        <!-- Wave chart card -->
        <rect x="390" y="140" width="230" height="140" rx="10" fill="#ffffff" stroke="#e2e8f0" />
        <path d="M405 260 L440 200 L490 230 L540 175 L605 260 Z" fill="#22a6f2" />

        <!-- Hero DB card with 6-node orbital ring + core -->
        <rect x="390" y="300" width="230" height="190" rx="10" fill="#ffffff" stroke="#e2e8f0" />
        <circle cx="505" cy="395" r="56" fill="#ffffff" stroke="#0085ff" stroke-width="3" />
        <circle cx="505" cy="339" r="7" fill="#93c5fd" stroke="#0085ff" />
        <circle cx="553" cy="367" r="7" fill="#93c5fd" stroke="#0085ff" />
        <circle cx="553" cy="423" r="7" fill="#93c5fd" stroke="#0085ff" />
        <circle cx="505" cy="451" r="7" fill="#93c5fd" stroke="#0085ff" />
        <circle cx="457" cy="423" r="7" fill="#93c5fd" stroke="#0085ff" />
        <circle cx="457" cy="367" r="7" fill="#93c5fd" stroke="#0085ff" />
        <ellipse cx="505" cy="385" rx="28" ry="12" fill="#0085ff" />
        <rect x="477" y="388" width="56" height="24" fill="#0085ff" />

        <!-- 3 header dots reversed in XML -->
        <circle cx="445" cy="95" r="7" fill="#fbbf24" />
        <circle cx="420" cy="95" r="7" fill="#22c55e" />
        <circle cx="395" cy="95" r="7" fill="#ef4444" />

        <!-- Left cohesive Mascot character (>=10 pieces, height=280px >= 35% of 600px) with 2 cyan eyes -->
        <rect x="110" y="130" width="120" height="90" rx="28" fill="#60a5fa" />
        <rect x="128" y="150" width="84" height="44" rx="14" fill="#0f172a" />
        <circle cx="152" cy="172" r="8" fill="#39fcf7" />
        <circle cx="188" cy="172" r="8" fill="#39fcf7" />
        <rect x="155" y="218" width="30" height="18" fill="#1e293b" />
        <path d="M118 234 L222 234 L208 355 L132 355 Z" fill="#60a5fa" />
        <rect x="86" y="246" width="30" height="75" rx="10" fill="#3b82f6" />
        <rect x="224" y="236" width="80" height="24" rx="10" fill="#3b82f6" />
        <circle cx="101" cy="332" r="14" fill="#1e40af" />
        <circle cx="310" cy="248" r="13" fill="#1e40af" />
        <path d="M140 355 L200 355 L186 410 L154 410 Z" fill="#1e293b" />
    </svg>
    """
    parsed = svg_anim.parse_svg_document(svg_text)
    plan = svg_anim._build_default_choreography(parsed)
    groups = {g["name"]: g for g in plan["groups"]}

    assert "main_window" in groups
    assert "window_header" in groups and groups["window_header"]["enter_delay"] == 0.0
    # Reversed header dots sorted left-to-right (x=395 earliest delay < x=445 latest delay)
    pop_delays = {int(k): v["delay"] for k, v in groups["window_header"]["gestures"].items() if v.get("kind") == "pop_dot"}
    assert len(pop_delays) == 3
    sorted_by_delay = [idx for idx, _ in sorted(pop_delays.items(), key=lambda kv: kv[1])]
    xs = [parsed["elements"][idx]["center"][0] for idx in sorted_by_delay]
    assert xs == sorted(xs)

    # Mascot stayed cohesive with twinkle eyes and zero halo_ripple / clipped_rise
    mascots = [g for g in plan["groups"] if g["name"].startswith("mascot_")]
    assert len(mascots) == 1
    assert len(mascots[0]["elements"]) >= 10
    assert mascots[0]["halo_ripple"] is False
    m_kinds = {v["kind"] for v in mascots[0]["gestures"].values()}
    assert "twinkle" in m_kinds
    assert "clipped_rise" not in m_kinds

    # Nested orbital ring (6 perimeter circles orbiting while white fill circle stays on card), bar chart, checklist, and wave curve
    orbitals = [g for g in plan["groups"] if g["name"].startswith("orbital_ring_")]
    assert len(orbitals) == 1 and orbitals[0]["spin_cycles"] == 1.0 and len(orbitals[0]["elements"]) == 6

    all_gests = [gs for g in plan["groups"] for gs in g["gestures"].values()]
    assert sum(1 for gs in all_gests if gs["kind"] == "clip_fill" and gs.get("direction") == "up") == 3
    assert sum(1 for gs in all_gests if gs["kind"] == "clip_fill" and gs.get("direction") == "right") == 2
    assert sum(1 for gs in all_gests if gs["kind"] == "wave_reveal") == 1

    code = svg_anim._compile_choreography_script(parsed, plan, duration=4.0, width=480, height=270, fps=24)
    ns = {}
    exec(code, ns)
    assert ns["render"](0.3).get_width() == 480
    assert ns["render"](1.4).get_width() == 480


def test_custom_guide_smoothness_overrides_and_unique_script_paths():
    import desktop.svg_animator as svg_anim

    svg_text = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <rect width="800" height="450" fill="#eef2ff" />
        <rect x="200" y="90" width="400" height="270" rx="14" fill="#ffffff" />
        <rect x="230" y="130" width="100" height="100" rx="10" fill="#f1f5f9" />
        <rect x="255" y="150" width="50" height="40" rx="6" fill="#f59e0b" />
        <rect x="350" y="130" width="100" height="100" rx="10" fill="#f1f5f9" />
        <circle cx="400" cy="170" r="18" fill="#3b82f6" />
        <rect x="470" y="130" width="100" height="100" rx="10" fill="#f1f5f9" />
        <circle cx="520" cy="170" r="18" fill="#10b981" />
        <rect x="70" y="160" width="80" height="80" rx="14" fill="#ffffff" />
        <circle cx="110" cy="200" r="18" fill="#3b82f6" />
        <rect x="650" y="160" width="80" height="80" rx="14" fill="#ffffff" />
        <circle cx="690" cy="200" r="18" fill="#14b8a6" />
    </svg>
    """
    parsed = svg_anim.parse_svg_document(svg_text)
    default_plan = svg_anim._build_default_choreography(parsed)
    components, _ = svg_anim._build_semantic_components(parsed, default_plan)

    card_cids = [c["id"] for c in components if c["role"] == "card"]
    assert len(card_cids) == 3

    ai_json = {
        "scene_summary": "Silky calm folders",
        "component_overrides": {
            card_cids[0]: {"enter_dur": 0.24, "hover_lift": -0.008, "amp": 0.025, "freq": 0.9}
        },
        "flow_links": [],
    }
    refined = svg_anim._apply_component_ai_directives(default_plan, components, ai_json, parsed, allow_empty_links=True)
    assert refined["flow_links"] == []
    grp0 = [g for g in refined["groups"] if g["name"] == "grid_card_0"][0]
    assert grp0["enter_dur"] == 0.24
    assert grp0["hover_lift"] == -0.008
    for gs in grp0["gestures"].values():
        if gs["kind"] == "wiggle":
            assert gs["amp"] == 0.025 and gs["freq"] == 0.9

    r1 = svg_anim.generate_svg_animation(svg_text, preset="custom_ai", prompt="Calm", duration=3.0, width=320, height=180, api_key="")
    r2 = svg_anim.generate_svg_animation(svg_text, preset="custom_ai", prompt="Calm", duration=3.0, width=320, height=180, api_key="")
    assert r1["success"] and r2["success"]
    assert r1["script_path"] != r2["script_path"]


def test_custom_prompt_camera_slide_hints_and_qa_preservation(monkeypatch):
    import json
    import desktop.svg_animator as svg_anim

    svg_text = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <rect width="800" height="450" fill="#eef2ff" />
        <rect x="200" y="90" width="400" height="270" rx="14" fill="#ffffff" />
        <rect x="230" y="130" width="100" height="100" rx="10" fill="#f1f5f9" />
        <rect x="255" y="150" width="50" height="40" rx="6" fill="#f59e0b" />
        <rect x="350" y="130" width="100" height="100" rx="10" fill="#f1f5f9" />
        <circle cx="400" cy="170" r="18" fill="#3b82f6" />
        <rect x="470" y="130" width="100" height="100" rx="10" fill="#f1f5f9" />
        <circle cx="520" cy="170" r="18" fill="#10b981" />
        <rect x="70" y="160" width="80" height="80" rx="14" fill="#ffffff" />
        <circle cx="110" cy="200" r="18" fill="#3b82f6" />
        <rect x="650" y="160" width="80" height="80" rx="14" fill="#ffffff" />
        <circle cx="690" cy="200" r="18" fill="#14b8a6" />
    </svg>
    """

    def fake_gemini(prompt, system_instruction, api_key, preferred_model=None, image_png_bytes=None, response_mime_type=None, images_png=None):
        if "Contact Sheet" in system_instruction or "Measured mid-video" in prompt:
            # Verify QA receives the user's custom direction
            assert "zoom in" in prompt.lower()
            # Even if QA attempts a tweak, user camera/background/flow_links stay protected
            return json.dumps({
                "passed": False,
                "issues": ["minor adjustment"],
                "background": {"top_hex": "#ffffff", "bottom_hex": "#ffffff"},
                "camera_motion": {"zoom_amp": 0.0, "pan_x": 0.0, "pan_y": 0.0},
                "component_overrides": {"C0": {"grounded": True}},
            }), "mock-qa"
        parsed_tmp = svg_anim.parse_svg_document(svg_text)
        comps, _ = svg_anim._build_semantic_components(parsed_tmp, svg_anim._build_default_choreography(parsed_tmp))
        c_first = next(c["id"] for c in comps if c["role"] == "card")
        b_first = next(c["id"] for c in comps if c["role"] == "floating_badge")
        return json.dumps({
            "scene_summary": "Smooth zoom & slide showcase",
            "background": {"top_hex": "#0f172a", "bottom_hex": "#1e293b"},
            "camera_motion": {"zoom_amp": 0.07, "pan_x": 0.01, "pan_y": 0.0},
            "card_wave_order": "right_to_left",
            "component_overrides": {
                c_first: {"gesture_mode": "pulse", "breath": 0.03},
                b_first: {"enter_from": "left", "sway_x": 0.02, "spin_cycles": 1.0},
            },
            "flow_links": [],
        }), "gemini-4-hydrogen"

    monkeypatch.setattr(svg_anim, "_call_gemini", fake_gemini)
    res = svg_anim.generate_svg_animation(
        svg_text,
        preset="custom_ai",
        prompt="Dark smooth silky zoom in slide from bottom right to left no flow",
        duration=4.0,
        width=480,
        height=270,
        fps=24,
        api_key="test-key",
    )
    assert res["success"] is True
    assert res["model_used"] == "gemini-4-hydrogen"
    assert "'zoom_amp': 0.07" in res["code"]
    assert "'enter_from': 'left'" in res["code"]
    assert "_FLOW_LINKS = []" in res["code"]
    ns = {}
    exec(res["code"], ns)
    assert ns["render"](0.4).get_width() == 480
    assert ns["render"](2.0).get_width() == 480


def test_generate_svg_animation_returns_ui_choreography_plan(monkeypatch):
    svg_text = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <rect width="800" height="450" fill="#eef2ff" />
        <rect x="200" y="90" width="400" height="270" rx="14" fill="#ffffff" />
        <rect x="230" y="140" width="120" height="100" rx="10" fill="#f59e0b" />
        <circle cx="110" cy="200" r="24" fill="#3b82f6" />
    </svg>
    """
    monkeypatch.setenv("GEMINI_API_KEY", "")
    res = generate_svg_animation(svg_text, preset="auto", duration=5.0, width=640, height=360, fps=24, api_key="")
    assert res["success"] is True
    cplan = res.get("choreography_plan")
    assert isinstance(cplan, dict)
    assert cplan["duration"] == 5.0
    assert isinstance(cplan["background"]["top_hex"], str) and cplan["background"]["top_hex"].startswith("#")
    assert len(cplan["groups"]) >= 2
    first_g = cplan["groups"][0]
    assert "label" in first_g and isinstance(first_g["label"], str)
    assert "color_hex" in first_g and first_g["color_hex"].startswith("#")
    assert any(g["color_hex"] == "#f59e0b" for g in cplan["groups"])
    assert "enter_delay" in first_g and "enter_dur" in first_g and "enter_from" in first_g

    classic = generate_svg_animation(svg_text, preset="cyber_neon", duration=3.0, width=320, height=180, fps=24)
    assert classic["success"] is True
    assert classic.get("choreography_plan") is None


def test_recompile_svg_animation_applies_edits_without_ai_and_clamps(monkeypatch, tmp_path):
    import io
    import json
    import desktop.server as srv
    import desktop.svg_animator as svg_anim
    from desktop.auth_db import AuthDB
    from desktop.server import app

    orig_db, orig_mgr = srv.auth_db, srv.render_manager
    db = AuthDB(str(tmp_path / "test.db"), str(tmp_path / "renders"))
    user = db.register_user("svguser2", "svg2@example.com", "Password123!")
    token = db.create_session(user["id"])
    srv.set_runtime_dependencies(db)
    try:
        svg_text = """
        <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
            <rect width="800" height="450" fill="#eef2ff" />
            <rect x="200" y="90" width="400" height="270" rx="14" fill="#ffffff" />
            <rect x="230" y="130" width="100" height="100" rx="10" fill="#f1f5f9" />
            <rect x="255" y="155" width="50" height="40" rx="6" fill="#f59e0b" />
            <rect x="350" y="130" width="100" height="100" rx="10" fill="#f1f5f9" />
            <circle cx="400" cy="175" r="18" fill="#3b82f6" />
            <rect x="470" y="130" width="100" height="100" rx="10" fill="#f1f5f9" />
            <circle cx="520" cy="175" r="18" fill="#10b981" />
            <rect x="70" y="160" width="80" height="80" rx="14" fill="#ffffff" />
            <circle cx="110" cy="200" r="18" fill="#3b82f6" />
        </svg>
        """
        monkeypatch.setattr(svg_anim, "_call_gemini", lambda *a, **k: (_ for _ in ()).throw(AssertionError("LLM must not be called")))

        init_res = generate_svg_animation(svg_text, preset="auto", duration=5.0, width=480, height=270, fps=24, api_key="")
        patched = json.loads(json.dumps(init_res["choreography_plan"]))
        patched["background"] = {"top_hex": "#0f172a", "bottom_hex": "#1e293b"}
        patched["camera_motion"] = {"zoom_amp": 0.99, "pan_x": 0.02, "pan_y": 0.0}
        patched["card_wave_order"] = "right_to_left"
        patched["flow_links"] = []
        # Extreme out-of-bounds timings and negative frequency must clamp safely
        patched["groups"][0]["enter_delay"] = 0.86
        patched["groups"][0]["enter_dur"] = 0.50
        for g in patched["groups"]:
            for gs in (g.get("gestures") or {}).values():
                gs["freq"] = -2.0
        patched["groups"][-1]["enter_from"] = "bottom"
        patched["groups"][-1]["spin_cycles"] = 1.0

        re_body = json.dumps({
            "svg_content": svg_text,
            "choreography_plan": patched,
            "duration": 5.0,
            "width": 480,
            "height": 270,
            "fps": 24,
        }).encode("utf-8")
        env = {
            "REQUEST_METHOD": "POST",
            "PATH_INFO": "/api/svg/recompile",
            "CONTENT_TYPE": "application/json",
            "CONTENT_LENGTH": str(len(re_body)),
            "wsgi.input": io.BytesIO(re_body),
            "wsgi.errors": io.StringIO(),
            "HTTP_COOKIE": f"{srv.SESSION_COOKIE_NAME}={token}",
        }
        captured = []
        out = json.loads(b"".join(app(env, lambda s, h, e=None: captured.append(s))))
        assert captured[0].startswith("200")
        assert out["success"] is True
        assert out["model_used"] == "inspector-edit"
        assert out["script_path"] != init_res["script_path"]
        assert "_FLOW_LINKS = []" in out["code"]
        assert "'enter_from': 'bottom'" in out["code"]
        assert "'zoom_amp': 0.12" in out["code"]
        re_plan = out["choreography_plan"]
        assert re_plan["card_wave_order"] == "right_to_left"
        assert re_plan["groups"][0]["enter_delay"] + re_plan["groups"][0]["enter_dur"] <= 0.885
        for g in re_plan["groups"]:
            for gs in (g.get("gestures") or {}).values():
                assert gs["freq"] >= 0.3
        ns = {}
        exec(out["code"], ns)
        assert ns["render"](1.0).get_width() == 480
    finally:
        srv.render_manager.stop()
        srv.set_runtime_dependencies(orig_db, orig_mgr)


def test_full_animation_controls_wave_off_exit_static_backdrop_and_visibility(monkeypatch):
    import json
    import desktop.svg_animator as svg_anim

    svg_text = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <rect width="800" height="450" fill="#dbeafe" />
        <path d="M50,220 C50,60 750,60 750,220 C750,400 50,400 50,220 Z" fill="#bfdbfe" />
        <rect x="200" y="90" width="400" height="270" rx="14" fill="#ffffff" />
        <rect x="230" y="130" width="100" height="100" rx="10" fill="#f1f5f9" />
        <rect x="255" y="155" width="50" height="40" rx="6" fill="#f59e0b" />
        <rect x="350" y="130" width="100" height="100" rx="10" fill="#f1f5f9" />
        <circle cx="400" cy="175" r="18" fill="#3b82f6" />
        <rect x="470" y="130" width="100" height="100" rx="10" fill="#f1f5f9" />
        <circle cx="520" cy="175" r="18" fill="#10b981" />
        <rect x="70" y="160" width="80" height="80" rx="14" fill="#ffffff" />
        <circle cx="110" cy="200" r="18" fill="#3b82f6" />
    </svg>
    """
    monkeypatch.setenv("GEMINI_API_KEY", "")
    init_res = generate_svg_animation(svg_text, preset="auto", duration=5.0, width=480, height=270, fps=24, api_key="")
    plan = json.loads(json.dumps(init_res["choreography_plan"]))
    plan["card_wave_order"] = "off"
    plan["exit_fade"] = False
    for g in plan["groups"]:
        g["enter_from"] = "none"
        g["bob_y"] = 0.0
        g["levitate_y"] = 0.0
        g["tilt_rot"] = 0.0
        g["breath"] = 0.0
        g["sway_x"] = 0.0
        if g["role"] == "floating_badge":
            g["visible"] = False

    re_res = svg_anim.recompile_svg_animation(svg_text, plan, duration=5.0, width=480, height=270, fps=24)
    assert re_res["success"] is True
    re_plan = re_res["choreography_plan"]
    assert re_plan["card_wave_order"] == "off"
    assert re_plan["exit_fade"] is False

    ns = {}
    exec(re_res["code"], ns)
    assert ns["_EXIT_FADE"] is False

    # Check card wave lift & backdrop tilt & enter_from="none" & exit_fade=False directly
    card_grp = next(g for g in ns["_CHOREO_GROUPS"] if g["role"] == "card")
    assert float(card_grp["hover_lift"]) == 0.0
    st_card_mid = ns["_eval_group_state"](0.45, card_grp)
    assert st_card_mid["wave"] == 0.0
    assert abs(st_card_mid["ty"]) < 1e-6
    assert abs(st_card_mid["sc"] - 1.0) < 1e-6

    st_card_end = ns["_eval_group_state"](0.96, card_grp)
    assert abs(st_card_end["al"] - 1.0) < 1e-6  # exit_fade=False keeps visible cleanly
    st_card_start = ns["_eval_group_state"](0.0, card_grp)
    assert abs(st_card_start["al"] - 1.0) < 1e-6  # enter_from="none" starts immediately visible

    backdrop_grps = [g for g in ns["_CHOREO_GROUPS"] if g["role"] == "backdrop"]
    if backdrop_grps:
        st_bg = ns["_eval_group_state"](0.25, backdrop_grps[0])
        assert abs(st_bg["rot"]) < 1e-6
        assert abs(st_bg["sc"] - 1.0) < 1e-6

    badge_grp = next(g for g in re_plan["groups"] if g["role"] == "floating_badge")
    assert badge_grp["visible"] is False
    assert ns["render"](2.5).get_width() == 480


def test_generate_svg_animation_builds_stage_bundle_and_recompile_skips_it(monkeypatch):
    import desktop.svg_animator as svg_anim

    svg_text = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <rect width="800" height="450" fill="#eef2ff" />
        <rect x="200" y="90" width="400" height="270" rx="14" fill="#ffffff" />
        <rect x="230" y="130" width="100" height="100" rx="10" fill="#f1f5f9" />
        <rect x="255" y="155" width="50" height="40" rx="6" fill="#f59e0b" />
        <rect x="650" y="160" width="80" height="80" rx="14" fill="#ffffff" />
        <path d="M675,205 C675,190 705,190 705,205 Z" fill="#3b82f6" />
        <path d="M685,202 L690,192 L695,202 Z" fill="#ffffff" />
        <circle cx="90" cy="80" r="5" fill="#93c5fd" />
        <circle cx="710" cy="370" r="6" fill="#93c5fd" />
    </svg>
    """
    monkeypatch.setenv("GEMINI_API_KEY", "")
    res = generate_svg_animation(svg_text, preset="auto", duration=5.0, width=640, height=360, fps=24, api_key="")
    assert res["success"] is True
    assert all("phase" in g for g in res["choreography_plan"]["groups"])

    sb = res.get("stage_bundle")
    assert isinstance(sb, dict)
    assert len(sb["fit_viewBox"]) == 4
    assert sb["group_order"] == [g["name"] for g in res["choreography_plan"]["groups"]]
    assert set(sb["groups"].keys()) == set(sb["group_order"])

    for g in res["choreography_plan"]["groups"]:
        gmeta = sb["groups"][g["name"]]
        assert len(gmeta["bbox"]) == 4 and len(gmeta["pivot"]) == 2
        assert len(gmeta["halo_bbox"]) == 4 and len(gmeta["halo_rgb"]) == 3
        assert isinstance(gmeta["thumb_b64"], str) and len(gmeta["thumb_b64"]) > 40
        assert len(gmeta["draw_slots"]) >= 1
        if g["role"] == "card":
            assert gmeta["draw_slots"][0].get("is_shadow_caster") is True
        if g["role"] == "particles":
            assert all(slot["kind"] == "particle" for slot in gmeta["draw_slots"])
        for slot in gmeta["draw_slots"]:
            sp = sb["sprites"][slot["sprite_id"]]
            assert sp["px_w"] >= 2 and sp["px_h"] >= 2
            assert len(sp["png_b64"]) > 40
            if slot.get("clip_sprite_id"):
                assert slot["clip_sprite_id"] in sb["sprites"]
                assert len(slot["clip_bbox"]) == 4

    re_res = svg_anim.recompile_svg_animation(svg_text, res["choreography_plan"], duration=5.0, width=640, height=360, fps=24)
    assert re_res["success"] is True
    assert re_res.get("stage_bundle") is None












def test_svg_clip_path_use_href_text_evenodd_and_dasharray():
    import desktop.svg_animator as svg_anim

    rich_svg = """
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240">
        <defs>
            <clipPath id="HalfClip">
                <rect x="20" y="20" width="140" height="140" />
            </clipPath>
            <circle id="BadgeDot" cx="300" cy="70" r="18" fill="#10b981" />
        </defs>
        <g clip-path="url(#HalfClip)">
            <rect x="20" y="20" width="220" height="140" rx="16" fill="#3b82f6" />
        </g>
        <use href="#BadgeDot" />
        <path d="M220,110 L280,110 L280,170 L220,170 Z M235,125 L265,125 L265,155 L235,155 Z" fill="#f59e0b" fill-rule="evenodd" />
        <line x1="40" y1="190" x2="200" y2="190" stroke="#0f172a" stroke-width="4" stroke-dasharray="10,6" />
        <text x="60" y="220" font-size="22" font-weight="bold" fill="#1e293b">RenderPy<tspan fill="#3b82f6">!</tspan></text>
    </svg>
    """
    parsed = svg_anim.parse_svg_document(rich_svg)
    assert parsed["success"] is True
    assert parsed["elements_count"] >= 5

    # Verify clip_calls, evenodd fill_rule, stroke_dash, and text_spec made it into elements
    assert any(el.get("clip_calls") for el in parsed["elements"])
    assert any(el.get("fill_rule") == "evenodd" for el in parsed["elements"])
    assert any(el.get("stroke_dash") == [10.0, 6.0] for el in parsed["elements"])
    assert any(el.get("text_spec") for el in parsed["elements"])

    res = svg_anim.generate_svg_animation(rich_svg, preset="auto", duration=4.0, width=480, height=270, fps=24, api_key="")
    assert res["success"] is True
    ns = {}
    exec(res["code"], ns)
    surf = ns["render"](2.0)
    assert surf.get_width() == 480 and surf.get_height() == 270


def test_character_illustration_named_groups_and_flat_constellations():
    import re
    import desktop.svg_animator as svg_anim

    # Scene modeled after real Illustrator character artwork: background + curvy blob + speech bubble + desk + laptop + woman(head/body/hands) + mug + steam + two 4-petal sparkles
    char_svg = """
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720">
        <g id="Background"><rect width="1200" height="720" fill="#4bb0b4" /></g>
        <g id="Backdrop_Blob"><path d="M220,610 C150,420 260,120 600,150 C920,180 1020,440 940,610 Z" fill="#7cd2d2" /></g>
        <g id="Heart_Bubble">
            <rect x="760" y="110" width="220" height="160" rx="22" fill="#f58174" />
            <circle cx="870" cy="190" r="46" fill="#ffffff" />
            <path d="M870,175 C885,155 910,180 870,215 C830,180 855,155 870,175 Z" fill="#f68075" />
        </g>
        <g id="Coffee_Steam">
            <path d="M905,500 C898,470 915,445 905,420" stroke="#bfe8ea" stroke-width="5" fill="none" />
            <path d="M925,500 C918,470 935,445 925,420" stroke="#bfe8ea" stroke-width="5" fill="none" />
        </g>
        <g id="Coffee_Mug">
            <rect x="880" y="510" width="70" height="95" rx="10" fill="#acdcb2" />
            <circle cx="915" cy="558" r="14" fill="#ffffff" />
        </g>
        <g id="Sparkles">
            <g id="Sparkle_1">
                <rect x="260" y="210" width="6" height="14" rx="3" transform="rotate(-45 263 217)" fill="#4db1b5" />
                <rect x="260" y="226" width="6" height="14" rx="3" transform="rotate(-135 263 233)" fill="#4db1b5" />
                <rect x="276" y="226" width="6" height="14" rx="3" transform="rotate(135 279 233)" fill="#4db1b5" />
                <rect x="276" y="210" width="6" height="14" rx="3" transform="rotate(45 279 217)" fill="#4db1b5" />
            </g>
            <g id="Sparkle_2">
                <rect x="650" y="110" width="6" height="14" rx="3" transform="rotate(-45 653 117)" fill="#4db1b5" />
                <rect x="650" y="126" width="6" height="14" rx="3" transform="rotate(-135 653 133)" fill="#4db1b5" />
                <rect x="666" y="126" width="6" height="14" rx="3" transform="rotate(135 669 133)" fill="#4db1b5" />
                <rect x="666" y="110" width="6" height="14" rx="3" transform="rotate(45 669 117)" fill="#4db1b5" />
            </g>
        </g>
        <g id="Desk"><rect x="160" y="610" width="880" height="32" rx="16" fill="#d9f2f7" /></g>
        <g id="Woman">
            <g id="Head">
                <path d="M400,260 C400,190 520,190 520,260 C530,320 510,380 460,380 C410,380 390,320 400,260 Z" fill="#f3ead4" />
                <circle cx="465" cy="295" r="42" fill="#d79c6d" />
            </g>
            <g id="Body">
                <path d="M350,608 L385,400 C420,380 510,380 545,400 L585,608 Z" fill="#df7d7a" />
            </g>
            <g id="Hands">
                <path d="M370,575 L560,575 L575,605 L360,605 Z" fill="#d79c6d" />
            </g>
        </g>
        <g id="Laptop">
            <path d="M580,608 L630,420 L830,420 L780,608 Z" fill="#ffffff" />
            <circle cx="705" cy="510" r="24" fill="#bedfe5" />
        </g>
    </svg>
    """
    parsed = svg_anim.parse_svg_document(char_svg)
    plan = svg_anim._build_default_choreography(parsed)

    assert plan.get("scene_kind") == "character_illustration"
    assert plan["flow_links"] == []
    by_name = {g["name"]: g for g in plan["groups"]}
    assert "main_window" not in by_name
    assert by_name["desk"]["role"] == "chassis" and by_name["desk"]["grounded"] is True
    assert by_name["laptop"]["grounded"] is True
    assert by_name["coffee_mug"]["grounded"] is True
    assert by_name["woman__head"]["parent_group"] == "woman__body"
    assert by_name["woman__hands"]["parent_group"] == "woman__body"
    assert len(by_name["sparkle_1"]["elements"]) == 4
    assert len(by_name["sparkle_2"]["elements"]) == 4
    assert all(not g.get("halo_ripple") for g in plan["groups"])

    # Verify flattened ungrouped copy also refuses UI window/card hallucination & keeps 4-petal sparkles intact
    flat_svg = re.sub(r"</?g\b[^>]*>", "", char_svg)
    flat_plan = svg_anim._build_default_choreography(svg_anim.parse_svg_document(flat_svg))
    assert flat_plan.get("scene_kind") == "character_illustration"
    assert flat_plan["flow_links"] == []
    assert not any(g["name"] == "main_window" for g in flat_plan["groups"])
    sparkle_groups = [g for g in flat_plan["groups"] if g["name"].startswith("sparkle_cluster_")]
    assert len(sparkle_groups) == 2
    assert all(len(g["elements"]) == 4 for g in sparkle_groups)


def test_svg_strict_model_blocks_silent_structural_fallback(monkeypatch):
    import desktop.svg_animator as svg_anim

    simple_svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><circle cx="100" cy="100" r="60" fill="#3b82f6"/></svg>'

    def boom(*a, **k):
        raise RuntimeError("Quota exhausted on gemini-4-hydrogen")

    monkeypatch.setattr(svg_anim, "_call_gemini", boom)

    res = svg_anim.generate_svg_animation(
        simple_svg,
        preset="auto",
        duration=4.0,
        width=480,
        height=270,
        fps=24,
        api_key="AIzaTestDummyKey123456",
        model="gemini-4-hydrogen",
        strict_model=True,
    )
    assert res["success"] is False
    assert res["requested_model"] == "gemini-4-hydrogen"
    assert "gemini-4-hydrogen" in res["error"]
