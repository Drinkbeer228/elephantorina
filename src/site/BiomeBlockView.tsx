import { Fragment, memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { CourseOverlay, SiteLesson, SiteUnit } from '../content-model/siteData';
import { subscribeScrollSync } from './activeUnit';
import {
  computeRecycledPropSlots,
  createBiomeAmbientController,
  isBolusStartAllowedInBlock,
  type BiomeAmbientController,
  type BiomeBlockSpec,
  type PropAvoidRect,
} from './biomeBlock';
import { BiomeBlockBackdrop } from './BiomeBlockBackdrop';
import { Bolus } from './Bolus';
import { BOLUS_START_ID, type BolusPhase, type BolusPlacement } from './bolusLogic';
import { IconBook, IconCheck, IconStar, IconTrophy, Stars5 } from './icons';
import type { useT } from './i18n';
import { module1TagOnRight, module1WaveOffset, savannaWaveOffset } from './jungleLayout';
import { displayLessonTitle, locUnitTitle, stripStagePrefix } from './localize';
import { href } from './logic';
import { SPROUT_DUST_PARTICLES, type NodeSproutPlan } from './nodeUnlock';
import { JungleNodeArt, resolveJungleNodeState, resolveJungleNodeVariant } from './JungleNodeArt';
import { PathCharacter } from './PathCharacters';
import { planPathCast } from './pathCast';
import { SavannaNodeArt, resolveSavannaNodeState, resolveSavannaNodeVariant } from './SavannaNodeArt';
import { useSoundEnabled } from './sound';
import type { Progress as P } from './store';
import type { UnifiedUnitEntry } from './unifiedPath';

const lessonIcon = (l: SiteLesson) => (l.exercises.length ? <IconStar /> : <IconBook />);
const doneExercises = (u: SiteUnit, p: P) =>
  u.lessons.reduce((a, l) => a + (p.lessons[l.id]?.done ? l.exercises.length : 0), 0);

const BlockStars = ({ best }: { best: number }) => {
  const n = Math.min(5, Math.max(0, Math.round(best / 20)));
  return (
    <span className="node-stars" title={`${best}%`} aria-label={`${best}%`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={i <= n ? 'on' : ''}>
          <IconStar size={12} />
        </span>
      ))}
    </span>
  );
};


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
  bolusPlacement: BolusPlacement;
  jumpState: { fromId: string; toId: string; key: string } | null;
  bolusPhase: BolusPhase;
  bolusMoverRef: React.MutableRefObject<HTMLSpanElement | null>;
  sprouting: Map<string, NodeSproutPlan>;
  onBeforeExitToUnit?: (targetUnitId: string) => void;
}

/**
 * Автономный mobile-first экран одного блока-главы («биома»).
 * - Сохраняет DOM-контракт `.jungle-scene` → `section.unit` → `.path` → `.nodebox` / `.pop`
 *   для `src/site/path-popover-fix.css`, текущих токенов, `DAY_ONLY_THEME = true`, `tapFeedback` и i18n.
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
  bolusPlacement,
  jumpState,
  bolusPhase,
  bolusMoverRef,
  sprouting,
  onBeforeExitToUnit,
}: BiomeBlockViewProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const ambientRef = useRef<BiomeAmbientController | null>(null);
  const soundEnabled = useSoundEnabled();

  const isSavanna = spec.biome.kind === 'savanna';
  const isJungle = spec.biome.kind === 'jungle';
  const isShortBlock = spec.nodes.length <= 3;
  const ov = overlays[spec.courseSlug] ?? null;
  const nextOv = spec.nextTarget ? (overlays[spec.nextTarget.courseSlug] ?? null) : null;
  const blockDone = spec.nodes.length > 0 && spec.nodes.every((n) => n.done);
  const blockHasOpen = Boolean(open && spec.nodes.some((n) => n.id === open));

  // Проверяем, находится ли глобальный Болюс (`__unified__`) внутри этого блока; если вне — не рендерим и не трогаем.
  // Стартовый якорь (`BOLUS_START_ID`) принадлежит исключительно самому первому глобальному разделу (`unit:slon-1`).
  const isFirstGlobalBlock = isBolusStartAllowedInBlock(spec, entry.globalUnitIndex);
  const bolusNodeInBlock = useMemo(
    () => bolusPlacement.onNode && spec.nodes.some((n) => n.id === bolusPlacement.anchorId),
    [bolusPlacement.onNode, bolusPlacement.anchorId, spec.nodes],
  );
  const bolusStartInBlock = isFirstGlobalBlock && bolusPlacement.anchorId === BOLUS_START_ID;

  const castPlan = useMemo(() => {
    const currentNodeIndex = spec.nodes.findIndex((n) => n.id === currentLessonId);
    const waveOffsets = spec.nodes.map((_, i) => (isSavanna ? savannaWaveOffset(i) : module1WaveOffset(i)));
    return planPathCast([{ id: spec.id, nodeCount: spec.nodes.length, currentNodeIndex, waveOffsets }])[0]!;
  }, [spec.id, spec.nodes, currentLessonId, isSavanna]);

  const [layout, setLayout] = useState<{
    width: number;
    height: number;
    viewportWidth: number;
    nodes: Array<{ id: string; x: number; y: number; done: boolean }>;
  }>({ width: 0, height: 0, viewportWidth: 390, nodes: [] });

  // Кэш геометрии блока для rAF-рециклинга пула без layout thrash на скролле.
  const geomRef = useRef<{
    width: number;
    height: number;
    viewportWidth: number;
    docTop: number;
    tagRects: PropAvoidRect[];
  }>({ width: 390, height: 1400, viewportWidth: 390, docTop: 0, tagRects: [] });

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    let alive = true;

    const measure = () => {
      if (!alive || !wrap.isConnected) return;
      const rect = wrap.getBoundingClientRect();
      const width = Math.round(rect.width);
      const height = Math.round(rect.height);
      const viewportWidth = Math.round(window.innerWidth || width || 390);
      if (width <= 0 || height <= 0) return;

      const curScrollY =
        window.scrollY || document.documentElement?.scrollTop || document.scrollingElement?.scrollTop || 0;
      const tagRects: PropAvoidRect[] = [];
      wrap.querySelectorAll<HTMLElement>('.node-tag').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;
        tagRects.push({
          left: Math.round((r.left - rect.left) * 10) / 10,
          top: Math.round((r.top - rect.top) * 10) / 10,
          right: Math.round((r.right - rect.left) * 10) / 10,
          bottom: Math.round((r.bottom - rect.top) * 10) / 10,
        });
      });
      geomRef.current = { width, height, viewportWidth, docTop: rect.top + curScrollY, tagRects };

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
  }, [spec.nodes, lang, overlays]);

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
      const { width, height, viewportWidth, docTop, tagRects } = geomRef.current;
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
        avoidRects: tagRects,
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

  // Автономная аудио-атмосфера блока с полной выгрузкой при уходе в урок или другой раздел.
  useEffect(() => {
    const controller = createBiomeAmbientController(spec.ambientAudio);
    ambientRef.current = controller;

    const syncVisibility = () => {
      controller.setPaused(Boolean(document.hidden));
    };
    syncVisibility();

    const onFirstInteraction = (e: Event) => {
      // Не запускаем новый AudioContext на тапе по кнопке выхода в следующий раздел.
      const target = e.target as Element | null;
      if (target?.closest?.('[data-testid="biome-block-next"]')) return;
      controller.start();
    };

    const wrap = wrapRef.current;
    if (spec.ambientAudio.unlockOnFirstTap && wrap) {
      wrap.addEventListener('pointerdown', onFirstInteraction, { passive: true, capture: true });
      wrap.addEventListener('keydown', onFirstInteraction, { passive: true, capture: true });
    } else if (!spec.ambientAudio.unlockOnFirstTap) {
      controller.start();
    }
    document.addEventListener('visibilitychange', syncVisibility);

    return () => {
      wrap?.removeEventListener('pointerdown', onFirstInteraction, true);
      wrap?.removeEventListener('keydown', onFirstInteraction, true);
      document.removeEventListener('visibilitychange', syncVisibility);
      controller.dispose();
      if (ambientRef.current === controller) {
        ambientRef.current = null;
      }
    };
  }, [spec.id, spec.ambientAudio]);

  useEffect(() => {
    ambientRef.current?.setEnabled(soundEnabled);
  }, [soundEnabled]);

  const trailSegments = useMemo<TrailSegment[]>(() => {
    if (layout.width <= 0 || layout.height <= 0 || layout.nodes.length < 2) return [];
    const segs: TrailSegment[] = [];
    for (let i = 0; i < layout.nodes.length - 1; i++) {
      const a = layout.nodes[i]!;
      const b = layout.nodes[i + 1]!;
      const midY = (a.y + b.y) / 2;
      const done = a.done && b.done;
      segs.push({
        key: `${a.id}->${b.id}`,
        d: `M ${a.x} ${a.y} C ${a.x} ${midY}, ${b.x} ${midY}, ${b.x} ${b.y}`,
        done,
        active: !done && (b.id === currentLessonId || (i === 0 && a.id === currentLessonId && !a.done)),
        toId: b.id,
        yMin: Math.min(a.y, b.y) - 10,
        yMax: Math.max(a.y, b.y) + 10,
      });
    }
    return segs;
  }, [layout.width, layout.height, layout.nodes, currentLessonId]);

  const nextUnitLabel = useMemo(() => {
    if (!spec.nextTarget) return null;
    const loc = locUnitTitle(spec.nextTarget.unit, nextOv);
    return {
      text: `${t('path.section', { n: spec.nextTarget.unitIndex + 1 })} · ${stripStagePrefix(loc.text)}`,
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
      data-short-block={isShortBlock ? '1' : undefined}
      data-testid="biome-block-view"
      style={{ display: 'flex', flexDirection: 'column' }}
    >
      <BiomeBlockBackdrop
        spec={spec}
        width={layout.width}
        height={layout.height}
        viewportWidth={layout.viewportWidth}
        slotRefs={slotRefs}
      />

      {trailSegments.length > 0 && (
        <svg
          className="path-cross-trail"
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          width={layout.width}
          height={layout.height}
          aria-hidden="true"
        >
          {sprouting.size > 0 && (
            <defs>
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
      )}

      <section
        id={spec.id}
        className={`unit${blockHasOpen ? ' has-open-pop' : ''}`}
        data-course-slug={spec.courseSlug}
        style={{ ['--unit' as string]: spec.biome.accent }}
      >
        <div className="path" style={isShortBlock ? { gap: 76, paddingTop: 132 } : undefined}>
          {spec.nodes.map((n, i) => {
            const off = isSavanna ? savannaWaveOffset(i) : module1WaveOffset(i);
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
            const nodeStateAttr = n.locked ? 'locked' : n.done ? 'done' : isCur ? 'current' : 'open';
            const savannaVariant = isSavanna ? resolveSavannaNodeVariant(i, n.kind) : undefined;
            const savannaState = isSavanna ? resolveSavannaNodeState({ done: n.done, isCur, locked: n.locked }) : undefined;
            const jungleVariant = isJungle ? resolveJungleNodeVariant(i, n.kind) : undefined;
            const jungleState = isJungle ? resolveJungleNodeState({ done: n.done, isCur, locked: n.locked }) : undefined;
            const isBolusHere = bolusNodeInBlock && bolusPlacement.anchorId === n.id;
            const isBolusJumpingHere = Boolean(jumpState && isBolusHere);
            const showStars = n.done && !!rec?.done;
            const sproutPlan = sprouting.get(n.id);
            const nodeBoxStyle: CSSProperties = sproutPlan
              ? { left: off, ['--sprout-delay' as string]: `${sproutPlan.nodeDelayMs}ms` }
              : { left: off };

            return (
              <div
                key={n.id}
                data-jungle-node={n.id}
                data-bank={off >= 0 ? 'right' : 'left'}
                data-node-state={nodeStateAttr}
                data-node-kind={nodeKindClass}
                data-node-variant={savannaVariant ?? jungleVariant}
                data-has-stars={showStars ? '1' : undefined}
                data-sprouting={sproutPlan ? '1' : undefined}
                className={`nodebox${isCur ? ' cur' : ''}${n.done ? ' is-done' : ''}${n.locked ? ' is-locked' : ''}${n.kind === 'review' ? ' is-review' : ''}${isBolusHere ? ' has-bolus' : ''}${isOpen ? ' open' : ''}${isBolusJumpingHere ? ' bolus-jumping' : ''}${sproutPlan ? ' sprouting' : ''}`}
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
                <button
                  type="button"
                  className={`node-tag ${tagOnRight ? 'side-r' : 'side-l'}${isCur ? ' cur' : ''}${isBolusHere ? ' has-bolus' : ''}${n.done ? ' done' : ''}${n.locked ? ' locked' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(isOpen ? null : n.id);
                  }}
                  tabIndex={-1}
                  aria-hidden="true"
                >
                  <span className="node-tag-title">{title}</span>
                  {isBolusHere && (
                    <span className="node-tag-meta tabnum">
                      <span className="node-tag-here">{t('modules.here')}</span>
                    </span>
                  )}
                </button>
                {isCur && !isOpen && <span className="bubble">{t('path.start')}</span>}
                {isCur && !isSavanna && !isJungle && (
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
                  type="button"
                  className={`node ${nodeKindClass}${n.locked && n.kind === 'review' ? ' locked' : ''}${isSavanna ? ' is-savanna' : ''}${isJungle ? ' is-jungle' : ''}`}
                  aria-label={isBolusHere ? `${title} — ${t('modules.here')}` : title}
                  aria-expanded={isOpen}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(isOpen ? null : n.id);
                  }}
                >
                  {isSavanna ? (
                    <SavannaNodeArt
                      variant={savannaVariant!}
                      state={savannaState!}
                      kind={n.kind}
                      lesson={n.lesson}
                      indexInUnit={n.indexInUnit}
                    />
                  ) : isJungle ? (
                    <JungleNodeArt
                      variant={jungleVariant!}
                      state={jungleState!}
                      kind={n.kind}
                      lesson={n.lesson}
                      indexInUnit={n.indexInUnit}
                    />
                  ) : n.done ? (
                    <IconCheck />
                  ) : n.kind === 'review' ? (
                    <IconTrophy />
                  ) : (
                    lessonIcon(n.lesson!)
                  )}
                </button>
                {showStars && <BlockStars best={rec.best} />}
                {isFirstGlobalBlock && i === 0 && (
                  <span className="bolus-spot bolus-spot-start" data-bolus-start="1" aria-hidden="true">
                    {bolusStartInBlock && (
                      <span ref={bolusMoverRef} className="bolus-mover" data-bolus-anchor={BOLUS_START_ID}>
                        <Bolus jumping={false} />
                      </span>
                    )}
                  </span>
                )}
                {(n.kind === 'lesson' || n.kind === 'review') && (
                  <span className="bolus-spot bolus-spot-node" data-bolus-node={n.id} aria-hidden="true">
                    {isBolusHere && (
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
                      {n.kind === 'review' ? (
                        t('path.reviewOf', { n: doneExercises(entry.unit, p) })
                      ) : rec?.done ? (
                        <>
                          {t('path.doneSub', { i: n.indexInUnit + 1, total: n.unitTotal })} ·{' '}
                          <Stars5 value={rec.best / 20} size={13} />
                        </>
                      ) : (
                        t('path.lessonOf', { i: n.indexInUnit + 1, n: n.unitTotal })
                      )}
                    </p>
                    <a className="btn" href={go}>
                      {rec?.done ? t('path.again') : t('path.start')}
                    </a>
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
            className="btn"
            href={nextUnitLabel.href}
            data-testid="biome-block-next"
            onClick={() => {
              if (spec.nextTarget) {
                onBeforeExitToUnit?.(spec.nextTarget.unitId);
              }
            }}
            {...(lang !== 'ru' && !nextUnitLabel.translated ? { lang: 'ru' } : {})}
          >
            {nextUnitLabel.text}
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
