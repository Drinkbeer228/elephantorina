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
  | 'sandStone'
  | 'saltLick'
  | 'sedgeClump'
  | 'moistGrass'
  | 'softEarth';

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
  zoneId?: string;
  zoneWeight?: number;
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
  /** Необязательный владелец раздела (курс) для контракта границ чанков и атмосферы. */
  courseSlug?: string;
  /** Необязательный собственный биом раздела до склейки `mergeAdjacentBiomeBands`. */
  biome?: PathBiome;
}

export const SAVANNA_ZONE2_ID = 'unit:slon-2';
export const SAVANNA_ZONE3_ID = 'unit:slon-3';
export const SAVANNA_ZONE4_ID = 'unit:slon-4';
export const SAVANNA_ZONE5_ID = 'unit:slon-5';
export const SAVANNA_ZONE6_ID = 'unit:slon-6';
export const SAVANNA_ZONE7_ID = 'unit:slon-7';
export const SAVANNA_ZONE8_ID = 'unit:slon-8';
export const SAVANNA_ZONE9_ID = 'unit:slon-9';

export function findUnitBand(
  units: readonly JungleUnitBand[] | undefined,
  unitId: string,
): JungleUnitBand | null {
  if (!units || units.length === 0) return null;
  return units.find((u) => u.id === unitId) ?? null;
}

/** Smooth 0..1 weight inside a unit band with gradual entry/exit feathering at unit transitions. */
export function zoneWeightAtY(
  y: number,
  band: Pick<JungleUnitBand, 'yStart' | 'yEnd'>,
  preFeatherPx = 110,
  postFeatherPx = 120,
): number {
  if (band.yEnd <= band.yStart) return 0;
  const entryStart = band.yStart - 24;
  const entryEnd = band.yStart + preFeatherPx;
  const exitStart = band.yEnd - Math.min(postFeatherPx * 0.65, (band.yEnd - band.yStart) * 0.25);
  const exitEnd = band.yEnd + postFeatherPx;

  if (y <= entryStart || y >= exitEnd) return 0;
  const smooth = (t: number) => {
    const c = clamp(t, 0, 1);
    return Math.round(c * c * (3 - 2 * c) * 1000) / 1000;
  };
  let w = 1;
  if (y < entryEnd) {
    w = Math.min(w, smooth((y - entryStart) / Math.max(1, entryEnd - entryStart)));
  }
  if (y > exitStart) {
    w = Math.min(w, smooth((exitEnd - y) / Math.max(1, exitEnd - exitStart)));
  }
  return w;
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

  const leftCurve = buildSmoothSvgPath(leftPathPts, 0.36);
  const rightCurve = buildSmoothSvgPath(rightPathPts, 0.36);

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

  // Continuous closed shoreline contour around bounded river (avoid duplicate endpoint vertices at cap).
  // Subdivided Catmull-Rom polyline matches the cubic curve cleanly while avoiding O(N^2) Skia stroke stalls.
  let shoreContourPath: string | undefined;
  if (head || term) {
    const smoothLeft = samplePolyline(leftPathPts, 2);
    const smoothRight = samplePolyline(rightPathPts, 2);
    const rightInner = smoothRight.slice(head ? 1 : 0, term ? -1 : undefined).reverse();
    const loopPts = [...smoothLeft, ...rightInner];
    if (loopPts.length >= 4) {
      shoreContourPath = `M ${r(loopPts[0]!.x)} ${r(loopPts[0]!.y)} ${loopPts
        .slice(1)
        .map((pt) => `L ${r(pt.x)} ${r(pt.y)}`)
        .join(' ')} Z`;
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

/**
 * Strict mobile-aware clearance check for thematic savanna zone props:
 * protects nodes, mobile below-node `.node-tag` boxes, companion cast slots,
 * unit separator pills, river water, crossings, and trail/obstacle midpoints.
 */
export function isZonePropClear(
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
  if (!isPropClear(x, y, radius, nodes, seps, crossings, riverDense, riverHalfWidth, width, allowEdgeBleed)) {
    return false;
  }
  const compact = width <= 520;
  // Slightly wider river bank clearance on mobile so rocks/mounds stay grounded on dry earth
  if (distanceToRiver(x, y, riverDense) < riverHalfWidth + radius * 0.72 + 7) {
    return false;
  }

  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    // Protect actual `.jungle-scene .cast-slot` hitbox (`right/left: calc(100% + 60px)`, ~84x86px)
    if (n.hasCast && n.castSide) {
      const castCenterX = n.castSide === 'left' ? n.x - (compact ? 140 : 148) : n.x + (compact ? 140 : 148);
      if (
        Math.abs(x - castCenterX) < (compact ? 50 : 54) + Math.max(20, radius * 0.95) &&
        Math.abs(y - n.y) < 48 + Math.max(16, radius * 0.8)
      ) {
        return false;
      }
    }
    // Mobile `.node-tag` hangs directly below each node with bank-dependent X bias
    if (compact) {
      const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
      const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
      const padX = Math.max(25, radius * 1.15);
      const padY = Math.max(14, radius * 0.65);
      if (
        x >= tagLeft - padX &&
        x <= tagRight + padX &&
        y >= n.y + 16 - padY &&
        y <= n.y + 94 + padY
      ) {
        return false;
      }
    }
    // Protect vertical trail & obstacle corridor between consecutive nodes in the same unit
    if (i + 1 < nodes.length) {
      const next = nodes[i + 1]!;
      const dySpan = next.y - n.y;
      if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
        const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
        const obsY = (n.y + next.y) / 2;
        if (Math.abs(x - obsX) < 58 + radius * 0.48 && Math.abs(y - obsY) < 30 + radius * 0.52) {
          return false;
        }
      }
    }
  }

  // Protect centered `h2.unit-sep-pill` banners
  for (const sep of seps) {
    if (Math.abs(x - width / 2) < 154 + radius * 0.45 && Math.abs(y - sep.y) < 38 + radius * 0.5) {
      return false;
    }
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
 * Builds Zone 2 («Этап 2. Тело и чувства» / `unit:slon-2`) natural landmarks and terrain props:
 * sun-warmed granite kopje outcrops (primary landmark) with shady vegetation pockets,
 * flat basking granite slabs, small termite mounds, cracked clay soil, and granite scree.
 */
export function buildSavannaZone2Props(params: {
  unit2: JungleUnitBand;
  nodes: readonly JungleNodeSpot[];
  seps: readonly JungleSepSpot[];
  crossings: readonly RiverCrossing[];
  riverDense: readonly Point2D[];
  riverHalfWidth: number;
  width: number;
  compact: boolean;
}): BankProp[] {
  const { unit2, nodes, seps, crossings, riverDense, riverHalfWidth, width, compact } = params;
  const span = unit2.yEnd - unit2.yStart;
  if (span < 120 || width <= 0) return [];

  const zoneProps: BankProp[] = [];
  const placedZone: Array<{ x: number; y: number; r: number; isKopje?: boolean }> = [];

  const isGroundClear = (x: number, y: number, radius: number): boolean => {
    if (x < 24 || x > width - 24) return false;
    if (distanceToRiver(x, y, riverDense) < riverHalfWidth + radius * 0.7 + 8) return false;
    for (const n of nodes) {
      if (Math.hypot(x - n.x, y - n.y) < 46 + radius * 0.5) return false;
      if (n.hasCast && n.castSide) {
        const castCenterX = n.castSide === 'left' ? n.x - (compact ? 140 : 148) : n.x + (compact ? 140 : 148);
        if (Math.abs(x - castCenterX) < 46 + radius * 0.5 && Math.abs(y - n.y) < 44 + radius * 0.5) {
          return false;
        }
      }
      if (compact && Math.abs(x - n.x) < 82 + radius * 0.5 && y >= n.y + 16 && y <= n.y + 94) {
        return false;
      }
    }
    for (const sep of seps) {
      if (Math.abs(x - width / 2) < 150 && Math.abs(y - sep.y) < 34) return false;
    }
    for (const c of crossings) {
      if (Math.hypot(x - c.x, y - c.y) < 40 + radius * 0.5) return false;
    }
    return true;
  };

  const tryPlaceZoneProp = (
    prop: BankProp,
    radius: number,
    allowEdgeBleed = false,
    parentKopjeIdx = -1,
  ): boolean => {
    if (!isZonePropClear(prop.x, prop.y, radius, nodes, seps, crossings, riverDense, riverHalfWidth, width, allowEdgeBleed)) {
      return false;
    }
    for (let i = 0; i < placedZone.length; i++) {
      const p = placedZone[i]!;
      const minDist = i === parentKopjeIdx ? Math.max(24, radius + 12) : p.r + radius;
      if (Math.hypot(prop.x - p.x, prop.y - p.y) < minDist) return false;
    }
    placedZone.push({ x: prop.x, y: prop.y, r: radius });
    zoneProps.push({ ...prop, biome: 'savanna', zoneId: SAVANNA_ZONE2_ID });
    return true;
  };

  // 1. Primary Landmarks: 3 sculpted granite kopje outcrops + shady pocket flora + talus cobbles
  const kopjeRatios = span > 950 ? [0.21, 0.51, 0.80] : [0.28, 0.72];
  const kopjeVariants = [2, 0, 1];
  const kopjeAnchors: Array<{ x: number; y: number; onRight: boolean; scale: number; placedIdx: number }> = [];

  kopjeRatios.forEach((ratio, ki) => {
    const baseY = unit2.yStart + span * ratio;
    const preferredRight = ki % 2 === 1;
    const kopjeScale = compact ? r(0.9 + (ki % 2) * 0.08) : r(1.12 + (ki % 2) * 0.08);
    const edgeInwardCenter = Math.round(28 * kopjeScale);
    const edgeInwardToe = Math.round(54 * kopjeScale);
    const dyAttempts = [0, -42, 42, -84, 84];
    const sideAttempts = [preferredRight, !preferredRight];

    let placedKopje = false;
    for (const onRight of sideAttempts) {
      if (placedKopje) break;
      for (const dy of dyAttempts) {
        const cy = r(clamp(baseY + dy, unit2.yStart + 108, unit2.yEnd - 96));
        const innerCenterX = onRight ? width - edgeInwardCenter : edgeInwardCenter;
        const innerToeX = onRight ? width - edgeInwardToe : edgeInwardToe;
        const clearCenter = isZonePropClear(innerCenterX, cy, 24, nodes, seps, crossings, riverDense, riverHalfWidth, width, true);
        const clearToe = isZonePropClear(innerToeX, cy, 13, nodes, seps, crossings, riverDense, riverHalfWidth, width, false);
        const farFromOtherKopjes = placedZone.every((p) => Math.hypot(innerCenterX - p.x, cy - p.y) >= p.r + 34);
        if (clearCenter && clearToe && farFromOtherKopjes) {
          const anchorX = onRight ? width : 0;
          const kopjePlacedIdx = placedZone.length;
          placedZone.push({ x: innerCenterX, y: cy, r: compact ? 30 : 42, isKopje: true });
          zoneProps.push({
            kind: 'cliff',
            x: anchorX,
            y: cy,
            scale: kopjeScale,
            flip: onRight,
            variant: kopjeVariants[ki % kopjeVariants.length]!,
            biome: 'savanna',
            zoneId: SAVANNA_ZONE2_ID,
            zoneWeight: 1,
          });
          kopjeAnchors.push({ x: innerCenterX, y: cy, onRight, scale: kopjeScale, placedIdx: kopjePlacedIdx });

          // Shady vegetation pocket hugging the lee skirt of the kopje
          const pocketDir = onRight ? -1 : 1;
          const bushX = r(clamp(anchorX + pocketDir * (compact ? 38 : 74), 22, width - 22));
          const acaciaX = r(clamp(anchorX + pocketDir * (compact ? 34 : 82), 22, width - 22));
          const shadeAttempts: Array<{ prop: BankProp; rad: number }> = [
            {
              prop: {
                kind: ki % 2 === 0 ? 'scrubBush' : 'acacia',
                x: ki % 2 === 0 ? bushX : acaciaX,
                y: r(cy + (ki % 2 === 0 ? 38 : -36)),
                scale: ki % 2 === 0 ? (compact ? 0.84 : 1.02) : (compact ? 0.68 : 0.86),
                flip: onRight,
                variant: ki % 3,
                zoneWeight: 1,
              },
              rad: ki % 2 === 0 ? 12 : 14,
            },
            {
              prop: {
                kind: 'scrubBush',
                x: bushX,
                y: r(cy - 38),
                scale: compact ? 0.78 : 0.96,
                flip: !onRight,
                variant: (ki + 1) % 3,
                zoneWeight: 1,
              },
              rad: 11,
            },
            {
              prop: {
                kind: 'thornBush',
                x: r(clamp(anchorX + pocketDir * (compact ? 32 : 64), 20, width - 20)),
                y: r(cy + 40),
                scale: compact ? 0.78 : 0.95,
                flip: onRight,
                zoneWeight: 1,
              },
              rad: 10,
            },
            {
              prop: {
                kind: 'thornBush',
                x: r(clamp(anchorX + pocketDir * (compact ? 30 : 60), 20, width - 20)),
                y: r(cy - 40),
                scale: compact ? 0.76 : 0.92,
                flip: !onRight,
                zoneWeight: 1,
              },
              rad: 10,
            },
          ];
          for (const attempt of shadeAttempts) {
            if (tryPlaceZoneProp(attempt.prop, attempt.rad, true, kopjePlacedIdx)) break;
          }

          // Granite talus cobbles & dry savanna grass at kopje foot
          const screeX = r(clamp(anchorX + pocketDir * (compact ? 50 : 90), 20, width - 20));
          tryPlaceZoneProp(
            {
              kind: 'sandStone',
              x: screeX,
              y: r(cy + 20),
              scale: compact ? 0.84 : 1.0,
              flip: onRight,
              variant: 1,
              zoneWeight: 1,
            },
            8,
            false,
            kopjePlacedIdx,
          );
          tryPlaceZoneProp(
            {
              kind: 'dryGrass',
              x: r(clamp(anchorX + pocketDir * (compact ? 30 : 58), 18, width - 18)),
              y: r(cy + 42),
              scale: compact ? 0.8 : 0.98,
              flip: !onRight,
              variant: ki % 3,
              zoneWeight: 1,
            },
            7,
            true,
            kopjePlacedIdx,
          );

          placedKopje = true;
          break;
        }
      }
    }
  });

  // 2. Warm sun-baked rock slabs & basking lizard stones along clear outer terraces
  const slabStep = compact ? 185 : 195;
  for (let row = 0, sy = unit2.yStart + 62; sy <= unit2.yEnd - 44; row++, sy += slabStep) {
    const w = zoneWeightAtY(sy, unit2, 110, 120);
    if (w < 0.28) continue;
    const trySides = row % 2 === 0 ? [1, -1] : [-1, 1];
    let placedSlab = false;
    for (const side of trySides) {
      if (placedSlab) break;
      const baseX = side > 0
        ? width - (compact ? 36 + hash01(row * 17 + 2) * 26 : 64 + hash01(row * 17 + 2) * 68)
        : (compact ? 36 + hash01(row * 17 + 1) * 26 : 64 + hash01(row * 17 + 1) * 68);
      for (const dy of [0, -28, 28, 52]) {
        const y = r(sy + dy);
        const effW = zoneWeightAtY(y, unit2, 110, 120);
        if (effW < 0.28) continue;
        const isLizard = row % 3 === 1 && effW > 0.72;
        if (
          tryPlaceZoneProp(
            {
              kind: 'lizardRock',
              x: r(baseX),
              y,
              scale: compact ? r(0.76 + effW * 0.14) : r(0.92 + effW * 0.14),
              flip: side < 0,
              variant: isLizard ? 0 : 1,
              opacity: effW < 0.96 ? r(0.42 + effW * 0.58) : undefined,
              zoneWeight: effW,
            },
            compact ? 17 : 22,
          )
        ) {
          placedSlab = true;
          break;
        }
      }
    }
  }

  // 3. Small sculptural termite mounds nestled on dry flanking benches
  const moundOffsets = span > 950 ? [0.34, 0.65, 0.87] : [0.44, 0.76];
  moundOffsets.forEach((ratio, mi) => {
    const baseY = unit2.yStart + span * ratio;
    const prefRight = mi % 2 === 0;
    for (const onRight of [prefRight, !prefRight]) {
      let placedMound = false;
      const mx = r(
        onRight
          ? width - (compact ? 38 + hash01(mi * 29 + 3) * 18 : 74 + hash01(mi * 29 + 3) * 44)
          : (compact ? 38 + hash01(mi * 29 + 5) * 18 : 74 + hash01(mi * 29 + 5) * 44),
      );
      for (const dy of [0, -34, 34, -64, 64]) {
        const my = r(clamp(baseY + dy, unit2.yStart + 92, unit2.yEnd - 78));
        const effW = zoneWeightAtY(my, unit2, 110, 120);
        if (effW < 0.45) continue;
        if (
          tryPlaceZoneProp(
            {
              kind: 'termiteMound',
              x: mx,
              y: my,
              scale: compact ? r(0.66 + (mi % 2) * 0.08) : r(0.84 + (mi % 2) * 0.1),
              flip: onRight,
              variant: mi % 2,
              opacity: effW < 0.96 ? r(0.45 + effW * 0.55) : undefined,
              zoneWeight: effW,
            },
            compact ? 16 : 22,
          )
        ) {
          placedMound = true;
          break;
        }
      }
      if (placedMound) break;
    }
  });

  // 4. Dry cracked clay earth & warm mineral hollows tapering across 1->2 and 2->3 boundaries
  const groundStep = compact ? 102 : 96;
  for (let row = 0, gy = unit2.yStart - 18; gy <= unit2.yEnd + 96; row++, gy += groundStep) {
    const w = zoneWeightAtY(gy, unit2, 110, 120);
    if (w < 0.12) continue;
    const lx = r(compact ? 44 + hash01(row * 19 + 1) * 58 : 96 + hash01(row * 19 + 1) * 140);
    const rx = r(width - (compact ? 44 + hash01(row * 19 + 2) * 58 : 96 + hash01(row * 19 + 2) * 140));
    const effOp = r(clamp(0.32 + w * 0.68, 0.2, 1));

    if (isGroundClear(lx, gy, 16)) {
      zoneProps.push({
        kind: row % 3 === 1 ? 'sandHollow' : 'crackedEarth',
        x: lx,
        y: r(gy),
        scale: compact ? r(0.82 + hash01(row * 13) * 0.16) : 1.04,
        flip: row % 2 === 1,
        variant: row % 2,
        biome: 'savanna',
        opacity: effOp,
        zoneId: SAVANNA_ZONE2_ID,
        zoneWeight: w,
      });
    }
    const ry = r(gy + 34);
    const rw = zoneWeightAtY(ry, unit2, 110, 120);
    if (rw >= 0.12 && isGroundClear(rx, ry, 16)) {
      zoneProps.push({
        kind: row % 3 === 0 ? 'sandHollow' : 'crackedEarth',
        x: rx,
        y: ry,
        scale: compact ? r(0.82 + hash01(row * 17) * 0.16) : 1.04,
        flip: row % 2 === 0,
        variant: (row + 1) % 2,
        biome: 'savanna',
        opacity: r(clamp(0.32 + rw * 0.68, 0.2, 1)),
        zoneId: SAVANNA_ZONE2_ID,
        zoneWeight: rw,
      });
    }
  }

  // 5. Gentle transitional granite cobbles & dry grass tufts at 1->2 entry and 2->3 exit
  const transAnchors = [
    { y: unit2.yStart + 28, onRight: false, kind: 'sandStone' as const, v: 1 },
    { y: unit2.yStart + 58, onRight: true, kind: 'dryGrass' as const, v: 0 },
    { y: unit2.yEnd - 48, onRight: false, kind: 'sandStone' as const, v: 1 },
    { y: unit2.yEnd + 24, onRight: true, kind: 'dryGrass' as const, v: 1 },
    { y: unit2.yEnd + 62, onRight: false, kind: 'sandStone' as const, v: 0 },
  ];
  transAnchors.forEach((ta, idx) => {
    const w = zoneWeightAtY(ta.y, unit2, 110, 120);
    if (w < 0.15) return;
    const tx = r(ta.onRight ? width - (compact ? 42 + idx * 4 : 84) : (compact ? 42 + idx * 4 : 84));
    tryPlaceZoneProp(
      {
        kind: ta.kind,
        x: tx,
        y: r(ta.y),
        scale: compact ? 0.8 : 0.96,
        flip: ta.onRight,
        variant: ta.v,
        opacity: r(clamp(0.28 + w * 0.68, 0.2, 0.95)),
        zoneWeight: w,
      },
      9,
    );
  });

  // 6. Scatter subtle granite scree around kopjes & ensure shady vegetation pockets exist in clear bays
  kopjeAnchors.forEach((ka, ki) => {
    const dir = ka.onRight ? -1 : 1;
    const gx = r(clamp(ka.x + dir * (compact ? 26 : 42), 20, width - 20));
    tryPlaceZoneProp(
      {
        kind: 'sandStone',
        x: gx,
        y: r(ka.y - 30),
        scale: compact ? 0.76 : 0.92,
        flip: !ka.onRight,
        variant: 1,
        zoneWeight: 1,
      },
      8,
      false,
      ka.placedIdx,
    );
    if (ki % 2 === 0) {
      tryPlaceZoneProp(
        {
          kind: 'dryGrass',
          x: r(clamp(ka.x + dir * (compact ? 30 : 48), 20, width - 20)),
          y: r(ka.y + 30),
          scale: compact ? 0.8 : 0.95,
          flip: ka.onRight,
          variant: 2,
          zoneWeight: 1,
        },
        7,
        false,
        ka.placedIdx,
      );
    }
  });

  const shadyCount = zoneProps.filter(
    (p) => p.kind === 'scrubBush' || p.kind === 'acacia' || p.kind === 'thornBush',
  ).length;
  if (shadyCount < 2) {
    const pocketRatios = [0.24, 0.56, 0.82];
    for (let pi = 0; pi < pocketRatios.length; pi++) {
      const baseY = unit2.yStart + span * pocketRatios[pi]!;
      const prefRight = pi % 2 === 0;
      let placed = false;
      for (const onRight of [prefRight, !prefRight]) {
        if (placed) break;
        const px = r(onRight ? width - (compact ? 26 : 56) : (compact ? 26 : 56));
        for (const dy of [0, -32, 32, -62, 62]) {
          const py = r(clamp(baseY + dy, unit2.yStart + 92, unit2.yEnd - 72));
          if (
            tryPlaceZoneProp(
              {
                kind: pi % 2 === 0 ? 'scrubBush' : 'thornBush',
                x: px,
                y: py,
                scale: compact ? 0.8 : 0.96,
                flip: onRight,
                variant: pi % 3,
                zoneWeight: zoneWeightAtY(py, unit2, 110, 120),
              },
              10,
              true,
            )
          ) {
            placed = true;
            break;
          }
        }
      }
    }
  }

  return zoneProps;
}

/**
 * Builds Zone 3 («Этап 3. Питание и работа организма» / `unit:slon-3`) natural lowland terrain props:
 * a gradual transition from Zone 2's rocky kopje soil into a humid riverine lowland,
 * 1–2 small natural salt licks with mineral depressions near the existing river (no separate water bodies),
 * 1–2 characteristic small termite mounds near clear bank rises, sedge clumps, moist grass tufts,
 * soft damp earth patches, and sparse riverside shrubs tapering smoothly into Unit 4.
 */
export function buildSavannaZone3Props(params: {
  unit3: JungleUnitBand;
  nodes: readonly JungleNodeSpot[];
  seps: readonly JungleSepSpot[];
  crossings: readonly RiverCrossing[];
  riverDense: readonly Point2D[];
  riverHalfWidth: number;
  width: number;
  compact: boolean;
}): BankProp[] {
  const { unit3, nodes, seps, crossings, riverDense, riverHalfWidth, width, compact } = params;
  const span = unit3.yEnd - unit3.yStart;
  if (span < 120 || width <= 0) return [];

  const zoneProps: BankProp[] = [];
  const placedZone: Array<{ x: number; y: number; r: number }> = [];

  const isGroundClear = (x: number, y: number, radius: number): boolean => {
    if (x < 20 || x > width - 20) return false;
    if (distanceToRiver(x, y, riverDense) < riverHalfWidth + radius * 0.72 + 7) return false;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      if (Math.hypot(x - n.x, y - n.y) < 46 + radius * 0.55) return false;
      if (n.hasCast && n.castSide) {
        const castCenterX = n.castSide === 'left' ? n.x - (compact ? 140 : 148) : n.x + (compact ? 140 : 148);
        if (Math.abs(x - castCenterX) < (compact ? 50 : 54) + radius * 0.55 && Math.abs(y - n.y) < 48 + radius * 0.55) {
          return false;
        }
      }
      if (compact) {
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        const padX = Math.max(20, radius * 1.1);
        const padY = Math.max(14, radius * 0.65);
        if (x >= tagLeft - padX && x <= tagRight + padX && y >= n.y + 16 - padY && y <= n.y + 94 + padY) {
          return false;
        }
      }
      if (i + 1 < nodes.length) {
        const next = nodes[i + 1]!;
        const dySpan = next.y - n.y;
        if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
          const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
          const obsY = (n.y + next.y) / 2;
          if (Math.abs(x - obsX) < 56 + radius * 0.45 && Math.abs(y - obsY) < 28 + radius * 0.45) {
            return false;
          }
        }
      }
    }
    for (const sep of seps) {
      if (Math.abs(x - width / 2) < 152 && Math.abs(y - sep.y) < 36) return false;
    }
    for (const c of crossings) {
      if (Math.hypot(x - c.x, y - c.y) < 40 + radius * 0.5) return false;
    }
    return true;
  };

  const tryPlaceZoneProp = (
    prop: BankProp,
    radius: number,
    allowEdgeBleed = false,
    minRiverExtra = 7,
  ): boolean => {
    if (!isZonePropClear(prop.x, prop.y, radius, nodes, seps, crossings, riverDense, riverHalfWidth, width, allowEdgeBleed)) {
      return false;
    }
    if (distanceToRiver(prop.x, prop.y, riverDense) < riverHalfWidth + radius * 0.72 + minRiverExtra) {
      return false;
    }
    for (const p of placedZone) {
      if (Math.hypot(prop.x - p.x, prop.y - p.y) < p.r + radius) return false;
    }
    placedZone.push({ x: prop.x, y: prop.y, r: radius });
    zoneProps.push({ ...prop, biome: 'savanna', zoneId: SAVANNA_ZONE3_ID });
    return true;
  };

  // 1. Small natural salt lick (солончак) with mineral depressions near the existing river (strictly terrestrial)
  const saltAnchors: Array<{ x: number; y: number; side: -1 | 1 }> = [];
  const saltSpecs: Array<{ ratios: number[]; variant: number; scale: number; prefSide: -1 | 1 }> = [
    { ratios: [0.33, 0.25, 0.41, 0.52, 0.20], variant: 0, scale: compact ? 0.86 : 1.02, prefSide: -1 },
    { ratios: [0.64, 0.57, 0.72, 0.47], variant: 1, scale: compact ? 0.78 : 0.92, prefSide: 1 },
  ];

  saltSpecs.forEach((spec, si) => {
    let placedSalt = false;
    for (const ratio of spec.ratios) {
      if (placedSalt) break;
      const baseY = clamp(unit3.yStart + span * ratio, unit3.yStart + 92, unit3.yEnd - 96);
      for (const dy of [0, -24, 24, -46, 46]) {
        if (placedSalt) break;
        const sy = r(clamp(baseY + dy, unit3.yStart + 82, unit3.yEnd - 86));
        const effW = zoneWeightAtY(sy, unit3, 120, 120);
        if (effW < 0.45) continue;
        const riverX = sampleRiverXAtY(riverDense, sy, width / 2);
        const sideOrder: Array<-1 | 1> = [spec.prefSide, (spec.prefSide * -1) as -1 | 1];
        for (const side of sideOrder) {
          if (placedSalt) break;
          const bankOffsets = compact ? [28, 34, 41, 48] : [36, 46, 58, 70];
          for (const distFromEdge of bankOffsets) {
            const sx = r(riverX + side * (riverHalfWidth + distFromEdge));
            if (sx < (compact ? 28 : 42) || sx > width - (compact ? 28 : 42)) continue;
            if (
              tryPlaceZoneProp(
                {
                  kind: 'saltLick',
                  x: sx,
                  y: sy,
                  scale: spec.scale,
                  flip: side > 0,
                  variant: spec.variant,
                  opacity: effW < 0.96 ? r(0.45 + effW * 0.55) : undefined,
                  zoneWeight: effW,
                },
                compact ? 16 : 20,
                false,
                compact ? 12 : 14,
              )
            ) {
              saltAnchors.push({ x: sx, y: sy, side });
              placedSalt = true;
              break;
            }
          }
        }
      }
    }
    // Guarantee primary salt lick finds a clear riverside bay even on dense sections
    if (si === 0 && !placedSalt) {
      for (let t = 0.18; t <= 0.84 && !placedSalt; t += 0.04) {
        const sy = r(unit3.yStart + span * t);
        const riverX = sampleRiverXAtY(riverDense, sy, width / 2);
        for (const side of [-1, 1] as const) {
          for (const distFromEdge of compact ? [28, 38, 48, 58] : [38, 52, 68, 84]) {
            const sx = r(riverX + side * (riverHalfWidth + distFromEdge));
            if (sx < 26 || sx > width - 26) continue;
            const effW = zoneWeightAtY(sy, unit3, 120, 120);
            if (
              effW >= 0.3 &&
              tryPlaceZoneProp(
                {
                  kind: 'saltLick',
                  x: sx,
                  y: sy,
                  scale: compact ? 0.84 : 1.0,
                  flip: side > 0,
                  variant: 0,
                  zoneWeight: effW,
                },
                compact ? 15 : 19,
                false,
                10,
              )
            ) {
              saltAnchors.push({ x: sx, y: sy, side });
              placedSalt = true;
              break;
            }
          }
          if (placedSalt) break;
        }
      }
    }
  });

  // 2. Characteristic termite mounds: strictly 1–2 small natural mounds near clear bank rises
  const moundCandidates = [0.46, 0.74, 0.28, 0.60, 0.84];
  let moundsPlaced = 0;
  for (let mi = 0; mi < moundCandidates.length && moundsPlaced < 2; mi++) {
    const ratio = moundCandidates[mi]!;
    const baseY = unit3.yStart + span * ratio;
    const prefRight = moundsPlaced % 2 === 0;
    let placedMound = false;
    for (const onRight of [prefRight, !prefRight]) {
      if (placedMound) break;
      for (const dy of [0, -32, 32, -62, 62]) {
        if (placedMound) break;
        const my = r(clamp(baseY + dy, unit3.yStart + 92, unit3.yEnd - 82));
        const effW = zoneWeightAtY(my, unit3, 120, 120);
        if (effW < 0.45) continue;
        const riverX = sampleRiverXAtY(riverDense, my, width / 2);
        const side = onRight ? 1 : -1;
        const xCandidates = compact
          ? [
              r(clamp(riverX + side * (riverHalfWidth + 46 + hash01(mi * 31 + 3) * 18), 52, width - 52)),
              r(onRight ? width - (52 + hash01(mi * 29 + 3) * 18) : 52 + hash01(mi * 29 + 5) * 18),
            ]
          : [
              r(clamp(riverX + side * (riverHalfWidth + 72 + hash01(mi * 31 + 3) * 34), 76, width - 76)),
              r(onRight ? width - (78 + hash01(mi * 29 + 3) * 40) : 78 + hash01(mi * 29 + 5) * 40),
            ];
        for (const mx of xCandidates) {
          if (
            tryPlaceZoneProp(
              {
                kind: 'termiteMound',
                x: mx,
                y: my,
                scale: compact ? r(0.64 + moundsPlaced * 0.06) : r(0.78 + moundsPlaced * 0.08),
                flip: onRight,
                variant: moundsPlaced % 2,
                opacity: effW < 0.96 ? r(0.45 + effW * 0.55) : undefined,
                zoneWeight: effW,
              },
              compact ? 15 : 20,
            )
          ) {
            moundsPlaced++;
            placedMound = true;
            break;
          }
        }
      }
    }
  }

  // 3. Sedge clumps (осока) framing the riverbank & outer shoulder of the salt lick
  saltAnchors.forEach((sa, si) => {
    const outerDir = sa.side;
    const offsets = [
      { dx: outerDir * (compact ? 24 : 30), dy: -11, v: 0, sc: compact ? 0.82 : 0.96 },
      { dx: outerDir * (compact ? 22 : 28), dy: 14, v: 1, sc: compact ? 0.76 : 0.9 },
    ];
    offsets.forEach((o, oi) => {
      const sx = r(clamp(sa.x + o.dx, 18, width - 18));
      const sy = r(sa.y + o.dy);
      const effW = zoneWeightAtY(sy, unit3, 120, 120);
      if (effW < 0.25) return;
      if (
        isZonePropClear(sx, sy, 8, nodes, seps, crossings, riverDense, riverHalfWidth, width, false) &&
        distanceToRiver(sx, sy, riverDense) >= riverHalfWidth + 13
      ) {
        zoneProps.push({
          kind: 'sedgeClump',
          x: sx,
          y: sy,
          scale: o.sc,
          flip: (si + oi) % 2 === 1,
          variant: o.v,
          biome: 'savanna',
          opacity: effW < 0.96 ? r(0.4 + effW * 0.6) : undefined,
          zoneId: SAVANNA_ZONE3_ID,
          zoneWeight: effW,
        });
      }
    });
  });

  const sedgeStep = compact ? 150 : 145;
  for (let row = 0, sy = unit3.yStart + 58; sy <= unit3.yEnd - 30; row++, sy += sedgeStep) {
    const w = zoneWeightAtY(sy, unit3, 120, 120);
    if (w < 0.26) continue;
    const prefSide = row % 2 === 0 ? -1 : 1;
    let placedSedge = false;
    for (const side of [prefSide, -prefSide]) {
      if (placedSedge) break;
      for (const dy of [0, -24, 24]) {
        const cy = r(sy + dy);
        const effW = zoneWeightAtY(cy, unit3, 120, 120);
        if (effW < 0.26) continue;
        const riverX = sampleRiverXAtY(riverDense, cy, width / 2);
        const cx = r(riverX + side * (riverHalfWidth + (compact ? 18 + hash01(row * 17) * 10 : 24 + hash01(row * 17) * 14)));
        if (
          tryPlaceZoneProp(
            {
              kind: 'sedgeClump',
              x: cx,
              y: cy,
              scale: compact ? r(0.78 + hash01(row * 11) * 0.14) : r(0.92 + hash01(row * 11) * 0.16),
              flip: side > 0,
              variant: row % 2,
              opacity: effW < 0.96 ? r(0.38 + effW * 0.62) : undefined,
              zoneWeight: effW,
            },
            9,
            false,
            5,
          )
        ) {
          placedSedge = true;
          break;
        }
      }
    }
  }

  // 4. Moist lowland grass tufts & sparse riverside vegetation
  const grassStep = compact ? 132 : 128;
  for (let row = 0, gy = unit3.yStart + 24; gy <= unit3.yEnd + 74; row++, gy += grassStep) {
    const w = zoneWeightAtY(gy, unit3, 120, 120);
    if (w < 0.2) continue;
    const onRight = row % 2 === 1;
    for (const sideFlag of [onRight, !onRight]) {
      const gx = r(
        sideFlag
          ? width - (compact ? 32 + hash01(row * 23 + 1) * 34 : 68 + hash01(row * 23 + 1) * 76)
          : (compact ? 32 + hash01(row * 23 + 2) * 34 : 68 + hash01(row * 23 + 2) * 76),
      );
      if (
        tryPlaceZoneProp(
          {
            kind: 'moistGrass',
            x: gx,
            y: r(gy),
            scale: compact ? r(0.78 + w * 0.14) : r(0.94 + w * 0.14),
            flip: sideFlag,
            variant: row % 3,
            opacity: w < 0.96 ? r(0.32 + w * 0.66) : undefined,
            zoneWeight: w,
          },
          8,
        )
      ) {
        break;
      }
    }
  }

  // Sparse low riverside bushes (subtle, airy spacing in outer clear bays)
  const bushRatios = [0.24, 0.56, 0.80];
  let bushesPlaced = 0;
  for (let bi = 0; bi < bushRatios.length && bushesPlaced < 3; bi++) {
    const baseY = unit3.yStart + span * bushRatios[bi]!;
    const prefRight = bi % 2 === 1;
    let placedBush = false;
    for (const onRight of [prefRight, !prefRight]) {
      if (placedBush) break;
      const bx = r(onRight ? width - (compact ? 24 : 54) : (compact ? 24 : 54));
      for (const dy of [0, -34, 34]) {
        const by = r(clamp(baseY + dy, unit3.yStart + 76, unit3.yEnd - 54));
        const effW = zoneWeightAtY(by, unit3, 120, 120);
        if (effW < 0.45) continue;
        if (
          tryPlaceZoneProp(
            {
              kind: bi % 2 === 0 ? 'scrubBush' : 'thornBush',
              x: bx,
              y: by,
              scale: compact ? 0.72 : 0.9,
              flip: onRight,
              variant: bi % 3,
              opacity: effW < 0.96 ? r(0.42 + effW * 0.58) : undefined,
              zoneWeight: effW,
            },
            10,
            true,
          )
        ) {
          bushesPlaced++;
          placedBush = true;
          break;
        }
      }
    }
  }

  // 5. Soft damp alluvial earth patches & gentle 2->3 and 3->4 transitional scatter
  const groundStep = compact ? 98 : 94;
  for (let row = 0, gy = unit3.yStart - 16; gy <= unit3.yEnd + 96; row++, gy += groundStep) {
    const w = zoneWeightAtY(gy, unit3, 120, 120);
    if (w < 0.14) continue;
    const lx = r(compact ? 42 + hash01(row * 19 + 7) * 56 : 94 + hash01(row * 19 + 7) * 136);
    const rx = r(width - (compact ? 42 + hash01(row * 19 + 9) * 56 : 94 + hash01(row * 19 + 9) * 136));
    const effOp = r(clamp(0.28 + w * 0.68, 0.2, 0.95));

    if (isGroundClear(lx, gy, 15)) {
      zoneProps.push({
        kind: 'softEarth',
        x: lx,
        y: r(gy),
        scale: compact ? r(0.84 + hash01(row * 13) * 0.16) : 1.04,
        flip: row % 2 === 1,
        variant: row % 2,
        biome: 'savanna',
        opacity: effOp,
        zoneId: SAVANNA_ZONE3_ID,
        zoneWeight: w,
      });
    }
    const ry = r(gy + 32);
    const rw = zoneWeightAtY(ry, unit3, 120, 120);
    if (rw >= 0.14 && isGroundClear(rx, ry, 15)) {
      zoneProps.push({
        kind: 'softEarth',
        x: rx,
        y: ry,
        scale: compact ? r(0.84 + hash01(row * 17) * 0.16) : 1.04,
        flip: row % 2 === 0,
        variant: (row + 1) % 2,
        biome: 'savanna',
        opacity: r(clamp(0.28 + rw * 0.68, 0.2, 0.95)),
        zoneId: SAVANNA_ZONE3_ID,
        zoneWeight: rw,
      });
    }
  }

  // Soft 2->3 and 3->4 boundary tufts/pebbles for seamless visual continuity
  const transAnchors: Array<{ y: number; onRight: boolean; kind: BankPropKind; v: number }> = [
    { y: unit3.yStart + 26, onRight: true, kind: 'sandStone', v: 0 },
    { y: unit3.yStart + 58, onRight: false, kind: 'moistGrass', v: 1 },
    { y: unit3.yEnd - 24, onRight: false, kind: 'moistGrass', v: 2 },
    { y: unit3.yEnd + 28, onRight: true, kind: 'moistGrass', v: 0 },
    { y: unit3.yEnd + 66, onRight: false, kind: 'dryGrass', v: 1 },
  ];
  transAnchors.forEach((ta, idx) => {
    const w = zoneWeightAtY(ta.y, unit3, 120, 120);
    if (w < 0.14) return;
    const tx = r(ta.onRight ? width - (compact ? 42 + idx * 4 : 84) : (compact ? 42 + idx * 4 : 84));
    tryPlaceZoneProp(
      {
        kind: ta.kind,
        x: tx,
        y: r(ta.y),
        scale: compact ? 0.78 : 0.94,
        flip: ta.onRight,
        variant: ta.v,
        opacity: r(clamp(0.26 + w * 0.66, 0.18, 0.9)),
        zoneWeight: w,
      },
      8,
    );
  });

  return zoneProps;
}

/**
 * Builds Zone 4 («Этап 4. Семья, общество, общение» / `unit:slon-4`) natural props:
 * soft gathering groves (clusters of acacia/baobab trees paired with companion scrub/thorn bushes
 * and grass tufts that anchor cool canopy shade pockets), subtle riverside trail & crossing approach
 * accents (worn earth traces, river-worn pebbles, soft earth), and smooth 3->4 / 4->5 transitions.
 * Strictly terrestrial; reuses existing SavannaArt assets and respects isPropClear / isZonePropClear.
 */
export function buildSavannaZone4Props(params: {
  unit4: JungleUnitBand;
  nodes: readonly JungleNodeSpot[];
  seps: readonly JungleSepSpot[];
  crossings: readonly RiverCrossing[];
  riverDense: readonly Point2D[];
  riverHalfWidth: number;
  width: number;
  compact: boolean;
}): BankProp[] {
  const { unit4, nodes, seps, crossings, riverDense, riverHalfWidth, width, compact } = params;
  const span = unit4.yEnd - unit4.yStart;
  if (span < 120 || width <= 0) return [];

  const zoneProps: BankProp[] = [];
  const placedZone: Array<{ x: number; y: number; r: number }> = [];

  const isGroundClear = (x: number, y: number, radius: number): boolean => {
    if (x < 20 || x > width - 20) return false;
    if (distanceToRiver(x, y, riverDense) < riverHalfWidth + radius * 0.72 + 7) return false;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      if (Math.hypot(x - n.x, y - n.y) < 46 + radius * 0.55) return false;
      if (n.hasCast && n.castSide) {
        const castCenterX = n.castSide === 'left' ? n.x - (compact ? 140 : 148) : n.x + (compact ? 140 : 148);
        if (Math.abs(x - castCenterX) < (compact ? 50 : 54) + radius * 0.55 && Math.abs(y - n.y) < 48 + radius * 0.55) {
          return false;
        }
      }
      if (compact) {
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        const padX = Math.max(20, radius * 1.1);
        const padY = Math.max(14, radius * 0.65);
        if (x >= tagLeft - padX && x <= tagRight + padX && y >= n.y + 16 - padY && y <= n.y + 98 + padY) {
          return false;
        }
      }
      if (i + 1 < nodes.length) {
        const next = nodes[i + 1]!;
        const dySpan = next.y - n.y;
        if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
          const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
          const obsY = (n.y + next.y) / 2;
          if (Math.abs(x - obsX) < 56 + radius * 0.45 && Math.abs(y - obsY) < 28 + radius * 0.45) {
            return false;
          }
        }
      }
    }
    for (const sep of seps) {
      if (Math.abs(x - width / 2) < 152 && Math.abs(y - sep.y) < 36) return false;
    }
    for (const c of crossings) {
      if (Math.hypot(x - c.x, y - c.y) < 38 + radius * 0.5) return false;
    }
    return true;
  };

  /** Keeps umbrella acacia/baobab canopies clear of node discs, mobile tags, cast elephants, and sep pills. */
  const isCanopyClear = (x: number, y: number, scale: number): boolean => {
    const canopyHalfW = 30 * scale;
    const canopyTop = y - 34 * scale;
    const canopyBot = y + 20 * scale;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      if (Math.hypot(x - n.x, y - n.y) < 58 + canopyHalfW * 0.65) return false;
      if (n.hasCast && n.castSide) {
        const castCenterX = n.castSide === 'left' ? n.x - (compact ? 140 : 148) : n.x + (compact ? 140 : 148);
        if (Math.abs(x - castCenterX) < (compact ? 56 : 62) + canopyHalfW && canopyBot >= n.y - 44 && canopyTop <= n.y + 44) {
          return false;
        }
      }
      if (compact) {
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        if (x + canopyHalfW >= tagLeft - 8 && x - canopyHalfW <= tagRight + 8 && canopyBot >= n.y + 14 && canopyTop <= n.y + 102) {
          return false;
        }
      }
    }
    for (const sep of seps) {
      if (Math.abs(x - width / 2) < 154 + canopyHalfW * 0.7 && canopyBot >= sep.y - 34 && canopyTop <= sep.y + 34) {
        return false;
      }
    }
    return true;
  };

  const tryPlaceZoneProp = (
    prop: BankProp,
    radius: number,
    allowEdgeBleed = false,
    minRiverExtra = 7,
    checkCanopy = false,
  ): boolean => {
    if (!isZonePropClear(prop.x, prop.y, radius, nodes, seps, crossings, riverDense, riverHalfWidth, width, allowEdgeBleed)) {
      return false;
    }
    if (distanceToRiver(prop.x, prop.y, riverDense) < riverHalfWidth + radius * 0.72 + minRiverExtra) {
      return false;
    }
    if (checkCanopy && !isCanopyClear(prop.x, prop.y, prop.scale)) {
      return false;
    }
    for (const p of placedZone) {
      if (Math.hypot(prop.x - p.x, prop.y - p.y) < p.r + radius) return false;
    }
    placedZone.push({ x: prop.x, y: prop.y, r: radius });
    zoneProps.push({ ...prop, biome: 'savanna', zoneId: SAVANNA_ZONE4_ID });
    return true;
  };

  // 1. Gathering groves (кластеры деревьев и кустов) — shady community hubs on open bays across from the path
  const preferOppositeRightAtY = (y: number, fallbackRight: boolean): boolean => {
    let bestDist = Infinity;
    let bestBank: 'left' | 'right' | null = null;
    for (let i = 0; i < nodes.length; i++) {
      const d = Math.abs(nodes[i]!.y - y);
      if (d < bestDist) {
        bestDist = d;
        bestBank = nodes[i]!.bank;
      }
    }
    if (!bestBank) return fallbackRight;
    return bestBank === 'left';
  };

  const groveAnchors: Array<{ x: number; y: number; side: -1 | 1; scale: number }> = [];
  const groveSpecs: Array<{
    ratios: number[];
    kind: 'acacia' | 'baobab';
    variant: number;
    prefRight: boolean;
    scale: number;
  }> = [
    { ratios: [0.16, 0.22, 0.12, 0.28], kind: 'acacia', variant: 0, prefRight: true, scale: compact ? 0.72 : 0.94 },
    { ratios: [0.43, 0.37, 0.49, 0.32], kind: 'baobab', variant: 1, prefRight: false, scale: compact ? 0.64 : 0.86 },
    { ratios: [0.66, 0.6, 0.72, 0.55], kind: 'acacia', variant: 1, prefRight: true, scale: compact ? 0.7 : 0.92 },
    { ratios: [0.85, 0.8, 0.89, 0.76], kind: 'acacia', variant: 2, prefRight: false, scale: compact ? 0.68 : 0.88 },
  ];

  groveSpecs.forEach((spec, gi) => {
    let placedTree = false;
    for (const ratio of spec.ratios) {
      if (placedTree) break;
      const baseY = clamp(unit4.yStart + span * ratio, unit4.yStart + 92, unit4.yEnd - 86);
      const primaryRight = preferOppositeRightAtY(baseY, spec.prefRight);
      for (const onRight of [primaryRight, !primaryRight]) {
        if (placedTree) break;
        const side: -1 | 1 = onRight ? 1 : -1;
        for (const dy of [0, -28, 28, -56, 56]) {
          if (placedTree) break;
          const ty = r(clamp(baseY + dy, unit4.yStart + 86, unit4.yEnd - 82));
          const effW = zoneWeightAtY(ty, unit4, 120, 120);
          if (effW < 0.4) continue;
          const riverX = sampleRiverXAtY(riverDense, ty, width / 2);
          const xCandidates = compact
            ? [
                r(clamp(riverX + side * (riverHalfWidth + 68 + hash01(gi * 19 + 3) * 24), 56, width - 56)),
                r(onRight ? width - (62 + hash01(gi * 23 + 1) * 22) : 62 + hash01(gi * 23 + 2) * 22),
                r(onRight ? width - 50 : 50),
              ]
            : [
                r(onRight ? width - (82 + hash01(gi * 23 + 1) * 44) : 82 + hash01(gi * 23 + 2) * 44),
                r(clamp(riverX + side * (riverHalfWidth + 108 + hash01(gi * 19 + 3) * 38), 64, width - 64)),
              ];
          for (const tx of xCandidates) {
            if (
              tryPlaceZoneProp(
                {
                  kind: spec.kind,
                  x: tx,
                  y: ty,
                  scale: spec.scale,
                  flip: onRight,
                  variant: spec.variant,
                  opacity: effW < 0.96 ? r(0.45 + effW * 0.55) : undefined,
                  zoneWeight: effW,
                },
                compact ? 14 : 20,
                false,
                compact ? 14 : 16,
                true,
              )
            ) {
              groveAnchors.push({ x: tx, y: ty, side, scale: spec.scale });
              placedTree = true;
              break;
            }
          }
        }
      }
    }
  });

  // Fallback sweep so compact mobile always displays at least 2 shady tree groves cleanly inside viewport margins
  if (groveAnchors.length < 2) {
    for (let t = 0.18; t <= 0.85 && groveAnchors.length < 2; t += 0.08) {
      const ty = r(unit4.yStart + span * t);
      const effW = zoneWeightAtY(ty, unit4, 120, 120);
      if (effW < 0.4) continue;
      const primaryRight = preferOppositeRightAtY(ty, groveAnchors.length % 2 === 1);
      for (const onRight of [primaryRight, !primaryRight]) {
        const tx = r(onRight ? width - (compact ? 64 : 78) : (compact ? 64 : 78));
        const sc = compact ? 0.68 : 0.88;
        if (
          tryPlaceZoneProp(
            {
              kind: 'acacia',
              x: tx,
              y: ty,
              scale: sc,
              flip: onRight,
              variant: groveAnchors.length % 3,
              zoneWeight: effW,
            },
            compact ? 13 : 18,
            false,
            12,
            true,
          )
        ) {
          groveAnchors.push({ x: tx, y: ty, side: onRight ? 1 : -1, scale: sc });
          break;
        }
      }
    }
  }

  // 2. Companion shrubs, shade-pocket tufts & soft resting ground clustered around each grove tree
  groveAnchors.forEach((ga, gi) => {
    const inward = -ga.side;
    const bushOffsets: Array<{ dx: number; dy: number; kind: 'scrubBush' | 'thornBush'; sc: number; v: number }> = [
      { dx: inward * (compact ? 24 : 30), dy: 15, kind: 'scrubBush', sc: compact ? 0.68 : 0.86, v: gi % 3 },
      { dx: ga.side * (compact ? 18 : 24), dy: 18, kind: 'thornBush', sc: compact ? 0.64 : 0.82, v: (gi + 1) % 3 },
      { dx: inward * (compact ? 16 : 20), dy: -14, kind: 'scrubBush', sc: compact ? 0.6 : 0.78, v: (gi + 2) % 3 },
    ];
    let shrubsAdded = 0;
    for (let bi = 0; bi < bushOffsets.length && shrubsAdded < 2; bi++) {
      const bo = bushOffsets[bi]!;
      const bx = r(clamp(ga.x + bo.dx, compact ? 26 : 18, width - (compact ? 26 : 18)));
      const by = r(ga.y + bo.dy);
      const effW = zoneWeightAtY(by, unit4, 120, 120);
      if (effW < 0.25) continue;
      if (
        isZonePropClear(bx, by, 9, nodes, seps, crossings, riverDense, riverHalfWidth, width, true) &&
        distanceToRiver(bx, by, riverDense) >= riverHalfWidth + 14
      ) {
        zoneProps.push({
          kind: bo.kind,
          x: bx,
          y: by,
          scale: bo.sc,
          flip: (gi + bi) % 2 === 1,
          variant: bo.v,
          biome: 'savanna',
          opacity: effW < 0.96 ? r(0.42 + effW * 0.58) : undefined,
          zoneId: SAVANNA_ZONE4_ID,
          zoneWeight: effW,
        });
        shrubsAdded++;
      }
    }

    // Gentle shade-rim grass tufts framing the grove
    const tuftOffsets = [
      { dx: inward * (compact ? 28 : 38), dy: 24, kind: (gi === 0 ? 'moistGrass' : 'dryGrass') as BankPropKind, v: gi % 3 },
      { dx: ga.side * (compact ? 16 : 22), dy: 26, kind: 'dryGrass' as BankPropKind, v: (gi + 1) % 3 },
    ];
    tuftOffsets.forEach((to, ti) => {
      const gx = r(clamp(ga.x + to.dx, 20, width - 20));
      const gy = r(ga.y + to.dy);
      const effW = zoneWeightAtY(gy, unit4, 120, 120);
      if (effW < 0.22) return;
      if (
        isZonePropClear(gx, gy, 7, nodes, seps, crossings, riverDense, riverHalfWidth, width, false) &&
        distanceToRiver(gx, gy, riverDense) >= riverHalfWidth + 13
      ) {
        zoneProps.push({
          kind: to.kind,
          x: gx,
          y: gy,
          scale: compact ? 0.74 : 0.9,
          flip: (gi + ti) % 2 === 0,
          variant: to.v,
          biome: 'savanna',
          opacity: effW < 0.96 ? r(0.38 + effW * 0.62) : undefined,
          zoneId: SAVANNA_ZONE4_ID,
          zoneWeight: effW,
        });
      }
    });

    // Soft trodden resting earth beneath/beside the shady grove
    const ex = r(clamp(ga.x + inward * (compact ? 18 : 24), 24, width - 24));
    const ey = r(ga.y + 19);
    const ew = zoneWeightAtY(ey, unit4, 120, 120);
    if (ew >= 0.25 && isGroundClear(ex, ey, 14)) {
      zoneProps.push({
        kind: 'softEarth',
        x: ex,
        y: ey,
        scale: compact ? 0.88 : 1.04,
        flip: ga.side > 0,
        variant: gi % 2,
        biome: 'savanna',
        opacity: r(clamp(0.36 + ew * 0.58, 0.24, 0.92)),
        zoneId: SAVANNA_ZONE4_ID,
        zoneWeight: ew,
      });
    }
  });

  // Secondary airy shrub pairs in open outer pockets between trees (keeping grove rhythm continuous)
  const bushRatios = [0.31, 0.55, 0.76];
  for (let bi = 0; bi < bushRatios.length; bi++) {
    const baseY = unit4.yStart + span * bushRatios[bi]!;
    const prefRight = preferOppositeRightAtY(baseY, bi % 2 === 0);
    let placedPair = false;
    for (const onRight of [prefRight, !prefRight]) {
      if (placedPair) break;
      const bx = r(onRight ? width - (compact ? 42 : 58) : (compact ? 42 : 58));
      for (const dy of [0, -30, 30]) {
        const by = r(clamp(baseY + dy, unit4.yStart + 74, unit4.yEnd - 56));
        const effW = zoneWeightAtY(by, unit4, 120, 120);
        if (effW < 0.42) continue;
        if (
          tryPlaceZoneProp(
            {
              kind: bi % 2 === 0 ? 'scrubBush' : 'thornBush',
              x: bx,
              y: by,
              scale: compact ? 0.72 : 0.9,
              flip: onRight,
              variant: bi % 3,
              opacity: effW < 0.96 ? r(0.4 + effW * 0.6) : undefined,
              zoneWeight: effW,
            },
            10,
            false,
          )
        ) {
          // Companion grass tuft next to the bush
          const gx = r(clamp(bx + (onRight ? -20 : 20), 20, width - 20));
          const gy = r(by + 11);
          if (isZonePropClear(gx, gy, 7, nodes, seps, crossings, riverDense, riverHalfWidth, width, false)) {
            zoneProps.push({
              kind: 'dryGrass',
              x: gx,
              y: gy,
              scale: compact ? 0.72 : 0.88,
              flip: !onRight,
              variant: (bi + 1) % 3,
              biome: 'savanna',
              opacity: effW < 0.96 ? r(0.36 + effW * 0.62) : undefined,
              zoneId: SAVANNA_ZONE4_ID,
              zoneWeight: effW,
            });
          }
          placedPair = true;
          break;
        }
      }
    }
  }

  // 3. Riverbank crossing & herd trail accents (worn earth traces, pebbles & bank tufts near river/fords)
  const unit4Crossings = crossings.filter((c) => c.y >= unit4.yStart - 60 && c.y <= unit4.yEnd + 60);
  unit4Crossings.forEach((c, ci) => {
    const approachSide: -1 | 1 = c.toBank === 'right' ? 1 : -1;
    const approachSpots = [
      { side: approachSide, dy: 42 },
      { side: (approachSide * -1) as -1 | 1, dy: -42 },
    ];
    approachSpots.forEach((as, ai) => {
      const ay = r(clamp(c.y + as.dy, unit4.yStart - 10, unit4.yEnd + 60));
      const effW = zoneWeightAtY(ay, unit4, 120, 120);
      if (effW < 0.2) return;
      const rx = sampleRiverXAtY(riverDense, ay, width / 2);
      const ax = r(clamp(rx + as.side * (riverHalfWidth + (compact ? 26 : 36)), 24, width - 24));
      if (isGroundClear(ax, ay, 13)) {
        zoneProps.push({
          kind: 'sandHollow',
          x: ax,
          y: ay,
          scale: compact ? 0.84 : 1.0,
          flip: as.side > 0,
          variant: 2, // worn curved riverbank herd trail approach
          biome: 'savanna',
          opacity: r(clamp(0.36 + effW * 0.58, 0.24, 0.92)),
          zoneId: SAVANNA_ZONE4_ID,
          zoneWeight: effW,
        });
      }
      const px = r(clamp(rx + as.side * (riverHalfWidth + (compact ? 22 : 30)), 20, width - 20));
      const py = r(ay + (ai === 0 ? 15 : -15));
      tryPlaceZoneProp(
        {
          kind: 'sandStone',
          x: px,
          y: py,
          scale: compact ? 0.74 : 0.9,
          flip: (ci + ai) % 2 === 1,
          variant: 0,
          opacity: effW < 0.96 ? r(0.36 + effW * 0.62) : undefined,
          zoneWeight: effW,
        },
        8,
        false,
        6,
      );
    });
  });

  // Gentle herd trail traces & pebble markers following the riverbank through Unit 4
  const trailStep = compact ? 132 : 126;
  for (let row = 0, ty = unit4.yStart + 20; ty <= unit4.yEnd + 76; row++, ty += trailStep) {
    const w = zoneWeightAtY(ty, unit4, 120, 120);
    if (w < 0.16) continue;
    const prefSide: -1 | 1 = row % 2 === 0 ? -1 : 1;
    let placedTrace = false;
    for (const side of [prefSide, (prefSide * -1) as -1 | 1]) {
      if (placedTrace) break;
      for (const dy of [0, -22, 22]) {
        const py = r(ty + dy);
        const effW = zoneWeightAtY(py, unit4, 120, 120);
        if (effW < 0.16) continue;
        const riverX = sampleRiverXAtY(riverDense, py, width / 2);
        const bankDist = compact ? 25 + hash01(row * 17 + 3) * 18 : 34 + hash01(row * 17 + 3) * 28;
        const px = r(riverX + side * (riverHalfWidth + bankDist));
        if (px < 22 || px > width - 22) continue;
        if (isGroundClear(px, py, 14)) {
          zoneProps.push({
            kind: row % 3 === 0 ? 'softEarth' : 'sandHollow',
            x: px,
            y: py,
            scale: compact ? r(0.8 + hash01(row * 13) * 0.14) : r(0.96 + hash01(row * 13) * 0.14),
            flip: side > 0,
            variant: row % 3 === 0 ? row % 2 : 2,
            biome: 'savanna',
            opacity: r(clamp(0.3 + effW * 0.62, 0.22, 0.92)),
            zoneId: SAVANNA_ZONE4_ID,
            zoneWeight: effW,
          });
          placedTrace = true;
          break;
        }
      }
    }

    // Subtle paired riverside tuft / pebble on the opposite bank
    const oppSide = (prefSide * -1) as -1 | 1;
    const gy = r(ty + 28);
    const gw = zoneWeightAtY(gy, unit4, 120, 120);
    if (gw >= 0.22) {
      const riverX = sampleRiverXAtY(riverDense, gy, width / 2);
      const gx = r(riverX + oppSide * (riverHalfWidth + (compact ? 22 + hash01(row * 29) * 14 : 30 + hash01(row * 29) * 22)));
      tryPlaceZoneProp(
        {
          kind: row % 4 === 0 ? 'sandStone' : row % 3 === 1 && gy < unit4.yStart + span * 0.36 ? 'moistGrass' : 'dryGrass',
          x: gx,
          y: gy,
          scale: compact ? r(0.74 + gw * 0.12) : r(0.88 + gw * 0.12),
          flip: oppSide > 0,
          variant: row % 4 === 0 ? 0 : row % 3,
          opacity: gw < 0.96 ? r(0.34 + gw * 0.64) : undefined,
          zoneWeight: gw,
        },
        8,
        false,
        6,
      );
    }
  }

  // 4. Smooth 3->4 (moist lowland -> warm grove) and 4->5 (warm grove -> open savanna) transition anchors
  const transAnchors: Array<{ y: number; onRight: boolean; kind: BankPropKind; v: number }> = [
    { y: unit4.yStart + 24, onRight: false, kind: 'moistGrass', v: 0 },
    { y: unit4.yStart + 58, onRight: true, kind: 'sandStone', v: 0 },
    { y: unit4.yEnd - 22, onRight: true, kind: 'dryGrass', v: 1 },
    { y: unit4.yEnd + 28, onRight: false, kind: 'dryGrass', v: 2 },
    { y: unit4.yEnd + 66, onRight: true, kind: 'sandStone', v: 0 },
  ];
  transAnchors.forEach((ta, idx) => {
    const w = zoneWeightAtY(ta.y, unit4, 120, 120);
    if (w < 0.14) return;
    const tx = r(ta.onRight ? width - (compact ? 40 + idx * 4 : 84) : (compact ? 40 + idx * 4 : 84));
    tryPlaceZoneProp(
      {
        kind: ta.kind,
        x: tx,
        y: r(ta.y),
        scale: compact ? 0.76 : 0.92,
        flip: ta.onRight,
        variant: ta.v,
        opacity: r(clamp(0.26 + w * 0.66, 0.18, 0.9)),
        zoneWeight: w,
      },
      8,
    );
  });

  return zoneProps;
}

/**
 * Builds Zone 5 («Размножение, муст и взросление» / `unit:slon-5`) natural props:
 * a riverside grove of luminous yellow-barked fever-tree acacias (Acacia xanthophloea,
 * variants 3 & 4 with delicate natural rubbed-bark marks), cozy natural shrub shelters
 * tucked beneath their canopies, soft earth resting pockets & bank tufts, and smooth
 * 4->5 / 5->6 transitions. Strictly terrestrial; keeps the single existing river untouched
 * and respects isZonePropClear, castSide, mobile .node-tag, fords, and inter-node obstacles.
 */
export function buildSavannaZone5Props(params: {
  unit5: JungleUnitBand;
  nodes: readonly JungleNodeSpot[];
  seps: readonly JungleSepSpot[];
  crossings: readonly RiverCrossing[];
  riverDense: readonly Point2D[];
  riverHalfWidth: number;
  width: number;
  compact: boolean;
}): BankProp[] {
  const { unit5, nodes, seps, crossings, riverDense, riverHalfWidth, width, compact } = params;
  const span = unit5.yEnd - unit5.yStart;
  if (span < 120 || width <= 0) return [];

  const zoneProps: BankProp[] = [];
  const placedZone: Array<{ x: number; y: number; r: number }> = [];

  const isGroundClear = (x: number, y: number, radius: number): boolean => {
    if (x < 22 || x > width - 22) return false;
    if (distanceToRiver(x, y, riverDense) < riverHalfWidth + radius * 0.72 + 7) return false;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      if (Math.hypot(x - n.x, y - n.y) < 46 + radius * 0.55) return false;
      if (n.hasCast && n.castSide) {
        const castCenterX = n.castSide === 'left' ? n.x - (compact ? 140 : 148) : n.x + (compact ? 140 : 148);
        if (Math.abs(x - castCenterX) < (compact ? 50 : 54) + radius * 0.55 && Math.abs(y - n.y) < 48 + radius * 0.55) {
          return false;
        }
      }
      if (compact) {
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        const padX = Math.max(20, radius * 1.1);
        const padY = Math.max(14, radius * 0.65);
        if (x >= tagLeft - padX && x <= tagRight + padX && y >= n.y + 16 - padY && y <= n.y + 98 + padY) {
          return false;
        }
      }
      if (i + 1 < nodes.length) {
        const next = nodes[i + 1]!;
        const dySpan = next.y - n.y;
        if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
          const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
          const obsY = (n.y + next.y) / 2;
          if (Math.abs(x - obsX) < 56 + radius * 0.45 && Math.abs(y - obsY) < 28 + radius * 0.45) {
            return false;
          }
        }
      }
    }
    for (const sep of seps) {
      if (Math.abs(x - width / 2) < 152 && Math.abs(y - sep.y) < 36) return false;
    }
    for (const c of crossings) {
      if (Math.hypot(x - c.x, y - c.y) < 38 + radius * 0.5) return false;
    }
    return true;
  };

  /** Keeps fever-tree canopies & crowns cleanly inside viewport edges and away from UI/nodes/obstacles. */
  const isCanopyClear = (x: number, y: number, scale: number): boolean => {
    const canopyHalfW = 34 * scale;
    const canopyTop = y - 38 * scale;
    const canopyBot = y + 24 * scale;
    if (x - canopyHalfW < 6 || x + canopyHalfW > width - 6) return false;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      if (Math.hypot(x - n.x, y - n.y) < 58 + canopyHalfW * 0.65) return false;
      if (n.hasCast && n.castSide) {
        const castCenterX = n.castSide === 'left' ? n.x - (compact ? 140 : 148) : n.x + (compact ? 140 : 148);
        if (Math.abs(x - castCenterX) < (compact ? 56 : 62) + canopyHalfW && canopyBot >= n.y - 44 && canopyTop <= n.y + 44) {
          return false;
        }
      }
      if (compact) {
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        if (x + canopyHalfW >= tagLeft - 8 && x - canopyHalfW <= tagRight + 8 && canopyBot >= n.y + 14 && canopyTop <= n.y + 102) {
          return false;
        }
      }
      if (i + 1 < nodes.length) {
        const next = nodes[i + 1]!;
        const dySpan = next.y - n.y;
        if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
          const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
          const obsY = (n.y + next.y) / 2;
          if (Math.abs(x - obsX) < 56 + canopyHalfW * 0.55 && canopyBot >= obsY - 26 && canopyTop <= obsY + 26) {
            return false;
          }
        }
      }
    }
    for (const sep of seps) {
      if (Math.abs(x - width / 2) < 154 + canopyHalfW * 0.7 && canopyBot >= sep.y - 34 && canopyTop <= sep.y + 34) {
        return false;
      }
    }
    return true;
  };

  const tryPlaceZoneProp = (
    prop: BankProp,
    radius: number,
    allowEdgeBleed = false,
    minRiverExtra = 7,
    checkCanopy = false,
  ): boolean => {
    if (!isZonePropClear(prop.x, prop.y, radius, nodes, seps, crossings, riverDense, riverHalfWidth, width, allowEdgeBleed)) {
      return false;
    }
    if (distanceToRiver(prop.x, prop.y, riverDense) < riverHalfWidth + radius * 0.72 + minRiverExtra) {
      return false;
    }
    if (checkCanopy && !isCanopyClear(prop.x, prop.y, prop.scale)) {
      return false;
    }
    for (const p of placedZone) {
      if (Math.hypot(prop.x - p.x, prop.y - p.y) < p.r + radius) return false;
    }
    placedZone.push({ x: prop.x, y: prop.y, r: radius });
    zoneProps.push({ ...prop, biome: 'savanna', zoneId: SAVANNA_ZONE5_ID });
    return true;
  };

  const preferOppositeRightAtY = (y: number, fallbackRight: boolean): boolean => {
    let bestDist = Infinity;
    let bestBank: 'left' | 'right' | null = null;
    for (let i = 0; i < nodes.length; i++) {
      const d = Math.abs(nodes[i]!.y - y);
      if (d < bestDist) {
        bestDist = d;
        bestBank = nodes[i]!.bank;
      }
    }
    if (!bestBank) return fallbackRight;
    return bestBank === 'left';
  };

  // 1. Yellow-barked fever-tree acacia grove (Acacia xanthophloea, variants 3 & 4) in clear riverbank bays
  const groveAnchors: Array<{ x: number; y: number; side: -1 | 1; scale: number }> = [];
  const groveSpecs: Array<{
    ratios: number[];
    variant: 3 | 4;
    prefRight: boolean;
    scale: number;
  }> = [
    { ratios: [0.16, 0.22, 0.12, 0.27], variant: 3, prefRight: false, scale: compact ? 0.74 : 0.94 },
    { ratios: [0.42, 0.36, 0.48, 0.31], variant: 4, prefRight: true, scale: compact ? 0.7 : 0.9 },
    { ratios: [0.65, 0.59, 0.71, 0.54], variant: 3, prefRight: false, scale: compact ? 0.72 : 0.92 },
    { ratios: [0.85, 0.79, 0.89, 0.75], variant: 4, prefRight: true, scale: compact ? 0.68 : 0.88 },
  ];

  groveSpecs.forEach((spec, gi) => {
    let placedTree = false;
    for (const ratio of spec.ratios) {
      if (placedTree) break;
      const baseY = clamp(unit5.yStart + span * ratio, unit5.yStart + 92, unit5.yEnd - 86);
      const primaryRight = preferOppositeRightAtY(baseY, spec.prefRight);
      for (const onRight of [primaryRight, !primaryRight]) {
        if (placedTree) break;
        const side: -1 | 1 = onRight ? 1 : -1;
        for (const dy of [0, -28, 28, -56, 56]) {
          if (placedTree) break;
          const ty = r(clamp(baseY + dy, unit5.yStart + 86, unit5.yEnd - 82));
          const effW = zoneWeightAtY(ty, unit5, 120, 120);
          if (effW < 0.4) continue;
          const riverX = sampleRiverXAtY(riverDense, ty, width / 2);
          const xCandidates = compact
            ? [
                r(clamp(riverX + side * (riverHalfWidth + 68 + hash01(gi * 29 + 5) * 24), 58, width - 58)),
                r(onRight ? width - (64 + hash01(gi * 31 + 2) * 22) : 64 + hash01(gi * 31 + 3) * 22),
                r(onRight ? width - 54 : 54),
              ]
            : [
                r(onRight ? width - (86 + hash01(gi * 31 + 2) * 44) : 86 + hash01(gi * 31 + 3) * 44),
                r(clamp(riverX + side * (riverHalfWidth + 110 + hash01(gi * 29 + 5) * 38), 68, width - 68)),
              ];
          for (const tx of xCandidates) {
            if (
              tryPlaceZoneProp(
                {
                  kind: 'acacia',
                  x: tx,
                  y: ty,
                  scale: spec.scale,
                  flip: onRight,
                  variant: spec.variant,
                  opacity: effW < 0.96 ? r(0.45 + effW * 0.55) : undefined,
                  zoneWeight: effW,
                },
                compact ? 14 : 20,
                false,
                compact ? 14 : 16,
                true,
              )
            ) {
              groveAnchors.push({ x: tx, y: ty, side, scale: spec.scale });
              placedTree = true;
              break;
            }
          }
        }
      }
    }
  });

  // Fallback sweep so compact mobile always renders at least 2 unclipped fever-tree groves
  if (groveAnchors.length < 2) {
    for (let t = 0.18; t <= 0.85 && groveAnchors.length < 2; t += 0.08) {
      const ty = r(unit5.yStart + span * t);
      const effW = zoneWeightAtY(ty, unit5, 120, 120);
      if (effW < 0.4) continue;
      const primaryRight = preferOppositeRightAtY(ty, groveAnchors.length % 2 === 1);
      for (const onRight of [primaryRight, !primaryRight]) {
        const tx = r(onRight ? width - (compact ? 66 : 82) : (compact ? 66 : 82));
        const sc = compact ? 0.68 : 0.88;
        if (
          tryPlaceZoneProp(
            {
              kind: 'acacia',
              x: tx,
              y: ty,
              scale: sc,
              flip: onRight,
              variant: groveAnchors.length % 2 === 0 ? 3 : 4,
              zoneWeight: effW,
            },
            compact ? 13 : 18,
            false,
            12,
            true,
          )
        ) {
          groveAnchors.push({ x: tx, y: ty, side: onRight ? 1 : -1, scale: sc });
          break;
        }
      }
    }
  }

  // 2. Natural shrub shelters, nursery hideaways & soft earth floors tucked under fever-tree canopies
  groveAnchors.forEach((ga, gi) => {
    const inward = -ga.side;
    const shelterOffsets: Array<{ dx: number; dy: number; kind: 'scrubBush' | 'thornBush'; sc: number; v: number }> = [
      { dx: inward * (compact ? 22 : 28), dy: 14, kind: 'scrubBush', sc: compact ? 0.72 : 0.88, v: gi % 3 },
      { dx: ga.side * (compact ? 18 : 24), dy: 17, kind: 'thornBush', sc: compact ? 0.66 : 0.82, v: (gi + 1) % 3 },
      { dx: inward * (compact ? 12 : 18), dy: 24, kind: 'scrubBush', sc: compact ? 0.62 : 0.78, v: (gi + 2) % 3 },
    ];
    let shrubsAdded = 0;
    for (let bi = 0; bi < shelterOffsets.length && shrubsAdded < 2; bi++) {
      const bo = shelterOffsets[bi]!;
      const bx = r(clamp(ga.x + bo.dx, compact ? 28 : 20, width - (compact ? 28 : 20)));
      const by = r(ga.y + bo.dy);
      const effW = zoneWeightAtY(by, unit5, 120, 120);
      if (effW < 0.25) continue;
      if (
        isZonePropClear(bx, by, 9, nodes, seps, crossings, riverDense, riverHalfWidth, width, false) &&
        distanceToRiver(bx, by, riverDense) >= riverHalfWidth + 14
      ) {
        zoneProps.push({
          kind: bo.kind,
          x: bx,
          y: by,
          scale: bo.sc,
          flip: (gi + bi) % 2 === 1,
          variant: bo.v,
          biome: 'savanna',
          opacity: effW < 0.96 ? r(0.44 + effW * 0.56) : undefined,
          zoneId: SAVANNA_ZONE5_ID,
          zoneWeight: effW,
        });
        shrubsAdded++;
      }
    }

    // Feathery grass tufts & small resting stone framing the under-canopy shelter
    const tuftOffsets = [
      { dx: inward * (compact ? 30 : 38), dy: 24, kind: (gi % 2 === 0 ? 'moistGrass' : 'dryGrass') as BankPropKind, v: gi % 3 },
      { dx: ga.side * (compact ? 16 : 24), dy: 26, kind: 'dryGrass' as BankPropKind, v: (gi + 1) % 3 },
    ];
    tuftOffsets.forEach((to, ti) => {
      const gx = r(clamp(ga.x + to.dx, 22, width - 22));
      const gy = r(ga.y + to.dy);
      const effW = zoneWeightAtY(gy, unit5, 120, 120);
      if (effW < 0.22) return;
      if (
        isZonePropClear(gx, gy, 7, nodes, seps, crossings, riverDense, riverHalfWidth, width, false) &&
        distanceToRiver(gx, gy, riverDense) >= riverHalfWidth + 13
      ) {
        zoneProps.push({
          kind: to.kind,
          x: gx,
          y: gy,
          scale: compact ? 0.76 : 0.9,
          flip: (gi + ti) % 2 === 0,
          variant: to.v,
          biome: 'savanna',
          opacity: effW < 0.96 ? r(0.4 + effW * 0.6) : undefined,
          zoneId: SAVANNA_ZONE5_ID,
          zoneWeight: effW,
        });
      }
    });

    // Soft shaded resting earth beneath the fever-tree shelter
    const ex = r(clamp(ga.x + inward * (compact ? 16 : 22), 26, width - 26));
    const ey = r(ga.y + 18);
    const ew = zoneWeightAtY(ey, unit5, 120, 120);
    if (ew >= 0.25 && isGroundClear(ex, ey, 14)) {
      zoneProps.push({
        kind: 'softEarth',
        x: ex,
        y: ey,
        scale: compact ? 0.88 : 1.04,
        flip: ga.side > 0,
        variant: gi % 2,
        biome: 'savanna',
        opacity: r(clamp(0.36 + ew * 0.56, 0.24, 0.9)),
        zoneId: SAVANNA_ZONE5_ID,
        zoneWeight: ew,
      });
    }
  });

  // Secondary tucked shrub-cluster shelters (paired bushes + low stone/grass) in open riverbank pockets
  const shelterRatios = [0.29, 0.54, 0.76];
  for (let bi = 0; bi < shelterRatios.length; bi++) {
    const baseY = unit5.yStart + span * shelterRatios[bi]!;
    const prefRight = preferOppositeRightAtY(baseY, bi % 2 === 0);
    let placedShelter = false;
    for (const onRight of [prefRight, !prefRight]) {
      if (placedShelter) break;
      const bx = r(onRight ? width - (compact ? 46 : 64) : (compact ? 46 : 64));
      for (const dy of [0, -28, 28]) {
        const by = r(clamp(baseY + dy, unit5.yStart + 74, unit5.yEnd - 56));
        const effW = zoneWeightAtY(by, unit5, 120, 120);
        if (effW < 0.4) continue;
        if (
          tryPlaceZoneProp(
            {
              kind: bi % 2 === 0 ? 'scrubBush' : 'thornBush',
              x: bx,
              y: by,
              scale: compact ? 0.74 : 0.9,
              flip: onRight,
              variant: bi % 3,
              opacity: effW < 0.96 ? r(0.42 + effW * 0.58) : undefined,
              zoneWeight: effW,
            },
            10,
            false,
          )
        ) {
          const inward = onRight ? -1 : 1;
          const sx = r(clamp(bx + inward * (compact ? 18 : 24), 24, width - 24));
          const sy = r(by + 10);
          if (isZonePropClear(sx, sy, 8, nodes, seps, crossings, riverDense, riverHalfWidth, width, false)) {
            zoneProps.push({
              kind: bi % 2 === 0 ? 'thornBush' : 'scrubBush',
              x: sx,
              y: sy,
              scale: compact ? 0.58 : 0.74,
              flip: !onRight,
              variant: (bi + 1) % 3,
              biome: 'savanna',
              opacity: effW < 0.96 ? r(0.38 + effW * 0.6) : undefined,
              zoneId: SAVANNA_ZONE5_ID,
              zoneWeight: effW,
            });
          }
          const gx = r(clamp(bx + inward * (compact ? 26 : 34), 22, width - 22));
          const gy = r(by + 18);
          if (isZonePropClear(gx, gy, 7, nodes, seps, crossings, riverDense, riverHalfWidth, width, false)) {
            zoneProps.push({
              kind: bi === 1 ? 'moistGrass' : 'dryGrass',
              x: gx,
              y: gy,
              scale: compact ? 0.72 : 0.88,
              flip: onRight,
              variant: (bi + 2) % 3,
              biome: 'savanna',
              opacity: effW < 0.96 ? r(0.36 + effW * 0.62) : undefined,
              zoneId: SAVANNA_ZONE5_ID,
              zoneWeight: effW,
            });
          }
          placedShelter = true;
          break;
        }
      }
    }
  }

  // 3. Gentle riverside soft-earth patches, pebbles & feathery bank tufts along the existing river
  const bankStep = compact ? 138 : 132;
  for (let row = 0, ty = unit5.yStart + 24; ty <= unit5.yEnd + 72; row++, ty += bankStep) {
    const w = zoneWeightAtY(ty, unit5, 120, 120);
    if (w < 0.16) continue;
    const prefSide: -1 | 1 = row % 2 === 0 ? 1 : -1;
    let placedPatch = false;
    for (const side of [prefSide, (prefSide * -1) as -1 | 1]) {
      if (placedPatch) break;
      for (const dy of [0, -22, 22]) {
        const py = r(ty + dy);
        const effW = zoneWeightAtY(py, unit5, 120, 120);
        if (effW < 0.16) continue;
        const riverX = sampleRiverXAtY(riverDense, py, width / 2);
        const bankDist = compact ? 26 + hash01(row * 19 + 7) * 18 : 34 + hash01(row * 19 + 7) * 28;
        const px = r(riverX + side * (riverHalfWidth + bankDist));
        if (px < 24 || px > width - 24) continue;
        if (isGroundClear(px, py, 14)) {
          zoneProps.push({
            kind: 'softEarth',
            x: px,
            y: py,
            scale: compact ? r(0.8 + hash01(row * 11) * 0.14) : r(0.96 + hash01(row * 11) * 0.14),
            flip: side > 0,
            variant: row % 2,
            biome: 'savanna',
            opacity: r(clamp(0.3 + effW * 0.58, 0.22, 0.88)),
            zoneId: SAVANNA_ZONE5_ID,
            zoneWeight: effW,
          });
          placedPatch = true;
          break;
        }
      }
    }

    const oppSide = (prefSide * -1) as -1 | 1;
    const gy = r(ty + 26);
    const gw = zoneWeightAtY(gy, unit5, 120, 120);
    if (gw >= 0.22) {
      const riverX = sampleRiverXAtY(riverDense, gy, width / 2);
      const gx = r(riverX + oppSide * (riverHalfWidth + (compact ? 22 + hash01(row * 23) * 14 : 30 + hash01(row * 23) * 22)));
      tryPlaceZoneProp(
        {
          kind: row % 4 === 0 ? 'sandStone' : row % 3 === 0 ? 'moistGrass' : 'dryGrass',
          x: gx,
          y: gy,
          scale: compact ? r(0.74 + gw * 0.12) : r(0.88 + gw * 0.12),
          flip: oppSide > 0,
          variant: row % 4 === 0 ? 0 : row % 3,
          opacity: gw < 0.96 ? r(0.34 + gw * 0.64) : undefined,
          zoneWeight: gw,
        },
        8,
        false,
        6,
      );
    }
  }

  // 4. Smooth 4->5 (gathering grove -> fever-tree grove) and 5->6 (fever-tree grove -> open savanna) transition anchors
  const transAnchors: Array<{ y: number; onRight: boolean; kind: BankPropKind; v: number }> = [
    { y: unit5.yStart + 22, onRight: true, kind: 'dryGrass', v: 0 },
    { y: unit5.yStart + 56, onRight: false, kind: 'sandStone', v: 0 },
    { y: unit5.yEnd - 20, onRight: false, kind: 'moistGrass', v: 1 },
    { y: unit5.yEnd + 28, onRight: true, kind: 'dryGrass', v: 2 },
    { y: unit5.yEnd + 66, onRight: false, kind: 'sandStone', v: 0 },
  ];
  transAnchors.forEach((ta, idx) => {
    const w = zoneWeightAtY(ta.y, unit5, 120, 120);
    if (w < 0.14) return;
    const tx = r(ta.onRight ? width - (compact ? 42 + idx * 4 : 84) : (compact ? 42 + idx * 4 : 84));
    tryPlaceZoneProp(
      {
        kind: ta.kind,
        x: tx,
        y: r(ta.y),
        scale: compact ? 0.76 : 0.92,
        flip: ta.onRight,
        variant: ta.v,
        opacity: r(clamp(0.26 + w * 0.66, 0.18, 0.9)),
        zoneWeight: w,
      },
      8,
    );
  });

  return zoneProps;
}

/**
 * Builds Zone 6 («Разум, память и социальное познание» / `unit:slon-6`) quiet savanna clearing:
 * aged spreading acacias (variants 5 & 6 with weathered furrowed bark & living crowns),
 * muted clearing pockets with dry fallen branches & leaf litter (sandHollow variants 3 & 4),
 * calm natural weathered stone waymarkers (sandStone variants 2 & 3) placed in free pockets
 * near trail bends & river crossings, plus sparse dry grass and smooth 5->6 / 6->7 transitions.
 * Strictly terrestrial and non-macabre (zero bones/skulls/tusks/cemetery motifs); keeps the
 * single existing river untouched and respects isZonePropClear, castSide, mobile .node-tag,
 * fords, and inter-node obstacles.
 */
export function buildSavannaZone6Props(params: {
  unit6: JungleUnitBand;
  nodes: readonly JungleNodeSpot[];
  seps: readonly JungleSepSpot[];
  crossings: readonly RiverCrossing[];
  riverDense: readonly Point2D[];
  riverHalfWidth: number;
  width: number;
  compact: boolean;
}): BankProp[] {
  const { unit6, nodes, seps, crossings, riverDense, riverHalfWidth, width, compact } = params;
  const span = unit6.yEnd - unit6.yStart;
  if (span < 120 || width <= 0) return [];

  const zoneProps: BankProp[] = [];
  const placedZone: Array<{ x: number; y: number; r: number }> = [];

  const isGroundClear = (x: number, y: number, radius: number): boolean => {
    if (x < 22 || x > width - 22) return false;
    if (distanceToRiver(x, y, riverDense) < riverHalfWidth + radius * 0.72 + 7) return false;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      if (Math.hypot(x - n.x, y - n.y) < 46 + radius * 0.55) return false;
      if (n.hasCast && n.castSide) {
        const castCenterX = n.castSide === 'left' ? n.x - (compact ? 140 : 148) : n.x + (compact ? 140 : 148);
        if (Math.abs(x - castCenterX) < (compact ? 50 : 54) + radius * 0.55 && Math.abs(y - n.y) < 48 + radius * 0.55) {
          return false;
        }
      }
      if (compact) {
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        const padX = Math.max(20, radius * 1.1);
        const padY = Math.max(14, radius * 0.65);
        if (x >= tagLeft - padX && x <= tagRight + padX && y >= n.y + 16 - padY && y <= n.y + 98 + padY) {
          return false;
        }
      }
      if (i + 1 < nodes.length) {
        const next = nodes[i + 1]!;
        const dySpan = next.y - n.y;
        if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
          const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
          const obsY = (n.y + next.y) / 2;
          if (Math.abs(x - obsX) < 56 + radius * 0.45 && Math.abs(y - obsY) < 28 + radius * 0.45) {
            return false;
          }
        }
      }
    }
    for (const sep of seps) {
      if (Math.abs(x - width / 2) < 152 && Math.abs(y - sep.y) < 36) return false;
    }
    for (const c of crossings) {
      if (Math.hypot(x - c.x, y - c.y) < 38 + radius * 0.5) return false;
    }
    return true;
  };

  /** Keeps wide aged acacia crowns strictly inside viewport edges and away from UI/nodes/obstacles. */
  const isCanopyClear = (x: number, y: number, scale: number): boolean => {
    const canopyHalfW = 38 * scale;
    const canopyTop = y - 38 * scale;
    const canopyBot = y + 26 * scale;
    if (x - canopyHalfW < 6 || x + canopyHalfW > width - 6) return false;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      if (Math.hypot(x - n.x, y - n.y) < 58 + canopyHalfW * 0.65) return false;
      if (n.hasCast && n.castSide) {
        const castCenterX = n.castSide === 'left' ? n.x - (compact ? 140 : 148) : n.x + (compact ? 140 : 148);
        if (Math.abs(x - castCenterX) < (compact ? 56 : 62) + canopyHalfW && canopyBot >= n.y - 44 && canopyTop <= n.y + 44) {
          return false;
        }
      }
      if (compact) {
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        if (x + canopyHalfW >= tagLeft - 8 && x - canopyHalfW <= tagRight + 8 && canopyBot >= n.y + 14 && canopyTop <= n.y + 102) {
          return false;
        }
      }
      if (i + 1 < nodes.length) {
        const next = nodes[i + 1]!;
        const dySpan = next.y - n.y;
        if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
          const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
          const obsY = (n.y + next.y) / 2;
          if (Math.abs(x - obsX) < 56 + canopyHalfW * 0.55 && canopyBot >= obsY - 26 && canopyTop <= obsY + 26) {
            return false;
          }
        }
      }
    }
    for (const sep of seps) {
      if (Math.abs(x - width / 2) < 154 + canopyHalfW * 0.7 && canopyBot >= sep.y - 34 && canopyTop <= sep.y + 34) {
        return false;
      }
    }
    return true;
  };

  const tryPlaceZoneProp = (
    prop: BankProp,
    radius: number,
    allowEdgeBleed = false,
    minRiverExtra = 7,
    checkCanopy = false,
  ): boolean => {
    if (!isZonePropClear(prop.x, prop.y, radius, nodes, seps, crossings, riverDense, riverHalfWidth, width, allowEdgeBleed)) {
      return false;
    }
    if (distanceToRiver(prop.x, prop.y, riverDense) < riverHalfWidth + radius * 0.72 + minRiverExtra) {
      return false;
    }
    if (checkCanopy && !isCanopyClear(prop.x, prop.y, prop.scale)) {
      return false;
    }
    for (const p of placedZone) {
      if (Math.hypot(prop.x - p.x, prop.y - p.y) < p.r + radius) return false;
    }
    placedZone.push({ x: prop.x, y: prop.y, r: radius });
    zoneProps.push({ ...prop, biome: 'savanna', zoneId: SAVANNA_ZONE6_ID });
    return true;
  };

  const preferOppositeRightAtY = (y: number, fallbackRight: boolean): boolean => {
    let bestDist = Infinity;
    let bestBank: 'left' | 'right' | null = null;
    for (let i = 0; i < nodes.length; i++) {
      const d = Math.abs(nodes[i]!.y - y);
      if (d < bestDist) {
        bestDist = d;
        bestBank = nodes[i]!.bank;
      }
    }
    if (!bestBank) return fallbackRight;
    return bestBank === 'left';
  };

  // 1. Old gnarled spreading acacias (variants 5 & 6) framing a quiet clearing in open riverbank bays
  const elderAnchors: Array<{ x: number; y: number; side: -1 | 1; scale: number }> = [];
  const elderSpecs: Array<{
    ratios: number[];
    variant: 5 | 6;
    prefRight: boolean;
    scale: number;
  }> = [
    { ratios: [0.09, 0.13, 0.06, 0.19], variant: 5, prefRight: false, scale: compact ? 0.78 : 0.96 },
    { ratios: [0.31, 0.27, 0.36, 0.23], variant: 6, prefRight: true, scale: compact ? 0.76 : 0.94 },
    { ratios: [0.51, 0.47, 0.55, 0.43], variant: 5, prefRight: true, scale: compact ? 0.78 : 0.96 },
    { ratios: [0.71, 0.68, 0.75, 0.63], variant: 6, prefRight: false, scale: compact ? 0.76 : 0.94 },
    { ratios: [0.89, 0.85, 0.92, 0.81], variant: 5, prefRight: true, scale: compact ? 0.74 : 0.92 },
  ];

  elderSpecs.forEach((spec, gi) => {
    let placedTree = false;
    for (const ratio of spec.ratios) {
      if (placedTree) break;
      const baseY = clamp(unit6.yStart + span * ratio, unit6.yStart + 92, unit6.yEnd - 86);
      const primaryRight = preferOppositeRightAtY(baseY, spec.prefRight);
      for (const onRight of [primaryRight, !primaryRight]) {
        if (placedTree) break;
        const side: -1 | 1 = onRight ? 1 : -1;
        for (const dy of [0, -28, 28, -56, 56]) {
          if (placedTree) break;
          const ty = r(clamp(baseY + dy, unit6.yStart + 86, unit6.yEnd - 82));
          const effW = zoneWeightAtY(ty, unit6, 120, 120);
          if (effW < 0.4) continue;
          const riverX = sampleRiverXAtY(riverDense, ty, width / 2);
          const xCandidates = compact
            ? [
                r(clamp(riverX + side * (riverHalfWidth + 68 + hash01(gi * 37 + 7) * 24), 58, width - 58)),
                r(onRight ? width - (64 + hash01(gi * 41 + 3) * 22) : 64 + hash01(gi * 41 + 5) * 22),
                r(onRight ? width - 56 : 56),
              ]
            : [
                r(onRight ? width - (88 + hash01(gi * 41 + 3) * 44) : 88 + hash01(gi * 41 + 5) * 44),
                r(clamp(riverX + side * (riverHalfWidth + 112 + hash01(gi * 37 + 7) * 38), 72, width - 72)),
              ];
          for (const tx of xCandidates) {
            if (
              tryPlaceZoneProp(
                {
                  kind: 'acacia',
                  x: tx,
                  y: ty,
                  scale: spec.scale,
                  flip: onRight,
                  variant: spec.variant,
                  opacity: effW < 0.96 ? r(0.45 + effW * 0.55) : undefined,
                  zoneWeight: effW,
                },
                compact ? 15 : 21,
                false,
                compact ? 14 : 16,
                true,
              )
            ) {
              elderAnchors.push({ x: tx, y: ty, side, scale: spec.scale });
              placedTree = true;
              break;
            }
          }
        }
      }
    }
  });

  // Fallback sweep so compact mobile always displays at least 2 unclipped old acacias
  if (elderAnchors.length < 2) {
    for (let t = 0.16; t <= 0.86 && elderAnchors.length < 2; t += 0.08) {
      const ty = r(unit6.yStart + span * t);
      const effW = zoneWeightAtY(ty, unit6, 120, 120);
      if (effW < 0.4) continue;
      const primaryRight = preferOppositeRightAtY(ty, elderAnchors.length % 2 === 1);
      for (const onRight of [primaryRight, !primaryRight]) {
        const tx = r(onRight ? width - (compact ? 66 : 84) : (compact ? 66 : 84));
        const sc = compact ? 0.68 : 0.9;
        if (
          tryPlaceZoneProp(
            {
              kind: 'acacia',
              x: tx,
              y: ty,
              scale: sc,
              flip: onRight,
              variant: elderAnchors.length % 2 === 0 ? 5 : 6,
              zoneWeight: effW,
            },
            compact ? 14 : 19,
            false,
            12,
            true,
          )
        ) {
          elderAnchors.push({ x: tx, y: ty, side: onRight ? 1 : -1, scale: sc });
          break;
        }
      }
    }
  }

  // 2. Under-canopy quiet leaf litter, dry fallen branches, soft shaded earth & calm low scrub
  elderAnchors.forEach((ea, gi) => {
    const inward = -ea.side;
    // Fallen dry branch & scattered leaf litter resting quietly near the root shadow
    const branchOffsets = [
      { dx: inward * (compact ? 20 : 28), dy: 16, variant: 3 as const },
      { dx: ea.side * (compact ? 14 : 22), dy: 20, variant: 4 as const },
    ];
    for (const bo of branchOffsets) {
      const bx = r(clamp(ea.x + bo.dx, 26, width - 26));
      const by = r(ea.y + bo.dy);
      const bw = zoneWeightAtY(by, unit6, 120, 120);
      if (bw >= 0.25 && isGroundClear(bx, by, 13)) {
        zoneProps.push({
          kind: 'sandHollow',
          x: bx,
          y: by,
          scale: compact ? 0.96 : 1.08,
          flip: (gi + bo.variant) % 2 === 1,
          variant: bo.variant,
          biome: 'savanna',
          opacity: r(clamp(0.48 + bw * 0.48, 0.32, 0.94)),
          zoneId: SAVANNA_ZONE6_ID,
          zoneWeight: bw,
        });
      }
    }

    // One quiet low bush or thorn twig tucked gently at the clearing edge of the old crown
    const shrubCandidates = [
      { dx: ea.side * (compact ? 22 : 30), dy: 14, kind: (gi % 2 === 0 ? 'scrubBush' : 'thornBush') as 'scrubBush' | 'thornBush' },
      { dx: inward * (compact ? 26 : 34), dy: 22, kind: 'thornBush' as const },
    ];
    for (const sc of shrubCandidates) {
      const sx = r(clamp(ea.x + sc.dx, compact ? 28 : 22, width - (compact ? 28 : 22)));
      const sy = r(ea.y + sc.dy);
      const sw = zoneWeightAtY(sy, unit6, 120, 120);
      if (
        sw >= 0.25 &&
        isZonePropClear(sx, sy, 9, nodes, seps, crossings, riverDense, riverHalfWidth, width, false) &&
        distanceToRiver(sx, sy, riverDense) >= riverHalfWidth + 14
      ) {
        zoneProps.push({
          kind: sc.kind,
          x: sx,
          y: sy,
          scale: compact ? 0.64 : 0.8,
          flip: gi % 2 === 1,
          variant: (gi + 1) % 3,
          biome: 'savanna',
          opacity: sw < 0.96 ? r(0.4 + sw * 0.56) : undefined,
          zoneId: SAVANNA_ZONE6_ID,
          zoneWeight: sw,
        });
        break;
      }
    }

    // Sparse dry grass blades anchoring the shaded ground
    const gx = r(clamp(ea.x + inward * (compact ? 30 : 38), 22, width - 22));
    const gy = r(ea.y + 25);
    const gw = zoneWeightAtY(gy, unit6, 120, 120);
    if (
      gw >= 0.22 &&
      isZonePropClear(gx, gy, 7, nodes, seps, crossings, riverDense, riverHalfWidth, width, false) &&
      distanceToRiver(gx, gy, riverDense) >= riverHalfWidth + 12
    ) {
      zoneProps.push({
        kind: 'dryGrass',
        x: gx,
        y: gy,
        scale: compact ? 0.72 : 0.86,
        flip: gi % 2 === 0,
        variant: gi % 3,
        biome: 'savanna',
        opacity: gw < 0.96 ? r(0.36 + gw * 0.6) : undefined,
        zoneId: SAVANNA_ZONE6_ID,
        zoneWeight: gw,
      });
    }
  });

  // 3. Calm natural weathered stone waymarkers (sandStone variants 2 & 3) near trail bends & river crossings
  const waymarkerPoints: Array<{ x: number; y: number; side: -1 | 1; variant: 2 | 3 }> = [];

  // Prefer genuine bend/crossing pockets inside Unit 6 first
  const unitCrossings = crossings.filter((c) => c.y >= unit6.yStart + 44 && c.y <= unit6.yEnd - 44);
  unitCrossings.forEach((c, ci) => {
    if (waymarkerPoints.length >= 4) return;
    const prefRight = preferOppositeRightAtY(c.y, ci % 2 === 0);
    let placedStone = false;
    for (const onRight of [prefRight, !prefRight]) {
      if (placedStone) break;
      const side: -1 | 1 = onRight ? 1 : -1;
      for (const dy of [-34, 34, -52, 52]) {
        if (placedStone) break;
        const wy = r(clamp(c.y + dy, unit6.yStart + 58, unit6.yEnd - 56));
        const effW = zoneWeightAtY(wy, unit6, 120, 120);
        if (effW < 0.35) continue;
        const riverX = sampleRiverXAtY(riverDense, wy, width / 2);
        const wx = r(clamp(riverX + side * (riverHalfWidth + (compact ? 42 + (ci % 2) * 14 : 64 + (ci % 2) * 18)), 34, width - 34));
        const v: 2 | 3 = ci % 2 === 0 ? 2 : 3;
        if (
          tryPlaceZoneProp(
            {
              kind: 'sandStone',
              x: wx,
              y: wy,
              scale: compact ? 0.88 : 1.04,
              flip: onRight,
              variant: v,
              opacity: effW < 0.96 ? r(0.44 + effW * 0.56) : undefined,
              zoneWeight: effW,
            },
            compact ? 11 : 14,
            false,
            10,
          )
        ) {
          waymarkerPoints.push({ x: wx, y: wy, side, variant: v });
          placedStone = true;
          break;
        }
      }
    }
  });

  // Ensure 4-5 calm stone waymarkers span Unit 6 bends (including 5->6, mid, and 6->7)
  const markerRatios = [0.18, 0.42, 0.64, 0.84, 0.91];
  for (let mi = 0; mi < markerRatios.length && waymarkerPoints.length < 5; mi++) {
    const baseY = unit6.yStart + span * markerRatios[mi]!;
    if (waymarkerPoints.some((wp) => Math.abs(wp.y - baseY) < 145)) continue;
    const prefRight = preferOppositeRightAtY(baseY, mi % 2 === 1);
    let placedStone = false;
    for (const onRight of [prefRight, !prefRight]) {
      if (placedStone) break;
      const side: -1 | 1 = onRight ? 1 : -1;
      for (const dy of [0, -28, 28, -54, 54]) {
        if (placedStone) break;
        const wy = r(clamp(baseY + dy, unit6.yStart + 64, unit6.yEnd - 58));
        const effW = zoneWeightAtY(wy, unit6, 120, 120);
        if (effW < 0.35) continue;
        const riverX = sampleRiverXAtY(riverDense, wy, width / 2);
        const wxCandidates = [
          r(clamp(riverX + side * (riverHalfWidth + (compact ? 42 : 66)), 34, width - 34)),
          r(onRight ? width - (compact ? 46 : 74) : (compact ? 46 : 74)),
        ];
        const v: 2 | 3 = waymarkerPoints.length % 2 === 0 ? 2 : 3;
        for (const wx of wxCandidates) {
          if (
            tryPlaceZoneProp(
              {
                kind: 'sandStone',
                x: wx,
                y: wy,
                scale: compact ? 0.86 : 1.02,
                flip: onRight,
                variant: v,
                opacity: effW < 0.96 ? r(0.44 + effW * 0.56) : undefined,
                zoneWeight: effW,
              },
              compact ? 11 : 14,
              false,
              10,
            )
          ) {
            waymarkerPoints.push({ x: wx, y: wy, side, variant: v });
            placedStone = true;
            break;
          }
        }
      }
    }
  }

  // Soft fallen-leaf patch or resting dry grass framing each stone waymarker
  waymarkerPoints.forEach((wp, wi) => {
    const inward = -wp.side;
    const lx = r(clamp(wp.x + inward * (compact ? 16 : 22), 24, width - 24));
    const ly = r(wp.y + 12);
    const lw = zoneWeightAtY(ly, unit6, 120, 120);
    if (lw >= 0.25 && isGroundClear(lx, ly, 12)) {
      zoneProps.push({
        kind: 'sandHollow',
        x: lx,
        y: ly,
        scale: compact ? 0.78 : 0.94,
        flip: wi % 2 === 0,
        variant: wi % 2 === 0 ? 4 : 3,
        biome: 'savanna',
        opacity: r(clamp(0.36 + lw * 0.52, 0.24, 0.88)),
        zoneId: SAVANNA_ZONE6_ID,
        zoneWeight: lw,
      });
    }
  });

  // 4. Quiet clearing ground details: alternating dry fallen branches, leaf-litter hollows, soft earth & dry tufts
  const bankStep = compact ? 148 : 140;
  for (let row = 0, ty = unit6.yStart + 28; ty <= unit6.yEnd + 72; row++, ty += bankStep) {
    const w = zoneWeightAtY(ty, unit6, 120, 120);
    if (w < 0.16) continue;
    const prefSide: -1 | 1 = row % 2 === 0 ? 1 : -1;
    let placedFloor = false;
    for (const side of [prefSide, (prefSide * -1) as -1 | 1]) {
      if (placedFloor) break;
      for (const dy of [0, -24, 24]) {
        const py = r(ty + dy);
        const effW = zoneWeightAtY(py, unit6, 120, 120);
        if (effW < 0.16) continue;
        const riverX = sampleRiverXAtY(riverDense, py, width / 2);
        const bankDist = compact ? 28 + hash01(row * 29 + 5) * 20 : 38 + hash01(row * 29 + 5) * 30;
        const px = r(riverX + side * (riverHalfWidth + bankDist));
        if (px < 24 || px > width - 24) continue;
        if (isGroundClear(px, py, 14)) {
          const useLitter = row % 2 === 0;
          zoneProps.push({
            kind: useLitter ? 'sandHollow' : 'softEarth',
            x: px,
            y: py,
            scale: compact ? r(0.88 + hash01(row * 13) * 0.14) : r(1.0 + hash01(row * 13) * 0.14),
            flip: side > 0,
            variant: useLitter ? (row % 4 === 0 ? 3 : 4) : row % 2,
            biome: 'savanna',
            opacity: r(clamp(0.38 + effW * 0.54, 0.26, 0.92)),
            zoneId: SAVANNA_ZONE6_ID,
            zoneWeight: effW,
          });
          placedFloor = true;
          break;
        }
      }
    }

    const oppSide = (prefSide * -1) as -1 | 1;
    const gy = r(ty + 28);
    const gw = zoneWeightAtY(gy, unit6, 120, 120);
    if (gw >= 0.22) {
      const riverX = sampleRiverXAtY(riverDense, gy, width / 2);
      const gx = r(riverX + oppSide * (riverHalfWidth + (compact ? 24 + hash01(row * 31) * 14 : 32 + hash01(row * 31) * 22)));
      tryPlaceZoneProp(
        {
          kind: row % 3 === 0 ? 'sandStone' : 'dryGrass',
          x: gx,
          y: gy,
          scale: compact ? r(0.72 + gw * 0.12) : r(0.86 + gw * 0.12),
          flip: oppSide > 0,
          variant: row % 3 === 0 ? 0 : row % 3,
          opacity: gw < 0.96 ? r(0.34 + gw * 0.62) : undefined,
          zoneWeight: gw,
        },
        8,
        false,
        6,
      );
    }
  }

  // 5. Smooth 5->6 (fever-tree grove -> quiet old-acacia clearing) and 6->7 (quiet clearing -> ancient open savanna) transition anchors
  const transAnchors: Array<{ y: number; onRight: boolean; kind: BankPropKind; v: number }> = [
    { y: unit6.yStart + 24, onRight: false, kind: 'dryGrass', v: 1 },
    { y: unit6.yStart + 58, onRight: true, kind: 'sandHollow', v: 4 },
    { y: unit6.yEnd - 22, onRight: true, kind: 'dryGrass', v: 2 },
    { y: unit6.yEnd + 26, onRight: false, kind: 'sandStone', v: 0 },
    { y: unit6.yEnd + 64, onRight: true, kind: 'dryGrass', v: 0 },
  ];
  transAnchors.forEach((ta, idx) => {
    const w = zoneWeightAtY(ta.y, unit6, 120, 120);
    if (w < 0.14) return;
    const tx = r(ta.onRight ? width - (compact ? 44 + idx * 4 : 84) : (compact ? 44 + idx * 4 : 84));
    if (ta.kind === 'sandHollow') {
      if (isGroundClear(tx, r(ta.y), 12)) {
        zoneProps.push({
          kind: 'sandHollow',
          x: tx,
          y: r(ta.y),
          scale: compact ? 0.78 : 0.94,
          flip: ta.onRight,
          variant: ta.v,
          biome: 'savanna',
          opacity: r(clamp(0.28 + w * 0.58, 0.18, 0.86)),
          zoneId: SAVANNA_ZONE6_ID,
          zoneWeight: w,
        });
      }
      return;
    }
    tryPlaceZoneProp(
      {
        kind: ta.kind,
        x: tx,
        y: r(ta.y),
        scale: compact ? 0.74 : 0.9,
        flip: ta.onRight,
        variant: ta.v,
        opacity: r(clamp(0.26 + w * 0.64, 0.18, 0.88)),
        zoneWeight: w,
      },
      8,
    );
  });

  return zoneProps;
}

/**
 * Builds Zone 7 («Эволюция, палеонтология и геномика» / `unit:slon-7`) geological savanna props:
 * ancient weathered stratified rock outcrops & stepped sedimentary escarpments along free outer flanks
 * (distinct from Zone 2's rounded granite kopjes), flat layered terrace slabs & stony talus pockets,
 * sparse dry erosion gullies/washes (strictly dry earth, never new rivers or pools), and hardy living
 * savanna acacias/scrub that preserve full canopies at 0% progress and transition smoothly 6->7 and 7->8.
 * Strictly avoids skeletons, bones, tusks, fossil exhibits, DNA diagrams, and museum plaques.
 */
function buildSavannaZone7Props(params: {
  unit7: JungleUnitBand;
  nodes: readonly JungleNodeSpot[];
  seps: readonly JungleSepSpot[];
  crossings: readonly RiverCrossing[];
  riverDense: readonly Point2D[];
  riverHalfWidth: number;
  width: number;
  compact: boolean;
}): BankProp[] {
  const { unit7, nodes, seps, crossings, riverDense, riverHalfWidth, width, compact } = params;
  const span = unit7.yEnd - unit7.yStart;
  if (span < 120 || width <= 0) return [];

  const zoneProps: BankProp[] = [];
  const placedZone: Array<{ x: number; y: number; r: number }> = [];

  const isGroundClear = (x: number, y: number, radius: number): boolean => {
    if (x < 22 || x > width - 22) return false;
    if (distanceToRiver(x, y, riverDense) < riverHalfWidth + radius * 0.72 + 8) return false;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      if (Math.hypot(x - n.x, y - n.y) < 48 + radius * 0.55) return false;
      if (n.hasCast && n.castSide) {
        const castCenterX = n.castSide === 'left' ? n.x - (compact ? 140 : 148) : n.x + (compact ? 140 : 148);
        if (Math.abs(x - castCenterX) < (compact ? 52 : 56) + radius * 0.55 && Math.abs(y - n.y) < 50 + radius * 0.55) {
          return false;
        }
      }
      if (compact) {
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        const padX = Math.max(20, radius * 1.1);
        const padY = Math.max(14, radius * 0.65);
        if (x >= tagLeft - padX && x <= tagRight + padX && y >= n.y + 16 - padY && y <= n.y + 98 + padY) {
          return false;
        }
      }
      if (i + 1 < nodes.length) {
        const next = nodes[i + 1]!;
        const dySpan = next.y - n.y;
        if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
          const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
          const obsY = (n.y + next.y) / 2;
          if (Math.abs(x - obsX) < 58 + radius * 0.5 && Math.abs(y - obsY) < 30 + radius * 0.5) {
            return false;
          }
        }
      }
    }
    for (const sep of seps) {
      if (Math.abs(x - width / 2) < 154 && Math.abs(y - sep.y) < 38) return false;
    }
    for (const c of crossings) {
      if (Math.hypot(x - c.x, y - c.y) < 40 + radius * 0.5) return false;
    }
    return true;
  };

  /** Verifies that an edge-anchored stratified escarpment stays completely clear of nodes, tags, casts, obstacles, seps, and river. */
  const isCliffClear = (onRight: boolean, cy: number, scale: number): boolean => {
    const reachX = 58 * scale;
    const x0 = onRight ? width - reachX : 0;
    const x1 = onRight ? width : reachX;
    const y0 = cy - 38 * scale;
    const y1 = cy + 32 * scale;
    const probeX = onRight ? width - reachX * 0.85 : reachX * 0.85;
    if (distanceToRiver(probeX, cy, riverDense) < riverHalfWidth + 18) return false;
    if (distanceToRiver(probeX, y0 + 8, riverDense) < riverHalfWidth + 14) return false;
    if (distanceToRiver(probeX, y1 - 8, riverDense) < riverHalfWidth + 14) return false;

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      // Node circle clearance (radius ~42px)
      const nearX = clamp(n.x, x0, x1);
      const nearY = clamp(n.y, y0, y1);
      if (Math.hypot(n.x - nearX, n.y - nearY) < 46) return false;

      if (n.hasCast && n.castSide) {
        const castCenterX = n.castSide === 'left' ? n.x - (compact ? 140 : 148) : n.x + (compact ? 140 : 148);
        const castL = castCenterX - (compact ? 52 : 58);
        const castR = castCenterX + (compact ? 52 : 58);
        if (x1 >= castL && x0 <= castR && y1 >= n.y - 48 && y0 <= n.y + 48) {
          return false;
        }
      }

      if (compact) {
        const tagLeft = n.bank === 'right' ? n.x - 66 : n.x - 86;
        const tagRight = n.bank === 'right' ? n.x + 88 : n.x + 66;
        if (x1 >= tagLeft - 8 && x0 <= tagRight + 8 && y1 >= n.y + 12 && y0 <= n.y + 102) {
          return false;
        }
      }

      if (i + 1 < nodes.length) {
        const next = nodes[i + 1]!;
        const dySpan = next.y - n.y;
        if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
          const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
          const obsY = (n.y + next.y) / 2;
          if (x1 >= obsX - 58 && x0 <= obsX + 58 && y1 >= obsY - 30 && y0 <= obsY + 30) {
            return false;
          }
        }
      }
    }

    for (const sep of seps) {
      if (x1 >= width / 2 - 156 && x0 <= width / 2 + 156 && y1 >= sep.y - 36 && y0 <= sep.y + 36) {
        return false;
      }
    }
    for (const c of crossings) {
      const nearX = clamp(c.x, x0, x1);
      const nearY = clamp(c.y, y0, y1);
      if (Math.hypot(c.x - nearX, c.y - nearY) < 40) return false;
    }
    for (const p of placedZone) {
      if (Math.hypot(probeX - p.x, cy - p.y) < p.r + 36) return false;
    }
    return true;
  };

  /** Keeps hardy savanna acacia canopies strictly unclipped inside 390px viewport and clear of UI/nodes/obstacles. */
  const isCanopyClear = (x: number, y: number, scale: number): boolean => {
    const canopyHalfW = 43 * scale;
    const canopyTop = y - 34 * scale;
    const canopyBot = y + 26 * scale;
    if (x - canopyHalfW < 6 || x + canopyHalfW > width - 6) return false;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      if (Math.hypot(x - n.x, y - n.y) < 58 + canopyHalfW * 0.65) return false;
      if (n.hasCast && n.castSide) {
        const castCenterX = n.castSide === 'left' ? n.x - (compact ? 140 : 148) : n.x + (compact ? 140 : 148);
        if (Math.abs(x - castCenterX) < (compact ? 56 : 62) + canopyHalfW && canopyBot >= n.y - 44 && canopyTop <= n.y + 44) {
          return false;
        }
      }
      if (compact) {
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        if (x + canopyHalfW >= tagLeft - 8 && x - canopyHalfW <= tagRight + 8 && canopyBot >= n.y + 14 && canopyTop <= n.y + 102) {
          return false;
        }
      }
      if (i + 1 < nodes.length) {
        const next = nodes[i + 1]!;
        const dySpan = next.y - n.y;
        if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
          const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
          const obsY = (n.y + next.y) / 2;
          if (Math.abs(x - obsX) < 56 + canopyHalfW * 0.55 && canopyBot >= obsY - 26 && canopyTop <= obsY + 26) {
            return false;
          }
        }
      }
    }
    for (const sep of seps) {
      if (Math.abs(x - width / 2) < 154 + canopyHalfW * 0.7 && canopyBot >= sep.y - 34 && canopyTop <= sep.y + 34) {
        return false;
      }
    }
    return true;
  };

  const tryPlaceZoneProp = (
    prop: BankProp,
    radius: number,
    allowEdgeBleed = false,
    minRiverExtra = 8,
    checkCanopy = false,
  ): boolean => {
    if (!isZonePropClear(prop.x, prop.y, radius, nodes, seps, crossings, riverDense, riverHalfWidth, width, allowEdgeBleed)) {
      return false;
    }
    if (distanceToRiver(prop.x, prop.y, riverDense) < riverHalfWidth + radius * 0.72 + minRiverExtra) {
      return false;
    }
    if (checkCanopy && !isCanopyClear(prop.x, prop.y, prop.scale)) {
      return false;
    }
    for (let i = 0; i < nodes.length - 1; i++) {
      const n = nodes[i]!;
      const next = nodes[i + 1]!;
      const dySpan = next.y - n.y;
      if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
        const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
        const obsY = (n.y + next.y) / 2;
        if (Math.abs(prop.x - obsX) < 56 + radius * 0.45 && Math.abs(prop.y - obsY) < 28 + radius * 0.45) {
          return false;
        }
      }
    }
    for (const p of placedZone) {
      if (Math.hypot(prop.x - p.x, prop.y - p.y) < p.r + radius) return false;
    }
    placedZone.push({ x: prop.x, y: prop.y, r: radius });
    zoneProps.push({ ...prop, biome: 'savanna', zoneId: SAVANNA_ZONE7_ID });
    return true;
  };

  const preferOppositeRightAtY = (y: number, fallbackRight: boolean): boolean => {
    let bestDist = Infinity;
    let bestBank: 'left' | 'right' | null = null;
    for (let i = 0; i < nodes.length; i++) {
      const d = Math.abs(nodes[i]!.y - y);
      if (d < bestDist) {
        bestDist = d;
        bestBank = nodes[i]!.bank;
      }
    }
    if (!bestBank) return fallbackRight;
    return bestBank === 'left';
  };

  // 1. Monumental stratified sedimentary rock outcrops & stepped geological escarpments along free outer flanks (variants 4 & 5)
  const strataAnchors: Array<{ x: number; y: number; onRight: boolean; scale: number; variant: 4 | 5 }> = [];
  const escarpmentSpecs: Array<{
    ratios: number[];
    variant: 4 | 5;
    prefRight: boolean;
    scale: number;
  }> = [
    { ratios: [0.14, 0.19, 0.10, 0.24], variant: 4, prefRight: true, scale: compact ? 0.84 : 1.08 },
    { ratios: [0.36, 0.31, 0.41, 0.27], variant: 5, prefRight: false, scale: compact ? 0.82 : 1.06 },
    { ratios: [0.56, 0.51, 0.61, 0.47], variant: 4, prefRight: true, scale: compact ? 0.86 : 1.10 },
    { ratios: [0.76, 0.72, 0.81, 0.68], variant: 5, prefRight: false, scale: compact ? 0.82 : 1.04 },
    { ratios: [0.89, 0.85, 0.92], variant: 4, prefRight: true, scale: compact ? 0.78 : 1.00 },
  ];

  escarpmentSpecs.forEach((spec) => {
    let placedCliff = false;
    for (const ratio of spec.ratios) {
      if (placedCliff) break;
      const baseY = clamp(unit7.yStart + span * ratio, unit7.yStart + 84, unit7.yEnd - 78);
      const primaryRight = preferOppositeRightAtY(baseY, spec.prefRight);
      for (const onRight of [primaryRight, !primaryRight]) {
        if (placedCliff) break;
        for (const dy of [0, -24, 24, -48, 48]) {
          if (placedCliff) break;
          const cy = r(clamp(baseY + dy, unit7.yStart + 76, unit7.yEnd - 74));
          const effW = zoneWeightAtY(cy, unit7, 120, 120);
          if (effW < 0.38) continue;
          if (!isCliffClear(onRight, cy, spec.scale)) continue;
          const cx = onRight ? width : 0;
          const probeX = onRight ? width - 28 * spec.scale : 28 * spec.scale;
          placedZone.push({ x: probeX, y: cy, r: compact ? 30 : 42 });
          zoneProps.push({
            kind: 'cliff',
            x: cx,
            y: cy,
            scale: spec.scale,
            flip: onRight,
            variant: spec.variant,
            biome: 'savanna',
            opacity: effW < 0.96 ? r(0.46 + effW * 0.54) : undefined,
            zoneId: SAVANNA_ZONE7_ID,
            zoneWeight: effW,
          });
          strataAnchors.push({ x: probeX, y: cy, onRight, scale: spec.scale, variant: spec.variant });
          placedCliff = true;
          break;
        }
      }
    }
  });

  // Fallback sweep so compact mobile always renders at least 3 distinct stratified escarpments across Unit 7
  if (strataAnchors.length < 3) {
    for (let t = 0.14; t <= 0.88 && strataAnchors.length < 3; t += 0.08) {
      const cy = r(unit7.yStart + span * t);
      if (strataAnchors.some((a) => Math.abs(a.y - cy) < 160)) continue;
      const effW = zoneWeightAtY(cy, unit7, 120, 120);
      if (effW < 0.36) continue;
      const primaryRight = preferOppositeRightAtY(cy, strataAnchors.length % 2 === 0);
      for (const onRight of [primaryRight, !primaryRight]) {
        const sc = compact ? 0.76 : 0.98;
        if (!isCliffClear(onRight, cy, sc)) continue;
        const cx = onRight ? width : 0;
        const probeX = onRight ? width - 26 * sc : 26 * sc;
        const variant: 4 | 5 = strataAnchors.length % 2 === 0 ? 4 : 5;
        placedZone.push({ x: probeX, y: cy, r: compact ? 28 : 38 });
        zoneProps.push({
          kind: 'cliff',
          x: cx,
          y: cy,
          scale: sc,
          flip: onRight,
          variant,
          biome: 'savanna',
          opacity: effW < 0.96 ? r(0.46 + effW * 0.54) : undefined,
          zoneId: SAVANNA_ZONE7_ID,
          zoneWeight: effW,
        });
        strataAnchors.push({ x: probeX, y: cy, onRight, scale: sc, variant });
        break;
      }
    }
  }

  // 2. Hardy weathered savanna acacias in open flanking bays (living full canopies at 0% progress, unclipped inside 390px)
  const treeAnchors: Array<{ x: number; y: number; side: -1 | 1; scale: number }> = [];
  const treeSpecs: Array<{
    ratios: number[];
    variant: 0 | 1 | 5;
    prefRight: boolean;
    scale: number;
  }> = [
    { ratios: [0.07, 0.11, 0.05, 0.15], variant: 5, prefRight: false, scale: compact ? 0.72 : 0.92 },
    { ratios: [0.44, 0.40, 0.48, 0.34], variant: 1, prefRight: true, scale: compact ? 0.70 : 0.90 },
    { ratios: [0.66, 0.62, 0.70, 0.58], variant: 0, prefRight: false, scale: compact ? 0.72 : 0.92 },
    { ratios: [0.91, 0.87, 0.94, 0.83], variant: 1, prefRight: true, scale: compact ? 0.70 : 0.90 },
  ];

  treeSpecs.forEach((spec, ti) => {
    let placedTree = false;
    for (const ratio of spec.ratios) {
      if (placedTree) break;
      const baseY = clamp(unit7.yStart + span * ratio, unit7.yStart + 76, unit7.yEnd - 74);
      const primaryRight = preferOppositeRightAtY(baseY, spec.prefRight);
      for (const onRight of [primaryRight, !primaryRight]) {
        if (placedTree) break;
        const side: -1 | 1 = onRight ? 1 : -1;
        for (const dy of [0, -26, 26, -52, 52]) {
          if (placedTree) break;
          const ty = r(clamp(baseY + dy, unit7.yStart + 72, unit7.yEnd - 70));
          const effW = zoneWeightAtY(ty, unit7, 120, 120);
          if (effW < 0.35) continue;
          const riverX = sampleRiverXAtY(riverDense, ty, width / 2);
          const xCandidates = compact
            ? [
                r(clamp(riverX + side * (riverHalfWidth + 68 + hash01(ti * 37 + 11) * 20), 60, width - 60)),
                r(onRight ? width - (62 + hash01(ti * 41 + 5) * 20) : 62 + hash01(ti * 41 + 7) * 20),
                r(onRight ? width - 56 : 56),
              ]
            : [
                r(onRight ? width - (92 + hash01(ti * 41 + 5) * 44) : 92 + hash01(ti * 41 + 7) * 44),
                r(clamp(riverX + side * (riverHalfWidth + 112 + hash01(ti * 37 + 11) * 36), 74, width - 74)),
              ];
          for (const tx of xCandidates) {
            if (
              tryPlaceZoneProp(
                {
                  kind: 'acacia',
                  x: tx,
                  y: ty,
                  scale: spec.scale,
                  flip: onRight,
                  variant: spec.variant,
                  opacity: effW < 0.96 ? r(0.46 + effW * 0.54) : undefined,
                  zoneWeight: effW,
                },
                compact ? 15 : 21,
                false,
                compact ? 14 : 16,
                true,
              )
            ) {
              treeAnchors.push({ x: tx, y: ty, side, scale: spec.scale });
              placedTree = true;
              break;
            }
          }
        }
      }
    }
  });

  // Fallback sweep so compact mobile always renders at least 2 unclipped living savanna acacias
  if (treeAnchors.length < 2) {
    for (let t = 0.18; t <= 0.86 && treeAnchors.length < 2; t += 0.08) {
      const ty = r(unit7.yStart + span * t);
      const effW = zoneWeightAtY(ty, unit7, 120, 120);
      if (effW < 0.35) continue;
      const primaryRight = preferOppositeRightAtY(ty, treeAnchors.length % 2 === 1);
      for (const onRight of [primaryRight, !primaryRight]) {
        const tx = r(onRight ? width - (compact ? 64 : 84) : (compact ? 64 : 84));
        const sc = compact ? 0.66 : 0.88;
        if (
          tryPlaceZoneProp(
            {
              kind: 'acacia',
              x: tx,
              y: ty,
              scale: sc,
              flip: onRight,
              variant: treeAnchors.length % 2 === 0 ? 1 : 0,
              zoneWeight: effW,
            },
            compact ? 14 : 19,
            false,
            12,
            true,
          )
        ) {
          treeAnchors.push({ x: tx, y: ty, side: onRight ? 1 : -1, scale: sc });
          break;
        }
      }
    }
  }

  // 3. Layered sedimentary terrace slabs & stony talus pockets (sandStone variants 4 & 5) along dry flanks
  const slabPoints: Array<{ x: number; y: number; side: -1 | 1; variant: 4 | 5 }> = [];
  const slabRatios = [0.12, 0.28, 0.46, 0.62, 0.78, 0.90];
  slabRatios.forEach((ratio, si) => {
    const baseY = unit7.yStart + span * ratio;
    const prefRight = preferOppositeRightAtY(baseY, si % 2 === 0);
    let placedSlab = false;
    for (const onRight of [prefRight, !prefRight]) {
      if (placedSlab) break;
      const side: -1 | 1 = onRight ? 1 : -1;
      for (const dy of [0, -26, 26, -50, 50]) {
        if (placedSlab) break;
        const sy = r(clamp(baseY + dy, unit7.yStart + 58, unit7.yEnd - 54));
        const effW = zoneWeightAtY(sy, unit7, 120, 120);
        if (effW < 0.32) continue;
        const riverX = sampleRiverXAtY(riverDense, sy, width / 2);
        const sxCandidates = [
          r(clamp(riverX + side * (riverHalfWidth + (compact ? 42 + (si % 2) * 14 : 68 + (si % 2) * 18)), 34, width - 34)),
          r(onRight ? width - (compact ? 48 : 78) : (compact ? 48 : 78)),
        ];
        const variant: 4 | 5 = si % 2 === 0 ? 4 : 5;
        for (const sx of sxCandidates) {
          if (
            tryPlaceZoneProp(
              {
                kind: 'sandStone',
                x: sx,
                y: sy,
                scale: compact ? 0.92 : 1.08,
                flip: onRight,
                variant,
                opacity: effW < 0.96 ? r(0.44 + effW * 0.56) : undefined,
                zoneWeight: effW,
              },
              compact ? 12 : 16,
              false,
              10,
            )
          ) {
            slabPoints.push({ x: sx, y: sy, side, variant });
            placedSlab = true;
            break;
          }
        }
      }
    }
  });

  // Companion dry erosion wash & hardy scrub anchoring each cliff foot and stony terrace
  strataAnchors.forEach((ca, ci) => {
    const inward = ca.onRight ? -1 : 1;
    // Dry stony wash / erosion gully spilling gently downslope from the stratified cliff apron
    const gx = r(clamp(ca.x + inward * (compact ? 26 : 44), 28, width - 28));
    const gy = r(ca.y + (ci % 2 === 0 ? 28 : -26));
    const gw = zoneWeightAtY(gy, unit7, 120, 120);
    if (gw >= 0.25 && isGroundClear(gx, gy, 14)) {
      zoneProps.push({
        kind: 'sandHollow',
        x: gx,
        y: gy,
        scale: compact ? 0.98 : 1.14,
        flip: ca.onRight,
        variant: ci % 2 === 0 ? 5 : 6,
        biome: 'savanna',
        opacity: r(clamp(0.48 + gw * 0.48, 0.32, 0.94)),
        zoneId: SAVANNA_ZONE7_ID,
        zoneWeight: gw,
      });
    }

    // Sparse hardy dry-rock shrub or thorn bush tucked near the stratified talus foot
    const bx = r(clamp(ca.x + inward * (compact ? 28 : 48), compact ? 28 : 24, width - (compact ? 28 : 24)));
    const by = r(ca.y + (ci % 2 === 0 ? -24 : 28));
    const bw = zoneWeightAtY(by, unit7, 120, 120);
    if (bw >= 0.25) {
      tryPlaceZoneProp(
        {
          kind: ci % 2 === 0 ? 'thornBush' : 'scrubBush',
          x: bx,
          y: by,
          scale: compact ? 0.64 : 0.80,
          flip: !ca.onRight,
          variant: ci % 3,
          opacity: bw < 0.96 ? r(0.42 + bw * 0.56) : undefined,
          zoneWeight: bw,
        },
        compact ? 9 : 12,
        false,
        12,
      );
    }
  });

  // Ground-level dry scrub & grass under hardy acacias
  treeAnchors.forEach((ta, ti) => {
    const inward = -ta.side;
    const gx = r(clamp(ta.x + inward * (compact ? 22 : 30), 24, width - 24));
    const gy = r(ta.y + 20);
    const gw = zoneWeightAtY(gy, unit7, 120, 120);
    if (gw >= 0.24) {
      tryPlaceZoneProp(
        {
          kind: ti % 2 === 0 ? 'scrubBush' : 'dryGrass',
          x: gx,
          y: gy,
          scale: compact ? 0.66 : 0.82,
          flip: ti % 2 === 1,
          variant: ti % 3,
          opacity: gw < 0.96 ? r(0.4 + gw * 0.56) : undefined,
          zoneWeight: gw,
        },
        compact ? 8 : 10,
        false,
        10,
      );
    }
  });

  // 4. Sparse dry erosion gullies (sandHollow v5/v6), cracked stony clay & arid tufts along free flanks
  const bankStep = compact ? 156 : 148;
  for (let row = 0, ty = unit7.yStart + 36; ty <= unit7.yEnd + 64; row++, ty += bankStep) {
    const w = zoneWeightAtY(ty, unit7, 120, 120);
    if (w < 0.16) continue;
    const prefSide: -1 | 1 = row % 2 === 0 ? -1 : 1;
    let placedWash = false;
    for (const side of [prefSide, (prefSide * -1) as -1 | 1]) {
      if (placedWash) break;
      for (const dy of [0, -24, 24]) {
        const py = r(ty + dy);
        const effW = zoneWeightAtY(py, unit7, 120, 120);
        if (effW < 0.16) continue;
        const riverX = sampleRiverXAtY(riverDense, py, width / 2);
        const bankDist = compact ? 30 + hash01(row * 29 + 9) * 24 : 42 + hash01(row * 29 + 9) * 36;
        const px = r(riverX + side * (riverHalfWidth + bankDist));
        if (px < 24 || px > width - 24) continue;
        if (isGroundClear(px, py, 14)) {
          const isGully = row % 3 !== 2;
          zoneProps.push({
            kind: isGully ? 'sandHollow' : 'crackedEarth',
            x: px,
            y: py,
            scale: compact ? r(0.90 + hash01(row * 17) * 0.14) : r(1.04 + hash01(row * 17) * 0.14),
            flip: side > 0,
            variant: isGully ? (row % 2 === 0 ? 5 : 6) : 1,
            biome: 'savanna',
            opacity: r(clamp(0.40 + effW * 0.54, 0.26, 0.94)),
            zoneId: SAVANNA_ZONE7_ID,
            zoneWeight: effW,
          });
          placedWash = true;
          break;
        }
      }
    }

    const oppSide = (prefSide * -1) as -1 | 1;
    const gy = r(ty + 30);
    const gw = zoneWeightAtY(gy, unit7, 120, 120);
    if (gw >= 0.22) {
      const riverX = sampleRiverXAtY(riverDense, gy, width / 2);
      const gx = r(riverX + oppSide * (riverHalfWidth + (compact ? 26 + hash01(row * 31) * 14 : 34 + hash01(row * 31) * 22)));
      tryPlaceZoneProp(
        {
          kind: row % 3 === 0 ? 'sandStone' : 'dryGrass',
          x: gx,
          y: gy,
          scale: compact ? r(0.74 + gw * 0.12) : r(0.88 + gw * 0.12),
          flip: oppSide > 0,
          variant: row % 3 === 0 ? (row % 2 === 0 ? 5 : 1) : row % 3,
          opacity: gw < 0.96 ? r(0.36 + gw * 0.6) : undefined,
          zoneWeight: gw,
        },
        8,
        false,
        7,
      );
    }
  }

  // 5. Smooth 6->7 (quiet old-acacia clearing -> stony stratified benches) and 7->8 (ancient outcrops -> open savanna) transition anchors
  const transAnchors: Array<{ y: number; onRight: boolean; kind: BankPropKind; v: number }> = [
    { y: unit7.yStart + 20, onRight: true, kind: 'sandStone', v: 5 },
    { y: unit7.yStart + 52, onRight: false, kind: 'sandHollow', v: 6 },
    { y: unit7.yEnd - 24, onRight: false, kind: 'sandStone', v: 4 },
    { y: unit7.yEnd + 24, onRight: true, kind: 'dryGrass', v: 1 },
    { y: unit7.yEnd + 62, onRight: false, kind: 'sandStone', v: 0 },
  ];
  transAnchors.forEach((ta, idx) => {
    const w = zoneWeightAtY(ta.y, unit7, 120, 120);
    if (w < 0.14) return;
    const tx = r(ta.onRight ? width - (compact ? 44 + idx * 4 : 84) : (compact ? 44 + idx * 4 : 84));
    if (ta.kind === 'sandHollow') {
      if (isGroundClear(tx, r(ta.y), 13)) {
        zoneProps.push({
          kind: 'sandHollow',
          x: tx,
          y: r(ta.y),
          scale: compact ? 0.84 : 0.98,
          flip: ta.onRight,
          variant: ta.v,
          biome: 'savanna',
          opacity: r(clamp(0.30 + w * 0.56, 0.20, 0.86)),
          zoneId: SAVANNA_ZONE7_ID,
          zoneWeight: w,
        });
      }
      return;
    }
    tryPlaceZoneProp(
      {
        kind: ta.kind,
        x: tx,
        y: r(ta.y),
        scale: compact ? 0.78 : 0.94,
        flip: ta.onRight,
        variant: ta.v,
        opacity: r(clamp(0.28 + w * 0.62, 0.20, 0.90)),
        zoneWeight: w,
      },
      9,
    );
  });

  return zoneProps;
}

/**
 * Zone 8 («Слоны и природа» / `unit:slon-8`): ecological savanna mosaic featuring
 * old charred tree trunks with fresh young green regrowth (acacia variants 7 & 8),
 * grassy plain patches (softEarth v2, moistGrass v3, dryGrass), denser shrub fringe
 * clusters (scrubBush v3 plus v0-v2) in free flank pockets, and unclipped living
 * savanna acacias. Keeps continuous single-river savanna without forest/jungle layers
 * and transitions smoothly 7->8 and 8->9.
 */
function buildSavannaZone8Props(params: {
  unit8: JungleUnitBand;
  nodes: readonly JungleNodeSpot[];
  seps: readonly JungleSepSpot[];
  crossings: readonly RiverCrossing[];
  riverDense: readonly Point2D[];
  riverHalfWidth: number;
  width: number;
  compact: boolean;
}): BankProp[] {
  const { unit8, nodes, seps, crossings, riverDense, riverHalfWidth, width, compact } = params;
  const span = unit8.yEnd - unit8.yStart;
  if (span < 120 || width <= 0) return [];

  const zoneProps: BankProp[] = [];
  const placedZone: Array<{ x: number; y: number; r: number }> = [];

  const isGroundClear = (x: number, y: number, radius: number): boolean => {
    if (x < 22 || x > width - 22) return false;
    if (distanceToRiver(x, y, riverDense) < riverHalfWidth + radius * 0.72 + 8) return false;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      if (Math.hypot(x - n.x, y - n.y) < 48 + radius * 0.55) return false;
      if (n.hasCast && n.castSide) {
        const castCenterX = n.castSide === 'left' ? n.x - (compact ? 140 : 148) : n.x + (compact ? 140 : 148);
        if (Math.abs(x - castCenterX) < (compact ? 52 : 56) + radius * 0.55 && Math.abs(y - n.y) < 50 + radius * 0.55) {
          return false;
        }
      }
      if (compact) {
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        const padX = Math.max(20, radius * 1.1);
        const padY = Math.max(14, radius * 0.65);
        if (x >= tagLeft - padX && x <= tagRight + padX && y >= n.y + 16 - padY && y <= n.y + 98 + padY) {
          return false;
        }
      }
      if (i + 1 < nodes.length) {
        const next = nodes[i + 1]!;
        const dySpan = next.y - n.y;
        if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
          const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
          const obsY = (n.y + next.y) / 2;
          if (Math.abs(x - obsX) < 58 + radius * 0.5 && Math.abs(y - obsY) < 30 + radius * 0.5) {
            return false;
          }
        }
      }
    }
    for (const sep of seps) {
      if (Math.abs(x - width / 2) < 154 && Math.abs(y - sep.y) < 38) return false;
    }
    for (const c of crossings) {
      if (Math.hypot(x - c.x, y - c.y) < 40 + radius * 0.5) return false;
    }
    return true;
  };

  /** Keeps acacias and charred regrowth trunks strictly unclipped inside 390px viewport and clear of UI/nodes/obstacles. */
  const isCanopyClear = (x: number, y: number, scale: number, halfWBase = 43): boolean => {
    const canopyHalfW = halfWBase * scale;
    const canopyTop = y - 36 * scale;
    const canopyBot = y + 27 * scale;
    if (x - canopyHalfW < 6 || x + canopyHalfW > width - 6) return false;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      if (Math.hypot(x - n.x, y - n.y) < 56 + canopyHalfW * 0.65) return false;
      if (n.hasCast && n.castSide) {
        const castCenterX = n.castSide === 'left' ? n.x - (compact ? 140 : 148) : n.x + (compact ? 140 : 148);
        if (Math.abs(x - castCenterX) < (compact ? 56 : 62) + canopyHalfW && canopyBot >= n.y - 44 && canopyTop <= n.y + 44) {
          return false;
        }
      }
      if (compact) {
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        if (x + canopyHalfW >= tagLeft - 8 && x - canopyHalfW <= tagRight + 8 && canopyBot >= n.y + 14 && canopyTop <= n.y + 102) {
          return false;
        }
      }
      if (i + 1 < nodes.length) {
        const next = nodes[i + 1]!;
        const dySpan = next.y - n.y;
        if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
          const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
          const obsY = (n.y + next.y) / 2;
          if (Math.abs(x - obsX) < 56 + canopyHalfW * 0.55 && canopyBot >= obsY - 26 && canopyTop <= obsY + 26) {
            return false;
          }
        }
      }
    }
    for (const sep of seps) {
      if (Math.abs(x - width / 2) < 154 + canopyHalfW * 0.7 && canopyBot >= sep.y - 34 && canopyTop <= sep.y + 34) {
        return false;
      }
    }
    return true;
  };

  const tryPlaceZoneProp = (
    prop: BankProp,
    radius: number,
    allowEdgeBleed = false,
    minRiverExtra = 8,
    checkCanopy = false,
    canopyHalfWBase = 43,
  ): boolean => {
    if (!isZonePropClear(prop.x, prop.y, radius, nodes, seps, crossings, riverDense, riverHalfWidth, width, allowEdgeBleed)) {
      return false;
    }
    if (distanceToRiver(prop.x, prop.y, riverDense) < riverHalfWidth + radius * 0.72 + minRiverExtra) {
      return false;
    }
    if (checkCanopy && !isCanopyClear(prop.x, prop.y, prop.scale, canopyHalfWBase)) {
      return false;
    }
    for (let i = 0; i < nodes.length - 1; i++) {
      const n = nodes[i]!;
      const next = nodes[i + 1]!;
      const dySpan = next.y - n.y;
      if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
        const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
        const obsY = (n.y + next.y) / 2;
        if (Math.abs(prop.x - obsX) < 56 + radius * 0.45 && Math.abs(prop.y - obsY) < 28 + radius * 0.45) {
          return false;
        }
      }
    }
    for (const p of placedZone) {
      if (Math.hypot(prop.x - p.x, prop.y - p.y) < p.r + radius) return false;
    }
    placedZone.push({ x: prop.x, y: prop.y, r: radius });
    zoneProps.push({ ...prop, biome: 'savanna', zoneId: SAVANNA_ZONE8_ID });
    return true;
  };

  const preferOppositeRightAtY = (y: number, fallbackRight: boolean): boolean => {
    let bestDist = Infinity;
    let bestBank: 'left' | 'right' | null = null;
    for (let i = 0; i < nodes.length; i++) {
      const d = Math.abs(nodes[i]!.y - y);
      if (d < bestDist) {
        bestDist = d;
        bestBank = nodes[i]!.bank;
      }
    }
    if (!bestBank) return fallbackRight;
    return bestBank === 'left';
  };

  // 1. Single understated ecological-mosaic landmark: 1 weathered charred tree trunk with fresh young green regrowth (acacia v7)
  const charredAnchors: Array<{ x: number; y: number; side: -1 | 1; scale: number; variant: 7 }> = [];
  const charredSpecs: Array<{
    ratios: number[];
    variant: 7;
    prefRight: boolean;
    scale: number;
    halfW: number;
  }> = [
    { ratios: [0.26, 0.31, 0.21, 0.36, 0.16], variant: 7, prefRight: true, scale: compact ? 0.90 : 1.08, halfW: 32 },
  ];

  charredSpecs.forEach((spec, ci) => {
    let placedChar = false;
    for (const ratio of spec.ratios) {
      if (placedChar) break;
      const baseY = clamp(unit8.yStart + span * ratio, unit8.yStart + 82, unit8.yEnd - 78);
      const primaryRight = preferOppositeRightAtY(baseY, spec.prefRight);
      for (const onRight of [primaryRight, !primaryRight]) {
        if (placedChar) break;
        const side: -1 | 1 = onRight ? 1 : -1;
        for (const dy of [0, -26, 26, -52, 52]) {
          if (placedChar) break;
          const cy = r(clamp(baseY + dy, unit8.yStart + 76, unit8.yEnd - 74));
          const effW = zoneWeightAtY(cy, unit8, 120, 120);
          if (effW < 0.40) continue;
          const riverX = sampleRiverXAtY(riverDense, cy, width / 2);
          const xCandidates = compact
            ? [
                r(clamp(riverX + side * (riverHalfWidth + 62 + hash01(ci * 29 + 7) * 20), 46, width - 46)),
                r(onRight ? width - 54 : 54),
                r(onRight ? width - 68 : 68),
              ]
            : [
                r(onRight ? width - (88 + hash01(ci * 31 + 3) * 42) : 88 + hash01(ci * 31 + 5) * 42),
                r(clamp(riverX + side * (riverHalfWidth + 104 + hash01(ci * 29 + 7) * 32), 68, width - 68)),
              ];
          for (const cx of xCandidates) {
            if (
              tryPlaceZoneProp(
                {
                  kind: 'acacia',
                  x: cx,
                  y: cy,
                  scale: spec.scale,
                  flip: onRight,
                  variant: spec.variant,
                  opacity: effW < 0.96 ? r(0.50 + effW * 0.50) : undefined,
                  zoneWeight: effW,
                },
                compact ? 22 : 28,
                false,
                compact ? 13 : 16,
                true,
                spec.halfW,
              )
            ) {
              charredAnchors.push({ x: cx, y: cy, side, scale: spec.scale, variant: spec.variant });
              placedChar = true;
              break;
            }
          }
        }
      }
    }
  });

  // Fallback sweep so 1 single natural regrowth trunk is always present even on tight layouts
  if (charredAnchors.length < 1) {
    for (let t = 0.20; t <= 0.78 && charredAnchors.length < 1; t += 0.06) {
      const cy = r(unit8.yStart + span * t);
      const effW = zoneWeightAtY(cy, unit8, 120, 120);
      if (effW < 0.36) continue;
      const primaryRight = preferOppositeRightAtY(cy, true);
      for (const onRight of [primaryRight, !primaryRight]) {
        const cx = r(onRight ? width - (compact ? 56 : 82) : (compact ? 56 : 82));
        const sc = compact ? 0.84 : 0.98;
        if (
          tryPlaceZoneProp(
            {
              kind: 'acacia',
              x: cx,
              y: cy,
              scale: sc,
              flip: onRight,
              variant: 7,
              zoneWeight: effW,
            },
            compact ? 20 : 26,
            false,
            11,
            true,
            31,
          )
        ) {
          charredAnchors.push({ x: cx, y: cy, side: onRight ? 1 : -1, scale: sc, variant: 7 });
          break;
        }
      }
    }
  }

  // 2. Hardy living savanna acacias in open flanking bays (full living canopies at 0% progress, unclipped inside 390px)
  const treeAnchors: Array<{ x: number; y: number; side: -1 | 1; scale: number }> = [];
  const treeSpecs: Array<{
    ratios: number[];
    variant: 0 | 1 | 2;
    prefRight: boolean;
    scale: number;
  }> = [
    { ratios: [0.10, 0.14, 0.07, 0.18], variant: 0, prefRight: false, scale: compact ? 0.72 : 0.92 },
    { ratios: [0.46, 0.42, 0.50, 0.38], variant: 1, prefRight: true, scale: compact ? 0.70 : 0.90 },
    { ratios: [0.85, 0.81, 0.89, 0.78], variant: 2, prefRight: true, scale: compact ? 0.70 : 0.90 },
  ];

  treeSpecs.forEach((spec, ti) => {
    let placedTree = false;
    for (const ratio of spec.ratios) {
      if (placedTree) break;
      const baseY = clamp(unit8.yStart + span * ratio, unit8.yStart + 76, unit8.yEnd - 74);
      const primaryRight = preferOppositeRightAtY(baseY, spec.prefRight);
      for (const onRight of [primaryRight, !primaryRight]) {
        if (placedTree) break;
        const side: -1 | 1 = onRight ? 1 : -1;
        for (const dy of [0, -26, 26, -52, 52]) {
          if (placedTree) break;
          const ty = r(clamp(baseY + dy, unit8.yStart + 72, unit8.yEnd - 70));
          const effW = zoneWeightAtY(ty, unit8, 120, 120);
          if (effW < 0.35) continue;
          const riverX = sampleRiverXAtY(riverDense, ty, width / 2);
          const xCandidates = compact
            ? [
                r(clamp(riverX + side * (riverHalfWidth + 68 + hash01(ti * 37 + 13) * 20), 60, width - 60)),
                r(onRight ? width - (62 + hash01(ti * 41 + 5) * 18) : 62 + hash01(ti * 41 + 7) * 18),
                r(onRight ? width - 56 : 56),
              ]
            : [
                r(onRight ? width - (92 + hash01(ti * 41 + 5) * 44) : 92 + hash01(ti * 41 + 7) * 44),
                r(clamp(riverX + side * (riverHalfWidth + 112 + hash01(ti * 37 + 13) * 36), 74, width - 74)),
              ];
          for (const tx of xCandidates) {
            if (
              tryPlaceZoneProp(
                {
                  kind: 'acacia',
                  x: tx,
                  y: ty,
                  scale: spec.scale,
                  flip: onRight,
                  variant: spec.variant,
                  opacity: effW < 0.96 ? r(0.46 + effW * 0.54) : undefined,
                  zoneWeight: effW,
                },
                compact ? 15 : 21,
                false,
                compact ? 14 : 16,
                true,
              )
            ) {
              treeAnchors.push({ x: tx, y: ty, side, scale: spec.scale });
              placedTree = true;
              break;
            }
          }
        }
      }
    }
  });

  if (treeAnchors.length < 2) {
    for (let t = 0.20; t <= 0.86 && treeAnchors.length < 2; t += 0.08) {
      const ty = r(unit8.yStart + span * t);
      const effW = zoneWeightAtY(ty, unit8, 120, 120);
      if (effW < 0.35) continue;
      const primaryRight = preferOppositeRightAtY(ty, treeAnchors.length % 2 === 1);
      for (const onRight of [primaryRight, !primaryRight]) {
        const tx = r(onRight ? width - (compact ? 64 : 84) : (compact ? 64 : 84));
        const sc = compact ? 0.66 : 0.88;
        if (
          tryPlaceZoneProp(
            {
              kind: 'acacia',
              x: tx,
              y: ty,
              scale: sc,
              flip: onRight,
              variant: treeAnchors.length % 2 === 0 ? 1 : 0,
              zoneWeight: effW,
            },
            compact ? 14 : 19,
            false,
            12,
            true,
          )
        ) {
          treeAnchors.push({ x: tx, y: ty, side: onRight ? 1 : -1, scale: sc });
          break;
        }
      }
    }
  }

  // 3. Denser savanna shrub fringe clusters (scrubBush v3 thicket cluster + v0-v2) in free flank pockets
  const shrubRatios = [0.09, 0.17, 0.29, 0.38, 0.49, 0.59, 0.69, 0.78, 0.87, 0.92];
  let shrubCount = 0;
  shrubRatios.forEach((ratio, si) => {
    const baseY = unit8.yStart + span * ratio;
    const prefRight = preferOppositeRightAtY(baseY, si % 2 === 0);
    let placedShrub = false;
    for (const onRight of [prefRight, !prefRight]) {
      if (placedShrub) break;
      const side: -1 | 1 = onRight ? 1 : -1;
      for (const dy of [0, -22, 22, -44, 44]) {
        if (placedShrub) break;
        const sy = r(clamp(baseY + dy, unit8.yStart + 50, unit8.yEnd - 46));
        const effW = zoneWeightAtY(sy, unit8, 120, 120);
        if (effW < 0.28) continue;
        const riverX = sampleRiverXAtY(riverDense, sy, width / 2);
        const sxCandidates = [
          r(onRight ? width - (compact ? 38 + (si % 3) * 8 : 66 + (si % 3) * 18) : (compact ? 38 + (si % 3) * 8 : 66 + (si % 3) * 18)),
          r(clamp(riverX + side * (riverHalfWidth + (compact ? 40 + (si % 2) * 14 : 64 + (si % 2) * 20)), 32, width - 32)),
        ];
        const variant = si % 2 === 0 ? 3 : (si % 3);
        for (const sx of sxCandidates) {
          if (
            tryPlaceZoneProp(
              {
                kind: 'scrubBush',
                x: sx,
                y: sy,
                scale: compact ? (variant === 3 ? 0.86 : 0.76) : (variant === 3 ? 1.02 : 0.92),
                flip: onRight,
                variant,
                opacity: effW < 0.96 ? r(0.42 + effW * 0.56) : undefined,
                zoneWeight: effW,
              },
              compact ? (variant === 3 ? 12 : 10) : 15,
              false,
              10,
            )
          ) {
            shrubCount++;
            placedShrub = true;
            break;
          }
        }
      }
    }
  });

  // Companion fresh grass & shrub fringe cradling each charred trunk's regrowth base
  charredAnchors.forEach((ca, ci) => {
    const inward = -ca.side;
    const gx = r(clamp(ca.x + inward * (compact ? 22 : 34), 26, width - 26));
    const gy = r(ca.y + 18);
    const gw = zoneWeightAtY(gy, unit8, 120, 120);
    if (gw >= 0.25 && isGroundClear(gx, gy, 12)) {
      zoneProps.push({
        kind: 'softEarth',
        x: gx,
        y: gy,
        scale: compact ? 0.94 : 1.12,
        flip: ca.side > 0,
        variant: 2,
        biome: 'savanna',
        opacity: r(clamp(0.48 + gw * 0.48, 0.30, 0.94)),
        zoneId: SAVANNA_ZONE8_ID,
        zoneWeight: gw,
      });
    }
    const bx = r(clamp(ca.x + inward * (compact ? 42 : 56), 26, width - 26));
    const by = r(ca.y + (ci % 2 === 0 ? -36 : 42));
    const bw = zoneWeightAtY(by, unit8, 120, 120);
    if (bw >= 0.25) {
      tryPlaceZoneProp(
        {
          kind: 'scrubBush',
          x: bx,
          y: by,
          scale: compact ? 0.72 : 0.88,
          flip: ci % 2 === 1,
          variant: ci % 2 === 0 ? 3 : 1,
          opacity: bw < 0.96 ? r(0.42 + bw * 0.56) : undefined,
          zoneWeight: bw,
        },
        compact ? 12 : 15,
        false,
        10,
      );
    }
  });

  // Ground-level shrub & grass companions under living acacias
  treeAnchors.forEach((ta, ti) => {
    const inward = -ta.side;
    const gx = r(clamp(ta.x + inward * (compact ? 22 : 30), 24, width - 24));
    const gy = r(ta.y + 20);
    const gw = zoneWeightAtY(gy, unit8, 120, 120);
    if (gw >= 0.24) {
      tryPlaceZoneProp(
        {
          kind: ti % 2 === 0 ? 'moistGrass' : 'scrubBush',
          x: gx,
          y: gy,
          scale: compact ? 0.72 : 0.88,
          flip: ti % 2 === 1,
          variant: ti % 2 === 0 ? 3 : 2,
          opacity: gw < 0.96 ? r(0.40 + gw * 0.56) : undefined,
          zoneWeight: gw,
        },
        compact ? 8 : 11,
        false,
        10,
      );
    }
  });

  // 4. Grassy plain mosaic patches (softEarth v2 loam/grass beds, moistGrass v3 plain tufts, dryGrass) along free flanks
  const bankStep = compact ? 136 : 132;
  for (let row = 0, ty = unit8.yStart + 34; ty <= unit8.yEnd + 58; row++, ty += bankStep) {
    const w = zoneWeightAtY(ty, unit8, 120, 120);
    if (w < 0.16) continue;
    const prefSide: -1 | 1 = row % 2 === 0 ? -1 : 1;
    let placedPatch = false;
    for (const side of [prefSide, (prefSide * -1) as -1 | 1]) {
      if (placedPatch) break;
      for (const dy of [0, -22, 22]) {
        const py = r(ty + dy);
        const effW = zoneWeightAtY(py, unit8, 120, 120);
        if (effW < 0.16) continue;
        const riverX = sampleRiverXAtY(riverDense, py, width / 2);
        const bankDist = compact ? 30 + hash01(row * 29 + 5) * 24 : 40 + hash01(row * 29 + 5) * 38;
        const px = r(riverX + side * (riverHalfWidth + bankDist));
        if (px < 24 || px > width - 24) continue;
        if (isGroundClear(px, py, 13)) {
          zoneProps.push({
            kind: 'softEarth',
            x: px,
            y: py,
            scale: compact ? r(0.92 + hash01(row * 19) * 0.16) : r(1.06 + hash01(row * 19) * 0.18),
            flip: side > 0,
            variant: row % 3 === 2 ? 1 : 2,
            biome: 'savanna',
            opacity: r(clamp(0.42 + effW * 0.50, 0.28, 0.92)),
            zoneId: SAVANNA_ZONE8_ID,
            zoneWeight: effW,
          });
          placedPatch = true;
          break;
        }
      }
    }

    const oppSide = (prefSide * -1) as -1 | 1;
    const gy = r(ty + 26);
    const gw = zoneWeightAtY(gy, unit8, 120, 120);
    if (gw >= 0.20) {
      const riverX = sampleRiverXAtY(riverDense, gy, width / 2);
      const gx = r(riverX + oppSide * (riverHalfWidth + (compact ? 26 + hash01(row * 31) * 14 : 34 + hash01(row * 31) * 22)));
      const useMoist = row % 2 === 0;
      tryPlaceZoneProp(
        {
          kind: useMoist ? 'moistGrass' : 'dryGrass',
          x: gx,
          y: gy,
          scale: compact ? r(0.82 + gw * 0.14) : r(0.96 + gw * 0.14),
          flip: oppSide > 0,
          variant: useMoist ? (row % 4 === 0 ? 3 : row % 3) : row % 3,
          opacity: gw < 0.96 ? r(0.38 + gw * 0.58) : undefined,
          zoneWeight: gw,
        },
        8,
        false,
        7,
      );
    }
  }

  // Ensure a healthy dense fringe count on very compact layouts
  if (shrubCount < 4) {
    for (let t = 0.14; t <= 0.88 && shrubCount < 4; t += 0.10) {
      const sy = r(unit8.yStart + span * t);
      const effW = zoneWeightAtY(sy, unit8, 120, 120);
      if (effW < 0.28) continue;
      const prefRight = preferOppositeRightAtY(sy, shrubCount % 2 === 0);
      for (const onRight of [prefRight, !prefRight]) {
        const sx = r(onRight ? width - (compact ? 38 : 66) : (compact ? 38 : 66));
        if (
          tryPlaceZoneProp(
            {
              kind: 'scrubBush',
              x: sx,
              y: sy,
              scale: compact ? 0.78 : 0.94,
              flip: onRight,
              variant: shrubCount % 2 === 0 ? 3 : 2,
              zoneWeight: effW,
            },
            compact ? 10 : 14,
            false,
            9,
          )
        ) {
          shrubCount++;
          break;
        }
      }
    }
  }

  // 5. Smooth 7->8 (stony ancient strata -> grassy savanna mosaic) and 8->9 (mosaic -> open savanna) transition anchors
  const transAnchors: Array<{ y: number; onRight: boolean; kind: BankPropKind; v: number }> = [
    { y: unit8.yStart + 18, onRight: true, kind: 'dryGrass', v: 0 },
    { y: unit8.yStart + 48, onRight: false, kind: 'softEarth', v: 2 },
    { y: unit8.yEnd - 22, onRight: false, kind: 'moistGrass', v: 3 },
    { y: unit8.yEnd + 24, onRight: true, kind: 'dryGrass', v: 1 },
    { y: unit8.yEnd + 60, onRight: false, kind: 'softEarth', v: 1 },
  ];
  transAnchors.forEach((ta, idx) => {
    const w = zoneWeightAtY(ta.y, unit8, 120, 120);
    if (w < 0.14) return;
    const tx = r(ta.onRight ? width - (compact ? 42 + idx * 4 : 84) : (compact ? 42 + idx * 4 : 84));
    if (ta.kind === 'softEarth') {
      if (isGroundClear(tx, r(ta.y), 12)) {
        zoneProps.push({
          kind: 'softEarth',
          x: tx,
          y: r(ta.y),
          scale: compact ? 0.86 : 1.0,
          flip: ta.onRight,
          variant: ta.v,
          biome: 'savanna',
          opacity: r(clamp(0.30 + w * 0.56, 0.20, 0.86)),
          zoneId: SAVANNA_ZONE8_ID,
          zoneWeight: w,
        });
      }
      return;
    }
    tryPlaceZoneProp(
      {
        kind: ta.kind,
        x: tx,
        y: r(ta.y),
        scale: compact ? 0.80 : 0.96,
        flip: ta.onRight,
        variant: ta.v,
        opacity: r(clamp(0.28 + w * 0.62, 0.20, 0.90)),
        zoneWeight: w,
      },
      9,
    );
  });

  return zoneProps;
}

/**
 * Zone 9 («Слоны и человек» / `unit:slon-9`): calm borderland savanna edge & conservation corridor
 * featuring wide sunlit clearings (softEarth v0/v1, underlay glades), sparse natural boundary cairns
 * and marker stones (sandStone v6 & v7 — zero text, fences, posters, or buildings), airy unclipped
 * living savanna acacias framing the corridor flanks, smooth 8->9 entry, and graceful fade into the
 * bottom transition mask leading to Module 2 (`crs:veterinary`).
 */
function buildSavannaZone9Props(params: {
  unit9: JungleUnitBand;
  nodes: readonly JungleNodeSpot[];
  seps: readonly JungleSepSpot[];
  crossings: readonly RiverCrossing[];
  riverDense: readonly Point2D[];
  riverHalfWidth: number;
  width: number;
  compact: boolean;
}): BankProp[] {
  const { unit9, nodes, seps, crossings, riverDense, riverHalfWidth, width, compact } = params;
  const span = unit9.yEnd - unit9.yStart;
  if (span < 120 || width <= 0) return [];

  const zoneProps: BankProp[] = [];
  const placedZone: Array<{ x: number; y: number; r: number }> = [];

  /** Smooth 0..1 weight with soft entry from Zone 8 and extended graceful exit into Module 2 transition. */
  const z9Weight = (y: number): number => zoneWeightAtY(y, unit9, 120, 180);

  const isGroundClear = (x: number, y: number, radius: number): boolean => {
    if (x < 22 || x > width - 22) return false;
    if (distanceToRiver(x, y, riverDense) < riverHalfWidth + radius * 0.72 + 8) return false;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      if (Math.hypot(x - n.x, y - n.y) < 48 + radius * 0.55) return false;
      if (n.hasCast && n.castSide) {
        const castCenterX = n.castSide === 'left' ? n.x - (compact ? 140 : 148) : n.x + (compact ? 140 : 148);
        if (Math.abs(x - castCenterX) < (compact ? 52 : 56) + radius * 0.55 && Math.abs(y - n.y) < 50 + radius * 0.55) {
          return false;
        }
      }
      if (compact) {
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        const padX = Math.max(20, radius * 1.1);
        const padY = Math.max(14, radius * 0.65);
        if (x >= tagLeft - padX && x <= tagRight + padX && y >= n.y + 16 - padY && y <= n.y + 98 + padY) {
          return false;
        }
      }
      if (i + 1 < nodes.length) {
        const next = nodes[i + 1]!;
        const dySpan = next.y - n.y;
        if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
          const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
          const obsY = (n.y + next.y) / 2;
          if (Math.abs(x - obsX) < 58 + radius * 0.5 && Math.abs(y - obsY) < 30 + radius * 0.5) {
            return false;
          }
        }
      }
    }
    for (const sep of seps) {
      if (Math.abs(x - width / 2) < 154 && Math.abs(y - sep.y) < 38) return false;
    }
    for (const c of crossings) {
      if (Math.hypot(x - c.x, y - c.y) < 40 + radius * 0.5) return false;
    }
    return true;
  };

  /** Keeps airy corridor acacias strictly unclipped inside 390px viewport and clear of UI/nodes/obstacles. */
  const isCanopyClear = (x: number, y: number, scale: number, halfWBase = 43): boolean => {
    const canopyHalfW = halfWBase * scale;
    const canopyTop = y - 34 * scale;
    const canopyBot = y + 26 * scale;
    if (x - canopyHalfW < 6 || x + canopyHalfW > width - 6) return false;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      if (Math.hypot(x - n.x, y - n.y) < 56 + canopyHalfW * 0.65) return false;
      if (n.hasCast && n.castSide) {
        const castCenterX = n.castSide === 'left' ? n.x - (compact ? 140 : 148) : n.x + (compact ? 140 : 148);
        if (Math.abs(x - castCenterX) < (compact ? 56 : 62) + canopyHalfW && canopyBot >= n.y - 44 && canopyTop <= n.y + 44) {
          return false;
        }
      }
      if (compact) {
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        if (x + canopyHalfW >= tagLeft - 8 && x - canopyHalfW <= tagRight + 8 && canopyBot >= n.y + 14 && canopyTop <= n.y + 102) {
          return false;
        }
      }
      if (i + 1 < nodes.length) {
        const next = nodes[i + 1]!;
        const dySpan = next.y - n.y;
        if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
          const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
          const obsY = (n.y + next.y) / 2;
          if (Math.abs(x - obsX) < 56 + canopyHalfW * 0.55 && canopyBot >= obsY - 26 && canopyTop <= obsY + 26) {
            return false;
          }
        }
      }
    }
    for (const sep of seps) {
      if (Math.abs(x - width / 2) < 154 + canopyHalfW * 0.7 && canopyBot >= sep.y - 34 && canopyTop <= sep.y + 34) {
        return false;
      }
    }
    return true;
  };

  const tryPlaceZoneProp = (
    prop: BankProp,
    radius: number,
    allowEdgeBleed = false,
    minRiverExtra = 8,
    checkCanopy = false,
    canopyHalfWBase = 43,
  ): boolean => {
    if (!isZonePropClear(prop.x, prop.y, radius, nodes, seps, crossings, riverDense, riverHalfWidth, width, allowEdgeBleed)) {
      return false;
    }
    if (distanceToRiver(prop.x, prop.y, riverDense) < riverHalfWidth + radius * 0.72 + minRiverExtra) {
      return false;
    }
    if (checkCanopy && !isCanopyClear(prop.x, prop.y, prop.scale, canopyHalfWBase)) {
      return false;
    }
    for (let i = 0; i < nodes.length - 1; i++) {
      const n = nodes[i]!;
      const next = nodes[i + 1]!;
      const dySpan = next.y - n.y;
      if (dySpan > 90 && dySpan < 340 && (n.unitIndex === undefined || n.unitIndex === next.unitIndex)) {
        const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
        const obsY = (n.y + next.y) / 2;
        if (Math.abs(prop.x - obsX) < 56 + radius * 0.45 && Math.abs(prop.y - obsY) < 28 + radius * 0.45) {
          return false;
        }
      }
    }
    for (const p of placedZone) {
      if (Math.hypot(prop.x - p.x, prop.y - p.y) < p.r + radius) return false;
    }
    placedZone.push({ x: prop.x, y: prop.y, r: radius });
    zoneProps.push({ ...prop, biome: 'savanna', zoneId: SAVANNA_ZONE9_ID });
    return true;
  };

  const preferOppositeRightAtY = (y: number, fallbackRight: boolean): boolean => {
    let bestDist = Infinity;
    let bestBank: 'left' | 'right' | null = null;
    for (let i = 0; i < nodes.length; i++) {
      const d = Math.abs(nodes[i]!.y - y);
      if (d < bestDist) {
        bestDist = d;
        bestBank = nodes[i]!.bank;
      }
    }
    if (!bestBank) return fallbackRight;
    return bestBank === 'left';
  };

  // 1. Sparse natural boundary cairns & resting marker slabs (sandStone v6 & v7 — zero text, fences, posters, or buildings)
  const cairnAnchors: Array<{ x: number; y: number; side: -1 | 1; variant: 6 | 7 }> = [];
  const cairnSpecs: Array<{
    ratios: number[];
    variant: 6 | 7;
    prefRight: boolean;
    scale: number;
  }> = [
    { ratios: [0.15, 0.20, 0.11, 0.25], variant: 6, prefRight: true, scale: compact ? 0.94 : 1.12 },
    { ratios: [0.38, 0.33, 0.43, 0.29], variant: 7, prefRight: false, scale: compact ? 0.92 : 1.10 },
    { ratios: [0.60, 0.55, 0.65, 0.51], variant: 6, prefRight: true, scale: compact ? 0.92 : 1.08 },
    { ratios: [0.79, 0.75, 0.83, 0.71], variant: 7, prefRight: false, scale: compact ? 0.88 : 1.04 },
  ];

  cairnSpecs.forEach((spec, ci) => {
    let placedCairn = false;
    for (const ratio of spec.ratios) {
      if (placedCairn) break;
      const baseY = clamp(unit9.yStart + span * ratio, unit9.yStart + 72, unit9.yEnd - 120);
      const primaryRight = preferOppositeRightAtY(baseY, spec.prefRight);
      for (const onRight of [primaryRight, !primaryRight]) {
        if (placedCairn) break;
        const side: -1 | 1 = onRight ? 1 : -1;
        for (const dy of [0, -24, 24, -48, 48]) {
          if (placedCairn) break;
          const cy = r(clamp(baseY + dy, unit9.yStart + 64, unit9.yEnd - 110));
          const effW = z9Weight(cy);
          if (effW < 0.42) continue;
          const riverX = sampleRiverXAtY(riverDense, cy, width / 2);
          const xCandidates = compact
            ? [
                r(clamp(riverX + side * (riverHalfWidth + 46 + hash01(ci * 23 + 9) * 18), 36, width - 36)),
                r(onRight ? width - 46 : 46),
                r(onRight ? width - 64 : 64),
              ]
            : [
                r(clamp(riverX + side * (riverHalfWidth + 78 + hash01(ci * 23 + 9) * 26), 54, width - 54)),
                r(onRight ? width - 86 : 86),
              ];
          for (const cx of xCandidates) {
            if (
              tryPlaceZoneProp(
                {
                  kind: 'sandStone',
                  x: cx,
                  y: cy,
                  scale: spec.scale,
                  flip: onRight,
                  variant: spec.variant,
                  opacity: effW < 0.96 ? r(0.46 + effW * 0.54) : undefined,
                  zoneWeight: effW,
                },
                compact ? 14 : 18,
                false,
                compact ? 12 : 14,
              )
            ) {
              cairnAnchors.push({ x: cx, y: cy, side, variant: spec.variant });
              placedCairn = true;
              break;
            }
          }
        }
      }
    }
  });

  // Fallback sweep so at least 3 natural boundary markers appear on tight mobile layouts
  if (cairnAnchors.length < 3) {
    for (let t = 0.14; t <= 0.80 && cairnAnchors.length < 3; t += 0.08) {
      const cy = r(unit9.yStart + span * t);
      if (cairnAnchors.some((a) => Math.abs(a.y - cy) < 160)) continue;
      const effW = z9Weight(cy);
      if (effW < 0.40) continue;
      const primaryRight = preferOppositeRightAtY(cy, cairnAnchors.length % 2 === 0);
      const variant: 6 | 7 = cairnAnchors.length % 2 === 0 ? 6 : 7;
      for (const onRight of [primaryRight, !primaryRight]) {
        const cx = r(onRight ? width - (compact ? 48 : 76) : (compact ? 48 : 76));
        if (
          tryPlaceZoneProp(
            {
              kind: 'sandStone',
              x: cx,
              y: cy,
              scale: compact ? 0.88 : 1.04,
              flip: onRight,
              variant,
              zoneWeight: effW,
            },
            compact ? 12 : 16,
            false,
            10,
          )
        ) {
          cairnAnchors.push({ x: cx, y: cy, side: onRight ? 1 : -1, variant });
          break;
        }
      }
    }
  }

  // 2. Airy living savanna acacias framing the calm conservation corridor edges (full canopies at 0% progress, unclipped inside 390px)
  const treeAnchors: Array<{ x: number; y: number; side: -1 | 1; scale: number }> = [];
  const treeSpecs: Array<{
    ratios: number[];
    variant: 0 | 1 | 2;
    prefRight: boolean;
    scale: number;
  }> = [
    { ratios: [0.10, 0.14, 0.07, 0.18], variant: 0, prefRight: false, scale: compact ? 0.72 : 0.92 },
    { ratios: [0.46, 0.42, 0.50, 0.37], variant: 2, prefRight: true, scale: compact ? 0.70 : 0.90 },
    { ratios: [0.70, 0.66, 0.74, 0.62], variant: 1, prefRight: false, scale: compact ? 0.70 : 0.88 },
  ];

  treeSpecs.forEach((spec, ti) => {
    let placedTree = false;
    for (const ratio of spec.ratios) {
      if (placedTree) break;
      const baseY = clamp(unit9.yStart + span * ratio, unit9.yStart + 76, unit9.yEnd - 150);
      const primaryRight = preferOppositeRightAtY(baseY, spec.prefRight);
      for (const onRight of [primaryRight, !primaryRight]) {
        if (placedTree) break;
        const side: -1 | 1 = onRight ? 1 : -1;
        for (const dy of [0, -26, 26, -52, 52]) {
          if (placedTree) break;
          const ty = r(clamp(baseY + dy, unit9.yStart + 70, unit9.yEnd - 135));
          const effW = z9Weight(ty);
          if (effW < 0.36) continue;
          const riverX = sampleRiverXAtY(riverDense, ty, width / 2);
          const xCandidates = compact
            ? [
                r(onRight ? width - (60 + hash01(ti * 41 + 5) * 16) : 60 + hash01(ti * 41 + 7) * 16),
                r(clamp(riverX + side * (riverHalfWidth + 70 + hash01(ti * 37 + 11) * 18), 58, width - 58)),
                r(onRight ? width - 54 : 54),
              ]
            : [
                r(onRight ? width - (94 + hash01(ti * 41 + 5) * 44) : 94 + hash01(ti * 41 + 7) * 44),
                r(clamp(riverX + side * (riverHalfWidth + 114 + hash01(ti * 37 + 11) * 34), 76, width - 76)),
              ];
          for (const tx of xCandidates) {
            if (
              tryPlaceZoneProp(
                {
                  kind: 'acacia',
                  x: tx,
                  y: ty,
                  scale: spec.scale,
                  flip: onRight,
                  variant: spec.variant,
                  opacity: effW < 0.96 ? r(0.46 + effW * 0.54) : undefined,
                  zoneWeight: effW,
                },
                compact ? 16 : 22,
                false,
                compact ? 14 : 16,
                true,
              )
            ) {
              treeAnchors.push({ x: tx, y: ty, side, scale: spec.scale });
              placedTree = true;
              break;
            }
          }
        }
      }
    }
  });

  if (treeAnchors.length < 2) {
    for (let t = 0.18; t <= 0.78 && treeAnchors.length < 2; t += 0.08) {
      const ty = r(unit9.yStart + span * t);
      const effW = z9Weight(ty);
      if (effW < 0.36) continue;
      const primaryRight = preferOppositeRightAtY(ty, treeAnchors.length % 2 === 1);
      for (const onRight of [primaryRight, !primaryRight]) {
        const tx = r(onRight ? width - (compact ? 62 : 86) : (compact ? 62 : 86));
        const sc = compact ? 0.68 : 0.88;
        if (
          tryPlaceZoneProp(
            {
              kind: 'acacia',
              x: tx,
              y: ty,
              scale: sc,
              flip: onRight,
              variant: treeAnchors.length % 2 === 0 ? 0 : 2,
              zoneWeight: effW,
            },
            compact ? 15 : 20,
            false,
            12,
            true,
          )
        ) {
          treeAnchors.push({ x: tx, y: ty, side: onRight ? 1 : -1, scale: sc });
          break;
        }
      }
    }
  }

  // 3. Soft sunlit glade soil patches & sparse flanking bushes preserving wide open corridor space
  const bankStep = compact ? 168 : 158;
  for (let row = 0, ty = unit9.yStart + 42; ty <= unit9.yEnd - 40; row++, ty += bankStep) {
    const w = z9Weight(ty);
    if (w < 0.22) continue;
    const prefSide: -1 | 1 = row % 2 === 0 ? 1 : -1;
    let placedGlade = false;
    for (const side of [prefSide, (prefSide * -1) as -1 | 1]) {
      if (placedGlade) break;
      for (const dy of [0, -24, 24]) {
        const py = r(ty + dy);
        const effW = z9Weight(py);
        if (effW < 0.22) continue;
        const riverX = sampleRiverXAtY(riverDense, py, width / 2);
        const bankDist = compact ? 34 + hash01(row * 27 + 3) * 24 : 46 + hash01(row * 27 + 3) * 38;
        const px = r(riverX + side * (riverHalfWidth + bankDist));
        if (px < 26 || px > width - 26) continue;
        if (isGroundClear(px, py, 14)) {
          zoneProps.push({
            kind: 'softEarth',
            x: px,
            y: py,
            scale: compact ? r(0.96 + hash01(row * 17) * 0.16) : r(1.12 + hash01(row * 17) * 0.18),
            flip: side > 0,
            variant: row % 2 === 0 ? 0 : 1,
            biome: 'savanna',
            opacity: r(clamp(0.30 + effW * 0.48, 0.20, 0.80)),
            zoneId: SAVANNA_ZONE9_ID,
            zoneWeight: effW,
          });
          placedGlade = true;
          break;
        }
      }
    }

    const oppSide = (prefSide * -1) as -1 | 1;
    const gy = r(ty + 28);
    const gw = z9Weight(gy);
    if (gw >= 0.24) {
      const riverX = sampleRiverXAtY(riverDense, gy, width / 2);
      const gx = r(riverX + oppSide * (riverHalfWidth + (compact ? 28 + hash01(row * 33) * 16 : 38 + hash01(row * 33) * 22)));
      tryPlaceZoneProp(
        {
          kind: row % 3 === 1 ? 'moistGrass' : 'dryGrass',
          x: gx,
          y: gy,
          scale: compact ? r(0.76 + gw * 0.14) : r(0.90 + gw * 0.14),
          flip: oppSide > 0,
          variant: row % 3,
          opacity: gw < 0.96 ? r(0.30 + gw * 0.56) : undefined,
          zoneWeight: gw,
        },
        8,
        false,
        8,
      );
    }
  }

  // Sparse low edge shrubs framing the calm borderland (never forming a wall or dense forest)
  const bushRatios = [0.22, 0.49, 0.72];
  bushRatios.forEach((ratio, bi) => {
    const sy = r(clamp(unit9.yStart + span * ratio, unit9.yStart + 72, unit9.yEnd - 150));
    const effW = z9Weight(sy);
    if (effW < 0.34) return;
    const onRight = preferOppositeRightAtY(sy, bi % 2 === 0);
    const sx = r(onRight ? width - (compact ? 38 : 66) : (compact ? 38 : 66));
    tryPlaceZoneProp(
      {
        kind: 'scrubBush',
        x: sx,
        y: sy,
        scale: compact ? 0.72 : 0.88,
        flip: onRight,
        variant: bi % 2 === 0 ? 2 : 0,
        opacity: effW < 0.96 ? r(0.38 + effW * 0.56) : undefined,
        zoneWeight: effW,
      },
      compact ? 11 : 14,
      false,
      12,
    );
  });

  // Companion golden grass tuft gently grounding each natural boundary cairn
  cairnAnchors.forEach((ca, ci) => {
    const gx = r(clamp(ca.x + ca.side * (compact ? 16 : 22), 26, width - 26));
    const gy = r(ca.y + (ci % 2 === 0 ? 14 : -14));
    const gw = z9Weight(gy);
    if (gw >= 0.32) {
      tryPlaceZoneProp(
        {
          kind: 'dryGrass',
          x: gx,
          y: gy,
          scale: compact ? 0.72 : 0.84,
          flip: ca.side > 0,
          variant: ci % 3,
          opacity: gw < 0.96 ? r(0.34 + gw * 0.56) : undefined,
          zoneWeight: gw,
        },
        7,
        false,
        8,
      );
    }
  });

  // 4. Smooth 8->9 entry anchors and soft thinning tail into Module 2 transition mask
  const transAnchors: Array<{ y: number; onRight: boolean; kind: BankPropKind; v: number }> = [
    { y: unit9.yStart + 22, onRight: false, kind: 'dryGrass', v: 1 },
    { y: unit9.yStart + 52, onRight: true, kind: 'softEarth', v: 0 },
    { y: unit9.yEnd - 96, onRight: true, kind: 'dryGrass', v: 2 },
    { y: unit9.yEnd - 54, onRight: false, kind: 'softEarth', v: 1 },
  ];
  transAnchors.forEach((ta, idx) => {
    const w = z9Weight(ta.y);
    if (w < 0.16) return;
    const tx = r(ta.onRight ? width - (compact ? 44 + idx * 4 : 84) : (compact ? 44 + idx * 4 : 84));
    if (ta.kind === 'softEarth') {
      if (isGroundClear(tx, r(ta.y), 12)) {
        zoneProps.push({
          kind: 'softEarth',
          x: tx,
          y: r(ta.y),
          scale: compact ? 0.84 : 0.98,
          flip: ta.onRight,
          variant: ta.v,
          biome: 'savanna',
          opacity: r(clamp(0.24 + w * 0.44, 0.16, 0.68)),
          zoneId: SAVANNA_ZONE9_ID,
          zoneWeight: w,
        });
      }
      return;
    }
    tryPlaceZoneProp(
      {
        kind: ta.kind,
        x: tx,
        y: r(ta.y),
        scale: compact ? 0.74 : 0.90,
        flip: ta.onRight,
        variant: ta.v,
        opacity: r(clamp(0.22 + w * 0.50, 0.16, 0.72)),
        zoneWeight: w,
      },
      9,
    );
  });

  return zoneProps;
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
  units?: readonly JungleUnitBand[],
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
  for (let row = 0, y = 132; y < maxY - 40; row++, y += cliffStep) {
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

  // 3. Organic groves of varied Acacias & Baobabs framing both savanna flats (non-periodic rhythm)
  const treeStep = compact ? 156 : 142;
  let lastTreeKindL: 'acacia' | 'baobab' | '' = '';
  let lastTreeKindR: 'acacia' | 'baobab' | '' = '';
  let lastTreeVar = -1;
  for (let row = 0, y = 138; y < maxY - 34; row++, y += treeStep) {
    const hL = hash01(row * 31 + 11);
    const hR = hash01(row * 37 + 19);
    const hS1 = hash01(row * 41 + 3);
    const hS2 = hash01(row * 43 + 7);
    const jitterL = (hash01(row * 13 + 1) - 0.5) * 38;
    const jitterR = (hash01(row * 13 + 2) - 0.5) * 38;
    const leftX = compact ? 24 + hash01(row * 11 + 5) * 28 : 48 + hash01(row * 11 + 5) * 68;
    const rightX = width - (compact ? 24 + hash01(row * 11 + 6) * 28 : 48 + hash01(row * 11 + 6) * 68);
    const scaleL = r((compact ? 0.78 : 0.96) + hS1 * (compact ? 0.34 : 0.42));
    const scaleR = r((compact ? 0.76 : 0.94) + hS2 * (compact ? 0.36 : 0.44));
    const pickVar = (seed: number) => {
      let vv = Math.floor(seed * 3) % 3;
      if (vv === lastTreeVar) vv = (vv + 1) % 3;
      lastTreeVar = vv;
      return vv;
    };

    const kindL: 'acacia' | 'baobab' =
      lastTreeKindL === 'baobab' ? 'acacia' : hL < 0.38 ? 'baobab' : 'acacia';
    const kindR: 'acacia' | 'baobab' =
      lastTreeKindR === 'baobab' ? 'acacia' : hR < 0.36 && kindL !== 'baobab' ? 'baobab' : 'acacia';

    if (hL > 0.22) {
      const ly = r(y + jitterL);
      const placedL = tryPlace(
        {
          kind: kindL,
          x: r(leftX),
          y: ly,
          scale: scaleL,
          flip: hash01(row * 53 + 2) > 0.5,
          variant: pickVar(hL),
        },
        compact ? 22 : 30,
        true,
        true,
      );
      if (placedL) {
        lastTreeKindL = kindL;
        // Companion shrub/grass hugging the base for organic grove clustering
        tryPlace(
          {
            kind: hS1 > 0.45 ? 'scrubBush' : 'dryGrass',
            x: r(clamp(leftX + (hS2 > 0.5 ? 18 : -16), 14, width - 14)),
            y: r(ly + 20),
            scale: r((compact ? 0.68 : 0.85) + hS2 * 0.25),
            flip: hS1 > 0.5,
            variant: Math.floor(hS2 * 3) % 3,
          },
          compact ? 8 : 11,
          true,
          false,
        );
      }
    } else {
      tryPlace(
        {
          kind: 'scrubBush',
          x: r(leftX + (compact ? 6 : 22)),
          y: r(y + jitterL + 22),
          scale: r((compact ? 0.82 : 1.02) + hS1 * 0.24),
          flip: hS2 > 0.5,
          variant: Math.floor(hL * 3) % 3,
        },
        compact ? 14 : 18,
        true,
        true,
      );
    }

    if (hR > 0.24) {
      const ry = r(y + jitterR + (hR - 0.5) * 44);
      const placedR = tryPlace(
        {
          kind: kindR,
          x: r(rightX),
          y: ry,
          scale: scaleR,
          flip: hash01(row * 59 + 4) > 0.45,
          variant: pickVar(hR),
        },
        compact ? 22 : 30,
        true,
        true,
      );
      if (placedR) {
        lastTreeKindR = kindR;
        tryPlace(
          {
            kind: hS2 > 0.5 ? 'dryGrass' : 'scrubBush',
            x: r(clamp(rightX + (hS1 > 0.5 ? -18 : 15), 14, width - 14)),
            y: r(ry + 19),
            scale: r((compact ? 0.66 : 0.82) + hS1 * 0.24),
            flip: hS2 > 0.5,
            variant: Math.floor(hS1 * 3) % 3,
          },
          compact ? 8 : 11,
          true,
          false,
        );
      }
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

  // 5b. Scattered cathedral termite mounds & tall elephant grass tufts in open outer wings
  const moundStep = compact ? 340 : 320;
  for (let row = 0, y = 210; y < maxY - 120; row++, y += moundStep) {
    const onLeft = row % 2 === 1;
    const mx = onLeft
      ? compact ? 34 + hash01(row * 23 + 3) * 18 : 74 + hash01(row * 23 + 3) * 48
      : width - (compact ? 34 + hash01(row * 23 + 7) * 18 : 74 + hash01(row * 23 + 7) * 48);
    tryPlace(
      {
        kind: 'termiteMound',
        x: r(mx),
        y: r(y + (hash01(row * 19 + 5) - 0.5) * 38),
        scale: compact ? 0.86 : 1.05,
        flip: !onLeft,
        variant: row % 2,
      },
      compact ? 18 : 24,
      true,
      false,
    );
  }

  // 6. Anchor bottom-right corner with an African scrub bush / dry savanna grass (explicitly never cacti)
  const tailY = Math.max(80, maxY - 48);
  const brX = width - (compact ? 46 : 74);
  if (!tryPlace({ kind: 'scrubBush', x: r(brX), y: r(tailY), scale: compact ? 0.96 : 1.12, flip: true, variant: 0 }, 12)) {
    props.push({ kind: 'dryGrass', x: r(brX), y: r(tailY), scale: compact ? 0.95 : 1.1, variant: 0 });
  }

  // 7. Zone 2 («Тело и чувства» / `unit:slon-2`) cohesive kopje & rocky savanna landmarks
  const unit2 = findUnitBand(units, SAVANNA_ZONE2_ID);
  if (unit2) {
    props.push(
      ...buildSavannaZone2Props({
        unit2,
        nodes,
        seps,
        crossings,
        riverDense,
        riverHalfWidth,
        width,
        compact,
      }),
    );
  }

  // 8. Zone 3 («Питание и работа организма» / `unit:slon-3`) lowland salt lick, small termite mounds, sedge & soft earth
  const unit3 = findUnitBand(units, SAVANNA_ZONE3_ID);
  if (unit3) {
    props.push(
      ...buildSavannaZone3Props({
        unit3,
        nodes,
        seps,
        crossings,
        riverDense,
        riverHalfWidth,
        width,
        compact,
      }),
    );
  }

  // 9. Zone 4 («Семья, общество, общение» / `unit:slon-4`) shady gathering groves, bush clusters & riverbank trail accents
  const unit4 = findUnitBand(units, SAVANNA_ZONE4_ID);
  if (unit4) {
    props.push(
      ...buildSavannaZone4Props({
        unit4,
        nodes,
        seps,
        crossings,
        riverDense,
        riverHalfWidth,
        width,
        compact,
      }),
    );
  }

  // 10. Zone 5 («Размножение, муст и взросление» / `unit:slon-5`) yellow-barked fever-tree acacias & sheltered bush groups
  const unit5 = findUnitBand(units, SAVANNA_ZONE5_ID);
  if (unit5) {
    props.push(
      ...buildSavannaZone5Props({
        unit5,
        nodes,
        seps,
        crossings,
        riverDense,
        riverHalfWidth,
        width,
        compact,
      }),
    );
  }

  // 11. Zone 6 («Разум, память и социальное познание» / `unit:slon-6`) quiet clearing, old acacias, dry branches & stone waymarkers
  const unit6 = findUnitBand(units, SAVANNA_ZONE6_ID);
  if (unit6) {
    props.push(
      ...buildSavannaZone6Props({
        unit6,
        nodes,
        seps,
        crossings,
        riverDense,
        riverHalfWidth,
        width,
        compact,
      }),
    );
  }

  // 12. Zone 7 («Эволюция, палеонтология и геномика» / `unit:slon-7`) stratified ancient rock outcrops, dry erosion gullies & stony benches
  const unit7 = findUnitBand(units, SAVANNA_ZONE7_ID);
  if (unit7) {
    props.push(
      ...buildSavannaZone7Props({
        unit7,
        nodes,
        seps,
        crossings,
        riverDense,
        riverHalfWidth,
        width,
        compact,
      }),
    );
  }

  // 13. Zone 8 («Слоны и природа» / `unit:slon-8`) ecological mosaic: single weathered charred trunk with young regrowth, grassy plain patches & denser shrub fringes
  const unit8 = findUnitBand(units, SAVANNA_ZONE8_ID);
  if (unit8) {
    props.push(
      ...buildSavannaZone8Props({
        unit8,
        nodes,
        seps,
        crossings,
        riverDense,
        riverHalfWidth,
        width,
        compact,
      }),
    );
  }

  // 14. Zone 9 («Слоны и человек» / `unit:slon-9`) calm borderland edge, wide sunlit clearings, sparse natural boundary cairns & soft Module 2 fade
  const unit9 = findUnitBand(units, SAVANNA_ZONE9_ID);
  if (unit9) {
    props.push(
      ...buildSavannaZone9Props({
        unit9,
        nodes,
        seps,
        crossings,
        riverDense,
        riverHalfWidth,
        width,
        compact,
      }),
    );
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
  units?: readonly JungleUnitBand[];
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
    units,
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
  const u2 = findUnitBand(units, SAVANNA_ZONE2_ID);
  const u3 = findUnitBand(units, SAVANNA_ZONE3_ID);
  const u4 = findUnitBand(units, SAVANNA_ZONE4_ID);
  const u5 = findUnitBand(units, SAVANNA_ZONE5_ID);
  const u6 = findUnitBand(units, SAVANNA_ZONE6_ID);
  const u7 = findUnitBand(units, SAVANNA_ZONE7_ID);
  const u8 = findUnitBand(units, SAVANNA_ZONE8_ID);
  const u9 = findUnitBand(units, SAVANNA_ZONE9_ID);
  const zoneSig = [
    u2 ? `${SAVANNA_ZONE2_ID}:${Math.round(u2.yStart)}-${Math.round(u2.yEnd)}` : '',
    u3 ? `${SAVANNA_ZONE3_ID}:${Math.round(u3.yStart)}-${Math.round(u3.yEnd)}` : '',
    u4 ? `${SAVANNA_ZONE4_ID}:${Math.round(u4.yStart)}-${Math.round(u4.yEnd)}` : '',
    u5 ? `${SAVANNA_ZONE5_ID}:${Math.round(u5.yStart)}-${Math.round(u5.yEnd)}` : '',
    u6 ? `${SAVANNA_ZONE6_ID}:${Math.round(u6.yStart)}-${Math.round(u6.yEnd)}` : '',
    u7 ? `${SAVANNA_ZONE7_ID}:${Math.round(u7.yStart)}-${Math.round(u7.yEnd)}` : '',
    u8 ? `${SAVANNA_ZONE8_ID}:${Math.round(u8.yStart)}-${Math.round(u8.yEnd)}` : '',
    u9 ? `${SAVANNA_ZONE9_ID}:${Math.round(u9.yStart)}-${Math.round(u9.yEnd)}` : '',
  ]
    .filter(Boolean)
    .join('|');
  const sig = `${biome}->${nextBiome ?? ''}:${effTransH}:${startAtCenter ? 1 : 0}${endAtCenter ? 1 : 0}:${useNaturalHead ? 1 : 0}:${effTermY ?? ''}:${vitSig}:${zoneSig}|${width}x${height}:${riverHalfWidth}|${nodes.map((n) => `${n.id}@${n.x},${n.y},${n.done ? 1 : 0}`).join(';')}|${seps.map((s) => `${s.id}@${s.x ?? ''},${s.y},${s.crossingY ?? ''}`).join(';')}`;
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
        ? buildSavannaProps(nodes, seps, width, fadeCutoff, units)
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
        ? buildSavannaProps(nodes, seps, width, propHeightCap, units)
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




