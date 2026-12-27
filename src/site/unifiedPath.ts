/**
 * Чистая логика сборки единого непрерывного учебного пути:
 *   Путь → Разделы (SiteCourse) → Уровни (SiteUnit) → Уроки (SiteLesson)
 *
 * Биомы (`savanna`, `jungle`) — необязательное визуальное оформление раздела.
 * Если раздел не задал `theme.json` или указал `biome: 'neutral'`, он автоматически
 * рендерится на стандартном нейтральном фоне пути (`.neutral-section-band`).
 */
import type { SiteCourse, SiteLesson, SiteUnit } from '../content-model/siteData';
import { effectiveBiome, type SectionTheme } from '../content-model/pathLayout';
import {
  buildBandBoundaries,
  buildBandChunks,
  type BandBoundaryMarker,
  type BandChunkDescriptor,
} from './bandChunks';
import type { PathBiome } from './jungleLayout';
import type { Progress } from './store';

export const UNIFIED_REVIEW_PREFIX = 'review:';
export const UNIFIED_REVIEW_MIN = 3;

export interface UnifiedNodeInfo {
  id: string;
  courseSlug: string;
  courseIndex: number;
  unitId: string;
  unitIndex: number; // индекс уровня внутри своего раздела
  globalUnitIndex: number; // сквозной индекс уровня на всём пути
  indexInUnit: number;
  unitTotal: number;
  kind: 'lesson' | 'review';
  lesson?: SiteLesson;
  done: boolean;
  locked: boolean;
}

export interface UnifiedUnitEntry {
  course: SiteCourse;
  courseIndex: number;
  unit: SiteUnit;
  unitIndex: number;
  globalUnitIndex: number;
  theme?: SectionTheme;
  biome?: PathBiome;
  nodes: UnifiedNodeInfo[];
  nodeStartIndex: number;
}

export interface UnifiedPathBand {
  key: string;
  kind: 'biome' | 'neutral';
  biome?: PathBiome;
  nextBiome?: PathBiome | null;
  theme?: SectionTheme;
  courseSlug?: string;
  entries: UnifiedUnitEntry[];
  /** Явные чанки `(courseSlug, biome)` внутри полосы, сохраняемые даже после `mergeAdjacentBiomeBands`. */
  chunks?: BandChunkDescriptor[];
  /** Явные маркеры границ между чанками внутри полосы. */
  boundaries?: BandBoundaryMarker[];
}

export interface UnifiedPathModel {
  entries: UnifiedUnitEntry[];
  nodes: UnifiedNodeInfo[];
  bands: UnifiedPathBand[];
}

/** Определяет эффективный биом-сцену раздела исключительно из его темы / явного `biome`.
 *  Отсутствие темы или `biome: 'neutral'` всегда даёт `undefined` (стандартный нейтральный фон). */
export function resolveSectionBiome(course: Pick<SiteCourse, 'biome' | 'theme'>): PathBiome | undefined {
  if (course.theme?.biome === 'neutral') return undefined;
  const fromTheme = effectiveBiome(course.theme);
  if (fromTheme) return fromTheme;
  if (course.biome === 'savanna' || course.biome === 'jungle') return course.biome;
  return undefined;
}

/** Строит сквозную модель единого учебного пути по всем опубликованным разделам в порядке следования. */
export function buildUnifiedPath(courses: readonly SiteCourse[], progress: Progress): UnifiedPathModel {
  const entries: UnifiedUnitEntry[] = [];
  const allNodes: UnifiedNodeInfo[] = [];

  let globalUnitIndex = 0;

  courses.forEach((course, courseIndex) => {
    const biome = resolveSectionBiome(course);
    course.units.forEach((unit, unitIndex) => {
      const hasReview = unit.lessons.reduce((sum, l) => sum + l.exercises.length, 0) >= UNIFIED_REVIEW_MIN;
      const total = unit.lessons.length + (hasReview ? 1 : 0);
      const nodeStartIndex = allNodes.length;
      const mine: UnifiedNodeInfo[] = [];

      unit.lessons.forEach((lesson, i) => {
        const node: UnifiedNodeInfo = {
          id: lesson.id,
          courseSlug: course.slug,
          courseIndex,
          unitId: unit.id,
          unitIndex,
          globalUnitIndex,
          indexInUnit: i,
          unitTotal: total,
          kind: 'lesson',
          lesson,
          done: !!progress.lessons[lesson.id]?.done,
          locked: false,
        };
        mine.push(node);
        allNodes.push(node);
      });

      if (hasReview) {
        const reviewId = `${UNIFIED_REVIEW_PREFIX}${unit.id}`;
        const node: UnifiedNodeInfo = {
          id: reviewId,
          courseSlug: course.slug,
          courseIndex,
          unitId: unit.id,
          unitIndex,
          globalUnitIndex,
          indexInUnit: unit.lessons.length,
          unitTotal: total,
          kind: 'review',
          done: !!progress.lessons[reviewId]?.done,
          locked: false,
        };
        mine.push(node);
        allNodes.push(node);
      }

      entries.push({
        course,
        courseIndex,
        unit,
        unitIndex,
        globalUnitIndex,
        ...(course.theme ? { theme: course.theme } : {}),
        ...(biome ? { biome } : {}),
        nodes: mine,
        nodeStartIndex,
      });

      globalUnitIndex += 1;
    });
  });

  // Группируем соседние уровни в визуальные полосы:
  // - одинаковый биом (`savanna` / `jungle`) идёт одной непрерывной сценой;
  // - каждый нейтральный (или с собственной картинкой/цветом) раздел получает свою независимую полосу.
  const bands: UnifiedPathBand[] = [];
  for (const entry of entries) {
    const prev = bands[bands.length - 1];
    if (entry.biome) {
      if (prev && prev.kind === 'biome' && prev.biome === entry.biome) {
        prev.entries.push(entry);
      } else {
        bands.push({
          key: `biome:${entry.biome}:${entry.unit.id}`,
          kind: 'biome',
          biome: entry.biome,
          nextBiome: null,
          entries: [entry],
        });
      }
    } else if (prev && prev.kind === 'neutral' && prev.courseSlug === entry.course.slug) {
      prev.entries.push(entry);
    } else {
      bands.push({
        key: `neutral:${entry.course.slug}:${entry.unit.id}`,
        kind: 'neutral',
        courseSlug: entry.course.slug,
        ...(entry.theme ? { theme: entry.theme } : {}),
        entries: [entry],
      });
    }
  }

  // Если сразу за биомной полосой идёт другая биомная полоса, включаем плавный переход ландшафта.
  for (let i = 0; i < bands.length - 1; i++) {
    const cur = bands[i]!;
    const nxt = bands[i + 1]!;
    if (cur.kind === 'biome' && nxt.kind === 'biome' && cur.biome && nxt.biome && cur.biome !== nxt.biome) {
      cur.nextBiome = nxt.biome;
    }
  }

  for (const band of bands) {
    const chunks = buildBandChunks(band.entries);
    band.chunks = chunks;
    band.boundaries = buildBandBoundaries(chunks);
  }

  return { entries, nodes: allNodes, bands };
}

/**
 * Объединяет соседние биомные полосы (`savanna`, `jungle`) в единую непрерывную полосу живого ландшафта,
 * где каждый раздел начинается как сухая саванна и эволюционирует в зрелый лес по мере прохождения.
 * Нейтральные / кастомные разделы вне биомов остаются обособленными.
 *
 * Исходные границы курсов и биомов сохраняются в полях `chunks` и `boundaries` каждой полосы.
 */
export function mergeAdjacentBiomeBands(bands: readonly UnifiedPathBand[]): UnifiedPathBand[] {
  const out: UnifiedPathBand[] = [];
  for (const band of bands) {
    const prev = out[out.length - 1];
    if (band.kind === 'biome' && prev && prev.kind === 'biome') {
      prev.entries = [...prev.entries, ...band.entries];
      prev.nextBiome = band.nextBiome ?? null;
      const chunks = buildBandChunks(prev.entries);
      prev.chunks = chunks;
      prev.boundaries = buildBandBoundaries(chunks);
    } else {
      const entries = [...band.entries];
      const chunks = buildBandChunks(entries);
      out.push({
        ...band,
        entries,
        chunks,
        boundaries: buildBandBoundaries(chunks),
      });
    }
  }
  return out;
}

/** Превращает путь из `theme.backgroundImage` в безопасный URL для CSS. */
export function resolveThemeImageUrl(raw: string | undefined, baseUrl = '/'): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^(https?:\/\/|\/)/i.test(trimmed)) return trimmed;
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  return `${base}${trimmed.replace(/^\.\//, '')}`;
}

/**
 * Постоянный визуальный предпросмотр прогресса для разработки и проверки оформления:
 * первый раздел Пути (`globalUnitIndex === 0`) отображается как полностью пройденный.
 * Отключается флагом `?preview=0` в URL (search или hash) либо заменой этой константы на `false`.
 */
export const PREVIEW_FIRST_SECTION_COMPLETE = true;

/** Определяет, активен ли визуальный предпросмотр первого раздела для текущего URL. */
export function isFirstSectionPreviewEnabled(
  searchAndHash: string,
  defaultEnabled: boolean = PREVIEW_FIRST_SECTION_COMPLETE,
): boolean {
  const match = /[?&]preview=(0|1)(?:[&#]|$)/.exec(searchAndHash);
  if (match) return match[1] === '1';
  return defaultEnabled;
}

/**
 * Возвращает визуальную копию модели пути, в которой все узлы первого раздела
 * (`globalUnitIndex === 0`) отмечены как пройденные (`done: true`).
 * Остальные разделы, исходная модель, реальный прогресс, Bolus и localStorage не изменяются.
 */
export function applyFirstSectionVisualPreview(
  model: UnifiedPathModel,
  enabled: boolean,
): UnifiedPathModel {
  if (!enabled) return model;

  const markFirstDone = (entry: UnifiedUnitEntry): UnifiedUnitEntry =>
    entry.globalUnitIndex === 0
      ? {
          ...entry,
          nodes: entry.nodes.map((node) => (node.done ? node : { ...node, done: true })),
        }
      : entry;

  const entries = model.entries.map(markFirstDone);
  const firstEntry = entries.find((e) => e.globalUnitIndex === 0);
  const nodes = entries.flatMap((entry) => entry.nodes);
  const bands = model.bands.map((band) =>
    firstEntry && band.entries.some((e) => e.globalUnitIndex === 0)
      ? {
          ...band,
          entries: band.entries.map((e) => (e.globalUnitIndex === 0 ? firstEntry : e)),
        }
      : band,
  );

  return { entries, nodes, bands };
}

/**
 * Разбирает URL-параметр предпросмотра стадии сезона (`?season=0`, `0.25`, `0.5`, `0.75`, `1`).
 * Принимает любое число в `[0, 1]` из query или hash; при отсутствии возвращает `undefined`.
 */
export function parseSeasonPreviewParam(searchAndHash: string): number | undefined {
  const match = /[?&]season=(-?\d+(?:\.\d+)?)(?:[&#]|$)/.exec(searchAndHash);
  if (!match) return undefined;
  const num = Number(match[1]);
  if (!Number.isFinite(num)) return undefined;
  return Math.max(0, Math.min(1, num));
}

/**
 * Вычисляет визуальную стадию сезона `[0, 1]` строго для первого раздела пути (`globalUnitIndex === 0`).
 * Без `?season=...` опирается исключительно на РЕАЛЬНЫЙ прогресс из исходной модели `realModel`
 * и не подвержен влиянию `PREVIEW_FIRST_SECTION_COMPLETE`.
 */
export function computeFirstSectionSeason(
  realModel: UnifiedPathModel,
  searchAndHash = '',
): number {
  const override = parseSeasonPreviewParam(searchAndHash);
  if (override !== undefined) return override;

  const firstEntry = realModel.entries.find((e) => e.globalUnitIndex === 0);
  if (!firstEntry || firstEntry.nodes.length === 0) return 0;
  const doneCount = firstEntry.nodes.filter((n) => n.done).length;
  return Math.max(0, Math.min(1, doneCount / firstEntry.nodes.length));
}
