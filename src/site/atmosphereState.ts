import type { FireflySpot, JungleUnitBand, PathBiome } from './jungleLayout';
import { DAY_ONLY_THEME, type Theme } from './theme';

export type AtmosphereThemeMode = 'light' | 'dark';

export const ATMOSPHERE_MAX_DPR = 2;

export interface AtmosphereViewportState {
  /** Текущий scrollY документа. */
  scrollY: number;
  /** Локальная координата Y верха видимого окна внутри полосы сцены (в px). */
  viewportTop: number;
  /** Высота видимого окна Canvas (в CSS px). */
  viewportHeight: number;
  /** Ширина контейнера сцены (в CSS px). */
  width: number;
  /** Полная высота полосы сцены (в CSS px). */
  height: number;
  /** Компактный (мобильный) режим полосы (`width <= 520`). */
  compact: boolean;
}

export interface AtmosphereZoneState {
  /** Текущий биом полосы (`savanna` или `jungle`). */
  biome: PathBiome;
  /** Идентификатор текущего раздела/зоны в центре видимого окна (например, `unit:slon-2`). */
  zoneId: string | null;
  /** Курс, владеющий активным разделом (сохраняется даже внутри склеенной полосы). */
  courseSlug: string | null;
  /** Собственный биом активного раздела до склейки `mergeAdjacentBiomeBands`. */
  unitBiome: PathBiome | null;
  /** Индекс текущего раздела внутри полосы. */
  unitIndex: number | null;
  /** Следующий биом при стыке полос, если есть переход. */
  nextBiome: PathBiome | null;
  /** Локальная координата Y начала стыка биомов, если есть переход. */
  transitionStartY: number | null;
  /** Высота переходной зоны в px. */
  transitionHeight: number;
}

/** Лёгкий контракт состояния атмосферы для Canvas-слоя (`AtmosphereLayer`). */
export interface AtmosphereState {
  viewport: AtmosphereViewportState;
  themeMode: AtmosphereThemeMode;
  zone: AtmosphereZoneState;
  /** Сезонность первого раздела саванны (0..1), если активна. */
  season: number | null;
  /** Множитель тёплой дымки в верхней зоне саванны. */
  warmHazeMultiplier: number;
  /** Зрелость леса (0..1) в центре текущего окна (для приглушения облаков/птиц в густом лесу). */
  forestMaturity: number;
}

export interface AtmospherePalette {
  cloudPuff: string;
  cloudBase: string;
  airVeilPrimary: string;
  airVeilSecondary: string;
  birdFill: string;
  breezeStroke: string;
  breezeMote: string;
  sunWashCore: string;
  sunWashMid: string;
  sunRayTop: string;
  sunRayMid: string;
  sunMoteCore: string;
  sunMoteHalo: string;
  moonGlowCore: string;
  moonGlowMid: string;
  fireflyCore: string;
  fireflyHalo: string;
}

/**
 * Единая компактная JS-палитра атмосферы для light и dark по биомам.
 * Зеркалит существующие CSS-токены (`--jf-cloud-*`, `--jf-bird-fill`, `--jf-sky-haze`,
 * `--jf-mist-color`, `--jf-beam`, `.sv-breeze-*`), не удаляя их из `site.css`.
 */
export const ATMOSPHERE_PALETTE: Readonly<Record<PathBiome, Readonly<Record<AtmosphereThemeMode, AtmospherePalette>>>> = {
  savanna: {
    light: {
      cloudPuff: 'rgba(255, 250, 236, 0.52)',
      cloudBase: 'rgba(226, 194, 142, 0.26)',
      airVeilPrimary: 'rgba(250, 232, 188, 0.36)',
      airVeilSecondary: 'rgba(248, 240, 218, 0.32)',
      birdFill: 'rgba(76, 48, 26, 0.48)',
      breezeStroke: 'rgba(232, 206, 152, 0.48)',
      breezeMote: 'rgba(244, 224, 174, 0.62)',
      sunWashCore: 'rgba(253, 217, 124, 0.24)',
      sunWashMid: 'rgba(253, 217, 124, 0.09)',
      sunRayTop: 'rgba(255, 244, 206, 0.16)',
      sunRayMid: 'rgba(253, 226, 146, 0.06)',
      sunMoteCore: 'rgba(254, 243, 199, 0.72)',
      sunMoteHalo: 'rgba(253, 230, 138, 0.30)',
      moonGlowCore: 'rgba(125, 211, 252, 0.14)',
      moonGlowMid: 'rgba(56, 189, 248, 0.05)',
      fireflyCore: 'rgba(255, 237, 194, 0.80)',
      fireflyHalo: 'rgba(253, 224, 71, 0.50)',
    },
    dark: {
      cloudPuff: 'rgba(176, 198, 220, 0.12)',
      cloudBase: 'rgba(18, 14, 10, 0.28)',
      airVeilPrimary: 'rgba(216, 156, 82, 0.09)',
      airVeilSecondary: 'rgba(168, 186, 204, 0.12)',
      birdFill: 'rgba(218, 224, 232, 0.34)',
      breezeStroke: 'rgba(196, 174, 128, 0.42)',
      breezeMote: 'rgba(214, 194, 146, 0.52)',
      sunWashCore: 'rgba(216, 156, 82, 0)',
      sunWashMid: 'rgba(216, 156, 82, 0)',
      sunRayTop: 'rgba(216, 156, 82, 0)',
      sunRayMid: 'rgba(216, 156, 82, 0)',
      sunMoteCore: 'rgba(254, 243, 199, 0)',
      sunMoteHalo: 'rgba(253, 230, 138, 0)',
      moonGlowCore: 'rgba(125, 211, 252, 0.14)',
      moonGlowMid: 'rgba(56, 189, 248, 0.05)',
      fireflyCore: 'rgba(255, 237, 194, 0.82)',
      fireflyHalo: 'rgba(253, 224, 71, 0.56)',
    },
  },
  jungle: {
    light: {
      cloudPuff: 'rgba(247, 253, 245, 0.38)',
      cloudBase: 'rgba(196, 226, 210, 0.24)',
      airVeilPrimary: 'rgba(232, 248, 236, 0.42)',
      airVeilSecondary: 'rgba(220, 245, 214, 0.28)',
      birdFill: 'rgba(24, 66, 41, 0.42)',
      breezeStroke: 'rgba(224, 246, 224, 0.32)',
      breezeMote: 'rgba(246, 250, 210, 0.54)',
      sunWashCore: 'rgba(228, 245, 168, 0.12)',
      sunWashMid: 'rgba(228, 245, 168, 0.045)',
      sunRayTop: 'rgba(236, 250, 194, 0.15)',
      sunRayMid: 'rgba(228, 245, 168, 0.05)',
      sunMoteCore: 'rgba(254, 243, 199, 0.72)',
      sunMoteHalo: 'rgba(253, 230, 138, 0.32)',
      moonGlowCore: 'rgba(125, 211, 252, 0.14)',
      moonGlowMid: 'rgba(56, 189, 248, 0.05)',
      fireflyCore: 'rgba(254, 252, 232, 0.92)',
      fireflyHalo: 'rgba(253, 224, 71, 0.65)',
    },
    dark: {
      cloudPuff: 'rgba(148, 198, 224, 0.15)',
      cloudBase: 'rgba(10, 28, 36, 0.28)',
      airVeilPrimary: 'rgba(125, 211, 252, 0.14)',
      airVeilSecondary: 'rgba(56, 189, 248, 0.09)',
      birdFill: 'rgba(186, 230, 253, 0.34)',
      breezeStroke: 'rgba(148, 206, 224, 0.24)',
      breezeMote: 'rgba(198, 236, 246, 0.36)',
      sunWashCore: 'rgba(125, 211, 252, 0)',
      sunWashMid: 'rgba(125, 211, 252, 0)',
      sunRayTop: 'rgba(125, 211, 252, 0)',
      sunRayMid: 'rgba(125, 211, 252, 0)',
      sunMoteCore: 'rgba(254, 243, 199, 0)',
      sunMoteHalo: 'rgba(253, 230, 138, 0)',
      moonGlowCore: 'rgba(125, 211, 252, 0.16)',
      moonGlowMid: 'rgba(56, 189, 248, 0.055)',
      fireflyCore: 'rgba(254, 252, 232, 0.95)',
      fireflyHalo: 'rgba(253, 224, 71, 0.68)',
    },
  },
};

export function getAtmospherePalette(biome: PathBiome, mode: AtmosphereThemeMode): AtmospherePalette {
  return ATMOSPHERE_PALETTE[biome][mode];
}

/**
 * Разрешает эффективный режим темы для Canvas-слоя с учётом `DAY_ONLY_THEME`.
 */
export function resolveAtmosphereThemeMode(
  theme: Theme,
  prefersDark: boolean,
  dayOnly: boolean = DAY_ONLY_THEME,
): AtmosphereThemeMode {
  if (dayOnly) return 'light';
  if (theme === 'dark') return 'dark';
  if (theme === 'auto') return prefersDark ? 'dark' : 'light';
  return 'light';
}

/**
 * Ограничивает `devicePixelRatio` разумным диапазоном `[1, maxDpr]` (по умолчанию `2`),
 * чтобы на экранах 3x/4x мобильных устройств Canvas не перегружал память и GPU.
 */
export function resolveAtmosphereDpr(
  rawDpr: number | undefined,
  maxDpr: number = ATMOSPHERE_MAX_DPR,
): number {
  const safeMax = Number.isFinite(maxDpr) && maxDpr >= 1 ? maxDpr : ATMOSPHERE_MAX_DPR;
  if (rawDpr === undefined || !Number.isFinite(rawDpr) || rawDpr <= 1) return 1;
  return Math.min(safeMax, Math.round(rawDpr * 100) / 100);
}

/**
 * Определяет, должен ли выполняться непрерывный цикл `requestAnimationFrame`
 * (при `prefers-reduced-motion`, скрытой вкладке или вне вьюпорта цикл ставится на паузу).
 */
export function shouldAnimateAtmosphere({
  reducedMotion,
  pageHidden,
  inViewport = true,
}: {
  reducedMotion: boolean;
  pageHidden: boolean;
  inViewport?: boolean;
}): boolean {
  return !reducedMotion && !pageHidden && inViewport;
}

/**
 * Определяет активную биомную/раздельную зону по вертикальной координате центра вьюпорта.
 */
export function resolveAtmosphereZone({
  units,
  viewportCenterY,
  biome,
  nextBiome = null,
  transitionStartY = null,
  transitionHeight = 0,
}: {
  units?: readonly JungleUnitBand[];
  viewportCenterY: number;
  biome: PathBiome;
  nextBiome?: PathBiome | null;
  transitionStartY?: number | null;
  transitionHeight?: number;
}): AtmosphereZoneState {
  let zoneId: string | null = null;
  let courseSlug: string | null = null;
  let unitBiome: PathBiome | null = null;
  let unitIndex: number | null = null;

  if (units && units.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < units.length; i++) {
      const u = units[i]!;
      if (viewportCenterY >= u.yStart && viewportCenterY <= u.yEnd) {
        bestIdx = i;
        bestDist = 0;
        break;
      }
      const dist = viewportCenterY < u.yStart ? u.yStart - viewportCenterY : viewportCenterY - u.yEnd;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    const matched = units[bestIdx];
    if (matched) {
      zoneId = matched.id;
      courseSlug = matched.courseSlug ?? null;
      unitBiome = matched.biome ?? null;
      unitIndex = bestIdx;
    }
  }

  return {
    biome,
    zoneId,
    courseSlug,
    unitBiome,
    unitIndex,
    nextBiome,
    transitionStartY,
    transitionHeight,
  };
}

/** Детерминированный генератор 0..1 из целочисленного сида (совпадает с `ambRand` в JungleScene). */
export function atmosphereRand(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export interface AtmosphereCloud {
  x: number;
  y: number;
  scale: number;
  drift: number;
  durationSec: number;
  phase: number;
  layer: 'high' | 'mid';
}

export interface AtmosphereVeil {
  x: number;
  y: number;
  rx: number;
  ry: number;
  drift: number;
  durationSec: number;
  phase: number;
  alt: boolean;
}

export interface AtmosphereBird {
  x: number;
  y: number;
  scale: number;
  glide: number;
  durationSec: number;
  phase: number;
}

export interface AtmosphereBreezeGust {
  x: number;
  y: number;
  scale: number;
  dx: number;
  durationSec: number;
  phase: number;
}

export interface AtmosphereSunRay {
  x: number;
  y: number;
  width: number;
  length: number;
  angleRad: number;
  alpha: number;
  durationSec: number;
  phase: number;
}

export interface AtmosphereMote {
  x: number;
  y: number;
  r: number;
  durationSec: number;
  phase: number;
  warm: boolean;
  sunEligible: boolean;
}

export interface AtmosphereSceneData {
  clouds: AtmosphereCloud[];
  airVeils: AtmosphereVeil[];
  birds: AtmosphereBird[];
  breezeGusts: AtmosphereBreezeGust[];
  sunRays: AtmosphereSunRay[];
  motes: AtmosphereMote[];
}

export interface BuildAtmosphereSceneInput {
  seedKey: string;
  width: number;
  height: number;
  biome: PathBiome;
  compact: boolean;
  fireflies?: readonly FireflySpot[];
}

/**
 * Детерминированно собирает геометрию лёгких атмосферных слоёв один раз на полосу сцены
 * (облака, воздушные вуали, птицы, порывы ветра/пыльцы, мягкие солнечные лучи и светлячки).
 */
export function buildAtmosphereSceneData({
  seedKey,
  width,
  height,
  biome,
  compact,
  fireflies,
}: BuildAtmosphereSceneInput): AtmosphereSceneData {
  if (width <= 0 || height <= 0) {
    return { clouds: [], airVeils: [], birds: [], breezeGusts: [], sunRays: [], motes: [] };
  }

  const isSavanna = biome === 'savanna';
  const seedBase = seedKey.length * 31 + Math.round(width) + Math.round(height);
  const skySpan = Math.min(200, Math.max(96, Math.round(height * 0.14)));

  // 1. Облака (верхнее небо + разреженные полосы по маршруту)
  const clouds: AtmosphereCloud[] = [];
  const midBands = Math.min(9, Math.floor(Math.max(0, height - 420) / 1450));
  const topClouds = isSavanna ? 3 : 2;
  const cloudCount = topClouds + midBands;
  for (let i = 0; i < cloudCount; i++) {
    const r1 = atmosphereRand(seedBase + i * 7);
    const r2 = atmosphereRand(seedBase + i * 7 + 1);
    const r3 = atmosphereRand(seedBase + i * 7 + 2);
    const isHigh = i % 2 === 0;
    const inUpperSky = i < topClouds;
    const slotX = inUpperSky ? (i + 0.18 + 0.64 * r1) / topClouds : 0.16 + 0.68 * r1;
    const baseY = inUpperSky
      ? Math.round(62 + skySpan * r2)
      : Math.round(480 + ((i - topClouds + 0.35 + 0.35 * r2) / Math.max(1, midBands)) * Math.max(300, height - 760));
    const dur = Math.round((isHigh ? 56 + 22 * r2 : 41 + 15 * r2) * 10) / 10;
    clouds.push({
      x: Math.round(width * (0.08 + 0.84 * slotX)),
      y: baseY,
      scale: (isSavanna ? 0.76 + 0.62 * r3 : 0.68 + 0.52 * r3) * (isHigh ? 1.08 : 0.92),
      drift: Math.round((isHigh ? 44 + 28 * r1 : 28 + 20 * r1) * (compact ? 0.85 : 1) * (i % 3 === 0 ? -1 : 1)),
      durationSec: dur,
      phase: r3 * Math.PI * 2,
      layer: isHigh ? 'high' : 'mid',
    });
  }

  // 2. Воздушные вуали / мягкая дымка
  const veilCount = Math.min(12, Math.max(2, Math.round(height / 1200)));
  const airVeils: AtmosphereVeil[] = [];
  for (let i = 0; i < veilCount; i++) {
    const r1 = atmosphereRand(seedBase + 109 + i * 9);
    const r2 = atmosphereRand(seedBase + 109 + i * 9 + 1);
    const r3 = atmosphereRand(seedBase + 109 + i * 9 + 2);
    const dur = Math.round((46 + 28 * r2) * 10) / 10;
    const y = Math.round(220 + ((i + 0.25 + 0.5 * r1) / veilCount) * Math.max(240, height - 480));
    airVeils.push({
      x: Math.round(width * (0.24 + 0.52 * r2)),
      y,
      rx: Math.round(width * (0.44 + 0.2 * r3)),
      ry: Math.round(isSavanna ? 58 + 22 * r1 : 48 + 20 * r1),
      drift: Math.round((22 + 24 * r1) * (i % 2 === 0 ? 1 : -1)),
      durationSec: dur,
      phase: r3 * Math.PI * 2,
      alt: i % 2 === 1,
    });
  }

  // 3. Далёкие парящие птицы
  const birds: AtmosphereBird[] = [];
  const birdCount = Math.min(5, isSavanna ? Math.max(3, Math.round(height / 3600)) : Math.max(2, Math.round(height / 3600)));
  for (let i = 0; i < birdCount; i++) {
    const r1 = atmosphereRand(seedBase + 53 + i * 5);
    const r2 = atmosphereRand(seedBase + 53 + i * 5 + 1);
    const r3 = atmosphereRand(seedBase + 53 + i * 5 + 2);
    const slotX = (i + 0.22 + 0.56 * r1) / birdCount;
    const yBand =
      i >= 2 && height > 1400
        ? Math.round(420 + ((i - 1.5) / Math.max(1, birdCount - 2)) * Math.max(400, height - 900) + (r2 - 0.5) * 180)
        : Math.round(84 + skySpan * r2);
    const dur = Math.round((44 + 24 * r2) * 10) / 10;
    birds.push({
      x: Math.round(width * (0.14 + 0.72 * slotX)),
      y: yBand,
      scale: 0.85 + 0.42 * r3,
      glide: Math.round((34 + 24 * r1) * (i % 2 === 0 ? 1 : -1)),
      durationSec: dur,
      phase: r3 * Math.PI * 2,
    });
  }

  // 4. Порывы ветра и пыльца/песчинки (ранее 8 SVG-порывов в саванне + лёгкий ветер в джунглях)
  const breezeGusts: AtmosphereBreezeGust[] = [];
  if (height > 600) {
    const gustCount = isSavanna ? 8 : Math.min(6, Math.max(3, Math.round(height / 1400)));
    for (let i = 0; i < gustCount; i++) {
      const frac = (i + 0.52) / gustCount;
      const y = Math.round(height * frac * 0.88 + 260);
      const onRight = i % 2 === 0;
      const x = Math.round(
        onRight
          ? width * 0.72 + (atmosphereRand(i * 17 + 3) - 0.5) * 44
          : width * 0.24 + (atmosphereRand(i * 19 + 7) - 0.5) * 44,
      );
      const dur = Math.round((9.4 + atmosphereRand(i * 23 + 11) * 4.6) * 10) / 10;
      breezeGusts.push({
        x,
        y,
        scale: compact ? 0.88 : 1.08,
        dx: onRight ? 28 : 34,
        durationSec: dur,
        phase: atmosphereRand(i * 31 + 5),
      });
    }
  }

  // 5. Мягкие солнечные лучи (дневная тема)
  const sunRays: AtmosphereSunRay[] = [];
  const rayBands = Math.min(8, Math.max(2, Math.round(height / 2400)));
  for (let i = 0; i < rayBands; i++) {
    const r1 = atmosphereRand(seedBase + 313 + i * 11);
    const r2 = atmosphereRand(seedBase + 313 + i * 11 + 3);
    const y = i === 0 ? 110 : Math.round(280 + ((i + 0.15) / rayBands) * Math.max(400, height - 520));
    sunRays.push({
      x: Math.round(width * (i % 2 === 0 ? 0.18 + r1 * 0.28 : 0.56 + r1 * 0.28)),
      y,
      width: Math.round((compact ? 72 : 112) + r2 * (compact ? 42 : 68)),
      length: Math.round((compact ? 260 : 340) + r1 * 120),
      angleRad: (isSavanna ? 0.34 : 0.26) + (r2 - 0.5) * 0.08,
      alpha: isSavanna ? 0.72 : 0.58,
      durationSec: Math.round((28 + r2 * 18) * 10) / 10,
      phase: r1 * Math.PI * 2,
    });
  }

  // 6. Пыльца/солнечные искорки днём + светлячки для тёмной темы
  const motes: AtmosphereMote[] = [];
  if (fireflies && fireflies.length > 0) {
    for (let i = 0; i < fireflies.length; i++) {
      const f = fireflies[i]!;
      motes.push({
        x: f.x,
        y: f.y,
        r: f.r,
        durationSec: Math.max(2.6, f.duration),
        phase: (f.delay / Math.max(1, f.duration)) * Math.PI * 2,
        warm: Boolean(f.warm),
        sunEligible: i % 2 === 0,
      });
    }
  } else {
    const fallbackCount = Math.min(28, Math.max(8, Math.round(height / 420)));
    for (let i = 0; i < fallbackCount; i++) {
      const r1 = atmosphereRand(seedBase + 701 + i * 13);
      const r2 = atmosphereRand(seedBase + 701 + i * 13 + 2);
      const r3 = atmosphereRand(seedBase + 701 + i * 13 + 5);
      motes.push({
        x: Math.round(width * (0.1 + r1 * 0.8)),
        y: Math.round(120 + ((i + r2 * 0.7) / fallbackCount) * Math.max(200, height - 220)),
        r: 1.4 + r3 * 1.4,
        durationSec: 4.2 + r2 * 3.4,
        phase: r3 * Math.PI * 2,
        warm: i % 3 === 0,
        sunEligible: i % 2 === 0,
      });
    }
  }

  return { clouds, airVeils, birds, breezeGusts, sunRays, motes };
}
