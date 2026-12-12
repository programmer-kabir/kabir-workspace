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
  Bot,
  Code,
  X,
  Music,
  Trash2,
  Play,
  Eye,
  Save,
  KeyRound,
  Lock,
  Unlock,
} from 'lucide-react';
import { ScriptMetadata, SystemInfo } from '../types/pywebview';
import {
  studioApi,
  AiStatusResponse,
  AeStatusResponse,
  SampleScript,
  ChoreographyPlan,
  StageBundle,
  VideoDetailRecord,
  AgentAction,
  triggerBrowserBlobDownload,
} from '../services/api';
import { IconAnimatorStudio } from './IconAnimatorStudio';
import LayerAnimationInspector from './LayerAnimationInspector';
import SvgLiveStage from './SvgLiveStage';
import { useStudioAgent } from '../context/StudioAgentContext';
import { applyCardWaveOrder } from '../utils/choreoEngine';

export type StudioCreationMode = 'ai' | 'svg' | 'icon_animator' | 'script';

interface UnifiedStudioProps {
  systemInfo: SystemInfo | null;
  isReady: boolean;
  creationMode?: StudioCreationMode;
  onCreationModeChange?: (mode: StudioCreationMode) => void;
  reopenRequest?: { video: VideoDetailRecord; seq: number } | null;
  onVideoSaved?: () => void;
  isAgentChatOpen?: boolean;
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
  isAgentChatOpen = false,
}: UnifiedStudioProps) {
  const { updateSummary, registerUnifiedAdapter, requestAgentAssist, setGlobalRender } = useStudioAgent();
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
  const [showSvgPasteModal, setShowSvgPasteModal] = useState<boolean>(false);
  const [svgPasteName, setSvgPasteName] = useState<string>('');
  const [svgPasteCode, setSvgPasteCode] = useState<string>('');
  const [svgPasteError, setSvgPasteError] = useState<string | null>(null);
  const [isExportingAe, setIsExportingAe] = useState<boolean>(false);
  const [aeExportNotice, setAeExportNotice] = useState<string | null>(null);
  const [showAeExportModal, setShowAeExportModal] = useState<boolean>(false);
  const [aeStatus, setAeStatus] = useState<AeStatusResponse | null>(null);
  const [isCheckingAeStatus, setIsCheckingAeStatus] = useState<boolean>(false);
  const [aeSelectedFormat, setAeSelectedFormat] = useState<'jsx' | 'aep'>('jsx');
  const [aeAllowLocalExec, setAeAllowLocalExec] = useState<boolean>(false);
  const [aeSeparateLayers, setAeSeparateLayers] = useState<boolean>(true);
  const [aeModalError, setAeModalError] = useState<string | null>(null);
  const svgFileInputRef = useRef<HTMLInputElement | null>(null);

  const clearSvgStageState = () => {
    setSvgChoreographySummary(null);
    setSvgChoreographyPlan(null);
    setOriginalChoreoPlan(null);
    setSvgStageBundle(null);
    setSvgScriptMeta(null);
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

  useEffect(() => {
    const syncCompactSidebar = () => {
      if (window.innerWidth < 1280) {
        setIsSidebarCollapsed(Boolean(isAgentChatOpen));
      } else {
        setIsSidebarCollapsed(false);
      }
    };
    syncCompactSidebar();
    window.addEventListener('resize', syncCompactSidebar);
    return () => window.removeEventListener('resize', syncCompactSidebar);
  }, [isAgentChatOpen]);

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

  const [isWorkspaceHydrated, setIsWorkspaceHydrated] = useState<boolean>(false);
  const isWsHydratedRef = useRef<boolean>(false);
  const wsSaveTimerRef = useRef<any>(null);
  const reopenArrivedRef = useRef<boolean>(Boolean(reopenRequest));

  useEffect(() => {
    if (isWorkspaceHydrated && creationMode === 'svg' && !svgContent && SAMPLE_SVGS[0]) {
      handleLoadSampleSvg(SAMPLE_SVGS[0].svg, SAMPLE_SVGS[0].name);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creationMode, isWorkspaceHydrated]);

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
  const [strictModel, setStrictModel] = useState<boolean>(true);
  const [availableModels, setAvailableModels] = useState<AIModelOption[]>(DEFAULT_AI_MODELS);
  const [lastUsedModel, setLastUsedModel] = useState<string>('');
  const [modelFallbackNotice, setModelFallbackNotice] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<AiStatusResponse | null>(null);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [aiStepText, setAiStepText] = useState('');

  // Custom Script Upload & Per-Mode Metadata State
  const [scriptMeta, setScriptMeta] = useState<ScriptMetadata | null>(null);
  const [userScriptSourceKey, setUserScriptSourceKey] = useState<string>('none');
  const [aiScriptMeta, setAiScriptMeta] = useState<ScriptMetadata | null>(null);
  const [svgScriptMeta, setSvgScriptMeta] = useState<ScriptMetadata | null>(null);
  const [scriptPreviewUrl, setScriptPreviewUrl] = useState<string | null>(null);
  const [aiPreviewUrl, setAiPreviewUrl] = useState<string | null>(null);
  const [scrubTime, setScrubTime] = useState<number>(1.0);
  const [isScrubbingFrame, setIsScrubbingFrame] = useState<boolean>(false);
  const [scriptStageTab, setScriptStageTab] = useState<'preview' | 'code'>('preview');
  const [codeEditorText, setCodeEditorText] = useState<string>('');
  const [codeEditorLoadedPath, setCodeEditorLoadedPath] = useState<string | null>(null);
  const [isCodeDirty, setIsCodeDirty] = useState<boolean>(false);
  const [isSavingCode, setIsSavingCode] = useState<boolean>(false);
  const [codeEditorStatus, setCodeEditorStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const scrubTimerRef = useRef<any>(null);
  const scrubSeqRef = useRef<number>(0);
  const [isLoadingScript, setIsLoadingScript] = useState(false);
  const [samples, setSamples] = useState<SampleScript[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  // Unified Output Configuration State
  const [duration, setDuration] = useState<number>(5.0);
  const [width, setWidth] = useState<number>(1920);
  const [height, setHeight] = useState<number>(1080);
  const [selectedRatio, setSelectedRatio] = useState<string>('fhd');
  const [customDims, setCustomDims] = useState<boolean>(false);
  const [fps, setFps] = useState<number>(30.0);
  const [format, setFormat] = useState<string>('mp4');
  const [transparentBg, setTransparentBg] = useState<boolean>(false);
  const [audioTrack, setAudioTrack] = useState<{
    path: string;
    filename: string;
    size_bytes?: number;
  } | null>(null);
  const [isUploadingAudio, setIsUploadingAudio] = useState<boolean>(false);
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

  const loadScriptPreview = async (
    meta: ScriptMetadata,
    targetMode: 'script' | 'ai' = 'script',
    exactTimeSec?: number
  ) => {
    const clearFn = targetMode === 'ai' ? setAiPreviewUrl : setScriptPreviewUrl;
    if (!meta.success || !meta.script_path) {
      clearFn(null);
      return;
    }
    const seq = ++scrubSeqRef.current;
    const sampleT =
      typeof exactTimeSec === 'number'
        ? Math.max(0, exactTimeSec)
        : Math.min((meta.duration || 2.0) * 0.35, 1.0);
    if (typeof exactTimeSec !== 'number') {
      setScrubTime(Number(sampleT.toFixed(2)));
    }
    setIsScrubbingFrame(true);
    try {
      const frame = await studioApi.render_preview_frame(meta.script_path, sampleT, 960);
      if (seq === scrubSeqRef.current && frame.success && frame.data_url) {
        clearFn(frame.data_url);
      }
    } catch {
      if (seq === scrubSeqRef.current) clearFn(null);
    } finally {
      if (seq === scrubSeqRef.current) setIsScrubbingFrame(false);
    }
  };

  const triggerFrameScrub = (
    meta: ScriptMetadata | null,
    targetMode: 'script' | 'ai',
    nextSec: number
  ) => {
    const maxD = Math.max(0.1, meta?.duration || duration || 5.0);
    const clamped = Math.max(0, Math.min(maxD, Math.round(nextSec * 20) / 20));
    setScrubTime(clamped);
    if (!meta?.success || !meta?.script_path) return;
    if (scrubTimerRef.current) clearTimeout(scrubTimerRef.current);
    scrubTimerRef.current = setTimeout(() => {
      loadScriptPreview(meta, targetMode, clamped);
    }, 150);
  };

  const handleAudioUpload = async (file: File) => {
    setIsUploadingAudio(true);
    setRenderError(null);
    try {
      const res = await studioApi.upload_audio(file);
      if (!res.success || !res.audio_path) {
        setRenderError(res.error || 'Failed to upload audio file.');
        return;
      }
      const nextAudio = {
        path: res.audio_path,
        filename: res.filename || file.name,
        size_bytes: res.size_bytes,
      };
      setAudioTrack(nextAudio);
      liveRef.current.audioTrack = nextAudio;
    } catch (err: any) {
      setRenderError(err?.message || 'Audio upload failed.');
    } finally {
      setIsUploadingAudio(false);
    }
  };

  const handleSaveEditedCode = async () => {
    const activeMeta = creationMode === 'ai' ? aiScriptMeta : scriptMeta;
    if (!activeMeta?.script_path || isSavingCode) return;
    setIsSavingCode(true);
    setCodeEditorStatus(null);
    setRenderError(null);
    try {
      const savedMeta = await studioApi.save_script_source({
        filename: activeMeta.filename || 'edited_scene.py',
        content: codeEditorText,
        width,
        height,
        fps,
        duration,
      });
      if (!savedMeta.success || !savedMeta.script_path) {
        setCodeEditorStatus({
          ok: false,
          msg: savedMeta.error || 'Validation or inspect failed.',
        });
        return;
      }
      setIsCodeDirty(false);
      setCodeEditorLoadedPath(savedMeta.script_path);
      if (creationMode === 'ai') {
        setAiScriptMeta(savedMeta);
        liveRef.current.aiScriptMeta = savedMeta;
        await loadScriptPreview(savedMeta, 'ai', scrubTime);
      } else {
        setScriptMeta(savedMeta);
        liveRef.current.scriptMeta = savedMeta;
        await loadScriptPreview(savedMeta, 'script', scrubTime);
      }
      setCodeEditorStatus({
        ok: true,
        msg: 'Saved, inspected & preview frame refreshed!',
      });
    } catch (err: any) {
      setCodeEditorStatus({ ok: false, msg: err?.message || 'Failed to save script.' });
    } finally {
      setIsSavingCode(false);
    }
  };

  const refreshAeAvailability = async () => {
    setIsCheckingAeStatus(true);
    try {
      const status = await studioApi.get_ae_status();
      setAeStatus(status);
      if (!status.installed) {
        setAeSelectedFormat('jsx');
        setAeAllowLocalExec(false);
      }
    } finally {
      setIsCheckingAeStatus(false);
    }
  };

  const handleExportAfterEffects = () => {
    const rawSvg = (activeSvgSource || svgContent || '').trim();
    if (!rawSvg) return;
    setRenderError(null);
    setAeModalError(null);
    setAeAllowLocalExec(false);
    setAeSelectedFormat('jsx');
    setShowAeExportModal(true);
    void refreshAeAvailability();
  };

  const runAfterEffectsExport = async (targetFormat: 'jsx' | 'aep', consented: boolean) => {
    const rawSvg = (activeSvgSource || svgContent || '').trim();
    if (!rawSvg || isExportingAe) return;
    if (targetFormat === 'aep' && !consented) {
      setAeModalError('Please check the permission box to allow launching Adobe After Effects on this PC, or download lightweight .jsx.');
      return;
    }

    setIsExportingAe(true);
    setRenderError(null);
    setAeModalError(null);
    setAeExportNotice(null);
    try {
      const projStem = (svgFileName || 'RenderPy_SVG_Motion').replace(/\.svg$/i, '').trim() || 'RenderPy_SVG_Motion';
      const fallbackFile = targetFormat === 'aep' ? `${projStem}.aep` : `${projStem}_ae.jsx`;
      const res = await studioApi.export_after_effects_jsx({
        svg_content: rawSvg,
        choreography_plan: svgChoreographyPlan || undefined,
        width,
        height,
        fps,
        duration,
        project_name: projStem,
        target_format: targetFormat,
        allow_local_ae_exec: targetFormat === 'aep' ? consented : false,
        separate_layers: aeSeparateLayers,
      });
      if (!res.success || !res.blob) {
        setAeModalError(res.error || 'Failed to generate After Effects export.');
        return;
      }
      const downloadedName = res.filename || fallbackFile;
      triggerBrowserBlobDownload(res.blob, downloadedName);
      setShowAeExportModal(false);
      setAeExportNotice(
        targetFormat === 'aep'
          ? `Downloaded ${downloadedName} — Native Adobe After Effects project compiled and ready to open!`
          : `Downloaded ${downloadedName} — Open After Effects → File → Scripts → Run Script File.`
      );
    } finally {
      setIsExportingAe(false);
    }
  };

  const handlePasteSvgSubmit = async () => {
    const raw = svgPasteCode.trim();
    if (!raw || !raw.toLowerCase().includes('<svg')) {
      setSvgPasteError('Please paste valid SVG XML containing an <svg> element.');
      return;
    }
    const cleanNameRaw = svgPasteName.trim() || 'Pasted Vector Scene';
    const cleanFileName = cleanNameRaw.toLowerCase().endsWith('.svg')
      ? cleanNameRaw
      : `${cleanNameRaw}.svg`;
    setSvgPasteError(null);
    setShowSvgPasteModal(false);
    setSvgPasteCode('');
    setSvgPasteName('');
    setRenderError(null);
    setSvgContent(raw);
    setSvgFileName(cleanFileName);
    clearSvgStageState();
    setIsParsingSvg(true);
    try {
      const res = await studioApi.parse_svg(raw);
      if (res.success) {
        setSvgMetadata({
          elements_count: res.elements_count,
          viewBox: res.viewBox,
          palette: res.palette,
          total_path_length: res.total_path_length,
        });
      } else {
        setRenderError(res.error || 'Failed to parse pasted SVG geometry.');
      }
    } catch (err: any) {
      setRenderError(err?.message || 'Error parsing pasted SVG.');
    } finally {
      setIsParsingSvg(false);
    }
  };

  useEffect(() => {
    if (!reopenRequest) return;
    reopenArrivedRef.current = true;
    const { video } = reopenRequest;
    setRenderError(null);

    if (video.source_mode === 'icon') {
      setCreationMode('icon_animator');
      return;
    }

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
              if (res.metadata) setSvgScriptMeta(res.metadata);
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
      const targetMode: StudioCreationMode = video.source_mode === 'ai' ? 'ai' : 'script';
      setCreationMode(targetMode);
      if (targetMode === 'ai' && video.title) {
        setPrompt(video.title);
      }
      setDuration(video.duration || 5.0);
      setWidth(video.width || 1920);
      setHeight(video.height || 1080);
      setFps(video.fps || 30.0);
      const matchedRatio = ASPECT_RATIO_PRESETS.find(
        (r) => r.w === (video.width || 1920) && r.h === (video.height || 1080)
      );
      if (matchedRatio) {
        setSelectedRatio(matchedRatio.id);
        setCustomDims(false);
      } else {
        setCustomDims(true);
      }
      setCompletedOutput(video.rel_path);
      setCompletedVideoId(video.id);
      setVideoCacheKey(Date.now());
      if (targetMode === 'script') {
        setUserScriptSourceKey(`reopen:${video.id}`);
      }
      setIsLoadingScript(true);
      studioApi
        .upload_script(`${video.title || 'project'}.py`, video.script_code)
        .then((meta) => {
          if (targetMode === 'ai') {
            setAiScriptMeta(meta);
          } else {
            setScriptMeta(meta);
            loadScriptPreview(meta);
          }
        })
        .finally(() => setIsLoadingScript(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reopenRequest]);

  useEffect(() => {
    let active = true;
    studioApi
      .get_ai_status(selectedModel)
      .then((status) => {
        if (!active) return;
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
    return () => {
      active = false;
    };
  }, [selectedModel]);

  useEffect(() => {
    let active = true;
    studioApi.get_sample_scripts().then((s) => active && setSamples(s)).catch(() => {});

    const onKeysUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<AiStatusResponse>)?.detail;
      if (active && detail) setAiStatus(detail);
    };
    window.addEventListener('renderpy:ai-keys-updated', onKeysUpdated);

    // Hydrate saved per-user workspace snapshot from SQLite
    (async () => {
      try {
        const wsRes = await studioApi.getWorkspaceState();
        if (!active || reopenArrivedRef.current || !wsRes.success || !wsRes.state) {
          return;
        }
        const st = wsRes.state;
        const us = st.unified_studio || {};

        if (typeof us.prompt === 'string') {
          setPrompt(us.prompt);
          liveRef.current.prompt = us.prompt;
        }
        if (typeof us.selectedModel === 'string' && us.selectedModel) {
          setSelectedModel(us.selectedModel);
          liveRef.current.selectedModel = us.selectedModel;
        }
        if (typeof us.strictModel === 'boolean') {
          setStrictModel(us.strictModel);
          liveRef.current.strictModel = us.strictModel;
        }
        if (typeof us.duration === 'number') setDuration(us.duration);
        if (typeof us.width === 'number') setWidth(us.width);
        if (typeof us.height === 'number') setHeight(us.height);
        if (typeof us.selectedRatio === 'string') setSelectedRatio(us.selectedRatio);
        if (typeof us.customDims === 'boolean') setCustomDims(us.customDims);
        if (typeof us.fps === 'number') setFps(us.fps);
        if (typeof us.format === 'string') setFormat(us.format);
        if (typeof us.transparentBg === 'boolean') setTransparentBg(us.transparentBg);
        if (us.audioTrack && typeof us.audioTrack.path === 'string') {
          setAudioTrack(us.audioTrack);
        }
        if (typeof us.preset === 'string') setPreset(us.preset);

        if (typeof us.svgContent === 'string' && us.svgContent.trim()) {
          setSvgContent(us.svgContent);
          setSvgFileName(us.svgFileName || 'saved_scene.svg');
          if (typeof us.svgCustomPrompt === 'string') setSvgCustomPrompt(us.svgCustomPrompt);
          liveRef.current.svgContent = us.svgContent;
          liveRef.current.svgFileName = us.svgFileName || 'saved_scene.svg';

          studioApi.parse_svg(us.svgContent).then((parsed) => {
            if (active && parsed.success) {
              setSvgMetadata({
                elements_count: parsed.elements_count,
                viewBox: parsed.viewBox,
                palette: parsed.palette,
                total_path_length: parsed.total_path_length,
              });
            }
          });

          if (us.svgChoreographyPlan) {
            const planClone = JSON.parse(JSON.stringify(us.svgChoreographyPlan)) as ChoreographyPlan;
            const origClone = us.originalChoreoPlan
              ? (JSON.parse(JSON.stringify(us.originalChoreoPlan)) as ChoreographyPlan)
              : (JSON.parse(JSON.stringify(us.svgChoreographyPlan)) as ChoreographyPlan);
            setActiveSvgSource(us.svgContent);
            setSvgChoreographyPlan(planClone);
            setOriginalChoreoPlan(origClone);
            setStageViewMode('live');
            liveRef.current.activeSvgSource = us.svgContent;
            liveRef.current.svgChoreographyPlan = planClone;

            studioApi
              .recompile_svg_animation({
                svg_content: us.svgContent,
                choreography_plan: planClone,
                duration: us.duration || 5.0,
                width: us.width || 1920,
                height: us.height || 1080,
                fps: us.fps || 30,
              })
              .then((recRes) => {
                if (!active) return;
                if (recRes.success) {
                  if (recRes.metadata) setSvgScriptMeta(recRes.metadata);
                  if (recRes.stage_bundle) setSvgStageBundle(recRes.stage_bundle);
                  if (recRes.choreography_plan) setSvgChoreographyPlan(recRes.choreography_plan);
                  if (recRes.choreography_summary) setSvgChoreographySummary(recRes.choreography_summary);
                }
              })
              .catch(() => {});
          }
        }

        if (typeof us.aiScriptPath === 'string' && us.aiScriptPath) {
          studioApi.inspect_script(us.aiScriptPath).then((meta) => {
            if (active && meta.success) {
              setAiScriptMeta(meta);
              liveRef.current.aiScriptMeta = meta;
              loadScriptPreview(meta, 'ai');
            }
          });
        }

        if (typeof us.customScriptPath === 'string' && us.customScriptPath) {
          if (typeof us.userScriptSourceKey === 'string') {
            setUserScriptSourceKey(us.userScriptSourceKey);
          }
          studioApi.inspect_script(us.customScriptPath).then((meta) => {
            if (active && meta.success) {
              setScriptMeta(meta);
              liveRef.current.scriptMeta = meta;
              loadScriptPreview(meta);
            }
          });
        }

        if (
          st.active_mode &&
          !reopenArrivedRef.current &&
          (st.active_mode === 'ai' ||
            st.active_mode === 'svg' ||
            st.active_mode === 'icon_animator' ||
            st.active_mode === 'script')
        ) {
          setCreationMode(st.active_mode);
          liveRef.current.creationMode = st.active_mode;
        }
      } catch {
        // non-fatal workspace load fallback
      } finally {
        if (active) {
          isWsHydratedRef.current = true;
          setIsWorkspaceHydrated(true);
        }
      }
    })();

    return () => {
      active = false;
      window.removeEventListener('renderpy:ai-keys-updated', onKeysUpdated);
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (wsSaveTimerRef.current) clearTimeout(wsSaveTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalFrames = Math.max(1, Math.round(duration * fps));

  const syncRatioState = (w: number, h: number) => {
    const matched = ASPECT_RATIO_PRESETS.find((r) => r.w === w && r.h === h);
    if (matched) {
      setSelectedRatio(matched.id);
      setCustomDims(false);
    } else {
      setCustomDims(true);
    }
  };

  const handleSelectRatio = (presetItem: AspectRatioCard) => {
    setSelectedRatio(presetItem.id);
    setWidth(presetItem.w);
    setHeight(presetItem.h);
    setCustomDims(false);
  };

  const handleFileUpload = async (file: File) => {
    try {
      setIsLoadingScript(true);
      setRenderError(null);
      const text = await file.text();
      const meta = await studioApi.upload_script(file.name, text);
      setScriptMeta(meta);
      setUserScriptSourceKey(`upload:${file.name}:${Date.now()}`);
      if (meta.success) {
        if (meta.duration) setDuration(meta.duration);
        if (meta.width) setWidth(meta.width);
        if (meta.height) setHeight(meta.height);
        if (meta.fps) setFps(meta.fps);
        if (meta.width && meta.height) syncRatioState(meta.width, meta.height);
        loadScriptPreview(meta);
      } else {
        setScriptPreviewUrl(null);
        if (meta.error) setRenderError(meta.error);
      }
    } catch (err: any) {
      setScriptPreviewUrl(null);
      setScriptMeta({ success: false, error: err?.message || 'Failed to upload script' });
    } finally {
      setIsLoadingScript(false);
    }
  };

  const executeRender = async (
    scriptPath: string,
    opts?: { preserveVideo?: boolean; switchToVideoOnComplete?: boolean }
  ) => {
    const cur = liveRef.current;
    const curMode = cur.creationMode;
    const curDuration = cur.duration;
    const curWidth = cur.width;
    const curHeight = cur.height;
    const curFps = cur.fps;
    const curFormat = cur.format;
    const curPreset = cur.preset;
    const curTotalFrames = Math.max(1, Math.round(curDuration * curFps));

    setRenderError(null);
    if (!opts?.preserveVideo) {
      setCompletedOutput(null);
      setCompletedVideoId(null);
    }
    setIsRendering(true);
    setRenderProgress({
      percent: 0,
      frame: 0,
      total_frames: curTotalFrames,
      fps: 0,
      eta_seconds: 0,
    });

    const derivedTitle =
      curMode === 'svg'
        ? (cur.svgChoreographyPlan?.scene_summary || cur.svgFileName.replace(/\.svg$/i, '') || 'SVG Animation').slice(0, 80)
        : curMode === 'ai'
        ? (cur.prompt.trim() || 'AI Vector Animation').slice(0, 80)
        : (cur.scriptMeta?.filename?.replace(/\.py$/i, '') || 'Python Script Animation').slice(0, 80);

    try {
      const res = await studioApi.start_render({
        script_path: scriptPath,
        duration: curDuration,
        width: curWidth,
        height: curHeight,
        fps: curFps,
        format: curFormat,
        transparent: Boolean(cur.transparentBg && curFormat !== 'mp4'),
        audio_path:
          curFormat !== 'png' && curFormat !== 'gif' ? cur.audioTrack?.path || undefined : undefined,
        preset: curPreset,
        force: true,
        title: derivedTitle,
        source_mode: curMode === 'svg' ? 'svg' : curMode === 'ai' ? 'ai' : 'script',
        svg_content: curMode === 'svg' ? cur.activeSvgSource || cur.svgContent.trim() : undefined,
        choreography_plan: curMode === 'svg' ? cur.svgChoreographyPlan || undefined : undefined,
      });

      if (!res.success) {
        setRenderError(res.error || 'Failed to start render');
        setIsRendering(false);
        setIsReRenderingFromInspector(false);
        setGlobalRender(null);
        return;
      }

      setGlobalRender({
        active: true,
        percent: 0,
        mode: curMode,
        label: derivedTitle,
      });

      const jobId = res.job_id;
      activeJobIdRef.current = jobId || null;

      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = setInterval(async () => {
        try {
          const status = await studioApi.get_render_status(jobId);
          if (status.progress) {
            const pct = Math.round(status.progress.percent ?? 0);
            setRenderProgress({
              percent: status.progress.percent ?? 0,
              frame: status.progress.frame ?? 0,
              total_frames: status.progress.total_frames ?? totalFrames,
              fps: status.progress.fps ?? 0,
              eta_seconds: status.progress.eta_seconds ?? 0,
            });
            setGlobalRender({
              active: true,
              percent: pct,
              mode: curMode,
              label: derivedTitle,
            });
          }

          if (!status.running) {
            clearInterval(pollIntervalRef.current);
            activeJobIdRef.current = null;
            setIsRendering(false);
            setIsReRenderingFromInspector(false);
            setGlobalRender(null);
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
      setGlobalRender(null);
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
      const modelDisplayName = activeModelObj ? activeModelObj.name : selectedModel;

      setIsGeneratingScript(true);
      setModelFallbackNotice(null);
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
          strict_model: strictModel,
        });

        if (!aiRes.success || !aiRes.script_path) {
          throw new Error(aiRes.error || 'AI script generation failed.');
        }

        if (aiRes.fallback_used && aiRes.model_used) {
          setModelFallbackNotice(
            `Requested ${aiRes.requested_model || selectedModel}, switched to ${aiRes.model_used}${
              aiRes.fallback_reason ? ` (${aiRes.fallback_reason})` : ''
            }`
          );
        }

        const nextAiMeta: ScriptMetadata = aiRes.inspection || {
          success: true,
          script_path: aiRes.script_path,
          filename: aiRes.filename,
          width,
          height,
          fps,
          duration,
        };
        setAiScriptMeta(nextAiMeta);
        liveRef.current.aiScriptMeta = nextAiMeta;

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

      const activeModelObj = availableModels.find((m) => m.id === selectedModel);
      const modelDisplayName = activeModelObj ? activeModelObj.name : selectedModel;
      const customConcept = svgCustomPrompt.trim();
      setIsGeneratingScript(true);
      setModelFallbackNotice(null);
      setSvgChoreographySummary(null);
      setSvgQaReport(null);
      setAiStepText(
        customConcept
          ? `${modelDisplayName}: inspecting SVG & choreographing...`
          : `${modelDisplayName}: analyzing SVG & verifying preview frames...`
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
          strict_model: strictModel,
        });

        if (!svgRes.success || !svgRes.script_path) {
          throw new Error(svgRes.error || 'SVG animation script generation failed.');
        }

        if (svgRes.fallback_used && svgRes.model_used) {
          setModelFallbackNotice(
            `Requested ${svgRes.requested_model || selectedModel}, switched to ${svgRes.model_used}${
              svgRes.fallback_reason ? ` (${svgRes.fallback_reason})` : ''
            }`
          );
        }

        if (svgRes.metadata) setSvgScriptMeta(svgRes.metadata);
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
      if (res.metadata) setSvgScriptMeta(res.metadata);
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
      setGlobalRender(null);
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

  // Synchronous ref mirror to prevent stale closures inside Copilot turn adapters
  const liveRef = useRef({
    creationMode,
    prompt,
    selectedModel,
    strictModel,
    svgContent,
    svgFileName,
    activeSvgSource,
    svgChoreographyPlan,
    originalChoreoPlan,
    svgStageBundle,
    stageViewMode,
    selectedLayerKey,
    aiScriptMeta,
    svgScriptMeta,
    scriptMeta,
    userScriptSourceKey,
    scriptPreviewUrl,
    duration,
    width,
    height,
    fps,
    format,
    transparentBg,
    audioTrack,
    preset,
    selectedRatio,
    customDims,
    isRendering,
    isReRenderingFromInspector,
    isGeneratingScript,
    renderError,
  });

  liveRef.current = {
    creationMode,
    prompt,
    selectedModel,
    strictModel,
    svgContent,
    svgFileName,
    activeSvgSource,
    svgChoreographyPlan,
    originalChoreoPlan,
    svgStageBundle,
    stageViewMode,
    selectedLayerKey,
    aiScriptMeta,
    svgScriptMeta,
    scriptMeta,
    userScriptSourceKey,
    scriptPreviewUrl,
    duration,
    width,
    height,
    fps,
    format,
    transparentBg,
    audioTrack,
    preset,
    selectedRatio,
    customDims,
    isRendering,
    isReRenderingFromInspector,
    isGeneratingScript,
    renderError,
  };

  const activeAssetKey =
    creationMode === 'svg'
      ? `svg:${svgFileName || 'inline'}:${svgContent.length}`
      : creationMode === 'ai'
      ? `ai:reopen:${reopenRequest?.seq ?? 0}`
      : creationMode === 'script'
      ? `script:${userScriptSourceKey}`
      : 'icon_animator';

  useEffect(() => {
    if (creationMode === 'icon_animator') return;
    const modeScriptPath =
      creationMode === 'ai'
        ? aiScriptMeta?.script_path
        : creationMode === 'svg'
        ? svgScriptMeta?.script_path
        : scriptMeta?.script_path;

    const selectedGroup = svgChoreographyPlan?.groups?.find((g) => g.name === selectedLayerKey);
    updateSummary({
      mode: creationMode,
      specs: { duration, width, height, fps, format, preset },
      selectedLayerKey,
      selectedLayerLabel: selectedGroup?.label,
      hasSvg: Boolean(svgContent.trim()),
      hasStage: Boolean(svgStageBundle && svgChoreographyPlan),
      hasScript: Boolean(modeScriptPath),
      isRendering: isRendering || isReRenderingFromInspector,
      isGenerating: isGeneratingScript || isParsingSvg,
      errorText: renderError,
      assetKey: activeAssetKey,
      preferredModel: selectedModel,
      strictModel,
    });
  }, [
    creationMode,
    duration,
    width,
    height,
    fps,
    format,
    transparentBg,
    audioTrack,
    preset,
    selectedLayerKey,
    svgContent,
    svgStageBundle,
    svgChoreographyPlan,
    aiScriptMeta,
    svgScriptMeta,
    scriptMeta,
    isRendering,
    isReRenderingFromInspector,
    isGeneratingScript,
    isParsingSvg,
    renderError,
    activeAssetKey,
    selectedModel,
    strictModel,
    updateSummary,
  ]);

  // Auto-save per-user Unified Studio snapshot & active mode to SQLite
  useEffect(() => {
    if (!isWsHydratedRef.current) return;
    if (wsSaveTimerRef.current) clearTimeout(wsSaveTimerRef.current);
    wsSaveTimerRef.current = setTimeout(() => {
      const s = liveRef.current;
      studioApi.saveWorkspaceState({
        active_mode: s.creationMode,
        unified_studio: {
          prompt: s.prompt,
          selectedModel: s.selectedModel,
          strictModel: s.strictModel,
          duration: s.duration,
          width: s.width,
          height: s.height,
          selectedRatio: s.selectedRatio,
          customDims: s.customDims,
          fps: s.fps,
          format: s.format,
          transparentBg: s.transparentBg,
          audioTrack: s.audioTrack,
          preset: s.preset,
          svgContent: s.svgContent,
          svgFileName: s.svgFileName,
          svgCustomPrompt,
          svgChoreographyPlan: s.svgChoreographyPlan,
          originalChoreoPlan: s.originalChoreoPlan,
          aiScriptPath: s.aiScriptMeta?.script_path || null,
          customScriptPath: s.scriptMeta?.script_path || null,
          userScriptSourceKey: s.userScriptSourceKey,
        },
      });
    }, 500);
    return () => {
      if (wsSaveTimerRef.current) clearTimeout(wsSaveTimerRef.current);
    };
  }, [
    creationMode,
    prompt,
    selectedModel,
    strictModel,
    duration,
    width,
    height,
    selectedRatio,
    customDims,
    fps,
    format,
    transparentBg,
    audioTrack,
    preset,
    svgContent,
    svgFileName,
    svgCustomPrompt,
    svgChoreographyPlan,
    originalChoreoPlan,
    aiScriptMeta?.script_path,
    scriptMeta?.script_path,
    userScriptSourceKey,
  ]);

  useEffect(() => {
    const flushStudio = () => {
      if (!isWsHydratedRef.current) return;
      const s = liveRef.current;
      studioApi.saveWorkspaceState(
        {
          active_mode: s.creationMode,
          unified_studio: {
            prompt: s.prompt,
            selectedModel: s.selectedModel,
            strictModel: s.strictModel,
            duration: s.duration,
            width: s.width,
            height: s.height,
            selectedRatio: s.selectedRatio,
            customDims: s.customDims,
            fps: s.fps,
            format: s.format,
            transparentBg: s.transparentBg,
            audioTrack: s.audioTrack,
            preset: s.preset,
            svgContent: s.svgContent,
            svgFileName: s.svgFileName,
            svgCustomPrompt,
            svgChoreographyPlan: s.svgChoreographyPlan,
            originalChoreoPlan: s.originalChoreoPlan,
            aiScriptPath: s.aiScriptMeta?.script_path || null,
            customScriptPath: s.scriptMeta?.script_path || null,
            userScriptSourceKey: s.userScriptSourceKey,
          },
        },
        true
      );
    };
    window.addEventListener('pagehide', flushStudio);
    return () => {
      window.removeEventListener('pagehide', flushStudio);
    };
  }, [svgCustomPrompt]);

  // Auto-load editable Python source whenever active script changes in AI or Script mode
  const activeEditableScriptPath =
    creationMode === 'ai'
      ? aiScriptMeta?.script_path
      : creationMode === 'script'
      ? scriptMeta?.script_path
      : undefined;

  useEffect(() => {
    if (!activeEditableScriptPath || activeEditableScriptPath === codeEditorLoadedPath) return;
    let active = true;
    studioApi.read_script_source(activeEditableScriptPath).then((res) => {
      if (!active) return;
      if (res.success && typeof res.code === 'string') {
        setCodeEditorText(res.code);
        setCodeEditorLoadedPath(activeEditableScriptPath);
        setIsCodeDirty(false);
        setCodeEditorStatus(null);
      }
    });
    return () => {
      active = false;
    };
  }, [activeEditableScriptPath, codeEditorLoadedPath]);

  useEffect(() => {
    const adapter = {
      getContext: () => {
        const s = liveRef.current;
        const modeScriptPath =
          s.creationMode === 'ai'
            ? s.aiScriptMeta?.script_path
            : s.creationMode === 'svg'
            ? s.svgScriptMeta?.script_path
            : s.scriptMeta?.script_path;

        return {
          mode: s.creationMode,
          prompt: s.prompt,
          preferred_model: s.selectedModel,
          specs: {
            duration: s.duration,
            width: s.width,
            height: s.height,
            fps: s.fps,
            format: s.format,
            preset: s.preset,
          },
          has_svg: Boolean(s.svgContent.trim()),
          svg_filename: s.svgFileName,
          has_stage: Boolean(s.svgStageBundle && s.svgChoreographyPlan),
          choreography_plan: s.svgChoreographyPlan || undefined,
          selected_layer_key: s.selectedLayerKey,
          script_path: modeScriptPath || undefined,
          has_script: Boolean(modeScriptPath),
          error_text: s.renderError,
        };
      },

      captureSnapshot: () => {
        const s = liveRef.current;
        return {
          creationMode: s.creationMode,
          prompt: s.prompt,
          svgContent: s.svgContent,
          svgFileName: s.svgFileName,
          specs: {
            duration: s.duration,
            width: s.width,
            height: s.height,
            fps: s.fps,
            format: s.format,
            preset: s.preset,
          },
          selectedRatio: s.selectedRatio,
          customDims: s.customDims,
          svgChoreographyPlan: s.svgChoreographyPlan
            ? (JSON.parse(JSON.stringify(s.svgChoreographyPlan)) as ChoreographyPlan)
            : null,
          svgStageBundle: s.svgStageBundle,
          activeSvgSource: s.activeSvgSource,
          svgScriptMeta: s.svgScriptMeta,
          stageViewMode: s.stageViewMode,
          aiScriptMeta: s.aiScriptMeta,
          scriptMeta: s.scriptMeta,
          userScriptSourceKey: s.userScriptSourceKey,
          scriptPreviewUrl: s.scriptPreviewUrl,
          renderError: s.renderError,
        };
      },

      restoreSnapshot: (snap: any) => {
        if (!snap) return;
        if (snap.creationMode && snap.creationMode !== liveRef.current.creationMode) {
          setCreationMode(snap.creationMode);
          liveRef.current.creationMode = snap.creationMode;
        }
        if (typeof snap.prompt === 'string') {
          setPrompt(snap.prompt);
          liveRef.current.prompt = snap.prompt;
        }
        if (typeof snap.svgContent === 'string') {
          setSvgContent(snap.svgContent);
          liveRef.current.svgContent = snap.svgContent;
        }
        if (typeof snap.svgFileName === 'string') {
          setSvgFileName(snap.svgFileName);
          liveRef.current.svgFileName = snap.svgFileName;
        }
        if (snap.specs) {
          setDuration(snap.specs.duration);
          setWidth(snap.specs.width);
          setHeight(snap.specs.height);
          setFps(snap.specs.fps);
          setFormat(snap.specs.format);
          setPreset(snap.specs.preset);
          liveRef.current.duration = snap.specs.duration;
          liveRef.current.width = snap.specs.width;
          liveRef.current.height = snap.specs.height;
          liveRef.current.fps = snap.specs.fps;
          liveRef.current.format = snap.specs.format;
          liveRef.current.preset = snap.specs.preset;
        }
        if (typeof snap.selectedRatio === 'string') {
          setSelectedRatio(snap.selectedRatio);
          liveRef.current.selectedRatio = snap.selectedRatio;
        }
        if (typeof snap.customDims === 'boolean') {
          setCustomDims(snap.customDims);
          liveRef.current.customDims = snap.customDims;
        }
        if ('svgChoreographyPlan' in snap) {
          setSvgChoreographyPlan(snap.svgChoreographyPlan);
          liveRef.current.svgChoreographyPlan = snap.svgChoreographyPlan;
        }
        if ('svgStageBundle' in snap) {
          setSvgStageBundle(snap.svgStageBundle);
          liveRef.current.svgStageBundle = snap.svgStageBundle;
        }
        if ('activeSvgSource' in snap) {
          setActiveSvgSource(snap.activeSvgSource);
          liveRef.current.activeSvgSource = snap.activeSvgSource;
        }
        if ('svgScriptMeta' in snap) {
          setSvgScriptMeta(snap.svgScriptMeta);
          liveRef.current.svgScriptMeta = snap.svgScriptMeta;
        }
        if (snap.stageViewMode) {
          setStageViewMode(snap.stageViewMode);
          liveRef.current.stageViewMode = snap.stageViewMode;
        }
        if ('aiScriptMeta' in snap) {
          setAiScriptMeta(snap.aiScriptMeta);
          liveRef.current.aiScriptMeta = snap.aiScriptMeta;
        }
        if (typeof snap.userScriptSourceKey === 'string') {
          setUserScriptSourceKey(snap.userScriptSourceKey);
          liveRef.current.userScriptSourceKey = snap.userScriptSourceKey;
        }
        if ('scriptMeta' in snap) {
          setScriptMeta(snap.scriptMeta);
          liveRef.current.scriptMeta = snap.scriptMeta;
          if (snap.scriptMeta?.success && snap.scriptMeta?.script_path) {
            loadScriptPreview(snap.scriptMeta);
          } else {
            setScriptPreviewUrl(snap.scriptPreviewUrl || null);
          }
        }
        setRenderError(snap.renderError ?? null);
        liveRef.current.renderError = snap.renderError ?? null;
      },

      applyImmediateActions: async (
        actions: AgentAction[],
        effectiveMode?: StudioCreationMode
      ): Promise<{ notice?: string; assetKey?: string }> => {
        const targetMode = effectiveMode || liveRef.current.creationMode;
        liveRef.current.creationMode = targetMode;
        let nextUserScriptKey = liveRef.current.userScriptSourceKey;
        let nextDuration = liveRef.current.duration;
        let nextWidth = liveRef.current.width;
        let nextHeight = liveRef.current.height;
        let nextFps = liveRef.current.fps;
        let nextFormat = liveRef.current.format;
        let nextPreset = liveRef.current.preset;
        const notices: string[] = [];

        for (const act of actions) {
          if (act.type === 'create_svg_asset') {
            const p = act.payload || {};
            const svgText = String(p.svg_content || '').trim();
            if (!svgText) continue;
            const rawName = String(p.name || 'copilot_scene.svg').trim();
            const svgName = rawName.toLowerCase().endsWith('.svg') ? rawName : `${rawName}.svg`;
            setSvgContent(svgText);
            setSvgFileName(svgName);
            clearSvgStageState();
            liveRef.current.svgContent = svgText;
            liveRef.current.svgFileName = svgName;
            liveRef.current.activeSvgSource = '';
            liveRef.current.svgChoreographyPlan = null;
            liveRef.current.svgStageBundle = null;
            try {
              const parsed = await studioApi.parse_svg(svgText);
              if (parsed.success) {
                setSvgMetadata({
                  elements_count: parsed.elements_count,
                  viewBox: parsed.viewBox,
                  palette: parsed.palette,
                  total_path_length: parsed.total_path_length,
                });
              }
            } catch {
              // ignore non-critical parse warning
            }
            notices.push(`Created SVG "${svgName}" in SVG Motion.`);
          } else if (act.type === 'set_specs') {
            const p = act.payload || {};
            if (typeof p.duration === 'number') {
              nextDuration = p.duration;
              setDuration(nextDuration);
              liveRef.current.duration = nextDuration;
            }
            if (typeof p.width === 'number') {
              nextWidth = p.width;
              setWidth(nextWidth);
              liveRef.current.width = nextWidth;
            }
            if (typeof p.height === 'number') {
              nextHeight = p.height;
              setHeight(nextHeight);
              liveRef.current.height = nextHeight;
            }
            if (typeof p.width === 'number' || typeof p.height === 'number') {
              syncRatioState(nextWidth, nextHeight);
            }
            if (typeof p.fps === 'number') {
              nextFps = p.fps;
              setFps(nextFps);
              liveRef.current.fps = nextFps;
            }
            if (typeof p.format === 'string') {
              nextFormat = p.format;
              setFormat(nextFormat);
              liveRef.current.format = nextFormat;
              if (nextFormat === 'mp4') setTransparentBg(false);
            }
            if (typeof p.preset === 'string') {
              nextPreset = p.preset;
              setPreset(nextPreset);
              liveRef.current.preset = nextPreset;
            }
            notices.push('Updated render specs.');
          } else if (act.type === 'patch_choreography') {
            const incoming = act.payload?.plan as ChoreographyPlan | undefined;
            if (incoming) {
              const bundle = liveRef.current.svgStageBundle;
              const synced = applyCardWaveOrder(
                incoming,
                incoming.card_wave_order || 'off',
                bundle
              );
              setSvgChoreographyPlan(synced);
              setStageViewMode('live');
              setLastUsedModel('ai-copilot-patch');
              liveRef.current.svgChoreographyPlan = synced;
              liveRef.current.stageViewMode = 'live';
              notices.push('Updated SVG Live Stage choreography.');
            }
          } else if (act.type === 'generate_svg_choreography') {
            const svgText = liveRef.current.svgContent.trim();
            if (!svgText) {
              notices.push('Please upload or choose an SVG first.');
              continue;
            }
            const concept = String(act.payload?.concept_prompt || '').trim();
            if (concept) setSvgCustomPrompt(concept);
            setRenderError(null);
            setIsGeneratingScript(true);
            liveRef.current.isGeneratingScript = true;
            setAiStepText('Copilot is analyzing SVG geometry & generating Live Stage...');
            try {
              const svgRes = await studioApi.generate_svg_animation({
                svg_content: svgText,
                preset: concept ? 'custom_ai' : 'auto',
                prompt: concept,
                duration: nextDuration,
                width: nextWidth,
                height: nextHeight,
                fps: nextFps,
                model: liveRef.current.selectedModel,
                strict_model: liveRef.current.strictModel,
              });
              if (svgRes.success && svgRes.script_path) {
                if (svgRes.metadata) {
                  setSvgScriptMeta(svgRes.metadata);
                  liveRef.current.svgScriptMeta = svgRes.metadata;
                }
                if (svgRes.choreography_summary) setSvgChoreographySummary(svgRes.choreography_summary);
                setActiveSvgSource(svgText);
                liveRef.current.activeSvgSource = svgText;
                const cplan = svgRes.choreography_plan || null;
                setSvgChoreographyPlan(cplan);
                liveRef.current.svgChoreographyPlan = cplan;
                setOriginalChoreoPlan(
                  cplan ? (JSON.parse(JSON.stringify(cplan)) as ChoreographyPlan) : null
                );
                setSvgStageBundle(svgRes.stage_bundle || null);
                liveRef.current.svgStageBundle = svgRes.stage_bundle || null;
                if (svgRes.qa_report) setSvgQaReport(svgRes.qa_report);
                if (svgRes.model_used) setLastUsedModel(svgRes.model_used);
                if (cplan && svgRes.stage_bundle) {
                  const firstFocus = cplan.groups.find(
                    (g) => g.role === 'card' || g.role === 'floating_badge'
                  );
                  setSelectedLayerKey(firstFocus ? firstFocus.name : '__scene__');
                  setSelectionSource('list');
                  setStageViewMode('live');
                  liveRef.current.stageViewMode = 'live';
                }
                notices.push('Generated Live Stage choreography.');
              } else {
                setRenderError(svgRes.error || 'SVG choreography generation failed.');
              }
            } finally {
              setIsGeneratingScript(false);
              liveRef.current.isGeneratingScript = false;
            }
          } else if (act.type === 'update_script' || act.type === 'fix_script') {
            const sp = act.payload?.script_path as string | undefined;
            const insp = act.payload?.inspection as ScriptMetadata | undefined;
            if (sp) {
              const nextMeta: ScriptMetadata = {
                ...(insp || { success: true }),
                success: true,
                script_path: sp,
              };
              setRenderError(null);
              liveRef.current.renderError = null;
              if (targetMode === 'ai') {
                setAiScriptMeta(nextMeta);
                liveRef.current.aiScriptMeta = nextMeta;
                if (act.payload?.title) {
                  setPrompt(String(act.payload.title));
                  liveRef.current.prompt = String(act.payload.title);
                }
                await loadScriptPreview(nextMeta, 'ai');
                notices.push('Prepared updated AI Python script.');
              } else {
                setScriptMeta(nextMeta);
                liveRef.current.scriptMeta = nextMeta;
                if (nextUserScriptKey === 'none') {
                  nextUserScriptKey = `agent:${sp}`;
                  setUserScriptSourceKey(nextUserScriptKey);
                  liveRef.current.userScriptSourceKey = nextUserScriptKey;
                }
                await loadScriptPreview(nextMeta, 'script');
                notices.push('Applied verified Python script.');
              }
            }
          }
        }
        const computedAssetKey =
          targetMode === 'svg'
            ? `svg:${liveRef.current.svgFileName || 'inline'}:${liveRef.current.svgContent.length}`
            : targetMode === 'ai'
            ? `ai:reopen:${reopenRequest?.seq ?? 0}`
            : targetMode === 'script'
            ? `script:${nextUserScriptKey}`
            : 'icon_animator';
        return { notice: notices.join(' ') || undefined, assetKey: computedAssetKey };
      },

      executeConfirmedAction: async (action: AgentAction): Promise<{ ok: boolean; notice?: string }> => {
        if (action.type === 'update_script' || action.type === 'fix_script') {
          const sp = action.payload?.script_path as string | undefined;
          const insp = action.payload?.inspection as ScriptMetadata | undefined;
          if (!sp) return { ok: false, notice: 'Missing verified script path.' };
          const nextMeta: ScriptMetadata = {
            ...(insp || { success: true }),
            success: true,
            script_path: sp,
          };
          setRenderError(null);
          liveRef.current.renderError = null;
          if (liveRef.current.creationMode === 'ai') {
            setAiScriptMeta(nextMeta);
            liveRef.current.aiScriptMeta = nextMeta;
            await loadScriptPreview(nextMeta, 'ai');
          } else {
            setScriptMeta(nextMeta);
            liveRef.current.scriptMeta = nextMeta;
            await loadScriptPreview(nextMeta, 'script');
          }
          return { ok: true, notice: `Loaded ${nextMeta.filename || 'verified script'}.` };
        }

        if (action.type === 'start_render') {
          const cur = liveRef.current;
          if (cur.isRendering || cur.isGeneratingScript || cur.isReRenderingFromInspector) {
            return { ok: false, notice: 'A render is already running. Wait or cancel it first.' };
          }
          if (cur.creationMode === 'svg') {
            if (!cur.svgContent.trim()) {
              return { ok: false, notice: 'No SVG loaded.' };
            }
            if (cur.svgChoreographyPlan && cur.activeSvgSource) {
              setRenderError(null);
              setIsReRenderingFromInspector(true);
              try {
                const res = await studioApi.recompile_svg_animation({
                  svg_content: cur.activeSvgSource,
                  choreography_plan: cur.svgChoreographyPlan,
                  duration: cur.duration,
                  width: cur.width,
                  height: cur.height,
                  fps: cur.fps,
                });
                if (!res.success || !res.script_path) {
                  throw new Error(res.error || 'Failed to recompile SVG animation.');
                }
                if (res.metadata) {
                  setSvgScriptMeta(res.metadata);
                  liveRef.current.svgScriptMeta = res.metadata;
                }
                if (res.choreography_summary) setSvgChoreographySummary(res.choreography_summary);
                setSvgChoreographyPlan(res.choreography_plan || cur.svgChoreographyPlan);
                liveRef.current.svgChoreographyPlan = res.choreography_plan || cur.svgChoreographyPlan;
                await executeRender(res.script_path, {
                  preserveVideo: true,
                  switchToVideoOnComplete: true,
                });
                return { ok: true, notice: 'Recompiled choreography & started final video render.' };
              } catch (err: any) {
                setIsReRenderingFromInspector(false);
                const msg = err?.message || 'Recompile before render failed.';
                setRenderError(msg);
                return { ok: false, notice: msg };
              }
            }
            await handleGenerateVideo();
            return { ok: true, notice: 'Started SVG generation & render.' };
          }

          if (cur.creationMode === 'ai') {
            if (cur.aiScriptMeta?.script_path) {
              await executeRender(cur.aiScriptMeta.script_path);
              return { ok: true, notice: 'Started rendering AI animation.' };
            }
            await handleGenerateVideo();
            return { ok: true, notice: 'Started AI generation & render.' };
          }

          if (cur.creationMode === 'script') {
            if (!cur.scriptMeta?.script_path) {
              return { ok: false, notice: 'Upload or select a Python script first.' };
            }
            await executeRender(cur.scriptMeta.script_path);
            return { ok: true, notice: 'Started rendering Python script.' };
          }
        }

        return { ok: false, notice: 'Unsupported confirmation action.' };
      },
    };

    registerUnifiedAdapter(adapter);
    return () => registerUnifiedAdapter(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registerUnifiedAdapter]);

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
    <div className="w-full">
      <div className={creationMode === 'icon_animator' ? 'block' : 'hidden'}>
        <IconAnimatorStudio
          systemInfo={systemInfo}
          isActive={creationMode === 'icon_animator'}
          isAgentChatOpen={isAgentChatOpen}
          onVideoSaved={onVideoSaved}
        />
      </div>
      <div
        className={
          creationMode === 'icon_animator'
            ? 'hidden'
            : 'flex flex-col lg:flex-row lg:h-[calc(100vh-3.5rem)] lg:overflow-hidden w-full'
        }
      >
      {/* ── LEFT OPTIONS SIDEBAR ── */}
      {!isSidebarCollapsed && (
        <aside
          aria-label="Studio Options Sidebar"
          className="w-full lg:w-[320px] xl:w-[372px] shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-slate-950/65 backdrop-blur-2xl flex flex-col lg:h-full"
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
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new Event('renderpy:open-api-keys'))}
                    title="Manage Gemini API keys (min 3 active for rotation)"
                    className={`text-[10px] font-mono flex items-center gap-1 px-2 py-0.5 rounded-full border transition ${
                      aiStatus?.ready
                        ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/25 hover:bg-emerald-500/20'
                        : 'text-amber-300 bg-amber-500/10 border-amber-500/30 hover:bg-amber-500/20'
                    }`}
                  >
                    <KeyRound className="h-2.5 w-2.5" />
                    <span>
                      {aiStatus?.ready
                        ? `Gemini (${aiStatus.active_keys_count ?? 1} Key${
                            (aiStatus.active_keys_count ?? 1) === 1 ? '' : 's'
                          })`
                        : 'Add 3+ Keys'}
                    </span>
                  </button>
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

                  <div className="flex items-center justify-between gap-2 pt-1 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setStrictModel((v) => !v)}
                      disabled={isGeneratingScript || isRendering}
                      title="When locked, RenderPy strictly runs the selected model across your keys and reports errors instead of silently switching models."
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-semibold transition ${
                        strictModel
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                          : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                      }`}
                    >
                      {strictModel ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                      <span>{strictModel ? 'Strict Model Lock' : 'Auto-Fallback On'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.dispatchEvent(new Event('renderpy:open-api-keys'))}
                      className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 font-semibold transition"
                    >
                      <KeyRound className="h-2.5 w-2.5" />
                      <span>
                        Keys ({aiStatus?.active_keys_count ?? 0})
                        {aiStatus?.pool_summary?.focus_remaining_est != null
                          ? ` • ~${aiStatus.pool_summary.focus_remaining_est} left`
                          : ''}
                      </span>
                    </button>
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
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => svgFileInputRef.current?.click()}
                          className="rounded-lg border border-white/10 bg-white/[0.06] hover:bg-white/10 px-2 py-1 text-[11px] font-semibold text-slate-200 transition"
                        >
                          Upload SVG
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSvgPasteError(null);
                            setShowSvgPasteModal(true);
                          }}
                          title="Paste raw SVG XML markup"
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-400/30 bg-indigo-500/15 hover:bg-indigo-500/25 px-2 py-1 text-[11px] font-semibold text-indigo-200 transition"
                        >
                          <Code className="h-3 w-3" />
                          <span>Paste SVG</span>
                        </button>
                      </div>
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
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSvgPasteError(null);
                          setShowSvgPasteModal(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-400/30 bg-indigo-500/15 hover:bg-indigo-500/25 px-2 py-1 text-[11px] font-semibold text-indigo-200 transition"
                      >
                        <Code className="h-3 w-3" />
                        <span>Paste SVG</span>
                      </button>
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
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="svg-ai-model" className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                      Choreography AI Model
                    </label>
                    <button
                      type="button"
                      onClick={() => window.dispatchEvent(new Event('renderpy:open-api-keys'))}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-300 hover:text-sky-200 transition"
                    >
                      <KeyRound className="h-2.5 w-2.5" />
                      <span>Keys ({aiStatus?.active_keys_count ?? 0})</span>
                    </button>
                  </div>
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
                  <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setStrictModel((v) => !v)}
                      disabled={isGeneratingScript || isRendering}
                      title="When locked, RenderPy strictly runs the selected model across your keys and reports errors instead of silently switching models."
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-semibold transition ${
                        strictModel
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                          : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                      }`}
                    >
                      {strictModel ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                      <span>{strictModel ? 'Strict Lock' : 'Auto-Fallback'}</span>
                    </button>
                    {aiStatus?.pool_summary && (
                      <span className="font-mono text-slate-400">
                        {aiStatus.pool_summary.focus_working} OK • {aiStatus.pool_summary.focus_exhausted} Limit
                      </span>
                    )}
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
                            setRenderError(null);
                            const meta = await studioApi.inspect_script(s.path);
                            setScriptMeta(meta);
                            setUserScriptSourceKey(`sample:${s.path}`);
                            if (meta.success) {
                              if (meta.duration) setDuration(meta.duration);
                              if (meta.width) setWidth(meta.width);
                              if (meta.height) setHeight(meta.height);
                              if (meta.fps) setFps(meta.fps);
                              if (meta.width && meta.height) syncRatioState(meta.width, meta.height);
                              await loadScriptPreview(meta);
                            } else {
                              setScriptPreviewUrl(null);
                              if (meta.error) setRenderError(meta.error);
                            }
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

              {/* Format (MP4 / WebM / MOV / PNG Zip / GIF), Transparent Alpha, FPS & Engine */}
              <div className="space-y-2.5">
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Export Format
                  </span>
                  <div className="grid grid-cols-5 gap-1">
                    {[
                      { id: 'mp4', name: 'MP4' },
                      { id: 'webm', name: 'WebM' },
                      { id: 'mov', name: 'MOV' },
                      { id: 'png', name: 'PNG Zip' },
                      { id: 'gif', name: 'GIF' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => {
                          setFormat(f.id);
                          if (f.id === 'mp4') setTransparentBg(false);
                        }}
                        disabled={isGeneratingScript || isRendering}
                        className={`py-1 rounded-lg text-[10px] font-semibold transition ${
                          format === f.id
                            ? 'bg-sky-500 text-slate-950 font-bold'
                            : 'bg-white/[0.04] text-slate-300 hover:text-white'
                        }`}
                      >
                        {f.name}
                      </button>
                    ))}
                  </div>
                  {(format === 'webm' || format === 'mov' || format === 'png' || format === 'gif') && (
                    <label
                      htmlFor="studio-transparent-alpha"
                      className="flex items-center justify-between pt-1.5 border-t border-white/[0.06] text-[11px] text-slate-300 cursor-pointer"
                    >
                      <span>Transparent Alpha Background</span>
                      <input
                        id="studio-transparent-alpha"
                        type="checkbox"
                        checked={transparentBg}
                        onChange={(e) => setTransparentBg(e.target.checked)}
                        disabled={isGeneratingScript || isRendering}
                        className="rounded border-white/20 bg-slate-900 text-sky-400 focus:ring-sky-500"
                      />
                    </label>
                  )}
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

              {/* Background Audio Track Muxing */}
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 space-y-2">
                <input
                  ref={audioInputRef}
                  type="file"
                  accept=".mp3,.wav,.aac,.m4a,.ogg,.flac,audio/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleAudioUpload(f);
                    e.target.value = '';
                  }}
                />
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Music className="h-3 w-3 text-sky-400" />
                    <span>Background Audio</span>
                  </span>
                  {(format === 'png' || format === 'gif') && (
                    <span className="text-[9px] text-amber-400">
                      Skipped in {format.toUpperCase()}
                    </span>
                  )}
                </div>
                {audioTrack ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-sky-400/30 bg-sky-500/10 px-2.5 py-1.5">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-white truncate">{audioTrack.filename}</p>
                      {audioTrack.size_bytes ? (
                        <p className="text-[9px] font-mono text-slate-400">
                          {(audioTrack.size_bytes / (1024 * 1024)).toFixed(2)} MB muxed
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      title="Remove audio track"
                      aria-label="Remove audio track"
                      onClick={() => {
                        setAudioTrack(null);
                        liveRef.current.audioTrack = null;
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 transition shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isUploadingAudio || isGeneratingScript || isRendering}
                    onClick={() => audioInputRef.current?.click()}
                    className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-white/15 bg-white/[0.03] hover:border-sky-400/50 hover:bg-sky-500/10 py-1.5 text-[11px] font-semibold text-slate-300 hover:text-white transition disabled:opacity-60"
                  >
                    {isUploadingAudio ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
                        <span>Uploading Audio...</span>
                      </>
                    ) : (
                      <>
                        <Music className="h-3.5 w-3.5 text-sky-400" />
                        <span>Attach Music (.mp3 / .wav)</span>
                      </>
                    )}
                  </button>
                )}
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
      <section aria-label="Studio Stage Workspace" className="flex-1 min-w-0 p-4 sm:p-5 lg:p-6 space-y-5 lg:h-full lg:overflow-y-auto">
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

        {modelFallbackNotice && (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-950/25 px-4 py-3 text-xs text-amber-200 flex items-center justify-between gap-3 animate-fadeIn">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{modelFallbackNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setModelFallbackNotice(null)}
              className="text-amber-300 hover:text-white shrink-0"
              aria-label="Dismiss notice"
            >
              <X className="h-3.5 w-3.5" />
            </button>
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
            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-rose-500/20">
              {/(api key|quota|429|401|403|gemini)/i.test(renderError) && (
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event('renderpy:open-api-keys'))}
                  className="flex items-center gap-1.5 rounded-xl bg-amber-500/20 px-4 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 transition border border-amber-400/40"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>Add / Rotate API Keys</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  requestAgentAssist(
                    `Fix this error and make the animation render cleanly: ${renderError}`,
                    true
                  )
                }
                className="flex items-center gap-1.5 rounded-xl bg-sky-500/20 px-4 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/30 transition border border-sky-400/35"
              >
                <Bot className="h-3.5 w-3.5" />
                <span>Fix with AI Agent</span>
              </button>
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
                isExportingAe={isExportingAe}
                onSelectLayer={(key) => {
                  setSelectedLayerKey(key || '__scene__');
                  setSelectionSource('canvas');
                }}
                onHoverLayer={setHoveredLayerKey}
                onExportFinalMp4={() => svgChoreographyPlan && handleInspectorReRender(svgChoreographyPlan)}
                onSwitchToVideo={() => completedOutput && setStageViewMode('video')}
                onExportAeProject={handleExportAfterEffects}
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
                    ) : completedOutput.toLowerCase().endsWith('.gif') ? (
                      <img
                        key={`${completedOutput}_${completedVideoId || ''}_${videoCacheKey}`}
                        src={studioApi.getRenderedVideoUrl(completedOutput, false, videoCacheKey, completedVideoId)}
                        alt={outputFilename}
                        className="h-full w-full object-contain bg-slate-900"
                      />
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

                    <div className="flex flex-wrap items-center gap-3">
                      {creationMode === 'svg' && (activeSvgSource || svgContent) && (
                        <button
                          type="button"
                          onClick={handleExportAfterEffects}
                          disabled={isExportingAe}
                          className="flex items-center gap-2 rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-4 py-2 text-xs font-bold text-indigo-200 hover:bg-indigo-500/25 transition disabled:opacity-50"
                        >
                          {isExportingAe ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <FileCode2 className="h-4 w-4 text-indigo-300" />
                          )}
                          <span>Export AE (.aep / .jsx)</span>
                        </button>
                      )}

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

            {aeExportNotice && creationMode === 'svg' && (
              <div className="rounded-xl border border-indigo-400/35 bg-indigo-500/10 px-4 py-2.5 text-xs text-indigo-200 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <FileCode2 className="h-4 w-4 text-indigo-300 shrink-0" />
                  <span>{aeExportNotice}</span>
                </span>
                <button
                  type="button"
                  aria-label="Dismiss After Effects notice"
                  onClick={() => setAeExportNotice(null)}
                  className="text-indigo-300 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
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
                <div className="w-full max-w-2xl space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/10 px-2.5 py-1 text-[10px] font-mono text-sky-300 max-w-full">
                      <Layers className="h-3 w-3 shrink-0" />
                      <span className="truncate">Vector Blueprint • {svgFileName || 'SVG Artwork'}</span>
                    </span>
                    {svgMetadata?.elements_count ? (
                      <span className="text-[10px] font-mono text-slate-400">
                        {svgMetadata.elements_count} shapes • {svgMetadata.palette?.length ?? 0} colors
                      </span>
                    ) : null}
                  </div>
                  <div className="w-full aspect-video rounded-2xl bg-slate-950/90 border border-white/10 p-5 sm:p-6 flex items-center justify-center relative overflow-hidden">
                    <div
                      className="w-full h-full flex items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full [&>svg]:w-auto [&>svg]:h-auto drop-shadow-[0_0_24px_rgba(56,189,248,0.25)]"
                      dangerouslySetInnerHTML={{ __html: svgContent }}
                    />
                  </div>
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

                <div className="space-y-3 max-w-md">
                  <p className="text-xs text-slate-400">
                    Adjust SVG source, motion concept, duration, or resolution on the left, then launch the 60 FPS Live Interactive Stage.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleGenerateVideo}
                      disabled={isGeneratingScript || isRendering}
                      className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-400 to-indigo-400 px-6 py-3 text-xs font-extrabold text-slate-950 shadow-lg shadow-sky-500/25 hover:brightness-110 transition disabled:opacity-60"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>{primaryActionLabel}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportAfterEffects}
                      disabled={isExportingAe || isGeneratingScript || isRendering}
                      title="Choose native After Effects .aep (with local AE permission) or lightweight .jsx script"
                      className="inline-flex items-center gap-1.5 rounded-2xl border border-indigo-400/40 bg-indigo-500/15 px-4 py-3 text-xs font-bold text-indigo-200 hover:bg-indigo-500/25 transition disabled:opacity-60"
                    >
                      {isExportingAe ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <FileCode2 className="h-4 w-4 text-indigo-300" />
                      )}
                      <span>Export AE (.aep / .jsx)</span>
                    </button>
                  </div>
                  {aeExportNotice && (
                    <p className="text-[11px] text-indigo-200 bg-indigo-500/10 border border-indigo-400/30 rounded-xl px-3 py-2">
                      {aeExportNotice}
                    </p>
                  )}
                </div>
              </>
            ) : creationMode === 'script' ? (
              <>
                {scriptMeta?.success ? (
                  <div className="w-full max-w-2xl space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-mono text-emerald-300">
                        <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{scriptMeta.filename}</span>
                      </span>
                      <div className="flex rounded-xl bg-slate-900/90 p-0.5 border border-white/10 text-xs">
                        <button
                          type="button"
                          onClick={() => setScriptStageTab('preview')}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-semibold transition ${
                            scriptStageTab === 'preview'
                              ? 'bg-sky-500 text-slate-950 font-bold'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Frame Scrubber</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setScriptStageTab('code')}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-semibold transition ${
                            scriptStageTab === 'code'
                              ? 'bg-sky-500 text-slate-950 font-bold'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          <Code className="h-3.5 w-3.5" />
                          <span>Code Editor{isCodeDirty ? ' •' : ''}</span>
                        </button>
                      </div>
                    </div>

                    {scriptStageTab === 'preview' ? (
                      <div className="space-y-3">
                        <div className="w-full aspect-video rounded-2xl bg-black border border-white/10 overflow-hidden relative shadow-xl flex items-center justify-center">
                          {scriptPreviewUrl ? (
                            <img
                              src={scriptPreviewUrl}
                              alt="Script preview frame"
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <Loader2 className="h-7 w-7 animate-spin text-sky-400" />
                          )}
                          <span className="absolute top-2.5 right-2.5 rounded-lg bg-black/80 border border-white/10 px-2 py-0.5 text-[10px] font-mono text-sky-300 flex items-center gap-1.5">
                            {isScrubbingFrame && <Loader2 className="h-2.5 w-2.5 animate-spin" />}
                            <span>t = {scrubTime.toFixed(2)}s</span>
                          </span>
                        </div>

                        <div className="rounded-xl border border-white/[0.08] bg-slate-900/70 p-3 space-y-2 text-left">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                              <Play className="h-3 w-3 text-sky-400 fill-current" />
                              <span>Live Timeline Frame Scrubber</span>
                            </span>
                            <span className="font-mono text-sky-300">
                              {scrubTime.toFixed(2)}s / {(scriptMeta.duration || duration).toFixed(1)}s
                            </span>
                          </div>
                          <input
                            aria-label="Timeline frame scrubber"
                            type="range"
                            min={0}
                            max={Math.max(0.1, scriptMeta.duration || duration)}
                            step={0.1}
                            value={Math.min(scrubTime, Math.max(0.1, scriptMeta.duration || duration))}
                            onChange={(e) =>
                              triggerFrameScrub(scriptMeta, 'script', parseFloat(e.target.value) || 0)
                            }
                            className="w-full h-1.5 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-sky-400"
                          />
                          <div className="flex flex-wrap gap-1.5">
                            {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
                              const targetT = Math.round(pct * (scriptMeta.duration || duration) * 20) / 20;
                              return (
                                <button
                                  key={pct}
                                  type="button"
                                  onClick={() => triggerFrameScrub(scriptMeta, 'script', targetT)}
                                  className="rounded-md border border-white/10 bg-white/[0.04] hover:bg-sky-500/20 px-2 py-0.5 text-[10px] font-mono text-slate-300 hover:text-white transition"
                                >
                                  {Math.round(pct * 100)}% ({targetT.toFixed(1)}s)
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-white/10 bg-slate-950/90 p-3 space-y-2.5 text-left">
                        <textarea
                          aria-label="Python animation code editor"
                          rows={13}
                          spellCheck={false}
                          value={codeEditorText}
                          onChange={(e) => {
                            setCodeEditorText(e.target.value);
                            setIsCodeDirty(true);
                            setCodeEditorStatus(null);
                          }}
                          className="w-full rounded-xl border border-white/10 bg-black/60 p-3 text-xs font-mono text-sky-100 focus:border-sky-400 focus:outline-none leading-relaxed resize-y"
                        />
                        {codeEditorStatus && (
                          <p
                            className={`text-[11px] font-mono ${
                              codeEditorStatus.ok ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {codeEditorStatus.msg}
                          </p>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] text-slate-400">
                            Edit `render(t)` then click Save &amp; Inspect to update preview.
                          </span>
                          <button
                            type="button"
                            disabled={isSavingCode}
                            onClick={handleSaveEditedCode}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-400 to-indigo-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:brightness-110 transition disabled:opacity-60"
                          >
                            {isSavingCode ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Save className="h-3.5 w-3.5" />
                            )}
                            <span>Save &amp; Inspect</span>
                          </button>
                        </div>
                      </div>
                    )}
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
                {aiScriptMeta?.success ? (
                  <div className="w-full max-w-2xl space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        <span>Verified script ready ({aiScriptMeta.filename || 'agent_scene.py'})</span>
                      </span>
                      <div className="flex rounded-xl bg-slate-900/90 p-0.5 border border-white/10 text-xs">
                        <button
                          type="button"
                          onClick={() => setScriptStageTab('preview')}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-semibold transition ${
                            scriptStageTab === 'preview'
                              ? 'bg-sky-500 text-slate-950 font-bold'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Frame Scrubber</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setScriptStageTab('code')}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-semibold transition ${
                            scriptStageTab === 'code'
                              ? 'bg-sky-500 text-slate-950 font-bold'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          <Code className="h-3.5 w-3.5" />
                          <span>Code Editor{isCodeDirty ? ' •' : ''}</span>
                        </button>
                      </div>
                    </div>

                    {scriptStageTab === 'preview' ? (
                      <div className="space-y-2.5">
                        <div className="w-full aspect-video rounded-2xl bg-black border border-white/10 overflow-hidden relative shadow-xl flex items-center justify-center">
                          {aiPreviewUrl ? (
                            <img
                              src={aiPreviewUrl}
                              alt="AI script preview frame"
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <Loader2 className="h-7 w-7 animate-spin text-sky-400" />
                          )}
                          <span className="absolute top-2.5 right-2.5 rounded-lg bg-black/80 border border-white/10 px-2 py-0.5 text-[10px] font-mono text-sky-300 flex items-center gap-1.5">
                            {isScrubbingFrame && <Loader2 className="h-2.5 w-2.5 animate-spin" />}
                            <span>t = {scrubTime.toFixed(2)}s</span>
                          </span>
                        </div>
                        <div className="rounded-xl border border-white/[0.08] bg-slate-900/70 p-2.5 space-y-1.5 text-left">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-slate-300">AI Script Frame Scrubber</span>
                            <span className="font-mono text-sky-300">
                              {scrubTime.toFixed(2)}s / {(aiScriptMeta.duration || duration).toFixed(1)}s
                            </span>
                          </div>
                          <input
                            aria-label="AI timeline frame scrubber"
                            type="range"
                            min={0}
                            max={Math.max(0.1, aiScriptMeta.duration || duration)}
                            step={0.1}
                            value={Math.min(scrubTime, Math.max(0.1, aiScriptMeta.duration || duration))}
                            onChange={(e) =>
                              triggerFrameScrub(aiScriptMeta, 'ai', parseFloat(e.target.value) || 0)
                            }
                            className="w-full h-1.5 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-sky-400"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-white/10 bg-slate-950/90 p-3 space-y-2.5 text-left">
                        <textarea
                          aria-label="AI Python animation code editor"
                          rows={12}
                          spellCheck={false}
                          value={codeEditorText}
                          onChange={(e) => {
                            setCodeEditorText(e.target.value);
                            setIsCodeDirty(true);
                            setCodeEditorStatus(null);
                          }}
                          className="w-full rounded-xl border border-white/10 bg-black/60 p-3 text-xs font-mono text-sky-100 focus:border-sky-400 focus:outline-none leading-relaxed resize-y"
                        />
                        {codeEditorStatus && (
                          <p
                            className={`text-[11px] font-mono ${
                              codeEditorStatus.ok ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {codeEditorStatus.msg}
                          </p>
                        )}
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={isSavingCode}
                            onClick={handleSaveEditedCode}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-400 to-indigo-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:brightness-110 transition disabled:opacity-60"
                          >
                            {isSavingCode ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Save className="h-3.5 w-3.5" />
                            )}
                            <span>Save &amp; Inspect</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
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
                  </>
                )}
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {aiScriptMeta?.success && aiScriptMeta.script_path && (
                    <button
                      type="button"
                      onClick={() => executeRender(aiScriptMeta.script_path!)}
                      disabled={isGeneratingScript || isRendering}
                      className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 px-6 py-3 text-xs font-extrabold text-slate-950 shadow-xl shadow-emerald-500/20 hover:brightness-110 transition disabled:opacity-60"
                    >
                      <Film className="h-4 w-4" />
                      <span>Render Copilot Script</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleGenerateVideo}
                    disabled={isGeneratingScript || isRendering}
                    className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-400 via-indigo-400 to-sky-400 px-7 py-3 text-xs font-extrabold text-slate-950 shadow-xl shadow-sky-500/25 hover:brightness-110 transition disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>{primaryActionLabel}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </section>
      </div>

      {/* SVG Motion Paste Modal */}
      {showSvgPasteModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-slate-950/95 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-white/15 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">Paste Raw SVG Code</h3>
              <button
                type="button"
                aria-label="Close SVG paste modal"
                onClick={() => setShowSvgPasteModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label htmlFor="svg-motion-paste-name" className="block text-[11px] font-semibold text-slate-300 mb-1">
                Scene / File Name (Optional)
              </label>
              <input
                id="svg-motion-paste-name"
                type="text"
                value={svgPasteName}
                onChange={(e) => setSvgPasteName(e.target.value)}
                placeholder="e.g. SaaS Cloud Diagram"
                className="w-full px-3 py-2 text-xs bg-slate-900 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="svg-motion-paste-code" className="block text-[11px] font-semibold text-slate-300 mb-1">
                SVG Markup (&lt;svg&gt;...&lt;/svg&gt;)
              </label>
              <textarea
                id="svg-motion-paste-code"
                rows={7}
                value={svgPasteCode}
                onChange={(e) => {
                  setSvgPasteCode(e.target.value);
                  if (svgPasteError) setSvgPasteError(null);
                }}
                placeholder='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600">...</svg>'
                className="w-full p-3 text-xs font-mono bg-slate-900 border border-white/10 rounded-xl text-slate-100 placeholder-slate-500 focus:border-sky-400 focus:outline-none"
              />
              {svgPasteError && (
                <p className="mt-1.5 text-[11px] text-rose-300">{svgPasteError}</p>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSvgPasteModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePasteSvgSubmit}
                className="px-4 py-2 text-xs font-bold text-slate-950 bg-gradient-to-r from-sky-400 to-indigo-400 hover:brightness-110 rounded-xl transition"
              >
                Load Into Stage
              </button>
            </div>
          </div>
        </div>
      )}

      {/* After Effects Export Format & Permission Modal */}
      {showAeExportModal && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 z-50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ae-export-modal-title"
        >
          <div className="bg-slate-950/95 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-white/15 space-y-4 text-left">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="ae-export-modal-title" className="text-base font-extrabold text-white flex items-center gap-2">
                  <FileCode2 className="w-5 h-5 text-indigo-400" />
                  <span>Export for Adobe After Effects</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Choose lightweight <span className="font-mono text-slate-200">.jsx</span> (recommended for low-spec PCs) or permission-based direct <span className="font-mono text-slate-200">.aep</span> compilation.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close After Effects export modal"
                disabled={isExportingAe}
                onClick={() => setShowAeExportModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* PC Adobe After Effects Detection Status */}
            <div
              className={`rounded-2xl border px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 ${
                isCheckingAeStatus
                  ? 'border-sky-400/30 bg-sky-500/10 text-sky-200'
                  : aeStatus?.installed
                  ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                  : 'border-amber-400/30 bg-amber-500/10 text-amber-200'
              }`}
            >
              <span className="flex items-center gap-2">
                {isCheckingAeStatus ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>Scanning this PC for Adobe After Effects...</span>
                  </>
                ) : aeStatus?.installed ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      Detected on this PC: <strong className="font-bold">{aeStatus.version || 'Adobe After Effects'}</strong>
                    </span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      Adobe After Effects not detected on this PC — lightweight <span className="font-mono">.jsx</span> export works without AE installed.
                    </span>
                  </>
                )}
              </span>
              {!isCheckingAeStatus && (
                <button
                  type="button"
                  onClick={() => void refreshAeAvailability()}
                  disabled={isExportingAe}
                  className="text-[11px] font-semibold underline decoration-dotted hover:text-white shrink-0"
                >
                  Re-check
                </button>
              )}
            </div>

            {/* Format Choices */}
            <div className="space-y-2.5">
              {/* Option A: Lightweight .jsx */}
              <button
                type="button"
                disabled={isExportingAe}
                onClick={() => {
                  setAeSelectedFormat('jsx');
                  setAeModalError(null);
                }}
                className={`w-full text-left rounded-2xl border p-3.5 transition ${
                  aeSelectedFormat === 'jsx'
                    ? 'border-sky-400/70 bg-sky-500/10 ring-1 ring-sky-400/40'
                    : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-white flex items-center gap-2">
                    <Zap className="w-4 h-4 text-sky-400" />
                    <span>Lightweight Script (.jsx)</span>
                  </span>
                  <span className="rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    Low-PC Friendly • Instant
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 mt-1.5 leading-relaxed">
                  Downloads instantly (~15 KB) with <strong className="text-white">zero extra RAM</strong>. No need to launch After Effects now — open AE later via{' '}
                  <span className="font-mono text-sky-200">File → Scripts → Run Script File</span>, then press Ctrl+S for <span className="font-mono">.aep</span>.
                </p>
              </button>

              {/* Option B: Consent-Gated Direct .aep */}
              <button
                type="button"
                disabled={isExportingAe || !aeStatus?.installed}
                onClick={() => {
                  if (!aeStatus?.installed) return;
                  setAeSelectedFormat('aep');
                  setAeModalError(null);
                }}
                className={`w-full text-left rounded-2xl border p-3.5 transition ${
                  !aeStatus?.installed
                    ? 'border-white/10 bg-slate-900/50 opacity-60 cursor-not-allowed'
                    : aeSelectedFormat === 'aep'
                    ? 'border-indigo-400/80 bg-indigo-500/15 ring-1 ring-indigo-400/40'
                    : 'border-white/10 bg-white/[0.03] hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-white flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-indigo-400" />
                    <span>Direct Project File (.aep)</span>
                  </span>
                  <span className="rounded-full bg-indigo-500/20 border border-indigo-400/30 px-2 py-0.5 text-[10px] font-bold text-indigo-200">
                    {aeStatus?.installed ? 'Uses Local AE (~5–20s)' : 'Requires Local AE'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 mt-1.5 leading-relaxed">
                  {aeStatus?.installed
                    ? 'Launches your installed Adobe After Effects briefly in headless background mode to compile & download a ready .aep binary (uses AE RAM — skip on low-spec PCs).'
                    : 'Adobe After Effects was not found on this PC. Use the lightweight .jsx script above instead.'}
                </p>
              </button>

              {/* Explicit Permission Checkbox for .aep */}
              {aeSelectedFormat === 'aep' && aeStatus?.installed && (
                <label className="flex items-start gap-2.5 rounded-2xl border border-indigo-400/40 bg-indigo-950/40 p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={aeAllowLocalExec}
                    disabled={isExportingAe}
                    onChange={(e) => {
                      setAeAllowLocalExec(e.target.checked);
                      if (e.target.checked) setAeModalError(null);
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-indigo-400/50 bg-slate-900 text-indigo-500 focus:ring-indigo-400"
                  />
                  <span className="text-[11px] text-indigo-100 leading-relaxed">
                    Yes, <strong className="text-white">{aeStatus.version || 'Adobe After Effects'}</strong> is installed on this PC and I grant permission to run AE briefly in the background to compile a direct <span className="font-mono">.aep</span> file.
                  </span>
                </label>
              )}
            </div>

            {aeModalError && (
              <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 p-3 text-[11px] text-rose-200 space-y-2">
                <p>{aeModalError}</p>
                <button
                  type="button"
                  disabled={isExportingAe}
                  onClick={() => void runAfterEffectsExport('jsx', false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 font-bold text-sky-200 hover:bg-sky-500/25"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .jsx Instead</span>
                </button>
              </div>
            )}

            {/* Layer Structure Option */}
            <label className="flex items-start gap-2.5 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2.5 cursor-pointer hover:border-white/20 transition">
              <input
                type="checkbox"
                checked={aeSeparateLayers}
                disabled={isExportingAe}
                onChange={(e) => setAeSeparateLayers(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-white/25 bg-slate-900 text-sky-400 focus:ring-sky-400"
              />
              <span className="text-[11px] text-slate-300 leading-relaxed">
                <strong className="text-white">Separate Layer per Shape (Parent-Linked)</strong> — Split every folder, arrow, cloud, dot &amp; bar into its own clickable Timeline layer instead of grouping shapes inside each card.
              </span>
            </label>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isExportingAe}
                onClick={() => setShowAeExportModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10 rounded-xl transition disabled:opacity-50"
              >
                Cancel
              </button>
              {aeSelectedFormat === 'aep' && (
                <button
                  type="button"
                  disabled={isExportingAe}
                  onClick={() => void runAfterEffectsExport('jsx', false)}
                  className="px-3.5 py-2 text-xs font-bold text-sky-200 border border-sky-400/35 bg-sky-500/10 hover:bg-sky-500/20 rounded-xl transition disabled:opacity-50"
                >
                  Take .jsx Instead
                </button>
              )}
              <button
                type="button"
                disabled={
                  isExportingAe ||
                  (aeSelectedFormat === 'aep' && (!aeStatus?.installed || !aeAllowLocalExec))
                }
                onClick={() => void runAfterEffectsExport(aeSelectedFormat, aeAllowLocalExec)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-extrabold text-slate-950 bg-gradient-to-r from-indigo-400 via-sky-400 to-teal-300 hover:brightness-110 rounded-xl transition disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {isExportingAe ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      {aeSelectedFormat === 'aep'
                        ? 'Compiling .aep via After Effects...'
                        : 'Generating .jsx...'}
                    </span>
                  </>
                ) : aeSelectedFormat === 'aep' ? (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Allow &amp; Compile .aep Project</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Download .jsx Script (Instant)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
