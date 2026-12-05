# User Login & Personal Video History ("My Videos") Design Spec

**Date:** 2026-12-05
**Scope Status:** Scoped strictly per user direction — **NO Admin panel/roles** and **NO Quota / Video Limit enforcement**.

---

## 1. Goal & Scope

Add a lightweight, self-contained **User Authentication System** (Register, Login, Logout, Persistent Session) and a private **My Videos** library so every user who logs in can view, play, download, rename, delete, and re-open **all of their own rendered videos** across sessions.

### In Scope
1. **User Accounts:** Register (`username`, `email`, `password`), Login (`username` or `email` + `password`), Logout, and session persistence across page refreshes.
2. **Per-User Video History ("My Videos"):** Every completed render automatically saves to the logged-in user's account in persistent storage and SQLite. Users can browse, search, filter by source mode (`svg`, `ai`, `script`), play in-browser, download, rename, delete, and re-open SVG/Script projects back inside RenderPy Studio.
3. **Multi-User Render & File Isolation:** Fix current single-user assumptions in `desktop/server.py` and `desktop/bridge.py` (`RenderPyBridge`) so users can never see, stream, overwrite, or cancel another user's render job or video files.

### Explicitly Out of Scope (Excluded per Request)
- **No Admin role, Admin dashboard, or user-management UI.**
- **No Video Quota / Render Limits / Credit counters.**
- **No OAuth / Email password-reset / Paid billing flows** (can be layered later without schema breakage).

> **Ownership Model:** Strictly **private per-user isolation** — each logged-in user sees **all of their own created videos** (`user_id = current_user.id`) and cannot access another user's videos. *(If a shared/team gallery is ever wanted later, an optional `is_public` boolean column can be added cleanly later.)*

---

## 2. Why Zero-Dependency Architecture Fits RenderPy

Current `requirements.txt` contains only:
- `pycairo>=1.24.0`
- `pywebview>=6.0.0`
- `bottle>=0.13.0`

Python's built-in standard library already provides everything required with **zero new external packages** (works identically on Windows desktop and Linux/Hostinger VPS deployments):
- `sqlite3` (with `WAL` journal mode + foreign keys) for relational storage (`data/renderpy.db`)
- `hashlib.scrypt` + per-user random salt + `hmac.compare_digest` for password hashing
- `secrets.token_urlsafe` + `hashlib.sha256` for opaque `HttpOnly` session cookies

---

## 3. Architecture & Key Multi-User Fixes

### 3.1 Existing Gaps Addressed by This Design
1. **Arbitrary File Exposure on `/api/rendered-video` (`desktop/server.py`):**
   Currently accepts any local `path` query parameter and serves any readable file on disk without auth.
   **Fix:** Save final user renders in a canonical sandboxed folder `renders/users/<user_id>/<video_id>.<ext>` (never OS `%TEMP%` which gets purged) and stream via `GET /api/videos/<video_id>/stream` with strict session + `owner == current_user` + `os.path.commonpath` verification.
2. **Global Singleton Render Job (`desktop/bridge.py` + `desktop/server.py`):**
   Currently `RenderPyBridge._active_job` holds one global job shared by `/api/render/status` and `/api/render/cancel`. User B polling `/api/render/status` or pressing Cancel would see/kill User A's render.
   **Fix:** Scope jobs by `job_id` + `owner_user_id`. Active jobs run through a bounded worker queue (default `1` active heavy FFmpeg/PyCairo render at a time to protect VPS CPU/RAM, configurable via env), while status/cancel/metadata queries strictly verify `job.user_id == current_user.id`.
3. **Server-Side Auto-Save on Render Completion (Not Frontend-Dependent):**
   The backend finish callback inside `desktop/server.py` / `RenderJob` automatically commits the finished record to the `videos` table as soon as FFmpeg writes the file. Even if the user refreshes or closes the browser tab mid-render, their finished video is safely stored in **My Videos**.
4. **CORS + Cookie Safety (`desktop/server.py` + `frontend/vite.config.ts`):**
   `frontend/vite.config.ts` already proxies `/api` to `http://127.0.0.1:5000` in dev, and `desktop/server.py` serves `frontend/dist` on same-origin in production. Replace `Access-Control-Allow-Origin: *` in `enable_cors()` with safe same-origin / explicit trusted-origin handling and `Access-Control-Allow-Credentials: true` + `DELETE, PATCH` support.
5. **Local Host Action Guard (`/api/open-folder`):**
   `os.startfile(...)` in `/api/open-folder` makes sense only on local single-machine Windows desktop (`RENDERPY_ALLOW_OPEN_FOLDER=1` or localhost-only check AND verified inside current user's `renders/users/<user_id>/` folder). On headless VPS web deployments, disable it gracefully.

---

## 4. Database Schema (`data/renderpy.db`)

SQLite initialized cleanly at server startup (`desktop/auth_db.py`) using `PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;` and a module `threading.RLock()` around writes to prevent `database is locked` under Bottle's `ThreadedWSGIServer`.

### Table 1: `users`
| Column | Type | Constraints / Notes |
|---|---|---|
| `id` | `TEXT PRIMARY KEY` | Random URL-safe / UUID hex ID (`usr_...` or UUID4) |
| `username` | `TEXT NOT NULL UNIQUE` | Case-insensitive unique (`COLLATE NOCASE`), `^[a-zA-Z0-9_.-]{3,32}$` |
| `email` | `TEXT NOT NULL UNIQUE` | Normalized lowercase trimmed email (`COLLATE NOCASE`) |
| `password_hash` | `TEXT NOT NULL` | Format: `scrypt$<n>$<r>$<p>$<salt_b64>$<digest_b64>` |
| `created_at` | `TEXT NOT NULL` | UTC ISO-8601 timestamp |

### Table 2: `sessions`
| Column | Type | Constraints / Notes |
|---|---|---|
| `token_hash` | `TEXT PRIMARY KEY` | SHA-256 hex digest of cookie token (raw token never stored in DB) |
| `user_id` | `TEXT NOT NULL` | `REFERENCES users(id) ON DELETE CASCADE` |
| `created_at` | `TEXT NOT NULL` | UTC ISO-8601 |
| `expires_at` | `TEXT NOT NULL` | Default +7 days (`RENDERPY_SESSION_TTL_DAYS`) |

Index: `idx_sessions_user_id ON sessions(user_id)`. Expired rows purged lazily on auth checks.

### Table 3: `videos`
| Column | Type | Constraints / Notes |
|---|---|---|
| `id` | `TEXT PRIMARY KEY` | UUID hex ID (`vid_...` or UUID4) |
| `user_id` | `TEXT NOT NULL` | `REFERENCES users(id) ON DELETE CASCADE` |
| `title` | `TEXT NOT NULL` | User-editable display title (auto-derived from prompt/script name if omitted) |
| `source_mode` | `TEXT NOT NULL` | `'svg'` \| `'ai'` \| `'script'` |
| `rel_path` | `TEXT NOT NULL` | Safe relative path inside `renders/` (e.g. `users/<user_id>/<video_id>.mp4`) |
| `format` | `TEXT NOT NULL` | `'mp4'` \| `'webm'` \| `'mov'` \| `'png_zip'` |
| `width` | `INTEGER NOT NULL` | Output pixel width |
| `height` | `INTEGER NOT NULL` | Output pixel height |
| `fps` | `REAL NOT NULL` | Output frame rate |
| `duration` | `REAL NOT NULL` | Clip duration in seconds |
| `file_size_bytes` | `INTEGER NOT NULL DEFAULT 0` | Exact output size on disk |
| `svg_content` | `TEXT` | Nullable; saved when `source_mode == 'svg'` for re-opening in Live Stage |
| `choreography_json` | `TEXT` | Nullable JSON string; saved choreography/layer customization overrides |
| `script_code` | `TEXT` | Nullable; generated/uploaded Python script snapshot |
| `created_at` | `TEXT NOT NULL` | UTC ISO-8601 |
| `updated_at` | `TEXT NOT NULL` | UTC ISO-8601 |

Index: `idx_videos_user_created ON videos(user_id, created_at DESC)`.

### Table 4: `render_jobs`
| Column | Type | Constraints / Notes |
|---|---|---|
| `job_id` | `TEXT PRIMARY KEY` | UUID hex ID |
| `user_id` | `TEXT NOT NULL` | `REFERENCES users(id) ON DELETE CASCADE` |
| `title` | `TEXT NOT NULL` | Pending video title |
| `source_mode` | `TEXT NOT NULL` | `'svg'` \| `'ai'` \| `'script'` |
| `status` | `TEXT NOT NULL` | `'queued'` \| `'running'` \| `'completed'` \| `'failed'` \| `'cancelled'` |
| `progress_json` | `TEXT` | Latest serialized progress (`percent`, `frame`, `total_frames`, `eta_seconds`) |
| `error` | `TEXT` | Nullable error reason |
| `video_id` | `TEXT` | Nullable FK -> `videos(id)` once finalized |
| `created_at` | `TEXT NOT NULL` | UTC ISO-8601 |
| `finished_at` | `TEXT` | Nullable UTC ISO-8601 |

*(Active job thread objects live in memory inside a thread-safe job manager dict keyed by `job_id`, synced with `render_jobs` so status survives clean queries and failures leave a clear audit trail.)*

---

## 5. Persistent Storage Layout

```text
RenderPy/
├── data/
│   └── renderpy.db                 # SQLite database (gitignored)
└── renders/
    ├── tmp_previews/               # Short-lived draft scrubs/uploads per user (auto-cleaned)
    └── users/
        └── <user_id>/
            ├── <video_id>.mp4      # Final rendered video owned by <user_id>
            └── <video_id>.png.zip  # Auto-zipped archive when format == 'png'
```

*(Note: Both `data/` and `renders/` should be added to `.gitignore`.)*

---

## 6. HTTP API Contract (`desktop/server.py`)

### 6.1 Auth Endpoints (Public)
| Method & Path | Request Body / Params | Responses |
|---|---|---|
| `POST /api/auth/register` | `{ username, email, password }` | `201 { success: true, user: { id, username, email, created_at } }` + sets `HttpOnly` cookie<br>`400` validation error, `409` duplicate username/email |
| `POST /api/auth/login` | `{ identifier, password }` (`identifier` = username OR email) | `200 { success: true, user }` + sets `HttpOnly` cookie<br>`401` invalid credentials<br>`429` brief cooldown after repeated failed logins |
| `POST /api/auth/logout` | *(cookie)* | `200 { success: true }` — revokes session hash in DB & expires cookie |
| `GET /api/auth/me` | *(cookie)* | `200 { authenticated: true, user }` OR `401 { authenticated: false, user: null }` |

Cookie attributes: `name="renderpy_session"`, `httponly=True`, `samesite="Lax"`, `path="/"`, `max_age=7*86400`, `secure=True` whenever served over HTTPS (`X-Forwarded-Proto: https` or `https://`).

### 6.2 Auth Enforcement Matrix on Existing Endpoints
- **Remain Public:**
  - `GET /`, `GET /<filepath:path>` (static UI bundle so login page loads)
  - `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
  - `GET /api/system-info` (returns safe capabilities `{ ffmpeg_available, cpu_cores, version }` only — omit raw local host filesystem details when web-hosted)
- **Require Authenticated Session (`401 {"success": false, "error": "Authentication required", "code": "AUTH_REQUIRED"}`):**
  - Studio endpoints: `/api/sample-scripts`, `/api/ai/status`, `/api/ai/generate`, `/api/svg/parse`, `/api/svg/generate`, `/api/svg/recompile`, `/api/icon-factory/rig`, `/api/icon-factory/ai-direct`, `/api/icon-factory/generate-script`, `/api/upload-script`, `/api/inspect`, `/api/preview`, `/api/preview-video`, `/api/video/<filename>`
  - Render & Video endpoints: `/api/render/start`, `/api/render/cancel`, `/api/render/reset`, `/api/render/status`, `/api/rendered-video`, `/api/videos/*`
  - Per-user workspace rule: uploaded scripts and generated intermediate `.py` files go inside user-scoped working directories (`renders/users/<user_id>/.workspace/`), and `/api/inspect`, `/api/preview`, `/api/preview-video`, `/api/render/start` verify any `script_path` stays inside bundled `examples/` or the current user's `.workspace/`.

### 6.3 Render Endpoints (User-Scoped Updates)
- `POST /api/render/start`:
  Accepts existing render options + optional `title`, `source_mode`, `svg_content`, `choreography_plan`, `script_code`.
  Allocates `job_id` + `video_id`, resolves `output_path = renders/users/<user_id>/<video_id>.<ext>`, queues/starts the render under `current_user.id`, and returns `{ success: true, job_id, video_id, status: "queued" | "running", ... }`.
- `GET /api/render/status?job_id=<id>`:
  Looks up `job_id` owned by `current_user.id` (404/403 if not owned). Returns `{ running, queued, status, progress, error, result, video_id, video }` (with `stream_url: "/api/videos/<video_id>/stream"`).
  *(If `job_id` omitted for backward compat inside active session, returns the current user's own most recent active/completed job — NEVER another user's job.)*
- `POST /api/render/cancel`:
  Accepts `{ job_id? }`; cancels only a `queued`/`running` job owned by `current_user.id`.

### 6.4 Personal Video History Endpoints (Authenticated + Strict Owner Check)
| Method & Path | Behavior |
|---|---|
| `GET /api/videos` | Supports `?q=<search>&mode=<svg|ai|script>&limit=50&offset=0`. Returns `{ success: true, videos: [...], total }`. Omits heavy blobs (`svg_content`, `choreography_json`, `script_code`) from list payload for fast loading! |
| `GET /api/videos/<video_id>` | Returns full video record **including** `svg_content`, `choreography_json`, `script_code`, `stream_url`, `download_url` — only if `video.user_id == current_user.id` (else `404`). |
| `GET /api/videos/<video_id>/stream` | Optional `?download=1`. Verifies `video.user_id == current_user.id` & safe canonical path inside `renders/users/<user_id>/`, then streams via Bottle `static_file` (supports HTTP `Range` seeking for `<video>` scrubbing). |
| `PATCH /api/videos/<video_id>` | Body `{ title }`. Validates non-empty title (`1..120` chars), updates DB row if owned by `current_user.id`. |
| `DELETE /api/videos/<video_id>` | Verifies ownership, deletes DB row + unlinks file on disk cleanly. |

---

## 7. Frontend Architecture & UX Flows

### 7.1 Auth State & Global 401 Handling (`frontend/src/services/api.ts` + `frontend/src/context/AuthContext.tsx`)
- All `fetch()` calls send `credentials: 'include'` (explicitly configured alongside `safeJsonFetch`).
- `AuthProvider` calls `GET /api/auth/me` once on mount:
  - `loading`: sleek minimal RenderPy splash state (avoids flashing Studio before auth check completes).
  - `user === null`: renders `<AuthPage />` (Sign In / Create Account tabs).
  - `user !== null`: renders main App Shell (`<header>` + active page).
- If any authenticated API request returns HTTP `401` (`AUTH_REQUIRED`), dispatch an app-level `auth:expired` event so `AuthProvider` cleanly resets `user` to `null` and shows `"Session expired — please sign in again"` without cryptic JSON errors.

### 7.2 Navigation & Header (`frontend/src/App.tsx`)
Header layout additions keeping existing studio dark styling (`#09090b` / `#18181b`):
- Left: `RenderPy STUDIO` brand + two clean view pills:
  - **`Studio`** (renders `UnifiedStudio`)
  - **`My Videos`** (renders `MyVideosGallery`, optional badge showing video count)
- Right: `FFmpeg` / `Connected` indicators + compact user badge (`@username`) + **`Logout`** button.

### 7.3 `<AuthPage />` (`frontend/src/components/AuthPage.tsx`)
- Centered card with **`Sign In`** and **`Create Account`** tabs:
  - Sign In: `Username or Email`, `Password` (with show/hide toggle), inline error message, submit button.
  - Create Account: `Username`, `Email`, `Password`, `Confirm Password`, client + server validation feedback.
- On success: calls `onAuthenticated(user)` and enters `Studio` immediately.

### 7.4 `<MyVideosGallery />` (`frontend/src/components/MyVideosGallery.tsx`)
- Top toolbar: search input (`Search by title...`), mode filter chips (`All`, `SVG`, `AI`, `Script`), Refresh button.
- Grid of cards (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3`):
  - Video preview thumbnail (`<video preload="metadata">` / hover scrub preview or click Play).
  - Title (double-click or pencil button for inline rename via `PATCH /api/videos/<id>`).
  - Compact badges: `MP4 / WEBM / MOV`, `1920x1080`, `60fps`, `8.0s`, `4.2 MB`, `SVG / AI / Script`, relative timestamp.
  - Action row:
    - **Play**: opens clean full-resolution `<video controls autoPlay>` modal.
    - **Edit in Studio** (shown when video has saved `svg_content` or `script_code`): fetches `GET /api/videos/<id>`, loads SVG + choreography plan (or Python script) into `UnifiedStudio`, switches tab to **Studio**, letting user tweak animations on the Live Stage and render a new version.
    - **Download**: triggers `/api/videos/<id>/stream?download=1`.
    - **Delete**: confirms once before calling `DELETE /api/videos/<id>` and removing card cleanly.
- Empty state: clean prompt with `"Go to Studio"` CTA button.

### 7.5 Post-Render Auto-Refresh (`UnifiedStudio.tsx`)
- `startRender` sends current project metadata (`title`, `source_mode`, `svg_content`, `choreography_plan`, `script_code`) and switches status polling to `GET /api/render/status?job_id=...`.
- Completed preview player uses authenticated `/api/videos/<video_id>/stream` URL so refresh/sharing within the user's account always keeps working, and notifies `Auth/Video` list state so switching to **My Videos** immediately displays the new video.

---

## 8. Desktop (`desktop/app.py`) Compatibility
- In standard local desktop usage (`python desktop/app.py`), the embedded webview opens `http://127.0.0.1:5000/`, so the exact same SQLite auth + My Videos workflow works out of the box across restarts.

---

## 9. Verification Strategy
1. **Unit & API Integration Tests (`pytest`):**
   - Password scrypt hashing & verification (wrong password, timing-safe check).
   - Register validation, duplicate username/email (`409`), login by username OR email, logout revocation, expired session cleanup.
   - Strict owner isolation tests: User A creates/completes video -> User B gets `401`/`404` on `GET`, `PATCH`, `DELETE`, `stream`, `render/status?job_id=...`, `render/cancel`, and `/api/rendered-video` path traversal attempts.
   - Global auth gate test: unauthenticated hits to `/api/svg/*`, `/api/ai/*`, `/api/render/start`, `/api/videos` return `401`.
2. **Frontend Build & Typecheck:** `npm.cmd run build` + `npx tsc --noEmit`.
3. **Browser E2E Check:** Register User A -> render a quick video -> verify it appears in **My Videos**, plays/downloads/renames cleanly, persists after reload -> Logout -> Register User B -> confirm User B sees empty **My Videos** and cannot access User A's stream URL -> Delete test video cleanly.
