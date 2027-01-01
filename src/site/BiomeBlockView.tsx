import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { CourseOverlay, SiteLesson, SiteUnit } from '../content-model/siteData';
import { subscribeScrollSync } from './activeUnit';
import {
  computeRecycledPropSlots,
  createBiomeAmbientController,
  type BiomeAmbientController,
  type BiomeBlockSpec,
  type PropAvoidRect,
} from './biomeBlock';
import { BiomeAtmosphere } from './BiomeAtmosphere';
import { BiomeBlockBackdrop } from './BiomeBlockBackdrop';
import {
  BiomeNodePlaque,
  resolveJunglePlaqueOffset,
  resolveNodePlaqueState,
  resolvePlaqueWaveOffset,
  resolveSavannaPlaqueOffset,
  type NodePlaqueBiome,
} from './BiomeNodePlaque';
import { IconBook, IconCheck, IconStar, IconTrophy } from './icons';
import type { useT } from './i18n';
import { module1TagOnRight, module1WaveOffset } from './jungleLayout';
import { displayLessonTitle, locUnitTitle, stripStagePrefix } from './localize';
import { href } from './logic';
import { SPROUT_DUST_PARTICLES, type NodeSproutPlan } from './nodeUnlock';
import { PathCharacter } from './PathCharacters';
import { planPathCast } from './pathCast';
import { isSharedAudioUnlocked, useSoundEnabled } from './sound';
import type { Progress as P } from './store';
import type { UnifiedUnitEntry } from './unifiedPath';

const lessonIcon = (l: SiteLesson) => (l.exercises.length ? <IconStar /> : <IconBook />);
const doneExercises = (u: SiteUnit, p: P) =>
  u.lessons.reduce((a, l) => a + (p.lessons[l.id]?.done ? l.exercises.length : 0), 0);

export function buildBiomeNodeButtonClass(opts: {
  nodeKindClass: string;
  locked: boolean;
  plaqueBiome: NodePlaqueBiome | null;
}): string {
  const classes = ['node', opts.nodeKindClass];
  if (opts.locked && opts.nodeKindClass !== 'locked') classes.push('locked');
  if (opts.plaqueBiome) classes.push('is-plaque-btn', `is-${opts.plaqueBiome}`);
  return classes.join(' ');
}

interface TrailSegment {
  key: string;
  d: string;
  done: boolean;
  active: boolean;
  toId: string;
  yMin: number;
  yMax: number;
}

export interface BiomeBlockViewProps {
  spec: BiomeBlockSpec;
  entry: UnifiedUnitEntry;
  p: P;
  lang: 'ru' | 'en';
  t: ReturnType<typeof useT>['t'];
  overlays: Readonly<Record<string, CourseOverlay | null>>;
  open: string | null;
  setOpen: (id: string | null) => void;
  currentLessonId: string | undefined;
  sprouting: Map<string, NodeSproutPlan>;
  onBeforeExitToUnit?: (targetUnitId: string) => void;
  onNavigateToUnit?: (targetCourseSlug: string, targetUnitId: string) => void;
  transitionRole?: 'incoming' | 'outgoing';
  isTransitioning?: boolean;
}

/**
 * Автономный mobile-first экран одного блока-главы («биома»).
 * - Сохраняет DOM-контракт `.jungle-scene` → `section.unit` → `.path` → `.nodebox` / `.pop`
 *   для `src/site/path-popover-fix.css`, текущих дневных токенов, `tapFeedback` и i18n.
 * - Рендерит широкие 3-состоянные таблички (`locked` / `active` / `completed`) для биомов саванны и джунглей.
 * - Обновляет фиксированный `propPool` через `rAF` + CSS `transform` без пересоздания DOM.
 * - При размонтировании полностью выгружает Web Audio, rAF, подписки и ResizeObserver.
 */
export const BiomeBlockView = memo(function BiomeBlockView({
  spec,
  entry,
  p,
  lang,
  t,
  overlays,
  open,
  setOpen,
  currentLessonId,
  sprouting,
  onBeforeExitToUnit,
  onNavigateToUnit,
  transitionRole,
  isTransitioning = false,
}: BiomeBlockViewProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const nodeBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const ambientRef = useRef<BiomeAmbientController | null>(null);
  const transitionBlockedRef = useRef(Boolean(isTransitioning || transitionRole));
  const soundEnabled = useSoundEnabled();

  const isSavanna = spec.biome.kind === 'savanna';
  const isJungle = spec.biome.kind === 'jungle';
  const plaqueBiome: NodePlaqueBiome | null = isSavanna ? 'savanna' : isJungle ? 'jungle' : null;
  const isShortBlock = spec.nodes.length <= 3;
  const ov = overlays[spec.courseSlug] ?? null;
  const nextOv = spec.nextTarget ? (overlays[spec.nextTarget.courseSlug] ?? null) : null;
  const blockDone = spec.nodes.length > 0 && spec.nodes.every((n) => n.done);
  const blockHasOpen = Boolean(open && spec.nodes.some((n) => n.id === open));

  const [layout, setLayout] = useState<{
    width: number;
    height: number;
    viewportWidth: number;
    nodes: Array<{ id: string; x: number; y: number; done: boolean }>;
  }>(() => ({
    width: 0,
    height: 0,
    viewportWidth: typeof window !== 'undefined' ? Math.round(window.innerWidth || 390) : 390,
    nodes: [],
  }));

  const isCompact = layout.viewportWidth <= 480;

  const castPlan = useMemo(() => {
    const currentNodeIndex = spec.nodes.findIndex((n) => n.id === currentLessonId);
    const waveOffsets = spec.nodes.map((_, i) =>
      isSavanna && plaqueBiome
        ? resolveSavannaPlaqueOffset(i, layout.viewportWidth)
        : isJungle && plaqueBiome
          ? resolveJunglePlaqueOffset(i, layout.viewportWidth)
          : plaqueBiome
            ? resolvePlaqueWaveOffset(i, isCompact)
            : module1WaveOffset(i),
    );
    return planPathCast([{ id: spec.id, nodeCount: spec.nodes.length, currentNodeIndex, waveOffsets }])[0]!;
  }, [spec.id, spec.nodes, currentLessonId, isSavanna, isJungle, plaqueBiome, isCompact, layout.viewportWidth]);

  // Кэш геометрии блока для rAF-рециклинга пула без layout thrash на скролле.
  const geomRef = useRef<{
    width: number;
    height: number;
    viewportWidth: number;
    docTop: number;
    avoidRects: PropAvoidRect[];
  }>({ width: 390, height: 1400, viewportWidth: 390, docTop: 0, avoidRects: [] });

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    let alive = true;

    const measure = () => {
      if (!alive || !wrap.isConnected) return;
      const rect = wrap.getBoundingClientRect();
      const width = Math.round(rect.width);
      const height = Math.ceil(rect.height);
      const viewportWidth = Math.round(window.innerWidth || width || 390);
      if (width <= 0 || height <= 0) return;

      const curScrollY =
        window.scrollY || document.documentElement?.scrollTop || document.scrollingElement?.scrollTop || 0;
      const avoidRects: PropAvoidRect[] = [];
      wrap.querySelectorAll<HTMLElement>('.node-plaque, .node-tag').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;
        avoidRects.push({
          left: Math.round((r.left - rect.left) * 10) / 10,
          top: Math.round((r.top - rect.top) * 10) / 10,
          right: Math.round((r.right - rect.left) * 10) / 10,
          bottom: Math.round((r.bottom - rect.top) * 10) / 10,
        });
      });
      geomRef.current = { width, height, viewportWidth, docTop: rect.top + curScrollY, avoidRects };

      const doneById = new Map(spec.nodes.map((n) => [n.id, n.done]));
      const measuredNodes: Array<{ id: string; x: number; y: number; done: boolean }> = [];
      wrap.querySelectorAll<HTMLElement>('[data-jungle-node]').forEach((el) => {
        const id = el.dataset.jungleNode;
        if (!id || !doneById.has(id)) return;
        const r = el.getBoundingClientRect();
        measuredNodes.push({
          id,
          x: Math.round((r.left - rect.left + r.width / 2) * 10) / 10,
          y: Math.round((r.top - rect.top + r.height / 2) * 10) / 10,
          done: Boolean(doneById.get(id)),
        });
      });

      setLayout((prev) => {
        if (
          prev.width === width &&
          prev.height === height &&
          prev.viewportWidth === viewportWidth &&
          prev.nodes.length === measuredNodes.length &&
          prev.nodes.every(
            (pn, idx) =>
              pn.id === measuredNodes[idx]?.id &&
              pn.x === measuredNodes[idx]?.x &&
              pn.y === measuredNodes[idx]?.y &&
              pn.done === measuredNodes[idx]?.done,
          )
        ) {
          return prev;
        }
        return { width, height, viewportWidth, nodes: measuredNodes };
      });
    };

    measure();
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (alive) measure();
      });
    }
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(wrap);
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      alive = false;
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [spec.nodes, lang, overlays, transitionRole]);

  // Фиксированный пул фоновых объектов: обновление позиций исключительно через rAF + CSS transform.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let active = true;
    let rafId = 0;

    const readScrollY = () =>
      window.scrollY || document.documentElement?.scrollTop || document.scrollingElement?.scrollTop || 0;

    const applyPoolPositions = (knownScrollY?: number) => {
      rafId = 0;
      if (!active) return;
      const { width, height, viewportWidth, docTop, avoidRects } = geomRef.current;
      const scrollY = knownScrollY ?? readScrollY();
      const localScrollTop = Math.max(0, scrollY - docTop);
      const viewportHeight = window.visualViewport?.height || window.innerHeight || 844;

      const slots = computeRecycledPropSlots({
        pool: spec.propPool,
        scrollTop: localScrollTop,
        viewportHeight,
        containerWidth: width,
        containerHeight: height,
        viewportWidth,
        avoidRects,
      });

      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        const el = slotRefs.current[i];
        if (!slot || !el) continue;
        if (!slot.visible) {
          el.style.opacity = '0';
          el.style.transform = 'translate3d(-9999px, -9999px, 0)';
          continue;
        }
        const sx = slot.flip ? -slot.scale : slot.scale;
        el.style.opacity = String(slot.opacity);
        el.style.transform = `translate3d(${slot.x}px, ${slot.y}px, 0) translate(-50%, -50%) scale(${sx}, ${slot.scale})`;
      }
    };

    const scheduleUpdate = (scrollY?: number) => {
      if (!active || rafId) return;
      rafId = window.requestAnimationFrame(() => applyPoolPositions(scrollY));
    };

    applyPoolPositions();
    const unsubscribe = subscribeScrollSync((_reason, scrollY) => {
      scheduleUpdate(scrollY);
    });

    return () => {
      active = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      unsubscribe();
    };
  }, [spec.propPool, layout.width, layout.height, layout.viewportWidth]);

  const ambientProfile = spec.ambientAudio.profile;
  const ambientGain = spec.ambientAudio.gain;
  const ambientUnlockOnFirstTap = spec.ambientAudio.unlockOnFirstTap;

  // Синхронизируем флаг перехода без пересоздания аудиоконтроллера.
  useEffect(() => {
    const blocked = Boolean(isTransitioning || transitionRole);
    transitionBlockedRef.current = blocked;
    if (!blocked && ambientRef.current && isSharedAudioUnlocked() && !document.hidden) {
      ambientRef.current.start();
    }
  }, [isTransitioning, transitionRole]);

  // Автономная аудио-атмосфера блока с полной выгрузкой при уходе в урок или другой раздел.
  useEffect(() => {
    const controller = createBiomeAmbientController({
      profile: ambientProfile,
      gain: ambientGain,
      unlockOnFirstTap: ambientUnlockOnFirstTap,
    });
    ambientRef.current = controller;

    const wrap = wrapRef.current;
    let listenersAttached = false;

    const detachUnlockListeners = () => {
      if (!listenersAttached) return;
      listenersAttached = false;
      wrap?.removeEventListener('pointerdown', onFirstInteraction, true);
      wrap?.removeEventListener('keydown', onFirstInteraction, true);
    };

    const syncVisibility = () => {
      controller.setPaused(Boolean(document.hidden));
    };
    syncVisibility();

    const onFirstInteraction = (e: Event) => {
      // Не запускаем AudioContext на тапе по кнопке выхода или во время съезда камеры.
      if (transitionBlockedRef.current) return;
      const target = e.target as Element | null;
      if (target?.closest?.('[data-testid="biome-block-next"]')) return;
      controller.start();
      if (controller.getState().unlocked) {
        detachUnlockListeners();
      }
    };

    if (ambientUnlockOnFirstTap && wrap) {
      if (!transitionBlockedRef.current && isSharedAudioUnlocked() && !document.hidden) {
        controller.start();
      } else {
        wrap.addEventListener('pointerdown', onFirstInteraction, { passive: true, capture: true });
        wrap.addEventListener('keydown', onFirstInteraction, { passive: true, capture: true });
        listenersAttached = true;
      }
    } else if (!ambientUnlockOnFirstTap) {
      controller.start();
    }
    document.addEventListener('visibilitychange', syncVisibility);
    window.addEventListener('pageshow', syncVisibility);

    return () => {
      detachUnlockListeners();
      document.removeEventListener('visibilitychange', syncVisibility);
      window.removeEventListener('pageshow', syncVisibility);
      controller.dispose();
      if (ambientRef.current === controller) {
        ambientRef.current = null;
      }
    };
  }, [spec.id, ambientProfile, ambientGain, ambientUnlockOnFirstTap]);

  useEffect(() => {
    ambientRef.current?.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    if (!blockHasOpen || !open) return;
    const openId = open;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      setOpen(null);
      nodeBtnRefs.current[openId]?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [blockHasOpen, open, setOpen]);

  const { trailSegments, biomeRoad } = useMemo<{
    trailSegments: TrailSegment[];
    biomeRoad: {
      kind: 'savanna' | 'jungle';
      fullPath: string;
      fadeTopStartY: number;
      fadeTopEndY: number;
      fadeBottomStartY: number;
      fadeBottomEndY: number;
    } | null;
  }>(() => {
    if (layout.width <= 0 || layout.height <= 0 || layout.nodes.length < 2) {
      return { trailSegments: [], biomeRoad: null };
    }
    const roadKind: 'savanna' | 'jungle' | null =
      isSavanna && plaqueBiome === 'savanna'
        ? 'savanna'
        : isJungle && plaqueBiome === 'jungle'
          ? 'jungle'
          : null;
    const centerX = layout.width * 0.5;
    // Придорожная привязка: тропа вьётся по коридору между левыми и правыми табличками-указателями.
    const innerPull = isCompact
      ? 30
      : layout.viewportWidth >= 1440
        ? 74
        : layout.viewportWidth >= 1024
          ? 66
          : layout.viewportWidth >= 720
            ? 54
            : 38;
    const anchorPoint = (node: { x: number; y: number }): { x: number; y: number } => {
      if (!roadKind) return node;
      const side = node.x < centerX ? -1 : 1;
      const pulledX = side < 0 ? Math.min(centerX - 6, node.x + innerPull) : Math.max(centerX + 6, node.x - innerPull);
      return { x: Math.round(pulledX * 10) / 10, y: node.y };
    };

    const pts = layout.nodes.map(anchorPoint);
    const segs: TrailSegment[] = [];
    for (let i = 0; i < layout.nodes.length - 1; i++) {
      const a = layout.nodes[i]!;
      const b = layout.nodes[i + 1]!;
      const pa = pts[i]!;
      const pb = pts[i + 1]!;
      const midY = Math.round(((pa.y + pb.y) / 2) * 10) / 10;
      const done = a.done && b.done;
      segs.push({
        key: `${a.id}->${b.id}`,
        d: `M ${pa.x} ${pa.y} C ${pa.x} ${midY}, ${pb.x} ${midY}, ${pb.x} ${pb.y}`,
        done,
        active: !done && (b.id === currentLessonId || (i === 0 && a.id === currentLessonId && !a.done)),
        toId: b.id,
        yMin: Math.min(pa.y, pb.y) - 10,
        yMax: Math.max(pa.y, pb.y) + 10,
      });
    }

    if (!roadKind) {
      return { trailSegments: segs, biomeRoad: null };
    }

    const first = pts[0]!;
    const last = pts[pts.length - 1]!;
    const leadStartY = Math.max(24, Math.round(first.y - (isCompact ? 92 : 124)));
    const leadStartX = Math.round((centerX + (first.x < centerX ? 14 : -14)) * 10) / 10;
    const leadMidY = Math.round(((leadStartY + first.y) / 2) * 10) / 10;
    const tailBottomLimit =
      roadKind === 'jungle' && spec.nextTarget ? layout.height - 104 : layout.height - 20;
    const tailEndY = Math.max(
      Math.round(last.y + 36),
      Math.min(tailBottomLimit, Math.round(last.y + (isCompact ? 92 : 112))),
    );
    const tailEndX = Math.round((centerX + (last.x < centerX ? 14 : -14)) * 10) / 10;
    const tailMidY = Math.round(((last.y + tailEndY) / 2) * 10) / 10;

    let fullPath = `M ${leadStartX} ${leadStartY} C ${leadStartX} ${leadMidY}, ${first.x} ${leadMidY}, ${first.x} ${first.y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const pa = pts[i]!;
      const pb = pts[i + 1]!;
      const midY = Math.round(((pa.y + pb.y) / 2) * 10) / 10;
      fullPath += ` C ${pa.x} ${midY}, ${pb.x} ${midY}, ${pb.x} ${pb.y}`;
    }
    fullPath += ` C ${last.x} ${tailMidY}, ${tailEndX} ${tailMidY}, ${tailEndX} ${tailEndY}`;

    return {
      trailSegments: segs,
      biomeRoad: {
        kind: roadKind,
        fullPath,
        fadeTopStartY: leadStartY,
        fadeTopEndY: Math.min(first.y, leadStartY + (isCompact ? 68 : 88)),
        fadeBottomStartY: Math.max(last.y, tailEndY - (isCompact ? 68 : 84)),
        fadeBottomEndY: tailEndY,
      },
    };
  }, [layout.width, layout.height, layout.viewportWidth, layout.nodes, currentLessonId, isSavanna, isJungle, plaqueBiome, isCompact, spec.nextTarget]);

  const nextUnitLabel = useMemo(() => {
    if (!spec.nextTarget) return null;
    const loc = locUnitTitle(spec.nextTarget.unit, nextOv);
    return {
      kicker: t('path.section', { n: spec.nextTarget.unitIndex + 1 }),
      title: stripStagePrefix(loc.text),
      translated: loc.translated,
      href: href.course(spec.nextTarget.courseSlug, spec.nextTarget.unitId),
    };
  }, [spec.nextTarget, nextOv, t]);

  return (
    <div
      ref={wrapRef}
      className={`${spec.biome.backdropClass}${blockHasOpen ? ' has-open-pop' : ''}`}
      data-biome={spec.biome.kind}
      data-biome-zone={spec.biome.zoneVariant}
      data-biome-block={spec.id}
      data-plaque-nodes={plaqueBiome ? '1' : undefined}
      data-short-block={isShortBlock ? '1' : undefined}
      data-testid="biome-block-view"
      data-transition-role={transitionRole}
      aria-hidden={transitionRole === 'outgoing' ? true : undefined}
      style={{ display: 'flex', flexDirection: 'column' }}
    >
      <BiomeBlockBackdrop
        spec={spec}
        width={layout.width}
        height={layout.height}
        viewportWidth={layout.viewportWidth}
        slotRefs={slotRefs}
      />
      {(isSavanna || isJungle) && (
        <BiomeAtmosphere
          biome={isSavanna ? 'savanna' : 'jungle'}
          isTransitioning={isTransitioning}
          transitionRole={transitionRole}
        />
      )}

      {trailSegments.length > 0 && (() => {
        const safeRoadId = spec.id.replace(/[^a-zA-Z0-9_-]/g, '_');
        const roadFadeId = `biome-road-fade-${safeRoadId}`;
        const roadMaskId = `biome-road-mask-${safeRoadId}`;
        const pctY = (yVal: number) =>
          `${Math.max(0, Math.min(100, Math.round((yVal / Math.max(1, layout.height)) * 1000) / 10))}%`;
        return (
        <svg
          className="path-cross-trail"
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          width={layout.width}
          height={layout.height}
          aria-hidden="true"
        >
          {(sprouting.size > 0 || biomeRoad) && (
            <defs>
              {biomeRoad && (
                <>
                  <linearGradient id={roadFadeId} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={layout.height}>
                    <stop offset={pctY(biomeRoad.fadeTopStartY)} stopColor="#fff" stopOpacity="0" />
                    <stop offset={pctY(biomeRoad.fadeTopEndY)} stopColor="#fff" stopOpacity="1" />
                    <stop offset={pctY(biomeRoad.fadeBottomStartY)} stopColor="#fff" stopOpacity="1" />
                    <stop offset={pctY(biomeRoad.fadeBottomEndY)} stopColor="#fff" stopOpacity="0" />
                  </linearGradient>
                  <mask id={roadMaskId} maskUnits="userSpaceOnUse" x="0" y="0" width={layout.width} height={layout.height}>
                    <rect x="0" y="0" width={layout.width} height={layout.height} fill={`url(#${roadFadeId})`} />
                  </mask>
                </>
              )}
              {trailSegments.map((seg, idx) => {
                const plan = sprouting.get(seg.toId);
                if (!plan) return null;
                const h = Math.max(20, seg.yMax - seg.yMin);
                return (
                  <mask
                    key={seg.key}
                    id={`block-trail-reveal-${spec.id}-${idx}`}
                    maskUnits="userSpaceOnUse"
                    x={0}
                    y={0}
                    width={layout.width}
                    height={layout.height}
                  >
                    <rect
                      className="trail-reveal-rect"
                      x={0}
                      y={seg.yMin}
                      width={layout.width}
                      height={h}
                      fill="#fff"
                      style={{ ['--trail-delay' as string]: `${plan.trailDelayMs}ms` }}
                    />
                  </mask>
                );
              })}
            </defs>
          )}
          {biomeRoad?.kind === 'savanna' && (
            <g className="savanna-dirt-road" data-testid="savanna-dirt-road" mask={`url(#${roadMaskId})`}>
              {/* Мягкая пыльная обочина, плавно связывающая дорогу с окружающим песком */}
              <path
                d={biomeRoad.fullPath}
                fill="none"
                stroke="#9e6430"
                strokeOpacity="0.22"
                strokeWidth={isCompact ? '44' : '54'}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Тёплый контур утоптанного края дороги */}
              <path
                d={biomeRoad.fullPath}
                fill="none"
                stroke="#854f22"
                strokeOpacity="0.38"
                strokeWidth={isCompact ? '33' : '41'}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Основное полотно грунтово-охристой дороги саванны */}
              <path
                d={biomeRoad.fullPath}
                fill="none"
                stroke="#b77b41"
                strokeOpacity="0.82"
                strokeWidth={isCompact ? '27' : '34'}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Высветленная утоптанная середина тропы */}
              <path
                d={biomeRoad.fullPath}
                fill="none"
                stroke="#cfa062"
                strokeOpacity="0.46"
                strokeWidth={isCompact ? '15' : '19'}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Лёгкая фактура камешков/песчаной колеи в тон гуаши */}
              <path
                d={biomeRoad.fullPath}
                fill="none"
                stroke="#7f4b20"
                strokeOpacity="0.16"
                strokeWidth={isCompact ? '21' : '26'}
                strokeLinecap="round"
                strokeDasharray="2 14 5 18 3 13"
              />
            </g>
          )}
          {biomeRoad?.kind === 'jungle' && (
            <g className="jungle-dirt-road" data-testid="jungle-dirt-road" mask={`url(#${roadMaskId})`}>
              {/* Мягкая мшистая обочина, органично вплетающая тропу в лесную траву */}
              <path
                d={biomeRoad.fullPath}
                fill="none"
                stroke="#4d6d34"
                strokeOpacity="0.28"
                strokeWidth={isCompact ? '46' : '56'}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Влажная тёмная земляная кромка лесной тропы */}
              <path
                d={biomeRoad.fullPath}
                fill="none"
                stroke="#463522"
                strokeOpacity="0.44"
                strokeWidth={isCompact ? '34' : '42'}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Основное полотно тёплой влажной глинисто-земляной тропы джунглей */}
              <path
                d={biomeRoad.fullPath}
                fill="none"
                stroke="#6f5335"
                strokeOpacity="0.86"
                strokeWidth={isCompact ? '27' : '34'}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Утоптанная суглинистая середина тропы */}
              <path
                d={biomeRoad.fullPath}
                fill="none"
                stroke="#8d6d48"
                strokeOpacity="0.5"
                strokeWidth={isCompact ? '15' : '19'}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Лёгкая лесная фактура камешков и корешков в тон гуаши */}
              <path
                d={biomeRoad.fullPath}
                fill="none"
                stroke="#3c2a18"
                strokeOpacity="0.2"
                strokeWidth={isCompact ? '21' : '26'}
                strokeLinecap="round"
                strokeDasharray="2 14 5 18 3 13"
              />
            </g>
          )}
          {trailSegments.map((seg, idx) => {
            const plan = sprouting.get(seg.toId);
            const maskUrl = plan ? `url(#block-trail-reveal-${spec.id}-${idx})` : undefined;
            const activeSuffix = seg.active ? ' is-active' : '';
            return (
              <Fragment key={seg.key}>
                <path
                  d={seg.d}
                  className={seg.done ? 'trail-seg-bed done' : `trail-seg-bed${activeSuffix}`}
                  mask={maskUrl}
                  aria-hidden="true"
                />
                <path
                  d={seg.d}
                  className={seg.done ? 'trail-seg done' : `trail-seg${activeSuffix}`}
                  mask={maskUrl}
                  data-trail-revealing={plan ? '1' : undefined}
                />
              </Fragment>
            );
          })}
        </svg>
        );
      })()}

      <section
        id={spec.id}
        className={`unit${blockHasOpen ? ' has-open-pop' : ''}`}
        data-course-slug={spec.courseSlug}
        style={{ ['--unit' as string]: spec.biome.accent }}
      >
        <div
          className={`path${plaqueBiome ? ' is-plaque-path' : ''}`}
          style={isShortBlock ? (plaqueBiome ? { gap: 48 } : { gap: 76, paddingTop: 132 }) : undefined}
        >
          {spec.nodes.map((n, i) => {
            const off =
              isSavanna && plaqueBiome
                ? resolveSavannaPlaqueOffset(i, layout.viewportWidth)
                : isJungle && plaqueBiome
                  ? resolveJunglePlaqueOffset(i, layout.viewportWidth)
                  : plaqueBiome
                    ? resolvePlaqueWaveOffset(i, isCompact)
                    : module1WaveOffset(i);
            const nodeCast = castPlan?.nodes[i];
            const isCur = currentLessonId === n.id;
            const isOpen = open === n.id;
            const title =
              n.kind === 'review'
                ? t('path.reviewTitle')
                : displayLessonTitle(n.lesson!, ov, n.indexInUnit, lang, t).text;
            const go = href.lesson(spec.courseSlug, n.id);
            const rec = p.lessons[n.id];
            const tagOnRight = module1TagOnRight(off, nodeCast);
            const nodeKindClass =
              n.kind === 'review' ? 'review' : n.locked ? 'locked' : n.done ? 'done' : isCur ? 'cur' : 'todo';
            const plaqueState = resolveNodePlaqueState({ done: n.done, locked: n.locked });
            const nodeStateAttr = plaqueBiome
              ? plaqueState
              : n.locked
                ? 'locked'
                : n.done
                  ? 'done'
                  : isCur
                    ? 'current'
                    : 'open';
            const sproutPlan = sprouting.get(n.id);
            const nodeBoxStyle: CSSProperties = sproutPlan
              ? {
                  left: off,
                  ['--node-off' as string]: `${off}px`,
                  ['--sprout-delay' as string]: `${sproutPlan.nodeDelayMs}ms`,
                }
              : {
                  left: off,
                  ['--node-off' as string]: `${off}px`,
                };

            return (
              <div
                key={n.id}
                data-jungle-node={n.id}
                data-bank={off >= 0 ? 'right' : 'left'}
                data-node-state={nodeStateAttr}
                data-node-kind={nodeKindClass}
                data-sprouting={sproutPlan ? '1' : undefined}
                className={`nodebox${plaqueBiome ? ' is-plaque' : ''}${isCur ? ' cur' : ''}${n.done ? ' is-done' : ''}${n.locked ? ' is-locked' : ''}${n.kind === 'review' ? ' is-review' : ''}${isOpen ? ' open' : ''}${sproutPlan ? ' sprouting' : ''}`}
                style={nodeBoxStyle}
              >
                {nodeCast && (
                  <span
                    className={`cast-slot side-${nodeCast.side === 'left' ? 'l' : 'r'}${isOpen ? ' dimmed' : ''}`}
                    aria-hidden="true"
                  >
                    <PathCharacter
                      role={nodeCast.role}
                      side={nodeCast.side}
                      attitude={nodeCast.attitude}
                      variant="node"
                      biome={isJungle || blockDone ? 'jungle' : 'savanna'}
                      phase={i}
                    />
                  </span>
                )}
                {!plaqueBiome && (
                  <button
                    type="button"
                    className={`node-tag ${tagOnRight ? 'side-r' : 'side-l'}${isCur ? ' cur' : ''}${n.done ? ' done' : ''}${n.locked ? ' locked' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpen(isOpen ? null : n.id);
                    }}
                    tabIndex={-1}
                    aria-hidden="true"
                  >
                    <span className="node-tag-title">{title}</span>
                  </button>
                )}
                {isCur && !plaqueBiome && (
                  <span className="ring">
                    <i />
                  </span>
                )}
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
                <button
                  ref={(el) => {
                    nodeBtnRefs.current[n.id] = el;
                  }}
                  type="button"
                  className={buildBiomeNodeButtonClass({
                    nodeKindClass,
                    locked: n.locked,
                    plaqueBiome,
                  })}
                  aria-label={title}
                  aria-expanded={isOpen}
                  aria-controls={isOpen ? `pop-${n.id}` : undefined}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(isOpen ? null : n.id);
                  }}
                >
                  {plaqueBiome ? (
                    <BiomeNodePlaque
                      biome={plaqueBiome}
                      state={plaqueState}
                      kind={n.kind}
                      title={title}
                      indexInUnit={n.indexInUnit}
                      isCurrent={isCur}
                      side={off >= 0 ? 'right' : 'left'}
                    />
                  ) : n.done ? (
                    <IconCheck />
                  ) : n.kind === 'review' ? (
                    <IconTrophy />
                  ) : (
                    lessonIcon(n.lesson!)
                  )}
                </button>
                {isOpen && (
                  <div
                    className={`pop${n.locked ? ' locked' : ''}`}
                    id={`pop-${n.id}`}
                    role="dialog"
                    aria-labelledby={`pop-title-${n.id}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <h3 id={`pop-title-${n.id}`}>{title}</h3>
                    <p className="sub">
                      {n.kind === 'review'
                        ? t('path.reviewOf', { n: doneExercises(entry.unit, p) })
                        : rec?.done
                          ? t('path.doneSub', { i: n.indexInUnit + 1, total: n.unitTotal })
                          : t('path.lessonOf', { i: n.indexInUnit + 1, n: n.unitTotal })}
                    </p>
                    {n.locked ? (
                      <button type="button" className="btn locked-btn" disabled>
                        {t('path.start')}
                      </button>
                    ) : (
                      <a className="btn" href={go}>
                        {rec?.done ? t('path.again') : t('path.start')}
                      </a>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {nextUnitLabel ? (
        <div
          className="path-end center"
          style={{ marginTop: 'auto', ...(isShortBlock ? { paddingTop: 40 } : {}) }}
        >
          <a
            className="btn biome-next-btn"
            href={nextUnitLabel.href}
            data-testid="biome-block-next"
            data-next-biome={spec.biome.kind}
            data-no-ui-sound="1"
            onClick={(e) => {
              if (isTransitioning || transitionRole) {
                e.preventDefault();
                return;
              }
              if (spec.nextTarget) {
                if (
                  onNavigateToUnit &&
                  !e.metaKey &&
                  !e.ctrlKey &&
                  !e.shiftKey &&
                  !e.altKey &&
                  e.button === 0
                ) {
                  e.preventDefault();
                  onNavigateToUnit(spec.nextTarget.courseSlug, spec.nextTarget.unitId);
                  return;
                }
                onBeforeExitToUnit?.(spec.nextTarget.unitId);
              }
            }}
            {...(lang !== 'ru' && !nextUnitLabel.translated ? { lang: 'ru' } : {})}
          >
            <span className="biome-next-copy">
              <span className="biome-next-kicker">{nextUnitLabel.kicker}</span>
              <span className="sr-only"> · </span>
              <span className="biome-next-title">{nextUnitLabel.title}</span>
            </span>
            <span className="biome-next-arrow" aria-hidden="true">→</span>
          </a>
        </div>
      ) : (
        <div
          className="path-end center"
          data-testid="biome-block-end"
          style={{ marginTop: 'auto', ...(isShortBlock ? { paddingTop: 40 } : {}) }}
        >
          <PathCharacter
            role="reader"
            side="left"
            attitude="sit"
            variant="end"
            biome={isSavanna ? 'savanna' : 'jungle'}
            phase={11}
          />
          <p className="mut small">{t('path.end')}</p>
        </div>
      )}
    </div>
  );
});
