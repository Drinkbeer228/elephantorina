/** Атлас тела слона: данные, тексты (только по-русски) и расчёты для масштаба и разметки точек. Материал — черновик. */
import data from '../site/atlas/elephantAtlasData.json';

export type SpeciesId = 'savanna' | 'forest' | 'asian';
export interface Point { x: number; y: number }
export interface Species { id: SpeciesId; name: string; latin: string; image: string; summary: string }
export interface Zone {
  id: string;
  title: string;
  isKeyDifference: boolean;
  hotspots: Record<SpeciesId, Point>;
  outer: { lead: string; facts: string[] };
  deeper: { title: string; insetImage: string | null; facts: string[] };
  speciesDiff: Record<SpeciesId, string>;
}

export const ATLAS = data as { species: Species[]; zones: Zone[] };

export const ATLAS_TEXT = {
  species: 'Вид слона',
  keyOnly: 'Показать ключевые отличия',
  drawing: 'Рисунок слона',
  zoomIn: 'Приблизить',
  zoomOut: 'Отдалить',
  reset: 'Сброс',
  pick: 'Нажмите на точку, чтобы узнать об этой части тела.',
  outer: 'Снаружи',
  deeper: 'Глубже',
  diff: 'Отличия 3 видов',
  close: 'Закрыть',
  enlarge: 'Увеличить рисунок',
  zones: 'Зоны тела',
  prevZone: 'Предыдущая зона',
  nextZone: 'Следующая зона',
  closeLightbox: 'Закрыть увеличенный рисунок',
  calibrate: 'Разметка: выберите зону и нажмите на рисунке, где должна быть точка.',
  copy: 'Скопировать точки',
  copied: 'Скопировано',
} as const;

export interface View { scale: number; x: number; y: number }

/** Соседняя зона по кругу (вперёд/назад) с учётом текущего фильтра. */
export function adjacentZoneId(zones: readonly { id: string }[], currentId: string | null, delta: 1 | -1): string | null {
  if (!zones.length) return null;
  const idx = currentId ? zones.findIndex((z) => z.id === currentId) : -1;
  if (idx < 0) return (delta > 0 ? zones[0] : zones[zones.length - 1])!.id;
  return zones[(idx + delta + zones.length) % zones.length]!.id;
}

/** Масштаб от 1 до 4; сдвиг такой, чтобы рисунок всегда закрывал всё окно. */
export function clampView(v: View, width: number, height: number, max = 4): View {
  const scale = Math.min(max, Math.max(1, v.scale));
  const clamp = (n: number, size: number) => Math.min(0, Math.max(size * (1 - scale), n));
  return { scale, x: clamp(v.x, width), y: clamp(v.y, height) };
}

export function toPercent(clientX: number, clientY: number, box: { left: number; top: number; width: number; height: number }): Point {
  const pct = (n: number) => Math.round(Math.min(100, Math.max(0, n)) * 10) / 10;
  return { x: pct(((clientX - box.left) / box.width) * 100), y: pct(((clientY - box.top) / box.height) * 100) };
}

/** Точки одного вида в виде, готовом для вставки в файл данных. */
export function hotspotsBlock(species: SpeciesId, points: Record<string, Point>): string {
  const lines = Object.entries(points).map(([id, p]) => `  "${id}": { "x": ${p.x}, "y": ${p.y} }`);
  return `// ${species}\n{\n${lines.join(',\n')}\n}`;
}
