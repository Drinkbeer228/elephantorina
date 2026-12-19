import type { JungleNodeSpot, JungleUnitBand, Point2D } from './jungleLayout';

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

  // Binary search for segment containing y (riverPts are monotonic in y)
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
  /** Subtle cumulative ground greening opacity for this section (0..1). */
  washStrength: number;
  completed: boolean;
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

export interface SavannaLifeState {
  doneCount: number;
  totalCount: number;
  overallRatio: number;
  unitStates: SavannaUnitLife[];
  nodeOases: SavannaNodeOasis[];
  trailPatches: SavannaTrailPatch[];
  riverLife: SavannaRiverLife;
  /** Smooth local life factor in [0, 1] at any canvas coordinate (x, y). */
  propLifeAt: (x: number, y: number) => number;
}

export interface SavannaLifeInput {
  nodes: readonly JungleNodeSpot[];
  units?: readonly JungleUnitBand[];
  riverPts?: readonly Point2D[];
  width: number;
  height: number;
  compact: boolean;
  riverHalfWidth: number;
  /** Optional cutoff Y if a biome transition starts before bottom of canvas. */
  maxY?: number;
}

/** Computes river vitality purely from overall savanna progress ratio (0..1). */
export function computeSavannaRiverLife(overallRatio: number): SavannaRiverLife {
  const v = clamp01(overallRatio);
  // Gentle eased curve so even first few lessons show subtle freshness
  const e = 0.25 * v + 0.75 * smoothstep(v);
  return {
    vitality: round3(v),
    flowDurationSec: round1(10.5 - 6.7 * e),        // 10.5s calm → 3.8s brisk gentle flow
    rippleDurationSec: round1(13.5 - 7.8 * e),      // 13.5s → 5.7s
    rippleSlowDurationSec: round1(18.0 - 9.8 * e),  // 18.0s → 8.2s
    streamOpacity: round3(0.36 + 0.50 * e),         // 0.36 → 0.86
    flowOpacity: round3(0.24 + 0.64 * e),           // 0.24 → 0.88
    glintOpacity: round3(0.26 + 0.69 * e),          // 0.26 → 0.95
    foamOpacity: round3(0.38 + 0.54 * e),           // 0.38 → 0.92
    sparkleScale: round3(0.65 + 0.45 * e),          // 0.65 → 1.10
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

/**
 * Pure progression-to-environment computation for the savanna biome.
 * Uses only existing node completion flags (`n.done`) — never XP, stars, or unlocks.
 */
export function computeSavannaLife(input: SavannaLifeInput): SavannaLifeState {
  const { nodes, units = [], riverPts, width, height, compact, riverHalfWidth, maxY } = input;
  const centerX = width / 2;
  const waterClearance = riverHalfWidth + (compact ? 14 : 18);
  const edgePad = compact ? 14 : 24;
  const upperBoundY = maxY !== undefined ? Math.min(height, maxY) : height;

  const totalCount = nodes.length;
  const doneNodes = nodes.filter((n) => n.done);
  const doneCount = doneNodes.length;
  const overallRatio = totalCount > 0 ? clamp01(doneCount / totalCount) : 0;

  // 1. Per-unit completion ratios & cumulative meadow wash intensity
  const unitStates: SavannaUnitLife[] = units.map((u) => {
    const inside = nodes.filter((n) => n.y >= u.yStart && n.y <= u.yEnd);
    const total = inside.length;
    const done = inside.filter((n) => n.done).length;
    const ratio = total > 0 ? clamp01(done / total) : 0;
    const completed = total > 0 && done === total;
    // Noticeable jump in cohesion when a full section is completed, while partial progress still softly greens
    const washStrength =
      ratio <= 0
        ? 0
        : round3(
            completed
              ? 0.92 + 0.08 * overallRatio
              : 0.16 + 0.58 * smoothstep(ratio),
          );
    return {
      id: u.id,
      yStart: u.yStart,
      yEnd: Math.min(u.yEnd, upperBoundY),
      done,
      total,
      ratio: round3(ratio),
      washStrength,
      completed,
    };
  });

  // Lookup unit ratio for any Y coordinate (0 if outside known units)
  const unitRatioAtY = (y: number): number => {
    for (let i = 0; i < unitStates.length; i++) {
      const u = unitStates[i]!;
      if (y >= u.yStart && y <= u.yEnd) return u.ratio;
    }
    return 0;
  };

  // Sort nodes top-to-bottom for neighbor maturity & trail segments
  const ordered = [...nodes].sort((a, b) => a.y - b.y);
  const indexById = new Map<string, number>();
  ordered.forEach((n, idx) => indexById.set(n.id, idx));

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
    const groundRx = round1((compact ? 64 : 88) + maturity * (compact ? 26 : 44));
    const groundRy = round1((compact ? 38 : 48) + maturity * (compact ? 18 : 28));
    const groundOpacity = round3(0.46 + 0.34 * maturity);

    const tufts: SavannaTuft[] = [];
    const targetTufts = compact ? 4 : 6;
    const baseRadius = compact ? 46 : 56;
    const bankDir = n.bank === 'right' ? 1 : -1;

    // Candidate angles biased to frame the node sides/shoulders & stay clear of the 5-star row directly beneath
    const candidateAngles = [
      -2.65, -2.05, -0.88, -0.38, 0.22, 0.62, 2.52, 2.92, -3.02, 0.05,
    ];
    for (let k = 0; k < candidateAngles.length && tufts.length < targetTufts; k++) {
      const idx = (k + (seed % candidateAngles.length)) % candidateAngles.length;
      const baseAngle = candidateAngles[idx]!;
      const jitterA = (hash01(seed + k * 17) - 0.5) * 0.22;
      const a = baseAngle + jitterA;
      const dist = baseRadius + hash01(seed + k * 29 + 3) * (compact ? 26 : 52);
      const tx = round1(n.x + Math.cos(a) * dist * 1.18);
      const ty = round1(n.y + Math.sin(a) * dist * 0.64);
      if (tx < edgePad || tx > width - edgePad) continue;
      if (ty < 18 || ty > upperBoundY - 18) continue;
      // Extra guard directly under the node circle so the 5-star badge stays crisp
      if (Math.abs(tx - n.x) < (compact ? 30 : 34) && ty > n.y + 18 && ty < n.y + 52) continue;
      if (isOnWater(tx, ty, riverPts, centerX, waterClearance)) continue;

      const variant = (Math.floor(hash01(seed + k * 41) * 3) as 0 | 1 | 2);
      const hasFlower = hash01(seed + k * 53 + 7) < 0.28 + 0.32 * maturity;
      const fRoll = hash01(seed + k * 67);
      const flowerTone = fRoll < 0.45 ? 'cream' : fRoll < 0.78 ? 'gold' : 'amber';
      tufts.push({
        x: tx,
        y: ty,
        scale: round3(0.76 + hash01(seed + k * 31) * 0.42 + 0.16 * maturity),
        flip: hash01(seed + k * 13) > 0.5,
        variant,
        hasFlower,
        flowerTone,
      });
    }

    // Add 1-2 gentle outer sprouts/flowering clumps when neighbors or section are filling in
    const sprouts: SavannaSprout[] = [];
    const maxSprouts = maturity >= 0.78 ? 2 : maturity >= 0.48 ? 1 : 0;
    for (let s = 0; s < maxSprouts; s++) {
      const side = s === 0 ? bankDir : -bankDir;
      const sxOffset = side * ((compact ? 64 : 88) + hash01(seed + s * 79) * (compact ? 26 : 42));
      const syOffset = (s === 0 ? -1 : 1) * (20 + hash01(seed + s * 97) * 26);
      const sx = round1(n.x + sxOffset);
      const sy = round1(n.y + syOffset);
      if (sx < edgePad + 8 || sx > width - edgePad - 8) continue;
      if (sy < 24 || sy > upperBoundY - 24) continue;
      if (isOnWater(sx, sy, riverPts, centerX, waterClearance + 4)) continue;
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
    // Skip very large jumps (e.g. unit header gaps over 340px) unless both done
    if (dy > 380 && !bothDone) continue;

    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    if (maxY !== undefined && midY > maxY) continue;

    const seed = seedFromId(`${a.id}->${b.id}`);
    const strength = bothDone ? 0.88 : 0.44;
    const rx = round1((compact ? 42 : 56) + (bothDone ? 18 : 0));
    const ry = round1(Math.max(26, Math.min(82, dy * 0.36)));
    const angleDeg = round1((Math.atan2(b.x - a.x, Math.max(40, dy)) * -180) / Math.PI * 0.35);

    const tufts: SavannaTuft[] = [];
    const count = bothDone ? (compact ? 2 : 3) : 1;
    for (let k = 0; k < count; k++) {
      const t = (k + 1) / (count + 1);
      const bx = a.x + (b.x - a.x) * t;
      const by = a.y + (b.y - a.y) * t;
      const side = (k + seed) % 2 === 0 ? 1 : -1;
      const offX = side * ((compact ? 22 : 28) + hash01(seed + k * 19) * (compact ? 14 : 24));
      const tx = round1(bx + offX);
      const ty = round1(by + (hash01(seed + k * 37) - 0.5) * 14);
      if (tx < edgePad || tx > width - edgePad) continue;
      if (isOnWater(tx, ty, riverPts, centerX, waterClearance)) continue;

      const variant = (Math.floor(hash01(seed + k * 43) * 3) as 0 | 1 | 2);
      tufts.push({
        x: tx,
        y: ty,
        scale: round3(0.68 + hash01(seed + k * 29) * 0.32 + (bothDone ? 0.14 : 0)),
        flip: hash01(seed + k * 11) > 0.5,
        variant,
        hasFlower: bothDone && hash01(seed + k * 59) < 0.42,
        flowerTone: hash01(seed + k * 71) < 0.55 ? 'cream' : 'gold',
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
      const dx = (x - n.x) * 0.72; // slight horizontal generosity so opposite bank edges green gently
      const dy = y - n.y;
      const dSq = dx * dx + dy * dy;
      if (dSq >= localRadiusSq) continue;
      const t = 1 - Math.sqrt(dSq) / localRadius;
      const influence = smoothstep(t);
      if (influence > bestLocal) bestLocal = influence;
    }

    // Cumulative unit lift: completed sections noticeably green surrounding props across the whole band
    const uRatio = unitRatioAtY(y);
    const unitLift = uRatio >= 0.999 ? 0.76 : uRatio > 0 ? smoothstep(uRatio) * 0.52 : 0;

    // Gentle river-bank greening lift anchored to local/unit progress (or late green-season >55%)
    const riverDist = Math.abs(x - sampleRiverX(riverPts, y, centerX));
    const localAnchor = Math.max(bestLocal, unitLift);
    const lateSeason = smoothstep((overallRatio - 0.55) / 0.45) * 0.25;
    const bankBonus =
      riverDist < riverHalfWidth + (compact ? 110 : 170) && (localAnchor > 0 || lateSeason > 0)
        ? smoothstep(1 - Math.max(0, riverDist - riverHalfWidth) / (compact ? 110 : 170)) *
          Math.max(localAnchor * 0.45, lateSeason)
        : 0;

    // Fade softly out right before a biome transition boundary
    const transFade =
      maxY !== undefined && y > maxY - 90
        ? clamp01((maxY + 60 - y) / 150)
        : 1;

    return round3(clamp01((Math.max(bestLocal, unitLift) + bankBonus * 0.65) * transFade));
  };

  return {
    doneCount,
    totalCount,
    overallRatio: round3(overallRatio),
    unitStates,
    nodeOases,
    trailPatches,
    riverLife: computeSavannaRiverLife(overallRatio),
    propLifeAt,
  };
}
