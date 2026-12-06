"""
desktop/ai_generator.py
=======================
AI Vector Animation Script Generator using Google Gemini API.
Translates text prompts into production-ready PyCairo RenderPy animation scripts.
"""
from __future__ import annotations

import ast
import base64
import cairo
import json
import os
import re
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from desktop.bridge import RenderPyBridge

_KEY_ROTATION_LOCK = threading.Lock()
_KEY_ROTATION_IDX = 0


def _parse_api_keys(raw: str) -> List[str]:
    """Split comma/whitespace/newline separated API keys while preserving unique order."""
    out: List[str] = []
    seen = set()
    for token in re.split(r"[\s,;]+", raw or ""):
        k = token.strip().strip('"').strip("'")
        if k and k not in seen:
            seen.add(k)
            out.append(k)
    return out


def _get_api_keys() -> List[str]:
    """Retrieve all configured Gemini API keys from environment and .env file."""
    found: List[str] = []
    seen = set()

    def _add(raw_val: str) -> None:
        for k in _parse_api_keys(raw_val):
            if k not in seen:
                seen.add(k)
                found.append(k)

    _add(os.environ.get("GEMINI_API_KEYS", ""))
    _add(os.environ.get("GEMINI_API_KEY", ""))

    env_path = os.path.join(PROJECT_ROOT, ".env")
    if os.path.isfile(env_path):
        try:
            with open(env_path, "r", encoding="utf-8") as fh:
                for line in fh:
                    line = line.strip()
                    if line.startswith("GEMINI_API_KEYS="):
                        _add(line.split("=", 1)[1])
                    elif line.startswith("GEMINI_API_KEY="):
                        _add(line.split("=", 1)[1])
        except Exception:
            pass
    return found


def _get_api_key() -> str:
    """Retrieve primary Gemini API key from environment or .env file."""
    keys = _get_api_keys()
    return keys[0] if keys else ""


def _resolve_rotated_keys(api_key: str) -> List[str]:
    """Build rotated key order from explicit api_key (or comma list) plus configured pool."""
    global _KEY_ROTATION_IDX
    explicit_keys = _parse_api_keys(api_key)
    pool = _get_api_keys()
    if len(explicit_keys) == 1 and pool and explicit_keys[0] in pool:
        keys = pool
    elif explicit_keys:
        keys = explicit_keys
    else:
        keys = pool

    if len(keys) <= 1:
        return keys

    with _KEY_ROTATION_LOCK:
        start = _KEY_ROTATION_IDX % len(keys)
        _KEY_ROTATION_IDX = (_KEY_ROTATION_IDX + 1) % len(keys)
    return keys[start:] + keys[:start]


AVAILABLE_MODELS = [
    {"id": "gemini-4-hydrogen", "name": "Gemini 4 Hydrogen", "tag": "Flagship AI (Active)", "desc": "Strongest multimodal vision choreography & complex math"},
    {"id": "gemini-3-flash-preview", "name": "Gemini 3 Flash Preview", "tag": "Upgraded Vision", "desc": "Strong multimodal SVG reasoning & fast turnaround"},
    {"id": "gemini-3.5-flash", "name": "Gemini 3.5 Flash", "tag": "Active & Fast", "desc": "High quality, reliable speed"},
    {"id": "gemini-3.5-flash-lite", "name": "Gemini 3.5 Flash Lite", "tag": "Fast Fallback", "desc": "Quick visual planning & low latency"},
    {"id": "gemini-3.1-flash-lite", "name": "Gemini 3.1 Flash Lite", "tag": "Creative Lite", "desc": "Smooth vector math curves"},
    {"id": "gemini-flash-lite-latest", "name": "Gemini Flash Lite Latest", "tag": "Ultra-Fast", "desc": "Ultra-fast reliable fallback"},
]

DEFAULT_MODELS = [
    "gemini-4-hydrogen",
    "gemini-3-flash-preview",
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-flash-lite-latest",
]


def _extract_candidate_text(data: Dict[str, Any]) -> str:
    """Extract final response text cleanly, skipping Gemini thinking-only blocks."""
    candidates = data.get("candidates", [])
    if not candidates:
        return ""
    parts = candidates[0].get("content", {}).get("parts", [])
    if not isinstance(parts, list) or not parts:
        return ""
    non_thought = [
        str(p.get("text", ""))
        for p in parts
        if isinstance(p, dict) and not p.get("thought") and p.get("text")
    ]
    if non_thought:
        return "".join(non_thought)
    return "".join(str(p.get("text", "")) for p in parts if isinstance(p, dict) and p.get("text"))


def _call_gemini(
    prompt: str,
    system_instruction: str,
    api_key: str,
    preferred_model: Optional[str] = None,
    image_png_bytes: Optional[bytes] = None,
    response_mime_type: Optional[str] = None,
    images_png: Optional[List[bytes]] = None,
    max_models: Optional[int] = None,
    timeout_s: int = 35,
) -> tuple[str, str]:
    """Send prompt (with one or more optional PNG images for vision) to Gemini API with multi-key rotation."""
    candidate_models = []
    if preferred_model and preferred_model.strip():
        pref = preferred_model.strip()
        candidate_models.append(pref)
    for m in DEFAULT_MODELS:
        if m not in candidate_models:
            candidate_models.append(m)
    if max_models is not None and max_models > 0:
        candidate_models = candidate_models[:max_models]

    parts: list[Dict[str, Any]] = []
    all_images: List[bytes] = []
    if image_png_bytes:
        all_images.append(image_png_bytes)
    if images_png:
        all_images.extend([img for img in images_png if img])
    for img_bytes in all_images:
        parts.append({
            "inline_data": {
                "mime_type": "image/png",
                "data": base64.b64encode(img_bytes).decode("ascii"),
            }
        })
    parts.append({"text": prompt})

    keys_to_try = _resolve_rotated_keys(api_key)
    if not keys_to_try:
        raise RuntimeError("No Gemini API key provided.")

    last_err = None
    for model in candidate_models:
        gen_cfg: Dict[str, Any] = {
            "temperature": 0.4,
            "maxOutputTokens": 6144,
        }
        if response_mime_type:
            gen_cfg["responseMimeType"] = response_mime_type

        payload = {
            "contents": [{"parts": parts}],
            "systemInstruction": {
                "parts": [{"text": system_instruction}]
            },
            "generationConfig": gen_cfg,
        }

        transient_misses = 0
        for active_key in keys_to_try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={active_key}"
            model_dead = False
            for attempt in range(2):
                req_data = json.dumps(payload).encode("utf-8")
                req = urllib.request.Request(
                    url,
                    data=req_data,
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )

                try:
                    with urllib.request.urlopen(req, timeout=max(5, int(timeout_s))) as resp:
                        data = json.loads(resp.read().decode("utf-8"))
                        text = _extract_candidate_text(data)
                        if text:
                            return text, model
                        break
                except urllib.error.HTTPError as e:
                    err_body = e.read().decode("utf-8", errors="ignore")
                    last_err = f"HTTP {e.code} ({model}): {err_body[:180]}"
                    if e.code == 400 and "responseMimeType" in gen_cfg and attempt == 0:
                        gen_cfg.pop("responseMimeType", None)
                        payload["generationConfig"] = gen_cfg
                        continue
                    if e.code == 404:
                        model_dead = True
                        break
                    if e.code == 503:
                        transient_misses += 1
                        break
                    # Switch to next API key on quota/rate/auth errors
                    if e.code in (401, 403, 429):
                        break
                    time.sleep(0.20)
                    break
                except Exception as e:
                    last_err = f"Network error ({model}): {e}"
                    transient_misses += 1
                    break

            if model_dead or transient_misses >= 2:
                break

    raise RuntimeError(f"All Gemini models failed. Last error: {last_err}")


def _clean_code(raw_text: str) -> str:
    """Extract code from markdown fences, robust against surrounding text."""
    # Check for fenced code block anywhere in output
    match = re.search(r"```(?:python)?\s*\n(.*?)```", raw_text, re.DOTALL)
    if match:
        return match.group(1).strip()

    code = raw_text.strip()
    if code.startswith("```"):
        lines = code.splitlines()
        if lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        code = "\n".join(lines).strip()
    return code


_ALLOWED_SCRIPT_IMPORTS = frozenset({
    "cairo",
    "math",
    "random",
    "colorsys",
    "typing",
    "__future__",
})

_FORBIDDEN_SCRIPT_NAMES = frozenset({
    "exec",
    "eval",
    "compile",
    "__import__",
    "open",
    "input",
    "breakpoint",
    "getattr",
    "setattr",
    "delattr",
    "globals",
    "locals",
    "vars",
    "dir",
    "memoryview",
    "exit",
    "quit",
    "help",
})

_FORBIDDEN_SCRIPT_ATTRS = frozenset({
    "__builtins__",
    "__subclasses__",
    "__globals__",
    "__code__",
    "__closure__",
    "__class__",
    "__bases__",
    "__mro__",
    "__dict__",
    "__import__",
    "gi_frame",
    "cr_frame",
    "f_globals",
    "f_locals",
    "f_back",
})

_SUBPROCESS_VALIDATOR_CODE = """
import json, sys, cairo
code = sys.stdin.read()
ns = {}
try:
    exec(compile(code, "<sandbox_script>", "exec"), ns)
except SyntaxError as se:
    print(json.dumps({"ok": False, "error": f"SyntaxError on line {se.lineno}: {se.msg}"}))
    sys.exit(0)
except Exception as e:
    print(json.dumps({"ok": False, "error": f"Execution error during module init: {e}"}))
    sys.exit(0)

fn = ns.get("render")
if not callable(fn):
    print(json.dumps({"ok": False, "error": "Script does not define a callable 'render(t: float)' function."}))
    sys.exit(0)

for label, t in [("0.0", 0.0), ("mid", min(float(ns.get("DURATION", 5.0) or 5.0) * 0.5, 1.0))]:
    try:
        surf = fn(t)
        if not isinstance(surf, cairo.ImageSurface):
            print(json.dumps({"ok": False, "error": f"render({label}) returned {type(surf)}, expected cairo.ImageSurface."}))
            sys.exit(0)
    except Exception as e:
        print(json.dumps({"ok": False, "error": f"Runtime error in render({label}): {e}"}))
        sys.exit(0)

print(json.dumps({"ok": True}))
"""


def validate_script_ast(code: str) -> Optional[str]:
    """Verify via Python AST that script uses only safe vector math imports and bounded specs."""
    if not isinstance(code, str) or not code.strip():
        return "Script code cannot be empty."

    try:
        tree = ast.parse(code, filename="<script>")
    except SyntaxError as se:
        return f"SyntaxError on line {se.lineno}: {se.msg}"

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                top_mod = (alias.name or "").split(".")[0]
                if top_mod not in _ALLOWED_SCRIPT_IMPORTS:
                    return f"Disallowed import '{alias.name}'. Only cairo, math, random, colorsys, and typing are allowed."
        elif isinstance(node, ast.ImportFrom):
            top_mod = (node.module or "").split(".")[0]
            if top_mod not in _ALLOWED_SCRIPT_IMPORTS:
                return f"Disallowed import from '{node.module}'. Only cairo, math, random, colorsys, and typing are allowed."
        elif isinstance(node, ast.Name):
            if node.id in _FORBIDDEN_SCRIPT_NAMES:
                return f"Disallowed builtin or escape identifier '{node.id}'."
        elif isinstance(node, ast.Attribute):
            if node.attr in _FORBIDDEN_SCRIPT_ATTRS or (node.attr.startswith("__") and node.attr.endswith("__")):
                return f"Disallowed attribute access '.{node.attr}'."

    # Validate top-level numeric output constants if explicitly assigned cleanly
    bounds = {
        "W": (16, 3840),
        "H": (16, 3840),
        "WIDTH": (16, 3840),
        "HEIGHT": (16, 3840),
        "FPS": (1, 120),
        "DURATION": (0.1, 120),
    }
    for stmt in tree.body:
        if isinstance(stmt, ast.Assign):
            for tgt in stmt.targets:
                if isinstance(tgt, ast.Name) and tgt.id in bounds:
                    if isinstance(stmt.value, ast.Constant) and isinstance(stmt.value.value, (int, float)):
                        val = float(stmt.value.value)
                        lo, hi = bounds[tgt.id]
                        if val < lo or val > hi:
                            return f"Constant {tgt.id}={val} out of allowed bounds [{lo}, {hi}]."

    return None


def _validate_script(code: str, sandbox_timeout_s: float = 8.0) -> Optional[str]:
    """
    AST-verify and isolated-subprocess execute render(0.0) & render(mid)
    to ensure the script runs safely and produces valid cairo.ImageSurface outputs.
    Returns error message string if failed, or None if valid.
    """
    ast_err = validate_script_ast(code)
    if ast_err:
        return ast_err

    try:
        proc = subprocess.run(
            [sys.executable, "-c", _SUBPROCESS_VALIDATOR_CODE],
            input=code.encode("utf-8"),
            capture_output=True,
            timeout=sandbox_timeout_s,
            check=False,
        )
    except subprocess.TimeoutExpired:
        return f"Script validation timed out after {sandbox_timeout_s:.1f}s (possible infinite loop or excessive work)."
    except Exception as exc:
        return f"Failed to run validation sandbox: {exc}"

    stdout_txt = proc.stdout.decode("utf-8", errors="replace").strip()
    if stdout_txt:
        last_line = stdout_txt.splitlines()[-1]
        try:
            res = json.loads(last_line)
            if res.get("ok"):
                return None
            return str(res.get("error") or "Unknown script validation failure.")
        except Exception:
            pass

    stderr_txt = proc.stderr.decode("utf-8", errors="replace").strip()
    return f"Validation sandbox crashed: {stderr_txt[:200] or f'exit {proc.returncode}'}"


def generate_animation_script(
    user_prompt: str,
    duration: float = 6.0,
    width: int = 1920,
    height: int = 1080,
    fps: int = 30,
    api_key: Optional[str] = None,
    model: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Takes a natural language prompt from the user, generates a PyCairo script using Gemini,
    validates render(0.0), automatically corrects any errors if necessary, and saves the file.
    """
    key = (api_key or _get_api_key()).strip()
    if not key:
        return {
            "success": False,
            "error": "Gemini API key is not configured. Please add GEMINI_API_KEY in .env or provide it.",
        }

    system_instruction = f"""You are a world-class Python and PyCairo vector animation developer for RenderPy Studio.
Your role is to write clean, visually stunning, fully self-contained PyCairo animation code based on the user's description.

STRICT CONTRACT REQUIREMENTS:
1. ONLY return the raw Python code. Do NOT output explanations, comments before imports, or markdown code blocks.
2. Must import:
   import cairo
   import math
   import random (optional)
3. Must define the exact global constants:
   W = {width}
   H = {height}
   FPS = {fps}
   DURATION = {duration}
4. Must define:
   def render(t: float) -> cairo.ImageSurface:
       surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
       cr = cairo.Context(surf)
       # background + drawing logic
       return surf
5. The parameter `t` is float time in seconds from 0.0 to DURATION.
6. VISUAL DESIGN RULES:
   - ALWAYS draw a full-screen background first (paint or rectangle) with pleasant colors or gradients.
   - Use smooth easing (e.g. math.sin, math.cos) or continuous motion based on `t`.
   - Use rich palettes, gradients (cairo.LinearGradient, cairo.RadialGradient), and well-proportioned shapes.
   - DO NOT import cv2, numpy, PIL, or any other external library. Only standard math/random and cairo.
"""

    prompt = (
        f"Create an impressive, high visual quality PyCairo vector animation for: \"{user_prompt}\".\n"
        f"Resolution: {width}x{height}, FPS: {fps}, Duration: {duration}s."
    )

    try:
        raw_code, used_model = _call_gemini(prompt, system_instruction, key, preferred_model=model)
        code = _clean_code(raw_code)

        val_err = _validate_script(code)
        if val_err:
            # Self-healing attempt with Gemini
            fix_prompt = (
                f"The generated code had an error when executing render(0.0):\n{val_err}\n\n"
                f"Original code:\n{code}\n\n"
                "Please fix the code so it is 100% valid PyCairo and runs without error. Return ONLY python code."
            )
            raw_fixed, used_model = _call_gemini(fix_prompt, system_instruction, key, preferred_model=model)
            code = _clean_code(raw_fixed)
            val_err_fixed = _validate_script(code)
            if val_err_fixed:
                return {
                    "success": False,
                    "error": f"Script validation failed: {val_err_fixed}",
                    "code": code,
                }

        # Save to uploads directory
        import tempfile
        upload_dir = os.path.join(tempfile.gettempdir(), "renderpy_studio_uploads")
        os.makedirs(upload_dir, exist_ok=True)

        safe_slug = re.sub(r"[^a-zA-Z0-9]+", "_", user_prompt[:25]).strip("_").lower() or "ai_anim"
        filename = f"ai_{safe_slug}_{int(time.time())}.py"
        target_path = os.path.join(upload_dir, filename)

        with open(target_path, "w", encoding="utf-8") as fh:
            fh.write(code)

        # Inspect with RenderPy bridge
        bridge = RenderPyBridge()
        inspection = bridge.inspect_script(target_path, width=width, height=height, fps=fps, duration=duration)

        return {
            "success": True,
            "filename": filename,
            "script_path": target_path,
            "model_used": used_model,
            "code": code,
            "inspection": inspection,
        }

    except Exception as e:
        return {
            "success": False,
            "error": str(e),
        }
