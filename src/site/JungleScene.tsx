import { useId, useMemo, type CSSProperties } from 'react';
import {
  buildRiverScene,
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
function AmbienceCloud({ c, opacity }: { c: AmbienceCloud; opacity?: number }) {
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
function AmbienceBirds({ b, opacity }: { b: AmbienceBird; opacity?: number }) {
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
  const compact = width <= 520;
  const isSavanna = biome === 'savanna';
  const riverHalfWidth = isSavanna ? (compact ? 17 : 21) : compact ? 20 : 26;
  const slug = courseSlug ?? biome;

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

  const savannaGroundProps = scene.props.filter(
    (p) =>
      (p.biome ?? biome) === 'savanna' &&
      (p.kind === 'crackedEarth' || p.kind === 'sandHollow' || p.kind === 'sandStone'),
  );
  const savannaCliffProps = scene.props.filter(
    (p) => (p.biome ?? biome) === 'savanna' && p.kind === 'cliff',
  );
  const jungleGrassProps = scene.props.filter(
    (p) => (p.biome ?? biome) === 'jungle' && p.kind === 'grassPatch',
  );
  const floraProps = scene.props.filter((p) => {
    const b = p.biome ?? biome;
    if (b === 'savanna') {
      return (
        p.kind !== 'crackedEarth' &&
        p.kind !== 'sandHollow' &&
        p.kind !== 'sandStone' &&
        p.kind !== 'cliff'
      );
    }
    return p.kind !== 'grassPatch';
  });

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
            <path
              d={scene.riverPath}
              fill="none"
              stroke={`var(${pre}-shore)`}
              strokeWidth={riverHalfWidth * 2 + 12}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={scene.riverPath}
              fill="none"
              stroke={`var(${pre}-shore-earth)`}
              strokeWidth={riverHalfWidth * 2 - 4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={scene.riverPath}
              fill="none"
              stroke={`var(${pre}-water-foam)`}
              strokeWidth={riverHalfWidth * 2 - 9}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={scene.riverPath}
              fill="none"
              stroke={gradUrl}
              strokeWidth={riverHalfWidth * 2 - 14}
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

        {/* Calm outer-bend cove / backwater ripples tucked gently inside wide meanders */}
        {scene.backwaters && scene.backwaters.length > 0 && (
          <g className="jf-backwaters">
            {scene.backwaters.map((bw, idx) => (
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

        <path
          d={scene.riverPath}
          fill="none"
          stroke={`var(${pre}-river-stream)`}
          strokeWidth={savannaLayer ? (compact ? 9 : 12) : compact ? 14 : 19}
          strokeLinecap="round"
          className={savannaLayer && !isNext ? 'sf-river-stream' : undefined}
          opacity={savannaLayer && !isNext && savannaLife ? savannaLife.riverLife.streamOpacity : '0.72'}
        />
        <path
          d={scene.riverPath}
          fill="none"
          className={`jf-river-flow${savannaLayer && !isNext ? ' sf-river-flow' : ''}`}
          style={isNext ? { stroke: `var(${pre}-river-stream)` } : undefined}
          strokeWidth={riverHalfWidth * (savannaLayer ? 0.34 : 0.45)}
        />
        <path
          d={scene.riverPath}
          fill="none"
          stroke={`var(${pre}-river-glint)`}
          strokeWidth={savannaLayer ? 2.2 : 2.8}
          strokeLinecap="round"
          strokeDasharray="22 28"
          className={`jf-ripple${savannaLayer && !isNext ? ' sf-river-ripple' : ''}`}
        />
        <path
          d={scene.riverPath}
          fill="none"
          stroke={`var(${pre}-river-glint)`}
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeDasharray="11 36"
          className={`jf-ripple jf-ripple-slow${savannaLayer && !isNext ? ' sf-river-ripple-slow' : ''}`}
        />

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
      const pct = Math.max(0, Math.min(100, Math.round((y / height) * 1000) / 10));
      stops.push({ offset: pct, op: Math.round((1 - smoothstep01(t)) * 1000) / 1000 });
    }
    if (stops[stops.length - 1]!.offset < 100) {
      stops.push({ offset: 100, op: 0 });
    }
    return stops;
  })();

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
    <div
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
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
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
          {hasRecoveryLayer && savannaLife && (
            <>
              <linearGradient id={`${uid}-rec-bank`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={width} y2="0">
                <stop offset="0%" stopColor="var(--sf-rec-bank-deep)" />
                <stop offset="30%" stopColor="var(--sf-rec-bank)" />
                <stop offset="47%" stopColor="var(--sf-rec-bank-hi)" />
                <stop offset="53%" stopColor="var(--sf-rec-bank-hi)" />
                <stop offset="70%" stopColor="var(--sf-rec-bank)" />
                <stop offset="100%" stopColor="var(--sf-rec-bank-deep)" />
              </linearGradient>
              <linearGradient id={`${uid}-rec-grad`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={Math.max(1, height)}>
                {effRecStops.map((s, idx) => (
                  <stop key={`rs-${idx}`} offset={`${Math.round((s.y / Math.max(1, height)) * 1000) / 10}%`} stopColor="#ffffff" stopOpacity={s.v} />
                ))}
              </linearGradient>
              <radialGradient id={`${uid}-rec-oasis-alpha`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
                <stop offset="56%" stopColor="#ffffff" stopOpacity="0.62" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </radialGradient>
              <mask id={`${uid}-rec-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}>
                <rect x="0" y="0" width={width} height={height} fill={`url(#${uid}-rec-grad)`} />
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
            </>
          )}
          {hasForestLayer && savannaLife && (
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
              <linearGradient id={`${uid}-forest-grad`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={Math.max(1, height)}>
                {effForestStops.map((s, idx) => (
                  <stop key={`fs-${idx}`} offset={`${Math.round((s.y / Math.max(1, height)) * 1000) / 10}%`} stopColor="#ffffff" stopOpacity={s.v} />
                ))}
              </linearGradient>
              <mask id={`${uid}-forest-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}>
                <rect x="0" y="0" width={width} height={height} fill={`url(#${uid}-forest-grad)`} />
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
            </>
          )}
          {hasSeasonScope && (
            <>
              <linearGradient id={`${uid}-s1-feather-grad`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={Math.max(1, height)}>
                {s1MaskStops.map((st, idx) => (
                  <stop key={`s1f-${idx}`} offset={`${st.offset}%`} stopColor="#ffffff" stopOpacity={st.op} />
                ))}
              </linearGradient>
              <mask id={`${uid}-s1-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}>
                <rect x="0" y="0" width={width} height={height} fill={`url(#${uid}-s1-feather-grad)`} />
              </mask>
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
        </defs>

        {/* Base biome floor */}
        <rect
          x="0"
          y="0"
          width={width}
          height={height}
          fill={hasTransition ? `url(#${uid}-base-bg)` : 'var(--jf-canopy-bg)'}
          rx={0}
        />

        {/* Water channel drawn underneath scalloped banks */}
        {hasTransition ? (
          <>
            <g clipPath={`url(#${uid}-riv-top-clip)`}>{renderRiverLayer(biome, false)}</g>
            <g clipPath={`url(#${uid}-riv-bot-clip)`}>{renderRiverLayer(targetBiome, true)}</g>
            <g mask={`url(#${uid}-river-blend-mask)`}>{renderRiverLayer(biome, false)}</g>
          </>
        ) : (
          renderRiverLayer(biome, false)
        )}

        {/* Left & right terrain plains clipped cleanly along the creek/river rim */}
        {hasTransition ? (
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
        {hasTransition ? (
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
        {hasRecoveryLayer && (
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
            {shoreStrokePath ? (
              <path d={shoreStrokePath} fill="none" stroke="var(--sf-rec-shore)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" opacity="0.68" />
            ) : (
              <>
                <path d={scene.banks.leftShorePath} fill="none" stroke="var(--sf-rec-shore)" strokeWidth="2.8" strokeLinecap="round" opacity="0.68" />
                <path d={scene.banks.rightShorePath} fill="none" stroke="var(--sf-rec-shore)" strokeWidth="2.8" strokeLinecap="round" opacity="0.68" />
              </>
            )}
          </g>
        )}

        {/* Layer 3: Full mature forest ecosystem (deep forest river, emerald banks, shoreline foam & 3-layer canopy silhouettes) */}
        {hasForestLayer && (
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
        )}

        {/* Section-1-only seasonal ground & river palette (dry ochre savanna -> lush green oasis, zero grey fog) */}
        {hasSeasonScope && seasonVisual && (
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
        <g className="jf-daylight">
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
        {hasSeasonScope && seasonVisual && (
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
        {hasTransition ? (
          <>
            <rect x="0" y="0" width={width} height={yGround0 + 1} fill={`url(#${uid}-vignette)`} />
            <rect x="0" y={yGround0} width={width} height={Math.max(1, yGround1 - yGround0)} fill={`url(#${uid}-vignette)`} mask={`url(#${uid}-primary-mask)`} />
            <rect x="0" y={yGround0} width={width} height={Math.max(1, height - yGround0)} fill={`url(#${uid}-next-vignette)`} mask={`url(#${uid}-next-vig-mask)`} />
          </>
        ) : (
          <rect x="0" y="0" width={width} height={height} fill={`url(#${uid}-vignette)`} />
        )}

        {/* Soft feathered vertical unit tint bands inside continuous module scene */}
        {units && units.length > 0 && (
          <g className="jf-unit-tints">
            {units.map((u, idx) => (
              <rect
                key={u.id}
                x="0"
                y={u.yStart}
                width={width}
                height={Math.max(0, u.yEnd - u.yStart)}
                fill={`url(#${uid}-utint-${idx})`}
                className="jf-unit-tint"
              />
            ))}
          </g>
        )}

        {/* Ambient sky & air layer: parallax drifting clouds, translucent atmospheric haze veils & distant gliding birds */}
        <g className="jf-ambience" pointerEvents="none">
          {ambience.airVeils.map((v, idx) => {
            const localF = isSavanna && savannaLife ? savannaLife.forestAtY(v.y) : isSavanna ? 0 : 1;
            const veilFill = isSavanna && localF < 0.55 ? `url(#${uid}-solar-haze)` : `url(#${uid}-mist-puff)`;
            const veilOp = isSavanna ? (localF < 0.55 ? 0.58 : 0.42) : 0.34;
            return (
              <ellipse
                key={`av-${idx}`}
                cx={v.x}
                cy={v.y}
                rx={v.rx}
                ry={v.ry}
                fill={veilFill}
                className={`jf-air-veil${v.alt ? ' jf-air-veil-alt' : ''}`}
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
          {ambience.clouds.map((c, idx) => {
            const localF = isSavanna && savannaLife ? savannaLife.forestAtY(c.y) : isSavanna ? 0 : 1;
            const cloudOp = isSavanna ? clamp01(1 - localF * 0.4) : 0.72;
            return <AmbienceCloud key={`cl-${idx}`} c={c} opacity={cloudOp < 0.99 ? Math.round(cloudOp * 100) / 100 : undefined} />;
          })}
          {ambience.birds.map((b, idx) => {
            const localF = isSavanna && savannaLife ? savannaLife.forestAtY(b.y) : isSavanna ? 0 : 1;
            const birdOp = isSavanna ? clamp01(1 - localF * 0.35) : 0.68;
            return <AmbienceBirds key={`bd-${idx}`} b={b} opacity={birdOp < 0.99 ? Math.round(birdOp * 100) / 100 : undefined} />;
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

        {/* Watershed springhead source boulders, ripples & reeds below header banner */}
        {scene.headwater && (() => {
          const hw = scene.headwater;
          const localF = isSavanna && savannaLife ? effForestAtY(hw.y) : isSavanna ? 0 : 1;
          const stoneClass = localF >= 0.55 ? 'jf-stone' : 'sf-ford-stone';
          const altStoneClass = localF >= 0.55 ? 'jf-stone' : 'sf-ford-stone-alt';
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

        {/* Ground texture patches (dry cracks & sand hollows dissolve naturally as forest matures) */}
        {savannaGroundProps.map((prop, idx) => {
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

        {/* Terraced terracotta canyon bluffs fade softly away when forest canopy reclaims a section */}
        {savannaCliffProps.map((prop, idx) => {
          const localF = isSavanna && savannaLife ? effForestAtY(prop.y) : 0;
          const fade = clamp01(1 - (localF - 0.18) / 0.55);
          if (fade < 0.04) return null;
          const s1F = s1BlendAtY(prop.y);
          const propNode = (
            <SavannaPropArt
              key={`scliff-${idx}`}
              prop={fade < 0.99 ? { ...prop, opacity: (prop.opacity ?? 1) * fade } : prop}
            />
          );
          return s1F > 0.05 ? (
            <g key={`scliff-w-${idx}`} className="sf-season-prop">
              {propNode}
            </g>
          ) : (
            propNode
          );
        })}

        {/* Water features (desert pebbles & glints fade smoothly as forest lotus lily pads take over) */}
        {scene.riverFeatures.map((rf, idx) => {
          if ((rf.biome ?? biome) === 'savanna') {
            const localF = isSavanna && savannaLife ? effForestAtY(rf.y) : 0;
            const op = clamp01(1 - (localF - 0.45) / 0.5);
            if (op < 0.04) return null;
            return (
              <g key={`rf-${idx}`} opacity={op < 0.99 ? op : undefined}>
                <SavannaRiverFeatureArt
                  feature={rf}
                  life={isSavanna && savannaLife ? savannaLife.riverLife.vitality : undefined}
                />
              </g>
            );
          }
          return <RiverFeatureArt key={`rf-${idx}`} feature={rf} />;
        })}

        {/* Forest-stage floating lotus lilypads & mossy pebbles emerging inside mature reaches */}
        {isSavanna && savannaLife && savannaLife.forestRiverFeatures.map((rf, idx) => {
          const localF = effForestAtY(rf.feature.y);
          const op = Math.round(clamp01((localF - 0.42) / 0.46) * rf.opacity * 100) / 100;
          if (op < 0.05) return null;
          return (
            <g key={`frf-${idx}`} opacity={op}>
              <RiverFeatureArt feature={rf.feature} />
            </g>
          );
        })}

        {/* Soft sunlit clearings under nodes and companion elephants, blended across dry -> steppe -> forest */}
        {nodes.map((n) => {
          const padRx = compact ? 52 : 58;
          const padRy = compact ? 27 : 30;
          const castOffset = n.castSide === 'left' ? (compact ? -124 : -144) : (compact ? 124 : 144);
          const localRec = isSavanna && savannaLife ? effRecAtY(n.y) : 0;
          const localFor = isSavanna && savannaLife ? effForestAtY(n.y) : 0;
          const baseOp = isSavanna ? clamp01(1 - localFor * 0.85) : 1;
          const inSection1Season = hasSeasonScope && seasonVisual && n.unitIndex === 0;
          const sv = inSection1Season ? seasonVisualAtY(n.y) : null;
          return (
            <g key={`clr-${n.id}`}>
              {baseOp > 0.03 && (
                <g opacity={baseOp < 0.99 ? baseOp : undefined}>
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
              )}
              {isSavanna && localRec > 0.05 && localFor < 0.92 && (
                <g opacity={localRec * (1 - localFor * 0.7) * 0.65}>
                  <ellipse cx={n.x} cy={n.y + 10} rx={padRx * 1.08} ry={padRy * 1.08} fill="var(--sf-rec-clearing)" />
                </g>
              )}
              {isSavanna && localFor > 0.08 && (
                <g opacity={localFor * 0.76}>
                  <ellipse cx={n.x} cy={n.y + 10} rx={padRx * 1.06} ry={padRy * 1.06} fill="var(--jf-forest-clearing)" />
                  {n.hasCast && n.castSide && (
                    <ellipse
                      cx={n.x + castOffset}
                      cy={n.y + 20}
                      rx={compact ? 48 : 56}
                      ry={compact ? 18 : 21}
                      fill="var(--jf-forest-clearing)"
                    />
                  )}
                </g>
              )}
              {sv && (
                <g opacity={Math.round(Math.max(0.32, sv.bankTintOpacity) * 78) / 100}>
                  <ellipse cx={n.x} cy={n.y + 10} rx={padRx * 1.02} ry={padRy * 1.02} fill="var(--sf-s1-clearing)" />
                </g>
              )}
            </g>
          );
        })}

        {/* Savanna-only sprouting grass tufts & wildflowers around completed nodes and trails */}
        {isSavanna && savannaLife && savannaLife.doneCount > 0 && (
          <g className="sf-life-flora-layer">
            {savannaLife.trailPatches.flatMap((tp) => {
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
            {savannaLife.nodeOases.map((o) => {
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
        {hasSeasonScope && seasonVisual && (
          <g className="sf-season-flora-layer sf-season-flora-item" mask={`url(#${uid}-s1-mask)`} pointerEvents="none">
            {seasonVisual.sproutStrength > 0.04 && (
              <g opacity={seasonVisual.sproutStrength}>
                {seasonFlora.tufts.map((tuft, idx) => (
                  <SavannaLifeTuft key={`sft-s1-${idx}`} tuft={tuft} />
                ))}
              </g>
            )}
            {seasonVisual.sproutStrength > 0.08 && (
              <g opacity={Math.round(smoothstep01((seasonVisual.season - 0.12) / 0.55) * 1000) / 1000}>
                {seasonFlora.bankTufts.map((tuft, idx) => (
                  <SavannaLifeTuft key={`sfbt-s1-${idx}`} tuft={tuft} />
                ))}
              </g>
            )}
            {seasonVisual.shrubStrength > 0.04 && (
              <g opacity={seasonVisual.shrubStrength}>
                {seasonFlora.sprouts.map((sp, idx) => (
                  <SavannaLifeSprout key={`sfsp-s1-${idx}`} sprout={sp} />
                ))}
              </g>
            )}
            {seasonVisual.bloomStrength > 0.04 && (
              <g opacity={seasonVisual.bloomStrength}>
                {seasonFlora.wildflowers.map((wf, idx) => (
                  <FloraProp key={`sfwf-s1-${idx}`} prop={wf} />
                ))}
              </g>
            )}
          </g>
        )}

        {/* Bolus starting rock outcrop */}
        <g transform={`translate(${bolusRockX}, ${bolusRockY})`}>
          {(() => {
            const rockForest = isSavanna && savannaLife ? effForestAtY(bolusRockY) : isSavanna ? 0 : 1;
            const useForestRock = rockForest >= 0.55;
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
        {scene.crossings.map((c, idx) => {
          if (!isSavanna) {
            return <CrossingBridge key={`cross-${idx}`} crossing={c} compact={compact} />;
          }
          const localF = savannaLife ? effForestAtY(c.y) : 0;
          const bridgeOp = clamp01((localF - 0.35) / 0.38);
          const fordOp = clamp01(1 - bridgeOp);
          return (
            <g key={`cross-${idx}`} className="sf-crossing-blend">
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

        {/* Foreground biome flora & wildlife (desert species fade gracefully as forest succession claims each reach) */}
        {floraProps.map((prop, idx) => {
          if ((prop.biome ?? biome) === 'savanna') {
            const localF = isSavanna && savannaLife ? effForestAtY(prop.y) : 0;
            const isXeric = prop.kind === 'cactus' || prop.kind === 'termiteMound' || prop.kind === 'lizardRock';
            const fade = isXeric
              ? clamp01(1 - (localF - 0.25) / 0.52)
              : clamp01(1 - (localF - 0.38) / 0.56);
            if (fade < 0.04) return null;
            const s1F = s1BlendAtY(prop.y);
            const sv = s1F > 0.05 ? seasonVisualAtY(prop.y) : null;
            const baseLife = isSavanna && savannaLife ? savannaLife.propLifeAt(prop.x, prop.y) : undefined;
            const effLife = baseLife !== undefined && sv ? baseLife * (1 + (sv.restorationReveal - 1) * s1F) : baseLife;
            const propNode = (
              <SavannaPropArt
                key={`sprop-${idx}`}
                prop={fade < 0.99 ? { ...prop, opacity: (prop.opacity ?? 1) * fade } : prop}
                life={effLife}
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
              <g key={`sprop-w-${idx}`} className="sf-season-prop">
                {propNode}
              </g>
            ) : (
              propNode
            );
          }
          return <FloraProp key={`prop-${idx}`} prop={prop} />;
        })}

        {/* Ecological succession layer: existing forest trees, ferns, berry bushes & wildlife emerging in maturing/completed savanna units */}
        {isSavanna && savannaLife && savannaLife.forestProps.length > 0 && (
          <g className="sf-forest-flora-layer" data-sf-forest-count={savannaLife.forestProps.length}>
            {savannaLife.forestProps.map((fp, idx) => {
              const s1F = s1BlendAtY(fp.prop.y);
              const sv = s1F > 0.02 ? seasonVisualAtY(fp.prop.y) : null;
              const seasonMul = sv ? 1 + (sv.forestPresence - 1) * s1F : 1;
              const effOp = Math.round(fp.opacity * seasonMul * 100) / 100;
              if (effOp < 0.04) return null;
              return (
                <g
                  key={`sff-${fp.unitId}-${idx}`}
                  className={`sf-forest-accent${s1F > 0.4 ? ' sf-season-flora-item' : ''}`}
                  opacity={effOp}
                  data-forest-unit={fp.unitId}
                >
                  <FloraProp prop={fp.prop} />
                </g>
              );
            })}
          </g>
        )}

        {/* Daytime drifting sunlit motes */}
        <g className="jf-sunbeams">
          {scene.fireflies.filter((_, i) => i % 2 === 0).map((f, idx) => {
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
          {scene.fireflies.map((f, idx) => (
            <g
              key={`ff-${idx}`}
              className="jf-firefly"
              style={{
                animationDelay: `${f.delay}s`,
                animationDuration: `${f.duration}s`,
              }}
            >
              <circle cx={f.x} cy={f.y} r={f.warm ? f.r * 5.8 : f.r * 3.8} fill={`url(#${uid}-firefly)`} />
              <circle cx={f.x} cy={f.y} r={f.r * 0.9} fill="#fefce8" />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
