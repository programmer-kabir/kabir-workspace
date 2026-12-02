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
} from 'lucide-react';
import { studioApi } from '../services/api';
import { SystemInfo } from '../types/pywebview';

interface IconAnimatorStudioProps {
  systemInfo?: SystemInfo | null;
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

export const IconAnimatorStudio: React.FC<IconAnimatorStudioProps> = () => {
  // Batch Queue
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [autoAi, setAutoAi] = useState<boolean>(true);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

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
  const [showPasteModal, setShowPasteModal] = useState<boolean>(false);
  const [pasteModalName, setPasteModalName] = useState<string>('');
  const [pasteModalNiche, setPasteModalNiche] = useState<string>('');
  const [pasteModalSvg, setPasteModalSvg] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Render Result State
  const [completedVideoPath, setCompletedVideoPath] = useState<string | null>(null);
  const [showVideoOnStage, setShowVideoOnStage] = useState<boolean>(false);
  const [renderError, setRenderError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const pollIntervalRef = useRef<any>(null);
  const toastTimerRef = useRef<any>(null);
  const queueRef = useRef<QueueItem[]>([]);
  const activeItemIdRef = useRef<string | null>(null);
  const initializedRef = useRef<boolean>(false);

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

  // Toast Notification Helper
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  // Copy to Clipboard Helper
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

      // Measure accurate tight bounding box using an off-screen rendered clone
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

      // Extract <style> CSS fill classes if present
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

      // Extract all drawable vector elements in DOM order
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

        // Exact path length for stroke-draw animations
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

  // Run AI Director directly against a QueueItem object (eliminates stale closure bugs)
  const runAiDirectorForItem = async (targetItem: QueueItem, customUserDirection = '') => {
    if (!targetItem) return;

    setIsAiGenerating(true);
    setRenderError(null);
    setShowVideoOnStage(false);

    try {
      const res = await studioApi.ai_direct_icon({
        svg_content: targetItem.rawSvg,
        name_hint: targetItem.name,
        user_direction: customUserDirection,
      });

      if (res.success) {
        const nextName = res.detectedTitle || targetItem.name;
        const nextNiche = res.detectedNiche || targetItem.niche;
        const nextConcept = res.motionConcept || res.motion_description || 'Custom AI motion choreography';
        const nextCss = sanitizeAiCss(res.customCss || '');
        const nextTitle = res.shutterstockTitle || res.shutterstock_title || `${nextName} Icon Animation, 4K Seamless Loop`;
        const kwList = res.shutterstockKeywords || res.keywords || [];
        const nextKeywords = kwList.slice(0, 48).join(', ');
        const rawPrimary = res.primaryColorHex || res.suggested_primary_color || '';
        const rawSecondary = res.secondaryColorHex || res.suggested_cutout_color || '';
        const nextPrimary = /^#[0-9A-Fa-f]{6}$/.test(rawPrimary) ? rawPrimary.toUpperCase() : targetItem.primaryColor;
        const nextSecondary = /^#[0-9A-Fa-f]{6}$/.test(rawSecondary) ? rawSecondary.toUpperCase() : targetItem.secondaryColor;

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

        showToast(`AI animated "${nextName}"!`);
      } else {
        throw new Error(res.error || 'AI Director unavailable');
      }
    } catch {
      showToast('Applied built-in stagger animation.');
      setPreset('stagger-pop');
    } finally {
      setIsAiGenerating(false);
    }
  };

  // Add SVG item to queue
  const addSvgToQueue = async (
    name: string,
    niche: string,
    rawSvgText: string,
    selectAfter = true,
    triggerAi = true
  ) => {
    const rigged = parseAndRigSVG(rawSvgText);
    if (!rigged) {
      showToast('Could not detect valid vector paths in SVG.');
      return;
    }

    const currentLen = queueRef.current.length;
    const newItem: QueueItem = {
      id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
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

    if (triggerAi && autoAi) {
      await runAiDirectorForItem(newItem, stylePrompt.trim());
    }
  };

  // Initialize with User's Pet Care SVG and automatically run AI Director (like HTML DOMContentLoaded)
  useEffect(() => {
    if (!initializedRef.current) {
      initializedRef.current = true;
      addSvgToQueue('Pet Care Medical Cross', 'Veterinary & Animal Clinic', DEFAULT_PET_CARE_SVG, true, true);
    }
  }, []);

  const activeItem = queue[activeIndex] || queue[0];

  // Sync palette & preset when switching active item in queue
  const handleSelectQueueItem = (idx: number) => {
    const item = queueRef.current[idx] || queue[idx];
    setActiveIndex(idx);
    if (item) activeItemIdRef.current = item.id;
    setShowVideoOnStage(false);

    if (!item) return;

    if (item.primaryColor) setPrimaryColor(item.primaryColor);
    if (item.secondaryColor) setSecondaryColor(item.secondaryColor);
    if (item.aiCustomCss) {
      setPreset('ai-custom');
    }
  };

  // Sync Shutterstock SEO Title & 48 Keywords
  useEffect(() => {
    if (!activeItem) return;

    if (preset === 'ai-custom' && activeItem.aiSeoTitle && activeItem.aiSeoKeywords) {
      setSeoTitle(activeItem.aiSeoTitle);
      setSeoKeywords(activeItem.aiSeoKeywords);
      return;
    }

    const presetDescriptions: Record<string, string> = {
      'ai-custom': 'AI Animated Motion Graphic Loop',
      'stagger-pop': 'Sequential Pop-In Motion Graphic Loop',
      'heartbeat': 'Rhythmic Heartbeat Pulse Loader Loop',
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
  }, [activeIndex, activeItem?.name, activeItem?.niche, activeItem?.aiSeoTitle, activeItem?.aiSeoKeywords, preset, bgMode]);

  // Generate Dynamic CSS Animation Keyframes matching HTML exactly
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

  // Build complete self-contained SVG string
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

  // Re-render live stage preview
  const refreshPreview = () => {
    setShowVideoOnStage(false);
    if (previewContainerRef.current) {
      previewContainerRef.current.innerHTML = '';
      // Force reflow before injecting so CSS animations restart cleanly on Replay
      void previewContainerRef.current.offsetWidth;
      previewContainerRef.current.innerHTML = buildStandaloneSVG(true);
    }
  };

  useEffect(() => {
    if (!showVideoOnStage) {
      refreshPreview();
    }
  }, [activeIndex, activeItem, preset, primaryColor, secondaryColor, speed, showVideoOnStage]);

  // Export Stock Video via RenderPy Multi-Core PyCairo Engine (MP4 for solid bg, WebM with Alpha for transparent)
  const exportStockVideo = async () => {
    if (!activeItem?.rawSvg || isRecording) return;
    setIsRecording(true);
    setRecordingProgress(0);
    setRenderError(null);

    try {
      const backendBackdrop = bgMode === 'chroma' ? 'chroma_green' : bgMode;
      const backendPreset = preset.replace('-', '_');
      const w = resolution === '4k' ? 3840 : 1920;
      const h = resolution === '4k' ? 2160 : 1080;
      const exportFormat = bgMode === 'alpha' ? 'webm' : 'mp4';

      // 1. Compile PyCairo animation script
      const pkg = await studioApi.generate_icon_factory_script({
        svg_content: activeItem.rawSvg,
        preset: backendPreset,
        backdrop: backendBackdrop,
        primary_color: primaryColor,
        secondary_color: secondaryColor,
        duration: 5.0,
        width: w,
        height: h,
        fps: 30,
        name_hint: activeItem.name,
        speed,
      });

      if (!pkg.success || !pkg.script_path) {
        throw new Error(pkg.error || 'Failed to generate PyCairo stock script.');
      }

      // 2. Start Turbo multi-core render
      const renderRes = await studioApi.start_render({
        script_path: pkg.script_path,
        duration: 5.0,
        width: w,
        height: h,
        fps: 30,
        format: exportFormat,
        transparent: bgMode === 'alpha',
        preset: 'fast',
        force: true,
      });

      if (!renderRes.success) {
        throw new Error(renderRes.error || 'Render initialization failed.');
      }

      // 3. Poll progress
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = setInterval(async () => {
        try {
          const status = await studioApi.get_render_status();
          if (status.progress) {
            setRecordingProgress(Math.round(status.progress.percent ?? 0));
          }
          if (!status.running) {
            clearInterval(pollIntervalRef.current);
            setIsRecording(false);
            if (status.error) {
              setRenderError(status.error);
            } else {
              const outPath = status.result?.output_path || renderRes.output_path;
              setCompletedVideoPath(outPath);
              setShowVideoOnStage(true);
              showToast(`Exported ${resolution.toUpperCase()} Stock Video!`);
            }
          }
        } catch (e: any) {
          console.error(e);
        }
      }, 350);
    } catch (err: any) {
      setIsRecording(false);
      setRenderError(err?.message || 'Stock video export failed.');
    }
  };

  // File Upload Handlers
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

  return (
    <div className="bg-slate-50 text-slate-900 rounded-2xl shadow-xl overflow-hidden border border-slate-200 select-text">
      <style>{`
        .checkerboard-pattern {
          background-color: #f8fafc;
          background-image:
            linear-gradient(45deg, #e2e8f0 25%, transparent 25%),
            linear-gradient(-45deg, #e2e8f0 25%, transparent 25%),
            linear-gradient(45deg, transparent 75%, #e2e8f0 75%),
            linear-gradient(-45deg, transparent 75%, #e2e8f0 75%);
          background-size: 20px 20px;
          background-position: 0 0, 0 10px, 10px -10px, -10px 0;
        }
      `}</style>

      {/* Top Navigation Header (Exact match to HTML) */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-teal-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <Play className="w-5 h-5 fill-current" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                AI SVG Animation Factory
              </h1>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-100 text-indigo-800">
                Gemini AI Auto-Choreography
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Drop or paste any SVG &bull; AI writes custom motion keyframes, colors &amp; Shutterstock SEO
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isAiGenerating}
            onClick={() => activeItem && runAiDirectorForItem(activeItem, stylePrompt.trim())}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 via-purple-600 to-teal-600 rounded-xl hover:opacity-95 active:scale-[0.99] transition shadow-sm disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isAiGenerating ? 'AI Animating...' : 'AI Magic Animate'}</span>
          </button>

          <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-teal-700 bg-teal-50 border border-teal-200 rounded-xl hover:bg-teal-100 cursor-pointer transition">
            <Upload className="w-4 h-4" />
            <span>Upload SVGs</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".svg,image/svg+xml"
              multiple
              className="hidden"
              onChange={(e) => {
                handleFileList(e.target.files);
                e.target.value = '';
              }}
            />
          </label>

          <button
            type="button"
            onClick={() => setShowPasteModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition"
          >
            <Code className="w-4 h-4 text-slate-500" />
            <span>Paste SVG</span>
          </button>

          <button
            type="button"
            disabled={isRecording}
            onClick={exportStockVideo}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-slate-900 rounded-xl hover:bg-slate-800 active:scale-[0.99] transition shadow-sm disabled:opacity-50"
          >
            <svg className="w-4 h-4 text-rose-400" fill="currentColor" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="6" />
            </svg>
            <span>{isRecording ? 'Rendering Video...' : 'Export Stock Video'}</span>
          </button>
        </div>
      </header>

      {/* Main Workspace (Exact 3-5-4 Grid) */}
      <main className="max-w-7xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Sidebar: Batch Queue & AI Director (3 cols) */}
        <section className="lg:col-span-3 flex flex-col gap-5">
          {/* Dropzone & Queue */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Batch Icon Queue</h2>
              <label className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAi}
                  onChange={(e) => setAutoAi(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-500"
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
              className={`border-2 border-dashed rounded-xl p-3 text-center transition cursor-pointer mb-3 ${
                isDragOver
                  ? 'border-teal-500 bg-teal-50/40'
                  : 'border-slate-200 hover:border-teal-500 bg-slate-50/50'
              }`}
            >
              <p className="text-xs font-medium text-slate-600">
                Drag &amp; drop <span className="text-teal-600 font-semibold">.svg</span> files here
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">Auto-rigs layers &amp; triggers AI motion</p>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {queue.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <div
                    key={item.id}
                    onClick={() => handleSelectQueueItem(idx)}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-left cursor-pointer transition ${
                      isActive ? 'border-teal-600 bg-teal-50/70' : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 p-1">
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
                        <div className="text-xs font-semibold text-slate-900 truncate">{item.name}</div>
                        <div className="text-[11px] text-slate-500 truncate">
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
                        className="text-slate-400 hover:text-rose-600 p-1"
                        title="Remove"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* AI Motion Director Prompt */}
          <div className="bg-white rounded-2xl border border-indigo-200 p-4 shadow-sm bg-gradient-to-b from-indigo-50/40 to-white">
            <div className="flex items-center gap-1.5 mb-2">
              <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
              <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-900">AI Motion Director</h2>
            </div>
            <p className="text-xs text-slate-600 mb-3 leading-relaxed">
              {activeItem?.aiCustomCss
                ? `AI Choreography: ${activeItem.aiConcept}`
                : activeItem?.aiConcept || 'Analyzing icon geometry to engineer commercial motion...'}
            </p>
            <div className="space-y-2">
              <input
                type="text"
                value={stylePrompt}
                onChange={(e) => setStylePrompt(e.target.value)}
                placeholder="Optional vibe (e.g. playful paw step, sleek SaaS)..."
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                disabled={isAiGenerating}
                onClick={() => activeItem && runAiDirectorForItem(activeItem, stylePrompt.trim())}
                className="w-full py-2 px-3 text-xs font-semibold text-indigo-700 bg-indigo-100 hover:bg-indigo-200 rounded-xl transition disabled:opacity-50"
              >
                {isAiGenerating ? 'Synthesizing...' : 'Re-Generate AI Motion'}
              </button>
            </div>
          </div>

          {/* Quick Colors & Canvas Backdrop */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Commercial Palette</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Primary Fill</label>
                <div className="flex items-center gap-2 border border-slate-200 rounded-xl p-1.5 bg-slate-50">
                  <input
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
                    className="w-7 h-7 rounded-lg cursor-pointer border-0 bg-transparent"
                  />
                  <span className="text-xs font-mono text-slate-700">{primaryColor}</span>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Cutout / Accent</label>
                <div className="flex items-center gap-2 border border-slate-200 rounded-xl p-1.5 bg-slate-50">
                  <input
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
                    className="w-7 h-7 rounded-lg cursor-pointer border-0 bg-transparent"
                  />
                  <span className="text-xs font-mono text-slate-700">{secondaryColor}</span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1.5">Stock Footage Backdrop</label>
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setBgMode('white');
                    setShowVideoOnStage(false);
                  }}
                  className={`py-1.5 text-xs font-medium rounded-lg ${
                    bgMode === 'white'
                      ? 'border-2 border-teal-600 bg-white text-slate-800'
                      : 'border border-slate-200 bg-white text-slate-800'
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
                  className={`py-1.5 text-xs font-medium rounded-lg ${
                    bgMode === 'dark'
                      ? 'border-2 border-teal-600 bg-slate-900 text-white'
                      : 'border border-slate-200 bg-slate-900 text-white'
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
                  className={`py-1.5 text-xs font-medium rounded-lg ${
                    bgMode === 'chroma'
                      ? 'border-2 border-teal-600 bg-[#00b140] text-white'
                      : 'border border-slate-200 bg-[#00b140] text-white'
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
                  className={`py-1.5 text-xs font-medium rounded-lg checkerboard-pattern text-slate-800 ${
                    bgMode === 'alpha' ? 'border-2 border-teal-600' : 'border border-slate-200'
                  }`}
                >
                  Alpha
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Center Stage: Live 16:9 Stock Preview & Presets (5 cols) */}
        <section className="lg:col-span-5 flex flex-col gap-5">
          {/* 16:9 Stage Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  16:9 Stock Stage Preview
                </span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as '1080p' | '4k')}
                  className="text-xs font-medium bg-slate-100 border border-slate-200 rounded-lg px-2 py-1 text-slate-700 focus:outline-none"
                >
                  <option value="1080p">1920&times;1080 (Full HD)</option>
                  <option value="4k">3840&times;2160 (4K UHD)</option>
                </select>
                <button
                  type="button"
                  onClick={refreshPreview}
                  className="text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg transition"
                >
                  Replay
                </button>
              </div>
            </div>

            {/* Aspect-Video Canvas Container */}
            <div
              className={`relative w-full aspect-video rounded-xl border border-slate-200 flex items-center justify-center overflow-hidden transition-colors ${
                bgMode === 'white'
                  ? 'bg-white'
                  : bgMode === 'dark'
                  ? 'bg-slate-900'
                  : bgMode === 'chroma'
                  ? 'bg-[#00b140]'
                  : 'checkerboard-pattern'
              }`}
            >
              {showVideoOnStage && completedVideoPath ? (
                <video
                  key={completedVideoPath}
                  src={studioApi.getRenderedVideoUrl(completedVideoPath, false)}
                  autoPlay
                  loop
                  controls
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : (
                <div
                  ref={previewContainerRef}
                  className="w-44 h-44 sm:w-52 sm:h-52 flex items-center justify-center"
                />
              )}

              {/* AI Generating Overlay */}
              {isAiGenerating && (
                <div className="absolute inset-0 bg-slate-900/75 backdrop-blur-sm flex flex-col items-center justify-center text-white p-4 text-center z-10">
                  <div className="w-9 h-9 border-4 border-indigo-400 border-t-transparent rounded-full animate-spin mb-2.5"></div>
                  <p className="text-sm font-semibold">Gemini AI Choreography in Progress...</p>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Inspecting paths &amp; engineering seamless keyframes
                  </p>
                </div>
              )}

              {/* Video Recording / Rendering Overlay */}
              {isRecording && (
                <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center text-white p-4 text-center z-20">
                  <div className="w-9 h-9 border-4 border-rose-500 border-t-transparent rounded-full animate-spin mb-2.5"></div>
                  <p className="text-sm font-semibold">Rendering Seamless Stock Loop...</p>
                  <p className="text-xs text-slate-300 mt-1">
                    Encoding 5-second master clip ({recordingProgress}%)
                  </p>
                </div>
              )}
            </div>

            {/* Speed & Export Bar */}
            <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                <span className="text-xs font-medium text-slate-500">Speed</span>
                <input
                  type="range"
                  min="0.5"
                  max="2.5"
                  step="0.1"
                  value={speed}
                  onChange={(e) => {
                    setSpeed(parseFloat(e.target.value));
                    setShowVideoOnStage(false);
                  }}
                  className="flex-1 accent-teal-600 cursor-pointer"
                />
                <span className="text-xs font-mono font-semibold text-slate-700 w-9 text-right">
                  {speed.toFixed(1)}x
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyToClipboard(buildStandaloneSVG(false), 'Animated SVG code copied!')}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                >
                  Copy SVG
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
                  className="px-3 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition"
                >
                  Download .SVG
                </button>
              </div>
            </div>

            {/* Rendered Video Download & Playback Bar */}
            {completedVideoPath && (
              <div className="mt-3 p-3 rounded-xl border border-emerald-500/30 bg-emerald-50 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-emerald-800 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Stock Video Ready ({bgMode === 'alpha' ? 'WebM Alpha' : 'MP4'})</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowVideoOnStage(!showVideoOnStage)}
                    className="px-2.5 py-1 text-xs font-medium text-teal-700 bg-white border border-teal-200 hover:bg-teal-50 rounded-lg"
                  >
                    {showVideoOnStage ? 'Live SVG' : 'Play Video'}
                  </button>
                  <a
                    href={studioApi.getRenderedVideoUrl(completedVideoPath, true)}
                    download={`${(activeItem?.name || 'icon').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${resolution}-loop.${bgMode === 'alpha' ? 'webm' : 'mp4'}`}
                    className="inline-flex items-center gap-1 px-3 py-1 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download {bgMode === 'alpha' ? 'WebM' : 'MP4'}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => studioApi.open_output_folder(completedVideoPath)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
                    <span>Folder</span>
                  </button>
                </div>
              </div>
            )}

            {/* Render Error Banner */}
            {renderError && (
              <div className="mt-3 p-3 rounded-xl border border-rose-500/30 bg-rose-50 text-xs text-rose-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <span>{renderError}</span>
              </div>
            )}
          </div>

          {/* Motion Presets Grid */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Motion Choreography Presets
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setPreset('ai-custom');
                  setShowVideoOnStage(false);
                  if (activeItem && !activeItem.aiCustomCss) {
                    runAiDirectorForItem(activeItem, stylePrompt.trim());
                  }
                }}
                className={`text-left p-3 rounded-xl transition ${
                  preset === 'ai-custom'
                    ? 'border-2 border-indigo-600 bg-indigo-50/50'
                    : 'border border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-900">AI Bespoke Motion</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-600 text-white">AI</span>
                </div>
                <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">
                  {activeItem?.aiCustomCss
                    ? activeItem.aiConcept
                    : 'Tailored per-layer motion engineered by Gemini AI for this specific icon.'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPreset('stagger-pop');
                  setShowVideoOnStage(false);
                }}
                className={`text-left p-3 rounded-xl transition ${
                  preset === 'stagger-pop'
                    ? 'border-2 border-teal-600 bg-teal-50/50'
                    : 'border border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-bold text-slate-800">Sequential Layer Pop</div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Primary shape lands first, inner elements pop in sequentially.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPreset('heartbeat');
                  setShowVideoOnStage(false);
                }}
                className={`text-left p-3 rounded-xl transition ${
                  preset === 'heartbeat'
                    ? 'border-2 border-teal-600 bg-teal-50/50'
                    : 'border border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-bold text-slate-800">Heartbeat &amp; Glow Pulse</div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Double-beat rhythmic pulse ideal for health, medical &amp; UI loaders.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPreset('float-tilt');
                  setShowVideoOnStage(false);
                }}
                className={`text-left p-3 rounded-xl transition ${
                  preset === 'float-tilt'
                    ? 'border-2 border-teal-600 bg-teal-50/50'
                    : 'border border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-bold text-slate-800">Playful Float &amp; Tilt</div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Gentle levitation with subtle character rock and inner bounce.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPreset('stroke-draw');
                  setShowVideoOnStage(false);
                }}
                className={`text-left p-3 rounded-xl transition sm:col-span-2 ${
                  preset === 'stroke-draw'
                    ? 'border-2 border-teal-600 bg-teal-50/50'
                    : 'border border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-bold text-slate-800">Vector Stroke Reveal</div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Self-drawing outline reveal that fills into solid vector shapes.
                </p>
              </button>
            </div>
          </div>
        </section>

        {/* Right Column: Shutterstock SEO & Export Guide (4 cols) */}
        <section className="lg:col-span-4 flex flex-col gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Shutterstock Contributor SEO
              </h2>
              <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                Ready to Paste
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">Stock Footage Title</label>
                <button
                  type="button"
                  onClick={() => copyToClipboard(seoTitle, 'Shutterstock title copied!')}
                  className="text-[11px] font-semibold text-teal-600 hover:text-teal-700"
                >
                  Copy Title
                </button>
              </div>
              <textarea
                rows={2}
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">48 High-Converting Keywords</label>
                <button
                  type="button"
                  onClick={() => copyToClipboard(seoKeywords, '48 SEO keywords copied!')}
                  className="text-[11px] font-semibold text-teal-600 hover:text-teal-700"
                >
                  Copy Keywords
                </button>
              </div>
              <textarea
                rows={6}
                value={seoKeywords}
                onChange={(e) => setSeoKeywords(e.target.value)}
                className="w-full p-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 leading-relaxed focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          {/* Microstock Workflow Checklist */}
          <div className="bg-slate-900 text-slate-200 rounded-2xl p-4 shadow-sm space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-teal-400">
              Microstock Cashcow Pipeline
            </h3>
            <ul className="text-xs space-y-2 text-slate-300">
              <li className="flex items-start gap-2">
                <span className="text-teal-400 font-bold">1.</span>
                <span>
                  Batch upload 20&ndash;50 SVG icons at once; AI auto-rigs layers and generates unique motion for each.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-teal-400 font-bold">2.</span>
                <span>
                  Export <strong>1920&times;1080</strong> or <strong>4K</strong> seamless 5-second clips on White, Dark,
                  and Green Screen.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-teal-400 font-bold">3.</span>
                <span>
                  Upload video clips to <strong>Shutterstock Footage</strong> &amp; <strong>Adobe Stock</strong>, and{' '}
                  <code>.svg</code> files to <strong>IconScout</strong> &amp; <strong>Envato</strong>.
                </span>
              </li>
            </ul>
          </div>
        </section>
      </main>

      {/* Paste SVG Modal */}
      {showPasteModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Paste Raw SVG Code</h3>
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Icon Name (Optional)</label>
                <input
                  type="text"
                  value={pasteModalName}
                  onChange={(e) => setPasteModalName(e.target.value)}
                  placeholder="e.g. Veterinary Paw Icon"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Category / Niche</label>
                <input
                  type="text"
                  value={pasteModalNiche}
                  onChange={(e) => setPasteModalNiche(e.target.value)}
                  placeholder="e.g. Healthcare & Pets"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                SVG Markup (`&lt;svg&gt;...&lt;/svg&gt;`)
              </label>
              <textarea
                rows={7}
                value={pasteModalSvg}
                onChange={(e) => setPasteModalSvg(e.target.value)}
                placeholder='<svg viewBox="0 0 512 512">...</svg>'
                className="w-full p-3 text-xs font-mono bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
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
                  addSvgToQueue(name, niche, raw, true, true);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl"
              >
                Import &amp; AI Animate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg transition-opacity duration-200 z-50">
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default IconAnimatorStudio;
