"""
desktop/server.py
=================
Multi-threaded HTTP API backend for RenderPy Studio.
Enables running in standard browsers (Brave/Chrome/Edge) AND on cloud servers (Hostinger VPS),
with SQLite cookie-based user authentication and per-user video history isolation.
"""
from __future__ import annotations

import csv
import io
import json
import os
import re
import shutil
import sys
import tempfile
import threading
import time
import uuid
import zipfile
from socketserver import ThreadingMixIn
from typing import Any, Dict, Optional, Tuple
from wsgiref.simple_server import WSGIRequestHandler, WSGIServer, make_server

# Ensure project root is in sys.path
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from bottle import Bottle, ServerAdapter, request, response, static_file
from desktop.agent_assistant import run_agent_turn
from desktop.ai_generator import (
    AVAILABLE_MODELS,
    DEFAULT_MODELS,
    KNOWN_MODEL_FREE_RPD,
    _get_api_key,
    _get_api_keys,
    _parse_api_keys,
    generate_animation_script,
    probe_api_key_limits,
    set_api_key_usage_recorder,
    strict_model_scope,
    validate_script_ast,
)
from desktop.auth_db import (
    MIN_USER_API_KEYS,
    AuthConflictError,
    AuthDB,
    AuthValidationError,
    get_auth_db,
    mask_api_key,
)
from desktop.bridge import RenderPyBridge
from desktop.icon_factory import ai_direct_icon, build_icon_animation_package, rig_svg_document
from desktop.render_manager import UserRenderManager
from desktop.svg_animator import generate_svg_animation, parse_svg_document, recompile_svg_animation
from desktop.ae_exporter import build_after_effects_aep, build_after_effects_jsx, detect_after_effects

app = Bottle()
bridge = RenderPyBridge()
auth_db: AuthDB = get_auth_db()
render_manager: UserRenderManager = UserRenderManager(auth_db, bridge)
set_api_key_usage_recorder(
    lambda api_key, model_id, http_status, error_msg, known_rpd: auth_db.record_api_key_event(
        api_key,
        model_id,
        http_status,
        error_msg=error_msg,
        known_daily_limit=known_rpd,
    )
)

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


def _get_json_body(max_bytes: Optional[int] = None) -> dict:
    """Safely extract JSON body from request without throwing Bottle 400 HTML."""
    if max_bytes is not None:
        clen = request.content_length
        if clen and clen > max_bytes:
            raise ValueError("Request payload exceeds allowed limit.")
    try:
        if max_bytes is None and request.json and isinstance(request.json, dict):
            return request.json
    except Exception:
        pass
    try:
        raw = request.body.read(max_bytes + 1) if max_bytes is not None else request.body.read()
        if max_bytes is not None and len(raw) > max_bytes:
            raise ValueError("Request payload exceeds allowed limit.")
        if raw:
            parsed = json.loads(raw.decode("utf-8", errors="ignore"))
            if isinstance(parsed, dict):
                return parsed
    except ValueError:
        raise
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


_ALLOWED_AUDIO_EXTS = (".mp3", ".wav", ".aac", ".m4a", ".ogg", ".flac")
_MAX_AUDIO_UPLOAD_BYTES = 25 * 1024 * 1024
_MAX_SCRIPT_EDITOR_BYTES = 256 * 1024


def _is_allowed_script_path(path: str, user_id: str) -> bool:
    if not path:
        return False
    candidate = os.path.realpath(path)
    if not candidate.lower().endswith(".py") or not os.path.isfile(candidate):
        return False
    user_ws = os.path.realpath(auth_db.get_user_workspace_dir(user_id))
    for allowed_root in (EXAMPLES_DIR, user_ws):
        try:
            if candidate != allowed_root and os.path.commonpath([allowed_root, candidate]) == allowed_root:
                return True
        except ValueError:
            continue
    return False


def _is_allowed_audio_path(path: str, user_id: str) -> bool:
    if not path:
        return False
    candidate = os.path.realpath(path)
    if not candidate.lower().endswith(_ALLOWED_AUDIO_EXTS) or not os.path.isfile(candidate):
        return False
    user_ws = os.path.realpath(auth_db.get_user_workspace_dir(user_id))
    try:
        if candidate != user_ws and os.path.commonpath([user_ws, candidate]) == user_ws:
            return os.path.getsize(candidate) <= _MAX_AUDIO_UPLOAD_BYTES
    except (ValueError, OSError):
        return False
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
        "gif": "image/gif",
        "png_zip": "application/zip",
    }.get((fmt or "").lower(), "application/octet-stream")


def _csv_safe_cell(val: Any) -> str:
    """Neutralize spreadsheet formula-injection triggers on string cells."""
    text = str(val or "").replace("\r", " ").replace("\n", " ").strip()
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        return f"'{text}"
    return text


_FAVICON_SVG = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">'
    '<stop offset="0%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#6366f1"/>'
    '</linearGradient></defs>'
    '<rect width="64" height="64" rx="16" fill="#090d16"/>'
    '<rect x="6" y="6" width="52" height="52" rx="12" fill="url(#g)" opacity="0.22"/>'
    '<path d="M24 20l22 12-22 12z" fill="#38bdf8"/>'
    '</svg>'
)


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


def _resolve_user_gemini_api_key(user_id: str, explicit_api_key: Any = None) -> Optional[str]:
    """Resolve user-supplied or per-user stored Gemini API key pool (falling back to .env when empty)."""
    if isinstance(explicit_api_key, str) and explicit_api_key.strip():
        return explicit_api_key.strip()
    user_keys = auth_db.get_raw_user_api_keys(user_id)
    if user_keys:
        return ",".join(user_keys)
    return None


def _build_ai_status_payload(user_id: str, focus_model: Optional[str] = None) -> Dict[str, Any]:
    """Build non-secret Gemini configuration, per-key quota telemetry, and key pool status."""
    key_records = auth_db.get_user_api_key_records(user_id)
    env_keys = _get_api_keys()
    clean_focus = str(focus_model or "").strip() or (DEFAULT_MODELS[0] if DEFAULT_MODELS else "gemini-4-hydrogen")

    if key_records:
        source = "custom"
        active_count = len(key_records)
        first_masked = mask_api_key(key_records[0]["api_key"])
        custom_keys, pool_summary = auth_db.get_keys_usage_details(
            key_records,
            focus_model=clean_focus,
            known_limits=KNOWN_MODEL_FREE_RPD,
        )
        env_usage = []
    elif env_keys:
        source = "server_env"
        active_count = len(env_keys)
        first_masked = mask_api_key(env_keys[0])
        custom_keys = []
        env_records = [
            {"id": f"env_{idx + 1}", "label": f"Server Key {idx + 1}", "api_key": k, "created_at": ""}
            for idx, k in enumerate(env_keys)
        ]
        env_usage, pool_summary = auth_db.get_keys_usage_details(
            env_records,
            focus_model=clean_focus,
            known_limits=KNOWN_MODEL_FREE_RPD,
        )
    else:
        source = "none"
        active_count = 0
        first_masked = ""
        custom_keys = []
        env_usage = []
        _, pool_summary = auth_db.get_keys_usage_details(
            [],
            focus_model=clean_focus,
            known_limits=KNOWN_MODEL_FREE_RPD,
        )

    masked_summary = (
        f"{first_masked} (+{active_count - 1})"
        if first_masked and active_count > 1
        else first_masked
    )
    return {
        "ready": active_count > 0,
        "source": source,
        "active_keys_count": active_count,
        "custom_keys_count": len(custom_keys),
        "server_keys_count": len(env_keys),
        "min_required": MIN_USER_API_KEYS,
        "masked_key": masked_summary,
        "keys": custom_keys,
        "env_keys": env_usage,
        "pool_summary": pool_summary,
        "known_limits": KNOWN_MODEL_FREE_RPD,
        "models": DEFAULT_MODELS,
        "available_models": AVAILABLE_MODELS,
    }


@app.get("/api/ai/status")
def ai_status():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    focus_model = str(request.query.get("model", "")).strip() or None
    return _build_ai_status_payload(user["id"], focus_model=focus_model)


@app.get("/api/ai/keys")
def list_ai_keys():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    focus_model = str(request.query.get("model", "")).strip() or None
    return {"success": True, **_build_ai_status_payload(user["id"], focus_model=focus_model)}


@app.post("/api/ai/keys/check")
def check_ai_keys():
    """Actively probe stored Gemini API keys on selected model(s) and return updated quota limits."""
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    data = _get_json_body()
    focus_model = str(data.get("model") or "").strip() or (DEFAULT_MODELS[0] if DEFAULT_MODELS else "gemini-4-hydrogen")
    raw_models = data.get("models")
    probe_models: list[str] = []
    if isinstance(raw_models, list):
        for m in raw_models[:8]:
            cm = str(m or "").strip()
            if cm and cm not in probe_models:
                probe_models.append(cm)
    if not probe_models:
        probe_models = [focus_model]

    user_keys = auth_db.get_raw_user_api_keys(user["id"])
    raw_keys = user_keys if user_keys else _get_api_keys()
    if not raw_keys:
        response.status = 400
        return {
            "success": False,
            "error": "No Gemini API keys configured to check.",
            **_build_ai_status_payload(user["id"], focus_model=focus_model),
        }

    probe_summary = probe_api_key_limits(raw_keys, models=probe_models)
    return {
        "success": True,
        "probe": probe_summary,
        **_build_ai_status_payload(user["id"], focus_model=focus_model),
    }


@app.post("/api/ai/keys")
def save_ai_keys():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    try:
        data = _get_json_body(max_bytes=64 * 1024)
    except ValueError:
        response.status = 413
        return {"success": False, "error": "API keys payload exceeds 64 KB limit."}

    mode = str(data.get("mode") or "append").strip().lower()
    entries: list[Any] = []
    raw_entries = data.get("keys")
    if isinstance(raw_entries, list):
        entries.extend(raw_entries)
    raw_text = str(data.get("raw_text") or "").strip()
    if raw_text:
        for token in _parse_api_keys(raw_text):
            entries.append({"api_key": token, "label": ""})

    try:
        auth_db.save_user_api_keys(user["id"], entries, mode=mode)
        return {"success": True, **_build_ai_status_payload(user["id"])}
    except AuthValidationError as exc:
        response.status = 400
        return {"success": False, "error": str(exc)}


@app.delete("/api/ai/keys/<key_id>")
def delete_ai_key(key_id: str):
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    try:
        auth_db.delete_user_api_key(user["id"], key_id)
        return {"success": True, **_build_ai_status_payload(user["id"])}
    except AuthValidationError as exc:
        response.status = 400
        return {"success": False, "error": str(exc)}


@app.delete("/api/ai/keys")
def clear_ai_keys():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    deleted = auth_db.clear_user_api_keys(user["id"])
    return {"success": True, "deleted": deleted, **_build_ai_status_payload(user["id"])}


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
    api_key = _resolve_user_gemini_api_key(user["id"], data.get("api_key"))
    model = data.get("model")
    strict_model = bool(data.get("strict_model", False))

    with strict_model_scope(strict_model):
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
    api_key = _resolve_user_gemini_api_key(user["id"], data.get("api_key"))
    model = data.get("model")
    strict_model = bool(data.get("strict_model", False))

    with strict_model_scope(strict_model):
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


@app.get("/api/ae/status")
def ae_status():
    """Check if local Adobe After Effects is available for consent-gated .aep builds."""
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    info = detect_after_effects()
    return {
        "success": True,
        "installed": bool(info.get("installed")),
        "version": info.get("version"),
        "aep_supported": bool(info.get("aep_supported")),
        "disabled": bool(info.get("disabled")),
    }


@app.post("/api/svg/export-ae")
def svg_export_after_effects():
    """Generate a native Adobe After Effects ExtendScript (.jsx) or consent-gated .aep project."""
    user = _get_current_user()
    if not user:
        return _auth_required_response()

    try:
        data = _get_json_body(max_bytes=2 * 1024 * 1024)
    except ValueError:
        response.status = 413
        response.content_type = "application/json"
        return {"success": False, "error": "SVG export payload exceeds 2 MB limit."}

    svg_content = str(data.get("svg_content", "")).strip()
    choreo = data.get("choreography_plan")
    if choreo is not None and not isinstance(choreo, dict):
        choreo = None

    target_format = str(data.get("target_format") or "jsx").strip().lower()
    if target_format not in ("jsx", "aep"):
        response.status = 400
        response.content_type = "application/json"
        return {"success": False, "error": "Unsupported target_format; expected 'jsx' or 'aep'."}

    allow_local_ae_exec = bool(data.get("allow_local_ae_exec", False))
    separate_layers = bool(data.get("separate_layers", True))

    try:
        duration = float(data.get("duration", 5.0))
        width = int(data.get("width", 1920))
        height = int(data.get("height", 1080))
        fps = int(data.get("fps", 30))
    except Exception:
        response.status = 400
        response.content_type = "application/json"
        return {"success": False, "error": "Invalid numeric render specifications."}

    def _send_ae_attachment(raw_bytes: bytes, out_name: str, mime: str) -> bytes:
        response.content_type = mime
        response.set_header("Content-Disposition", f'attachment; filename="{out_name}"')
        response.set_header("Content-Length", str(len(raw_bytes)))
        response.set_header("Cache-Control", "private, no-store, no-cache, must-revalidate, max-age=0")
        return raw_bytes

    project_name = str(data.get("project_name") or "RenderPy_SVG_Motion")
    if target_format == "aep":
        result = build_after_effects_aep(
            svg_content=svg_content,
            choreography_plan=choreo,
            width=width,
            height=height,
            fps=fps,
            duration=duration,
            project_name=project_name,
            allow_local_ae_exec=allow_local_ae_exec,
            separate_layers=separate_layers,
        )
        if not result.get("success"):
            response.status = 504 if result.get("code") == "AE_TIMEOUT" else 400
            response.content_type = "application/json"
            return result
        return _send_ae_attachment(result["aep_bytes"], result["filename"], "application/octet-stream")

    result = build_after_effects_jsx(
        svg_content=svg_content,
        choreography_plan=choreo,
        width=width,
        height=height,
        fps=fps,
        duration=duration,
        project_name=project_name,
        separate_layers=separate_layers,
    )
    if not result.get("success"):
        response.status = 400
        response.content_type = "application/json"
        return result

    return _send_ae_attachment(
        result["jsx_code"].encode("utf-8"),
        result["filename"],
        "application/javascript; charset=utf-8",
    )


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

    strict_model = bool(data.get("strict_model", False))
    with strict_model_scope(strict_model):
        return ai_direct_icon(
            svg_text=svg_content,
            name_hint=str(data.get("name_hint", "")).strip(),
            user_direction=str(data.get("user_direction", "")).strip(),
            api_key=_resolve_user_gemini_api_key(user["id"], data.get("api_key")),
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

    strict_model = bool(data.get("strict_model", False))
    with strict_model_scope(strict_model):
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
            api_key=_resolve_user_gemini_api_key(user["id"], data.get("api_key")),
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


@app.post("/api/upload-audio")
def upload_audio_track():
    """Upload a background audio track into the authenticated user's isolated workspace."""
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"

    clen = request.content_length
    if clen and clen > _MAX_AUDIO_UPLOAD_BYTES + 262144:
        response.status = 413
        return {"success": False, "error": "Audio file exceeds 25 MB limit."}

    upload = request.files.get("audio")
    if upload is None:
        response.status = 400
        return {"success": False, "error": "Missing audio file upload."}

    raw_name = os.path.basename(str(getattr(upload, "raw_filename", None) or getattr(upload, "filename", "track.mp3")))
    ext = os.path.splitext(raw_name)[1].lower()
    if ext not in _ALLOWED_AUDIO_EXTS:
        response.status = 400
        return {"success": False, "error": f"Unsupported audio format ({ext or 'none'}). Use MP3, WAV, AAC, M4A, OGG, or FLAC."}

    safe_stem = re.sub(r"[^a-zA-Z0-9._-]", "_", os.path.splitext(raw_name)[0])[:48] or "audio"
    ws_dir = auth_db.get_user_workspace_dir(user["id"])
    target_path = os.path.join(ws_dir, f"audio_{uuid.uuid4().hex[:10]}_{safe_stem}{ext}")

    total_written = 0
    try:
        with open(target_path, "wb") as out_fh:
            while True:
                chunk = upload.file.read(65536)
                if not chunk:
                    break
                total_written += len(chunk)
                if total_written > _MAX_AUDIO_UPLOAD_BYTES:
                    out_fh.close()
                    os.remove(target_path)
                    response.status = 413
                    return {"success": False, "error": "Audio file exceeds 25 MB limit."}
                out_fh.write(chunk)
    except Exception as exc:
        if os.path.exists(target_path):
            try:
                os.remove(target_path)
            except Exception:
                pass
        response.status = 500
        return {"success": False, "error": f"Failed to save audio file: {exc}"}

    return {
        "success": True,
        "audio_path": target_path,
        "filename": raw_name,
        "size_bytes": total_written,
    }


@app.post("/api/script/read")
def read_script_source():
    """Read editable source code for a permitted demo or user workspace Python script."""
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    data = _get_json_body(max_bytes=16 * 1024)
    path = str(data.get("script_path") or "")
    if not _is_allowed_script_path(path, user["id"]):
        response.status = 403
        return {"success": False, "error": "Access to script path denied."}
    try:
        if os.path.getsize(path) > _MAX_SCRIPT_EDITOR_BYTES:
            response.status = 413
            return {"success": False, "error": "Script is too large to edit in the browser (>256 KB)."}
        with open(path, "r", encoding="utf-8", errors="replace") as fh:
            code = fh.read()
        return {
            "success": True,
            "script_path": path,
            "filename": os.path.basename(path),
            "code": code,
        }
    except Exception as exc:
        response.status = 500
        return {"success": False, "error": str(exc)}


@app.post("/api/script/save")
def save_script_source():
    """Save edited Python script source into the user's isolated workspace and inspect it."""
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    try:
        data = _get_json_body(max_bytes=_MAX_SCRIPT_EDITOR_BYTES + 32 * 1024)
    except ValueError:
        response.status = 413
        return {"success": False, "error": "Script source exceeds 256 KB limit."}

    filename = str(data.get("filename") or "edited_script.py")
    content = data.get("content")
    if not isinstance(content, str) or not content.strip():
        response.status = 400
        return {"success": False, "error": "Script content cannot be empty."}

    ast_err = validate_script_ast(content)
    if ast_err:
        response.status = 400
        return {"success": False, "error": f"Security/validation check failed: {ast_err}"}

    safe_name = re.sub(r"[^a-zA-Z0-9._-]", "_", os.path.basename(filename))
    if not safe_name.endswith(".py"):
        safe_name = f"{safe_name}.py"
    if len(safe_name) > 80:
        safe_name = f"{safe_name[:76]}.py"

    ws_dir = auth_db.get_user_workspace_dir(user["id"])
    # Preserve writable workspace filename while avoiding shared examples collision
    slug = re.sub(r"^edited_[a-f0-9]{8}_", "", safe_name)
    target_path = os.path.join(ws_dir, f"edited_{uuid.uuid4().hex[:8]}_{slug}")
    with open(target_path, "w", encoding="utf-8") as fh:
        fh.write(content)

    return bridge.inspect_script(
        target_path,
        width=data.get("width"),
        height=data.get("height"),
        fps=data.get("fps"),
        duration=data.get("duration"),
    )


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
    audio_path = options.get("audio_path")
    if isinstance(audio_path, str) and audio_path.strip():
        if not _is_allowed_audio_path(audio_path.strip(), user["id"]):
            response.status = 403
            return {"success": False, "error": "Access to audio file denied."}
        options["audio_path"] = os.path.realpath(audio_path.strip())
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


def _remove_user_video_file(user_id: str, deleted_row: Dict[str, Any]) -> None:
    abs_path = auth_db.resolve_safe_user_path(deleted_row["rel_path"], user_id)
    if abs_path and os.path.isfile(abs_path):
        try:
            os.remove(abs_path)
        except Exception:
            pass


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

    _remove_user_video_file(user["id"], deleted)
    return {"success": True, "deleted": deleted}


_MAX_BULK_DELETE_VIDEOS = 100


@app.post("/api/videos/bulk-delete")
def bulk_delete_videos():
    """Atomically delete multiple user-owned videos and their disk files."""
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"

    try:
        data = _get_json_body(max_bytes=64 * 1024)
    except ValueError:
        response.status = 413
        return {"success": False, "error": "Bulk delete payload too large."}

    raw_ids = data.get("video_ids")
    if not isinstance(raw_ids, list) or not raw_ids:
        response.status = 400
        return {"success": False, "error": "video_ids must be a non-empty list."}
    if len(raw_ids) > _MAX_BULK_DELETE_VIDEOS:
        response.status = 400
        return {
            "success": False,
            "error": f"Cannot delete more than {_MAX_BULK_DELETE_VIDEOS} videos at once.",
        }

    deleted_ids = []
    seen = set()
    for raw_vid in raw_ids:
        vid = str(raw_vid or "").strip()
        if not vid or vid in seen:
            continue
        seen.add(vid)
        deleted = auth_db.delete_user_video(user["id"], vid)
        if deleted:
            _remove_user_video_file(user["id"], deleted)
            deleted_ids.append(vid)

    return {
        "success": True,
        "deleted_ids": deleted_ids,
        "deleted_count": len(deleted_ids),
    }


_MAX_BUNDLE_VIDEOS = 25
_MAX_BUNDLE_BYTES = 250 * 1024 * 1024


@app.post("/api/videos/bundle")
def bundle_videos_stock_zip():
    """Package user-owned rendered assets + Shutterstock/Adobe Stock metadata CSVs into a ZIP."""
    user = _get_current_user()
    if not user:
        return _auth_required_response()

    try:
        data = _get_json_body(max_bytes=256 * 1024)
    except ValueError:
        response.status = 413
        response.content_type = "application/json"
        return {"success": False, "error": "Bundle request payload too large."}

    raw_ids = data.get("video_ids")
    if not isinstance(raw_ids, list) or not raw_ids:
        response.status = 400
        response.content_type = "application/json"
        return {"success": False, "error": "video_ids must be a non-empty list."}
    if len(raw_ids) > _MAX_BUNDLE_VIDEOS:
        response.status = 400
        response.content_type = "application/json"
        return {"success": False, "error": f"Cannot bundle more than {_MAX_BUNDLE_VIDEOS} videos at once."}

    meta_by_id: Dict[str, Dict[str, Any]] = {}
    if isinstance(data.get("metadata"), list):
        for entry in data["metadata"]:
            if isinstance(entry, dict) and entry.get("video_id"):
                meta_by_id[str(entry["video_id"])] = entry

    entries = []
    total_raw_bytes = 0
    seen_ids = set()
    for raw_vid in raw_ids:
        vid = str(raw_vid or "").strip()
        if not vid or vid in seen_ids:
            continue
        seen_ids.add(vid)

        video = auth_db.get_user_video(user["id"], vid)
        if not video:
            response.status = 404
            response.content_type = "application/json"
            return {"success": False, "error": f"Video not found: {vid}"}

        abs_path = auth_db.resolve_safe_user_path(video["rel_path"], user["id"])
        if not abs_path or not os.path.isfile(abs_path):
            response.status = 404
            response.content_type = "application/json"
            return {"success": False, "error": f"Video file missing on disk: {vid}"}

        size_b = os.path.getsize(abs_path)
        total_raw_bytes += size_b
        if total_raw_bytes > _MAX_BUNDLE_BYTES:
            response.status = 413
            response.content_type = "application/json"
            return {"success": False, "error": "Bundle total size exceeds 250 MB limit."}

        meta = meta_by_id.get(vid, {})
        fmt = (video.get("format") or "mp4").lower()
        ext = ".zip" if fmt == "png_zip" else f".{fmt}"
        base_stem = re.sub(r"[^a-zA-Z0-9._-]+", "_", str(video.get("title") or vid)).strip("._-") or vid
        arc_name = f"{len(entries) + 1:02d}_{base_stem[:60]}{ext}"
        entries.append((abs_path, arc_name, video, meta))

    if not entries:
        response.status = 400
        response.content_type = "application/json"
        return {"success": False, "error": "No valid video IDs provided."}

    shutterstock_buf = io.StringIO()
    ss_writer = csv.writer(shutterstock_buf)
    ss_writer.writerow(["Filename", "Description", "Keywords", "Categories", "Editorial"])

    adobe_buf = io.StringIO()
    ab_writer = csv.writer(adobe_buf)
    ab_writer.writerow(["Filename", "Title", "Keywords", "Category"])

    summary_lines = ["RenderPy Studio — Commercial Microstock Metadata Manifest", "=" * 58, ""]

    zip_buf = io.BytesIO()
    with zipfile.ZipFile(zip_buf, "w") as zf:
        for abs_path, arc_name, video, meta in entries:
            zf.write(abs_path, arcname=arc_name, compress_type=zipfile.ZIP_STORED)
            title = _csv_safe_cell(meta.get("title") or video.get("title") or arc_name)
            keywords = _csv_safe_cell(meta.get("keywords") or "motion graphics, icon animation, vector loop, 4k, seamless")
            category = _csv_safe_cell(meta.get("category") or "Technology")
            ss_writer.writerow([_csv_safe_cell(arc_name), title, keywords, category, "no"])
            ab_writer.writerow([_csv_safe_cell(arc_name), title, keywords, category])
            summary_lines.extend([
                f"File: {arc_name}",
                f"Title / Description: {title}",
                f"Category: {category}",
                f"Keywords: {keywords}",
                "",
            ])

        zf.writestr("shutterstock_metadata.csv", shutterstock_buf.getvalue(), compress_type=zipfile.ZIP_DEFLATED)
        zf.writestr("adobe_stock_metadata.csv", adobe_buf.getvalue(), compress_type=zipfile.ZIP_DEFLATED)
        zf.writestr("metadata_summary.txt", "\n".join(summary_lines), compress_type=zipfile.ZIP_DEFLATED)

    raw_pack = str(data.get("pack_name") or "renderpy_stock_pack")
    safe_pack = re.sub(r"[^a-zA-Z0-9._-]+", "_", raw_pack).strip("._-") or "renderpy_stock_pack"
    payload = zip_buf.getvalue()
    response.content_type = "application/zip"
    response.set_header("Content-Disposition", f'attachment; filename="{safe_pack}.zip"')
    response.set_header("Content-Length", str(len(payload)))
    response.set_header("Cache-Control", "private, no-store, no-cache, must-revalidate, max-age=0")
    return payload


# ── AI Agent Copilot Endpoints ───────────────────────────────────────────────

_MAX_AGENT_CHAT_BYTES = 256 * 1024


@app.post("/api/agent/chat")
def agent_chat():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    try:
        data = _get_json_body(max_bytes=_MAX_AGENT_CHAT_BYTES)
    except ValueError:
        response.status = 413
        return {"success": False, "error": "Request payload too large (max 256 KB)."}

    message = str(data.get("message") or "")
    thread_id = str(data.get("thread_id") or "").strip() or f"thr_{uuid.uuid4().hex[:16]}"
    raw_ctx = data.get("context") if isinstance(data.get("context"), dict) else {}
    # Strip oversized/binary client keys if caller passed any
    sanitized_ctx = {
        k: v
        for k, v in raw_ctx.items()
        if k not in ("stage_bundle", "svg_content", "sprites", "data_url", "thumb_b64", "png_b64")
    }
    if data.get("model") and not sanitized_ctx.get("preferred_model"):
        sanitized_ctx["preferred_model"] = str(data.get("model")).strip()

    try:
        strict_model = bool(data.get("strict_model") or sanitized_ctx.get("strict_model", False))
        with strict_model_scope(strict_model):
            res = run_agent_turn(
                auth_db=auth_db,
                bridge=bridge,
                user_id=user["id"],
                thread_id=thread_id,
                message=message,
                context=sanitized_ctx,
                is_allowed_script_fn=_is_allowed_script_path,
                api_key=_resolve_user_gemini_api_key(user["id"], data.get("api_key")),
            )
        if not res.get("success") and response.status_code == 200:
            response.status = 400
        return res
    except AuthValidationError as exc:
        response.status = 400
        return {"success": False, "error": str(exc)}


@app.get("/api/agent/threads")
def agent_list_threads():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    return {"success": True, "threads": auth_db.list_agent_threads(user["id"])}


@app.get("/api/agent/messages")
def agent_list_messages():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    thread_id = str(request.query.get("thread_id") or "").strip()
    if not thread_id:
        return {"success": True, "messages": []}
    return {"success": True, "messages": auth_db.list_agent_messages(user["id"], thread_id)}


@app.delete("/api/agent/threads/<thread_id>")
def agent_delete_thread(thread_id: str):
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    removed = auth_db.delete_agent_thread(user["id"], thread_id)
    return {"success": True, "deleted_count": removed}


# ── Per-User Studio Workspace & Saved Icon History Endpoints ─────────────────

_MAX_WORKSPACE_BYTES = 2 * 1024 * 1024


@app.get("/api/workspace/state")
def get_workspace_state():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    return {"success": True, "state": auth_db.get_workspace_state(user["id"])}


@app.put("/api/workspace/state")
def save_workspace_state():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    try:
        data = _get_json_body(max_bytes=_MAX_WORKSPACE_BYTES)
    except ValueError:
        response.status = 413
        return {"success": False, "error": "Workspace state payload too large (max 2 MB)."}

    if not isinstance(data, dict):
        response.status = 400
        return {"success": False, "error": "Workspace state must be a JSON object."}

    # Defensively strip oversized client render buffers if accidentally sent
    if isinstance(data.get("unified_studio"), dict):
        data["unified_studio"] = {
            k: v
            for k, v in data["unified_studio"].items()
            if k not in ("stage_bundle", "svgStageBundle", "sprites", "previewUrl")
        }

    try:
        saved = auth_db.save_workspace_state(user["id"], data)
        return {"success": True, "state": saved}
    except AuthValidationError as exc:
        response.status = 400
        return {"success": False, "error": str(exc)}


@app.get("/api/icons/history")
def list_icon_history():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    return {"success": True, "icons": auth_db.list_user_icons(user["id"])}


@app.post("/api/icons/history")
def upsert_icon_history():
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    try:
        data = _get_json_body(max_bytes=256 * 1024)
    except ValueError:
        response.status = 413
        return {"success": False, "error": "Icon payload too large (max 256 KB)."}

    try:
        saved = auth_db.upsert_user_icon(user["id"], data)
        return {"success": True, "icon": saved}
    except AuthValidationError as exc:
        response.status = 400
        return {"success": False, "error": str(exc)}


@app.delete("/api/icons/history/<icon_id>")
def delete_icon_history(icon_id: str):
    user = _get_current_user()
    if not user:
        return _auth_required_response()
    response.content_type = "application/json"
    deleted = auth_db.delete_user_icon(user["id"], icon_id)
    return {"success": True, "deleted": deleted > 0}


# ── Static Frontend Serving (Production / Direct Port 5000) ───────────────────

@app.get("/favicon.svg")
@app.get("/favicon.ico")
def serve_favicon():
    response.content_type = "image/svg+xml"
    response.set_header("Cache-Control", "public, max-age=86400")
    return _FAVICON_SVG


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
