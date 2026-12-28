import { memo } from 'react';
import type { BiomePropKind } from './biomeBlock';

/**
 * Лёгкая векторная графика одного слота фиксированного `propPool`
 * в дневной ink-and-gouache палитре саванны (зоны 1..9) и джунглей (`veterinary`)
 * поверх существующих CSS-токенов `--sf-*` и `--jf-*`.
 */
export const PoolPropArtwork = memo(function PoolPropArtwork({ kind }: { kind: BiomePropKind }) {
  if (kind === 'canopyEdge') {
    return (
      <svg viewBox="0 0 68 92" width="68" height="92" aria-hidden="true">
        {/* Глубокая тень краевой кроны полога, привязана к левому краю (на правом отражается через flip). */}
        <ellipse cx="18" cy="79" rx="22" ry="8.5" fill="rgba(10,32,18,0.34)" />
        <path
          d="M0 14 L22 10 C39 11, 52 21, 54 34 C61 40, 62 54, 52 64 C44 72, 29 76, 12 77 L0 77 Z"
          fill="var(--jf-canopy-sil, #184229)"
          stroke="#0f2b1a"
          strokeOpacity="0.62"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M0 54 C11 52, 23 48, 34 42"
          fill="none"
          stroke="var(--jf-trunk, #8a5a36)"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M0 20 C16 17, 36 22, 46 34 C50 42, 44 54, 32 59 C20 63, 8 63, 0 61 Z"
          fill="var(--jf-canopy-deep, #235737)"
        />
        <path
          d="M0 24 C14 22, 29 27, 37 37 C40 44, 32 51, 20 52 C11 53, 5 52, 0 50 Z"
          fill="var(--jf-leaf-dark, #2c7344)"
        />
        <ellipse cx="17" cy="31" rx="14" ry="6.2" fill="var(--jf-leaf-mid, #48a356)" />
        <path
          d="M6 26 C15 24, 26 27, 33 33 M8 43 C18 42, 28 44, 36 48"
          fill="none"
          stroke="var(--jf-leaf-hi, #a2e080)"
          strokeOpacity="0.72"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'fallenLog') {
    return (
      <svg viewBox="0 0 64 46" width="64" height="46" aria-hidden="true">
        <ellipse cx="30" cy="36" rx="27" ry="6.2" fill="rgba(10,32,18,0.34)" />
        <ellipse cx="29" cy="37" rx="20" ry="3.8" fill="rgba(10,32,18,0.24)" />
        {/* Поваленное замшелое бревно с тёплой корой, срезом и грибом-трутовиком */}
        <path
          d="M2 24 C14 21, 34 20, 52 24 C56 26, 56 33, 51 35 C34 38, 14 38, 2 35 Z"
          fill="var(--jf-trunk, #8a5a36)"
          stroke="#2d1b0e"
          strokeOpacity="0.62"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M2 29 C16 28, 34 28, 50 31 L50 35 C34 38, 14 38, 2 35 Z"
          fill="var(--jf-trunk-ring, #5c3a20)"
          fillOpacity="0.58"
        />
        <ellipse
          cx="51.5"
          cy="29.5"
          rx="4.2"
          ry="5.5"
          fill="#c49566"
          stroke="#2d1b0e"
          strokeOpacity="0.58"
          strokeWidth="1.2"
        />
        <ellipse cx="51.5" cy="29.5" rx="1.8" ry="2.4" fill="none" stroke="#634025" strokeWidth="1" />
        <path
          d="M8 23 C14 17, 25 16, 33 21 C38 18, 44 19, 46 23 C36 25, 19 25, 8 23 Z"
          fill="var(--jf-stone-moss, #4ea35c)"
          stroke="#184229"
          strokeOpacity="0.55"
          strokeWidth="1.15"
        />
        <path
          d="M13 20 C20 18, 28 18, 36 21"
          fill="none"
          stroke="var(--jf-leaf-hi, #a2e080)"
          strokeOpacity="0.86"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Яркий тёплый гриб-трутовик на коре для контраста с зелёным фоном */}
        <path
          d="M28 28 C31 24, 38 24, 41 28 C38 30, 31 30, 28 28 Z"
          fill="var(--jf-shelf-mush, #e88c4b)"
          stroke="#3b2010"
          strokeOpacity="0.52"
          strokeWidth="1"
        />
        <path
          d="M31 26.5 C34 25.5, 37 25.8, 39 27"
          fill="none"
          stroke="#fde8c8"
          strokeOpacity="0.8"
          strokeWidth="1"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'vineBranch') {
    return (
      <svg viewBox="0 0 66 86" width="66" height="86" aria-hidden="true">
        {/* Нависающая от края замшелая ветвь с тропической листвой и тонкой лианой */}
        <ellipse cx="20" cy="74" rx="22" ry="7" fill="rgba(10,32,18,0.28)" />
        <path
          d="M0 24 C14 21, 30 22, 46 31 C52 34, 56 38, 58 43"
          fill="none"
          stroke="#2d1b0e"
          strokeOpacity="0.65"
          strokeWidth="6.4"
          strokeLinecap="round"
        />
        <path
          d="M0 24 C14 21, 30 22, 46 31 C52 34, 56 38, 58 43"
          fill="none"
          stroke="var(--jf-trunk, #8a5a36)"
          strokeWidth="4.4"
          strokeLinecap="round"
        />
        <path
          d="M4 22 C16 19, 29 20, 42 27"
          fill="none"
          stroke="var(--jf-stone-moss, #4ea35c)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Листья на ветви */}
        <path
          d="M0 10 C12 8, 25 11, 32 19 C23 23, 11 23, 0 21 Z"
          fill="var(--jf-canopy-deep, #235737)"
          stroke="#0f2b1a"
          strokeOpacity="0.62"
          strokeWidth="1.25"
        />
        <path
          d="M22 18 C32 14, 46 16, 52 24 C43 29, 30 28, 22 23 Z"
          fill="var(--jf-leaf-dark, #2c7344)"
          stroke="#0f2b1a"
          strokeOpacity="0.58"
          strokeWidth="1.2"
        />
        <path
          d="M36 27 C46 25, 57 29, 61 38 C52 42, 42 39, 36 33 Z"
          fill="var(--jf-leaf-mid, #48a356)"
          stroke="#0f2b1a"
          strokeOpacity="0.55"
          strokeWidth="1.15"
        />
        <path
          d="M8 14 C16 13, 24 15, 29 19 M28 21 C36 19, 43 20, 48 24 M42 31 C48 30, 53 32, 57 36"
          fill="none"
          stroke="var(--jf-leaf-hi, #a2e080)"
          strokeOpacity="0.82"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        {/* Тонкая вьющаяся лиана с двумя листками */}
        <path
          d="M24 26 C21 38, 27 48, 23 62 C21 68, 17 72, 13 74"
          fill="none"
          stroke="var(--jf-canopy-deep, #235737)"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <ellipse
          cx="18"
          cy="44"
          rx="5.5"
          ry="2.6"
          transform="rotate(-24 18 44)"
          fill="var(--jf-leaf-mid, #48a356)"
          stroke="#0f2b1a"
          strokeOpacity="0.52"
          strokeWidth="0.9"
        />
        <ellipse
          cx="28"
          cy="56"
          rx="5.2"
          ry="2.5"
          transform="rotate(22 28 56)"
          fill="var(--jf-leaf-dark, #2c7344)"
          stroke="#0f2b1a"
          strokeOpacity="0.52"
          strokeWidth="0.9"
        />
      </svg>
    );
  }
  if (kind === 'buttressRoot') {
    return (
      <svg viewBox="0 0 64 52" width="64" height="52" aria-hidden="true">
        {/* Мощные досковидные корни тропического дерева с мхом и папоротником */}
        <ellipse cx="30" cy="43" rx="26" ry="6.2" fill="rgba(10,32,18,0.34)" />
        <path
          d="M6 12 C12 18, 19 25, 29 31 C39 36, 48 39, 57 41 C49 44, 37 44, 24 41 C15 39, 8 36, 4 32 Z"
          fill="var(--jf-trunk, #8a5a36)"
          stroke="#2d1b0e"
          strokeOpacity="0.64"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M6 22 C13 28, 23 34, 36 39 C26 42, 14 41, 6 36 Z"
          fill="var(--jf-trunk-ring, #5c3a20)"
          fillOpacity="0.6"
        />
        <path
          d="M12 19 C19 25, 28 30, 39 35"
          fill="none"
          stroke="#c99b6a"
          strokeOpacity="0.72"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M15 24 C20 19, 29 20, 34 26 C28 28, 21 28, 15 24 Z"
          fill="var(--jf-stone-moss, #4ea35c)"
          stroke="#184229"
          strokeOpacity="0.54"
          strokeWidth="1.1"
        />
        {/* Небольшой куст папоротника в развилке корня */}
        <path
          d="M36 36 C34 28, 39 22, 46 21 C43 26, 42 31, 41 36 C46 30, 52 28, 57 31 C51 34, 45 37, 39 39 Z"
          fill="var(--jf-leaf-dark, #2c7344)"
          stroke="#0f2b1a"
          strokeOpacity="0.58"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path
          d="M39 35 Q41 28 45 23 M40 36 Q48 33 54 31"
          fill="none"
          stroke="var(--jf-leaf-hi, #a2e080)"
          strokeOpacity="0.82"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'banyanCanopy') {
    return (
      <svg viewBox="0 0 84 78" width="84" height="78" aria-hidden="true">
        {/* Живой ярусный силуэт тропического дерева с корнями и подлеском в ink-and-gouache палитре коридора */}
        <ellipse cx="42" cy="69" rx="28" ry="6.4" fill="rgba(12,34,18,0.34)" />
        {/* Устойчивые досковидные корни */}
        <path
          d="M27 68 C31 61, 35 50, 36 37 L48 37 C49 50, 53 61, 57 68 C50 70, 34 70, 27 68 Z"
          fill="#6f5335"
          stroke="#271c10"
          strokeOpacity="0.68"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <path
          d="M35 67 C37 58, 39 48, 40 39 M49 67 C47 58, 45 48, 44 39"
          fill="none"
          stroke="#46331e"
          strokeOpacity="0.65"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Подлесок у корней */}
        <path
          d="M21 67 C22 61, 28 58, 33 62 C36 57, 45 57, 48 62 C54 59, 61 61, 62 67 Z"
          fill="#2d5a34"
          stroke="#15321a"
          strokeOpacity="0.62"
          strokeWidth="1.15"
        />
        {/* Многолопастная лиственная крона без глянцевого «грибного» купола */}
        <path
          d="M15 39 C11 33, 14 24, 22 22 C24 14, 33 10, 42 12 C51 10, 60 14, 62 22 C70 24, 73 33, 69 39 C65 45, 55 47, 42 46 C29 47, 19 45, 15 39 Z"
          fill="#244f2c"
          stroke="#132c17"
          strokeOpacity="0.72"
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
        <path
          d="M20 35 C18 28, 24 22, 31 22 C34 16, 44 15, 49 21 C57 20, 64 25, 63 34 C58 39, 49 41, 41 40 C31 41, 23 39, 20 35 Z"
          fill="#3c7239"
        />
        <path
          d="M26 28 C28 21, 37 18, 44 21 C50 20, 56 24, 56 29 C50 32, 35 32, 26 28 Z"
          fill="#5c9347"
          fillOpacity="0.88"
        />
        <path
          d="M24 31 C29 28, 35 28, 39 30 M45 26 C50 25, 55 26, 58 29 M31 21 C36 19, 42 19, 46 21"
          fill="none"
          stroke="#9bc269"
          strokeOpacity="0.7"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'palmFrond') {
    return (
      <svg viewBox="0 0 78 68" width="78" height="68" aria-hidden="true">
        <ellipse cx="39" cy="59" rx="23" ry="5.4" fill="rgba(10,32,18,0.32)" />
        <path
          d="M39 58 C38 42, 30 28, 12 22 C24 20, 35 26, 40 37 C43 22, 54 14, 68 16 C56 22, 47 32, 44 43 C52 34, 62 31, 71 36 C59 40, 49 47, 43 58 Z"
          fill="var(--jf-canopy-deep, #235737)"
          stroke="#0f2b1a"
          strokeOpacity="0.64"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <path
          d="M39 56 C35 39, 25 22, 18 11 C29 14, 38 24, 41 38 C46 25, 57 19, 64 24 C53 31, 45 43, 41 56 Z"
          fill="var(--jf-leaf-dark, #2c7344)"
        />
        <path
          d="M39 55 Q31 35 16 24 M40 54 Q47 33 63 19 M41 55 Q52 42 66 36"
          fill="none"
          stroke="var(--jf-sky-glow, #d9f2a8)"
          strokeOpacity="0.82"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'monstera') {
    return (
      <svg viewBox="0 0 64 56" width="64" height="56" aria-hidden="true">
        <ellipse cx="32" cy="48" rx="21" ry="5.2" fill="rgba(10,32,18,0.32)" />
        <path
          d="M32 47 C18 45, 10 34, 12 22 C14 14, 22 9, 32 10 C42 9, 50 14, 52 22 C54 34, 46 45, 32 47 Z"
          fill="var(--jf-canopy-deep, #235737)"
          stroke="#0f2b1a"
          strokeOpacity="0.68"
          strokeWidth="1.45"
        />
        <path
          d="M15 24 L25 26 M16 33 L26 33 M49 24 L39 26 M48 33 L38 33"
          stroke="var(--jf-canopy-sil, #184229)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M32 46 L32 14 M32 23 L22 18 M32 23 L42 18 M32 32 L22 30 M32 32 L42 30"
          fill="none"
          stroke="var(--jf-sky-glow, #d9f2a8)"
          strokeOpacity="0.82"
          strokeWidth="1.55"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'fern') {
    return (
      <svg viewBox="0 0 60 44" width="60" height="44" aria-hidden="true">
        <ellipse cx="30" cy="38" rx="20" ry="4.6" fill="rgba(10,32,18,0.3)" />
        <path
          d="M30 37 C23 26, 13 21, 5 22 C11 16, 22 17, 29 27 C27 16, 29 8, 34 5 C36 12, 35 20, 32 28 C40 18, 49 16, 55 21 C47 22, 37 27, 31 37 Z"
          fill="var(--jf-leaf-dark, #2c7344)"
          stroke="#0f2b1a"
          strokeOpacity="0.6"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <path
          d="M30 36 Q20 24 9 21 M30 36 Q31 19 34 8 M30 36 Q41 24 51 21"
          fill="none"
          stroke="var(--jf-sky-glow, #d9f2a8)"
          strokeOpacity="0.88"
          strokeWidth="1.55"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'mossRock') {
    return (
      <svg viewBox="0 0 62 40" width="62" height="40" aria-hidden="true">
        <ellipse cx="31" cy="33.5" rx="23" ry="5" fill="rgba(10,32,18,0.34)" />
        <path
          d="M9 31 C9 19, 19 11, 32 12 C45 12, 53 20, 52 31 Z"
          fill="#8c9ba8"
          stroke="#182a2e"
          strokeOpacity="0.66"
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
        <path
          d="M11 30 C16 25, 31 23, 50 26 L51 31 Z"
          fill="#627382"
          fillOpacity="0.58"
        />
        <path
          d="M14 21 C18 12, 30 10, 42 14 C46 16, 48 20, 44 22 C37 19, 25 19, 17 23 Z"
          fill="var(--jf-stone-moss, #4ea35c)"
          stroke="#184229"
          strokeOpacity="0.5"
          strokeWidth="1.1"
        />
        <path
          d="M18 16 C25 13, 33 13, 40 16"
          fill="none"
          stroke="var(--jf-stone-hi, #dce5ec)"
          strokeOpacity="0.92"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'mushroom') {
    return (
      <svg viewBox="0 0 48 44" width="48" height="44" aria-hidden="true">
        <ellipse cx="24" cy="38" rx="17" ry="4.2" fill="rgba(10,32,18,0.34)" />
        <path
          d="M17 37 L18 24 L25 24 L26 37 Z"
          fill="var(--jf-mush-stem, #f5ebd6)"
          stroke="#2b1e14"
          strokeOpacity="0.58"
          strokeWidth="1.25"
        />
        <path
          d="M10 25 C10 15, 16 10, 22 10 C28 10, 33 15, 33 25 Z"
          fill="var(--jf-mush-cap, #e5484d)"
          stroke="#3b1416"
          strokeOpacity="0.62"
          strokeWidth="1.35"
        />
        <circle cx="17" cy="17" r="2.1" fill="var(--jf-mush-stem, #f5ebd6)" />
        <circle cx="25" cy="15" r="1.8" fill="var(--jf-mush-stem, #f5ebd6)" />
        <path
          d="M31 37 L32 29 L36 29 L37 37 Z"
          fill="var(--jf-mush-stem, #f5ebd6)"
          stroke="#2b1e14"
          strokeOpacity="0.54"
          strokeWidth="1.15"
        />
        <path
          d="M27 30 C27 24, 30 21, 34 21 C38 21, 41 24, 41 30 Z"
          fill="var(--jf-shelf-mush, #e88c4b)"
          stroke="#3b2010"
          strokeOpacity="0.56"
          strokeWidth="1.2"
        />
      </svg>
    );
  }
  if (kind === 'jungleFlower') {
    return (
      <svg viewBox="0 0 54 44" width="54" height="44" aria-hidden="true">
        <ellipse cx="27" cy="37" rx="19" ry="4.4" fill="rgba(10,32,18,0.32)" />
        <path
          d="M11 33 C11 23, 19 19, 27 22 C35 19, 43 23, 43 33 Z"
          fill="var(--jf-canopy-deep, #235737)"
          stroke="#0f2b1a"
          strokeOpacity="0.6"
          strokeWidth="1.25"
        />
        <circle cx="20" cy="22" r="5.6" fill="var(--jf-flower-pink, #fb7185)" stroke="#3b1620" strokeOpacity="0.48" strokeWidth="1.15" />
        <circle cx="20" cy="22" r="2.1" fill="var(--jf-flower-core, #fbbf24)" />
        <circle cx="33" cy="19" r="5.2" fill="var(--jf-flower-lav, #c084fc)" stroke="#2b1a3d" strokeOpacity="0.46" strokeWidth="1.15" />
        <circle cx="33" cy="19" r="2" fill="var(--jf-flower-core, #fbbf24)" />
        <circle cx="27" cy="27" r="4" fill="var(--jf-flower-white, #ffffff)" stroke="#183024" strokeOpacity="0.44" strokeWidth="1.05" />
        <circle cx="27" cy="27" r="1.5" fill="var(--jf-flower-core, #fbbf24)" />
      </svg>
    );
  }
  if (kind === 'reedCluster') {
    return (
      <svg viewBox="0 0 50 54" width="50" height="54" aria-hidden="true">
        <ellipse cx="25" cy="47" rx="17" ry="4.2" fill="rgba(10,32,18,0.32)" />
        <path
          d="M16 46 Q15 30 11 16 M24 46 Q25 28 26 10 M33 46 Q35 31 39 18 M20 46 Q19 35 16 26 M29 46 Q31 35 35 28"
          fill="none"
          stroke="var(--jf-canopy-deep, #235737)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M24 46 Q25 28 26 14 M33 46 Q35 31 38 21"
          fill="none"
          stroke="var(--jf-leaf-hi, #a2e080)"
          strokeOpacity="0.72"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <rect x="23.8" y="9.5" width="4.4" height="10.5" rx="2.1" fill="var(--jf-reed-tip, #7c4e2c)" stroke="#2d1b0e" strokeOpacity="0.45" strokeWidth="0.9" />
        <rect x="10" y="16.5" width="3.8" height="9" rx="1.8" transform="rotate(-11 12 21)" fill="var(--jf-reed-tip, #7c4e2c)" stroke="#2d1b0e" strokeOpacity="0.45" strokeWidth="0.9" />
      </svg>
    );
  }
  if (kind === 'mossPatch') {
    return (
      <svg viewBox="0 0 68 36" width="68" height="36" aria-hidden="true">
        <ellipse cx="34" cy="18" rx="30" ry="13" fill="var(--jf-canopy-sil, #184229)" fillOpacity="0.34" />
        <ellipse cx="34" cy="17" rx="20" ry="8" fill="var(--jf-clearing, #8ce07d)" fillOpacity="0.32" />
      </svg>
    );
  }
  if (kind === 'lilyPad') {
    return (
      <svg viewBox="0 0 54 36" width="54" height="36" aria-hidden="true">
        <ellipse cx="27" cy="20.5" rx="22" ry="11.5" fill="rgba(10,48,68,0.34)" />
        <path
          d="M27 18 L44 13 A19 10 0 1 1 39 10 Z"
          fill="var(--jf-leaf-dark, #2c7344)"
          stroke="#0f2b1a"
          strokeOpacity="0.6"
          strokeWidth="1.25"
        />
        <path
          d="M27 18 L39 14 M27 18 L15 15 M27 18 L19 24"
          fill="none"
          stroke="var(--jf-leaf-hi, #a2e080)"
          strokeOpacity="0.7"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <circle cx="24" cy="15" r="4.2" fill="var(--jf-flower-pink, #fb7185)" stroke="#3b1620" strokeOpacity="0.46" strokeWidth="1.05" />
        <circle cx="24" cy="15" r="1.6" fill="var(--jf-flower-core, #fbbf24)" />
      </svg>
    );
  }
  if (kind === 'cliff') {
    return (
      <svg viewBox="0 0 64 82" width="64" height="82" aria-hidden="true">
        <ellipse cx="26" cy="70" rx="28" ry="8" fill="var(--sf-z2-apron, rgba(154,108,62,.36))" />
        <ellipse cx="28" cy="72" rx="22" ry="5" fill="var(--sf-z2-shade, rgba(98,82,48,.24))" />
        <path
          d="M2 14 L26 10 C38 11, 47 20, 49 32 L54 54 C55 63, 47 69, 36 70 L2 71 Z"
          fill="var(--sf-stone, #c1a888)"
          stroke="#3b2618"
          strokeOpacity="0.46"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M2 34 L28 31 C39 33, 46 41, 48 53 L49 66 L2 68 Z"
          fill="#a88b68"
          fillOpacity="0.46"
        />
        <path
          d="M8 18 C18 15, 29 16, 37 22 M10 38 C20 35, 31 36, 39 42"
          fill="none"
          stroke="var(--sf-stone-hi, #efe1c8)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M12 13 C11 8, 17 5, 22 7 C26 4, 33 6, 33 11 Z"
          fill="var(--sf-leaf-mid, #879850)"
          stroke="#3b2618"
          strokeOpacity="0.36"
          strokeWidth="1"
        />
      </svg>
    );
  }
  if (kind === 'strataCliff') {
    return (
      <svg viewBox="0 0 64 84" width="64" height="84" aria-hidden="true">
        <ellipse cx="26" cy="73" rx="28" ry="8" fill="var(--sf-z7-scree, rgba(158,100,58,.46))" />
        <path
          d="M2 12 L30 9 L44 19 L42 32 L52 44 L49 69 L2 72 Z"
          fill="#b8764a"
          stroke="#3b2214"
          strokeOpacity="0.48"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path d="M2 28 L41 25 L43 33 L2 36 Z" fill="#9a5c36" fillOpacity="0.58" />
        <path d="M2 48 L50 45 L49 55 L2 58 Z" fill="#824b2c" fillOpacity="0.46" />
        <path
          d="M6 16 L34 14 M6 39 L44 37 M6 62 L44 60"
          fill="none"
          stroke="#e5b88c"
          strokeOpacity="0.78"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'termiteMound') {
    return (
      <svg viewBox="0 0 46 64" width="46" height="64" aria-hidden="true">
        <ellipse cx="23" cy="56" rx="18" ry="4.8" fill="var(--sf-z2-apron, rgba(154,108,62,.36))" />
        <ellipse cx="23" cy="57" rx="14" ry="3.2" fill="var(--sf-cast-shadow, rgba(84,48,18,.14))" />
        <path
          d="M9 55 C10 42, 13 31, 16 17 C17 11, 20 8, 22 8 C24 8, 26 12, 27 19 C29 14, 32 15, 33 21 C35 33, 37 43, 38 55 Z"
          fill="#c48a54"
          stroke="#4a2b14"
          strokeOpacity="0.48"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <path
          d="M14 54 C15 43, 18 33, 21 21 C23 31, 24 42, 24 54 Z"
          fill="#aa6f3c"
          fillOpacity="0.52"
        />
        <path
          d="M20 13 C19 24, 18 36, 17 48 M30 22 C31 32, 32 42, 33 50"
          fill="none"
          stroke="#e5bd8c"
          strokeOpacity="0.72"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'lizardRock') {
    return (
      <svg viewBox="0 0 56 34" width="56" height="34" aria-hidden="true">
        <ellipse cx="28" cy="28" rx="22" ry="4.4" fill="var(--sf-z2-shade, rgba(98,82,48,.24))" />
        <path
          d="M7 26 C8 17, 17 12, 30 12 C42 12, 50 17, 49 26 Z"
          fill="var(--sf-stone, #c1a888)"
          stroke="#3b2618"
          strokeOpacity="0.45"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <path
          d="M14 17 C22 14, 34 14, 42 18"
          fill="none"
          stroke="var(--sf-stone-hi, #efe1c8)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M23 13 C26 11, 31 11, 34 12.5 C36 13.5, 39 14, 42 13"
          fill="none"
          stroke="#6b5130"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="22.5" cy="13" r="1.4" fill="#b86b35" />
      </svg>
    );
  }
  if (kind === 'crackedEarth') {
    return (
      <svg viewBox="0 0 64 36" width="64" height="36" aria-hidden="true">
        <ellipse cx="32" cy="18" rx="28" ry="13" fill="var(--sf-z2-apron, rgba(154,108,62,.36))" fillOpacity="0.48" />
        <path
          d="M12 18 L24 14 L34 19 L49 14 M24 14 L21 25 M34 19 L39 27 M28 9 L34 19"
          fill="none"
          stroke="var(--sf-z2-shade, rgba(98,82,48,.24))"
          strokeOpacity="0.95"
          strokeWidth="1.45"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (kind === 'sandHollow') {
    return (
      <svg viewBox="0 0 60 30" width="60" height="30" aria-hidden="true">
        <ellipse cx="30" cy="16" rx="25" ry="10.5" fill="var(--sf-z2-apron, rgba(154,108,62,.36))" fillOpacity="0.55" />
        <ellipse cx="30" cy="17" rx="17" ry="6.2" fill="var(--sf-z2-shade, rgba(98,82,48,.24))" fillOpacity="0.65" />
        <path
          d="M14 13 C22 9, 38 9, 46 13"
          fill="none"
          stroke="var(--sf-stone-hi, #efe1c8)"
          strokeOpacity="0.6"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'saltLick') {
    return (
      <svg viewBox="0 0 64 34" width="64" height="34" aria-hidden="true">
        <ellipse cx="32" cy="18" rx="27" ry="12" fill="var(--sf-z3-salt-glow, rgba(226,216,184,.5))" />
        <ellipse cx="32" cy="18" rx="18" ry="7.2" fill="#f3ebd6" fillOpacity="0.72" />
        <path
          d="M18 18 C24 14, 38 14, 46 18"
          fill="none"
          stroke="#fffaf0"
          strokeOpacity="0.82"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'softEarth') {
    return (
      <svg viewBox="0 0 62 32" width="62" height="32" aria-hidden="true">
        <ellipse cx="31" cy="17" rx="26" ry="11" fill="var(--sf-z4-shade, rgba(98,82,48,.28))" fillOpacity="0.52" />
        <ellipse cx="31" cy="16" rx="16" ry="6.5" fill="var(--sf-z4-glade, rgba(224,196,128,.34))" fillOpacity="0.45" />
      </svg>
    );
  }
  if (kind === 'sedgeClump') {
    return (
      <svg viewBox="0 0 54 38" width="54" height="38" aria-hidden="true">
        <ellipse cx="27" cy="32" rx="18" ry="4" fill="var(--sf-z3-damp, rgba(84,96,56,.26))" />
        <path
          d="M15 31 Q13 18 7 11 M21 31 Q19 15 16 7 M27 31 Q27 13 28 5 M33 31 Q35 16 39 8 M39 31 Q42 19 47 13"
          fill="none"
          stroke="#5c7b40"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M24 31 Q25 18 26 11 M31 31 Q33 19 35 13"
          fill="none"
          stroke="#9bb564"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'moistGrass') {
    return (
      <svg viewBox="0 0 48 32" width="48" height="32" aria-hidden="true">
        <ellipse cx="24" cy="26" rx="15" ry="3.4" fill="var(--sf-cast-shadow, rgba(84,48,18,.12))" />
        <path
          d="M13 25 Q11 15 7 11 M19 25 Q18 12 16 7 M25 25 Q26 11 28 6 M31 25 Q34 14 39 10"
          fill="none"
          stroke="#6b8744"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <path
          d="M21 25 Q22 15 24 11 M28 25 Q31 17 34 13"
          fill="none"
          stroke="#a8bd68"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'baobab') {
    return (
      <svg viewBox="0 0 82 78" width="82" height="78" aria-hidden="true">
        <ellipse cx="41" cy="68" rx="26" ry="6.2" fill="var(--sf-z4-shade, rgba(72,58,34,.28))" />
        <path
          d="M32 67 C31 53, 33 41, 35 31 L24 23 M49 67 C50 53, 48 41, 46 31 L57 23 M41 34 L41 21"
          fill="#8c694c"
          stroke="#3b2618"
          strokeOpacity="0.46"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M14 23 C14 14, 26 9, 41 10 C56 10, 68 15, 68 23 C68 29, 56 32, 41 31 C26 32, 14 29, 14 23 Z"
          fill="var(--sf-leaf-dark, #59723b)"
          stroke="#3b2618"
          strokeOpacity="0.44"
          strokeWidth="1.3"
        />
        <ellipse cx="40" cy="19" rx="21" ry="6.4" fill="var(--sf-leaf-mid, #798f49)" />
        <ellipse cx="37" cy="16" rx="12" ry="3.6" fill="var(--sf-leaf-light, #a3b362)" />
      </svg>
    );
  }
  if (kind === 'feverAcacia') {
    return (
      <svg viewBox="0 0 86 76" width="86" height="76" aria-hidden="true">
        <ellipse cx="43" cy="67" rx="25" ry="6" fill="var(--sf-z5-shade, rgba(66,64,30,.3))" />
        <path
          d="M39 66 Q41 49 38 35 Q33 29 25 25 M46 66 Q45 49 48 35 Q53 29 61 25"
          fill="none"
          stroke="#c8b355"
          strokeWidth="4.4"
          strokeLinecap="round"
        />
        <path
          d="M39 66 Q41 49 38 35 M46 66 Q45 49 48 35"
          fill="none"
          stroke="#594d1e"
          strokeOpacity="0.42"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M14 24 C14 15, 28 10, 43 11 C59 11, 72 16, 72 24 C72 30, 58 33, 43 32 C28 33, 14 30, 14 24 Z"
          fill="#6c843c"
          stroke="#3b3616"
          strokeOpacity="0.42"
          strokeWidth="1.3"
        />
        <ellipse cx="42" cy="20" rx="23" ry="6.8" fill="#95aa50" />
        <ellipse cx="39" cy="17" rx="14" ry="3.8" fill="#c7d176" />
      </svg>
    );
  }
  if (kind === 'oldAcacia') {
    return (
      <svg viewBox="0 0 88 76" width="88" height="76" aria-hidden="true">
        <ellipse cx="44" cy="67" rx="27" ry="6.2" fill="var(--sf-z6-shade, rgba(48,42,28,.34))" />
        <path
          d="M40 66 Q43 49 39 36 Q33 30 23 27 M47 66 Q46 49 50 36 Q56 30 65 27"
          fill="none"
          stroke="#6b5d49"
          strokeWidth="4.6"
          strokeLinecap="round"
        />
        <path
          d="M12 26 C12 16, 28 11, 44 12 C61 12, 76 17, 76 26 C76 32, 61 35, 44 34 C28 35, 12 32, 12 26 Z"
          fill="#556643"
          stroke="#2f2a1d"
          strokeOpacity="0.45"
          strokeWidth="1.35"
        />
        <ellipse cx="44" cy="22" rx="24" ry="7" fill="#768458" />
        <ellipse cx="41" cy="19" rx="14" ry="3.8" fill="#a2ab78" />
      </svg>
    );
  }
  if (kind === 'waymarker') {
    return (
      <svg viewBox="0 0 48 56" width="48" height="56" aria-hidden="true">
        <ellipse cx="24" cy="49" rx="17" ry="4.2" fill="var(--sf-z6-shade, rgba(48,42,28,.32))" />
        <path
          d="M11 48 L15 24 C17 17, 31 17, 33 24 L37 48 Z"
          fill="var(--sf-stone, #c1a888)"
          stroke="#3b2618"
          strokeOpacity="0.46"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <path
          d="M17 24 C20 20, 28 20, 31 24"
          fill="none"
          stroke="var(--sf-stone-hi, #efe1c8)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path d="M17 34 L31 33 M16 41 L32 40" stroke="#7d674d" strokeOpacity="0.45" strokeWidth="1.2" />
      </svg>
    );
  }
  if (kind === 'charredTrunk') {
    return (
      <svg viewBox="0 0 58 64" width="58" height="64" aria-hidden="true">
        <ellipse cx="29" cy="56" rx="19" ry="4.5" fill="var(--sf-z8-ash, rgba(76,64,54,.30))" />
        <path
          d="M22 55 L25 22 L21 15 M35 55 L32 27 L38 19"
          fill="none"
          stroke="#463a33"
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M32 34 C37 26, 46 24, 48 31 C49 36, 40 39, 34 37 Z"
          fill="var(--sf-leaf-mid, #879850)"
          stroke="#32401f"
          strokeOpacity="0.44"
          strokeWidth="1.15"
        />
        <ellipse cx="41" cy="31" rx="4.5" ry="2.2" fill="var(--sf-leaf-light, #b5c76e)" />
      </svg>
    );
  }
  if (kind === 'cairn') {
    return (
      <svg viewBox="0 0 52 54" width="52" height="54" aria-hidden="true">
        <ellipse cx="26" cy="47" rx="19" ry="4.2" fill="var(--sf-z9-cairn-wash, rgba(138,116,86,.32))" />
        <ellipse cx="26" cy="42" rx="16" ry="6.2" fill="#bca484" stroke="#3b2618" strokeOpacity="0.44" strokeWidth="1.3" />
        <ellipse cx="26" cy="33" rx="12" ry="5.2" fill="#cab496" stroke="#3b2618" strokeOpacity="0.44" strokeWidth="1.25" />
        <ellipse cx="26" cy="25" rx="8.2" ry="4.1" fill="#dbc7aa" stroke="#3b2618" strokeOpacity="0.44" strokeWidth="1.2" />
        <ellipse cx="26" cy="19" rx="5" ry="3" fill="var(--sf-stone-hi, #efe1c8)" stroke="#3b2618" strokeOpacity="0.4" strokeWidth="1.1" />
      </svg>
    );
  }
  if (kind === 'acacia') {
    return (
      <svg viewBox="0 0 92 74" width="92" height="74" aria-hidden="true">
        <ellipse cx="46" cy="65" rx="28" ry="6.5" fill="var(--sf-cast-shadow, rgba(84,48,18,.14))" />
        <path
          d="M42 64 Q44 48 41 35 Q36 29 27 26 M49 64 Q48 48 51 35 Q56 29 65 26"
          fill="none"
          stroke="var(--sf-trunk, #745136)"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M42 64 Q44 48 41 35 M49 64 Q48 48 51 35"
          fill="none"
          stroke="#3b2618"
          strokeOpacity="0.42"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M14 25 C14 15, 29 10, 46 11 C64 11, 78 16, 78 25 C78 32, 63 35, 46 34 C29 35, 14 32, 14 25 Z"
          fill="var(--sf-leaf-dark, #59723b)"
          stroke="#3b2618"
          strokeOpacity="0.46"
          strokeWidth="1.35"
        />
        <ellipse cx="44" cy="21" rx="25" ry="7.5" fill="var(--sf-leaf-mid, #798f49)" />
        <ellipse cx="40" cy="17.5" rx="15" ry="4.2" fill="var(--sf-leaf-light, #a3b362)" />
      </svg>
    );
  }
  if (kind === 'bush') {
    return (
      <svg viewBox="0 0 60 38" width="60" height="38" aria-hidden="true">
        <ellipse cx="30" cy="33" rx="20" ry="4.2" fill="var(--sf-cast-shadow, rgba(84,48,18,.14))" />
        <path
          d="M12 30 C10 21, 18 14, 26 16 C30 10, 41 11, 44 18 C51 17, 54 24, 49 30 Z"
          fill="var(--sf-leaf-dark, #64773e)"
          stroke="#3b2618"
          strokeOpacity="0.44"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <path
          d="M17 28 C16 21, 22 17, 29 19 C33 14, 40 15, 42 20 C47 20, 49 25, 45 28 Z"
          fill="var(--sf-leaf-mid, #879850)"
        />
        <ellipse cx="30" cy="19" rx="7.5" ry="3.5" fill="var(--sf-leaf-light, #aeb96a)" />
      </svg>
    );
  }
  if (kind === 'rock') {
    return (
      <svg viewBox="0 0 60 36" width="60" height="36" aria-hidden="true">
        <ellipse cx="30" cy="30" rx="21" ry="4.2" fill="var(--sf-cast-shadow, rgba(84,48,18,.14))" />
        <path
          d="M10 28 C10 17, 19 10, 31 11 C43 11, 51 18, 50 28 Z"
          fill="var(--sf-stone, #c1a888)"
          stroke="#3b2618"
          strokeOpacity="0.45"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <path
          d="M15 27 C17 21, 25 18, 35 19 C42 20, 46 23, 47 27 Z"
          fill="#a98e6d"
          fillOpacity="0.55"
        />
        <path
          d="M18 16 C24 13, 33 13, 40 17"
          fill="none"
          stroke="var(--sf-stone-hi, #efe1c8)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (kind === 'pebble') {
    return (
      <svg viewBox="0 0 54 32" width="54" height="32" aria-hidden="true">
        <ellipse cx="26" cy="26" rx="17" ry="3.5" fill="var(--sf-cast-shadow, rgba(84,48,18,.12))" />
        <path
          d="M11 25 C11 19, 17 15, 24 16 C30 16, 34 20, 33 25 Z"
          fill="#c4ab89"
          stroke="#3b2618"
          strokeOpacity="0.42"
          strokeWidth="1.2"
        />
        <path
          d="M29 26 C29 21, 34 18, 40 19 C44 19, 46 22, 45 26 Z"
          fill="#b49874"
          stroke="#3b2618"
          strokeOpacity="0.4"
          strokeWidth="1.1"
        />
        <path
          d="M16 19 C20 17.5, 24 17.5, 28 19.5"
          fill="none"
          stroke="#efe1c8"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M36 22 Q37 15 39 12 M34 22 Q32 16 30 14"
          fill="none"
          stroke="#8b7438"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 46 30" width="46" height="30" aria-hidden="true">
      <ellipse cx="23" cy="25" rx="14" ry="3.2" fill="var(--sf-cast-shadow, rgba(84,48,18,.12))" />
      <path
        d="M14 24 Q12 14 7 10 M19 24 Q18 11 16 6 M24 24 Q25 10 27 5 M30 24 Q33 13 38 10"
        fill="none"
        stroke="var(--sf-grass, #877138)"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M21 24 Q22 14 23 10 M27 24 Q30 16 33 13"
        fill="none"
        stroke="var(--sf-grass-light, #bfa559)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
});
