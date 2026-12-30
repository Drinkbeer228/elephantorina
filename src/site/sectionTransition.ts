/**
 * Чистая логика и константы двухсценного «съезда камеры» между разделами карты биомов.
 */

export const SECTION_TRANSITION_DURATION_MS = 600;
export const SECTION_TRANSITION_BRIDGE_HEIGHT = 164;
export const SECTION_TRANSITION_FALLBACK_MS = 740;
export const SECTION_TRANSITION_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

export type SectionTransitionDirection = 'forward' | 'backward';

export interface CameraPanOffsetsInput {
  direction: SectionTransitionDirection;
  fromHeight: number;
  toHeight: number;
  bridgeHeight?: number;
  scrollY: number;
  viewportDocTop: number;
}

export interface CameraPanOffsets {
  startOffset: number;
  endOffset: number;
}

/** Определяет направление съезда камеры по индексам разделов в едином пути. */
export function resolveSectionTransitionDirection(
  fromGlobalIndex: number,
  toGlobalIndex: number,
): SectionTransitionDirection | null {
  if (!Number.isFinite(fromGlobalIndex) || !Number.isFinite(toGlobalIndex)) return null;
  if (fromGlobalIndex === toGlobalIndex) return null;
  return toGlobalIndex > fromGlobalIndex ? 'forward' : 'backward';
}

/** Вычисляет начальный и конечный вертикальный сдвиг (`translateY = -offset`) без скачка кадра. */
export function computeCameraPanOffsets(input: CameraPanOffsetsInput): CameraPanOffsets {
  const bridge = Math.max(0, input.bridgeHeight ?? SECTION_TRANSITION_BRIDGE_HEIGHT);
  const fromH = Math.max(0, input.fromHeight);
  const toH = Math.max(0, input.toHeight);
  const localScroll = Math.max(0, input.scrollY - input.viewportDocTop);

  if (input.direction === 'forward') {
    return {
      startOffset: Math.round(localScroll),
      endOffset: Math.round(fromH + bridge),
    };
  }
  return {
    startOffset: Math.round(toH + bridge + localScroll),
    endOffset: 0,
  };
}

/** Проверяет, нужно ли запускать анимированный двухсценный переход. */
export function shouldAnimateSectionTransition(opts: {
  reducedMotion: boolean;
  fromId: string | null | undefined;
  toId: string | null | undefined;
  fromIsPilot: boolean;
  toIsPilot: boolean;
  isTransitioning: boolean;
}): boolean {
  if (opts.reducedMotion) return false;
  if (opts.isTransitioning) return false;
  if (!opts.fromIsPilot || !opts.toIsPilot) return false;
  if (!opts.fromId || !opts.toId || opts.fromId === opts.toId) return false;
  return true;
}

/** Возвращает true, если пользователь включил уменьшение анимаций в системе. */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
