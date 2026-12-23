import type { CSSProperties } from 'react';
import type { BankProp, RiverCrossing, RiverFeature } from './jungleLayout';
import { computeSavannaPropVitality, type SavannaSprout, type SavannaTuft } from './savannaLife';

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
export function SavannaRiverFeatureArt({ feature, life }: { feature: RiverFeature; life?: number }) {
  if (feature.kind === 'glint') {
    const sc = life !== undefined ? feature.scale * (0.68 + 0.42 * life) : feature.scale;
    const op = life !== undefined ? 0.32 + 0.68 * life : undefined;
    return (
      <g
        transform={`translate(${feature.x}, ${feature.y}) scale(${sc})`}
        className="sf-water-glint"
        opacity={op}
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

  const tuftSways = savannaShouldSway(tuft.x, tuft.y, 0.32);
  const swayStyle: CSSProperties | undefined = tuftSways
    ? {
        transformOrigin: '0px 3.5px',
        ...savannaSwayVars(tuft.x, tuft.y, 5.2, 3.0),
      }
    : undefined;

  return (
    <g transform={tf} className="sf-life-tuft">
      <ellipse cx="0" cy="3.5" rx="9.5" ry="3.2" className="sf-life-tuft-shadow" />
      <g className={tuftSways ? 'jf-sway jf-sway-soft' : undefined} style={swayStyle}>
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
  const sproutSways = savannaShouldSway(sprout.x, sprout.y, 0.34);
  const swayStyle: CSSProperties | undefined = sproutSways
    ? {
        transformOrigin: '0px 4.5px',
        ...savannaSwayVars(sprout.x, sprout.y, 5.8, 3.2),
      }
    : undefined;

  if (sprout.kind === 'bloomClump') {
    return (
      <g transform={tf} className="sf-life-sprout">
        <ellipse cx="0" cy="5.5" rx="13" ry="3.8" className="sf-life-tuft-shadow" />
        <g className={sproutSways ? 'jf-sway jf-sway-soft' : undefined} style={swayStyle}>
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
      <g className={sproutSways ? 'jf-sway jf-sway-soft' : undefined} style={swayStyle}>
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
}: {
  prop: BankProp;
  life?: number;
  season?: SavannaPropSeasonMod;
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
  const effectiveCanopyOp = pv
    ? Math.round(pv.foliageOpacity * (season ? season.canopyFullness : 1) * 1000) / 1000
    : season
      ? season.canopyFullness
      : 1;
  const effectiveCanopyScale = pv
    ? Math.round(pv.foliageScale * (season ? season.canopyScale : 1) * 1000) / 1000
    : season
      ? season.canopyScale
      : 1;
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
  const stageAttrs = pv
    ? { 'data-sf-stage': pv.stage, 'data-sf-life': pv.vitality }
    : {};
  const op =
    prop.kind === 'crackedEarth' && lifeVal > 0
      ? Math.max(0.18, (prop.opacity ?? 1) * (1 - 0.62 * lifeVal))
      : prop.opacity !== undefined && prop.opacity < 1
        ? prop.opacity
        : undefined;

  if (prop.kind === 'cactus') {
    if (v === 1) {
      // Asymmetrical tall saguaro with higher left arm, lower right arm, warm blossom & desert pebbles
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-cactus${hasLifeTrack ? lifeCls : ''}`} {...stageAttrs} data-cactus-variant="1">
          <ellipse cx="0" cy="19" rx="22" ry="5.6" className="sf-cast-shadow" />
          {/* Left high upturned arm */}
          <path
            d="M-5 -2 C-14 -2, -19 -5, -19 -13 C-19 -18, -16 -20, -13 -20 C-10 -20, -9 -17, -9 -12 C-9 -9, -7 -8, -5 -8 Z"
            className="sf-cactus-body"
          />
          <path d="M-14 -17 C-14 -11, -13 -7, -8 -6" className="sf-cactus-rib" />
          {/* Right lower upturned arm */}
          <path
            d="M5 3 C13 3, 18 0, 18 -7 C18 -11, 15 -13, 12.5 -13 C10 -13, 9 -10.5, 9 -6.5 C9 -4, 7 -3, 5 -3 Z"
            className="sf-cactus-body"
          />
          <path d="M13.5 -10 C13.5 -5.5, 12.5 -2, 8 -1" className="sf-cactus-rib" />
          {/* Main ribbed trunk */}
          <path
            d="M-6.5 17 L-6.5 -21 C-6.5 -27.5, 6.5 -27.5, 6.5 -21 L6.5 17 C2.5 18.5, -2.5 18.5, -6.5 17 Z"
            className="sf-cactus-body"
          />
          <path d="M-4.2 16 L-4.2 -20 C-4.2 -24.5, -1.5 -25.5, -0.5 -24.8 L-0.5 16.8 Z" className="sf-cactus-hi" />
          <path d="M-2.2 -23 L-2.2 16 M2.4 -23 L2.4 16" className="sf-cactus-rib" />
          {/* Tiny spines */}
          <path
            d="M-7.5 -14 L-9.5 -15 M-7.5 2 L-9.5 1.5 M7.5 -17 L9.5 -18 M7.5 9 L9.5 8.5 M-19.5 -14 L-21.5 -15 M18.5 -8 L20.5 -9"
            className="sf-cactus-spine"
          />
          {/* Small desert crown blossom */}
          <g className={hasLifeTrack ? 'sf-bloom-accent' : undefined}>
            <circle cx="0" cy="-27" r="3" className="sf-cactus-bloom" />
            <circle cx="-2.4" cy="-25.5" r="2" className="sf-cactus-bloom" />
            <circle cx="2.4" cy="-25.5" r="2" className="sf-cactus-bloom" />
            <circle cx="0" cy="-26.3" r="1.1" fill="#fde68a" />
          </g>
          {/* Base grass & pebbles */}
          <path d="M-15 18 Q-17 12 -20 10 M-12 18 Q-12 12 -13 9 M11 18 Q13 13 16 11" className="sf-grass-blade" />
          <ellipse cx="-9" cy="18.5" rx="6.2" ry="3.2" className="sf-ford-stone" />
          <ellipse cx="9" cy="19" rx="4.6" ry="2.5" className="sf-ford-stone-alt" />
        </g>
      );
    }

    if (v === 2) {
      // Twin columnar cacti with single curved arm & prickly-pear pad at base
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-cactus${hasLifeTrack ? lifeCls : ''}`} {...stageAttrs} data-cactus-variant="2">
          <ellipse cx="0" cy="18.5" rx="24" ry="5.8" className="sf-cast-shadow" />
          {/* Shorter left companion column */}
          <path
            d="M-15 16 L-15.5 -6 C-15.5 -11.5, -6.5 -11.5, -6.5 -6 L-6.5 16 Z"
            className="sf-cactus-dark"
          />
          <path d="M-11 -9 L-11 15" className="sf-cactus-rib" />
          {/* Right upturned arm on main stem */}
          <path
            d="M4 1 C12 1, 17 -2, 17 -10 C17 -14.5, 14 -16.5, 11.5 -16.5 C9 -16.5, 8 -14, 8 -9.5 C8 -6.5, 6 -5.5, 4 -5.5 Z"
            className="sf-cactus-body"
          />
          <path d="M12.5 -13.5 C12.5 -8.5, 11.5 -4.5, 7 -3.5" className="sf-cactus-rib" />
          {/* Main ribbed column */}
          <path
            d="M-5.5 17 L-5.5 -19 C-5.5 -25.5, 6.5 -25.5, 6.5 -19 L6.5 17 C2.5 18.5, -1.5 18.5, -5.5 17 Z"
            className="sf-cactus-body"
          />
          <path d="M-3.5 16 L-3.5 -18.5 C-3.5 -22.5, -0.8 -23.5, 0.2 -22.8 L0.2 16.8 Z" className="sf-cactus-hi" />
          <path d="M-1.5 -21.5 L-1.5 16 M2.8 -21 L2.8 16" className="sf-cactus-rib" />
          {/* Small round offshoot bud on far right */}
          <ellipse cx="14.5" cy="12" rx="6" ry="6.2" className="sf-cactus-body" />
          <path d="M12.5 6.8 C12 10.5, 12.2 14, 13 17 M16.4 7 C17 10.5, 16.8 14, 16 17" className="sf-cactus-rib" />
          {/* Spines */}
          <path
            d="M-16 -2 L-18 -3 M-6.5 -13 L-8.5 -14 M7.5 -15 L9.5 -16 M17.5 -11 L19.5 -12 M20.5 10 L22.5 9"
            className="sf-cactus-spine"
          />
          {/* Pebbles & grass */}
          <path d="M-21 17 Q-23 11 -25 9 M-18 17 Q-19 12 -19.5 9 M5 18 Q6.5 13 8.5 11" className="sf-grass-blade" />
          <ellipse cx="-2" cy="18.5" rx="6.5" ry="3.2" className="sf-ford-stone" />
          <ellipse cx="7.5" cy="19.5" rx="4.2" ry="2.2" className="sf-ford-stone-alt" />
        </g>
      );
    }

    if (v === 3) {
      // Plump ribbed barrel cactus + prickly-pear pads + warm flower
      return (
        <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-cactus${hasLifeTrack ? lifeCls : ''}`} {...stageAttrs} data-cactus-variant="3">
          <ellipse cx="0" cy="16" rx="24" ry="5.8" className="sf-cast-shadow" />
          {/* Left angled prickly-pear pad */}
          <ellipse cx="-14" cy="4" rx="7.2" ry="10.5" transform="rotate(-18 -14 4)" className="sf-cactus-dark" />
          <ellipse cx="-19" cy="-6" rx="4.4" ry="6.2" transform="rotate(-26 -19 -6)" className="sf-cactus-body" />
          {/* Right angled pad */}
          <ellipse cx="14" cy="6" rx="6.8" ry="9.5" transform="rotate(16 14 6)" className="sf-cactus-body" />
          {/* Central plump ribbed barrel cactus */}
          <ellipse cx="0" cy="4" rx="12.5" ry="13.5" className="sf-cactus-body" />
          <path d="M-8 -4 C-9 2, -8 10, -5 16 M-3 -9 C-3.8 -1, -3.5 9, -2 17 M3 -9 C3.8 -1, 3.5 9, 2 17 M8 -4 C9 2, 8 10, 5 16" className="sf-cactus-rib" />
          {/* Sunlit highlight */}
          <ellipse cx="-4.2" cy="-1.5" rx="3.2" ry="6.5" className="sf-cactus-hi" />
          {/* Spines */}
          <path
            d="M-12.5 2 L-15 1 M12.5 2 L15 1 M-9 -6 L-11 -8 M9 -6 L11 -8 M20 2 L22.5 1"
            className="sf-cactus-spine"
          />
          {/* Blossom */}
          <g className={hasLifeTrack ? 'sf-bloom-accent' : undefined}>
            <circle cx="0" cy="-10" r="3.2" className="sf-cactus-bloom" />
            <circle cx="-2.8" cy="-8.5" r="2.1" className="sf-cactus-bloom" />
            <circle cx="2.8" cy="-8.5" r="2.1" className="sf-cactus-bloom" />
            <circle cx="0" cy="-9.2" r="1.2" fill="#fde68a" />
          </g>
          {/* Base pebbles & dry blades */}
          <path d="M-22 15 Q-24 10 -26 8 M19 15 Q22 10 24 8" className="sf-grass-blade" />
          <ellipse cx="-10" cy="16" rx="5.5" ry="2.8" className="sf-ford-stone" />
          <ellipse cx="8" cy="16.5" rx="5" ry="2.6" className="sf-ford-stone-alt" />
        </g>
      );
    }

    // Variant 0 (signature cluster from user mockup): tall two-arm saguaro + small round barrel bud + pebbles & grass
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-cactus${hasLifeTrack ? lifeCls : ''}`} {...stageAttrs} data-cactus-variant="0">
        <ellipse cx="1" cy="19.5" rx="25" ry="6" className="sf-cast-shadow" />
        {/* Left upturned arm */}
        <path
          d="M-6 2 C-15 2, -21 -1, -21 -10 C-21 -15, -17.5 -17.5, -14.5 -17.5 C-11.5 -17.5, -10.5 -14.5, -10.5 -9.5 C-10.5 -6.5, -8.5 -5, -6 -5 Z"
          className="sf-cactus-body"
        />
        <path d="M-15.5 -14.5 C-15.5 -8.5, -14 -4, -9 -2.5" className="sf-cactus-rib" />
        {/* Right upturned arm */}
        <path
          d="M6 -2 C14.5 -2, 20 -5, 20 -13.5 C20 -18, 17 -20.5, 14 -20.5 C11 -20.5, 10 -17.5, 10 -13 C10 -10, 8 -8.5, 6 -8.5 Z"
          className="sf-cactus-body"
        />
        <path d="M15 -17.5 C15 -12, 13.5 -7.5, 9 -6" className="sf-cactus-rib" />
        {/* Main ribbed saguaro column */}
        <path
          d="M-7.5 17 L-7.5 -21 C-7.5 -28.5, 7.5 -28.5, 7.5 -21 L7.5 17 C2.5 18.8, -2.5 18.8, -7.5 17 Z"
          className="sf-cactus-body"
        />
        {/* Sunlit left highlight band */}
        <path d="M-5 16.5 L-5 -20.5 C-5 -25.2, -1.8 -26.5, -0.5 -25.8 L-0.5 17.2 Z" className="sf-cactus-hi" />
        {/* Vertical cactus ribs */}
        <path d="M-2.6 -24.5 L-2.6 16.8 M2.6 -24.5 L2.6 16.8" className="sf-cactus-rib" />
        {/* Companion small round cactus bud + tiny offshoot on lower right */}
        <g transform="translate(14.5, 10.5)">
          <path d="M5.5 0 C9 0, 11.5 -2, 11.5 -5.5 C11.5 -7.5, 9.8 -8.5, 8.2 -8.5 C6.8 -8.5, 6.2 -7, 6.2 -4.8 C6.2 -3.6, 5.6 -3, 4.8 -3 Z" className="sf-cactus-body" />
          <ellipse cx="0" cy="1" rx="8.2" ry="7.8" className="sf-cactus-body" />
          <path d="M-3.2 -5.5 C-4 -1, -3.8 4, -2.8 8 M2.8 -5.5 C3.6 -1, 3.4 4, 2.4 8" className="sf-cactus-rib" />
          <path d="M-7 -2 L-9 -3 M7 3 L9 2 M0 -7 L0 -9" className="sf-cactus-spine" />
        </g>
        {/* Crisp tiny spines */}
        <path
          d="M-8.5 -16 L-10.5 -17 M-8.5 7 L-10.5 6.5 M8.5 -18 L10.5 -19 M-21.5 -11 L-23.5 -12 M20.5 -14 L22.5 -15 M-2 -27 L-3.2 -29.5 M3 -26.8 L4.4 -29"
          className="sf-cactus-spine"
        />
        {/* Sharp grass tufts & smooth desert pebbles at base */}
        <path d="M-18 18 Q-21 11 -24 8 M-15 18 Q-16 11 -18 7 M-12 18 Q-11 12 -10 9" className="sf-grass-blade" />
        <ellipse cx="-10" cy="18.2" rx="7.2" ry="3.6" className="sf-ford-stone" />
        <path d="M-13.5 16.8 Q-10 15.6 -6.5 17" className="sf-stone-hi" />
        <ellipse cx="0.5" cy="19.8" rx="4.6" ry="2.4" className="sf-ford-stone-alt" />
      </g>
    );
  }

  if (prop.kind === 'termiteMound') {
    return (
      <g transform={tf} opacity={op} className="sf-prop sf-termite">
        <ellipse cx="0" cy="18" rx="22" ry="6" className="sf-cast-shadow" />
        {/* Side shoulder buttress */}
        <path
          d="M-19 16 C-18 6, -13 -3, -9 -4 C-5 -3, -3 6, -2 16 Z"
          className="sf-cliff-wall"
        />
        {/* Tall sculpted cathedral clay chimney */}
        <path
          d="M-12 17 C-12 4, -8 -16, -2 -26 C2 -28, 6 -21, 9 -7 C13 -10, 17 -4, 18 16 C10 19, -4 19, -12 17 Z"
          className="sf-cliff-spire"
        />
        {/* Sunlit clay crest & weathered fissures */}
        <path
          d="M-5 15 C-5 2, -3 -12, -1 -22 C2 -18, 4 -5, 4 15 Z"
          className="sf-cliff-top"
        />
        <path
          d="M-7 4 L-6 14 M1 -12 L1 12 M8 1 L9 14 M-13 6 L-12 14"
          className="sf-cliff-crack"
        />
        {/* Tiny savanna grass tufts around the mound base */}
        <path d="M-21 17 Q-23 11 -26 8 M16 17 Q19 11 22 9 M14 17 Q15 10 16 7" className="sf-grass-blade" />
      </g>
    );
  }

  if (prop.kind === 'cliff') {
    if (v === 1) {
      // Stepped terracotta canyon wall framing the outer margin
      return (
        <g transform={tf} opacity={op} className="sf-prop sf-cliff">
          <path d="M-8 56 L42 52 L56 34 L48 16 L-8 10 Z" className="sf-cast-shadow" />
          {/* Lower faceted sandstone shelf */}
          <path
            d="M-8 -44 L44 -34 L56 -14 L50 18 L34 46 L-8 52 Z"
            className="sf-cliff-wall"
          />
          <path d="M12 -22 L10 38 M28 -14 L25 40 M42 -6 L38 26 M20 8 L22 44" className="sf-cliff-crack" />
          {/* Sunlit angular mesa plateau cap */}
          <path
            d="M-8 -52 L48 -42 L58 -24 L36 -16 L12 -18 L-8 -28 Z"
            className="sf-cliff-top"
          />
          <path d="M-2 -45 L44 -36 L50 -25 L34 -20" className="sf-cliff-rim" />
        </g>
      );
    }

    // Terraced sandstone canyon bluff with vertical strata & rocky pinnacle
    return (
      <g transform={tf} opacity={op} className="sf-prop sf-cliff">
        <path d="M-8 54 L46 50 L62 32 L54 14 L-8 8 Z" className="sf-cast-shadow" />
        {/* Faceted vertical canyon wall */}
        <path
          d="M-8 -22 L42 -12 L58 10 L54 36 L34 48 L-8 50 Z"
          className="sf-cliff-wall"
        />
        <path d="M8 -6 L6 42 M24 -2 L22 44 M40 6 L37 36 M16 14 L18 44 M48 12 L46 32" className="sf-cliff-crack" />
        {/* Sunlit stepped sandy terrace */}
        <path
          d="M-8 -36 L44 -24 L56 -4 L36 6 L10 4 L-8 -8 Z"
          className="sf-cliff-top"
        />
        <path d="M-2 -29 L40 -18 L48 -6 L34 1" className="sf-cliff-rim" />
        {/* Sculpted terracotta spire / buttress rising from terrace */}
        <path
          d="M6 -14 L15 -42 L21 -44 L29 -12 L18 -8 Z"
          className="sf-cliff-spire"
        />
        <path d="M18 -41 L20 -11 M12 -26 L11 -14" className="sf-cliff-crack" />
      </g>
    );
  }

  if (prop.kind === 'acacia') {
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-acacia${lifeCls}`} {...stageAttrs}>
        {/* Soft flat ground cast shadow */}
        <ellipse cx="0" cy="24" rx="34" ry="8" className="sf-cast-shadow" />
        {/* Fresh savanna grass tuft sprouting beneath living acacia shade */}
        {lush && (
          <g className="sf-life-under">
            <path d="M-16 24 Q-19 18 -22 15 M-12 24 Q-13 18 -14 14 M11 24 Q14 18 17 15 M15 24 Q19 19 22 17" className="sf-life-blade" />
          </g>
        )}
        {/* Crooked multi-fork savannah trunk + resting dry-season twig crown */}
        <path
          d="M-5 24 Q-3 12 -2 -1 L-17 -14 L-12 -16 L-1 -5 L1 -17 L5 -17 L4 -5 L18 -13 L21 -10 L4 2 Q5 14 7 24 Q1 22 -5 24 Z"
          className="sf-trunk"
        />
        {hasLifeTrack && (
          <path
            d="M-14 -13 L-27 -17 M-15 -14 L-21 -21 M-24 -16 L-31 -14 M-1 -16 L-8 -22 M4 -16 L12 -23 M18 -12 L29 -17 M19 -11 L25 -20 M27 -16 L34 -14"
            className="sf-dry-branch"
          />
        )}
        {/* Flat umbrella canopy: fades & fills smoothly from dormant sparse grey-olive crown to lush living green */}
        {(() => {
          const sways = savannaShouldSway(prop.x, prop.y, 0.48);
          return (
            <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '0px -10px', ...savannaSwayVars(prop.x, prop.y, 6.4, 3.2) } : undefined}>
          <g className={hasLifeTrack ? 'sf-canopy' : undefined} style={hasLifeTrack ? { transformOrigin: '0px -16px' } : undefined}>
            <path
              d="M-36 -13 C-38 -20, -24 -24, -10 -22 C-2 -27, 14 -26, 22 -21 C34 -22, 41 -17, 37 -11 C25 -8, -24 -8, -36 -13 Z"
              className="sf-leaf-dark"
            />
            <path
              d="M-32 -16 C-33 -23, -18 -27, -6 -24 C3 -30, 18 -29, 25 -22 C35 -23, 38 -17, 32 -13 C18 -11, -18 -11, -32 -16 Z"
              className="sf-leaf-mid"
            />
            <ellipse cx="-14" cy="-21" rx="11" ry="3.5" className="sf-leaf-light" />
            <ellipse cx="9" cy="-23" rx="12" ry="3.8" className="sf-leaf-light" />
            <path d="M-21 -18 Q-14 -21 -7 -18 M3 -19 Q11 -22 18 -19" className="sf-leaf-vein" />
            {hasLifeTrack && (
              <g className="sf-bloom-accent">
                <circle cx="-18" cy="-19" r="1.7" className="sf-life-flower cream" />
                <circle cx="-4" cy="-24" r="1.5" className="sf-life-flower gold" />
                <circle cx="15" cy="-21" r="1.6" className="sf-life-flower cream" />
              </g>
            )}
            </g>
          </g>
          );
        })()}
      </g>
    );
  }

  if (prop.kind === 'baobab') {
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-baobab${lifeCls}`} {...stageAttrs}>
        <ellipse cx="0" cy="28" rx="28" ry="7.5" className="sf-cast-shadow" />
        {lush && (
          <g className="sf-life-under">
            <path d="M-20 28 Q-23 22 -26 19 M-17 28 Q-18 22 -19 18 M17 28 Q20 22 23 19 M20 28 Q23 23 25 21" className="sf-life-blade" />
          </g>
        )}
        {/* Swollen bottle-shaped grey-brown baobab trunk with flared roots and 3 gnarled limbs */}
        <path
          d="M-16 28 C-17 19, -12 8, -9 -10 L-20 -20 L-16 -23 L-6 -14 L-1 -26 L3 -26 L6 -14 L18 -22 L21 -19 L9 -9 C11 8, 16 19, 15 28 C6 25, -6 25, -16 28 Z"
          className="sf-baobab-trunk"
        />
        <path d="M-6 20 C-7 10, -5 1, -4 -7 M5 19 C6 9, 5 1, 3 -7" className="sf-trunk-crack" />
        <path d="M-8 5 C-8 0, -6 -5, -5 -9" className="sf-baobab-hi" />
        {hasLifeTrack && (
          <path
            d="M-18 -21 L-24 -25 M-16 -22 L-19 -28 M-1 -25 L-7 -31 M2 -25 L8 -31 M18 -21 L25 -24 M17 -20 L21 -27"
            className="sf-dry-branch"
          />
        )}
        {/* Three distinct clustered leafy pads capping the splayed branches */}
        {(() => {
          const sways = savannaShouldSway(prop.x, prop.y, 0.45);
          return (
            <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '0px -18px', ...savannaSwayVars(prop.x, prop.y, 6.8, 3.4) } : undefined}>
          <g transform="translate(-17, -21)">
            <g className={hasLifeTrack ? 'sf-canopy' : undefined}>
              <ellipse cx="0" cy="1.5" rx="10" ry="5.5" className="sf-leaf-dark" />
              <ellipse cx="-1" cy="-0.5" rx="8.5" ry="4.5" className="sf-leaf-mid" />
              <ellipse cx="-2" cy="-2" rx="4.5" ry="2.4" className="sf-leaf-light" />
            </g>
          </g>
          <g transform="translate(17, -20)">
            <g className={hasLifeTrack ? 'sf-canopy' : undefined}>
              <ellipse cx="0" cy="1.5" rx="10" ry="5.5" className="sf-leaf-dark" />
              <ellipse cx="1" cy="-0.5" rx="8.5" ry="4.5" className="sf-leaf-mid" />
              <ellipse cx="2" cy="-2" rx="4.5" ry="2.4" className="sf-leaf-light" />
            </g>
          </g>
          <g transform="translate(1, -28)">
            <g className={hasLifeTrack ? 'sf-canopy' : undefined}>
              <ellipse cx="0" cy="1.5" rx="13" ry="6.5" className="sf-leaf-dark" />
              <ellipse cx="0" cy="-0.5" rx="11" ry="5.2" className="sf-leaf-mid" />
              <ellipse cx="-2" cy="-2.5" rx="6" ry="2.8" className="sf-leaf-light" />
              {hasLifeTrack && (
                <g className="sf-bloom-accent">
                  <circle cx="-5" cy="-1.5" r="1.7" className="sf-life-flower cream" />
                  <circle cx="5" cy="-0.5" r="1.5" className="sf-life-flower cream" />
                </g>
              )}
            </g>
          </g>
        </g>
          );
        })()}
      </g>
    );
  }

  if (prop.kind === 'lizardRock') {
    return (
      <g transform={tf} opacity={op} className="sf-prop sf-lizard">
        <ellipse cx="0" cy="8.5" rx="22" ry="5.5" className="sf-cast-shadow" />
        {/* Warm desert sandstone slab */}
        <path d="M-20 7 C-21 -1, -11 -6, 2 -5 C15 -4, 21 1, 19 7 Z" className="sf-ford-stone" />
        <path d="M-12 -2 C-5 -4.5, 5 -4, 12 -1.5" className="sf-stone-hi" />
        <ellipse cx="-19" cy="6.5" rx="4" ry="2.4" className="sf-ford-stone-alt" />
        {/* Cute basking agama lizard perched cleanly on the sunlit rock */}
        <g transform="translate(-1, -5)">
          {/* Curved tail */}
          <path d="M7 1 Q16 0 21 -4" className="sf-lizard-tail" />
          {/* Splayed tiny legs */}
          <path d="M-4 1 L-7 4 M4 1 L7 4 M-6 -1 L-9 -3 M3 -1 L6 -3" className="sf-lizard-limbs" />
          {/* Body & pointed head */}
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
        <ellipse cx="0" cy="9" rx="18" ry="4.6" className="sf-cast-shadow" />
        {/* Dry woody scrub skeleton visible when foliage is resting/sparse at low progress */}
        {hasLifeTrack && (
          <path
            d="M0 7 L-1 -3 M-1 3 Q-8 -1 -12 -6 M1 3 Q8 -1 12 -6 M0 0 L-5 -9 M1 0 L6 -9"
            className="sf-dry-branch"
          />
        )}
        {(() => {
          const sways = savannaShouldSway(prop.x, prop.y, 0.32);
          return (
            <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '0px 4px', ...savannaSwayVars(prop.x, prop.y, 6.0, 3.4) } : undefined}>
              <g className={hasLifeTrack ? 'sf-canopy' : undefined} style={hasLifeTrack ? { transformOrigin: '0px 2px' } : undefined}>
                {/* Layer 1: dark olive scrub shadow */}
                <path
                  d="M-16 4 C-19 -2, -13 -9, -6 -7 C-3 -14, 7 -14, 10 -7 C16 -8, 19 -1, 15 4 C9 7, -9 7, -16 4 Z"
                  className="sf-leaf-dark"
                />
                {/* Layer 2: mid savanna olive */}
                <path
                  d="M-12 1 C-14 -5, -8 -9, -3 -7 C0 -13, 8 -12, 10 -6 C14 -7, 15 -1, 12 3 C6 5, -6 5, -12 1 Z"
                  className="sf-leaf-mid"
                />
                <ellipse cx="-2" cy="-6" rx="5.5" ry="3.2" className="sf-leaf-light" />
                {v === 0 && (
                  <g className={hasLifeTrack ? 'sf-bloom-accent' : undefined}>
                    <circle cx="-6" cy="1" r="1.5" className="sf-berry-ochre" />
                    <circle cx="6" cy="0" r="1.5" className="sf-berry-ochre" />
                  </g>
                )}
                {hasLifeTrack && (
                  <g className="sf-bloom-accent">
                    <circle cx="1" cy="-6.5" r="1.5" className="sf-life-flower cream" />
                    <circle cx="-7" cy="-3.2" r="1.3" className="sf-life-flower gold" />
                  </g>
                )}
              </g>
            </g>
          );
        })()}
      </g>
    );
  }

  if (prop.kind === 'thornBush') {
    const sways = savannaShouldSway(prop.x, prop.y, 0.28);
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-prop sf-thorn${lifeCls}`} {...stageAttrs}>
        <ellipse cx="0" cy="8" rx="15" ry="4" className="sf-cast-shadow" />
        <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '0px 6px', ...savannaSwayVars(prop.x, prop.y, 6.2, 3.2) } : undefined}>
          <path d="M0 7 L-2 -2 M0 7 L2 -1" className="sf-thorn-stem" />
          <path d="M-1 2 Q-9 -4 -14 -9 M-6 -2 L-11 0 M1 1 Q9 -5 14 -10 M6 -3 L11 -1 M0 -1 L-4 -12 M0 -2 L5 -12" className="sf-thorn-twig" />
          <g className={hasLifeTrack ? 'sf-canopy' : undefined} style={hasLifeTrack ? { transformOrigin: '0px -4px' } : undefined}>
            <ellipse cx="-12" cy="-8" rx="2.5" ry="1.4" transform="rotate(-28 -12 -8)" className="sf-leaf-mid" />
            <ellipse cx="12" cy="-9" rx="2.4" ry="1.4" transform="rotate(24 12 -9)" className="sf-leaf-mid" />
            <ellipse cx="4" cy="-11" rx="2.2" ry="1.3" className="sf-leaf-light" />
            <ellipse cx="-6" cy="-6" rx="2.2" ry="1.3" transform="rotate(-18 -6 -6)" className="sf-leaf-light" />
            <ellipse cx="7" cy="-5" rx="2.1" ry="1.2" transform="rotate(20 7 -5)" className="sf-leaf-mid" />
            {hasLifeTrack && (
              <g className="sf-bloom-accent">
                <circle cx="-11" cy="-9" r="1.4" className="sf-life-flower cream" />
                <circle cx="5" cy="-12" r="1.3" className="sf-life-flower gold" />
              </g>
            )}
          </g>
        </g>
      </g>
    );
  }

  if (prop.kind === 'dryGrass') {
    const blades = v === 0 ? 5 : 4;
    const sways = savannaShouldSway(prop.x, prop.y, 0.28);
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-dry-grass${lifeCls}`} {...stageAttrs}>
        <ellipse cx="0" cy="5.5" rx="11" ry="2.6" className="sf-cast-shadow" />
        <g className={sways ? 'jf-sway jf-sway-soft' : undefined} style={sways ? { transformOrigin: '0px 5px', ...savannaSwayVars(prop.x, prop.y, 5.1, 3.0) } : undefined}>
          <path
            d={
              blades === 5
                ? 'M-2 5 Q-7 -2 -12 -7 M-1 5 Q-4 -4 -6 -11 M0 5 Q0 -5 1 -13 M1 5 Q5 -4 8 -10 M3 5 Q8 -1 13 -5'
                : 'M-2 5 Q-7 -2 -11 -7 M0 5 Q-2 -5 -3 -11 M1 5 Q3 -5 5 -11 M3 5 Q8 -2 11 -6'
            }
            className="sf-grass-blade"
          />
          {v === 0 && (
            <circle
              cx="1"
              cy="-13.2"
              r="1.5"
              className={`sf-life-flower gold${hasLifeTrack ? ' sf-bloom-accent' : ''}`}
            />
          )}
        </g>
      </g>
    );
  }

  if (prop.kind === 'crackedEarth') {
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-cracked-earth${lifeCls}`}>
        <path
          d="M-18 -2 L-6 1 L5 -4 L16 2 M-6 1 L-10 10 L-19 13 M-6 1 L3 9 L12 11 M5 -4 L8 -11 M-11 -9 L-6 1"
          className="sf-crack-line"
        />
      </g>
    );
  }

  if (prop.kind === 'sandHollow') {
    return (
      <g transform={tf} opacity={op} style={propStyle} className={`sf-sand-hollow${lifeCls}`}>
        <ellipse cx="0" cy="0" rx="22" ry="7.5" className="sf-hollow-fill" />
        <path d="M-13 -2 Q0 -5.5 14 -1.5" className="sf-hollow-rim" />
      </g>
    );
  }

  // Smooth sand stone with tiny dry (or sprouting green) blade
  return (
    <g transform={tf} opacity={op} style={propStyle} className={`sf-sand-stone${lifeCls}`} {...stageAttrs}>
      <ellipse cx="0" cy="4.2" rx="9" ry="3" className="sf-cast-shadow" />
      <path d="M-8 3 C-8 -2, -2 -4, 3 -3 C8 -2, 9 1, 7 3.5 Z" className="sf-ford-stone" />
      <path d="M-4 -1.8 C-1 -2.6, 3 -2.2, 5 -0.8" className="sf-stone-hi" />
      <path d="M6 3 Q9 -1 11 -4" className="sf-grass-blade" />
      {lush && <path d="M-7 3.5 Q-9 -1 -11 -3.5 M-5 3.5 Q-6 -1.5 -6 -4" className="sf-life-blade" />}
    </g>
  );
}
