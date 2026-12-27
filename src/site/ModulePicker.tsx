import { useEffect, useMemo, useRef, useState } from 'react';
import type { CourseOverlay, LangManifest, SiteCourse } from '../content-model/siteData';
import { useT } from './i18n';
import { IconCheck } from './icons';
import { locCourseMeta, locUnitTitle, stripStagePrefix } from './localize';
import {
  computeCenteredListScrollTop,
  computeListEdgeFades,
  resolveFocusTrapIndex,
  shouldDismissOnBackdropClick,
  type ListEdgeFades,
} from './modulePickerLogic';
import { buildCourseSectionMap, type SectionMapStatus } from './sectionJump';
import { useProgress } from './state';

const STATUS_KEY: Record<
  SectionMapStatus,
  'courses.unitStatus.here' | 'courses.unitStatus.done' | 'courses.unitStatus.active' | 'courses.unitStatus.upcoming'
> = {
  here: 'courses.unitStatus.here',
  done: 'courses.unitStatus.done',
  active: 'courses.unitStatus.active',
  upcoming: 'courses.unitStatus.upcoming',
};

const FOCUSABLE_SELECTOR =
  'button:not([disabled]):not([tabindex="-1"]), [href]:not([tabindex="-1"]), [tabindex="0"]';

function formatIndex(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * Компактный контекстный навигатор «Курсы + карта разделов» поверх «Пути»:
 * закрепляется лёгким окошком под баннером, оставляя живую сцену видимой вокруг и ниже,
 * а на время прыжка (`isJumping`) включает непрозрачную подложку-занавеску до готовности окна сцены.
 */
export function ModulePicker({
  courses,
  currentCourseSlug,
  currentUnitId,
  overlays,
  langManifest,
  isJumping = false,
  onClose,
  onSelectUnit,
}: {
  courses: readonly SiteCourse[];
  currentCourseSlug: string;
  currentUnitId: string;
  overlays: Readonly<Record<string, CourseOverlay | null>>;
  langManifest: LangManifest | null;
  isJumping?: boolean;
  onClose: () => void;
  onSelectUnit: (courseSlug: string, unitId: string) => void;
}) {
  const { t, tp, lang } = useT();
  const progress = useProgress();
  const [selectedSlug, setSelectedSlug] = useState<string>(() =>
    courses.some((c) => c.slug === currentCourseSlug) ? currentCourseSlug : (courses[0]?.slug ?? ''),
  );
  const [edgeFades, setEdgeFades] = useState<ListEdgeFades>({ fadeTop: false, fadeBottom: false });
  const dialogRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const activeRowRef = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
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

  useEffect(() => {
    const prevFocused =
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : null;
    closeRef.current?.focus({ preventScroll: true });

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

  const syncEdgeFades = () => {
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
  };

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
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            syncEdgeFades();
          })
        : null;
    ro?.observe(listEl);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [selectedCourse?.slug]);

  // Согласовано с useSectionJump: удерживаем прокрутку фона при открытом окне и снимаем перед scrollTo.
  useEffect(() => {
    document.body.style.overflow = isJumping ? '' : 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isJumping]);

  if (!selectedCourse || !selectedSummary) return null;

  const selectedCourseMeta = locCourseMeta(selectedCourse, langManifest);
  const selectedOverlay = overlays[selectedCourse.slug] ?? null;
  const focusUnit = selectedSummary.focusUnit;
  const focusUnitLoc = focusUnit ? locUnitTitle(focusUnit, selectedOverlay) : null;

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (courses.length <= 1) return;
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % courses.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + courses.length) % courses.length;
    if (nextIdx >= 0) {
      e.preventDefault();
      const target = courses[nextIdx]!;
      setSelectedSlug(target.slug);
      tabRefs.current[nextIdx]?.focus({ preventScroll: true });
    }
  };

  const handleDialogKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab') return;
    const dialogEl = dialogRef.current;
    if (!dialogEl) return;
    const focusables = Array.from(dialogEl.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
    if (focusables.length === 0) return;
    const currentIdx = document.activeElement instanceof HTMLElement
      ? focusables.indexOf(document.activeElement)
      : -1;
    const nextIdx = resolveFocusTrapIndex(currentIdx, focusables.length, e.shiftKey);
    if (nextIdx >= 0) {
      e.preventDefault();
      focusables[nextIdx]?.focus({ preventScroll: true });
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
      onClick={handleBackdropClick}
    >
      <div
        ref={dialogRef}
        id="mpick-dialog"
        className={`mpick${isJumping ? ' is-jumping' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mpick-title"
        data-testid="courses-picker"
        onPointerDown={() => {
          pointerStartedInsideRef.current = true;
        }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleDialogKeyDown}
      >
        <div className="mpick-head">
          <h2 id="mpick-title">{t('modules.title')}</h2>
          <button
            ref={closeRef}
            type="button"
            className="mpick-close"
            onClick={onClose}
            aria-label={t('modules.close')}
            data-testid="courses-close"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        <div className="mpick-body">
          <div
            className="mpick-tabs"
            role="tablist"
            aria-label={t('courses.switcherAria')}
          >
            {courses.map((course, idx) => {
              const loc = locCourseMeta(course, langManifest);
              const sum = summaries[idx]!;
              const isSelected = course.slug === selectedCourse.slug;
              const isCurrentOnPath = course.slug === currentCourseSlug;
              return (
                <button
                  key={course.id}
                  ref={(el) => { tabRefs.current[idx] = el; }}
                  type="button"
                  role="tab"
                  id={`mpick-tab-${course.slug}`}
                  aria-selected={isSelected}
                  aria-controls={`mpick-panel-${course.slug}`}
                  tabIndex={isSelected ? 0 : -1}
                  className={`mpick-tab${isSelected ? ' on' : ''}${isCurrentOnPath ? ' current' : ''}`}
                  data-course-slug={course.slug}
                  onClick={() => setSelectedSlug(course.slug)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  <span className="mpick-tab-top">
                    <span className="mpick-tab-title" {...(lang !== 'ru' && !loc.translated ? { lang: 'ru' } : {})}>
                      {loc.text.title}
                    </span>
                  </span>
                  <span className="mpick-tab-meta tabnum">
                    {t('header.courseProg', { done: sum.done, total: sum.total })}
                  </span>
                  <span className="mpick-tab-bar" aria-hidden="true">
                    <i style={{ width: `${sum.pct}%` }} />
                  </span>
                </button>
              );
            })}
          </div>

          <section
            id={`mpick-panel-${selectedCourse.slug}`}
            role="tabpanel"
            aria-labelledby={`mpick-tab-${selectedCourse.slug}`}
            className="mpick-panel"
          >
            {focusUnit && focusUnitLoc && (
              <div className="mpick-summary" data-testid="courses-summary">
                <div className="mpick-summary-copy">
                  <span className="mpick-summary-kicker">
                    {selectedSummary.started ? t('courses.currentSectionLabel') : t('courses.nextSectionLabel')}
                  </span>
                  <span
                    className="mpick-summary-title"
                    title={`${t('path.section', { n: selectedSummary.focusUnitIndex + 1 })} · ${stripStagePrefix(focusUnitLoc.text)}`}
                    {...(lang !== 'ru' && !focusUnitLoc.translated ? { lang: 'ru' } : {})}
                  >
                    {t('path.section', { n: selectedSummary.focusUnitIndex + 1 })} · {stripStagePrefix(focusUnitLoc.text)}
                  </span>
                </div>
                <button
                  type="button"
                  className="mpick-summary-cta"
                  onClick={() => triggerJump(selectedCourse.slug, focusUnit.id)}
                  data-testid="courses-continue"
                >
                  {selectedSummary.started ? t('courses.continueSection') : t('courses.openCourse')}
                </button>
              </div>
            )}

            <div className="mpick-sec-head">
              <h3 className="mpick-sec-title">{t('courses.sectionsHeading')}</h3>
              <span className="mpick-sec-count tabnum">
                {t('courses.sectionsCount', {
                  n: selectedSummary.items.length,
                  unitsW: tp('unit', selectedSummary.items.length),
                })}
              </span>
            </div>

            <div
              className="mpick-unit-list-wrap"
              data-fade-top={edgeFades.fadeTop ? '1' : undefined}
              data-fade-bottom={edgeFades.fadeBottom ? '1' : undefined}
            >
              <div
                ref={listRef}
                className="mpick-unit-list"
                role="list"
                aria-label={t('courses.sectionsListAria', { title: selectedCourseMeta.text.title })}
                onScroll={syncEdgeFades}
              >
              {selectedSummary.items.map((item) => {
                const ut = locUnitTitle(item.unit, selectedOverlay);
                const cleanTitle = stripStagePrefix(ut.text);
                const isFocusHighlight = item.isHere || (selectedCourse.slug !== currentCourseSlug && item.isFocus);
                const statusText = t(STATUS_KEY[item.status]);
                return (
                  <button
                    key={item.unit.id}
                    ref={isFocusHighlight ? activeRowRef : undefined}
                    type="button"
                    role="listitem"
                    className={`mpick-unit-row is-${item.status}${isFocusHighlight ? ' is-highlight' : ''}`}
                    aria-current={item.isHere ? 'location' : undefined}
                    aria-label={t('courses.unitJumpAria', { n: item.unitIndex + 1, title: cleanTitle })}
                    data-unit-id={item.unit.id}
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
                      <span className="mpick-unit-meta tabnum">
                        <span>{t('courses.sectionLessons', { done: item.done, total: item.total })}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`mpick-unit-status is-${item.status}`}>{statusText}</span>
                      </span>
                      {item.done > 0 && !item.completed && (
                        <span className="mpick-unit-bar" aria-hidden="true">
                          <i style={{ width: `${item.pct}%` }} />
                        </span>
                      )}
                    </span>

                    <span className="mpick-unit-chev" aria-hidden="true">›</span>
                  </button>
                );
              })}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

