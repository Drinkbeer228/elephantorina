import { memo, useEffect, useRef } from 'react';
import { IconCheck, IconLock, IconTrophy } from './icons';

export type NodePlaqueBiome = 'savanna' | 'jungle';
export type NodePlaqueState = 'locked' | 'active' | 'completed';
export type NodePlaqueSide = 'left' | 'right';

/** Сохранены для обратной совместимости существующих тестов `biomeBlock.test.ts`. */
export const NODE_PLAQUE_WIDTH = 720;
export const NODE_PLAQUE_HEIGHT = 344;

const MOBILE_PLAQUE_OFFSETS: readonly number[] = [12, 16, -12, -16, 10, 15, -14, -10];
const DESKTOP_PLAQUE_OFFSETS: readonly number[] = [20, 28, -20, -28, 18, 26, -24, -18];

/** Поочерёдный зигзаг слева/справа от грунтовой дороги (придорожные указатели). */
const SAVANNA_MOBILE_PLAQUE_OFFSETS: readonly number[] = [-58, 56, -54, 58, -56, 54, -58, 56];
const SAVANNA_TABLET_PLAQUE_OFFSETS: readonly number[] = [-72, 74, -70, 72, -74, 70, -72, 74];
const SAVANNA_DESKTOP_PLAQUE_OFFSETS: readonly number[] = [-118, 122, -124, 118, -120, 124, -118, 120];

/**
 * Переводит бинарный статус прохождения и блокировки узла в 3 визуальных состояния указателя:
 * - `locked`: закрытый узел (приглушённая доска и серый замок);
 * - `completed`: пройденный узел (приглушённо-зелёный кружок с белой галочкой);
 * - `active`: открытый непройденный узел (янтарно-золотой для текущего, песочный для остальных).
 */
export function resolveNodePlaqueState(opts: { done: boolean; locked: boolean }): NodePlaqueState {
  if (opts.locked) return 'locked';
  if (opts.done) return 'completed';
  return 'active';
}

/** Возвращает пару WebP + PNG-фолбэк для старых спрайтов (сохранено для совместимости тестов). */
export function resolveNodePlaqueAssets(
  biome: NodePlaqueBiome,
  state: NodePlaqueState,
  baseUrl = '/',
): { webp: string; png: string } {
  const cleanBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const prefix = `${cleanBase}img/nodes/${biome}-plaque-${state}`;
  return {
    webp: `${prefix}.webp`,
    png: `${prefix}.png`,
  };
}

/**
 * Мягкое горизонтальное смещение для широких указателей, чтобы они сохраняли живой ритм тропы,
 * но гарантированно не выходили за края экрана на 390px и не перекрывали боковые пропсы.
 */
export function resolvePlaqueWaveOffset(index: number, compact: boolean): number {
  const table = compact ? MOBILE_PLAQUE_OFFSETS : DESKTOP_PLAQUE_OFFSETS;
  const safe = Math.max(0, Math.trunc(index));
  return table[safe % table.length]!;
}

/**
 * Поочерёдный разнос указателей саванны слева и справа от центральной грунтовой тропы
 * с сохранением безопасных полей на 390px и выразительного S-изгиба на десктопе.
 */
export function resolveSavannaPlaqueOffset(index: number, viewportWidth: number): number {
  const table =
    viewportWidth <= 480
      ? SAVANNA_MOBILE_PLAQUE_OFFSETS
      : viewportWidth < 720
        ? SAVANNA_TABLET_PLAQUE_OFFSETS
        : SAVANNA_DESKTOP_PLAQUE_OFFSETS;
  const safe = Math.max(0, Math.trunc(index));
  return table[safe % table.length]!;
}

/**
 * Поочерёдный разнос указателей джунглей слева и справа от лесной тропы
 * по той же схеме безопасного зигзага, что и в саванне.
 */
export function resolveJunglePlaqueOffset(index: number, viewportWidth: number): number {
  return resolveSavannaPlaqueOffset(index, viewportWidth);
}

export type NodePlaqueTitleDensity = 'normal' | 'compact' | 'tight';

/**
 * Подбирает плотность типографики внутри светлой панели указателя под длину заголовка,
 * чтобы длинные русские названия органично укладывались в 2–3 строки без тесноты.
 */
export function resolvePlaqueTitleDensity(title: string): NodePlaqueTitleDensity {
  const len = title.trim().length;
  if (len >= 46) return 'tight';
  if (len >= 31) return 'compact';
  return 'normal';
}

export interface BiomeNodePlaqueProps {
  biome: NodePlaqueBiome;
  state: NodePlaqueState;
  kind: 'lesson' | 'review';
  title: string;
  indexInUnit: number;
  isCurrent?: boolean;
  side?: NodePlaqueSide;
}

/**
 * Диегетический деревянный указатель у обочины дороги на чистом CSS (+ крошечный inline-SVG
 * для травинок в саванне и мха/листочков в джунглях у основания столбика).
 * Высота щита автоматически подстраивается под 1, 2 или 3 строки названия.
 */
export const BiomeNodePlaque = memo(function BiomeNodePlaque({
  biome,
  state,
  kind,
  title,
  indexInUnit,
  isCurrent = false,
  side = 'left',
}: BiomeNodePlaqueProps) {
  const titleRef = useRef<HTMLSpanElement>(null);
  const density = resolvePlaqueTitleDensity(title);
  const currentActive = isCurrent && state !== 'locked';
  const badgeVariant =
    state === 'completed'
      ? 'completed'
      : state === 'locked'
        ? 'locked'
        : currentActive
          ? 'current'
          : 'open';

  /* CSS fit-content оставляет ширину по max-content при переносе строк;
     поджимаем ширину многострочного заголовка к самой длинной строке, убирая пустой хвост справа. */
  useEffect(() => {
    const el = titleRef.current;
    if (!el || typeof document === 'undefined' || typeof window === 'undefined') return;
    let rafId = 0;
    let cancelled = false;

    const tighten = () => {
      if (cancelled || !titleRef.current) return;
      const node = titleRef.current;
      node.style.width = '';
      if (typeof document.createRange !== 'function') return;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = Array.from(range.getClientRects()).filter((r) => r.width > 1 && r.height > 1);
      if (rects.length < 2) return;
      // Группируем фрагменты по строкам на случай инлайн-разбиения
      const lineRights = new Map<number, { left: number; right: number }>();
      for (const r of rects) {
        const key = Math.round(r.top / 4);
        const cur = lineRights.get(key);
        if (!cur) lineRights.set(key, { left: r.left, right: r.right });
        else {
          cur.left = Math.min(cur.left, r.left);
          cur.right = Math.max(cur.right, r.right);
        }
      }
      if (lineRights.size < 2) return;
      let maxLineW = 0;
      for (const span of lineRights.values()) {
        maxLineW = Math.max(maxLineW, span.right - span.left);
      }
      const boxW = node.getBoundingClientRect().width;
      if (maxLineW > 0 && boxW - maxLineW > 6) {
        node.style.width = `${Math.ceil(maxLineW) + 3}px`;
      }
    };

    const schedule = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(tighten);
    };

    schedule();
    window.addEventListener('resize', schedule);
    document.fonts?.ready?.then(schedule).catch(() => {});

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', schedule);
    };
  }, [title, density]);

  return (
    <span
      className="node-plaque"
      data-plaque-biome={biome}
      data-plaque-state={state}
      data-plaque-kind={kind}
      data-plaque-density={density}
      data-plaque-side={side}
      data-plaque-current={currentActive ? '1' : undefined}
    >
      {/* Вертикальный деревянный столбик у внешнего края щита с тенью и травой/мхом у основания */}
      <span className="sign-post" aria-hidden="true">
        <span className="sign-post-shaft" />
        <span className="sign-post-shadow" />
        {biome === 'jungle' ? (
          <svg
            className="sign-tufts is-jungle"
            viewBox="0 0 54 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Мягкие подушки мха и листочки, перекрывающие низ столбика */}
            <ellipse cx="27" cy="19.5" rx="18" ry="4.5" fill="#223e1d" fillOpacity="0.62" />
            <ellipse cx="18" cy="17.8" rx="8.8" ry="3.8" fill="#467335" fillOpacity="0.96" stroke="#1e3418" strokeWidth="0.65" strokeOpacity="0.58" />
            <ellipse cx="35.5" cy="18.2" rx="8" ry="3.4" fill="#3a612d" fillOpacity="0.95" stroke="#1c3016" strokeWidth="0.65" strokeOpacity="0.56" />
            <ellipse cx="26.5" cy="18.6" rx="7.6" ry="3.2" fill="#52843d" fillOpacity="0.96" stroke="#22381a" strokeWidth="0.6" strokeOpacity="0.52" />
            <path d="M16 17.6 C10 13, 6.2 8.2, 4.5 3.2 C10.4 5.8, 15.2 10.6, 18.2 16.8 Z" fill="#5c9342" fillOpacity="0.98" stroke="#1e3417" strokeWidth="0.65" strokeOpacity="0.58" />
            <path d="M21 16.8 C19 10.4, 20.2 5.8, 22.8 2.2 C24.6 7.2, 24.4 12.2, 24 16.8 Z" fill="#70a94c" fillOpacity="0.96" stroke="#243c1b" strokeWidth="0.6" strokeOpacity="0.54" />
            <path d="M36.5 17.4 C41.6 12.4, 46 8.2, 49.2 4.6 C44.2 8.8, 40.6 13.4, 39.2 17.4 Z" fill="#497a34" fillOpacity="0.97" stroke="#1d3216" strokeWidth="0.65" strokeOpacity="0.56" />
            <path d="M31.5 16.8 C33.2 11.4, 35.8 7.8, 38.8 5.2 C36.8 9.8, 34.8 13.6, 33.8 16.8 Z" fill="#649c46" fillOpacity="0.95" stroke="#213819" strokeWidth="0.55" strokeOpacity="0.5" />
            <ellipse cx="29.5" cy="17.2" rx="3.1" ry="2.2" fill="#79b056" fillOpacity="0.92" stroke="#253c1d" strokeWidth="0.5" strokeOpacity="0.46" />
            <ellipse cx="14.2" cy="19.6" rx="3.4" ry="1.8" fill="#4d5c46" fillOpacity="0.88" stroke="#222a1e" strokeWidth="0.5" strokeOpacity="0.46" />
          </svg>
        ) : (
          <svg
            className="sign-tufts is-savanna"
            viewBox="0 0 54 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Пучок сухой травы и камешки, перекрывающие низ столбика */}
            <ellipse cx="27" cy="20" rx="17" ry="4" fill="#4a3114" fillOpacity="0.34" />
            <path d="M18.2 19.6 C12.6 14, 8.6 8.8, 5.8 3.6 C12 7.8, 16.2 12.8, 20.6 19.4 Z" fill="#7e662b" fillOpacity="0.98" stroke="#463315" strokeWidth="0.6" strokeOpacity="0.58" />
            <path d="M20.6 19.4 C18.2 13.2, 17.6 7.4, 17.8 2 C21.8 7.8, 23 13.6, 22.8 19.4 Z" fill="#a6893e" fillOpacity="0.98" stroke="#4e3918" strokeWidth="0.6" strokeOpacity="0.56" />
            <path d="M23.4 19.2 C24.6 13.4, 26.2 9.2, 28.4 5.8 C27.8 10.6, 26.6 15, 25.8 19.2 Z" fill="#b89a49" fillOpacity="0.96" stroke="#533d1b" strokeWidth="0.55" strokeOpacity="0.5" />
            <path d="M33.2 19.4 C36.4 13.6, 40.8 8.6, 45.2 4.2 C41.4 10, 38 14.8, 36 19.4 Z" fill="#786028" fillOpacity="0.97" stroke="#443114" strokeWidth="0.6" strokeOpacity="0.56" />
            <path d="M30.8 19.2 C32.2 14.2, 34 10.2, 36.4 7 C35.8 11.8, 34.4 15.6, 33.2 19.2 Z" fill="#9c8038" fillOpacity="0.96" stroke="#4c3818" strokeWidth="0.55" strokeOpacity="0.5" />
            <ellipse cx="38.2" cy="19" rx="5.1" ry="2.5" fill="#8b6940" fillOpacity="0.96" stroke="#432e16" strokeWidth="0.6" strokeOpacity="0.54" />
            <ellipse cx="14.6" cy="19.6" rx="4.2" ry="2.1" fill="#97744a" fillOpacity="0.94" stroke="#473118" strokeWidth="0.55" strokeOpacity="0.5" />
            <ellipse cx="29.4" cy="20.2" rx="3.2" ry="1.6" fill="#7f5e39" fillOpacity="0.92" stroke="#3f2b15" strokeWidth="0.5" strokeOpacity="0.48" />
          </svg>
        )}
      </span>

      {/* Прямоугольная деревянная доска-рамка со светлой внутренней панелью и 4 гвоздиками */}
      <span className="sign-board">
        <span className="sign-panel">
          <span className="sign-nail is-tl" aria-hidden="true" />
          <span className="sign-nail is-tr" aria-hidden="true" />
          <span className="sign-nail is-bl" aria-hidden="true" />
          <span className="sign-nail is-br" aria-hidden="true" />

          <span className={`sign-badge is-${badgeVariant}`} aria-hidden="true">
            {state === 'completed' ? (
              <IconCheck size={14} />
            ) : state === 'locked' ? (
              <IconLock size={12} />
            ) : kind === 'review' ? (
              <IconTrophy size={13} />
            ) : (
              <span className="sign-badge-num tabnum">{indexInUnit + 1}</span>
            )}
          </span>

          <span ref={titleRef} className="node-plaque-title">{title}</span>
        </span>
      </span>
    </span>
  );
});
