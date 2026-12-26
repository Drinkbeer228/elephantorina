import type { BankProp, JungleNodeSpot, JungleUnitBand, Point2D, RiverCrossing, RiverFeature } from './jungleLayout';

/** Deterministic pseudo-random helper in [0, 1) from integer seed. */
function hash01(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** Smooth cubic Hermite interpolation on [0, 1]. */
function smoothstep(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

/** Sample approximate river centerline X at a given Y coordinate. */
function sampleRiverX(riverPts: readonly Point2D[] | undefined, y: number, fallbackX: number): number {
  if (!riverPts || riverPts.length === 0) return fallbackX;
  if (riverPts.length === 1) return riverPts[0]!.x;
  if (y <= riverPts[0]!.y) return riverPts[0]!.x;
  const last = riverPts[riverPts.length - 1]!;
  if (y >= last.y) return last.x;

  let lo = 0;
  let hi = riverPts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (riverPts[mid]!.y <= y) lo = mid;
    else hi = mid;
  }
  const a = riverPts[lo]!;
  const b = riverPts[hi]!;
  const dy = b.y - a.y;
  if (Math.abs(dy) < 0.001) return a.x;
  const t = (y - a.y) / dy;
  return a.x + (b.x - a.x) * t;
}

/** Stable hash for a string ID so oasis flora never jumps when layout updates. */
function seedFromId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h % 100000);
}

export interface SavannaUnitLife {
  id: string;
  yStart: number;
  yEnd: number;
  done: number;
  total: number;
  ratio: number;
  /** Territory meadow restoration intensity in [0, 1]: 0 at uncompleted, 0.26..0.88 mid-progress, 1 completed. */
  restoration: number;
  /** Subtle cumulative ground greening opacity for this section (0..1). */
  washStrength: number;
  /** Smooth 0..1 maturity from recovering savanna (0) into mature forest ecosystem (1). */
  forestMaturity: number;
  completed: boolean;
}

export interface SavannaForestAccent {
  prop: BankProp;
  unitId: string;
  /** Local 0..1 forest transformation factor driving smooth opacity & scale growth. */
  maturity: number;
  opacity: number;
}

export interface SavannaForestRiverFeature {
  feature: RiverFeature;
  opacity: number;
}

export interface EcologicalStop {
  y: number;
  v: number;
}

export interface SavannaTuft {
  x: number;
  y: number;
  scale: number;
  flip: boolean;
  variant: 0 | 1 | 2;
  /** Tiny sunlit savanna sprout/flower dot on mature growth. */
  hasFlower: boolean;
  /** Flower hue style: cream, golden-ochre, or warm-white. */
  flowerTone: 'cream' | 'gold' | 'amber';
}

export interface SavannaSprout {
  x: number;
  y: number;
  scale: number;
  flip: boolean;
  kind: 'shrub' | 'bloomClump';
}

export interface SavannaNodeOasis {
  id: string;
  x: number;
  y: number;
  groundRx: number;
  groundRy: number;
  groundOpacity: number;
  /** 0..1 cumulative boost when neighboring nodes or unit are also completed. */
  maturity: number;
  tufts: SavannaTuft[];
  sprouts: SavannaSprout[];
}

export interface SavannaTrailPatch {
  key: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
  angleDeg: number;
  strength: number;
  tufts: SavannaTuft[];
}

export interface SavannaRiverLife {
  /** 0 (dry-season quiet creek) → 1 (vibrant green-season flowing savanna river). */
  vitality: number;
  flowDurationSec: number;
  rippleDurationSec: number;
  rippleSlowDurationSec: number;
  streamOpacity: number;
  flowOpacity: number;
  glintOpacity: number;
  foamOpacity: number;
  sparkleScale: number;
}

export type SavannaPropStage = 'dormant' | 'budding' | 'sprouting' | 'leafy' | 'blooming';

export interface SavannaPropVitality {
  /** Normalized smooth vitality in [0, 1] with deterministic per-prop speed & max lushness variation. */
  vitality: number;
  /** Discrete botanical recovery stage derived from vitality for crisp inspection & styling. */
  stage: SavannaPropStage;
  /** Canopy / foliage opacity in [0, 1] for dormant-to-lush leaf return. */
  foliageOpacity: number;
  /** Canopy subtle growth scale in [0.58, 1] so budding crowns expand naturally. */
  foliageScale: number;
  /** Blossom / fresh berry opacity in [0, 1], fading in softly at higher vitality. */
  bloomOpacity: number;
}

/** Maps continuous vitality [0, 1] to a descriptive botanical restoration stage. */
export function savannaPropStage(vitality: number): SavannaPropStage {
  const v = clamp01(vitality);
  if (v < 0.08) return 'dormant';
  if (v < 0.30) return 'budding';
  if (v < 0.56) return 'sprouting';
  if (v < 0.80) return 'leafy';
  return 'blooming';
}

/**
 * Deterministic per-prop restoration state from raw spatial life [0, 1].
 */
export function computeSavannaPropVitality(
  rawLife: number,
  x: number,
  y: number,
  kind: string,
): SavannaPropVitality {
  const base = clamp01(rawLife);
  if (base <= 0) {
    return {
      vitality: 0,
      stage: 'dormant',
      foliageOpacity: kind === 'thornBush' ? 0 : kind === 'scrubBush' ? 0.52 : 0.16,
      foliageScale: kind === 'thornBush' ? 0.45 : kind === 'scrubBush' ? 0.86 : 0.62,
      bloomOpacity: 0,
    };
  }

  const seed = seedFromId(`${kind}@${Math.round(x)},${Math.round(y)}`);
  const speedRoll = hash01(seed + 17);
  const capRoll = hash01(seed + 43);

  const speciesPace =
    kind === 'dryGrass' || kind === 'sandStone'
      ? 1.08
      : kind === 'scrubBush'
        ? 1.03
        : kind === 'baobab'
          ? 0.90
          : kind === 'thornBush'
            ? 0.94
            : 0.98;
  const speed = (0.76 + speedRoll * 0.46) * speciesPace;
  const maxVitality = 0.84 + capRoll * 0.16;

  const exponent = Math.max(0.76, Math.min(1.42, 1 / speed));
  const paced = Math.pow(base, exponent);
  const eased = 0.35 * paced + 0.65 * smoothstep(paced);
  const vitality = round3(clamp01(eased * maxVitality));
  const stage = savannaPropStage(vitality);

  const minOp = kind === 'thornBush' ? 0 : kind === 'scrubBush' ? 0.52 : 0.16;
  const minSc = kind === 'thornBush' ? 0.45 : kind === 'scrubBush' ? 0.86 : 0.62;
  const foliageOpacity = round3(minOp + (1 - minOp) * smoothstep(clamp01(vitality * 1.15)));
  const foliageScale = round3(minSc + (1 - minSc) * smoothstep(vitality));
  const bloomOpacity = round3(smoothstep((vitality - 0.54) / 0.34));

  return {
    vitality,
    stage,
    foliageOpacity,
    foliageScale,
    bloomOpacity,
  };
}

/** Builds vertically feathered SVG gradient / spatial stops from per-section ecological values. */
export function buildEcologicalStopProfile(
  units: readonly SavannaUnitLife[],
  height: number,
  getVal: (u: SavannaUnitLife) => number,
  featherPx = 76,
): EcologicalStop[] {
  if (height <= 0) return [];
  if (units.length === 0) {
    return [
      { y: 0, v: 0 },
      { y: height, v: 0 },
    ];
  }

  const stops: EcologicalStop[] = [];
  const pushStop = (yRaw: number, vRaw: number) => {
    const y = round1(Math.max(0, Math.min(height, yRaw)));
    const v = round3(clamp01(vRaw));
    const prev = stops[stops.length - 1];
    if (prev && Math.abs(prev.y - y) < 0.5) {
      prev.v = v;
      return;
    }
    stops.push({ y, v });
  };

  for (let i = 0; i < units.length; i++) {
    const u = units[i]!;
    const val = clamp01(getVal(u));
    const next = i < units.length - 1 ? units[i + 1]! : null;

    if (i === 0) {
      pushStop(0, val);
    }

    if (next) {
      const nextVal = clamp01(getVal(next));
      const nextSpan = Math.max(1, next.yEnd - next.yStart);
      const transLen = Math.min(featherPx, nextSpan * 0.48);
      const startY = Math.max(u.yStart, u.yEnd - 4);
      const midY = startY + transLen * 0.5;
      const endY = startY + transLen;
      const midVal = (val + nextVal) * 0.5;

      pushStop(startY, val);
      if (Math.abs(val - nextVal) > 0.01) {
        pushStop(midY, midVal);
      }
      pushStop(endY, nextVal);
    } else {
      pushStop(Math.max(u.yStart, u.yEnd), val);
      if (u.yEnd < height) pushStop(height, val);
    }
  }

  return stops;
}

export interface SavannaLifeState {
  doneCount: number;
  totalCount: number;
  overallRatio: number;
  unitStates: SavannaUnitLife[];
  nodeOases: SavannaNodeOasis[];
  trailPatches: SavannaTrailPatch[];
  /** Forest-biome flora props emerging smoothly inside maturing / completed savanna sections. */
  forestProps: SavannaForestAccent[];
  /** Floating lotus lily pads & river stones appearing along mature forest river reaches. */
  forestRiverFeatures: SavannaForestRiverFeature[];
  riverLife: SavannaRiverLife;
  /** Smooth local life factor in [0, 1] at any canvas coordinate (x, y). */
  propLifeAt: (x: number, y: number) => number;
  /** Smooth territory restoration factor (dry -> lush savanna meadow) in [0, 1] at any Y. */
  restorationAtY: (y: number) => number;
  /** Smooth mature forest ecosystem maturity in [0, 1] at any canvas coordinate Y. */
  forestAtY: (y: number) => number;
  /** Local river ecological vitality (combining partial savanna flow and mature forest fullness) at Y. */
  riverVitalityAtY: (y: number) => number;
}

export interface SavannaLifeInput {
  nodes: readonly JungleNodeSpot[];
  units?: readonly JungleUnitBand[];
  riverPts?: readonly Point2D[];
  crossings?: readonly RiverCrossing[];
  /** Existing terrain/botanical props so forest regrowth minimizes unintended overlap while fading desert elements out. */
  existingProps?: readonly BankProp[];
  width: number;
  height: number;
  compact: boolean;
  riverHalfWidth: number;
  /** Optional cutoff Y if a biome transition starts before bottom of canvas. */
  maxY?: number;
}

/** Computes river vitality purely from overall progress ratio (0..1). */
export function computeSavannaRiverLife(overallRatio: number): SavannaRiverLife {
  const v = clamp01(overallRatio);
  const e = 0.25 * v + 0.75 * smoothstep(v);
  return {
    vitality: round3(v),
    flowDurationSec: round1(10.5 - 6.7 * e),
    rippleDurationSec: round1(13.5 - 7.8 * e),
    rippleSlowDurationSec: round1(18.0 - 9.8 * e),
    streamOpacity: round3(0.36 + 0.50 * e),
    flowOpacity: round3(0.24 + 0.64 * e),
    glintOpacity: round3(0.26 + 0.69 * e),
    foamOpacity: round3(0.38 + 0.54 * e),
    sparkleScale: round3(0.65 + 0.45 * e),
  };
}

function isOnWater(
  x: number,
  y: number,
  riverPts: readonly Point2D[] | undefined,
  fallbackCenterX: number,
  clearance: number,
): boolean {
  const rx = sampleRiverX(riverPts, y, fallbackCenterX);
  return Math.abs(x - rx) < clearance;
}

function isInBlockedUiZone(
  x: number,
  y: number,
  node: JungleNodeSpot,
  allNodes: readonly JungleNodeSpot[],
  compact: boolean,
  pad = 0,
): boolean {
  for (let i = 0; i < allNodes.length; i++) {
    const other = allNodes[i]!;
    const minDist = other.id === node.id ? 37 + pad : 40 + pad;
    if (Math.hypot(x - other.x, y - other.y) < minDist) return true;
    if (compact) {
      // Keep tufts out of centered mobile `.node-tag` (including 5-star row below done nodes)
      if (Math.abs(x - other.x) < 72 + pad && y > other.y + 34 - pad && y < other.y + 124 + pad) {
        return true;
      }
      // Keep tufts out of the `"НАЧАТЬ"` bubble & Bolus sprout zone directly above each node
      if (Math.abs(x - other.x) < 62 + pad && y > other.y - 118 - pad && y < other.y - 24 + pad) {
        return true;
      }
    }
  }

  if (Math.abs(x - node.x) < (compact ? 32 : 36) + pad && y > node.y + 18 - pad && y < node.y + 52 + pad) {
    return true;
  }

  if (!compact) {
    const tagOnRight = node.hasCast && node.castSide ? node.castSide === 'left' : node.bank === 'right';
    const dx = tagOnRight ? x - node.x : node.x - x;
    if (dx > 44 - pad && dx < 252 + pad && Math.abs(y - node.y) < 26 + pad) {
      return true;
    }
  }

  if (node.hasCast && node.castSide) {
    const castCenterX = node.x + (node.castSide === 'left' ? (compact ? -124 : -144) : (compact ? 124 : 144));
    if (Math.hypot(x - castCenterX, y - (node.y + 4)) < (compact ? 42 : 48) + pad) {
      return true;
    }
  }

  return false;
}

/** Smoothly samples a unit metric across boundaries inside the inter-section separator zone. */
function interpolateUnitField(
  unitStates: readonly SavannaUnitLife[],
  y: number,
  maxY: number | undefined,
  getter: (u: SavannaUnitLife) => number,
): number {
  if (unitStates.length === 0) return 0;
  if (maxY !== undefined && y > maxY + 40) return 0;
  for (let i = 0; i < unitStates.length; i++) {
    const u = unitStates[i]!;
    if (y >= u.yStart && y <= u.yEnd) {
      const cur = getter(u);
      const span = Math.max(1, u.yEnd - u.yStart);
      const transLen = Math.min(76, span * 0.48);
      if (i > 0 && y < u.yStart + transLen) {
        const prev = unitStates[i - 1]!;
        const startY = Math.max(prev.yStart, prev.yEnd - 4);
        const t = smoothstep((y - startY) / Math.max(1, transLen));
        const pVal = getter(prev);
        return round3(clamp01(pVal + (cur - pVal) * t));
      }
      if (i < unitStates.length - 1 && y > u.yEnd - 4) {
        const next = unitStates[i + 1]!;
        const nextSpan = Math.max(1, next.yEnd - next.yStart);
        const nextTrans = Math.min(76, nextSpan * 0.48);
        const t = smoothstep((y - (u.yEnd - 4)) / Math.max(1, nextTrans));
        const nVal = getter(next);
        return round3(clamp01(cur + (nVal - cur) * t));
      }
      return round3(clamp01(cur));
    }
  }
  const first = unitStates[0]!;
  if (y < first.yStart) return round3(clamp01(getter(first)));
  const last = unitStates[unitStates.length - 1]!;
  if (y > last.yEnd) return round3(clamp01(getter(last)));
  return 0;
}

/** Computes per-section ecological restoration and forest maturity states from node completions. */
export function computeSavannaUnitStates(
  nodes: readonly JungleNodeSpot[],
  units: readonly JungleUnitBand[] = [],
  height = 0,
  maxY?: number,
): SavannaUnitLife[] {
  const upperBoundY = maxY !== undefined && height > 0 ? Math.min(height, maxY) : height || Number.POSITIVE_INFINITY;
  const totalCount = nodes.length;
  const doneCount = nodes.filter((n) => n.done).length;
  const overallRatio = totalCount > 0 ? clamp01(doneCount / totalCount) : 0;

  return units.map((u) => {
    const inside = nodes.filter((n) => n.y >= u.yStart && n.y <= u.yEnd);
    const total = inside.length;
    const done = inside.filter((n) => n.done).length;
    const ratio = total > 0 ? clamp01(done / total) : 0;
    const completed = total > 0 && done === total;

    const restoration =
      ratio <= 0
        ? 0
        : completed
          ? 1
          : round3(0.26 + 0.62 * smoothstep(ratio));

    const washStrength =
      ratio <= 0
        ? 0
        : round3(
            completed
              ? 0.92 + 0.08 * overallRatio
              : 0.16 + 0.58 * smoothstep(ratio),
          );

    // Mature forest emerges gently past 45% section completion and reaches full 1.0 upon section completion.
    const forestMaturity =
      ratio <= 0.45
        ? 0
        : completed
          ? 1
          : round3(smoothstep((ratio - 0.45) / 0.55) * 0.72);

    return {
      id: u.id,
      yStart: u.yStart,
      yEnd: Math.min(u.yEnd, upperBoundY),
      done,
      total,
      ratio: round3(ratio),
      restoration,
      washStrength,
      forestMaturity,
      completed,
    };
  });
}

/** Builds ecological vitality stops along the river corridor for width modulation. */
export function computeSavannaRiverVitalityStops(
  nodes: readonly JungleNodeSpot[],
  units: readonly JungleUnitBand[] = [],
  height = 0,
  maxY?: number,
): EcologicalStop[] {
  const states = computeSavannaUnitStates(nodes, units, height, maxY);
  return buildEcologicalStopProfile(states, height, (u) => Math.max(u.forestMaturity, u.restoration * 0.54));
}

/**
 * Pure progression-to-environment computation for the unified living landscape.
 * Uses only existing node completion flags (`n.done`) — never XP, stars, or unlocks.
 */
export function computeSavannaLife(input: SavannaLifeInput): SavannaLifeState {
  const { nodes, units = [], riverPts, crossings = [], existingProps, width, height, compact, riverHalfWidth, maxY } = input;
  const centerX = width / 2;
  const waterClearance = riverHalfWidth + (compact ? 14 : 18);
  const edgePad = compact ? 14 : 24;
  const upperBoundY = maxY !== undefined ? Math.min(height, maxY) : height;

  const totalCount = nodes.length;
  const doneNodes = nodes.filter((n) => n.done);
  const doneCount = doneNodes.length;
  const overallRatio = totalCount > 0 ? clamp01(doneCount / totalCount) : 0;

  // 1. Per-unit ecological states: dry savanna (0%) -> recovering steppe/oasis -> mature forest (100%)
  const unitStates = computeSavannaUnitStates(nodes, units, height, maxY);

  const unitRatioAtY = (y: number): number => {
    for (let i = 0; i < unitStates.length; i++) {
      const u = unitStates[i]!;
      if (y >= u.yStart && y <= u.yEnd) return u.ratio;
    }
    return 0;
  };

  const restorationAtY = (y: number): number =>
    interpolateUnitField(unitStates, y, maxY, (u) => u.restoration);

  const forestAtY = (y: number): number =>
    interpolateUnitField(unitStates, y, maxY, (u) => u.forestMaturity);

  const riverVitalityAtY = (y: number): number => {
    const f = forestAtY(y);
    const rec = restorationAtY(y);
    return round3(clamp01(Math.max(f, rec * 0.54)));
  };

  const ordered = [...nodes].sort((a, b) => a.y - b.y);
  const minTuftSpacing = compact ? 18 : 22;
  const minSproutSpacing = compact ? 28 : 34;

  // 2. Per-completed-node green oasis patches + grass tufts + small sprouting shrubs
  const nodeOases: SavannaNodeOasis[] = [];
  for (let i = 0; i < ordered.length; i++) {
    const n = ordered[i]!;
    if (!n.done) continue;
    if (maxY !== undefined && n.y > maxY + 30) continue;

    const prevDone = i > 0 && ordered[i - 1]!.done;
    const nextDone = i < ordered.length - 1 && ordered[i + 1]!.done;
    const neighborScore = (prevDone ? 0.5 : 0) + (nextDone ? 0.5 : 0);
    const uRatio = unitRatioAtY(n.y);
    const maturity = round3(clamp01(0.32 + 0.36 * neighborScore + 0.32 * uRatio));

    const seed = seedFromId(n.id);
    const groundRx = round1((compact ? 72 : 98) + maturity * (compact ? 28 : 48));
    const groundRy = round1((compact ? 42 : 52) + maturity * (compact ? 20 : 30));
    const groundOpacity = round3(0.48 + 0.34 * maturity);

    const tufts: SavannaTuft[] = [];
    const targetTufts = compact ? 6 : 9;
    const baseRadius = compact ? 46 : 56;
    const bankDir = n.bank === 'right' ? 1 : -1;

    const candidateAngles = [
      -2.72, -2.28, -1.85, -1.32, -0.88, -0.46, -0.14, 0.24, 0.62,
      2.48, 2.86, -3.02, 0.06, -1.56, 2.12, 0.96, -2.48, -0.68,
    ];
    for (let pass = 0; pass < 2 && tufts.length < targetTufts; pass++) {
      const ringBoost = pass === 0 ? 0 : (compact ? 18 : 28);
      for (let k = 0; k < candidateAngles.length && tufts.length < targetTufts; k++) {
        const idx = (k + (seed % candidateAngles.length)) % candidateAngles.length;
        const baseAngle = candidateAngles[idx]!;
        const jitterA = (hash01(seed + k * 17 + pass * 131) - 0.5) * 0.20;
        const a = baseAngle + jitterA;
        const dist = baseRadius + ringBoost + hash01(seed + k * 29 + 3 + pass * 73) * (compact ? 28 : 56);
        const tx = round1(n.x + Math.cos(a) * dist * (pass === 0 ? 1.18 : 1.32));
        const ty = round1(n.y + Math.sin(a) * dist * (pass === 0 ? 0.66 : 0.78));
        if (tx < edgePad || tx > width - edgePad) continue;
        if (ty < 18 || ty > upperBoundY - 18) continue;
        if (isInBlockedUiZone(tx, ty, n, ordered, compact)) continue;
        if (isOnWater(tx, ty, riverPts, centerX, waterClearance)) continue;
        if (tufts.some((other) => Math.hypot(tx - other.x, ty - other.y) < minTuftSpacing)) continue;

        const variant = (Math.floor(hash01(seed + k * 41 + pass * 19) * 3) as 0 | 1 | 2);
        const hasFlower = hash01(seed + k * 53 + 7 + pass * 37) < Math.min(0.92, 0.42 + 0.46 * maturity);
        const fRoll = hash01(seed + k * 67 + pass * 11);
        const flowerTone = fRoll < 0.44 ? 'cream' : fRoll < 0.78 ? 'gold' : 'amber';
        tufts.push({
          x: tx,
          y: ty,
          scale: round3(0.76 + hash01(seed + k * 31 + pass * 23) * 0.42 + 0.16 * maturity),
          flip: hash01(seed + k * 13 + pass * 5) > 0.5,
          variant,
          hasFlower,
          flowerTone,
        });
      }
    }

    const sprouts: SavannaSprout[] = [];
    const maxSprouts = maturity >= 0.78 ? 3 : maturity >= 0.44 ? 2 : maturity >= 0.30 ? 1 : 0;
    const sproutCandidates = compact
      ? [
          { x: bankDir * 68, y: -28 },
          { x: bankDir * 94, y: 12 },
          { x: bankDir * 64, y: -58 },
          { x: -bankDir * 64, y: -22 },
          { x: bankDir * 108, y: -42 },
          { x: bankDir * 72, y: 98 },
        ]
      : [
          { x: bankDir * 96, y: -44 },
          { x: bankDir * 124, y: 44 },
          { x: bankDir * 168, y: -48 },
          { x: bankDir * 72, y: -58 },
          { x: -bankDir * 86, y: -32 },
          { x: bankDir * 196, y: 46 },
        ];
    for (let s = 0; s < sproutCandidates.length && sprouts.length < maxSprouts; s++) {
      const ci = (s + (seed % sproutCandidates.length)) % sproutCandidates.length;
      const cand = sproutCandidates[ci]!;
      const sx = round1(n.x + cand.x + (hash01(seed + s * 79) - 0.5) * (compact ? 14 : 26));
      const sy = round1(n.y + cand.y + (hash01(seed + s * 97) - 0.5) * (compact ? 12 : 16));
      if (sx < edgePad + 8 || sx > width - edgePad - 8) continue;
      if (sy < 24 || sy > upperBoundY - 24) continue;
      if (isOnWater(sx, sy, riverPts, centerX, waterClearance + 6)) continue;
      if (isInBlockedUiZone(sx, sy, n, ordered, compact, 6)) continue;
      if (sprouts.some((other) => Math.hypot(sx - other.x, sy - other.y) < minSproutSpacing)) continue;
      sprouts.push({
        x: sx,
        y: sy,
        scale: round3(0.72 + hash01(seed + s * 61) * 0.34),
        flip: hash01(seed + s * 23) > 0.5,
        kind: (s + seed) % 2 === 0 ? 'shrub' : 'bloomClump',
      });
    }

    nodeOases.push({
      id: n.id,
      x: round1(n.x),
      y: round1(n.y),
      groundRx,
      groundRy,
      groundOpacity,
      maturity,
      tufts,
      sprouts,
    });
  }

  // 3. Soft living trail patches connecting completed consecutive nodes
  const trailPatches: SavannaTrailPatch[] = [];
  for (let i = 0; i < ordered.length - 1; i++) {
    const a = ordered[i]!;
    const b = ordered[i + 1]!;
    if (!a.done && !b.done) continue;
    const bothDone = a.done && b.done;
    const dy = b.y - a.y;
    if (dy > 380 && !bothDone) continue;

    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    if (maxY !== undefined && midY > maxY) continue;

    const seed = seedFromId(`${a.id}->${b.id}`);
    const strength = bothDone ? 0.90 : 0.46;
    const rx = round1((compact ? 46 : 62) + (bothDone ? 20 : 0));
    const ry = round1(Math.max(28, Math.min(86, dy * 0.38)));
    const angleDeg = round1((Math.atan2(b.x - a.x, Math.max(40, dy)) * -180) / Math.PI * 0.35);

    const tufts: SavannaTuft[] = [];
    const targetCount = bothDone ? (compact ? 3 : 4) : (compact ? 1 : 2);
    for (let k = 0; k < targetCount * 2 && tufts.length < targetCount; k++) {
      const t = (k + 1) / (targetCount + 1);
      const frac = k < targetCount ? t : ((k - targetCount + 0.5) / targetCount);
      const bx = a.x + (b.x - a.x) * frac;
      const by = a.y + (b.y - a.y) * frac;
      const side = (k + seed) % 2 === 0 ? 1 : -1;
      const offX = side * ((compact ? 22 : 28) + hash01(seed + k * 19) * (compact ? 16 : 26));
      const tx = round1(bx + offX);
      const ty = round1(by + (hash01(seed + k * 37) - 0.5) * 16);
      if (tx < edgePad || tx > width - edgePad) continue;
      if (ty < 18 || ty > upperBoundY - 18) continue;
      if (isOnWater(tx, ty, riverPts, centerX, waterClearance)) continue;
      if (isInBlockedUiZone(tx, ty, a, ordered, compact)) continue;
      if (isInBlockedUiZone(tx, ty, b, ordered, compact)) continue;
      if (tufts.some((other) => Math.hypot(tx - other.x, ty - other.y) < minTuftSpacing)) continue;

      const variant = (Math.floor(hash01(seed + k * 43) * 3) as 0 | 1 | 2);
      tufts.push({
        x: tx,
        y: ty,
        scale: round3(0.68 + hash01(seed + k * 29) * 0.32 + (bothDone ? 0.14 : 0)),
        flip: hash01(seed + k * 11) > 0.5,
        variant,
        hasFlower: bothDone && hash01(seed + k * 59) < 0.63,
        flowerTone: hash01(seed + k * 71) < 0.52 ? 'cream' : 'gold',
      });
    }

    trailPatches.push({
      key: `${a.id}->${b.id}`,
      x: round1(midX),
      y: round1(midY),
      rx,
      ry,
      angleDeg,
      strength,
      tufts,
    });
  }

  // 4. Spatial life query for savanna trees, bushes, dry grass, and cracked earth
  const localRadius = compact ? 185 : 265;
  const localRadiusSq = localRadius * localRadius;
  const propLifeAt = (x: number, y: number): number => {
    if (doneCount === 0) return 0;
    if (maxY !== undefined && y > maxY + 60) return 0;

    let bestLocal = 0;
    for (let i = 0; i < doneNodes.length; i++) {
      const n = doneNodes[i]!;
      const dx = (x - n.x) * (compact ? 0.72 : 0.58);
      const dy = y - n.y;
      const dSq = dx * dx + dy * dy;
      if (dSq >= localRadiusSq) continue;
      const t = 1 - Math.sqrt(dSq) / localRadius;
      const influence = smoothstep(t);
      if (influence > bestLocal) bestLocal = influence;
    }

    const uRatio = unitRatioAtY(y);
    const unitLift =
      uRatio <= 0 ? 0 : smoothstep(uRatio) * 0.78 + (uRatio >= 0.999 ? 0.08 : 0);

    const riverDist = Math.abs(x - sampleRiverX(riverPts, y, centerX));
    const localAnchor = Math.max(bestLocal, unitLift);
    const lateSeason = smoothstep((overallRatio - 0.55) / 0.45) * 0.25;
    const bankBonus =
      riverDist < riverHalfWidth + (compact ? 110 : 170) && (localAnchor > 0 || lateSeason > 0)
        ? smoothstep(1 - Math.max(0, riverDist - riverHalfWidth) / (compact ? 110 : 170)) *
          Math.max(localAnchor * 0.45, lateSeason)
        : 0;

    const transFade =
      maxY !== undefined && y > maxY - 90
        ? clamp01((maxY + 60 - y) / 150)
        : 1;

    return round3(clamp01((Math.max(bestLocal, unitLift) + bankBonus * 0.65) * transFade));
  };

  // 5. Progressive mature-forest flora (JungleScene FloraProp kit) emerging inside maturing/completed sections
  const forestProps: SavannaForestAccent[] = [];
  const forestPlaced: Array<{ x: number; y: number; r: number }> = [];
  for (let ui = 0; ui < unitStates.length; ui++) {
    const u = unitStates[ui]!;
    if (u.forestMaturity < 0.22 || u.yEnd <= u.yStart + 40) continue;
    const bandHeight = u.yEnd - u.yStart;
    const uSeed = seedFromId(`forest:${u.id}`);

    // Match full JungleScene density when forestMaturity -> 1
    const maxTrees = compact
      ? Math.max(3, Math.round((bandHeight / 170) * u.forestMaturity))
      : Math.max(4, Math.round((bandHeight / 135) * u.forestMaturity));
    const maxUnder = compact
      ? Math.max(5, Math.round((bandHeight / 95) * u.forestMaturity))
      : Math.max(8, Math.round((bandHeight / 72) * u.forestMaturity));

    const tryForest = (
      kind: BankProp['kind'],
      x: number,
      y: number,
      scale: number,
      radius: number,
      opacityMul: number,
      opts?: { flip?: boolean; variant?: number; hasBird?: boolean; minEdge?: number },
    ): boolean => {
      const padEdge = opts?.minEdge ?? (compact ? 10 : 14);
      if (x < padEdge || x > width - padEdge) return false;
      if (y < u.yStart + 20 || y > Math.min(upperBoundY - 20, u.yEnd - 20)) return false;
      if (isOnWater(x, y, riverPts, centerX, waterClearance + (kind === 'tree' ? 16 : 6))) return false;
      for (let ni = 0; ni < ordered.length; ni++) {
        const node = ordered[ni]!;
        if (Math.abs(y - node.y) > 95) continue;
        if (isInBlockedUiZone(x, y, node, ordered, compact)) return false;
        if (kind === 'tree' && Math.hypot(x - node.x, y - node.y) < (compact ? 60 : 78)) return false;
      }
      for (let ci = 0; ci < crossings.length; ci++) {
        const cr = crossings[ci]!;
        if (Math.hypot(x - cr.x, y - cr.y) < 42 + radius) return false;
      }
      if (kind !== 'grassPatch' && forestPlaced.some((p) => Math.hypot(x - p.x, y - p.y) < p.r + radius)) {
        return false;
      }
      // Once a savanna spot matures into forest (>= 0.62), desert cliffs/acacias/cacti fade away
      // so forest canopy trees can naturally reclaim the bank margins.
      const localM = forestAtY(y);
      if (localM < 0.20) return false;
      if (existingProps && kind !== 'grassPatch' && localM < 0.62) {
        for (let ei = 0; ei < existingProps.length; ei++) {
          const ep = existingProps[ei]!;
          if (Math.abs(ep.y - y) > 90) continue;
          const minClear =
            ep.kind === 'cliff'
              ? (compact ? 40 : 62)
              : ep.kind === 'acacia' || ep.kind === 'baobab'
                ? (kind === 'tree' ? (compact ? 46 : 62) : (compact ? 24 : 34))
                : ep.kind === 'termiteMound'
                  ? (compact ? 26 : 36)
                  : ep.kind === 'cactus'
                    ? (compact ? 26 : 34)
                    : 0;
          if (minClear > 0 && Math.hypot(x - ep.x, y - ep.y) < minClear) return false;
        }
      }
      const op = round3(clamp01(smoothstep((localM - 0.16) / 0.58) * opacityMul));
      if (op < 0.08) return false;
      const growthScale = round3(scale * (0.74 + 0.26 * smoothstep(localM)));
      if (kind !== 'grassPatch') forestPlaced.push({ x, y, r: radius });
      forestProps.push({
        unitId: u.id,
        maturity: localM,
        opacity: op,
        prop: {
          kind,
          x: round1(x),
          y: round1(y),
          scale: growthScale,
          ...(opts?.flip ? { flip: true } : {}),
          ...(opts?.variant !== undefined ? { variant: opts.variant } : {}),
          ...(opts?.hasBird ? { hasBird: true } : {}),
          biome: 'jungle',
        },
      });
      return true;
    };

    // Subtle mossy grass ground patches framing wing clearings
    const grassRows = Math.max(2, Math.floor(bandHeight / (compact ? 115 : 100)));
    for (let g = 0; g < grassRows; g++) {
      const gy = u.yStart + 32 + ((g + 0.5) / grassRows) * Math.max(40, bandHeight - 64);
      const gxL = compact ? 24 + hash01(uSeed + g * 11) * 42 : 48 + hash01(uSeed + g * 11) * 160;
      const gxR = width - (compact ? 24 + hash01(uSeed + g * 13) * 42 : 48 + hash01(uSeed + g * 13) * 160);
      tryForest('grassPatch', gxL, gy, compact ? 0.86 : 1.05, 8, 0.86, { variant: g % 3 });
      tryForest('grassPatch', gxR, gy + 18, compact ? 0.86 : 1.05, 8, 0.86, { flip: true, variant: (g + 1) % 3 });
    }

    // Alternating left & right outer-flank full storybook forest trees
    if (u.forestMaturity >= 0.35) {
      let addedTrees = 0;
      const rows = Math.max(3, maxTrees + 3);
      for (let t = 0; t < rows && addedTrees < maxTrees; t++) {
        const side = (t + ui) % 2 === 0 ? -1 : 1;
        const frac = (t + 0.5) / rows;
        const ty = u.yStart + 28 + Math.max(40, bandHeight - 56) * frac + (hash01(uSeed + t * 29) - 0.5) * 36;
        const tx =
          side < 0
            ? (compact ? 20 + hash01(uSeed + t * 17) * 28 : 40 + hash01(uSeed + t * 17) * 180)
            : width - (compact ? 20 + hash01(uSeed + t * 19) * 28 : 40 + hash01(uSeed + t * 19) * 180);
        const sc = (compact ? 0.88 : 1.18) + hash01(uSeed + t * 37) * 0.24;
        const added = tryForest('tree', tx, ty, sc, compact ? 22 : 32, 0.96, {
          flip: side > 0,
          variant: t % 3,
          hasBird: u.forestMaturity >= 0.72 && addedTrees % 3 === 0,
          minEdge: compact ? 8 : 14,
        });
        if (added) addedTrees++;
      }
    }

    // Rich understory: ferns, berry bushes, flowering bushes, mushrooms, shoreline reeds & mossy rocks, wildflowers, butterflies
    let addedUnder = 0;
    const tries = maxUnder * 3;
    for (let k = 0; k < tries && addedUnder < maxUnder; k++) {
      const frac = hash01(uSeed + k * 41 + 7);
      const side = (k + uSeed) % 2 === 0 ? -1 : 1;
      const uy = u.yStart + 24 + frac * Math.max(40, bandHeight - 48);
      const marginMin = compact ? 14 : 32;
      const marginMax = compact ? width * 0.42 : width * 0.39;
      const distFromEdge = marginMin + hash01(uSeed + k * 53) * (marginMax - marginMin);
      const ux = side < 0 ? distFromEdge : width - distFromEdge;
      const roll = hash01(uSeed + k * 67);
      let kind: BankProp['kind'];
      let sc: number;
      let rad: number;
      let opMul = 0.95;
      if (u.forestMaturity < 0.52) {
        kind = roll < 0.45 ? 'fern' : roll < 0.8 ? 'wildflowers' : 'bush';
        sc = kind === 'wildflowers' ? (compact ? 0.8 : 0.96) : compact ? 0.68 : 0.86;
        rad = compact ? 14 : 20;
      } else if (roll < 0.24) {
        kind = 'fern';
        sc = compact ? 0.82 : 1.08;
        rad = compact ? 14 : 20;
      } else if (roll < 0.46) {
        kind = 'berryBush';
        sc = compact ? 0.78 : 1.02;
        rad = compact ? 16 : 24;
      } else if (roll < 0.64) {
        kind = 'bush';
        sc = compact ? 0.76 : 0.98;
        rad = compact ? 16 : 22;
      } else if (roll < 0.76) {
        kind = 'mushrooms';
        sc = compact ? 0.82 : 1.02;
        rad = compact ? 12 : 16;
      } else if (roll < 0.85) {
        kind = 'rock';
        sc = compact ? 0.78 : 0.96;
        rad = compact ? 12 : 16;
      } else if (roll < 0.94) {
        kind = 'wildflowers';
        sc = compact ? 0.84 : 1.02;
        rad = compact ? 10 : 14;
      } else {
        kind = 'butterfly';
        sc = compact ? 0.84 : 1.02;
        rad = 12;
        opMul = 0.92;
      }
      if (
        tryForest(kind, ux, uy, sc, rad, opMul, {
          flip: hash01(uSeed + k * 79) > 0.5,
          variant: Math.floor(hash01(uSeed + k * 83) * 3) as 0 | 1 | 2,
        })
      ) {
        addedUnder++;
      }
    }

    // Shoreline reeds tucked near riverbanks inside mature forest units
    if (u.forestMaturity >= 0.58 && riverPts && riverPts.length >= 2) {
      const reedCount = compact ? 2 : 4;
      for (let rIdx = 0; rIdx < reedCount; rIdx++) {
        const ry = u.yStart + 42 + ((rIdx + 0.5) / reedCount) * Math.max(40, bandHeight - 84);
        const rxCenter = sampleRiverX(riverPts, ry, centerX);
        const side = (rIdx + ui) % 2 === 0 ? -1 : 1;
        const rx = rxCenter + side * (riverHalfWidth + (compact ? 18 : 26));
        tryForest(rIdx % 2 === 0 ? 'reeds' : 'rock', rx, ry, compact ? 0.84 : 1.02, 10, 0.94, {
          flip: side > 0,
        });
      }
    }
  }

  // 6. Floating lotus lily pads & mossy pebbles emerging inside mature forest river sections
  const forestRiverFeatures: SavannaForestRiverFeature[] = [];
  if (riverPts && riverPts.length >= 2) {
    for (let i = 0; i < riverPts.length - 1; i++) {
      const a = riverPts[i]!;
      const b = riverPts[i + 1]!;
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2;
      if (cy < 28 || cy > upperBoundY - 28) continue;
      if (crossings.some((cr) => Math.hypot(cx - cr.x, cy - cr.y) < 44)) continue;

      const localF = forestAtY(cy);
      if (localF < 0.48) continue;
      const op = round3(clamp01(smoothstep((localF - 0.45) / 0.45)));
      const jitterX = (hash01(i * 13 + 5) - 0.5) * (compact ? 12 : 20);
      if (i % 2 === 0) {
        forestRiverFeatures.push({
          opacity: op,
          feature: {
            kind: 'lilypad',
            x: round1(cx + jitterX),
            y: round1(cy),
            scale: compact ? 0.88 : 1.06,
            rotation: Math.round((hash01(i * 19) - 0.5) * 90),
            hasFlower: i % 4 === 0,
            paired: i % 4 === 0,
            biome: 'jungle',
          },
        });
      } else {
        forestRiverFeatures.push({
          opacity: op,
          feature: {
            kind: 'pebble',
            x: round1(cx + (i % 2 === 0 ? -1 : 1) * (compact ? 9 : 13)),
            y: round1(cy + 6),
            scale: compact ? 0.84 : 1.0,
            rotation: 0,
            biome: 'jungle',
          },
        });
      }
    }
  }

  return {
    doneCount,
    totalCount,
    overallRatio: round3(overallRatio),
    unitStates,
    nodeOases,
    trailPatches,
    forestProps,
    forestRiverFeatures,
    riverLife: computeSavannaRiverLife(overallRatio),
    propLifeAt,
    restorationAtY,
    forestAtY,
    riverVitalityAtY,
  };
}

