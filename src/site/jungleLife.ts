import type { BankProp, JungleNodeSpot, Point2D, RiverCrossing } from './jungleLayout';

function hash01(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function seedFromId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h % 100000);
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
  return a.x + ((b.x - a.x) * (y - a.y)) / dy;
}

function isOnWater(
  x: number,
  y: number,
  riverPts: readonly Point2D[] | undefined,
  fallbackCenterX: number,
  clearance: number,
): boolean {
  return Math.abs(x - sampleRiverX(riverPts, y, fallbackCenterX)) < clearance;
}

function isInBlockedUiZone(
  x: number,
  y: number,
  node: JungleNodeSpot,
  allNodes: readonly JungleNodeSpot[],
  crossings: readonly RiverCrossing[] | undefined,
  compact: boolean,
  pad = 0,
): boolean {
  for (let i = 0; i < allNodes.length; i++) {
    const other = allNodes[i]!;
    const minDist = other.id === node.id ? 39 + pad : 42 + pad;
    if (Math.hypot(x - other.x, y - other.y) < minDist) return true;
  }

  // Keep 5-star badge row directly under the node crisp
  if (Math.abs(x - node.x) < (compact ? 32 : 36) + pad && y > node.y + 18 - pad && y < node.y + 52 + pad) {
    return true;
  }

  // Keep node label pill clear
  if (compact) {
    const labelCenterX = node.x + (node.bank === 'right' ? 24 : -24);
    if (Math.abs(x - labelCenterX) < 76 + pad && y > node.y + 42 - pad && y < node.y + 92 + pad) {
      return true;
    }
  } else {
    const tagOnRight = node.hasCast && node.castSide ? node.castSide === 'left' : node.bank === 'right';
    const dx = tagOnRight ? x - node.x : node.x - x;
    if (dx > 44 - pad && dx < 252 + pad && Math.abs(y - node.y) < 26 + pad) {
      return true;
    }
  }

  // Keep companion elephant slot clear
  if (node.hasCast && node.castSide) {
    const castCenterX = node.x + (node.castSide === 'left' ? (compact ? -124 : -144) : (compact ? 124 : 144));
    if (Math.hypot(x - castCenterX, y - (node.y + 4)) < (compact ? 42 : 48) + pad) {
      return true;
    }
  }

  // Keep wooden footbridges and stone approaches clear
  if (crossings) {
    for (let i = 0; i < crossings.length; i++) {
      const c = crossings[i]!;
      if (Math.hypot(x - c.x, y - c.y) < (compact ? 52 : 64) + pad) return true;
    }
  }

  return false;
}

export interface JungleLifeInput {
  nodes: readonly JungleNodeSpot[];
  riverPts?: readonly Point2D[];
  crossings?: readonly RiverCrossing[];
  width: number;
  height: number;
  compact: boolean;
  riverHalfWidth: number;
  maxY?: number;
}

export interface JungleLifeState {
  doneCount: number;
  totalCount: number;
  /** Subtle grassPatch accents drawn below foreground props around completed nodes. */
  groundPatches: BankProp[];
  /** Lush regrowth props (wildflowers, fern, bush/berryBush, rare butterfly) using existing FloraProp assets. */
  flora: BankProp[];
}

/**
 * Pure progression-to-environment restoration layer for the jungle biome.
 * Uses only existing BankProp kinds (no new asset types) and only node completion flags (`n.done`).
 * Uncompleted sections stay 100% untouched.
 */
export function computeJungleLife(input: JungleLifeInput): JungleLifeState {
  const { nodes, riverPts, crossings, width, height, compact, riverHalfWidth, maxY } = input;
  const centerX = width / 2;
  const waterClearance = riverHalfWidth + (compact ? 14 : 18);
  const edgePad = compact ? 14 : 24;
  const upperBoundY = maxY !== undefined ? Math.min(height, maxY) : height;

  const totalCount = nodes.length;
  const doneCount = nodes.filter((n) => n.done).length;
  if (doneCount === 0 || width <= 0 || height <= 0) {
    return { doneCount, totalCount, groundPatches: [], flora: [] };
  }

  const ordered = [...nodes].sort((a, b) => a.y - b.y);
  const groundPatches: BankProp[] = [];
  const flora: BankProp[] = [];
  const placed: Array<{ x: number; y: number; r: number }> = [];

  const canPlace = (x: number, y: number, radius: number, node: JungleNodeSpot, pad = 0): boolean => {
    if (x < edgePad || x > width - edgePad) return false;
    if (y < 20 || y > upperBoundY - 20) return false;
    if (isOnWater(x, y, riverPts, centerX, waterClearance + pad * 0.5)) return false;
    if (isInBlockedUiZone(x, y, node, ordered, crossings, compact, pad)) return false;
    if (placed.some((p) => Math.hypot(x - p.x, y - p.y) < p.r + radius)) return false;
    return true;
  };

  for (let i = 0; i < ordered.length; i++) {
    const n = ordered[i]!;
    if (!n.done) continue;
    if (maxY !== undefined && n.y > maxY + 30) continue;

    const prevDone = i > 0 && ordered[i - 1]!.done;
    const nextDone = i < ordered.length - 1 && ordered[i + 1]!.done;
    const maturity = round3(clamp01(0.36 + (prevDone ? 0.32 : 0) + (nextDone ? 0.32 : 0)));
    const seed = seedFromId(n.id);
    const bankDir = n.bank === 'right' ? 1 : -1;

    // 1. Subtle grassPatch accents framing the completed clearing
    const targetGround = compact ? 1 : 2;
    const groundOffsets = [
      { dx: bankDir * (compact ? 48 : 66), dy: -32 },
      { dx: bankDir * (compact ? 64 : 88), dy: 38 },
      { dx: -bankDir * (compact ? 52 : 68), dy: -26 },
      { dx: bankDir * (compact ? 34 : 52), dy: -46 },
    ];
    let addedGround = 0;
    for (let g = 0; g < groundOffsets.length && addedGround < targetGround; g++) {
      const off = groundOffsets[(g + (seed % groundOffsets.length)) % groundOffsets.length]!;
      const gx = round1(n.x + off.dx + (hash01(seed + g * 19) - 0.5) * 14);
      const gy = round1(n.y + off.dy + (hash01(seed + g * 23) - 0.5) * 12);
      if (!canPlace(gx, gy, 10, n, 0)) continue;
      placed.push({ x: gx, y: gy, r: 10 });
      groundPatches.push({
        kind: 'grassPatch',
        x: gx,
        y: gy,
        scale: round3((compact ? 0.62 : 0.72) + hash01(seed + g * 31) * 0.16),
        flip: hash01(seed + g * 13) > 0.5,
        variant: ((seed + g) % 2) as 0 | 1,
        biome: 'jungle',
        opacity: 0.78,
      });
      addedGround++;
    }

    // 2. Wildflower clusters blooming organically around completed nodes
    const targetFlowers = compact ? 3 : 4;
    const flowerAngles = [
      -2.55, -1.92, -1.18, -0.58, -0.18, 0.34, 0.74, 2.38, 2.84, -2.96, 1.96, -1.56,
    ];
    const baseR = compact ? 46 : 56;
    let addedFlowers = 0;
    for (let k = 0; k < flowerAngles.length && addedFlowers < targetFlowers; k++) {
      const a = flowerAngles[(k + (seed % flowerAngles.length)) % flowerAngles.length]! + (hash01(seed + k * 17) - 0.5) * 0.18;
      const dist = baseR + hash01(seed + k * 29 + 5) * (compact ? 24 : 46);
      const fx = round1(n.x + Math.cos(a) * dist * 1.16);
      const fy = round1(n.y + Math.sin(a) * dist * 0.68);
      if (!canPlace(fx, fy, compact ? 11 : 13, n, 0)) continue;
      placed.push({ x: fx, y: fy, r: compact ? 11 : 13 });
      flora.push({
        kind: 'wildflowers',
        x: fx,
        y: fy,
        scale: round3((compact ? 0.86 : 0.96) + hash01(seed + k * 37) * 0.28 + 0.1 * maturity),
        flip: hash01(seed + k * 11) > 0.5,
        variant: (Math.floor(hash01(seed + k * 41) * 3) as 0 | 1 | 2),
        biome: 'jungle',
      });
      addedFlowers++;
    }

    // 3. Small ferns, flowering bushes, or berry bushes framing mature completed nodes
    const targetShrubs = compact
      ? (maturity >= 0.42 ? 1 : 0)
      : (maturity >= 0.88 ? 2 : maturity >= 0.36 ? 1 : 0);
    const shrubCandidates = compact
      ? [
          { dx: bankDir * 72, dy: -32 },
          { dx: bankDir * 94, dy: 8 },
          { dx: bankDir * 66, dy: -60 },
          { dx: -bankDir * 66, dy: -26 },
        ]
      : [
          { dx: bankDir * 98, dy: -46 },
          { dx: bankDir * 128, dy: 44 },
          { dx: bankDir * 168, dy: -48 },
          { dx: bankDir * 74, dy: -60 },
          { dx: -bankDir * 86, dy: -34 },
        ];
    let addedShrubs = 0;
    for (let s = 0; s < shrubCandidates.length && addedShrubs < targetShrubs; s++) {
      const cand = shrubCandidates[(s + (seed % shrubCandidates.length)) % shrubCandidates.length]!;
      const sx = round1(n.x + cand.dx + (hash01(seed + s * 61) - 0.5) * (compact ? 12 : 22));
      const sy = round1(n.y + cand.dy + (hash01(seed + s * 67) - 0.5) * (compact ? 10 : 14));
      if (!canPlace(sx, sy, compact ? 15 : 18, n, 5)) continue;
      placed.push({ x: sx, y: sy, r: compact ? 15 : 18 });
      const kindRoll = (seed + s) % 3;
      const kind: BankProp['kind'] = kindRoll === 0 ? 'fern' : kindRoll === 1 ? 'bush' : 'berryBush';
      flora.push({
        kind,
        x: sx,
        y: sy,
        scale: round3((compact ? 0.56 : 0.64) + hash01(seed + s * 73) * 0.16),
        flip: hash01(seed + s * 29) > 0.5,
        variant: ((seed + s) % 2) as 0 | 1,
        biome: 'jungle',
      });
      addedShrubs++;
    }

    // 4. Occasional fluttering butterfly on mature completed nodes
    if (maturity >= 0.65 && (seed + i) % 3 === 0) {
      const bx = round1(n.x + bankDir * (compact ? 52 : 70) + (hash01(seed + 101) - 0.5) * 14);
      const by = round1(n.y - (compact ? 42 : 48) + (hash01(seed + 103) - 0.5) * 10);
      if (canPlace(bx, by, 10, n, 0)) {
        placed.push({ x: bx, y: by, r: 8 });
        flora.push({
          kind: 'butterfly',
          x: bx,
          y: by,
          scale: round3(compact ? 0.85 : 0.95),
          flip: hash01(seed + 107) > 0.5,
          variant: (seed % 3) as 0 | 1 | 2,
          biome: 'jungle',
        });
      }
    }
  }

  // 5. Trailside wildflowers & grass accents connecting consecutive completed jungle nodes
  for (let i = 0; i < ordered.length - 1; i++) {
    const a = ordered[i]!;
    const b = ordered[i + 1]!;
    if (!a.done && !b.done) continue;
    const bothDone = a.done && b.done;
    const dy = b.y - a.y;
    if (dy > 380 && !bothDone) continue;

    const seed = seedFromId(`${a.id}->${b.id}`);
    const count = bothDone ? (compact ? 2 : 3) : 1;
    for (let k = 0; k < count; k++) {
      const frac = (k + 1) / (count + 1);
      const side = (k + seed) % 2 === 0 ? 1 : -1;
      const offX = side * ((compact ? 24 : 30) + hash01(seed + k * 19) * (compact ? 14 : 24));
      const tx = round1(a.x + (b.x - a.x) * frac + offX);
      const ty = round1(a.y + (b.y - a.y) * frac + (hash01(seed + k * 37) - 0.5) * 16);
      if (tx < edgePad || tx > width - edgePad || ty < 20 || ty > upperBoundY - 20) continue;
      if (isOnWater(tx, ty, riverPts, centerX, waterClearance)) continue;
      if (isInBlockedUiZone(tx, ty, a, ordered, crossings, compact)) continue;
      if (isInBlockedUiZone(tx, ty, b, ordered, crossings, compact)) continue;
      if (placed.some((p) => Math.hypot(tx - p.x, ty - p.y) < p.r + 10)) continue;

      placed.push({ x: tx, y: ty, r: 10 });
      if (k % 2 === 0 || bothDone) {
        flora.push({
          kind: 'wildflowers',
          x: tx,
          y: ty,
          scale: round3((compact ? 0.8 : 0.9) + hash01(seed + k * 43) * 0.22),
          flip: hash01(seed + k * 11) > 0.5,
          variant: ((seed + k) % 3) as 0 | 1 | 2,
          biome: 'jungle',
        });
      } else {
        groundPatches.push({
          kind: 'grassPatch',
          x: tx,
          y: ty,
          scale: round3(compact ? 0.58 : 0.68),
          flip: hash01(seed + k * 13) > 0.5,
          variant: ((seed + k) % 2) as 0 | 1,
          biome: 'jungle',
          opacity: 0.72,
        });
      }
    }
  }

  return { doneCount, totalCount, groundPatches, flora };
}
