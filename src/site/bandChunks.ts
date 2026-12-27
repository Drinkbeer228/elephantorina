/**
 * Контракт границ полос/чанков маршрута (подготовка к развязке `mergeAdjacentBiomeBands`).
 *
 * Позволяет сохранять реальные границы курсов и биомов (`savanna` / `jungle` / `neutral`)
 * даже внутри склеенной полосы ландшафта — без изменения ID уроков, координат SVG,
 * `prewarmScrollY`, `subscribeScrollSync` или `.pop`.
 */
import type { JungleUnitBand, PathBiome } from './jungleLayout';

export interface BandChunkEntryRef {
  course: { slug: string };
  unit: { id: string };
  biome?: PathBiome;
  nodes: readonly unknown[];
}

export interface BandChunkDescriptor {
  /** Стабильный ключ чанка внутри полосы (`chunk:<biome|neutral>:<courseSlug>:<firstUnitId>`). */
  id: string;
  /** Порядковый индекс чанка внутри полосы (`0..n-1`). */
  index: number;
  /** Курс, которому принадлежат разделы чанка. */
  courseSlug: string;
  /** Собственный биом чанка до склейки `mergeAdjacentBiomeBands` (`undefined` для нейтрального). */
  biome?: PathBiome;
  /** Следующий биом на стыке со следующим чанком, если биомы различаются. */
  nextBiome?: PathBiome | null;
  /** ID первого раздела (`SiteUnit.id`) в этом чанке. */
  firstUnitId: string;
  /** ID последнего раздела (`SiteUnit.id`) в этом чанке. */
  lastUnitId: string;
  /** Все ID разделов чанка в порядке следования. */
  unitIds: readonly string[];
  /** Общее количество узлов (уроки + повторения) внутри чанка. */
  nodeCount: number;
  isFirstInBand: boolean;
  isLastInBand: boolean;
  /** Истина, если чанк открывает новый курс относительно предыдущего чанка той же полосы. */
  startsNewCourse: boolean;
}

export type BandBoundaryKind = 'biome' | 'course' | 'biome+course';

export interface BandBoundaryMarker {
  /** Стабильный ключ стыка (`<fromChunkId>-><toChunkId>`). */
  key: string;
  kind: BandBoundaryKind;
  fromChunkId: string;
  toChunkId: string;
  fromCourseSlug: string;
  toCourseSlug: string;
  fromBiome?: PathBiome;
  toBiome?: PathBiome;
  /** ID первого раздела после границы (совпадает с `data-jungle-sep`). */
  anchorUnitId: string;
}

export interface MeasuredBandChunk extends BandChunkDescriptor {
  /** Локальные координаты начала и конца чанка внутри полосы (в px). */
  yStart: number;
  yEnd: number;
}

export interface TrailChunkMeta {
  /** Чанк-владелец сегмента (`fromChunkId`), либо `null`, если координаты вне чанков. */
  chunkId: string | null;
  /** Истина, если отрезок тропы пересекает границу двух чанков или является стыковочным мостом. */
  crossesBoundary: boolean;
}

/**
 * Группирует подряд идущие разделы полосы по паре `(courseSlug, biome)`,
 * сохраняя явные логические чанки даже после склейки соседних биомов.
 */
export function buildBandChunks(entries: readonly BandChunkEntryRef[]): BandChunkDescriptor[] {
  if (!Array.isArray(entries) || entries.length === 0) return [];

  const groups: Array<{
    courseSlug: string;
    biome?: PathBiome;
    unitIds: string[];
    nodeCount: number;
  }> = [];

  for (const entry of entries) {
    const prev = groups[groups.length - 1];
    if (prev && prev.courseSlug === entry.course.slug && prev.biome === entry.biome) {
      prev.unitIds.push(entry.unit.id);
      prev.nodeCount += entry.nodes.length;
    } else {
      groups.push({
        courseSlug: entry.course.slug,
        ...(entry.biome ? { biome: entry.biome } : {}),
        unitIds: [entry.unit.id],
        nodeCount: entry.nodes.length,
      });
    }
  }

  return groups.map((g, index) => {
    const prev = index > 0 ? groups[index - 1] : undefined;
    const next = index < groups.length - 1 ? groups[index + 1] : undefined;
    const firstUnitId = g.unitIds[0]!;
    const lastUnitId = g.unitIds[g.unitIds.length - 1]!;
    const biomeKey = g.biome ?? 'neutral';
    const nextBiome =
      g.biome && next?.biome && g.biome !== next.biome ? next.biome : null;

    return {
      id: `chunk:${biomeKey}:${g.courseSlug}:${firstUnitId}`,
      index,
      courseSlug: g.courseSlug,
      ...(g.biome ? { biome: g.biome } : {}),
      nextBiome,
      firstUnitId,
      lastUnitId,
      unitIds: g.unitIds,
      nodeCount: g.nodeCount,
      isFirstInBand: index === 0,
      isLastInBand: index === groups.length - 1,
      startsNewCourse: prev !== undefined && prev.courseSlug !== g.courseSlug,
    };
  });
}

/**
 * Вычисляет явные маркеры границ между соседними чанками внутри полосы.
 */
export function buildBandBoundaries(chunks: readonly BandChunkDescriptor[]): BandBoundaryMarker[] {
  if (!Array.isArray(chunks) || chunks.length < 2) return [];
  const boundaries: BandBoundaryMarker[] = [];

  for (let i = 0; i < chunks.length - 1; i++) {
    const from = chunks[i]!;
    const to = chunks[i + 1]!;
    const biomeChanged = from.biome !== to.biome;
    const courseChanged = from.courseSlug !== to.courseSlug;
    const kind: BandBoundaryKind =
      biomeChanged && courseChanged ? 'biome+course' : biomeChanged ? 'biome' : 'course';

    boundaries.push({
      key: `${from.id}->${to.id}`,
      kind,
      fromChunkId: from.id,
      toChunkId: to.id,
      fromCourseSlug: from.courseSlug,
      toCourseSlug: to.courseSlug,
      ...(from.biome ? { fromBiome: from.biome } : {}),
      ...(to.biome ? { toBiome: to.biome } : {}),
      anchorUnitId: to.firstUnitId,
    });
  }

  return boundaries;
}

/**
 * Проецирует логические чанки полосы на реально измеренные вертикальные интервалы разделов.
 * Разделы без измерений безопасно пропускаются, не ломая порядок и границы остальных чанков.
 */
export function measureBandChunks(
  chunks: readonly BandChunkDescriptor[],
  unitBands: readonly JungleUnitBand[],
): MeasuredBandChunk[] {
  if (!Array.isArray(chunks) || !Array.isArray(unitBands) || chunks.length === 0 || unitBands.length === 0) {
    return [];
  }
  const byUnitId = new Map<string, JungleUnitBand>();
  for (const band of unitBands) {
    if (!band || !Number.isFinite(band.yStart) || !Number.isFinite(band.yEnd)) continue;
    byUnitId.set(band.id, band);
  }

  const measured: MeasuredBandChunk[] = [];
  for (const chunk of chunks) {
    let yStart = Infinity;
    let yEnd = -Infinity;
    for (const unitId of chunk.unitIds) {
      const band = byUnitId.get(unitId);
      if (!band) continue;
      if (band.yStart < yStart) yStart = band.yStart;
      if (band.yEnd > yEnd) yEnd = band.yEnd;
    }
    if (Number.isFinite(yStart) && Number.isFinite(yEnd) && yEnd > yStart) {
      measured.push({ ...chunk, yStart, yEnd });
    }
  }
  return measured;
}

/**
 * Находит чанк, покрывающий локальную координату `y` (или ближайший к ней, если `y` попал в зазор).
 */
export function findChunkAtY(
  chunks: readonly MeasuredBandChunk[],
  y: number,
): MeasuredBandChunk | null {
  if (chunks.length === 0 || !Number.isFinite(y)) return null;
  let best: MeasuredBandChunk | null = null;
  let bestDist = Infinity;

  for (const chunk of chunks) {
    if (!Number.isFinite(chunk.yStart) || !Number.isFinite(chunk.yEnd)) continue;
    if (y >= chunk.yStart && y <= chunk.yEnd) return chunk;
    const dist = y < chunk.yStart ? chunk.yStart - y : y - chunk.yEnd;
    if (dist < bestDist) {
      bestDist = dist;
      best = chunk;
    }
  }

  return best;
}

/**
 * Находит чанк, содержащий указанный `unitId`.
 */
export function findChunkForUnit<T extends BandChunkDescriptor>(
  chunks: readonly T[] | undefined,
  unitId: string,
): T | null {
  if (!chunks || chunks.length === 0 || !unitId) return null;
  for (const chunk of chunks) {
    if (chunk.unitIds.includes(unitId)) return chunk;
  }
  return null;
}

/**
 * Возвращает подмножество измеренных чанков, пересекающих окно `[localTop - marginPx, localBot + marginPx]`.
 * Готовая основа для будущей почанковой виртуализации SVG и `path-cross-trail`.
 */
export function computeBandChunkWindow(
  chunks: readonly MeasuredBandChunk[],
  localTop: number,
  localBot: number,
  marginPx = 0,
): MeasuredBandChunk[] {
  if (
    !Array.isArray(chunks) ||
    chunks.length === 0 ||
    !Number.isFinite(localTop) ||
    !Number.isFinite(localBot)
  ) {
    return [];
  }
  const safeMargin = Number.isFinite(marginPx) ? Math.max(0, marginPx) : 0;
  const winTop = Math.min(localTop, localBot) - safeMargin;
  const winBot = Math.max(localTop, localBot) + safeMargin;
  return chunks.filter(
    (chunk) =>
      Number.isFinite(chunk.yStart) &&
      Number.isFinite(chunk.yEnd) &&
      chunk.yEnd >= winTop &&
      chunk.yStart <= winBot,
  );
}

/**
 * Строит быстрый словарь `unitId -> chunkId` для маркировки узлов и сегментов `path-cross-trail`.
 */
export function buildUnitToChunkMap(chunks: readonly BandChunkDescriptor[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const chunk of chunks) {
    for (const unitId of chunk.unitIds) {
      map.set(unitId, chunk.id);
    }
  }
  return map;
}

/**
 * Классифицирует сегмент `path-cross-trail`: внутренний сегмент чанка или мост через границу чанков.
 */
export function resolveTrailChunkMeta(
  fromChunkId: string | null | undefined,
  toChunkId: string | null | undefined,
  isEdgeBridge = false,
): TrailChunkMeta {
  const chunkId = fromChunkId ?? toChunkId ?? null;
  const crossesBoundary = Boolean(
    isEdgeBridge || (fromChunkId && toChunkId && fromChunkId !== toChunkId),
  );
  return { chunkId, crossesBoundary };
}
