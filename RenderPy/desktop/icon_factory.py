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
from desktop.ai_generator import (
    _call_gemini,
    _get_api_key,
    _scrub_key_secrets,
    _validate_script,
    get_last_gemini_call_info,
    is_strict_model_active,
    strict_model_scope,
)
from desktop.svg_animator import parse_svg_path, parse_color, _serialize_cairo_calls


# ── SVG Auto-Rigging (Primary Base vs Cutout / Accents) ────────────────────────

def _extract_css_fill_classes(root: ET.Element) -> Dict[str, str]:
    """Extract simple `.cls{fill:#xxx}` rules from <style> blocks inside SVG."""
    class_fills: Dict[str, str] = {}
    for elem in root.iter():
        tag = elem.tag.split("}")[-1].lower()
        if tag == "style" and elem.text:
            for match in re.finditer(r"\.([a-zA-Z0-9_-]+)\s*\{([^}]*)\}", elem.text):
                cls_name = match.group(1).lower()
                body = match.group(2)
                fill_m = re.search(r"fill\s*:\s*([^;}\s]+)", body, re.IGNORECASE)
                if fill_m:
                    class_fills[cls_name] = fill_m.group(1).strip().lower()
    return class_fills


def _measure_calls_bounds(calls: List[Tuple[str, Tuple[float, ...]]]) -> Tuple[float, float, float, float]:
    """Use PyCairo path_extents on a 1x1 surface to compute exact tight bounds (x1, y1, x2, y2)."""
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, 1, 1)
    cr = cairo.Context(surf)
    cr.new_sub_path()
    for cmd, args in calls:
        if cmd == "move_to":
            cr.move_to(args[0], args[1])
        elif cmd == "line_to":
            cr.line_to(args[0], args[1])
        elif cmd == "curve_to":
            cr.curve_to(args[0], args[1], args[2], args[3], args[4], args[5])
        elif cmd == "arc":
            cr.arc(args[0], args[1], args[2], args[3], args[4])
        elif cmd == "close_path":
            cr.close_path()
    x1, y1, x2, y2 = cr.path_extents()
    if x2 <= x1 and y2 <= y1:
        return (0.0, 0.0, 1.0, 1.0)
    return (x1, y1, x2, y2)


def _sanitize_ai_css(raw_css: str) -> str:
    """Strip unsafe tags, @import, and url() from AI-generated CSS."""
    if not raw_css or not isinstance(raw_css, str):
        return ""
    cleaned = re.sub(r"</?style[^>]*>", "", raw_css, flags=re.IGNORECASE)
    cleaned = re.sub(r"@import[^;]+;", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"url\s*\([^)]*\)", "none", cleaned, flags=re.IGNORECASE)
    return cleaned.strip()


def rig_svg_document(svg_text: str) -> Dict[str, Any]:
    """
    Parse an SVG document, measure its viewBox and tight geometry bounds, and auto-rig
    elements into 'primary' (outer base shape) and 'cutout' (negative space/inner accents).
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

    class_fills = _extract_css_fill_classes(root)
    layers: List[Dict[str, Any]] = []
    layer_idx = 0

    def walk_tree(node: ET.Element, inherited_fill: str = ""):
        nonlocal layer_idx
        tag = node.tag.split("}")[-1].lower()
        if tag in ("defs", "clippath", "mask", "style"):
            return

        calls: List[Tuple[str, Tuple[float, ...]]] = []
        element_type = tag

        fill_attr = (node.get("fill") or "").strip().lower()
        style_attr = (node.get("style") or "").lower()
        class_attr = (node.get("class") or "").lower()

        resolved_fill = fill_attr
        if not resolved_fill:
            style_m = re.search(r"fill\s*:\s*([^;}\s]+)", style_attr)
            if style_m:
                resolved_fill = style_m.group(1).strip().lower()
        if not resolved_fill and class_attr:
            for cls in class_attr.split():
                if cls in class_fills:
                    resolved_fill = class_fills[cls]
                    break
        if not resolved_fill:
            resolved_fill = inherited_fill

        # Detect white/cutout indicators
        is_white_fill = (
            resolved_fill in ("#fff", "#ffffff", "white") or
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

            bx1, by1, bx2, by2 = _measure_calls_bounds(calls)
            layers.append({
                "id": f"rig-layer-{layer_idx}",
                "role": role,
                "type": element_type,
                "color": resolved_fill or "",
                "calls": calls,
                "bbox": [round(bx1, 2), round(by1, 2), round(bx2, 2), round(by2, 2)],
                "center": [round((bx1 + bx2) / 2.0, 2), round((by1 + by2) / 2.0, 2)],
                "length": max(20.0, round(approx_len, 2)),
            })
            layer_idx += 1

        for child in node:
            walk_tree(child, resolved_fill)

    walk_tree(root)

    if not layers:
        return {"success": False, "error": "No drawable vector elements found in SVG."}

    primary_count = sum(1 for l in layers if l["role"] == "primary")
    cutout_count = sum(1 for l in layers if l["role"] == "cutout")

    # Compute tight viewBox around actual geometry (padded by 8%)
    min_x = min(l["bbox"][0] for l in layers)
    min_y = min(l["bbox"][1] for l in layers)
    max_x = max(l["bbox"][2] for l in layers)
    max_y = max(l["bbox"][3] for l in layers)
    tw = max(1.0, max_x - min_x)
    th = max(1.0, max_y - min_y)
    pad = max(tw, th) * 0.08
    tight_view_box = [
        round(min_x - pad, 1),
        round(min_y - pad, 1),
        round(tw + pad * 2.0, 1),
        round(th + pad * 2.0, 1),
    ]

    # Detect dominant color in layers
    colors = [l.get("color") for l in layers if l.get("color") and l.get("color").lower() not in ("#ffffff", "#fff", "white", "none")]
    dom_color = colors[0] if colors else "#0f766e"

    return {
        "success": True,
        "viewBox": [vb_min_x, vb_min_y, vb_w, vb_h],
        "tight_viewBox": tight_view_box,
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

def _build_fallback_custom_css(layers: List[Dict[str, Any]]) -> str:
    """Build deterministic commercial staggered-pop CSS when Gemini API is unavailable."""
    css_parts = [
        """@keyframes aiBasePop {
  0% { transform: scale(0.84); opacity: 0.25; }
  16% { transform: scale(1.06); opacity: 1; }
  26%, 86% { transform: scale(1); opacity: 1; }
  100% { transform: scale(0.84); opacity: 0.25; }
}
@keyframes aiInnerPop {
  0%, 10% { transform: scale(0); opacity: 0; }
  26% { transform: scale(1.18) translateY(-3px); opacity: 1; }
  36%, 85% { transform: scale(1) translateY(0); opacity: 1; }
  100% { transform: scale(0); opacity: 0; }
}
#rig-layer-0 {
  transform-box: fill-box;
  transform-origin: center;
  animation: aiBasePop 2.8s cubic-bezier(0.34, 1.56, 0.64, 1) infinite both;
}"""
    ]
    for idx, layer in enumerate(layers[1:], start=1):
        delay = round(idx * 0.14, 2)
        css_parts.append(
            f"""#{layer['id']} {{
  transform-box: fill-box;
  transform-origin: center;
  animation: aiInnerPop 2.8s cubic-bezier(0.34, 1.56, 0.64, 1) {delay}s infinite both;
}}"""
        )
    return "\n".join(css_parts)


def ai_direct_icon(
    svg_text: str,
    name_hint: str = "",
    user_direction: str = "",
    api_key: Optional[str] = None,
    model: Optional[str] = None,
    strict_model: Optional[bool] = None,
) -> Dict[str, Any]:
    """
    Use Gemini AI to analyze icon semantics, engineer custom loop motion CSS keyframes,
    classify primary vs cutout layers, and generate Shutterstock title + 48 SEO keywords.
    """
    rig_res = rig_svg_document(svg_text)
    if not rig_res.get("success"):
        return rig_res

    key = (api_key or _get_api_key()).strip()
    layers = rig_res.get("layers", [])

    layer_summary = "\n".join([
        f"Layer ID: #{l['id']} (index {i}, current role: {l['role']}, type: {l['type']}, pathLength: {l['length']}px)"
        for i, l in enumerate(layers[:20])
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
    fallback_css = _build_fallback_custom_css(layers)
    fallback_roles = [{"id": l["id"], "role": l["role"]} for l in layers]
    dom_color = rig_res.get("primary_color") or "#0f766e"

    fallback_result = {
        "success": True,
        "detectedTitle": name_hint or "Commercial Vector Icon",
        "detectedNiche": "Business & Technology",
        "motionConcept": "Playful staggered pop-in with smooth breathing loop",
        "motion_description": "Playful staggered pop-in with smooth breathing loop",
        "primaryColorHex": dom_color,
        "secondaryColorHex": "#ffffff",
        "suggested_primary_color": dom_color,
        "suggested_cutout_color": "#ffffff",
        "layerRoles": fallback_roles,
        "customCss": fallback_css,
        "shutterstockTitle": fallback_title,
        "shutterstockKeywords": default_keywords,
        "shutterstock_title": fallback_title,
        "keywords": default_keywords,
        "recommendedPreset": "stagger_pop",
        "recommended_preset": "stagger_pop",
        "rigged": rig_res,
    }

    eff_strict = bool(strict_model if strict_model is not None else is_strict_model_active())
    if not key:
        if eff_strict and (model or "").strip():
            return {
                "success": False,
                "error": f"No Gemini API key configured to run locked model '{model}'.",
                "requested_model": str(model or ""),
            }
        fallback_result["model_used"] = "icon-fallback-css"
        fallback_result["modelUsed"] = "icon-fallback-css"
        fallback_result["requested_model"] = str(model or "")
        return fallback_result

    prompt = f"""
You are a world-class Motion Designer & Microstock Video Director for Shutterstock & Adobe Stock.
Analyze this SVG icon and create a seamless, loopable, commercial-grade CSS animation tailored to what the icon actually depicts!

Icon Name Hint: "{name_hint}"
ViewBox: "{rig_res.get('tight_viewBox') or rig_res.get('viewBox')}"
User Style Direction: "{user_direction or 'Automatic intelligent motion that matches the object physics and sells well on Shutterstock'}"

Detected SVG Layers ({len(layers)} shapes):
{layer_summary}

CRITICAL TECHNICAL RULES FOR YOUR CSS OUTPUT:
1. Every animated element MUST include: transform-box: fill-box; transform-origin: center;
2. Target layers strictly using #rig-layer-0, #rig-layer-1, etc. (matching the exact Layer IDs above).
3. Create smooth, seamless loop @keyframes (0% and 100% states must match seamlessly so a 5-second stock video loops cleanly).
4. Make the motion expressive and tailored to the object (e.g., if it is a paw/medical cross, make the cross gently breathe/settle while the paw pad and individual toes pop/step playfully; if it is a rocket, thrust & float; if it is a chart, grow bars sequentially; if it is a heart/bell, realistic beat/ring).
5. Do NOT use external URLs, <style> tags, or JS. Output pure valid CSS rules and @keyframes using a base duration around 2.2s to 3.0s.
6. Also classify each layer's role as either "primary" (main colored shape) or "cutout" (negative space / inner contrast shape) and suggest a clean commercial primary hex color and cutout hex color.
7. Provide a high-converting Shutterstock Footage title (under 140 chars) and 45-48 SEO keywords.

Return ONLY valid JSON with keys:
detectedTitle, detectedNiche, motionConcept, primaryColorHex, secondaryColorHex, recommendedPreset (one of stagger_pop, heartbeat, float_tilt, stroke_draw, ai_custom), layerRoles (array of {{id, role}}), customCss (string), shutterstockTitle (string), shutterstockKeywords (array of strings).
"""

    sys_instruction = "You are a specialized JSON-only Microstock Metadata and Motion Graphics Director."

    try:
        with strict_model_scope(eff_strict):
            raw_text, used_model = _call_gemini(prompt, sys_instruction, key, model)
            call_info = get_last_gemini_call_info()
        json_match = re.search(r"\{[\s\S]*\}", raw_text)
        if json_match:
            parsed = json.loads(json_match.group(0))
            keywords = parsed.get("shutterstockKeywords")
            if isinstance(keywords, str):
                keywords = [k.strip() for k in keywords.split(",") if k.strip()]
            elif not isinstance(keywords, list):
                keywords = default_keywords

            shutt_title = parsed.get("shutterstockTitle") or fallback_result["shutterstockTitle"]
            preset_choice = parsed.get("recommendedPreset") or "ai_custom"
            motion_desc = parsed.get("motionConcept") or fallback_result["motionConcept"]
            p_hex = parsed.get("primaryColorHex") or fallback_result["primaryColorHex"]
            s_hex = parsed.get("secondaryColorHex") or fallback_result["secondaryColorHex"]
            custom_css = _sanitize_ai_css(parsed.get("customCss") or "") or fallback_css
            layer_roles = parsed.get("layerRoles") if isinstance(parsed.get("layerRoles"), list) else fallback_roles

            return {
                "success": True,
                "detectedTitle": parsed.get("detectedTitle") or fallback_result["detectedTitle"],
                "detectedNiche": parsed.get("detectedNiche") or fallback_result["detectedNiche"],
                "motionConcept": motion_desc,
                "motion_description": motion_desc,
                "primaryColorHex": p_hex,
                "secondaryColorHex": s_hex,
                "suggested_primary_color": p_hex,
                "suggested_cutout_color": s_hex,
                "layerRoles": layer_roles,
                "customCss": custom_css,
                "shutterstockTitle": shutt_title,
                "shutterstockKeywords": keywords[:48],
                "shutterstock_title": shutt_title,
                "keywords": keywords[:48],
                "recommendedPreset": preset_choice,
                "recommended_preset": preset_choice,
                "modelUsed": used_model,
                "model_used": used_model,
                "requested_model": str(model or call_info.get("requested_model") or used_model),
                "fallback_used": bool(call_info.get("fallback_used", False)),
                "fallback_reason": call_info.get("fallback_reason") or "",
                "rigged": rig_res,
            }
    except Exception as e:
        err_msg = _scrub_key_secrets(str(e))
        if eff_strict and (model or "").strip():
            return {
                "success": False,
                "error": err_msg,
                "requested_model": str(model or ""),
            }
        fallback_result["warning"] = f"AI fallback used: {err_msg}"
        fallback_result["model_used"] = "icon-fallback-css"
        fallback_result["modelUsed"] = "icon-fallback-css"
        fallback_result["requested_model"] = str(model or "")
        fallback_result["fallback_used"] = bool((model or "").strip())
        fallback_result["fallback_reason"] = err_msg
        return fallback_result

    fallback_result["model_used"] = "icon-fallback-css"
    fallback_result["modelUsed"] = "icon-fallback-css"
    fallback_result["requested_model"] = str(model or "")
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
    speed: float = 1.0,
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

    vb = rigged_data.get("tight_viewBox") or rigged_data.get("viewBox", [0, 0, 512, 512])
    vb_min_x, vb_min_y, vb_w, vb_h = vb[0], vb[1], max(1.0, vb[2]), max(1.0, vb[3])
    layers = rigged_data.get("layers", [])
    spd = max(0.25, min(4.0, float(speed or 1.0)))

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

    # 2. Serialize layer draw functions (each scales around its own center cx, cy like CSS transform-origin: center)
    layer_funcs = []
    for idx, l in enumerate(layers):
        calls_py = _serialize_cairo_calls(l["calls"])
        is_primary = (l["role"] == "primary")
        r, g, b, a = pc if is_primary else sc
        center = l.get("center") or [vb_min_x + vb_w / 2.0, vb_min_y + vb_h / 2.0]
        lcx, lcy = center[0], center[1]

        block = f"""
def _draw_layer_{idx}(cr, alpha=1.0, scale=1.0, translate_y=0.0, stroke_draw=False, draw_progress=1.0, fill_alpha=1.0):
    if alpha <= 0.01:
        return
    cr.save()
    if abs(translate_y) > 0.001:
        cr.translate(0.0, translate_y)
    if abs(scale - 1.0) > 0.001 and scale > 0.01:
        cr.translate({lcx:.2f}, {lcy:.2f})
        cr.scale(scale, scale)
        cr.translate(-{lcx:.2f}, -{lcy:.2f})
    cr.new_sub_path()
{calls_py}
    if stroke_draw:
        cr.set_source_rgba({r:.3f}, {g:.3f}, {b:.3f}, 0.95 * alpha)
        cr.set_line_width(6.0)
        cr.set_line_cap(cairo.LINE_CAP_ROUND)
        cr.set_line_join(cairo.LINE_JOIN_ROUND)
        path_len = {l['length']:.1f}
        drawn_len = max(0.001, min(1.0, draw_progress)) * path_len
        cr.set_dash([drawn_len, path_len + 100.0], 0)
        cr.stroke_preserve()
        if fill_alpha > 0.01:
            cr.set_source_rgba({r:.3f}, {g:.3f}, {b:.3f}, {a:.3f} * fill_alpha * alpha)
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

    # 3. Motion Preset Logic (all times properly normalized across 0.0..DURATION)
    if preset == "heartbeat":
        render_logic = f"""
    # ── Preset: Heartbeat & Glow Pulse (Double-Beat) ──
    cycle = 1.8 / {spd:.2f}
    beat_t = (t % cycle) / cycle
    if beat_t < 0.14:
        p = beat_t / 0.14
        scale = 1.0 + 0.16 * math.sin(p * math.pi)
    elif beat_t < 0.28:
        p = (beat_t - 0.14) / 0.14
        scale = 1.0 - 0.04 * math.sin(p * math.pi)
    elif beat_t < 0.42:
        p = (beat_t - 0.28) / 0.14
        scale = 1.0 + 0.12 * math.sin(p * math.pi)
    else:
        scale = 1.0

    cr.save()
    target_size = H * 0.56
    base_scale = min(target_size / {vb_w}, target_size / {vb_h})
    cr.translate(W / 2, H / 2)
    cr.scale(base_scale, base_scale)
    cr.translate(-({vb_min_x} + {vb_w} / 2), -({vb_min_y} + {vb_h} / 2))

    for k in range({layer_count}):
        draw_fn = _layers[k]
        # Beat cutout/inner group like #inner-group; if single-layer icon, beat layer 0
        layer_scale = scale if (k > 0 or {layer_count} == 1) else 1.0
        draw_fn(cr, alpha=1.0, scale=layer_scale)

    cr.restore()
"""

    elif preset == "float_tilt":
        render_logic = f"""
    # ── Preset: Playful Float & 3D Tilt ──
    cycle = 2.6 / {spd:.2f}
    loop_t = (t % cycle) / cycle
    levitation = -22.0 * math.sin(loop_t * 2.0 * math.pi)
    tilt_yaw = 0.07 * math.sin(loop_t * 2.0 * math.pi)
    tilt_pitch = 0.04 * math.cos(loop_t * 2.0 * math.pi)
    inner_scale = 1.0 + 0.08 * (0.5 - 0.5 * math.cos(loop_t * 4.0 * math.pi))

    cr.save()
    target_size = H * 0.56
    base_scale = min(target_size / {vb_w}, target_size / {vb_h})
    cr.translate(W / 2, H / 2 + levitation)

    tilt_matrix = cairo.Matrix(1.0, tilt_pitch, tilt_yaw, 1.0, 0, 0)
    cr.transform(tilt_matrix)
    cr.scale(base_scale, base_scale)
    cr.translate(-({vb_min_x} + {vb_w} / 2), -({vb_min_y} + {vb_h} / 2))

    for k in range({layer_count}):
        draw_fn = _layers[k]
        draw_fn(cr, alpha=1.0, scale=(inner_scale if k > 0 else 1.0))

    cr.restore()
"""

    elif preset == "stroke_draw":
        render_logic = f"""
    # ── Preset: Vector Stroke Reveal Loop ──
    cycle = 3.2 / {spd:.2f}
    loop_t = (t % cycle) / cycle

    cr.save()
    target_size = H * 0.56
    base_scale = min(target_size / {vb_w}, target_size / {vb_h})
    cr.translate(W / 2, H / 2)
    cr.scale(base_scale, base_scale)
    cr.translate(-({vb_min_x} + {vb_w} / 2), -({vb_min_y} + {vb_h} / 2))

    for k in range({layer_count}):
        draw_fn = _layers[k]
        phase = (loop_t - k * 0.045) % 1.0
        if phase < 0.45:
            draw_p = phase / 0.45
            f_alpha = 0.0
        elif phase < 0.65:
            draw_p = 1.0
            f_alpha = (phase - 0.45) / 0.20
        elif phase < 0.88:
            draw_p = 1.0
            f_alpha = 1.0
        else:
            draw_p = 1.0 - (phase - 0.88) / 0.12
            f_alpha = 1.0 - (phase - 0.88) / 0.12
        draw_fn(cr, alpha=1.0, stroke_draw=True, draw_progress=max(0.0, min(1.0, draw_p)), fill_alpha=max(0.0, min(1.0, f_alpha)))

    cr.restore()
"""

    else:
        # Default & ai_custom: "stagger_pop" matching msBasePop / msLayerPop (2.8s seamless loop)
        render_logic = f"""
    # ── Preset: Sequential Layer Pop (Staggered Spring) ──
    cycle = 2.8 / {spd:.2f}
    loop_t = (t % cycle) / cycle

    # Primary Base Shape Pop (msBasePop)
    if loop_t < 0.16:
        p = loop_t / 0.16
        base_scale = 0.82 + 0.24 * math.sin(p * math.pi * 0.5)
        base_alpha = 0.2 + 0.8 * min(1.0, p * 1.5)
    elif loop_t < 0.24:
        p = (loop_t - 0.16) / 0.08
        base_scale = 1.06 - 0.06 * p
        base_alpha = 1.0
    elif loop_t < 0.88:
        breathe = (loop_t - 0.24) / 0.64
        base_scale = 1.0 + 0.018 * math.sin(breathe * 2.0 * math.pi)
        base_alpha = 1.0
    else:
        p = (loop_t - 0.88) / 0.12
        base_scale = 1.0 - 0.18 * p
        base_alpha = 1.0 - 0.8 * p

    cr.save()
    target_size = H * 0.56
    global_scale = min(target_size / {vb_w}, target_size / {vb_h})
    cr.translate(W / 2, H / 2)
    cr.scale(global_scale, global_scale)
    cr.translate(-({vb_min_x} + {vb_w} / 2), -({vb_min_y} + {vb_h} / 2))

    for k in range({layer_count}):
        draw_fn = _layers[k]
        if k == 0:
            draw_fn(cr, alpha=base_alpha, scale=base_scale)
        else:
            delay = min(0.28, 0.05 * k)
            lt = (loop_t - delay) % 1.0
            if lt < 0.10:
                continue
            elif lt < 0.26:
                p = (lt - 0.10) / 0.16
                inner_scale = 1.22 * math.sin(p * math.pi * 0.5)
                inner_alpha = min(1.0, p * 2.2)
            elif lt < 0.35:
                p = (lt - 0.26) / 0.09
                inner_scale = 1.22 - 0.22 * p
                inner_alpha = 1.0
            elif lt < 0.86:
                inner_scale = 1.0 + 0.02 * math.sin((lt - 0.35) * 4.0 * math.pi)
                inner_alpha = 1.0
            else:
                p = (lt - 0.86) / 0.14
                inner_scale = max(0.02, 1.0 - p)
                inner_alpha = max(0.0, 1.0 - p)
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
    speed: float = 1.0,
    api_key: Optional[str] = None,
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
        speed=speed,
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
    ai_meta = ai_direct_icon(svg_text, name_hint=name_hint, api_key=api_key, model=model)

    return {
        "success": True,
        "script_path": script_path,
        "code": code,
        "metadata": meta,
        "ai_metadata": ai_meta,
        "model_used": ai_meta.get("model_used"),
        "requested_model": ai_meta.get("requested_model"),
        "fallback_used": bool(ai_meta.get("fallback_used", False)),
        "fallback_reason": ai_meta.get("fallback_reason") or ai_meta.get("warning") or "",
        "layers_count": rig_res.get("layers_count"),
        "preset": preset,
        "backdrop": backdrop,
        "primary_color": primary_color,
        "secondary_color": secondary_color,
    }
