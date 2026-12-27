/**
 * Контракт окон сцены (реестр смонтированных диапазонов SVG-сцен).
 * Позволяет координатору прыжков (`useSectionJump`) проверять готовность кадра
 * напрямую через состояние сцены, не опираясь на чтение DOM-атрибутов `data-svg-y0`/`data-svg-y1`.
 */
import {
  computeBandChunkWindow,
  findChunkForUnit,
  type BandBoundaryMarker,
  type MeasuredBandChunk,
} from './bandChunks';
import { isJumpFrameReady, isScrollSettled, type MountedWindowRange } from './sectionJump';

export interface SceneWindowEntry {
  /** Уникальный идентификатор полосы сцены (например, `band.key`). */
  id: string;
  /** Полная высота полосы сцены в px. */
  bandHeight: number;
  /** Смонтированное окно SVG `[y0, y1]` в локальных координатах полосы. */
  mountedWindow: MountedWindowRange | null;
  /** Возвращает верхнюю границу полосы в координатах документа для переданного `actualScrollY`. */
  getBandDocTop: (actualScrollY: number) => number;
  /** Необязательные измеренные чанки `(courseSlug, biome)` внутри полосы. */
  chunks?: readonly MeasuredBandChunk[];
  /** Необязательные маркеры границ между чанками внутри полосы. */
  boundaries?: readonly BandBoundaryMarker[];
}

export interface SceneWindowRegistry {
  upsert: (entry: SceneWindowEntry) => void;
  unregister: (id: string) => void;
  get: (id: string) => SceneWindowEntry | undefined;
  list: () => readonly SceneWindowEntry[];
  size: () => number;
  clear: () => void;
}

/** Создаёт потокобезопасный в рамках React-дерева реестр активных окон сцен. */
export function createSceneWindowRegistry(): SceneWindowRegistry {
  const entries = new Map<string, SceneWindowEntry>();
  return {
    upsert(entry) {
      entries.set(entry.id, entry);
    },
    unregister(id) {
      entries.delete(id);
    },
    get(id) {
      return entries.get(id);
    },
    list() {
      return Array.from(entries.values());
    },
    size() {
      return entries.size;
    },
    clear() {
      entries.clear();
    },
  };
}

/**
 * Проверяет готовность всех зарегистрированных окон сцены для целевого кадра прыжка:
 * 1) `actualScrollY` зафиксировался у `expectedScrollY`;
 * 2) каждая полоса сцены, пересекающая видимый вьюпорт, имеет смонтированное окно `[y0, y1]`,
 *    полностью покрывающее видимую область.
 */
export function areRegisteredSceneWindowsReady(
  entries: readonly SceneWindowEntry[],
  actualScrollY: number,
  expectedScrollY: number,
  viewportHeight: number,
  tolerancePx = 4,
): boolean {
  if (entries.length === 0) {
    return isScrollSettled(actualScrollY, expectedScrollY, tolerancePx);
  }
  let checkedAny = false;
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]!;
    if (entry.bandHeight <= 0) continue;
    checkedAny = true;
    if (
      !isJumpFrameReady({
        actualScrollY,
        targetScrollY: expectedScrollY,
        bandDocTop: entry.getBandDocTop(actualScrollY),
        bandHeight: entry.bandHeight,
        viewportHeight,
        mountedWindow: entry.mountedWindow,
        tolerancePx,
      })
    ) {
      return false;
    }
  }
  return checkedAny ? true : isScrollSettled(actualScrollY, expectedScrollY, tolerancePx);
}

/**
 * Резервное чтение диапазонов из DOM (`data-svg-y0`/`data-svg-y1`) для обратной совместимости,
 * если `JungleScene` смонтирована вне контекста `SceneWindowRegistry`.
 */
export function readDomSceneWindowEntries(root: ParentNode | null = typeof document !== 'undefined' ? document : null): SceneWindowEntry[] {
  if (!root) return [];
  const backdrops = Array.from(root.querySelectorAll<HTMLElement>('.jungle-backdrop'));
  const entries: SceneWindowEntry[] = [];
  for (let i = 0; i < backdrops.length; i++) {
    const bd = backdrops[i]!;
    const bandHeight = Number(bd.dataset.bandHeight || bd.offsetHeight || 0);
    if (bandHeight <= 0) continue;
    const svg = bd.querySelector<SVGSVGElement>('.jungle-svg');
    const y0Attr = svg?.getAttribute('data-svg-y0');
    const y1Attr = svg?.getAttribute('data-svg-y1');
    const mountedWindow =
      y0Attr != null && y1Attr != null
        ? { y0: Number(y0Attr), y1: Number(y1Attr) }
        : null;
    entries.push({
      id: `dom:${i}`,
      bandHeight,
      mountedWindow,
      getBandDocTop: (actualScrollY: number) => bd.getBoundingClientRect().top + actualScrollY,
    });
  }
  return entries;
}

export interface RegisteredUnitWindowMatch {
  entry: SceneWindowEntry;
  chunk: MeasuredBandChunk;
}

/**
 * Находит зарегистрированную полосу и конкретный чанк, владеющий указанным `unitId`.
 */
export function findRegisteredSceneWindowForUnit(
  registry: Pick<SceneWindowRegistry, 'list'>,
  unitId: string,
): RegisteredUnitWindowMatch | null {
  if (!unitId) return null;
  const entries = registry.list();
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]!;
    const chunk = findChunkForUnit(entry.chunks, unitId);
    if (chunk) return { entry, chunk };
  }
  return null;
}

/**
 * Возвращает измеренные чанки полосы, пересекающие видимый вьюпорт при `actualScrollY`.
 */
export function getActiveChunksAtScrollY(
  entry: SceneWindowEntry,
  actualScrollY: number,
  viewportHeight: number,
  marginPx = 0,
): MeasuredBandChunk[] {
  if (!entry.chunks || entry.chunks.length === 0) return [];
  if (!Number.isFinite(actualScrollY) || !Number.isFinite(viewportHeight)) return [];
  const bandDocTop = entry.getBandDocTop(actualScrollY);
  if (!Number.isFinite(bandDocTop)) return [];
  const localTop = actualScrollY - bandDocTop;
  const localBot = localTop + Math.max(1, viewportHeight);
  return computeBandChunkWindow(entry.chunks, localTop, localBot, marginPx);
}
