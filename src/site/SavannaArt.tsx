import type { CSSProperties } from 'react';
import type { BankProp, RiverCrossing, RiverFeature } from './jungleLayout';
import { computeSavannaPropVitality, type SavannaSprout, type SavannaTuft } from './savannaLife';
import { computeSavannaCanopyStyle } from './savannaViewport';

/** Deterministic per-plant sway timing so neighboring trees and tufts never swing in lockstep. */
function savannaSwayVars(x: number, y: number, baseDur = 6.0, span = 3.2): CSSProperties {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  const r = s - Math.floor(s);
  const s2 = Math.sin(x * 39.346 + y * 11.135) * 24634.6345;
  const r2 = s2 - Math.floor(s2);
  const dur = Math.round((baseDur + r * span) * 10) / 10;
  const delay = Math.round(r2 * dur * 10) / 10;
  return {
    '--jf-sway-dur': `${dur}s`,
    '--jf-sway-delay': `-${delay}s`,
  } as CSSProperties;
}

function savannaShouldSway(x: number, y: number, chance = 0.34): boolean {
  const s = Math.sin(x * 47.17 + y * 91.37) * 19381.13;
  return s - Math.floor(s) < chance;
}

/** Stepping-stone ford across the savanna creek strictly where the trail switches banks (no log decks on sand). */
export function StoneFordCrossing({
  crossing,
  compact,
  life,
}: {
  crossing: RiverCrossing;
  compact: boolean;
  life?: number;
}) {
  const dir = crossing.toBank === 'left' ? -1 : 1;
  const tilt = dir * (compact ? 4 : 6);
  const scale = compact ? 1.0 : 1.12;
  const style = life !== undefined ? ({ '--sf-prop-life': life } as CSSProperties) : undefined;

  return (
    <g
      className={`sf-ford${crossing.done ? ' done' : ''}${life !== undefined && life >= 0.35 ? ' is-living' : ''}`}
      style={style}
      transform={`translate(${crossing.x}, ${crossing.y}) rotate(${tilt}) scale(${scale})`}
    >
      {/* Subtle downstream ripples hugging the stepping stones */}
      <ellipse cx="-16" cy="7" rx="10" ry="3.6" className="jf-water-foam sf-ford-foam" />
      <ellipse cx="4" cy="8.5" rx="12" ry="4" className="jf-water-foam sf-ford-foam" />
      <ellipse cx="20" cy="6.5" rx="9" ry="3.4" className="jf-water-foam sf-ford-foam" />

      {/* Outer bank cobble approaches */}
      <ellipse cx="-26" cy="2" rx="7.5" ry="4.5" className="sf-ford-stone-alt" />
      <ellipse cx="26" cy="2" rx="7.5" ry="4.5" className="sf-ford-stone-alt" />

      {/* Five flat river-worn stepping boulders bridging the stream */}
      <g>
        <path d="M-24 2 C-24 -4, -15 -6, -10 -3 C-7 -1, -8 4, -14 5 C-20 6, -24 4, -24 2 Z" className="sf-ford-stone" />
        <path d="M-20 -2.5 C-17 -3.5, -13 -3.2, -11 -1.5" className="sf-stone-hi" />

        <path d="M-9 -4 C-8 -9, 1 -10, 5 -6 C8 -3, 6 2, 0 2.5 C-6 3, -10 0, -9 -4 Z" className="sf-ford-stone" />
        <path d="M-5 -6.5 C-2 -7.5, 2 -7, 4 -5" className="sf-stone-hi" />

        <path d="M-4 3 C-3 -2, 6 -3, 11 0 C14 3, 12 8, 5 8.5 C-1 9, -5 6, -4 3 Z" className="sf-ford-stone-alt" />
        <path d="M1 0 C4 -0.5, 8 0, 10 1.8" className="sf-stone-hi" />

        <path d="M10 -3 C11 -8, 19 -8.5, 23 -5 C25 -2, 23 3, 17 3.5 C12 4, 9 0, 10 -3 Z" className="sf-ford-stone" />
        <path d="M14 -5.5 C17 -6.2, 20 -5.6, 21.5 -4" className="sf-stone-hi" />
      </g>
    </g>
  );
}

/** Desert stream pebbles with foam collars & crisp water-glint sparkles. */
export function SavannaRiverFeatureArt({
  feature,
  life,
  offscreen,
}: {
  feature: RiverFeature;
  life?: number;
  offscreen?: boolean;
}) {
  if (feature.kind === 'glint') {
    const sc = life !== undefined ? feature.scale * (0.68 + 0.42 * life) : feature.scale;
    const op = life !== undefined ? 0.32 + 0.68 * life : undefined;
    const twinkles = savannaShouldSway(feature.x, feature.y, 0.16);
    const twinkleStyle: CSSProperties | undefined = twinkles
      ? {
          animationDuration: `${(7.2 + (Math.abs(Math.round(feature.x * 7 + feature.y)) % 34) / 10).toFixed(1)}s`,
          animationDelay: `-${((Math.abs(Math.round(feature.y * 3 + feature.x)) % 54) / 10).toFixed(1)}s`,
        }
      : undefined;
    return (
      <g
        transform={`translate(${feature.x}, ${feature.y}) scale(${sc})`}
        className={`sf-water-glint${twinkles ? ' is-twinkle' : ''}`}
        style={twinkleStyle}
        opacity={op}
        data-offscreen={offscreen ? '1' : undefined}
      >
        <path d="M0 -6 Q1 -1 6 0 Q1 1 0 6 Q-1 1 -6 0 Q-1 -1 0 -6 Z" className="sf-sparkle" />
      </g>
    );
  }

  return (
    <g transform={`translate(${feature.x}, ${feature.y}) scale(${feature.scale})`}>
      <ellipse cx="0" cy="3.2" rx="9.5" ry="4" className="jf-water-foam sf-ford-foam" />
      <path d="M-6.5 2 C-6.5 -3.5, -1 -5.2, 3.8 -4.2 C8 -3.2, 8.8 0.5, 7 2.8 Z" className="sf-ford-stone" />
      <path d="M-2.8 -3 C0 -3.8, 3.5 -3.4, 5.2 -1.8" className="sf-stone-hi" />
      <ellipse cx="7.2" cy="3.6" rx="2.8" ry="1.8" className="sf-ford-stone-alt" />
    </g>
  );
}

/** Fresh savanna meadow grass tuft sprouting near completed lessons and trail segments. */
export function SavannaLifeTuft({ tuft }: { tuft: SavannaTuft }) {
  const sx = tuft.flip ? -tuft.scale : tuft.scale;
  const sy = tuft.scale;
  const tf = `translate(${tuft.x}, ${tuft.y}) scale(${sx}, ${sy})`;
  const flowerClass =
    tuft.flowerTone === 'gold'
      ? 'sf-life-flower gold'
      : tuft.flowerTone === 'amber'
        ? 'sf-life-flower amber'
        : 'sf-life-flower cream';

  return (
    <g transform={tf} className="sf-life-tuft">
      <ellipse cx="0" cy="3.5" rx="9.5" ry="3.2" className="sf-life-tuft-shadow" />
      <g>
        {tuft.variant === 0 && (
          <>
            <path d="M-4 3 Q-8 -3 -11 -7 M-1 3 Q-3 -4 -4 -10 M1 3 Q1 -5 2 -11 M3 3 Q6 -4 9 -8" className="sf-life-blade-dark" />
            <path d="M-2.5 3 Q-5 -3 -7 -8 M0 3 Q0 -4 0.5 -10 M2 3 Q5 -3 7 -7" className="sf-life-blade" />
            {tuft.hasFlower && (
              <>
                <circle cx="0.6" cy="-10.2" r="1.9" className={flowerClass} />
                <circle cx="-6.8" cy="-8" r="1.4" className="sf-life-flower cream" />
              </>
            )}
          </>
        )}
        {tuft.variant === 1 && (
          <>
            <path d="M-5 3 Q-9 -2 -12 -5 M-2 3 Q-4 -4 -5 -9 M1 3 Q3 -4 5 -9 M4 3 Q8 -2 11 -5" className="sf-life-blade-dark" />
            <path d="M-3 3 Q-6 -2 -8 -6 M0 3 Q0 -5 1 -10 M3 3 Q6 -2 8 -6" className="sf-life-blade" />
            {tuft.hasFlower && <circle cx="1.2" cy="-10.2" r="2" className={flowerClass} />}
          </>
        )}
        {tuft.variant === 2 && (
          <>
            <path d="M-4 3 Q-6 -3 -9 -6 M0 3 Q-1 -4 -1 -9 M2 3 Q5 -3 8 -7" className="sf-life-blade-dark" />
            <path d="M-1.5 3 Q-3 -2 -4.5 -7 M1.5 3 Q3 -2 4.5 -7" className="sf-life-blade" />
            {tuft.hasFlower && (
              <>
                <circle cx="-1" cy="-9.2" r="1.7" className={flowerClass} />
                <circle cx="4.6" cy="-7.2" r="1.35" className="sf-life-flower cream" />
              </>
            )}
          </>
        )}
      </g>
    </g>
  );
}

/** Small leafy savanna sprout/shrub clump emerging in mature completed areas. */
export function SavannaLifeSprout({ sprout }: { sprout: SavannaSprout }) {
  const sx = sprout.flip ? -sprout.scale : sprout.scale;
  const sy = sprout.scale;
  const tf = `translate(${sprout.x}, ${sprout.y}) scale(${sx}, ${sy})`;
  if (sprout.kind === 'bloomClump') {
    return (
      <g transform={tf} className="sf-life-sprout">
        <ellipse cx="0" cy="5.5" rx="13" ry="3.8" className="sf-life-tuft-shadow" />
        <g>
          <path d="M-9 5 C-11 0, -6 -5, -1 -4 C3 -8, 10 -6, 11 0 C13 4, 7 6, 0 6 C-5 6, -8 6, -9 5 Z" className="sf-life-bush-dark" />
          <path d="M-7 3 C-8 -1, -4 -4, 0 -3 C3 -6, 8 -4, 8 1 C6 4, -4 4, -7 3 Z" className="sf-life-bush-mid" />
          <path d="M-5 4 Q-8 -3 -11 -7 M5 4 Q8 -3 11 -6 M0 4 Q0 -5 1 -10" className="sf-life-blade" />
          <circle cx="-4" cy="-2.2" r="1.7" className="sf-life-flower cream" />
          <circle cx="1.2" cy="-10.2" r="1.9" className="sf-life-flower gold" />
          <circle cx="5.2" cy="-1.5" r="1.5" className="sf-life-flower cream" />
        </g>
      </g>
    );
  }

  return (
    <g transform={tf} className="sf-life-sprout">
      <ellipse cx="0" cy="5" rx="12" ry="3.5" className="sf-life-tuft-shadow" />
      <g>
        <path d="M-10 3 C-12 -2, -7 -6, -2 -5 C1 -10, 8 -9, 9 -4 C12 -4, 13 1, 10 4 C5 6, -6 6, -10 3 Z" className="sf-life-bush-dark" />
        <path d="M-7 1 C-8 -3, -4 -6, -1 -4 C2 -8, 7 -7, 7 -2 C4 2, -4 2, -7 1 Z" className="sf-life-bush-mid" />
        <ellipse cx="0" cy="-3.5" rx="3.4" ry="1.8" className="sf-life-bush-light" />
        <circle cx="4.5" cy="0.5" r="1.35" className="sf-life-flower amber" />
      </g>
    </g>
  );
}

export interface SavannaPropSeasonMod {
  canopyFullness: number;
  canopyScale: number;
  bloomStrength: number;
  dryBranchOpacity?: number;
}

/** Sunlit Savanna & Sands botanical, geological & wildlife props styled after the reference screenshot. */
export function SavannaPropArt({
  prop,
  life,
  season,
  offscreen,
}: {
  prop: BankProp;
  life?: number;
  season?: SavannaPropSeasonMod;
  offscreen?: boolean;
}) {
  const sx = prop.flip ? -prop.scale : prop.scale;
  const sy = prop.scale;
  const tf = `translate(${prop.x}, ${prop.y}) scale(${sx}, ${sy})`;
  const v = prop.variant ?? 0;
  const hasLifeTrack = life !== undefined;
  const lifeVal = hasLifeTrack ? Math.max(0, Math.min(1, life)) : 0;
  const pv = hasLifeTrack ? computeSavannaPropVitality(lifeVal, prop.x, prop.y, prop.kind) : null;
  const effLife = pv ? pv.vitality : 0;
  const living = hasLifeTrack && effLife >= 0.08;
  const lush = hasLifeTrack && effLife >= 0.52 && (!season || season.bloomStrength >= 0.35);
  const rawCanopyOp = pv
    ? pv.foliageOpacity * (season ? season.canopyFullness : 1)
    : season
      ? season.canopyFullness
      : 1;
  const rawCanopyScale = pv
    ? pv.foliageScale * (season ? season.canopyScale : 1)
    : season
      ? season.canopyScale
      : 1;
  const canopyStyle = computeSavannaCanopyStyle(prop.kind, rawCanopyOp, rawCanopyScale, season);
  const effectiveCanopyOp = canopyStyle.opacity;
  const effectiveCanopyScale = canopyStyle.scale;
  const effectiveBloomOp = pv
    ? Math.round(
        (season
          ? Math.max(pv.bloomOpacity * season.bloomStrength, season.bloomStrength * 0.78)
          : pv.bloomOpacity) * 1000,
      ) / 1000
    : season
      ? season.bloomStrength
      : 0;
  const propStyle =
    hasLifeTrack && pv
      ? ({
          '--sf-prop-life': pv.vitality,
          '--sf-canopy-op': effectiveCanopyOp,
          '--sf-canopy-scale': effectiveCanopyScale,
          '--sf-bloom-op': effectiveBloomOp,
          ...(season?.dryBranchOpacity !== undefined ? { '--sf-dry-branch-op': season.dryBranchOpacity } : {}),
        } as CSSProperties)
      : season
        ? ({
            '--sf-canopy-op': effectiveCanopyOp,
            '--sf-canopy-scale': effectiveCanopyScale,
            '--sf-bloom-op': effectiveBloomOp,
            ...(season.dryBranchOpacity !== undefined ? { '--sf-dry-branch-op': season.dryBranchOpacity } : {}),
          } as CSSProperties)
        : undefined;
  const trackCls = hasLifeTrack ? ' is-savanna-prop' : '';
  const lifeCls = `${trackCls}${living ? (lush ? ' is-living is-lush' : ' is-living') : ' is-dormant'}`;
  const stageAttrs: Record<string, string | number | undefined> = {
    ...(pv ? { 'data-sf-stage': pv.stage, 'data-sf-life': pv.vitality } : {}),
    ...(offscreen ? { 'data-offscreen': '1' } : {}),
  };
  const op =
    prop.kind === 'crackedEarth' && lifeVal > 0
      ? Math.max(0.18, (prop.opacity ?? 1) * (1 - 0.62 * lifeVal))
      : prop.opacity !== undefined && prop.opacity < 1
        ? prop.opacity
        : undefined;

  if (prop.kind === 'cactus') {
    if (v === 1) {
      // Variant 1: Tall East African candelabra euphorbia with asymmetrical curving arms & aloe base
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-cactus${hasLifeTrack ? lifeCls : ''}`} {...stageAttrs} data-cactus-variant="1">
          <ellipse cx="1" cy="20" rx="22" ry="5.5" className="sf-cast-shadow" />
          {/* Woody lower stem */}
          <path d="M-3.5 18 L-3 3 L3 3 L3.8 18 Z" className="sf-trunk" />
          {/* Wide curved left candelabra arms */}
          <path d="M-2 3 C-12 2, -18 -2, -18 -12 C-18 -17, -15 -19, -12.5 -19 C-10 -19, -9.5 -16, -9.5 -11 C-9.5 -6, -6 -4, -1.5 -3 Z" className="sf-cactus-dark" />
          <path d="M-14 -16 C-14 -9, -11.5 -5, -4 -3" className="sf-cactus-rib" />
          <path d="M-10 -4 C-13 -9, -13 -16, -11 -22 C-10 -24, -8 -24, -7.5 -21 C-7 -15, -6 -10, -4 -6 Z" className="sf-cactus-body" />
          {/* High right sweeping arm */}
          <path d="M2 1 C11 0, 17 -3, 17 -13 C17 -18, 14.5 -20, 12 -20 C9.5 -20, 9 -17, 9 -12 C9 -7, 6 -5, 1.5 -4 Z" className="sf-cactus-body" />
          <path d="M13 -17 C13 -10, 11 -6, 4 -4" className="sf-cactus-rib" />
          {/* Central succulent crown spire */}
          <path d="M-4.5 5 L-5 -19 C-5 -26, 5 -26, 5 -19 L4.5 5 Z" className="sf-cactus-body" />
          <path d="M-2.8 4 L-2.8 -19 C-2.8 -23, -0.8 -24, 0 -23.5 L0 4 Z" className="sf-cactus-hi" />
          <path d="M-1 -22 L-1 4 M2.2 -21 L2.2 4" className="sf-cactus-rib" />
          {/* Subtle yellow euphorbia crown tips */}
          <g className={hasLifeTrack ? 'sf-bloom-accent' : undefined}>
            <circle cx="0" cy="-25" r="2.2" className="sf-life-flower gold" />
            <circle cx="-13.5" cy="-19.5" r="1.6" className="sf-life-flower gold" />
            <circle cx="12.5" cy="-20.5" r="1.6" className="sf-life-flower gold" />
          </g>
          {/* Base sandstone pebbles & dry grass */}
          <path d="M-15 19 Q-18 13 -21 10 M-11 19 Q-12 13 -13 9 M11 19 Q14 14 17 11" className="sf-grass-blade" />
          <ellipse cx="-8" cy="19.2" rx="6.2" ry="3" className="sf-ford-stone" />
          <ellipse cx="9" cy="19.5" rx="4.8" ry="2.4" className="sf-ford-stone-alt" />
        </g>
      );
    }

    if (v === 2) {
      // Variant 2: Multi-tiered umbrella-silhouette euphorbia clump with sandstone talus
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-cactus${hasLifeTrack ? lifeCls : ''}`} {...stageAttrs} data-cactus-variant="2">
          <ellipse cx="0" cy="19" rx="24" ry="5.6" className="sf-cast-shadow" />
          <path d="M-4 17 L-3.2 2 L3.2 2 L4.2 17 Z" className="sf-trunk" />
          {/* Outer lower tier */}
          <path d="M-3 4 C-14 4, -20 -1, -20 -9 C-20 -13, -17 -15, -14.5 -15 C-12 -15, -11.5 -12, -11.5 -7 C-11.5 -3, -7 -2, -2.5 -1 Z" className="sf-cactus-dark" />
          <path d="M3 3 C14 3, 20 -2, 20 -10 C20 -14, 17 -16, 14.5 -16 C12 -16, 11.5 -13, 11.5 -8 C11.5 -4, 7 -2, 2.5 -1 Z" className="sf-cactus-dark" />
          {/* Inner upper candelabra tier */}
          <path d="M-2 -1 C-10 -2, -12 -8, -11.5 -18 C-11 -22, -7 -22, -6.5 -18 C-6 -10, -4 -6, -1.5 -5 Z" className="sf-cactus-body" />
          <path d="M2 -1 C10 -2, 12 -8, 11.5 -18 C11 -22, 7 -22, 6.5 -18 C6 -10, 4 -6, 1.5 -5 Z" className="sf-cactus-body" />
          <path d="M-4 4 L-4 -20 C-4 -26, 4 -26, 4 -20 L4 4 Z" className="sf-cactus-body" />
          <path d="M-2.2 2 L-2.2 -19 C-2.2 -22.5, -0.4 -23.5, 0.3 -23 L0.3 2 Z" className="sf-cactus-hi" />
          <path d="M-16 -12 L-15.5 -4 M16 -13 L15.5 -5 M-9 -19 L-9 -7 M9 -19 L9 -7" className="sf-cactus-rib" />
          {/* Base aloe rosette */}
          <path d="M12 17 Q14 11 19 9 M11 17 Q11 10 13 6 M10 17 Q7 11 3 10" className="sf-cactus-body" />
          <path d="M-20 18 Q-22 12 -24 9 M-17 18 Q-18 13 -19 10" className="sf-grass-blade" />
          <ellipse cx="-2" cy="19" rx="6.6" ry="3.1" className="sf-ford-stone" />
          <ellipse cx="7.5" cy="19.8" rx="4.2" ry="2.1" className="sf-ford-stone-alt" />
        </g>
      );
    }

    if (v === 3) {
      // Variant 3: Sculptural East African Aloe arborescens rosette cluster on warm stone mound
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-cactus${hasLifeTrack ? lifeCls : ''}`} {...stageAttrs} data-cactus-variant="3">
          <ellipse cx="0" cy="16" rx="23" ry="5.5" className="sf-cast-shadow" />
          {/* Sandstone mound */}
          <path d="M-19 15 C-19 7, -9 3, 2 4 C13 5, 20 9, 18 15 Z" className="sf-ford-stone" />
          <path d="M-11 7 C-5 4.5, 5 5, 11 8" className="sf-stone-hi" />
          {/* Spreading fleshy aloe blades */}
          <path d="M-2 9 C-10 4, -18 0, -21 -6 C-14 -4, -7 -1, -1 6 Z" className="sf-cactus-dark" />
          <path d="M2 9 C10 4, 18 0, 21 -6 C14 -4, 7 -1, 1 6 Z" className="sf-cactus-dark" />
          <path d="M-2 8 C-7 -1, -12 -10, -11 -17 C-6 -11, -3 -4, 0 5 Z" className="sf-cactus-body" />
          <path d="M2 8 C7 -1, 12 -10, 11 -17 C6 -11, 3 -4, 0 5 Z" className="sf-cactus-body" />
          <path d="M-3 7 C-3 -4, -1 -14, 1 -20 C4 -12, 3 -2, 2 7 Z" className="sf-cactus-body" />
          <path d="M-1 5 C-1 -4, 0 -12, 1 -17" className="sf-cactus-hi" />
          {/* Coral-amber African aloe flower spikes */}
          <g className={hasLifeTrack ? 'sf-bloom-accent' : undefined}>
            <path d="M0 -8 L0 -23" className="sf-grass-blade" />
            <ellipse cx="0" cy="-23" rx="3" ry="6.2" className="sf-cactus-bloom" />
            <ellipse cx="-0.8" cy="-25" rx="1.6" ry="3" fill="#fde68a" opacity="0.72" />
            <path d="M-8 -4 L-12 -16" className="sf-grass-blade" />
            <ellipse cx="-12" cy="-16" rx="2.2" ry="4.5" className="sf-cactus-bloom" />
          </g>
          <path d="M-21 15 Q-23 10 -25 8 M17 15 Q20 10 23 8" className="sf-grass-blade" />
        </g>
      );
    }

    // Variant 0: Classic branching African candelabra euphorbia + young rosette & weathered pebbles
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-cactus${hasLifeTrack ? lifeCls : ''}`} {...stageAttrs} data-cactus-variant="0">
        <ellipse cx="1" cy="20" rx="24" ry="5.8" className="sf-cast-shadow" />
        {/* Woody stem rising into branched succulent crown */}
        <path d="M-4.5 18 L-3.8 2 L3.8 2 L4.5 18 Z" className="sf-trunk" />
        <path d="M-1 16 L-1 4" className="sf-trunk-crack" />
        {/* Left curving arms */}
        <path d="M-2.5 3 C-13 3, -19 -2, -19 -12 C-19 -17, -16 -19, -13 -19 C-10.5 -19, -9.8 -16, -9.8 -11 C-9.8 -6, -6.5 -4, -2 -3 Z" className="sf-cactus-body" />
        <path d="M-14.5 -16 C-14.5 -9.5, -12 -5, -6 -3.5" className="sf-cactus-rib" />
        {/* Right curving arms */}
        <path d="M2.5 1 C12.5 1, 18.5 -4, 18.5 -14 C18.5 -18.5, 15.5 -20.5, 13 -20.5 C10.5 -20.5, 9.8 -17.5, 9.8 -12.5 C9.8 -7.5, 6.5 -5, 2 -4 Z" className="sf-cactus-body" />
        <path d="M14 -17.5 C14 -11, 11.5 -6.5, 5.5 -4.5" className="sf-cactus-rib" />
        {/* Secondary inner upright stems */}
        <path d="M-9 -4 C-10.5 -10, -10.5 -18, -8 -23 C-6 -25, -4 -23, -4 -18 L-3.5 -3 Z" className="sf-cactus-dark" />
        <path d="M9 -5 C10.5 -11, 10.5 -18, 8 -23 C6 -25, 4 -23, 4 -18 L3.5 -4 Z" className="sf-cactus-dark" />
        {/* Central tallest stem */}
        <path d="M-4.8 4 L-5 -21 C-5 -28, 5 -28, 5 -21 L4.8 4 Z" className="sf-cactus-body" />
        <path d="M-3 3 L-3 -20.5 C-3 -25, -0.8 -26, 0.2 -25.2 L0.2 3.5 Z" className="sf-cactus-hi" />
        <path d="M-1.2 -24 L-1.2 3 M2.2 -23 L2.2 3" className="sf-cactus-rib" />
        {/* Companion small desert aloe rosette */}
        <g transform="translate(14, 14)">
          <path d="M0 3 Q-5 -2 -8 -4 M0 3 Q-2 -4 -3 -7 M0 3 Q3 -3 6 -5 M0 3 Q6 -1 9 -2" className="sf-cactus-body" />
        </g>
        {/* Base grass tufts & smooth sandstone pebbles */}
        <path d="M-18 19 Q-21 12 -24 9 M-14 19 Q-15 12 -17 8 M-11 19 Q-10 13 -9 10" className="sf-grass-blade" />
        <ellipse cx="-10" cy="19" rx="7" ry="3.4" className="sf-ford-stone" />
        <path d="M-13.5 17.6 Q-10 16.4 -6.5 17.8" className="sf-stone-hi" />
        <ellipse cx="0.5" cy="20.4" rx="4.6" ry="2.3" className="sf-ford-stone-alt" />
      </g>
    );
  }

  if (prop.kind === 'termiteMound') {
    if (v === 1) {
      // Variant 1: Broad low multi-vent eroded red-ochre termite mound nestled in tall grass
      return (
        <g transform={tf} opacity={op} className="sf-prop sf-termite">
          <ellipse cx="1" cy="17" rx="28" ry="6.2" className="sf-cast-shadow" />
          <path d="M-26 16.5 C-22 8, -14 2, -4 0 C7 -1, 18 4, 24 11 C26 14, 26 16, 24 17 C11 19.5, -12 19.5, -26 16.5 Z" className="sf-cliff-wall" />
          <path d="M-16 15 C-14 6, -10 -4, -5 -6 C-1 -6, 1 2, 2 15 Z" className="sf-cliff-spire" />
          <path d="M2 15 C3 5, 7 -8, 11 -11 C15 -10, 17 -1, 17 15 Z" className="sf-cliff-spire" />
          <path d="M-12 13 C-10 4, -8 -2, -5.5 -4 C-3 -1, -2.5 5, -2 13 Z" className="sf-cliff-top" />
          <path d="M6 13 C7 4, 9.5 -6, 11.5 -9 C13.5 -5, 14 4, 14 13 Z" className="sf-cliff-top" />
          <path d="M-8 3 L-7.5 14 M10 -2 L10.6 13 M-18 8 L-17.5 15" className="sf-cliff-crack" />
          <ellipse cx="-19" cy="17" rx="4.5" ry="2.1" className="sf-ford-stone" />
          <ellipse cx="19" cy="17.2" rx="3.8" ry="1.9" className="sf-ford-stone-alt" />
          <path d="M-27 16 Q-29 10 -31 7 M-21 16 Q-22 10 -24 7 M20 16 Q23 9 26 6 M23 16 Q25 11 28 8" className="sf-grass-blade" />
          <path d="M-24 16 Q-25 10 -27 8 M21 16 Q23 10 24 8" className="sf-grass-blade-light" />
        </g>
      );
    }
    return (
      <g transform={tf} opacity={op} className="sf-prop sf-termite">
        <ellipse cx="2" cy="18.5" rx="26" ry="6" className="sf-cast-shadow" />
        {/* Broad eroded clay apron melting into surrounding sand */}
        <path d="M-23 18 C-19 11, -13 6, -7 4 C2 2, 12 6, 19 12 C21 15, 22 17, 21 18 C10 20.5, -10 20.5, -23 18 Z" className="sf-cliff-wall" />
        {/* Side shoulder buttress ridge */}
        <path d="M-15 17 C-14 8, -11 -2, -7.5 -3 C-4.5 -2, -3.5 5, -2.5 17 Z" className="sf-cliff-wall" />
        {/* Main fluted cathedral chimney with tapered weathered crest */}
        <path d="M-9.5 17.5 C-9 5, -6.5 -12, -2.5 -22 C-0.5 -26, 2.5 -25, 4 -19 C5.5 -11, 6.5 -5, 8.5 -7 C12 -9, 15 -2, 16 17 C8 19.5, -3 19.5, -9.5 17.5 Z" className="sf-cliff-spire" />
        {/* Sunlit upper-left clay ridge */}
        <path d="M-5.8 16 C-5.5 4, -3.8 -10, -1.2 -20 C1 -16, 2 -6, 2.2 16 Z" className="sf-cliff-top" />
        {/* Organic erosion channels */}
        <path d="M-6 4 L-5.6 15 M0.4 -13 L0.8 13 M8.2 1 L9 14 M-11.2 6 L-10.6 15" className="sf-cliff-crack" />
        {/* Small talus pebbles & golden grass blades at mound foot */}
        <ellipse cx="-16" cy="18.2" rx="4.2" ry="2.1" className="sf-ford-stone" />
        <ellipse cx="14.5" cy="18.5" rx="3.4" ry="1.8" className="sf-ford-stone-alt" />
        <path d="M-24 18 Q-26 12 -29 9 M-19 18 Q-20 12 -21 8 M16 18 Q19 11 22 8 M19 18 Q21 13 24 10" className="sf-grass-blade" />
        <path d="M-22 18 Q-23 12 -25 9 M17.5 18 Q19.5 12 20.5 9" className="sf-grass-blade-light" />
      </g>
    );
  }

  if (prop.kind === 'cliff') {
    if (v === 4) {
      // Variant 4: Ancient stepped sedimentary escarpment with crisp horizontal geological strata (Zone 7)
      return (
        <g transform={tf} opacity={op} className="sf-prop sf-cliff sf-strata-cliff" data-cliff-variant="4">
          <ellipse cx="22" cy="27" rx="44" ry="11" className="sf-strata-apron" />
          <ellipse cx="20" cy="25.5" rx="40" ry="8.8" className="sf-cast-shadow" />
          {/* Lower basal ironstone-shale stepped terrace */}
          <path
            d="M-12 27 L-12 4 L28 4 L38 8 L52 16 L54 24 L42 28 L12 29 L-12 27 Z"
            className="sf-strata-base"
          />
          {/* Basal horizontal ironstone & shale bedding bands */}
          <path d="M-12 13 L39 13 L48 18 L-12 18 Z" className="sf-strata-band-rust" />
          <path d="M-12 21 L51 21 L50 24.5 L-12 24.5 Z" className="sf-strata-band-dark" />
          {/* Shaded eastern basal cliff wall */}
          <path d="M28 4 L38 8 L52 16 L54 24 L42 28 L34 25 L32 14 L24 9 Z" className="sf-strata-shadow" />
          {/* Middle tabular sandstone bench recessed back from lower shelf */}
          <path
            d="M-12 7 L-12 -14 L18 -15 L31 -10 L39 -2 L36 7 L14 8 L-12 7 Z"
            className="sf-strata-mid"
          />
          <path d="M-12 -5 L34 -5 L37 -0.5 L-12 -0.5 Z" className="sf-strata-band-pale" />
          <path d="M18 -15 L31 -10 L39 -2 L36 7 L25 7 L23 -4 L15 -10 Z" className="sf-strata-shadow" />
          {/* Sunlit horizontal middle bench ledge */}
          <path d="M-12 -14 L18 -15 L25 -10 L10 -8 L-12 -9 Z" className="sf-strata-cap" />
          {/* Upper weathered calcrete-sandstone cap tier */}
          <path
            d="M-12 -12 L-12 -31 L11 -32 L22 -26 L25 -17 L16 -12 L-12 -12 Z"
            className="sf-strata-mid"
          />
          <path d="M-12 -31 L11 -32 L18 -27 L6 -25 L-12 -25.5 Z" className="sf-strata-cap" />
          <path d="M-12 -21 L22 -21 L23 -18 L-12 -18 Z" className="sf-strata-band-rust" />
          <path d="M11 -32 L22 -26 L25 -17 L16 -12 L12 -15 L14 -24 L9 -28 Z" className="sf-strata-shadow" />
          {/* Crisp horizontal bedding planes, sunlit ledge rims & vertical geological jointing */}
          <path d="M-10 -30 L10 -31 L17 -27 M-10 -13.5 L17 -14.5 L24 -10.5 M-10 4.5 L27 4.5 L36 8" className="sf-strata-rim" />
          <path d="M-11 -21.5 L22 -21.5 M-11 -5.2 L34 -5.2 M-11 12.8 L40 12.8 M-11 20.8 L51 20.8" className="sf-strata-seam" />
          <path d="M2 -25 L3 -13 M11 -8 L13 6 M21 9 L23 26 M36 13 L39 25" className="sf-strata-crack" />
          {/* Base scree talus flagstones & sparse arid savanna tufts */}
          <path d="M35 26.5 L44 24.5 L51 26.8 L48 29.5 L36 29.5 Z" className="sf-talus-slab" />
          <ellipse cx="26" cy="28.5" rx="5.4" ry="2.2" className="sf-talus-pebble" />
          <ellipse cx="53.5" cy="26.2" rx="3.8" ry="1.8" className="sf-talus-pebble" />
          <path d="M15 29 Q17.5 23 20 20 M31 28.5 Q33.5 23.5 36 21 M47 26.5 Q49.5 22 52 20" className="sf-grass-blade" />
        </g>
      );
    }

    if (v === 5) {
      // Variant 5: Wide sweeping tabular geological terrace bluff with receding sedimentary benches (Zone 7)
      return (
        <g transform={tf} opacity={op} className="sf-prop sf-cliff sf-strata-cliff" data-cliff-variant="5">
          <ellipse cx="23" cy="27.5" rx="46" ry="11.5" className="sf-strata-apron" />
          <ellipse cx="21" cy="26" rx="42" ry="9.2" className="sf-cast-shadow" />
          {/* Broad tabular lower sedimentary bench */}
          <path
            d="M-12 28 L-12 0 L34 -1 L47 5 L56 15 L55 25 L40 29 L10 30 L-12 28 Z"
            className="sf-strata-base"
          />
          <path d="M-12 9 L46 9 L52 14 L-12 14 Z" className="sf-strata-band-pale" />
          <path d="M-12 18.5 L54 18.5 L53 22.5 L-12 22.5 Z" className="sf-strata-band-rust" />
          <path d="M34 -1 L47 5 L56 15 L55 25 L42 28 L35 24 L33 11 L26 4 Z" className="sf-strata-shadow" />
          {/* Sunlit lower terrace top shelf */}
          <path d="M-12 0 L34 -1 L41 3.5 L20 5 L-12 4.5 Z" className="sf-strata-cap" />
          {/* Upper stepped sandstone plateau ridge */}
          <path
            d="M-12 2 L-12 -22 L16 -24 L30 -18 L35 -8 L29 1 L6 2.5 L-12 2 Z"
            className="sf-strata-mid"
          />
          <path d="M-12 -22 L16 -24 L24 -19 L9 -17 L-12 -17.5 Z" className="sf-strata-cap" />
          <path d="M-12 -12 L31 -12 L32.5 -8.5 L-12 -8.5 Z" className="sf-strata-band-dark" />
          <path d="M-12 -5 L32 -5 L31 -2 L-12 -2 Z" className="sf-strata-band-rust" />
          <path d="M16 -24 L30 -18 L35 -8 L29 1 L21 1.5 L20 -11 L13 -18 Z" className="sf-strata-shadow" />
          {/* Horizontal sedimentary seams, sunlit bevels & weathered fractures */}
          <path d="M-10 -21.5 L15 -23 L23 -19 M-10 0.5 L33 -0.5 L40 3.2" className="sf-strata-rim" />
          <path d="M-11 -12.2 L31 -12.2 M-11 -5.2 L32 -5.2 M-11 8.8 L47 8.8 M-11 18.2 L54 18.2" className="sf-strata-seam" />
          <path d="M5 -17 L6 -1 M17 -11 L18 1 M9 6 L11 26 M26 7 L29 27 M41 11 L43 24" className="sf-strata-crack" />
          {/* Angular scree slabs & dry rock tufts */}
          <path d="M29 26.5 L40 25 L47 27.5 L43 30.2 L30 30 Z" className="sf-talus-slab" />
          <path d="M46 25.5 L54 24.5 L58 26.8 L54 28.8 L47 28.2 Z" className="sf-talus-slab-hi" />
          <ellipse cx="20" cy="29" rx="4.8" ry="2" className="sf-talus-pebble" />
          <path d="M13 29 Q15 24 18 21 M39 27.5 Q42 22 45 19.5" className="sf-grass-blade" />
        </g>
      );
    }

    if (v === 2) {
      // Variant 2: Sculpted East African rounded kopje boulders with overhanging shelter ledge & gravel apron
      return (
        <g transform={tf} opacity={op} className="sf-prop sf-cliff sf-kopje" data-cliff-variant="2">
          <ellipse cx="22" cy="25" rx="46" ry="12" className="sf-kopje-apron" />
          <ellipse cx="20" cy="23.5" rx="42" ry="9.8" className="sf-cast-shadow" />
          {/* Broad weathered basal granite dome */}
          <path
            d="M-12 24 L-12 -10 C-3 -14, 14 -13, 28 -7 C42 -1, 52 8, 54 18 C54 23, 44 27, 26 27 C10 27, -4 26, -12 24 Z"
            className="sf-cliff-wall"
          />
          {/* Sun-warmed upper granite shoulder */}
          <path
            d="M-12 -10 C-3 -14, 14 -13, 28 -7 C34 -4, 34 2, 20 3 C6 4, -5 1, -12 -3 Z"
            className="sf-cliff-top"
          />
          {/* Cool shaded overhang pocket on southeast flank */}
          <path
            d="M28 -7 C40 -2, 51 8, 54 18 C50 23, 40 25, 32 23 C30 14, 28 6, 20 3 C28 1, 29 -4, 28 -7 Z"
            className="sf-cliff-spire"
          />
          {/* Rounded perched granite boulder resting atop outcrop */}
          <path
            d="M-8 -5 C-7 -18, 5 -24, 19 -22 C31 -20, 36 -11, 31 -4 C21 0, 2 0, -8 -5 Z"
            className="sf-cliff-wall"
          />
          <path
            d="M-4 -12 C-2 -20, 7 -23, 19 -22 C26 -20, 28 -15, 22 -12 C12 -9, 2 -9, -4 -12 Z"
            className="sf-cliff-top"
          />
          {/* Low foreground warm basking step stone */}
          <path
            d="M-4 12 C2 7, 16 7, 25 12 C32 16, 31 23, 21 25 C9 26, -2 24, -6 20 Z"
            className="sf-cliff-wall"
          />
          <path d="M-2 11 C4 8.5, 14 8.5, 21 11.5" className="sf-cliff-rim" />
          {/* Gentle quartz strata & weathering seams */}
          <path d="M-2 -19 C8 -21, 18 -20, 25 -16 M-8 -6 C4 -10, 18 -9, 27 -6" className="sf-cliff-rim" />
          <path d="M18 3 C23 9, 25 16, 24 24 M37 4 C41 11, 42 17, 40 23 M8 14 C9 19, 8 23, 6 25" className="sf-cliff-crack" />
          {/* Soft ochre-olive lichen & granite scree apron */}
          <ellipse cx="11" cy="-16" rx="6.2" ry="2.1" transform="rotate(-7 11 -16)" className="sf-cliff-moss" />
          <ellipse cx="14" cy="0" rx="5.4" ry="1.9" transform="rotate(5 14 0)" className="sf-cliff-moss" />
          <ellipse cx="47" cy="22" rx="7.6" ry="3.8" className="sf-ford-stone" />
          <ellipse cx="36" cy="25.5" rx="5.6" ry="2.8" className="sf-ford-stone-alt" />
          <ellipse cx="55" cy="24.2" rx="4.2" ry="2.2" className="sf-ford-stone-alt" />
          <path d="M15 26 Q18 20 21 17 M33 25 Q36 19 39 16 M49 24 Q52 19 55 17" className="sf-grass-blade" />
          <path d="M17 26 Q19 21 22 19 M35 25 Q38 20 41 18" className="sf-grass-blade-light" />
        </g>
      );
    }

    if (v === 1) {
      // Variant 1: Low wide stratified East African granite kopje outcrop with jagged ledges & grass
      return (
        <g transform={tf} opacity={op} className="sf-prop sf-cliff sf-kopje" data-cliff-variant="1">
          <ellipse cx="22" cy="25" rx="46" ry="12" className="sf-kopje-apron" />
          <ellipse cx="20" cy="24" rx="44" ry="10.5" className="sf-cast-shadow" />
          {/* Broad stepped lower granite shelf extending from frame margin */}
          <path
            d="M-12 26 L-12 -14 L6 -18 L24 -12 L38 -4 L54 10 L58 20 L48 27 L24 29 L-12 26 Z"
            className="sf-cliff-wall"
          />
          {/* Sunlit upper horizontal bedding plane */}
          <path
            d="M-12 -14 L6 -18 L24 -12 L31 -5 L18 -1 L2 -2 L-12 -6 Z"
            className="sf-cliff-top"
          />
          {/* Angular shaded side facet for crisp geological volume */}
          <path
            d="M24 -12 L38 -4 L54 10 L58 20 L44 25 L32 22 L28 6 L18 -1 Z"
            className="sf-cliff-spire"
          />
          {/* Smaller foreground perched boulder */}
          <path
            d="M-8 6 L8 2 L24 7 L31 18 L26 26 L8 28 L-8 24 Z"
            className="sf-cliff-wall"
          />
          <path
            d="M-8 6 L8 2 L22 7 L14 12 L-1 11 Z"
            className="sf-cliff-top"
          />
          {/* Strata lines, diagonal fractures & warm sunlit rim edges */}
          <path d="M-8 -13 L6 -16 L22 -11 M-6 6 L8 3 L20 7" className="sf-cliff-rim" />
          <path d="M18 -1 L28 6 L31 22 M39 2 L46 14 L44 25 M8 12 L12 26 M-2 11 L0 23" className="sf-cliff-crack" />
          {/* Lichen patches, scree stones & dry savanna grass */}
          <ellipse cx="9" cy="-8" rx="6.5" ry="2.2" transform="rotate(-6 9 -8)" className="sf-cliff-moss" />
          <ellipse cx="42" cy="24" rx="8.5" ry="4.4" className="sf-ford-stone" />
          <ellipse cx="52" cy="21" rx="5.2" ry="2.8" className="sf-ford-stone-alt" />
          <ellipse cx="30" cy="27" rx="5.5" ry="2.6" className="sf-ford-stone" />
          <path d="M18 28 Q21 21 24 18 M34 26 Q37 19 41 16 M48 23 Q51 17 55 15" className="sf-grass-blade" />
          <path d="M20 28 Q22 22 25 20 M36 26 Q39 21 42 18" className="sf-grass-blade-light" />
        </g>
      );
    }

    // Variant 0: Low angled granite kopje tor with weathered stepped slabs & perched cap stone
    return (
      <g transform={tf} opacity={op} className="sf-prop sf-cliff sf-kopje" data-cliff-variant="0">
        <ellipse cx="21" cy="25" rx="44" ry="11.5" className="sf-kopje-apron" />
        <ellipse cx="19" cy="24" rx="42" ry="10.2" className="sf-cast-shadow" />
        {/* Wide angular base rock mass */}
        <path
          d="M-12 25 L-12 -6 L10 -12 L32 -8 L48 4 L53 18 L42 26 L16 28 L-12 25 Z"
          className="sf-cliff-wall"
        />
        {/* Sunlit upper base shelf */}
        <path
          d="M-12 -6 L10 -12 L32 -8 L38 -1 L20 3 L0 1 L-12 -2 Z"
          className="sf-cliff-top"
        />
        {/* Shaded southeast slab face */}
        <path
          d="M32 -8 L48 4 L53 18 L42 26 L30 23 L28 9 L20 3 Z"
          className="sf-cliff-spire"
        />
        {/* Iconic low flat-angled perched kopje slab */}
        <path
          d="M-6 -8 L4 -22 L20 -23 L31 -14 L27 -6 L10 -3 L-6 -8 Z"
          className="sf-cliff-wall"
        />
        <path
          d="M-2 -14 L5 -22 L20 -23 L28 -15 L15 -11 L1 -11 Z"
          className="sf-cliff-top"
        />
        {/* Crisp geological fracture lines & highlights */}
        <path d="M5 -21 L19 -22 L27 -15 M-6 -5 L10 -10 L30 -7" className="sf-cliff-rim" />
        <path d="M22 -14 L24 -7 M14 2 L16 26 M32 5 L38 15 L36 24 M4 10 L6 24" className="sf-cliff-crack" />
        {/* Sage lichen, base talus rocks & savanna tufts */}
        <ellipse cx="14" cy="-16" rx="5.8" ry="2" transform="rotate(-4 14 -16)" className="sf-cliff-moss" />
        <ellipse cx="22" cy="-2" rx="6.8" ry="2.2" transform="rotate(6 22 -2)" className="sf-cliff-moss" />
        <ellipse cx="46" cy="23" rx="8.8" ry="4.5" className="sf-ford-stone" />
        <ellipse cx="34" cy="27" rx="5.6" ry="3" className="sf-ford-stone-alt" />
        <path d="M16 28 Q19 21 22 17 M38 26 Q42 19 46 16 M43 26 Q46 20 50 18" className="sf-grass-blade" />
        <path d="M18 28 Q20 22 23 19 M40 26 Q43 21 47 18" className="sf-grass-blade-light" />
      </g>
    );
  }

  if (prop.kind === 'acacia') {
    const sways = prop.scale >= 0.82 && v !== 7 && v !== 8 && savannaShouldSway(prop.x, prop.y, 0.36);
    if (v === 1) {
      // Variant 1: Graceful leaning twin-forked savanna thorn acacia
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-acacia${lifeCls}`} {...stageAttrs}>
          <ellipse cx="6" cy="24" rx="32" ry="7" className="sf-cast-shadow" />
          <path d="M-11 24 Q-13 19 -16 16 M6 24 Q9 18 12 15" className="sf-grass-blade" />
          <path
            d="M-6 24 C-4 14, -1 5, 2 -4 L-12 -14 L-9.5 -16 L3 -8 L9 -18 L12 -17 L6 -4 C5 8, 5 18, 6 24 C2 22, -2 22, -6 24 Z"
            className="sf-trunk"
          />
          <path d="M-2 19 C0 10, 2 2, 4 -5" className="sf-trunk-crack" />
          {hasLifeTrack && (
            <path d="M-10 -15 L-24 -19 M-10 -15 L-17 -22 M10 -17 L24 -21 M10 -17 L18 -24" className="sf-dry-branch" />
          )}
          <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '2px -10px', ...savannaSwayVars(prop.x, prop.y, 7.8, 4.4) } : undefined}>
            <g className={hasLifeTrack ? 'sf-canopy' : undefined} style={hasLifeTrack ? { transformOrigin: '0px -16px' } : undefined}>
              <path d="M-28 -14 C-29 -20, -19 -24, -7 -21 C-1 -23, 5 -20, 4 -14 C-5 -11, -18 -11, -28 -14 Z" className="sf-leaf-dark" />
              <path d="M-24 -17 C-24 -22, -15 -25, -5 -22 C0 -23, 3 -20, 1 -16 C-7 -14, -17 -14, -24 -17 Z" className="sf-leaf-mid" />
              <ellipse cx="-11" cy="-21" rx="8.5" ry="2.8" className="sf-leaf-light" />
              <path d="M-4 -18 C-5 -25, 8 -29, 22 -26 C34 -26, 40 -20, 35 -14 C22 -11, 4 -12, -4 -18 Z" className="sf-leaf-dark" />
              <path d="M0 -21 C0 -27, 10 -30, 22 -27 C31 -27, 36 -21, 31 -17 C20 -14, 6 -15, 0 -21 Z" className="sf-leaf-mid" />
              <ellipse cx="14" cy="-25" rx="10.5" ry="3.2" className="sf-leaf-light" />
            </g>
          </g>
        </g>
      );
    }
    if (v === 2) {
      // Variant 2: Tall multi-tiered mature fever-tree acacia
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-acacia${lifeCls}`} {...stageAttrs}>
          <ellipse cx="3" cy="25" rx="34" ry="7.4" className="sf-cast-shadow" />
          <path d="M-12 24 Q-15 18 -18 15 M9 24 Q12 18 15 16" className="sf-grass-blade" />
          <path
            d="M-5 25 C-3 14, -2 2, -1 -10 L-16 -22 L-13.5 -24 L0 -14 L2 -26 L5 -26 L4 -12 L19 -20 L21 -17.5 L4 -6 C4 8, 5 18, 6.5 25 C2 23, -1 23, -5 25 Z"
            className="sf-trunk"
          />
          <path d="M-0.5 19 C0 8, 1 -4, 2 -14" className="sf-trunk-crack" />
          {hasLifeTrack && (
            <path d="M-14 -22 L-25 -26 M2 -24 L-8 -30 M4 -24 L13 -30 M19 -18 L30 -22" className="sf-dry-branch" />
          )}
          <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '0px -14px', ...savannaSwayVars(prop.x, prop.y, 8.0, 4.4) } : undefined}>
            <g className={hasLifeTrack ? 'sf-canopy' : undefined} style={hasLifeTrack ? { transformOrigin: '0px -22px' } : undefined}>
              <path d="M-32 -19 C-32 -25, -20 -28, -9 -24 C-3 -22, -4 -17, -14 -16 C-24 -15, -31 -16, -32 -19 Z" className="sf-leaf-dark" />
              <ellipse cx="-18" cy="-23" rx="10" ry="3.2" className="sf-leaf-mid" />
              <path d="M6 -16 C6 -22, 18 -25, 29 -22 C38 -22, 40 -16, 34 -12 C23 -10, 10 -12, 6 -16 Z" className="sf-leaf-dark" />
              <ellipse cx="22" cy="-19" rx="10.5" ry="3.4" className="sf-leaf-mid" />
              <path d="M-19 -28 C-19 -35, -3 -38, 11 -35 C22 -34, 25 -28, 19 -24 C6 -21, -13 -22, -19 -28 Z" className="sf-leaf-dark" />
              <path d="M-15 -30 C-14 -36, -1 -38, 11 -35 C19 -34, 21 -29, 15 -26 C4 -24, -11 -25, -15 -30 Z" className="sf-leaf-mid" />
              <ellipse cx="-2" cy="-34" rx="11" ry="3.4" className="sf-leaf-light" />
            </g>
          </g>
        </g>
      );
    }
    if (v === 3) {
      // Variant 3: Yellow-barked fever-tree acacia (Acacia xanthophloea) with subtle natural rubbed-bark marks & feathery crown
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-acacia sf-fever-acacia${lifeCls}`} {...stageAttrs} data-acacia-variant="3">
          <ellipse cx="3" cy="26" rx="35" ry="7.8" className="sf-cast-shadow" />
          <path d="M-12 25 Q-15 19 -18 16 M9 25 Q12 19 15 16" className="sf-grass-blade" />
          {/* Tall luminous sulphur-gold fever-tree trunk with high-forked limbs */}
          <path
            d="M-5.5 26 C-4 15, -2.5 3, -1.5 -9 L-17 -21 L-14.5 -23.5 L-0.5 -13.5 L1.5 -25.5 L4.5 -25.5 L4 -11.5 L19.5 -19.5 L21.5 -17 L4.5 -5.5 C4.5 7, 5.5 18, 7 26 C2.5 24, -1.5 24, -5.5 26 Z"
            className="sf-fever-trunk"
          />
          {/* Smooth papery yellow-ochre sunlit bark highlight & gentle striations */}
          <path d="M-2.2 21 C-1.4 11, -0.8 1, -0.2 -8" className="sf-fever-bark-hi" />
          <path d="M1.4 20 C1.6 10, 2 -1, 2.2 -10" className="sf-trunk-crack" />
          {/* Delicate natural elephant shoulder/bark rub mark (warm muted ochre-umber, non-aggressive) */}
          <ellipse cx="1.2" cy="8.5" rx="3.1" ry="5.6" transform="rotate(-5 1.2 8.5)" className="sf-bark-mark" />
          <path d="M-0.8 5.2 Q1.4 6.5 2.6 11.4 M-0.2 9.4 Q1.5 10.6 2.8 12.6" className="sf-bark-mark-hi" />
          {hasLifeTrack && (
            <path d="M-15 -21 L-26 -25 M1.5 -24 L-8 -30 M4 -24 L13 -30 M19 -17 L30 -21" className="sf-dry-branch" />
          )}
          <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '0px -14px', ...savannaSwayVars(prop.x, prop.y, 7.8, 4.2) } : undefined}>
            <g className={hasLifeTrack ? 'sf-canopy' : undefined} style={hasLifeTrack ? { transformOrigin: '0px -22px' } : undefined}>
              <path d="M-34 -18 C-34 -24, -22 -28, -10 -24 C-3 -22, -4 -17, -14 -15.5 C-25 -14.5, -33 -15.5, -34 -18 Z" className="sf-leaf-dark" />
              <ellipse cx="-19" cy="-22.5" rx="10.8" ry="3.4" className="sf-leaf-mid" />
              <path d="M6 -15.5 C6 -21.5, 19 -25, 31 -21.5 C40 -21.5, 42 -15.5, 35 -11.5 C24 -9.5, 10 -11.5, 6 -15.5 Z" className="sf-leaf-dark" />
              <ellipse cx="23" cy="-18.5" rx="11.2" ry="3.5" className="sf-leaf-mid" />
              <path d="M-21 -28 C-21 -35.5, -4 -39, 12 -35.5 C24 -34.5, 27 -28, 20 -24 C7 -21, -14 -22, -21 -28 Z" className="sf-leaf-dark" />
              <path d="M-16.5 -30.5 C-15.5 -36.5, -1.5 -38.5, 11.5 -35.5 C20 -34.5, 22 -29, 16 -26 C4.5 -24, -12 -25, -16.5 -30.5 Z" className="sf-leaf-mid" />
              <ellipse cx="-2.5" cy="-34.5" rx="12" ry="3.5" className="sf-leaf-light" />
              <ellipse cx="14" cy="-31" rx="7.2" ry="2.4" className="sf-leaf-light" />
              {/* Subtle tiny pale golden pompon blossoms typical of Acacia xanthophloea */}
              <circle cx="-16" cy="-23.5" r="1.45" className="sf-fever-blossom" />
              <circle cx="2.5" cy="-33.5" r="1.5" className="sf-fever-blossom" />
              <circle cx="21" cy="-19.5" r="1.35" className="sf-fever-blossom" />
            </g>
          </g>
        </g>
      );
    }
    if (v === 4) {
      // Variant 4: Twin-stemmed sheltering fever-tree grove (Acacia xanthophloea) with wide overlapping canopy & gentle bark rub
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-acacia sf-fever-acacia${lifeCls}`} {...stageAttrs} data-acacia-variant="4">
          <ellipse cx="2" cy="25.5" rx="38" ry="8.4" className="sf-cast-shadow" />
          <path d="M-16 25 Q-19 19 -22 16 M14 25 Q17 19 20 16" className="sf-grass-blade" />
          {/* Left leaning slender fever-tree trunk */}
          <path
            d="M-11 25 C-11 15, -10 5, -9 -6 L-21 -16 L-18.5 -18.5 L-7.5 -10 L-5 -18 L-2.5 -17.5 L-5.5 -5 C-5.5 7, -5 17, -4.5 25 C-7 23.5, -9 23.5, -11 25 Z"
            className="sf-fever-trunk"
          />
          <path d="M-8.2 20 C-8.2 11, -7.8 2, -7 -6" className="sf-fever-bark-hi" />
          {/* Right slightly broader fever-tree trunk with calm rubbed-bark scuff */}
          <path
            d="M3 25 C4 14, 5.5 4, 7 -7 L-3 -15.5 L-0.5 -18 L8.5 -11 L17 -19 L19.5 -16.5 L10 -5.5 C10 7, 11 17, 12.5 25 C9 23.5, 6 23.5, 3 25 Z"
            className="sf-fever-trunk"
          />
          <path d="M6.4 20 C7 11, 7.8 2, 8.6 -6" className="sf-fever-bark-hi" />
          <ellipse cx="8.4" cy="10.5" rx="2.9" ry="5" transform="rotate(6 8.4 10.5)" className="sf-bark-mark" />
          <path d="M6.8 7.5 Q8.6 9 9.6 13" className="sf-bark-mark-hi" />
          {hasLifeTrack && (
            <path d="M-19 -16 L-29 -20 M-4 -17 L-12 -23 M17 -17 L28 -21" className="sf-dry-branch" />
          )}
          <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '0px -12px', ...savannaSwayVars(prop.x, prop.y, 8.0, 4.0) } : undefined}>
            <g className={hasLifeTrack ? 'sf-canopy' : undefined} style={hasLifeTrack ? { transformOrigin: '0px -18px' } : undefined}>
              <path d="M-38 -15 C-39 -22, -26 -27, -11 -24 C-3 -25, 4 -21, 2 -15 C-10 -12, -26 -12, -38 -15 Z" className="sf-leaf-dark" />
              <path d="M-33 -18 C-33 -23.5, -22 -27, -10 -24.5 C-3 -25, 1 -21.5, -1 -17.5 C-12 -15, -24 -15, -33 -18 Z" className="sf-leaf-mid" />
              <ellipse cx="-17" cy="-22.5" rx="10.5" ry="3.2" className="sf-leaf-light" />
              <path d="M-7 -20 C-8 -27, 8 -32, 23 -28.5 C36 -28.5, 42 -22, 36 -16 C23 -13, 3 -14, -7 -20 Z" className="sf-leaf-dark" />
              <path d="M-2 -22.5 C-2 -28.5, 10 -32, 23 -29 C33 -29, 37 -23, 32 -18.5 C20 -16, 5 -17, -2 -22.5 Z" className="sf-leaf-mid" />
              <ellipse cx="14.5" cy="-27" rx="11.5" ry="3.5" className="sf-leaf-light" />
              <circle cx="-13" cy="-21.5" r="1.4" className="sf-fever-blossom" />
              <circle cx="11" cy="-26.5" r="1.45" className="sf-fever-blossom" />
              <circle cx="24" cy="-22" r="1.35" className="sf-fever-blossom" />
            </g>
          </g>
        </g>
      );
    }
    if (v === 5) {
      // Variant 5: Ancient broad-crowned gnarled savanna acacia (Zone 6 quiet clearing) with weathered bark, sage lichen & full living canopy
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-acacia sf-old-acacia${lifeCls}`} {...stageAttrs} data-acacia-variant="5">
          <ellipse cx="3" cy="25.5" rx="40" ry="8.8" className="sf-cast-shadow" />
          {/* Quiet fallen twig & dry blades at the weathered roots */}
          <path d="M-19 25 Q-22 20 -25 18 M15 25 Q18 20 21 17" className="sf-grass-blade" />
          <path d="M-15 26.5 Q-6 24.5 2 26.8 M-5 25.5 L-1 23.2" className="sf-fallen-twig" />
          {/* Broad ancient weathered trunk with root flare & wide gnarled limbs */}
          <path
            d="M-9.5 25.5 C-7.5 16, -5.5 6, -4.2 -4 L-23 -15.5 L-20.5 -18.5 L-3 -9.5 L-1.5 -19.5 L2.5 -19.5 L3.2 -9 L23.5 -16.5 L25.5 -13.5 L6.5 -2 C7 8, 8.5 18, 11 25.5 C5 23.2, -3 23.2, -9.5 25.5 Z"
            className="sf-old-trunk"
          />
          {/* Deeply furrowed aged bark lines & subtle sunlit ridge + pale sage lichen patch */}
          <path d="M-4.5 21 C-3.2 12, -2.2 3, -1.6 -5 M2.2 21 C2.6 11, 2.8 2, 2.4 -6" className="sf-trunk-crack" />
          <path d="M-1.2 19 C-0.8 10, -0.4 1, 0.2 -6" className="sf-old-bark-hi" />
          <ellipse cx="-2.4" cy="11.5" rx="2.4" ry="3.8" transform="rotate(-8 -2.4 11.5)" className="sf-bark-lichen" />
          <ellipse cx="4.2" cy="4.2" rx="1.9" ry="2.8" transform="rotate(10 4.2 4.2)" className="sf-bark-lichen" />
          {hasLifeTrack && (
            <path d="M-21 -16 L-33 -20 M-1 -19 L-10 -25 M3 -19 L12 -25 M23 -14 L34 -18" className="sf-dry-branch" />
          )}
          <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '0px -12px', ...savannaSwayVars(prop.x, prop.y, 8.2, 4.0) } : undefined}>
            <g className={hasLifeTrack ? 'sf-canopy' : undefined} style={hasLifeTrack ? { transformOrigin: '0px -18px' } : undefined}>
              {/* Wide calm multi-tiered umbrella crown */}
              <path
                d="M-43 -13.5 C-44 -21, -29 -27, -12 -24.5 C-3 -32, 16 -31, 25 -24 C39 -25, 46 -18.5, 41 -12.5 C27 -9, -28 -9, -43 -13.5 Z"
                className="sf-leaf-dark"
              />
              <path
                d="M-37 -17.5 C-38 -24.5, -22 -28.5, -7 -25.5 C2 -33, 19 -32, 28 -25 C38 -25, 42 -18.5, 35 -14.5 C20 -12, -21 -12, -37 -17.5 Z"
                className="sf-leaf-mid"
              />
              <ellipse cx="-18" cy="-22.5" rx="12.5" ry="3.8" className="sf-leaf-light" />
              <ellipse cx="8" cy="-26" rx="14" ry="4.2" className="sf-leaf-light" />
              <ellipse cx="26" cy="-20.5" rx="8.2" ry="2.9" className="sf-leaf-light" />
              <path d="M-26 -19 Q-17 -22 -9 -19 M2 -22 Q11 -25 20 -22" className="sf-leaf-vein" />
            </g>
          </g>
        </g>
      );
    }
    if (v === 6) {
      // Variant 6: Aged leaning twin-limbed acacia with quiet shaded clearing floor & scattered fallen leaves
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-acacia sf-old-acacia${lifeCls}`} {...stageAttrs} data-acacia-variant="6">
          <ellipse cx="4" cy="25.5" rx="38" ry="8.4" className="sf-cast-shadow" />
          <path d="M-14 25 Q-17 19 -20 16 M12 25 Q15 19 18 17" className="sf-grass-blade" />
          {/* Scattered fallen dry leaflets near base */}
          <ellipse cx="-10" cy="26.5" rx="2.2" ry="1" transform="rotate(-18 -10 26.5)" className="sf-leaf-litter" />
          <ellipse cx="8.5" cy="27.2" rx="2" ry="0.95" transform="rotate(14 8.5 27.2)" className="sf-leaf-litter" />
          <ellipse cx="14.5" cy="25.4" rx="1.7" ry="0.85" transform="rotate(-10 14.5 25.4)" className="sf-leaf-litter-hi" />
          {/* Leaning weathered twin-forked old trunk */}
          <path
            d="M-8 25.5 C-6 15, -3 5, 0 -5 L-18 -17 L-15.5 -19.5 L1.5 -10 L11 -22 L14.5 -20.5 L6.5 -4.5 C6 8, 7 18, 9 25.5 C3.5 23.5, -2.5 23.5, -8 25.5 Z"
            className="sf-old-trunk"
          />
          <path d="M-2.5 20 C-0.5 11, 1.5 2, 3.5 -6 M3 19 C3.2 10, 3.8 2, 4.5 -5" className="sf-trunk-crack" />
          <path d="M-0.2 18 C1.2 9, 2.8 1, 4.4 -6" className="sf-old-bark-hi" />
          <ellipse cx="2.5" cy="11" rx="2.3" ry="3.6" transform="rotate(8 2.5 11)" className="sf-bark-lichen" />
          {hasLifeTrack && (
            <path d="M-16 -17 L-28 -21 M12 -21 L25 -25 M12 -21 L20 -28" className="sf-dry-branch" />
          )}
          <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '2px -12px', ...savannaSwayVars(prop.x, prop.y, 8.0, 4.0) } : undefined}>
            <g className={hasLifeTrack ? 'sf-canopy' : undefined} style={hasLifeTrack ? { transformOrigin: '0px -18px' } : undefined}>
              <path d="M-34 -16 C-35 -22.5, -23 -27, -9 -23.5 C-2 -25.5, 5 -22, 4 -16 C-6 -12.5, -22 -12.5, -34 -16 Z" className="sf-leaf-dark" />
              <path d="M-29 -19 C-29 -24.5, -19 -27.5, -7 -24.5 C-1 -25.5, 2 -22, 0 -18 C-9 -15.5, -21 -15.5, -29 -19 Z" className="sf-leaf-mid" />
              <ellipse cx="-14" cy="-23" rx="9.5" ry="3" className="sf-leaf-light" />
              <path d="M-6 -20.5 C-7 -28, 8 -33, 24 -29.5 C37 -29.5, 43 -22.5, 37 -16.5 C23 -13, 3 -14.5, -6 -20.5 Z" className="sf-leaf-dark" />
              <path d="M-1 -23.5 C-1 -29.5, 11 -33, 24 -30 C34 -30, 39 -23.5, 33 -19 C21 -16.5, 6 -17.5, -1 -23.5 Z" className="sf-leaf-mid" />
              <ellipse cx="15.5" cy="-27.5" rx="11.5" ry="3.4" className="sf-leaf-light" />
              <path d="M5 -24 Q14 -27 22 -24" className="sf-leaf-vein" />
            </g>
          </g>
        </g>
      );
    }
    if (v === 7) {
      // Variant 7: Old charred savanna tree trunk/snag with weathered ash fissures & fresh young green regrowth (Zone 8)
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-acacia sf-charred-tree${lifeCls}`} {...stageAttrs} data-acacia-variant="7">
          <ellipse cx="2" cy="25.5" rx="30" ry="7.2" className="sf-cast-shadow" />
          <ellipse cx="0" cy="24.5" rx="22" ry="5.6" className="sf-ash-apron" />
          {/* Tall weathered charred standing trunk with broken lightning/fire snag fork */}
          <path
            d="M-8.5 25 C-6.8 16, -5.2 6, -4.5 -5 L-16 -14.5 L-14.2 -17.5 L-3.8 -10.5 L-5.2 -24 L-2.6 -27.5 L-0.4 -24.5 L1.5 -29.5 L3.8 -25.8 L3.2 -11 L13.5 -18.5 L15.8 -15.8 L4.6 -5.5 C5 6, 6.4 16, 8.8 25 C3.5 23, -3 23, -8.5 25 Z"
            className="sf-charred-trunk"
          />
          {/* Deeply charred bark fissures & warm grey wood-ash ridge highlight */}
          <path d="M-4.6 21 C-3.2 12, -2.5 3, -2 -7 M2.2 20 C2.6 11, 2.8 2, 2.2 -8 M-1 -13 L-1.8 -22" className="sf-charred-crack" />
          <path d="M-2.2 18 C-1.6 10, -1.2 2, -0.8 -6 M4.5 -7 L12.2 -15.2" className="sf-charred-ash" />
          {/* Small dry charred side spur */}
          <path d="M-12.5 -14 L-19.5 -17.5 M-9.5 -12 L-13.5 -9.5" className="sf-charred-crack" />
          {/* Fresh young green regrowth emerging from the weathered trunk & basal root crown */}
          <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '10px -8px', ...savannaSwayVars(prop.x, prop.y, 5.4, 2.8) } : undefined}>
            {/* Upper lateral living green shoot on the charred side branch */}
            <path d="M9 -13.5 Q16.5 -17 21.5 -22.5 M13.5 -16 Q18.5 -15.5 22.5 -13" className="sf-regrowth-stem" />
            <ellipse cx="16.2" cy="-18.6" rx="4.2" ry="2.2" transform="rotate(-24 16.2 -18.6)" className="sf-regrowth-dark" />
            <ellipse cx="21.5" cy="-22.6" rx="4.4" ry="2.3" transform="rotate(-38 21.5 -22.6)" className="sf-regrowth-light" />
            <ellipse cx="21.8" cy="-12.8" rx="3.8" ry="1.9" transform="rotate(14 21.8 -12.8)" className="sf-regrowth-mid" />
            <ellipse cx="12.5" cy="-15.6" rx="3.2" ry="1.6" transform="rotate(-14 12.5 -15.6)" className="sf-regrowth-light" />
            {/* Mid-trunk sprouting twig */}
            <path d="M-4.2 3 Q-10.5 -0.5 -14.5 -5.5" className="sf-regrowth-stem" />
            <ellipse cx="-11.4" cy="-2.4" rx="3.6" ry="1.8" transform="rotate(28 -11.4 -2.4)" className="sf-regrowth-mid" />
            <ellipse cx="-14.6" cy="-5.8" rx="3.2" ry="1.7" transform="rotate(42 -14.6 -5.8)" className="sf-regrowth-light" />
          </g>
          {/* Vibrant basal young green regrowth cluster & grass blades hugging charred roots */}
          <path d="M-10.5 24 Q-15 16.5 -18.5 12 M-7 24 Q-9.5 15 -11 10.5 M8.5 24 Q13 17 17.5 13 M5.5 24 Q9 16 11.5 11.5" className="sf-regrowth-stem" />
          <ellipse cx="-15.5" cy="14.2" rx="4.1" ry="2.1" transform="rotate(32 -15.5 14.2)" className="sf-regrowth-dark" />
          <ellipse cx="-11.2" cy="10.8" rx="3.6" ry="1.8" transform="rotate(18 -11.2 10.8)" className="sf-regrowth-light" />
          <ellipse cx="14.8" cy="14.8" rx="4" ry="2" transform="rotate(-28 14.8 14.8)" className="sf-regrowth-mid" />
          <ellipse cx="11.2" cy="11.2" rx="3.4" ry="1.7" transform="rotate(-18 11.2 11.2)" className="sf-regrowth-light" />
          <path d="M-18.5 25 Q-21 20 -24 17.5 M16.5 25 Q19.5 20 22.5 17.5" className="sf-moist-light" />
        </g>
      );
    }
    if (v === 8) {
      // Variant 8: Shorter splintered charred stump/snag with curling fresh emerald-olive regrowth & basal tuft (Zone 8)
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-acacia sf-charred-tree sf-charred-snag${lifeCls}`} {...stageAttrs} data-acacia-variant="8">
          <ellipse cx="2" cy="22.5" rx="27" ry="6.6" className="sf-cast-shadow" />
          <ellipse cx="0" cy="21.5" rx="20.5" ry="5.4" className="sf-ash-apron" />
          {/* Broad weathered charred stump with jagged broken crown */}
          <path
            d="M-10.5 22 C-9 14, -7.8 5, -7 -6 L-12 -11 L-9.5 -13.5 L-4.5 -8.5 L-3.8 -15.5 L-0.5 -12 L2.5 -17.5 L5.2 -12.5 L6.2 -7 C6.5 4, 8 13, 10.8 22 C4.5 20, -3.5 20, -10.5 22 Z"
            className="sf-charred-trunk"
          />
          <path d="M-5.2 18.5 C-4.4 10, -3.6 2, -3.2 -6 M2.5 18.5 C3 10, 3.2 1, 2.8 -7" className="sf-charred-crack" />
          <path d="M-1.5 16 C-1 8, -0.8 0, -0.4 -8 M-8.5 -11.5 L-5.2 -8.2" className="sf-charred-ash" />
          {/* Fresh young green sapling & shoots sprouting directly beside and across the old snag */}
          <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '6px 14px', ...savannaSwayVars(prop.x, prop.y, 5.2, 2.6) } : undefined}>
            <path d="M4.5 16 Q10.5 6 13.5 -3 M7.8 7 Q14.5 3.5 18.5 1.5 M10.2 1 Q14.5 -3 17.8 -7.5" className="sf-regrowth-stem" />
            <ellipse cx="13.8" cy="-4.5" rx="4.2" ry="2.2" transform="rotate(-32 13.8 -4.5)" className="sf-regrowth-light" />
            <ellipse cx="17.8" cy="-7.6" rx="3.4" ry="1.8" transform="rotate(-24 17.8 -7.6)" className="sf-regrowth-mid" />
            <ellipse cx="18.2" cy="1.8" rx="4.1" ry="2" transform="rotate(-12 18.2 1.8)" className="sf-regrowth-dark" />
            <ellipse cx="9.2" cy="4.2" rx="3.3" ry="1.6" transform="rotate(-38 9.2 4.2)" className="sf-regrowth-light" />
          </g>
          {/* Low basal regrowth leaves on opposite flank + fresh plain grass */}
          <path d="M-8.5 21 Q-13.5 13 -16.8 9 M-5.5 21 Q-7.8 14.5 -8.8 10.5" className="sf-regrowth-stem" />
          <ellipse cx="-14.2" cy="11.2" rx="3.8" ry="1.9" transform="rotate(30 -14.2 11.2)" className="sf-regrowth-mid" />
          <ellipse cx="-9.2" cy="10.2" rx="3.2" ry="1.6" transform="rotate(14 -9.2 10.2)" className="sf-regrowth-light" />
          <path d="M-19 22 Q-21.5 17.5 -24 15 M15 22 Q18 17.5 21 15" className="sf-moist-light" />
          <circle cx="17.6" cy="-7.4" r="1.2" className="sf-life-flower cream" />
        </g>
      );
    }
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-acacia${lifeCls}`} {...stageAttrs}>
        {/* Ground cast shadow shifted slightly southeast matching upper-left sun */}
        <ellipse cx="4" cy="24.5" rx="35" ry="7.8" className="sf-cast-shadow" />
        {lush && (
          <g className="sf-life-under">
            <path d="M-16 24 Q-19 18 -22 15 M-12 24 Q-13 18 -14 14 M11 24 Q14 18 17 15 M15 24 Q19 19 22 17" className="sf-life-blade" />
          </g>
        )}
        {/* Delicate base savanna grass hugging trunk roots */}
        <path d="M-10 24 Q-12 19 -14 16 M8 24 Q10 19 13 17" className="sf-grass-blade" />
        {/* Graceful slightly sweeping forked umbrella acacia trunk */}
        <path
          d="M-5.5 24 C-4 14, -2.5 5, -1.5 -3 L-18 -13.5 L-15.5 -16 L-1 -7 L0.5 -17.5 L3.5 -17.5 L3 -6.5 L19.5 -13 L21.5 -10.5 L3.5 0 C4.5 10, 6 18, 7.5 24 C2.5 22, -1.5 22, -5.5 24 Z"
          className="sf-trunk"
        />
        <path d="M-1 19 C-0.5 10, 0 2, 0.5 -4" className="sf-trunk-crack" />
        {hasLifeTrack && (
          <path
            d="M-15 -14 L-28 -17 M-15 -14 L-21 -21 M-24 -16 L-32 -14 M0 -16 L-9 -22 M3 -16 L12 -22 M19 -11 L30 -16 M19 -11 L25 -19 M27 -15 L35 -13"
            className="sf-dry-branch"
          />
        )}
        {/* Airy multi-tiered flat umbrella canopy (shadow underside -> mid olive -> sunlit crest) */}
        <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '0px -10px', ...savannaSwayVars(prop.x, prop.y, 7.8, 4.4) } : undefined}>
          <g className={hasLifeTrack ? 'sf-canopy' : undefined} style={hasLifeTrack ? { transformOrigin: '0px -16px' } : undefined}>
            <path
              d="M-39 -12 C-40 -19, -27 -24, -12 -22 C-4 -29, 13 -28, 22 -22 C35 -23, 42 -17, 38 -11 C25 -8, -26 -8, -39 -12 Z"
              className="sf-leaf-dark"
            />
            <path
              d="M-34 -16 C-35 -23, -20 -27, -7 -24 C2 -31, 18 -30, 26 -23 C36 -23, 39 -17, 33 -13 C18 -11, -19 -11, -34 -16 Z"
              className="sf-leaf-mid"
            />
            <ellipse cx="-16" cy="-21" rx="11.5" ry="3.8" className="sf-leaf-light" />
            <ellipse cx="7" cy="-24" rx="13" ry="4.2" className="sf-leaf-light" />
            <ellipse cx="24" cy="-19" rx="7.5" ry="2.8" className="sf-leaf-light" />
            <path d="M-23 -18 Q-15 -21 -8 -18 M1 -20 Q10 -23 18 -20" className="sf-leaf-vein" />
            {hasLifeTrack && (
              <g className="sf-bloom-accent">
                <circle cx="-18" cy="-19.5" r="1.6" className="sf-life-flower cream" />
                <circle cx="-4" cy="-24.5" r="1.5" className="sf-life-flower gold" />
                <circle cx="15" cy="-21.5" r="1.6" className="sf-life-flower cream" />
              </g>
            )}
          </g>
        </g>
      </g>
    );
  }

  if (prop.kind === 'baobab') {
    const sways = prop.scale >= 0.82 && savannaShouldSway(prop.x, prop.y, 0.38);
    if (v === 1) {
      // Variant 1: Broad squat ancient gnarled baobab with wide sweeping crown
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-baobab${lifeCls}`} {...stageAttrs}>
          <ellipse cx="4" cy="27" rx="36" ry="8.5" className="sf-cast-shadow" />
          <path
            d="M-25 27 C-20 19, -17 8, -14 -6 C-20 -12, -26 -14, -29 -17 L-25 -20 L-12 -11 C-9 -17, -6 -21, -3 -24 L2 -24 C5 -20, 8 -14, 10 -10 L25 -19 L28 -15 C20 -10, 14 -7, 13 -4 C16 8, 21 19, 24 27 C13 24, 5 26, 0 25 C-7 26, -15 24, -25 27 Z"
            className="sf-baobab-trunk"
          />
          <path d="M-12 22 C-12 10, -10 0, -7 -8 M1 21 C1 9, 1 -2, 2 -11 M12 21 C11 10, 9 0, 7 -7" className="sf-trunk-crack" />
          <path d="M-14 13 C-14 4, -12 -3, -9 -9" className="sf-baobab-hi" />
          <path d="M-27 27 Q-29 21 -31 18 M25 27 Q28 21 31 18" className="sf-grass-blade" />
          {hasLifeTrack && (
            <path d="M-25 -17 L-34 -22 M-22 -18 L-24 -25 M-2 -22 L-10 -28 M24 -16 L32 -20" className="sf-dry-branch" />
          )}
          <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '0px -15px', ...savannaSwayVars(prop.x, prop.y, 8.2, 4.2) } : undefined}>
            <g transform="translate(-24, -18)"><g className={hasLifeTrack ? 'sf-canopy' : undefined}><ellipse cx="0" cy="1.8" rx="13" ry="6.2" className="sf-leaf-dark" /><ellipse cx="-1" cy="-0.4" rx="10.8" ry="4.8" className="sf-leaf-mid" /><ellipse cx="-2.8" cy="-2" rx="6" ry="2.5" className="sf-leaf-light" /></g></g>
            <g transform="translate(24, -17)"><g className={hasLifeTrack ? 'sf-canopy' : undefined}><ellipse cx="0" cy="1.8" rx="12.5" ry="6" className="sf-leaf-dark" /><ellipse cx="1" cy="-0.4" rx="10.2" ry="4.6" className="sf-leaf-mid" /><ellipse cx="0" cy="-2" rx="5.6" ry="2.4" className="sf-leaf-light" /></g></g>
            <g transform="translate(-1, -25)"><g className={hasLifeTrack ? 'sf-canopy' : undefined}><ellipse cx="0" cy="1.8" rx="17" ry="7.4" className="sf-leaf-dark" /><ellipse cx="0" cy="-0.6" rx="14.5" ry="5.8" className="sf-leaf-mid" /><ellipse cx="-3" cy="-2.8" rx="8" ry="3.1" className="sf-leaf-light" /></g></g>
          </g>
        </g>
      );
    }
    if (v === 2) {
      // Variant 2: Taller slender young baobab with asymmetric tuft pads
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-baobab${lifeCls}`} {...stageAttrs}>
          <ellipse cx="2" cy="29" rx="22" ry="6.2" className="sf-cast-shadow" />
          <path
            d="M-12 29 C-10 18, -8 4, -7 -16 C-12 -22, -16 -24, -18 -27 L-15 -29 L-6 -20 C-4 -26, -2 -30, 0 -33 L3 -33 C4 -27, 5 -22, 6 -19 L16 -26 L18 -23 C12 -18, 8 -16, 7 -13 C8 4, 11 18, 13 29 C6 27, 2 28, -1 27.5 C-5 28, -8 27, -12 29 Z"
            className="sf-baobab-trunk"
          />
          <path d="M-4 24 C-4 10, -3 -4, -2 -16 M4 23 C4 10, 3 -4, 3 -15" className="sf-trunk-crack" />
          <path d="M-6 14 C-6 2, -5 -8, -4 -16" className="sf-baobab-hi" />
          <path d="M-14 29 Q-16 23 -18 20 M14 29 Q16 23 19 20" className="sf-grass-blade" />
          {hasLifeTrack && (
            <path d="M-15 -27 L-22 -32 M0 -31 L-6 -37 M16 -24 L23 -28" className="sf-dry-branch" />
          )}
          <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '0px -22px', ...savannaSwayVars(prop.x, prop.y, 8.2, 4.0) } : undefined}>
            <g transform="translate(-14, -27)"><g className={hasLifeTrack ? 'sf-canopy' : undefined}><ellipse cx="0" cy="1.6" rx="9.5" ry="4.8" className="sf-leaf-dark" /><ellipse cx="-1" cy="-0.4" rx="7.8" ry="3.8" className="sf-leaf-mid" /><ellipse cx="-2" cy="-1.8" rx="4.2" ry="2" className="sf-leaf-light" /></g></g>
            <g transform="translate(15, -25)"><g className={hasLifeTrack ? 'sf-canopy' : undefined}><ellipse cx="0" cy="1.6" rx="9" ry="4.6" className="sf-leaf-dark" /><ellipse cx="1" cy="-0.4" rx="7.2" ry="3.6" className="sf-leaf-mid" /><ellipse cx="0" cy="-1.8" rx="3.8" ry="1.9" className="sf-leaf-light" /></g></g>
            <g transform="translate(1, -34)"><g className={hasLifeTrack ? 'sf-canopy' : undefined}><ellipse cx="0" cy="1.8" rx="12.5" ry="6" className="sf-leaf-dark" /><ellipse cx="0" cy="-0.4" rx="10.2" ry="4.8" className="sf-leaf-mid" /><ellipse cx="-2" cy="-2.2" rx="5.8" ry="2.5" className="sf-leaf-light" /></g></g>
          </g>
        </g>
      );
    }
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-baobab${lifeCls}`} {...stageAttrs}>
        <ellipse cx="3" cy="28.5" rx="30" ry="7.8" className="sf-cast-shadow" />
        {lush && (
          <g className="sf-life-under">
            <path d="M-20 28 Q-23 22 -26 19 M-17 28 Q-18 22 -19 18 M17 28 Q20 22 23 19 M20 28 Q23 23 25 21" className="sf-life-blade" />
          </g>
        )}
        {/* Sculpted bottle-shaped baobab trunk with fluted buttress roots & gnarly limbs */}
        <path
          d="M-19 28 C-16 20, -13 10, -10.5 -8 C-14 -14, -20 -18, -22 -20 L-18 -23 L-8 -13 C-6 -19, -3 -24, -1 -27 L3 -27 C5 -22, 6 -16, 7 -13 L20 -22 L23 -19 C17 -14, 12 -11, 10 -7 C12 10, 16 20, 18.5 28 C10 25, 4 27, 0 26 C-5 27, -11 25, -19 28 Z"
          className="sf-baobab-trunk"
        />
        <path d="M-8 23 C-9 12, -7 2, -5 -7 M0 21 C0 10, 0 0, 1 -10 M8 22 C8 11, 6 2, 4 -7" className="sf-trunk-crack" />
        <path d="M-10.5 14 C-11 4, -8.5 -5, -6 -10" className="sf-baobab-hi" />
        {/* Tiny savanna grass blades hugging root flares */}
        <path d="M-21 28 Q-23 23 -25 20 M19 28 Q21 23 24 20" className="sf-grass-blade" />
        {hasLifeTrack && (
          <path
            d="M-19 -21 L-26 -25 M-17 -22 L-20 -28 M-1 -26 L-8 -32 M2 -26 L9 -32 M19 -20 L27 -24 M18 -20 L22 -27"
            className="sf-dry-branch"
          />
        )}
        {/* Airy rounded baobab foliage pads capping the splayed branches */}
        <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '0px -18px', ...savannaSwayVars(prop.x, prop.y, 8.4, 4.0) } : undefined}>
          <g transform="translate(-18, -21)">
            <g className={hasLifeTrack ? 'sf-canopy' : undefined}>
              <ellipse cx="0" cy="1.8" rx="11.5" ry="6" className="sf-leaf-dark" />
              <ellipse cx="-1" cy="-0.5" rx="9.5" ry="4.8" className="sf-leaf-mid" />
              <ellipse cx="-2.5" cy="-2.2" rx="5.2" ry="2.6" className="sf-leaf-light" />
            </g>
          </g>
          <g transform="translate(18, -20)">
            <g className={hasLifeTrack ? 'sf-canopy' : undefined}>
              <ellipse cx="0" cy="1.8" rx="11.5" ry="6" className="sf-leaf-dark" />
              <ellipse cx="1" cy="-0.5" rx="9.5" ry="4.8" className="sf-leaf-mid" />
              <ellipse cx="0" cy="-2.2" rx="5.2" ry="2.6" className="sf-leaf-light" />
            </g>
          </g>
          <g transform="translate(1, -29)">
            <g className={hasLifeTrack ? 'sf-canopy' : undefined}>
              <ellipse cx="0" cy="1.8" rx="14.5" ry="7" className="sf-leaf-dark" />
              <ellipse cx="0" cy="-0.5" rx="12.2" ry="5.6" className="sf-leaf-mid" />
              <ellipse cx="-2.5" cy="-2.8" rx="6.8" ry="3" className="sf-leaf-light" />
              {hasLifeTrack && (
                <g className="sf-bloom-accent">
                  <circle cx="-5" cy="-1.5" r="1.7" className="sf-life-flower cream" />
                  <circle cx="5" cy="-0.5" r="1.5" className="sf-life-flower cream" />
                </g>
              )}
            </g>
          </g>
        </g>
      </g>
    );
  }

  if (prop.kind === 'lizardRock') {
    if (v === 1) {
      // Variant 1: Flat stratified sun-warmed granite rock slab embedded into dry clay
      return (
        <g transform={tf} opacity={op} className="sf-prop sf-lizard sf-granite-slab" data-slab-variant="1">
          <ellipse cx="2" cy="7.5" rx="26" ry="5.8" className="sf-cast-shadow" />
          {/* Lower wide embedded rock shelf */}
          <path d="M-24 6.5 C-25 1, -15 -4.5, 1 -4 C16 -3.5, 26 1.5, 23 7 C11 8.8, -12 8.8, -24 6.5 Z" className="sf-cliff-wall" />
          {/* Sun-warmed upper slab plate */}
          <path d="M-19 2.5 C-18 -3, -7 -7, 5 -6 C16 -5, 21 -1, 18 3 C7 4.6, -9 4.5, -19 2.5 Z" className="sf-cliff-top" />
          <path d="M-12 -3.4 C-4 -5.4, 6 -5, 14 -2.2" className="sf-cliff-rim" />
          <path d="M-3 -5 L1 2 M9 -3 L13 3.5" className="sf-cliff-crack" />
          <ellipse cx="-14" cy="-0.6" rx="4.2" ry="1.4" transform="rotate(-5 -14 -0.6)" className="sf-cliff-moss" />
          <ellipse cx="20" cy="6.6" rx="5.2" ry="2.4" className="sf-ford-stone-alt" />
          <path d="M-24 7 Q-26 2 -28 -1 M-20 7 Q-21 3 -23 1 M21 6.5 Q24 2 26 -0.5" className="sf-grass-blade" />
          <path d="M-22 7 Q-23 3 -25 1" className="sf-grass-blade-light" />
        </g>
      );
    }
    return (
      <g transform={tf} opacity={op} className="sf-prop sf-lizard">
        <ellipse cx="2" cy="8.5" rx="23" ry="5.6" className="sf-cast-shadow" />
        {/* Natural rounded weathered sandstone slab + side pebble */}
        <path d="M-21 7 C-22 -1, -12 -6.5, 2 -5.5 C15 -4.5, 22 1, 19 7 Z" className="sf-ford-stone" />
        <path d="M-13 -2.2 C-5 -4.8, 5 -4.2, 12.5 -1.6" className="sf-stone-hi" />
        <ellipse cx="-18" cy="6.5" rx="5" ry="2.8" className="sf-ford-stone-alt" />
        <path d="M-22 7 Q-24 2 -26 0 M18 7 Q21 2 23 -1" className="sf-grass-blade" />
        {/* Basking agama lizard perched cleanly on the sunlit rock */}
        <g transform="translate(-1, -5)">
          <path d="M7 1 Q16 0 21 -4" className="sf-lizard-tail" />
          <path d="M-4 1 L-7 4 M4 1 L7 4 M-6 -1 L-9 -3 M3 -1 L6 -3" className="sf-lizard-limbs" />
          <path
            d="M-10 -1 C-12 -3.5, -8 -5.5, -4 -3.5 C0 -2, 5 -1, 8 1 C5 2.8, -2 2.5, -6 1 C-8 0.5, -10 0.5, -10 -1 Z"
            className="sf-lizard-body"
          />
          <circle cx="-8.2" cy="-2.2" r="0.9" fill="#2a190f" />
          <circle cx="-1" cy="-0.4" r="0.9" className="sf-lizard-spot" />
          <circle cx="2.2" cy="0.3" r="0.8" className="sf-lizard-spot" />
        </g>
      </g>
    );
  }

  if (prop.kind === 'scrubBush') {
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-scrub${lifeCls}`} {...stageAttrs}>
        <ellipse cx="2" cy="9.2" rx={v === 2 ? 22 : v === 1 ? 17 : 19} ry="4.8" className="sf-cast-shadow" />
        {hasLifeTrack && (
          <path
            d={
              v === 1
                ? 'M0 7 L-2 -2 M-1 3 Q-7 -2 -10 -8 M1 2 Q7 -2 10 -7 M-1 -1 L-4 -12 M1 -1 L5 -11'
                : v === 2
                  ? 'M0 7 L0 0 M-2 5 Q-10 2 -16 -3 M2 5 Q10 2 16 -3 M-1 2 Q-6 -3 -10 -6 M1 2 Q6 -3 10 -6'
                  : 'M0 7 L-1 -3 M-1 3 Q-8 -1 -12 -6 M1 3 Q8 -1 12 -6 M0 0 L-5 -9 M1 0 L6 -9'
            }
            className="sf-dry-branch"
          />
        )}
        <g>
          <g className={hasLifeTrack ? 'sf-canopy' : undefined} style={hasLifeTrack ? { transformOrigin: '0px 2px' } : undefined}>
            {v === 1 ? (
              <>
                {/* Taller wind-swept twin-lobed savanna bush */}
                <path
                  d="M-15 5 C-19 -2, -14 -12, -5 -13 C-1 -18, 8 -18, 12 -11 C19 -11, 20 -2, 15 5 C7 8, -7 8, -15 5 Z"
                  className="sf-leaf-dark"
                />
                <path
                  d="M-11 2 C-14 -4, -9 -11, -3 -11 C1 -16, 8 -15, 10 -9 C14 -9, 15 -2, 11 3 C5 5, -6 5, -11 2 Z"
                  className="sf-leaf-mid"
                />
                <ellipse cx="2.5" cy="-10" rx="5.5" ry="3.2" className="sf-leaf-light" />
                <ellipse cx="-6.5" cy="-5.5" rx="4.2" ry="2.6" className="sf-leaf-light" />
              </>
            ) : v === 2 ? (
              <>
                {/* Low sprawling wide creeping thicket */}
                <path
                  d="M-23 5 C-25 -1, -18 -6, -10 -4 C-5 -9, 5 -9, 10 -4 C18 -6, 25 -1, 22 5 C12 8.5, -12 8.5, -23 5 Z"
                  className="sf-leaf-dark"
                />
                <path
                  d="M-18 3 C-19 -2, -13 -5, -7 -3.5 C-3 -7.5, 4 -7.5, 8 -3.5 C14 -5, 19 -1, 17 3.5 C9 6, -9 6, -18 3 Z"
                  className="sf-leaf-mid"
                />
                <ellipse cx="-9" cy="-1.5" rx="4.8" ry="2.2" className="sf-leaf-light" />
                <ellipse cx="7.5" cy="-1" rx="5.2" ry="2.2" className="sf-leaf-light" />
              </>
            ) : v === 3 ? (
              <>
                {/* Denser multi-lobed savanna shrub fringe cluster (Zone 8 ecological mosaic) */}
                <path
                  d="M-24 5.5 C-27 -1.5, -20.5 -8.5, -12.5 -7.5 C-9 -15.5, 2.5 -17, 7.5 -9.5 C14 -12.5, 22 -8.5, 23 -1.5 C26 3, 21.5 7, 15.5 6.8 C6 8.5, -14 8.5, -24 5.5 Z"
                  className="sf-leaf-dark"
                />
                <path
                  d="M-19.5 3 C-21.5 -2.5, -15.5 -7.5, -9 -6 C-6 -13.2, 2.5 -14.5, 6.5 -7.5 C12 -10.2, 18.5 -6.5, 19 -1 C20.5 2.5, 16.5 5, 11.5 5 C3.5 6.2, -12.5 6.2, -19.5 3 Z"
                  className="sf-leaf-mid"
                />
                <ellipse cx="-11.5" cy="-3.2" rx="5.2" ry="2.6" className="sf-leaf-light" />
                <ellipse cx="0.5" cy="-9.5" rx="6.2" ry="3.1" className="sf-leaf-light" />
                <ellipse cx="12.5" cy="-3.5" rx="5" ry="2.4" className="sf-leaf-light" />
                <path d="M-8 5.2 Q-7 1.2 -5 -1 M8 5 Q6.5 1.5 4.5 -0.8" className="sf-trunk-crack" />
                <circle cx="-13" cy="1.8" r="1.4" className="sf-berry-ochre" />
                <circle cx="4.5" cy="-4.2" r="1.45" className="sf-berry-ochre" />
                <circle cx="14.5" cy="1.4" r="1.35" className="sf-berry-ochre" />
              </>
            ) : (
              <>
                <path
                  d="M-18 4 C-21 -3, -14 -10, -6.5 -8 C-3 -15, 8 -15, 11 -7.5 C18 -9, 21 -1, 16 4 C9 7.5, -10 7.5, -18 4 Z"
                  className="sf-leaf-dark"
                />
                <path
                  d="M-13 1 C-15 -5, -9 -9.5, -3.5 -7.5 C0 -14, 9 -13, 11 -6 C15 -7, 16 -1, 12.5 3 C6 5, -7 5, -13 1 Z"
                  className="sf-leaf-mid"
                />
                <ellipse cx="-2.5" cy="-6.2" rx="6" ry="3.4" className="sf-leaf-light" />
                <g className={hasLifeTrack ? 'sf-bloom-accent' : undefined}>
                  <circle cx="-6" cy="1" r="1.5" className="sf-berry-ochre" />
                  <circle cx="6" cy="0" r="1.5" className="sf-berry-ochre" />
                </g>
              </>
            )}
            {hasLifeTrack && (
              <g className="sf-bloom-accent">
                <circle cx={v === 2 ? -8 : 1} cy={v === 1 ? -9.5 : v === 2 ? -2.5 : -6.5} r="1.5" className="sf-life-flower cream" />
                <circle cx={v === 2 ? 7 : -7} cy={v === 1 ? -4.2 : v === 2 ? -2 : -3.2} r="1.3" className="sf-life-flower gold" />
              </g>
            )}
          </g>
        </g>
      </g>
    );
  }

  if (prop.kind === 'thornBush') {
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-thorn${lifeCls}`} {...stageAttrs}>
        <ellipse cx="1.5" cy="8.2" rx="16" ry="4.2" className="sf-cast-shadow" />
        <g>
          <path d="M0 7 L-2 -2 M0 7 L2 -1" className="sf-thorn-stem" />
          <path d="M-1 2 Q-9 -4 -15 -9 M-6 -2 L-11 0 M1 1 Q9 -5 15 -10 M6 -3 L11 -1 M0 -1 L-4 -13 M0 -2 L5 -12" className="sf-thorn-twig" />
          <g className={hasLifeTrack ? 'sf-canopy' : undefined} style={hasLifeTrack ? { transformOrigin: '0px -4px' } : undefined}>
            <ellipse cx="-12.5" cy="-8.5" rx="3" ry="1.6" transform="rotate(-28 -12.5 -8.5)" className="sf-leaf-mid" />
            <ellipse cx="12.5" cy="-9" rx="2.9" ry="1.6" transform="rotate(24 12.5 -9)" className="sf-leaf-mid" />
            <ellipse cx="4" cy="-11.5" rx="2.8" ry="1.5" className="sf-leaf-light" />
            <ellipse cx="-6.5" cy="-6" rx="2.6" ry="1.4" transform="rotate(-18 -6.5 -6)" className="sf-leaf-light" />
            <ellipse cx="7.5" cy="-5" rx="2.5" ry="1.4" transform="rotate(20 7.5 -5)" className="sf-leaf-mid" />
            {hasLifeTrack && (
              <g className="sf-bloom-accent">
                <circle cx="-11" cy="-9.5" r="1.4" className="sf-life-flower cream" />
                <circle cx="5" cy="-12.5" r="1.3" className="sf-life-flower gold" />
              </g>
            )}
          </g>
        </g>
      </g>
    );
  }

  if (prop.kind === 'dryGrass') {
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-dry-grass${lifeCls}`} {...stageAttrs}>
        <ellipse cx="1" cy="5.5" rx="12.5" ry="2.8" className="sf-cast-shadow" />
        <g>
          {/* Deeper golden-ochre elephant grass clump */}
          <path
            d={
              v === 0
                ? 'M-3 5 Q-9 -2 -14 -7 M-1.5 5 Q-5 -5 -7 -12 M0 5 Q0 -6 1 -15 M1.5 5 Q6 -5 9 -11 M3.5 5 Q9 -1 14 -6'
                : v === 1
                  ? 'M-2.5 5 Q-8 -2 -13 -8 M-0.5 5 Q-3 -5 -4 -12 M1 5 Q3 -6 6 -12 M3 5 Q8 -2 12 -6'
                  : 'M-3 5 Q-8 -1 -12 -5 M-1 5 Q-4 -4 -5 -10 M1 5 Q2 -5 4 -11 M3 5 Q8 -1 11 -5'
            }
            className="sf-grass-blade"
          />
          {/* Sunlit feathery inner stalks */}
          <path d="M-2 5 Q-5 -3 -8 -9 M0.5 5 Q1 -5 2 -12 M2.5 5 Q6 -2 10 -7" className="sf-grass-blade-light" />
          {/* Soft wheat-gold seed plumes */}
          {v === 0 && (
            <>
              <ellipse cx="1" cy="-15.5" rx="1.4" ry="3.2" transform="rotate(6 1 -15.5)" className="sf-grass-plume" />
              <ellipse cx="-7.2" cy="-12.5" rx="1.1" ry="2.5" transform="rotate(-18 -7.2 -12.5)" className="sf-grass-plume" />
              <circle cx="9.2" cy="-11.4" r="1.3" className={`sf-life-flower gold${hasLifeTrack ? ' sf-bloom-accent' : ''}`} />
            </>
          )}
          {v === 1 && (
            <ellipse cx="6.2" cy="-12.8" rx="1.2" ry="2.8" transform="rotate(14 6.2 -12.8)" className="sf-grass-plume" />
          )}
        </g>
      </g>
    );
  }

  if (prop.kind === 'crackedEarth') {
    if (v === 1) {
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-cracked-earth${lifeCls}`} data-crack-variant="1">
          <ellipse cx="0" cy="1" rx="22" ry="9.5" className="sf-hollow-fill" />
          <path
            d="M-18 -3 L-8 0 L3 -5 L15 -1 M-8 0 L-12 8 L-21 10 M-8 0 L1 6 L11 4 L19 9 M3 -5 L5 -11 M1 6 L-1 12"
            className="sf-crack-line"
          />
        </g>
      );
    }
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-cracked-earth${lifeCls}`}>
        <path
          d="M-19 -2 C-13 0, -9 1, -6 1 L5 -4 L16 2 M-6 1 L-10 9 L-19 12 M-6 1 L2 8 L11 10 M5 -4 L7 -10 M-11 -8 L-6 1"
          className="sf-crack-line"
        />
      </g>
    );
  }

  if (prop.kind === 'sandHollow') {
    if (v === 2) {
      // Variant 2: Subtle curved worn savanna trail-shoulder earth trace & river-worn pebbles (Zone 4 herd trails)
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-sand-hollow sf-trail-trace${lifeCls}`} data-trail-variant="2">
          <path
            d="M-21 3 C-12 -3.5, 4 -4.5, 19 -1.5 C22 -0.5, 21 3.5, 16 4.5 C4 2.5, -9 3.5, -18 6.5 C-22 7.2, -23.5 4.8, -21 3 Z"
            className="sf-trail-trace-fill"
          />
          <path d="M-16 2.8 Q0 -2 15.5 0.4" className="sf-trail-trace-arc" />
          <path d="M-11 5.2 Q2 2.4 13.5 3.8" className="sf-trail-trace-arc is-soft" />
          <ellipse cx="-14.5" cy="5.2" rx="2.6" ry="1.3" className="sf-ford-stone-alt" />
          <ellipse cx="14.2" cy="-2.2" rx="2.2" ry="1.15" className="sf-ford-stone" />
        </g>
      );
    }
    if (v === 3) {
      // Variant 3: Quiet weathered fallen acacia branch & scattered dry leaf litter on soft clearing soil (Zone 6)
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-sand-hollow sf-fallen-branch-group${lifeCls}`} data-litter-variant="3">
          <ellipse cx="0" cy="1.8" rx="22" ry="7.4" className="sf-litter-earth" />
          {/* Weathered fallen dry wood branch with organic fork & fine wood grain */}
          <path
            d="M-18 3.2 C-11 0.8, -3 -0.8, 6 -1.4 C11 -1.8, 15.5 -2.6, 18.5 -3.6 C19.4 -3.2, 19.2 -1.6, 18 -1.2 C14.5 0, 10 0.9, 5.2 1.2 C-3 1.8, -10.5 3.4, -17.2 5.4 C-18.6 5.4, -19 4, -18 3.2 Z"
            className="sf-fallen-branch"
          />
          <path d="M2 -0.6 Q7 -5.5 12.5 -7.2 M-7 1.8 Q-10.5 -2 -13.5 -4.2 M9 0.5 Q13.5 3 16.5 4.6" className="sf-fallen-twig" />
          <path d="M-13 3.2 Q-2 0.2 13 -1.8" className="sf-fallen-branch-hi" />
          {/* Soft scatter of dry ochre-olive fallen acacia leaflets */}
          <ellipse cx="-11.5" cy="5.6" rx="2.4" ry="1.05" transform="rotate(-16 -11.5 5.6)" className="sf-leaf-litter" />
          <ellipse cx="-2.2" cy="4.4" rx="2.1" ry="0.95" transform="rotate(14 -2.2 4.4)" className="sf-leaf-litter-hi" />
          <ellipse cx="7.5" cy="4.8" rx="2.3" ry="1" transform="rotate(-12 7.5 4.8)" className="sf-leaf-litter" />
          <ellipse cx="14.2" cy="-5.2" rx="1.8" ry="0.85" transform="rotate(24 14.2 -5.2)" className="sf-leaf-litter-hi" />
          <ellipse cx="-6.5" cy="-3.2" rx="1.9" ry="0.9" transform="rotate(-22 -6.5 -3.2)" className="sf-leaf-litter" />
          <ellipse cx="3.2" cy="-4.6" rx="1.7" ry="0.8" transform="rotate(18 3.2 -4.6)" className="sf-leaf-litter" />
        </g>
      );
    }
    if (v === 4) {
      // Variant 4: Soft quiet pocket of fallen dry leaves, small twigs & muted earth (Zone 6)
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-sand-hollow sf-leaf-litter-patch${lifeCls}`} data-litter-variant="4">
          <ellipse cx="0" cy="1" rx="20" ry="7.2" className="sf-litter-earth" />
          <path d="M-11 2.2 Q-4 -0.4 3.5 0.6 M1 0.3 Q5 -2.2 8.5 -3" className="sf-fallen-twig" />
          <path d="M-14 -2.2 Q-9 -3.2 -5 -1.4 M8 3.4 Q12.5 1.8 15.5 2.4" className="sf-fallen-twig is-fine" />
          <ellipse cx="-13" cy="1.8" rx="2.3" ry="1" transform="rotate(-14 -13 1.8)" className="sf-leaf-litter" />
          <ellipse cx="-6.2" cy="3.8" rx="2.1" ry="0.95" transform="rotate(20 -6.2 3.8)" className="sf-leaf-litter-hi" />
          <ellipse cx="1.5" cy="-2.8" rx="2.2" ry="0.95" transform="rotate(-18 1.5 -2.8)" className="sf-leaf-litter" />
          <ellipse cx="9.2" cy="0.4" rx="2.4" ry="1.05" transform="rotate(12 9.2 0.4)" className="sf-leaf-litter" />
          <ellipse cx="14.5" cy="-2.4" rx="1.9" ry="0.85" transform="rotate(-24 14.5 -2.4)" className="sf-leaf-litter-hi" />
          <ellipse cx="-1.5" cy="4.8" rx="1.8" ry="0.85" transform="rotate(8 -1.5 4.8)" className="sf-leaf-litter" />
        </g>
      );
    }
    if (v === 5) {
      // Variant 5: Sparse dry erosion gully / branching stony rill cut into sun-baked clay (Zone 7 — strictly dry earth, never water)
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-sand-hollow sf-erosion-gully${lifeCls}`} data-gully-variant="5">
          <ellipse cx="0" cy="1.2" rx="25" ry="8.8" className="sf-gully-apron" />
          {/* Main shallow eroded dry rill channel */}
          <path
            d="M-21 4.2 C-14 1.6, -7 -1.2, 1.5 -1.4 C9 -1.6, 15.5 -4.2, 21.5 -5.8 C22.8 -5.2, 22.6 -3.2, 20.5 -2.2 C14.5 0.2, 8.5 2.4, 0.5 2.6 C-7.5 2.8, -14.5 5.2, -20.5 6.8 C-22.2 6.8, -22.5 5, -21 4.2 Z"
            className="sf-gully-bed"
          />
          {/* Branching upper dry tributary rill */}
          <path d="M-2 -0.2 C-7 -2.6, -11.5 -5.2, -16 -6.2 M5 1.8 C10.5 3.6, 15.5 4.8, 19.5 5.2" className="sf-gully-branch" />
          {/* Sunlit upper cut-bank rim lip */}
          <path d="M-19.5 3.2 C-12 0.2, -5.5 -2.2, 2.5 -2.4 C10 -2.6, 16 -5, 21 -6.4" className="sf-gully-rim" />
          {/* Dry silt striations & scattered gravel pebbles inside the dry wash */}
          <path d="M-13 4.2 Q-2 0.6 11 -1.8" className="sf-gully-floor-line" />
          <ellipse cx="-10.5" cy="4.4" rx="2.6" ry="1.2" className="sf-talus-pebble" />
          <ellipse cx="4.5" cy="1.2" rx="2.2" ry="1.05" className="sf-talus-pebble" />
          <ellipse cx="14.5" cy="-2.2" rx="2.4" ry="1.15" className="sf-talus-slab-hi" />
          <ellipse cx="-4.2" cy="-3.6" rx="1.9" ry="0.95" className="sf-talus-pebble" />
          <path d="M-17 5.5 Q-19 1.5 -20.5 -0.8 M16.5 -4.2 Q18.5 -7.5 20.2 -9.2" className="sf-grass-blade" />
        </g>
      );
    }
    if (v === 6) {
      // Variant 6: Weathered stony alluvial wash & scree fan depression (Zone 7 — strictly dry sediment & pebbles)
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-sand-hollow sf-erosion-gully${lifeCls}`} data-gully-variant="6">
          <path
            d="M-23 2.6 C-21 -3.2, -9.5 -7.4, 3.5 -6.6 C15.5 -5.8, 23.5 -1.4, 21.5 3.8 C18 8.2, -7 8.4, -20.5 5.4 Z"
            className="sf-gully-apron"
          />
          <path
            d="M-16.5 2.4 C-11 -1.4, -1.5 -3.6, 9 -2.8 C14.5 -2.4, 17 0.2, 14.5 2.8 C9.5 5.4, -6 5.6, -15 3.8 Z"
            className="sf-gully-bed"
          />
          <path d="M-16 0.2 Q-2 -4.2 13.5 -2.2" className="sf-gully-rim" />
          <path d="M-13 2.2 Q-1 0 11 1.6 M-8 4.4 Q2 3.2 10 4.2" className="sf-gully-floor-line" />
          {/* Embedded flat shale chips & weathered gravel */}
          <path d="M-11 2.5 L-5.5 1.4 L-3.2 3.2 L-8.8 4.2 Z" className="sf-talus-slab" />
          <path d="M4.5 -0.6 L10.5 -1.5 L12.2 0.4 L6.5 1.2 Z" className="sf-talus-slab-hi" />
          <ellipse cx="15.8" cy="3.8" rx="2.5" ry="1.15" className="sf-talus-pebble" />
          <ellipse cx="-16.5" cy="4.2" rx="2.2" ry="1.05" className="sf-talus-pebble" />
          <ellipse cx="-1.5" cy="-3.2" rx="1.8" ry="0.9" className="sf-talus-pebble" />
        </g>
      );
    }
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-sand-hollow${lifeCls}`}>
        <ellipse cx="0" cy="0" rx="24" ry="8" className="sf-hollow-fill" />
        <path d="M-15 -2 Q-1 -6 16 -1.5" className="sf-hollow-rim" />
      </g>
    );
  }

  if (prop.kind === 'saltLick') {
    if (v === 1) {
      // Variant 1: Small secondary saline mineral hollow & trampled chalky rim near riverbank
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-salt-lick${lifeCls}`} data-salt-variant="1">
          <ellipse cx="0" cy="1" rx="20" ry="8.5" className="sf-salt-pan" />
          <path
            d="M-15.5 0.8 C-16.5 -3.8, -8 -7.2, 2 -6.5 C11.5 -5.8, 17 -2, 15 3 C11.5 7, -4.5 7.4, -13.5 4.6 Z"
            className="sf-salt-crust"
          />
          <ellipse cx="-1.5" cy="0.8" rx="8.8" ry="3.8" className="sf-salt-hollow" />
          <ellipse cx="-1" cy="1.3" rx="5.2" ry="2" className="sf-salt-deep" />
          <path d="M-11 -2.2 C-4.5 -5, 5 -4.8, 11.2 -1.8" className="sf-salt-rim" />
          <circle cx="-8.5" cy="-2.2" r="1.1" className="sf-salt-spark" />
          <circle cx="8.2" cy="-0.8" r="1" className="sf-salt-spark" />
          <circle cx="5.2" cy="3.6" r="0.9" className="sf-salt-spark" />
          <ellipse cx="13.8" cy="4.2" rx="3.2" ry="1.6" className="sf-ford-stone-alt" />
          <path d="M-16 4 Q-18 -1 -20 -3.5 M14 3.5 Q16.5 -0.5 18.5 -3" className="sf-sedge-light" />
        </g>
      );
    }

    // Variant 0: Natural riverside salt lick (солончак) with two mineral depressions & chalky efflorescence
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-salt-lick${lifeCls}`} data-salt-variant="0">
        <ellipse cx="0.5" cy="1.5" rx="25.5" ry="11.2" className="sf-salt-pan" />
        <path
          d="M-21 1.2 C-22.5 -4.8, -11.5 -9.5, 2.5 -8.8 C15.5 -8.2, 23 -2.8, 20.5 3.6 C16.5 9.2, -5.5 9.8, -17.5 6.4 Z"
          className="sf-salt-crust"
        />
        {/* Main dug mineral hollow + smaller secondary depression */}
        <path
          d="M-12.5 1.2 C-12.8 -2.5, -5.5 -4.6, 2.2 -4 C8.8 -3.4, 10.6 -0.2, 8.2 3 C4.8 5.6, -6.5 5.4, -11.2 3.2 Z"
          className="sf-salt-hollow"
        />
        <ellipse cx="-2.2" cy="1.5" rx="5.8" ry="2.2" className="sf-salt-deep" />
        <ellipse cx="11.2" cy="1.8" rx="4.6" ry="2.3" className="sf-salt-hollow" />
        <ellipse cx="11.4" cy="2.1" rx="2.6" ry="1.2" className="sf-salt-deep" />
        {/* Sun-bleached mineral rim & fine crystalline specks */}
        <path d="M-16.5 -2.2 C-8 -6.6, 6 -6.4, 15.5 -2.4" className="sf-salt-rim" />
        <path d="M-10.5 4.2 Q-2 6.2 7.5 4.6" className="sf-salt-rim" />
        <path d="M-16 3.5 L-11.5 1.8 M13 -3.6 L16.2 -1.2" className="sf-crack-line" />
        <circle cx="-13.5" cy="-1.6" r="1.15" className="sf-salt-spark" />
        <circle cx="-6" cy="-5.2" r="0.95" className="sf-salt-spark" />
        <circle cx="6.2" cy="-5.1" r="1.1" className="sf-salt-spark" />
        <circle cx="15.8" cy="1" r="0.95" className="sf-salt-spark" />
        <circle cx="-1.5" cy="5.8" r="0.9" className="sf-salt-spark" />
        {/* Tiny mineral clay clods & peripheral lowland sedge blades */}
        <ellipse cx="-18.5" cy="5.4" rx="3.4" ry="1.7" className="sf-ford-stone-alt" />
        <ellipse cx="17.8" cy="5.2" rx="2.8" ry="1.5" className="sf-ford-stone" />
        <path d="M-21.5 5 Q-23.5 -0.5 -26 -3.5 M-18.5 5.5 Q-19.5 0 -20.5 -2.5" className="sf-sedge-dark" />
        <path d="M18.5 4.5 Q21 -1 23.5 -3.8 M16.5 5.5 Q18.5 0.5 20 -1.5" className="sf-sedge-light" />
      </g>
    );
  }

  if (prop.kind === 'sedgeClump') {
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-sedge${lifeCls}`} {...stageAttrs}>
        <ellipse cx="0.5" cy="5.8" rx="12.5" ry="3.2" className="sf-cast-shadow" />
        <g>
          {v === 1 ? (
            <>
              <path d="M-3 5.5 Q-10 -2 -15 -6 M-1 5.5 Q-4 -5 -6 -13 M1.5 5.5 Q3 -6 6 -13 M3.5 5.5 Q9 -1 14 -5" className="sf-sedge-dark" />
              <path d="M-2 5.5 Q-6 -3 -9 -9 M0.5 5.5 Q0 -6 -0.5 -14 M2.5 5.5 Q6 -3 10 -8" className="sf-sedge-light" />
              <ellipse cx="-0.6" cy="-14.5" rx="1.4" ry="2.2" className="sf-sedge-head" />
              <ellipse cx="6.2" cy="-13.4" rx="1.2" ry="1.8" transform="rotate(15 6.2 -13.4)" className="sf-sedge-head" />
            </>
          ) : (
            <>
              <path d="M-3.5 5.5 Q-11 -1 -16 -5.5 M-1.5 5.5 Q-5 -5 -8 -12 M0.5 5.5 Q0.5 -6 2 -15 M2.5 5.5 Q7 -4 11 -10 M4 5.5 Q10 -1 15 -4.5" className="sf-sedge-dark" />
              <path d="M-2 5.5 Q-7 -2.5 -11 -8 M0 5.5 Q-1 -5 -1.5 -13 M2 5.5 Q5 -4 8 -10" className="sf-sedge-light" />
              <ellipse cx="2.2" cy="-15.5" rx="1.5" ry="2.3" transform="rotate(8 2.2 -15.5)" className="sf-sedge-head" />
              <ellipse cx="-8.2" cy="-12.5" rx="1.2" ry="1.9" transform="rotate(-16 -8.2 -12.5)" className="sf-sedge-head" />
            </>
          )}
        </g>
      </g>
    );
  }

  if (prop.kind === 'moistGrass') {
    if (v === 3) {
      // Variant 3: Broad savanna plain grass mosaic clump blending olive blades & golden seedheads (Zone 8)
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-moist-grass sf-plain-grass${lifeCls}`} {...stageAttrs} data-grass-variant="3">
          <ellipse cx="0.5" cy="5.2" rx="15" ry="3.2" className="sf-cast-shadow" />
          <g>
            <path
              d="M-6 5 Q-12 -1 -16.5 -4.5 M-3.5 5 Q-7.5 -3 -9.5 -8.5 M-1 5 Q-2 -4 -2.5 -10.5 M1.5 5 Q3 -4.5 4.8 -10 M4 5 Q8.5 -2.5 12 -6.8 M6.2 5 Q12 -1 16 -4"
              className="sf-moist-dark"
            />
            <path
              d="M-4.5 5 Q-8.5 -1.5 -12 -5.5 M-2 5 Q-3.5 -3.5 -4.8 -9 M1 5 Q1 -4.5 1.8 -11 M3.5 5 Q7 -2.5 10.5 -6.5"
              className="sf-moist-light"
            />
            <path d="M-7 5 Q-10.5 -0.5 -14 -4 M5.5 5 Q10.5 -1.5 14 -5" className="sf-grass-blade-light" />
            <ellipse cx="1.9" cy="-11.4" rx="1.25" ry="2.2" transform="rotate(8 1.9 -11.4)" className="sf-grass-plume" />
            <circle cx="-4.8" cy="-9.2" r="1.15" className="sf-life-flower cream" />
          </g>
        </g>
      );
    }
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-moist-grass${lifeCls}`} {...stageAttrs}>
        <ellipse cx="0.5" cy="4.8" rx="11.5" ry="2.7" className="sf-cast-shadow" />
        <g>
          <path
            d={
              v === 1
                ? 'M-3 4.5 Q-7.5 -1 -11 -4.5 M-1 4.5 Q-2.5 -3.5 -3.5 -8.5 M1.5 4.5 Q3 -4 5 -8.5 M3.5 4.5 Q7.5 -1 10.5 -4'
                : v === 2
                  ? 'M-2.5 4.5 Q-6.5 -1 -9.5 -4 M0 4.5 Q-0.5 -3.5 -0.5 -7.5 M2.5 4.5 Q6.5 -1 9.5 -3.5'
                  : 'M-3.5 4.5 Q-8 -1.5 -12 -5 M-1.2 4.5 Q-3.2 -4 -4.5 -9.5 M1 4.5 Q1.5 -4.5 2.5 -10 M3.5 4.5 Q8 -1 11.5 -4.5'
            }
            className="sf-moist-dark"
          />
          <path d="M-2 4.5 Q-4.5 -2 -6.5 -6.5 M0.5 4.5 Q0.5 -3.5 1 -8.5 M2.5 4.5 Q5.5 -1.5 8 -5.5" className="sf-moist-light" />
          {v === 0 && <circle cx="2.6" cy="-10.3" r="1.25" className="sf-life-flower cream" />}
        </g>
      </g>
    );
  }

  if (prop.kind === 'softEarth') {
    if (v === 2) {
      // Variant 2: Grassy savanna plain mosaic patch with short olive/gold tufts & soft loam bed (Zone 8)
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-soft-earth sf-plain-patch${lifeCls}`} data-earth-variant="2">
          <path
            d="M-24 1.5 C-25 -4.8, -11.5 -8.8, 3.5 -7.8 C17.5 -6.8, 26 -2.2, 22.5 4 C16.5 9.2, -9.5 9.2, -24 1.5 Z"
            className="sf-plain-patch-fill"
          />
          <ellipse cx="-1.5" cy="1.2" rx="13.5" ry="4.4" className="sf-plain-patch-core" />
          <path d="M-16 -2.2 Q-2 -5.8 13 -1.8" className="sf-plain-patch-rim" />
          <path d="M-13 2.5 Q-14.5 -1.5 -16 -3.5 M-11.5 2.5 Q-11 -1 -10.2 -3 M7.5 3.4 Q9 -0.5 11 -2.8 M9.2 3.2 Q10.8 -0.2 12.2 -2" className="sf-moist-light" />
          <path d="M-2.2 4.2 Q-2.8 0.5 -3.6 -1.5 M0 4.2 Q1.5 0.6 2.8 -1.6" className="sf-grass-blade-light" />
          <ellipse cx="16.5" cy="4.2" rx="2.3" ry="1.1" className="sf-ford-stone-alt" />
        </g>
      );
    }
    if (v === 1) {
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-soft-earth${lifeCls}`} data-earth-variant="1">
          <path
            d="M-19 1 C-20 -4.5, -9 -8, 3 -7 C14 -6, 21 -2, 18 3.5 C13 8, -7 8, -19 1 Z"
            className="sf-soft-earth-fill"
          />
          <ellipse cx="-2" cy="1" rx="10.5" ry="3.8" className="sf-soft-earth-core" />
          <path d="M-12 -1.5 Q-2 -4.5 9 -1 M-8 3.5 Q2 5.2 11 2.8" className="sf-soft-earth-rim" />
          <ellipse cx="13" cy="4.2" rx="2.4" ry="1.2" className="sf-ford-stone-alt" />
        </g>
      );
    }
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-soft-earth${lifeCls}`}>
        <ellipse cx="0" cy="0.5" rx="21" ry="7.8" className="sf-soft-earth-fill" />
        <ellipse cx="-2.5" cy="1" rx="12" ry="4" className="sf-soft-earth-core" />
        <path d="M-14 -1.8 Q-1 -5.2 14 -1.4" className="sf-soft-earth-rim" />
        <ellipse cx="-14" cy="4" rx="2.8" ry="1.4" className="sf-ford-stone-alt" />
      </g>
    );
  }

  if (v === 6) {
    // Low natural 3-stone stacked boundary cairn with pale lichen & base grass (Zone 9 — zero text or artificial marks)
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-sand-stone sf-cairn${lifeCls}`} {...stageAttrs} data-stone-variant="6">
        <ellipse cx="1" cy="7.2" rx="16.5" ry="4.4" className="sf-cast-shadow" />
        {/* Broad grounded bottom boulder */}
        <path
          d="M-13.2 5.4 C-13.6 -0.4, -7.8 -3.6, 0.2 -3.4 C8.2 -3.2, 13.6 0.2, 12.2 5.6 C5.8 7, -6.5 7, -13.2 5.4 Z"
          className="sf-cairn-base"
        />
        <path d="M-8.8 -0.8 C-3.6 -2.4, 3.8 -2.2, 8.4 -0.4" className="sf-cairn-hi" />
        {/* Flat rounded middle stone */}
        <path
          d="M-8.4 -2.8 C-8.8 -7.2, -3.8 -9.4, 1.4 -9.1 C6.6 -8.8, 9.2 -6.2, 7.8 -2.8 C2.8 -1.8, -3.4 -1.8, -8.4 -2.8 Z"
          className="sf-cairn-mid"
        />
        <path d="M-5.2 -6.8 C-1.6 -8.2, 2.8 -8, 5.4 -6.4" className="sf-cairn-hi" />
        {/* Quiet small rounded cap stone */}
        <path
          d="M-4.2 -8.6 C-4.4 -11.6, -1.2 -13.2, 1.8 -12.9 C4.4 -12.6, 5.4 -10.4, 4.1 -8.6 C1.4 -7.9, -1.8 -7.9, -4.2 -8.6 Z"
          className="sf-cairn-cap"
        />
        <path d="M-2.2 -11.4 C-0.4 -12.2, 1.8 -12, 3 -11" className="sf-cairn-hi" />
        {/* Subtle sage lichen, side pebble & dry edge grass */}
        <ellipse cx="-5.6" cy="2.1" rx="2.9" ry="1.15" transform="rotate(-7 -5.6 2.1)" className="sf-cairn-lichen" />
        <ellipse cx="3.8" cy="-5.2" rx="1.9" ry="0.8" transform="rotate(8 3.8 -5.2)" className="sf-cairn-lichen" />
        <ellipse cx="12.6" cy="5.8" rx="3.4" ry="1.6" className="sf-cairn-mid" />
        <ellipse cx="-12.8" cy="5.9" rx="2.8" ry="1.35" className="sf-ford-stone-alt" />
        <path d="M-11.6 5.6 Q-13.8 1.4 -15.6 -1.2 M11.4 5.4 Q13.4 1.2 15.2 -1.4" className="sf-grass-blade" />
      </g>
    );
  }

  if (v === 7) {
    // Low natural boundary boulder & flat companion resting slab (Zone 9 — calm open-corridor edge marker)
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-sand-stone sf-cairn${lifeCls}`} {...stageAttrs} data-stone-variant="7">
        <ellipse cx="1.2" cy="6.8" rx="19" ry="4.6" className="sf-cast-shadow" />
        {/* Smooth sun-warmed low anchor boulder */}
        <path
          d="M-15.6 5.2 C-16.2 -1.2, -9.8 -5.8, -1.8 -5.4 C5.4 -5, 10.6 -1.2, 9.2 5.4 C2.6 6.8, -8.8 6.8, -15.6 5.2 Z"
          className="sf-cairn-base"
        />
        <path d="M-11.2 -1.8 C-6.4 -4.2, 1.2 -4, 5.6 -1.4" className="sf-cairn-hi" />
        <path d="M-8.8 2.4 Q-2.2 1.2 4.6 2.8" className="sf-cliff-crack" />
        {/* Flat resting companion slab beside it */}
        <path
          d="M5.6 5.4 C5.4 1.4, 9.2 -0.6, 13.8 -0.2 C17.6 0.2, 19.2 3, 17.6 5.8 C13.4 6.6, 8.6 6.5, 5.6 5.4 Z"
          className="sf-cairn-cap"
        />
        <path d="M8.4 1.4 C11 0.4, 14.2 0.7, 16 1.8" className="sf-cairn-hi" />
        <ellipse cx="-6.4" cy="-0.4" rx="3.1" ry="1.15" transform="rotate(-6 -6.4 -0.4)" className="sf-cairn-lichen" />
        <ellipse cx="-14.4" cy="5.8" rx="3.2" ry="1.5" className="sf-ford-stone-alt" />
        <ellipse cx="3.2" cy="6.4" rx="2.4" ry="1.1" className="sf-cairn-mid" />
        <path d="M-13.2 5.4 Q-15.6 1 -17.4 -1.6 M15.4 5.4 Q17.6 1.6 19.4 -0.8" className="sf-grass-blade" />
      </g>
    );
  }

  if (v === 4) {
    // Low stepped stratified sedimentary rock bench with distinct bedding planes & scree pebbles (Zone 7)
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-sand-stone sf-strata-slab${lifeCls}`} {...stageAttrs} data-stone-variant="4">
        <ellipse cx="1.5" cy="7.4" rx="20" ry="4.8" className="sf-cast-shadow" />
        {/* Broad lower flat-bedded sandstone slab */}
        <path
          d="M-18 5.6 L-16.5 -0.8 L11.5 -1.6 L18 1.6 L17.2 6.2 L4 7.4 L-14 7.2 Z"
          className="sf-strata-base"
        />
        <path d="M-16.5 2.4 L17.4 2.4 L17 4.8 L-16.8 4.8 Z" className="sf-strata-band-rust" />
        {/* Upper recessed pale limestone/sandstone cap bench */}
        <path
          d="M-12.5 -0.5 L-11 -6.2 L8.5 -6.8 L12.5 -3.6 L11.5 -0.4 L-12.5 -0.5 Z"
          className="sf-strata-mid"
        />
        <path d="M-11 -6.2 L8.5 -6.8 L11.5 -4.2 L-9.5 -3.8 Z" className="sf-strata-cap" />
        {/* Crisp bedding seam, sunlit top edge & vertical joint fracture */}
        <path d="M-10.5 -5.8 L8 -6.4 M-15.5 -0.5 L11 -1.2" className="sf-strata-rim" />
        <path d="M-16 2.2 L17 2.2 M-1.5 -4 L-1 -0.6 M6 0.2 L6.5 6.4" className="sf-strata-crack" />
        <ellipse cx="16.8" cy="6.8" rx="3.8" ry="1.8" className="sf-talus-pebble" />
        <ellipse cx="-16.5" cy="6.8" rx="3.2" ry="1.5" className="sf-talus-pebble" />
        <path d="M-15 6.4 Q-17.2 2 -19.2 -0.5 M14.5 6.2 Q16.8 2 18.8 -0.8" className="sf-grass-blade" />
      </g>
    );
  }

  if (v === 5) {
    // Angular weathered stony talus & flat layered shale flagstones embedded in arid soil (Zone 7)
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-sand-stone sf-strata-slab${lifeCls}`} {...stageAttrs} data-stone-variant="5">
        <ellipse cx="1" cy="6.4" rx="18" ry="4.4" className="sf-cast-shadow" />
        {/* Main tilted tabular flagstone */}
        <path
          d="M-15.5 4.8 L-13 -2.2 L4.5 -3.2 L10.5 0.2 L9.2 5.4 L-8.5 6.2 Z"
          className="sf-talus-slab"
        />
        <path d="M-13 -2.2 L4.5 -3.2 L9.2 -0.4 L-11.5 0.4 Z" className="sf-strata-cap" />
        <path d="M-13.5 2 L9.5 1.8" className="sf-strata-seam" />
        {/* Companion flat shale slab & scree cobbles */}
        <path
          d="M6.8 5.2 L8.5 0.8 L16.2 0.2 L18.5 3.2 L16.8 5.8 L8.5 6.2 Z"
          className="sf-talus-slab-hi"
        />
        <path d="M8.8 1.2 L15.8 0.7" className="sf-strata-rim" />
        <ellipse cx="-14.2" cy="5.6" rx="3.5" ry="1.6" className="sf-talus-pebble" />
        <ellipse cx="2.5" cy="6.4" rx="3.1" ry="1.4" className="sf-talus-pebble" />
        <path d="M-13 5.2 Q-15.2 1 -17 -1.5 M6.8 5 Q8.2 1 9.5 -1.6" className="sf-grass-blade" />
      </g>
    );
  }

  if (v === 2) {
    // Calm weathered natural savanna waymarker boulder with a flat resting companion stone & sage lichen (Zone 6)
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-sand-stone sf-waymarker${lifeCls}`} {...stageAttrs} data-stone-variant="2">
        <ellipse cx="1.5" cy="7.2" rx="18" ry="4.6" className="sf-cast-shadow" />
        {/* Grounded flat-topped weathered sandstone base boulder */}
        <path
          d="M-14.5 5.6 C-15 -1.4, -8.5 -5.8, 0.5 -5.2 C9.5 -4.6, 15.5 0, 13.8 6 C6.5 7.4, -7.5 7.4, -14.5 5.6 Z"
          className="sf-waymarker-base"
        />
        <path d="M-9.5 -1.8 C-4 -4.2, 4.5 -3.8, 9.5 -1.2" className="sf-waymarker-hi" />
        {/* Smaller natural sun-warmed flat stone resting smoothly on the shoulder */}
        <path
          d="M-6.2 -4.8 C-6.5 -9.2, -1 -11.4, 4.2 -10.4 C8.2 -9.6, 9.4 -6.4, 7.2 -4.4 C2.8 -3.4, -2.5 -3.4, -6.2 -4.8 Z"
          className="sf-waymarker-cap"
        />
        <path d="M-3.5 -8.5 C-0.5 -10, 3.2 -9.6, 5.5 -8" className="sf-waymarker-hi" />
        {/* Subtle weathered strata line, sage lichen & companion pebble + dry grass */}
        <path d="M-7.5 1.8 Q0 0.6 7.5 2.4" className="sf-cliff-crack" />
        <ellipse cx="-6.8" cy="-0.4" rx="3.2" ry="1.2" transform="rotate(-8 -6.8 -0.4)" className="sf-bark-lichen" />
        <ellipse cx="14.2" cy="6" rx="4.2" ry="2.1" className="sf-waymarker-cap" />
        <ellipse cx="-14.2" cy="6.2" rx="3.4" ry="1.7" className="sf-ford-stone-alt" />
        <path d="M-13 6 Q-15.5 1.2 -17.8 -1.8 M13 5.5 Q15.5 1 17.5 -2" className="sf-grass-blade" />
      </g>
    );
  }

  if (v === 3) {
    // Low stepped trio of calm river-bend guide cobbles with lichen & dry tufts (Zone 6)
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-sand-stone sf-waymarker${lifeCls}`} {...stageAttrs} data-stone-variant="3">
        <ellipse cx="1" cy="6.2" rx="17" ry="4.2" className="sf-cast-shadow" />
        {/* Broad low anchor stone */}
        <path
          d="M-14 4.8 C-14.5 -0.6, -7.5 -4.4, 1 -3.8 C8.5 -3.2, 13.5 0.6, 11.8 5.2 C5 6.4, -7.5 6.4, -14 4.8 Z"
          className="sf-waymarker-base"
        />
        <path d="M-8.5 -1.4 C-3.5 -3.2, 3.5 -2.8, 8 -0.8" className="sf-waymarker-hi" />
        {/* Smooth flanking stone */}
        <path
          d="M6.2 4.8 C6 0.8, 10.5 -1.4, 14.8 -0.6 C18.2 0, 19.2 3.2, 17 5.4 C13.2 6.2, 8.8 6, 6.2 4.8 Z"
          className="sf-waymarker-cap"
        />
        <path d="M9.2 0.8 C11.5 -0.2, 14.2 0.2, 16 1.4" className="sf-waymarker-hi" />
        <ellipse cx="-2.8" cy="1.2" rx="3.2" ry="1.25" transform="rotate(5 -2.8 1.2)" className="sf-bark-lichen" />
        <ellipse cx="-13.6" cy="5.2" rx="3.5" ry="1.7" className="sf-ford-stone-alt" />
        <path d="M-12.5 5 Q-14.8 0.5 -16.8 -2.2 M6.5 4.8 Q8.2 0.2 9.5 -2.5" className="sf-grass-blade" />
      </g>
    );
  }

  if (v === 1) {
    // Granite talus scree cobbles + dry grass tuft
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-sand-stone${lifeCls}`} {...stageAttrs} data-stone-variant="1">
        <ellipse cx="0" cy="4.8" rx="14" ry="3.8" className="sf-cast-shadow" />
        <path d="M-11 3.5 C-11 -1.5, -4 -4, 3 -3 C8 -2, 10 1.5, 8 4 Z" className="sf-cliff-wall" />
        <path d="M-8 -0.8 C-4 -3, 2 -2.6, 5.5 -1" className="sf-cliff-rim" />
        <ellipse cx="9.5" cy="3.8" rx="4.4" ry="2.2" className="sf-ford-stone-alt" />
        <ellipse cx="-10.5" cy="4.2" rx="3.2" ry="1.7" className="sf-ford-stone" />
        <path d="M6.5 3.5 Q9 -1.5 11.5 -4.5 M-9 4 Q-11 0 -13 -2.5" className="sf-grass-blade" />
      </g>
    );
  }

  // Smooth river-worn savanna pebbles with dry (or sprouting green) grass tuft
  return (
    <g transform={tf} opacity={op} style={propStyle} className={`sf-sand-stone${lifeCls}`} {...stageAttrs}>
      <ellipse cx="1" cy="4.2" rx="10" ry="3.1" className="sf-cast-shadow" />
      <path d="M-8 3 C-8 -2, -2 -4, 3 -3 C8 -2, 9 1, 7 3.5 Z" className="sf-ford-stone" />
      <ellipse cx="-6.5" cy="3.5" rx="3.2" ry="1.8" className="sf-ford-stone-alt" />
      <path d="M-4 -1.8 C-1 -2.6, 3 -2.2, 5 -0.8" className="sf-stone-hi" />
      <path d="M6 3 Q9 -1 11 -4" className="sf-grass-blade" />
      {lush && <path d="M-7 3.5 Q-9 -1 -11 -3.5 M-5 3.5 Q-6 -1.5 -6 -4" className="sf-life-blade" />}
    </g>
  );
}
