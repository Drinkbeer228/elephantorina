import type { CastSide, NodeCastSlot } from './pathCast';

export const JUNGLE_COURSE_SLUG = 'who-is-the-elephant';

/**
 * Alternates Module 1 levels cleanly between Left Bank and Right Bank clearings
 * so every node rests on a natural riverside terrace while leaving a clear
 * channel for the winding river and adjacent elephant companions.
 */
const MODULE_1_BANK_OFFSETS: readonly number[] = [
  46,  // 0: lsn:who-1-species (Right Bank, researcher on Left across stream)
  62,  // 1: chest:u1 (Right Bank bend)
  -48, // 2: lsn:who-2-kin (Left Bank — crossing)
  -58, // 3: review:u1 (Left Bank clearing)
  -46, // 4: lsn:who-3-trunk (Left Bank, dogFriend on Right across stream)
  -60, // 5: lsn:who-4-suction (Left Bank inner clearing)
  48,  // 6: chest:u2 (Right Bank — crossing)
  56,  // 7: lsn:who-5-diet (Right Bank, doctor on Left across stream)
  40,  // 8: review:u2 (Right Bank clearing)
  48,  // 9: lsn:who-6-family (Right Bank, mechanic on Left across stream)
  -52, // 10: chest:u3 (Left Bank — crossing)
  -58, // 11: lsn:who-7-life (Left Bank clearing)
  46,  // 12: review:u3 (Right Bank — crossing)
  54,  // 13: lsn:who-8-redlist (Right Bank, reader on Left across stream)
  38,  // 14: review:u4 (Right Bank final clearing)
];

export function module1WaveOffset(globalIndex: number): number {
  if (globalIndex >= 0 && globalIndex < MODULE_1_BANK_OFFSETS.length) {
    return MODULE_1_BANK_OFFSETS[globalIndex]!;
  }
  return Math.round(Math.sin((globalIndex * Math.PI) / 3) * 60);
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
}

export interface JungleSepSpot {
  id: string;
  y: number;
  hasCast: boolean;
  castSide?: CastSide;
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
  | 'grassPatch';

export interface BankProp {
  kind: BankPropKind;
  x: number;
  y: number;
  scale: number;
  flip?: boolean;
  variant?: number;
  hasBird?: boolean;
}

export interface RiverFeature {
  kind: 'lilypad' | 'pebble';
  x: number;
  y: number;
  scale: number;
  rotation: number;
  hasFlower?: boolean;
  paired?: boolean;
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
}

export interface JungleUnitBand {
  id: string;
  yStart: number;
  yEnd: number;
  color: string;
}

export interface RiverSceneData {
  riverPts: Point2D[];
  riverPath: string;
  banks: BankEdges;
  crossings: RiverCrossing[];
  props: BankProp[];
  riverFeatures: RiverFeature[];
  fireflies: FireflySpot[];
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
): Point2D[] {
  if (!nodes.length || width <= 0 || height <= 0) return [];
  const midX = width / 2;
  const isCompact = width <= 520;
  const riverHalf = isCompact ? 20 : 26;
  const nodePad = isCompact ? 39 : 41;
  // Minimum distance from river center to node center so the shoreline rim never touches a node circle
  const clearDist = nodePad + riverHalf + (isCompact ? 7 : 14);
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
  pts.push({ x: clamp(firstRx - 14, 44, width - 44), y: -16 });

  for (let i = 0; i < nodes.length; i++) {
    const cur = nodes[i]!;
    const rx = clamp(anchorX(cur), 42, width - 42);
    pts.push({ x: rx, y: cur.y });

    const next = nodes[i + 1];
    if (next) {
      const nextRx = clamp(anchorX(next), 42, width - 42);
      const spanY = next.y - cur.y;
      if (cur.bank !== next.bank) {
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
  pts.push({ x: clamp(lastRx + (last.bank === 'right' ? -14 : 14), 42, width - 42), y: height + 18 });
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

/** Builds closed left and right riverbank polygons with organic scalloped shoreline undulations. */
export function buildBankPolygons(
  riverPts: readonly Point2D[],
  width: number,
  height: number,
  riverHalfWidth: number,
): BankEdges {
  if (riverPts.length < 2) {
    return {
      leftBankPath: '',
      rightBankPath: '',
      leftShorePath: '',
      rightShorePath: '',
      leftEdgePts: [],
      rightEdgePts: [],
    };
  }

  const dense = samplePolyline(riverPts, 4);
  const leftEdge: Point2D[] = [];
  const rightEdge: Point2D[] = [];

  for (let i = 0; i < dense.length; i++) {
    const prev = dense[Math.max(0, i - 1)]!;
    const next = dense[Math.min(dense.length - 1, i + 1)]!;
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    // Left normal relative to downward flow: (-dy/len, dx/len)
    const nx = -dy / len;
    const ny = dx / len;
    const p = dense[i]!;
    // Organic shoreline scallop modulation so river width breathes naturally
    const wModL = Math.sin(p.y * 0.036 + 0.6) * 4.2 + Math.cos(p.y * 0.085) * 2.0;
    const wModR = Math.cos(p.y * 0.033 + 1.4) * 4.2 + Math.sin(p.y * 0.078) * 2.0;

    leftEdge.push({ x: p.x + nx * (riverHalfWidth + wModL), y: p.y + ny * (riverHalfWidth + wModL) });
    rightEdge.push({ x: p.x - nx * (riverHalfWidth + wModR), y: p.y - ny * (riverHalfWidth + wModR) });
  }

  const leftCurve = buildSmoothSvgPath(leftEdge, 0.42);
  const leftBankPath = `${leftCurve} L -24 ${r(height + 24)} L -24 -24 Z`;

  const rightCurve = buildSmoothSvgPath(rightEdge, 0.42);
  const rightBankPath = `${rightCurve} L ${r(width + 24)} ${r(height + 24)} L ${r(width + 24)} -24 Z`;

  return {
    leftBankPath,
    rightBankPath,
    leftShorePath: leftCurve,
    rightShorePath: rightCurve,
    leftEdgePts: leftEdge,
    rightEdgePts: rightEdge,
  };
}

/** Locates wooden footbridge crossings where consecutive nodes switch banks, aligned with the river curve. */
export function findRiverCrossings(
  nodes: readonly JungleNodeSpot[],
  riverPts?: readonly Point2D[],
): RiverCrossing[] {
  const out: RiverCrossing[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i]!;
    const b = nodes[i + 1]!;
    if (a.bank !== b.bank) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const midY = (a.y + b.y) / 2;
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
    if (Math.abs(x - width / 2) < (compact ? 108 : 148) + radius * 0.4 && Math.abs(y - sep.y) < 28 + radius * 0.4) {
      return false;
    }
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
  const riverPts = computeRiverPoints(nodes, width, maxY);
  const riverDense = samplePolyline(riverPts, 5);
  const crossings = findRiverCrossings(nodes);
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

  // 5. Flanking trees & ferns around unit separators
  seps.forEach((sep, si) => {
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
): RiverFeature[] {
  if (!nodes.length || width <= 0 || height <= 0) return [];
  const compact = width <= 520;
  const riverPts = computeRiverPoints(nodes, width, height);
  const crossings = findRiverCrossings(nodes);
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

const riverSceneCache = new Map<string, { key: string; scene: RiverSceneData }>();

export function clearRiverSceneCache(): void {
  riverSceneCache.clear();
}

/**
 * Computes and caches the continuous jungle & river scene across all units of a course.
 * Cache is keyed by courseSlug and invalidates cleanly if layout dimensions or node coordinates change.
 */
export function buildRiverScene(params: {
  courseSlug: string;
  nodes: readonly JungleNodeSpot[];
  seps: readonly JungleSepSpot[];
  width: number;
  height: number;
  riverHalfWidth: number;
}): RiverSceneData | null {
  const { courseSlug, nodes, seps, width, height, riverHalfWidth } = params;
  if (!nodes.length || width <= 0 || height <= 0) return null;

  const sig = `${width}x${height}:${riverHalfWidth}|${nodes.map((n) => `${n.id}@${n.x},${n.y},${n.done ? 1 : 0}`).join(';')}|${seps.map((s) => `${s.id}@${s.y}`).join(';')}`;
  const hit = riverSceneCache.get(courseSlug);
  if (hit && hit.key === sig) {
    return hit.scene;
  }

  const riverPts = computeRiverPoints(nodes, width, height);
  const riverPath = buildSmoothSvgPath(riverPts, 0.45);
  const banks = buildBankPolygons(riverPts, width, height, riverHalfWidth);
  const crossings = findRiverCrossings(nodes, riverPts);
  const props = buildJungleProps(nodes, seps, width, height);
  const riverFeatures = buildRiverFeatures(nodes, width, height);
  const fireflies = buildFireflies(nodes, width);

  const scene: RiverSceneData = {
    riverPts,
    riverPath,
    banks,
    crossings,
    props,
    riverFeatures,
    fireflies,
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

