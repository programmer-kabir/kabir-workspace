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

import json
import math
import re
from typing import Any, Dict, List, Optional, Tuple

from desktop.svg_animator import (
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
    elif role == "backdrop":
        opacity_keys = [[0.0, 100.0]]
    elif enter_from == "none":
        opacity_keys = [[0.0, 100.0]]
        if exit_fade:
            opacity_keys.extend([[t_out_start, 100.0], [t_end, 0.0]])
    else:
        min_sc = _ae_min_scale_for_group(g) * 100.0
        if t_in > 0.0:
            opacity_keys.append([0.0, 0.0])
            scale_keys.append([0.0, min_sc])
        opacity_keys.extend([[t_in, 0.0], [t_ready, 100.0]])
        scale_keys.extend([[t_in, min_sc], [t_ready, 100.0]])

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
            if t_in > 0.0:
                pos_offset_keys.append([0.0, dx_px, dy_px])
            pos_offset_keys.append([t_in, dx_px, dy_px])
            pos_offset_keys.append([t_ready, 0.0, 0.0])

        if exit_fade:
            opacity_keys.extend([[t_out_start, 100.0], [t_end, 0.0]])
            scale_keys.extend([[t_out_start, 100.0], [t_end, round(min_sc, 2)]])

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
    for (var eIdx = 0; eIdx < elems.length; eIdx++) {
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
      layersByName[lSpec.name] = sLayer;
      specsByName[lSpec.name] = lSpec;
    }

    // 4. Optional Flow Link Connector Strokes
    if (SCENE.flow_links && SCENE.flow_links.length > 0) {
      var flowLayer = comp.layers.addShape();
      flowLayer.name = "Flow Connectors";
      flowLayer.transform.anchorPoint.setValue([0, 0]);
      flowLayer.transform.position.setValue([0, 0]);
      var fRoot = flowLayer.property("ADBE Root Vectors Group");
      for (var f = 0; f < SCENE.flow_links.length; f++) {
        var fl = SCENE.flow_links[f];
        var fg = fRoot.addProperty("ADBE Vector Group");
        fg.name = "Flow_" + (f + 1);
        var fgc = fg.property("ADBE Vectors Group");
        var fp = fgc.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape");
        fp.setValue(buildShapeValue(fl.shape));
        var fs = fgc.addProperty("ADBE Vector Graphic - Stroke");
        fs.property("ADBE Vector Stroke Color").setValue([fl.rgb[0], fl.rgb[1], fl.rgb[2], 1]);
        fs.property("ADBE Vector Stroke Width").setValue(fl.stroke_width);
        fs.property("ADBE Vector Stroke Opacity").setValue(62);
        try {
          fs.property("ADBE Vector Stroke Line Cap").setValue(2);
          var dashes = fs.property("ADBE Vector Stroke Dashes");
          var dDash = dashes.addProperty("ADBE Vector Stroke Dash 1");
          dDash.setValue(fl.dash_len);
          var dGap = dashes.addProperty("ADBE Vector Stroke Gap 1");
          dGap.setValue(fl.dash_gap);
          var dOff = dashes.addProperty("ADBE Vector Stroke Offset");
          dOff.expression = "-(time * " + fl.dash_speed + ");";
        } catch (err) {}
      }
      if (camLayer) {
        flowLayer.parent = camLayer;
        flowLayer.transform.position.setValue([-SPECS.width * 0.5, -SPECS.height * 0.5]);
      }
    }

    // 5. Wire Parent-Child Hierarchy, Pivot Positions, Keyframes & Expressions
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
      var anim = ls.anim || {};
      var posKeys = anim.pos_offset_keys || [];
      if (posKeys.length > 1) {
        for (var pk = 0; pk < posKeys.length; pk++) {
          tr.position.setValueAtTime(posKeys[pk][0], [baseX + posKeys[pk][1], baseY + posKeys[pk][2]]);
        }
        applyEaseAll(tr.position);
      } else {
        tr.position.setValue([baseX, baseY]);
      }

      setScalarKeys(tr.opacity, anim.opacity_keys);
      setScaleKeys(tr.scale, anim.scale_keys);

      if (anim.pos_expr) tr.position.expression = anim.pos_expr;
      if (anim.scale_expr) tr.scale.expression = anim.scale_expr;
      if (anim.rot_expr) tr.rotation.expression = anim.rot_expr;
    }

    if (camLayer) {
      camLayer.moveToBeginning();
    }
    comp.openInViewer();
  } catch (fatalErr) {
    alert("RenderPy AE Import Error: " + fatalErr.toString());
  } finally {
    app.endUndoGroup();
  }
})();
"""


def build_after_effects_jsx(
    svg_content: str,
    choreography_plan: Optional[Dict[str, Any]] = None,
    width: int = 1920,
    height: int = 1080,
    fps: int = 30,
    duration: float = 5.0,
    project_name: str = "RenderPy_SVG_Motion",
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
        ae_elements: List[Dict[str, Any]] = []
        for ei in elems:
            el = elements[ei]
            subpaths = _calls_to_ae_subpaths(el.get("calls") or [], px, py, fit_scale)
            if not subpaths:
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

            ae_elements.append({
                "subpaths": subpaths,
                "fill_rgb": fill_rgb,
                "fill_alpha": fill_alpha,
                "stroke_rgb": stroke_rgb,
                "stroke_alpha": stroke_alpha,
                "stroke_width": sw_px,
                "trim": trim_pair,
            })

        if not ae_elements:
            continue

        anim_spec = _build_ae_transform_spec(g, fw, fh, fit_scale, comp_dur, exit_fade)
        layers_out.append({
            "name": gname,
            "label": str(g.get("label") or gname),
            "role": str(g.get("role") or "detail"),
            "parent_group": str(g.get("parent_group")) if g.get("parent_group") else None,
            "abs_pos": _svg_to_comp_xy(px, py),
            "elements": ae_elements,
            "anim": anim_spec,
        })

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
            my = round((p1[1] + p2[1]) * 0.5 - max(24.0, comp_h * 0.05), 3)
            frgb, _ = _rgba_to_ae(fl.get("rgb"), (0.20, 0.52, 0.95, 1.0))
            spd = _clamp(fl.get("speed", 2.0), 0.3, 4.0, 2.0)
            flow_out.append({
                "rgb": frgb,
                "stroke_width": round(max(2.0, comp_h * 0.004), 2),
                "dash_len": round(max(8.0, comp_h * 0.014), 2),
                "dash_gap": round(max(10.0, comp_h * 0.018), 2),
                "dash_speed": round(spd * 120.0, 2),
                "shape": {
                    "v": [p1, p2],
                    "i": [[0.0, 0.0], [round((mx - p2[0]) * 0.5, 3), round((my - p2[1]) * 0.5, 3)]],
                    "o": [[round((mx - p1[0]) * 0.5, 3), round((my - p1[1]) * 0.5, 3)], [0.0, 0.0]],
                    "c": False,
                },
            })

    safe_comp = re.sub(r"[^a-zA-Z0-9._ -]+", "_", str(project_name or "RenderPy_SVG_Motion")).strip(" ._") or "RenderPy_SVG_Motion"
    specs_payload = {
        "compName": safe_comp[:64],
        "width": comp_w,
        "height": comp_h,
        "fps": comp_fps,
        "duration": comp_dur,
    }
    scene_payload = {
        "background": {
            "top_rgb": top_rgb,
            "bottom_rgb": bottom_rgb,
        },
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
