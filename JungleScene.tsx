import { useId, useMemo } from 'react';
import {
  buildBankPolygons,
  buildFireflies,
  buildJungleProps,
  buildSmoothSvgPath,
  computeRiverPoints,
  findRiverCrossings,
  type BankProp,
  type JungleNodeSpot,
  type JungleSepSpot,
  type RiverCrossing,
} from './jungleLayout';

export interface JungleSceneProps {
  nodes: readonly JungleNodeSpot[];
  seps: readonly JungleSepSpot[];
  width: number;
  height: number;
}

/** Arched wooden footbridge across the river where the trail switches banks (reference look). */
function CrossingFords({ crossing }: { crossing: RiverCrossing }) {
  const tilt = Math.max(-6, Math.min(6, crossing.angleDeg * 0.1));
  return (
    <g
      className={`jf-crossing${crossing.done ? ' done' : ''}`}
      transform={`translate(${crossing.x}, ${crossing.y}) rotate(${tilt})`}
    >
      {/* Пена у опор моста */}
      <ellipse cx="-30" cy="7" rx="15" ry="5" className="jf-water-foam" />
      <ellipse cx="30" cy="7" rx="15" ry="5" className="jf-water-foam" />
      {/* Арочное пролётное полотно */}
      <path d="M-36 9 Q0 -7 36 9" className="jf-bridge-deck" />
      {/* Поручни по дуге */}
      <path d="M-34 0 Q0 -16 34 0" className="jf-bridge-rail" />
      {/* Стоячки */}
      <path d="M-28 5.5 L-28 -3 M-14 2.4 L-14 -8.6 M0 1 L0 -10 M14 2.4 L14 -8.6 M28 5.5 L28 -3" className="jf-bridge-post" />
      {/* Поперечные дощечки настила */}
      <path d="M-22 4.6 L-19 8.2 M-8 1.9 L-5 5.7 M6 2 L9 5.8 M20 4.4 L23 8" className="jf-plank" />
    </g>
  );
}

/** Stylized storybook tropical flora matched softly to PathCharacters & Bolus line weight. */
function FloraProp({ prop }: { prop: BankProp }) {
  const sx = prop.flip ? -prop.scale : prop.scale;
  const sy = prop.scale;
  const tf = `translate(${prop.x}, ${prop.y}) scale(${sx}, ${sy})`;

  if (prop.kind === 'tree') {
    return (
      <g transform={tf} className="jf-prop jf-tree">
        <ellipse cx="0" cy="24" rx="22" ry="6" className="jf-cast-shadow" />
        {/* Curved tropical trunk */}
        <path d="M-4 24 Q-7 2 -2 -16 L5 -16 Q1 2 5 24 Z" className="jf-trunk" />
        <path d="M-3 12 H3 M-4 2 H2 M-3 -7 H3" className="jf-trunk-ring" />
        {/* Lush layered palm/canopy foliage with gentle sway */}
        <g className="jf-sway" style={{ transformOrigin: '0px -14px' }}>
          <path d="M0 -18 C-18 -30, -34 -22, -36 -8 C-23 -13, -10 -12, 0 -13 Z" className="jf-leaf-dark" />
          <path d="M0 -18 C18 -30, 34 -22, 36 -8 C23 -13, 10 -12, 0 -13 Z" className="jf-leaf-dark" />
          <circle cx="-13" cy="-22" r="14" className="jf-leaf-mid" />
          <circle cx="14" cy="-21" r="13" className="jf-leaf-mid" />
          <circle cx="0" cy="-28" r="16" className="jf-leaf-light" />
          <circle cx="-5" cy="-32" r="5" className="jf-leaf-hi" />
        </g>
      </g>
    );
  }

  if (prop.kind === 'fern') {
    return (
      <g transform={tf} className="jf-prop jf-fern">
        <ellipse cx="0" cy="8" rx="16" ry="4.5" className="jf-cast-shadow" />
        <g className="jf-sway" style={{ transformOrigin: '0px 6px' }}>
          <path d="M0 6 C-8 -6, -20 -8, -24 2 C-14 0, -6 3, 0 6 Z" className="jf-leaf-dark" />
          <path d="M0 6 C8 -6, 20 -8, 24 2 C14 0, 6 3, 0 6 Z" className="jf-leaf-dark" />
          <path d="M0 6 C-5 -10, -10 -18, -2 -22 C2 -13, 2 -4, 0 6 Z" className="jf-leaf-light" />
          <path d="M0 6 C5 -9, 12 -16, 8 -20 C4 -12, 1 -3, 0 6 Z" className="jf-leaf-mid" />
        </g>
      </g>
    );
  }

  if (prop.kind === 'bush') {
    return (
      <g transform={tf} className="jf-prop jf-bush">
        <ellipse cx="0" cy="10" rx="20" ry="5" className="jf-cast-shadow" />
        <circle cx="-11" cy="2" r="10.5" className="jf-leaf-dark" />
        <circle cx="11" cy="3" r="9.5" className="jf-leaf-dark" />
        <circle cx="0" cy="-3" r="12.5" className="jf-leaf-mid" />
        <circle cx="-3" cy="-6" r="6" className="jf-leaf-hi" />
        <circle cx="9" cy="-1" r="2.2" className="jf-flower" />
        <circle cx="-8" cy="1" r="2" className="jf-flower" />
      </g>
    );
  }

  if (prop.kind === 'reeds') {
    return (
      <g transform={tf} className="jf-prop jf-reeds">
        <ellipse cx="0" cy="7" rx="12" ry="3.5" className="jf-water-foam" />
        <g className="jf-sway" style={{ transformOrigin: '0px 6px' }}>
          <path d="M-5 6 Q-9 -7 -12 -14" className="jf-reed-stem" />
          <path d="M0 6 Q0 -9 2 -17" className="jf-reed-stem" />
          <path d="M5 6 Q9 -5 12 -11" className="jf-reed-stem" />
          <ellipse cx="2" cy="-14" rx="2.1" ry="4.5" className="jf-reed-tip" />
        </g>
      </g>
    );
  }

  if (prop.kind === 'mushroom') {
    return (
      <g transform={tf} className="jf-prop jf-mushroom">
        <ellipse cx="0" cy="6" rx="12" ry="3.5" className="jf-cast-shadow" />
        <path d="M-2 6 C-2.6 1.5, -2.6 -1.5, -1.6 -4 L1.6 -4 C2.6 -1.5, 2.6 1.5, 2 6 Z" className="jf-mush-stem" />
        <path d="M-9 -3 C-9 -9.5, 9 -9.5, 9 -3 C5 -0.4, -5 -0.4, -9 -3 Z" className="jf-mush-cap" />
        <circle cx="-3.4" cy="-4.8" r="1.15" className="jf-mush-dot" />
        <circle cx="2.8" cy="-5.6" r="0.95" className="jf-mush-dot" />
        <circle cx="0.4" cy="-3.2" r="0.8" className="jf-mush-dot" />
      </g>
    );
  }

  if (prop.kind === 'flowers') {
    return (
      <g transform={tf} className="jf-prop jf-flowers">
        <path d="M-6 6 Q-7 -2 -9 -6 M0 6 Q0 -4 1 -9 M6 6 Q7 -1 9 -5" className="jf-flw-stem" />
        <circle cx="-9" cy="-7" r="2.6" className="jf-flw-a" />
        <circle cx="1" cy="-10.5" r="2.9" className="jf-flw-b" />
        <circle cx="9" cy="-6" r="2.4" className="jf-flw-c" />
        <circle cx="1" cy="-10.5" r="1" className="jf-flw-core" />
        <circle cx="-9" cy="-7" r="0.85" className="jf-flw-core" />
      </g>
    );
  }

  // Mossy river stone
  return (
    <g transform={tf} className="jf-prop jf-rock">
      <ellipse cx="0" cy="6" rx="15" ry="4.5" className="jf-cast-shadow" />
      <path d="M-13 5 C-13 -4, -5 -8, 3 -7 C11 -6, 14 0, 12 5 Z" className="jf-stone" />
      <path d="M-7 -4 C-2 -6, 5 -5, 8 -2" className="jf-stone-moss" />
    </g>
  );
}

/**
 * Полноценное природное окружение первого модуля «Кто такой слон»:
 * тропический лес с извилистой рекой, береговыми полянами, камнями перехода,
 * дневными солнечными лучами в светлой теме и лунными бликами со светлячками в тёмной.
 */
export function JungleScene({ nodes, seps, width, height }: JungleSceneProps) {
  const uid = useId().replace(/:/g, '');
  const compact = width <= 520;
  const riverHalfWidth = compact ? 20 : 25;

  const scene = useMemo(() => {
    if (!nodes.length || width <= 0 || height <= 0) return null;
    const riverPts = computeRiverPoints(nodes, width, height);
    const riverPath = buildSmoothSvgPath(riverPts, 0.45);
    const { leftBankPath, rightBankPath } = buildBankPolygons(riverPts, width, height, riverHalfWidth);
    const crossings = findRiverCrossings(nodes);
    const props = buildJungleProps(nodes, seps, width);
    const fireflies = buildFireflies(nodes, width);
    return { riverPath, leftBankPath, rightBankPath, crossings, props, fireflies };
  }, [nodes, seps, width, height, riverHalfWidth]);

  if (!scene) return null;

  const first = nodes[0]!;
  const bolusRockX = first.x + (compact ? 72 : 84);
  const bolusRockY = first.y - 31;

  return (
    <div className="jungle-backdrop" aria-hidden="true">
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
            <stop offset="100%" stopColor="var(--jf-bank)" />
          </linearGradient>
          <linearGradient id={`${uid}-right-bank`} x1="1" y1="0" x2="0" y2="0">
            <stop offset="0%" stopColor="var(--jf-bank-deep)" />
            <stop offset="100%" stopColor="var(--jf-bank)" />
          </linearGradient>
          <linearGradient id={`${uid}-sunbeam`} x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0%" stopColor="var(--jf-beam)" stopOpacity="0.45" />
            <stop offset="100%" stopColor="var(--jf-beam)" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`${uid}-moon`}>
            <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.16" />
            <stop offset="55%" stopColor="#7dd3fc" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-firefly`}>
            <stop offset="0%" stopColor="#fef08a" stopOpacity="1" />
            <stop offset="45%" stopColor="#fde047" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${uid}-vfade`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--bg)" stopOpacity="1" />
            <stop offset="4.5%" stopColor="var(--bg)" stopOpacity="0" />
            <stop offset="95.5%" stopColor="var(--bg)" stopOpacity="0" />
            <stop offset="100%" stopColor="var(--bg)" stopOpacity="1" />
          </linearGradient>
          {!compact && (
            <linearGradient id={`${uid}-hfade`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="var(--bg)" stopOpacity="0.95" />
              <stop offset="4%" stopColor="var(--bg)" stopOpacity="0" />
              <stop offset="96%" stopColor="var(--bg)" stopOpacity="0" />
              <stop offset="100%" stopColor="var(--bg)" stopOpacity="0.95" />
            </linearGradient>
          )}
        </defs>

        {/* Лесная подложка */}
        <rect x="0" y="0" width={width} height={height} fill="var(--jf-canopy-bg)" rx={compact ? 0 : 28} />

        {/* Вода реки (нижний слой под берегами) */}
        <path
          d={scene.riverPath}
          fill="none"
          stroke="var(--jf-shore)"
          strokeWidth={riverHalfWidth * 2 + 16}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={scene.riverPath}
          fill="none"
          stroke={`url(#${uid}-river)`}
          strokeWidth={riverHalfWidth * 2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Оба лесных берега с мягким землянисто-песчаным обрезом у кромки воды */}
        <path d={scene.leftBankPath} fill={`url(#${uid}-left-bank)`} />
        <path d={scene.rightBankPath} fill={`url(#${uid}-right-bank)`} />
        <path
          d={scene.riverPath}
          fill="none"
          stroke="var(--jf-shore-line)"
          strokeWidth={riverHalfWidth * 2 + 4}
          strokeLinecap="round"
          opacity="0.55"
        />
        <path
          d={scene.riverPath}
          fill="none"
          stroke={`url(#${uid}-river)`}
          strokeWidth={riverHalfWidth * 2 - 2}
          strokeLinecap="round"
        />

        {/* Внутренний поток и мягкие блики на воде (солнечные днём / лунные ночью) */}
        <path
          d={scene.riverPath}
          fill="none"
          stroke="var(--jf-river-stream)"
          strokeWidth={compact ? 16 : 22}
          strokeLinecap="round"
          opacity="0.6"
        />
        <path
          d={scene.riverPath}
          fill="none"
          stroke="var(--jf-river-glint)"
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray="18 26"
          className="jf-ripple"
        />
        <path
          d={scene.riverPath}
          fill="none"
          stroke="var(--jf-river-glint)"
          strokeWidth={2}
          strokeLinecap="round"
          strokeDasharray="10 34"
          className="jf-ripple jf-ripple-slow"
        />

        {/* Естественные береговые поляны и террасы под узлами и персонажами */}
        {nodes.map((n) => {
          const padRx = compact ? 48 : 54;
          const padRy = compact ? 24 : 26;
          const castOffset = n.castSide === 'left' ? (compact ? -128 : -148) : (compact ? 128 : 148);
          return (
            <g key={`clr-${n.id}`}>
              {/* Площадка уровня */}
              <ellipse cx={n.x} cy={n.y + 12} rx={padRx} ry={padRy} className="jf-clearing-rim" />
              <ellipse cx={n.x} cy={n.y + 9} rx={padRx - 4} ry={padRy - 3} className="jf-clearing" />
              <ellipse cx={n.x - 10} cy={n.y + 5} rx={padRx * 0.45} ry={padRy * 0.38} className="jf-clearing-hi" />
              {/* Поляна для слона-спутника на противоположном берегу */}
              {n.hasCast && n.castSide && (
                <g>
                  <ellipse cx={n.x + castOffset} cy={n.y + 24} rx={compact ? 46 : 52} ry={compact ? 16 : 18} className="jf-clearing-rim" />
                  <ellipse cx={n.x + castOffset} cy={n.y + 21} rx={compact ? 42 : 48} ry={compact ? 13 : 15} className="jf-clearing" />
                </g>
              )}
            </g>
          );
        })}

        {/* Камень-выступ у старта Болюса */}
        <g transform={`translate(${bolusRockX}, ${bolusRockY})`}>
          <ellipse cx="0" cy="4" rx="22" ry="8" className="jf-clearing-rim" />
          <path d="M-19 2 C-18 -8, -8 -12, 2 -11 C13 -10, 20 -3, 18 3 Z" className="jf-stone" />
          <path d="M-11 -7 C-4 -9, 6 -8, 12 -4" className="jf-stone-moss" />
        </g>

        {/* Каменные/бревенчатые переходы через реку между уровнями */}
        {scene.crossings.map((c, idx) => (
          <CrossingFords key={`cross-${idx}`} crossing={c} />
        ))}

        {/* Деревья, папоротники, кустарники, камни и камыши */}
        {scene.props.map((prop, idx) => (
          <FloraProp key={`prop-${idx}`} prop={prop} />
        ))}

        {/* Дневные солнечные лучи (светлая тема) */}
        <g className="jf-sunbeams">
          <polygon points={`0,0 ${Math.round(width * 0.34)},0 ${Math.round(width * 0.62)},${Math.min(height, 440)} ${Math.round(width * 0.16)},${Math.min(height, 440)}`} fill={`url(#${uid}-sunbeam)`} />
          <polygon points={`${Math.round(width * 0.56)},0 ${Math.round(width * 0.86)},0 ${width},${Math.min(height, 560)} ${Math.round(width * 0.68)},${Math.min(height, 560)}`} fill={`url(#${uid}-sunbeam)`} />
        </g>

        {/* Ночное лунное сияние и редкие светлячки (тёмная тема) */}
        <g className="jf-moonwash">
          <ellipse cx={Math.round(width * 0.5)} cy={Math.min(270, Math.round(height * 0.16))} rx={Math.round(width * 0.48)} ry="230" fill={`url(#${uid}-moon)`} />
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
              <circle cx={f.x} cy={f.y} r={f.r * 5.2} fill={`url(#${uid}-firefly)`} />
              <circle cx={f.x} cy={f.y} r={f.r} fill="#fef9c3" />
            </g>
          ))}
        </g>

        {/* Мягкое растворение краёв сцены в фон приложения */}
        <rect x="0" y="0" width={width} height={height} fill={`url(#${uid}-vfade)`} />
        {!compact && <rect x="0" y="0" width={width} height={height} fill={`url(#${uid}-hfade)`} />}
      </svg>
    </div>
  );
}
