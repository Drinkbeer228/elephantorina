import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CourseOverlay, LangManifest, SiteCourse } from '../content-model/siteData';
import { useT } from './i18n';
import { IconCheck, IconNotes } from './icons';
import { locCourseMeta, locUnitTitle, stripStagePrefix } from './localize';
import { href } from './logic';
import {
  computeCenteredListScrollTop,
  computeListEdgeFades,
  resolveCourseStepIndex,
  resolveFocusTrapIndex,
  resolvePickerCourseBiome,
  shouldDismissOnBackdropClick,
  type ListEdgeFades,
  type PickerBiome,
} from './modulePickerLogic';
import { buildCourseSectionMap } from './sectionJump';
import { useProgress } from './state';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]):not([tabindex="-1"]), [href]:not([tabindex="-1"]), [tabindex="0"]';

function formatIndex(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

const NavArrowIcon = ({ dir }: { dir: 'left' | 'right' }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {dir === 'left' ? (
      <>
        <path d="M19 12H5" />
        <path d="M11 6l-6 6 6 6" />
      </>
    ) : (
      <>
        <path d="M5 12h14" />
        <path d="M13 6l6 6-6 6" />
      </>
    )}
  </svg>
);

const PickerHeadArt = ({ biome }: { biome: PickerBiome }) => {
  if (biome === 'savanna') {
    return (
      <svg
        className="mpick-head-art"
        viewBox="0 0 360 72"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 72 L0 54 C52 44, 108 50, 174 44 C236 38, 294 45, 360 36 L360 72 Z"
          fill="currentColor"
          fillOpacity="0.11"
        />
        <path
          d="M0 72 L0 61 C76 54, 152 60, 228 53 C282 48, 324 52, 360 47 L360 72 Z"
          fill="currentColor"
          fillOpacity="0.09"
        />
      </svg>
    );
  }
  if (biome === 'jungle') {
    return (
      <svg
        className="mpick-head-art"
        viewBox="0 0 360 72"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        {/* Лёгкий угловой ботанический акцент строго внутри шапки, не заходя на список */}
        <path
          d="M-6 70 C8 46, 22 24, 48 10 C35 28, 28 45, 24 68 Z M-2 46 C14 38, 28 32, 42 30 C28 39, 14 48, 2 58 Z"
          fill="currentColor"
          fillOpacity="0.14"
        />
        <path
          d="M366 8 C346 14, 330 28, 318 48 C332 42, 344 35, 356 26 C346 40, 336 52, 326 64 C344 58, 358 46, 366 30 Z"
          fill="currentColor"
          fillOpacity="0.15"
        />
        <path
          d="M326 12 C336 10, 348 12, 362 18"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.16"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return null;
};

/**
 * Компактный навигатор разделов поверх «Пути» (саванно-бумажный / лесной референс 390×844):
 * биомная шапка со стрелками переключения курсов влево/вправо и единый список разделов.
 * Тап по строке прыгает к разделу на «Пути», иконка блокнота справа открывает единый
 * экран справочника выбранного курса и раздела.
 * На время прыжка (`isJumping`) включает непрозрачную занавеску до готовности окна сцены.
 */
export const ModulePicker = memo(function ModulePicker({
  courses,
  currentCourseSlug,
  currentUnitId,
  overlays,
  langManifest,
  isJumping = false,
  dueCount = 0,
  onClose,
  onSelectUnit,
}: {
  courses: readonly SiteCourse[];
  currentCourseSlug: string;
  currentUnitId: string;
  overlays: Readonly<Record<string, CourseOverlay | null>>;
  langManifest: LangManifest | null;
  isJumping?: boolean;
  dueCount?: number;
  onClose: () => void;
  onSelectUnit: (courseSlug: string, unitId: string) => void;
}) {
  const { t, tp, lang } = useT();
  const progress = useProgress();
  const [selectedSlug, setSelectedSlug] = useState<string>(() =>
    courses.some((c) => c.slug === currentCourseSlug) ? currentCourseSlug : (courses[0]?.slug ?? ''),
  );
  const prevCurrentCourseSlugRef = useRef(currentCourseSlug);
  useEffect(() => {
    if (prevCurrentCourseSlugRef.current !== currentCourseSlug) {
      prevCurrentCourseSlugRef.current = currentCourseSlug;
      if (courses.some((c) => c.slug === currentCourseSlug)) {
        setSelectedSlug(currentCourseSlug);
      }
    }
  }, [currentCourseSlug, courses]);
  const [edgeFades, setEdgeFades] = useState<ListEdgeFades>({ fadeTop: false, fadeBottom: false });
  const dialogRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const activeRowRef = useRef<HTMLButtonElement>(null);
  const pointerStartedInsideRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const isJumpingRef = useRef(isJumping);
  isJumpingRef.current = isJumping;

  const summaries = useMemo(
    () => courses.map((course) => buildCourseSectionMap(course, progress, currentUnitId)),
    [courses, progress, currentUnitId],
  );

  const selectedIndex = Math.max(0, courses.findIndex((c) => c.slug === selectedSlug));
  const selectedCourse = courses[selectedIndex] ?? courses[0];
  const selectedSummary = summaries[selectedIndex] ?? summaries[0];
  const canSwitchCourses = courses.length > 1;
  const prevIdx = resolveCourseStepIndex(selectedIndex, courses.length, -1);
  const nextIdx = resolveCourseStepIndex(selectedIndex, courses.length, 1);
  const prevCourse = prevIdx >= 0 ? courses[prevIdx] : undefined;
  const nextCourse = nextIdx >= 0 ? courses[nextIdx] : undefined;

  useEffect(() => {
    const prevFocused =
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : null;
    dialogRef.current?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    const onHash = () => onCloseRef.current();
    window.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('hashchange', onHash);
      const restoreTarget =
        prevFocused && prevFocused.isConnected
          ? prevFocused
          : document.querySelector<HTMLElement>('.banner-main');
      restoreTarget?.focus({ preventScroll: true });
    };
  }, []);

  const syncEdgeFades = useCallback(() => {
    const listEl = listRef.current;
    if (!listEl) return;
    const next = computeListEdgeFades({
      scrollTop: listEl.scrollTop,
      clientHeight: listEl.clientHeight,
      scrollHeight: listEl.scrollHeight,
    });
    setEdgeFades((prev) =>
      prev.fadeTop === next.fadeTop && prev.fadeBottom === next.fadeBottom ? prev : next,
    );
  }, []);

  useEffect(() => {
    const listEl = listRef.current;
    if (!listEl || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      syncEdgeFades();
    });
    ro.observe(listEl);
    return () => {
      ro.disconnect();
    };
  }, [syncEdgeFades]);

  // Центрируем текущий/фокусный раздел строго внутри локального списка, не затрагивая window.scrollY.
  useEffect(() => {
    if (isJumpingRef.current) return;
    const listEl = listRef.current;
    if (!listEl) return;
    const rafId = window.requestAnimationFrame(() => {
      if (isJumpingRef.current) return;
      const rowEl = activeRowRef.current;
      if (!rowEl || !listEl.contains(rowEl)) {
        listEl.scrollTop = 0;
        syncEdgeFades();
        return;
      }
      listEl.scrollTop = computeCenteredListScrollTop({
        rowOffsetTop: rowEl.offsetTop,
        rowHeight: rowEl.offsetHeight,
        listClientHeight: listEl.clientHeight,
        listScrollHeight: listEl.scrollHeight,
      });
      syncEdgeFades();
    });
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [selectedCourse?.slug, currentUnitId, syncEdgeFades]);

  // Согласовано с useSectionJump: блокируем прокрутку фона после первого кадра открытия и снимаем перед scrollTo.
  useEffect(() => {
    if (isJumping) {
      document.body.style.overflow = '';
      return;
    }
    const rafId = window.requestAnimationFrame(() => {
      if (!isJumpingRef.current) {
        document.body.style.overflow = 'hidden';
      }
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      document.body.style.overflow = '';
    };
  }, [isJumping]);

  if (!selectedCourse || !selectedSummary) return null;

  const selectedCourseMeta = locCourseMeta(selectedCourse, langManifest);
  const pickerBiome = resolvePickerCourseBiome(selectedCourse);
  const prevCourseMeta = prevCourse ? locCourseMeta(prevCourse, langManifest) : null;
  const nextCourseMeta = nextCourse ? locCourseMeta(nextCourse, langManifest) : null;
  const selectedOverlay = overlays[selectedCourse.slug] ?? null;

  const stepCourse = (delta: -1 | 1) => {
    if (!canSwitchCourses) return;
    const idx = resolveCourseStepIndex(selectedIndex, courses.length, delta);
    const target = idx >= 0 ? courses[idx] : undefined;
    if (target) setSelectedSlug(target.slug);
  };

  const handleDialogKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (canSwitchCourses && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const target = e.target as HTMLElement | null;
      if (!target || !target.closest('.mpick-unit-list')) {
        e.preventDefault();
        stepCourse(e.key === 'ArrowLeft' ? -1 : 1);
        return;
      }
    }
    if (e.key !== 'Tab') return;
    const dialogEl = dialogRef.current;
    if (!dialogEl) return;
    const focusables = Array.from(dialogEl.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
    if (focusables.length === 0) return;
    const currentIdx = document.activeElement instanceof HTMLElement
      ? focusables.indexOf(document.activeElement)
      : -1;
    const nextFocusIdx = resolveFocusTrapIndex(currentIdx, focusables.length, e.shiftKey);
    if (nextFocusIdx >= 0) {
      e.preventDefault();
      focusables[nextFocusIdx]?.focus({ preventScroll: true });
    }
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const startedInside = pointerStartedInsideRef.current;
    pointerStartedInsideRef.current = false;
    if (
      shouldDismissOnBackdropClick({
        isDirectBackdropTarget: e.target === e.currentTarget,
        pointerStartedInsideDialog: startedInside,
        isJumping,
      })
    ) {
      onClose();
    }
  };

  const triggerJump = (courseSlug: string, unitId: string) => {
    if (isJumping) return;
    onSelectUnit(courseSlug, unitId);
  };

  return (
    <div
      className={`mpick-backdrop${isJumping ? ' is-jumping' : ''}`}
      data-testid="courses-backdrop"
      data-picker-biome={pickerBiome}
      onClick={handleBackdropClick}
    >
      <div
        ref={dialogRef}
        id="mpick-dialog"
        className={`mpick${isJumping ? ' is-jumping' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mpick-title"
        tabIndex={-1}
        data-testid="courses-picker"
        data-course-slug={selectedCourse.slug}
        data-picker-biome={pickerBiome}
        onPointerDown={() => {
          pointerStartedInsideRef.current = true;
        }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleDialogKeyDown}
      >
        <div className="mpick-head" role="group" aria-label={t('courses.switcherAria')}>
          <PickerHeadArt biome={pickerBiome} />
          <button
            type="button"
            className="mpick-nav-btn"
            onClick={() => stepCourse(-1)}
            disabled={!canSwitchCourses}
            aria-label={prevCourseMeta ? prevCourseMeta.text.title : t('courses.switcherAria')}
            title={prevCourseMeta?.text.title}
            data-testid="courses-prev"
            data-no-ui-sound="1"
          >
            <NavArrowIcon dir="left" />
          </button>

          <div className={`mpick-head-mid${canSwitchCourses ? ' has-dots' : ''}`}>
            <button
              ref={closeRef}
              type="button"
              className="mpick-head-center"
              onClick={onClose}
              aria-label={t('modules.close')}
              title={t('modules.close')}
              data-testid="courses-close"
            >
              <h2
                id="mpick-title"
                className="mpick-head-title"
                {...(lang !== 'ru' && !selectedCourseMeta.translated ? { lang: 'ru' } : {})}
              >
                {selectedCourseMeta.text.title}
              </h2>
            </button>

            {canSwitchCourses && (
              <div className="mpick-dots" data-testid="courses-dots">
                {courses.map((course) => {
                  const meta = locCourseMeta(course, langManifest);
                  const isActive = course.slug === selectedCourse.slug;
                  return (
                    <button
                      key={course.slug}
                      type="button"
                      className={`mpick-dot${isActive ? ' is-active' : ''}`}
                      aria-label={meta.text.title}
                      aria-current={isActive ? 'true' : undefined}
                      title={meta.text.title}
                      data-testid={`courses-dot-${course.slug}`}
                      data-active={isActive ? '1' : undefined}
                      data-no-ui-sound="1"
                      onClick={() => setSelectedSlug(course.slug)}
                    >
                      <span className="mpick-dot-bar" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            className="mpick-nav-btn"
            onClick={() => stepCourse(1)}
            disabled={!canSwitchCourses}
            aria-label={nextCourseMeta ? nextCourseMeta.text.title : t('courses.switcherAria')}
            title={nextCourseMeta?.text.title}
            data-testid="courses-next"
            data-no-ui-sound="1"
          >
            <NavArrowIcon dir="right" />
          </button>
        </div>

        <div className="mpick-body">
          <div
            className="mpick-unit-list-wrap"
            data-fade-top={edgeFades.fadeTop ? '1' : undefined}
            data-fade-bottom={edgeFades.fadeBottom ? '1' : undefined}
          >
            <div
              ref={listRef}
              id={`mpick-panel-${selectedCourse.slug}`}
              className="mpick-unit-list"
              role="list"
              aria-label={t('courses.sectionsListAria', { title: selectedCourseMeta.text.title })}
              onScroll={syncEdgeFades}
            >
              {selectedSummary.items.map((item) => {
                const ut = locUnitTitle(item.unit, selectedOverlay);
                const cleanTitle = stripStagePrefix(ut.text);
                const isFocusHighlight = item.isHere || (selectedCourse.slug !== currentCourseSlug && item.isFocus);
                const showHere = item.isHere;
                const showBar = showHere || (item.done > 0 && !item.completed);
                const barWidthPct = showHere && item.pct > 0 ? Math.max(8, item.pct) : item.pct;
                return (
                  <div
                    key={item.unit.id}
                    role="listitem"
                    className={`mpick-unit-item is-${item.status}${isFocusHighlight ? ' is-highlight' : ''}`}
                  >
                    <button
                      ref={isFocusHighlight ? activeRowRef : undefined}
                      type="button"
                      className={`mpick-unit-row is-${item.status}${isFocusHighlight ? ' is-highlight' : ''}`}
                      aria-current={item.isHere ? 'location' : undefined}
                      aria-label={t('courses.unitJumpAria', { n: item.unitIndex + 1, title: cleanTitle })}
                      data-unit-id={item.unit.id}
                      data-no-ui-sound="1"
                      onClick={() => triggerJump(selectedCourse.slug, item.unit.id)}
                    >
                      <span className="mpick-unit-idx tabnum" aria-hidden="true">
                        {item.completed ? <IconCheck size={14} /> : formatIndex(item.unitIndex + 1)}
                      </span>

                      <span className="mpick-unit-main">
                        <span
                          className="mpick-unit-name"
                          {...(lang !== 'ru' && !ut.translated ? { lang: 'ru' } : {})}
                        >
                          {cleanTitle}
                        </span>
                        {showHere && (
                          <span className="mpick-unit-here">{t('courses.unitStatus.here')}</span>
                        )}
                        {showBar && (
                          <span className="mpick-unit-bar" aria-hidden="true">
                            <i style={{ width: `${barWidthPct}%` }} />
                          </span>
                        )}
                      </span>
                    </button>

                    <a
                      className="mpick-unit-guide-btn"
                      href={href.guide(selectedCourse.slug, item.unit.id)}
                      aria-label={`${t('path.guidebook')}: ${cleanTitle}`}
                      title={t('path.guidebook')}
                      data-testid="mpick-guide-open"
                      data-guide-unit-id={item.unit.id}
                      onClick={(e) => {
                        if (isJumping) {
                          e.preventDefault();
                        }
                      }}
                    >
                      <IconNotes size={17} />
                    </a>
                  </div>
                );
              })}
            </div>
          </div>
          <a
            className={`mpick-review-row${dueCount > 0 ? ' has-due' : ''}`}
            href={href.review}
            data-testid="mpick-review-link"
            aria-label={dueCount > 0 ? t('review.openAriaDue', { n: dueCount }) : t('review.openAria')}
            onClick={() => {
              onClose();
            }}
          >
            <span className="mpick-review-label">{t('review.title')}</span>
            <span className="mpick-review-right">
              {dueCount > 0 && (
                <span className="mpick-review-badge tabnum" data-testid="mpick-review-count">
                  {tp('review.dueCount', dueCount)}
                </span>
              )}
              <span className="mpick-review-chev" aria-hidden="true">→</span>
            </span>
          </a>
        </div>
      </div>
    </div>
  );
});
