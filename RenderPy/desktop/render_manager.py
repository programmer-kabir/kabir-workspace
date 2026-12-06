"""
desktop/render_manager.py
=========================
Multi-user, job-scoped render queue and automatic persistent video recorder.
Replaces the single global active-job slot on web endpoints while preserving
existing RenderPyBridge compatibility for local scripts and unit tests.
"""
from __future__ import annotations

import os
import queue
import shutil
import threading
import time
import uuid
import zipfile
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, Optional

from core.pipeline import FFmpegNotFoundError, RenderConfig, create_pipeline
from core.progress import RenderResult
from core.renderer import FrameRenderer
from core.validator import PreflightValidator
from desktop.auth_db import AuthDB
from desktop.bridge import BridgeProgressReporter, RenderPyBridge


@dataclass
class ManagedRenderJob:
    job_id: str
    video_id: str
    user_id: str
    title: str
    source_mode: str
    config: RenderConfig
    script: Any
    output_format: str
    final_path: str
    final_rel_path: str
    final_db_format: str
    duration_seconds: float
    svg_content: Optional[str] = None
    choreography_plan: Optional[Any] = None
    script_code: Optional[str] = None
    status: str = "queued"
    cancel_event: threading.Event = field(default_factory=threading.Event)
    latest_progress: Optional[Dict[str, Any]] = None
    result: Optional[Dict[str, Any]] = None
    video_record: Optional[Dict[str, Any]] = None
    error: Optional[str] = None

    @property
    def is_active(self) -> bool:
        return self.status in ("queued", "running")


class UserRenderManager:
    """
    Queues render jobs across users with strict owner isolation and saves finished
    videos into each user's persistent folder + SQLite `videos` table.
    """

    _MAX_SCRIPT_SNAPSHOT_BYTES = 512 * 1024

    def __init__(
        self,
        auth_db: AuthDB,
        bridge: RenderPyBridge,
        job_runner: Optional[
            Callable[[ManagedRenderJob, Callable[[str, Dict[str, Any]], None]], Optional[RenderResult]]
        ] = None,
    ) -> None:
        self._auth_db = auth_db
        self._bridge = bridge
        self._job_runner = job_runner or self._default_job_runner
        self._lock = threading.RLock()
        self._jobs: Dict[str, ManagedRenderJob] = {}
        self._latest_job_by_user: Dict[str, str] = {}
        self._queue: queue.Queue[Optional[str]] = queue.Queue()
        self._stopped = False
        self._worker = threading.Thread(
            target=self._worker_loop,
            name="RenderPyUserQueueWorker",
            daemon=True,
        )
        self._worker.start()

    def stop(self) -> None:
        self._stopped = True
        self._queue.put(None)
        if self._worker.is_alive():
            self._worker.join(timeout=2.0)

    def _default_job_runner(
        self,
        job: ManagedRenderJob,
        on_event: Callable[[str, Dict[str, Any]], None],
    ) -> Optional[RenderResult]:
        reporter = BridgeProgressReporter(on_event)
        renderer = FrameRenderer()
        pipeline = None
        try:
            pipeline = create_pipeline(job.config)
            pipeline.open()
            res = renderer.render_all(
                script=job.script,
                pipeline=pipeline,
                config=job.config,
                progress=reporter,
                cancel_evt=job.cancel_event,
            )
            if res and os.path.isfile(res.output_path):
                res.output_size_bytes = os.path.getsize(res.output_path)
            reporter.finish(res)
            return res
        finally:
            if pipeline:
                try:
                    pipeline.close()
                except Exception:
                    pass

    def submit_render(self, user_id: str, options: Dict[str, Any]) -> Dict[str, Any]:
        script_path = options.get("script_path", "")
        if not script_path or not os.path.isfile(script_path):
            return {"success": False, "error": f"Invalid script path: {script_path}"}

        try:
            script = self._bridge._loader.load(
                script_path,
                width_override=options.get("width"),
                height_override=options.get("height"),
                fps_override=options.get("fps"),
                duration_override=options.get("duration"),
            )

            output_format = (options.get("output_format") or options.get("format") or "mp4").lower()
            if output_format not in ("mp4", "webm", "mov", "png", "gif"):
                return {"success": False, "error": f"Unsupported output format: {output_format}"}

            codec = options.get("codec")
            if not codec:
                if output_format == "webm":
                    codec = "libvpx-vp9"
                elif output_format == "mov":
                    codec = "prores_ks"
                elif output_format == "gif":
                    codec = "gif"
                else:
                    codec = "libx264"

            ffmpeg_path = "ffmpeg"
            if output_format != "png":
                try:
                    ffmpeg_path = self._bridge._resolve_ffmpeg_path(script_path, options.get("ffmpeg_path"))
                except FFmpegNotFoundError as exc:
                    return {"success": False, "error": str(exc)}

            job_id = f"job_{uuid.uuid4().hex}"
            video_id = f"vid_{uuid.uuid4().hex}"
            user_dir = self._auth_db.get_user_root_dir(user_id)

            if output_format == "png":
                render_output_path = os.path.join(user_dir, f".png_tmp_{video_id}")
                final_path = os.path.join(user_dir, f"{video_id}.png.zip")
                final_rel_path = f"users/{user_id}/{video_id}.png.zip"
                final_db_format = "png_zip"
            else:
                render_output_path = os.path.join(user_dir, f"{video_id}.{output_format}")
                final_path = render_output_path
                final_rel_path = f"users/{user_id}/{video_id}.{output_format}"
                final_db_format = output_format

            raw_audio = options.get("audio_path") or script.audio
            if raw_audio and not self._auth_db.is_path_in_user_dir(str(raw_audio), user_id):
                return {"success": False, "error": "Audio file must reside in your user workspace."}
            if output_format in ("png", "gif"):
                raw_audio = None

            config = RenderConfig(
                width=script.width,
                height=script.height,
                fps=script.fps,
                crf=int(options.get("crf", 18)),
                preset=options.get("preset", "ultrafast"),
                output_path=os.path.abspath(render_output_path),
                ffmpeg_path=ffmpeg_path,
                codec=codec,
                output_format=output_format,
                transparent=bool(options.get("transparent", False)),
                audio_path=str(raw_audio) if raw_audio else None,
                workers=int(options.get("workers", os.cpu_count() or 4)),
            )

            validator = PreflightValidator()
            report = validator.validate(script, config)
            if report.has_errors:
                err_msgs = [e.message for e in report.errors()]
                return {"success": False, "error": "; ".join(err_msgs)}

            # If this user already has queued/running job(s) and force=True, cancel only THIS user's prior active job
            if options.get("force", False):
                self._cancel_user_active_jobs(user_id)

            raw_title = str(options.get("title") or "").strip()
            if not raw_title:
                raw_title = os.path.splitext(os.path.basename(script_path))[0].replace("_", " ").strip() or "Untitled Video"
            source_mode = str(options.get("source_mode") or "script").strip().lower()
            if source_mode not in ("svg", "icon", "ai", "script"):
                source_mode = "script"

            script_code = options.get("script_code")
            if script_code is None and os.path.isfile(script_path):
                try:
                    if os.path.getsize(script_path) <= self._MAX_SCRIPT_SNAPSHOT_BYTES:
                        with open(script_path, "r", encoding="utf-8", errors="ignore") as fh:
                            script_code = fh.read()
                except Exception:
                    script_code = None

            managed = ManagedRenderJob(
                job_id=job_id,
                video_id=video_id,
                user_id=user_id,
                title=raw_title[:120],
                source_mode=source_mode,
                config=config,
                script=script,
                output_format=output_format,
                final_path=os.path.abspath(final_path),
                final_rel_path=final_rel_path,
                final_db_format=final_db_format,
                duration_seconds=float(script.duration),
                svg_content=options.get("svg_content"),
                choreography_plan=options.get("choreography_plan"),
                script_code=script_code,
                status="queued",
                latest_progress={
                    "percent": 0.0,
                    "frame": 0,
                    "total_frames": script.frames,
                    "elapsed_seconds": 0.0,
                    "eta_seconds": 0.0,
                    "fps": 0.0,
                    "queued": True,
                },
            )

            with self._lock:
                self._jobs[job_id] = managed
                self._latest_job_by_user[user_id] = job_id

            self._auth_db.create_render_job(
                job_id=job_id,
                user_id=user_id,
                title=managed.title,
                source_mode=source_mode,
                status="queued",
            )
            self._queue.put(job_id)

            return {
                "success": True,
                "job_id": job_id,
                "video_id": video_id,
                "status": "queued",
                "output_path": managed.final_path,
                "stream_url": f"/api/videos/{video_id}/stream",
                "total_frames": script.frames,
                "width": config.width,
                "height": config.height,
                "fps": config.fps,
            }
        except Exception as exc:
            return {
                "success": False,
                "error": str(exc),
                "error_type": type(exc).__name__,
            }

    def _cancel_user_active_jobs(self, user_id: str) -> None:
        with self._lock:
            for job in self._jobs.values():
                if job.user_id == user_id and job.is_active:
                    job.cancel_event.set()
                    if job.status == "queued":
                        job.status = "cancelled"
                        self._auth_db.update_render_job(job.job_id, status="cancelled", finished=True)

    def _worker_loop(self) -> None:
        while not self._stopped:
            try:
                job_id = self._queue.get(timeout=0.5)
            except queue.Empty:
                continue

            if job_id is None:
                self._queue.task_done()
                break

            try:
                self._execute_job(job_id)
            finally:
                self._queue.task_done()

    def _execute_job(self, job_id: str) -> None:
        with self._lock:
            job = self._jobs.get(job_id)
            if not job:
                return
            if job.cancel_event.is_set() or job.status == "cancelled":
                job.status = "cancelled"
                self._auth_db.update_render_job(job_id, status="cancelled", finished=True)
                return
            job.status = "running"
            if job.latest_progress:
                job.latest_progress = {**job.latest_progress, "queued": False}

        self._auth_db.update_render_job(job_id, status="running", progress=job.latest_progress)
        last_db_sync = time.monotonic()
        first_frame_error: Optional[str] = None

        def on_event(event_type: str, data: Dict[str, Any]) -> None:
            nonlocal last_db_sync, first_frame_error
            if event_type == "frame_error":
                if not first_frame_error:
                    first_frame_error = (
                        f"{data.get('error_type', 'FrameError')}: {data.get('error', '')} "
                        f"(frame {data.get('frame', '?')})"
                    )
            elif event_type == "progress":
                with self._lock:
                    job.latest_progress = {**data, "queued": False}
                now = time.monotonic()
                if now - last_db_sync >= 0.6:
                    last_db_sync = now
                    self._auth_db.update_render_job(job_id, progress=job.latest_progress)
            elif event_type == "finish":
                with self._lock:
                    job.latest_progress = {
                        "percent": 100.0,
                        "frame": data.get("frames_rendered", job.script.frames),
                        "total_frames": data.get("frames_rendered", job.script.frames),
                        "elapsed_seconds": data.get("elapsed_seconds", 0.0),
                        "eta_seconds": 0.0,
                        "finished": True,
                        "queued": False,
                    }

        try:
            res = self._job_runner(job, on_event)
            user_cancelled = job.cancel_event.is_set()
            runner_aborted = bool(res and getattr(res, "cancelled", False))
            if runner_aborted and not user_cancelled and first_frame_error:
                raise RuntimeError(f"Render aborted due to frame errors — {first_frame_error}")
            if user_cancelled or runner_aborted:
                self._cleanup_partial_outputs(job)
                with self._lock:
                    job.status = "cancelled"
                    job.error = "Render cancelled."
                self._auth_db.update_render_job(
                    job_id, status="cancelled", error=job.error, finished=True
                )
                return

            final_size = 0
            if job.output_format == "png":
                png_dir = job.config.output_path
                if not os.path.isdir(png_dir):
                    raise RuntimeError("PNG render finished without output directory.")
                with zipfile.ZipFile(job.final_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
                    for fname in sorted(os.listdir(png_dir)):
                        fpath = os.path.join(png_dir, fname)
                        if os.path.isfile(fpath):
                            zf.write(fpath, arcname=fname)
                shutil.rmtree(png_dir, ignore_errors=True)
                final_size = os.path.getsize(job.final_path) if os.path.isfile(job.final_path) else 0
            else:
                if not os.path.isfile(job.final_path) or os.path.getsize(job.final_path) <= 0:
                    raise RuntimeError("Render completed without a valid output file.")
                final_size = os.path.getsize(job.final_path)

            video_rec = self._auth_db.create_video_record(
                user_id=job.user_id,
                title=job.title,
                source_mode=job.source_mode,
                rel_path=job.final_rel_path,
                fmt=job.final_db_format,
                width=job.config.width,
                height=job.config.height,
                fps=job.config.fps,
                duration=job.duration_seconds,
                file_size_bytes=final_size,
                svg_content=job.svg_content,
                choreography_plan=job.choreography_plan,
                script_code=job.script_code,
                video_id=job.video_id,
            )

            result_payload = {
                "frames_rendered": getattr(res, "frames_rendered", job.script.frames),
                "frames_errored": getattr(res, "frames_errored", 0),
                "elapsed_seconds": getattr(res, "elapsed_seconds", 0.0),
                "output_path": job.final_path,
                "output_size_bytes": final_size,
                "cancelled": False,
                "video_id": video_rec["id"],
                "stream_url": video_rec["stream_url"],
                "download_url": video_rec["download_url"],
            }

            with self._lock:
                job.video_record = video_rec
                job.result = result_payload
                job.status = "completed"
                job.latest_progress = {
                    "percent": 100.0,
                    "frame": result_payload["frames_rendered"],
                    "total_frames": result_payload["frames_rendered"],
                    "elapsed_seconds": result_payload["elapsed_seconds"],
                    "eta_seconds": 0.0,
                    "finished": True,
                    "queued": False,
                }

            self._auth_db.update_render_job(
                job_id,
                status="completed",
                progress=job.latest_progress,
                video_id=video_rec["id"],
                finished=True,
            )
        except Exception as exc:
            self._cleanup_partial_outputs(job)
            with self._lock:
                job.status = "failed"
                job.error = str(exc)
            self._auth_db.update_render_job(
                job_id, status="failed", error=str(exc), finished=True
            )

    @staticmethod
    def _cleanup_partial_outputs(job: ManagedRenderJob) -> None:
        try:
            if job.output_format == "png":
                shutil.rmtree(job.config.output_path, ignore_errors=True)
            if os.path.isfile(job.final_path):
                os.remove(job.final_path)
        except Exception:
            pass

    def get_status(self, user_id: str, job_id: Optional[str] = None) -> Dict[str, Any]:
        with self._lock:
            target_id = job_id or self._latest_job_by_user.get(user_id)
            if target_id and target_id in self._jobs:
                job = self._jobs[target_id]
                if job.user_id != user_id:
                    return {"running": False, "status": "not_found", "error": "Render job not found."}
                return {
                    "running": job.is_active,
                    "queued": job.status == "queued",
                    "status": job.status,
                    "job_id": job.job_id,
                    "video_id": job.video_id,
                    "progress": job.latest_progress,
                    "error": job.error,
                    "result": job.result,
                    "video": job.video_record,
                }

        # Fallback to persisted render_jobs table (e.g., if queried after restart)
        db_job = (
            self._auth_db.get_user_render_job(user_id, job_id)
            if job_id
            else self._auth_db.get_latest_user_render_job(user_id)
        )
        if not db_job:
            if job_id:
                return {"running": False, "status": "not_found", "error": "Render job not found."}
            return {"running": False, "status": "idle"}

        video_rec = (
            self._auth_db.get_user_video(user_id, db_job["video_id"])
            if db_job.get("video_id")
            else None
        )
        result = None
        if video_rec:
            result = {
                "output_path": self._auth_db.resolve_safe_user_path(video_rec["rel_path"], user_id) or "",
                "output_size_bytes": video_rec["file_size_bytes"],
                "video_id": video_rec["id"],
                "stream_url": video_rec["stream_url"],
                "download_url": video_rec["download_url"],
                "cancelled": False,
            }
        # Stale in-flight status from before restart cannot keep running
        effective_status = "failed" if db_job["status"] in ("queued", "running") else db_job["status"]
        return {
            "running": False,
            "queued": False,
            "status": effective_status,
            "job_id": db_job["job_id"],
            "video_id": db_job.get("video_id"),
            "progress": db_job.get("progress"),
            "error": db_job.get("error") or ("Server restarted during render." if effective_status == "failed" and db_job["status"] in ("queued", "running") else None),
            "result": result,
            "video": video_rec,
        }

    def cancel_job(self, user_id: str, job_id: Optional[str] = None) -> Dict[str, Any]:
        with self._lock:
            target_id = job_id or self._latest_job_by_user.get(user_id)
            if not target_id or target_id not in self._jobs:
                return {"success": False, "message": "No active render job."}
            job = self._jobs[target_id]
            if job.user_id != user_id:
                return {"success": False, "message": "No active render job."}
            if not job.is_active:
                return {"success": False, "message": "Render job is already finished."}
            job.cancel_event.set()
            if job.status == "queued":
                job.status = "cancelled"
                self._auth_db.update_render_job(job.job_id, status="cancelled", finished=True)
            return {"success": True, "job_id": job.job_id, "message": "Cancellation signal sent."}
