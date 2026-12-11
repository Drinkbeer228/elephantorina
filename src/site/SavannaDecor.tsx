import { useMemo, type CSSProperties } from 'react';
import { planSavannaDecor, type DecorMetrics, type DecorSprite } from './savannaDecor';

const src = (name: string) => `${import.meta.env.BASE_URL}img/savanna/sprites/${name}.webp`;

function Sprite({ s, dy = 0 }: { s: DecorSprite; dy?: number }) {
  const style: CSSProperties = { left: s.x, top: s.y - dy, width: s.w, height: s.h };
  if (s.kind === 'fly') {
    // Двухслойный полёт: внешний слой дрейфует, внутренний машет крыльями; оба — только transform.
    return (
      <span className="sv-fly" style={{ ...style, ['--sv-dur' as string]: `${s.dur}s`, ['--sv-delay' as string]: `${s.delay}s` }}>
        <img className="sv-flap" src={src(s.name)} alt="" width={s.w} height={s.h} decoding="async" />
      </span>
    );
  }
  const t = [s.rot ? `rotate(${s.rot}deg)` : '', s.flip ? 'scaleX(-1)' : ''].filter(Boolean).join(' ');
  return (
    <img
      className={`sv-sprite sv-${s.kind}`}
      src={src(s.name)}
      alt=""
      width={s.w}
      height={s.h}
      loading="lazy"
      decoding="async"
      style={{ ...style, ...(t ? { transform: t } : {}) }}
    />
  );
}

/**
 * Фауна и декор карты «Пути» (саванна). Декоративно: aria-hidden, без кликов, лежит под узлами.
 * Два контейнера с общим фильтром ночью: статичный на всю карту и узкий для бабочек этапов 7–8
 * (анимированные дети не заставляют перерисовывать фильтр на всю высоту карты).
 */
export function SavannaDecor({ metrics }: { metrics: DecorMetrics }) {
  const plan = useMemo(() => planSavannaDecor(metrics), [metrics]);
  const still = plan.filter((s) => s.kind !== 'fly');
  const fly = plan.filter((s) => s.kind === 'fly');
  if (!plan.length) return null;
  const top = fly.length ? Math.min(...fly.map((s) => s.y)) - 24 : 0;
  const bottom = fly.length ? Math.max(...fly.map((s) => s.y + s.h)) + 24 : 0;
  return (
    <>
      <div className="sv-decor" aria-hidden="true">
        {still.map((s) => <Sprite key={s.key} s={s} />)}
      </div>
      {fly.length > 0 && (
        <div className="sv-decor sv-decor-fly" aria-hidden="true" style={{ top, height: bottom - top }}>
          {fly.map((s) => <Sprite key={s.key} s={s} dy={top} />)}
        </div>
      )}
    </>
  );
}
