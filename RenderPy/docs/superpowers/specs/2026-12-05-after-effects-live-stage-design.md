# SVG Motion Studio — After Effects-Style Live Interactive Stage & Visual Layer Picker Design

**Date:** 2026-12-05 (Bulletproof Review Edition)  
**Status:** Microscopically Reviewed Spec — Ready for Execution (No Product Code Written Yet)  
**Scope:** `desktop/svg_animator.py`, `desktop/server.py`, `frontend/src/services/api.ts`, `frontend/src/utils/choreoEngine.ts`, `frontend/src/components/SvgLiveStage.tsx`, `frontend/src/components/LayerAnimationInspector.tsx`, `frontend/src/components/UnifiedStudio.tsx`

---

## 1. Intent & User Problem

When editing an animated SVG scene (such as a File Manager / Cloud Drive dashboard with 6+ cards and nested icons) inside SVG Vector Motion Studio, two friction points occur:
1. **Layer Disambiguation ("which card is which?"):** Text rows like `Card 1`..`Card 6` do not immediately reveal which visual card on the artwork corresponds to each layer.
2. **Repeated Render Waiting:** Every slider tweak (`Card Wave Lift: Off`, zoom, background, wiggle speed) currently triggers an MP4 render cycle (`5–15+s` for `1080p`/`4K`) before the user can inspect the change.

This design creates an **After Effects-style real-time workspace**:
- Immediately after AI/Structural Choreography completes, a **60 FPS Live Interactive Stage (`<canvas>`)** opens with zero FFmpeg/MP4 wait.
- Hovering or clicking **directly on any card, badge, window, search bar, or icon on the canvas** highlights and selects that layer in the Layer Panel (scrolling it smoothly into view), while hovering rows in the Layer Panel highlights them on the canvas and shows crisp miniature `56x56` thumbnails.
- Every slider, color picker, wave-off toggle, spin, or beam change updates the Live Stage **in real time (`0 ms`)**, paired with Play/Pause and timeline scrubbing (`0.0s → duration`).
- Only once at the end, clicking **`"Render & Export Final Video"`** renders the finished HD/4K MP4/WebM via `/api/svg/recompile` (`0` LLM calls) + `/api/render/start`.

---

## 2. Goals, Non-Goals, and Constraints

### Goals
- **Mathematically Identical Canvas ↔ PyCairo Parity:** `choreoEngine.ts` uses Euclidean positive modulo (`posMod`), nullish (`??`) fallbacks preserving `0`, full `grounded`/`parent_group` guards, `DOMMatrix` transforms (degrees for `.rotateSelf`), and exact PyCairo sprite geometry so live 60 FPS preview matches final MP4 render frame-for-frame.
- **Exact Z-Order & Per-Slot Fidelity:** `draw_slots` splits elements at gesture boundaries and isolates `pos_in_grp === 0` (`is_shadow_caster`) and individual `particles` elements so drop shadows, inner wiggles, and overlapping paths stay in true painter's order.
- **Hierarchy-Aware Inverted Hit-Testing:** Record each visible group's world `DOMMatrix` (and its screen-space projected selection rectangle even when `al <= 0.02` at `t=0`) while filtering pointer `hitOrder` to `al > 0.02`, checking inverted transforms in reverse painter's order. Individual `particles` elements test per-element shifted boxes rather than their global union bbox so scattered bokeh never steals clicks from cards underneath.
- **Zero-Wait Interactive Stage + 1-Click Final Export:** Open directly into **Live Stage (60 FPS)** after `/api/svg/generate` in `svg` mode (`stage_bundle` present); provide a toggle between **`Live Stage (60 FPS)`** and **`Final Rendered Video`** once exported; keep Export CTA always enabled regardless of whether edits were made (`hasChanges` gates only `Reset`).

### Non-Goals
- Direct canvas mouse-dragging to reposition or scale SVG geometry permanently (transforms remain parameter-driven to preserve seamless mathematical loops).
- Inline browser SVG DOM animation (rejected due to browser SVG differences on Illustrator `<mask>`, CSS specificity, `clip_from`, and pivot transforms vs PyCairo).

### Constraints
- Keep `recompile_svg_animation` sprite-free (`include_sprites=False`) so `/api/svg/recompile` completes in `< 200 ms`; browser retains `stage_bundle` cleanly in state.
- Compute `_build_stage_bundle` **only after** `_validate_script` fallback succeeds so `stage_bundle` always matches the final validated `plan`.
- Support adaptive sprite sizing (`sc = min(max_dim / max(sw, sh), 4.0)`, allowing `sc < 1.0` for `4K` SVGs and up to `6.0` for `<128px` icons) and fall back cleanly to immediate MP4 rendering if `stage_bundle` is omitted.

---

## 3. Architecture & Exact Contracts

### 3.1 Backend: `_build_stage_bundle(parse_res, plan)` (`desktop/svg_animator.py`)
Called inside `_finalize_choreography_response(..., include_sprites: bool = False)` after script validation passes:
1. `"fit_viewBox"`: `[fx, fy, fw, fh]`
2. `"group_order"`: ordered list of `group["name"]` matching `_CHOREO_GROUPS`.
3. `"sprites"`: `Record<string, { png_b64, sx, sy, sw, sh, px_w, px_h }>`
   - Unified storage for:
     - slot sprites (`"s_<gidx>_<slot>"`, `"e_<elem_i>"`)
     - solid opaque clip silhouettes (`"clip_<cf>"`): traced cleanly via element `"calls"` and filled `(1, 1, 1, 1)` regardless of stroke/alpha paint!
     - stroke-only burst outlines (`"burst_<elem_i>"`): traced via `"calls"` and stroked cleanly for `burst_ring` scaling parity!
   - Padding rule: compute `max_sw` ONLY from elements whose `stroke_color[3] > 0.005` (`0.0` otherwise), then `eff_pad = max(6.0, max_sw * 1.5)`. Scale `px_w = max(2, int(round(sw * sc)))`, `px_h = max(2, int(round(sh * sc)))`, and draw on Cairo with exact `(px_w / sw, px_h / sh)` scaling.
4. `"groups"`: keyed by `group["name"]`:
   - `"bbox"`: tight unpadded `[bx1, by1, bx2, by2]` in `viewBox` space.
   - `"pivot"`: `[px, py]` in `viewBox` space.
   - `"thumb_b64"`: `56x56` centered `2x` Retina-crisp RGBA PNG composite thumbnail of the group.
   - `"halo_bbox"` & `"halo_rgb"`: tight `bbox` + `fill_color[:3]` RGB of `elements[g["elements"][0]]` (so enabling Halo works cleanly even when `elements[0]` sits inside a static batch!).
   - `"draw_slots"`: painter's-ordered draw list:
     - When `g["role"] == "particles"`: emit each element individually as `{ "kind": "particle", "elem_i": ei, "p_idx": pos, "sprite_id": "p_<ei>", "bbox": el["bbox"] }` so every particle drifts independently with `pos * 1.15` phase!
     - Otherwise: whenever `pos_in_grp == 0` AND (`g.shadow` OR `g.role == "card"`), emit element `0` as its own first slot (`"is_shadow_caster": bool(fc[3] > 0.005)`) BEFORE coalescing remaining static elements into `"static"` slots (`{"kind": "static", "sprite_id": ...}`), while any element present in `g["gestures"]` emits `"elem"` slot (`{"kind": "elem", "elem_i", "sprite_id", "bbox", "center", "rgb", "clip_sprite_id", "clip_bbox", "burst_sprite_id"}`) in exact index order!
5. **`_serialize_plan_for_ui` & `recompile_svg_animation` completeness:**
   - Emit `"phase": round(float(g.get("phase", 0.0)), 3)` and `"visible": bool(g.get("visible", True))` in every group, plus `"exit_fade": bool(plan.get("exit_fade", True))` at plan root, and preserve `"phase"` in `recompile_svg_animation`.

### 3.2 Frontend: Exact Parity Math Engine (`frontend/src/utils/choreoEngine.ts`)
- **`posMod(x, m = 1)`:** `((x % m) + m) % m` used on ALL `% 1.0` modulo wraps (`hover_lift`, `shimmer_bar`, `clip_fill`, `clipped_rise`, `halo_ripple`, `rise_loop`, `flow_links`).
- **`evalGroupState`:** Nullish coalescing (`??`) everywhere (`hover_lift ?? -0.026`, `tilt_rot ?? 0.025`, `breath ?? ...`), full `grounded` clamps, attached `parent_group` lock, `enter_from === 'none'` instant entrance, `backdrop`/`shadow_base`/`particles` branches, and `sc` card wave scale `1 + min(0.035, abs(lift) * 1.1) * wave` (exact match to `svg_animator.py`).
- **`computeGroupWorldMatrices`:** Composes `camera` × reversed parent chain pivot transforms × own pivot transform into `DOMMatrix` (passing `(st.rot * 180) / Math.PI` to `.rotateSelf(...)`!). Computes `worldByGroup` for ALL `visible !== false` groups (even when `al <= 0.02`, so selecting a delayed card at `t = 0s` still draws its selection box!), and builds `hitOrder` ONLY for `al > 0.02` layers (using individual drifted bboxes for `particles` and `+4` `hitPad` only inside `findHitLayerAtPoint`).
- **`applyCardWaveOrder(plan, order, stageBundle)`:** Recomputes `hover_idx` on all `role === 'card'` layers using `stageBundle.groups[g.name].pivot` identically to backend `_apply_card_wave_order`, so changing wave order updates the 60 FPS canvas immediately!

### 3.3 Frontend: `<SvgLiveStage>` Canvas Player (`frontend/src/components/SvgLiveStage.tsx`)
- **HiDPI Responsive Viewport:** Keeps container `aspectRatio: ${width} / ${height}` capped cleanly in viewport height (`max-h-[540px]` via `ResizeObserver`), sets backing buffer `effScale = Math.min(window.devicePixelRatio || 1, 1280 / Math.max(logicalW, logicalH))`, `canvas.width = Math.round(logicalW * effScale)`, `canvas.height = Math.round(logicalH * effScale)`, and calls `ctx.setTransform(effScale, 0, 0, effScale, 0, 0)`.
- **Playback & Scrubber Semantics:** Stores mutable playback/props in `ref`s so slider drags/hovers never restart `requestAnimationFrame`; clamps frame `dt <= 0.05` on tab refocus; maps scrubber `t` to `u = t === 0 ? 0 : (t >= duration ? 0.9999 : t / duration)` (never wrapping `duration` back to frame `0` on manual scrub!); guards every `drawImage` with `img.complete && img.naturalWidth > 0`.
- **Shadow & Scratch Clip Precision:** Applies `ctx.shadowColor = rgba(36, 64, 143, sh_a)` + `ctx.shadowOffsetY = shadowDy * fitScale * camSc * effScale` + `ctx.shadowBlur = 4 * effScale` ONLY on slots with `is_shadow_caster === true` (`shadow` reset immediately after!), while keeping `ctx.globalAlpha = al` (avoiding `al^2` double attenuation). Renders `clipped_rise` onto an offscreen scratch canvas in `viewBox` space via `destination-in` using `clip_sprite_id` (`globalCompositeOperation` reset safely) and copies with `e_al`.
- **Gestures & Vector Overlays:** Supports `wiggle`, `pulse`, `rise_loop`, `peek_y`, `twinkle`, `spin`, `pop_dot`, `clip_fill` (+ sheen), `wave_reveal` (bottom-left `scale(1, breath_sy)`), `shimmer_bar` (both wide typing pill using `rgb` luminance AND narrow sheen clipped inside bar), `stroke_draw` (`stroke_frac <= 0.005` skip + left-to-right clip wipe + finish pulse), `burst_ring` (stroked `"burst_<elem_i>"` sprite scaled `1 + 0.32 * easeOutCubic(bp)`), `halo_ripple` (`halo_bbox` + `halo_rgb`), and quadratic Bezier `_FLOW_LINKS` glowing dots.

### 3.4 Controlled Studio Sync (`LayerAnimationInspector.tsx` & `UnifiedStudio.tsx`)
- `UnifiedStudio` owns `activeChoreoPlan`, `originalChoreoPlan`, `svgStageBundle`, `selectedLayerKey` (default `'__scene__'` or first card, NEVER `null`—canvas empty-space clicks map `null → '__scene__'`), `hoveredLayerKey`, `stageViewMode ('live' | 'video')`, and `seekRequest`.
- `LayerAnimationInspector` receives controlled `plan` + `onPlanChange` cleanly (only initializing `newFlowFrom`/`To` when `originalPlan` or `stageBundle` resets, NEVER wiping them on slider drags), exposes Layer Panel `thumb_b64` thumbnails + `scrollIntoView` on external selection (without scrolling when clicking directly inside the list!), keeps **Render & Export Final Video** always enabled (NOT gated on `hasChanges`), and surfaces live export progress inside both the Stage & Inspector CTA until `executeRender` succeeds and switches to **`Final Rendered Video`** (`Show in Folder` & `Download Video` + `"Edit in Live Stage"` back button).
