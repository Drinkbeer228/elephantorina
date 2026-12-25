/**
 * Библиотека выразительных SVG-спрайтов в едином тёплом мультяшном 2.5D-стиле
 * для интерактивной Карты мира Elephantorina.
 * Все цвета привязаны к CSS-переменным (`--wm-*`), чтобы одинаково хорошо
 * выглядеть в светлой и тёмной темах.
 */
import type { CSSProperties } from 'react';
import type { WorldProp, WorldSpriteKind } from './worldMapLayout';

const OUTLINE = 'var(--wm-outline, #2d3c42)';

function swayVars(seed: number, baseDur = 6.2, span = 3.2): CSSProperties {
  const r1 = (seed % 997) / 997;
  const r2 = ((seed >> 5) % 991) / 991;
  return {
    '--wm-sway-dur': `${(baseDur + r1 * span).toFixed(1)}s`,
    '--wm-sway-delay': `-${(r2 * baseDur).toFixed(1)}s`,
  } as CSSProperties;
}

/** Тонкий силуэт слонёнка/взрослого слона для переиспользования в сценах. */
function ElephantBody({
  x = 0,
  y = 0,
  s = 1,
  trunk = 'down',
  submerged = false,
  muddy = false,
}: {
  x?: number;
  y?: number;
  s?: number;
  trunk?: 'down' | 'drink' | 'spray' | 'up';
  submerged?: boolean;
  muddy?: boolean;
}) {
  const bodyFill = muddy ? 'var(--wm-mud-ele, #8b7462)' : 'var(--wm-ele, #98a8b2)';
  const shadeFill = muddy ? 'var(--wm-mud-ele-d, #6e5948)' : 'var(--wm-ele-d, #798a96)';
  const earInner = muddy ? '#a18674' : '#e6b8b6';

  const trunkPath =
    trunk === 'spray'
      ? 'M 20 -8 C 28 -14, 30 -28, 22 -34 C 19 -36, 16 -32, 18 -27 C 21 -21, 18 -14, 14 -6'
      : trunk === 'drink'
        ? 'M 19 -6 C 27 -2, 31 8, 29 19 C 28 24, 34 25, 36 22'
        : trunk === 'up'
          ? 'M 19 -8 C 26 -14, 28 -22, 23 -25'
          : 'M 19 -6 C 25 -1, 25 9, 20 15 C 18 17, 22 18, 24 15';

  return (
    <g transform={`translate(${x}, ${y}) scale(${s})`}>
      {!submerged && (
        <ellipse cx="0" cy="18" rx="22" ry="5.5" fill="var(--wm-shadow, rgba(22,38,28,0.22))" />
      )}
      {!submerged && (
        <>
          {/* Дальние ноги */}
          <rect x="-15" y="4" width="7" height="14" rx="3" fill={shadeFill} stroke={OUTLINE} strokeWidth="1.6" />
          <rect x="4" y="4" width="7" height="14" rx="3" fill={shadeFill} stroke={OUTLINE} strokeWidth="1.6" />
        </>
      )}
      {/* Хвост */}
      <path d="M -21 -2 Q -27 2 -25 10" fill="none" stroke={OUTLINE} strokeWidth="2.1" strokeLinecap="round" />
      {/* Туловище */}
      <path
        d={
          submerged
            ? 'M -20 4 C -21 -12, -5 -18, 12 -14 C 22 -11, 25 -2, 21 5 Z'
            : 'M -22 2 C -23 -14, -6 -20, 11 -15 C 21 -12, 24 -2, 20 8 C 14 12, -13 12, -22 2 Z'
        }
        fill={bodyFill}
        stroke={OUTLINE}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Мягкий верхний блик спины */}
      <path d="M -14 -11 C -4 -16, 8 -14, 14 -9" fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="2.4" strokeLinecap="round" />
      {!submerged && (
        <>
          {/* Ближние ноги */}
          <rect x="-10" y="5" width="7.5" height="13.5" rx="3" fill={bodyFill} stroke={OUTLINE} strokeWidth="1.6" />
          <rect x="8" y="5" width="7.5" height="13.5" rx="3" fill={bodyFill} stroke={OUTLINE} strokeWidth="1.6" />
        </>
      )}
      {/* Голова */}
      <ellipse cx="14" cy="-9" rx="10.5" ry="9.5" fill={bodyFill} stroke={OUTLINE} strokeWidth="1.8" />
      {/* Большое ухо */}
      <path
        d="M 10 -15 C 0 -19, -4 -7, 4 -1 C 8 2, 12 -2, 12 -9 Z"
        fill={shadeFill}
        stroke={OUTLINE}
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path d="M 8 -12 C 3 -14, 1 -7, 5 -3 C 7 -1, 9 -4, 9 -8 Z" fill={earInner} opacity="0.6" />
      {/* Бивень */}
      <path d="M 17 -3 Q 25 1 28 -4" fill="none" stroke="#f7f1de" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M 17 -3 Q 25 1 28 -4" fill="none" stroke={OUTLINE} strokeWidth="0.9" strokeLinecap="round" />
      {/* Хобот */}
      <path d={trunkPath} fill="none" stroke={OUTLINE} strokeWidth="6.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d={trunkPath} fill="none" stroke={bodyFill} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      {/* Глаз */}
      <circle cx="18" cy="-11" r="1.4" fill={OUTLINE} />
      <circle cx="18.4" cy="-11.4" r="0.5" fill="#fff" />
    </g>
  );
}

export function WorldPropSprite({ prop }: { prop: WorldProp }) {
  const sx = prop.flip ? -prop.scale : prop.scale;
  const sy = prop.scale;
  const life = prop.life;
  const opacity = 0.25 + 0.75 * Math.min(1, life * 1.15);
  const tf = `translate(${prop.x}, ${prop.y}) scale(${sx}, ${sy})`;
  const sway = swayVars(prop.seed);

  switch (prop.kind) {
    case 'elephant-bathe':
      return (
        <g transform={tf} className="wm-sprite wm-ele-bathe" style={{ ...sway, opacity: Math.max(0.55, opacity) }}>
          {/* Водные круги и пена вокруг купающегося слона */}
          <ellipse cx="0" cy="6" rx="34" ry="11" fill="none" stroke="rgba(255,255,255,0.62)" strokeWidth="2" className="wm-ripple" />
          <ellipse cx="0" cy="6" rx="26" ry="7.5" fill="rgba(218,247,255,0.34)" />
          <ElephantBody submerged trunk="spray" />
          {/* Струя воды и брызги */}
          <g className="wm-spray">
            <path d="M 21 -34 C 14 -50, -6 -52, -16 -34" fill="none" stroke="rgba(232,250,255,0.88)" strokeWidth="2.8" strokeLinecap="round" strokeDasharray="5 4" />
            <circle cx="-18" cy="-29" r="2.2" fill="#e6faff" />
            <circle cx="-10" cy="-42" r="1.8" fill="#e6faff" />
            <circle cx="4" cy="-48" r="2" fill="#e6faff" />
            <circle cx="15" cy="-41" r="1.7" fill="#e6faff" />
          </g>
          {/* Водная кайма спереди */}
          <path d="M -25 5 Q -12 10 0 6 Q 12 10 25 5" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="2.3" strokeLinecap="round" />
        </g>
      );

    case 'elephant-calf':
      return (
        <g transform={tf} className="wm-sprite wm-ele-calf" style={{ ...sway, opacity: Math.max(0.45, opacity) }}>
          <ellipse cx="0" cy="7" rx="24" ry="8" fill="none" stroke="rgba(255,255,255,0.58)" strokeWidth="1.8" className="wm-ripple" />
          <ElephantBody submerged s={0.72} trunk="up" />
          <g className="wm-spray">
            <circle cx="18" cy="-16" r="1.9" fill="#e6faff" />
            <circle cx="24" cy="-10" r="1.5" fill="#e6faff" />
            <circle cx="-14" cy="-4" r="1.5" fill="#e6faff" />
          </g>
          <path d="M -18 5 Q -8 9 0 6 Q 10 9 18 5" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="2" strokeLinecap="round" />
        </g>
      );

    case 'elephant-drink':
      return (
        <g transform={tf} className="wm-sprite" style={{ ...sway, opacity: Math.max(0.5, opacity) }}>
          <ellipse cx="32" cy="21" rx="11" ry="4" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1.6" className="wm-ripple" />
          <ElephantBody trunk="drink" s={0.94} />
        </g>
      );

    case 'elephant-mud':
      return (
        <g transform={tf} className="wm-sprite" style={{ ...sway, opacity: Math.max(0.55, opacity) }}>
          <ellipse cx="-24" cy="8" rx="19" ry="7" fill="rgba(78,52,32,0.34)" />
          <ellipse cx="22" cy="10" rx="22" ry="8" fill="rgba(78,52,32,0.34)" />
          <ElephantBody x={-26} y={2} s={0.78} submerged muddy trunk="up" />
          <ElephantBody x={22} y={4} s={0.88} submerged muddy trunk="down" />
          <circle cx="-4" cy="14" r="2.2" fill="rgba(166,128,96,0.65)" stroke="rgba(72,48,28,0.45)" strokeWidth="0.9" />
          <circle cx="3" cy="18" r="1.5" fill="rgba(166,128,96,0.65)" stroke="rgba(72,48,28,0.45)" strokeWidth="0.9" />
        </g>
      );

    case 'elephant-herd':
      return (
        <g transform={tf} className="wm-sprite" style={{ opacity: Math.max(0.45, opacity) }}>
          <ElephantBody x={-34} y={-6} s={0.72} trunk="down" />
          <ElephantBody x={4} y={2} s={0.92} trunk="down" />
          <ElephantBody x={32} y={10} s={0.56} trunk="up" />
        </g>
      );

    case 'elephant-graze':
      return (
        <g transform={tf} className="wm-sprite" style={{ opacity: Math.max(0.5, opacity) }}>
          <ElephantBody s={0.92} trunk="up" />
          <ellipse cx="27" cy="-16" rx="5" ry="3.2" fill="var(--wm-foliage-hi, #7bc759)" stroke={OUTLINE} strokeWidth="1.2" />
        </g>
      );

    case 'baobab': {
      const hasLeaves = life > 0.05;
      const foliageOp = hasLeaves ? 0.42 + 0.58 * life : 0;
      const foliageScale = 0.72 + 0.34 * life;
      return (
        <g transform={tf} className="wm-sprite">
          <ellipse cx="0" cy="24" rx="29" ry="8.5" fill="var(--wm-shadow, rgba(22,38,28,0.22))" />
          {/* Мощный бутылкообразный ствол */}
          <path
            d="M -16 24 C -13 10, -10 -4, -9 -18 L -20 -28 L -14 -31 L -6 -23 L -1 -33 L 5 -32 L 3 -22 L 15 -31 L 20 -26 L 9 -17 C 11 -3, 14 10, 18 24 C 10 26, -8 26, -16 24 Z"
            fill="var(--wm-baobab-bark, #a98160)"
            stroke={OUTLINE}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M -8 20 C -6 8, -5 -6, -4 -16" fill="none" stroke="rgba(255,235,205,0.32)" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M 6 20 C 5 10, 4 -2, 3 -12" fill="none" stroke="rgba(72,48,30,0.28)" strokeWidth="2.2" strokeLinecap="round" />
          {/* На нулевом прогрессе — выразительные сухие ветви баобаба; с прогрессом пышная зелёная крона */}
          {!hasLeaves ? (
            <g fill="none" stroke="var(--wm-baobab-bark, #a98160)" strokeLinecap="round" strokeLinejoin="round">
              <path d="M -17 -29 L -26 -36 M -19 -28 L -28 -27 M -1 -32 L -4 -41 M 3 -32 L 9 -40 M 17 -28 L 26 -34 M 18 -27 L 26 -24" strokeWidth="3.2" />
              <path d="M -17 -29 L -26 -36 M -19 -28 L -28 -27 M -1 -32 L -4 -41 M 3 -32 L 9 -40 M 17 -28 L 26 -34 M 18 -27 L 26 -24" stroke={OUTLINE} strokeWidth="1.2" />
            </g>
          ) : (
            <g className="wm-sway" style={{ ...sway, transformOrigin: '0px -26px' }}>
              <g opacity={foliageOp} transform={`translate(0, -28) scale(${foliageScale}) translate(0, 28)`}>
                <ellipse cx="-16" cy="-28" rx="14.5" ry="9" fill="var(--wm-foliage-d, #488a42)" stroke={OUTLINE} strokeWidth="1.6" />
                <ellipse cx="16" cy="-28" rx="14.5" ry="9" fill="var(--wm-foliage-d, #488a42)" stroke={OUTLINE} strokeWidth="1.6" />
                <ellipse cx="0" cy="-35" rx="21" ry="11.5" fill="var(--wm-foliage, #62ab4e)" stroke={OUTLINE} strokeWidth="1.7" />
                <ellipse cx="-5" cy="-38" rx="11.5" ry="5.8" fill="var(--wm-foliage-hi, #87cb5f)" opacity="0.78" />
                {life > 0.72 && (
                  <>
                    <circle cx="-11" cy="-33" r="2.1" fill="#fde68a" />
                    <circle cx="9" cy="-34" r="2" fill="#fbcfe8" />
                  </>
                )}
              </g>
            </g>
          )}
        </g>
      );
    }

    case 'acacia': {
      const fOp = life <= 0.04 ? 0.72 : 0.78 + 0.22 * life;
      const fSc = life <= 0.04 ? 0.92 : 0.92 + 0.14 * life;
      const canopyDark = life <= 0.04 ? 'var(--wm-dry-canopy-d, #8a7f46)' : 'var(--wm-foliage-d, #488a42)';
      const canopyMid = life <= 0.04 ? 'var(--wm-dry-canopy, #a89958)' : 'var(--wm-foliage, #64af4d)';
      const canopyHi = life <= 0.04 ? 'var(--wm-dry-bush, #c4ad66)' : 'var(--wm-foliage-hi, #8cd062)';
      return (
        <g transform={tf} className="wm-sprite">
          <ellipse cx="0" cy="20" rx="33" ry="9" fill="var(--wm-shadow, rgba(22,38,28,0.2))" />
          {/* Изящный разветвлённый ствол */}
          <path
            d="M -4 20 C -3 8, -2 -2, -1 -12 L -19 -24 L -15 -27 L 0 -17 L 1 -28 L 5 -28 L 4 -16 L 19 -25 L 22 -21 L 4 -11 C 4 -1, 5 9, 6 20 Z"
            fill="var(--wm-bark, #855e42)"
            stroke={OUTLINE}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <g className="wm-sway" style={{ ...sway, transformOrigin: '0px -24px' }}>
            <g opacity={fOp} transform={`translate(0, -25) scale(${fSc}) translate(0, 25)`}>
              <path
                d="M -38 -20 C -40 -31, -24 -36, -12 -33 C -4 -41, 14 -41, 22 -33 C 34 -35, 42 -28, 38 -20 C 30 -15, -28 -15, -38 -20 Z"
                fill={canopyDark}
                stroke={OUTLINE}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M -32 -23 C -30 -31, -16 -34, -8 -31 C 0 -37, 14 -37, 21 -30 C 30 -31, 34 -26, 30 -22 Z"
                fill={canopyMid}
              />
              <ellipse cx="-2" cy="-31" rx="14" ry="4.5" fill={canopyHi} opacity="0.72" />
            </g>
          </g>
        </g>
      );
    }

    case 'dry-tree':
      return (
        <g transform={tf} className="wm-sprite">
          <ellipse cx="0" cy="18" rx="16" ry="5" fill="var(--wm-shadow, rgba(22,38,28,0.16))" />
          <path
            d="M -5 18 C -4 8, -3 0, -2 -10 L -15 -22 L -12 -24 L -1 -14 L 0 -27 L 3 -26 L 3 -14 L 14 -23 L 16 -20 L 4 -9 C 4 0, 5 9, 6 18 Z"
            fill="var(--wm-dry-bark, #9d7d5e)"
            stroke={OUTLINE}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          {life > 0.35 && (
            <g opacity={Math.min(1, (life - 0.35) * 1.8)}>
              <circle cx="-13" cy="-23" r="4.5" fill="var(--wm-foliage-hi, #84c95e)" stroke={OUTLINE} strokeWidth="1.2" />
              <circle cx="15" cy="-22" r="4" fill="var(--wm-foliage, #64af4d)" stroke={OUTLINE} strokeWidth="1.2" />
              <circle cx="2" cy="-28" r="5" fill="var(--wm-foliage-hi, #84c95e)" stroke={OUTLINE} strokeWidth="1.2" />
            </g>
          )}
        </g>
      );

    case 'bush-bloom': {
      const blooming = life > 0.1;
      return (
        <g transform={tf} className="wm-sprite">
          <ellipse cx="0" cy="9" rx="18" ry="5.5" fill="var(--wm-shadow, rgba(22,38,28,0.18))" />
          <path
            d="M -16 7 C -18 -2, -10 -10, -2 -8 C 3 -14, 14 -12, 16 -3 C 20 3, 14 10, 0 10 C -10 10, -15 9, -16 7 Z"
            fill={blooming ? 'var(--wm-foliage, #5fa84c)' : 'var(--wm-dry-canopy, #a89958)'}
            stroke={OUTLINE}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <ellipse
            cx="-2"
            cy="-3"
            rx="10"
            ry="5"
            fill={blooming ? 'var(--wm-foliage-hi, #83c95e)' : 'var(--wm-dry-bush, #c4ad66)'}
            opacity="0.72"
          />
          {blooming && (
            <g opacity={Math.min(1, 0.35 + life * 0.75)}>
              <circle cx="-7" cy="1" r="2.7" fill="#f78aa5" stroke={OUTLINE} strokeWidth="0.9" />
              <circle cx="4" cy="-5" r="2.5" fill="#ffd15c" stroke={OUTLINE} strokeWidth="0.9" />
              <circle cx="9" cy="3" r="2.3" fill="#f78aa5" stroke={OUTLINE} strokeWidth="0.9" />
              <circle cx="-1" cy="4" r="2" fill="#fff5d1" />
            </g>
          )}
        </g>
      );
    }

    case 'bush-dry':
      return (
        <g transform={tf} className="wm-sprite">
          <ellipse cx="0" cy="8" rx="14" ry="4" fill="var(--wm-shadow, rgba(22,38,28,0.15))" />
          <path
            d="M -12 7 Q -9 -4 -14 -8 M -6 7 Q -4 -6 -2 -10 M 0 7 Q 2 -5 6 -11 M 6 7 Q 11 -3 14 -7"
            fill="none"
            stroke={life > 0.55 ? 'var(--wm-foliage, #5fa84c)' : 'var(--wm-dry-bush, #b68d4c)'}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M -9 7 Q -5 -2 -7 -6 M 3 7 Q 7 -1 9 -6"
            fill="none"
            stroke={OUTLINE}
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.6"
          />
          {life > 0.65 && <circle cx="3" cy="-8" r="2.1" fill="#ffd15c" stroke={OUTLINE} strokeWidth="0.8" />}
        </g>
      );

    case 'reeds-lilies':
      return (
        <g transform={tf} className="wm-sprite">
          {/* Кувшинки на воде */}
          <path d="M 8 10 A 10 6 0 1 1 20 7 L 14 10 Z" fill="#4f9d5a" stroke={OUTLINE} strokeWidth="1.3" />
          <path d="M 22 15 A 7.5 4.5 0 1 1 32 13 L 27 15 Z" fill="#63b562" stroke={OUTLINE} strokeWidth="1.2" />
          {/* Розовый лотос */}
          {life > 0.05 && (
            <g transform="translate(15, 7)">
              <path d="M -4 0 Q -5 -6 0 -7 Q 5 -6 4 0 Z" fill="#f79cb8" stroke={OUTLINE} strokeWidth="1" />
              <circle cx="0" cy="-3" r="1.6" fill="#ffd452" />
            </g>
          )}
          {/* Камыши */}
          <g className="wm-sway" style={{ ...sway, transformOrigin: '-8px 12px' }}>
            <path d="M -14 12 Q -18 -4 -20 -14 M -9 12 Q -9 -6 -7 -18 M -4 12 Q 0 -3 3 -12" fill="none" stroke="#3c7d48" strokeWidth="2.6" strokeLinecap="round" />
            <ellipse cx="-20" cy="-12" rx="2.4" ry="5.5" fill="#7a4e32" stroke={OUTLINE} strokeWidth="1" />
            <ellipse cx="-7" cy="-16" rx="2.5" ry="6" fill="#7a4e32" stroke={OUTLINE} strokeWidth="1" />
          </g>
        </g>
      );

    case 'islet':
      return (
        <g transform={tf} className="wm-sprite">
          <ellipse cx="0" cy="6" rx="48" ry="22" fill="rgba(165,228,232,0.44)" />
          <ellipse cx="0" cy="5" rx="39" ry="16.5" fill="var(--wm-shore-d, #d8bd84)" />
          <ellipse cx="0" cy="2.5" rx="35" ry="14" fill="var(--wm-shore, #e6cf99)" stroke={OUTLINE} strokeWidth="1.5" />
          <ellipse cx="-3" cy="0.5" rx="25" ry="9.5" fill={life > 0.08 ? 'var(--wm-meadow, #9cc46a)' : 'var(--wm-dry-canopy, #a89958)'} />
          <circle cx="15" cy="-3" r="5" fill="var(--wm-stone, #939ea8)" stroke={OUTLINE} strokeWidth="1.2" />
          <circle cx="20" cy="1" r="3" fill="var(--wm-stone-d, #77828b)" stroke={OUTLINE} strokeWidth="1.1" />
          <path d="M -11 2 Q -14 -9 -17 -14 M -7 2 Q -6 -11 -4 -16 M -3 2 Q 1 -8 4 -11" fill="none" stroke={life > 0.08 ? '#3d8048' : '#8d7f4b'} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );

    case 'boulder':
      return (
        <g transform={tf} className="wm-sprite">
          <ellipse cx="0" cy="14" rx="24" ry="6.5" fill="var(--wm-shadow, rgba(22,38,28,0.22))" />
          <path d="M -21 12 C -22 -2, -10 -12, 2 -10 C 12 -9, 16 -2, 15 12 Z" fill="var(--wm-stone, #929ca3)" stroke={OUTLINE} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M -13 -4 C -7 -8, 2 -8, 8 -3" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M 4 14 C 5 4, 14 -2, 21 2 C 25 5, 25 11, 22 14 Z" fill="var(--wm-stone-d, #79848c)" stroke={OUTLINE} strokeWidth="1.6" strokeLinejoin="round" />
          {life > 0.12 && (
            <path d="M -12 -6 C -6 -10, 1 -9, 6 -5" fill="none" stroke="var(--wm-foliage, #62ab4e)" strokeWidth="3.4" strokeLinecap="round" opacity={Math.min(1, 0.35 + life * 0.65)} />
          )}
        </g>
      );

    case 'termite-mound':
      return (
        <g transform={tf} className="wm-sprite">
          <ellipse cx="0" cy="16" rx="20" ry="6" fill="var(--wm-shadow, rgba(22,38,28,0.2))" />
          <path
            d="M -18 15 C -14 6, -9 -4, -5 -16 C -2 -22, 3 -22, 6 -15 C 10 -4, 14 5, 19 15 Z"
            fill="var(--wm-terracotta, #c98856)"
            stroke={OUTLINE}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M -8 15 C -6 6, -3 -2, -1 -12 M 7 15 C 6 6, 4 0, 2 -10" fill="none" stroke="rgba(95,50,24,0.38)" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M -3 -12 C -1 -16, 2 -16, 4 -12" fill="none" stroke="rgba(255,228,196,0.45)" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );

    case 'driftwood':
      return (
        <g transform={tf} className="wm-sprite">
          <ellipse cx="0" cy="10" rx="24" ry="5" fill="var(--wm-shadow, rgba(22,38,28,0.18))" />
          <path d="M -21 4 C -10 -1, 8 0, 21 3 L 19 10 C 6 8, -10 8, -20 10 Z" fill="var(--wm-bark, #8e6443)" stroke={OUTLINE} strokeWidth="1.6" strokeLinejoin="round" />
          <ellipse cx="20" cy="6.5" rx="3" ry="3.8" fill="#cda173" stroke={OUTLINE} strokeWidth="1.3" />
          <path d="M -6 1 L -12 -6 L -7 -7 L -2 0 Z" fill="#825b3b" stroke={OUTLINE} strokeWidth="1.3" strokeLinejoin="round" />
          {life > 0.15 && (
            <path d="M 4 3 Q 6 -4 9 -6 M 7 3 Q 11 -3 14 -4" fill="none" stroke="var(--wm-foliage, #62ab4e)" strokeWidth="2.1" strokeLinecap="round" />
          )}
        </g>
      );

    case 'giraffe':
      return (
        <g transform={tf} className="wm-sprite" style={{ opacity: Math.max(0.4, opacity) }}>
          <ellipse cx="0" cy="22" rx="14" ry="4" fill="var(--wm-shadow, rgba(22,38,28,0.2))" />
          <path d="M -7 6 L -8 21 M -2 7 L -2 21 M 4 6 L 5 21 M 8 5 L 10 21" stroke={OUTLINE} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M -7 6 L -8 21 M -2 7 L -2 21 M 4 6 L 5 21 M 8 5 L 10 21" stroke="#e9ba5b" strokeWidth="1.4" strokeLinecap="round" />
          <ellipse cx="0" cy="4" rx="11" ry="6.5" fill="#e9ba5b" stroke={OUTLINE} strokeWidth="1.6" />
          <path d="M 6 0 L 14 -28 L 19 -28 L 11 2 Z" fill="#e9ba5b" stroke={OUTLINE} strokeWidth="1.6" strokeLinejoin="round" />
          <ellipse cx="17" cy="-29" rx="5.5" ry="3.5" fill="#e9ba5b" stroke={OUTLINE} strokeWidth="1.5" />
          <path d="M 15 -32 L 15 -35 M 18 -32 L 19 -35" stroke="#855228" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="-3" cy="3" r="1.8" fill="#a86428" />
          <circle cx="3" cy="5" r="1.6" fill="#a86428" />
          <circle cx="11" cy="-10" r="1.5" fill="#a86428" />
          <circle cx="13" cy="-20" r="1.3" fill="#a86428" />
        </g>
      );

    case 'zebra':
      return (
        <g transform={tf} className="wm-sprite" style={{ opacity: Math.max(0.4, opacity) }}>
          <ellipse cx="0" cy="14" rx="15" ry="4" fill="var(--wm-shadow, rgba(22,38,28,0.18))" />
          <path d="M -8 4 L -8 13 M -3 5 L -3 13 M 4 5 L 5 13 M 8 4 L 9 13" stroke={OUTLINE} strokeWidth="2.4" strokeLinecap="round" />
          <ellipse cx="0" cy="2" rx="12" ry="6.5" fill="#f4f1ea" stroke={OUTLINE} strokeWidth="1.6" />
          <path d="M -6 -3 L -5 6 M -1 -4 L 0 7 M 4 -4 L 4 6 M 9 -2 L 8 4" stroke="#2f3940" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M 8 -2 L 15 -11 L 19 -8 L 12 1 Z" fill="#f4f1ea" stroke={OUTLINE} strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="15" cy="-9" r="0.9" fill={OUTLINE} />
        </g>
      );

    case 'monkeys':
      return (
        <g transform={tf} className="wm-sprite" style={{ opacity: Math.max(0.45, opacity) }}>
          <ellipse cx="-8" cy="11" rx="9" ry="3" fill="var(--wm-shadow, rgba(22,38,28,0.16))" />
          <ellipse cx="11" cy="12" rx="9" ry="3" fill="var(--wm-shadow, rgba(22,38,28,0.16))" />
          {/* Две маленькие обезьянки */}
          <path d="M -14 5 C -20 0, -21 -8, -14 -9" fill="none" stroke="#855a36" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="-8" cy="4" r="5" fill="#9c6c42" stroke={OUTLINE} strokeWidth="1.4" />
          <circle cx="-5" cy="-2" r="4" fill="#b48458" stroke={OUTLINE} strokeWidth="1.3" />
          <path d="M 18 6 C 24 2, 26 -6, 19 -8" fill="none" stroke="#855a36" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="12" cy="5" r="5" fill="#9c6c42" stroke={OUTLINE} strokeWidth="1.4" />
          <circle cx="9" cy="-1" r="4" fill="#b48458" stroke={OUTLINE} strokeWidth="1.3" />
        </g>
      );

    case 'heron':
      return (
        <g transform={tf} className="wm-sprite" style={{ opacity: Math.max(0.45, opacity) }}>
          <ellipse cx="0" cy="13" rx="8" ry="2.6" fill="var(--wm-shadow, rgba(22,38,28,0.18))" />
          <path d="M -2 3 L -3 12 M 2 3 L 4 12" stroke="#536878" strokeWidth="1.4" strokeLinecap="round" />
          <ellipse cx="0" cy="0" rx="6.5" ry="4.5" fill="#f7fafc" stroke={OUTLINE} strokeWidth="1.3" />
          <path d="M 4 -2 C 7 -8, 8 -14, 5 -18" fill="none" stroke={OUTLINE} strokeWidth="3.2" strokeLinecap="round" />
          <path d="M 4 -2 C 7 -8, 8 -14, 5 -18" fill="none" stroke="#f7fafc" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="5" cy="-19" r="2.8" fill="#f7fafc" stroke={OUTLINE} strokeWidth="1.2" />
          <path d="M 7.5 -19 L 14 -17.5" stroke="#d99126" strokeWidth="1.7" strokeLinecap="round" />
        </g>
      );

    case 'bird':
      return (
        <g transform={tf} className="wm-sprite wm-bird" style={sway}>
          <path d="M -14 2 Q -7 -7 0 0 Q 7 -7 14 2" fill="none" stroke="#eef7fb" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M -14 2 Q -7 -7 0 0 Q 7 -7 14 2" fill="none" stroke={OUTLINE} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );

    case 'butterfly':
      return (
        <g transform={tf} className="wm-sprite wm-butterfly" style={sway}>
          <ellipse cx="-4.5" cy="-2" rx="4.5" ry="3.2" transform="rotate(-22 -4.5 -2)" fill="#fbbf24" stroke={OUTLINE} strokeWidth="1" />
          <ellipse cx="4.5" cy="-2" rx="4.5" ry="3.2" transform="rotate(22 4.5 -2)" fill="#f472b6" stroke={OUTLINE} strokeWidth="1" />
          <ellipse cx="-3.5" cy="3" rx="3" ry="2.2" transform="rotate(20 -3.5 3)" fill="#fde68a" stroke={OUTLINE} strokeWidth="0.9" />
          <ellipse cx="3.5" cy="3" rx="3" ry="2.2" transform="rotate(-20 3.5 3)" fill="#fbcfe8" stroke={OUTLINE} strokeWidth="0.9" />
          <path d="M 0 -4 L 0 5" stroke={OUTLINE} strokeWidth="1.3" strokeLinecap="round" />
        </g>
      );

    case 'camp-tent':
      return (
        <g transform={tf} className="wm-sprite" style={{ opacity: Math.max(0.42, opacity) }}>
          <ellipse cx="0" cy="18" rx="30" ry="8" fill="var(--wm-shadow, rgba(22,38,28,0.22))" />
          {/* Две палатки полевого лагеря */}
          <path d="M -26 14 L -8 -16 L 14 -12 L 24 14 Z" fill="var(--wm-tent, #dfd2b1)" stroke={OUTLINE} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M -26 14 L -8 -16 L -2 14 Z" fill="var(--wm-tent-d, #c2b28e)" stroke={OUTLINE} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M -18 14 L -11 0 L -5 14 Z" fill="var(--wm-tent-door, #4d4233)" stroke={OUTLINE} strokeWidth="1.3" strokeLinejoin="round" />
          {/* Тёплый огонёк фонаря (особенно уютный в тёмной теме) */}
          <circle cx="-11" cy="7" r="4.5" fill="var(--wm-lantern, rgba(255,204,92,0.55))" className="wm-lantern-glow" />
          <path d="M -26 14 L -32 18 M 24 14 L 30 18" stroke={OUTLINE} strokeWidth="1.2" strokeLinecap="round" />
        </g>
      );

    case 'watchtower':
      return (
        <g transform={tf} className="wm-sprite" style={{ opacity: Math.max(0.45, opacity) }}>
          <ellipse cx="0" cy="24" rx="22" ry="6" fill="var(--wm-shadow, rgba(22,38,28,0.24))" />
          {/* Деревянные опоры и раскосы */}
          <path d="M -13 22 L -9 -10 M 13 22 L 9 -10 M -11 10 L 10 -4 M 11 10 L -10 -4 M -12 20 L 10 8" stroke="#6f4c2f" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M -13 22 L -9 -10 M 13 22 L 9 -10" stroke={OUTLINE} strokeWidth="1" strokeLinecap="round" />
          {/* Площадка наблюдателя */}
          <rect x="-17" y="-16" width="34" height="8" rx="2" fill="#9a6c44" stroke={OUTLINE} strokeWidth="1.6" />
          <path d="M -15 -16 L -15 -26 M 15 -16 L 15 -26 M -15 -22 L 15 -22" stroke="#7d5634" strokeWidth="2" />
          {/* Крыша */}
          <path d="M -22 -24 L 0 -38 L 22 -24 Z" fill="#a8683d" stroke={OUTLINE} strokeWidth="1.7" strokeLinejoin="round" />
          <circle cx="0" cy="-20" r="3.6" fill="var(--wm-lantern, rgba(255,204,92,0.5))" className="wm-lantern-glow" />
        </g>
      );

    case 'solar-panels':
      return (
        <g transform={tf} className="wm-sprite" style={{ opacity: Math.max(0.35, opacity) }}>
          <ellipse cx="0" cy="14" rx="28" ry="6.5" fill="var(--wm-shadow, rgba(22,38,28,0.2))" />
          <path d="M -12 6 L -12 14 M 12 6 L 12 14" stroke="#627380" strokeWidth="2.6" strokeLinecap="round" />
          <polygon points="-24,6 -16,-10 24,-10 16,6" fill="#2c6fa8" stroke={OUTLINE} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M -11 -10 L -19 6 M 2 -10 L -6 6 M 14 -10 L 6 6 M -20 -2 L 20 -2" stroke="rgba(196,232,255,0.65)" strokeWidth="1.2" />
          <path d="M -10 -7 L 2 -7" stroke="rgba(255,255,255,0.55)" strokeWidth="2" strokeLinecap="round" />
        </g>
      );

    case 'jeep':
      return (
        <g transform={tf} className="wm-sprite" style={{ opacity: Math.max(0.45, opacity) }}>
          <ellipse cx="0" cy="14" rx="26" ry="6" fill="var(--wm-shadow, rgba(22,38,28,0.22))" />
          {/* Кузов внедорожника */}
          <path d="M -22 8 L -22 -4 L -12 -14 L 8 -14 L 14 -4 L 24 -2 L 24 8 Z" fill="#c9ba92" stroke={OUTLINE} strokeWidth="1.7" strokeLinejoin="round" />
          <polygon points="-10,-12 7,-12 11,-4 -10,-4" fill="#8cc2db" stroke={OUTLINE} strokeWidth="1.3" />
          <path d="M -16 -16 L 10 -16" stroke={OUTLINE} strokeWidth="2.2" strokeLinecap="round" />
          {/* Запаска */}
          <rect x="-26" y="-2" width="5" height="9" rx="2" fill="#3a454d" stroke={OUTLINE} strokeWidth="1.2" />
          {/* Колёса */}
          <circle cx="-12" cy="9" r="6" fill="#344047" stroke={OUTLINE} strokeWidth="1.5" />
          <circle cx="-12" cy="9" r="2.5" fill="#d4dee5" />
          <circle cx="13" cy="9" r="6" fill="#344047" stroke={OUTLINE} strokeWidth="1.5" />
          <circle cx="13" cy="9" r="2.5" fill="#d4dee5" />
          <circle cx="23" cy="2" r="2.3" fill="#fef08a" stroke={OUTLINE} strokeWidth="0.8" />
        </g>
      );

    case 'forage-garden':
      return (
        <g transform={tf} className="wm-sprite" style={{ opacity: Math.max(0.35, opacity) }}>
          <ellipse cx="0" cy="18" rx="34" ry="8" fill="var(--wm-shadow, rgba(22,38,28,0.16))" />
          {/* Ограда */}
          <rect x="-32" y="-14" width="64" height="30" rx="4" fill="#9c7954" stroke={OUTLINE} strokeWidth="1.7" />
          {/* Грядки с растениями */}
          <rect x="-26" y="-8" width="22" height="18" rx="2" fill="#705136" stroke={OUTLINE} strokeWidth="1.2" />
          <rect x="4" y="-8" width="22" height="18" rx="2" fill="#705136" stroke={OUTLINE} strokeWidth="1.2" />
          {[-20, -13, 10, 17].map((gx) => (
            <g key={gx} opacity={0.3 + life * 0.7}>
              <circle cx={gx} cy="-2" r="3.4" fill="var(--wm-foliage, #62ab4e)" stroke={OUTLINE} strokeWidth="0.9" />
              <circle cx={gx} cy="5" r="3.4" fill="var(--wm-foliage-hi, #87cb5f)" stroke={OUTLINE} strokeWidth="0.9" />
            </g>
          ))}
        </g>
      );

    case 'canopy':
      return (
        <g transform={tf} className="wm-sprite" style={{ opacity: Math.max(0.4, opacity) }}>
          <ellipse cx="0" cy="16" rx="26" ry="6" fill="var(--wm-shadow, rgba(22,38,28,0.2))" />
          <path d="M -20 14 L -18 -8 M 20 14 L 18 -8 M 0 14 L 0 -6" stroke="#6f4c2f" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="-13" y="4" width="26" height="6" rx="1.5" fill="#b48a5f" stroke={OUTLINE} strokeWidth="1.2" />
          <path d="M -26 -6 L 26 -6 L 20 -18 L -20 -18 Z" fill="#e6cfa4" stroke={OUTLINE} strokeWidth="1.7" strokeLinejoin="round" />
          <path d="M -12 -18 L -14 -6 M 0 -18 L 0 -6 M 12 -18 L 14 -6" stroke="rgba(130,96,54,0.35)" strokeWidth="1.4" />
        </g>
      );

    case 'sluice-gate':
      return (
        <g transform={tf} className="wm-sprite">
          {/* Каменный шлюз на выходе водного канала из главной реки */}
          <rect x="-12" y="-22" width="10" height="44" rx="2.5" fill="var(--wm-stone, #96a0a8)" stroke={OUTLINE} strokeWidth="1.7" />
          <rect x="6" y="-22" width="10" height="44" rx="2.5" fill="var(--wm-stone, #96a0a8)" stroke={OUTLINE} strokeWidth="1.7" />
          <rect x="-14" y="-18" width="32" height="7" rx="2" fill="#8b623f" stroke={OUTLINE} strokeWidth="1.5" />
          <rect x="-14" y="11" width="32" height="7" rx="2" fill="#8b623f" stroke={OUTLINE} strokeWidth="1.5" />
          <rect
            x="-3"
            y="-12"
            width="10"
            height="24"
            rx="1"
            fill={life > 0.05 ? 'rgba(220,248,255,0.72)' : 'rgba(130,104,72,0.55)'}
            className={life > 0.05 ? 'wm-flow-pulse' : undefined}
          />
        </g>
      );

    case 'grass-tuft': {
      const green = life > 0.12;
      return (
        <g transform={tf} className="wm-sprite">
          <ellipse cx="0" cy="6" rx="11" ry="3" fill="var(--wm-shadow, rgba(22,38,28,0.14))" />
          <path
            d="M -7 5 Q -10 -3 -12 -7 M -3 5 Q -4 -5 -3 -10 M 2 5 Q 3 -5 5 -10 M 6 5 Q 9 -2 12 -6"
            fill="none"
            stroke={green ? 'var(--wm-foliage, #5fa84c)' : 'var(--wm-dry-bush, #b58c4d)'}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M -5 5 Q -6 -1 -8 -5 M 0 5 Q 1 -3 2 -7"
            fill="none"
            stroke={green ? 'var(--wm-foliage-hi, #87cf61)' : 'var(--wm-dry-canopy, #c4ad66)'}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {life > 0.45 && (
            <>
              <circle cx="-6" cy="-7" r="1.8" fill="#ffd15c" stroke={OUTLINE} strokeWidth="0.6" />
              <circle cx="6" cy="-8" r="1.7" fill="#f78aa5" stroke={OUTLINE} strokeWidth="0.6" />
            </>
          )}
        </g>
      );
    }
  }
}

/** Деревянный мостик вдоль сегмента ветви. */
export function WoodenBridgeInline({ x, y, angle }: { x: number; y: number; angle: number }) {
  return (
    <g transform={`translate(${x}, ${y}) rotate(${angle})`} className="wm-seg-bridge" aria-hidden="true">
      <rect x="-26" y="-13" width="52" height="26" rx="4" fill="#9e7147" stroke={OUTLINE} strokeWidth="1.7" />
      {[-18, -9, 0, 9, 18].map((px) => (
        <line key={px} x1={px} y1="-12" x2={px} y2="12" stroke="#6d4b2d" strokeWidth="1.7" />
      ))}
      <line x1="-26" y1="-13" x2="26" y2="-13" stroke="#b98b5b" strokeWidth="3" strokeLinecap="round" />
      <line x1="-26" y1="13" x2="26" y2="13" stroke="#b98b5b" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

/** Каменный брод вдоль сегмента ветви. */
export function StoneFordInline({ x, y, angle }: { x: number; y: number; angle: number }) {
  return (
    <g transform={`translate(${x}, ${y}) rotate(${angle})`} className="wm-seg-ford" aria-hidden="true">
      <ellipse cx="-14" cy="-3" rx="7" ry="4.5" fill="var(--wm-stone, #98a3ab)" stroke={OUTLINE} strokeWidth="1.4" />
      <ellipse cx="0" cy="4" rx="8" ry="4.8" fill="var(--wm-stone-d, #839099)" stroke={OUTLINE} strokeWidth="1.4" />
      <ellipse cx="14" cy="-2" rx="7" ry="4.3" fill="var(--wm-stone, #98a3ab)" stroke={OUTLINE} strokeWidth="1.4" />
    </g>
  );
}

/** Следы слона на пунктирной тропе саванны. */
export function FootprintsInline({ x, y, angle }: { x: number; y: number; angle: number }) {
  return (
    <g transform={`translate(${x}, ${y}) rotate(${angle})`} className="wm-seg-footprint" aria-hidden="true" opacity="0.52">
      <ellipse cx="-9" cy="-4" rx="4" ry="3.2" fill="var(--wm-footprint, #9c7a49)" />
      <ellipse cx="7" cy="4" rx="4" ry="3.2" fill="var(--wm-footprint, #9c7a49)" />
    </g>
  );
}
