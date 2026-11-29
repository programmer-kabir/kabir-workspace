import React, { useState, useEffect, useRef } from 'react';
import {
  Sliders,
  Clock,
  Monitor,
  Film,
  CheckCircle2,
  AlertCircle,
  FolderOpen,
  XCircle,
  Loader2,
  RefreshCw,
  Sparkles,
  Download,
  RotateCcw,
  Zap,
  Smartphone,
  Square,
  Maximize2,
} from 'lucide-react';
import { ScriptMetadata } from '../types/pywebview';
import { studioApi } from '../services/api';

interface RenderSettingsProps {
  metadata: ScriptMetadata;
  onUpdateMetadata: (overrides: {
    duration?: number;
    width?: number;
    height?: number;
    fps?: number;
  }) => Promise<void>;
  isUpdating: boolean;
  autoStartRender?: boolean;
}

interface AspectRatioCard {
  id: string;
  name: string;
  sub: string;
  w: number;
  h: number;
  icon: any;
}

const ASPECT_RATIO_PRESETS: AspectRatioCard[] = [
  { id: '4k', name: '4K Ultra HD', sub: '3840×2160 (16:9)', w: 3840, h: 2160, icon: Maximize2 },
  { id: 'fhd', name: '1080p Full HD', sub: '1920×1080 (16:9)', w: 1920, h: 1080, icon: Monitor },
  { id: 'shorts', name: 'Reels / Shorts', sub: '1080×1920 (9:16)', w: 1080, h: 1920, icon: Smartphone },
  { id: 'square', name: 'Square Post', sub: '1080×1080 (1:1)', w: 1080, h: 1080, icon: Square },
];

export default function RenderSettings({
  metadata,
  onUpdateMetadata,
  isUpdating,
  autoStartRender,
}: RenderSettingsProps) {
  // Config state
  const [duration, setDuration] = useState<number>(metadata.duration || 5.0);
  const [width, setWidth] = useState<number>(metadata.width || 1920);
  const [height, setHeight] = useState<number>(metadata.height || 1080);
  const [fps, setFps] = useState<number>(metadata.fps || 30.0);
  const [format, setFormat] = useState<string>('mp4');
  const [preset, setPreset] = useState<string>('ultrafast'); // Default to Turbo Ultrafast
  const [crf, setCrf] = useState<number>(18);
  const [customResolution, setCustomResolution] = useState(false);

  // Sync with script
  useEffect(() => {
    setDuration(metadata.duration || 5.0);
    setWidth(metadata.width || 1920);
    setHeight(metadata.height || 1080);
    setFps(metadata.fps || 30.0);
  }, [metadata.script_path, metadata.duration, metadata.width, metadata.height, metadata.fps]);

  // Render job states
  const [isRendering, setIsRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState<{
    percent: number;
    frame: number;
    total_frames: number;
    fps: number;
    eta_seconds: number;
    elapsed_seconds: number;
  } | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [completedOutput, setCompletedOutput] = useState<string | null>(null);
  const pollIntervalRef = useRef<any>(null);

  const totalFramesToRender = Math.max(1, Math.round(duration * fps));

  const handleSelectPreset = (w: number, h: number) => {
    setWidth(w);
    setHeight(h);
    setCustomResolution(false);
  };

  const handleStartRender = async () => {
    if (!metadata.script_path) return;

    setIsRendering(true);
    setRenderError(null);
    setCompletedOutput(null);
    setRenderProgress({
      percent: 0,
      frame: 0,
      total_frames: totalFramesToRender,
      fps: 0,
      eta_seconds: 0,
      elapsed_seconds: 0,
    });

    try {
      const res = await studioApi.start_render({
        script_path: metadata.script_path,
        duration: Number(duration),
        width: Number(width),
        height: Number(height),
        fps: Number(fps),
        output_format: format,
        crf: Number(crf),
        preset: preset,
        force: true,
      });

      if (!res.success) {
        setRenderError(res.error || 'Failed to start render');
        setIsRendering(false);
        return;
      }

      // Start live polling status
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = setInterval(async () => {
        try {
          const status = await studioApi.get_render_status();
          if (status.progress) {
            setRenderProgress({
              percent: status.progress.percent ?? 0,
              frame: status.progress.frame ?? 0,
              total_frames: status.progress.total_frames ?? totalFramesToRender,
              fps: status.progress.fps ?? 0,
              eta_seconds: status.progress.eta_seconds ?? 0,
              elapsed_seconds: status.progress.elapsed_seconds ?? 0,
            });
          }

          if (!status.running) {
            clearInterval(pollIntervalRef.current);
            setIsRendering(false);
            if (status.error) {
              setRenderError(status.error);
            } else if (status.result?.output_path || res.output_path) {
              setCompletedOutput(status.result?.output_path || res.output_path);
            }
          }
        } catch (err) {
          console.error('Error polling render status:', err);
        }
      }, 350);
    } catch (err: any) {
      setRenderError(err?.message || 'Failed to start render');
      setIsRendering(false);
    }
  };

  const handleCancelRender = async () => {
    try {
      await studioApi.cancel_render();
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      setIsRendering(false);
      setRenderError('Render cancelled by user.');
    } catch (err) {
      console.error('Failed to cancel render:', err);
    }
  };

  const handleResetLock = async () => {
    try {
      await studioApi.reset_render();
      setRenderError(null);
      handleStartRender();
    } catch (err) {
      console.error('Failed to reset render:', err);
    }
  };

  const handleOpenFolder = async () => {
    if (completedOutput) {
      await studioApi.open_output_folder(completedOutput);
    }
  };

  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []);

  // Trigger auto render if requested by AI Prompt Generator
  const hasAutoStartedRef = useRef(false);
  useEffect(() => {
    if (autoStartRender && !isRendering && !hasAutoStartedRef.current) {
      hasAutoStartedRef.current = true;
      // Short delay to let state and DOM settle smoothly
      const timer = setTimeout(() => {
        handleStartRender();
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [autoStartRender, metadata.script_path]);

  const outputFilename = completedOutput ? completedOutput.split(/[/\\]/).pop() || 'video.mp4' : '';

  return (
    <div className="space-y-6">
      {/* ── Main Studio Configuration Console ── */}
      <div className="glass-panel rounded-3xl p-6 sm:p-7 space-y-6 shadow-2xl">
        {/* Top Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-500/10 text-sky-400 border border-sky-500/20 shadow-sm shadow-sky-500/10">
              <Sliders className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">Studio Output Configuration</h3>
              <p className="text-xs text-slate-400">Set video duration, aspect ratio, and compression quality</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400 border border-emerald-500/20">
              <Zap className="h-3.5 w-3.5 fill-current" />
              <span>Multi-Core Turbo Active</span>
            </div>
          </div>
        </div>

        {/* 1. Video Duration Limit Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
              <Clock className="h-4 w-4 text-amber-400" />
              <span>Video Duration Limit</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-lg font-extrabold text-amber-400">{duration}</span>
              <span className="text-xs text-slate-400 font-medium">seconds</span>
            </div>
          </div>

          {/* Interactive Range Slider */}
          <div className="relative py-2">
            <input
              type="range"
              min={0.5}
              max={30}
              step={0.5}
              value={duration}
              onChange={(e) => setDuration(parseFloat(e.target.value) || 1.0)}
              className="w-full h-2 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-sky-400 transition"
            />
          </div>

          {/* Quick Segmented Pills */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {[1, 3, 5, 6, 10, 15, 20].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setDuration(sec)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-mono font-semibold transition-all duration-200 ${
                  duration === sec
                    ? 'bg-sky-500 text-slate-950 shadow-md shadow-sky-500/25 scale-105'
                    : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white border border-white/[0.06]'
                }`}
              >
                {sec}s
              </button>
            ))}
            <button
              type="button"
              onClick={() => setDuration(metadata.duration || 5.0)}
              className="rounded-xl bg-white/[0.04] px-3.5 py-1.5 text-xs font-mono text-slate-400 hover:text-white border border-white/[0.06] transition"
              title="Reset to script default"
            >
              Reset ({metadata.duration || 5}s)
            </button>
          </div>
        </div>

        {/* 2. Visual Resolution & Aspect Ratio Cards */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
              <Monitor className="h-4 w-4 text-sky-400" />
              <span>Resolution & Format Preset</span>
            </div>
            <span className="text-xs font-mono text-sky-400 font-semibold">
              {width}×{height}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {ASPECT_RATIO_PRESETS.map((p) => {
              const isSelected = width === p.w && height === p.h && !customResolution;
              const Icon = p.icon;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectPreset(p.w, p.h)}
                  className={`flex flex-col text-left p-3.5 rounded-2xl border transition-all duration-200 ${
                    isSelected
                      ? 'border-sky-400 bg-sky-500/10 shadow-lg shadow-sky-500/15 ring-1 ring-sky-400'
                      : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.06] hover:border-white/15'
                  }`}
                >
                  <Icon className={`h-4 w-4 mb-2.5 ${isSelected ? 'text-sky-400' : 'text-slate-400'}`} />
                  <span className={`text-xs font-bold ${isSelected ? 'text-white' : 'text-slate-200'}`}>
                    {p.name}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono mt-0.5">{p.sub}</span>
                </button>
              );
            })}
          </div>

          {/* Custom Size Toggle */}
          <div className="flex items-center justify-end pt-1">
            <button
              type="button"
              onClick={() => setCustomResolution(!customResolution)}
              className="text-[11px] text-slate-400 hover:text-sky-300 transition underline underline-offset-4"
            >
              {customResolution ? 'Hide Custom Dimensions' : 'Need Custom Width & Height?'}
            </button>
          </div>

          {customResolution && (
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-white/[0.02] border border-white/[0.08] animate-fadeIn">
              <div>
                <label className="text-[10px] font-mono text-slate-400 block mb-1">Custom Width (px)</label>
                <input
                  type="number"
                  step={2}
                  value={width}
                  onChange={(e) => setWidth(parseInt(e.target.value) || 1920)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-mono text-slate-400 block mb-1">Custom Height (px)</label>
                <input
                  type="number"
                  step={2}
                  value={height}
                  onChange={(e) => setHeight(parseInt(e.target.value) || 1080)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono text-white"
                />
              </div>
            </div>
          )}
        </div>

        {/* 3. Output Format, Framerate & Performance Settings */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
          {/* Format */}
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-2">
            <span className="text-[11px] font-bold text-slate-300 block">Export Format</span>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: 'mp4', name: 'MP4' },
                { id: 'webm', name: 'WebM' },
                { id: 'mov', name: 'ProRes' },
                { id: 'png', name: 'PNG' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFormat(f.id)}
                  className={`py-1.5 rounded-xl text-xs font-semibold transition ${
                    format === f.id
                      ? 'bg-sky-500 text-slate-950 font-bold shadow-sm'
                      : 'bg-white/[0.04] text-slate-300 hover:text-white'
                  }`}
                >
                  {f.name}
                </button>
              ))}
            </div>
          </div>

          {/* Framerate */}
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-2">
            <span className="text-[11px] font-bold text-slate-300 block">Frame Rate (FPS)</span>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { f: 24, label: '24' },
                { f: 30, label: '30' },
                { f: 60, label: '60' },
              ].map((item) => (
                <button
                  key={item.f}
                  type="button"
                  onClick={() => setFps(item.f)}
                  className={`py-1.5 rounded-xl text-xs font-semibold font-mono transition ${
                    fps === item.f
                      ? 'bg-sky-500 text-slate-950 font-bold shadow-sm'
                      : 'bg-white/[0.04] text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label} fps
                </button>
              ))}
            </div>
          </div>

          {/* Render Speed Preset */}
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-2">
            <span className="text-[11px] font-bold text-slate-300 block">Encoding Engine</span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setPreset('ultrafast')}
                className={`flex items-center justify-center gap-1 py-1.5 rounded-xl text-xs font-semibold transition ${
                  preset === 'ultrafast'
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow-sm'
                    : 'bg-white/[0.04] text-slate-300 hover:text-white'
                }`}
                title="Renders in seconds with multi-core CPU"
              >
                <Zap className="h-3 w-3 fill-current" />
                <span>Turbo Fast</span>
              </button>

              <button
                type="button"
                onClick={() => setPreset('medium')}
                className={`py-1.5 rounded-xl text-xs font-semibold transition ${
                  preset === 'medium'
                    ? 'bg-sky-500 text-slate-950 font-bold shadow-sm'
                    : 'bg-white/[0.04] text-slate-300 hover:text-white'
                }`}
                title="Smaller file size, higher compression"
              >
                <span>Cinema High</span>
              </button>
            </div>
          </div>
        </div>

        {/* ── Main Action Bar (Generate Video) ── */}
        {!isRendering && !completedOutput && (
          <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-xs text-slate-300 font-medium">
                Ready to render <span className="font-mono text-sky-400 font-bold">{totalFramesToRender} frames</span>
              </p>
              <p className="text-[11px] text-slate-400 font-mono">
                {duration}s duration • {width}×{height} • {fps} FPS • Multi-Core Turbo
              </p>
            </div>

            <button
              onClick={handleStartRender}
              className="flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-sky-400 via-indigo-400 to-sky-400 bg-[length:200%_auto] px-8 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl shadow-sky-500/25 hover:shadow-sky-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300"
            >
              <Sparkles className="h-4.5 w-4.5" />
              <span>Generate Video</span>
            </button>
          </div>
        )}

        {/* ── Live Holographic Progress Bar ── */}
        {isRendering && renderProgress && (
          <div className="glass-panel-glow rounded-2xl p-5 space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2.5 font-bold text-sky-400">
                <Loader2 className="h-4.5 w-4.5 animate-spin" />
                Rendering Animation in Parallel...
              </span>
              <div className="flex items-center gap-3 font-mono text-xs text-slate-300">
                <span className="text-emerald-400 font-semibold">{renderProgress.fps} FPS</span>
                <span>•</span>
                <span>ETA: {renderProgress.eta_seconds}s</span>
                <span>•</span>
                <span className="font-extrabold text-sky-300 text-sm">{renderProgress.percent}%</span>
              </div>
            </div>

            {/* Glowing Progress Track */}
            <div className="h-3 w-full rounded-full bg-slate-950 overflow-hidden p-0.5 border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-sky-400 via-indigo-400 to-emerald-400 rounded-full transition-all duration-300 shadow-sm shadow-sky-400/50"
                style={{ width: `${Math.min(100, renderProgress.percent)}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
              <span>
                Processed {renderProgress.frame} of {renderProgress.total_frames} frames
              </span>
              <button
                onClick={handleCancelRender}
                className="flex items-center gap-1 text-rose-400 hover:text-rose-300 transition font-sans text-xs"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>Cancel Render</span>
              </button>
            </div>
          </div>
        )}

        {/* Error Notification with Reset Option */}
        {renderError && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-950/25 p-4 space-y-3 animate-fadeIn">
            <div className="flex items-start gap-3 text-xs text-rose-300">
              <AlertCircle className="h-4.5 w-4.5 text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <span className="font-bold text-rose-200 block text-sm">Render Notice:</span>
                <span className="font-mono text-xs mt-0.5 block">{renderError}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-rose-500/20">
              <button
                onClick={handleResetLock}
                className="flex items-center gap-1.5 rounded-xl bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 transition border border-rose-500/30"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Reset & Generate Again</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── World-Class Final Cinema Showcase & Download Player ── */}
      {completedOutput && (
        <div className="glass-panel rounded-3xl p-6 sm:p-7 space-y-5 border border-emerald-500/30 shadow-[0_0_50px_rgba(16,185,129,0.1)] animate-fadeIn">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shadow-md shadow-emerald-500/20">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-base font-bold text-white tracking-tight">Animation Generated Successfully</h4>
                <p className="text-xs text-slate-400">Stream your final video below and download directly</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="rounded-xl bg-emerald-500/15 px-3 py-1 text-xs font-mono text-emerald-300 font-bold border border-emerald-500/20">
                {width}×{height} • {duration}s • {fps} FPS
              </span>
            </div>
          </div>

          {/* Cinema Video Player Container */}
          {format !== 'png' ? (
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl flex items-center justify-center">
              <video
                key={completedOutput}
                src={studioApi.getRenderedVideoUrl(completedOutput, false)}
                controls
                autoPlay
                loop
                playsInline
                className="h-full w-full object-contain"
              />
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-black/60 p-8 text-center space-y-2">
              <Film className="h-10 w-10 text-emerald-400 mx-auto" />
              <h5 className="text-sm font-bold text-white">PNG Image Sequence Exported</h5>
              <p className="text-xs text-slate-400">Individual frames are ready in the output folder.</p>
            </div>
          )}

          {/* Action Toolbar: Prominent Download + Folder + Re-render */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-400 truncate max-w-sm">
              <Film className="h-4 w-4 text-emerald-400 shrink-0" />
              <span className="truncate">{outputFilename}</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Primary Download Button */}
              {format !== 'png' && (
                <a
                  href={studioApi.getRenderedVideoUrl(completedOutput, true)}
                  download={outputFilename}
                  className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 px-6 py-3 text-xs font-extrabold text-slate-950 shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  <span>Download Video</span>
                </a>
              )}

              {/* Reveal in Explorer */}
              <button
                onClick={handleOpenFolder}
                className="flex items-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.08] px-4 py-3 text-xs font-semibold text-slate-200 transition"
              >
                <FolderOpen className="h-4 w-4 text-slate-400" />
                <span>Show in Folder</span>
              </button>

              {/* Configure Again */}
              <button
                onClick={() => setCompletedOutput(null)}
                className="flex items-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.08] px-4 py-3 text-xs font-semibold text-slate-200 transition"
              >
                <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
                <span>New Generation</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
