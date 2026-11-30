"""
desktop/icon_factory.py
=======================
Microstock Icon Animation Factory for RenderPy.
Handles SVG auto-rigging (primary vs cutout layers), Gemini AI Motion Direction,
commercial backdrop rendering (White, Dark, Chroma Key Green, Alpha),
and Shutterstock/Adobe Stock SEO metadata generation.
"""
from __future__ import annotations

import cairo
import json
import math
import os
import re
import sys
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from desktop.bridge import RenderPyBridge
from desktop.ai_generator import _call_gemini, _get_api_key, _validate_script
from desktop.svg_animator import parse_svg_path, parse_color, _serialize_cairo_calls


# ── SVG Auto-Rigging (Primary Base vs Cutout / Accents) ────────────────────────

def rig_svg_document(svg_text: str) -> Dict[str, Any]:
    """
    Parse an SVG document, measure its viewBox, and auto-rig elements into
    'primary' (outer base shape) and 'cutout' (negative space/inner accents).
    """
    clean_svg = svg_text.strip()
    if clean_svg.startswith("<?xml"):
        clean_svg = re.sub(r"<\?xml[^>]*\?>", "", clean_svg).strip()

    try:
        root = ET.fromstring(clean_svg)
    except Exception as e:
        return {"success": False, "error": f"Invalid SVG XML: {str(e)}"}

    # Extract or infer viewBox
    view_box = root.get("viewBox") or root.get("viewbox")
    vb_min_x, vb_min_y, vb_w, vb_h = 0.0, 0.0, 512.0, 512.0

    if view_box:
        parts = [float(p) for p in re.split(r"[\s,]+", view_box.strip()) if p]
        if len(parts) >= 4:
            vb_min_x, vb_min_y, vb_w, vb_h = parts[0], parts[1], parts[2], parts[3]
    else:
        w_str = root.get("width", "512")
        h_str = root.get("height", "512")
        vb_w = float(re.sub(r"[^\d.]", "", w_str) or "512")
        vb_h = float(re.sub(r"[^\d.]", "", h_str) or "512")

    layers: List[Dict[str, Any]] = []
    layer_idx = 0

    def walk_tree(node: ET.Element):
        nonlocal layer_idx
        tag = node.tag.split("}")[-1].lower()
        if tag in ("defs", "clippath", "mask"):
            return

        calls: List[Tuple[str, Tuple[float, ...]]] = []
        element_type = tag

        fill_attr = (node.get("fill") or "").strip().lower()
        style_attr = (node.get("style") or "").lower()
        class_attr = (node.get("class") or "").lower()

        # Detect white/cutout indicators
        is_white_fill = (
            fill_attr in ("#fff", "#ffffff", "white") or
            "fill:#fff" in style_attr or
            "fill:white" in style_attr or
            "fill:#ffffff" in style_attr or
            (layer_idx > 0 and "st0" in class_attr)
        )

        role = "primary" if (layer_idx == 0 and not is_white_fill) else ("cutout" if is_white_fill else ("primary" if layer_idx == 0 else "cutout"))

        if tag == "path":
            d = node.get("d", "").strip()
            if d:
                calls = parse_svg_path(d)
        elif tag == "rect":
            x = float(node.get("x", "0"))
            y = float(node.get("y", "0"))
            w = float(node.get("width", "0"))
            h = float(node.get("height", "0"))
            if w > 0 and h > 0:
                calls = [
                    ("move_to", (x, y)),
                    ("line_to", (x + w, y)),
                    ("line_to", (x + w, y + h)),
                    ("line_to", (x, y + h)),
                    ("close_path", ()),
                ]
        elif tag == "circle":
            cx = float(node.get("cx", "0"))
            cy = float(node.get("cy", "0"))
            r = float(node.get("r", "0"))
            if r > 0:
                calls = [("arc", (cx, cy, r, 0.0, 2.0 * math.pi))]
        elif tag == "ellipse":
            cx = float(node.get("cx", "0"))
            cy = float(node.get("cy", "0"))
            rx = float(node.get("rx", "0"))
            ry = float(node.get("ry", "0"))
            if rx > 0 and ry > 0:
                kappa = 0.5522847498
                ox, oy = rx * kappa, ry * kappa
                calls = [
                    ("move_to", (cx - rx, cy)),
                    ("curve_to", (cx - rx, cy - oy, cx - ox, cy - ry, cx, cy - ry)),
                    ("curve_to", (cx + ox, cy - ry, cx + rx, cy - oy, cx + rx, cy)),
                    ("curve_to", (cx + rx, cy + oy, cx + ox, cy + ry, cx, cy + ry)),
                    ("curve_to", (cx - ox, cy + ry, cx - rx, cy + oy, cx - rx, cy)),
                    ("close_path", ()),
                ]
        elif tag in ("polygon", "polyline"):
            pts_str = (node.get("points") or "").strip()
            if pts_str:
                raw_nums = [float(p) for p in re.split(r"[\s,]+", pts_str) if p]
                if len(raw_nums) >= 4:
                    calls = [("move_to", (raw_nums[0], raw_nums[1]))]
                    for k in range(2, len(raw_nums) - 1, 2):
                        calls.append(("line_to", (raw_nums[k], raw_nums[k + 1])))
                    if tag == "polygon":
                        calls.append(("close_path", ()))

        if calls:
            # Estimate path length
            approx_len = 0.0
            cx, cy = 0.0, 0.0
            for cmd, c_args in calls:
                if cmd == "move_to":
                    cx, cy = c_args[0], c_args[1]
                elif cmd == "line_to":
                    approx_len += math.hypot(c_args[0] - cx, c_args[1] - cy)
                    cx, cy = c_args[0], c_args[1]
                elif cmd == "curve_to":
                    p0 = (cx, cy)
                    p3 = (c_args[4], c_args[5])
                    approx_len += math.hypot(p3[0] - p0[0], p3[1] - p0[1]) * 1.15
                    cx, cy = p3[0], p3[1]
                elif cmd == "arc":
                    approx_len += 2.0 * math.pi * c_args[2]

            layers.append({
                "id": f"rig-layer-{layer_idx}",
                "role": role,
                "type": element_type,
                "calls": calls,
                "length": max(20.0, round(approx_len, 2)),
            })
            layer_idx += 1

        for child in node:
            walk_tree(child)

    walk_tree(root)

    if not layers:
        return {"success": False, "error": "No drawable vector elements found in SVG."}

    primary_count = sum(1 for l in layers if l["role"] == "primary")
    cutout_count = sum(1 for l in layers if l["role"] == "cutout")

    # Detect dominant color in layers
    colors = [l.get("color") for l in layers if l.get("color") and l.get("color").lower() not in ("#ffffff", "#fff", "white", "none")]
    dom_color = colors[0] if colors else "#2563eb"

    return {
        "success": True,
        "viewBox": [vb_min_x, vb_min_y, vb_w, vb_h],
        "layers_count": len(layers),
        "total_layers": len(layers),
        "primary_count": primary_count,
        "primary_layer_count": primary_count,
        "cutout_count": cutout_count,
        "cutout_layer_count": cutout_count,
        "primary_color": dom_color,
        "cutout_color": "#ffffff",
        "palette": [dom_color, "#ffffff"],
        "layers": layers,
    }


# ── AI Motion Director & Shutterstock SEO Suite ───────────────────────────────

def ai_direct_icon(
    svg_text: str,
    name_hint: str = "",
    user_direction: str = "",
    api_key: Optional[str] = None,
    model: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Use Gemini AI to analyze icon semantics, engineer custom loop motion,
    and generate high-converting Shutterstock title + 48 buyer SEO keywords.
    """
    rig_res = rig_svg_document(svg_text)
    if not rig_res.get("success"):
        return rig_res

    key = (api_key or _get_api_key()).strip()
    layers = rig_res.get("layers", [])

    layer_summary = "\n".join([
        f"- Layer #{l['id']}: role={l['role']}, type={l['type']}, length={l['length']}px"
        for l in layers[:15]
    ])

    default_keywords = [
        "icon", "animation", "animated", "motion graphic", "loop", "seamless loop",
        "minimalist", "flat design", "vector", "symbol", "sign", "emblem", "badge",
        "ui", "ux", "app", "interface", "loader", "loading", "web design",
        "modern", "clean", "simple", "2d animation", "motion design", "infographic",
        "digital", "concept", "service", "care", "professional", "corporate",
        "presentation", "explainer", "video", "4k", "hd", "isolated", "green screen",
        "chroma key", "graphic", "illustration", "clip", "footage", "template", "element"
    ]

    fallback_title = f"{name_hint or 'Vector Icon'} Animation, Seamless Motion Graphic Loop, 4K Footage"
    fallback_result = {
        "success": True,
        "detectedTitle": name_hint or "Commercial Vector Icon",
        "detectedNiche": "Business & Technology",
        "motionConcept": "Playful layer pop-in with smooth breathing loop",
        "primaryColorHex": "#0f766e",
        "secondaryColorHex": "#ffffff",
        "shutterstockTitle": fallback_title,
        "shutterstockKeywords": default_keywords,
        "shutterstock_title": fallback_title,
        "keywords": default_keywords,
        "recommendedPreset": "stagger_pop",
        "recommended_preset": "stagger_pop",
        "rigged": rig_res,
    }

    if not key:
        return fallback_result

    prompt = f"""
You are a top-tier Motion Designer & Microstock Video Director for Shutterstock & Adobe Stock.
Analyze this SVG icon geometry and produce commercial motion choreography and metadata.

Icon Name Hint: "{name_hint}"
ViewBox: {rig_res.get('viewBox')}
Detected Layers ({len(layers)} shapes):
{layer_summary}
User Direction: "{user_direction or 'Commercial seamless loop that sells well on Shutterstock'}"

Provide:
1. `detectedTitle`: Exact object name (e.g. "Veterinary Pet Care Cross", "Cyber Security Shield")
2. `detectedNiche`: Category (e.g. "Healthcare & Pets", "Cloud Computing")
3. `motionConcept`: 1-sentence description of the motion physics
4. `primaryColorHex`: Dominant vibrant color hex (e.g. "#0F766E")
5. `secondaryColorHex`: Contrast/accent cutout color hex (e.g. "#FFFFFF")
6. `recommendedPreset`: Choose one from ["stagger_pop", "heartbeat", "float_tilt", "stroke_draw", "ai_custom"]
7. `shutterstockTitle`: High-converting video footage title (under 140 chars)
8. `shutterstockKeywords`: Exactly 45-48 comma-separated buyer search tags

Respond ONLY in valid JSON matching this schema.
"""

    sys_instruction = "You are a specialized JSON-only Microstock Metadata and Motion Graphics Director."

    try:
        raw_text, used_model = _call_gemini(prompt, sys_instruction, key, model)
        json_match = re.search(r"\{[\s\S]*\}", raw_text)
        if json_match:
            parsed = json.loads(json_match.group(0))
            keywords = parsed.get("shutterstockKeywords")
            if isinstance(keywords, str):
                keywords = [k.strip() for k in keywords.split(",") if k.strip()]
            elif not isinstance(keywords, list):
                keywords = default_keywords

            shutt_title = parsed.get("shutterstockTitle") or fallback_result["shutterstockTitle"]
            preset_choice = parsed.get("recommendedPreset") or "stagger_pop"
            return {
                "success": True,
                "detectedTitle": parsed.get("detectedTitle") or fallback_result["detectedTitle"],
                "detectedNiche": parsed.get("detectedNiche") or fallback_result["detectedNiche"],
                "motionConcept": parsed.get("motionConcept") or fallback_result["motionConcept"],
                "primaryColorHex": parsed.get("primaryColorHex") or fallback_result["primaryColorHex"],
                "secondaryColorHex": parsed.get("secondaryColorHex") or fallback_result["secondaryColorHex"],
                "shutterstockTitle": shutt_title,
                "shutterstockKeywords": keywords[:48],
                "shutterstock_title": shutt_title,
                "keywords": keywords[:48],
                "recommendedPreset": preset_choice,
                "recommended_preset": preset_choice,
                "modelUsed": used_model,
                "model_used": used_model,
                "rigged": rig_res,
            }
    except Exception as e:
        fallback_result["warning"] = f"AI fallback used: {str(e)}"
        return fallback_result

    return fallback_result


# ── PyCairo Microstock Code Generator ─────────────────────────────────────────

def generate_microstock_animation_code(
    rigged_data: Any = None,
    preset: str = "stagger_pop",
    backdrop: str = "white",
    primary_color: str = "#0f766e",
    secondary_color: str = "#ffffff",
    duration: float = 5.0,
    width: int = 1920,
    height: int = 1080,
    fps: int = 30,
    svg_text: Optional[str] = None,
) -> str:
    """
    Generate studio-grade PyCairo script for stock footage rendering.
    Supports 4 Backdrops: White, Dark (#0f172a), Chroma Key Green (#00b140), Alpha (transparent).
    Supports 5 Presets: stagger_pop, heartbeat, float_tilt, stroke_draw, ai_custom.
    """
    if isinstance(rigged_data, str) and not svg_text:
        svg_text = rigged_data
        rigged_data = None
    if svg_text:
        rigged_data = rig_svg_document(svg_text)
    if not rigged_data or not isinstance(rigged_data, dict):
        raise ValueError("Invalid rigged_data or svg_text passed.")

    vb = rigged_data.get("viewBox", [0, 0, 512, 512])
    vb_min_x, vb_min_y, vb_w, vb_h = vb[0], vb[1], vb[2], vb[3]
    layers = rigged_data.get("layers", [])

    pc = parse_color(primary_color, (0.06, 0.46, 0.43, 1.0))
    sc = parse_color(secondary_color, (1.0, 1.0, 1.0, 1.0))

    # 1. Backdrop painting logic
    if backdrop in ("green", "chroma", "chroma_green"):
        backdrop_code = """
    # ── Chroma Key Green Screen (#00b140) for Video Editors ──
    cr.set_source_rgb(0.0, 0.694, 0.251)
    cr.paint()
"""
    elif backdrop == "dark":
        backdrop_code = """
    # ── Dark Minimalist Studio Backdrop (#0f172a) ──
    cr.set_source_rgb(0.059, 0.090, 0.165)
    cr.paint()
"""
    elif backdrop in ("alpha", "transparent"):
        backdrop_code = """
    # ── Transparent Alpha Channel (Clear) ──
    cr.set_operator(cairo.OPERATOR_CLEAR)
    cr.paint()
    cr.set_operator(cairo.OPERATOR_OVER)
"""
    else:
        # Default: Pure White (Shutterstock Standard)
        backdrop_code = """
    # ── Pure White Studio Backdrop (#ffffff) ──
    cr.set_source_rgb(1.0, 1.0, 1.0)
    cr.paint()
"""

    # 2. Serialize layer draw functions
    layer_funcs = []
    for idx, l in enumerate(layers):
        calls_py = _serialize_cairo_calls(l["calls"])
        is_primary = (l["role"] == "primary")
        r, g, b, a = pc if is_primary else sc

        block = f"""
def _draw_layer_{idx}(cr, alpha=1.0, scale=1.0, stroke_draw=False, draw_progress=1.0):
    if alpha <= 0.01:
        return
    cr.save()
    if abs(scale - 1.0) > 0.001 and scale > 0.01:
        cr.scale(scale, scale)
    cr.new_sub_path()
{calls_py}
    if stroke_draw:
        cr.set_source_rgba({r:.3f}, {g:.3f}, {b:.3f}, 0.95 * alpha)
        cr.set_line_width(4.5)
        cr.set_line_cap(cairo.LINE_CAP_ROUND)
        cr.set_line_join(cairo.LINE_JOIN_ROUND)
        path_len = {l['length']:.1f}
        drawn_len = max(0.001, min(1.0, draw_progress)) * path_len
        cr.set_dash([drawn_len, path_len + 100], 0)
        cr.stroke_preserve()
        if draw_progress >= 0.5:
            fill_p = (draw_progress - 0.5) / 0.5
            cr.set_source_rgba({r:.3f}, {g:.3f}, {b:.3f}, {a:.3f} * fill_p * alpha)
            cr.fill_preserve()
    else:
        cr.set_source_rgba({r:.3f}, {g:.3f}, {b:.3f}, {a:.3f} * alpha)
        cr.fill_preserve()
    cr.new_path()
    cr.restore()
"""
        layer_funcs.append(block)

    layers_code = "\n".join(layer_funcs)
    layer_count = len(layers)

    # 3. Motion Preset Logic
    if preset == "heartbeat":
        render_logic = f"""
    # ── Preset: Heartbeat & Pulse (Double-Beat) ──
    # Seamless loop: 2 heartbeats per cycle
    beat_t = (t * 2.0) % 1.0
    if beat_t < 0.14:
        p = beat_t / 0.14
        scale = 1.0 + 0.14 * math.sin(p * math.pi)
    elif beat_t < 0.28:
        scale = 1.0
    elif beat_t < 0.42:
        p = (beat_t - 0.28) / 0.14
        scale = 1.0 + 0.09 * math.sin(p * math.pi)
    else:
        scale = 1.0

    # Center & Scale
    cr.save()
    target_size = H * 0.54
    base_scale = min(target_size / {vb_w}, target_size / {vb_h})
    cr.translate(W / 2, H / 2)
    cr.scale(base_scale * scale, base_scale * scale)
    cr.translate(-({vb_min_x} + {vb_w} / 2), -({vb_min_y} + {vb_h} / 2))

    for k in range({layer_count}):
        draw_fn = _layers[k]
        draw_fn(cr, alpha=1.0)

    cr.restore()
"""

    elif preset == "float_tilt":
        render_logic = f"""
    # ── Preset: Playful Float & 3D Tilt ──
    # Seamless harmonic levitation & perspective tilt
    levitation = -22.0 * math.sin(t * 2.0 * math.pi)
    tilt_yaw = 0.055 * math.sin(t * 2.0 * math.pi)
    tilt_pitch = 0.035 * math.cos(t * 2.0 * math.pi)

    cr.save()
    target_size = H * 0.54
    base_scale = min(target_size / {vb_w}, target_size / {vb_h})
    cr.translate(W / 2, H / 2 + levitation)

    # Affine matrix tilt
    tilt_matrix = cairo.Matrix(1.0, tilt_pitch, tilt_yaw, 1.0, 0, 0)
    cr.transform(tilt_matrix)
    cr.scale(base_scale, base_scale)
    cr.translate(-({vb_min_x} + {vb_w} / 2), -({vb_min_y} + {vb_h} / 2))

    for k in range({layer_count}):
        draw_fn = _layers[k]
        # Inner layers have subtle character counter-bounce
        inner_scale = 1.0 + 0.025 * math.sin(t * 4.0 * math.pi) if k > 0 else 1.0
        draw_fn(cr, alpha=1.0, scale=inner_scale)

    cr.restore()
"""

    elif preset == "stroke_draw":
        render_logic = f"""
    # ── Preset: Vector Stroke Reveal Loop ──
    # Seamless loop: Draw in 0.0 -> 0.45, hold 0.45 -> 0.85, settle 0.85 -> 1.0
    if t < 0.45:
        progress = t / 0.45
        alpha = min(1.0, progress * 1.5)
    elif t < 0.85:
        progress = 1.0
        alpha = 1.0
    else:
        # Seamless loop transition
        settle = (t - 0.85) / 0.15
        progress = 1.0 - settle * 0.3
        alpha = 1.0 - settle * 0.3

    cr.save()
    target_size = H * 0.54
    base_scale = min(target_size / {vb_w}, target_size / {vb_h})
    cr.translate(W / 2, H / 2)
    cr.scale(base_scale, base_scale)
    cr.translate(-({vb_min_x} + {vb_w} / 2), -({vb_min_y} + {vb_h} / 2))

    for k in range({layer_count}):
        draw_fn = _layers[k]
        # Stagger layer draw by index
        stagger_p = max(0.0, min(1.0, progress * 1.3 - k * 0.08))
        draw_fn(cr, alpha=alpha, stroke_draw=True, draw_progress=stagger_p)

    cr.restore()
"""

    else:
        # Default & ai_custom: "stagger_pop"
        render_logic = f"""
    # ── Preset: Sequential Layer Pop (Staggered Spring) ──
    # Seamless loop: primary lands first, inner shapes pop sequentially
    # Loop repeats cleanly at t = 1.0
    loop_t = t % 1.0

    # Primary Base Shape Spring Entrance
    base_t = min(1.0, loop_t / 0.22)
    if base_t < 1.0:
        base_scale = math.sin(-13.0 * (base_t + 1.0) * math.pi / 2.0) * math.pow(2.0, -10.0 * base_t) + 1.0
        base_alpha = min(1.0, base_t * 2.0)
    else:
        # Gentle breathing settled loop
        breathe = (loop_t - 0.22) / 0.78
        base_scale = 1.0 + 0.02 * math.sin(breathe * 2.0 * math.pi)
        base_alpha = 1.0

    cr.save()
    target_size = H * 0.54
    global_scale = min(target_size / {vb_w}, target_size / {vb_h})
    cr.translate(W / 2, H / 2)
    cr.scale(global_scale, global_scale)
    cr.translate(-({vb_min_x} + {vb_w} / 2), -({vb_min_y} + {vb_h} / 2))

    for k in range({layer_count}):
        draw_fn = _layers[k]
        if k == 0:
            draw_fn(cr, alpha=base_alpha, scale=base_scale)
        else:
            # Staggered pop for inner layers
            delay = 0.12 + k * 0.06
            if loop_t < delay:
                continue
            l_t = min(1.0, (loop_t - delay) / 0.24)
            if l_t < 1.0:
                inner_scale = math.sin(-13.0 * (l_t + 1.0) * math.pi / 2.0) * math.pow(2.0, -10.0 * l_t) + 1.0
                inner_alpha = min(1.0, l_t * 2.5)
            else:
                inner_scale = 1.0 + 0.018 * math.sin((loop_t - delay) * 4.0 * math.pi)
                inner_alpha = 1.0
            draw_fn(cr, alpha=inner_alpha, scale=max(0.05, inner_scale))

    cr.restore()
"""

    layers_list_str = ", ".join([f"_draw_layer_{k}" for k in range(layer_count)])

    script = f'''"""
RenderPy Microstock Icon Animation Factory
Generated script for broadcast stock video loop.
Backdrop: {backdrop} | Preset: {preset}
"""
from __future__ import annotations
import cairo
import math

W = {width}
H = {height}
FPS = {fps}
DURATION = {duration:.1f}

{layers_code}

_layers = [{layers_list_str}]

def render(t: float) -> cairo.ImageSurface:
    surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    cr = cairo.Context(surface)
{backdrop_code}
{render_logic}
    return surface
'''
    return script.strip()


# ── High-Level Entry Point ───────────────────────────────────────────────────

def build_icon_animation_package(
    svg_text: str,
    preset: str = "stagger_pop",
    backdrop: str = "white",
    primary_color: str = "#0f766e",
    secondary_color: str = "#ffffff",
    duration: float = 5.0,
    width: int = 1920,
    height: int = 1080,
    fps: int = 30,
    name_hint: str = "",
    model: Optional[str] = None,
) -> Dict[str, Any]:
    """Compile SVG into validated PyCairo script ready for immediate rendering."""
    rig_res = rig_svg_document(svg_text)
    if not rig_res.get("success"):
        return rig_res

    code = generate_microstock_animation_code(
        rigged_data=rig_res,
        preset=preset,
        backdrop=backdrop,
        primary_color=primary_color,
        secondary_color=secondary_color,
        duration=duration,
        width=width,
        height=height,
        fps=fps,
    )

    val_err = _validate_script(code)
    if val_err:
        return {"success": False, "error": f"Script validation failed: {val_err}"}

    upload_dir = os.path.join(tempfile.gettempdir(), "renderpy_studio_uploads")
    os.makedirs(upload_dir, exist_ok=True)
    clean_name = re.sub(r"[^a-zA-Z0-9_-]", "_", name_hint or "microstock_icon")
    script_path = os.path.join(upload_dir, f"icon_{clean_name}_{preset}_{backdrop}.py")

    with open(script_path, "w", encoding="utf-8") as fh:
        fh.write(code)

    bridge = RenderPyBridge()
    meta = bridge.inspect_script(script_path)
    ai_meta = ai_direct_icon(svg_text, name_hint=name_hint, model=model)

    return {
        "success": True,
        "script_path": script_path,
        "code": code,
        "metadata": meta,
        "ai_metadata": ai_meta,
        "layers_count": rig_res.get("layers_count"),
        "preset": preset,
        "backdrop": backdrop,
        "primary_color": primary_color,
        "secondary_color": secondary_color,
    }
