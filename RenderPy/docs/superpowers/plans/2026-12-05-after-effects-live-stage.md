# After Effects-Style Live Interactive Stage & Visual Layer Picker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a real-time **60 FPS After Effects-style HTML5 Canvas Live Stage** where hovering or clicking directly on SVG cards/icons selects & highlights them in the Layer Panel, every animation tweak updates live at `0 ms` wait, and a single final `"Render & Export Final Video"` button renders the finished HD/4K MP4/WebM once.

**Architecture:** `desktop/svg_animator.py` emits `stage_bundle` (lightweight PyCairo pre-rendered transparent PNG sprites grouped into z-ordered `draw_slots`, `56x56` thumbnails, opaque `"clip_<cf>"` silhouettes, outline `"burst_<elem_i>"` sprites, `halo_bbox`/`halo_rgb`, and individual `particles` slots) on `/api/svg/generate`, while omitting it on `/api/svg/recompile`. Frontend `choreoEngine.ts` mirrors exact Python math using positive modulo (`posMod`), nullish (`??`) semantics, degrees-converted `DOMMatrix` chains, and reverse-order inverted hit-testing; `SvgLiveStage.tsx` renders 60 FPS canvas visuals & screen-space AE selection outlines; `UnifiedStudio.tsx` shares a single controlled `activeChoreoPlan` across `SvgLiveStage` and `LayerAnimationInspector`.

**Tech Stack:** Python 3.12 (PyCairo, Bottle WSGI, pytest), React 18 + TypeScript + HTML5 Canvas 2D (`DOMMatrix`) + Lucide icons (`frontend/vite`).

**Spec:** [docs/superpowers/specs/2026-12-05-after-effects-live-stage-design.md](file:///C:/Users/CCAcademy/Desktop/kabir-workspace/RenderPy/docs/superpowers/specs/2026-12-05-after-effects-live-stage-design.md)

## Global Constraints

- Emit `"phase": round(float(g.get("phase", 0.0)), 3)` inside `_serialize_plan_for_ui` and preserve `"phase"` in `recompile_svg_animation` so multi-badge oscillations match PyCairo frame-for-frame.
- Build `stage_bundle` **after** `_validate_script` fallback succeeds (`include_sprites=True` in `generate_svg_animation`, `include_sprites=False` in `recompile_svg_animation`).
- Never clamp sprite raster scale `>= 1.0` from below (prevent multi-thousand-pixel surfaces on `1920x1080`/`4K` viewBoxes); pad strokes cleanly using `max(6.0, max_stroke_with_visible_alpha * 1.5)`.
- Every modulo `% 1.0` wrap in `choreoEngine.ts` and `SvgLiveStage.tsx` MUST use `posMod(x, 1)` (`((x % 1) + 1) % 1`), every `DOMMatrix.rotateSelf(...)` MUST receive degrees `(rad * 180) / Math.PI`, and drop shadows MUST multiply `shadowOffsetY` by `fitScale * camSc * effScale` and reset `shadowColor`/`shadowOffsetY` immediately after slot `0`.
- Export CTA button MUST stay enabled when `!hasChanges` so users can export initial live stage immediately without first modifying sliders.
- Backend tests pass `.\.venv\Scripts\python -m pytest tests/ -v`; frontend compiles cleanly with `npm.cmd run build` (`tsc -b && vite build`).

## Review Focus

- **Negative Euclidean modulo parity:** At `u = 0.0..0.35`, `posMod(u * 1.25 - 0.28 - idx * 0.115, 1.0)` and `posMod(u * freq + phase * 0.13, 1.0)` must match Python `abs` / `% 1.0` cleanly without negative-phase jump glitches.
- **Drop shadow fidelity on complex cards:** Only `is_shadow_caster` (`pos_in_grp === 0` with fill alpha `> 0.005`) casts shadows; inner folder/image icons and non-shadow layers never cast shadows, and `globalAlpha` is never squared inside `shadowColor`.
- **Consecutive static-slot z-order & `particles` hit-testing:** Interleaved static + gesture elements emit ordered slots (`static`, `elem`, `static`), `particles` elements emit separate individual slots (`p_<ei>`) tested individually instead of via huge union bounding box, and clicking nested `Card 1` inside `Main Window` selects `Card 1` reliably across parent slides/rotations.
- **Controlled React slider stability & `Card Wave Order` updates:** Changing any slider does NOT reset `Add Particle Beam` dropdowns or `selectedKey`; changing `Card Wave Lift / Order` recomputes `hover_idx` on `activeChoreoPlan` in TS via `stageBundle.groups[name].pivot` so Live Stage reflects `right_to_left` / `center_out` / `simultaneous` / `off` immediately.
- **`9:16` Shorts & HiDPI scaling:** Backing buffer computes `effScale = Math.min(dpr, 1280 / Math.max(logicalW, logicalH))` and constrains container height cleanly (`max-h-[540px]`) without clipping or zooming canvas transforms.

---

### Task 1: Serialize `phase` + PyCairo Sprite & `stage_bundle` Generator (`desktop/svg_animator.py`)

**Files:**
- Modify: `desktop/svg_animator.py:1203-1240` (emit `phase` in `_serialize_plan_for_ui`)
- Modify: `desktop/svg_animator.py:2790-2850` (add `_render_elements_sprite_png`, `_render_silhouette_mask_png`, `_render_burst_outline_png`, and `_build_stage_bundle`)
- Modify: `desktop/svg_animator.py:4780-4960` (preserve `phase` in `recompile_svg_animation`, pass `include_sprites` in `_finalize_choreography_response` after `_validate_script` fallback)
- Test: `tests/test_svg_animator.py`

**Interfaces:**
- Consumes: `_draw_cairo_element_direct`, `_union_bbox`
- Produces: `_build_stage_bundle(parse_res: Dict[str, Any], plan: Dict[str, Any]) -> Dict[str, Any]`
- Updates `generate_svg_animation(...)` response with `"stage_bundle": Dict[str, Any]`, while `recompile_svg_animation(...)` sets `"stage_bundle": None`.

- [ ] **Step 1: Write failing unit tests for `stage_bundle`, `phase`, interleaved z-order slots, `is_shadow_caster`, `particles` individual slots, opaque `clip_masks` in `sprites`, and `recompile` omission**

In `tests/test_svg_animator.py`:
```python
def test_generate_svg_animation_builds_stage_bundle_and_recompile_skips_it(monkeypatch):
    svg_text = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <rect width="800" height="450" fill="#eef2ff" />
        <rect x="200" y="90" width="400" height="270" rx="14" fill="#ffffff" />
        <rect x="230" y="130" width="100" height="100" rx="10" fill="#f1f5f9" />
        <rect x="255" y="155" width="50" height="40" rx="6" fill="#f59e0b" />
        <rect x="650" y="160" width="80" height="80" rx="14" fill="#ffffff" />
        <path d="M675,205 C675,190 705,190 705,205 Z" fill="#3b82f6" />
        <path d="M685,202 L690,192 L695,202 Z" fill="#ffffff" />
        <circle cx="90" cy="80" r="5" fill="#93c5fd" />
        <circle cx="710" cy="370" r="6" fill="#93c5fd" />
    </svg>
    """
    monkeypatch.setenv("GEMINI_API_KEY", "")
    res = generate_svg_animation(svg_text, preset="auto", duration=5.0, width=640, height=360, fps=24, api_key="")
    assert res["success"] is True
    assert all("phase" in g for g in res["choreography_plan"]["groups"])

    sb = res.get("stage_bundle")
    assert isinstance(sb, dict)
    assert len(sb["fit_viewBox"]) == 4
    assert sb["group_order"] == [g["name"] for g in res["choreography_plan"]["groups"]]
    assert set(sb["groups"].keys()) == set(sb["group_order"])

    for g in res["choreography_plan"]["groups"]:
        gmeta = sb["groups"][g["name"]]
        assert len(gmeta["bbox"]) == 4 and len(gmeta["pivot"]) == 2
        assert len(gmeta["halo_bbox"]) == 4 and len(gmeta["halo_rgb"]) == 3
        assert isinstance(gmeta["thumb_b64"], str) and len(gmeta["thumb_b64"]) > 40
        assert len(gmeta["draw_slots"]) >= 1
        if g["role"] == "card":
            assert gmeta["draw_slots"][0].get("is_shadow_caster") is True
        for slot in gmeta["draw_slots"]:
            sp = sb["sprites"][slot["sprite_id"]]
            assert sp["px_w"] >= 2 and sp["px_h"] >= 2
            assert len(sp["png_b64"]) > 40
            if slot.get("clip_sprite_id"):
                assert slot["clip_sprite_id"] in sb["sprites"]
                assert len(slot["clip_bbox"]) == 4

    re_res = recompile_svg_animation(svg_text, res["choreography_plan"], duration=5.0, width=640, height=360, fps=24)
    assert re_res["success"] is True
    assert re_res.get("stage_bundle") is None
```

- [ ] **Step 2: Run test to verify it fails**

Run: `.\.venv\Scripts\python -m pytest tests/test_svg_animator.py::test_generate_svg_animation_builds_stage_bundle_and_recompile_skips_it -v`
Expected: FAIL because `"phase"` and `"stage_bundle"` are missing.

- [ ] **Step 3: Implement `phase` serialization and `_build_stage_bundle` in `desktop/svg_animator.py`**

Implement:
1. `_serialize_plan_for_ui`: add `"phase": round(float(g.get("phase", 0.0)), 3)`; preserve `"phase"` in `recompile_svg_animation`.
2. `_trace_calls_on_cairo(cr, el)` shared between `_draw_cairo_element_direct`, `_render_silhouette_mask_png` (solid `(1,1,1,1)` fill mask `"clip_<cf>"`), and `_render_burst_outline_png` (stroked outline `"burst_<elem_i>"` using element RGB + rounded caps).
3. `_render_elements_sprite_png(elements, elem_indices, pad=6.0, max_dim=440)`:
   - Guards `if not elem_indices: return None`.
   - Computes union `bbox`, finds `max_sw = max((float(elements[i].get("stroke_width", 1.5)) for i in elem_indices if elements[i].get("stroke_color", (0,0,0,0))[3] > 0.005), default=0.0)`.
   - `eff_pad = max(pad, max_sw * 1.5)`; `sx = bx1 - eff_pad`, `sy = by1 - eff_pad`, `sw = max(2.0, (bx2 - bx1) + 2*eff_pad)`, `sh = max(2.0, (by2 - by1) + 2*eff_pad)`.
   - Adaptive scale `sc = min(max_dim / max(sw, sh), 6.0 if max(sw, sh) < 128.0 else 4.0)` (never clamped `>= 1.0` from below!). Compute `px_w = max(2, int(round(sw * sc)))`, `px_h = max(2, int(round(sh * sc)))`; draw with `cr.scale(px_w / sw, px_h / sh); cr.translate(-sx, -sy)`.
4. `_build_stage_bundle(parse_res, plan)`:
   - Adaptive `max_dim = 440 if len(groups) <= 22 else 300`.
   - Builds `56x56` centered `thumb_b64` per group.
   - Records `halo_bbox` & `halo_rgb` from `elements[elems[0]]`.
   - Emits `"draw_slots"`:
     - If `role == "particles"`: each `ei` as `{ "kind": "particle", "elem_i": ei, "p_idx": pos, "sprite_id": f"p_{ei}", "bbox": list(elements[ei]["bbox"]) }`.
     - Else: iterate `pos, ei` in `enumerate(elems)`:
       - First check if element `ei` is animated (`str(ei) in gestures`) OR is `pos == 0 and (g.get("shadow") or role == "card")` -> flush any prior `static_run` batch, emit isolated slot (`is_shadow_caster` boolean cleanly set when `pos == 0 and elements[ei].get("fill_color", (0,0,0,0))[3] > 0.005`, plus `clip_<cf>` / `burst_<ei>` rendered on demand).
       - Otherwise append `ei` to `static_run`, flushing at boundaries & end to preserve exact z-order!
5. Update `_finalize_choreography_response(..., include_sprites: bool = False)` so `_validate_script(code)` runs FIRST; build `"stage_bundle": _build_stage_bundle(parse_res, final_plan) if include_sprites else None` using `final_plan` (`fallback_plan` if fallback ran).

- [ ] **Step 4: Run tests to verify pass**

Run: `.\.venv\Scripts\python -m pytest tests/test_svg_animator.py -v`
Expected: PASS including `test_generate_svg_animation_builds_stage_bundle_and_recompile_skips_it`.

---

### Task 2: Expand Frontend API Types (`frontend/src/services/api.ts`)

**Files:**
- Modify: `frontend/src/services/api.ts`

**Interfaces:**
- Update `ChoreoGestureSpec` with `hold_until?: number`, `min_frac?: number`, `max_frac?: number`.
- Update `ChoreoLayerGroup` with `phase?: number`.
- Export `StageSpriteAsset`, `StageDrawSlot`, `StageGroupMeta`, `StageBundle`.
- Add `stage_bundle?: StageBundle | null` to `SvgGenerationResponse`.

- [ ] **Step 1: Add Stage Bundle & missing gesture fields in `frontend/src/services/api.ts`**

Ensure exact field names match backend serialization (`is_shadow_caster?: boolean`, `clip_sprite_id?: string | null`, `clip_bbox?: number[]`, `burst_sprite_id?: string | null`, `p_idx?: number`, `halo_bbox`, `halo_rgb`, `thumb_b64`).

- [ ] **Step 2: Run TypeScript build**

Run: `Set-Location frontend ; npm.cmd run build`
Expected: Exit `0`.

---

### Task 3: Parity-Verified Live Choreography Math Engine (`frontend/src/utils/choreoEngine.ts`)

**Files:**
- Create: `frontend/src/utils/choreoEngine.ts`

**Interfaces:**
- Produces: `posMod`, `evalCameraState`, `evalGroupState`, `applyCardWaveOrder`, `computeGroupWorldMatrices`, `findHitLayerAtPoint`.

- [ ] **Step 1: Implement `frontend/src/utils/choreoEngine.ts` with `posMod`, `??`, `DOMMatrix` degree conversion, and individual `particles` hit-testing**

Exact guarantees:
- `posMod(x, m = 1)`: `((x % m) + m) % m`.
- `evalGroupState`: replicates all PyCairo branches (`visible === false`, `backdrop` with `?? 0.025`, `shadow_base`, `particles`, attached `parent_group && (role === 'chassis' || (role === 'header' && delay <= 0.001))`, `mascot_`/`orbital_` `min_sc = 0.80`, `enter_from === 'none'`, `bob_y` grounded clamp `[-0.002, 0.002]`, slides `0.24 * fw/fh`, `tilt_rot` + `spin_cycles`, `breath`, and `card` `hover_lift ?? -0.026` using `posMod`).
- `applyCardWaveOrder(plan, order, stageBundle)`: updates `card_wave_order`, re-sorts `role === 'card'` groups by `stageBundle.groups[name].pivot` identically to backend `_apply_card_wave_order`, sets `hover_idx` cleanly, and zeroes/restores `hover_lift` for `'off'` vs active modes.
- `computeGroupWorldMatrices`: composes `DOMMatrix` using `(rot * 180) / Math.PI`, stores `worldByGroup` for ALL `visible !== false` groups (so selection overlays work even at `al === 0`), and pushes interactive hit-entries (`al > 0.02`) into `hitOrder` (checking individual drifted bboxes for `role === 'particles'`, and applying `hitPad = 4` only inside `findHitLayerAtPoint`). Guards matrix inversion (`Math.abs(det) > 1e-8`).

- [ ] **Step 2: Run TypeScript build + Python-vs-TS numerical verification**

Compile `choreoEngine.ts` (`npx tsc` / temporary Node check against Python `desktop/svg_animator.py` `_eval_group_state`) at `u = 0.0, 0.15, 0.45, 0.72, 0.96` across card, badge, backdrop (`phase = 1.4`), grounded window, and wave-off cases (`max error < 1e-5`), then clean up temporary script if any.

---

### Task 4: Build `<SvgLiveStage>` Interactive Canvas Player (`frontend/src/components/SvgLiveStage.tsx`)

**Files:**
- Create: `frontend/src/components/SvgLiveStage.tsx`

**Interfaces:**
- Produces: `export default function SvgLiveStage({ plan, stageBundle, duration, width, height, selectedKey, hoveredLayerKey, seekRequest, isExportingFinal, exportProgress, hasExportedVideo, onSelectLayer, onHoverLayer, onExportFinalMp4, onSwitchToVideo }: SvgLiveStageProps)`

- [ ] **Step 1: Implement Image preloader, `ResizeObserver` backing-store sizing (`effScale`), and `rAF` ref-stabilized loop**

- Compute `effScale = Math.min(window.devicePixelRatio || 1, 1280 / Math.max(logicalW, logicalH))` cleanly on container resize (bounded `max-h-[540px]` so `9:16` Shorts stays visible).
- Store `plan`, `selectedKey`, `hoveredLayerKey`, `duration`, `isLooping` in refs inside `rAF` loop (clamping `dt <= 0.05` on tab switch) and trigger instant single-frame redraw via `useEffect` whenever paused and any prop changes.
- Scrubber `u` calculation: `const u = t <= 0 ? 0 : (t >= dur ? 0.9999 : t / dur);` (playback wrap: `setCurrentTime((next) => next >= dur ? (isLooping ? next % dur : dur) : next)`).
- Guard every `ctx.drawImage` with `img.complete && img.naturalWidth > 0`.

- [ ] **Step 2: Implement pixel-accurate Canvas renderer (`shadows`, `halo_ripple`, `clipped_rise` scratch canvas, `shimmer_bar`, `burst_ring`, `flow_links`, and AE selection overlays)**

- Slot 0 Shadow (`slot.is_shadow_caster && (g.shadow || st.wave > 0.08)`): set `shadowColor = rgba(36, 64, 143, sh_a)`, `shadowOffsetY = shadowDy * fitScale * camSc * effScale`, `shadowBlur = 4 * effScale` with `ctx.globalAlpha = al`, draw slot, then immediately clear shadow (`ctx.shadowColor = 'transparent'; ctx.shadowOffsetY = 0; ctx.shadowBlur = 0;`).
- `particles` slots: animate individual `dx, dy, da` using `posMod` and `slot.p_idx * 1.15`.
- `clipped_rise`: render sliding arrow onto reusable scratch `<canvas>` (scaled cleanly) at `globalAlpha = 1.0`, mask with `destination-in` using `clip_sprite_id` + `slot.clip_bbox` tolerances, reset `globalCompositeOperation = 'source-over'`, blit onto main canvas cleanly.
- `shimmer_bar`: render both wide placeholder typing bar (`bw >= bh * 3.2 && bh >= 16`) using `slot.rgb` luminance AND narrow sheen gradient clipped inside `slot.bbox`.
- `wave_reveal` & `clip_fill` & `stroke_draw` (`stroke_frac <= 0.005` hide + completion pulse) & `burst_ring` (`burst_<elem_i>` sprite scaled `1 + 0.32 * easeOutCubic(bp)`).
- Screen-space AE bounding outlines for `hoveredLayerKey` (dashed) and `selectedKey` (crisp sky-blue + 4 corner handles + clamped floating pill label `x >= 4, y >= 4`).

- [ ] **Step 3: Wire Canvas mouse hit-testing & transport/export bar**

- Mouse move/click invokes `findHitLayerAtPoint`; clicking empty background calls `onSelectLayer('__scene__')`.
- Transport bar displays Play/Pause, Restart, timestamp readout, timeline scrubber, Loop toggle, hover layer pill, `Final Video` tab button when `hasExportedVideo` is true, and prominent **`Render & Export Final Video`** button (showing live `%` progress when `isExportingFinal` is active).

- [ ] **Step 4: Run frontend build**

Run: `Set-Location frontend ; npm.cmd run build`
Expected: Exit `0`.

---

### Task 5: Upgrade `LayerAnimationInspector.tsx` to Controlled Sync + Thumbnails + Wave-Order Sync

**Files:**
- Modify: `frontend/src/components/LayerAnimationInspector.tsx`

- [ ] **Step 1: Convert `LayerAnimationInspector` to controlled `plan` + `originalPlan` + `onPlanChange` + bi-directional Canvas hover/select sync**

- Remove internal `draftPlan` copy & `videoRef`-only seeking; receive `plan`, `originalPlan`, `stageBundle`, `selectedKey`, `hoveredLayerKey`, `selectionSource ('list' | 'canvas')`, `onPlanChange`, `onSelectKey`, `onHoverLayer`, `onSeekTime`, `onExportFinal`, `hasExportedVideo`, `isReRendering`, `exportProgress`.
- Wire `applyCardWaveOrder(plan, order, stageBundle)` inside `handleCardWaveOrderChange` so changing `Left to Right` / `Right to Left` / `Center Out` / `Simultaneous` / `Off` immediately updates card `hover_idx` on Live Stage!
- Add `rowRefs` map that scrolls ONLY when `selectionSource === 'canvas'`.
- Render `stageBundle?.groups[grp.name]?.thumb_b64` `28x28` preview thumbnails in each layer row + `onMouseEnter`/`onMouseLeave` Canvas hover sync.
- Keep `Reset` disabled by `!hasChanges || isReRendering`, while **`Render & Export Final Video`** (or **`Re-Render Final Video`**) is gated ONLY by `isReRendering`!
- Only re-init `newFlowFrom`/`To` when `stageBundle` or `originalPlan` identity resets cleanly (never on slider changes).

- [ ] **Step 2: Run frontend build**

Run: `Set-Location frontend ; npm.cmd run build`
Expected: Exit `0`.

---

### Task 6: Wire Live Stage Workspace & Final Export Flow in `UnifiedStudio.tsx` & Verify Live E2E

**Files:**
- Modify: `frontend/src/components/UnifiedStudio.tsx`

- [ ] **Step 1: Integrate `<SvgLiveStage>`, `<LayerAnimationInspector>`, view switcher (`Live Stage` vs `Final Rendered Video`), and full cleanup lifecycle**

- Own `activeChoreoPlan`, `originalChoreoPlan`, `svgStageBundle`, `selectedLayerKey`, `selectionSource`, `hoveredLayerKey`, `stageViewMode ('live' | 'video')`, `seekRequest`, `videoRef` cleanly.
- Clear all stage/plan state on `handleLoadSampleSvg`, `handleSvgFileUpload`, `handleGenerateVideo`, and `"Create Another"`.
- In `handleGenerateVideo` SVG branch:
  - When `svgRes.choreography_plan && svgRes.stage_bundle` are present: open **`Live Interactive Stage`** immediately (`stageViewMode = 'live'`) without blocking on initial MP4 encode!
  - If `stage_bundle` is missing (classic fallback): run `executeRender(svgRes.script_path)` immediately as before.
- In `handleExportFinalVideo` (`"Render & Export Final Video"` CTA):
  - Calls `studioApi.recompile_svg_animation({ svg_content: activeSvgSource, choreography_plan: activeChoreoPlan, duration, width, height, fps })`, updates `lastUsedModel` (`inspector-edit`), runs `executeRender(reRes.script_path, { preserveVideo: true })`, and switches `setStageViewMode('video')` **only inside the render-success branch**.
- When `stageViewMode === 'live'` (`svgStageBundle && activeChoreoPlan`): show **`Live Interactive Stage (60 FPS)`** + `<LayerAnimationInspector>` right below; once a final video is rendered (`completedOutput`), display sleek mode tabs **`Live Interactive Stage (60 FPS)`** | **`Final Rendered Video`** so user can inspect final MP4 or jump back to edit any layer instantaneously!

- [ ] **Step 2: Full Verification (Pytest + Production Build + Live Chrome Canvas E2E)**

1. Run `.\.venv\Scripts\python -m pytest tests/ -v` → confirm 100% pass.
2. Run `Set-Location frontend ; npm.cmd run build` → confirm clean exit `0`.
3. Restart `desktop/server.py` daemon and run live Chrome browser verification on `http://127.0.0.1:5000/`:
   - Generate `SaaS Cloud Drive` → verify Live Stage (`<canvas>`) opens immediately without waiting for MP4 encode, displaying crisp thumbnails in Left Layer Panel (`Card 1`..`Card 6` yellow folder & blue image icons).
   - Hover & click directly on a visual card on `<canvas>` → verify blue AE selection outline renders around that card, Layer Panel highlights & scrolls to it smoothly, and right Animation Panel updates.
   - Change `Card Wave Lift / Order` to `Right to Left` then `Off (Static Cards)`, change background color, drag scrubber (`0s → 2.5s → 5.0s`) → confirm instant `0 ms` canvas updates with zero network calls during editing!
   - Click **`Render & Export Final Video`** once → verify single `/api/svg/recompile` (`200`, `inspector-edit`) + `/api/render/start` produces finished `1920x1080` MP4 playing smoothly inside **`Final Rendered Video`** view.
