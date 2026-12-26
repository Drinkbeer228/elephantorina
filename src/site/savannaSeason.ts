import type { CSSProperties } from 'react';
import type { BankProp, JungleNodeSpot, RiverCrossing } from './jungleLayout';
import type { SavannaSprout, SavannaTuft } from './savannaLife';

export type SavannaSeasonStage = 'dry' | 'sprout' | 'spring' | 'growing' | 'lush';

export interface SavannaSeasonVisual {
  /** Normalized seasonal progress in [0, 1]: 0 dry -> 0.25 sprout -> 0.5 spring -> 0.75 growing -> 1.0 lush. */
  season: number;
  /** Descriptive stage key for debug attributes / inspection. */
  stage: SavannaSeasonStage;
  /** First green shoots & young grass tufts [0..1] — starts emerging around 15% and peaks near 55%. */
  sproutStrength: number;
  /** Thicker meadow grass & young shrubs [0..1] — emerges between 32% and 78%. */
  shrubStrength: number;
  /** Wildflowers & tree blossom visibility [0..1] inside Section 1. */
  bloomStrength: number;
  /** Canopy density / fullness [0.14..1] inside Section 1 (bare woody branches -> full crowns). */
  canopyFullness: number;
  /** Canopy scale multiplier [0.76..1.02] inside Section 1. */
  canopyScale: number;
  /** Woody bare branch visibility multiplier [0.28..1] so dry trees read clearly regardless of preview mode. */
  dryBranchOpacity: number;
  /** How much of Section 1's meadow/oasis greening is unveiled [0..1]. */
  restorationReveal: number;
  /** How much of Section 1's mature forest backdrop/trees replace the arid savanna [0..1]. */
  forestPresence: number;
  /** Ground bank seasonal tint strength [0.14..0.96] (opaque dry ochre soil, softening at lush peak). */
  bankTintOpacity: number;
  /** River seasonal tint strength [0..0.84] (muted calm stream at 0%, vibrant clear blue at 100%). */
  riverTintOpacity: number;
  /** Subtle warm top-sky atmospheric glow multiplier [0.28..1] (never a grey haze veil). */
  warmHazeMultiplier: number;
  /** CSS variables containing Light (`--sf-s1-l-*`) and Dark (`--sf-s1-d-*`) seasonal palettes. */
  cssVars: CSSProperties;
}

interface ThemePaletteStop {
  bankDeep: string;
  bank: string;
  bankHi: string;
  clearing: string;
  riverTop: string;
  riverMid: string;
  riverBot: string;
  riverStream: string;
  grass: string;
  leafDark: string;
  leafMid: string;
  leafLight: string;
  berryOchre: string;
  forestLeafDark: string;
  forestLeafMid: string;
  forestLeafLight: string;
  forestLeafHi: string;
  skyHaze: string;
  skyGlow: string;
}

interface Keyframe<T> {
  at: number;
  value: T;
}

const LIGHT_STOPS: readonly Keyframe<ThemePaletteStop>[] = [
  {
    at: 0,
    // 0% — Authentic sun-baked East African savanna: warm ochre-sand earth, muted sage-olive acacias, calm cerulean-teal stream
    value: {
      bankDeep: '#be8e52',
      bank: '#d8b375',
      bankHi: '#e8cb94',
      clearing: '#f0dfaf',
      riverTop: '#3e8fb0',
      riverMid: '#63b0c9',
      riverBot: '#4c9ebc',
      riverStream: '#9dd8ec',
      grass: '#91763a',
      leafDark: '#5b6640',
      leafMid: '#768352',
      leafLight: '#9ca56c',
      berryOchre: '#c68240',
      forestLeafDark: '#556940',
      forestLeafMid: '#708752',
      forestLeafLight: '#93aa6a',
      forestLeafHi: '#b7ca8c',
      skyHaze: '#f4dfba',
      skyGlow: '#fbe3a8',
    },
  },
  {
    at: 0.25,
    // 25% — First rains: damp golden-ochre soil, richer olive undertones, young green grass tips
    value: {
      bankDeep: '#b49452',
      bank: '#cfb772',
      bankHi: '#e1cf90',
      clearing: '#ece0ab',
      riverTop: '#3899be',
      riverMid: '#5bb8d8',
      riverBot: '#46a6ca',
      riverStream: '#9cdcf2',
      grass: '#818c3f',
      leafDark: '#536e38',
      leafMid: '#708d49',
      leafLight: '#94af63',
      berryOchre: '#d08b3c',
      forestLeafDark: '#4a723d',
      forestLeafMid: '#648f4d',
      forestLeafLight: '#88b266',
      forestLeafHi: '#b0d28c',
      skyHaze: '#f4e6ba',
      skyGlow: '#fbe6a2',
    },
  },
  {
    at: 0.5,
    // 50% — Awakening spring savanna: chartreuse-olive meadows, thickening shrubs, bright wildflowers
    value: {
      bankDeep: '#95b250',
      bank: '#b3cb68',
      bankHi: '#cbe080',
      clearing: '#e2ec9c',
      riverTop: '#32a6d4',
      riverMid: '#56c6ec',
      riverBot: '#40b5e0',
      riverStream: '#9be5fb',
      grass: '#75a33c',
      leafDark: '#528b32',
      leafMid: '#73af44',
      leafLight: '#96cf60',
      berryOchre: '#e2943a',
      forestLeafDark: '#3a8242',
      forestLeafMid: '#58aa54',
      forestLeafLight: '#80cc6c',
      forestLeafHi: '#b0e48e',
      skyHaze: '#f7f0c4',
      skyGlow: '#fde998',
    },
  },
  {
    at: 0.75,
    // 75% — Growing lush savanna: deep verdant turf, rich riverbanks, full airy crowns
    value: {
      bankDeep: '#6aa648',
      bank: '#88bc56',
      bankHi: '#a4d06e',
      clearing: '#cae690',
      riverTop: '#229dd1',
      riverMid: '#41c1ea',
      riverBot: '#2dadde',
      riverStream: '#88e2fc',
      grass: '#669d3b',
      leafDark: '#48832d',
      leafMid: '#68ab3d',
      leafLight: '#8ec955',
      berryOchre: '#e79538',
      forestLeafDark: '#2f7842',
      forestLeafMid: '#4ba354',
      forestLeafLight: '#71c566',
      forestLeafHi: '#a4e080',
      skyHaze: '#fcefba',
      skyGlow: '#fde27c',
    },
  },
  {
    at: 1,
    // 100% — Full mature green savanna oasis harmonized with restored forest
    value: {
      bankDeep: '#459a50',
      bank: '#64ba62',
      bankHi: '#82ce72',
      clearing: '#b8e586',
      riverTop: '#1a9cd4',
      riverMid: '#35bee9',
      riverBot: '#26aad9',
      riverStream: '#7be1fc',
      grass: '#6da73e',
      leafDark: '#4b832f',
      leafMid: '#6cab3d',
      leafLight: '#92cc56',
      berryOchre: '#eb9938',
      forestLeafDark: '#2c7344',
      forestLeafMid: '#48a356',
      forestLeafLight: '#6ec565',
      forestLeafHi: '#a2e080',
      skyHaze: '#fef0b8',
      skyGlow: '#fde073',
    },
  },
];

const DARK_STOPS: readonly Keyframe<ThemePaletteStop>[] = [
  {
    at: 0,
    // 0% Dark — Warm dusk East African savanna: rich espresso-umber earth, muted olive-bronze crowns, calm slate-teal river
    value: {
      bankDeep: '#17110c',
      bank: '#261c14',
      bankHi: '#35271c',
      clearing: '#3c2e1d',
      riverTop: '#16425c',
      riverMid: '#205b7c',
      riverBot: '#184b68',
      riverStream: '#4e96b8',
      grass: '#756034',
      leafDark: '#363b26',
      leafMid: '#4c5234',
      leafLight: '#686d46',
      berryOchre: '#9c6c39',
      forestLeafDark: '#2f3a24',
      forestLeafMid: '#425132',
      forestLeafLight: '#5c6b42',
      forestLeafHi: '#788856',
      skyHaze: '#3a2a1a',
      skyGlow: '#d89b4e',
    },
  },
  {
    at: 0.25,
    // 25% Dark — First rains night: damp earth warming toward olive-moss, brightening stream
    value: {
      bankDeep: '#1a1a12',
      bank: '#29291b',
      bankHi: '#383a24',
      clearing: '#3b3b24',
      riverTop: '#164d6d',
      riverMid: '#226991',
      riverBot: '#19587c',
      riverStream: '#56a8ce',
      grass: '#727c3d',
      leafDark: '#364326',
      leafMid: '#4c5e35',
      leafLight: '#687d45',
      berryOchre: '#b27838',
      forestLeafDark: '#283f26',
      forestLeafMid: '#3b5b36',
      forestLeafLight: '#547a4a',
      forestLeafHi: '#749d60',
      skyHaze: '#393f26',
      skyGlow: '#c9a65e',
    },
  },
  {
    at: 0.5,
    // 50% Dark — Awakening spring night: dark moss meadow, fresh olive crowns
    value: {
      bankDeep: '#182b1c',
      bank: '#243f26',
      bankHi: '#315232',
      clearing: '#39522d',
      riverTop: '#155c82',
      riverMid: '#217eaa',
      riverBot: '#186891',
      riverStream: '#58bade',
      grass: '#648f46',
      leafDark: '#2d5328',
      leafMid: '#46773c',
      leafLight: '#679a54',
      berryOchre: '#c67d2e',
      forestLeafDark: '#1c422f',
      forestLeafMid: '#2b6041',
      forestLeafLight: '#408352',
      forestLeafHi: '#66ae6c',
      skyHaze: '#2b5248',
      skyGlow: '#7dd3fc',
    },
  },
  {
    at: 0.75,
    // 75% Dark — Growing lush night: deep verdant moss, glowing stream
    value: {
      bankDeep: '#142b20',
      bank: '#204530',
      bankHi: '#2c5a3e',
      clearing: '#335a38',
      riverTop: '#166a96',
      riverMid: '#2490c4',
      riverBot: '#1a77a8',
      riverStream: '#5dc9ee',
      grass: '#5d9048',
      leafDark: '#2c5829',
      leafMid: '#487e3e',
      leafLight: '#6ba255',
      berryOchre: '#cc7d2c',
      forestLeafDark: '#184330',
      forestLeafMid: '#266142',
      forestLeafLight: '#3b8453',
      forestLeafHi: '#63af6b',
      skyHaze: '#255d6e',
      skyGlow: '#7dd3fc',
    },
  },
  {
    at: 1,
    // 100% Dark — Full lush savanna oasis night
    value: {
      bankDeep: '#122a23',
      bank: '#1f4b38',
      bankHi: '#296045',
      clearing: '#2d6a4c',
      riverTop: '#1775a8',
      riverMid: '#279ed4',
      riverBot: '#1c83b8',
      riverStream: '#60d4f7',
      grass: '#5b8f4c',
      leafDark: '#2f5b2b',
      leafMid: '#4c8241',
      leafLight: '#6ea657',
      berryOchre: '#cf802c',
      forestLeafDark: '#174330',
      forestLeafMid: '#256241',
      forestLeafLight: '#3a8552',
      forestLeafHi: '#63b06a',
      skyHaze: '#2a7da8',
      skyGlow: '#7dd3fc',
    },
  },
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep01(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (x: number) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function mixHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex(lerp(ar, br, t), lerp(ag, bg, t), lerp(ab, bb, t));
}

function sampleScalarCurve(s: number, stops: readonly Keyframe<number>[]): number {
  const x = clamp01(s);
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i]!;
    const b = stops[i + 1]!;
    if (x <= b.at) {
      const span = Math.max(0.0001, b.at - a.at);
      return round3(lerp(a.value, b.value, (x - a.at) / span));
    }
  }
  return stops[stops.length - 1]!.value;
}

function samplePaletteStop(s: number, stops: readonly Keyframe<ThemePaletteStop>[]): ThemePaletteStop {
  const x = clamp01(s);
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i]!;
    const b = stops[i + 1]!;
    if (x <= b.at) {
      const span = Math.max(0.0001, b.at - a.at);
      const t = clamp01((x - a.at) / span);
      const va = a.value;
      const vb = b.value;
      return {
        bankDeep: mixHex(va.bankDeep, vb.bankDeep, t),
        bank: mixHex(va.bank, vb.bank, t),
        bankHi: mixHex(va.bankHi, vb.bankHi, t),
        clearing: mixHex(va.clearing, vb.clearing, t),
        riverTop: mixHex(va.riverTop, vb.riverTop, t),
        riverMid: mixHex(va.riverMid, vb.riverMid, t),
        riverBot: mixHex(va.riverBot, vb.riverBot, t),
        riverStream: mixHex(va.riverStream, vb.riverStream, t),
        grass: mixHex(va.grass, vb.grass, t),
        leafDark: mixHex(va.leafDark, vb.leafDark, t),
        leafMid: mixHex(va.leafMid, vb.leafMid, t),
        leafLight: mixHex(va.leafLight, vb.leafLight, t),
        berryOchre: mixHex(va.berryOchre, vb.berryOchre, t),
        forestLeafDark: mixHex(va.forestLeafDark, vb.forestLeafDark, t),
        forestLeafMid: mixHex(va.forestLeafMid, vb.forestLeafMid, t),
        forestLeafLight: mixHex(va.forestLeafLight, vb.forestLeafLight, t),
        forestLeafHi: mixHex(va.forestLeafHi, vb.forestLeafHi, t),
        skyHaze: mixHex(va.skyHaze, vb.skyHaze, t),
        skyGlow: mixHex(va.skyGlow, vb.skyGlow, t),
      };
    }
  }
  return stops[stops.length - 1]!.value;
}

export function seasonStageLabel(s: number): SavannaSeasonStage {
  const x = clamp01(s);
  if (x < 0.14) return 'dry';
  if (x < 0.38) return 'sprout';
  if (x < 0.64) return 'spring';
  if (x < 0.88) return 'growing';
  return 'lush';
}

/**
 * Width of the smooth ecological transition zone between Section 1 and Section 2.
 * Spans ~1–1.5 mobile viewports so there is never an abrupt horizontal border.
 */
export const SECTION1_TRANSITION_PRE_PX = 200;
export const SECTION1_TRANSITION_POST_PX = 640;

/**
 * Returns `[startY, endY]` bounds for the smooth ecological blend between Section 1 and Section 2,
 * clamped safely inside `[0, totalHeight]`.
 */
export function getSection1TransitionRange(
  section1EndY: number,
  nextUnitHeight: number,
  totalHeight: number,
): [number, number] {
  const pre = Math.min(SECTION1_TRANSITION_PRE_PX, Math.max(80, section1EndY * 0.24));
  const post = Math.min(SECTION1_TRANSITION_POST_PX, Math.max(180, nextUnitHeight * 0.56));
  const start = Math.max(0, round1(section1EndY - pre));
  const end = Math.min(Math.max(start + 120, totalHeight), round1(section1EndY + post));
  return [start, end];
}

/**
 * Smooth cubic influence factor `[0..1]` of Section 1's seasonal state at coordinate `y`.
 * Returns `1` inside Section 1, smoothly tapers to `0` across `[start, end]`, and stays `0` past `end`.
 */
export function computeSavannaSectionBlend(
  y: number,
  section1EndY: number,
  hasMoreUnits: boolean,
  nextUnitHeight = 1400,
  totalHeight = section1EndY + nextUnitHeight,
): number {
  if (section1EndY <= 0) return 0;
  if (!hasMoreUnits) return 1;
  const [start, end] = getSection1TransitionRange(section1EndY, nextUnitHeight, totalHeight);
  if (y <= start) return 1;
  if (y >= end) return 0;
  return round3(1 - smoothstep01((y - start) / Math.max(1, end - start)));
}

/**
 * Computes continuous visual parameters and dual-theme CSS color tokens
 * for Section 1's dry -> sprout -> spring -> growing -> lush savanna restoration.
 */
export function computeSavannaSeasonVisual(rawSeason: number): SavannaSeasonVisual {
  const season = round3(clamp01(rawSeason));
  const light = samplePaletteStop(season, LIGHT_STOPS);
  const dark = samplePaletteStop(season, DARK_STOPS);

  const sproutStrength = sampleScalarCurve(season, [
    { at: 0, value: 0 },
    { at: 0.12, value: 0.08 },
    { at: 0.25, value: 0.48 },
    { at: 0.5, value: 0.88 },
    { at: 0.75, value: 1 },
    { at: 1, value: 1 },
  ]);
  const shrubStrength = sampleScalarCurve(season, [
    { at: 0, value: 0 },
    { at: 0.25, value: 0.12 },
    { at: 0.5, value: 0.56 },
    { at: 0.75, value: 0.9 },
    { at: 1, value: 1 },
  ]);
  const bloomStrength = sampleScalarCurve(season, [
    { at: 0, value: 0 },
    { at: 0.25, value: 0.06 },
    { at: 0.5, value: 0.58 },
    { at: 0.75, value: 0.88 },
    { at: 1, value: 1 },
  ]);
  const canopyFullness = sampleScalarCurve(season, [
    { at: 0, value: 0.42 },
    { at: 0.25, value: 0.56 },
    { at: 0.5, value: 0.74 },
    { at: 0.75, value: 0.9 },
    { at: 1, value: 1 },
  ]);
  const canopyScale = sampleScalarCurve(season, [
    { at: 0, value: 0.84 },
    { at: 0.25, value: 0.89 },
    { at: 0.5, value: 0.95 },
    { at: 0.75, value: 0.99 },
    { at: 1, value: 1.02 },
  ]);
  const dryBranchOpacity = sampleScalarCurve(season, [
    { at: 0, value: 1 },
    { at: 0.25, value: 0.86 },
    { at: 0.5, value: 0.6 },
    { at: 0.75, value: 0.4 },
    { at: 1, value: 0.28 },
  ]);
  const restorationReveal = sampleScalarCurve(season, [
    { at: 0, value: 0 },
    { at: 0.25, value: 0.22 },
    { at: 0.5, value: 0.54 },
    { at: 0.75, value: 0.84 },
    { at: 1, value: 1 },
  ]);
  const forestPresence = sampleScalarCurve(season, [
    { at: 0, value: 0 },
    { at: 0.25, value: 0.05 },
    { at: 0.5, value: 0.28 },
    { at: 0.75, value: 0.68 },
    { at: 1, value: 1 },
  ]);
  const bankTintOpacity = sampleScalarCurve(season, [
    { at: 0, value: 0.96 },
    { at: 0.25, value: 0.86 },
    { at: 0.5, value: 0.72 },
    { at: 0.75, value: 0.46 },
    { at: 1, value: 0.14 },
  ]);
  const riverTintOpacity = sampleScalarCurve(season, [
    { at: 0, value: 0.82 },
    { at: 0.25, value: 0.58 },
    { at: 0.5, value: 0.34 },
    { at: 0.75, value: 0.14 },
    { at: 1, value: 0 },
  ]);
  const warmHazeMultiplier = sampleScalarCurve(season, [
    { at: 0, value: 0.42 },
    { at: 0.25, value: 0.56 },
    { at: 0.5, value: 0.76 },
    { at: 0.75, value: 0.92 },
    { at: 1, value: 1 },
  ]);

  const cssVars = {
    '--sf-s1-l-bank-deep': light.bankDeep,
    '--sf-s1-l-bank': light.bank,
    '--sf-s1-l-bank-hi': light.bankHi,
    '--sf-s1-l-clearing': light.clearing,
    '--sf-s1-l-river-top': light.riverTop,
    '--sf-s1-l-river-mid': light.riverMid,
    '--sf-s1-l-river-bot': light.riverBot,
    '--sf-s1-l-river-stream': light.riverStream,
    '--sf-s1-l-grass': light.grass,
    '--sf-s1-l-leaf-dark': light.leafDark,
    '--sf-s1-l-leaf-mid': light.leafMid,
    '--sf-s1-l-leaf-light': light.leafLight,
    '--sf-s1-l-berry-ochre': light.berryOchre,
    '--sf-s1-l-fleaf-dark': light.forestLeafDark,
    '--sf-s1-l-fleaf-mid': light.forestLeafMid,
    '--sf-s1-l-fleaf-light': light.forestLeafLight,
    '--sf-s1-l-fleaf-hi': light.forestLeafHi,
    '--sf-s1-l-sky-haze': light.skyHaze,
    '--sf-s1-l-sky-glow': light.skyGlow,

    '--sf-s1-d-bank-deep': dark.bankDeep,
    '--sf-s1-d-bank': dark.bank,
    '--sf-s1-d-bank-hi': dark.bankHi,
    '--sf-s1-d-clearing': dark.clearing,
    '--sf-s1-d-river-top': dark.riverTop,
    '--sf-s1-d-river-mid': dark.riverMid,
    '--sf-s1-d-river-bot': dark.riverBot,
    '--sf-s1-d-river-stream': dark.riverStream,
    '--sf-s1-d-grass': dark.grass,
    '--sf-s1-d-leaf-dark': dark.leafDark,
    '--sf-s1-d-leaf-mid': dark.leafMid,
    '--sf-s1-d-leaf-light': dark.leafLight,
    '--sf-s1-d-berry-ochre': dark.berryOchre,
    '--sf-s1-d-fleaf-dark': dark.forestLeafDark,
    '--sf-s1-d-fleaf-mid': dark.forestLeafMid,
    '--sf-s1-d-fleaf-light': dark.forestLeafLight,
    '--sf-s1-d-fleaf-hi': dark.forestLeafHi,
    '--sf-s1-d-sky-haze': dark.skyHaze,
    '--sf-s1-d-sky-glow': dark.skyGlow,

    '--sf-s1-bank-op': bankTintOpacity,
    '--sf-s1-river-op': riverTintOpacity,
    '--sf-s1-warm-haze': warmHazeMultiplier,
  } as CSSProperties;

  return {
    season,
    stage: seasonStageLabel(season),
    sproutStrength,
    shrubStrength,
    bloomStrength,
    canopyFullness,
    canopyScale,
    dryBranchOpacity,
    restorationReveal,
    forestPresence,
    bankTintOpacity,
    riverTintOpacity,
    warmHazeMultiplier,
    cssVars,
  };
}

/**
 * Computes a local real-progress ecological value `[0..1]` at vertical coordinate `y`
 * strictly from real node completion (`done: boolean`) inside Section 1, keeping active
 * nodes at an intermediate state (~0.42). Does NOT read `PREVIEW_FIRST_SECTION_COMPLETE`.
 */
export function computeRealProgressSeasonAtY(
  y: number,
  nodes: readonly { y: number; done: boolean }[],
  activeIndex?: number,
): number {
  if (nodes.length === 0) return 0;
  const sorted = [...nodes].sort((a, b) => a.y - b.y);
  const score = (i: number): number => {
    const n = sorted[i]!;
    if (n.done) return 1;
    if (activeIndex !== undefined && i === activeIndex) return 0.42;
    return 0;
  };
  if (y <= sorted[0]!.y) return score(0);
  const last = sorted.length - 1;
  if (y >= sorted[last]!.y) return score(last);
  for (let i = 0; i < last; i++) {
    const a = sorted[i]!;
    const b = sorted[i + 1]!;
    if (y >= a.y && y <= b.y) {
      const t = (y - a.y) / Math.max(1, b.y - a.y);
      return round3(lerp(score(i), score(i + 1), smoothstep01(t)));
    }
  }
  return 0;
}

function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function isNearWater(
  x: number,
  y: number,
  riverPts: readonly { x: number; y: number }[],
  centerX: number,
  clearance: number,
): boolean {
  if (riverPts.length === 0) return Math.abs(x - centerX) < clearance;
  let best = Math.abs(x - centerX);
  for (let i = 0; i < riverPts.length; i++) {
    const pt = riverPts[i]!;
    if (Math.abs(pt.y - y) > 48) continue;
    const d = Math.hypot(x - pt.x, y - pt.y);
    if (d < best) best = d;
  }
  return best < clearance;
}

function isNearUiNode(
  x: number,
  y: number,
  nodes: readonly JungleNodeSpot[],
  crossings: readonly RiverCrossing[],
  compact: boolean,
): boolean {
  const nodeR = compact ? 58 : 66;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    if (Math.hypot(x - n.x, y - n.y) < nodeR) return true;
    // Keep away from `.node-tag` directly below the node disc (including 5-star row on mobile)
    if (Math.abs(x - n.x) < (compact ? 84 : 74) && y >= n.y + 18 && y <= n.y + (compact ? 124 : 92)) return true;
    // Keep away from the `"НАЧАТЬ"` bubble & Bolus sprout zone above mobile nodes
    if (compact && Math.abs(x - n.x) < 68 && y >= n.y - 118 && y <= n.y - 24) return true;
  }
  for (let i = 0; i < crossings.length; i++) {
    const c = crossings[i]!;
    if (Math.hypot(x - c.x, y - c.y) < 42) return true;
  }
  return false;
}

export interface SavannaSeasonFloraCluster {
  /** Early green shoots & young grass tufts emerging around 25%. */
  tufts: SavannaTuft[];
  /** Riverbank green grass tufts tracing closer to the water edge as recovery advances. */
  bankTufts: SavannaTuft[];
  /** Thickening bushes & foliage clumps emerging between 32% and 78%. */
  sprouts: SavannaSprout[];
  /** Wildflowers emerging between 42% and 90%. */
  wildflowers: BankProp[];
}

/**
 * Generates Section 1 progressive restoration flora (early sprouts -> riverbank grass -> bushes -> wildflowers)
 * strictly for Section 1 (`y <= maxY`) without obstructing nodes, tags, or crossings.
 */
export function computeSavannaSeasonFlora(input: {
  width: number;
  maxY: number;
  compact: boolean;
  riverHalfWidth: number;
  riverPts: readonly { x: number; y: number }[];
  nodes: readonly JungleNodeSpot[];
  crossings: readonly RiverCrossing[];
}): SavannaSeasonFloraCluster {
  const { width, maxY, compact, riverHalfWidth, riverPts, nodes, crossings } = input;
  const tufts: SavannaTuft[] = [];
  const bankTufts: SavannaTuft[] = [];
  const sprouts: SavannaSprout[] = [];
  const wildflowers: BankProp[] = [];
  if (width <= 0 || maxY < 160) return { tufts, bankTufts, sprouts, wildflowers };

  const centerX = width / 2;
  const clearance = riverHalfWidth + (compact ? 18 : 24);
  const edgePad = compact ? 14 : 22;
  const minY = nodes.length > 0 ? Math.max(compact ? 164 : 108, Math.min(...nodes.map((n) => n.y)) - 34) : 76;
  const spanY = Math.max(120, maxY - minY - 26);
  const count = compact ? 22 : 28;

  for (let i = 0; i < count * 2 && tufts.length < count; i++) {
    const r1 = hash01(811 + i * 17);
    const r2 = hash01(811 + i * 17 + 5);
    const r3 = hash01(811 + i * 17 + 9);
    const r4 = hash01(811 + i * 17 + 13);
    const side = i % 2 === 0 ? -1 : 1;
    const x = round1(
      side < 0
        ? edgePad + r1 * Math.max(20, centerX - clearance - edgePad)
        : centerX + clearance + r1 * Math.max(20, width - edgePad - centerX - clearance),
    );
    const y = round1(minY + ((i / (count * 2)) * 0.9 + 0.1 * r2) * spanY);
    if (y > maxY - 26) continue;
    if (isNearWater(x, y, riverPts, centerX, clearance)) continue;
    if (isNearUiNode(x, y, nodes, crossings, compact)) continue;
    if (tufts.some((o) => Math.hypot(x - o.x, y - o.y) < (compact ? 26 : 34))) continue;

    const flowerTone: SavannaTuft['flowerTone'] = r3 < 0.42 ? 'cream' : r3 < 0.78 ? 'gold' : 'amber';
    tufts.push({
      x,
      y,
      scale: round3((compact ? 0.78 : 0.9) + r4 * 0.3),
      flip: r2 > 0.5,
      variant: (Math.floor(r1 * 3) % 3) as 0 | 1 | 2,
      hasFlower: false,
      flowerTone,
    });

    if (i % 3 === 0 && sprouts.length < (compact ? 8 : 11)) {
      sprouts.push({
        x: round1(x + (r2 - 0.5) * 16),
        y: round1(Math.min(maxY - 26, y + 10)),
        scale: round3((compact ? 0.74 : 0.86) + r3 * 0.26),
        flip: r1 > 0.5,
        kind: i % 6 === 0 ? 'bloomClump' : 'shrub',
      });
    }

    if (i % 3 === 1 && wildflowers.length < (compact ? 7 : 9)) {
      wildflowers.push({
        kind: 'wildflowers',
        x: round1(x),
        y: round1(Math.max(46, y - 4)),
        scale: round3((compact ? 0.74 : 0.88) + r4 * 0.24),
        variant: (Math.floor(r4 * 3) % 3) as 0 | 1 | 2,
        biome: 'jungle',
      });
    }
  }

  // Fresh green tufts hugging the riverbanks closely (just outside water, avoiding nodes/crossings).
  if (riverPts.length > 2) {
    const bankCount = compact ? 14 : 18;
    const step = Math.max(1, Math.floor(riverPts.length / bankCount));
    for (let i = 0; i < riverPts.length && bankTufts.length < bankCount; i += step) {
      const pt = riverPts[i]!;
      if (pt.y < minY || pt.y > maxY - 24) continue;
      const side = i % 2 === 0 ? -1 : 1;
      const r1 = hash01(1401 + i * 19);
      const r2 = hash01(1401 + i * 19 + 5);
      const bx = round1(pt.x + side * (riverHalfWidth + 6 + r1 * 8));
      const by = round1(pt.y + (r2 - 0.5) * 10);
      if (bx < 10 || bx > width - 10) continue;
      if (isNearUiNode(bx, by, nodes, crossings, compact)) continue;
      bankTufts.push({
        x: bx,
        y: by,
        scale: round3((compact ? 0.76 : 0.86) + r1 * 0.22),
        flip: side > 0,
        variant: (Math.floor(r2 * 3) % 3) as 0 | 1 | 2,
        hasFlower: r1 > 0.62,
        flowerTone: r2 > 0.5 ? 'cream' : 'gold',
      });
    }
  }

  return { tufts, bankTufts, sprouts, wildflowers };
}
