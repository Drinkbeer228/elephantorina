import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  buildRiverScene,
  findUnitBand,
  SAVANNA_ZONE2_ID,
  SAVANNA_ZONE3_ID,
  SAVANNA_ZONE4_ID,
  SAVANNA_ZONE5_ID,
  SAVANNA_ZONE6_ID,
  SAVANNA_ZONE7_ID,
  SAVANNA_ZONE8_ID,
  SAVANNA_ZONE9_ID,
  type BankProp,
  type JungleNodeSpot,
  type JungleSepSpot,
  type JungleUnitBand,
  type PathBiome,
  type RiverCrossing,
  type RiverFeature,
} from './jungleLayout';
import {
  SavannaLifeSprout,
  SavannaLifeTuft,
  SavannaPropArt,
  SavannaRiverFeatureArt,
  StoneFordCrossing,
} from './SavannaArt';
import { computeJungleLife } from './jungleLife';
import {
  buildEcologicalStopProfile,
  computeSavannaLife,
  computeSavannaRiverVitalityStops,
} from './savannaLife';
import {
  computeRealProgressSeasonAtY,
  computeSavannaSeasonFlora,
  computeSavannaSeasonVisual,
  computeSavannaSectionBlend,
  getSection1TransitionRange,
  smoothstep01,
} from './savannaSeason';
import {
  buildRiverShoals,
  buildRiverSubpath,
  computeSvgMountWindow,
  isBandInWindow,
  isPointInWindow,
  quantizeViewportBand,
} from './savannaViewport';
const SAVANNA_IMG_BASE = `${(import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/')}img/savanna/`;
const savannaGroundTile = `${SAVANNA_IMG_BASE}savanna_ground_tile_1798113000521.jpg`;
const savannaTerrainRichTile = `${SAVANNA_IMG_BASE}savanna_terrain_rich_tile_1798115415171.jpg`;
const savannaOasisTile = `${SAVANNA_IMG_BASE}savanna_oasis_tile_1798113003206.jpg`;
const savannaHorizonDay = `${SAVANNA_IMG_BASE}savanna_horizon_vivid_day_1798115416352.jpg`;
const savannaHorizonDusk = `${SAVANNA_IMG_BASE}savanna_horizon_vivid_dusk_1798115416189.jpg`;
const savannaWorldFlanksDay = `${SAVANNA_IMG_BASE}savanna_world_flanks_day_1798115415299.jpg`;
const savannaWorldFlanksDusk = `${SAVANNA_IMG_BASE}savanna_world_flanks_dusk_1798115416471.jpg`;
const savannaPlainLowerDay = `${SAVANNA_IMG_BASE}savanna_plain_lower_day_1798117129287.jpg`;
const savannaPlainLowerDusk = `${SAVANNA_IMG_BASE}savanna_plain_lower_dusk_1798117129905.jpg`;
const savannaCorridorDay = `${SAVANNA_IMG_BASE}savanna_corridor_day_1798117127414.jpg`;
const savannaCorridorDusk = `${SAVANNA_IMG_BASE}savanna_corridor_dusk_1798117128843.jpg`;

export interface JungleSceneProps {
  courseSlug?: string;
  biome?: PathBiome;
  nextBiome?: PathBiome | null;
  transitionHeight?: number;
  savannaSeason?: number;
  savannaSeasonRealDone?: Readonly<Record<string, boolean>>;
  savannaSeasonActiveId?: string | null;
  nextModuleKicker?: string;
  nextModuleTitle?: string;
  nodes: readonly JungleNodeSpot[];
  seps: readonly JungleSepSpot[];
  units?: readonly JungleUnitBand[];
  width: number;
  height: number;
  topFade?: boolean;
  startAtCenter?: boolean;
  endAtCenter?: boolean;
  naturalHeadwater?: boolean;
  terminusY?: number;
}

/** Deterministic 0..1 pseudo-random from an integer seed (mirrors jungleLayout's PRNG). */
function ambRand(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

interface AmbienceCloud {
  x: number;
  y: number;
  s: number;
  drift: number;
  dur: number;
  delay: number;
  layer: 'high' | 'mid';
}
interface AmbienceBird { x: number; y: number; s: number; dur: number; delay: number; glide: number }
interface AmbienceVeil {
  x: number;
  y: number;
  rx: number;
  ry: number;
  drift: number;
  dur: number;
  delay: number;
  alt: boolean;
}

/** Deterministic staggered CSS motion variables from coordinates so nearby elements move organically. */
function swayVars(x: number, y: number, baseDur = 5.6, span = 3.2): CSSProperties {
  const r1 = ambRand(Math.round(x * 13 + y * 7));
  const r2 = ambRand(Math.round(x * 29 + y * 19 + 11));
  const dur = Math.round((baseDur + r1 * span) * 10) / 10;
  const delay = Math.round(r2 * dur * 10) / 10;
  return {
    '--jf-sway-dur': `${dur}s`,
    '--jf-sway-delay': `-${delay}s`,
  } as CSSProperties;
}

function shouldSway(x: number, y: number, chance = 0.4): boolean {
  return ambRand(Math.round(x * 41 + y * 83 + 5)) < chance;
}

/** Soft drifting cumulus puffs — pure decoration, never intercepts touches. */
function AmbienceCloud({ c, opacity, offscreen }: { c: AmbienceCloud; opacity?: number; offscreen?: boolean }) {
  return (
    <g
      className={`jf-cloud${c.layer === 'high' ? ' jf-cloud--high' : ''}`}
      style={
        {
          animationDuration: `${c.dur}s`,
          animationDelay: `-${c.delay}s`,
          '--cloud-drift': `${c.drift}px`,
        } as CSSProperties
      }
      opacity={opacity}
      data-offscreen={offscreen ? '1' : undefined}
    >
      <g transform={`translate(${c.x}, ${c.y}) scale(${c.s})`}>
        <ellipse cx="0" cy="0" rx="34" ry="11" className="jf-cloud-puff" />
        <ellipse cx="-16" cy="-4" rx="15" ry="9" className="jf-cloud-puff" />
        <ellipse cx="4" cy="-8" rx="19" ry="11" className="jf-cloud-puff" />
        <ellipse cx="20" cy="-3" rx="13" ry="8" className="jf-cloud-puff" />
        <ellipse cx="0" cy="4" rx="30" ry="7" className="jf-cloud-base" />
      </g>
    </g>
  );
}

/** Tiny gliding bird flock chevrons crossing the open sky. */
function AmbienceBirds({ b, opacity, offscreen }: { b: AmbienceBird; opacity?: number; offscreen?: boolean }) {
  return (
    <g
      className="jf-birds"
      style={
        {
          animationDuration: `${b.dur}s`,
          animationDelay: `-${b.delay}s`,
          '--bird-glide': `${b.glide}px`,
        } as CSSProperties
      }
      opacity={opacity}
      data-offscreen={offscreen ? '1' : undefined}
    >
      <g transform={`translate(${b.x}, ${b.y}) scale(${b.s})`}>
        <path d="M0 0 Q4 -4 8 0 Q4 -2 0 0 Z" className="jf-bird" />
        <path d="M12 5 Q16 1 20 5 Q16 3 12 5 Z" className="jf-bird" />
        <path d="M-9 6 Q-5 2 -1 6 Q-5 4 -9 6 Z" className="jf-bird" />
      </g>
    </g>
  );
}

/** Arched wooden plank footbridge with stone approaches, handrails, and hanging vines. */
function CrossingBridge({ crossing, compact }: { crossing: RiverCrossing; compact: boolean }) {
  // Keep bridge upright (arch always curves upward) with gentle natural tilt toward target bank
  const dir = crossing.toBank === 'left' ? -1 : 1;
  const tilt = dir * (compact ? 6 : 8);
  const scale = compact ? 1.0 : 1.14;

  return (
    <g
      className={`jf-crossing${crossing.done ? ' done' : ''}`}
      transform={`translate(${crossing.x}, ${crossing.y}) rotate(${tilt}) scale(${scale})`}
    >
      {/* Cobblestone / stepping-stone approaches on both riverbanks */}
      <g className="jf-cobbles">
        <ellipse cx="-46" cy="4" rx="8.5" ry="5" className="jf-stone" />
        <ellipse cx="-37" cy="1" rx="6.5" ry="4" className="jf-stone" />
        <ellipse cx="-52" cy="9" rx="5.5" ry="3.5" className="jf-stone" />
        <ellipse cx="46" cy="4" rx="8.5" ry="5" className="jf-stone" />
        <ellipse cx="37" cy="1" rx="6.5" ry="4" className="jf-stone" />
        <ellipse cx="52" cy="9" rx="5.5" ry="3.5" className="jf-stone" />
      </g>

      {/* Water shadow & foam ripples beneath the arched bridge */}
      <ellipse cx="0" cy="12" rx="38" ry="11" className="jf-bridge-shadow" />
      <ellipse cx="-26" cy="11" rx="10" ry="4" className="jf-water-foam" />
      <ellipse cx="26" cy="11" rx="10" ry="4" className="jf-water-foam" />

      {/* Back handrail & posts */}
      <path d="M-34 -7 Q0 -19 34 -7" className="jf-bridge-rail" />
      <rect x="-35" y="-12" width="5.5" height="17" rx="2" className="jf-bridge-post" />
      <rect x="29.5" y="-12" width="5.5" height="17" rx="2" className="jf-bridge-post" />

      {/* Arched timber deck */}
      <path
        d="M-36 3 Q0 -11 36 3 L34 11 Q0 -3 -34 11 Z"
        className="jf-bridge-side"
      />
      <path
        d="M-36 0 Q0 -14 36 0 L34 6 Q0 -8 -34 6 Z"
        className="jf-bridge-deck"
      />
      {/* Plank dividers */}
      <g className="jf-bridge-planks">
        <line x1="-24" y1="-3" x2="-23" y2="3" />
        <line x1="-14" y1="-6" x2="-13.5" y2="0" />
        <line x1="-4" y1="-7.5" x2="-4" y2="-1.5" />
        <line x1="6" y1="-7.5" x2="6" y2="-1.5" />
        <line x1="16" y1="-5.5" x2="15.5" y2="0.5" />
        <line x1="25" y1="-2.5" x2="24" y2="3.5" />
      </g>

      {/* Front handrail & end posts */}
      <path d="M-33 1 Q0 -12 33 1" className="jf-bridge-rail-front" />
      <rect x="-35.5" y="-4" width="6" height="16" rx="2" className="jf-bridge-post" />
      <rect x="29.5" y="-4" width="6" height="16" rx="2" className="jf-bridge-post" />
      <circle cx="-32.5" cy="-4.5" r="3" className="jf-bridge-cap" />
      <circle cx="32.5" cy="-4.5" r="3" className="jf-bridge-cap" />

      {/* Creeping green vines draped over the bridge railing */}
      <g className="jf-bridge-vines">
        <path d="M18 -5 Q24 2 22 10" className="jf-vine-stem" />
        <ellipse cx="19" cy="-1" rx="3.2" ry="2.1" transform="rotate(-25 19 -1)" className="jf-leaf-mid" />
        <ellipse cx="23" cy="4" rx="3.4" ry="2.2" transform="rotate(20 23 4)" className="jf-leaf-light" />
        <ellipse cx="21" cy="9" rx="2.8" ry="1.9" transform="rotate(-15 21 9)" className="jf-leaf-dark" />
        <ellipse cx="-22" cy="1" rx="3" ry="2" transform="rotate(18 -22 1)" className="jf-leaf-mid" />
        <ellipse cx="-18" cy="5" rx="2.6" ry="1.8" transform="rotate(-20 -18 5)" className="jf-leaf-light" />
      </g>
    </g>
  );
}

/** Floating lily pads (with lotus flower) and river pebbles with water foam collars. */
function RiverFeatureArt({ feature }: { feature: RiverFeature }) {
  if (feature.kind === 'lilypad') {
    return (
      <g transform={`translate(${feature.x}, ${feature.y}) scale(${feature.scale}) rotate(${feature.rotation})`}>
        <g className="jf-lily-bob" style={swayVars(feature.x, feature.y, 7.2, 3.8)}>
          {feature.paired && (
            <g transform="translate(13, -8) scale(0.66) rotate(40)">
              <ellipse cx="1" cy="3" rx="12" ry="7.5" className="jf-water-shadow" />
              <path d="M0 0 L9 -4 A11 7.5 0 1 1 7 5 Z" className="jf-lilypad" />
              <path d="M-2 -1 L-8 -3 M-2 1 L-7 3" className="jf-lilypad-vein" />
            </g>
          )}
          {/* Water shadow */}
          <ellipse cx="1" cy="3" rx="13" ry="8" className="jf-water-shadow" />
          {/* Notched lily pad */}
          <path
            d="M0 0 L10 -5 A12 8.5 0 1 1 8 6 Z"
            className="jf-lilypad"
          />
          <path d="M-2 -1 L-9 -3 M-2 1 L-8 4 M0 2 L2 7" className="jf-lilypad-vein" />
          {feature.hasFlower && (
            <g transform="translate(-3, -2)">
              <ellipse cx="-4" cy="0" rx="4" ry="2.5" transform="rotate(-25 -4 0)" className="jf-lotus-outer" />
              <ellipse cx="4" cy="0" rx="4" ry="2.5" transform="rotate(25 4 0)" className="jf-lotus-outer" />
              <ellipse cx="0" cy="-3" rx="3.2" ry="4" className="jf-lotus-inner" />
              <ellipse cx="-2" cy="-1" rx="2.5" ry="3.2" transform="rotate(-15 -2 -1)" className="jf-lotus-hi" />
              <ellipse cx="2" cy="-1" rx="2.5" ry="3.2" transform="rotate(15 2 -1)" className="jf-lotus-hi" />
              <circle cx="0" cy="-1" r="1.6" className="jf-flower-core" />
            </g>
          )}
        </g>
      </g>
    );
  }

  return (
    <g transform={`translate(${feature.x}, ${feature.y}) scale(${feature.scale})`}>
      <ellipse cx="0" cy="3.5" rx="11" ry="4.5" className="jf-water-foam" />
      <path d="M-7 2 C-7 -4, -1 -6, 4 -5 C9 -4, 10 0, 8 3 Z" className="jf-stone" />
      <path d="M-3 -3.5 C0 -4.5, 4 -4, 6 -2" className="jf-stone-hi" />
      <ellipse cx="8" cy="4" rx="3.2" ry="2" className="jf-stone" />
    </g>
  );
}

/** Rich storybook botanical flora, mushrooms, grass texture patches, wildflowers, and wildlife. */
function FloraProp({ prop }: { prop: BankProp }) {
  const sx = prop.flip ? -prop.scale : prop.scale;
  const sy = prop.scale;
  const tf = `translate(${prop.x}, ${prop.y}) scale(${sx}, ${sy})`;
  const v = prop.variant ?? 0;
  const op = prop.opacity !== undefined && prop.opacity < 1 ? prop.opacity : undefined;

  if (prop.kind === 'grassPatch') {
    return (
      <g transform={tf} opacity={op} className="jf-grass-patch">
        <ellipse cx="0" cy="4" rx="26" ry="12" className="jf-meadow-patch" />
        <path d="M-12 5 Q-14 -1 -17 -3 M-10 5 Q-9 -2 -8 -4 M-8 5 Q-5 0 -3 -1" className="jf-grass-tuft" />
        <path d="M8 6 Q6 0 4 -2 M11 6 Q12 -1 14 -3" className="jf-grass-tuft" />
        {v === 0 && <circle cx="3" cy="2" r="1.8" className="jf-clover" />}
      </g>
    );
  }

  if (prop.kind === 'tree') {
    return (
      <g transform={tf} opacity={op} className="jf-prop jf-tree">
        <ellipse cx="0" cy="26" rx="27" ry="8" className="jf-cast-shadow" />
        {/* Flared trunk with roots and bark texture */}
        <path
          d="M-11 26 Q-5 20 -5 6 Q-6 -7 -3 -18 L6 -18 Q4 -5 6 7 Q8 20 13 26 Q4 24 0 26 Q-5 24 -11 26 Z"
          className="jf-trunk"
        />
        <path d="M-2 16 Q-3 6 -1 -4 M3 14 Q2 2 3 -8" className="jf-trunk-ring" />
        {/* Small branch & shelf mushrooms */}
        <path d="M4 -3 Q13 -7 18 -11" className="jf-trunk" strokeWidth="3.5" />
        <path d="M-6 9 C-11 7, -12 11, -6 12 Z" className="jf-shelf-mush" />
        <path d="M-5 3 C-9 1.5, -10 5, -5 5.5 Z" className="jf-shelf-mush" />

        {/* Multi-layered lush scalloped canopy with dark underside, mid crown, and sunlit leaf tufts */}
        {(() => {
          const sways = shouldSway(prop.x, prop.y, 0.56);
          return (
            <g className={sways ? 'jf-sway' : undefined} style={sways ? { transformOrigin: '0px -14px', ...swayVars(prop.x, prop.y, 5.8, 3.0) } : undefined}>
              <path
                d="M-30 -11 C-36 -20, -27 -32, -16 -28 C-11 -39, 11 -39, 16 -28 C27 -31, 35 -20, 29 -10 C22 -4, 10 -3, 0 -4 C-11 -3, -23 -5, -30 -11 Z"
                className="jf-leaf-dark"
              />
              <path
                d="M-25 -18 C-28 -27, -18 -35, -10 -31 C-5 -42, 11 -41, 15 -30 C23 -32, 28 -23, 22 -16 C15 -11, 5 -11, 0 -12 C-8 -11, -19 -12, -25 -18 Z"
                className="jf-leaf-mid"
              />
              <path
                d="M-15 -26 C-16 -34, -8 -39, -1 -37 C6 -41, 15 -34, 12 -26 C6 -22, -8 -22, -15 -26 Z"
                className="jf-leaf-light"
              />
              <ellipse cx="-5" cy="-33" rx="5.5" ry="3.2" className="jf-leaf-hi" />
              <ellipse cx="6" cy="-30" rx="4.2" ry="2.6" className="jf-leaf-hi" />
              {/* Little scalloped foliage texture arcs */}
              <path d="M-17 -21 Q-12 -25 -7 -21 M4 -27 Q9 -31 14 -27 M-5 -15 Q0 -18 5 -15" className="jf-leaf-vein" />
            </g>
          );
        })()}

        {/* Optional perched storybook songbird */}
        {prop.hasBird && (
          <g transform="translate(15, -14)">
            <ellipse cx="0" cy="0" rx="5.2" ry="4" className="jf-bird-body" />
            <ellipse cx="-1.5" cy="1.2" rx="3.2" ry="2.2" className="jf-bird-belly" />
            <circle cx="4" cy="-3" r="3" className="jf-bird-body" />
            <path d="M6.5 -3 L9.5 -2 L6.5 -1 Z" className="jf-bird-beak" />
            <circle cx="4.8" cy="-3.5" r="0.8" fill="#1e293b" />
            <path d="M-4.5 0 L-8.5 -2 L-7 2 Z" className="jf-bird-body" />
          </g>
        )}
      </g>
    );
  }

  if (prop.kind === 'berryBush') {
    const sways = shouldSway(prop.x, prop.y, 0.34);
    return (
      <g transform={tf} opacity={op} className="jf-prop jf-berry-bush">
        <ellipse cx="0" cy="11" rx="24" ry="5.5" className="jf-cast-shadow" />
        <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '0px 6px', ...swayVars(prop.x, prop.y, 6.1, 3.3) } : undefined}>
          <path
            d="M-21 5 C-25 -4, -17 -12, -9 -9 C-5 -18, 8 -18, 11 -9 C19 -11, 25 -3, 21 5 C14 9, -14 9, -21 5 Z"
            className="jf-leaf-dark"
          />
          <path
            d="M-16 1 C-18 -7, -10 -13, -4 -10 C0 -17, 9 -16, 11 -8 C16 -9, 19 -2, 15 3 C8 6, -9 6, -16 1 Z"
            className="jf-leaf-mid"
          />
          <ellipse cx="-3" cy="-9" rx="7.5" ry="4.5" className="jf-leaf-light" />
          <ellipse cx="7" cy="-6" rx="5" ry="3.4" className="jf-leaf-light" />
          {/* Red & indigo berries with specular highlights */}
          <circle cx="-10" cy="0" r="2.6" className="jf-berry-red" />
          <circle cx="6" cy="2" r="2.6" className="jf-berry-red" />
          <circle cx="1" cy="-8" r="2.4" className="jf-berry-red" />
          <circle cx="-2" cy="3" r="2.6" className="jf-berry-blue" />
          <circle cx="11" cy="-2" r="2.4" className="jf-berry-blue" />
          <circle cx="-11" cy="-1" r="0.7" fill="#fff" opacity="0.75" />
          <circle cx="5" cy="1" r="0.7" fill="#fff" opacity="0.75" />
          <circle cx="-3" cy="2" r="0.7" fill="#fff" opacity="0.7" />
        </g>
      </g>
    );
  }

  if (prop.kind === 'fern') {
    const sways = shouldSway(prop.x, prop.y, 0.58);
    return (
      <g transform={tf} opacity={op} className="jf-prop jf-fern">
        <ellipse cx="0" cy="8" rx="19" ry="5" className="jf-cast-shadow" />
        <g className={sways ? 'jf-sway' : undefined} style={sways ? { transformOrigin: '0px 7px', ...swayVars(prop.x, prop.y, 4.9, 2.8) } : undefined}>
          {/* Left arching serrated frond */}
          <path d="M0 7 C-7 -1, -18 -5, -24 2 C-17 0, -13 2, -16 5 C-10 3, -6 4, 0 7 Z" className="jf-leaf-dark" />
          {/* Right arching serrated frond */}
          <path d="M0 7 C7 -1, 18 -5, 24 2 C17 0, 13 2, 16 5 C10 3, 6 4, 0 7 Z" className="jf-leaf-dark" />
          {/* Upper left frond */}
          <path d="M0 7 C-5 -6, -15 -14, -18 -11 C-12 -10, -10 -7, -13 -5 C-7 -5, -4 0, 0 7 Z" className="jf-leaf-mid" />
          {/* Upper right frond */}
          <path d="M0 7 C5 -6, 15 -14, 18 -11 C12 -10, 10 -7, 13 -5 C7 -5, 4 0, 0 7 Z" className="jf-leaf-mid" />
          {/* Center tall frond */}
          <path d="M0 7 C-3 -7, -6 -17, 0 -22 C6 -17, 3 -7, 0 7 Z" className="jf-leaf-light" />
          <path d="M0 7 L0 -17" className="jf-leaf-vein" />
        </g>
      </g>
    );
  }

  if (prop.kind === 'bush') {
    const sways = shouldSway(prop.x, prop.y, 0.34);
    return (
      <g transform={tf} opacity={op} className="jf-prop jf-bush">
        <ellipse cx="0" cy="10" rx="22" ry="5" className="jf-cast-shadow" />
        <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '0px 6px', ...swayVars(prop.x, prop.y, 6.4, 3.2) } : undefined}>
          <path
            d="M-19 5 C-22 -3, -15 -11, -8 -8 C-4 -16, 7 -16, 10 -8 C17 -10, 22 -3, 18 5 C11 8, -11 8, -19 5 Z"
            className="jf-leaf-dark"
          />
          <path
            d="M-14 1 C-16 -6, -9 -11, -3 -9 C1 -15, 9 -14, 11 -7 C15 -8, 17 -2, 13 3 C7 6, -8 6, -14 1 Z"
            className="jf-leaf-mid"
          />
          <ellipse cx="-2" cy="-7" rx="6.5" ry="4" className="jf-leaf-light" />
          <g transform="translate(8, -1)">
            <circle cx="0" cy="0" r="2.7" className={v === 0 ? 'jf-flower-pink' : 'jf-flower-lav'} />
            <circle cx="0" cy="0" r="1" className="jf-flower-core" />
          </g>
          <g transform="translate(-8, 1)">
            <circle cx="0" cy="0" r="2.5" className={v === 0 ? 'jf-flower-lav' : 'jf-flower-pink'} />
            <circle cx="0" cy="0" r="0.9" className="jf-flower-core" />
          </g>
          <g transform="translate(0, -6)">
            <circle cx="0" cy="0" r="2.2" className="jf-flower-white" />
            <circle cx="0" cy="0" r="0.8" className="jf-flower-core" />
          </g>
        </g>
      </g>
    );
  }

  if (prop.kind === 'mushrooms') {
    return (
      <g transform={tf} opacity={op} className="jf-prop jf-mushrooms">
        <ellipse cx="0" cy="7" rx="13" ry="3.6" className="jf-cast-shadow" />
        {/* Larger toadstool */}
        <path d="M-3 6 Q-2 1 -2.5 -3 H2.5 Q2 1 3 6 Z" className="jf-mush-stem" />
        <path d="M-10 -2 C-10 -10, 10 -10, 10 -2 Q0 -1 -10 -2 Z" className="jf-mush-cap" />
        <circle cx="-4" cy="-6" r="1.4" fill="#fff8eb" />
        <circle cx="3.5" cy="-5.5" r="1.2" fill="#fff8eb" />
        <circle cx="0" cy="-8" r="1" fill="#fff8eb" />
        {/* Little companion toadstool */}
        <path d="M7 6.5 L7.5 1.5 H10.5 L11 6.5 Z" className="jf-mush-stem" />
        <path d="M4 2 C4 -3, 14 -3, 14 2 Z" className="jf-mush-cap" />
        <circle cx="9" cy="-0.5" r="1" fill="#fff8eb" />
      </g>
    );
  }

  if (prop.kind === 'wildflowers') {
    const petalClass = v === 0 ? 'jf-flower-lav' : v === 1 ? 'jf-flower-pink' : 'jf-flower-white';
    const altClass = v === 0 ? 'jf-flower-white' : v === 1 ? 'jf-flower-lav' : 'jf-flower-pink';
    const sways = shouldSway(prop.x, prop.y, 0.32);
    return (
      <g transform={tf} opacity={op} className="jf-wildflowers">
        <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '0px 4px', ...swayVars(prop.x, prop.y, 4.7, 2.8) } : undefined}>
          {/* Tiny grass blades */}
          <path d="M-7 4 Q-9 -1 -11 -3 M-6 4 Q-5 -2 -4 -4 M7 3 Q9 -1 11 -2" className="jf-grass-tuft" />
          {/* Blossom 1 */}
          <g transform="translate(-5, 0)">
            <circle cx="-2.1" cy="0" r="1.8" className={petalClass} />
            <circle cx="2.1" cy="0" r="1.8" className={petalClass} />
            <circle cx="0" cy="-2" r="1.8" className={petalClass} />
            <circle cx="0" cy="2" r="1.8" className={petalClass} />
            <circle cx="0" cy="0" r="1.2" className="jf-flower-core" />
          </g>
          {/* Blossom 2 */}
          <g transform="translate(6, 2) scale(0.85)">
            <circle cx="-2" cy="0" r="1.7" className={altClass} />
            <circle cx="2" cy="0" r="1.7" className={altClass} />
            <circle cx="0" cy="-2" r="1.7" className={altClass} />
            <circle cx="0" cy="2" r="1.7" className={altClass} />
            <circle cx="0" cy="0" r="1.1" className="jf-flower-core" />
          </g>
          {/* Blossom 3 */}
          <g transform="translate(1, -4) scale(0.72)">
            <circle cx="-2" cy="0" r="1.7" className={petalClass} />
            <circle cx="2" cy="0" r="1.7" className={petalClass} />
            <circle cx="0" cy="-2" r="1.7" className={petalClass} />
            <circle cx="0" cy="2" r="1.7" className={petalClass} />
            <circle cx="0" cy="0" r="1.1" className="jf-flower-core" />
          </g>
        </g>
      </g>
    );
  }

  if (prop.kind === 'butterfly') {
    const wingClass = v === 0 ? 'jf-bf-coral' : v === 1 ? 'jf-bf-sky' : 'jf-bf-gold';
    return (
      <g transform={tf} opacity={op} className="jf-butterfly">
        <g className="jf-bf-flutter">
          <ellipse cx="-3.5" cy="-2" rx="4.2" ry="3" transform="rotate(-24 -3.5 -2)" className={wingClass} />
          <ellipse cx="3.5" cy="-2" rx="4.2" ry="3" transform="rotate(24 3.5 -2)" className={wingClass} />
          <ellipse cx="-2.6" cy="2" rx="2.8" ry="2.1" transform="rotate(18 -2.6 2)" className={wingClass} />
          <ellipse cx="2.6" cy="2" rx="2.8" ry="2.1" transform="rotate(-18 2.6 2)" className={wingClass} />
          <line x1="0" y1="-3" x2="0" y2="3" stroke="#1e293b" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      </g>
    );
  }

  if (prop.kind === 'reeds') {
    return (
      <g transform={tf} opacity={op} className="jf-prop jf-reeds">
        <ellipse cx="0" cy="7" rx="13" ry="3.8" className="jf-water-foam" />
        <g className="jf-sway" style={{ transformOrigin: '0px 6px', ...swayVars(prop.x, prop.y, 4.6, 2.7) }}>
          <path d="M-6 6 Q-10 -8 -13 -16" className="jf-reed-stem" />
          <path d="M-1 6 Q-2 -11 0 -20" className="jf-reed-stem" />
          <path d="M4 6 Q8 -7 11 -14" className="jf-reed-stem" />
          <path d="M8 6 Q13 -3 15 -8" className="jf-reed-stem" />
          <ellipse cx="0" cy="-16" rx="2.3" ry="5" className="jf-reed-tip" />
          <ellipse cx="10.5" cy="-11" rx="2" ry="4.2" className="jf-reed-tip" />
        </g>
      </g>
    );
  }

  // Mossy river stone
  return (
    <g transform={tf} opacity={op} className="jf-prop jf-rock">
      <ellipse cx="0" cy="6.5" rx="16" ry="4.8" className="jf-cast-shadow" />
      <path d="M-14 5 C-14 -5, -5 -9, 3 -8 C12 -7, 15 0, 13 5 Z" className="jf-stone" />
      <path d="M-8 -4 C-3 -7, 4 -6, 8 -3" className="jf-stone-hi" />
      <path d="M-9 -2 C-4 -5, 5 -4, 9 -1" className="jf-stone-moss" />
      <ellipse cx="11" cy="4.5" rx="4.5" ry="2.8" className="jf-stone" />
    </g>
  );
}

/** Builds scalloped canopy depth silhouettes flanking the left & right edges of the forest clearing. */
function buildCanopySilhouette(
  side: 'left' | 'right',
  width: number,
  height: number,
  reach: number,
  step: number,
  phase: number,
): string {
  const edgeX = side === 'left' ? -8 : width + 8;
  const dir = side === 'left' ? 1 : -1;
  let d = `M ${edgeX} -12`;
  let prevX = edgeX + dir * reach;
  let prevY = -12;
  d += ` L ${Math.round(prevX)} -12`;
  for (let y = step, i = 0; y <= height + step; y += step, i++) {
    const bulge = Math.sin(i * 1.45 + phase) * (reach * 0.28) + Math.cos(i * 0.72 + phase) * (reach * 0.14);
    const nx = Math.round(edgeX + dir * Math.max(10, reach + bulge));
    const midY = Math.round((prevY + y) / 2);
    const crownBump = Math.round(Math.max(prevX, nx) * (side === 'left' ? 1 : 0) + Math.min(prevX, nx) * (side === 'right' ? 1 : 0) + dir * (reach * 0.22));
    d += ` Q ${crownBump} ${midY}, ${nx} ${Math.min(height + 16, y)}`;
    prevX = nx;
    prevY = y;
  }
  d += ` L ${edgeX} ${height + 16} Z`;
  return d;
}

/**
 * Полноценное природное окружение первого модуля «Кто такой слон»:
 * сказочный тропический лес с извилистой рекой, кувшинками, арочными мостиками,
 * ягодными кустами, грибами, полевыми цветами, солнечными лучами днём и светлячками ночью.
 */
export function JungleScene({
  courseSlug,
  biome = 'jungle',
  nextBiome = null,
  transitionHeight = 0,
  savannaSeason,
  savannaSeasonRealDone,
  savannaSeasonActiveId,
  nodes,
  seps,
  units,
  width,
  height,
  topFade = false,
  startAtCenter = false,
  endAtCenter = false,
  naturalHeadwater = false,
  terminusY,
}: JungleSceneProps) {
  const uid = useId().replace(/:/g, '');
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const compact = width <= 520;
  const isSavanna = biome === 'savanna';
  const riverHalfWidth = isSavanna ? (compact ? 17 : 21) : compact ? 20 : 26;
  const slug = courseSlug ?? biome;
  const virtualize = isSavanna && typeof window !== 'undefined' && height > 2400;

  const [viewBand, setViewBand] = useState<{ top: number; bot: number }>(() => {
    if (typeof window === 'undefined' || !isSavanna || height <= 2400) {
      return { top: 0, bot: Math.max(0, height) };
    }
    const vh = window.innerHeight || 900;
    const sy = Math.max(0, window.scrollY || 0);
    return quantizeViewportBand(sy, sy + vh, height, 360);
  });

  useEffect(() => {
    if (!virtualize) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const vh = window.innerHeight || 900;
      const rect = backdropRef.current?.getBoundingClientRect();
      const localTop = rect ? -rect.top : window.scrollY || 0;
      const localBot = rect ? vh - rect.top : localTop + vh;
      const next = quantizeViewportBand(localTop, localBot, height, 360);
      setViewBand((prev) => (prev.top === next.top && prev.bot === next.bot ? prev : next));
    };
    const onScrollOrResize = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [virtualize, height]);

  const ecoMaxY = useMemo(
    () =>
      nextBiome && nextBiome !== biome && transitionHeight > 0 && height > transitionHeight
        ? height - transitionHeight + 18
        : undefined,
    [nextBiome, biome, transitionHeight, height],
  );

  const vitalityStops = useMemo(() => {
    if (!isSavanna || !units?.length || height <= 0) return undefined;
    return computeSavannaRiverVitalityStops(nodes, units, height, ecoMaxY);
  }, [isSavanna, nodes, units, height, ecoMaxY]);

  const scene = useMemo(() => {
    const base = buildRiverScene({
      courseSlug: slug,
      biome,
      nextBiome,
      transitionHeight,
      startAtCenter,
      endAtCenter,
      naturalHeadwater,
      terminusY,
      vitalityStops,
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth,
    });
    if (!base) return null;
    const canopyHeight = base.transitionStartY !== undefined ? Math.min(height, base.transitionStartY + 130) : height;
    const canopyFarL = buildCanopySilhouette('left', width, canopyHeight, compact ? 52 : 128, 72, 0.4);
    const canopyFarR = buildCanopySilhouette('right', width, canopyHeight, compact ? 52 : 128, 72, 1.9);
    const canopyMidL = buildCanopySilhouette('left', width, canopyHeight, compact ? 32 : 76, 58, 2.3);
    const canopyMidR = buildCanopySilhouette('right', width, canopyHeight, compact ? 32 : 76, 58, 0.9);
    const canopyNearL = buildCanopySilhouette('left', width, canopyHeight, compact ? 16 : 38, 46, 1.1);
    const canopyNearR = buildCanopySilhouette('right', width, canopyHeight, compact ? 16 : 38, 46, 3.0);
    return {
      ...base,
      canopyFarL,
      canopyFarR,
      canopyMidL,
      canopyMidR,
      canopyNearL,
      canopyNearR,
    };
  }, [
    slug,
    biome,
    nextBiome,
    transitionHeight,
    startAtCenter,
    endAtCenter,
    naturalHeadwater,
    terminusY,
    vitalityStops,
    units,
    nodes,
    seps,
    width,
    height,
    riverHalfWidth,
    compact,
  ]);

  const savannaLife = useMemo(() => {
    if (!isSavanna || !scene) return null;
    const maxY =
      nextBiome && nextBiome !== biome && scene.transitionStartY !== undefined
        ? scene.transitionStartY + 18
        : undefined;
    return computeSavannaLife({
      nodes,
      units,
      riverPts: scene.riverPts,
      crossings: scene.crossings,
      existingProps: scene.props,
      width,
      height,
      compact,
      riverHalfWidth,
      maxY,
    });
  }, [isSavanna, scene, nextBiome, biome, nodes, units, width, height, compact, riverHalfWidth]);

  const jungleLife = useMemo(() => {
    if (isSavanna || !scene) return null;
    const maxY =
      nextBiome && nextBiome !== biome && scene.transitionStartY !== undefined
        ? scene.transitionStartY + 18
        : undefined;
    return computeJungleLife({
      nodes,
      riverPts: scene.riverPts,
      crossings: scene.crossings,
      width,
      height,
      compact,
      riverHalfWidth,
      maxY,
    });
  }, [isSavanna, scene, nextBiome, biome, nodes, width, height, compact, riverHalfWidth]);

  const recStops = useMemo(
    () =>
      isSavanna && savannaLife
        ? buildEcologicalStopProfile(savannaLife.unitStates, height, (u) => u.restoration)
        : [],
    [isSavanna, savannaLife, height],
  );
  const forestStops = useMemo(
    () =>
      isSavanna && savannaLife
        ? buildEcologicalStopProfile(savannaLife.unitStates, height, (u) => u.forestMaturity)
        : [],
    [isSavanna, savannaLife, height],
  );

  const hasSeasonScope = isSavanna && savannaSeason !== undefined && Boolean(units && units.length > 0);
  const seasonVisual = useMemo(
    () => (hasSeasonScope ? computeSavannaSeasonVisual(savannaSeason!) : null),
    [hasSeasonScope, savannaSeason],
  );
  const section1EndY = units && units.length > 0 ? units[0]!.yEnd : 0;
  const hasMoreUnits = Boolean(units && units.length > 1);
  const nextUnitHeight = units && units.length > 1 ? Math.max(240, units[1]!.yEnd - units[1]!.yStart) : 0;
  const [s1TransStart, s1TransEnd] = useMemo(
    () =>
      hasSeasonScope && hasMoreUnits && section1EndY > 0
        ? getSection1TransitionRange(section1EndY, nextUnitHeight, height)
        : [section1EndY, section1EndY],
    [hasSeasonScope, hasMoreUnits, section1EndY, nextUnitHeight, height],
  );

  const s1RealNodes = useMemo(
    () =>
      hasSeasonScope && savannaSeasonRealDone
        ? nodes
            .filter((n) => n.unitIndex === 0)
            .map((n) => ({ id: n.id, y: n.y, done: Boolean(savannaSeasonRealDone[n.id]) }))
            .sort((a, b) => a.y - b.y)
        : [],
    [hasSeasonScope, savannaSeasonRealDone, nodes],
  );
  const s1ActiveIdx = useMemo(() => {
    if (s1RealNodes.length === 0 || !savannaSeasonActiveId) return undefined;
    const idx = s1RealNodes.findIndex((n) => n.id === savannaSeasonActiveId);
    return idx >= 0 ? idx : undefined;
  }, [s1RealNodes, savannaSeasonActiveId]);

  const seasonFlora = useMemo(() => {
    if (!hasSeasonScope || !scene || section1EndY <= 0) {
      return { tufts: [], bankTufts: [], sprouts: [], wildflowers: [] };
    }
    return computeSavannaSeasonFlora({
      width,
      maxY: section1EndY,
      compact,
      riverHalfWidth,
      riverPts: scene.riverPts,
      nodes,
      crossings: scene.crossings,
    });
  }, [hasSeasonScope, scene, section1EndY, width, compact, riverHalfWidth, nodes]);

  // Deterministic ambient sky life: multi-speed parallax clouds, translucent mist/haze veils, and distant gliding birds.
  const ambience = useMemo(() => {
    const seedBase = slug.length * 31 + Math.round(width) + height;
    const skySpan = Math.min(200, Math.max(96, Math.round(height * 0.14)));
    const clouds: AmbienceCloud[] = [];
    const midBands = Math.min(9, Math.floor(Math.max(0, height - 420) / 1450));
    const topClouds = isSavanna ? 3 : 2;
    const cloudCount = topClouds + midBands;
    for (let i = 0; i < cloudCount; i++) {
      const r1 = ambRand(seedBase + i * 7);
      const r2 = ambRand(seedBase + i * 7 + 1);
      const r3 = ambRand(seedBase + i * 7 + 2);
      const isHigh = i % 2 === 0;
      const inUpperSky = i < topClouds;
      const slotX = inUpperSky ? (i + 0.18 + 0.64 * r1) / topClouds : 0.16 + 0.68 * r1;
      const baseY = inUpperSky
        ? Math.round(62 + skySpan * r2)
        : Math.round(480 + ((i - topClouds + 0.35 + 0.35 * r2) / Math.max(1, midBands)) * Math.max(300, height - 760));
      const baseDur = isHigh ? 56 + 22 * r2 : 41 + 15 * r2;
      clouds.push({
        x: Math.round(width * (0.08 + 0.84 * slotX)),
        y: baseY,
        s: (isSavanna ? 0.76 + 0.62 * r3 : 0.68 + 0.52 * r3) * (isHigh ? 1.08 : 0.92),
        drift: Math.round((isHigh ? 44 + 28 * r1 : 28 + 20 * r1) * (compact ? 0.85 : 1) * (i % 3 === 0 ? -1 : 1)),
        dur: Math.round(baseDur * 10) / 10,
        delay: Math.round(r3 * baseDur * 10) / 10,
        layer: isHigh ? 'high' : 'mid',
      });
    }

    const veilCount = Math.min(12, Math.max(2, Math.round(height / 1200)));
    const airVeils: AmbienceVeil[] = [];
    for (let i = 0; i < veilCount; i++) {
      const r1 = ambRand(seedBase + 109 + i * 9);
      const r2 = ambRand(seedBase + 109 + i * 9 + 1);
      const r3 = ambRand(seedBase + 109 + i * 9 + 2);
      const dur = Math.round((46 + 28 * r2) * 10) / 10;
      const y = Math.round(220 + ((i + 0.25 + 0.5 * r1) / veilCount) * Math.max(240, height - 480));
      airVeils.push({
        x: Math.round(width * (0.24 + 0.52 * r2)),
        y,
        rx: Math.round(width * (0.44 + 0.2 * r3)),
        ry: Math.round(isSavanna ? 58 + 22 * r1 : 48 + 20 * r1),
        drift: Math.round((22 + 24 * r1) * (i % 2 === 0 ? 1 : -1)),
        dur,
        delay: Math.round(r3 * dur * 10) / 10,
        alt: i % 2 === 1,
      });
    }

    const birds: AmbienceBird[] = [];
    const birdCount = Math.min(5, isSavanna ? Math.max(3, Math.round(height / 3600)) : Math.max(2, Math.round(height / 3600)));
    for (let i = 0; i < birdCount; i++) {
      const r1 = ambRand(seedBase + 53 + i * 5);
      const r2 = ambRand(seedBase + 53 + i * 5 + 1);
      const r3 = ambRand(seedBase + 53 + i * 5 + 2);
      const slotX = (i + 0.22 + 0.56 * r1) / birdCount;
      const yBand = i >= 2 && height > 1400
        ? Math.round(420 + ((i - 1.5) / Math.max(1, birdCount - 2)) * Math.max(400, height - 900) + (r2 - 0.5) * 180)
        : Math.round(84 + skySpan * r2);
      const dur = Math.round((44 + 24 * r2) * 10) / 10;
      birds.push({
        x: Math.round(width * (0.14 + 0.72 * slotX)),
        y: yBand,
        s: 0.85 + 0.42 * r3,
        dur,
        delay: Math.round(r3 * dur * 10) / 10,
        glide: Math.round((34 + 24 * r1) * (i % 2 === 0 ? 1 : -1)),
      });
    }
    return { clouds, airVeils, birds };
  }, [slug, width, height, isSavanna, compact]);

  // Deterministic rolling savanna contours, dry drainage swales, olive grass meadows & quiet watering pools
  const savannaRelief = useMemo(() => {
    if (!isSavanna || !scene || width <= 0 || height <= 0) return null;
    interface ContourPatch {
      x: number;
      y: number;
      rx: number;
      ry: number;
      rot: number;
      tone: 'dark' | 'hi' | 'olive';
      op: number;
    }
    interface PoolPatch {
      x: number;
      y: number;
      rx: number;
      ry: number;
      rot: number;
    }

    const contours: ContourPatch[] = [];
    const bandStep = compact ? 190 : 210;
    const count = Math.min(80, Math.max(6, Math.ceil(height / bandStep) * 2));
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const r1 = ambRand(513 + i * 29);
      const r2 = ambRand(513 + i * 29 + 7);
      const r3 = ambRand(513 + i * 29 + 13);
      const y = Math.round(280 + row * bandStep + (r1 - 0.5) * 90);
      if (y > height - 40) continue;
      const cx =
        side < 0
          ? Math.round(width * (0.04 + r2 * 0.24))
          : Math.round(width * (0.72 + r2 * 0.24));
      const rx = Math.round((compact ? 115 : 170) + r3 * (compact ? 65 : 100));
      const ry = Math.round((compact ? 54 : 72) + r1 * 38);
      const tone: ContourPatch['tone'] =
        i % 3 === 0 ? 'hi' : i % 3 === 1 ? 'dark' : 'olive';
      contours.push({
        x: cx,
        y,
        rx,
        ry,
        rot: Math.round((r2 - 0.5) * 18),
        tone,
        op: tone === 'olive' ? 0.24 : tone === 'hi' ? 0.22 : 0.22,
      });
    }

    // Subtle sunlit upper-left ridge bands meandering across outer margins for elevation depth
    const pools: PoolPatch[] = [];
    const poolStep = compact ? 920 : 880;
    for (let row = 0, py = 540; py < height - 240; row++, py += poolStep) {
      const r1 = ambRand(1907 + row * 37);
      const r2 = ambRand(1907 + row * 37 + 11);
      const onLeft = row % 2 === 0;
      const candidates = [
        onLeft ? (compact ? 58 : 112) : width - (compact ? 58 : 112),
        !onLeft ? (compact ? 58 : 112) : width - (compact ? 58 : 112),
      ];
      for (const pxBase of candidates) {
        const px = Math.round(pxBase + (r1 - 0.5) * (compact ? 18 : 34));
        const y = Math.round(py + (r2 - 0.5) * 140);
        const nearNode = nodes.some(
          (n) => Math.hypot(px - n.x, y - n.y) < (compact ? 74 : 88),
        );
        const nearTag = nodes.some(
          (n) => Math.abs(px - n.x) < (compact ? 66 : 76) && y >= n.y + 12 && y <= n.y + 92,
        );
        const nearCross = scene.crossings.some((c) => Math.hypot(px - c.x, y - c.y) < 72);
        const nearRiver = scene.riverPts.some(
          (pt) => Math.abs(pt.y - y) < 42 && Math.hypot(px - pt.x, y - pt.y) < riverHalfWidth + 46,
        );
        const nearEdge = px < (compact ? 38 : 56) || px > width - (compact ? 38 : 56);
        if (!nearNode && !nearTag && !nearCross && !nearRiver && !nearEdge) {
          pools.push({
            x: px,
            y,
            rx: compact ? 22 : 30,
            ry: compact ? 10 : 13,
            rot: Math.round((r1 - 0.5) * 18),
          });
          break;
        }
      }
    }

    return { contours, pools };
  }, [isSavanna, scene, width, height, compact, nodes, riverHalfWidth]);

  const riverShoals = useMemo(
    () => (isSavanna && scene ? buildRiverShoals(scene.riverPts, scene.crossings, riverHalfWidth, compact) : []),
    [isSavanna, scene, riverHalfWidth, compact],
  );

  const MOUNT_MARGIN = 720;
  const mountWindow = useMemo(
    () =>
      virtualize
        ? computeSvgMountWindow(viewBand.top, viewBand.bot, height, MOUNT_MARGIN)
        : { y0: 0, y1: Math.max(0, height), span: Math.max(1, height) },
    [virtualize, viewBand.top, viewBand.bot, height],
  );
  const animRiverPath = useMemo(() => {
    if (!scene) return '';
    if (!virtualize) return scene.riverPath;
    return buildRiverSubpath(scene.riverPts, mountWindow.y0 - 180, mountWindow.y1 + 180, 0.45);
  }, [scene, virtualize, mountWindow.y0, mountWindow.y1]);

  if (!scene) return null;

  const first = nodes[0]!;
  const bolusRockX = first.x + (compact ? 72 : 84);
  const bolusRockY = first.y - 31;

  const hasTransition = Boolean(nextBiome && nextBiome !== biome && scene.transitionStartY !== undefined);
  const targetBiome: PathBiome = hasTransition ? nextBiome! : biome;
  const tStart = Math.round(scene.transitionStartY ?? height);
  const yGround0 = Math.max(0, tStart - 24);
  const yGround1 = Math.min(height, tStart + Math.max(176, Math.round(transitionHeight * 0.62)));
  const yCanopy0 = Math.max(0, tStart - 20);
  const yCanopy1 = Math.min(height, tStart + Math.max(130, Math.round(transitionHeight * 0.42)));
  const yRiv0 = Math.max(0, tStart - 20);
  const yRiv1 = Math.min(height, tStart + 64);
  const waveY = tStart + 34;
  const wavePath = `M 0 ${Math.max(0, waveY - 38)} L ${width} ${Math.max(0, waveY - 38)} L ${width} ${waveY} C ${Math.round(width * 0.78)} ${waveY - 22}, ${Math.round(width * 0.62)} ${waveY + 24}, ${Math.round(width * 0.5)} ${waveY + 6} C ${Math.round(width * 0.34)} ${waveY - 18}, ${Math.round(width * 0.16)} ${waveY + 20}, 0 ${waveY - 6} Z`;

  const zone2Band = isSavanna ? findUnitBand(units, SAVANNA_ZONE2_ID) : null;
  const isZone2GroundKind = (k: BankProp['kind']) =>
    k === 'crackedEarth' || k === 'sandHollow';

  const savannaGroundProps = scene.props.filter(
    (p) =>
      (p.biome ?? biome) === 'savanna' &&
      !p.zoneId &&
      (p.kind === 'crackedEarth' || p.kind === 'sandHollow' || p.kind === 'sandStone'),
  );
  const savannaCliffProps = scene.props.filter(
    (p) => (p.biome ?? biome) === 'savanna' && !p.zoneId && p.kind === 'cliff',
  );
  const jungleGrassProps = scene.props.filter(
    (p) => (p.biome ?? biome) === 'jungle' && p.kind === 'grassPatch',
  );
  const floraProps = scene.props.filter((p) => {
    const b = p.biome ?? biome;
    if (b === 'savanna') {
      if (p.zoneId) return false;
      return (
        p.kind !== 'crackedEarth' &&
        p.kind !== 'sandHollow' &&
        p.kind !== 'sandStone' &&
        p.kind !== 'cliff'
      );
    }
    return p.kind !== 'grassPatch';
  });

  const zone2GroundProps = isSavanna
    ? scene.props.filter((p) => p.zoneId === SAVANNA_ZONE2_ID && isZone2GroundKind(p.kind))
    : [];
  const zone2LandmarkProps = isSavanna
    ? scene.props
        .filter((p) => p.zoneId === SAVANNA_ZONE2_ID && !isZone2GroundKind(p.kind))
        .sort((a, b) => {
          const dy = a.y - b.y;
          if (Math.abs(dy) > 14) return dy;
          const rank = (k: BankProp['kind']) =>
            k === 'cliff' ? 0 : k === 'lizardRock' ? 1 : k === 'termiteMound' ? 2 : k === 'acacia' ? 3 : 4;
          return rank(a.kind) - rank(b.kind);
        })
    : [];
  const zone2UnderlayPockets = zone2LandmarkProps.filter(
    (p) => p.kind === 'cliff' || p.kind === 'acacia' || p.kind === 'lizardRock',
  );

  const zone3Band = isSavanna ? findUnitBand(units, SAVANNA_ZONE3_ID) : null;
  const isZone3GroundKind = (k: BankProp['kind']) =>
    k === 'softEarth' || k === 'saltLick';
  const zone3GroundProps = isSavanna
    ? scene.props
        .filter((p) => p.zoneId === SAVANNA_ZONE3_ID && isZone3GroundKind(p.kind))
        .sort((a, b) => (a.kind === b.kind ? a.y - b.y : a.kind === 'softEarth' ? -1 : 1))
    : [];
  const zone3LandmarkProps = isSavanna
    ? scene.props
        .filter((p) => p.zoneId === SAVANNA_ZONE3_ID && !isZone3GroundKind(p.kind))
        .sort((a, b) => {
          const dy = a.y - b.y;
          if (Math.abs(dy) > 14) return dy;
          const rank = (k: BankProp['kind']) =>
            k === 'termiteMound' ? 0 : k === 'scrubBush' || k === 'thornBush' ? 1 : k === 'sedgeClump' ? 2 : 3;
          return rank(a.kind) - rank(b.kind);
        })
    : [];
  const zone3UnderlayPockets = isSavanna
    ? scene.props.filter(
        (p) =>
          p.zoneId === SAVANNA_ZONE3_ID &&
          (p.kind === 'saltLick' || p.kind === 'sedgeClump' || p.kind === 'softEarth'),
      )
    : [];

  const zone4Band = isSavanna ? findUnitBand(units, SAVANNA_ZONE4_ID) : null;
  const isZone4GroundKind = (k: BankProp['kind']) =>
    k === 'softEarth' || k === 'sandHollow';
  const zone4GroundProps = isSavanna
    ? scene.props
        .filter((p) => p.zoneId === SAVANNA_ZONE4_ID && isZone4GroundKind(p.kind))
        .sort((a, b) => (a.kind === b.kind ? a.y - b.y : a.kind === 'softEarth' ? -1 : 1))
    : [];
  const zone4LandmarkProps = isSavanna
    ? scene.props
        .filter((p) => p.zoneId === SAVANNA_ZONE4_ID && !isZone4GroundKind(p.kind))
        .sort((a, b) => {
          const dy = a.y - b.y;
          if (Math.abs(dy) > 14) return dy;
          const rank = (k: BankProp['kind']) =>
            k === 'baobab' || k === 'acacia'
              ? 0
              : k === 'scrubBush' || k === 'thornBush'
                ? 1
                : k === 'sandStone'
                  ? 2
                  : 3;
          return rank(a.kind) - rank(b.kind);
        })
    : [];
  const zone4UnderlayPockets = isSavanna
    ? scene.props.filter(
        (p) =>
          p.zoneId === SAVANNA_ZONE4_ID &&
          (p.kind === 'acacia' ||
            p.kind === 'baobab' ||
            p.kind === 'scrubBush' ||
            p.kind === 'sandHollow' ||
            p.kind === 'softEarth'),
      )
    : [];

  const zone5Band = isSavanna ? findUnitBand(units, SAVANNA_ZONE5_ID) : null;
  const isZone5GroundKind = (k: BankProp['kind']) => k === 'softEarth';
  const zone5GroundProps = isSavanna
    ? scene.props
        .filter((p) => p.zoneId === SAVANNA_ZONE5_ID && isZone5GroundKind(p.kind))
        .sort((a, b) => a.y - b.y)
    : [];
  const zone5LandmarkProps = isSavanna
    ? scene.props
        .filter((p) => p.zoneId === SAVANNA_ZONE5_ID && !isZone5GroundKind(p.kind))
        .sort((a, b) => {
          const dy = a.y - b.y;
          if (Math.abs(dy) > 14) return dy;
          const rank = (k: BankProp['kind']) =>
            k === 'acacia'
              ? 0
              : k === 'scrubBush' || k === 'thornBush'
                ? 1
                : k === 'sandStone'
                  ? 2
                  : 3;
          return rank(a.kind) - rank(b.kind);
        })
    : [];
  const zone5UnderlayPockets = isSavanna
    ? scene.props.filter(
        (p) =>
          p.zoneId === SAVANNA_ZONE5_ID &&
          (p.kind === 'acacia' || p.kind === 'scrubBush' || p.kind === 'softEarth'),
      )
    : [];

  const zone6Band = isSavanna ? findUnitBand(units, SAVANNA_ZONE6_ID) : null;
  const isZone6GroundKind = (k: BankProp['kind']) =>
    k === 'softEarth' || k === 'sandHollow';
  const zone6GroundProps = isSavanna
    ? scene.props
        .filter((p) => p.zoneId === SAVANNA_ZONE6_ID && isZone6GroundKind(p.kind))
        .sort((a, b) => (a.kind === b.kind ? a.y - b.y : a.kind === 'softEarth' ? -1 : 1))
    : [];
  const zone6LandmarkProps = isSavanna
    ? scene.props
        .filter((p) => p.zoneId === SAVANNA_ZONE6_ID && !isZone6GroundKind(p.kind))
        .sort((a, b) => {
          const dy = a.y - b.y;
          if (Math.abs(dy) > 14) return dy;
          const rank = (k: BankProp['kind']) =>
            k === 'acacia'
              ? 0
              : k === 'scrubBush' || k === 'thornBush'
                ? 1
                : k === 'sandStone'
                  ? 2
                  : 3;
          return rank(a.kind) - rank(b.kind);
        })
    : [];
  const zone6UnderlayPockets = isSavanna
    ? scene.props.filter(
        (p) =>
          p.zoneId === SAVANNA_ZONE6_ID &&
          (p.kind === 'acacia' ||
            (p.kind === 'sandStone' && (p.variant === 2 || p.variant === 3)) ||
            p.kind === 'sandHollow' ||
            p.kind === 'softEarth'),
      )
    : [];

  const zone7Band = isSavanna ? findUnitBand(units, SAVANNA_ZONE7_ID) : null;
  const isZone7GroundKind = (k: BankProp['kind']) =>
    k === 'sandHollow' || k === 'crackedEarth' || k === 'softEarth';
  const zone7GroundProps = isSavanna
    ? scene.props
        .filter((p) => p.zoneId === SAVANNA_ZONE7_ID && isZone7GroundKind(p.kind))
        .sort((a, b) => (a.kind === b.kind ? a.y - b.y : a.kind === 'crackedEarth' ? -1 : 1))
    : [];
  const zone7LandmarkProps = isSavanna
    ? scene.props
        .filter((p) => p.zoneId === SAVANNA_ZONE7_ID && !isZone7GroundKind(p.kind))
        .sort((a, b) => {
          const dy = a.y - b.y;
          if (Math.abs(dy) > 14) return dy;
          const rank = (k: BankProp['kind']) =>
            k === 'cliff'
              ? 0
              : k === 'acacia'
                ? 1
                : k === 'sandStone'
                  ? 2
                  : k === 'scrubBush' || k === 'thornBush'
                    ? 3
                    : 4;
          return rank(a.kind) - rank(b.kind);
        })
    : [];
  const zone7UnderlayPockets = isSavanna
    ? scene.props.filter(
        (p) =>
          p.zoneId === SAVANNA_ZONE7_ID &&
          (p.kind === 'cliff' ||
            p.kind === 'acacia' ||
            (p.kind === 'sandStone' && (p.variant === 4 || p.variant === 5)) ||
            (p.kind === 'sandHollow' && (p.variant === 5 || p.variant === 6))),
      )
    : [];

  const zone8Band = isSavanna ? findUnitBand(units, SAVANNA_ZONE8_ID) : null;
  const isZone8GroundKind = (k: BankProp['kind']) =>
    k === 'softEarth' || k === 'moistGrass' || k === 'dryGrass';
  const zone8GroundProps = isSavanna
    ? scene.props
        .filter((p) => p.zoneId === SAVANNA_ZONE8_ID && isZone8GroundKind(p.kind))
        .sort((a, b) => (a.kind === b.kind ? a.y - b.y : a.kind === 'softEarth' ? -1 : b.kind === 'softEarth' ? 1 : a.y - b.y))
    : [];
  const zone8LandmarkProps = isSavanna
    ? scene.props
        .filter((p) => p.zoneId === SAVANNA_ZONE8_ID && !isZone8GroundKind(p.kind))
        .sort((a, b) => {
          const dy = a.y - b.y;
          if (Math.abs(dy) > 14) return dy;
          const rank = (p: BankProp) =>
            p.kind === 'acacia' && (p.variant === 7 || p.variant === 8)
              ? 0
              : p.kind === 'acacia'
                ? 1
                : p.kind === 'scrubBush'
                  ? 2
                  : 3;
          return rank(a) - rank(b);
        })
    : [];
  const zone8UnderlayPockets = isSavanna
    ? scene.props.filter(
        (p) =>
          p.zoneId === SAVANNA_ZONE8_ID &&
          (p.kind === 'acacia' ||
            (p.kind === 'scrubBush' && p.variant === 3) ||
            (p.kind === 'softEarth' && p.variant === 2)),
      )
    : [];

  const zone9Band = isSavanna ? findUnitBand(units, SAVANNA_ZONE9_ID) : null;
  const isZone9GroundKind = (k: BankProp['kind']) =>
    k === 'softEarth' || k === 'moistGrass' || k === 'dryGrass';
  const zone9GroundProps = isSavanna
    ? scene.props
        .filter((p) => p.zoneId === SAVANNA_ZONE9_ID && isZone9GroundKind(p.kind))
        .sort((a, b) => (a.kind === b.kind ? a.y - b.y : a.kind === 'softEarth' ? -1 : b.kind === 'softEarth' ? 1 : a.y - b.y))
    : [];
  const zone9LandmarkProps = isSavanna
    ? scene.props
        .filter((p) => p.zoneId === SAVANNA_ZONE9_ID && !isZone9GroundKind(p.kind))
        .sort((a, b) => {
          const dy = a.y - b.y;
          if (Math.abs(dy) > 14) return dy;
          const rank = (p: BankProp) =>
            p.kind === 'sandStone'
              ? 0
              : p.kind === 'acacia'
                ? 1
                : p.kind === 'scrubBush'
                  ? 2
                  : 3;
          return rank(a) - rank(b);
        })
    : [];
  const zone9UnderlayPockets = isSavanna
    ? scene.props.filter(
        (p) =>
          p.zoneId === SAVANNA_ZONE9_ID &&
          (p.kind === 'acacia' ||
            (p.kind === 'sandStone' && (p.variant === 6 || p.variant === 7)) ||
            p.kind === 'softEarth'),
      )
    : [];

  // Top & bottom subtle edge fade stops calibrated in fixed px ratio so content isn't washed out
  const vStopTop = Math.min(4, Math.round((34 / Math.max(height, 1)) * 1000) / 10);
  const vStopBot = Math.max(95.5, 100 - Math.min(4.5, Math.round((48 / Math.max(height, 1)) * 1000) / 10));

  const hasRecoveryLayer = Boolean(
    isSavanna && savannaLife && (savannaLife.doneCount > 0 || savannaLife.unitStates.some((u) => u.restoration > 0.01)),
  );
  const hasForestLayer = Boolean(
    isSavanna && savannaLife && savannaLife.unitStates.some((u) => u.forestMaturity > 0.05),
  );

  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const shoreStrokePath = scene.banks.shoreContourPath;

  const ANIM_MARGIN = 220;
  const winTop = viewBand.top;
  const winBot = viewBand.bot;
  const isYMounted = (y: number) => !virtualize || isPointInWindow(y, winTop, winBot, MOUNT_MARGIN);
  const isBandMounted = (y0: number, y1: number) => !virtualize || isBandInWindow(y0, y1, winTop, winBot, MOUNT_MARGIN);
  const isOffscreen = (y: number) => virtualize && !isPointInWindow(y, winTop, winBot, ANIM_MARGIN);
  const isBandOffscreen = (y0: number, y1: number) => virtualize && !isBandInWindow(y0, y1, winTop, winBot, ANIM_MARGIN);
  const svgY0 = virtualize ? mountWindow.y0 : 0;
  const svgSpan = virtualize ? mountWindow.span : height;
  const showTransitionInWindow = hasTransition && isBandMounted(Math.min(yGround0, yCanopy0, yRiv0) - 40, height);
  const hasSeasonGroundTint = Boolean(
    hasSeasonScope &&
      seasonVisual &&
      (seasonVisual.riverTintOpacity > 0.01 || seasonVisual.bankTintOpacity > 0.01),
  );

  const zone2Mounted = Boolean(isSavanna && zone2Band && zone2Band.yEnd > zone2Band.yStart && isBandMounted(zone2Band.yStart - 40, zone2Band.yEnd + 140));
  const zone3Mounted = Boolean(isSavanna && zone3Band && zone3Band.yEnd > zone3Band.yStart && isBandMounted(zone3Band.yStart - 40, zone3Band.yEnd + 140));
  const zone4Mounted = Boolean(isSavanna && zone4Band && zone4Band.yEnd > zone4Band.yStart && isBandMounted(zone4Band.yStart - 40, zone4Band.yEnd + 140));
  const zone5Mounted = Boolean(isSavanna && zone5Band && zone5Band.yEnd > zone5Band.yStart && isBandMounted(zone5Band.yStart - 40, zone5Band.yEnd + 140));
  const zone6Mounted = Boolean(isSavanna && zone6Band && zone6Band.yEnd > zone6Band.yStart && isBandMounted(zone6Band.yStart - 40, zone6Band.yEnd + 140));
  const zone7Mounted = Boolean(isSavanna && zone7Band && zone7Band.yEnd > zone7Band.yStart && isBandMounted(zone7Band.yStart - 40, zone7Band.yEnd + 140));
  const zone8Mounted = Boolean(isSavanna && zone8Band && zone8Band.yEnd > zone8Band.yStart && isBandMounted(zone8Band.yStart - 40, zone8Band.yEnd + 140));
  const zone9Mounted = Boolean(isSavanna && zone9Band && zone9Band.yEnd > zone9Band.yStart && isBandMounted(zone9Band.yStart - 40, (hasTransition ? yGround1 : zone9Band.yEnd + 180)));

  const renderRiverLayer = (layerBiome: PathBiome, isNext: boolean) => {
    const pre = isNext ? '--jf-next' : '--jf';
    const gradUrl = isNext ? `url(#${uid}-next-river)` : `url(#${uid}-river)`;
    const savannaLayer = layerBiome === 'savanna';
    return (
      <>
        {/* Organic widened riverbed polygon ensures natural meander pools & coves are fully filled with water */}
        {scene.banks.riverBedPath && (
          <path d={scene.banks.riverBedPath} fill={gradUrl} />
        )}
        {savannaLayer ? (
          <>
            {/* Soft damp outer clay slope & shaded bank recess */}
            <path
              d={scene.riverPath}
              fill="none"
              stroke={`var(${pre}-shore)`}
              strokeWidth={riverHalfWidth * 2 + 18}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.72"
            />
            <path
              d={scene.riverPath}
              fill="none"
              stroke={`var(${pre}-shore-earth)`}
              strokeWidth={riverHalfWidth * 2 + 2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={scene.riverPath}
              fill="none"
              stroke={`var(${pre}-water-foam)`}
              strokeWidth={riverHalfWidth * 2 - 7}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={scene.riverPath}
              fill="none"
              stroke={gradUrl}
              strokeWidth={riverHalfWidth * 2 - 12}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : (
          <>
            <path
              d={scene.riverPath}
              fill="none"
              stroke={`var(${pre}-shore)`}
              strokeWidth={riverHalfWidth * 2 + 18}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={scene.riverPath}
              fill="none"
              stroke={gradUrl}
              strokeWidth={riverHalfWidth * 2 + 14}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {/* Soft emerald vegetation reflections hugging the jungle riverbanks */}
        {!savannaLayer && (
          <g className="jf-river-reflect" pointerEvents="none">
            <path
              d={scene.riverPath}
              fill="none"
              stroke="var(--jf-canopy-sil)"
              strokeWidth={riverHalfWidth * 2 + 6}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="34 46"
              opacity="0.14"
            />
            <path
              d={scene.riverPath}
              fill="none"
              stroke="var(--jf-leaf-dark)"
              strokeWidth={riverHalfWidth * 1.65}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="20 52"
              strokeDashoffset="-18"
              opacity="0.15"
            />
          </g>
        )}

        {/* Shallow sandbar shoals & subtle inner depth sheen along calmer savanna river stretches */}
        {savannaLayer && riverShoals.length > 0 && (
          <g className="sf-river-shoals" pointerEvents="none">
            {riverShoals
              .filter((s) => isYMounted(s.y))
              .map((s, idx) => (
                <g key={`rsh-${idx}`} transform={`translate(${s.x}, ${s.y}) rotate(${s.angleDeg})`}>
                  <ellipse
                    rx={s.rx}
                    ry={s.ry}
                    fill={`var(${pre}-river-stream)`}
                    opacity="0.22"
                  />
                  {s.withFoam && (
                    <ellipse
                      rx={Math.max(2, s.rx * 0.62)}
                      ry={Math.max(5, s.ry * 0.64)}
                      fill="none"
                      stroke={`var(${pre}-water-foam)`}
                      strokeWidth="1"
                      opacity="0.28"
                    />
                  )}
                </g>
              ))}
          </g>
        )}
        {savannaLayer && animRiverPath && (
          <path
            d={animRiverPath}
            fill="none"
            stroke={`var(${pre}-river-stream)`}
            strokeWidth={compact ? 5.5 : 7.5}
            strokeLinecap="round"
            strokeDasharray="36 68 18 88"
            opacity="0.18"
            pointerEvents="none"
          />
        )}

        {/* Calm outer-bend cove / backwater ripples tucked gently inside wide meanders */}
        {scene.backwaters && scene.backwaters.length > 0 && (
          <g className="jf-backwaters">
            {scene.backwaters
              .filter((bw) => !savannaLayer || isYMounted(bw.y))
              .map((bw, idx) => (
              <g key={`bw-${idx}`} transform={`translate(${bw.x}, ${bw.y}) rotate(${bw.angleDeg})`}>
                <ellipse
                  rx={bw.rx}
                  ry={bw.ry}
                  fill={`var(${pre}-river-stream)`}
                  opacity={savannaLayer ? '0.26' : '0.24'}
                />
                {!savannaLayer && (
                  <ellipse
                    rx={Math.max(4, bw.rx * 0.44)}
                    ry={Math.max(6, bw.ry * 0.52)}
                    fill={`var(${pre}-river-glint)`}
                    className="jf-river-caustic"
                    style={swayVars(bw.x, bw.y, 7.4, 4.2)}
                  />
                )}
                <ellipse
                  rx={Math.max(4, bw.rx * 0.62)}
                  ry={Math.max(8, bw.ry * 0.62)}
                  fill="none"
                  stroke={`var(${pre}-water-foam)`}
                  strokeWidth="1.2"
                  opacity="0.46"
                />
              </g>
            ))}
          </g>
        )}

        {/* Soft drifting light glints along shaded jungle water bends */}
        {!savannaLayer && scene.riverPts.length > 4 && (
          <g className="jf-river-caustics" pointerEvents="none">
            {scene.riverPts.filter((_, i) => i % 4 === 2 && i < scene.riverPts.length - 1).map((pt, idx) => (
              <ellipse
                key={`rc-${idx}`}
                cx={pt.x + (idx % 2 === 0 ? -4 : 4)}
                cy={pt.y}
                rx={compact ? 5.5 : 7}
                ry={compact ? 11 : 14}
                fill={`var(${pre}-river-glint)`}
                className="jf-river-caustic"
                style={swayVars(pt.x, pt.y, 8.2, 4.5)}
              />
            ))}
          </g>
        )}

        {animRiverPath && (
          <>
            <path
              d={animRiverPath}
              fill="none"
              stroke={`var(${pre}-river-stream)`}
              strokeWidth={savannaLayer ? (compact ? 9 : 12) : compact ? 14 : 19}
              strokeLinecap="round"
              className={savannaLayer && !isNext ? 'sf-river-stream' : undefined}
              opacity={savannaLayer && !isNext && savannaLife ? savannaLife.riverLife.streamOpacity : '0.72'}
            />
            <path
              d={animRiverPath}
              fill="none"
              className={`jf-river-flow${savannaLayer && !isNext ? ' sf-river-flow' : ''}`}
              style={isNext ? { stroke: `var(${pre}-river-stream)` } : undefined}
              strokeWidth={riverHalfWidth * (savannaLayer ? 0.34 : 0.45)}
            />
            <path
              d={animRiverPath}
              fill="none"
              stroke={`var(${pre}-river-glint)`}
              strokeWidth={savannaLayer ? 2.2 : 2.8}
              strokeLinecap="round"
              strokeDasharray="22 28"
              className={`jf-ripple${savannaLayer && !isNext ? ' sf-river-ripple' : ''}`}
            />
            <path
              d={animRiverPath}
              fill="none"
              stroke={`var(${pre}-river-glint)`}
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeDasharray="11 36"
              className={`jf-ripple jf-ripple-slow${savannaLayer && !isNext ? ' sf-river-ripple-slow' : ''}`}
            />
          </>
        )}

        {!savannaLayer && (
          shoreStrokePath ? (
            <path
              d={shoreStrokePath}
              fill="none"
              stroke={`var(${pre}-water-foam)`}
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <>
              <path
                d={scene.banks.leftShorePath}
                fill="none"
                stroke={`var(${pre}-water-foam)`}
                strokeWidth="8"
                strokeLinecap="round"
              />
              <path
                d={scene.banks.rightShorePath}
                fill="none"
                stroke={`var(${pre}-water-foam)`}
                strokeWidth="8"
                strokeLinecap="round"
              />
            </>
          )
        )}
      </>
    );
  };

  const backdropStyle: CSSProperties | undefined =
    isSavanna && (savannaLife || seasonVisual)
      ? ({
          ...(savannaLife
            ? {
                '--sf-life': savannaLife.overallRatio,
                '--sf-river-vitality': savannaLife.riverLife.vitality,
                '--sf-river-flow-dur': `${savannaLife.riverLife.flowDurationSec}s`,
                '--sf-ripple-dur': `${savannaLife.riverLife.rippleDurationSec}s`,
                '--sf-ripple-slow-dur': `${savannaLife.riverLife.rippleSlowDurationSec}s`,
                '--sf-stream-op': savannaLife.riverLife.streamOpacity,
                '--sf-flow-op': savannaLife.riverLife.flowOpacity,
                '--sf-glint-op': savannaLife.riverLife.glintOpacity,
                '--sf-foam-op': savannaLife.riverLife.foamOpacity,
              }
            : {}),
          ...(seasonVisual ? seasonVisual.cssVars : {}),
        } as CSSProperties)
      : undefined;

  const s1BlendAtY = (y: number): number => {
    if (!hasSeasonScope || section1EndY <= 0) return 0;
    return computeSavannaSectionBlend(y, section1EndY, hasMoreUnits, nextUnitHeight, height);
  };

  const localSeasonAtY = (y: number): number => {
    if (!hasSeasonScope || !seasonVisual) return 0;
    if (s1RealNodes.length > 0) return computeRealProgressSeasonAtY(y, s1RealNodes, s1ActiveIdx);
    return seasonVisual.season;
  };

  const seasonVisualAtY = (y: number) => {
    if (!seasonVisual) return null;
    if (s1RealNodes.length === 0) return seasonVisual;
    const localS = localSeasonAtY(y);
    if (Math.abs(localS - seasonVisual.season) < 0.005) return seasonVisual;
    return computeSavannaSeasonVisual(localS);
  };

  const u0Forest = savannaLife?.unitStates[0]?.forestMaturity ?? 0;
  const u1Forest = savannaLife?.unitStates[1]?.forestMaturity ?? 0;
  const u0Rec = savannaLife?.unitStates[0]?.restoration ?? 0;
  const u1Rec = savannaLife?.unitStates[1]?.restoration ?? 0;

  const effForestAtY = (y: number): number => {
    const base = savannaLife ? savannaLife.forestAtY(y) : 0;
    if (!hasSeasonScope || !seasonVisual) return base;
    if (!hasMoreUnits || y <= s1TransStart) {
      const sv = seasonVisualAtY(y) ?? seasonVisual;
      return Math.round(u0Forest * sv.forestPresence * 1000) / 1000;
    }
    if (y >= s1TransEnd) return base;
    const sv = seasonVisualAtY(s1TransStart) ?? seasonVisual;
    const s1Target = u0Forest * sv.forestPresence;
    const blend = s1BlendAtY(y);
    return Math.round((u1Forest + (s1Target - u1Forest) * blend) * 1000) / 1000;
  };

  const effRecAtY = (y: number): number => {
    const base = savannaLife ? savannaLife.restorationAtY(y) : 0;
    if (!hasSeasonScope || !seasonVisual) return base;
    if (!hasMoreUnits || y <= s1TransStart) {
      const sv = seasonVisualAtY(y) ?? seasonVisual;
      return Math.round(u0Rec * sv.restorationReveal * 1000) / 1000;
    }
    if (y >= s1TransEnd) return base;
    const sv = seasonVisualAtY(s1TransStart) ?? seasonVisual;
    const s1Target = u0Rec * sv.restorationReveal;
    const blend = s1BlendAtY(y);
    return Math.round((u1Rec + (s1Target - u1Rec) * blend) * 1000) / 1000;
  };

  const effRecStops = (() => {
    if (!hasSeasonScope || !savannaLife || !seasonVisual || height <= 0) return recStops;
    const capY = hasMoreUnits ? Math.min(height, s1TransEnd) : height;
    const step = 80;
    const merged: { y: number; v: number }[] = [];
    for (let y = 0; y < capY; y += step) {
      merged.push({ y, v: effRecAtY(y) });
    }
    merged.push({ y: capY, v: hasMoreUnits ? u1Rec : effRecAtY(capY) });
    for (const s of recStops) {
      if (s.y > capY + 2) merged.push(s);
    }
    return merged;
  })();

  const effForestStops = (() => {
    if (!hasSeasonScope || !savannaLife || !seasonVisual || height <= 0) return forestStops;
    const capY = hasMoreUnits ? Math.min(height, s1TransEnd) : height;
    const step = 80;
    const merged: { y: number; v: number }[] = [];
    for (let y = 0; y < capY; y += step) {
      merged.push({ y, v: effForestAtY(y) });
    }
    merged.push({ y: capY, v: hasMoreUnits ? u1Forest : effForestAtY(capY) });
    for (const s of forestStops) {
      if (s.y > capY + 2) merged.push(s);
    }
    return merged;
  })();

  const s1MaskHeight = hasSeasonScope
    ? Math.max(1, Math.min(height, Math.ceil((hasMoreUnits ? s1TransEnd : height) + 32)))
    : 1;
  const mountSeasonScope = Boolean(hasSeasonScope && isBandMounted(0, s1MaskHeight));

  const s1MaskStops = (() => {
    if (!hasSeasonScope || height <= 0) return [];
    if (!hasMoreUnits) {
      return [
        { offset: 0, op: 1 },
        { offset: 100, op: 1 },
      ];
    }
    const stops: { offset: number; op: number }[] = [{ offset: 0, op: 1 }];
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = s1TransStart + (s1TransEnd - s1TransStart) * t;
      const pct = Math.max(0, Math.min(100, Math.round((y / s1MaskHeight) * 1000) / 10));
      stops.push({ offset: pct, op: Math.round((1 - smoothstep01(t)) * 1000) / 1000 });
    }
    if (stops[stops.length - 1]!.offset < 100) {
      stops.push({ offset: 100, op: 0 });
    }
    return stops;
  })();

  const recMaskBounds = (() => {
    if (!hasRecoveryLayer || !savannaLife || height <= 0) return null;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const s of effRecStops) {
      if (s.v > 0.005) {
        if (s.y < minY) minY = s.y;
        if (s.y > maxY) maxY = s.y;
      }
    }
    for (const o of savannaLife.nodeOases) {
      if (o.groundOpacity > 0.02) {
        if (o.y - o.groundRy * 1.4 < minY) minY = o.y - o.groundRy * 1.4;
        if (o.y + o.groundRy * 1.4 > maxY) maxY = o.y + o.groundRy * 1.4;
      }
    }
    for (const tp of savannaLife.trailPatches) {
      if (tp.strength > 0.02) {
        if (tp.y - tp.ry * 1.4 < minY) minY = tp.y - tp.ry * 1.4;
        if (tp.y + tp.ry * 1.4 > maxY) maxY = tp.y + tp.ry * 1.4;
      }
    }
    if (!Number.isFinite(minY) || !Number.isFinite(maxY)) return null;
    const y0 = Math.max(0, Math.floor(minY - 80));
    const y1 = Math.min(height, Math.ceil(maxY + 100));
    if (y1 <= y0) return null;
    return { y0, y1, span: Math.max(1, y1 - y0) };
  })();

  const forestMaskBounds = (() => {
    if (!hasForestLayer || !savannaLife || height <= 0) return null;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const s of effForestStops) {
      if (s.v > 0.005) {
        if (s.y < minY) minY = s.y;
        if (s.y > maxY) maxY = s.y;
      }
    }
    if (!Number.isFinite(minY) || !Number.isFinite(maxY)) return null;
    const y0 = Math.max(0, Math.floor(minY - 80));
    const y1 = Math.min(height, Math.ceil(maxY + 100));
    if (y1 <= y0) return null;
    return { y0, y1, span: Math.max(1, y1 - y0) };
  })();

  const renderRecoveryLayer = Boolean(recMaskBounds);
  const renderForestLayer = Boolean(forestMaskBounds);

  const lifeBand =
    isSavanna && savannaLife
      ? savannaLife.overallRatio <= 0
        ? '0'
        : savannaLife.overallRatio < 0.35
          ? 'low'
          : savannaLife.overallRatio < 0.78
            ? 'mid'
            : 'high'
      : undefined;

  return (
    <>
      {isSavanna && !topFade && (
        <>
          <div className="savanna-world-backdrop" aria-hidden="true">
            <img
              src={savannaPlainLowerDay}
              alt=""
              className="savanna-world-flanks is-day"
              decoding="async"
            />
            <img
              src={savannaPlainLowerDusk}
              alt=""
              className="savanna-world-flanks is-dusk"
              decoding="async"
            />
            <div className="savanna-world-atmosphere" />
          </div>
          <div className="savanna-world-upper-flanks" aria-hidden="true">
            <img
              src={savannaWorldFlanksDay}
              alt=""
              className="savanna-world-upper-img is-day"
              decoding="async"
            />
            <img
              src={savannaWorldFlanksDusk}
              alt=""
              className="savanna-world-upper-img is-dusk"
              decoding="async"
            />
          </div>
          <div className="savanna-world-top-vista" aria-hidden="true">
            <img
              src={savannaHorizonDay}
              alt=""
              className="savanna-world-horizon is-day"
              decoding="async"
            />
            <img
              src={savannaHorizonDusk}
              alt=""
              className="savanna-world-horizon is-dusk"
              decoding="async"
            />
          </div>
        </>
      )}
      <div
        ref={backdropRef}
        className={`jungle-backdrop${hasSeasonScope ? ' has-s1-season' : ''}`}
        style={backdropStyle}
        data-savanna-life={lifeBand}
        data-savanna-season={seasonVisual?.stage}
        data-savanna-season-val={seasonVisual?.season}
        data-backwater-count={scene.backwaters?.length ?? 0}
        aria-hidden="true"
      >
      <svg
        className="jungle-svg"
        viewBox={`0 ${svgY0} ${width} ${svgSpan}`}
        width={width}
        height={svgSpan}
        style={
          virtualize
            ? {
                position: 'absolute',
                left: 0,
                top: `${svgY0}px`,
                width: '100%',
                height: `${svgSpan}px`,
              }
            : undefined
        }
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id={`${uid}-river`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--jf-river-top)" />
            <stop offset="50%" stopColor="var(--jf-river-mid)" />
            <stop offset="100%" stopColor="var(--jf-river-bot)" />
          </linearGradient>
          <linearGradient id={`${uid}-left-bank`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
            <stop offset="0%" stopColor="var(--jf-bank-deep)" />
            <stop offset="30%" stopColor="var(--jf-bank)" />
            <stop offset="47%" stopColor="var(--jf-bank-hi)" />
            <stop offset="53%" stopColor="var(--jf-bank-hi)" />
            <stop offset="70%" stopColor="var(--jf-bank)" />
            <stop offset="100%" stopColor="var(--jf-bank-deep)" />
          </linearGradient>
          <linearGradient id={`${uid}-right-bank`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
            <stop offset="0%" stopColor="var(--jf-bank-deep)" />
            <stop offset="30%" stopColor="var(--jf-bank)" />
            <stop offset="47%" stopColor="var(--jf-bank-hi)" />
            <stop offset="53%" stopColor="var(--jf-bank-hi)" />
            <stop offset="70%" stopColor="var(--jf-bank)" />
            <stop offset="100%" stopColor="var(--jf-bank-deep)" />
          </linearGradient>
          {isSavanna && (
            <>
              <pattern
                id={`${uid}-sv-ground-pat`}
                patternUnits="userSpaceOnUse"
                width={compact ? 300 : 380}
                height={compact ? 300 : 380}
              >
                <image
                  href={savannaGroundTile}
                  x="0"
                  y="0"
                  width={compact ? 300 : 380}
                  height={compact ? 300 : 380}
                  preserveAspectRatio="xMidYMid slice"
                />
              </pattern>
              {!compact && (
                <pattern
                  id={`${uid}-sv-terrain-rich-pat`}
                  patternUnits="userSpaceOnUse"
                  width={310}
                  height={310}
                  patternTransform="rotate(7)"
                >
                  <image
                    href={savannaTerrainRichTile}
                    x="0"
                    y="0"
                    width={310}
                    height={310}
                    preserveAspectRatio="xMidYMid slice"
                  />
                </pattern>
              )}
              {renderRecoveryLayer && (
                <pattern
                  id={`${uid}-sv-oasis-pat`}
                  patternUnits="userSpaceOnUse"
                  width={compact ? 250 : 320}
                  height={compact ? 250 : 320}
                >
                  <image
                    href={savannaOasisTile}
                    x="0"
                    y="0"
                    width={compact ? 250 : 320}
                    height={compact ? 250 : 320}
                    preserveAspectRatio="xMidYMid slice"
                  />
                </pattern>
              )}
              <clipPath id={`${uid}-sv-banks-clip`}>
                <path d={scene.banks.leftBankPath} />
                <path d={scene.banks.rightBankPath} />
              </clipPath>
              <linearGradient
                id={`${uid}-sv-horizon-fade`}
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1="0"
                x2="0"
                y2={compact ? 275 : 310}
              >
                <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="68%" stopColor="#ffffff" stopOpacity="0.96" />
                <stop offset="86%" stopColor="#ffffff" stopOpacity="0.46" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0" />
              </linearGradient>
              <mask
                id={`${uid}-sv-horizon-mask`}
                maskUnits="userSpaceOnUse"
                x="0"
                y="0"
                width={width}
                height={compact ? 290 : 320}
              >
                <rect x="0" y="0" width={width} height={compact ? 290 : 320} fill={`url(#${uid}-sv-horizon-fade)`} />
              </mask>
              <linearGradient
                id={`${uid}-sv-tile-fade`}
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1="0"
                x2="0"
                y2="680"
              >
                <stop offset="0%" stopColor="#000000" stopOpacity="0" />
                <stop offset="15%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="85%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0" />
              </linearGradient>
              <mask
                id={`${uid}-sv-tile-mask`}
                maskUnits="userSpaceOnUse"
                x="0"
                y="0"
                width={width}
                height="680"
              >
                <rect x="0" y="0" width={width} height="680" fill={`url(#${uid}-sv-tile-fade)`} />
              </mask>
              <pattern
                id={`${uid}-sv-corridor-pat-day`}
                patternUnits="userSpaceOnUse"
                width={width}
                height="1160"
              >
                <image href={savannaCorridorDay} x="0" y="0" width={width} height="680" preserveAspectRatio="xMidYMid slice" />
                <g transform={`translate(${width}, 580) scale(-1, 1)`}>
                  <g mask={`url(#${uid}-sv-tile-mask)`}>
                    <image href={savannaCorridorDay} x="0" y="0" width={width} height="680" preserveAspectRatio="xMidYMid slice" />
                  </g>
                </g>
                <g transform={`translate(${width}, -580) scale(-1, 1)`}>
                  <g mask={`url(#${uid}-sv-tile-mask)`}>
                    <image href={savannaCorridorDay} x="0" y="0" width={width} height="680" preserveAspectRatio="xMidYMid slice" />
                  </g>
                </g>
              </pattern>
              <pattern
                id={`${uid}-sv-corridor-pat-dusk`}
                patternUnits="userSpaceOnUse"
                width={width}
                height="1160"
              >
                <image href={savannaCorridorDusk} x="0" y="0" width={width} height="680" preserveAspectRatio="xMidYMid slice" />
                <g transform={`translate(${width}, 580) scale(-1, 1)`}>
                  <g mask={`url(#${uid}-sv-tile-mask)`}>
                    <image href={savannaCorridorDusk} x="0" y="0" width={width} height="680" preserveAspectRatio="xMidYMid slice" />
                  </g>
                </g>
                <g transform={`translate(${width}, -580) scale(-1, 1)`}>
                  <g mask={`url(#${uid}-sv-tile-mask)`}>
                    <image href={savannaCorridorDusk} x="0" y="0" width={width} height="680" preserveAspectRatio="xMidYMid slice" />
                  </g>
                </g>
              </pattern>
              <radialGradient id={`${uid}-sv-ct-hi`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" className="savanna-stop-hi" stopOpacity="1" />
                <stop offset="55%" className="savanna-stop-hi" stopOpacity="0.46" />
                <stop offset="100%" className="savanna-stop-hi" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`${uid}-sv-ct-dark`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" className="savanna-stop-dark" stopOpacity="1" />
                <stop offset="55%" className="savanna-stop-dark" stopOpacity="0.46" />
                <stop offset="100%" className="savanna-stop-dark" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`${uid}-sv-ct-olive`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" className="savanna-stop-olive" stopOpacity="1" />
                <stop offset="55%" className="savanna-stop-olive" stopOpacity="0.48" />
                <stop offset="100%" className="savanna-stop-olive" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`${uid}-sv-sun-left`} cx="14%" cy="6%" r="58%">
                <stop offset="0%" stopColor="var(--jf-sky-glow)" stopOpacity="0.28" />
                <stop offset="55%" stopColor="var(--jf-sky-glow)" stopOpacity="0.09" />
                <stop offset="100%" stopColor="var(--jf-sky-glow)" stopOpacity="0" />
              </radialGradient>
            </>
          )}
          {hasTransition && (
            <>
              <linearGradient id={`${uid}-base-bg`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={height}>
                <stop offset="0%" stopColor="var(--jf-canopy-bg)" />
                <stop offset={`${Math.round((yGround0 / height) * 1000) / 10}%`} stopColor="var(--jf-canopy-bg)" />
                <stop offset={`${Math.round((yGround1 / height) * 1000) / 10}%`} stopColor="var(--jf-next-canopy-bg)" />
                <stop offset="100%" stopColor="var(--jf-next-canopy-bg)" />
              </linearGradient>
              <linearGradient id={`${uid}-next-river`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--jf-next-river-top)" />
                <stop offset="50%" stopColor="var(--jf-next-river-mid)" />
                <stop offset="100%" stopColor="var(--jf-next-river-bot)" />
              </linearGradient>
              <linearGradient id={`${uid}-next-left-bank`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="var(--jf-next-bank-deep)" />
                <stop offset="68%" stopColor="var(--jf-next-bank)" />
                <stop offset="100%" stopColor="var(--jf-next-bank-hi)" />
              </linearGradient>
              <linearGradient id={`${uid}-next-right-bank`} x1="1" y1="0" x2="0" y2="0">
                <stop offset="0%" stopColor="var(--jf-next-bank-deep)" />
                <stop offset="68%" stopColor="var(--jf-next-bank)" />
                <stop offset="100%" stopColor="var(--jf-next-bank-hi)" />
              </linearGradient>
              <clipPath id={`${uid}-ground-top-clip`}>
                <rect x="0" y="0" width={width} height={yGround0 + 1} />
              </clipPath>
              <linearGradient id={`${uid}-mask-grad`} gradientUnits="userSpaceOnUse" x1="0" y1={yGround0} x2="0" y2={yGround1}>
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="52%" stopColor="#9e9e9e" />
                <stop offset="100%" stopColor="#000000" />
              </linearGradient>
              <linearGradient id={`${uid}-wave-grad`} gradientUnits="userSpaceOnUse" x1="0" y1={Math.max(0, waveY - 38)} x2="0" y2={waveY + 26}>
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="45%" stopColor="#ffffff" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0.22" />
              </linearGradient>
              <mask
                id={`${uid}-primary-mask`}
                maskUnits="userSpaceOnUse"
                x="0"
                y={Math.max(0, yGround0 - 2)}
                width={width}
                height={Math.max(1, yGround1 - Math.max(0, yGround0 - 2))}
              >
                <rect x="0" y={Math.max(0, yGround0 - 2)} width={width} height="3" fill="#ffffff" />
                <rect x="0" y={yGround0} width={width} height={Math.max(1, yGround1 - yGround0)} fill={`url(#${uid}-mask-grad)`} />
                <path d={wavePath} fill={`url(#${uid}-wave-grad)`} />
              </mask>
              <clipPath id={`${uid}-canopy-top-clip`}>
                <rect x="0" y="0" width={width} height={yCanopy0 + 1} />
              </clipPath>
              <linearGradient id={`${uid}-canopy-grad`} gradientUnits="userSpaceOnUse" x1="0" y1={yCanopy0} x2="0" y2={yCanopy1}>
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#000000" />
              </linearGradient>
              <mask
                id={`${uid}-canopy-mask`}
                maskUnits="userSpaceOnUse"
                x="0"
                y={Math.max(0, yCanopy0 - 2)}
                width={width}
                height={Math.max(1, yCanopy1 - Math.max(0, yCanopy0 - 2))}
              >
                <rect x="0" y={Math.max(0, yCanopy0 - 2)} width={width} height="3" fill="#ffffff" />
                <rect x="0" y={yCanopy0} width={width} height={Math.max(1, yCanopy1 - yCanopy0)} fill={`url(#${uid}-canopy-grad)`} />
              </mask>
              <clipPath id={`${uid}-riv-top-clip`}>
                <rect x="0" y="0" width={width} height={yRiv0 + 1} />
              </clipPath>
              <clipPath id={`${uid}-riv-bot-clip`}>
                <rect x="0" y={Math.max(0, yRiv0 - 1)} width={width} height={Math.max(1, height - Math.max(0, yRiv0 - 1))} />
              </clipPath>
              <linearGradient id={`${uid}-riv-a-grad`} gradientUnits="userSpaceOnUse" x1="0" y1={yRiv0} x2="0" y2={yRiv1}>
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#000000" />
              </linearGradient>
              <mask
                id={`${uid}-river-blend-mask`}
                maskUnits="userSpaceOnUse"
                x="0"
                y={Math.max(0, yRiv0 - 2)}
                width={width}
                height={Math.max(1, yRiv1 - Math.max(0, yRiv0 - 2))}
              >
                <rect x="0" y={Math.max(0, yRiv0 - 2)} width={width} height="3" fill="#ffffff" />
                <rect x="0" y={yRiv0} width={width} height={Math.max(1, yRiv1 - yRiv0)} fill={`url(#${uid}-riv-a-grad)`} />
              </mask>
            </>
          )}
          <radialGradient id={`${uid}-clearing`}>
            <stop offset="0%" stopColor="var(--jf-clearing)" stopOpacity="0.92" />
            <stop offset="72%" stopColor="var(--jf-clearing)" stopOpacity="0.48" />
            <stop offset="100%" stopColor="var(--jf-clearing)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-sun-wash`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--jf-beam)" stopOpacity={isSavanna ? '0.26' : '0.10'} />
            <stop offset="55%" stopColor="var(--jf-beam)" stopOpacity={isSavanna ? '0.11' : '0.04'} />
            <stop offset="100%" stopColor="var(--jf-beam)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-sunmote`}>
            <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.72" />
            <stop offset="50%" stopColor="#fde68a" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-moon`}>
            <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.14" />
            <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.05" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-firefly`}>
            <stop offset="0%" stopColor="#fef9c3" stopOpacity="1" />
            <stop offset="35%" stopColor="#fde047" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-sky-glow`} cx="50%" cy="18%" r="60%">
            <stop offset="0%" stopColor="var(--jf-sky-glow)" stopOpacity={isSavanna ? '0.28' : '0.12'} />
            <stop offset="58%" stopColor="var(--jf-sky-glow)" stopOpacity={isSavanna ? '0.11' : '0.045'} />
            <stop offset="100%" stopColor="var(--jf-sky-glow)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${uid}-sky-open`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--jf-sky-haze)" stopOpacity="0.92" />
            <stop offset="48%" stopColor="var(--jf-sky-haze)" stopOpacity="0.44" />
            <stop offset="100%" stopColor="var(--jf-sky-haze)" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`${uid}-mist-puff`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--jf-mist-color)" stopOpacity="0.82" />
            <stop offset="52%" stopColor="var(--jf-mist-color)" stopOpacity="0.38" />
            <stop offset="100%" stopColor="var(--jf-mist-color)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${uid}-mist-band`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--jf-mist-color)" stopOpacity="0" />
            <stop offset="38%" stopColor="var(--jf-mist-color)" stopOpacity="0.58" />
            <stop offset="68%" stopColor="var(--jf-mist-color)" stopOpacity="0.34" />
            <stop offset="100%" stopColor="var(--jf-mist-color)" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`${uid}-solar-haze`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--jf-sky-glow)" stopOpacity="0.22" />
            <stop offset="48%" stopColor="var(--jf-sky-haze)" stopOpacity="0.46" />
            <stop offset="100%" stopColor="var(--jf-sky-haze)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${uid}-vignette`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--jf-canopy-sil)" stopOpacity={isSavanna ? '0.2' : '0.34'} />
            <stop offset="9%" stopColor="var(--jf-canopy-sil)" stopOpacity="0" />
            <stop offset="91%" stopColor="var(--jf-canopy-sil)" stopOpacity="0" />
            <stop offset="100%" stopColor="var(--jf-canopy-sil)" stopOpacity={isSavanna ? '0.2' : '0.34'} />
          </linearGradient>
          {hasTransition && (
            <>
              <linearGradient id={`${uid}-next-vignette`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="var(--jf-next-canopy-sil)" stopOpacity={targetBiome === 'savanna' ? '0.2' : '0.34'} />
                <stop offset="9%" stopColor="var(--jf-next-canopy-sil)" stopOpacity="0" />
                <stop offset="91%" stopColor="var(--jf-next-canopy-sil)" stopOpacity="0" />
                <stop offset="100%" stopColor="var(--jf-next-canopy-sil)" stopOpacity={targetBiome === 'savanna' ? '0.2' : '0.34'} />
              </linearGradient>
              <linearGradient id={`${uid}-vig-fade`} gradientUnits="userSpaceOnUse" x1="0" y1={yGround0} x2="0" y2={yGround1}>
                <stop offset="0%" stopColor="#000000" />
                <stop offset="100%" stopColor="#ffffff" />
              </linearGradient>
              <mask id={`${uid}-next-vig-mask`} maskUnits="userSpaceOnUse" x="0" y={yGround0} width={width} height={Math.max(1, height - yGround0)}>
                <rect x="0" y={yGround0} width={width} height={Math.max(1, yGround1 - yGround0)} fill={`url(#${uid}-vig-fade)`} />
                <rect x="0" y={yGround1} width={width} height={Math.max(0, height - yGround1)} fill="#ffffff" />
              </mask>
            </>
          )}
          {topFade && !isSavanna && (
            <>
              <linearGradient id={`${uid}-top-canopy-grad`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="170">
                <stop offset="0%" stopColor="#000000" />
                <stop offset="55%" stopColor="#b0b0b0" />
                <stop offset="100%" stopColor="#ffffff" />
              </linearGradient>
              <mask id={`${uid}-top-canopy-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={Math.min(height, 170)}>
                <rect x="0" y="0" width={width} height={Math.min(height, 170)} fill={`url(#${uid}-top-canopy-grad)`} />
              </mask>
              <clipPath id={`${uid}-top-canopy-rest`}>
                <rect x="0" y="169" width={width} height={Math.max(1, height - 169)} />
              </clipPath>
            </>
          )}
          {units?.map((u, idx) => (
            <linearGradient key={u.id} id={`${uid}-utint-${idx}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={u.color} stopOpacity="0" />
              <stop offset="30%" stopColor={u.color} stopOpacity="0.82" />
              <stop offset="70%" stopColor={u.color} stopOpacity="0.82" />
              <stop offset="100%" stopColor={u.color} stopOpacity="0" />
            </linearGradient>
          ))}
          {renderRecoveryLayer && recMaskBounds && savannaLife && (
            <>
              <linearGradient id={`${uid}-rec-bank`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
                <stop offset="0%" stopColor="var(--sf-rec-bank-deep)" />
                <stop offset="30%" stopColor="var(--sf-rec-bank)" />
                <stop offset="47%" stopColor="var(--sf-rec-bank-hi)" />
                <stop offset="53%" stopColor="var(--sf-rec-bank-hi)" />
                <stop offset="70%" stopColor="var(--sf-rec-bank)" />
                <stop offset="100%" stopColor="var(--sf-rec-bank-deep)" />
              </linearGradient>
              <linearGradient id={`${uid}-rec-grad`} gradientUnits="userSpaceOnUse" x1="0" y1={recMaskBounds.y0} x2="0" y2={recMaskBounds.y1}>
                {effRecStops
                  .filter((s) => s.y >= recMaskBounds.y0 - 80 && s.y <= recMaskBounds.y1 + 80)
                  .map((s, idx) => (
                    <stop
                      key={`rs-${idx}`}
                      offset={`${Math.max(0, Math.min(100, Math.round(((s.y - recMaskBounds.y0) / recMaskBounds.span) * 1000) / 10))}%`}
                      stopColor="#ffffff"
                      stopOpacity={s.v}
                    />
                  ))}
              </linearGradient>
              <radialGradient id={`${uid}-rec-oasis-alpha`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
                <stop offset="56%" stopColor="#ffffff" stopOpacity="0.62" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </radialGradient>
              <mask id={`${uid}-rec-mask`} maskUnits="userSpaceOnUse" x="0" y={recMaskBounds.y0} width={width} height={recMaskBounds.span}>
                <rect x="0" y={recMaskBounds.y0} width={width} height={recMaskBounds.span} fill={`url(#${uid}-rec-grad)`} />
                {savannaLife.nodeOases.map((o) => {
                  const s1F = s1BlendAtY(o.y);
                  const sv = s1F > 0.02 ? seasonVisualAtY(o.y) : null;
                  const mul = sv ? 1 + (sv.restorationReveal - 1) * s1F : 1;
                  const op = o.groundOpacity * mul;
                  if (op < 0.02) return null;
                  return (
                    <ellipse
                      key={`rm-${o.id}`}
                      cx={o.x}
                      cy={o.y + 6}
                      rx={o.groundRx * 1.18}
                      ry={o.groundRy * 1.18}
                      fill={`url(#${uid}-rec-oasis-alpha)`}
                      opacity={Math.round(op * 1000) / 1000}
                    />
                  );
                })}
                {savannaLife.trailPatches.map((tp) => {
                  const s1F = s1BlendAtY(tp.y);
                  const sv = s1F > 0.02 ? seasonVisualAtY(tp.y) : null;
                  const mul = sv ? 1 + (sv.restorationReveal - 1) * s1F : 1;
                  const op = tp.strength * 0.78 * mul;
                  if (op < 0.02) return null;
                  return (
                    <ellipse
                      key={`rmt-${tp.key}`}
                      cx={tp.x}
                      cy={tp.y}
                      rx={tp.rx * 1.15}
                      ry={tp.ry * 1.15}
                      transform={`rotate(${tp.angleDeg} ${tp.x} ${tp.y})`}
                      fill={`url(#${uid}-rec-oasis-alpha)`}
                      opacity={Math.round(op * 1000) / 1000}
                    />
                  );
                })}
              </mask>
              <clipPath id={`${uid}-rec-clip`}>
                <rect x="0" y={recMaskBounds.y0} width={width} height={recMaskBounds.span} />
              </clipPath>
            </>
          )}
          {renderForestLayer && forestMaskBounds && savannaLife && (
            <>
              <linearGradient id={`${uid}-forest-bank`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
                <stop offset="0%" stopColor="var(--jf-forest-bank-deep)" />
                <stop offset="30%" stopColor="var(--jf-forest-bank)" />
                <stop offset="47%" stopColor="var(--jf-forest-bank-hi)" />
                <stop offset="53%" stopColor="var(--jf-forest-bank-hi)" />
                <stop offset="70%" stopColor="var(--jf-forest-bank)" />
                <stop offset="100%" stopColor="var(--jf-forest-bank-deep)" />
              </linearGradient>
              <linearGradient id={`${uid}-forest-river`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--jf-forest-river-top)" />
                <stop offset="50%" stopColor="var(--jf-forest-river-mid)" />
                <stop offset="100%" stopColor="var(--jf-forest-river-bot)" />
              </linearGradient>
              <linearGradient id={`${uid}-forest-grad`} gradientUnits="userSpaceOnUse" x1="0" y1={forestMaskBounds.y0} x2="0" y2={forestMaskBounds.y1}>
                {effForestStops
                  .filter((s) => s.y >= forestMaskBounds.y0 - 80 && s.y <= forestMaskBounds.y1 + 80)
                  .map((s, idx) => (
                    <stop
                      key={`fs-${idx}`}
                      offset={`${Math.max(0, Math.min(100, Math.round(((s.y - forestMaskBounds.y0) / forestMaskBounds.span) * 1000) / 10))}%`}
                      stopColor="#ffffff"
                      stopOpacity={s.v}
                    />
                  ))}
              </linearGradient>
              <mask id={`${uid}-forest-mask`} maskUnits="userSpaceOnUse" x="0" y={forestMaskBounds.y0} width={width} height={forestMaskBounds.span}>
                <rect x="0" y={forestMaskBounds.y0} width={width} height={forestMaskBounds.span} fill={`url(#${uid}-forest-grad)`} />
                {savannaLife.unitStates.map((u, idx) => {
                  if (hasSeasonScope && idx === 0) return null;
                  const next = idx < savannaLife.unitStates.length - 1 ? savannaLife.unitStates[idx + 1]! : null;
                  if (!next || Math.abs(u.forestMaturity - next.forestMaturity) < 0.25) return null;
                  const by = Math.round(u.yEnd + 32);
                  const higher = Math.max(u.forestMaturity, next.forestMaturity);
                  const goingDown = u.forestMaturity > next.forestMaturity;
                  const crestY = goingDown ? by - 26 : by + 26;
                  const lobePath = `M 0 ${by} C ${Math.round(width * 0.14)} ${crestY + (goingDown ? 44 : -44)}, ${Math.round(width * 0.3)} ${crestY - (goingDown ? 10 : -10)}, ${Math.round(width * 0.46)} ${by + (goingDown ? 18 : -18)} C ${Math.round(width * 0.62)} ${by - (goingDown ? 16 : -16)}, ${Math.round(width * 0.82)} ${crestY + (goingDown ? 42 : -42)}, ${width} ${by + (goingDown ? 6 : -6)} L ${width} ${crestY} L 0 ${crestY} Z`;
                  return (
                    <g key={`fw-${u.id}`}>
                      <path d={lobePath} fill="#ffffff" opacity={0.86 * higher} />
                      <ellipse cx={Math.round(width * 0.14)} cy={by + (goingDown ? 8 : -8)} rx={Math.round(width * 0.18)} ry="28" fill="#ffffff" opacity={0.62 * higher} />
                      <ellipse cx={Math.round(width * 0.84)} cy={by + (goingDown ? 10 : -10)} rx={Math.round(width * 0.2)} ry="30" fill="#ffffff" opacity={0.62 * higher} />
                    </g>
                  );
                })}
              </mask>
              <clipPath id={`${uid}-forest-clip`}>
                <rect x="0" y={forestMaskBounds.y0} width={width} height={forestMaskBounds.span} />
              </clipPath>
            </>
          )}
          {mountSeasonScope && (
            <>
              <linearGradient id={`${uid}-s1-feather-grad`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={s1MaskHeight}>
                {s1MaskStops.map((st, idx) => (
                  <stop key={`s1f-${idx}`} offset={`${st.offset}%`} stopColor="#ffffff" stopOpacity={st.op} />
                ))}
              </linearGradient>
              <mask id={`${uid}-s1-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={s1MaskHeight}>
                <rect x="0" y="0" width={width} height={s1MaskHeight} fill={`url(#${uid}-s1-feather-grad)`} />
              </mask>
              <clipPath id={`${uid}-s1-clip`}>
                <rect x="0" y="0" width={width} height={s1MaskHeight} />
              </clipPath>
              <linearGradient id={`${uid}-s1-bank`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
                <stop offset="0%" stopColor="var(--sf-s1-bank-deep)" />
                <stop offset="30%" stopColor="var(--sf-s1-bank)" />
                <stop offset="47%" stopColor="var(--sf-s1-bank-hi)" />
                <stop offset="53%" stopColor="var(--sf-s1-bank-hi)" />
                <stop offset="70%" stopColor="var(--sf-s1-bank)" />
                <stop offset="100%" stopColor="var(--sf-s1-bank-deep)" />
              </linearGradient>
              <linearGradient id={`${uid}-s1-river`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--sf-s1-river-top)" />
                <stop offset="50%" stopColor="var(--sf-s1-river-mid)" />
                <stop offset="100%" stopColor="var(--sf-s1-river-bot)" />
              </linearGradient>
              <linearGradient id={`${uid}-s1-sky-open`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--sf-s1-sky-haze)" stopOpacity="0.46" />
                <stop offset="58%" stopColor="var(--sf-s1-sky-haze)" stopOpacity="0.16" />
                <stop offset="100%" stopColor="var(--sf-s1-sky-haze)" stopOpacity="0" />
              </linearGradient>
              <radialGradient id={`${uid}-s1-sky-glow`} cx="50%" cy="18%" r="58%">
                <stop offset="0%" stopColor="var(--sf-s1-sky-glow)" stopOpacity="0.22" />
                <stop offset="60%" stopColor="var(--sf-s1-sky-glow)" stopOpacity="0.08" />
                <stop offset="100%" stopColor="var(--sf-s1-sky-glow)" stopOpacity="0" />
              </radialGradient>
            </>
          )}
          {zone2Mounted && zone2Band && (() => {
            const zTop = Math.max(0, zone2Band.yStart - 24);
            const zBot = Math.min(height, zone2Band.yEnd + 120);
            const zSpan = Math.max(1, zBot - zTop);
            const inStop = Math.min(28, Math.round((110 / zSpan) * 1000) / 10);
            const outStop = Math.max(72, Math.round((1 - 120 / zSpan) * 1000) / 10);
            return (
              <>
                <linearGradient id={`${uid}-z2-feather`} gradientUnits="userSpaceOnUse" x1="0" y1={zTop} x2="0" y2={zBot}>
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                  <stop offset={`${inStop}%`} stopColor="#ffffff" stopOpacity="1" />
                  <stop offset={`${outStop}%`} stopColor="#ffffff" stopOpacity="1" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </linearGradient>
                <mask id={`${uid}-z2-mask`} maskUnits="userSpaceOnUse" x="0" y={zTop} width={width} height={zSpan}>
                  <rect x="0" y={zTop} width={width} height={zSpan} fill={`url(#${uid}-z2-feather)`} />
                </mask>
                <linearGradient id={`${uid}-z2-mineral`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
                  <stop offset="0%" stopColor="var(--sf-z2-edge)" />
                  <stop offset="28%" stopColor="var(--sf-z2-mid)" />
                  <stop offset="50%" stopColor="var(--sf-z2-core)" />
                  <stop offset="72%" stopColor="var(--sf-z2-mid)" />
                  <stop offset="100%" stopColor="var(--sf-z2-edge)" />
                </linearGradient>
                <radialGradient id={`${uid}-z2-apron`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--sf-z2-apron)" stopOpacity="0.62" />
                  <stop offset="62%" stopColor="var(--sf-z2-apron)" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="var(--sf-z2-apron)" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`${uid}-z2-shade`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--sf-z2-shade)" stopOpacity="0.52" />
                  <stop offset="65%" stopColor="var(--sf-z2-shade)" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="var(--sf-z2-shade)" stopOpacity="0" />
                </radialGradient>
              </>
            );
          })()}
          {zone3Mounted && zone3Band && (() => {
            const zTop = Math.max(0, zone3Band.yStart - 24);
            const zBot = Math.min(height, zone3Band.yEnd + 120);
            const zSpan = Math.max(1, zBot - zTop);
            const inStop = Math.min(28, Math.round((120 / zSpan) * 1000) / 10);
            const outStop = Math.max(72, Math.round((1 - 120 / zSpan) * 1000) / 10);
            return (
              <>
                <linearGradient id={`${uid}-z3-feather`} gradientUnits="userSpaceOnUse" x1="0" y1={zTop} x2="0" y2={zBot}>
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                  <stop offset={`${inStop}%`} stopColor="#ffffff" stopOpacity="1" />
                  <stop offset={`${outStop}%`} stopColor="#ffffff" stopOpacity="1" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </linearGradient>
                <mask id={`${uid}-z3-mask`} maskUnits="userSpaceOnUse" x="0" y={zTop} width={width} height={zSpan}>
                  <rect x="0" y={zTop} width={width} height={zSpan} fill={`url(#${uid}-z3-feather)`} />
                </mask>
                <linearGradient id={`${uid}-z3-lowland`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
                  <stop offset="0%" stopColor="var(--sf-z3-edge)" />
                  <stop offset="28%" stopColor="var(--sf-z3-mid)" />
                  <stop offset="50%" stopColor="var(--sf-z3-core)" />
                  <stop offset="72%" stopColor="var(--sf-z3-mid)" />
                  <stop offset="100%" stopColor="var(--sf-z3-edge)" />
                </linearGradient>
                <radialGradient id={`${uid}-z3-salt`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--sf-z3-salt-glow)" stopOpacity="0.65" />
                  <stop offset="60%" stopColor="var(--sf-z3-salt-glow)" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="var(--sf-z3-salt-glow)" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`${uid}-z3-damp`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--sf-z3-damp)" stopOpacity="0.48" />
                  <stop offset="64%" stopColor="var(--sf-z3-damp)" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="var(--sf-z3-damp)" stopOpacity="0" />
                </radialGradient>
              </>
            );
          })()}
          {zone4Mounted && zone4Band && (() => {
            const zTop = Math.max(0, zone4Band.yStart - 24);
            const zBot = Math.min(height, zone4Band.yEnd + 120);
            const zSpan = Math.max(1, zBot - zTop);
            const inStop = Math.min(28, Math.round((120 / zSpan) * 1000) / 10);
            const outStop = Math.max(72, Math.round((1 - 120 / zSpan) * 1000) / 10);
            return (
              <>
                <linearGradient id={`${uid}-z4-feather`} gradientUnits="userSpaceOnUse" x1="0" y1={zTop} x2="0" y2={zBot}>
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                  <stop offset={`${inStop}%`} stopColor="#ffffff" stopOpacity="1" />
                  <stop offset={`${outStop}%`} stopColor="#ffffff" stopOpacity="1" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </linearGradient>
                <mask id={`${uid}-z4-mask`} maskUnits="userSpaceOnUse" x="0" y={zTop} width={width} height={zSpan}>
                  <rect x="0" y={zTop} width={width} height={zSpan} fill={`url(#${uid}-z4-feather)`} />
                </mask>
                <linearGradient id={`${uid}-z4-grove`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
                  <stop offset="0%" stopColor="var(--sf-z4-edge)" />
                  <stop offset="28%" stopColor="var(--sf-z4-mid)" />
                  <stop offset="50%" stopColor="var(--sf-z4-core)" />
                  <stop offset="72%" stopColor="var(--sf-z4-mid)" />
                  <stop offset="100%" stopColor="var(--sf-z4-edge)" />
                </linearGradient>
                <radialGradient id={`${uid}-z4-shade`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--sf-z4-shade)" stopOpacity="0.62" />
                  <stop offset="62%" stopColor="var(--sf-z4-shade)" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="var(--sf-z4-shade)" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`${uid}-z4-glade`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--sf-z4-glade)" stopOpacity="0.52" />
                  <stop offset="64%" stopColor="var(--sf-z4-glade)" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="var(--sf-z4-glade)" stopOpacity="0" />
                </radialGradient>
              </>
            );
          })()}
          {zone5Mounted && zone5Band && (() => {
            const zTop = Math.max(0, zone5Band.yStart - 24);
            const zBot = Math.min(height, zone5Band.yEnd + 120);
            const zSpan = Math.max(1, zBot - zTop);
            const inStop = Math.min(28, Math.round((120 / zSpan) * 1000) / 10);
            const outStop = Math.max(72, Math.round((1 - 120 / zSpan) * 1000) / 10);
            return (
              <>
                <linearGradient id={`${uid}-z5-feather`} gradientUnits="userSpaceOnUse" x1="0" y1={zTop} x2="0" y2={zBot}>
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                  <stop offset={`${inStop}%`} stopColor="#ffffff" stopOpacity="1" />
                  <stop offset={`${outStop}%`} stopColor="#ffffff" stopOpacity="1" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </linearGradient>
                <mask id={`${uid}-z5-mask`} maskUnits="userSpaceOnUse" x="0" y={zTop} width={width} height={zSpan}>
                  <rect x="0" y={zTop} width={width} height={zSpan} fill={`url(#${uid}-z5-feather)`} />
                </mask>
                <linearGradient id={`${uid}-z5-grove`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
                  <stop offset="0%" stopColor="var(--sf-z5-edge)" />
                  <stop offset="28%" stopColor="var(--sf-z5-mid)" />
                  <stop offset="50%" stopColor="var(--sf-z5-core)" />
                  <stop offset="72%" stopColor="var(--sf-z5-mid)" />
                  <stop offset="100%" stopColor="var(--sf-z5-edge)" />
                </linearGradient>
                <radialGradient id={`${uid}-z5-shade`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--sf-z5-shade)" stopOpacity="0.64" />
                  <stop offset="62%" stopColor="var(--sf-z5-shade)" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="var(--sf-z5-shade)" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`${uid}-z5-dapple`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--sf-z5-dapple)" stopOpacity="0.54" />
                  <stop offset="64%" stopColor="var(--sf-z5-dapple)" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="var(--sf-z5-dapple)" stopOpacity="0" />
                </radialGradient>
              </>
            );
          })()}
          {zone6Mounted && zone6Band && (() => {
            const zTop = Math.max(0, zone6Band.yStart - 24);
            const zBot = Math.min(height, zone6Band.yEnd + 120);
            const zSpan = Math.max(1, zBot - zTop);
            const inStop = Math.min(28, Math.round((120 / zSpan) * 1000) / 10);
            const outStop = Math.max(72, Math.round((1 - 120 / zSpan) * 1000) / 10);
            return (
              <>
                <linearGradient id={`${uid}-z6-feather`} gradientUnits="userSpaceOnUse" x1="0" y1={zTop} x2="0" y2={zBot}>
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                  <stop offset={`${inStop}%`} stopColor="#ffffff" stopOpacity="1" />
                  <stop offset={`${outStop}%`} stopColor="#ffffff" stopOpacity="1" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </linearGradient>
                <mask id={`${uid}-z6-mask`} maskUnits="userSpaceOnUse" x="0" y={zTop} width={width} height={zSpan}>
                  <rect x="0" y={zTop} width={width} height={zSpan} fill={`url(#${uid}-z6-feather)`} />
                </mask>
                <linearGradient id={`${uid}-z6-clearing`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
                  <stop offset="0%" stopColor="var(--sf-z6-edge)" />
                  <stop offset="28%" stopColor="var(--sf-z6-mid)" />
                  <stop offset="50%" stopColor="var(--sf-z6-core)" />
                  <stop offset="72%" stopColor="var(--sf-z6-mid)" />
                  <stop offset="100%" stopColor="var(--sf-z6-edge)" />
                </linearGradient>
                <radialGradient id={`${uid}-z6-shade`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--sf-z6-shade)" stopOpacity="0.64" />
                  <stop offset="62%" stopColor="var(--sf-z6-shade)" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="var(--sf-z6-shade)" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`${uid}-z6-hush`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--sf-z6-hush)" stopOpacity="0.5" />
                  <stop offset="64%" stopColor="var(--sf-z6-hush)" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="var(--sf-z6-hush)" stopOpacity="0" />
                </radialGradient>
              </>
            );
          })()}
          {zone7Mounted && zone7Band && (() => {
            const zTop = Math.max(0, zone7Band.yStart - 24);
            const zBot = Math.min(height, zone7Band.yEnd + 120);
            const zSpan = Math.max(1, zBot - zTop);
            const inStop = Math.min(28, Math.round((120 / zSpan) * 1000) / 10);
            const outStop = Math.max(72, Math.round((1 - 120 / zSpan) * 1000) / 10);
            return (
              <>
                <linearGradient id={`${uid}-z7-feather`} gradientUnits="userSpaceOnUse" x1="0" y1={zTop} x2="0" y2={zBot}>
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                  <stop offset={`${inStop}%`} stopColor="#ffffff" stopOpacity="1" />
                  <stop offset={`${outStop}%`} stopColor="#ffffff" stopOpacity="1" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </linearGradient>
                <mask id={`${uid}-z7-mask`} maskUnits="userSpaceOnUse" x="0" y={zTop} width={width} height={zSpan}>
                  <rect x="0" y={zTop} width={width} height={zSpan} fill={`url(#${uid}-z7-feather)`} />
                </mask>
                <linearGradient id={`${uid}-z7-strata`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
                  <stop offset="0%" stopColor="var(--sf-z7-edge)" />
                  <stop offset="28%" stopColor="var(--sf-z7-mid)" />
                  <stop offset="50%" stopColor="var(--sf-z7-core)" />
                  <stop offset="72%" stopColor="var(--sf-z7-mid)" />
                  <stop offset="100%" stopColor="var(--sf-z7-edge)" />
                </linearGradient>
                <radialGradient id={`${uid}-z7-scree`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--sf-z7-scree)" stopOpacity="0.62" />
                  <stop offset="62%" stopColor="var(--sf-z7-scree)" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="var(--sf-z7-scree)" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`${uid}-z7-shade`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--sf-z7-shade)" stopOpacity="0.56" />
                  <stop offset="64%" stopColor="var(--sf-z7-shade)" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="var(--sf-z7-shade)" stopOpacity="0" />
                </radialGradient>
              </>
            );
          })()}
          {zone8Mounted && zone8Band && (() => {
            const zTop = Math.max(0, zone8Band.yStart - 24);
            const zBot = Math.min(height, zone8Band.yEnd + 120);
            const zSpan = Math.max(1, zBot - zTop);
            const inStop = Math.min(28, Math.round((120 / zSpan) * 1000) / 10);
            const outStop = Math.max(72, Math.round((1 - 120 / zSpan) * 1000) / 10);
            return (
              <>
                <linearGradient id={`${uid}-z8-feather`} gradientUnits="userSpaceOnUse" x1="0" y1={zTop} x2="0" y2={zBot}>
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                  <stop offset={`${inStop}%`} stopColor="#ffffff" stopOpacity="1" />
                  <stop offset={`${outStop}%`} stopColor="#ffffff" stopOpacity="1" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </linearGradient>
                <mask id={`${uid}-z8-mask`} maskUnits="userSpaceOnUse" x="0" y={zTop} width={width} height={zSpan}>
                  <rect x="0" y={zTop} width={width} height={zSpan} fill={`url(#${uid}-z8-feather)`} />
                </mask>
                <linearGradient id={`${uid}-z8-mosaic`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
                  <stop offset="0%" stopColor="var(--sf-z8-edge)" />
                  <stop offset="28%" stopColor="var(--sf-z8-mid)" />
                  <stop offset="50%" stopColor="var(--sf-z8-core)" />
                  <stop offset="72%" stopColor="var(--sf-z8-mid)" />
                  <stop offset="100%" stopColor="var(--sf-z8-edge)" />
                </linearGradient>
                <radialGradient id={`${uid}-z8-meadow`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--sf-z8-meadow)" stopOpacity="0.54" />
                  <stop offset="62%" stopColor="var(--sf-z8-meadow)" stopOpacity="0.20" />
                  <stop offset="100%" stopColor="var(--sf-z8-meadow)" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`${uid}-z8-ash`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--sf-z8-ash)" stopOpacity="0.52" />
                  <stop offset="64%" stopColor="var(--sf-z8-ash)" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="var(--sf-z8-ash)" stopOpacity="0" />
                </radialGradient>
              </>
            );
          })()}
          {zone9Mounted && zone9Band && (() => {
            const zTop = Math.max(0, zone9Band.yStart - 24);
            const zBot = Math.min(height, hasTransition ? yGround1 : zone9Band.yEnd + 160);
            const zSpan = Math.max(1, zBot - zTop);
            const inPx = 120;
            const outPx = hasTransition ? 190 : 150;
            const inStop = Math.min(28, Math.round((inPx / zSpan) * 1000) / 10);
            const outStop = Math.max(68, Math.round((1 - outPx / zSpan) * 1000) / 10);
            return (
              <>
                <linearGradient id={`${uid}-z9-feather`} gradientUnits="userSpaceOnUse" x1="0" y1={zTop} x2="0" y2={zBot}>
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                  <stop offset={`${inStop}%`} stopColor="#ffffff" stopOpacity="1" />
                  <stop offset={`${outStop}%`} stopColor="#ffffff" stopOpacity="1" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </linearGradient>
                <mask id={`${uid}-z9-mask`} maskUnits="userSpaceOnUse" x="0" y={zTop} width={width} height={zSpan}>
                  <rect x="0" y={zTop} width={width} height={zSpan} fill={`url(#${uid}-z9-feather)`} />
                </mask>
                <linearGradient id={`${uid}-z9-corridor`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
                  <stop offset="0%" stopColor="var(--sf-z9-edge)" />
                  <stop offset="30%" stopColor="var(--sf-z9-mid)" />
                  <stop offset="50%" stopColor="var(--sf-z9-core)" />
                  <stop offset="70%" stopColor="var(--sf-z9-mid)" />
                  <stop offset="100%" stopColor="var(--sf-z9-edge)" />
                </linearGradient>
                <radialGradient id={`${uid}-z9-glade`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--sf-z9-glade)" stopOpacity="0.52" />
                  <stop offset="60%" stopColor="var(--sf-z9-glade)" stopOpacity="0.20" />
                  <stop offset="100%" stopColor="var(--sf-z9-glade)" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`${uid}-z9-cairn`} cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="var(--sf-z9-cairn-wash)" stopOpacity="0.46" />
                  <stop offset="62%" stopColor="var(--sf-z9-cairn-wash)" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="var(--sf-z9-cairn-wash)" stopOpacity="0" />
                </radialGradient>
              </>
            );
          })()}
        </defs>

        {/* Base biome floor */}
        <rect
          x="0"
          y={svgY0}
          width={width}
          height={svgSpan}
          fill={hasTransition ? `url(#${uid}-base-bg)` : 'var(--jf-canopy-bg)'}
          rx={0}
        />

        {/* Water channel drawn underneath scalloped banks */}
        {showTransitionInWindow ? (
          <>
            <g clipPath={`url(#${uid}-riv-top-clip)`}>{renderRiverLayer(biome, false)}</g>
            <g clipPath={`url(#${uid}-riv-bot-clip)`}>{renderRiverLayer(targetBiome, true)}</g>
            <g mask={`url(#${uid}-river-blend-mask)`}>{renderRiverLayer(biome, false)}</g>
          </>
        ) : (
          renderRiverLayer(biome, false)
        )}

        {/* Left & right terrain plains clipped cleanly along the creek/river rim */}
        {showTransitionInWindow ? (
          <>
            <path d={scene.banks.leftBankPath} fill={`url(#${uid}-next-left-bank)`} />
            <path d={scene.banks.rightBankPath} fill={`url(#${uid}-next-right-bank)`} />
            <g clipPath={`url(#${uid}-ground-top-clip)`}>
              <path d={scene.banks.leftBankPath} fill={`url(#${uid}-left-bank)`} />
              <path d={scene.banks.rightBankPath} fill={`url(#${uid}-right-bank)`} />
            </g>
            <g mask={`url(#${uid}-primary-mask)`}>
              <path d={scene.banks.leftBankPath} fill={`url(#${uid}-left-bank)`} />
              <path d={scene.banks.rightBankPath} fill={`url(#${uid}-right-bank)`} />
            </g>
          </>
        ) : (
          <>
            <path d={scene.banks.leftBankPath} fill={`url(#${uid}-left-bank)`} />
            <path d={scene.banks.rightBankPath} fill={`url(#${uid}-right-bank)`} />
          </>
        )}

        {/* Crisp shoreline / bluff embankment rim */}
        {showTransitionInWindow ? (
          <>
            <g clipPath={`url(#${uid}-riv-top-clip)`}>
              {shoreStrokePath ? (
                <path d={shoreStrokePath} fill="none" stroke="var(--jf-shore-line)" strokeWidth={isSavanna ? '1.7' : '2.2'} strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <>
                  <path d={scene.banks.leftShorePath} fill="none" stroke="var(--jf-shore-line)" strokeWidth={isSavanna ? '1.7' : '2.2'} strokeLinecap="round" />
                  <path d={scene.banks.rightShorePath} fill="none" stroke="var(--jf-shore-line)" strokeWidth={isSavanna ? '1.7' : '2.2'} strokeLinecap="round" />
                </>
              )}
            </g>
            <g clipPath={`url(#${uid}-riv-bot-clip)`}>
              {shoreStrokePath ? (
                <path d={shoreStrokePath} fill="none" stroke="var(--jf-next-shore-line)" strokeWidth={targetBiome === 'savanna' ? '1.7' : '2.2'} strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <>
                  <path d={scene.banks.leftShorePath} fill="none" stroke="var(--jf-next-shore-line)" strokeWidth={targetBiome === 'savanna' ? '1.7' : '2.2'} strokeLinecap="round" />
                  <path d={scene.banks.rightShorePath} fill="none" stroke="var(--jf-next-shore-line)" strokeWidth={targetBiome === 'savanna' ? '1.7' : '2.2'} strokeLinecap="round" />
                </>
              )}
            </g>
            <g mask={`url(#${uid}-river-blend-mask)`}>
              {shoreStrokePath ? (
                <path d={shoreStrokePath} fill="none" stroke="var(--jf-shore-line)" strokeWidth={isSavanna ? '1.7' : '2.2'} strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <>
                  <path d={scene.banks.leftShorePath} fill="none" stroke="var(--jf-shore-line)" strokeWidth={isSavanna ? '1.7' : '2.2'} strokeLinecap="round" />
                  <path d={scene.banks.rightShorePath} fill="none" stroke="var(--jf-shore-line)" strokeWidth={isSavanna ? '1.7' : '2.2'} strokeLinecap="round" />
                </>
              )}
            </g>
          </>
        ) : shoreStrokePath ? (
          <path d={shoreStrokePath} fill="none" stroke="var(--jf-shore-line)" strokeWidth={isSavanna ? '1.7' : '2.2'} strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <>
            <path d={scene.banks.leftShorePath} fill="none" stroke="var(--jf-shore-line)" strokeWidth={isSavanna ? '1.7' : '2.2'} strokeLinecap="round" />
            <path d={scene.banks.rightShorePath} fill="none" stroke="var(--jf-shore-line)" strokeWidth={isSavanna ? '1.7' : '2.2'} strokeLinecap="round" />
          </>
        )}

        {/* Layer 2: Recovering savanna steppe turf & damp stream sheen emerging along partially completed sections */}
        {renderRecoveryLayer && (
          <g clipPath={`url(#${uid}-rec-clip)`}>
            <g className="sf-recovery-layer" mask={`url(#${uid}-rec-mask)`}>
              <path
                d={scene.riverPath}
                fill="none"
                stroke="var(--sf-rec-stream)"
                strokeWidth={compact ? 11 : 15}
                strokeLinecap="round"
                opacity="0.34"
              />
              <path d={scene.banks.leftBankPath} fill={`url(#${uid}-rec-bank)`} />
              <path d={scene.banks.rightBankPath} fill={`url(#${uid}-rec-bank)`} />
              <g clipPath={`url(#${uid}-sv-banks-clip)`}>
                <rect
                  x="0"
                  y={recMaskBounds!.y0}
                  width={width}
                  height={recMaskBounds!.span}
                  fill={`url(#${uid}-sv-oasis-pat)`}
                  className="savanna-oasis-tex"
                />
              </g>
              {shoreStrokePath ? (
                <path d={shoreStrokePath} fill="none" stroke="var(--sf-rec-shore)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" opacity="0.68" />
              ) : (
                <>
                  <path d={scene.banks.leftShorePath} fill="none" stroke="var(--sf-rec-shore)" strokeWidth="2.8" strokeLinecap="round" opacity="0.68" />
                  <path d={scene.banks.rightShorePath} fill="none" stroke="var(--sf-rec-shore)" strokeWidth="2.8" strokeLinecap="round" opacity="0.68" />
                </>
              )}
            </g>
          </g>
        )}

        {/* Layer 3: Full mature forest ecosystem (deep forest river, emerald banks, shoreline foam & 3-layer canopy silhouettes) */}
        {renderForestLayer && (
          <g clipPath={`url(#${uid}-forest-clip)`}>
            <g className="sf-forest-layer" mask={`url(#${uid}-forest-mask)`}>
              {scene.banks.riverBedPath && (
                <path d={scene.banks.riverBedPath} fill={`url(#${uid}-forest-river)`} />
              )}
              <path
                d={scene.riverPath}
                fill="none"
                stroke="var(--jf-forest-sil)"
                strokeWidth={riverHalfWidth * 2.1}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="28 46"
                className="jf-river-reflect"
                opacity="0.14"
              />
              <path
                d={scene.riverPath}
                fill="none"
                stroke="var(--jf-forest-shore)"
                strokeWidth={riverHalfWidth * 2.4 + 14}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={scene.riverPath}
                fill="none"
                stroke={`url(#${uid}-forest-river)`}
                strokeWidth={riverHalfWidth * 2.38 + 10}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={scene.riverPath}
                fill="none"
                stroke="var(--jf-forest-river-stream)"
                strokeWidth={compact ? 14 : 18}
                strokeLinecap="round"
                opacity="0.72"
              />
              {shoreStrokePath ? (
                <path d={shoreStrokePath} fill="none" stroke="var(--jf-forest-water-foam)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <>
                  <path d={scene.banks.leftShorePath} fill="none" stroke="var(--jf-forest-water-foam)" strokeWidth="7" strokeLinecap="round" />
                  <path d={scene.banks.rightShorePath} fill="none" stroke="var(--jf-forest-water-foam)" strokeWidth="7" strokeLinecap="round" />
                </>
              )}
              <path d={scene.banks.leftBankPath} fill={`url(#${uid}-forest-bank)`} />
              <path d={scene.banks.rightBankPath} fill={`url(#${uid}-forest-bank)`} />
              {shoreStrokePath ? (
                <path d={shoreStrokePath} fill="none" stroke="var(--jf-forest-shore-line)" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <>
                  <path d={scene.banks.leftShorePath} fill="none" stroke="var(--jf-forest-shore-line)" strokeWidth="2.3" strokeLinecap="round" />
                  <path d={scene.banks.rightShorePath} fill="none" stroke="var(--jf-forest-shore-line)" strokeWidth="2.3" strokeLinecap="round" />
                </>
              )}
              <g className="sf-forest-canopy">
                <path d={scene.canopyFarL} fill="var(--jf-forest-sil)" opacity="0.22" />
                <path d={scene.canopyFarR} fill="var(--jf-forest-sil)" opacity="0.22" />
                <path d={scene.canopyMidL} fill="var(--jf-forest-sil)" opacity="0.42" />
                <path d={scene.canopyMidR} fill="var(--jf-forest-sil)" opacity="0.42" />
                <path d={scene.canopyNearL} fill="var(--jf-forest-sil)" opacity="0.68" />
                <path d={scene.canopyNearR} fill="var(--jf-forest-sil)" opacity="0.68" />
              </g>
            </g>
          </g>
        )}

        {/* Section-1-only seasonal ground & river palette (dry ochre savanna -> lush green oasis, zero grey fog) */}
        {hasSeasonGroundTint && mountSeasonScope && seasonVisual && (
          <g clipPath={`url(#${uid}-s1-clip)`}>
            <g className="sf-season-ground" mask={`url(#${uid}-s1-mask)`} pointerEvents="none">
              {seasonVisual.riverTintOpacity > 0.01 && (
                <g opacity={seasonVisual.riverTintOpacity}>
                  {scene.banks.riverBedPath && (
                    <path d={scene.banks.riverBedPath} fill={`url(#${uid}-s1-river)`} />
                  )}
                  <path
                    d={scene.riverPath}
                    fill="none"
                    stroke={`url(#${uid}-s1-river)`}
                    strokeWidth={riverHalfWidth * 2 + 6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={scene.riverPath}
                    fill="none"
                    stroke="var(--sf-s1-river-stream)"
                    strokeWidth={compact ? 10 : 14}
                    strokeLinecap="round"
                    opacity="0.52"
                  />
                </g>
              )}
              {seasonVisual.bankTintOpacity > 0.01 && (
                <g opacity={seasonVisual.bankTintOpacity}>
                  <path d={scene.banks.leftBankPath} fill={`url(#${uid}-s1-bank)`} />
                  <path d={scene.banks.rightBankPath} fill={`url(#${uid}-s1-bank)`} />
                </g>
              )}
            </g>
          </g>
        )}

        {/* Painterly savanna ground texture, rolling topographic hills, horizon vista & quiet watering pools */}
        {isSavanna && (
          <g className="savanna-terrain-detail" pointerEvents="none">
            <g clipPath={`url(#${uid}-sv-banks-clip)`}>
              {/* Seamless gouache soil texture + richer pebble/dry-grass layer on both banks */}
              <rect
                x="0"
                y={svgY0}
                width={width}
                height={svgSpan}
                fill={`url(#${uid}-sv-ground-pat)`}
                className="savanna-ground-tex"
              />
              {!compact && (
                <rect
                  x="0"
                  y={svgY0}
                  width={width}
                  height={svgSpan}
                  fill={`url(#${uid}-sv-terrain-rich-pat)`}
                  className="savanna-ground-tex-rich"
                />
              )}
              {/* Mobile/compact cohesive hand-painted ink-and-gouache valley corridor (single cached 1080px repeating pattern, zero 46x mask stalls) */}
              <g className="savanna-corridor-bands">
                <rect
                  x="0"
                  y={svgY0}
                  width={width}
                  height={svgSpan}
                  fill={`url(#${uid}-sv-corridor-pat-day)`}
                  className="savanna-corridor-img is-day"
                />
                <rect
                  x="0"
                  y={svgY0}
                  width={width}
                  height={svgSpan}
                  fill={`url(#${uid}-sv-corridor-pat-dusk)`}
                  className="savanna-corridor-img is-dusk"
                />
              </g>
              {/* Soft radial rolling hill contours, sunlit crests & muted olive-grass depressions */}
              {savannaRelief?.contours
                .filter((c) => isYMounted(c.y))
                .map((c, idx) => (
                <ellipse
                  key={`svc-${idx}`}
                  cx={c.x}
                  cy={c.y}
                  rx={c.rx}
                  ry={c.ry}
                  transform={`rotate(${c.rot} ${c.x} ${c.y})`}
                  opacity={c.op * 0.45}
                  fill={`url(#${uid}-sv-ct-${c.tone})`}
                />
              ))}
              {/* Zone 2 («Тело и чувства») sun-warmed granite mineral earth & shady kopje aprons */}
              {zone2Mounted && zone2Band && (
                <g
                  className="savanna-zone2-underlay"
                  data-zone="unit:slon-2"
                  mask={`url(#${uid}-z2-mask)`}
                >
                  <rect
                    x="0"
                    y={Math.max(0, zone2Band.yStart - 24)}
                    width={width}
                    height={Math.min(height, zone2Band.yEnd + 120) - Math.max(0, zone2Band.yStart - 24)}
                    fill={`url(#${uid}-z2-mineral)`}
                    className="savanna-z2-soil-wash"
                  />
                  {zone2UnderlayPockets
                    .filter((p) => isYMounted(p.y))
                    .map((p, idx) => {
                    const isCliff = p.kind === 'cliff';
                    const isAcacia = p.kind === 'acacia';
                    const ax = isCliff ? (p.flip ? width - 32 * p.scale : 32 * p.scale) : p.x;
                    const ay = p.y + (isCliff ? 18 : isAcacia ? 18 : 6);
                    return (
                      <g key={`z2u-${idx}`}>
                        <ellipse
                          cx={ax}
                          cy={ay}
                          rx={isCliff ? 58 * p.scale : isAcacia ? 44 * p.scale : 34 * p.scale}
                          ry={isCliff ? 24 * p.scale : isAcacia ? 18 * p.scale : 14 * p.scale}
                          fill={`url(#${uid}-z2-${isAcacia ? 'shade' : 'apron'})`}
                          opacity={p.opacity ?? 1}
                        />
                        {isCliff && (
                          <ellipse
                            cx={ax + (p.flip ? -22 : 22)}
                            cy={ay + 12}
                            rx={36 * p.scale}
                            ry={15 * p.scale}
                            fill={`url(#${uid}-z2-shade)`}
                            opacity={0.75}
                          />
                        )}
                      </g>
                    );
                  })}
                </g>
              )}
              {/* Zone 3 («Питание и работа организма») humid lowland silt, soft bank loam & subtle mineral salt-pan bloom */}
              {zone3Mounted && zone3Band && (
                <g
                  className="savanna-zone3-underlay"
                  data-zone="unit:slon-3"
                  mask={`url(#${uid}-z3-mask)`}
                >
                  <rect
                    x="0"
                    y={Math.max(0, zone3Band.yStart - 24)}
                    width={width}
                    height={Math.min(height, zone3Band.yEnd + 120) - Math.max(0, zone3Band.yStart - 24)}
                    fill={`url(#${uid}-z3-lowland)`}
                    className="savanna-z3-lowland-wash"
                  />
                  {zone3UnderlayPockets
                    .filter((p) => isYMounted(p.y))
                    .map((p, idx) => {
                    const isSalt = p.kind === 'saltLick';
                    const isSedge = p.kind === 'sedgeClump';
                    return (
                      <ellipse
                        key={`z3u-${idx}`}
                        cx={p.x}
                        cy={p.y + (isSalt ? 1 : isSedge ? 4 : 1)}
                        rx={(isSalt ? 34 : isSedge ? 24 : 28) * p.scale}
                        ry={(isSalt ? 15 : isSedge ? 10 : 12) * p.scale}
                        fill={`url(#${uid}-z3-${isSalt ? 'salt' : 'damp'})`}
                        opacity={p.opacity ?? 1}
                      />
                    );
                  })}
                </g>
              )}
              {/* Zone 4 («Семья, общество, общение») warm shaded gathering groves, canopy shade pockets & trodden riverbank glades */}
              {zone4Mounted && zone4Band && (
                <g
                  className="savanna-zone4-underlay"
                  data-zone="unit:slon-4"
                  mask={`url(#${uid}-z4-mask)`}
                >
                  <rect
                    x="0"
                    y={Math.max(0, zone4Band.yStart - 24)}
                    width={width}
                    height={Math.min(height, zone4Band.yEnd + 120) - Math.max(0, zone4Band.yStart - 24)}
                    fill={`url(#${uid}-z4-grove)`}
                    className="savanna-z4-grove-wash"
                  />
                  {zone4UnderlayPockets
                    .filter((p) => isYMounted(p.y))
                    .map((p, idx) => {
                    const isTree = p.kind === 'acacia' || p.kind === 'baobab';
                    const isBush = p.kind === 'scrubBush';
                    const isShade = isTree || isBush;
                    return (
                      <ellipse
                        key={`z4u-${idx}`}
                        cx={p.x + (isTree ? (p.flip ? -4 : 4) : 0)}
                        cy={p.y + (isTree ? 20 : isBush ? 7 : 2)}
                        rx={(isTree ? 48 : isBush ? 24 : 26) * p.scale}
                        ry={(isTree ? 20 : isBush ? 10 : 11) * p.scale}
                        fill={`url(#${uid}-z4-${isShade ? 'shade' : 'glade'})`}
                        opacity={p.opacity ?? 1}
                      />
                    );
                  })}
                </g>
              )}
              {/* Zone 5 («Размножение, муст и взросление») golden-barked fever-tree woodland wash & dappled shelter pockets */}
              {zone5Mounted && zone5Band && (
                <g
                  className="savanna-zone5-underlay"
                  data-zone="unit:slon-5"
                  mask={`url(#${uid}-z5-mask)`}
                >
                  <rect
                    x="0"
                    y={Math.max(0, zone5Band.yStart - 24)}
                    width={width}
                    height={Math.min(height, zone5Band.yEnd + 120) - Math.max(0, zone5Band.yStart - 24)}
                    fill={`url(#${uid}-z5-grove)`}
                    className="savanna-z5-grove-wash"
                  />
                  {zone5UnderlayPockets
                    .filter((p) => isYMounted(p.y))
                    .map((p, idx) => {
                    const isTree = p.kind === 'acacia';
                    const isBush = p.kind === 'scrubBush';
                    const isShade = isTree || isBush;
                    return (
                      <ellipse
                        key={`z5u-${idx}`}
                        cx={p.x + (isTree ? (p.flip ? -4 : 4) : 0)}
                        cy={p.y + (isTree ? 21 : isBush ? 7 : 2)}
                        rx={(isTree ? 48 : isBush ? 24 : 26) * p.scale}
                        ry={(isTree ? 20 : isBush ? 10 : 11) * p.scale}
                        fill={`url(#${uid}-z5-${isShade ? 'shade' : 'dapple'})`}
                        opacity={p.opacity ?? 1}
                      />
                    );
                  })}
                </g>
              )}
              {/* Zone 6 («Разум, память и социальное познание») quiet old-acacia clearing wash, muted light & canopy shade */}
              {zone6Mounted && zone6Band && (
                <g
                  className="savanna-zone6-underlay"
                  data-zone="unit:slon-6"
                  mask={`url(#${uid}-z6-mask)`}
                >
                  <rect
                    x="0"
                    y={Math.max(0, zone6Band.yStart - 24)}
                    width={width}
                    height={Math.min(height, zone6Band.yEnd + 120) - Math.max(0, zone6Band.yStart - 24)}
                    fill={`url(#${uid}-z6-clearing)`}
                    className="savanna-z6-clearing-wash"
                  />
                  {zone6UnderlayPockets
                    .filter((p) => isYMounted(p.y))
                    .map((p, idx) => {
                    const isTree = p.kind === 'acacia';
                    const isStone = p.kind === 'sandStone';
                    return (
                      <ellipse
                        key={`z6u-${idx}`}
                        cx={p.x + (isTree ? (p.flip ? -4 : 4) : 0)}
                        cy={p.y + (isTree ? 22 : isStone ? 5 : 2)}
                        rx={(isTree ? 52 : isStone ? 24 : 26) * p.scale}
                        ry={(isTree ? 22 : isStone ? 10 : 10) * p.scale}
                        fill={`url(#${uid}-z6-${isTree ? 'shade' : 'hush'})`}
                        opacity={p.opacity ?? 1}
                      />
                    );
                  })}
                </g>
              )}
              {/* Zone 7 («Эволюция, палеонтология и геномика») ancient stony soil, stratified scree aprons & dry flank relief */}
              {zone7Mounted && zone7Band && (
                <g
                  className="savanna-zone7-underlay"
                  data-zone="unit:slon-7"
                  mask={`url(#${uid}-z7-mask)`}
                >
                  <rect
                    x="0"
                    y={Math.max(0, zone7Band.yStart - 24)}
                    width={width}
                    height={Math.min(height, zone7Band.yEnd + 120) - Math.max(0, zone7Band.yStart - 24)}
                    fill={`url(#${uid}-z7-strata)`}
                    className="savanna-z7-strata-wash"
                  />
                  {zone7UnderlayPockets
                    .filter((p) => isYMounted(p.y))
                    .map((p, idx) => {
                    const isCliff = p.kind === 'cliff';
                    const isTree = p.kind === 'acacia';
                    const ax = isCliff ? (p.flip ? width - 30 * p.scale : 30 * p.scale) : p.x + (isTree ? (p.flip ? -4 : 4) : 0);
                    const ay = p.y + (isCliff ? 20 : isTree ? 21 : 4);
                    return (
                      <ellipse
                        key={`z7u-${idx}`}
                        cx={ax}
                        cy={ay}
                        rx={(isCliff ? 56 : isTree ? 46 : 28) * p.scale}
                        ry={(isCliff ? 22 : isTree ? 18 : 11) * p.scale}
                        fill={`url(#${uid}-z7-${isTree ? 'shade' : 'scree'})`}
                        opacity={p.opacity ?? 1}
                      />
                    );
                  })}
                </g>
              )}
              {/* Zone 8 («Слоны и природа») ecological savanna mosaic: meadow loam washes, ash pockets & shrub edge shade */}
              {zone8Mounted && zone8Band && (
                <g
                  className="savanna-zone8-underlay"
                  data-zone="unit:slon-8"
                  mask={`url(#${uid}-z8-mask)`}
                >
                  <rect
                    x="0"
                    y={Math.max(0, zone8Band.yStart - 24)}
                    width={width}
                    height={Math.min(height, zone8Band.yEnd + 120) - Math.max(0, zone8Band.yStart - 24)}
                    fill={`url(#${uid}-z8-mosaic)`}
                    className="savanna-z8-mosaic-wash"
                  />
                  {zone8UnderlayPockets
                    .filter((p) => isYMounted(p.y))
                    .map((p, idx) => {
                    const isCharred = p.kind === 'acacia' && (p.variant === 7 || p.variant === 8);
                    const isTree = p.kind === 'acacia' && !isCharred;
                    const isShrub = p.kind === 'scrubBush';
                    const ax = p.x + (isTree ? (p.flip ? -4 : 4) : 0);
                    const ay = p.y + (isCharred ? 22 : isTree ? 21 : isShrub ? 6 : 2);
                    return (
                      <ellipse
                        key={`z8u-${idx}`}
                        cx={ax}
                        cy={ay}
                        rx={(isCharred ? 44 : isTree ? 48 : isShrub ? 34 : 32) * p.scale}
                        ry={(isCharred ? 18 : isTree ? 19 : isShrub ? 14 : 13) * p.scale}
                        fill={`url(#${uid}-z8-${isCharred ? 'ash' : 'meadow'})`}
                        opacity={p.opacity ?? 1}
                      />
                    );
                  })}
                </g>
              )}
              {/* Zone 9 («Слоны и человек») calm borderland savanna & conservation corridor: sunlit clearings & soft cairn washes */}
              {zone9Mounted && zone9Band && (
                <g
                  className="savanna-zone9-underlay"
                  data-zone="unit:slon-9"
                  mask={`url(#${uid}-z9-mask)`}
                >
                  <rect
                    x="0"
                    y={Math.max(0, zone9Band.yStart - 24)}
                    width={width}
                    height={Math.max(1, Math.min(height, hasTransition ? yGround1 : zone9Band.yEnd + 160) - Math.max(0, zone9Band.yStart - 24))}
                    fill={`url(#${uid}-z9-corridor)`}
                    className="savanna-z9-corridor-wash"
                  />
                  {zone9UnderlayPockets
                    .filter((p) => isYMounted(p.y))
                    .map((p, idx) => {
                    const isCairn = p.kind === 'sandStone';
                    const isTree = p.kind === 'acacia';
                    const ax = p.x + (isTree ? (p.flip ? -4 : 4) : 0);
                    const ay = p.y + (isTree ? 21 : isCairn ? 7 : 2);
                    return (
                      <ellipse
                        key={`z9u-${idx}`}
                        cx={ax}
                        cy={ay}
                        rx={(isTree ? 52 : isCairn ? 30 : 42) * p.scale}
                        ry={(isTree ? 20 : isCairn ? 13 : 16) * p.scale}
                        fill={`url(#${uid}-z9-${isCairn ? 'cairn' : 'glade'})`}
                        opacity={p.opacity ?? 1}
                      />
                    );
                  })}
                </g>
              )}
              {/* Gentle upper-left directional golden-hour sunwash across the rolling plains */}
              {isBandMounted(0, 720) && (
                <rect x="0" y="0" width={width} height={Math.min(height, 680)} fill={`url(#${uid}-sv-sun-left)`} />
              )}
            </g>
            {/* Panoramic East African horizon vista at top fading smoothly into the sandy plains */}
            {!topFade && isBandMounted(0, 360) && (
              <g mask={`url(#${uid}-sv-horizon-mask)`} className="savanna-horizon-group">
                <image
                  href={savannaHorizonDay}
                  x={compact ? -Math.round(width * 0.14) : 0}
                  y="0"
                  width={compact ? Math.round(width * 1.28) : width}
                  height={compact ? 275 : 310}
                  preserveAspectRatio="xMidYMid slice"
                  className="savanna-horizon-img is-day"
                />
                <image
                  href={savannaHorizonDusk}
                  x={compact ? -Math.round(width * 0.14) : 0}
                  y="0"
                  width={compact ? Math.round(width * 1.28) : width}
                  height={compact ? 275 : 310}
                  preserveAspectRatio="xMidYMid slice"
                  className="savanna-horizon-img is-dusk"
                />
              </g>
            )}
            {/* Organic reed-fringed savanna watering holes (kept as opacity:0 container on painted savanna to avoid hidden SVG overhead) */}
            <g className="savanna-svg-pools" />
          </g>
        )}

        {/* 3-layer forest depth silhouettes flanking the jungle clearing (fade cleanly on biome boundaries) */}
        {!isSavanna && (
          hasTransition ? (
            <>
              <g clipPath={`url(#${uid}-canopy-top-clip)`}>
                <path d={scene.canopyFarL} fill="var(--jf-canopy-sil)" opacity="0.24" />
                <path d={scene.canopyFarR} fill="var(--jf-canopy-sil)" opacity="0.24" />
                <path d={scene.canopyMidL} fill="var(--jf-canopy-sil)" opacity="0.44" />
                <path d={scene.canopyMidR} fill="var(--jf-canopy-sil)" opacity="0.44" />
                <path d={scene.canopyNearL} fill="var(--jf-canopy-sil)" opacity="0.7" />
                <path d={scene.canopyNearR} fill="var(--jf-canopy-sil)" opacity="0.7" />
              </g>
              <g mask={`url(#${uid}-canopy-mask)`}>
                <path d={scene.canopyFarL} fill="var(--jf-canopy-sil)" opacity="0.24" />
                <path d={scene.canopyFarR} fill="var(--jf-canopy-sil)" opacity="0.24" />
                <path d={scene.canopyMidL} fill="var(--jf-canopy-sil)" opacity="0.44" />
                <path d={scene.canopyMidR} fill="var(--jf-canopy-sil)" opacity="0.44" />
                <path d={scene.canopyNearL} fill="var(--jf-canopy-sil)" opacity="0.7" />
                <path d={scene.canopyNearR} fill="var(--jf-canopy-sil)" opacity="0.7" />
              </g>
            </>
          ) : topFade ? (
            <>
              <g mask={`url(#${uid}-top-canopy-mask)`}>
                <path d={scene.canopyFarL} fill="var(--jf-canopy-sil)" opacity="0.24" />
                <path d={scene.canopyFarR} fill="var(--jf-canopy-sil)" opacity="0.24" />
                <path d={scene.canopyMidL} fill="var(--jf-canopy-sil)" opacity="0.44" />
                <path d={scene.canopyMidR} fill="var(--jf-canopy-sil)" opacity="0.44" />
                <path d={scene.canopyNearL} fill="var(--jf-canopy-sil)" opacity="0.7" />
                <path d={scene.canopyNearR} fill="var(--jf-canopy-sil)" opacity="0.7" />
              </g>
              <g clipPath={`url(#${uid}-top-canopy-rest)`}>
                <path d={scene.canopyFarL} fill="var(--jf-canopy-sil)" opacity="0.24" />
                <path d={scene.canopyFarR} fill="var(--jf-canopy-sil)" opacity="0.24" />
                <path d={scene.canopyMidL} fill="var(--jf-canopy-sil)" opacity="0.44" />
                <path d={scene.canopyMidR} fill="var(--jf-canopy-sil)" opacity="0.44" />
                <path d={scene.canopyNearL} fill="var(--jf-canopy-sil)" opacity="0.7" />
                <path d={scene.canopyNearR} fill="var(--jf-canopy-sil)" opacity="0.7" />
              </g>
            </>
          ) : (
            <g>
              <path d={scene.canopyFarL} fill="var(--jf-canopy-sil)" opacity="0.24" />
              <path d={scene.canopyFarR} fill="var(--jf-canopy-sil)" opacity="0.24" />
              <path d={scene.canopyMidL} fill="var(--jf-canopy-sil)" opacity="0.44" />
              <path d={scene.canopyMidR} fill="var(--jf-canopy-sil)" opacity="0.44" />
              <path d={scene.canopyNearL} fill="var(--jf-canopy-sil)" opacity="0.7" />
              <path d={scene.canopyNearR} fill="var(--jf-canopy-sil)" opacity="0.7" />
            </g>
          )
        )}

        {/* Ambient biome lighting (under foreground flora so colors stay rich and never wash out) */}
        {isBandMounted(0, 900) && (
          <>
            <rect
              className="jf-sky-open"
              x="0"
              y="0"
              width={width}
              height={Math.min(isSavanna ? 420 : 300, Math.round(height * (isSavanna ? 0.36 : 0.24)))}
              fill={`url(#${uid}-sky-open)`}
            />
            <ellipse
              className="jf-sky-glow"
              cx={Math.round(width * 0.5)}
              cy={Math.min(200, Math.round(height * 0.14))}
              rx={Math.round(width * (isSavanna ? 0.64 : 0.58))}
              ry={isSavanna ? '280' : '250'}
              fill={`url(#${uid}-sky-glow)`}
            />
            <g className="jf-daylight" data-offscreen={isBandOffscreen(0, 860) ? '1' : undefined}>
              {isSavanna ? (
                <>
                  {/* Warm golden savanna sunlight radiating softly across the upper open plain */}
                  <ellipse
                    cx={Math.round(width * 0.26)}
                    cy={Math.min(180, Math.round(height * 0.12))}
                    rx={Math.round(width * 0.52)}
                    ry="280"
                    fill={`url(#${uid}-sun-wash)`}
                    className="jf-savanna-haze"
                  />
                  <ellipse
                    cx={Math.round(width * 0.72)}
                    cy={Math.min(540, Math.round(height * 0.34))}
                    rx={Math.round(width * 0.44)}
                    ry="290"
                    fill={`url(#${uid}-sun-wash)`}
                    className="jf-savanna-haze jf-savanna-haze-alt"
                  />
                </>
              ) : (
                <>
                  {/* Soft diffused canopy-filtered jungle light pools (no harsh white shafts) */}
                  <ellipse
                    cx={Math.round(width * 0.34)}
                    cy={Math.min(260, Math.round(height * 0.16))}
                    rx={Math.round(width * 0.46)}
                    ry="290"
                    fill={`url(#${uid}-sun-wash)`}
                  />
                  <ellipse
                    cx={Math.round(width * 0.66)}
                    cy={Math.min(560, Math.round(height * 0.36))}
                    rx={Math.round(width * 0.42)}
                    ry="300"
                    fill={`url(#${uid}-sun-wash)`}
                  />
                </>
              )}
            </g>
          </>
        )}
        {mountSeasonScope && seasonVisual && isBandMounted(0, 480) && (
          <g className="sf-season-air" mask={`url(#${uid}-s1-mask)`} pointerEvents="none">
            <rect
              x="0"
              y="0"
              width={width}
              height={Math.min(240, Math.max(150, section1EndY * 0.22))}
              fill={`url(#${uid}-s1-sky-open)`}
              opacity={Math.round(seasonVisual.warmHazeMultiplier * 55) / 100}
            />
            <ellipse
              cx={Math.round(width * 0.5)}
              cy={Math.min(160, Math.round(height * 0.1))}
              rx={Math.round(width * 0.56)}
              ry="190"
              fill={`url(#${uid}-s1-sky-glow)`}
              opacity={Math.round(seasonVisual.warmHazeMultiplier * 58) / 100}
            />
          </g>
        )}
        {showTransitionInWindow ? (
          <>
            <rect x="0" y={svgY0} width={width} height={Math.max(1, yGround0 + 1 - svgY0)} fill={`url(#${uid}-vignette)`} />
            <rect x="0" y={yGround0} width={width} height={Math.max(1, yGround1 - yGround0)} fill={`url(#${uid}-vignette)`} mask={`url(#${uid}-primary-mask)`} />
            <rect x="0" y={yGround0} width={width} height={Math.max(1, height - yGround0)} fill={`url(#${uid}-next-vignette)`} mask={`url(#${uid}-next-vig-mask)`} />
          </>
        ) : (
          <rect x="0" y={svgY0} width={width} height={svgSpan} fill={`url(#${uid}-vignette)`} />
        )}

        {/* Soft feathered vertical unit tint bands inside continuous module scene */}
        {units && units.length > 0 && (
          <g className="jf-unit-tints">
            {units.map((u, idx) =>
              virtualize && !isBandMounted(u.yStart, u.yEnd) ? null : (
                <rect
                  key={u.id}
                  x="0"
                  y={u.yStart}
                  width={width}
                  height={Math.max(0, u.yEnd - u.yStart)}
                  fill={`url(#${uid}-utint-${idx})`}
                  className="jf-unit-tint"
                />
              ),
            )}
          </g>
        )}

        {/* Ambient sky & air layer: parallax drifting clouds, translucent atmospheric haze veils & distant gliding birds */}
        <g className="jf-ambience" pointerEvents="none">
          {ambience.airVeils
            .filter((v) => !virtualize || isYMounted(v.y))
            .map((v, idx) => {
            const localF = isSavanna && savannaLife ? savannaLife.forestAtY(v.y) : isSavanna ? 0 : 1;
            const veilFill = isSavanna && localF < 0.55 ? `url(#${uid}-solar-haze)` : `url(#${uid}-mist-puff)`;
            const veilOp = isSavanna ? (localF < 0.55 ? 0.16 : 0.14) : 0.34;
            return (
              <ellipse
                key={`av-${idx}`}
                cx={v.x}
                cy={v.y}
                rx={v.rx}
                ry={v.ry}
                fill={veilFill}
                className={`jf-air-veil${v.alt ? ' jf-air-veil-alt' : ''}`}
                data-offscreen={isBandOffscreen(v.y - v.ry, v.y + v.ry) ? '1' : undefined}
                style={
                  {
                    animationDuration: `${v.dur}s`,
                    animationDelay: `-${v.delay}s`,
                    '--veil-drift': `${v.drift}px`,
                    '--veil-op': veilOp,
                  } as CSSProperties
                }
              />
            );
          })}
          {ambience.clouds
            .filter((c) => !virtualize || isYMounted(c.y))
            .map((c, idx) => {
            const localF = isSavanna && savannaLife ? savannaLife.forestAtY(c.y) : isSavanna ? 0 : 1;
            const cloudOp = isSavanna ? clamp01(0.24 - localF * 0.1) : 0.72;
            return <AmbienceCloud key={`cl-${idx}`} c={c} opacity={cloudOp < 0.99 ? Math.round(cloudOp * 100) / 100 : undefined} offscreen={isOffscreen(c.y)} />;
          })}
          {ambience.birds
            .filter((b) => !virtualize || isYMounted(b.y))
            .map((b, idx) => {
            const localF = isSavanna && savannaLife ? savannaLife.forestAtY(b.y) : isSavanna ? 0 : 1;
            const birdOp = isSavanna ? clamp01(1 - localF * 0.35) : 0.68;
            return <AmbienceBirds key={`bd-${idx}`} b={b} opacity={birdOp < 0.99 ? Math.round(birdOp * 100) / 100 : undefined} offscreen={isOffscreen(b.y)} />;
          })}
        </g>

        {/* Soft atmospheric mist along forest transitions & succession seams (gradient-only for smooth mobile perf) */}
        <g className="jf-mist" pointerEvents="none">
          {hasTransition && (() => {
            const bandH = Math.max(130, Math.round(transitionHeight * 0.56));
            const bandY = Math.max(0, tStart - 22);
            return (
              <>
                <rect
                  x="-16"
                  y={bandY}
                  width={width + 32}
                  height={Math.min(bandH, height - bandY)}
                  fill={`url(#${uid}-mist-band)`}
                  className="jf-mist-band"
                />
                <ellipse
                  cx={Math.round(width * 0.24)}
                  cy={bandY + Math.round(bandH * 0.46)}
                  rx={Math.round(width * 0.44)}
                  ry="44"
                  fill={`url(#${uid}-mist-puff)`}
                  className="jf-mist-wisp"
                />
                <ellipse
                  cx={Math.round(width * 0.78)}
                  cy={bandY + Math.round(bandH * 0.62)}
                  rx={Math.round(width * 0.42)}
                  ry="40"
                  fill={`url(#${uid}-mist-puff)`}
                  className="jf-mist-wisp jf-mist-wisp-alt"
                />
              </>
            );
          })()}
          {isSavanna && savannaLife && savannaLife.unitStates.map((u, idx) => {
            if (hasSeasonScope && idx === 0) return null;
            const next = idx < savannaLife.unitStates.length - 1 ? savannaLife.unitStates[idx + 1]! : null;
            if (!next || Math.abs(u.forestMaturity - next.forestMaturity) < 0.25) return null;
            const by = Math.round(u.yEnd + 32);
            const strength = Math.max(u.forestMaturity, next.forestMaturity);
            return (
              <g key={`mist-u-${u.id}`} opacity={Math.round(strength * 85) / 100}>
                <ellipse
                  cx={Math.round(width * 0.3)}
                  cy={by - 6}
                  rx={Math.round(width * 0.46)}
                  ry="42"
                  fill={`url(#${uid}-mist-puff)`}
                  className="jf-mist-wisp"
                />
                <ellipse
                  cx={Math.round(width * 0.72)}
                  cy={by + 10}
                  rx={Math.round(width * 0.44)}
                  ry="38"
                  fill={`url(#${uid}-mist-puff)`}
                  className="jf-mist-wisp jf-mist-wisp-alt"
                />
              </g>
            );
          })}
          {!isSavanna && topFade && (
            <rect
              x="-16"
              y="0"
              width={width + 32}
              height={Math.min(148, height)}
              fill={`url(#${uid}-mist-band)`}
              className="jf-mist-band"
              opacity="0.72"
            />
          )}
        </g>

        {/* Watershed springhead source: soft misty spring on savanna, boulders on jungle */}
        {scene.headwater && (() => {
          const hw = scene.headwater;
          if (isSavanna) {
            return (
              <g className="jf-watershed-head is-savanna-spring" transform={`translate(${hw.x}, ${hw.y})`}>
                <ellipse cx="0" cy="-6" rx={hw.rx * 1.65} ry={hw.ry * 1.1} fill={`url(#${uid}-sv-ct-hi)`} opacity="0.34" />
                <ellipse cx="0" cy="4" rx={hw.rx * 0.75} ry={hw.ry * 0.48} fill="none" stroke="var(--jf-water-foam)" strokeWidth="1" opacity="0.36" />
              </g>
            );
          }
          const stoneClass = 'jf-stone';
          const altStoneClass = 'jf-stone';
          return (
            <g className="jf-watershed-head" transform={`translate(${hw.x}, ${hw.y})`}>
              <ellipse cx="0" cy="-2" rx={hw.rx * 0.9} ry={hw.ry * 0.65} fill="none" stroke="var(--jf-water-foam)" strokeWidth="1.4" opacity="0.62" />
              <ellipse cx="0" cy="2" rx={hw.rx * 0.45} ry={hw.ry * 0.32} fill="none" stroke="var(--jf-water-foam)" strokeWidth="1.1" opacity="0.72" />
              <path d={`M ${-hw.rx - 5} ${-hw.ry * 0.35} C ${-hw.rx - 6} ${-hw.ry - 6}, ${-hw.rx * 0.25} ${-hw.ry - 9}, ${hw.rx * 0.1} ${-hw.ry - 3} C ${hw.rx * 0.35} ${-hw.ry + 1}, ${-hw.rx * 0.15} ${-hw.ry * 0.2}, ${-hw.rx - 5} ${-hw.ry * 0.35} Z`} className={stoneClass} />
              <path d={`M ${hw.rx + 4} ${-hw.ry * 0.25} C ${hw.rx + 6} ${-hw.ry - 5}, ${hw.rx * 0.25} ${-hw.ry - 8}, ${-hw.rx * 0.05} ${-hw.ry - 3} C ${-hw.rx * 0.2} ${-hw.ry}, ${hw.rx * 0.2} ${-hw.ry * 0.15}, ${hw.rx + 4} ${-hw.ry * 0.25} Z`} className={altStoneClass} />
              <ellipse cx={-hw.rx - 3} cy={hw.ry * 0.2} rx="4.5" ry="3" className={altStoneClass} />
              <ellipse cx={hw.rx + 3} cy={hw.ry * 0.25} rx="4" ry="2.8" className={stoneClass} />
            </g>
          );
        })()}

        {/* Watershed terminal oasis lagoon basin cleanly above .path-end */}
        {scene.terminus && (() => {
          const tm = scene.terminus;
          const localF = isSavanna && savannaLife ? savannaLife.forestAtY(tm.y) : isSavanna ? 0 : 1;
          const stoneClass = localF >= 0.55 ? 'jf-stone' : 'sf-ford-stone';
          const altStoneClass = localF >= 0.55 ? 'jf-stone' : 'sf-ford-stone-alt';
          return (
            <g className="jf-watershed-terminus" transform={`translate(${tm.x}, ${tm.y})`}>
              <ellipse cx="0" cy="0" rx={tm.rx * 0.72} ry={tm.ry * 0.62} fill={localF >= 0.55 ? 'var(--jf-forest-river-stream)' : 'var(--jf-river-stream)'} opacity="0.26" />
              <ellipse cx="0" cy="1" rx={tm.rx * 0.48} ry={tm.ry * 0.42} fill="none" stroke="var(--jf-water-foam)" strokeWidth="1.4" opacity="0.58" />
              <ellipse cx={-tm.rx * 0.86} cy={tm.ry * 0.36} rx="6.5" ry="4" className={stoneClass} />
              <ellipse cx={-tm.rx * 0.58} cy={tm.ry * 0.72} rx="5" ry="3.2" className={altStoneClass} />
              <ellipse cx={tm.rx * 0.82} cy={tm.ry * 0.4} rx="7" ry="4.2" className={altStoneClass} />
              <ellipse cx={tm.rx * 0.52} cy={tm.ry * 0.76} rx="4.5" ry="2.9" className={stoneClass} />
              {localF >= 0.48 && (
                <g opacity={clamp01((localF - 0.48) / 0.35)}>
                  <RiverFeatureArt feature={{ kind: 'lilypad', x: 10, y: 2, scale: 0.92, rotation: -18, hasFlower: true, paired: false }} />
                </g>
              )}
            </g>
          );
        })()}

        {/* Ground texture patches (kept in DOM; softly blended behind painted savanna artwork) */}
        <g className="savanna-svg-ground-props">
          {savannaGroundProps
            .filter((p) => isYMounted(p.y))
            .map((prop, idx) => {
            const localF = isSavanna && savannaLife ? effForestAtY(prop.y) : 0;
            const fade = clamp01(1 - localF * 1.25);
            if (fade < 0.04) return null;
            const s1F = s1BlendAtY(prop.y);
            const sv = s1F > 0.05 ? seasonVisualAtY(prop.y) : null;
            const baseLife = isSavanna && savannaLife ? savannaLife.propLifeAt(prop.x, prop.y) : undefined;
            const effLife = baseLife !== undefined && sv ? baseLife * (1 + (sv.restorationReveal - 1) * s1F) : baseLife;
            const propNode = (
              <SavannaPropArt
                key={`sground-${idx}`}
                prop={fade < 0.99 ? { ...prop, opacity: (prop.opacity ?? 1) * fade } : prop}
                life={effLife}
                offscreen={isOffscreen(prop.y)}
                season={
                  s1F > 0.05 && sv
                    ? {
                        canopyFullness: 1 + (sv.canopyFullness - 1) * s1F,
                        canopyScale: 1 + (sv.canopyScale - 1) * s1F,
                        bloomStrength: sv.bloomStrength * s1F,
                        dryBranchOpacity: 1 + (sv.dryBranchOpacity - 1) * s1F,
                      }
                    : undefined
                }
              />
            );
            return s1F > 0.05 ? (
              <g key={`sground-w-${idx}`} className="sf-season-prop">
                {propNode}
              </g>
            ) : (
              propNode
            );
          })}
        </g>

        {/* Zone 2 («Тело и чувства») sun-baked cracked earth & shallow mineral hollows */}
        {zone2Mounted && zone2GroundProps.length > 0 && (
          <g className="savanna-zone2-ground" data-zone="unit:slon-2" pointerEvents="none">
            {zone2GroundProps
              .filter((p) => isYMounted(p.y))
              .map((prop, idx) => (
              <SavannaPropArt key={`z2g-${idx}`} prop={prop} />
            ))}
          </g>
        )}

        {/* Zone 3 («Питание и работа организма») soft lowland earth patches & riverside mineral salt lick */}
        {zone3Mounted && zone3GroundProps.length > 0 && (
          <g className="savanna-zone3-ground" data-zone="unit:slon-3" pointerEvents="none">
            {zone3GroundProps
              .filter((p) => isYMounted(p.y))
              .map((prop, idx) => (
              <SavannaPropArt key={`z3g-${idx}`} prop={prop} />
            ))}
          </g>
        )}

        {/* Zone 4 («Семья, общество, общение») worn riverbank herd trail traces & soft gathering ground */}
        {zone4Mounted && zone4GroundProps.length > 0 && (
          <g className="savanna-zone4-ground" data-zone="unit:slon-4" pointerEvents="none">
            {zone4GroundProps
              .filter((p) => isYMounted(p.y))
              .map((prop, idx) => (
              <SavannaPropArt key={`z4g-${idx}`} prop={prop} />
            ))}
          </g>
        )}

        {/* Zone 5 («Размножение, муст и взросление») soft sheltered earth under fever-tree canopies & riverbanks */}
        {zone5Mounted && zone5GroundProps.length > 0 && (
          <g className="savanna-zone5-ground" data-zone="unit:slon-5" pointerEvents="none">
            {zone5GroundProps
              .filter((p) => isYMounted(p.y))
              .map((prop, idx) => (
              <SavannaPropArt key={`z5g-${idx}`} prop={prop} />
            ))}
          </g>
        )}

        {/* Zone 6 («Разум, память и социальное познание») dry fallen branches, leaf litter & soft clearing earth */}
        {zone6Mounted && zone6GroundProps.length > 0 && (
          <g className="savanna-zone6-ground" data-zone="unit:slon-6" pointerEvents="none">
            {zone6GroundProps
              .filter((p) => isYMounted(p.y))
              .map((prop, idx) => (
              <SavannaPropArt key={`z6g-${idx}`} prop={prop} />
            ))}
          </g>
        )}

        {/* Zone 7 («Эволюция, палеонтология и геномика») dry erosion gullies, stony washes & cracked earth */}
        {zone7Mounted && zone7GroundProps.length > 0 && (
          <g className="savanna-zone7-ground" data-zone="unit:slon-7" pointerEvents="none">
            {zone7GroundProps
              .filter((p) => isYMounted(p.y))
              .map((prop, idx) => (
              <SavannaPropArt key={`z7g-${idx}`} prop={prop} />
            ))}
          </g>
        )}

        {/* Zone 8 («Слоны и природа») grassy plain mosaic patches & mixed olive/gold savanna tufts */}
        {zone8Mounted && zone8GroundProps.length > 0 && (
          <g className="savanna-zone8-ground" data-zone="unit:slon-8" pointerEvents="none">
            {zone8GroundProps
              .filter((p) => isYMounted(p.y))
              .map((prop, idx) => (
              <SavannaPropArt key={`z8g-${idx}`} prop={prop} />
            ))}
          </g>
        )}

        {/* Zone 9 («Слоны и человек») sunlit clearing loam patches & sparse airy corridor grasses */}
        {zone9Mounted && zone9GroundProps.length > 0 && (
          <g className="savanna-zone9-ground" data-zone="unit:slon-9" pointerEvents="none">
            {zone9GroundProps
              .filter((p) => isYMounted(p.y))
              .map((prop, idx) => (
              <SavannaPropArt key={`z9g-${idx}`} prop={prop} />
            ))}
          </g>
        )}

        {/* Terraced terracotta canyon bluffs (globally hidden at opacity:0 on savanna; keep container in DOM without 2k invisible nodes) */}
        <g className="savanna-svg-side-cliffs">
          {!isSavanna &&
            savannaCliffProps.map((prop, idx) => (
              <SavannaPropArt key={`scliff-${idx}`} prop={prop} />
            ))}
        </g>

        {/* Water features (desert pebbles & glints fade smoothly as forest lotus lily pads take over) */}
        {scene.riverFeatures
          .filter((rf) => !isSavanna || isYMounted(rf.y))
          .map((rf, idx) => {
          if ((rf.biome ?? biome) === 'savanna') {
            const localF = isSavanna && savannaLife ? effForestAtY(rf.y) : 0;
            const op = clamp01(1 - (localF - 0.45) / 0.5);
            if (op < 0.04) return null;
            return (
              <g key={`rf-${idx}`} opacity={op < 0.99 ? op : undefined}>
                <SavannaRiverFeatureArt
                  feature={rf}
                  life={isSavanna && savannaLife ? savannaLife.riverLife.vitality : undefined}
                  offscreen={isOffscreen(rf.y)}
                />
              </g>
            );
          }
          return <RiverFeatureArt key={`rf-${idx}`} feature={rf} />;
        })}

        {/* Forest-stage floating lotus lilypads & mossy pebbles (globally hidden at opacity:0 on savanna) */}
        {isSavanna && <g className="sf-forest-river-layer" />}

        {/* Soft sunlit clearings under nodes and companion elephants, harmonized with savanna --sn-* palette */}
        {nodes
          .filter((n) => !isSavanna || isYMounted(n.y))
          .map((n) => {
          const padRx = compact ? 52 : 58;
          const padRy = compact ? 27 : 30;
          const castOffset = n.castSide === 'left' ? (compact ? -124 : -144) : (compact ? 124 : 144);
          return (
            <g key={`clr-${n.id}`}>
              <g opacity={isSavanna ? 0.2 : undefined}>
                <ellipse cx={n.x} cy={n.y + 10} rx={padRx} ry={padRy} fill={`url(#${uid}-clearing)`} />
                {n.hasCast && n.castSide && (
                  <ellipse
                    cx={n.x + castOffset}
                    cy={n.y + 20}
                    rx={compact ? 48 : 56}
                    ry={compact ? 18 : 21}
                    fill={`url(#${uid}-clearing)`}
                  />
                )}
              </g>
            </g>
          );
        })}

        {/* Savanna-only sprouting grass tufts & wildflowers around completed nodes and trails */}
        {isSavanna && savannaLife && savannaLife.doneCount > 0 && (
          <g className="sf-life-flora-layer">
            {savannaLife.trailPatches
              .filter((tp) => isYMounted(tp.y))
              .flatMap((tp) => {
              const s1F = s1BlendAtY(tp.y);
              const sv = s1F > 0.02 ? seasonVisualAtY(tp.y) : null;
              const seasonMul = sv ? 1 + (sv.restorationReveal - 1) * s1F : 1;
              const op = clamp01(1 - (effForestAtY(tp.y) - 0.55) / 0.45) * seasonMul;
              if (op < 0.06) return [];
              return tp.tufts.map((tuft, idx) => (
                <g
                  key={`sft-${tp.key}-${idx}`}
                  className={s1F > 0.4 ? 'sf-season-flora-item' : undefined}
                  opacity={op < 0.99 ? Math.round(op * 100) / 100 : undefined}
                >
                  <SavannaLifeTuft tuft={tuft} />
                </g>
              ));
            })}
            {savannaLife.nodeOases
              .filter((o) => isYMounted(o.y))
              .map((o) => {
              const s1F = s1BlendAtY(o.y);
              const sv = s1F > 0.02 ? seasonVisualAtY(o.y) : null;
              const seasonMul = sv ? 1 + (sv.restorationReveal - 1) * s1F : 1;
              const op = clamp01(1 - (effForestAtY(o.y) - 0.62) / 0.38) * seasonMul;
              if (op < 0.06) return null;
              return (
                <g
                  key={`sfo-${o.id}`}
                  className={`sf-life-oasis${s1F > 0.4 ? ' sf-season-flora-item' : ''}`}
                  opacity={op < 0.99 ? Math.round(op * 100) / 100 : undefined}
                >
                  {o.tufts.map((tuft, idx) => (
                    <SavannaLifeTuft key={`sfot-${o.id}-${idx}`} tuft={tuft} />
                  ))}
                  {o.sprouts.map((sp, idx) => (
                    <SavannaLifeSprout key={`sfos-${o.id}-${idx}`} sprout={sp} />
                  ))}
                </g>
              );
            })}
          </g>
        )}

        {/* Section-1 progressive restoration flora: early sprouts (25%) -> green riverbanks -> shrubs (50%) -> wildflowers */}
        {hasSeasonScope && seasonVisual && isBandMounted(0, s1MaskHeight) && (
          <g className="sf-season-flora-layer sf-season-flora-item" mask={`url(#${uid}-s1-mask)`} pointerEvents="none">
            {seasonVisual.sproutStrength > 0.04 && (
              <g opacity={seasonVisual.sproutStrength}>
                {seasonFlora.tufts
                  .filter((tuft) => isYMounted(tuft.y))
                  .map((tuft, idx) => (
                  <SavannaLifeTuft key={`sft-s1-${idx}`} tuft={tuft} />
                ))}
              </g>
            )}
            {seasonVisual.sproutStrength > 0.08 && (
              <g opacity={Math.round(smoothstep01((seasonVisual.season - 0.12) / 0.55) * 1000) / 1000}>
                {seasonFlora.bankTufts
                  .filter((tuft) => isYMounted(tuft.y))
                  .map((tuft, idx) => (
                  <SavannaLifeTuft key={`sfbt-s1-${idx}`} tuft={tuft} />
                ))}
              </g>
            )}
            {seasonVisual.shrubStrength > 0.04 && (
              <g opacity={seasonVisual.shrubStrength}>
                {seasonFlora.sprouts
                  .filter((sp) => isYMounted(sp.y))
                  .map((sp, idx) => (
                  <SavannaLifeSprout key={`sfsp-s1-${idx}`} sprout={sp} />
                ))}
              </g>
            )}
            {seasonVisual.bloomStrength > 0.04 && (
              <g opacity={seasonVisual.bloomStrength}>
                {seasonFlora.wildflowers
                  .filter((wf) => isYMounted(wf.y))
                  .map((wf, idx) => (
                  <FloraProp key={`sfwf-s1-${idx}`} prop={wf} />
                ))}
              </g>
            )}
          </g>
        )}

        {/* Bolus starting rock outcrop */}
        <g className="sf-bolus-rock" transform={`translate(${bolusRockX}, ${bolusRockY})`}>
          {(() => {
            const useForestRock = !isSavanna;
            return (
              <>
                <ellipse cx="0" cy="4.5" rx="22" ry="7.5" className={useForestRock ? 'jf-cast-shadow' : 'sf-cast-shadow'} />
                <path d="M-19 2 C-18 -8, -8 -12, 2 -11 C13 -10, 20 -3, 18 3 Z" className={useForestRock ? 'jf-stone' : 'sf-ford-stone'} />
                {useForestRock && <path d="M-11 -7 C-4 -9, 6 -8, 12 -4" className="jf-stone-moss" />}
                {!useForestRock && <path d="M-10 -6.5 C-3 -8.5, 6 -7.5, 11 -3.5" className="sf-stone-hi" />}
              </>
            );
          })()}
        </g>

        {/* Jungle meadow grass patches */}
        {jungleGrassProps.map((prop, idx) => (
          <FloraProp key={`grass-${idx}`} prop={prop} />
        ))}

        {/* Jungle-only progression restoration layer reusing existing FloraProp assets */}
        {!isSavanna && jungleLife && jungleLife.doneCount > 0 && (
          <g className="jf-life-flora-layer" pointerEvents="none">
            {jungleLife.groundPatches.map((prop, idx) => (
              <FloraProp key={`jlg-${idx}`} prop={prop} />
            ))}
            {jungleLife.flora.map((prop, idx) => (
              <FloraProp key={`jlf-${idx}`} prop={prop} />
            ))}
          </g>
        )}

        {/* Stream crossings: Stone Ford crossfades smoothly into Arched Timber Footbridge as section matures into forest */}
        {scene.crossings
          .filter((c) => !isSavanna || isYMounted(c.y))
          .map((c) => {
          const crossKey = `cross-${Math.round(c.x)}-${Math.round(c.y)}`;
          if (!isSavanna) {
            return <CrossingBridge key={crossKey} crossing={c} compact={compact} />;
          }
          const localF = savannaLife ? effForestAtY(c.y) : 0;
          const bridgeOp = clamp01((localF - 0.35) / 0.38);
          const fordOp = clamp01(1 - bridgeOp);
          return (
            <g key={crossKey} className="sf-crossing-blend">
              {fordOp > 0.03 && (
                <g opacity={fordOp < 0.99 ? fordOp : undefined}>
                  <StoneFordCrossing
                    crossing={c}
                    compact={compact}
                    life={savannaLife?.riverLife.vitality}
                  />
                </g>
              )}
              {bridgeOp > 0.03 && (
                <g opacity={bridgeOp < 0.99 ? bridgeOp : undefined}>
                  <CrossingBridge crossing={c} compact={compact} />
                </g>
              )}
            </g>
          );
        })}

        {/* Foreground biome flora & wildlife (on savanna, legacy side flora is globally hidden at opacity:0; keep container in DOM without ~9k hidden nodes) */}
        {isSavanna && <g className="savanna-svg-side-flora" />}
        {floraProps.map((prop, idx) => {
          if ((prop.biome ?? biome) === 'savanna') {
            if (isSavanna) return null;
            return (
              <g key={`sprop-g-${idx}`} className="savanna-svg-side-flora">
                <SavannaPropArt prop={prop} />
              </g>
            );
          }
          return <FloraProp key={`prop-${idx}`} prop={prop} />;
        })}

        {/* Zone 2 («Тело и чувства») granite kopje landmarks, rock slabs, termite mounds & shady vegetation */}
        {zone2Mounted && zone2LandmarkProps.length > 0 && (
          <g className="savanna-zone2-landmarks" data-zone="unit:slon-2" pointerEvents="none">
            {zone2LandmarkProps
              .filter((p) => isYMounted(p.y))
              .map((prop, idx) => {
              const isFlora = prop.kind === 'scrubBush' || prop.kind === 'thornBush' || prop.kind === 'acacia' || prop.kind === 'dryGrass';
              const baseLife = isFlora && savannaLife ? savannaLife.propLifeAt(prop.x, prop.y) : undefined;
              const gentleLife = baseLife !== undefined ? baseLife * 0.52 : undefined;
              return (
                <SavannaPropArt
                  key={`z2l-${idx}`}
                  prop={prop}
                  life={gentleLife}
                  offscreen={isOffscreen(prop.y)}
                />
              );
            })}
          </g>
        )}

        {/* Zone 3 («Питание и работа организма») 1–2 small termite mounds, sedge clumps, moist grass & sparse riverside shrubs */}
        {zone3Mounted && zone3LandmarkProps.length > 0 && (
          <g className="savanna-zone3-landmarks" data-zone="unit:slon-3" pointerEvents="none">
            {zone3LandmarkProps
              .filter((p) => isYMounted(p.y))
              .map((prop, idx) => {
              const isFlora =
                prop.kind === 'sedgeClump' ||
                prop.kind === 'moistGrass' ||
                prop.kind === 'scrubBush' ||
                prop.kind === 'thornBush' ||
                prop.kind === 'dryGrass';
              const baseLife = isFlora && savannaLife ? savannaLife.propLifeAt(prop.x, prop.y) : undefined;
              const gentleLife = baseLife !== undefined ? baseLife * 0.52 : undefined;
              return (
                <SavannaPropArt
                  key={`z3l-${idx}`}
                  prop={prop}
                  life={gentleLife}
                  offscreen={isOffscreen(prop.y)}
                />
              );
            })}
          </g>
        )}

        {/* Zone 4 («Семья, общество, общение») soft tree+bush gathering clusters, shade accents & bank pebbles/tufts */}
        {zone4Mounted && zone4LandmarkProps.length > 0 && (
          <g className="savanna-zone4-landmarks" data-zone="unit:slon-4" pointerEvents="none">
            {zone4LandmarkProps
              .filter((p) => isYMounted(p.y))
              .map((prop, idx) => (
              <SavannaPropArt key={`z4l-${idx}`} prop={prop} offscreen={isOffscreen(prop.y)} />
            ))}
          </g>
        )}

        {/* Zone 5 («Размножение, муст и взросление») yellow-barked Acacia xanthophloea groves & under-canopy bush shelters */}
        {zone5Mounted && zone5LandmarkProps.length > 0 && (
          <g className="savanna-zone5-landmarks" data-zone="unit:slon-5" pointerEvents="none">
            {zone5LandmarkProps
              .filter((p) => isYMounted(p.y))
              .map((prop, idx) => (
              <SavannaPropArt key={`z5l-${idx}`} prop={prop} offscreen={isOffscreen(prop.y)} />
            ))}
          </g>
        )}

        {/* Zone 6 («Разум, память и социальное познание») aged spreading acacias, calm stone waymarkers & quiet clearing flora */}
        {zone6Mounted && zone6LandmarkProps.length > 0 && (
          <g className="savanna-zone6-landmarks" data-zone="unit:slon-6" pointerEvents="none">
            {zone6LandmarkProps
              .filter((p) => isYMounted(p.y))
              .map((prop, idx) => (
              <SavannaPropArt key={`z6l-${idx}`} prop={prop} offscreen={isOffscreen(prop.y)} />
            ))}
          </g>
        )}

        {/* Zone 7 («Эволюция, палеонтология и геномика») stratified ancient rock outcrops, layered sedimentary benches & hardy savanna flora */}
        {zone7Mounted && zone7LandmarkProps.length > 0 && (
          <g className="savanna-zone7-landmarks" data-zone="unit:slon-7" pointerEvents="none">
            {zone7LandmarkProps
              .filter((p) => isYMounted(p.y))
              .map((prop, idx) => (
              <SavannaPropArt key={`z7l-${idx}`} prop={prop} offscreen={isOffscreen(prop.y)} />
            ))}
          </g>
        )}

        {/* Zone 8 («Слоны и природа») charred trunks with fresh young regrowth, living acacias & denser shrub fringes */}
        {zone8Mounted && zone8LandmarkProps.length > 0 && (
          <g className="savanna-zone8-landmarks" data-zone="unit:slon-8" pointerEvents="none">
            {zone8LandmarkProps
              .filter((p) => isYMounted(p.y))
              .map((prop, idx) => (
              <SavannaPropArt key={`z8l-${idx}`} prop={prop} offscreen={isOffscreen(prop.y)} />
            ))}
          </g>
        )}

        {/* Zone 9 («Слоны и человек») calm natural boundary cairns, airy living acacias & sparse edge shrubs */}
        {zone9Mounted && zone9LandmarkProps.length > 0 && (
          <g className="savanna-zone9-landmarks" data-zone="unit:slon-9" pointerEvents="none">
            {zone9LandmarkProps
              .filter((p) => isYMounted(p.y))
              .map((prop, idx) => (
              <SavannaPropArt key={`z9l-${idx}`} prop={prop} offscreen={isOffscreen(prop.y)} />
            ))}
          </g>
        )}

        {/* Sparse ground-level savanna breeze gusts & drifting dust motes (strictly 8 total, translate3d + opacity only) */}
        {isSavanna && height > 600 && (
          <g className="savanna-breeze-layer" pointerEvents="none" aria-hidden="true">
            {Array.from({ length: 8 }, (_, idx) => {
              const frac = (idx + 0.52) / 8;
              const y = Math.round(height * frac * 0.88 + 260);
              if (!isYMounted(y)) return null;
              const onRight = idx % 2 === 0;
              const x = Math.round(onRight ? width * 0.72 + (ambRand(idx * 17 + 3) - 0.5) * 44 : width * 0.24 + (ambRand(idx * 19 + 7) - 0.5) * 44);
              const dur = Math.round((9.4 + ambRand(idx * 23 + 11) * 4.6) * 10) / 10;
              const delay = -Math.round(ambRand(idx * 31 + 5) * dur * 10) / 10;
              const scale = compact ? 0.88 : 1.08;
              return (
                <g key={`bz-${idx}`} transform={`translate(${x}, ${y}) scale(${scale})`} data-offscreen={isOffscreen(y) ? '1' : undefined}>
                  <g
                    className="sv-breeze-gust"
                    style={
                      {
                        '--sv-breeze-dur': `${dur}s`,
                        '--sv-breeze-delay': `${delay}s`,
                        '--sv-breeze-dx': `${onRight ? 28 : 34}px`,
                      } as CSSProperties
                    }
                  >
                    <path d="M-18 0 Q-4 -4 10 -1 Q18 1 24 -2" className="sv-breeze-wisp" />
                    <circle cx="-6" cy="5" r="1.4" className="sv-breeze-mote" />
                    <circle cx="14" cy="-5" r="1.05" className="sv-breeze-mote" />
                  </g>
                </g>
              );
            })}
          </g>
        )}

        {/* Ecological succession layer (globally hidden at opacity:0 on savanna; keep container in DOM without invisible nodes) */}
        {isSavanna && (
          <g className="sf-forest-flora-layer" data-sf-forest-count={savannaLife?.forestProps.length ?? 0} />
        )}

        {/* Daytime drifting sunlit motes */}
        <g className="jf-sunbeams">
          {scene.fireflies
            .filter((f, i) => i % 2 === 0 && (!isSavanna || isYMounted(f.y)))
            .map((f, idx) => {
            const s1F = s1BlendAtY(f.y);
            const warmOp = s1F > 0.02 && seasonVisual ? 1 + (seasonVisual.warmHazeMultiplier - 1) * s1F : 1;
            return (
              <circle
                key={`sm-${idx}`}
                cx={f.x}
                cy={f.y}
                r={f.r * 2.6}
                fill={`url(#${uid}-sunmote)`}
                className="jf-sunmote"
                data-offscreen={isOffscreen(f.y) ? '1' : undefined}
                opacity={warmOp < 0.99 ? Math.round(warmOp * 100) / 100 : undefined}
                style={{ animationDelay: `${f.delay}s`, animationDuration: `${f.duration + 1.4}s` }}
              />
            );
          })}
        </g>

        {/* Nighttime soft ambient moonlight pools & glowing fireflies */}
        <g className="jf-moonwash">
          <ellipse cx={Math.round(width * 0.5)} cy={Math.min(260, Math.round(height * 0.18))} rx={Math.round(width * 0.48)} ry="230" fill={`url(#${uid}-moon)`} />
          <ellipse cx={Math.round(width * 0.52)} cy={Math.round(height * 0.58)} rx={Math.round(width * 0.44)} ry="240" fill={`url(#${uid}-moon)`} />
        </g>
        <g className="jf-fireflies">
          {scene.fireflies
            .filter((f) => !isSavanna || isYMounted(f.y))
            .map((f, idx) => (
            <g
              key={`ff-${idx}`}
              className="jf-firefly"
              data-offscreen={isOffscreen(f.y) ? '1' : undefined}
              style={{
                animationDelay: `${f.delay}s`,
                animationDuration: `${f.duration}s`,
              }}
            >
              <circle cx={f.x} cy={f.y} r={isSavanna ? f.r * (f.warm ? 2.6 : 1.9) : f.warm ? f.r * 5.8 : f.r * 3.8} fill={`url(#${uid}-firefly)`} opacity={isSavanna ? 0.56 : undefined} />
              <circle cx={f.x} cy={f.y} r={isSavanna ? f.r * 0.62 : f.r * 0.9} fill={isSavanna ? '#ffedc2' : '#fefce8'} opacity={isSavanna ? 0.78 : undefined} />
            </g>
          ))}
        </g>
      </svg>
      </div>
    </>
  );
}
