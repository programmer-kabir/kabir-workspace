"""
desktop/ai_generator.py
=======================
AI Vector Animation Script Generator using Google Gemini API.
Translates text prompts into production-ready PyCairo RenderPy animation scripts.
"""
from __future__ import annotations

import cairo
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, Optional

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from desktop.bridge import RenderPyBridge


def _get_api_key() -> str:
    """Retrieve Gemini API key from environment or .env file."""
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if api_key:
        return api_key

    env_path = os.path.join(PROJECT_ROOT, ".env")
    if os.path.isfile(env_path):
        try:
            with open(env_path, "r", encoding="utf-8") as fh:
                for line in fh:
                    line = line.strip()
                    if line.startswith("GEMINI_API_KEY="):
                        return line.split("=", 1)[1].strip().strip('"').strip("'")
        except Exception:
            pass
    return ""


AVAILABLE_MODELS = [
    {"id": "gemini-3.8-flash", "name": "Gemini 3.8 Flash", "tag": "Next-Gen Flash", "desc": "High-throughput rapid generation"},
    {"id": "gemini-4-hydrogen", "name": "Gemini 4 Hydrogen", "tag": "Flagship AI", "desc": "Advanced reasoning & intelligence"},
    {"id": "gemini-3.5-flash", "name": "Gemini 3.5 Flash", "tag": "Active & Fast", "desc": "High quality, reliable speed"},
    {"id": "gemini-2.5-pro", "name": "Gemini 2.5 Pro", "tag": "Deep Logic", "desc": "Complex geometry & deep logic"},
    {"id": "gemini-flash-lite-latest", "name": "Gemini 2.5 Flash Lite", "tag": "Fastest (~9s)", "desc": "Fastest response time (Recommended)"},
    {"id": "gemini-3.1-flash-lite", "name": "Gemini 3.1 Flash Lite", "tag": "Creative Lite", "desc": "Smooth vector math curves"},
]

DEFAULT_MODELS = [
    "gemini-flash-lite-latest",
    "gemini-3.5-flash",
    "gemini-3.1-flash-lite",
    "gemini-3.8-flash",
    "gemini-4-hydrogen",
    "gemini-flash-latest",
]


def _call_gemini(prompt: str, system_instruction: str, api_key: str, preferred_model: Optional[str] = None) -> tuple[str, str]:
    """Send prompt to Gemini API with prioritized model and automatic fallback."""
    candidate_models = []
    if preferred_model and preferred_model.strip():
        pref = preferred_model.strip()
        candidate_models.append(pref)
        if pref == "gemini-2.5-pro":
            candidate_models.append("gemini-pro-latest")
    for m in DEFAULT_MODELS:
        if m not in candidate_models:
            candidate_models.append(m)

    last_err = None
    for model in candidate_models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        payload = {
            "contents": [
                {
                    "parts": [
                        {"text": prompt}
                    ]
                }
            ],
            "systemInstruction": {
                "parts": [
                    {"text": system_instruction}
                ]
            },
            "generationConfig": {
                "temperature": 0.4,
                "maxOutputTokens": 4096,
            }
        }

        req_data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            url,
            data=req_data,
            headers={"Content-Type": "application/json"},
            method="POST"
        )

        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                candidates = data.get("candidates", [])
                if not candidates:
                    continue
                text = candidates[0].get("content", {}).get("parts", [{}])[0].get("text", "")
                if text:
                    return text, model
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="ignore")
            last_err = f"HTTP {e.code} ({model}): {err_body}"
            time.sleep(0.5)
            continue
        except Exception as e:
            last_err = f"Network error ({model}): {e}"
            continue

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


def _validate_script(code: str) -> Optional[str]:
    """
    Test executes the script namespace and calls render(0.0) to ensure
    it produces a valid cairo.ImageSurface without errors.
    Returns error message string if failed, or None if valid.
    """
    namespace: Dict[str, Any] = {}
    try:
        compiled = compile(code, "<ai_script>", "exec")
        exec(compiled, namespace)
    except SyntaxError as se:
        return f"SyntaxError on line {se.lineno}: {se.msg}"
    except Exception as e:
        return f"Execution error during module init: {e}"

    if "render" not in namespace or not callable(namespace["render"]):
        return "Script does not define a callable 'render(t: float)' function."

    try:
        surf = namespace["render"](0.0)
        if not isinstance(surf, cairo.ImageSurface):
            return f"render(0.0) returned {type(surf)}, expected cairo.ImageSurface."
    except Exception as e:
        return f"Runtime error in render(0.0): {e}"

    return None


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
