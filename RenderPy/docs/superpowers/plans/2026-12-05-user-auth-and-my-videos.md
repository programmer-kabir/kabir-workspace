# User Login & Personal Video History ("My Videos") Implementation Plan

> **For implementation later (NOT active right now):** Keep strict **NO CODE** until the user gives explicit go-ahead. When approved, implement task-by-task following TDD (`pytest`) and verify TypeScript/Vite build + end-to-end flows.
> **Excluded by User Request:** Zero Admin panel/role logic and zero Quota / Video Limit tracking or enforcement.

**Goal:** Add cookie-based Login/Register/Logout authentication (`sqlite3` + `hashlib.scrypt` with zero new dependencies), user-isolated video rendering & persistent storage (`renders/users/<user_id>/`), and a **My Videos** React gallery where every user can view, play, download, rename, delete, and re-open their own rendered videos.

**Spec Reference:** [2026-12-05-user-auth-and-my-videos-design.md](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/RenderPy/docs/superpowers/specs/2026-12-05-user-auth-and-my-videos-design.md)

---

### Task 1: Storage Paths, `.gitignore`, and Auth + Video SQLite Store (`desktop/auth_db.py`)

**Files:**
- Modify: `.gitignore`
- Create: `desktop/auth_db.py`
- Create: `tests/test_auth_db.py`

**Steps:**
1. Update `.gitignore` to ignore `data/`, `renders/`, and `*.db` / `*.db-wal` / `*.db-shm` so user DBs and rendered MP4s are never committed.
2. Create `desktop/auth_db.py` using Python stdlib (`sqlite3`, `hashlib`, `hmac`, `secrets`, `threading`, `datetime`, `re`, `os`, `uuid`) containing:
   - Configurable root paths (`DATA_DIR`, `DB_PATH`, `RENDERS_ROOT`) with helper `init_db(db_path=None)` creating `users`, `sessions`, `videos`, `render_jobs` tables + indexes (`WAL` mode, `foreign_keys=ON`, `threading.RLock()`).
   - `hash_password(password: str) -> str` and `verify_password(password: str, stored_hash: str) -> bool` using `hashlib.scrypt` (`n=16384, r=8, p=1`) + random 16-byte salt + `hmac.compare_digest`.
   - Validation helpers: username regex `^[a-zA-Z0-9_.-]{3,32}$`, normalized email validation, password >= 8 chars.
   - User & Session CRUD:
     - `create_user(username, email, password) -> dict` (raises typed `AuthConflictError` on duplicate username/email, `AuthValidationError` on invalid inputs)
     - `authenticate_user(identifier, password) -> dict | None` (matches normalized `username` OR `email`)
     - `create_session(user_id, ttl_days=7) -> str` (returns raw cookie token; inserts `sha256(token)` hash in `sessions`)
     - `get_user_by_session_token(raw_token: str) -> dict | None` (checks non-expired session; purges expired rows)
     - `delete_session(raw_token: str) -> None`
   - Video CRUD (every query takes `user_id` explicitly so cross-user access is impossible by construction):
     - `create_video_record(...) -> dict`
     - `list_user_videos(user_id, q="", mode="", limit=50, offset=0) -> dict` (`videos`, `total`, excluding heavy `svg_content`/`choreography_json`/`script_code` blobs)
     - `get_user_video(user_id, video_id) -> dict | None` (includes `svg_content`, `choreography_json`, `script_code`)
     - `rename_user_video(user_id, video_id, title: str) -> dict | None`
     - `delete_user_video(user_id, video_id) -> dict | None` (returns deleted row with `rel_path` so server can unlink file)
   - Render Job CRUD (`create_render_job`, `update_render_job`, `get_user_render_job`, `list_active_user_jobs`).
   - Safe path helpers: `get_user_render_dir(user_id)`, `get_user_workspace_dir(user_id)`, `resolve_safe_user_path(rel_path, user_id)` using `os.path.realpath` + `os.path.commonpath`.
3. Write `tests/test_auth_db.py` covering password hashing, duplicate email/username conflicts, login via username & email, session expiry/logout, and strict `user_id` isolation across video CRUD.
4. Run `.venv\Scripts\python -m pytest tests/test_auth_db.py -v` and confirm all pass.

---

### Task 2: User-Scoped Render Queue & Job Isolation (`desktop/render_manager.py` + `desktop/bridge.py`)

**Files:**
- Create: `desktop/render_manager.py`
- Modify (minimal hook if needed): `desktop/bridge.py`
- Create: `tests/test_render_manager.py`

**Steps:**
1. Inspect `RenderPyBridge` (`start_render` & `RenderJob`) and extract a clean multi-job `RenderManager` in `desktop/render_manager.py`:
   - Holds thread-safe registry `jobs: dict[str, ManagedJob]` keyed by `job_id`, plus a bounded `queue.Queue` worker thread (1 active FFmpeg/PyCairo render at a time so multi-user renders queue safely without OOM/CPU thrash).
   - `submit_job(user_id, options, metadata) -> dict`:
     - Generates `job_id` + `video_id`.
     - Computes canonical `output_path` inside `renders/users/<user_id>/<video_id>.<ext>` (never `%TEMP%`).
     - Persists initial `queued` state in `auth_db` (`render_jobs` table) and places job in queue.
   - Worker execution loop:
     - Marks `running`, executes `RenderJob` using `RenderConfig` + `FrameRenderer` + `create_pipeline`.
     - If `output_format == "png"` completes cleanly: archives `<video_id>_frames/` into `<video_id>.png.zip`, cleans temp folder, records `format="png_zip"`.
     - On `finish` (and not cancelled): automatically inserts finalized row into SQLite `videos` table (`create_video_record`) **inside the backend worker** with `width`, `height`, `fps`, `duration`, `file_size_bytes`, `svg_content`, `choreography_json`, `script_code`.
     - Updates `render_jobs` (`status="completed"`, `video_id=...` or `"failed"`/`"cancelled"`).
   - `get_status(user_id, job_id=None) -> dict | None`: returns status ONLY if `job.user_id == user_id`.
   - `cancel_job(user_id, job_id=None) -> dict`: cancels queued job cleanly or calls `render_job.cancel()` ONLY if `job.user_id == user_id`.
2. Write unit tests in `tests/test_render_manager.py` (using a lightweight stubbed renderer/job) verifying:
   - Concurrent submissions from User A and User B queue cleanly and execute sequentially.
   - User B calling `get_status` or `cancel_job` on User A's `job_id` is denied/not found.
   - Completed job auto-creates DB video record even with zero follow-up HTTP call.
3. Run `.venv\Scripts\python -m pytest tests/test_render_manager.py -v`.

---

### Task 3: Bottle Auth Routes, Global Session Guard, CORS Fix & Video Endpoints (`desktop/server.py`)

**Files:**
- Modify: `desktop/server.py`
- Create: `tests/test_server_auth.py`

**Steps:**
1. Update `enable_cors()` in `desktop/server.py`:
   - Stop emitting wildcard `Access-Control-Allow-Origin: *` alongside cookie auth. When an allowed `Origin` header is present (e.g., localhost Vite dev origins `http://localhost:5173`, `http://127.0.0.1:5173`, or configured `RENDERPY_CORS_ORIGINS`), reflect that exact origin + set `Access-Control-Allow-Credentials: true`.
   - Include `GET, POST, PATCH, DELETE, OPTIONS` in `Access-Control-Allow-Methods`.
2. Add lightweight in-memory login throttle (`_LoginRateLimiter`: e.g., max 10 failed attempts / 5 min per `(ip, identifier)`).
3. Add auth helpers & decorator in `desktop/server.py`:
   - `_get_current_user() -> dict | None` reads `renderpy_session` cookie -> `auth_db.get_user_by_session_token(...)`.
   - `_require_auth()` returns `401` JSON `{"success": False, "error": "Authentication required", "code": "AUTH_REQUIRED"}` if unauthenticated.
   - `_assert_safe_script_path(path, user_id)` verifies `script_path` stays inside `EXAMPLES_DIR` or `renders/users/<user_id>/.workspace/`.
   - Helper `_is_https_request()` (checks `X-Forwarded-Proto == "https"` or `request.url.startswith("https://")`) to set `Secure=True` automatically on HTTPS deployments while working on HTTP localhost.
4. Implement Auth Endpoints:
   - `POST /api/auth/register`
   - `POST /api/auth/login`
   - `POST /api/auth/logout`
   - `GET /api/auth/me`
5. Protect all Studio/Generation/Preview/Render endpoints (`/api/sample-scripts`, `/api/ai/*`, `/api/svg/*`, `/api/icon-factory/*`, `/api/upload-script`, `/api/inspect`, `/api/preview`, `/api/preview-video`, `/api/video/<filename>`, `/api/render/*`, `/api/rendered-video`) with `_require_auth()`:
   - Scope uploaded/generated `.py` scripts & preview videos into user-specific workspaces (`renders/users/<user_id>/.workspace/` and `renders/tmp_previews/<user_id>/`).
   - Lock `/api/rendered-video` to verify path belongs strictly inside `renders/users/<current_user.id>/` (no arbitrary filesystem read).
   - Guard `/api/open-folder` so it only runs if `RENDERPY_ALLOW_OPEN_FOLDER` is enabled (local desktop) AND target path is inside `renders/users/<current_user.id>/`.
   - Wire `/api/render/start`, `/api/render/status`, `/api/render/cancel` to `RenderManager` (`user_id = user["id"]`).
6. Implement Personal Video Library Endpoints (strictly owner-scoped):
   - `GET /api/videos`
   - `GET /api/videos/<video_id>`
   - `GET /api/videos/<video_id>/stream` (`?download=1`, using `bottle.static_file` with safe relative root so HTTP `Range` video seeking works smoothly)
   - `PATCH /api/videos/<video_id>`
   - `DELETE /api/videos/<video_id>` (deletes DB row + file on disk)
7. Write `tests/test_server_auth.py` testing Bottle `app` (via `webtest` or `wsgi` test client) for full auth lifecycle, unauthenticated `401` gates, cross-user `404`/`403` isolation, `/api/rendered-video` traversal block, and `Range`/download streaming.
8. Run `.venv\Scripts\python -m pytest tests/test_server_auth.py -v`.

---

### Task 4: Frontend Auth Client, Context, Login/Register Page & App Shell (`frontend/src/`)

**Files:**
- Modify: `frontend/src/services/api.ts`
- Create: `frontend/src/context/AuthContext.tsx`
- Create: `frontend/src/components/AuthPage.tsx`
- Modify: `frontend/src/App.tsx`

**Steps:**
1. Update `frontend/src/services/api.ts`:
   - Add TypeScript interfaces: `AuthUser`, `VideoRecord`, `VideoDetailRecord`, `RenderStatusResponse` (`job_id`, `video_id`, `queued`, `stream_url`).
   - Ensure `safeJsonFetch` (and any raw `fetch` wrapper) sends `credentials: 'include'`.
   - Detect HTTP `401` with `code === 'AUTH_REQUIRED'` (outside `/api/auth/*` login attempts) and dispatch `window.dispatchEvent(new CustomEvent('renderpy:auth-expired'))`.
   - Add methods on `StudioApiService`: `getMe()`, `login()`, `register()`, `logout()`, `listVideos()`, `getVideo(id)`, `renameVideo(id, title)`, `deleteVideo(id)`, and pass `job_id` + optional project metadata (`title`, `source_mode`, `svg_content`, `choreography_plan`, `script_code`) in `startRender` / `getRenderStatus` / `cancelRender`.
2. Create `frontend/src/context/AuthContext.tsx` (`AuthProvider`, `useAuth()`):
   - Bootstraps via `getMe()` on mount (`loading | authenticated | unauthenticated`).
   - Listens to `renderpy:auth-expired` to clear `user` and display a clean session-expired banner on `AuthPage`.
3. Create `frontend/src/components/AuthPage.tsx`:
   - Dark studio aesthetic (`#09090b` / `#18181b` / violet accents) matching `App.tsx`.
   - Clean tab switch between **Sign In** and **Create Account**, password visibility toggle, client-side confirmation/length checks, inline server error display, disabled loading spinner on submit.
4. Update `frontend/src/App.tsx`:
   - Wrap app in `AuthProvider`.
   - Show splash skeleton while checking `/api/auth/me`.
   - Render `<AuthPage />` when logged out.
   - When logged in, enhance `<header>` with:
     - View switcher pills: **`Studio`** | **`My Videos`** (with count pill)
     - Right side: existing status badges + user badge (`@username`) + **`Logout`** button.
   - Keep `UnifiedStudio` mounted or pass `reopenProject` state cleanly so clicking **"Edit in Studio"** inside `MyVideosGallery` switches straight to `Studio` and loads the saved SVG + choreography plan (or script).

---

### Task 5: "My Videos" Gallery UI & Studio Re-Open / Poll Integration

**Files:**
- Create: `frontend/src/components/MyVideosGallery.tsx`
- Modify: `frontend/src/components/UnifiedStudio.tsx`

**Steps:**
1. Create `frontend/src/components/MyVideosGallery.tsx`:
   - Search bar (`q`), source mode filter pills (`All`, `SVG`, `AI`, `Script`), refresh button.
   - Responsive video card grid:
     - Card preview (`<video preload="metadata">` pointing to `/api/videos/<id>/stream`, safe play button overlay).
     - Title + inline edit/save via `renameVideo`.
     - Metadata chips: `format`, `width x height`, `fps`, `duration`, formatted file size, relative created date.
     - Actions: **Play** (full-screen modal `<video controls autoPlay>`), **Edit in Studio** (when `has_project_data` is true), **Download** (`/api/videos/<id>/stream?download=1`), **Delete** (confirmation step -> `deleteVideo`).
   - Clean empty state CTA jumping back to **Studio**.
2. Update `frontend/src/components/UnifiedStudio.tsx`:
   - Pass current `title`, `source_mode`, `svg_content`, `choreography_plan`, and `script_code` in `startRender(...)`.
   - Poll `getRenderStatus(jobId)` (handling `"queued"` badge as well as `"running"` progress).
   - Use returned authenticated `stream_url` (`/api/videos/<video_id>/stream`) for post-render preview & download, and trigger `onVideoSaved()` callback so header count / **My Videos** stays fresh.
   - Handle optional `initialProject` prop when user clicks **"Edit in Studio"** from **My Videos** (hydrating SVG Live Stage + choreography overrides, or loading Python script into Script mode).

---

### Task 6: Full Verification (Backend Pytest + TypeScript + Live Browser E2E)

**Steps:**
1. Run full backend test suite: `.venv\Scripts\python -m pytest tests/ -v` — verify all existing 150+ tests + new auth/render/video tests pass.
2. Run TypeScript check & Vite build in `frontend/`: `npx tsc --noEmit` and `npm.cmd run build` — verify zero errors.
3. Run live browser verification against `desktop/server.py`:
   - Register **User A** -> verify auto-login into Studio.
   - Render a short video (e.g. SVG preset / sample script) -> verify **My Videos (1)** shows it -> open Play modal -> Rename title -> Reload browser -> confirm session & renamed video still persist!
   - Click **Logout** -> confirm Studio & `/api/videos` are locked (`401`).
   - Register **User B** -> confirm **My Videos** shows 0 videos and cannot access User A's `video_id` or stream URL -> clean up test video/account artifacts.
