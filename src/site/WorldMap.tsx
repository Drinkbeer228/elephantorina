/**
 * Полноценный альтернативный экран «Путь» — интерактивная Карта мира (World Map).
 * Использует те же данные `UnifiedPathModel`, те же ID уроков, прогресс,
 * навигацию к урокам и повторению, что и классический Путь.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CourseOverlay, SiteCourse, SiteLesson } from '../content-model/siteData';
import type { loadLangManifest } from './data';
import { Bolus } from './Bolus';
import { useT } from './i18n';
import { IconBook, IconCheck, IconGuidebook, IconStar, IconTrophy, Stars5 } from './icons';
import { href } from './logic';
import { displayLessonTitle, locCourseMeta, locUnitTitle, stripStagePrefix } from './localize';
import type { PathMode } from './pathMode';
import type { Progress as P } from './store';
import type { UnifiedPathModel } from './unifiedPath';
import { useWorldCamera } from './useWorldCamera';
import { buildWorldMapLayout, type WorldBranch, type WorldNode } from './worldMapLayout';
import { FootprintsInline, StoneFordInline, WoodenBridgeInline, WorldPropSprite } from './WorldMapSprites';

const doneExercisesInUnit = (u: SiteCourse['units'][number], p: P) =>
  u.lessons.reduce((a, l) => a + (p.lessons[l.id]?.done ? l.exercises.length : 0), 0);

const lessonIcon = (l: SiteLesson) => (l.exercises.length ? <IconStar size={22} /> : <IconBook size={22} />);

/** Компактный переключатель «Обычный Путь | Карта мира», общий для обоих вариантов. */
export function PathModeToggle({
  mode,
  onChange,
}: {
  mode: PathMode;
  onChange: (next: PathMode) => void;
}) {
  const { t } = useT();
  return (
    <div className="path-mode-switch" role="group" aria-label={t('path.mode.aria')} data-testid="path-mode-toggle">
      <button
        type="button"
        className={`path-mode-btn${mode === 'classic' ? ' on' : ''}`}
        aria-pressed={mode === 'classic'}
        data-mode-btn="classic"
        onClick={(e) => {
          e.stopPropagation();
          onChange('classic');
        }}
      >
        <span className="path-mode-lbl-full">{t('path.mode.classic')}</span>
        <span className="path-mode-lbl-short">{t('path.mode.classicShort')}</span>
      </button>
      <button
        type="button"
        className={`path-mode-btn${mode === 'world-map' ? ' on' : ''}`}
        aria-pressed={mode === 'world-map'}
        data-mode-btn="world-map"
        onClick={(e) => {
          e.stopPropagation();
          onChange('world-map');
        }}
      >
        <span className="path-mode-lbl-full">{t('path.mode.world')}</span>
        <span className="path-mode-lbl-short">{t('path.mode.worldShort')}</span>
      </button>
    </div>
  );
}

/** Отрисовка линии ветви в зависимости от её выразительного типа. */
function BranchPathSvg({ branch }: { branch: WorldBranch }) {
  const { pathD, style, progress } = branch;
  const active = progress > 0;

  if (style === 'canal') {
    return (
      <g className="wm-branch-path" data-style="canal">
        <path d={pathD} fill="none" stroke="var(--wm-shore-d)" strokeWidth="44" strokeLinecap="round" strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke="var(--wm-shore)" strokeWidth="36" strokeLinecap="round" strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke={active ? 'var(--wm-water-deep)' : 'var(--wm-drybed-cracked)'} strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke={active ? 'var(--wm-water-mid)' : 'var(--wm-trail)'} strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" />
        {active && (
          <path d={pathD} fill="none" stroke="var(--wm-water-foam)" strokeWidth="4.5" strokeLinecap="round" className="wm-canal-flow" />
        )}
      </g>
    );
  }

  if (style === 'bridge') {
    return (
      <g className="wm-branch-path" data-style="bridge">
        <path d={pathD} fill="none" stroke="var(--wm-shadow)" strokeWidth="36" strokeLinecap="round" strokeLinejoin="round" transform="translate(0,5)" />
        <path d={pathD} fill="none" stroke="#6c4b2d" strokeWidth="30" strokeLinecap="round" strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke="#a6784b" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke="#755231" strokeWidth="20" strokeDasharray="3 10" strokeLinecap="butt" />
      </g>
    );
  }

  if (style === 'drybed') {
    return (
      <g className="wm-branch-path" data-style="drybed">
        <path d={pathD} fill="none" stroke="var(--wm-drybed-cracked)" strokeWidth="34" strokeLinecap="round" strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke={active ? 'var(--wm-water-shallow)' : 'var(--wm-savanna-1)'} strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" opacity={active ? 0.85 : 0.92} />
        <path d={pathD} fill="none" stroke={active ? 'var(--wm-water-foam)' : 'var(--wm-trail-dash)'} strokeWidth="3.5" strokeDasharray={active ? '12 10' : '4 10'} strokeLinecap="round" className={active ? 'wm-canal-flow' : undefined} />
      </g>
    );
  }

  if (style === 'ford') {
    return (
      <g className="wm-branch-path" data-style="ford">
        <path d={pathD} fill="none" stroke="var(--wm-shore)" strokeWidth="32" strokeLinecap="round" strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke="var(--wm-water-shallow)" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round" opacity={0.45 + progress * 0.5} />
        <path d={pathD} fill="none" stroke="var(--wm-trail-dash)" strokeWidth="4" strokeDasharray="6 11" strokeLinecap="round" />
      </g>
    );
  }

  if (style === 'forest-track') {
    return (
      <g className="wm-branch-path" data-style="forest-track">
        <path d={pathD} fill="none" stroke="var(--wm-foliage-d)" strokeWidth="34" strokeLinecap="round" strokeLinejoin="round" opacity="0.52" />
        <path d={pathD} fill="none" stroke="var(--wm-shore-d)" strokeWidth="24" strokeLinecap="round" strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke="var(--wm-shore)" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke={active ? 'var(--wm-foliage-hi)' : 'var(--wm-trail-dash)'} strokeWidth="4" strokeDasharray="8 10" strokeLinecap="round" />
      </g>
    );
  }

  // Классическая пунктирная саванная тропа.
  return (
    <g className="wm-branch-path" data-style="trail">
      <path d={pathD} fill="none" stroke="var(--wm-trail)" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" opacity="0.34" />
      <path d={pathD} fill="none" stroke={active ? 'var(--wm-foliage)' : 'var(--wm-trail-dash)'} strokeWidth="5.5" strokeDasharray="10 11" strokeLinecap="round" />
    </g>
  );
}

function oasisStageKey(overallProgress: number): 'world.oasisStage.dry' | 'world.oasisStage.sprout' | 'world.oasisStage.lush' | 'world.oasisStage.full' {
  if (overallProgress >= 0.85) return 'world.oasisStage.full';
  if (overallProgress >= 0.45) return 'world.oasisStage.lush';
  if (overallProgress >= 0.12) return 'world.oasisStage.sprout';
  return 'world.oasisStage.dry';
}

export interface WorldMapViewProps {
  model: UnifiedPathModel;
  realModel: UnifiedPathModel;
  progress: P;
  overlays: Record<string, CourseOverlay | null>;
  langManifest: Awaited<ReturnType<typeof loadLangManifest>> | null;
  currentLessonId: string | undefined;
  pathMode: PathMode;
  onChangeMode: (mode: PathMode) => void;
  focusUnitId?: string;
  focusCourseSlug?: string;
}

export function WorldMapView({
  realModel,
  progress,
  overlays,
  langManifest,
  currentLessonId,
  pathMode,
  onChangeMode,
  focusUnitId,
  focusCourseSlug,
}: WorldMapViewProps) {
  const { t, tp, lang } = useT();
  const model = realModel;
  const layout = useMemo(() => buildWorldMapLayout(model), [model]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [bloomIds, setBloomIds] = useState<Set<string>>(() => new Set());

  // Отслеживаем завершение уроков во время сессии, чтобы показать локальную анимацию без увода камеры.
  const prevDoneRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    const doneNow = new Set(model.nodes.filter((n) => n.done).map((n) => n.id));
    if (prevDoneRef.current) {
      const freshly = [...doneNow].filter((id) => !prevDoneRef.current!.has(id));
      if (freshly.length > 0) {
        setBloomIds(new Set(freshly));
        const timer = window.setTimeout(() => setBloomIds(new Set()), 1500);
        prevDoneRef.current = doneNow;
        return () => window.clearTimeout(timer);
      }
    }
    prevDoneRef.current = doneNow;
  }, [model.nodes]);

  // Начальная цель камеры — текущий урок или первый узел.
  const currentNode = useMemo<WorldNode | null>(() => {
    if (currentLessonId) {
      const hit = layout.nodes.find((n) => n.info.id === currentLessonId);
      if (hit) return hit;
    }
    return layout.nodes.find((n) => !n.info.done) ?? layout.nodes[0] ?? null;
  }, [layout.nodes, currentLessonId]);

  const camera = useWorldCamera({
    worldWidth: layout.width,
    worldHeight: layout.height,
    initialTarget: currentNode ? { x: currentNode.x, y: currentNode.y } : null,
  });

  // Если перешли по прямой ссылке #/course/:slug?unit=..., мягко подводим камеру один раз.
  const handledDeepLinkRef = useRef('');
  useEffect(() => {
    if (!camera.ready) return;
    const key = focusUnitId ? `u:${focusUnitId}` : focusCourseSlug ? `c:${focusCourseSlug}` : '';
    if (!key || handledDeepLinkRef.current === key) return;
    handledDeepLinkRef.current = key;

    if (focusUnitId) {
      const br = layout.branches.find((b) => b.id === focusUnitId);
      if (br && br.nodes[0]) {
        camera.focusPoint(br.nodes[0].x + 120, br.nodes[0].y, undefined, true);
      }
    } else if (focusCourseSlug) {
      const reg = layout.regions.find((r) => r.course.slug === focusCourseSlug);
      if (reg) {
        camera.focusPoint(reg.labelPos.x + 220, reg.labelPos.y + 120, undefined, true);
      }
    }
  }, [camera.ready, focusUnitId, focusCourseSlug, layout.branches, layout.regions, camera]);

  // Клавиатурное управление (стрелки, +, -, Home, Escape).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        setSelectedId(null);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        camera.zoomBy(1.22);
      } else if (e.key === '-') {
        e.preventDefault();
        camera.zoomBy(1 / 1.22);
      } else if (e.key === 'Home' && currentNode) {
        e.preventDefault();
        camera.focusPoint(currentNode.x + 80, currentNode.y, undefined, true);
      } else if (e.key === 'ArrowLeft') {
        camera.panBy(160, 0);
      } else if (e.key === 'ArrowRight') {
        camera.panBy(-160, 0);
      } else if (e.key === 'ArrowUp') {
        camera.panBy(0, 160);
      } else if (e.key === 'ArrowDown') {
        camera.panBy(0, -160);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [camera, currentNode]);

  const selectedNode = useMemo(
    () => (selectedId ? layout.nodes.find((n) => n.info.id === selectedId) ?? null : null),
    [selectedId, layout.nodes],
  );
  const selectedBranch = useMemo(
    () => (selectedNode ? layout.branches.find((b) => b.id === selectedNode.branchId) ?? null : null),
    [selectedNode, layout.branches],
  );

  const groundProps = useMemo(() => layout.props.filter((pr) => pr.layer === 'ground'), [layout.props]);
  const midProps = useMemo(() => layout.props.filter((pr) => pr.layer === 'mid'), [layout.props]);
  const fgProps = useMemo(() => layout.props.filter((pr) => pr.layer === 'fg'), [layout.props]);

  const stageKey = oasisStageKey(layout.overallProgress);
  const allComplete = layout.totalCount > 0 && layout.completedCount === layout.totalCount;

  const selectedTitle = useMemo(() => {
    if (!selectedNode || !selectedBranch) return '';
    const ov = overlays[selectedBranch.course.slug] ?? null;
    return selectedNode.info.kind === 'review'
      ? t('path.reviewTitle')
      : displayLessonTitle(selectedNode.info.lesson!, ov, selectedNode.info.indexInUnit, lang, t).text;
  }, [selectedNode, selectedBranch, overlays, lang, t]);

  const selectedBranchTitle = useMemo(() => {
    if (!selectedBranch) return '';
    const ov = overlays[selectedBranch.course.slug] ?? null;
    return stripStagePrefix(locUnitTitle(selectedBranch.unit, ov).text);
  }, [selectedBranch, overlays]);

  const handleRecenter = () => {
    if (currentNode) {
      camera.focusPoint(currentNode.x + 80, currentNode.y, undefined, true);
    }
  };

  return (
    <div
      className="wm-root"
      role="application"
      aria-label={t('world.aria')}
      data-testid="world-map-root"
      data-branches={layout.branches.length}
      data-nodes={layout.nodes.length}
      data-has-popover={selectedNode ? '1' : undefined}
    >
      <h1 className="sr-only">{t('world.title')}</h1>

      {/* Верхняя панель с прогрессом и переключателем вариантов */}
      <header className="wm-topbar">
        <div className="wm-topbar-in">
          <div className="wm-top-copy">
            <span className="wm-top-title">{t('world.title')}</span>
            <span className="wm-top-sub tabnum">
              {t('world.subtitle', {
                done: layout.completedCount,
                total: layout.totalCount,
                branches: layout.branches.length,
                branchWord: tp('world.branch', layout.branches.length),
              })}
            </span>
          </div>
          <span className="wm-top-badge">
            <span className="wm-vital-dot" aria-hidden="true" />
            <span>{allComplete ? t('world.allDone') : t(stageKey)}</span>
          </span>
          <PathModeToggle mode={pathMode} onChange={onChangeMode} />
        </div>
      </header>

      {/* Интерактивный холст с камерой */}
      <div
        ref={camera.viewportRef}
        className="wm-viewport"
        data-testid="world-map-viewport"
        onClick={() => {
          if (!camera.draggedRef.current) setSelectedId(null);
        }}
        {...camera.handlers}
      >
        <div
          className={`wm-stage${camera.ready ? ' is-ready' : ''}${camera.animating ? ' is-animating' : ''}`}
          style={{
            width: layout.width,
            height: layout.height,
            transform: camera.transform,
          }}
          data-testid="world-map-stage"
        >
          {/* SVG мир: рельеф, озеро, река, ветви, спрайты */}
          <svg
            className="wm-svg"
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            width={layout.width}
            height={layout.height}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="wm-bg-savanna" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--wm-savanna-1)" />
                <stop offset="55%" stopColor="var(--wm-savanna-2)" />
                <stop offset="100%" stopColor="var(--wm-savanna-3)" />
              </linearGradient>
              <linearGradient id="wm-bg-jungle" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="var(--wm-jungle-1)" />
                <stop offset="100%" stopColor="var(--wm-jungle-2)" />
              </linearGradient>
              <linearGradient id="wm-seam-fade" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="var(--wm-savanna-2)" stopOpacity="0" />
                <stop offset="38%" stopColor="var(--wm-seam-moss, #b9bc76)" stopOpacity="0.62" />
                <stop offset="72%" stopColor="var(--wm-jungle-1)" stopOpacity="0.92" />
                <stop offset="100%" stopColor="var(--wm-jungle-1)" stopOpacity="1" />
              </linearGradient>
              <radialGradient id="wm-lake-grad" cx="42%" cy="38%" r="65%">
                <stop offset="0%" stopColor="var(--wm-water-shallow)" />
                <stop offset="52%" stopColor="var(--wm-water-mid)" />
                <stop offset="100%" stopColor="var(--wm-water-deep)" />
              </radialGradient>
              <radialGradient id="wm-lake-deep-core" cx="48%" cy="46%" r="55%">
                <stop offset="0%" stopColor="var(--wm-water-deep)" stopOpacity="0.52" />
                <stop offset="100%" stopColor="var(--wm-water-deep)" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="wm-meadow-halo" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="var(--wm-meadow)" stopOpacity="0.9" />
                <stop offset="68%" stopColor="var(--wm-meadow-soft)" />
                <stop offset="100%" stopColor="var(--wm-meadow-soft)" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="wm-wf-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="var(--wm-water-foam)" />
                <stop offset="100%" stopColor="var(--wm-water-shallow)" />
              </linearGradient>
            </defs>

            {/* 1. Базовый ландшафт с многослойным волнистым переходом между саванной и зелёной зоной */}
            <rect x="0" y="0" width={layout.width} height={layout.height} fill="url(#wm-bg-savanna)" />
            {layout.regions.map((reg) => {
              if (reg.biome !== 'jungle') return null;
              const w = layout.width;
              const y0 = reg.minY - 62;
              const ridge = (offsetY: number, ampA: number, ampB: number, phase: number) => {
                const segs = 12;
                let d = `M 0 ${Math.round(y0 + offsetY + Math.sin(phase) * ampA)}`;
                for (let i = 1; i <= segs; i++) {
                  const px = (w * i) / segs;
                  const tPrev = (i - 0.5) / segs;
                  const t = i / segs;
                  const cx = Math.round(w * tPrev);
                  const cy = Math.round(y0 + offsetY + Math.sin(tPrev * Math.PI * 3.2 + phase) * ampA + Math.cos(tPrev * Math.PI * 6.5 - phase * 0.7) * ampB);
                  const py = Math.round(y0 + offsetY + Math.sin(t * Math.PI * 3.2 + phase) * ampA + Math.cos(t * Math.PI * 6.5 - phase * 0.7) * ampB);
                  d += ` Q ${cx} ${cy}, ${Math.round(px)} ${py}`;
                }
                return `${d} L ${w} ${reg.maxY + 140} L 0 ${reg.maxY + 140} Z`;
              };
              const fadeTop = y0 - 150;
              return (
                <g key={`reg-bg:${reg.course.slug}`} className="wm-region-transition">
                  {/* Широкая мягкая градиентная зона перехода (саванна -> мох -> зелёный заповедник) */}
                  <rect
                    x="0"
                    y={fadeTop}
                    width={w}
                    height={310}
                    fill="url(#wm-seam-fade)"
                  />
                  {/* Слой 1: далёкая волнистая оливковая кромка рельефа */}
                  <path
                    d={ridge(-68, 62, 26, 0.2)}
                    fill="var(--wm-seam-moss, #b9bc76)"
                    opacity={0.48 + reg.progress * 0.24}
                  />
                  {/* Слой 2: мягкий луговой уступ */}
                  <path
                    d={ridge(-22, 54, 30, 0.85)}
                    fill="var(--wm-meadow)"
                    opacity={0.34 + reg.progress * 0.28}
                  />
                  {/* Слой 3: основной бесшовный массив зелёного заповедника */}
                  <path
                    d={ridge(28, 48, 22, 0.45)}
                    fill="url(#wm-bg-jungle)"
                    opacity={0.72 + reg.progress * 0.28}
                  />
                </g>
              );
            })}

            {/* 1b. Мягкие 2.5D контуры холмов и песчаных плато для живописной глубины ландшафта */}
            <g className="wm-terrain-contours" aria-hidden="true">
              {Array.from({ length: Math.max(8, Math.round(layout.height / 360)) }).map((_, hi) => {
                const hy = 220 + hi * 355 + ((hi * 97) % 110);
                const hx = hi % 2 === 0 ? layout.width * 0.68 + ((hi * 173) % 340) : layout.width * 0.34 + ((hi * 131) % 320);
                const rx = 240 + ((hi * 89) % 210);
                const ry = 85 + ((hi * 43) % 65);
                const inJungle = layout.regions.some((r) => r.biome === 'jungle' && hy >= r.minY - 40);
                return (
                  <g key={`hill:${hi}`}>
                    <ellipse
                      cx={hx}
                      cy={hy}
                      rx={rx}
                      ry={ry}
                      fill={inJungle ? 'var(--wm-jungle-2)' : 'var(--wm-savanna-3)'}
                      opacity={inJungle ? '0.18' : '0.26'}
                    />
                    <ellipse
                      cx={hx - rx * 0.1}
                      cy={hy - ry * 0.16}
                      rx={rx * 0.72}
                      ry={ry * 0.62}
                      fill={inJungle ? 'var(--wm-jungle-1)' : 'var(--wm-savanna-1)'}
                      opacity={inJungle ? '0.14' : '0.22'}
                    />
                  </g>
                );
              })}
            </g>

            {/* 2. Зеленеющие оазисные ореолы вокруг пройденных ветвей */}
            {layout.branches.map((br) => {
              if (br.progress <= 0) return null;
              const cx = (br.bounds.minX + br.bounds.maxX) / 2;
              const cy = (br.bounds.minY + br.bounds.maxY) / 2;
              const rx = Math.max(150, (br.bounds.maxX - br.bounds.minX) * 0.58 + 70);
              const ry = Math.max(105, (br.bounds.maxY - br.bounds.minY) * 0.65 + 78);
              return (
                <ellipse
                  key={`bloom:${br.id}`}
                  cx={cx}
                  cy={cy}
                  rx={rx}
                  ry={ry}
                  fill="url(#wm-meadow-halo)"
                  opacity={Math.min(0.85, 0.25 + br.progress * 0.65)}
                />
              );
            })}

            {/* 3. Соединительные каналы, приток и линии ветвей (ПОД берегами реки и озёр — никаких обрывов и пунктира поверх воды) */}
            {layout.tributaryD && (
              <g className="wm-tributary">
                <path d={layout.tributaryD} fill="none" stroke="var(--wm-shore-d)" strokeWidth="58" strokeLinecap="round" strokeLinejoin="round" />
                <path d={layout.tributaryD} fill="none" stroke="var(--wm-shore)" strokeWidth="48" strokeLinecap="round" strokeLinejoin="round" />
                <path d={layout.tributaryD} fill="none" stroke="var(--wm-water-deep)" strokeWidth="36" strokeLinecap="round" strokeLinejoin="round" />
                <path d={layout.tributaryD} fill="none" stroke="var(--wm-water-mid)" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" />
                <path d={layout.tributaryD} fill="none" stroke="var(--wm-water-foam)" strokeWidth="5" strokeLinecap="round" className="wm-canal-flow" />
              </g>
            )}
            {layout.connectors.map((cn) => {
              const isLagoonFeeder = cn.id.startsWith('trib:');
              const active = cn.progress > 0;
              const hasWater = active || isLagoonFeeder;
              return (
                <g key={cn.id} className="wm-connector" data-active={active ? '1' : '0'}>
                  <path d={cn.d} fill="none" stroke="var(--wm-shore-d)" strokeWidth="44" strokeLinecap="round" strokeLinejoin="round" />
                  <path d={cn.d} fill="none" stroke="var(--wm-shore)" strokeWidth="36" strokeLinecap="round" strokeLinejoin="round" />
                  <path d={cn.d} fill="none" stroke={hasWater ? 'var(--wm-water-deep)' : 'var(--wm-drybed-cracked)'} strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" opacity={active ? 1 : isLagoonFeeder ? 0.68 : 1} />
                  <path d={cn.d} fill="none" stroke={hasWater ? 'var(--wm-water-mid)' : 'var(--wm-trail)'} strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" opacity={active ? 1 : isLagoonFeeder ? 0.72 : 1} />
                  {hasWater && (
                    <path d={cn.d} fill="none" stroke="var(--wm-water-foam)" strokeWidth={active ? '4' : '2.8'} strokeLinecap="round" className="wm-canal-flow" opacity={active ? 1 : 0.65} />
                  )}
                </g>
              );
            })}
            {layout.branches.map((br) => (
              <g key={`pathline:${br.id}`} data-progress={br.progress > 0 ? 'active' : '0'}>
                <BranchPathSvg branch={br} />
              </g>
            ))}

            {/* 4. Водоёмы: влажный луг -> двойная песчаная кромка -> отмель -> глубокая вода -> блики */}
            {layout.waterBodies.map((wb) => (
              <g key={wb.id} className={`wm-waterbody kind-${wb.kind}`}>
                {wb.kind !== 'mud-wallow' ? (
                  <>
                    <path d={wb.meadowPathD} fill="url(#wm-meadow-halo)" opacity={0.18 + wb.vitality * 0.82} />
                    <path d={wb.shorePathD} fill="var(--wm-shore-d)" />
                    <path d={wb.shorePathD} fill="var(--wm-shore)" transform="translate(0, -5)" />
                    <path d={wb.pathD} fill="var(--wm-water-shallow)" stroke="var(--wm-outline)" strokeWidth="2.6" />
                    <g transform={`translate(${wb.cx}, ${wb.cy}) scale(0.92) translate(${-wb.cx}, ${-wb.cy})`}>
                      <path d={wb.pathD} fill="url(#wm-lake-grad)" opacity="0.96" />
                    </g>
                    <ellipse
                      cx={wb.cx + wb.rx * 0.04}
                      cy={wb.cy + wb.ry * 0.06}
                      rx={wb.rx * 0.56}
                      ry={wb.ry * 0.44}
                      fill="url(#wm-lake-deep-core)"
                    />
                    {/* Подводные мягкие блики */}
                    <ellipse
                      cx={wb.cx - wb.rx * 0.16}
                      cy={wb.cy - wb.ry * 0.18}
                      rx={wb.rx * 0.42}
                      ry={wb.ry * 0.25}
                      fill="rgba(255,255,255,0.18)"
                    />
                    <ellipse
                      cx={wb.cx + wb.rx * 0.2}
                      cy={wb.cy + wb.ry * 0.16}
                      rx={wb.rx * 0.24}
                      ry={wb.ry * 0.13}
                      fill="none"
                      stroke="var(--wm-water-foam)"
                      strokeWidth="2.2"
                      className="wm-ripple"
                    />
                    <ellipse
                      cx={wb.cx - wb.rx * 0.28}
                      cy={wb.cy + wb.ry * 0.18}
                      rx={wb.rx * 0.14}
                      ry={wb.ry * 0.07}
                      fill="none"
                      stroke="var(--wm-water-foam)"
                      strokeWidth="1.8"
                      className="wm-ripple"
                    />
                  </>
                ) : (
                  <>
                    <path d={wb.shorePathD} fill="var(--wm-mud-rim)" opacity="0.72" />
                    <path d={wb.pathD} fill="var(--wm-mud)" stroke="var(--wm-outline)" strokeWidth="2.4" />
                    <ellipse cx={wb.cx - 32} cy={wb.cy - 12} rx={wb.rx * 0.4} ry={wb.ry * 0.28} fill="rgba(255,232,205,0.16)" />
                    <ellipse cx={wb.cx + 28} cy={wb.cy + 14} rx={wb.rx * 0.22} ry={wb.ry * 0.14} fill="rgba(68,42,24,0.28)" />
                  </>
                )}
              </g>
            ))}

            {/* 5. Нижний слой спрайтов (островки на воде) */}
            {groundProps.map((pr) => <WorldPropSprite key={pr.id} prop={pr} />)}

            {/* 6. Единое главное русло реки на западе (перекрывает истоки каналов без зазоров) */}
            <g className="wm-main-river">
              <path d={layout.riverSpineD} fill="none" stroke="var(--wm-shore-d)" strokeWidth="106" strokeLinecap="round" strokeLinejoin="round" />
              <path d={layout.riverSpineD} fill="none" stroke="var(--wm-shore)" strokeWidth="90" strokeLinecap="round" strokeLinejoin="round" />
              <path d={layout.riverSpineD} fill="none" stroke="var(--wm-water-deep)" strokeWidth="68" strokeLinecap="round" strokeLinejoin="round" />
              <path d={layout.riverSpineD} fill="none" stroke="var(--wm-water-mid)" strokeWidth="54" strokeLinecap="round" strokeLinejoin="round" />
              <path d={layout.riverSpineD} fill="none" stroke="var(--wm-water-shallow)" strokeWidth="28" strokeLinecap="round" strokeLinejoin="round" opacity="0.58" />
              <path d={layout.riverSpineD} fill="none" stroke="var(--wm-water-foam)" strokeWidth="5.5" strokeLinecap="round" className="wm-river-flow" />
            </g>

            {/* 7. Водопады с каменными уступами по бокам */}
            {layout.waterfalls.map((wf) => (
              <g key={wf.id} transform={`translate(${wf.x}, ${wf.y})`} className="wm-waterfall">
                <ellipse cx="-8" cy={wf.height * 0.45} rx="20" ry="26" fill="var(--wm-stone-d)" stroke="var(--wm-outline)" strokeWidth="2" />
                <ellipse cx={wf.width + 8} cy={wf.height * 0.45} rx="22" ry="28" fill="var(--wm-stone)" stroke="var(--wm-outline)" strokeWidth="2" />
                <rect x="0" y="0" width={wf.width} height={wf.height} rx="14" fill="url(#wm-wf-grad)" stroke="var(--wm-outline)" strokeWidth="2.2" />
                {[0.18, 0.38, 0.58, 0.78].map((f) => (
                  <line
                    key={f}
                    x1={wf.width * f}
                    y1="4"
                    x2={wf.width * f}
                    y2={wf.height - 6}
                    stroke="#eefbff"
                    strokeWidth="5"
                    strokeLinecap="round"
                    className="wm-waterfall-foam"
                  />
                ))}
                <ellipse cx={wf.width / 2} cy={wf.height + 2} rx={wf.width * 0.68} ry="14" fill="var(--wm-water-foam)" className="wm-ripple" />
              </g>
            ))}

            {/* 8. Шлюзы на берегах и декоративные акценты маршрутов (мостики, броды, следы) */}
            {layout.branches.map((br) => (
              <g key={`pathprops:${br.id}`} data-progress={br.progress > 0 ? 'active' : '0'}>
                {br.hasSluiceGate && (
                  <WorldPropSprite
                    prop={{
                      id: `sluice:${br.id}`,
                      kind: 'sluice-gate',
                      x: br.anchor.x + 14,
                      y: br.anchor.y,
                      scale: 0.96,
                      unlockAt: 0,
                      scope: br.id,
                      layer: 'mid',
                      life: br.progress,
                      seed: 11,
                    }}
                  />
                )}
                {br.segmentProps.map((sp, idx) =>
                  sp.kind === 'bridge' ? (
                    <WoodenBridgeInline key={idx} x={sp.x} y={sp.y} angle={sp.angle} />
                  ) : sp.kind === 'ford' ? (
                    <StoneFordInline key={idx} x={sp.x} y={sp.y} angle={sp.angle} />
                  ) : (
                    <FootprintsInline key={idx} x={sp.x} y={sp.y} angle={sp.angle} />
                  ),
                )}
              </g>
            ))}

            {/* 9. Основной слой живых спрайтов (слоны, деревья, лагерь, животные) */}
            {midProps.map((pr) => <WorldPropSprite key={pr.id} prop={pr} />)}

            {/* 10. Верхний слой (птицы, бабочки) */}
            {fgProps.map((pr) => <WorldPropSprite key={pr.id} prop={pr} />)}
          </svg>

          {/* Вывески верхнеуровневых курсов (SiteCourse) */}
          {layout.regions.map((reg) => {
            const cm = locCourseMeta(reg.course, langManifest);
            return (
              <div
                key={`reg:${reg.course.slug}`}
                className="wm-region-banner"
                data-course-region={reg.course.slug}
                style={{ left: reg.labelPos.x, top: reg.labelPos.y }}
              >
                <span className="wm-region-kicker">{t('modules.n', { n: reg.courseIndex + 1 })}</span>
                <span className="wm-region-title" {...(lang !== 'ru' && !cm.translated ? { lang: 'ru' } : {})}>
                  {cm.text.title}
                </span>
                <span className="wm-region-prog tabnum">{Math.round(reg.progress * 100)}%</span>
              </div>
            );
          })}

          {/* Подписи тематических ветвей (SiteUnit) */}
          {layout.branches.map((br) => {
            const ov = overlays[br.course.slug] ?? null;
            const ut = locUnitTitle(br.unit, ov);
            const doneCount = br.nodes.filter((nd) => nd.info.done).length;
            const firstNode = br.nodes[0];
            return (
              <button
                key={`sign:${br.id}`}
                type="button"
                className={`wm-branch-sign${br.signpost.align === 'center' ? ' align-center' : ''}${br.complete ? ' is-complete' : br.progress > 0 ? ' has-progress' : ''}`}
                data-world-branch={br.id}
                style={{
                  left: br.signpost.x,
                  top: br.signpost.y,
                  ['--branch-accent' as string]: br.accent,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (firstNode) {
                    camera.focusPoint(firstNode.x + 120, firstNode.y, undefined, true);
                  }
                }}
              >
                <span className="wm-branch-dot" aria-hidden="true" />
                <span className="wm-branch-title" {...(lang !== 'ru' && !ut.translated ? { lang: 'ru' } : {})}>
                  {stripStagePrefix(ut.text)}
                </span>
                <span className="wm-branch-count">
                  {t('world.branchProgress', { done: doneCount, total: br.nodes.length })}
                </span>
              </button>
            );
          })}

          {/* Игровые узлы (SiteLesson и Review) */}
          {layout.nodes.map((wn) => {
            const br = layout.branches.find((b) => b.id === wn.branchId)!;
            const ov = overlays[br.course.slug] ?? null;
            const n = wn.info;
            const isCur = currentLessonId === n.id;
            const isSel = selectedId === n.id;
            const isBloom = bloomIds.has(n.id);
            const title =
              n.kind === 'review'
                ? t('path.reviewTitle')
                : displayLessonTitle(n.lesson!, ov, n.indexInUnit, lang, t).text;
            const rec = progress.lessons[n.id];
            const showStars = n.done && !!rec?.done;
            const starCount = showStars ? Math.min(5, Math.max(0, Math.round(rec.best / 20))) : 0;

            const ariaLabel = n.kind === 'review'
              ? t('world.nodeReviewAria', { title })
              : n.done
                ? t('world.nodeCompletedAria', { title })
                : isCur
                  ? t('world.nodeCurrentAria', { title })
                  : title;

            return (
              <div
                key={n.id}
                className={`wm-node-wrap${isCur ? ' is-cur' : ''}${isSel ? ' is-open' : ''}`}
                data-world-node={n.id}
                data-world-state={n.done ? 'done' : isCur ? 'current' : 'open'}
                style={{
                  left: wn.x,
                  top: wn.y,
                  ['--branch-accent' as string]: br.accent,
                }}
              >
                {isCur && <span className="wm-cur-ring" aria-hidden="true" />}
                {isBloom && <span className="wm-bloom" aria-hidden="true" />}
                {isCur && !isSel && <span className="wm-cur-bubble">{t('path.start')}</span>}
                {isCur && (
                  <span className="wm-bolus-slot" aria-hidden="true">
                    <Bolus phase="idle" />
                  </span>
                )}
                <button
                  type="button"
                  className={`wm-node-btn${n.kind === 'review' ? ' is-review' : n.done ? ' is-done' : isCur ? ' is-cur' : ' is-todo'}${isSel ? ' is-selected' : ''}`}
                  aria-label={ariaLabel}
                  aria-expanded={isSel}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (camera.draggedRef.current) return;
                    setSelectedId(isSel ? null : n.id);
                  }}
                >
                  {n.done ? (
                    <IconCheck size={24} />
                  ) : n.kind === 'review' ? (
                    <IconTrophy size={22} />
                  ) : (
                    lessonIcon(n.lesson!)
                  )}
                </button>
                {showStars && (
                  <span className="wm-node-stars" aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <span key={i} className={i <= starCount ? 'on' : 'off'}>
                        <IconStar size={10} />
                      </span>
                    ))}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Подсказка управления на десктопе */}
      <div className="wm-hint-pill" aria-hidden="true">{t('world.hint')}</div>

      {/* Кнопки камеры */}
      <div className="wm-hud-controls">
        <div className="wm-hud-group">
          <button
            type="button"
            className="wm-hud-btn"
            aria-label={t('world.zoomIn')}
            title={t('world.zoomIn')}
            onClick={() => camera.zoomBy(1.25)}
          >
            +
          </button>
          <button
            type="button"
            className="wm-hud-btn"
            aria-label={t('world.zoomOut')}
            title={t('world.zoomOut')}
            onClick={() => camera.zoomBy(1 / 1.25)}
          >
            −
          </button>
          <button
            type="button"
            className="wm-hud-btn"
            aria-label={t('world.overview')}
            title={t('world.overview')}
            onClick={() => camera.fitOverview()}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
            </svg>
          </button>
        </div>
        <button
          type="button"
          className="wm-hud-btn wm-hud-recenter"
          data-testid="world-map-recenter"
          onClick={handleRecenter}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="7" />
            <circle cx="12" cy="12" r="2" fill="currentColor" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
          </svg>
          <span>{t('world.recenter')}</span>
        </button>
      </div>

      {/* Карточка выбранного урока / повторения */}
      {selectedNode && selectedBranch && (
        <div
          className="wm-pop"
          role="dialog"
          aria-label={selectedTitle}
          data-testid="world-map-popover"
          style={{ ['--pop-accent' as string]: selectedBranch.accent }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="wm-pop-head">
            <div>
              <span className="wm-pop-kicker">{selectedBranchTitle}</span>
              <h2 className="wm-pop-title">{selectedTitle}</h2>
            </div>
            <button
              type="button"
              className="wm-pop-close"
              aria-label={t('world.close')}
              onClick={() => setSelectedId(null)}
            >
              ×
            </button>
          </div>
          <p className="wm-pop-sub">
            {selectedNode.info.kind === 'review' ? (
              t('path.reviewOf', { n: doneExercisesInUnit(selectedBranch.unit, progress) })
            ) : progress.lessons[selectedNode.info.id]?.done ? (
              <>
                {t('path.doneSub', {
                  i: selectedNode.info.indexInUnit + 1,
                  total: selectedNode.info.unitTotal,
                })}
                {' · '}
                <Stars5 value={progress.lessons[selectedNode.info.id]!.best / 20} size={13} />
              </>
            ) : (
              t('path.lessonOf', {
                i: selectedNode.info.indexInUnit + 1,
                n: selectedNode.info.unitTotal,
              })
            )}
          </p>
          <div className="wm-pop-actions">
            <a className="btn" href={href.lesson(selectedBranch.course.slug, selectedNode.info.id)}>
              {progress.lessons[selectedNode.info.id]?.done ? t('path.again') : t('path.start')}
            </a>
            <a
              className="btn alt"
              href={href.guide(selectedBranch.course.slug, selectedBranch.unit.id)}
              title={t('world.guidebook')}
              aria-label={t('world.guidebook')}
            >
              <IconGuidebook size={18} />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
