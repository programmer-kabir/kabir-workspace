import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Check,
  CheckSquare,
  Download,
  Edit3,
  Film,
  Layers,
  Loader2,
  Package,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { studioApi, triggerBrowserBlobDownload, VideoDetailRecord, VideoRecord } from '../services/api';

interface MyVideosGalleryProps {
  refreshSignal: number;
  onGoToStudio: () => void;
  onOpenInStudio: (video: VideoDetailRecord) => void;
  onTotalCountChange?: (total: number) => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDateLabel(iso: string): string {
  try {
    const dt = new Date(iso);
    return dt.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function modeBadge(mode: string): { label: string; cls: string } {
  switch (mode) {
    case 'svg':
      return {
        label: 'SVG Motion',
        cls: 'border-sky-500/30 bg-sky-500/15 text-sky-300',
      };
    case 'icon':
      return {
        label: 'Icon Lab',
        cls: 'border-violet-500/30 bg-violet-500/15 text-violet-300',
      };
    case 'ai':
      return {
        label: 'AI Prompt',
        cls: 'border-indigo-500/30 bg-indigo-500/15 text-indigo-300',
      };
    default:
      return {
        label: 'Script',
        cls: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
      };
  }
}

export default function MyVideosGallery({
  refreshSignal,
  onGoToStudio,
  onOpenInStudio,
  onTotalCountChange,
}: MyVideosGalleryProps) {
  const [videos, setVideos] = useState<VideoRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<string>('all');

  const [playingVideo, setPlayingVideo] = useState<VideoRecord | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [savingRename, setSavingRename] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBundling, setBulkBundling] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [bulkNotice, setBulkNotice] = useState<string | null>(null);

  const loadVideos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await studioApi.listVideos({
        q: searchQuery.trim() || undefined,
        mode: modeFilter !== 'all' ? modeFilter : undefined,
        limit: 100,
      });
      if (!res.success) {
        setError(res.error || 'Could not load your videos.');
        return;
      }
      setVideos(res.videos);
      const visibleIds = new Set(res.videos.map((v) => v.id));
      setSelectedIds((prev) => prev.filter((id) => visibleIds.has(id)));
      setConfirmBulkDelete(false);
      if (!searchQuery.trim() && modeFilter === 'all') {
        onTotalCountChange?.(res.total);
      }
    } finally {
      setLoading(false);
    }
  }, [searchQuery, modeFilter, onTotalCountChange]);

  useEffect(() => {
    loadVideos();
  }, [loadVideos, refreshSignal]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPlayingVideo(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const startRename = (v: VideoRecord) => {
    setEditingId(v.id);
    setDraftTitle(v.title);
  };

  const submitRename = async (videoId: string) => {
    const trimmed = draftTitle.trim();
    if (!trimmed || savingRename) return;
    setSavingRename(true);
    try {
      const res = await studioApi.renameVideo(videoId, trimmed);
      if (res.success && res.video) {
        setVideos((prev) => prev.map((item) => (item.id === videoId ? res.video! : item)));
        setEditingId(null);
      } else {
        setError(res.error || 'Failed to rename video.');
      }
    } finally {
      setSavingRename(false);
    }
  };

  const handleDelete = async (videoId: string) => {
    setDeletingId(videoId);
    try {
      const res = await studioApi.deleteVideo(videoId);
      if (res.success) {
        setVideos((prev) => {
          const next = prev.filter((item) => item.id !== videoId);
          if (!searchQuery.trim() && modeFilter === 'all') {
            onTotalCountChange?.(next.length);
          }
          return next;
        });
        setSelectedIds((prev) => prev.filter((id) => id !== videoId));
        if (playingVideo?.id === videoId) setPlayingVideo(null);
        setConfirmDeleteId(null);
      } else {
        setError(res.error || 'Failed to delete video.');
      }
    } finally {
      setDeletingId(null);
    }
  };

  const toggleSelectVideo = (videoId: string) => {
    setBulkNotice(null);
    setConfirmBulkDelete(false);
    setSelectedIds((prev) =>
      prev.includes(videoId) ? prev.filter((id) => id !== videoId) : [...prev, videoId]
    );
  };

  const allVisibleSelected = videos.length > 0 && videos.every((v) => selectedIds.includes(v.id));

  const toggleSelectAll = () => {
    setBulkNotice(null);
    setConfirmBulkDelete(false);
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(videos.map((v) => v.id));
    }
  };

  const handleBulkBundleDownload = async () => {
    if (selectedIds.length === 0 || selectedIds.length > 25 || bulkBundling || bulkDeleting) return;
    setBulkBundling(true);
    setError(null);
    setBulkNotice(null);
    try {
      const selectedVideos = videos.filter((v) => selectedIds.includes(v.id));
      const metadata = selectedVideos.map((v) => {
        const words = v.title
          .toLowerCase()
          .replace(/[^a-z0-9\s]+/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length > 2);
        const keywords = Array.from(
          new Set([
            ...words,
            v.source_mode === 'icon' ? 'icon' : 'motion graphics',
            'vector',
            'animation',
            'loop',
            v.width >= 3840 ? '4k' : 'hd',
            v.format === 'png_zip' ? 'png sequence' : v.format,
          ])
        ).join(', ');
        return {
          video_id: v.id,
          title: v.title,
          keywords,
          category: v.source_mode === 'icon' ? 'Technology' : 'Abstract',
        };
      });
      const res = await studioApi.download_stock_bundle({
        video_ids: selectedIds,
        pack_name: `renderpy_selected_${selectedIds.length}_clips`,
        metadata,
      });
      if (!res.success || !res.blob) {
        setError(res.error || 'Failed to build ZIP bundle.');
        return;
      }
      triggerBrowserBlobDownload(res.blob, res.filename || `renderpy_selected_${selectedIds.length}_clips.zip`);
      setBulkNotice(`Downloaded ZIP + Stock CSVs for ${selectedIds.length} item(s).`);
    } finally {
      setBulkBundling(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0 || bulkDeleting || bulkBundling) return;
    setBulkDeleting(true);
    setError(null);
    setBulkNotice(null);
    try {
      const res = await studioApi.bulkDeleteVideos(selectedIds);
      if (!res.success) {
        setError(res.error || 'Failed to delete selected videos.');
        return;
      }
      const deletedSet = new Set(res.deleted_ids || selectedIds);
      setVideos((prev) => {
        const next = prev.filter((item) => !deletedSet.has(item.id));
        if (!searchQuery.trim() && modeFilter === 'all') {
          onTotalCountChange?.(next.length);
        }
        return next;
      });
      if (playingVideo && deletedSet.has(playingVideo.id)) {
        setPlayingVideo(null);
      }
      setSelectedIds([]);
      setConfirmBulkDelete(false);
      setBulkNotice(`Deleted ${res.deleted_count ?? deletedSet.size} video(s).`);
      if (searchQuery.trim() || modeFilter !== 'all') {
        const countRes = await studioApi.listVideos({ limit: 1 });
        if (countRes.success) onTotalCountChange?.(countRes.total);
      }
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleOpenProject = async (videoId: string) => {
    setOpeningId(videoId);
    try {
      const res = await studioApi.getVideo(videoId);
      if (res.success && res.video) {
        onOpenInStudio(res.video);
      } else {
        setError(res.error || 'Unable to load project data for editing.');
      }
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Gallery Header & Toolbar */}
      <div className="rounded-3xl border border-white/[0.08] bg-slate-950/70 p-5 sm:p-6 backdrop-blur-2xl shadow-xl">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-white flex items-center gap-2.5">
              <Film className="h-5 w-5 text-sky-400" />
              <span>My Videos</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              All animations you have rendered are saved securely to your account.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                id="my-videos-search"
                name="search"
                aria-label="Search videos"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search videos..."
                className="w-48 sm:w-56 rounded-xl border border-white/10 bg-slate-900/90 py-1.5 pl-8 pr-3 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            {/* Mode Filters */}
            <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1 text-xs">
              {[
                { id: 'all', label: 'All' },
                { id: 'svg', label: 'SVG' },
                { id: 'icon', label: 'Icon Lab' },
                { id: 'ai', label: 'AI' },
                { id: 'script', label: 'Script' },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setModeFilter(chip.id)}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    modeFilter === chip.id
                      ? 'bg-sky-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={loadVideos}
              disabled={loading}
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] transition disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            {videos.length > 0 && (
              <button
                type="button"
                onClick={toggleSelectAll}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  allVisibleSelected
                    ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                    : 'border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/[0.08]'
                }`}
              >
                {allVisibleSelected ? (
                  <CheckSquare className="h-3.5 w-3.5 text-sky-300" />
                ) : (
                  <Square className="h-3.5 w-3.5 text-slate-400" />
                )}
                <span>{allVisibleSelected ? 'Clear' : 'Select All'}</span>
              </button>
            )}
          </div>
        </div>

        {selectedIds.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-400/30 bg-sky-500/10 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-lg bg-sky-500 px-2.5 py-0.5 font-bold text-slate-950">
                {selectedIds.length} selected
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedIds([]);
                  setConfirmBulkDelete(false);
                }}
                className="text-slate-300 hover:text-white font-semibold px-2 py-0.5 rounded-md hover:bg-white/10 transition"
              >
                Deselect All
              </button>
              {selectedIds.length > 25 && (
                <span className="text-[11px] text-amber-300 font-medium">
                  Max 25 clips per ZIP download
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={bulkBundling || bulkDeleting || selectedIds.length > 25}
                onClick={handleBulkBundleDownload}
                className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-400 to-indigo-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-md hover:brightness-110 transition disabled:opacity-50"
              >
                {bulkBundling ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Package className="h-3.5 w-3.5" />
                )}
                <span>Download ZIP + CSV ({selectedIds.length})</span>
              </button>

              {confirmBulkDelete ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={bulkDeleting}
                    onClick={handleBulkDelete}
                    className="flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500 transition disabled:opacity-50"
                  >
                    {bulkDeleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    <span>Confirm Delete ({selectedIds.length})</span>
                  </button>
                  <button
                    type="button"
                    disabled={bulkDeleting}
                    onClick={() => setConfirmBulkDelete(false)}
                    className="rounded-xl border border-white/10 bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={bulkBundling || bulkDeleting}
                  onClick={() => setConfirmBulkDelete(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 transition disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Selected</span>
                </button>
              )}
            </div>
          </div>
        )}

        {bulkNotice && (
          <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-200 flex items-center justify-between">
            <span>{bulkNotice}</span>
            <button
              type="button"
              aria-label="Dismiss notice"
              onClick={() => setBulkNotice(null)}
              className="text-emerald-300 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}
      </div>

      {/* Loading / Empty / Grid */}
      {loading && videos.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-slate-950/60 py-20 text-slate-400">
          <Loader2 className="h-7 w-7 animate-spin text-sky-400 mb-3" />
          <p className="text-xs font-medium">Loading your rendered videos...</p>
        </div>
      ) : videos.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-white/15 bg-slate-950/50 py-16 px-6 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-500/10 border border-sky-500/20 text-sky-400 mb-4">
            <Sparkles className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-white">
            {searchQuery || modeFilter !== 'all' ? 'No matching videos found' : 'No rendered videos yet'}
          </h3>
          <p className="mt-1.5 max-w-sm text-xs text-slate-400">
            {searchQuery || modeFilter !== 'all'
              ? 'Try clearing the search box or mode filter.'
              : 'Head to Studio, animate an SVG or AI scene, and export your first MP4 to see it appear here automatically.'}
          </p>
          <button
            type="button"
            onClick={onGoToStudio}
            className="mt-5 flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-sky-500/20 hover:brightness-110 transition"
          >
            <Wand2 className="h-4 w-4" />
            <span>Open Studio</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {videos.map((v) => {
            const badge = modeBadge(v.source_mode);
            const isPngZip = v.format === 'png_zip';
            const isGif = v.format === 'gif';
            const isSelected = selectedIds.includes(v.id);
            return (
              <div
                key={v.id}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-slate-950/80 shadow-lg transition ${
                  isSelected
                    ? 'border-sky-400/80 ring-1 ring-sky-400/35'
                    : 'border-white/[0.08] hover:border-sky-500/35'
                }`}
              >
                {/* Video Preview Thumbnail */}
                <div className="relative aspect-video w-full bg-black overflow-hidden">
                  {isPngZip ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400 bg-slate-900">
                      <Archive className="h-9 w-9 text-sky-400" />
                      <span className="text-xs font-semibold text-slate-300">PNG Frames Archive</span>
                    </div>
                  ) : isGif ? (
                    <>
                      <img
                        src={v.stream_url}
                        alt={v.title}
                        className="h-full w-full object-contain bg-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => setPlayingVideo(v)}
                        aria-label={`Play ${v.title}`}
                        className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition group-hover:opacity-100"
                      >
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-sky-500 text-slate-950 shadow-xl transition transform group-hover:scale-105">
                          <Play className="h-5 w-5 fill-current ml-0.5" />
                        </div>
                      </button>
                    </>
                  ) : (
                    <>
                      <video
                        src={`${v.stream_url}#t=0.5`}
                        preload="metadata"
                        muted
                        playsInline
                        className="h-full w-full object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => setPlayingVideo(v)}
                        aria-label={`Play ${v.title}`}
                        className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition group-hover:opacity-100"
                      >
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-sky-500 text-slate-950 shadow-xl transition transform group-hover:scale-105">
                          <Play className="h-5 w-5 fill-current ml-0.5" />
                        </div>
                      </button>
                    </>
                  )}
                  <span
                    className={`absolute left-2.5 top-2.5 rounded-md border px-2 py-0.5 text-[10px] font-bold backdrop-blur-md ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                  <button
                    type="button"
                    aria-label={`Select ${v.title}`}
                    aria-pressed={isSelected}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelectVideo(v.id);
                    }}
                    className={`absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-lg border backdrop-blur-md transition ${
                      isSelected
                        ? 'border-sky-300 bg-sky-500 text-slate-950 shadow-lg'
                        : 'border-white/20 bg-slate-950/75 text-slate-300 hover:border-sky-400 hover:text-white'
                    }`}
                  >
                    {isSelected ? (
                      <CheckSquare className="h-4 w-4" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                  <span className="absolute right-2.5 bottom-2.5 rounded-md bg-black/75 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-200 backdrop-blur">
                    {v.duration.toFixed(1)}s
                  </span>
                </div>

                {/* Card Body */}
                <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                  <div>
                    {editingId === v.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') submitRename(v.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          autoFocus
                          className="flex-1 rounded-lg border border-sky-400/60 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => submitRename(v.id)}
                          disabled={savingRename}
                          className="rounded-lg bg-emerald-500/20 p-1.5 text-emerald-300 hover:bg-emerald-500/30"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg bg-white/5 p-1.5 text-slate-400 hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <h3
                          className="text-sm font-bold text-white line-clamp-1 cursor-pointer hover:text-sky-300"
                          title={v.title}
                          onDoubleClick={() => startRename(v)}
                        >
                          {v.title}
                        </h3>
                        <button
                          type="button"
                          onClick={() => startRename(v)}
                          title="Rename video"
                          className="shrink-0 rounded-md p-1 text-slate-500 hover:bg-white/5 hover:text-slate-200"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-400">
                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-slate-200 uppercase">
                        {v.format === 'png_zip' ? 'ZIP' : v.format}
                      </span>
                      <span>
                        {v.width}x{v.height}
                      </span>
                      <span>•</span>
                      <span>{v.fps}fps</span>
                      <span>•</span>
                      <span>{formatBytes(v.file_size_bytes)}</span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500">{formatDateLabel(v.created_at)}</p>
                  </div>

                  {/* Card Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                    <div className="flex items-center gap-1.5">
                      {!isPngZip && (
                        <button
                          type="button"
                          onClick={() => setPlayingVideo(v)}
                          className="flex items-center gap-1 rounded-lg bg-sky-500/15 border border-sky-500/30 px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25 transition"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          <span>Play</span>
                        </button>
                      )}

                      {v.has_project_data && (
                        <button
                          type="button"
                          onClick={() => handleOpenProject(v.id)}
                          disabled={openingId === v.id}
                          className="flex items-center gap-1 rounded-lg bg-indigo-500/15 border border-indigo-500/30 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-300 hover:bg-indigo-500/25 transition disabled:opacity-50"
                          title="Re-open saved layers & timeline in Studio"
                        >
                          {openingId === v.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Layers className="h-3 w-3" />
                          )}
                          <span>Edit</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <a
                        href={v.download_url}
                        download
                        className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/[0.1] transition"
                        title="Download file"
                      >
                        <Download className="h-3 w-3" />
                        <span>Download</span>
                      </a>

                      {confirmDeleteId === v.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(v.id)}
                            disabled={deletingId === v.id}
                            className="rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-500"
                          >
                            {deletingId === v.id ? '...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg bg-white/10 px-2 py-1 text-[10px] font-semibold text-slate-300"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(v.id)}
                          className="rounded-lg border border-white/10 bg-white/[0.03] p-1.5 text-slate-400 hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-300 transition"
                          title="Delete video"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Video Player Modal */}
      {playingVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setPlayingVideo(null)}
        >
          <div
            className="w-full max-w-4xl overflow-hidden rounded-3xl border border-white/15 bg-slate-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-white">{playingVideo.title}</h3>
                <p className="text-[11px] font-mono text-slate-400">
                  {playingVideo.width}x{playingVideo.height} • {playingVideo.fps}fps •{' '}
                  {playingVideo.duration.toFixed(1)}s • {formatBytes(playingVideo.file_size_bytes)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={playingVideo.download_url}
                  download
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-3.5 py-1.5 text-xs font-bold text-slate-950"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPlayingVideo(null)}
                  className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="aspect-video w-full bg-black flex items-center justify-center">
              {playingVideo.format === 'gif' ? (
                <img
                  src={playingVideo.stream_url}
                  alt={playingVideo.title}
                  className="h-full w-full object-contain bg-slate-900"
                />
              ) : (
                <video
                  src={playingVideo.stream_url}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="h-full w-full object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
