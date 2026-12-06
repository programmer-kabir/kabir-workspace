import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileCode2,
  Film,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  ChoreoGestureSpec,
  ChoreographyPlan,
  StageBundle,
  StageDrawSlot,
} from '../services/api';
import {
  HitRegionEntry,
  clamp01,
  computeGroupWorldMatrices,
  easeIo,
  easeOutCubic,
  findHitLayerAtPoint,
  lifecycle,
  posMod,
} from '../utils/choreoEngine';

interface SvgLiveStageProps {
  plan: ChoreographyPlan;
  stageBundle: StageBundle;
  duration: number;
  width: number;
  height: number;
  selectedKey: string;
  hoveredLayerKey: string | null;
  seekRequest: { timeSec: number; seq: number } | null;
  isExportingFinal: boolean;
  exportProgressPercent?: number | null;
  hasExportedVideo: boolean;
  isExportingAe?: boolean;
  onSelectLayer: (layerKey: string) => void;
  onHoverLayer: (layerKey: string | null) => void;
  onExportFinalMp4: () => void;
  onSwitchToVideo: () => void;
  onExportAeProject?: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins.toString().padStart(2, '0')}:${rem.toFixed(2).padStart(5, '0')}`;
}

export default function SvgLiveStage({
  plan,
  stageBundle,
  duration,
  width,
  height,
  selectedKey,
  hoveredLayerKey,
  seekRequest,
  isExportingFinal,
  exportProgressPercent,
  hasExportedVideo,
  isExportingAe = false,
  onSelectLayer,
  onHoverLayer,
  onExportFinalMp4,
  onSwitchToVideo,
  onExportAeProject,
}: SvgLiveStageProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [outerSize, setOuterSize] = useState<{ w: number; h: number }>({ w: 800, h: 450 });
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isLooping, setIsLooping] = useState<boolean>(true);
  const [displayTime, setDisplayTime] = useState<number>(0);

  // Refs synced to latest props/playback state so slider drags never restart rAF
  const planRef = useRef(plan);
  const bundleRef = useRef(stageBundle);
  const durationRef = useRef(Math.max(1, duration || plan.duration || 5));
  const selectedRef = useRef(selectedKey);
  const hoveredRef = useRef(hoveredLayerKey);
  const isPlayingRef = useRef(isPlaying);
  const isLoopingRef = useRef(isLooping);
  const currentTimeRef = useRef<number>(0);
  const spritesRef = useRef<Record<string, HTMLImageElement>>({});
  const hitOrderRef = useRef<HitRegionEntry[]>([]);

  planRef.current = plan;
  bundleRef.current = stageBundle;
  durationRef.current = Math.max(1, duration || plan.duration || 5);
  selectedRef.current = selectedKey;
  hoveredRef.current = hoveredLayerKey;
  isPlayingRef.current = isPlaying;
  isLoopingRef.current = isLooping;

  // Compute exact fitted CSS stage dimensions matching user's Aspect Ratio cleanly inside bounded viewport
  const stageSize = useMemo(() => {
    const targetRatio = Math.max(0.25, width / Math.max(1, height));
    const maxW = Math.max(280, outerSize.w - 16);
    const maxH = Math.max(240, outerSize.h - 16);
    let lw = maxW;
    let lh = lw / targetRatio;
    if (lh > maxH) {
      lh = maxH;
      lw = lh * targetRatio;
    }
    return { logicalW: Math.max(120, Math.floor(lw)), logicalH: Math.max(120, Math.floor(lh)) };
  }, [outerSize.w, outerSize.h, width, height]);

  const stageSizeRef = useRef(stageSize);
  stageSizeRef.current = stageSize;

  // Track responsive wrapper size
  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 40 && rect.height > 40) {
        setOuterSize({ w: rect.width, h: rect.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const drawFrame = useCallback((timeSec: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { logicalW, logicalH } = stageSizeRef.current;
    const dpr = window.devicePixelRatio || 1;
    const effScale = Math.min(dpr, 1280 / Math.max(logicalW, logicalH));
    const targetPxW = Math.max(2, Math.round(logicalW * effScale));
    const targetPxH = Math.max(2, Math.round(logicalH * effScale));
    if (canvas.width !== targetPxW || canvas.height !== targetPxH) {
      canvas.width = targetPxW;
      canvas.height = targetPxH;
    }

    const curPlan = planRef.current;
    const curBundle = bundleRef.current;
    const dur = durationRef.current;
    const exitFade = curPlan.exit_fade !== false;
    const u = timeSec <= 0 ? 0 : timeSec >= dur ? 0.9999 : timeSec / dur;

    const loadedSprites = spritesRef.current;
    const isImgReady = (sid?: string | null): HTMLImageElement | null => {
      if (!sid) return null;
      const im = loadedSprites[sid];
      return im && im.complete && im.naturalWidth > 0 ? im : null;
    };

    // 1. Clear & paint background gradient cleanly in logical space
    ctx.setTransform(effScale, 0, 0, effScale, 0, 0);
    ctx.globalAlpha = 1.0;
    ctx.shadowColor = 'transparent';
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.shadowBlur = 0;

    const bgGrad = ctx.createLinearGradient(0, 0, logicalW, logicalH);
    bgGrad.addColorStop(0, curPlan.background?.top_hex || '#96b8ff');
    bgGrad.addColorStop(1, curPlan.background?.bottom_hex || '#8aadfc');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, logicalW, logicalH);

    // 2. Compute hierarchy world matrices & hit regions
    const { camera, worldByGroup, alphaByGroup, stateByGroup, hitOrder } = computeGroupWorldMatrices(
      curPlan,
      curBundle,
      u,
      logicalW,
      logicalH
    );
    hitOrderRef.current = hitOrder;

    const fitVb = curBundle.fit_viewBox || [0, 0, 800, 450];
    const fw = Math.max(1, fitVb[2] ?? 800);
    const fh = Math.max(1, fitVb[3] ?? 450);
    const shadowDyBase = Math.max(2.2, fh * 0.014);

    const byName = new Map(curPlan.groups.map((g) => [g.name, g]));

    const drawSpriteInViewBox = (
      targetCtx: CanvasRenderingContext2D,
      sid: string,
      txExtra = 0,
      tyExtra = 0
    ) => {
      const spMeta = curBundle.sprites[sid];
      const img = isImgReady(sid);
      if (!spMeta || !img) return;
      targetCtx.drawImage(img, spMeta.sx + txExtra, spMeta.sy + tyExtra, spMeta.sw, spMeta.sh);
    };

    // 3. Draw layers in exact painter's order
    for (const gname of curBundle.group_order) {
      const g = byName.get(gname);
      const gMeta = curBundle.groups[gname];
      const wMat = worldByGroup[gname];
      const al = alphaByGroup[gname] ?? 0;
      const st = stateByGroup[gname];
      if (!g || !gMeta || !wMat || !st || g.visible === false || al <= 0.005) continue;

      const drawMat = new DOMMatrix([effScale, 0, 0, effScale, 0, 0]).multiplySelf(wMat);
      ctx.setTransform(drawMat);

      // Soft radial Halo Ripple behind hero/emblem/badge
      if (g.halo_ripple && u >= 0.14 && u <= 0.90) {
        const hBox = gMeta.halo_bbox || gMeta.bbox;
        const baseR = Math.max(8, Math.max(hBox[2] - hBox[0], hBox[3] - hBox[1]) * 0.44);
        const cyc = posMod(u * 2.0, 1.0);
        const rr = baseR * (0.94 + 0.68 * easeOutCubic(cyc));
        const fade = clamp01((u - 0.14) * 8.0) * clamp01((0.90 - u) * 8.0);
        const ra = (1.0 - cyc) * 0.18 * al * fade;
        if (ra > 0.005) {
          const [hr, hg, hb] = gMeta.halo_rgb || [0.23, 0.51, 0.96];
          ctx.save();
          ctx.globalAlpha = 1.0;
          ctx.strokeStyle = `rgba(${Math.round(hr * 255)}, ${Math.round(hg * 255)}, ${Math.round(hb * 255)}, ${ra.toFixed(3)})`;
          ctx.lineWidth = Math.max(1.5, baseR * 0.045 * (1.0 - cyc * 0.65));
          ctx.beginPath();
          ctx.arc(gMeta.pivot[0], gMeta.pivot[1], rr, 0, 2.0 * Math.PI);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (g.role === 'particles') {
        for (const slot of gMeta.draw_slots) {
          const pIdx = slot.p_idx ?? 0;
          const dx = fw * 0.012 * Math.sin(u * 2.0 * Math.PI + pIdx * 1.15);
          const dy = -fh * 0.018 * Math.cos(u * 2.0 * Math.PI + pIdx * 1.15);
          const da = clamp01(al * (0.7 + 0.3 * Math.sin(u * 4.0 * Math.PI + pIdx)));
          if (da <= 0.01) continue;
          ctx.globalAlpha = da;
          drawSpriteInViewBox(ctx, slot.sprite_id, dx, dy);
        }
        continue;
      }

      const gestures = g.gestures || {};
      const wave = st.wave;

      for (const slot of gMeta.draw_slots) {
        const gspec: ChoreoGestureSpec | undefined =
          slot.kind === 'elem' && slot.elem_i !== undefined ? gestures[String(slot.elem_i)] : undefined;

        let eAl = al;
        let eSc = 1.0;
        let eTx = 0.0;
        let eTy = 0.0;
        let eRot = 0.0;
        let strokeFrac = 1.0;
        let customHandled = false;

        // Clear any stray shadows before each slot
        ctx.shadowColor = 'transparent';
        ctx.shadowOffsetY = 0;
        ctx.shadowBlur = 0;

        const applySlotShadowIfCaster = () => {
          if (slot.is_shadow_caster && (g.shadow || wave > 0.08)) {
            const shA = Math.min(0.24, (g.shadow ? 0.14 : 0) + (wave > 0.05 ? 0.09 * wave : 0));
            const sDy = shadowDyBase + fh * 0.006 * wave;
            ctx.shadowColor = `rgba(36, 64, 143, ${shA.toFixed(3)})`;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = sDy * camera.fitScale * camera.camSc * effScale;
            ctx.shadowBlur = 4 * effScale;
          }
        };

        if (gspec && slot.bbox && slot.bbox.length >= 4) {
          const kind = (gspec.kind || '').toLowerCase();
          const amp = Number(gspec.amp ?? 0.06);
          const freq = Number(gspec.freq ?? 2.0);
          const gph = Number(gspec.phase ?? 0.0);
          const [bx1, by1, bx2, by2] = slot.bbox;
          const bw = Math.max(1.0, bx2 - bx1);
          const bh = Math.max(1.0, by2 - by1);

          if (kind === 'clip_fill') {
            customHandled = true;
            const startU = Number(gspec.start_u ?? 0.14);
            const endU = Math.max(startU + 0.05, Number(gspec.end_u ?? 0.84));
            const holdUntil = Math.max(endU, Number(gspec.hold_until ?? endU));
            const minF = Number(gspec.min_frac ?? 0.15);
            const maxF = Number(gspec.max_frac ?? 0.96);
            let frac = minF;
            if (u < startU) frac = minF;
            else if (u < endU) frac = minF + (maxF - minF) * easeIo((u - startU) / (endU - startU));
            else if (u <= holdUntil) frac = maxF;
            else {
              const resetP = clamp01((u - holdUntil) / Math.max(0.04, 1.0 - holdUntil));
              frac = Math.max(minF, maxF - (maxF - minF) * resetP);
            }
            const dir = gspec.direction || 'right';
            ctx.save();
            ctx.globalAlpha = al;
            ctx.beginPath();
            if (dir === 'up') {
              const curH = bh * frac;
              ctx.rect(bx1 - 2, by2 - curH - 1, bw + 4, curH + 2);
            } else {
              const curW = bw * frac;
              ctx.rect(bx1 - 1, by1 - 2, curW + 2, bh + 4);
            }
            ctx.clip();
            drawSpriteInViewBox(ctx, slot.sprite_id);
            if (dir === 'right') {
              const cyc = posMod(u * 2.0, 1.0);
              const shX = bx1 - 24 + (bw * frac + 48) * cyc;
              const sheen = ctx.createLinearGradient(shX - 16, by1, shX + 16, by1);
              sheen.addColorStop(0, 'rgba(255,255,255,0)');
              sheen.addColorStop(0.5, `rgba(255,255,255,${(0.34).toFixed(3)})`);
              sheen.addColorStop(1, 'rgba(255,255,255,0)');
              ctx.fillStyle = sheen;
              ctx.fillRect(bx1, by1, bw * frac, bh);
            }
            ctx.restore();
          } else if (kind === 'wave_reveal') {
            customHandled = true;
            const startU = Number(gspec.start_u ?? 0.14);
            const endU = Math.max(startU + 0.08, Number(gspec.end_u ?? 0.54));
            const holdUntil = Math.max(endU, Number(gspec.hold_until ?? 0.88));
            const minF = Number(gspec.min_frac ?? 0.05);
            let frac = minF;
            if (u < startU) frac = minF;
            else if (u < endU) frac = minF + (1.0 - minF) * easeIo((u - startU) / (endU - startU));
            else if (u <= holdUntil) frac = 1.0;
            else {
              const resetP = clamp01((u - holdUntil) / Math.max(0.04, 1.0 - holdUntil));
              frac = Math.max(minF, 1.0 - (1.0 - minF) * resetP);
            }
            const breathSy = 1.0 + (u >= endU ? 0.035 * Math.sin(u * 4.0 * Math.PI) : 0.0);
            ctx.save();
            ctx.globalAlpha = al;
            ctx.translate(bx1, by2);
            ctx.scale(1.0, breathSy);
            ctx.translate(-bx1, -by2);
            ctx.beginPath();
            ctx.rect(bx1 - 2, by1 - 6, bw * frac + 4, bh + 12);
            ctx.clip();
            drawSpriteInViewBox(ctx, slot.sprite_id);
            ctx.restore();
          } else if (kind === 'shimmer_bar') {
            customHandled = true;
            ctx.save();
            ctx.globalAlpha = al;
            applySlotShadowIfCaster();
            drawSpriteInViewBox(ctx, slot.sprite_id);
            ctx.shadowColor = 'transparent';
            ctx.shadowOffsetY = 0;
            ctx.shadowBlur = 0;
            ctx.beginPath();
            ctx.rect(bx1, by1, bw, bh);
            ctx.clip();
            if (bw >= bh * 3.2 && bh >= 16.0) {
              const [mr, mg, mb] = slot.rgb || [0.5, 0.7, 0.9];
              const lum = 0.2126 * mr + 0.7152 * mg + 0.0722 * mb;
              const pillCol = lum > 0.72 ? 'rgba(56, 128, 245, 0.32)' : 'rgba(255, 255, 255, 0.48)';
              const cyc = 0.25 + 0.75 * (0.5 - 0.5 * Math.cos(u * Math.max(1.0, freq) * 2.0 * Math.PI + gph));
              const padX = Math.max(8.0, bh * 0.42);
              const pillW = Math.max(6.0, (bw - 2 * padX) * cyc * 0.72);
              const pillH = Math.max(3.5, bh * 0.22);
              const pillY = by1 + (bh - pillH) * 0.5;
              ctx.fillStyle = pillCol;
              ctx.beginPath();
              if (typeof ctx.roundRect === 'function') {
                ctx.roundRect(bx1 + padX, pillY, pillW, pillH, pillH * 0.5);
              } else {
                ctx.rect(bx1 + padX, pillY, pillW, pillH);
              }
              ctx.fill();
            } else {
              const cyc = posMod(u * freq + gph * 0.13, 1.0);
              const shX = bx1 - 18 + (bw + 36) * cyc;
              const pat = ctx.createLinearGradient(shX - 14, by1, shX + 14, by1);
              pat.addColorStop(0, 'rgba(255,255,255,0)');
              pat.addColorStop(0.5, 'rgba(255,255,255,0.36)');
              pat.addColorStop(1, 'rgba(255,255,255,0)');
              ctx.fillStyle = pat;
              ctx.fillRect(bx1, by1, bw, bh);
            }
            ctx.restore();
          } else if (kind === 'clipped_rise' && slot.clip_sprite_id && slot.clip_bbox) {
            customHandled = true;
            drawClippedConveyor(
              ctx,
              slot,
              curBundle.sprites,
              isImgReady,
              scratchCanvasRef,
              al,
              u,
              freq
            );
          } else {
            if (kind === 'burst_ring' && slot.burst_sprite_id) {
              const bStartU = Number(gspec.start_u ?? 0.30);
              const bDurU = Math.max(0.05, Number(gspec.dur_u ?? 0.28));
              if (u >= bStartU && u <= bStartU + bDurU) {
                const bp = (u - bStartU) / bDurU;
                const bSc = 1.0 + 0.32 * easeOutCubic(bp);
                const bAl = (1.0 - bp) * 0.42 * al;
                const bImg = isImgReady(slot.burst_sprite_id);
                const bMeta = curBundle.sprites[slot.burst_sprite_id];
                if (bImg && bMeta && bAl > 0.005) {
                  const [cx, cy] = slot.center || [bx1 + bw * 0.5, by1 + bh * 0.5];
                  ctx.save();
                  ctx.globalAlpha = bAl;
                  ctx.translate(cx, cy);
                  ctx.scale(bSc, bSc);
                  ctx.translate(-cx, -cy);
                  ctx.drawImage(bImg, bMeta.sx, bMeta.sy, bMeta.sw, bMeta.sh);
                  ctx.restore();
                }
              }
            } else if (kind === 'stroke_draw') {
              const su = Number(gspec.start_u ?? 0.24);
              const du = Math.max(0.05, Number(gspec.dur_u ?? 0.18));
              strokeFrac = easeIo(clamp01((u - su) / du));
              if (u >= su + du) {
                eSc = 1.0 + 0.04 * Math.sin(u * 4.0 * Math.PI);
              }
            } else if (kind === 'wiggle') {
              eRot = amp * Math.sin(u * 2.0 * freq * Math.PI + gph) * (0.5 + 0.5 * wave);
            } else if (kind === 'pulse') {
              eSc = 1.0 + amp * (0.5 + 0.5 * wave) * Math.sin(u * 2.0 * freq * Math.PI + gph);
            } else if (kind === 'rise_loop' || kind === 'clipped_rise') {
              const cyc = posMod(u * freq, 1.0);
              eTy = -Math.max(0.02, Math.abs(amp)) * fh * Math.sin(cyc * Math.PI);
            } else if (kind === 'peek_y') {
              eTy = -Math.max(0.015, Math.abs(amp)) * fh * Math.sin(u * 2.0 * freq * Math.PI + gph);
            } else if (kind === 'twinkle') {
              eAl *= Math.max(0.35, 1.0 - Math.abs(amp) + Math.abs(amp) * Math.sin(u * 2.0 * freq * Math.PI + gph));
            } else if (kind === 'spin') {
              eRot = u * 2.0 * Math.PI * (amp >= 0 ? 1.0 : -1.0);
            } else if (kind === 'pop_dot') {
              const dlc = lifecycle(u, Number(gspec.delay ?? 0.03), 0.09, 0.05, exitFade);
              eSc = dlc.sc;
              eAl *= dlc.al;
            }
          }
        }

        if (customHandled || eAl <= 0.005 || strokeFrac <= 0.005) continue;

        ctx.save();
        ctx.globalAlpha = eAl;
        applySlotShadowIfCaster();

        if (slot.bbox && slot.bbox.length >= 4 && strokeFrac < 0.998) {
          const [bx1, by1, bx2, by2] = slot.bbox;
          const bwPad = 4.0;
          const curW = Math.max(1.0, (bx2 - bx1 + bwPad * 2.0) * strokeFrac);
          ctx.beginPath();
          ctx.rect(bx1 - bwPad, by1 - bwPad, curW, by2 - by1 + bwPad * 2.0);
          ctx.clip();
        }

        const hasSubXform =
          Math.abs(eTx) > 0.001 ||
          Math.abs(eTy) > 0.001 ||
          Math.abs(eRot) > 0.0005 ||
          (Math.abs(eSc - 1.0) > 0.0005 && eSc > 0.001);
        if (hasSubXform && slot.center) {
          const [cx, cy] = slot.center;
          ctx.translate(cx + eTx, cy + eTy);
          if (Math.abs(eRot) > 0.0005) ctx.rotate(eRot);
          if (Math.abs(eSc - 1.0) > 0.0005) {
            const sVal = Math.max(0.005, eSc);
            ctx.scale(sVal, sVal);
          }
          ctx.translate(-cx, -cy);
        }

        drawSpriteInViewBox(ctx, slot.sprite_id);
        ctx.restore();
      }
    }

    // Clear shadow cleanly after loop
    ctx.shadowColor = 'transparent';
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.shadowBlur = 0;

    // 4. Flow link glowing particle dots
    if (curPlan.flow_links && curPlan.flow_links.length > 0 && u >= 0.18 && (!exitFade || u <= 0.88)) {
      const linkFade = clamp01((u - 0.18) * 8.0) * (exitFade ? clamp01((0.88 - u) * 8.0) : 1.0);
      const camDrawMat = new DOMMatrix([effScale, 0, 0, effScale, 0, 0]).multiplySelf(camera.matrix);
      ctx.setTransform(camDrawMat);
      const dotR = Math.max(2.2, fh * 0.011);

      for (const fl of curPlan.flow_links) {
        const ga = curBundle.groups[fl.from];
        const gb = curBundle.groups[fl.to];
        if (!ga || !gb) continue;
        const p0 = ga.pivot;
        const p2 = gb.pivot;
        const midX = (p0[0] + p2[0]) * 0.5;
        const midY = Math.min(p0[1], p2[1]) - fh * 0.14;
        const colHex = fl.color_hex || '#3385f2';
        const spd = Number(fl.speed ?? 2.0);
        for (let pk = 0; pk < 3; pk++) {
          const tp = posMod(u * spd + pk * 0.33, 1.0);
          const omt = 1.0 - tp;
          const pxK = omt * omt * p0[0] + 2 * omt * tp * midX + tp * tp * p2[0];
          const pyK = omt * omt * p0[1] + 2 * omt * tp * midY + tp * tp * p2[1];
          const fa = Math.sin(tp * Math.PI) * linkFade;
          if (fa > 0.02) {
            ctx.fillStyle = colHex;
            ctx.globalAlpha = 0.22 * fa;
            ctx.beginPath();
            ctx.arc(pxK, pyK, dotR * 1.9, 0, 2 * Math.PI);
            ctx.fill();

            ctx.globalAlpha = 0.85 * fa;
            ctx.beginPath();
            ctx.arc(pxK, pyK, dotR, 0, 2 * Math.PI);
            ctx.fill();
          }
        }
      }
    }

    // 5. After Effects screen-space Hover & Selection overlays
    ctx.setTransform(effScale, 0, 0, effScale, 0, 0);
    ctx.globalAlpha = 1.0;

    const drawAeOverlay = (groupName: string | null, isSelected: boolean) => {
      if (!groupName || groupName === '__scene__' || groupName === '__flow__') return;
      const g = byName.get(groupName);
      const gMeta = curBundle.groups[groupName];
      const wMat = worldByGroup[groupName];
      if (!g || !gMeta || !wMat || g.visible === false) return;

      const [x1, y1, x2, y2] = gMeta.bbox;
      const corners = [
        wMat.transformPoint(new DOMPoint(x1, y1)),
        wMat.transformPoint(new DOMPoint(x2, y1)),
        wMat.transformPoint(new DOMPoint(x2, y2)),
        wMat.transformPoint(new DOMPoint(x1, y2)),
      ];

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      ctx.lineTo(corners[1].x, corners[1].y);
      ctx.lineTo(corners[2].x, corners[2].y);
      ctx.lineTo(corners[3].x, corners[3].y);
      ctx.closePath();

      if (isSelected) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.setLineDash([]);
        ctx.stroke();

        // Corner handles
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1.2;
        for (const c of corners) {
          ctx.fillRect(c.x - 3.5, c.y - 3.5, 7, 7);
          ctx.strokeRect(c.x - 3.5, c.y - 3.5, 7, 7);
        }
      } else {
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Floating pill tag clamped inside logical viewport
      const label = g.label || g.name;
      ctx.font = 'bold 11px ui-sans-serif, system-ui, sans-serif';
      const textW = Math.ceil(ctx.measureText(label).width);
      const pillW = textW + 14;
      const pillH = 20;
      const minX = Math.min(...corners.map((c) => c.x));
      const minY = Math.min(...corners.map((c) => c.y));
      const lx = Math.max(4, Math.min(logicalW - pillW - 4, minX));
      const ly = Math.max(4, Math.min(logicalH - pillH - 4, minY - pillH - 4));

      ctx.fillStyle = isSelected ? 'rgba(2, 132, 199, 0.95)' : 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = isSelected ? 'rgba(186, 230, 253, 0.8)' : 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(lx, ly, pillW, pillH, 6);
      } else {
        ctx.rect(lx, ly, pillW, pillH);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.fillText(label, lx + 7, ly + 14);
      ctx.restore();
    };

    const curSel = selectedRef.current;
    const curHov = hoveredRef.current;
    if (curHov && curHov !== curSel) {
      drawAeOverlay(curHov, false);
    }
    drawAeOverlay(curSel, true);
  }, []);

  // Preload all sprites cleanly whenever stageBundle changes
  useEffect(() => {
    let cancelled = false;
    const nextImgs: Record<string, HTMLImageElement> = {};
    for (const [sid, asset] of Object.entries(stageBundle.sprites || {})) {
      const img = new Image();
      img.onload = () => {
        if (!cancelled && !isPlayingRef.current) {
          drawFrame(currentTimeRef.current);
        }
      };
      img.src = `data:image/png;base64,${asset.png_b64}`;
      nextImgs[sid] = img;
    }
    spritesRef.current = nextImgs;
    if (!isPlayingRef.current) {
      drawFrame(currentTimeRef.current);
    }
    return () => {
      cancelled = true;
    };
  }, [stageBundle, drawFrame]);

  // Redraw immediately when paused and plan, hover, selection, or viewport size changes
  useEffect(() => {
    if (!isPlaying) {
      drawFrame(currentTimeRef.current);
    }
  }, [isPlaying, plan, selectedKey, hoveredLayerKey, stageSize, duration, drawFrame]);

  // Handle explicit external time seeks from Inspector Timeline
  useEffect(() => {
    if (!seekRequest) return;
    const dur = durationRef.current;
    const clamped = Math.max(0, Math.min(dur, seekRequest.timeSec));
    currentTimeRef.current = clamped;
    setDisplayTime(clamped);
    drawFrame(clamped);
    if (!isPlayingRef.current) {
      setIsPlaying(true);
    }
  }, [seekRequest, drawFrame]);

  // Steady 60 FPS playback loop
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      const dur = durationRef.current;
      let next = currentTimeRef.current + dt;
      if (next >= dur) {
        if (isLoopingRef.current) {
          next = posMod(next, dur);
        } else {
          next = dur;
          currentTimeRef.current = next;
          setDisplayTime(next);
          drawFrame(next);
          setIsPlaying(false);
          return;
        }
      }
      currentTimeRef.current = next;
      setDisplayTime(next);
      drawFrame(next);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, drawFrame]);

  const mapPointerToCanvas = (e: React.MouseEvent<HTMLCanvasElement>): { x: number; y: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
    return {
      x: ((e.clientX - rect.left) / rect.width) * stageSize.logicalW,
      y: ((e.clientY - rect.top) / rect.height) * stageSize.logicalH,
    };
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x, y } = mapPointerToCanvas(e);
    const hit = findHitLayerAtPoint(hitOrderRef.current, x, y);
    if (hit !== hoveredRef.current) {
      onHoverLayer(hit);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x, y } = mapPointerToCanvas(e);
    const hit = findHitLayerAtPoint(hitOrderRef.current, x, y);
    onSelectLayer(hit ?? '__scene__');
  };

  const hoveredLabel = hoveredLayerKey
    ? plan.groups.find((g) => g.name === hoveredLayerKey)?.label || hoveredLayerKey
    : null;

  return (
    <div className="space-y-3">
      {/* Live Stage Viewport */}
      <div
        ref={outerRef}
        className="relative w-full h-[320px] sm:h-[440px] rounded-2xl border border-white/10 bg-black/95 flex items-center justify-center overflow-hidden shadow-2xl select-none"
      >
        <canvas
          ref={canvasRef}
          style={{ width: `${stageSize.logicalW}px`, height: `${stageSize.logicalH}px` }}
          onMouseMove={handleCanvasMouseMove}
          onMouseLeave={() => onHoverLayer(null)}
          onClick={handleCanvasClick}
          className={`rounded-lg shadow-lg ${hoveredLayerKey ? 'cursor-pointer' : 'cursor-default'}`}
        />

        {/* Top-left subtle hint */}
        <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2">
          <span className="rounded-lg bg-slate-950/80 backdrop-blur px-2.5 py-1 text-[10px] font-semibold text-sky-300 border border-sky-500/30 flex items-center gap-1.5">
            <Sparkles className="h-3 w-3" />
            Live Stage (60 FPS) — Click any card or icon to edit
          </span>
          {hoveredLabel && (
            <span className="rounded-lg bg-sky-500/90 px-2 py-1 text-[10px] font-bold text-slate-950 shadow">
              {hoveredLabel}
            </span>
          )}
        </div>

        {/* Exporting progress pill if background MP4 render running */}
        {isExportingFinal && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
            <div className="rounded-xl bg-slate-950/90 backdrop-blur px-4 py-2 text-xs font-semibold text-emerald-300 border border-emerald-500/35 shadow-xl flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>
                Exporting Final {width}×{height} Video...{' '}
                {typeof exportProgressPercent === 'number' ? `${exportProgressPercent}%` : ''}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Transport & Scrubber Bar + Export CTA */}
      <div className="rounded-2xl border border-white/10 bg-slate-900/75 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500 text-slate-950 hover:brightness-110 transition shadow shadow-sky-500/20"
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              currentTimeRef.current = 0;
              setDisplayTime(0);
              drawFrame(0);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-slate-300 hover:bg-white/10 transition"
            title="Restart (0.0s)"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setIsLooping((l) => !l)}
            className={`rounded-xl px-2.5 py-1 text-[11px] font-semibold border transition ${
              isLooping
                ? 'border-sky-500/40 bg-sky-500/15 text-sky-200'
                : 'border-white/10 bg-white/[0.04] text-slate-400'
            }`}
          >
            Loop: {isLooping ? 'ON' : 'OFF'}
          </button>

          <span className="font-mono text-xs text-slate-300 ml-1">
            {formatClock(displayTime)} / {formatClock(duration || plan.duration || 5)}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={Math.max(1, duration || plan.duration || 5)}
          step={0.01}
          value={Math.min(displayTime, Math.max(1, duration || plan.duration || 5))}
          onChange={(e) => {
            const t = parseFloat(e.target.value);
            setIsPlaying(false);
            currentTimeRef.current = t;
            setDisplayTime(t);
            drawFrame(t);
          }}
          aria-label="Timeline Scrubber"
          className="flex-1 min-w-[160px] accent-sky-400 cursor-pointer"
        />

        <div className="flex flex-wrap items-center gap-2">
          {hasExportedVideo && (
            <button
              type="button"
              onClick={onSwitchToVideo}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 transition"
            >
              <Film className="h-3.5 w-3.5" />
              <span>View Exported Video</span>
            </button>
          )}

          {onExportAeProject && (
            <button
              type="button"
              onClick={onExportAeProject}
              disabled={isExportingAe}
              title="Download native Adobe After Effects ExtendScript (.jsx) with editable vector Shape Layers & Easy-Ease keyframes"
              className="flex items-center gap-1.5 rounded-xl border border-indigo-400/40 bg-indigo-500/15 px-3 py-2 text-xs font-bold text-indigo-200 hover:bg-indigo-500/25 disabled:opacity-50 transition"
            >
              {isExportingAe ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileCode2 className="h-3.5 w-3.5 text-indigo-300" />
              )}
              <span>Export AE (.jsx)</span>
            </button>
          )}

          <button
            type="button"
            onClick={onExportFinalMp4}
            disabled={isExportingFinal}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {isExportingFinal ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Rendering Final Video...</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Render &amp; Export Final Video</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Offscreen destination-in masked upload/download arrow matching `_draw_clipped_conveyor`. */
function drawClippedConveyor(
  mainCtx: CanvasRenderingContext2D,
  slot: StageDrawSlot,
  sprites: Record<string, { sx: number; sy: number; sw: number; sh: number }>,
  getImg: (sid?: string | null) => HTMLImageElement | null,
  scratchRef: React.MutableRefObject<HTMLCanvasElement | null>,
  al: number,
  u: number,
  freq: number
): void {
  const arrowMeta = sprites[slot.sprite_id];
  const arrowImg = getImg(slot.sprite_id);
  const clipMeta = slot.clip_sprite_id ? sprites[slot.clip_sprite_id] : undefined;
  const clipImg = getImg(slot.clip_sprite_id);
  if (!arrowMeta || !arrowImg || !clipMeta || !clipImg || !slot.bbox || !slot.clip_bbox) return;

  if (!scratchRef.current) {
    scratchRef.current = document.createElement('canvas');
  }
  const scCanvas = scratchRef.current;
  const targetW = Math.max(2, Math.min(512, Math.ceil(clipMeta.sw * 2)));
  const targetH = Math.max(2, Math.min(512, Math.ceil(clipMeta.sh * 2)));
  if (scCanvas.width !== targetW || scCanvas.height !== targetH) {
    scCanvas.width = targetW;
    scCanvas.height = targetH;
  }
  const sctx = scCanvas.getContext('2d');
  if (!sctx) return;

  const [, by1, , by2] = slot.bbox;
  const [, cy1, , cy2] = slot.clip_bbox;
  const eh = Math.max(2.0, by2 - by1);
  const ch = Math.max(4.0, cy2 - cy1);
  const cyc = posMod(u * freq, 1.0);
  const topMargin = Math.max(0.0, by1 - cy1);
  const botMargin = Math.max(0.0, cy2 - by2);

  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.globalCompositeOperation = 'source-over';
  sctx.globalAlpha = 1.0;
  sctx.clearRect(0, 0, targetW, targetH);

  sctx.setTransform(targetW / clipMeta.sw, 0, 0, targetH / clipMeta.sh, 0, 0);
  sctx.translate(-clipMeta.sx, -clipMeta.sy);

  if (ch >= eh * 1.55 && Math.min(topMargin, botMargin) >= eh * 0.22) {
    const span = Math.max(ch * 0.88, eh * 1.45);
    for (const off of [-1.0, 0.0, 1.0]) {
      const prog = cyc + off;
      const dy = (0.5 - prog) * span;
      const edgeA = clamp01(1.0 - Math.max(0.0, (Math.abs(dy) - ch * 0.36) / Math.max(4.0, ch * 0.16)));
      if (edgeA > 0.05) {
        sctx.globalAlpha = edgeA;
        sctx.drawImage(arrowImg, arrowMeta.sx, arrowMeta.sy + dy, arrowMeta.sw, arrowMeta.sh);
      }
    }
  } else {
    const upSpan = Math.min(Math.max(2.5, topMargin * 0.65), Math.max(3.5, eh * 0.22));
    const dy = -upSpan * (0.5 - 0.5 * Math.cos(cyc * 2.0 * Math.PI));
    sctx.globalAlpha = 1.0;
    sctx.drawImage(arrowImg, arrowMeta.sx, arrowMeta.sy + dy, arrowMeta.sw, arrowMeta.sh);
  }

  // Mask cleanly with solid opaque silhouette of clip shape
  sctx.globalCompositeOperation = 'destination-in';
  sctx.globalAlpha = 1.0;
  sctx.drawImage(clipImg, clipMeta.sx, clipMeta.sy, clipMeta.sw, clipMeta.sh);
  sctx.globalCompositeOperation = 'source-over';

  mainCtx.save();
  mainCtx.globalAlpha = al;
  mainCtx.drawImage(scCanvas, clipMeta.sx, clipMeta.sy, clipMeta.sw, clipMeta.sh);
  mainCtx.restore();
}
