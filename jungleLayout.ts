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
}

export interface BankProp {
  kind: 'tree' | 'fern' | 'rock' | 'bush' | 'reeds' | 'mushroom' | 'flowers';
  x: number;
  y: number;
  scale: number;
  flip?: boolean;
}

export interface FireflySpot {
  x: number;
  y: number;
  r: number;
  delay: number;
  duration: number;
}

/** Computes meandering river centerline points threaded cleanly between banks and cast clearings. */
export function computeRiverPoints(
  nodes: readonly JungleNodeSpot[],
  width: number,
  height: number,
): Point2D[] {
  if (!nodes.length || width <= 0 || height <= 0) return [];
  const midX = width / 2;
  const isCompact = width <= 520;
  const riverGapHalf = isCompact ? 28 : 38;
  const noCastShift = isCompact ? 16 : 24;

  const anchorX = (n: JungleNodeSpot): number => {
    if (n.bank === 'right') {
      if (n.hasCast && n.castSide === 'left') {
        return n.x - 38 - riverGapHalf;
      }
      return Math.min(n.x - 70, midX - noCastShift);
    }
    if (n.hasCast && n.castSide === 'right') {
      return n.x + 38 + riverGapHalf;
    }
    return Math.max(n.x + 70, midX + noCastShift);
  };

  const pts: Point2D[] = [];
  const first = nodes[0]!;
  const firstRx = anchorX(first);
  pts.push({ x: Math.max(48, firstRx - 22), y: -12 });

  for (let i = 0; i < nodes.length; i++) {
    const cur = nodes[i]!;
    const rx = clamp(anchorX(cur), 42, width - 42);
    pts.push({ x: rx, y: cur.y });

    const next = nodes[i + 1];
    if (next) {
      const nextRx = clamp(anchorX(next), 42, width - 42);
      const midY = (cur.y + next.y) / 2;
      if (cur.bank !== next.bank) {
        // Gentle S-inflection across the river ford
        pts.push({ x: (rx + nextRx) / 2, y: midY });
      } else {
        // Subtle natural river bend between same-bank clearings
        const bend = cur.bank === 'right' ? -14 : 14;
        pts.push({ x: clamp((rx + nextRx) / 2 + bend, 40, width - 40), y: midY });
      }
    }
  }

  const last = nodes[nodes.length - 1]!;
  const lastRx = clamp(anchorX(last), 42, width - 42);
  pts.push({ x: clamp(lastRx - 18, 42, width - 42), y: height + 16 });
  return pts;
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

/** Builds closed left and right riverbank polygons tracing the river curve with organic shore margin. */
export function buildBankPolygons(
  riverPts: readonly Point2D[],
  width: number,
  height: number,
  riverHalfWidth: number,
): { leftBankPath: string; rightBankPath: string } {
  if (riverPts.length < 2) {
    return { leftBankPath: '', rightBankPath: '' };
  }

  const leftEdge: Point2D[] = [];
  const rightEdge: Point2D[] = [];

  for (let i = 0; i < riverPts.length; i++) {
    const prev = riverPts[Math.max(0, i - 1)]!;
    const next = riverPts[Math.min(riverPts.length - 1, i + 1)]!;
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    // Left normal relative to downward flow: (-dy/len, dx/len) -> when flowing down (dy > 0), x is negative
    const nx = -dy / len;
    const ny = dx / len;
    const p = riverPts[i]!;
    leftEdge.push({ x: p.x + nx * riverHalfWidth, y: p.y + ny * riverHalfWidth });
    rightEdge.push({ x: p.x - nx * riverHalfWidth, y: p.y - ny * riverHalfWidth });
  }

  const leftCurve = buildSmoothSvgPath(leftEdge, 0.42);
  const leftBankPath = `${leftCurve} L -20 ${r(height + 20)} L -20 -20 Z`;

  const rightCurve = buildSmoothSvgPath(rightEdge, 0.42);
  const rightBankPath = `${rightCurve} L ${r(width + 20)} ${r(height + 20)} L ${r(width + 20)} -20 Z`;

  return { leftBankPath, rightBankPath };
}

/** Locates natural stone/log river crossings where consecutive nodes switch banks. */
export function findRiverCrossings(nodes: readonly JungleNodeSpot[]): RiverCrossing[] {
  const out: RiverCrossing[] = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i]!;
    const b = nodes[i + 1]!;
    if (a.bank !== b.bank) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const angleDeg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
      out.push({
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        angleDeg,
        done: a.done && b.done,
      });
    }
  }
  return out;
}

/** Places non-overlapping trees, ferns, river rocks, and reeds along clearings & cast spots. */
export function buildJungleProps(
  nodes: readonly JungleNodeSpot[],
  seps: readonly JungleSepSpot[],
  width: number,
): BankProp[] {
  if (!nodes.length || width <= 0) return [];
  const compact = width <= 520;
  const edgePad = compact ? 18 : 42;
  const props: BankProp[] = [];

  nodes.forEach((n, idx) => {
    // On desktop, place tall outer trees vertically offset in the gap between tags, or far out on the bank
    const tagRowOffset = compact ? 0 : (idx % 2 === 0 ? 44 : -46);
    const outerX = n.bank === 'right'
      ? Math.min(width - edgePad, n.x + (compact ? 74 : 210))
      : Math.max(edgePad, n.x - (compact ? 74 : 210));
    if (idx === 0 && compact) {
      props.push({ kind: 'fern', x: Math.min(width - edgePad, n.x + 86), y: n.y + 30, scale: 0.74, flip: false });
    } else if (idx % 3 === 0) {
      props.push({ kind: 'tree', x: outerX, y: n.y + (compact ? -10 : tagRowOffset), scale: compact ? 0.76 : 0.96, flip: n.bank === 'left' });
    } else if (idx % 3 === 1) {
      props.push({ kind: 'fern', x: outerX, y: n.y + (compact ? 8 : 36), scale: compact ? 0.78 : 0.94, flip: n.bank === 'left' });
    } else {
      props.push({ kind: 'bush', x: outerX, y: n.y + (compact ? 4 : -38), scale: compact ? 0.78 : 0.9, flip: n.bank === 'right' });
    }

    // Companion scenery beside cast elephants
    if (n.hasCast && n.castSide) {
      const castOuterX =
        n.castSide === 'left'
          ? Math.max(edgePad + 4, n.x - (compact ? 156 : 205))
          : Math.min(width - edgePad - 4, n.x + (compact ? 156 : 205));
      if (!compact) {
        props.push({
          kind: idx % 2 === 0 ? 'tree' : 'bush',
          x: castOuterX,
          y: n.y - 8,
          scale: 0.9,
          flip: n.castSide === 'right',
        });
      }
      // Subtle river reeds/stone near shoreline between elephant and water
      const shoreRockX = n.castSide === 'left' ? n.x - (compact ? 54 : 70) : n.x + (compact ? 54 : 70);
      props.push({ kind: 'reeds', x: shoreRockX, y: n.y + 18, scale: compact ? 0.76 : 0.9 });
    } else {
      // River pebbles/reeds on water-facing margin of node clearing
      const edgeSideX = n.bank === 'right' ? n.x - (compact ? 50 : 62) : n.x + (compact ? 50 : 62);
      props.push({ kind: idx % 2 === 0 ? 'rock' : 'reeds', x: edgeSideX, y: n.y + 14, scale: compact ? 0.76 : 0.88, flip: n.bank === 'left' });
    }

    // Мелкие «заполнители» вдоль поляны: грибочки и цветы у кромки (живость сцены)
    const fillerX = n.bank === 'right' ? n.x + (compact ? 44 : 62) : n.x - (compact ? 44 : 62);
    props.push({
      kind: idx % 2 === 0 ? 'mushroom' : 'flowers',
      x: clamp(fillerX, edgePad, width - edgePad),
      y: n.y + (compact ? 24 : 28),
      scale: compact ? 0.82 : 0.98,
      flip: idx % 3 === 1,
    });
    if (!compact && idx % 2 === 1) {
      props.push({
        kind: 'mushroom',
        x: clamp(n.bank === 'right' ? n.x - 78 : n.x + 78, edgePad, width - edgePad),
        y: n.y - 22,
        scale: 0.85,
      });
    }
  });

  // Flanking trees/bushes near unit separators so divisions feel embedded in forest clearings
  seps.forEach((sep, si) => {
    const leftX = compact ? 28 : 72;
    const rightX = width - (compact ? 28 : 72);
    if (sep.castSide !== 'left') {
      props.push({ kind: si % 2 === 0 ? 'fern' : 'bush', x: leftX, y: sep.y + 18, scale: compact ? 0.76 : 0.95 });
    }
    if (sep.castSide !== 'right') {
      props.push({ kind: si % 2 === 0 ? 'tree' : 'fern', x: rightX, y: sep.y + 16, scale: compact ? 0.74 : 0.92, flip: true });
    }
    // Цветочные куртины у воды в разрезе между разделами
    props.push({ kind: 'flowers', x: Math.round(width * 0.24), y: sep.y - 12, scale: compact ? 0.8 : 0.9 });
    if (si % 2 === 1) {
      props.push({ kind: 'mushroom', x: Math.round(width * 0.76), y: sep.y + 8, scale: compact ? 0.82 : 0.9, flip: true });
    }
  });

  return props;
}

/** Deterministic night fireflies scattered gently near clearings and riverbank foliage. */
export function buildFireflies(nodes: readonly JungleNodeSpot[], width: number): FireflySpot[] {
  if (!nodes.length || width <= 0) return [];
  const compact = width <= 520;
  const spread = compact ? 92 : 148;
  const out: FireflySpot[] = [];

  nodes.forEach((n, idx) => {
    if (idx % 2 === 0) {
      out.push({
        x: clamp(n.x + (idx % 4 === 0 ? -spread : spread) * 0.75, 22, width - 22),
        y: n.y - 24 + (idx % 3) * 14,
        r: 2.3 + (idx % 2) * 0.7,
        delay: Number(((idx * 1.15) % 5.5).toFixed(2)),
        duration: 4.6 + (idx % 3) * 0.9,
      });
    }
    if (idx % 3 === 1) {
      out.push({
        x: clamp(width / 2 + (n.bank === 'right' ? -46 : 46), 24, width - 24),
        y: n.y + 22,
        r: 1.9,
        delay: Number(((idx * 1.7 + 0.8) % 6.2).toFixed(2)),
        duration: 5.4 + (idx % 2) * 0.8,
      });
    }
  });

  return out;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function r(v: number): number {
  return Math.round(v * 10) / 10;
}
