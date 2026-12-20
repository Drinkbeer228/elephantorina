import type { CastSide, NodeCastSlot } from './pathCast';
import { resolveRegistryBiome, type CourseRegistryFile } from '../content-model/courseRegistry';

export type PathBiome = 'jungle' | 'savanna';

export const JUNGLE_COURSE_SLUG = 'veterinary';
export const SAVANNA_COURSE_SLUG = 'slonovedenie';

export function biomeForCourse(slug: string | undefined, registry?: CourseRegistryFile): PathBiome | null {
  const fromReg = resolveRegistryBiome(registry, slug);
  if (fromReg) return fromReg;
  if (slug === JUNGLE_COURSE_SLUG) return 'jungle';
  if (slug === SAVANNA_COURSE_SLUG) return 'savanna';
  return null;
}

/** Диапазоны юнитов → биом внутри одного курса (биомы по этапам). */
export interface BiomeSegment { fromUnit: number; biome: PathBiome; }
export interface ResolvedBiomeSegment { fromUnit: number; toUnit: number; biome: PathBiome; }

export const COURSE_BIOME_PLANS: Record<string, readonly BiomeSegment[]> = {
  // Пусто намеренно: каждый курс — единый биом (задаётся в content/course-registry.json, по умолчанию savanna).
  // Сюда добавлять курсы, которым впоследствии понадобится смена биомов ВНУТРИ курса.
};

/** Разрешает план в сегменты по юнитам. Дырки и хвост — fallback-биом
 *  курса (по умолчанию саванна): ни один курс не рождается без сцены. */
export function resolveBiomePlan(slug: string, unitCount: number, fallbackBiome?: PathBiome): ResolvedBiomeSegment[] {
  if (unitCount <= 0) return [];
  const fallback = fallbackBiome ?? biomeForCourse(slug) ?? 'savanna';
  const plan = COURSE_BIOME_PLANS[slug];
  if (!plan || plan.length === 0) return [{ fromUnit: 0, toUnit: unitCount - 1, biome: fallback }];
  const sorted = [...plan].sort((a, b) => a.fromUnit - b.fromUnit);
  const segs: ResolvedBiomeSegment[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const curr = sorted[i]!;
    const from = Math.max(0, Math.min(unitCount - 1, curr.fromUnit));
    const nextFrom = i + 1 < sorted.length ? Math.max(0, Math.min(unitCount, sorted[i + 1]!.fromUnit)) : unitCount;
    const to = Math.max(from, nextFrom - 1);
    if (from <= to && from < unitCount) {
      segs.push({ fromUnit: from, toUnit: to, biome: curr.biome });
    }
  }

  if (segs.length > 0 && segs[0]!.fromUnit > 0) {
    segs.unshift({ fromUnit: 0, toUnit: segs[0]!.fromUnit - 1, biome: fallback });
  } else if (segs.length === 0) {
    return [{ fromUnit: 0, toUnit: unitCount - 1, biome: fallback }];
  }

  const lastSeg = segs[segs.length - 1]!;
  if (lastSeg.toUnit < unitCount - 1) {
    segs.push({ fromUnit: lastSeg.toUnit + 1, toUnit: unitCount - 1, biome: fallback });
  }

  return segs.filter((x) => x.toUnit >= x.fromUnit);
}

/**
 * Alternates jungle-biome levels cleanly between Left Bank and Right Bank clearings
 * so every node rests on a natural riverside terrace while leaving a clear
 * channel for the winding river and adjacent elephant companions.
 */
const MODULE_1_BANK_OFFSETS: readonly number[] = [
  46,  // 0: Right Bank clearing
  62,  // 1: Right Bank bend
  -48, // 2: Left Bank — crossing
  -58, // 3: Left Bank clearing
  -46, // 4: Left Bank clearing
  -60, // 5: Left Bank inner clearing
  48,  // 6: Right Bank — crossing
  56,  // 7: Right Bank clearing
  40,  // 8: Right Bank clearing
  48,  // 9: Right Bank clearing
  -52, // 10: Left Bank — crossing
  -58, // 11: Left Bank clearing
  46,  // 12: Right Bank — crossing
  54,  // 13: Right Bank clearing
  38,  // 14: Right Bank final clearing
];

export function module1WaveOffset(globalIndex: number): number {
  const safe = Math.max(0, Math.trunc(globalIndex));
  return MODULE_1_BANK_OFFSETS[safe % MODULE_1_BANK_OFFSETS.length]!;
}

/**
 * Module 2 («Слоноведение» — Саванна и пески): alternates nodes cleanly between
 * Right and Left dry sand banks. Unit 1 starts on Right Bank (Safari explorer across
 * the creek on Left), crosses via Stone Ford after chest, and continues down the savanna.
 */
const SAVANNA_WAVE_PATTERN: readonly number[] = [
  48,  // 0: Right Bank (current star lesson; safari elephant on Left across creek)
  58,  // 1: Right Bank clearing
  48,  // 2: Right Bank chest -> Stone Ford crossing to Left Bank
  -50, // 3: Left Bank locked node
  -58, // 4: Left Bank
  -46, // 5: Left Bank review trophy -> Stone Ford crossing back Right
  46,  // 6: Right Bank
  56,  // 7: Right Bank
  -48, // 8: Left Bank
  -56, // 9: Left Bank
  48,  // 10: Right Bank
  -46, // 11: Left Bank
];

export function savannaWaveOffset(globalIndex: number): number {
  const safe = Math.max(0, Math.trunc(globalIndex));
  if (safe < SAVANNA_WAVE_PATTERN.length) {
    return SAVANNA_WAVE_PATTERN[safe]!;
  }
  const tail = [48, 56, -50, -58, -46, 46, 56, 48, -48, -56] as const;
  return tail[(safe - SAVANNA_WAVE_PATTERN.length) % tail.length]!;
}

/** Keeps desktop node labels on the dry bank side opposite the river and cast. */
export function module1TagOnRight(offset: number, cast: NodeCastSlot | undefined): boolean {
  if (cast) return cast.side === 'left';
  return offset >= 0;
}

export interface JungleNodeSpot {
  id: string;
  x: number;
  y: number;
  bank: CastSide;
  kind: 'lesson' | 'review' | 'chest';
  done: boolean;
  hasCast: boolean;
  castSide?: CastSide;
  unitIndex?: number;
}

export interface JungleSepSpot {
  id: string;
  y: number;
  x?: number;
  crossingY?: number;
  hasCast: boolean;
  castSide?: CastSide;
  kicker?: string;
  title?: string;
  prevDone?: boolean;
  nextDone?: boolean;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface RiverCrossing {
  x: number;
  y: number;
  angleDeg: number;
  done: boolean;
  fromBank: CastSide;
  toBank: CastSide;
}

export type BankPropKind =
  | 'tree'
  | 'berryBush'
  | 'fern'
  | 'rock'
  | 'bush'
  | 'reeds'
  | 'mushrooms'
  | 'wildflowers'
  | 'butterfly'
  | 'grassPatch'
  | 'acacia'
  | 'baobab'
  | 'cactus'
  | 'cliff'
  | 'termiteMound'
  | 'lizardRock'
  | 'dryGrass'
  | 'scrubBush'
  | 'thornBush'
  | 'crackedEarth'
  | 'sandHollow'
  | 'sandStone';

export interface BankProp {
  kind: BankPropKind;
  x: number;
  y: number;
  scale: number;
  flip?: boolean;
  variant?: number;
  hasBird?: boolean;
  biome?: PathBiome;
  opacity?: number;
}

export interface RiverFeature {
  kind: 'lilypad' | 'pebble' | 'glint';
  x: number;
  y: number;
  scale: number;
  rotation: number;
  hasFlower?: boolean;
  paired?: boolean;
  biome?: PathBiome;
}

export interface FireflySpot {
  x: number;
  y: number;
  r: number;
  delay: number;
  duration: number;
  warm?: boolean;
}

export interface BankEdges {
  leftBankPath: string;
  rightBankPath: string;
  leftShorePath: string;
  rightShorePath: string;
  leftEdgePts: Point2D[];
  rightEdgePts: Point2D[];
  /** Closed water polygon padded slightly outside the shorelines so widenings & coves stay filled with water. */
  riverBedPath?: string;
  /** Continuous closed shoreline perimeter around springhead basin and terminal lagoon when watershed is bounded. */
  shoreContourPath?: string;
}

export interface RiverEndpoint {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

export interface RiverBackwater {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angleDeg: number;
  side: 'left' | 'right';
  biome?: PathBiome;
}

export interface JungleUnitBand {
  id: string;
  yStart: number;
  yEnd: number;
  color: string;
}

export const BIOME_TRANSITION_HEIGHT = 420;

export interface TransitionSignSpot {
  x: number;
  y: number;
  pointRight: boolean;
}

export interface RiverSceneData {
  riverPts: Point2D[];
  riverPath: string;
  banks: BankEdges;
  crossings: RiverCrossing[];
  props: BankProp[];
  riverFeatures: RiverFeature[];
  backwaters?: RiverBackwater[];
  fireflies: FireflySpot[];
  signpost?: TransitionSignSpot;
  transitionStartY?: number;
  headwater?: RiverEndpoint;
  terminus?: RiverEndpoint;
}

/** Deterministic pseudo-random helper in [0, 1) from integer seed. */
function hash01(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** Computes meandering river centerline points that arc cleanly around every node clearing. */
export function computeRiverPoints(
  nodes: readonly JungleNodeSpot[],
  width: number,
  height: number,
  biome: PathBiome = 'jungle',
  transitionStartY?: number,
  seps?: readonly JungleSepSpot[],
  opts?: {
    startAtCenter?: boolean;
    endAtCenter?: boolean;
    naturalHeadwater?: boolean;
    terminusY?: number;
  },
): Point2D[] {
  if (!nodes.length || width <= 0 || height <= 0) return [];
  const midX = width / 2;
  const isCompact = width <= 520;
  const riverHalf = biome === 'savanna' ? (isCompact ? 17 : 21) : isCompact ? 20 : 26;
  const nodePad = isCompact ? 39 : 41;
  // Minimum distance from river center to node center so the shoreline rim never touches a node circle
  const clearDist = nodePad + riverHalf + (isCompact ? 6 : 12);
  const castMinGap = isCompact ? 38 + 24 : 38 + 34;

  const anchorX = (n: JungleNodeSpot): number => {
    if (n.bank === 'right') {
      if (n.hasCast && n.castSide === 'left') {
        return clamp(n.x - castMinGap, 44, n.x - 62);
      }
      return Math.min(n.x - clearDist, midX - (isCompact ? 20 : 28));
    }
    if (n.hasCast && n.castSide === 'right') {
      return clamp(n.x + castMinGap, n.x + 62, width - 44);
    }
    return Math.max(n.x + clearDist, midX + (isCompact ? 20 : 28));
  };

  // Push any intermediate point out of adjacent node exclusion zones so angled curves never clip node rims
  const repelFromNode = (x: number, y: number, node: JungleNodeSpot): number => {
    const dy = Math.abs(y - node.y);
    if (dy >= 48) return x;
    const req = node.hasCast ? Math.min(clearDist, castMinGap) : clearDist;
    const minDx = req * Math.sqrt(Math.max(0.2, 1 - (dy / 52) ** 2));
    if (node.bank === 'right' && x > node.x - minDx) {
      return Math.min(x, node.x - minDx);
    }
    if (node.bank === 'left' && x < node.x + minDx) {
      return Math.max(x, node.x + minDx);
    }
    return x;
  };

  const pts: Point2D[] = [];
  const first = nodes[0]!;
  const firstRx = clamp(anchorX(first), 44, width - 44);
  if (opts?.startAtCenter) {
    pts.push({ x: r(midX), y: -16 });
    pts.push({ x: r(midX + (firstRx - midX) * 0.45), y: r(Math.max(12, first.y * 0.42)) });
  } else if (opts?.naturalHeadwater && first.y > 70) {
    // Natural hillside spring source right below the header banner area (never running off-top viewport)
    const headY = r(clamp(first.y - (isCompact ? 58 : 68), 48, Math.max(48, first.y - 38)));
    const headX = r(clamp(firstRx + (first.bank === 'right' ? -18 : 18), 48, width - 48));
    pts.push({ x: headX, y: headY });
    pts.push({
      x: r(clamp((headX + firstRx) / 2, 44, width - 44)),
      y: r((headY + first.y) / 2),
    });
  } else {
    pts.push({ x: clamp(firstRx - 14, 44, width - 44), y: -16 });
  }

  for (let i = 0; i < nodes.length; i++) {
    const cur = nodes[i]!;
    const rx = clamp(anchorX(cur), 42, width - 42);
    pts.push({ x: rx, y: cur.y });

    const next = nodes[i + 1];
    if (next) {
      const nextRx = clamp(anchorX(next), 42, width - 42);
      const spanY = next.y - cur.y;
      const midSep = seps?.find((s) => s.y > cur.y && s.y < next.y);
      if (cur.bank !== next.bank) {
        if (midSep?.crossingY !== undefined && midSep.crossingY > cur.y + 40 && midSep.crossingY < next.y - 30) {
          // Hold the river clear of the unit signpost plank on cur's bank, then arc cleanly across the delayed crossing
          const crossY = midSep.crossingY;
          const signX = midSep.x ?? cur.x;
          const signClear = (isCompact ? 76 : 80) + riverHalf + (isCompact ? 6 : 10);
          const holdX =
            cur.bank === 'left'
              ? Math.max(rx, signX + signClear)
              : Math.min(rx, signX - signClear);
          const safeHoldX = clamp(r(holdX), 36, width - 36);
          const pS_y = Math.max(cur.y + 18, midSep.y);
          const pA_y = Math.max(pS_y + 16, midSep.y + 24);
          const pB_y = Math.min(next.y - 22, crossY + (next.y - crossY) * 0.56);
          pts.push({ x: safeHoldX, y: r(pS_y) });
          pts.push({ x: safeHoldX, y: r(pA_y) });
          pts.push({ x: clamp((safeHoldX + nextRx) / 2, 42, width - 42), y: r(crossY) });
          pts.push({ x: clamp(nextRx, 40, width - 40), y: r(pB_y) });
        } else {
          // Two-point phase-shifted sin bridge: holds the curve on cur's river channel past the node circle, then arcs across midY
          const pA_y = cur.y + spanY * 0.34;
          const pB_y = cur.y + spanY * 0.66;
          const pA_x = repelFromNode(
            rx + (nextRx - rx) * 0.18 + Math.sin((i + 0.4) * Math.PI) * 6,
            pA_y,
            cur,
          );
          const pB_x = repelFromNode(
            rx + (nextRx - rx) * 0.82 + Math.sin((i + 1.4) * Math.PI) * 6,
            pB_y,
            next,
          );
          pts.push({ x: clamp(pA_x, 40, width - 40), y: r(pA_y) });
          pts.push({ x: clamp((rx + nextRx) / 2, 42, width - 42), y: r((cur.y + next.y) / 2) });
          pts.push({ x: clamp(pB_x, 40, width - 40), y: r(pB_y) });
        }
      } else {
        // Gentle sin bend away from same-bank nodes so the river breathes naturally
        const dir = cur.bank === 'right' ? -1 : 1;
        const bend = dir * (isCompact ? 14 : 20);
        const midY = (cur.y + next.y) / 2;
        const midXPt = repelFromNode(repelFromNode((rx + nextRx) / 2 + bend, midY, cur), midY, next);
        pts.push({ x: clamp(midXPt, 40, width - 40), y: r(midY) });
      }
    }
  }

  const last = nodes[nodes.length - 1]!;
  const lastRx = clamp(anchorX(last), 42, width - 42);
  if (transitionStartY !== undefined && height - transitionStartY >= 120) {
    const startY = Math.max(last.y + 44, transitionStartY);
    const span = Math.max(80, height - startY);
    const bias = last.bank === 'right' ? -1 : 1;
    const x1 = clamp(lastRx + bias * (isCompact ? 16 : 22), 52, width - 52);
    const x2 = clamp(midX + bias * (isCompact ? -10 : -14), 52, width - 52);
    const x3 = opts?.endAtCenter ? r(midX) : clamp(midX + bias * (isCompact ? 12 : 18), 52, width - 52);
    pts.push({ x: r(x1), y: r(startY + span * 0.18) });
    pts.push({ x: r(x2), y: r(startY + span * 0.56) });
    pts.push({ x: x3, y: height + 18 });
  } else if (opts?.endAtCenter) {
    pts.push({ x: r(midX), y: height + 18 });
  } else if (opts?.terminusY !== undefined && opts.terminusY > last.y + 38) {
    // Bounded watershed: guide river gracefully out from last node into central terminal lagoon above .path-end
    const termY = r(clamp(opts.terminusY, last.y + 48, height - 32));
    const termX = r(clamp(midX + (last.bank === 'right' ? -8 : 8), 58, width - 58));
    const approachY = r(last.y + (termY - last.y) * 0.52);
    const approachX = r(clamp((lastRx + termX) * 0.5 + (last.bank === 'right' ? -12 : 12), 48, width - 48));
    pts.push({ x: approachX, y: approachY });
    pts.push({ x: termX, y: termY });
  } else {
    pts.push({ x: clamp(lastRx + (last.bank === 'right' ? -14 : 14), 42, width - 42), y: height + 18 });
  }
  return pts;
}

/** Samples a smooth Catmull-Rom curve into dense points for river collision & organic shorelines. */
function samplePolyline(points: readonly Point2D[], subdivisions = 5): Point2D[] {
  if (points.length < 2) return [...points];
  const out: Point2D[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;
    const tension = 0.45;
    const cp1x = p1.x + ((p2.x - p0.x) * tension) / 3;
    const cp1y = p1.y + ((p2.y - p0.y) * tension) / 3;
    const cp2x = p2.x - ((p3.x - p1.x) * tension) / 3;
    const cp2y = p2.y - ((p3.y - p1.y) * tension) / 3;

    for (let s = 0; s < subdivisions; s++) {
      const t = s / subdivisions;
      const mt = 1 - t;
      const x =
        mt * mt * mt * p1.x +
        3 * mt * mt * t * cp1x +
        3 * mt * t * t * cp2x +
        t * t * t * p2.x;
      const y =
        mt * mt * mt * p1.y +
        3 * mt * mt * t * cp1y +
        3 * mt * t * t * cp2y +
        t * t * t * p2.y;
      out.push({ x, y });
    }
  }
  out.push(points[points.length - 1]!);
  return out;
}

/** Converts ordered 2D points into a smooth SVG cubic-bezier polyline via Catmull-Rom tangents. */
export function buildSmoothSvgPath(points: readonly Point2D[], tension = 0.45): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${r(points[0]!.x)} ${r(points[0]!.y)}`;

  let d = `M ${r(points[0]!.x)} ${r(points[0]!.y)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;

    const cp1x = p1.x + ((p2.x - p0.x) * tension) / 3;
    const cp1y = p1.y + ((p2.y - p0.y) * tension) / 3;
    const cp2x = p2.x - ((p3.x - p1.x) * tension) / 3;
    const cp2y = p2.y - ((p3.y - p1.y) * tension) / 3;

    d += ` C ${r(cp1x)} ${r(cp1y)}, ${r(cp2x)} ${r(cp2y)}, ${r(p2.x)} ${r(p2.y)}`;
  }
  return d;
}

/** Builds closed left and right riverbank polygons with organic shoreline undulations, natural bend widenings, and headwater/terminus basin framing. */
export function buildBankPolygons(
  riverPts: readonly Point2D[],
  width: number,
  height: number,
  riverHalfWidth: number,
  biome: PathBiome = 'jungle',
  opts?: {
    startAtCenter?: boolean;
    endAtCenter?: boolean;
    nodes?: readonly JungleNodeSpot[];
    crossings?: readonly RiverCrossing[];
    headwater?: RiverEndpoint;
    terminus?: RiverEndpoint;
    vitalityAtY?: (y: number) => number;
  },
): BankEdges {
  if (riverPts.length < 2) {
    return {
      leftBankPath: '',
      rightBankPath: '',
      leftShorePath: '',
      rightShorePath: '',
      leftEdgePts: [],
      rightEdgePts: [],
      riverBedPath: '',
    };
  }

  const isCompact = width <= 520;
  const dense = samplePolyline(riverPts, 4);
  const leftEdge: Point2D[] = [];
  const rightEdge: Point2D[] = [];
  const leftBed: Point2D[] = [];
  const rightBed: Point2D[] = [];
  const modAmp = biome === 'savanna' ? (isCompact ? 1.8 : 2.6) : isCompact ? 3.2 : 4.8;
  const modSub = biome === 'savanna' ? 0.9 : 2.1;
  const maxExtra = biome === 'savanna' ? (isCompact ? 5.5 : 10.5) : isCompact ? 6.5 : 12.5;
  const nodes = opts?.nodes;
  const crossings = opts?.crossings;
  const head = opts?.headwater;
  const term = opts?.terminus;

  // Smooth ease factor near start/end boundaries when seamlessly stitched to an adjacent biome band
  const seamEase = (y: number): number => {
    let e = 1;
    if (opts?.startAtCenter && y < 140) {
      const t = clamp(y / 140, 0, 1);
      e = Math.min(e, t * t * (3 - 2 * t));
    }
    if (opts?.endAtCenter && y > height - 140) {
      const t = clamp((height - y) / 140, 0, 1);
      e = Math.min(e, t * t * (3 - 2 * t));
    }
    return e;
  };

  // Suppress extra widenings immediately next to node circles or ford/bridge crossings
  const clearanceFactor = (p: Point2D): number => {
    let f = 1;
    if (nodes) {
      for (let k = 0; k < nodes.length; k++) {
        const n = nodes[k]!;
        const dy = Math.abs(p.y - n.y);
        if (dy > 62) continue;
        const dist = Math.hypot(p.x - n.x, p.y - n.y);
        const minClear = (isCompact ? 48 : 54) + riverHalfWidth;
        if (dist < minClear + 22) {
          f = Math.min(f, clamp((dist - minClear) / 22, 0, 1));
        }
      }
    }
    if (crossings) {
      for (let k = 0; k < crossings.length; k++) {
        const c = crossings[k]!;
        const dy = Math.abs(p.y - c.y);
        if (dy > 58) continue;
        const t = clamp((dy - 14) / 44, 0, 1);
        f = Math.min(f, t);
      }
    }
    return f;
  };

  for (let i = 0; i < dense.length; i++) {
    const prev = dense[Math.max(0, i - 1)]!;
    const next = dense[Math.min(dense.length - 1, i + 1)]!;
    const prev2 = dense[Math.max(0, i - 3)]!;
    const next2 = dense[Math.min(dense.length - 1, i + 3)]!;
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    // Left normal relative to downward flow: (-dy/len, dx/len)
    const nx = -dy / len;
    const ny = dx / len;
    const p = dense[i]!;

    // Signed horizontal curvature so outer bends naturally carve gentle calm coves/pools
    const tx1 = p.x - prev2.x;
    const ty1 = p.y - prev2.y;
    const tx2 = next2.x - p.x;
    const ty2 = next2.y - p.y;
    const cross = (tx1 * ty2 - ty1 * tx2) / ((Math.hypot(tx1, ty1) * Math.hypot(tx2, ty2)) || 1);
    const bendStrength = Math.min(1, Math.abs(cross) * 2.2);

    const ease = seamEase(p.y);
    const clear = clearanceFactor(p);

    // Local territory ecological width modulation: slender dry-season wadi -> full recovering stream -> broad jungle river
    const eco = opts?.vitalityAtY ? clamp(opts.vitalityAtY(p.y), 0, 1) : (biome === 'jungle' ? 1 : 0);
    const ecoHalf = opts?.vitalityAtY
      ? riverHalfWidth * (0.78 + 0.44 * eco)
      : riverHalfWidth;

    // Headwater springhead basin: slight pool swelling right at the spring, tapering cleanly into the upper creek
    let headTaper = 0;
    if (head) {
      const dh = p.y - head.y;
      if (dh < 56) {
        const t = 1 - clamp(dh / 56, 0, 1);
        const bulge = Math.sin(t * Math.PI * 0.65) * 4.5;
        const neck = -t * t * Math.max(0, ecoHalf - head.rx * 0.85);
        headTaper = bulge + neck;
      }
    } else if (!opts?.startAtCenter && p.y < 170) {
      headTaper = -Math.max(0, 1 - Math.max(0, p.y) / 170) * (biome === 'savanna' ? 3.8 : 4.2) * (1 - (1 - clear) * 0.4);
    }

    // Terminal lagoon flare above .path-end when watershed terminates, or soft estuary widen
    let tailPool = 0;
    if (term) {
      const dt = Math.max(0, term.y - p.y);
      if (dt < 92) {
        const u = clamp(1 - dt / 92, 0, 1);
        const s = u * u * (3 - 2 * u);
        tailPool = s * Math.max(10, term.rx - ecoHalf);
      }
    } else if (!opts?.endAtCenter && p.y > height - 220) {
      tailPool = Math.pow(clamp((p.y - (height - 220)) / 220, 0, 1), 1.4) * (isCompact ? 5 : 9) * clear;
    }

    // Slow natural reach widening cycle (riffles & pools) + outer-bend cove carving
    const reachWave = (Math.sin(p.y * 0.0085 + 0.9) * 0.5 + 0.5) * (isCompact ? 3.2 : 6.2);
    const poolL = (cross < 0 ? bendStrength : bendStrength * 0.25) * maxExtra * 0.72;
    const poolR = (cross > 0 ? bendStrength : bendStrength * 0.25) * maxExtra * 0.72;

    const wModL = Math.sin(p.y * 0.036 + 0.6) * modAmp + Math.cos(p.y * 0.085) * modSub;
    const wModR = Math.cos(p.y * 0.033 + 1.4) * modAmp + Math.sin(p.y * 0.078) * modSub;

    const endSuppress = head && p.y - head.y < 14 ? 0.25 : term && term.y - p.y < 24 ? 0.2 : 1;

    const halfL = Math.max(
      riverHalfWidth * 0.66,
      ecoHalf + headTaper + tailPool + (wModL + reachWave + poolL) * ease * clear * endSuppress,
    );
    const halfR = Math.max(
      riverHalfWidth * 0.66,
      ecoHalf + headTaper + tailPool + (wModR + reachWave + poolR) * ease * clear * endSuppress,
    );

    leftEdge.push({ x: p.x + nx * halfL, y: p.y + ny * halfL });
    rightEdge.push({ x: p.x - nx * halfR, y: p.y - ny * halfR });
    leftBed.push({ x: p.x + nx * (halfL + 10), y: p.y + ny * (halfL + 10) });
    rightBed.push({ x: p.x - nx * (halfR + 10), y: p.y - ny * (halfR + 10) });
  }

  // Add rounded springhead top & terminal lagoon bottom arc points when watershed has bounded endpoints
  const leftPathPts: Point2D[] = [...leftEdge];
  const rightPathPts: Point2D[] = [...rightEdge];
  const bedLeftPts: Point2D[] = [...leftBed];
  const bedRightPts: Point2D[] = [...rightBed];

  if (head) {
    const l0 = leftEdge[0]!;
    const r0 = rightEdge[0]!;
    const topCapY = head.y - head.ry;
    const topMidL: Point2D = { x: r(l0.x * 0.72 + head.x * 0.28), y: r(head.y - head.ry * 0.56) };
    const topMidR: Point2D = { x: r(r0.x * 0.72 + head.x * 0.28), y: r(head.y - head.ry * 0.56) };
    const topCap: Point2D = { x: r(head.x), y: r(topCapY) };
    leftPathPts.unshift(topCap, topMidL);
    rightPathPts.unshift(topCap, topMidR);
    bedLeftPts.unshift({ x: r(head.x), y: r(topCapY - 8) }, { x: r(topMidL.x - 6), y: r(topMidL.y - 4) });
    bedRightPts.unshift({ x: r(head.x), y: r(topCapY - 8) }, { x: r(topMidR.x + 6), y: r(topMidR.y - 4) });
  }

  if (term) {
    const lN = leftEdge[leftEdge.length - 1]!;
    const rN = rightEdge[rightEdge.length - 1]!;
    const botCapY = term.y + term.ry;
    const botMidL: Point2D = { x: r(lN.x * 0.74 + term.x * 0.26), y: r(term.y + term.ry * 0.58) };
    const botMidR: Point2D = { x: r(rN.x * 0.74 + term.x * 0.26), y: r(term.y + term.ry * 0.58) };
    const botCap: Point2D = { x: r(term.x), y: r(botCapY) };
    leftPathPts.push(botMidL, botCap);
    rightPathPts.push(botMidR, botCap);
    bedLeftPts.push({ x: r(botMidL.x - 8), y: r(botMidL.y + 6) }, { x: r(term.x), y: r(botCapY + 10) });
    bedRightPts.push({ x: r(botMidR.x + 8), y: r(botMidR.y + 6) }, { x: r(term.x), y: r(botCapY + 10) });
  }

  const leftCurve = buildSmoothSvgPath(leftPathPts, 0.4);
  const rightCurve = buildSmoothSvgPath(rightPathPts, 0.4);

  // Close left & right terrain flanks cleanly above headwater and below terminal lagoon with 0.8px seam overlap
  const leftBankTail = term
    ? `L ${r(term.x + 0.8)} ${r(term.y + term.ry)} L ${r(term.x + 0.8)} ${r(height + 24)} L -24 ${r(height + 24)} L -24 -24`
    : `L -24 ${r(height + 24)} L -24 -24`;
  const leftBankHeadClose = head ? ` L ${r(head.x + 0.8)} -24 L ${r(head.x + 0.8)} ${r(head.y - head.ry)} Z` : ' Z';
  const leftBankPath = `${leftCurve} ${leftBankTail}${leftBankHeadClose}`;

  const rightBankTail = term
    ? `L ${r(term.x - 0.8)} ${r(term.y + term.ry)} L ${r(term.x - 0.8)} ${r(height + 24)} L ${r(width + 24)} ${r(height + 24)} L ${r(width + 24)} -24`
    : `L ${r(width + 24)} ${r(height + 24)} L ${r(width + 24)} -24`;
  const rightBankHeadClose = head ? ` L ${r(head.x - 0.8)} -24 L ${r(head.x - 0.8)} ${r(head.y - head.ry)} Z` : ' Z';
  const rightBankPath = `${rightCurve} ${rightBankTail}${rightBankHeadClose}`;

  // Continuous closed shoreline contour around bounded river (avoid duplicate endpoint vertices at cap)
  let shoreContourPath: string | undefined;
  if (head || term) {
    const rightInner = rightPathPts.slice(head ? 1 : 0, term ? -1 : undefined).reverse();
    const loopPts = [...leftPathPts, ...rightInner];
    if (loopPts.length >= 4) {
      shoreContourPath = `${buildSmoothSvgPath(loopPts, 0.4)} Z`;
    }
  }

  // Closed padded polygon tracing the organic river channel so widened bends & pools always render water
  const bedPts = [...bedLeftPts, ...bedRightPts.slice().reverse()];
  const riverBedPath =
    bedPts.length >= 4
      ? `M ${r(bedPts[0]!.x)} ${r(bedPts[0]!.y)} ${bedPts
          .slice(1)
          .map((pt) => `L ${r(pt.x)} ${r(pt.y)}`)
          .join(' ')} Z`
      : '';

  return {
    leftBankPath,
    rightBankPath,
    leftShorePath: leftCurve,
    rightShorePath: rightCurve,
    leftEdgePts: leftEdge,
    rightEdgePts: rightEdge,
    riverBedPath,
    ...(shoreContourPath ? { shoreContourPath } : {}),
  };
}

/** Places subtle calm eddy/cove ellipses inside wide outer river bends, well away from crossings and transitions. */
function computeRiverBackwaters(
  riverPts: readonly Point2D[],
  banks: BankEdges,
  crossings: readonly RiverCrossing[],
  width: number,
  height: number,
  biome: PathBiome,
  riverHalfWidth: number,
): RiverBackwater[] {
  if (riverPts.length < 4 || banks.leftEdgePts.length < 8) return [];
  const dense = samplePolyline(riverPts, 4);
  const isCompact = width <= 520;
  const out: RiverBackwater[] = [];
  const minSpacing = isCompact ? 260 : 320;
  const minExtra = isCompact ? 3.2 : 5.4;

  for (let i = 6; i < dense.length - 6; i++) {
    const p = dense[i]!;
    if (p.y < 140 || p.y > height - 110) continue;
    if (crossings.some((c) => Math.abs(p.y - c.y) < 76)) continue;
    if (out.some((b) => Math.abs(b.y - p.y) < minSpacing)) continue;

    const le = banks.leftEdgePts[i]!;
    const re = banks.rightEdgePts[i]!;
    const dL = Math.hypot(le.x - p.x, le.y - p.y);
    const dR = Math.hypot(re.x - p.x, re.y - p.y);
    const maxD = Math.max(dL, dR);
    if (maxD < riverHalfWidth + minExtra) continue;

    const side: 'left' | 'right' = dL >= dR ? 'left' : 'right';
    const edge = side === 'left' ? le : re;
    const prev = dense[Math.max(0, i - 2)]!;
    const next = dense[Math.min(dense.length - 1, i + 2)]!;
    const angleDeg = Math.round((Math.atan2(next.y - prev.y, next.x - prev.x) * 180) / Math.PI - 90);
    // Tuck eddy gently inside the widened water bank
    const px = r(p.x + (edge.x - p.x) * 0.42);
    const py = r(p.y + (edge.y - p.y) * 0.42);
    out.push({
      x: px,
      y: py,
      rx: r(clamp((maxD - riverHalfWidth) * 0.85 + 6, 8, isCompact ? 13 : 18)),
      ry: r(clamp((maxD - riverHalfWidth) * 1.65 + 16, 20, isCompact ? 34 : 48)),
      angleDeg,
      side,
      biome,
    });
  }
  return out;
}

/** Locates wooden footbridge crossings where consecutive nodes switch banks, aligned with the river curve. */
export function findRiverCrossings(
  nodes: readonly JungleNodeSpot[],
  riverPts?: readonly Point2D[],
  seps?: readonly JungleSepSpot[],
): RiverCrossing[] {
  const out: RiverCrossing[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i]!;
    const b = nodes[i + 1]!;
    if (a.bank !== b.bank) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const midSep = seps?.find((s) => s.y > a.y && s.y < b.y);
      const midY = midSep?.crossingY !== undefined ? midSep.crossingY : (a.y + b.y) / 2;
      let crossX = (a.x + b.x) / 2;
      if (riverPts && riverPts.length >= 2) {
        for (let k = 0; k < riverPts.length - 1; k++) {
          const p = riverPts[k]!;
          const q = riverPts[k + 1]!;
          if ((p.y <= midY && q.y >= midY) || (q.y <= midY && p.y >= midY)) {
            const span = q.y - p.y || 1;
            const t = (midY - p.y) / span;
            crossX = r(p.x + (q.x - p.x) * t);
            break;
          }
        }
      }
      const angleDeg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
      out.push({
        x: crossX,
        y: midY,
        angleDeg,
        done: a.done && b.done,
        fromBank: a.bank,
        toBank: b.bank,
      });
    }
  }
  return out;
}

/** Computes minimum distance from (x, y) to the river centerline. */
function distanceToRiver(x: number, y: number, riverDense: readonly Point2D[]): number {
  let best = Infinity;
  for (let i = 0; i < riverDense.length; i++) {
    const p = riverDense[i]!;
    const dy = Math.abs(p.y - y);
    if (dy > 64) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < best) best = d;
  }
  return best;
}

/** Checks whether a candidate terrestrial prop coordinate avoids nodes, cast elephants, tags, bridges, and river water. */
function isPropClear(
  x: number,
  y: number,
  radius: number,
  nodes: readonly JungleNodeSpot[],
  seps: readonly JungleSepSpot[],
  crossings: readonly RiverCrossing[],
  riverDense: readonly Point2D[],
  riverHalfWidth: number,
  width: number,
  allowEdgeBleed = false,
): boolean {
  const compact = width <= 520;
  const minX = allowEdgeBleed ? -6 : 10;
  const maxX = allowEdgeBleed ? width + 6 : width - 10;
  if (x < minX || x > maxX) return false;
  if (distanceToRiver(x, y, riverDense) < riverHalfWidth + radius * 0.65 + 4) return false;

  for (const n of nodes) {
    // Node circle + clearing
    if (Math.hypot(x - n.x, y - n.y) < 42 + radius) return false;
    // Companion elephant slot
    if (n.hasCast && n.castSide) {
      const castX = n.castSide === 'left' ? n.x - (compact ? 114 : 138) : n.x + (compact ? 114 : 138);
      if (Math.hypot(x - castX, y - n.y) < 44 + radius) return false;
    }
    // Desktop node tag box on dry bank side
    if (!compact) {
      const tagRight = n.hasCast && n.castSide ? n.castSide === 'left' : n.bank === 'right';
      const tagCenterX = tagRight ? n.x + 124 : n.x - 124;
      if (Math.abs(x - tagCenterX) < 76 + radius * 0.45 && Math.abs(y - n.y) < 25 + radius * 0.45) {
        return false;
      }
    }
  }

  for (const sep of seps) {
    if (sep.hasCast && sep.castSide) {
      const sepCastX = sep.castSide === 'left' ? (compact ? 58 : 74) : width - (compact ? 58 : 74);
      if (Math.hypot(x - sepCastX, y - (sep.y - 10)) < 44 + radius) return false;
    }
  }

  for (const c of crossings) {
    if (Math.hypot(x - c.x, y - c.y) < 38 + radius) return false;
  }

  return true;
}

/** Places non-overlapping storybook trees, berry bushes, ferns, toadstools, grass texture patches, wildflowers, and butterflies. */
export function buildJungleProps(
  nodes: readonly JungleNodeSpot[],
  seps: readonly JungleSepSpot[],
  width: number,
  height = 0,
): BankProp[] {
  if (!nodes.length || width <= 0) return [];
  const compact = width <= 520;
  const riverHalfWidth = compact ? 20 : 26;
  const maxY = height > 0 ? height : nodes[nodes.length - 1]!.y + 120;
  const riverPts = computeRiverPoints(nodes, width, maxY, 'jungle', undefined, seps);
  const riverDense = samplePolyline(riverPts, 5);
  const crossings = findRiverCrossings(nodes, riverPts, seps);
  const props: BankProp[] = [];
  const placed: Array<{ x: number; y: number; r: number }> = [];

  const tryPlace = (
    prop: BankProp,
    radius: number,
    checkPlaced = true,
    allowEdgeBleed = false,
  ): boolean => {
    if (!isPropClear(prop.x, prop.y, radius, nodes, seps, crossings, riverDense, riverHalfWidth, width, allowEdgeBleed)) {
      return false;
    }
    if (checkPlaced) {
      for (const p of placed) {
        if (Math.hypot(prop.x - p.x, prop.y - p.y) < p.r + radius) return false;
      }
    }
    placed.push({ x: prop.x, y: prop.y, r: radius });
    props.push(prop);
    return true;
  };

  // 1. Subtle mossy grass & fern ground-texture patches across both meadow wings (behind props)
  const grassStep = compact ? 92 : 84;
  for (let row = 0, y = 36; y < maxY - 24; row++, y += grassStep) {
    const gxL = compact ? 22 + hash01(row * 5 + 1) * 44 : 46 + hash01(row * 5 + 1) * 145;
    const gxR = width - (compact ? 22 + hash01(row * 5 + 2) * 44 : 46 + hash01(row * 5 + 2) * 145);
    if (distanceToRiver(gxL, y, riverDense) > riverHalfWidth + 24) {
      props.push({ kind: 'grassPatch', x: r(gxL), y: r(y), scale: compact ? 0.85 : 1.05, variant: row % 3 });
    }
    if (distanceToRiver(gxR, y + 20, riverDense) > riverHalfWidth + 24) {
      props.push({ kind: 'grassPatch', x: r(gxR), y: r(y + 20), scale: compact ? 0.85 : 1.05, flip: true, variant: (row + 1) % 3 });
    }
  }

  // 2. Lush full-sized storybook trees, berry bushes & big ferns framing the outer forest edges
  const treeStep = compact ? 132 : 124;
  for (let row = 0, y = 54; y < maxY - 30; row++, y += treeStep) {
    const jitterL = (hash01(row * 7 + 1) - 0.5) * 24;
    const jitterR = (hash01(row * 7 + 2) - 0.5) * 24;
    const leftTreeX = compact ? 22 + hash01(row * 11 + 3) * 16 : 38 + hash01(row * 11 + 3) * 38;
    const rightTreeX = width - (compact ? 22 + hash01(row * 11 + 4) * 16 : 38 + hash01(row * 11 + 4) * 38);
    const treeScale = compact ? 0.96 : 1.32;
    const shrubScale = compact ? 0.94 : 1.24;

    if (row % 2 === 0) {
      tryPlace(
        {
          kind: 'tree',
          x: r(leftTreeX),
          y: r(y + jitterL),
          scale: treeScale,
          flip: false,
          variant: row % 3,
          hasBird: row % 4 === 0,
        },
        compact ? 20 : 28,
        true,
        true,
      );
      tryPlace(
        {
          kind: 'berryBush',
          x: r(rightTreeX),
          y: r(y + jitterR + 18),
          scale: shrubScale,
          flip: true,
          variant: row % 2,
        },
        compact ? 16 : 22,
        true,
        true,
      );
    } else {
      tryPlace(
        {
          kind: 'tree',
          x: r(rightTreeX),
          y: r(y + jitterR),
          scale: treeScale,
          flip: true,
          variant: row % 3,
          hasBird: row % 4 === 1,
        },
        compact ? 20 : 28,
        true,
        true,
      );
      tryPlace(
        {
          kind: 'fern',
          x: r(leftTreeX + (compact ? 4 : 16)),
          y: r(y + jitterL + 14),
          scale: compact ? 0.98 : 1.28,
          flip: false,
          variant: row % 2,
        },
        compact ? 15 : 20,
        true,
        true,
      );
    }
  }

  // 3. Per-node meadow details: lush shrubs, ferns, toadstool clusters, reeds, mossy rocks, wildflowers & butterflies
  nodes.forEach((n, idx) => {
    const outerSide = n.bank === 'right' ? 1 : -1;
    const outerX = clamp(
      n.x + outerSide * (compact ? 74 : 238),
      compact ? 22 : 42,
      width - (compact ? 22 : 42),
    );

    if (idx % 3 === 0) {
      tryPlace(
        { kind: 'berryBush', x: r(outerX), y: r(n.y + (compact ? 16 : -44)), scale: compact ? 0.92 : 1.16, flip: outerSide > 0, variant: idx % 2 },
        18,
      );
    } else if (idx % 3 === 1) {
      tryPlace(
        { kind: 'fern', x: r(outerX), y: r(n.y + (compact ? 14 : 44)), scale: compact ? 0.96 : 1.2, flip: outerSide < 0, variant: idx % 2 },
        16,
      );
    } else {
      tryPlace(
        { kind: 'bush', x: r(outerX), y: r(n.y + (compact ? -14 : -42)), scale: compact ? 0.92 : 1.15, flip: outerSide > 0, variant: idx % 2 },
        17,
      );
    }

    // Toadstool mushrooms tucked near outer trees & mossy clearings
    const mushX = clamp(n.x + outerSide * (compact ? 64 : 246), 24, width - 24);
    const mushY = n.y + (idx % 2 === 0 ? 44 : -44);
    if (!tryPlace({ kind: 'mushrooms', x: r(mushX), y: r(mushY), scale: compact ? 0.92 : 1.12, flip: idx % 2 === 1, variant: idx % 2 }, 11)) {
      const edgeMushX = outerSide > 0 ? width - (compact ? 28 : 54) : (compact ? 28 : 54);
      tryPlace({ kind: 'mushrooms', x: r(edgeMushX), y: r(n.y + 42), scale: compact ? 0.9 : 1.08, flip: outerSide > 0, variant: idx % 2 }, 10);
    }

    // Shoreline reeds and mossy river stones strictly on dry water-facing bank edge
    const shoreSide = n.bank === 'right' ? -1 : 1;
    const shoreX = n.x + shoreSide * (compact ? 48 : 56);
    tryPlace(
      { kind: idx % 2 === 0 ? 'reeds' : 'rock', x: r(shoreX), y: r(n.y + 18), scale: compact ? 0.88 : 1.06, flip: shoreSide < 0 },
      10,
    );

    // Companion elephant wildflowers & butterfly (clear of river and cast hitbox)
    if (n.hasCast && n.castSide) {
      const castX = n.castSide === 'left' ? n.x - (compact ? 114 : 138) : n.x + (compact ? 114 : 138);
      const outerCastDir = n.castSide === 'left' ? -1 : 1;
      tryPlace(
        {
          kind: 'wildflowers',
          x: r(clamp(castX + outerCastDir * (compact ? 38 : 44), 22, width - 22)),
          y: r(n.y + 30),
          scale: compact ? 0.9 : 1.05,
          variant: idx % 3,
        },
        5,
        false,
      );
      tryPlace(
        {
          kind: 'butterfly',
          x: r(clamp(castX + outerCastDir * (compact ? 32 : 38), 22, width - 22)),
          y: r(n.y - 40),
          scale: compact ? 0.9 : 1.05,
          flip: n.castSide === 'right',
          variant: idx % 3,
        },
        5,
        false,
      );
    } else if (idx % 2 === 1 || idx % 3 === 0) {
      // Fluttering butterflies near meadow flowers and bushes
      tryPlace(
        {
          kind: 'butterfly',
          x: r(clamp(n.x + outerSide * (compact ? 56 : 196), 22, width - 22)),
          y: r(n.y - 42),
          scale: compact ? 0.88 : 1.04,
          flip: outerSide < 0,
          variant: idx % 3,
        },
        5,
        false,
      );
    }

    // Wildflower clusters framing the outer dry side of node clearings (never in river!)
    const flowerX = clamp(n.x + outerSide * (compact ? 38 : 44), 18, width - 18);
    if (distanceToRiver(flowerX, n.y + 24, riverDense) > riverHalfWidth + 10) {
      props.push({
        kind: 'wildflowers',
        x: r(flowerX),
        y: r(n.y + 24),
        scale: compact ? 0.88 : 1.02,
        variant: (idx + 1) % 3,
      });
    }
  });

  // 4. Bridge approach wildflowers & reeds
  crossings.forEach((c, ci) => {
    const dir = c.fromBank === 'right' ? 1 : -1;
    const fx = clamp(c.x + dir * (compact ? 42 : 54), 20, width - 20);
    if (distanceToRiver(fx, c.y + 14, riverDense) > riverHalfWidth + 8) {
      props.push({
        kind: 'wildflowers',
        x: r(fx),
        y: r(c.y + 14),
        scale: compact ? 0.9 : 1.04,
        variant: (ci + 2) % 3,
      });
    }
    const rx = clamp(c.x - dir * (compact ? 30 : 38), 20, width - 20);
    if (distanceToRiver(rx, c.y - 22, riverDense) > riverHalfWidth + 6) {
      props.push({
        kind: 'reeds',
        x: r(rx),
        y: r(c.y - 22),
        scale: compact ? 0.84 : 1.0,
        flip: dir > 0,
      });
    }
  });

  // 5. Lush local jungle greenery around unit boundaries (replaces removed section signposts)
  const sepJungleKinds: readonly BankPropKind[] = ['fern', 'berryBush', 'bush', 'mushrooms'];
  seps.forEach((sep, si) => {
    const sepX = sep.x ?? width / 2;
    const riverX = sampleRiverXAtY(riverDense, sep.y, width / 2);
    const dryDir = sepX < riverX ? -1 : 1;
    const jx = (hash01(si * 23 + 5) - 0.5) * 16;
    const jy = (hash01(si * 29 + 11) - 0.5) * 14;
    const kind = sepJungleKinds[si % sepJungleKinds.length]!;
    const scale = compact
      ? r(0.92 + hash01(si * 17 + 3) * 0.16)
      : r(1.08 + hash01(si * 17 + 3) * 0.18);
    const radius = kind === 'mushrooms' ? 12 : 16;
    const candidates: Array<{ x: number; y: number }> = [
      { x: sepX + dryDir * (compact ? 42 : 66) + jx, y: sep.y + jy },
      { x: sepX + dryDir * (compact ? 58 : 92) + jx, y: sep.y + jy },
      { x: sepX - dryDir * (compact ? 44 : 68), y: sep.y + jy },
      { x: riverX - dryDir * (riverHalfWidth + (compact ? 40 : 62)), y: sep.y + jy },
    ];
    for (const pt of candidates) {
      if (
        tryPlace(
          {
            kind,
            x: r(clamp(pt.x, 22, width - 22)),
            y: r(pt.y),
            scale,
            flip: si % 2 === 1,
            variant: si % 2,
          },
          radius,
        )
      ) {
        break;
      }
    }

    const leftX = compact ? 30 : 74;
    const rightX = width - (compact ? 30 : 74);
    if (sep.castSide !== 'left') {
      tryPlace({ kind: si % 2 === 0 ? 'fern' : 'berryBush', x: leftX, y: sep.y + 20, scale: compact ? 0.92 : 1.14 }, 15);
    }
    if (sep.castSide !== 'right') {
      tryPlace({ kind: si % 2 === 0 ? 'tree' : 'fern', x: rightX, y: sep.y + 16, scale: compact ? 0.92 : 1.24, flip: true }, 18);
    }
  });

  return props;
}

/** Builds floating lily pads (with pink water-lily blossoms) and river stones inside calm river bends. */
export function buildRiverFeatures(
  nodes: readonly JungleNodeSpot[],
  width: number,
  height: number,
  riverPtsOverride?: readonly Point2D[],
): RiverFeature[] {
  if (!nodes.length || width <= 0 || height <= 0) return [];
  const compact = width <= 520;
  const riverPts = riverPtsOverride ?? computeRiverPoints(nodes, width, height);
  const crossings = findRiverCrossings(nodes, riverPts);
  const features: RiverFeature[] = [];

  for (let i = 0; i < riverPts.length - 1; i++) {
    const a = riverPts[i]!;
    const b = riverPts[i + 1]!;
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    if (cy < 28 || cy > height - 28) continue;

    // Skip spots too close to wooden bridges
    if (crossings.some((cr) => Math.hypot(cx - cr.x, cy - cr.y) < 44)) continue;

    const jitterX = (hash01(i * 13 + 5) - 0.5) * (compact ? 14 : 22);
    if (i % 3 === 0) {
      features.push({
        kind: 'lilypad',
        x: r(cx + jitterX),
        y: r(cy),
        scale: compact ? 0.9 : 1.08,
        rotation: Math.round((hash01(i * 19) - 0.5) * 90),
        hasFlower: i % 6 === 0,
        paired: i % 6 === 0,
      });
    } else if (i % 3 === 1) {
      features.push({
        kind: 'pebble',
        x: r(cx + (i % 2 === 0 ? -1 : 1) * (compact ? 10 : 14)),
        y: r(cy + 6),
        scale: compact ? 0.85 : 1.02,
        rotation: 0,
      });
    }
  }

  return features;
}

/** Deterministic night fireflies & warm golden glow motes scattered richly across forest canopy & riverbank. */
export function buildFireflies(nodes: readonly JungleNodeSpot[], width: number): FireflySpot[] {
  if (!nodes.length || width <= 0) return [];
  const compact = width <= 520;
  const spread = compact ? 105 : 220;
  const out: FireflySpot[] = [];

  nodes.forEach((n, idx) => {
    out.push({
      x: clamp(n.x + (idx % 2 === 0 ? -spread : spread) * 0.65, 20, width - 20),
      y: n.y - 26 + (idx % 3) * 14,
      r: 2.6 + (idx % 2) * 0.9,
      delay: Number(((idx * 1.15) % 5.5).toFixed(2)),
      duration: 4.4 + (idx % 3) * 0.9,
      warm: true,
    });
    out.push({
      x: clamp(n.x + (idx % 2 === 0 ? spread : -spread) * 0.82, 18, width - 18),
      y: n.y + 18 + ((idx + 1) % 3) * 12,
      r: 2.1 + (idx % 3) * 0.4,
      delay: Number(((idx * 1.9 + 0.5) % 5.1).toFixed(2)),
      duration: 5.0 + (idx % 2) * 0.7,
      warm: true,
    });
    if (idx % 2 === 1) {
      out.push({
        x: clamp(width / 2 + (n.bank === 'right' ? -44 : 44), 22, width - 22),
        y: n.y + 24,
        r: 1.9,
        delay: Number(((idx * 1.7 + 0.8) % 6.2).toFixed(2)),
        duration: 5.2 + (idx % 2) * 0.8,
        warm: idx % 3 !== 0,
      });
    }
    if (idx % 2 === 0) {
      out.push({
        x: clamp(n.x + (idx % 4 === 0 ? 52 : -52), 20, width - 20),
        y: n.y + 48,
        r: 1.5,
        delay: Number(((idx * 2.1 + 0.4) % 5.8).toFixed(2)),
        duration: 5.8,
        warm: false,
      });
    }
  });

  return out;
}

/**
 * Places sunlit Savanna & Sands biome props cleanly away from node circles, labels,
 * cast elephants, stone fords, and the winding creek: terracotta canyon bluffs along edges,
 * umbrella acacias, bulbous baobabs, basking lizard rocks, golden dry grass tufts,
 * leafy African scrub bushes, thorn shrubs, cracked dry clay, and sand stones.
 * Never places wooden log decks on sand or North American cacti.
 */
export function buildSavannaProps(
  nodes: readonly JungleNodeSpot[],
  seps: readonly JungleSepSpot[],
  width: number,
  height = 0,
): BankProp[] {
  if (!nodes.length || width <= 0) return [];
  const compact = width <= 520;
  const riverHalfWidth = compact ? 17 : 21;
  const maxY = height > 0 ? height : nodes[nodes.length - 1]!.y + 120;
  const riverPts = computeRiverPoints(nodes, width, maxY, 'savanna', undefined, seps);
  const riverDense = samplePolyline(riverPts, 5);
  const crossings = findRiverCrossings(nodes, riverPts, seps);
  const props: BankProp[] = [];
  const placed: Array<{ x: number; y: number; r: number }> = [];

  const tryPlace = (
    prop: BankProp,
    radius: number,
    checkPlaced = true,
    allowEdgeBleed = false,
  ): boolean => {
    if (!isPropClear(prop.x, prop.y, radius, nodes, seps, crossings, riverDense, riverHalfWidth, width, allowEdgeBleed)) {
      return false;
    }
    if (checkPlaced) {
      for (const p of placed) {
        if (Math.hypot(prop.x - p.x, prop.y - p.y) < p.r + radius) return false;
      }
    }
    placed.push({ x: prop.x, y: prop.y, r: radius });
    props.push(prop);
    return true;
  };

  // 1. Subtle ground-level dry clay cracks & shallow ochre sand hollows (safe under clearings/props)
  const texStep = compact ? 115 : 102;
  for (let row = 0, y = 52; y < maxY - 30; row++, y += texStep) {
    const lx = compact ? 42 + hash01(row * 9 + 1) * 64 : 84 + hash01(row * 9 + 1) * 140;
    const rx = width - (compact ? 42 + hash01(row * 9 + 2) * 64 : 84 + hash01(row * 9 + 2) * 140);
    if (
      distanceToRiver(lx, y, riverDense) > riverHalfWidth + 18 &&
      nodes.every((n) => Math.hypot(lx - n.x, y - n.y) > 48)
    ) {
      props.push({
        kind: row % 2 === 0 ? 'crackedEarth' : 'sandHollow',
        x: r(lx),
        y: r(y),
        scale: compact ? 0.88 : 1.06,
        flip: row % 3 === 1,
        variant: row % 2,
      });
    }
    if (
      distanceToRiver(rx, y + 28, riverDense) > riverHalfWidth + 18 &&
      nodes.every((n) => Math.hypot(rx - n.x, y + 28 - n.y) > 48)
    ) {
      props.push({
        kind: row % 2 === 0 ? 'sandHollow' : 'crackedEarth',
        x: r(rx),
        y: r(y + 28),
        scale: compact ? 0.88 : 1.06,
        flip: row % 2 === 0,
        variant: (row + 1) % 2,
      });
    }
  }

  // 2. Terracotta mesa cliffs anchoring outer left & right margins (placed first so trees never overlap cliffs)
  const cliffStep = compact ? 198 : 184;
  for (let row = 0, y = 46; y < maxY - 40; row++, y += cliffStep) {
    const onRight = row % 2 === 0;
    const cx = onRight ? width : 0;
    const cy = r(y + (hash01(row * 17 + 3) - 0.5) * 26);
    const cliffRadius = compact ? 22 : 34;
    const clearMargin = compact ? 38 : 66;
    const clearOfNodes = nodes.every((n) => Math.abs(n.y - cy) > 64 || Math.abs(n.x - cx) > clearMargin + cliffRadius);
    const clearOfCast = nodes.every((n) => {
      if (!n.hasCast || !n.castSide) return true;
      const castX = n.castSide === 'left' ? n.x - (compact ? 114 : 138) : n.x + (compact ? 114 : 138);
      return Math.abs(n.y - cy) > 64 || Math.abs(castX - cx) > (compact ? 42 : 68);
    });
    if (clearOfNodes && clearOfCast) {
      placed.push({ x: onRight ? width - 20 : 20, y: cy, r: compact ? 34 : 52 });
      props.push({
        kind: 'cliff',
        x: cx,
        y: cy,
        scale: compact ? 0.88 : 1.18,
        flip: onRight,
        variant: row % 2, // 0: terraced bluff with rock spire pinnacle, 1: upper layered canyon wall
      });
    }
  }

  // 2b. Decorative cacti along unit boundaries (replaces removed wooden section signposts)
  seps.forEach((sep, si) => {
    const sepX = sep.x ?? width / 2;
    const riverX = sampleRiverXAtY(riverDense, sep.y, width / 2);
    const dryDir = sepX < riverX ? -1 : 1;
    const jx = (hash01(si * 29 + 3) - 0.5) * 16;
    const jy = (hash01(si * 31 + 7) - 0.5) * 14;
    const variant = si % 4;
    const scale = compact
      ? r(0.88 + hash01(si * 17 + 1) * 0.18)
      : r(1.04 + hash01(si * 17 + 1) * 0.2);
    const flip = hash01(si * 43 + 9) > 0.55;
    const cactusRadius = compact ? 15 : 19;

    const candidates: Array<{ x: number; y: number }> = [
      { x: sepX + dryDir * (compact ? 42 : 64) + jx, y: sep.y + jy },
      { x: sepX + dryDir * (compact ? 56 : 88) + jx, y: sep.y + jy },
      { x: sepX + dryDir * (compact ? 30 : 46), y: sep.y + jy - 8 },
      { x: sepX + dryDir * (compact ? 30 : 46), y: sep.y + jy + 12 },
      { x: riverX - dryDir * (riverHalfWidth + (compact ? 42 : 66)), y: sep.y + jy },
      { x: riverX + dryDir * (riverHalfWidth + (compact ? 46 : 72)), y: sep.y + jy },
    ];

    for (const pt of candidates) {
      const cx = r(clamp(pt.x, compact ? 28 : 42, width - (compact ? 28 : 42)));
      const cy = r(pt.y);
      if (
        tryPlace(
          {
            kind: 'cactus',
            x: cx,
            y: cy,
            scale,
            flip,
            variant,
          },
          cactusRadius,
        )
      ) {
        // Keep generous visual breathing room so nearby acacias/baobabs never crowd the cactus.
        placed[placed.length - 1]!.r = compact ? 42 : 48;
        break;
      }
    }
  });

  // 3. Alternating Acacia & Baobab silhouette rhythm framing both savanna flats
  const treeStep = compact ? 156 : 142;
  for (let row = 0, y = 52; y < maxY - 34; row++, y += treeStep) {
    const jitterL = (hash01(row * 13 + 1) - 0.5) * 22;
    const jitterR = (hash01(row * 13 + 2) - 0.5) * 22;
    const leftX = compact ? 28 + hash01(row * 11 + 5) * 24 : 52 + hash01(row * 11 + 5) * 62;
    const rightX = width - (compact ? 28 + hash01(row * 11 + 6) * 24 : 52 + hash01(row * 11 + 6) * 62);
    const treeScale = compact ? 0.94 : 1.24;

    if (row % 2 === 0) {
      tryPlace(
        {
          kind: row % 4 === 0 ? 'acacia' : 'baobab',
          x: r(leftX),
          y: r(y + jitterL),
          scale: treeScale,
          flip: false,
          variant: row % 2,
        },
        compact ? 22 : 30,
        true,
        true,
      );
      tryPlace(
        {
          kind: row % 4 === 0 ? 'baobab' : 'acacia',
          x: r(rightX),
          y: r(y + jitterR + 48),
          scale: treeScale,
          flip: true,
          variant: (row + 1) % 2,
        },
        compact ? 22 : 30,
        true,
        true,
      );
    } else {
      tryPlace(
        {
          kind: 'acacia',
          x: r(rightX),
          y: r(y + jitterR),
          scale: treeScale,
          flip: true,
          variant: row % 2,
        },
        compact ? 22 : 30,
        true,
        true,
      );
      tryPlace(
        {
          kind: 'scrubBush',
          x: r(leftX + (compact ? 6 : 22)),
          y: r(y + jitterL + 28),
          scale: compact ? 0.92 : 1.15,
          flip: false,
          variant: row % 2,
        },
        compact ? 14 : 18,
        true,
        true,
      );
    }
  }

  // 4. Per-node basking lizard rocks, golden dry grass tufts, African scrub bushes & thorn shrubs
  nodes.forEach((n, idx) => {
    const outerSide = n.bank === 'right' ? 1 : -1;
    const outerX = clamp(
      n.x + outerSide * (compact ? 74 : 230),
      compact ? 24 : 46,
      width - (compact ? 24 : 46),
    );

    if (idx % 3 === 0) {
      // Lizard sunning on warm sandstone rock near clearing (signature detail from reference)
      tryPlace(
        {
          kind: 'lizardRock',
          x: r(clamp(n.x + outerSide * (compact ? 58 : 172), 26, width - 26)),
          y: r(n.y + 44),
          scale: compact ? 0.94 : 1.08,
          flip: outerSide < 0,
        },
        14,
      );
    } else if (idx % 3 === 1) {
      tryPlace(
        {
          kind: 'scrubBush',
          x: r(outerX),
          y: r(n.y + (compact ? 18 : 42)),
          scale: compact ? 0.92 : 1.14,
          flip: outerSide > 0,
          variant: idx % 2,
        },
        15,
      );
    } else {
      tryPlace(
        {
          kind: 'thornBush',
          x: r(outerX),
          y: r(n.y - (compact ? 16 : 36)),
          scale: compact ? 0.9 : 1.1,
          flip: outerSide < 0,
          variant: idx % 2,
        },
        14,
      );
    }

    // Golden dry savanna grass tufts on sand banks
    const grassX = clamp(n.x + outerSide * (compact ? 42 : 52), 22, width - 22);
    tryPlace(
      {
        kind: 'dryGrass',
        x: r(grassX),
        y: r(n.y + 26),
        scale: compact ? 0.92 : 1.06,
        flip: idx % 2 === 1,
        variant: idx % 3,
      },
      9,
    );

    // Opposite-bank pebble / dry grass beside creek rim
    const shoreSide = n.bank === 'right' ? -1 : 1;
    const shoreX = clamp(n.x + shoreSide * (compact ? 46 : 54), 22, width - 22);
    tryPlace(
      {
        kind: idx % 2 === 0 ? 'dryGrass' : 'sandStone',
        x: r(shoreX),
        y: r(n.y + 18),
        scale: compact ? 0.86 : 1.0,
        flip: shoreSide < 0,
        variant: idx % 2,
      },
      8,
    );

    // Subtle tiny wildflowers beside cleared/active sand mound
    const edgeGrassX = clamp(outerSide > 0 ? width - (compact ? 32 : 58) : (compact ? 32 : 58), 20, width - 20);
    if (idx % 2 === 0) {
      tryPlace(
        {
          kind: idx % 4 === 0 ? 'scrubBush' : 'dryGrass',
          x: r(edgeGrassX),
          y: r(n.y + 42),
          scale: compact ? 0.9 : 1.08,
          flip: outerSide > 0,
          variant: idx % 2,
        },
        11,
      );
    }
  });

  // 5. Scrub & grass near stone ford approaches and unit separators
  crossings.forEach((c, ci) => {
    const dir = c.fromBank === 'right' ? 1 : -1;
    const fx = clamp(c.x + dir * (compact ? 44 : 56), 20, width - 20);
    if (distanceToRiver(fx, c.y + 14, riverDense) > riverHalfWidth + 8) {
      props.push({
        kind: 'dryGrass',
        x: r(fx),
        y: r(c.y + 14),
        scale: compact ? 0.9 : 1.04,
        variant: ci % 3,
      });
    }
  });

  seps.forEach((sep, si) => {
    const leftX = compact ? 34 : 78;
    const rightX = width - (compact ? 34 : 78);
    if (sep.castSide !== 'left') {
      tryPlace({ kind: si % 2 === 0 ? 'dryGrass' : 'scrubBush', x: leftX, y: sep.y + 22, scale: compact ? 0.9 : 1.1 }, 13);
    }
    if (sep.castSide !== 'right') {
      tryPlace({ kind: si % 2 === 0 ? 'acacia' : 'thornBush', x: rightX, y: sep.y + 20, scale: compact ? 0.88 : 1.14, flip: true }, 16);
    }
  });

  // 6. Anchor bottom-right corner with an African scrub bush / dry savanna grass (explicitly never cacti)
  const tailY = Math.max(80, maxY - 48);
  const brX = width - (compact ? 46 : 74);
  if (!tryPlace({ kind: 'scrubBush', x: r(brX), y: r(tailY), scale: compact ? 0.96 : 1.12, flip: true, variant: 0 }, 12)) {
    props.push({ kind: 'dryGrass', x: r(brX), y: r(tailY), scale: compact ? 0.95 : 1.1, variant: 0 });
  }

  return props;
}

/** Builds desert creek pebbles and crystalline water-glint sparkles (no tropical lilypads). */
export function buildSavannaRiverFeatures(
  nodes: readonly JungleNodeSpot[],
  width: number,
  height: number,
  riverPtsOverride?: readonly Point2D[],
): RiverFeature[] {
  if (!nodes.length || width <= 0 || height <= 0) return [];
  const compact = width <= 520;
  const riverPts = riverPtsOverride ?? computeRiverPoints(nodes, width, height, 'savanna');
  const crossings = findRiverCrossings(nodes, riverPts);
  const features: RiverFeature[] = [];

  for (let i = 0; i < riverPts.length - 1; i++) {
    const a = riverPts[i]!;
    const b = riverPts[i + 1]!;
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    if (cy < 28 || cy > height - 28) continue;
    if (crossings.some((cr) => Math.hypot(cx - cr.x, cy - cr.y) < 42)) continue;

    if (i % 3 === 0) {
      features.push({
        kind: 'glint',
        x: r(cx + (hash01(i * 11 + 2) - 0.5) * (compact ? 8 : 12)),
        y: r(cy),
        scale: compact ? 0.88 : 1.0,
        rotation: 0,
      });
    } else if (i % 3 === 1) {
      features.push({
        kind: 'pebble',
        x: r(cx + (i % 2 === 0 ? -1 : 1) * (compact ? 9 : 13)),
        y: r(cy + 6),
        scale: compact ? 0.8 : 0.95,
        rotation: 0,
      });
    }
  }
  return features;
}

/** Samples the river centerline X coordinate at vertical position y. */
function sampleRiverXAtY(riverPts: readonly Point2D[], y: number, fallbackX: number): number {
  for (let i = 0; i < riverPts.length - 1; i++) {
    const a = riverPts[i]!;
    const b = riverPts[i + 1]!;
    if ((a.y <= y && b.y >= y) || (b.y <= y && a.y >= y)) {
      const span = b.y - a.y || 1;
      const t = (y - a.y) / span;
      return r(a.x + (b.x - a.x) * t);
    }
  }
  return fallbackX;
}

/** Computes signpost spot on the clear riverbank along the biome boundary strip. */
export function computeTransitionSignSpot(
  riverPts: readonly Point2D[],
  width: number,
  transitionStartY: number,
  transitionHeight: number,
  riverHalfWidth: number,
): TransitionSignSpot {
  const compact = width <= 520;
  const y = r(transitionStartY + Math.min(118, transitionHeight * 0.28));
  const riverX = sampleRiverXAtY(riverPts, y, width / 2);
  const placeOnRight = riverX <= width * 0.54;
  const xOffset = riverHalfWidth + (compact ? 64 : 88);
  const rawX = placeOnRight ? riverX + xOffset : riverX - xOffset;
  const x = r(
    placeOnRight
      ? clamp(rawX, width * 0.54, width - (compact ? 74 : 104))
      : clamp(rawX, compact ? 74 : 104, width * 0.46),
  );
  return { x, y, pointRight: placeOnRight };
}

/** Builds incoming next-biome flora & props fading in cleanly across the transition strip. */
function buildTransitionIncomingProps(params: {
  nextBiome: PathBiome;
  startY: number;
  endY: number;
  width: number;
  riverDense: readonly Point2D[];
  riverHalfWidth: number;
  nodes: readonly JungleNodeSpot[];
  signpost: TransitionSignSpot;
  existingProps: readonly BankProp[];
}): BankProp[] {
  const { nextBiome, startY, endY, width, riverDense, riverHalfWidth, nodes, signpost, existingProps } = params;
  const span = Math.max(120, endY - startY);
  const compact = width <= 520;
  const out: BankProp[] = [];
  const placed: Array<{ x: number; y: number; r: number }> = existingProps
    .filter((p) => p.y >= startY - 40 && p.kind !== 'grassPatch' && p.kind !== 'crackedEarth' && p.kind !== 'sandHollow')
    .map((p) => ({ x: p.x, y: p.y, r: 16 }));

  const opacityAtY = (y: number): number => {
    const t = clamp((y - (startY + 24)) / (span * 0.44), 0.28, 1);
    return Math.round(t * 100) / 100;
  };

  const canPlace = (x: number, y: number, radius: number, allowEdgeBleed = false): boolean => {
    const minX = allowEdgeBleed ? -6 : 16;
    const maxX = allowEdgeBleed ? width + 6 : width - 16;
    if (x < minX || x > maxX || y < startY + 18 || y > endY - 18) return false;
    if (distanceToRiver(x, y, riverDense) < riverHalfWidth + radius * 0.7 + 8) return false;
    if (Math.abs(x - width / 2) < 118 + radius && y > endY - 72) return false;
    for (const n of nodes) {
      if (Math.hypot(x - n.x, y - n.y) < 46 + radius) return false;
    }
    for (const p of placed) {
      if (Math.hypot(x - p.x, y - p.y) < p.r + radius) return false;
    }
    return true;
  };

  const tryAdd = (prop: BankProp, radius: number, allowEdgeBleed = false) => {
    if (!canPlace(prop.x, prop.y, radius, allowEdgeBleed)) return false;
    placed.push({ x: prop.x, y: prop.y, r: radius });
    out.push({ ...prop, biome: nextBiome, opacity: prop.opacity ?? opacityAtY(prop.y) });
    return true;
  };

  if (nextBiome === 'savanna') {
    // Ground texture details in lower transition sands
    const groundRows = [startY + span * 0.38, startY + span * 0.64, startY + span * 0.84];
    groundRows.forEach((gy, gi) => {
      const y = r(gy);
      const lx = r(compact ? 42 + (gi % 2) * 34 : 92 + (gi % 2) * 76);
      const rx = r(width - (compact ? 42 + ((gi + 1) % 2) * 34 : 92 + ((gi + 1) % 2) * 76));
      const op = opacityAtY(y);
      if (distanceToRiver(lx, y, riverDense) > riverHalfWidth + 20) {
        out.push({ kind: gi % 2 === 0 ? 'sandHollow' : 'crackedEarth', x: lx, y, scale: compact ? 0.88 : 1.04, biome: 'savanna', opacity: op, variant: gi % 2 });
      }
      if (distanceToRiver(rx, y + 16, riverDense) > riverHalfWidth + 20) {
        out.push({ kind: gi % 2 === 0 ? 'crackedEarth' : 'sandHollow', x: rx, y: r(y + 16), scale: compact ? 0.88 : 1.04, flip: true, biome: 'savanna', opacity: op, variant: (gi + 1) % 2 });
      }
    });

    // Edge sandstone cliffs anchoring savanna emergence
    tryAdd({ kind: 'cliff', x: width, y: r(startY + span * 0.42), scale: compact ? 0.84 : 1.1, flip: true, variant: 0 }, compact ? 24 : 34, true);
    tryAdd({ kind: 'cliff', x: 0, y: r(startY + span * 0.72), scale: compact ? 0.86 : 1.12, flip: false, variant: 1 }, compact ? 24 : 34, true);

    // Umbrella acacias, baobabs, cacti, and sculpted termite mounds fading in across the transition strip
    const candidates: Array<{ prop: BankProp; radius: number; edge?: boolean }> = [
      { prop: { kind: 'cactus', x: r(signpost.x), y: r(signpost.y), scale: compact ? 0.94 : 1.1, variant: 0 }, radius: compact ? 15 : 19 },
      { prop: { kind: 'acacia', x: r(compact ? 58 : 138), y: r(startY + span * 0.24), scale: compact ? 0.9 : 1.18, variant: 0 }, radius: compact ? 22 : 28 },
      { prop: { kind: 'termiteMound', x: r(width - (compact ? 52 : 124)), y: r(startY + span * 0.56), scale: compact ? 0.92 : 1.12, flip: true, variant: 0 }, radius: compact ? 18 : 24 },
      { prop: { kind: 'acacia', x: r(width - (compact ? 64 : 156)), y: r(startY + span * 0.74), scale: compact ? 0.94 : 1.22, flip: true, variant: 1 }, radius: compact ? 22 : 28 },
      { prop: { kind: 'baobab', x: r(compact ? 66 : 158), y: r(startY + span * 0.62), scale: compact ? 0.9 : 1.14, variant: 1 }, radius: compact ? 22 : 28 },
      { prop: { kind: 'termiteMound', x: r(compact ? 74 : 196), y: r(startY + span * 0.86), scale: compact ? 0.88 : 1.05, variant: 1 }, radius: compact ? 16 : 22 },
      { prop: { kind: 'lizardRock', x: r(width - (compact ? 56 : 184)), y: r(startY + span * 0.36), scale: compact ? 0.9 : 1.06, flip: true }, radius: 14 },
      { prop: { kind: 'scrubBush', x: r(compact ? 38 : 82), y: r(startY + span * 0.44), scale: compact ? 0.88 : 1.08, variant: 0 }, radius: 14, edge: true },
      { prop: { kind: 'scrubBush', x: r(width - (compact ? 40 : 88)), y: r(startY + span * 0.86), scale: compact ? 0.9 : 1.1, flip: true, variant: 1 }, radius: 14, edge: true },
      { prop: { kind: 'dryGrass', x: r(compact ? 94 : 238), y: r(startY + span * 0.34), scale: compact ? 0.9 : 1.05, variant: 0 }, radius: 8 },
      { prop: { kind: 'dryGrass', x: r(width - (compact ? 86 : 224)), y: r(startY + span * 0.64), scale: compact ? 0.92 : 1.08, flip: true, variant: 1 }, radius: 8 },
      { prop: { kind: 'sandStone', x: r(signpost.x + (signpost.pointRight ? -38 : 38)), y: r(startY + span * 0.50), scale: compact ? 0.86 : 1.0 }, radius: 8 },
      { prop: { kind: 'dryGrass', x: r(compact ? 48 : 112), y: r(startY + span * 0.80), scale: compact ? 0.9 : 1.04, variant: 2 }, radius: 8 },
    ];
    for (const c of candidates) {
      tryAdd(c.prop, c.radius, c.edge);
    }
  } else {
    const candidates: Array<{ prop: BankProp; radius: number; edge?: boolean }> = [
      { prop: { kind: 'tree', x: r(compact ? 48 : 118), y: r(startY + span * 0.48), scale: compact ? 0.92 : 1.24, hasBird: true }, radius: compact ? 20 : 28, edge: true },
      { prop: { kind: 'berryBush', x: r(width - (compact ? 48 : 118)), y: r(startY + span * 0.44), scale: compact ? 0.9 : 1.18, flip: true }, radius: 18, edge: true },
      { prop: { kind: 'fern', x: r(compact ? 64 : 186), y: r(startY + span * 0.72), scale: compact ? 0.92 : 1.2 }, radius: 15 },
      { prop: { kind: 'mushrooms', x: r(width - (compact ? 64 : 168)), y: r(startY + span * 0.68), scale: compact ? 0.9 : 1.1 }, radius: 10 },
      { prop: { kind: 'wildflowers', x: r(compact ? 88 : 228), y: r(startY + span * 0.82), scale: 1, variant: 1 }, radius: 6 },
    ];
    for (const c of candidates) {
      tryAdd(c.prop, c.radius, c.edge);
    }
  }

  return out;
}

const riverSceneCache = new Map<string, { key: string; scene: RiverSceneData }>();

export function clearRiverSceneCache(): void {
  riverSceneCache.clear();
}

/**
 * Computes and caches the continuous biome & river scene across all units of a course.
 * Cache is keyed by courseSlug and invalidates cleanly if biome, dimensions, or node coordinates change.
 */
export function buildRiverScene(params: {
  courseSlug: string;
  biome?: PathBiome;
  nextBiome?: PathBiome | null;
  transitionHeight?: number;
  startAtCenter?: boolean;
  endAtCenter?: boolean;
  naturalHeadwater?: boolean;
  terminusY?: number;
  vitalityStops?: readonly { y: number; v: number }[];
  nodes: readonly JungleNodeSpot[];
  seps: readonly JungleSepSpot[];
  width: number;
  height: number;
  riverHalfWidth: number;
}): RiverSceneData | null {
  const {
    courseSlug,
    biome = 'jungle',
    nextBiome = null,
    transitionHeight = 0,
    startAtCenter = false,
    endAtCenter = false,
    naturalHeadwater = false,
    terminusY,
    vitalityStops,
    nodes,
    seps,
    width,
    height,
    riverHalfWidth,
  } = params;
  if (!nodes.length || width <= 0 || height <= 0) return null;

  const isCompact = width <= 520;
  const hasTransition = Boolean(nextBiome && nextBiome !== biome && transitionHeight > 0);
  const lastNodeY = nodes[nodes.length - 1]!.y;
  const effTransH = hasTransition ? Math.min(transitionHeight, Math.max(0, height - lastNodeY - 40)) : 0;
  const transitionStartY = hasTransition && effTransH >= 120 ? height - effTransH : undefined;
  const useNaturalHead = naturalHeadwater && !startAtCenter;
  const effTermY =
    !endAtCenter && transitionStartY === undefined && terminusY !== undefined && terminusY > lastNodeY + 38
      ? Math.round(terminusY * 10) / 10
      : undefined;

  const vitSig = vitalityStops?.map((s) => `${Math.round(s.y)}:${Math.round(s.v * 20)}`).join(',') ?? '';
  const sig = `${biome}->${nextBiome ?? ''}:${effTransH}:${startAtCenter ? 1 : 0}${endAtCenter ? 1 : 0}:${useNaturalHead ? 1 : 0}:${effTermY ?? ''}:${vitSig}|${width}x${height}:${riverHalfWidth}|${nodes.map((n) => `${n.id}@${n.x},${n.y},${n.done ? 1 : 0}`).join(';')}|${seps.map((s) => `${s.id}@${s.x ?? ''},${s.y},${s.crossingY ?? ''}`).join(';')}`;
  const hit = riverSceneCache.get(courseSlug);
  if (hit && hit.key === sig) {
    return hit.scene;
  }

  const vitalityAtY = vitalityStops && vitalityStops.length > 0
    ? (y: number): number => {
        if (y <= vitalityStops[0]!.y) return vitalityStops[0]!.v;
        const lastS = vitalityStops[vitalityStops.length - 1]!;
        if (y >= lastS.y) return lastS.v;
        for (let k = 0; k < vitalityStops.length - 1; k++) {
          const a = vitalityStops[k]!;
          const b = vitalityStops[k + 1]!;
          if (y >= a.y && y <= b.y) {
            const span = b.y - a.y || 1;
            const t = (y - a.y) / span;
            return a.v + (b.v - a.v) * t;
          }
        }
        return 0;
      }
    : undefined;

  const riverPts = computeRiverPoints(nodes, width, height, biome, transitionStartY, seps, {
    startAtCenter,
    endAtCenter,
    naturalHeadwater: useNaturalHead,
    ...(effTermY !== undefined ? { terminusY: effTermY } : {}),
  });
  const riverPath = buildSmoothSvgPath(riverPts, 0.45);
  const crossings = findRiverCrossings(nodes, riverPts, seps);

  const headPt = useNaturalHead && riverPts.length >= 2 ? riverPts[0]! : undefined;
  const headwater: RiverEndpoint | undefined = headPt
    ? {
        x: headPt.x,
        y: headPt.y,
        rx: isCompact ? 15 : 19,
        ry: isCompact ? 11 : 14,
      }
    : undefined;

  const tailPt = effTermY !== undefined && riverPts.length >= 2 ? riverPts[riverPts.length - 1]! : undefined;
  const terminus: RiverEndpoint | undefined = tailPt
    ? {
        x: tailPt.x,
        y: tailPt.y,
        rx: isCompact ? 30 : 40,
        ry: isCompact ? 18 : 23,
      }
    : undefined;

  const banks = buildBankPolygons(riverPts, width, height, riverHalfWidth, biome, {
    startAtCenter,
    endAtCenter,
    nodes,
    crossings,
    ...(headwater ? { headwater } : {}),
    ...(terminus ? { terminus } : {}),
    ...(vitalityAtY ? { vitalityAtY } : {}),
  });
  const backwaters = computeRiverBackwaters(riverPts, banks, crossings, width, height, biome, riverHalfWidth);

  const propHeightCap = terminus ? Math.max(lastNodeY + 48, terminus.y - 12) : height;
  const minPropY = headwater ? headwater.y - 10 : 0;

  let props: BankProp[];
  let signpost: TransitionSignSpot | undefined;
  let riverFeatures: RiverFeature[];

  if (transitionStartY !== undefined && nextBiome) {
    const fadeCutoff = transitionStartY + Math.round(effTransH * 0.42);
    const baseProps =
      biome === 'savanna'
        ? buildSavannaProps(nodes, seps, width, fadeCutoff)
        : buildJungleProps(nodes, seps, width, fadeCutoff);
    const fadedBase: BankProp[] = baseProps
      .filter((p) => p.y <= fadeCutoff)
      .map((p) => {
        if (p.y <= transitionStartY - 18) return { ...p, biome };
        const span = Math.max(1, fadeCutoff - (transitionStartY - 18));
        const op = clamp(1 - ((p.y - (transitionStartY - 18)) / span) * 0.85, 0.15, 1);
        return { ...p, biome, opacity: Math.round(op * 100) / 100 };
      });

    signpost = computeTransitionSignSpot(riverPts, width, transitionStartY, effTransH, riverHalfWidth);
    const riverDense = samplePolyline(riverPts, 5);
    const incomingProps = buildTransitionIncomingProps({
      nextBiome,
      startY: transitionStartY,
      endY: height,
      width,
      riverDense,
      riverHalfWidth,
      nodes,
      signpost,
      existingProps: fadedBase,
    });
    props = [...fadedBase, ...incomingProps];

    const primaryRf =
      biome === 'savanna'
        ? buildSavannaRiverFeatures(nodes, width, height, riverPts)
        : buildRiverFeatures(nodes, width, height, riverPts);
    const nextRf =
      nextBiome === 'savanna'
        ? buildSavannaRiverFeatures(nodes, width, height, riverPts)
        : buildRiverFeatures(nodes, width, height, riverPts);
    riverFeatures = [
      ...primaryRf.filter((rf) => rf.y < transitionStartY + 36).map((rf) => ({ ...rf, biome })),
      ...nextRf.filter((rf) => rf.y >= transitionStartY + 36).map((rf) => ({ ...rf, biome: nextBiome })),
    ];
  } else {
    props = (
      biome === 'savanna'
        ? buildSavannaProps(nodes, seps, width, propHeightCap)
        : buildJungleProps(nodes, seps, width, propHeightCap)
    )
      .filter((p) => {
        if (headwater && p.y < minPropY && Math.abs(p.x - headwater.x) < headwater.rx + 28) return false;
        if (terminus && p.y > terminus.y - terminus.ry - 16 && Math.abs(p.x - terminus.x) < terminus.rx + 28) return false;
        return true;
      })
      .map((p) => ({ ...p, biome }));

    const rfUpperBound = terminus ? terminus.y - 8 : height;
    riverFeatures = (
      biome === 'savanna'
        ? buildSavannaRiverFeatures(nodes, width, rfUpperBound, riverPts)
        : buildRiverFeatures(nodes, width, rfUpperBound, riverPts)
    )
      .filter((rf) => (!headwater || rf.y > headwater.y + 8) && (!terminus || rf.y < terminus.y - 10))
      .map((rf) => ({ ...rf, biome }));
  }

  const fireflies = buildFireflies(nodes, width);
  if (transitionStartY !== undefined) {
    const tSpan = Math.max(120, height - transitionStartY);
    const ratios = [0.22, 0.48, 0.68, 0.84];
    ratios.forEach((ratio, idx) => {
      const side = idx % 2 === 0 ? 0.24 : 0.76;
      fireflies.push({
        x: clamp(Math.round(width * side + (idx - 1.5) * 18), 22, width - 22),
        y: r(transitionStartY + tSpan * ratio),
        r: 2.0 + (idx % 2) * 0.6,
        delay: Number(((idx * 1.3 + 0.6) % 5.4).toFixed(2)),
        duration: 4.8 + (idx % 2) * 0.8,
        warm: idx % 2 === 0,
      });
    });
  }

  const scene: RiverSceneData = {
    riverPts,
    riverPath,
    banks,
    crossings,
    props,
    riverFeatures,
    backwaters,
    fireflies,
    ...(headwater ? { headwater } : {}),
    ...(terminus ? { terminus } : {}),
    ...(signpost ? { signpost, transitionStartY } : {}),
  };
  riverSceneCache.set(courseSlug, { key: sig, scene });
  return scene;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function r(v: number): number {
  return Math.round(v * 10) / 10;
}

function lerpPt(a: Point2D, b: Point2D, t: number): Point2D {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** Evaluates a cubic Bezier curve at parameter t in [0, 1]. */
export function cubicBezierPoint(p0: Point2D, p1: Point2D, p2: Point2D, p3: Point2D, t: number): Point2D {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
    y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y,
  };
}

/** Exact De Casteljau subdivision of a cubic Bezier at t in [0, 1]. */
export function splitCubicBezier(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  t: number,
): { left: [Point2D, Point2D, Point2D, Point2D]; right: [Point2D, Point2D, Point2D, Point2D] } {
  const p01 = lerpPt(p0, p1, t);
  const p12 = lerpPt(p1, p2, t);
  const p23 = lerpPt(p2, p3, t);
  const p012 = lerpPt(p01, p12, t);
  const p123 = lerpPt(p12, p23, t);
  const p0123 = lerpPt(p012, p123, t);
  return {
    left: [p0, p01, p012, p0123],
    right: [p0123, p123, p23, p3],
  };
}

function cubicToSvg([a, b, c, d]: readonly [Point2D, Point2D, Point2D, Point2D]): string {
  return `M ${r(a.x)} ${r(a.y)} C ${r(b.x)} ${r(b.y)}, ${r(c.x)} ${r(c.y)}, ${r(d.x)} ${r(d.y)}`;
}

/**
 * Computes the trail-aligned position (and optional delayed crossing Y when switching banks)
 * for a unit wooden signpost between prevNode and nextNode.
 */
export function computeUnitSignpostSpot(
  prevNode: Pick<JungleNodeSpot, 'x' | 'y' | 'bank'>,
  nextNode: Pick<JungleNodeSpot, 'x' | 'y' | 'bank'>,
  sepRect?: { yTop: number; yBot: number },
  sceneWidth?: number,
): { x: number; y: number; crossingY?: number } {
  if (prevNode.bank !== nextNode.bank) {
    const bankInset = sceneWidth !== undefined && sceneWidth <= 520 ? 12 : 18;
    const rawX = prevNode.bank === 'left' ? prevNode.x - bankInset : prevNode.x + bankInset;
    const x = sceneWidth !== undefined ? clamp(r(rawX), 86, sceneWidth - 86) : r(rawX);
    const y = sepRect ? r(sepRect.yTop + 36) : r(prevNode.y + Math.min(82, (nextNode.y - prevNode.y) * 0.38));
    const crossingY = sepRect ? r(sepRect.yBot - 22) : r(prevNode.y + (nextNode.y - prevNode.y) * 0.68);
    return { x, y, crossingY };
  }

  const targetY = sepRect ? (sepRect.yTop + sepRect.yBot) / 2 : (prevNode.y + nextNode.y) / 2;
  const midY = (prevNode.y + nextNode.y) / 2;
  const p0: Point2D = { x: prevNode.x, y: prevNode.y };
  const p1: Point2D = { x: prevNode.x, y: midY };
  const p2: Point2D = { x: nextNode.x, y: midY };
  const p3: Point2D = { x: nextNode.x, y: nextNode.y };

  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (cubicBezierPoint(p0, p1, p2, p3, mid).y < targetY) lo = mid;
    else hi = mid;
  }
  const pt = cubicBezierPoint(p0, p1, p2, p3, (lo + hi) / 2);
  return { x: r(pt.x), y: r(pt.y) };
}

/**
 * Builds the upper and lower trail SVG paths across a unit boundary so the trail
 * stops cleanly just before the wooden signpost plank and resumes just below its post base.
 */
export function buildBoundaryTrailSegments(
  prevNode: Pick<JungleNodeSpot, 'x' | 'y' | 'bank'>,
  nextNode: Pick<JungleNodeSpot, 'x' | 'y' | 'bank'>,
  sign: { x: number; y: number; crossingY?: number },
  crossingX?: number,
): { beforePath: string; afterPath: string } {
  const TOP_GAP = 25;
  const BOT_GAP = 36;
  const HALF_W = 80;

  if (prevNode.bank !== nextNode.bank) {
    const yEnter = sign.y - TOP_GAP;
    const yExit = sign.y + BOT_GAP;
    const mid1 = (prevNode.y + yEnter) / 2;
    const beforePath =
      yEnter > prevNode.y + 8
        ? `M ${r(prevNode.x)} ${r(prevNode.y)} C ${r(prevNode.x)} ${r(mid1)}, ${r(sign.x)} ${r(mid1)}, ${r(sign.x)} ${r(yEnter)}`
        : '';

    const crossY = sign.crossingY ?? (yExit + nextNode.y) / 2;
    const cx = crossingX ?? (prevNode.x + nextNode.x) / 2;
    const dx = nextNode.x - sign.x;
    const dy = nextNode.y - yExit;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const d1 = Math.hypot(cx - sign.x, crossY - yExit) * 0.34;
    const d2 = Math.hypot(nextNode.x - cx, nextNode.y - crossY) * 0.34;

    const p1: Point2D = { x: sign.x, y: yExit + (crossY - yExit) * 0.45 };
    const p2: Point2D = { x: cx - ux * d1, y: crossY - uy * d1 };
    const ford: Point2D = { x: cx, y: crossY };
    const q1: Point2D = { x: cx + ux * d2, y: crossY + uy * d2 };
    const q2: Point2D = { x: nextNode.x, y: crossY + (nextNode.y - crossY) * 0.55 };

    const afterPath =
      nextNode.y > yExit + 12
        ? `M ${r(sign.x)} ${r(yExit)} C ${r(p1.x)} ${r(p1.y)}, ${r(p2.x)} ${r(p2.y)}, ${r(ford.x)} ${r(ford.y)} C ${r(q1.x)} ${r(q1.y)}, ${r(q2.x)} ${r(q2.y)}, ${r(nextNode.x)} ${r(nextNode.y)}`
        : '';
    return { beforePath, afterPath };
  }

  const midY = (prevNode.y + nextNode.y) / 2;
  const p0: Point2D = { x: prevNode.x, y: prevNode.y };
  const p1: Point2D = { x: prevNode.x, y: midY };
  const p2: Point2D = { x: nextNode.x, y: midY };
  const p3: Point2D = { x: nextNode.x, y: nextNode.y };

  const inSignBox = (pt: Point2D) =>
    Math.abs(pt.x - sign.x) <= HALF_W && pt.y >= sign.y - TOP_GAP && pt.y <= sign.y + BOT_GAP;

  const STEPS = 320;
  let tEnter = -1;
  let tExit = -1;
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    if (inSignBox(cubicBezierPoint(p0, p1, p2, p3, t))) {
      if (tEnter < 0) tEnter = t;
      tExit = t;
    }
  }

  if (tEnter < 0) {
    return { beforePath: cubicToSvg([p0, p1, p2, p3]), afterPath: '' };
  }

  const beforePath = tEnter > 0.02 ? cubicToSvg(splitCubicBezier(p0, p1, p2, p3, tEnter).left) : '';
  const afterPath = tExit < 0.98 ? cubicToSvg(splitCubicBezier(p0, p1, p2, p3, tExit).right) : '';
  return { beforePath, afterPath };
}

/** Splits a section title into balanced lines fitting inside a 140-156px wooden plank. */
export function wrapUnitSignLines(title: string, maxCharsPerLine = 22): string[] {
  const clean = title.trim().replace(/\s+/g, ' ');
  if (!clean) return [];
  if (clean.length <= maxCharsPerLine) return [clean];

  const words = clean.split(' ');
  if (words.length === 1) return [clean];

  let bestSplit = 1;
  let bestMax = Infinity;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ');
    const b = words.slice(i).join(' ');
    const mx = Math.max(a.length, b.length);
    const diff = Math.abs(a.length - b.length);
    if (mx < bestMax || (mx === bestMax && diff < bestDiff)) {
      bestMax = mx;
      bestDiff = diff;
      bestSplit = i;
    }
  }
  if (bestMax <= maxCharsPerLine) {
    return [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')];
  }

  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxCharsPerLine) {
      cur += ` ${w}`;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > 3) {
    const head = lines.slice(0, 2);
    head.push(lines.slice(2).join(' '));
    return head;
  }
  return lines;
}




