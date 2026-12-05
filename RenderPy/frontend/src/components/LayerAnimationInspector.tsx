import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Film,
  Layers,
  Loader2,
  Maximize2,
  Play,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  ChoreoGestureSpec,
  ChoreoLayerGroup,
  ChoreographyPlan,
  StageBundle,
} from '../services/api';
import { applyCardWaveOrder } from '../utils/choreoEngine';

interface LayerAnimationInspectorProps {
  plan: ChoreographyPlan;
  originalPlan: ChoreographyPlan;
  stageBundle?: StageBundle | null;
  duration: number;
  selectedKey: string;
  selectionSource?: 'list' | 'canvas';
  hoveredLayerKey?: string | null;
  isReRendering: boolean;
  hasExportedVideo?: boolean;
  exportProgressPercent?: number | null;
  lastUsedModel?: string | null;
  onPlanChange: (nextPlan: ChoreographyPlan) => void;
  onSelectKey: (key: string, source: 'list' | 'canvas') => void;
  onHoverLayer?: (key: string | null) => void;
  onSeekTime: (seconds: number) => void;
  onApplyReRender: (planToRender: ChoreographyPlan) => void | Promise<void>;
}

const ROLE_LABELS: Record<string, string> = {
  container: 'Window',
  header: 'Header',
  control_row: 'Control',
  card: 'Card',
  floating_badge: 'Badge',
  emblem: 'Emblem',
  hero: 'Hero',
  progress_row: 'Chart',
  backdrop: 'Backdrop',
  chassis: 'Chassis',
  particles: 'Particles',
  shadow_base: 'Shadow',
  detail: 'Detail',
};

const ENTER_DIRECTION_OPTIONS = [
  { id: 'none', label: 'Instant (No Pop / Slide)' },
  { id: 'zoom', label: 'Zoom Pop' },
  { id: 'left', label: 'Slide from Left' },
  { id: 'right', label: 'Slide from Right' },
  { id: 'top', label: 'Slide from Top' },
  { id: 'bottom', label: 'Slide from Bottom' },
];

const WAVE_ORDER_OPTIONS = [
  { id: 'off', label: 'Off (Static Cards)' },
  { id: 'left_to_right', label: 'Left to Right' },
  { id: 'right_to_left', label: 'Right to Left (Reverse)' },
  { id: 'center_out', label: 'Center Outward' },
  { id: 'simultaneous', label: 'All Together' },
];

const SPIN_OPTIONS = [
  { val: 0, label: 'Off (0°)' },
  { val: 1, label: '1x Spin (Clockwise)' },
  { val: 2, label: '2x Fast Spin' },
  { val: -1, label: '1x Reverse (Counter-CW)' },
];

const GESTURE_MODE_OPTIONS = [
  { id: 'wiggle', label: 'Soft Wiggle' },
  { id: 'pulse', label: 'Zoom Pulse' },
  { id: 'twinkle', label: 'Twinkle / Sparkle' },
  { id: 'rise_loop', label: 'Float Up Loop' },
  { id: 'none', label: 'Off (Static)' },
];

const FLOW_TARGET_ROLES = new Set(['floating_badge', 'emblem', 'control_row', 'card']);

function clonePlan(plan: ChoreographyPlan): ChoreographyPlan {
  return JSON.parse(JSON.stringify(plan)) as ChoreographyPlan;
}

function summarizeLayerMotions(group: ChoreoLayerGroup): string[] {
  if (group.visible === false) {
    return ['Hidden'];
  }
  const tags: string[] = [];
  if (group.enter_from === 'none') {
    tags.push('Instant');
  } else if (group.enter_from && group.enter_from !== 'zoom') {
    tags.push(`Slide ${group.enter_from}`);
  } else if (group.enter_dur >= 0.18) {
    tags.push('Smooth Enter');
  }
  if (Math.abs(group.spin_cycles) >= 0.5) {
    tags.push(`Spin ${group.spin_cycles > 0 ? '' : 'Rev '}${Math.abs(group.spin_cycles)}x`);
  }
  if (group.role === 'card') {
    tags.push(Math.abs(group.hover_lift) > 0.0001 ? 'Wave' : 'Wave OFF');
  }
  if (Math.abs(group.levitate_y) >= 0.003 || Math.abs(group.bob_y) >= 0.003) {
    tags.push('Float');
  }
  if (Math.abs(group.sway_x) >= 0.003) {
    tags.push('Sway');
  }
  if (Math.abs(group.tilt_rot) >= 0.005) {
    tags.push('Tilt');
  }
  const activeGestures = Object.values(group.gestures || {}).filter((g) => g.kind && g.kind !== 'none');
  if (activeGestures.length > 0) {
    const firstKind = activeGestures[0].kind;
    const freq = activeGestures[0].freq ?? 1.5;
    tags.push(`${firstKind} ${freq.toFixed(1)}Hz`);
  }
  if (tags.length === 0) {
    tags.push('Static');
  }
  return tags.slice(0, 3);
}

export default function LayerAnimationInspector({
  plan,
  originalPlan,
  stageBundle,
  duration,
  selectedKey,
  selectionSource = 'list',
  hoveredLayerKey,
  isReRendering,
  hasExportedVideo = false,
  exportProgressPercent,
  lastUsedModel,
  onPlanChange,
  onSelectKey,
  onHoverLayer,
  onSeekTime,
  onApplyReRender,
}: LayerAnimationInspectorProps) {
  const [newFlowFrom, setNewFlowFrom] = useState<string>('');
  const [newFlowTo, setNewFlowTo] = useState<string>('');
  const [newFlowColor, setNewFlowColor] = useState<string>('#38bdf8');
  const rowRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Initialize Flow dropdown defaults ONLY when a new scene loads (never on slider drags)
  useEffect(() => {
    const groups = originalPlan.groups || [];
    const dsts = groups.filter((g) => FLOW_TARGET_ROLES.has(g.role));
    setNewFlowFrom(groups[0]?.name || '');
    setNewFlowTo((dsts.find((d) => d.name !== groups[0]?.name) || dsts[0])?.name || '');
  }, [originalPlan, stageBundle]);

  // Smooth-scroll layer row into view ONLY when clicked on canvas
  useEffect(() => {
    if (selectionSource === 'canvas' && selectedKey && rowRefs.current[selectedKey]) {
      rowRefs.current[selectedKey]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedKey, selectionSource]);

  const effectiveDuration = Math.max(1, duration || plan.duration || 5);
  const hasChanges = useMemo(
    () => JSON.stringify(plan) !== JSON.stringify(originalPlan),
    [plan, originalPlan]
  );

  const groupNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const g of plan.groups) {
      map[g.name] = g.label;
    }
    return map;
  }, [plan.groups]);

  const selectedGroup = useMemo(
    () => plan.groups.find((g) => g.name === selectedKey) || null,
    [plan.groups, selectedKey]
  );

  const origGroupMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const g of originalPlan.groups) {
      map[g.name] = JSON.stringify(g);
    }
    return map;
  }, [originalPlan.groups]);

  const updateGroup = (groupName: string, updater: (grp: ChoreoLayerGroup) => ChoreoLayerGroup) => {
    onPlanChange({
      ...plan,
      groups: plan.groups.map((g) => (g.name === groupName ? updater({ ...g }) : g)),
    });
  };

  const updateGroupGestures = (groupName: string, updater: (gs: ChoreoGestureSpec) => ChoreoGestureSpec) => {
    updateGroup(groupName, (grp) => {
      const nextGestures: Record<string, ChoreoGestureSpec> = {};
      for (const [k, gs] of Object.entries(grp.gestures || {})) {
        nextGestures[k] = updater({ ...gs });
      }
      return { ...grp, gestures: nextGestures };
    });
  };

  const makeLayerStatic = (groupName: string) => {
    updateGroup(groupName, (grp) => {
      const nextGestures: Record<string, ChoreoGestureSpec> = {};
      for (const [k, gs] of Object.entries(grp.gestures || {})) {
        nextGestures[k] = { ...gs, kind: 'none' };
      }
      return {
        ...grp,
        enter_from: 'none',
        enter_delay: 0,
        hover_lift: 0,
        bob_y: 0,
        levitate_y: 0,
        sway_x: 0,
        tilt_rot: 0,
        breath: 0,
        spin_cycles: 0,
        halo_ripple: false,
        gestures: nextGestures,
      };
    });
  };

  const applyCardMotionToAllCards = (sourceCard: ChoreoLayerGroup) => {
    const srcGest = Object.values(sourceCard.gestures || {})[0];
    const updatedGroups = plan.groups.map((g) => {
      if (g.role !== 'card' || g.name === sourceCard.name) return g;
      const nextGestures: Record<string, ChoreoGestureSpec> = {};
      for (const [k, gs] of Object.entries(g.gestures || {})) {
        nextGestures[k] = srcGest
          ? {
              ...gs,
              kind: srcGest.kind,
              freq: srcGest.freq,
              amp: srcGest.amp,
            }
          : { ...gs };
      }
      return {
        ...g,
        visible: sourceCard.visible,
        enter_from: sourceCard.enter_from,
        enter_dur: sourceCard.enter_dur,
        hover_lift: sourceCard.hover_lift,
        levitate_y: sourceCard.levitate_y,
        bob_y: sourceCard.bob_y,
        sway_x: sourceCard.sway_x,
        tilt_rot: sourceCard.tilt_rot,
        breath: sourceCard.breath,
        spin_cycles: sourceCard.spin_cycles,
        shadow: sourceCard.shadow,
        gestures: nextGestures,
      };
    });
    const allOff = Math.abs(sourceCard.hover_lift) <= 0.0001;
    onPlanChange({
      ...plan,
      card_wave_order: allOff ? 'off' : plan.card_wave_order === 'off' ? 'left_to_right' : plan.card_wave_order,
      groups: updatedGroups,
    });
  };

  const handleCardWaveOrderChange = (order: string) => {
    onPlanChange(applyCardWaveOrder(plan, order, stageBundle));
  };

  const setCardWaveLift = (groupName: string, liftMag: number) => {
    const updated = plan.groups.map((g) =>
      g.name === groupName ? { ...g, hover_lift: liftMag <= 0.0001 ? 0 : -liftMag } : g
    );
    const anyCardWave = updated.some((g) => g.role === 'card' && Math.abs(g.hover_lift) > 0.0001);
    onPlanChange({
      ...plan,
      card_wave_order: anyCardWave
        ? plan.card_wave_order === 'off'
          ? 'left_to_right'
          : plan.card_wave_order
        : 'off',
      groups: updated,
    });
  };

  const handleReset = () => {
    onPlanChange(clonePlan(originalPlan));
  };

  const handleApply = () => {
    if (!isReRendering) {
      onApplyReRender(plan);
    }
  };

  const exitEnabled = plan.exit_fade !== false;
  const timelineEndHoldPct = exitEnabled ? 89 : 100;
  const timelineEnterStartPct =
    selectedGroup && selectedGroup.enter_from !== 'none'
      ? Math.round(selectedGroup.enter_delay * 100)
      : 0;
  const timelineEnterWidthPct =
    selectedGroup && selectedGroup.enter_from === 'none'
      ? 0
      : selectedGroup
      ? Math.max(5, Math.round(selectedGroup.enter_dur * 100))
      : 16;
  const timelineHoldWidthPct = Math.max(
    8,
    timelineEndHoldPct - (timelineEnterStartPct + timelineEnterWidthPct)
  );

  const primaryGesture: ChoreoGestureSpec | null = selectedGroup
    ? Object.values(selectedGroup.gestures || {})[0] || null
    : null;

  const combinedFloatAmp = selectedGroup
    ? Math.max(Math.abs(selectedGroup.levitate_y), Math.abs(selectedGroup.bob_y))
    : 0;

  const flowTargets = useMemo(
    () => plan.groups.filter((g) => FLOW_TARGET_ROLES.has(g.role)),
    [plan.groups]
  );

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-950/75 overflow-hidden shadow-xl">
      {/* Inspector Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 bg-slate-900/80 border-b border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400 border border-sky-500/25">
            <Layers className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h5 className="text-sm font-bold text-white tracking-tight">
                Layer &amp; Animation Panel
              </h5>
              {lastUsedModel && (
                <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[10px] font-mono text-slate-300 border border-white/10">
                  {lastUsedModel}
                </span>
              )}
              {hasChanges && (
                <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300 border border-amber-500/30">
                  Live Preview Active
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 truncate max-w-lg">
              {plan.scene_summary}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            disabled={!hasChanges || isReRendering}
            className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={handleApply}
            disabled={isReRendering}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-md shadow-emerald-500/20 hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed transition"
          >
            {isReRendering ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>
                  Rendering Final...{' '}
                  {typeof exportProgressPercent === 'number' ? `${exportProgressPercent}%` : ''}
                </span>
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>
                  {hasExportedVideo ? 'Re-Render Final Video' : 'Render & Export Final Video'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2-Column Body: Left = Layer List | Right = Animation Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
        {/* LEFT COLUMN: Layer Panel */}
        <div className="lg:col-span-5 p-3.5 space-y-2 bg-slate-900/30">
          <div className="flex items-center justify-between px-1 pb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Layers ({plan.groups.length})
            </span>
            <span className="text-[10px] text-slate-500">Click canvas or row to edit</span>
          </div>

          <div className="space-y-1.5 max-h-[430px] overflow-y-auto pr-1">
            {/* Global Scene & Camera */}
            <button
              type="button"
              ref={(el) => {
                rowRefs.current['__scene__'] = el;
              }}
              onClick={() => onSelectKey('__scene__', 'list')}
              onMouseEnter={() => onHoverLayer?.(null)}
              className={`w-full text-left rounded-xl p-2.5 border transition flex items-center justify-between gap-2 ${
                selectedKey === '__scene__'
                  ? 'border-sky-500/60 bg-sky-500/10 shadow-sm'
                  : 'border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="h-7 w-7 rounded-md border border-white/20 shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${plan.background.top_hex}, ${plan.background.bottom_hex})`,
                  }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">
                    Scene, Background &amp; Camera
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Zoom {(plan.camera_motion.zoom_amp * 100).toFixed(0)}% • Wave:{' '}
                    {WAVE_ORDER_OPTIONS.find((w) => w.id === plan.card_wave_order)?.label ||
                      plan.card_wave_order}
                  </div>
                </div>
              </div>
              <span className="rounded-md bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-300 border border-indigo-500/25 shrink-0">
                Scene
              </span>
            </button>

            {/* Data Flow Particles */}
            <button
              type="button"
              ref={(el) => {
                rowRefs.current['__flow__'] = el;
              }}
              onClick={() => onSelectKey('__flow__', 'list')}
              onMouseEnter={() => onHoverLayer?.(null)}
              className={`w-full text-left rounded-xl p-2.5 border transition flex items-center justify-between gap-2 ${
                selectedKey === '__flow__'
                  ? 'border-sky-500/60 bg-sky-500/10 shadow-sm'
                  : 'border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 shrink-0">
                  <Zap className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">
                    Particle Flow Beams
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {plan.flow_links.length > 0
                      ? `${plan.flow_links.length} active beam${plan.flow_links.length > 1 ? 's' : ''}`
                      : 'Disabled (0 beams)'}
                  </div>
                </div>
              </div>
              <span className="rounded-md bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300 border border-cyan-500/25 shrink-0">
                Flow
              </span>
            </button>

            {/* Individual SVG Layers */}
            {plan.groups.map((grp) => {
              const isSelected = selectedKey === grp.name;
              const isHoveredOnCanvas = hoveredLayerKey === grp.name;
              const isModified = origGroupMap[grp.name] !== JSON.stringify(grp);
              const motionTags = summarizeLayerMotions(grp);
              const isHidden = grp.visible === false;
              const thumbB64 = stageBundle?.groups?.[grp.name]?.thumb_b64;

              return (
                <button
                  key={grp.name}
                  ref={(el) => {
                    rowRefs.current[grp.name] = el;
                  }}
                  type="button"
                  onClick={() => onSelectKey(grp.name, 'list')}
                  onMouseEnter={() => onHoverLayer?.(grp.name)}
                  onMouseLeave={() => onHoverLayer?.(null)}
                  className={`w-full text-left rounded-xl p-2 border transition flex items-center justify-between gap-2 ${
                    isHidden ? 'opacity-55 ' : ''
                  }${
                    isSelected
                      ? 'border-sky-500/70 bg-sky-500/15 shadow-sm'
                      : isHoveredOnCanvas
                      ? 'border-sky-400/45 bg-sky-500/[0.08]'
                      : 'border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {thumbB64 ? (
                      <img
                        src={`data:image/png;base64,${thumbB64}`}
                        alt=""
                        className="h-7 w-7 rounded-md object-contain bg-slate-950/90 border border-white/15 p-0.5 shrink-0"
                      />
                    ) : (
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/25 shrink-0"
                        style={{ backgroundColor: grp.color_hex }}
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: grp.color_hex }}
                        />
                        <span className="text-xs font-semibold text-slate-100 truncate">
                          {grp.label}
                        </span>
                        {isModified && (
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0" title="Edited" />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1 mt-0.5">
                        {motionTags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded bg-white/[0.05] px-1.5 py-0.2 text-[9px] text-slate-400"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300 border border-white/10 shrink-0">
                    {ROLE_LABELS[grp.role] || grp.role}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: Animation Panel */}
        <div className="lg:col-span-7 p-4 space-y-4 bg-slate-950/40">
          {/* Interactive Timeline Bar (Click to Seek Live Stage or Video) */}
          <div className="rounded-xl border border-white/[0.08] bg-slate-900/60 p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                <Clock className="h-3.5 w-3.5 text-sky-400" />
                <span>
                  {selectedGroup
                    ? `${selectedGroup.label} Timeline`
                    : selectedKey === '__flow__'
                    ? 'Particle Flow Window'
                    : 'Master Scene Timeline'}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  onSeekTime(
                    (selectedGroup
                      ? selectedGroup.enter_delay
                      : selectedKey === '__flow__'
                      ? 0.3
                      : 0.5) * effectiveDuration
                  )
                }
                className="flex items-center gap-1 rounded-lg bg-sky-500/15 px-2.5 py-1 text-[10px] font-bold text-sky-300 border border-sky-500/25 hover:bg-sky-500/25 transition"
              >
                <Play className="h-3 w-3" />
                <span>
                  Jump to{' '}
                  {(
                    (selectedGroup
                      ? selectedGroup.enter_delay
                      : selectedKey === '__flow__'
                      ? 0.3
                      : 0.5) * effectiveDuration
                  ).toFixed(2)}
                  s
                </span>
              </button>
            </div>

            <div className="relative h-6 w-full rounded-lg bg-slate-950/90 border border-white/[0.06] overflow-hidden flex items-center">
              {timelineEnterWidthPct > 0 && (
                <button
                  type="button"
                  title="Click to jump to Entrance"
                  onClick={() => onSeekTime((timelineEnterStartPct / 100) * effectiveDuration)}
                  className="shrink-0 h-full bg-emerald-500/75 hover:bg-emerald-400 transition flex items-center justify-center text-[9px] font-bold text-slate-950 truncate px-1"
                  style={{
                    marginLeft: `${timelineEnterStartPct}%`,
                    width: `${timelineEnterWidthPct}%`,
                  }}
                >
                  Enter
                </button>
              )}

              <button
                type="button"
                title="Click to jump to Main Motion"
                onClick={() =>
                  onSeekTime(
                    ((timelineEnterStartPct + timelineEnterWidthPct + timelineHoldWidthPct * 0.45) /
                      100) *
                      effectiveDuration
                  )
                }
                className="shrink-0 h-full bg-sky-500/40 hover:bg-sky-500/60 border-x border-sky-400/30 transition flex items-center justify-center text-[9px] font-semibold text-sky-100 truncate px-1"
                style={{ width: `${timelineHoldWidthPct}%` }}
              >
                Active Motion &amp; Loop
              </button>

              {exitEnabled && (
                <button
                  type="button"
                  title="Click to jump to Loop Exit"
                  onClick={() => onSeekTime(effectiveDuration * 0.91)}
                  className="h-full min-w-[24px] bg-indigo-500/35 hover:bg-indigo-500/55 transition flex-1 flex items-center justify-center text-[9px] font-medium text-indigo-200 truncate px-1"
                >
                  Exit
                </button>
              )}
            </div>

            <div className="flex justify-between text-[10px] font-mono text-slate-500">
              <span>0.0s</span>
              <span>{(effectiveDuration * 0.25).toFixed(1)}s</span>
              <span>{(effectiveDuration * 0.5).toFixed(1)}s</span>
              <span>{(effectiveDuration * 0.75).toFixed(1)}s</span>
              <span>{effectiveDuration.toFixed(1)}s</span>
            </div>
          </div>

          {/* ── VIEW A: Scene, Background & Camera Controls ── */}
          {selectedKey === '__scene__' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Film className="h-4 w-4 text-indigo-400" />
                  <span>Scene Background, Camera &amp; Global Loop Settings</span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onPlanChange({
                      ...plan,
                      exit_fade: !(plan.exit_fade !== false),
                    })
                  }
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition ${
                    exitEnabled
                      ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-200'
                      : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  }`}
                >
                  End Fade: {exitEnabled ? 'ON (Seamless Loop)' : 'OFF (Stay Solid)'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-slate-200">Top Background</div>
                    <div className="text-[10px] font-mono text-slate-400">
                      {plan.background.top_hex}
                    </div>
                  </div>
                  <input
                    type="color"
                    value={plan.background.top_hex}
                    onChange={(e) =>
                      onPlanChange({
                        ...plan,
                        background: { ...plan.background, top_hex: e.target.value },
                      })
                    }
                    className="h-8 w-10 cursor-pointer rounded border border-white/15 bg-transparent"
                  />
                </label>

                <label className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-slate-200">Bottom Background</div>
                    <div className="text-[10px] font-mono text-slate-400">
                      {plan.background.bottom_hex}
                    </div>
                  </div>
                  <input
                    type="color"
                    value={plan.background.bottom_hex}
                    onChange={(e) =>
                      onPlanChange({
                        ...plan,
                        background: { ...plan.background, bottom_hex: e.target.value },
                      })
                    }
                    className="h-8 w-10 cursor-pointer rounded border border-white/15 bg-transparent"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                      <Maximize2 className="h-3.5 w-3.5 text-sky-400" />
                      Camera Zoom Push-In
                    </span>
                    <span className="font-mono text-sky-300">
                      {(plan.camera_motion.zoom_amp * 100).toFixed(1)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.12}
                    step={0.005}
                    value={plan.camera_motion.zoom_amp}
                    onChange={(e) =>
                      onPlanChange({
                        ...plan,
                        camera_motion: {
                          ...plan.camera_motion,
                          zoom_amp: parseFloat(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-sky-400"
                  />
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 space-y-1.5">
                  <label className="text-xs font-semibold text-slate-200 block">
                    Card Wave Lift / Order
                  </label>
                  <select
                    value={plan.card_wave_order}
                    onChange={(e) => handleCardWaveOrderChange(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  >
                    {WAVE_ORDER_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-200">Camera Pan Left/Right</span>
                    <span className="font-mono text-slate-300">
                      {(plan.camera_motion.pan_x * 100).toFixed(1)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-0.06}
                    max={0.06}
                    step={0.005}
                    value={plan.camera_motion.pan_x}
                    onChange={(e) =>
                      onPlanChange({
                        ...plan,
                        camera_motion: {
                          ...plan.camera_motion,
                          pan_x: parseFloat(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-indigo-400"
                  />
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-200">Camera Pan Up/Down</span>
                    <span className="font-mono text-slate-300">
                      {(plan.camera_motion.pan_y * 100).toFixed(1)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-0.06}
                    max={0.06}
                    step={0.005}
                    value={plan.camera_motion.pan_y}
                    onChange={(e) =>
                      onPlanChange({
                        ...plan,
                        camera_motion: {
                          ...plan.camera_motion,
                          pan_y: parseFloat(e.target.value),
                        },
                      })
                    }
                    className="w-full accent-indigo-400"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ── VIEW B: Particle Flow Links ── */}
          {selectedKey === '__flow__' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Zap className="h-4 w-4 text-cyan-400" />
                  <span>Particle Data Flow Beams</span>
                </div>
                {plan.flow_links.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => onPlanChange({ ...plan, flow_links: [] })}
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20 transition"
                  >
                    Turn Off All Beams
                  </button>
                ) : (
                  originalPlan.flow_links.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onPlanChange({
                          ...plan,
                          flow_links: JSON.parse(JSON.stringify(originalPlan.flow_links)),
                        })
                      }
                      className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20 transition"
                    >
                      Restore Flow Beams
                    </button>
                  )
                )}
              </div>

              {plan.flow_links.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-slate-400">
                  No particle flow beams active. Add a custom beam below if desired.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {plan.flow_links.map((fl, idx) => (
                    <div
                      key={`${fl.from}_${fl.to}_${idx}`}
                      className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                          <input
                            type="color"
                            value={fl.color_hex || '#38bdf8'}
                            onChange={(e) => {
                              const clr = e.target.value;
                              onPlanChange({
                                ...plan,
                                flow_links: plan.flow_links.map((item, i) =>
                                  i === idx ? { ...item, color_hex: clr } : item
                                ),
                              });
                            }}
                            className="h-5 w-6 cursor-pointer rounded border border-white/25 bg-transparent"
                            title="Beam Particle Color"
                          />
                          <span>
                            {groupNameMap[fl.from] || fl.from} &rarr;{' '}
                            {groupNameMap[fl.to] || fl.to}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onPlanChange({
                              ...plan,
                              flow_links: plan.flow_links.filter((_, i) => i !== idx),
                            })
                          }
                          className="text-[11px] text-rose-400 hover:text-rose-300"
                        >
                          Remove
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-[11px] text-slate-400 w-20">
                          Speed {fl.speed.toFixed(1)}x
                        </span>
                        <input
                          type="range"
                          min={0.4}
                          max={3.5}
                          step={0.1}
                          value={fl.speed}
                          onChange={(e) => {
                            const spd = parseFloat(e.target.value);
                            onPlanChange({
                              ...plan,
                              flow_links: plan.flow_links.map((item, i) =>
                                i === idx ? { ...item, speed: spd } : item
                              ),
                            });
                          }}
                          className="flex-1 accent-cyan-400"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Add Flow Beam */}
              {plan.flow_links.length < 6 && flowTargets.length > 0 && (
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-300">Add Particle Beam</div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={newFlowFrom}
                      onChange={(e) => setNewFlowFrom(e.target.value)}
                      className="flex-1 min-w-[120px] rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-slate-100"
                    >
                      {plan.groups.map((g) => (
                        <option key={g.name} value={g.name}>
                          From: {g.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newFlowTo}
                      onChange={(e) => setNewFlowTo(e.target.value)}
                      className="flex-1 min-w-[120px] rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-slate-100"
                    >
                      {flowTargets.map((g) => (
                        <option key={g.name} value={g.name}>
                          To: {g.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="color"
                      value={newFlowColor}
                      onChange={(e) => setNewFlowColor(e.target.value)}
                      className="h-7 w-8 cursor-pointer rounded border border-white/20 bg-transparent"
                    />
                    <button
                      type="button"
                      disabled={!newFlowFrom || !newFlowTo || newFlowFrom === newFlowTo}
                      onClick={() =>
                        onPlanChange({
                          ...plan,
                          flow_links: [
                            ...plan.flow_links,
                            {
                              from: newFlowFrom,
                              to: newFlowTo,
                              color_hex: newFlowColor,
                              speed: 1.6,
                            },
                          ],
                        })
                      }
                      className="rounded-lg bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold text-cyan-200 border border-cyan-500/35 hover:bg-cyan-500/30 disabled:opacity-40 transition"
                    >
                      + Add Beam
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── VIEW C: Individual Layer Controls ── */}
          {selectedGroup && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="h-4 w-4 rounded-full border border-white/25"
                    style={{ backgroundColor: selectedGroup.color_hex }}
                  />
                  <span className="text-sm font-bold text-white">{selectedGroup.label}</span>
                  <span className="rounded bg-white/[0.06] px-2 py-0.5 text-[10px] font-mono text-slate-400">
                    {selectedGroup.elements_count} shape{selectedGroup.elements_count > 1 ? 's' : ''}
                  </span>
                  {selectedGroup.role === 'card' &&
                    selectedGroup.hover_idx >= 0 &&
                    Math.abs(selectedGroup.hover_lift) > 0.0001 && (
                      <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 border border-emerald-500/25">
                        <CheckCircle2 className="h-3 w-3 inline mr-1" />
                        Wave #{selectedGroup.hover_idx + 1}
                      </span>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateGroup(selectedGroup.name, (g) => ({
                        ...g,
                        visible: g.visible === false,
                      }))
                    }
                    className={`rounded-lg px-2 py-1 text-[10px] font-semibold border transition ${
                      selectedGroup.visible === false
                        ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                        : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                    }`}
                  >
                    {selectedGroup.visible === false ? 'Hidden (OFF)' : 'Visible (ON)'}
                  </button>

                  <button
                    type="button"
                    onClick={() => makeLayerStatic(selectedGroup.name)}
                    className="rounded-lg px-2 py-1 text-[10px] font-semibold border border-white/15 bg-white/[0.04] text-slate-200 hover:bg-white/10 transition"
                    title="Zero all movement, wave, float, spin and icon gestures on this layer"
                  >
                    Make Static (0 Motion)
                  </button>

                  {selectedGroup.role === 'card' && (
                    <button
                      type="button"
                      onClick={() => applyCardMotionToAllCards(selectedGroup)}
                      className="rounded-lg px-2 py-1 text-[10px] font-semibold border border-sky-500/35 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25 transition"
                      title="Copy this card's motion, wave lift and icon gesture settings to every card"
                    >
                      Apply to All Cards
                    </button>
                  )}
                </div>
              </div>

              {/* Entrance Direction & Timing */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 space-y-1">
                  <label className="text-[11px] font-semibold text-slate-300 block">
                    Entrance Style
                  </label>
                  <select
                    value={selectedGroup.enter_from || 'zoom'}
                    onChange={(e) =>
                      updateGroup(selectedGroup.name, (g) => ({
                        ...g,
                        enter_from: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  >
                    {ENTER_DIRECTION_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="font-semibold text-slate-300">Start Time</span>
                    <span className="font-mono text-sky-300">
                      {selectedGroup.enter_from === 'none'
                        ? '0.00s'
                        : `${(selectedGroup.enter_delay * effectiveDuration).toFixed(2)}s`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.6}
                    step={0.01}
                    disabled={selectedGroup.enter_from === 'none'}
                    value={selectedGroup.enter_delay}
                    onChange={(e) => {
                      const dly = parseFloat(e.target.value);
                      updateGroup(selectedGroup.name, (g) => ({
                        ...g,
                        enter_delay: dly,
                        enter_dur: Math.min(g.enter_dur, Math.max(0.05, +(0.86 - dly).toFixed(3))),
                      }));
                    }}
                    className="w-full accent-sky-400 disabled:opacity-40"
                  />
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="font-semibold text-slate-300">Enter Smoothness</span>
                    <span className="font-mono text-emerald-300">
                      {selectedGroup.enter_from === 'none'
                        ? 'Instant'
                        : `${(selectedGroup.enter_dur * effectiveDuration).toFixed(2)}s`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={0.36}
                    step={0.01}
                    disabled={selectedGroup.enter_from === 'none'}
                    value={selectedGroup.enter_dur}
                    onChange={(e) => {
                      const durU = parseFloat(e.target.value);
                      updateGroup(selectedGroup.name, (g) => ({
                        ...g,
                        enter_dur: Math.min(durU, Math.max(0.05, +(0.86 - g.enter_delay).toFixed(3))),
                      }));
                    }}
                    className="w-full accent-emerald-400 disabled:opacity-40"
                  />
                </div>
              </div>

              {/* Body Motion Controls */}
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Sliders className="h-3.5 w-3.5 text-sky-400" />
                    Layer Motion, Tilt &amp; Effects
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={Math.round(selectedGroup.spin_cycles)}
                      onChange={(e) =>
                        updateGroup(selectedGroup.name, (g) => ({
                          ...g,
                          spin_cycles: parseInt(e.target.value, 10) || 0,
                        }))
                      }
                      aria-label="360° Spin"
                      className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-sky-200 focus:border-sky-500 focus:outline-none"
                    >
                      {SPIN_OPTIONS.map((opt) => (
                        <option key={opt.val} value={opt.val}>
                          Spin: {opt.label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() =>
                        updateGroup(selectedGroup.name, (g) => ({
                          ...g,
                          shadow: !g.shadow,
                        }))
                      }
                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold border transition ${
                        selectedGroup.shadow
                          ? 'border-indigo-500/45 bg-indigo-500/20 text-indigo-200'
                          : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
                      }`}
                    >
                      Shadow: {selectedGroup.shadow ? 'ON' : 'OFF'}
                    </button>

                    {['emblem', 'hero', 'floating_badge'].includes(selectedGroup.role) && (
                      <button
                        type="button"
                        onClick={() =>
                          updateGroup(selectedGroup.name, (g) => ({
                            ...g,
                            halo_ripple: !g.halo_ripple,
                          }))
                        }
                        className={`rounded-lg px-2 py-1 text-[11px] font-semibold border transition ${
                          selectedGroup.halo_ripple
                            ? 'border-cyan-500/45 bg-cyan-500/20 text-cyan-200'
                            : 'border-white/10 bg-white/[0.04] text-slate-400 hover:text-white'
                        }`}
                      >
                        Halo: {selectedGroup.halo_ripple ? 'ON' : 'OFF'}
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-300">Vertical Float</span>
                      <span className="font-mono text-slate-400">
                        {(combinedFloatAmp * 100).toFixed(1)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.05}
                      step={0.002}
                      value={combinedFloatAmp}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        updateGroup(selectedGroup.name, (g) => ({
                          ...g,
                          levitate_y: val,
                          bob_y: 0,
                        }));
                      }}
                      className="w-full accent-sky-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-300">Horizontal Sway</span>
                      <span className="font-mono text-slate-400">
                        {(Math.abs(selectedGroup.sway_x) * 100).toFixed(1)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.06}
                      step={0.002}
                      value={Math.abs(selectedGroup.sway_x)}
                      onChange={(e) =>
                        updateGroup(selectedGroup.name, (g) => ({
                          ...g,
                          sway_x: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full accent-sky-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-300">Tilt / Wobble</span>
                      <span className="font-mono text-slate-400">
                        {((Math.abs(selectedGroup.tilt_rot) * 180) / Math.PI).toFixed(1)}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.25}
                      step={0.005}
                      value={Math.abs(selectedGroup.tilt_rot)}
                      onChange={(e) =>
                        updateGroup(selectedGroup.name, (g) => ({
                          ...g,
                          tilt_rot: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full accent-amber-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-300">Breathing Pulse</span>
                      <span className="font-mono text-slate-400">
                        {(selectedGroup.breath * 100).toFixed(1)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.08}
                      step={0.002}
                      value={selectedGroup.breath}
                      onChange={(e) =>
                        updateGroup(selectedGroup.name, (g) => ({
                          ...g,
                          breath: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full accent-indigo-400"
                    />
                  </div>

                  {selectedGroup.role === 'card' && (
                    <div className="sm:col-span-2 space-y-1 pt-1 border-t border-white/[0.06]">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-emerald-300">
                          Card Wave Lift (Jump Up &amp; Down)
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-slate-300">
                            {Math.abs(selectedGroup.hover_lift) <= 0.0001
                              ? 'OFF (0.0%)'
                              : `${(Math.abs(selectedGroup.hover_lift) * 100).toFixed(1)}%`}
                          </span>
                          {Math.abs(selectedGroup.hover_lift) > 0.0001 && (
                            <button
                              type="button"
                              onClick={() => setCardWaveLift(selectedGroup.name, 0)}
                              className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200 border border-rose-500/30 hover:bg-rose-500/30"
                            >
                              Turn Off Wave
                            </button>
                          )}
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.05}
                        step={0.002}
                        value={Math.abs(selectedGroup.hover_lift || 0)}
                        onChange={(e) => setCardWaveLift(selectedGroup.name, parseFloat(e.target.value))}
                        className="w-full accent-emerald-400"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Inner Icon / Shape Micro-Gesture Controls */}
              {primaryGesture && (
                <div className="rounded-xl border border-sky-500/20 bg-sky-500/[0.04] p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" />
                      Inner Icon Gesture ({Object.keys(selectedGroup.gestures).length} animated)
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[11px] text-slate-300 block">Gesture Mode</label>
                      <select
                        value={primaryGesture.kind || 'wiggle'}
                        onChange={(e) =>
                          updateGroupGestures(selectedGroup.name, (gs) => ({
                            ...gs,
                            kind: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                      >
                        {GESTURE_MODE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                        {!GESTURE_MODE_OPTIONS.some((o) => o.id === primaryGesture.kind) && (
                          <option value={primaryGesture.kind}>{primaryGesture.kind}</option>
                        )}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-300">Speed</span>
                        <span className="font-mono text-sky-300">
                          {(primaryGesture.freq ?? 1.5).toFixed(1)} Hz
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.3}
                        max={4.0}
                        step={0.1}
                        disabled={primaryGesture.kind === 'none'}
                        value={primaryGesture.freq ?? 1.5}
                        onChange={(e) => {
                          const fq = parseFloat(e.target.value);
                          updateGroupGestures(selectedGroup.name, (gs) => ({
                            ...gs,
                            freq: fq,
                          }));
                        }}
                        className="w-full accent-sky-400 disabled:opacity-40"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-300">Intensity</span>
                        <span className="font-mono text-emerald-300">
                          {((primaryGesture.amp ?? 0.04) * 100).toFixed(1)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.14}
                        step={0.005}
                        disabled={primaryGesture.kind === 'none'}
                        value={primaryGesture.amp ?? 0.04}
                        onChange={(e) => {
                          const am = parseFloat(e.target.value);
                          updateGroupGestures(selectedGroup.name, (gs) => ({
                            ...gs,
                            amp: am,
                          }));
                        }}
                        className="w-full accent-emerald-400 disabled:opacity-40"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
