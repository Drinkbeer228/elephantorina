import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  computeProgressFraction,
  computeProgressPercent,
  extractProgressStepMarkers,
  normalizeProgressAriaValues,
  type LessonProgressBiome,
  type ProgressStepMarker,
  type ProgressStepStatus,
} from './lessonProgressModel';

export interface LessonProgressBarProps {
  current: number;
  total: number;
  biome: LessonProgressBiome;
  ariaLabel: string;
  stepStatuses?: readonly ProgressStepStatus[];
}

const SAVANNA_FOOTPRINTS = [
  { pos: 0.14, y: 69 },
  { pos: 0.28, y: 58 },
  { pos: 0.42, y: 68 },
  { pos: 0.56, y: 59 },
  { pos: 0.70, y: 68 },
  { pos: 0.83, y: 60 },
] as const;

const BAMBOO_NODES = [
  { pos: 0.2, leaves: 'top' as const },
  { pos: 0.4, leaves: 'bottom' as const },
  { pos: 0.6, leaves: 'both' as const },
  { pos: 0.8, leaves: 'top' as const },
  { pos: 0.96, leaves: 'tip' as const },
];

export function LessonProgressBar({
  current,
  total,
  biome,
  ariaLabel,
  stepStatuses,
}: LessonProgressBarProps) {
  const frac = computeProgressFraction(current, total);
  const pct = computeProgressPercent(current, total);
  const { valueNow, valueMax } = normalizeProgressAriaValues(current, total);
  const isComplete = frac >= 1 && valueMax > 0;
  const markers = extractProgressStepMarkers(stepStatuses, valueMax, biome);
  const errorCount = markers.filter((m) => m.status === 'error').length;
  const fixedCount = markers.filter((m) => m.status === 'fixed').length;

  // Alternate a step pulse whenever progress moves forward so the elephant walks with a gentle gait.
  const prevFracRef = useRef(frac);
  const [stepTick, setStepTick] = useState(0);
  useEffect(() => {
    if (frac > prevFracRef.current + 1e-4) {
      setStepTick((n) => n + 1);
    }
    prevFracRef.current = frac;
  }, [frac]);

  const stepClass = stepTick === 0 ? '' : stepTick % 2 === 1 ? ' is-step-a' : ' is-step-b';

  const cssVars = {
    '--prog-frac': String(frac),
    '--prog-pct': `${pct}%`,
  } as CSSProperties;

  return (
    <div
      className={`prog lesson-prog is-${biome}${isComplete ? ' is-complete' : ''}`}
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={valueMax}
      aria-valuenow={valueNow}
      data-biome={biome}
      data-pct={pct}
      data-error-count={errorCount}
      data-fixed-count={fixedCount}
      style={cssVars}
    >
      {biome === 'savanna' ? (
        <SavannaProgressArt
          frac={frac}
          isComplete={isComplete}
          stepClass={stepClass}
          markers={markers}
        />
      ) : (
        <JungleProgressArt
          frac={frac}
          isComplete={isComplete}
          markers={markers}
        />
      )}
    </div>
  );
}

function StepTrailMarkers({ markers }: { markers: readonly ProgressStepMarker[] }) {
  if (markers.length === 0) return null;
  return (
    <>
      {markers.map((m) => (
        <span
          key={m.index}
          className={`lp-step-marker is-${m.status}`}
          data-step-index={m.index}
          data-step-status={m.status}
          style={{ left: `${m.leftPct}%` }}
        >
          {m.status === 'error' ? (
            <svg viewBox="0 0 10 10" focusable="false">
              <path
                d="M 3 3 L 7 7 M 7 3 L 3 7"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 10 10" focusable="false">
              <path
                d="M 2.5 5.2 L 4.3 7 L 7.6 3.3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </span>
      ))}
    </>
  );
}

function SavannaProgressArt({
  frac,
  isComplete,
  stepClass,
  markers,
}: {
  frac: number;
  isComplete: boolean;
  stepClass: string;
  markers: readonly ProgressStepMarker[];
}) {
  return (
    <span className="lp-scene lp-savanna" aria-hidden="true">
      {/* Subtle dusty sandy trail */}
      <svg
        className="lp-savanna-trail"
        viewBox="0 0 200 30"
        preserveAspectRatio="none"
        focusable="false"
      >
        <path
          d="M 18 19 Q 62 12 106 18 T 176 15"
          fill="none"
          stroke="#BBA47E"
          strokeWidth="1.3"
          strokeDasharray="3.5 3.5"
          strokeLinecap="round"
        />
      </svg>

      {/* Warm dust wash trailing behind the elephant */}
      <span className="lp-savanna-dust" />

      {/* Soft elephant footprints left along the trail */}
      {SAVANNA_FOOTPRINTS.map((fp, i) => (
        <span
          key={i}
          className={`lp-footprint${frac >= fp.pos ? ' is-shown' : ''}`}
          style={{ left: `${10 + fp.pos * 64}%`, top: `${fp.y}%` }}
        >
          <svg viewBox="0 0 10 8" focusable="false">
            <ellipse cx="3.2" cy="4.2" rx="2.3" ry="1.8" fill="#B08956" opacity="0.72" />
            <ellipse cx="7.4" cy="3.1" rx="1.6" ry="1.3" fill="#B08956" opacity="0.52" />
          </svg>
        </span>
      ))}

      {/* Mistake / fixed step knots along the trail */}
      <StepTrailMarkers markers={markers} />

      {/* Target: botanical acacia branch with green leaves */}
      <span className="lp-acacia">
        <svg viewBox="0 0 28 24" focusable="false">
          {/* Slender bark twig */}
          <path
            d="M 26 21 C 21 17 16 14 9 11.5 M 16.5 14.5 C 14.5 11.5 12 9 9.5 7.5 M 18 15 C 17 12.2 17 9.6 18.2 7.2"
            fill="none"
            stroke="#6C5840"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          {/* Paired acacia leaflets */}
          <g fill="#6B8E4E" stroke="#4F5B48" strokeWidth="0.45">
            <ellipse cx="7.6" cy="11" rx="3.4" ry="1.5" transform="rotate(-18 7.6 11)" />
            <ellipse cx="10.4" cy="13.4" rx="2.9" ry="1.3" transform="rotate(24 10.4 13.4)" />
            <ellipse cx="8.2" cy="6.8" rx="3.1" ry="1.35" transform="rotate(-32 8.2 6.8)" />
            <ellipse cx="12.2" cy="7.4" rx="2.8" ry="1.25" transform="rotate(14 12.2 7.4)" />
            <ellipse cx="18.8" cy="5.8" rx="3.1" ry="1.35" transform="rotate(-68 18.8 5.8)" fill="#7E9F5D" />
            <ellipse cx="15.8" cy="9.6" rx="2.7" ry="1.2" transform="rotate(-16 15.8 9.6)" fill="#7E9F5D" />
            <ellipse cx="21.4" cy="10.2" rx="3.1" ry="1.35" transform="rotate(-24 21.4 10.2)" />
            <ellipse cx="20.4" cy="14.2" rx="2.9" ry="1.25" transform="rotate(12 20.4 14.2)" fill="#7E9F5D" />
          </g>
        </svg>
      </span>

      {/* Walking mini-elephant */}
      <span className={`lp-elephant${stepClass}`}>
        <svg viewBox="0 0 38 26" focusable="false">
          {/* Soft ground shadow */}
          <ellipse cx="15.5" cy="23.4" rx="10.8" ry="1.8" fill="#8C7653" opacity="0.22" />
          {/* Tail */}
          <path
            d="M 5.4 12.6 Q 2.4 14.4 2.8 18.1"
            fill="none"
            stroke="#565B56"
            strokeWidth="1.05"
            strokeLinecap="round"
          />
          <ellipse cx="2.9" cy="18.6" rx="0.9" ry="1.25" fill="#4E534E" />
          {/* Back legs */}
          <path
            d="M 9.6 17.5 L 9.2 22.8 L 12.2 22.8 L 12.5 18.2 Z"
            fill="#666B66"
            stroke="#4B4F4B"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <path
            d="M 18.2 17.5 L 18.6 22.8 L 21.5 22.8 L 21.2 18 Z"
            fill="#666B66"
            stroke="#4B4F4B"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          {/* Body */}
          <path
            d="M 5.8 13.8 C 5.8 9.2 9.4 6.6 14.8 6.6 C 18.8 6.6 21.6 8.2 22.8 10.6 C 24.4 8.6 26.8 8.2 28.9 9.5 C 30.8 10.7 31.3 13 31.3 15.2 L 31.5 16.3 C 31.5 16.9 31.1 17.6 30.5 17.9"
            fill="#838681"
            stroke="#4B4F4B"
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          {/* Lower belly & front legs */}
          <path
            d="M 5.8 13.8 C 5.8 16.8 7 18.2 7.5 18.6 L 7.4 23 L 10.6 23 L 10.8 18.8 C 12.8 19.3 15.8 19.3 17.6 18.8 L 17.8 23 L 21 23 L 21.2 18.2 C 22.9 17.8 24.2 16.8 25.1 15.8 L 27.6 15.5"
            fill="#838681"
            stroke="#4B4F4B"
            strokeWidth="1.05"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Trunk — extends gently forward at 100% to touch the acacia branch */}
          <path
            className="lp-elephant-trunk"
            d={
              isComplete
                ? 'M 29.8 12.6 C 32.1 13.4 34.4 13 36.2 11.4 C 36.8 10.9 37.1 11.5 36.6 12.3 C 35 14.7 31.9 15.4 28.9 14.9'
                : 'M 29.8 12.6 C 31.8 14.2 32.8 16.6 32.8 18.8 C 32.8 20.1 33.8 20.7 34.8 20.2 C 35.3 19.9 35.1 19.2 34.4 19.3 C 33.7 19.4 33.8 18.4 33.5 16.9 C 33 14.8 31.6 13.4 29.4 13'
            }
            fill="#838681"
            stroke="#4B4F4B"
            strokeWidth="1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Ear */}
          <path
            d="M 22.6 9.3 C 20.2 8.7 18.2 10.2 18.3 12.9 C 18.4 15.1 20.2 16.1 22.3 15.2 C 23.8 14.5 24.4 11.2 22.6 9.3 Z"
            fill="#737772"
            stroke="#4B4F4B"
            strokeWidth="0.9"
          />
          {/* Subtle skin fold highlight */}
          <path
            d="M 11.5 9.2 C 13.6 8.3 16 8.2 18 8.7"
            fill="none"
            stroke="#A5A8A1"
            strokeWidth="0.8"
            strokeLinecap="round"
          />
          {/* Tiny tusk */}
          <path
            d="M 27.6 15.2 Q 29.6 15.8 30.8 15.1"
            fill="none"
            stroke="#FAF6EE"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          {/* Eye */}
          <circle cx="27.4" cy="11.6" r="0.85" fill="#2E322D" />
        </svg>
      </span>
    </span>
  );
}

function JungleProgressArt({
  frac,
  isComplete,
  markers,
}: {
  frac: number;
  isComplete: boolean;
  markers: readonly ProgressStepMarker[];
}) {
  return (
    <span className="lp-scene lp-jungle" aria-hidden="true">
      {/* Unfilled bamboo guide channel */}
      <span className="lp-bamboo-rail" />

      {/* Active growing stalk */}
      <span className="lp-bamboo-track">
        <span className="lp-bamboo-fill">
          <span className="lp-bamboo-sheen" />
        </span>

        {/* Bamboo nodes & sprouting leaves */}
        {BAMBOO_NODES.map((node, i) => {
          const active = frac >= node.pos;
          return (
            <span
              key={i}
              className={`lp-bamboo-node${active ? ' is-shown' : ''}`}
              style={{ left: `${node.pos * 100}%` }}
            >
              <span className="lp-bamboo-ring" />
              {(node.leaves === 'top' || node.leaves === 'both') && (
                <svg className="lp-bamboo-leaf is-top" viewBox="0 0 18 12" focusable="false">
                  <path
                    d="M 1 11 C 4 5.5 10 2 17 1 C 13 6 8 9.2 1 11 Z"
                    fill="#799B58"
                    stroke="#4F5B48"
                    strokeWidth="0.7"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 1.5 10.6 C 6 7 10.8 4.4 16 1.5"
                    fill="none"
                    stroke="#4F5B48"
                    strokeWidth="0.45"
                    opacity="0.65"
                  />
                </svg>
              )}
              {(node.leaves === 'bottom' || node.leaves === 'both') && (
                <svg className="lp-bamboo-leaf is-bottom" viewBox="0 0 18 12" focusable="false">
                  <path
                    d="M 1 1 C 6 2.5 12 5.5 17 11 C 10.5 9.2 4.8 6.5 1 1 Z"
                    fill="#6B8E4E"
                    stroke="#4F5B48"
                    strokeWidth="0.7"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 1.5 1.4 C 6.2 4.2 11 6.8 16 10.4"
                    fill="none"
                    stroke="#4F5B48"
                    strokeWidth="0.45"
                    opacity="0.65"
                  />
                </svg>
              )}
              {node.leaves === 'tip' && (
                <svg
                  className={`lp-bamboo-leaf is-tip${isComplete ? ' is-complete' : ''}`}
                  viewBox="0 0 22 24"
                  focusable="false"
                >
                  <path
                    d="M 2 12 C 6 5.5 12 2.5 19 2 C 15.5 7.5 9.5 10.5 2 12 Z"
                    fill="#799B58"
                    stroke="#4F5B48"
                    strokeWidth="0.7"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 2 12 C 8 10.5 15 11.5 20.5 14 C 14.5 15.5 8 15 2 12 Z"
                    fill="#8AA966"
                    stroke="#4F5B48"
                    strokeWidth="0.65"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 2 12 C 6.5 16.2 11.5 19.5 17.5 21.5 C 12.2 21.2 6.2 18 2 12 Z"
                    fill="#6B8E4E"
                    stroke="#4F5B48"
                    strokeWidth="0.7"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </span>
          );
        })}
      </span>

      {/* Mistake / fixed step knots along the bamboo trail */}
      <StepTrailMarkers markers={markers} />

      {/* Cute bamboo shoot bud on the left so 0% feels alive */}
      <span className="lp-bamboo-shoot">
        <svg viewBox="0 0 12 20" focusable="false">
          <path
            d="M 2 19 L 2.5 11 C 2.5 6 5 2.5 8.5 1 C 7.6 5.2 8.2 9.2 9.8 11.5 L 10 19 Z"
            fill="#88A866"
            stroke="#4F5B48"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <path
            d="M 2.5 12.5 C 5 11.2 7.5 11.2 9.6 12.3 M 3.5 7.8 C 5.4 6.5 7.1 5.6 8.3 4.8"
            fill="none"
            stroke="#4F5B48"
            strokeWidth="0.7"
            strokeLinecap="round"
          />
        </svg>
      </span>
    </span>
  );
}
