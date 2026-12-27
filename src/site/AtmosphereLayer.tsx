import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { subscribeScrollSync } from './activeUnit';
import {
  ATMOSPHERE_MAX_DPR,
  buildAtmosphereSceneData,
  getAtmospherePalette,
  resolveAtmosphereDpr,
  resolveAtmosphereThemeMode,
  resolveAtmosphereZone,
  shouldAnimateAtmosphere,
  type AtmospherePalette,
  type AtmosphereSceneData,
  type AtmosphereState,
  type AtmosphereThemeMode,
} from './atmosphereState';
import type { FireflySpot, JungleUnitBand, PathBiome } from './jungleLayout';
import { DAY_ONLY_THEME, useTheme } from './theme';

export interface AtmosphereLayerProps {
  seedKey: string;
  biome: PathBiome;
  nextBiome?: PathBiome | null;
  transitionStartY?: number | null;
  transitionHeight?: number;
  width: number;
  height: number;
  compact: boolean;
  units?: readonly JungleUnitBand[];
  fireflies?: readonly FireflySpot[];
  season?: number | null;
  warmHazeMultiplier?: number;
  forestAtY?: (y: number) => number;
  prewarmScrollY?: number | null;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function drawRadialEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  innerColor: string,
  midColor: string | null,
  alpha: number,
): void {
  if (rx <= 0 || ry <= 0 || alpha <= 0.004) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.translate(cx, cy);
  ctx.scale(rx, ry);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  grad.addColorStop(0, innerColor);
  if (midColor) {
    grad.addColorStop(0.55, midColor);
  }
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAtmosphereFrame(
  ctx: CanvasRenderingContext2D,
  state: AtmosphereState,
  data: AtmosphereSceneData,
  palette: AtmospherePalette,
  timeSec: number,
  reducedMotion: boolean,
  forestAtY?: (y: number) => number,
): void {
  const { width, viewportHeight, viewportTop, height, compact } = state.viewport;
  if (width <= 0 || viewportHeight <= 0 || height <= 0) return;

  ctx.clearRect(0, 0, width, viewportHeight);

  const isDark = state.themeMode === 'dark';
  const isSavanna = state.zone.biome === 'savanna';
  const t = reducedMotion ? 0 : timeSec;
  const viewY0 = viewportTop;
  const viewY1 = viewportTop + viewportHeight;

  const sampleForest = (y: number): number => {
    if (!isSavanna) return 1;
    return forestAtY ? clamp01(forestAtY(y)) : state.forestMaturity;
  };

  // 1. Светлая тема: мягкое верхнее солнечное свечение и наклонные солнечные лучи
  if (!isDark) {
    if (viewY0 < 920) {
      const breatheA = reducedMotion ? 0.88 : 0.78 + 0.22 * Math.sin(t * ((Math.PI * 2) / 52));
      const breatheB = reducedMotion ? 0.86 : 0.78 + 0.22 * Math.sin(t * ((Math.PI * 2) / 64) + 1.9);
      const shiftA = reducedMotion ? 0 : Math.sin(t * ((Math.PI * 2) / 52)) * 9;
      const shiftB = reducedMotion ? 0 : Math.cos(t * ((Math.PI * 2) / 64)) * 8;
      const topWarm = state.warmHazeMultiplier;

      if (isSavanna) {
        drawRadialEllipse(
          ctx,
          width * 0.26 + shiftA,
          Math.min(180, height * 0.12) - viewY0,
          width * 0.52,
          280,
          palette.sunWashCore,
          palette.sunWashMid,
          breatheA * topWarm,
        );
        drawRadialEllipse(
          ctx,
          width * 0.72 + shiftB,
          Math.min(540, height * 0.34) - viewY0,
          width * 0.44,
          290,
          palette.sunWashCore,
          palette.sunWashMid,
          breatheB * topWarm,
        );
      } else {
        drawRadialEllipse(
          ctx,
          width * 0.34 + shiftA * 0.6,
          Math.min(260, height * 0.16) - viewY0,
          width * 0.46,
          290,
          palette.sunWashCore,
          palette.sunWashMid,
          breatheA,
        );
        drawRadialEllipse(
          ctx,
          width * 0.66 + shiftB * 0.6,
          Math.min(560, height * 0.36) - viewY0,
          width * 0.42,
          300,
          palette.sunWashCore,
          palette.sunWashMid,
          breatheB,
        );
      }
    }

    // Мягкие наклонные солнечные лучи по маршруту
    for (let i = 0; i < data.sunRays.length; i++) {
      const ray = data.sunRays[i]!;
      const localY = ray.y - viewY0;
      if (localY + ray.length < -80 || localY - ray.length > viewportHeight + 80) continue;
      const pulse = reducedMotion ? 0.85 : 0.72 + 0.28 * Math.sin(t * ((Math.PI * 2) / ray.durationSec) + ray.phase);
      const driftX = reducedMotion ? 0 : Math.sin(t * ((Math.PI * 2) / (ray.durationSec * 1.4)) + ray.phase) * 14;
      const alpha = ray.alpha * pulse * (ray.y < 600 ? state.warmHazeMultiplier : 1);
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = clamp01(alpha);
      ctx.translate(ray.x + driftX, localY);
      ctx.rotate(ray.angleRad);
      const halfW = ray.width * 0.5;
      const grad = ctx.createLinearGradient(0, -ray.length * 0.35, 0, ray.length * 0.65);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      grad.addColorStop(0.24, palette.sunRayTop);
      grad.addColorStop(0.62, palette.sunRayMid);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-halfW * 0.52, -ray.length * 0.35);
      ctx.lineTo(halfW * 0.52, -ray.length * 0.35);
      ctx.lineTo(halfW, ray.length * 0.65);
      ctx.lineTo(-halfW, ray.length * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Тёмная тема: заготовка лунного свечения (активируется при выключении DAY_ONLY_THEME)
    drawRadialEllipse(
      ctx,
      width * 0.5,
      Math.min(260, height * 0.18) - viewY0,
      width * 0.48,
      230,
      palette.moonGlowCore,
      palette.moonGlowMid,
      1,
    );
    drawRadialEllipse(
      ctx,
      width * 0.52,
      height * 0.58 - viewY0,
      width * 0.44,
      240,
      palette.moonGlowCore,
      palette.moonGlowMid,
      1,
    );
  }

  // 2. Воздушные вуали / полупрозрачная дымка
  for (let i = 0; i < data.airVeils.length; i++) {
    const v = data.airVeils[i]!;
    if (v.y + v.ry < viewY0 - 90 || v.y - v.ry > viewY1 + 90) continue;
    const wave = reducedMotion ? 0 : Math.sin(t * ((Math.PI * 2) / v.durationSec) + v.phase);
    const dx = wave * v.drift * 0.5;
    const dy = reducedMotion ? 0 : Math.cos(t * ((Math.PI * 2) / v.durationSec) + v.phase) * 2.5;
    const localF = sampleForest(v.y);
    const baseOp = isSavanna ? (localF < 0.55 ? 0.32 : 0.24) : 0.44;
    const op = baseOp * (0.76 + 0.24 * Math.abs(wave));
    const fill = isSavanna && localF < 0.55 && !v.alt ? palette.airVeilPrimary : palette.airVeilSecondary;

    drawRadialEllipse(ctx, v.x + dx, v.y + dy - viewY0, v.rx, v.ry, fill, null, op);
  }

  // 3. Лёгкие плывущие облака
  for (let i = 0; i < data.clouds.length; i++) {
    const c = data.clouds[i]!;
    const marginY = 48 * c.scale;
    if (c.y + marginY < viewY0 - 80 || c.y - marginY > viewY1 + 80) continue;
    const localF = sampleForest(c.y);
    const cloudOp = isSavanna ? clamp01(0.32 - localF * 0.14) : 0.72;
    if (cloudOp <= 0.02) continue;

    const wave = reducedMotion ? 0 : Math.sin(t * ((Math.PI * 2) / c.durationSec) + c.phase);
    const dx = wave * c.drift * 0.5;
    const dy = reducedMotion ? 0 : -1.5 + wave * 1.5;

    ctx.save();
    ctx.globalAlpha = cloudOp;
    ctx.translate(c.x + dx, c.y + dy - viewY0);
    ctx.scale(c.scale, c.scale);

    ctx.fillStyle = palette.cloudBase;
    ctx.beginPath();
    ctx.ellipse(0, 4, 30, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = palette.cloudPuff;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 11, 0, 0, Math.PI * 2);
    ctx.moveTo(-1, -4);
    ctx.ellipse(-16, -4, 15, 9, 0, 0, Math.PI * 2);
    ctx.moveTo(23, -8);
    ctx.ellipse(4, -8, 19, 11, 0, 0, Math.PI * 2);
    ctx.moveTo(33, -3);
    ctx.ellipse(20, -3, 13, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // 4. Далёкие парящие птицы
  for (let i = 0; i < data.birds.length; i++) {
    const b = data.birds[i]!;
    if (b.y + 32 < viewY0 - 60 || b.y - 32 > viewY1 + 60) continue;
    const localF = sampleForest(b.y);
    const birdOp = isSavanna ? clamp01(1 - localF * 0.35) : 0.68;
    if (birdOp <= 0.02) continue;

    const wave = reducedMotion ? 0 : Math.sin(t * ((Math.PI * 2) / b.durationSec) + b.phase);
    const dx = wave * b.glide * 0.5;
    const dy = reducedMotion ? 0 : -wave * 3.5;
    const flap = reducedMotion ? 0 : Math.sin(t * 3.2 + b.phase * 2) * 0.8;

    ctx.save();
    ctx.globalAlpha = birdOp;
    ctx.translate(b.x + dx, b.y + dy - viewY0);
    ctx.scale(b.scale, b.scale);
    ctx.fillStyle = palette.birdFill;

    const drawChevron = (ox: number, oy: number, wingShift: number) => {
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(ox + 4, oy - 4 + wingShift, ox + 8, oy);
      ctx.quadraticCurveTo(ox + 4, oy - 2 + wingShift * 0.5, ox, oy);
      ctx.closePath();
      ctx.fill();
    };
    drawChevron(0, 0, flap);
    drawChevron(12, 5, -flap * 0.8);
    drawChevron(-9, 6, flap * 0.7);
    ctx.restore();
  }

  // 5. Порывы ветра и пыльца/песчинки (скрываются при prefers-reduced-motion, как в CSS)
  if (!reducedMotion && data.breezeGusts.length > 0) {
    for (let i = 0; i < data.breezeGusts.length; i++) {
      const g = data.breezeGusts[i]!;
      if (g.y + 40 < viewY0 - 60 || g.y - 40 > viewY1 + 60) continue;
      const u = ((t / g.durationSec) + g.phase) % 1;
      // Плавное появление и затухание порыва (аналог sv-breeze-drift)
      const alpha = u < 0.22 ? (u / 0.22) * 0.42 : u < 0.62 ? 0.42 - ((u - 0.22) / 0.4) * 0.14 : (1 - u) / 0.38 * 0.28;
      if (alpha <= 0.01) continue;
      const moveX = (u - 0.15) * (g.dx + 14);
      const moveY = -u * 7;

      ctx.save();
      ctx.globalAlpha = clamp01(alpha);
      ctx.translate(g.x + moveX, g.y + moveY - viewY0);
      ctx.scale(g.scale, g.scale);

      ctx.strokeStyle = palette.breezeStroke;
      ctx.lineWidth = 1.15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.quadraticCurveTo(-4, -4, 10, -1);
      ctx.quadraticCurveTo(18, 1, 24, -2);
      ctx.stroke();

      ctx.fillStyle = palette.breezeMote;
      ctx.beginPath();
      ctx.arc(-6, 5, 1.4, 0, Math.PI * 2);
      ctx.arc(14, -5, 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 6. Днём — лёгкая парящая пыльца/солнечные искорки; ночью — заготовка светлячков
  if (!isDark) {
    for (let i = 0; i < data.motes.length; i++) {
      const m = data.motes[i]!;
      if (!m.sunEligible) continue;
      const radius = m.r * (compact ? 2.2 : 2.6);
      if (m.y + radius * 2 < viewY0 - 40 || m.y - radius * 2 > viewY1 + 40) continue;
      const period = m.durationSec + 1.4;
      const wave = reducedMotion ? 0.45 : 0.5 + 0.5 * Math.sin(t * ((Math.PI * 2) / period) + m.phase);
      const dx = reducedMotion ? 0 : wave * 6;
      const dy = reducedMotion ? 0 : wave * 8;
      const op = (0.22 + wave * 0.5) * 0.72 * (m.y < 700 ? state.warmHazeMultiplier : 1);

      drawRadialEllipse(
        ctx,
        m.x + dx,
        m.y + dy - viewY0,
        radius,
        radius,
        palette.sunMoteCore,
        palette.sunMoteHalo,
        op,
      );
    }
  } else {
    // Заготовка светлячков для тёмной темы
    for (let i = 0; i < data.motes.length; i++) {
      const m = data.motes[i]!;
      const haloR = isSavanna ? m.r * (m.warm ? 2.6 : 1.9) : m.warm ? m.r * 5.8 : m.r * 3.8;
      if (m.y + haloR * 2 < viewY0 - 40 || m.y - haloR * 2 > viewY1 + 40) continue;
      const phase = t * ((Math.PI * 2) / m.durationSec) + m.phase;
      const pulse = reducedMotion ? 0.58 : 0.18 + 0.62 * (0.5 + 0.5 * Math.sin(phase));
      const dx = reducedMotion ? 0 : Math.sin(phase * 0.7) * 3;
      const dy = reducedMotion ? 0 : -Math.cos(phase * 0.6) * 4;
      const cx = m.x + dx;
      const cy = m.y + dy - viewY0;

      drawRadialEllipse(
        ctx,
        cx,
        cy,
        haloR,
        haloR,
        palette.fireflyCore,
        palette.fireflyHalo,
        pulse * (isSavanna ? 0.56 : 0.86),
      );
      ctx.save();
      ctx.globalAlpha = clamp01(pulse * (isSavanna ? 0.78 : 0.96));
      ctx.fillStyle = palette.fireflyCore;
      ctx.beginPath();
      ctx.arc(cx, cy, isSavanna ? m.r * 0.62 : m.r * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

/**
 * Лёгкий Canvas-слой атмосферы маршрута поверх SVG-окна (`pointer-events: none`):
 * облака, воздушные вуали, далёкие птицы, ветер/пыльца, мягкие солнечные лучи
 * и заготовка светлячков для тёмной темы.
 */
export function AtmosphereLayer({
  seedKey,
  biome,
  nextBiome = null,
  transitionStartY = null,
  transitionHeight = 0,
  width,
  height,
  compact,
  units,
  fireflies,
  season = null,
  warmHazeMultiplier = 1,
  forestAtY,
  prewarmScrollY = null,
}: AtmosphereLayerProps) {
  const theme = useTheme();
  const [prefersDark, setPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );
  const themeMode: AtmosphereThemeMode = resolveAtmosphereThemeMode(theme, prefersDark, DAY_ONLY_THEME);

  const layerRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const sceneData = useMemo(
    () => buildAtmosphereSceneData({ seedKey, width, height, biome, compact, fireflies }),
    [seedKey, width, height, biome, compact, fireflies],
  );
  const palette = useMemo(() => getAtmospherePalette(biome, themeMode), [biome, themeMode]);

  const propsRef = useRef({
    biome,
    nextBiome,
    transitionStartY,
    transitionHeight,
    width,
    height,
    compact,
    units,
    season,
    warmHazeMultiplier,
    forestAtY,
    themeMode,
    sceneData,
    palette,
  });
  propsRef.current = {
    biome,
    nextBiome,
    transitionStartY,
    transitionHeight,
    width,
    height,
    compact,
    units,
    season,
    warmHazeMultiplier,
    forestAtY,
    themeMode,
    sceneData,
    palette,
  };

  const stateRef = useRef<AtmosphereState>({
    viewport: {
      scrollY: 0,
      viewportTop: 0,
      viewportHeight: Math.min(height, typeof window !== 'undefined' ? window.innerHeight || 900 : 900),
      width,
      height,
      compact,
    },
    themeMode,
    zone: resolveAtmosphereZone({
      units,
      viewportCenterY: 320,
      biome,
      nextBiome,
      transitionStartY,
      transitionHeight,
    }),
    season,
    warmHazeMultiplier,
    forestMaturity: 0,
  });

  const drawNowRef = useRef<((overrideScrollY?: number | null) => void) | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setPrefersDark(mq.matches);
    onChange();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  const isReady = Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0;

  useEffect(() => {
    if (typeof window === 'undefined' || !isReady) return;
    const canvas = canvasRef.current;
    const layerEl = layerRef.current;
    const viewportEl = viewportRef.current;
    if (!canvas || !layerEl || !viewportEl) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reducedMq =
      typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let reducedMotion = Boolean(reducedMq?.matches);
    const readPageHidden = () =>
      Boolean(document.hidden || document.documentElement.classList.contains('is-page-hidden'));
    let pageHidden = readPageHidden();
    let inViewport = true;
    let rafId = 0;
    let lastTs = 0;
    let elapsedSec = 0;
    let backingW = 0;
    let backingH = 0;
    let currentDpr = 1;
    let lastZoneAttr: string | null = null;
    let lastCourseAttr: string | null = null;
    let lastSegmentBiomeAttr: string | null = null;

    const syncMetrics = (overrideScrollY?: number | null) => {
      const p = propsRef.current;
      const layerRect = layerEl.getBoundingClientRect();
      const vpRect = viewportEl.getBoundingClientRect();
      const winH = window.visualViewport?.height || window.innerHeight || 900;
      const docScrollY =
        window.scrollY || document.documentElement?.scrollTop || document.scrollingElement?.scrollTop || 0;
      const effectiveScrollY = overrideScrollY != null ? overrideScrollY : docScrollY;
      const cssW = Math.max(1, Math.round(vpRect.width || p.width));
      const cssH = Math.max(1, Math.round(vpRect.height || Math.min(p.height, winH)));

      let localTop: number;
      if (overrideScrollY != null) {
        const bandDocTop = layerRect.top + docScrollY;
        localTop = overrideScrollY - bandDocTop;
        inViewport = localTop + cssH >= -120 && localTop <= p.height + 120;
      } else {
        // Sticky viewport offset relative to the band top
        localTop = vpRect.top - layerRect.top;
        inViewport = layerRect.bottom >= -120 && layerRect.top <= winH + 120;
      }
      const safeLocalTop = Number.isFinite(localTop) ? localTop : 0;
      const clampedTop = Math.max(0, Math.min(Math.max(0, p.height - cssH), safeLocalTop));
      const centerY = clampedTop + cssH * 0.5;
      const zone = resolveAtmosphereZone({
        units: p.units,
        viewportCenterY: centerY,
        biome: p.biome,
        nextBiome: p.nextBiome,
        transitionStartY: p.transitionStartY,
        transitionHeight: p.transitionHeight,
      });

      stateRef.current = {
        viewport: {
          scrollY: effectiveScrollY,
          viewportTop: clampedTop,
          viewportHeight: cssH,
          width: cssW,
          height: p.height,
          compact: p.compact,
        },
        themeMode: p.themeMode,
        zone,
        season: p.season,
        warmHazeMultiplier: p.warmHazeMultiplier,
        forestMaturity: p.forestAtY ? clamp01(p.forestAtY(centerY)) : p.biome === 'jungle' ? 1 : 0,
      };

      if (zone.zoneId !== lastZoneAttr) {
        lastZoneAttr = zone.zoneId;
        if (zone.zoneId) layerEl.dataset.zone = zone.zoneId;
        else delete layerEl.dataset.zone;
      }
      if (zone.courseSlug !== lastCourseAttr) {
        lastCourseAttr = zone.courseSlug;
        if (zone.courseSlug) layerEl.dataset.courseSlug = zone.courseSlug;
        else delete layerEl.dataset.courseSlug;
      }
      if (zone.unitBiome !== lastSegmentBiomeAttr) {
        lastSegmentBiomeAttr = zone.unitBiome;
        if (zone.unitBiome) layerEl.dataset.segmentBiome = zone.unitBiome;
        else delete layerEl.dataset.segmentBiome;
      }

      const dpr = resolveAtmosphereDpr(window.devicePixelRatio, ATMOSPHERE_MAX_DPR);
      currentDpr = dpr;
      const nextW = Math.max(1, Math.round(cssW * dpr));
      const nextH = Math.max(1, Math.round(cssH * dpr));
      if (nextW !== backingW || nextH !== backingH) {
        backingW = nextW;
        backingH = nextH;
        canvas.width = nextW;
        canvas.height = nextH;
        canvas.dataset.dpr = String(dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const AMBIENT_FRAME_INTERVAL_MS = 45;
    let lastDrawTs = 0;

    const paintOnly = () => {
      if (!inViewport) return;
      ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);
      const p = propsRef.current;
      drawAtmosphereFrame(
        ctx,
        stateRef.current,
        p.sceneData,
        p.palette,
        elapsedSec,
        reducedMotion,
        p.forestAtY,
      );
    };

    const renderFrame = (overrideScrollY?: number | null) => {
      syncMetrics(overrideScrollY);
      if (!inViewport && overrideScrollY == null) return;
      const p = propsRef.current;
      drawAtmosphereFrame(
        ctx,
        stateRef.current,
        p.sceneData,
        p.palette,
        elapsedSec,
        reducedMotion,
        p.forestAtY,
      );
    };

    drawNowRef.current = renderFrame;

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTs = 0;
      lastDrawTs = 0;
    };

    const tick = (ts: number) => {
      rafId = 0;
      if (!shouldAnimateAtmosphere({ reducedMotion, pageHidden, inViewport })) {
        lastTs = 0;
        lastDrawTs = 0;
        return;
      }
      if (lastTs > 0) {
        const dt = Math.min(0.15, Math.max(0, (ts - lastTs) / 1000));
        elapsedSec += dt;
      }
      lastTs = ts;
      if (lastDrawTs === 0 || ts - lastDrawTs >= AMBIENT_FRAME_INTERVAL_MS) {
        lastDrawTs = ts;
        paintOnly();
      }
      if (shouldAnimateAtmosphere({ reducedMotion, pageHidden, inViewport })) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const ensureLoop = () => {
      if (shouldAnimateAtmosphere({ reducedMotion, pageHidden, inViewport })) {
        if (!rafId) {
          lastTs = 0;
          lastDrawTs = 0;
          rafId = window.requestAnimationFrame(tick);
        }
      } else {
        stopLoop();
      }
    };

    // Первичный синхронный кадр (без пустого кадра при монтировании)
    renderFrame();
    ensureLoop();

    const unsubscribeScroll = subscribeScrollSync(() => {
      renderFrame();
      ensureLoop();
    });

    const onVisibility = () => {
      pageHidden = readPageHidden();
      if (pageHidden) {
        stopLoop();
      } else {
        renderFrame();
        ensureLoop();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const htmlObserver =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => {
            const nextHidden = readPageHidden();
            if (nextHidden !== pageHidden) {
              onVisibility();
            }
          })
        : null;
    htmlObserver?.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    const onReducedMotionChange = () => {
      reducedMotion = Boolean(reducedMq?.matches);
      renderFrame();
      ensureLoop();
    };
    if (reducedMq) {
      if (typeof reducedMq.addEventListener === 'function') {
        reducedMq.addEventListener('change', onReducedMotionChange);
      } else {
        reducedMq.addListener(onReducedMotionChange);
      }
    }

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            renderFrame();
            ensureLoop();
          })
        : null;
    resizeObserver?.observe(viewportEl);

    return () => {
      drawNowRef.current = null;
      stopLoop();
      unsubscribeScroll();
      document.removeEventListener('visibilitychange', onVisibility);
      htmlObserver?.disconnect();
      resizeObserver?.disconnect();
      if (reducedMq) {
        if (typeof reducedMq.removeEventListener === 'function') {
          reducedMq.removeEventListener('change', onReducedMotionChange);
        } else {
          reducedMq.removeListener(onReducedMotionChange);
        }
      }
    };
  }, [isReady]);

  // Мгновенная перерисовка при смене параметров полосы, темы, сезона или предпрогрева прыжка
  useLayoutEffect(() => {
    if (!isReady) return;
    drawNowRef.current?.(prewarmScrollY);
  }, [
    isReady,
    biome,
    nextBiome,
    transitionStartY,
    transitionHeight,
    width,
    height,
    compact,
    themeMode,
    season,
    warmHazeMultiplier,
    sceneData,
    palette,
    prewarmScrollY,
  ]);

  if (!isReady) return null;

  return (
    <div
      ref={layerRef}
      className="atmosphere-layer"
      data-biome={biome}
      data-theme-mode={themeMode}
      style={{ pointerEvents: 'none' }}
      aria-hidden="true"
    >
      <div ref={viewportRef} className="atmosphere-viewport" style={{ pointerEvents: 'none' }}>
        <canvas
          ref={canvasRef}
          className="atmosphere-canvas"
          data-testid="atmosphere-canvas"
          style={{ pointerEvents: 'none' }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
