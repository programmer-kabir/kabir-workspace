"""
desktop/server.py
=================
Multi-threaded HTTP API backend for RenderPy Studio.
Enables running in standard browsers (Brave/Chrome/Edge) AND on cloud servers (Hostinger VPS).
"""
from __future__ import annotations

import json
import os
import re
import sys
import tempfile
from socketserver import ThreadingMixIn
from wsgiref.simple_server import WSGIRequestHandler, WSGIServer, make_server

# Ensure project root is in sys.path
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from bottle import Bottle, ServerAdapter, request, response, static_file
from desktop.bridge import RenderPyBridge
from desktop.ai_generator import generate_animation_script, _get_api_key, DEFAULT_MODELS, AVAILABLE_MODELS
from desktop.svg_animator import parse_svg_document, generate_svg_animation
from desktop.icon_factory import (
    rig_svg_document,
    ai_direct_icon,
    build_icon_animation_package,
)

app = Bottle()
bridge = RenderPyBridge()
UPLOAD_DIR = os.path.join(tempfile.gettempdir(), "renderpy_studio_uploads")
PREVIEW_VIDEO_DIR = os.path.join(tempfile.gettempdir(), "renderpy_video_previews")
FRONTEND_DIST = os.path.join(PROJECT_ROOT, "frontend", "dist")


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

@app.hook("after_request")
def enable_cors() -> None:
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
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


# ── API Endpoints ─────────────────────────────────────────────────────────────

@app.get("/api/system-info")
def get_system_info():
    response.content_type = "application/json"
    return bridge.get_system_info()


@app.get("/api/sample-scripts")
def get_sample_scripts():
    response.content_type = "application/json"
    examples_dir = os.path.join(PROJECT_ROOT, "examples")
    samples = []
    if os.path.isdir(examples_dir):
        for f in sorted(os.listdir(examples_dir)):
            if f.endswith(".py"):
                full_path = os.path.join(examples_dir, f)
                samples.append({
                    "filename": f,
                    "path": full_path,
                })
    return {"samples": samples}


@app.get("/api/ai/status")
def ai_status():
    response.content_type = "application/json"
    key = _get_api_key()
    return {
        "ready": bool(key),
        "models": DEFAULT_MODELS,
        "available_models": AVAILABLE_MODELS,
        "masked_key": f"{key[:6]}...{key[-4:]}" if len(key) > 10 else ("Configured" if key else "")
    }


@app.post("/api/ai/generate")
def ai_generate():
    """Generate a PyCairo animation script from a user prompt using Gemini."""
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
    return result


@app.post("/api/svg/parse")
def svg_parse():
    """Parse SVG content and return geometry, viewBox, palette, and element count."""
    response.content_type = "application/json"
    data = _get_json_body()
    svg_content = str(data.get("svg_content", "")).strip()
    if not svg_content:
        return {"success": False, "error": "SVG content cannot be empty."}

    parsed = parse_svg_document(svg_content)
    if not parsed.get("success"):
        return parsed

    # Return summary suitable for frontend UI without sending massive path calls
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
    return result


# ── Icon Animator (AI-Powered SVG Microstock Factory) ──────────────────────

@app.post("/api/icon-factory/rig")
def icon_factory_rig():
    """Auto-rig SVG document into primary base vs cutout/accent layers."""
    response.content_type = "application/json"
    data = _get_json_body()
    svg_content = str(data.get("svg_content", "")).strip()
    if not svg_content:
        return {"success": False, "error": "SVG content cannot be empty."}

    return rig_svg_document(svg_content)


@app.post("/api/icon-factory/ai-direct")
def icon_factory_ai_direct():
    """Gemini AI motion director: commercial title, 48 keywords, preset & colors."""
    response.content_type = "application/json"
    data = _get_json_body()
    svg_content = str(data.get("svg_content", "")).strip()
    if not svg_content:
        return {"success": False, "error": "SVG content cannot be empty."}

    name_hint = str(data.get("name_hint", "")).strip()
    user_direction = str(data.get("user_direction", "")).strip()
    api_key = data.get("api_key")
    model = data.get("model")

    return ai_direct_icon(
        svg_text=svg_content,
        name_hint=name_hint,
        user_direction=user_direction,
        api_key=api_key,
        model=model,
    )


@app.post("/api/icon-factory/generate-script")
def icon_factory_generate_script():
    """Compile PyCairo animation script with custom backdrop & preset, then inspect."""
    response.content_type = "application/json"
    data = _get_json_body()
    svg_content = str(data.get("svg_content", "")).strip()
    if not svg_content:
        return {"success": False, "error": "SVG content cannot be empty."}

    preset = str(data.get("preset", "stagger_pop")).strip()
    backdrop = str(data.get("backdrop", "white")).strip()
    primary_color = str(data.get("primary_color", "#2563eb")).strip()
    secondary_color = str(data.get("secondary_color", "#ffffff")).strip()
    duration = float(data.get("duration", 5.0))
    width = int(data.get("width", 1920))
    height = int(data.get("height", 1080))
    fps = int(data.get("fps", 30))
    name_hint = str(data.get("name_hint", "icon_anim")).strip()
    model = data.get("model")
    speed = float(data.get("speed", 1.0))

    return build_icon_animation_package(
        svg_text=svg_content,
        preset=preset,
        backdrop=backdrop,
        primary_color=primary_color,
        secondary_color=secondary_color,
        duration=duration,
        width=width,
        height=height,
        fps=fps,
        name_hint=name_hint,
        model=model,
        speed=speed,
    )


@app.post("/api/upload-script")
def upload_script():
    """Save browser-uploaded .py script content and inspect it."""
    response.content_type = "application/json"
    data = _get_json_body()
    filename = str(data.get("filename", "uploaded_script.py"))
    content = data.get("content")

    if content is None or not isinstance(content, str):
        return {"success": False, "error": "Missing script content."}

    safe_name = re.sub(r"[^a-zA-Z0-9._-]", "_", os.path.basename(filename))
    if not safe_name.endswith(".py"):
        safe_name = f"{safe_name}.py"

    os.makedirs(UPLOAD_DIR, exist_ok=True)
    target_path = os.path.join(UPLOAD_DIR, safe_name)
    with open(target_path, "w", encoding="utf-8") as fh:
        fh.write(content)

    return bridge.inspect_script(target_path)


@app.post("/api/inspect")
def inspect_script():
    response.content_type = "application/json"
    data = _get_json_body()
    path = data.get("script_path", "")
    return bridge.inspect_script(
        path,
        width=data.get("width"),
        height=data.get("height"),
        fps=data.get("fps"),
        duration=data.get("duration"),
    )


@app.post("/api/preview")
def render_preview():
    response.content_type = "application/json"
    data = _get_json_body()
    path = data.get("script_path", "")
    timestamp = float(data.get("timestamp", 0.0))
    max_width = int(data.get("max_width", 1280))
    return bridge.render_preview_frame(path, timestamp, max_width)


@app.post("/api/preview-video")
def render_preview_video():
    response.content_type = "application/json"
    data = _get_json_body()
    path = data.get("script_path", "")
    max_width = int(data.get("max_width", 640))
    res = bridge.render_preview_video(path, max_width=max_width)
    if res.get("success") and res.get("video_id"):
        res["video_url"] = f"/api/video/{res['video_id']}.mp4"
    return res


@app.get("/api/video/<filename>")
def serve_preview_video(filename: str):
    if not filename.endswith(".mp4") or "/" in filename or "\\" in filename:
        response.status = 400
        return "Invalid video filename"
    return static_file(filename, root=PREVIEW_VIDEO_DIR, mimetype="video/mp4")


@app.post("/api/render/start")
def start_render():
    response.content_type = "application/json"
    options = _get_json_body()
    return bridge.start_render(options)


@app.post("/api/render/cancel")
def cancel_render():
    response.content_type = "application/json"
    return bridge.cancel_render()


@app.post("/api/render/reset")
def reset_render():
    response.content_type = "application/json"
    bridge.cancel_render()
    return {"success": True, "message": "Render job state reset."}


@app.get("/api/rendered-video")
def serve_rendered_video():
    path = request.query.get("path", "")
    if not path or not os.path.isfile(path):
        response.status = 404
        return "File not found"
    dirname = os.path.dirname(os.path.abspath(path))
    filename = os.path.basename(path)
    download = request.query.get("download", "0") == "1"
    return static_file(filename, root=dirname, download=filename if download else False)


@app.get("/api/render/status")
def get_render_status():
    response.content_type = "application/json"
    return bridge.get_render_status()


@app.post("/api/open-folder")
def open_folder():
    response.content_type = "application/json"
    data = request.json or {}
    target = data.get("path", "")
    if target and os.path.exists(target):
        try:
            if os.path.isdir(target):
                os.startfile(target)
            else:
                os.startfile(os.path.dirname(target))
            return {"success": True}
        except Exception as e:
            return {"success": False, "error": str(e)}
    return {"success": False, "error": "Path does not exist"}


# ── Static Frontend Serving (Production / Direct Port 5000) ───────────────────

@app.get("/")
def serve_index():
    if os.path.isfile(os.path.join(FRONTEND_DIST, "index.html")):
        return static_file("index.html", root=FRONTEND_DIST)
    return "RenderPy API Server Running. Frontend dist not built."


@app.get("/<filepath:path>")
def serve_static(filepath: str):
    if os.path.isdir(FRONTEND_DIST):
        return static_file(filepath, root=FRONTEND_DIST)
    response.status = 404
    return "Not found"


def start_server(host: str = "127.0.0.1", port: int = 5000) -> None:
    app.run(server=ThreadedWSGIRefServer(host=host, port=port))


if __name__ == "__main__":
    print("[RenderPy Server] Multi-threaded API listening on http://127.0.0.1:5000")
    start_server()
