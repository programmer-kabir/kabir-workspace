# SVG Layer Panel & Animation Inspector Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an interactive two-column **Layer Panel + Animation Panel** directly below the generated SVG video preview in UnifiedStudio, allowing users to inspect per-layer motions, jump the video playhead to any layer's timeline window, edit speeds/directions/spin/flow/camera/background controls, and trigger instant AI-free MP4 re-renders.

**Architecture:** Extend `desktop/svg_animator.py` to serialize semantic group choreography into UI-friendly `choreography_plan` JSON and expose an AI-free `recompile_svg_animation()` entry point wrapped by `POST /api/svg/recompile` in `desktop/server.py`. On the frontend, extract a clean `LayerAnimationInspector.tsx` component wired into `UnifiedStudio.tsx` below the `<video>` player with `videoRef` seek sync and cache-busted in-place MP4 replacement.

**Tech Stack:** Python 3.12 (PyCairo, Bottle WSGI, pytest), React 18 + TypeScript + Tailwind CSS + Lucide icons (`frontend/vite`).

**Spec:** [docs/superpowers/specs/2026-12-05-layer-animation-inspector-design.md](file:///C:/Users/CCAcademy/Desktop/kabir-workspace/RenderPy/docs/superpowers/specs/2026-12-05-layer-animation-inspector-design.md)

## Global Constraints

- Preserve full backward compatibility for existing `generate_svg_animation()` and `/api/svg/generate` callers; `choreography_plan` is additive.
- Never call Gemini LLM during `recompile_svg_animation()` or `POST /api/svg/recompile` (`model_used` returns `"inspector-edit"`).
- Clamp all numeric timings/amplitudes (`enter_start`, `enter_dur`, `zoom_amp`, `pan_x/y`, `spin_cycles`, `freq`, `amp`, `speed`) server-side so edits cannot produce invalid timings (`enter_delay + enter_dur >= 0.89`) or fail `_validate_script(code)`.
- Every recompiled `.py` script and rendered MP4 must use a fresh unique filename / `&v=<cacheKey>` cache buster so `<video>` reloads the updated animation reliably.
- Frontend changes must compile cleanly with `npm.cmd run build` (`tsc -b && vite build`), and backend changes must pass `.\.venv\Scripts\python -m pytest tests/ -v`.

## Review Focus

- **Classic preset safety:** Calling `generate_svg_animation(preset="cyber_neon")` does not run `_build_default_choreography`, so `choreography_plan` is omitted/`None`; frontend must hide or disable the inspector cleanly instead of reading `undefined.groups`.
- **Group order & `card_wave_order` consistency:** Changing `card_wave_order` (`right_to_left`, `left_to_right`, `center_out`, `simultaneous`) in the inspector and re-compiling must recompute `hover_idx` consistently across `card` layers without mutating `window` or `badge` layers.
- **Timing bounds clamping:** Submitting extreme slider values from UI/API (`enter_delay=0.85, enter_dur=0.40` or negative `freq`) must be clamped safely inside `recompile_svg_animation` before `_compile_choreography_script` runs so `_lifecycle(u, ...)` always completes entrance before `0.89` exit fade.
- **Unloaded `<video>` click-to-seek guard:** Clicking a layer timeline bar while the video element is still loading (`readyState < 1` or `isNaN(duration)`) must not throw a DOM exception.
- **Duplicate submission / stale cache on re-render:** Clicking `"Apply & Re-Render Video"` must lock against double clicks, keep `completedOutput` visible with an updating overlay, and bump `videoCacheKey` once the new `.mp4` completes.

---

### Task 1: Serialize `choreography_plan` in `desktop/svg_animator.py`

**Files:**
- Modify: `desktop/svg_animator.py:1082-1095` (add `_rgb01_to_hex`), `desktop/svg_animator.py:4480-4558` (add `_serialize_plan_for_ui` and attach `"choreography_plan"` in `generate_svg_animation`)
- Test: `tests/test_svg_animator.py`

**Interfaces:**
- Produces: `_rgb01_to_hex(rgb: Sequence[float]) -> str`
- Produces: `_serialize_plan_for_ui(plan: Dict[str, Any], parse_res: Dict[str, Any], duration: float) -> Dict[str, Any]`
- Produces in `generate_svg_animation(...)`: optional dict `"choreography_plan"` (present when `use_choreographer` is `True`, omitted/`None` for classic presets).

- [ ] **Step 1: Write failing unit tests for UI plan serialization and classic preset omission**

In `tests/test_svg_animator.py`:
```python
def test_generate_svg_animation_returns_ui_choreography_plan(monkeypatch):
    svg_text = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <rect width="800" height="450" fill="#eef2ff" />
        <rect x="200" y="90" width="400" height="270" rx="14" fill="#ffffff" />
        <rect x="230" y="140" width="120" height="100" rx="10" fill="#f59e0b" />
        <circle cx="110" cy="200" r="24" fill="#3b82f6" />
    </svg>
    """
    monkeypatch.setenv("GEMINI_API_KEY", "")
    res = generate_svg_animation(svg_text, preset="auto", duration=5.0, width=640, height=360, fps=24, api_key="")
    assert res["success"] is True
    cplan = res.get("choreography_plan")
    assert isinstance(cplan, dict)
    assert cplan["duration"] == 5.0
    assert isinstance(cplan["background"]["top_hex"], str) and cplan["background"]["top_hex"].startswith("#")
    assert len(cplan["groups"]) >= 2
    first_g = cplan["groups"][0]
    assert "label" in first_g and isinstance(first_g["label"], str)
    assert "color_hex" in first_g and first_g["color_hex"].startswith("#")
    assert "enter_start" in first_g and "enter_dur" in first_g and "enter_from" in first_g

    classic = generate_svg_animation(svg_text, preset="cyber_neon", duration=3.0, width=320, height=180, fps=24)
    assert classic["success"] is True
    assert classic.get("choreography_plan") is None
```

- [ ] **Step 2: Run test to verify it fails**

Run: `.\.venv\Scripts\python -m pytest tests/test_svg_animator.py::test_generate_svg_animation_returns_ui_choreography_plan -v`
Expected: FAIL because `res.get("choreography_plan")` is `None` for `"auto"`.

- [ ] **Step 3: Implement `_rgb01_to_hex` and `_serialize_plan_for_ui` in `desktop/svg_animator.py`**

Implement:
- `_rgb01_to_hex(rgb: Sequence[float]) -> str`: converts `(r, g, b)` floats in `[0, 1]` to `#rrggbb`.
- `_human_layer_label(group: Dict[str, Any], role_counters: Dict[str, int]) -> str`: maps internal names (`backdrop_blob`, `window_frame`, `window_header_left`, `control_row`, `card`/`grid_card_*`, `side_badge_*`, `floating_badge`, `emblem`, `orbital_*`) into clear readable labels like `"Backdrop Cloud"`, `"Window Frame"`, `"Card 1"`, `"Floating Badge 1"`, `"Center Emblem"`.
- `_serialize_plan_for_ui(plan: Dict[str, Any], parse_res: Dict[str, Any], duration: float) -> Dict[str, Any]`:
  - Returns `{ "duration": duration, "scene_summary": ..., "background": { "top_hex", "bottom_hex" }, "camera_motion": { "zoom_amp", "pan_x", "pan_y" }, "card_wave_order": ..., "flow_links": [...], "groups": [...] }`.
  - Each serialized group includes `name`, `label`, `role`, `color_hex`, `elements_count`, `enter_delay`, `enter_dur`, `enter_from`, `hover_idx`, `hover_lift`, `levitate_y`, `tilt_rot`, `spin_cycles`, `sway_x`, `breath`, `gestures` (dict of shallow copies `{kind, freq, amp, ...}`).
- Attach `"choreography_plan": serialized_plan` in `generate_svg_animation(...)` when `use_choreographer` is `True`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `.\.venv\Scripts\python -m pytest tests/test_svg_animator.py -v`
Expected: PASS including `test_generate_svg_animation_returns_ui_choreography_plan`.

---

### Task 2: Add `recompile_svg_animation()` & `POST /api/svg/recompile`

**Files:**
- Modify: `desktop/svg_animator.py:4515-4558` (add `recompile_svg_animation`)
- Modify: `desktop/server.py:225-245` (add `POST /api/svg/recompile`)
- Test: `tests/test_svg_animator.py`

**Interfaces:**
- Consumes: `_serialize_plan_for_ui`, `_build_default_choreography`, `_sanitize_choreography_plan`, `_compile_choreography_script`, `_validate_script`, `_hex_to_rgb01`
- Produces: `recompile_svg_animation(svg_content: str, choreography_plan: Dict[str, Any], duration: float = 5.0, width: int = 1920, height: int = 1080, fps: int = 30) -> Dict[str, Any]`
- Produces HTTP route: `POST /api/svg/recompile` accepting JSON `{ svg_content, choreography_plan, duration?, width?, height?, fps? }` and returning `{ success, script_path, code, metadata, elements_count, palette, viewBox, model_used: "inspector-edit", preset: "custom_ai", choreography_plan, choreography_summary }`.

- [ ] **Step 1: Write failing tests for AI-free recompile, clamping bounds, `card_wave_order`, and `/api/svg/recompile` WSGI route**

In `tests/test_svg_animator.py`:
```python
def test_recompile_svg_animation_applies_edits_without_ai_and_clamps(monkeypatch):
    from desktop.server import app
    import io, json

    svg_text = """
    <svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <rect width="800" height="450" fill="#eef2ff" />
        <rect x="200" y="90" width="400" height="270" rx="14" fill="#ffffff" />
        <rect x="230" y="130" width="100" height="100" rx="10" fill="#f59e0b" />
        <rect x="350" y="130" width="100" height="100" rx="10" fill="#3b82f6" />
        <rect x="470" y="130" width="100" height="100" rx="10" fill="#10b981" />
        <circle cx="110" cy="200" r="24" fill="#3b82f6" />
    </svg>
    """
    monkeypatch.setattr(svg_anim, "_call_gemini", lambda *a, **k: (_ for _ in ()).throw(AssertionError("LLM must not be called")))

    init_res = svg_anim.generate_svg_animation(svg_text, preset="auto", duration=5.0, width=480, height=270, fps=24, api_key="")
    patched = json.loads(json.dumps(init_res["choreography_plan"]))
    patched["background"] = {"top_hex": "#0f172a", "bottom_hex": "#1e293b"}
    patched["camera_motion"] = {"zoom_amp": 0.99, "pan_x": 0.02, "pan_y": 0.0}  # out of range zoom -> clamped
    patched["card_wave_order"] = "right_to_left"
    patched["flow_links"] = []
    # Extreme timing values on group 0 must clamp safely
    patched["groups"][0]["enter_delay"] = 0.86
    patched["groups"][0]["enter_dur"] = 0.50
    patched["groups"][-1]["enter_from"] = "bottom"
    patched["groups"][-1]["spin_cycles"] = 1.0

    re_body = json.dumps({
        "svg_content": svg_text,
        "choreography_plan": patched,
        "duration": 5.0,
        "width": 480,
        "height": 270,
        "fps": 24,
    }).encode("utf-8")
    env = {
        "REQUEST_METHOD": "POST",
        "PATH_INFO": "/api/svg/recompile",
        "CONTENT_TYPE": "application/json",
        "CONTENT_LENGTH": str(len(re_body)),
        "wsgi.input": io.BytesIO(re_body),
        "wsgi.errors": io.StringIO(),
    }
    captured = []
    out = json.loads(b"".join(app(env, lambda s, h, e=None: captured.append(s))))
    assert captured[0].startswith("200")
    assert out["success"] is True
    assert out["model_used"] == "inspector-edit"
    assert out["script_path"] != init_res["script_path"]
    assert "_FLOW_LINKS = []" in out["code"]
    assert "'enter_from': 'bottom'" in out["code"]
    assert "'zoom_amp': 0.12" in out["code"]  # clamped <= 0.12
    re_plan = out["choreography_plan"]
    assert re_plan["groups"][0]["enter_delay"] + re_plan["groups"][0]["enter_dur"] <= 0.885
```

- [ ] **Step 2: Run test to verify it fails**

Run: `.\.venv\Scripts\python -m pytest tests/test_svg_animator.py::test_recompile_svg_animation_applies_edits_without_ai_and_clamps -v`
Expected: FAIL with 404 from `/api/svg/recompile` or missing `recompile_svg_animation`.

- [ ] **Step 3: Implement `recompile_svg_animation` and `POST /api/svg/recompile`**

In `desktop/svg_animator.py`:
- Extract a shared helper `_finalize_choreography_response(parse_res, plan, used_model, effective_mode, prompt, duration, width, height, fps)` used by both `generate_svg_animation` and `recompile_svg_animation` (avoiding duplicated script validation, unique `.py` writing, `RenderPyBridge().inspect_script`, and serialization code).
- Implement `recompile_svg_animation(svg_content: str, choreography_plan: Dict[str, Any], duration: float = 5.0, width: int = 1920, height: int = 1080, fps: int = 30) -> Dict[str, Any]`:
  - Calls `parse_svg_document(svg_content)` and `_build_default_choreography(parse_res)`.
  - Merges UI-edited `background` (`top_hex`/`bottom_hex` via `_hex_to_rgb01`), clamped `camera_motion` (`zoom_amp` `[0.0, 0.12]`, `pan_x/y` `[-0.06, 0.06]`), `flow_links` (validating `from`/`to` belong to existing group names and clamping `speed` `[0.3, 4.0]`), per-group fields matched by `g["name"]` (`enter_delay` `[0.0, 0.72]`, `enter_dur` `[0.05, 0.40]` ensuring `enter_delay + enter_dur <= 0.86`, `enter_from` in allowed directions, `hover_lift`, `levitate_y`, `tilt_rot`, `spin_cycles` rounded integer `[0, 3]`, `sway_x`, `breath`, and `gestures` `kind`/`freq` `[0.3, 4.0]`/`amp` `[0.0, 0.16]`).
  - Re-orders `hover_idx` on `card` groups cleanly if `card_wave_order` (`left_to_right`, `right_to_left`, `center_out`, `simultaneous`) is specified.
  - Passes merged plan through `_sanitize_choreography_plan(parse_res, plan)` and returns `_finalize_choreography_response(..., used_model="inspector-edit", effective_mode="custom_ai", ...)`.

In `desktop/server.py`:
- Register `@app.post("/api/svg/recompile")` reading JSON body and calling `recompile_svg_animation(...)`; return HTTP `400` if `svg_content` or `choreography_plan` is missing or compilation returns `success=False`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `.\.venv\Scripts\python -m pytest tests/test_svg_animator.py -v`
Expected: PASS including `test_recompile_svg_animation_applies_edits_without_ai_and_clamps`.

---

### Task 3: Add TypeScript Types & `recompile_svg_animation` to `frontend/src/services/api.ts`

**Files:**
- Modify: `frontend/src/services/api.ts:60-72` & `frontend/src/services/api.ts:310-360`

**Interfaces:**
- Produces exported interfaces: `ChoreoGestureSpec`, `ChoreoLayerGroup`, `ChoreoFlowLink`, `CameraMotionConfig`, `ChoreographyPlan`
- Updates `generate_svg_animation(...)` return type with `choreography_plan?: ChoreographyPlan`
- Produces `studioApi.recompile_svg_animation(params: { svg_content: string; choreography_plan: ChoreographyPlan; duration?: number; width?: number; height?: number; fps?: number })`

- [ ] **Step 1: Add `ChoreographyPlan` interfaces and `recompile_svg_animation` method to `frontend/src/services/api.ts`**

Add clean exported interfaces matching exact backend keys from `_serialize_plan_for_ui`, add optional `choreography_plan?: ChoreographyPlan` on `generate_svg_animation`, and implement `recompile_svg_animation(...)` posting to `${API_BASE}/svg/recompile` via `safeJsonFetch`.

- [ ] **Step 2: Run TypeScript build check**

Run: `Set-Location frontend ; npm.cmd run build`
Expected: Exit `0` with zero TypeScript errors.

---

### Task 4: Build `LayerAnimationInspector.tsx` (Left Layer Panel + Right Animation Panel)

**Files:**
- Create: `frontend/src/components/LayerAnimationInspector.tsx`

**Interfaces:**
- Consumes: `ChoreographyPlan`, `ChoreoLayerGroup` from `../services/api`
- Produces: `export default function LayerAnimationInspector({ plan, duration, videoRef, isReRendering, onApplyReRender }: LayerAnimationInspectorProps)`

- [ ] **Step 1: Scaffold `LayerAnimationInspector.tsx` with local draft state, dirty tracking, and video seek helper**

Maintain `draftPlan` synced cleanly whenever incoming `plan` reference changes, `selectedKey` (`"__scene__"` | `"__flow__"` | group `name`), and `hasChanges` computed against `plan`. Implement `seekVideo(timeSec: number)` checking `videoRef.current` safely (`if (!el || !Number.isFinite(el.duration) || el.readyState < 1) return; el.currentTime = Math.max(0, Math.min(el.duration, timeSec));`).

- [ ] **Step 2: Implement Left Column (`Layer Panel`)**

Render:
- Header (`Layers & Motion Map` + layer count pill).
- Top pinned items: `Scene, Camera & Theme` (`background` swatch preview + `zoom_amp` pill) and `Data Flow Beams` (`flow_links.length` count badge).
- Scrollable list of `draftPlan.groups` sorted visually cleanly, each button displaying: `color_hex` swatch dot, readable `label`, `role` badge (`Card`, `Badge`, `Emblem`, `Window`, `Control`), mini motion tags (`Slide`, `Spin`, `Wiggle`), and modified highlight ring when edited.

- [ ] **Step 3: Implement Right Column (`Animation Panel`)**

Render contextual detail view for `selectedKey`:
- **Timeline Strip (`0.0s` → `duration`):** Horizontal proportional track displaying `Enter` (`enter_start`..`enter_start + enter_dur`), `Loop / Wave`, and `Exit` (`0.89–1.0u`). Clicking a bar segment or `"Jump Video to {sec}s"` calls `seekVideo(...)`.
- **Scene & Camera Editor (`__scene__`):** Top/Bottom color inputs (`#rrggbb`), `Camera Zoom (%)` slider (`0`–`12%`), `Pan X / Pan Y` sliders (`-6%`..`+6%`), and `Card Wave Order` dropdown (`Left → Right`, `Right → Left`, `Center Out`, `All Together`).
- **Flow Links Editor (`__flow__`):** Global toggle (`Flow Beams Enabled`) + per-link `from → to` summary rows with speed slider (`0.3x`–`4.0x`).
- **Layer Editor (`group`):**
  - `Entrance Direction` select (`zoom`, `left`, `right`, `top`, `bottom`)
  - `Entrance Timing`: `Start (s)` slider & `Smoothness / Duration (s)` slider (auto-clamping `enter_start + enter_dur <= 0.86`)
  - `Float / Lift`: `Hover Lift` / `Levitate Y` slider, `360° Spin` toggle (`0` vs `1` cycle), `Sway X`, and `Breath Pulse` sliders
  - `Inner Icon Gesture` (if `Object.keys(group.gestures)` non-empty or editable): `Mode` (`wiggle`, `pulse`, `twinkle`, `none`), `Speed (Hz)` slider (`0.4`–`3.5`), and `Amount` slider (`0.005`–`0.12`).
- Footer bar with `"Reset"` and `"Apply & Re-Render Video"` buttons (disabled cleanly when `!hasChanges || isReRendering`).

- [ ] **Step 4: Run frontend build to verify zero TypeScript/Vite issues**

Run: `Set-Location frontend ; npm.cmd run build`
Expected: Exit `0`.

---

### Task 5: Wire `LayerAnimationInspector` + AI-Free Re-Render into `UnifiedStudio.tsx`

**Files:**
- Modify: `frontend/src/components/UnifiedStudio.tsx:280-520` & `frontend/src/components/UnifiedStudio.tsx:1290-1373`

**Interfaces:**
- Consumes: `LayerAnimationInspector`, `studioApi.recompile_svg_animation`, `ChoreographyPlan`

- [ ] **Step 1: Add state + `videoRef` + `handleInspectorReRender` in `UnifiedStudio.tsx`**

- Add `videoRef = useRef<HTMLVideoElement | null>(null)`, `svgChoreographyPlan`, `activeSvgSource`, and `isReRenderingFromInspector`.
- In `handleGenerateVideo()` SVG branch (`svgRes.success`): store `setActiveSvgSource(svgContent)` and `setSvgChoreographyPlan(svgRes.choreography_plan || null)`. Reset `svgChoreographyPlan` when uploading a new SVG, choosing a classic non-choreographed preset without a plan, or clicking `"Create Another"`.
- Implement `handleInspectorReRender(editedPlan: ChoreographyPlan)`:
  - Sets `isReRenderingFromInspector = true`, clears `renderError`.
  - Calls `studioApi.recompile_svg_animation({ svg_content: activeSvgSource, choreography_plan: editedPlan, duration, width, height, fps })`.
  - Updates `lastUsedModel` (`res.model_used`), `svgChoreographyPlan` (`res.choreography_plan || editedPlan`), updates `scriptMeta`, and runs `executeRender(res.script_path)` WITHOUT clearing `completedOutput` so the `<video>` player stays visible with a compact `"Re-rendering with updated settings..."` overlay until the fresh MP4 lands and bumps `videoCacheKey`.

- [ ] **Step 2: Mount `<LayerAnimationInspector>` below the `<video>` box**

Inside the `{creationMode !== 'icon_animator' && completedOutput && (...)}` card, attach `ref={videoRef}` on `<video>` and render `<LayerAnimationInspector>` cleanly right underneath the action row whenever `creationMode === 'svg' && svgChoreographyPlan`.

- [ ] **Step 3: Full Verification (Tests + Production Build + Live E2E UI)**

- Run full backend tests: `.\.venv\Scripts\python -m pytest tests/ -v` -> expect all tests pass (`0` failures).
- Run production frontend build: `Set-Location frontend ; npm.cmd run build` -> expect exit `0`.
- Restart live `desktop/server.py` daemon and verify in live browser on `http://127.0.0.1:5000/`:
  1. Generate `2d animation.svg` / `SaaS Cloud Drive` -> confirm `<LayerAnimationInspector>` appears below `<video>` with readable layers (`Folder Card 1..3`, `Cloud Emblem`, etc.).
  2. Click a layer & seek timestamp -> confirm video playhead jumps smoothly.
  3. Toggle spin / adjust smoothness / change background -> click **Apply & Re-Render Video** -> confirm `/api/svg/recompile` (`200`, `model_used: "inspector-edit"`, zero Gemini call), updated MP4 renders and replaces `<video>` cleanly.
