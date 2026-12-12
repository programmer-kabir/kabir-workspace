"""
desktop/svg_animator.py
=======================
SVG Vector Motion Engine for RenderPy.
Parses SVG graphics into vector geometry and generates high-performance,
cinematic PyCairo animation scripts with 4 Motion Presets and AI-powered custom motion.
"""
from __future__ import annotations

import ast
import base64
import cairo
import hashlib
import io
import json
import math
import os
import re
import sys
import tempfile
import time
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
            for match in re.finditer(r"([^{}]+)\{([^}]*)\}", elem.text):
                sel_group = match.group(1)
                props: Dict[str, str] = {}
                for item in match.group(2).split(";"):
                    if ":" in item:
                        k, v = item.split(":", 1)
                        props[k.strip().lower()] = v.strip()
                if not props:
                    continue
                for sel in sel_group.split(","):
                    for cls_m in re.finditer(r"\.([a-zA-Z0-9_-]+)", sel):
                        cls_name = cls_m.group(1).strip().lower()
                        merged = dict(class_map.get(cls_name, {}))
                        merged.update(props)
                        class_map[cls_name] = merged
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
    for attr in (
        "fill", "fill-rule", "stroke", "stroke-width", "stroke-dasharray",
        "opacity", "fill-opacity", "stroke-opacity", "stroke-linecap", "stroke-linejoin",
        "mask", "clip-path", "filter", "display", "visibility",
        "font-family", "font-size", "font-weight", "font-style", "text-anchor",
    ):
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


_AFFINE_IDENTITY: Tuple[float, float, float, float, float, float] = (1.0, 0.0, 0.0, 1.0, 0.0, 0.0)


def _mul_affine(
    m1: Tuple[float, float, float, float, float, float],
    m2: Tuple[float, float, float, float, float, float],
) -> Tuple[float, float, float, float, float, float]:
    """Multiply 2D SVG affine matrices (a, b, c, d, e, f): x' = a*x + c*y + e."""
    a1, b1, c1, d1, e1, f1 = m1
    a2, b2, c2, d2, e2, f2 = m2
    return (
        a1 * a2 + c1 * b2,
        b1 * a2 + d1 * b2,
        a1 * c2 + c1 * d2,
        b1 * c2 + d1 * d2,
        a1 * e2 + c1 * f2 + e1,
        b1 * e2 + d1 * f2 + f1,
    )


def _parse_svg_transform(transform_str: Optional[str]) -> Tuple[float, float, float, float, float, float]:
    """Parse SVG transform attribute list into combined 2D affine (a, b, c, d, e, f)."""
    if not transform_str:
        return _AFFINE_IDENTITY
    mat = _AFFINE_IDENTITY
    for fn, args_str in re.findall(r"([a-zA-Z]+)\s*\(([^)]*)\)", transform_str):
        nums = [float(v) for v in re.findall(r"[-+]?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?", args_str)]
        if not nums:
            continue
        op = fn.lower()
        cur = _AFFINE_IDENTITY
        if op == "matrix" and len(nums) >= 6:
            cur = (nums[0], nums[1], nums[2], nums[3], nums[4], nums[5])
        elif op == "translate":
            cur = (1.0, 0.0, 0.0, 1.0, nums[0], nums[1] if len(nums) >= 2 else 0.0)
        elif op == "scale":
            sx = nums[0]
            sy = nums[1] if len(nums) >= 2 else sx
            cur = (sx, 0.0, 0.0, sy, 0.0, 0.0)
        elif op == "rotate":
            ang = math.radians(nums[0])
            ca, sa = math.cos(ang), math.sin(ang)
            if len(nums) >= 3:
                cx, cy = nums[1], nums[2]
                cur = (ca, sa, -sa, ca, cx - ca * cx + sa * cy, cy - sa * cx - ca * cy)
            else:
                cur = (ca, sa, -sa, ca, 0.0, 0.0)
        elif op == "skewx":
            cur = (1.0, 0.0, math.tan(math.radians(nums[0])), 1.0, 0.0, 0.0)
        elif op == "skewy":
            cur = (1.0, math.tan(math.radians(nums[0])), 0.0, 1.0, 0.0, 0.0)
        mat = _mul_affine(mat, cur)
    return mat


def _is_pure_translate(mat: Tuple[float, float, float, float, float, float]) -> bool:
    return (
        abs(mat[0] - 1.0) < 1e-5
        and abs(mat[1]) < 1e-5
        and abs(mat[2]) < 1e-5
        and abs(mat[3] - 1.0) < 1e-5
    )


def _ellipse_bezier_calls(cx: float, cy: float, rx: float, ry: float) -> List[Tuple[str, Tuple[float, ...]]]:
    kappa = 0.5522847498307936
    ox, oy = rx * kappa, ry * kappa
    return [
        ("move_to", (cx - rx, cy)),
        ("curve_to", (cx - rx, cy - oy, cx - ox, cy - ry, cx, cy - ry)),
        ("curve_to", (cx + ox, cy - ry, cx + rx, cy - oy, cx + rx, cy)),
        ("curve_to", (cx + rx, cy + oy, cx + ox, cy + ry, cx, cy + ry)),
        ("curve_to", (cx - ox, cy + ry, cx - rx, cy + oy, cx - rx, cy)),
        ("close_path", ()),
    ]


def _transform_calls(
    calls: List[Tuple[str, Tuple[float, ...]]],
    mat: Tuple[float, float, float, float, float, float],
) -> List[Tuple[str, Tuple[float, ...]]]:
    """Apply affine matrix to PyCairo path calls."""
    if mat == _AFFINE_IDENTITY:
        return calls
    a, b, c, d, e, f = mat

    def _pt(px: float, py: float) -> Tuple[float, float]:
        return (round(a * px + c * py + e, 3), round(b * px + d * py + f, 3))

    out: List[Tuple[str, Tuple[float, ...]]] = []
    for cmd, args in calls:
        if cmd in ("move_to", "line_to"):
            nx, ny = _pt(args[0], args[1])
            out.append((cmd, (nx, ny)))
        elif cmd == "curve_to":
            x1, y1 = _pt(args[0], args[1])
            x2, y2 = _pt(args[2], args[3])
            x3, y3 = _pt(args[4], args[5])
            out.append(("curve_to", (x1, y1, x2, y2, x3, y3)))
        elif cmd == "arc":
            cx, cy, r, a0, a1 = args
            if _is_pure_translate(mat):
                out.append(("arc", (round(cx + e, 3), round(cy + f, 3), r, a0, a1)))
            else:
                for b_cmd, b_args in _ellipse_bezier_calls(cx, cy, r, r):
                    out.extend(_transform_calls([(b_cmd, b_args)], mat))
        else:
            out.append((cmd, args))
    return out


def _extract_svg_gradients(root: ET.Element) -> Tuple[Dict[str, Dict[str, Any]], set]:
    """Parse <linearGradient>/<radialGradient> definitions and bitmap Illustrator <mask> glow ids."""
    raw_grads: Dict[str, Dict[str, Any]] = {}
    bitmap_mask_ids: set = set()
    for elem in root.iter():
        tag = elem.tag.split("}")[-1].lower()
        if tag == "mask":
            mid = (elem.get("id") or "").strip()
            if mid and any(ch.tag.split("}")[-1].lower() == "image" for ch in elem.iter()):
                bitmap_mask_ids.add(mid)
            continue
        if tag not in ("lineargradient", "radialgradient"):
            continue
        gid = (elem.get("id") or "").strip()
        if not gid:
            continue
        stops: List[Tuple[float, float, float, float, float]] = []
        for child in elem:
            ctag = child.tag.split("}")[-1].lower()
            if ctag != "stop":
                continue
            st = _extract_style(child, {}, None)
            off_raw = (child.get("offset") or st.get("offset") or "0").strip()
            off = float(off_raw[:-1]) / 100.0 if off_raw.endswith("%") else float(re.sub(r"[^\d.-]", "", off_raw) or "0")
            off = max(0.0, min(1.0, off))
            sc_str = st.get("stop-color") or child.get("stop-color") or "#000000"
            so_raw = st.get("stop-opacity") or child.get("stop-opacity") or "1.0"
            try:
                so = max(0.0, min(1.0, float(so_raw)))
            except Exception:
                so = 1.0
            r, g, b, a = parse_color(sc_str, (0.0, 0.0, 0.0, 1.0))
            stops.append((off, r, g, b, a * so))

        href = (
            elem.get("href")
            or elem.get("{http://www.w3.org/1999/xlink}href")
            or ""
        ).strip().lstrip("#")
        units = (elem.get("gradientUnits") or "objectBoundingBox").strip()
        g_mat = _parse_svg_transform(elem.get("gradientTransform"))

        def _fval(attr: str, default: str) -> float:
            raw = (elem.get(attr) or default).strip()
            if raw.endswith("%"):
                return float(raw[:-1]) / 100.0
            try:
                return float(raw)
            except Exception:
                return float(default)

        if tag == "lineargradient":
            coords = (_fval("x1", "0"), _fval("y1", "0"), _fval("x2", "1"), _fval("y2", "0"))
            kind = "linear"
        else:
            coords = (_fval("cx", "0.5"), _fval("cy", "0.5"), _fval("r", "0.5"))
            kind = "radial"

        raw_grads[gid] = {
            "kind": kind,
            "units": units,
            "coords": coords,
            "stops": stops,
            "href": href,
            "mat": g_mat,
        }

    resolved: Dict[str, Dict[str, Any]] = {}
    for gid, gdata in raw_grads.items():
        stops = list(gdata["stops"])
        cur_href = gdata["href"]
        seen = {gid}
        while not stops and cur_href and cur_href in raw_grads and cur_href not in seen:
            seen.add(cur_href)
            stops = list(raw_grads[cur_href]["stops"])
            cur_href = raw_grads[cur_href]["href"]
        if not stops:
            continue
        stops.sort(key=lambda s: s[0])
        resolved[gid] = {
            "kind": gdata["kind"],
            "units": gdata["units"],
            "coords": gdata["coords"],
            "stops": stops,
            "mat": gdata["mat"],
        }
    return resolved, bitmap_mask_ids


def _resolve_paint(
    node_style: Dict[str, Any],
    default_fill: str,
    default_stroke: str,
    gradients: Dict[str, Dict[str, Any]],
    calls: List[Tuple[str, Tuple[float, ...]]],
) -> Optional[Dict[str, Any]]:
    """Resolve fill, gradient, stroke, and combined opacities; return None if shape is invisible."""
    def _num(key: str, default: float) -> float:
        raw = str(node_style.get(key, default)).strip()
        try:
            return max(0.0, min(1.0, float(raw)))
        except Exception:
            return default

    opacity = _num("opacity", 1.0)
    fill_op = _num("fill-opacity", 1.0) * opacity
    stroke_op = _num("stroke-opacity", 1.0) * opacity

    fill_str = str(node_style.get("fill", default_fill)).strip()
    stroke_str = str(node_style.get("stroke", default_stroke)).strip()
    sw = float(re.sub(r"[^\d.]", "", str(node_style.get("stroke-width", "1"))) or "1")

    fill_grad = None
    url_m = re.match(r"url\(\s*#?([^)\s'\"]+)\s*\)", fill_str, re.IGNORECASE)
    if url_m and url_m.group(1) in gradients:
        raw_g = gradients[url_m.group(1)]
        stops = [(off, r, g, b, a * fill_op) for off, r, g, b, a in raw_g["stops"]]
        mid_stop = stops[len(stops) // 2]
        fc = (mid_stop[1], mid_stop[2], mid_stop[3], mid_stop[4])
        ga, gb, gc, gd, ge, gf = raw_g["mat"]
        if raw_g["units"] == "userSpaceOnUse":
            if raw_g["kind"] == "linear":
                x1, y1, x2, y2 = raw_g["coords"]
                gx1, gy1 = ga * x1 + gc * y1 + ge, gb * x1 + gd * y1 + gf
                gx2, gy2 = ga * x2 + gc * y2 + ge, gb * x2 + gd * y2 + gf
                coords = [round(gx1, 2), round(gy1, 2), round(gx2, 2), round(gy2, 2)]
            else:
                cx, cy, r_g = raw_g["coords"]
                gcx, gcy = ga * cx + gc * cy + ge, gb * cx + gd * cy + gf
                g_scale = math.sqrt(max(1e-6, abs(ga * gd - gb * gc)))
                coords = [round(gcx, 2), round(gcy, 2), round(r_g * g_scale, 2)]
        else:
            bx1, by1, bx2, by2 = _measure_calls_bounds(calls)
            bw, bh = max(1.0, bx2 - bx1), max(1.0, by2 - by1)
            if raw_g["kind"] == "linear":
                ux1, uy1, ux2, uy2 = raw_g["coords"]
                coords = [round(bx1 + ux1 * bw, 2), round(by1 + uy1 * bh, 2), round(bx1 + ux2 * bw, 2), round(by1 + uy2 * bh, 2)]
            else:
                ucx, ucy, ur = raw_g["coords"]
                coords = [round(bx1 + ucx * bw, 2), round(by1 + ucy * bh, 2), round(ur * max(bw, bh), 2)]
        fill_grad = {"kind": raw_g["kind"], "coords": coords, "stops": stops}
    else:
        fc_base = parse_color(fill_str, (1.0, 1.0, 1.0, 1.0))
        fc = (fc_base[0], fc_base[1], fc_base[2], fc_base[3] * fill_op)

    sc_base = parse_color(stroke_str, (0.0, 0.0, 0.0, 0.0))
    sc = (sc_base[0], sc_base[1], sc_base[2], sc_base[3] * stroke_op)

    fill_rule = str(node_style.get("fill-rule", "nonzero")).strip().lower()
    if fill_rule not in ("nonzero", "evenodd"):
        fill_rule = "nonzero"

    line_cap = str(node_style.get("stroke-linecap", "butt")).strip().lower()
    if line_cap not in ("butt", "round", "square"):
        line_cap = "butt"
    line_join = str(node_style.get("stroke-linejoin", "miter")).strip().lower()
    if line_join not in ("miter", "round", "bevel"):
        line_join = "miter"

    dash_raw = str(node_style.get("stroke-dasharray", "")).strip()
    stroke_dash: List[float] = []
    if dash_raw and dash_raw.lower() != "none":
        for tok in re.split(r"[\s,]+", dash_raw):
            try:
                dv = float(tok)
                if dv > 0.0:
                    stroke_dash.append(round(dv, 3))
            except Exception:
                pass
        if len(stroke_dash) == 1:
            stroke_dash = [stroke_dash[0], stroke_dash[0]]

    if fc[3] <= 0.002 and sc[3] <= 0.002:
        return None

    return {
        "fill": fill_str,
        "fill_rule": fill_rule,
        "stroke": stroke_str,
        "stroke_width": sw,
        "line_cap": line_cap,
        "line_join": line_join,
        "stroke_dash": stroke_dash,
        "fill_color": fc,
        "stroke_color": sc,
        "fill_gradient": fill_grad,
    }


def _measure_calls_bounds(
    calls: List[Tuple[str, Tuple[float, ...]]],
    text_spec: Optional[Dict[str, Any]] = None,
) -> Tuple[float, float, float, float]:
    """Use PyCairo path_extents on a 1x1 surface to compute exact tight bounds (x1, y1, x2, y2)."""
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, 1, 1)
    cr = cairo.Context(surf)
    if text_spec:
        _trace_text_spec(cr, text_spec)
    else:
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


def _trace_text_spec(cr: cairo.Context, text_spec: Dict[str, Any]) -> None:
    """Trace an SVG <text> specification onto a PyCairo context as crisp glyph paths."""
    txt = str(text_spec.get("text") or "")
    if not txt:
        return
    fam = str(text_spec.get("font_family") or "sans-serif")
    fsize = max(1.0, float(text_spec.get("font_size") or 16.0))
    slant = cairo.FONT_SLANT_ITALIC if text_spec.get("italic") else cairo.FONT_SLANT_NORMAL
    weight = cairo.FONT_WEIGHT_BOLD if text_spec.get("bold") else cairo.FONT_WEIGHT_NORMAL
    anchor = str(text_spec.get("anchor") or "start")
    x = float(text_spec.get("x") or 0.0)
    y = float(text_spec.get("y") or 0.0)
    mat = text_spec.get("mat") or _AFFINE_IDENTITY

    cr.save()
    cr.transform(cairo.Matrix(mat[0], mat[1], mat[2], mat[3], mat[4], mat[5]))
    cr.select_font_face(fam, slant, weight)
    cr.set_font_size(fsize)
    ext = cr.text_extents(txt)
    dx = 0.0
    if anchor == "middle":
        dx = -(ext.width * 0.5 + ext.x_bearing)
    elif anchor == "end":
        dx = -(ext.width + ext.x_bearing)
    cr.move_to(x + dx, y)
    cr.text_path(txt)
    cr.restore()


def _rounded_rect_calls(x: float, y: float, w: float, h: float, rx: float, ry: float, as_bezier: bool = False) -> List[Tuple[str, Tuple[float, ...]]]:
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
    if as_bezier:
        k = r * 0.5522847498
        return [
            ("move_to", (x + r, y)),
            ("line_to", (x + w - r, y)),
            ("curve_to", (x + w - r + k, y, x + w, y + r - k, x + w, y + r)),
            ("line_to", (x + w, y + h - r)),
            ("curve_to", (x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h)),
            ("line_to", (x + r, y + h)),
            ("curve_to", (x + r - k, y + h, x, y + h - r + k, x, y + h - r)),
            ("line_to", (x, y + r)),
            ("curve_to", (x, y + r - k, x + r - k, y, x + r, y)),
            ("close_path", ()),
        ]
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


def _extract_svg_clip_paths_and_ids(root: ET.Element) -> Tuple[Dict[str, Dict[str, Any]], Dict[str, ET.Element]]:
    """Index SVG id->element targets (for <use>) and compile <clipPath> vector boundaries."""
    id_map: Dict[str, ET.Element] = {}
    clip_paths: Dict[str, Dict[str, Any]] = {}

    def _shape_calls(node: ET.Element, mat: Tuple[float, float, float, float, float, float]) -> List[Tuple[str, Tuple[float, ...]]]:
        tag = node.tag.split("}")[-1].lower()
        cur_mat = _mul_affine(mat, _parse_svg_transform(node.get("transform")))
        pure_trans = _is_pure_translate(cur_mat)
        calls: List[Tuple[str, Tuple[float, ...]]] = []
        if tag == "path":
            d = (node.get("d") or "").strip()
            if d:
                calls.extend(_transform_calls(parse_svg_path(d), cur_mat))
        elif tag == "rect":
            x = float(node.get("x", "0") or "0")
            y = float(node.get("y", "0") or "0")
            w = float(node.get("width", "0") or "0")
            h = float(node.get("height", "0") or "0")
            rx = float(node.get("rx", "0") or "0")
            ry = float(node.get("ry", str(rx)) or str(rx))
            if w > 0 and h > 0:
                calls.extend(_transform_calls(_rounded_rect_calls(x, y, w, h, rx, ry, as_bezier=not pure_trans), cur_mat))
        elif tag == "circle":
            cx = float(node.get("cx", "0") or "0")
            cy = float(node.get("cy", "0") or "0")
            r = float(node.get("r", "0") or "0")
            if r > 0:
                base = [("arc", (cx, cy, r, 0.0, 2.0 * math.pi))] if pure_trans else _ellipse_bezier_calls(cx, cy, r, r)
                calls.extend(_transform_calls(base, cur_mat))
        elif tag == "ellipse":
            cx = float(node.get("cx", "0") or "0")
            cy = float(node.get("cy", "0") or "0")
            rx = float(node.get("rx", "0") or "0")
            ry = float(node.get("ry", "0") or "0")
            if rx > 0 and ry > 0:
                calls.extend(_transform_calls(_ellipse_bezier_calls(cx, cy, rx, ry), cur_mat))
        elif tag in ("polygon", "polyline"):
            pts_str = (node.get("points") or "").strip()
            if pts_str:
                raw_nums = [float(p) for p in re.split(r"[\s,]+", pts_str) if p]
                if len(raw_nums) >= 4:
                    c_pts: List[Tuple[str, Tuple[float, ...]]] = [("move_to", (raw_nums[0], raw_nums[1]))]
                    for k in range(2, len(raw_nums) - 1, 2):
                        c_pts.append(("line_to", (raw_nums[k], raw_nums[k + 1])))
                    if tag == "polygon":
                        c_pts.append(("close_path", ()))
                    calls.extend(_transform_calls(c_pts, cur_mat))
        for ch in node:
            calls.extend(_shape_calls(ch, cur_mat))
        return calls

    for elem in root.iter():
        tag = elem.tag.split("}")[-1].lower()
        eid = (elem.get("id") or "").strip()
        if eid and tag not in ("lineargradient", "radialgradient", "stop", "filter", "clippath", "mask"):
            id_map.setdefault(eid, elem)
        if tag == "clippath" and eid:
            units = (elem.get("clipPathUnits") or "userSpaceOnUse").strip()
            clip_mat = _parse_svg_transform(elem.get("transform"))
            c_calls: List[Tuple[str, Tuple[float, ...]]] = []
            for ch in elem:
                c_calls.extend(_shape_calls(ch, clip_mat))
            if c_calls:
                clip_paths[eid] = {"units": units, "calls": c_calls}
    return clip_paths, id_map


def parse_svg_document(svg_text: str) -> Dict[str, Any]:
    """Parse complete SVG XML into structured vector geometry elements preserving <g> hierarchy, clips, uses & text."""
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
    gradients, bitmap_mask_ids = _extract_svg_gradients(root)
    clip_paths, id_map = _extract_svg_clip_paths_and_ids(root)
    elements: List[Dict[str, Any]] = []
    palette_set = set()

    def _emit_element(
        shape_type: str,
        calls: List[Tuple[str, Tuple[float, ...]]],
        node_style: Dict[str, Any],
        default_fill: str,
        default_stroke: str,
        group_chain: Tuple[str, ...] = (),
        elem_id: str = "",
        text_spec: Optional[Dict[str, Any]] = None,
    ) -> None:
        if not calls and not text_spec:
            return
        paint = _resolve_paint(node_style, default_fill, default_stroke, gradients, calls)
        if paint is None:
            return

        clip_calls: Optional[List[Tuple[str, Tuple[float, ...]]]] = None
        clip_raw = str(node_style.get("clip-path", "")).strip()
        if clip_raw and clip_raw.lower() != "none":
            m_clip = re.search(r"url\(\s*#?([^)\s'\"]+)\s*\)", clip_raw, re.IGNORECASE)
            if m_clip and m_clip.group(1) in clip_paths:
                cp = clip_paths[m_clip.group(1)]
                if cp["units"] == "objectBoundingBox":
                    bx1, by1, bx2, by2 = _measure_calls_bounds(calls, text_spec=text_spec)
                    bw_c, bh_c = max(1.0, bx2 - bx1), max(1.0, by2 - by1)
                    clip_calls = _transform_calls(cp["calls"], (bw_c, 0.0, 0.0, bh_c, bx1, by1))
                else:
                    clip_calls = list(cp["calls"])

        top_grp = group_chain[0] if group_chain else ""
        leaf_grp = group_chain[-1] if group_chain else ""
        elem_dict: Dict[str, Any] = {
            "type": shape_type,
            "id": elem_id,
            "calls": calls,
            "text_spec": text_spec,
            "clip_calls": clip_calls,
            "fill": paint["fill"],
            "fill_rule": paint["fill_rule"],
            "stroke": paint["stroke"],
            "stroke_width": paint["stroke_width"],
            "line_cap": paint["line_cap"],
            "line_join": paint["line_join"],
            "stroke_dash": paint["stroke_dash"],
            "fill_color": paint["fill_color"],
            "stroke_color": paint["stroke_color"],
            "top_group": top_grp,
            "leaf_group": leaf_grp,
            "group_chain": list(group_chain),
        }
        if paint.get("fill_gradient"):
            elem_dict["fill_gradient"] = paint["fill_gradient"]
        elements.append(elem_dict)
        if paint["fill"] != "none" and not paint["fill"].lower().startswith("url("):
            palette_set.add(paint["fill"])
        elif paint.get("fill_gradient"):
            fc = paint["fill_color"]
            palette_set.add("#{:02x}{:02x}{:02x}".format(
                int(max(0, min(255, fc[0] * 255))),
                int(max(0, min(255, fc[1] * 255))),
                int(max(0, min(255, fc[2] * 255))),
            ))
        if paint["stroke"] != "none" and not paint["stroke"].lower().startswith("url("):
            palette_set.add(paint["stroke"])

    def _collect_text_content(t_node: ET.Element) -> str:
        buf: List[str] = []
        if t_node.text:
            buf.append(t_node.text)
        for ch in t_node:
            ctag = ch.tag.split("}")[-1].lower()
            if ctag in ("tspan", "tref"):
                buf.append(_collect_text_content(ch))
            if ch.tail:
                buf.append(ch.tail)
        return " ".join(" ".join(buf).split())

    def walk_tree(
        node: ET.Element,
        current_style: Dict[str, Any],
        parent_mat: Tuple[float, float, float, float, float, float] = _AFFINE_IDENTITY,
        group_chain: Tuple[str, ...] = (),
        use_depth: int = 0,
    ):
        tag = node.tag.split("}")[-1].lower()
        if tag in ("defs", "clippath", "mask", "style", "filter", "lineargradient", "radialgradient", "pattern", "symbol"):
            return
        node_style = _extract_style(node, current_style, class_map)
        if node_style.get("display", "").lower() == "none" or node_style.get("visibility", "").lower() in ("hidden", "collapse"):
            return

        # Skip Illustrator raster opacity-mask duplicate overlays backed by <image> masks
        mask_val = str(node_style.get("mask", "")).strip()
        if mask_val:
            m_mask = re.search(r"url\(\s*#?([^)\s'\"]+)\s*\)", mask_val, re.IGNORECASE)
            if m_mask and m_mask.group(1) in bitmap_mask_ids:
                return

        cur_mat = _mul_affine(parent_mat, _parse_svg_transform(node.get("transform")))
        pure_trans = _is_pure_translate(cur_mat)
        node_eid = (node.get("id") or "").strip()
        next_chain = group_chain
        if tag == "g":
            g_label = (node.get("id") or node.get("data-name") or "").strip()
            if g_label:
                next_chain = group_chain + (g_label,)

        if tag == "use":
            if use_depth < 6:
                href = (
                    node.get("href")
                    or node.get("{http://www.w3.org/1999/xlink}href")
                    or ""
                ).strip().lstrip("#")
                target_el = id_map.get(href)
                if target_el is not None:
                    ux = float(re.sub(r"[^\d.-]", "", node.get("x", "0") or "0") or "0")
                    uy = float(re.sub(r"[^\d.-]", "", node.get("y", "0") or "0") or "0")
                    use_mat = _mul_affine(cur_mat, (1.0, 0.0, 0.0, 1.0, ux, uy))
                    target_tag = target_el.tag.split("}")[-1].lower()
                    if target_tag == "symbol":
                        for sym_ch in target_el:
                            walk_tree(sym_ch, node_style, use_mat, next_chain, use_depth + 1)
                    else:
                        walk_tree(target_el, node_style, use_mat, next_chain, use_depth + 1)
            return

        if tag == "path":
            d = node.get("d", "").strip()
            if d:
                calls = _transform_calls(parse_svg_path(d), cur_mat)
                _emit_element("path", calls, node_style, "black", "none", next_chain, node_eid)

        elif tag == "rect":
            x = float(node.get("x", "0") or "0")
            y = float(node.get("y", "0") or "0")
            w = float(node.get("width", "0") or "0")
            h = float(node.get("height", "0") or "0")
            rx = float(node.get("rx", "0") or "0")
            ry = float(node.get("ry", str(rx)) or str(rx))
            if w > 0 and h > 0:
                calls = _transform_calls(_rounded_rect_calls(x, y, w, h, rx, ry, as_bezier=not pure_trans), cur_mat)
                _emit_element("rect", calls, node_style, "black", "none", next_chain, node_eid)

        elif tag == "circle":
            cx = float(node.get("cx", "0") or "0")
            cy = float(node.get("cy", "0") or "0")
            r = float(node.get("r", "0") or "0")
            if r > 0:
                base_calls = [("arc", (cx, cy, r, 0.0, 2.0 * math.pi))] if pure_trans else _ellipse_bezier_calls(cx, cy, r, r)
                calls = _transform_calls(base_calls, cur_mat)
                _emit_element("circle", calls, node_style, "black", "none", next_chain, node_eid)

        elif tag == "ellipse":
            cx = float(node.get("cx", "0") or "0")
            cy = float(node.get("cy", "0") or "0")
            rx = float(node.get("rx", "0") or "0")
            ry = float(node.get("ry", "0") or "0")
            if rx > 0 and ry > 0:
                calls = _transform_calls(_ellipse_bezier_calls(cx, cy, rx, ry), cur_mat)
                _emit_element("ellipse", calls, node_style, "black", "none", next_chain, node_eid)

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
                    calls = _transform_calls(calls, cur_mat)
                    def_fill = "black" if tag == "polygon" else "none"
                    def_stroke = "black" if tag == "polyline" else "none"
                    _emit_element(tag, calls, node_style, def_fill, def_stroke, next_chain, node_eid)

        elif tag == "line":
            x1 = float(node.get("x1", "0") or "0")
            y1 = float(node.get("y1", "0") or "0")
            x2 = float(node.get("x2", "0") or "0")
            y2 = float(node.get("y2", "0") or "0")
            calls = _transform_calls([("move_to", (x1, y1)), ("line_to", (x2, y2))], cur_mat)
            _emit_element("line", calls, node_style, "none", "black", next_chain, node_eid)

        elif tag == "text":
            txt_val = _collect_text_content(node)
            if txt_val:
                tx_raw = float(re.sub(r"[^\d.-]", "", (node.get("x") or "0").split()[0]) or "0")
                ty_raw = float(re.sub(r"[^\d.-]", "", (node.get("y") or "0").split()[0]) or "0")
                fsize_str = str(node_style.get("font-size", "16"))
                try:
                    fsize = max(2.0, float(re.sub(r"[^\d.]", "", fsize_str) or "16"))
                except Exception:
                    fsize = 16.0
                fam = str(node_style.get("font-family", "sans-serif")).split(",")[0].strip().strip("'\"") or "sans-serif"
                fw = str(node_style.get("font-weight", "normal")).lower()
                fs = str(node_style.get("font-style", "normal")).lower()
                is_bold = fw in ("bold", "bolder", "600", "700", "800", "900")
                is_italic = fs in ("italic", "oblique")
                anchor = str(node_style.get("text-anchor", "start")).strip().lower()
                tspec = {
                    "text": txt_val,
                    "x": tx_raw,
                    "y": ty_raw,
                    "font_family": fam,
                    "font_size": fsize,
                    "bold": is_bold,
                    "italic": is_italic,
                    "anchor": anchor if anchor in ("start", "middle", "end") else "start",
                    "mat": list(cur_mat),
                }
                _emit_element("text", [], node_style, "black", "none", next_chain, node_eid, text_spec=tspec)
            return

        for child in node:
            walk_tree(child, node_style, cur_mat, next_chain, use_depth)

    default_root_style = {
        "fill": "black",
        "stroke": "none",
        "stroke-width": "1",
        "opacity": "1.0",
        "fill-opacity": "1.0",
        "stroke-opacity": "1.0",
    }
    walk_tree(root, default_root_style, _AFFINE_IDENTITY, ())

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
        bx1, by1, bx2, by2 = _measure_calls_bounds(el["calls"], text_spec=el.get("text_spec"))
        bw = max(1.0, bx2 - bx1)
        bh = max(1.0, by2 - by1)
        if el.get("text_spec") and el_len < 1.0:
            el_len = bw * 2.0 + bh * 2.0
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


def _rgb01_to_hex(rgb: Any, fallback: str = "#64748b") -> str:
    """Convert (r, g, b) floats in [0, 1] to #rrggbb lowercase hex string."""
    if isinstance(rgb, (list, tuple)) and len(rgb) >= 3:
        try:
            r = max(0, min(255, int(round(float(rgb[0]) * 255.0))))
            g = max(0, min(255, int(round(float(rgb[1]) * 255.0))))
            b = max(0, min(255, int(round(float(rgb[2]) * 255.0))))
            return f"#{r:02x}{g:02x}{b:02x}"
        except Exception:
            return fallback
    if isinstance(rgb, str) and rgb.strip().startswith("#"):
        return rgb.strip()[:7].lower()
    return fallback


def _extract_group_color_hex(elem_indices: List[int], elements: List[Dict[str, Any]]) -> str:
    """Pick the most recognizable accent/fill hex color inside a component group."""
    best_rgba: Optional[Tuple[float, float, float, float]] = None
    best_score = -1.0
    for idx in elem_indices:
        if not (0 <= idx < len(elements)):
            continue
        el = elements[idx]
        candidates: List[Any] = []
        for key in ("fill", "stroke"):
            val = str(el.get(key) or "").strip()
            if val and val.lower() not in ("none", "transparent") and not val.lower().startswith("url("):
                candidates.append(val)
        for gkey in ("fill_gradient", "stroke_gradient"):
            grad = el.get(gkey)
            if isinstance(grad, dict):
                for stop in grad.get("stops") or []:
                    if isinstance(stop, dict) and stop.get("color"):
                        candidates.append(stop["color"])
                    elif isinstance(stop, (list, tuple)) and len(stop) >= 2:
                        candidates.append(stop[1])
        for c_val in candidates:
            rgba = c_val if (isinstance(c_val, (list, tuple)) and len(c_val) >= 4) else parse_color(str(c_val))
            if not isinstance(rgba, (list, tuple)) or len(rgba) < 4 or float(rgba[3]) <= 0.05:
                continue
            r, g, b = float(rgba[0]), float(rgba[1]), float(rgba[2])
            lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
            sat = max(r, g, b) - min(r, g, b)
            # Prefer saturated inner icons over white/off-white card plates
            score = sat * 2.0 + (0.45 if lum < 0.90 else 0.0)
            if score > best_score:
                best_score = score
                best_rgba = (r, g, b, float(rgba[3]))
    if best_rgba:
        return _rgb01_to_hex(best_rgba)
    return "#38bdf8"


def _human_layer_label(group: Dict[str, Any], counters: Dict[str, int]) -> str:
    """Create a concise user-facing label for a choreographed SVG component group."""
    name = str(group.get("name") or "")
    role = str(group.get("role") or "detail")
    if name == "backdrop_blob" or role == "backdrop":
        counters["backdrop"] = counters.get("backdrop", 0) + 1
        return "Backdrop Cloud" if counters["backdrop"] == 1 else f"Backdrop Shape {counters['backdrop']}"
    if name == "ground_shadow" or role == "shadow_base":
        return "Ground Shadow"
    if name == "ambient_particles" or role == "particles":
        return "Ambient Particles"
    if name == "main_window" or role == "container":
        counters["container"] = counters.get("container", 0) + 1
        return "Main Window" if counters["container"] == 1 else f"Window Container {counters['container']}"
    if role == "header":
        counters["header"] = counters.get("header", 0) + 1
        return "Window Header" if counters["header"] == 1 else f"Window Header {counters['header']}"
    if role == "control_row":
        counters["control"] = counters.get("control", 0) + 1
        return "Search / Control Bar" if counters["control"] == 1 else f"Control Bar {counters['control']}"
    if role == "chassis":
        return "Device Chassis"
    if role == "progress_row":
        counters["progress"] = counters.get("progress", 0) + 1
        return f"Chart / Progress {counters['progress']}"
    if role == "card":
        counters["card"] = counters.get("card", 0) + 1
        return f"Card {counters['card']}"
    if role == "floating_badge":
        counters["badge"] = counters.get("badge", 0) + 1
        return f"Floating Badge {counters['badge']}"
    if name.startswith("orbital_"):
        counters["orbital"] = counters.get("orbital", 0) + 1
        return f"Orbital Node {counters['orbital']}"
    if name.startswith("mascot_"):
        return "Mascot Character"
    if role in ("emblem", "hero"):
        if name.startswith(("screen_emblem", "hero_cluster", "emblem_")):
            counters["emblem"] = counters.get("emblem", 0) + 1
            return "Center Emblem" if counters["emblem"] == 1 else f"Emblem {counters['emblem']}"
    return name.replace("__", " · ").replace("_", " ").strip().title() or "Layer"


def _detect_card_wave_order(groups: List[Dict[str, Any]], explicit_order: Optional[str] = None) -> str:
    if explicit_order in ("off", "left_to_right", "right_to_left", "center_out", "simultaneous"):
        return str(explicit_order)
    cards = [g for g in groups if g.get("role") == "card"]
    if cards and all(abs(float(c.get("hover_lift", -0.026))) <= 0.0001 for c in cards):
        return "off"
    active_cards = [g for g in cards if int(g.get("hover_idx", -1)) >= 0]
    if len(active_cards) >= 2:
        idxs = {int(c.get("hover_idx", 0)) for c in active_cards}
        if idxs == {0}:
            return "simultaneous"
        ordered = sorted(active_cards, key=lambda c: int(c.get("hover_idx", 0)))
        if float(ordered[0].get("pivot", [0.0])[0]) > float(ordered[-1].get("pivot", [0.0])[0]) + 15.0:
            return "right_to_left"
    return "left_to_right"


def _serialize_plan_for_ui(
    plan: Dict[str, Any],
    parse_res: Dict[str, Any],
    duration: float,
) -> Dict[str, Any]:
    """Build JSON-safe, UI-friendly layer & animation inspector payload from an internal ChoreographyPlan."""
    elements = parse_res.get("elements", [])
    bg = plan.get("background") or {}
    cam = plan.get("camera_motion") or {}
    groups = plan.get("groups", [])
    counters: Dict[str, int] = {}

    ui_groups: List[Dict[str, Any]] = []
    for g in groups:
        elems = [int(e) for e in g.get("elements", []) if 0 <= int(e) < len(elements)]
        gests: Dict[str, Dict[str, Any]] = {}
        for k_str, gs in (g.get("gestures") or {}).items():
            if isinstance(gs, dict):
                gests[str(k_str)] = dict(gs)
        ui_groups.append({
            "name": str(g.get("name", "")),
            "label": _human_layer_label(g, counters),
            "role": str(g.get("role", "detail")),
            "parent_group": g.get("parent_group"),
            "color_hex": _extract_group_color_hex(elems, elements),
            "elements_count": len(elems),
            "visible": bool(g.get("visible", True)),
            "grounded": bool(g.get("grounded", False)),
            "shadow": bool(g.get("shadow", False)),
            "halo_ripple": bool(g.get("halo_ripple", False)),
            "enter_delay": round(float(g.get("enter_delay", 0.0)), 3),
            "enter_dur": round(float(g.get("enter_dur", 0.12)), 3),
            "enter_from": str(g.get("enter_from", "zoom")),
            "hover_idx": int(g.get("hover_idx", -1)),
            "hover_lift": round(float(g.get("hover_lift", 0.0)), 4),
            "bob_y": round(float(g.get("bob_y", 0.0)), 4),
            "levitate_y": round(float(g.get("levitate_y", 0.0)), 4),
            "tilt_rot": round(float(g.get("tilt_rot", 0.0)), 4),
            "spin_cycles": round(float(g.get("spin_cycles", 0.0)), 2),
            "sway_x": round(float(g.get("sway_x", 0.0)), 4),
            "breath": round(float(g.get("breath", 0.022 if g.get("role") == "emblem" else 0.0)), 4),
            "phase": round(float(g.get("phase", 0.0)), 3),
            "gestures": gests,
        })

    ui_links = [
        {
            "from": str(fl.get("from", "")),
            "to": str(fl.get("to", "")),
            "color_hex": _rgb01_to_hex(fl.get("rgb"), "#3385f2"),
            "speed": round(float(fl.get("speed", 2.0)), 2),
        }
        for fl in (plan.get("flow_links") or [])
        if isinstance(fl, dict) and fl.get("from") and fl.get("to")
    ]

    return {
        "duration": round(float(duration), 2),
        "scene_summary": str(plan.get("scene_summary") or "Choreographed SVG Vector Animation"),
        "background": {
            "top_hex": _rgb01_to_hex(bg.get("top_rgb"), "#96b8ff"),
            "bottom_hex": _rgb01_to_hex(bg.get("bottom_rgb"), "#8aadfc"),
        },
        "camera_motion": {
            "zoom_amp": round(float(cam.get("zoom_amp", 0.0)), 4),
            "pan_x": round(float(cam.get("pan_x", 0.0)), 4),
            "pan_y": round(float(cam.get("pan_y", 0.0)), 4),
        },
        "card_wave_order": _detect_card_wave_order(groups, plan.get("card_wave_order")),
        "exit_fade": bool(plan.get("exit_fade", True)),
        "flow_links": ui_links,
        "groups": ui_groups,
    }


_HEX_COLOR_RE = re.compile(r"^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$")


def _hex_to_rgb01(hex_str: Optional[str], fallback: Tuple[float, float, float]) -> Tuple[float, float, float]:
    """Convert hex color string to (r, g, b) floats in [0, 1], returning fallback if malformed."""
    if isinstance(hex_str, (list, tuple)) and len(hex_str) >= 3:
        return (
            max(0.0, min(1.0, float(hex_str[0]))),
            max(0.0, min(1.0, float(hex_str[1]))),
            max(0.0, min(1.0, float(hex_str[2]))),
        )
    if isinstance(hex_str, str):
        clean = hex_str.strip()
        if _HEX_COLOR_RE.match(clean):
            rgba = parse_color(clean)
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


def _boxes_touch_or_overlap(b1: List[float], b2: List[float], seam_tol: float) -> bool:
    """True if two bounding boxes overlap or share a near-flush horizontal/vertical seam."""
    ix = min(b1[2], b2[2]) - max(b1[0], b2[0])
    iy = min(b1[3], b2[3]) - max(b1[1], b2[1])
    if ix > 0.5 and iy > 0.5:
        return True
    h1, h2 = max(1.0, b1[3] - b1[1]), max(1.0, b2[3] - b2[1])
    w1, w2 = max(1.0, b1[2] - b1[0]), max(1.0, b2[2] - b2[0])
    if ix >= -seam_tol and iy >= min(h1, h2) * 0.45:
        return True
    if iy >= -seam_tol and ix >= min(w1, w2) * 0.45:
        return True
    return False


def _assign_badge_gestures(
    elements: List[Dict[str, Any]],
    meta: List[Dict[str, Any]],
    group_members: List[int],
    container_bbox: List[float],
    container_area: float,
    seam_tol: float = 4.0,
    allow_burst: bool = True,
) -> None:
    """Assign synced micro-gestures inside a folder, shield, cloud, or doc badge."""
    if len(group_members) < 2:
        return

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
    badge_w = max(1.0, container_bbox[2] - container_bbox[0])
    if allow_burst and is_teal_shield:
        meta[burst_target]["gesture"] = {"kind": "burst_ring", "start_u": 0.30, "dur_u": 0.28}

    peek_boxes: List[Tuple[List[float], float]] = []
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

        enclosing_is_teal = False
        if enclosing is not None:
            ec = elements[enclosing].get("fill_color", (0, 0, 0, 0))
            enclosing_is_teal = ec[3] > 0.2 and ec[1] > 0.45 and ec[0] < 0.35 and ec[1] >= ec[2] * 0.80

        if (
            (is_teal_shield or enclosing_is_teal)
            and (is_white_shape or is_white_stroke)
            and m_area < 0.35 * container_area
            and mw < badge_w * 0.78
        ):
            meta[m_idx]["gesture"] = {"kind": "stroke_draw", "start_u": 0.24, "dur_u": 0.18}
        elif is_warm_folder and idx_in_grp > 0 and el_m["center"][1] < badge_cy and m_area < 0.72 * container_area and (mw / mh) < 3.5:
            if (fc[2] > fc[0] + 0.12) or is_white_shape:
                meta[m_idx]["gesture"] = {"kind": "peek_y", "amp": 0.024, "freq": 2.0, "phase": 0.0}
                peek_boxes.append((mb, m_area))
        elif is_stroke_only and enclosing is not None:
            meta[m_idx]["role"] = "side_badge_pulse"
            meta[m_idx]["gesture"] = {"kind": "clipped_rise", "clip_from": enclosing, "freq": 2.0}
        elif is_stroke_only:
            meta[m_idx]["role"] = "side_badge_pulse"
            meta[m_idx]["gesture"] = {"kind": "rise_loop", "amp": 0.025, "freq": 2.0}
        elif enclosing is not None and has_contrasting_arrow_shape:
            meta[m_idx]["role"] = "side_badge_pulse"
            meta[m_idx]["gesture"] = {"kind": "clipped_rise", "clip_from": enclosing, "freq": 2.0}
        elif (
            not is_warm_folder
            and not is_teal_shield
            and idx_in_grp > 0
            and mw >= mh * 3.0
            and mw <= badge_w * 0.72
            and m_area < 0.12 * container_area
        ):
            meta[m_idx]["gesture"] = {"kind": "shimmer_bar", "freq": 1.8}

    # Sync corner-fold / inner details attached to peeking folder papers
    if is_warm_folder and peek_boxes:
        for idx_in_grp, m_idx in enumerate(group_members):
            if idx_in_grp == 0 or meta[m_idx].get("gesture"):
                continue
            mb = elements[m_idx]["bbox"]
            mc = elements[m_idx]["center"]
            ma = elements[m_idx].get("area", 0.0)
            fc = elements[m_idx].get("fill_color", (0, 0, 0, 0))
            is_orange_flap = fc[3] > 0.2 and fc[0] > 0.72 and fc[1] > 0.40 and fc[2] < 0.42
            if is_orange_flap or mc[1] >= badge_cy:
                continue
            for p_box, p_area in peek_boxes:
                if ma <= p_area * 0.48 and (_inside_bbox(mc, p_box, pad=2.0) or _boxes_touch_or_overlap(mb, p_box, seam_tol)):
                    meta[m_idx]["gesture"] = {"kind": "peek_y", "amp": 0.024, "freq": 2.0, "phase": 0.0}
                    break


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
                bi_b = elements[i].get("bbox", [0.0, 0.0, 1.0, 1.0])
                bw_b = max(1.0, bi_b[2] - bi_b[0])
                fc_b = elements[i].get("fill_color", (0.0, 0.0, 0.0, 0.0))
                sc_b = elements[i].get("stroke_color", (0.0, 0.0, 0.0, 0.0))
                is_near_white_panel = (
                    min(fc_b[0], fc_b[1], fc_b[2]) >= 0.90
                    and (max(fc_b[:3]) - min(fc_b[:3])) <= 0.07
                )
                has_flush_header_or_base = any(
                    k != i
                    and not assigned[k]
                    and abs(elements[k]["bbox"][0] - bi_b[0]) <= max(16.0, 0.03 * bw_b)
                    and abs(elements[k]["bbox"][2] - bi_b[2]) <= max(16.0, 0.03 * bw_b)
                    and (
                        abs(elements[k]["bbox"][3] - bi_b[1]) <= 16.0
                        or abs(bi_b[3] - elements[k]["bbox"][1]) <= 16.0
                    )
                    for k in range(n)
                )
                if sc_b[3] > 0.1 or is_near_white_panel or has_flush_header_or_base:
                    continue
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

        window_outer_bbox: List[float] = list(main_bbox)

        # 3a. Detect inner screen/viewport liner, fixed full-height sidebar, & window header (contained or split-cap)
        for i in range(n):
            if assigned[i] or i == main_idx:
                continue
            bi = elements[i]["bbox"]
            bw = max(1.0, bi[2] - bi[0])
            bh = max(1.0, bi[3] - bi[1])
            el_area = elements[i].get("area", 0.0)
            inside_m = _inside_bbox(elements[i]["center"], main_bbox)

            is_split_cap_header = (
                bw >= 0.65 * main_w
                and bh <= 0.25 * main_h
                and abs(bi[0] - main_bbox[0]) <= max(20.0, 0.04 * main_w)
                and abs(bi[2] - main_bbox[2]) <= max(20.0, 0.04 * main_w)
                and (main_bbox[1] - bh * 1.25 - 14.0) <= bi[1] <= main_bbox[1] + 14.0
                and bi[3] >= main_bbox[1] - 14.0
            )
            is_screen_liner = inside_m and el_area >= 0.24 * main_area and bw >= 0.65 * main_w and bh >= 0.38 * main_h
            is_sidebar_frame = (
                inside_m
                and bh >= 0.72 * main_h
                and 0.12 * main_w <= bw <= 0.35 * main_w
                and (bi[0] <= main_bbox[0] + 0.12 * main_w or bi[2] >= main_bbox[2] - 0.12 * main_w)
            )
            is_header = (
                inside_m and bw >= 0.65 * main_w and bh <= 0.25 * main_h and bi[1] <= main_bbox[1] + 0.20 * main_h
            ) or is_split_cap_header

            if is_screen_liner or is_sidebar_frame:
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
                if is_split_cap_header:
                    window_outer_bbox = [
                        min(window_outer_bbox[0], bi[0]),
                        min(window_outer_bbox[1], bi[1]),
                        max(window_outer_bbox[2], bi[2]),
                        max(window_outer_bbox[3], bi[3]),
                    ]
                    if not has_device_base:
                        main_pivot = [
                            round((window_outer_bbox[0] + window_outer_bbox[2]) * 0.5, 2),
                            round((window_outer_bbox[1] + window_outer_bbox[3]) * 0.5, 2),
                        ]
                        for k_upd in range(n):
                            if meta[k_upd]["group"] in ("main_window", "chassis_base", "window_header"):
                                meta[k_upd]["pivot"] = main_pivot

                meta[i]["role"] = "header_bar"
                meta[i]["group"] = "window_header"
                meta[i]["parent_group"] = "main_window"
                meta[i]["pivot"] = main_pivot
                meta[i]["grounded"] = has_device_base
                meta[i]["delay"] = 0.0

                dot_cands = []
                for j in range(max(i + 1, main_idx + 1), n):
                    if assigned[j] or j == i or j == main_idx:
                        continue
                    bj = elements[j]["bbox"]
                    if (
                        _inside_bbox(elements[j]["center"], bi, pad=4.0)
                        and elements[j].get("area", 0.0) < 0.015 * vb_area
                        and (bj[2] - bj[0]) < 0.20 * main_w
                    ):
                        dot_cands.append(j)
                dot_cands.sort(key=lambda j_idx: elements[j_idx]["center"][0])
                for dot_rank, j in enumerate(dot_cands):
                    assigned[j] = True
                    meta[j]["role"] = "header_dot"
                    meta[j]["group"] = "window_header"
                    meta[j]["parent_group"] = "main_window"
                    meta[j]["pivot"] = main_pivot
                    meta[j]["delay"] = 0.0
                    meta[j]["gesture"] = {"kind": "pop_dot", "delay": 0.015 + dot_rank * 0.014}
                break

        # 3b. Detect direct-on-window horizontal progress bar tracks + fill bars (defer nested card progress lists to Step 4)
        for i in range(main_idx + 1, n):
            if assigned[i]:
                continue
            bi = elements[i]["bbox"]
            bw = max(1.0, bi[2] - bi[0])
            bh = max(1.0, bi[3] - bi[1])
            ci_p = elements[i]["center"]
            inside_subcard = any(
                k != main_idx
                and not assigned[k]
                and children_counts[k] >= 3
                and 0.015 * main_area <= elements[k].get("area", 0.0) < 0.85 * main_area
                and _inside_bbox(ci_p, elements[k]["bbox"])
                for k in range(n)
            )
            if inside_subcard:
                continue
            if _inside_bbox(ci_p, main_bbox) and bw >= 4.5 * bh and bw >= 0.24 * main_w and bh <= 0.09 * main_h:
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

    # 3c. Cluster exterior multi-part Mascots / Presenting Characters cleanly before compact side_badges
    mascot_rank = 0
    if main_idx >= 0 and main_bbox is not None:
        ext_tol_x = max(12.0, 0.022 * vb_w)
        ext_tol_y = max(18.0, 0.028 * vb_h)
        main_w_m = max(1.0, main_bbox[2] - main_bbox[0])
        main_cx_m = (main_bbox[0] + main_bbox[2]) * 0.5
        ext_visited = set()

        def _is_ext_part(idx_e: int) -> bool:
            if assigned[idx_e] or elements[idx_e].get("area", 0.0) >= 0.25 * vb_area:
                return False
            ce = elements[idx_e]["center"]
            return (ce[0] < main_bbox[0] + 0.06 * main_w_m) or (ce[0] > main_bbox[2] - 0.06 * main_w_m)

        for i in range(n):
            if i in ext_visited or not _is_ext_part(i):
                continue
            ci = elements[i]["center"]
            if _inside_bbox(ci, main_bbox, pad=-2.0):
                continue
            # Require either substantial size or starting outside the main window
            side_sign = -1 if ci[0] < main_cx_m else 1
            comp = [i]
            ext_visited.add(i)
            changed_m = True
            while changed_m:
                changed_m = False
                for j in range(n):
                    if j in ext_visited or not _is_ext_part(j):
                        continue
                    cj = elements[j]["center"]
                    if (-1 if cj[0] < main_cx_m else 1) != side_sign:
                        continue
                    bj = elements[j]["bbox"]
                    aj = elements[j].get("area", 0.0)
                    # Exclude isolated small ambient bokeh circles far from limbs
                    near = False
                    for m_i in comp:
                        bm = elements[m_i]["bbox"]
                        gx = max(0.0, max(bm[0] - bj[2], bj[0] - bm[2]))
                        gy = max(0.0, max(bm[1] - bj[3], bj[1] - bm[3]))
                        if elements[j].get("type") == "circle" and aj < 0.008 * vb_area and children_counts[j] == 0:
                            if gx <= ext_tol_x * 0.5 and gy <= ext_tol_y * 0.5:
                                near = True
                                break
                        elif gx <= ext_tol_x and gy <= ext_tol_y:
                            near = True
                            break
                    if near:
                        comp.append(j)
                        ext_visited.add(j)
                        changed_m = True
            comp.sort()
            if len(comp) >= 10:
                u_m, piv_m = _union_bbox(elements, comp)
                mw_m = max(1.0, u_m[2] - u_m[0])
                mh_m = max(1.0, u_m[3] - u_m[1])
                if mh_m >= 0.34 * vb_h or (mw_m * mh_m) >= 0.08 * vb_area:
                    g_m = f"mascot_{mascot_rank}"
                    m_area = mw_m * mh_m
                    for m_i in comp:
                        assigned[m_i] = True
                        meta[m_i]["role"] = "mascot"
                        meta[m_i]["group"] = g_m
                        meta[m_i]["parent_group"] = None
                        meta[m_i]["pivot"] = piv_m
                        meta[m_i]["delay"] = round(0.02 + mascot_rank * 0.04, 3)
                        meta[m_i]["phase"] = 0.4 + mascot_rank * 1.4
                        meta[m_i]["shadow"] = False
                        fc_m = elements[m_i].get("fill_color", (0.0, 0.0, 0.0, 0.0))
                        el_m_area = elements[m_i].get("area", 0.0)
                        el_m_cy = elements[m_i]["center"][1]
                        if (
                            el_m_cy <= u_m[1] + 0.52 * mh_m
                            and 0.0005 * m_area <= el_m_area <= 0.03 * m_area
                            and fc_m[3] > 0.3
                            and fc_m[1] >= 0.65
                            and fc_m[2] >= 0.72
                            and fc_m[0] <= 0.45
                        ):
                            meta[m_i]["gesture"] = {"kind": "twinkle", "amp": 0.24, "freq": 1.6, "phase": 0.0}
                    mascot_rank += 1

    # 4. Containers inside & outside main_window (side badges, search row, screen emblem vs grid cards)
    badge_rank = 0
    control_row_rank = 0
    interior_card_groups: List[Tuple[int, List[int], List[float], float]] = []

    def _detect_badge_gestures(
        group_members: List[int],
        container_bbox: List[float],
        container_area: float,
        allow_burst: bool = True,
    ) -> None:
        _assign_badge_gestures(
            elements, meta, group_members, container_bbox, container_area,
            seam_tol=max(3.5, 0.008 * vb_w), allow_burst=allow_burst,
        )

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
                    elif m_idx in row_siblings:
                        mb_r = elements[m_idx]["bbox"]
                        if (mb_r[2] - mb_r[0]) >= max(1.0, mb_r[3] - mb_r[1]) * 2.5:
                            meta[m_idx]["gesture"] = {"kind": "shimmer_bar", "freq": 2.0}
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
        card_w = max(1.0, bi[2] - bi[0])
        card_h = max(1.0, bi[3] - bi[1])
        if is_grid:
            delay = min(0.28, 0.035 + card_rank * 0.022)
            grp_name = f"grid_card_{card_rank}"
            for idx_in_grp, m_idx in enumerate(group_members):
                meta[m_idx]["role"] = "grid_card"
                meta[m_idx]["group"] = grp_name
                meta[m_idx]["parent_group"] = parent_grp
                meta[m_idx]["pivot"] = list(ci)
                meta[m_idx]["delay"] = delay
                meta[m_idx]["hover_idx"] = card_rank
                meta[m_idx]["shadow"] = (idx_in_grp == 0)

            inner_ids = group_members[1:]
            handled_inner: set[int] = set()

            # 4a. Nested horizontal progress track + overlapping fill bar rows (e.g. checklist progress card)
            prog_rows: List[Tuple[int, int]] = []
            for ii_pos, idx_a in enumerate(inner_ids):
                if idx_a in handled_inner:
                    continue
                ba = elements[idx_a]["bbox"]
                bwa, bha = max(1.0, ba[2] - ba[0]), max(1.0, ba[3] - ba[1])
                if bwa >= 4.0 * bha and bwa >= 0.32 * card_w and bha <= 0.10 * card_h:
                    for idx_b in inner_ids[ii_pos + 1:]:
                        if idx_b in handled_inner:
                            continue
                        bb = elements[idx_b]["bbox"]
                        bwb, bhb = max(1.0, bb[2] - bb[0]), max(1.0, bb[3] - bb[1])
                        if (
                            abs((bb[1] + bb[3]) * 0.5 - (ba[1] + ba[3]) * 0.5) <= max(4.0, bha * 0.45)
                            and abs(bhb - bha) <= max(4.0, bha * 0.45)
                            and bb[0] >= ba[0] - 4.0
                            and bb[2] <= ba[2] + 4.0
                            and bwb < bwa * 0.96
                        ):
                            prog_rows.append((idx_a, idx_b))
                            handled_inner.add(idx_a)
                            handled_inner.add(idx_b)
                            break
            if prog_rows:
                prog_rows.sort(key=lambda pair: elements[pair[0]]["center"][1])
                for r_idx, (_, fill_idx) in enumerate(prog_rows):
                    su = round(0.14 + r_idx * 0.055, 3)
                    meta[fill_idx]["gesture"] = {
                        "kind": "clip_fill", "direction": "right",
                        "min_frac": 0.10, "max_frac": 0.98,
                        "start_u": su, "end_u": round(min(0.76, su + 0.36), 3), "hold_until": 0.88,
                    }

            # 4b. Nested vertical bottom-aligned bar charts inside card (>=3 bars)
            bar_cands = []
            for idx_b in inner_ids:
                if idx_b in handled_inner:
                    continue
                bb = elements[idx_b]["bbox"]
                bwb, bhb = max(1.0, bb[2] - bb[0]), max(1.0, bb[3] - bb[1])
                if bhb >= 14.0 and bwb >= 6.0 and (bhb / bwb) >= 1.25 and elements[idx_b].get("area", 0.0) < 0.28 * card_area:
                    bar_cands.append(idx_b)
            if len(bar_cands) >= 3:
                best_bars: List[int] = []
                bot_tol = max(12.0, 0.035 * card_h)
                for anchor in bar_cands:
                    ay2 = elements[anchor]["bbox"][3]
                    cluster_b = [b_i for b_i in bar_cands if abs(elements[b_i]["bbox"][3] - ay2) <= bot_tol]
                    if len(cluster_b) > len(best_bars):
                        best_bars = cluster_b
                if len(best_bars) >= 3:
                    best_bars.sort(key=lambda b_i: elements[b_i]["center"][0])
                    for r_b, b_i in enumerate(best_bars):
                        handled_inner.add(b_i)
                        su = round(0.14 + r_b * 0.04, 3)
                        meta[b_i]["gesture"] = {
                            "kind": "clip_fill", "direction": "up",
                            "min_frac": 0.06, "max_frac": 1.0,
                            "start_u": su, "end_u": round(min(0.72, su + 0.30), 3), "hold_until": 0.88,
                        }

            # 4c. Area wave chart path inside card (single wide organic curve filling chart width)
            if not prog_rows and len(inner_ids) <= 4:
                for idx_w in inner_ids:
                    if idx_w in handled_inner:
                        continue
                    el_w = elements[idx_w]
                    bw_box = el_w["bbox"]
                    m_w = max(1.0, bw_box[2] - bw_box[0])
                    m_h = max(1.0, bw_box[3] - bw_box[1])
                    if (
                        el_w.get("type") == "path"
                        and m_w >= 0.72 * card_w
                        and m_h >= 0.25 * card_h
                        and 0.20 * card_area <= el_w.get("area", 0.0) <= 0.80 * card_area
                    ):
                        meta[idx_w]["gesture"] = {
                            "kind": "wave_reveal", "start_u": 0.14, "end_u": 0.54,
                            "min_frac": 0.05, "max_frac": 1.0, "hold_until": 0.88,
                        }
                        handled_inner.add(idx_w)

            # 4d. Orbital 6-node ring + inner stacked database cylinders inside large hero cards
            ring_members: List[int] = []
            if len(inner_ids) >= 8 and card_area >= 0.12 * vb_area * 0.25:
                small_nodes = [
                    idx_n for idx_n in inner_ids
                    if idx_n not in handled_inner
                    and elements[idx_n].get("type") in ("circle", "ellipse")
                    and (elements[idx_n]["bbox"][2] - elements[idx_n]["bbox"][0]) <= 0.14 * card_w
                    and 0.75 <= (elements[idx_n]["bbox"][2] - elements[idx_n]["bbox"][0]) / max(1.0, elements[idx_n]["bbox"][3] - elements[idx_n]["bbox"][1]) <= 1.35
                ]
                ring_center: Optional[List[float]] = None
                ring_r = 0.0
                ring_base_w = 0.0
                for idx_r in inner_ids:
                    if idx_r in handled_inner:
                        continue
                    br = elements[idx_r]["bbox"]
                    rw, rh = max(1.0, br[2] - br[0]), max(1.0, br[3] - br[1])
                    if (
                        rw >= 0.40 * card_w
                        and abs(rw - rh) <= max(14.0, 0.08 * rw)
                        and elements[idx_r].get("stroke_color", (0, 0, 0, 0))[3] > 0.20
                    ):
                        ring_center = list(elements[idx_r]["center"])
                        ring_r = (rw + rh) * 0.25
                        ring_base_w = rw
                        if elements[idx_r].get("fill_color", (0, 0, 0, 0))[3] < 0.15:
                            ring_members.append(idx_r)
                        break
                if ring_center is None and len(small_nodes) >= 5:
                    # Cluster symmetric perimeter nodes (e.g. 6 equidistant nodes around broken ring arcs)
                    acx = sum(elements[ni]["center"][0] for ni in small_nodes) / len(small_nodes)
                    acy = sum(elements[ni]["center"][1] for ni in small_nodes) / len(small_nodes)
                    dists = [math.hypot(elements[ni]["center"][0] - acx, elements[ni]["center"][1] - acy) for ni in small_nodes]
                    med_d = sorted(dists)[len(dists) // 2]
                    peri_nodes = [ni for ni, dd in zip(small_nodes, dists) if med_d >= 0.18 * card_w and abs(dd - med_d) <= 0.16 * med_d]
                    if len(peri_nodes) >= 5:
                        ring_center = [acx, acy]
                        ring_r = med_d
                        ring_base_w = med_d * 2.0
                        ring_members.extend(peri_nodes)
                if ring_center is not None and ring_r > 10.0:
                    # Gather all perimeter nodes & transparent stroke ring arcs on the orbital track
                    for idx_o in inner_ids:
                        if idx_o in handled_inner or idx_o in ring_members:
                            continue
                        eo = elements[idx_o]
                        bo = eo["bbox"]
                        ow, oh = max(1.0, bo[2] - bo[0]), max(1.0, bo[3] - bo[1])
                        co = eo["center"]
                        dist_c = math.hypot(co[0] - ring_center[0], co[1] - ring_center[1])
                        is_peri_dot = eo.get("type") in ("circle", "ellipse") and ow <= 0.16 * card_w and 0.80 * ring_r <= dist_c <= 1.20 * ring_r
                        is_arc_seg = eo.get("stroke_color", (0, 0, 0, 0))[3] > 0.20 and eo.get("fill_color", (0, 0, 0, 0))[3] < 0.15 and 0.70 * ring_r <= dist_c <= 1.22 * ring_r and ow < ring_base_w * 0.90
                        if is_peri_dot or is_arc_seg:
                            ring_members.append(idx_o)
                    if len(ring_members) >= 4:
                        ring_grp = f"orbital_ring_{card_rank}"
                        for rm_i in ring_members:
                            handled_inner.add(rm_i)
                            meta[rm_i]["role"] = "orbital_ring"
                            meta[rm_i]["group"] = ring_grp
                            meta[rm_i]["parent_group"] = grp_name
                            meta[rm_i]["pivot"] = list(ring_center)
                            meta[rm_i]["delay"] = 0.0
                            meta[rm_i]["shadow"] = False
                            meta[rm_i]["hover_idx"] = -1
                        # Pulse stacked DB cylinder slices & twinkle LED status dots inside the orbital ring
                        core_r = 0
                        led_r = 0
                        for idx_c in inner_ids:
                            if idx_c in handled_inner:
                                continue
                            cc = elements[idx_c]["center"]
                            bc = elements[idx_c]["bbox"]
                            cw_c = max(1.0, bc[2] - bc[0])
                            fc_c = elements[idx_c].get("fill_color", (0, 0, 0, 0))
                            if math.hypot(cc[0] - ring_center[0], cc[1] - ring_center[1]) < 0.65 * ring_r:
                                if cw_c >= 0.35 * ring_r:
                                    handled_inner.add(idx_c)
                                    meta[idx_c]["gesture"] = {"kind": "pulse", "amp": 0.04, "freq": 1.5, "phase": round(core_r * 1.1, 2)}
                                    core_r += 1
                                elif cw_c <= 0.14 * ring_r and fc_c[3] > 0.3 and fc_c[1] >= 0.72 and fc_c[2] >= 0.72:
                                    handled_inner.add(idx_c)
                                    meta[idx_c]["gesture"] = {"kind": "twinkle", "amp": 0.35, "freq": 2.4, "phase": round(led_r * 0.85, 2)}
                                    led_r += 1

            # 4e. Standard card icons & thin horizontal shimmer bars (never overwrite charts/orbital elements!)
            if prog_rows or len(bar_cands) >= 3 or len(ring_members) >= 4:
                for m_idx in group_members:
                    meta[m_idx]["hover_idx"] = -1

            shimmer_count = 0
            for idx_in_grp, m_idx in enumerate(group_members):
                if idx_in_grp == 0 or m_idx in handled_inner or meta[m_idx].get("gesture"):
                    continue
                el_m = elements[m_idx]
                fc = el_m.get("fill_color", (0, 0, 0, 0))
                m_area = el_m.get("area", 0.0)
                eb_m = el_m.get("bbox", [0.0, 0.0, 1.0, 1.0])
                ew_m = max(1.0, eb_m[2] - eb_m[0])
                eh_m = max(1.0, eb_m[3] - eb_m[1])
                is_warm_folder = fc[3] > 0.2 and fc[0] > 0.78 and fc[1] > 0.50 and fc[2] < 0.45
                is_thin_pill = ew_m >= eh_m * 3.8 and eh_m <= 0.08 * card_h and m_area < 0.08 * card_area
                if is_warm_folder and m_area >= 0.05 * card_area:
                    meta[m_idx]["gesture"] = {"kind": "wiggle", "amp": 0.06, "phase": float(card_rank)}
                elif not prog_rows and len(bar_cands) < 3 and len(ring_members) < 4 and m_area >= 0.06 * card_area and eb_m[3] < bi[3] - 0.14 * card_h and (ew_m / eh_m) < 2.5:
                    meta[m_idx]["gesture"] = {"kind": "pulse", "amp": 0.05}
                elif is_thin_pill and (shimmer_count < 8 or eb_m[1] > bi[1] + 0.62 * card_h):
                    meta[m_idx]["gesture"] = {"kind": "shimmer_bar", "freq": 1.6, "phase": round(float(card_rank) + shimmer_count * 0.45, 2)}
                    shimmer_count += 1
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


def _detect_named_illustration_groups(
    elements: List[Dict[str, Any]],
    vb_min_x: float,
    vb_min_y: float,
    vb_w: float,
    vb_h: float,
    fit_vb: List[float],
) -> Optional[Dict[str, Any]]:
    """
    Build a painter-order, anatomically & semantically grouped ChoreographyPlan
    whenever an illustration SVG carries meaningful `<g id="...">` hierarchy
    (e.g., Woman/Head/Body/Hands, Desk, Laptop, Heart_Bubble, Coffee_Mug, Sparkle_1..6).
    Returns None for window UI mockups or flat ungrouped SVGs so their pipelines run cleanly.
    """
    n = len(elements)
    if n <= 3:
        return None

    vb_area = max(1.0, vb_w * vb_h)
    fit_area = max(1.0, fit_vb[2] * fit_vb[3])

    # Identify full-canvas background fill element
    canvas_bg_idx = -1
    canvas_bg_color: Optional[Tuple[float, float, float, float]] = None
    first_chain_low = " ".join(str(s).lower() for s in (elements[0].get("group_chain") or []))
    if elements[0].get("type") == "rect" and (
        elements[0].get("area", 0.0) >= 0.65 * vb_area
        or (elements[0].get("area", 0.0) >= 0.45 * vb_area and any(w in first_chain_low for w in ("background", "canvas", "backdrop_bg")))
    ):
        canvas_bg_idx = 0
        fc0 = elements[0].get("fill_color", (0.58, 0.71, 1.0, 1.0))
        if fc0[3] > 0.1:
            canvas_bg_color = fc0

    # Strip any shared outer artboard/layer wrapper common to every foreground element
    chains: List[List[str]] = []
    for idx, el in enumerate(elements):
        if idx == canvas_bg_idx:
            chains.append([])
        else:
            chains.append([str(s).strip() for s in (el.get("group_chain") or []) if str(s).strip()])

    fg_chains = [c for idx, c in enumerate(chains) if idx != canvas_bg_idx]
    while fg_chains and all(len(c) > 0 for c in fg_chains) and len({c[0] for c in fg_chains}) == 1 and any(len(c) > 1 for c in fg_chains):
        for c in chains:
            if c:
                c.pop(0)
        fg_chains = [c for idx, c in enumerate(chains) if idx != canvas_bg_idx]

    top_groups = {c[0] for c in fg_chains if c}
    leaf_groups = {c[-1] for c in fg_chains if c}
    if len(leaf_groups) < 2 and len(top_groups) < 2:
        return None

    # Require enough named illustration coverage so one stray <g> on a flat UI mockup doesn't hijack it
    named_count = sum(1 for c in fg_chains if c)
    if named_count < max(2, int(len(fg_chains) * 0.45)):
        return None

    char_words = {"woman", "man", "girl", "boy", "person", "character", "human", "avatar", "people", "user", "figure", "mascot", "cat", "dog", "bird"}
    head_words = {"head", "face", "hair", "eye", "eyes", "glasses", "mouth", "ear", "ears", "neck", "hat", "cap", "brow", "nose"}
    hand_words = {"hand", "hands", "arm", "arms", "palm", "finger", "fingers"}
    leg_words = {"leg", "legs", "foot", "feet", "shoe", "shoes"}
    body_words = {"body", "torso", "shirt", "jacket", "dress", "skirt", "pants", "hoodie", "sweater", "coat", "chest"}
    surface_words = {"desk", "table", "counter", "shelf", "bench", "platform", "stand", "chassis", "floor", "ground"}
    hw_words = {"laptop", "computer", "monitor", "keyboard", "screen", "pc", "tv", "tablet", "desk_lamp"}
    prop_words = {"mug", "cup", "glass", "bottle", "vase", "pot", "plant", "book", "notebook", "plate", "bowl", "chair"}
    bubble_words = {"bubble", "chat", "speech", "message", "heart", "notification", "alert", "badge", "popup", "dialog", "cloud"}
    steam_words = {"steam", "smoke", "vapor", "wisp", "aroma"}
    sparkle_words = {"sparkle", "sparkles", "star", "stars", "twinkle", "glitter", "shine", "confetti"}
    blob_words = {"blob", "backdrop", "aura", "spot"}

    def _tokens(label: str) -> set:
        return {t for t in re.split(r"[^a-zA-Z0-9]+", (label or "").lower()) if t}

    def _slug(label: str) -> str:
        s = re.sub(r"[^a-zA-Z0-9]+", "_", (label or "").strip().lower()).strip("_")
        return s or "layer"

    # Count sub-groups inside each top_group so Sparkles->Sparkle_1..6 splits cleanly while single-layer top groups unify
    top_to_leaves: Dict[str, set] = {}
    for c in fg_chains:
        if len(c) >= 2:
            top_to_leaves.setdefault(c[0], set()).add(c[-1])

    # Determine group key per element while keeping exact XML painter order
    elem_group_keys: List[str] = [""] * n
    group_elems: Dict[str, List[int]] = {}
    group_meta_hints: Dict[str, Dict[str, Any]] = {}
    group_order: List[str] = []

    for i in range(n):
        if i == canvas_bg_idx:
            continue
        c = chains[i]
        if not c:
            gkey = f"detail_{i}"
            top_tok = set()
            leaf_tok = set()
        else:
            top_raw = c[0]
            leaf_raw = c[-1]
            top_tok = _tokens(top_raw)
            leaf_tok = _tokens(leaf_raw)
            is_char_top = bool(top_tok & char_words)
            sub_leaves = top_to_leaves.get(top_raw, set())
            if is_char_top and len(sub_leaves) >= 2 and len(c) >= 2:
                base = _slug(top_raw)
                if leaf_tok & head_words:
                    gkey = f"{base}__head"
                    sub_role = "char_head"
                elif leaf_tok & hand_words:
                    gkey = f"{base}__hands"
                    sub_role = "char_hands"
                elif leaf_tok & leg_words:
                    gkey = f"{base}__legs"
                    sub_role = "char_legs"
                elif leaf_tok & body_words:
                    gkey = f"{base}__body"
                    sub_role = "char_body"
                else:
                    gkey = f"{base}__{_slug(leaf_raw)}"
                    sub_role = "char_part"
            elif len(sub_leaves) >= 2 and len(c) >= 2:
                gkey = _slug(leaf_raw)
                sub_role = "leaf"
            else:
                gkey = _slug(top_raw)
                sub_role = "char_body" if is_char_top else "top"

        if gkey not in group_elems:
            group_elems[gkey] = []
            group_order.append(gkey)
            group_meta_hints[gkey] = {
                "top_tokens": set(top_tok),
                "leaf_tokens": set(leaf_tok),
                "sub_role": sub_role if c else "detail",
                "char_prefix": _slug(c[0]) if (c and bool(top_tok & char_words)) else "",
            }
        else:
            group_meta_hints[gkey]["top_tokens"].update(top_tok)
            group_meta_hints[gkey]["leaf_tokens"].update(leaf_tok)
        elem_group_keys[i] = gkey
        group_elems[gkey].append(i)

    if len(group_order) < 2:
        return None

    # Resolve character body parent targets if both head/hands and body exist
    char_body_target: Dict[str, str] = {}
    for gkey in group_order:
        h = group_meta_hints[gkey]
        if h["char_prefix"] and h["sub_role"] == "char_body":
            char_body_target[h["char_prefix"]] = gkey

    bg_top, bg_bot = _pick_studio_background(elements, canvas_bg_color)
    groups: List[Dict[str, Any]] = []
    sparkle_rank = 0
    generic_rank = 0

    for gkey in group_order:
        elems = group_elems[gkey]
        ub, u_piv = _union_bbox(elements, elems)
        uw = max(1.0, ub[2] - ub[0])
        uh = max(1.0, ub[3] - ub[1])
        u_area = uw * uh
        hint = group_meta_hints[gkey]
        toks = hint["top_tokens"] | hint["leaf_tokens"] | _tokens(gkey)
        sub_role = hint["sub_role"]
        cpref = hint["char_prefix"]

        parent_group: Optional[str] = None
        role = "detail"
        grounded = False
        shadow = False
        enter_delay = min(0.26, 0.04 + generic_rank * 0.03)
        enter_dur = 0.13
        enter_from = "zoom"
        bob_y = 0.0
        levitate_y = 0.0
        sway_x = 0.0
        tilt_rot = 0.0
        breath = 0.0
        phase = round((generic_rank % 7) * 0.85, 3)
        gestures: Dict[str, Dict[str, Any]] = {}
        pivot = [round(u_piv[0], 2), round(u_piv[1], 2)]

        if toks & blob_words or (u_area >= 0.25 * fit_area and elements[elems[0]].get("type") == "path" and not (toks & surface_words) and not (toks & char_words)):
            role = "backdrop"
            grounded = False
            shadow = False
            enter_delay = 0.0
            enter_dur = 0.10
            breath = 0.014
            tilt_rot = 0.010
        elif toks & {"ground_shadow", "cast_shadow"} or (gkey in ("shadow", "ground_shadow") and (uw / uh) >= 2.4):
            role = "shadow_base"
            grounded = True
            enter_delay = 0.02
            enter_dur = 0.11
        elif toks & surface_words:
            role = "chassis"
            grounded = True
            enter_delay = 0.02
            enter_dur = 0.12
        elif toks & hw_words:
            role = "hero"
            grounded = True
            pivot = [round(u_piv[0], 2), round(ub[3], 2)]
            enter_delay = 0.06
            enter_dur = 0.13
        elif toks & prop_words:
            role = "detail"
            grounded = True
            pivot = [round(u_piv[0], 2), round(ub[3], 2)]
            enter_delay = 0.08
            enter_dur = 0.12
        elif sub_role == "char_body":
            role = "hero"
            grounded = False
            pivot = [round(u_piv[0], 2), round(ub[3], 2)]
            enter_delay = 0.04
            enter_dur = 0.14
            breath = 0.008
        elif sub_role == "char_head" and cpref in char_body_target and char_body_target[cpref] != gkey:
            parent_group = char_body_target[cpref]
            role = "detail"
            grounded = False
            pivot = [round(u_piv[0], 2), round(ub[3] - 0.14 * uh, 2)]
            enter_delay = 0.0
            enter_dur = 0.001
            enter_from = "none"
            tilt_rot = 0.014
        elif sub_role == "char_hands" and cpref in char_body_target and char_body_target[cpref] != gkey:
            parent_group = char_body_target[cpref]
            role = "detail"
            grounded = False
            enter_delay = 0.0
            enter_dur = 0.001
            enter_from = "none"
            bob_y = 0.003
        elif sub_role in ("char_part", "char_legs") and cpref in char_body_target and char_body_target[cpref] != gkey:
            parent_group = char_body_target[cpref]
            role = "detail"
            grounded = False
            enter_delay = 0.0
            enter_dur = 0.001
            enter_from = "none"
        elif toks & bubble_words and u_area < 0.22 * fit_area:
            role = "floating_badge"
            grounded = False
            shadow = True
            enter_delay = 0.14
            enter_dur = 0.14
            levitate_y = 0.016
            tilt_rot = 0.020
            breath = 0.010
            # Pulse inner warm heart / emblem glyph inside chat bubble
            for idx_e in elems[1:]:
                fc_e = elements[idx_e].get("fill_color", (0, 0, 0, 0))
                ea_e = elements[idx_e].get("area", 0.0)
                if ea_e < 0.30 * u_area and fc_e[3] > 0.25 and fc_e[0] > 0.72 and fc_e[1] < 0.65:
                    gestures[str(idx_e)] = {"kind": "pulse", "amp": 0.07, "freq": 2.0, "phase": 0.2}
                    break
        elif toks & steam_words:
            role = "detail"
            grounded = False
            pivot = [round(u_piv[0], 2), round(ub[3], 2)]
            enter_delay = 0.13
            enter_dur = 0.14
            levitate_y = -0.010
            sway_x = 0.005
            breath = 0.014
            for w_rank, idx_e in enumerate(elems):
                gestures[str(idx_e)] = {
                    "kind": "peek_y",
                    "amp": 0.008,
                    "freq": 1.3,
                    "phase": round(w_rank * 1.45, 2),
                }
        elif toks & sparkle_words:
            role = "detail"
            grounded = False
            enter_delay = round(min(0.32, 0.15 + sparkle_rank * 0.025), 3)
            enter_dur = 0.11
            breath = 0.08
            tilt_rot = 0.06 if (sparkle_rank % 2 == 0) else -0.06
            phase = round(sparkle_rank * 1.15, 2)
            sparkle_rank += 1
        else:
            is_low_wide = ub[1] >= fit_vb[1] + 0.58 * fit_vb[3] and (uw / uh) >= 2.2
            is_upper_float = ub[3] <= fit_vb[1] + 0.52 * fit_vb[3] and u_area <= 0.14 * fit_area
            if is_low_wide:
                grounded = True
                role = "detail"
            elif is_upper_float:
                role = "floating_badge"
                levitate_y = 0.014
                tilt_rot = 0.018
                breath = 0.010
            else:
                role = "detail"
                breath = 0.012
            generic_rank += 1

        groups.append({
            "name": gkey,
            "role": role,
            "parent_group": parent_group,
            "elements": elems,
            "pivot": pivot,
            "shadow": shadow,
            "grounded": grounded,
            "enter_delay": round(float(enter_delay), 3),
            "enter_dur": round(float(enter_dur), 3),
            "enter_from": enter_from,
            "hover_idx": -1,
            "bob_y": round(float(bob_y), 4),
            "levitate_y": round(float(levitate_y), 4),
            "sway_x": round(float(sway_x), 4),
            "tilt_rot": round(float(tilt_rot), 4),
            "spin_cycles": 0.0,
            "breath": round(float(breath), 4),
            "halo_ripple": False,
            "phase": round(float(phase), 3),
            "hover_lift": 0.0,
            "gestures": gestures,
        })

    return {
        "scene_kind": "character_illustration",
        "scene_summary": f"Character & scenic vector illustration ({len(groups)} semantic layers)",
        "background": {"top_rgb": list(bg_top), "bottom_rgb": list(bg_bot)},
        "fit_viewBox": fit_vb,
        "flow_links": [],
        "groups": groups,
    }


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
    has_ui_chrome = any(m["role"] in ("header_bar", "header_dot", "progress_bar", "search_bar", "chassis_base") for m in meta)

    # Guard against curvy colored scenic blobs (<path> without UI chrome or neutral UI window surface) being misclassified as a browser main_panel
    if has_main_panel and not has_ui_chrome:
        mp_indices = [i for i, m in enumerate(meta) if m["role"] == "main_panel"]
        if mp_indices and elements[mp_indices[0]].get("type") == "path":
            fc_mp = elements[mp_indices[0]].get("fill_color", (0.0, 0.0, 0.0, 0.0))
            is_neutral_panel = (
                (min(fc_mp[:3]) >= 0.88 and (max(fc_mp[:3]) - min(fc_mp[:3])) <= 0.08)
                or max(fc_mp[:3]) <= 0.26
            )
            if not is_neutral_panel:
                has_main_panel = False

    # Prefer named <g> hierarchy for non-window character/scenic illustrations (or white-screen illustrations without UI chrome)
    if (not has_main_panel or not has_ui_chrome) and n > 6:
        named_plan = _detect_named_illustration_groups(elements, vb_min_x, vb_min_y, vb_w, vb_h, fit_vb)
        if named_plan is not None:
            return named_plan

    # Non-window SVGs: compact emblem (<=6 elements) vs chart / UI card grid / flat ungrouped illustration
    if not has_main_panel and n > 0:
        cx_all = fit_vb[0] + fit_vb[2] * 0.5
        cy_all = fit_vb[1] + fit_vb[3] * 0.5
        fit_area = max(1.0, fit_vb[2] * fit_vb[3])

        if n > 6:
            # Multi-object infographic, vertical bar chart, multi-card grid, or flat organic illustration
            vb_area = max(1.0, vb_w * vb_h)
            seam_tol = max(3.5, 0.008 * vb_w)
            assigned_nw = [False] * n
            nw_meta: List[Dict[str, Any]] = [
                {
                    "role": "detail",
                    "group": f"item_{idx}",
                    "parent_group": None,
                    "pivot": list(el.get("center", [cx_all, cy_all])),
                    "delay": 0.0,
                    "phase": float(idx % 7) * 0.9,
                    "hover_idx": -1,
                    "gesture": None,
                    "shadow": False,
                    "grounded": False,
                }
                for idx, el in enumerate(elements)
            ]

            # Canvas bg & floor shadow / backdrop blob
            if elements[0].get("type") == "rect" and elements[0].get("area", 0.0) >= 0.65 * vb_area:
                assigned_nw[0] = True
                nw_meta[0]["role"] = "canvas_bg"
            for i in range(min(4, n)):
                if assigned_nw[i]:
                    continue
                bi = elements[i].get("bbox", [0.0, 0.0, 1.0, 1.0])
                bw, bh = max(1.0, bi[2] - bi[0]), max(1.0, bi[3] - bi[1])
                area_i = elements[i].get("area", 0.0)
                if elements[i].get("type") in ("ellipse", "circle", "path") and area_i >= 0.06 * vb_area and (bw / bh) >= 2.8 and elements[i]["center"][1] >= vb_min_y + 0.55 * vb_h:
                    assigned_nw[i] = True
                    nw_meta[i].update({"role": "ground_shadow", "group": "ground_shadow", "grounded": True, "pivot": list(elements[i]["center"])})
                    break
            for i in range(min(4, n)):
                if not assigned_nw[i] and elements[i].get("area", 0.0) >= 0.30 * fit_area and elements[i].get("type") == "path":
                    assigned_nw[i] = True
                    nw_meta[i].update({"role": "blob", "group": "backdrop_blob", "pivot": list(elements[i]["center"])})
                    break

            # Detect baseline-aligned vertical bar-chart pillars (>= 3 tall bars)
            bar_cands = []
            for i in range(n):
                if assigned_nw[i]:
                    continue
                bi = elements[i]["bbox"]
                bw, bh = max(1.0, bi[2] - bi[0]), max(1.0, bi[3] - bi[1])
                if 0.004 * fit_area <= elements[i].get("area", 0.0) <= 0.16 * fit_area and (bh / bw) >= 1.85 and bw <= 0.18 * fit_vb[2]:
                    bar_cands.append(i)
            best_bar_row: List[int] = []
            for idx_b in bar_cands:
                by2 = elements[idx_b]["bbox"][3]
                row = [k for k in bar_cands if abs(elements[k]["bbox"][3] - by2) <= max(10.0, 0.03 * fit_vb[3])]
                row.sort(key=lambda k: elements[k]["bbox"][0])
                if len(row) > len(best_bar_row):
                    best_bar_row = row
            if len(best_bar_row) >= 3:
                for bar_rank, b_idx in enumerate(best_bar_row):
                    assigned_nw[b_idx] = True
                    su = round(0.08 + bar_rank * 0.04, 3)
                    eu = round(min(0.54, su + 0.30), 3)
                    nw_meta[b_idx].update({
                        "role": "progress_bar",
                        "group": f"chart_bar_{bar_rank}",
                        "grounded": True,
                        "delay": round(0.03 + bar_rank * 0.03, 3),
                        "gesture": {"kind": "clip_fill", "direction": "up", "min_frac": 0.08, "max_frac": 1.0, "start_u": su, "end_u": eu, "hold_until": 0.86},
                    })

            # Separate wide flat desk/floor slabs before clustering so characters/props don't glue onto tables
            if len(best_bar_row) < 3:
                for i in range(n):
                    if assigned_nw[i]:
                        continue
                    bi = elements[i]["bbox"]
                    bw, bh = max(1.0, bi[2] - bi[0]), max(1.0, bi[3] - bi[1])
                    if bw >= 0.55 * fit_vb[2] and bh <= 0.14 * fit_vb[3] and elements[i]["center"][1] >= fit_vb[1] + 0.58 * fit_vb[3]:
                        assigned_nw[i] = True
                        nw_meta[i].update({
                            "role": "chassis_base",
                            "group": f"support_surface_{i}",
                            "grounded": True,
                            "pivot": [elements[i]["center"][0], bi[3]],
                            "delay": 0.02,
                        })

            # Cluster tight same-fill sibling constellations (4-petal sparkles, 3-wisp coffee steam, dashed strokes)
            clusters: List[List[int]] = []
            if len(best_bar_row) < 3:
                for i in range(n):
                    if assigned_nw[i]:
                        continue
                    ai = elements[i].get("area", 0.0)
                    fc_i = elements[i].get("fill_color", (0.0, 0.0, 0.0, 0.0))
                    if ai >= 0.012 * fit_area or fc_i[3] <= 0.1:
                        continue
                    bi = elements[i]["bbox"]
                    max_d_i = max(8.0, bi[2] - bi[0], bi[3] - bi[1])
                    prox = max(seam_tol * 2.5, min(fit_vb[2] * 0.05, max_d_i * 3.0))
                    const_grp = [i]
                    u_c = list(bi)
                    changed_c = True
                    while changed_c:
                        changed_c = False
                        for j in range(n):
                            if assigned_nw[j] or j in const_grp:
                                continue
                            aj = elements[j].get("area", 0.0)
                            fc_j = elements[j].get("fill_color", (0.0, 0.0, 0.0, 0.0))
                            if aj >= 0.012 * fit_area or fc_j[3] <= 0.1:
                                continue
                            if abs(fc_i[0] - fc_j[0]) + abs(fc_i[1] - fc_j[1]) + abs(fc_i[2] - fc_j[2]) > 0.14:
                                continue
                            if max(ai, aj) / max(1.0, min(ai, aj)) > 4.5:
                                continue
                            bj = elements[j]["bbox"]
                            if _boxes_touch_or_overlap(bj, u_c, prox):
                                cand_c = [min(u_c[0], bj[0]), min(u_c[1], bj[1]), max(u_c[2], bj[2]), max(u_c[3], bj[3])]
                                if (cand_c[2] - cand_c[0]) <= 0.14 * fit_vb[2] and (cand_c[3] - cand_c[1]) <= 0.14 * fit_vb[3]:
                                    const_grp.append(j)
                                    u_c = cand_c
                                    changed_c = True
                    if len(const_grp) >= 2:
                        const_grp.sort()
                        for idx_m in const_grp:
                            assigned_nw[idx_m] = True
                        clusters.append(const_grp)

            # Cluster remaining shapes into cohesive cards/emblems/subjects
            flat_tol = max(2.0, 0.003 * fit_vb[2]) if len(best_bar_row) < 3 else seam_tol
            for i in range(n):
                if assigned_nw[i]:
                    continue
                ai = elements[i].get("area", 0.0)
                if elements[i].get("type") == "circle" and ai < 0.008 * fit_area:
                    # Leave exterior bokeh circles for ambient_particles unless inside another shape
                    continue
                cluster = [i]
                assigned_nw[i] = True
                u_box = list(elements[i]["bbox"])
                changed = True
                while changed:
                    changed = False
                    for j in range(n):
                        if assigned_nw[j]:
                            continue
                        aj = elements[j].get("area", 0.0)
                        if elements[j].get("type") == "circle" and aj < 0.006 * fit_area and not _inside_bbox(elements[j]["center"], u_box, pad=-1.0):
                            continue
                        bj = elements[j]["bbox"]
                        if _inside_bbox(elements[j]["center"], u_box, pad=2.0) or _boxes_touch_or_overlap(bj, u_box, flat_tol):
                            cand = [min(u_box[0], bj[0]), min(u_box[1], bj[1]), max(u_box[2], bj[2]), max(u_box[3], bj[3])]
                            fits_existing = (cand == u_box) or (_inside_bbox(elements[j]["center"], u_box, pad=0.0) and aj <= ai * 0.95)
                            if fits_existing or ((cand[2] - cand[0]) <= 0.65 * fit_vb[2] and (cand[3] - cand[1]) <= 0.96 * fit_vb[3]):
                                assigned_nw[j] = True
                                cluster.append(j)
                                u_box = cand
                                changed = True
                cluster.sort()
                clusters.append(cluster)

            # Remaining small bokeh dots -> ambient_particles
            for i in range(n):
                if not assigned_nw[i]:
                    assigned_nw[i] = True
                    nw_meta[i].update({"role": "ambient_dot", "group": "ambient_particles", "phase": float(i) * 1.15})

            multi_clusters = [c for c in clusters if len(c) >= 2]
            rect_card_clusters = [
                c for c in multi_clusters
                if elements[c[0]].get("type") == "rect"
                and (_union_bbox(elements, c)[0][2] - _union_bbox(elements, c)[0][0]) <= 0.42 * fit_vb[2]
                and any(_inside_bbox(elements[m]["center"], elements[c[0]]["bbox"], pad=1.0) for m in c[1:])
            ]
            is_card_grid = len(rect_card_clusters) >= 3 and len(rect_card_clusters) >= len(multi_clusters) - 1
            is_chart_or_ui = (len(best_bar_row) >= 3) or is_card_grid
            hero_cluster_idx = -1
            if not is_card_grid and multi_clusters:
                hero_cluster_idx = max(range(len(clusters)), key=lambda idx_c: (_union_bbox(elements, clusters[idx_c])[0][2] - _union_bbox(elements, clusters[idx_c])[0][0]) * (_union_bbox(elements, clusters[idx_c])[0][3] - _union_bbox(elements, clusters[idx_c])[0][1]))

            card_r = 0
            badge_r = 0
            sparkle_flat_r = 0
            for c_idx, cluster in enumerate(clusters):
                u_box, u_piv = _union_bbox(elements, cluster)
                u_area = max(1.0, (u_box[2] - u_box[0]) * (u_box[3] - u_box[1]))
                if is_card_grid and len(cluster) >= 2:
                    gname = f"grid_card_{card_r}"
                    delay = min(0.36, 0.06 + card_r * 0.04)
                    for pos_c, m_idx in enumerate(cluster):
                        nw_meta[m_idx].update({
                            "role": "grid_card", "group": gname, "pivot": u_piv,
                            "delay": delay, "hover_idx": card_r, "shadow": (pos_c == 0),
                        })
                    _assign_badge_gestures(elements, nw_meta, cluster, u_box, u_area, seam_tol=seam_tol, allow_burst=False)
                    card_r += 1
                elif c_idx == hero_cluster_idx:
                    for m_idx in cluster:
                        if is_chart_or_ui:
                            nw_meta[m_idx].update({"role": "screen_emblem", "group": "hero_cluster", "pivot": u_piv, "delay": 0.0, "shadow": True})
                        else:
                            nw_meta[m_idx].update({
                                "role": "hero",
                                "group": "hero_subject",
                                "pivot": [u_piv[0], u_box[3]],
                                "delay": 0.04,
                                "shadow": False,
                            })
                    if is_chart_or_ui:
                        _assign_badge_gestures(elements, nw_meta, cluster, u_box, u_area, seam_tol=seam_tol, allow_burst=False)
                elif len(cluster) >= 2:
                    if is_chart_or_ui:
                        gname = f"side_badge_{badge_r}"
                        delay = 0.10 + badge_r * 0.05
                        for pos_c, m_idx in enumerate(cluster):
                            nw_meta[m_idx].update({"role": "side_badge", "group": gname, "pivot": u_piv, "delay": delay, "phase": 0.4 + badge_r * 1.5, "shadow": (pos_c == 0)})
                        _assign_badge_gestures(elements, nw_meta, cluster, u_box, u_area, seam_tol=seam_tol, allow_burst=True)
                        badge_r += 1
                    else:
                        is_upper_float = u_box[3] <= fit_vb[1] + 0.50 * fit_vb[3] and u_area >= 0.015 * fit_area
                        is_lower_prop = u_box[3] >= fit_vb[1] + 0.65 * fit_vb[3]
                        is_tiny_accent = (not is_lower_prop) and (u_area < 0.016 * fit_area)
                        if is_upper_float:
                            delay = round(min(0.20, 0.11 + badge_r * 0.03), 3)
                            gname = f"floating_accent_{badge_r}"
                            for pos_c, m_idx in enumerate(cluster):
                                nw_meta[m_idx].update({"role": "side_badge", "group": gname, "pivot": u_piv, "delay": delay, "phase": 0.4 + badge_r * 1.2, "shadow": (pos_c == 0)})
                            badge_r += 1
                        elif is_tiny_accent:
                            delay = round(min(0.28, 0.13 + sparkle_flat_r * 0.025), 3)
                            gname = f"sparkle_cluster_{sparkle_flat_r}"
                            for m_idx in cluster:
                                nw_meta[m_idx].update({"role": "detail", "group": gname, "pivot": u_piv, "delay": delay, "phase": round(sparkle_flat_r * 1.15, 2), "shadow": False})
                            sparkle_flat_r += 1
                        else:
                            delay = round(min(0.18, 0.07 + badge_r * 0.03), 3)
                            gname = f"prop_{badge_r}"
                            piv = [u_piv[0], u_box[3]] if is_lower_prop else u_piv
                            for m_idx in cluster:
                                nw_meta[m_idx].update({"role": "detail", "group": gname, "pivot": piv, "delay": delay, "grounded": is_lower_prop, "shadow": False})
                            badge_r += 1
                else:
                    m_idx = cluster[0]
                    nw_meta[m_idx].update({"role": "item", "group": f"item_{c_idx}", "pivot": u_piv, "delay": min(0.36, 0.05 + c_idx * 0.025)})

            meta = nw_meta
        else:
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
                    "halo_ripple": (role_name == "hero"),
                    "phase": float(i) * 0.7,
                    "hover_lift": 0.0,
                    "gestures": gestures,
                })

            return {
                "scene_kind": "icon_emblem",
                "scene_summary": f"Compact {n}-layer vector emblem with staggered entrance and floating accents",
                "background": {"top_rgb": list(bg_top), "bottom_rgb": list(bg_bot)},
                "fit_viewBox": fit_vb,
                "flow_links": [],
                "groups": groups,
            }

    # Build grouped choreography plan preserving SVG painter order
    scene_kind = "ui_mockup"
    if not has_main_panel:
        has_bars = any(m["role"] == "progress_bar" for m in meta)
        has_cards = any(m["role"] == "grid_card" for m in meta)
        if has_bars:
            scene_kind = "infographic_chart"
        elif not has_cards:
            scene_kind = "character_illustration"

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
                "hero": "hero",
                "mascot": "emblem",
                "orbital_ring": "emblem",
                "side_badge": "floating_badge",
                "side_badge_pulse": "floating_badge",
                "grid_card": "card",
            }.get(role, "detail")

            is_grounded = bool(m.get("grounded", False))
            is_mascot = (role == "mascot")
            is_orbital = (role == "orbital_ring")
            is_sparkle_grp = gname.startswith("sparkle_cluster_")
            is_illus_hero = (role == "hero")
            groups_map[gname] = {
                "name": gname,
                "role": comp_role,
                "parent_group": m["parent_group"],
                "elements": [],
                "pivot": list(m["pivot"]),
                "shadow": bool(m["shadow"]) and not is_grounded and not is_mascot and not is_orbital and not is_illus_hero,
                "grounded": is_grounded,
                "enter_delay": round(float(m["delay"]), 3),
                "enter_dur": 0.09 if comp_role in ("container", "chassis", "header", "control_row", "shadow_base") else 0.125,
                "hover_idx": int(m["hover_idx"]),
                "bob_y": 0.014 if is_mascot else ((0.002 if is_grounded else 0.008) if comp_role == "container" else 0.0),
                "levitate_y": (0.016 if scene_kind == "character_illustration" else 0.028) if comp_role == "floating_badge" else 0.0,
                "tilt_rot": (0.06 if is_sparkle_grp else (0.010 if is_mascot else ((0.022 if scene_kind == "character_illustration" else 0.042) * (1 if not gname.split("_")[-1].isdigit() or int(gname.split("_")[-1]) % 2 == 0 else -1) if comp_role == "floating_badge" else 0.0))),
                "spin_cycles": 1.0 if is_orbital else 0.0,
                "breath": 0.07 if is_sparkle_grp else (0.008 if is_illus_hero else (0.012 if is_mascot else (0.0 if is_orbital else (0.025 if comp_role in ("backdrop", "emblem") else 0.0)))),
                "halo_ripple": (comp_role == "emblem" and scene_kind == "ui_mockup" and not is_mascot and not is_orbital),
                "phase": round(float(m["phase"]), 3),
                "hover_lift": -0.026 if (comp_role == "card" and int(m["hover_idx"]) >= 0) else 0.0,
                "gestures": {},
            }

        grp = groups_map[gname]
        grp["elements"].append(i)
        if m["shadow"] and not grp["grounded"] and gname != "hero_subject":
            grp["shadow"] = True
        if m.get("grounded"):
            grp["grounded"] = True
        if m.get("gesture"):
            grp["gestures"][str(i)] = m["gesture"]

    ordered_groups = [groups_map[gn] for gn in group_order]
    # Guarantee parent window container / chassis paint before split header bars even when header appears earlier in XML
    if "main_window" in groups_map and "window_header" in groups_map:
        idx_mw = next((k for k, gg in enumerate(ordered_groups) if gg["name"] == "main_window"), -1)
        idx_hdr = next((k for k, gg in enumerate(ordered_groups) if gg["name"] == "window_header"), -1)
        if 0 <= idx_hdr < idx_mw:
            hdr_grp = ordered_groups.pop(idx_hdr)
            idx_mw = next((k for k, gg in enumerate(ordered_groups) if gg["name"] == "main_window"), -1)
            ordered_groups.insert(idx_mw + 1, hdr_grp)

    badges = [g for g in ordered_groups if g["role"] == "floating_badge"]
    emblems = [g for g in ordered_groups if g["role"] == "emblem" and not g["name"].startswith(("mascot_", "orbital_"))]
    default_links: List[Dict[str, Any]] = []
    if scene_kind == "ui_mockup":
        if badges and emblems:
            default_links.append({"from": badges[0]["name"], "to": emblems[0]["name"], "rgb": [0.23, 0.51, 0.96]})
            if len(badges) >= 2:
                default_links.append({"from": emblems[0]["name"], "to": badges[1]["name"], "rgb": [0.08, 0.72, 0.65]})
        elif len(badges) >= 2:
            default_links.append({"from": badges[0]["name"], "to": badges[1]["name"], "rgb": [0.23, 0.51, 0.96]})

    return {
        "scene_kind": scene_kind,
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


def _trace_cairo_calls_direct(cr: cairo.Context, el: Dict[str, Any]) -> None:
    """Trace parsed vector path calls (including <text>) directly onto a PyCairo context."""
    ts = el.get("text_spec")
    if ts:
        _trace_text_spec(cr, ts)
        return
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


_CAIRO_LINE_CAPS = {
    "butt": cairo.LINE_CAP_BUTT,
    "round": cairo.LINE_CAP_ROUND,
    "square": cairo.LINE_CAP_SQUARE,
}
_CAIRO_LINE_JOINS = {
    "miter": cairo.LINE_JOIN_MITER,
    "round": cairo.LINE_JOIN_ROUND,
    "bevel": cairo.LINE_JOIN_BEVEL,
}


def _draw_cairo_element_direct(cr: cairo.Context, el: Dict[str, Any]) -> None:
    """Execute parsed vector path calls directly onto a PyCairo context with clipPath, fill-rule & dash support."""
    clip_calls = el.get("clip_calls")
    cr.save()
    if clip_calls:
        cr.new_sub_path()
        for cmd, args in clip_calls:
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
        cr.clip()
        cr.new_path()

    _trace_cairo_calls_direct(cr, el)
    cr.set_fill_rule(cairo.FILL_RULE_EVEN_ODD if el.get("fill_rule") == "evenodd" else cairo.FILL_RULE_WINDING)

    fc = el.get("fill_color", (1.0, 1.0, 1.0, 1.0))
    fg = el.get("fill_gradient")
    sc = el.get("stroke_color", (0.0, 0.0, 0.0, 0.0))
    sw = max(1.0, float(el.get("stroke_width", 1.5)))
    if fc[3] > 0.005:
        if fg and fg.get("stops"):
            coords = fg["coords"]
            if fg["kind"] == "linear":
                pat = cairo.LinearGradient(coords[0], coords[1], coords[2], coords[3])
            else:
                pat = cairo.RadialGradient(coords[0], coords[1], 0.0, coords[0], coords[1], max(1.0, coords[2]))
            for off, sr, sg, sb, sa in fg["stops"]:
                pat.add_color_stop_rgba(off, sr, sg, sb, sa)
            cr.set_source(pat)
        else:
            cr.set_source_rgba(fc[0], fc[1], fc[2], fc[3])
        cr.fill_preserve()
    if sc[3] > 0.005:
        cr.set_line_width(sw)
        cr.set_line_cap(_CAIRO_LINE_CAPS.get(str(el.get("line_cap", "round")), cairo.LINE_CAP_ROUND))
        cr.set_line_join(_CAIRO_LINE_JOINS.get(str(el.get("line_join", "round")), cairo.LINE_JOIN_ROUND))
        sdash = el.get("stroke_dash") or []
        if sdash:
            cr.set_dash(list(sdash))
        cr.set_source_rgba(sc[0], sc[1], sc[2], sc[3])
        cr.stroke_preserve()
    cr.new_path()
    cr.restore()


def _render_surface_sprite_dict(
    elements: List[Dict[str, Any]],
    elem_indices: List[int],
    draw_fn: Any,
    pad: float = 6.0,
    max_dim: int = 440,
) -> Optional[Dict[str, Any]]:
    """Rasterize one or more SVG elements onto a padded transparent PyCairo PNG sprite."""
    if not elem_indices:
        return None
    ub, _ = _union_bbox(elements, elem_indices)
    max_sw = max(
        (
            float(elements[i].get("stroke_width", 1.5))
            for i in elem_indices
            if elements[i].get("stroke_color", (0, 0, 0, 0))[3] > 0.005
        ),
        default=0.0,
    )
    eff_pad = max(pad, max_sw * 1.5)
    sx = float(ub[0]) - eff_pad
    sy = float(ub[1]) - eff_pad
    sw = max(2.0, (float(ub[2]) - float(ub[0])) + 2.0 * eff_pad)
    sh = max(2.0, (float(ub[3]) - float(ub[1])) + 2.0 * eff_pad)
    cap_scale = 6.0 if max(sw, sh) < 128.0 else 4.0
    sc = min(max_dim / max(sw, sh), cap_scale)
    px_w = max(2, int(round(sw * sc)))
    px_h = max(2, int(round(sh * sc)))

    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, px_w, px_h)
    cr = cairo.Context(surf)
    cr.scale(px_w / sw, px_h / sh)
    cr.translate(-sx, -sy)
    for ei in elem_indices:
        draw_fn(cr, elements[ei])

    buf = io.BytesIO()
    surf.write_to_png(buf)
    return {
        "png_b64": base64.b64encode(buf.getvalue()).decode("ascii"),
        "sx": round(sx, 3),
        "sy": round(sy, 3),
        "sw": round(sw, 3),
        "sh": round(sh, 3),
        "px_w": px_w,
        "px_h": px_h,
    }


def _render_group_thumb_b64(elements: List[Dict[str, Any]], elem_indices: List[int], size: int = 56) -> str:
    """Render a crisp 56x56 square transparent thumbnail PNG for Layer Panel previews."""
    if not elem_indices:
        return ""
    ub, _ = _union_bbox(elements, elem_indices)
    bw = max(2.0, float(ub[2]) - float(ub[0]))
    bh = max(2.0, float(ub[3]) - float(ub[1]))
    sc = (size - 8.0) / max(bw, bh)
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, size, size)
    cr = cairo.Context(surf)
    cr.translate(size * 0.5, size * 0.5)
    cr.scale(sc, sc)
    cr.translate(-(float(ub[0]) + bw * 0.5), -(float(ub[1]) + bh * 0.5))
    for ei in elem_indices:
        _draw_cairo_element_direct(cr, elements[ei])
    buf = io.BytesIO()
    surf.write_to_png(buf)
    return base64.b64encode(buf.getvalue()).decode("ascii")


def _build_stage_bundle(parse_res: Dict[str, Any], plan: Dict[str, Any]) -> Dict[str, Any]:
    """Build lightweight pre-rendered PyCairo sprites + metadata for the 60 FPS Live Canvas Stage."""
    elements = parse_res.get("elements", [])
    fit_vb = plan.get("fit_viewBox") or parse_res.get("fit_viewBox") or parse_res.get("viewBox", [0.0, 0.0, 800.0, 450.0])
    fh = max(1.0, float(fit_vb[3]))
    groups = plan.get("groups", [])
    max_dim = 440 if len(groups) <= 22 else 300

    sprites: Dict[str, Dict[str, Any]] = {}
    group_meta: Dict[str, Dict[str, Any]] = {}
    group_order: List[str] = []

    def _draw_mask(cr: cairo.Context, el: Dict[str, Any]) -> None:
        _trace_cairo_calls_direct(cr, el)
        cr.set_source_rgba(1.0, 1.0, 1.0, 1.0)
        cr.fill()

    def _draw_burst_stroke(cr: cairo.Context, el: Dict[str, Any]) -> None:
        fc = el.get("fill_color", (0.2, 0.5, 0.95, 1.0))
        _trace_cairo_calls_direct(cr, el)
        cr.set_source_rgba(float(fc[0]), float(fc[1]), float(fc[2]), 1.0)
        cr.set_line_width(max(1.5, fh * 0.008))
        cr.set_line_cap(cairo.LINE_CAP_ROUND)
        cr.set_line_join(cairo.LINE_CAP_ROUND)
        cr.stroke()

    for gidx, g in enumerate(groups):
        gname = str(g.get("name") or "")
        role = str(g.get("role") or "detail")
        group_order.append(gname)
        elems = [int(e) for e in g.get("elements", []) if 0 <= int(e) < len(elements)]
        if not elems:
            group_meta[gname] = {
                "bbox": [0.0, 0.0, 1.0, 1.0],
                "pivot": list(g.get("pivot") or [0.0, 0.0]),
                "thumb_b64": "",
                "halo_bbox": [0.0, 0.0, 1.0, 1.0],
                "halo_rgb": [0.23, 0.51, 0.96],
                "draw_slots": [],
            }
            continue

        ub, _ = _union_bbox(elements, elems)
        first_el = elements[elems[0]]
        first_fc = first_el.get("fill_color", (0.23, 0.51, 0.96, 1.0))
        gestures = g.get("gestures") or {}
        draw_slots: List[Dict[str, Any]] = []

        if role == "particles":
            for p_pos, ei in enumerate(elems):
                sid = f"p_{ei}"
                if sid not in sprites:
                    sp = _render_surface_sprite_dict(elements, [ei], _draw_cairo_element_direct, pad=4.0, max_dim=160)
                    if sp:
                        sprites[sid] = sp
                if sid in sprites:
                    draw_slots.append({
                        "kind": "particle",
                        "elem_i": ei,
                        "p_idx": p_pos,
                        "sprite_id": sid,
                        "bbox": [round(float(v), 2) for v in elements[ei]["bbox"]],
                    })
        else:
            static_run: List[int] = []
            slot_seq = 0

            def _flush_static() -> None:
                nonlocal static_run, slot_seq
                if not static_run:
                    return
                sid = f"s_{gidx}_{slot_seq}"
                slot_seq += 1
                sp = _render_surface_sprite_dict(elements, static_run, _draw_cairo_element_direct, pad=6.0, max_dim=max_dim)
                if sp:
                    sprites[sid] = sp
                    draw_slots.append({
                        "kind": "static",
                        "sprite_id": sid,
                        "is_shadow_caster": False,
                    })
                static_run = []

            for pos_in_grp, ei in enumerate(elems):
                is_anim = str(ei) in gestures
                is_shadow_first = (pos_in_grp == 0) and (bool(g.get("shadow")) or role == "card")
                if is_anim or is_shadow_first:
                    _flush_static()
                    sid = f"e_{ei}"
                    if sid not in sprites:
                        sp = _render_surface_sprite_dict(elements, [ei], _draw_cairo_element_direct, pad=6.0, max_dim=max_dim)
                        if sp:
                            sprites[sid] = sp
                    if sid in sprites:
                        el = elements[ei]
                        fc_i = el.get("fill_color", (1.0, 1.0, 1.0, 1.0))
                        slot_entry: Dict[str, Any] = {
                            "kind": "elem" if is_anim else "static",
                            "elem_i": ei,
                            "sprite_id": sid,
                            "is_shadow_caster": bool(pos_in_grp == 0 and float(fc_i[3]) > 0.005),
                            "bbox": [round(float(v), 2) for v in el["bbox"]],
                            "center": [round(float(v), 2) for v in el["center"]],
                            "rgb": [round(float(fc_i[0]), 3), round(float(fc_i[1]), 3), round(float(fc_i[2]), 3)],
                        }
                        if is_anim:
                            gs = gestures[str(ei)]
                            if gs.get("kind") == "clipped_rise" and gs.get("clip_from") is not None:
                                cf = int(gs["clip_from"])
                                if 0 <= cf < len(elements):
                                    cid = f"clip_{cf}"
                                    if cid not in sprites:
                                        csp = _render_surface_sprite_dict(elements, [cf], _draw_mask, pad=6.0, max_dim=max_dim)
                                        if csp:
                                            sprites[cid] = csp
                                    if cid in sprites:
                                        slot_entry["clip_sprite_id"] = cid
                                        slot_entry["clip_bbox"] = [round(float(v), 2) for v in elements[cf]["bbox"]]
                            elif gs.get("kind") == "burst_ring":
                                bid = f"burst_{ei}"
                                if bid not in sprites:
                                    bsp = _render_surface_sprite_dict(elements, [ei], _draw_burst_stroke, pad=8.0, max_dim=max_dim)
                                    if bsp:
                                        sprites[bid] = bsp
                                if bid in sprites:
                                    slot_entry["burst_sprite_id"] = bid
                        draw_slots.append(slot_entry)
                else:
                    static_run.append(ei)
            _flush_static()

        group_meta[gname] = {
            "bbox": [round(float(v), 2) for v in ub],
            "pivot": [round(float(v), 2) for v in (g.get("pivot") or [0.0, 0.0])],
            "thumb_b64": _render_group_thumb_b64(elements, elems, size=56),
            "halo_bbox": [round(float(v), 2) for v in first_el["bbox"]],
            "halo_rgb": [round(float(first_fc[0]), 3), round(float(first_fc[1]), 3), round(float(first_fc[2]), 3)],
            "draw_slots": draw_slots,
        }

    return {
        "fit_viewBox": [round(float(v), 3) for v in fit_vb],
        "group_order": group_order,
        "groups": group_meta,
        "sprites": sprites,
    }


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
        "clip_fill", "wave_reveal", "shimmer_bar", "stroke_draw", "burst_ring", "twinkle", "spin", "pop_dot",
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
                return (eh / ew) >= 1.25 and eh >= 12.0
            return (ew / eh) >= 3.2 and ew >= 18.0
        if kind == "wave_reveal":
            return ew >= 18.0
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
            "spin_cycles": _clamp(rg.get("spin_cycles", 0.0), -4.0, 4.0, 0.0),
            "halo_ripple": bool(rg.get("halo_ripple", False)) and not name.startswith(("mascot_", "orbital_")),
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


def _fclamp(val: Any, lo: float, hi: float, fallback: float) -> float:
    """Safely parse and clamp a float value to [lo, hi], returning fallback on NaN/Inf/error."""
    try:
        v = float(val)
        return fallback if (math.isnan(v) or math.isinf(v)) else max(lo, min(hi, v))
    except Exception:
        return fallback


def _apply_card_wave_order(plan: Dict[str, Any], wave_order: Optional[str]) -> None:
    """Reorder card hover wave indices cleanly or disable wave lift without affecting window/badge layers."""
    order = str(wave_order or "").strip().lower()
    if order not in ("off", "left_to_right", "right_to_left", "center_out", "simultaneous"):
        return
    plan["card_wave_order"] = order
    card_groups = [g for g in plan.get("groups", []) if g.get("role") == "card"]
    if not card_groups:
        return
    if order == "off":
        for cg in card_groups:
            cg["hover_lift"] = 0.0
        return
    # Restore default lift when re-enabling wave from 'off'
    for cg in card_groups:
        if abs(float(cg.get("hover_lift", 0.0))) < 1e-6:
            cg["hover_lift"] = -0.024
    if order == "simultaneous":
        for cg in card_groups:
            cg["hover_idx"] = 0
        return
    if order == "right_to_left":
        card_groups.sort(key=lambda g: (-round(float(g["pivot"][1]) / 60.0), -float(g["pivot"][0])))
    elif order == "center_out":
        avg_x = sum(float(g["pivot"][0]) for g in card_groups) / len(card_groups)
        avg_y = sum(float(g["pivot"][1]) for g in card_groups) / len(card_groups)
        card_groups.sort(key=lambda g: math.hypot(float(g["pivot"][0]) - avg_x, float(g["pivot"][1]) - avg_y))
    else:
        card_groups.sort(key=lambda g: (round(float(g["pivot"][1]) / 60.0), float(g["pivot"][0])))
    for r_i, cg in enumerate(card_groups):
        cg["hover_idx"] = r_i


def _apply_component_ai_directives(
    default_plan: Dict[str, Any],
    components: List[Dict[str, Any]],
    ai_json: Any,
    parse_res: Dict[str, Any],
    allow_empty_links: bool = False,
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
    ai_sk = str(ai_json.get("scene_kind") or "").strip().lower()
    if ai_sk in ("ui_mockup", "character_illustration", "infographic_chart", "icon_emblem"):
        plan["scene_kind"] = ai_sk
    if "exit_fade" in ai_json:
        plan["exit_fade"] = _strict_bool(ai_json["exit_fade"], bool(plan.get("exit_fade", True)))

    ai_bg = ai_json.get("background")
    if isinstance(ai_bg, dict):
        if ai_bg.get("top_hex") or ai_bg.get("top_rgb"):
            plan["background"]["top_rgb"] = list(_hex_to_rgb01(ai_bg.get("top_hex") or ai_bg.get("top_rgb"), tuple(plan["background"]["top_rgb"])))
        if ai_bg.get("bottom_hex") or ai_bg.get("bottom_rgb"):
            plan["background"]["bottom_rgb"] = list(_hex_to_rgb01(ai_bg.get("bottom_hex") or ai_bg.get("bottom_rgb"), tuple(plan["background"]["bottom_rgb"])))

    def _fclamp(val: Any, lo: float, hi: float, fallback: float) -> float:
        try:
            v = float(val)
            return fallback if (math.isnan(v) or math.isinf(v)) else max(lo, min(hi, v))
        except Exception:
            return fallback

    cam_raw = ai_json.get("camera_motion")
    if isinstance(cam_raw, dict):
        plan["camera_motion"] = {
            "zoom_amp": round(_fclamp(cam_raw.get("zoom_amp", 0.0), 0.0, 0.12, 0.0), 4),
            "pan_x": round(_fclamp(cam_raw.get("pan_x", 0.0), -0.06, 0.06, 0.0), 4),
            "pan_y": round(_fclamp(cam_raw.get("pan_y", 0.0), -0.06, 0.06, 0.0), 4),
        }

    wave_order = str(ai_json.get("card_wave_order") or "").strip().lower()
    if wave_order in ("left_to_right", "right_to_left", "center_out", "simultaneous"):
        _apply_card_wave_order(plan, wave_order)

    cid_to_name = {c["id"]: c["name"] for c in components}
    name_to_grp = {g["name"]: g for g in plan["groups"]}

    # Support optional merge_components: [["C3", "C4"], ...] to reunite flat/split illustration parts
    raw_merges = ai_json.get("merge_components")
    if isinstance(raw_merges, list):
        elements = parse_res.get("elements", [])
        merged_away = set()
        for pair in raw_merges[:8]:
            if not isinstance(pair, (list, tuple)) or len(pair) < 2:
                continue
            target_name = cid_to_name.get(str(pair[0]), str(pair[0]))
            tgt_grp = name_to_grp.get(target_name)
            if not tgt_grp or target_name in merged_away or tgt_grp.get("role") in ("container", "chassis", "header"):
                continue
            for src_raw in pair[1:]:
                src_name = cid_to_name.get(str(src_raw), str(src_raw))
                src_grp = name_to_grp.get(src_name)
                if not src_grp or src_name == target_name or src_name in merged_away:
                    continue
                if src_grp.get("role") in ("container", "chassis", "header", "backdrop", "shadow_base"):
                    continue
                tgt_grp["elements"] = sorted(set(tgt_grp["elements"] + src_grp["elements"]))
                for gk, gv in (src_grp.get("gestures") or {}).items():
                    tgt_grp.setdefault("gestures", {}).setdefault(gk, gv)
                merged_away.add(src_name)
                for c_item in components:
                    if c_item["name"] == src_name:
                        cid_to_name[c_item["id"]] = target_name
            if tgt_grp["elements"]:
                ub_m, piv_m = _union_bbox(elements, tgt_grp["elements"])
                tgt_grp["pivot"] = [piv_m[0], ub_m[3]] if tgt_grp.get("grounded") else list(piv_m)
        if merged_away:
            plan["groups"] = [g for g in plan["groups"] if g["name"] not in merged_away]
            for g in plan["groups"]:
                if g.get("parent_group") in merged_away:
                    g["parent_group"] = None
            name_to_grp = {g["name"]: g for g in plan["groups"]}

    overrides = ai_json.get("component_overrides")
    if isinstance(overrides, dict):
        # Pass 1: resolve optional role/parent/grounded updates and guard parent chains against cycles
        for key_id, spec in overrides.items():
            if not isinstance(spec, dict):
                continue
            gname = cid_to_name.get(str(key_id), str(key_id))
            grp = name_to_grp.get(gname)
            if not grp:
                continue
            if "role" in spec:
                new_role = str(spec["role"] or "").strip().lower()
                if new_role in ("chassis", "hero", "detail", "floating_badge", "card", "backdrop", "shadow_base", "particles", "emblem", "control_row", "progress_row", "container", "header"):
                    grp["role"] = new_role
            if "parent" in spec:
                p_raw = spec["parent"]
                if p_raw is None or str(p_raw).strip() == "":
                    grp["parent_group"] = None
                else:
                    p_name = cid_to_name.get(str(p_raw), str(p_raw))
                    if p_name in name_to_grp and p_name != grp["name"]:
                        grp["parent_group"] = p_name
            if "grounded" in spec and grp["role"] not in ("chassis", "shadow_base"):
                grp["grounded"] = bool(spec["grounded"])
                if grp["grounded"]:
                    grp["shadow"] = False
                    grp["halo_ripple"] = False
                    grp["bob_y"] = min(0.002, abs(grp.get("bob_y", 0.0)))
                    grp["levitate_y"] = 0.0
                    grp["sway_x"] = 0.0
                    grp["tilt_rot"] = 0.0

        for g in plan["groups"]:
            visited = {g["name"]}
            cur = g.get("parent_group")
            while cur:
                if cur in visited or cur not in name_to_grp:
                    g["parent_group"] = None
                    break
                visited.add(cur)
                cur = name_to_grp[cur].get("parent_group")

        # Pass 2: timing, transforms & gestures
        for key_id, spec in overrides.items():
            if not isinstance(spec, dict):
                continue
            gname = cid_to_name.get(str(key_id), str(key_id))
            grp = name_to_grp.get(gname)
            if not grp:
                continue
            role = grp["role"]

            if "enter_delay" in spec and role not in ("container", "chassis", "header", "backdrop", "shadow_base") and not grp["name"].startswith("orbital_"):
                max_delay = 0.05 if grp["name"].startswith("mascot_") else (0.14 if role in ("emblem", "hero") else 0.24)
                grp["enter_delay"] = round(_fclamp(spec["enter_delay"], 0.0, max_delay, grp["enter_delay"]), 3)
            if "enter_dur" in spec and role not in ("container", "chassis", "header", "backdrop", "shadow_base") and not grp["name"].startswith("orbital_"):
                max_dur = 0.14 if grp["name"].startswith("mascot_") else 0.28
                grp["enter_dur"] = round(_fclamp(spec["enter_dur"], 0.06, max_dur, grp["enter_dur"]), 3)
            if "enter_from" in spec and role not in ("backdrop", "shadow_base", "chassis", "header") and not grp["name"].startswith("orbital_"):
                ef = str(spec["enter_from"]).strip().lower()
                if ef in ("zoom", "left", "right", "top", "bottom"):
                    grp["enter_from"] = ef
            if "shadow" in spec and not grp["grounded"] and not grp["name"].startswith(("mascot_", "orbital_")):
                grp["shadow"] = bool(spec["shadow"])
            if "levitate_y" in spec and not grp["grounded"] and role in ("floating_badge", "detail", "emblem", "card") and not grp["name"].startswith(("mascot_", "orbital_")):
                grp["levitate_y"] = _fclamp(spec["levitate_y"], -0.05, 0.05, grp["levitate_y"])
            if "sway_x" in spec and not grp["grounded"] and role not in ("backdrop", "shadow_base", "chassis", "header") and not grp["name"].startswith("orbital_"):
                grp["sway_x"] = round(_fclamp(spec["sway_x"], -0.06, 0.06, grp.get("sway_x", 0.0)), 4)
            if "tilt_rot" in spec and not grp["grounded"] and not grp["name"].startswith("orbital_"):
                grp["tilt_rot"] = _fclamp(spec["tilt_rot"], -0.025 if grp["name"].startswith("mascot_") else -0.15, 0.025 if grp["name"].startswith("mascot_") else 0.15, grp["tilt_rot"])
            if "spin_cycles" in spec and not grp["grounded"] and role in ("floating_badge", "emblem", "detail", "card") and not grp["name"].startswith("mascot_"):
                sc_val = _fclamp(spec["spin_cycles"], -3.0, 3.0, grp.get("spin_cycles", 0.0))
                grp["spin_cycles"] = float(round(sc_val)) if abs(sc_val) >= 0.4 else 0.0
            if "breath" in spec and not grp["grounded"] and not grp["name"].startswith("orbital_"):
                grp["breath"] = round(_fclamp(spec["breath"], 0.0, 0.10, grp.get("breath", 0.0)), 4)
            if "hover_lift" in spec and role == "card":
                grp["hover_lift"] = _fclamp(spec["hover_lift"], -0.055, -0.005, grp["hover_lift"])
            if "bob_y" in spec and not grp["grounded"] and not grp["name"].startswith("orbital_"):
                grp["bob_y"] = _fclamp(spec["bob_y"], -0.04, 0.04, grp["bob_y"])
            if "halo_ripple" in spec and role in ("emblem", "hero") and not grp["name"].startswith(("mascot_", "orbital_")):
                grp["halo_ripple"] = bool(spec["halo_ripple"])

            gmode = str(spec.get("gesture_mode") or "").strip().lower()
            if gmode in ("wiggle", "pulse", "twinkle", "rise_loop", "none"):
                for k_str, gspec in list((grp.get("gestures") or {}).items()):
                    if gspec.get("kind") in ("wiggle", "pulse", "twinkle", "rise_loop"):
                        if gmode == "none":
                            del grp["gestures"][k_str]
                        else:
                            gspec["kind"] = gmode

            # Optional timing, speed & softness tuning on inner bars/icons/checkmarks/arrows
            for k_str, gspec in (grp.get("gestures") or {}).items():
                kind = gspec.get("kind")
                if "start_u" in spec and kind in ("clip_fill", "stroke_draw", "burst_ring", "wave_reveal"):
                    gspec["start_u"] = _fclamp(spec["start_u"], 0.05, 0.55, gspec.get("start_u", 0.14))
                if "end_u" in spec and kind in ("clip_fill", "wave_reveal"):
                    gspec["end_u"] = _fclamp(spec["end_u"], 0.40, 0.90, gspec.get("end_u", 0.84))
                if "freq" in spec and kind in ("clipped_rise", "rise_loop", "peek_y", "pulse", "shimmer_bar", "wiggle", "twinkle"):
                    gspec["freq"] = round(_fclamp(spec["freq"], 0.5, 4.0, gspec.get("freq", 2.0)), 3)
                if "amp" in spec and kind in ("wiggle", "pulse", "twinkle", "rise_loop", "peek_y"):
                    gspec["amp"] = round(_fclamp(spec["amp"], 0.01, 0.16, gspec.get("amp", 0.06)), 4)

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
                if dst_role in ("floating_badge", "emblem", "control_row", "card") and not dst.startswith(("mascot_", "orbital_")) and not src.startswith(("mascot_", "orbital_")):
                    c_rgb = list(_hex_to_rgb01(fl.get("color_hex"), (0.20, 0.52, 0.95)))
                    plan["flow_links"].append({
                        "from": src,
                        "to": dst,
                        "rgb": c_rgb,
                        "speed": round(_fclamp(fl.get("speed", 2.0), 0.5, 4.0, 2.0), 2),
                    })
    is_ui_scene = plan.get("scene_kind", "ui_mockup") == "ui_mockup"
    if not plan["flow_links"] and default_plan.get("flow_links") and is_ui_scene and not (allow_empty_links and isinstance(raw_links, list)):
        plan["flow_links"] = list(default_plan["flow_links"])

    return plan


def _apply_prompt_director_hints(
    plan: Dict[str, Any],
    components: List[Dict[str, Any]],
    user_prompt: str,
) -> Dict[str, Any]:
    """
    Hybrid prompt interpreter: reinforces explicit motion directions from the user's Custom Prompt
    (e.g., silky smooth tempo, fast bounce, slide entrance, camera push-in, spin, reverse wave, or no flow links)
    whenever the LLM left default/generic values intact.
    """
    txt = (user_prompt or "").strip().lower()
    if not txt:
        return plan

    import copy
    plan = copy.deepcopy(plan)
    groups = plan.get("groups", [])

    # 1. Explicit flow-link mute instructions
    if any(p in txt for p in ("no flow", "without flow", "off flow", "disable flow", "no beam", "no particle", "no line", "zero flow")):
        plan["flow_links"] = []

    # 2. Explicit camera zoom/push-in cues
    if any(p in txt for p in ("zoom in", "camera push", "push in", "camera zoom", "cinematic zoom")):
        cam = dict(plan.get("camera_motion") or {})
        if abs(float(cam.get("zoom_amp", 0.0))) < 0.015:
            cam["zoom_amp"] = 0.06
        plan["camera_motion"] = cam

    # 3. Reverse or simultaneous card wave cues
    card_groups = [g for g in groups if g.get("role") == "card" and int(g.get("hover_idx", -1)) >= 0]
    if card_groups:
        if any(p in txt for p in ("right-to-left", "right to left", "reverse", "bottom to top", "ulto")):
            _apply_card_wave_order(plan, "right_to_left")
        elif any(p in txt for p in ("all together", "simultaneous", "at once", "ek সাথে", "eksathe")):
            _apply_card_wave_order(plan, "simultaneous")

    # 4. Slide entrance cues ("from left", "from right", "from bottom", "from top")
    has_any_slide = any(g.get("enter_from", "zoom") != "zoom" for g in groups)
    if not has_any_slide:
        slide_dir = None
        if "from bottom" in txt or "bottom up" in txt or "slide up" in txt:
            slide_dir = "bottom"
        elif "from left" in txt or "slide left" in txt:
            slide_dir = "left"
        elif "from right" in txt or "slide right" in txt:
            slide_dir = "right"
        elif "from top" in txt or "drop down" in txt:
            slide_dir = "top"
        if slide_dir:
            for g in groups:
                if g.get("role") in ("card", "floating_badge", "emblem") and not g["name"].startswith("orbital_"):
                    g["enter_from"] = slide_dir

    # 5. Spin request if AI didn't activate spin_cycles
    if any(p in txt for p in ("spin", "rotate 360", "orbit", "ghur")):
        if not any(abs(float(g.get("spin_cycles", 0.0))) >= 0.5 for g in groups):
            for g in groups:
                if g.get("role") in ("emblem", "floating_badge") and not g["name"].startswith(("mascot_", "orbital_")):
                    g["spin_cycles"] = 1.0

    # 6. Tempo / Smoothness enforcement ("smooth", "silky", "slow", "calm" vs "fast", "snappy", "bouncy", "energetic")
    wants_smooth = any(p in txt for p in ("smooth", "smoth", "silky", "butter", "slow", "calm", "soft", "gentle", "velvet", "subtle", "weightless"))
    wants_fast = any(p in txt for p in ("fast", "snappy", "energetic", "dramatic", "bouncy", "rapid", "quick", "bold"))
    if wants_smooth and not wants_fast:
        for g in groups:
            role = g.get("role")
            if role == "card":
                g["enter_dur"] = max(float(g.get("enter_dur", 0.125)), 0.21)
                g["hover_lift"] = max(float(g.get("hover_lift", -0.026)), -0.014)
            elif role == "floating_badge":
                g["enter_dur"] = max(float(g.get("enter_dur", 0.125)), 0.18)
                g["levitate_y"] = min(float(g.get("levitate_y", 0.028)), 0.018)
                g["tilt_rot"] = max(-0.022, min(0.022, float(g.get("tilt_rot", 0.0))))
            for gs in (g.get("gestures") or {}).values():
                if gs.get("kind") in ("wiggle", "pulse", "twinkle", "shimmer_bar"):
                    gs["freq"] = min(float(gs.get("freq", 2.0)), 1.0)
                    if "amp" in gs:
                        gs["amp"] = min(float(gs["amp"]), 0.035)
    elif wants_fast and not wants_smooth:
        for g in groups:
            role = g.get("role")
            if role == "card":
                g["enter_dur"] = min(float(g.get("enter_dur", 0.125)), 0.09)
                g["hover_lift"] = min(float(g.get("hover_lift", -0.026)), -0.038)
            elif role == "floating_badge":
                g["levitate_y"] = max(float(g.get("levitate_y", 0.028)), 0.036)
            for gs in (g.get("gestures") or {}).values():
                if gs.get("kind") in ("wiggle", "pulse", "twinkle", "shimmer_bar", "clipped_rise"):
                    gs["freq"] = max(float(gs.get("freq", 2.0)), 2.5)
                    if "amp" in gs:
                        gs["amp"] = max(float(gs["amp"]), 0.095)

    return plan


SVG_CHOREOGRAPHER_SYSTEM_PROMPT = """You are a senior Motion Graphics Director for RenderPy.
You inspect TWO PNGs of an SVG artwork plus a compact Pre-Rigged Component Manifest (`C0..Ck`), AND carefully fulfill the user's `User Motion Direction` alongside clean structural choreography.
- Image 1: Clean rendered visual.
- Image 2: Annotated Component Box Map (`#C0`, `#C1`, ...) where every structural group, badge, card, progress bar, and icon is already safely pre-rigged.

Your job is creative + story-driven motion direction (preserve component geometry & physical grounding):
1. Look closely at Image 1 and write a concise 1-line `scene_summary` of what the scene depicts.
2. Identify `"scene_kind"`: `"ui_mockup" | "character_illustration" | "infographic_chart" | "icon_emblem"`.
3. Optional `"exit_fade"`: `true` (default fade-in/out clip) or `false` (keep scene visible at end of loop).
4. Optional `"merge_components"`: `[["C3", "C4"], ...]` ONLY if an ungrouped illustration accidentally split connected limbs/objects.
5. Adjust background studio gradient colors (`top_hex`, `bottom_hex`) whenever mood/theme requests it.
6. Optional `"camera_motion"`: `{"zoom_amp": 0.0..0.10, "pan_x": -0.05..0.05, "pan_y": -0.05..0.05}` for gentle push-in or pan when asked.
7. Optional `"card_wave_order"`: `"left_to_right"` | `"right_to_left"` | `"center_out"` | `"simultaneous"`.
8. Tune `component_overrides` per component ID (`C0`, `C1`, ...):
   - `"role"`: optional override (`"chassis" | "hero" | "detail" | "floating_badge" | "backdrop" | "shadow_base"`).
   - `"parent"`: optional parent component ID (e.g. attach head `"C4"` onto body `"C3"` so limbs stay anatomically locked).
   - `"grounded": true` MUST be kept/set on desks, tables, floors, hardware/laptops, mugs, and planted props so they NEVER float.
   - `"enter_delay"` (`0.02..0.24`), `"enter_dur"` (`0.06..0.28` — longer for slow silky entrance), `"enter_from"`: `"zoom"` | `"left"` | `"right"` | `"top"` | `"bottom"`.
   - `"levitate_y"` (`-0.05..0.05`), `"sway_x"` (`-0.06..0.06`), `"tilt_rot"` (`-0.15..0.15`), `"spin_cycles"` (integer `-2..2`), `"breath"` (`0.0..0.10`). Keep character head/torso motion ultra-gentle (`breath <= 0.015`, `tilt_rot <= 0.02`).
   - `"hover_lift"` on UI cards (`-0.010..-0.016` silky gentle wave vs `-0.035..-0.050` energetic bounce).
   - `"gesture_mode"`: `"wiggle"` | `"pulse"` | `"twinkle"` | `"rise_loop"` | `"none"`.
   - `"amp"` (`0.01..0.16`) & `"freq"` (`0.5..4.0` — e.g. `0.8..1.1` slow smooth vs `2.2..3.5` snappy).
9. Optional `flow_links`: curved glowing particle streams (`{"from": "C4", "to": "C2", "color_hex": "#10b981", "speed": 2.0}`). For `character_illustration` scenes, keep `flow_links: []` unless explicitly requested — NEVER fire laser dots over people or faces, and NEVER target main container windows or backdrops.

Return ONLY valid JSON:
{
  "scene_summary": "concise description of what you see in Image 1",
  "scene_kind": "character_illustration",
  "exit_fade": true,
  "background": {"top_hex": "#...", "bottom_hex": "#..."},
  "camera_motion": {"zoom_amp": 0.0, "pan_x": 0.0, "pan_y": 0.0},
  "card_wave_order": "left_to_right",
  "component_overrides": {
    "C0": {"grounded": true, "enter_delay": 0.0},
    "C4": {"enter_delay": 0.12, "enter_from": "left", "levitate_y": 0.020, "tilt_rot": 0.025, "shadow": true}
  },
  "flow_links": []
}
"""


SVG_QA_REVIEW_SYSTEM_PROMPT = """You are a meticulous Motion Graphics Visual QA Director checking your rendered keyframes before final 1080p MP4 export.
You inspect:
- Image 1: Original clean SVG visual.
- Image 2: A 2x2 Contact Sheet showing 4 rendered timestamps (`t0` entrance, `t1` early loop, `t2` mid loop, `t3` late loop).

CRITICAL: If an `Original User Motion Direction` is given below, STRICTLY preserve the user's requested background colors, slow/calm or fast tempo, slide directions, zoom, and flow link choices! NEVER overwrite the user's aesthetic style with generic defaults — only intervene if an element is broken, detached, or frozen.

Return ONLY valid JSON:
- If clean and faithful to the user's direction:
  {"passed": true, "issues": [], "component_overrides": null}
- Only if genuinely broken/frozen:
  {"passed": false, "issues": ["short issue 1"], "component_overrides": { ...minimal surgical fix... }}
"""


def _direct_svg_choreography_with_vision(
    parse_res: Dict[str, Any],
    default_plan: Dict[str, Any],
    user_prompt: str,
    api_key: str,
    model: Optional[str] = None,
    strict_model: Optional[bool] = None,
) -> Tuple[Dict[str, Any], str, bytes]:
    """Render Clean + #C0..#Ck Component Sight Map PNGs, direct choreography cleanly with Gemini Vision."""
    eff_strict = bool(strict_model if strict_model is not None else is_strict_model_active())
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
        with strict_model_scope(eff_strict):
            raw_text, used_model = _call_gemini(
                prompt=prompt,
                system_instruction=SVG_CHOREOGRAPHER_SYSTEM_PROMPT,
                api_key=api_key,
                preferred_model=model,
                images_png=[clean_png, comp_ann_png],
                response_mime_type="application/json",
            )
            call_info = get_last_gemini_call_info()
        json_match = re.search(r"\{[\s\S]*\}", raw_text)
        if not json_match:
            if eff_strict and (model or "").strip():
                raise RuntimeError(f"Model '{model}' returned invalid non-JSON choreography response.")
            fallback_plan = _apply_prompt_director_hints(default_plan, components, user_prompt)
            fallback_plan["_model_meta"] = {
                "requested_model": str(model or ""),
                "used_model": "structural-choreographer",
                "fallback_used": bool((model or "").strip()),
                "fallback_reason": "Vision AI returned empty/non-JSON response.",
            }
            return fallback_plan, "structural-choreographer", clean_png
        ai_json = json.loads(json_match.group(0))
        refined = _apply_component_ai_directives(default_plan, components, ai_json, parse_res, allow_empty_links=(bool(user_prompt.strip()) or default_plan.get("scene_kind", "ui_mockup") != "ui_mockup"))
        refined = _apply_prompt_director_hints(refined, components, user_prompt)
        refined["_model_meta"] = {
            "requested_model": str(model or call_info.get("requested_model") or used_model),
            "used_model": used_model,
            "fallback_used": bool(call_info.get("fallback_used", False)),
            "fallback_reason": call_info.get("fallback_reason") or "",
        }
        return refined, used_model, clean_png
    except Exception as exc:
        if eff_strict and (model or "").strip():
            raise
        fallback_plan = _apply_prompt_director_hints(default_plan, components, user_prompt)
        fallback_plan["_model_meta"] = {
            "requested_model": str(model or ""),
            "used_model": "structural-choreographer",
            "fallback_used": bool((model or "").strip()),
            "fallback_reason": _scrub_key_secrets(str(exc)),
        }
        return fallback_plan, "structural-choreographer", clean_png


def _verify_and_heal_choreography(
    parse_res: Dict[str, Any],
    plan: Dict[str, Any],
    default_plan: Dict[str, Any],
    clean_png: Optional[bytes],
    duration: float,
    api_key: str = "",
    model: Optional[str] = None,
    user_prompt: str = "",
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
    qa_model_used: Optional[str] = None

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
            dir_line = f"Original User Motion Direction: {user_prompt.strip()}\n" if user_prompt.strip() else ""
            qa_prompt = (
                f"Scene: {plan.get('scene_summary')}\n"
                f"{dir_line}"
                f"Measured mid-video pixel change ratio: {motion_score:.4f} (below 0.010 means nearly static).\n"
                f"Automated warnings: {json.dumps(warnings)}\n\n"
                f"Active Components:\n{json.dumps(qa_summary)}"
            )
            with strict_model_scope(False):
                raw_qa, qa_model_used = _call_gemini(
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
                    if user_prompt.strip() and isinstance(fix_payload, dict) and "component_overrides" in fix_payload:
                        # Protect user-chosen background, camera motion, flow_links, and wave order from QA resets
                        fix_payload = dict(fix_payload)
                        fix_payload.pop("background", None)
                        fix_payload.pop("camera_motion", None)
                        fix_payload.pop("card_wave_order", None)
                        fix_payload.pop("flow_links", None)
                    healed_plan = _apply_component_ai_directives(plan, components, fix_payload, parse_res, allow_empty_links=(bool(user_prompt.strip()) or plan.get("scene_kind", "ui_mockup") != "ui_mockup"))
                    healed_plan = _apply_prompt_director_hints(healed_plan, components, user_prompt)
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
        except Exception as qa_exc:
            issues.append(f"Visual QA skipped: {_scrub_key_secrets(str(qa_exc))[:140]}")

    if motion_score < 0.008 and plan.get("groups"):
        is_illus = (plan.get("scene_kind") == "character_illustration")
        for g in plan["groups"]:
            if g.get("grounded") or g.get("parent_group"):
                continue
            g_role = g.get("role")
            if is_illus:
                if g_role in ("floating_badge", "backdrop"):
                    if abs(g.get("levitate_y", 0.0)) < 0.012:
                        g["levitate_y"] = 0.018
                    if abs(g.get("breath", 0.0)) < 0.012:
                        g["breath"] = 0.022
                elif g_role in ("hero", "detail") and abs(g.get("breath", 0.0)) < 0.010:
                    g["breath"] = 0.016
            elif g_role in ("floating_badge", "hero", "detail", "card", "emblem"):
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
        "qa_model_used": qa_model_used,
    }


def _serialize_cairo_calls(
    calls: List[Tuple[str, Tuple[float, ...]]],
    text_spec: Optional[Dict[str, Any]] = None,
) -> str:
    """Format PyCairo draw calls (including <text> vector paths) into Python statements."""
    if text_spec:
        txt = repr(str(text_spec.get("text") or ""))
        fam = repr(str(text_spec.get("font_family") or "sans-serif"))
        fsize = max(1.0, float(text_spec.get("font_size") or 16.0))
        slant = "cairo.FONT_SLANT_ITALIC" if text_spec.get("italic") else "cairo.FONT_SLANT_NORMAL"
        weight = "cairo.FONT_WEIGHT_BOLD" if text_spec.get("bold") else "cairo.FONT_WEIGHT_NORMAL"
        anchor = str(text_spec.get("anchor") or "start")
        x = float(text_spec.get("x") or 0.0)
        y = float(text_spec.get("y") or 0.0)
        m = text_spec.get("mat") or list(_AFFINE_IDENTITY)
        lines = [
            "    cr.save()",
            f"    cr.transform(cairo.Matrix({m[0]:.5f}, {m[1]:.5f}, {m[2]:.5f}, {m[3]:.5f}, {m[4]:.3f}, {m[5]:.3f}))",
            f"    cr.select_font_face({fam}, {slant}, {weight})",
            f"    cr.set_font_size({fsize:.3f})",
        ]
        if anchor == "middle":
            lines.append(f"    _te = cr.text_extents({txt})")
            lines.append(f"    cr.move_to({x:.3f} - (_te.width * 0.5 + _te.x_bearing), {y:.3f})")
        elif anchor == "end":
            lines.append(f"    _te = cr.text_extents({txt})")
            lines.append(f"    cr.move_to({x:.3f} - (_te.width + _te.x_bearing), {y:.3f})")
        else:
            lines.append(f"    cr.move_to({x:.3f}, {y:.3f})")
        lines.append(f"    cr.text_path({txt})")
        lines.append("    cr.restore()")
        return "\n".join(lines)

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
    """Emit reusable _trace_elem_k + _draw_elem_k functions supporting clipPath, evenodd, dash, text & shadows."""
    cap_expr_map = {
        "butt": "cairo.LINE_CAP_BUTT",
        "round": "cairo.LINE_CAP_ROUND",
        "square": "cairo.LINE_CAP_SQUARE",
    }
    join_expr_map = {
        "miter": "cairo.LINE_JOIN_MITER",
        "round": "cairo.LINE_JOIN_ROUND",
        "bevel": "cairo.LINE_JOIN_BEVEL",
    }
    element_blocks = []
    for idx, el in enumerate(elements):
        calls_py = _serialize_cairo_calls(el["calls"], text_spec=el.get("text_spec"))
        clip_calls = el.get("clip_calls")
        clip_block_py = ""
        if clip_calls:
            clip_lines = "\n".join(f"    {ln.strip()}" for ln in _serialize_cairo_calls(clip_calls).splitlines())
            clip_block_py = f"    cr.new_sub_path()\n{clip_lines}\n    cr.clip()\n    cr.new_path()\n"

        fc = el.get("fill_color", (1.0, 1.0, 1.0, 1.0))
        sc = el.get("stroke_color", (0.0, 0.0, 0.0, 0.0))
        stroke_src = sc if sc[3] > 0.005 else fc
        sw = max(1.0, el.get("stroke_width", 1.5))
        fill_rule_expr = "cairo.FILL_RULE_EVEN_ODD" if el.get("fill_rule") == "evenodd" else "cairo.FILL_RULE_WINDING"
        cap_expr = cap_expr_map.get(str(el.get("line_cap", "round")), "cairo.LINE_CAP_ROUND")
        join_expr = join_expr_map.get(str(el.get("line_join", "round")), "cairo.LINE_JOIN_ROUND")
        sdash = el.get("stroke_dash") or []
        dash_line = f"            cr.set_dash({repr(list(sdash))})\n" if sdash else ""
        bx = el.get("bbox", [0.0, 0.0, 1.0, 1.0])
        el_len = max(1.0, float(el.get("length", 10.0)))
        pivot = (
            scene_meta[idx]["pivot"]
            if scene_meta
            else el.get("center", [vb_min_x + vb_w * 0.5, vb_min_y + vb_h * 0.5])
        )
        px, py = pivot[0], pivot[1]

        fg = el.get("fill_gradient")
        if fg and fg.get("stops"):
            coords = fg["coords"]
            if fg["kind"] == "linear":
                pat_init = f"            _pat = cairo.LinearGradient({coords[0]:.2f}, {coords[1]:.2f}, {coords[2]:.2f}, {coords[3]:.2f})"
            else:
                pat_init = f"            _pat = cairo.RadialGradient({coords[0]:.2f}, {coords[1]:.2f}, 0.0, {coords[0]:.2f}, {coords[1]:.2f}, {max(1.0, coords[2]):.2f})"
            stops_lines = "\n".join(
                f"            _pat.add_color_stop_rgba({off:.4f}, {sr:.3f}, {sg:.3f}, {sb:.3f}, {sa:.3f} * alpha)"
                for off, sr, sg, sb, sa in fg["stops"]
            )
            fill_src_py = f"{pat_init}\n{stops_lines}\n            cr.set_source(_pat)"
        else:
            fill_src_py = f"            cr.set_source_rgba({fc[0]:.3f}, {fc[1]:.3f}, {fc[2]:.3f}, {fc[3]:.3f} * alpha)"

        trace_prefix = "" if el.get("text_spec") else "    cr.new_sub_path()\n"
        block = f"""
def _trace_elem_{idx}(cr):
{trace_prefix}{calls_py}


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

{clip_block_py}    cr.set_fill_rule({fill_rule_expr})
    if shadow and {fc[3]:.3f} > 0.005:
        cr.save()
        cr.translate(0.0, shadow_dy)
        _trace_elem_{idx}(cr)
        cr.set_source_rgba(0.06, 0.10, 0.22, shadow_alpha * alpha)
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
        cr.set_line_cap({cap_expr})
        cr.set_line_join({join_expr})
        if is_partial:
            cr.set_dash([max(0.5, {el_len:.2f} * stroke_frac), {el_len:.2f} * 4.0 + 32.0])
{dash_line.replace('            ', '        ', 1) if dash_line else ''}        if glow:
            cr.set_source_rgba({stroke_src[0]:.3f}, {stroke_src[1]:.3f}, {stroke_src[2]:.3f}, 0.25 * alpha)
            cr.stroke_preserve()
        else:
            cr.set_source_rgba({stroke_src[0]:.3f}, {stroke_src[1]:.3f}, {stroke_src[2]:.3f}, 0.95 * alpha)
            cr.stroke_preserve()
    if mode in ('fill', 'all') and not glow:
        if {fc[3]:.3f} > 0.005:
{fill_src_py}
            cr.fill_preserve()
        if mode == 'all' and {sc[3]:.3f} > 0.005:
            cr.set_line_width({sw})
            cr.set_line_cap({cap_expr})
            cr.set_line_join({join_expr})
            if is_partial:
                cr.set_dash([max(0.5, {el_len:.2f} * stroke_frac), {el_len:.2f} * 4.0 + 32.0])
{dash_line}            cr.set_source_rgba({sc[0]:.3f}, {sc[1]:.3f}, {sc[2]:.3f}, {sc[3]:.3f} * alpha)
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
    cam_cfg_repr = repr(plan.get("camera_motion") or {"zoom_amp": 0.0, "pan_x": 0.0, "pan_y": 0.0})
    exit_fade_repr = repr(bool(plan.get("exit_fade", True)))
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
_CAM_CFG = {cam_cfg_repr}
_EXIT_FADE = {exit_fade_repr}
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
    if _EXIT_FADE and u >= 0.89:
        p = (u - 0.89) / 0.11
        e = _ease_io(p)
        return max(min_scale, 1.0 - 0.15 * e), max(0.0, 1.0 - e)
    return 1.0, 1.0


def _eval_group_state(u: float, g: dict) -> dict:
    if not g.get("visible", True):
        return {{"sc": 1.0, "al": 0.0, "tx": 0.0, "ty": 0.0, "rot": 0.0, "wave": 0.0}}
    role = g.get("role", "detail")
    delay = float(g.get("enter_delay", 0.0))
    dur = float(g.get("enter_dur", 0.12))
    phase = float(g.get("phase", 0.0))
    grounded = bool(g.get("grounded", False))
    fw, fh = _FIT_VB[2], _FIT_VB[3]

    if role == "backdrop":
        breath = float(g["breath"]) if "breath" in g else 0.025
        tilt = float(g["tilt_rot"]) if "tilt_rot" in g else 0.025
        bob_amp = float(g.get("bob_y", 0.0)) + float(g.get("levitate_y", 0.0))
        sc = 1.0 + breath * math.sin(u * 2.0 * math.pi + phase)
        rot = tilt * math.sin(u * 2.0 * math.pi + phase) + u * 2.0 * math.pi * float(g.get("spin_cycles", 0.0))
        tx = float(g.get("sway_x", 0.0)) * fw * math.sin(u * 2.0 * math.pi + phase)
        ty = bob_amp * fh * math.sin(u * 2.0 * math.pi + phase)
        bg_al = max(0.0, 1.0 - _ease_io((u - 0.89) / 0.11)) if (_EXIT_FADE and u >= 0.89) else 1.0
        return {{"sc": sc, "al": bg_al, "tx": tx, "ty": ty, "rot": rot, "wave": 0.0}}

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

    min_sc = (
        0.80 if (grounded or role in ("container", "header", "hero") or g.get("name", "").startswith(("mascot_", "orbital_")))
        else (0.65 if role == "progress_row" else (0.52 if role == "card" else 0.24))
    )
    enter_from = str(g.get("enter_from", "zoom")).lower()
    if enter_from == "none":
        sc = 1.0
        al = 1.0 if g.get("parent_group") else (max(0.0, 1.0 - _ease_io((u - 0.89) / 0.11)) if (_EXIT_FADE and u >= 0.89) else 1.0)
    else:
        sc, al = _lifecycle(u, delay, dur, min_scale=min_sc)
    tx = 0.0
    bob_amp = float(g.get("bob_y", 0.0))
    if grounded:
        bob_amp = max(-0.002, min(0.002, bob_amp))
    ty = bob_amp * fh * math.sin(u * 2.0 * math.pi + phase)
    if not grounded and abs(float(g.get("levitate_y", 0.0))) > 0.0001:
        ty += float(g.get("levitate_y", 0.0)) * fh * math.sin(u * 2.0 * math.pi + phase)
    if not grounded and abs(float(g.get("sway_x", 0.0))) > 0.0001:
        tx += float(g.get("sway_x", 0.0)) * fw * math.sin(u * 2.0 * math.pi + phase)

    if enter_from in ("left", "right", "top", "bottom") and dur > 0.001:
        slide_p = 1.0
        if u < delay:
            slide_p = 0.0
        elif u < delay + dur:
            slide_p = _ease_out_cubic((u - delay) / dur)
        elif _EXIT_FADE and u >= 0.89:
            slide_p = 1.0 - _ease_io((u - 0.89) / 0.11)
        rem = 1.0 - slide_p
        if abs(rem) > 0.001:
            if enter_from == "left":
                tx -= rem * 0.24 * fw
            elif enter_from == "right":
                tx += rem * 0.24 * fw
            elif enter_from == "top":
                ty -= rem * 0.24 * fh
            elif enter_from == "bottom":
                ty += rem * 0.24 * fh

    rot = 0.0 if grounded else float(g.get("tilt_rot", 0.0)) * math.sin(u * 2.0 * math.pi + phase)
    spin_cycles = float(g.get("spin_cycles", 0.0))
    if not grounded and abs(spin_cycles) > 0.0001:
        rot += u * 2.0 * math.pi * spin_cycles
    breath = float(g.get("breath", 0.022 if role == "emblem" else 0.0)) if "breath" in g else (0.022 if role == "emblem" else 0.0)
    if not grounded and abs(breath) > 0.0001:
        sc *= (1.0 + breath * math.sin(u * 2.0 * math.pi + phase))

    wave = 0.0
    hover_idx = int(g.get("hover_idx", -1))
    lift = float(g["hover_lift"]) if "hover_lift" in g else -0.026
    if role == "card" and hover_idx >= 0 and abs(lift) > 0.0001:
        wave = math.exp(-pow(((u * 1.25 - 0.28 - hover_idx * 0.115) % 1.0) * 3.4, 2.0))
        ty += lift * fh * wave
        sc *= (1.0 + min(0.035, abs(lift) * 1.1) * wave)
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
    hold_until = max(end_u, float(gspec.get("hold_until", end_u)))
    min_f = float(gspec.get("min_frac", 0.15))
    max_f = float(gspec.get("max_frac", 0.96))

    if u < start_u:
        frac = min_f
    elif u < end_u:
        frac = min_f + (max_f - min_f) * _ease_io((u - start_u) / (end_u - start_u))
    elif u <= hold_until:
        frac = max_f
    else:
        reset_p = _clamp01((u - hold_until) / max(0.04, 1.0 - hold_until))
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


def _draw_wave_reveal(cr: cairo.Context, elem_i: int, gspec: dict, u: float, al: float) -> None:
    """Reveal area wave curves smoothly left-to-right with subtle loop hold and breathing."""
    bx1, by1, bx2, by2 = _ELEM_META[elem_i][0:4]
    bw = max(1.0, bx2 - bx1)
    bh = max(1.0, by2 - by1)
    start_u = float(gspec.get("start_u", 0.14))
    end_u = max(start_u + 0.08, float(gspec.get("end_u", 0.54)))
    hold_until = max(end_u, float(gspec.get("hold_until", 0.88)))
    min_f = float(gspec.get("min_frac", 0.05))
    if u < start_u:
        frac = min_f
    elif u < end_u:
        frac = min_f + (1.0 - min_f) * _ease_io((u - start_u) / (end_u - start_u))
    elif u <= hold_until:
        frac = 1.0
    else:
        reset_p = _clamp01((u - hold_until) / max(0.04, 1.0 - hold_until))
        frac = max(min_f, 1.0 - (1.0 - min_f) * reset_p)
    breath_sy = 1.0 + (0.035 * math.sin(u * 4.0 * math.pi) if u >= end_u else 0.0)
    cr.save()
    cr.translate(bx1, by2)
    cr.scale(1.0, breath_sy)
    cr.translate(-bx1, -by2)
    cr.rectangle(bx1 - 2.0, by1 - 6.0, bw * frac + 4.0, bh + 12.0)
    cr.clip()
    _element_drawers[elem_i](cr, mode='all', alpha=al)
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


def _draw_halo_ripple(cr: cairo.Context, pivot: list, elem_i: int, u: float, al: float) -> None:
    """Soft dual-cycle radial pulse ring behind hero cloud/upload emblems."""
    if not (0.14 <= u <= 0.90):
        return
    bx1, by1, bx2, by2 = _ELEM_META[elem_i][0:4]
    base_r = max(8.0, max(bx2 - bx1, by2 - by1) * 0.44)
    mr, mg, mb = _ELEM_META[elem_i][6], _ELEM_META[elem_i][7], _ELEM_META[elem_i][8]
    cyc = (u * 2.0) % 1.0
    rr = base_r * (0.94 + 0.68 * _ease_out_cubic(cyc))
    fade = _clamp01((u - 0.14) * 8.0) * _clamp01((0.90 - u) * 8.0)
    ra = (1.0 - cyc) * 0.18 * al * fade
    if ra <= 0.005:
        return
    cr.save()
    cr.set_source_rgba(mr, mg, mb, ra)
    cr.set_line_width(max(1.5, base_r * 0.045 * (1.0 - cyc * 0.65)))
    cr.arc(pivot[0], pivot[1], rr, 0.0, 2.0 * math.pi)
    cr.stroke()
    cr.restore()


def _draw_shimmer_bar(cr: cairo.Context, elem_i: int, gspec: dict, u: float, al: float) -> None:
    """Animate wide search inputs with a typing placeholder pill, and thin bars with a sleek gloss sheen."""
    _element_drawers[elem_i](cr, mode='all', alpha=al)
    bx1, by1, bx2, by2 = _ELEM_META[elem_i][0:4]
    bw = max(2.0, bx2 - bx1)
    bh = max(2.0, by2 - by1)
    mr, mg, mb = _ELEM_META[elem_i][6], _ELEM_META[elem_i][7], _ELEM_META[elem_i][8]
    freq = float(gspec.get("freq", 2.0))
    gph = float(gspec.get("phase", 0.0))

    cr.save()
    _clip_traces[elem_i](cr)
    cr.clip()
    if bw >= bh * 3.2 and bh >= 16.0:
        lum = 0.299 * mr + 0.587 * mg + 0.114 * mb
        type_p = 0.5 - 0.5 * math.cos(u * 2.0 * freq * math.pi + gph)
        pad_x = max(8.0, bw * 0.045)
        bar_w = max(8.0, bw * (0.16 + 0.34 * type_p))
        bar_h = max(3.5, bh * 0.22)
        bar_y = by1 + (bh - bar_h) * 0.5
        r_rad = min(bar_h * 0.5, bar_w * 0.5)
        if lum >= 0.72:
            cr.set_source_rgba(max(0.0, mr - 0.15), max(0.0, mg - 0.10), max(0.0, mb - 0.03), 0.72 * al)
        else:
            cr.set_source_rgba(1.0, 1.0, 1.0, 0.26 * al)
        cr.new_sub_path()
        cr.arc(bx1 + pad_x + bar_w - r_rad, bar_y + r_rad, r_rad, -0.5 * math.pi, 0.5 * math.pi)
        cr.arc(bx1 + pad_x + r_rad, bar_y + r_rad, r_rad, 0.5 * math.pi, 1.5 * math.pi)
        cr.close_path()
        cr.fill()
    else:
        cyc = (u * freq + gph * 0.13) % 1.0
        sh_x = bx1 - 18.0 + (bw + 36.0) * cyc
        pat = cairo.LinearGradient(sh_x - 14.0, by1, sh_x + 14.0, by1)
        pat.add_color_stop_rgba(0.0, 1.0, 1.0, 1.0, 0.0)
        pat.add_color_stop_rgba(0.5, 1.0, 1.0, 1.0, 0.36 * al)
        pat.add_color_stop_rgba(1.0, 1.0, 1.0, 1.0, 0.0)
        cr.set_source(pat)
        cr.rectangle(bx1, by1, bw, bh)
        cr.fill()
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
    _cam_wave = 0.5 - 0.5 * math.cos(u * 2.0 * math.pi)
    _cam_sc = 1.0 + float(_CAM_CFG.get("zoom_amp", 0.0)) * _cam_wave
    _cam_tx = float(_CAM_CFG.get("pan_x", 0.0)) * W * math.sin(u * 2.0 * math.pi)
    _cam_ty = float(_CAM_CFG.get("pan_y", 0.0)) * H * math.sin(u * 2.0 * math.pi)
    cr.save()
    cr.translate(W * 0.5 + _cam_tx, H * 0.5 + _cam_ty)
    cr.scale(fit_scale * _cam_sc, fit_scale * _cam_sc)
    cr.translate(-(fx + fw * 0.5), -(fy + fh * 0.5))

    groups_by_name = {{g["name"]: g for g in _CHOREO_GROUPS}}
    states = {{g["name"]: _eval_group_state(u, g) for g in _CHOREO_GROUPS}}
    shadow_dy_val = max(2.2, fh * 0.014)

    for g in _CHOREO_GROUPS:
        if not g.get("visible", True):
            continue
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
            if g.get("halo_ripple") and g["elements"]:
                _draw_halo_ripple(cr, g["pivot"], g["elements"][0], u, al)
            gestures = g.get("gestures") or {{}}
            has_shadow = bool(g.get("shadow"))
            wave = st["wave"]
            use_group_iso = (len(g["elements"]) > 1 and 0.005 < al < 0.992)
            base_al = 1.0 if use_group_iso else al
            if use_group_iso:
                cr.push_group()

            for pos_in_grp, elem_i in enumerate(g["elements"]):
                gspec = gestures.get(str(elem_i))
                e_al = base_al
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
                    elif kind == "wave_reveal":
                        _draw_wave_reveal(cr, elem_i, gspec, u, e_al)
                        continue
                    elif kind == "shimmer_bar":
                        _draw_shimmer_bar(cr, elem_i, gspec, u, e_al)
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
                        e_rot = amp * math.sin(u * 2.0 * freq * math.pi + gph) * (0.50 + 0.50 * wave)
                    elif kind == "pulse":
                        e_sc = 1.0 + amp * (0.50 + 0.50 * wave) * math.sin(u * 2.0 * freq * math.pi + gph)
                    elif kind == "rise_loop":
                        cyc = (u * freq) % 1.0
                        e_ty = -max(0.005, abs(amp)) * fh * math.sin(cyc * math.pi)
                    elif kind == "peek_y":
                        e_ty = -max(0.005, abs(amp)) * fh * math.sin(u * 2.0 * freq * math.pi + gph)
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

            if use_group_iso:
                cr.pop_group_to_source()
                cr.paint_with_alpha(al)

        cr.restore()

    # Optional group-to-group data transfer packets along curved arcs
    if _FLOW_LINKS and u >= 0.18 and (not _EXIT_FADE or u <= 0.88):
        link_fade = _clamp01((u - 0.18) * 8.0) * (_clamp01((0.88 - u) * 8.0) if _EXIT_FADE else 1.0)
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
            fl_spd = float(fl.get("speed", 2.0))
            dot_r = max(2.2, fh * 0.011)
            for pk in range(3):
                tp = (u * fl_spd + pk * 0.33) % 1.0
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


def _finalize_choreography_response(
    parse_res: Dict[str, Any],
    plan: Dict[str, Any],
    used_model: str,
    effective_mode: str,
    prompt_seed: str,
    duration: float,
    width: int,
    height: int,
    fps: int,
    qa_report: Optional[Dict[str, Any]] = None,
    include_sprites: bool = False,
) -> Dict[str, Any]:
    """Compile, validate, stamp, inspect, and package a choreographed SVG animation response."""
    final_plan = plan
    code = _compile_choreography_script(parse_res, final_plan, duration, width, height, fps)

    val_err = _validate_script(code)
    if val_err:
        final_plan = _build_default_choreography(parse_res)
        code = _compile_choreography_script(parse_res, final_plan, duration, width, height, fps)
        used_model = "structural-choreographer"

    choreography_summary = final_plan.get("scene_summary")
    choreography_plan = _serialize_plan_for_ui(final_plan, parse_res, duration)
    stage_bundle = _build_stage_bundle(parse_res, final_plan) if include_sprites else None

    safe_mode = re.sub(r"[^a-zA-Z0-9_-]", "_", effective_mode)
    upload_dir = os.path.join(tempfile.gettempdir(), "renderpy_studio_uploads")
    os.makedirs(upload_dir, exist_ok=True)
    uid = hashlib.sha1(f"{time.time_ns()}_{effective_mode}_{prompt_seed}".encode("utf-8")).hexdigest()[:8]
    out_script = os.path.join(upload_dir, f"svg_motion_{safe_mode}_{int(duration)}s_{uid}.py")
    with open(out_script, "w", encoding="utf-8") as fh:
        fh.write(code)

    bridge = RenderPyBridge()
    meta = bridge.inspect_script(out_script)

    model_meta = dict(plan.pop("_model_meta", {}) or {})
    return {
        "success": True,
        "script_path": out_script,
        "code": code,
        "metadata": meta,
        "elements_count": parse_res.get("elements_count"),
        "palette": parse_res.get("palette"),
        "viewBox": parse_res.get("viewBox"),
        "model_used": used_model,
        "requested_model": model_meta.get("requested_model") or used_model,
        "fallback_used": bool(model_meta.get("fallback_used", False)),
        "fallback_reason": model_meta.get("fallback_reason") or "",
        "preset": effective_mode,
        "choreography_summary": choreography_summary,
        "choreography_plan": choreography_plan,
        "stage_bundle": stage_bundle,
        "qa_report": qa_report,
    }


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
    strict_model: Optional[bool] = None,
) -> Dict[str, Any]:
    """Master entry point: Parse SVG, inspect & choreograph (Vision AI + Structural Engine), and validate."""
    parse_res = parse_svg_document(svg_content)
    if not parse_res.get("success"):
        return parse_res

    if parse_res.get("elements_count", 0) == 0:
        return {"success": False, "error": "No drawable vector elements found in SVG."}

    classic_presets = ("outline_draw", "cyber_neon", "float_3d", "elastic_bounce", "ui_stagger")
    normalized_preset = (preset or "").strip() or "auto"
    use_choreographer = (
        normalized_preset in ("auto", "choreograph", "custom_ai")
        or bool(prompt.strip())
        or normalized_preset not in classic_presets
    )

    if use_choreographer:
        default_plan = _build_default_choreography(parse_res)
        key = (api_key or _get_api_key()).strip()
        eff_strict = bool(strict_model if strict_model is not None else is_strict_model_active())
        clean_png: Optional[bytes] = None
        used_model = "structural-choreographer"
        if key:
            try:
                plan, used_model, clean_png = _direct_svg_choreography_with_vision(
                    parse_res=parse_res,
                    default_plan=default_plan,
                    user_prompt=prompt,
                    api_key=key,
                    model=model,
                    strict_model=eff_strict,
                )
            except Exception as exc:
                return {
                    "success": False,
                    "error": _scrub_key_secrets(str(exc)),
                    "requested_model": str(model or ""),
                }
        else:
            if eff_strict and (model or "").strip():
                return {
                    "success": False,
                    "error": f"No Gemini API key configured to run locked model '{model}'.",
                    "requested_model": str(model or ""),
                }
            plan = default_plan

        plan, qa_report = _verify_and_heal_choreography(
            parse_res=parse_res,
            plan=plan,
            default_plan=default_plan,
            clean_png=clean_png,
            duration=duration,
            api_key=key,
            model=model,
            user_prompt=prompt,
        )
        effective_mode = "custom_ai" if prompt.strip() else "auto_choreography"
        return _finalize_choreography_response(
            parse_res=parse_res,
            plan=plan,
            used_model=used_model,
            effective_mode=effective_mode,
            prompt_seed=prompt,
            duration=duration,
            width=width,
            height=height,
            fps=fps,
            qa_report=qa_report,
            include_sprites=True,
        )

    code = generate_svg_animation_code(parse_res, normalized_preset, duration, width, height, fps)
    val_err = _validate_script(code)
    if val_err:
        return {"success": False, "error": f"Generated preset script failed validation: {val_err}"}

    safe_mode = re.sub(r"[^a-zA-Z0-9_-]", "_", normalized_preset)
    upload_dir = os.path.join(tempfile.gettempdir(), "renderpy_studio_uploads")
    os.makedirs(upload_dir, exist_ok=True)
    uid = hashlib.sha1(f"{time.time_ns()}_{normalized_preset}_{prompt}".encode("utf-8")).hexdigest()[:8]
    out_script = os.path.join(upload_dir, f"svg_motion_{safe_mode}_{int(duration)}s_{uid}.py")
    with open(out_script, "w", encoding="utf-8") as fh:
        fh.write(code)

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
        "model_used": "preset-engine",
        "preset": normalized_preset,
        "choreography_summary": None,
        "choreography_plan": None,
        "qa_report": None,
    }


def resolve_internal_choreography_plan(
    parse_res: Dict[str, Any],
    choreography_plan: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Build internal ChoreographyPlan merged with any clamped UI inspector edits."""
    import copy
    plan = copy.deepcopy(_build_default_choreography(parse_res))
    if not isinstance(choreography_plan, dict):
        return plan

    if choreography_plan.get("scene_summary"):
        plan["scene_summary"] = str(choreography_plan["scene_summary"])[:180]
    if choreography_plan.get("scene_kind") in ("ui_mockup", "character_illustration", "infographic_chart", "icon_emblem"):
        plan["scene_kind"] = str(choreography_plan["scene_kind"])
    plan["exit_fade"] = _strict_bool(choreography_plan.get("exit_fade", True), True)

    bg_patch = choreography_plan.get("background")
    if isinstance(bg_patch, dict):
        if bg_patch.get("top_hex") or bg_patch.get("top_rgb"):
            plan["background"]["top_rgb"] = list(_hex_to_rgb01(bg_patch.get("top_hex") or bg_patch.get("top_rgb"), tuple(plan["background"]["top_rgb"])))
        if bg_patch.get("bottom_hex") or bg_patch.get("bottom_rgb"):
            plan["background"]["bottom_rgb"] = list(_hex_to_rgb01(bg_patch.get("bottom_hex") or bg_patch.get("bottom_rgb"), tuple(plan["background"]["bottom_rgb"])))

    cam_patch = choreography_plan.get("camera_motion")
    if isinstance(cam_patch, dict):
        plan["camera_motion"] = {
            "zoom_amp": round(_fclamp(cam_patch.get("zoom_amp", 0.0), 0.0, 0.12, 0.0), 4),
            "pan_x": round(_fclamp(cam_patch.get("pan_x", 0.0), -0.06, 0.06, 0.0), 4),
            "pan_y": round(_fclamp(cam_patch.get("pan_y", 0.0), -0.06, 0.06, 0.0), 4),
        }

    name_to_grp = {g["name"]: g for g in plan["groups"]}
    raw_groups = choreography_plan.get("groups")
    if isinstance(raw_groups, list):
        for pg in raw_groups:
            if not isinstance(pg, dict):
                continue
            grp = name_to_grp.get(str(pg.get("name") or ""))
            if not grp:
                continue

            if "visible" in pg:
                grp["visible"] = bool(pg["visible"])
            if "grounded" in pg and grp.get("role") not in ("chassis", "shadow_base"):
                grp["grounded"] = bool(pg["grounded"])
            if "shadow" in pg:
                grp["shadow"] = bool(pg["shadow"]) and not grp.get("grounded", False)
            if "halo_ripple" in pg and grp.get("role") in ("emblem", "hero", "floating_badge"):
                grp["halo_ripple"] = bool(pg["halo_ripple"])

            ent_delay = round(_fclamp(pg.get("enter_delay", grp.get("enter_delay", 0.0)), 0.0, 0.72, float(grp.get("enter_delay", 0.0))), 3)
            ent_dur = round(_fclamp(pg.get("enter_dur", grp.get("enter_dur", 0.12)), 0.05, 0.40, float(grp.get("enter_dur", 0.12))), 3)
            if ent_delay + ent_dur > 0.86:
                ent_dur = max(0.05, round(0.86 - ent_delay, 3))
            if ent_delay + ent_dur > 0.86:
                ent_delay = max(0.0, round(0.86 - ent_dur, 3))
            grp["enter_delay"] = ent_delay
            grp["enter_dur"] = ent_dur

            ef = str(pg.get("enter_from", grp.get("enter_from", "zoom"))).strip().lower()
            if ef in ("none", "zoom", "left", "right", "top", "bottom"):
                grp["enter_from"] = ef

            grp["hover_lift"] = round(_fclamp(pg.get("hover_lift", grp.get("hover_lift", 0.0)), -0.06, 0.06, float(grp.get("hover_lift", 0.0))), 4)
            grp["bob_y"] = round(_fclamp(pg.get("bob_y", grp.get("bob_y", 0.0)), -0.05, 0.05, float(grp.get("bob_y", 0.0))), 4)
            grp["levitate_y"] = round(_fclamp(pg.get("levitate_y", grp.get("levitate_y", 0.0)), -0.06, 0.06, float(grp.get("levitate_y", 0.0))), 4)
            grp["tilt_rot"] = round(_fclamp(pg.get("tilt_rot", grp.get("tilt_rot", 0.0)), -0.25, 0.25, float(grp.get("tilt_rot", 0.0))), 4)
            grp["sway_x"] = round(_fclamp(pg.get("sway_x", grp.get("sway_x", 0.0)), -0.08, 0.08, float(grp.get("sway_x", 0.0))), 4)
            grp["breath"] = round(_fclamp(pg.get("breath", grp.get("breath", 0.0)), 0.0, 0.10, float(grp.get("breath", 0.0))), 4)
            grp["phase"] = round(_fclamp(pg.get("phase", grp.get("phase", 0.0)), -6.28, 6.28, float(grp.get("phase", 0.0))), 3)

            sc_val = _fclamp(pg.get("spin_cycles", grp.get("spin_cycles", 0.0)), -3.0, 3.0, float(grp.get("spin_cycles", 0.0)))
            grp["spin_cycles"] = float(round(sc_val)) if abs(sc_val) >= 0.4 else 0.0

            pg_gests = pg.get("gestures")
            existing_gests = grp.get("gestures") or {}
            if isinstance(pg_gests, dict):
                updated_gests: Dict[str, Dict[str, Any]] = {}
                for k_str, gs in existing_gests.items():
                    if k_str not in pg_gests or not isinstance(pg_gests[k_str], dict):
                        continue
                    edited_gs = pg_gests[k_str]
                    merged = dict(gs)
                    kind = str(edited_gs.get("kind", merged.get("kind", "wiggle"))).strip().lower()
                    if kind in ("none", "wiggle", "pulse", "twinkle", "rise_loop", "clipped_rise", "peek_y", "clip_fill", "wave_reveal", "shimmer_bar", "stroke_draw", "burst_ring", "spin", "pop_dot"):
                        merged["kind"] = kind
                    merged["freq"] = round(_fclamp(edited_gs.get("freq", merged.get("freq", 1.5)), 0.3, 4.0, float(merged.get("freq", 1.5))), 3)
                    merged["amp"] = round(_fclamp(edited_gs.get("amp", merged.get("amp", 0.04)), 0.0, 0.16, float(merged.get("amp", 0.04))), 4)
                    if "start_u" in edited_gs:
                        merged["start_u"] = round(_fclamp(edited_gs.get("start_u"), 0.04, 0.65, float(merged.get("start_u", 0.14))), 3)
                    if "end_u" in edited_gs:
                        merged["end_u"] = round(_fclamp(edited_gs.get("end_u"), 0.35, 0.88, float(merged.get("end_u", 0.84))), 3)
                    updated_gests[k_str] = merged
                grp["gestures"] = updated_gests

    if choreography_plan.get("card_wave_order"):
        _apply_card_wave_order(plan, choreography_plan.get("card_wave_order"))

    if "flow_links" in choreography_plan:
        raw_links = choreography_plan.get("flow_links")
        plan["flow_links"] = []
        if isinstance(raw_links, list):
            for fl in raw_links[:6]:
                if not isinstance(fl, dict):
                    continue
                src = str(fl.get("from") or "")
                dst = str(fl.get("to") or "")
                if src in name_to_grp and dst in name_to_grp and src != dst:
                    dst_role = name_to_grp[dst].get("role")
                    if dst_role in ("floating_badge", "emblem", "control_row", "card"):
                        c_rgb = list(_hex_to_rgb01(fl.get("color_hex") or fl.get("rgb"), (0.20, 0.52, 0.95)))
                        plan["flow_links"].append({
                            "from": src,
                            "to": dst,
                            "rgb": c_rgb,
                            "speed": round(_fclamp(fl.get("speed", 2.0), 0.3, 4.0, 2.0), 2),
                        })

    return plan


def recompile_svg_animation(
    svg_content: str,
    choreography_plan: Dict[str, Any],
    duration: float = 5.0,
    width: int = 1920,
    height: int = 1080,
    fps: int = 30,
) -> Dict[str, Any]:
    """Recompile a PyCairo script from edited Layer/Animation Inspector parameters without calling an LLM."""
    if not isinstance(choreography_plan, dict):
        return {"success": False, "error": "choreography_plan must be an object."}

    parse_res = parse_svg_document(svg_content)
    if not parse_res.get("success"):
        return parse_res
    if parse_res.get("elements_count", 0) == 0:
        return {"success": False, "error": "No drawable vector elements found in SVG."}

    plan = resolve_internal_choreography_plan(parse_res, choreography_plan)

    return _finalize_choreography_response(
        parse_res=parse_res,
        plan=plan,
        used_model="inspector-edit",
        effective_mode="custom_ai",
        prompt_seed=f"inspector_{len(plan['groups'])}",
        duration=duration,
        width=width,
        height=height,
        fps=fps,
        qa_report=None,
    )


def _strict_bool(val: Any, default: bool) -> bool:
    if isinstance(val, bool):
        return val
    if isinstance(val, str):
        low = val.strip().lower()
        if low in ("true", "1", "yes", "on"):
            return True
        if low in ("false", "0", "no", "off"):
            return False
    if isinstance(val, (int, float)):
        return bool(val)
    return default


def _normalize_hex_str(val: Any, fallback: str) -> str:
    if isinstance(val, str):
        clean = val.strip()
        if re.match(r"^#[0-9a-fA-F]{6}$", clean):
            return clean.lower()
        if re.match(r"^#[0-9a-fA-F]{3}$", clean):
            return ("#" + "".join(c * 2 for c in clean[1:])).lower()
    return fallback


def validate_and_clamp_ui_choreo_patch(
    current_plan: Dict[str, Any],
    patch: Dict[str, Any],
) -> Dict[str, Any]:
    """
    Deep-merge a partial UI ChoreographyPlan patch (e.g. from AI Agent Copilot)
    into the current UI plan with strict bounds clamping, color validation,
    and preservation of omitted sibling keys.
    """
    import copy

    merged = copy.deepcopy(current_plan if isinstance(current_plan, dict) else {})
    if not isinstance(patch, dict):
        return merged

    if isinstance(patch.get("scene_summary"), str) and patch["scene_summary"].strip():
        merged["scene_summary"] = patch["scene_summary"].strip()[:180]

    if "exit_fade" in patch:
        merged["exit_fade"] = _strict_bool(patch["exit_fade"], bool(merged.get("exit_fade", True)))

    # Deep-merge background hexes with safe fallback
    cur_bg = merged.get("background") if isinstance(merged.get("background"), dict) else {}
    top_hex = _normalize_hex_str(cur_bg.get("top_hex"), "#e8f0fe")
    bot_hex = _normalize_hex_str(cur_bg.get("bottom_hex"), "#d2e3fc")
    bg_patch = patch.get("background")
    if isinstance(bg_patch, dict):
        if "top_hex" in bg_patch:
            top_hex = _normalize_hex_str(bg_patch["top_hex"], top_hex)
        if "bottom_hex" in bg_patch:
            bot_hex = _normalize_hex_str(bg_patch["bottom_hex"], bot_hex)
    merged["background"] = {"top_hex": top_hex, "bottom_hex": bot_hex}

    # Deep-merge camera_motion so pan_x/pan_y aren't wiped when zooming
    cur_cam = merged.get("camera_motion") if isinstance(merged.get("camera_motion"), dict) else {}
    cam_patch = patch.get("camera_motion") if isinstance(patch.get("camera_motion"), dict) else {}
    merged["camera_motion"] = {
        "zoom_amp": round(_fclamp(cam_patch.get("zoom_amp", cur_cam.get("zoom_amp", 0.0)), 0.0, 0.12, float(cur_cam.get("zoom_amp", 0.0))), 4),
        "pan_x": round(_fclamp(cam_patch.get("pan_x", cur_cam.get("pan_x", 0.0)), -0.06, 0.06, float(cur_cam.get("pan_x", 0.0))), 4),
        "pan_y": round(_fclamp(cam_patch.get("pan_y", cur_cam.get("pan_y", 0.0)), -0.06, 0.06, float(cur_cam.get("pan_y", 0.0))), 4),
    }

    groups = merged.get("groups") if isinstance(merged.get("groups"), list) else []
    by_name = {g.get("name"): g for g in groups if isinstance(g, dict) and g.get("name")}

    raw_group_patches = patch.get("groups")
    if isinstance(raw_group_patches, list):
        for pg in raw_group_patches:
            if not isinstance(pg, dict):
                continue
            grp = by_name.get(str(pg.get("name") or ""))
            if not grp:
                continue
            role = grp.get("role", "")

            if "visible" in pg:
                grp["visible"] = _strict_bool(pg["visible"], bool(grp.get("visible", True)))
            if "grounded" in pg and role not in ("chassis", "shadow_base"):
                grp["grounded"] = _strict_bool(pg["grounded"], bool(grp.get("grounded", False)))
            if "shadow" in pg:
                grp["shadow"] = _strict_bool(pg["shadow"], bool(grp.get("shadow", False))) and not grp.get("grounded", False)
            if "halo_ripple" in pg and role in ("emblem", "hero", "floating_badge"):
                grp["halo_ripple"] = _strict_bool(pg["halo_ripple"], bool(grp.get("halo_ripple", False)))

            ent_delay = round(_fclamp(pg.get("enter_delay", grp.get("enter_delay", 0.0)), 0.0, 0.72, float(grp.get("enter_delay", 0.0))), 3)
            ent_dur = round(_fclamp(pg.get("enter_dur", grp.get("enter_dur", 0.12)), 0.05, 0.40, float(grp.get("enter_dur", 0.12))), 3)
            if ent_delay + ent_dur > 0.86:
                ent_dur = max(0.05, round(0.86 - ent_delay, 3))
            if ent_delay + ent_dur > 0.86:
                ent_delay = max(0.0, round(0.86 - ent_dur, 3))
            grp["enter_delay"] = ent_delay
            grp["enter_dur"] = ent_dur

            if "enter_from" in pg:
                ef = str(pg.get("enter_from", "")).strip().lower()
                if ef in ("none", "zoom", "left", "right", "top", "bottom"):
                    grp["enter_from"] = ef

            if grp.get("grounded", False):
                grp["shadow"] = False
                grp["levitate_y"] = 0.0
                grp["sway_x"] = 0.0
                grp["tilt_rot"] = 0.0
                grp["spin_cycles"] = 0.0
                grp["breath"] = 0.0
                grp["bob_y"] = round(_fclamp(pg.get("bob_y", grp.get("bob_y", 0.0)), -0.002, 0.002, 0.0), 4)
            else:
                grp["bob_y"] = round(_fclamp(pg.get("bob_y", grp.get("bob_y", 0.0)), -0.05, 0.05, float(grp.get("bob_y", 0.0))), 4)
                grp["levitate_y"] = round(_fclamp(pg.get("levitate_y", grp.get("levitate_y", 0.0)), -0.06, 0.06, float(grp.get("levitate_y", 0.0))), 4)
                grp["tilt_rot"] = round(_fclamp(pg.get("tilt_rot", grp.get("tilt_rot", 0.0)), -0.25, 0.25, float(grp.get("tilt_rot", 0.0))), 4)
                grp["sway_x"] = round(_fclamp(pg.get("sway_x", grp.get("sway_x", 0.0)), -0.08, 0.08, float(grp.get("sway_x", 0.0))), 4)
                grp["breath"] = round(_fclamp(pg.get("breath", grp.get("breath", 0.0)), 0.0, 0.10, float(grp.get("breath", 0.0))), 4)
                sc_val = _fclamp(pg.get("spin_cycles", grp.get("spin_cycles", 0.0)), -3.0, 3.0, float(grp.get("spin_cycles", 0.0)))
                grp["spin_cycles"] = float(round(sc_val)) if abs(sc_val) >= 0.4 else 0.0

            grp["hover_lift"] = round(_fclamp(pg.get("hover_lift", grp.get("hover_lift", 0.0)), -0.06, 0.06, float(grp.get("hover_lift", 0.0))), 4)
            grp["phase"] = round(_fclamp(pg.get("phase", grp.get("phase", 0.0)), -6.28, 6.28, float(grp.get("phase", 0.0))), 3)

            # Deep-merge gestures WITHOUT dropping omitted existing sibling keys
            pg_gests = pg.get("gestures")
            existing_gests = grp.get("gestures")
            if isinstance(pg_gests, dict) and isinstance(existing_gests, dict):
                allowed_kinds = (
                    "none", "wiggle", "pulse", "twinkle", "rise_loop", "clipped_rise",
                    "peek_y", "clip_fill", "wave_reveal", "shimmer_bar", "stroke_draw",
                    "burst_ring", "spin", "pop_dot",
                )
                for k_str, existing_gs in existing_gests.items():
                    edited_gs = pg_gests.get(k_str)
                    if not isinstance(edited_gs, dict) or not isinstance(existing_gs, dict):
                        continue
                    kind = str(edited_gs.get("kind", existing_gs.get("kind", "wiggle"))).strip().lower()
                    if kind in allowed_kinds:
                        existing_gs["kind"] = kind
                    existing_gs["freq"] = round(_fclamp(edited_gs.get("freq", existing_gs.get("freq", 1.5)), 0.3, 4.0, float(existing_gs.get("freq", 1.5))), 3)
                    existing_gs["amp"] = round(_fclamp(edited_gs.get("amp", existing_gs.get("amp", 0.04)), 0.0, 0.16, float(existing_gs.get("amp", 0.04))), 4)
                    if "start_u" in edited_gs:
                        existing_gs["start_u"] = round(_fclamp(edited_gs.get("start_u"), 0.04, 0.65, float(existing_gs.get("start_u", 0.14))), 3)
                    if "end_u" in edited_gs:
                        existing_gs["end_u"] = round(_fclamp(edited_gs.get("end_u"), 0.35, 0.88, float(existing_gs.get("end_u", 0.84))), 3)

    if "card_wave_order" in patch:
        order = str(patch.get("card_wave_order") or "").strip().lower()
        if order in ("off", "left_to_right", "right_to_left", "center_out", "simultaneous"):
            merged["card_wave_order"] = order
            card_groups = [g for g in groups if g.get("role") == "card"]
            if order == "off":
                for cg in card_groups:
                    cg["hover_lift"] = 0.0
            else:
                for cg in card_groups:
                    if abs(float(cg.get("hover_lift", 0.0))) < 1e-6:
                        cg["hover_lift"] = -0.024
                if order == "simultaneous":
                    for cg in card_groups:
                        cg["hover_idx"] = 0

    if "flow_links" in patch and isinstance(patch["flow_links"], list):
        clean_links: List[Dict[str, Any]] = []
        for fl in patch["flow_links"][:6]:
            if not isinstance(fl, dict):
                continue
            src = str(fl.get("from") or "")
            dst = str(fl.get("to") or "")
            if src in by_name and dst in by_name and src != dst:
                dst_role = by_name[dst].get("role")
                if dst_role in ("floating_badge", "emblem", "control_row", "card"):
                    clean_links.append({
                        "from": src,
                        "to": dst,
                        "color_hex": _normalize_hex_str(fl.get("color_hex"), "#38bdf8"),
                        "speed": round(_fclamp(fl.get("speed", 2.0), 0.3, 4.0, 2.0), 2),
                    })
        merged["flow_links"] = clean_links

    return merged
