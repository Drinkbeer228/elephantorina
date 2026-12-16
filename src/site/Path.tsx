import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ManifestCourse, SiteCourse, SiteLesson } from '../content-model/siteData';
import { shownStatus } from '../content-model/status';
import type { Term } from '../content-model/types';
import { Bolus } from './Bolus';
import {
  BOLUS_START_ID,
  buildJumpKeyframes,
  getBolusPlacement,
  getCurrentLessonId,
  loadBolusAnchors,
  resolveBolusTransition,
  saveBolusAnchors,
} from './bolusLogic';
import { loadChangelog, loadCourse, loadLangCourse, loadLangManifest, loadManifest, useAsync, type ChangelogEntry, type ChangelogType } from './data';
import { IconArrowLeft, IconBook, IconCheck, IconChevronDown, IconGuidebook, IconStar, IconTrophy, Mascot, Stars5 } from './icons';
import {
  biomeForCourse,
  resolveBiomePlan,
  BIOME_TRANSITION_HEIGHT,
  module1TagOnRight,
  module1WaveOffset,
  savannaWaveOffset,
  type JungleNodeSpot,
  type JungleSepSpot,
  type JungleUnitBand,
} from './jungleLayout';
import { JungleScene } from './JungleScene';
import {
  buildSproutSchedule,
  computeNewlyUnlockedNodeIds,
  consumePendingUnlocks,
  SPROUT_DUST_PARTICLES,
  sproutCascadeDurationMs,
  type NodeSproutPlan,
} from './nodeUnlock';
import { PathCharacter } from './PathCharacters';
import { planPathCast, tagOnRightForNode } from './pathCast';
import { clearedSeen, PATH_OBSTACLES, type ObstacleKind } from './pathObstacles';
import { unitColor } from './header';
import { ModulePicker } from './ModulePicker';
import { useT } from './i18n';
import { href, unlockedLessons } from './logic';
import { displayLessonTitle, locCourseMeta, locLesson, locTerm, locUnitTitle, stripStagePrefix } from './localize';
import { Markup } from './md';
import { setSoundEnabled, useSoundEnabled } from './sound';
import { getProgress, updateProgress, useProgress } from './state';
import { clearLegacyTrainerProgress, type Progress as P } from './store';
import { THEMES, setTheme, useTheme, type Theme } from './theme';
import { ErrorBox, LangSwitch, Loading, Page, StatusBadge, TransBadge } from './ui';

/** Сквозная волна по всему курсу: влево — вправо — влево, без сброса в начале раздела. */
const waveOffset = (n: number) => Math.round(Math.sin((n * Math.PI) / 3) * 72);
export const REVIEW_PREFIX = 'review:';
const DEFAULT_COURSE = 'slonovedenie';
const REVIEW_MIN = 3;

const CHANGELOG_TYPE_KEYS: Record<ChangelogType, 'changelog.type.content' | 'changelog.type.feat' | 'changelog.type.fix' | 'changelog.type.design'> = {
  content: 'changelog.type.content',
  feat: 'changelog.type.feat',
  fix: 'changelog.type.fix',
  design: 'changelog.type.design',
};

const sortChangelogItems = (items: ChangelogEntry[]) =>
  [...items].sort((a, b) => b.date.localeCompare(a.date));

export interface NodeInfo { id: string; unitIndex: number; indexInUnit: number; unitTotal: number; kind: 'lesson' | 'review'; lesson?: SiteLesson; done: boolean; locked: boolean }

/** Повторение раздела появляется, когда в пройденных уроках раздела набралось достаточно заданий. */
const doneExercises = (u: SiteCourse['units'][number], p: P) => u.lessons.reduce((a, l) => a + (p.lessons[l.id]?.done ? l.exercises.length : 0), 0);
const lessonIcon = (l: SiteLesson) => (l.exercises.length ? <IconStar /> : <IconBook />);

export function buildPathNodes(course: SiteCourse, p: P): NodeInfo[] {
  const out: NodeInfo[] = [];
  course.units.forEach((u, ui) => {
    const hasReview = u.lessons.reduce((a, l) => a + l.exercises.length, 0) >= REVIEW_MIN;
    const total = u.lessons.length + (hasReview ? 1 : 0);
    u.lessons.forEach((l, i) => {
      out.push({
        id: l.id,
        unitIndex: ui,
        indexInUnit: i,
        unitTotal: total,
        kind: 'lesson',
        lesson: l,
        done: !!p.lessons[l.id]?.done,
        locked: false,
      });
    });
    if (hasReview) {
      const done = !!p.lessons[`${REVIEW_PREFIX}${u.id}`]?.done;
      out.push({
        id: `${REVIEW_PREFIX}${u.id}`,
        unitIndex: ui,
        indexInUnit: u.lessons.length,
        unitTotal: total,
        kind: 'review',
        done,
        locked: false,
      });
    }
  });
  return out;
}

/** Прогресс пройденного урока: 0–5 звёзд вместо сухого процента (процент остаётся в подсказке). */
const Stars = ({ best }: { best: number }) => {
  const n = Math.min(5, Math.max(0, Math.round(best / 20)));
  return (
    <span className="node-stars" title={`${best}%`} aria-label={`${best}%`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= n ? 'on' : ''}><IconStar size={12} /></span>
      ))}
    </span>
  );
};

/** Препятствие на тропе, расчищающееся при завершении предшествующего урока (один раз за сессию). */
function PathObstacle({ id, kind, cleared, animateOnce, offset }: { id: string; kind: ObstacleKind; cleared: boolean; animateOnce: boolean; offset: number }) {
  const animate = cleared && animateOnce;
  useEffect(() => {
    if (animate) clearedSeen.add(id);
    else if (!cleared) clearedSeen.delete(id);
  }, [animate, cleared, id]);
  if (cleared && !animate) return null;
  return (
    <div className={`path-obstacle${animate ? ' cleared' : ''}`} data-kind={kind} aria-hidden="true" style={{ left: offset }}>
      {kind === 'log' ? (
        <svg viewBox="0 0 110 46" width="110" height="46">
          <ellipse cx="55" cy="39" rx="46" ry="5.5" fill="rgba(16,46,24,.26)" />
          <path d="M19 25 Q11 21 6 27 Q12 29 14 35 Q19 31 24 34 Z" fill="#6f4324" stroke="#24363d" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M16 20 C35 16, 72 18, 92 22 L90 34 C70 31, 35 30, 17 33 Z" fill="#91623d" stroke="#24363d" strokeWidth="1.7" strokeLinejoin="round" />
          <ellipse cx="91" cy="28" rx="4" ry="6" fill="#cfa06e" stroke="#24363d" strokeWidth="1.5" />
          <path d="M28 24 Q46 22 62 25 M42 29 Q60 28 78 30" fill="none" stroke="#634025" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M40 19 L34 11 L40 10 L46 18 Z" fill="#825634" stroke="#24363d" strokeWidth="1.4" strokeLinejoin="round" />
          <ellipse cx="52" cy="18" rx="11" ry="3.2" fill="#5aa864" stroke="#24363d" strokeWidth="1.2" />
          <ellipse cx="32" cy="9" rx="5.5" ry="3.5" transform="rotate(-24 32 9)" fill="#48a356" stroke="#24363d" strokeWidth="1.2" />
          <ellipse cx="42" cy="8" rx="5" ry="3" transform="rotate(20 42 8)" fill="#6ec565" stroke="#24363d" strokeWidth="1.2" />
        </svg>
      ) : (
        <svg viewBox="0 0 110 46" width="110" height="46">
          <ellipse cx="55" cy="39" rx="42" ry="5.5" fill="rgba(16,46,24,.26)" />
          <path d="M18 36 C16 23, 27 16, 39 18 C48 20, 50 28, 48 36 Z" fill="#8998a6" stroke="#24363d" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M25 22 C30 19, 36 19, 40 22" fill="none" stroke="#cfd8e0" strokeWidth="2" strokeLinecap="round" />
          <path d="M62 36 C60 24, 70 18, 81 19 C91 21, 93 29, 90 36 Z" fill="#7c8b99" stroke="#24363d" strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M69 23 C74 20, 80 21, 84 24" fill="none" stroke="#cfd8e0" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M36 37 C34 20, 46 11, 58 12 C70 13, 76 23, 73 37 Z" fill="#9aa8b4" stroke="#24363d" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M45 17 C51 14, 59 14, 64 18" fill="none" stroke="#dce4eb" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M46 15 C52 12, 60 13, 65 17" fill="none" stroke="#5aa864" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M24 37 Q21 31 18 29 M26 37 Q27 31 29 29 M82 37 Q84 31 87 29" fill="none" stroke="#48a356" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}

/** Экран «Путь»: раздел курса за разделом, круглые узлы уроков, слонёнок, нажатие открывает карточку урока. */
export function PathPage({ slug, unit }: { slug?: string; unit?: string }) {
  const { t, lang } = useT();
  const p = useProgress();
  const man = useAsync(loadManifest, []);
  const wanted = slug ?? p.course ?? p.last?.course ?? DEFAULT_COURSE;
  // Скрытый курс (без доступных уроков) открывать нечем: вместо ошибки показываем курс по умолчанию.
  const chosen = man.state === 'ready' && !man.value.courses.some((x) => x.slug === wanted) ? DEFAULT_COURSE : wanted;
  const c = useAsync(() => loadCourse(chosen), [chosen]);
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const ovr = useAsync(() => loadLangCourse(lang, chosen), [lang, chosen]);
  const [open, setOpen] = useState<string | null>(null);
  const [activeUnitId, setActiveUnitId] = useState<string>('');
  const [picking, setPicking] = useState(false);
  const [seenOnEnter] = useState(() => new Set(clearedSeen));

  useEffect(() => { setActiveUnitId(''); setOpen(null); }, [chosen]);
  useEffect(() => { if (open) window.setTimeout(() => document.getElementById(`pop-${open}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30); }, [open]);
  useEffect(() => { if (man.state === 'ready' && getProgress().course !== chosen) updateProgress((x) => ({ ...x, course: chosen })); }, [chosen, man.state]);
  useEffect(() => {
    if (c.state !== 'ready' || man.state !== 'ready') return;
    if (unit) {
      document.getElementById(unit)?.scrollIntoView({ block: 'start' });
      return;
    }
    const { next } = unlockedLessons(c.value, (id) => !!getProgress().lessons[id]?.done);
    if (!next) return;
    const activeUi = c.value.units.findIndex((u) => u.lessons.some((l) => l.id === next));
    if (activeUi > 0) document.getElementById(c.value.units[activeUi]!.id)?.scrollIntoView({ block: 'start' });
  }, [c.state, man.state, chosen, unit]);

  const [jumpState, setJumpState] = useState<{ fromId: string; toId: string; key: string } | null>(null);
  const [sprouting, setSprouting] = useState<Map<string, NodeSproutPlan>>(() => new Map());
  const pathRootRef = useRef<HTMLDivElement | null>(null);
  const jungleWrapRef = useRef<HTMLDivElement | null>(null);
  const bolusMoverRef = useRef<HTMLSpanElement | null>(null);
  const resolvedBolusKeyRef = useRef<string>('');
  const prevProgressRef = useRef<{ slug: string; progress: P } | null>(null);
  const sproutTimerRef = useRef<number | null>(null);

  // Активный раздел — последний, чьё начало (разделитель) уже ушло под плашку; работает в обе стороны прокрутки.
  useEffect(() => {
    if (c.state !== 'ready' || man.state !== 'ready') return;
    const onScroll = () => {
      const line = (document.querySelector('.banner')?.getBoundingClientRect().bottom ?? 0) + 24;
      let id = '';
      document.querySelectorAll('.unit').forEach((el) => { if (!id || el.getBoundingClientRect().top <= line) id = el.id; });
      setActiveUnitId(id);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [c.state, man.state, chosen]);

  const readyCourse = c.state === 'ready' && man.state === 'ready' ? c.value : null;
  const moduleN = readyCourse && man.state === 'ready'
    ? man.value.courses.findIndex((x) => x.slug === readyCourse.slug) + 1
    : 0;
  const activeUi = readyCourse ? readyCourse.units.findIndex((u) => u.id === activeUnitId) : -1;
  const activeColor = readyCourse ? unitColor(moduleN - 1, Math.max(0, activeUi)) : undefined;

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (activeColor) {
      root.style.setProperty('--section-accent', activeColor);
      root.dataset.sectionAccent = '1';
    } else {
      root.style.removeProperty('--section-accent');
      delete root.dataset.sectionAccent;
    }
    return () => {
      root.style.removeProperty('--section-accent');
      delete root.dataset.sectionAccent;
    };
  }, [activeColor]);

  const biome = readyCourse ? (readyCourse.biome ?? biomeForCourse(readyCourse.slug) ?? 'savanna') : null;
  const hasBiomeScene = biome !== null;
  const nodes = useMemo(() => (readyCourse ? buildPathNodes(readyCourse, p) : []), [readyCourse, p]);
  const bolusPlacement = useMemo(() => getBolusPlacement(nodes), [nodes]);
  const currentLessonId = useMemo(() => getCurrentLessonId(nodes), [nodes]);
  const courseSlug = readyCourse?.slug ?? chosen;
  const unitCount = readyCourse?.units.length ?? 0;
  const biomeSegments = useMemo(
    () => resolveBiomePlan(courseSlug, unitCount, biome ?? undefined),
    [courseSlug, unitCount, biome],
  );
  const castPlans = useMemo(() => {
    if (!readyCourse) return [];
    let castCursor = 0;
    return planPathCast(
      readyCourse.units.map((u, ui) => {
        const mine = nodes.filter((n) => n.unitIndex === ui);
        const currentNodeIndex = mine.findIndex((n) => n.id === currentLessonId);
        const waveOffsets = mine.map((_, i) =>
          biome === 'savanna'
            ? savannaWaveOffset(castCursor + i)
            : biome === 'jungle'
              ? module1WaveOffset(castCursor + i)
              : waveOffset(castCursor + i),
        );
        castCursor += mine.length;
        return { id: u.id, nodeCount: mine.length, currentNodeIndex, waveOffsets };
      }),
    );
  }, [readyCourse, nodes, currentLessonId, biome]);

  const [jungleMetrics, setJungleMetrics] = useState<{
    width: number;
    height: number;
    nodes: JungleNodeSpot[];
    seps: JungleSepSpot[];
    units: JungleUnitBand[];
  }>({ width: 0, height: 0, nodes: [], seps: [], units: [] });

  useLayoutEffect(() => {
    if (!hasBiomeScene || !readyCourse) {
      setJungleMetrics((prev) => (prev.width === 0 && prev.height === 0 && prev.nodes.length === 0 ? prev : { width: 0, height: 0, nodes: [], seps: [], units: [] }));
      return;
    }
    const wrap = jungleWrapRef.current;
    if (!wrap) return;

    const courseIdx = Math.max(0, man.state === 'ready' ? man.value.courses.findIndex((x) => x.slug === readyCourse.slug) : 0);

    const nodeMeta = new Map<string, Omit<JungleNodeSpot, 'x' | 'y'>>();
    readyCourse.units.forEach((_, ui) => {
      const mine = nodes.filter((n) => n.unitIndex === ui);
      const before = nodes.filter((n) => n.unitIndex < ui).length;
      const plan = castPlans[ui];
      mine.forEach((n, i) => {
        const off = segmentBiomeAt(ui) === 'savanna' ? savannaWaveOffset(before + i) : module1WaveOffset(before + i);
        const slot = plan?.nodes[i];
        nodeMeta.set(n.id, {
          id: n.id,
          unitIndex: ui,
          bank: off >= 0 ? 'right' : 'left',
          kind: n.kind,
          done: n.done,
          hasCast: Boolean(slot),
          castSide: slot?.side,
        });
      });
    });

    const sepMeta = new Map<string, Omit<JungleSepSpot, 'y'>>();
    const unitColorMap = new Map<string, string>();
    const ov = ovr.state === 'ready' ? ovr.value : null;
    readyCourse.units.forEach((u, ui) => {
      const prevMine = ui > 0 ? nodes.filter((n) => n.unitIndex === ui - 1) : [];
      const nextMine = nodes.filter((n) => n.unitIndex === ui);
      sepMeta.set(u.id, {
        id: u.id,
        hasCast: false,
        kicker: `${t('path.section', { n: ui + 1 })}:`,
        title: locUnitTitle(u, ov).text,
        prevDone: prevMine[prevMine.length - 1]?.done,
        nextDone: nextMine[0]?.done,
      });
      unitColorMap.set(u.id, unitColor(courseIdx, ui));
    });

    const measure = () => {
      const wrapRect = wrap.getBoundingClientRect();
      const width = Math.round(wrapRect.width);
      const height = Math.round(wrapRect.height);
      if (width <= 0 || height <= 0) return;

      const measuredNodes: JungleNodeSpot[] = [];
      wrap.querySelectorAll<HTMLElement>('[data-jungle-node]').forEach((el) => {
        const id = el.dataset.jungleNode;
        if (!id) return;
        const meta = nodeMeta.get(id);
        if (!meta) return;
        const r = el.getBoundingClientRect();
        measuredNodes.push({
          ...meta,
          x: Math.round((r.left - wrapRect.left + r.width / 2) * 10) / 10,
          y: Math.round((r.top - wrapRect.top + r.height / 2) * 10) / 10,
        });
      });

      const nodeById = new Map(measuredNodes.map((mn) => [mn.id, mn]));
      const measuredSeps: JungleSepSpot[] = [];
      wrap.querySelectorAll<HTMLElement>('[data-jungle-sep]').forEach((el) => {
        const id = el.dataset.jungleSep;
        if (!id) return;
        const meta = sepMeta.get(id);
        if (!meta) return;
        const ui = readyCourse.units.findIndex((u) => u.id === id);
        const prevMine = ui > 0 ? nodes.filter((n) => n.unitIndex === ui - 1) : [];
        const nextMine = ui >= 0 ? nodes.filter((n) => n.unitIndex === ui) : [];
        const prevSpot = prevMine.length ? nodeById.get(prevMine[prevMine.length - 1]!.id) : undefined;
        const nextSpot = nextMine.length ? nodeById.get(nextMine[0]!.id) : undefined;
        const r = el.getBoundingClientRect();
        const sepRect = {
          yTop: Math.round((r.top - wrapRect.top) * 10) / 10,
          yBot: Math.round((r.bottom - wrapRect.top) * 10) / 10,
        };
        const y = Math.round(((sepRect.yTop + sepRect.yBot) / 2) * 10) / 10;
        const x =
          prevSpot && nextSpot
            ? Math.round(((prevSpot.x + nextSpot.x) / 2) * 10) / 10
            : Math.round((width / 2) * 10) / 10;
        measuredSeps.push({
          ...meta,
          x,
          y,
        });
      });

      const measuredUnits: JungleUnitBand[] = [];
      wrap.querySelectorAll<HTMLElement>('section.unit[id]').forEach((el) => {
        const id = el.id;
        const color = unitColorMap.get(id);
        if (!color) return;
        const r = el.getBoundingClientRect();
        const yStart = Math.round((r.top - wrapRect.top) * 10) / 10;
        const yEnd = Math.round((r.bottom - wrapRect.top) * 10) / 10;
        if (yEnd > yStart) {
          measuredUnits.push({ id, yStart, yEnd, color });
        }
      });

      setJungleMetrics((prev) => {
        if (
          prev.width === width &&
          prev.height === height &&
          prev.nodes.length === measuredNodes.length &&
          prev.seps.length === measuredSeps.length &&
          prev.units.length === measuredUnits.length &&
          prev.nodes.every(
            (pn, idx) =>
              pn.id === measuredNodes[idx]?.id &&
              pn.x === measuredNodes[idx]?.x &&
              pn.y === measuredNodes[idx]?.y &&
              pn.done === measuredNodes[idx]?.done &&
              pn.hasCast === measuredNodes[idx]?.hasCast,
          ) &&
          prev.seps.every(
            (ps, idx) =>
              ps.id === measuredSeps[idx]?.id &&
              ps.x === measuredSeps[idx]?.x &&
              ps.y === measuredSeps[idx]?.y &&
              ps.crossingY === measuredSeps[idx]?.crossingY &&
              ps.title === measuredSeps[idx]?.title &&
              ps.kicker === measuredSeps[idx]?.kicker,
          ) &&
          prev.units.every(
            (pu, idx) =>
              pu.id === measuredUnits[idx]?.id &&
              pu.yStart === measuredUnits[idx]?.yStart &&
              pu.yEnd === measuredUnits[idx]?.yEnd &&
              pu.color === measuredUnits[idx]?.color,
          )
        ) {
          return prev;
        }
        return { width, height, nodes: measuredNodes, seps: measuredSeps, units: measuredUnits };
      });
    };

    measure();
    let alive = true;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (alive) measure();
      });
    }
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      alive = false;
      window.removeEventListener('resize', measure);
    };
  }, [hasBiomeScene, biome, readyCourse, man.state, man.state === 'ready' ? man.value.courses : null, nodes, castPlans, lang, ovr.state, ovr.state === 'ready' ? ovr.value : null]);

  useEffect(() => {
    if (!readyCourse) return;
    const key = `${readyCourse.slug}:${bolusPlacement.anchorId}`;
    if (resolvedBolusKeyRef.current === key) return;
    resolvedBolusKeyRef.current = key;

    const storage = typeof window !== 'undefined' ? window.localStorage : null;
    const map = loadBolusAnchors(storage);
    const decision = resolveBolusTransition(nodes, map[readyCourse.slug], bolusPlacement);

    if (map[readyCourse.slug] !== decision.nextStoredAnchor) {
      saveBolusAnchors({ ...map, [readyCourse.slug]: decision.nextStoredAnchor }, storage);
    }

    if (decision.jump) setJumpState({ ...decision.jump, key });
  }, [readyCourse, nodes, bolusPlacement]);

  // Анимация появления узлов: запускается только по событию открытия нового узла
  // (после завершения урока или живого изменения прогресса), никогда при загрузке страницы.
  useLayoutEffect(() => {
    if (!readyCourse) return;
    const slugKey = readyCourse.slug;
    const prevSnap = prevProgressRef.current;
    prevProgressRef.current = { slug: slugKey, progress: p };

    if (prevSnap && prevSnap.slug !== slugKey) {
      if (sproutTimerRef.current !== null) {
        window.clearTimeout(sproutTimerRef.current);
        sproutTimerRef.current = null;
      }
      setSprouting((cur) => (cur.size > 0 ? new Map() : cur));
    }

    const fromQueue = consumePendingUnlocks(slugKey);
    const fromDiff =
      prevSnap && prevSnap.slug === slugKey && prevSnap.progress !== p
        ? computeNewlyUnlockedNodeIds(readyCourse, prevSnap.progress, p)
        : [];
    const merged: string[] = [];
    for (const id of [...fromQueue, ...fromDiff]) {
      if (!merged.includes(id)) merged.push(id);
    }
    if (merged.length === 0) return;

    const reduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const schedule = buildSproutSchedule(merged, reduced);
    if (schedule.size === 0) return;

    setSprouting(schedule);
    if (sproutTimerRef.current !== null) {
      window.clearTimeout(sproutTimerRef.current);
    }
    sproutTimerRef.current = window.setTimeout(() => {
      setSprouting(new Map());
      sproutTimerRef.current = null;
    }, sproutCascadeDurationMs(schedule.size));
  }, [readyCourse, p]);

  useEffect(() => {
    return () => {
      if (sproutTimerRef.current !== null) {
        window.clearTimeout(sproutTimerRef.current);
        sproutTimerRef.current = null;
      }
    };
  }, []);

  useLayoutEffect(() => {
    if (!jumpState) return;
    const root = pathRootRef.current;
    const mover = bolusMoverRef.current;
    if (!root || !mover) return;

    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const fromEl =
      jumpState.fromId === BOLUS_START_ID
        ? root.querySelector<HTMLElement>('[data-bolus-start="1"]')
        : root.querySelector<HTMLElement>(`[data-bolus-node="${CSS.escape(jumpState.fromId)}"]`);
    const toEl = root.querySelector<HTMLElement>(`[data-bolus-node="${CSS.escape(jumpState.toId)}"]`);

    if (!fromEl || !toEl || typeof mover.animate !== 'function') {
      return;
    }

    const fromRect = fromEl.getBoundingClientRect();
    const toRect = toEl.getBoundingClientRect();
    const dx = fromRect.left - toRect.left;
    const dy = fromRect.top - toRect.top;

    if (Math.hypot(dx, dy) < 4) {
      return;
    }

    const steps = buildJumpKeyframes(dx, dy).map((k) => ({
      offset: k.offset,
      transform: `translate(${k.x}px, ${k.y}px) scale(${k.scaleX}, ${k.scaleY}) rotate(${k.rotateDeg}deg)`,
    }));

    const anim = mover.animate(steps, {
      duration: 860,
      easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
      fill: 'none',
    });

    let alive = true;
    const finish = () => {
      // Гарантируем отсутствие «хвоста» трансформа: иначе возможны микродёргания на месте.
      mover.style.transform = '';
    };
    anim.onfinish = finish;
    anim.oncancel = finish;

    return () => {
      alive = false;
      anim.cancel();
    };
  }, [jumpState]);

  const crossTrailSegments = useMemo(() => {
    if (!hasBiomeScene || jungleMetrics.width <= 0 || jungleMetrics.height <= 0 || jungleMetrics.nodes.length < 2) {
      return [];
    }
    const { nodes: mNodes } = jungleMetrics;
    const segs: Array<{ key: string; d: string; done: boolean; toId: string; yMin: number; yMax: number }> = [];
    for (let i = 0; i < mNodes.length - 1; i++) {
      const a = mNodes[i]!;
      const b = mNodes[i + 1]!;
      const pairDone = a.done && b.done;
      const midY = (a.y + b.y) / 2;
      segs.push({
        key: `${a.id}->${b.id}`,
        d: `M ${a.x} ${a.y} C ${a.x} ${midY}, ${b.x} ${midY}, ${b.x} ${b.y}`,
        done: pairDone,
        toId: b.id,
        yMin: Math.min(a.y, b.y) - 10,
        yMax: Math.max(a.y, b.y) + 10,
      });
    }
    return segs;
  }, [hasBiomeScene, jungleMetrics]);

  if (c.state === 'loading' || man.state === 'loading') return <Page><Loading /></Page>;
  if (c.state === 'error') return <Page><ErrorBox message={c.message} /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} /></Page>;
  const course = c.value;
  const ov = ovr.state === 'ready' ? ovr.value : null;
  const cm = locCourseMeta(course, lm.state === 'ready' ? lm.value : null);

  // Текущий узел — ближайший непройденный основной урок (повторения не перехватывают активный фокус)
  const current = nodes.find((n) => n.id === currentLessonId);
  const ruTitle = lang !== 'ru' && !cm.translated;
  const next = man.value.courses[moduleN];
  const nm = next ? locCourseMeta(next, lm.state === 'ready' ? lm.value : null) : null;

  const activeUnit = course.units[Math.max(0, activeUi)] ?? course.units[0]!;
  const activeUt = locUnitTitle(activeUnit, ov);
  const courseBiome = course.biome ?? biomeForCourse(course.slug) ?? 'savanna';
  const hasCourseBiome = courseBiome !== null;
  const nextBiome = next ? (next.biome ?? biomeForCourse(next.slug) ?? 'savanna') : null;
  const hasBiomeTransition = Boolean(hasCourseBiome && next && nm && nextBiome && nextBiome !== courseBiome);
  const segmentBiomeAt = (ui: number) =>
    biomeSegments.find((x) => ui >= x.fromUnit && ui <= x.toUnit)?.biome ?? courseBiome;
  const offsetAt = (n: number, ui?: number) => {
    const b = ui === undefined ? courseBiome : segmentBiomeAt(ui);
    return b === 'savanna' ? savannaWaveOffset(n) : b === 'jungle' ? module1WaveOffset(n) : waveOffset(n);
  };



  return (
    <div ref={pathRootRef} onClick={() => setOpen(null)}>
      {lang !== 'ru' && !ov && <p className="mut small fallback center">{t('fallback.note')}</p>}
      {/* Название курса для программ чтения с экрана: на экране его показывает шапка и навигатор разделов. */}
      <h1 className="sr-only" {...(ruTitle ? { lang: 'ru' } : {})}>{cm.text.title}</h1>
      <div className="banner-overlay">
        <div className="banner" style={{ ['--unit' as string]: activeColor }}>
          <button type="button" className="banner-main" onClick={() => setPicking(true)} aria-haspopup="dialog" title={t('modules.open')}>
            <span className="bh" {...(lang !== 'ru' && !activeUt.translated ? { lang: 'ru' } : {})}>{stripStagePrefix(activeUt.text)}</span>
            <IconChevronDown size={16} />
          </button>
          <div className="banner-actions">
            <a className="banner-guide" href={href.guide(course.slug, activeUnit.id)}>
              <IconGuidebook size={18} />
              <span>{t('path.guidebook')}</span>
            </a>
          </div>
        </div>
      </div>
      {picking && <ModulePicker courses={man.value.courses} current={course.slug} onClose={() => setPicking(false)} />}
      <div
        ref={hasCourseBiome ? jungleWrapRef : undefined}
        className={hasCourseBiome ? 'jungle-scene' : undefined}
        data-biome={courseBiome ?? undefined}
        data-next-biome={hasBiomeTransition ? nextBiome! : undefined}
      >
        {hasCourseBiome && biomeSegments.length <= 1 && (
          <JungleScene
            courseSlug={course.slug}
            biome={courseBiome!}
            nextBiome={hasBiomeTransition ? nextBiome : null}
            transitionHeight={hasBiomeTransition ? BIOME_TRANSITION_HEIGHT : 0}
            nextModuleKicker={nm ? t('modules.n', { n: moduleN + 1 }) : undefined}
            nextModuleTitle={nm?.text.title}
            nodes={jungleMetrics.nodes}
            seps={jungleMetrics.seps}
            units={jungleMetrics.units}
            width={jungleMetrics.width}
            height={jungleMetrics.height}
            topFade={false}
          />
        )}
        {hasCourseBiome && biomeSegments.length > 1 && jungleMetrics.units.length === course.units.length &&
          biomeSegments.map((seg, si) => {
            const y0 = jungleMetrics.units[seg.fromUnit]!.yStart;
            const isLast = si === biomeSegments.length - 1;
            // Последний сегмент продлеваем на полосу перехода: спейсер лежит
            // внутри обёртки, и сцена должна его покрывать (бленд + табличка
            // «Модуль N»), иначе под сценой остаётся незакрытый фон.
            const y1 =
              jungleMetrics.units[seg.toUnit]!.yEnd +
              (isLast && hasBiomeTransition ? BIOME_TRANSITION_HEIGHT : 0);
            const h = Math.max(0, y1 - y0);
            const inSeg = (ui: number) => ui >= seg.fromUnit && ui <= seg.toUnit;
            const uIdx = new Map(course.units.map((u, i) => [u.id, i] as const));
            const segNodes = jungleMetrics.nodes
              .filter((n) => inSeg(n.unitIndex ?? 0))
              .map((n) => ({ ...n, y: n.y - y0 }));
            const segSeps = jungleMetrics.seps
              .filter((sp) => inSeg(uIdx.get(sp.id) ?? -1))
              .map((sp) => ({ ...sp, y: sp.y - y0 }));
            const segUnits = jungleMetrics.units
              .map((u, ui) => ({ ...u, ui }))
              .filter((u) => inSeg(u.ui))
              .map(({ ui, ...u }) => ({ ...u, yStart: u.yStart - y0, yEnd: u.yEnd - y0 }));
            const segNext = !isLast ? biomeSegments[si + 1]!.biome : hasBiomeTransition ? nextBiome : null;
            return (
              <div key={si} className="jungle-scene-seg" data-biome={seg.biome}
                   data-next-biome={segNext ?? undefined}
                   style={{ position: 'absolute', top: y0, left: 0, right: 0, height: h }}>
                <JungleScene
                  courseSlug={course.slug} biome={seg.biome} nextBiome={segNext}
                  transitionHeight={segNext && segNext !== seg.biome ? BIOME_TRANSITION_HEIGHT : 0}
                  nextModuleKicker={isLast && nm ? t('modules.n', { n: moduleN + 1 }) : undefined}
                  nextModuleTitle={isLast ? nm?.text.title : undefined}
                  nodes={segNodes} seps={segSeps} units={segUnits}
                  width={jungleMetrics.width} height={h}
                  topFade={false}
                />
              </div>
            );
          })}
        {hasCourseBiome && crossTrailSegments.length > 0 && (
          <svg
            className="path-cross-trail"
            viewBox={`0 0 ${jungleMetrics.width} ${jungleMetrics.height}`}
            width={jungleMetrics.width}
            height={jungleMetrics.height}
            aria-hidden="true"
          >
            {sprouting.size > 0 && (
              <defs>
                {crossTrailSegments.map((seg, idx) => {
                  const plan = sprouting.get(seg.toId);
                  if (!plan) return null;
                  const h = Math.max(20, seg.yMax - seg.yMin);
                  return (
                    <mask
                      key={seg.key}
                      id={`trail-reveal-${idx}`}
                      maskUnits="userSpaceOnUse"
                      x={0}
                      y={0}
                      width={jungleMetrics.width}
                      height={jungleMetrics.height}
                    >
                      <rect
                        className="trail-reveal-rect"
                        x={0}
                        y={seg.yMin}
                        width={jungleMetrics.width}
                        height={h}
                        fill="#fff"
                        style={{ ['--trail-delay' as string]: `${plan.trailDelayMs}ms` }}
                      />
                    </mask>
                  );
                })}
              </defs>
            )}
            {crossTrailSegments.map((seg, idx) => {
              const plan = sprouting.get(seg.toId);
              return (
                <path
                  key={seg.key}
                  d={seg.d}
                  className={seg.done ? 'trail-seg done' : 'trail-seg'}
                  mask={plan ? `url(#trail-reveal-${idx})` : undefined}
                  data-trail-revealing={plan ? '1' : undefined}
                />
              );
            })}
          </svg>
        )}
        {course.units.map((u, ui) => {
          const mine = nodes.filter((n) => n.unitIndex === ui);
          const before = nodes.filter((n) => n.unitIndex < ui).length;
          const color = unitColor(moduleN - 1, ui);
          const plan = castPlans[ui]!;
          const PAD_TOP = 20;
          const NODE_H = 78;
          const NODE_GAP = 20;
          const CUR_EXTRA = 46;
          const OBS_FLOW_H = 34; // height 46px - 12px vertical margin
          let accY = PAD_TOP;
          const trailPts = mine.map((n, i) => {
            if (current?.id === n.id) accY += CUR_EXTRA;
            const y = accY + NODE_H / 2;
            accY += NODE_H + NODE_GAP;
            const obs = (PATH_OBSTACLES as Record<string, ObstacleKind | undefined>)[n.id];
            if (obs && (!p.lessons[n.id]?.done || !seenOnEnter.has(n.id))) accY += OBS_FLOW_H + NODE_GAP;
            return { x: 200 + offsetAt(before + i, ui), y, done: n.done };
          });
          const trailH = Math.max(120, accY - NODE_GAP + 20);
          const boundaryHasFord =
            hasCourseBiome &&
            ui > 0 &&
            before > 0 &&
            mine.length > 0 &&
            (offsetAt(before - 1, ui - 1) >= 0) !== (offsetAt(before, ui) >= 0);
          return (
            <section key={u.id} id={u.id} className="unit" style={{ ['--unit' as string]: color }}>
              {ui > 0 && (
                <div
                  className={`unit-sep${!hasCourseBiome && plan.separator ? ' has-cast' : ''}${boundaryHasFord ? ' has-ford' : ''}`}
                  data-jungle-sep={hasCourseBiome ? u.id : undefined}
                >
                  {!hasCourseBiome && plan.separator && (
                    <span className={`unit-sep-cast side-${plan.separator.side}`} aria-hidden="true">
                      <PathCharacter
                        role={plan.separator.role}
                        side={plan.separator.side}
                        attitude={plan.separator.attitude}
                        variant="separator"
                        biome={courseBiome ?? 'jungle'}
                        phase={ui * 5 + 1}
                      />
                    </span>
                  )}
                  <h2
                    className={hasCourseBiome ? 'sr-only' : undefined}
                    {...(lang !== 'ru' && !locUnitTitle(u, ov).translated ? { lang: 'ru' } : {})}
                  >
                    {locUnitTitle(u, ov).text}
                  </h2>
                </div>
              )}
              <div className="path">
                {!hasCourseBiome && trailPts.length > 1 && (
                  <svg className="path-trail" viewBox={`0 0 400 ${trailH}`} width={400} height={trailH} aria-hidden="true">
                    {trailPts.slice(0, -1).map((a, idx) => {
                      const b = trailPts[idx + 1]!;
                      const midY = (a.y + b.y) / 2;
                      return (
                        <path
                          key={idx}
                          d={`M ${a.x} ${a.y} C ${a.x} ${midY}, ${b.x} ${midY}, ${b.x} ${b.y}`}
                          className={a.done && b.done ? 'trail-seg done' : 'trail-seg'}
                        />
                      );
                    })}
                  </svg>
                )}
                {mine.map((n, i) => {
                  const off = offsetAt(before + i, ui);
                  const isCur = current?.id === n.id;
                  const nodeCast = plan.nodes[i];
                  const isOpen = open === n.id;
                  const title = n.kind === 'review' ? t('path.reviewTitle') : displayLessonTitle(n.lesson!, ov, n.indexInUnit, lang, t).text;
                  const ruNode = false;
                  const go = href.lesson(course.slug, n.id);
                  const rec = p.lessons[n.id];
                  const tagOnRight = hasCourseBiome ? module1TagOnRight(off, nodeCast) : tagOnRightForNode(off, nodeCast);
                  const nodeKindClass = n.kind === 'review' ? 'review' : n.done ? 'done' : isCur ? 'cur' : 'todo';
                  const isFirstNode = before + i === 0;
                  const isBolusStartHere = bolusPlacement.anchorId === BOLUS_START_ID;
                  const isBolusNodeHere = bolusPlacement.onNode && bolusPlacement.anchorId === n.id;
                  const isBolusJumpingHere = Boolean(jumpState && isBolusNodeHere);
                  const obstacle = (PATH_OBSTACLES as Record<string, ObstacleKind | undefined>)[n.id];
                  const obsOffset = obstacle
                    ? Math.round((off + (i + 1 < mine.length ? offsetAt(before + i + 1) : off)) / 2)
                    : 0;
                  const showStars = n.done && !!rec?.done;
                  const sproutPlan = sprouting.get(n.id);
                  const nodeBoxStyle: React.CSSProperties = sproutPlan
                    ? { left: off, ['--sprout-delay' as string]: `${sproutPlan.nodeDelayMs}ms` }
                    : { left: off };
                  return (
                    <Fragment key={n.id}>
                      <div
                        data-jungle-node={hasCourseBiome ? n.id : undefined}
                        data-bank={hasCourseBiome ? (off >= 0 ? 'right' : 'left') : undefined}
                        data-node-state={n.done ? 'done' : isCur ? 'current' : 'open'}
                        data-sprouting={sproutPlan ? '1' : undefined}
                        className={`nodebox${isCur ? ' cur' : ''}${isBolusNodeHere ? ' has-bolus' : ''}${isOpen ? ' open' : ''}${isBolusJumpingHere ? ' bolus-jumping' : ''}${sproutPlan ? ' sprouting' : ''}`}
                        style={nodeBoxStyle}
                      >
                        {nodeCast && (
                          <span className={`cast-slot side-${nodeCast.side === 'left' ? 'l' : 'r'}${isOpen ? ' dimmed' : ''}`} aria-hidden="true">
                            <PathCharacter role={nodeCast.role} side={nodeCast.side} attitude={nodeCast.attitude} variant="node" biome={courseBiome ?? 'jungle'} phase={before + i} />
                          </span>
                        )}
                        <button
                          type="button"
                          className={`node-tag ${tagOnRight ? 'side-r' : 'side-l'}${isCur ? ' cur' : ''}${isBolusNodeHere ? ' has-bolus' : ''}${n.done ? ' done' : ''}`}
                          onClick={(e) => { e.stopPropagation(); setOpen(isOpen ? null : n.id); }}
                          tabIndex={-1}
                          aria-hidden="true"
                        >
                          <span className="node-tag-title">{title}</span>
                          {isBolusNodeHere && (
                            <span className="node-tag-meta tabnum">
                              <span className="node-tag-here">{t('modules.here')}</span>
                            </span>
                          )}
                        </button>
                        {isCur && !isOpen && <span className="bubble">{t('path.start')}</span>}
                        {isCur && <span className="ring"><i /></span>}
                        {sproutPlan && (
                          <span className="node-dust" aria-hidden="true">
                            {SPROUT_DUST_PARTICLES.map((pt) => (
                              <i
                                key={pt.id}
                                className="node-dust-p"
                                style={{
                                  ['--dust-x' as string]: `${pt.dx}px`,
                                  ['--dust-y' as string]: `${pt.dy}px`,
                                  ['--dust-s' as string]: String(pt.scale),
                                }}
                              />
                            ))}
                          </span>
                        )}
                        <button className={`node ${nodeKindClass}`} aria-label={isBolusNodeHere ? `${title} — ${t('modules.here')}` : title} aria-expanded={isOpen} onClick={(e) => { e.stopPropagation(); setOpen(isOpen ? null : n.id); }}>
                          {n.done ? <IconCheck /> : n.kind === 'review' ? <IconTrophy /> : lessonIcon(n.lesson!)}
                        </button>
                        {showStars && <Stars best={rec.best} />}
                        {isFirstNode && (
                          <span className="bolus-spot bolus-spot-start" data-bolus-start="1" aria-hidden="true">
                            {isBolusStartHere && (
                              <span ref={bolusMoverRef} className="bolus-mover" data-bolus-anchor={BOLUS_START_ID}>
                                <Bolus jumping={false} />
                              </span>
                            )}
                          </span>
                        )}
                        {(n.kind === 'lesson' || n.kind === 'review') && (
                          <span className="bolus-spot bolus-spot-node" data-bolus-node={n.id} aria-hidden="true">
                            {isBolusNodeHere && (
                              <span ref={bolusMoverRef} className="bolus-mover" data-bolus-anchor={n.id}>
                                <Bolus jumping={Boolean(jumpState)} />
                              </span>
                            )}
                          </span>
                        )}
                        {isOpen && (
                          <div className="pop" id={`pop-${n.id}`} onClick={(e) => e.stopPropagation()}>
                            <h3 {...(ruNode ? { lang: 'ru' } : {})}>{title}</h3>
                            <p className="sub">
                              {n.kind === 'review'
                                ? t('path.reviewOf', { n: doneExercises(u, p) })
                                : rec?.done
                                  ? <>{t('path.doneSub', { i: n.indexInUnit + 1, total: n.unitTotal })} · <Stars5 value={rec.best / 20} size={13} /></>
                                  : t('path.lessonOf', { i: n.indexInUnit + 1, n: n.unitTotal })}
                            </p>
                            <a className="btn" href={go}>{rec?.done ? t('path.again') : t('path.start')}</a>
                          </div>
                        )}
                      </div>
                      {obstacle && <PathObstacle id={n.id} kind={obstacle} cleared={!!p.lessons[n.id]?.done} animateOnce={!seenOnEnter.has(n.id)} offset={obsOffset} />}
                    </Fragment>
                  );
                })}
              </div>
            </section>
          );
        })}
        {hasBiomeTransition && (
          <div
            className="biome-transition-spacer"
            style={{ height: BIOME_TRANSITION_HEIGHT }}
            aria-hidden="true"
          />
        )}
        {next && nm ? (
          <div className={`next-module-cta${hasBiomeTransition ? ' in-transition' : ''}`}>
            <a className="btn next-module-pill" href={href.course(next.slug)} onClick={() => window.scrollTo(0, 0)}>{t('path.next')}</a>
          </div>
        ) : (
          <div className="path-end center">
            <PathCharacter role="reader" side="left" attitude="sit" variant="end" biome={courseBiome ?? 'jungle'} phase={11} />
            <p className="mut small">{t('path.end')}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export function GuidebookPage({ courseSlug, unitId }: { courseSlug: string; unitId: string }) {
  const { t, lang } = useT();
  const man = useAsync(loadManifest, []);
  const c = useAsync(() => loadCourse(courseSlug), [courseSlug]);
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const ovr = useAsync(() => loadLangCourse(lang, courseSlug), [lang, courseSlug]);
  if (c.state === 'loading' || man.state === 'loading') return <Page><Loading /></Page>;
  if (c.state === 'error') return <Page><ErrorBox message={c.message} /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} /></Page>;
  const course = c.value;
  const ov = ovr.state === 'ready' ? ovr.value : null;
  const cm = locCourseMeta(course, lm.state === 'ready' ? lm.value : null);
  const ui = course.units.findIndex((u) => u.id === unitId);
  const unit = ui >= 0 ? course.units[ui] : undefined;
  if (!unit) {
    return (
      <Page back={{ to: href.course(course.slug), label: t('guide.back') }}>
        <div className="state err">{t('guide.notFound')}</div>
      </Page>
    );
  }
  const ut = locUnitTitle(unit, ov);
  // Тот же цвет, что у раздела на «Пути»: первый раздел — цвет модуля в списке.
  const color = unitColor(man.value.courses.findIndex((x) => x.slug === course.slug), ui);
  const sources = new Map(man.value.sources.map((s) => [s.id, s]));
  const seenUnitSourceIds = new Set<string>();
  const unitSources = (unit.source_ids ?? []).flatMap((sid) => {
    if (seenUnitSourceIds.has(sid)) return [];
    seenUnitSourceIds.add(sid);
    const s = sources.get(sid);
    return s ? [s] : [];
  });

  const seenTerms = new Set<string>();
  const terms: Term[] = [];
  for (const l of unit.lessons) {
    for (const tm of l.terms) {
      if (!seenTerms.has(tm.id)) {
        seenTerms.add(tm.id);
        terms.push(tm);
      }
    }
  }
  const lessonNotes = unit.lessons
    .map((l, li) => {
      const loc = locLesson(l, ov);
      const title = displayLessonTitle(l, ov, li, lang, t).text;
      return {
        id: l.id,
        title,
        cards: loc.text.cards,
        cardsTranslated: loc.cardsTranslated,
        status: l.status,
        tstatus: loc.tstatus,
      };
    })
    .filter((l) => l.cards.length > 0);

  return (
    <Page wide>
      <div className="guide-page" style={{ ['--unit' as string]: color }}>
        <div className="guide-topbar">
          <a className="guide-back" href={href.course(course.slug, unit.id)}>
            <IconArrowLeft size={16} />
            <span>{t('guide.back')}</span>
          </a>
          <span className="mut small guide-crumb" {...(lang !== 'ru' && !cm.translated ? { lang: 'ru' } : {})}>{cm.text.title}</span>
        </div>

        <header className="guide-hero">
          <div className="guide-mascot">
            <Mascot pose="explain" size={110} anim="enter" />
          </div>
          <div className="guide-hero-body">
            <h1>{t('guide.title', { n: ui + 1 })}</h1>
            <p className="guide-unit-title" {...(lang !== 'ru' && !ut.translated ? { lang: 'ru' } : {})}>{ut.text}</p>
            <p className="mut guide-sub">{t('guide.subtitle')}</p>
          </div>
        </header>

        <hr className="guide-hr" />
        {lang !== 'ru' && !ov && <p className="mut small fallback">{t('fallback.note')}</p>}

        {terms.length > 0 && (
          <section className="guide-section">
            <h2 className="guide-sec">{t('guide.termsHeading')}</h2>
            <div className="guide-terms">
              {terms.map((tm) => {
                const lt = locTerm(tm, ov);
                const ruTerm = lang !== 'ru' && !lt.translated;
                const st = shownStatus(tm.review);
                return (
                  <article key={tm.id} className="guide-bubble" {...(ruTerm ? { lang: 'ru' } : {})}>
                    <span className="guide-bubble-ico" aria-hidden="true"><IconBook size={18} /></span>
                    <div className="guide-bubble-body">
                      <div className="guide-term-row">
                        <span className="guide-term">{lt.text.term}</span>
                        <span className="guide-term-status mut small">{t(`status.${st}` as const)}</span>
                      </div>
                      <p className="guide-def">{lt.text.definition}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {lessonNotes.length > 0 && (
          <section className="guide-section">
            <h2 className="guide-sec">{t('guide.notesHeading')}</h2>
            <div className="guide-lessons">
              {lessonNotes.map((ln) => {
                const ruCards = lang !== 'ru' && !ln.cardsTranslated;
                return (
                  <div key={ln.id} className="guide-lesson">
                    <div className="guide-lesson-head">
                      <h3><a href={href.lesson(course.slug, ln.id)}>{ln.title}</a></h3>
                      <div className="row tight">
                        <StatusBadge status={ln.status} small />
                        {ln.cardsTranslated && ln.tstatus && <TransBadge status={ln.tstatus} small />}
                      </div>
                    </div>
                    <div className="guide-cards" {...(ruCards ? { lang: 'ru' } : {})}>
                      {ln.cards.map((card, ci) => (
                        <article key={ci} className="guide-note">
                          <h4>{card.heading}</h4>
                          <Markup text={card.body} />
                          {card.images && (
                            <>
                              <div className="cardpics">
                                {card.images.map((pic) => (
                                  <figure key={pic.file}>
                                    <img src={`${import.meta.env.BASE_URL}${pic.file}`} alt={pic.caption} width={800} height={597} />
                                    <figcaption>{pic.caption}</figcaption>
                                  </figure>
                                ))}
                              </div>
                              <p className="mut small">{t('lesson.aiDrawings')}</p>
                            </>
                          )}
                        </article>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {terms.length === 0 && lessonNotes.length === 0 && (
          <p className="mut">{t('guide.empty')}</p>
        )}

        <section className="guide-section guide-library" id="guide-library" data-testid="guide-library">
          <h2 className="guide-sec">{t('guide.libraryHeading')}</h2>
          <p className="mut small guide-lib-sub">{t('guide.librarySub')}</p>
          {unitSources.length > 0 ? (
            <div className="guide-source-list">
              {unitSources.map((s) => {
                const external = s.url && /^https?:/.test(s.url) ? s.url : s.doi ? `https://doi.org/${s.doi}` : undefined;
                const authorText = s.authors?.length ? s.authors.join(', ') : undefined;
                const metaParts = [
                  authorText,
                  s.year ? String(s.year) : undefined,
                  t(`lib.kind.${s.kind}` as const),
                  t(`lib.bib.${s.bibliography_status}` as const),
                ].filter(Boolean);
                const citation = s.citation && s.citation.trim() !== s.title.trim() ? s.citation : undefined;
                const checkedNote =
                  s.bibliography_status === 'verified' && s.checked_via && s.checked_at
                    ? t('lib.checkedVia', { via: s.checked_via, date: s.checked_at })
                    : !citation && s.discipline
                      ? s.discipline
                      : undefined;
                return (
                  <article key={s.id} className="guide-source-card" data-source-id={s.id}>
                    <h3 className="guide-src-title" {...(lang !== 'ru' && s.library_book_id ? { lang: 'ru' } : {})}>{s.title}</h3>
                    <p className="guide-src-meta mut small">{metaParts.join(' · ')}</p>
                    {citation && <p className="guide-src-cite small">{citation}</p>}
                    {checkedNote && <p className="guide-src-check mut small">{checkedNote}</p>}
                    {(s.library_book_id || external) && (
                      <div className="guide-src-actions">
                        {s.library_book_id && (
                          <a className="btn alt guide-src-btn" href={href.book(s.library_book_id)}>
                            {t('guide.openArticle')}
                          </a>
                        )}
                        {external && (
                          <a className="btn alt guide-src-btn" href={external} target="_blank" rel="noreferrer">
                            {s.doi ? `DOI: ${s.doi}` : t('lib.read')}
                          </a>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="mut guide-lib-empty">{t('guide.libraryEmpty')}</p>
          )}
        </section>

        <div className="guide-foot row">
          <a className="btn" href={href.course(course.slug, unit.id)}>{t('guide.openUnit')}</a>
          <a className="btn alt" href={href.library()}>{t('guide.allLibrary')}</a>
        </div>
      </div>
    </Page>
  );
}

const INSTALL_STEPS = {
  android: ['install.android1', 'install.android2', 'install.android3'],
  ios: ['install.ios1', 'install.ios2', 'install.ios3'],
} as const;

/** «Установить на устройство»: кнопка, выбор системы и шаги. */
function InstallHelp() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [os, setOs] = useState<keyof typeof INSTALL_STEPS | null>(null);
  return (
    <div className="install">
      <div className="setrow"><button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{t('install.button')}</button></div>
      {open && (
        <>
          <div className="setrow"><span>{t('install.pick')}</span>
            <div className="opts-seg" role="group" aria-label={t('install.pick')}>
              <button type="button" className={os === 'android' ? 'on' : ''} aria-pressed={os === 'android'} onClick={() => setOs('android')}>Android</button>
              <button type="button" className={os === 'ios' ? 'on' : ''} aria-pressed={os === 'ios'} onClick={() => setOs('ios')}>iPhone / iPad</button>
            </div>
          </div>
          {os && <ol>{INSTALL_STEPS[os].map((k) => <li key={k}>{t(k)}</li>)}</ol>}
        </>
      )}
    </div>
  );
}

const THEME_KEYS = { auto: 'theme.auto', dark: 'theme.dark', light: 'theme.light' } as const;

const CHANGELOG_PREVIEW_COUNT = 5;

export function Settings() {
  const { t } = useT();
  const theme = useTheme();
  const soundOn = useSoundEnabled();
  const man = useAsync(loadManifest, []);
  const changelog = useAsync(loadChangelog, []);
  const [showAllChangelog, setShowAllChangelog] = useState(false);

  const sortedItems = useMemo(
    () => (changelog.state === 'ready' && changelog.value ? sortChangelogItems(changelog.value.items) : []),
    [changelog],
  );
  const visibleItems = showAllChangelog ? sortedItems : sortedItems.slice(0, CHANGELOG_PREVIEW_COUNT);

  const reset = () => {
    if (window.confirm(t('settings.resetConfirm'))) {
      clearLegacyTrainerProgress();
      updateProgress(() => ({ v: 1, lessons: {}, ex: {}, migrated: true, trainersMigrated: true }));
    }
  };

  return (
    <Page title={t('settings.title')} wide>
      <div className="settings-grid">
        <div className="settings-main">
          <section className="settings-card" aria-labelledby="settings-prefs-h">
            <h2 id="settings-prefs-h">{t('settings.prefs')}</h2>
            <div className="setrow">
              <span>{t('settings.lang')}</span>
              <LangSwitch />
            </div>
            <div className="setrow">
              <span>{t('settings.sound')}</span>
              <div className="opts-seg" role="group" aria-label={t('settings.sound')}>
                <button type="button" className={soundOn ? 'on' : ''} aria-pressed={soundOn} onClick={() => setSoundEnabled(true)}>{t('settings.soundOn')}</button>
                <button type="button" className={!soundOn ? 'on' : ''} aria-pressed={!soundOn} onClick={() => setSoundEnabled(false)}>{t('settings.soundOff')}</button>
              </div>
            </div>
            <div className="setrow">
              <span>{t('settings.theme')}</span>
              <div className="opts-seg" role="group" aria-label={t('settings.theme')}>
                {THEMES.map((x: Theme) => (
                  <button key={x} type="button" className={x === theme ? 'on' : ''} aria-pressed={x === theme} onClick={() => setTheme(x)}>{t(THEME_KEYS[x])}</button>
                ))}
              </div>
            </div>
            <InstallHelp />
          </section>

          <section className="settings-card" aria-labelledby="settings-app-h">
            <h2 id="settings-app-h">{t('settings.app')}</h2>
            <a className="settings-linkrow" href={href.about}>
              <span>{t('settings.about')}</span>
              <span aria-hidden="true">›</span>
            </a>
            {man.state === 'ready' && (
              <div className="settings-metarow">
                <span>{t('settings.versionLabel')}</span>
                <span className="mut tabnum">{man.value.version}</span>
              </div>
            )}
            {changelog.state === 'ready' && changelog.value?.version?.date && changelog.value?.version?.hash && (
              <div className="settings-metarow">
                <span>{t('settings.buildLabel')}</span>
                <span className="mut tabnum">{changelog.value.version.date} · {changelog.value.version.hash}</span>
              </div>
            )}
            <div className="settings-danger-row">
              <button type="button" className="danger" onClick={reset}>{t('settings.reset')}</button>
            </div>
          </section>
        </div>

        <section className="settings-card settings-changelog" aria-labelledby="settings-changelog-h" data-testid="settings-changelog">
          <div className="settings-card-head">
            <h2 id="settings-changelog-h">{t('changelog.title')}</h2>
            {sortedItems.length > 0 && <span className="small mut tabnum">{sortedItems.length}</span>}
          </div>
          {changelog.state === 'loading' ? (
            <p className="mut small">{t('state.loading')}</p>
          ) : sortedItems.length > 0 ? (
            <>
              <ul className="changelog-list">
                {visibleItems.map((item, i) => (
                  <li key={`${item.hash}-${i}`} className="changelog-item">
                    <div className="changelog-meta">
                      <time dateTime={item.date}>{item.date}</time>
                      <span aria-hidden="true">·</span>
                      <span className={`changelog-kind kind-${item.type}`}>
                        {CHANGELOG_TYPE_KEYS[item.type] ? t(CHANGELOG_TYPE_KEYS[item.type]) : item.type}
                      </span>
                    </div>
                    <p className="changelog-text">{item.text}</p>
                  </li>
                ))}
              </ul>
              {sortedItems.length > CHANGELOG_PREVIEW_COUNT && (
                <button
                  type="button"
                  className="settings-changelog-more"
                  onClick={() => setShowAllChangelog((v) => !v)}
                  aria-expanded={showAllChangelog}
                >
                  {showAllChangelog ? t('changelog.showLess') : t('changelog.showAll', { n: sortedItems.length })}
                </button>
              )}
            </>
          ) : (
            <p className="mut small">{t('changelog.empty')}</p>
          )}
        </section>
      </div>
    </Page>
  );
}
