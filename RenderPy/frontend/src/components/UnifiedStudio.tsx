import React, { useState, useEffect, useRef } from 'react';
import {
  Wand2,
  FileCode2,
  Sparkles,
  Sliders,
  Clock,
  Monitor,
  Smartphone,
  Square,
  Maximize2,
  Zap,
  Film,
  Download,
  FolderOpen,
  XCircle,
  Loader2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
  RotateCcw,
  Cpu,
  ChevronDown,
  Layers,
} from 'lucide-react';
import { ScriptMetadata, SystemInfo } from '../types/pywebview';
import { studioApi, SampleScript } from '../services/api';
import { IconAnimatorStudio } from './IconAnimatorStudio';

interface UnifiedStudioProps {
  systemInfo: SystemInfo | null;
  isReady: boolean;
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
  { id: 'fhd', name: '1080p Full HD', sub: '1920×1080 (16:9)', w: 1920, h: 1080, icon: Monitor },
  { id: '4k', name: '4K Ultra HD', sub: '3840×2160 (16:9)', w: 3840, h: 2160, icon: Maximize2 },
  { id: 'shorts', name: 'Reels / Shorts', sub: '1080×1920 (9:16)', w: 1080, h: 1920, icon: Smartphone },
  { id: 'square', name: 'Square Post', sub: '1080×1080 (1:1)', w: 1080, h: 1080, icon: Square },
];

const INSPIRATION_PROMPTS = [
  {
    title: 'Neon Cyber Galaxy',
    prompt: 'Spinning neon cyber galaxy with glowing spiral arms, pulsating star core, and drifting cosmic dust particles.',
    duration: 5,
  },
  {
    title: 'Synthwave Sunset',
    prompt: 'Retro 80s synthwave sunset with glowing neon grid floor moving forward, purple mountains, and giant striped sun.',
    duration: 6,
  },
  {
    title: 'Sacred Mandala',
    prompt: 'Intricate golden and cyan sacred geometry mandala rotating with breathing concentric rings and flower of life patterns.',
    duration: 6,
  },
  {
    title: 'Deep Ocean Waves',
    prompt: 'Bioluminescent deep sea abstract flowing ribbon waves with vibrant turquoise and violet gradients shifting smoothly.',
    duration: 4,
  },
  {
    title: 'Quantum Core',
    prompt: 'Quantum atomic orbital rings spinning in 3D perspective around a pulsating plasma nucleus with particle trails.',
    duration: 5,
  },
];

interface AIModelOption {
  id: string;
  name: string;
  tag: string;
  desc: string;
}

const DEFAULT_AI_MODELS: AIModelOption[] = [
  { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash', tag: 'Next-Gen Flash', desc: 'High-throughput rapid generation' },
  { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen', tag: 'Flagship AI', desc: 'Advanced reasoning & intelligence' },
  { id: 'gemini-3.5-flash', name: 'Gemini 3.5 Flash', tag: 'Active & Fast', desc: 'High quality & reliable speed' },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', tag: 'Deep Logic', desc: 'Complex geometry & deep reasoning' },
  { id: 'gemini-flash-lite-latest', name: 'Gemini 2.5 Flash Lite', tag: 'Fastest (~9s)', desc: 'Ultra-fast generation (Recommended)' },
  { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash Lite', tag: 'Creative Lite', desc: 'Smooth vector math curves' },
];

interface SvgMotionPreset {
  id: string;
  name: string;
  tag: string;
  description: string;
  icon: string;
}

const SVG_MOTION_PRESETS: SvgMotionPreset[] = [
  {
    id: 'outline_draw',
    name: 'Stroke Draw & Reveal',
    tag: 'Classic Calligraphy',
    description: 'Laser tracing progressive stroke revelation followed by smooth fill fade-in and ambient floating.',
    icon: '🖋️',
  },
  {
    id: 'cyber_neon',
    name: 'Cyber Neon Pulse',
    tag: 'Cyberpunk Glow',
    description: 'Multi-pass additive neon bloom with high-frequency pulse modulation and subtle futuristic tech grid.',
    icon: '⚡',
  },
  {
    id: 'float_3d',
    name: '3D Floating & Tilt',
    tag: 'Cinematic Perspective',
    description: 'Affine perspective 3D pitch/yaw tilt, smooth harmonic levitation, and dynamic ground drop shadow.',
    icon: '🌌',
  },
  {
    id: 'elastic_bounce',
    name: 'Elastic Pop & Bounce',
    tag: 'High Energy Entrance',
    description: 'Spring overshoot entrance with landing shockwave ring and rhythmic liquid heartbeat bounce.',
    icon: '💥',
  },
];

const SAMPLE_SVGS = [
  {
    name: 'RenderPy Rocket',
    svg: `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <path d="M50 15 C40 30 35 55 35 70 L65 70 C65 55 60 30 50 15 Z" fill="#38bdf8" stroke="#0284c7" stroke-width="2"/>
  <circle cx="50" cy="40" r="8" fill="#ffffff" stroke="#0284c7" stroke-width="2"/>
  <path d="M35 55 L20 70 L35 70 Z" fill="#f43f5e"/>
  <path d="M65 55 L80 70 L65 70 Z" fill="#f43f5e"/>
  <path d="M42 70 L50 88 L58 70 Z" fill="#fbbf24"/>
</svg>`,
  },
  {
    name: 'Cyber Shield',
    svg: `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <path d="M50 10 L80 25 L80 55 C80 75 50 90 50 90 C50 90 20 75 20 55 L20 25 Z" fill="#6366f1" stroke="#a855f7" stroke-width="3"/>
  <path d="M50 25 L70 35 L70 55 C70 68 50 78 50 78 C50 78 30 68 30 55 L30 35 Z" fill="#312e81" stroke="#38bdf8" stroke-width="2"/>
  <circle cx="50" cy="50" r="10" fill="#38bdf8"/>
</svg>`,
  },
  {
    name: 'Golden Crown',
    svg: `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <polygon points="20,75 80,75 85,35 65,55 50,25 35,55 15,35" fill="#f59e0b" stroke="#d97706" stroke-width="3"/>
  <circle cx="50" cy="22" r="5" fill="#fef08a"/>
  <circle cx="15" cy="32" r="4" fill="#fef08a"/>
  <circle cx="85" cy="32" r="4" fill="#fef08a"/>
  <rect x="25" y="75" width="50" height="8" rx="3" fill="#d97706"/>
</svg>`,
  },
  {
    name: 'SaaS Cloud Drive',
    svg: `<svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
  <path d="M150 250 C120 180 200 120 300 140 C350 80 480 70 540 130 C630 110 700 180 670 260 C710 320 650 390 560 380 C480 410 320 400 240 370 C160 380 110 320 150 250 Z" fill="#dbeafe"/>
  <circle cx="340" cy="110" r="12" fill="#bfdbfe"/>
  <circle cx="380" cy="90" r="6" fill="#bfdbfe"/>
  <circle cx="620" cy="170" r="8" fill="#bfdbfe"/>
  <circle cx="650" cy="200" r="14" fill="#bfdbfe"/>
  <rect x="110" y="65" width="90" height="90" rx="18" fill="#ffffff"/>
  <path d="M135 85 L165 85 L175 95 L175 135 L135 135 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
  <path d="M165 85 L165 95 L175 95 Z" fill="#3b82f6"/>
  <rect x="635" y="210" width="90" height="90" rx="18" fill="#ffffff"/>
  <path d="M660 265 C650 265 645 255 650 248 C650 240 660 235 668 238 C672 230 685 230 690 236 C696 235 702 240 702 248 C708 250 710 260 705 265 Z" fill="#3b82f6"/>
  <path d="M677 245 L677 260 M673 249 L677 245 L681 249" stroke="#ffffff" stroke-width="2.5" fill="none"/>
  <rect x="230" y="105" width="360" height="270" rx="14" fill="#ffffff"/>
  <path d="M230 105 L590 105 L590 135 L230 135 Z" fill="#bfdbfe"/>
  <circle cx="248" cy="120" r="4.5" fill="#3b82f6"/>
  <circle cx="262" cy="120" r="4.5" fill="#60a5fa"/>
  <circle cx="276" cy="120" r="4.5" fill="#93c5fd"/>
  <rect x="295" y="155" width="190" height="28" rx="6" fill="#eff6ff"/>
  <rect x="490" y="155" width="36" height="28" rx="6" fill="#3b82f6"/>
  <circle cx="508" cy="167" r="5" stroke="#ffffff" stroke-width="1.5" fill="none"/>
  <line x1="512" y1="171" x2="517" y2="176" stroke="#ffffff" stroke-width="1.5"/>
  <rect x="255" y="200" width="95" height="75" rx="8" fill="#f1f5f9"/>
  <path d="M280 220 L295 220 L300 225 L325 225 L325 255 L280 255 Z" fill="#fbbf24"/>
  <rect x="283" y="260" width="38" height="4" rx="2" fill="#cbd5e1"/>
  <rect x="365" y="200" width="95" height="75" rx="8" fill="#f1f5f9"/>
  <path d="M390 220 L405 220 L410 225 L435 225 L435 255 L390 255 Z" fill="#fbbf24"/>
  <rect x="393" y="260" width="38" height="4" rx="2" fill="#cbd5e1"/>
  <rect x="475" y="200" width="95" height="75" rx="8" fill="#f1f5f9"/>
  <path d="M500 220 L515 220 L520 225 L545 225 L545 255 L500 255 Z" fill="#fbbf24"/>
  <rect x="503" y="260" width="38" height="4" rx="2" fill="#cbd5e1"/>
  <rect x="255" y="285" width="95" height="75" rx="8" fill="#f1f5f9"/>
  <rect x="275" y="297" width="55" height="45" rx="4" fill="#3b82f6"/>
  <polygon points="275,335 295,315 310,330 320,320 330,335 330,342 275,342" fill="#60a5fa"/>
  <circle cx="318" cy="308" r="4" fill="#93c5fd"/>
  <rect x="283" y="348" width="38" height="4" rx="2" fill="#cbd5e1"/>
  <rect x="365" y="285" width="95" height="75" rx="8" fill="#f1f5f9"/>
  <rect x="385" y="297" width="55" height="45" rx="4" fill="#3b82f6"/>
  <polygon points="385,335 405,315 420,330 430,320 440,335 440,342 385,342" fill="#60a5fa"/>
  <circle cx="428" cy="308" r="4" fill="#93c5fd"/>
  <rect x="393" y="348" width="38" height="4" rx="2" fill="#cbd5e1"/>
  <rect x="475" y="285" width="95" height="75" rx="8" fill="#f1f5f9"/>
  <rect x="495" y="297" width="55" height="45" rx="4" fill="#3b82f6"/>
  <polygon points="495,335 515,315 530,330 540,320 550,335 550,342 495,342" fill="#60a5fa"/>
  <circle cx="538" cy="308" r="4" fill="#93c5fd"/>
  <rect x="503" y="348" width="38" height="4" rx="2" fill="#cbd5e1"/>
</svg>`,
  },
];

export default function UnifiedStudio({ systemInfo, isReady }: UnifiedStudioProps) {
  // Mode: AI Prompt vs SVG Vector vs Icon Animator vs Custom Script
  const [creationMode, setCreationMode] = useState<'ai' | 'svg' | 'icon_animator' | 'script'>('ai');

  // SVG Vector Motion State
  const [svgContent, setSvgContent] = useState<string>('');
  const [svgFileName, setSvgFileName] = useState<string>('');
  const [svgPreset, setSvgPreset] = useState<string>('outline_draw');
  const [svgCustomPrompt, setSvgCustomPrompt] = useState<string>('');
  const [svgMetadata, setSvgMetadata] = useState<{
    elements_count?: number;
    viewBox?: number[];
    palette?: string[];
    total_path_length?: number;
  } | null>(null);
  const [isParsingSvg, setIsParsingSvg] = useState<boolean>(false);
  const svgFileInputRef = useRef<HTMLInputElement | null>(null);

  const handleLoadSampleSvg = async (svgStr: string, name: string) => {
    setSvgContent(svgStr);
    setSvgFileName(name);
    setIsParsingSvg(true);
    try {
      const res = await studioApi.parse_svg(svgStr);
      if (res.success) {
        setSvgMetadata({
          elements_count: res.elements_count,
          viewBox: res.viewBox,
          palette: res.palette,
          total_path_length: res.total_path_length,
        });
      }
    } catch (e) {
      console.error('Failed to parse sample SVG:', e);
    } finally {
      setIsParsingSvg(false);
    }
  };

  const handleSvgFileUpload = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.svg')) {
      setRenderError('Please select a valid SVG file (.svg)');
      return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => {
      const content = e.target?.result as string;
      if (content) {
        setSvgContent(content);
        setSvgFileName(file.name);
        setIsParsingSvg(true);
        try {
          const res = await studioApi.parse_svg(content);
          if (res.success) {
            setSvgMetadata({
              elements_count: res.elements_count,
              viewBox: res.viewBox,
              palette: res.palette,
              total_path_length: res.total_path_length,
            });
          } else {
            setRenderError(res.error || 'Failed to parse SVG geometry.');
          }
        } catch (err: any) {
          setRenderError(err?.message || 'Error parsing SVG.');
        } finally {
          setIsParsingSvg(false);
        }
      }
    };
    reader.readAsText(file);
  };

  // AI Prompt State
  const [prompt, setPrompt] = useState(
    'Multi-layered soft white circular snowflakes and delicate six-pointed geometric crystals drifting diagonally at varying parallax speeds on a winter twilight gradient'
  );
  const [selectedModel, setSelectedModel] = useState<string>('gemini-3.8-flash');
  const [availableModels, setAvailableModels] = useState<AIModelOption[]>(DEFAULT_AI_MODELS);
  const [lastUsedModel, setLastUsedModel] = useState<string>('');
  const [aiStatus, setAiStatus] = useState<{ ready: boolean; masked_key?: string } | null>(null);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [aiStepText, setAiStepText] = useState('');

  // Custom Script Upload State
  const [scriptMeta, setScriptMeta] = useState<ScriptMetadata | null>(null);
  const [isLoadingScript, setIsLoadingScript] = useState(false);
  const [samples, setSamples] = useState<SampleScript[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Unified Output Configuration State
  const [duration, setDuration] = useState<number>(5.0);
  const [width, setWidth] = useState<number>(1920);
  const [height, setHeight] = useState<number>(1080);
  const [selectedRatio, setSelectedRatio] = useState<string>('fhd');
  const [customDims, setCustomDims] = useState<boolean>(false);
  const [fps, setFps] = useState<number>(30.0);
  const [format, setFormat] = useState<string>('mp4');
  const [preset, setPreset] = useState<string>('ultrafast');

  // Render & Output State
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [renderProgress, setRenderProgress] = useState<{
    percent: number;
    frame: number;
    total_frames: number;
    fps: number;
    eta_seconds: number;
  } | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [completedOutput, setCompletedOutput] = useState<string | null>(null);
  const pollIntervalRef = useRef<any>(null);

  useEffect(() => {
    studioApi.get_ai_status().then((status) => {
      setAiStatus(status);
      if (status.available_models && status.available_models.length > 0) {
        setAvailableModels(status.available_models);
      }
    }).catch(() => {});
    studioApi.get_sample_scripts().then(setSamples).catch(() => {});
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []);

  const totalFrames = Math.max(1, Math.round(duration * fps));

  // Handle Preset Aspect Ratio Click
  const handleSelectRatio = (presetItem: AspectRatioCard) => {
    setSelectedRatio(presetItem.id);
    setWidth(presetItem.w);
    setHeight(presetItem.h);
    setCustomDims(false);
  };

  // Handle Script File Upload
  const handleFileUpload = async (file: File) => {
    try {
      setIsLoadingScript(true);
      const text = await file.text();
      const meta = await studioApi.upload_script(file.name, text);
      setScriptMeta(meta);
      if (meta.success) {
        if (meta.duration) setDuration(meta.duration);
        if (meta.width) setWidth(meta.width);
        if (meta.height) setHeight(meta.height);
        if (meta.fps) setFps(meta.fps);
      }
    } catch (err: any) {
      setScriptMeta({ success: false, error: err?.message || 'Failed to upload script' });
    } finally {
      setIsLoadingScript(false);
    }
  };

  // Start Rendering Pipeline
  const executeRender = async (scriptPath: string) => {
    setRenderError(null);
    setCompletedOutput(null);
    setIsRendering(true);
    setRenderProgress({
      percent: 0,
      frame: 0,
      total_frames: totalFrames,
      fps: 0,
      eta_seconds: 0,
    });

    try {
      const res = await studioApi.start_render({
        script_path: scriptPath,
        duration: duration,
        width: width,
        height: height,
        fps: fps,
        format: format,
        preset: preset,
        force: true,
      });

      if (!res.success) {
        setRenderError(res.error || 'Failed to start render');
        setIsRendering(false);
        return;
      }

      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = setInterval(async () => {
        try {
          const status = await studioApi.get_render_status();
          if (status.progress) {
            setRenderProgress({
              percent: status.progress.percent ?? 0,
              frame: status.progress.frame ?? 0,
              total_frames: status.progress.total_frames ?? totalFrames,
              fps: status.progress.fps ?? 0,
              eta_seconds: status.progress.eta_seconds ?? 0,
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
          console.error('Polling error:', err);
        }
      }, 350);
    } catch (err: any) {
      setRenderError(err?.message || 'Failed to render animation');
      setIsRendering(false);
    }
  };

  // Main Unified Action: Generate Video
  const handleGenerateVideo = async () => {
    setRenderError(null);
    setCompletedOutput(null);

    // Flow 1: AI Prompt Mode
    if (creationMode === 'ai') {
      if (!prompt.trim()) {
        setRenderError('Please describe the animation you want to create.');
        return;
      }

      const activeModelObj = availableModels.find((m) => m.id === selectedModel);
      const modelDisplayName = activeModelObj ? activeModelObj.name : 'Gemini AI';

      setIsGeneratingScript(true);
      setAiStepText(`${modelDisplayName} is analyzing your prompt...`);

      try {
        setTimeout(() => {
          setAiStepText(`${modelDisplayName} is synthesizing PyCairo vector math...`);
        }, 1200);

        const aiRes = await studioApi.generate_ai_script({
          prompt: prompt.trim(),
          duration,
          width,
          height,
          fps,
          model: selectedModel,
        });

        if (!aiRes.success || !aiRes.script_path) {
          throw new Error(aiRes.error || 'AI script generation failed.');
        }

        setLastUsedModel(aiRes.model_used || selectedModel);
        setAiStepText('Script verified! Starting multi-core turbo render...');
        setIsGeneratingScript(false);

        // Immediately start multi-core render
        await executeRender(aiRes.script_path);
      } catch (err: any) {
        setIsGeneratingScript(false);
        setRenderError(err?.message || 'AI generation failed.');
      }
    } else if (creationMode === 'svg') {
      // Flow 2: SVG Vector Motion Mode
      if (!svgContent.trim()) {
        setRenderError('Please upload an SVG vector file or select an example SVG.');
        return;
      }

      setIsGeneratingScript(true);
      setAiStepText(`Compiling vector geometry and ${svgPreset.replace('_', ' ')} motion curves...`);

      try {
        const svgRes = await studioApi.generate_svg_animation({
          svg_content: svgContent.trim(),
          preset: svgPreset,
          prompt: svgCustomPrompt.trim(),
          duration,
          width,
          height,
          fps,
          model: selectedModel,
        });

        if (!svgRes.success || !svgRes.script_path) {
          throw new Error(svgRes.error || 'SVG animation script generation failed.');
        }

        if (svgRes.metadata) {
          setScriptMeta(svgRes.metadata);
        }

        setAiStepText('Vector motion script verified! Starting multi-core turbo render...');
        setIsGeneratingScript(false);

        // Immediately start multi-core render
        await executeRender(svgRes.script_path);
      } catch (err: any) {
        setIsGeneratingScript(false);
        setRenderError(err?.message || 'SVG animation generation failed.');
      }
    } else {
      // Flow 3: Custom Script Mode
      if (!scriptMeta?.script_path) {
        setRenderError('Please upload or select a Python script first.');
        return;
      }
      await executeRender(scriptMeta.script_path);
    }
  };

  const handleCancelRender = async () => {
    try {
      await studioApi.cancel_render();
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      setIsRendering(false);
      setRenderError('Render cancelled by user.');
    } catch (err) {
      console.error(err);
    }
  };

  const handleResetLock = async () => {
    try {
      await studioApi.reset_render();
      setRenderError(null);
      handleGenerateVideo();
    } catch (err) {
      console.error(err);
    }
  };

  const outputFilename = completedOutput ? completedOutput.split(/[/\\]/).pop() || 'video.mp4' : '';

  return (
    <div className="space-y-6">
      {/* ── All-In-One Unified Studio Console ── */}
      <div
        className={`glass-panel rounded-3xl ${
          creationMode === 'icon_animator' ? 'p-4 sm:p-5 space-y-4' : 'p-6 sm:p-8 space-y-6'
        } shadow-2xl relative overflow-hidden border border-white/10 hover:border-white/15 transition-all`}
      >
        {/* Background glow highlights */}
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gradient-to-br from-indigo-500/15 via-sky-500/10 to-transparent blur-3xl" />
        <div className="pointer-events-none absolute -left-24 -bottom-24 h-72 w-72 rounded-full bg-gradient-to-tr from-sky-500/15 to-transparent blur-3xl" />

        {/* Console Header & Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-500 text-slate-950 shadow-lg shadow-sky-500/20 ring-1 ring-white/20">
              {creationMode === 'ai' ? (
                <Wand2 className="h-5 w-5" />
              ) : creationMode === 'svg' ? (
                <Layers className="h-5 w-5" />
              ) : creationMode === 'icon_animator' ? (
                <Sparkles className="h-5 w-5" />
              ) : (
                <Sliders className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white tracking-tight">
                  {creationMode === 'ai'
                    ? 'AI Text-to-Video Studio'
                    : creationMode === 'svg'
                    ? 'SVG Vector Motion Studio'
                    : creationMode === 'icon_animator'
                    ? 'Microstock Icon Animator Factory'
                    : 'Custom Script Studio'}
                </h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300 border border-sky-500/30">
                  <Sparkles className="h-3 w-3" /> No-Code Output
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {creationMode === 'ai'
                  ? 'Describe your vision, set output specs, and generate video directly'
                  : creationMode === 'svg'
                  ? 'Upload SVG logos or icons, select motion presets, and render vector videos'
                  : creationMode === 'icon_animator'
                  ? 'Auto-rig SVG icons, direct motion with AI, and export commercial stock video loops'
                  : 'Load any PyCairo script, customize output specs, and render to video'}
              </p>
            </div>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="flex items-center gap-1 rounded-xl bg-slate-900/80 p-1 border border-white/[0.08] backdrop-blur-md shadow-inner">
            <button
              type="button"
              onClick={() => setCreationMode('ai')}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                creationMode === 'ai'
                  ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-slate-950 font-bold shadow-md shadow-sky-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>AI Prompt-to-Video</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCreationMode('svg');
                if (!svgContent && SAMPLE_SVGS[0]) {
                  handleLoadSampleSvg(SAMPLE_SVGS[0].svg, SAMPLE_SVGS[0].name);
                }
              }}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                creationMode === 'svg'
                  ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-slate-950 font-bold shadow-md shadow-sky-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>SVG Vector Motion</span>
            </button>
            <button
              type="button"
              onClick={() => setCreationMode('icon_animator')}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                creationMode === 'icon_animator'
                  ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-slate-950 font-bold shadow-md shadow-sky-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Icon Animator</span>
              <span className="rounded bg-sky-400/20 px-1.5 py-0.2 text-[9px] font-bold text-sky-200">
                Factory
              </span>
            </button>
            <button
              type="button"
              onClick={() => setCreationMode('script')}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                creationMode === 'script'
                  ? 'bg-white/10 text-white font-bold shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileCode2 className="h-3.5 w-3.5" />
              <span>Upload Script</span>
            </button>
          </div>
        </div>

        {creationMode === 'icon_animator' ? (
          <div className="pt-2 animate-fadeIn">
            <IconAnimatorStudio systemInfo={systemInfo} />
          </div>
        ) : (
          <>
            {/* ── 1. Input Section (AI Prompt OR Script Dropzone) ── */}
            {creationMode === 'ai' ? (
          <div className="space-y-3.5 animate-fadeIn">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                <span>Describe Your Animation</span>
              </label>
              {aiStatus?.masked_key && (
                <span className="text-[11px] font-mono text-emerald-400 flex items-center gap-1.5 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Gemini Active ({aiStatus.masked_key})
                </span>
              )}
            </div>

            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Glowing cybernetic mandala with pulsing neon rings, or A futuristic sports car racing through neon Tokyo highway at night..."
              disabled={isGeneratingScript || isRendering}
              className="w-full rounded-2xl border border-white/10 bg-slate-900/70 p-4 text-sm text-slate-100 placeholder-slate-500 transition focus:border-sky-400 focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/20 resize-none shadow-inner"
            />

            {/* Quick Ideas Chips */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="text-[11px] text-slate-400 font-medium">💡 Quick Ideas:</span>
              {INSPIRATION_PROMPTS.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setPrompt(item.prompt);
                    setDuration(item.duration);
                  }}
                  disabled={isGeneratingScript || isRendering}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-xs text-slate-300 transition hover:bg-sky-500/15 hover:border-sky-500/40 hover:text-white disabled:opacity-50"
                >
                  <Sparkles className="h-3 w-3 text-sky-400" />
                  <span>{item.title}</span>
                </button>
              ))}
            </div>

            {/* AI Intelligence Model Dropdown Selector */}
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="ai-model-select" className="font-semibold text-slate-300 flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-sky-400" />
                  <span>AI Intelligence Model:</span>
                </label>
                {availableModels.find((m) => m.id === selectedModel) && (
                  <span className="text-[11px] font-mono text-sky-300 bg-sky-500/10 px-2.5 py-0.5 rounded-full border border-sky-500/20">
                    {availableModels.find((m) => m.id === selectedModel)?.tag}
                  </span>
                )}
              </div>

              <div className="relative">
                <select
                  id="ai-model-select"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  disabled={isGeneratingScript || isRendering}
                  className="w-full appearance-none rounded-xl border border-white/10 bg-slate-900/95 py-3 pl-4 pr-10 text-xs font-bold text-white transition focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 cursor-pointer shadow-inner"
                >
                  {availableModels.map((m) => (
                    <option key={m.id} value={m.id} className="bg-slate-900 text-white py-1.5">
                      {m.name} — [{m.tag}] {m.desc}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3.5 text-sky-400">
                  <ChevronDown className="h-4 w-4" />
                </div>
              </div>

              {availableModels.find((m) => m.id === selectedModel) && (
                <p className="text-[11px] text-slate-400 font-mono">
                  ⚡ <span className="text-slate-300 font-medium">{availableModels.find((m) => m.id === selectedModel)?.name}:</span>{' '}
                  {availableModels.find((m) => m.id === selectedModel)?.desc}
                </p>
              )}
            </div>
          </div>
        ) : creationMode === 'svg' ? (
          <div className="space-y-4 animate-fadeIn">
            <input
              ref={svgFileInputRef}
              type="file"
              accept=".svg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleSvgFileUpload(f);
                e.target.value = '';
              }}
            />

            {/* SVG Upload or Preview Card */}
            {svgContent ? (
              <div className="rounded-2xl border border-sky-500/30 bg-slate-900/80 p-5 space-y-4 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-500 text-slate-950 flex items-center justify-center font-bold text-lg shadow-md shadow-sky-500/20">
                      🎨
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-white">{svgFileName || 'Custom Vector Graphic'}</h4>
                        <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[10px] font-mono text-emerald-400 font-semibold">
                          Valid Vector
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 font-mono mt-0.5">
                        {svgMetadata?.elements_count ?? 0} shapes • ViewBox: [{svgMetadata?.viewBox?.join(', ')}] • Length: {svgMetadata?.total_path_length ?? 0}px
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => svgFileInputRef.current?.click()}
                      className="rounded-xl border border-white/10 bg-white/[0.05] hover:bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition"
                    >
                      Upload New SVG
                    </button>
                  </div>
                </div>

                {/* Live Vector Graphic & Palette Preview */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center bg-slate-950/60 rounded-xl p-4 border border-white/[0.06]">
                  {/* Visual SVG Renderer */}
                  <div className="h-36 flex items-center justify-center p-2 rounded-lg bg-black/40 border border-white/5 relative overflow-hidden group">
                    <div
                      className="w-full h-full flex items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full [&>svg]:w-auto [&>svg]:h-auto drop-shadow-[0_0_12px_rgba(56,189,248,0.3)] transition-transform duration-300 group-hover:scale-105"
                      dangerouslySetInnerHTML={{ __html: svgContent }}
                    />
                  </div>

                  {/* Geometry & Palette Details */}
                  <div className="md:col-span-2 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                      <span className="text-slate-400">Geometry Summary</span>
                      <span className="font-mono text-sky-300 font-bold">
                        {svgMetadata?.elements_count ?? 0} Elements ({svgPreset.replace('_', ' ')})
                      </span>
                    </div>

                    {/* Color Palette chips */}
                    {svgMetadata?.palette && svgMetadata.palette.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[11px] text-slate-400 font-medium block">Extracted Vector Palette:</span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {svgMetadata.palette.map((col, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] font-mono"
                            >
                              <span
                                className="h-3 w-3 rounded-full border border-white/20 shadow-sm"
                                style={{ backgroundColor: col }}
                              />
                              <span className="text-slate-300">{col}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Quick Sample Switcher */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[11px] text-slate-400 font-medium">Try Sample:</span>
                      {SAMPLE_SVGS.map((sample, sIdx) => (
                        <button
                          key={sIdx}
                          type="button"
                          onClick={() => handleLoadSampleSvg(sample.svg, sample.name)}
                          className="rounded-lg border border-white/[0.08] bg-white/[0.03] hover:bg-sky-500/15 hover:border-sky-500/30 px-2 py-0.5 text-[11px] text-slate-300 hover:text-white transition"
                        >
                          {sample.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div
                  onClick={() => svgFileInputRef.current?.click()}
                  className="cursor-pointer rounded-2xl border-2 border-dashed border-sky-500/30 hover:border-sky-400 bg-sky-950/10 hover:bg-sky-950/20 p-8 text-center transition group shadow-inner"
                >
                  <div className="h-12 w-12 rounded-2xl bg-sky-500/10 text-sky-400 flex items-center justify-center mx-auto border border-sky-500/20 group-hover:scale-110 transition duration-300">
                    <UploadCloud className="h-6 w-6" />
                  </div>
                  <h4 className="mt-3 text-sm font-bold text-white">
                    Drop your SVG vector logo, icon, or artwork here
                  </h4>
                  <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                    RenderPy extracts paths, strokes, fills, and dimensions automatically to render high-definition motion videos.
                  </p>
                </div>

                {/* Instant Samples */}
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <span className="text-xs text-slate-400 font-medium">Or start with a sample:</span>
                  {SAMPLE_SVGS.map((sample, sIdx) => (
                    <button
                      key={sIdx}
                      type="button"
                      onClick={() => handleLoadSampleSvg(sample.svg, sample.name)}
                      className="rounded-xl border border-white/[0.08] bg-white/[0.04] hover:bg-sky-500/20 hover:border-sky-500/40 px-3 py-1.5 text-xs text-slate-200 hover:text-white font-medium transition shadow-sm"
                    >
                      ✨ {sample.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Motion Presets Grid */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                  <span>Choose Vector Motion Preset</span>
                </label>
                <span className="text-[11px] font-mono text-sky-400 font-medium">
                  Pure PyCairo Native Vectors
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {SVG_MOTION_PRESETS.map((presetItem) => {
                  const isSelected = svgPreset === presetItem.id;
                  return (
                    <button
                      key={presetItem.id}
                      type="button"
                      onClick={() => setSvgPreset(presetItem.id)}
                      disabled={isGeneratingScript || isRendering}
                      className={`rounded-2xl p-4 text-left border transition-all duration-300 relative overflow-hidden group ${
                        isSelected
                          ? 'border-sky-400/80 bg-sky-950/40 shadow-lg shadow-sky-500/15 ring-2 ring-sky-400/20'
                          : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-2xl">{presetItem.icon}</span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                            isSelected
                              ? 'border-sky-400/40 bg-sky-400/20 text-sky-200'
                              : 'border-white/10 bg-white/[0.03] text-slate-400'
                          }`}
                        >
                          {presetItem.tag}
                        </span>
                      </div>
                      <h5 className="text-xs font-bold text-white group-hover:text-sky-300 transition">
                        {presetItem.name}
                      </h5>
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed line-clamp-2">
                        {presetItem.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Optional Custom AI Vector Motion Prompt */}
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                  <span>Custom Motion Concept (Optional)</span>
                </label>
                <span className="text-[11px] text-slate-400 font-mono">
                  Leave blank to use chosen preset
                </span>
              </div>
              <input
                type="text"
                value={svgCustomPrompt}
                onChange={(e) => setSvgCustomPrompt(e.target.value)}
                placeholder="e.g. Explode into spinning neon particles, pause mid-air, then violently reassemble with an electric flash..."
                disabled={isGeneratingScript || isRendering}
                className="w-full rounded-xl border border-white/10 bg-slate-900/80 py-2.5 px-3.5 text-xs text-white placeholder-slate-500 transition focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-3.5 animate-fadeIn">
            <input
              ref={fileInputRef}
              type="file"
              accept=".py"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileUpload(f);
                e.target.value = '';
              }}
            />

            {scriptMeta?.success ? (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
                    <FileCode2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">{scriptMeta.filename}</h4>
                    <p className="text-xs text-slate-400 font-mono truncate max-w-md">
                      {scriptMeta.script_path}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 transition"
                >
                  Change Script
                </button>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="cursor-pointer rounded-2xl border-2 border-dashed border-white/10 hover:border-sky-400/50 bg-white/[0.02] p-8 text-center transition group"
              >
                <UploadCloud className="h-8 w-8 text-slate-400 group-hover:text-sky-400 mx-auto transition" />
                <h4 className="mt-2 text-sm font-bold text-white">
                  Drop your Python script or click to browse
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  Must implement standard PyCairo render(t)
                </p>
              </div>
            )}

            {/* Quick Samples */}
            {samples.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-[11px] text-slate-400 font-medium">Demo Scripts:</span>
                {samples.map((s) => (
                  <button
                    key={s.path}
                    type="button"
                    onClick={async () => {
                      setIsLoadingScript(true);
                      const meta = await studioApi.inspect_script(s.path);
                      setScriptMeta(meta);
                      if (meta.duration) setDuration(meta.duration);
                      if (meta.width) setWidth(meta.width);
                      if (meta.height) setHeight(meta.height);
                      if (meta.fps) setFps(meta.fps);
                      setIsLoadingScript(false);
                    }}
                    className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-xs font-mono text-sky-300 hover:bg-sky-500/15 hover:text-white transition"
                  >
                    {s.filename}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── 2. Unified Output Specifications & Controls ── */}
        <div className="pt-4 border-t border-white/[0.08] space-y-5">
          {/* A. Duration Limit */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
                <Clock className="h-4 w-4 text-amber-400" />
                <span>Video Duration Limit</span>
              </div>
              <div className="flex items-center gap-1.5 font-mono">
                <span className="text-base font-extrabold text-amber-400">{duration}</span>
                <span className="text-xs text-slate-400 font-medium">seconds</span>
              </div>
            </div>

            <input
              type="range"
              min={1}
              max={20}
              step={0.5}
              value={duration}
              onChange={(e) => setDuration(parseFloat(e.target.value) || 1)}
              disabled={isGeneratingScript || isRendering}
              className="w-full h-2 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-sky-400 transition"
            />

            <div className="flex flex-wrap gap-2">
              {[1, 3, 5, 6, 10, 15].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setDuration(s)}
                  disabled={isGeneratingScript || isRendering}
                  className={`px-3 py-1 rounded-lg text-xs font-mono font-medium transition ${
                    duration === s
                      ? 'bg-amber-400 text-slate-950 font-bold shadow-md shadow-amber-400/20'
                      : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  {s}s
                </button>
              ))}
            </div>
          </div>

          {/* B. Aspect Ratio & Resolution Preset Cards */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold uppercase tracking-wider text-slate-300">
                Resolution & Aspect Ratio
              </span>
              <span className="font-mono text-sky-400 font-bold">
                {width}×{height}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {ASPECT_RATIO_PRESETS.map((item) => {
                const Icon = item.icon;
                const isSelected = selectedRatio === item.id && !customDims;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectRatio(item)}
                    disabled={isGeneratingScript || isRendering}
                    className={`relative flex flex-col items-start rounded-2xl border p-3.5 text-left transition-all duration-200 ${
                      isSelected
                        ? 'border-sky-400 bg-sky-500/10 shadow-lg shadow-sky-500/10 scale-[1.01]'
                        : 'border-white/[0.08] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between mb-2">
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                          isSelected ? 'bg-sky-400 text-slate-950' : 'bg-white/[0.06] text-slate-400'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      {isSelected && (
                        <span className="h-2 w-2 rounded-full bg-sky-400 shadow-sm shadow-sky-400 animate-pulse" />
                      )}
                    </div>
                    <span className="text-xs font-bold text-white">{item.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono mt-0.5">{item.sub}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* C. Format, FPS & Speed Engine */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {/* Format */}
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3 space-y-1.5">
              <span className="text-[11px] font-bold text-slate-300 block">Export Format</span>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'mp4', name: 'MP4' },
                  { id: 'webm', name: 'WebM' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFormat(f.id)}
                    disabled={isGeneratingScript || isRendering}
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
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3 space-y-1.5">
              <span className="text-[11px] font-bold text-slate-300 block">Frame Rate (FPS)</span>
              <div className="grid grid-cols-3 gap-1.5">
                {[24, 30, 60].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFps(f)}
                    disabled={isGeneratingScript || isRendering}
                    className={`py-1.5 rounded-xl text-xs font-semibold font-mono transition ${
                      fps === f
                        ? 'bg-sky-500 text-slate-950 font-bold shadow-sm'
                        : 'bg-white/[0.04] text-slate-300 hover:text-white'
                    }`}
                  >
                    {f} fps
                  </button>
                ))}
              </div>
            </div>

            {/* Turbo Engine */}
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-3 space-y-1.5">
              <span className="text-[11px] font-bold text-slate-300 block">Render Engine</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreset('ultrafast')}
                  disabled={isGeneratingScript || isRendering}
                  className={`flex items-center justify-center gap-1 py-1.5 rounded-xl text-xs font-semibold transition ${
                    preset === 'ultrafast'
                      ? 'bg-emerald-500 text-slate-950 font-bold shadow-sm'
                      : 'bg-white/[0.04] text-slate-300 hover:text-white'
                  }`}
                >
                  <Zap className="h-3 w-3 fill-current" />
                  <span>Turbo Fast</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreset('medium')}
                  disabled={isGeneratingScript || isRendering}
                  className={`py-1.5 rounded-xl text-xs font-semibold transition ${
                    preset === 'medium'
                      ? 'bg-sky-500 text-slate-950 font-bold shadow-sm'
                      : 'bg-white/[0.04] text-slate-300 hover:text-white'
                  }`}
                >
                  <span>Cinema High</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ── 3. Single Master Action Button & Status ── */}
        {!isRendering && !isGeneratingScript && !completedOutput && (
          <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-xs text-slate-300 font-medium">
                Ready to generate & render{' '}
                <span className="font-mono text-sky-400 font-bold">{totalFrames} frames</span>
              </p>
              <p className="text-[11px] text-slate-400 font-mono">
                {duration}s • {width}×{height} • {fps} FPS • Multi-Core Turbo Active
              </p>
            </div>

            <button
              onClick={handleGenerateVideo}
              className="flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-sky-400 via-indigo-400 to-sky-400 bg-[length:200%_auto] px-8 py-3.5 text-sm font-extrabold text-slate-950 shadow-xl shadow-sky-500/25 hover:shadow-sky-500/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300"
            >
              <Sparkles className="h-4.5 w-4.5" />
              <span>
                {creationMode === 'svg'
                  ? 'Generate SVG Motion Video'
                  : creationMode === 'ai'
                  ? 'Generate Video with AI'
                  : 'Render Script to Video'}
              </span>
            </button>
          </div>
        )}

        {/* AI Generating State */}
        {isGeneratingScript && (
          <div className="glass-panel-glow rounded-2xl p-5 text-center space-y-2 animate-fadeIn border border-sky-500/30">
            <div className="flex items-center justify-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
              <span className="text-sm font-bold text-sky-200">
                {aiStepText || 'Generating vector animation with AI...'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Gemini is creating PyCairo math functions and validating frame rendering.
            </p>
          </div>
        )}

        {/* Multi-Core Rendering Progress Bar */}
        {isRendering && renderProgress && (
          <div className="glass-panel-glow rounded-2xl p-5 space-y-4 animate-fadeIn border border-sky-500/30">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2.5 font-bold text-sky-400">
                <Loader2 className="h-4.5 w-4.5 animate-spin" />
                Rendering Frames in Parallel...
              </span>
              <div className="flex items-center gap-3 font-mono text-xs text-slate-300">
                <span className="text-emerald-400 font-semibold">{renderProgress.fps} FPS</span>
                <span>•</span>
                <span>ETA: {renderProgress.eta_seconds}s</span>
                <span>•</span>
                <span className="font-extrabold text-sky-300 text-sm">
                  {renderProgress.percent}%
                </span>
              </div>
            </div>

            {/* Progress track */}
            <div className="h-3 w-full rounded-full bg-slate-950 overflow-hidden p-0.5 border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-sky-400 via-indigo-400 to-emerald-400 rounded-full transition-all duration-300 shadow-sm shadow-sky-400/50"
                style={{ width: `${Math.min(100, renderProgress.percent)}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
              <span>
                Rendered frame {renderProgress.frame} of {renderProgress.total_frames}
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
                <span className="font-bold text-rose-200 block text-sm">Notice:</span>
                <span className="font-mono text-xs mt-0.5 block">{renderError}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-rose-500/20">
              <button
                onClick={handleResetLock}
                className="flex items-center gap-1.5 rounded-xl bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 transition border border-rose-500/30"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Reset & Try Again</span>
              </button>
            </div>
          </div>
        )}
          </>
        )}
      </div>

      {/* ── 4. Final Video Player & Download Box (Appears directly here when ready!) ── */}
      {creationMode !== 'icon_animator' && completedOutput && (
        <div className="glass-panel rounded-3xl p-6 sm:p-7 space-y-5 border border-emerald-500/30 shadow-[0_0_50px_rgba(16,185,129,0.1)] animate-fadeIn">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shadow-md shadow-emerald-500/20">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-base font-bold text-white tracking-tight">
                  Video Generated Successfully!
                </h4>
                <p className="text-xs text-slate-400">
                  Preview your animation below and download directly
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCompletedOutput(null)}
                className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-300 hover:bg-white/10 transition"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Create Another</span>
              </button>
              {lastUsedModel && (
                <span className="rounded-xl bg-sky-500/15 px-3 py-1 text-xs font-mono text-sky-300 font-bold border border-sky-500/20">
                  AI: {lastUsedModel}
                </span>
              )}
              <span className="rounded-xl bg-emerald-500/15 px-3 py-1 text-xs font-mono text-emerald-300 font-bold border border-emerald-500/20">
                {width}×{height} • {duration}s • {fps} FPS
              </span>
            </div>
          </div>

          {/* Video Player */}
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

          {/* Action Row: Direct Download & Folder Open */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="text-xs text-slate-400 font-mono truncate max-w-sm">
              Saved as: <span className="text-slate-200">{outputFilename}</span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (completedOutput) studioApi.open_output_folder(completedOutput);
                }}
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] hover:text-white transition"
              >
                <FolderOpen className="h-4 w-4 text-sky-400" />
                <span>Show in Folder</span>
              </button>

              <a
                href={studioApi.getRenderedVideoUrl(completedOutput, true)}
                download={outputFilename}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-6 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                <Download className="h-4 w-4" />
                <span>Download Video</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
