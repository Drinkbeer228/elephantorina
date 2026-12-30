/**
 * Чистая детерминированная модель лёгкой живой атмосферы для биомов саванны и джунглей.
 * Без DOM и побочных эффектов — подходит для модульного тестирования и 2D-canvas рендера.
 */

export type AtmosphereBiome = 'savanna' | 'jungle';

export interface AtmosphereParticle {
  kind: 'dust' | 'spore' | 'glint';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  baseAlpha: number;
  phase: number;
  pulseSpeed: number;
  swayAmp: number;
  swaySpeed: number;
  rgb: readonly [number, number, number];
}

export interface SunbeamSpec {
  /** Нормализованная позиция центра луча по горизонтали (0..1). */
  xRatio: number;
  /** Ширина луча как доля ширины области (0..1). */
  widthRatio: number;
  /** Угол наклона в радианах (мягкая диагональ). */
  angleRad: number;
  /** Пиковая прозрачность (очень деликатная). */
  maxAlpha: number;
  phase: number;
  breathSpeed: number;
  rgb: readonly [number, number, number];
}

export interface AtmosphereScene {
  biome: AtmosphereBiome;
  width: number;
  height: number;
  particles: AtmosphereParticle[];
  sunbeams: SunbeamSpec[];
  hasCanopyHalo: boolean;
}

const SAVANNA_PALETTE: readonly (readonly [number, number, number])[] = [
  [255, 240, 196],
  [248, 222, 154],
  [240, 204, 130],
];

const JUNGLE_SPORE_PALETTE: readonly (readonly [number, number, number])[] = [
  [236, 248, 202],
  [214, 240, 174],
  [246, 244, 210],
];

const JUNGLE_GLINT_PALETTE: readonly (readonly [number, number, number])[] = [
  [200, 244, 138],
  [232, 250, 166],
];

export const MAX_DT_SECONDS = 0.05;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createAtmosphereScene(
  biome: AtmosphereBiome,
  width: number,
  height: number,
): AtmosphereScene {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const rng = mulberry32(biome === 'savanna' ? 0x5a7a11a : 0x1a961e5);
  const particles: AtmosphereParticle[] = [];

  if (biome === 'savanna') {
    const count = w < 520 ? 19 : 25;
    for (let i = 0; i < count; i++) {
      particles.push({
        kind: 'dust',
        x: rng() * w,
        y: rng() * h,
        vx: 6 + rng() * 9,
        vy: -2.2 + rng() * 5.2,
        radius: 1.3 + rng() * 1.7,
        baseAlpha: 0.28 + rng() * 0.24,
        phase: rng() * Math.PI * 2,
        pulseSpeed: 0.35 + rng() * 0.45,
        swayAmp: 3 + rng() * 5,
        swaySpeed: 0.28 + rng() * 0.34,
        rgb: SAVANNA_PALETTE[i % SAVANNA_PALETTE.length]!,
      });
    }
    const sunbeams: SunbeamSpec[] = [
      {
        xRatio: 0.24,
        widthRatio: w < 520 ? 0.34 : 0.19,
        angleRad: 0.34,
        maxAlpha: 0.095,
        phase: 0.4,
        breathSpeed: 0.22,
        rgb: [255, 240, 190],
      },
      {
        xRatio: 0.68,
        widthRatio: w < 520 ? 0.28 : 0.16,
        angleRad: 0.32,
        maxAlpha: 0.072,
        phase: 2.9,
        breathSpeed: 0.17,
        rgb: [255, 234, 174],
      },
    ];
    return { biome, width: w, height: h, particles, sunbeams, hasCanopyHalo: false };
  }

  // Джунгли: 22–28 мягких спор/пыльцы + редкие тёпло-зелёные блики (светлячки / просветы листвы)
  const sporeCount = w < 520 ? 16 : 20;
  const glintCount = w < 520 ? 6 : 8;
  for (let i = 0; i < sporeCount; i++) {
    particles.push({
      kind: 'spore',
      x: rng() * w,
      y: rng() * h,
      vx: -3.5 + rng() * 7.5,
      vy: -(2.0 + rng() * 4.2),
      radius: 1.2 + rng() * 1.4,
      baseAlpha: 0.24 + rng() * 0.2,
      phase: rng() * Math.PI * 2,
      pulseSpeed: 0.4 + rng() * 0.4,
      swayAmp: 4 + rng() * 6,
      swaySpeed: 0.32 + rng() * 0.36,
      rgb: JUNGLE_SPORE_PALETTE[i % JUNGLE_SPORE_PALETTE.length]!,
    });
  }
  for (let i = 0; i < glintCount; i++) {
    particles.push({
      kind: 'glint',
      x: w * (0.08 + rng() * 0.84),
      y: h * (0.12 + rng() * 0.76),
      vx: -2.8 + rng() * 5.6,
      vy: -2.2 + rng() * 4.0,
      radius: 1.8 + rng() * 0.9,
      baseAlpha: 0.42 + rng() * 0.24,
      phase: rng() * Math.PI * 2,
      pulseSpeed: 0.55 + rng() * 0.45,
      swayAmp: 5 + rng() * 7,
      swaySpeed: 0.3 + rng() * 0.28,
      rgb: JUNGLE_GLINT_PALETTE[i % JUNGLE_GLINT_PALETTE.length]!,
    });
  }

  return { biome, width: w, height: h, particles, sunbeams: [], hasCanopyHalo: true };
}

export function resizeAtmosphereScene(scene: AtmosphereScene, width: number, height: number): void {
  const nextW = Math.max(1, Math.round(width));
  const nextH = Math.max(1, Math.round(height));
  if (nextW === scene.width && nextH === scene.height) return;
  const sx = nextW / Math.max(1, scene.width);
  const sy = nextH / Math.max(1, scene.height);
  for (const p of scene.particles) {
    p.x *= sx;
    p.y *= sy;
  }
  scene.width = nextW;
  scene.height = nextH;
}

export function stepAtmosphereScene(scene: AtmosphereScene, rawDt: number, elapsedSec: number): void {
  const dt = Math.min(MAX_DT_SECONDS, Math.max(0, Number.isFinite(rawDt) ? rawDt : 0));
  if (dt <= 0) return;
  const pad = 18;
  const { width, height } = scene;
  for (const p of scene.particles) {
    const sway = Math.cos(elapsedSec * p.swaySpeed + p.phase) * p.swayAmp * 0.25;
    p.x += (p.vx + (p.kind === 'dust' ? 0 : sway)) * dt;
    p.y += (p.vy + (p.kind === 'dust' ? sway : 0)) * dt;
    if (p.x > width + pad) p.x = -pad;
    else if (p.x < -pad) p.x = width + pad;
    if (p.y > height + pad) p.y = -pad;
    else if (p.y < -pad) p.y = height + pad;
  }
}

export function computeParticleAlpha(
  p: AtmosphereParticle,
  elapsedSec: number,
  width: number,
  height: number,
): number {
  const margin = Math.min(48, Math.min(width, height) * 0.12);
  const edgeX = Math.min(p.x, width - p.x);
  const edgeY = Math.min(p.y, height - p.y);
  const edgeFade = margin > 0 ? Math.max(0, Math.min(1, Math.min(edgeX, edgeY) / margin)) : 1;

  if (p.kind === 'glint') {
    const wave = Math.sin(elapsedSec * p.pulseSpeed + p.phase);
    const blink = wave > 0 ? Math.pow(wave, 2.4) : 0;
    return p.baseAlpha * blink * edgeFade;
  }
  const breath = 0.65 + 0.35 * Math.sin(elapsedSec * p.pulseSpeed + p.phase);
  return p.baseAlpha * breath * edgeFade;
}

export function computeSunbeamAlpha(beam: SunbeamSpec, elapsedSec: number): number {
  const wave = 0.55 + 0.45 * Math.sin(elapsedSec * beam.breathSpeed + beam.phase);
  return beam.maxAlpha * wave;
}
