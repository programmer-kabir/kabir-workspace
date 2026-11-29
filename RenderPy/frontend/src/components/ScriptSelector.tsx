import React, { useState, useEffect, useRef } from 'react';
import {
  FileCode2,
  FolderOpen,
  Monitor,
  Activity,
  Clock,
  Layers,
  Music,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { ScriptMetadata } from '../types/pywebview';
import { studioApi, SampleScript } from '../services/api';

interface ScriptSelectorProps {
  metadata: ScriptMetadata | null;
  isLoading: boolean;
  onSelectNative: () => void;
  onUploadFile: (filename: string, content: string) => void;
  onSelectSample: (path: string) => void;
}

export default function ScriptSelector({
  metadata,
  isLoading,
  onSelectNative,
  onUploadFile,
  onSelectSample,
}: ScriptSelectorProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [samples, setSamples] = useState<SampleScript[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    studioApi.get_sample_scripts().then(setSamples).catch(() => {});
  }, []);

  const handleBrowseClick = () => {
    if (studioApi.hasPyWebView) {
      onSelectNative();
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onUploadFile(file.name, text);
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const text = await file.text();
    onUploadFile(file.name, text);
  };

  const hiddenInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept=".py"
      className="hidden"
      onChange={handleFileInputChange}
    />
  );

  // 1. Error State
  if (metadata && !metadata.success) {
    return (
      <div className="glass-panel rounded-2xl border border-rose-500/30 bg-rose-950/20 p-6 backdrop-blur-xl">
        {hiddenInput}
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-400 ring-1 ring-rose-500/30 shadow-lg shadow-rose-500/10">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-bold text-rose-200">Script Contract Validation Error</h3>
            <p className="mt-1 text-xs text-rose-300/80 leading-relaxed break-words font-mono bg-rose-950/40 p-3 rounded-xl border border-rose-500/20 mt-2">
              {metadata.error || 'Failed to inspect animation script.'}
            </p>
            <button
              onClick={handleBrowseClick}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/30 border border-rose-500/30"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Select Another Script</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Active Loaded State
  if (metadata && metadata.success) {
    const is4K = (metadata.width || 0) >= 3840;
    const isFHD = (metadata.width || 0) >= 1920 && !is4K;

    return (
      <div className="glass-panel rounded-2xl p-6 transition-all duration-300 hover:border-white/15">
        {hiddenInput}
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-sky-500/20 to-indigo-500/20 text-sky-400 ring-1 ring-sky-500/30 shadow-lg shadow-sky-500/10">
              <FileCode2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h3 className="text-base font-bold text-white tracking-tight truncate">
                  {metadata.filename}
                </h3>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 border border-emerald-500/30">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Validated
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono truncate mt-0.5" title={metadata.script_path}>
                {metadata.script_path}
              </p>
            </div>
          </div>

          <button
            onClick={handleBrowseClick}
            disabled={isLoading}
            className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/[0.08] hover:text-white disabled:opacity-50 shrink-0 shadow-sm"
          >
            <FolderOpen className="h-3.5 w-3.5 text-sky-400" />
            <span>Switch Script</span>
          </button>
        </div>

        {/* Technical Stats Grid */}
        <div className="mt-5 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          {/* Resolution */}
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5 transition hover:bg-white/[0.04]">
            <div className="flex items-center gap-1.5 text-slate-400 text-xs">
              <Monitor className="h-3.5 w-3.5 text-sky-400" />
              <span>Native Resolution</span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-base font-extrabold text-white">
                {metadata.width}×{metadata.height}
              </span>
              <span className="text-[10px] font-bold text-sky-400/90 uppercase tracking-wide">
                {is4K ? '4K UHD' : isFHD ? '1080p' : 'Custom'}
              </span>
            </div>
          </div>

          {/* Framerate */}
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5 transition hover:bg-white/[0.04]">
            <div className="flex items-center gap-1.5 text-slate-400 text-xs">
              <Activity className="h-3.5 w-3.5 text-indigo-400" />
              <span>Framerate</span>
            </div>
            <div className="mt-1.5">
              <span className="font-mono text-base font-extrabold text-white">
                {metadata.fps} <span className="text-xs font-normal text-slate-400">FPS</span>
              </span>
            </div>
          </div>

          {/* Duration */}
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5 transition hover:bg-white/[0.04]">
            <div className="flex items-center gap-1.5 text-slate-400 text-xs">
              <Clock className="h-3.5 w-3.5 text-amber-400" />
              <span>Default Duration</span>
            </div>
            <div className="mt-1.5">
              <span className="font-mono text-base font-extrabold text-white">
                {metadata.duration}s
              </span>
            </div>
          </div>

          {/* Total Frames */}
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5 transition hover:bg-white/[0.04]">
            <div className="flex items-center gap-1.5 text-slate-400 text-xs">
              <Layers className="h-3.5 w-3.5 text-emerald-400" />
              <span>Total Frames</span>
            </div>
            <div className="mt-1.5">
              <span className="font-mono text-base font-extrabold text-white">
                {metadata.frames}
              </span>
            </div>
          </div>
        </div>

        {/* Audio Track Badge */}
        {metadata.audio && (
          <div className="mt-3.5 flex items-center gap-2 rounded-xl bg-violet-500/10 px-3.5 py-2 border border-violet-500/20 text-xs text-violet-300">
            <Music className="h-4 w-4 text-violet-400 shrink-0" />
            <span className="text-violet-400/80 font-medium">Audio Muxing:</span>
            <span className="font-mono truncate">{metadata.audio}</span>
          </div>
        )}
      </div>
    );
  }

  // 3. Empty State (Studio Dropzone)
  return (
    <div className="space-y-3.5">
      {hiddenInput}
      <div
        onClick={handleBrowseClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 transition-all duration-300 ${
          isHovered || isDragging
            ? 'glass-panel-glow border-sky-400 scale-[1.008]'
            : 'glass-panel border-white/10 hover:border-white/20 hover:bg-white/[0.03]'
        }`}
      >
        <div
          className={`flex h-16 w-16 items-center justify-center rounded-2xl transition-all duration-300 ${
            isHovered || isDragging
              ? 'bg-gradient-to-tr from-sky-500 to-indigo-500 text-slate-950 scale-110 shadow-lg shadow-sky-500/30'
              : 'bg-white/[0.05] text-slate-300 group-hover:text-white group-hover:scale-105'
          }`}
        >
          <UploadCloud className="h-8 w-8" />
        </div>

        <h3 className="mt-5 text-base font-bold text-white tracking-tight group-hover:text-sky-300 transition">
          {isLoading ? 'Inspecting Animation Script...' : 'Drop your PyCairo script or click to browse'}
        </h3>

        <p className="mt-1.5 text-center text-xs text-slate-400 max-w-md leading-relaxed">
          Select any Python script implementing <span className="font-mono text-sky-300 font-semibold">render(t)</span>. RenderPy auto-detects vector canvas dimensions, duration, and frame rate.
        </p>

        <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1 text-xs font-medium text-slate-400">
          <Sparkles className="h-3.5 w-3.5 text-sky-400" />
          <span>Supports 4K UHD, 60fps, WebM Alpha & MP4</span>
        </div>
      </div>

      {/* Quick Sample Chips */}
      {samples.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-1">
          <span className="text-xs text-slate-400 flex items-center gap-1.5 font-medium">
            <Sparkles className="h-3.5 w-3.5 text-sky-400" /> Instant Demo Scripts:
          </span>
          {samples.map((s) => (
            <button
              key={s.path}
              type="button"
              onClick={() => onSelectSample(s.path)}
              className="rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs font-mono text-sky-300 hover:bg-sky-500/15 hover:border-sky-500/40 hover:text-white transition shadow-sm"
            >
              {s.filename}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
