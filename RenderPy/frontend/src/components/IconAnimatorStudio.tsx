import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Sparkles,
  Upload,
  Play,
  Download,
  FolderOpen,
  X,
  Code,
  CheckCircle2,
  AlertCircle,
  Copy,
  RotateCcw,
  Sliders,
  PanelLeftClose,
  PanelLeftOpen,
  Loader2,
  XCircle,
  Film,
  Palette,
  History,
  Trash2,
  ChevronDown,
  Layers,
  Package,
  Cpu,
  KeyRound,
  Lock,
  Unlock,
} from 'lucide-react';
import { studioApi, AgentAction, SavedIconRecord, StockBundleMeta, triggerBrowserBlobDownload } from '../services/api';
import { SystemInfo } from '../types/pywebview';
import { useStudioAgent } from '../context/StudioAgentContext';

interface IconAnimatorStudioProps {
  systemInfo?: SystemInfo | null;
  isActive?: boolean;
  isAgentChatOpen?: boolean;
  onVideoSaved?: () => void;
}

interface RiggedLayer {
  id: string;
  role: 'primary' | 'cutout';
  length: number;
  outerHTML: string;
}

interface RiggedSvg {
  viewBox: string;
  layers: RiggedLayer[];
}

interface QueueItem {
  id: string;
  name: string;
  niche: string;
  rawSvg: string;
  rigged: RiggedSvg;
  primaryColor: string;
  secondaryColor: string;
  aiConcept: string;
  aiCustomCss: string;
  aiSeoTitle: string;
  aiSeoKeywords: string;
  seoLocked?: boolean;
  source?: string;
}

const DEFAULT_PET_CARE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1366 768">
  <style type="text/css">.st0{fill:#FFFFFF;}</style>
  <path d="M490.4,383.6c0-17.2-0.2-34.5,0-51.7c0.3-19.9,9.4-29,29.5-29.2c22.5-0.2,45.1,0,67.6-0.1c13.6-0.1,14.2-0.7,14.2-14.3 c0.1-20.3,0-40.6,0.1-61c0-4-0.1-8,0.4-11.9c2-15.3,11.1-23.7,26.5-24.2c11.9-0.4,23.9-0.1,35.8-0.1c23.4,0,46.8-0.2,70.3,0.1 c19.5,0.2,29.3,9.8,29.6,29.5c0.3,22.5,0,45.1,0.1,67.6c0.1,13.7,0.7,14.3,14.1,14.4c22.1,0.1,44.2-0.1,66.3,0.1 c21.8,0.1,30.6,8.8,30.7,30.6c0.1,33.1,0,66.3,0,99.4c0,1.8,0,3.5-0.1,5.3c-1.3,17.8-11,27.3-29,27.5c-20.8,0.3-41.5,0.1-62.3,0.1 c-3.1,0-6.2-0.1-9.3,0.1c-8.7,0.5-9.8,1.6-10.5,10.1c-0.2,3.1-0.1,6.2-0.1,9.3c0,19.9,0.2,39.8,0,59.6c-0.2,20.9-11.1,31.9-32,32.1 c-32.7,0.3-65.4,0.3-98.1,0c-22.6-0.2-32.4-10.1-32.5-32.4c-0.1-21.2,0-42.4,0-63.6c-0.1-14.7-0.4-15-14.7-15.1 c-21.6-0.1-43.3,0.1-65-0.1c-22.1-0.1-31.3-9.4-31.5-31.6C490.3,417.2,490.4,400.4,490.4,383.6z"/>
  <g>
    <path class="st0" d="M740,434.9c0.5-8.4-3.6-16.1-11.1-21.5c-9.2-6.6-15.9-15.1-21.1-25c-1.2-2.3-2.6-4.6-4.3-6.6 c-10.3-12.4-33.3-12.7-41.6,0.9c-8.1,13.4-16.9,25.6-29.4,35.1c-1.7,1.3-2.9,3.3-4,5.2c-5.6,9.2-5.3,18.6,0.2,27.5 c5.4,8.7,13.9,12,23.9,11c4.3-0.4,8.7-1.7,12.7-3.3c11.2-4.4,22.4-4.1,33.6-0.3c3.3,1.1,6.6,2.4,10.1,3.2 C726.3,464.6,739.9,453.6,740,434.9z"/>
    <path class="st0" d="M673.5,337.5c0.2-13-3.2-23-13.3-29.8c-9-6-19-2.9-22,7.5c-3.4,11.8-2.5,23.6,4.9,34 c5.1,7.3,12.6,10.7,19.1,8.6c7.8-2.5,10-9.2,11-16.4C673.5,339.7,673.5,337.9,673.5,337.5z"/>
    <path class="st0" d="M692.5,336.7c0,0.7,0.1,2.5,0.2,4.2c1,9.6,5.2,15.6,11.8,17.2c7.6,1.9,14.3-1.6,19.5-10.1 c5.6-9.1,6.8-19,4.6-29.2c-2.8-13.1-16.4-17.2-26.3-8.1C695,317.4,692.5,326.1,692.5,336.7z"/>
    <path class="st0" d="M766,370.7c0.3-10.9-2.4-16.5-8-18.6c-6-2.3-13.9-0.1-19,5.7c-5.7,6.5-8.9,14.1-8.8,22.8 c0.2,13.3,9.9,19.4,21.4,13.1C761.3,388.2,765.3,379.2,766,370.7z"/>
    <path class="st0" d="M599.8,366.9c0.1,11.6,6.4,22.9,14.8,27c11.1,5.4,20.7,0,21.3-12.3c0.5-10.4-3.7-18.8-11.4-25.6 c-5.7-4.9-13-6.2-18.3-3.3C600.3,355.9,599.9,361.7,599.8,366.9z"/>
  </g>
</svg>`;

function sanitizeAiCss(rawCss: string): string {
  if (!rawCss || typeof rawCss !== 'string') return '';
  return rawCss
    .replace(/<\/?style[^>]*>/gi, '')
    .replace(/@import[^;]+;/gi, '')
    .replace(/url\s*\([^)]*\)/gi, 'none')
    .trim();
}

export const IconAnimatorStudio: React.FC<IconAnimatorStudioProps> = ({
  isActive = false,
  isAgentChatOpen = false,
  onVideoSaved,
}) => {
  const { summary, updateSummary, registerIconAdapter, setGlobalRender } = useStudioAgent();
  const [aiModelsList, setAiModelsList] = useState<Array<{ id: string; name: string; tag: string }>>([
    { id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen', tag: 'Flagship AI' },
    { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview', tag: 'Upgraded Vision' },
    { id: 'gemini-3.5-flash', name: 'Gemini 3.5 Flash', tag: 'Active & Fast' },
    { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash Lite', tag: 'Fast Fallback' },
    { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash Lite', tag: 'Creative Lite' },
    { id: 'gemini-flash-lite-latest', name: 'Gemini Flash Lite Latest', tag: 'Ultra-Fast' },
  ]);
  const [iconKeysCount, setIconKeysCount] = useState<number>(0);
  const selectedAiModel = summary.preferredModel || 'gemini-4-hydrogen';
  const strictAiModel = summary.strictModel ?? true;

  useEffect(() => {
    let active = true;
    studioApi.get_ai_status(selectedAiModel).then((st) => {
      if (!active) return;
      if (st.available_models && st.available_models.length > 0) {
        setAiModelsList(st.available_models);
      }
      setIconKeysCount(st.active_keys_count ?? 0);
    }).catch(() => {});
    const onKeysUpd = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (active && detail) setIconKeysCount(detail.active_keys_count ?? 0);
    };
    window.addEventListener('renderpy:ai-keys-updated', onKeysUpd);
    return () => {
      active = false;
      window.removeEventListener('renderpy:ai-keys-updated', onKeysUpd);
    };
  }, [selectedAiModel]);
  // Batch Queue
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [autoAi, setAutoAi] = useState<boolean>(true);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);

  // Styling & Options
  const [primaryColor, setPrimaryColor] = useState<string>('#0F766E');
  const [secondaryColor, setSecondaryColor] = useState<string>('#FFFFFF');
  const [bgMode, setBgMode] = useState<'white' | 'dark' | 'chroma' | 'alpha'>('white');
  const [preset, setPreset] = useState<'ai-custom' | 'stagger-pop' | 'heartbeat' | 'float-tilt' | 'stroke-draw'>('ai-custom');
  const [speed, setSpeed] = useState<number>(1.0);
  const [resolution, setResolution] = useState<'1080p' | '4k'>('1080p');
  const [stylePrompt, setStylePrompt] = useState<string>('');

  // SEO State
  const [seoTitle, setSeoTitle] = useState<string>('');
  const [seoKeywords, setSeoKeywords] = useState<string>('');

  // Modals & Overlays
  const [isAiGenerating, setIsAiGenerating] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingProgress, setRecordingProgress] = useState<number>(0);
  const [batchStatus, setBatchStatus] = useState<{
    current: number;
    total: number;
    name: string;
  } | null>(null);
  const [exportedPack, setExportedPack] = useState<{
    packName: string;
    items: StockBundleMeta[];
  } | null>(null);
  const [isDownloadingBundle, setIsDownloadingBundle] = useState<boolean>(false);
  const batchCancelRef = useRef<boolean>(false);
  const [showPasteModal, setShowPasteModal] = useState<boolean>(false);
  const [pasteModalName, setPasteModalName] = useState<string>('');
  const [pasteModalNiche, setPasteModalNiche] = useState<string>('');
  const [pasteModalSvg, setPasteModalSvg] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [iconHistory, setIconHistory] = useState<SavedIconRecord[]>([]);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState<boolean>(false);

  // Render Result State
  const [completedVideoPath, setCompletedVideoPath] = useState<string | null>(null);
  const [completedVideoId, setCompletedVideoId] = useState<string | null>(null);
  const [showVideoOnStage, setShowVideoOnStage] = useState<boolean>(false);
  const [renderError, setRenderError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const pollIntervalRef = useRef<any>(null);
  const activeJobIdRef = useRef<string | null>(null);
  const toastTimerRef = useRef<any>(null);
  const queueRef = useRef<QueueItem[]>([]);
  const activeItemIdRef = useRef<string | null>(null);
  const initializedRef = useRef<boolean>(false);
  const isHydratedRef = useRef<boolean>(false);
  const saveWsTimerRef = useRef<any>(null);
  const historySyncTimerRef = useRef<any>(null);

  useEffect(() => {
    queueRef.current = queue;
    const active = queue[activeIndex];
    if (active) activeItemIdRef.current = active.id;
  }, [queue, activeIndex]);

  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const persistIconRecord = useCallback(async (item: QueueItem, overrides?: Partial<SavedIconRecord>) => {
    try {
      const live = iconLiveRef.current;
      const res = await studioApi.upsertIconHistory({
        id: item.id,
        name: item.name,
        niche: item.niche,
        svg_content: item.rawSvg,
        primary_color: overrides?.primary_color || item.primaryColor,
        secondary_color: overrides?.secondary_color || item.secondaryColor,
        bg_mode: (overrides?.bg_mode || live.bgMode) as 'white' | 'dark' | 'chroma' | 'alpha',
        preset: (overrides?.preset || live.preset) as SavedIconRecord['preset'],
        speed: overrides?.speed ?? live.speed,
        resolution: (overrides?.resolution || live.resolution) as '1080p' | '4k',
        ai_concept: item.aiConcept,
        ai_custom_css: item.aiCustomCss,
        seo_title: overrides?.seo_title ?? (item.aiSeoTitle || live.seoTitle),
        seo_keywords: overrides?.seo_keywords ?? (item.aiSeoKeywords || live.seoKeywords),
        source: overrides?.source || item.source || 'upload',
      });
      if (res.success && res.icon) {
        const saved = res.icon;
        setIconHistory((prev) => [saved, ...prev.filter((x) => x.id !== saved.id)].slice(0, 60));
      }
    } catch {
      // non-fatal background history sync
    }
  }, []);

  const copyToClipboard = (text: string, msg: string) => {
    navigator.clipboard.writeText(text);
    showToast(msg);
  };

  // Parse any raw SVG string, measure tight bounding box using getBBox(), and tag shapes for universal rigging
  const parseAndRigSVG = (rawSvgText: string): RiggedSvg | null => {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(rawSvgText, 'image/svg+xml');
      const parserError = doc.querySelector('parsererror');
      const svgEl = doc.querySelector('svg');
      if (parserError || !svgEl) return null;

      const sandbox = document.createElement('div');
      sandbox.style.cssText =
        'position:fixed;left:-9999px;top:-9999px;width:1000px;height:1000px;visibility:hidden;pointer-events:none;';
      const measureSvg = svgEl.cloneNode(true) as SVGSVGElement;
      if (!measureSvg.getAttribute('viewBox') && !measureSvg.getAttribute('viewbox')) {
        const w = parseFloat(measureSvg.getAttribute('width') || '512') || 512;
        const h = parseFloat(measureSvg.getAttribute('height') || '512') || 512;
        measureSvg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      }
      sandbox.appendChild(measureSvg);
      document.body.appendChild(sandbox);

      let bbox = { x: 0, y: 0, width: 512, height: 512 };
      try {
        const b = measureSvg.getBBox();
        if (b && b.width > 0 && b.height > 0) {
          bbox = { x: b.x, y: b.y, width: b.width, height: b.height };
        } else {
          const vb = (measureSvg.getAttribute('viewBox') || '0 0 512 512').trim().split(/[\s,]+/).map(Number);
          if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
            bbox = { x: vb[0], y: vb[1], width: vb[2], height: vb[3] };
          }
        }
      } catch {
        const vb = (measureSvg.getAttribute('viewBox') || '0 0 512 512').trim().split(/[\s,]+/).map(Number);
        if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
          bbox = { x: vb[0], y: vb[1], width: vb[2], height: vb[3] };
        }
      } finally {
        document.body.removeChild(sandbox);
      }

      const classFills: Record<string, string> = {};
      Array.from(svgEl.querySelectorAll('style')).forEach((st) => {
        const cssText = st.textContent || '';
        const regex = /\.([a-zA-Z0-9_-]+)\s*\{([^}]*)\}/g;
        let m: RegExpExecArray | null;
        while ((m = regex.exec(cssText)) !== null) {
          const fillMatch = m[2].match(/fill\s*:\s*([^;}\s]+)/i);
          if (fillMatch) classFills[m[1].toLowerCase()] = fillMatch[1].trim().toLowerCase();
        }
      });

      const shapeSelector = 'path, circle, rect, ellipse, polygon, polyline';
      const rawShapes = Array.from(svgEl.querySelectorAll(shapeSelector)).filter((el) => {
        return !el.closest('defs, clipPath, mask');
      });
      if (rawShapes.length === 0) return null;

      const layers: RiggedLayer[] = rawShapes.map((shape, index) => {
        const cloned = shape.cloneNode(true) as SVGGeometryElement;
        const id = `rig-layer-${index}`;
        cloned.setAttribute('id', id);

        const existingFill = (cloned.getAttribute('fill') || '').toLowerCase();
        const parentFill = (shape.parentElement?.closest('[fill]')?.getAttribute('fill') || '').toLowerCase();
        const classAttr = (cloned.getAttribute('class') || '').toLowerCase();
        const styleAttr = (cloned.getAttribute('style') || '').toLowerCase();
        let classFill = '';
        if (classAttr) {
          for (const cls of classAttr.split(/\s+/)) {
            if (classFills[cls]) {
              classFill = classFills[cls];
              break;
            }
          }
        }
        const effectiveFill = existingFill || classFill || parentFill;

        const isWhiteFill =
          effectiveFill === '#fff' ||
          effectiveFill === '#ffffff' ||
          effectiveFill === 'white' ||
          styleAttr.includes('#fff') ||
          styleAttr.includes('white') ||
          (index > 0 && classAttr.includes('st0'));

        const role: 'primary' | 'cutout' =
          index === 0 && !isWhiteFill ? 'primary' : isWhiteFill ? 'cutout' : index === 0 ? 'primary' : 'cutout';
        cloned.setAttribute('data-role', role);
        cloned.removeAttribute('fill');
        if ((cloned as any).style) (cloned as any).style.fill = '';

        let length = 600;
        try {
          const tempSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          tempSvg.style.cssText = 'position:fixed;left:-9999px;top:-9999px;visibility:hidden;';
          const tempEl = cloned.cloneNode(true) as SVGGeometryElement;
          tempSvg.appendChild(tempEl);
          document.body.appendChild(tempSvg);
          if (typeof tempEl.getTotalLength === 'function') {
            length = Math.ceil(tempEl.getTotalLength()) || 600;
          }
          document.body.removeChild(tempSvg);
        } catch {
          length = 600;
        }

        return {
          id,
          role,
          length,
          outerHTML: cloned.outerHTML,
        };
      });

      const pad = Math.max(bbox.width, bbox.height) * 0.08;
      const vx = (bbox.x - pad).toFixed(1);
      const vy = (bbox.y - pad).toFixed(1);
      const vw = (bbox.width + pad * 2).toFixed(1);
      const vh = (bbox.height + pad * 2).toFixed(1);

      return {
        viewBox: `${vx} ${vy} ${vw} ${vh}`,
        layers,
      };
    } catch {
      return null;
    }
  };

  // Run AI Director directly against a QueueItem object
  const runAiDirectorForItem = async (targetItem: QueueItem, customUserDirection = '') => {
    if (!targetItem) return;

    setIsAiGenerating(true);
    iconLiveRef.current.isAiGenerating = true;
    setRenderError(null);
    setShowVideoOnStage(false);

    try {
      const res = await studioApi.ai_direct_icon({
        svg_content: targetItem.rawSvg,
        name_hint: targetItem.name,
        user_direction: customUserDirection,
        model: selectedAiModel,
        strict_model: strictAiModel,
      });

      if (res.success) {
        const nextName = res.detectedTitle || targetItem.name;
        const nextNiche = res.detectedNiche || targetItem.niche;
        const nextConcept = res.motionConcept || res.motion_description || 'Custom AI motion choreography';
        const nextCss = sanitizeAiCss(res.customCss || '');
        const nextTitle =
          res.shutterstockTitle || res.shutterstock_title || `${nextName} Icon Animation, 4K Seamless Loop`;
        const kwList = res.shutterstockKeywords || res.keywords || [];
        const nextKeywords = kwList.slice(0, 48).join(', ');
        const rawPrimary = res.primaryColorHex || res.suggested_primary_color || '';
        const rawSecondary = res.secondaryColorHex || res.suggested_cutout_color || '';
        const nextPrimary = /^#[0-9A-Fa-f]{6}$/.test(rawPrimary) ? rawPrimary.toUpperCase() : targetItem.primaryColor;
        const nextSecondary = /^#[0-9A-Fa-f]{6}$/.test(rawSecondary)
          ? rawSecondary.toUpperCase()
          : targetItem.secondaryColor;

        const roleMap = new Map<string, 'primary' | 'cutout'>();
        if (Array.isArray(res.layerRoles)) {
          res.layerRoles.forEach((lr) => {
            if (lr.role === 'primary' || lr.role === 'cutout') {
              roleMap.set(lr.id, lr.role);
            }
          });
        }

        setQueue((prev) => {
          const updated = prev.map((it) => {
            if (it.id !== targetItem.id) return it;
            const updatedLayers = it.rigged.layers.map((layer) => {
              const newRole = roleMap.get(layer.id);
              if (!newRole) return layer;
              return {
                ...layer,
                role: newRole,
                outerHTML: layer.outerHTML.replace(/data-role="(primary|cutout)"/, `data-role="${newRole}"`),
              };
            });
            return {
              ...it,
              name: nextName,
              niche: nextNiche,
              rigged: { ...it.rigged, layers: updatedLayers },
              primaryColor: nextPrimary,
              secondaryColor: nextSecondary,
              aiConcept: nextConcept,
              aiCustomCss: nextCss,
              aiSeoTitle: nextTitle,
              aiSeoKeywords: nextKeywords,
              seoLocked: false,
            };
          });
          queueRef.current = updated;
          return updated;
        });

        if (activeItemIdRef.current === targetItem.id || queueRef.current.length <= 1) {
          setPrimaryColor(nextPrimary);
          setSecondaryColor(nextSecondary);
          setPreset('ai-custom');
          setSeoTitle(nextTitle);
          setSeoKeywords(nextKeywords);
        }

        const updatedTarget = queueRef.current.find((it) => it.id === targetItem.id);
        if (updatedTarget && updatedTarget.source !== 'default') {
          persistIconRecord(updatedTarget, {
            primary_color: nextPrimary,
            secondary_color: nextSecondary,
            preset: 'ai-custom',
            seo_title: nextTitle,
            seo_keywords: nextKeywords,
          });
        }

        showToast(
          res.fallback_used && res.model_used
            ? `AI animated "${nextName}" via fallback ${res.model_used}`
            : `AI animated "${nextName}" (${res.model_used || selectedAiModel})!`
        );
      } else {
        throw new Error(res.error || 'AI Director unavailable');
      }
    } catch (err: any) {
      const msg = err?.message || 'AI Director unavailable.';
      if (strictAiModel) {
        setRenderError(msg);
        showToast(msg);
      } else {
        showToast('Applied built-in stagger animation.');
        setPreset('stagger-pop');
      }
    } finally {
      setIsAiGenerating(false);
      iconLiveRef.current.isAiGenerating = false;
    }
  };

  const addSvgToQueue = async (
    name: string,
    niche: string,
    rawSvgText: string,
    selectAfter = true,
    triggerAi = true,
    opts?: { saveHistory?: boolean; source?: string }
  ) => {
    const rigged = parseAndRigSVG(rawSvgText);
    if (!rigged) {
      showToast('Could not detect valid vector paths in SVG.');
      return;
    }

    const currentLen = queueRef.current.length;
    const itemSource = opts?.source || 'upload';
    const newItem: QueueItem = {
      id: `ico_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: name || `Icon ${currentLen + 1}`,
      niche: niche || 'Business & Medical',
      rawSvg: rawSvgText,
      rigged,
      primaryColor,
      secondaryColor,
      aiConcept: 'Analyzing icon geometry to engineer commercial motion...',
      aiCustomCss: '',
      aiSeoTitle: '',
      aiSeoKeywords: '',
      source: itemSource,
    };

    const nextQueue = [...queueRef.current, newItem];
    queueRef.current = nextQueue;
    const targetIndex = nextQueue.length - 1;
    setQueue(nextQueue);

    if (selectAfter) {
      activeItemIdRef.current = newItem.id;
      setActiveIndex(targetIndex);
      setShowVideoOnStage(false);
    }

    if (opts?.saveHistory !== false) {
      persistIconRecord(newItem, { source: itemSource });
    }

    if (triggerAi && autoAi) {
      await runAiDirectorForItem(newItem, stylePrompt.trim());
    }
  };

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    (async () => {
      try {
        const [wsRes, histRes] = await Promise.all([
          studioApi.getWorkspaceState(),
          studioApi.listIconHistory(),
        ]);
        const histIcons = histRes.success && Array.isArray(histRes.icons) ? histRes.icons : [];
        setIconHistory(histIcons);

        const savedLab = wsRes.success ? wsRes.state?.icon_lab : null;
        if (savedLab && Array.isArray(savedLab.queue) && savedLab.queue.length > 0) {
          const restored: QueueItem[] = [];
          for (const rawItem of savedLab.queue) {
            const rigged = parseAndRigSVG(rawItem.rawSvg);
            if (!rigged) continue;
            restored.push({
              id: rawItem.id || `ico_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              name: rawItem.name || 'Saved Icon',
              niche: rawItem.niche || 'Vector Graphic',
              rawSvg: rawItem.rawSvg,
              rigged,
              primaryColor: rawItem.primaryColor || '#0F766E',
              secondaryColor: rawItem.secondaryColor || '#FFFFFF',
              aiConcept: rawItem.aiConcept || 'Restored from saved workspace.',
              aiCustomCss: rawItem.aiCustomCss || '',
              aiSeoTitle: rawItem.aiSeoTitle || '',
              aiSeoKeywords: rawItem.aiSeoKeywords || '',
              seoLocked: Boolean(rawItem.seoLocked),
              source: rawItem.source || 'upload',
            });
          }

          if (restored.length > 0) {
            const foundIdx = savedLab.activeItemId
              ? restored.findIndex((x) => x.id === savedLab.activeItemId)
              : 0;
            const safeIdx = foundIdx >= 0 ? foundIdx : 0;
            const activeRec = restored[safeIdx];

            queueRef.current = restored;
            iconLiveRef.current.queue = restored;
            setQueue(restored);
            activeItemIdRef.current = activeRec.id;
            setActiveIndex(safeIdx);
            iconLiveRef.current.activeIndex = safeIdx;

            setPrimaryColor(activeRec.primaryColor);
            setSecondaryColor(activeRec.secondaryColor);
            iconLiveRef.current.primaryColor = activeRec.primaryColor;
            iconLiveRef.current.secondaryColor = activeRec.secondaryColor;

            if (savedLab.bgMode) {
              setBgMode(savedLab.bgMode);
              iconLiveRef.current.bgMode = savedLab.bgMode;
            }
            if (savedLab.preset) {
              setPreset(savedLab.preset);
              iconLiveRef.current.preset = savedLab.preset;
            }
            if (typeof savedLab.speed === 'number') {
              setSpeed(savedLab.speed);
              iconLiveRef.current.speed = savedLab.speed;
            }
            if (savedLab.resolution) {
              setResolution(savedLab.resolution);
              iconLiveRef.current.resolution = savedLab.resolution;
            }
            if (typeof savedLab.autoAi === 'boolean') {
              setAutoAi(savedLab.autoAi);
            }
            if (typeof savedLab.stylePrompt === 'string') {
              setStylePrompt(savedLab.stylePrompt);
            }
            if (activeRec.aiSeoTitle) {
              setSeoTitle(activeRec.aiSeoTitle);
              iconLiveRef.current.seoTitle = activeRec.aiSeoTitle;
            }
            if (activeRec.aiSeoKeywords) {
              setSeoKeywords(activeRec.aiSeoKeywords);
              iconLiveRef.current.seoKeywords = activeRec.aiSeoKeywords;
            }
            isHydratedRef.current = true;
            return;
          }
        }

        if (histIcons.length > 0) {
          const ordered = [...histIcons.slice(0, 8)].reverse();
          const restored: QueueItem[] = [];
          for (const rec of ordered) {
            const rigged = parseAndRigSVG(rec.svg_content);
            if (!rigged) continue;
            restored.push({
              id: rec.id,
              name: rec.name,
              niche: rec.niche,
              rawSvg: rec.svg_content,
              rigged,
              primaryColor: rec.primary_color || '#0F766E',
              secondaryColor: rec.secondary_color || '#FFFFFF',
              aiConcept: rec.ai_concept || 'Loaded from icon history.',
              aiCustomCss: rec.ai_custom_css || '',
              aiSeoTitle: rec.seo_title || '',
              aiSeoKeywords: rec.seo_keywords || '',
              seoLocked: Boolean(rec.seo_title || rec.seo_keywords),
              source: rec.source || 'upload',
            });
          }
          if (restored.length > 0) {
            const newestRec = histIcons[0];
            const safeIdx = restored.length - 1;
            queueRef.current = restored;
            iconLiveRef.current.queue = restored;
            setQueue(restored);
            activeItemIdRef.current = restored[safeIdx].id;
            setActiveIndex(safeIdx);
            iconLiveRef.current.activeIndex = safeIdx;
            setPrimaryColor(newestRec.primary_color || '#0F766E');
            setSecondaryColor(newestRec.secondary_color || '#FFFFFF');
            setBgMode(newestRec.bg_mode || 'white');
            setPreset(newestRec.preset || 'stagger-pop');
            setSpeed(newestRec.speed || 1.0);
            setResolution(newestRec.resolution || '1080p');
            if (newestRec.seo_title) setSeoTitle(newestRec.seo_title);
            if (newestRec.seo_keywords) setSeoKeywords(newestRec.seo_keywords);
            isHydratedRef.current = true;
            return;
          }
        }
      } catch {
        // fallback cleanly to default sample
      }

      isHydratedRef.current = true;
      await addSvgToQueue(
        'Pet Care Medical Cross',
        'Veterinary & Animal Clinic',
        DEFAULT_PET_CARE_SVG,
        true,
        true,
        { saveHistory: false, source: 'default' }
      );
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeItem = queue[activeIndex] || queue[0];

  const handleSelectQueueItem = (idx: number) => {
    const item = queueRef.current[idx] || queue[idx];
    setActiveIndex(idx);
    if (item) activeItemIdRef.current = item.id;
    setShowVideoOnStage(false);

    if (!item) return;

    if (item.primaryColor) setPrimaryColor(item.primaryColor);
    if (item.secondaryColor) setSecondaryColor(item.secondaryColor);
    if (item.seoLocked) {
      if (item.aiSeoTitle) setSeoTitle(item.aiSeoTitle);
      if (item.aiSeoKeywords) setSeoKeywords(item.aiSeoKeywords);
    }
    if (item.aiCustomCss) {
      setPreset('ai-custom');
    }
  };

  useEffect(() => {
    if (!activeItem) return;

    if (activeItem.seoLocked) {
      if (activeItem.aiSeoTitle) setSeoTitle(activeItem.aiSeoTitle);
      if (activeItem.aiSeoKeywords) setSeoKeywords(activeItem.aiSeoKeywords);
      return;
    }

    if (preset === 'ai-custom' && activeItem.aiSeoTitle && activeItem.aiSeoKeywords) {
      setSeoTitle(activeItem.aiSeoTitle);
      setSeoKeywords(activeItem.aiSeoKeywords);
      return;
    }

    const presetDescriptions: Record<string, string> = {
      'ai-custom': 'AI Animated Motion Graphic Loop',
      'stagger-pop': 'Sequential Pop-In Motion Graphic Loop',
      heartbeat: 'Rhythmic Heartbeat Pulse Loader Loop',
      'float-tilt': 'Playful Floating Character Animation Loop',
      'stroke-draw': 'Minimalist Line Art Stroke Reveal Loop',
    };

    const bgLabels: Record<string, string> = {
      white: 'Isolated on White Background',
      dark: 'on Dark Minimalist Background',
      chroma: 'on Green Screen Chroma Key',
      alpha: 'with Clean Minimalist Background',
    };

    const title = `${activeItem.name} Icon Animation, ${presetDescriptions[preset] || 'Motion Graphic Loop'} ${
      bgLabels[bgMode] || ''
    }, 4K Seamless Loop`;
    setSeoTitle(title);

    const baseNameWords = activeItem.name.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean);
    const nicheWords = activeItem.niche.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean);

    const stockKeywords = [
      ...baseNameWords,
      ...nicheWords,
      'icon', 'animation', 'animated', 'motion graphic', 'loop', 'seamless loop',
      'minimalist', 'flat design', 'vector', 'symbol', 'sign', 'emblem', 'badge',
      'ui', 'ux', 'app', 'interface', 'loader', 'loading', 'web design',
      'modern', 'clean', 'simple', '2d animation', 'motion design', 'infographic',
      'digital', 'concept', 'service', 'care', 'professional', 'corporate',
      'presentation', 'explainer', 'video', '4k', 'hd', 'isolated', 'alpha',
      'graphic', 'illustration', 'clip', 'footage', 'template', 'element',
    ];

    const uniqueKeywords = Array.from(new Set(stockKeywords)).slice(0, 48);
    setSeoKeywords(uniqueKeywords.join(', '));
  }, [activeIndex, activeItem?.name, activeItem?.niche, activeItem?.aiSeoTitle, activeItem?.aiSeoKeywords, activeItem?.seoLocked, preset, bgMode]);

  const iconLiveRef = useRef({
    isActive,
    queue,
    activeIndex,
    primaryColor,
    secondaryColor,
    bgMode,
    preset,
    speed,
    resolution,
    seoTitle,
    seoKeywords,
    isAiGenerating,
    isRecording,
    renderError,
  });

  iconLiveRef.current = {
    isActive,
    queue,
    activeIndex,
    primaryColor,
    secondaryColor,
    bgMode,
    preset,
    speed,
    resolution,
    seoTitle,
    seoKeywords,
    isAiGenerating,
    isRecording,
    renderError,
  };

  const buildIconLabSnapshot = useCallback(() => {
    const cur = iconLiveRef.current;
    const active = cur.queue[cur.activeIndex] || cur.queue[0];
    return {
      icon_lab: {
        queue: cur.queue.slice(-40).map((it) => ({
          id: it.id,
          name: it.name,
          niche: it.niche,
          rawSvg: it.rawSvg,
          primaryColor: it.primaryColor,
          secondaryColor: it.secondaryColor,
          aiConcept: it.aiConcept,
          aiCustomCss: it.aiCustomCss,
          aiSeoTitle: it.aiSeoTitle,
          aiSeoKeywords: it.aiSeoKeywords,
          seoLocked: it.seoLocked,
          source: it.source,
        })),
        activeItemId: active?.id || null,
        bgMode: cur.bgMode,
        preset: cur.preset,
        speed: cur.speed,
        resolution: cur.resolution,
        autoAi,
        stylePrompt,
      },
    };
  }, [autoAi, stylePrompt]);

  useEffect(() => {
    if (!isHydratedRef.current) return;
    if (saveWsTimerRef.current) clearTimeout(saveWsTimerRef.current);
    saveWsTimerRef.current = setTimeout(() => {
      studioApi.saveWorkspaceState(buildIconLabSnapshot());
    }, 450);

    const curItem = iconLiveRef.current.queue[iconLiveRef.current.activeIndex];
    if (curItem && curItem.source && curItem.source !== 'default') {
      if (historySyncTimerRef.current) clearTimeout(historySyncTimerRef.current);
      historySyncTimerRef.current = setTimeout(() => {
        persistIconRecord(curItem);
      }, 900);
    }
    return () => {
      if (saveWsTimerRef.current) clearTimeout(saveWsTimerRef.current);
      if (historySyncTimerRef.current) clearTimeout(historySyncTimerRef.current);
    };
  }, [
    queue,
    activeIndex,
    primaryColor,
    secondaryColor,
    bgMode,
    preset,
    speed,
    resolution,
    autoAi,
    stylePrompt,
    seoTitle,
    seoKeywords,
    buildIconLabSnapshot,
    persistIconRecord,
  ]);

  useEffect(() => {
    const flushOnLeave = () => {
      if (!isHydratedRef.current) return;
      studioApi.saveWorkspaceState(buildIconLabSnapshot(), true);
    };
    window.addEventListener('pagehide', flushOnLeave);
    return () => {
      window.removeEventListener('pagehide', flushOnLeave);
    };
  }, [buildIconLabSnapshot]);

  const activeIconId = activeItem?.id || 'empty';
  const activeIconAssetKey = `icon:${activeIconId}`;

  useEffect(() => {
    if (!isActive) return;
    updateSummary({
      mode: 'icon_animator',
      specs: {
        duration: 5.0,
        width: resolution === '4k' ? 3840 : 1920,
        height: resolution === '4k' ? 2160 : 1080,
        fps: 30,
        format: bgMode === 'alpha' ? 'webm' : 'mp4',
        preset,
      },
      selectedLayerKey: activeIconId,
      selectedLayerLabel: activeItem?.name,
      hasSvg: Boolean(activeItem?.rawSvg),
      hasStage: Boolean(activeItem?.rigged),
      hasScript: Boolean(activeItem?.rigged),
      isRendering: isRecording,
      isGenerating: isAiGenerating,
      errorText: renderError,
      assetKey: activeIconAssetKey,
      iconName: activeItem?.name,
    });
  }, [
    isActive,
    activeIconId,
    activeItem?.name,
    activeItem?.rawSvg,
    activeItem?.rigged,
    resolution,
    bgMode,
    preset,
    isRecording,
    isAiGenerating,
    renderError,
    activeIconAssetKey,
    updateSummary,
  ]);

  const generateAnimationCSS = (scopeSelector = '') => {
    if (!activeItem?.rigged) return '';

    const s = scopeSelector ? `${scopeSelector} ` : '';
    const layers = activeItem.rigged.layers;
    const dur = (base: number) => `${(base / speed).toFixed(2)}s`;

    let css = `
  ${s}[data-role="primary"] {
    fill: ${primaryColor};
    transform-box: fill-box;
    transform-origin: center;
  }
  ${s}[data-role="cutout"] {
    fill: ${secondaryColor};
    transform-box: fill-box;
    transform-origin: center;
  }
  ${s}#inner-group {
    transform-box: fill-box;
    transform-origin: center;
  }`;

    if (preset === 'ai-custom' && activeItem.aiCustomCss) {
      let scopedAiCss = activeItem.aiCustomCss.replace(/(#rig-layer-\d+|#inner-group)\b/g, `${s}$1`);
      if (speed !== 1.0) {
        scopedAiCss = scopedAiCss.replace(/(:\s*[^;{}]*?)\b(\d+(?:\.\d+)?)s\b/g, (match, prefix, sec) => {
          const val = parseFloat(sec);
          return val > 0 ? `${prefix}${(val / speed).toFixed(2)}s` : match;
        });
      }
      css += `\n${scopedAiCss}`;
      return css;
    }

    if (preset === 'stagger-pop' || (preset === 'ai-custom' && !activeItem.aiCustomCss)) {
      const cycleDur = dur(2.8);
      css += `
  @keyframes msBasePop {
    0% { transform: scale(0.82); opacity: 0.2; }
    16% { transform: scale(1.06); opacity: 1; }
    24%, 88% { transform: scale(1); opacity: 1; }
    100% { transform: scale(0.82); opacity: 0.2; }
  }
  @keyframes msLayerPop {
    0%, 10% { transform: scale(0); opacity: 0; }
    26% { transform: scale(1.22); opacity: 1; }
    35%, 86% { transform: scale(1); opacity: 1; }
    100% { transform: scale(0); opacity: 0; }
  }
  ${s}#rig-layer-0 {
    animation: msBasePop ${cycleDur} cubic-bezier(0.34, 1.56, 0.64, 1) infinite both;
  }`;
      layers.slice(1).forEach((l, idx) => {
        const delay = (((idx + 1) * 0.14) / speed).toFixed(2);
        css += `
  ${s}#${l.id} {
    animation: msLayerPop ${cycleDur} cubic-bezier(0.34, 1.56, 0.64, 1) ${delay}s infinite both;
  }`;
      });
    } else if (preset === 'heartbeat') {
      const cycleDur = dur(1.8);
      css += `
  @keyframes msHeartbeat {
    0%, 100% { transform: scale(1); }
    14% { transform: scale(1.16); }
    28% { transform: scale(0.96); }
    42% { transform: scale(1.12); }
    65% { transform: scale(1); }
  }
  ${s}#inner-group {
    animation: msHeartbeat ${cycleDur} ease-in-out infinite;
  }`;
      if (layers.length === 1) {
        css += `
  ${s}#rig-layer-0 {
    animation: msHeartbeat ${cycleDur} ease-in-out infinite;
  }`;
      }
    } else if (preset === 'float-tilt') {
      const cycleDur = dur(2.6);
      css += `
  @keyframes msFloatTilt {
    0%, 100% { transform: translateY(0px) rotate(0deg); }
    25% { transform: translateY(-10px) rotate(-4deg); }
    50% { transform: translateY(0px) rotate(0deg); }
    75% { transform: translateY(-10px) rotate(4deg); }
  }
  @keyframes msInnerBounce {
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.08); }
  }
  ${s}#rig-root-group {
    transform-box: fill-box;
    transform-origin: center;
    animation: msFloatTilt ${cycleDur} ease-in-out infinite;
  }
  ${s}#inner-group {
    animation: msInnerBounce ${dur(1.3)} ease-in-out infinite;
  }`;
    } else if (preset === 'stroke-draw') {
      const cycleDur = dur(3.2);
      layers.forEach((l, idx) => {
        const len = l.length;
        const fillColor = l.role === 'primary' ? primaryColor : secondaryColor;
        const strokeColor = l.role === 'primary' ? primaryColor : secondaryColor;
        const delay = ((idx * 0.15) / speed).toFixed(2);
        css += `
  @keyframes msDraw_${idx} {
    0% { stroke-dashoffset: ${len}; fill-opacity: 0; }
    45% { stroke-dashoffset: 0; fill-opacity: 0; }
    65%, 88% { stroke-dashoffset: 0; fill-opacity: 1; }
    100% { stroke-dashoffset: ${len}; fill-opacity: 0; }
  }
  ${s}#${l.id} {
    fill: ${fillColor};
    stroke: ${strokeColor};
    stroke-width: 6;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-dasharray: ${len};
    animation: msDraw_${idx} ${cycleDur} ease-in-out ${delay}s infinite both;
  }`;
      });
    }

    return css;
  };

  const buildStandaloneSVG = (forPreview = false) => {
    if (!activeItem?.rigged) return '';
    const scope = forPreview ? '#live-stage-svg' : '';
    const idAttr = forPreview ? 'id="live-stage-svg"' : '';
    const css = generateAnimationCSS(scope);

    const primaryLayers = activeItem.rigged.layers.filter((_, i) => i === 0).map((l) => l.outerHTML).join('\n    ');
    const innerLayers = activeItem.rigged.layers.slice(1).map((l) => l.outerHTML).join('\n      ');

    return `<svg ${idAttr} xmlns="http://www.w3.org/2000/svg" viewBox="${activeItem.rigged.viewBox}" width="100%" height="100%">
  <style>${css}</style>
  <g id="rig-root-group">
    ${primaryLayers}
    <g id="inner-group">
      ${innerLayers}
    </g>
  </g>
</svg>`;
  };

  const refreshPreview = () => {
    setShowVideoOnStage(false);
    if (previewContainerRef.current) {
      previewContainerRef.current.innerHTML = '';
      void previewContainerRef.current.offsetWidth;
      previewContainerRef.current.innerHTML = buildStandaloneSVG(true);
    }
  };

  useEffect(() => {
    if (!showVideoOnStage) {
      refreshPreview();
    }
  }, [activeIndex, activeItem, preset, primaryColor, secondaryColor, speed, showVideoOnStage]);

  const exportStockVideo = async () => {
    const live = iconLiveRef.current;
    const exportItem = live.queue[live.activeIndex] || live.queue[0];
    if (!exportItem?.rawSvg || live.isRecording) return;
    setIsRecording(true);
    iconLiveRef.current.isRecording = true;
    setRecordingProgress(0);
    setRenderError(null);

    try {
      const backendBackdrop = live.bgMode === 'chroma' ? 'chroma_green' : live.bgMode;
      const backendPreset = live.preset.replace('-', '_');
      const w = live.resolution === '4k' ? 3840 : 1920;
      const h = live.resolution === '4k' ? 2160 : 1080;
      const exportFormat = live.bgMode === 'alpha' ? 'webm' : 'mp4';

      const pkg = await studioApi.generate_icon_factory_script({
        svg_content: exportItem.rawSvg,
        preset: backendPreset,
        backdrop: backendBackdrop,
        primary_color: live.primaryColor,
        secondary_color: live.secondaryColor,
        duration: 5.0,
        width: w,
        height: h,
        fps: 30,
        name_hint: exportItem.name,
        model: selectedAiModel,
        strict_model: backendPreset === 'ai_custom' ? strictAiModel : false,
        speed: live.speed,
      });

      if (!pkg.success || !pkg.script_path) {
        throw new Error(pkg.error || 'Failed to generate PyCairo stock script.');
      }

      const renderRes = await studioApi.start_render({
        script_path: pkg.script_path,
        duration: 5.0,
        width: w,
        height: h,
        fps: 30,
        format: exportFormat,
        transparent: live.bgMode === 'alpha',
        preset: 'fast',
        force: true,
        title: `${exportItem.name} (${live.resolution.toUpperCase()} Stock)`,
        source_mode: 'icon',
        svg_content: exportItem.rawSvg,
      });

      if (!renderRes.success) {
        throw new Error(renderRes.error || 'Render initialization failed.');
      }

      const jobId = renderRes.job_id;
      activeJobIdRef.current = jobId || null;
      setGlobalRender({
        active: true,
        percent: 0,
        mode: 'icon_animator',
        label: exportItem.name,
      });

      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = setInterval(async () => {
        try {
          const status = await studioApi.get_render_status(jobId);
          if (status.progress) {
            const pct = Math.round(status.progress.percent ?? 0);
            setRecordingProgress(pct);
            setGlobalRender({
              active: true,
              percent: pct,
              mode: 'icon_animator',
              label: exportItem.name,
            });
          }
          if (!status.running) {
            clearInterval(pollIntervalRef.current);
            activeJobIdRef.current = null;
            setIsRecording(false);
            iconLiveRef.current.isRecording = false;
            setGlobalRender(null);
            if (status.error) {
              setRenderError(status.error);
            } else {
              const outPath = status.result?.output_path || renderRes.output_path || '';
              const vidId = status.video_id || status.result?.video_id || renderRes.video_id || null;
              setCompletedVideoPath(outPath);
              setCompletedVideoId(vidId);
              setShowVideoOnStage(true);
              onVideoSaved?.();
              showToast(`Exported ${live.resolution.toUpperCase()} Stock Video & saved to My Videos!`);
            }
          }
        } catch (e: any) {
          console.error(e);
        }
      }, 350);
    } catch (err: any) {
      setIsRecording(false);
      iconLiveRef.current.isRecording = false;
      setGlobalRender(null);
      setRenderError(err?.message || 'Stock video export failed.');
    }
  };

  const runSequentialIconJobs = async (
    tasks: Array<{
      item: QueueItem;
      backdrop: 'white' | 'dark' | 'chroma' | 'alpha';
      titleSuffix: string;
      label: string;
      selectQueueIndex?: number;
    }>,
    packName: string,
    completionNoun: string
  ) => {
    const live = iconLiveRef.current;
    if (tasks.length === 0 || live.isRecording || live.isAiGenerating) return;

    batchCancelRef.current = false;
    setIsRecording(true);
    iconLiveRef.current.isRecording = true;
    setRecordingProgress(0);
    setRenderError(null);
    setExportedPack(null);

    const completedMeta: StockBundleMeta[] = [];
    const backendPreset = live.preset.replace('-', '_');
    const w = live.resolution === '4k' ? 3840 : 1920;
    const h = live.resolution === '4k' ? 2160 : 1080;

    try {
      for (let idx = 0; idx < tasks.length; idx++) {
        if (batchCancelRef.current) break;
        const t = tasks[idx];
        const backendBackdrop = t.backdrop === 'chroma' ? 'chroma_green' : t.backdrop;
        const exportFormat = t.backdrop === 'alpha' ? 'webm' : 'mp4';

        setBatchStatus({ current: idx + 1, total: tasks.length, name: t.label });
        setRecordingProgress(0);
        if (typeof t.selectQueueIndex === 'number') {
          setActiveIndex(t.selectQueueIndex);
          activeItemIdRef.current = t.item.id;
          setPrimaryColor(t.item.primaryColor);
          setSecondaryColor(t.item.secondaryColor);
        }
        setGlobalRender({
          active: true,
          percent: 0,
          mode: 'icon_animator',
          label: `Batch ${idx + 1}/${tasks.length}: ${t.label}`,
        });

        const pkg = await studioApi.generate_icon_factory_script({
          svg_content: t.item.rawSvg,
          preset: backendPreset,
          backdrop: backendBackdrop,
          primary_color: t.item.primaryColor,
          secondary_color: t.item.secondaryColor,
          duration: 5.0,
          width: w,
          height: h,
          fps: 30,
          name_hint: t.item.name,
          model: selectedAiModel,
          strict_model: backendPreset === 'ai_custom' ? strictAiModel : false,
          speed: live.speed,
        });

        if (!pkg.success || !pkg.script_path) {
          throw new Error(pkg.error || `Failed to compile ${t.label}.`);
        }

        const clipTitle = `${t.item.name} (${t.titleSuffix})`;
        const renderRes = await studioApi.start_render({
          script_path: pkg.script_path,
          duration: 5.0,
          width: w,
          height: h,
          fps: 30,
          format: exportFormat,
          transparent: t.backdrop === 'alpha',
          preset: 'fast',
          force: true,
          title: clipTitle,
          source_mode: 'icon',
          svg_content: t.item.rawSvg,
        });

        if (!renderRes.success || !renderRes.job_id) {
          throw new Error(renderRes.error || `Failed to start render for ${t.label}.`);
        }

        activeJobIdRef.current = renderRes.job_id;

        const jobResult = await new Promise<{ ok: boolean; error?: string; outPath?: string; vidId?: string | null }>((resolve) => {
          const timer = setInterval(async () => {
            if (batchCancelRef.current) {
              clearInterval(timer);
              resolve({ ok: false, error: 'Batch export cancelled.' });
              return;
            }
            try {
              const st = await studioApi.get_render_status(renderRes.job_id);
              if (st.progress) {
                const pct = Math.round(st.progress.percent ?? 0);
                setRecordingProgress(pct);
                setGlobalRender({
                  active: true,
                  percent: pct,
                  mode: 'icon_animator',
                  label: `Batch ${idx + 1}/${tasks.length}: ${t.label}`,
                });
              }
              if (!st.running) {
                clearInterval(timer);
                if (st.error) {
                  resolve({ ok: false, error: st.error });
                } else {
                  resolve({
                    ok: true,
                    outPath: st.result?.output_path || renderRes.output_path || '',
                    vidId: st.video_id || st.result?.video_id || renderRes.video_id || null,
                  });
                }
              }
            } catch (err: any) {
              clearInterval(timer);
              resolve({ ok: false, error: err?.message || 'Status polling error.' });
            }
          }, 350);
        });

        if (!jobResult.ok) {
          if (batchCancelRef.current) break;
          throw new Error(jobResult.error || `Render failed for ${t.label}.`);
        }

        setCompletedVideoPath(jobResult.outPath || null);
        setCompletedVideoId(jobResult.vidId || null);
        setShowVideoOnStage(true);
        if (jobResult.vidId) {
          completedMeta.push({
            video_id: jobResult.vidId,
            title: t.item.aiSeoTitle || clipTitle,
            keywords: t.item.aiSeoKeywords || seoKeywords,
            category: t.item.niche || 'Technology',
            backdrop: t.backdrop,
          });
        }
        onVideoSaved?.();
      }

      if (completedMeta.length > 0) {
        setExportedPack({ packName, items: completedMeta });
      }
      if (!batchCancelRef.current) {
        showToast(`${completionNoun} ${completedMeta.length}/${tasks.length} videos to My Videos!`);
      }
    } catch (err: any) {
      setRenderError(err?.message || 'Batch export failed.');
    } finally {
      activeJobIdRef.current = null;
      setIsRecording(false);
      iconLiveRef.current.isRecording = false;
      setBatchStatus(null);
      setGlobalRender(null);
    }
  };

  const exportAllQueueItems = async () => {
    const live = iconLiveRef.current;
    const tasks = live.queue.map((item, idx) => ({
      item,
      backdrop: live.bgMode,
      titleSuffix: `${live.resolution.toUpperCase()} Stock`,
      label: item.name,
      selectQueueIndex: idx,
    }));
    await runSequentialIconJobs(tasks, 'icon_batch_pack', 'Batch exported');
  };

  const exportAllBackdropsPack = async () => {
    const live = iconLiveRef.current;
    const item = live.queue[live.activeIndex] || live.queue[0];
    if (!item) return;
    const syncedItem: QueueItem = {
      ...item,
      primaryColor: live.primaryColor,
      secondaryColor: live.secondaryColor,
      aiSeoTitle: seoTitle || item.aiSeoTitle,
      aiSeoKeywords: seoKeywords || item.aiSeoKeywords,
    };
    const backdrops: Array<{ mode: 'white' | 'dark' | 'chroma' | 'alpha'; label: string }> = [
      { mode: 'white', label: 'White BG' },
      { mode: 'dark', label: 'Dark BG' },
      { mode: 'chroma', label: 'Green Screen' },
      { mode: 'alpha', label: 'Alpha WebM' },
    ];
    const tasks = backdrops.map((b) => ({
      item: syncedItem,
      backdrop: b.mode,
      titleSuffix: `${live.resolution.toUpperCase()} ${b.label}`,
      label: `${syncedItem.name} (${b.label})`,
    }));
    await runSequentialIconJobs(
      tasks,
      `${syncedItem.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_4x_stock_pack`,
      '4-Backdrop Pack exported'
    );
  };

  const handleDownloadPackZip = async () => {
    if (!exportedPack || exportedPack.items.length === 0 || isDownloadingBundle) return;
    setIsDownloadingBundle(true);
    setRenderError(null);
    try {
      const res = await studioApi.download_stock_bundle({
        video_ids: exportedPack.items.map((x) => x.video_id),
        pack_name: exportedPack.packName,
        metadata: exportedPack.items,
      });
      if (!res.success || !res.blob) {
        setRenderError(res.error || 'Could not build Stock ZIP archive.');
        return;
      }
      triggerBrowserBlobDownload(res.blob, res.filename || `${exportedPack.packName}.zip`);
      showToast('Downloaded Stock ZIP + Shutterstock & Adobe Stock CSVs!');
    } finally {
      setIsDownloadingBundle(false);
    }
  };

  useEffect(() => {
    const adapter = {
      getContext: () => {
        const s = iconLiveRef.current;
        const item = s.queue[s.activeIndex] || s.queue[0];
        return {
          mode: 'icon_animator',
          has_svg: Boolean(item?.rawSvg),
          has_stage: Boolean(item?.rigged),
          has_script: Boolean(item?.rigged),
          specs: {
            duration: 5.0,
            width: s.resolution === '4k' ? 3840 : 1920,
            height: s.resolution === '4k' ? 2160 : 1080,
            fps: 30,
            format: s.bgMode === 'alpha' ? 'webm' : 'mp4',
            preset: s.preset,
          },
          icon_state: {
            name: item?.name || 'Untitled Icon',
            niche: item?.niche || '',
            primary_color: s.primaryColor,
            secondary_color: s.secondaryColor,
            bg_mode: s.bgMode,
            preset: s.preset,
            speed: s.speed,
            resolution: s.resolution,
            seo_title: s.seoTitle,
            seo_keywords: s.seoKeywords,
            queue_count: s.queue.length,
          },
          error_text: s.renderError,
        };
      },

      captureSnapshot: () => {
        const s = iconLiveRef.current;
        return {
          activeIndex: s.activeIndex,
          primaryColor: s.primaryColor,
          secondaryColor: s.secondaryColor,
          bgMode: s.bgMode,
          preset: s.preset,
          speed: s.speed,
          resolution: s.resolution,
          seoTitle: s.seoTitle,
          seoKeywords: s.seoKeywords,
          queue: JSON.parse(JSON.stringify(s.queue)),
        };
      },

      restoreSnapshot: (snap: any) => {
        if (!snap) return;
        if (Array.isArray(snap.queue)) {
          queueRef.current = snap.queue;
          setQueue(snap.queue);
          iconLiveRef.current.queue = snap.queue;
        }
        if (typeof snap.activeIndex === 'number') {
          setActiveIndex(snap.activeIndex);
          iconLiveRef.current.activeIndex = snap.activeIndex;
          const restoredItem = Array.isArray(snap.queue)
            ? snap.queue[snap.activeIndex] || snap.queue[0]
            : undefined;
          activeItemIdRef.current = restoredItem?.id || null;
        }
        if (typeof snap.primaryColor === 'string') {
          setPrimaryColor(snap.primaryColor);
          iconLiveRef.current.primaryColor = snap.primaryColor;
        }
        if (typeof snap.secondaryColor === 'string') {
          setSecondaryColor(snap.secondaryColor);
          iconLiveRef.current.secondaryColor = snap.secondaryColor;
        }
        if (snap.bgMode) {
          setBgMode(snap.bgMode);
          iconLiveRef.current.bgMode = snap.bgMode;
        }
        if (snap.preset) {
          setPreset(snap.preset);
          iconLiveRef.current.preset = snap.preset;
        }
        if (typeof snap.speed === 'number') {
          setSpeed(snap.speed);
          iconLiveRef.current.speed = snap.speed;
        }
        if (snap.resolution) {
          setResolution(snap.resolution);
          iconLiveRef.current.resolution = snap.resolution;
        }
        if (typeof snap.seoTitle === 'string') {
          setSeoTitle(snap.seoTitle);
          iconLiveRef.current.seoTitle = snap.seoTitle;
        }
        if (typeof snap.seoKeywords === 'string') {
          setSeoKeywords(snap.seoKeywords);
          iconLiveRef.current.seoKeywords = snap.seoKeywords;
        }
        setShowVideoOnStage(false);
      },

      applyImmediateActions: (actions: AgentAction[]): { notice?: string; assetKey?: string } => {
        const s = iconLiveRef.current;
        if (s.isAiGenerating || s.isRecording) {
          return { notice: 'Icon Lab is busy AI-directing or exporting; please wait for completion.' };
        }
        const notices: string[] = [];
        let targetIdx = s.activeIndex;
        let nextPrimary = s.primaryColor;
        let nextSecondary = s.secondaryColor;
        let nextSeoTitle = s.seoTitle;
        let nextSeoKeywords = s.seoKeywords;
        let nextSeoLocked: boolean | undefined;
        let createdAssetKey: string | undefined;

        for (const act of actions) {
          if (act.type === 'create_svg_asset') {
            const p = act.payload || {};
            const svgText = String(p.svg_content || '').trim();
            const rigged = parseAndRigSVG(svgText);
            if (!rigged) {
              notices.push('Generated SVG lacked valid vector geometry.');
              continue;
            }
            const itemName = String(p.name || 'Custom Vector Icon').trim();
            const itemNiche = String(p.niche || 'Vector Motion Graphic').trim();

            if (typeof p.primary_color === 'string') {
              nextPrimary = p.primary_color;
              setPrimaryColor(nextPrimary);
              iconLiveRef.current.primaryColor = nextPrimary;
            }
            if (typeof p.secondary_color === 'string') {
              nextSecondary = p.secondary_color;
              setSecondaryColor(nextSecondary);
              iconLiveRef.current.secondaryColor = nextSecondary;
            }
            if (typeof p.bg_mode === 'string') {
              const bm = p.bg_mode as 'white' | 'dark' | 'chroma' | 'alpha';
              setBgMode(bm);
              iconLiveRef.current.bgMode = bm;
            }
            const requestedPreset = typeof p.preset === 'string' ? p.preset : 'stagger-pop';
            const nextPreset = (
              requestedPreset === 'ai-custom' ? 'stagger-pop' : requestedPreset
            ) as 'stagger-pop' | 'heartbeat' | 'float-tilt' | 'stroke-draw';
            setPreset(nextPreset);
            iconLiveRef.current.preset = nextPreset;

            if (typeof p.speed === 'number') {
              setSpeed(p.speed);
              iconLiveRef.current.speed = p.speed;
            }
            if (p.resolution === '1080p' || p.resolution === '4k') {
              setResolution(p.resolution);
              iconLiveRef.current.resolution = p.resolution;
            }
            if (typeof p.seo_title === 'string' && p.seo_title.trim()) {
              nextSeoTitle = p.seo_title.trim();
              setSeoTitle(nextSeoTitle);
              iconLiveRef.current.seoTitle = nextSeoTitle;
              nextSeoLocked = true;
            }
            if (typeof p.seo_keywords === 'string' && p.seo_keywords.trim()) {
              nextSeoKeywords = p.seo_keywords.trim();
              setSeoKeywords(nextSeoKeywords);
              iconLiveRef.current.seoKeywords = nextSeoKeywords;
              nextSeoLocked = true;
            }

            const newId =
              typeof p.icon_id === 'string' && p.icon_id.trim()
                ? p.icon_id.trim()
                : `ico_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            const newItem: QueueItem = {
              id: newId,
              name: itemName,
              niche: itemNiche,
              rawSvg: svgText,
              rigged,
              primaryColor: nextPrimary,
              secondaryColor: nextSecondary,
              aiConcept: 'Vector icon synthesized by RenderPy Copilot.',
              aiCustomCss: '',
              aiSeoTitle: nextSeoLocked ? nextSeoTitle : '',
              aiSeoKeywords: nextSeoLocked ? nextSeoKeywords : '',
              seoLocked: Boolean(nextSeoLocked),
              source: 'copilot',
            };

            const nextQueue = [...queueRef.current, newItem];
            queueRef.current = nextQueue;
            iconLiveRef.current.queue = nextQueue;
            setQueue(nextQueue);
            targetIdx = nextQueue.length - 1;
            activeItemIdRef.current = newItem.id;
            setActiveIndex(targetIdx);
            iconLiveRef.current.activeIndex = targetIdx;
            createdAssetKey = `icon:${newItem.id}`;
            setShowVideoOnStage(false);
            notices.push(`Created & loaded "${itemName}" icon animation preview.`);
            studioApi.saveWorkspaceState(buildIconLabSnapshot());
            studioApi.listIconHistory().then((hr) => {
              if (hr.success && Array.isArray(hr.icons)) setIconHistory(hr.icons);
            });
          } else if (act.type === 'update_icon_style') {
            const p = act.payload || {};
            if (typeof p.primary_color === 'string') {
              nextPrimary = p.primary_color;
              setPrimaryColor(nextPrimary);
              iconLiveRef.current.primaryColor = nextPrimary;
            }
            if (typeof p.secondary_color === 'string') {
              nextSecondary = p.secondary_color;
              setSecondaryColor(nextSecondary);
              iconLiveRef.current.secondaryColor = nextSecondary;
            }
            if (typeof p.bg_mode === 'string') {
              const bm = p.bg_mode as 'white' | 'dark' | 'chroma' | 'alpha';
              setBgMode(bm);
              iconLiveRef.current.bgMode = bm;
            }
            if (typeof p.preset === 'string') {
              const pr = p.preset as 'ai-custom' | 'stagger-pop' | 'heartbeat' | 'float-tilt' | 'stroke-draw';
              setPreset(pr);
              iconLiveRef.current.preset = pr;
            }
            if (typeof p.speed === 'number') {
              setSpeed(p.speed);
              iconLiveRef.current.speed = p.speed;
            }
            if (p.resolution === '1080p' || p.resolution === '4k') {
              setResolution(p.resolution);
              iconLiveRef.current.resolution = p.resolution;
            }
            setShowVideoOnStage(false);
            notices.push('Updated Icon Lab style & preset.');
          } else if (act.type === 'update_icon_seo') {
            const p = act.payload || {};
            if (typeof p.seo_title === 'string') {
              nextSeoTitle = p.seo_title;
              setSeoTitle(nextSeoTitle);
              iconLiveRef.current.seoTitle = nextSeoTitle;
              nextSeoLocked = true;
            }
            if (typeof p.seo_keywords === 'string') {
              nextSeoKeywords = p.seo_keywords;
              setSeoKeywords(nextSeoKeywords);
              iconLiveRef.current.seoKeywords = nextSeoKeywords;
              nextSeoLocked = true;
            }
            notices.push('Updated Microstock SEO metadata.');
          } else if (act.type === 'set_specs') {
            const p = act.payload || {};
            if (typeof p.width === 'number' && p.width >= 3840) {
              setResolution('4k');
              iconLiveRef.current.resolution = '4k';
            } else if (typeof p.width === 'number') {
              setResolution('1080p');
              iconLiveRef.current.resolution = '1080p';
            }
            if (p.format === 'webm') {
              setBgMode('alpha');
              iconLiveRef.current.bgMode = 'alpha';
            }
            notices.push('Synced Icon Lab export resolution.');
          }
        }

        if (queueRef.current.length > 0) {
          const updated = queueRef.current.map((it, idx) =>
            idx === targetIdx
              ? {
                  ...it,
                  primaryColor: nextPrimary,
                  secondaryColor: nextSecondary,
                  ...(nextSeoLocked
                    ? {
                        seoLocked: true,
                        aiSeoTitle: nextSeoTitle,
                        aiSeoKeywords: nextSeoKeywords,
                      }
                    : {}),
                }
              : it
          );
          queueRef.current = updated;
          iconLiveRef.current.queue = updated;
          setQueue(updated);
        }

        return { notice: notices.join(' ') || undefined, assetKey: createdAssetKey };
      },

      executeConfirmedAction: async (action: AgentAction): Promise<{ ok: boolean; notice?: string }> => {
        const s = iconLiveRef.current;
        if (s.isAiGenerating || s.isRecording) {
          return { ok: false, notice: 'Icon Lab is already generating or exporting.' };
        }
        if (action.type === 'start_render') {
          await exportStockVideo();
          return { ok: true, notice: 'Started Icon Lab stock video export.' };
        }
        return { ok: false, notice: 'Unsupported Icon Lab confirmation action.' };
      },
    };

    registerIconAdapter(adapter);
    return () => registerIconAdapter(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registerIconAdapter]);

  const handleCancelRender = async () => {
    try {
      batchCancelRef.current = true;
      await studioApi.cancel_render(activeJobIdRef.current || undefined);
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      activeJobIdRef.current = null;
      setIsRecording(false);
      iconLiveRef.current.isRecording = false;
      setBatchStatus(null);
      setGlobalRender(null);
      setRenderError('Stock render cancelled.');
    } catch (err) {
      console.error(err);
    }
  };

  const handleFileList = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const svgFiles = Array.from(files).filter(
      (f) => f.name.toLowerCase().endsWith('.svg') || f.type === 'image/svg+xml'
    );
    if (svgFiles.length === 0) {
      showToast('Please select valid .svg files.');
      return;
    }
    svgFiles.forEach((file, idx) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        if (text) {
          const cleanName = file.name.replace(/\.svg$/i, '').replace(/[_-]+/g, ' ').trim();
          addSvgToQueue(cleanName, 'Vector Icon', text, idx === 0, true);
        }
      };
      reader.readAsText(file);
    });
  };

  const PRESET_CARDS: Array<{
    id: 'ai-custom' | 'stagger-pop' | 'heartbeat' | 'float-tilt' | 'stroke-draw';
    name: string;
    desc: string;
    badge?: string;
  }> = [
    {
      id: 'ai-custom',
      name: 'AI Bespoke Motion',
      badge: 'AI',
      desc: activeItem?.aiCustomCss
        ? activeItem.aiConcept
        : 'Per-layer motion choreographed by Gemini AI for this icon.',
    },
    {
      id: 'stagger-pop',
      name: 'Sequential Layer Pop',
      desc: 'Base shape lands first, inner cutout elements pop sequentially.',
    },
    {
      id: 'heartbeat',
      name: 'Heartbeat & Glow Pulse',
      desc: 'Double-beat rhythmic pulse ideal for health & UI loaders.',
    },
    {
      id: 'float-tilt',
      name: 'Playful Float & Tilt',
      desc: 'Gentle levitation with subtle character rock and inner bounce.',
    },
    {
      id: 'stroke-draw',
      name: 'Vector Stroke Reveal',
      desc: 'Self-drawing outline reveal that fills into solid vector shapes.',
    },
  ];

  const resolutionLabel = resolution === '4k' ? '3840×2160' : '1920×1080';
  const exportExtLabel = bgMode === 'alpha' ? 'WebM Alpha' : 'MP4';

  const seoKeywordCount = seoKeywords
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean).length;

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

  return (
    <div className="flex flex-col lg:flex-row lg:h-[calc(100vh-3.5rem)] lg:overflow-hidden w-full select-text">
      <style>{`
        .checkerboard-pattern {
          background-color: #1e293b;
          background-image:
            linear-gradient(45deg, #334155 25%, transparent 25%),
            linear-gradient(-45deg, #334155 25%, transparent 25%),
            linear-gradient(45deg, transparent 75%, #334155 75%),
            linear-gradient(-45deg, transparent 75%, #334155 75%);
          background-size: 20px 20px;
          background-position: 0 0, 0 10px, 10px -10px, -10px 0;
        }
      `}</style>

      <input
        ref={fileInputRef}
        id="icon-lab-file-upload"
        name="iconSvgFiles"
        type="file"
        accept=".svg,image/svg+xml"
        multiple
        className="hidden"
        onChange={(e) => {
          handleFileList(e.target.files);
          e.target.value = '';
        }}
      />

      {/* ── LEFT OPTIONS SIDEBAR (Matches AI / SVG / Script Studio) ── */}
      {!isSidebarCollapsed && (
        <aside
          aria-label="Icon Lab Options Sidebar"
          className="w-full lg:w-[320px] xl:w-[372px] shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-slate-950/65 backdrop-blur-2xl flex flex-col lg:h-full"
        >
          {/* Sidebar Header */}
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-500 text-slate-950 shadow-md shadow-sky-500/20">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xs font-extrabold text-white truncate">Icon Animation Lab</h2>
                <p className="text-[10px] text-slate-400 truncate">Microstock Rigging &amp; Controls</p>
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

          {/* Scrollable Controls Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* 1. Batch Queue & Dropzone */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Batch Icon Queue ({queue.length})
                </span>
                <label
                  htmlFor="icon-lab-auto-ai"
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-300 cursor-pointer"
                >
                  <input
                    id="icon-lab-auto-ai"
                    name="autoAi"
                    type="checkbox"
                    checked={autoAi}
                    onChange={(e) => setAutoAi(e.target.checked)}
                    className="rounded border-white/20 bg-slate-900 text-sky-400 focus:ring-sky-500"
                  />
                  <span>Auto-AI</span>
                </label>
              </div>

              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  handleFileList(e.dataTransfer.files);
                }}
                className={`cursor-pointer rounded-xl border-2 border-dashed p-3.5 text-center transition ${
                  isDragOver
                    ? 'border-sky-400 bg-sky-500/15'
                    : 'border-sky-500/30 hover:border-sky-400 bg-sky-950/15'
                }`}
              >
                <p className="text-xs font-bold text-white">
                  Drop <span className="text-sky-400">.svg</span> icons or click to upload
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">Auto-rigs layers &amp; triggers AI motion</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/[0.08] transition"
                >
                  <Upload className="h-3.5 w-3.5 text-sky-400" />
                  <span>Upload SVGs</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPasteModal(true)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/[0.08] transition"
                >
                  <Code className="h-3.5 w-3.5 text-indigo-400" />
                  <span>Paste SVG</span>
                </button>
              </div>

              {/* Saved Icon History Drawer */}
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02]">
                <button
                  type="button"
                  onClick={() => setShowHistoryDrawer((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3 py-2 text-[11px] font-bold text-slate-200 hover:text-white transition"
                >
                  <span className="flex items-center gap-1.5">
                    <History className="h-3.5 w-3.5 text-sky-400" />
                    <span>Saved Icon History ({iconHistory.length})</span>
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-slate-400 transition-transform ${
                      showHistoryDrawer ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {showHistoryDrawer && (
                  <div className="border-t border-white/[0.07] p-2 space-y-1.5 max-h-48 overflow-y-auto">
                    {iconHistory.length === 0 ? (
                      <p className="py-2 text-center text-[10px] text-slate-400">
                        Uploaded or Copilot-generated icons save here automatically.
                      </p>
                    ) : (
                      iconHistory.map((rec) => (
                        <div
                          key={rec.id}
                          onClick={() => {
                            const existingIdx = queueRef.current.findIndex((q) => q.id === rec.id);
                            if (existingIdx >= 0) {
                              handleSelectQueueItem(existingIdx);
                              setBgMode(rec.bg_mode || 'white');
                              setPreset(rec.preset || 'stagger-pop');
                              setSpeed(rec.speed || 1.0);
                              setResolution(rec.resolution || '1080p');
                              showToast(`Loaded "${rec.name}" from history!`);
                              return;
                            }
                            const rigged = parseAndRigSVG(rec.svg_content);
                            if (!rigged) {
                              showToast('Saved icon SVG could not be parsed.');
                              return;
                            }
                            const loadedItem: QueueItem = {
                              id: rec.id,
                              name: rec.name,
                              niche: rec.niche,
                              rawSvg: rec.svg_content,
                              rigged,
                              primaryColor: rec.primary_color || '#0F766E',
                              secondaryColor: rec.secondary_color || '#FFFFFF',
                              aiConcept: rec.ai_concept || 'Loaded from saved history.',
                              aiCustomCss: rec.ai_custom_css || '',
                              aiSeoTitle: rec.seo_title || '',
                              aiSeoKeywords: rec.seo_keywords || '',
                              seoLocked: Boolean(rec.seo_title || rec.seo_keywords),
                              source: rec.source || 'upload',
                            };
                            const nextQueue = [...queueRef.current, loadedItem];
                            queueRef.current = nextQueue;
                            const targetIdx = nextQueue.length - 1;
                            setQueue(nextQueue);
                            activeItemIdRef.current = loadedItem.id;
                            setActiveIndex(targetIdx);
                            setPrimaryColor(loadedItem.primaryColor);
                            setSecondaryColor(loadedItem.secondaryColor);
                            setBgMode(rec.bg_mode || 'white');
                            setPreset(rec.preset || 'stagger-pop');
                            setSpeed(rec.speed || 1.0);
                            setResolution(rec.resolution || '1080p');
                            if (rec.seo_title) setSeoTitle(rec.seo_title);
                            if (rec.seo_keywords) setSeoKeywords(rec.seo_keywords);
                            setShowVideoOnStage(false);
                            showToast(`Loaded "${rec.name}" from history!`);
                          }}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-slate-900/60 px-2.5 py-1.5 cursor-pointer hover:border-sky-400/40 transition"
                        >
                          <div className="min-w-0 flex-1 flex items-center gap-2">
                            <span
                              className="h-3 w-3 rounded-full shrink-0 border border-white/20"
                              style={{ backgroundColor: rec.primary_color || '#0F766E' }}
                            />
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold text-white truncate">{rec.name}</p>
                              <p className="text-[9px] text-slate-400 truncate">
                                {rec.preset} &bull; {rec.bg_mode} &bull; {rec.source === 'copilot' ? 'Copilot' : 'Saved'}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            title="Delete saved icon"
                            onClick={async (e) => {
                              e.stopPropagation();
                              const del = await studioApi.deleteIconHistory(rec.id);
                              if (del.success) {
                                setIconHistory((prev) => prev.filter((x) => x.id !== rec.id));
                              }
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 transition shrink-0"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {queue.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleSelectQueueItem(idx)}
                      className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left cursor-pointer transition ${
                        isActive
                          ? 'border-sky-400/60 bg-sky-500/15 shadow-sm'
                          : 'border-white/[0.08] bg-white/[0.02] hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-slate-900 border border-white/10 flex items-center justify-center shrink-0 p-1">
                          <div
                            className="w-full h-full flex items-center justify-center"
                            dangerouslySetInnerHTML={{
                              __html: `<svg viewBox="${item.rigged.viewBox}" class="w-full h-full"><style>.q_${item.id} [data-role="primary"]{fill:${item.primaryColor};}.q_${item.id} [data-role="cutout"]{fill:${item.secondaryColor};}</style><g class="q_${item.id}">${item.rigged.layers
                                .map((l) => l.outerHTML)
                                .join('')}</g></svg>`,
                            }}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{item.name}</div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {item.rigged.layers.length} layers &bull; {item.niche}
                          </div>
                        </div>
                      </div>
                      {queue.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const filtered = queue.filter((_, i) => i !== idx);
                            queueRef.current = filtered;
                            setQueue(filtered);
                            if (activeIndex >= filtered.length) {
                              const nextIdx = Math.max(0, filtered.length - 1);
                              setActiveIndex(nextIdx);
                              activeItemIdRef.current = filtered[nextIdx]?.id || null;
                            }
                          }}
                          className="text-slate-400 hover:text-rose-400 p-1"
                          title="Remove from queue"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. AI Motion Director */}
            <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="icon-lab-ai-vibe"
                  className="text-[11px] font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>AI Motion Director</span>
                </label>
                {activeItem?.aiCustomCss && (
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[9px] font-bold text-emerald-300">
                    Active
                  </span>
                )}
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2">
                {activeItem?.aiCustomCss
                  ? activeItem.aiConcept
                  : activeItem?.aiConcept || 'Analyzing icon geometry to engineer commercial motion...'}
              </p>

              <input
                id="icon-lab-ai-vibe"
                name="stylePrompt"
                type="text"
                value={stylePrompt}
                onChange={(e) => setStylePrompt(e.target.value)}
                placeholder="Optional vibe (e.g. playful bounce, SaaS)..."
                className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
              />

              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-2 space-y-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-semibold text-slate-300 flex items-center gap-1">
                    <Cpu className="h-3 w-3 text-sky-400" />
                    <span>Model</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new Event('renderpy:open-api-keys'))}
                    className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 font-semibold"
                  >
                    <KeyRound className="h-2.5 w-2.5" />
                    <span>Keys ({iconKeysCount})</span>
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Icon AI Model"
                    value={selectedAiModel}
                    onChange={(e) => updateSummary({ preferredModel: e.target.value })}
                    className="flex-1 min-w-0 rounded-lg border border-white/10 bg-slate-900/95 px-2 py-1 text-[11px] font-semibold text-white focus:border-sky-400 focus:outline-none"
                  >
                    {aiModelsList.map((m) => (
                      <option key={m.id} value={m.id} className="bg-slate-900 text-white">
                        {m.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => updateSummary({ strictModel: !strictAiModel })}
                    title="Strict Model Lock"
                    className={`rounded-lg border px-2 py-1 text-[10px] font-bold flex items-center gap-1 shrink-0 ${
                      strictAiModel
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                        : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                    }`}
                  >
                    {strictAiModel ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                    <span>{strictAiModel ? 'Lock' : 'Auto'}</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={isAiGenerating}
                onClick={() => activeItem && runAiDirectorForItem(activeItem, stylePrompt.trim())}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-400/30 bg-indigo-500/15 py-2 text-xs font-bold text-indigo-200 hover:bg-indigo-500/25 transition disabled:opacity-50"
              >
                {isAiGenerating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Synthesizing...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5 text-sky-300" />
                    <span>AI Magic Animate</span>
                  </>
                )}
              </button>
            </div>

            {/* 3. Commercial Palette & Backdrop */}
            <div className="pt-4 border-t border-white/[0.08] space-y-3">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                <Palette className="h-3.5 w-3.5 text-sky-400" />
                <span>Commercial Palette &amp; Backdrop</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="icon-lab-primary-color" className="block text-[10px] font-semibold text-slate-400 mb-1">
                    Primary Fill
                  </label>
                  <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-900/80 p-1.5">
                    <input
                      id="icon-lab-primary-color"
                      name="primaryColor"
                      type="color"
                      value={primaryColor}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase();
                        setPrimaryColor(val);
                        setShowVideoOnStage(false);
                        setQueue((prev) =>
                          prev.map((it, i) => (i === activeIndex ? { ...it, primaryColor: val } : it))
                        );
                      }}
                      className="w-7 h-6 rounded cursor-pointer border-0 bg-transparent"
                    />
                    <span className="text-[11px] font-mono text-slate-200">{primaryColor}</span>
                  </div>
                </div>

                <div>
                  <label htmlFor="icon-lab-secondary-color" className="block text-[10px] font-semibold text-slate-400 mb-1">
                    Cutout / Accent
                  </label>
                  <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-900/80 p-1.5">
                    <input
                      id="icon-lab-secondary-color"
                      name="secondaryColor"
                      type="color"
                      value={secondaryColor}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase();
                        setSecondaryColor(val);
                        setShowVideoOnStage(false);
                        setQueue((prev) =>
                          prev.map((it, i) => (i === activeIndex ? { ...it, secondaryColor: val } : it))
                        );
                      }}
                      className="w-7 h-6 rounded cursor-pointer border-0 bg-transparent"
                    />
                    <span className="text-[11px] font-mono text-slate-200">{secondaryColor}</span>
                  </div>
                </div>
              </div>

              <div>
                <span className="block text-[10px] font-semibold text-slate-400 mb-1.5">Stock Footage Backdrop</span>
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBgMode('white');
                      setShowVideoOnStage(false);
                    }}
                    className={`py-1.5 text-[11px] font-bold rounded-lg bg-white text-slate-900 transition ${
                      bgMode === 'white' ? 'ring-2 ring-sky-400 ring-offset-2 ring-offset-slate-950' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    White
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBgMode('dark');
                      setShowVideoOnStage(false);
                    }}
                    className={`py-1.5 text-[11px] font-bold rounded-lg bg-slate-900 text-slate-100 border border-white/15 transition ${
                      bgMode === 'dark' ? 'ring-2 ring-sky-400 ring-offset-2 ring-offset-slate-950' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    Dark
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBgMode('chroma');
                      setShowVideoOnStage(false);
                    }}
                    className={`py-1.5 text-[11px] font-bold rounded-lg bg-[#00b140] text-white transition ${
                      bgMode === 'chroma' ? 'ring-2 ring-sky-400 ring-offset-2 ring-offset-slate-950' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    Green
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBgMode('alpha');
                      setShowVideoOnStage(false);
                    }}
                    className={`py-1.5 text-[11px] font-bold rounded-lg checkerboard-pattern text-slate-100 border border-white/15 transition ${
                      bgMode === 'alpha' ? 'ring-2 ring-sky-400 ring-offset-2 ring-offset-slate-950' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    Alpha
                  </button>
                </div>
              </div>
            </div>

            {/* 4. Motion Choreography Presets */}
            <div className="pt-4 border-t border-white/[0.08] space-y-2.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                <Sliders className="h-3.5 w-3.5 text-sky-400" />
                <span>Motion Presets</span>
              </div>

              <div className="space-y-1.5">
                {PRESET_CARDS.map((card) => {
                  const isSelected = preset === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => {
                        setPreset(card.id);
                        setShowVideoOnStage(false);
                        if (card.id === 'ai-custom' && activeItem && !activeItem.aiCustomCss) {
                          runAiDirectorForItem(activeItem, stylePrompt.trim());
                        }
                      }}
                      className={`w-full text-left p-2.5 rounded-xl border transition ${
                        isSelected
                          ? 'border-sky-400 bg-sky-500/15 shadow-sm'
                          : 'border-white/[0.08] bg-white/[0.02] hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-bold ${isSelected ? 'text-white' : 'text-slate-200'}`}>
                          {card.name}
                        </span>
                        {card.badge && (
                          <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-sky-400 text-slate-950">
                            {card.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-2">{card.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5. Speed & Export Resolution */}
            <div className="pt-4 border-t border-white/[0.08] space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="icon-lab-speed" className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                    Playback Speed
                  </label>
                  <span className="text-xs font-mono font-bold text-sky-300">{speed.toFixed(1)}x</span>
                </div>
                <input
                  id="icon-lab-speed"
                  name="speed"
                  type="range"
                  min="0.5"
                  max="2.5"
                  step="0.1"
                  value={speed}
                  onChange={(e) => {
                    setSpeed(parseFloat(e.target.value));
                    setShowVideoOnStage(false);
                  }}
                  className="w-full h-1.5 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-sky-400"
                />
              </div>

              <div>
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Export Resolution
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setResolution('1080p')}
                    className={`py-1.5 rounded-lg text-[11px] font-semibold transition ${
                      resolution === '1080p'
                        ? 'bg-sky-500 text-slate-950 font-bold'
                        : 'bg-white/[0.04] text-slate-300 hover:text-white border border-white/[0.08]'
                    }`}
                  >
                    1920×1080 HD
                  </button>
                  <button
                    type="button"
                    onClick={() => setResolution('4k')}
                    className={`py-1.5 rounded-lg text-[11px] font-semibold transition ${
                      resolution === '4k'
                        ? 'bg-sky-500 text-slate-950 font-bold'
                        : 'bg-white/[0.04] text-slate-300 hover:text-white border border-white/[0.08]'
                    }`}
                  >
                    3840×2160 4K
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Bottom Export CTA */}
          <div className="shrink-0 border-t border-white/[0.08] bg-slate-950/95 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>5.0s Loop • 30fps</span>
              <span>
                {resolutionLabel} • {exportExtLabel}
              </span>
            </div>

            {isRecording ? (
              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/15 py-2.5 text-xs font-bold text-sky-300">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>
                    {batchStatus
                      ? `Batch ${batchStatus.current}/${batchStatus.total} • ${recordingProgress}%`
                      : `Rendering ${recordingProgress}%`}
                  </span>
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
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={isAiGenerating || !activeItem}
                  onClick={exportStockVideo}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 via-indigo-400 to-sky-400 py-2.5 px-4 text-xs font-extrabold text-slate-950 shadow-lg shadow-sky-500/25 hover:brightness-110 active:scale-[0.99] transition disabled:opacity-60"
                >
                  <Film className="h-4 w-4" />
                  <span>Export Stock Video</span>
                </button>
                <button
                  type="button"
                  disabled={isAiGenerating || !activeItem}
                  onClick={exportAllBackdropsPack}
                  title="Render active icon across White, Dark, Green Screen & Alpha WebM"
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-500/15 py-2 px-3 text-[11px] font-bold text-indigo-200 hover:bg-indigo-500/25 transition disabled:opacity-60"
                >
                  <Package className="h-3.5 w-3.5" />
                  <span>Export 4-Backdrop Pack</span>
                </button>
                {queue.length > 1 && (
                  <button
                    type="button"
                    disabled={isAiGenerating || !activeItem}
                    onClick={exportAllQueueItems}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/15 py-2 px-3 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25 transition disabled:opacity-60"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>Batch Export All ({queue.length} Icons)</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* ── CENTER STAGE & SEO WORKSPACE ── */}
      <section aria-label="Icon Lab Stage Workspace" className="flex-1 min-w-0 p-4 sm:p-5 lg:p-6 space-y-5 lg:h-full lg:overflow-y-auto">
        {/* Top Control Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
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
              <span className="font-bold text-white">AI SVG Animation Factory</span>
              <span className="text-slate-500">•</span>
              <span className="font-mono text-[11px] text-sky-300">
                {activeItem?.name || 'Ready'} • {resolutionLabel} • {exportExtLabel}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {completedVideoPath && (
              <div className="flex rounded-xl bg-slate-900/90 p-0.5 border border-white/10">
                <button
                  type="button"
                  onClick={() => setShowVideoOnStage(false)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    !showVideoOnStage ? 'bg-sky-500 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Live Vector Stage
                </button>
                <button
                  type="button"
                  onClick={() => setShowVideoOnStage(true)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    showVideoOnStage ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Exported Video
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={refreshPreview}
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 transition"
            >
              <RotateCcw className="h-3.5 w-3.5 text-sky-400" />
              <span>Replay</span>
            </button>

            <button
              type="button"
              onClick={() => copyToClipboard(buildStandaloneSVG(false), 'Animated SVG code copied!')}
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/10 transition"
            >
              <Copy className="h-3.5 w-3.5 text-indigo-400" />
              <span>Copy SVG</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!activeItem) return;
                const svgCode = buildStandaloneSVG(false);
                const blob = new Blob([svgCode], { type: 'image/svg+xml;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                const safeName = activeItem.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                a.href = url;
                a.download = `${safeName}-animated.svg`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                showToast('Downloaded animated .SVG!');
              }}
              className="flex items-center gap-1.5 rounded-xl border border-sky-400/30 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-500/25 transition"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download .SVG</span>
            </button>
          </div>
        </div>

        {/* Center Preview Stage Card */}
        <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4 border border-white/10 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
            <div className="flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                16:9 Stock Stage Preview
              </span>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Backdrop: <span className="text-sky-300 uppercase">{bgMode}</span> • Speed:{' '}
              <span className="text-sky-300">{speed.toFixed(1)}x</span>
            </span>
          </div>

          <div
            className={`relative w-full aspect-video rounded-2xl border border-white/15 flex items-center justify-center overflow-hidden shadow-inner transition-colors ${
              bgMode === 'white'
                ? 'bg-white'
                : bgMode === 'dark'
                ? 'bg-slate-950'
                : bgMode === 'chroma'
                ? 'bg-[#00b140]'
                : 'checkerboard-pattern'
            }`}
          >
            {showVideoOnStage && completedVideoPath ? (
              <video
                key={`${completedVideoPath}_${completedVideoId || ''}`}
                src={studioApi.getRenderedVideoUrl(completedVideoPath, false, undefined, completedVideoId)}
                autoPlay
                loop
                controls
                playsInline
                className="w-full h-full object-contain"
              />
            ) : (
              <div
                ref={previewContainerRef}
                className="w-48 h-48 sm:w-64 sm:h-64 flex items-center justify-center"
              />
            )}

            {isAiGenerating && (
              <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm flex flex-col items-center justify-center text-white p-4 text-center z-10">
                <Loader2 className="w-9 h-9 text-sky-400 animate-spin mb-2.5" />
                <p className="text-sm font-bold">Gemini AI Choreography in Progress...</p>
                <p className="text-xs text-slate-300 mt-0.5">
                  Inspecting paths &amp; engineering seamless commercial keyframes
                </p>
              </div>
            )}

            {isRecording && (
              <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center text-white p-4 text-center z-20">
                <Loader2 className="w-9 h-9 text-sky-400 animate-spin mb-2.5" />
                <p className="text-sm font-bold">Rendering Seamless Stock Loop...</p>
                <p className="text-xs text-slate-300 mt-1">
                  Encoding 5-second master clip ({recordingProgress}%)
                </p>
                <button
                  type="button"
                  onClick={handleCancelRender}
                  className="mt-3 inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/20 px-3 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
              </div>
            )}
          </div>

          {completedVideoPath && (
            <div className="p-3.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-emerald-200 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Stock Video Ready ({exportExtLabel}) — Saved in My Videos</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowVideoOnStage(!showVideoOnStage)}
                  className="px-3 py-1.5 text-xs font-semibold text-sky-200 bg-white/[0.06] border border-white/10 hover:bg-white/10 rounded-xl transition"
                >
                  {showVideoOnStage ? 'Show Live SVG' : 'Play Video'}
                </button>
                <a
                  href={studioApi.getRenderedVideoUrl(completedVideoPath, true, undefined, completedVideoId)}
                  download={`${(activeItem?.name || 'icon').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${resolution}-loop.${
                    bgMode === 'alpha' ? 'webm' : 'mp4'
                  }`}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-slate-950 bg-gradient-to-r from-emerald-400 to-teal-400 rounded-xl shadow-md hover:brightness-110 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download {bgMode === 'alpha' ? 'WebM' : 'MP4'}</span>
                </a>
                {exportedPack && exportedPack.items.length > 0 && (
                  <button
                    type="button"
                    disabled={isDownloadingBundle}
                    onClick={handleDownloadPackZip}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-indigo-500/25 border border-indigo-400/40 hover:bg-indigo-500/40 rounded-xl transition disabled:opacity-60"
                  >
                    {isDownloadingBundle ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Package className="w-3.5 h-3.5 text-indigo-300" />
                    )}
                    <span>Download Stock ZIP + CSV ({exportedPack.items.length})</span>
                  </button>
                )}
                {studioApi.hasPyWebView && (
                  <button
                    type="button"
                    onClick={() => studioApi.open_output_folder(completedVideoPath)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/[0.06] border border-white/10 hover:bg-white/10 rounded-xl"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-sky-400" />
                    <span>Folder</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {renderError && (
            <div className="p-3.5 rounded-2xl border border-rose-500/30 bg-rose-950/30 text-xs text-rose-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{renderError}</span>
            </div>
          )}
        </div>

        {/* Bottom Dock: Shutterstock SEO + Stock Pipeline Tips */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-8 glass-panel rounded-2xl p-5 border border-white/[0.08] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Shutterstock Contributor SEO
              </h3>
              <span className="text-[11px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                Ready to Paste
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="icon-lab-seo-title" className="text-xs font-semibold text-slate-300">
                  Stock Footage Title
                </label>
                <button
                  type="button"
                  onClick={() => copyToClipboard(seoTitle, 'Shutterstock title copied!')}
                  className="text-[11px] font-semibold text-sky-400 hover:text-sky-300"
                >
                  Copy Title
                </button>
              </div>
              <textarea
                id="icon-lab-seo-title"
                name="seoTitle"
                rows={2}
                value={seoTitle}
                onChange={(e) => {
                  const val = e.target.value;
                  setSeoTitle(val);
                  setQueue((prev) =>
                    prev.map((it, i) =>
                      i === activeIndex ? { ...it, seoLocked: true, aiSeoTitle: val } : it
                    )
                  );
                }}
                className="w-full p-2.5 text-xs bg-slate-900/80 border border-white/10 rounded-xl text-slate-100 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="icon-lab-seo-keywords" className="text-xs font-semibold text-slate-300">
                  High-Converting SEO Keywords ({seoKeywordCount})
                </label>
                <button
                  type="button"
                  onClick={() => copyToClipboard(seoKeywords, `${seoKeywordCount} SEO keywords copied!`)}
                  className="text-[11px] font-semibold text-sky-400 hover:text-sky-300"
                >
                  Copy Keywords
                </button>
              </div>
              <textarea
                id="icon-lab-seo-keywords"
                name="seoKeywords"
                rows={4}
                value={seoKeywords}
                onChange={(e) => {
                  const val = e.target.value;
                  setSeoKeywords(val);
                  setQueue((prev) =>
                    prev.map((it, i) =>
                      i === activeIndex ? { ...it, seoLocked: true, aiSeoKeywords: val } : it
                    )
                  );
                }}
                className="w-full p-2.5 text-xs bg-slate-900/80 border border-white/10 rounded-xl text-slate-200 leading-relaxed focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="xl:col-span-4 glass-panel rounded-2xl p-5 border border-white/[0.08] space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-2">
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Microstock Workflow</span>
            </h3>
            <ul className="text-xs space-y-2.5 text-slate-300 leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="text-sky-400 font-bold">1.</span>
                <span>Batch upload SVG icons on the left; AI auto-rigs primary &amp; cutout layers.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-sky-400 font-bold">2.</span>
                <span>
                  Export <strong className="text-white">1080p</strong> or <strong className="text-white">4K</strong> 5s
                  loops on White, Dark, Green Screen, or WebM Alpha.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-sky-400 font-bold">3.</span>
                <span>
                  Submit clips to <strong className="text-white">Shutterstock</strong> /{' '}
                  <strong className="text-white">Adobe Stock</strong> with auto-generated SEO keywords.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Paste SVG Modal (Dark Obsidian Theme) */}
      {showPasteModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 z-50">
          <div className="bg-slate-950/95 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-white/15 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">Paste Raw SVG Code</h3>
              <button
                type="button"
                aria-label="Close paste SVG modal"
                onClick={() => setShowPasteModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="paste-svg-name" className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Icon Name (Optional)
                </label>
                <input
                  id="paste-svg-name"
                  name="pasteName"
                  type="text"
                  value={pasteModalName}
                  onChange={(e) => setPasteModalName(e.target.value)}
                  placeholder="e.g. Veterinary Paw Icon"
                  className="w-full px-3 py-2 text-xs bg-slate-900 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="paste-svg-niche" className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Category / Niche
                </label>
                <input
                  id="paste-svg-niche"
                  name="pasteNiche"
                  type="text"
                  value={pasteModalNiche}
                  onChange={(e) => setPasteModalNiche(e.target.value)}
                  placeholder="e.g. Healthcare & Pets"
                  className="w-full px-3 py-2 text-xs bg-slate-900 border border-white/10 rounded-xl text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="paste-svg-markup" className="block text-[11px] font-semibold text-slate-300 mb-1">
                SVG Markup (&lt;svg&gt;...&lt;/svg&gt;)
              </label>
              <textarea
                id="paste-svg-markup"
                name="pasteSvg"
                rows={7}
                value={pasteModalSvg}
                onChange={(e) => setPasteModalSvg(e.target.value)}
                placeholder='<svg viewBox="0 0 512 512">...</svg>'
                className="w-full p-3 text-xs font-mono bg-slate-900 border border-white/10 rounded-xl text-slate-100 placeholder-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10 rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const raw = pasteModalSvg.trim();
                  if (!raw) return;
                  const name = pasteModalName.trim() || `Uploaded Icon ${queue.length + 1}`;
                  const niche = pasteModalNiche.trim() || 'Business & Tech';
                  setPasteModalSvg('');
                  setPasteModalName('');
                  setPasteModalNiche('');
                  setShowPasteModal(false);
                  addSvgToQueue(name, niche, raw, true, true, { saveHistory: true, source: 'paste' });
                }}
                className="px-4 py-2 text-xs font-bold text-slate-950 bg-gradient-to-r from-sky-400 to-indigo-400 hover:brightness-110 rounded-xl transition"
              >
                Import &amp; AI Animate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 border border-white/15 bg-slate-900/95 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-2xl backdrop-blur-xl z-50">
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default IconAnimatorStudio;
