/** Лёгкие эффекты наград: чистый SVG и CSS, без библиотек. Частицы заданы заранее, поэтому разметка не меняется между отрисовками. */
import type { CSSProperties } from 'react';

type Vars = CSSProperties & Record<`--${string}`, string | number>;

const PARTS = Array.from({ length: 28 }, (_, i) => {
  const a = (i / 28) * Math.PI * 2 + (i % 3) * 0.2;
  const r = 90 + ((i * 37) % 70);
  return { dx: Math.round(Math.cos(a) * r), dy: Math.round(Math.sin(a) * r * 0.8 - 40), rot: (i * 83) % 360, c: i % 5, w: 6 + (i % 3) * 2, d: (i % 7) * 30 };
});

/** Конфетти из одной точки: частицы разлетаются и гаснут. Родитель должен быть position:relative. */
export function Confetti() {
  return (
    <span className="fx-confetti" aria-hidden="true">
      {PARTS.map((p, i) => <i key={i} className={`c${p.c}`} style={{ '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, '--rot': `${p.rot}deg`, '--w': `${p.w}px`, '--d': `${p.d}ms` } as Vars} />)}
    </span>
  );
}

const STAR = 'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L2.5 9.4l6.6-.9z';

/** Всплеск звезды: звезда вырастает с пружинкой, лучи расходятся и гаснут. */
export function StarBurst({ size = 84 }: { size?: number }) {
  return (
    <svg className="fx-burst" width={size} height={size} viewBox="-12 -12 48 48" aria-hidden="true">
      <g className="rays" stroke="var(--gold)" strokeWidth="2" strokeLinecap="round">
        {Array.from({ length: 8 }, (_, i) => <line key={i} x1="12" y1="-6" x2="12" y2="-10" transform={`rotate(${i * 45} 12 12)`} />)}
      </g>
      <path className="star" d={STAR} fill="var(--gold)" />
    </svg>
  );
}
