"""
desktop/ae_exporter.py
======================
Generates self-contained, sandbox-safe Adobe After Effects ExtendScript (.jsx)
builds directly from an SVG document and RenderPy ChoreographyPlan.

When executed inside Adobe After Effects (File -> Scripts -> Run Script File),
the generated script constructs a native composition containing:
  - Comp dimensions, FPS, duration, and 2-stop Gradient Ramp background
  - Optional 2D Camera Control Null matching camera_motion zoom/pan expressions
  - Native editable AE Shape Layers (cubic Bezier paths, fills, strokes, round caps)
  - Exact SVG pivot Anchor Points & parent-child hierarchy linking
  - Native Easy-Ease keyframes for entrance / exit + Trim Paths for stroke_draw
  - ES3-compatible AE expressions (`value + ...`) for idle wave/float/breath/spin
"""
from __future__ import annotations

import glob
import json
import math
import os
import re
import shutil
import subprocess
import tempfile
import threading
from typing import Any, Dict, List, Optional, Tuple

from desktop.svg_animator import (
    _human_layer_label,
    parse_svg_document,
    resolve_internal_choreography_plan,
)


def _clamp(val: Any, lo: float, hi: float, fallback: float) -> float:
    try:
        v = float(val)
        if not math.isfinite(v):
            return fallback
        return max(lo, min(hi, v))
    except Exception:
        return fallback


def _arc_to_cubic_segments(
    cx: float,
    cy: float,
    r: float,
    a1: float,
    a2: float,
) -> List[Tuple[Tuple[float, float], Tuple[float, float], Tuple[float, float], Tuple[float, float]]]:
    """Approximate circular arc(cx, cy, r, a1, a2) as cubic Bezier tuples (p0, cp1, cp2, p1)."""
    sweep = a2 - a1
    if abs(sweep) < 1e-6 or r <= 0:
        return []
    n_segs = max(1, int(math.ceil(abs(sweep) / (math.pi / 2.0))))
    delta = sweep / n_segs
    k = (4.0 / 3.0) * math.tan(delta / 4.0) * r
    out = []
    th = a1
    for _ in range(n_segs):
        th2 = th + delta
        c1, s1 = math.cos(th), math.sin(th)
        c2, s2 = math.cos(th2), math.sin(th2)
        p0 = (cx + r * c1, cy + r * s1)
        p1 = (cx + r * c2, cy + r * s2)
        cp1 = (p0[0] - k * s1, p0[1] + k * c1)
        cp2 = (p1[0] + k * s2, p1[1] - k * c2)
        out.append((p0, cp1, cp2, p1))
        th = th2
    return out


def _calls_to_ae_subpaths(
    calls: List[Tuple[str, Tuple[float, ...]]],
    pivot_x: float,
    pivot_y: float,
    fit_scale: float,
) -> List[Dict[str, Any]]:
    """Convert normalized PyCairo vector calls into AE Shape subpaths local to (pivot_x, pivot_y)."""
    subpaths: List[Dict[str, Any]] = []
    verts: List[Tuple[float, float]] = []
    ins: List[Tuple[float, float]] = []
    outs: List[Tuple[float, float]] = []
    closed = False
    cur_x, cur_y = 0.0, 0.0

    def _flush() -> None:
        nonlocal verts, ins, outs, closed
        if len(verts) >= 2:
            if closed and len(verts) >= 3:
                if math.hypot(verts[-1][0] - verts[0][0], verts[-1][1] - verts[0][1]) <= 0.12:
                    verts.pop()
                    last_in = ins.pop()
                    outs.pop()
                    ins[0] = last_in
            subpaths.append({
                "v": [[round((vx - pivot_x) * fit_scale, 3), round((vy - pivot_y) * fit_scale, 3)] for vx, vy in verts],
                "i": [[round(ix * fit_scale, 3), round(iy * fit_scale, 3)] for ix, iy in ins],
                "o": [[round(ox * fit_scale, 3), round(oy * fit_scale, 3)] for ox, oy in outs],
                "c": bool(closed),
            })
        verts = []
        ins = []
        outs = []
        closed = False

    def _start_at(x: float, y: float) -> None:
        nonlocal verts, ins, outs, closed, cur_x, cur_y
        _flush()
        verts = [(x, y)]
        ins = [(0.0, 0.0)]
        outs = [(0.0, 0.0)]
        closed = False
        cur_x, cur_y = x, y

    for cmd, args in calls:
        if cmd == "move_to":
            _start_at(float(args[0]), float(args[1]))
        elif cmd == "line_to":
            x, y = float(args[0]), float(args[1])
            if not verts:
                _start_at(x, y)
                continue
            if math.hypot(x - cur_x, y - cur_y) > 1e-4:
                verts.append((x, y))
                ins.append((0.0, 0.0))
                outs.append((0.0, 0.0))
                cur_x, cur_y = x, y
        elif cmd == "curve_to":
            x1, y1, x2, y2, x3, y3 = [float(a) for a in args[:6]]
            if not verts:
                _start_at(x1, y1)
            outs[-1] = (x1 - cur_x, y1 - cur_y)
            verts.append((x3, y3))
            ins.append((x2 - x3, y2 - y3))
            outs.append((0.0, 0.0))
            cur_x, cur_y = x3, y3
        elif cmd == "arc":
            cx, cy, r, a1, a2 = [float(a) for a in args[:5]]
            segs = _arc_to_cubic_segments(cx, cy, r, a1, a2)
            for p0, cp1, cp2, p1 in segs:
                if not verts:
                    _start_at(p0[0], p0[1])
                elif math.hypot(p0[0] - cur_x, p0[1] - cur_y) > 0.15:
                    verts.append(p0)
                    ins.append((0.0, 0.0))
                    outs.append((0.0, 0.0))
                    cur_x, cur_y = p0
                outs[-1] = (cp1[0] - cur_x, cp1[1] - cur_y)
                verts.append(p1)
                ins.append((cp2[0] - p1[0], cp2[1] - p1[1]))
                outs.append((0.0, 0.0))
                cur_x, cur_y = p1
        elif cmd == "rectangle":
            x, y, rw, rh = [float(a) for a in args[:4]]
            _start_at(x, y)
            for px, py in ((x + rw, y), (x + rw, y + rh), (x, y + rh)):
                verts.append((px, py))
                ins.append((0.0, 0.0))
                outs.append((0.0, 0.0))
            cur_x, cur_y = x, y + rh
            closed = True
        elif cmd == "close_path":
            closed = True

    _flush()
    return subpaths


def _rgba_to_ae(col: Any, default: Tuple[float, float, float, float] = (1.0, 1.0, 1.0, 1.0)) -> Tuple[List[float], float]:
    """Return ([r, g, b], alpha_pct_0_100) clamped cleanly to [0, 1]."""
    if not isinstance(col, (list, tuple)) or len(col) < 3:
        col = default
    r = _clamp(col[0], 0.0, 1.0, default[0])
    g = _clamp(col[1], 0.0, 1.0, default[1])
    b = _clamp(col[2], 0.0, 1.0, default[2])
    a = _clamp(col[3] if len(col) >= 4 else 1.0, 0.0, 1.0, default[3])
    return [round(r, 4), round(g, 4), round(b, 4)], round(a * 100.0, 2)


def _ae_min_scale_for_group(g: Dict[str, Any]) -> float:
    role = str(g.get("role") or "detail")
    gname = str(g.get("name") or "")
    grounded = bool(g.get("grounded", False))
    if (
        grounded
        or role in ("container", "header", "hero")
        or gname.startswith("mascot_")
        or gname.startswith("orbital_")
    ):
        return 0.80
    if role == "progress_row":
        return 0.65
    if role == "card":
        return 0.52
    return 0.24


def _build_element_gesture_anim(
    gs: Optional[Dict[str, Any]],
    g_delay: float,
    fh: float,
    fit_scale: float,
    dur: float,
) -> Optional[Dict[str, Any]]:
    """Convert per-element gesture (wiggle, pulse, pop_dot, rise_loop, etc.) to AE Vector Transform keys/expressions."""
    if not isinstance(gs, dict):
        return None
    kind = str(gs.get("kind") or "").lower()
    if not kind or kind in ("none", "stroke_draw"):
        return None

    amp = _clamp(gs.get("amp", 0.06), -0.5, 0.5, 0.06)
    freq = _clamp(gs.get("freq", 2.0), 0.1, 8.0, 2.0)
    gph = _clamp(gs.get("phase", 0.0), -6.28, 6.28, 0.0)
    two_pi = "6.2831853"
    u_expr = "(time / Math.max(0.1, thisComp.duration))"
    out: Dict[str, Any] = {}

    if kind == "wiggle":
        deg = amp * 0.72 * (180.0 / math.pi)
        out["rot_expr"] = f"value + ({deg:.3f} * Math.sin({u_expr} * {2.0 * freq:.4f} * Math.PI + {gph:.4f}));"
    elif kind == "pulse":
        out["scale_expr"] = (
            f"(function(){{ var s = 1 + {amp * 0.72:.4f} * Math.sin({u_expr} * {2.0 * freq:.4f} * Math.PI + {gph:.4f}); "
            f"return [value[0] * s, value[1] * s]; }})();"
        )
    elif kind == "spin":
        sign = 1.0 if amp >= 0 else -1.0
        out["rot_expr"] = f"value + ({u_expr} * {360.0 * sign:.3f});"
    elif kind == "twinkle":
        a = abs(amp)
        out["opacity_expr"] = (
            f"Math.min(100, value * Math.max(0.35, {1.0 - a:.4f} + {a:.4f} * Math.sin({u_expr} * {2.0 * freq:.4f} * Math.PI + {gph:.4f})));"
        )
    elif kind == "shimmer_bar":
        out["opacity_expr"] = (
            f"Math.min(100, value * Math.max(0.72, 0.88 + 0.12 * Math.sin({u_expr} * {2.0 * freq:.4f} * Math.PI + {gph:.4f})));"
        )
    elif kind in ("rise_loop", "clipped_rise"):
        # Keep clipped_rise subtle so arrow oscillates inside cloud silhouette cleanly without overflow
        dist_frac = min(0.018, abs(amp)) if kind == "clipped_rise" else max(0.02, abs(amp))
        dist_px = dist_frac * fh * fit_scale
        out["pos_expr"] = (
            f"(function(){{ var cyc = (({u_expr} * {freq:.4f}) % 1 + 1) % 1; "
            f"return [value[0], value[1] - ({dist_px:.3f} * Math.sin(cyc * Math.PI))]; }})();"
        )
    elif kind == "peek_y":
        dist_px = max(0.015, abs(amp)) * fh * fit_scale
        out["pos_expr"] = f"[value[0], value[1] - ({dist_px:.3f} * Math.sin({u_expr} * {two_pi} * {freq:.4f} + {gph:.4f}))];"
    elif kind == "pop_dot":
        # Note: svg_animator passes gesture delay as absolute normalized time u (not relative to group)
        dot_delay = _clamp(gs.get("delay", g_delay + 0.03), 0.0, 0.85, 0.03)
        dt_in = round(dot_delay * dur, 4)
        dt_mid = round(min(dur * 0.90, (dot_delay + 0.055) * dur), 4)
        dt_ready = round(min(dur * 0.92, (dot_delay + 0.09) * dur), 4)
        if dt_ready <= dt_in:
            dt_ready = round(dt_in + 0.05, 4)
        if dt_mid <= dt_in:
            dt_mid = round((dt_in + dt_ready) * 0.5, 4)
        out["scale_keys"] = (
            ([[0.0, 5.0]] if dt_in > 0 else [])
            + [[dt_in, 5.0], [dt_mid, 108.0], [dt_ready, 100.0]]
        )
        t_af = round(dt_in + (dt_ready - dt_in) * 0.24, 4)
        out["opacity_keys"] = (
            ([[0.0, 0.0]] if dt_in > 0 else [])
            + [[dt_in, 0.0], [t_af, 100.0]]
        )
    return out or None


def _build_ae_transform_spec(
    g: Dict[str, Any],
    fw: float,
    fh: float,
    fit_scale: float,
    dur: float,
    exit_fade: bool,
) -> Dict[str, Any]:
    """Compute native AE keyframes and ES3 loop expressions for a group layer."""
    role = str(g.get("role") or "detail")
    visible = bool(g.get("visible", True))
    grounded = bool(g.get("grounded", False))
    delay = _clamp(g.get("enter_delay", 0.0), 0.0, 0.85, 0.0)
    enter_dur = _clamp(g.get("enter_dur", 0.12), 0.05, 0.60, 0.12)
    enter_from = str(g.get("enter_from") or "zoom").lower()
    phase = _clamp(g.get("phase", 0.0), -6.28, 6.28, 0.0)
    is_attached_locked = bool(g.get("parent_group")) and (role == "chassis" or (role == "header" and delay <= 0.001))

    t_in = round(delay * dur, 4)
    t_ready = round(min(dur * 0.88, (delay + enter_dur) * dur), 4)
    if t_ready <= t_in:
        t_ready = round(min(dur, t_in + 0.05), 4)
    t_out_start = round(0.89 * dur, 4)
    t_end = round(dur, 4)

    opacity_keys: List[List[float]] = []
    scale_keys: List[List[float]] = []
    pos_offset_keys: List[List[float]] = []

    if not visible:
        opacity_keys = [[0.0, 0.0]]
    elif role in ("backdrop", "particles") or is_attached_locked:
        opacity_keys = [[0.0, 100.0]]
    elif enter_from == "none":
        opacity_keys = [[0.0, 100.0]]
        if exit_fade:
            opacity_keys.extend([[t_out_start, 100.0], [t_end, 0.0]])
    else:
        min_sc = _ae_min_scale_for_group(g) * 100.0
        # Match svg_animator._lifecycle opacity ramp: full 100% at p = 1 / 4.5 (~22% of enter_dur)
        t_alpha_full = round(min(t_ready, t_in + (t_ready - t_in) * 0.24), 4)
        if t_alpha_full <= t_in:
            t_alpha_full = t_ready
        # Match _ease_out_back gentle overshoot peak around ~62% of entrance
        t_sc_peak = round(t_in + (t_ready - t_in) * 0.62, 4)
        peak_sc = round(min(106.0, 100.0 + max(3.0, (100.0 - min_sc) * 0.08)), 2)

        if t_in > 0.0:
            opacity_keys.append([0.0, 0.0])
            scale_keys.append([0.0, min_sc])
        opacity_keys.extend([[t_in, 0.0], [t_alpha_full, 100.0]])
        scale_keys.extend([[t_in, min_sc], [t_sc_peak, peak_sc], [t_ready, 100.0]])

        if enter_from in ("left", "right", "top", "bottom"):
            dx_px = 0.0
            dy_px = 0.0
            if enter_from == "left":
                dx_px = -0.24 * fw * fit_scale
            elif enter_from == "right":
                dx_px = 0.24 * fw * fit_scale
            elif enter_from == "top":
                dy_px = -0.24 * fh * fit_scale
            elif enter_from == "bottom":
                dy_px = 0.24 * fh * fit_scale
            # Midpoint at 40% entrance gives ease-out-cubic fast initial glide (78.4% settled)
            t_slide_mid = round(t_in + (t_ready - t_in) * 0.40, 4)
            if t_in > 0.0:
                pos_offset_keys.append([0.0, dx_px, dy_px])
            pos_offset_keys.append([t_in, dx_px, dy_px])
            pos_offset_keys.append([t_slide_mid, round(dx_px * 0.216, 3), round(dy_px * 0.216, 3)])
            pos_offset_keys.append([t_ready, 0.0, 0.0])

        if exit_fade:
            opacity_keys.extend([[t_out_start, 100.0], [t_end, 0.0]])
            scale_keys.extend([[t_out_start, 100.0], [t_end, round(max(min_sc, 85.0), 2)]])

    # Build ES3-compatible AE expressions (`value + ...`) so user edits & keyframes stay live
    pos_expr = ""
    scale_expr = ""
    rot_expr = ""

    two_pi = "6.2831853"
    u_expr = "(time / Math.max(0.1, thisComp.duration))"

    bob_y = _clamp(g.get("bob_y", 0.0), -0.05, 0.05, 0.0)
    if grounded:
        bob_y = _clamp(bob_y, -0.002, 0.002, 0.0)
    lev_y = 0.0 if grounded else _clamp(g.get("levitate_y", 0.0), -0.06, 0.06, 0.0)
    total_y_px = (bob_y + lev_y) * fh * fit_scale
    sway_x_px = 0.0 if grounded else _clamp(g.get("sway_x", 0.0), -0.08, 0.08, 0.0) * fw * fit_scale

    dx_terms = []
    dy_terms = []
    if abs(sway_x_px) > 0.05:
        dx_terms.append(f"({sway_x_px:.3f} * Math.sin({u_expr} * {two_pi} + {phase:.4f}))")
    if abs(total_y_px) > 0.05:
        dy_terms.append(f"({total_y_px:.3f} * Math.sin({u_expr} * {two_pi} + {phase:.4f}))")

    hover_idx = int(g.get("hover_idx", -1))
    hover_lift = float(g.get("hover_lift", -0.026 if role == "card" else 0.0))
    wave_y_px = hover_lift * fh * fit_scale
    wave_sc_amp = min(3.5, abs(hover_lift) * 110.0) if (role == "card" and hover_idx >= 0 and abs(hover_lift) > 0.0001) else 0.0
    if role == "card" and hover_idx >= 0 and abs(hover_lift) > 0.0001:
        wp = f"((({u_expr} * 1.25 - 0.28 - {hover_idx * 0.115:.4f}) % 1 + 1) % 1)"
        wave_var = f"var w = Math.exp(-Math.pow({wp} * 3.4, 2));"
        dy_terms.append(f"({wave_y_px:.3f} * w)")
    else:
        wave_var = ""

    if dx_terms or dy_terms:
        dx_s = " + ".join(dx_terms) if dx_terms else "0"
        dy_s = " + ".join(dy_terms) if dy_terms else "0"
        pos_expr = f"{wave_var + ' ' if wave_var else ''}[value[0] + ({dx_s}), value[1] + ({dy_s})];"

    breath = float(g.get("breath", 0.025 if role == "backdrop" else (0.022 if role == "emblem" else 0.0)))
    if grounded and role != "backdrop":
        breath = 0.0
    if role == "shadow_base":
        breath = -0.025
    breath_pct = breath * 100.0
    sc_terms = []
    if abs(breath_pct) > 0.01:
        sc_terms.append(f"(1 + {breath:.4f} * Math.sin({u_expr} * {two_pi} + {phase:.4f}))")
    if wave_sc_amp > 0.01:
        sc_terms.append(f"(1 + {wave_sc_amp / 100.0:.4f} * w)")
    if sc_terms:
        prefix = f"{wave_var} " if (wave_var and wave_sc_amp > 0.01) else ""
        mul_s = " * ".join(sc_terms)
        scale_expr = f"{prefix}[value[0] * {mul_s}, value[1] * {mul_s}];"

    tilt_deg = 0.0 if (grounded and role != "backdrop") else _clamp(g.get("tilt_rot", 0.025 if role == "backdrop" else 0.0), -0.35, 0.35, 0.0) * (180.0 / math.pi)
    spin_cycles = 0.0 if (grounded and role != "backdrop") else _clamp(g.get("spin_cycles", 0.0), -5.0, 5.0, 0.0)
    rot_terms = []
    if abs(tilt_deg) > 0.01:
        rot_terms.append(f"({tilt_deg:.3f} * Math.sin({u_expr} * {two_pi} + {phase:.4f}))")
    if abs(spin_cycles) > 0.01:
        rot_terms.append(f"({u_expr} * {360.0 * spin_cycles:.3f})")
    if rot_terms:
        rot_expr = f"value + {' + '.join(rot_terms)};"

    return {
        "opacity_keys": opacity_keys,
        "scale_keys": scale_keys,
        "pos_offset_keys": pos_offset_keys,
        "pos_expr": pos_expr,
        "scale_expr": scale_expr,
        "rot_expr": rot_expr,
    }


_JSX_PREAMBLE = r"""// Generated by RenderPy Studio — Adobe After Effects ExtendScript (.jsx)
// How to open: Launch Adobe After Effects -> File -> Scripts -> Run Script File...
(function () {
  var SPECS = __SPECS_JSON__;
  var SCENE = __SCENE_JSON__;
  var isHeadless = !!(SPECS && SPECS.headlessAepPath);
  if (isHeadless) {
    try { app.beginSuppressDialogs(); } catch (err) {}
  }

  function makeEase() {
    return new KeyframeEase(0, 33.333);
  }

  function applyEaseAll(prop) {
    if (!prop || prop.numKeys < 1) return;
    var ease = makeEase();
    for (var k = 1; k <= prop.numKeys; k++) {
      try {
        var vt = prop.propertyValueType;
        if (vt === PropertyValueType.TwoD_SPATIAL || vt === PropertyValueType.ThreeD_SPATIAL) {
          prop.setTemporalEaseAtKey(k, [ease], [ease]);
        } else if (vt === PropertyValueType.TwoD) {
          prop.setTemporalEaseAtKey(k, [ease, ease], [ease, ease]);
        } else if (vt === PropertyValueType.ThreeD) {
          prop.setTemporalEaseAtKey(k, [ease, ease, ease], [ease, ease, ease]);
        } else {
          prop.setTemporalEaseAtKey(k, [ease], [ease]);
        }
      } catch (err) {}
    }
  }

  function setScalarKeys(prop, pairs) {
    if (!prop || !pairs || pairs.length === 0) return;
    if (pairs.length === 1) {
      prop.setValue(pairs[0][1]);
      return;
    }
    for (var i = 0; i < pairs.length; i++) {
      prop.setValueAtTime(pairs[i][0], pairs[i][1]);
    }
    applyEaseAll(prop);
  }

  function setScaleKeys(prop, pairs) {
    if (!prop || !pairs || pairs.length === 0) return;
    if (pairs.length === 1) {
      prop.setValue([pairs[0][1], pairs[0][1]]);
      return;
    }
    for (var i = 0; i < pairs.length; i++) {
      prop.setValueAtTime(pairs[i][0], [pairs[i][1], pairs[i][1]]);
    }
    applyEaseAll(prop);
  }

  function buildShapeValue(sp) {
    var sh = new Shape();
    sh.vertices = sp.v;
    sh.inTangents = sp.i;
    sh.outTangents = sp.o;
    sh.closed = !!sp.c;
    return sh;
  }

  function populateVectorLayer(layer, layerSpec) {
    var rootContents = layer.property("ADBE Root Vectors Group");
    var elems = layerSpec.elements || [];
    // AE ADBE Root Vectors Group renders bottom-to-top (index 1 is topmost), so insert in reverse SVG order
    for (var eIdx = elems.length - 1; eIdx >= 0; eIdx--) {
      var el = elems[eIdx];
      var subpaths = el.subpaths || [];
      if (subpaths.length === 0) continue;

      var vg = rootContents.addProperty("ADBE Vector Group");
      vg.name = "Path_" + (eIdx + 1);
      var vgContents = vg.property("ADBE Vectors Group");

      for (var sIdx = 0; sIdx < subpaths.length; sIdx++) {
        var pathGroup = vgContents.addProperty("ADBE Vector Shape - Group");
        pathGroup.name = "Shape_" + (sIdx + 1);
        var pathProp = pathGroup.property("ADBE Vector Shape");
        pathProp.setValue(buildShapeValue(subpaths[sIdx]));
      }

      if (el.fill_rgb && el.fill_alpha > 0.1) {
        var fill = vgContents.addProperty("ADBE Vector Graphic - Fill");
        fill.property("ADBE Vector Fill Color").setValue([el.fill_rgb[0], el.fill_rgb[1], el.fill_rgb[2], 1]);
        fill.property("ADBE Vector Fill Opacity").setValue(el.fill_alpha);
      }

      if (el.stroke_rgb && el.stroke_alpha > 0.1 && el.stroke_width > 0.01) {
        var stroke = vgContents.addProperty("ADBE Vector Graphic - Stroke");
        stroke.property("ADBE Vector Stroke Color").setValue([el.stroke_rgb[0], el.stroke_rgb[1], el.stroke_rgb[2], 1]);
        stroke.property("ADBE Vector Stroke Opacity").setValue(el.stroke_alpha);
        stroke.property("ADBE Vector Stroke Width").setValue(el.stroke_width);
        try {
          stroke.property("ADBE Vector Stroke Line Cap").setValue(2); // Round Cap
          stroke.property("ADBE Vector Stroke Line Join").setValue(2); // Round Join
        } catch (err) {}
      }

      if (el.trim && el.trim.length === 2) {
        var trim = vgContents.addProperty("ADBE Vector Filter - Trim");
        setScalarKeys(trim.property("ADBE Vector Trim End"), [
          [el.trim[0], 0],
          [el.trim[1], 100]
        ]);
      }

      if (el.gesture && el.pivot && el.pivot.length === 2) {
        try {
          var vTr = vg.property("ADBE Vector Transform Group");
          vTr.property("ADBE Vector Anchor").setValue(el.pivot);
          vTr.property("ADBE Vector Position").setValue(el.pivot);
          if (el.gesture.scale_keys) setScaleKeys(vTr.property("ADBE Vector Scale"), el.gesture.scale_keys);
          if (el.gesture.opacity_keys) setScalarKeys(vTr.property("ADBE Vector Group Opacity"), el.gesture.opacity_keys);
          if (el.gesture.pos_expr) vTr.property("ADBE Vector Position").expression = el.gesture.pos_expr;
          if (el.gesture.scale_expr) vTr.property("ADBE Vector Scale").expression = el.gesture.scale_expr;
          if (el.gesture.rot_expr) vTr.property("ADBE Vector Rotation").expression = el.gesture.rot_expr;
          if (el.gesture.opacity_expr) vTr.property("ADBE Vector Group Opacity").expression = el.gesture.opacity_expr;
        } catch (err) {}
      }
    }
  }

  app.beginUndoGroup("Build RenderPy SVG Motion Project");
  try {
    var comp = app.project.items.addComp(
      SPECS.compName,
      SPECS.width,
      SPECS.height,
      1.0,
      SPECS.duration,
      SPECS.fps
    );

    // 1. Background Gradient Layer
    var bgLayer = comp.layers.addSolid(
      SCENE.background.top_rgb,
      "Background Gradient",
      SPECS.width,
      SPECS.height,
      1.0,
      SPECS.duration
    );
    try {
      var ramp = bgLayer.property("ADBE Effect Parade").addProperty("ADBE Ramp");
      ramp.property("ADBE Ramp-0001").setValue([0, 0]);
      ramp.property("ADBE Ramp-0002").setValue([SCENE.background.top_rgb[0], SCENE.background.top_rgb[1], SCENE.background.top_rgb[2], 1]);
      ramp.property("ADBE Ramp-0003").setValue([SPECS.width, SPECS.height]);
      ramp.property("ADBE Ramp-0004").setValue([SCENE.background.bottom_rgb[0], SCENE.background.bottom_rgb[1], SCENE.background.bottom_rgb[2], 1]);
    } catch (err) {}
    bgLayer.locked = true;

    // 2. Camera Controller Null (if camera_motion is active)
    var camLayer = null;
    if (SCENE.camera && SCENE.camera.enabled) {
      camLayer = comp.layers.addNull(SPECS.duration);
      camLayer.name = "RenderPy Camera Control";
      camLayer.transform.anchorPoint.setValue([0, 0]);
      camLayer.transform.position.setValue([SPECS.width * 0.5, SPECS.height * 0.5]);
      if (SCENE.camera.pos_expr) camLayer.transform.position.expression = SCENE.camera.pos_expr;
      if (SCENE.camera.scale_expr) camLayer.transform.scale.expression = SCENE.camera.scale_expr;
    }

    // 3. Create Vector Shape Layers in Bottom-to-Top Painter Order
    var layersByName = {};
    var specsByName = {};
    for (var i = 0; i < SCENE.layers.length; i++) {
      var lSpec = SCENE.layers[i];
      var sLayer = comp.layers.addShape();
      sLayer.name = lSpec.label || lSpec.name;
      sLayer.transform.anchorPoint.setValue([0, 0]);
      populateVectorLayer(sLayer, lSpec);
      if (lSpec.label_color) {
        try { sLayer.label = lSpec.label_color; } catch (err) {}
      }
      if (lSpec.shadow) {
        try {
          var ds = sLayer.property("ADBE Effect Parade").addProperty("ADBE Drop Shadow");
          ds.property("ADBE Drop Shadow-0001").setValue([0.14, 0.25, 0.56, 1]);
          ds.property("ADBE Drop Shadow-0002").setValue(38);
          ds.property("ADBE Drop Shadow-0003").setValue(180);
          ds.property("ADBE Drop Shadow-0004").setValue(lSpec.shadow_dist || 10);
          ds.property("ADBE Drop Shadow-0005").setValue(lSpec.shadow_soft || 22);
        } catch (err) {}
      }
      layersByName[lSpec.name] = sLayer;
      specsByName[lSpec.name] = lSpec;
    }

    // 4. Optional Flow Link Traveling Glow Dots (matches website packet choreography)
    if (SCENE.flow_links && SCENE.flow_links.length > 0) {
      var uExpr = "(time / Math.max(0.1, thisComp.duration))";
      var exitFadeExpr = SCENE.exit_fade ? " * Math.max(0, Math.min(1, (0.88 - u) * 8))" : "";
      for (var f = 0; f < SCENE.flow_links.length; f++) {
        var fl = SCENE.flow_links[f];
        for (var pk = 0; pk < 3; pk++) {
          var dotLayer = comp.layers.addShape();
          dotLayer.name = "Flow Packet " + (f + 1) + "." + (pk + 1);
          dotLayer.transform.anchorPoint.setValue([0, 0]);
          var dRoot = dotLayer.property("ADBE Root Vectors Group");

          var haloGrp = dRoot.addProperty("ADBE Vector Group");
          haloGrp.name = "Glow Halo";
          var hVec = haloGrp.property("ADBE Vectors Group");
          hVec.addProperty("ADBE Vector Shape - Ellipse").property("ADBE Vector Ellipse Size").setValue([fl.dot_r * 3.8, fl.dot_r * 3.8]);
          var hFill = hVec.addProperty("ADBE Vector Graphic - Fill");
          hFill.property("ADBE Vector Fill Color").setValue([fl.rgb[0], fl.rgb[1], fl.rgb[2], 1]);
          hFill.property("ADBE Vector Fill Opacity").setValue(22);

          var coreGrp = dRoot.addProperty("ADBE Vector Group");
          coreGrp.name = "Core Dot";
          var cVec = coreGrp.property("ADBE Vectors Group");
          cVec.addProperty("ADBE Vector Shape - Ellipse").property("ADBE Vector Ellipse Size").setValue([fl.dot_r * 2.0, fl.dot_r * 2.0]);
          var cFill = cVec.addProperty("ADBE Vector Graphic - Fill");
          cFill.property("ADBE Vector Fill Color").setValue([fl.rgb[0], fl.rgb[1], fl.rgb[2], 1]);
          cFill.property("ADBE Vector Fill Opacity").setValue(85);
          coreGrp.moveTo(1);

          var ox = camLayer ? (-SPECS.width * 0.5) : 0;
          var oy = camLayer ? (-SPECS.height * 0.5) : 0;
          if (camLayer) {
            dotLayer.parent = camLayer;
          }
          var phaseOff = (pk * 0.33).toFixed(4);
          var p0x = (fl.p0[0] + ox).toFixed(3);
          var p0y = (fl.p0[1] + oy).toFixed(3);
          var pmx = (fl.mid[0] + ox).toFixed(3);
          var pmy = (fl.mid[1] + oy).toFixed(3);
          var p2x = (fl.p2[0] + ox).toFixed(3);
          var p2y = (fl.p2[1] + oy).toFixed(3);
          dotLayer.transform.position.setValue([fl.p0[0] + ox, fl.p0[1] + oy]);
          dotLayer.transform.position.expression =
            "(function(){ var u = " + uExpr + "; var tp = ((u * " + fl.speed.toFixed(4) + " + " + phaseOff + ") % 1 + 1) % 1; var omt = 1 - tp; " +
            "return [omt*omt*" + p0x + " + 2*omt*tp*" + pmx + " + tp*tp*" + p2x + ", omt*omt*" + p0y + " + 2*omt*tp*" + pmy + " + tp*tp*" + p2y + "]; })();";
          dotLayer.transform.opacity.setValue(100);
          dotLayer.transform.opacity.expression =
            "(function(){ var u = " + uExpr + "; if (u < 0.18) return 0; " +
            "var fade = Math.max(0, Math.min(1, (u - 0.18) * 8))" + exitFadeExpr + "; " +
            "var tp = ((u * " + fl.speed.toFixed(4) + " + " + phaseOff + ") % 1 + 1) % 1; " +
            "return 100 * Math.sin(tp * Math.PI) * fade; })();";
        }
      }
    }

    // 5A. Wire Parent-Child Hierarchy & Baseline Transform FIRST (before parent keyframes/scale alter child space!)
    for (var j = 0; j < SCENE.layers.length; j++) {
      var ls = SCENE.layers[j];
      var lyr = layersByName[ls.name];
      if (!lyr) continue;

      var baseX = ls.abs_pos[0];
      var baseY = ls.abs_pos[1];
      if (ls.parent_group && layersByName[ls.parent_group] && specsByName[ls.parent_group]) {
        var pSpec = specsByName[ls.parent_group];
        lyr.parent = layersByName[ls.parent_group];
        baseX = ls.abs_pos[0] - pSpec.abs_pos[0];
        baseY = ls.abs_pos[1] - pSpec.abs_pos[1];
      } else if (camLayer && ls.role !== "backdrop") {
        lyr.parent = camLayer;
        baseX = ls.abs_pos[0] - (SPECS.width * 0.5);
        baseY = ls.abs_pos[1] - (SPECS.height * 0.5);
      }

      var tr = lyr.transform;
      tr.anchorPoint.setValue([0, 0]);
      tr.scale.setValue([100, 100]);
      tr.rotation.setValue(0);
      tr.position.setValue([baseX, baseY]);
      ls._basePos = [baseX, baseY];
    }

    // 5B. Apply Keyframes & Expressions AFTER all parent links & base transforms are locked at 100%
    for (var kIdx = 0; kIdx < SCENE.layers.length; kIdx++) {
      var lsAnim = SCENE.layers[kIdx];
      var lyrAnim = layersByName[lsAnim.name];
      if (!lyrAnim) continue;

      var bPos = lsAnim._basePos || lsAnim.abs_pos;
      var trAnim = lyrAnim.transform;
      var anim = lsAnim.anim || {};
      var posKeys = anim.pos_offset_keys || [];
      if (posKeys.length > 1) {
        for (var pk = 0; pk < posKeys.length; pk++) {
          trAnim.position.setValueAtTime(posKeys[pk][0], [bPos[0] + posKeys[pk][1], bPos[1] + posKeys[pk][2]]);
        }
        applyEaseAll(trAnim.position);
      }

      setScalarKeys(trAnim.opacity, anim.opacity_keys);
      setScaleKeys(trAnim.scale, anim.scale_keys);

      if (anim.pos_expr) trAnim.position.expression = anim.pos_expr;
      if (anim.scale_expr) trAnim.scale.expression = anim.scale_expr;
      if (anim.rot_expr) trAnim.rotation.expression = anim.rot_expr;
      if (anim.opacity_expr) trAnim.opacity.expression = anim.opacity_expr;
    }

    if (camLayer) {
      camLayer.moveToBeginning();
    }
    if (isHeadless) {
      app.project.save(new File(SPECS.headlessAepPath));
      try { app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES); } catch (err) {}
    } else {
      comp.openInViewer();
    }
  } catch (fatalErr) {
    if (!isHeadless) {
      alert("RenderPy AE Import Error: " + fatalErr.toString());
    }
  } finally {
    app.endUndoGroup();
    if (isHeadless) {
      try { app.endSuppressDialogs(false); } catch (err) {}
      try { app.exitAfterLaunchAndEval = true; } catch (err) {}
      try { app.quit(); } catch (err) {}
    }
  }
})();
"""


_AE_SUBPROCESS_LOCK = threading.Lock()


def _is_local_ae_disabled() -> bool:
    raw = str(os.environ.get("RENDERPY_DISABLE_LOCAL_AE_EXEC") or "").strip().lower()
    return raw in ("1", "true", "yes", "on")


def _extract_ae_version_label(binary_path: str) -> str:
    norm = binary_path.replace("\\", "/")
    m = re.search(r"Adobe After Effects[^/]*", norm, re.IGNORECASE)
    if m:
        return m.group(0).strip()
    return "Adobe After Effects"


def _ae_version_sort_key(path: str) -> Tuple[int, str]:
    m = re.search(r"Adobe After Effects[^/\\]*?(\d{4})", path, re.IGNORECASE)
    yr = int(m.group(1)) if m else 0
    return (yr, path.lower())


def detect_after_effects(override_path: Optional[str] = None) -> Dict[str, Any]:
    """Check whether Adobe After Effects is locally installed and runnable for .aep builds."""
    if _is_local_ae_disabled():
        return {
            "installed": False,
            "binary_path": None,
            "version": None,
            "aep_supported": False,
            "disabled": True,
        }

    candidates: List[str] = []
    explicit = override_path or os.environ.get("RENDERPY_AFTERFX_PATH")
    if explicit:
        candidates.append(str(explicit).strip())

    for cmd_name in ("AfterFX.exe", "AfterFX.com", "afterfx"):
        found = shutil.which(cmd_name)
        if found:
            candidates.append(found)

    win_roots = [
        os.environ.get("ProgramFiles") or r"C:\Program Files",
        os.environ.get("ProgramW6432") or r"C:\Program Files",
        os.environ.get("ProgramFiles(x86)") or r"C:\Program Files (x86)",
    ]
    glob_matches: List[str] = []
    seen_roots = set()
    for root in win_roots:
        if not root or root in seen_roots:
            continue
        seen_roots.add(root)
        pattern = os.path.join(root, "Adobe", "Adobe After Effects *", "Support Files", "AfterFX.exe")
        glob_matches.extend(glob.glob(pattern))
    glob_matches.sort(key=_ae_version_sort_key, reverse=True)
    candidates.extend(glob_matches)

    mac_matches = glob.glob("/Applications/Adobe After Effects */Adobe After Effects *.app/Contents/MacOS/After Effects")
    mac_matches.sort(key=_ae_version_sort_key, reverse=True)
    candidates.extend(mac_matches)

    seen_paths = set()
    for cand in candidates:
        if not cand:
            continue
        real = os.path.realpath(cand)
        if real in seen_paths:
            continue
        seen_paths.add(real)
        if os.path.isfile(real):
            return {
                "installed": True,
                "binary_path": real,
                "version": _extract_ae_version_label(real),
                "aep_supported": True,
                "disabled": False,
            }

    return {
        "installed": False,
        "binary_path": None,
        "version": None,
        "aep_supported": False,
        "disabled": False,
    }


def _calls_bbox_svg(calls: List[Tuple[str, Tuple[float, ...]]]) -> Tuple[float, float, float, float]:
    """Compute tight SVG-space bounding box [min_x, min_y, max_x, max_y] from normalized PyCairo calls."""
    xs: List[float] = []
    ys: List[float] = []
    for cmd, args in calls:
        if cmd in ("move_to", "line_to"):
            xs.append(float(args[0]))
            ys.append(float(args[1]))
        elif cmd == "curve_to":
            xs.extend([float(args[0]), float(args[2]), float(args[4])])
            ys.extend([float(args[1]), float(args[3]), float(args[5])])
        elif cmd == "arc":
            cx, cy, r = float(args[0]), float(args[1]), abs(float(args[2]))
            xs.extend([cx - r, cx + r])
            ys.extend([cy - r, cy + r])
        elif cmd == "rectangle":
            rx, ry, rw, rh = float(args[0]), float(args[1]), float(args[2]), float(args[3])
            xs.extend([rx, rx + rw])
            ys.extend([ry, ry + rh])
    if not xs or not ys:
        return (0.0, 0.0, 1.0, 1.0)
    return (min(xs), min(ys), max(xs), max(ys))


def _bbox_containment_ratio(inner: Tuple[float, float, float, float], outer: Tuple[float, float, float, float]) -> float:
    """Return fraction of inner bbox covered by outer bbox (in [0, 1])."""
    iw = max(1e-4, inner[2] - inner[0])
    ih = max(1e-4, inner[3] - inner[1])
    ix1 = max(inner[0], outer[0])
    iy1 = max(inner[1], outer[1])
    ix2 = min(inner[2], outer[2])
    iy2 = min(inner[3], outer[3])
    if ix2 <= ix1 or iy2 <= iy1:
        return 0.0
    return ((ix2 - ix1) * (iy2 - iy1)) / (iw * ih)


def _ae_label_color_for_role(role: str) -> int:
    """Map RenderPy group role to clean AE Timeline label color index (1-16)."""
    return {
        "backdrop": 14,       # Cyan
        "shadow_base": 15,    # Sandstone
        "particles": 4,       # Lavender / Soft white-blue
        "container": 8,       # Blue
        "header": 8,          # Blue
        "chassis": 8,
        "control_row": 11,    # Orange
        "progress_row": 11,
        "card": 9,            # Green
        "floating_badge": 12, # Brown/Gold accent
        "emblem": 12,
        "hero": 10,           # Purple
    }.get(role, 3)            # Aqua default


def _human_subpart_label(
    base_label: str,
    role: str,
    idx_in_group: int,
    part_info: Dict[str, Any],
    counters: Dict[str, int],
) -> str:
    """Produce readable AE Timeline layer names for split sub-elements inside a cluster."""
    if role == "particles":
        counters["p"] = counters.get("p", 0) + 1
        return f"Particle {counters['p']}"
    if idx_in_group == 0:
        if role in ("card", "floating_badge"):
            return f"{base_label} • Base"
        if role == "header":
            return f"{base_label} • Bar"
        if role in ("control_row", "progress_row"):
            return f"{base_label} • Track"
        return f"{base_label} • Base"

    gs = part_info.get("gs") or {}
    kind = str(gs.get("kind") or "").lower()
    if kind == "pop_dot":
        counters["dot"] = counters.get("dot", 0) + 1
        return f"{base_label} • Dot {counters['dot']}"
    if kind in ("clipped_rise", "rise_loop"):
        counters["arrow"] = counters.get("arrow", 0) + 1
        sfx = "" if counters["arrow"] == 1 else f" {counters['arrow']}"
        return f"{base_label} • Icon Arrow{sfx}"
    if kind == "shimmer_bar":
        counters["bar"] = counters.get("bar", 0) + 1
        sfx = "" if counters["bar"] == 1 else f" {counters['bar']}"
        return f"{base_label} • Bar{sfx}"
    if kind == "wiggle":
        counters["icon"] = counters.get("icon", 0) + 1
        sfx = "" if counters["icon"] == 1 else f" {counters['icon']}"
        return f"{base_label} • Icon{sfx}"

    bx1, by1, bx2, by2 = part_info["bbox_svg"]
    bw = max(1e-4, bx2 - bx1)
    bh = max(1e-4, by2 - by1)
    if part_info.get("shape_type") == "circle" and abs(bw - bh) < max(bw, bh) * 0.25:
        counters["circle"] = counters.get("circle", 0) + 1
        return f"{base_label} • Circle {counters['circle']}"
    if bw > bh * 2.4:
        counters["bar"] = counters.get("bar", 0) + 1
        return f"{base_label} • Bar {counters['bar']}"
    counters["part"] = counters.get("part", 0) + 1
    return f"{base_label} • Shape {idx_in_group + 1}"


def _build_child_layer_anim(
    parent_anim: Dict[str, Any],
    gesture_anim: Optional[Dict[str, Any]],
    dur: float,
    exit_fade: bool,
) -> Dict[str, Any]:
    """Build layer.transform anim spec for a child shape layer (preserving parent opacity fade)."""
    parent_op = list(parent_anim.get("opacity_keys") or [[0.0, 100.0]])
    op_keys = parent_op
    sc_keys: List[List[float]] = []
    pos_expr = ""
    sc_expr = ""
    rot_expr = ""
    op_expr = ""

    if isinstance(gesture_anim, dict):
        pos_expr = str(gesture_anim.get("pos_expr") or "")
        sc_expr = str(gesture_anim.get("scale_expr") or "")
        rot_expr = str(gesture_anim.get("rot_expr") or "")
        op_expr = str(gesture_anim.get("opacity_expr") or "")
        if gesture_anim.get("scale_keys"):
            sc_keys = list(gesture_anim["scale_keys"])
        if gesture_anim.get("opacity_keys"):
            op_keys = list(gesture_anim["opacity_keys"])
            if exit_fade and dur > 0.2:
                t_out = round(0.89 * dur, 4)
                if op_keys[-1][0] < t_out:
                    op_keys.extend([[t_out, 100.0], [round(dur, 4), 0.0]])

    return {
        "opacity_keys": op_keys,
        "scale_keys": sc_keys,
        "pos_offset_keys": [],
        "pos_expr": pos_expr,
        "scale_expr": sc_expr,
        "rot_expr": rot_expr,
        "opacity_expr": op_expr,
    }


def build_after_effects_jsx(
    svg_content: str,
    choreography_plan: Optional[Dict[str, Any]] = None,
    width: int = 1920,
    height: int = 1080,
    fps: int = 30,
    duration: float = 5.0,
    project_name: str = "RenderPy_SVG_Motion",
    headless_aep_path: Optional[str] = None,
    separate_layers: bool = True,
) -> Dict[str, Any]:
    """Compile SVG vector geometry and ChoreographyPlan into an Adobe After Effects .jsx script."""
    if not isinstance(svg_content, str) or "<svg" not in svg_content.lower():
        return {"success": False, "error": "Valid <svg> markup is required for After Effects export."}

    parse_res = parse_svg_document(svg_content)
    if not parse_res.get("success"):
        return {"success": False, "error": parse_res.get("error") or "Failed to parse SVG document."}
    if parse_res.get("elements_count", 0) == 0:
        return {"success": False, "error": "No drawable vector shapes found in SVG."}

    comp_w = int(_clamp(width, 64, 3840, 1920))
    comp_h = int(_clamp(height, 64, 3840, 1080))
    comp_fps = round(_clamp(fps, 1.0, 120.0, 30.0), 2)
    comp_dur = round(_clamp(duration, 0.5, 60.0, 5.0), 2)

    plan = resolve_internal_choreography_plan(parse_res, choreography_plan)
    fit_vb = plan.get("fit_viewBox") or parse_res.get("fit_viewBox") or parse_res.get("viewBox", [0.0, 0.0, 800.0, 450.0])
    fx = float(fit_vb[0])
    fy = float(fit_vb[1])
    fw = max(1.0, float(fit_vb[2]))
    fh = max(1.0, float(fit_vb[3]))

    fit_scale = min((comp_w * 0.90) / fw, (comp_h * 0.90) / fh)
    vb_cx = fx + fw * 0.5
    vb_cy = fy + fh * 0.5
    comp_cx = comp_w * 0.5
    comp_cy = comp_h * 0.5

    def _svg_to_comp_xy(sx: float, sy: float) -> List[float]:
        return [
            round(comp_cx + (sx - vb_cx) * fit_scale, 3),
            round(comp_cy + (sy - vb_cy) * fit_scale, 3),
        ]

    bg = plan.get("background") or {}
    top_rgb, _ = _rgba_to_ae(bg.get("top_rgb"), (0.588, 0.722, 1.0, 1.0))
    bottom_rgb, _ = _rgba_to_ae(bg.get("bottom_rgb"), (0.541, 0.678, 0.988, 1.0))

    cam = plan.get("camera_motion") or {}
    zoom_amp = _clamp(cam.get("zoom_amp", 0.0), 0.0, 0.25, 0.0)
    pan_x = _clamp(cam.get("pan_x", 0.0), -0.15, 0.15, 0.0)
    pan_y = _clamp(cam.get("pan_y", 0.0), -0.15, 0.15, 0.0)
    cam_enabled = abs(zoom_amp) > 0.0005 or abs(pan_x) > 0.0005 or abs(pan_y) > 0.0005
    u_expr = "(time / Math.max(0.1, thisComp.duration))"
    cam_spec = {
        "enabled": cam_enabled,
        "pos_expr": (
            f"[value[0] + ({pan_x * comp_w:.3f} * Math.sin({u_expr} * 6.2831853)), "
            f"value[1] + ({pan_y * comp_h:.3f} * Math.sin({u_expr} * 6.2831853))];"
            if (abs(pan_x) > 0.0005 or abs(pan_y) > 0.0005)
            else ""
        ),
        "scale_expr": (
            f"(function(){{ var cw = 0.5 - 0.5 * Math.cos({u_expr} * 6.2831853); "
            f"var s = 1 + {zoom_amp:.4f} * cw; return [value[0] * s, value[1] * s]; }})();"
            if abs(zoom_amp) > 0.0005
            else ""
        ),
    }

    elements = parse_res.get("elements", [])
    exit_fade = bool(plan.get("exit_fade", True))
    layers_out: List[Dict[str, Any]] = []
    pivot_by_group: Dict[str, Tuple[float, float]] = {}
    group_anim_by_name: Dict[str, Dict[str, Any]] = {}
    label_counters: Dict[str, int] = {}

    for g in plan.get("groups", []):
        elems = [int(i) for i in g.get("elements", []) if 0 <= int(i) < len(elements)]
        if not elems:
            continue
        gname = str(g.get("name") or f"group_{len(layers_out) + 1}")
        piv = g.get("pivot") or [vb_cx, vb_cy]
        px = float(piv[0]) if len(piv) >= 1 else vb_cx
        py = float(piv[1]) if len(piv) >= 2 else vb_cy
        pivot_by_group[gname] = (px, py)

        gestures = g.get("gestures") or {}
        prepared: List[Dict[str, Any]] = []
        for ei in elems:
            el = elements[ei]
            calls = el.get("calls") or []
            bbox_svg = _calls_bbox_svg(calls)
            test_subpaths = _calls_to_ae_subpaths(calls, px, py, fit_scale)
            if not test_subpaths:
                continue
            fill_rgb, fill_alpha = _rgba_to_ae(el.get("fill_color"), (0.0, 0.0, 0.0, 0.0))
            if str(el.get("fill") or "none").lower() == "none" and not el.get("fill_gradient"):
                fill_alpha = 0.0

            stroke_rgb, stroke_alpha = _rgba_to_ae(el.get("stroke_color"), (0.0, 0.0, 0.0, 0.0))
            if str(el.get("stroke") or "none").lower() == "none":
                stroke_alpha = 0.0

            sw_px = round(max(0.5, float(el.get("stroke_width", 1.0)) * fit_scale), 3) if stroke_alpha > 0.1 else 0.0

            trim_pair = None
            gs = gestures.get(str(ei))
            if isinstance(gs, dict) and str(gs.get("kind") or "").lower() == "stroke_draw":
                su = _clamp(gs.get("start_u", 0.24), 0.0, 0.85, 0.24)
                du = _clamp(gs.get("dur_u", 0.18), 0.05, 0.60, 0.18)
                trim_pair = [round(su * comp_dur, 4), round(min(comp_dur, (su + du) * comp_dur), 4)]
                if trim_pair[1] <= trim_pair[0]:
                    trim_pair[1] = round(trim_pair[0] + 0.05, 4)
                if stroke_alpha <= 0.1 and fill_alpha > 0.1:
                    stroke_rgb = fill_rgb
                    stroke_alpha = 100.0
                    sw_px = round(max(1.5, fh * 0.008 * fit_scale), 3)

            gesture_anim = _build_element_gesture_anim(gs, float(g.get("enter_delay", 0.0)), fh, fit_scale, comp_dur)
            prepared.append({
                "elem_idx": ei,
                "calls": calls,
                "shape_type": str(el.get("type") or "path"),
                "bbox_svg": bbox_svg,
                "center_svg": ((bbox_svg[0] + bbox_svg[2]) * 0.5, (bbox_svg[1] + bbox_svg[3]) * 0.5),
                "fill_rgb": fill_rgb,
                "fill_alpha": fill_alpha,
                "stroke_rgb": stroke_rgb,
                "stroke_alpha": stroke_alpha,
                "sw_px": sw_px,
                "trim": trim_pair,
                "gs": gs if isinstance(gs, dict) else None,
                "gesture": gesture_anim,
            })

        if not prepared:
            continue

        anim_spec = _build_ae_transform_spec(g, fw, fh, fit_scale, comp_dur, exit_fade)
        role_str = str(g.get("role") or "detail")
        parent_grp_name = str(g.get("parent_group")) if g.get("parent_group") else None
        # Locked child groups (e.g., window_header) must still mirror parent exit/enter opacity since AE doesn't inherit opacity
        if parent_grp_name and parent_grp_name in group_anim_by_name and len(anim_spec.get("opacity_keys") or []) <= 1:
            anim_spec = {**anim_spec, "opacity_keys": list(group_anim_by_name[parent_grp_name].get("opacity_keys") or [[0.0, 100.0]])}
        group_anim_by_name[gname] = anim_spec

        has_shadow = bool(g.get("shadow", False)) and not bool(g.get("grounded", False)) and role_str not in ("backdrop", "particles", "shadow_base")
        base_label = str(g.get("label") or _human_layer_label(g, label_counters))
        shadow_dist = round(max(4.0, fh * 0.008 * fit_scale), 2)
        shadow_soft = round(max(8.0, fh * 0.020 * fit_scale), 2)
        label_col = _ae_label_color_for_role(role_str)

        def _make_ae_elem_dict(subp: List[Dict[str, Any]], p_item: Dict[str, Any], include_gesture: bool) -> Dict[str, Any]:
            xs = [pt[0] for sp in subp for pt in sp["v"]]
            ys = [pt[1] for sp in subp for pt in sp["v"]]
            cx_l = round((min(xs) + max(xs)) * 0.5, 3) if xs else 0.0
            cy_l = round((min(ys) + max(ys)) * 0.5, 3) if ys else 0.0
            return {
                "subpaths": subp,
                "pivot": [cx_l, cy_l],
                "fill_rgb": p_item["fill_rgb"],
                "fill_alpha": p_item["fill_alpha"],
                "stroke_rgb": p_item["stroke_rgb"],
                "stroke_alpha": p_item["stroke_alpha"],
                "stroke_width": p_item["sw_px"],
                "trim": p_item["trim"],
                "gesture": p_item["gesture"] if include_gesture else None,
            }

        if not separate_layers or len(prepared) == 1:
            ae_elements: List[Dict[str, Any]] = []
            for p in prepared:
                subpaths = _calls_to_ae_subpaths(p["calls"], px, py, fit_scale)
                if subpaths:
                    ae_elements.append(_make_ae_elem_dict(subpaths, p, include_gesture=True))
            layers_out.append({
                "name": gname,
                "label": base_label,
                "label_color": label_col,
                "role": role_str,
                "parent_group": parent_grp_name,
                "abs_pos": _svg_to_comp_xy(px, py),
                "shadow": has_shadow,
                "shadow_dist": shadow_dist,
                "shadow_soft": shadow_soft,
                "elements": ae_elements,
                "anim": anim_spec,
            })
            continue

        # Split Mode: Every shape becomes its own parent-linked AE Timeline Layer
        part_counters: Dict[str, int] = {}
        emitted_parts: List[Dict[str, Any]] = []
        emitted_by_elem_idx: Dict[int, str] = {}
        emitted_has_gesture: Dict[str, bool] = {}

        for idx_p, p in enumerate(prepared):
            is_root_part = (idx_p == 0) and (role_str != "particles")
            piv_x, piv_y = (px, py) if is_root_part else p["center_svg"]
            subpaths = _calls_to_ae_subpaths(p["calls"], piv_x, piv_y, fit_scale)
            if not subpaths:
                continue

            sub_name = gname if (idx_p == 0) else f"{gname}__sub_{idx_p}"
            sub_label = _human_subpart_label(base_label, role_str, idx_p, p, part_counters)

            if idx_p == 0:
                sub_parent = parent_grp_name
                sub_shadow = has_shadow
                # Keep root-element micro-gesture inside its Vector Transform so Layer Transform holds entrance/wave cleanly
                sub_elem = _make_ae_elem_dict(subpaths, p, include_gesture=True)
                sub_anim = anim_spec
            else:
                # Choose parent cleanly: clip_from target -> non-animated enclosing ancestor -> group base layer
                sub_parent = parent_grp_name if role_str == "particles" else gname
                if role_str != "particles":
                    gs_dict = p.get("gs") or {}
                    cf = gs_dict.get("clip_from")
                    chosen_parent = None
                    if cf is not None:
                        try:
                            cf_i = int(cf)
                            cf_name = emitted_by_elem_idx.get(cf_i)
                            if cf_name and not emitted_has_gesture.get(cf_name, False):
                                chosen_parent = cf_name
                        except Exception:
                            pass
                    if chosen_parent is None:
                        p_box = p["bbox_svg"]
                        p_area = max(1e-4, (p_box[2] - p_box[0]) * (p_box[3] - p_box[1]))
                        for prev in reversed(emitted_parts):
                            if emitted_has_gesture.get(prev["layer_name"], False):
                                continue
                            o_box = prev["bbox_svg"]
                            o_area = max(1e-4, (o_box[2] - o_box[0]) * (o_box[3] - o_box[1]))
                            if o_area > p_area * 1.06 and _bbox_containment_ratio(p_box, o_box) >= 0.82:
                                chosen_parent = prev["layer_name"]
                                break
                    if chosen_parent is not None:
                        sub_parent = chosen_parent

                sub_shadow = False
                # Put gesture directly on this individual layer's Timeline Transform so `U` reveals it immediately
                sub_elem = _make_ae_elem_dict(subpaths, p, include_gesture=False)
                sub_anim = _build_child_layer_anim(anim_spec, p["gesture"], comp_dur, exit_fade)

            layers_out.append({
                "name": sub_name,
                "label": sub_label,
                "label_color": label_col,
                "role": role_str,
                "parent_group": sub_parent,
                "abs_pos": _svg_to_comp_xy(piv_x, piv_y),
                "shadow": sub_shadow,
                "shadow_dist": shadow_dist,
                "shadow_soft": shadow_soft,
                "elements": [sub_elem],
                "anim": sub_anim,
            })
            emitted_parts.append({"layer_name": sub_name, "bbox_svg": p["bbox_svg"]})
            emitted_by_elem_idx[p["elem_idx"]] = sub_name
            emitted_has_gesture[sub_name] = bool(p["gesture"])

    flow_out: List[Dict[str, Any]] = []
    for fl in (plan.get("flow_links") or [])[:6]:
        if not isinstance(fl, dict):
            continue
        src = str(fl.get("from") or "")
        dst = str(fl.get("to") or "")
        if src in pivot_by_group and dst in pivot_by_group and src != dst:
            p1 = _svg_to_comp_xy(*pivot_by_group[src])
            p2 = _svg_to_comp_xy(*pivot_by_group[dst])
            mx = round((p1[0] + p2[0]) * 0.5, 3)
            my = round(min(p1[1], p2[1]) - max(28.0, fh * 0.14 * fit_scale), 3)
            frgb, _ = _rgba_to_ae(fl.get("rgb"), (0.20, 0.52, 0.95, 1.0))
            spd = _clamp(fl.get("speed", 2.0), 0.3, 4.0, 2.0)
            flow_out.append({
                "rgb": frgb,
                "speed": spd,
                "dot_r": round(max(2.5, fh * 0.011 * fit_scale), 2),
                "p0": p1,
                "mid": [mx, my],
                "p2": p2,
            })

    safe_comp = re.sub(r"[^a-zA-Z0-9._ -]+", "_", str(project_name or "RenderPy_SVG_Motion")).strip(" ._") or "RenderPy_SVG_Motion"
    specs_payload = {
        "compName": safe_comp[:64],
        "width": comp_w,
        "height": comp_h,
        "fps": comp_fps,
        "duration": comp_dur,
        "headlessAepPath": str(headless_aep_path or ""),
    }
    scene_payload = {
        "background": {
            "top_rgb": top_rgb,
            "bottom_rgb": bottom_rgb,
        },
        "exit_fade": exit_fade,
        "camera": cam_spec,
        "layers": layers_out,
        "flow_links": flow_out,
    }

    jsx_code = (
        _JSX_PREAMBLE
        .replace("__SPECS_JSON__", json.dumps(specs_payload, ensure_ascii=True))
        .replace("__SCENE_JSON__", json.dumps(scene_payload, ensure_ascii=True))
    )

    safe_file_stem = re.sub(r"[^a-zA-Z0-9._-]+", "_", safe_comp).strip("._-") or "renderpy_svg_motion"
    return {
        "success": True,
        "filename": f"{safe_file_stem}_ae.jsx",
        "layer_count": len(layers_out),
        "jsx_code": jsx_code,
    }


def build_after_effects_aep(
    svg_content: str,
    choreography_plan: Optional[Dict[str, Any]] = None,
    width: int = 1920,
    height: int = 1080,
    fps: int = 30,
    duration: float = 5.0,
    project_name: str = "RenderPy_SVG_Motion",
    allow_local_ae_exec: bool = False,
    timeout_s: float = 120.0,
    ae_binary_path: Optional[str] = None,
    separate_layers: bool = True,
) -> Dict[str, Any]:
    """Compile a native .aep binary via local Adobe After Effects after explicit user permission."""
    if not allow_local_ae_exec:
        return {
            "success": False,
            "code": "AE_CONSENT_REQUIRED",
            "error": "Explicit user permission is required before launching Adobe After Effects on this PC.",
        }

    ae_info = detect_after_effects(ae_binary_path)
    if ae_info.get("disabled"):
        return {
            "success": False,
            "code": "LOCAL_AE_DISABLED",
            "error": "Local After Effects .aep compilation is disabled on this server. Download the lightweight .jsx script instead.",
        }
    if not ae_info.get("installed") or not ae_info.get("binary_path"):
        return {
            "success": False,
            "code": "AE_NOT_FOUND",
            "error": "Adobe After Effects was not detected on this PC. Please download the lightweight .jsx script instead.",
        }

    with tempfile.TemporaryDirectory(prefix="renderpy_aep_") as tmp_dir:
        out_aep_path = os.path.join(tmp_dir, "output.aep")
        out_aep_posix = out_aep_path.replace("\\", "/")
        jsx_res = build_after_effects_jsx(
            svg_content=svg_content,
            choreography_plan=choreography_plan,
            width=width,
            height=height,
            fps=fps,
            duration=duration,
            project_name=project_name,
            headless_aep_path=out_aep_posix,
            separate_layers=separate_layers,
        )
        if not jsx_res.get("success"):
            return jsx_res

        jsx_file_path = os.path.join(tmp_dir, "build_project.jsx")
        with open(jsx_file_path, "w", encoding="utf-8") as fh:
            fh.write(jsx_res["jsx_code"])

        cmd = [str(ae_info["binary_path"]), "-m", "-noui", "-r", jsx_file_path]
        creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        try:
            with _AE_SUBPROCESS_LOCK:
                proc = subprocess.run(
                    cmd,
                    stdin=subprocess.DEVNULL,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    timeout=max(10.0, float(timeout_s)),
                    creationflags=creationflags,
                )
        except subprocess.TimeoutExpired:
            return {
                "success": False,
                "code": "AE_TIMEOUT",
                "error": "Adobe After Effects took too long to respond in background mode. Please download the fast .jsx script instead.",
            }
        except OSError as exc:
            return {
                "success": False,
                "code": "AE_EXEC_FAILED",
                "error": f"Could not start Adobe After Effects ({exc}). Please use the lightweight .jsx script instead.",
            }

        if not os.path.isfile(out_aep_path) or os.path.getsize(out_aep_path) == 0:
            detail = (proc.stderr or proc.stdout or "").strip()
            hint = f" ({detail[:180]})" if detail else ""
            return {
                "success": False,
                "code": "AE_COMPILE_FAILED",
                "error": f"After Effects exited (code {proc.returncode}) without saving a .aep project{hint}. You can still download the .jsx script and run File -> Scripts -> Run Script File.",
            }

        with open(out_aep_path, "rb") as fh:
            aep_bytes = fh.read()

    aep_filename = re.sub(r"_ae\.jsx$", "", str(jsx_res["filename"])) + ".aep"
    return {
        "success": True,
        "filename": aep_filename,
        "layer_count": jsx_res.get("layer_count", 0),
        "ae_version": ae_info.get("version"),
        "aep_bytes": aep_bytes,
    }
