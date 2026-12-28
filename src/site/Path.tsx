import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CourseOverlay, SiteCourse, SiteLesson } from '../content-model/siteData';
import { attachActiveUnitTracker, readActiveUnitIdFromDom } from './activeUnit';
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
import { loadCourseOverlays, loadManifestCourses, useAsync, type loadLangManifest } from './data';
import { IconBook, IconCheck, IconStar, IconTrophy, Stars5 } from './icons';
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
import { PathBanner } from './PathBanner';
import { PathCharacter } from './PathCharacters';
import { SavannaNodeArt, resolveSavannaNodeState, resolveSavannaNodeVariant } from './SavannaNodeArt';
import { planPathCast, tagOnRightForNode } from './pathCast';
import { clearedSeen, PATH_OBSTACLES, type ObstacleKind } from './pathObstacles';
import { unitColor } from './header';
import {
  buildBandBoundaries,
  buildBandChunks,
  buildUnitToChunkMap,
  measureBandChunks,
  resolveTrailChunkMeta,
} from './bandChunks';
import { ModulePicker } from './ModulePicker';
import type { SceneWindowRegistry } from './sceneWindowRegistry';
import { computeUnitScrollTop } from './sectionJump';
import { useSectionJump } from './useSectionJump';
import { useT } from './i18n';
import { href, REVIEW_PREFIX, unlockedLessons } from './logic';
import { displayLessonTitle, locCourseMeta, locUnitTitle, stripStagePrefix } from './localize';
import { getProgress, useProgress } from './state';
import { type Progress as P } from './store';
import { ErrorBox, Loading, Page } from './ui';

import { BiomeBlockView } from './BiomeBlockView';
import {
  buildBiomeBlockSpec,
  isBiomeBlockPilotEnabled,
  isPilotBlockUnitId,
  resolveActivePilotBlockId,
} from './biomeBlock';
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

/** Сквозная волна по всему курсу: влево — вправо — влево, без сброса в начале раздела. */
const waveOffset = (n: number) => Math.round(Math.sin((n * Math.PI) / 3) * 72);
export { REVIEW_PREFIX };
const UNIFIED_BOLUS_KEY = '__unified__';
const UNIFIED_TRANSITION_HEIGHT = 220;
const REVIEW_MIN = 3;
const EMPTY_OVERLAYS: Readonly<Record<string, CourseOverlay | null>> = {};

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
  overlays: Readonly<Record<string, CourseOverlay | null>>;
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

interface CrossTrailSegment {
  key: string;
  d: string;
  done: boolean;
  active: boolean;
  toId: string;
  yMin: number;
  yMax: number;
  isBridge?: boolean;
  chunkId: string | null;
  crossesBoundary: boolean;
}

const CrossTrailSvg = memo(function CrossTrailSvg({
  bandKey,
  width,
  height,
  segments,
  sprouting,
}: {
  bandKey: string;
  width: number;
  height: number;
  segments: readonly CrossTrailSegment[];
  sprouting: Map<string, NodeSproutPlan>;
}) {
  if (segments.length === 0) return null;
  return (
    <svg
      className="path-cross-trail"
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      aria-hidden="true"
    >
      {sprouting.size > 0 && (
        <defs>
          {segments.map((seg, idx) => {
            const plan = sprouting.get(seg.toId);
            if (!plan) return null;
            const h = Math.max(20, seg.yMax - seg.yMin);
            return (
              <mask key={seg.key} id={`trail-reveal-${bandKey}-${idx}`} maskUnits="userSpaceOnUse" x={0} y={0} width={width} height={height}>
                <rect className="trail-reveal-rect" x={0} y={seg.yMin} width={width} height={h} fill="#fff" style={{ ['--trail-delay' as string]: `${plan.trailDelayMs}ms` }} />
              </mask>
            );
          })}
        </defs>
      )}
      {segments.map((seg, idx) => {
        const plan = seg.isBridge ? undefined : sprouting.get(seg.toId);
        const maskUrl = plan ? `url(#trail-reveal-${bandKey}-${idx})` : undefined;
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
              data-chunk-id={seg.chunkId ?? undefined}
              data-chunk-boundary={seg.crossesBoundary ? '1' : undefined}
              aria-hidden="true"
            />
            <path
              d={seg.d}
              className={segClass}
              mask={maskUrl}
              data-chunk-id={seg.chunkId ?? undefined}
              data-chunk-boundary={seg.crossesBoundary ? '1' : undefined}
              data-trail-revealing={plan ? '1' : undefined}
            />
          </Fragment>
        );
      })}
    </svg>
  );
});

const BiomeUnitSection = memo(function BiomeUnitSection({
  entry,
  bi,
  before,
  biome,
  startsNewCourse,
  boundaryHasFord,
  plan,
  ov,
  langManifest,
  p,
  lang,
  t,
  open,
  setOpen,
  currentLessonId,
  bolusPlacement,
  jumpState,
  bolusPhase,
  bolusMoverRef,
  sprouting,
  seenOnEnter,
}: {
  entry: UnifiedUnitEntry;
  bi: number;
  before: number;
  biome: 'savanna' | 'jungle';
  startsNewCourse: boolean;
  boundaryHasFord: boolean;
  plan: ReturnType<typeof planPathCast>[number];
  ov: CourseOverlay | null;
  langManifest: Awaited<ReturnType<typeof loadLangManifest>> | null;
  p: P;
  lang: 'ru' | 'en';
  t: ReturnType<typeof useT>['t'];
  open: string | null;
  setOpen: (id: string | null) => void;
  currentLessonId: string | undefined;
  bolusPlacement: ReturnType<typeof getBolusPlacement>;
  jumpState: { fromId: string; toId: string; key: string } | null;
  bolusPhase: BolusPhase;
  bolusMoverRef: React.MutableRefObject<HTMLSpanElement | null>;
  sprouting: Map<string, NodeSproutPlan>;
  seenOnEnter: Set<string>;
}) {
  const offsetFor = (n: number) => (biome === 'savanna' ? savannaWaveOffset(n) : module1WaveOffset(n));
  const color = entry.theme?.accent ?? unitColor(entry.courseIndex, entry.unitIndex);
  const courseMeta = startsNewCourse ? locCourseMeta(entry.course, langManifest) : null;
  const unitTitleLoc = locUnitTitle(entry.unit, ov);
  const unitHasOpen = Boolean(open);
  const entryDone = entry.nodes.length > 0 && entry.nodes.every((n) => n.done);

  return (
    <section
      id={entry.unit.id}
      className={`unit${unitHasOpen ? ' has-open-pop' : ''}`}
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
        {entry.nodes.map((n, i) => {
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
        })}
      </div>
    </section>
  );
});

/** Биомная полоса (саванна или джунгли): река, берега, мосты/брод, декор и плавный переход к следующему биому. */
const BiomeBandView = memo(function BiomeBandView({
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
  prewarmScrollY,
  sceneWindowRegistry,
}: SharedBandProps & {
  savannaSeason?: number;
  savannaSeasonRealDone?: Readonly<Record<string, boolean>>;
  prewarmScrollY?: number | null;
  sceneWindowRegistry?: SceneWindowRegistry;
}) {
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

      const entryByUnitId = new Map(band.entries.map((e) => [e.unit.id, e]));
      const measuredUnits: JungleUnitBand[] = [];
      wrap.querySelectorAll<HTMLElement>('section.unit[id]').forEach((el) => {
        const color = unitColorMap.get(el.id);
        if (!color) return;
        const r = el.getBoundingClientRect();
        const yStart = Math.round((r.top - wrapRect.top) * 10) / 10;
        const yEnd = Math.round((r.bottom - wrapRect.top) * 10) / 10;
        const entryMeta = entryByUnitId.get(el.id);
        if (yEnd > yStart) {
          measuredUnits.push({
            id: el.id,
            yStart,
            yEnd,
            color,
            ...(entryMeta ? { courseSlug: entryMeta.course.slug } : {}),
            ...(entryMeta?.biome ? { biome: entryMeta.biome } : {}),
          });
        }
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

  const bandChunks = useMemo(
    () => band.chunks ?? buildBandChunks(band.entries),
    [band.chunks, band.entries],
  );
  const bandBoundaries = useMemo(
    () => band.boundaries ?? buildBandBoundaries(bandChunks),
    [band.boundaries, bandChunks],
  );
  const unitToChunk = useMemo(() => buildUnitToChunkMap(bandChunks), [bandChunks]);
  const measuredChunks = useMemo(
    () => measureBandChunks(bandChunks, metrics.units),
    [bandChunks, metrics.units],
  );

  const crossTrailSegments = useMemo(() => {
    if (metrics.width <= 0 || metrics.height <= 0 || metrics.nodes.length === 0) return [];
    const nodeUnitById = new Map<string, string>();
    for (const entry of band.entries) {
      for (const n of entry.nodes) nodeUnitById.set(n.id, entry.unit.id);
    }
    const segs: Array<{
      key: string;
      d: string;
      done: boolean;
      active: boolean;
      toId: string;
      yMin: number;
      yMax: number;
      isBridge?: boolean;
      chunkId: string | null;
      crossesBoundary: boolean;
    }> = [];
    const midX = Math.round((metrics.width / 2) * 10) / 10;
    if (!isFirstBand) {
      const first = metrics.nodes[0]!;
      const firstChunkId = unitToChunk.get(nodeUnitById.get(first.id) ?? '') ?? null;
      const meta = resolveTrailChunkMeta(null, firstChunkId, true);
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
        chunkId: meta.chunkId,
        crossesBoundary: meta.crossesBoundary,
      });
    }
    for (let i = 0; i < metrics.nodes.length - 1; i++) {
      const a = metrics.nodes[i]!;
      const b = metrics.nodes[i + 1]!;
      const fromChunkId = unitToChunk.get(nodeUnitById.get(a.id) ?? '') ?? null;
      const toChunkId = unitToChunk.get(nodeUnitById.get(b.id) ?? '') ?? null;
      const meta = resolveTrailChunkMeta(fromChunkId, toChunkId, false);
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
        chunkId: meta.chunkId,
        crossesBoundary: meta.crossesBoundary,
      });
    }
    if (!isLastBand || hasTransition) {
      const last = metrics.nodes[metrics.nodes.length - 1]!;
      const lastChunkId = unitToChunk.get(nodeUnitById.get(last.id) ?? '') ?? null;
      const meta = resolveTrailChunkMeta(lastChunkId, null, true);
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
        chunkId: meta.chunkId,
        crossesBoundary: meta.crossesBoundary,
      });
    }
    return segs;
  }, [metrics, band.entries, unitToChunk, isFirstBand, isLastBand, hasTransition, currentLessonId]);

  const openUnitId = useMemo(() => {
    if (!open) return null;
    for (const entry of band.entries) {
      if (entry.nodes.some((n) => n.id === open)) return entry.unit.id;
    }
    return null;
  }, [open, band.entries]);

  let localCursor = 0;
  const firstEntry = band.entries[0];
  if (!firstEntry) return null;
  const firstCourseMeta = locCourseMeta(firstEntry.course, langManifest);
  const bandHasOpen = Boolean(openUnitId);

  return (
    <div
      ref={wrapRef}
      className={`jungle-scene${isFirstBand ? '' : ' after-band'}${bandHasOpen ? ' has-open-pop' : ''}`}
      data-biome={biome}
      data-next-biome={hasTransition ? band.nextBiome! : undefined}
      data-chunk-count={bandChunks.length}
      data-boundary-count={bandBoundaries.length}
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
          prewarmScrollY={prewarmScrollY}
          sceneWindowId={band.key}
          sceneWindowRegistry={sceneWindowRegistry}
          sceneWindowChunks={measuredChunks}
          sceneWindowBoundaries={bandBoundaries}
        />
      </SceneErrorBoundary>
      <FarRidges biome={biome} />
      <CrossTrailSvg
        bandKey={band.key}
        width={metrics.width}
        height={metrics.height}
        segments={crossTrailSegments}
        sprouting={sprouting}
      />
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
        const plan = castPlans[bi]!;
        const ov = overlays[entry.course.slug] ?? null;
        const prevEntry = bi > 0 ? band.entries[bi - 1] : undefined;
        const startsNewCourse = prevEntry !== undefined && prevEntry.course.slug !== entry.course.slug;
        const boundaryHasFord =
          bi > 0 &&
          before > 0 &&
          entry.nodes.length > 0 &&
          (offsetFor(before - 1) >= 0) !== (offsetFor(before) >= 0);

        return (
          <BiomeUnitSection
            key={entry.unit.id}
            entry={entry}
            bi={bi}
            before={before}
            biome={biome}
            startsNewCourse={startsNewCourse}
            boundaryHasFord={boundaryHasFord}
            plan={plan}
            ov={ov}
            langManifest={langManifest}
            p={p}
            lang={lang}
            t={t}
            open={openUnitId === entry.unit.id ? open : null}
            setOpen={setOpen}
            currentLessonId={currentLessonId}
            bolusPlacement={bolusPlacement}
            jumpState={jumpState}
            bolusPhase={bolusPhase}
            bolusMoverRef={bolusMoverRef}
            sprouting={sprouting}
            seenOnEnter={seenOnEnter}
          />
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
});

/** Нейтральная полоса для разделов без `theme.json` или с собственной картинкой/цветом. */
const NeutralBandView = memo(function NeutralBandView({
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
  const firstEntry = band.entries[0];
  const firstCourseMeta = firstEntry ? locCourseMeta(firstEntry.course, langManifest) : null;
  const ovFirst = firstEntry ? (overlays[firstEntry.course.slug] ?? null) : null;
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
  if (!firstEntry || !firstCourseMeta) return null;
  const bandHasOpen = Boolean(open && band.entries.some((entry) => entry.nodes.some((n) => n.id === open)));

  return (
    <div
      className={`neutral-section-band${isFirstBand ? ' is-first' : ''}${bgImageUrl ? ' has-bg-image' : ''}${bandHasOpen ? ' has-open-pop' : ''}`}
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
        const unitHasOpen = Boolean(open && entry.nodes.some((n) => n.id === open));

        return (
          <section
            key={entry.unit.id}
            id={entry.unit.id}
            className={`unit${unitHasOpen ? ' has-open-pop' : ''}`}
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
});

/** Экран «Путь»: единый непрерывный маршрут всех опубликованных разделов, уровней и уроков. */
export function PathPage({ slug, unit }: { slug?: string; unit?: string }) {
  const { t: rawT, lang } = useT();
  const tRef = useRef(rawT);
  tRef.current = rawT;
  const t = useMemo<typeof rawT>(() => (key, params) => tRef.current(key, params), [lang]);
  const p = useProgress();
  const bundle = useAsync(loadManifestCourses, []);
  const langData = useAsync(() => loadCourseOverlays(lang), [lang]);
  const hasLoadedOnceRef = useRef(false);

  const [open, setOpen] = useState<string | null>(null);
  const [activeUnitId, setActiveUnitId] = useState<string>('');
  const [picking, setPicking] = useState(false);
  const [seenOnEnter] = useState(() => new Set(clearedSeen));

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
  const previewFirstSection = isFirstSectionPreviewEnabled(urlQuery);
  const pilotEnabled = isBiomeBlockPilotEnabled(urlQuery);

  const readyCourses = useMemo(
    () => (bundle.state === 'ready' ? bundle.value.courses : []),
    [bundle],
  );
  const model = useMemo(() => buildUnifiedPath(readyCourses, p), [readyCourses, p]);
  const seasonPreviewOverride = parseSeasonPreviewParam(urlQuery);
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
  const activePilotBlockId = useMemo(
    () =>
      resolveActivePilotBlockId({
        entries: model.entries,
        routeSlug: slug,
        routeUnit: unit,
        defaultUnitId: defaultHomeUnitId,
        pilotEnabled,
      }),
    [model.entries, slug, unit, defaultHomeUnitId, pilotEnabled],
  );
  const pilotBlock = useMemo(() => {
    if (!activePilotBlockId) return null;
    const idx = model.entries.findIndex((e) => e.unit.id === activePilotBlockId);
    if (idx < 0) return null;
    const entry = model.entries[idx]!;
    const nextEntry = model.entries[idx + 1] ?? null;
    return {
      entry,
      spec: buildBiomeBlockSpec(entry, nextEntry, entry.globalUnitIndex === 0 ? firstSectionSeason : undefined),
    };
  }, [activePilotBlockId, model.entries, firstSectionSeason]);
  const firstSectionRealDone = useMemo<Readonly<Record<string, boolean>> | undefined>(() => {
    if (pilotBlock || seasonPreviewOverride !== undefined) return undefined;
    const first = model.entries.find((e) => e.globalUnitIndex === 0);
    if (!first) return undefined;
    const map: Record<string, boolean> = {};
    for (const n of first.nodes) map[n.id] = n.done;
    return map;
  }, [pilotBlock, model, seasonPreviewOverride]);
  const visualModel = useMemo(
    () => (pilotBlock ? null : applyFirstSectionVisualPreview(model, previewFirstSection)),
    [pilotBlock, model, previewFirstSection],
  );
  const bands = useMemo(
    () => (visualModel ? mergeAdjacentBiomeBands(visualModel.bands) : []),
    [visualModel],
  );
  const overlays = langData.state === 'ready' ? langData.value.overlays : EMPTY_OVERLAYS;
  const langManifest = langData.state === 'ready' ? langData.value.langManifest : null;

  const [jumpState, setJumpState] = useState<{ fromId: string; toId: string; key: string } | null>(null);
  const [bolusPhase, setBolusPhase] = useState<BolusPhase>('idle');
  const [sprouting, setSprouting] = useState<Map<string, NodeSproutPlan>>(() => new Map());
  const pathRootRef = useRef<HTMLDivElement | null>(null);
  const bolusMoverRef = useRef<HTMLSpanElement | null>(null);
  const resolvedBolusKeyRef = useRef<string>('');
  const completedJumpKeyRef = useRef<string | null>(null);
  const prevProgressRef = useRef<P | null>(null);
  const sproutTimerRef = useRef<number | null>(null);
  const consumedRouteKeyRef = useRef<string>('');
  const routeScrollRafsRef = useRef<number[]>([]);
  const routeScrollGenRef = useRef(0);
  const routeScrollingRef = useRef(false);
  const modelEntriesRef = useRef(model.entries);
  modelEntriesRef.current = model.entries;

  const cancelRouteScroll = useCallback(() => {
    routeScrollGenRef.current += 1;
    routeScrollingRef.current = false;
    for (const id of routeScrollRafsRef.current) {
      window.cancelAnimationFrame(id);
    }
    routeScrollRafsRef.current = [];
  }, []);

  useEffect(() => () => cancelRouteScroll(), [cancelRouteScroll]);

  const handleBeforeJump = useCallback((resolvedUnitId: string) => {
    cancelRouteScroll();
    setOpen(null);
    setActiveUnitId(resolvedUnitId);
    if (!consumedRouteKeyRef.current) {
      consumedRouteKeyRef.current = 'home';
    }
  }, [cancelRouteScroll]);

  const handleJumpSettled = useCallback((resolvedUnitId: string) => {
    setActiveUnitId(resolvedUnitId);
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#/course/')) {
      const entry = modelEntriesRef.current.find((e) => e.unit.id === resolvedUnitId);
      if (entry) {
        consumedRouteKeyRef.current = `unit:${entry.unit.id}`;
        const nextHash = href.course(entry.course.slug, entry.unit.id);
        if (window.location.hash !== nextHash) {
          window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${nextHash}`);
        }
      }
    }
  }, []);

  const handleClosePicker = useCallback(() => {
    setPicking(false);
  }, []);

  const handleOpenPicker = useCallback(() => {
    const liveUnitId = readActiveUnitIdFromDom();
    if (liveUnitId) {
      setActiveUnitId((prev) => (prev === liveUnitId ? prev : liveUnitId));
    }
    setPicking(true);
  }, []);

  const {
    jumping,
    jumpingRef,
    prewarmScrollY,
    sceneWindowRegistry,
    handleJumpToUnit,
    cancelJump,
  } = useSectionJump({
    courses: readyCourses,
    onBeforeJump: handleBeforeJump,
    onJumpSettled: handleJumpSettled,
    onClosePicker: handleClosePicker,
  });

  const handleDismissPicker = useCallback(() => {
    cancelJump();
    setPicking(false);
  }, [cancelJump]);

  const handleClearOpen = useCallback(() => {
    setOpen((prev) => (prev === null ? prev : null));
  }, []);

  // Ожидание готовности DOM и стабилизации разметки целевого `#unitId` через rAF
  // вместо слепого setTimeout(40ms), с паузой activeUnit-трекера на время позиционирования.
  const scheduleScrollToUnit = useCallback(
    (targetUnitId: string) => {
      cancelRouteScroll();
      const gen = routeScrollGenRef.current;
      routeScrollingRef.current = true;
      setActiveUnitId(targetUnitId);

      const MAX_READY_FRAMES = 24;
      let attempts = 0;
      let settledFrames = 0;
      let lastTargetY = Number.NaN;

      const readScrollY = () =>
        window.scrollY || document.documentElement?.scrollTop || document.scrollingElement?.scrollTop || 0;

      const scheduleFrame = (fn: () => void) => {
        const id = window.requestAnimationFrame(() => {
          if (routeScrollGenRef.current !== gen) return;
          fn();
        });
        routeScrollRafsRef.current.push(id);
      };

      const finish = () => {
        if (routeScrollGenRef.current !== gen) return;
        routeScrollingRef.current = false;
        routeScrollRafsRef.current = [];
        setActiveUnitId(targetUnitId);
      };

      const step = () => {
        if (routeScrollGenRef.current !== gen || jumpingRef.current) {
          routeScrollingRef.current = false;
          return;
        }
        attempts += 1;
        if (typeof document !== 'undefined' && document.body.style.overflow === 'hidden') {
          document.body.style.overflow = '';
        }

        const el = document.getElementById(targetUnitId);
        if (!el || el.getBoundingClientRect().height <= 0) {
          if (attempts < MAX_READY_FRAMES) {
            scheduleFrame(step);
          } else {
            finish();
          }
          return;
        }

        const bannerBottom = document.querySelector('.banner')?.getBoundingClientRect().bottom ?? 72;
        const curY = readScrollY();
        const unitDocTop = el.getBoundingClientRect().top + curY;
        const docHeight = document.documentElement?.scrollHeight || document.body?.scrollHeight || 0;
        const viewportHeight = window.innerHeight || 844;
        const targetY = computeUnitScrollTop({
          unitDocTop,
          bannerBottom,
          docHeight,
          viewportHeight,
        });

        if (Math.abs(curY - targetY) > 2) {
          window.scrollTo({ top: targetY, behavior: 'auto' });
        }

        const actualY = readScrollY();
        const layoutStable = Number.isFinite(lastTargetY) && Math.abs(targetY - lastTargetY) <= 2;
        const scrollSettled = Math.abs(actualY - targetY) <= 4;
        lastTargetY = targetY;

        if (layoutStable && scrollSettled) {
          settledFrames += 1;
        } else {
          settledFrames = 0;
        }

        if (settledFrames >= 2 || attempts >= MAX_READY_FRAMES) {
          finish();
          return;
        }
        scheduleFrame(step);
      };

      scheduleFrame(step);
    },
    [cancelRouteScroll, jumpingRef],
  );

  const handleBeforePilotExit = useCallback(
    (targetUnitId: string) => {
      cancelRouteScroll();
      cancelJump();
      const targetIsPilot = pilotEnabled && isPilotBlockUnitId(targetUnitId);
      if (!targetIsPilot) {
        routeScrollingRef.current = true;
      }
      setOpen(null);
      setPicking(false);
      setActiveUnitId(targetUnitId);
      if (typeof document !== 'undefined' && document.body.style.overflow === 'hidden') {
        document.body.style.overflow = '';
      }
    },
    [cancelRouteScroll, cancelJump, pilotEnabled],
  );

  const handleSelectUnit = useCallback(
    (targetSlug: string, targetUnitId: string) => {
      const targetCourse = readyCourses.find((c) => c.slug === targetSlug);
      const resolvedUnitId = targetUnitId || targetCourse?.units[0]?.id || '';
      const targetIsPilot = pilotEnabled && isPilotBlockUnitId(resolvedUnitId);

      if (pilotBlock || targetIsPilot) {
        cancelRouteScroll();
        cancelJump();
        setOpen(null);
        setPicking(false);
        if (typeof document !== 'undefined' && document.body.style.overflow === 'hidden') {
          document.body.style.overflow = '';
        }
        if (pilotBlock && targetIsPilot && pilotBlock.spec.id === resolvedUnitId) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        if (resolvedUnitId) {
          if (!targetIsPilot) {
            routeScrollingRef.current = true;
          }
          setActiveUnitId(resolvedUnitId);
          const nextHash = href.course(targetSlug, resolvedUnitId);
          if (window.location.hash !== nextHash) {
            window.location.hash = nextHash;
          } else if (!targetIsPilot) {
            consumedRouteKeyRef.current = '';
            scheduleScrollToUnit(resolvedUnitId);
          }
        }
        return;
      }

      handleJumpToUnit(targetSlug, targetUnitId);
    },
    [readyCourses, pilotEnabled, pilotBlock, cancelRouteScroll, cancelJump, handleJumpToUnit, scheduleScrollToUnit],
  );

  // Вход в автономный пилотный блок: до отрисовки сбрасываем скролл/overflow и чистим ключ маршрута старой ленты.
  useLayoutEffect(() => {
    if (!pilotBlock) return;
    cancelRouteScroll();
    consumedRouteKeyRef.current = '';
    setOpen(null);
    setPicking(false);
    setActiveUnitId(pilotBlock.spec.id);
    if (typeof document !== 'undefined' && document.body.style.overflow === 'hidden') {
      document.body.style.overflow = '';
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pilotBlock?.spec.id, cancelRouteScroll]);

  // Скролл к явно запрошенному разделу/уровню (`#/course/:slug?unit=...`) или к текущему уроку.
  // Выполняется в useLayoutEffect, чтобы поставить routeScrollingRef до syncDom() в attachActiveUnitTracker.
  useLayoutEffect(() => {
    if (readyCourses.length === 0 || pilotBlock) return;

    if (unit) {
      const targetKey = `unit:${unit}`;
      if (consumedRouteKeyRef.current === targetKey) return;
      consumedRouteKeyRef.current = targetKey;
      scheduleScrollToUnit(unit);
      return cancelRouteScroll;
    }
    if (slug) {
      const targetKey = `slug:${slug}`;
      if (consumedRouteKeyRef.current === targetKey) return;
      const targetCourse = readyCourses.find((c) => c.slug === slug);
      const firstUnit = targetCourse?.units[0];
      if (firstUnit) {
        consumedRouteKeyRef.current = targetKey;
        scheduleScrollToUnit(firstUnit.id);
        return cancelRouteScroll;
      }
      return;
    }
    // Возврат на `#/` после посещения другого раздела/курса сбрасывает прежний ключ маршрута.
    if (consumedRouteKeyRef.current === 'home') return;
    consumedRouteKeyRef.current = 'home';
    for (const c of readyCourses) {
      const { next } = unlockedLessons(c, (id) => !!getProgress().lessons[id]?.done);
      if (next) {
        const ui = c.units.findIndex((u) => u.lessons.some((l) => l.id === next));
        const isFirstOverall = c === readyCourses[0] && ui === 0;
        if (!isFirstOverall && ui >= 0) {
          scheduleScrollToUnit(c.units[ui]!.id);
          return cancelRouteScroll;
        }
        if (isFirstOverall && c.units[0]) {
          setActiveUnitId(c.units[0].id);
        }
        break;
      }
    }
  }, [readyCourses, slug, unit, pilotBlock, scheduleScrollToUnit, cancelRouteScroll]);

  // Активный раздел — последний, чьё начало уже ушло под верхнюю плашку.
  useEffect(() => {
    if (model.entries.length === 0 || pilotBlock) return;
    return attachActiveUnitTracker(
      (id) => {
        if (jumpingRef.current || routeScrollingRef.current) return;
        setActiveUnitId((prev) => (prev === id ? prev : id));
      },
      undefined,
      { isPaused: () => jumpingRef.current || routeScrollingRef.current },
    );
  }, [model.entries.length, pilotBlock, jumpingRef]);

  const activeEntry = useMemo(
    () =>
      pilotBlock
        ? pilotBlock.entry
        : (model.entries.find((e) => e.unit.id === activeUnitId) ?? model.entries[0]),
    [pilotBlock, model.entries, activeUnitId],
  );
  const activeColor = activeEntry ? (activeEntry.theme?.accent ?? unitColor(activeEntry.courseIndex, activeEntry.unitIndex)) : undefined;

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

  const pathInitialReady = bundle.state === 'ready' && (lang === 'ru' || langData.state === 'ready');
  if (pathInitialReady) hasLoadedOnceRef.current = true;
  if (bundle.state === 'loading' || (lang !== 'ru' && langData.state === 'loading' && !hasLoadedOnceRef.current)) {
    return <Page><Loading /></Page>;
  }
  if (bundle.state === 'error') return <Page><ErrorBox message={bundle.message} /></Page>;
  if (!activeEntry) return <Page><div className="state">{t('path.end')}</div></Page>;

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
        onOpenPicker={handleOpenPicker}
        pickerOpen={picking}
      />
      {picking && (
        <ModulePicker
          courses={readyCourses}
          currentCourseSlug={activeEntry.course.slug}
          currentUnitId={activeEntry.unit.id}
          overlays={overlays}
          langManifest={langManifest}
          isJumping={jumping}
          onClose={handleDismissPicker}
          onSelectUnit={handleSelectUnit}
        />
      )}
      {pilotBlock ? (
        <BiomeBlockView
          key={pilotBlock.spec.id}
          spec={pilotBlock.spec}
          entry={pilotBlock.entry}
          p={p}
          lang={lang}
          t={t}
          overlays={overlays}
          open={open}
          setOpen={setOpen}
          currentLessonId={currentLessonId}
          bolusPlacement={bolusPlacement}
          jumpState={jumpState}
          bolusPhase={bolusPhase}
          bolusMoverRef={bolusMoverRef}
          sprouting={sprouting}
          onBeforeExitToUnit={handleBeforePilotExit}
        />
      ) : (
        bands.map((band, bi) => {
          const bandHasOpen = Boolean(open && band.entries.some((entry) => entry.nodes.some((n) => n.id === open)));
          const shared: SharedBandProps = {
            band,
            isFirstBand: bi === 0,
            isLastBand: bi === bands.length - 1,
            p,
            lang,
            t,
            overlays,
            langManifest,
            open: bandHasOpen ? open : null,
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
          return band.kind === 'biome' ? (
            <BiomeBandView
              key={band.key}
              {...shared}
              savannaSeason={hasFirstSection ? firstSectionSeason : undefined}
              savannaSeasonRealDone={hasFirstSection ? firstSectionRealDone : undefined}
              prewarmScrollY={prewarmScrollY}
              sceneWindowRegistry={sceneWindowRegistry}
            />
          ) : (
            <NeutralBandView key={band.key} {...shared} />
          );
        })
      )}
    </div>
  );
}


