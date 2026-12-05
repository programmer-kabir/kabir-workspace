# Creative Computer Academy (CCA) — Master Blueprint & Architectural Analysis

> [!NOTE]
> **Analysis Baseline:** Strictly read-only inspection of the live workspace at `c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy`. Zero source files, configs, schemas, or packages were modified. Every file path, symbol, endpoint, table, and issue below was directly observed in active code; pre-existing database structures lacking `.sql` DDL in the repository are explicitly noted under **Unknown / Uncertain Areas**.

---

## 1. # PROJECT UNDERSTANDING STATUS

**Status: FULL CODEBASE ANALYZED & VERIFIED** across all application tiers:

- **4 React 19 Web Portals:**
  1. `admin-frontend` (Port `5173`): Executive & administrative ERP control panel (38 protected routes + login + fallback, Tailwind v3, Vite `8.2.0`).
  2. `staff-frontend` (Port `5174`): Employee workstation, attendance, breaks/Mango Bank, payroll wallet, tasks, content studio, social feed, and Developer Suite (40+ route mappings across `App.jsx`, Tailwind v4, Vite `8.2.0`).
  3. `review-frontend` (Port `5175`): Submission QA review portal for tasks, video QA, brand assets, team metrics, and credit wallet (13 protected routes + login + fallback, Tailwind v3, Vite `8.2.0`, mixed JS/TS setup).
  4. `student-frontend` (Port `5176`): Student LMS, course player, daily work logs, quizzes, assignments, and Typing/Pen-Tool/Mouse Foundations labs (15 lazy-loaded protected routes + login + fallback, Tailwind v4, Vite `8.2.0`).
- **2 Electron Desktop Applications:**
  1. `Staff_Apps/Attendance-Desktop` (`cca-staff-desktop@2.1.0`, Dev port `5180`, Electron `35.0.0`, Vite `6.2.0`): Frameless desktop workstation app with Windows tray, headless zero-prompt screen capture (`30 FPS`), 30-minute video surveillance spooling to disk, Win32 native C# input injector & active-window tracker (`input_injector.exe`), 5-minute OS inactivity watchdog, encrypted offline punch/break/task/idle queue, in-app auto-updater, responsive drawer/bottom-nav layout, and branded NSIS setup wizard (`CCA-Staff-App-Setup.exe`) + portable `.exe`.
  2. `Admin_Apps/Admin-Desktop` (`cca-admin-desktop@1.0.0`, Dev port `5185`, Electron `35.0.0`, Vite `6.2.0`): Frameless executive console wrapping 30+ Admin views with Windows tray, native OS notifications, and Ctrl+K command palette.
- **Plain PHP Backend (`server/`):**
  - `server/config/` (16 files) + `server/api/` (**373 PHP files** excluding `vendor`/bundled `libs/PHPMailer/`, across **30 module directories** plus 3 root time endpoints) + `server/data/typing_curriculum.json`.
  - No `.sql` dump files exist in `server/` or the workspace root; runtime tables are created/evolved via **Self-Healing JIT Schemas** (`*DbHelper.php` / `*Schema.php` / `*Helper.php`), layered onto ~44 pre-existing MySQL tables in `u647959341_cca_manage_db`.

---

## 2. # TECHNOLOGY STACK

| Tier | Technologies & Libraries Observed |
|---|---|
| **Web Frontends (`admin`, `staff`, `review`, `student`)** | React `^19.2.8`, React Router DOM `^7.18.2`, Vite `^8.2.0`, Axios `^1.19.0`, Framer Motion `^13.1.0`, Pusher JS `^8.6.0`, Sonner `^2.0.8`, React Icons `^5.7.0`, Oxlint `^1.75.0` (`admin`/`staff`). |
| **UI / Feature Libraries** | Tailwind CSS v3 (`admin`, `review`) & `@tailwindcss/vite` v4 (`staff`, `student`, both Desktop apps), Recharts `^3.10.1` (`admin`, `review`, `Admin-Desktop`), Jodit React (`admin`, `Admin-Desktop`), JSZip (`admin`, `Admin-Desktop`), `@hello-pangea/dnd` (`admin`), `peerjs` `^1.5.5` + `@mediapipe/selfie_segmentation` (`admin`, `staff`), `react-easy-crop` (`staff`, `Attendance-Desktop`), `canvas-confetti` (`review`, `student`), `react-toastify` (`admin`, `staff`, `review`). |
| **Desktop Apps (`Attendance-Desktop`, `Admin-Desktop`)** | Electron `^35.0.0`, Electron Builder `^26.15.3` (NSIS + Portable `.exe`), Vite `^6.2.0`, React `^19.0.0`, Framer Motion `^14.3.0`, Concurrently + Wait-On, C# `.NET v4.0.30319` (`csc.exe` -> `input_injector.exe` via Win32 `user32.dll` P/Invoke). |
| **Backend Runtime (`server/`)** | Procedural PHP (vanilla, no Composer root/`vendor`), MySQL via PDO (`mysql:` DSN, `utf8mb4`, `SET time_zone = '+06:00'`), cURL, OpenSSL (`openssl_sign` for Google OAuth JWT), `hash_hmac` (AWS SigV4 & Pusher). |
| **Bundled Libraries (`server/api/libs/`)** | PHPMailer (`Exception.php`, `PHPMailer.php`, `SMTP.php`). |
| **Cloud & External Services** | Cloudflare R2 (buckets `cca-task-attachments`, `cca-student-submissions`), Google Drive API (`CCA_Vault`), Pusher WebSockets (`ap2` cluster, App ID `2188221`), Google Gemini & OpenRouter REST APIs (AI blueprint/review/note polish), SMTP Email. |

---

## 3. # ARCHITECTURE SUMMARY

CCA uses a **multi-client / single PHP REST API** architecture backed by one shared MySQL database (`u647959341_cca_manage_db`, pinned to `Asia/Dhaka` `+06:00`), real-time Pusher signaling/push events, direct P2P WebRTC (`RTCPeerConnection` for desktop monitoring, `PeerJS` for web Live Meetings), and dual cloud object/file storage (Cloudflare R2 + Google Drive).

```mermaid
flowchart TB
    subgraph Clients["Client Portals & Desktop Apps"]
        ADM["Admin Web :5173"]
        STF["Staff Web :5174"]
        REV["Review Web :5175"]
        STU["Student Web :5176"]
        DAD["Staff Attendance-Desktop :5180<br/>(Electron 35 + input_injector.exe)"]
        ADD["Admin-Desktop :5185<br/>(Electron 35)"]
    end

    subgraph Realtime["Real-Time & P2P Layer"]
        PUSH["Pusher Cloud (ap2 / 82a63711fed4b73bd74d)"]
        WRTC["Native WebRTC + DataChannel<br/>(Desktop Screen Monitor & Control)"]
        PEER["PeerJS WebRTC Mesh<br/>(Live Meetings Web Only)"]
    end

    subgraph Backend["PHP REST API (server/)"]
        CFG["config/ (env.php, database.php, cors.php)"]
        API["api/* (373 PHP Files across 30 Modules)"]
        ENG["Core Engines:<br/>OvertimeEngine, PayrollLedger, BreakDbHelper,<br/>AttendanceSecurityHelper, EventDbHelper"]
        CRON["api/crons/ (Checkout, Tiffin, Prayer, Absent)"]
    end

    subgraph Storage["Persistence & Cloud Storage"]
        DB[("MySQL: u647959341_cca_manage_db<br/>(+06:00 Asia/Dhaka)")]
        R2["Cloudflare R2<br/>(Task/Student/Course/Release Objects)"]
        GD["Google Drive CCA_Vault<br/>(30m Surveillance Video & Meeting Recordings)"]
        SMTP["SMTP / PHPMailer"]
    end

    ADM & STF & REV & STU & DAD & ADD -->|"JSON / Multipart REST"| API
    DAD -.->|"Offline Sync Queues"| API
    API --> CFG --> DB
    API --> ENG --> DB
    CRON --> DB
    API -->|"R2Client / Presigned PUT"| R2
    API -->|"GoogleDriveClient (OAuth2/JWT)"| GD
    API -->|"EmailHelper"| SMTP
    API -->|"PusherHelper HMAC-SHA256"| PUSH
    PUSH -.->|"WebSocket Events & Signaling"| Clients
    DAD <-->|"24fps Stream + Remote Input"| WRTC <--> ADM
    ADM <-->|"Audio/Video/Whiteboard"| PEER <--> STF
```

### Core Architectural Patterns
1. **Self-Healing JIT Schema Evolution:** Rather than migration scripts, PHP helpers (`BreakSchema::ensure()`, `PayrollHelper::ensureSchema()`, `EventDbHelper::ensureSchema()`, `GamificationHelper`, `ContentStudioHelper`, `AttendanceSecurityHelper`, etc.) execute `CREATE TABLE IF NOT EXISTS` and column-check `ALTER TABLE` statements dynamically on request.
2. **Dual Storage Routing (`server/config/storage.php`):** `determineUploadProvider()` & `system_storage_settings` route task deliverables/attachments, course media, student submissions, and desktop releases primarily to **Cloudflare R2** (via `R2Client` or browser presigned PUT URLs), while **Google Drive (`CCA_Vault`)** stores 30-minute desktop surveillance WebM chunks and meeting recordings.
3. **Resilient Desktop Offline Vault & Spool (`Attendance-Desktop`):** When internet disconnects, `OfflineQueueService` queues punches, breaks, tasks, and idle alerts in `localStorage` + salted SHA-256 offline password login vault, while `WorkstationRecorderService` spools 30-minute video chunks to `%APPDATA%/.../video_spool` and flushes FIFO on reconnect.

---

## 4. # COMPLETE MODULE LIST

| # | Module | Clients | Backend (`server/api/`) | Summary of Capabilities |
|---|---|---|---|---|
| 1 | **Auth & Session Management** | All 6 clients | `auth/` | Login (email/username/code), opaque token verification, logout, dev user impersonation (`developer/`), offline salted vault (`Attendance-Desktop`). |
| 2 | **Attendance, Geofence & Proxy Punch** | Staff, Admin, Student, Both Desktops | `attendance/`, `admin/attendance/`, `developer/` | Check-in/out, office IP & GPS geofence scoring, device fingerprint, dispute workflow, offline queue sync, Developer Master Proxy Punch, Student Leave unblocking. |
| 3 | **Screen Surveillance & Remote Control** | `Attendance-Desktop`, Admin, `Admin-Desktop`, Staff (`MyWorkstation`) | `screen_monitor/`, `admin/screen_monitor/` | 30s workstation heartbeats + active process/running apps telemetry, 5-min Win32 inactivity watchdog, P2P WebRTC live screen stream + remote mouse/keyboard (`input_injector.exe`), 30m video recording vault. |
| 4 | **Tiffin, Prayer, Breaks & Mango Tree** | Staff, `Attendance-Desktop`, Admin | `breaks/` (`salah/`, `trades/`) | Morning/noon tiffin & Asr namaz auto-schedules, personal/emergency breaks, **Daily 5 Waqt Salah Tracker**, **Mango Break Tree** overtime bank, **P2P Overtime Trading Marketplace**, Mango Vault Ledger. |
| 5 | **SSoT Payroll, Cycles & Security Deposit** | Staff, `Attendance-Desktop`, Admin, `Admin-Desktop` | `payroll/`, `admin/payroll/`, `security_deposit/` | `OvertimeEngine` + `PayrollLedger` SSoT financial computation, contract tier roadmaps, billing cycle unlock/lock controls, earnings simulator, withdrawal workflows, security deposit ledger. |
| 6 | **Leave & Holidays** | Staff, `Attendance-Desktop`, Admin | `leave/`, `admin/leave/`, `admin/holidays/` | Sick/casual/**Student Academic Leave** (institution quota & Friday/holiday checks), Admin approval pre-creating `'Student Leave'` attendance rows (100% pure OT if worked), center closure holidays. |
| 7 | **Tasks, Blueprints & Marketplace QA** | Admin, Staff, Review, Both Desktops | `tasks/`, `admin/tasks/`, `categories/`, `reviewer/`, `ai/` | 3-level cascading categories (`task_categories`), AI blueprint generator, checklists/timers, R2 deliverables, Reviewer approval/rejection/rating & final delivery upload, marketplace tracking. |
| 8 | **Content Studio (YouTube Pipeline)** | Admin, Staff (Content Dept), Review, Both Desktops | `content_studio/` | Multi-stage video production workflow (Script -> Voice -> Footage -> Editing -> Thumbnail -> Review -> YouTube Publish) with timestamped QA comments & credit rewards. |
| 9 | **Credits & Gamification / Career** | Staff, Review, `Attendance-Desktop`, Admin | `credits/`, `gamification/` | Credit wallet balance, admin credit adjustments, P2P credit transfers, XP ledger, badges, streak tracking, career levels, and team leaderboards. |
| 10 | **Internal Messaging & Chat** | Admin, Staff, Both Desktops | `chat/` | 1-on-1 & group chats, file attachments, replies, emoji reactions, forwarding, typing status, read receipts, block/mute/pin, custom chat backgrounds (`ChatBgContext`). |
| 11 | **Community Wall, Blogs & Team Events** | Admin, Staff, Both Desktops | `community/`, `blogs/`, `events/` | Social feed posts/likes/comments/pinning, Jodit Academy blogs with read tracking & reactions, Team Feasts & Tours with RSVP, guest count, contribution verification, expenses & settlement. |
| 12 | **Student LMS & Foundations Labs** | Student, Admin, `Admin-Desktop` | `student/` (`courses/`, `daily_logs/`, `foundations/`), `admin/courses/`, `admin/students/`, `admin/student_logs/` | Course milestones/modules/lessons/quizzes/assignments, video timestamp notes & discussions, Daily Work Logs, English/Bangla Touch Typing curriculum, Pen Tool Bezier & Mouse/Game drills. |
| 13 | **Brand Kit & Resources** | Admin, Staff, Review, Both Desktops | `brand/` | Brand palettes, typography, logos, templates CRUD & approval workflow. |
| 14 | **Live Video Meetings (Web Incomplete in Staff)** | Admin (active), Staff (hidden in Sidebar) | `meetings/` | PeerJS multi-peer conference rooms, host/co-host controls, MediaPipe virtual backgrounds, Whiteboard, Drive recording upload. Excluded from Desktop apps. |
| 15 | **Developer Console, DB & Code Editor** | Admin, Staff (Dev/Admin role), Both Desktops | `developer/`, `admin/database/`, `admin/code_editor/` | Live server error logs, DB table CRUD + SQL runner + R2 explorer, in-browser PHP/server file editor with backups, cron trigger, Pusher dispatcher, user impersonator, global maintenance & per-user route restrictions. |
| 16 | **Desktop Fleet & Self-Update** | Admin, `Admin-Desktop`, Staff (`DesktopAppDownload`), `Attendance-Desktop` | `app_version/`, `admin/app_version/` | Release publishing (`.exe` to R2), real-time Pusher alerts (`app-releases-channel`), mandatory check-in version gating (`426`), silent NSIS update download/install. |

---

## 5. # DATABASE SUMMARY

**Engine & Connection:** MySQL / MariaDB (`u647959341_cca_manage_db`), InnoDB, `utf8mb4` / `utf8mb4_unicode_ci`, pinned to `SET time_zone = '+06:00'`.

### Table Categories & Relationships
1. **Core / Pre-Existing Tables (no `CREATE TABLE` DDL in repo):**
   - Identity & Org: `users`, `user_roles`, `user_tokens`, `employees`, `departments`, `reviewers`, `students`
   - Attendance & Leave: `attendance`, `attendance_disputes`, `leave_requests`
   - Tasks: `tasks`, `task_logs`, `task_history`, `task_comments`, `task_submissions`, `task_blueprint_variants`
   - Chat: `chats`, `chat_participants`, `chat_messages`, `chat_message_receipts`
   - Courses & Foundations: `courses`, `course_modules`, `course_lessons`, `course_quizzes`, `course_quiz_questions`, `course_resources`, `student_assignments`, `student_lesson_progress`, `student_lesson_discussions`, `student_lesson_discussion_replies`, `student_lesson_notes`, `student_quiz_attempts`, `student_foundations_drills`, `student_pentool_stage_progress`, `student_typing_sessions`, `student_typing_curriculum_progress`, `student_skill_badges`
   - Payroll & Misc: `staff_pay_schemes`, `staff_work_earnings`, `staff_withdrawals`, `cca_brand_resources`, `email_templates`, `activity_logs`
2. **Self-Healing JIT Tables (`CREATE TABLE IF NOT EXISTS` verified in PHP):**
   - *Attendance & Telemetry:* `attendance_proxy_logs`, `attendance_device_logs`, `holidays`, `staff_heartbeats` (`PK: user_id`), `staff_idle_alerts`, `staff_workstation_videos`, `app_releases` (`UNIQUE: version`), `staff_app_versions` (`PK: user_id`), `dev_impersonation_logs`
   - *Breaks, Salah & Trades:* `user_breaks`, `center_prayer_schedules`, `staff_salah_logs` (`UNIQUE(user_id, date, waqt)`), `staff_overtime_trades` (`UNIQUE: trade_code`), `mango_vault_ledger`
   - *Payroll & Deposits:* `payroll_cycle_controls` (`UNIQUE: month_key`), `staff_contract_tiers`, `staff_payout_settings` (`UNIQUE: user_id`), `staff_security_deposits` (`UNIQUE: user_id`), `staff_security_deposit_ledger`
   - *Tasks, Content & Gamification:* `task_categories` (hierarchical `parent_id`), `task_final_deliveries` (`UNIQUE: task_id`), `task_reviews` (`UNIQUE: task_id`), `task_marketplace_submissions`, `task_marketplace_submission_logs`, `content_studio_projects`, `content_studio_reviews`, `content_studio_stage_logs`, `user_credits`, `credit_transactions`, `staff_gamification_profiles`, `staff_badges`, `staff_xp_ledger`, `staff_daily_plans`, `staff_scratchpads`
   - *Social, Chat, Meetings & Events:* `academy_blogs`, `blog_comments`, `blog_reads` (`UNIQUE(blog_id, user_id)`), `blog_reactions` (`UNIQUE(blog_id, user_id)`), `community_posts`, `community_likes`, `community_comments`, `chat_blocks`, `chat_message_reactions` (**explicit Foreign Keys** `message_id -> chat_messages(id)` and `user_id -> users(id)` `ON DELETE CASCADE`), `academy_meetings`, `meeting_attendance_logs`, `meeting_messages`, `team_events`, `event_participants`, `event_contributions`, `event_expenses`, `event_media`
   - *Courses & Settings:* `course_milestones`, `course_assignments`, `student_enrollments` (`UNIQUE(user_id, course_id)`), `student_submissions`, `student_daily_logs`, `notifications`, `system_settings` (`UNIQUE: setting_key`), `system_storage_settings` (`UNIQUE: setting_key`), `user_settings`

> [!IMPORTANT]
> Almost all relational links use **logical ID joins** (`user_id`, `task_id`, `scheme_id`, `course_id`, `event_id`) with indexes rather than database-level `FOREIGN KEY` constraints — **only `chat_message_reactions`** defines explicit SQL `FOREIGN KEY ... ON DELETE CASCADE` constraints in repo code.

---

## 6. # AUTHENTICATION & AUTHORIZATION

### Authentication Flow
- **Token Type:** **Opaque 64-char hex random tokens** (`bin2hex(random_bytes(32))`), NOT JWTs. Stored in `user_tokens(user_id, token, ...)` and validated via `INNER JOIN users u ON ut.user_id = u.id ... WHERE ut.token = :token AND ut.expires_at > NOW()`.
- **Login (`server/api/auth/login.php`):** Accepts `email` or `identifier` + `password` + optional `role` filter; checks `password_verify` (plus legacy comparison if applicable); returns `{ status: "success", token, user }`.
- **Client Token Keys (`localStorage`):**
  - `admin-frontend`: `cca_admin_token`, `cca_admin_user`
  - `Admin-Desktop`: `cca_admin_desktop_token`, `cca_admin_desktop_user` (mirrors to `cca_admin_token` & `cca_token`)
  - `staff-frontend`: `cca_token`, `cca_user`, `cca_original_dev_session`
  - `Attendance-Desktop`: `cca_desktop_token`, `cca_desktop_user`, `cca_desktop_original_dev_session` (mirrors to `cca_token` & `cca_user`, plus offline login fallback via SHA-256 vault `cca_offline_vault`)
  - `review-frontend`: `cca_reviewer_token`, `cca_reviewer_user`
  - `student-frontend`: `cca_student_token`, `cca_student_user`

### Role Enforcement & Guards
- **Roles:** `developer` (superuser), `admin`, `staff`, `manager`, `instructor`, `reviewer`, `student`.
- **Frontend Protection:**
  - `admin-frontend`: `ProtectedRoute.jsx` checks `roles.some(r => ['admin', 'developer'].includes(r))`. *(Note: `/database` & `/server-editor` share this generic guard.)*
  - `staff-frontend`: `ProtectedRoute.jsx` allows `['staff', 'manager', 'instructor', 'developer', 'reviewer', 'admin']`; `DeveloperRoute.jsx` requires `['developer', 'admin']`. Enforces live maintenance mode (`maintenance.active`), per-user allowlist/blocklist (`allowed_user_ids`, `blocked_user_ids`), and module-level restrictions (`user_restricted_routes`) via `get_public_maintenance.php` + Pusher `community-channel` (`system-maintenance-update`).
  - `Attendance-Desktop`: Mirrors `staff-frontend`'s `ProtectedRoute` + `DeveloperRoute` + `user_restricted_routes` + alias-aware `ModuleMaintenanceView` directly inside `App.jsx`.
  - `review-frontend` / `student-frontend`: `AuthContext` checks `'reviewer'` or `'student'` role during login/verify; `ProtectedRoute` checks `Boolean(currentUser)`.
- **Backend Protection (Observed Gap):** Only `admin/database/*`, `admin/code_editor/*`, `developer/*` (except 4 files), `events/*`, `auth/{verify,logout}.php`, `breaks/manage_mango_vault.php`, and (partially) `proxy_punch.php` & `meetings/create_meeting.php` enforce `user_tokens` checks.

---

## 7. # API SUMMARY & MAP

All endpoints live under `server/api/` (**373 PHP files** excluding `libs/`). Most accept `php://input` JSON, form POST, or query params and return `{"status": "success"|"error", ...}` unless otherwise noted. Complete per-file IO/param dump generated during audit at step 133.

| Module Folder | File Count | Auth Guarded? | Key Endpoints & Purpose | Core Tables |
|---|---|---|---|---|
| Root `api/` | 3 | None | `server_time.php`, `server_native_time.php`, `check_server_timezone.php` | None |
| `auth/` | 4 | Inline `user_tokens` (`verify`, `logout`) | `login.php`, `verify.php`, `logout.php`, `sync.php` (unauthenticated user lookup/create) | `users`, `user_roles`, `user_tokens`, `employees`, `reviewers`, `students` |
| `admin/app_version/` | 3 | None | `get_releases.php`, `publish_release.php` (`.exe` -> R2 + Pusher), `toggle_force_update.php` | `app_releases`, `staff_app_versions` |
| `admin/attendance/` | 9 | Partial (`proxy_punch.php`) | `get_daily_roster.php`, `update_attendance.php`, `proxy_punch.php`, `get_disputes.php`, `resolve_dispute.php`, `get_attendance_device_logs.php`, `get_proxy_logs.php` | `attendance`, `attendance_disputes`, `attendance_device_logs`, `attendance_proxy_logs` |
| `admin/code_editor/` | 5 | `verifyCodeEditorAccess` (`admin\|developer`) | `list_files.php`, `get_file.php`, `save_file.php` (auto-backup), `create_file.php` | `user_tokens`, `users`, `user_roles` |
| `admin/courses/` | 16 | None | `get/save_courses`, `get/save_module`, `upload_course_media.php`, CRUD under `milestones/`, `lessons/`, `assignments/`, `quizzes/` (`seed_modules.php` broken) | `courses`, `course_milestones`, `course_modules`, `course_lessons`, `course_assignments`, `course_quizzes`, `course_quiz_questions` |
| `admin/dashboard/` | 3 | None | `get_stats.php`, `get_today_attendance_list.php`, `get_reviewer_summary_widget.php` | `attendance`, `tasks`, `leave_requests`, `employees` |
| `admin/database/` | 9 | `verifyAdminDbAccess` (`admin\|developer`) | `get_tables.php`, `get_table_data.php`, `insert/update/delete_row.php`, `run_query.php`, `get_system_health.php`, `delete_r2_object.php` | `information_schema`, dynamic tables |
| `admin/departments/` | 1 | None | `get_departments.php` | `departments` |
| `admin/holidays/` | 4 | None | `get_holidays.php`, `save_holiday.php`, `delete_holiday.php`, `HolidayHelper.php` | `holidays`, `attendance` |
| `admin/leave/` | 2 | None | `get_all_leaves.php`, `update_leave_status.php` (pre-creates `'Student Leave'` rows) | `leave_requests`, `attendance`, `employees` |
| `admin/payroll/` | 11 | None | `get_all_schemes.php`, `save_scheme.php`, `get_payroll_forecast.php`, `get_staff_payroll_details.php`, `sync_attendance_earnings.php`, `manual_adjustment.php`, `get/process_withdrawals.php`, `get/toggle_cycle_unlock.php` | `staff_pay_schemes`, `staff_work_earnings`, `staff_withdrawals`, `payroll_cycle_controls` |
| `admin/reviewer/` | 6 | None | `create/update/delete_reviewer.php`, `get_all_reviewers.php`, `assign_reviewer_team.php`, `get_reviewer_team.php` | `users`, `reviewers`, `employees`, `tasks` |
| `admin/screen_monitor/` | 2 | None | `get_idle_alerts.php`, `acknowledge_idle_alert.php` | `staff_idle_alerts`, `staff_heartbeats` |
| `admin/staff/` | 6 | None | `get_all_staff.php`, `get_staff_profile.php`, `create/update/delete_staff.php`, `approve_student_status.php` | `users`, `employees`, `user_roles`, `departments` |
| `admin/storage/` | 3 | None | `get_storage_settings.php`, `save_storage_settings.php`, `test_storage_connection.php` | `system_storage_settings` |
| `admin/student_logs/` | 2 | None | `get_all_student_logs.php`, `review_student_log.php` | `student_daily_logs`, `user_credits` |
| `admin/students/` | 11 | None | `get_students.php`, `save/delete_student.php`, `enroll_student.php`, `transfer_course.php`, `promote_student.php`, `get/manage_typing & pentool` (`run_enroll_user_14.php` broken) | `students`, `student_enrollments`, `student_typing_*`, `student_pentool_stage_progress` |
| `admin/tasks/` | 10 | None | `get_all_tasks.php`, `create/edit/delete_task.php`, `update_task_assignee/status/checklist.php`, `task_image_upload.php`, `get_workload.php`, `get_task_logs.php` | `tasks`, `task_logs`, `task_categories`, `task_blueprint_variants` |
| `ai/` | 1 | None | `precheck_submission.php` (Gemini/OpenRouter quality check) | `tasks`, `task_categories` |
| `app_version/` | 3 | None | `check_update.php`, `get_latest_release.php`, `log_version.php` | `app_releases`, `staff_app_versions` |
| `attendance/` | 9 | None | `check_in.php`, `check_out.php`, `get_attendance.php`, `dispute.php`, `get_my_idle_status.php`, `sync_offline.php`, `sync_offline_idle.php`, `AttendanceSecurityHelper.php` | `attendance`, `attendance_device_logs`, `attendance_disputes`, `staff_idle_alerts` |
| `blogs/` | 11 | None | `get_blogs.php`, `get_blog_details.php`, `create/update/delete_blog.php`, `react_blog.php`, `add/delete_comment.php`, `get_blog_readers.php`, `upload_blog_image.php` | `academy_blogs`, `blog_comments`, `blog_reads`, `blog_reactions` |
| `brand/` | 2 | None | `get_brand_resources.php`, `manage_brand_resource.php` | `cca_brand_resources` |
| `breaks/` | 25 | `manage_mango_vault.php` (`verifyDeveloperAccess`) | `BreakDbHelper.php`, `get_mango_break_bank.php`, `request/start/end/claim_mango_break.php`, `get_live_breaks.php`, `manage_prayer_schedule.php`, `salah/*`, `trades/*` (`backfill_tiffin_delta.php` broken) | `user_breaks`, `staff_salah_logs`, `staff_overtime_trades`, `mango_vault_ledger`, `center_prayer_schedules` |
| `categories/` | 5 | None | `get/create/update/delete_category.php`, `category_helper.php` | `task_categories` |
| `chat/` | 19 | None | `get_chats.php`, `get_messages.php`, `send_message.php`, `create_chat.php`, `edit/delete/forward_message.php`, `mark_read.php`, `toggle_reaction.php`, `block_user.php`, `download_file.php` | `chats`, `chat_participants`, `chat_messages`, `chat_message_receipts`, `chat_message_reactions`, `chat_blocks` |
| `community/` | 9 | None | `get_feed.php`, `create/delete/pin_post.php`, `toggle_like.php`, `add_comment.php`, `upload_post_image.php`, `get_mention_users.php` | `community_posts`, `community_likes`, `community_comments` |
| `content_studio/` | 9 | None | `create_project.php`, `get_projects.php`, `get_project_details.php`, `update_stage_deliverable.php`, `add_review_timestamp.php`, `approve_or_revise.php`, `publish_youtube.php` | `content_studio_projects`, `content_studio_reviews`, `content_studio_stage_logs` |
| `credits/` | 5 | None | `get_wallet.php`, `get_users.php`, `send_credits.php`, `admin_adjust.php`, `CreditHelper.php` | `user_credits`, `credit_transactions` |
| `crons/` | 6 | None | `auto_checkout.php`, `auto_tiffin.php`, `auto_prayer_break.php`, `cron_absent_manager.php`, `backfill_past_absents.php`, `migrate_categories.php` | `attendance`, `user_breaks`, `holidays`, `notifications` |
| `dashboard/` | 1 | None | `get_leaderboard.php` | `users`, `tasks`, `attendance`, `user_credits` |
| `developer/` | 17 | 13 guarded (`verifyDeveloperAccess`), 4 open | `impersonate_user.php`, `toggle_maintenance.php`, `get_public_maintenance.php`, `get_error_log.php`, `get_api_directory.php`, `export_*_snapshot.php`, `run_cron.php`, `run_janitor_clean.php`, `dispatch_websocket_event.php` | `user_tokens`, `dev_impersonation_logs`, `maintenance_status.json` |
| `emails/` | 2 | None | `EmailHelper.php` (PHPMailer SMTP), `test_email.php` | `email_templates` |
| `events/` | 13 | All endpoints (`EventAuthHelper`) | `create_event.php`, `get_events.php`, `get_event_details.php`, `manage_invites.php`, `update_rsvp.php`, `record/verify_payment.php`, `log/delete_expense.php`, `settle_event.php`, `upload_event_file.php` | `team_events`, `event_participants`, `event_contributions`, `event_expenses`, `event_media` |
| `gamification/` | 3 | None | `get_my_career.php`, `get_leaderboard.php`, `GamificationHelper.php` | `staff_gamification_profiles`, `staff_badges`, `staff_xp_ledger` |
| `leave/` | 4 | None | `apply_leave.php`, `get_my_leaves.php`, `get_student_quota.php`, `StudentLeaveHelper.php` | `leave_requests`, `attendance`, `employees` |
| `meetings/` | 14 | Partial (`create_meeting`, `sync_drive_vault`) | `create_meeting.php`, `get_meetings.php`, `end_meeting.php`, `log_attendance.php`, `manage_host.php`, `send/get/pin_message.php`, `upload_recording_drive.php`, `sync_drive_vault.php` | `academy_meetings`, `meeting_attendance_logs`, `meeting_messages` |
| `notifications/` | 4 | None | `get_notifications.php`, `mark_as_read.php`, `delete_notification.php`, `notification_helper.php` | `notifications` |
| `payroll/` | 12 | None | `OvertimeEngine.php`, `PayrollLedger.php`, `PayrollSync.php`, `PayrollHelper.php`, `get_my_payroll.php`, `request_withdrawal.php`, `record_timer_session.php`, `get/save_payout_settings.php` | `staff_work_earnings`, `staff_withdrawals`, `staff_pay_schemes`, `staff_contract_tiers`, `payroll_cycle_controls`, `staff_payout_settings` |
| `productivity/` | 5 | None | `get/save_daily_plan.php`, `get/save_scratchpad.php`, `ProductivityHelper.php` | `staff_daily_plans`, `staff_scratchpads` |
| `profile/` | 4 | None | `get_my_stats.php`, `update_profile.php`, `change_password.php`, `upload_pictures.php` | `users`, `employees` |
| `reports/` | 5 | None | `get_all_staff_report.php`, `get_attendance_report.php`, `get_task_report.php`, `get_reviewer_micro_analytics.php`, `get_schema.php` | `attendance`, `tasks`, `task_reviews`, `task_marketplace_submissions` |
| `reviewer/` | 10 | None | `get_pending/completed/rejected_reviews.php`, `update_task_status.php`, `submit_final_delivery.php`, `get_final_delivery.php`, `get_my_team.php`, `get_team_stats.php`, `get_activity_heatmap.php`, `get_daily_report.php` | `tasks`, `task_reviews`, `task_final_deliveries`, `task_logs` |
| `screen_monitor/` | 6 | None | `heartbeat.php`, `get_active_staff.php`, `signal.php`, `upload_workstation_video.php`, `get_workstation_videos.php`, `get_my_workstation_logs.php` | `staff_heartbeats`, `staff_idle_alerts`, `staff_workstation_videos` |
| `security_deposit/` | 5 | None | `get_all_deposits.php`, `get_security_deposit.php`, `save_security_deposit.php`, `record_manual_deposit.php`, `SecurityDepositHelper.php` | `staff_security_deposits`, `staff_security_deposit_ledger` |
| `settings/` | 4 | None | `get/update_system_settings.php`, `get/update_user_settings.php` | `system_settings`, `user_settings` |
| `student/` | 24 | None | `dashboard.php`, `enroll_course.php`, `get_all/my_courses.php`, `assignments.php`, `courses/{get_course_curriculum,update_lesson_progress,quiz,notes,discussions,assignment_submission}.php`, `daily_logs/*`, `foundations/*` | `students`, `student_enrollments`, `student_lesson_*`, `student_quiz_attempts`, `student_submissions`, `student_daily_logs`, `student_typing_*`, `student_pentool_*` |
| `tasks/` | 20 | None | `get_my_tasks.php`, `get_task_details.php`, `claim_task.php`, `create_self_task.php`, `update_task_status/checklist.php`, `start/pause_timer.php`, `task_comments.php`, `marketplace_submissions.php`, `architect_blueprint.php`, `blueprint_variants.php`, `get_upload_presigned_url.php`, `upload_*_task_file*.php`, `download_file/original.php`, `sync_offline_tasks.php` | `tasks`, `task_logs`, `task_history`, `task_comments`, `task_submissions`, `task_blueprint_variants`, `task_marketplace_submissions` |

---

## 8. # IMPORTANT DATA FLOWS

### A. Desktop Surveillance, Inactivity Watchdog & Remote Input Injection
```mermaid
sequenceDiagram
    participant CSharp as input_injector.exe (Win32)
    participant Main as electron/main.cjs
    participant Ctx as WorkstationMonitorContext.jsx
    participant Rec as WorkstationRecorderService.js
    participant Stream as ScreenStreamService.js
    participant API as screen_monitor/* + Pusher
    participant Admin as Admin LiveScreenMonitor.jsx

    Note over Ctx: Active whenever check_in && !check_out
    Ctx->>Stream: start(user) -> subscribes screen-staff-{id}
    Ctx->>Rec: startRecording(user)
    Rec->>Main: getScreenSources / getDisplayMedia (auto-approved)
    Main-->>Rec: Primary Screen Stream (1080p)
    loop Every 30 min chunk
        Rec->>Main: saveSpoolVideo(.webm + .meta.json)
        Rec->>API: POST upload_workstation_video.php -> Google Drive CCA_Vault
    end
    loop Every 1.5s / 20s
        CSharp-->>Main: ACTIVE_WINDOW + RUNNING_APPS
        Main-->>Ctx: IPC active-window-changed
        Ctx->>API: heartbeat.php (30s) + Pusher staff-active-window
    end
    loop 10s Watchdog (>300s idle)
        Main-->>Ctx: IPC inactivity-status-changed
        Ctx->>API: signal.php (staff-idle -> staff_idle_alerts) + OS notification
    end
    Admin->>API: signal.php (request-stream -> screen-staff-{id})
    Stream<-->Admin: WebRTC SDP/ICE via Pusher -> Live 24fps Stream
    Admin->>Stream: RTCDataChannel / control-command (mouse/keys)
    Stream->>Main: sendRemoteInput -> stdin to input_injector.exe
```

### B. Student Academic Leave -> Pure Overtime Flow
1. Staff applies via `LeaveView.jsx` / `Leave.jsx` (`POST api/leave/apply_leave.php`), passing student institution details and quota checks (`get_student_quota.php`).
2. Admin approves via `LeaveManagement.jsx` (`POST api/admin/leave/update_leave_status.php`), which pre-creates `attendance` rows (`status = 'Student Leave'`, `check_in = NULL`).
3. If staff voluntarily works that day and punches in (`POST api/attendance/check_in.php`), `check_in.php` updates the `'Student Leave'` row without blocking and keeps `'Student Leave'` status.
4. `OvertimeEngine::calculate()` & `BreakDbHelper::getAvailableMangoMinutes()` classify Fridays, `holidays`, and approved `'Student Academic Leave'` / `'Student Leave'` dates as `expected_hours = 0` — turning 100% of net worked seconds into pure Overtime (`0` shortfall / `0` penalty).

### C. Maintenance & Module Route Restriction Enforcement (`staff-frontend` & `Attendance-Desktop`)
1. Developer toggles global maintenance or per-user `user_restricted_routes` in `TelemetryTab.jsx` (`POST api/developer/toggle_maintenance.php`), writing `server/config/maintenance_status.json` and broadcasting Pusher event `system-maintenance-update` on `community-channel`.
2. `ProtectedRoute.jsx` (`staff-frontend`) and `App.jsx` (`Attendance-Desktop`) re-fetch `GET api/developer/get_public_maintenance.php?user_id=...`.
3. `developer` / `admin` / active impersonation sessions bypass locks; blocked users or non-allowed users under global maintenance see full lockout; module-restricted routes render `ModuleMaintenanceView` inline inside `AuthenticatedLayout` / Desktop shell.

### D. Reviewer Task Completion & Final R2 Delivery
1. Staff moves task to `In Review` via `Tasks` -> `update_task_status.php` (files uploaded via R2 presigned PUT or multipart `upload_task_files.php`).
2. Reviewer opens `PendingReviews.jsx`, inspects deliverables/AI scanner, submits rating/tags + final PSD/JPG via `POST api/reviewer/submit_final_delivery.php` (multipart -> Cloudflare R2 -> `task_final_deliveries` + `task_reviews` + `CreditHelper` credit award -> `tasks.status = 'Completed'`).

---

## 9. # FEATURE INVENTORY

| Feature | Frontend | Backend | API (`server/api/`) | Database | Status | Important Files |
|---|---|---|---|---|---|---|
| **Auth, Roles & Impersonation** | All 6 apps | `auth/`, `developer/` | `login`, `verify`, `logout`, `impersonate_user` | `users`, `user_roles`, `user_tokens`, `dev_impersonation_logs` | Active | `AuthContext.jsx`, `developer_guard.php`, `impersonate_user.php` |
| **Attendance & Geofence** | Admin, Staff, `Attendance-Desktop` | `attendance/`, `admin/attendance/` | `check_in`, `check_out`, `get_attendance`, `proxy_punch`, `dispute`, `sync_offline` | `attendance`, `attendance_device_logs`, `attendance_disputes`, `attendance_proxy_logs` | Active | `AttendanceSecurityHelper.php`, `WorkstationMonitorContext.jsx` |
| **Screen Monitor, Remote Input & 30m Video Vault** | Admin, `Admin-Desktop`, Staff, `Attendance-Desktop` | `screen_monitor/`, `admin/screen_monitor/` | `heartbeat`, `signal`, `upload_workstation_video`, `get_workstation_videos`, `get_idle_alerts` | `staff_heartbeats`, `staff_idle_alerts`, `staff_workstation_videos` | Active | `main.cjs`, `input_injector.cs`, `ScreenStreamService.js`, `WorkstationRecorderService.js`, `LiveScreenMonitor.jsx` |
| **Tiffin, Prayer, Salah & Mango Break Tree** | Staff, `Attendance-Desktop`, Admin | `breaks/` | `get_mango_break_bank`, `request/start/end_break`, `claim_mango_break`, `salah/*`, `trades/*`, `manage_mango_vault` | `user_breaks`, `center_prayer_schedules`, `staff_salah_logs`, `staff_overtime_trades`, `mango_vault_ledger` | Active | `BreakDbHelper.php`, `BreakSchema.php`, `DailySalahTracker.jsx`, `MangoBreakTree.jsx`, `P2POvertimeMarket.jsx` |
| **Payroll Wallet, Tiers & Security Deposit** | Admin, `Admin-Desktop`, Staff, `Attendance-Desktop` | `payroll/`, `admin/payroll/`, `security_deposit/` | `get_my_payroll`, `get_staff_payroll_details`, `request/process_withdrawal`, `toggle_cycle_unlock`, `get/save_security_deposit` | `staff_pay_schemes`, `staff_contract_tiers`, `staff_work_earnings`, `staff_withdrawals`, `payroll_cycle_controls`, `staff_security_deposits*` | Active | `OvertimeEngine.php`, `PayrollLedger.php`, `PayrollManagement.jsx`, `PayrollWallet.jsx` |
| **Tasks & Marketplace Tracking** | Admin, Staff, Review, Both Desktops | `tasks/`, `admin/tasks/`, `categories/`, `reviewer/`, `ai/` | `create_task`, `get_my_tasks`, `get_upload_presigned_url`, `submit_final_delivery`, `marketplace_submissions` | `tasks`, `task_categories`, `task_reviews`, `task_final_deliveries`, `task_marketplace_submissions` | Active | `TaskOversight.jsx`, `PendingReviews.jsx`, `Tasks.jsx`, `CreditHelper.php` |
| **Content Studio** | Admin, Staff, Review, Both Desktops | `content_studio/` | `create_project`, `get_projects`, `update_stage_deliverable`, `approve_or_revise`, `publish_youtube` | `content_studio_projects`, `content_studio_reviews`, `content_studio_stage_logs` | Active | `ContentStudio.jsx`, `VideoReviewQA.jsx`, `ContentStudioHelper.php` |
| **Messages & Community / Blogs / Events** | Admin, Staff, Both Desktops | `chat/`, `community/`, `blogs/`, `events/` | `send_message`, `get_chats`, `create_post`, `create_blog`, `create_event`, `settle_event` | `chats*`, `chat_blocks`, `community_*`, `academy_blogs*`, `team_events*` | Active | `useMessages.js`, `EventAuthHelper.php`, `EventDbHelper.php`, `TeamEvents.jsx` |
| **Student LMS & Foundations** | Student, Admin, `Admin-Desktop` | `student/`, `admin/courses/`, `admin/students/`, `admin/student_logs/` | `get_course_curriculum`, `assignment_submission`, `save_typing_session`, `save_pentool_progress`, `save_daily_log` | `courses*`, `student_enrollments`, `student_submissions`, `student_daily_logs`, `student_typing_*`, `student_pentool_*` | Active | `CoursePlayer.jsx`, `TypingLab.jsx`, `PenToolLab.jsx`, `CoursesAndCurriculum.jsx` |
| **Live Meetings & Whiteboard** | Admin (active), Staff (Sidebar link commented out), Desktop (excluded) | `meetings/` | `create_meeting`, `get_meetings`, `end_meeting`, `upload_recording_drive` | `academy_meetings`, `meeting_attendance_logs`, `meeting_messages` | Incomplete on Staff / Excluded on Desktop | `MeetingRoomView.jsx`, `useMeetingWebRTC.js`, `staff-frontend/src/components/Sidebar.jsx` |
| **Desktop Packaging & Option 2 NSIS Wizard** | `Attendance-Desktop`, `Admin-Desktop` | `app_version/`, `admin/app_version/` | `check_update`, `log_version`, `publish_release` | `app_releases`, `staff_app_versions` | Active (v2.1.0 Staff rebuilt Dec 2) | `Attendance-Desktop/package.json`, `build/installer.nsh`, `UpdateService.js` |

---

## 10. # EXISTING ISSUES

### Critical Security Concerns (Verified)
1. **Unauthenticated Backend Surface (~324 of 373 PHP API files):** Most endpoints under `admin/staff/`, `admin/payroll/`, `admin/students/`, `admin/courses/`, `admin/tasks/`, `admin/app_version/`, `attendance/`, `breaks/`, `credits/`, `payroll/`, `reviewer/`, `screen_monitor/`, `student/`, and `tasks/` do **not** validate `user_tokens` Bearer/body tokens — they trust client-supplied `user_id`, `admin_id`, or `reviewer_user_id`.
2. **Local File Inclusion (LFI) & Arbitrary SSRF:**
   - `server/api/tasks/download_file.php` & `download_original.php` resolve relative paths against `server/` root without directory jail, enabling unauthenticated reads of `.env` and `config/google_drive_credentials.json`; `download_file.php` also fetches arbitrary URLs via `curl_exec`.
   - `server/api/chat/download_file.php` checks `strpos($file_path, 'uploads/') === 0` before `realpath()`, permitting `uploads/../../.env`.
3. **Token Auth Bypasses:**
   - `api/admin/attendance/proxy_punch.php` & `api/meetings/create_meeting.php` fall back to querying `users WHERE id = :id` if `token` is omitted.
   - `api/auth/sync.php` exposes/creates student users by `email` with no token or password check.
   - `api/developer/get_dev_status.php`, `get_public_maintenance.php`, `test_ping.php`, `proxy_punch.php` lack `verifyDeveloperAccess`.
4. **Hardcoded Credentials & Disabled TLS Verification:**
   - R2 keys/account ID hardcoded in `config/r2.php`, `config/R2Client.php`, and 6 upload endpoints; Pusher keys hardcoded in `PusherHelper.php` and across frontend components; `config/google_drive_credentials.json` is not in `server/.gitIgnore`.
   - `CURLOPT_SSL_VERIFYPEER = false` / `verify_peer => false` in `R2Client.php`, `GoogleDriveClient.php`, `EmailHelper.php`, `tasks/download_file.php`, and `breaks/polish_break_note.php`.
5. **Wildcard / Reflected CORS:** ~60+ PHP endpoints send `Access-Control-Allow-Origin: *` or echo arbitrary `HTTP_ORIGIN` with `Access-Control-Allow-Credentials: true` (`tasks/get_upload_presigned_url.php`, `upload_task_files.php`).

### Bugs, Broken Files & Technical Debt
1. **Broken PHP Includes (Fatal runtime errors):**
   - `api/breaks/backfill_tiffin_delta.php` (`require '../db.php'`, `getDB()` missing).
   - `api/admin/students/run_enroll_user_14.php` & `api/admin/courses/seed_modules.php` (`../../../migrations/...` missing).
2. **`user_tokens.expires_at` Dependency in `auth/login.php`:** Inserts `(user_id, token)` without `expires_at`, while `verify.php` & guards filter `expires_at > NOW()`.
3. **Frontend Bugs Observed:**
   - `staff-frontend/src/routes/ProtectedRoute.jsx:257`: Falls back to wrong Pusher key `'ab2bf16a69efaf44c4fa'` (every other listener uses `'82a63711fed4b73bd74d'`).
   - `useDatabaseManager.js:472` (both `staff-frontend` and `Attendance-Desktop`): `handleExecuteSql` reads only `cca_admin_token`, ignoring `cca_token` / `cca_desktop_token`.
   - `Attendance-Desktop/src/components/Messages/useMessages.js:7` & `DeveloperProxyAttendance.jsx:11`: Bypass `getApiBase()` (`VITE_API_BASE_URL` hardcoded instead of reading `cca_api_base_url`).
   - `staff-frontend/src/routes/ProtectedRoute.jsx:14-32`: `MODULE_NAMES` omits `/events`, `/workstation`, `/career`, `/productivity`, `/simulator`.
   - `admin-frontend/src/components/ThemeToggle.jsx` & `Login.jsx` bypass `ThemeContext`, creating 3 conflicting `theme` defaults (`system` / `light` / `dark`); same in `review-frontend/src/pages/Login.jsx` (plus duplicate `<ThemeProvider>` in `App.jsx` and `main.jsx`).
   - `staff-frontend/src/pages/DesktopAppDownload.jsx:23`: `'4545 MB'` typo & stale fallback strings vs `v2.1.0`.
   - `breaks/polish_break_note.php` targets invalid model names (`gemini-3.5-flash-lite`, etc.); `config/SmsHelper.php` live mode is a stub; `OPENROUTER_API_KEY` and `GEMINI_API_KEY` are empty in `server/.env`.
4. **Code Duplication & Monolithic Components:**
   - Shared UI utilities (`Toast`, `CreditWalletModal`, `TaskDeliverablesViewer`, `CustomSelect`, `fileDownloader.js`, `soundFx.js`) copy-pasted across `admin`, `staff`, `review`, and Desktop apps with drift.
   - Multi-thousand-line JSX files (`PayrollManagement.jsx` 3,428 lines, `CoursesAndCurriculum.jsx` 2,644, `PendingReviews.jsx` 2,615, `AgenticTaskModal.jsx` 2,168) plus leftover template files in `review-frontend/src/` (`main.ts`, `counter.ts`, `style.css`) and mock R2 data fallback in `SystemOverviewTab.jsx:76-248`.

---

## 11. # CRITICAL FILES

- **Backend Core:** [database.php](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/server/config/database.php), [env.php](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/server/config/env.php), [cors.php](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/server/config/cors.php), [R2Client.php](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/server/config/R2Client.php), [GoogleDriveClient.php](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/server/config/GoogleDriveClient.php), [PusherHelper.php](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/server/config/PusherHelper.php), [storage.php](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/server/config/storage.php)
- **Backend Domain Engines & Guards:** [OvertimeEngine.php](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/server/api/payroll/OvertimeEngine.php), [PayrollLedger.php](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/server/api/payroll/PayrollLedger.php), [BreakDbHelper.php](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/server/api/breaks/BreakDbHelper.php), [BreakSchema.php](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/server/api/breaks/BreakSchema.php), [AttendanceSecurityHelper.php](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/server/api/attendance/AttendanceSecurityHelper.php), [developer_guard.php](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/server/api/developer/developer_guard.php), [admin_db_guard.php](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/server/api/admin/database/admin_db_guard.php), [EventAuthHelper.php](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/server/api/events/EventAuthHelper.php)
- **Web Shells & Auth:** [admin-frontend/src/App.jsx](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/admin-frontend/src/App.jsx), [staff-frontend/src/App.jsx](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/staff-frontend/src/App.jsx), [staff-frontend/src/routes/ProtectedRoute.jsx](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/staff-frontend/src/routes/ProtectedRoute.jsx), [review-frontend/src/App.jsx](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/review-frontend/src/App.jsx), [student-frontend/src/App.jsx](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/student-frontend/src/App.jsx)
- **Desktop Core (`Attendance-Desktop` & `Admin-Desktop`):** [main.cjs](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/Staff_Apps/Attendance-Desktop/electron/main.cjs), [preload.cjs](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/Staff_Apps/Attendance-Desktop/electron/preload.cjs), [input_injector.cs](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/Staff_Apps/Attendance-Desktop/electron/input_injector.cs), [WorkstationMonitorContext.jsx](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/Staff_Apps/Attendance-Desktop/src/context/WorkstationMonitorContext.jsx), [ScreenStreamService.js](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/Staff_Apps/Attendance-Desktop/src/services/ScreenStreamService.js), [WorkstationRecorderService.js](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/Staff_Apps/Attendance-Desktop/src/services/WorkstationRecorderService.js), [OfflineQueueService.js](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/Staff_Apps/Attendance-Desktop/src/services/OfflineQueueService.js), [Attendance-Desktop/package.json](file:///c:/Users/CCAcademy/Desktop/kabir-workspace/CreateiveComputerAcademy/Staff_Apps/Attendance-Desktop/package.json)

---

## 12. # MASTER BLUEPRINT

1. **Project Overview:** Full-stack Creative Computer Academy (CCA) Workforce, Payroll, QA Review, Live Surveillance, Collaboration, and Student LMS Ecosystem.
2. **Technology Stack:** React 19 + React Router 7 + Vite 8/6 + Tailwind v3/v4 + Electron 35 + C# Win32 `.exe` + Vanilla PHP (PDO) + MySQL + Pusher + Cloudflare R2 + Google Drive + PHPMailer.
3. **Complete Folder Structure:** 4 web Vite roots (`admin-frontend`, `staff-frontend`, `review-frontend`, `student-frontend`), 2 Electron desktop packages (`Staff_Apps/Attendance-Desktop`, `Admin_Apps/Admin-Desktop`), and 1 PHP API server (`server/config/`, `server/api/` 30 module folders + `libs/PHPMailer/`, `server/backups/`, `server/data/`).
4. **Frontend Architecture:** Role-separated SPA portals (`5173–5176`) + two frameless Electron desktop shells (`5180`, `5185`). `staff-frontend` & `Attendance-Desktop` keep near-1:1 UI/API parity except unfinished Live Meetings.
5. **Backend Architecture:** Stateless procedural PHP REST endpoints organized per feature domain; shared configuration bootstrapped from `server/config/env.php` + `database.php`.
6. **PHP Architecture:** Request inputs normalized via `json_decode(file_get_contents('php://input'), true)` + `$_POST`/`$_GET`; domain engines implemented as static PHP helper classes (`OvertimeEngine`, `BreakDbHelper`, `CreditHelper`, `EventDbHelper`, `GamificationHelper`).
7. **React Architecture:** Context API (`AuthContext`, `ThemeContext`, `LanguageContext`, `SearchContext`, `ChatBgContext`, `WorkstationMonitorContext`) + custom hooks (`useMessages`, `useTaskOversight`, `useDeveloperConsole`, `useDatabaseManager`, `useMasterReport`, `useServerTime`) + direct `axios`/`fetch` calls without a unified global client in web apps (unlike `Attendance-Desktop/src/utils/api.js`).
8. **Database Architecture:** Single MySQL schema (`u647959341_cca_manage_db`, `utf8mb4`, UTC+6) combining ~44 baseline core tables with ~54 JIT `CREATE TABLE IF NOT EXISTS` tables initialized on demand.
9. **Database Relationship Map:** Center entity is `users.id`, branching into `employees` / `reviewers` / `students`, `attendance` + `user_breaks` -> `staff_work_earnings`, `tasks` -> `task_reviews` & `task_final_deliveries`, `courses` -> `student_enrollments` & `student_submissions`, `team_events` -> `event_*`, and `chats` -> `chat_messages`.
10. **Authentication Flow:** `POST api/auth/login.php` issues 64-char hex opaque token in `user_tokens` -> saved in role-scoped `localStorage` keys -> verified at startup via `POST api/auth/verify.php`.
11. **Authorization / Role System:** `developer` >= `admin` > `staff` / `manager` / `instructor` > `reviewer` > `student`. Global & per-route maintenance enforcement on Staff Web + Staff Desktop via `get_public_maintenance.php`.
12. **API Architecture:** 373 PHP scripts returning `status`/`message`/payload JSON; R2 presigned URLs for direct heavy task uploads; multipart PHP handlers for video/media uploads; Pusher triggers on state mutations.
13. **API Endpoint Map:** Full domain inventory across all 30 modules documented in **Section 7** above (verified file-by-file in `server/api/`).
14. **Feature Inventory:** 11 core product pillars tracked in **Section 9** above across web, desktop, backend, and DB layers.
15. **Component Map:** Monolithic & modular UI trees (`Dashboard/*`, `TaskOversight/*`, `Meeting/*`, `Messages/*`, `Profile/*`, `DeveloperConsole/*`, `DatabaseManager/*`, `MangoBreakTree/*`, `foundations/*`).
16. **Controller Map:** Handled directly by endpoint scripts in `server/api/<domain>/*.php` (plus `server/api/crons/*.php` for batch jobs).
17. **Service Map:** Desktop services (`WorkstationRecorderService`, `ScreenStreamService`, `OfflineQueueService`, `UpdateService`) + PHP client wrappers (`R2Client`, `GoogleDriveClient`, `PusherHelper`, `EmailHelper`, `AppVersionHelper`, `SmsHelper`).
18. **Model Map:** Associative PDO result arrays returned from `*DbHelper.php` / `*Helper.php` classes (`BreakDbHelper`, `EventDbHelper`, `BlogDbHelper`, `CommunityDbHelper`, `DailyLogDbHelper`, `SecurityDepositHelper`, `ProductivityHelper`).
19. **Important Business Logic:** SSoT weekday vs holiday/Friday/`Student Academic Leave` zero-expected-hour pure overtime (`OvertimeEngine` & `BreakDbHelper`); 60-min free daily break allowance (40m tiffin + 20m namaz) excluding Mango breaks from double-deduction; `cron_absent_manager.php` 20:00 warning / 23:15 absent execution; 30-min surveillance WebM chunking.
20. **Data Flow Map:** Real-time WebRTC/Pusher surveillance, Student Leave pure OT lifecycle, dynamic maintenance gating, and R2 final delivery documented in **Section 8**.
21. **Module Dependency Map:** `Auth` -> `Maintenance/RouteGuard` -> `Attendance` (triggers `WorkstationMonitorContext` -> `ScreenStream` + `WorkstationRecorder` + `OfflineQueue` -> feeds `OvertimeEngine` -> feeds `PayrollLedger` & `MangoBank`).
22. **Existing Bugs:** Missing `db.php`/`migrations/*` files in 3 PHP scripts; wrong Pusher fallback key in `staff-frontend/ProtectedRoute.jsx:257`; SQL runner token bug in `useDatabaseManager.js:472`; 2 Desktop components ignoring `getApiBase()`.
23. **Incomplete Features:** Live Meetings commented out in `staff-frontend` sidebar & omitted from `Attendance-Desktop`; `review-frontend/Settings.jsx` non-persistent local toggles; `SmsHelper` live stub; `LanguageContext` stub in `admin-frontend`; empty AI API keys.
24. **Security Concerns:** ~324 unauthenticated PHP endpoints, unjailed LFI/SSRF downloaders (`tasks/download_file.php`, `chat/download_file.php`), auth bypasses (`proxy_punch`, `auth/sync`, `create_meeting`), hardcoded R2/Pusher secrets, disabled TLS verification, wildcard/reflected CORS.
25. **Technical Debt:** Duplicated components (`admin`/`staff`/`review`/`Desktop`), 1,500–3,400 line JSX files, mixed JS/TS in `review-frontend`, unused `Placeholder` & mock R2 array in `admin-frontend`, inconsistent `VITE_API_BASE_URL` fallbacks.
26. **Naming Conventions:** PHP files in `snake_case.php`, PHP helpers in `PascalCaseHelper.php`; React components/pages in `PascalCase.jsx`, hooks in `useCamelCase.js`; Electron scripts in `main.cjs` / `preload.cjs`; tokens `cca_<role>_token`.
27. **Important Development Rules (from `AGENTS.md` / `GEMINI.md`):** Preserve Self-Healing JIT schemas (`*DbHelper::ensureSchema`); keep `developer` >= `admin` privilege parity and standalone `/developer/*` pages in Staff; support `cca_token` & `cca_admin_token` via `getAuthToken()`; maintain EN/BN parity in Staff `LanguageContext`; make minimal surgical edits.
28. **Critical Files:** Linked in **Section 11**.
29. **Areas That Require Extra Care:** `OvertimeEngine.php` & `BreakDbHelper.php` (must stay mathematically aligned), `main.cjs` / `input_injector.cs` / `WorkstationRecorderService.js` (surveillance reliability), `database/` & `code_editor/` guards, `auth/login.php` & `download_file.php` security surfaces.
30. **Unknown / Unclear Areas:** Detailed in **Section 13**.

---

## 13. # UNKNOWN / UNCERTAIN AREAS

1. **Full Schema DDL of ~44 Pre-Existing MySQL Tables:** `UNKNOWN — insufficient evidence in the provided codebase.` Because no `.sql` dump exists in `server/` or root, column types, indexes, triggers, and exact `DEFAULT` expressions (notably `user_tokens.expires_at` default behavior assumed by `login.php` and `verify.php`) on pre-existing tables (`users`, `employees`, `attendance`, `tasks`, `courses`, `chats`, etc.) cannot be verified offline from code alone.
2. **Host Production `.htaccess` / Apache Rewrite Rules & Live Cron Schedule:** Only `server/config/.htaccess` and `server/backups/.htaccess` exist; host root `.htaccess` and Hostinger cron execution schedules (`server/api/crons/*.php`) are external to the repository.
3. **Production Push/Secrets & External Quotas:** Whether Cloudflare R2 keys in `r2.php` or Google Drive refresh tokens in `google_drive_credentials.json` are rotated outside git, and live Hostinger MySQL size/backup retention cannot be confirmed from local workspace files.
