# RenderPy AI Agent Copilot — Bulletproof Implementation Plan (Post-Microscopic Review)

**Status:** Verified Architecture Plan ONLY (zero `.py`/`.tsx` code edits). Audited microscopically against `core/`, `desktop/`, and `frontend/src/`.

---

## 1. Core Architecture: Action Agent with Atomic State Bridge

[AiAgentChatSidebar.tsx](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/RenderPy/frontend/src/components/AiAgentChatSidebar.tsx) becomes a workspace **Action Copilot** connected via a shared `StudioAgentContext` wrapping `UnifiedStudio`, `IconAnimatorStudio`, `MyVideosGallery`, and `AiAgentChatSidebar`.

### 1.1 Bridging `App.tsx`, `UnifiedStudio.tsx`, `IconAnimatorStudio.tsx` & `MyVideosGallery`
- **No Unmounting on Mode Switch:** In `UnifiedStudio.tsx`, toggle `IconAnimatorStudio` visibility with CSS `hidden` instead of early-returning so queue, palette, SEO, and render polling never reset on tab switch.
- **Per-User Chat & Thread Isolation:** Pass `key={user.id}` to `AiAgentChatSidebar` alongside `UnifiedStudio`. Add `thread_id` to SQLite `agent_messages` so switching users or clicking **New Chat** isolates threads cleanly.
- **Per-Mode Script Isolation (`aiScriptMeta` / `customScriptMeta`):** Separate AI-generated `scriptMeta` (`aiRes.inspection`) from uploaded custom `scriptMeta`, and clear `scriptMeta` inside `clearSvgStageState()`.
- **Synchronous `useRef` State Mirrors:** `StudioAgentContext.getAgentContext()` reads live ref snapshots synchronously (`activeTab`, `creationMode`, `specs`, `selectedLayerKey`, `hasStage`, `isRendering`), eliminating stale React closure bugs.

---

## 2. The 5 Copilot Capabilities & Edge-Case Guards

1. **Live SVG Choreography Editor (`SVG Motion`):**
   - **If `svgStageBundle === null` (Blueprint screen before first generate):** Never emit `patch_choreography`; instead trigger `generate_svg_choreography` (`studioApi.generate_svg_animation` with `preset: 'custom_ai'`) so Live Stage + sprites initialize cleanly.
   - **If Live Stage is active:** Agent returns typed `patch_choreography` JSON. Frontend **deep-merges** `camera_motion` and existing `gestures` keys (preserving sibling keys), invokes `applyCardWaveOrder(nextPlan, order, svgStageBundle)` whenever `card_wave_order` changes, forces `setStageViewMode('live')`, and leaves `originalChoreoPlan` untouched so Layer Inspector `Reset` still works cleanly.
   - **Pre-Export Recompile Guarantee:** Because Live Stage edits do NOT update `scriptMeta.script_path` automatically, any render/export in SVG mode (`manual` or `agent`) MUST first run `POST /api/svg/recompile` and start render using the newly compiled `script_path`.

2. **Canvas-Aware `@SelectedLayer` Editing:**
   - Clicking a layer on `SvgLiveStage` sets `selectedLayerKey` in context; Agent sees exact `name`, `role`, `label`, `grounded`, `parent_group`, and existing gesture keys so requests like *"spin this"* modify the exact target respecting role rules (`grounded`, `halo_ripple`, `flow_links`).

3. **Iterative AI Script Refiner (`AI Prompt` & `Script`):**
   - Save `aiRes.inspection` + failing scripts into user `.workspace/` (`renders/users/<user_id>/.workspace/`).
   - **Never overwrite `script_path` in-place** (protects `examples/*.py`, multi-worker `ProcessPoolExecutor` reads, `RenderPyBridge` mtime cache, and Undo). Every AI patch writes a brand-new UUID file `agent_<slug>_<uuid8>.py`, validates it, updates per-mode `scriptMeta`, and renders preview via `POST /api/preview` without bloating SQLite with base64 images.

4. **Output Spec & Icon Lab Commands:**
   - `set_specs` calculates `selectedRatio` + `customDims` consistently and updates UI + specs in a single batched pass.
   - **Icon Lab Sync (`IconAnimatorStudio.tsx`):** Add `seoLocked` / per-item SEO persistence on `QueueItem`; update **both** `queue[activeIndex]` and top-level `primaryColor`/`secondaryColor`/`seoTitle`/`seoKeywords` together; block `mp4` when backdrop is `alpha` (`webm` required); pause Agent edits while `isAiGenerating || isRecording`.

5. **Render Error Auto-Doctor:**
   - Return `script_path` even when `inspect_script` fails, surface `scriptMeta.error` in `UnifiedStudio.tsx`, and record the first `frame_error` exception inside `UserRenderManager._execute_job` so `"Fix with AI Agent"` sends real tracebacks to the Agent.

---

## 3. Security, Payload Caps & Stability Hardening

- **AST Sandbox + Isolated Subprocess Validation for AI Python Scripts:**
  - Parse every generated/patched `.py` script via `ast.parse` BEFORE any execution: allow imports strictly from `{"cairo", "math", "random", "colorsys", "typing", "__future__"}`; block `exec`, `eval`, `compile`, `__import__`, `open`, `getattr`/`setattr`/`delattr`, `globals`, `locals`, and dunder escapes (`__builtins__`, `__subclasses__`, `__globals__`, etc.).
  - Enforce bounded top-level numeric constants (`W`, `H` even and `16..3840`; `1 <= FPS <= 120`; `0.5 <= DURATION <= 60`).
  - Run `render(0.0)` and `render(mid)` inside an isolated short-timeout subprocess rather than main server `exec()`.
- **Payload & Token Bloat Protection (`POST /api/agent/chat`):**
  - Bound request body size (`<= 256 KB`), reject/strip `StageBundle` (`png_b64`, `thumb_b64`), raw `svg_content`, `data_url`, and >64KB compiled SVG scripts (`svg_motion_*`).
  - Pass Gemini a compact JSON summary of `choreography_plan` (prioritizing `selected_layer_key` + main groups) and only the last 6–8 text turns.
  - Treat SVG/script snippets as untrusted data inside delimited blocks against prompt injection; render chat UI strictly as plain React text nodes.
- **Path & Concurrency Safety:**
  - Verify `_is_allowed_script_path(path, user_id)` + `os.path.isfile(real_path)` + `.endswith(".py")` (explicitly reject directory targets and never write outside `user_ws`).
  - Before `start_render`, check active renders via `GET /api/render/status` so a second tab's running render isn't silently cancelled by `force: true`; block `set_specs`/`update_script` during active renders.
  - Bound Gemini retry/timeout (`max_attempts`) cleanly for interactive chat latency.
- **Atomic Turn Execution, LIFO Undo & Confirmation Guard:**
  - Apply all non-render actions in a turn atomically in memory first so multi-action turns (`set_specs` + `patch_choreography` + `start_render`) never read stale closures.
  - Push one composite pre-turn snapshot onto a LIFO Undo stack (valid only on the latest applied message; cleared on account change, new thread, reload, or upload). Tag action cards with `{targetMode, assetKey}` so old buttons disable cleanly.
  - Gate destructive/expensive actions (`start_render`, overwriting user custom script, cancelling active render) behind an explicit **`Confirm`** UI pill.
  - Small existing bug fixes to bundle during implementation: restore `hover_lift = -0.024` in backend `_apply_card_wave_order` (`desktop/svg_animator.py`) when enabling waves from `'off'`, return fallback cleanly in `_hex_to_rgb01` on bad hex, coerce `exit_fade` strictly, and write dedicated UI patch validator `_validate_and_clamp_ui_choreo_patch`.

---

## 4. Database Table Extension (`desktop/auth_db.py`)

```sql
CREATE TABLE IF NOT EXISTS agent_messages (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    thread_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    steps_json TEXT,
    actions_json TEXT,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_agent_messages_user_thread
    ON agent_messages(user_id, thread_id, created_at ASC);
```
