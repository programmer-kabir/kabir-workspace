"""
desktop/svg_animator.py
=======================
SVG Vector Motion Engine for RenderPy.
Parses SVG graphics into vector geometry and generates high-performance,
cinematic PyCairo animation scripts with 4 Motion Presets and AI-powered custom motion.
"""
from __future__ import annotations

import ast
import cairo
import io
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


# ── Color Utilities ───────────────────────────────────────────────────────────

COLOR_NAMES: Dict[str, Tuple[float, float, float, float]] = {
    "black": (0.0, 0.0, 0.0, 1.0),
    "white": (1.0, 1.0, 1.0, 1.0),
    "red": (1.0, 0.0, 0.0, 1.0),
    "green": (0.0, 0.7, 0.0, 1.0),
    "blue": (0.0, 0.4, 1.0, 1.0),
    "yellow": (1.0, 0.9, 0.0, 1.0),
    "cyan": (0.0, 0.9, 1.0, 1.0),
    "magenta": (1.0, 0.0, 0.9, 1.0),
    "silver": (0.75, 0.75, 0.75, 1.0),
    "gray": (0.5, 0.5, 0.5, 1.0),
    "grey": (0.5, 0.5, 0.5, 1.0),
    "orange": (1.0, 0.5, 0.0, 1.0),
    "purple": (0.6, 0.2, 0.8, 1.0),
    "pink": (1.0, 0.4, 0.7, 1.0),
    "gold": (1.0, 0.84, 0.0, 1.0),
    "transparent": (0.0, 0.0, 0.0, 0.0),
    "none": (0.0, 0.0, 0.0, 0.0),
}


def parse_color(c_str: Optional[str], default: Tuple[float, float, float, float] = (1.0, 1.0, 1.0, 1.0)) -> Tuple[float, float, float, float]:
    """Parse hex, rgb, rgba, or named CSS color string to (r, g, b, a) float tuple."""
    if not c_str:
        return default
    c_str = c_str.strip().lower()
    if c_str == "none" or c_str == "transparent":
        return (0.0, 0.0, 0.0, 0.0)

    if c_str in COLOR_NAMES:
        return COLOR_NAMES[c_str]

    if c_str.startswith("#"):
        hex_val = c_str[1:]
        if len(hex_val) == 3:
            r = int(hex_val[0] * 2, 16) / 255.0
            g = int(hex_val[1] * 2, 16) / 255.0
            b = int(hex_val[2] * 2, 16) / 255.0
            return (r, g, b, 1.0)
        elif len(hex_val) == 6:
            r = int(hex_val[0:2], 16) / 255.0
            g = int(hex_val[2:4], 16) / 255.0
            b = int(hex_val[4:6], 16) / 255.0
            return (r, g, b, 1.0)
        elif len(hex_val) == 8:
            r = int(hex_val[0:2], 16) / 255.0
            g = int(hex_val[2:4], 16) / 255.0
            b = int(hex_val[4:6], 16) / 255.0
            a = int(hex_val[6:8], 16) / 255.0
            return (r, g, b, a)

    # rgb(r, g, b) or rgba(r, g, b, a)
    m = re.match(r"rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)", c_str)
    if m:
        r = min(255, int(m.group(1))) / 255.0
        g = min(255, int(m.group(2))) / 255.0
        b = min(255, int(m.group(3))) / 255.0
        a = float(m.group(4)) if m.group(4) is not None else 1.0
        return (r, g, b, min(1.0, max(0.0, a)))

    return default


# ── SVG Arc to Bézier Decomposition ──────────────────────────────────────────

def arc_to_beziers(x1: float, y1: float, rx: float, ry: float, phi_deg: float,
                   fa: float, fs: float, x2: float, y2: float) -> List[Tuple[str, Tuple[float, ...]]]:
    """Convert an SVG elliptical arc into cubic Bézier curve segments."""
    if x1 == x2 and y1 == y2:
        return []
    rx, ry = abs(rx), abs(ry)
    if rx == 0 or ry == 0:
        return [("line_to", (x2, y2))]

    phi = math.radians(phi_deg % 360)
    cos_phi = math.cos(phi)
    sin_phi = math.sin(phi)

    dx = (x1 - x2) / 2.0
    dy = (y1 - y2) / 2.0
    x1p = cos_phi * dx + sin_phi * dy
    y1p = -sin_phi * dx + cos_phi * dy

    cr = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
    if cr > 1.0:
        s = math.sqrt(cr)
        rx *= s
        ry *= s

    sign = -1.0 if fa == fs else 1.0
    sq = ((rx * rx * ry * ry) - (rx * rx * y1p * y1p) - (ry * ry * x1p * x1p)) / \
         ((rx * rx * y1p * y1p) + (ry * ry * x1p * x1p))
    sq = max(0.0, sq)
    coef = sign * math.sqrt(sq)
    cxp = coef * ((rx * y1p) / ry)
    cyp = coef * (-(ry * x1p) / rx)

    cx = cos_phi * cxp - sin_phi * cyp + (x1 + x2) / 2.0
    cy = sin_phi * cxp + cos_phi * cyp + (y1 + y2) / 2.0

    def vec_angle(ux: float, uy: float, vx: float, vy: float) -> float:
        dot = ux * vx + uy * vy
        l = math.sqrt(ux * ux + uy * uy) * math.sqrt(vx * vx + vy * vy)
        if l == 0:
            return 0.0
        val = max(-1.0, min(1.0, dot / l))
        ang = math.acos(val)
        return -ang if (ux * vy - uy * vx) < 0 else ang

    ux = (x1p - cxp) / rx
    uy = (y1p - cyp) / ry
    vx = (-x1p - cxp) / rx
    vy = (-y1p - cyp) / ry

    theta1 = vec_angle(1, 0, ux, uy)
    dtheta = vec_angle(ux, uy, vx, vy)

    if not fs and dtheta > 0:
        dtheta -= 2.0 * math.pi
    elif fs and dtheta < 0:
        dtheta += 2.0 * math.pi

    num_segs = max(1, int(math.ceil(abs(dtheta) / (math.pi / 2.0))))
    delta = dtheta / num_segs

    beziers = []
    th = theta1
    cur_x, cur_y = x1, y1

    for _ in range(num_segs):
        sin_th = math.sin(th)
        cos_th = math.cos(th)
        sin_th2 = math.sin(th + delta)
        cos_th2 = math.cos(th + delta)

        dx1 = cos_phi * (-rx * sin_th) - sin_phi * (ry * cos_th)
        dy1 = sin_phi * (-rx * sin_th) + cos_phi * (ry * cos_th)
        dx2 = cos_phi * (-rx * sin_th2) - sin_phi * (ry * cos_th2)
        dy2 = sin_phi * (-rx * sin_th2) + cos_phi * (ry * cos_th2)

        ep_x = cos_phi * (rx * cos_th2) - sin_phi * (ry * sin_th2) + cx
        ep_y = sin_phi * (rx * cos_th2) + cos_phi * (ry * sin_th2) + cy

        cp1_x = cur_x + dx1 * (delta / 3.0)
        cp1_y = cur_y + dy1 * (delta / 3.0)
        cp2_x = ep_x - dx2 * (delta / 3.0)
        cp2_y = ep_y - dy2 * (delta / 3.0)

        beziers.append(("curve_to", (cp1_x, cp1_y, cp2_x, cp2_y, ep_x, ep_y)))
        cur_x, cur_y = ep_x, ep_y
        th += delta

    return beziers


# ── SVG Path Tokenizer & Cairo Call Generator ────────────────────────────────

def parse_svg_path(d_str: str) -> List[Tuple[str, Tuple[float, ...]]]:
    """Parse an SVG `d` attribute into pure PyCairo drawing command tuples."""
    if not d_str:
        return []

    token_pattern = re.compile(r"([a-zA-Z])|([-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?)")
    tokens: List[Any] = []
    for match in token_pattern.finditer(d_str):
        cmd, num = match.groups()
        if cmd:
            tokens.append(cmd)
        elif num:
            try:
                tokens.append(float(num))
            except ValueError:
                pass

    calls: List[Tuple[str, Tuple[float, ...]]] = []
    idx = 0
    n = len(tokens)
    curr_x, curr_y = 0.0, 0.0
    start_x, start_y = 0.0, 0.0
    last_cmd: Optional[str] = None
    last_cp: Optional[Tuple[float, float]] = None

    while idx < n:
        item = tokens[idx]
        if isinstance(item, str):
            cmd = item
            idx += 1
        else:
            if last_cmd in ("M", "m"):
                cmd = "L" if last_cmd == "M" else "l"
            else:
                cmd = last_cmd or "L"

        if cmd == "M":
            if idx + 1 >= n:
                break
            x, y = float(tokens[idx]), float(tokens[idx + 1])
            idx += 2
            curr_x, curr_y = x, y
            start_x, start_y = x, y
            calls.append(("move_to", (round(x, 3), round(y, 3))))
            last_cmd = "M"
        elif cmd == "m":
            if idx + 1 >= n:
                break
            dx, dy = float(tokens[idx]), float(tokens[idx + 1])
            idx += 2
            curr_x += dx
            curr_y += dy
            start_x, start_y = curr_x, curr_y
            calls.append(("move_to", (round(curr_x, 3), round(curr_y, 3))))
            last_cmd = "m"
        elif cmd == "L":
            if idx + 1 >= n:
                break
            x, y = float(tokens[idx]), float(tokens[idx + 1])
            idx += 2
            curr_x, curr_y = x, y
            calls.append(("line_to", (round(x, 3), round(y, 3))))
            last_cmd = "L"
        elif cmd == "l":
            if idx + 1 >= n:
                break
            dx, dy = float(tokens[idx]), float(tokens[idx + 1])
            idx += 2
            curr_x += dx
            curr_y += dy
            calls.append(("line_to", (round(curr_x, 3), round(curr_y, 3))))
            last_cmd = "l"
        elif cmd == "H":
            if idx >= n:
                break
            x = float(tokens[idx])
            idx += 1
            curr_x = x
            calls.append(("line_to", (round(curr_x, 3), round(curr_y, 3))))
            last_cmd = "H"
        elif cmd == "h":
            if idx >= n:
                break
            dx = float(tokens[idx])
            idx += 1
            curr_x += dx
            calls.append(("line_to", (round(curr_x, 3), round(curr_y, 3))))
            last_cmd = "h"
        elif cmd == "V":
            if idx >= n:
                break
            y = float(tokens[idx])
            idx += 1
            curr_y = y
            calls.append(("line_to", (round(curr_x, 3), round(curr_y, 3))))
            last_cmd = "V"
        elif cmd == "v":
            if idx >= n:
                break
            dy = float(tokens[idx])
            idx += 1
            curr_y += dy
            calls.append(("line_to", (round(curr_x, 3), round(curr_y, 3))))
            last_cmd = "v"
        elif cmd == "C":
            if idx + 5 >= n:
                break
            x1, y1, x2, y2, x, y = [float(tokens[idx + k]) for k in range(6)]
            idx += 6
            calls.append(("curve_to", (round(x1, 3), round(y1, 3), round(x2, 3), round(y2, 3), round(x, 3), round(y, 3))))
            last_cp = (x2, y2)
            curr_x, curr_y = x, y
            last_cmd = "C"
        elif cmd == "c":
            if idx + 5 >= n:
                break
            dx1, dy1, dx2, dy2, dx, dy = [float(tokens[idx + k]) for k in range(6)]
            idx += 6
            x1, y1 = curr_x + dx1, curr_y + dy1
            x2, y2 = curr_x + dx2, curr_y + dy2
            x, y = curr_x + dx, curr_y + dy
            calls.append(("curve_to", (round(x1, 3), round(y1, 3), round(x2, 3), round(y2, 3), round(x, 3), round(y, 3))))
            last_cp = (x2, y2)
            curr_x, curr_y = x, y
            last_cmd = "c"
        elif cmd == "S":
            if idx + 3 >= n:
                break
            x2, y2, x, y = [float(tokens[idx + k]) for k in range(4)]
            idx += 4
            if last_cmd in ("C", "c", "S", "s") and last_cp:
                x1 = 2.0 * curr_x - last_cp[0]
                y1 = 2.0 * curr_y - last_cp[1]
            else:
                x1, y1 = curr_x, curr_y
            calls.append(("curve_to", (round(x1, 3), round(y1, 3), round(x2, 3), round(y2, 3), round(x, 3), round(y, 3))))
            last_cp = (x2, y2)
            curr_x, curr_y = x, y
            last_cmd = "S"
        elif cmd == "s":
            if idx + 3 >= n:
                break
            dx2, dy2, dx, dy = [float(tokens[idx + k]) for k in range(4)]
            idx += 4
            x2, y2 = curr_x + dx2, curr_y + dy2
            x, y = curr_x + dx, curr_y + dy
            if last_cmd in ("C", "c", "S", "s") and last_cp:
                x1 = 2.0 * curr_x - last_cp[0]
                y1 = 2.0 * curr_y - last_cp[1]
            else:
                x1, y1 = curr_x, curr_y
            calls.append(("curve_to", (round(x1, 3), round(y1, 3), round(x2, 3), round(y2, 3), round(x, 3), round(y, 3))))
            last_cp = (x2, y2)
            curr_x, curr_y = x, y
            last_cmd = "s"
        elif cmd == "Q":
            if idx + 3 >= n:
                break
            qx, qy, x, y = [float(tokens[idx + k]) for k in range(4)]
            idx += 4
            c1x = curr_x + 2.0 / 3.0 * (qx - curr_x)
            c1y = curr_y + 2.0 / 3.0 * (qy - curr_y)
            c2x = x + 2.0 / 3.0 * (qx - x)
            c2y = y + 2.0 / 3.0 * (qy - y)
            calls.append(("curve_to", (round(c1x, 3), round(c1y, 3), round(c2x, 3), round(c2y, 3), round(x, 3), round(y, 3))))
            last_cp = (qx, qy)
            curr_x, curr_y = x, y
            last_cmd = "Q"
        elif cmd == "q":
            if idx + 3 >= n:
                break
            dqx, dqy, dx, dy = [float(tokens[idx + k]) for k in range(4)]
            idx += 4
            qx, qy = curr_x + dqx, curr_y + dqy
            x, y = curr_x + dx, curr_y + dy
            c1x = curr_x + 2.0 / 3.0 * (qx - curr_x)
            c1y = curr_y + 2.0 / 3.0 * (qy - curr_y)
            c2x = x + 2.0 / 3.0 * (qx - x)
            c2y = y + 2.0 / 3.0 * (qy - y)
            calls.append(("curve_to", (round(c1x, 3), round(c1y, 3), round(c2x, 3), round(c2y, 3), round(x, 3), round(y, 3))))
            last_cp = (qx, qy)
            curr_x, curr_y = x, y
            last_cmd = "q"
        elif cmd == "A":
            if idx + 6 >= n:
                break
            rx, ry, rot, fa, fs, x, y = [float(tokens[idx + k]) for k in range(7)]
            idx += 7
            beziers = arc_to_beziers(curr_x, curr_y, rx, ry, rot, fa, fs, x, y)
            for b_cmd, b_args in beziers:
                rounded_args = tuple(round(v, 3) for v in b_args)
                calls.append((b_cmd, rounded_args))
            curr_x, curr_y = x, y
            last_cmd = "A"
        elif cmd == "a":
            if idx + 6 >= n:
                break
            rx, ry, rot, fa, fs, dx, dy = [float(tokens[idx + k]) for k in range(7)]
            idx += 7
            x, y = curr_x + dx, curr_y + dy
            beziers = arc_to_beziers(curr_x, curr_y, rx, ry, rot, fa, fs, x, y)
            for b_cmd, b_args in beziers:
                rounded_args = tuple(round(v, 3) for v in b_args)
                calls.append((b_cmd, rounded_args))
            curr_x, curr_y = x, y
            last_cmd = "a"
        elif cmd in ("Z", "z"):
            calls.append(("close_path", ()))
            curr_x, curr_y = start_x, start_y
            last_cmd = "Z"
        else:
            idx += 1

    return calls


# ── SVG Document Parser ───────────────────────────────────────────────────────

def _extract_css_classes(root: ET.Element) -> Dict[str, Dict[str, str]]:
    """Extract `.class { fill:...; stroke:...; }` rules from <style> tags."""
    class_map: Dict[str, Dict[str, str]] = {}
    for elem in root.iter():
        tag = elem.tag.split("}")[-1].lower()
        if tag == "style" and elem.text:
            for match in re.finditer(r"\.([a-zA-Z0-9_-]+)\s*\{([^}]*)\}", elem.text):
                cls_name = match.group(1).strip().lower()
                props: Dict[str, str] = {}
                for item in match.group(2).split(";"):
                    if ":" in item:
                        k, v = item.split(":", 1)
                        props[k.strip().lower()] = v.strip()
                if props:
                    class_map[cls_name] = props
    return class_map


def _extract_style(
    elem: ET.Element,
    inherited_style: Dict[str, Any],
    class_map: Optional[Dict[str, Dict[str, str]]] = None,
) -> Dict[str, Any]:
    """Extract merged styles from inherited, <style> classes, attributes, and inline style."""
    style = dict(inherited_style)

    if class_map:
        cls_attr = (elem.get("class") or "").strip().lower()
        for cls in cls_attr.split():
            if cls in class_map:
                style.update(class_map[cls])

    # 1. Attributes
    for attr in ("fill", "stroke", "stroke-width", "opacity", "fill-opacity", "stroke-opacity", "stroke-linecap", "stroke-linejoin"):
        val = elem.get(attr)
        if val is not None:
            style[attr] = val.strip()

    # 2. Inline style attribute e.g. "fill:#ff0000; stroke:black;"
    style_attr = elem.get("style", "")
    if style_attr:
        for item in style_attr.split(";"):
            item = item.strip()
            if ":" in item:
                k, v = item.split(":", 1)
                style[k.strip().lower()] = v.strip()

    return style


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


def _rounded_rect_calls(x: float, y: float, w: float, h: float, rx: float, ry: float) -> List[Tuple[str, Tuple[float, ...]]]:
    """Convert <rect> (with optional rx/ry rounded corners) into PyCairo path calls."""
    rx = max(0.0, min(rx, w * 0.5))
    ry = max(0.0, min(ry if ry > 0 else rx, h * 0.5))
    if rx <= 0.01 and ry <= 0.01:
        return [
            ("move_to", (x, y)),
            ("line_to", (x + w, y)),
            ("line_to", (x + w, y + h)),
            ("line_to", (x, y + h)),
            ("close_path", ()),
        ]
    r = min(rx, ry) if ry > 0 else rx
    return [
        ("move_to", (x + r, y)),
        ("line_to", (x + w - r, y)),
        ("arc", (x + w - r, y + r, r, -math.pi / 2.0, 0.0)),
        ("line_to", (x + w, y + h - r)),
        ("arc", (x + w - r, y + h - r, r, 0.0, math.pi / 2.0)),
        ("line_to", (x + r, y + h)),
        ("arc", (x + r, y + h - r, r, math.pi / 2.0, math.pi)),
        ("line_to", (x, y + r)),
        ("arc", (x + r, y + r, r, math.pi, 1.5 * math.pi)),
        ("close_path", ()),
    ]


def parse_svg_document(svg_text: str) -> Dict[str, Any]:
    """Parse complete SVG XML into structured vector geometry elements."""
    clean_svg = svg_text.strip()
    if clean_svg.startswith("<?xml"):
        clean_svg = re.sub(r"<\?xml[^>]*\?>", "", clean_svg).strip()

    try:
        root = ET.fromstring(clean_svg)
    except Exception as e:
        return {"success": False, "error": f"Invalid SVG XML: {str(e)}"}

    # Extract viewBox or width/height
    view_box = root.get("viewBox") or root.get("viewbox")
    vb_min_x, vb_min_y, vb_w, vb_h = 0.0, 0.0, 800.0, 600.0

    if view_box:
        parts = [float(p) for p in re.split(r"[\s,]+", view_box.strip()) if p]
        if len(parts) >= 4:
            vb_min_x, vb_min_y, vb_w, vb_h = parts[0], parts[1], parts[2], parts[3]
    else:
        w_str = root.get("width", "800")
        h_str = root.get("height", "600")
        w_val = float(re.sub(r"[^\d.]", "", w_str) or "800")
        h_val = float(re.sub(r"[^\d.]", "", h_str) or "600")
        vb_w, vb_h = w_val, h_val

    class_map = _extract_css_classes(root)
    elements: List[Dict[str, Any]] = []
    palette_set = set()

    def walk_tree(node: ET.Element, current_style: Dict[str, Any]):
        tag = node.tag.split("}")[-1].lower()
        if tag in ("defs", "clippath", "mask", "style"):
            return
        node_style = _extract_style(node, current_style, class_map)

        if tag == "path":
            d = node.get("d", "").strip()
            if d:
                calls = parse_svg_path(d)
                if calls:
                    fill = node_style.get("fill", "black")
                    stroke = node_style.get("stroke", "none")
                    stroke_w = float(re.sub(r"[^\d.]", "", node_style.get("stroke-width", "1")) or "1")
                    opacity = float(node_style.get("opacity", "1.0"))
                    fill_op = float(node_style.get("fill-opacity", "1.0")) * opacity

                    elements.append({
                        "type": "path",
                        "calls": calls,
                        "fill": fill,
                        "stroke": stroke,
                        "stroke_width": stroke_w,
                        "fill_color": parse_color(fill, (1.0, 1.0, 1.0, fill_op)),
                        "stroke_color": parse_color(stroke, (0.0, 0.0, 0.0, 0.0)),
                    })
                    if fill != "none":
                        palette_set.add(fill)
                    if stroke != "none":
                        palette_set.add(stroke)

        elif tag == "rect":
            x = float(node.get("x", "0"))
            y = float(node.get("y", "0"))
            w = float(node.get("width", "0"))
            h = float(node.get("height", "0"))
            rx = float(node.get("rx", "0") or "0")
            ry = float(node.get("ry", str(rx)) or str(rx))
            if w > 0 and h > 0:
                calls = _rounded_rect_calls(x, y, w, h, rx, ry)
                fill = node_style.get("fill", "black")
                stroke = node_style.get("stroke", "none")
                stroke_w = float(re.sub(r"[^\d.]", "", node_style.get("stroke-width", "1")) or "1")
                elements.append({
                    "type": "rect",
                    "calls": calls,
                    "fill": fill,
                    "stroke": stroke,
                    "stroke_width": stroke_w,
                    "fill_color": parse_color(fill),
                    "stroke_color": parse_color(stroke, (0.0, 0.0, 0.0, 0.0)),
                })
                if fill != "none":
                    palette_set.add(fill)
                if stroke != "none":
                    palette_set.add(stroke)

        elif tag == "circle":
            cx = float(node.get("cx", "0"))
            cy = float(node.get("cy", "0"))
            r = float(node.get("r", "0"))
            if r > 0:
                calls = [("arc", (cx, cy, r, 0.0, 2.0 * math.pi))]
                fill = node_style.get("fill", "black")
                stroke = node_style.get("stroke", "none")
                stroke_w = float(re.sub(r"[^\d.]", "", node_style.get("stroke-width", "1")) or "1")
                elements.append({
                    "type": "circle",
                    "calls": calls,
                    "fill": fill,
                    "stroke": stroke,
                    "stroke_width": stroke_w,
                    "fill_color": parse_color(fill),
                    "stroke_color": parse_color(stroke, (0.0, 0.0, 0.0, 0.0)),
                })
                if fill != "none":
                    palette_set.add(fill)
                if stroke != "none":
                    palette_set.add(stroke)

        elif tag == "ellipse":
            cx = float(node.get("cx", "0"))
            cy = float(node.get("cy", "0"))
            rx = float(node.get("rx", "0"))
            ry = float(node.get("ry", "0"))
            if rx > 0 and ry > 0:
                kappa = 0.5522847498
                ox = rx * kappa
                oy = ry * kappa
                calls = [
                    ("move_to", (cx - rx, cy)),
                    ("curve_to", (cx - rx, cy - oy, cx - ox, cy - ry, cx, cy - ry)),
                    ("curve_to", (cx + ox, cy - ry, cx + rx, cy - oy, cx + rx, cy)),
                    ("curve_to", (cx + rx, cy + oy, cx + ox, cy + ry, cx, cy + ry)),
                    ("curve_to", (cx - ox, cy + ry, cx - rx, cy + oy, cx - rx, cy)),
                    ("close_path", ()),
                ]
                fill = node_style.get("fill", "black")
                stroke = node_style.get("stroke", "none")
                stroke_w = float(re.sub(r"[^\d.]", "", node_style.get("stroke-width", "1")) or "1")
                elements.append({
                    "type": "ellipse",
                    "calls": calls,
                    "fill": fill,
                    "stroke": stroke,
                    "stroke_width": stroke_w,
                    "fill_color": parse_color(fill),
                    "stroke_color": parse_color(stroke, (0.0, 0.0, 0.0, 0.0)),
                })
                if fill != "none":
                    palette_set.add(fill)

        elif tag in ("polygon", "polyline"):
            pts_str = node.get("points", "").strip()
            if pts_str:
                raw_nums = [float(p) for p in re.split(r"[\s,]+", pts_str) if p]
                if len(raw_nums) >= 4:
                    calls = [("move_to", (raw_nums[0], raw_nums[1]))]
                    for k in range(2, len(raw_nums) - 1, 2):
                        calls.append(("line_to", (raw_nums[k], raw_nums[k + 1])))
                    if tag == "polygon":
                        calls.append(("close_path", ()))
                    fill = node_style.get("fill", "black") if tag == "polygon" else "none"
                    stroke = node_style.get("stroke", "black" if tag == "polyline" else "none")
                    stroke_w = float(re.sub(r"[^\d.]", "", node_style.get("stroke-width", "1")) or "1")
                    elements.append({
                        "type": tag,
                        "calls": calls,
                        "fill": fill,
                        "stroke": stroke,
                        "stroke_width": stroke_w,
                        "fill_color": parse_color(fill),
                        "stroke_color": parse_color(stroke, (0.0, 0.0, 0.0, 0.0)),
                    })
                    if fill != "none":
                        palette_set.add(fill)
                    if stroke != "none":
                        palette_set.add(stroke)

        elif tag == "line":
            x1 = float(node.get("x1", "0"))
            y1 = float(node.get("y1", "0"))
            x2 = float(node.get("x2", "0"))
            y2 = float(node.get("y2", "0"))
            calls = [("move_to", (x1, y1)), ("line_to", (x2, y2))]
            stroke = node_style.get("stroke", "black")
            stroke_w = float(re.sub(r"[^\d.]", "", node_style.get("stroke-width", "1")) or "1")
            elements.append({
                "type": "line",
                "calls": calls,
                "fill": "none",
                "stroke": stroke,
                "stroke_width": stroke_w,
                "fill_color": (0.0, 0.0, 0.0, 0.0),
                "stroke_color": parse_color(stroke, (0.0, 0.0, 0.0, 1.0)),
            })
            if stroke != "none":
                palette_set.add(stroke)

        for child in node:
            walk_tree(child, node_style)

    default_root_style = {
        "fill": "black",
        "stroke": "none",
        "stroke-width": "1",
        "opacity": "1.0",
        "fill-opacity": "1.0",
        "stroke-opacity": "1.0",
    }
    walk_tree(root, default_root_style)

    total_path_len = 0.0
    for el in elements:
        el_len = 0.0
        cur_x, cur_y = 0.0, 0.0
        for cmd, args in el["calls"]:
            if cmd == "move_to":
                cur_x, cur_y = args[0], args[1]
            elif cmd == "line_to":
                dx = args[0] - cur_x
                dy = args[1] - cur_y
                el_len += math.hypot(dx, dy)
                cur_x, cur_y = args[0], args[1]
            elif cmd == "curve_to":
                p0 = (cur_x, cur_y)
                p1 = (args[0], args[1])
                p2 = (args[2], args[3])
                p3 = (args[4], args[5])
                chord = math.hypot(p3[0] - p0[0], p3[1] - p0[1])
                poly = (math.hypot(p1[0] - p0[0], p1[1] - p0[1]) +
                        math.hypot(p2[0] - p1[0], p2[1] - p1[1]) +
                        math.hypot(p3[0] - p2[0], p3[1] - p2[1]))
                el_len += (chord + poly) / 2.0
                cur_x, cur_y = p3[0], p3[1]
            elif cmd == "arc":
                el_len += 2.0 * math.pi * args[2]
        bx1, by1, bx2, by2 = _measure_calls_bounds(el["calls"])
        bw = max(1.0, bx2 - bx1)
        bh = max(1.0, by2 - by1)
        el["bbox"] = [round(bx1, 2), round(by1, 2), round(bx2, 2), round(by2, 2)]
        el["center"] = [round((bx1 + bx2) / 2.0, 2), round((by1 + by2) / 2.0, 2)]
        el["area"] = round(bw * bh, 2)
        el["length"] = max(10.0, round(el_len, 2))
        total_path_len += el["length"]

    tight_vb = [vb_min_x, vb_min_y, vb_w, vb_h]
    fit_vb = [vb_min_x, vb_min_y, vb_w, vb_h]
    if elements:
        g_min_x = min(e["bbox"][0] for e in elements)
        g_min_y = min(e["bbox"][1] for e in elements)
        g_max_x = max(e["bbox"][2] for e in elements)
        g_max_y = max(e["bbox"][3] for e in elements)
        tw = max(1.0, g_max_x - g_min_x)
        th = max(1.0, g_max_y - g_min_y)
        pad = max(tw, th) * 0.08
        tight_vb = [round(g_min_x - pad, 1), round(g_min_y - pad, 1), round(tw + pad * 2.0, 1), round(th + pad * 2.0, 1)]

        vb_area = max(1.0, vb_w * vb_h)
        fg_elems = [
            e for idx, e in enumerate(elements)
            if not (idx == 0 and e.get("area", 0.0) > 0.78 * vb_area)
        ] or elements
        f_min_x = min(e["bbox"][0] for e in fg_elems)
        f_min_y = min(e["bbox"][1] for e in fg_elems)
        f_max_x = max(e["bbox"][2] for e in fg_elems)
        f_max_y = max(e["bbox"][3] for e in fg_elems)
        fw = max(1.0, f_max_x - f_min_x)
        fh = max(1.0, f_max_y - f_min_y)
        pad_x = fw * 0.045
        pad_y = fh * 0.045
        fit_vb = [
            round(f_min_x - pad_x, 1),
            round(f_min_y - pad_y, 1),
            round(fw + pad_x * 2.0, 1),
            round(fh + pad_y * 2.0, 1),
        ]

    return {
        "success": True,
        "viewBox": [vb_min_x, vb_min_y, vb_w, vb_h],
        "tight_viewBox": tight_vb,
        "fit_viewBox": fit_vb,
        "elements_count": len(elements),
        "total_path_length": round(total_path_len, 2),
        "palette": list(palette_set)[:12],
        "elements": elements,
    }


# ── Motion Presets Code Generation ───────────────────────────────────────────

def _pick_studio_background(
    elements: List[Dict[str, Any]],
    canvas_bg_color: Optional[Tuple[float, float, float, float]] = None,
) -> Tuple[Tuple[float, float, float], Tuple[float, float, float]]:
    """Choose studio backdrop gradient contrasting nicely with the SVG palette."""
    if canvas_bg_color is not None:
        r0, g0, b0, _ = canvas_bg_color
        return (
            (r0, g0, b0),
            (max(0.0, r0 * 0.90), max(0.0, g0 * 0.93), min(1.0, b0 * 0.98)),
        )

    has_light_or_bright_cards = any(
        el.get("fill_color", (0, 0, 0, 0))[3] > 0.1
        and (
            (el["fill_color"][0] > 0.85 and el["fill_color"][1] > 0.85 and el["fill_color"][2] > 0.85)
            or el["fill_color"][2] > 0.72
        )
        for el in elements
    )
    has_dark_shapes = any(
        el.get("fill_color", (0, 0, 0, 0))[3] > 0.1
        and el["fill_color"][0] < 0.75
        and el["fill_color"][1] < 0.75
        for el in elements
    )
    if has_light_or_bright_cards:
        return ((0.59, 0.72, 1.00), (0.54, 0.68, 0.99))
    if has_dark_shapes:
        return ((0.94, 0.96, 1.00), (0.86, 0.91, 0.99))
    return ((0.09, 0.12, 0.20), (0.04, 0.06, 0.11))


def _hex_to_rgb01(hex_str: Optional[str], fallback: Tuple[float, float, float]) -> Tuple[float, float, float]:
    """Convert hex color string to (r, g, b) floats in [0, 1]."""
    if isinstance(hex_str, (list, tuple)) and len(hex_str) >= 3:
        return (
            max(0.0, min(1.0, float(hex_str[0]))),
            max(0.0, min(1.0, float(hex_str[1]))),
            max(0.0, min(1.0, float(hex_str[2]))),
        )
    if isinstance(hex_str, str) and hex_str.strip().startswith("#"):
        rgba = parse_color(hex_str.strip())
        return (rgba[0], rgba[1], rgba[2])
    return fallback


def _inside_bbox(center: List[float], box: List[float], pad: float = 2.0) -> bool:
    return (
        box[0] - pad <= center[0] <= box[2] + pad
        and box[1] - pad <= center[1] <= box[3] + pad
    )


def _union_bbox(elements: List[Dict[str, Any]], indices: List[int]) -> Tuple[List[float], List[float]]:
    xs1 = [elements[k]["bbox"][0] for k in indices]
    ys1 = [elements[k]["bbox"][1] for k in indices]
    xs2 = [elements[k]["bbox"][2] for k in indices]
    ys2 = [elements[k]["bbox"][3] for k in indices]
    ub = [min(xs1), min(ys1), max(xs2), max(ys2)]
    return ub, [round((ub[0] + ub[2]) * 0.5, 2), round((ub[1] + ub[3]) * 0.5, 2)]


def _classify_ui_scene(
    elements: List[Dict[str, Any]],
    vb_min_x: float,
    vb_min_y: float,
    vb_w: float,
    vb_h: float,
) -> Tuple[List[Dict[str, Any]], Optional[Tuple[float, float, float, float]]]:
    """
    Spatially rig multi-layer SVG illustrations into hierarchical storyboard groups:
      - canvas_bg, blob, main_panel, header_bar, header_dot, search_bar,
        side_badge / side_badge_pulse, grid_card, ambient_dot, item
    Returns (metadata per element, optional custom canvas_bg rgba tuple).
    """
    n = len(elements)
    vb_area = max(1.0, vb_w * vb_h)
    vb_cx = vb_min_x + vb_w * 0.5

    children_counts = [0] * n
    for i in range(n):
        bi = elements[i].get("bbox", [0.0, 0.0, 1.0, 1.0])
        ai = elements[i].get("area", 1.0)
        for j in range(i + 1, n):
            cj = elements[j].get("center", [0.0, 0.0])
            aj = elements[j].get("area", 1.0)
            if aj < ai * 0.92 and _inside_bbox(cj, bi):
                children_counts[i] += 1

    meta: List[Dict[str, Any]] = [
        {
            "role": "item",
            "group": f"item_{idx}",
            "parent_group": None,
            "pivot": list(el.get("center", [vb_cx, vb_min_y + vb_h * 0.5])),
            "delay": 0.0,
            "phase": float(idx % 7) * 0.9,
            "hover_idx": -1,
            "gesture": None,
            "shadow": False,
            "grounded": False,
        }
        for idx, el in enumerate(elements)
    ]

    canvas_bg_color: Optional[Tuple[float, float, float, float]] = None
    assigned = [False] * n

    # 1. Full-canvas rect backdrop
    if n >= 1 and elements[0].get("area", 0.0) > 0.78 * vb_area:
        assigned[0] = True
        meta[0]["role"] = "canvas_bg"
        meta[0]["group"] = "canvas_bg"
        fc0 = elements[0].get("fill_color", (0.58, 0.71, 1.0, 1.0))
        if fc0[3] > 0.1:
            canvas_bg_color = fc0

    # 2. Ground floor oval shadow OR large backdrop organic blob
    for i in range(min(4, n)):
        if assigned[i]:
            continue
        area = elements[i].get("area", 0.0)
        bi = elements[i].get("bbox", [0.0, 0.0, 1.0, 1.0])
        bw = max(1.0, bi[2] - bi[0])
        bh = max(1.0, bi[3] - bi[1])
        cy = elements[i].get("center", [0.0, 0.0])[1]
        if (
            elements[i].get("type") in ("ellipse", "circle", "path")
            and area >= 0.06 * vb_area
            and (bw / bh) >= 2.8
            and cy >= vb_min_y + 0.55 * vb_h
        ):
            assigned[i] = True
            meta[i]["role"] = "ground_shadow"
            meta[i]["group"] = "ground_shadow"
            meta[i]["grounded"] = True
            meta[i]["pivot"] = list(elements[i].get("center", [vb_cx, vb_min_y + vb_h * 0.78]))
            break

    if n >= 6:
        for i in range(min(4, n)):
            if assigned[i]:
                continue
            area = elements[i].get("area", 0.0)
            if area >= 0.30 * vb_area and elements[i].get("type") == "path":
                assigned[i] = True
                meta[i]["role"] = "blob"
                meta[i]["group"] = "backdrop_blob"
                meta[i]["pivot"] = list(elements[i].get("center", [vb_cx, vb_min_y + vb_h * 0.5]))
                break

    # 3. Main central window / primary panel
    main_idx = -1
    main_bbox: Optional[List[float]] = None
    has_device_base = False
    best_main_score = -1.0
    for i in range(n):
        if assigned[i]:
            continue
        area = elements[i].get("area", 0.0)
        if area >= 0.14 * vb_area and children_counts[i] >= 2 and area > best_main_score:
            best_main_score = area
            main_idx = i

    if main_idx >= 0:
        assigned[main_idx] = True
        main_bbox = elements[main_idx]["bbox"]
        main_pivot = list(elements[main_idx].get("center", [vb_cx, vb_min_y + vb_h * 0.5]))
        meta[main_idx]["role"] = "main_panel"
        meta[main_idx]["group"] = "main_window"
        meta[main_idx]["pivot"] = main_pivot
        meta[main_idx]["delay"] = 0.0
        meta[main_idx]["shadow"] = True

        main_w = max(1.0, main_bbox[2] - main_bbox[0])
        main_h = max(1.0, main_bbox[3] - main_bbox[1])
        main_cx = (main_bbox[0] + main_bbox[2]) * 0.5
        main_area = max(1.0, main_w * main_h)

        # 3a-pre. Detect connected device base / keyboard deck directly below main_window
        for i in range(n):
            if assigned[i]:
                continue
            bi = elements[i]["bbox"]
            bw = max(1.0, bi[2] - bi[0])
            el_area = elements[i].get("area", 0.0)
            bcx = (bi[0] + bi[2]) * 0.5
            if (
                el_area >= 0.04 * vb_area
                and bw >= 0.72 * main_w
                and abs(bcx - main_cx) <= 0.18 * main_w
                and (main_bbox[3] - 0.10 * main_h) <= bi[1] <= (main_bbox[3] + 0.12 * main_h)
            ):
                has_device_base = True
                meta[main_idx]["grounded"] = True
                meta[main_idx]["shadow"] = False
                deck_bbox = bi
                assigned[i] = True
                meta[i]["role"] = "chassis_base"
                meta[i]["group"] = "chassis_base"
                meta[i]["parent_group"] = "main_window"
                meta[i]["pivot"] = main_pivot
                meta[i]["grounded"] = True
                meta[i]["delay"] = 0.0
                for j in range(n):
                    if assigned[j]:
                        continue
                    cj = elements[j].get("center", [0.0, 0.0])
                    if _inside_bbox(cj, deck_bbox, pad=6.0) or (
                        cj[1] >= main_bbox[3] - 4.0 and cj[1] <= deck_bbox[3] + 6.0 and deck_bbox[0] - 8.0 <= cj[0] <= deck_bbox[2] + 8.0
                    ):
                        assigned[j] = True
                        meta[j]["role"] = "chassis_base"
                        meta[j]["group"] = "chassis_base"
                        meta[j]["parent_group"] = "main_window"
                        meta[j]["pivot"] = main_pivot
                        meta[j]["grounded"] = True
                        meta[j]["delay"] = 0.0
                break

        # 3a. Detect large inner screen/viewport liner plate & window header bar attached to main_window
        for i in range(main_idx + 1, n):
            if assigned[i]:
                continue
            bi = elements[i]["bbox"]
            bw = max(1.0, bi[2] - bi[0])
            bh = max(1.0, bi[3] - bi[1])
            el_area = elements[i].get("area", 0.0)
            inside_m = _inside_bbox(elements[i]["center"], main_bbox)
            if not inside_m:
                continue

            is_screen_liner = el_area >= 0.24 * main_area and bw >= 0.65 * main_w and bh >= 0.38 * main_h
            is_header = bw >= 0.65 * main_w and bh <= 0.25 * main_h and bi[1] <= main_bbox[1] + 0.20 * main_h
            if is_screen_liner:
                assigned[i] = True
                meta[i]["role"] = "screen_liner"
                meta[i]["group"] = "main_window"
                meta[i]["parent_group"] = None
                meta[i]["pivot"] = main_pivot
                meta[i]["grounded"] = has_device_base
                meta[i]["delay"] = 0.0
                continue
            if is_header:
                assigned[i] = True
                meta[i]["role"] = "header_bar"
                meta[i]["group"] = "window_header"
                meta[i]["parent_group"] = "main_window"
                meta[i]["pivot"] = main_pivot
                meta[i]["grounded"] = has_device_base
                meta[i]["delay"] = 0.0

                dot_rank = 0
                for j in range(i + 1, n):
                    if assigned[j]:
                        continue
                    if _inside_bbox(elements[j]["center"], bi, pad=3.0) and elements[j].get("area", 0.0) < 0.015 * vb_area:
                        assigned[j] = True
                        meta[j]["role"] = "header_dot"
                        meta[j]["group"] = "window_header"
                        meta[j]["parent_group"] = "main_window"
                        meta[j]["pivot"] = main_pivot
                        meta[j]["delay"] = 0.0
                        meta[j]["gesture"] = {"kind": "pop_dot", "delay": 0.015 + dot_rank * 0.012}
                        dot_rank += 1
                break

        # 3b. Detect wide horizontal progress bar track + overlapping fill bar inside main_window
        for i in range(main_idx + 1, n):
            if assigned[i]:
                continue
            bi = elements[i]["bbox"]
            bw = max(1.0, bi[2] - bi[0])
            bh = max(1.0, bi[3] - bi[1])
            if _inside_bbox(elements[i]["center"], main_bbox) and bw >= 4.5 * bh and bw >= 0.24 * main_w and bh <= 0.09 * main_h:
                for j in range(i + 1, n):
                    if assigned[j]:
                        continue
                    bj = elements[j]["bbox"]
                    bw_j = max(1.0, bj[2] - bj[0])
                    bh_j = max(1.0, bj[3] - bj[1])
                    if (
                        abs((bj[1] + bj[3]) * 0.5 - (bi[1] + bi[3]) * 0.5) <= max(4.0, bh * 0.4)
                        and abs(bh_j - bh) <= max(4.0, bh * 0.4)
                        and bj[0] >= bi[0] - 4.0
                        and bj[2] <= bi[2] + 4.0
                        and bw_j < bw * 0.96
                    ):
                        _, bar_piv = _union_bbox(elements, [i, j])
                        assigned[i] = True
                        assigned[j] = True
                        meta[i]["role"] = "progress_bar"
                        meta[i]["group"] = "progress_row"
                        meta[i]["parent_group"] = "main_window"
                        meta[i]["pivot"] = bar_piv
                        meta[i]["delay"] = 0.07
                        meta[j]["role"] = "progress_bar"
                        meta[j]["group"] = "progress_row"
                        meta[j]["parent_group"] = "main_window"
                        meta[j]["pivot"] = bar_piv
                        meta[j]["delay"] = 0.07
                        meta[j]["gesture"] = {"kind": "clip_fill", "direction": "right", "min_frac": 0.16, "max_frac": 0.96}
                        break

    # 4. Containers inside & outside main_window (side badges, search row, screen emblem vs grid cards)
    badge_rank = 0
    control_row_rank = 0
    interior_card_groups: List[Tuple[int, List[int], List[float], float]] = []

    def _boxes_touch_or_overlap(b1: List[float], b2: List[float], seam_tol: float) -> bool:
        ix = min(b1[2], b2[2]) - max(b1[0], b2[0])
        iy = min(b1[3], b2[3]) - max(b1[1], b2[1])
        if ix > 0.5 and iy > 0.5:
            return True
        # Touching two-tone vertical/horizontal split halves (zero overlap, shared edge seam)
        h1, h2 = max(1.0, b1[3] - b1[1]), max(1.0, b2[3] - b2[1])
        w1, w2 = max(1.0, b1[2] - b1[0]), max(1.0, b2[2] - b2[0])
        if ix >= -seam_tol and iy >= min(h1, h2) * 0.45:
            return True
        if iy >= -seam_tol and ix >= min(w1, w2) * 0.45:
            return True
        return False

    def _detect_badge_gestures(
        group_members: List[int],
        container_bbox: List[float],
        container_area: float,
        allow_burst: bool = True,
    ) -> None:
        is_warm_folder = False
        is_teal_shield = False
        burst_target = group_members[0]
        for idx_c in group_members:
            el_c = elements[idx_c]
            if el_c.get("area", 0.0) < 0.22 * container_area:
                continue
            oc = el_c.get("fill_color", (0, 0, 0, 0))
            if oc[3] > 0.2 and oc[0] > 0.72 and oc[1] > 0.40 and oc[2] < 0.42:
                is_warm_folder = True
            if oc[3] > 0.2 and oc[1] > 0.45 and oc[2] > 0.35 and oc[0] < 0.35 and oc[1] >= oc[2] * 0.80:
                is_teal_shield = True
                if el_c.get("area", 0.0) >= elements[burst_target].get("area", 0.0) * 0.8:
                    burst_target = idx_c

        badge_cy = (container_bbox[1] + container_bbox[3]) * 0.5
        if allow_burst and is_teal_shield:
            meta[burst_target]["gesture"] = {"kind": "burst_ring", "start_u": 0.30, "dur_u": 0.28}

        for idx_in_grp, m_idx in enumerate(group_members):
            if m_idx == burst_target and allow_burst and is_teal_shield:
                continue
            el_m = elements[m_idx]
            fc = el_m.get("fill_color", (0, 0, 0, 0))
            sc = el_m.get("stroke_color", (0, 0, 0, 0))
            mb = el_m["bbox"]
            mw = max(1.0, mb[2] - mb[0])
            mh = max(1.0, mb[3] - mb[1])
            m_area = el_m.get("area", 0.0)
            is_stroke_only = fc[3] <= 0.01 and sc[3] > 0.01
            is_white_shape = fc[3] > 0.3 and fc[0] > 0.85 and fc[1] > 0.85 and fc[2] > 0.85
            is_white_stroke = is_stroke_only and sc[3] > 0.3 and sc[0] > 0.80 and sc[1] > 0.80 and sc[2] > 0.80

            # Enclosing plate/circle/cloud for inner upload/download arrow (stroke OR filled contrasting shape)
            enclosing = None
            for cand in group_members:
                if cand == m_idx:
                    continue
                cb = elements[cand]["bbox"]
                cw = max(1.0, cb[2] - cb[0])
                ch = max(1.0, cb[3] - cb[1])
                if (
                    _inside_bbox(el_m["center"], cb, pad=3.0)
                    and cw > mw * 1.15
                    and ch > mh * 1.10
                    and m_area < elements[cand].get("area", 1.0) * 0.62
                ):
                    if enclosing is None or elements[cand].get("area", 1e12) < elements[enclosing].get("area", 1e12):
                        enclosing = cand

            has_contrasting_arrow_shape = False
            if (
                not is_warm_folder
                and idx_in_grp > 0
                and enclosing is not None
                and fc[3] > 0.25
                and el_m.get("type") in ("path", "polygon", "polyline")
            ):
                eb = elements[enclosing]["bbox"]
                ecw = max(1.0, eb[2] - eb[0])
                ech = max(1.0, eb[3] - eb[1])
                enc_cx = (eb[0] + eb[2]) * 0.5
                ef = elements[enclosing].get("fill_color", (0, 0, 0, 0))
                col_diff = abs(fc[0] - ef[0]) + abs(fc[1] - ef[1]) + abs(fc[2] - ef[2])
                if (
                    abs(el_m["center"][0] - enc_cx) <= ecw * 0.24
                    and mh <= ech * 0.88
                    and (mw / mh) <= 1.65
                    and col_diff >= 0.40
                ):
                    has_contrasting_arrow_shape = True

            if (
                is_teal_shield
                and (is_white_shape or is_white_stroke)
                and m_area < 0.35 * container_area
                and mw < (container_bbox[2] - container_bbox[0]) * 0.78
            ):
                meta[m_idx]["gesture"] = {"kind": "stroke_draw", "start_u": 0.24, "dur_u": 0.18}
            elif is_warm_folder and idx_in_grp > 0 and el_m["center"][1] < badge_cy and m_area < 0.72 * container_area and (mw / mh) < 3.5:
                # Cool blue or white paper peeking out of upper folder pocket
                if (fc[2] > fc[0] + 0.12) or is_white_shape:
                    meta[m_idx]["gesture"] = {"kind": "peek_y", "amp": 0.024, "freq": 2.0}
            elif is_stroke_only and enclosing is not None:
                meta[m_idx]["role"] = "side_badge_pulse"
                meta[m_idx]["gesture"] = {"kind": "clipped_rise", "clip_from": enclosing, "freq": 2.0}
            elif is_stroke_only:
                meta[m_idx]["role"] = "side_badge_pulse"
                meta[m_idx]["gesture"] = {"kind": "rise_loop", "amp": 0.025, "freq": 2.0}
            elif enclosing is not None and has_contrasting_arrow_shape:
                meta[m_idx]["role"] = "side_badge_pulse"
                meta[m_idx]["gesture"] = {"kind": "clipped_rise", "clip_from": enclosing, "freq": 2.0}

    seam_tol = max(3.5, 0.008 * vb_w)
    for i in range(n):
        if assigned[i]:
            continue
        area = elements[i].get("area", 0.0)
        bi = elements[i]["bbox"]
        ci = elements[i]["center"]
        inside_main = main_bbox is not None and _inside_bbox(ci, main_bbox)
        straddles_main = (main_bbox is not None) and (
            (bi[0] < main_bbox[0] - 4.0 < bi[2]) or (bi[0] < main_bbox[2] + 4.0 < bi[2])
        )
        if (
            main_bbox is not None
            and not straddles_main
            and 0.0020 * vb_area <= area < 0.18 * vb_area
            and ((bi[0] <= main_bbox[0] + 10.0) or (bi[2] >= main_bbox[2] - 10.0))
        ):
            for k_ext in range(n):
                if assigned[k_ext] or k_ext == i or k_ext == main_idx:
                    continue
                ak = elements[k_ext].get("area", 0.0)
                if ak >= 0.18 * vb_area:
                    continue
                bk = elements[k_ext]["bbox"]
                ck = elements[k_ext]["center"]
                if not _inside_bbox(ck, main_bbox) and _boxes_touch_or_overlap(bi, bk, seam_tol):
                    cand_w = max(bi[2], bk[2]) - min(bi[0], bk[0])
                    cand_h = max(bi[3], bk[3]) - min(bi[1], bk[1])
                    if cand_w <= 0.28 * vb_w and cand_h <= 0.34 * vb_h:
                        straddles_main = True
                        break
        is_outside_main = (
            (main_bbox is not None and (not inside_main or straddles_main))
            or (main_bbox is None and n >= 8 and abs(ci[0] - vb_cx) > 0.25 * vb_w)
        )

        min_container_area = (0.0015 if (inside_main and not straddles_main) else (0.0020 if is_outside_main else 0.007)) * vb_area
        is_bokeh_circle_i = (
            n >= 6
            and elements[i].get("type") == "circle"
            and area < 0.008 * vb_area
            and children_counts[i] == 0
            and (main_bbox is None or not inside_main)
        )
        if is_bokeh_circle_i or not (min_container_area <= area < 0.18 * vb_area):
            continue

        group_members = [i]
        u_box = list(bi)
        if is_outside_main:
            # Iterative proximity+overlap merge keeps two-tone split shields/clouds atomic
            changed = True
            while changed:
                changed = False
                for j in range(n):
                    if assigned[j] or j in group_members or j == main_idx:
                        continue
                    aj = elements[j].get("area", 0.0)
                    if aj >= 0.18 * vb_area:
                        continue
                    bj = elements[j]["bbox"]
                    cj = elements[j]["center"]
                    j_inside = (main_bbox is not None) and _inside_bbox(cj, main_bbox)
                    if n >= 6 and elements[j].get("type") == "circle" and aj < 0.008 * vb_area and children_counts[j] == 0 and not j_inside and not _inside_bbox(cj, u_box, pad=-2.0):
                        continue
                    j_outside = (main_bbox is None) or (not j_inside) or (bj[0] < main_bbox[0] - 4.0) or (bj[2] > main_bbox[2] + 4.0)
                    if not (j_outside or _inside_bbox(cj, u_box, pad=2.0)):
                        continue
                    if _inside_bbox(cj, u_box, pad=2.0) or _boxes_touch_or_overlap(bj, u_box, seam_tol):
                        cand_box = [min(u_box[0], bj[0]), min(u_box[1], bj[1]), max(u_box[2], bj[2]), max(u_box[3], bj[3])]
                        cw = cand_box[2] - cand_box[0]
                        ch = cand_box[3] - cand_box[1]
                        if cw <= 0.28 * vb_w and ch <= 0.34 * vb_h and (cw * ch) <= 0.18 * vb_area:
                            group_members.append(j)
                            u_box = cand_box
                            changed = True
            group_members.sort()
            if len(group_members) >= 2:
                u_box, u_piv = _union_bbox(elements, group_members)
                u_area = max(1.0, (u_box[2] - u_box[0]) * (u_box[3] - u_box[1]))
                delay = 0.12 + badge_rank * 0.045
                phase = 0.4 + badge_rank * 1.6
                grp_name = f"side_badge_{badge_rank}"
                for idx_in_grp, m_idx in enumerate(group_members):
                    assigned[m_idx] = True
                    meta[m_idx]["role"] = "side_badge"
                    meta[m_idx]["group"] = grp_name
                    meta[m_idx]["pivot"] = u_piv
                    meta[m_idx]["delay"] = delay
                    meta[m_idx]["phase"] = phase
                    meta[m_idx]["shadow"] = (idx_in_grp == 0)
                _detect_badge_gestures(group_members, u_box, u_area, allow_burst=True)
                badge_rank += 1
        elif children_counts[i] >= 1:
            for j in range(i + 1, n):
                if assigned[j]:
                    continue
                aj = elements[j].get("area", 0.0)
                cj = elements[j].get("center", [0.0, 0.0])
                if aj < area * 0.92 and _inside_bbox(cj, bi):
                    group_members.append(j)

            bw_i = max(1.0, bi[2] - bi[0])
            bh_i = max(1.0, bi[3] - bi[1])
            row_siblings: List[int] = []
            if inside_main and area < 0.012 * vb_area and main_bbox is not None:
                main_w = max(1.0, main_bbox[2] - main_bbox[0])
                for k in range(max(0, main_idx + 1), n):
                    if assigned[k] or k in group_members or children_counts[k] > 0:
                        continue
                    bk = elements[k]["bbox"]
                    ck = elements[k]["center"]
                    bh_k = max(1.0, bk[3] - bk[1])
                    bw_k = max(1.0, bk[2] - bk[0])
                    h_gap = max(0.0, max(bk[0] - bi[2], bi[0] - bk[2]))
                    if (
                        _inside_bbox(ck, main_bbox)
                        and abs(ck[1] - ci[1]) <= max(10.0, bh_i * 0.45)
                        and abs(bh_k - bh_i) <= max(10.0, bh_i * 0.45)
                        and h_gap <= 0.08 * main_w
                        and bw_k >= bw_i * 0.8
                    ):
                        row_siblings.append(k)

            if row_siblings:
                all_members = sorted(row_siblings + group_members)
                _, row_pivot = _union_bbox(elements, all_members)
                grp_name = f"control_row_{control_row_rank}"
                delay = 0.045 + control_row_rank * 0.03
                for m_idx in all_members:
                    assigned[m_idx] = True
                    is_icon_part = m_idx in group_members and m_idx != i
                    meta[m_idx]["role"] = "search_icon" if is_icon_part else "search_bar"
                    meta[m_idx]["group"] = grp_name
                    meta[m_idx]["parent_group"] = "main_window" if main_idx >= 0 else None
                    meta[m_idx]["pivot"] = row_pivot
                    meta[m_idx]["delay"] = delay
                    if is_icon_part:
                        meta[m_idx]["gesture"] = {"kind": "pulse", "amp": 0.09, "freq": 2.0}
                control_row_rank += 1
            else:
                for m_idx in group_members:
                    assigned[m_idx] = True
                interior_card_groups.append((i, group_members, bi, max(1.0, area)))

    # Distinguish >=3 grid cards vs 1-2 centered hero screen emblems (like Laptop cloud upload icon)
    is_grid = len(interior_card_groups) >= 3
    for card_rank, (root_idx, group_members, bi, card_area) in enumerate(interior_card_groups):
        ci = elements[root_idx]["center"]
        parent_grp = "main_window" if main_idx >= 0 else None
        if is_grid:
            delay = min(0.36, 0.08 + card_rank * 0.028)
            grp_name = f"grid_card_{card_rank}"
            for idx_in_grp, m_idx in enumerate(group_members):
                el_m = elements[m_idx]
                meta[m_idx]["role"] = "grid_card"
                meta[m_idx]["group"] = grp_name
                meta[m_idx]["parent_group"] = parent_grp
                meta[m_idx]["pivot"] = list(ci)
                meta[m_idx]["delay"] = delay
                meta[m_idx]["hover_idx"] = card_rank
                meta[m_idx]["shadow"] = (idx_in_grp == 0)
                if idx_in_grp > 0:
                    fc = el_m.get("fill_color", (0, 0, 0, 0))
                    m_area = el_m.get("area", 0.0)
                    is_warm_folder = fc[3] > 0.2 and fc[0] > 0.78 and fc[1] > 0.50 and fc[2] < 0.45
                    if is_warm_folder and m_area >= 0.05 * card_area:
                        meta[m_idx]["gesture"] = {"kind": "wiggle", "amp": 0.06, "phase": float(card_rank)}
                    elif m_area >= 0.06 * card_area and el_m.get("bbox")[3] < bi[3] - 0.14 * (bi[3] - bi[1]):
                        meta[m_idx]["gesture"] = {"kind": "pulse", "amp": 0.05}
        else:
            # Merge any overlapping two-tone shading/sub-elements overlapping this single screen emblem
            u_emb = list(bi)
            emb_max_w = (main_bbox[2] - main_bbox[0]) * 0.52 if main_bbox is not None else vb_w * 0.42
            changed = True
            while changed:
                changed = False
                for j in range(max(0, main_idx + 1), n):
                    if assigned[j] or j in group_members:
                        continue
                    bj = elements[j]["bbox"]
                    cj = elements[j]["center"]
                    if main_bbox is not None and not _inside_bbox(cj, main_bbox):
                        continue
                    if _boxes_touch_or_overlap(bj, u_emb, seam_tol):
                        cand = [min(u_emb[0], bj[0]), min(u_emb[1], bj[1]), max(u_emb[2], bj[2]), max(u_emb[3], bj[3])]
                        if (cand[2] - cand[0]) <= emb_max_w and (cand[3] - cand[1]) <= emb_max_w:
                            assigned[j] = True
                            group_members.append(j)
                            u_emb = cand
                            changed = True
            group_members.sort()
            u_emb, u_piv = _union_bbox(elements, group_members)
            u_emb_area = max(1.0, (u_emb[2] - u_emb[0]) * (u_emb[3] - u_emb[1]))
            grp_name = f"screen_emblem_{card_rank}"
            delay = 0.06 + card_rank * 0.04
            for idx_in_grp, m_idx in enumerate(group_members):
                meta[m_idx]["role"] = "screen_emblem"
                meta[m_idx]["group"] = grp_name
                meta[m_idx]["parent_group"] = parent_grp
                meta[m_idx]["pivot"] = u_piv
                meta[m_idx]["delay"] = delay
                meta[m_idx]["shadow"] = False
            _detect_badge_gestures(group_members, u_emb, u_emb_area, allow_burst=False)

    # 5. Remaining elements (ambient background/outer dots vs standalone items)
    seq_idx = 0
    for i in range(n):
        if assigned[i]:
            continue
        ci = elements[i]["center"]
        area = elements[i].get("area", 0.0)
        el_type = elements[i].get("type", "")
        is_dot = (
            n >= 6
            and el_type == "circle"
            and area < 0.008 * vb_area
            and (
                (main_idx >= 0 and i < main_idx)
                or (main_bbox is not None and not _inside_bbox(ci, main_bbox))
                or abs(ci[0] - vb_cx) > 0.28 * vb_w
            )
        )
        if is_dot:
            meta[i]["role"] = "ambient_dot"
            meta[i]["group"] = "ambient_particles"
            meta[i]["phase"] = float(i) * 1.15
        else:
            inside_main = main_bbox is not None and _inside_bbox(ci, main_bbox)
            meta[i]["role"] = "item"
            meta[i]["group"] = f"item_{seq_idx}"
            meta[i]["parent_group"] = "main_window" if (inside_main and main_idx >= 0) else None
            meta[i]["delay"] = min(0.36, 0.05 + seq_idx * 0.025)
            seq_idx += 1

    return meta, canvas_bg_color


def _build_default_choreography(parse_res: Dict[str, Any]) -> Dict[str, Any]:
    """Convert structural SVG scene classification into a complete ChoreographyPlan dict."""
    vb = parse_res.get("viewBox", [0.0, 0.0, 800.0, 600.0])
    fit_vb = parse_res.get("fit_viewBox") or vb
    vb_min_x, vb_min_y, vb_w, vb_h = vb[0], vb[1], max(1.0, vb[2]), max(1.0, vb[3])
    elements = parse_res.get("elements", [])
    n = len(elements)

    meta, canvas_bg_color = _classify_ui_scene(elements, vb_min_x, vb_min_y, vb_w, vb_h)
    bg_top, bg_bot = _pick_studio_background(elements, canvas_bg_color)

    has_main_panel = any(m["role"] == "main_panel" for m in meta)

    # Compact vector object enhancement (Rockets, Shields, Crowns, Logos without a UI window)
    if not has_main_panel and n > 0:
        cx_all = fit_vb[0] + fit_vb[2] * 0.5
        cy_all = fit_vb[1] + fit_vb[3] * 0.5
        fit_area = max(1.0, fit_vb[2] * fit_vb[3])
        groups = []
        hero_assigned = False
        for i, el in enumerate(elements):
            role_name = "detail"
            delay = min(0.32, 0.03 + i * 0.04)
            shadow = False
            bob_y = 0.022
            tilt_rot = 0.03
            gestures: Dict[str, Dict[str, Any]] = {}
            fc = el.get("fill_color", (0, 0, 0, 0))
            el_cy = el.get("center", [cx_all, cy_all])[1]
            is_warm_accent = fc[3] > 0.2 and fc[0] > 0.85 and fc[1] > 0.45 and fc[2] < 0.40
            if not hero_assigned and el.get("area", 0.0) >= 0.14 * fit_area:
                role_name = "hero"
                delay = 0.0
                shadow = True
                hero_assigned = True
            elif is_warm_accent and el_cy > cy_all + fit_vb[3] * 0.12:
                gestures[str(i)] = {"kind": "pulse", "amp": 0.14, "freq": 5.0}
            elif el.get("type") == "circle" and el.get("area", 0.0) < 0.04 * fit_area:
                gestures[str(i)] = {"kind": "twinkle", "amp": 0.28, "freq": 3.0, "phase": float(i) * 1.1}

            groups.append({
                "name": f"part_{i}",
                "role": role_name,
                "parent_group": "part_0" if (i > 0 and hero_assigned) else None,
                "elements": [i],
                "pivot": [cx_all, cy_all] if role_name == "hero" else list(el.get("center", [cx_all, cy_all])),
                "shadow": shadow,
                "enter_delay": delay,
                "enter_dur": 0.12,
                "hover_idx": -1,
                "bob_y": bob_y if role_name == "hero" else 0.0,
                "levitate_y": 0.0,
                "tilt_rot": tilt_rot if role_name == "hero" else 0.0,
                "breath": 0.0,
                "phase": float(i) * 0.7,
                "hover_lift": 0.0,
                "gestures": gestures,
            })

        return {
            "scene_summary": f"Compact {n}-layer vector emblem with staggered entrance and floating accents",
            "background": {"top_rgb": list(bg_top), "bottom_rgb": list(bg_bot)},
            "fit_viewBox": fit_vb,
            "flow_links": [],
            "groups": groups,
        }

    # Build grouped UI choreography plan preserving SVG painter order
    groups_map: Dict[str, Dict[str, Any]] = {}
    group_order: List[str] = []

    for i, m in enumerate(meta):
        if m["role"] == "canvas_bg":
            continue
        gname = m["group"]
        if gname not in groups_map:
            group_order.append(gname)
            role = m["role"]
            comp_role = {
                "blob": "backdrop",
                "ground_shadow": "shadow_base",
                "ambient_dot": "particles",
                "main_panel": "container",
                "screen_liner": "container",
                "chassis_base": "chassis",
                "header_bar": "header",
                "header_dot": "header",
                "search_bar": "control_row",
                "search_icon": "control_row",
                "progress_bar": "progress_row",
                "screen_emblem": "emblem",
                "side_badge": "floating_badge",
                "side_badge_pulse": "floating_badge",
                "grid_card": "card",
            }.get(role, "detail")

            is_grounded = bool(m.get("grounded", False))
            groups_map[gname] = {
                "name": gname,
                "role": comp_role,
                "parent_group": m["parent_group"],
                "elements": [],
                "pivot": list(m["pivot"]),
                "shadow": bool(m["shadow"]) and not is_grounded,
                "grounded": is_grounded,
                "enter_delay": round(float(m["delay"]), 3),
                "enter_dur": 0.09 if comp_role in ("container", "chassis", "header", "control_row", "shadow_base") else 0.125,
                "hover_idx": int(m["hover_idx"]),
                "bob_y": (0.002 if is_grounded else 0.008) if comp_role == "container" else 0.0,
                "levitate_y": 0.028 if comp_role == "floating_badge" else 0.0,
                "tilt_rot": (0.042 if (int(gname.split("_")[-1]) % 2 == 0) else -0.042) if (comp_role == "floating_badge" and gname.split("_")[-1].isdigit()) else 0.0,
                "breath": 0.025 if comp_role in ("backdrop", "emblem") else 0.0,
                "phase": round(float(m["phase"]), 3),
                "hover_lift": -0.026 if comp_role == "card" else 0.0,
                "gestures": {},
            }

        grp = groups_map[gname]
        grp["elements"].append(i)
        if m["shadow"] and not grp["grounded"]:
            grp["shadow"] = True
        if m.get("grounded"):
            grp["grounded"] = True
        if m.get("gesture"):
            grp["gestures"][str(i)] = m["gesture"]

    ordered_groups = [groups_map[gn] for gn in group_order]
    badges = [g for g in ordered_groups if g["role"] == "floating_badge"]
    emblems = [g for g in ordered_groups if g["role"] == "emblem"]
    default_links: List[Dict[str, Any]] = []
    if badges and emblems:
        default_links.append({"from": badges[0]["name"], "to": emblems[0]["name"], "rgb": [0.23, 0.51, 0.96]})
        if len(badges) >= 2:
            default_links.append({"from": emblems[0]["name"], "to": badges[1]["name"], "rgb": [0.08, 0.72, 0.65]})
    elif len(badges) >= 2:
        default_links.append({"from": badges[0]["name"], "to": badges[1]["name"], "rgb": [0.23, 0.51, 0.96]})

    return {
        "scene_summary": f"Multi-layer composition ({len(ordered_groups)} semantic components)",
        "background": {"top_rgb": list(bg_top), "bottom_rgb": list(bg_bot)},
        "fit_viewBox": fit_vb,
        "flow_links": default_links,
        "groups": ordered_groups,
    }


def _build_semantic_components(
    parse_res: Dict[str, Any],
    plan: Dict[str, Any],
) -> Tuple[List[Dict[str, Any]], Dict[str, str]]:
    """
    Package grouped SVG structure into immutable pre-rigged Components (C0..Ck).
    Returns (components_list, name_to_cid_map).
    """
    elements = parse_res.get("elements", [])
    fit_vb = plan.get("fit_viewBox") or parse_res.get("fit_viewBox") or parse_res.get("viewBox", [0.0, 0.0, 800.0, 450.0])
    fx, fy, fw, fh = float(fit_vb[0]), float(fit_vb[1]), max(1.0, float(fit_vb[2])), max(1.0, float(fit_vb[3]))

    components: List[Dict[str, Any]] = []
    name_to_cid: Dict[str, str] = {}
    groups = plan.get("groups", [])

    for idx_c, g in enumerate(groups):
        cid = f"C{idx_c}"
        name_to_cid[g["name"]] = cid

    for idx_c, g in enumerate(groups):
        cid = f"C{idx_c}"
        elems = [int(e) for e in g.get("elements", []) if 0 <= int(e) < len(elements)]
        if not elems:
            continue
        ub, _ = _union_bbox(elements, elems)
        gestures = g.get("gestures") or {}
        sub_hints: Dict[str, Any] = {}
        for k_str, gspec in gestures.items():
            kind = gspec.get("kind", "")
            k_i = int(k_str)
            if kind == "clip_fill":
                sub_hints["bar_fill"] = k_i
            elif kind in ("clipped_rise", "rise_loop"):
                sub_hints["arrow"] = k_i
                if "clip_from" in gspec:
                    sub_hints["arrow_clip"] = gspec["clip_from"]
            elif kind == "stroke_draw":
                sub_hints["checkmark"] = k_i
            elif kind == "peek_y":
                sub_hints["peek_sheet"] = k_i
            elif kind == "wiggle":
                sub_hints["wiggle"] = k_i
            elif kind == "pulse":
                sub_hints["pulse"] = k_i
            elif kind == "burst_ring":
                sub_hints["burst"] = k_i

        colors = []
        for e_i in elems:
            c_hex = elements[e_i].get("fill", "none")
            if c_hex == "none":
                c_hex = elements[e_i].get("stroke", "none")
            if c_hex != "none" and c_hex not in colors:
                colors.append(c_hex)
            if len(colors) >= 3:
                break

        components.append({
            "id": cid,
            "name": g["name"],
            "role": g["role"],
            "parent": name_to_cid.get(g.get("parent_group")) if g.get("parent_group") else None,
            "grounded": bool(g.get("grounded", False)),
            "shadow": bool(g.get("shadow", False)),
            "hover_idx": int(g.get("hover_idx", -1)),
            "enter_delay": float(g.get("enter_delay", 0.0)),
            "enter_dur": float(g.get("enter_dur", 0.12)),
            "elements": elems,
            "bbox_pct": [
                round((ub[0] - fx) * 100.0 / fw, 1),
                round((ub[1] - fy) * 100.0 / fh, 1),
                round((ub[2] - fx) * 100.0 / fw, 1),
                round((ub[3] - fy) * 100.0 / fh, 1),
            ],
            "colors": colors,
            "sub_hints": sub_hints,
        })

    return components, name_to_cid


def _render_component_sight_images(
    parse_res: Dict[str, Any],
    components: List[Dict[str, Any]],
    bg_colors: Dict[str, Any],
    max_dim: int = 640,
) -> Tuple[bytes, bytes]:
    """Render Clean SVG PNG + clean #C0..#Ck Component Box Sight Map PNG."""
    clean_bytes, _ = _render_svg_sight_images(parse_res, bg_colors, max_dim=max_dim)
    fit_vb = parse_res.get("fit_viewBox") or parse_res.get("viewBox", [0.0, 0.0, 800.0, 450.0])
    fx, fy, fw, fh = float(fit_vb[0]), float(fit_vb[1]), max(1.0, float(fit_vb[2])), max(1.0, float(fit_vb[3]))
    if fw >= fh:
        iw = max_dim
        ih = max(240, int(round(max_dim * fh / fw)))
    else:
        ih = max_dim
        iw = max(240, int(round(max_dim * fw / fh)))
    scale = min((iw * 0.90) / fw, (ih * 0.90) / fh)

    ann_surf = cairo.ImageSurface.create_from_png(io.BytesIO(clean_bytes))
    cr = cairo.Context(ann_surf)
    cr.select_font_face("sans-serif", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
    cr.set_font_size(11.0)

    elements = parse_res.get("elements", [])
    palette_boxes = [
        (0.95, 0.25, 0.45),
        (0.15, 0.45, 0.95),
        (0.08, 0.68, 0.56),
        (0.92, 0.55, 0.08),
        (0.58, 0.28, 0.92),
    ]

    for c_idx, comp in enumerate(components):
        elems = comp.get("elements", [])
        if not elems:
            continue
        ub, _ = _union_bbox(elements, elems)
        sx1 = iw * 0.5 + (ub[0] - (fx + fw * 0.5)) * scale
        sy1 = ih * 0.5 + (ub[1] - (fy + fh * 0.5)) * scale
        sx2 = iw * 0.5 + (ub[2] - (fx + fw * 0.5)) * scale
        sy2 = ih * 0.5 + (ub[3] - (fy + fh * 0.5)) * scale
        col = palette_boxes[c_idx % len(palette_boxes)]

        cr.save()
        cr.set_source_rgba(col[0], col[1], col[2], 0.80)
        cr.set_line_width(1.5)
        cr.set_dash([4.0, 3.0])
        cr.rectangle(sx1, sy1, max(6.0, sx2 - sx1), max(6.0, sy2 - sy1))
        cr.stroke()
        cr.restore()

        tag = f"{comp['id']}"
        lx = max(3.0, min(iw - 34.0, sx1 + 2.0))
        ly = max(14.0, min(ih - 3.0, sy1 + 12.0))
        ext = cr.text_extents(tag)
        cr.set_source_rgba(0.05, 0.08, 0.14, 0.88)
        cr.rectangle(lx - 1.0, ly - 11.0, ext.width + 7.0, 14.0)
        cr.fill()
        cr.set_source_rgba(1.0, 0.94, 0.40, 1.0)
        cr.move_to(lx + 2.0, ly - 1.0)
        cr.show_text(tag)

    buf = io.BytesIO()
    ann_surf.write_to_png(buf)
    return clean_bytes, buf.getvalue()


def _draw_cairo_element_direct(cr: cairo.Context, el: Dict[str, Any]) -> None:
    """Execute parsed vector path calls directly onto a PyCairo context."""
    cr.new_sub_path()
    for cmd, args in el.get("calls", []):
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

    fc = el.get("fill_color", (1.0, 1.0, 1.0, 1.0))
    sc = el.get("stroke_color", (0.0, 0.0, 0.0, 0.0))
    sw = max(1.0, float(el.get("stroke_width", 1.5)))
    if fc[3] > 0.005:
        cr.set_source_rgba(fc[0], fc[1], fc[2], fc[3])
        cr.fill_preserve()
    if sc[3] > 0.005:
        cr.set_line_width(sw)
        cr.set_line_cap(cairo.LINE_CAP_ROUND)
        cr.set_line_join(cairo.LINE_JOIN_ROUND)
        cr.set_source_rgba(sc[0], sc[1], sc[2], sc[3])
        cr.stroke_preserve()
    cr.new_path()


def _render_svg_sight_images(
    parse_res: Dict[str, Any],
    bg_colors: Dict[str, Any],
    max_dim: int = 640,
) -> Tuple[bytes, bytes]:
    """Render both a Clean Visual Preview PNG and an Annotated #ID Layer Map PNG."""
    fit_vb = parse_res.get("fit_viewBox") or parse_res.get("viewBox", [0.0, 0.0, 800.0, 450.0])
    fx, fy, fw, fh = fit_vb[0], fit_vb[1], max(1.0, fit_vb[2]), max(1.0, fit_vb[3])
    if fw >= fh:
        iw = max_dim
        ih = max(240, int(round(max_dim * fh / fw)))
    else:
        ih = max_dim
        iw = max(240, int(round(max_dim * fw / fh)))

    scale = min((iw * 0.90) / fw, (ih * 0.90) / fh)
    elements = parse_res.get("elements", [])
    vb = parse_res.get("viewBox", [0.0, 0.0, 800.0, 450.0])
    vb_area = max(1.0, vb[2] * vb[3])

    def _paint_base() -> Tuple[cairo.ImageSurface, cairo.Context]:
        s = cairo.ImageSurface(cairo.FORMAT_ARGB32, iw, ih)
        c = cairo.Context(s)
        top_rgb = _hex_to_rgb01(bg_colors.get("top_rgb"), (0.59, 0.72, 1.00))
        bot_rgb = _hex_to_rgb01(bg_colors.get("bottom_rgb"), (0.54, 0.68, 0.99))
        pat = cairo.LinearGradient(0.0, 0.0, iw, ih)
        pat.add_color_stop_rgba(0.0, top_rgb[0], top_rgb[1], top_rgb[2], 1.0)
        pat.add_color_stop_rgba(1.0, bot_rgb[0], bot_rgb[1], bot_rgb[2], 1.0)
        c.set_source(pat)
        c.paint()

        c.save()
        c.translate(iw * 0.5, ih * 0.5)
        c.scale(scale, scale)
        c.translate(-(fx + fw * 0.5), -(fy + fh * 0.5))
        for idx, el in enumerate(elements):
            if idx == 0 and el.get("area", 0.0) > 0.78 * vb_area:
                continue
            _draw_cairo_element_direct(c, el)
        c.restore()
        return s, c

    clean_surf, _ = _paint_base()
    clean_buf = io.BytesIO()
    clean_surf.write_to_png(clean_buf)

    ann_surf, cr = _paint_base()
    cr.select_font_face("sans-serif", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
    cr.set_font_size(10.0)
    placed_tags: List[Tuple[float, float]] = []

    def _to_px(vx: float, vy: float) -> Tuple[float, float]:
        px_x = iw * 0.5 + (vx - (fx + fw * 0.5)) * scale
        px_y = ih * 0.5 + (vy - (fy + fh * 0.5)) * scale
        return px_x, px_y

    for idx, el in enumerate(elements):
        if idx == 0 and el.get("area", 0.0) > 0.78 * vb_area:
            continue
        bx1, by1, bx2, by2 = el.get("bbox", [0.0, 0.0, 1.0, 1.0])
        sx1, sy1 = _to_px(bx1, by1)
        sx2, sy2 = _to_px(bx2, by2)
        pw, ph = sx2 - sx1, sy2 - sy1
        is_stroke = el.get("fill_color", (0, 0, 0, 0))[3] <= 0.01
        if pw < 8.0 and ph < 8.0 and not is_stroke:
            continue

        # Subtle dashed bounding outline on major elements / badges / controls
        if (pw >= 24.0 and ph >= 14.0) or is_stroke:
            cr.save()
            cr.set_source_rgba(0.95, 0.25, 0.45, 0.55)
            cr.set_line_width(1.0)
            cr.set_dash([3.0, 3.0])
            cr.rectangle(sx1, sy1, max(4.0, pw), max(4.0, ph))
            cr.stroke()
            cr.restore()

        # Skip overlapping label pills for crowded sub-items <14px apart
        lx = max(4.0, min(iw - 28.0, sx1 + 2.0))
        ly = max(13.0, min(ih - 4.0, sy1 + 11.0))
        if any(abs(lx - px) < 20.0 and abs(ly - py) < 11.0 for px, py in placed_tags):
            if pw < 42.0:
                continue
            ly = min(ih - 4.0, ly + 12.0)
        placed_tags.append((lx, ly))

        tag_txt = f"#{idx}"
        ext = cr.text_extents(tag_txt)
        tw = ext.width + 6.0
        cr.set_source_rgba(0.06, 0.09, 0.16, 0.85)
        cr.rectangle(lx - 1.0, ly - 10.0, tw, 12.0)
        cr.fill()
        cr.set_source_rgba(1.0, 0.92, 0.35, 1.0)
        cr.move_to(lx + 2.0, ly - 1.0)
        cr.show_text(tag_txt)

    ann_buf = io.BytesIO()
    ann_surf.write_to_png(ann_buf)
    return clean_buf.getvalue(), ann_buf.getvalue()


def _render_svg_inspection_png(
    parse_res: Dict[str, Any],
    bg_colors: Dict[str, Any],
    max_dim: int = 640,
) -> bytes:
    """Backward-compatible single preview PNG helper."""
    clean_bytes, _ = _render_svg_sight_images(parse_res, bg_colors, max_dim=max_dim)
    return clean_bytes


def _measure_frames_motion_and_contact_sheet(
    code: str,
    duration: float,
    timestamps: Tuple[float, ...] = (0.06, 0.28, 0.54, 0.78),
) -> Tuple[float, bytes, List[str]]:
    """
    Execute generated render(t) on 4 storyboard timestamps at 480x270, compute pixel motion score
    between mid-animation frames, and build a 960x540 2x2 labeled contact sheet PNG for Vision QA.
    """
    ns: Dict[str, Any] = {}
    exec(compile(code, "<qa_script>", "exec"), ns)
    render_fn = ns["render"]
    orig_w = int(ns.get("W", 1920))
    orig_h = int(ns.get("H", 1080))

    qw, qh = 480, 270
    sheet = cairo.ImageSurface(cairo.FORMAT_ARGB32, qw * 2, qh * 2)
    cr = cairo.Context(sheet)
    cr.select_font_face("sans-serif", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
    cr.set_font_size(14.0)

    sampled_bufs: List[bytes] = []
    warnings: List[str] = []

    for idx_q, frac in enumerate(timestamps):
        ts = round(max(0.0, min(duration - 0.02, duration * frac)), 3)
        full_surf = render_fn(ts)

        # Render/downsample cleanly into quadrant buffer
        q_surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, qw, qh)
        q_cr = cairo.Context(q_surf)
        q_cr.scale(qw / max(1, orig_w), qh / max(1, orig_h))
        q_cr.set_source_surface(full_surf, 0.0, 0.0)
        q_cr.paint()
        q_surf.flush()

        sampled_bufs.append(bytes(q_surf.get_data()[::16]))

        gx = (idx_q % 2) * qw
        gy = (idx_q // 2) * qh
        cr.set_source_surface(q_surf, gx, gy)
        cr.paint()

        label = f"t={ts:.2f}s"
        cr.set_source_rgba(0.05, 0.08, 0.14, 0.80)
        cr.rectangle(gx + 10.0, gy + 10.0, 74.0, 22.0)
        cr.fill()
        cr.set_source_rgba(1.0, 1.0, 1.0, 1.0)
        cr.move_to(gx + 16.0, gy + 26.0)
        cr.show_text(label)

    # Measure motion delta across active frames t1->t2 and t2->t3 (ignoring timestamp label region)
    diffs = []
    for a_idx, b_idx in ((1, 2), (2, 3), (0, 1)):
        ba = sampled_bufs[a_idx]
        bb = sampled_bufs[b_idx]
        changed = sum(1 for x, y in zip(ba, bb) if abs(x - y) > 10)
        diffs.append(changed / max(1, len(ba)))

    mid_motion = max(diffs[0], diffs[1])
    if mid_motion < 0.008:
        warnings.append(f"Mid-animation frames look nearly frozen (motion_delta={mid_motion:.4f}).")
    if diffs[2] < 0.005:
        warnings.append("Entrance transition between early frames is barely visible.")

    out_buf = io.BytesIO()
    sheet.write_to_png(out_buf)
    return mid_motion, out_buf.getvalue(), warnings


def _sanitize_choreography_plan(
    ai_plan: Any,
    default_plan: Dict[str, Any],
    parse_res: Dict[str, Any],
) -> Dict[str, Any]:
    """Validate and repair AI-returned ChoreographyPlan so every element index stays valid & glitch-free."""
    if not isinstance(ai_plan, dict):
        return default_plan

    elements = parse_res.get("elements", [])
    n = len(elements)
    vb = parse_res.get("viewBox", [0.0, 0.0, 800.0, 450.0])
    vb_area = max(1.0, vb[2] * vb[3])
    ignored_bg_idx = 0 if (n >= 1 and elements[0].get("area", 0.0) > 0.78 * vb_area) else -1

    clean = {
        "scene_summary": str(ai_plan.get("scene_summary") or default_plan["scene_summary"])[:180],
        "background": dict(default_plan["background"]),
        "fit_viewBox": list(default_plan["fit_viewBox"]),
        "flow_links": [],
        "groups": [],
    }

    ai_bg = ai_plan.get("background")
    if isinstance(ai_bg, dict):
        if ai_bg.get("top_hex") or ai_bg.get("top_rgb"):
            clean["background"]["top_rgb"] = list(_hex_to_rgb01(ai_bg.get("top_hex") or ai_bg.get("top_rgb"), tuple(default_plan["background"]["top_rgb"])))
        if ai_bg.get("bottom_hex") or ai_bg.get("bottom_rgb"):
            clean["background"]["bottom_rgb"] = list(_hex_to_rgb01(ai_bg.get("bottom_hex") or ai_bg.get("bottom_rgb"), tuple(default_plan["background"]["bottom_rgb"])))

    valid_roles = {
        "backdrop", "shadow_base", "particles", "container", "chassis",
        "header", "control_row", "progress_row", "emblem", "card", "floating_badge", "hero", "detail",
    }
    valid_gestures = {
        "wiggle", "pulse", "rise_loop", "clipped_rise", "peek_y",
        "clip_fill", "stroke_draw", "burst_ring", "twinkle", "spin", "pop_dot",
    }

    def _clamp(val: Any, lo: float, hi: float, default: float) -> float:
        try:
            v = float(val)
            if math.isnan(v) or math.isinf(v):
                return default
            return max(lo, min(hi, v))
        except Exception:
            return default

    def _is_gesture_safe_for_elem(elem_idx: int, pos_in_grp: int, kind: str, direction: str = "right") -> bool:
        """Prevent tearing outer folder plates/cards with clip_fill or peek_y."""
        eb = elements[elem_idx].get("bbox", [0.0, 0.0, 1.0, 1.0])
        ew = max(1.0, eb[2] - eb[0])
        eh = max(1.0, eb[3] - eb[1])
        if kind == "clip_fill":
            if direction == "up":
                return (eh / ew) >= 2.2 and eh >= 18.0
            return (ew / eh) >= 3.2 and ew >= 18.0
        if kind == "peek_y":
            if pos_in_grp == 0:
                return False
            if (ew / eh) >= 3.5 or ew < 12.0:
                return False
        return True

    raw_groups = ai_plan.get("groups")
    if not isinstance(raw_groups, list) or not raw_groups:
        return default_plan

    seen_indices: set[int] = set()
    parsed_groups: List[Dict[str, Any]] = []
    used_names: set[str] = set()

    for idx_g, rg in enumerate(raw_groups):
        if not isinstance(rg, dict):
            continue
        raw_elems = rg.get("elements")
        if not isinstance(raw_elems, list):
            continue
        elems = []
        for ei in raw_elems:
            try:
                e_idx = int(ei)
            except Exception:
                continue
            if 0 <= e_idx < n and e_idx != ignored_bg_idx and e_idx not in seen_indices:
                seen_indices.add(e_idx)
                elems.append(e_idx)
        if not elems:
            continue

        raw_name = re.sub(r"[^a-zA-Z0-9_-]", "_", str(rg.get("name") or f"group_{idx_g}")).strip("_") or f"group_{idx_g}"
        name = raw_name
        suffix = 1
        while name in used_names:
            name = f"{raw_name}_{suffix}"
            suffix += 1
        used_names.add(name)

        role = str(rg.get("role") or "detail").lower()
        if role not in valid_roles:
            role = "detail"

        _, calc_pivot = _union_bbox(elements, elems)
        pivot_from = rg.get("pivot_from")
        if isinstance(pivot_from, int) and 0 <= pivot_from < n:
            pivot = list(elements[pivot_from].get("center", calc_pivot))
        elif isinstance(rg.get("pivot"), list) and len(rg["pivot"]) >= 2:
            pivot = [_clamp(rg["pivot"][0], -1e5, 1e5, calc_pivot[0]), _clamp(rg["pivot"][1], -1e5, 1e5, calc_pivot[1])]
        else:
            pivot = calc_pivot

        elem_pos = {ei_val: pos_i for pos_i, ei_val in enumerate(elems)}
        gestures: Dict[str, Dict[str, Any]] = {}
        raw_gest = rg.get("gestures")
        if isinstance(raw_gest, dict):
            for k_str, g_spec in raw_gest.items():
                try:
                    k_idx = int(k_str)
                except Exception:
                    continue
                if k_idx in elems and isinstance(g_spec, dict):
                    kind = str(g_spec.get("kind") or "").lower()
                    d_str = str(g_spec.get("direction") or "right").lower()
                    if kind in valid_gestures and _is_gesture_safe_for_elem(k_idx, elem_pos[k_idx], kind, d_str):
                        g_entry: Dict[str, Any] = {
                            "kind": kind,
                            "amp": _clamp(g_spec.get("amp", 0.06), -0.5, 0.5, 0.06),
                            "freq": _clamp(g_spec.get("freq", 2.0), 0.5, 8.0, 2.0),
                            "phase": _clamp(g_spec.get("phase", 0.0), -6.28, 6.28, 0.0),
                            "delay": _clamp(g_spec.get("delay", 0.03), 0.0, 0.55, 0.03),
                        }
                        if kind == "clip_fill":
                            g_entry["direction"] = d_str if d_str in ("right", "up") else "right"
                            g_entry["min_frac"] = _clamp(g_spec.get("min_frac", 0.15), 0.02, 0.50, 0.15)
                            g_entry["max_frac"] = _clamp(g_spec.get("max_frac", 0.95), 0.55, 1.0, 0.95)
                            g_entry["start_u"] = _clamp(g_spec.get("start_u", 0.14), 0.05, 0.55, 0.14)
                            g_entry["end_u"] = _clamp(g_spec.get("end_u", 0.84), 0.50, 0.92, 0.84)
                        elif kind in ("stroke_draw", "burst_ring"):
                            g_entry["start_u"] = _clamp(g_spec.get("start_u", 0.24), 0.02, 0.70, 0.24)
                            g_entry["dur_u"] = _clamp(g_spec.get("dur_u", 0.18), 0.06, 0.45, 0.18)
                        elif kind == "clipped_rise":
                            cf = g_spec.get("clip_from")
                            if isinstance(cf, int) and 0 <= cf < n:
                                g_entry["clip_from"] = cf
                        gestures[str(k_idx)] = g_entry

        grounded = bool(rg.get("grounded", False))
        bob_y = _clamp(rg.get("bob_y", 0.0), -0.06, 0.06, 0.0)
        lev_y = _clamp(rg.get("levitate_y", 0.0), -0.06, 0.06, 0.0)
        tilt_rot = _clamp(rg.get("tilt_rot", 0.0), -0.25, 0.25, 0.0)
        if grounded:
            bob_y = max(-0.004, min(0.004, bob_y))
            lev_y = 0.0
            tilt_rot = 0.0

        ent_delay = round(_clamp(rg.get("enter_delay", 0.0), 0.0, 0.55, 0.0), 3)
        ent_dur = round(_clamp(rg.get("enter_dur", 0.12), 0.05, 0.30, 0.12), 3)
        if role in ("container", "chassis") and not rg.get("parent_group"):
            ent_delay = 0.0
            ent_dur = min(0.095, ent_dur)
        elif role == "header":
            ent_delay = 0.0
            ent_dur = min(0.095, ent_dur)

        parsed_groups.append({
            "name": name,
            "role": role,
            "parent_group": str(rg.get("parent_group")) if rg.get("parent_group") else None,
            "elements": elems,
            "pivot": pivot,
            "shadow": bool(rg.get("shadow", role in ("container", "floating_badge", "hero", "card"))) and not grounded,
            "grounded": grounded,
            "enter_delay": ent_delay,
            "enter_dur": ent_dur,
            "hover_idx": int(_clamp(rg.get("hover_idx", -1), -1, 32, -1)),
            "bob_y": bob_y,
            "levitate_y": lev_y,
            "tilt_rot": tilt_rot,
            "breath": _clamp(rg.get("breath", 0.0), 0.0, 0.10, 0.0),
            "phase": _clamp(rg.get("phase", 0.0), -6.28, 6.28, 0.0),
            "hover_lift": _clamp(rg.get("hover_lift", 0.0), -0.06, 0.06, 0.0),
            "gestures": gestures,
        })

    if not parsed_groups:
        return default_plan

    valid_names = {g["name"] for g in parsed_groups}
    groups_lookup = {g["name"]: g for g in parsed_groups}
    for g in parsed_groups:
        pg = g.get("parent_group")
        if pg not in valid_names or pg == g["name"]:
            g["parent_group"] = None
    for g in parsed_groups:
        visited = {g["name"]}
        cur = g["parent_group"]
        while cur:
            if cur in visited:
                g["parent_group"] = None
                break
            visited.add(cur)
            parent_obj = groups_lookup.get(cur)
            cur = parent_obj["parent_group"] if parent_obj else None

    # Validate flow_links strictly (block targeting main containers or cards!)
    raw_links = ai_plan.get("flow_links")
    if isinstance(raw_links, list):
        for fl in raw_links[:4]:
            if isinstance(fl, dict) and fl.get("from") in valid_names and fl.get("to") in valid_names:
                tgt_grp = groups_lookup[fl["to"]]
                if tgt_grp["role"] in ("floating_badge", "emblem", "control_row") and fl["from"] != fl["to"]:
                    c_rgb = list(_hex_to_rgb01(fl.get("color_hex"), (0.20, 0.52, 0.95)))
                    clean["flow_links"].append({
                        "from": fl["from"],
                        "to": fl["to"],
                        "rgb": c_rgb,
                    })

    expected = {i for i in range(n) if i != ignored_bg_idx}
    missing = sorted(expected - seen_indices)
    if missing:
        for dg in default_plan["groups"]:
            rem = [e for e in dg["elements"] if e in missing]
            if rem:
                dg_copy = dict(dg)
                dg_copy["elements"] = rem
                dg_copy["name"] = f"recovered_{dg['name']}"
                if dg_copy.get("parent_group") not in valid_names:
                    dg_copy["parent_group"] = None
                parsed_groups.append(dg_copy)

    parsed_groups.sort(key=lambda g: min(g["elements"]))
    clean["groups"] = parsed_groups
    return clean


def _apply_component_ai_directives(
    default_plan: Dict[str, Any],
    components: List[Dict[str, Any]],
    ai_json: Any,
    parse_res: Dict[str, Any],
) -> Dict[str, Any]:
    """
    Apply high-level Vision AI component directives (#C0..#Ck) on top of pre-rigged structural components.
    Keeps every card/folder/chassis element lock intact so AI can refine storytelling timing without
    ever breaking shapes or merging cards together.
    """
    if not isinstance(ai_json, dict):
        return default_plan

    if isinstance(ai_json.get("groups"), list) and "component_overrides" not in ai_json:
        return _sanitize_choreography_plan(ai_json, default_plan, parse_res)

    import copy
    plan = copy.deepcopy(default_plan)
    if ai_json.get("scene_summary"):
        plan["scene_summary"] = str(ai_json["scene_summary"])[:180]

    ai_bg = ai_json.get("background")
    if isinstance(ai_bg, dict):
        if ai_bg.get("top_hex") or ai_bg.get("top_rgb"):
            plan["background"]["top_rgb"] = list(_hex_to_rgb01(ai_bg.get("top_hex") or ai_bg.get("top_rgb"), tuple(plan["background"]["top_rgb"])))
        if ai_bg.get("bottom_hex") or ai_bg.get("bottom_rgb"):
            plan["background"]["bottom_rgb"] = list(_hex_to_rgb01(ai_bg.get("bottom_hex") or ai_bg.get("bottom_rgb"), tuple(plan["background"]["bottom_rgb"])))

    cid_to_name = {c["id"]: c["name"] for c in components}
    name_to_grp = {g["name"]: g for g in plan["groups"]}

    def _fclamp(val: Any, lo: float, hi: float, fallback: float) -> float:
        try:
            v = float(val)
            return fallback if (math.isnan(v) or math.isinf(v)) else max(lo, min(hi, v))
        except Exception:
            return fallback

    overrides = ai_json.get("component_overrides")
    if isinstance(overrides, dict):
        for key_id, spec in overrides.items():
            if not isinstance(spec, dict):
                continue
            gname = cid_to_name.get(str(key_id), str(key_id))
            grp = name_to_grp.get(gname)
            if not grp:
                continue
            role = grp["role"]

            # Lock chassis/base ground state cleanly; allow AI to refine other parameters
            if "grounded" in spec and role not in ("chassis", "shadow_base"):
                grp["grounded"] = bool(spec["grounded"])
                if grp["grounded"]:
                    grp["shadow"] = False
                    grp["bob_y"] = min(0.003, abs(grp.get("bob_y", 0.0)))
                    grp["tilt_rot"] = 0.0

            if "enter_delay" in spec and role not in ("container", "chassis", "header", "backdrop", "shadow_base"):
                grp["enter_delay"] = round(_fclamp(spec["enter_delay"], 0.0, 0.45, grp["enter_delay"]), 3)
            if "enter_dur" in spec and role not in ("container", "chassis", "header", "backdrop", "shadow_base"):
                grp["enter_dur"] = round(_fclamp(spec["enter_dur"], 0.07, 0.24, grp["enter_dur"]), 3)
            if "shadow" in spec and not grp["grounded"]:
                grp["shadow"] = bool(spec["shadow"])
            if "levitate_y" in spec and not grp["grounded"] and role in ("floating_badge", "detail", "emblem"):
                grp["levitate_y"] = _fclamp(spec["levitate_y"], -0.05, 0.05, grp["levitate_y"])
            if "tilt_rot" in spec and not grp["grounded"]:
                grp["tilt_rot"] = _fclamp(spec["tilt_rot"], -0.15, 0.15, grp["tilt_rot"])
            if "hover_lift" in spec and role == "card":
                grp["hover_lift"] = _fclamp(spec["hover_lift"], -0.05, -0.01, grp["hover_lift"])
            if "bob_y" in spec and not grp["grounded"]:
                grp["bob_y"] = _fclamp(spec["bob_y"], -0.04, 0.04, grp["bob_y"])

            # Optional start/end timing tuning for progress bars / checkmarks / arrows
            for k_str, gspec in (grp.get("gestures") or {}).items():
                if "start_u" in spec and gspec.get("kind") in ("clip_fill", "stroke_draw", "burst_ring"):
                    gspec["start_u"] = _fclamp(spec["start_u"], 0.05, 0.55, gspec.get("start_u", 0.14))
                if "end_u" in spec and gspec.get("kind") == "clip_fill":
                    gspec["end_u"] = _fclamp(spec["end_u"], 0.50, 0.90, gspec.get("end_u", 0.84))
                if "freq" in spec and gspec.get("kind") in ("clipped_rise", "rise_loop", "peek_y", "pulse"):
                    gspec["freq"] = _fclamp(spec["freq"], 1.0, 4.0, gspec.get("freq", 2.0))

    raw_links = ai_json.get("flow_links")
    plan["flow_links"] = []
    if isinstance(raw_links, list):
        for fl in raw_links[:3]:
            if not isinstance(fl, dict):
                continue
            src = cid_to_name.get(str(fl.get("from")), str(fl.get("from")))
            dst = cid_to_name.get(str(fl.get("to")), str(fl.get("to")))
            if src in name_to_grp and dst in name_to_grp and src != dst:
                dst_role = name_to_grp[dst]["role"]
                if dst_role in ("floating_badge", "emblem"):
                    c_rgb = list(_hex_to_rgb01(fl.get("color_hex"), (0.20, 0.52, 0.95)))
                    plan["flow_links"].append({"from": src, "to": dst, "rgb": c_rgb})
    if not plan["flow_links"] and default_plan.get("flow_links"):
        plan["flow_links"] = list(default_plan["flow_links"])

    return plan


SVG_CHOREOGRAPHER_SYSTEM_PROMPT = """You are a senior Motion Graphics Director for RenderPy.
You inspect TWO PNGs of an SVG artwork plus a compact Pre-Rigged Component Manifest (`C0..Ck`):
- Image 1: Clean rendered visual.
- Image 2: Annotated Component Box Map (`#C0`, `#C1`, ...) where every structural group, badge, card, progress bar, and icon is already safely pre-rigged.

Your job is purely high-level storytelling choreography (you NEVER touch raw sub-element indices, so groups stay 100% intact):
1. Look closely at Image 1 and write a concise 1-line `scene_summary` of what the scene truly depicts.
2. Adjust background gradient colors (`top_hex`, `bottom_hex`) only if helpful.
3. Tune `component_overrides` per component ID (`C0`, `C1`, ...):
   - Set `"grounded": true` on planted surfaces (laptops, monitors, desks, bases) so they stay steady while floating badges/cards move.
   - Set staggered `"enter_delay"` (`0.08..0.32`) and lively `"levitate_y"` (`0.025..0.036`) / `"tilt_rot"` (`+/-0.04`) on floating badges & icons.
   - If the scene depicts a grid of cards, give subtle `"hover_lift"` (`-0.025..-0.032`) so cards cascade and wave smoothly.
   - Tune `"start_u"` / `"end_u"` on progress bars or checkmarks (e.g. badge/progress finishes before checkmark verification).
4. Optional `flow_links`: add ONLY between exterior source/target badges or icons (e.g. from a folder badge to a cloud upload badge/emblem, NEVER targeting a container window or cards).

Return ONLY valid JSON:
{
  "scene_summary": "concise description of what you see in Image 1",
  "background": {"top_hex": "#...", "bottom_hex": "#..."},
  "component_overrides": {
    "C0": {"grounded": true, "enter_delay": 0.0},
    "C4": {"enter_delay": 0.12, "levitate_y": 0.028, "tilt_rot": 0.04, "shadow": true}
  },
  "flow_links": [{"from": "C4", "to": "C2", "color_hex": "#3b82f6"}]
}
"""


SVG_QA_REVIEW_SYSTEM_PROMPT = """You are a meticulous Motion Graphics Visual QA Director checking your rendered keyframes before final 1080p MP4 export.
You inspect:
- Image 1: Original clean SVG visual.
- Image 2: A 2x2 Contact Sheet showing 4 rendered timestamps (`t0` entrance, `t1` early loop, `t2` mid loop, `t3` late loop).

Inspect critically across all 4 frames:
1. Frame `t0`: Is the main window/screen solid white/clean (NOT grey mush or missing header)?
2. Frames `t1 -> t2 -> t3`: Are icons inside badges/clouds (arrows, checkmarks, folder sheets) intact and clearly visible (never blank white circles or torn bars)? Do cards/bars/badges show unmistakable motion progression?
3. Are stray particle dots kept off cards/text?

Return ONLY valid JSON:
- If everything looks clean, solid, intact, and clearly animated:
  {"passed": true, "issues": [], "component_overrides": null}
- If anything looks stiff, broken, or poorly timed:
  {"passed": false, "issues": ["short issue 1"], "component_overrides": { ...tuned overrides per #C0..#Ck... }, "flow_links": []}
"""


def _direct_svg_choreography_with_vision(
    parse_res: Dict[str, Any],
    default_plan: Dict[str, Any],
    user_prompt: str,
    api_key: str,
    model: Optional[str] = None,
) -> Tuple[Dict[str, Any], str, bytes]:
    """Render Clean + #C0..#Ck Component Sight Map PNGs, direct choreography cleanly with Gemini Vision."""
    components, _ = _build_semantic_components(parse_res, default_plan)
    clean_png, comp_ann_png = _render_component_sight_images(parse_res, components, default_plan["background"], max_dim=640)

    compact_manifest = [
        {
            "id": c["id"],
            "name": c["name"],
            "role": c["role"],
            "parent": c["parent"],
            "grounded": c["grounded"],
            "bbox_pct": c["bbox_pct"],
            "colors": c["colors"],
            "sub_hints": list(c["sub_hints"].keys()),
        }
        for c in components
    ]

    direction_line = user_prompt.strip() or "Analyze the visual subject in Image 1 and choreograph lively, story-driven motion across components C0..Ck in a seamless 5s loop."
    prompt = (
        f"Inspect Image 1 (clean SVG) and Image 2 (component map #C0..#C{max(0, len(components)-1)}).\n"
        f"Background Hint: {json.dumps(default_plan['background'])}\n"
        f"User Motion Direction: {direction_line}\n\n"
        f"Pre-Rigged Components ({len(components)}):\n{json.dumps(compact_manifest)}"
    )

    try:
        raw_text, used_model = _call_gemini(
            prompt=prompt,
            system_instruction=SVG_CHOREOGRAPHER_SYSTEM_PROMPT,
            api_key=api_key,
            preferred_model=model,
            images_png=[clean_png, comp_ann_png],
            response_mime_type="application/json",
        )
        json_match = re.search(r"\{[\s\S]*\}", raw_text)
        if not json_match:
            return default_plan, "structural-choreographer", clean_png
        ai_json = json.loads(json_match.group(0))
        refined = _apply_component_ai_directives(default_plan, components, ai_json, parse_res)
        return refined, used_model, clean_png
    except Exception:
        return default_plan, "structural-choreographer", clean_png


def _verify_and_heal_choreography(
    parse_res: Dict[str, Any],
    plan: Dict[str, Any],
    default_plan: Dict[str, Any],
    clean_png: Optional[bytes],
    duration: float,
    api_key: str = "",
    model: Optional[str] = None,
) -> Tuple[Dict[str, Any], Dict[str, Any]]:
    """
    Self-QA loop matching human frame verification:
    1. Compile low-res QA build and inspect 4 storyboard timestamps.
    2. Compute pixel motion delta across mid-video frames.
    3. When Gemini key is present, inspect the 2x2 contact sheet visually and heal once if flawed.
    """
    qa_code = _compile_choreography_script(parse_res, plan, duration, 480, 270, 30)
    try:
        motion_score, sheet_png, warnings = _measure_frames_motion_and_contact_sheet(qa_code, duration)
    except Exception as exc:
        return plan, {"passed": False, "healed": False, "motion_score": 0.0, "issues": [str(exc)]}

    healed = False
    issues = list(warnings)
    passed = len(warnings) == 0

    if api_key and clean_png:
        try:
            components, _ = _build_semantic_components(parse_res, plan)
            qa_summary = [
                {
                    "id": c["id"],
                    "name": c["name"],
                    "role": c["role"],
                    "enter_delay": c["enter_delay"],
                    "sub_hints": list(c["sub_hints"].keys()),
                }
                for c in components
            ]
            qa_prompt = (
                f"Scene: {plan.get('scene_summary')}\n"
                f"Measured mid-video pixel change ratio: {motion_score:.4f} (below 0.010 means nearly static).\n"
                f"Automated warnings: {json.dumps(warnings)}\n\n"
                f"Active Components:\n{json.dumps(qa_summary)}"
            )
            raw_qa, _ = _call_gemini(
                prompt=qa_prompt,
                system_instruction=SVG_QA_REVIEW_SYSTEM_PROMPT,
                api_key=api_key,
                preferred_model=model,
                images_png=[clean_png, sheet_png],
                response_mime_type="application/json",
            )
            m_qa = re.search(r"\{[\s\S]*\}", raw_qa)
            if m_qa:
                qa_res = json.loads(m_qa.group(0))
                ai_passed = bool(qa_res.get("passed", True))
                ai_issues = [str(x) for x in (qa_res.get("issues") or [])]
                has_fix = isinstance(qa_res.get("component_overrides"), dict) or isinstance(qa_res.get("refined_plan"), dict)
                if not ai_passed and has_fix:
                    fix_payload = qa_res.get("refined_plan") if isinstance(qa_res.get("refined_plan"), dict) else qa_res
                    healed_plan = _apply_component_ai_directives(plan, components, fix_payload, parse_res)
                    healed_code = _compile_choreography_script(parse_res, healed_plan, duration, 480, 270, 30)
                    new_score, _, new_warnings = _measure_frames_motion_and_contact_sheet(healed_code, duration)
                    plan = healed_plan
                    motion_score = new_score
                    issues = ai_issues or new_warnings
                    healed = True
                    passed = len(new_warnings) == 0
                elif ai_passed and not warnings:
                    passed = True
                    issues = []
                else:
                    issues = ai_issues or warnings
                    passed = ai_passed and (motion_score >= 0.008)
        except Exception:
            pass

    if motion_score < 0.008 and plan.get("groups"):
        for g in plan["groups"]:
            if not g.get("grounded") and g.get("role") in ("floating_badge", "hero", "detail", "card", "emblem"):
                if abs(g.get("levitate_y", 0.0)) < 0.015 and abs(g.get("bob_y", 0.0)) < 0.015:
                    g["levitate_y"] = 0.025
                if abs(g.get("tilt_rot", 0.0)) < 0.02:
                    g["tilt_rot"] = 0.036
        boosted_code = _compile_choreography_script(parse_res, plan, duration, 480, 270, 30)
        try:
            motion_score, _, _ = _measure_frames_motion_and_contact_sheet(boosted_code, duration)
            healed = True
            passed = motion_score >= 0.006
        except Exception:
            pass

    return plan, {
        "passed": bool(passed),
        "healed": healed,
        "motion_score": round(motion_score, 4),
        "issues": issues,
    }


def _serialize_cairo_calls(calls: List[Tuple[str, Tuple[float, ...]]]) -> str:
    """Format PyCairo draw calls into Python statements."""
    lines = []
    for cmd, args in calls:
        if cmd == "move_to":
            lines.append(f"    cr.move_to({args[0]:.2f}, {args[1]:.2f})")
        elif cmd == "line_to":
            lines.append(f"    cr.line_to({args[0]:.2f}, {args[1]:.2f})")
        elif cmd == "curve_to":
            lines.append(f"    cr.curve_to({args[0]:.2f}, {args[1]:.2f}, {args[2]:.2f}, {args[3]:.2f}, {args[4]:.2f}, {args[5]:.2f})")
        elif cmd == "arc":
            lines.append(f"    cr.arc({args[0]:.2f}, {args[1]:.2f}, {args[2]:.2f}, {args[3]:.2f}, {args[4]:.2f})")
        elif cmd == "close_path":
            lines.append("    cr.close_path()")
    return "\n".join(lines)


def _build_element_blocks(
    elements: List[Dict[str, Any]],
    vb_min_x: float,
    vb_min_y: float,
    vb_w: float,
    vb_h: float,
    scene_meta: Optional[List[Dict[str, Any]]] = None,
) -> Tuple[str, str, str]:
    """Emit reusable _trace_elem_k + _draw_elem_k functions supporting shadows and progressive stroke draw."""
    element_blocks = []
    for idx, el in enumerate(elements):
        calls_py = _serialize_cairo_calls(el["calls"])
        fc = el.get("fill_color", (1.0, 1.0, 1.0, 1.0))
        sc = el.get("stroke_color", (0.0, 0.0, 0.0, 0.0))
        stroke_src = sc if sc[3] > 0.005 else fc
        sw = max(1.0, el.get("stroke_width", 1.5))
        bx = el.get("bbox", [0.0, 0.0, 1.0, 1.0])
        el_len = max(1.0, float(el.get("length", 10.0)))
        pivot = (
            scene_meta[idx]["pivot"]
            if scene_meta
            else el.get("center", [vb_min_x + vb_w * 0.5, vb_min_y + vb_h * 0.5])
        )
        px, py = pivot[0], pivot[1]

        block = f"""
def _trace_elem_{idx}(cr):
    cr.new_sub_path()
{calls_py}


def _draw_elem_{idx}(cr, mode='all', alpha=1.0, glow=False, scale=1.0, tx=0.0, ty=0.0, rot=0.0, shadow=False, shadow_dy=5.0, shadow_alpha=0.14, stroke_frac=1.0):
    if alpha <= 0.005 or stroke_frac <= 0.005:
        return
    cr.save()
    has_transform = (abs(tx) > 0.001 or abs(ty) > 0.001 or abs(rot) > 0.0005 or (abs(scale - 1.0) > 0.0005 and scale > 0.001))
    if has_transform:
        cr.translate({px:.2f} + tx, {py:.2f} + ty)
        if abs(rot) > 0.0005:
            cr.rotate(rot)
        if abs(scale - 1.0) > 0.0005:
            s_val = max(0.005, scale)
            cr.scale(s_val, s_val)
        cr.translate(-{px:.2f}, -{py:.2f})

    if shadow and {fc[3]:.3f} > 0.005:
        cr.save()
        cr.translate(0.0, shadow_dy)
        _trace_elem_{idx}(cr)
        cr.set_source_rgba(0.14, 0.25, 0.56, shadow_alpha * alpha)
        cr.fill()
        cr.restore()

    is_partial = stroke_frac < 0.998
    if is_partial and {sc[3]:.3f} <= 0.005 and {fc[3]:.3f} > 0.005:
        # Fill-only checkmark/bar/shape reveals cleanly left-to-right via clip
        bw_pad = 4.0
        cur_w = max(1.0, ({bx[2]:.2f} - {bx[0]:.2f} + bw_pad * 2.0) * stroke_frac)
        cr.rectangle({bx[0]:.2f} - bw_pad, {bx[1]:.2f} - bw_pad, cur_w, ({bx[3]:.2f} - {bx[1]:.2f} + bw_pad * 2.0))
        cr.clip()

    _trace_elem_{idx}(cr)
    if mode == 'stroke' or glow:
        cr.set_line_width({sw} * (2.5 if glow else 1.0))
        cr.set_line_cap(cairo.LINE_CAP_ROUND)
        cr.set_line_join(cairo.LINE_JOIN_ROUND)
        if is_partial:
            cr.set_dash([max(0.5, {el_len:.2f} * stroke_frac), {el_len:.2f} * 4.0 + 32.0])
        if glow:
            cr.set_source_rgba({stroke_src[0]:.3f}, {stroke_src[1]:.3f}, {stroke_src[2]:.3f}, 0.25 * alpha)
            cr.stroke_preserve()
        else:
            cr.set_source_rgba({stroke_src[0]:.3f}, {stroke_src[1]:.3f}, {stroke_src[2]:.3f}, 0.95 * alpha)
            cr.stroke_preserve()
    if mode in ('fill', 'all') and not glow:
        if {fc[3]:.3f} > 0.005:
            cr.set_source_rgba({fc[0]:.3f}, {fc[1]:.3f}, {fc[2]:.3f}, {fc[3]:.3f} * alpha)
            cr.fill_preserve()
        if mode == 'all' and {sc[3]:.3f} > 0.005:
            cr.set_line_width({sw})
            cr.set_line_cap(cairo.LINE_CAP_ROUND)
            cr.set_line_join(cairo.LINE_JOIN_ROUND)
            if is_partial:
                cr.set_dash([max(0.5, {el_len:.2f} * stroke_frac), {el_len:.2f} * 4.0 + 32.0])
            cr.set_source_rgba({sc[0]:.3f}, {sc[1]:.3f}, {sc[2]:.3f}, {sc[3]:.3f} * alpha)
            cr.stroke_preserve()
    cr.new_path()
    cr.restore()
"""
        element_blocks.append(block)

    elements_defs = "\n".join(element_blocks)
    elements_list = ", ".join([f"_draw_elem_{k}" for k in range(len(elements))])
    traces_list = ", ".join([f"_trace_elem_{k}" for k in range(len(elements))])
    return elements_defs, elements_list, traces_list


def _compile_choreography_script(
    parse_res: Dict[str, Any],
    plan: Dict[str, Any],
    duration: float = 5.0,
    width: int = 1920,
    height: int = 1080,
    fps: int = 30,
) -> str:
    """Compile a ChoreographyPlan dict into a high-fidelity, hierarchical PyCairo render(t) script."""
    vb = parse_res.get("viewBox", [0.0, 0.0, 800.0, 600.0])
    fit_vb = plan.get("fit_viewBox") or parse_res.get("fit_viewBox") or vb
    fx, fy, fw, fh = float(fit_vb[0]), float(fit_vb[1]), max(1.0, float(fit_vb[2])), max(1.0, float(fit_vb[3]))

    elements = parse_res.get("elements", [])
    elements_defs, elements_list, traces_list = _build_element_blocks(
        elements, vb[0], vb[1], max(1.0, vb[2]), max(1.0, vb[3]), None
    )
    elem_meta = repr([
        (
            round(el["bbox"][0], 2),
            round(el["bbox"][1], 2),
            round(el["bbox"][2], 2),
            round(el["bbox"][3], 2),
            round(el["center"][0], 2),
            round(el["center"][1], 2),
            round(el.get("fill_color", (0.2, 0.5, 0.95, 1.0))[0], 3),
            round(el.get("fill_color", (0.2, 0.5, 0.95, 1.0))[1], 3),
            round(el.get("fill_color", (0.2, 0.5, 0.95, 1.0))[2], 3),
            bool(el.get("fill_color", (0, 0, 0, 0))[3] > 0.005),
        )
        for el in elements
    ])

    bg_top = _hex_to_rgb01(plan.get("background", {}).get("top_rgb"), (0.59, 0.72, 1.00))
    bg_bot = _hex_to_rgb01(plan.get("background", {}).get("bottom_rgb"), (0.54, 0.68, 0.99))
    groups_repr = repr(plan.get("groups", []))
    flow_links_repr = repr(plan.get("flow_links", []))
    scene_summary = str(plan.get("scene_summary") or "Choreographed SVG Vector Animation").replace('"""', "")

    script = f'''"""
RenderPy Vision + Structural Choreography Engine
{scene_summary}
"""
from __future__ import annotations
import cairo
import math

W = {width}
H = {height}
FPS = {fps}
DURATION = {duration:.1f}

{elements_defs}

_element_drawers = [{elements_list}]
_clip_traces = [{traces_list}]
_ELEM_META = {elem_meta}
_CHOREO_GROUPS = {groups_repr}
_FLOW_LINKS = {flow_links_repr}
_FIT_VB = ({fx:.3f}, {fy:.3f}, {fw:.3f}, {fh:.3f})


def _clamp01(x: float) -> float:
    return 0.0 if x < 0.0 else (1.0 if x > 1.0 else x)


def _ease_out_back(x: float) -> float:
    x = _clamp01(x)
    c1 = 1.70158
    return 1.0 + (c1 + 1.0) * pow(x - 1.0, 3) + c1 * pow(x - 1.0, 2)


def _ease_out_cubic(x: float) -> float:
    x = _clamp01(x)
    return 1.0 - pow(1.0 - x, 3)


def _ease_io(x: float) -> float:
    x = _clamp01(x)
    return 4.0 * x * x * x if x < 0.5 else 1.0 - pow(-2.0 * x + 2.0, 3) / 2.0


def _lifecycle(u: float, delay: float, dur: float, min_scale: float = 0.22) -> tuple[float, float]:
    if dur <= 0.001:
        return 1.0, 1.0
    if u < delay:
        return min_scale, 0.0
    if u < delay + dur:
        p = (u - delay) / dur
        sc = max(min_scale, min_scale + (1.0 - min_scale) * _ease_out_back(p))
        return sc, _clamp01(p * 4.5)
    if u >= 0.89:
        p = (u - 0.89) / 0.11
        e = _ease_io(p)
        return max(min_scale, 1.0 - 0.15 * e), max(0.0, 1.0 - e)
    return 1.0, 1.0


def _eval_group_state(u: float, g: dict) -> dict:
    role = g.get("role", "detail")
    delay = float(g.get("enter_delay", 0.0))
    dur = float(g.get("enter_dur", 0.12))
    phase = float(g.get("phase", 0.0))
    grounded = bool(g.get("grounded", False))
    fw, fh = _FIT_VB[2], _FIT_VB[3]

    if role == "backdrop":
        breath = float(g.get("breath", 0.025))
        tilt = float(g.get("tilt_rot", 0.025)) or 0.025
        sc = 1.0 + breath * math.sin(u * 2.0 * math.pi + phase)
        rot = tilt * math.sin(u * 2.0 * math.pi + phase)
        return {{"sc": sc, "al": 1.0, "tx": 0.0, "ty": 0.0, "rot": rot, "wave": 0.0}}

    if role == "shadow_base":
        sc, al = _lifecycle(u, delay, dur, min_scale=0.72)
        sc *= (1.0 - 0.025 * math.sin(u * 2.0 * math.pi + phase))
        return {{"sc": sc, "al": al, "tx": 0.0, "ty": 0.0, "rot": 0.0, "wave": 0.0}}

    if role == "particles":
        return {{"sc": 1.0, "al": 1.0, "tx": 0.0, "ty": 0.0, "rot": 0.0, "wave": 0.0}}

    # Structural attached parts (keyboard chassis or header entering with main_window) stay 1:1 locked to parent transform
    if g.get("parent_group") and (role == "chassis" or (role == "header" and delay <= 0.001)):
        return {{"sc": 1.0, "al": 1.0, "tx": 0.0, "ty": 0.0, "rot": 0.0, "wave": 0.0}}

    if role == "chassis":
        sc, al = _lifecycle(u, delay, dur, min_scale=0.80)
        return {{"sc": sc, "al": al, "tx": 0.0, "ty": 0.0, "rot": 0.0, "wave": 0.0}}

    min_sc = 0.80 if (grounded or role in ("container", "header", "hero")) else (0.65 if role == "progress_row" else 0.24)
    sc, al = _lifecycle(u, delay, dur, min_scale=min_sc)
    tx = 0.0
    bob_amp = float(g.get("bob_y", 0.0))
    if grounded:
        bob_amp = max(-0.002, min(0.002, bob_amp))
    ty = bob_amp * fh * math.sin(u * 2.0 * math.pi + phase)
    if not grounded and abs(float(g.get("levitate_y", 0.0))) > 0.0001:
        ty += float(g.get("levitate_y", 0.0)) * fh * math.sin(u * 2.0 * math.pi + phase)
    rot = 0.0 if grounded else float(g.get("tilt_rot", 0.0)) * math.sin(u * 2.0 * math.pi + phase)
    if role == "emblem":
        breath = float(g.get("breath", 0.022)) or 0.022
        sc *= (1.0 + breath * math.sin(u * 2.0 * math.pi + phase))

    wave = 0.0
    hover_idx = int(g.get("hover_idx", -1))
    if role == "card" and (hover_idx >= 0 or abs(float(g.get("hover_lift", 0.0))) > 0.0001):
        idx_val = max(0, hover_idx)
        wave = math.exp(-pow(((u * 1.25 - 0.28 - idx_val * 0.115) % 1.0) * 3.4, 2.0))
        lift = float(g.get("hover_lift", -0.026)) or -0.026
        ty += lift * fh * wave
        sc *= (1.0 + 0.028 * wave)
    return {{"sc": sc, "al": al, "tx": tx, "ty": ty, "rot": rot, "wave": wave}}


def _apply_pivot_transform(cr: cairo.Context, pivot: list, state: dict) -> None:
    px, py = pivot[0], pivot[1]
    cr.translate(px + state["tx"], py + state["ty"])
    if abs(state["rot"]) > 0.0005:
        cr.rotate(state["rot"])
    if abs(state["sc"] - 1.0) > 0.0005:
        s_val = max(0.005, state["sc"])
        cr.scale(s_val, s_val)
    cr.translate(-px, -py)


def _draw_clip_fill(cr: cairo.Context, elem_i: int, gspec: dict, u: float, al: float) -> None:
    bx1, by1, bx2, by2 = _ELEM_META[elem_i][0:4]
    bw = max(1.0, bx2 - bx1)
    bh = max(1.0, by2 - by1)
    start_u = float(gspec.get("start_u", 0.14))
    end_u = max(start_u + 0.05, float(gspec.get("end_u", 0.84)))
    min_f = float(gspec.get("min_frac", 0.15))
    max_f = float(gspec.get("max_frac", 0.96))

    if u < start_u:
        frac = min_f
    elif u < end_u:
        frac = min_f + (max_f - min_f) * _ease_io((u - start_u) / (end_u - start_u))
    else:
        reset_p = _clamp01((u - end_u) / max(0.04, 1.0 - end_u))
        frac = max(min_f, max_f - (max_f - min_f) * reset_p)

    direction = gspec.get("direction", "right")
    cr.save()
    if direction == "up":
        cur_h = bh * frac
        cr.rectangle(bx1 - 2.0, by2 - cur_h - 1.0, bw + 4.0, cur_h + 2.0)
    else:
        cur_w = bw * frac
        cr.rectangle(bx1 - 1.0, by1 - 2.0, cur_w + 2.0, bh + 4.0)
    cr.clip()
    _element_drawers[elem_i](cr, mode='all', alpha=al)

    # Glossy moving highlight sheen across progress bar
    if direction == "right":
        cyc = (u * 2.0) % 1.0
        sh_x = bx1 - 24.0 + (bw * frac + 48.0) * cyc
        pat = cairo.LinearGradient(sh_x - 16.0, by1, sh_x + 16.0, by1)
        pat.add_color_stop_rgba(0.0, 1.0, 1.0, 1.0, 0.0)
        pat.add_color_stop_rgba(0.5, 1.0, 1.0, 1.0, 0.34 * al)
        pat.add_color_stop_rgba(1.0, 1.0, 1.0, 1.0, 0.0)
        cr.set_source(pat)
        cr.rectangle(bx1, by1, bw * frac, bh)
        cr.fill()
    cr.restore()


def _draw_clipped_conveyor(cr: cairo.Context, elem_i: int, clip_from: int, freq: float, u: float, al: float) -> None:
    """Animate upload/download arrow visibly across every frame without empty-circle dead zones."""
    if not (0 <= clip_from < len(_clip_traces)):
        cyc = (u * freq) % 1.0
        eh = max(2.0, _ELEM_META[elem_i][3] - _ELEM_META[elem_i][1])
        dy = -max(3.5, eh * 0.24) * math.sin(cyc * math.pi) + eh * 0.08
        _element_drawers[elem_i](cr, mode='all', alpha=al, ty=dy)
        return

    bx1, by1, bx2, by2 = _ELEM_META[elem_i][0:4]
    cx1, cy1, cx2, cy2 = _ELEM_META[clip_from][0:4]
    eh = max(2.0, by2 - by1)
    ch = max(4.0, cy2 - cy1)
    cyc = (u * freq) % 1.0

    cr.save()
    _clip_traces[clip_from](cr)
    cr.clip()

    top_margin = max(0.0, by1 - cy1)
    bot_margin = max(0.0, cy2 - by2)
    if ch >= eh * 1.55 and min(top_margin, bot_margin) >= eh * 0.22:
        # Enclosing circle/plate has symmetric room above+below: multi-copy upward conveyor
        span = max(ch * 0.88, eh * 1.45)
        for off in (-1.0, 0.0, 1.0):
            prog = cyc + off
            dy = (0.5 - prog) * span
            edge_a = _clamp01(1.0 - max(0.0, (abs(dy) - ch * 0.36) / max(4.0, ch * 0.16)))
            if edge_a > 0.05:
                _element_drawers[elem_i](cr, mode='all', alpha=al * edge_a, ty=dy)
    else:
        # Flush/tight cloud silhouette: brisk opaque upward glide inside mask without bottom clipping
        up_span = min(max(2.5, top_margin * 0.65), max(3.5, eh * 0.22))
        dy = -up_span * (0.5 - 0.5 * math.cos(cyc * 2.0 * math.pi))
        _element_drawers[elem_i](cr, mode='all', alpha=al, ty=dy)
    cr.restore()


def _draw_burst_ring(cr: cairo.Context, elem_i: int, gspec: dict, u: float, al: float, fh: float) -> None:
    start_u = float(gspec.get("start_u", 0.30))
    dur_u = max(0.05, float(gspec.get("dur_u", 0.28)))
    if not (start_u <= u <= start_u + dur_u):
        return
    bp = (u - start_u) / dur_u
    cx, cy = _ELEM_META[elem_i][4], _ELEM_META[elem_i][5]
    mr, mg, mb = _ELEM_META[elem_i][6], _ELEM_META[elem_i][7], _ELEM_META[elem_i][8]
    ring_sc = 1.0 + 0.32 * _ease_out_cubic(bp)
    ring_al = (1.0 - bp) * 0.42 * al
    cr.save()
    cr.translate(cx, cy)
    cr.scale(ring_sc, ring_sc)
    cr.translate(-cx, -cy)
    _clip_traces[elem_i](cr)
    cr.set_source_rgba(mr, mg, mb, ring_al)
    cr.set_line_width(max(1.5, fh * 0.008 * (1.0 - bp * 0.7)))
    cr.stroke()
    cr.restore()


def render(t: float) -> cairo.ImageSurface:
    surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    cr = cairo.Context(surface)
    u = (t % DURATION) / DURATION

    pat = cairo.LinearGradient(0.0, 0.0, W, H)
    pat.add_color_stop_rgba(0.0, {bg_top[0]:.3f}, {bg_top[1]:.3f}, {bg_top[2]:.3f}, 1.0)
    pat.add_color_stop_rgba(1.0, {bg_bot[0]:.3f}, {bg_bot[1]:.3f}, {bg_bot[2]:.3f}, 1.0)
    cr.set_source(pat)
    cr.paint()

    fx, fy, fw, fh = _FIT_VB
    fit_scale = min((W * 0.90) / fw, (H * 0.90) / fh)
    cr.save()
    cr.translate(W * 0.5, H * 0.5)
    cr.scale(fit_scale, fit_scale)
    cr.translate(-(fx + fw * 0.5), -(fy + fh * 0.5))

    groups_by_name = {{g["name"]: g for g in _CHOREO_GROUPS}}
    states = {{g["name"]: _eval_group_state(u, g) for g in _CHOREO_GROUPS}}
    shadow_dy_val = max(2.2, fh * 0.014)

    for g in _CHOREO_GROUPS:
        gname = g["name"]
        st = states[gname]
        al = st["al"]

        chain = []
        pg = g.get("parent_group")
        guard = 0
        while pg and pg in groups_by_name and guard < 6:
            chain.append(pg)
            pg = groups_by_name[pg].get("parent_group")
            guard += 1
        chain.reverse()

        for p_name in chain:
            al *= states[p_name]["al"]
        if al <= 0.005:
            continue

        cr.save()
        for p_name in chain:
            _apply_pivot_transform(cr, groups_by_name[p_name]["pivot"], states[p_name])

        role = g.get("role", "detail")
        if role == "particles":
            for idx_p, elem_i in enumerate(g["elements"]):
                ph = float(idx_p) * 1.15
                dx = fw * 0.012 * math.sin(u * 2.0 * math.pi + ph)
                dy = -fh * 0.018 * math.cos(u * 2.0 * math.pi + ph)
                da = 0.70 + 0.30 * math.sin(u * 4.0 * math.pi + ph)
                _element_drawers[elem_i](cr, mode='all', alpha=da * al, tx=dx, ty=dy)
        else:
            _apply_pivot_transform(cr, g["pivot"], st)
            gestures = g.get("gestures") or {{}}
            has_shadow = bool(g.get("shadow"))
            wave = st["wave"]

            for pos_in_grp, elem_i in enumerate(g["elements"]):
                gspec = gestures.get(str(elem_i))
                e_al = al
                e_sc = 1.0
                e_tx = 0.0
                e_ty = 0.0
                e_rot = 0.0
                stroke_frac = 1.0

                if gspec:
                    kind = gspec.get("kind", "")
                    amp = float(gspec.get("amp", 0.06))
                    freq = float(gspec.get("freq", 2.0))
                    gph = float(gspec.get("phase", 0.0))

                    if kind == "clip_fill":
                        _draw_clip_fill(cr, elem_i, gspec, u, e_al)
                        continue
                    elif kind == "clipped_rise":
                        cf = gspec.get("clip_from")
                        if cf is not None:
                            _draw_clipped_conveyor(cr, elem_i, int(cf), freq, u, e_al)
                            continue
                        kind = "rise_loop"
                    elif kind == "burst_ring":
                        _draw_burst_ring(cr, elem_i, gspec, u, e_al, fh)
                        # Also render the base shield/emblem itself
                    elif kind == "stroke_draw":
                        su = float(gspec.get("start_u", 0.24))
                        du = max(0.05, float(gspec.get("dur_u", 0.18)))
                        stroke_frac = _ease_io(_clamp01((u - su) / du))
                        if u >= su + du:
                            e_sc = 1.0 + 0.04 * math.sin(u * 4.0 * math.pi)
                    elif kind == "wiggle":
                        e_rot = amp * math.sin(u * 4.0 * math.pi + gph) * (0.50 + 0.50 * wave)
                    elif kind == "pulse":
                        e_sc = 1.0 + amp * (0.50 + 0.50 * wave) * math.sin(u * 2.0 * freq * math.pi + gph)
                    elif kind == "rise_loop":
                        cyc = (u * freq) % 1.0
                        e_ty = -max(0.02, abs(amp)) * fh * math.sin(cyc * math.pi)
                    elif kind == "peek_y":
                        e_ty = -max(0.015, abs(amp)) * fh * math.sin(u * 2.0 * freq * math.pi + gph)
                    elif kind == "twinkle":
                        e_al *= max(0.35, 1.0 - abs(amp) + abs(amp) * math.sin(u * 2.0 * freq * math.pi + gph))
                    elif kind == "spin":
                        e_rot = u * 2.0 * math.pi * (1.0 if amp >= 0 else -1.0)
                    elif kind == "pop_dot":
                        d_sc, d_al = _lifecycle(u, float(gspec.get("delay", 0.03)), 0.09, min_scale=0.05)
                        e_sc = d_sc
                        e_al *= d_al

                draw_shadow = (pos_in_grp == 0) and (has_shadow or wave > 0.08)
                sh_a = (0.14 if has_shadow else 0.0) + (0.09 * wave if wave > 0.05 else 0.0)
                _element_drawers[elem_i](
                    cr,
                    mode='all',
                    alpha=e_al,
                    scale=e_sc,
                    tx=e_tx,
                    ty=e_ty,
                    rot=e_rot,
                    shadow=draw_shadow,
                    shadow_dy=shadow_dy_val + (fh * 0.006 * wave),
                    shadow_alpha=min(0.24, sh_a),
                    stroke_frac=stroke_frac,
                )

        cr.restore()

    # Optional group-to-group data transfer packets along curved arcs
    if _FLOW_LINKS and 0.20 <= u <= 0.88:
        link_fade = _clamp01((u - 0.20) * 8.0) * _clamp01((0.88 - u) * 8.0)
        for fl in _FLOW_LINKS:
            ga = groups_by_name.get(fl.get("from"))
            gb = groups_by_name.get(fl.get("to"))
            if not ga or not gb:
                continue
            p0 = ga["pivot"]
            p2 = gb["pivot"]
            mid_x = (p0[0] + p2[0]) * 0.5
            mid_y = min(p0[1], p2[1]) - fh * 0.14
            pr, pg, pb = fl.get("rgb", [0.20, 0.52, 0.95])
            dot_r = max(2.2, fh * 0.011)
            for pk in range(3):
                tp = (u * 2.0 + pk * 0.33) % 1.0
                omt = 1.0 - tp
                px_k = omt * omt * p0[0] + 2.0 * omt * tp * mid_x + tp * tp * p2[0]
                py_k = omt * omt * p0[1] + 2.0 * omt * tp * mid_y + tp * tp * p2[1]
                fa = math.sin(tp * math.pi) * link_fade
                if fa > 0.02:
                    cr.set_source_rgba(pr, pg, pb, 0.22 * fa)
                    cr.arc(px_k, py_k, dot_r * 1.9, 0.0, 2.0 * math.pi)
                    cr.fill()
                    cr.set_source_rgba(pr, pg, pb, 0.85 * fa)
                    cr.arc(px_k, py_k, dot_r, 0.0, 2.0 * math.pi)
                    cr.fill()

    cr.restore()
    return surface
'''
    return script.strip()


def generate_svg_animation_code(
    svg_data: Dict[str, Any],
    preset: str = "outline_draw",
    duration: float = 5.0,
    width: int = 1920,
    height: int = 1080,
    fps: int = 30,
) -> str:
    """Generate high-performance, studio-grade PyCairo animation script for the SVG."""
    if preset in ("ui_stagger", "auto", "choreograph"):
        default_plan = _build_default_choreography(svg_data)
        return _compile_choreography_script(svg_data, default_plan, duration, width, height, fps)

    vb = svg_data.get("viewBox", [0, 0, 800, 600])
    vb_min_x, vb_min_y, vb_w, vb_h = vb[0], vb[1], max(1.0, vb[2]), max(1.0, vb[3])
    elements = svg_data.get("elements", [])
    elements_defs, elements_list, _ = _build_element_blocks(elements, vb_min_x, vb_min_y, vb_w, vb_h, None)
    elem_count = len(elements)

    if preset == "cyber_neon":
        render_logic = f"""
    # ── Preset: Cyber Neon Glow & Pulse ──
    u = (t % DURATION) / DURATION
    pat = cairo.RadialGradient(W / 2, H / 2, 80, W / 2, H / 2, W * 0.7)
    pat.add_color_stop_rgba(0.0, 0.05, 0.08, 0.16, 1.0)
    pat.add_color_stop_rgba(1.0, 0.01, 0.02, 0.05, 1.0)
    cr.set_source(pat)
    cr.paint()

    # Tech grid
    cr.save()
    cr.set_source_rgba(0.0, 0.6, 1.0, 0.035)
    cr.set_line_width(1.0)
    grid_spacing = 60
    offset_y = (u * 3.0 * 60.0) % grid_spacing
    for gx in range(0, W, grid_spacing):
        cr.move_to(gx, 0)
        cr.line_to(gx, H)
    for gy in range(0, H, grid_spacing):
        cr.move_to(0, gy + offset_y)
        cr.line_to(W, gy + offset_y)
    cr.stroke()
    cr.restore()

    # Center and scale
    cr.save()
    target_w = W * 0.62
    target_h = H * 0.62
    scale = min(target_w / {vb_w}, target_h / {vb_h})
    cr.translate(W / 2, H / 2)

    pulse = 0.85 + 0.22 * math.sin(u * 4.0 * math.pi)
    cr.scale(scale * (1.0 + 0.015 * math.sin(u * 2.0 * math.pi)), scale * (1.0 + 0.015 * math.sin(u * 2.0 * math.pi)))
    cr.translate(-({vb_min_x} + {vb_w} / 2), -({vb_min_y} + {vb_h} / 2))

    cr.set_operator(cairo.OPERATOR_ADD)
    for k in range({elem_count}):
        draw_fn = _element_drawers[k]
        draw_fn(cr, mode='stroke', alpha=0.35 * pulse, glow=True)
        draw_fn(cr, mode='stroke', alpha=0.95 * pulse, glow=False)
        draw_fn(cr, mode='fill', alpha=0.45 * pulse, glow=False)

    cr.restore()
"""

    elif preset == "float_3d":
        render_logic = f"""
    # ── Preset: 3D Floating & Tilt ──
    u = (t % DURATION) / DURATION
    pat = cairo.RadialGradient(W * 0.45, H * 0.35, 100, W / 2, H / 2, W * 0.8)
    pat.add_color_stop_rgba(0.0, 0.12, 0.15, 0.24, 1.0)
    pat.add_color_stop_rgba(1.0, 0.03, 0.04, 0.07, 1.0)
    cr.set_source(pat)
    cr.paint()

    levitation = -28.0 * math.sin(u * 2.0 * math.pi)
    pitch_angle = 0.065 * math.sin(u * 2.0 * math.pi)
    yaw_angle = 0.045 * math.cos(u * 2.0 * math.pi)

    # Dynamic Ground Drop Shadow
    shadow_w = W * 0.35 * (1.0 - levitation * 0.005)
    shadow_h = 24.0 * (1.0 - levitation * 0.005)
    shadow_alpha = max(0.1, 0.38 + levitation * 0.004)
    cr.save()
    cr.translate(W / 2, H * 0.78)
    spat = cairo.RadialGradient(0, 0, 10, 0, 0, shadow_w / 2)
    spat.add_color_stop_rgba(0.0, 0.0, 0.0, 0.0, shadow_alpha)
    spat.add_color_stop_rgba(1.0, 0.0, 0.0, 0.0, 0.0)
    cr.scale(1.0, shadow_h / shadow_w)
    cr.set_source(spat)
    cr.arc(0, 0, shadow_w / 2, 0, 2 * math.pi)
    cr.fill()
    cr.restore()

    # Draw Floating Vector Object with Affine Shear Matrix
    cr.save()
    target_w = W * 0.58
    target_h = H * 0.58
    scale = min(target_w / {vb_w}, target_h / {vb_h})
    cr.translate(W / 2, H / 2 + levitation)

    tilt_matrix = cairo.Matrix(1.0, pitch_angle, yaw_angle, 1.0, 0.0, 0.0)
    cr.transform(tilt_matrix)
    cr.scale(scale, scale)
    cr.translate(-({vb_min_x} + {vb_w} / 2), -({vb_min_y} + {vb_h} / 2))

    for k in range({elem_count}):
        draw_fn = _element_drawers[k]
        draw_fn(cr, mode='all', alpha=0.98)

    cr.restore()
"""

    elif preset == "elastic_bounce":
        render_logic = f"""
    # ── Preset: Elastic Pop & Bounce ──
    u = (t % DURATION) / DURATION
    pat = cairo.RadialGradient(W / 2, H / 2, 50, W / 2, H / 2, W * 0.75)
    pat.add_color_stop_rgba(0.0, 0.10, 0.12, 0.18, 1.0)
    pat.add_color_stop_rgba(1.0, 0.02, 0.03, 0.06, 1.0)
    cr.set_source(pat)
    cr.paint()

    pop_t = min(1.0, u / 0.35)
    if pop_t < 1.0:
        scale_factor = math.sin(-13.0 * (pop_t + 1.0) * math.pi / 2.0) * math.pow(2.0, -10.0 * pop_t) + 1.0
        alpha = min(1.0, pop_t * 2.5)
    else:
        loop_t = (u - 0.35) / 0.65
        scale_factor = 1.0 + 0.038 * math.sin(loop_t * 6.0 * math.pi)
        alpha = 1.0

    # Ground Shockwave ring upon landing (at u ~ 0.25)
    if 0.18 <= u <= 0.65:
        wave_p = (u - 0.18) / 0.47
        wave_r = 120 + wave_p * 280
        wave_alpha = (1.0 - wave_p) * 0.45
        cr.save()
        cr.set_source_rgba(0.2, 0.7, 1.0, wave_alpha)
        cr.set_line_width(4.0 * (1.0 - wave_p))
        cr.arc(W / 2, H / 2, wave_r, 0, 2 * math.pi)
        cr.stroke()
        cr.restore()

    # Center and render SVG
    cr.save()
    target_w = W * 0.60
    target_h = H * 0.60
    base_scale = min(target_w / {vb_w}, target_h / {vb_h})
    cr.translate(W / 2, H / 2)
    cr.scale(base_scale * max(0.001, scale_factor), base_scale * max(0.001, scale_factor))
    cr.translate(-({vb_min_x} + {vb_w} / 2), -({vb_min_y} + {vb_h} / 2))

    for k in range({elem_count}):
        draw_fn = _element_drawers[k]
        draw_fn(cr, mode='all', alpha=alpha)

    cr.restore()
"""

    else:
        # Default: "outline_draw"
        render_logic = f"""
    # ── Preset: Stroke Draw & Reveal ──
    u = (t % DURATION) / DURATION
    pat = cairo.RadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.7)
    pat.add_color_stop_rgba(0.0, 0.09, 0.11, 0.17, 1.0)
    pat.add_color_stop_rgba(1.0, 0.02, 0.03, 0.05, 1.0)
    cr.set_source(pat)
    cr.paint()

    draw_progress = min(1.0, u / 0.55)
    fill_alpha = max(0.0, min(1.0, (u - 0.35) / 0.35))
    glow_intensity = 0.5 + 0.5 * math.sin(u * 4.0 * math.pi) if u > 0.55 else draw_progress

    cr.save()
    target_w = W * 0.62
    target_h = H * 0.62
    scale = min(target_w / {vb_w}, target_h / {vb_h})
    cr.translate(W / 2, H / 2)

    if u > 0.55:
        float_y = 12.0 * math.sin((u - 0.55) / 0.45 * 2.0 * math.pi)
        cr.translate(0, float_y)

    cr.scale(scale, scale)
    cr.translate(-({vb_min_x} + {vb_w} / 2), -({vb_min_y} + {vb_h} / 2))

    for k in range({elem_count}):
        draw_fn = _element_drawers[k]
        draw_fn(cr, mode='stroke', alpha=1.0, glow=False)
        if draw_progress < 1.0 or u > 0.55:
            draw_fn(cr, mode='stroke', alpha=0.35 * glow_intensity, glow=True)
        if fill_alpha > 0.01:
            draw_fn(cr, mode='fill', alpha=fill_alpha, glow=False)

    cr.restore()
"""

    elements_list = ", ".join([f"_draw_elem_{k}" for k in range(elem_count)])

    script_template = f'''"""
RenderPy Vector Motion Engine
Generated script for animated SVG vector rendering.
Preset: {preset}
"""
from __future__ import annotations
import cairo
import math

W = {width}
H = {height}
FPS = {fps}
DURATION = {duration:.1f}

{elements_defs}

_element_drawers = [{elements_list}]

def render(t: float) -> cairo.ImageSurface:
    surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
    cr = cairo.Context(surface)
{render_logic}
    return surface
'''
    return script_template.strip()


# ── AI Vector Motion Generation ───────────────────────────────────────────────

SVG_AI_SYSTEM_PROMPT = """You are an elite PyCairo vector motion graphics animator for RenderPy.
You will be provided an SVG graphic's geometry, dimensions, colors, and a user motion request.
Your job is to generate a complete, valid Python script that renders this animation using PyCairo.

RenderPy Script Contract:
- Must define module constants: W = int, H = int, FPS = int, DURATION = float
- Must define: def render(t: float) -> cairo.ImageSurface
  where t is time in seconds from 0.0 to DURATION (compute u = (t % DURATION) / DURATION).
- Inside render(t):
  surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
  cr = cairo.Context(surface)
  # Animate vector shapes mathematically
  return surface

Return ONLY executable Python code inside a ```python ``` markdown block. No conversational prose.
"""


def generate_svg_animation(
    svg_content: str,
    preset: str = "auto",
    prompt: str = "",
    duration: float = 5.0,
    width: int = 1920,
    height: int = 1080,
    fps: int = 30,
    api_key: Optional[str] = None,
    model: Optional[str] = None,
) -> Dict[str, Any]:
    """Master entry point: Parse SVG, inspect & choreograph (Vision AI + Structural Engine), and validate."""
    # 1. Parse SVG document
    parse_res = parse_svg_document(svg_content)
    if not parse_res.get("success"):
        return parse_res

    if parse_res.get("elements_count", 0) == 0:
        return {"success": False, "error": "No drawable vector elements found in SVG."}

    # 2. Decide: Classic Preset vs Hybrid Vision Choreography (auto / custom_ai / choreograph)
    classic_presets = ("outline_draw", "cyber_neon", "float_3d", "elastic_bounce", "ui_stagger")
    normalized_preset = (preset or "").strip() or "auto"
    use_choreographer = (
        normalized_preset in ("auto", "choreograph", "custom_ai")
        or bool(prompt.strip())
        or normalized_preset not in classic_presets
    )

    code: str = ""
    used_model: str = "structural-choreographer"
    choreography_summary: Optional[str] = None
    qa_report: Optional[Dict[str, Any]] = None

    if use_choreographer:
        default_plan = _build_default_choreography(parse_res)
        key = (api_key or _get_api_key()).strip()
        clean_png: Optional[bytes] = None
        if key:
            plan, used_model, clean_png = _direct_svg_choreography_with_vision(
                parse_res=parse_res,
                default_plan=default_plan,
                user_prompt=prompt,
                api_key=key,
                model=model,
            )
        else:
            plan = default_plan

        plan, qa_report = _verify_and_heal_choreography(
            parse_res=parse_res,
            plan=plan,
            default_plan=default_plan,
            clean_png=clean_png,
            duration=duration,
            api_key=key,
            model=model,
        )
        choreography_summary = plan.get("scene_summary")
        code = _compile_choreography_script(parse_res, plan, duration, width, height, fps)
        effective_mode = "custom_ai" if prompt.strip() else "auto_choreography"
    else:
        used_model = "preset-engine"
        effective_mode = normalized_preset
        code = generate_svg_animation_code(parse_res, normalized_preset, duration, width, height, fps)

    # 3. Validate Generated Code
    val_err = _validate_script(code)
    if val_err:
        if use_choreographer:
            fallback_plan = _build_default_choreography(parse_res)
            code = _compile_choreography_script(parse_res, fallback_plan, duration, width, height, fps)
            used_model = "structural-choreographer"
        else:
            return {"success": False, "error": f"Generated preset script failed validation: {val_err}"}

    safe_mode = re.sub(r"[^a-zA-Z0-9_-]", "_", effective_mode)

    # 4. Save to temporary script file
    upload_dir = os.path.join(tempfile.gettempdir(), "renderpy_studio_uploads")
    os.makedirs(upload_dir, exist_ok=True)
    out_script = os.path.join(upload_dir, f"svg_motion_{safe_mode}_{int(duration)}s.py")
    with open(out_script, "w", encoding="utf-8") as fh:
        fh.write(code)

    # 5. Inspect Script with Bridge for UI metadata
    bridge = RenderPyBridge()
    meta = bridge.inspect_script(out_script)

    return {
        "success": True,
        "script_path": out_script,
        "code": code,
        "metadata": meta,
        "elements_count": parse_res.get("elements_count"),
        "palette": parse_res.get("palette"),
        "viewBox": parse_res.get("viewBox"),
        "model_used": used_model,
        "preset": effective_mode,
        "choreography_summary": choreography_summary,
        "qa_report": qa_report,
    }
