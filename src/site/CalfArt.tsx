import type { CSSProperties } from 'react';

export interface CalfArtProps {
  /** Фаза роста 0..3. */
  phase: number;
  /** Грустный при нуле любой потребности. */
  sad?: boolean;
  /** Временная анимация радости/отклика. */
  excited?: boolean;
  /** Количество мыльных пузырей при купании. */
  bubbles?: number;
  /** Количество сердечек при поглаживании. */
  hearts?: number;
  size?: number;
  className?: string;
}

const OUTLINE = '#2c3a47';
const BODY = '#9aa6b2';
const BODY_SHADE = '#7f8c99';
const BODY_LIGHT = '#b8c3ce';
const EAR_INNER = '#d9a7a0';
const TUSH = '#f6efd9';
const GROUND = '#e6c994';
const GRASS = '#5ba85a';

const SCALE_BY_PHASE = [0.78, 0.86, 0.94, 1] as const;

function pivot(x: number, y: number): CSSProperties {
  return { transformOrigin: `${x}px ${y}px` };
}

/**
 * Азиатский слонёнок Болюс в стилистике Bolus.tsx / SavannaArt.tsx:
 * два лобных бугра, округлые уши, один пальцевидный вырост на кончике хобота.
 * TODO: при необходимости заменить на финальные иллюстрации художника.
 */
export function CalfArt({
  phase,
  sad = false,
  excited = false,
  bubbles = 0,
  hearts = 0,
  size = 180,
  className = '',
}: CalfArtProps) {
  const s = SCALE_BY_PHASE[Math.max(0, Math.min(3, phase))] ?? 1;
  const stateCls = excited ? ' is-excited' : sad ? ' is-sad' : ' is-happy';

  return (
    <span className={`calf-art${stateCls}${className ? ` ${className}` : ''}`} aria-hidden="true">
      <svg viewBox="0 0 220 180" width={size} height={Math.round((size * 180) / 220)} fill="none">
        {/* Саванная полянка и мягкая тень */}
        <ellipse cx="110" cy="154" rx="82" ry="16" fill={GROUND} opacity="0.45" />
        <ellipse className="calf-shadow" cx="110" cy="152" rx={50 * s} ry={8 * s} fill="rgba(15,23,42,.16)" style={pivot(110, 152)} />
        <path d="M40 156 Q44 144 48 156 M46 156 Q52 146 54 156" stroke={GRASS} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M168 154 Q172 143 176 154 M175 154 Q180 146 183 154" stroke={GRASS} strokeWidth="2.5" strokeLinecap="round" />

        {/* Масштабируемая фигура слонёнка по фазе роста */}
        <g transform={`translate(110, 150) scale(${s}) translate(-110, -150)`}>
          <g className="calf-body-anim" style={pivot(110, 148)}>
            {/* Хвостик */}
            <path d="M156 108 Q170 112 169 125" stroke={OUTLINE} strokeWidth="3.2" strokeLinecap="round" />
            <ellipse cx="169" cy="127" rx="3.2" ry="4.5" fill={BODY_SHADE} stroke={OUTLINE} strokeWidth="2" />

            {/* Задние ноги */}
            <rect x="128" y="118" width="16" height="30" rx="7" fill={BODY_SHADE} stroke={OUTLINE} strokeWidth="3" />
            <rect x="86" y="118" width="16" height="30" rx="7" fill={BODY_SHADE} stroke={OUTLINE} strokeWidth="3" />

            {/* Туловище */}
            <ellipse cx="118" cy="104" rx="42" ry="30" fill={BODY} stroke={OUTLINE} strokeWidth="3.2" />
            <path d="M88 86 Q118 76 144 88" stroke={BODY_LIGHT} strokeWidth="4" strokeLinecap="round" opacity="0.55" />

            {/* Передние ноги */}
            <rect x="74" y="118" width="17" height="32" rx="7.5" fill={BODY} stroke={OUTLINE} strokeWidth="3" />
            <rect x="114" y="120" width="17" height="30" rx="7.5" fill={BODY} stroke={OUTLINE} strokeWidth="3" />

            {/* Ухо (меньше и округлое — признак азиатского слона) */}
            <g className="calf-ear" style={pivot(95, 76)}>
              <path
                d="M95 62 C112 58, 120 74, 113 92 C108 100, 95 98, 92 86 Z"
                fill={BODY_SHADE}
                stroke={OUTLINE}
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path d="M98 69 C107 68, 111 77, 107 87" stroke={EAR_INNER} strokeWidth="4" strokeLinecap="round" opacity="0.7" />
            </g>

            {/* Голова с двумя характерными лобными буграми азиатского слона */}
            <path
              d="M52 78 C50 58, 63 48, 72 52 C77 48, 92 50, 95 66 C98 84, 86 98, 68 96 C57 95, 53 88, 52 78 Z"
              fill={BODY}
              stroke={OUTLINE}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            {/* Пушок на макушке у самых маленьких фаз */}
            {phase === 0 && (
              <path d="M68 50 Q71 42 74 50 M75 49 Q79 42 81 50" stroke={OUTLINE} strokeWidth="2.2" strokeLinecap="round" />
            )}

            {/* Небольшой бивень/туш у старших фаз */}
            {phase >= 2 && (
              <path
                d={phase === 3 ? 'M58 90 Q46 95 44 86' : 'M59 90 Q53 93 51 89'}
                stroke={TUSH}
                strokeWidth={phase === 3 ? 4.5 : 3.5}
                strokeLinecap="round"
              />
            )}

            {/* Хобот с одним пальцевидным выростом на кончике */}
            <g className="calf-trunk" style={pivot(56, 84)}>
              <path
                d={sad
                  ? 'M56 82 C46 94, 46 112, 52 120'
                  : excited
                    ? 'M56 82 C42 78, 36 62, 46 54'
                    : 'M56 82 C44 92, 42 108, 50 112 C54 114, 57 110, 55 107'}
                stroke={OUTLINE}
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d={sad
                  ? 'M56 82 C46 94, 46 112, 52 120'
                  : excited
                    ? 'M56 82 C42 78, 36 62, 46 54'
                    : 'M56 82 C44 92, 42 108, 50 112 C54 114, 57 110, 55 107'}
                stroke={BODY}
                strokeWidth="6.8"
                strokeLinecap="round"
              />
            </g>

            {/* Глаз и выражение */}
            {sad ? (
              <g>
                <path d="M64 70 Q68 74 72 70" stroke={OUTLINE} strokeWidth="2.6" strokeLinecap="round" />
                <path d="M63 64 L72 67" stroke={OUTLINE} strokeWidth="2" strokeLinecap="round" />
              </g>
            ) : (
              <g>
                <circle cx="68" cy="70" r="3.4" fill={OUTLINE} />
                <circle cx="67" cy="68.8" r="1.1" fill="#fff" />
                <ellipse cx="76" cy="78" rx="4" ry="2.2" fill={EAR_INNER} opacity="0.65" />
              </g>
            )}
          </g>
        </g>

        {/* Мыльные пузыри во время купания */}
        {bubbles > 0 && (
          <g className="calf-bubbles">
            {Array.from({ length: Math.min(bubbles, 6) }, (_, i) => {
              const bx = 68 + (i * 23) % 90;
              const by = 42 + ((i * 19) % 52);
              const br = 5 + (i % 3) * 2.5;
              return (
                <g key={i}>
                  <circle cx={bx} cy={by} r={br} fill="rgba(186, 230, 253, 0.72)" stroke="#38bdf8" strokeWidth="1.6" />
                  <circle cx={bx - br * 0.3} cy={by - br * 0.3} r={br * 0.25} fill="#fff" />
                </g>
              );
            })}
          </g>
        )}

        {/* Сердечки во время поглаживания */}
        {hearts > 0 && (
          <g className="calf-hearts">
            {Array.from({ length: Math.min(hearts, 4) }, (_, i) => {
              const hx = 56 + i * 32;
              const hy = 34 - (i % 2) * 10;
              return (
                <path
                  key={i}
                  d={`M${hx} ${hy + 5} C${hx - 6} ${hy - 1}, ${hx - 10} ${hy + 7}, ${hx} ${hy + 13} C${hx + 10} ${hy + 7}, ${hx + 6} ${hy - 1}, ${hx} ${hy + 5} Z`}
                  fill="#fb7185"
                  stroke="#be123c"
                  strokeWidth="1.4"
                />
              );
            })}
          </g>
        )}
      </svg>
    </span>
  );
}
