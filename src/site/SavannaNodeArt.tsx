import type { SiteLesson } from '../content-model/siteData';
import { IconBook, IconCheck, IconStar, IconTrophy } from './icons';

export type SavannaNodeVariant = '0' | '1' | '2' | '3' | 'cairn';
export type SavannaNodeVisualState = 'done' | 'current' | 'open' | 'locked';

export function resolveSavannaNodeVariant(
  globalIndex: number,
  kind: 'lesson' | 'review',
): SavannaNodeVariant {
  if (kind === 'review') return 'cairn';
  const idx = Math.abs(Math.trunc(globalIndex)) % 4;
  return String(idx) as SavannaNodeVariant;
}

export function resolveSavannaNodeState(opts: {
  done: boolean;
  isCur: boolean;
  locked: boolean;
}): SavannaNodeVisualState {
  if (opts.locked) return 'locked';
  if (opts.done) return 'done';
  if (opts.isCur) return 'current';
  return 'open';
}

/**
 * Illustrated ink-and-gouache waypoint stone/earth marker for Classic Path (data-biome="savanna").
 * Preserves the exact footprint and hit target while embedding each distinct marker into the savanna soil.
 */
export function SavannaNodeArt({
  variant,
  state,
  kind,
  lesson,
  indexInUnit,
}: {
  variant: SavannaNodeVariant;
  state: SavannaNodeVisualState;
  kind: 'lesson' | 'review';
  lesson?: SiteLesson;
  indexInUnit: number;
}) {
  const numLabel = indexInUnit + 1;
  const isPractice = kind === 'lesson' && !!lesson?.exercises.length;
  const isCompleted = state === 'done';
  const isCurrent = state === 'current';
  const isLocked = state === 'locked';

  return (
    <span className="sn-marker" data-variant={variant} data-state={state}>
      <svg
        className="sn-marker-svg"
        viewBox="-48 -40 96 84"
        width="96"
        height="84"
        aria-hidden="true"
      >
        {/* Grounding clearing wash, ambient shadow & directional contact shadow cast bottom-right */}
        <ellipse cx="1" cy="14" rx="43" ry="18" className="sn-clearing-dust" />
        <ellipse cx="2.5" cy="19.5" rx="39" ry="14" className="sn-shadow-ambient" />
        <ellipse cx="2" cy="14" rx="34" ry="11.5" className="sn-shadow-contact" />

        {/* Soft unbordered earth berm where trail meets stone base */}
        <path
          d="M-39 7 C-41 -5, -27 -16, 0 -16 C28 -16, 41 -4, 39 8 C37 20, 21 27, 0 27 C-22 27, -37 19, -39 7 Z"
          className="sn-soil-collar"
        />

        {/* Active focal glow ring nested calmly around stone perimeter (no neon/pulse) */}
        {isCurrent && (
          <ellipse cx="0" cy="-4.5" rx="40.5" ry="25.5" className="sn-cur-rim" />
        )}

        {/* Variant 0: Irregular river-worn sandstone boulder pad */}
        {variant === '0' && (
          <g className="sn-stone-body">
            <path
              d="M-35 0 C-34 11, -23 18, -7 20 C11 22, 27 17, 34 7 L34 -3 C32 7, 17 15, -3 15 C-21 15, -33 9, -35 -2 Z"
              className="sn-stone-bevel"
            />
            <path
              d="M-35 -6 C-35 -18, -24 -25, -8 -26 C7 -27, 25 -23, 33 -13 C37 -6, 35 6, 25 12 C14 17, -9 17, -23 13 C-32 10, -35 2, -35 -6 Z"
              className="sn-stone-face"
            />
            <path
              d="M-27 -10 C-23 -19, -10 -23, 5 -22 C18 -21, 27 -15, 28 -7 C24 1, 9 5, -6 4 C-20 3, -28 -2, -27 -10 Z"
              className="sn-stone-face-hi"
            />
            <path
              d="M-25 -7 C-23 -15, -13 -19, -1 -19 C12 -19, 23 -14, 24 -6 C25 2, 14 7, -1 7 C-15 7, -26 1, -25 -7 Z"
              className="sn-inner-groove"
            />
            <path d="M-27 -12 C-21 -20, -8 -23, 7 -22" className="sn-rim-hi" />
            <path d="M-23 3 Q-17 6 -12 5 M17 -14 Q22 -12 24 -9" className="sn-grain" />
            <ellipse cx="-29" cy="14" rx="5.4" ry="3" transform="rotate(-12 -29 14)" className="sn-pebble" />
            <ellipse cx="-21.5" cy="19" rx="3.2" ry="2" className="sn-pebble-alt" />
            <ellipse cx="29" cy="12" rx="4.4" ry="2.7" transform="rotate(14 29 12)" className="sn-pebble-alt" />
          </g>
        )}

        {/* Variant 1: Chamfered octagonal carved sandstone slab */}
        {variant === '1' && (
          <g className="sn-stone-body">
            <path
              d="M-32 3 L-20 14 Q0 15.5 20 14 L32 3 L32 10 L20 21 Q0 22.5 -20 21 L-32 10 Z"
              className="sn-stone-bevel"
            />
            <path d="M-20 14 L-20 21 M20 14 L20 21" className="sn-bevel-crease" />
            <path
              d="M-32 -12 L-20 -25 Q0 -26.5 20 -25 L32 -12 Q33.5 -4.5 32 3 L20 14 Q0 15.5 -20 14 L-32 3 Q-33.5 -4.5 -32 -12 Z"
              className="sn-stone-face"
            />
            <path
              d="M-26 -11 L-17 -21 Q0 -22.5 17 -21 L26 -11 L25 0 L16 8 Q0 9 -17 8 L-26 0 Z"
              className="sn-stone-face-hi"
            />
            <path
              d="M-24 -10 L-15 -19 L15 -19 L24 -10 L24 -1 L15 7 L-15 7 L-24 -1 Z"
              className="sn-inner-groove"
            />
            <path d="M-27 -13 L-18 -22 L8 -22" className="sn-rim-hi" />
            <path d="M21 -19 L25 -15 M-22 3 L-17 6" className="sn-grain" />
            <ellipse cx="30" cy="14" rx="4.6" ry="2.8" transform="rotate(10 30 14)" className="sn-pebble" />
            <ellipse cx="-30" cy="12" rx="3.8" ry="2.3" transform="rotate(-15 -30 12)" className="sn-pebble-alt" />
          </g>
        )}

        {/* Variant 2: Cobble-ringed sunken clay hearth stone */}
        {variant === '2' && (
          <g className="sn-stone-body">
            <path
              d="M-33 2 C-31 14, -18 22, 0 22 C18 22, 31 14, 33 2 L33 -4 C31 7, 18 14, 0 14 C-18 14, -31 7, -33 -4 Z"
              className="sn-stone-bevel"
            />
            {/* Distinct perimeter cobbles forming a scalloped stone-ring silhouette */}
            <ellipse cx="-24" cy="-16" rx="10" ry="6.8" transform="rotate(-24 -24 -16)" className="sn-cobble" />
            <ellipse cx="24" cy="-16" rx="10" ry="6.8" transform="rotate(24 24 -16)" className="sn-cobble-alt" />
            <ellipse cx="-31" cy="-3" rx="8.2" ry="7" transform="rotate(-8 -31 -3)" className="sn-cobble-alt" />
            <ellipse cx="31" cy="-3" rx="8.2" ry="7" transform="rotate(8 31 -3)" className="sn-cobble" />
            <ellipse cx="-21" cy="10" rx="9.5" ry="6.5" transform="rotate(18 -21 10)" className="sn-cobble" />
            <ellipse cx="21" cy="10" rx="9.5" ry="6.5" transform="rotate(-18 21 10)" className="sn-cobble-alt" />
            <ellipse cx="0" cy="-21" rx="12" ry="5.8" className="sn-cobble" />
            {/* Recessed inner clay medallion */}
            <ellipse cx="0" cy="-5.5" rx="27" ry="18" className="sn-stone-face" />
            <ellipse cx="0" cy="-6" rx="22" ry="14" className="sn-hearth-ring" />
            <ellipse cx="-1" cy="-6.8" rx="19" ry="11.5" className="sn-stone-face-hi" />
            <path d="M-21 -12 C-15 -18, -5 -20, 8 -19" className="sn-rim-hi" />
            <ellipse cx="-27" cy="16" rx="4.2" ry="2.5" transform="rotate(-8 -27 16)" className="sn-pebble-alt" />
            <ellipse cx="27" cy="16" rx="4.6" ry="2.8" transform="rotate(10 27 16)" className="sn-pebble" />
          </g>
        )}

        {/* Variant 3: Tapered acacia-timber & travertine shield milestone */}
        {variant === '3' && (
          <g className="sn-stone-body">
            <path
              d="M-33 -6 C-31 1, -28 7, -23 13 C-15 17, 15 17, 23 13 C28 7, 31 1, 33 -6 L33 1 C30 9, 27 15, 22 19 C14 23, -14 23, -22 19 C-27 15, -30 9, -33 1 Z"
              className="sn-stone-bevel"
            />
            <path
              d="M-33 -13 C-32 -23, -18 -27, 0 -27 C18 -27, 32 -23, 33 -13 C33 -7, 30 -3, 28 -1 C30 2, 29 8, 23 13 C15 17, -15 17, -23 13 C-29 8, -30 2, -28 -1 C-30 -3, -33 -7, -33 -13 Z"
              className="sn-stone-face"
            />
            <path
              d="M-25 -13 C-23 -20, -12 -23, 2 -23 C16 -23, 25 -18, 26 -11 C25 -3, 22 4, 15 7 C6 10, -8 10, -17 7 C-24 3, -27 -5, -25 -13 Z"
              className="sn-stone-face-hi"
            />
            {/* Binding notches & subtle horizontal travertine/timber grain */}
            <path d="M-28 -1 L-23 -1 M23 -1 L28 -1" className="sn-notch-mark" />
            <path d="M-21 -15 Q0 -17.5 20 -14 M-18 4 Q0 6.5 18 4" className="sn-grain" />
            <path
              d="M-25 -12 C-24 -18, -14 -21, 0 -21 C14 -21, 24 -18, 25 -12 C25 -5, 22 2, 17 7 C11 10, -11 10, -17 7 C-22 2, -25 -5, -25 -12 Z"
              className="sn-inner-groove"
            />
            <path d="M-27 -15 C-22 -22, -9 -24, 7 -23.5" className="sn-rim-hi" />
            <ellipse cx="-26" cy="15" rx="4.5" ry="2.7" transform="rotate(-14 -26 15)" className="sn-pebble" />
            <ellipse cx="26" cy="15" rx="3.9" ry="2.4" transform="rotate(14 26 15)" className="sn-pebble-alt" />
          </g>
        )}

        {/* Cairn milestone for Review nodes: two-tiered stepped plinth & altar cap */}
        {variant === 'cairn' && (
          <g className="sn-stone-body">
            {/* Lower wide foundation stone plinth */}
            <path
              d="M-38 2 C-38 14, -22 22, 0 22 C22 22, 38 14, 38 2 L38 -4 C37 7, 21 15, 0 15 C-21 15, -37 7, -38 -4 Z"
              className="sn-stone-bevel"
            />
            <path
              d="M-38 -4 C-38 -15, -23 -22, 0 -22 C23 -22, 38 -15, 38 -4 C38 7, 22 15, 0 15 C-22 15, -38 7, -38 -4 Z"
              className="sn-hearth-ring"
            />
            {/* Raised upper cairn altar cap */}
            <path
              d="M-30 -2 C-29 8, -17 14, 0 14 C17 14, 29 8, 30 -2 L30 -7 C29 3, 17 9, 0 9 C-17 9, -29 3, -30 -7 Z"
              className="sn-stone-bevel"
            />
            <path
              d="M-30 -8 C-30 -21, -17 -29, 0 -29 C17 -29, 30 -21, 30 -8 C30 3, 17 10, 0 10 C-17 10, -30 3, -30 -8 Z"
              className="sn-stone-face"
            />
            <path
              d="M-23 -12 C-19 -21, -8 -25, 6 -24 C17 -23, 24 -16, 24 -9 C20 -1, 8 3, -6 2 C-18 1, -24 -4, -23 -12 Z"
              className="sn-stone-face-hi"
            />
            <ellipse cx="0" cy="-9" rx="22.5" ry="13.5" className="sn-inner-groove" />
            <path d="M-23 -15 C-18 -23, -6 -26, 8 -25" className="sn-rim-hi" />
            {/* Stacked cairn shoulder stones */}
            <ellipse cx="-32" cy="8" rx="5.2" ry="3.4" transform="rotate(-14 -32 8)" className="sn-pebble" />
            <ellipse cx="-31" cy="3.5" rx="3.1" ry="2" transform="rotate(-8 -31 3.5)" className="sn-pebble-alt" />
            <ellipse cx="32" cy="8" rx="5" ry="3.2" transform="rotate(14 32 8)" className="sn-pebble" />
          </g>
        )}

        {/* Foreground ground integration: drifted sand & warm grass lapping over lower bevel */}
        <g className="sn-ground-lap">
          <path d="M-28 13 Q-17 17 -4 16 Q-14 21 -26 17 Z" className="sn-sand-lap" />
          <path d="M5 17 Q19 17 29 12 Q22 20 8 20 Z" className="sn-sand-lap" />
          <path d="M-33 11 Q-36 5 -38 1 M-30 13 Q-31 7 -31 3" className="sn-grass-blade" />
          <path d="M32 11 Q35 6 37 2 M29 13 Q31 8 32 4" className="sn-grass-blade" />
          {(isCompleted || isCurrent) && (
            <>
              <path d="M-35 9 Q-39 4 -41 1" className="sn-grass-blade-soft" />
              <path d="M35 9 Q38 4 40 1" className="sn-grass-blade-soft" />
            </>
          )}
        </g>

        {/* Modest carved stone clasp on locked stones (no giant padlock) */}
        {isLocked && (
          <path d="M-6 11 L6 11" className="sn-lock-clasp" />
        )}
      </svg>

      {/* Crisp centered numeral + calm inlaid symbol/completion cue inside the stone face */}
      <span className="sn-face-content">
        {kind === 'review' ? (
          <span className={`sn-face-trophy${isCompleted ? ' is-done' : ''}`}>
            <IconTrophy size={isCompleted ? 19 : 21} />
            {isCompleted && (
              <span className="sn-done-inlay is-review" aria-hidden="true">
                <IconCheck size={11} />
              </span>
            )}
          </span>
        ) : (
          <span className="sn-face-lesson">
            {isCompleted ? (
              <span className="sn-done-inlay" aria-hidden="true">
                <IconCheck size={12} />
              </span>
            ) : (
              <span className="sn-face-glyph" aria-hidden="true">
                {isPractice ? <IconStar size={11} /> : <IconBook size={11} />}
              </span>
            )}
            <span className="sn-face-num tabnum">{numLabel}</span>
          </span>
        )}
      </span>
    </span>
  );
}
