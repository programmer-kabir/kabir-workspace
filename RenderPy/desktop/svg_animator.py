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

def _extract_style(elem: ET.Element, inherited_style: Dict[str, Any]) -> Dict[str, Any]:
    """Extract merged styles from element attributes and inline style attribute."""
    style = dict(inherited_style)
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

    elements: List[Dict[str, Any]] = []
    palette_set = set()

    def walk_tree(node: ET.Element, current_style: Dict[str, Any]):
        tag = node.tag.split("}")[-1]
        node_style = _extract_style(node, current_style)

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
            if w > 0 and h > 0:
                calls = [
                    ("move_to", (x, y)),
                    ("line_to", (x + w, y)),
                    ("line_to", (x + w, y + h)),
                    ("line_to", (x, y + h)),
                    ("close_path", ()),
                ]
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
        el["length"] = max(10.0, round(el_len, 2))
        total_path_len += el["length"]

    return {
        "success": True,
        "viewBox": [vb_min_x, vb_min_y, vb_w, vb_h],
        "elements_count": len(elements),
        "total_path_length": round(total_path_len, 2),
        "palette": list(palette_set)[:12],
        "elements": elements,
    }


# ── Motion Presets Code Generation ───────────────────────────────────────────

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


def generate_svg_animation_code(
    svg_data: Dict[str, Any],
    preset: str = "outline_draw",
    duration: float = 5.0,
    width: int = 1920,
    height: int = 1080,
    fps: int = 30,
) -> str:
    """Generate high-performance, studio-grade PyCairo animation script for the SVG."""
    vb = svg_data.get("viewBox", [0, 0, 800, 600])
    vb_min_x, vb_min_y, vb_w, vb_h = vb[0], vb[1], vb[2], vb[3]
    elements = svg_data.get("elements", [])

    element_blocks = []
    for idx, el in enumerate(elements):
        calls_py = _serialize_cairo_calls(el["calls"])
        fc = el.get("fill_color", (1.0, 1.0, 1.0, 1.0))
        sw = max(1.0, el.get("stroke_width", 1.5))

        block = f"""
def _draw_elem_{idx}(cr, mode='all', alpha=1.0, glow=False):
    cr.new_sub_path()
{calls_py}
    if mode == 'stroke' or glow:
        cr.set_line_width({sw} * (2.5 if glow else 1.0))
        if glow:
            cr.set_source_rgba({fc[0]:.3f}, {fc[1]:.3f}, {fc[2]:.3f}, 0.25 * alpha)
            cr.stroke_preserve()
        else:
            cr.set_source_rgba({fc[0]:.3f}, {fc[1]:.3f}, {fc[2]:.3f}, 0.95 * alpha)
            cr.stroke_preserve()
    if mode in ('fill', 'all') and not glow:
        cr.set_source_rgba({fc[0]:.3f}, {fc[1]:.3f}, {fc[2]:.3f}, {fc[3]:.3f} * alpha)
        cr.fill_preserve()
    cr.new_path()
"""
        element_blocks.append(block)

    elements_defs = "\n".join(element_blocks)
    elem_count = len(elements)

    if preset == "cyber_neon":
        render_logic = f"""
    # ── Preset: Cyber Neon Glow & Pulse ──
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
    offset_y = (t * 60) % grid_spacing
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

    pulse = 0.85 + 0.22 * math.sin(t * 4.0 * math.pi)
    cr.scale(scale * (1.0 + 0.015 * math.sin(t * 2 * math.pi)), scale * (1.0 + 0.015 * math.sin(t * 2 * math.pi)))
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
    pat = cairo.RadialGradient(W * 0.45, H * 0.35, 100, W / 2, H / 2, W * 0.8)
    pat.add_color_stop_rgba(0.0, 0.12, 0.15, 0.24, 1.0)
    pat.add_color_stop_rgba(1.0, 0.03, 0.04, 0.07, 1.0)
    cr.set_source(pat)
    cr.paint()

    levitation = -28.0 * math.sin(t * 2.0 * math.pi)
    pitch_angle = 0.065 * math.sin(t * 2.0 * math.pi)
    yaw_angle = 0.045 * math.cos(t * 2.0 * math.pi)

    # Dynamic Ground Drop Shadow
    shadow_w = W * 0.35 * (1.0 - levitation * 0.005)
    shadow_h = 24.0 * (1.0 - levitation * 0.005)
    shadow_alpha = max(0.1, 0.38 + levitation * 0.004)
    cr.save()
    cr.translate(W / 2, H * 0.78)
    spat = cairo.RadialGradient(0, 0, 10, 0, 0, shadow_w / 2)
    spat.add_color_stop_rgba(0.0, 0.0, 0.0, shadow_alpha)
    spat.add_color_stop_rgba(1.0, 0.0, 0.0, 0.0)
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
    pat = cairo.RadialGradient(W / 2, H / 2, 50, W / 2, H / 2, W * 0.75)
    pat.add_color_stop_rgba(0.0, 0.10, 0.12, 0.18, 1.0)
    pat.add_color_stop_rgba(1.0, 0.02, 0.03, 0.06, 1.0)
    cr.set_source(pat)
    cr.paint()

    pop_t = min(1.0, t / 0.35)
    if pop_t < 1.0:
        scale_factor = math.sin(-13.0 * (pop_t + 1.0) * math.pi / 2.0) * math.pow(2.0, -10.0 * pop_t) + 1.0
        alpha = min(1.0, pop_t * 2.5)
    else:
        loop_t = (t - 0.35) / 0.65
        scale_factor = 1.0 + 0.038 * math.sin(loop_t * 6.0 * math.pi)
        alpha = 1.0

    # Ground Shockwave ring upon landing (at t ~ 0.25)
    if 0.18 <= t <= 0.65:
        wave_p = (t - 0.18) / 0.47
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
    pat = cairo.RadialGradient(W / 2, H / 2, 60, W / 2, H / 2, W * 0.7)
    pat.add_color_stop_rgba(0.0, 0.09, 0.11, 0.17, 1.0)
    pat.add_color_stop_rgba(1.0, 0.02, 0.03, 0.05, 1.0)
    cr.set_source(pat)
    cr.paint()

    draw_progress = min(1.0, t / 0.60)
    fill_alpha = max(0.0, min(1.0, (t - 0.45) / 0.40))
    glow_intensity = 0.5 + 0.5 * math.sin(t * 3.0 * math.pi) if t > 0.60 else draw_progress

    cr.save()
    target_w = W * 0.62
    target_h = H * 0.62
    scale = min(target_w / {vb_w}, target_h / {vb_h})
    cr.translate(W / 2, H / 2)

    if t > 0.65:
        float_y = 12.0 * math.sin((t - 0.65) * 4.0 * math.pi)
        cr.translate(0, float_y)

    cr.scale(scale, scale)
    cr.translate(-({vb_min_x} + {vb_w} / 2), -({vb_min_y} + {vb_h} / 2))

    for k in range({elem_count}):
        draw_fn = _element_drawers[k]
        draw_fn(cr, mode='stroke', alpha=1.0, glow=False)
        if draw_progress < 1.0 or t > 0.70:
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
  where t is normalized timestamp from 0.0 to 1.0.
- Inside render(t):
  surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H)
  cr = cairo.Context(surface)
  # Animate vector shapes mathematically
  return surface

Return ONLY executable Python code inside a ```python ``` markdown block. No conversational prose.
"""


def generate_svg_animation(
    svg_content: str,
    preset: str = "outline_draw",
    prompt: str = "",
    duration: float = 5.0,
    width: int = 1920,
    height: int = 1080,
    fps: int = 30,
    api_key: Optional[str] = None,
    model: Optional[str] = None,
) -> Dict[str, Any]:
    """Master entry point: Parse SVG, generate animation script (via preset or Gemini AI), and validate."""
    # 1. Parse SVG document
    parse_res = parse_svg_document(svg_content)
    if not parse_res.get("success"):
        return parse_res

    if parse_res.get("elements_count", 0) == 0:
        return {"success": False, "error": "No drawable vector elements found in SVG."}

    # 2. Decide: Custom AI Motion vs Deterministic Preset
    use_ai = (preset == "custom_ai" or bool(prompt.strip() and preset not in ("outline_draw", "cyber_neon", "float_3d", "elastic_bounce")))

    code: str = ""
    used_model: str = "preset-engine"

    if use_ai:
        key = (api_key or _get_api_key()).strip()
        if not key:
            code = generate_svg_animation_code(parse_res, "outline_draw", duration, width, height, fps)
        else:
            ai_prompt = f"""
I have an SVG with viewBox: {parse_res.get('viewBox')} and {parse_res.get('elements_count')} vector elements.
Color Palette: {parse_res.get('palette')}.
Output requirements:
- Canvas: W={width}, H={height}
- Duration: {duration}s @ {fps}fps
User Motion Concept: {prompt}

Generate a cinematic, production-ready PyCairo RenderPy script animating this vector object following the `def render(t: float) -> cairo.ImageSurface` contract.
"""
            raw_text, used_model = _call_gemini(ai_prompt, SVG_AI_SYSTEM_PROMPT, key, model)
            code_match = re.search(r"```(?:python)?\s*([\s\S]*?)```", raw_text)
            code = code_match.group(1).strip() if code_match else raw_text.strip()
    else:
        code = generate_svg_animation_code(parse_res, preset, duration, width, height, fps)

    # 3. Validate Generated Code
    val_err = _validate_script(code)
    if val_err:
        # Fallback to safe outline draw preset
        code = generate_svg_animation_code(parse_res, "outline_draw", duration, width, height, fps)

    # 4. Save to temporary script file
    upload_dir = os.path.join(tempfile.gettempdir(), "renderpy_studio_uploads")
    os.makedirs(upload_dir, exist_ok=True)
    out_script = os.path.join(upload_dir, f"svg_motion_{preset}_{int(duration)}s.py")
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
        "preset": preset,
    }
