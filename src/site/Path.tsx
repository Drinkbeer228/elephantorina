import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CourseOverlay, SiteCourse, SiteLesson } from '../content-model/siteData';
import { shownStatus } from '../content-model/status';
import type { Term } from '../content-model/types';
import { attachActiveUnitTracker } from './activeUnit';
import { Bolus } from './Bolus';
import {
  BOLUS_HOP_TIMING,
  BOLUS_START_ID,
  buildHopSequenceKeyframes,
  getBolusPlacement,
  getCurrentLessonId,
  loadBolusAnchors,
  resolveBolusTransition,
  saveBolusAnchors,
  type BolusPhase,
} from './bolusLogic';
import { loadChangelog, loadCourse, loadLangCourse, loadLangManifest, loadManifest, useAsync, type ChangelogEntry, type ChangelogType } from './data';
import { IconArrowLeft, IconBook, IconCheck, IconChevronDown, IconGuidebook, IconStar, IconTrophy, Mascot, Stars5 } from './icons';
import {
  module1TagOnRight,
  module1WaveOffset,
  savannaWaveOffset,
  type JungleNodeSpot,
  type JungleSepSpot,
  type JungleUnitBand,
} from './jungleLayout';
import { JungleScene } from './JungleScene';
import { SceneErrorBoundary } from './SceneErrorBoundary';
import { FarRidges } from './FarRidges.tsx';
import {
  buildSproutSchedule,
  computeNewlyUnlockedNodeIds,
  consumePendingUnlocks,
  SPROUT_DUST_PARTICLES,
  sproutCascadeDurationMs,
  type NodeSproutPlan,
} from './nodeUnlock';
import { PathCharacter } from './PathCharacters';
import { SavannaNodeArt, resolveSavannaNodeState, resolveSavannaNodeVariant } from './SavannaNodeArt';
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

import {
  applyFirstSectionVisualPreview,
  buildUnifiedPath,
  computeFirstSectionSeason,
  isFirstSectionPreviewEnabled,
  mergeAdjacentBiomeBands,
  parseSeasonPreviewParam,
  resolveThemeImageUrl,
  type UnifiedNodeInfo,
  type UnifiedPathBand,
  type UnifiedUnitEntry,
} from './unifiedPath';
import { setPathMode, usePathMode } from './pathMode';
import { PathModeToggle, WorldMapView } from './WorldMap';

/** Сквозная волна по всему курсу: влево — вправо — влево, без сброса в начале раздела. */
const waveOffset = (n: number) => Math.round(Math.sin((n * Math.PI) / 3) * 72);
export const REVIEW_PREFIX = 'review:';
const UNIFIED_BOLUS_KEY = '__unified__';
const UNIFIED_TRANSITION_HEIGHT = 220;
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

interface SharedBandProps {
  band: UnifiedPathBand;
  isFirstBand: boolean;
  isLastBand: boolean;
  p: P;
  lang: 'ru' | 'en';
  t: ReturnType<typeof useT>['t'];
  overlays: Record<string, CourseOverlay | null>;
  langManifest: Awaited<ReturnType<typeof loadLangManifest>> | null;
  open: string | null;
  setOpen: (id: string | null) => void;
  currentLessonId: string | undefined;
  bolusPlacement: ReturnType<typeof getBolusPlacement>;
  jumpState: { fromId: string; toId: string; key: string } | null;
  bolusPhase: BolusPhase;
  bolusMoverRef: React.MutableRefObject<HTMLSpanElement | null>;
  sprouting: Map<string, NodeSproutPlan>;
  seenOnEnter: Set<string>;
}

/** Отрисовывает один узел урока/повторения на пути (общий для биомных и нейтральных полос). */
function renderPathNode({
  entry,
  n,
  i,
  off,
  hasBiome,
  biomeName,
  bandBiome,
  nodeCast,
  isFirstGlobalNode,
  p,
  lang,
  t,
  ov,
  open,
  setOpen,
  currentLessonId,
  bolusPlacement,
  jumpState,
  bolusPhase,
  bolusMoverRef,
  sprouting,
  seenOnEnter,
  obsOffset,
}: {
  entry: UnifiedUnitEntry;
  n: UnifiedNodeInfo;
  i: number;
  off: number;
  hasBiome: boolean;
  biomeName?: 'savanna' | 'jungle';
  bandBiome?: 'savanna' | 'jungle';
  nodeCast?: ReturnType<typeof planPathCast>[number]['nodes'][number];
  isFirstGlobalNode: boolean;
  p: P;
  lang: 'ru' | 'en';
  t: ReturnType<typeof useT>['t'];
  ov: CourseOverlay | null;
  open: string | null;
  setOpen: (id: string | null) => void;
  currentLessonId: string | undefined;
  bolusPlacement: ReturnType<typeof getBolusPlacement>;
  jumpState: { fromId: string; toId: string; key: string } | null;
  bolusPhase: BolusPhase;
  bolusMoverRef: React.MutableRefObject<HTMLSpanElement | null>;
  sprouting: Map<string, NodeSproutPlan>;
  seenOnEnter: Set<string>;
  obsOffset: number;
}) {
  const isCur = currentLessonId === n.id;
  const isOpen = open === n.id;
  const title = n.kind === 'review' ? t('path.reviewTitle') : displayLessonTitle(n.lesson!, ov, n.indexInUnit, lang, t).text;
  const go = href.lesson(entry.course.slug, n.id);
  const rec = p.lessons[n.id];
  const tagOnRight = hasBiome ? module1TagOnRight(off, nodeCast) : tagOnRightForNode(off, nodeCast);
  const isSavanna = (bandBiome ?? biomeName) === 'savanna';
  const nodeKindClass = n.kind === 'review' ? 'review' : n.locked ? 'locked' : n.done ? 'done' : isCur ? 'cur' : 'todo';
  const nodeStateAttr = n.locked ? 'locked' : n.done ? 'done' : isCur ? 'current' : 'open';
  const savannaVariant = isSavanna ? resolveSavannaNodeVariant(entry.nodeStartIndex + i, n.kind) : undefined;
  const savannaState = isSavanna ? resolveSavannaNodeState({ done: n.done, isCur, locked: n.locked }) : undefined;
  const isBolusStartHere = bolusPlacement.anchorId === BOLUS_START_ID;
  const isBolusNodeHere = bolusPlacement.onNode && bolusPlacement.anchorId === n.id;
  const isBolusJumpingHere = Boolean(jumpState && isBolusNodeHere);
  const obstacle = (PATH_OBSTACLES as Record<string, ObstacleKind | undefined>)[n.id];
  const showStars = n.done && !!rec?.done;
  const sproutPlan = sprouting.get(n.id);
  const nodeBoxStyle: React.CSSProperties = sproutPlan
    ? { left: off, ['--sprout-delay' as string]: `${sproutPlan.nodeDelayMs}ms` }
    : { left: off };

  return (
    <Fragment key={n.id}>
      <div
        data-jungle-node={hasBiome ? n.id : undefined}
        data-bank={hasBiome ? (off >= 0 ? 'right' : 'left') : undefined}
        data-node-state={nodeStateAttr}
        data-node-kind={nodeKindClass}
        data-node-variant={savannaVariant}
        data-has-stars={showStars ? '1' : undefined}
        data-sprouting={sproutPlan ? '1' : undefined}
        className={`nodebox${isCur ? ' cur' : ''}${n.done ? ' is-done' : ''}${n.locked ? ' is-locked' : ''}${n.kind === 'review' ? ' is-review' : ''}${isBolusNodeHere ? ' has-bolus' : ''}${isOpen ? ' open' : ''}${isBolusJumpingHere ? ' bolus-jumping' : ''}${sproutPlan ? ' sprouting' : ''}`}
        style={nodeBoxStyle}
      >
        {nodeCast && (
          <span className={`cast-slot side-${nodeCast.side === 'left' ? 'l' : 'r'}${isOpen ? ' dimmed' : ''}`} aria-hidden="true">
            <PathCharacter role={nodeCast.role} side={nodeCast.side} attitude={nodeCast.attitude} variant="node" biome={biomeName ?? 'jungle'} phase={entry.nodeStartIndex + i} />
          </span>
        )}
        <button
          type="button"
          className={`node-tag ${tagOnRight ? 'side-r' : 'side-l'}${isCur ? ' cur' : ''}${isBolusNodeHere ? ' has-bolus' : ''}${n.done ? ' done' : ''}${n.locked ? ' locked' : ''}`}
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
        {isCur && !isSavanna && <span className="ring"><i /></span>}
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
        <button className={`node ${nodeKindClass}${n.locked && n.kind === 'review' ? ' locked' : ''}${isSavanna ? ' is-savanna' : ''}`} aria-label={isBolusNodeHere ? `${title} — ${t('modules.here')}` : title} aria-expanded={isOpen} onClick={(e) => { e.stopPropagation(); setOpen(isOpen ? null : n.id); }}>
          {isSavanna ? (
            <SavannaNodeArt
              variant={savannaVariant!}
              state={savannaState!}
              kind={n.kind}
              lesson={n.lesson}
              indexInUnit={n.indexInUnit}
            />
          ) : (
            n.done ? <IconCheck /> : n.kind === 'review' ? <IconTrophy /> : lessonIcon(n.lesson!)
          )}
        </button>
        {showStars && <Stars best={rec.best} />}
        {isFirstGlobalNode && (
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
                <Bolus phase={isBolusJumpingHere ? bolusPhase : 'idle'} />
              </span>
            )}
          </span>
        )}
        {isOpen && (
          <div className="pop" id={`pop-${n.id}`} onClick={(e) => e.stopPropagation()}>
            <h3>{title}</h3>
            <p className="sub">
              {n.kind === 'review'
                ? t('path.reviewOf', { n: doneExercises(entry.unit, p) })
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
}

/** Биомная полоса (саванна или джунгли): река, берега, мосты/брод, декор и плавный переход к следующему биому. */
function BiomeBandView({
  band,
  savannaSeason,
  savannaSeasonRealDone,
  isFirstBand,
  isLastBand,
  p,
  lang,
  t,
  overlays,
  langManifest,
  open,
  setOpen,
  currentLessonId,
  bolusPlacement,
  jumpState,
  bolusPhase,
  bolusMoverRef,
  sprouting,
  seenOnEnter,
}: SharedBandProps & { savannaSeason?: number; savannaSeasonRealDone?: Readonly<Record<string, boolean>> }) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const biome = band.biome!;
  const hasTransition = Boolean(band.nextBiome && band.nextBiome !== biome);
  const transitionHeight = hasTransition ? UNIFIED_TRANSITION_HEIGHT : 0;

  const offsetFor = (n: number) => (biome === 'savanna' ? savannaWaveOffset(n) : module1WaveOffset(n));

  const castPlans = useMemo(() => {
    let cursor = 0;
    return planPathCast(
      band.entries.map((entry) => {
        const currentNodeIndex = entry.nodes.findIndex((n) => n.id === currentLessonId);
        const waveOffsets = entry.nodes.map((_, i) => offsetFor(cursor + i));
        cursor += entry.nodes.length;
        return { id: entry.unit.id, nodeCount: entry.nodes.length, currentNodeIndex, waveOffsets };
      }),
    );
  }, [band.entries, biome, currentLessonId]);

  const [metrics, setMetrics] = useState<{
    width: number;
    height: number;
    nodes: JungleNodeSpot[];
    seps: JungleSepSpot[];
    units: JungleUnitBand[];
    riverTerminusY?: number;
  }>({ width: 0, height: 0, nodes: [], seps: [], units: [] });

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;

    const nodeMeta = new Map<string, Omit<JungleNodeSpot, 'x' | 'y'>>();
    let cursor = 0;
    band.entries.forEach((entry, bi) => {
      const plan = castPlans[bi];
      entry.nodes.forEach((n, i) => {
        const off = offsetFor(cursor + i);
        const slot = plan?.nodes[i];
        nodeMeta.set(n.id, {
          id: n.id,
          unitIndex: bi,
          bank: off >= 0 ? 'right' : 'left',
          kind: n.kind,
          done: n.done,
          hasCast: Boolean(slot),
          castSide: slot?.side,
        });
      });
      cursor += entry.nodes.length;
    });

    const sepMeta = new Map<string, Omit<JungleSepSpot, 'y'>>();
    const unitColorMap = new Map<string, string>();
    band.entries.forEach((entry, bi) => {
      const prevMine = bi > 0 ? band.entries[bi - 1]!.nodes : [];
      const ov = overlays[entry.course.slug] ?? null;
      sepMeta.set(entry.unit.id, {
        id: entry.unit.id,
        hasCast: false,
        kicker: `${t('path.section', { n: entry.unitIndex + 1 })}:`,
        title: locUnitTitle(entry.unit, ov).text,
        prevDone: prevMine[prevMine.length - 1]?.done,
        nextDone: entry.nodes[0]?.done,
      });
      unitColorMap.set(entry.unit.id, entry.theme?.accent ?? unitColor(entry.courseIndex, entry.unitIndex));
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
        const bi = band.entries.findIndex((e) => e.unit.id === id);
        const prevMine = bi > 0 ? band.entries[bi - 1]!.nodes : [];
        const nextMine = bi >= 0 ? band.entries[bi]!.nodes : [];
        const prevSpot = prevMine.length ? nodeById.get(prevMine[prevMine.length - 1]!.id) : undefined;
        const nextSpot = nextMine.length ? nodeById.get(nextMine[0]!.id) : undefined;
        const r = el.getBoundingClientRect();
        const y = Math.round(((r.top - wrapRect.top + r.bottom - wrapRect.top) / 2) * 10) / 10;
        const x =
          prevSpot && nextSpot
            ? Math.round(((prevSpot.x + nextSpot.x) / 2) * 10) / 10
            : Math.round((width / 2) * 10) / 10;
        let crossingY: number | undefined;
        if (el.classList.contains('is-section-break') && el.classList.contains('has-ford') && prevSpot && nextSpot) {
          const delayedY = Math.round((r.bottom - wrapRect.top - 15) * 10) / 10;
          if (delayedY > prevSpot.y + 32 && delayedY < nextSpot.y - 24) {
            crossingY = delayedY;
          }
        }
        measuredSeps.push({ ...meta, x, y, ...(crossingY !== undefined ? { crossingY } : {}) });
      });

      const measuredUnits: JungleUnitBand[] = [];
      wrap.querySelectorAll<HTMLElement>('section.unit[id]').forEach((el) => {
        const color = unitColorMap.get(el.id);
        if (!color) return;
        const r = el.getBoundingClientRect();
        const yStart = Math.round((r.top - wrapRect.top) * 10) / 10;
        const yEnd = Math.round((r.bottom - wrapRect.top) * 10) / 10;
        if (yEnd > yStart) measuredUnits.push({ id: el.id, yStart, yEnd, color });
      });

      const pathEndEl = isLastBand ? wrap.querySelector<HTMLElement>('.path-end') : null;
      const riverTerminusY = pathEndEl
        ? Math.round((pathEndEl.getBoundingClientRect().top - wrapRect.top - 22) * 10) / 10
        : undefined;

      setMetrics((prev) => {
        if (
          prev.width === width &&
          prev.height === height &&
          prev.riverTerminusY === riverTerminusY &&
          prev.nodes.length === measuredNodes.length &&
          prev.seps.length === measuredSeps.length &&
          prev.units.length === measuredUnits.length &&
          prev.nodes.every((pn, idx) => pn.id === measuredNodes[idx]?.id && pn.x === measuredNodes[idx]?.x && pn.y === measuredNodes[idx]?.y && pn.done === measuredNodes[idx]?.done) &&
          prev.seps.every((ps, idx) => ps.id === measuredSeps[idx]?.id && ps.x === measuredSeps[idx]?.x && ps.y === measuredSeps[idx]?.y && ps.crossingY === measuredSeps[idx]?.crossingY) &&
          prev.units.every((pu, idx) => pu.id === measuredUnits[idx]?.id && pu.yStart === measuredUnits[idx]?.yStart && pu.yEnd === measuredUnits[idx]?.yEnd)
        ) {
          return prev;
        }
        return { width, height, nodes: measuredNodes, seps: measuredSeps, units: measuredUnits, ...(riverTerminusY !== undefined ? { riverTerminusY } : {}) };
      });
    };

    measure();
    let alive = true;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => { if (alive) measure(); });
    }
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      alive = false;
      window.removeEventListener('resize', measure);
    };
  }, [band.entries, castPlans, isLastBand, lang, overlays, t]);

  const crossTrailSegments = useMemo(() => {
    if (metrics.width <= 0 || metrics.height <= 0 || metrics.nodes.length === 0) return [];
    const segs: Array<{ key: string; d: string; done: boolean; active: boolean; toId: string; yMin: number; yMax: number; isBridge?: boolean }> = [];
    const midX = Math.round((metrics.width / 2) * 10) / 10;
    if (!isFirstBand) {
      const first = metrics.nodes[0]!;
      const midY = first.y / 2;
      segs.push({
        key: `lead->${first.id}`,
        d: `M ${midX} 0 C ${midX} ${midY}, ${first.x} ${midY}, ${first.x} ${first.y}`,
        done: first.done,
        active: !first.done && first.id === currentLessonId,
        toId: first.id,
        yMin: 0,
        yMax: first.y + 10,
        isBridge: true,
      });
    }
    for (let i = 0; i < metrics.nodes.length - 1; i++) {
      const a = metrics.nodes[i]!;
      const b = metrics.nodes[i + 1]!;
      const midY = (a.y + b.y) / 2;
      const done = a.done && b.done;
      segs.push({
        key: `${a.id}->${b.id}`,
        d: `M ${a.x} ${a.y} C ${a.x} ${midY}, ${b.x} ${midY}, ${b.x} ${b.y}`,
        done,
        active: !done && (b.id === currentLessonId || (isFirstBand && i === 0 && a.id === currentLessonId && !a.done)),
        toId: b.id,
        yMin: Math.min(a.y, b.y) - 10,
        yMax: Math.max(a.y, b.y) + 10,
      });
    }
    if (!isLastBand || hasTransition) {
      const last = metrics.nodes[metrics.nodes.length - 1]!;
      const midY = (last.y + metrics.height) / 2;
      segs.push({
        key: `${last.id}->tail`,
        d: `M ${last.x} ${last.y} C ${last.x} ${midY}, ${midX} ${midY}, ${midX} ${metrics.height}`,
        done: last.done,
        active: false,
        toId: last.id,
        yMin: last.y - 10,
        yMax: metrics.height,
        isBridge: true,
      });
    }
    return segs;
  }, [metrics, isFirstBand, isLastBand, hasTransition, currentLessonId]);

  let localCursor = 0;
  const firstEntry = band.entries[0]!;
  const firstCourseMeta = locCourseMeta(firstEntry.course, langManifest);

  return (
    <div
      ref={wrapRef}
      className={`jungle-scene${isFirstBand ? '' : ' after-band'}`}
      data-biome={biome}
      data-next-biome={hasTransition ? band.nextBiome! : undefined}
    >
      <SceneErrorBoundary scope="scene" lang={lang}>
        <JungleScene
          courseSlug={firstEntry.course.slug ?? biome}
          biome={biome}
          nextBiome={hasTransition ? band.nextBiome! : null}
          transitionHeight={transitionHeight}
          savannaSeason={biome === 'savanna' ? savannaSeason : undefined}
          savannaSeasonRealDone={biome === 'savanna' ? savannaSeasonRealDone : undefined}
          savannaSeasonActiveId={biome === 'savanna' && savannaSeasonRealDone ? currentLessonId : undefined}
          nodes={metrics.nodes}
          seps={metrics.seps}
          units={metrics.units}
          width={metrics.width}
          height={metrics.height}
          topFade={!isFirstBand}
          startAtCenter={!isFirstBand}
          endAtCenter={hasTransition || !isLastBand}
          naturalHeadwater={isFirstBand}
          terminusY={isLastBand && !hasTransition ? metrics.riverTerminusY : undefined}
        />
      </SceneErrorBoundary>
      <FarRidges biome={biome} />
      {crossTrailSegments.length > 0 && (
        <svg
          className="path-cross-trail"
          viewBox={`0 0 ${metrics.width} ${metrics.height}`}
          width={metrics.width}
          height={metrics.height}
          aria-hidden="true"
        >
          {sprouting.size > 0 && (
            <defs>
              {crossTrailSegments.map((seg, idx) => {
                const plan = sprouting.get(seg.toId);
                if (!plan) return null;
                const h = Math.max(20, seg.yMax - seg.yMin);
                return (
                  <mask key={seg.key} id={`trail-reveal-${band.key}-${idx}`} maskUnits="userSpaceOnUse" x={0} y={0} width={metrics.width} height={metrics.height}>
                    <rect className="trail-reveal-rect" x={0} y={seg.yMin} width={metrics.width} height={h} fill="#fff" style={{ ['--trail-delay' as string]: `${plan.trailDelayMs}ms` }} />
                  </mask>
                );
              })}
            </defs>
          )}
          {crossTrailSegments.map((seg, idx) => {
            const plan = seg.isBridge ? undefined : sprouting.get(seg.toId);
            const maskUrl = plan ? `url(#trail-reveal-${band.key}-${idx})` : undefined;
            const activeSuffix = seg.active ? ' is-active' : '';
            const bedClass = seg.done
              ? 'trail-seg-bed done'
              : seg.isBridge
                ? `trail-seg-bed bridge${activeSuffix}`
                : `trail-seg-bed${activeSuffix}`;
            const segClass = seg.done
              ? 'trail-seg done'
              : seg.isBridge
                ? `trail-seg bridge${activeSuffix}`
                : `trail-seg${activeSuffix}`;
            return (
              <Fragment key={seg.key}>
                <path
                  d={seg.d}
                  className={bedClass}
                  mask={maskUrl}
                  aria-hidden="true"
                />
                <path
                  d={seg.d}
                  className={segClass}
                  mask={maskUrl}
                  data-trail-revealing={plan ? '1' : undefined}
                />
              </Fragment>
            );
          })}
        </svg>
      )}
      {!isFirstBand && (
        <header className="section-landmark" data-section-slug={firstEntry.course.slug} style={{ ['--unit' as string]: firstEntry.theme?.accent ?? unitColor(firstEntry.courseIndex, 0) }}>
          <span className="section-landmark-kicker">{t('modules.n', { n: firstEntry.courseIndex + 1 })}</span>
          <h2 className="section-landmark-title" {...(lang !== 'ru' && !firstCourseMeta.translated ? { lang: 'ru' } : {})}>
            {firstCourseMeta.text.title}
          </h2>
        </header>
      )}
      {band.entries.map((entry, bi) => {
        const before = localCursor;
        localCursor += entry.nodes.length;
        const color = entry.theme?.accent ?? unitColor(entry.courseIndex, entry.unitIndex);
        const plan = castPlans[bi]!;
        const ov = overlays[entry.course.slug] ?? null;
        const prevEntry = bi > 0 ? band.entries[bi - 1] : undefined;
        const startsNewCourse = prevEntry !== undefined && prevEntry.course.slug !== entry.course.slug;
        const courseMeta = startsNewCourse ? locCourseMeta(entry.course, langManifest) : null;
        const boundaryHasFord =
          bi > 0 &&
          before > 0 &&
          entry.nodes.length > 0 &&
          (offsetFor(before - 1) >= 0) !== (offsetFor(before) >= 0);
        const unitTitleLoc = locUnitTitle(entry.unit, ov);

        return (
          <section
            key={entry.unit.id}
            id={entry.unit.id}
            className="unit"
            data-course-slug={entry.course.slug}
            style={{ ['--unit' as string]: color }}
          >
            {bi > 0 && startsNewCourse && courseMeta ? (
              <div className={`unit-sep is-section-break${boundaryHasFord ? ' has-ford' : ''}`} data-jungle-sep={entry.unit.id}>
                <div className="section-landmark inline">
                  <span className="section-landmark-kicker">{t('modules.n', { n: entry.courseIndex + 1 })}</span>
                  <h2 className="section-landmark-title" {...(lang !== 'ru' && !courseMeta.translated ? { lang: 'ru' } : {})}>
                    {courseMeta.text.title}
                  </h2>
                </div>
              </div>
            ) : bi > 0 && (
              <div className={`unit-sep${boundaryHasFord ? ' has-ford' : ''}`} data-jungle-sep={entry.unit.id}>
                <h2 className="unit-sep-pill" {...(lang !== 'ru' && !unitTitleLoc.translated ? { lang: 'ru' } : {})}>
                  <span className="unit-sep-dot" aria-hidden="true" />
                  <span>{stripStagePrefix(unitTitleLoc.text)}</span>
                </h2>
              </div>
            )}
            <div className="path">
              {(() => {
                const entryDone = entry.nodes.length > 0 && entry.nodes.every((n) => n.done);
                return entry.nodes.map((n, i) => {
                  const off = offsetFor(before + i);
                  const obstacle = (PATH_OBSTACLES as Record<string, ObstacleKind | undefined>)[n.id];
                  const obsOffset = obstacle
                    ? Math.round((off + (i + 1 < entry.nodes.length ? offsetFor(before + i + 1) : off)) / 2)
                    : 0;
                  return renderPathNode({
                    entry,
                    n,
                    i,
                    off,
                    hasBiome: true,
                    biomeName: entryDone ? 'jungle' : biome,
                    bandBiome: biome,
                    nodeCast: plan.nodes[i],
                    isFirstGlobalNode: entry.nodeStartIndex + i === 0,
                    p,
                    lang,
                    t,
                    ov,
                    open,
                    setOpen,
                    currentLessonId,
                    bolusPlacement,
                    jumpState,
                    bolusPhase,
                    bolusMoverRef,
                    sprouting,
                    seenOnEnter,
                    obsOffset,
                  });
                });
              })()}
            </div>
          </section>
        );
      })}
      {hasTransition && (
        <div className="biome-transition-spacer" style={{ height: transitionHeight }} aria-hidden="true" />
      )}
      {isLastBand && (
        <div className="path-end center">
          <PathCharacter role="reader" side="left" attitude="sit" variant="end" biome={biome} phase={11} />
          <p className="mut small">{t('path.end')}</p>
        </div>
      )}
    </div>
  );
}

/** Нейтральная полоса для разделов без `theme.json` или с собственной картинкой/цветом. */
function NeutralBandView({
  band,
  isFirstBand,
  isLastBand,
  p,
  lang,
  t,
  overlays,
  langManifest,
  open,
  setOpen,
  currentLessonId,
  bolusPlacement,
  jumpState,
  bolusPhase,
  bolusMoverRef,
  sprouting,
  seenOnEnter,
}: SharedBandProps) {
  const firstEntry = band.entries[0]!;
  const firstCourseMeta = locCourseMeta(firstEntry.course, langManifest);
  const ovFirst = overlays[firstEntry.course.slug] ?? null;
  const bgImageUrl = resolveThemeImageUrl(band.theme?.backgroundImage, import.meta.env.BASE_URL);
  const style: React.CSSProperties = {
    ...(band.theme?.backgroundColor ? { ['--section-bg' as string]: band.theme.backgroundColor } : {}),
    ...(band.theme?.accent ? { ['--section-accent-band' as string]: band.theme.accent } : {}),
    ...(band.theme?.backgroundPosition ? { ['--section-bg-pos' as string]: band.theme.backgroundPosition } : {}),
  };

  const castPlans = useMemo(() => {
    let cursor = 0;
    return planPathCast(
      band.entries.map((entry) => {
        const currentNodeIndex = entry.nodes.findIndex((n) => n.id === currentLessonId);
        const waveOffsets = entry.nodes.map((_, i) => waveOffset(cursor + i));
        cursor += entry.nodes.length;
        return { id: entry.unit.id, nodeCount: entry.nodes.length, currentNodeIndex, waveOffsets };
      }),
    );
  }, [band.entries, currentLessonId]);

  let localCursor = 0;

  return (
    <div
      className={`neutral-section-band${isFirstBand ? ' is-first' : ''}${bgImageUrl ? ' has-bg-image' : ''}`}
      data-course-slug={firstEntry.course.slug}
      data-biome="neutral"
      style={style}
    >
      {bgImageUrl && (
        <div
          className="neutral-section-bg"
          aria-hidden="true"
          style={{ backgroundImage: `url("${bgImageUrl}")` }}
        />
      )}
      <FarRidges biome="neutral" />
      <header className="section-landmark neutral-section-head" data-section-slug={firstEntry.course.slug} style={{ ['--unit' as string]: band.theme?.accent ?? unitColor(firstEntry.courseIndex, 0) }}>
        <span className="section-landmark-kicker">{t('modules.n', { n: firstEntry.courseIndex + 1 })}</span>
        <h2 className="section-landmark-title" {...(lang !== 'ru' && !firstCourseMeta.translated ? { lang: 'ru' } : {})}>
          {firstCourseMeta.text.title}
        </h2>
        {firstCourseMeta.text.subtitle && <p className="neutral-section-sub">{firstCourseMeta.text.subtitle}</p>}
      </header>
      {band.entries.map((entry, bi) => {
        const before = localCursor;
        localCursor += entry.nodes.length;
        const color = entry.theme?.accent ?? unitColor(entry.courseIndex, entry.unitIndex);
        const plan = castPlans[bi]!;
        const ov = overlays[entry.course.slug] ?? null;
        const PAD_TOP = 20;
        const NODE_H = 78;
        const NODE_GAP = 20;
        const CUR_EXTRA = 46;
        const OBS_FLOW_H = 34;
        let accY = PAD_TOP;
        const trailPts = entry.nodes.map((n, i) => {
          if (currentLessonId === n.id) accY += CUR_EXTRA;
          const y = accY + NODE_H / 2;
          accY += NODE_H + NODE_GAP;
          const obs = (PATH_OBSTACLES as Record<string, ObstacleKind | undefined>)[n.id];
          if (obs && (!p.lessons[n.id]?.done || !seenOnEnter.has(n.id))) accY += OBS_FLOW_H + NODE_GAP;
          return { x: 200 + waveOffset(before + i), y, done: n.done };
        });
        const trailH = Math.max(120, accY - NODE_GAP + 20);

        return (
          <section
            key={entry.unit.id}
            id={entry.unit.id}
            className="unit"
            data-course-slug={entry.course.slug}
            style={{ ['--unit' as string]: color }}
          >
            {bi > 0 && (
              <div className={`unit-sep${plan.separator ? ' has-cast' : ''}`}>
                {plan.separator && (
                  <span className={`unit-sep-cast side-${plan.separator.side}`} aria-hidden="true">
                    <PathCharacter
                      role={plan.separator.role}
                      side={plan.separator.side}
                      attitude={plan.separator.attitude}
                      variant="separator"
                      biome="jungle"
                      phase={entry.globalUnitIndex * 5 + 1}
                    />
                  </span>
                )}
                <h2 className="unit-sep-pill" {...(lang !== 'ru' && !locUnitTitle(entry.unit, ovFirst ?? ov).translated ? { lang: 'ru' } : {})}>
                  <span className="unit-sep-dot" aria-hidden="true" />
                  <span>{stripStagePrefix(locUnitTitle(entry.unit, ov).text)}</span>
                </h2>
              </div>
            )}
            <div className="path">
              {trailPts.length > 1 && (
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
              {entry.nodes.map((n, i) => {
                const off = waveOffset(before + i);
                const obstacle = (PATH_OBSTACLES as Record<string, ObstacleKind | undefined>)[n.id];
                const obsOffset = obstacle
                  ? Math.round((off + (i + 1 < entry.nodes.length ? waveOffset(before + i + 1) : off)) / 2)
                  : 0;
                return renderPathNode({
                  entry,
                  n,
                  i,
                  off,
                  hasBiome: false,
                  nodeCast: plan.nodes[i],
                  isFirstGlobalNode: entry.nodeStartIndex + i === 0,
                  p,
                  lang,
                  t,
                  ov,
                  open,
                  setOpen,
                  currentLessonId,
                  bolusPlacement,
                  jumpState,
                  bolusPhase,
                  bolusMoverRef,
                  sprouting,
                  seenOnEnter,
                  obsOffset,
                });
              })}
            </div>
          </section>
        );
      })}
      {isLastBand && (
        <div className="path-end center">
          <PathCharacter role="reader" side="left" attitude="sit" variant="end" biome="jungle" phase={11} />
          <p className="mut small">{t('path.end')}</p>
        </div>
      )}
    </div>
  );
}

/** Экран «Путь»: единый непрерывный маршрут всех опубликованных разделов, уровней и уроков. */
export function PathPage({ slug, unit }: { slug?: string; unit?: string }) {
  const { t, lang } = useT();
  const p = useProgress();
  const pathMode = usePathMode();
  const man = useAsync(loadManifest, []);

  const allSlugsKey = man.state === 'ready' ? man.value.courses.map((c) => c.slug).join('|') : '';
  const allCourses = useAsync(
    async () => {
      if (man.state !== 'ready') return [] as SiteCourse[];
      return Promise.all(man.value.courses.map((mc) => loadCourse(mc.slug)));
    },
    [allSlugsKey],
  );
  const lm = useAsync(() => loadLangManifest(lang), [lang]);
  const allOverlays = useAsync(
    async () => {
      if (man.state !== 'ready' || lang === 'ru') return {} as Record<string, CourseOverlay | null>;
      const pairs = await Promise.all(
        man.value.courses.map(async (mc) => [mc.slug, await loadLangCourse(lang, mc.slug)] as const),
      );
      return Object.fromEntries(pairs);
    },
    [allSlugsKey, lang],
  );

  const [open, setOpen] = useState<string | null>(null);
  const [activeUnitId, setActiveUnitId] = useState<string>('');
  const [picking, setPicking] = useState(false);
  const [seenOnEnter] = useState(() => new Set(clearedSeen));

  useEffect(() => { if (open) window.setTimeout(() => document.getElementById(`pop-${open}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30); }, [open]);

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
  const previewFirstSection = isFirstSectionPreviewEnabled(urlQuery);

  const readyCourses = man.state === 'ready' && allCourses.state === 'ready' ? allCourses.value : [];
  const model = useMemo(() => buildUnifiedPath(readyCourses, p), [readyCourses, p]);
  const seasonPreviewOverride = parseSeasonPreviewParam(urlQuery);
  const firstSectionSeason = useMemo(
    () => computeFirstSectionSeason(model, urlQuery),
    [model, urlQuery],
  );
  const firstSectionRealDone = useMemo<Readonly<Record<string, boolean>> | undefined>(() => {
    if (seasonPreviewOverride !== undefined) return undefined;
    const first = model.entries.find((e) => e.globalUnitIndex === 0);
    if (!first) return undefined;
    const map: Record<string, boolean> = {};
    for (const n of first.nodes) map[n.id] = n.done;
    return map;
  }, [model, seasonPreviewOverride]);
  const visualModel = useMemo(
    () => applyFirstSectionVisualPreview(model, previewFirstSection),
    [model, previewFirstSection],
  );
  const bands = useMemo(() => mergeAdjacentBiomeBands(visualModel.bands), [visualModel.bands]);
  const overlays = allOverlays.state === 'ready' ? allOverlays.value : {};
  const langManifest = lm.state === 'ready' ? lm.value : null;

  // Плавный скролл к явно запрошенному разделу/уровню (`#/course/:slug?unit=...`) или к текущему уроку.
  const initialScrolledRef = useRef<string>('');
  useEffect(() => {
    if (readyCourses.length === 0) return;
    if (unit) {
      const targetKey = `unit:${unit}`;
      if (initialScrolledRef.current === targetKey) return;
      initialScrolledRef.current = targetKey;
      window.setTimeout(() => document.getElementById(unit)?.scrollIntoView({ block: 'start' }), 40);
      return;
    }
    if (slug) {
      const targetKey = `slug:${slug}`;
      if (initialScrolledRef.current === targetKey) return;
      const targetCourse = readyCourses.find((c) => c.slug === slug);
      const firstUnit = targetCourse?.units[0];
      if (firstUnit) {
        initialScrolledRef.current = targetKey;
        window.setTimeout(() => document.getElementById(firstUnit.id)?.scrollIntoView({ block: 'start' }), 40);
      }
      return;
    }
    if (initialScrolledRef.current) return;
    initialScrolledRef.current = 'home';
    for (const c of readyCourses) {
      const { next } = unlockedLessons(c, (id) => !!getProgress().lessons[id]?.done);
      if (next) {
        const ui = c.units.findIndex((u) => u.lessons.some((l) => l.id === next));
        const isFirstOverall = c === readyCourses[0] && ui === 0;
        if (!isFirstOverall && ui >= 0) {
          document.getElementById(c.units[ui]!.id)?.scrollIntoView({ block: 'start' });
        }
        break;
      }
    }
  }, [readyCourses, slug, unit]);

  const [jumpState, setJumpState] = useState<{ fromId: string; toId: string; key: string } | null>(null);
  const [bolusPhase, setBolusPhase] = useState<BolusPhase>('idle');
  const [sprouting, setSprouting] = useState<Map<string, NodeSproutPlan>>(() => new Map());
  const pathRootRef = useRef<HTMLDivElement | null>(null);
  const bolusMoverRef = useRef<HTMLSpanElement | null>(null);
  const resolvedBolusKeyRef = useRef<string>('');
  const completedJumpKeyRef = useRef<string | null>(null);
  const prevProgressRef = useRef<P | null>(null);
  const sproutTimerRef = useRef<number | null>(null);

  // Активный уровень — последний, чьё начало уже ушло под верхнюю плашку.
  useEffect(() => {
    if (model.entries.length === 0) return;
    return attachActiveUnitTracker((id) => {
      setActiveUnitId((prev) => (prev === id ? prev : id));
    });
  }, [model.entries.length]);

  const activeEntry = useMemo(
    () => model.entries.find((e) => e.unit.id === activeUnitId) ?? model.entries[0],
    [model.entries, activeUnitId],
  );
  const activeColor = activeEntry ? (activeEntry.theme?.accent ?? unitColor(activeEntry.courseIndex, activeEntry.unitIndex)) : undefined;

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (pathMode === 'classic' && activeColor) {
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
  }, [activeColor, pathMode]);

  const bolusPlacement = useMemo(() => getBolusPlacement(model.nodes), [model.nodes]);
  const currentLessonId = useMemo(() => getCurrentLessonId(model.nodes), [model.nodes]);

  useEffect(() => {
    if (model.nodes.length === 0) return;
    const key = `${UNIFIED_BOLUS_KEY}:${bolusPlacement.anchorId}`;
    if (resolvedBolusKeyRef.current === key) return;
    resolvedBolusKeyRef.current = key;

    let storage: Storage | null = null;
    try {
      storage = typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
      storage = null;
    }
    const map = loadBolusAnchors(storage);
    const decision = resolveBolusTransition(model.nodes, map[UNIFIED_BOLUS_KEY], bolusPlacement);

    if (map[UNIFIED_BOLUS_KEY] !== decision.nextStoredAnchor) {
      saveBolusAnchors({ ...map, [UNIFIED_BOLUS_KEY]: decision.nextStoredAnchor }, storage);
    }

    if (decision.jump) setJumpState({ ...decision.jump, key });
  }, [model.nodes, bolusPlacement]);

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

  useLayoutEffect(() => {
    if (!jumpState) return;
    if (completedJumpKeyRef.current === jumpState.key) {
      setBolusPhase('idle');
      setJumpState(null);
      return;
    }

    const root = pathRootRef.current;
    const mover = bolusMoverRef.current;
    if (!root || !mover) return;

    const resetDone = () => {
      mover.style.transform = '';
      completedJumpKeyRef.current = jumpState.key;
      setBolusPhase('idle');
      setJumpState(null);
    };

    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      resetDone();
      return;
    }

    const measureDelta = () => {
      const fromEl =
        jumpState.fromId === BOLUS_START_ID
          ? root.querySelector<HTMLElement>('[data-bolus-start="1"]')
          : root.querySelector<HTMLElement>(`[data-bolus-node="${CSS.escape(jumpState.fromId)}"]`);
      const toEl = root.querySelector<HTMLElement>(`[data-bolus-node="${CSS.escape(jumpState.toId)}"]`);
      if (!fromEl || !toEl) return null;
      const fromRect = fromEl.getBoundingClientRect();
      const toRect = toEl.getBoundingClientRect();
      return { dx: fromRect.left - toRect.left, dy: fromRect.top - toRect.top };
    };

    const initial = measureDelta();
    if (!initial || Math.hypot(initial.dx, initial.dy) < 4 || typeof mover.animate !== 'function') {
      resetDone();
      return;
    }

    // 1. Park Bolus calmly on the previous node before first paint.
    mover.style.transform = `translate(${initial.dx}px, ${initial.dy}px)`;
    setBolusPhase('hold');

    let anim: Animation | null = null;
    let cancelled = false;
    const timers: number[] = [];
    const { holdMs, prepMs, airMs, landMs } = BOLUS_HOP_TIMING;
    const activeMs = prepMs + airMs + landMs;

    // 2. Wait ~1.5s, then play anticipation -> arc -> soft landing -> recovery.
    timers.push(window.setTimeout(() => {
      if (cancelled) return;
      const live = measureDelta() ?? initial;
      const steps = buildHopSequenceKeyframes(live.dx, live.dy).map((k) => ({
        offset: k.offset,
        transform: `translate(${k.x}px, ${k.y}px) scale(${k.scaleX}, ${k.scaleY}) rotate(${k.rotateDeg}deg)`,
      }));

      setBolusPhase('prep');
      anim = mover.animate(steps, {
        duration: activeMs,
        easing: 'linear',
        fill: 'forwards',
      });
      mover.style.transform = '';

      timers.push(window.setTimeout(() => {
        if (!cancelled) setBolusPhase('air');
      }, prepMs));

      timers.push(window.setTimeout(() => {
        if (!cancelled) setBolusPhase('land');
      }, prepMs + airMs));

      const finish = () => {
        if (cancelled) return;
        anim?.cancel();
        resetDone();
      };
      anim.onfinish = finish;
      anim.oncancel = () => {
        if (!cancelled) mover.style.transform = '';
      };
    }, holdMs));

    return () => {
      cancelled = true;
      for (const id of timers) window.clearTimeout(id);
      if (anim) anim.cancel();
      mover.style.transform = '';
    };
  }, [jumpState]);

  const handleJumpToSection = (targetSlug: string) => {
    const targetCourse = readyCourses.find((c) => c.slug === targetSlug);
    const firstUnit = targetCourse?.units[0];
    if (!firstUnit) return;
    initialScrolledRef.current = `slug:${targetSlug}`;
    document.getElementById(firstUnit.id)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  if (man.state === 'loading' || allCourses.state === 'loading') return <Page><Loading /></Page>;
  if (man.state === 'error') return <Page><ErrorBox message={man.message} /></Page>;
  if (allCourses.state === 'error') return <Page><ErrorBox message={allCourses.message} /></Page>;
  if (!activeEntry) return <Page><div className="state">{t('path.end')}</div></Page>;

  if (pathMode === 'world-map') {
    return (
      <WorldMapView
        model={visualModel}
        realModel={model}
        progress={p}
        overlays={overlays}
        langManifest={langManifest}
        currentLessonId={currentLessonId}
        pathMode={pathMode}
        onChangeMode={setPathMode}
        focusUnitId={unit}
        focusCourseSlug={slug}
      />
    );
  }

  const activeOv = overlays[activeEntry.course.slug] ?? null;
  const activeUt = locUnitTitle(activeEntry.unit, activeOv);
  const activeCourseMeta = locCourseMeta(activeEntry.course, langManifest);
  const activeTitle = activeCourseMeta.text.title;

  return (
    <div ref={pathRootRef} onClick={() => setOpen(null)}>
      <h1 className="sr-only">{activeTitle}</h1>
      <div className="banner-overlay">
        <div className="banner" style={{ ['--unit' as string]: activeColor }}>
          <button type="button" className="banner-main" onClick={() => setPicking(true)} aria-haspopup="dialog" title={t('modules.open')}>
            <span className="banner-copy">
              <span className="banner-kicker" {...(lang !== 'ru' && !activeCourseMeta.translated ? { lang: 'ru' } : {})}>
                {activeTitle} · {t('path.section', { n: activeEntry.unitIndex + 1 })}
              </span>
              <span className="bh" {...(lang !== 'ru' && !activeUt.translated ? { lang: 'ru' } : {})}>{stripStagePrefix(activeUt.text)}</span>
            </span>
            <IconChevronDown size={16} />
          </button>
          <div className="banner-actions">
            <PathModeToggle mode={pathMode} onChange={setPathMode} />
            <a className="banner-guide" href={href.guide(activeEntry.course.slug, activeEntry.unit.id)} title={t('path.guidebook')} aria-label={t('path.guidebook')}>
              <IconGuidebook size={18} />
              <span className="banner-guide-lbl">{t('path.guidebook')}</span>
            </a>
          </div>
        </div>
      </div>
      {picking && (
        <ModulePicker
          courses={man.value.courses}
          current={activeEntry.course.slug}
          onClose={() => setPicking(false)}
          onSelect={handleJumpToSection}
        />
      )}
      {bands.map((band, bi) => {
        const shared: SharedBandProps = {
          band,
          isFirstBand: bi === 0,
          isLastBand: bi === bands.length - 1,
          p,
          lang,
          t,
          overlays,
          langManifest,
          open,
          setOpen,
          currentLessonId,
          bolusPlacement,
          jumpState,
          bolusPhase,
          bolusMoverRef,
          sprouting,
          seenOnEnter,
        };
        const hasFirstSection = band.entries.some((e) => e.globalUnitIndex === 0);
        return band.kind === 'biome'
          ? (
              <BiomeBandView
                key={band.key}
                {...shared}
                savannaSeason={hasFirstSection ? firstSectionSeason : undefined}
                savannaSeasonRealDone={hasFirstSection ? firstSectionRealDone : undefined}
              />
            )
          : <NeutralBandView key={band.key} {...shared} />;
      })}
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
                          {card.images && card.images.length > 0 && (
                            <div className="cardpics-wrap">
                              <div className="cardpics">
                                {card.images.map((pic) => (
                                  <figure key={pic.file}>
                                    <img src={`${import.meta.env.BASE_URL}${pic.file}`} alt={pic.caption} width={800} height={597} />
                                    <figcaption>{pic.caption}</figcaption>
                                  </figure>
                                ))}
                              </div>
                              <p className="cardpics-note">{t('lesson.aiDrawings')}</p>
                            </div>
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
