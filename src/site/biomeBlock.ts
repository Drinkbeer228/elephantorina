/**
 * Минимальный контракт автономного блока-главы («биома»), детерминированный
 * фиксированный пул фоновых объектов с рециклингом и контроллер аудио-атмосферы.
 *
 * Не изменяет ID курсов/разделов/уроков, i18n, DAY_ONLY_THEME, роутинг и ключи localStorage.
 */
import type { SiteCourse, SiteUnit } from '../content-model/siteData';
import type { SectionBiome } from '../content-model/pathLayout';
import { unitColor } from './header';
import { isSoundEnabled } from './sound';
import { DAY_ONLY_THEME } from './theme';
import type { UnifiedNodeInfo, UnifiedUnitEntry } from './unifiedPath';

/** Целевой пилотный раздел первого среза («Этап 1. Знакомство»). */
export const PILOT_BLOCK_UNIT_ID = 'unit:slon-1';
/**
 * Известные разделы, переведённые на автономные блоки `BiomeBlockView`
 * (все 9 разделов саванны `slonovedenie` + все 10 разделов джунглей `veterinary`).
 */
export const PILOT_BLOCK_UNIT_IDS: readonly string[] = [
  'unit:slon-1',
  'unit:slon-2',
  'unit:slon-3',
  'unit:slon-4',
  'unit:slon-5',
  'unit:slon-6',
  'unit:slon-7',
  'unit:slon-8',
  'unit:slon-9',
  'unit:veterinary/chemical-immobilization-and-anesthesia',
  'unit:veterinary/eehv-endotheliotropic-herpesvirus-protocols',
  'unit:veterinary/elephant-neonatology-and-calves',
  'unit:veterinary/gastrointestinal-physiology-and-colic',
  'unit:veterinary/podiatry-and-foot-care',
  'unit:veterinary/welfare-and-protected-contact',
  'unit:veterinary/transport-and-adaptation',
  'unit:veterinary/health-monitoring-and-diagnostics',
  'unit:veterinary/quarantine-and-zoonoses',
  'unit:veterinary/field-emergency-care',
];
export const PILOT_BLOCK_COURSE_SLUG = 'slonovedenie';

/**
 * Простой переключатель автономных блоков-глав.
 * Замена на `false` (или URL-флаг `?pilot=0`) мгновенно возвращает старую ленту `JungleScene`.
 */
export const BIOME_BLOCK_PILOT_ENABLED = true;

/**
 * Режим «все разделы на блоках» при включённом `BIOME_BLOCK_PILOT_ENABLED`.
 * Любой раздел (текущие `slonovedenie` + `veterinary` и будущие курсы) рендерится в `BiomeBlockView`.
 */
export const BIOME_BLOCK_ALL_SECTIONS_ENABLED = true;

export type BiomeZoneVariant =
  | 'savanna-1'
  | 'savanna-2'
  | 'savanna-3'
  | 'savanna-4'
  | 'savanna-5'
  | 'savanna-6'
  | 'savanna-7'
  | 'savanna-8'
  | 'savanna-9'
  | 'jungle-entry'
  | 'jungle-deep'
  | 'jungle-clearing'
  | 'default';

export type BiomePropKind =
  | 'acacia'
  | 'bush'
  | 'grass'
  | 'rock'
  | 'pebble'
  | 'cliff'
  | 'lizardRock'
  | 'termiteMound'
  | 'crackedEarth'
  | 'sandHollow'
  | 'saltLick'
  | 'sedgeClump'
  | 'moistGrass'
  | 'softEarth'
  | 'baobab'
  | 'feverAcacia'
  | 'oldAcacia'
  | 'waymarker'
  | 'strataCliff'
  | 'charredTrunk'
  | 'cairn'
  | 'fern'
  | 'monstera'
  | 'palmFrond'
  | 'mossRock'
  | 'mushroom'
  | 'jungleFlower'
  | 'reedCluster'
  | 'mossPatch'
  | 'lilyPad'
  | 'banyanCanopy'
  | 'fallenLog'
  | 'canopyEdge'
  | 'vineBranch'
  | 'buttressRoot';

export type AmbientAudioProfile = 'savanna-day' | 'jungle-day' | 'silent';

export interface BiomeZoneWaterStyle {
  shadowColor?: string;
  shadowOpacityCompact?: number;
  shadowOpacityDesktop?: number;
  shadowWidthCompact?: number;
  shadowWidthDesktop?: number;
  bankColor: string;
  bankOpacityCompact: number;
  bankOpacityDesktop: number;
  bankWidthCompact: number;
  bankWidthDesktop: number;
  waterColor: string;
  waterOpacityCompact: number;
  waterOpacityDesktop: number;
  waterWidthCompact: number;
  waterWidthDesktop: number;
  midColor: string;
  midOpacityCompact: number;
  midOpacityDesktop: number;
  midWidthCompact: number;
  midWidthDesktop: number;
  glintColor: string;
  glintOpacityCompact: number;
  glintOpacityDesktop: number;
  glintWidth: number;
}

export interface BiomeZonePreset {
  variant: BiomeZoneVariant;
  showTopVista: boolean;
  showFarRidges: boolean;
  showSunbeams?: boolean;
  showGroundMist?: boolean;
  corridorOpacity: number;
  washGradient: string | null;
  washOpacity: number;
  compactTopGradient: string;
  compactTopHeight: number;
  water: BiomeZoneWaterStyle;
  propKinds: readonly BiomePropKind[];
  stridePx: number;
}

export interface BiomeBlockNextTarget {
  courseSlug: string;
  unitId: string;
  course: SiteCourse;
  unit: SiteUnit;
  unitIndex: number;
}

export interface BiomeBlockSpec {
  /** Стабильный ID блока = существующий `SiteUnit.id`. */
  id: string;
  /** Курс-владелец для `href.lesson` / `href.guide` и i18n-оверлеев. */
  courseSlug: string;
  courseIndex: number;
  unitIndex: number;
  /** Упорядоченный список узлов блока (уроки + опциональный `review:<unitId>`). */
  nodes: readonly UnifiedNodeInfo[];
  /** Линейный переход к следующему разделу без добавления «Карты». */
  nextTarget: BiomeBlockNextTarget | null;
  /** Визуальный биом и токены (строго дневной режим при `DAY_ONLY_THEME = true`). */
  biome: {
    kind: SectionBiome;
    zoneVariant: BiomeZoneVariant;
    accent: string;
    backdropClass: 'jungle-scene' | 'neutral-section-band';
    dayOnly: boolean;
    season?: number;
  };
  /** Аудио-атмосфера блока (уважает `isSoundEnabled()` из `sound.ts`). */
  ambientAudio: {
    profile: AmbientAudioProfile;
    gain: number;
    unlockOnFirstTap: boolean;
  };
  /** Фиксированный пул фоновых объектов с рециклингом без пересоздания DOM. */
  propPool: {
    size: number;
    stridePx: number;
    kinds: readonly BiomePropKind[];
    seed: number;
  };
}

export interface RecycledPropSlot {
  /** Постоянный индекс слота в фиксированном пуле `0 .. size - 1`. */
  slotIndex: number;
  /** Логический индекс вдоль высоты блока (используется для детерминированного расчёта). */
  virtualIndex: number;
  /** Тип декора, закреплённый за слотом (позволяет не перестраивать SVG при рециклинге). */
  kind: BiomePropKind;
  side: 'left' | 'right';
  x: number;
  y: number;
  scale: number;
  flip: boolean;
  opacity: number;
  visible: boolean;
}

export interface PropAvoidRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const GROUND_LAYER_KINDS: ReadonlySet<BiomePropKind> = new Set([
  'crackedEarth',
  'sandHollow',
  'softEarth',
  'saltLick',
  'mossPatch',
  'lilyPad',
]);

const EDGE_ANCHORED_KINDS: ReadonlySet<BiomePropKind> = new Set([
  'cliff',
  'strataCliff',
  'canopyEdge',
  'vineBranch',
]);

const CANOPY_TREE_KINDS: ReadonlySet<BiomePropKind> = new Set([
  'acacia',
  'baobab',
  'feverAcacia',
  'oldAcacia',
  'charredTrunk',
  'banyanCanopy',
  'palmFrond',
]);

/** Проверяет, рисуется ли проп в нижнем грунтовом слое (под объёмными ориентирами). */
export function isGroundLayerPropKind(kind: BiomePropKind): boolean {
  return GROUND_LAYER_KINDS.has(kind);
}

const SAVANNA_WATER_STANDARD: BiomeZoneWaterStyle = {
  bankColor: '#c79b5e',
  bankOpacityCompact: 0.46,
  bankOpacityDesktop: 0.32,
  bankWidthCompact: 40,
  bankWidthDesktop: 36,
  waterColor: '#5eb2dc',
  waterOpacityCompact: 0.84,
  waterOpacityDesktop: 0.68,
  waterWidthCompact: 28,
  waterWidthDesktop: 24,
  midColor: '#85d0f0',
  midOpacityCompact: 0.72,
  midOpacityDesktop: 0.58,
  midWidthCompact: 16,
  midWidthDesktop: 14,
  glintColor: '#dff4fd',
  glintOpacityCompact: 0.54,
  glintOpacityDesktop: 0.42,
  glintWidth: 6,
};

const SAVANNA_WATER_DRY: BiomeZoneWaterStyle = {
  bankColor: '#b88952',
  bankOpacityCompact: 0.42,
  bankOpacityDesktop: 0.28,
  bankWidthCompact: 34,
  bankWidthDesktop: 30,
  waterColor: '#5eb2dc',
  waterOpacityCompact: 0.68,
  waterOpacityDesktop: 0.52,
  waterWidthCompact: 22,
  waterWidthDesktop: 18,
  midColor: '#85d0f0',
  midOpacityCompact: 0.58,
  midOpacityDesktop: 0.44,
  midWidthCompact: 12,
  midWidthDesktop: 10,
  glintColor: '#dff4fd',
  glintOpacityCompact: 0.42,
  glintOpacityDesktop: 0.32,
  glintWidth: 4.5,
};

const SAVANNA_WATER_LOWLAND: BiomeZoneWaterStyle = {
  bankColor: '#9b8d59',
  bankOpacityCompact: 0.48,
  bankOpacityDesktop: 0.34,
  bankWidthCompact: 44,
  bankWidthDesktop: 40,
  waterColor: '#4da7d2',
  waterOpacityCompact: 0.88,
  waterOpacityDesktop: 0.72,
  waterWidthCompact: 32,
  waterWidthDesktop: 28,
  midColor: '#7ecbeb',
  midOpacityCompact: 0.74,
  midOpacityDesktop: 0.6,
  midWidthCompact: 18,
  midWidthDesktop: 16,
  glintColor: '#e4f7ff',
  glintOpacityCompact: 0.58,
  glintOpacityDesktop: 0.46,
  glintWidth: 6.5,
};

const SAVANNA_WATER_SHADED: BiomeZoneWaterStyle = {
  bankColor: '#ad8d58',
  bankOpacityCompact: 0.44,
  bankOpacityDesktop: 0.3,
  bankWidthCompact: 38,
  bankWidthDesktop: 34,
  waterColor: '#559fc4',
  waterOpacityCompact: 0.76,
  waterOpacityDesktop: 0.6,
  waterWidthCompact: 25,
  waterWidthDesktop: 22,
  midColor: '#82c2df',
  midOpacityCompact: 0.64,
  midOpacityDesktop: 0.5,
  midWidthCompact: 14,
  midWidthDesktop: 12,
  glintColor: '#dff2fb',
  glintOpacityCompact: 0.46,
  glintOpacityDesktop: 0.36,
  glintWidth: 5,
};

const DEFAULT_SAVANNA_PROP_KINDS: readonly BiomePropKind[] = [
  'grass',
  'pebble',
  'bush',
  'rock',
  'grass',
  'acacia',
  'pebble',
  'bush',
  'grass',
  'rock',
  'pebble',
  'bush',
  'grass',
  'acacia',
];

/** Фиксированный 16-слотовый пул зоны 2 (`SAVANNA_ZONE2_ID`: копье, плиты, термитники, грунты). */
const SAVANNA_ZONE2_PROP_KINDS: readonly BiomePropKind[] = [
  'crackedEarth',
  'cliff',
  'grass',
  'lizardRock',
  'sandHollow',
  'bush',
  'termiteMound',
  'pebble',
  'cliff',
  'crackedEarth',
  'lizardRock',
  'grass',
  'termiteMound',
  'sandHollow',
  'bush',
  'cliff',
];

/** Зона 3 (`unit:slon-3`): влажная низина, солончаки, осока и береговой ил. */
const SAVANNA_ZONE3_PROP_KINDS: readonly BiomePropKind[] = [
  'saltLick',
  'sedgeClump',
  'moistGrass',
  'softEarth',
  'termiteMound',
  'pebble',
  'sedgeClump',
  'saltLick',
  'moistGrass',
  'bush',
  'softEarth',
  'grass',
  'sedgeClump',
  'pebble',
];

/** Зона 4 (`unit:slon-4`): тёплые тенистые рощи сборов, баобабы и утоптанные поляны. */
const SAVANNA_ZONE4_PROP_KINDS: readonly BiomePropKind[] = [
  'softEarth',
  'baobab',
  'bush',
  'moistGrass',
  'sandHollow',
  'acacia',
  'pebble',
  'bush',
  'softEarth',
  'baobab',
  'grass',
  'moistGrass',
  'acacia',
  'pebble',
];

/** Зона 5 (`unit:slon-5`): золотистые рощи лихорадочных акаций (`Acacia xanthophloea`). */
const SAVANNA_ZONE5_PROP_KINDS: readonly BiomePropKind[] = [
  'softEarth',
  'feverAcacia',
  'bush',
  'moistGrass',
  'pebble',
  'feverAcacia',
  'grass',
  'softEarth',
  'bush',
  'feverAcacia',
  'moistGrass',
  'pebble',
  'bush',
  'grass',
];

/** Зона 6 (`unit:slon-6`): тихая поляна старых акаций и путевые камни. */
const SAVANNA_ZONE6_PROP_KINDS: readonly BiomePropKind[] = [
  'sandHollow',
  'oldAcacia',
  'waymarker',
  'grass',
  'bush',
  'pebble',
  'oldAcacia',
  'sandHollow',
  'waymarker',
  'grass',
  'bush',
  'oldAcacia',
  'pebble',
  'grass',
];

/** Зона 7 (`unit:slon-7`): древние слоистые скалы, осыпи и эрозионный рельеф. */
const SAVANNA_ZONE7_PROP_KINDS: readonly BiomePropKind[] = [
  'crackedEarth',
  'strataCliff',
  'rock',
  'sandHollow',
  'acacia',
  'grass',
  'strataCliff',
  'pebble',
  'crackedEarth',
  'rock',
  'strataCliff',
  'grass',
  'sandHollow',
  'acacia',
];

/** Зона 8 (`unit:slon-8`): экологическая мозаика, луговые лощины и обугленные стволы с порослью. */
const SAVANNA_ZONE8_PROP_KINDS: readonly BiomePropKind[] = [
  'softEarth',
  'charredTrunk',
  'moistGrass',
  'bush',
  'acacia',
  'grass',
  'softEarth',
  'charredTrunk',
  'bush',
  'moistGrass',
  'acacia',
  'pebble',
  'bush',
  'grass',
];

/** Зона 9 (`unit:slon-9`): светлый пограничный коридор сохранения и каменные туры-ориентиры. */
const SAVANNA_ZONE9_PROP_KINDS: readonly BiomePropKind[] = [
  'softEarth',
  'cairn',
  'grass',
  'acacia',
  'pebble',
  'bush',
  'cairn',
  'softEarth',
  'grass',
  'acacia',
  'pebble',
  'cairn',
  'bush',
  'grass',
];

const JUNGLE_WATER_ENTRY: BiomeZoneWaterStyle = {
  shadowColor: 'var(--jf-canopy-sil, #184229)',
  shadowOpacityCompact: 0.34,
  shadowOpacityDesktop: 0.28,
  shadowWidthCompact: 42,
  shadowWidthDesktop: 44,
  bankColor: 'var(--jf-shore-line, rgba(146,204,118,.78))',
  bankOpacityCompact: 0.44,
  bankOpacityDesktop: 0.34,
  bankWidthCompact: 36,
  bankWidthDesktop: 36,
  waterColor: '#2c9bc2',
  waterOpacityCompact: 0.84,
  waterOpacityDesktop: 0.72,
  waterWidthCompact: 26,
  waterWidthDesktop: 26,
  midColor: '#6dd2eb',
  midOpacityCompact: 0.72,
  midOpacityDesktop: 0.62,
  midWidthCompact: 14,
  midWidthDesktop: 14,
  glintColor: 'var(--jf-river-glint, rgba(255,255,255,.86))',
  glintOpacityCompact: 0.58,
  glintOpacityDesktop: 0.48,
  glintWidth: 5,
};

const JUNGLE_WATER_DEEP: BiomeZoneWaterStyle = {
  shadowColor: '#0e2d1b',
  shadowOpacityCompact: 0.42,
  shadowOpacityDesktop: 0.34,
  shadowWidthCompact: 44,
  shadowWidthDesktop: 46,
  bankColor: 'var(--jf-canopy-deep, #235737)',
  bankOpacityCompact: 0.54,
  bankOpacityDesktop: 0.44,
  bankWidthCompact: 38,
  bankWidthDesktop: 38,
  waterColor: '#1f88b5',
  waterOpacityCompact: 0.86,
  waterOpacityDesktop: 0.74,
  waterWidthCompact: 28,
  waterWidthDesktop: 28,
  midColor: '#56bfe0',
  midOpacityCompact: 0.72,
  midOpacityDesktop: 0.62,
  midWidthCompact: 15,
  midWidthDesktop: 15,
  glintColor: '#c7f2fd',
  glintOpacityCompact: 0.52,
  glintOpacityDesktop: 0.44,
  glintWidth: 5,
};

const JUNGLE_WATER_CLEARING: BiomeZoneWaterStyle = {
  shadowColor: 'var(--jf-canopy-deep, #235737)',
  shadowOpacityCompact: 0.3,
  shadowOpacityDesktop: 0.24,
  shadowWidthCompact: 40,
  shadowWidthDesktop: 42,
  bankColor: 'var(--jf-shore-line, rgba(154,224,122,.82))',
  bankOpacityCompact: 0.48,
  bankOpacityDesktop: 0.38,
  bankWidthCompact: 34,
  bankWidthDesktop: 34,
  waterColor: '#36a8cf',
  waterOpacityCompact: 0.84,
  waterOpacityDesktop: 0.72,
  waterWidthCompact: 25,
  waterWidthDesktop: 25,
  midColor: '#7be1fc',
  midOpacityCompact: 0.74,
  midOpacityDesktop: 0.64,
  midWidthCompact: 14,
  midWidthDesktop: 14,
  glintColor: 'var(--jf-river-glint, rgba(255,255,255,.88))',
  glintOpacityCompact: 0.62,
  glintOpacityDesktop: 0.52,
  glintWidth: 5.5,
};

/** Джунгли — вход под полог (`jungle-entry`): плотные краевые кроны, ветви с лианами, корни, папоротники, брёвна и валуны. */
const JUNGLE_ENTRY_PROP_KINDS: readonly BiomePropKind[] = [
  'mossPatch',
  'canopyEdge',
  'fern',
  'buttressRoot',
  'vineBranch',
  'mossRock',
  'fallenLog',
  'monstera',
  'reedCluster',
  'canopyEdge',
  'jungleFlower',
  'palmFrond',
  'mossPatch',
  'vineBranch',
  'fern',
  'mossRock',
  'buttressRoot',
  'mushroom',
];

/** Джунгли — глубокий лес (`jungle-deep`): густые баньяны, краевые ветви и лианы, корни, замшелые брёвна с грибами и валуны. */
const JUNGLE_DEEP_PROP_KINDS: readonly BiomePropKind[] = [
  'mossPatch',
  'canopyEdge',
  'banyanCanopy',
  'buttressRoot',
  'vineBranch',
  'mushroom',
  'fallenLog',
  'monstera',
  'mossRock',
  'canopyEdge',
  'lilyPad',
  'banyanCanopy',
  'vineBranch',
  'mossPatch',
  'fallenLog',
  'buttressRoot',
  'fern',
  'mossRock',
];

/** Джунгли — солнечная поляна (`jungle-clearing`): цветущие куртины, пальмы, краевые ветви, корни, кувшинки и замшелые брёвна. */
const JUNGLE_CLEARING_PROP_KINDS: readonly BiomePropKind[] = [
  'mossPatch',
  'canopyEdge',
  'jungleFlower',
  'vineBranch',
  'lilyPad',
  'fallenLog',
  'reedCluster',
  'buttressRoot',
  'palmFrond',
  'canopyEdge',
  'jungleFlower',
  'mossPatch',
  'monstera',
  'vineBranch',
  'fern',
  'mossRock',
  'jungleFlower',
  'buttressRoot',
];

/**
 * Декларативная таблица визуальных пресетов зон саванны (`unit:slon-1..9`)
 * и джунглей (`veterinary`: `jungle-entry`, `jungle-deep`, `jungle-clearing`).
 * Использует существующие дневные CSS-токены `--sf-z2-*..--sf-z9-*` и `--jf-*` из `site.css`.
 */
export const BIOME_ZONE_PRESETS: Readonly<Record<BiomeZoneVariant, BiomeZonePreset>> = {
  'savanna-1': {
    variant: 'savanna-1',
    showTopVista: true,
    showFarRidges: true,
    corridorOpacity: 0.72,
    washGradient: null,
    washOpacity: 0,
    compactTopGradient:
      'linear-gradient(180deg, rgba(253,226,146,0.34) 0%, rgba(232,207,160,0.12) 58%, rgba(216,179,117,0) 100%)',
    compactTopHeight: 180,
    water: SAVANNA_WATER_STANDARD,
    propKinds: DEFAULT_SAVANNA_PROP_KINDS,
    stridePx: 128,
  },
  'savanna-2': {
    variant: 'savanna-2',
    showTopVista: false,
    showFarRidges: false,
    corridorOpacity: 0.64,
    washGradient:
      'linear-gradient(180deg, var(--sf-z2-apron, rgba(154,108,62,.36)) 0%, rgba(182,130,74,0.14) 22%, rgba(164,116,66,0.18) 68%, var(--sf-z2-shade, rgba(98,82,48,.24)) 100%)',
    washOpacity: 0.56,
    compactTopGradient:
      'linear-gradient(180deg, rgba(214,162,96,0.28) 0%, rgba(196,144,86,0.12) 58%, rgba(182,130,74,0) 100%)',
    compactTopHeight: 150,
    water: SAVANNA_WATER_DRY,
    propKinds: SAVANNA_ZONE2_PROP_KINDS,
    stridePx: 148,
  },
  'savanna-3': {
    variant: 'savanna-3',
    showTopVista: false,
    showFarRidges: false,
    corridorOpacity: 0.66,
    washGradient:
      'linear-gradient(180deg, var(--sf-z3-edge, rgba(124,132,76,.28)) 0%, var(--sf-z3-salt-glow, rgba(226,216,184,.36)) 34%, var(--sf-z3-mid, rgba(150,152,92,.18)) 72%, var(--sf-z3-damp, rgba(84,96,56,.26)) 100%)',
    washOpacity: 0.54,
    compactTopGradient:
      'linear-gradient(180deg, rgba(198,204,148,0.26) 0%, rgba(176,182,124,0.1) 58%, rgba(176,182,124,0) 100%)',
    compactTopHeight: 150,
    water: SAVANNA_WATER_LOWLAND,
    propKinds: SAVANNA_ZONE3_PROP_KINDS,
    stridePx: 144,
  },
  'savanna-4': {
    variant: 'savanna-4',
    showTopVista: false,
    showFarRidges: false,
    corridorOpacity: 0.66,
    washGradient:
      'linear-gradient(180deg, var(--sf-z4-edge, rgba(132,102,60,.3)) 0%, var(--sf-z4-glade, rgba(224,196,128,.34)) 38%, var(--sf-z4-mid, rgba(164,132,78,.18)) 74%, var(--sf-z4-shade, rgba(72,58,34,.3)) 100%)',
    washOpacity: 0.52,
    compactTopGradient:
      'linear-gradient(180deg, rgba(226,192,126,0.28) 0%, rgba(196,162,100,0.1) 58%, rgba(196,162,100,0) 100%)',
    compactTopHeight: 150,
    water: SAVANNA_WATER_SHADED,
    propKinds: SAVANNA_ZONE4_PROP_KINDS,
    stridePx: 144,
  },
  'savanna-5': {
    variant: 'savanna-5',
    showTopVista: false,
    showFarRidges: false,
    corridorOpacity: 0.65,
    washGradient:
      'linear-gradient(180deg, var(--sf-z5-edge, rgba(154,152,66,.26)) 0%, var(--sf-z5-dapple, rgba(214,202,118,.38)) 36%, var(--sf-z5-mid, rgba(170,164,74,.16)) 74%, var(--sf-z5-shade, rgba(66,64,30,.38)) 100%)',
    washOpacity: 0.54,
    compactTopGradient:
      'linear-gradient(180deg, rgba(224,212,124,0.3) 0%, rgba(194,186,96,0.12) 58%, rgba(194,186,96,0) 100%)',
    compactTopHeight: 150,
    water: SAVANNA_WATER_SHADED,
    propKinds: SAVANNA_ZONE5_PROP_KINDS,
    stridePx: 144,
  },
  'savanna-6': {
    variant: 'savanna-6',
    showTopVista: false,
    showFarRidges: false,
    corridorOpacity: 0.62,
    washGradient:
      'linear-gradient(180deg, var(--sf-z6-edge, rgba(84,78,56,.34)) 0%, var(--sf-z6-hush, rgba(182,168,128,.34)) 38%, var(--sf-z6-mid, rgba(98,90,64,.22)) 72%, var(--sf-z6-shade, rgba(48,42,28,.48)) 100%)',
    washOpacity: 0.48,
    compactTopGradient:
      'linear-gradient(180deg, rgba(194,182,144,0.26) 0%, rgba(152,140,108,0.1) 58%, rgba(152,140,108,0) 100%)',
    compactTopHeight: 150,
    water: SAVANNA_WATER_SHADED,
    propKinds: SAVANNA_ZONE6_PROP_KINDS,
    stridePx: 146,
  },
  'savanna-7': {
    variant: 'savanna-7',
    showTopVista: false,
    showFarRidges: false,
    corridorOpacity: 0.62,
    washGradient:
      'linear-gradient(180deg, var(--sf-z7-edge, rgba(148,84,48,.34)) 0%, var(--sf-z7-scree, rgba(158,100,58,.46)) 34%, var(--sf-z7-mid, rgba(164,104,60,.22)) 72%, var(--sf-z7-shade, rgba(56,42,26,.44)) 100%)',
    washOpacity: 0.54,
    compactTopGradient:
      'linear-gradient(180deg, rgba(196,124,74,0.28) 0%, rgba(176,114,68,0.12) 58%, rgba(176,114,68,0) 100%)',
    compactTopHeight: 150,
    water: SAVANNA_WATER_DRY,
    propKinds: SAVANNA_ZONE7_PROP_KINDS,
    stridePx: 146,
  },
  'savanna-8': {
    variant: 'savanna-8',
    showTopVista: false,
    showFarRidges: false,
    corridorOpacity: 0.66,
    washGradient:
      'linear-gradient(180deg, var(--sf-z8-edge, rgba(96,108,52,.28)) 0%, var(--sf-z8-meadow, rgba(118,132,64,.38)) 40%, var(--sf-z8-mid, rgba(124,132,68,.18)) 74%, var(--sf-z8-ash, rgba(76,64,54,.30)) 100%)',
    washOpacity: 0.52,
    compactTopGradient:
      'linear-gradient(180deg, rgba(162,174,98,0.26) 0%, rgba(138,148,82,0.1) 58%, rgba(138,148,82,0) 100%)',
    compactTopHeight: 150,
    water: SAVANNA_WATER_LOWLAND,
    propKinds: SAVANNA_ZONE8_PROP_KINDS,
    stridePx: 144,
  },
  'savanna-9': {
    variant: 'savanna-9',
    showTopVista: false,
    showFarRidges: false,
    corridorOpacity: 0.7,
    washGradient:
      'linear-gradient(180deg, var(--sf-z9-edge, rgba(162,144,88,.16)) 0%, var(--sf-z9-glade, rgba(234,212,146,.48)) 42%, var(--sf-z9-core, rgba(250,234,178,.22)) 76%, var(--sf-z9-cairn-wash, rgba(138,116,86,.26)) 100%)',
    washOpacity: 0.56,
    compactTopGradient:
      'linear-gradient(180deg, rgba(246,228,166,0.34) 0%, rgba(226,204,142,0.14) 58%, rgba(226,204,142,0) 100%)',
    compactTopHeight: 164,
    water: SAVANNA_WATER_STANDARD,
    propKinds: SAVANNA_ZONE9_PROP_KINDS,
    stridePx: 146,
  },
  'jungle-entry': {
    variant: 'jungle-entry',
    showTopVista: true,
    showFarRidges: true,
    showSunbeams: true,
    showGroundMist: false,
    corridorOpacity: 0.84,
    washGradient:
      'linear-gradient(180deg, rgba(217,242,168,0.26) 0%, rgba(104,188,100,0.08) 28%, rgba(28,82,48,0.18) 74%, rgba(20,58,36,0.34) 100%)',
    washOpacity: 0.62,
    compactTopGradient:
      'linear-gradient(180deg, rgba(224,246,184,0.44) 0%, rgba(140,224,125,0.16) 56%, rgba(71,156,82,0) 100%)',
    compactTopHeight: 176,
    water: JUNGLE_WATER_ENTRY,
    propKinds: JUNGLE_ENTRY_PROP_KINDS,
    stridePx: 112,
  },
  'jungle-deep': {
    variant: 'jungle-deep',
    showTopVista: false,
    showFarRidges: false,
    showSunbeams: false,
    showGroundMist: true,
    corridorOpacity: 0.86,
    washGradient:
      'linear-gradient(180deg, rgba(16,48,30,0.44) 0%, rgba(24,66,41,0.24) 36%, rgba(30,82,50,0.16) 68%, rgba(14,42,26,0.48) 100%)',
    washOpacity: 0.72,
    compactTopGradient:
      'linear-gradient(180deg, rgba(14,42,26,0.44) 0%, rgba(24,66,41,0.16) 54%, rgba(43,107,66,0) 100%)',
    compactTopHeight: 168,
    water: JUNGLE_WATER_DEEP,
    propKinds: JUNGLE_DEEP_PROP_KINDS,
    stridePx: 114,
  },
  'jungle-clearing': {
    variant: 'jungle-clearing',
    showTopVista: true,
    showFarRidges: true,
    showSunbeams: true,
    showGroundMist: false,
    corridorOpacity: 0.8,
    washGradient:
      'linear-gradient(180deg, rgba(232,248,176,0.34) 0%, rgba(154,230,132,0.16) 42%, rgba(217,242,168,0.12) 74%, rgba(35,87,55,0.22) 100%)',
    washOpacity: 0.62,
    compactTopGradient:
      'linear-gradient(180deg, rgba(236,250,186,0.48) 0%, rgba(167,243,144,0.18) 56%, rgba(104,188,100,0) 100%)',
    compactTopHeight: 184,
    water: JUNGLE_WATER_CLEARING,
    propKinds: JUNGLE_CLEARING_PROP_KINDS,
    stridePx: 110,
  },
  default: {
    variant: 'default',
    showTopVista: false,
    showFarRidges: true,
    corridorOpacity: 0.7,
    washGradient: null,
    washOpacity: 0,
    compactTopGradient:
      'linear-gradient(180deg, rgba(253,226,146,0.24) 0%, rgba(232,207,160,0) 100%)',
    compactTopHeight: 150,
    water: SAVANNA_WATER_STANDARD,
    propKinds: JUNGLE_ENTRY_PROP_KINDS,
    stridePx: 136,
  },
};

export function getBiomeZonePreset(variant: BiomeZoneVariant): BiomeZonePreset {
  return BIOME_ZONE_PRESETS[variant] ?? BIOME_ZONE_PRESETS.default;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRand(seed: number, salt: number): number {
  const s = Math.sin(seed * 0.0017 + salt * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Проверяет, переведён ли указанный `unitId` на автономный блок-главу. */
export function isPilotBlockUnitId(unitId: string | null | undefined): boolean {
  if (!unitId) return false;
  if (BIOME_BLOCK_ALL_SECTIONS_ENABLED) return true;
  return PILOT_BLOCK_UNIT_IDS.includes(unitId);
}

/**
 * Стартовая точка Болюса (`BOLUS_START_ID`) принадлежит исключительно самому первому
 * глобальному разделу (`unit:slon-1`), чтобы при нулевом прогрессе Болюс не дублировался
 * в начале последующих автономных блоков.
 */
export function isBolusStartAllowedInBlock(
  spec: Pick<BiomeBlockSpec, 'courseIndex' | 'unitIndex'>,
  globalUnitIndex?: number,
): boolean {
  if (globalUnitIndex !== undefined) return globalUnitIndex === 0;
  return spec.courseIndex === 0 && spec.unitIndex === 0;
}

/** Проверяет, включены ли автономные блоки с поддержкой URL-отката `?pilot=0` / `?pilot=1`. */
export function isBiomeBlockPilotEnabled(
  searchAndHash = '',
  defaultEnabled: boolean = BIOME_BLOCK_PILOT_ENABLED,
): boolean {
  const match = /[?&]pilot=(0|1)(?:[&#]|$)/.exec(searchAndHash);
  if (match) return match[1] === '1';
  return defaultEnabled;
}

/**
 * Определяет, должен ли текущий вход в `PathPage` отрендерить автономный блок-главу
 * вместо общей бесконечной ленты.
 */
export function resolveActivePilotBlockId({
  entries,
  routeSlug,
  routeUnit,
  defaultUnitId,
  pilotEnabled,
}: {
  entries: readonly UnifiedUnitEntry[];
  routeSlug?: string;
  routeUnit?: string;
  defaultUnitId?: string | null;
  pilotEnabled: boolean;
}): string | null {
  if (!pilotEnabled || entries.length === 0) return null;
  const availablePilotIds = new Set(entries.map((e) => e.unit.id).filter((id) => isPilotBlockUnitId(id)));
  if (availablePilotIds.size === 0) return null;

  if (routeUnit) {
    return availablePilotIds.has(routeUnit) ? routeUnit : null;
  }

  if (routeSlug) {
    const firstOfCourse = entries.find((e) => e.course.slug === routeSlug);
    return firstOfCourse && availablePilotIds.has(firstOfCourse.unit.id) ? firstOfCourse.unit.id : null;
  }

  const resolvedDefault = defaultUnitId ?? entries[0]?.unit.id ?? null;
  return resolvedDefault && availablePilotIds.has(resolvedDefault) ? resolvedDefault : null;
}

const SAVANNA_UNIT_VARIANTS: Readonly<Record<string, BiomeZoneVariant>> = {
  'unit:slon-1': 'savanna-1',
  'unit:slon-2': 'savanna-2',
  'unit:slon-3': 'savanna-3',
  'unit:slon-4': 'savanna-4',
  'unit:slon-5': 'savanna-5',
  'unit:slon-6': 'savanna-6',
  'unit:slon-7': 'savanna-7',
  'unit:slon-8': 'savanna-8',
  'unit:slon-9': 'savanna-9',
};

const JUNGLE_UNIT_VARIANTS: Readonly<Record<string, BiomeZoneVariant>> = {
  'unit:veterinary/chemical-immobilization-and-anesthesia': 'jungle-entry',
  'unit:veterinary/eehv-endotheliotropic-herpesvirus-protocols': 'jungle-deep',
  'unit:veterinary/elephant-neonatology-and-calves': 'jungle-clearing',
  'unit:veterinary/gastrointestinal-physiology-and-colic': 'jungle-deep',
  'unit:veterinary/podiatry-and-foot-care': 'jungle-entry',
  'unit:veterinary/welfare-and-protected-contact': 'jungle-clearing',
  'unit:veterinary/transport-and-adaptation': 'jungle-entry',
  'unit:veterinary/health-monitoring-and-diagnostics': 'jungle-deep',
  'unit:veterinary/quarantine-and-zoonoses': 'jungle-deep',
  'unit:veterinary/field-emergency-care': 'jungle-clearing',
};

const JUNGLE_FALLBACK_CYCLE: readonly BiomeZoneVariant[] = ['jungle-entry', 'jungle-deep', 'jungle-clearing'];

function resolveZoneVariant(unitId: string, kind: SectionBiome, unitIndex = 0): BiomeZoneVariant {
  if (kind === 'savanna') return SAVANNA_UNIT_VARIANTS[unitId] ?? 'savanna-1';
  if (kind === 'jungle') {
    return JUNGLE_UNIT_VARIANTS[unitId] ?? JUNGLE_FALLBACK_CYCLE[Math.abs(unitIndex) % JUNGLE_FALLBACK_CYCLE.length]!;
  }
  return 'default';
}

/** Собирает минимальный контракт `BiomeBlockSpec` для указанного раздела. */
export function buildBiomeBlockSpec(
  entry: UnifiedUnitEntry,
  nextEntry: UnifiedUnitEntry | null,
  season?: number,
): BiomeBlockSpec {
  const kind: SectionBiome = entry.biome ?? 'neutral';
  const zoneVariant = resolveZoneVariant(entry.unit.id, kind, entry.unitIndex);
  const preset = getBiomeZonePreset(zoneVariant);
  const accent = entry.theme?.accent ?? unitColor(entry.courseIndex, entry.unitIndex);
  const backdropClass = kind === 'neutral' ? 'neutral-section-band' : 'jungle-scene';
  const propKinds =
    kind === 'savanna' || kind === 'jungle' ? preset.propKinds : DEFAULT_SAVANNA_PROP_KINDS.slice(0, 8);
  const stridePx = kind === 'savanna' || kind === 'jungle' ? preset.stridePx : 136;

  return {
    id: entry.unit.id,
    courseSlug: entry.course.slug,
    courseIndex: entry.courseIndex,
    unitIndex: entry.unitIndex,
    nodes: entry.nodes,
    nextTarget: nextEntry
      ? {
          courseSlug: nextEntry.course.slug,
          unitId: nextEntry.unit.id,
          course: nextEntry.course,
          unit: nextEntry.unit,
          unitIndex: nextEntry.unitIndex,
        }
      : null,
    biome: {
      kind,
      zoneVariant,
      accent,
      backdropClass,
      dayOnly: DAY_ONLY_THEME,
      ...(season !== undefined ? { season: Math.max(0, Math.min(1, season)) } : {}),
    },
    ambientAudio: {
      profile: kind === 'savanna' ? 'savanna-day' : kind === 'jungle' ? 'jungle-day' : 'silent',
      gain: kind === 'savanna' ? 0.032 : kind === 'jungle' ? 0.028 : 0,
      unlockOnFirstTap: true,
    },
    propPool: {
      size: propKinds.length,
      stridePx,
      kinds: propKinds,
      seed: hashString(`${entry.course.slug}:${entry.unit.id}`),
    },
  };
}

/**
 * Вычисляет координаты фиксированного пула слотов (`0 .. size - 1`) для текущего локального скролла.
 * Каждый слот сохраняет свой `slotIndex` и `kind`, чтобы обновление шло строго через CSS `transform`
 * без пересоздания DOM и без layout thrash.
 */
export function computeRecycledPropSlots({
  pool,
  scrollTop,
  viewportHeight,
  containerWidth,
  containerHeight,
  viewportWidth,
  hideEdgeAndTreesOnNarrowDesktop,
  avoidRects,
}: {
  pool: BiomeBlockSpec['propPool'];
  scrollTop: number;
  viewportHeight: number;
  containerWidth: number;
  containerHeight: number;
  viewportWidth?: number;
  hideEdgeAndTreesOnNarrowDesktop?: boolean;
  avoidRects?: readonly PropAvoidRect[];
}): RecycledPropSlot[] {
  const size = Math.max(0, Math.trunc(pool.size));
  if (size === 0) return [];

  const safeW = Number.isFinite(containerWidth) && containerWidth > 0 ? containerWidth : 390;
  const safeVw = Number.isFinite(viewportWidth) && (viewportWidth ?? 0) > 0 ? (viewportWidth as number) : safeW;
  const isDesktop = safeVw > 480;
  const safeH = Number.isFinite(containerHeight) && containerHeight > 0 ? containerHeight : 1400;
  const safeVh = Number.isFinite(viewportHeight) && viewportHeight > 0 ? viewportHeight : 844;
  const safeScroll = Number.isFinite(scrollTop) ? Math.max(0, scrollTop) : 0;
  const stride = Math.max(64, pool.stridePx);

  const topPad = isDesktop ? 210 : 148;
  const botPad = isDesktop ? 108 : 118;
  const usableH = Math.max(stride, safeH - topPad - botPad);
  const totalVirtual = Math.max(1, Math.ceil(usableH / stride) + 1);

  const leadSlots = 2;
  const rawFirst = Math.floor((safeScroll - topPad) / stride) - leadSlots;
  const maxFirst = Math.max(0, totalVirtual - size);
  const firstVirtual = Math.max(0, Math.min(maxFirst, rawFirst));

  const out: RecycledPropSlot[] = new Array(size);
  const viewMinY = safeScroll - stride * 2.5;
  const viewMaxY = safeScroll + safeVh + stride * 2.5;

  const isJunglePool = pool.kinds.some(
    (k) =>
      k === 'banyanCanopy' ||
      k === 'canopyEdge' ||
      k === 'vineBranch' ||
      k === 'buttressRoot' ||
      k === 'fallenLog' ||
      k === 'monstera',
  );
  // И саванна, и джунгли на десктопе используют панорамные фланги (`.savanna-world-flanks` / `.jungle-world-flanks`),
  // поэтому в узкой центральной колонке (`safeW <= 560`) прячем краевые обрезы и высокие кроны,
  // оставляя приземную флору (`fallenLog`, `buttressRoot`, `fern`, `mossRock` и т. д.) для цельной склейки.
  const shouldHideNarrowDesktop = hideEdgeAndTreesOnNarrowDesktop ?? true;

  for (let offset = 0; offset < size; offset++) {
    const virtualIndex = firstVirtual + offset;
    const slotIndex = ((virtualIndex % size) + size) % size;
    const kind = pool.kinds[slotIndex % pool.kinds.length] ?? 'grass';
    const side: 'left' | 'right' = virtualIndex % 2 === 0 ? 'left' : 'right';

    const rX = seededRand(pool.seed, virtualIndex * 7 + 1);
    const rY = seededRand(pool.seed, virtualIndex * 7 + 2);
    const rS = seededRand(pool.seed, virtualIndex * 7 + 3);
    const rF = seededRand(pool.seed, virtualIndex * 7 + 4);

    const isEdgeAnchored = EDGE_ANCHORED_KINDS.has(kind);
    const isGround = GROUND_LAYER_KINDS.has(kind);
    const isCanopyTree = CANOPY_TREE_KINDS.has(kind);

    const isWideDesktop = isDesktop && safeW > 720;

    // Держим декор по внешним флангам за пределами центрального коридора узлов и .node-tag.
    // Краевые кроны/ветви (`canopyEdge`, `vineBranch`) прижимаем к самой кромке экрана без разрыва,
    // а цельные силуэты (`banyanCanopy`, `fallenLog`, `buttressRoot`) держим внутри кадра без «обрезанных медуз».
    let edgeMin = 0.055;
    let edgeSpan = 0.075;
    if (isWideDesktop) {
      if (kind === 'canopyEdge' || kind === 'vineBranch') {
        edgeMin = 0.014;
        edgeSpan = 0.018;
      } else if (kind === 'fallenLog' || kind === 'buttressRoot') {
        edgeMin = 0.055;
        edgeSpan = 0.145;
      } else {
        edgeMin = isCanopyTree ? 0.05 : 0.07;
        edgeSpan = isGround ? 0.21 : 0.19;
      }
    } else if (kind === 'canopyEdge' || kind === 'vineBranch') {
      edgeMin = 0.05;
      edgeSpan = 0.01;
    } else if (kind === 'fallenLog' || kind === 'buttressRoot') {
      edgeMin = 0.068;
      edgeSpan = 0.022;
    } else if (isEdgeAnchored) {
      edgeMin = 0.025;
      edgeSpan = 0.025;
    } else if (kind === 'banyanCanopy' || kind === 'palmFrond') {
      edgeMin = 0.074;
      edgeSpan = 0.022;
    } else if (isCanopyTree) {
      edgeMin = 0.035;
      edgeSpan = 0.04;
    } else if (
      kind === 'termiteMound' ||
      kind === 'lizardRock' ||
      kind === 'waymarker' ||
      kind === 'cairn' ||
      kind === 'mossRock' ||
      kind === 'mushroom' ||
      kind === 'reedCluster'
    ) {
      edgeMin = 0.056;
      edgeSpan = 0.046;
    } else if (isGround) {
      edgeMin = 0.062;
      edgeSpan = 0.078;
    } else if (
      kind === 'bush' ||
      kind === 'rock' ||
      kind === 'sedgeClump' ||
      kind === 'fern' ||
      kind === 'monstera' ||
      kind === 'jungleFlower'
    ) {
      edgeMin = 0.058;
      edgeSpan = 0.052;
    }

    const fracX = side === 'left' ? edgeMin + rX * edgeSpan : 1 - (edgeMin + rX * edgeSpan);
    let x = Math.round(safeW * fracX * 10) / 10;

    const jitterY = (rY - 0.5) * stride * 0.3;
    const y = Math.round((topPad + virtualIndex * stride + jitterY) * 10) / 10;
    const bottomLimit = safeH - (isJunglePool ? 118 : 64);
    const inBounds = virtualIndex < totalVirtual && y >= topPad - 20 && y <= bottomLimit;
    const inWindow = y >= viewMinY && y <= viewMaxY;
    const hiddenOnDesktop =
      shouldHideNarrowDesktop &&
      isDesktop &&
      safeW <= 560 &&
      (isCanopyTree || isEdgeAnchored || (isJunglePool && isGround));

    const baseScale =
      kind === 'canopyEdge' || kind === 'vineBranch'
        ? isWideDesktop
          ? 1.06
          : 0.76
        : kind === 'fallenLog' || kind === 'buttressRoot'
          ? isWideDesktop
            ? 0.92
            : 0.72
          : isEdgeAnchored
            ? 0.78
            : kind === 'banyanCanopy'
              ? isWideDesktop
                ? 0.92
                : 0.66
              : isCanopyTree
                ? isWideDesktop
                  ? 0.94
                  : 0.74
                : kind === 'termiteMound' || kind === 'waymarker' || kind === 'cairn' || kind === 'reedCluster'
                  ? 0.74
                  : kind === 'lizardRock' || kind === 'sedgeClump' || kind === 'mossRock' || kind === 'monstera'
                    ? 0.76
                    : isGround
                      ? 0.8
                      : kind === 'pebble' || kind === 'mushroom' || kind === 'jungleFlower'
                        ? 0.84
                        : 0.8;
    const scaleJitter = isEdgeAnchored || isCanopyTree ? 0.12 : 0.18;
    const scale = Math.round((baseScale + rS * scaleJitter) * 100) / 100;

    let blockedByAvoidRect = false;
    if (avoidRects && avoidRects.length > 0 && inBounds && inWindow && !hiddenOnDesktop) {
      const halfW =
        (kind === 'banyanCanopy'
          ? 44
          : kind === 'canopyEdge' || kind === 'vineBranch'
            ? 34
            : kind === 'palmFrond'
              ? 39
              : kind === 'mossPatch'
                ? 34
                : 32) * scale;
      const halfH =
        (kind === 'canopyEdge' || kind === 'vineBranch'
          ? 46
          : kind === 'banyanCanopy'
            ? 40
            : kind === 'palmFrond'
              ? 34
              : 24) * scale;
      const pad = 4;
      const hitsAny = (cx: number) =>
        avoidRects.some(
          (r) =>
            !(
              cx + halfW + pad < r.left ||
              cx - halfW - pad > r.right ||
              y + halfH + pad < r.top ||
              y - halfH - pad > r.bottom
            ),
        );
      if (hitsAny(x)) {
        const blocking = avoidRects.find(
          (r) =>
            !(
              x + halfW + pad < r.left ||
              x - halfW - pad > r.right ||
              y + halfH + pad < r.top ||
              y - halfH - pad > r.bottom
            ),
        );
        if (blocking) {
          const nudgedX =
            side === 'left'
              ? Math.round((blocking.left - halfW - pad - 2) * 10) / 10
              : Math.round((blocking.right + halfW + pad + 2) * 10) / 10;
          const minAllowedX = isEdgeAnchored ? -halfW * 0.35 : halfW * 0.25;
          const maxAllowedX = isEdgeAnchored ? safeW + halfW * 0.35 : safeW - halfW * 0.25;
          if (nudgedX >= minAllowedX && nudgedX <= maxAllowedX && !hitsAny(nudgedX)) {
            x = nudgedX;
          } else {
            blockedByAvoidRect = true;
          }
        }
      }
    }

    const opacity = isGround
      ? Math.round((0.46 + rS * 0.16) * 100) / 100
      : kind === 'canopyEdge' || kind === 'vineBranch' || kind === 'fallenLog' || kind === 'buttressRoot'
        ? Math.round((0.88 + rS * 0.1) * 100) / 100
        : isEdgeAnchored
          ? Math.round(((isDesktop ? 0.72 : 0.84) + rS * 0.1) * 100) / 100
          : kind === 'pebble' || kind === 'lizardRock'
            ? Math.round((0.72 + rS * 0.16) * 100) / 100
            : Math.round((0.8 + rS * 0.15) * 100) / 100;

    const flip = isEdgeAnchored || kind === 'fallenLog' || kind === 'buttressRoot' ? side === 'right' : rF > 0.5;

    out[slotIndex] = {
      slotIndex,
      virtualIndex,
      kind,
      side,
      x,
      y,
      scale,
      flip,
      opacity,
      visible: inBounds && inWindow && !hiddenOnDesktop && !blockedByAvoidRect,
    };
  }

  return out;
}

export interface BiomeAmbientController {
  /** Запускает или возобновляет атмосферу (безопасно вызывать по первому тапу пользователя). */
  start: () => void;
  /** Синхронизирует состояние со звуком приложения (`sound.ts`) или видимостью вкладки. */
  setEnabled: (enabled: boolean) => void;
  /** Приглушает/возобновляет при скрытии вкладки (`document.hidden`). */
  setPaused: (paused: boolean) => void;
  /** Полная выгрузка: гасит gain, останавливает и отключает все Web Audio узлы и закрывает контекст. */
  dispose: () => void;
  /** Снимок состояния для проверки жизненного цикла. */
  getState: () => { running: boolean; disposed: boolean; unlocked: boolean };
}

interface AudioCtorWindow {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

/**
 * Создаёт лёгкий автономный Web Audio контроллер атмосферы блока.
 * Работает на собственном контексте (не мешает SFX в `sound.ts`), уважает `isSoundEnabled()`
 * и гарантированно освобождает все узлы при быстром входе/выходе из урока.
 */
export function createBiomeAmbientController(
  config: BiomeBlockSpec['ambientAudio'],
  opts?: {
    createContext?: () => AudioContext | null;
    isGlobalSoundEnabled?: () => boolean;
  },
): BiomeAmbientController {
  const checkSound = opts?.isGlobalSoundEnabled ?? isSoundEnabled;
  const targetGain = Math.max(0, Math.min(0.12, config.gain));

  let disposed = false;
  let unlocked = false;
  let enabled = checkSound();
  let paused = false;
  let running = false;

  let ctx: AudioContext | null = null;
  let noiseSource: AudioBufferSourceNode | null = null;
  let filterNode: BiquadFilterNode | null = null;
  let lfoOsc: OscillatorNode | null = null;
  let lfoGain: GainNode | null = null;
  let masterGain: GainNode | null = null;

  const makeContext = (): AudioContext | null => {
    if (opts?.createContext) return opts.createContext();
    if (typeof window === 'undefined') return null;
    const w = window as unknown as AudioCtorWindow;
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return null;
    try {
      return new Ctor();
    } catch {
      return null;
    }
  };

  const applyGain = (rampSec = 0.25) => {
    if (disposed || !ctx || !masterGain) return;
    const active = enabled && !paused && config.profile !== 'silent' && targetGain > 0;
    const now = ctx.currentTime;
    try {
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value || 0.0001), now);
      masterGain.gain.linearRampToValueAtTime(active ? targetGain : 0.0001, now + rampSec);
    } catch {
      /* AudioParam недоступен в закрытом контексте */
    }
  };

  const teardownNodes = () => {
    running = false;
    try {
      noiseSource?.stop();
    } catch {
      /* уже остановлен */
    }
    try {
      lfoOsc?.stop();
    } catch {
      /* уже остановлен */
    }
    try {
      noiseSource?.disconnect();
    } catch {
      /* игнор */
    }
    try {
      filterNode?.disconnect();
    } catch {
      /* игнор */
    }
    try {
      lfoOsc?.disconnect();
    } catch {
      /* игнор */
    }
    try {
      lfoGain?.disconnect();
    } catch {
      /* игнор */
    }
    try {
      masterGain?.disconnect();
    } catch {
      /* игнор */
    }
    noiseSource = null;
    filterNode = null;
    lfoOsc = null;
    lfoGain = null;
    masterGain = null;

    const closing = ctx;
    ctx = null;
    if (closing && closing.state !== 'closed') {
      try {
        closing.close().catch(() => undefined);
      } catch {
        /* игнор */
      }
    }
  };

  const buildGraph = (audioCtx: AudioContext): boolean => {
    try {
      // Мягкий 2-секундный буфер розового/тёплого шума дневного ветра саванны.
      const sampleRate = Math.max(8000, audioCtx.sampleRate || 44100);
      const length = Math.floor(sampleRate * 2);
      const buffer = audioCtx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = (seededRand(i + 17, 13) * 2 - 1) * 0.5;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        // Плавная сшивка краёв петли (первые и последние 256 сэмплов)
        const edge = Math.min(1, i / 256, (length - 1 - i) / 256);
        data[i] = (b0 + b1 + b2) * 1.4 * edge;
      }

      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = config.profile === 'jungle-day' ? 520 : 340;
      filter.Q.value = config.profile === 'jungle-day' ? 0.9 : 0.7;

      const lfo = audioCtx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11;
      const lfoG = audioCtx.createGain();
      lfoG.gain.value = 95;

      const master = audioCtx.createGain();
      master.gain.setValueAtTime(0.0001, audioCtx.currentTime);

      lfo.connect(lfoG);
      lfoG.connect(filter.frequency);
      src.connect(filter);
      filter.connect(master);
      master.connect(audioCtx.destination);

      src.start();
      lfo.start();

      noiseSource = src;
      filterNode = filter;
      lfoOsc = lfo;
      lfoGain = lfoG;
      masterGain = master;
      running = true;
      return true;
    } catch {
      teardownNodes();
      return false;
    }
  };

  const start = () => {
    if (disposed || config.profile === 'silent' || targetGain <= 0) return;
    unlocked = true;
    enabled = checkSound();
    if (!enabled || paused) return;

    if (!ctx) {
      ctx = makeContext();
      if (!ctx) return;
      if (!buildGraph(ctx)) return;
    }

    const activeCtx = ctx;
    if (activeCtx.state === 'suspended') {
      activeCtx
        .resume()
        .then(() => {
          if (disposed || ctx !== activeCtx) {
            teardownNodes();
            return;
          }
          applyGain(0.45);
        })
        .catch(() => undefined);
    } else {
      applyGain(0.45);
    }
  };

  const setEnabled = (nextEnabled: boolean) => {
    enabled = nextEnabled;
    if (disposed) return;
    if (!enabled) {
      applyGain(0.12);
      return;
    }
    if (unlocked && !paused) {
      if (!ctx) start();
      else applyGain(0.35);
    }
  };

  const setPaused = (nextPaused: boolean) => {
    paused = nextPaused;
    if (disposed) return;
    if (paused) {
      applyGain(0.1);
    } else if (unlocked && enabled) {
      if (!ctx) start();
      else applyGain(0.35);
    }
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    if (ctx && masterGain) {
      try {
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(0.0001, now);
      } catch {
        /* игнор */
      }
    }
    teardownNodes();
  };

  return {
    start,
    setEnabled,
    setPaused,
    dispose,
    getState: () => ({ running, disposed, unlocked }),
  };
}
