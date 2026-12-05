"""
tests/test_server_auth.py
=========================
WSGI HTTP integration tests for authentication, cookie handling, CORS safety,
per-user render isolation, and "My Videos" streaming/rename/delete routes.
"""
from __future__ import annotations

import http.cookies
import io
import json
import os
import time
import urllib.parse
import pytest

import desktop.server as srv
from core.progress import RenderResult
from desktop.auth_db import AuthDB
from desktop.render_manager import ManagedRenderJob, UserRenderManager


class SimpleWSGIClient:
    """Minimal cookie-preserving WSGI test client using Python stdlib only."""

    def __init__(self, wsgi_app):
        self.app = wsgi_app
        self.cookies: dict[str, str] = {}

    def request(
        self,
        method: str,
        path: str,
        json_body: dict | None = None,
        headers: dict[str, str] | None = None,
    ):
        parsed = urllib.parse.urlsplit(path)
        body_bytes = json.dumps(json_body).encode("utf-8") if json_body is not None else b""

        environ = {
            "REQUEST_METHOD": method.upper(),
            "PATH_INFO": parsed.path,
            "QUERY_STRING": parsed.query,
            "SERVER_NAME": "127.0.0.1",
            "SERVER_PORT": "5000",
            "SERVER_PROTOCOL": "HTTP/1.1",
            "wsgi.version": (1, 0),
            "wsgi.url_scheme": "http",
            "wsgi.input": io.BytesIO(body_bytes),
            "wsgi.errors": io.StringIO(),
            "wsgi.multithread": False,
            "wsgi.multiprocess": False,
            "wsgi.run_once": False,
            "CONTENT_LENGTH": str(len(body_bytes)),
            "REMOTE_ADDR": "127.0.0.1",
        }
        if json_body is not None:
            environ["CONTENT_TYPE"] = "application/json"

        if self.cookies:
            environ["HTTP_COOKIE"] = "; ".join(f"{k}={v}" for k, v in self.cookies.items())

        if headers:
            for k, v in headers.items():
                environ[f"HTTP_{k.upper().replace('-', '_')}"] = v

        captured_status = []
        captured_headers = []

        def start_response(status, resp_headers, exc_info=None):
            captured_status.append(status)
            captured_headers.extend(resp_headers)

        body_chunks = list(self.app(environ, start_response))
        raw_body = b"".join(body_chunks)
        status_code = int(captured_status[0].split(" ", 1)[0])

        # Parse Set-Cookie headers
        header_dict: dict[str, list[str]] = {}
        for k, v in captured_headers:
            header_dict.setdefault(k.lower(), []).append(v)
            if k.lower() == "set-cookie":
                jar = http.cookies.SimpleCookie()
                jar.load(v)
                for name, morsel in jar.items():
                    if morsel["max-age"] == "0" or morsel.value == "":
                        self.cookies.pop(name, None)
                    else:
                        self.cookies[name] = morsel.value

        return status_code, header_dict, raw_body

    def json_req(self, method: str, path: str, body: dict | None = None, headers: dict[str, str] | None = None):
        status, hdrs, raw = self.request(method, path, json_body=body, headers=headers)
        try:
            data = json.loads(raw.decode("utf-8")) if raw else {}
        except Exception:
            data = {"_raw": raw.decode("utf-8", errors="replace")}
        return status, hdrs, data


@pytest.fixture
def server_ctx(tmp_path):
    orig_db = srv.auth_db
    orig_mgr = srv.render_manager

    db = AuthDB(
        db_path=str(tmp_path / "data" / "srv_test.db"),
        renders_root=str(tmp_path / "renders"),
    )

    def fake_runner(job: ManagedRenderJob, on_event):
        os.makedirs(os.path.dirname(job.final_path), exist_ok=True)
        with open(job.final_path, "wb") as fh:
            fh.write(b"0123456789ABCDEF_MP4_DATA")
        res = RenderResult(
            frames_rendered=10,
            frames_errored=0,
            elapsed_seconds=0.1,
            output_path=job.final_path,
            cancelled=False,
            output_size_bytes=25,
        )
        on_event("finish", {"frames_rendered": 10, "elapsed_seconds": 0.1})
        return res

    mgr = UserRenderManager(db, srv.bridge, job_runner=fake_runner)
    srv.set_runtime_dependencies(db, mgr)
    try:
        yield db, mgr
    finally:
        mgr.stop()
        srv.set_runtime_dependencies(orig_db, orig_mgr)


def test_unauthenticated_endpoints_blocked(server_ctx):
    client = SimpleWSGIClient(srv.app)

    # Public routes still work (and hide raw ffmpeg_path)
    st, _, sys_info = client.json_req("GET", "/api/system-info")
    assert st == 200
    assert sys_info["ffmpeg_path"] == ""

    st, _, me = client.json_req("GET", "/api/auth/me")
    assert st == 401
    assert me["authenticated"] is False

    # Studio, AI, SVG, Render, and Video routes reject unauthenticated access
    for method, route in [
        ("GET", "/api/sample-scripts"),
        ("POST", "/api/svg/parse"),
        ("POST", "/api/ai/generate"),
        ("POST", "/api/render/start"),
        ("GET", "/api/render/status"),
        ("GET", "/api/videos"),
        ("GET", "/api/rendered-video?path=C:/Windows/System32/drivers/etc/hosts"),
    ]:
        code, _, data = client.json_req(method, route, body={})
        assert code == 401, f"{route} expected 401, got {code}"
        assert data.get("code") == "AUTH_REQUIRED"


def test_cors_allows_trusted_origin_not_wildcard(server_ctx):
    client = SimpleWSGIClient(srv.app)
    st, hdrs, _ = client.json_req(
        "GET",
        "/api/system-info",
        headers={"Origin": "http://localhost:5173"},
    )
    assert st == 200
    assert hdrs.get("access-control-allow-origin") == ["http://localhost:5173"]
    assert hdrs.get("access-control-allow-credentials") == ["true"]

    # Untrusted origin does NOT receive wildcard *
    _, hdrs_evil, _ = client.json_req(
        "GET",
        "/api/system-info",
        headers={"Origin": "https://evil.example.com"},
    )
    assert "access-control-allow-origin" not in hdrs_evil


def test_full_auth_render_and_my_videos_isolation(server_ctx):
    db, _ = server_ctx
    alice_client = SimpleWSGIClient(srv.app)
    bob_client = SimpleWSGIClient(srv.app)

    # Register Alice
    st, hdrs, reg = alice_client.json_req(
        "POST",
        "/api/auth/register",
        {"username": "alice", "email": "alice@example.com", "password": "Password123!"},
    )
    assert st == 201
    assert reg["success"] is True
    assert srv.SESSION_COOKIE_NAME in alice_client.cookies
    assert any("httponly" in sc.lower() for sc in hdrs["set-cookie"])

    # /api/auth/me succeeds
    st, _, me = alice_client.json_req("GET", "/api/auth/me")
    assert st == 200 and me["authenticated"] is True and me["user"]["username"] == "alice"

    # Alice uploads a script to her workspace & starts render
    sample_code = (
        "import cairo\nWIDTH=640\nHEIGHT=360\nFPS=30\nDURATION=1.0\n"
        "def render(t):\n    return cairo.ImageSurface(cairo.FORMAT_ARGB32, WIDTH, HEIGHT)\n"
    )
    st, _, up = alice_client.json_req(
        "POST",
        "/api/upload-script",
        {"filename": "alice_demo.py", "content": sample_code},
    )
    assert st == 200 and up["success"] is True
    alice_script = up["script_path"]

    st, _, start_res = alice_client.json_req(
        "POST",
        "/api/render/start",
        {
            "script_path": alice_script,
            "title": "Alice Motion Demo",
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
    assert st == 200 and start_res["success"] is True
    job_id = start_res["job_id"]
    video_id = start_res["video_id"]

    # Poll until complete
    for _ in range(50):
        st, _, poll = alice_client.json_req("GET", f"/api/render/status?job_id={job_id}")
        if not poll.get("running"):
            break
        time.sleep(0.03)
    assert poll["status"] == "completed"
    assert poll["video"]["id"] == video_id

    # Alice sees her video in My Videos, can stream with Range, download, rename, re-fetch
    st, _, vid_list = alice_client.json_req("GET", "/api/videos")
    assert st == 200 and vid_list["total"] == 1

    st, _, vid_detail = alice_client.json_req("GET", f"/api/videos/{video_id}")
    assert st == 200 and vid_detail["video"]["svg_content"] == "<svg/>"

    st, hdrs, raw_bytes = alice_client.request(
        "GET",
        f"/api/videos/{video_id}/stream",
        headers={"Range": "bytes=0-9"},
    )
    assert st in (200, 206)
    assert raw_bytes[:10] == b"0123456789"

    st, hdrs_dl, raw_dl = alice_client.request("GET", f"/api/videos/{video_id}/stream?download=1")
    assert st == 200
    assert "attachment" in "".join(hdrs_dl.get("content-disposition", [])).lower()
    assert raw_dl == b"0123456789ABCDEF_MP4_DATA"

    st, _, ren = alice_client.json_req("PATCH", f"/api/videos/{video_id}", {"title": "Final Cut"})
    assert st == 200 and ren["video"]["title"] == "Final Cut"

    # Register Bob & confirm full isolation against Alice's script, job, video, and stream
    st, _, _ = bob_client.json_req(
        "POST",
        "/api/auth/register",
        {"username": "bob", "email": "bob@example.com", "password": "BobPassword1!"},
    )
    assert st == 201

    assert bob_client.json_req("GET", "/api/videos")[2]["total"] == 0
    assert bob_client.json_req("GET", f"/api/videos/{video_id}")[0] == 404
    assert bob_client.request("GET", f"/api/videos/{video_id}/stream")[0] == 404
    assert bob_client.json_req("PATCH", f"/api/videos/{video_id}", {"title": "Hacked"})[0] == 404
    assert bob_client.json_req("DELETE", f"/api/videos/{video_id}")[0] == 404
    assert bob_client.json_req("GET", f"/api/render/status?job_id={job_id}")[0] == 404
    assert bob_client.json_req("POST", "/api/inspect", {"script_path": alice_script})[0] == 403

    # Alice deletes her own video -> removes DB row and disk file
    st, _, del_res = alice_client.json_req("DELETE", f"/api/videos/{video_id}")
    assert st == 200 and del_res["success"] is True
    assert alice_client.json_req("GET", "/api/videos")[2]["total"] == 0

    # Logout clears cookie and denies subsequent requests
    st, _, out = alice_client.json_req("POST", "/api/auth/logout")
    assert st == 200 and out["success"] is True
    assert alice_client.json_req("GET", "/api/auth/me")[0] == 401
