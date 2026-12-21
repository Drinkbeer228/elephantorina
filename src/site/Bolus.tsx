import type { CSSProperties } from 'react';
import type { BolusPhase } from './bolusLogic';

export interface BolusProps {
  /** True while Bolus is mid-air during a level-completion jump. */
  jumping?: boolean;
  /** Optional explicit visual phase of the hop sequence. */
  phase?: BolusPhase;
  /** Optional class name for positioning/container states. */
  className?: string;
}

const OUTLINE = '#2c3a47';
const MUD_BASE = '#9a9387';
const MUD_DARK = '#7e776b';
const MUD_LIGHT = '#b5ada1';
const MUD_SPECK = '#625b50';
const TWIG = '#756859';
const STICK = '#825a3c';
const STICK_LIGHT = '#a0724f';
const SACK_BASE = '#cfc5b4';
const SACK_SHADE = '#b6ab99';
const SACK_PATCH = '#a39785';
const SPROUT_DARK = '#2bb673';
const SPROUT_LIGHT = '#4ade80';

function pivot(x: number, y: number): CSSProperties {
  return { transformOrigin: `${x}px ${y}px` };
}

/**
 * Главный герой экрана «Путь» — Болюс.
 * Художественно адаптирован под векторный стиль персонажей «Слоновета»
 * с раздельной артикуляцией тела, ростка, глаз, веток-конечностей и узелка на палке.
 */
export function Bolus({ jumping = false, phase, className = '' }: BolusProps) {
  const visualPhase: BolusPhase = phase ?? (jumping ? 'air' : 'idle');
  const isAir = visualPhase === 'air';
  const phaseClass =
    visualPhase === 'prep'
      ? ' is-prep'
      : visualPhase === 'air'
        ? ' is-jumping'
        : visualPhase === 'land'
          ? ' is-landing'
          : '';
  const dataState =
    visualPhase === 'air'
      ? 'jumping'
      : visualPhase === 'prep' || visualPhase === 'land'
        ? visualPhase
        : 'idle';
  return (
    <span
      className={`bolus-fig${phaseClass}${className ? ` ${className}` : ''}`}
      data-bolus-state={dataState}
      aria-hidden="true"
    >
      <svg className="bolus-svg" viewBox="0 0 100 106" width={62} height={66} fill="none">
        {/* Мягкая тень на опоре */}
        <ellipse className="bolus-shadow" cx="48" cy="99" rx="22" ry="4.5" fill="rgba(15,23,42,.18)" style={pivot(48, 99)} />

        {/* Основной корпус (сквош/стретч при вдохе и приземлении) */}
        <g className="bolus-squash" style={pivot(48, 96)}>
          {/* Палка с узелком за спиной / в руке */}
          <g className="bolus-stick" style={pivot(44, 48)}>
            <path
              d={
                isAir
                  ? 'M11 49 L77 16'
                  : 'M12 67 L79 25'
              }
              stroke={OUTLINE}
              strokeWidth="5.4"
              strokeLinecap="round"
            />
            <path
              d={
                isAir
                  ? 'M11 49 L77 16'
                  : 'M12 67 L79 25'
              }
              stroke={STICK}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d={
                isAir
                  ? 'M23 43 L62 23.5'
                  : 'M24 59.5 L64 34.5'
              }
              stroke={STICK_LIGHT}
              strokeWidth="1.1"
              strokeLinecap="round"
              opacity="0.7"
            />

            {/* Узелок на конце палки */}
            <g
              className="bolus-sack"
              style={pivot(isAir ? 70 : 73, isAir ? 19.5 : 29)}
            >
              {isAir ? (
                <g>
                  {/* Ушки узла сверху */}
                  <path d="M67 19 C65 13, 69 11, 71 17" fill={SACK_BASE} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
                  <path d="M71 18 C75 12, 79 15, 73 19" fill={SACK_SHADE} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
                  {/* Мешочек */}
                  <path
                    d="M66 20 C61 24, 61 34, 69 35 C76 35, 79 28, 74 20 Z"
                    fill={SACK_BASE}
                    stroke={OUTLINE}
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <path d="M67 29 C69 33, 75 32, 75 26" stroke={SACK_SHADE} strokeWidth="2" strokeLinecap="round" />
                  <rect x="65" y="25" width="6" height="5" rx="1" transform="rotate(-10 68 27.5)" fill={SACK_PATCH} stroke={OUTLINE} strokeWidth="1.4" strokeDasharray="2 1.5" />
                </g>
              ) : (
                <g>
                  {/* Ушки узла */}
                  <path d="M70 28 C67 21, 72 20, 74 27" fill={SACK_BASE} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
                  <path d="M74 28 C78 23, 81 26, 76 30" fill={SACK_SHADE} stroke={OUTLINE} strokeWidth="2" strokeLinejoin="round" />
                  {/* Висящий узелок с заплаткой */}
                  <path
                    d="M69 30 C64 35, 65 45, 73 46 C80 46, 83 39, 77 30 Z"
                    fill={SACK_BASE}
                    stroke={OUTLINE}
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <path d="M69 41 C72 44, 78 44, 79 38" stroke={SACK_SHADE} strokeWidth="2" strokeLinecap="round" />
                  <rect x="70" y="36" width="6" height="5.5" rx="1" transform="rotate(8 73 39)" fill={SACK_PATCH} stroke={OUTLINE} strokeWidth="1.4" strokeDasharray="2 1.5" />
                </g>
              )}
            </g>
          </g>

          {/* Ножки-веточки */}
          {isAir ? (
            <>
              <g className="bolus-leg-l" style={pivot(39, 79)}>
                <path d="M39 78 L36 88 L40 93 L37 97" stroke={OUTLINE} strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M39 78 L36 88 L40 93 L37 97" stroke={TWIG} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </g>
              <g className="bolus-leg-r" style={pivot(58, 76)}>
                <path d="M58 76 L69 72 L67 84 L62 86" stroke={OUTLINE} strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M58 76 L69 72 L67 84 L62 86" stroke={TWIG} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            </>
          ) : (
            <>
              <g className="bolus-leg-l" style={pivot(40, 81)}>
                <path d="M40 80 L40 92 L35 97" stroke={OUTLINE} strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M40 80 L40 92 L35 97" stroke={TWIG} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M34 97 H41" stroke={OUTLINE} strokeWidth="3.2" strokeLinecap="round" />
              </g>
              <g className="bolus-leg-r" style={pivot(56, 81)}>
                <path d="M56 80 L57 92 L62 97" stroke={OUTLINE} strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M56 80 L57 92 L62 97" stroke={TWIG} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M56 97 H63" stroke={OUTLINE} strokeWidth="3.2" strokeLinecap="round" />
              </g>
            </>
          )}

          {/* Левая рука-веточка */}
          <g className="bolus-arm-l" style={pivot(27, 50)}>
            {isAir ? (
              <g>
                <path d="M27 50 L18 48 L15 43" stroke={OUTLINE} strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M27 50 L18 48 L15 43" stroke={TWIG} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="15" cy="43" r="2.2" fill={TWIG} stroke={OUTLINE} strokeWidth="1.6" />
              </g>
            ) : (
              <g>
                <path d="M27 52 L21 63 L21 75" stroke={OUTLINE} strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M27 52 L21 63 L21 75" stroke={TWIG} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M21 75 L18 79 M21 75 L23 79" stroke={OUTLINE} strokeWidth="2" strokeLinecap="round" />
              </g>
            )}
          </g>

          {/* Правая рука-веточка */}
          <g className="bolus-arm-r" style={pivot(69, 50)}>
            {isAir ? (
              <g>
                <path d="M69 50 L79 41 L84 32" stroke={OUTLINE} strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M69 50 L79 41 L84 32" stroke={TWIG} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M84 32 L83 28 M84 32 L87 29 M84 32 L88 33" stroke={OUTLINE} strokeWidth="1.8" strokeLinecap="round" />
              </g>
            ) : (
              <g>
                <path d="M69 52 L75 63 L75 75" stroke={OUTLINE} strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M69 52 L75 63 L75 75" stroke={TWIG} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M75 75 L73 79 M75 75 L78 79" stroke={OUTLINE} strokeWidth="2" strokeLinecap="round" />
              </g>
            )}
          </g>

          {/* Бугристое грушевидное тельце Болюса */}
          <g className="bolus-body" style={pivot(48, 72)}>
            {/* Зелёный росток на макушке */}
            <g className="bolus-sprout" style={pivot(48, 24)}>
              <path d="M48 25 Q49 17 51 11" stroke={OUTLINE} strokeWidth="3.2" strokeLinecap="round" />
              <path d="M48 25 Q49 17 51 11" stroke={SPROUT_DARK} strokeWidth="1.8" strokeLinecap="round" />
              <path
                d="M49 17 C43 15, 40 9, 44 8 C47 8, 49 12, 49 17 Z"
                fill={SPROUT_LIGHT}
                stroke={OUTLINE}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <path
                d="M50 15 C52 8, 59 5, 59 10 C59 14, 54 16, 50 15 Z"
                fill={SPROUT_DARK}
                stroke={OUTLINE}
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
            </g>

            {/* Органический силуэт земляного комочка */}
            <path
              d="M48 23 C54 22, 60 25, 62 30 C66 32, 69 37, 68 42 C72 47, 74 54, 71 60 C74 67, 70 75, 63 79 C58 83, 52 83, 48 82 C43 83, 37 83, 32 79 C26 75, 22 68, 25 61 C22 55, 24 47, 28 42 C27 37, 30 31, 34 29 C37 25, 42 22, 48 23 Z"
              fill={MUD_BASE}
              stroke={OUTLINE}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />

            {/* Объём и текстурные бугорки */}
            <path
              d="M28 63 C31 74, 41 79, 51 79 C61 79, 68 72, 69 62 C67 70, 59 75, 48 75 C37 75, 30 70, 28 63 Z"
              fill={MUD_DARK}
              opacity="0.72"
            />
            <ellipse cx="42" cy="31" rx="8" ry="4.5" fill={MUD_LIGHT} opacity="0.55" />
            <ellipse cx="56" cy="59" rx="7" ry="5" fill={MUD_LIGHT} opacity="0.38" />
            <ellipse cx="36" cy="61" rx="5.5" ry="4.2" fill={MUD_DARK} opacity="0.32" />
            <path d="M35 55 Q40 53 43 56" stroke={MUD_SPECK} strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
            <path d="M54 66 Q58 69 62 66" stroke={MUD_SPECK} strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
            <circle cx="38" cy="68" r="1.4" fill={MUD_SPECK} opacity="0.6" />
            <circle cx="51" cy="54" r="1.2" fill={MUD_SPECK} opacity="0.55" />
            <circle cx="60" cy="51" r="1.3" fill={MUD_SPECK} opacity="0.5" />

            {/* Сонные расслабленные глаза с живым морганием */}
            <g className="bolus-eyes" style={pivot(48, 39)}>
              {/* Левый глаз */}
              <ellipse cx="41" cy="39.5" rx="4.2" ry="3.4" fill="#f8fafc" stroke={OUTLINE} strokeWidth="1.8" />
              <circle cx="41.4" cy="40" r="1.5" fill={OUTLINE} />
              <circle cx="41.9" cy="39.3" r="0.55" fill="#fff" />
              <path d="M36.5 39 C38.5 36.2, 43.5 36.2, 45.5 39 L45 36.5 C43 34.8, 39 34.8, 37 36.5 Z" fill={MUD_BASE} />
              <path d="M36.6 38.8 Q41 37 45.4 38.8" stroke={OUTLINE} strokeWidth="1.9" strokeLinecap="round" />

              {/* Правый глаз */}
              <ellipse cx="55.5" cy="39.5" rx="4.2" ry="3.4" fill="#f8fafc" stroke={OUTLINE} strokeWidth="1.8" />
              <circle cx="55.2" cy="40" r="1.5" fill={OUTLINE} />
              <circle cx="55.7" cy="39.3" r="0.55" fill="#fff" />
              <path d="M51 39 C53 36.2, 58 36.2, 60 39 L59.5 36.5 C57.5 34.8, 53.5 34.8, 51.5 36.5 Z" fill={MUD_BASE} />
              <path d="M51.1 38.8 Q55.5 37 59.9 38.8" stroke={OUTLINE} strokeWidth="1.9" strokeLinecap="round" />
            </g>

            {/* Рот: спокойная полоска в покое, радостная приоткрытая улыбка в прыжке */}
            {isAir ? (
              <ellipse cx="48.5" cy="46.5" rx="3.4" ry="2.2" fill={OUTLINE} />
            ) : (
              <path d="M44.5 46.5 Q48.5 47.6 52.5 46.2" stroke={OUTLINE} strokeWidth="2.1" strokeLinecap="round" />
            )}
          </g>

          {/* Мелкие комочки-пылинки в воздухе во время прыжка */}
          {isAir && (
            <g className="bolus-crumbs" fill={MUD_DARK}>
              <circle cx="63" cy="24" r="1.5" />
              <circle cx="31" cy="27" r="1.2" />
              <circle cx="71" cy="68" r="1.3" />
            </g>
          )}
        </g>
      </svg>
    </span>
  );
}
