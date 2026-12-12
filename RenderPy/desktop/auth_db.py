"""
desktop/auth_db.py
==================
Zero-dependency SQLite persistence layer for RenderPy user authentication,
HTTP-only sessions, render jobs, and per-user video history ("My Videos").
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import threading
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple
try:
    from zoneinfo import ZoneInfo
except Exception:  # pragma: no cover
    ZoneInfo = None  # type: ignore[assignment]

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_DATA_DIR = os.path.join(PROJECT_ROOT, "data")
DEFAULT_DB_PATH = os.path.join(DEFAULT_DATA_DIR, "renderpy.db")
DEFAULT_RENDERS_ROOT = os.path.join(PROJECT_ROOT, "renders")

_USERNAME_RE = re.compile(r"^[a-zA-Z0-9_.-]{3,32}$")
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_SAFE_ID_RE = re.compile(r"^[a-zA-Z0-9_-]{4,64}$")

_SCRYPT_N = 16384
_SCRYPT_R = 8
_SCRYPT_P = 1
_SCRYPT_DKLEN = 32
DEFAULT_SESSION_TTL_DAYS = 7
MIN_USER_API_KEYS = 3
MAX_USER_API_KEYS = 200
_WHITESPACE_RE = re.compile(r"\s")


def mask_api_key(raw_key: str) -> str:
    """Return a non-secret masked preview string for UI display."""
    k = (raw_key or "").strip()
    if len(k) >= 12:
        return f"{k[:6]}••••{k[-4:]}"
    if len(k) >= 6:
        return f"{k[:2]}••••{k[-2:]}"
    return "••••" if k else ""


class AuthError(Exception):
    """Base error for authentication and validation failures."""


class AuthValidationError(AuthError):
    """Raised when user-supplied registration/login/video fields fail validation."""


class AuthConflictError(AuthError):
    """Raised when username or email already exists."""


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _iso_utc(dt: Optional[datetime] = None) -> str:
    return (dt or _utc_now()).isoformat()


def api_key_fingerprint(raw_key: str) -> str:
    """Return a non-reversible SHA-256 prefix fingerprint for per-key quota telemetry."""
    clean = (raw_key or "").strip()
    if not clean:
        return ""
    return hashlib.sha256(clean.encode("utf-8")).hexdigest()[:32]


def _pacific_tz():
    if ZoneInfo is not None:
        try:
            return ZoneInfo("America/Los_Angeles")
        except Exception:
            pass
    return timezone(timedelta(hours=-8))


def gemini_quota_window(now_utc: Optional[datetime] = None) -> Tuple[str, str]:
    """Return (YYYY-MM-DD quota day in Pacific time, next Pacific midnight UTC ISO timestamp)."""
    cur = now_utc or _utc_now()
    tz = _pacific_tz()
    local = cur.astimezone(tz)
    next_midnight_local = datetime(local.year, local.month, local.day, tzinfo=tz) + timedelta(days=1)
    return local.strftime("%Y-%m-%d"), next_midnight_local.astimezone(timezone.utc).isoformat()


def _format_countdown(seconds: float) -> str:
    sec = max(0, int(round(seconds)))
    if sec <= 0:
        return "now"
    hrs, rem = divmod(sec, 3600)
    mins, secs = divmod(rem, 60)
    if hrs > 0:
        return f"{hrs}h {mins}m"
    if mins > 0:
        return f"{mins}m {secs}s"
    return f"{secs}s"


def parse_gemini_error_telemetry(
    http_status: int,
    error_msg: str = "",
    now_utc: Optional[datetime] = None,
) -> Dict[str, Any]:
    """Extract quota limit, reset timestamp, and concise reason from Gemini HTTP error text."""
    cur = now_utc or _utc_now()
    raw = " ".join(str(error_msg or "").split())
    low = raw.lower()
    daily_limit: Optional[int] = None
    reset_at = ""

    if http_status == 200:
        return {"daily_limit": None, "reset_at": "", "short_error": ""}

    # Prefer per-day free tier request metric limit if multiple violations are listed
    m_day = re.search(
        r"limit:\s*(\d+)[^*\n]*?(?:per day|generate_content_free_tier_requests)",
        raw,
        re.IGNORECASE,
    )
    if not m_day:
        m_day = re.search(r"\blimit:\s*(\d+)\b", raw, re.IGNORECASE)
    if m_day:
        try:
            daily_limit = int(m_day.group(1))
        except Exception:
            daily_limit = None

    m_retry = re.search(
        r"retry in\s+(?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?",
        raw,
        re.IGNORECASE,
    )
    if m_retry and any(m_retry.groups()):
        try:
            h = float(m_retry.group(1) or 0)
            m = float(m_retry.group(2) or 0)
            s = float(m_retry.group(3) or 0)
            delta = timedelta(hours=h, minutes=m, seconds=s)
            if delta.total_seconds() > 0:
                reset_at = (cur + delta).isoformat()
        except Exception:
            reset_at = ""

    if http_status == 429:
        if not reset_at:
            _, default_reset = gemini_quota_window(cur)
            reset_at = default_reset
        if daily_limit == 0:
            short = "Free tier unavailable (limit: 0)"
        elif daily_limit is not None:
            short = f"Daily quota exhausted ({daily_limit}/day)"
        elif "rate" in low or "minute" in low:
            short = "Rate limit exceeded (429)"
        else:
            short = "Quota exceeded (429)"
    elif http_status == 403:
        if "free tier is not available" in low:
            short = "Free tier disabled on project (403)"
        else:
            short = "Permission denied / invalid key (403)"
    elif http_status == 401:
        short = "Unauthorized / invalid API key (401)"
    elif http_status == 404:
        short = "Model unavailable / retired (404)"
    elif http_status == 503:
        short = "Model temporarily overloaded (503)"
    elif http_status == 400:
        short = "Unsupported request for model (400)"
    else:
        short = (raw[:90] or f"Error ({http_status})").strip()

    return {
        "daily_limit": daily_limit,
        "reset_at": reset_at,
        "short_error": short,
    }


def hash_password(password: str) -> str:
    """Hash a plaintext password using scrypt with a random 16-byte salt."""
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=_SCRYPT_N,
        r=_SCRYPT_R,
        p=_SCRYPT_P,
        dklen=_SCRYPT_DKLEN,
    )
    salt_b64 = base64.b64encode(salt).decode("ascii")
    digest_b64 = base64.b64encode(digest).decode("ascii")
    return f"scrypt${_SCRYPT_N}${_SCRYPT_R}${_SCRYPT_P}${salt_b64}${digest_b64}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a password against a stored scrypt hash in constant time."""
    if not password or not stored_hash:
        return False
    try:
        algo, n_str, r_str, p_str, salt_b64, digest_b64 = stored_hash.split("$", 5)
        if algo != "scrypt":
            return False
        n = int(n_str)
        r = int(r_str)
        p = int(p_str)
        salt = base64.b64decode(salt_b64.encode("ascii"))
        expected = base64.b64decode(digest_b64.encode("ascii"))
        actual = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt,
            n=n,
            r=r,
            p=p,
            dklen=len(expected),
        )
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def _hash_session_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _validate_username(username: str) -> str:
    clean = (username or "").strip()
    if not _USERNAME_RE.match(clean):
        raise AuthValidationError(
            "Username must be 3-32 characters (letters, numbers, _, ., - only)."
        )
    return clean


def _validate_email(email: str) -> str:
    clean = (email or "").strip().lower()
    if not clean or len(clean) > 254 or not _EMAIL_RE.match(clean):
        raise AuthValidationError("Please enter a valid email address.")
    return clean


def _validate_password(password: str) -> str:
    if not isinstance(password, str) or len(password) < 8:
        raise AuthValidationError("Password must be at least 8 characters long.")
    if len(password) > 128:
        raise AuthValidationError("Password cannot exceed 128 characters.")
    return password


def _public_user(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "username": row["username"],
        "email": row["email"],
        "created_at": row["created_at"],
    }


def _video_summary_row(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "user_id": row["user_id"],
        "title": row["title"],
        "source_mode": row["source_mode"],
        "rel_path": row["rel_path"],
        "format": row["format"],
        "width": row["width"],
        "height": row["height"],
        "fps": row["fps"],
        "duration": row["duration"],
        "file_size_bytes": row["file_size_bytes"],
        "has_project_data": bool(row["has_project_data"]),
        "stream_url": f"/api/videos/{row['id']}/stream",
        "download_url": f"/api/videos/{row['id']}/stream?download=1",
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


class AuthDB:
    """Thread-safe SQLite manager for users, sessions, videos, and render jobs."""

    def __init__(
        self,
        db_path: Optional[str] = None,
        renders_root: Optional[str] = None,
    ) -> None:
        self.db_path = os.path.abspath(
            db_path or os.environ.get("RENDERPY_DB_PATH") or DEFAULT_DB_PATH
        )
        self.renders_root = os.path.abspath(
            renders_root or os.environ.get("RENDERPY_RENDERS_DIR") or DEFAULT_RENDERS_ROOT
        )
        self._lock = threading.RLock()
        os.makedirs(os.path.dirname(self.db_path), exist_ok=True)
        os.makedirs(os.path.join(self.renders_root, "users"), exist_ok=True)
        self.init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, timeout=15.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.execute("PRAGMA busy_timeout = 5000;")
        return conn

    def init_schema(self) -> None:
        """Create database tables and indexes if they do not exist."""
        with self._lock:
            conn = self._connect()
            try:
                conn.execute("PRAGMA journal_mode = WAL;")
                conn.executescript(
                    """
                    CREATE TABLE IF NOT EXISTS users (
                        id TEXT PRIMARY KEY,
                        username TEXT NOT NULL UNIQUE COLLATE NOCASE,
                        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                        password_hash TEXT NOT NULL,
                        created_at TEXT NOT NULL
                    );

                    CREATE TABLE IF NOT EXISTS sessions (
                        token_hash TEXT PRIMARY KEY,
                        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        created_at TEXT NOT NULL,
                        expires_at TEXT NOT NULL
                    );
                    CREATE INDEX IF NOT EXISTS idx_sessions_user_id
                        ON sessions(user_id);

                    CREATE TABLE IF NOT EXISTS videos (
                        id TEXT PRIMARY KEY,
                        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        title TEXT NOT NULL,
                        source_mode TEXT NOT NULL DEFAULT 'script',
                        rel_path TEXT NOT NULL,
                        format TEXT NOT NULL,
                        width INTEGER NOT NULL,
                        height INTEGER NOT NULL,
                        fps REAL NOT NULL,
                        duration REAL NOT NULL,
                        file_size_bytes INTEGER NOT NULL DEFAULT 0,
                        svg_content TEXT,
                        choreography_json TEXT,
                        script_code TEXT,
                        created_at TEXT NOT NULL,
                        updated_at TEXT NOT NULL
                    );
                    CREATE INDEX IF NOT EXISTS idx_videos_user_created
                        ON videos(user_id, created_at DESC);

                    CREATE TABLE IF NOT EXISTS render_jobs (
                        job_id TEXT PRIMARY KEY,
                        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        title TEXT NOT NULL,
                        source_mode TEXT NOT NULL DEFAULT 'script',
                        status TEXT NOT NULL,
                        progress_json TEXT,
                        error TEXT,
                        video_id TEXT REFERENCES videos(id) ON DELETE SET NULL,
                        created_at TEXT NOT NULL,
                        finished_at TEXT
                    );
                    CREATE INDEX IF NOT EXISTS idx_render_jobs_user_created
                        ON render_jobs(user_id, created_at DESC);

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

                    CREATE TABLE IF NOT EXISTS user_workspace_state (
                        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                        state_json TEXT NOT NULL,
                        updated_at TEXT NOT NULL
                    );

                    CREATE TABLE IF NOT EXISTS user_icons (
                        id TEXT PRIMARY KEY,
                        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        name TEXT NOT NULL,
                        niche TEXT NOT NULL DEFAULT '',
                        svg_content TEXT NOT NULL,
                        primary_color TEXT NOT NULL DEFAULT '#0F766E',
                        secondary_color TEXT NOT NULL DEFAULT '#FFFFFF',
                        bg_mode TEXT NOT NULL DEFAULT 'white',
                        preset TEXT NOT NULL DEFAULT 'stagger-pop',
                        speed REAL NOT NULL DEFAULT 1.0,
                        resolution TEXT NOT NULL DEFAULT '1080p',
                        ai_concept TEXT NOT NULL DEFAULT '',
                        ai_custom_css TEXT NOT NULL DEFAULT '',
                        seo_title TEXT NOT NULL DEFAULT '',
                        seo_keywords TEXT NOT NULL DEFAULT '',
                        source TEXT NOT NULL DEFAULT 'upload',
                        created_at TEXT NOT NULL,
                        updated_at TEXT NOT NULL
                    );
                    CREATE INDEX IF NOT EXISTS idx_user_icons_user_updated
                        ON user_icons(user_id, updated_at DESC);

                    CREATE TABLE IF NOT EXISTS user_api_keys (
                        id TEXT PRIMARY KEY,
                        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        label TEXT NOT NULL DEFAULT '',
                        api_key TEXT NOT NULL,
                        created_at TEXT NOT NULL
                    );
                    CREATE INDEX IF NOT EXISTS idx_user_api_keys_user_created
                        ON user_api_keys(user_id, created_at ASC);

                    CREATE TABLE IF NOT EXISTS api_key_usage (
                        key_hash TEXT NOT NULL,
                        model_id TEXT NOT NULL,
                        quota_day TEXT NOT NULL,
                        requests_ok INTEGER NOT NULL DEFAULT 0,
                        requests_err INTEGER NOT NULL DEFAULT 0,
                        daily_limit INTEGER,
                        last_status INTEGER NOT NULL DEFAULT 0,
                        reset_at TEXT NOT NULL DEFAULT '',
                        last_error TEXT NOT NULL DEFAULT '',
                        updated_at TEXT NOT NULL,
                        PRIMARY KEY (key_hash, model_id, quota_day)
                    );
                    CREATE INDEX IF NOT EXISTS idx_api_key_usage_day
                        ON api_key_usage(quota_day, key_hash);
                    """
                )
                conn.commit()
            finally:
                conn.close()

    # ── Safe Per-User Paths ───────────────────────────────────────────────────

    def get_user_root_dir(self, user_id: str) -> str:
        if not _SAFE_ID_RE.match(user_id or ""):
            raise AuthValidationError("Invalid user identifier.")
        user_dir = os.path.realpath(os.path.join(self.renders_root, "users", user_id))
        os.makedirs(user_dir, exist_ok=True)
        return user_dir

    def get_user_workspace_dir(self, user_id: str) -> str:
        ws_dir = os.path.join(self.get_user_root_dir(user_id), ".workspace")
        os.makedirs(ws_dir, exist_ok=True)
        return ws_dir

    def resolve_safe_user_path(self, rel_path: str, user_id: str) -> Optional[str]:
        """Resolve a video rel_path strictly inside this user's render directory."""
        if not rel_path or not _SAFE_ID_RE.match(user_id or ""):
            return None
        user_root = os.path.realpath(os.path.join(self.renders_root, "users", user_id))
        renders_base = os.path.realpath(self.renders_root)
        candidate = os.path.realpath(os.path.join(renders_base, rel_path))
        try:
            if os.path.commonpath([user_root, candidate]) != user_root:
                return None
        except ValueError:
            return None
        return candidate

    def is_path_in_user_dir(self, abs_path: str, user_id: str) -> bool:
        """Verify an absolute path sits strictly inside this user's render folder."""
        if not abs_path or not _SAFE_ID_RE.match(user_id or ""):
            return False
        user_root = os.path.realpath(os.path.join(self.renders_root, "users", user_id))
        candidate = os.path.realpath(abs_path)
        try:
            return os.path.commonpath([user_root, candidate]) == user_root
        except ValueError:
            return False

    # ── Users & Sessions ──────────────────────────────────────────────────────

    def register_user(self, username: str, email: str, password: str) -> Dict[str, Any]:
        clean_user = _validate_username(username)
        clean_email = _validate_email(email)
        clean_pw = _validate_password(password)

        user_id = f"usr_{uuid.uuid4().hex}"
        pw_hash = hash_password(clean_pw)
        now = _iso_utc()

        with self._lock:
            conn = self._connect()
            try:
                existing_u = conn.execute(
                    "SELECT 1 FROM users WHERE username = ? COLLATE NOCASE", (clean_user,)
                ).fetchone()
                if existing_u:
                    raise AuthConflictError("Username is already taken.")

                existing_e = conn.execute(
                    "SELECT 1 FROM users WHERE email = ? COLLATE NOCASE", (clean_email,)
                ).fetchone()
                if existing_e:
                    raise AuthConflictError("Email is already registered.")

                conn.execute(
                    """
                    INSERT INTO users (id, username, email, password_hash, created_at)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (user_id, clean_user, clean_email, pw_hash, now),
                )
                conn.commit()
                row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
                return _public_user(row)
            except sqlite3.IntegrityError as exc:
                raise AuthConflictError("Username or email already exists.") from exc
            finally:
                conn.close()

    def authenticate_user(self, identifier: str, password: str) -> Optional[Dict[str, Any]]:
        ident = (identifier or "").strip()
        if not ident or not password:
            return None

        with self._lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    """
                    SELECT * FROM users
                    WHERE username = ? COLLATE NOCASE OR email = ? COLLATE NOCASE
                    LIMIT 1
                    """,
                    (ident, ident.lower()),
                ).fetchone()
                if not row:
                    return None
                if not verify_password(password, row["password_hash"]):
                    return None
                return _public_user(row)
            finally:
                conn.close()

    def create_session(self, user_id: str, ttl_days: int = DEFAULT_SESSION_TTL_DAYS) -> str:
        raw_token = secrets.token_urlsafe(32)
        token_hash = _hash_session_token(raw_token)
        now = _utc_now()
        expires = now + timedelta(days=max(1, int(ttl_days)))

        with self._lock:
            conn = self._connect()
            try:
                conn.execute("DELETE FROM sessions WHERE expires_at <= ?", (_iso_utc(now),))
                conn.execute(
                    """
                    INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
                    VALUES (?, ?, ?, ?)
                    """,
                    (token_hash, user_id, _iso_utc(now), _iso_utc(expires)),
                )
                conn.commit()
                return raw_token
            finally:
                conn.close()

    def get_user_by_session_token(self, raw_token: str) -> Optional[Dict[str, Any]]:
        if not raw_token:
            return None
        token_hash = _hash_session_token(raw_token)
        now_iso = _iso_utc()

        with self._lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    """
                    SELECT u.*, s.expires_at AS session_expires_at
                    FROM sessions s
                    JOIN users u ON u.id = s.user_id
                    WHERE s.token_hash = ?
                    LIMIT 1
                    """,
                    (token_hash,),
                ).fetchone()
                if not row:
                    return None
                if row["session_expires_at"] <= now_iso:
                    conn.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))
                    conn.commit()
                    return None
                return _public_user(row)
            finally:
                conn.close()

    def delete_session(self, raw_token: str) -> None:
        if not raw_token:
            return
        token_hash = _hash_session_token(raw_token)
        with self._lock:
            conn = self._connect()
            try:
                conn.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash,))
                conn.commit()
            finally:
                conn.close()

    # ── Per-User Video History CRUD ───────────────────────────────────────────

    def create_video_record(
        self,
        *,
        user_id: str,
        title: str,
        source_mode: str,
        rel_path: str,
        fmt: str,
        width: int,
        height: int,
        fps: float,
        duration: float,
        file_size_bytes: int = 0,
        svg_content: Optional[str] = None,
        choreography_plan: Optional[Any] = None,
        script_code: Optional[str] = None,
        video_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        vid = video_id or f"vid_{uuid.uuid4().hex}"
        clean_title = (title or "Untitled Video").strip()[:120] or "Untitled Video"
        clean_mode = source_mode if source_mode in ("svg", "icon", "ai", "script") else "script"
        now = _iso_utc()

        choreo_text: Optional[str]
        if isinstance(choreography_plan, (dict, list)):
            choreo_text = json.dumps(choreography_plan)
        elif isinstance(choreography_plan, str) and choreography_plan.strip():
            choreo_text = choreography_plan
        else:
            choreo_text = None

        with self._lock:
            conn = self._connect()
            try:
                conn.execute(
                    """
                    INSERT INTO videos (
                        id, user_id, title, source_mode, rel_path, format,
                        width, height, fps, duration, file_size_bytes,
                        svg_content, choreography_json, script_code,
                        created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        vid,
                        user_id,
                        clean_title,
                        clean_mode,
                        rel_path,
                        fmt,
                        int(width),
                        int(height),
                        float(fps),
                        float(duration),
                        int(file_size_bytes),
                        svg_content,
                        choreo_text,
                        script_code,
                        now,
                        now,
                    ),
                )
                conn.commit()
                row = conn.execute(
                    """
                    SELECT *,
                        CASE WHEN (svg_content IS NOT NULL AND svg_content != '')
                               OR (script_code IS NOT NULL AND script_code != '')
                        THEN 1 ELSE 0 END AS has_project_data
                    FROM videos WHERE id = ? AND user_id = ?
                    """,
                    (vid, user_id),
                ).fetchone()
                return _video_summary_row(row)
            finally:
                conn.close()

    def list_user_videos(
        self,
        user_id: str,
        q: str = "",
        mode: str = "",
        limit: int = 50,
        offset: int = 0,
    ) -> Dict[str, Any]:
        safe_limit = max(1, min(100, int(limit)))
        safe_offset = max(0, int(offset))

        where_clauses = ["user_id = ?"]
        params: List[Any] = [user_id]

        search = (q or "").strip()
        if search:
            where_clauses.append("LOWER(title) LIKE ?")
            params.append(f"%{search.lower()}%")

        clean_mode = (mode or "").strip().lower()
        if clean_mode in ("svg", "icon", "ai", "script"):
            where_clauses.append("source_mode = ?")
            params.append(clean_mode)

        where_sql = " AND ".join(where_clauses)

        with self._lock:
            conn = self._connect()
            try:
                total_row = conn.execute(
                    f"SELECT COUNT(*) AS cnt FROM videos WHERE {where_sql}",
                    tuple(params),
                ).fetchone()
                total = int(total_row["cnt"]) if total_row else 0

                rows = conn.execute(
                    f"""
                    SELECT
                        id, user_id, title, source_mode, rel_path, format,
                        width, height, fps, duration, file_size_bytes,
                        created_at, updated_at,
                        CASE WHEN (svg_content IS NOT NULL AND svg_content != '')
                               OR (script_code IS NOT NULL AND script_code != '')
                        THEN 1 ELSE 0 END AS has_project_data
                    FROM videos
                    WHERE {where_sql}
                    ORDER BY created_at DESC
                    LIMIT ? OFFSET ?
                    """,
                    tuple(params + [safe_limit, safe_offset]),
                ).fetchall()

                return {
                    "videos": [_video_summary_row(r) for r in rows],
                    "total": total,
                    "limit": safe_limit,
                    "offset": safe_offset,
                }
            finally:
                conn.close()

    def get_user_video(self, user_id: str, video_id: str) -> Optional[Dict[str, Any]]:
        if not user_id or not video_id:
            return None
        with self._lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    """
                    SELECT *,
                        CASE WHEN (svg_content IS NOT NULL AND svg_content != '')
                               OR (script_code IS NOT NULL AND script_code != '')
                        THEN 1 ELSE 0 END AS has_project_data
                    FROM videos
                    WHERE id = ? AND user_id = ?
                    LIMIT 1
                    """,
                    (video_id, user_id),
                ).fetchone()
                if not row:
                    return None
                item = _video_summary_row(row)
                item["svg_content"] = row["svg_content"]
                item["script_code"] = row["script_code"]
                if row["choreography_json"]:
                    try:
                        item["choreography_plan"] = json.loads(row["choreography_json"])
                    except Exception:
                        item["choreography_plan"] = None
                else:
                    item["choreography_plan"] = None
                return item
            finally:
                conn.close()

    def rename_user_video(self, user_id: str, video_id: str, title: str) -> Optional[Dict[str, Any]]:
        clean_title = (title or "").strip()
        if not clean_title or len(clean_title) > 120:
            raise AuthValidationError("Video title must be between 1 and 120 characters.")

        now = _iso_utc()
        with self._lock:
            conn = self._connect()
            try:
                cur = conn.execute(
                    """
                    UPDATE videos
                    SET title = ?, updated_at = ?
                    WHERE id = ? AND user_id = ?
                    """,
                    (clean_title, now, video_id, user_id),
                )
                conn.commit()
                if cur.rowcount == 0:
                    return None
                row = conn.execute(
                    """
                    SELECT *,
                        CASE WHEN (svg_content IS NOT NULL AND svg_content != '')
                               OR (script_code IS NOT NULL AND script_code != '')
                        THEN 1 ELSE 0 END AS has_project_data
                    FROM videos WHERE id = ? AND user_id = ?
                    """,
                    (video_id, user_id),
                ).fetchone()
                return _video_summary_row(row) if row else None
            finally:
                conn.close()

    def delete_user_video(self, user_id: str, video_id: str) -> Optional[Dict[str, Any]]:
        with self._lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    """
                    SELECT *,
                        CASE WHEN (svg_content IS NOT NULL AND svg_content != '')
                               OR (script_code IS NOT NULL AND script_code != '')
                        THEN 1 ELSE 0 END AS has_project_data
                    FROM videos
                    WHERE id = ? AND user_id = ?
                    LIMIT 1
                    """,
                    (video_id, user_id),
                ).fetchone()
                if not row:
                    return None
                summary = _video_summary_row(row)
                conn.execute(
                    "DELETE FROM videos WHERE id = ? AND user_id = ?",
                    (video_id, user_id),
                )
                conn.commit()
                return summary
            finally:
                conn.close()

    # ── Render Job Persistence ────────────────────────────────────────────────

    def create_render_job(
        self,
        *,
        job_id: str,
        user_id: str,
        title: str,
        source_mode: str,
        status: str = "queued",
    ) -> None:
        now = _iso_utc()
        with self._lock:
            conn = self._connect()
            try:
                conn.execute(
                    """
                    INSERT INTO render_jobs (
                        job_id, user_id, title, source_mode, status,
                        progress_json, error, video_id, created_at, finished_at
                    ) VALUES (?, ?, ?, ?, ?, NULL, NULL, NULL, ?, NULL)
                    """,
                    (job_id, user_id, (title or "Untitled Video")[:120], source_mode, status, now),
                )
                conn.commit()
            finally:
                conn.close()

    def update_render_job(
        self,
        job_id: str,
        *,
        status: Optional[str] = None,
        progress: Optional[Dict[str, Any]] = None,
        error: Optional[str] = None,
        video_id: Optional[str] = None,
        finished: bool = False,
    ) -> None:
        fields: List[str] = []
        params: List[Any] = []
        if status is not None:
            fields.append("status = ?")
            params.append(status)
        if progress is not None:
            fields.append("progress_json = ?")
            params.append(json.dumps(progress))
        if error is not None:
            fields.append("error = ?")
            params.append(error)
        if video_id is not None:
            fields.append("video_id = ?")
            params.append(video_id)
        if finished:
            fields.append("finished_at = ?")
            params.append(_iso_utc())

        if not fields:
            return

        params.append(job_id)
        with self._lock:
            conn = self._connect()
            try:
                conn.execute(
                    f"UPDATE render_jobs SET {', '.join(fields)} WHERE job_id = ?",
                    tuple(params),
                )
                conn.commit()
            finally:
                conn.close()

    def get_user_render_job(self, user_id: str, job_id: str) -> Optional[Dict[str, Any]]:
        if not user_id or not job_id:
            return None
        with self._lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    """
                    SELECT * FROM render_jobs
                    WHERE job_id = ? AND user_id = ?
                    LIMIT 1
                    """,
                    (job_id, user_id),
                ).fetchone()
                return self._render_job_dict(row) if row else None
            finally:
                conn.close()

    def get_latest_user_render_job(self, user_id: str) -> Optional[Dict[str, Any]]:
        if not user_id:
            return None
        with self._lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    """
                    SELECT * FROM render_jobs
                    WHERE user_id = ?
                    ORDER BY created_at DESC
                    LIMIT 1
                    """,
                    (user_id,),
                ).fetchone()
                return self._render_job_dict(row) if row else None
            finally:
                conn.close()

    @staticmethod
    def _render_job_dict(row: sqlite3.Row) -> Dict[str, Any]:
        progress = None
        if row["progress_json"]:
            try:
                progress = json.loads(row["progress_json"])
            except Exception:
                progress = None
        return {
            "job_id": row["job_id"],
            "user_id": row["user_id"],
            "title": row["title"],
            "source_mode": row["source_mode"],
            "status": row["status"],
            "progress": progress,
            "error": row["error"],
            "video_id": row["video_id"],
            "created_at": row["created_at"],
            "finished_at": row["finished_at"],
        }


    # ── AI Agent Chat Thread & Message Persistence ────────────────────────────

    def append_agent_message(
        self,
        *,
        user_id: str,
        thread_id: str,
        role: str,
        content: str,
        steps: Optional[List[str]] = None,
        actions: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        clean_tid = (thread_id or "").strip()
        if not _SAFE_ID_RE.match(clean_tid):
            raise AuthValidationError("Invalid agent thread identifier.")
        clean_role = role if role in ("user", "assistant") else "user"
        clean_content = str(content or "")[:8000]
        msg_id = f"msg_{uuid.uuid4().hex}"
        now = _iso_utc()

        steps_text = json.dumps(steps[:12]) if isinstance(steps, list) and steps else None
        actions_text = json.dumps(actions[:12]) if isinstance(actions, list) and actions else None

        with self._lock:
            conn = self._connect()
            try:
                conn.execute(
                    """
                    INSERT INTO agent_messages (
                        id, user_id, thread_id, role, content, steps_json, actions_json, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (msg_id, user_id, clean_tid, clean_role, clean_content, steps_text, actions_text, now),
                )
                conn.commit()
                return {
                    "id": msg_id,
                    "user_id": user_id,
                    "thread_id": clean_tid,
                    "role": clean_role,
                    "content": clean_content,
                    "steps": steps[:12] if isinstance(steps, list) and steps else [],
                    "actions": actions[:12] if isinstance(actions, list) and actions else [],
                    "created_at": now,
                }
            finally:
                conn.close()

    def list_agent_messages(
        self,
        user_id: str,
        thread_id: str,
        limit: int = 80,
    ) -> List[Dict[str, Any]]:
        clean_tid = (thread_id or "").strip()
        if not user_id or not _SAFE_ID_RE.match(clean_tid):
            return []
        safe_limit = max(1, min(200, int(limit)))
        with self._lock:
            conn = self._connect()
            try:
                rows = conn.execute(
                    """
                    SELECT * FROM agent_messages
                    WHERE user_id = ? AND thread_id = ?
                    ORDER BY created_at ASC
                    LIMIT ?
                    """,
                    (user_id, clean_tid, safe_limit),
                ).fetchall()
                out: List[Dict[str, Any]] = []
                for row in rows:
                    try:
                        steps = json.loads(row["steps_json"]) if row["steps_json"] else []
                    except Exception:
                        steps = []
                    try:
                        actions = json.loads(row["actions_json"]) if row["actions_json"] else []
                    except Exception:
                        actions = []
                    out.append({
                        "id": row["id"],
                        "user_id": row["user_id"],
                        "thread_id": row["thread_id"],
                        "role": row["role"],
                        "content": row["content"],
                        "steps": steps,
                        "actions": actions,
                        "created_at": row["created_at"],
                    })
                return out
            finally:
                conn.close()

    def list_agent_threads(self, user_id: str, limit: int = 20) -> List[Dict[str, Any]]:
        if not user_id:
            return []
        safe_limit = max(1, min(50, int(limit)))
        with self._lock:
            conn = self._connect()
            try:
                rows = conn.execute(
                    """
                    SELECT
                        thread_id,
                        COUNT(*) AS message_count,
                        MAX(created_at) AS updated_at,
                        MIN(created_at) AS created_at,
                        (SELECT content FROM agent_messages m2
                         WHERE m2.user_id = m1.user_id AND m2.thread_id = m1.thread_id
                         ORDER BY m2.created_at ASC LIMIT 1) AS first_message
                    FROM agent_messages m1
                    WHERE user_id = ?
                    GROUP BY thread_id
                    ORDER BY updated_at DESC
                    LIMIT ?
                    """,
                    (user_id, safe_limit),
                ).fetchall()
                return [
                    {
                        "thread_id": r["thread_id"],
                        "message_count": int(r["message_count"]),
                        "title": str(r["first_message"] or "Untitled Chat")[:80],
                        "created_at": r["created_at"],
                        "updated_at": r["updated_at"],
                    }
                    for r in rows
                ]
            finally:
                conn.close()

    def delete_agent_thread(self, user_id: str, thread_id: str) -> int:
        clean_tid = (thread_id or "").strip()
        if not user_id or not _SAFE_ID_RE.match(clean_tid):
            return 0
        with self._lock:
            conn = self._connect()
            try:
                cur = conn.execute(
                    "DELETE FROM agent_messages WHERE user_id = ? AND thread_id = ?",
                    (user_id, clean_tid),
                )
                conn.commit()
                return int(cur.rowcount)
            finally:
                conn.close()

    # ── Per-User Studio Workspace & Saved Icon History Persistence ────────────

    def get_workspace_state(self, user_id: str) -> Optional[Dict[str, Any]]:
        if not user_id:
            return None
        with self._lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    "SELECT state_json, updated_at FROM user_workspace_state WHERE user_id = ?",
                    (user_id,),
                ).fetchone()
                if not row:
                    return None
                try:
                    parsed = json.loads(row["state_json"])
                    if isinstance(parsed, dict):
                        parsed["updated_at"] = row["updated_at"]
                        return parsed
                except Exception:
                    return None
                return None
            finally:
                conn.close()

    def save_workspace_state(self, user_id: str, patch: Dict[str, Any]) -> Dict[str, Any]:
        if not user_id or not isinstance(patch, dict):
            raise AuthValidationError("Invalid workspace state payload.")
        allowed_keys = ("active_mode", "icon_lab", "unified_studio")
        now = _iso_utc()

        with self._lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    "SELECT state_json FROM user_workspace_state WHERE user_id = ?",
                    (user_id,),
                ).fetchone()
                current: Dict[str, Any] = {}
                if row:
                    try:
                        loaded = json.loads(row["state_json"])
                        if isinstance(loaded, dict):
                            current = loaded
                    except Exception:
                        current = {}

                for key in allowed_keys:
                    if key in patch:
                        current[key] = patch[key]

                serialized = json.dumps(current, ensure_ascii=False)
                if len(serialized.encode("utf-8")) > 2 * 1024 * 1024:
                    raise AuthValidationError("Workspace snapshot exceeds 2 MB limit.")

                conn.execute(
                    """
                    INSERT INTO user_workspace_state (user_id, state_json, updated_at)
                    VALUES (?, ?, ?)
                    ON CONFLICT(user_id) DO UPDATE SET
                        state_json = excluded.state_json,
                        updated_at = excluded.updated_at
                    """,
                    (user_id, serialized, now),
                )
                conn.commit()
                current["updated_at"] = now
                return current
            finally:
                conn.close()

    @staticmethod
    def _icon_row_to_dict(row: sqlite3.Row) -> Dict[str, Any]:
        return {
            "id": row["id"],
            "user_id": row["user_id"],
            "name": row["name"],
            "niche": row["niche"],
            "svg_content": row["svg_content"],
            "primary_color": row["primary_color"],
            "secondary_color": row["secondary_color"],
            "bg_mode": row["bg_mode"],
            "preset": row["preset"],
            "speed": float(row["speed"]),
            "resolution": row["resolution"],
            "ai_concept": row["ai_concept"],
            "ai_custom_css": row["ai_custom_css"],
            "seo_title": row["seo_title"],
            "seo_keywords": row["seo_keywords"],
            "source": row["source"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    def upsert_user_icon(self, user_id: str, icon_data: Dict[str, Any]) -> Dict[str, Any]:
        if not user_id or not isinstance(icon_data, dict):
            raise AuthValidationError("Invalid icon record.")
        svg_content = str(icon_data.get("svg_content") or "").strip()
        if not svg_content or "<svg" not in svg_content.lower():
            raise AuthValidationError("Icon SVG content is required.")
        if len(svg_content.encode("utf-8")) > 131072:
            raise AuthValidationError("Icon SVG content exceeds 128 KB limit.")

        req_id = str(icon_data.get("id") or "").strip()
        icon_id = req_id if _SAFE_ID_RE.match(req_id) else f"ico_{uuid.uuid4().hex[:16]}"
        name = str(icon_data.get("name") or "Custom Icon").strip()[:80] or "Custom Icon"
        niche = str(icon_data.get("niche") or "Vector Graphic").strip()[:80]
        pcol = str(icon_data.get("primary_color") or "#0F766E").strip()[:16]
        scol = str(icon_data.get("secondary_color") or "#FFFFFF").strip()[:16]
        bg_mode = str(icon_data.get("bg_mode") or "white").strip()[:16]
        if bg_mode not in ("white", "dark", "chroma", "alpha"):
            bg_mode = "white"
        preset = str(icon_data.get("preset") or "stagger-pop").strip()[:24]
        if preset not in ("ai-custom", "stagger-pop", "heartbeat", "float-tilt", "stroke-draw"):
            preset = "stagger-pop"
        try:
            speed = round(max(0.5, min(2.5, float(icon_data.get("speed", 1.0)))), 2)
        except Exception:
            speed = 1.0
        res = "4k" if str(icon_data.get("resolution") or "").strip().lower() == "4k" else "1080p"
        ai_concept = str(icon_data.get("ai_concept") or "").strip()[:400]
        ai_custom_css = str(icon_data.get("ai_custom_css") or "").strip()[:16000]
        seo_title = str(icon_data.get("seo_title") or "").strip()[:240]
        seo_keywords = str(icon_data.get("seo_keywords") or "").strip()[:1200]
        source = str(icon_data.get("source") or "upload").strip()[:24]
        now = _iso_utc()

        with self._lock:
            conn = self._connect()
            try:
                existing = conn.execute(
                    "SELECT user_id, created_at FROM user_icons WHERE id = ?",
                    (icon_id,),
                ).fetchone()
                if existing and existing["user_id"] != user_id:
                    icon_id = f"ico_{uuid.uuid4().hex[:16]}"
                    existing = None

                if existing:
                    conn.execute(
                        """
                        UPDATE user_icons SET
                            name = ?, niche = ?, svg_content = ?,
                            primary_color = ?, secondary_color = ?, bg_mode = ?,
                            preset = ?, speed = ?, resolution = ?,
                            ai_concept = ?, ai_custom_css = ?, seo_title = ?,
                            seo_keywords = ?, source = ?, updated_at = ?
                        WHERE id = ? AND user_id = ?
                        """,
                        (
                            name, niche, svg_content,
                            pcol, scol, bg_mode,
                            preset, speed, res,
                            ai_concept, ai_custom_css, seo_title,
                            seo_keywords, source, now,
                            icon_id, user_id,
                        ),
                    )
                else:
                    conn.execute(
                        """
                        INSERT INTO user_icons (
                            id, user_id, name, niche, svg_content,
                            primary_color, secondary_color, bg_mode,
                            preset, speed, resolution,
                            ai_concept, ai_custom_css, seo_title,
                            seo_keywords, source, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            icon_id, user_id, name, niche, svg_content,
                            pcol, scol, bg_mode,
                            preset, speed, res,
                            ai_concept, ai_custom_css, seo_title,
                            seo_keywords, source, now, now,
                        ),
                    )
                conn.commit()
                saved = conn.execute(
                    "SELECT * FROM user_icons WHERE id = ? AND user_id = ?",
                    (icon_id, user_id),
                ).fetchone()
                return self._icon_row_to_dict(saved)
            finally:
                conn.close()

    def list_user_icons(self, user_id: str, limit: int = 60) -> List[Dict[str, Any]]:
        if not user_id:
            return []
        safe_limit = max(1, min(120, int(limit)))
        with self._lock:
            conn = self._connect()
            try:
                rows = conn.execute(
                    """
                    SELECT * FROM user_icons
                    WHERE user_id = ?
                    ORDER BY updated_at DESC
                    LIMIT ?
                    """,
                    (user_id, safe_limit),
                ).fetchall()
                return [self._icon_row_to_dict(r) for r in rows]
            finally:
                conn.close()

    def delete_user_icon(self, user_id: str, icon_id: str) -> int:
        clean_id = (icon_id or "").strip()
        if not user_id or not _SAFE_ID_RE.match(clean_id):
            return 0
        with self._lock:
            conn = self._connect()
            try:
                cur = conn.execute(
                    "DELETE FROM user_icons WHERE id = ? AND user_id = ?",
                    (clean_id, user_id),
                )
                conn.commit()
                return int(cur.rowcount)
            finally:
                conn.close()

    # ── Per-User Gemini API Key Rotation Pool ─────────────────────────────────

    @staticmethod
    def _normalize_api_key_entries(entries: Any) -> List[Dict[str, str]]:
        if not isinstance(entries, list):
            raise AuthValidationError("API keys payload must be a list.")
        normalized: List[Dict[str, str]] = []
        seen: set[str] = set()
        for item in entries:
            if isinstance(item, str):
                raw_key = item.strip().strip('"').strip("'")
                label = ""
            elif isinstance(item, dict):
                raw_key = str(item.get("api_key") or item.get("key") or "").strip().strip('"').strip("'")
                label = str(item.get("label") or "").strip()[:60]
            else:
                raise AuthValidationError("Invalid API key entry.")

            if not raw_key:
                continue
            if _WHITESPACE_RE.search(raw_key) or len(raw_key) < 12 or len(raw_key) > 512:
                raise AuthValidationError(
                    "Each Gemini API key must be 12-512 characters with no spaces."
                )
            if raw_key in seen:
                continue
            seen.add(raw_key)
            normalized.append({"api_key": raw_key, "label": label})
        return normalized

    @staticmethod
    def _api_key_row_to_public(row: sqlite3.Row) -> Dict[str, Any]:
        return {
            "id": row["id"],
            "label": row["label"],
            "masked_key": mask_api_key(row["api_key"]),
            "created_at": row["created_at"],
        }

    def list_user_api_keys(self, user_id: str) -> List[Dict[str, Any]]:
        if not user_id:
            return []
        with self._lock:
            conn = self._connect()
            try:
                rows = conn.execute(
                    """
                    SELECT id, label, api_key, created_at
                    FROM user_api_keys
                    WHERE user_id = ?
                    ORDER BY created_at ASC, rowid ASC
                    """,
                    (user_id,),
                ).fetchall()
                return [self._api_key_row_to_public(r) for r in rows]
            finally:
                conn.close()

    def get_raw_user_api_keys(self, user_id: str) -> List[str]:
        """Server-internal only: return raw Gemini API keys for rotation."""
        return [str(r["api_key"]).strip() for r in self.get_user_api_key_records(user_id) if str(r["api_key"]).strip()]

    def get_user_api_key_records(self, user_id: str) -> List[Dict[str, Any]]:
        """Server-internal only: return saved API key records with raw keys for rotation & telemetry."""
        if not user_id:
            return []
        with self._lock:
            conn = self._connect()
            try:
                rows = conn.execute(
                    """
                    SELECT id, label, api_key, created_at
                    FROM user_api_keys
                    WHERE user_id = ?
                    ORDER BY created_at ASC, rowid ASC
                    """,
                    (user_id,),
                ).fetchall()
                return [
                    {
                        "id": str(r["id"]),
                        "label": str(r["label"] or ""),
                        "api_key": str(r["api_key"]).strip(),
                        "created_at": str(r["created_at"] or ""),
                    }
                    for r in rows
                    if str(r["api_key"]).strip()
                ]
            finally:
                conn.close()

    def save_user_api_keys(
        self,
        user_id: str,
        entries: Any,
        mode: str = "append",
    ) -> List[Dict[str, Any]]:
        """Save custom Gemini API keys for a user, enforcing >=3 unique keys in the pool."""
        if not user_id or not _SAFE_ID_RE.match(user_id):
            raise AuthValidationError("Invalid user identifier.")
        clean_mode = (mode or "append").strip().lower()
        if clean_mode not in ("append", "replace"):
            raise AuthValidationError("Invalid mode; expected 'append' or 'replace'.")

        parsed = self._normalize_api_key_entries(entries)

        with self._lock:
            conn = self._connect()
            try:
                user_ok = conn.execute(
                    "SELECT 1 FROM users WHERE id = ?",
                    (user_id,),
                ).fetchone()
                if not user_ok:
                    raise AuthValidationError("User account not found.")

                existing_rows = conn.execute(
                    "SELECT id, api_key FROM user_api_keys WHERE user_id = ?",
                    (user_id,),
                ).fetchall()
                existing_keys = {str(r["api_key"]).strip() for r in existing_rows}

                if clean_mode == "replace":
                    if len(parsed) < MIN_USER_API_KEYS:
                        raise AuthValidationError(
                            f"Please provide at least {MIN_USER_API_KEYS} unique Gemini API keys together for automatic rotation."
                        )
                    if len(parsed) > MAX_USER_API_KEYS:
                        raise AuthValidationError(
                            f"You can store at most {MAX_USER_API_KEYS} custom API keys."
                        )
                    conn.execute("DELETE FROM user_api_keys WHERE user_id = ?", (user_id,))
                    base_idx = 0
                    to_insert = parsed
                else:
                    to_insert = [e for e in parsed if e["api_key"] not in existing_keys]
                    combined_count = len(existing_rows) + len(to_insert)
                    if len(existing_rows) == 0 and len(to_insert) < MIN_USER_API_KEYS:
                        raise AuthValidationError(
                            f"Please add at least {MIN_USER_API_KEYS} unique Gemini API keys together at setup (you can add more individually anytime after)."
                        )
                    if combined_count < MIN_USER_API_KEYS:
                        raise AuthValidationError(
                            f"At least {MIN_USER_API_KEYS} unique Gemini API keys are required in your active pool."
                        )
                    if len(to_insert) == 0:
                        raise AuthValidationError(
                            "Submitted key(s) are already in your active rotation pool."
                        )
                    if combined_count > MAX_USER_API_KEYS:
                        raise AuthValidationError(
                            f"You can store at most {MAX_USER_API_KEYS} custom API keys."
                        )
                    base_idx = len(existing_rows)

                now = _iso_utc()
                for offset, item in enumerate(to_insert):
                    key_id = f"key_{uuid.uuid4().hex[:16]}"
                    label = item["label"] or f"Key {base_idx + offset + 1}"
                    conn.execute(
                        """
                        INSERT INTO user_api_keys (id, user_id, label, api_key, created_at)
                        VALUES (?, ?, ?, ?, ?)
                        """,
                        (key_id, user_id, label, item["api_key"], now),
                    )
                conn.commit()
            finally:
                conn.close()

        return self.list_user_api_keys(user_id)

    def delete_user_api_key(self, user_id: str, key_id: str) -> List[Dict[str, Any]]:
        clean_id = (key_id or "").strip()
        if not user_id or not _SAFE_ID_RE.match(clean_id):
            raise AuthValidationError("API key not found.")
        with self._lock:
            conn = self._connect()
            try:
                rows = conn.execute(
                    "SELECT id FROM user_api_keys WHERE user_id = ?",
                    (user_id,),
                ).fetchall()
                ids = [str(r["id"]) for r in rows]
                if clean_id not in ids:
                    raise AuthValidationError("API key not found.")
                if len(ids) - 1 < MIN_USER_API_KEYS:
                    raise AuthValidationError(
                        f"At least {MIN_USER_API_KEYS} keys must remain active for rotation. Add a new key first before removing this one, or clear all custom keys."
                    )
                cur = conn.execute(
                    "DELETE FROM user_api_keys WHERE id = ? AND user_id = ?",
                    (clean_id, user_id),
                )
                conn.commit()
            finally:
                conn.close()
        return self.list_user_api_keys(user_id)

    def clear_user_api_keys(self, user_id: str) -> int:
        if not user_id:
            return 0
        with self._lock:
            conn = self._connect()
            try:
                cur = conn.execute(
                    "DELETE FROM user_api_keys WHERE user_id = ?",
                    (user_id,),
                )
                conn.commit()
                return int(cur.rowcount)
            finally:
                conn.close()

    # ── Per-Key Quota & Health Telemetry ──────────────────────────────────────

    def record_api_key_event(
        self,
        api_key: str,
        model_id: str,
        http_status: int,
        error_msg: str = "",
        known_daily_limit: Optional[int] = None,
    ) -> None:
        """Persist non-secret request count, observed limit, and reset countdown for a key + model."""
        key_hash = api_key_fingerprint(api_key)
        clean_model = str(model_id or "").strip()[:80]
        if not key_hash or not clean_model:
            return

        now = _utc_now()
        quota_day, _ = gemini_quota_window(now)
        now_iso = now.isoformat()
        parsed = parse_gemini_error_telemetry(int(http_status), error_msg, now)
        parsed_limit = parsed["daily_limit"]
        if parsed_limit is None and known_daily_limit is not None and int(http_status) == 200:
            parsed_limit = int(known_daily_limit)

        with self._lock:
            conn = self._connect()
            try:
                existing = conn.execute(
                    """
                    SELECT requests_ok, requests_err, daily_limit, last_status, reset_at, last_error
                    FROM api_key_usage
                    WHERE key_hash = ? AND model_id = ? AND quota_day = ?
                    """,
                    (key_hash, clean_model, quota_day),
                ).fetchone()

                if existing:
                    req_ok = int(existing["requests_ok"]) + (1 if int(http_status) == 200 else 0)
                    req_err = int(existing["requests_err"]) + (0 if int(http_status) == 200 else 1)
                    prev_limit = existing["daily_limit"]
                    final_limit = parsed_limit if parsed_limit is not None else prev_limit
                    if int(http_status) == 200:
                        final_reset = ""
                        final_err = ""
                    else:
                        final_reset = parsed["reset_at"] or (str(existing["reset_at"] or "") if int(http_status) == 429 else "")
                        final_err = parsed["short_error"]
                    conn.execute(
                        """
                        UPDATE api_key_usage
                        SET requests_ok = ?, requests_err = ?, daily_limit = ?,
                            last_status = ?, reset_at = ?, last_error = ?, updated_at = ?
                        WHERE key_hash = ? AND model_id = ? AND quota_day = ?
                        """,
                        (
                            req_ok, req_err, final_limit,
                            int(http_status), final_reset, final_err, now_iso,
                            key_hash, clean_model, quota_day,
                        ),
                    )
                else:
                    req_ok = 1 if int(http_status) == 200 else 0
                    req_err = 0 if int(http_status) == 200 else 1
                    conn.execute(
                        """
                        INSERT INTO api_key_usage (
                            key_hash, model_id, quota_day, requests_ok, requests_err,
                            daily_limit, last_status, reset_at, last_error, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            key_hash, clean_model, quota_day, req_ok, req_err,
                            parsed_limit, int(http_status), parsed["reset_at"],
                            parsed["short_error"], now_iso,
                        ),
                    )
                conn.commit()
            finally:
                conn.close()

    def get_keys_usage_details(
        self,
        raw_keys_with_meta: List[Dict[str, Any]],
        focus_model: Optional[str] = None,
        known_limits: Optional[Dict[str, Optional[int]]] = None,
    ) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
        """Attach today's per-model quota usage & pool reset telemetry onto public key entries."""
        now = _utc_now()
        quota_day, default_reset_iso = gemini_quota_window(now)
        try:
            default_reset_dt = datetime.fromisoformat(default_reset_iso)
            default_reset_secs = max(0, int((default_reset_dt - now).total_seconds()))
        except Exception:
            default_reset_secs = 0

        hashes = []
        hash_by_idx: List[str] = []
        for entry in raw_keys_with_meta:
            kh = api_key_fingerprint(str(entry.get("api_key") or ""))
            hash_by_idx.append(kh)
            if kh and kh not in hashes:
                hashes.append(kh)

        rows_by_hash: Dict[str, Dict[str, Dict[str, Any]]] = {}
        if hashes:
            placeholders = ",".join("?" for _ in hashes)
            with self._lock:
                conn = self._connect()
                try:
                    db_rows = conn.execute(
                        f"""
                        SELECT key_hash, model_id, requests_ok, requests_err, daily_limit,
                               last_status, reset_at, last_error, updated_at
                        FROM api_key_usage
                        WHERE quota_day = ? AND key_hash IN ({placeholders})
                        """,
                        (quota_day, *hashes),
                    ).fetchall()
                finally:
                    conn.close()
            for r in db_rows:
                kh = str(r["key_hash"])
                mid = str(r["model_id"])
                req_ok = int(r["requests_ok"])
                req_err = int(r["requests_err"])
                d_limit = r["daily_limit"]
                if d_limit is None and known_limits and mid in known_limits:
                    d_limit = known_limits[mid]
                last_st = int(r["last_status"])
                reset_at = str(r["reset_at"] or "")
                cooldown_active = False
                reset_secs = 0
                if last_st == 429 and reset_at:
                    try:
                        rdt = datetime.fromisoformat(reset_at)
                        reset_secs = max(0, int((rdt - now).total_seconds()))
                        cooldown_active = reset_secs > 0
                    except Exception:
                        cooldown_active = True
                        reset_secs = default_reset_secs
                elif last_st == 429:
                    cooldown_active = True
                    reset_secs = default_reset_secs
                    reset_at = default_reset_iso

                if d_limit is not None:
                    d_limit_int = int(d_limit)
                    if cooldown_active or d_limit_int == 0:
                        remaining_est: Optional[int] = 0
                    else:
                        remaining_est = max(0, d_limit_int - req_ok)
                else:
                    d_limit_int = None
                    remaining_est = None

                rows_by_hash.setdefault(kh, {})[mid] = {
                    "model": mid,
                    "requests_ok": req_ok,
                    "requests_err": req_err,
                    "daily_limit": d_limit_int,
                    "limit_verified": r["daily_limit"] is not None,
                    "remaining_est": remaining_est,
                    "last_status": 0 if (last_st == 429 and not cooldown_active) else last_st,
                    "cooldown_active": cooldown_active,
                    "reset_at": reset_at,
                    "reset_in_seconds": reset_secs,
                    "reset_in_text": _format_countdown(reset_secs) if reset_secs > 0 else "",
                    "last_error": "" if (last_st == 429 and not cooldown_active) else str(r["last_error"] or ""),
                    "updated_at": str(r["updated_at"] or ""),
                }

        enriched_items: List[Dict[str, Any]] = []
        clean_focus = str(focus_model or "").strip()
        focus_ok = 0
        focus_exhausted = 0
        focus_blocked = 0
        focus_untested = 0
        focus_remaining_total = 0
        total_requests_today = 0
        zero_call_429_resets: List[float] = []

        for idx, entry in enumerate(raw_keys_with_meta):
            kh = hash_by_idx[idx]
            per_model = rows_by_hash.get(kh, {})
            total_ok = sum(int(m["requests_ok"]) for m in per_model.values())
            total_requests_today += total_ok

            focus_stat = per_model.get(clean_focus) if clean_focus else None
            if focus_stat is None and per_model:
                # Pick most recently updated model telemetry as fallback summary
                focus_stat = max(per_model.values(), key=lambda m: m.get("updated_at", ""))

            if clean_focus:
                fs = per_model.get(clean_focus)
                if fs is None or fs["last_status"] == 0:
                    focus_untested += 1
                    fl_hint = (known_limits or {}).get(clean_focus)
                    if fl_hint is not None:
                        focus_remaining_total += int(fl_hint)
                elif fs["last_status"] == 200:
                    focus_ok += 1
                    if fs["remaining_est"] is not None:
                        focus_remaining_total += int(fs["remaining_est"])
                elif fs["last_status"] in (401, 403):
                    focus_blocked += 1
                elif fs["last_status"] == 429 and fs["cooldown_active"]:
                    focus_exhausted += 1
                    if fs["requests_ok"] == 0 and fs["daily_limit"] and fs["daily_limit"] > 0 and fs["reset_at"]:
                        try:
                            zero_call_429_resets.append(datetime.fromisoformat(fs["reset_at"]).timestamp())
                        except Exception:
                            pass
                elif fs["last_status"] == 503:
                    focus_untested += 1

            enriched_items.append({
                "id": entry["id"],
                "label": entry["label"],
                "masked_key": mask_api_key(str(entry["api_key"])),
                "created_at": entry["created_at"],
                "key_hash": kh[:10],
                "requests_today": total_ok,
                "focus_usage": per_model.get(clean_focus) if clean_focus else focus_stat,
                "models_usage": per_model,
            })

        shared_bucket_suspected = (
            len(zero_call_429_resets) >= 2
            and (max(zero_call_429_resets) - min(zero_call_429_resets)) <= 20.0
        )

        pool_summary = {
            "quota_day": quota_day,
            "focus_model": clean_focus,
            "next_reset_at": default_reset_iso,
            "next_reset_in_seconds": default_reset_secs,
            "next_reset_in_text": _format_countdown(default_reset_secs),
            "total_requests_today": total_requests_today,
            "focus_working": focus_ok,
            "focus_exhausted": focus_exhausted,
            "focus_blocked": focus_blocked,
            "focus_untested": focus_untested,
            "focus_remaining_est": focus_remaining_total if (clean_focus and known_limits and known_limits.get(clean_focus) is not None) else None,
            "focus_daily_limit": (known_limits or {}).get(clean_focus) if clean_focus else None,
            "shared_bucket_suspected": shared_bucket_suspected,
        }
        return enriched_items, pool_summary


_default_auth_db: Optional[AuthDB] = None
_singleton_lock = threading.Lock()


def get_auth_db() -> AuthDB:
    """Return process-wide singleton AuthDB instance."""
    global _default_auth_db
    with _singleton_lock:
        if _default_auth_db is None:
            _default_auth_db = AuthDB()
        return _default_auth_db
