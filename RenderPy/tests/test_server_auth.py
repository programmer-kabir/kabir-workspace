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


def test_icon_source_mode_filter(server_ctx):
    client = SimpleWSGIClient(srv.app)
    client.json_req("POST", "/api/auth/register", {"username": "iconmode", "email": "im@example.com", "password": "Password1!"})
    _, _, up = client.json_req(
        "POST",
        "/api/upload-script",
        {
            "filename": "icon.py",
            "content": "import cairo\nWIDTH=640\nHEIGHT=360\nFPS=10\nDURATION=1.0\ndef render(t):\n    return cairo.ImageSurface(cairo.FORMAT_ARGB32, WIDTH, HEIGHT)\n",
        },
    )
    st, _, start = client.json_req("POST", "/api/render/start", {"script_path": up["script_path"], "duration": 1.0, "width": 640, "height": 360, "fps": 10, "source_mode": "icon", "title": "Battery Clip"})
    assert st == 200 and start["success"] is True
    for _ in range(40):
        _, _, stat = client.json_req("GET", f"/api/render/status?job_id={start['job_id']}")
        if not stat.get("running"):
            break
        time.sleep(0.05)
    st_f, _, filtered = client.json_req("GET", "/api/videos?mode=icon")
    assert st_f == 200 and filtered["total"] == 1 and filtered["videos"][0]["source_mode"] == "icon"
    assert client.json_req("GET", "/api/videos?mode=svg")[2]["total"] == 0


def test_audio_upload_script_editor_and_format_routes(server_ctx):
    alice = SimpleWSGIClient(srv.app)
    bob = SimpleWSGIClient(srv.app)
    alice.json_req("POST", "/api/auth/register", {"username": "editoralice", "email": "ea@example.com", "password": "Password1!"})
    bob.json_req("POST", "/api/auth/register", {"username": "editorbob", "email": "eb@example.com", "password": "Password1!"})

    # Script upload -> read -> save & inspect in user workspace
    orig_code = (
        "import cairo\nWIDTH=320\nHEIGHT=180\nFPS=15\nDURATION=2.0\n"
        "def render(t):\n    return cairo.ImageSurface(cairo.FORMAT_ARGB32, WIDTH, HEIGHT)\n"
    )
    st, _, up = alice.json_req("POST", "/api/upload-script", {"filename": "edit_me.py", "content": orig_code})
    assert st == 200 and up["success"] is True

    st_r, _, read_res = alice.json_req("POST", "/api/script/read", {"script_path": up["script_path"]})
    assert st_r == 200 and "def render" in read_res["code"]
    assert bob.json_req("POST", "/api/script/read", {"script_path": up["script_path"]})[0] == 403

    new_code = orig_code.replace("DURATION=2.0", "DURATION=3.0")
    st_s, _, saved = alice.json_req(
        "POST",
        "/api/script/save",
        {"filename": "edit_me.py", "content": new_code, "width": 320, "height": 180, "fps": 15, "duration": 3.0},
    )
    assert st_s == 200 and saved["success"] is True and saved["duration"] == 3.0

    # Multipart audio upload via WSGI environ
    boundary = "----RenderPyAudioTestBoundary"
    mp_body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="audio"; filename="beat.wav"\r\n'
        f"Content-Type: audio/wav\r\n\r\n"
    ).encode("utf-8") + b"RIFFDATA" + f"\r\n--{boundary}--\r\n".encode("utf-8")
    env = {
        "REQUEST_METHOD": "POST",
        "PATH_INFO": "/api/upload-audio",
        "QUERY_STRING": "",
        "SERVER_NAME": "127.0.0.1",
        "SERVER_PORT": "5000",
        "SERVER_PROTOCOL": "HTTP/1.1",
        "wsgi.version": (1, 0),
        "wsgi.url_scheme": "http",
        "wsgi.input": io.BytesIO(mp_body),
        "wsgi.errors": io.StringIO(),
        "wsgi.multithread": False,
        "wsgi.multiprocess": False,
        "wsgi.run_once": False,
        "CONTENT_TYPE": f"multipart/form-data; boundary={boundary}",
        "CONTENT_LENGTH": str(len(mp_body)),
        "HTTP_COOKIE": "; ".join(f"{k}={v}" for k, v in alice.cookies.items()),
        "REMOTE_ADDR": "127.0.0.1",
    }
    captured = []
    raw_audio = b"".join(srv.app(env, lambda s, h, e=None: captured.append(s)))
    audio_res = json.loads(raw_audio.decode("utf-8"))
    assert captured[0].startswith("200") and audio_res["success"] is True

    # Bob cannot reference Alice's audio path in render/start
    _, _, bob_up = bob.json_req("POST", "/api/upload-script", {"filename": "bob.py", "content": orig_code})
    st_hijack, _, _ = bob.json_req(
        "POST",
        "/api/render/start",
        {"script_path": bob_up["script_path"], "audio_path": audio_res["audio_path"]},
    )
    assert st_hijack == 403

    # Alice can render transparent MOV with her audio or PNG sequence cleanly
    st_mov, _, mov_res = alice.json_req(
        "POST",
        "/api/render/start",
        {
            "script_path": saved["script_path"],
            "format": "mov",
            "transparent": True,
            "audio_path": audio_res["audio_path"],
            "duration": 1.0,
            "width": 320,
            "height": 180,
            "fps": 10,
        },
    )
    assert st_mov == 200 and mov_res["success"] is True

    st_png, _, png_res = alice.json_req(
        "POST",
        "/api/render/start",
        {
            "script_path": saved["script_path"],
            "format": "png",
            "transparent": True,
            "force": True,
            "duration": 1.0,
            "width": 320,
            "height": 180,
            "fps": 10,
        },
    )
    assert st_png == 200 and png_res["success"] is True


def test_phase3_gif_ast_script_save_stock_bundle_and_favicon(server_ctx):
    import csv
    import zipfile

    alice = SimpleWSGIClient(srv.app)
    bob = SimpleWSGIClient(srv.app)
    alice.json_req("POST", "/api/auth/register", {"username": "p3alice", "email": "p3a@example.com", "password": "Password1!"})
    bob.json_req("POST", "/api/auth/register", {"username": "p3bob", "email": "p3b@example.com", "password": "Password1!"})

    # Favicon serves cleanly (no 404 console error)
    st_fav, hdr_fav, body_fav = alice.request("GET", "/favicon.ico")
    assert st_fav == 200 and b"<svg" in body_fav
    assert "image/svg+xml" in "".join(hdr_fav.get("content-type", [])).lower()

    # /api/script/save rejects dangerous AST imports before loading
    st_bad, _, bad_res = alice.json_req(
        "POST",
        "/api/script/save",
        {"filename": "evil.py", "content": "import os\ndef render(t): return None\n"},
    )
    assert st_bad == 400 and bad_res["success"] is False and "Disallowed import" in bad_res["error"]

    # Safe script save + animated transparent GIF render end-to-end
    safe_code = (
        "import cairo\nW=120\nH=80\nFPS=10\nDURATION=0.4\n"
        "def render(t):\n"
        "    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)\n"
        "    cr = cairo.Context(s)\n"
        "    cr.set_source_rgba(0.1, 0.7, 1.0, 0.9)\n"
        "    cr.arc(60, 40, 20, 0, 6.28)\n"
        "    cr.fill()\n"
        "    return s\n"
    )
    st_ok, _, saved = alice.json_req(
        "POST",
        "/api/script/save",
        {"filename": "gif_test.py", "content": safe_code, "width": 120, "height": 80, "fps": 10, "duration": 0.4},
    )
    assert st_ok == 200 and saved["success"] is True

    st_gif, _, gif_job = alice.json_req(
        "POST",
        "/api/render/start",
        {
            "script_path": saved["script_path"],
            "format": "gif",
            "transparent": True,
            "duration": 0.4,
            "width": 120,
            "height": 80,
            "fps": 10,
            "source_mode": "icon",
            "title": "Glowing Pulse",
        },
    )
    assert st_gif == 200 and gif_job["success"] is True

    final_stat = {}
    for _ in range(60):
        _, _, final_stat = alice.json_req("GET", f"/api/render/status?job_id={gif_job['job_id']}")
        if not final_stat.get("running"):
            break
        time.sleep(0.05)

    assert final_stat.get("status") == "completed"
    assert final_stat["video"]["format"] == "gif"
    vid_id = final_stat["video_id"]
    st_stream, hdr_stream, raw_gif = alice.request("GET", f"/api/videos/{vid_id}/stream")
    assert st_stream == 200 and raw_gif == b"0123456789ABCDEF_MP4_DATA"
    assert "image/gif" in "".join(hdr_stream.get("content-type", [])).lower()

    # Cross-user bundle protection
    st_bob_bundle, _, _ = bob.json_req(
        "POST",
        "/api/videos/bundle",
        {"video_ids": [vid_id], "pack_name": "steal"},
    )
    assert st_bob_bundle == 404

    # Alice bundles ZIP + verifies CSV formula-injection neutralization
    st_zip, hdr_zip, zip_bytes = alice.request(
        "POST",
        "/api/videos/bundle",
        json_body={
            "video_ids": [vid_id],
            "pack_name": "icon_pack_v1",
            "metadata": [
                {
                    "video_id": vid_id,
                    "title": "=cmd|'/C calc'!A0 Glowing Pulse Loop",
                    "keywords": "+hyper, vector, icon, loop",
                    "category": "Technology",
                }
            ],
        },
    )
    assert st_zip == 200
    assert "application/zip" in "".join(hdr_zip.get("content-type", [])).lower()
    with zipfile.ZipFile(io.BytesIO(zip_bytes), "r") as zf:
        names = zf.namelist()
        assert "shutterstock_metadata.csv" in names
        assert "adobe_stock_metadata.csv" in names
        assert "metadata_summary.txt" in names
        gif_entries = [n for n in names if n.endswith(".gif")]
        assert len(gif_entries) == 1 and zf.read(gif_entries[0]) == b"0123456789ABCDEF_MP4_DATA"

        ss_rows = list(csv.reader(io.StringIO(zf.read("shutterstock_metadata.csv").decode("utf-8"))))
        assert ss_rows[0] == ["Filename", "Description", "Keywords", "Categories", "Editorial"]
        assert ss_rows[1][1].startswith("'=cmd")
        assert ss_rows[1][2].startswith("'+hyper")


def test_bulk_delete_isolation_and_limits(server_ctx):
    unauth = SimpleWSGIClient(srv.app)
    assert unauth.json_req("POST", "/api/videos/bulk-delete", {"video_ids": ["vid_1"]})[0] == 401

    alice = SimpleWSGIClient(srv.app)
    bob = SimpleWSGIClient(srv.app)
    alice.json_req("POST", "/api/auth/register", {"username": "bdelalice", "email": "bda@example.com", "password": "Password1!"})
    bob.json_req("POST", "/api/auth/register", {"username": "bdelbob", "email": "bdb@example.com", "password": "Password1!"})

    # Validation bounds: empty list and >100 items rejected
    assert alice.json_req("POST", "/api/videos/bulk-delete", {"video_ids": []})[0] == 400
    assert alice.json_req("POST", "/api/videos/bulk-delete", {"video_ids": [f"v_{i}" for i in range(101)]})[0] == 400

    script_src = (
        "import cairo\nW=120\nH=80\nFPS=10\nDURATION=1.0\n"
        "def render(t): return cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)\n"
    )
    _, _, up_a = alice.json_req("POST", "/api/upload-script", {"filename": "a.py", "content": script_src})
    _, _, up_b = bob.json_req("POST", "/api/upload-script", {"filename": "b.py", "content": script_src})

    created_alice = []
    for title in ("Clip A1", "Clip A2"):
        _, _, st_j = alice.json_req(
            "POST",
            "/api/render/start",
            {"script_path": up_a["script_path"], "duration": 1.0, "width": 120, "height": 80, "fps": 10, "title": title},
        )
        for _ in range(40):
            _, _, s = alice.json_req("GET", f"/api/render/status?job_id={st_j['job_id']}")
            if not s.get("running"):
                created_alice.append(s["video_id"])
                break
            time.sleep(0.05)

    _, _, st_b = bob.json_req(
        "POST",
        "/api/render/start",
        {"script_path": up_b["script_path"], "duration": 1.0, "width": 120, "height": 80, "fps": 10, "title": "Clip B1"},
    )
    bob_vid = ""
    for _ in range(40):
        _, _, s = bob.json_req("GET", f"/api/render/status?job_id={st_b['job_id']}")
        if not s.get("running"):
            bob_vid = s["video_id"]
            break
        time.sleep(0.05)

    assert len(created_alice) == 2 and bob_vid

    # Bob tries to bulk delete Alice's video along with his own -> only Bob's deletes
    st_bd, _, res_bd = bob.json_req(
        "POST",
        "/api/videos/bulk-delete",
        {"video_ids": [created_alice[0], bob_vid]},
    )
    assert st_bd == 200 and res_bd["deleted_count"] == 1 and res_bd["deleted_ids"] == [bob_vid]
    assert alice.json_req("GET", "/api/videos")[2]["total"] == 2

    # Alice bulk-deletes both of her videos cleanly
    st_ad, _, res_ad = alice.json_req(
        "POST",
        "/api/videos/bulk-delete",
        {"video_ids": created_alice},
    )
    assert st_ad == 200 and res_ad["deleted_count"] == 2 and set(res_ad["deleted_ids"]) == set(created_alice)
    assert alice.json_req("GET", "/api/videos")[2]["total"] == 0


def test_user_api_keys_routes_and_ai_pool_forwarding(server_ctx, monkeypatch):
    unauth = SimpleWSGIClient(srv.app)
    assert unauth.json_req("GET", "/api/ai/keys")[0] == 401
    assert unauth.json_req("POST", "/api/ai/keys", {"keys": ["AIza111111111111"]})[0] == 401
    assert unauth.json_req("DELETE", "/api/ai/keys")[0] == 401

    alice = SimpleWSGIClient(srv.app)
    bob = SimpleWSGIClient(srv.app)
    alice.json_req("POST", "/api/auth/register", {"username": "keyroutealice", "email": "kra@example.com", "password": "Password1!"})
    bob.json_req("POST", "/api/auth/register", {"username": "keyroutebob", "email": "krb@example.com", "password": "Password1!"})

    # Reject fewer than 3 keys at initial setup
    st_low, _, res_low = alice.json_req(
        "POST",
        "/api/ai/keys",
        {"keys": [{"api_key": "AIzaRouteAlpha1111"}, {"api_key": "AIzaRouteBeta22222"}]},
    )
    assert st_low == 400 and res_low["success"] is False

    # Save 3 keys via array + bulk raw_text -> masked in response, no raw keys leaked
    k1 = "AIzaRouteAlphaSecret1111"
    k2 = "AIzaRouteBetaSecret22222"
    k3 = "AIzaRouteGammaSecret3333"
    k4 = "AIzaRouteDeltaSecret4444"
    st_ok, _, res_ok = alice.json_req(
        "POST",
        "/api/ai/keys",
        {
            "keys": [{"api_key": k1, "label": "Main 1"}],
            "raw_text": f"{k2}\n{k3}",
            "mode": "replace",
        },
    )
    assert st_ok == 200 and res_ok["success"] is True
    assert res_ok["source"] == "custom" and res_ok["active_keys_count"] == 3
    body_dump = json.dumps(res_ok)
    for secret in (k1, k2, k3):
        assert secret not in body_dump

    # Add 1 extra key later ("append") -> 4 active keys
    st_add, _, res_add = alice.json_req(
        "POST",
        "/api/ai/keys",
        {"raw_text": k4, "mode": "append"},
    )
    assert st_add == 200 and res_add["active_keys_count"] == 4

    # AI routes forward Alice's 4-key rotation pool, while Bob gets None (.env fallback)
    captured: list[tuple[str, object]] = []

    def fake_gen_script(**kwargs):
        captured.append(("ai_generate", kwargs.get("api_key")))
        return {"success": False, "error": "mocked"}

    def fake_ai_direct(**kwargs):
        captured.append(("icon_ai_direct", kwargs.get("api_key")))
        return {"success": True, "motionConcept": "mock"}

    def fake_agent_turn(**kwargs):
        captured.append(("agent_chat", kwargs.get("api_key")))
        return {"success": True, "reply": "ok", "steps": [], "actions": []}

    monkeypatch.setattr(srv, "generate_animation_script", fake_gen_script)
    monkeypatch.setattr(srv, "ai_direct_icon", fake_ai_direct)
    monkeypatch.setattr(srv, "run_agent_turn", fake_agent_turn)

    alice.json_req("POST", "/api/ai/generate", {"prompt": "test animation"})
    alice.json_req("POST", "/api/icon-factory/ai-direct", {"svg_content": "<svg viewBox='0 0 10 10'><circle cx='5' cy='5' r='3'/></svg>"})
    alice.json_req("POST", "/api/agent/chat", {"message": "hello copilot"})
    bob.json_req("POST", "/api/ai/generate", {"prompt": "bob prompt"})

    expected_pool = f"{k1},{k2},{k3},{k4}"
    assert captured == [
        ("ai_generate", expected_pool),
        ("icon_ai_direct", expected_pool),
        ("agent_chat", expected_pool),
        ("ai_generate", None),
    ]

    # Delete 1 key (4 -> 3) ok; deleting below 3 returns 400; clearing resets to 0
    key4_id = res_add["keys"][3]["id"]
    st_del4, _, res_del4 = alice.json_req("DELETE", f"/api/ai/keys/{key4_id}")
    assert st_del4 == 200 and res_del4["active_keys_count"] == 3
    st_del3, _, _ = alice.json_req("DELETE", f"/api/ai/keys/{res_del4['keys'][0]['id']}")
    assert st_del3 == 400
    st_clr, _, res_clr = alice.json_req("DELETE", "/api/ai/keys")
    assert st_clr == 200 and res_clr["custom_keys_count"] == 0


def test_ai_keys_check_and_strict_model_lock_endpoints(server_ctx, monkeypatch):
    import desktop.svg_animator as svg_anim

    db, _ = server_ctx
    client = SimpleWSGIClient(srv.app)
    st, _, reg = client.json_req(
        "POST",
        "/api/auth/register",
        {"username": "quotalice", "email": "qa@example.com", "password": "Password123!"},
    )
    assert st == 201 and reg["success"] is True

    st_k, _, _ = client.json_req(
        "POST",
        "/api/ai/keys",
        {
            "mode": "replace",
            "keys": [
                {"api_key": "AIzaKeyPoolAlpha11111", "label": "Pool 1"},
                {"api_key": "AIzaKeyPoolBeta22222", "label": "Pool 2"},
                {"api_key": "AIzaKeyPoolGamma33333", "label": "Pool 3"},
            ],
        },
    )
    assert st_k == 200

    # Mock key prober to record realistic per-key telemetry without network access
    def fake_probe(keys, models=None):
        target_m = (models or ["gemini-4-hydrogen"])[0]
        db.record_api_key_event(
            keys[0],
            target_m,
            429,
            "Quota exceeded for metric: generate_content_free_tier_requests, limit: 20. Please retry in 2h30m0s.",
        )
        db.record_api_key_event(keys[1], target_m, 200, "")
        db.record_api_key_event(keys[2], target_m, 200, "")
        return {"probed_keys": len(keys), "models": [target_m], "results": []}

    monkeypatch.setattr(srv, "probe_api_key_limits", fake_probe)

    st_chk, _, chk_res = client.json_req("POST", "/api/ai/keys/check", {"model": "gemini-4-hydrogen"})
    assert st_chk == 200 and chk_res["success"] is True
    assert chk_res["pool_summary"]["focus_model"] == "gemini-4-hydrogen"
    assert chk_res["pool_summary"]["focus_exhausted"] == 1
    assert chk_res["pool_summary"]["focus_working"] == 2
    assert all("api_key" not in k for k in chk_res["keys"])
    assert chk_res["keys"][0]["focus_usage"]["daily_limit"] == 20
    assert chk_res["keys"][0]["focus_usage"]["cooldown_active"] is True

    # Strictly enforce locked model on /api/svg/generate instead of falling back silently
    monkeypatch.setattr(
        svg_anim,
        "_call_gemini",
        lambda *a, **k: (_ for _ in ()).throw(RuntimeError("Quota exceeded for locked model gemini-4-hydrogen")),
    )
    simple_svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="30" fill="#3b82f6"/></svg>'
    st_strict, _, strict_res = client.json_req(
        "POST",
        "/api/svg/generate",
        {"svg_content": simple_svg, "model": "gemini-4-hydrogen", "strict_model": True},
    )
    assert st_strict == 200
    assert strict_res["success"] is False
    assert strict_res["requested_model"] == "gemini-4-hydrogen"
    assert "gemini-4-hydrogen" in strict_res["error"]
