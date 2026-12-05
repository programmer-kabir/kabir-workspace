# SVG Video Layer Panel & Animation Inspector Design

**Date:** 2026-12-05
**Status:** Design Approved by User Direction (No Product Code Written Yet)
**Scope:** SVG Vector Motion Studio (`UnifiedStudio.tsx` + `desktop/svg_animator.py` + `desktop/server.py`)

---

## 1. Intent & Why

Users generating animated SVG videos (such as `2d animation.svg` / File Manager icons & UI scenes) currently see only a finished `<video>` player inside [UnifiedStudio.tsx](file:///C:/Users/CCAcademy/Desktop/kabir-workspace/RenderPy/frontend/src/components/UnifiedStudio.tsx). Even though [desktop/svg_animator.py](file:///C:/Users/CCAcademy/Desktop/kabir-workspace/RenderPy/desktop/svg_animator.py) builds a structured per-layer choreography plan (`groups`, `gestures`, `flow_links`, `camera_motion`, `background`), that plan is hidden inside the generated Python script.

Adding a **Layer Panel + Animation Panel** directly underneath the generated video lets the user:
1. See every detected SVG part (Window, Search Bar, Folder 1..3, Image Card 1..3, Document Badge, Cloud Emblem, Flow Links, Camera/Background) in plain visual form without reading Python code.
2. Inspect exact animations applied to any layer (entrance timing, slide direction, wave order, icon wiggle/pulse speed, spin, float, particle beams) and click to **seek the `<video>` player** straight to that moment.
3. Directly adjust speeds, directions, spin, zoom, colors, or flow links inside the Animation Panel and click **Apply & Re-Render Video** to re-compile and re-render the MP4 in ~5–8s **without re-calling Gemini AI**.

---

## 2. Goals, Non-Goals, and Constraints

### Goals
- **Two-Panel Studio Drawer below `<video>`** in SVG Vector Motion mode (`creationMode === 'svg'`): Left **Layer Panel** + Right **Animation Panel** with timeline strip and click-to-seek sync to `videoRef`.
- **Human-readable labels & color swatches** derived automatically from layer `role`, index, and SVG element fill colors (e.g., `"Folder Card 1"`, `"Cloud Emblem"`, `"Search Bar"`).
- **Zero-AI Re-Render (`POST /api/svg/recompile`)**: Accepts `svg_content`, edited `choreography_plan`, and render settings (`duration`, `width`, `height`, `fps`), clamps/validates all parameters safely, generates a fresh uniquely named `.py` script, and renders a fresh MP4 with cache-busting (`&v=cacheKey`).
- **Safe Bounds & Fallbacks**: Every UI-editable numeric field is clamped server-side before script compilation; classic presets without a structured `choreography_plan` gracefully hide the inspector or show a read-only preset badge instead of failing.

### Non-Goals
- Full arbitrary vector path node editing or manual frame-by-frame Bezier keyframe curve drawing (that belongs to a separate vector editor; Layer + Animation Panel operates cleanly on RenderPy's semantic component groups and gesture parameters).
- Calling Gemini Vision AI during Apply & Re-Render (the user explicitly edits parameters themselves so previously generated choreography stays intact).

### Constraints
- Keep existing `generate_svg_animation()` API callers 100% backward-compatible (`choreography_plan` is additive).
- Keep `_validate_script(code)` passing cleanly after every user edit (`enter_dur > 0`, valid normalized timings, safe hex colors).
- Follow existing PyWebView + Bottle HTTP dual-mode pattern in [api.ts](file:///C:/Users/CCAcademy/Desktop/kabir-workspace/RenderPy/frontend/src/services/api.ts) (gracefully falling back via HTTP endpoints `/api/svg/generate` and `/api/svg/recompile`).

---

## 3. Approach Selection (Chosen with User)

Two approaches were evaluated:
- **Approach A (View-Only Inspector + Video Seek):** Expose read-only plan JSON and jump video timestamps on click. Fast to ship, but tuning folder wiggle or emblem spin still requires re-running full AI generation (~45s).
- **Approach B (Interactive Layer & Animation Inspector + Instant AI-Free Re-Render — CHOSEN):** Combines full visual inspection + click-to-seek **with** interactive controls (direction, speed/smoothness, spin, flow links, zoom/background) backed by a lightweight `/api/svg/recompile` endpoint that recompiles PyCairo directly from the stored SVG source + edited plan and triggers local MP4 rendering in seconds.

---

## 4. Architecture & Data Flow

### 4.1 Backend Additions (`desktop/svg_animator.py` & `desktop/server.py`)
1. **Plan Serialization Helper (`_serialize_plan_for_ui(plan, parse_res)`)**:
   - Attaches human-readable `label`, primary `color_hex` (sampled from first main shape element in `g["elements"]`), element count, and normalized UI fields (`background` hex colors alongside RGB floats, `camera_motion`, `card_wave_order`, `flow_links`, and clean per-group dicts including `enter_delay`, `enter_dur`, `enter_from`, `hover_idx`, `hover_lift`, `levitate_y`, `tilt_rot`, `spin_cycles`, `sway_x`, `breath`, `gestures`).
   - Returned cleanly as `"choreography_plan"` on `generate_svg_animation()` whenever `use_choreographer` is true.
2. **Re-Compile Entry Point (`recompile_svg_animation(svg_content, plan_patch, duration, width, height, fps)`)**:
   - Re-parses `svg_content` with `parse_svg_document(svg_content)` so underlying `_draw_elem_*` PyCairo functions are freshly built.
   - Merges edited `plan_patch` over `_build_default_choreography(parse_res)` (preserving valid element index assignments from `plan_patch["groups"]` matched by group `name`, applying clamped edits to `background`, `camera_motion`, `card_wave_order`, `flow_links`, per-group `enter_delay`, `enter_dur`, `enter_from`, `hover_lift`, `levitate_y`, `tilt_rot`, `spin_cycles`, `sway_x`, `breath`, and `gestures` `kind`/`freq`/`amp`).
   - Compiles `_compile_choreography_script(parse_res, sanitized_plan, duration, width, height, fps)`, runs `_validate_script(code)`, writes a unique hashed `.py` file under `renderpy_studio_uploads`, inspects metadata with `RenderPyBridge`, and returns the same response shape (`script_path`, `metadata`, `choreography_plan`, `model_used: "inspector-edit"`).
3. **Server Endpoint (`POST /api/svg/recompile`)** in [desktop/server.py](file:///C:/Users/CCAcademy/Desktop/kabir-workspace/RenderPy/desktop/server.py):
   - Validates `svg_content` and `choreography_plan`, invokes `recompile_svg_animation(...)`, and returns JSON (`200` / `400`).

### 4.2 Frontend Architecture (`frontend/src/`)
1. **API & Types ([frontend/src/services/api.ts](file:///C:/Users/CCAcademy/Desktop/kabir-workspace/RenderPy/frontend/src/services/api.ts))**:
   - Define TypeScript interfaces: `ChoreographyPlan`, `ChoreoLayerGroup`, `ChoreoGestureSpec`, `ChoreoFlowLink`, `CameraMotionConfig`.
   - Extend `generate_svg_animation()` return type with optional `choreography_plan?: ChoreographyPlan`.
   - Add `recompile_svg_animation(params: { svg_content; choreography_plan; duration; width; height; fps })`.
2. **Inspector Component (`frontend/src/components/LayerAnimationInspector.tsx`)**:
   - Receives `plan`, `duration`, `videoRef`, `isReRendering`, and callbacks `onApplyReRender(updatedPlan)` + `onSeekToTime(seconds)`.
   - **Left Column (`Layer Panel`)**:
     - Global `"Scene, Background & Camera"` entry + Flow Links summary entry + list of semantic layers (`plan.groups`) with role pill, fill swatch dot, motion summary badges (`Slide`, `Spin`, `Wiggle`), and dirty/modified dot when edited.
   - **Right Column (`Animation Panel`)**:
     - **Timeline Strip (`0.0s → duration`)**: Shows Entrance segment (`enter_start → enter_start + enter_dur`), active Wave/Idle/Loop span, and Exit fade (`0.89 * duration → duration`) proportionally across the bar. Clicking the bar or `"Jump Video Here"` calls `onSeekToTime(timeSec)`.
     - **Parameter Controls**:
       - *Global Scene & Camera*: Top/Bottom background hex pickers, `Zoom` slider (`0%–12%`), `Pan X / Pan Y`, `Card Wave Order` select (`left_to_right`, `right_to_left`, `center_out`, `simultaneous`).
       - *Flow Particles*: Toggle beams on/off or adjust particle `speed`.
       - *Selected Layer*: `Entrance Direction` select (`zoom`, `left`, `right`, `top`, `bottom`), `Entrance Start` & `Entrance Smoothness (Duration)` sliders, `Float Lift / Hover Lift`, `360° Spin` toggle (`0` or `1` cycle), `Sway X`, `Breath`, plus per-gesture controls (`Mode` `wiggle`/`pulse`/`twinkle`/`none`, `Frequency Hz`, `Amplitude`).
     - Footer bar with **Reset Edits** button and **Apply & Re-Render Video** CTA button.
3. **Studio Integration ([frontend/src/components/UnifiedStudio.tsx](file:///C:/Users/CCAcademy/Desktop/kabir-workspace/RenderPy/frontend/src/components/UnifiedStudio.tsx))**:
   - Attach `videoRef = useRef<HTMLVideoElement | null>(null)` to the `<video>` element.
   - Store `svgChoreographyPlan` and `activeSvgSource` (the exact SVG content submitted when generating) alongside `lastUsedModel` and `completedOutput`.
   - Keep `completedOutput` video player visible while showing a sleek overlay/inline spinner during Inspector Re-Render (`isReRenderingFromInspector`), and automatically swap the updated MP4 with bumped `videoCacheKey` once complete.

---

## 5. Error Handling & Edge Cases Left to Builder
- Guard `videoRef.current` seek against unloaded media (`readyState < 1` or `NaN` duration).
- Prevent submitting invalid hex colors (`#rrggbb`) or out-of-range timing (`enter_start + enter_dur > 0.88` clamped cleanly inside backend sanitizer).
- Clear/reset `svgChoreographyPlan` whenever user switches presets to classic non-choreographed mode, uploads a new SVG, or clicks `"Create Another"`.
- Handle rapid consecutive `"Apply & Re-Render"` clicks cleanly by disabling the button while `isRendering` or `isReRendering` is true.
