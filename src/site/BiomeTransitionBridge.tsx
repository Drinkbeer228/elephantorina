import { memo } from 'react';
import type { SectionBiome } from '../content-model/pathLayout';
import { SECTION_TRANSITION_BRIDGE_HEIGHT } from './sectionTransition';

export interface BiomeTransitionBridgeProps {
  fromBiome?: SectionBiome;
  toBiome?: SectionBiome;
}

/**
 * Лёгкая полоса-перемычка между двумя разделами во время съезда камеры.
 * Без растровых картинок: мягкие вертикальные градиенты/маски растворяют швы сверху и снизу,
 * а по бокам добавлены лёгкие inline-SVG акценты под биом джунглей или саванны.
 */
export const BiomeTransitionBridge = memo(function BiomeTransitionBridge({
  fromBiome = 'jungle',
  toBiome = fromBiome,
}: BiomeTransitionBridgeProps) {
  const mode =
    fromBiome === 'savanna' && toBiome === 'savanna'
      ? 'savanna'
      : fromBiome === 'jungle' && toBiome === 'jungle'
        ? 'jungle'
        : fromBiome === 'savanna'
          ? 'savanna-to-jungle'
          : 'jungle-to-savanna';

  const accentBiome = toBiome === 'savanna' ? 'savanna' : 'jungle';

  return (
    <div
      className="biome-transition-bridge"
      data-bridge-biome={mode}
      data-testid="biome-transition-bridge"
      style={{ height: SECTION_TRANSITION_BRIDGE_HEIGHT }}
      aria-hidden="true"
    >
      <div className="biome-bridge-haze" />
      <div className="biome-bridge-mist" />
      {accentBiome === 'jungle' ? (
        <>
          <svg
            className="biome-bridge-accent is-left is-jungle"
            viewBox="0 0 118 220"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="brJgFadeL" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="white" stopOpacity="0" />
                <stop offset="24%" stopColor="white" stopOpacity="0.9" />
                <stop offset="76%" stopColor="white" stopOpacity="0.9" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </linearGradient>
              <mask id="brJgMaskL">
                <rect x="0" y="0" width="118" height="220" fill="url(#brJgFadeL)" />
              </mask>
            </defs>
            <g mask="url(#brJgMaskL)">
              {/* Мягкие свисающие лианы и силуэт папоротника слева */}
              <path d="M14 4 C20 48, 8 92, 22 142 C27 166, 18 190, 26 212" stroke="currentColor" strokeOpacity="0.32" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M30 8 C35 42, 28 76, 38 112" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M-4 140 C16 126, 38 118, 64 122 C44 134, 24 144, -4 156 Z" fill="currentColor" fillOpacity="0.22" />
              <path d="M-6 106 C14 92, 34 86, 56 92 C36 102, 18 110, -6 120 Z" fill="currentColor" fillOpacity="0.16" />
              <path d="M-2 168 C22 158, 50 158, 76 168 C50 176, 22 178, -2 184 Z" fill="currentColor" fillOpacity="0.18" />
              <ellipse cx="15" cy="58" rx="8" ry="3.4" transform="rotate(-24 15 58)" fill="currentColor" fillOpacity="0.22" />
              <ellipse cx="23" cy="82" rx="9" ry="3.6" transform="rotate(22 23 82)" fill="currentColor" fillOpacity="0.2" />
              <ellipse cx="14" cy="112" rx="7.5" ry="3.2" transform="rotate(-18 14 112)" fill="currentColor" fillOpacity="0.18" />
            </g>
          </svg>
          <svg
            className="biome-bridge-accent is-right is-jungle"
            viewBox="0 0 118 220"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="brJgFadeR" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="white" stopOpacity="0" />
                <stop offset="24%" stopColor="white" stopOpacity="0.9" />
                <stop offset="76%" stopColor="white" stopOpacity="0.9" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </linearGradient>
              <mask id="brJgMaskR">
                <rect x="0" y="0" width="118" height="220" fill="url(#brJgFadeR)" />
              </mask>
            </defs>
            <g mask="url(#brJgMaskR)">
              {/* Мягкие свисающие лианы и силуэт папоротника справа */}
              <path d="M102 4 C94 46, 106 90, 90 138 C86 162, 94 188, 86 212" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2.1" strokeLinecap="round" />
              <path d="M84 8 C78 40, 84 68, 74 98" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M122 138 C100 124, 78 118, 54 122 C74 134, 94 144, 122 154 Z" fill="currentColor" fillOpacity="0.22" />
              <path d="M122 104 C102 90, 82 84, 60 92 C80 102, 98 110, 122 118 Z" fill="currentColor" fillOpacity="0.16" />
              <path d="M120 166 C94 158, 66 158, 40 168 C66 176, 94 178, 120 184 Z" fill="currentColor" fillOpacity="0.18" />
              <ellipse cx="100" cy="56" rx="8" ry="3.4" transform="rotate(24 100 56)" fill="currentColor" fillOpacity="0.2" />
              <ellipse cx="92" cy="82" rx="8.5" ry="3.6" transform="rotate(-22 92 82)" fill="currentColor" fillOpacity="0.18" />
            </g>
          </svg>
        </>
      ) : (
        <>
          <svg
            className="biome-bridge-accent is-left is-savanna"
            viewBox="0 0 124 220"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="brSvFadeL" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="white" stopOpacity="0" />
                <stop offset="28%" stopColor="white" stopOpacity="0.9" />
                <stop offset="72%" stopColor="white" stopOpacity="0.85" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </linearGradient>
              <mask id="brSvMaskL">
                <rect x="0" y="0" width="124" height="220" fill="url(#brSvFadeL)" />
              </mask>
            </defs>
            <g mask="url(#brSvMaskL)">
              {/* Редкие пучки сухой травы и спокойные плоские камни слева */}
              <path d="M8 156 C4 134, 6 120, 4 108 C11 124, 14 138, 16 156 Z" fill="#8d783e" fillOpacity="0.34" />
              <path d="M16 156 C16 132, 22 118, 28 104 C25 124, 24 138, 24 156 Z" fill="#9a8244" fillOpacity="0.3" />
              <path d="M26 156 C30 138, 38 128, 46 118 C39 134, 34 144, 32 156 Z" fill="#867138" fillOpacity="0.24" />
              <ellipse cx="42" cy="158" rx="22" ry="6.5" fill="#8f673e" fillOpacity="0.26" />
              <ellipse cx="24" cy="162" rx="18" ry="5.2" fill="#77522e" fillOpacity="0.22" />
              <ellipse cx="66" cy="160" rx="10" ry="3.2" fill="#8f673e" fillOpacity="0.18" />
            </g>
          </svg>
          <svg
            className="biome-bridge-accent is-right is-savanna"
            viewBox="0 0 124 220"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="brSvFadeR" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="white" stopOpacity="0" />
                <stop offset="28%" stopColor="white" stopOpacity="0.9" />
                <stop offset="72%" stopColor="white" stopOpacity="0.82" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </linearGradient>
              <mask id="brSvMaskR">
                <rect x="0" y="0" width="124" height="220" fill="url(#brSvFadeR)" />
              </mask>
            </defs>
            <g mask="url(#brSvMaskR)">
              {/* Мягкий силуэт термитника и пучки сухой травы справа */}
              <path
                d="M66 164 C71 146, 76 128, 82 114 C85 106, 89 102, 93 102 C97 102, 100 107, 103 116 C108 130, 112 146, 118 164 C104 167, 80 167, 66 164 Z"
                fill="#8f673e"
                fillOpacity="0.24"
              />
              <path
                d="M82 162 C85 148, 88 136, 93 124 C96 136, 99 148, 102 162 Z"
                fill="#b08754"
                fillOpacity="0.16"
              />
              <path d="M54 158 C52 140, 50 128, 46 116 C54 130, 58 142, 60 158 Z" fill="#8d783e" fillOpacity="0.28" />
              <path d="M60 158 C62 138, 66 126, 70 116 C68 132, 66 144, 66 158 Z" fill="#9b8445" fillOpacity="0.24" />
            </g>
          </svg>
        </>
      )}
    </div>
  );
});
