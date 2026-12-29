import { memo } from 'react';
import { IconTrophy } from './icons';

export type NodePlaqueBiome = 'savanna' | 'jungle';
export type NodePlaqueState = 'locked' | 'active' | 'completed';

/** Фиксированные пропорции всех 6 спрайтов табличек (savanna + jungle × 3 состояния). */
export const NODE_PLAQUE_WIDTH = 720;
export const NODE_PLAQUE_HEIGHT = 344;

const MOBILE_PLAQUE_OFFSETS: readonly number[] = [12, 16, -12, -16, 10, 15, -14, -10];
const DESKTOP_PLAQUE_OFFSETS: readonly number[] = [20, 28, -20, -28, 18, 26, -24, -18];

/** Поочерёдный зигзаг слева/справа от грунтовой дороги саванны (придорожные указатели). */
const SAVANNA_MOBILE_PLAQUE_OFFSETS: readonly number[] = [-68, 66, -64, 68, -66, 64, -68, 66];
const SAVANNA_TABLET_PLAQUE_OFFSETS: readonly number[] = [-82, 84, -80, 82, -84, 80, -82, 84];
const SAVANNA_DESKTOP_PLAQUE_OFFSETS: readonly number[] = [-118, 122, -124, 118, -120, 124, -118, 120];

/**
 * Переводит бинарный статус прохождения и блокировки узла в ровно 3 визуальных состояния таблички:
 * - `locked`: закрытый узел (каменный замок в медальоне);
 * - `completed`: пройденный узел (зелёная галочка в медальоне);
 * - `active`: открытый непройденный узел (пустой медальон под номер урока или трофей повторения).
 */
export function resolveNodePlaqueState(opts: { done: boolean; locked: boolean }): NodePlaqueState {
  if (opts.locked) return 'locked';
  if (opts.done) return 'completed';
  return 'active';
}

/** Возвращает пару WebP + PNG-фолбэк для спрайта таблички в `public/img/nodes/`. */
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
 * Мягкое горизонтальное смещение для широких табличек, чтобы они сохраняли живой ритм тропы,
 * но гарантированно не выходили за края экрана на 390px и не перекрывали боковые пропсы.
 */
export function resolvePlaqueWaveOffset(index: number, compact: boolean): number {
  const table = compact ? MOBILE_PLAQUE_OFFSETS : DESKTOP_PLAQUE_OFFSETS;
  const safe = Math.max(0, Math.trunc(index));
  return table[safe % table.length]!;
}

/**
 * Поочерёдный разнос табличек саванны слева и справа от центральной грунтовой тропы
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
 * Поочерёдный разнос табличек джунглей слева и справа от лесной тропы
 * по той же схеме безопасного зигзага, что и в саванне.
 */
export function resolveJunglePlaqueOffset(index: number, viewportWidth: number): number {
  return resolveSavannaPlaqueOffset(index, viewportWidth);
}

export type NodePlaqueTitleDensity = 'normal' | 'compact' | 'tight';

/**
 * Подбирает плотность типографики внутри пергаментного поля таблички под длину заголовка,
 * чтобы длинные русские названия (например, «Карантин и профилактика зоонозов» и 50–63-символьные
 * уроки саванны) не прижимались к резной рамке.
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
}

/**
 * Широкая 3-состоянная табличка-узел пути (`locked` / `active` / `completed`).
 * Все 3 состояния разделяют строго одинаковый размер и `aspect-ratio: 720 / 344`,
 * чтобы смена состояния не вызывала скачка раскладки.
 */
export const BiomeNodePlaque = memo(function BiomeNodePlaque({
  biome,
  state,
  kind,
  title,
  indexInUnit,
  isCurrent = false,
}: BiomeNodePlaqueProps) {
  const assets = resolveNodePlaqueAssets(biome, state, import.meta.env.BASE_URL);
  const showActiveMedallion = state === 'active';
  const density = resolvePlaqueTitleDensity(title);

  return (
    <span
      className="node-plaque"
      data-plaque-biome={biome}
      data-plaque-state={state}
      data-plaque-kind={kind}
      data-plaque-density={density}
      data-plaque-current={isCurrent && state !== 'locked' ? '1' : undefined}
    >
      <picture className="node-plaque-art" aria-hidden="true">
        <source type="image/webp" srcSet={assets.webp} />
        <img
          src={assets.png}
          width={NODE_PLAQUE_WIDTH}
          height={NODE_PLAQUE_HEIGHT}
          alt=""
          decoding="async"
          draggable={false}
        />
      </picture>

      {showActiveMedallion && (
        <span className="node-plaque-medallion" aria-hidden="true">
          {kind === 'review' ? (
            <IconTrophy size={16} />
          ) : (
            <span className="node-plaque-num tabnum">{indexInUnit + 1}</span>
          )}
        </span>
      )}
      {' '}
      <span className="node-plaque-body">
        <span className="node-plaque-title">{title}</span>
      </span>
    </span>
  );
});
