import {
  CameraMotionConfig,
  ChoreoLayerGroup,
  ChoreographyPlan,
  StageBundle,
} from '../services/api';

export interface GroupEvalState {
  sc: number;
  al: number;
  tx: number;
  ty: number;
  rot: number;
  wave: number;
}

export interface CameraEvalState {
  fitScale: number;
  camSc: number;
  camTx: number;
  camTy: number;
  matrix: DOMMatrix;
}

export interface HitRegionEntry {
  name: string;
  invMatrix: DOMMatrix;
  bbox: number[];
}

/** Euclidean positive modulo matching Python's `x % m` for negative dividends. */
export function posMod(x: number, m = 1.0): number {
  const r = x % m;
  return r < 0 ? r + m : r;
}

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

export function easeOutBack(x: number): number {
  const t = clamp01(x);
  const c1 = 1.70158;
  return 1.0 + (c1 + 1.0) * Math.pow(t - 1.0, 3) + c1 * Math.pow(t - 1.0, 2);
}

export function easeOutCubic(x: number): number {
  const t = clamp01(x);
  return 1.0 - Math.pow(1.0 - t, 3);
}

export function easeIo(x: number): number {
  const t = clamp01(x);
  return t < 0.5 ? 4.0 * t * t * t : 1.0 - Math.pow(-2.0 * t + 2.0, 3) / 2.0;
}

export function lifecycle(
  u: number,
  delay: number,
  dur: number,
  minScale = 0.22,
  exitFade = true
): { sc: number; al: number } {
  if (dur <= 0.001) {
    return { sc: 1.0, al: 1.0 };
  }
  if (u < delay) {
    return { sc: minScale, al: 0.0 };
  }
  if (u < delay + dur) {
    const p = (u - delay) / dur;
    const sc = Math.max(minScale, minScale + (1.0 - minScale) * easeOutBack(p));
    return { sc, al: clamp01(p * 4.5) };
  }
  if (exitFade && u >= 0.89) {
    const p = (u - 0.89) / 0.11;
    const e = easeIo(p);
    return { sc: Math.max(minScale, 1.0 - 0.15 * e), al: Math.max(0.0, 1.0 - e) };
  }
  return { sc: 1.0, al: 1.0 };
}

export function evalCameraState(
  u: number,
  camCfg: CameraMotionConfig | undefined,
  canvasW: number,
  canvasH: number,
  fitViewBox: number[]
): CameraEvalState {
  const fx = fitViewBox[0] ?? 0;
  const fy = fitViewBox[1] ?? 0;
  const fw = Math.max(1.0, fitViewBox[2] ?? 800);
  const fh = Math.max(1.0, fitViewBox[3] ?? 450);

  const fitScale = Math.min((canvasW * 0.9) / fw, (canvasH * 0.9) / fh);
  const camWave = 0.5 - 0.5 * Math.cos(u * 2.0 * Math.PI);
  const camSc = 1.0 + Number(camCfg?.zoom_amp ?? 0.0) * camWave;
  const camTx = Number(camCfg?.pan_x ?? 0.0) * canvasW * Math.sin(u * 2.0 * Math.PI);
  const camTy = Number(camCfg?.pan_y ?? 0.0) * canvasH * Math.sin(u * 2.0 * Math.PI);

  const matrix = new DOMMatrix()
    .translate(canvasW * 0.5 + camTx, canvasH * 0.5 + camTy)
    .scale(fitScale * camSc, fitScale * camSc)
    .translate(-(fx + fw * 0.5), -(fy + fh * 0.5));

  return { fitScale, camSc, camTx, camTy, matrix };
}

export function evalGroupState(
  u: number,
  g: ChoreoLayerGroup,
  fitViewBox: number[],
  exitFade = true
): GroupEvalState {
  if (g.visible === false) {
    return { sc: 1.0, al: 0.0, tx: 0.0, ty: 0.0, rot: 0.0, wave: 0.0 };
  }
  const role = g.role || 'detail';
  const delay = Number(g.enter_delay ?? 0.0);
  const dur = Number(g.enter_dur ?? 0.12);
  const phase = Number(g.phase ?? 0.0);
  const grounded = Boolean(g.grounded);
  const fw = Math.max(1.0, fitViewBox[2] ?? 800);
  const fh = Math.max(1.0, fitViewBox[3] ?? 450);

  if (role === 'backdrop') {
    const breath = g.breath !== undefined ? Number(g.breath) : 0.025;
    const tilt = g.tilt_rot !== undefined ? Number(g.tilt_rot) : 0.025;
    const bobAmp = Number(g.bob_y ?? 0.0) + Number(g.levitate_y ?? 0.0);
    const sc = 1.0 + breath * Math.sin(u * 2.0 * Math.PI + phase);
    const rot = tilt * Math.sin(u * 2.0 * Math.PI + phase) + u * 2.0 * Math.PI * Number(g.spin_cycles ?? 0.0);
    const tx = Number(g.sway_x ?? 0.0) * fw * Math.sin(u * 2.0 * Math.PI + phase);
    const ty = bobAmp * fh * Math.sin(u * 2.0 * Math.PI + phase);
    return { sc, al: 1.0, tx, ty, rot, wave: 0.0 };
  }

  if (role === 'shadow_base') {
    const lc = lifecycle(u, delay, dur, 0.72, exitFade);
    return {
      sc: lc.sc * (1.0 - 0.025 * Math.sin(u * 2.0 * Math.PI + phase)),
      al: lc.al,
      tx: 0.0,
      ty: 0.0,
      rot: 0.0,
      wave: 0.0,
    };
  }

  if (role === 'particles') {
    return { sc: 1.0, al: 1.0, tx: 0.0, ty: 0.0, rot: 0.0, wave: 0.0 };
  }

  if (g.parent_group && (role === 'chassis' || (role === 'header' && delay <= 0.001))) {
    return { sc: 1.0, al: 1.0, tx: 0.0, ty: 0.0, rot: 0.0, wave: 0.0 };
  }

  if (role === 'chassis') {
    const lc = lifecycle(u, delay, dur, 0.80, exitFade);
    return { sc: lc.sc, al: lc.al, tx: 0.0, ty: 0.0, rot: 0.0, wave: 0.0 };
  }

  const gname = g.name || '';
  const minSc =
    grounded || role === 'container' || role === 'header' || role === 'hero' || gname.startsWith('mascot_') || gname.startsWith('orbital_')
      ? 0.80
      : role === 'progress_row'
      ? 0.65
      : role === 'card'
      ? 0.52
      : 0.24;

  const enterFrom = String(g.enter_from ?? 'zoom').toLowerCase();
  let sc = 1.0;
  let al = 1.0;
  if (enterFrom === 'none') {
    sc = 1.0;
    al = exitFade && u >= 0.89 ? Math.max(0.0, 1.0 - easeIo((u - 0.89) / 0.11)) : 1.0;
  } else {
    const lc = lifecycle(u, delay, dur, minSc, exitFade);
    sc = lc.sc;
    al = lc.al;
  }

  let tx = 0.0;
  let bobAmp = Number(g.bob_y ?? 0.0);
  if (grounded) {
    bobAmp = Math.max(-0.002, Math.min(0.002, bobAmp));
  }
  let ty = bobAmp * fh * Math.sin(u * 2.0 * Math.PI + phase);
  if (!grounded && Math.abs(Number(g.levitate_y ?? 0.0)) > 0.0001) {
    ty += Number(g.levitate_y ?? 0.0) * fh * Math.sin(u * 2.0 * Math.PI + phase);
  }
  if (!grounded && Math.abs(Number(g.sway_x ?? 0.0)) > 0.0001) {
    tx += Number(g.sway_x ?? 0.0) * fw * Math.sin(u * 2.0 * Math.PI + phase);
  }

  if ((enterFrom === 'left' || enterFrom === 'right' || enterFrom === 'top' || enterFrom === 'bottom') && dur > 0.001) {
    let slideP = 1.0;
    if (u < delay) {
      slideP = 0.0;
    } else if (u < delay + dur) {
      slideP = easeOutCubic((u - delay) / dur);
    } else if (exitFade && u >= 0.89) {
      slideP = 1.0 - easeIo((u - 0.89) / 0.11);
    }
    const rem = 1.0 - slideP;
    if (Math.abs(rem) > 0.001) {
      if (enterFrom === 'left') tx -= rem * 0.24 * fw;
      else if (enterFrom === 'right') tx += rem * 0.24 * fw;
      else if (enterFrom === 'top') ty -= rem * 0.24 * fh;
      else if (enterFrom === 'bottom') ty += rem * 0.24 * fh;
    }
  }

  let rot = grounded ? 0.0 : Number(g.tilt_rot ?? 0.0) * Math.sin(u * 2.0 * Math.PI + phase);
  const spinCycles = Number(g.spin_cycles ?? 0.0);
  if (!grounded && Math.abs(spinCycles) > 0.0001) {
    rot += u * 2.0 * Math.PI * spinCycles;
  }

  const breath = g.breath !== undefined ? Number(g.breath) : role === 'emblem' ? 0.022 : 0.0;
  if (!grounded && Math.abs(breath) > 0.0001) {
    sc *= 1.0 + breath * Math.sin(u * 2.0 * Math.PI + phase);
  }

  let wave = 0.0;
  const hoverIdx = Math.trunc(Number(g.hover_idx ?? -1));
  const lift = g.hover_lift !== undefined ? Number(g.hover_lift) : -0.026;
  if (role === 'card' && hoverIdx >= 0 && Math.abs(lift) > 0.0001) {
    const wavePhase = posMod(u * 1.25 - 0.28 - hoverIdx * 0.115, 1.0);
    wave = Math.exp(-Math.pow(wavePhase * 3.4, 2.0));
    ty += lift * fh * wave;
    sc *= 1.0 + Math.min(0.035, Math.abs(lift) * 1.1) * wave;
  }

  return { sc, al, tx, ty, rot, wave };
}

/** Recomputes `hover_idx` on card layers identically to backend `_apply_card_wave_order`. */
export function applyCardWaveOrder(
  plan: ChoreographyPlan,
  waveOrder: string,
  stageBundle?: StageBundle | null
): ChoreographyPlan {
  const order = waveOrder.trim().toLowerCase();
  const validOrders = new Set(['off', 'left_to_right', 'right_to_left', 'center_out', 'simultaneous']);
  if (!validOrders.has(order)) return plan;

  const pivotOf = (g: ChoreoLayerGroup): [number, number] => {
    const p = stageBundle?.groups?.[g.name]?.pivot;
    if (p && p.length >= 2) return [p[0], p[1]];
    return [0, 0];
  };

  const clonedGroups = plan.groups.map((g) => ({ ...g }));
  const cards = clonedGroups.filter((g) => g.role === 'card');
  if (cards.length > 0) {
    if (order === 'off') {
      cards.forEach((c) => {
        c.hover_lift = 0;
      });
    } else {
      if (plan.card_wave_order === 'off') {
        cards.forEach((c) => {
          if (Math.abs(c.hover_lift) <= 0.0001) c.hover_lift = -0.024;
        });
      }
      if (order === 'simultaneous') {
        cards.forEach((c) => {
          c.hover_idx = 0;
        });
      } else {
        if (order === 'right_to_left') {
          cards.sort((a, b) => {
            const [ax, ay] = pivotOf(a);
            const [bx, by] = pivotOf(b);
            const rowDiff = -Math.round(ay / 60) - -Math.round(by / 60);
            return rowDiff !== 0 ? rowDiff : bx - ax;
          });
        } else if (order === 'center_out') {
          const avgX = cards.reduce((s, c) => s + pivotOf(c)[0], 0) / cards.length;
          const avgY = cards.reduce((s, c) => s + pivotOf(c)[1], 0) / cards.length;
          cards.sort((a, b) => {
            const [ax, ay] = pivotOf(a);
            const [bx, by] = pivotOf(b);
            return Math.hypot(ax - avgX, ay - avgY) - Math.hypot(bx - avgX, by - avgY);
          });
        } else {
          cards.sort((a, b) => {
            const [ax, ay] = pivotOf(a);
            const [bx, by] = pivotOf(b);
            const rowDiff = Math.round(ay / 60) - Math.round(by / 60);
            return rowDiff !== 0 ? rowDiff : ax - bx;
          });
        }
        cards.forEach((c, idx) => {
          c.hover_idx = idx;
        });
      }
    }
  }

  return {
    ...plan,
    card_wave_order: order,
    groups: clonedGroups,
  };
}

function applyPivotMatrix(mat: DOMMatrix, pivot: number[], st: GroupEvalState): void {
  const px = pivot[0] ?? 0;
  const py = pivot[1] ?? 0;
  mat.translateSelf(px + st.tx, py + st.ty);
  if (Math.abs(st.rot) > 0.0005) {
    mat.rotateSelf((st.rot * 180) / Math.PI);
  }
  if (Math.abs(st.sc - 1.0) > 0.0005) {
    const sVal = Math.max(0.005, st.sc);
    mat.scaleSelf(sVal, sVal);
  }
  mat.translateSelf(-px, -py);
}

export function computeGroupWorldMatrices(
  plan: ChoreographyPlan,
  stageBundle: StageBundle,
  u: number,
  canvasW: number,
  canvasH: number
): {
  camera: CameraEvalState;
  worldByGroup: Record<string, DOMMatrix>;
  alphaByGroup: Record<string, number>;
  stateByGroup: Record<string, GroupEvalState>;
  hitOrder: HitRegionEntry[];
} {
  const fitVb = stageBundle.fit_viewBox || [0, 0, 800, 450];
  const fw = Math.max(1.0, fitVb[2] ?? 800);
  const fh = Math.max(1.0, fitVb[3] ?? 450);
  const exitFade = plan.exit_fade !== false;
  const camera = evalCameraState(u, plan.camera_motion, canvasW, canvasH, fitVb);

  const byName: Record<string, ChoreoLayerGroup> = {};
  const stateByGroup: Record<string, GroupEvalState> = {};
  for (const g of plan.groups) {
    byName[g.name] = g;
    stateByGroup[g.name] = evalGroupState(u, g, fitVb, exitFade);
  }

  const worldByGroup: Record<string, DOMMatrix> = {};
  const alphaByGroup: Record<string, number> = {};
  const hitOrder: HitRegionEntry[] = [];

  for (const gname of stageBundle.group_order) {
    const g = byName[gname];
    const gMeta = stageBundle.groups[gname];
    if (!g || !gMeta || g.visible === false) continue;

    const st = stateByGroup[gname];
    let al = st.al;
    const chain: string[] = [];
    let pg = g.parent_group || null;
    let guard = 0;
    while (pg && byName[pg] && guard < 6) {
      if (byName[pg].visible === false) {
        al = 0.0;
      }
      chain.push(pg);
      pg = byName[pg].parent_group || null;
      guard++;
    }
    chain.reverse();
    for (const pname of chain) {
      al *= stateByGroup[pname].al;
    }

    const mat = DOMMatrix.fromMatrix(camera.matrix);
    for (const pname of chain) {
      const pm = stageBundle.groups[pname];
      if (pm) applyPivotMatrix(mat, pm.pivot, stateByGroup[pname]);
    }
    if (g.role !== 'particles') {
      applyPivotMatrix(mat, gMeta.pivot, st);
    }

    worldByGroup[gname] = mat;
    alphaByGroup[gname] = al;

    if (al > 0.02) {
      const det = mat.a * mat.d - mat.b * mat.c;
      if (Math.abs(det) > 1e-8) {
        const invMatrix = mat.inverse();
        if (g.role === 'particles') {
          for (const slot of gMeta.draw_slots) {
            if (!slot.bbox || slot.bbox.length < 4) continue;
            const pIdx = slot.p_idx ?? 0;
            const dx = fw * 0.012 * Math.sin(u * 2.0 * Math.PI + pIdx * 1.15);
            const dy = -fh * 0.018 * Math.cos(u * 2.0 * Math.PI + pIdx * 1.15);
            hitOrder.push({
              name: gname,
              invMatrix,
              bbox: [slot.bbox[0] + dx, slot.bbox[1] + dy, slot.bbox[2] + dx, slot.bbox[3] + dy],
            });
          }
        } else {
          hitOrder.push({ name: gname, invMatrix, bbox: gMeta.bbox });
        }
      }
    }
  }

  return { camera, worldByGroup, alphaByGroup, stateByGroup, hitOrder };
}

export function findHitLayerAtPoint(
  hitOrder: HitRegionEntry[],
  canvasX: number,
  canvasY: number,
  hitPad = 4
): string | null {
  for (let i = hitOrder.length - 1; i >= 0; i--) {
    const entry = hitOrder[i];
    const pt = entry.invMatrix.transformPoint(new DOMPoint(canvasX, canvasY));
    const [x1, y1, x2, y2] = entry.bbox;
    if (
      pt.x >= x1 - hitPad &&
      pt.x <= x2 + hitPad &&
      pt.y >= y1 - hitPad &&
      pt.y <= y2 + hitPad
    ) {
      return entry.name;
    }
  }
  return null;
}
