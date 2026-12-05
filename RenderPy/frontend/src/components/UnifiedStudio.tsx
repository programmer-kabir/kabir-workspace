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
  Archive,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { ScriptMetadata, SystemInfo } from '../types/pywebview';
import {
  studioApi,
  SampleScript,
  ChoreographyPlan,
  StageBundle,
  VideoDetailRecord,
} from '../services/api';
import { IconAnimatorStudio } from './IconAnimatorStudio';
import LayerAnimationInspector from './LayerAnimationInspector';
import SvgLiveStage from './SvgLiveStage';

export type StudioCreationMode = 'ai' | 'svg' | 'icon_animator' | 'script';

interface UnifiedStudioProps {
  systemInfo: SystemInfo | null;
  isReady: boolean;
  creationMode?: StudioCreationMode;
  onCreationModeChange?: (mode: StudioCreationMode) => void;
  reopenRequest?: { video: VideoDetailRecord; seq: number } | null;
  onVideoSaved?: () => void;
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
  { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen', tag: 'Flagship AI (Active)', desc: 'Strongest multimodal vision choreography & complex math' },
  { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview', tag: 'Upgraded Vision', desc: 'Strong multimodal SVG reasoning & fast turnaround' },
  { id: 'gemini-3.5-flash', name: 'Gemini 3.5 Flash', tag: 'Active & Fast', desc: 'High quality, reliable speed' },
  { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash Lite', tag: 'Fast Fallback', desc: 'Quick visual planning & low latency' },
  { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash Lite', tag: 'Creative Lite', desc: 'Smooth vector math curves' },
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

export default function UnifiedStudio({
  systemInfo,
  isReady,
  creationMode: controlledMode,
  onCreationModeChange,
  reopenRequest,
  onVideoSaved,
}: UnifiedStudioProps) {
  const [internalMode, setInternalMode] = useState<StudioCreationMode>('ai');
  const creationMode = controlledMode ?? internalMode;
  const setCreationMode = (mode: StudioCreationMode) => {
    if (onCreationModeChange) {
      onCreationModeChange(mode);
    } else {
      setInternalMode(mode);
    }
  };

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // SVG Vector Motion State
  const [svgContent, setSvgContent] = useState<string>('');
  const [svgFileName, setSvgFileName] = useState<string>('');
  const [svgCustomPrompt, setSvgCustomPrompt] = useState<string>('');
  const [svgChoreographySummary, setSvgChoreographySummary] = useState<string | null>(null);
  const [svgChoreographyPlan, setSvgChoreographyPlan] = useState<ChoreographyPlan | null>(null);
  const [originalChoreoPlan, setOriginalChoreoPlan] = useState<ChoreographyPlan | null>(null);
  const [svgStageBundle, setSvgStageBundle] = useState<StageBundle | null>(null);
  const [stageViewMode, setStageViewMode] = useState<'live' | 'video'>('live');
  const [selectedLayerKey, setSelectedLayerKey] = useState<string>('__scene__');
  const [selectionSource, setSelectionSource] = useState<'list' | 'canvas'>('list');
  const [hoveredLayerKey, setHoveredLayerKey] = useState<string | null>(null);
  const [seekRequest, setSeekRequest] = useState<{ timeSec: number; seq: number } | null>(null);
  const [activeSvgSource, setActiveSvgSource] = useState<string>('');
  const [isReRenderingFromInspector, setIsReRenderingFromInspector] = useState<boolean>(false);
  const [svgQaReport, setSvgQaReport] = useState<{
    passed: boolean;
    healed: boolean;
    motion_score: number;
    issues: string[];
  } | null>(null);
  const [svgMetadata, setSvgMetadata] = useState<{
    elements_count?: number;
    viewBox?: number[];
    palette?: string[];
    total_path_length?: number;
  } | null>(null);
  const [isParsingSvg, setIsParsingSvg] = useState<boolean>(false);
  const svgFileInputRef = useRef<HTMLInputElement | null>(null);

  const clearSvgStageState = () => {
    setSvgChoreographySummary(null);
    setSvgChoreographyPlan(null);
    setOriginalChoreoPlan(null);
    setSvgStageBundle(null);
    setActiveSvgSource('');
    setCompletedOutput(null);
    setCompletedVideoId(null);
    setSvgQaReport(null);
    setHoveredLayerKey(null);
    setStageViewMode('live');
    setSelectedLayerKey('__scene__');
    setSelectionSource('list');
    setSeekRequest(null);
  };

  const handleLoadSampleSvg = async (svgStr: string, name: string) => {
    setSvgContent(svgStr);
    setSvgFileName(name);
    clearSvgStageState();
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

  useEffect(() => {
    if (creationMode === 'svg' && !svgContent && SAMPLE_SVGS[0]) {
      handleLoadSampleSvg(SAMPLE_SVGS[0].svg, SAMPLE_SVGS[0].name);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creationMode]);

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
        clearSvgStageState();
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
  const [selectedModel, setSelectedModel] = useState<string>('gemini-4-hydrogen');
  const [availableModels, setAvailableModels] = useState<AIModelOption[]>(DEFAULT_AI_MODELS);
  const [lastUsedModel, setLastUsedModel] = useState<string>('');
  const [aiStatus, setAiStatus] = useState<{ ready: boolean; masked_key?: string } | null>(null);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [aiStepText, setAiStepText] = useState('');

  // Custom Script Upload State
  const [scriptMeta, setScriptMeta] = useState<ScriptMetadata | null>(null);
  const [scriptPreviewUrl, setScriptPreviewUrl] = useState<string | null>(null);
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
  const [completedVideoId, setCompletedVideoId] = useState<string | null>(null);
  const [videoCacheKey, setVideoCacheKey] = useState<number>(() => Date.now());
  const pollIntervalRef = useRef<any>(null);
  const activeJobIdRef = useRef<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const loadScriptPreview = async (meta: ScriptMetadata) => {
    if (!meta.success || !meta.script_path) {
      setScriptPreviewUrl(null);
      return;
    }
    try {
      const sampleT = Math.min((meta.duration || 2.0) * 0.35, 1.0);
      const frame = await studioApi.render_preview_frame(meta.script_path, sampleT, 960);
      if (frame.success && frame.data_url) {
        setScriptPreviewUrl(frame.data_url);
      }
    } catch {
      setScriptPreviewUrl(null);
    }
  };

  useEffect(() => {
    if (!reopenRequest) return;
    const { video } = reopenRequest;
    setRenderError(null);

    if (video.svg_content) {
      setCreationMode('svg');
      setSvgContent(video.svg_content);
      setActiveSvgSource(video.svg_content);
      setSvgFileName(`${video.title}.svg`);
      setDuration(video.duration || 5.0);
      setWidth(video.width || 1920);
      setHeight(video.height || 1080);
      setFps(video.fps || 30.0);
      setCompletedOutput(video.rel_path);
      setCompletedVideoId(video.id);
      setVideoCacheKey(Date.now());

      if (video.choreography_plan) {
        const planClone = JSON.parse(JSON.stringify(video.choreography_plan)) as ChoreographyPlan;
        setSvgChoreographyPlan(planClone);
        setOriginalChoreoPlan(JSON.parse(JSON.stringify(video.choreography_plan)) as ChoreographyPlan);
        setStageViewMode('live');
        setIsGeneratingScript(true);
        setAiStepText('Restoring saved SVG Live Stage...');
        studioApi
          .recompile_svg_animation({
            svg_content: video.svg_content,
            choreography_plan: planClone,
            duration: video.duration || 5.0,
            width: video.width || 1920,
            height: video.height || 1080,
            fps: video.fps || 30,
          })
          .then((res) => {
            if (res.success) {
              if (res.metadata) setScriptMeta(res.metadata);
              if (res.stage_bundle) setSvgStageBundle(res.stage_bundle);
              if (res.choreography_plan) setSvgChoreographyPlan(res.choreography_plan);
              if (res.choreography_summary) setSvgChoreographySummary(res.choreography_summary);
            } else {
              setRenderError(res.error || 'Could not rebuild SVG Live Stage.');
            }
          })
          .finally(() => setIsGeneratingScript(false));
      } else {
        studioApi.parse_svg(video.svg_content).then((parsed) => {
          if (parsed.success) {
            setSvgMetadata({
              elements_count: parsed.elements_count,
              viewBox: parsed.viewBox,
              palette: parsed.palette,
              total_path_length: parsed.total_path_length,
            });
          }
        });
      }
      return;
    }

    if (video.script_code) {
      setCreationMode('script');
      setDuration(video.duration || 5.0);
      setWidth(video.width || 1920);
      setHeight(video.height || 1080);
      setFps(video.fps || 30.0);
      setCompletedOutput(video.rel_path);
      setCompletedVideoId(video.id);
      setVideoCacheKey(Date.now());
      setIsLoadingScript(true);
      studioApi
        .upload_script(`${video.title || 'project'}.py`, video.script_code)
        .then((meta) => {
          setScriptMeta(meta);
          loadScriptPreview(meta);
        })
        .finally(() => setIsLoadingScript(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reopenRequest]);

  useEffect(() => {
    studioApi
      .get_ai_status()
      .then((status) => {
        setAiStatus(status);
        if (status.available_models && status.available_models.length > 0) {
          const fetchedModels = status.available_models;
          setAvailableModels(fetchedModels);
          setSelectedModel((prev) =>
            fetchedModels.some((m: AIModelOption) => m.id === prev) ? prev : fetchedModels[0].id
          );
        }
      })
      .catch(() => {});
    studioApi.get_sample_scripts().then(setSamples).catch(() => {});
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []);

  const totalFrames = Math.max(1, Math.round(duration * fps));

  const handleSelectRatio = (presetItem: AspectRatioCard) => {
    setSelectedRatio(presetItem.id);
    setWidth(presetItem.w);
    setHeight(presetItem.h);
    setCustomDims(false);
  };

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
        loadScriptPreview(meta);
      }
    } catch (err: any) {
      setScriptMeta({ success: false, error: err?.message || 'Failed to upload script' });
    } finally {
      setIsLoadingScript(false);
    }
  };

  const executeRender = async (
    scriptPath: string,
    opts?: { preserveVideo?: boolean; switchToVideoOnComplete?: boolean }
  ) => {
    setRenderError(null);
    if (!opts?.preserveVideo) {
      setCompletedOutput(null);
      setCompletedVideoId(null);
    }
    setIsRendering(true);
    setRenderProgress({
      percent: 0,
      frame: 0,
      total_frames: totalFrames,
      fps: 0,
      eta_seconds: 0,
    });

    const derivedTitle =
      creationMode === 'svg'
        ? (svgChoreographyPlan?.scene_summary || svgFileName.replace(/\.svg$/i, '') || 'SVG Animation').slice(0, 80)
        : creationMode === 'ai'
        ? (prompt.trim() || 'AI Vector Animation').slice(0, 80)
        : (scriptMeta?.filename?.replace(/\.py$/i, '') || 'Python Script Animation').slice(0, 80);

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
        title: derivedTitle,
        source_mode: creationMode === 'svg' ? 'svg' : creationMode === 'ai' ? 'ai' : 'script',
        svg_content: creationMode === 'svg' ? activeSvgSource || svgContent.trim() : undefined,
        choreography_plan: creationMode === 'svg' ? svgChoreographyPlan || undefined : undefined,
      });

      if (!res.success) {
        setRenderError(res.error || 'Failed to start render');
        setIsRendering(false);
        setIsReRenderingFromInspector(false);
        return;
      }

      const jobId = res.job_id;
      activeJobIdRef.current = jobId || null;

      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = setInterval(async () => {
        try {
          const status = await studioApi.get_render_status(jobId);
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
            activeJobIdRef.current = null;
            setIsRendering(false);
            setIsReRenderingFromInspector(false);
            if (status.error) {
              setRenderError(status.error);
            } else if (status.result?.output_path || res.output_path) {
              const finishedVidId = status.video_id || status.result?.video_id || res.video_id || null;
              setVideoCacheKey(Date.now());
              setCompletedVideoId(finishedVidId);
              setCompletedOutput(status.result?.output_path || res.output_path);
              onVideoSaved?.();
              if (opts?.switchToVideoOnComplete) {
                setStageViewMode('video');
              }
            }
          }
        } catch (err) {
          console.error('Polling error:', err);
        }
      }, 350);
    } catch (err: any) {
      setRenderError(err?.message || 'Failed to render animation');
      setIsRendering(false);
      setIsReRenderingFromInspector(false);
    }
  };

  const handleGenerateVideo = async () => {
    setRenderError(null);
    setCompletedOutput(null);
    setCompletedVideoId(null);
    setSvgChoreographyPlan(null);
    setOriginalChoreoPlan(null);
    setSvgStageBundle(null);
    setHoveredLayerKey(null);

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

        await executeRender(aiRes.script_path);
      } catch (err: any) {
        setIsGeneratingScript(false);
        setRenderError(err?.message || 'AI generation failed.');
      }
    } else if (creationMode === 'svg') {
      if (!svgContent.trim()) {
        setRenderError('Please upload an SVG vector file or select an example SVG.');
        return;
      }

      const customConcept = svgCustomPrompt.trim();
      setIsGeneratingScript(true);
      setSvgChoreographySummary(null);
      setSvgQaReport(null);
      setAiStepText(
        customConcept
          ? 'Inspecting #ID SVG Sight Map, choreographing & self-checking frames...'
          : 'Thinking like a choreographer & self-verifying preview frames...'
      );

      try {
        const svgRes = await studioApi.generate_svg_animation({
          svg_content: svgContent.trim(),
          preset: customConcept ? 'custom_ai' : 'auto',
          prompt: customConcept,
          duration,
          width,
          height,
          fps,
          model: selectedModel,
        });

        if (!svgRes.success || !svgRes.script_path) {
          throw new Error(svgRes.error || 'SVG animation script generation failed.');
        }

        if (svgRes.metadata) setScriptMeta(svgRes.metadata);
        if (svgRes.choreography_summary) setSvgChoreographySummary(svgRes.choreography_summary);
        setActiveSvgSource(svgContent.trim());
        const cplan = svgRes.choreography_plan || null;
        setSvgChoreographyPlan(cplan);
        setOriginalChoreoPlan(cplan ? (JSON.parse(JSON.stringify(cplan)) as ChoreographyPlan) : null);
        setSvgStageBundle(svgRes.stage_bundle || null);
        if (svgRes.qa_report) setSvgQaReport(svgRes.qa_report);
        if (svgRes.model_used) setLastUsedModel(svgRes.model_used);

        if (cplan && svgRes.stage_bundle) {
          const firstFocus = cplan.groups.find((g) => g.role === 'card' || g.role === 'floating_badge');
          setSelectedLayerKey(firstFocus ? firstFocus.name : '__scene__');
          setSelectionSource('list');
          setStageViewMode('live');
          setIsGeneratingScript(false);
          return;
        }

        setAiStepText('Frames verified! Starting multi-core turbo render...');
        setIsGeneratingScript(false);
        await executeRender(svgRes.script_path);
      } catch (err: any) {
        setIsGeneratingScript(false);
        setRenderError(err?.message || 'SVG animation generation failed.');
      }
    } else {
      if (!scriptMeta?.script_path) {
        setRenderError('Please upload or select a Python script first.');
        return;
      }
      await executeRender(scriptMeta.script_path);
    }
  };

  const handleInspectorReRender = async (editedPlan: ChoreographyPlan) => {
    if (!activeSvgSource || isRendering || isReRenderingFromInspector) return;
    setRenderError(null);
    setIsReRenderingFromInspector(true);
    try {
      const res = await studioApi.recompile_svg_animation({
        svg_content: activeSvgSource,
        choreography_plan: editedPlan,
        duration,
        width,
        height,
        fps,
      });
      if (!res.success || !res.script_path) {
        throw new Error(res.error || 'Failed to recompile SVG animation.');
      }
      if (res.metadata) setScriptMeta(res.metadata);
      if (res.choreography_summary) setSvgChoreographySummary(res.choreography_summary);
      setSvgChoreographyPlan(res.choreography_plan || editedPlan);
      setLastUsedModel(res.model_used || 'inspector-edit');
      await executeRender(res.script_path, { preserveVideo: true, switchToVideoOnComplete: true });
    } catch (err: any) {
      setIsReRenderingFromInspector(false);
      setRenderError(err?.message || 'Re-render from Layer Inspector failed.');
    }
  };

  const handleStageOrVideoSeek = (seconds: number) => {
    if (creationMode === 'svg' && stageViewMode === 'live' && svgStageBundle) {
      setSeekRequest((prev) => ({ timeSec: seconds, seq: (prev?.seq ?? 0) + 1 }));
      return;
    }
    const el = videoRef.current;
    if (!el || el.readyState < 1 || !Number.isFinite(el.duration) || el.duration <= 0) return;
    el.currentTime = Math.max(0, Math.min(el.duration - 0.04, seconds));
    if (el.paused) {
      el.play().catch(() => {});
    }
  };

  const handleCancelRender = async () => {
    try {
      await studioApi.cancel_render(activeJobIdRef.current || undefined);
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      activeJobIdRef.current = null;
      setIsRendering(false);
      setIsReRenderingFromInspector(false);
      setRenderError('Render cancelled by user.');
    } catch (err) {
      console.error(err);
    }
  };

  const handleResetLock = async () => {
    try {
      await studioApi.reset_render(activeJobIdRef.current || undefined);
      setRenderError(null);
      handleGenerateVideo();
    } catch (err) {
      console.error(err);
    }
  };

  // Full-width Icon Lab stays uncluttered inside center stage
  if (creationMode === 'icon_animator') {
    return (
      <div className="p-4 sm:p-5 lg:p-6 max-w-7xl mx-auto">
        <IconAnimatorStudio systemInfo={systemInfo} />
      </div>
    );
  }

  const outputFilename = completedOutput ? completedOutput.split(/[/\\]/).pop() || 'video.mp4' : '';
  const hasStageOrVideo = Boolean(
    completedOutput || (creationMode === 'svg' && svgStageBundle && svgChoreographyPlan)
  );
  const modeTitle =
    creationMode === 'ai'
      ? 'AI Text-to-Video Studio'
      : creationMode === 'svg'
      ? 'SVG Vector Motion Studio'
      : 'Custom Script Studio';

  const primaryActionLabel =
    creationMode === 'svg'
      ? svgStageBundle && svgChoreographyPlan
        ? 'Re-Generate Fresh AI Choreography'
        : 'Generate SVG Motion Video'
      : creationMode === 'ai'
      ? 'Generate Video with AI'
      : 'Render Script to Video';

  return (
    <div className="flex flex-col lg:flex-row min-h-[calc(100vh-3.5rem)] w-full">
      {/* ── LEFT OPTIONS SIDEBAR ── */}
      {!isSidebarCollapsed && (
        <aside
          aria-label="Studio Options Sidebar"
          className="w-full lg:w-[348px] xl:w-[380px] shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-slate-950/65 backdrop-blur-2xl flex flex-col lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)]"
        >
          {/* Sidebar Header */}
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-500 text-slate-950 shadow-md shadow-sky-500/20">
                {creationMode === 'ai' ? (
                  <Wand2 className="h-4 w-4" />
                ) : creationMode === 'svg' ? (
                  <Layers className="h-4 w-4" />
                ) : (
                  <Sliders className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0">
                <h2 className="text-xs font-extrabold text-white truncate">{modeTitle}</h2>
                <p className="text-[10px] text-slate-400 truncate">Controls &amp; Output Options</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsSidebarCollapsed(true)}
              title="Collapse options sidebar for wider stage"
              className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          </div>

          {/* Scrollable Sidebar Controls */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* 1. Mode-Specific Source Options */}
            {creationMode === 'ai' ? (
              <div className="space-y-3.5 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="ai-prompt-textarea"
                    className="text-[11px] font-bold uppercase tracking-wider text-slate-300"
                  >
                    Describe Animation
                  </label>
                  {aiStatus?.masked_key && (
                    <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      Gemini Active
                    </span>
                  )}
                </div>

                <textarea
                  id="ai-prompt-textarea"
                  name="prompt"
                  rows={4}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe the motion scene you want to render..."
                  disabled={isGeneratingScript || isRendering}
                  className="w-full rounded-xl border border-white/10 bg-slate-900/80 p-3 text-xs leading-relaxed text-slate-100 placeholder-slate-500 transition focus:border-sky-400 focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/20 resize-y shadow-inner"
                />

                {/* Quick Ideas Chips */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Quick Ideas
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {INSPIRATION_PROMPTS.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setPrompt(item.prompt);
                          setDuration(item.duration);
                        }}
                        disabled={isGeneratingScript || isRendering}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[11px] text-slate-300 transition hover:bg-sky-500/15 hover:border-sky-500/40 hover:text-white disabled:opacity-50"
                      >
                        <Sparkles className="h-2.5 w-2.5 text-sky-400" />
                        <span>{item.title}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* AI Model Dropdown */}
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="ai-model-select" className="font-semibold text-slate-300 flex items-center gap-1.5">
                      <Cpu className="h-3.5 w-3.5 text-sky-400" />
                      <span>AI Model</span>
                    </label>
                    {availableModels.find((m) => m.id === selectedModel) && (
                      <span className="text-[10px] font-mono text-sky-300 bg-sky-500/10 px-2 py-0.5 rounded-full border border-sky-500/20">
                        {availableModels.find((m) => m.id === selectedModel)?.tag}
                      </span>
                    )}
                  </div>

                  <div className="relative">
                    <select
                      id="ai-model-select"
                      name="aiModel"
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value)}
                      disabled={isGeneratingScript || isRendering}
                      className="w-full appearance-none rounded-lg border border-white/10 bg-slate-900/95 py-2 pl-3 pr-8 text-xs font-bold text-white transition focus:border-sky-400 focus:outline-none cursor-pointer"
                    >
                      {availableModels.map((m) => (
                        <option key={m.id} value={m.id} className="bg-slate-900 text-white">
                          {m.name} — [{m.tag}]
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-sky-400" />
                  </div>
                </div>
              </div>
            ) : creationMode === 'svg' ? (
              <div className="space-y-3.5 animate-fadeIn">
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

                {svgContent ? (
                  <div className="rounded-xl border border-sky-500/30 bg-slate-900/80 p-3 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-xs font-bold text-white truncate">
                          {svgFileName || 'Custom Vector Graphic'}
                        </h3>
                        <p className="text-[10px] text-slate-400 font-mono truncate">
                          {isParsingSvg
                            ? 'Parsing vector paths...'
                            : `${svgMetadata?.elements_count ?? 0} shapes • ${
                                svgMetadata?.palette?.length ?? 0
                              } colors`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => svgFileInputRef.current?.click()}
                        className="shrink-0 rounded-lg border border-white/10 bg-white/[0.06] hover:bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition"
                      >
                        Upload SVG
                      </button>
                    </div>

                    {/* Mini Vector Thumbnail + Sample Switcher */}
                    <div className="flex items-center gap-3 rounded-lg bg-black/40 border border-white/5 p-2.5">
                      <div className="h-14 w-16 shrink-0 flex items-center justify-center rounded bg-slate-950/80 p-1">
                        <div
                          className="w-full h-full flex items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full [&>svg]:w-auto [&>svg]:h-auto"
                          dangerouslySetInnerHTML={{ __html: svgContent }}
                        />
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {SAMPLE_SVGS.map((sample, sIdx) => (
                          <button
                            key={sIdx}
                            type="button"
                            onClick={() => handleLoadSampleSvg(sample.svg, sample.name)}
                            className={`rounded-md border px-2 py-0.5 text-[10px] transition ${
                              svgFileName === sample.name
                                ? 'border-sky-400/50 bg-sky-500/20 text-sky-200 font-semibold'
                                : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:text-white'
                            }`}
                          >
                            {sample.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div
                      onClick={() => svgFileInputRef.current?.click()}
                      className="cursor-pointer rounded-xl border-2 border-dashed border-sky-500/30 hover:border-sky-400 bg-sky-950/15 p-5 text-center transition"
                    >
                      <UploadCloud className="h-7 w-7 text-sky-400 mx-auto" />
                      <p className="mt-2 text-xs font-bold text-white">Drop or select `.svg` artwork</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">Extracts layers &amp; strokes automatically</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SAMPLE_SVGS.map((sample, sIdx) => (
                        <button
                          key={sIdx}
                          type="button"
                          onClick={() => handleLoadSampleSvg(sample.svg, sample.name)}
                          className="rounded-lg border border-white/[0.08] bg-white/[0.04] hover:bg-sky-500/20 px-2 py-1 text-[11px] text-slate-200 transition"
                        >
                          ✨ {sample.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Custom Motion Concept */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="svg-custom-prompt"
                    className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-sky-400" />
                    <span>Custom Motion Concept (Optional)</span>
                  </label>
                  <input
                    id="svg-custom-prompt"
                    name="svgCustomPrompt"
                    type="text"
                    value={svgCustomPrompt}
                    onChange={(e) => setSvgCustomPrompt(e.target.value)}
                    placeholder="e.g. Pop cards left-to-right, float cloud..."
                    disabled={isGeneratingScript || isRendering}
                    className="w-full rounded-xl border border-white/10 bg-slate-900/80 py-2 px-3 text-xs text-white placeholder-slate-500 transition focus:border-sky-400 focus:outline-none"
                  />
                </div>

                {/* AI Model selector in SVG mode too */}
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 space-y-1.5">
                  <label htmlFor="svg-ai-model" className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Choreography AI Model
                  </label>
                  <div className="relative">
                    <select
                      id="svg-ai-model"
                      name="svgAiModel"
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value)}
                      disabled={isGeneratingScript || isRendering}
                      className="w-full appearance-none rounded-lg border border-white/10 bg-slate-900/95 py-1.5 pl-2.5 pr-7 text-[11px] font-semibold text-white focus:border-sky-400 focus:outline-none"
                    >
                      {availableModels.map((m) => (
                        <option key={m.id} value={m.id} className="bg-slate-900 text-white">
                          {m.name} [{m.tag}]
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-sky-400" />
                  </div>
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
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileCode2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-white truncate">{scriptMeta.filename}</h4>
                        <p className="text-[10px] text-slate-400 font-mono truncate">
                          {scriptMeta.width}×{scriptMeta.height} • {scriptMeta.duration}s
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="shrink-0 rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
                    >
                      Change
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="cursor-pointer rounded-xl border-2 border-dashed border-white/10 hover:border-sky-400/50 bg-white/[0.02] p-5 text-center transition"
                  >
                    <UploadCloud className="h-7 w-7 text-slate-400 mx-auto" />
                    <p className="mt-2 text-xs font-bold text-white">Drop or browse `.py` script</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Implements PyCairo render(t)</p>
                  </div>
                )}

                {samples.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                      Demo Scripts
                    </span>
                    <div className="flex flex-wrap gap-1.5">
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
                            await loadScriptPreview(meta);
                            setIsLoadingScript(false);
                          }}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-mono transition ${
                            scriptMeta?.script_path === s.path
                              ? 'border-sky-400/50 bg-sky-500/20 text-white'
                              : 'border-white/[0.08] bg-white/[0.03] text-sky-300 hover:bg-sky-500/15 hover:text-white'
                          }`}
                        >
                          {s.filename}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 2. Output Specifications */}
            <div className="pt-4 border-t border-white/[0.08] space-y-4">
              {/* Duration */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="studio-duration-range"
                    className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300"
                  >
                    <Clock className="h-3.5 w-3.5 text-amber-400" />
                    <span>Duration</span>
                  </label>
                  <span className="font-mono text-xs font-extrabold text-amber-400">{duration}s</span>
                </div>
                <input
                  id="studio-duration-range"
                  name="duration"
                  type="range"
                  min={1}
                  max={20}
                  step={0.5}
                  value={duration}
                  onChange={(e) => setDuration(parseFloat(e.target.value) || 1)}
                  disabled={isGeneratingScript || isRendering}
                  className="w-full h-1.5 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-sky-400"
                />
                <div className="grid grid-cols-6 gap-1">
                  {[1, 3, 5, 6, 10, 15].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setDuration(s)}
                      disabled={isGeneratingScript || isRendering}
                      className={`py-1 rounded-md text-[10px] font-mono font-semibold transition ${
                        duration === s
                          ? 'bg-amber-400 text-slate-950 font-bold'
                          : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                      }`}
                    >
                      {s}s
                    </button>
                  ))}
                </div>
              </div>

              {/* Aspect Ratio 2x2 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold uppercase tracking-wider text-slate-300">Aspect Ratio</span>
                  <span className="font-mono text-sky-400 font-bold">
                    {width}×{height}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {ASPECT_RATIO_PRESETS.map((item) => {
                    const Icon = item.icon;
                    const isSelected = selectedRatio === item.id && !customDims;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectRatio(item)}
                        disabled={isGeneratingScript || isRendering}
                        className={`flex items-center gap-2 rounded-xl border p-2.5 text-left transition ${
                          isSelected
                            ? 'border-sky-400 bg-sky-500/15 shadow-sm'
                            : 'border-white/[0.08] bg-white/[0.02] hover:border-white/20'
                        }`}
                      >
                        <div
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                            isSelected ? 'bg-sky-400 text-slate-950' : 'bg-white/[0.06] text-slate-400'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0">
                          <span className="block text-[11px] font-bold text-white truncate">{item.name}</span>
                          <span className="block text-[9px] text-slate-400 font-mono truncate">{item.sub}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Format, FPS & Engine stacked neatly for sidebar width */}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Format</span>
                  <div className="grid grid-cols-2 gap-1">
                    {[
                      { id: 'mp4', name: 'MP4' },
                      { id: 'webm', name: 'WebM' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFormat(f.id)}
                        disabled={isGeneratingScript || isRendering}
                        className={`py-1 rounded-lg text-[11px] font-semibold transition ${
                          format === f.id
                            ? 'bg-sky-500 text-slate-950 font-bold'
                            : 'bg-white/[0.04] text-slate-300 hover:text-white'
                        }`}
                      >
                        {f.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">FPS</span>
                  <div className="grid grid-cols-3 gap-1">
                    {[24, 30, 60].map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setFps(f)}
                        disabled={isGeneratingScript || isRendering}
                        className={`py-1 rounded-lg text-[10px] font-mono font-semibold transition ${
                          fps === f
                            ? 'bg-sky-500 text-slate-950 font-bold'
                            : 'bg-white/[0.04] text-slate-300 hover:text-white'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Render Engine</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreset('ultrafast')}
                    disabled={isGeneratingScript || isRendering}
                    className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold transition ${
                      preset === 'ultrafast'
                        ? 'bg-emerald-500 text-slate-950 font-bold'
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
                    className={`py-1.5 rounded-lg text-[11px] font-semibold transition ${
                      preset === 'medium'
                        ? 'bg-sky-500 text-slate-950 font-bold'
                        : 'bg-white/[0.04] text-slate-300 hover:text-white'
                    }`}
                  >
                    <span>Cinema High</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Bottom Sidebar CTA */}
          <div className="shrink-0 border-t border-white/[0.08] bg-slate-950/95 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>{totalFrames} frames</span>
              <span>
                {duration}s • {width}×{height} • {fps}fps
              </span>
            </div>

            {isRendering ? (
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/15 py-2.5 text-xs font-bold text-sky-300">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Rendering {renderProgress?.percent ?? 0}%</span>
                </div>
                <button
                  type="button"
                  onClick={handleCancelRender}
                  className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 transition"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleGenerateVideo}
                disabled={isGeneratingScript}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 via-indigo-400 to-sky-400 py-2.5 px-4 text-xs font-extrabold text-slate-950 shadow-lg shadow-sky-500/25 hover:brightness-110 active:scale-[0.99] transition disabled:opacity-60"
              >
                {isGeneratingScript ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>{primaryActionLabel}</span>
                  </>
                )}
              </button>
            )}
          </div>
        </aside>
      )}

      {/* ── CENTER STAGE & CONTENT WORKSPACE ── */}
      <section aria-label="Studio Stage Workspace" className="flex-1 min-w-0 p-4 sm:p-5 lg:p-6 space-y-5">
        {/* Top Stage Control Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {isSidebarCollapsed && (
              <button
                type="button"
                onClick={() => setIsSidebarCollapsed(false)}
                className="flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-500/25 transition"
              >
                <PanelLeftOpen className="h-4 w-4" />
                <span>Show Options</span>
              </button>
            )}
            <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-slate-950/60 px-3 py-1.5 text-xs">
              <span className="font-bold text-white">{modeTitle}</span>
              <span className="text-slate-500">•</span>
              <span className="font-mono text-[11px] text-sky-300">
                {width}×{height} • {duration}s • {fps} FPS
              </span>
            </div>
            {svgQaReport && (
              <span
                className={`hidden sm:inline-flex px-2.5 py-1 rounded-xl border text-[11px] font-mono ${
                  svgQaReport.passed
                    ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                    : 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                }`}
              >
                {svgQaReport.healed ? 'Auto-Healed QA ✓' : svgQaReport.passed ? 'Self-QA Passed ✓' : 'QA Adjusted'} (
                {Math.round(svgQaReport.motion_score * 100)}%)
              </span>
            )}
          </div>

          {hasStageOrVideo && (
            <div className="flex flex-wrap items-center gap-2">
              {creationMode === 'svg' && svgStageBundle && svgChoreographyPlan && (
                <div className="flex rounded-xl bg-slate-900/90 p-0.5 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setStageViewMode('live')}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                      stageViewMode === 'live'
                        ? 'bg-sky-500 text-slate-950 font-bold shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Live Stage (60 FPS)
                  </button>
                  <button
                    type="button"
                    disabled={!completedOutput}
                    onClick={() => completedOutput && setStageViewMode('video')}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed ${
                      stageViewMode === 'video'
                        ? 'bg-emerald-500 text-slate-950 font-bold shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                    title={completedOutput ? 'View exported video file' : 'Click Render & Export Final Video first'}
                  >
                    Final Rendered Video
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={clearSvgStageState}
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
            </div>
          )}
        </div>

        {/* Status Banners: Generating / Rendering / Errors */}
        {isGeneratingScript && (
          <div className="glass-panel-glow rounded-2xl p-5 text-center space-y-2 animate-fadeIn border border-sky-500/30">
            <div className="flex items-center justify-center gap-3">
              <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
              <span className="text-sm font-bold text-sky-200">
                {aiStepText || 'Generating vector animation with AI...'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Gemini is synthesizing PyCairo choreography and validating frame rendering.
            </p>
          </div>
        )}

        {isRendering && renderProgress && (
          <div className="glass-panel-glow rounded-2xl p-5 space-y-3.5 animate-fadeIn border border-sky-500/30">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 font-bold text-sky-400">
                <Loader2 className="h-4 w-4 animate-spin" />
                Rendering Frames in Parallel...
              </span>
              <div className="flex items-center gap-3 font-mono text-xs text-slate-300">
                <span className="text-emerald-400 font-semibold">{renderProgress.fps} FPS</span>
                <span>•</span>
                <span>ETA: {renderProgress.eta_seconds}s</span>
                <span>•</span>
                <span className="font-extrabold text-sky-300 text-sm">{renderProgress.percent}%</span>
              </div>
            </div>

            <div className="h-2.5 w-full rounded-full bg-slate-950 overflow-hidden p-0.5 border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-sky-400 via-indigo-400 to-emerald-400 rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, renderProgress.percent)}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
              <span>
                Rendered frame {renderProgress.frame} of {renderProgress.total_frames}
              </span>
              <button
                type="button"
                onClick={handleCancelRender}
                className="flex items-center gap-1 text-rose-400 hover:text-rose-300 transition font-sans text-xs"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>Cancel Render</span>
              </button>
            </div>
          </div>
        )}

        {renderError && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-950/25 p-4 space-y-3 animate-fadeIn">
            <div className="flex items-start gap-3 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <span className="font-bold text-rose-200 block text-sm">Notice:</span>
                <span className="font-mono text-xs mt-0.5 block">{renderError}</span>
              </div>
            </div>
            <div className="flex justify-end pt-2 border-t border-rose-500/20">
              <button
                type="button"
                onClick={handleResetLock}
                className="flex items-center gap-1.5 rounded-xl bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 transition border border-rose-500/30"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Reset &amp; Try Again</span>
              </button>
            </div>
          </div>
        )}

        {/* Active Live Stage / Final Rendered Video OR Center Stage Preview */}
        {hasStageOrVideo ? (
          <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-5 border border-emerald-500/30 shadow-[0_0_50px_rgba(16,185,129,0.08)] animate-fadeIn">
            <div className="flex items-center gap-3 pb-3 border-b border-white/[0.08]">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white tracking-tight">
                  {creationMode === 'svg' && svgStageBundle && stageViewMode === 'live'
                    ? 'Live Interactive SVG Stage (After Effects Mode)'
                    : 'Final Rendered Video Ready!'}
                </h4>
                <p className="text-xs text-slate-400">
                  {creationMode === 'svg' && svgStageBundle && stageViewMode === 'live'
                    ? 'Click any card directly on the canvas & tweak animations in real time — export once when ready'
                    : 'Saved automatically to My Videos • Play or download below'}
                </p>
              </div>
            </div>

            {creationMode === 'svg' && svgStageBundle && svgChoreographyPlan && stageViewMode === 'live' ? (
              <SvgLiveStage
                stageBundle={svgStageBundle}
                plan={svgChoreographyPlan}
                duration={duration}
                width={width}
                height={height}
                selectedKey={selectedLayerKey}
                hoveredLayerKey={hoveredLayerKey}
                seekRequest={seekRequest}
                isExportingFinal={isRendering || isReRenderingFromInspector}
                exportProgressPercent={renderProgress?.percent ?? null}
                hasExportedVideo={Boolean(completedOutput)}
                onSelectLayer={(key) => {
                  setSelectedLayerKey(key || '__scene__');
                  setSelectionSource('canvas');
                }}
                onHoverLayer={setHoveredLayerKey}
                onExportFinalMp4={() => svgChoreographyPlan && handleInspectorReRender(svgChoreographyPlan)}
                onSwitchToVideo={() => completedOutput && setStageViewMode('video')}
              />
            ) : (
              completedOutput && (
                <>
                  <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl flex items-center justify-center">
                    {completedOutput.toLowerCase().endsWith('.zip') ? (
                      <div className="flex flex-col items-center gap-3 text-slate-300">
                        <Archive className="h-12 w-12 text-sky-400" />
                        <p className="text-sm font-semibold">PNG Image Sequence Ready (.zip)</p>
                        <p className="text-xs text-slate-400">
                          Download the archive below or open it anytime from My Videos.
                        </p>
                      </div>
                    ) : (
                      <video
                        ref={videoRef}
                        key={`${completedOutput}_${completedVideoId || ''}_${videoCacheKey}`}
                        src={studioApi.getRenderedVideoUrl(completedOutput, false, videoCacheKey, completedVideoId)}
                        controls
                        autoPlay
                        loop
                        playsInline
                        className="h-full w-full object-contain"
                      />
                    )}
                    {isReRenderingFromInspector && isRendering && (
                      <div className="pointer-events-none absolute top-3 right-3 flex items-center gap-2 rounded-xl border border-sky-400/40 bg-slate-950/85 px-3 py-1.5 text-xs font-semibold text-sky-300 shadow-lg backdrop-blur">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Updating video... {renderProgress?.percent ?? 0}%</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="text-xs text-slate-400 font-mono truncate max-w-sm">
                      Saved as: <span className="text-slate-200">{outputFilename}</span>
                    </div>

                    <div className="flex items-center gap-3">
                      {studioApi.hasPyWebView && (
                        <button
                          type="button"
                          onClick={() => {
                            if (completedOutput) studioApi.open_output_folder(completedOutput);
                          }}
                          className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.08] hover:text-white transition"
                        >
                          <FolderOpen className="h-4 w-4 text-sky-400" />
                          <span>Show in Folder</span>
                        </button>
                      )}

                      <a
                        href={studioApi.getRenderedVideoUrl(completedOutput, true, undefined, completedVideoId)}
                        download={outputFilename}
                        className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-5 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
                      >
                        <Download className="h-4 w-4" />
                        <span>Download Video</span>
                      </a>
                    </div>
                  </div>
                </>
              )
            )}

            {creationMode === 'svg' && svgChoreographyPlan && originalChoreoPlan && (
              <LayerAnimationInspector
                plan={svgChoreographyPlan}
                originalPlan={originalChoreoPlan}
                stageBundle={svgStageBundle}
                duration={duration}
                selectedKey={selectedLayerKey}
                selectionSource={selectionSource}
                hoveredLayerKey={hoveredLayerKey}
                isReRendering={isRendering || isReRenderingFromInspector}
                hasExportedVideo={Boolean(completedOutput)}
                exportProgressPercent={renderProgress?.percent ?? null}
                lastUsedModel={lastUsedModel}
                onPlanChange={setSvgChoreographyPlan}
                onSelectKey={(key, source) => {
                  setSelectedLayerKey(key);
                  setSelectionSource(source);
                }}
                onHoverLayer={setHoveredLayerKey}
                onSeekTime={handleStageOrVideoSeek}
                onApplyReRender={handleInspectorReRender}
              />
            )}
          </div>
        ) : (
          /* Center Empty / Blueprint Stage Canvas when waiting to generate or render */
          <div className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-col items-center justify-center min-h-[460px] text-center space-y-6 border border-white/10">
            {creationMode === 'svg' && svgContent ? (
              <>
                <div className="w-full max-w-2xl aspect-video rounded-2xl bg-slate-950/90 border border-white/10 p-6 flex items-center justify-center relative overflow-hidden">
                  <div
                    className="w-full h-full flex items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full [&>svg]:w-auto [&>svg]:h-auto drop-shadow-[0_0_24px_rgba(56,189,248,0.25)]"
                    dangerouslySetInnerHTML={{ __html: svgContent }}
                  />
                  <span className="absolute top-3 left-3 rounded-lg border border-white/10 bg-slate-900/90 px-2.5 py-1 text-[10px] font-mono text-sky-300">
                    Vector Blueprint • {svgFileName || 'SVG Artwork'}
                  </span>
                </div>

                {svgMetadata?.palette && svgMetadata.palette.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {svgMetadata.palette.slice(0, 8).map((col, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-mono text-slate-300"
                      >
                        <span className="h-2.5 w-2.5 rounded-full border border-white/20" style={{ backgroundColor: col }} />
                        <span>{col}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2 max-w-md">
                  <p className="text-xs text-slate-400">
                    Adjust SVG source, motion concept, duration, or resolution on the left, then launch the 60 FPS Live Interactive Stage.
                  </p>
                  <button
                    type="button"
                    onClick={handleGenerateVideo}
                    disabled={isGeneratingScript || isRendering}
                    className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-400 to-indigo-400 px-6 py-3 text-xs font-extrabold text-slate-950 shadow-lg shadow-sky-500/25 hover:brightness-110 transition disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>{primaryActionLabel}</span>
                  </button>
                </div>
              </>
            ) : creationMode === 'script' ? (
              <>
                {scriptPreviewUrl ? (
                  <div className="w-full max-w-2xl aspect-video rounded-2xl bg-black border border-white/10 overflow-hidden relative shadow-xl">
                    <img
                      src={scriptPreviewUrl}
                      alt="Script preview frame"
                      className="w-full h-full object-contain"
                    />
                    <span className="absolute top-3 left-3 rounded-lg bg-black/75 border border-white/10 px-2.5 py-1 text-[10px] font-mono text-emerald-300">
                      Script Preview • {scriptMeta?.filename}
                    </span>
                  </div>
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-500/10 border border-sky-500/25 text-sky-400">
                    {isLoadingScript ? (
                      <Loader2 className="h-7 w-7 animate-spin" />
                    ) : (
                      <FileCode2 className="h-7 w-7" />
                    )}
                  </div>
                )}

                <div className="space-y-2 max-w-md">
                  <h3 className="text-base font-bold text-white">
                    {scriptMeta?.success ? `${scriptMeta.filename} Loaded` : 'Select or Upload a Python Script'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {scriptMeta?.success
                      ? `${scriptMeta.width}×${scriptMeta.height} • ${scriptMeta.fps} FPS • ${scriptMeta.frames} frames ready on the left sidebar.`
                      : 'Choose a demo script or upload your `.py` animation from the left sidebar to preview & render.'}
                  </p>
                  {scriptMeta?.success && (
                    <button
                      type="button"
                      onClick={handleGenerateVideo}
                      disabled={isRendering}
                      className="mt-2 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-400 to-indigo-400 px-6 py-3 text-xs font-extrabold text-slate-950 shadow-lg shadow-sky-500/25 hover:brightness-110 transition"
                    >
                      <Film className="h-4 w-4" />
                      <span>{primaryActionLabel}</span>
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-sky-500/20 to-indigo-500/20 border border-sky-400/30 text-sky-300 shadow-lg shadow-sky-500/10">
                  <Wand2 className="h-7 w-7" />
                </div>
                <div className="space-y-2 max-w-lg">
                  <h3 className="text-lg font-extrabold text-white">AI Vector Motion Canvas</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Current prompt queued for <span className="font-mono text-sky-300">{width}×{height}</span> ({duration}s @ {fps} FPS):
                  </p>
                  <p className="rounded-2xl border border-white/[0.08] bg-slate-950/70 px-4 py-3 text-xs text-slate-200 italic">
                    &ldquo;{prompt.trim() || 'Enter a prompt in the left sidebar...'}&rdquo;
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateVideo}
                  disabled={isGeneratingScript || isRendering}
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-400 via-indigo-400 to-sky-400 px-7 py-3 text-xs font-extrabold text-slate-950 shadow-xl shadow-sky-500/25 hover:brightness-110 transition disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{primaryActionLabel}</span>
                </button>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
