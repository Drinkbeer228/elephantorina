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
import { computeSavannaLife } from './savannaLife';

export interface JungleSceneProps {
  courseSlug?: string;
  biome?: PathBiome;
  nextBiome?: PathBiome | null;
  transitionHeight?: number;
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
        <g className="jf-sway" style={{ transformOrigin: '0px -14px' }}>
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
    return (
      <g transform={tf} opacity={op} className="jf-prop jf-berry-bush">
        <ellipse cx="0" cy="11" rx="24" ry="5.5" className="jf-cast-shadow" />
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
    );
  }

  if (prop.kind === 'fern') {
    return (
      <g transform={tf} opacity={op} className="jf-prop jf-fern">
        <ellipse cx="0" cy="8" rx="19" ry="5" className="jf-cast-shadow" />
        <g className="jf-sway" style={{ transformOrigin: '0px 7px' }}>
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
    return (
      <g transform={tf} opacity={op} className="jf-prop jf-bush">
        <ellipse cx="0" cy="10" rx="22" ry="5" className="jf-cast-shadow" />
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
    return (
      <g transform={tf} opacity={op} className="jf-wildflowers">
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
        <g className="jf-sway" style={{ transformOrigin: '0px 6px' }}>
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
  nodes,
  seps,
  units,
  width,
  height,
  topFade = false,
  startAtCenter = false,
  endAtCenter = false,
}: JungleSceneProps) {
  const uid = useId().replace(/:/g, '');
  const compact = width <= 520;
  const isSavanna = biome === 'savanna';
  const riverHalfWidth = isSavanna ? (compact ? 17 : 21) : compact ? 20 : 26;
  const slug = courseSlug ?? biome;

  const scene = useMemo(() => {
    const base = buildRiverScene({
      courseSlug: slug,
      biome,
      nextBiome,
      transitionHeight,
      startAtCenter,
      endAtCenter,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth,
    });
    if (!base) return null;
    if (isSavanna) {
      return {
        ...base,
        canopyFarL: '',
        canopyFarR: '',
        canopyMidL: '',
        canopyMidR: '',
        canopyNearL: '',
        canopyNearR: '',
      };
    }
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
  }, [slug, biome, nextBiome, transitionHeight, startAtCenter, endAtCenter, isSavanna, nodes, seps, width, height, riverHalfWidth, compact]);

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
      width,
      height,
      compact,
      riverHalfWidth,
      maxY,
    });
  }, [isSavanna, scene, nextBiome, biome, nodes, units, width, height, compact, riverHalfWidth]);

  if (!scene) return null;

  const first = nodes[0]!;
  const bolusRockX = first.x + (compact ? 72 : 84);
  const bolusRockY = first.y - 31;

  const hasTransition = Boolean(nextBiome && nextBiome !== biome && scene.transitionStartY !== undefined);
  const targetBiome: PathBiome = hasTransition ? nextBiome! : biome;
  const tStart = Math.round(scene.transitionStartY ?? height);
  const yGround0 = Math.max(0, tStart - 12);
  const yGround1 = Math.min(height, tStart + 148);
  const yCanopy0 = Math.max(0, tStart - 20);
  const yCanopy1 = Math.min(height, tStart + 110);
  const yRiv0 = Math.max(0, tStart - 16);
  const yRiv1 = Math.min(height, tStart + 38);
  const waveY = tStart + 28;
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

  const renderRiverLayer = (layerBiome: PathBiome, isNext: boolean) => {
    const pre = isNext ? '--jf-next' : '--jf';
    const gradUrl = isNext ? `url(#${uid}-next-river)` : `url(#${uid}-river)`;
    const savannaLayer = layerBiome === 'savanna';
    return (
      <>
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
        )}
      </>
    );
  };

  const backdropStyle: CSSProperties | undefined =
    isSavanna && savannaLife
      ? ({
          '--sf-life': savannaLife.overallRatio,
          '--sf-river-vitality': savannaLife.riverLife.vitality,
          '--sf-river-flow-dur': `${savannaLife.riverLife.flowDurationSec}s`,
          '--sf-ripple-dur': `${savannaLife.riverLife.rippleDurationSec}s`,
          '--sf-ripple-slow-dur': `${savannaLife.riverLife.rippleSlowDurationSec}s`,
          '--sf-stream-op': savannaLife.riverLife.streamOpacity,
          '--sf-flow-op': savannaLife.riverLife.flowOpacity,
          '--sf-glint-op': savannaLife.riverLife.glintOpacity,
          '--sf-foam-op': savannaLife.riverLife.foamOpacity,
        } as CSSProperties)
      : undefined;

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
      className="jungle-backdrop"
      style={backdropStyle}
      data-savanna-life={lifeBand}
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
          <linearGradient id={`${uid}-left-bank`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--jf-bank-deep)" />
            <stop offset="68%" stopColor="var(--jf-bank)" />
            <stop offset="100%" stopColor="var(--jf-bank-hi)" />
          </linearGradient>
          <linearGradient id={`${uid}-right-bank`} x1="1" y1="0" x2="0" y2="0">
            <stop offset="0%" stopColor="var(--jf-bank-deep)" />
            <stop offset="68%" stopColor="var(--jf-bank)" />
            <stop offset="100%" stopColor="var(--jf-bank-hi)" />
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
            <stop offset="0%" stopColor="var(--jf-beam)" stopOpacity={isSavanna ? '0.24' : '0.13'} />
            <stop offset="55%" stopColor="var(--jf-beam)" stopOpacity={isSavanna ? '0.10' : '0.05'} />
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
          <radialGradient id={`${uid}-sky-glow`} cx="50%" cy="18%" r="58%">
            <stop offset="0%" stopColor="var(--jf-sky-glow)" stopOpacity={isSavanna ? '0.22' : '0.14'} />
            <stop offset="58%" stopColor="var(--jf-sky-glow)" stopOpacity={isSavanna ? '0.08' : '0.05'} />
            <stop offset="100%" stopColor="var(--jf-sky-glow)" stopOpacity="0" />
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
          {isSavanna && savannaLife && savannaLife.doneCount > 0 && (
            <>
              <radialGradient id={`${uid}-sf-oasis`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="var(--sf-life-ground)" stopOpacity="0.92" />
                <stop offset="52%" stopColor="var(--sf-life-ground-mid)" stopOpacity="0.56" />
                <stop offset="82%" stopColor="var(--sf-life-ground-mid)" stopOpacity="0.18" />
                <stop offset="100%" stopColor="var(--sf-life-ground-mid)" stopOpacity="0" />
              </radialGradient>
              <radialGradient id={`${uid}-sf-trail-wash`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="var(--sf-life-ground)" stopOpacity="0.72" />
                <stop offset="60%" stopColor="var(--sf-life-ground-mid)" stopOpacity="0.34" />
                <stop offset="100%" stopColor="var(--sf-life-ground-mid)" stopOpacity="0" />
              </radialGradient>
              {savannaLife.unitStates.map((u, idx) =>
                u.washStrength > 0 ? (
                  <linearGradient key={`sf-ug-${u.id}`} id={`${uid}-sf-uwash-${idx}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--sf-life-unit)" stopOpacity="0" />
                    <stop offset="18%" stopColor="var(--sf-life-unit)" stopOpacity={u.washStrength} />
                    <stop offset="82%" stopColor="var(--sf-life-unit)" stopOpacity={u.washStrength} />
                    <stop offset="100%" stopColor="var(--sf-life-unit)" stopOpacity="0" />
                  </linearGradient>
                ) : null,
              )}
              <clipPath id={`${uid}-sf-bank-left-clip`}>
                <path d={scene.banks.leftBankPath} />
              </clipPath>
              <clipPath id={`${uid}-sf-bank-right-clip`}>
                <path d={scene.banks.rightBankPath} />
              </clipPath>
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
              <path d={scene.banks.leftShorePath} fill="none" stroke="var(--jf-shore-line)" strokeWidth={isSavanna ? '1.7' : '2.2'} strokeLinecap="round" />
              <path d={scene.banks.rightShorePath} fill="none" stroke="var(--jf-shore-line)" strokeWidth={isSavanna ? '1.7' : '2.2'} strokeLinecap="round" />
            </g>
            <g clipPath={`url(#${uid}-riv-bot-clip)`}>
              <path d={scene.banks.leftShorePath} fill="none" stroke="var(--jf-next-shore-line)" strokeWidth={targetBiome === 'savanna' ? '1.7' : '2.2'} strokeLinecap="round" />
              <path d={scene.banks.rightShorePath} fill="none" stroke="var(--jf-next-shore-line)" strokeWidth={targetBiome === 'savanna' ? '1.7' : '2.2'} strokeLinecap="round" />
            </g>
            <g mask={`url(#${uid}-river-blend-mask)`}>
              <path d={scene.banks.leftShorePath} fill="none" stroke="var(--jf-shore-line)" strokeWidth={isSavanna ? '1.7' : '2.2'} strokeLinecap="round" />
              <path d={scene.banks.rightShorePath} fill="none" stroke="var(--jf-shore-line)" strokeWidth={isSavanna ? '1.7' : '2.2'} strokeLinecap="round" />
            </g>
          </>
        ) : (
          <>
            <path d={scene.banks.leftShorePath} fill="none" stroke="var(--jf-shore-line)" strokeWidth={isSavanna ? '1.7' : '2.2'} strokeLinecap="round" />
            <path d={scene.banks.rightShorePath} fill="none" stroke="var(--jf-shore-line)" strokeWidth={isSavanna ? '1.7' : '2.2'} strokeLinecap="round" />
          </>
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
        <ellipse
          className="jf-sky-glow"
          cx={Math.round(width * 0.5)}
          cy={Math.min(200, Math.round(height * 0.14))}
          rx={Math.round(width * 0.56)}
          ry="240"
          fill={`url(#${uid}-sky-glow)`}
        />
        <g className="jf-daylight">
          {isSavanna ? (
            <>
              {/* Warm golden savanna sunlight radiating softly across the upper open plain */}
              <ellipse
                cx={Math.round(width * 0.24)}
                cy={Math.min(180, Math.round(height * 0.12))}
                rx={Math.round(width * 0.48)}
                ry="260"
                fill={`url(#${uid}-sun-wash)`}
              />
              <ellipse
                cx={Math.round(width * 0.72)}
                cy={Math.min(540, Math.round(height * 0.34))}
                rx={Math.round(width * 0.42)}
                ry="280"
                fill={`url(#${uid}-sun-wash)`}
              />
            </>
          ) : (
            <>
              {/* Soft diffused canopy-filtered jungle light pools (no harsh white shafts) */}
              <ellipse
                cx={Math.round(width * 0.34)}
                cy={Math.min(260, Math.round(height * 0.16))}
                rx={Math.round(width * 0.38)}
                ry="240"
                fill={`url(#${uid}-sun-wash)`}
              />
              <ellipse
                cx={Math.round(width * 0.66)}
                cy={Math.min(560, Math.round(height * 0.36))}
                rx={Math.round(width * 0.34)}
                ry="250"
                fill={`url(#${uid}-sun-wash)`}
              />
            </>
          )}
        </g>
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

        {/* Savanna-only living ground washes: strictly clipped to sandy banks so water stays pure blue */}
        {isSavanna && savannaLife && savannaLife.doneCount > 0 && (
          <g className="sf-life-ground-layer">
            <g clipPath={`url(#${uid}-sf-bank-left-clip)`}>
              {savannaLife.unitStates.map((u, idx) =>
                u.washStrength > 0 && u.yEnd > u.yStart ? (
                  <rect
                    key={`sf-ul-${u.id}`}
                    x="0"
                    y={u.yStart}
                    width={width}
                    height={u.yEnd - u.yStart}
                    fill={`url(#${uid}-sf-uwash-${idx})`}
                    className={`sf-life-unit-wash${u.completed ? ' is-complete' : ''}`}
                  />
                ) : null,
              )}
              {savannaLife.trailPatches.map((tp) => (
                <ellipse
                  key={`sf-tpl-${tp.key}`}
                  cx={tp.x}
                  cy={tp.y}
                  rx={tp.rx}
                  ry={tp.ry}
                  transform={`rotate(${tp.angleDeg} ${tp.x} ${tp.y})`}
                  fill={`url(#${uid}-sf-trail-wash)`}
                  opacity={tp.strength}
                />
              ))}
              {savannaLife.nodeOases.map((o) => (
                <ellipse
                  key={`sf-ol-${o.id}`}
                  cx={o.x}
                  cy={o.y + 6}
                  rx={o.groundRx}
                  ry={o.groundRy}
                  fill={`url(#${uid}-sf-oasis)`}
                  opacity={o.groundOpacity}
                />
              ))}
            </g>
            <g clipPath={`url(#${uid}-sf-bank-right-clip)`}>
              {savannaLife.unitStates.map((u, idx) =>
                u.washStrength > 0 && u.yEnd > u.yStart ? (
                  <rect
                    key={`sf-ur-${u.id}`}
                    x="0"
                    y={u.yStart}
                    width={width}
                    height={u.yEnd - u.yStart}
                    fill={`url(#${uid}-sf-uwash-${idx})`}
                    className={`sf-life-unit-wash${u.completed ? ' is-complete' : ''}`}
                  />
                ) : null,
              )}
              {savannaLife.trailPatches.map((tp) => (
                <ellipse
                  key={`sf-tpr-${tp.key}`}
                  cx={tp.x}
                  cy={tp.y}
                  rx={tp.rx}
                  ry={tp.ry}
                  transform={`rotate(${tp.angleDeg} ${tp.x} ${tp.y})`}
                  fill={`url(#${uid}-sf-trail-wash)`}
                  opacity={tp.strength}
                />
              ))}
              {savannaLife.nodeOases.map((o) => (
                <ellipse
                  key={`sf-or-${o.id}`}
                  cx={o.x}
                  cy={o.y + 6}
                  rx={o.groundRx}
                  ry={o.groundRy}
                  fill={`url(#${uid}-sf-oasis)`}
                  opacity={o.groundOpacity}
                />
              ))}
            </g>
          </g>
        )}

        {/* Ground texture patches (dry cracks & sand hollows in savanna / transition) */}
        {savannaGroundProps.map((prop, idx) => (
          <SavannaPropArt
            key={`sground-${idx}`}
            prop={prop}
            life={isSavanna && savannaLife ? savannaLife.propLifeAt(prop.x, prop.y) : undefined}
          />
        ))}

        {/* Terraced terracotta canyon bluffs along savanna margins */}
        {savannaCliffProps.map((prop, idx) => (
          <SavannaPropArt key={`scliff-${idx}`} prop={prop} />
        ))}

        {/* Water features (matched per river section biome across boundary) */}
        {scene.riverFeatures.map((rf, idx) =>
          (rf.biome ?? biome) === 'savanna' ? (
            <SavannaRiverFeatureArt
              key={`rf-${idx}`}
              feature={rf}
              life={isSavanna && savannaLife ? savannaLife.riverLife.vitality : undefined}
            />
          ) : (
            <RiverFeatureArt key={`rf-${idx}`} feature={rf} />
          ),
        )}

        {/* Soft sunlit clearings under nodes and companion elephants */}
        {nodes.map((n) => {
          const padRx = compact ? 52 : 58;
          const padRy = compact ? 27 : 30;
          const castOffset = n.castSide === 'left' ? (compact ? -124 : -144) : (compact ? 124 : 144);
          return (
            <g key={`clr-${n.id}`}>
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
          );
        })}

        {/* Savanna-only sprouting grass tufts & small wildflowers around completed nodes and trails */}
        {isSavanna && savannaLife && savannaLife.doneCount > 0 && (
          <g className="sf-life-flora-layer">
            {savannaLife.trailPatches.flatMap((tp) =>
              tp.tufts.map((tuft, idx) => (
                <SavannaLifeTuft key={`sft-${tp.key}-${idx}`} tuft={tuft} />
              )),
            )}
            {savannaLife.nodeOases.map((o) => (
              <g key={`sfo-${o.id}`} className="sf-life-oasis">
                {o.tufts.map((tuft, idx) => (
                  <SavannaLifeTuft key={`sfot-${o.id}-${idx}`} tuft={tuft} />
                ))}
                {o.sprouts.map((sp, idx) => (
                  <SavannaLifeSprout key={`sfos-${o.id}-${idx}`} sprout={sp} />
                ))}
              </g>
            ))}
          </g>
        )}

        {/* Bolus starting rock outcrop */}
        <g transform={`translate(${bolusRockX}, ${bolusRockY})`}>
          <ellipse cx="0" cy="4.5" rx="22" ry="7.5" className={isSavanna ? 'sf-cast-shadow' : 'jf-cast-shadow'} />
          <path d="M-19 2 C-18 -8, -8 -12, 2 -11 C13 -10, 20 -3, 18 3 Z" className={isSavanna ? 'sf-ford-stone' : 'jf-stone'} />
          {!isSavanna && <path d="M-11 -7 C-4 -9, 6 -8, 12 -4" className="jf-stone-moss" />}
          {isSavanna && <path d="M-10 -6.5 C-3 -8.5, 6 -7.5, 11 -3.5" className="sf-stone-hi" />}
        </g>

        {/* Jungle meadow grass patches */}
        {jungleGrassProps.map((prop, idx) => (
          <FloraProp key={`grass-${idx}`} prop={prop} />
        ))}

        {/* Stream crossings (stone ford in savanna — strictly over water — or arched timber bridge in jungle) */}
        {scene.crossings.map((c, idx) =>
          isSavanna ? (
            <StoneFordCrossing
              key={`cross-${idx}`}
              crossing={c}
              compact={compact}
              life={savannaLife?.riverLife.vitality}
            />
          ) : (
            <CrossingBridge key={`cross-${idx}`} crossing={c} compact={compact} />
          ),
        )}

        {/* Foreground biome flora & wildlife (smoothly mixed across biome transition) */}
        {floraProps.map((prop, idx) =>
          (prop.biome ?? biome) === 'savanna' ? (
            <SavannaPropArt
              key={`sprop-${idx}`}
              prop={prop}
              life={isSavanna && savannaLife ? savannaLife.propLifeAt(prop.x, prop.y) : undefined}
            />
          ) : (
            <FloraProp key={`prop-${idx}`} prop={prop} />
          ),
        )}

        {/* Daytime drifting sunlit motes */}
        <g className="jf-sunbeams">
          {scene.fireflies.filter((_, i) => i % 2 === 0).map((f, idx) => (
            <circle
              key={`sm-${idx}`}
              cx={f.x}
              cy={f.y}
              r={f.r * 2.6}
              fill={`url(#${uid}-sunmote)`}
              className="jf-sunmote"
              style={{ animationDelay: `${f.delay}s`, animationDuration: `${f.duration + 1.4}s` }}
            />
          ))}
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
