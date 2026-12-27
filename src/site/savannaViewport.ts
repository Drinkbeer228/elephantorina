import type { Point2D, RiverCrossing } from './jungleLayout';

export interface ViewportBand {
  top: number;
  bot: number;
}

export interface RiverShoal {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angleDeg: number;
  withFoam: boolean;
}

export interface CanopySeasonInput {
  canopyFullness: number;
  canopyScale: number;
}

export interface SavannaCanopyStyle {
  opacity: number;
  scale: number;
}

/** Quantizes a vertical SVG viewport range into fixed pixel buckets to minimize scroll re-renders. */
export function quantizeViewportBand(
  localTop: number,
  localBot: number,
  height: number,
  bucketPx = 360,
): ViewportBand {
  if (height <= 0) return { top: 0, bot: 0 };
  const step = Math.max(60, Math.round(bucketPx));
  const clampedTop = Math.max(0, Math.min(height, localTop));
  const clampedBot = Math.max(clampedTop, Math.min(height, localBot));
  return {
    top: Math.max(0, Math.floor(clampedTop / step) * step),
    bot: Math.min(height, Math.ceil(clampedBot / step) * step),
  };
}

/** Checks if a Y-interval [bandTop, bandBot] intersects the active viewport window expanded by marginPx. */
export function isBandInWindow(
  bandTop: number,
  bandBot: number,
  winTop: number,
  winBot: number,
  marginPx: number,
): boolean {
  return bandBot >= winTop - marginPx && bandTop <= winBot + marginPx;
}

/** Checks if a single Y coordinate lies inside the active viewport window expanded by marginPx. */
export function isPointInWindow(
  y: number,
  winTop: number,
  winBot: number,
  marginPx: number,
): boolean {
  return y >= winTop - marginPx && y <= winBot + marginPx;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/**
 * Guarantees dense, sunlit savanna foliage even at 0% unit progress and when no seasonal override
 * is passed (Zones 2-9). Dormancy is conveyed by warm dry-season olive/ochre hues, never faded alpha.
 */
export function computeSavannaCanopyStyle(
  kind: string,
  rawOpacity: number,
  rawScale: number,
  season?: CanopySeasonInput | null,
): SavannaCanopyStyle {
  if (kind === 'acacia' || kind === 'baobab') {
    const minOp = season
      ? Math.min(0.92, 0.86 + Math.max(0, season.canopyFullness - 0.35) * 0.14)
      : 0.87;
    const minScale = season
      ? Math.min(1, 0.88 + Math.max(0, season.canopyScale - 0.5) * 0.24)
      : 0.88;
    return {
      opacity: round3(Math.min(1, Math.max(rawOpacity, minOp))),
      scale: round3(Math.min(1.06, Math.max(rawScale, minScale))),
    };
  }
  if (kind === 'scrubBush') {
    const minOp = season
      ? Math.min(0.9, 0.85 + Math.max(0, season.canopyFullness - 0.35) * 0.12)
      : 0.86;
    const minScale = season
      ? Math.min(1, 0.86 + Math.max(0, season.canopyScale - 0.5) * 0.24)
      : 0.86;
    return {
      opacity: round3(Math.min(1, Math.max(rawOpacity, minOp))),
      scale: round3(Math.min(1.05, Math.max(rawScale, minScale))),
    };
  }
  if (kind === 'thornBush') {
    return {
      opacity: round3(Math.min(1, Math.max(rawOpacity, 0.85))),
      scale: round3(Math.min(1.04, Math.max(rawScale, 0.84))),
    };
  }
  return {
    opacity: round3(Math.max(0, Math.min(1, rawOpacity))),
    scale: round3(Math.max(0.5, rawScale)),
  };
}

/**
 * Generates subtle shallow-water sandbar shoals along calmer straight river stretches,
 * staying clear of stone ford crossings and sharp meander bends.
 */
export function buildRiverShoals(
  riverPts: readonly Point2D[],
  crossings: readonly RiverCrossing[],
  riverHalfWidth: number,
  compact: boolean,
): RiverShoal[] {
  if (riverPts.length < 3 || riverHalfWidth <= 0) return [];
  const shoals: RiverShoal[] = [];
  for (let i = 0; i < riverPts.length - 1; i++) {
    if (i % 3 !== 1) continue;
    const p0 = riverPts[i]!;
    const p1 = riverPts[i + 1]!;
    const dy = p1.y - p0.y;
    const dx = p1.x - p0.x;
    if (dy < 58) continue;
    // Focus on calmer, straighter stretches without abrupt lateral swings
    if (Math.abs(dx) > dy * 0.42) continue;
    const mx = (p0.x + p1.x) * 0.5;
    const my = (p0.y + p1.y) * 0.5;
    if (crossings.some((c) => Math.abs(c.y - my) < 84)) continue;
    const side = i % 2 === 0 ? -1 : 1;
    const angleDeg = Math.round(Math.atan2(-dx, dy) * (180 / Math.PI) * 10) / 10;
    const rx = Math.round(riverHalfWidth * (compact ? 0.25 : 0.28) * 10) / 10;
    const ry = Math.round(Math.min(32, Math.max(14, dy * 0.2)) * 10) / 10;
    shoals.push({
      x: Math.round((mx + side * riverHalfWidth * 0.24) * 10) / 10,
      y: Math.round(my * 10) / 10,
      rx,
      ry,
      angleDeg,
      withFoam: i % 6 === 1,
    });
  }
  return shoals;
}

export interface SvgMountWindow {
  y0: number;
  y1: number;
  span: number;
}

/** Computes a clamped vertical mount window [y0, y1] for the active SVG canvas viewport. */
export function computeSvgMountWindow(
  winTop: number,
  winBot: number,
  height: number,
  marginPx: number,
): SvgMountWindow {
  if (height <= 0) return { y0: 0, y1: 0, span: 1 };
  const y0 = Math.max(0, Math.floor(winTop - marginPx));
  const y1 = Math.min(height, Math.ceil(winBot + marginPx));
  return {
    y0,
    y1,
    span: Math.max(1, y1 - y0),
  };
}

/**
 * Checks whether the current scroll viewport [localTop, localBot] has drifted close enough
 * to the edges of the mounted SVG window that the viewport band should be re-centered.
 * Using hysteresis avoids destroying and re-rasterizing WebKit SVG backing stores on every small scroll.
 */
export function shouldRecenterViewportBand(
  localTop: number,
  localBot: number,
  currentBand: ViewportBand,
  height: number,
  mountMarginPx: number,
  safeEdgePx = 360,
): boolean {
  if (height <= 0) return false;
  const clampedTop = Math.max(0, Math.min(height, localTop));
  const clampedBot = Math.max(clampedTop, Math.min(height, localBot));
  const win = computeSvgMountWindow(currentBand.top, currentBand.bot, height, mountMarginPx);
  const safePad = Math.max(0, Math.min(mountMarginPx - 40, safeEdgePx));
  const needTopShift = win.y0 > 0 && clampedTop < win.y0 + safePad;
  const needBotShift = win.y1 < height && clampedBot > win.y1 - safePad;
  return needTopShift || needBotShift;
}

export interface CorridorTileSlice {
  index: number;
  y: number;
  mirrored: boolean;
}

/**
 * Computes the vertical slices of the seamless mirrored savanna corridor image
 * intersecting [y0, y1]. Rendering 4–5 direct <image> slices inside the active SVG window
 * avoids nesting SVG <mask> inside <pattern>, which triggers tile drops in iOS Safari WebKit.
 */
export function computeCorridorTiles(
  y0: number,
  y1: number,
  tileHeight = 680,
  stride = 580,
): CorridorTileSlice[] {
  if (y1 <= y0 || tileHeight <= 0 || stride <= 0) return [];
  const startIdx = Math.max(0, Math.floor((y0 - tileHeight) / stride));
  const endIdx = Math.max(startIdx, Math.ceil(y1 / stride));
  const tiles: CorridorTileSlice[] = [];
  for (let idx = startIdx; idx <= endIdx; idx++) {
    const y = idx * stride;
    if (y + tileHeight <= y0 || y >= y1) continue;
    tiles.push({
      index: idx,
      y,
      mirrored: idx % 2 === 1,
    });
  }
  return tiles;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Slices a Catmull-Rom river spline strictly to segments intersecting [yMin, yMax],
 * computing control points from neighboring points in the full array so curve tangents stay exact.
 */
export function buildRiverSubpath(
  points: readonly Point2D[],
  yMin: number,
  yMax: number,
  tension = 0.45,
): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const p = points[0]!;
    return p.y >= yMin && p.y <= yMax ? `M ${round1(p.x)} ${round1(p.y)}` : '';
  }

  let d = '';
  let lastSegEnd = -1;
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    if (Math.max(p1.y, p2.y) < yMin || Math.min(p1.y, p2.y) > yMax) continue;

    const p0 = points[Math.max(0, i - 1)]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;

    const cp1x = p1.x + ((p2.x - p0.x) * tension) / 3;
    const cp1y = p1.y + ((p2.y - p0.y) * tension) / 3;
    const cp2x = p2.x - ((p3.x - p1.x) * tension) / 3;
    const cp2y = p2.y - ((p3.y - p1.y) * tension) / 3;

    if (i !== lastSegEnd) {
      d += `${d ? ' ' : ''}M ${round1(p1.x)} ${round1(p1.y)}`;
    }
    d += ` C ${round1(cp1x)} ${round1(cp1y)}, ${round1(cp2x)} ${round1(cp2y)}, ${round1(p2.x)} ${round1(p2.y)}`;
    lastSegEnd = i + 1;
  }
  return d;
}
