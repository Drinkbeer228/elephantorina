/**
 * Фауна и декор экрана «Путь» («Слоноведение», саванна): чистая раскладка спрайтов по метрикам сцены.
 * Спрайты лежат за узлами и подписями и не ловят клики; позиции привязаны к разделам (этапам) и ищутся
 * в свободной полосе по краю карты: мимо узлов, зверей-спутников, ручья и вывесок разделов.
 * Рисует их SavannaDecor.tsx; файлы делает scripts/art/make-sprites.py.
 */
import type { JungleNodeSpot, JungleSepSpot, JungleUnitBand } from './jungleLayout';

export type SpriteName =
  | 'zebras' | 'giraffe' | 'meerkats' | 'ostrich' | 'lion'
  | 'guineafowl-1' | 'guineafowl-2'
  | 'butterfly-1' | 'butterfly-2' | 'butterfly-3'
  | 'footprint' | 'herd';

/** Размер файла (px) и куда смотрит зверь на исходной картинке. */
export const SPRITE_FILES: Record<SpriteName, { w: number; h: number; faces: 'left' | 'right' | 'none' }> = {
  zebras: { w: 560, h: 189, faces: 'none' },
  giraffe: { w: 420, h: 667, faces: 'left' },
  meerkats: { w: 440, h: 308, faces: 'none' },
  ostrich: { w: 520, h: 543, faces: 'right' },
  lion: { w: 520, h: 300, faces: 'left' },
  'guineafowl-1': { w: 400, h: 536, faces: 'left' },
  'guineafowl-2': { w: 400, h: 272, faces: 'right' },
  'butterfly-1': { w: 150, h: 144, faces: 'none' },
  'butterfly-2': { w: 150, h: 148, faces: 'none' },
  'butterfly-3': { w: 150, h: 151, faces: 'none' },
  footprint: { w: 160, h: 152, faces: 'none' },
  herd: { w: 1200, h: 138, faces: 'none' },
};

export interface DecorSprite {
  key: string;
  name: SpriteName;
  /** Левый верхний угол и размеры в px сцены. */
  x: number;
  y: number;
  w: number;
  h: number;
  flip: boolean;
  kind: 'fauna' | 'fly' | 'print' | 'herd';
  /** Поворот (градусы) — для следов. */
  rot?: number;
  /** Задержка (с, отрицательная — старт «посреди» полёта) и длительность полёта бабочки, с. */
  delay?: number;
  dur?: number;
}

export interface DecorMetrics {
  width: number;
  height: number;
  nodes: readonly JungleNodeSpot[];
  seps: readonly JungleSepSpot[];
  units: readonly JungleUnitBand[];
}

/** Один спрайт: раздел (индекс с нуля), желаемая ширина, доля высоты раздела для центра, предпочтительная сторона. */
interface Slot { name: SpriteName; unit: number; w: number; at: number; kind: 'fauna' | 'fly'; side: 'left' | 'right' }

const SLOTS: Slot[] = [
  { name: 'zebras', unit: 0, w: 124, at: 0.62, kind: 'fauna', side: 'right' },
  { name: 'giraffe', unit: 1, w: 74, at: 0.55, kind: 'fauna', side: 'left' },
  { name: 'meerkats', unit: 2, w: 100, at: 0.55, kind: 'fauna', side: 'right' },
  { name: 'ostrich', unit: 3, w: 104, at: 0.5, kind: 'fauna', side: 'left' },
  { name: 'lion', unit: 4, w: 104, at: 0.55, kind: 'fauna', side: 'right' },
  { name: 'guineafowl-1', unit: 6, w: 64, at: 0.3, kind: 'fauna', side: 'left' },
  { name: 'guineafowl-2', unit: 6, w: 74, at: 0.68, kind: 'fauna', side: 'right' },
  { name: 'butterfly-1', unit: 6, w: 34, at: 0.5, kind: 'fly', side: 'right' },
  { name: 'butterfly-2', unit: 6, w: 30, at: 0.85, kind: 'fly', side: 'left' },
  { name: 'butterfly-3', unit: 7, w: 34, at: 0.5, kind: 'fly', side: 'right' },
];

const EDGE = 6; // зазор до края сцены
const NODE_HALF = 40; // половина ширины узла + запас
const CAST_W = 74; // зверь-спутник у узла
const RIVER_HALF = 36; // ручей и его берег
const SEP_HALF = 74; // вывеска раздела
const END_RESERVE = 230; // низ карты занимает персонаж «конец пути»
const MIN_SHARE = 0.62; // не сжимаем спрайт меньше этой доли желаемой ширины

type Box = { l: number; t: number; r: number; b: number };
const overlap = (a: Box, b: Box) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;

/** Где проходит ручей на высоте y: линейно между центрами ближайших узлов. */
function trailX(nodes: readonly JungleNodeSpot[], y: number): number | null {
  if (!nodes.length) return null;
  if (y <= nodes[0]!.y) return nodes[0]!.x;
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1]!;
    const b = nodes[i]!;
    if (y <= b.y) return a.x + ((b.x - a.x) * (y - a.y)) / Math.max(1, b.y - a.y);
  }
  return nodes[nodes.length - 1]!.x;
}

/** Занятая часть полосы [y0, y1]: узлы, их спутники и ручей. Возвращает свободную ширину слева и справа. */
function freeWidths(m: DecorMetrics, y0: number, y1: number): { left: number; right: number } {
  let lo = Infinity;
  let hi = -Infinity;
  const take = (a: number, b: number) => { lo = Math.min(lo, a); hi = Math.max(hi, b); };
  for (const n of m.nodes) {
    if (n.y < y0 - 44 || n.y > y1 + 44) continue;
    take(n.x - NODE_HALF, n.x + NODE_HALF);
    if (n.hasCast && n.castSide === 'left') take(n.x - NODE_HALF - CAST_W, n.x);
    if (n.hasCast && n.castSide === 'right') take(n.x, n.x + NODE_HALF + CAST_W);
  }
  for (let y = y0; y <= y1; y += 24) {
    const x = trailX(m.nodes, y);
    if (x !== null) take(x - RIVER_HALF, x + RIVER_HALF);
  }
  if (lo === Infinity) return { left: m.width / 2 - EDGE, right: m.width / 2 - EDGE };
  return { left: lo - EDGE, right: m.width - EDGE - hi };
}

interface Pick { score: number; side: 'left' | 'right'; w: number; h: number; cy: number; room: number }

function place(m: DecorMetrics, s: Slot, taken: Box[]): DecorSprite | null {
  const band = m.units[s.unit];
  if (!band) return null;
  const file = SPRITE_FILES[s.name];
  const fly = s.kind === 'fly';
  const aspect = file.h / file.w;
  const target = band.yStart + (band.yEnd - band.yStart) * s.at;
  const limit = m.height - END_RESERVE;
  const h0 = s.w * aspect;
  let best = null as Pick | null;
  // Идём от желаемой высоты вверх и вниз по шагам: ближайшее подходящее место выигрывает.
  for (let d = 0; d <= 320; d += 12) {
    for (const sign of d === 0 ? [0] : [-1, 1]) {
      const cy = target + sign * d;
      const y0 = cy - h0 / 2;
      const y1 = cy + h0 / 2;
      if (y0 < band.yStart + 6 || y1 > band.yEnd - 6 || y1 > limit) continue;
      if (m.seps.some((p) => Math.abs(p.y - cy) < h0 / 2 + SEP_HALF)) continue;
      const free = freeWidths(m, y0, y1);
      for (const side of ['left', 'right'] as const) {
        const room = side === 'left' ? free.left : free.right;
        const w = Math.min(s.w, room);
        if (w < s.w * MIN_SHARE) continue;
        const h = w * aspect;
        const x = side === 'left' ? EDGE : m.width - EDGE - w;
        if (taken.some((t) => overlap(t, { l: x, t: cy - h / 2, r: x + w, b: cy + h / 2 }))) continue;
        const score = d + (side === s.side ? 0 : 18) + (s.w - w) * 1.5;
        if (!best || score < best.score) best = { score, side, w, h, cy, room };
      }
    }
    if (best && best.score <= d) break;
  }
  if (!best) return null;
  const w = Math.round(best.w);
  const h = Math.round(best.h);
  // Бабочки держатся ближе к тропе (середина свободной полосы), зверьё — у самого края.
  const slack = fly ? Math.max(0, best.room - w) * 0.45 : 0;
  const x = Math.round(best.side === 'left' ? EDGE + slack : m.width - EDGE - w - slack);
  const y = Math.round(best.cy - h / 2);
  taken.push({ l: x, t: y, r: x + w, b: y + h });
  // Зверь смотрит на тропу: слева — вправо, справа — влево.
  const flip = file.faces === 'none' ? false : (file.faces === 'right') !== (best.side === 'left');
  const idx = SLOTS.indexOf(s);
  return { key: s.name, name: s.name, x, y, w, h, flip, kind: s.kind, ...(fly ? { delay: -((idx * 1.7) % 6), dur: 9 + (idx % 3) * 2 } : {}) };
}

const PRINT_W = 20;

/** Цепочки следов у пройденных узлов: по три отпечатка, стороны чередуются, чтобы следы шли по обе стороны тропы. */
function prints(m: DecorMetrics, taken: Box[]): DecorSprite[] {
  const out: DecorSprite[] = [];
  const f = SPRITE_FILES.footprint;
  const h = Math.round(PRINT_W * (f.h / f.w));
  m.nodes.forEach((n, i) => {
    if (!n.done || n.kind === 'chest') return;
    let side: 'left' | 'right' = i % 2 === 0 ? 'left' : 'right';
    if (n.hasCast && n.castSide === side) side = side === 'left' ? 'right' : 'left';
    const dir = side === 'left' ? -1 : 1;
    const baseX = n.x + dir * (NODE_HALF + (n.hasCast && n.castSide === side ? CAST_W : 22));
    const nextY = m.nodes[i + 1]?.y ?? n.y + 98;
    for (let k = 0; k < 3; k++) {
      const x = Math.round(baseX + dir * k * 5 + (k % 2 ? 6 : -6) - PRINT_W / 2);
      const y = Math.round(n.y - 30 + k * Math.min(24, (nextY - n.y) / 4));
      if (x < EDGE || x + PRINT_W > m.width - EDGE) continue;
      if (taken.some((t) => overlap(t, { l: x, t: y, r: x + PRINT_W, b: y + h }))) continue;
      if (m.seps.some((p) => Math.abs(p.y - (y + h / 2)) < SEP_HALF)) continue;
      out.push({ key: `print-${n.id}-${k}`, name: 'footprint', x, y, w: PRINT_W, h, flip: k % 2 === 1, kind: 'print', rot: (k % 2 ? 14 : -10) + dir * 8 });
    }
  });
  return out;
}

export function planSavannaDecor(m: DecorMetrics): DecorSprite[] {
  if (m.width <= 0 || m.height <= 0 || m.units.length === 0 || m.nodes.length === 0) return [];
  const taken: Box[] = [];
  const out: DecorSprite[] = [];
  const hf = SPRITE_FILES.herd;
  out.push({ key: 'herd', name: 'herd', x: 0, y: 4, w: m.width, h: Math.round((m.width * hf.h) / hf.w), flip: false, kind: 'herd' });
  for (const s of SLOTS) {
    const p = place(m, s, taken);
    if (p) out.push(p);
  }
  return [...out, ...prints(m, taken)];
}
