"""
desktop/server.py
=================
Multi-threaded HTTP API backend for RenderPy Studio.
Enables running in standard browsers (Brave/Chrome/Edge) AND on cloud servers (Hostinger VPS),
with SQLite cookie-based user authentication and per-user video history isolation.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import sys
import tempfile
import threading
import time
import uuid
from socketserver import ThreadingMixIn
from typing import Any, Dict, Optional, Tuple
from wsgiref.simple_server import WSGIRequestHandler, WSGIServer, make_server

# Ensure project root is in sys.path
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from bottle import Bottle, ServerAdapter, request, response, static_file
from desktop.ai_generator import AVAILABLE_MODELS, DEFAULT_MODELS, _get_api_key, generate_animation_script
from desktop.auth_db import AuthConflictError, AuthDB, AuthValidationError, get_auth_db
from desktop.bridge import RenderPyBridge
from desktop.icon_factory import ai_direct_icon, build_icon_animation_package, rig_svg_document
from desktop.render_manager import UserRenderManager
from desktop.svg_animator import generate_svg_animation, parse_svg_document, recompile_svg_animation

app = Bottle()
bridge = RenderPyBridge()
auth_db: AuthDB = get_auth_db()
render_manager: UserRenderManager = UserRenderManager(auth_db, bridge)

EXAMPLES_DIR = os.path.realpath(os.path.join(PROJECT_ROOT, "examples"))
PREVIEW_VIDEO_DIR = os.path.join(tempfile.gettempdir(), "renderpy_video_previews")
FRONTEND_DIST = os.path.join(PROJECT_ROOT, "frontend", "dist")

SESSION_COOKIE_NAME = "renderpy_session"
SESSION_TTL_DAYS = max(1, int(os.environ.get("RENDERPY_SESSION_TTL_DAYS", "7")))
_SAFE_PREVIEW_FILE_RE = re.compile(r"^[a-fA-F0-9]{8,64}\.mp4$")
_DEFAULT_CORS_ORIGINS = {
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5000",
    "http://127.0.0.1:5000",
}


def set_runtime_dependencies(custom_auth_db: AuthDB, custom_render_manager: Optional[UserRenderManager] = None) -> None:
    """Allow isolated test suites to inject temporary AuthDB and UserRenderManager instances."""
    global auth_db, render_manager
    auth_db = custom_auth_db
    if custom_render_manager is not None:
        render_manager = custom_render_manager
    else:
        render_manager = UserRenderManager(custom_auth_db, bridge)


class _LoginRateLimiter:
    """Lightweight sliding-window limiter for failed login attempts."""

    def __init__(self, max_attempts: int = 10, window_seconds: int = 300) -> None:
        self._max_attempts = max_attempts
        self._window_seconds = window_seconds
        self._lock = threading.Lock()
        self._failures: Dict[Tuple[str, str], list[float]] = {}

    def is_limited(self, ip: str, identifier: str) -> bool:
        key = (ip or "unknown", (identifier or "").strip().lower())
        now = time.monotonic()
        cutoff = now - self._window_seconds
        with self._lock:
            timestamps = [t for t in self._failures.get(key, []) if t > cutoff]
            if timestamps:
                self._failures[key] = timestamps
            else:
                self._failures.pop(key, None)
            return len(timestamps) >= self._max_attempts

    def record_failure(self, ip: str, identifier: str) -> None:
        key = (ip or "unknown", (identifier or "").strip().lower())
        now = time.monotonic()
        cutoff = now - self._window_seconds
        with self._lock:
            timestamps = [t for t in self._failures.get(key, []) if t > cutoff]
            timestamps.append(now)
            self._failures[key] = timestamps

    def clear(self, ip: str, identifier: str) -> None:
        key = (ip or "unknown", (identifier or "").strip().lower())
        with self._lock:
            self._failures.pop(key, None)


_login_limiter = _LoginRateLimiter()


# ── Multi-Threaded WSGI Adapter ───────────────────────────────────────────────

class _ThreadedWSGIServer(ThreadingMixIn, WSGIServer):
    daemon_threads = True
    allow_reuse_address = True
    request_queue_size = 64


class _QuietHandler(WSGIRequestHandler):
    def log_message(self, format: str, *args) -> None:
        pass


class ThreadedWSGIRefServer(ServerAdapter):
    def run(self, handler) -> None:
        httpd = make_server(
            self.host,
            self.port,
            handler,
            server_class=_ThreadedWSGIServer,
            handler_class=_QuietHandler,
        )
        httpd.serve_forever()


# ── CORS Middleware ───────────────────────────────────────────────────────────

def _allowed_cors_origins() -> set[str]:
    extra = os.environ.get("RENDERPY_CORS_ORIGINS", "")
    origins = set(_DEFAULT_CORS_ORIGINS)
    for item in extra.split(","):
        clean = item.strip().rstrip("/")
        if clean:
            origins.add(clean)
    return origins


@app.hook("after_request")
def enable_cors() -> None:
    origin = (request.get_header("Origin") or "").rstrip("/")
    if origin and origin in _allowed_cors_origins():
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Credentials"] = "true"
        response.headers["Vary"] = "Origin"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PATCH, DELETE, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Origin, Accept, Content-Type, X-Requested-With"


@app.route("/api/<path:path>", method="OPTIONS")
def options_handler(path: str):
    return {}


def _get_json_body() -> dict:
    """Safely extract JSON body from request without throwing Bottle 400 HTML."""
    try:
        if request.json and isinstance(request.json, dict):
            return request.json
    except Exception:
        pass
    try:
        raw = request.body.read()
        if raw:
            parsed = json.loads(raw.decode("utf-8", errors="ignore"))
            if isinstance(parsed, dict):
                return parsed
    except Exception:
        pass
    return {}


@app.error(400)
@app.error(404)
@app.error(405)
@app.error(500)
def api_error_handler(err):
    response.content_type = "application/json"
    msg = getattr(err, "body", None) or getattr(err, "exception", None) or f"HTTP {err.status_code}"
    return json.dumps({"success": False, "error": f"{msg}"})


# ── Auth & Security Helpers ───────────────────────────────────────────────────

def _is_https_request() -> bool:
    proto = (request.get_header("X-Forwarded-Proto") or "").split(",")[0].strip().lower()
    if proto == "https":
        return True
    try:
        return request.url.startswith("https://")
    except Exception:
        return False


def _set_session_cookie(raw_token: str) -> None:
    response.set_cookie(
        SESSION_COOKIE_NAME,
        raw_token,
        path="/",
        max_age=SESSION_TTL_DAYS * 86400,
        httponly=True,
        samesite="Lax",
        secure=_is_https_request(),
    )


def _clear_session_cookie() -> None:
    response.set_cookie(
        SESSION_COOKIE_NAME,
        "",
        path="/",
        max_age=0,
        expires=0,
        httponly=True,
        samesite="Lax",
        secure=_is_https_request(),
    )


def _get_current_user() -> Optional[Dict[str, Any]]:
    raw_token = request.get_cookie(SESSION_COOKIE_NAME)
    if not raw_token:
        return None
    return auth_db.get_user_by_session_token(raw_token)


def _auth_required_response() -> Dict[str, Any]:
    response.status = 401
    response.content_type = "application/json"
    return {
        "success": False,
        "error": "Authentication required",
        "code": "AUTH_REQUIRED",
    }


def _client_ip() -> str:
    fwd = request.get_header("X-Forwarded-For") or ""
    if fwd:
        return fwd.split(",")[0].strip()
    return request.environ.get("REMOTE_ADDR") or "unknown"


def _is_allowed_script_path(path: str, user_id: str) -> bool:
    if not path:
        return False
    candidate = os.path.realpath(path)
    user_ws = os.path.realpath(auth_db.get_user_workspace_dir(user_id))
    for allowed_root in (EXAMPLES_DIR, user_ws):
        try:
            if os.path.commonpath([allowed_root, candidate]) == allowed_root:
                return True
        except ValueError:
            continue
    return False


def _relocate_script_to_user_workspace(res: Dict[str, Any], user_id: str) -> Dict[str, Any]:
    """Move generated temporary script into user's isolated workspace directory."""
    if not isinstance(res, dict):
        return res
    src_path = res.get("script_path")
    if not src_path or not isinstance(src_path, str) or not os.path.isfile(src_path):
        return res

    ws_dir = auth_db.get_user_workspace_dir(user_id)
    src_real = os.path.realpath(src_path)
    try:
        if os.path.commonpath([ws_dir, src_real]) == ws_dir:
            return res
    except ValueError:
        pass

    base_name = os.path.basename(src_real)
    if not base_name.endswith(".py"):
        base_name = f"{base_name}.py"
    dst_path = os.path.join(ws_dir, base_name)
    if os.path.exists(dst_path):
        stem, ext = os.path.splitext(base_name)
        dst_path = os.path.join(ws_dir, f"{stem}_{uuid.uuid4().hex[:8]}{ext}")

    shutil.move(src_real, dst_path)
    res["script_path"] = dst_path
    if isinstance(res.get("inspection"), dict) and "script_path" in res["inspection"]:
        res["inspection"]["script_path"] = dst_path
    if isinstance(res.get("metadata"), dict) and "script_path" in res["metadata"]:
        res["metadata"]["script_path"] = dst_path
    return res


def _mime_for_video_format(fmt: str) -> str:
    return {
        "mp4": "video/mp4",
        "webm": "video/webm",
        "mov": "video/quicktime",
        "png_zip": "application/zip",
    }.get((fmt or "").lower(), "application/octet-stream")


def _safe_download_filename(video: Dict[str, Any]) -> str:
    raw = re.sub(r"[^a-zA-Z0-9._ -]", "_", video.get("title") or "renderpy_video").strip(" ._")
    if not raw:
        raw = "renderpy_video"
    fmt = (video.get("format") or "mp4").lower()
    ext = "zip" if fmt == "png_zip" else fmt
    return f"{raw}.{ext}"


# ── Authentication Endpoints (Public) ─────────────────────────────────────────

@app.post("/api/auth/register")
def auth_register():
    response.content_type = "application/json"
    data = _get_json_body()
    username = str(data.get("username") or "")
    email = str(data.get("email") or "")
    password = str(data.get("password") or "")

    try:
        user = auth_db.register_user(username, email, password)
        token = auth_db.create_session(user["id"], ttl_days=SESSION_TTL_DAYS)
        _set_session_cookie(token)
        response.status = 201
        return {"success": True, "user": user}
    except AuthValidationError as exc:
        response.status = 400
        return {"success": False, "error": str(exc)}
    except AuthConflictError as exc:
        response.status = 409
        return {"success": False, "error": str(exc)}


@app.post("/api/auth/login")
def auth_login():
    response.content_type = "application/json"
    data = _get_json_body()
    identifier = str(data.get("identifier") or data.get("username") or data.get("email") or "").strip()
    password = str(data.get("password") or "")
    ip = _client_ip()

    if _login_limiter.is_limited(ip, identifier):
        response.status = 429
        return {
            "success": False,
            "error": "Too many failed login attempts. Please wait a few minutes and try again.",
        }

    user = auth_db.authenticate_user(identifier, password)
    if not user:
        _login_limiter.record_failure(ip, identifier)
        response.status = 401
        return {"success": False, "error": "Invalid username/email or password."}

    _login_limiter.clear(ip, identifier)
    token = auth_db.create_session(user["id"], ttl_days=SESSION_TTL_DAYS)
    _set_session_cookie(token)
    return {"success": True, "user": user}


@app.post("/api/auth/logout")
def auth_logout():
    response.content_type = "application/json"
    raw_token = request.get_cookie(SESSION_COOKIE_NAME)
    if raw_token:
        auth_db.delete_session(raw_token)
    _clear_session_cookie()
    return {"success": True}


@app.get("/api/auth/me")
def auth_me():
    response.content_type = "application/json"
    user = _get_current_user()
    if not user:
        response.status = 401
        return {"authenticated": False, "user": None}
    return {"authenticated": True, "user": user}


# ── System Info ───────────────────────────────────────────────────────────────

@app.get("/api/system-info")
def get_system_info():
    response.content_type = "application/json"
    info = bridge.get_system_info()
    if not _get_current_user():
        # Do not expose local binary filesystem paths before sign-in
        info = {**info, "ffmpeg_path": ""}
    return info


# ── Protected Studio API Endpoints ────────────────────────────────────────────

@app.get("/api/sample-scripts")
def get_sample_scripts():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    samples = []
    if os.path.isdir(EXAMPLES_DIR):
        for f in sorted(os.listdir(EXAMPLES_DIR)):
            if f.endswith(".py"):
                full_path = os.path.join(EXAMPLES_DIR, f)
                samples.append({"filename": f, "path": full_path})
    return {"samples": samples}


@app.get("/api/ai/status")
def ai_status():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    key = _get_api_key()
    return {
        "ready": bool(key),
        "models": DEFAULT_MODELS,
        "available_models": AVAILABLE_MODELS,
        "masked_key": f"{key[:6]}...{key[-4:]}" if len(key) > 10 else ("Configured" if key else ""),
    }


@app.post("/api/ai/generate")
def ai_generate():
    """Generate a PyCairo animation script from a user prompt using Gemini."""
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    data = _get_json_body()
    user_prompt = str(data.get("prompt", "")).strip()

    if not user_prompt:
        return {"success": False, "error": "Prompt cannot be empty."}

    duration = float(data.get("duration", 6.0))
    width = int(data.get("width", 1920))
    height = int(data.get("height", 1080))
    fps = int(data.get("fps", 30))
    api_key = data.get("api_key")
    model = data.get("model")

    result = generate_animation_script(
        user_prompt=user_prompt,
        duration=duration,
        width=width,
        height=height,
        fps=fps,
        api_key=api_key,
        model=model,
    )
    return _relocate_script_to_user_workspace(result, user["id"])


@app.post("/api/svg/parse")
def svg_parse():
    """Parse SVG content and return geometry, viewBox, palette, and element count."""
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    data = _get_json_body()
    svg_content = str(data.get("svg_content", "")).strip()
    if not svg_content:
        return {"success": False, "error": "SVG content cannot be empty."}

    parsed = parse_svg_document(svg_content)
    if not parsed.get("success"):
        return parsed

    return {
        "success": True,
        "viewBox": parsed.get("viewBox"),
        "elements_count": parsed.get("elements_count"),
        "total_path_length": parsed.get("total_path_length"),
        "palette": parsed.get("palette"),
    }


@app.post("/api/svg/generate")
def svg_generate():
    """Generate and inspect a PyCairo animation script for uploaded SVG with motion preset or AI."""
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    data = _get_json_body()
    svg_content = str(data.get("svg_content", "")).strip()
    if not svg_content:
        return {"success": False, "error": "SVG content cannot be empty."}

    preset = str(data.get("preset", "auto")).strip() or "auto"
    prompt = str(data.get("prompt", "")).strip()
    duration = float(data.get("duration", 5.0))
    width = int(data.get("width", 1920))
    height = int(data.get("height", 1080))
    fps = int(data.get("fps", 30))
    api_key = data.get("api_key")
    model = data.get("model")

    result = generate_svg_animation(
        svg_content=svg_content,
        preset=preset,
        prompt=prompt,
        duration=duration,
        width=width,
        height=height,
        fps=fps,
        api_key=api_key,
        model=model,
    )
    return _relocate_script_to_user_workspace(result, user["id"])


@app.post("/api/svg/recompile")
def svg_recompile():
    """Recompile edited SVG Layer & Animation Inspector parameters without re-calling an AI model."""
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    data = _get_json_body()
    svg_content = str(data.get("svg_content", "")).strip()
    choreography_plan = data.get("choreography_plan")
    if not svg_content or not isinstance(choreography_plan, dict):
        response.status = 400
        return {"success": False, "error": "Both svg_content and choreography_plan are required."}

    duration = float(data.get("duration", 5.0))
    width = int(data.get("width", 1920))
    height = int(data.get("height", 1080))
    fps = int(data.get("fps", 30))

    result = recompile_svg_animation(
        svg_content=svg_content,
        choreography_plan=choreography_plan,
        duration=duration,
        width=width,
        height=height,
        fps=fps,
    )
    if not result.get("success"):
        response.status = 400
        return result
    return _relocate_script_to_user_workspace(result, user["id"])


# ── Icon Animator (AI-Powered SVG Microstock Factory) ──────────────────────

@app.post("/api/icon-factory/rig")
def icon_factory_rig():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    data = _get_json_body()
    svg_content = str(data.get("svg_content", "")).strip()
    if not svg_content:
        return {"success": False, "error": "SVG content cannot be empty."}
    return rig_svg_document(svg_content)


@app.post("/api/icon-factory/ai-direct")
def icon_factory_ai_direct():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    data = _get_json_body()
    svg_content = str(data.get("svg_content", "")).strip()
    if not svg_content:
        return {"success": False, "error": "SVG content cannot be empty."}

    return ai_direct_icon(
        svg_text=svg_content,
        name_hint=str(data.get("name_hint", "")).strip(),
        user_direction=str(data.get("user_direction", "")).strip(),
        api_key=data.get("api_key"),
        model=data.get("model"),
    )


@app.post("/api/icon-factory/generate-script")
def icon_factory_generate_script():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    data = _get_json_body()
    svg_content = str(data.get("svg_content", "")).strip()
    if not svg_content:
        return {"success": False, "error": "SVG content cannot be empty."}

    result = build_icon_animation_package(
        svg_text=svg_content,
        preset=str(data.get("preset", "stagger_pop")).strip(),
        backdrop=str(data.get("backdrop", "white")).strip(),
        primary_color=str(data.get("primary_color", "#2563eb")).strip(),
        secondary_color=str(data.get("secondary_color", "#ffffff")).strip(),
        duration=float(data.get("duration", 5.0)),
        width=int(data.get("width", 1920)),
        height=int(data.get("height", 1080)),
        fps=int(data.get("fps", 30)),
        name_hint=str(data.get("name_hint", "icon_anim")).strip(),
        model=data.get("model"),
        speed=float(data.get("speed", 1.0)),
    )
    return _relocate_script_to_user_workspace(result, user["id"])


@app.post("/api/upload-script")
def upload_script():
    """Save browser-uploaded .py script content inside this user's workspace and inspect it."""
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    data = _get_json_body()
    filename = str(data.get("filename", "uploaded_script.py"))
    content = data.get("content")

    if content is None or not isinstance(content, str):
        return {"success": False, "error": "Missing script content."}

    safe_name = re.sub(r"[^a-zA-Z0-9._-]", "_", os.path.basename(filename))
    if not safe_name.endswith(".py"):
        safe_name = f"{safe_name}.py"

    ws_dir = auth_db.get_user_workspace_dir(user["id"])
    target_path = os.path.join(ws_dir, safe_name)
    with open(target_path, "w", encoding="utf-8") as fh:
        fh.write(content)

    return bridge.inspect_script(target_path)


@app.post("/api/inspect")
def inspect_script():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    data = _get_json_body()
    path = str(data.get("script_path", ""))
    if not _is_allowed_script_path(path, user["id"]):
        response.status = 403
        return {"success": False, "error": "Access to script path denied."}
    return bridge.inspect_script(
        path,
        width=data.get("width"),
        height=data.get("height"),
        fps=data.get("fps"),
        duration=data.get("duration"),
    )


@app.post("/api/preview")
def render_preview():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    data = _get_json_body()
    path = str(data.get("script_path", ""))
    if not _is_allowed_script_path(path, user["id"]):
        response.status = 403
        return {"success": False, "error": "Access to script path denied."}
    timestamp = float(data.get("timestamp", 0.0))
    max_width = int(data.get("max_width", 1280))
    return bridge.render_preview_frame(path, timestamp, max_width)


@app.post("/api/preview-video")
def render_preview_video():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    data = _get_json_body()
    path = str(data.get("script_path", ""))
    if not _is_allowed_script_path(path, user["id"]):
        response.status = 403
        return {"success": False, "error": "Access to script path denied."}
    max_width = int(data.get("max_width", 640))
    res = bridge.render_preview_video(path, max_width=max_width)
    if res.get("success") and res.get("video_id"):
        res["video_url"] = f"/api/video/{res['video_id']}.mp4"
    return res


@app.get("/api/video/<filename>")
def serve_preview_video(filename: str):
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    if not _SAFE_PREVIEW_FILE_RE.match(filename or ""):
        response.status = 400
        return "Invalid video filename"
    return static_file(filename, root=PREVIEW_VIDEO_DIR, mimetype="video/mp4")


# ── User-Scoped Rendering Pipeline ────────────────────────────────────────────

@app.post("/api/render/start")
def start_render():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    options = _get_json_body()
    script_path = str(options.get("script_path", ""))
    if not _is_allowed_script_path(script_path, user["id"]):
        response.status = 403
        return {"success": False, "error": "Access to script path denied."}
    return render_manager.submit_render(user["id"], options)


@app.post("/api/render/cancel")
def cancel_render():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    data = _get_json_body()
    job_id = data.get("job_id") or request.query.get("job_id")
    return render_manager.cancel_job(user["id"], job_id)


@app.post("/api/render/reset")
def reset_render():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    data = _get_json_body()
    job_id = data.get("job_id")
    render_manager.cancel_job(user["id"], job_id)
    return {"success": True, "message": "Render job state reset."}


@app.get("/api/rendered-video")
def serve_rendered_video():
    """Legacy rendered-video endpoint locked strictly to the signed-in user's directory."""
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    path = request.query.get("path", "")
    if not path or not auth_db.is_path_in_user_dir(path, user["id"]) or not os.path.isfile(path):
        response.status = 404
        return "File not found"
    dirname = os.path.dirname(os.path.realpath(path))
    filename = os.path.basename(path)
    download = request.query.get("download", "0") == "1"
    resp = static_file(filename, root=dirname, download=filename if download else False)
    resp.set_header("Cache-Control", "private, no-store, no-cache, must-revalidate, max-age=0")
    resp.set_header("Pragma", "no-cache")
    resp.set_header("Expires", "0")
    return resp


@app.get("/api/render/status")
def get_render_status():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    job_id = request.query.get("job_id") or None
    st = render_manager.get_status(user["id"], job_id)
    if job_id and st.get("status") == "not_found":
        response.status = 404
    return st


@app.post("/api/open-folder")
def open_folder():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    if os.environ.get("RENDERPY_ALLOW_OPEN_FOLDER", "0") != "1":
        response.status = 403
        return {"success": False, "error": "Opening local folders is disabled in server mode."}
    data = _get_json_body()
    target = str(data.get("path", ""))
    if target and auth_db.is_path_in_user_dir(target, user["id"]) and os.path.exists(target):
        try:
            if os.path.isdir(target):
                os.startfile(target)  # type: ignore[attr-defined]
            else:
                os.startfile(os.path.dirname(target))  # type: ignore[attr-defined]
            return {"success": True}
        except Exception as e:
            return {"success": False, "error": str(e)}
    return {"success": False, "error": "Path does not exist"}


# ── Per-User Video History ("My Videos") Endpoints ────────────────────────────

@app.get("/api/videos")
def list_videos():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    q = str(request.query.get("q", ""))
    mode = str(request.query.get("mode", ""))
    try:
        limit = int(request.query.get("limit", "50"))
    except ValueError:
        limit = 50
    try:
        offset = int(request.query.get("offset", "0"))
    except ValueError:
        offset = 0

    data = auth_db.list_user_videos(user["id"], q=q, mode=mode, limit=limit, offset=offset)
    return {"success": True, **data}


@app.get("/api/videos/<video_id>")
def get_video_detail(video_id: str):
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    video = auth_db.get_user_video(user["id"], video_id)
    if not video:
        response.status = 404
        return {"success": False, "error": "Video not found."}
    return {"success": True, "video": video}


@app.get("/api/videos/<video_id>/stream")
def stream_video(video_id: str):
    user = _get_current_user()
    if not user:
        return _auth_required_response()

    video = auth_db.get_user_video(user["id"], video_id)
    if not video:
        response.status = 404
        response.content_type = "application/json"
        return {"success": False, "error": "Video not found."}

    abs_path = auth_db.resolve_safe_user_path(video["rel_path"], user["id"])
    if not abs_path or not os.path.isfile(abs_path):
        response.status = 404
        response.content_type = "application/json"
        return {"success": False, "error": "Rendered file not found on disk."}

    dirname = os.path.dirname(abs_path)
    filename = os.path.basename(abs_path)
    download = request.query.get("download", "0") == "1"
    download_name = _safe_download_filename(video) if download else False
    resp = static_file(
        filename,
        root=dirname,
        mimetype=_mime_for_video_format(video.get("format", "mp4")),
        download=download_name,
    )
    resp.set_header("Cache-Control", "private, no-store, no-cache, must-revalidate, max-age=0")
    resp.set_header("Pragma", "no-cache")
    resp.set_header("Expires", "0")
    return resp


@app.patch("/api/videos/<video_id>")
def rename_video(video_id: str):
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    data = _get_json_body()
    title = str(data.get("title") or "")
    try:
        updated = auth_db.rename_user_video(user["id"], video_id, title)
    except AuthValidationError as exc:
        response.status = 400
        return {"success": False, "error": str(exc)}
    if not updated:
        response.status = 404
        return {"success": False, "error": "Video not found."}
    return {"success": True, "video": updated}


@app.delete("/api/videos/<video_id>")
def delete_video(video_id: str):
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    deleted = auth_db.delete_user_video(user["id"], video_id)
    if not deleted:
        response.status = 404
        return {"success": False, "error": "Video not found."}

    abs_path = auth_db.resolve_safe_user_path(deleted["rel_path"], user["id"])
    if abs_path and os.path.isfile(abs_path):
        try:
            os.remove(abs_path)
        except Exception:
            pass
    return {"success": True, "deleted": deleted}


# ── Static Frontend Serving (Production / Direct Port 5000) ───────────────────

@app.get("/")
def serve_index():
    if os.path.isfile(os.path.join(FRONTEND_DIST, "index.html")):
        resp = static_file("index.html", root=FRONTEND_DIST)
        resp.set_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        resp.set_header("Pragma", "no-cache")
        resp.set_header("Expires", "0")
        return resp
    return "RenderPy API Server Running. Frontend dist not built."


@app.get("/<filepath:path>")
def serve_static(filepath: str):
    if filepath == "api" or filepath.startswith("api/"):
        response.status = 404
        response.content_type = "application/json"
        return {"success": False, "error": "API endpoint not found."}
    if os.path.isdir(FRONTEND_DIST):
        resp = static_file(filepath, root=FRONTEND_DIST)
        if filepath == "index.html":
            resp.set_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        return resp
    response.status = 404
    return "Not found"


def start_server(host: str = "127.0.0.1", port: int = 5000) -> None:
    app.run(server=ThreadedWSGIRefServer(host=host, port=port))


if __name__ == "__main__":
    print("[RenderPy Server] Multi-threaded API listening on http://127.0.0.1:5000")
    start_server()
