export const TAP_FEEDBACK_SELECTOR =
  'button, a[href], summary, [role="button"]';

export const TAP_MOVE_CANCEL_PX = 10;
export const TAP_MIN_VISIBLE_MS = 70;

export interface TapFeedbackElementLike {
  matches?: (selector: string) => boolean;
  closest?: (selector: string) => TapFeedbackElementLike | null;
  hasAttribute?: (name: string) => boolean;
  getAttribute?: (name: string) => string | null;
  classList?: { contains: (cls: string) => boolean };
  disabled?: boolean;
}

/**
 * Находит ближайший активный интерактивный элемент для мгновенной визуальной реакции
 * по `pointerdown` (игнорирует отключённые и заблокированные контролы).
 */
export function resolveTapFeedbackTarget<T extends TapFeedbackElementLike>(
  start: T | null | undefined,
): T | null {
  if (!start || typeof start.closest !== 'function') return null;
  const candidate = start.closest(TAP_FEEDBACK_SELECTOR) as T | null;
  if (!candidate) return null;
  if (candidate.disabled) return null;
  if (candidate.hasAttribute?.('disabled')) return null;
  if (candidate.getAttribute?.('aria-disabled') === 'true') return null;
  if (candidate.classList?.contains('locked') || candidate.classList?.contains('locked-btn')) {
    return null;
  }
  return candidate;
}

/** Возвращает `true`, если указатель сместился дальше порога скролла и нажатие нужно снять. */
export function didPointerDrift(
  startX: number,
  startY: number,
  curX: number,
  curY: number,
  thresholdPx = TAP_MOVE_CANCEL_PX,
): boolean {
  const dx = curX - startX;
  const dy = curY - startY;
  return dx * dx + dy * dy > thresholdPx * thresholdPx;
}

/**
 * Устанавливает глобальную делегированную реакцию нажатия (`data-pressed="1"`)
 * на `pointerdown`, чтобы на мобильных браузерах (iOS Safari / Chromium 390×844)
 * отклик появлялся мгновенно без задержки синтетического `:active` и без ререндера React.
 */
export function installTapFeedback(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  let pressedEl: HTMLElement | null = null;
  let activePointerId: number | null = null;
  let startX = 0;
  let startY = 0;
  let pressedAt = 0;
  let clearTimer: number | null = null;

  const cancelTimer = () => {
    if (clearTimer !== null) {
      window.clearTimeout(clearTimer);
      clearTimer = null;
    }
  };

  const clearNow = () => {
    cancelTimer();
    if (pressedEl) {
      pressedEl.removeAttribute('data-pressed');
      pressedEl = null;
    }
    activePointerId = null;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const target = e.target instanceof Element ? resolveTapFeedbackTarget(e.target) : null;
    clearNow();
    if (!(target instanceof HTMLElement)) return;

    pressedEl = target;
    activePointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    pressedAt = performance.now();
    pressedEl.setAttribute('data-pressed', '1');
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!pressedEl || e.pointerId !== activePointerId) return;
    if (didPointerDrift(startX, startY, e.clientX, e.clientY)) {
      clearNow();
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!pressedEl || e.pointerId !== activePointerId) return;
    const elapsed = performance.now() - pressedAt;
    const remaining = TAP_MIN_VISIBLE_MS - elapsed;
    activePointerId = null;
    if (remaining <= 0) {
      clearNow();
      return;
    }
    const elToClear = pressedEl;
    cancelTimer();
    clearTimer = window.setTimeout(() => {
      clearTimer = null;
      elToClear.removeAttribute('data-pressed');
      if (pressedEl === elToClear) {
        pressedEl = null;
      }
    }, Math.ceil(remaining));
  };

  const onPointerCancel = (e: PointerEvent) => {
    if (e.pointerId !== activePointerId) return;
    clearNow();
  };

  const onVisibilityOrBlur = () => {
    clearNow();
  };

  document.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true });
  document.addEventListener('pointermove', onPointerMove, { passive: true, capture: true });
  document.addEventListener('pointerup', onPointerUp, { passive: true, capture: true });
  document.addEventListener('pointercancel', onPointerCancel, { passive: true, capture: true });
  window.addEventListener('blur', onVisibilityOrBlur, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityOrBlur, { passive: true });

  return () => {
    clearNow();
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('pointermove', onPointerMove, true);
    document.removeEventListener('pointerup', onPointerUp, true);
    document.removeEventListener('pointercancel', onPointerCancel, true);
    window.removeEventListener('blur', onVisibilityOrBlur);
    document.removeEventListener('visibilitychange', onVisibilityOrBlur);
  };
}
