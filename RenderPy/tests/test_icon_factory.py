"""
tests/test_icon_factory.py
==========================
Unit and integration tests for the Microstock Icon Animation Factory.
Verifies SVG auto-rigging, PyCairo code generation across all presets & backdrops,
seamless frame rendering, and API endpoint integration.
"""
import cairo
import json
import pytest
from desktop.icon_factory import (
    rig_svg_document,
    ai_direct_icon,
    generate_microstock_animation_code,
    build_icon_animation_package,
)
from desktop.server import app

SAMPLE_PET_SVG = """<svg viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="48" y="48" width="416" height="416" rx="64" fill="#2563eb" />
  <circle cx="170" cy="180" r="42" fill="#ffffff" />
  <circle cx="342" cy="180" r="42" fill="#ffffff" />
  <circle cx="210" cy="270" r="32" fill="#ffffff" />
  <circle cx="302" cy="270" r="32" fill="#ffffff" />
  <ellipse cx="256" cy="350" rx="72" ry="54" fill="#ffffff" />
</svg>"""

SAMPLE_CLOUD_SVG = """<svg viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="32" y="64" width="448" height="384" rx="28" fill="#3b82f6" />
  <rect x="72" y="112" width="368" height="44" rx="12" fill="#ffffff" />
  <rect x="72" y="184" width="104" height="96" rx="16" fill="#facc15" />
  <rect x="204" y="184" width="104" height="96" rx="16" fill="#facc15" />
</svg>"""


def test_rig_svg_document_valid():
    """Auto-rigging separates outer primary body from inner cutouts."""
    rigged = rig_svg_document(SAMPLE_PET_SVG)
    assert rigged["success"] is True
    assert rigged["total_layers"] == 6
    assert rigged["primary_layer_count"] >= 1
    assert rigged["cutout_layer_count"] >= 1
    assert rigged["viewBox"] == [0.0, 0.0, 512.0, 512.0]
    assert rigged["primary_color"] == "#2563eb"
    assert rigged["cutout_color"] == "#ffffff"


def test_rig_svg_document_invalid():
    """Invalid XML returns an error dict gracefully."""
    rigged = rig_svg_document("<svg><not_closed>")
    assert rigged["success"] is False
    assert "Invalid SVG XML" in rigged["error"]


@pytest.mark.parametrize("preset", ["stagger_pop", "heartbeat", "float_tilt", "stroke_draw", "ai_custom"])
@pytest.mark.parametrize("backdrop", ["white", "dark", "chroma_green", "alpha"])
def test_generate_microstock_animation_code(preset, backdrop):
    """Generated script must satisfy RenderPy render(t) contract and render valid frames."""
    code = generate_microstock_animation_code(
        svg_text=SAMPLE_PET_SVG,
        preset=preset,
        backdrop=backdrop,
        primary_color="#2563eb",
        secondary_color="#ffffff",
        duration=5.0,
        width=320,
        height=180,
        fps=30,
    )
    assert "def render(t: float) -> cairo.ImageSurface:" in code
    assert "W = 320" in code
    assert "H = 180" in code
    assert "FPS = 30" in code
    assert "DURATION = 5.0" in code

    # Execute script and verify render(t) returns a valid ImageSurface
    namespace = {}
    exec(code, namespace)
    render = namespace["render"]

    # Test across full 5-second cycle (0.0 .. 4.9s)
    for t in [0.0, 0.5, 1.0, 2.5, 4.9]:
        surface = render(t)
        assert isinstance(surface, cairo.ImageSurface)
        assert surface.get_width() == 320
        assert surface.get_height() == 180


def test_tight_viewbox_and_ai_custom_css():
    """Wide canvas SVG gets tightly cropped viewBox and fallback customCss."""
    wide_svg = """<svg viewBox="0 0 1366 768" xmlns="http://www.w3.org/2000/svg">
      <style>.st0{fill:#FFFFFF;}</style>
      <rect x="500" y="200" width="200" height="200" fill="#0f766e"/>
      <circle class="st0" cx="600" cy="300" r="50"/>
    </svg>"""
    rigged = rig_svg_document(wide_svg)
    assert rigged["success"] is True
    assert rigged["primary_layer_count"] == 1
    assert rigged["cutout_layer_count"] == 1
    assert rigged["tight_viewBox"][2] < 300.0
    assert rigged["tight_viewBox"][3] < 300.0

    ai_res = ai_direct_icon(wide_svg, name_hint="Wide Test Icon", api_key="")
    assert ai_res["success"] is True
    assert "#rig-layer-0" in ai_res["customCss"]
    assert len(ai_res["layerRoles"]) == 2


def test_build_icon_animation_package():
    """Packages script into temporary file with bridge inspection."""
    pkg = build_icon_animation_package(
        svg_text=SAMPLE_CLOUD_SVG,
        preset="stagger_pop",
        backdrop="chroma_green",
        name_hint="cloud_test",
    )
    assert pkg["success"] is True
    assert pkg["script_path"].endswith(".py")
    assert pkg["metadata"]["width"] == 1920
    assert pkg["metadata"]["height"] == 1080
    assert pkg["metadata"]["duration"] == 5.0
    assert pkg["ai_metadata"]["shutterstock_title"] is not None
    assert len(pkg["ai_metadata"]["keywords"]) >= 20


def test_api_icon_factory_rig(tmp_path):
    """Test /api/icon-factory/rig endpoint via authenticated Bottle WSGI call."""
    import io
    import desktop.server as srv
    from desktop.auth_db import AuthDB

    orig_db, orig_mgr = srv.auth_db, srv.render_manager
    db = AuthDB(str(tmp_path / "test.db"), str(tmp_path / "renders"))
    user = db.register_user("iconuser", "icon@example.com", "Password123!")
    token = db.create_session(user["id"])
    srv.set_runtime_dependencies(db)
    try:
        body = json.dumps({"svg_content": SAMPLE_PET_SVG}).encode("utf-8")
        env = {
            "REQUEST_METHOD": "POST",
            "PATH_INFO": "/api/icon-factory/rig",
            "CONTENT_TYPE": "application/json",
            "CONTENT_LENGTH": str(len(body)),
            "wsgi.input": io.BytesIO(body),
            "wsgi.errors": io.StringIO(),
            "SERVER_NAME": "localhost",
            "SERVER_PORT": "5000",
            "HTTP_COOKIE": f"{srv.SESSION_COOKIE_NAME}={token}",
        }

        status_capture = []
        headers_capture = []

        def start_response(status, headers, exc_info=None):
            status_capture.append(status)
            headers_capture.append(headers)

        resp_iter = app(env, start_response)
        resp_body = b"".join(resp_iter).decode("utf-8")
        data = json.loads(resp_body)

        assert "200 OK" in status_capture[0]
        assert data["success"] is True
        assert data["total_layers"] == 6
    finally:
        srv.render_manager.stop()
        srv.set_runtime_dependencies(orig_db, orig_mgr)


def test_api_icon_factory_generate_script(tmp_path):
    """Test /api/icon-factory/generate-script endpoint via authenticated Bottle WSGI call."""
    import io
    import desktop.server as srv
    from desktop.auth_db import AuthDB

    orig_db, orig_mgr = srv.auth_db, srv.render_manager
    db = AuthDB(str(tmp_path / "test.db"), str(tmp_path / "renders"))
    user = db.register_user("iconuser2", "icon2@example.com", "Password123!")
    token = db.create_session(user["id"])
    srv.set_runtime_dependencies(db)
    try:
        body = json.dumps({
            "svg_content": SAMPLE_CLOUD_SVG,
            "preset": "stagger_pop",
            "backdrop": "white",
        }).encode("utf-8")
        env = {
            "REQUEST_METHOD": "POST",
            "PATH_INFO": "/api/icon-factory/generate-script",
            "CONTENT_TYPE": "application/json",
            "CONTENT_LENGTH": str(len(body)),
            "wsgi.input": io.BytesIO(body),
            "wsgi.errors": io.StringIO(),
            "SERVER_NAME": "localhost",
            "SERVER_PORT": "5000",
            "HTTP_COOKIE": f"{srv.SESSION_COOKIE_NAME}={token}",
        }

        status_capture = []

        def start_response(status, headers, exc_info=None):
            status_capture.append(status)

        resp_iter = app(env, start_response)
        resp_body = b"".join(resp_iter).decode("utf-8")
        data = json.loads(resp_body)

        assert "200 OK" in status_capture[0]
        assert data["success"] is True
        assert "script_path" in data
    finally:
        srv.render_manager.stop()
        srv.set_runtime_dependencies(orig_db, orig_mgr)
