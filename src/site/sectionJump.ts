/** Чистые расчёты для карты разделов и бесшовного прыжка к любому разделу длинного маршрута. */
import type { SiteCourse, SiteUnit } from '../content-model/siteData';
import { ACTIVE_UNIT_LINE_OFFSET_PX } from './activeUnit';
import { unitProgress } from './header';
import { unlockedLessons } from './logic';
import { quantizeViewportBand, type ViewportBand } from './savannaViewport';
import type { Progress } from './store';

/**
 * Зазор под нижней кромкой липкого баннера при прыжке к разделу.
 * Строго меньше `ACTIVE_UNIT_LINE_OFFSET_PX` (24px), поэтому `pickActiveUnitId`
 * гарантированно выбирает целевой раздел сразу после фиксации `scrollY`.
 */
export const JUMP_BANNER_CLEARANCE_PX = 8;

export interface UnitScrollTargetInput {
  /** Верхняя координата целевого `<section class="unit">` в координатах документа. */
  unitDocTop: number;
  /** Нижняя кромка липкого `.banner` в координатах вьюпорта (px от верхнего края). */
  bannerBottom: number;
  /** Полная высота документа (`document.documentElement.scrollHeight`). */
  docHeight: number;
  /** Высота вьюпорта (`window.innerHeight`). */
  viewportHeight: number;
  /** Дополнительный зазор под баннером (по умолчанию 8px < ACTIVE_UNIT_LINE_OFFSET_PX). */
  clearancePx?: number;
}

/**
 * Вычисляет точную целевую координату `window.scrollY`, при которой верх раздела
 * встаёт ровно под липким баннером (с запасом clearancePx), но не выходит за пределы документа.
 */
export function computeUnitScrollTop({
  unitDocTop,
  bannerBottom,
  docHeight,
  viewportHeight,
  clearancePx = JUMP_BANNER_CLEARANCE_PX,
}: UnitScrollTargetInput): number {
  const safeClearance = Math.min(Math.max(0, clearancePx), ACTIVE_UNIT_LINE_OFFSET_PX - 2);
  const safeBannerBottom = Math.max(0, Number.isFinite(bannerBottom) ? bannerBottom : 0);
  const raw = Math.round(unitDocTop - (safeBannerBottom + safeClearance));
  const maxScroll = Math.max(0, Math.round(docHeight - Math.max(1, viewportHeight)));
  return Math.max(0, Math.min(maxScroll, raw));
}

/**
 * Рассчитывает локальный квантованный бакет оконного рендера `JungleScene` для целевого `scrollY`.
 * Возвращает `null`, если целевой вьюпорт не пересекает данную полосу сцены (с буфером 720px).
 */
export function computePrewarmBand(
  targetScrollY: number,
  bandDocTop: number,
  bandHeight: number,
  viewportHeight: number,
  bucketPx = 360,
  marginPx = 720,
): ViewportBand | null {
  if (!Number.isFinite(targetScrollY) || bandHeight <= 0) return null;
  const vh = Math.max(1, viewportHeight);
  const localTop = targetScrollY - bandDocTop;
  const localBot = localTop + vh;
  if (localBot < -marginPx || localTop > bandHeight + marginPx) return null;
  return quantizeViewportBand(localTop, localBot, bandHeight, bucketPx);
}

export interface MountedWindowRange {
  y0: number;
  y1: number;
}

/**
 * Проверяет, что фактический `window.scrollY` зафиксировался у целевой позиции прыжка.
 */
export function isScrollSettled(
  actualScrollY: number,
  targetScrollY: number,
  tolerancePx = 4,
): boolean {
  if (!Number.isFinite(actualScrollY) || !Number.isFinite(targetScrollY)) return false;
  return Math.abs(actualScrollY - targetScrollY) <= Math.max(0, tolerancePx);
}

/**
 * Проверяет, что смонтированное SVG-окно [y0, y1] полностью покрывает видимую часть
 * полосы сцены [localTop, localBot] (в пределах [0, bandHeight]).
 */
export function doesMountWindowCoverViewport(
  mounted: MountedWindowRange,
  localTop: number,
  localBot: number,
  bandHeight: number,
): boolean {
  if (bandHeight <= 0) return true;
  if (localBot <= 0 || localTop >= bandHeight) return true;
  const reqTop = Math.max(0, Math.floor(localTop));
  const reqBot = Math.min(bandHeight, Math.ceil(localBot));
  return mounted.y0 <= reqTop && mounted.y1 >= reqBot;
}

export interface JumpReadinessInput {
  actualScrollY: number;
  targetScrollY: number;
  bandDocTop: number;
  bandHeight: number;
  viewportHeight: number;
  mountedWindow: MountedWindowRange | null;
  tolerancePx?: number;
}

/**
 * Единая проверка готовности кадра перед снятием непрозрачного оверлея «Курсы»:
 * 1) прокрутка реально дошла до targetScrollY (iOS Safari не зажал scrollTo);
 * 2) если сцена пересекает видимый вьюпорт, её SVG-окно уже смонтировано и покрывает вьюпорт.
 */
export function isJumpFrameReady({
  actualScrollY,
  targetScrollY,
  bandDocTop,
  bandHeight,
  viewportHeight,
  mountedWindow,
  tolerancePx = 4,
}: JumpReadinessInput): boolean {
  if (!isScrollSettled(actualScrollY, targetScrollY, tolerancePx)) return false;
  const vh = Math.max(1, viewportHeight);
  const localTop = actualScrollY - bandDocTop;
  const localBot = localTop + vh;
  if (localBot <= 0 || localTop >= bandHeight) return true;
  if (!mountedWindow) return false;
  return doesMountWindowCoverViewport(mountedWindow, localTop, localBot, bandHeight);
}

export type SectionMapStatus = 'here' | 'done' | 'active' | 'upcoming';

export interface SectionMapUnitItem {
  unit: SiteUnit;
  unitIndex: number;
  done: number;
  total: number;
  pct: number;
  unlocked: boolean;
  completed: boolean;
  isHere: boolean;
  isFocus: boolean;
  status: SectionMapStatus;
}

export interface CourseSectionMapSummary {
  courseSlug: string;
  done: number;
  total: number;
  pct: number;
  started: boolean;
  completed: boolean;
  focusUnitIndex: number;
  focusUnit: SiteUnit | undefined;
  items: SectionMapUnitItem[];
}

/**
 * Собирает модель карты разделов для одного курса: общий прогресс, рекомендуемый раздел
 * для кнопки «Продолжить / Открыть» и статус каждого раздела.
 */
export function buildCourseSectionMap(
  course: SiteCourse,
  progress: Progress,
  activeUnitId?: string | null,
): CourseSectionMapSummary {
  const { open, next } = unlockedLessons(course, (id) => !!progress.lessons[id]?.done);
  let total = 0;
  let done = 0;

  let focusUnitIndex = 0;
  if (next) {
    const idx = course.units.findIndex((u) => u.lessons.some((l) => l.id === next));
    if (idx >= 0) focusUnitIndex = idx;
  } else if (course.units.length > 0) {
    focusUnitIndex = course.units.length - 1;
  }

  const items: SectionMapUnitItem[] = course.units.map((unit, unitIndex) => {
    const up = unitProgress(unit, progress, open);
    total += up.total;
    done += up.done;
    const isHere = Boolean(activeUnitId && unit.id === activeUnitId);
    const isFocus = unitIndex === focusUnitIndex;

    let status: SectionMapStatus;
    if (isHere) {
      status = 'here';
    } else if (up.completed) {
      status = 'done';
    } else if (up.done > 0 || up.unlocked) {
      status = 'active';
    } else {
      status = 'upcoming';
    }

    return {
      unit,
      unitIndex,
      done: up.done,
      total: up.total,
      pct: up.pct,
      unlocked: up.unlocked,
      completed: up.completed,
      isHere,
      isFocus,
      status,
    };
  });

  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return {
    courseSlug: course.slug,
    done,
    total,
    pct,
    started: done > 0,
    completed: total > 0 && done >= total,
    focusUnitIndex,
    focusUnit: course.units[focusUnitIndex],
    items,
  };
}
