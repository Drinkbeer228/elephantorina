import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SiteCourse } from '../content-model/siteData';
import {
  areRegisteredSceneWindowsReady,
  createSceneWindowRegistry,
  readDomSceneWindowEntries,
  type SceneWindowRegistry,
} from './sceneWindowRegistry';
import { computeUnitScrollTop, isScrollSettled } from './sectionJump';

const MAX_SETTLE_FRAMES = 16;

const readBrowserScrollY = (): number =>
  window.scrollY || document.documentElement?.scrollTop || document.scrollingElement?.scrollTop || 0;

export interface UseSectionJumpOptions {
  courses: readonly SiteCourse[];
  onBeforeJump?: (resolvedUnitId: string) => void;
  onJumpSettled?: (resolvedUnitId: string) => void;
  onClosePicker: () => void;
  registry?: SceneWindowRegistry;
}

/**
 * Оркестрация бесшовного прыжка к любому разделу длинного маршрута:
 * 1) Предпрогревает нужный SVG-бакет `JungleScene` под непрозрачным оверлеем диалога и снимает `body` overflow lock;
 * 2) После flush layout фиксирует `scrollY` точно под липким баннером (с повтором, если iOS Safari зажал первый `scrollTo`);
 * 3) Ждёт подтверждения готовности через контракт `SceneWindowRegistry` (с DOM-фоллбэком для обратной совместимости),
 *    выдерживает 2 кадра композитинга и снимает оверлей.
 */
export function useSectionJump({
  courses,
  onBeforeJump,
  onJumpSettled,
  onClosePicker,
  registry,
}: UseSectionJumpOptions) {
  const [jumping, setJumping] = useState(false);
  const [prewarmScrollY, setPrewarmScrollY] = useState<number | null>(null);
  const jumpingRef = useRef(false);
  const jumpGenRef = useRef(0);
  const jumpRafsRef = useRef<number[]>([]);

  const ownRegistry = useMemo(() => createSceneWindowRegistry(), []);
  const sceneWindowRegistry = registry ?? ownRegistry;

  const coursesRef = useRef(courses);
  coursesRef.current = courses;
  const onBeforeJumpRef = useRef(onBeforeJump);
  onBeforeJumpRef.current = onBeforeJump;
  const onJumpSettledRef = useRef(onJumpSettled);
  onJumpSettledRef.current = onJumpSettled;
  const onClosePickerRef = useRef(onClosePicker);
  onClosePickerRef.current = onClosePicker;

  const cancelPendingJump = useCallback(() => {
    jumpGenRef.current += 1;
    jumpingRef.current = false;
    for (const id of jumpRafsRef.current) window.cancelAnimationFrame(id);
    jumpRafsRef.current = [];
  }, []);

  const cancelJump = useCallback(() => {
    cancelPendingJump();
    setJumping(false);
    setPrewarmScrollY(null);
  }, [cancelPendingJump]);

  useEffect(() => () => {
    cancelPendingJump();
  }, [cancelPendingJump]);

  const handleJumpToUnit = useCallback((targetSlug: string, targetUnitId: string) => {
    const targetCourse = coursesRef.current.find((c) => c.slug === targetSlug);
    const resolvedUnitId = targetUnitId || targetCourse?.units[0]?.id;
    if (!resolvedUnitId) {
      onClosePickerRef.current();
      return;
    }

    const targetEl = document.getElementById(resolvedUnitId);
    if (!targetEl) {
      onClosePickerRef.current();
      return;
    }

    cancelPendingJump();
    const gen = jumpGenRef.current;

    const measureTargetScrollY = () => {
      const bannerBottom = document.querySelector('.banner')?.getBoundingClientRect().bottom ?? 72;
      const curY = readBrowserScrollY();
      const unitDocTop = targetEl.getBoundingClientRect().top + curY;
      const docHeight = document.documentElement?.scrollHeight || document.body?.scrollHeight || 0;
      const viewportHeight = window.innerHeight || 844;
      return computeUnitScrollTop({
        unitDocTop,
        bannerBottom,
        docHeight,
        viewportHeight,
      });
    };

    const scheduleRaf = (fn: () => void) => {
      const id = window.requestAnimationFrame(() => {
        if (jumpGenRef.current !== gen) return;
        fn();
      });
      jumpRafsRef.current.push(id);
    };

    const areSceneWindowsReady = (actualScrollY: number, expectedScrollY: number): boolean => {
      const vh = window.innerHeight || 844;
      const registered = sceneWindowRegistry.list();
      const entries = registered.length > 0 ? registered : readDomSceneWindowEntries(document);
      return areRegisteredSceneWindowsReady(entries, actualScrollY, expectedScrollY, vh, 4);
    };

    onBeforeJumpRef.current?.(resolvedUnitId);
    jumpingRef.current = true;
    // Кадр 0: мгновенно переводим оверлей в состояние посадки (.is-jumping) без синхронного пересчёта SVG/layout.
    setJumping(true);

    const finishJump = () => {
      onJumpSettledRef.current?.(resolvedUnitId);
      jumpingRef.current = false;
      onClosePickerRef.current();
      setJumping(false);
      setPrewarmScrollY(null);
      jumpRafsRef.current = [];
    };

    scheduleRaf(() => {
      // Освобождаем body scroll и предпрогреваем целевой SVG-бакет уже под отрисованной непрозрачной занавеской.
      document.body.style.overflow = '';
      let targetScrollY = measureTargetScrollY();
      setPrewarmScrollY(targetScrollY);

      scheduleRaf(() => {
        const refreshedTarget = measureTargetScrollY();
        if (Math.abs(refreshedTarget - targetScrollY) > 1) {
          targetScrollY = refreshedTarget;
          setPrewarmScrollY(targetScrollY);
        }
        window.scrollTo({ top: targetScrollY, behavior: 'auto' });

        let attempts = 0;

        const waitForReady = () => {
          attempts += 1;
          const actualY = readBrowserScrollY();
          if (!isScrollSettled(actualY, targetScrollY, 4)) {
            window.scrollTo({ top: targetScrollY, behavior: 'auto' });
          }
          const ready = areSceneWindowsReady(readBrowserScrollY(), targetScrollY);
          if (ready || attempts >= MAX_SETTLE_FRAMES) {
            // Два кадра композитинга под непрозрачным оверлеем, чтобы WebKit/GPU гарантированно отрисовал тайлы.
            scheduleRaf(() => {
              scheduleRaf(finishJump);
            });
            return;
          }
          scheduleRaf(waitForReady);
        };

        scheduleRaf(waitForReady);
      });
    });
  }, [cancelPendingJump, sceneWindowRegistry]);

  return {
    jumping,
    jumpingRef,
    jumpGenRef,
    prewarmScrollY,
    sceneWindowRegistry,
    handleJumpToUnit,
    cancelPendingJump,
    cancelJump,
  };
}
