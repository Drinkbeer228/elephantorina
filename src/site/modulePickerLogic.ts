/**
 * Чистые вспомогательные функции для компактного навигатора «Курсы» (`ModulePicker`):
 * позиционирование прокрутки внутреннего списка разделов и циклическая навигация фокуса (focus trap).
 */
import type { SiteCourse, SiteUnit } from '../content-model/siteData';
import type { CourseSectionMapSummary } from './sectionJump';
import { resolveSectionBiome } from './unifiedPath';

export type PickerBiome = 'savanna' | 'jungle' | 'neutral';

/**
 * Определяет визуальный биом для шапки и палитры `ModulePicker` по выбранному курсу.
 * Учитывает явную тему курса (`resolveSectionBiome`) с безопасным fallback по `slug`.
 */
export function resolvePickerCourseBiome(
  course: Pick<SiteCourse, 'slug' | 'biome' | 'theme'> | undefined,
): PickerBiome {
  if (!course) return 'neutral';
  if (course.theme?.biome === 'neutral') return 'neutral';
  const resolved = resolveSectionBiome(course);
  if (resolved === 'savanna' || resolved === 'jungle') return resolved;
  if (course.slug === 'slonovedenie') return 'savanna';
  if (course.slug === 'veterinary') return 'jungle';
  return 'neutral';
}

export interface CenteredScrollInput {
  /** Смещение целевой строки от верха контейнера списка (`row.offsetTop`). */
  rowOffsetTop: number;
  /** Высота целевой строки (`row.offsetHeight`). */
  rowHeight: number;
  /** Видимая высота прокручиваемого контейнера (`list.clientHeight`). */
  listClientHeight: number;
  /** Полная высота содержимого контейнера (`list.scrollHeight`). */
  listScrollHeight: number;
}

/**
 * Вычисляет локальный `scrollTop` контейнера `.mpick-unit-list`, чтобы целевой раздел
 * оказался по центру списка без вызова `scrollIntoView` (который способен сдвинуть `window.scrollY`).
 */
export function computeCenteredListScrollTop({
  rowOffsetTop,
  rowHeight,
  listClientHeight,
  listScrollHeight,
}: CenteredScrollInput): number {
  const maxScroll = Math.max(0, listScrollHeight - listClientHeight);
  if (maxScroll <= 0) return 0;
  const ideal = Math.round(rowOffsetTop - (listClientHeight - rowHeight) / 2);
  return Math.max(0, Math.min(maxScroll, ideal));
}

/**
 * Определяет следующий индекс элемента при циклическом Tab / Shift+Tab внутри модального окна.
 * Возвращает `-1`, если фокусируемых элементов нет.
 */
export function resolveFocusTrapIndex(
  currentIndex: number,
  total: number,
  shiftKey: boolean,
): number {
  if (total <= 0) return -1;
  if (currentIndex < 0 || currentIndex >= total) {
    return shiftKey ? total - 1 : 0;
  }
  if (shiftKey) {
    return currentIndex === 0 ? total - 1 : currentIndex - 1;
  }
  return currentIndex === total - 1 ? 0 : currentIndex + 1;
}

/**
 * Определяет, должен ли клик по подложке `.mpick-backdrop` закрывать окошко «Курсы».
 */
export function shouldDismissOnBackdropClick({
  isDirectBackdropTarget,
  pointerStartedInsideDialog,
  isJumping,
}: {
  isDirectBackdropTarget: boolean;
  pointerStartedInsideDialog: boolean;
  isJumping: boolean;
}): boolean {
  if (isJumping) return false;
  if (pointerStartedInsideDialog) return false;
  return isDirectBackdropTarget;
}

export interface ListEdgeFades {
  fadeTop: boolean;
  fadeBottom: boolean;
}

/**
 * Вычисляет видимость мягкого затухания верхнего и нижнего краёв списка `.mpick-unit-list`.
 */
export function computeListEdgeFades({
  scrollTop,
  clientHeight,
  scrollHeight,
  thresholdPx = 4,
}: {
  scrollTop: number;
  clientHeight: number;
  scrollHeight: number;
  thresholdPx?: number;
}): ListEdgeFades {
  const maxScroll = Math.max(0, scrollHeight - clientHeight);
  if (maxScroll <= thresholdPx) {
    return { fadeTop: false, fadeBottom: false };
  }
  return {
    fadeTop: scrollTop > thresholdPx,
    fadeBottom: scrollTop < maxScroll - thresholdPx,
  };
}

/**
 * Вычисляет следующий индекс курса при циклическом переключении стрелками «влево / вправо»
 * в шапке навигатора разделов.
 */
export function resolveCourseStepIndex(
  currentIndex: number,
  total: number,
  delta: -1 | 1,
): number {
  if (total <= 0) return -1;
  const safeCurrent = currentIndex >= 0 && currentIndex < total ? currentIndex : 0;
  return (safeCurrent + delta + total) % total;
}

/**
 * Определяет раздел для заголовка в зелёной шапке `ModulePicker`:
 * - если в выбранном курсе есть активный раздел «Вы здесь» (`item.isHere`), показывает именно его;
 * - иначе (при просмотре другого курса стрелками) показывает фокусный раздел этого курса (`focusUnit`).
 */
export function resolvePickerHeaderUnit(
  summary: Pick<CourseSectionMapSummary, 'items' | 'focusUnit'>,
): SiteUnit | undefined {
  return summary.items.find((item) => item.isHere)?.unit ?? summary.focusUnit;
}
