import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CourseOverlay } from '../content-model/siteData';
import { readActiveUnitIdFromDom } from './activeUnit';
import { loadCourseOverlays, loadManifestCourses, loadShown, useAsync } from './data';
import {
  buildSproutSchedule,
  computeNewlyUnlockedNodeIds,
  consumePendingUnlocks,
  sproutCascadeDurationMs,
  type NodeSproutPlan,
} from './nodeUnlock';
import { PathBanner } from './PathBanner';
import { unitColor } from './header';
import { ModulePicker } from './ModulePicker';
import { useT } from './i18n';
import { getCurrentLessonId, href, unlockedLessons } from './logic';
import { locCourseMeta, locUnitTitle } from './localize';
import { useProgress } from './state';
import { dueForReview, type Progress as P } from './store';
import { ErrorBox, Loading, Page } from './ui';
import { BiomeBlockView } from './BiomeBlockView';
import { BiomeTransitionBridge } from './BiomeTransitionBridge';
import { MotdModal } from './MotdModal';
import {
  SECTION_TRANSITION_BRIDGE_HEIGHT,
  SECTION_TRANSITION_DURATION_MS,
  SECTION_TRANSITION_EASING,
  SECTION_TRANSITION_FALLBACK_MS,
  computeCameraPanOffsets,
  prefersReducedMotion,
  resolveSectionTransitionDirection,
  shouldAnimateSectionTransition,
  type SectionTransitionDirection,
} from './sectionTransition';
import {
  buildBiomeBlockSpec,
  isPilotBlockUnitId,
  resolveActivePilotBlockId,
} from './biomeBlock';
import { buildUnifiedPath, computeFirstSectionSeason } from './unifiedPath';

const EMPTY_OVERLAYS: Readonly<Record<string, CourseOverlay | null>> = {};

/** Экран «Путь»: автономные блоки-главы всех опубликованных разделов, уровней и уроков. */
export function PathPage({ slug, unit }: { slug?: string; unit?: string }) {
  const { t: rawT, lang } = useT();
  const tRef = useRef(rawT);
  tRef.current = rawT;
  const t = useMemo<typeof rawT>(() => (key, params) => tRef.current(key, params), [lang]);
  const p = useProgress();
  const bundle = useAsync(loadManifestCourses, []);
  const shown = useAsync(loadShown, []);
  const langData = useAsync(() => loadCourseOverlays(lang), [lang]);
  const hasLoadedOnceRef = useRef(false);
  const dueCount = useMemo(
    () => (shown.state === 'ready' ? dueForReview(p).filter((id) => shown.value.has(id)).length : 0),
    [p, shown],
  );

  const [open, setOpen] = useState<string | null>(null);
  const [activeUnitId, setActiveUnitId] = useState<string>('');
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(
      () => document.getElementById(`pop-${open}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
      30,
    );
    return () => window.clearTimeout(timer);
  }, [open]);

  const [urlQuery, setUrlQuery] = useState(() =>
    typeof window === 'undefined' ? '' : `${window.location.search}${window.location.hash}`,
  );
  useEffect(() => {
    const sync = () => setUrlQuery(`${window.location.search}${window.location.hash}`);
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  const readyCourses = useMemo(
    () => (bundle.state === 'ready' ? bundle.value.courses : []),
    [bundle],
  );
  const model = useMemo(() => buildUnifiedPath(readyCourses, p), [readyCourses, p]);
  const firstSectionSeason = useMemo(
    () => computeFirstSectionSeason(model, urlQuery),
    [model, urlQuery],
  );
  const defaultHomeUnitId = useMemo(() => {
    for (const c of readyCourses) {
      const { next } = unlockedLessons(c, (id) => !!p.lessons[id]?.done);
      if (next) {
        const ui = c.units.findIndex((u) => u.lessons.some((l) => l.id === next));
        if (ui >= 0) return c.units[ui]!.id;
        break;
      }
    }
    return model.entries[0]?.unit.id ?? null;
  }, [readyCourses, p, model.entries]);
  const activeBlockId = useMemo(
    () =>
      resolveActivePilotBlockId({
        entries: model.entries,
        routeSlug: slug,
        routeUnit: unit,
        defaultUnitId: defaultHomeUnitId,
      }),
    [model.entries, slug, unit, defaultHomeUnitId],
  );
  const activeBlock = useMemo(() => {
    if (model.entries.length === 0) return null;
    const idx = activeBlockId ? model.entries.findIndex((e) => e.unit.id === activeBlockId) : 0;
    const resolvedIdx = idx >= 0 ? idx : 0;
    const entry = model.entries[resolvedIdx]!;
    const nextEntry = model.entries[resolvedIdx + 1] ?? null;
    return {
      entry,
      spec: buildBiomeBlockSpec(entry, nextEntry, entry.globalUnitIndex === 0 ? firstSectionSeason : undefined),
    };
  }, [activeBlockId, model.entries, firstSectionSeason]);

  const overlays = langData.state === 'ready' ? langData.value.overlays : EMPTY_OVERLAYS;
  const langManifest = langData.state === 'ready' ? langData.value.langManifest : null;

  const [sprouting, setSprouting] = useState<Map<string, NodeSproutPlan>>(() => new Map());
  const [sectionTransition, setSectionTransition] = useState<{
    fromId: string;
    toId: string;
    toCourseSlug: string;
    direction: SectionTransitionDirection;
    phase: 'prepare' | 'animating';
    startOffset: number;
    endOffset: number;
    viewportHeight: number;
    savedScrollY: number;
    viewportDocTop: number;
  } | null>(null);
  const pathRootRef = useRef<HTMLDivElement | null>(null);
  const transitionViewportRef = useRef<HTMLDivElement | null>(null);
  const transitionStackRef = useRef<HTMLDivElement | null>(null);
  const transitionTimerRef = useRef<number | null>(null);
  const transitionRafsRef = useRef<number[]>([]);
  const isTransitioningRef = useRef(false);
  isTransitioningRef.current = sectionTransition !== null;
  const sectionTransitionRef = useRef(sectionTransition);
  sectionTransitionRef.current = sectionTransition;
  const prevProgressRef = useRef<P | null>(null);
  const sproutTimerRef = useRef<number | null>(null);

  const clearTransitionTimers = useCallback(() => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    for (const id of transitionRafsRef.current) {
      window.cancelAnimationFrame(id);
    }
    transitionRafsRef.current = [];
  }, []);

  useEffect(() => () => clearTransitionTimers(), [clearTransitionTimers]);

  const finishSectionTransition = useCallback(() => {
    const tr = sectionTransitionRef.current;
    if (!tr) return;
    clearTransitionTimers();
    const stack = transitionStackRef.current;
    if (stack) {
      stack.style.transition = 'none';
      stack.style.transform = '';
      void stack.offsetHeight;
      stack.style.transition = '';
    }
    const nextHash = href.course(tr.toCourseSlug, tr.toId);
    const nextUrl = `${window.location.pathname}${window.location.search}${nextHash}`;
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextUrl);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
    setActiveUnitId(tr.toId);
    setSectionTransition(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [clearTransitionTimers]);

  // Измерение фактических высот двух смонтированных разделов и запуск GPU-сдвига translateY.
  useLayoutEffect(() => {
    if (!sectionTransition || sectionTransition.phase !== 'prepare') return;
    const stack = transitionStackRef.current;
    if (!stack) return;

    const fromEl = stack.querySelector<HTMLElement>(
      `[data-biome-block="${CSS.escape ? CSS.escape(sectionTransition.fromId) : sectionTransition.fromId}"]`,
    );
    const toEl = stack.querySelector<HTMLElement>(
      `[data-biome-block="${CSS.escape ? CSS.escape(sectionTransition.toId) : sectionTransition.toId}"]`,
    );
    const bridgeEl = stack.querySelector<HTMLElement>('[data-testid="biome-transition-bridge"]');
    const fromHeight = fromEl?.getBoundingClientRect().height || sectionTransition.viewportHeight;
    const toHeight = toEl?.getBoundingClientRect().height || sectionTransition.viewportHeight;
    const bridgeHeight = bridgeEl?.getBoundingClientRect().height || SECTION_TRANSITION_BRIDGE_HEIGHT;

    const { startOffset, endOffset } = computeCameraPanOffsets({
      direction: sectionTransition.direction,
      fromHeight,
      toHeight,
      bridgeHeight,
      scrollY: sectionTransition.savedScrollY,
      viewportDocTop: sectionTransition.viewportDocTop,
    });

    // Фиксируем стартовый кадр до сброса window.scrollY, чтобы визуально ничего не прыгнуло.
    stack.style.transition = 'none';
    stack.style.transform = `translate3d(0, ${-startOffset}px, 0)`;
    window.scrollTo({ top: 0, behavior: 'auto' });
    void stack.offsetHeight;

    let started = false;
    const beginAnimation = () => {
      if (started) return;
      started = true;
      setSectionTransition((prev) => {
        if (!prev || prev.phase !== 'prepare') return prev;
        return { ...prev, phase: 'animating', startOffset, endOffset };
      });
    };
    const raf1 = window.requestAnimationFrame(beginAnimation);
    transitionRafsRef.current.push(raf1);
    const fallbackId = window.setTimeout(beginAnimation, 64);
    transitionTimerRef.current = fallbackId;

    return () => {
      started = true;
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(fallbackId);
      if (transitionTimerRef.current === fallbackId) {
        transitionTimerRef.current = null;
      }
    };
  }, [sectionTransition?.phase, sectionTransition?.fromId, sectionTransition?.toId]);

  useEffect(() => {
    if (!sectionTransition || sectionTransition.phase !== 'animating') return;
    const stack = transitionStackRef.current;
    if (!stack) {
      finishSectionTransition();
      return;
    }

    stack.style.transition = `transform ${SECTION_TRANSITION_DURATION_MS}ms ${SECTION_TRANSITION_EASING}`;
    stack.style.transform = `translate3d(0, ${-sectionTransition.endOffset}px, 0)`;

    const onEnd = (e: TransitionEvent) => {
      if (e.target !== stack || e.propertyName !== 'transform') return;
      finishSectionTransition();
    };
    stack.addEventListener('transitionend', onEnd);
    transitionTimerRef.current = window.setTimeout(finishSectionTransition, SECTION_TRANSITION_FALLBACK_MS);

    return () => {
      stack.removeEventListener('transitionend', onEnd);
      clearTransitionTimers();
    };
  }, [sectionTransition?.phase, sectionTransition?.endOffset, finishSectionTransition, clearTransitionTimers]);

  // Страховка: в покое transform и transition на стеке всегда сброшены в 0.
  useLayoutEffect(() => {
    if (sectionTransition) return;
    const stack = transitionStackRef.current;
    if (stack && (stack.style.transform || stack.style.transition)) {
      stack.style.transition = '';
      stack.style.transform = '';
    }
  }, [sectionTransition]);

  const incomingBlock = useMemo(() => {
    if (!sectionTransition) return null;
    const idx = model.entries.findIndex((e) => e.unit.id === sectionTransition.toId);
    if (idx < 0) return null;
    const entry = model.entries[idx]!;
    const nextEntry = model.entries[idx + 1] ?? null;
    return {
      entry,
      spec: buildBiomeBlockSpec(entry, nextEntry, entry.globalUnitIndex === 0 ? firstSectionSeason : undefined),
    };
  }, [sectionTransition?.toId, model.entries, firstSectionSeason]);

  const handleOpenPicker = useCallback(() => {
    if (isTransitioningRef.current) return;
    const liveUnitId = readActiveUnitIdFromDom();
    if (liveUnitId) {
      setActiveUnitId((prev) => (prev === liveUnitId ? prev : liveUnitId));
    }
    setPicking(true);
  }, []);

  const handleDismissPicker = useCallback(() => {
    setPicking(false);
  }, []);

  const handleClearOpen = useCallback(() => {
    setOpen((prev) => (prev === null ? prev : null));
  }, []);

  const startSectionTransition = useCallback(
    (targetCourseSlug: string, targetUnitId: string): boolean => {
      if (isTransitioningRef.current) return true;
      const fromBlock = activeBlock;
      if (!fromBlock) return false;
      const targetCourse = readyCourses.find((c) => c.slug === targetCourseSlug);
      const resolvedUnitId = targetUnitId || targetCourse?.units[0]?.id || '';
      if (!resolvedUnitId) return false;
      if (resolvedUnitId === fromBlock.spec.id) {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        return true;
      }

      const fromIdx = model.entries.findIndex((e) => e.unit.id === fromBlock.spec.id);
      const toIdx = model.entries.findIndex((e) => e.unit.id === resolvedUnitId);
      if (fromIdx < 0 || toIdx < 0) return false;

      const toEntry = model.entries[toIdx]!;
      const direction = resolveSectionTransitionDirection(fromIdx, toIdx);
      if (!direction) return false;

      const toIsPilot = isPilotBlockUnitId(resolvedUnitId);
      if (
        !shouldAnimateSectionTransition({
          reducedMotion: prefersReducedMotion(),
          fromId: fromBlock.spec.id,
          toId: resolvedUnitId,
          fromIsPilot: true,
          toIsPilot,
          isTransitioning: isTransitioningRef.current,
        })
      ) {
        return false;
      }

      setOpen(null);
      setPicking(false);
      if (typeof document !== 'undefined' && document.body.style.overflow === 'hidden') {
        document.body.style.overflow = '';
      }

      const scrollY =
        window.scrollY || document.documentElement?.scrollTop || document.scrollingElement?.scrollTop || 0;
      const viewportHeight = Math.round(window.innerHeight || 844);
      const viewportDocTop =
        transitionViewportRef.current
          ? transitionViewportRef.current.getBoundingClientRect().top + scrollY
          : 0;
      const localScroll = Math.max(0, Math.round(scrollY - viewportDocTop));

      setActiveUnitId(toEntry.unit.id);
      setSectionTransition({
        fromId: fromBlock.spec.id,
        toId: toEntry.unit.id,
        toCourseSlug: toEntry.course.slug,
        direction,
        phase: 'prepare',
        startOffset: localScroll,
        endOffset: localScroll,
        viewportHeight,
        savedScrollY: scrollY,
        viewportDocTop,
      });
      return true;
    },
    [activeBlock, readyCourses, model.entries],
  );

  const handleBeforeBlockExit = useCallback((targetUnitId: string) => {
    setOpen(null);
    setPicking(false);
    setActiveUnitId(targetUnitId);
    if (typeof document !== 'undefined' && document.body.style.overflow === 'hidden') {
      document.body.style.overflow = '';
    }
  }, []);

  const handleSelectUnit = useCallback(
    (targetSlug: string, targetUnitId: string) => {
      if (isTransitioningRef.current) return;
      const targetCourse = readyCourses.find((c) => c.slug === targetSlug);
      const resolvedUnitId = targetUnitId || targetCourse?.units[0]?.id || '';

      if (activeBlock && resolvedUnitId === activeBlock.spec.id) {
        setPicking(false);
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        return;
      }

      if (startSectionTransition(targetSlug, resolvedUnitId)) {
        return;
      }

      setOpen(null);
      setPicking(false);
      if (typeof document !== 'undefined' && document.body.style.overflow === 'hidden') {
        document.body.style.overflow = '';
      }
      if (resolvedUnitId) {
        setActiveUnitId(resolvedUnitId);
        const nextHash = href.course(targetSlug, resolvedUnitId);
        if (window.location.hash !== nextHash) {
          window.location.hash = nextHash;
        }
      }
    },
    [readyCourses, activeBlock, startSectionTransition],
  );

  // Вход в блок-главу: до отрисовки сбрасываем скролл и закрываем открытые поповеры.
  useLayoutEffect(() => {
    if (!activeBlock) return;
    setOpen(null);
    setPicking(false);
    setActiveUnitId(activeBlock.spec.id);
    if (typeof document !== 'undefined' && document.body.style.overflow === 'hidden') {
      document.body.style.overflow = '';
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeBlock?.spec.id]);

  const activeEntry = useMemo(
    () =>
      incomingBlock
        ? incomingBlock.entry
        : activeBlock
          ? activeBlock.entry
          : (model.entries.find((e) => e.unit.id === activeUnitId) ?? model.entries[0]),
    [incomingBlock, activeBlock, model.entries, activeUnitId],
  );
  const activeColor = activeEntry ? (activeEntry.theme?.accent ?? unitColor(activeEntry.courseIndex, activeEntry.unitIndex)) : undefined;

  const currentLessonId = useMemo(() => getCurrentLessonId(model.nodes), [model.nodes]);

  useLayoutEffect(() => {
    if (readyCourses.length === 0) return;
    const prevSnap = prevProgressRef.current;
    prevProgressRef.current = p;

    const merged: string[] = [];
    for (const c of readyCourses) {
      for (const id of consumePendingUnlocks(c.slug)) {
        if (!merged.includes(id)) merged.push(id);
      }
      if (prevSnap && prevSnap !== p) {
        for (const id of computeNewlyUnlockedNodeIds(c, prevSnap, p)) {
          if (!merged.includes(id)) merged.push(id);
        }
      }
    }
    if (merged.length === 0) return;

    const reduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const schedule = buildSproutSchedule(merged, reduced);
    if (schedule.size === 0) return;

    setSprouting(schedule);
    if (sproutTimerRef.current !== null) window.clearTimeout(sproutTimerRef.current);
    sproutTimerRef.current = window.setTimeout(() => {
      setSprouting(new Map());
      sproutTimerRef.current = null;
    }, sproutCascadeDurationMs(schedule.size));
  }, [readyCourses, p]);

  useEffect(() => {
    return () => {
      if (sproutTimerRef.current !== null) {
        window.clearTimeout(sproutTimerRef.current);
        sproutTimerRef.current = null;
      }
    };
  }, []);

  const pathInitialReady = bundle.state === 'ready' && (lang === 'ru' || langData.state === 'ready');
  if (pathInitialReady) hasLoadedOnceRef.current = true;
  if (bundle.state === 'loading' || (lang !== 'ru' && langData.state === 'loading' && !hasLoadedOnceRef.current)) {
    return <Page><Loading /></Page>;
  }
  if (bundle.state === 'error') return <Page><ErrorBox message={bundle.message} offline={bundle.offline} onRetry={bundle.retry} /></Page>;
  if (!activeEntry || !activeBlock) return <Page><div className="state">{t('path.end')}</div></Page>;

  const activeOv = overlays[activeEntry.course.slug] ?? null;
  const activeUt = locUnitTitle(activeEntry.unit, activeOv);
  const activeCourseMeta = locCourseMeta(activeEntry.course, langManifest);
  const activeTitle = activeCourseMeta.text.title;

  return (
    <div ref={pathRootRef} onClick={handleClearOpen}>
      <h1 className="sr-only">{activeTitle}</h1>
      <PathBanner
        activeColor={activeColor}
        activeTitle={activeTitle}
        courseTranslated={activeCourseMeta.translated}
        unitIndex={activeEntry.unitIndex}
        unitTitle={activeUt.text}
        unitTranslated={activeUt.translated}
        courseSlug={activeEntry.course.slug}
        unitId={activeEntry.unit.id}
        biome={activeEntry.biome}
        onOpenPicker={handleOpenPicker}
        pickerOpen={picking}
        dueCount={dueCount}
      />
      {picking && (
        <ModulePicker
          courses={readyCourses}
          currentCourseSlug={activeEntry.course.slug}
          currentUnitId={activeEntry.unit.id}
          overlays={overlays}
          langManifest={langManifest}
          isJumping={false}
          dueCount={dueCount}
          onClose={handleDismissPicker}
          onSelectUnit={handleSelectUnit}
        />
      )}
      {sectionTransition && incomingBlock && (() => {
        const imgBase = `${(import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/')}img/`;
        const flanksUrl =
          incomingBlock.spec.biome.kind === 'savanna'
            ? `${imgBase}savanna/savanna_world_flanks_day_1798115415299.jpg`
            : `${imgBase}jungle/jungle_world_flanks_day_1798450883435.webp`;
        return (
          <div
            className="biome-transition-world-bg"
            data-world-biome={incomingBlock.spec.biome.kind}
            style={{ ['--world-flanks-url' as string]: `url("${flanksUrl}")` }}
            aria-hidden="true"
          />
        );
      })()}
      <div
        ref={transitionViewportRef}
        className="biome-transition-viewport"
        data-transitioning={sectionTransition ? '1' : undefined}
        data-transition-direction={sectionTransition?.direction}
        style={sectionTransition ? { height: sectionTransition.viewportHeight } : undefined}
      >
        <div ref={transitionStackRef} className="biome-transition-stack">
          {sectionTransition && incomingBlock && sectionTransition.direction === 'backward' && (
            <Fragment key={`pre-${incomingBlock.spec.id}`}>
              <div
                key={incomingBlock.spec.id}
                className="biome-transition-slot"
                data-role="incoming"
                data-slot-biome={incomingBlock.spec.biome.kind}
              >
                <BiomeBlockView
                  key={incomingBlock.spec.id}
                  spec={incomingBlock.spec}
                  entry={incomingBlock.entry}
                  p={p}
                  lang={lang}
                  t={t}
                  overlays={overlays}
                  open={null}
                  setOpen={setOpen}
                  currentLessonId={currentLessonId}
                  sprouting={sprouting}
                  onBeforeExitToUnit={handleBeforeBlockExit}
                  onNavigateToUnit={handleSelectUnit}
                  transitionRole="incoming"
                  isTransitioning
                />
              </div>
              <BiomeTransitionBridge
                key="biome-bridge-back"
                fromBiome={incomingBlock.spec.biome.kind}
                toBiome={activeBlock.spec.biome.kind}
              />
            </Fragment>
          )}
          <div
            key={activeBlock.spec.id}
            className="biome-transition-slot"
            data-role={sectionTransition ? 'outgoing' : undefined}
            data-slot-biome={activeBlock.spec.biome.kind}
          >
            <BiomeBlockView
              key={activeBlock.spec.id}
              spec={activeBlock.spec}
              entry={activeBlock.entry}
              p={p}
              lang={lang}
              t={t}
              overlays={overlays}
              open={sectionTransition ? null : open}
              setOpen={setOpen}
              currentLessonId={currentLessonId}
              sprouting={sprouting}
              onBeforeExitToUnit={handleBeforeBlockExit}
              onNavigateToUnit={handleSelectUnit}
              transitionRole={sectionTransition ? 'outgoing' : undefined}
              isTransitioning={Boolean(sectionTransition)}
            />
          </div>
          {sectionTransition && incomingBlock && sectionTransition.direction === 'forward' && (
            <Fragment key={`post-${incomingBlock.spec.id}`}>
              <BiomeTransitionBridge
                key="biome-bridge-fwd"
                fromBiome={activeBlock.spec.biome.kind}
                toBiome={incomingBlock.spec.biome.kind}
              />
              <div
                key={incomingBlock.spec.id}
                className="biome-transition-slot"
                data-role="incoming"
                data-slot-biome={incomingBlock.spec.biome.kind}
              >
                <BiomeBlockView
                  key={incomingBlock.spec.id}
                  spec={incomingBlock.spec}
                  entry={incomingBlock.entry}
                  p={p}
                  lang={lang}
                  t={t}
                  overlays={overlays}
                  open={null}
                  setOpen={setOpen}
                  currentLessonId={currentLessonId}
                  sprouting={sprouting}
                  onBeforeExitToUnit={handleBeforeBlockExit}
                  onNavigateToUnit={handleSelectUnit}
                  transitionRole="incoming"
                  isTransitioning
                />
              </div>
            </Fragment>
          )}
        </div>
      </div>
      <MotdModal />
    </div>
  );
}
