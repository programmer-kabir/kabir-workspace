import React, { useState, useEffect, useRef } from 'react';
import {
  Upload,
  Sparkles,
  Layers,
  Palette,
  Play,
  Pause,
  Copy,
  Check,
  Video,
  AlertCircle,
  RefreshCw,
  FolderOpen,
  Download,
  Flame,
  CheckCircle2,
  Sliders,
  FileCode2,
  Maximize2,
  Tag,
  Eye,
  FileBox,
} from 'lucide-react';
import {
  studioApi,
  RiggedSvgData,
  AiDirectorResult,
} from '../services/api';
import { SystemInfo } from '../types/pywebview';

interface IconAnimatorStudioProps {
  systemInfo: SystemInfo | null;
  onSendToRenderer?: (scriptPath: string) => void;
}

interface QueuedIcon {
  id: string;
  name: string;
  svgContent: string;
  riggedData?: RiggedSvgData;
  aiData?: AiDirectorResult;
  status: 'idle' | 'rigged' | 'directing' | 'ready' | 'rendering' | 'done';
}

const SAMPLE_ICONS: { name: string; label: string; svg: string }[] = [
  {
    name: 'cloud_files',
    label: 'Cloud File Manager (From Upload)',
    svg: `<svg viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="32" y="64" width="448" height="384" rx="28" fill="#3b82f6" />
  <rect x="72" y="112" width="368" height="44" rx="12" fill="#ffffff" />
  <rect x="72" y="184" width="104" height="96" rx="16" fill="#facc15" />
  <rect x="204" y="184" width="104" height="96" rx="16" fill="#facc15" />
  <rect x="336" y="184" width="104" height="96" rx="16" fill="#facc15" />
  <rect x="72" y="304" width="104" height="96" rx="16" fill="#ffffff" />
  <rect x="204" y="304" width="104" height="96" rx="16" fill="#ffffff" />
  <rect x="336" y="304" width="104" height="96" rx="16" fill="#ffffff" />
</svg>`,
  },
  {
    name: 'pet_care',
    label: 'Pet Care & Veterinary Paw',
    svg: `<svg viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="48" y="48" width="416" height="416" rx="64" fill="#2563eb" />
  <circle cx="170" cy="180" r="42" fill="#ffffff" />
  <circle cx="342" cy="180" r="42" fill="#ffffff" />
  <circle cx="210" cy="270" r="32" fill="#ffffff" />
  <circle cx="302" cy="270" r="32" fill="#ffffff" />
  <ellipse cx="256" cy="350" rx="72" ry="54" fill="#ffffff" />
</svg>`,
  },
  {
    name: 'candle_flame',
    label: 'Handmade Candle Silhouette',
    svg: `<svg viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="64" y="64" width="384" height="384" rx="48" fill="#8b5cf6" />
  <rect x="206" y="240" width="100" height="160" rx="12" fill="#ffffff" />
  <rect x="250" y="210" width="12" height="32" fill="#ffffff" />
  <ellipse cx="256" cy="170" rx="28" ry="42" fill="#ffffff" />
</svg>`,
  },
];

const PRESETS = [
  {
    id: 'stagger_pop',
    name: 'Stagger Pop',
    desc: 'Primary base drops in, cutout elements bounce into place sequentially',
    badge: 'Stock Best-Seller',
    icon: '✨',
  },
  {
    id: 'heartbeat',
    name: 'Heartbeat Pulse',
    desc: 'Hypnotic rhythmic breathing cycle with elastic inner sway',
    badge: 'Seamless Loop',
    icon: '💓',
  },
  {
    id: 'float_tilt',
    name: 'Float & 3D Tilt',
    desc: 'Zero-gravity smooth levitation with subtle perspective tilt',
    badge: 'Modern UI',
    icon: '🛸',
  },
  {
    id: 'stroke_draw',
    name: 'Stroke Draw-In',
    desc: 'Outer boundary lines sketch first, followed by solid fill bloom',
    badge: 'Dynamic Sketch',
    icon: '✏️',
  },
  {
    id: 'ai_custom',
    name: 'AI Director Custom',
    desc: 'Gemini analyzes geometry to craft a bespoke motion timeline',
    badge: 'Gemini Directed',
    icon: '🤖',
  },
];

const BACKDROPS = [
  { id: 'white', name: 'Clean White', color: '#ffffff', textColor: 'text-slate-900', border: 'border-slate-300' },
  { id: 'dark', name: 'Dark Slate', color: '#0f172a', textColor: 'text-white', border: 'border-slate-700' },
  { id: 'chroma_green', name: 'Chroma Green (#00b140)', color: '#00b140', textColor: 'text-white', border: 'border-emerald-500', tag: 'VFX Keyer' },
  { id: 'alpha', name: 'Alpha (Transparent)', color: 'transparent', textColor: 'text-slate-200', border: 'border-dashed border-slate-500', isAlpha: true },
];

export const IconAnimatorStudio: React.FC<IconAnimatorStudioProps> = ({ systemInfo }) => {
  // Batch Queue State
  const [queue, setQueue] = useState<QueuedIcon[]>([
    {
      id: 'item_1',
      name: 'cloud_files.svg',
      svgContent: SAMPLE_ICONS[0].svg,
      status: 'idle',
    },
  ]);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [autoAiOnUpload, setAutoAiOnUpload] = useState<boolean>(true);

  // Active Rig & Styling
  const [riggedData, setRiggedData] = useState<RiggedSvgData | null>(null);
  const [primaryColor, setPrimaryColor] = useState<string>('#3b82f6');
  const [cutoutColor, setCutoutColor] = useState<string>('#ffffff');
  const [backdrop, setBackdrop] = useState<string>('white');
  const [preset, setPreset] = useState<string>('stagger_pop');
  const [duration, setDuration] = useState<number>(5.0);
  const [resolution, setResolution] = useState<{ width: number; height: number; label: string }>({
    width: 1920,
    height: 1080,
    label: '1080p Full HD (16:9)',
  });

  // AI Director State
  const [aiDirectorData, setAiDirectorData] = useState<AiDirectorResult | null>(null);
  const [isDirectingAi, setIsDirectingAi] = useState<boolean>(false);
  const [copiedTitle, setCopiedTitle] = useState<boolean>(false);
  const [copiedKeywords, setCopiedKeywords] = useState<boolean>(false);

  // Preview & Render State
  const [isPlayingPreview, setIsPlayingPreview] = useState<boolean>(true);
  const [previewSpeed, setPreviewSpeed] = useState<number>(1.0);
  const [isGeneratingScript, setIsGeneratingScript] = useState<boolean>(false);
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [renderProgress, setRenderProgress] = useState<{ percent: number; frame: number; total: number; eta: number }>({
    percent: 0,
    frame: 0,
    total: 150,
    eta: 0,
  });
  const [renderError, setRenderError] = useState<string | null>(null);
  const [completedOutput, setCompletedOutput] = useState<string | null>(null);

  const pollIntervalRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeIcon = queue[selectedIndex] || queue[0];

  // Auto-rig when active icon changes
  useEffect(() => {
    if (!activeIcon?.svgContent) return;
    handleRigSvg(activeIcon.svgContent);
  }, [selectedIndex, activeIcon?.svgContent]);

  // Handle Rigging
  const handleRigSvg = async (svgStr: string) => {
    try {
      const data = await studioApi.rig_icon(svgStr);
      setRiggedData(data);
      if (data.success) {
        if (data.primary_color) setPrimaryColor(data.primary_color);
        if (data.cutout_color) setCutoutColor(data.cutout_color);

        // Update active icon in queue
        setQueue((prev) =>
          prev.map((item, idx) => (idx === selectedIndex ? { ...item, riggedData: data, status: 'rigged' } : item))
        );

        // If auto AI direction enabled and no AI data yet, trigger AI Director
        if (autoAiOnUpload && (!activeIcon.aiData || !aiDirectorData)) {
          triggerAiDirector(svgStr, activeIcon.name);
        }
      }
    } catch (e: any) {
      console.error('Rigging error:', e);
    }
  };

  // Trigger AI Director
  const triggerAiDirector = async (svgStr: string, nameHint: string) => {
    setIsDirectingAi(true);
    setRenderError(null);
    try {
      const res = await studioApi.ai_direct_icon({
        svg_content: svgStr,
        name_hint: nameHint,
      });
      setAiDirectorData(res);
      if (res.success) {
        if (res.recommended_preset) {
          setPreset(res.recommended_preset);
        }
        if (res.suggested_primary_color) {
          setPrimaryColor(res.suggested_primary_color);
        }
        setQueue((prev) =>
          prev.map((item, idx) => (idx === selectedIndex ? { ...item, aiData: res, status: 'ready' } : item))
        );
      }
    } catch (e: any) {
      console.error('AI Director error:', e);
    } finally {
      setIsDirectingAi(false);
    }
  };

  // Upload SVG files
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newItems: QueuedIcon[] = [];
    Array.from(files).forEach((file, idx) => {
      if (!file.name.toLowerCase().endsWith('.svg')) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        if (content) {
          setQueue((prev) => [
            ...prev,
            {
              id: `upload_${Date.now()}_${idx}`,
              name: file.name,
              svgContent: content,
              status: 'idle',
            },
          ]);
        }
      };
      reader.readAsText(file);
    });
  };

  // Copy helper
  const handleCopyText = (text: string, isKeywords = false) => {
    navigator.clipboard.writeText(text);
    if (isKeywords) {
      setCopiedKeywords(true);
      setTimeout(() => setCopiedKeywords(false), 2000);
    } else {
      setCopiedTitle(true);
      setTimeout(() => setCopiedTitle(false), 2000);
    }
  };

  // Start Multi-Core Turbo Render
  const handleExportStockVideo = async () => {
    if (!activeIcon?.svgContent) return;
    setRenderError(null);
    setCompletedOutput(null);
    setIsGeneratingScript(true);

    try {
      // 1. Generate PyCairo script package
      const pkg = await studioApi.generate_icon_factory_script({
        svg_content: activeIcon.svgContent,
        preset,
        backdrop,
        primary_color: primaryColor,
        secondary_color: cutoutColor,
        duration,
        width: resolution.width,
        height: resolution.height,
        fps: 30,
        name_hint: activeIcon.name.replace(/\.[^/.]+$/, ''),
      });

      if (!pkg.success || !pkg.script_path) {
        throw new Error(pkg.error || 'Failed to compile animation script.');
      }

      setIsGeneratingScript(false);
      setIsRendering(true);

      const totalFrames = Math.round(duration * 30);
      setRenderProgress({
        percent: 0,
        frame: 0,
        total: totalFrames,
        eta: 0,
      });

      // 2. Start Turbo multi-core render
      const renderRes = await studioApi.start_render({
        script_path: pkg.script_path,
        duration,
        width: resolution.width,
        height: resolution.height,
        fps: 30,
        format: 'mp4',
        preset: 'fast',
        force: true,
      });

      if (!renderRes.success) {
        throw new Error(renderRes.error || 'Failed to launch render worker.');
      }

      // 3. Poll render progress
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = setInterval(async () => {
        try {
          const status = await studioApi.get_render_status();
          if (status.progress) {
            setRenderProgress({
              percent: status.progress.percent ?? 0,
              frame: status.progress.frame ?? 0,
              total: status.progress.total_frames ?? totalFrames,
              eta: status.progress.eta_seconds ?? 0,
            });
          }

          if (!status.running) {
            clearInterval(pollIntervalRef.current);
            setIsRendering(false);
            if (status.error) {
              setRenderError(status.error);
            } else if (status.result?.output_path || renderRes.output_path) {
              const out = status.result?.output_path || renderRes.output_path;
              setCompletedOutput(out);
              setQueue((prev) =>
                prev.map((item, idx) => (idx === selectedIndex ? { ...item, status: 'done' } : item))
              );
            }
          }
        } catch (err) {
          console.error('Polling error:', err);
        }
      }, 350);
    } catch (err: any) {
      setIsGeneratingScript(false);
      setIsRendering(false);
      setRenderError(err?.message || 'Stock video rendering encountered an error.');
    }
  };

  // Preview CSS Keyframe Animation
  const getPreviewAnimationClass = () => {
    if (!isPlayingPreview) return '';
    switch (preset) {
      case 'stagger_pop':
        return 'animate-bounce';
      case 'heartbeat':
        return 'animate-pulse';
      case 'float_tilt':
        return 'hover:scale-105 transition-transform duration-700 ease-in-out';
      default:
        return 'transition-all duration-500';
    }
  };

  return (
    <div className="flex flex-col gap-6 text-slate-100">
      {/* Studio Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sky-500/20 bg-gradient-to-r from-sky-950/40 via-slate-900/60 to-indigo-950/40 p-5 backdrop-blur-xl">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 shadow-lg shadow-sky-500/20">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-bold tracking-tight text-white">Icon Animator Studio</h2>
              <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                Microstock Factory
              </span>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                PyCairo Auto-Rigged
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Transform static SVG icon sets into high-earning Shutterstock & Adobe Stock footage loops in seconds.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-sky-600/20 hover:bg-sky-500 transition active:scale-95"
          >
            <Upload className="h-4 w-4" />
            <span>Upload SVG Batch</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".svg"
            onChange={handleFileUpload}
            className="hidden"
          />
        </div>
      </div>

      {/* Main 3-Column Studio Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* ── LEFT COLUMN: Batch Queue & Rigging Controls (4 Cols) ── */}
        <div className="flex flex-col gap-5 lg:col-span-4">
          {/* Batch Icon Queue Card */}
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 backdrop-blur-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <FileBox className="h-4 w-4 text-sky-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Icon Batch Queue ({queue.length})
                </span>
              </div>
              <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-slate-400 hover:text-slate-200">
                <input
                  type="checkbox"
                  checked={autoAiOnUpload}
                  onChange={(e) => setAutoAiOnUpload(e.target.checked)}
                  className="rounded border-slate-700 bg-slate-800 text-sky-500 focus:ring-sky-500"
                />
                <span>Auto AI Direct</span>
              </label>
            </div>

            {/* Queue Item List */}
            <div className="mt-3 flex flex-col gap-2 max-h-48 overflow-y-auto pr-1">
              {queue.map((item, idx) => (
                <div
                  key={item.id}
                  onClick={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between rounded-xl p-2.5 text-xs transition cursor-pointer border ${
                    idx === selectedIndex
                      ? 'border-sky-500/40 bg-sky-500/10 text-white font-medium shadow-md'
                      : 'border-white/5 bg-white/[0.02] text-slate-300 hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <div
                      className="h-7 w-7 rounded-lg border border-white/10 bg-slate-800 flex items-center justify-center shrink-0 p-1"
                      dangerouslySetInnerHTML={{ __html: item.svgContent }}
                    />
                    <span className="truncate">{item.name}</span>
                  </div>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      item.status === 'done'
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : item.status === 'rendering'
                        ? 'bg-amber-500/20 text-amber-400 animate-pulse'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              ))}
            </div>

            {/* Preset Samples */}
            <div className="mt-3 pt-3 border-t border-white/5">
              <span className="text-[11px] font-semibold text-slate-400 block mb-2">Load Sample Vector Icons:</span>
              <div className="grid grid-cols-3 gap-2">
                {SAMPLE_ICONS.map((sample) => (
                  <button
                    key={sample.name}
                    type="button"
                    onClick={() => {
                      setQueue((prev) => [
                        ...prev,
                        {
                          id: `sample_${sample.name}_${Date.now()}`,
                          name: `${sample.name}.svg`,
                          svgContent: sample.svg,
                          status: 'idle',
                        },
                      ]);
                      setSelectedIndex(queue.length);
                    }}
                    className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-white/[0.02] p-2 hover:bg-white/[0.06] hover:border-sky-500/30 transition text-center"
                  >
                    <div
                      className="h-8 w-8 rounded-lg bg-slate-800/80 p-1 flex items-center justify-center text-sky-400"
                      dangerouslySetInnerHTML={{ __html: sample.svg }}
                    />
                    <span className="text-[10px] text-slate-300 line-clamp-1">{sample.label.split(' ')[0]}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Auto-Rigged Layers Inspector */}
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 backdrop-blur-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-emerald-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Vector Auto-Rigging</span>
              </div>
              {riggedData && (
                <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400 border border-emerald-500/20">
                  {riggedData.total_layers} Layers Rigged
                </span>
              )}
            </div>

            {riggedData ? (
              <div className="mt-3 flex flex-col gap-3">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl border border-blue-500/20 bg-blue-500/10 p-2.5">
                    <span className="text-[10px] uppercase font-bold text-blue-300 block">Primary Base</span>
                    <span className="text-sm font-bold text-white mt-0.5 block">{riggedData.primary_layer_count} Shape(s)</span>
                    <span className="text-[10px] text-blue-300/70">Main background body</span>
                  </div>
                  <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-2.5">
                    <span className="text-[10px] uppercase font-bold text-amber-300 block">Cutout Accents</span>
                    <span className="text-sm font-bold text-white mt-0.5 block">{riggedData.cutout_layer_count} Shape(s)</span>
                    <span className="text-[10px] text-amber-300/70">Inner sequential pop</span>
                  </div>
                </div>

                {/* Color Customizers */}
                <div className="pt-2 border-t border-white/5 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300 font-medium">Primary Base Color:</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="h-6 w-6 rounded cursor-pointer border border-white/20 bg-transparent"
                      />
                      <input
                        type="text"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="w-20 rounded-md border border-white/10 bg-slate-950 px-2 py-0.5 text-xs font-mono text-slate-200"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-300 font-medium">Cutout / Accent Color:</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={cutoutColor}
                        onChange={(e) => setCutoutColor(e.target.value)}
                        className="h-6 w-6 rounded cursor-pointer border border-white/20 bg-transparent"
                      />
                      <input
                        type="text"
                        value={cutoutColor}
                        onChange={(e) => setCutoutColor(e.target.value)}
                        className="w-20 rounded-md border border-white/10 bg-slate-950 px-2 py-0.5 text-xs font-mono text-slate-200"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 text-center py-6 text-xs text-slate-500">
                Rigging vector coordinates...
              </div>
            )}
          </div>

          {/* Microstock Backdrop Picker */}
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 backdrop-blur-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-purple-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Microstock Backdrop</span>
              </div>
              <span className="text-[11px] text-slate-400">Buyer Delivery</span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              {BACKDROPS.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => setBackdrop(bg.id)}
                  className={`flex flex-col items-start gap-1 rounded-xl p-2.5 text-left transition border ${
                    backdrop === bg.id
                      ? 'border-purple-500/50 bg-purple-500/10 shadow-md ring-1 ring-purple-500/30'
                      : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <div
                      className={`h-4 w-4 rounded-full border ${bg.border}`}
                      style={{
                        backgroundColor: bg.color,
                        backgroundImage: bg.isAlpha
                          ? 'repeating-linear-gradient(45deg, #475569 25%, transparent 25%, transparent 75%, #475569 75%, #475569), repeating-linear-gradient(45deg, #475569 25%, #1e293b 25%, #1e293b 75%, #475569 75%, #475569)'
                          : undefined,
                        backgroundSize: '8px 8px',
                      }}
                    />
                    {bg.tag && (
                      <span className="rounded bg-emerald-500/20 px-1 py-0.2 text-[9px] font-bold text-emerald-400">
                        {bg.tag}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-medium text-slate-200 mt-1">{bg.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── CENTER COLUMN: 16:9 Live Stage Preview & Motion Presets (5 Cols) ── */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* 16:9 Live Stage Preview Container */}
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 backdrop-blur-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-sky-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Live Stage Preview</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlayingPreview(!isPlayingPreview)}
                  className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/[0.08]"
                >
                  {isPlayingPreview ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  <span>{isPlayingPreview ? 'Pause' : 'Play'}</span>
                </button>
                <span className="text-[11px] font-mono text-sky-400">{duration}s Loop</span>
              </div>
            </div>

            {/* Stage Canvas */}
            <div className="mt-3 relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 shadow-2xl flex items-center justify-center">
              {/* Completed Video Player or Live Vector Canvas */}
              {completedOutput ? (
                <video
                  src={studioApi.getRenderedVideoUrl(completedOutput, false)}
                  autoPlay
                  loop
                  controls
                  className="h-full w-full object-contain"
                />
              ) : (
                <div
                  className="h-full w-full flex items-center justify-center transition-colors duration-300"
                  style={{
                    backgroundColor:
                      backdrop === 'white'
                        ? '#ffffff'
                        : backdrop === 'dark'
                        ? '#0f172a'
                        : backdrop === 'chroma_green'
                        ? '#00b140'
                        : '#1e293b',
                    backgroundImage:
                      backdrop === 'alpha'
                        ? 'repeating-conic-gradient(#334155 0% 25%, #1e293b 0% 50%) 50% / 20px 20px'
                        : undefined,
                  }}
                >
                  <div
                    className={`h-40 w-40 flex items-center justify-center drop-shadow-xl ${getPreviewAnimationClass()}`}
                    style={{
                      transform: isPlayingPreview ? 'scale(1.05)' : 'scale(1)',
                    }}
                    dangerouslySetInnerHTML={{
                      __html: (activeIcon?.svgContent || '').replace(/#2563eb|#3b82f6/gi, primaryColor),
                    }}
                  />
                </div>
              )}

              {/* Resolution Watermark */}
              <div className="absolute top-2 right-2 rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-mono text-slate-300 backdrop-blur-sm">
                {resolution.label.split(' ')[0]}
              </div>
            </div>

            {/* Preview Controls Bar */}
            <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <span>Speed:</span>
                {[0.5, 1.0, 1.5].map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setPreviewSpeed(spd)}
                    className={`px-2 py-0.5 rounded text-[11px] ${
                      previewSpeed === spd ? 'bg-sky-500/20 text-sky-400 font-bold' : 'hover:text-slate-200'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <span>Duration:</span>
                {[3, 5, 8].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setDuration(sec)}
                    className={`px-2 py-0.5 rounded text-[11px] ${
                      duration === sec ? 'bg-indigo-500/20 text-indigo-400 font-bold' : 'hover:text-slate-200'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Motion Presets Grid */}
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 backdrop-blur-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-sky-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Motion Presets (Seamless 5s Loop)
                </span>
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-2">
              {PRESETS.map((p) => (
                <div
                  key={p.id}
                  onClick={() => setPreset(p.id)}
                  className={`flex items-start gap-3 rounded-xl p-3 cursor-pointer border transition ${
                    preset === p.id
                      ? 'border-sky-500/50 bg-sky-500/10 shadow-lg ring-1 ring-sky-500/30'
                      : 'border-white/5 bg-white/[0.02] hover:bg-white/[0.05]'
                  }`}
                >
                  <span className="text-xl mt-0.5">{p.icon}</span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{p.name}</span>
                      <span className="rounded bg-sky-500/20 px-1.5 py-0.2 text-[9px] font-bold text-sky-300">
                        {p.badge}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">{p.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Resolution Selector */}
            <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between">
              <span className="text-xs text-slate-300 font-medium">Export Resolution:</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setResolution({ width: 1920, height: 1080, label: '1080p Full HD (16:9)' })}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    resolution.width === 1920
                      ? 'bg-sky-500 text-white'
                      : 'border border-white/10 bg-white/[0.03] text-slate-300'
                  }`}
                >
                  1080p
                </button>
                <button
                  type="button"
                  onClick={() => setResolution({ width: 3840, height: 2160, label: '4K Ultra HD (16:9)' })}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    resolution.width === 3840
                      ? 'bg-sky-500 text-white'
                      : 'border border-white/10 bg-white/[0.03] text-slate-300'
                  }`}
                >
                  4K UHD
                </button>
              </div>
            </div>

            {/* Master Export Stock Video Button */}
            <div className="mt-4">
              <button
                type="button"
                disabled={isRendering || isGeneratingScript}
                onClick={handleExportStockVideo}
                className="w-full flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-sky-500 via-indigo-500 to-purple-600 py-3 text-sm font-bold text-white shadow-xl shadow-sky-500/25 hover:scale-[1.01] active:scale-[0.99] transition disabled:opacity-50"
              >
                {isRendering ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>Rendering Multi-Core Stock Video ({renderProgress.percent.toFixed(0)}%)...</span>
                  </>
                ) : isGeneratingScript ? (
                  <>
                    <Sparkles className="h-4 w-4 animate-spin" />
                    <span>Compiling PyCairo Vector Script...</span>
                  </>
                ) : (
                  <>
                    <Video className="h-4.5 w-4.5" />
                    <span>Export Stock Video (MP4)</span>
                  </>
                )}
              </button>
            </div>

            {/* Render Progress Bar */}
            {isRendering && (
              <div className="mt-3 flex flex-col gap-1.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-sky-500 to-indigo-500 transition-all duration-300"
                    style={{ width: `${renderProgress.percent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                  <span>
                    Frame {renderProgress.frame} / {renderProgress.total}
                  </span>
                  <span>ETA: {renderProgress.eta.toFixed(1)}s</span>
                </div>
              </div>
            )}

            {/* Render Error Banner */}
            {renderError && (
              <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                <span className="flex-1 font-mono text-[11px]">{renderError}</span>
              </div>
            )}
          </div>
        </div>

        {/* ── RIGHT COLUMN: Shutterstock SEO Title, 48 Keywords & Contributor Checklist (3 Cols) ── */}
        <div className="flex flex-col gap-5 lg:col-span-3">
          {/* Shutterstock SEO Commercial Title */}
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 backdrop-blur-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-amber-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Shutterstock SEO Title</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyText(aiDirectorData?.shutterstock_title || '')}
                className="flex items-center gap-1 rounded bg-white/[0.04] px-2 py-0.5 text-[10px] text-slate-300 hover:bg-white/[0.08]"
              >
                {copiedTitle ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                <span>{copiedTitle ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="mt-3">
              {isDirectingAi ? (
                <div className="py-4 text-center text-xs text-sky-400 flex items-center justify-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 animate-spin" />
                  <span>Gemini AI Director analyzing icon...</span>
                </div>
              ) : (
                <div className="rounded-xl border border-white/5 bg-slate-950 p-3 text-xs text-slate-200 leading-relaxed font-medium">
                  {aiDirectorData?.shutterstock_title ||
                    'Animated Vector Icon Motion Loop 4K Chroma Key Stock Footage'}
                </div>
              )}
              <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500">
                <span>Max 150 characters</span>
                <span>{(aiDirectorData?.shutterstock_title || '').length} / 150</span>
              </div>
            </div>
          </div>

          {/* 48 Commercial Keywords */}
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 backdrop-blur-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  48 Stock Keywords
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyText((aiDirectorData?.keywords || []).join(', '), true)}
                className="flex items-center gap-1 rounded bg-white/[0.04] px-2 py-0.5 text-[10px] text-slate-300 hover:bg-white/[0.08]"
              >
                {copiedKeywords ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                <span>{copiedKeywords ? 'Copied' : 'Copy CSV'}</span>
              </button>
            </div>

            <div className="mt-3 max-h-56 overflow-y-auto pr-1 flex flex-wrap gap-1.5">
              {(aiDirectorData?.keywords && aiDirectorData.keywords.length > 0
                ? aiDirectorData.keywords
                : [
                    'vector', 'animation', 'motion loop', 'icon', 'stock footage', 'ui', 'modern',
                    'chroma key', 'green screen', '4k', 'renderpy', 'pycairo', 'commercial', 'graphic',
                    'symbol', 'badge', 'stagger', 'isolated', 'clean', 'seamless', 'digital', 'concept'
                  ]
              ).map((kw, i) => (
                <span
                  key={i}
                  className="rounded-md border border-white/5 bg-white/[0.03] px-2 py-0.5 text-[11px] text-slate-300 hover:border-sky-500/30 transition cursor-default"
                >
                  {kw}
                </span>
              ))}
            </div>
          </div>

          {/* Microstock Contributor Pipeline Checklist */}
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 backdrop-blur-xl">
            <div className="flex items-center gap-2 pb-3 border-b border-white/10">
              <CheckCircle2 className="h-4 w-4 text-teal-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Microstock Quality Spec
              </span>
            </div>

            <div className="mt-3 flex flex-col gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-300">
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>Seamless Math Loop (t=0 matches t=1)</span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>Multi-Core PyCairo Vector Rendering</span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>H.264 MP4 High-Bitrate Delivery</span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span>Chroma Green #00b140 Keyer Ready</span>
              </div>
            </div>
          </div>

          {/* Render Result Actions */}
          {completedOutput && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 backdrop-blur-xl">
              <span className="text-xs font-bold text-emerald-300 block mb-2">Stock Video Rendered!</span>
              <div className="flex flex-col gap-2">
                <a
                  href={studioApi.getRenderedVideoUrl(completedOutput, true)}
                  download={completedOutput.split(/[/\\]/).pop() || 'icon_stock_video.mp4'}
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 hover:scale-[1.02] transition"
                >
                  <Download className="h-4 w-4" />
                  <span>Download MP4</span>
                </a>
                <button
                  type="button"
                  onClick={() => studioApi.open_output_folder(completedOutput)}
                  className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08]"
                >
                  <FolderOpen className="h-4 w-4 text-sky-400" />
                  <span>Show in Folder</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
