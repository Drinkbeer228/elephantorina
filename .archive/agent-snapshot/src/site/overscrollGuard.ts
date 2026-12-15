export interface ScrollBoxMetrics {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  overflowY?: string;
}

export interface OverscrollCheckInput {
  dx: number;
  dy: number;
  doc: {
    scrollTop: number;
    scrollHeight: number;
    clientHeight: number;
  };
  ancestors: ScrollBoxMetrics[];
  hasFixedOverlay?: boolean;
}

const SCROLL_Y_VALUES = new Set(['auto', 'scroll']);

/** Проверяет, может ли элемент прокручиваться по вертикали. */
export function isScrollableY(box: ScrollBoxMetrics): boolean {
  if (box.overflowY !== undefined && !SCROLL_Y_VALUES.has(box.overflowY)) {
    return false;
  }
  return box.scrollHeight > box.clientHeight + 1;
}

/**
 * Определяет, нужно ли подавить touchmove, чтобы не сработал pull-to-refresh
 * и «резиновый» отскок документа на мобильных браузерах, не ломая скролл контента.
 */
export function shouldPreventDocumentOverscroll(input: OverscrollCheckInput): boolean {
  const { dx, dy, doc, ancestors, hasFixedOverlay = false } = input;
  if (dx === 0 && dy === 0) return false;

  // Горизонтальные жесты не трогаем — пусть работают карусели/полки и таблицы.
  if (Math.abs(dx) > Math.abs(dy)) return false;

  for (const box of ancestors) {
    if (!isScrollableY(box)) continue;
    const canScrollUp = box.scrollTop > 0;
    const canScrollDown = box.scrollTop + box.clientHeight < box.scrollHeight - 1;
    if (dy > 0 && canScrollUp) return false;
    if (dy < 0 && canScrollDown) return false;
    // Внутренний скролл упёрся в границу: блокируем перехват скролла документом и PTR.
    return true;
  }

  if (hasFixedOverlay) return true;

  const atTop = doc.scrollTop <= 0;
  const atBottom = doc.scrollTop + doc.clientHeight >= doc.scrollHeight - 1;

  if (dy > 0 && atTop) return true;
  if (dy < 0 && atBottom) return true;
  return false;
}

function collectScrollAncestors(target: EventTarget | null): {
  ancestors: ScrollBoxMetrics[];
  hasFixedOverlay: boolean;
} {
  const ancestors: ScrollBoxMetrics[] = [];
  let hasFixedOverlay = false;
  let el: Element | null = target instanceof Element ? target : null;
  const docEl = document.documentElement;
  const body = document.body;

  while (el && el !== docEl && el !== body) {
    const cs = window.getComputedStyle(el);
    if (cs.position === 'fixed') {
      hasFixedOverlay = true;
    }
    if (SCROLL_Y_VALUES.has(cs.overflowY)) {
      ancestors.push({
        scrollTop: el.scrollTop,
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
        overflowY: cs.overflowY,
      });
    }
    el = el.parentElement;
  }

  return { ancestors, hasFixedOverlay };
}

/**
 * Устанавливает защиту от pull-to-refresh и резинового скролла документа
 * (особенно актуально для iOS Safari, где CSS overscroll-behavior игнорируется).
 */
export function installOverscrollGuard(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  let active = false;
  let lastX = 0;
  let lastY = 0;
  let cachedAncestors: ScrollBoxMetrics[] = [];
  let cachedOverlay = false;

  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length !== 1) {
      active = false;
      return;
    }
    const target = e.target;
    if (target instanceof HTMLInputElement && target.type === 'range') {
      active = false;
      return;
    }
    const touch = e.touches[0]!;
    active = true;
    lastX = touch.clientX;
    lastY = touch.clientY;
    const collected = collectScrollAncestors(target);
    cachedAncestors = collected.ancestors;
    cachedOverlay = collected.hasFixedOverlay;
  };

  const onTouchMove = (e: TouchEvent) => {
    if (!active || e.touches.length !== 1) return;
    const touch = e.touches[0]!;
    const dx = touch.clientX - lastX;
    const dy = touch.clientY - lastY;
    lastX = touch.clientX;
    lastY = touch.clientY;

    // Обновляем метрики скролла предков перед проверкой границ.
    const live = collectScrollAncestors(e.target);
    const ancestors = live.ancestors.length > 0 ? live.ancestors : cachedAncestors;
    const hasFixedOverlay = live.hasFixedOverlay || cachedOverlay;

    const se = document.scrollingElement || document.documentElement;
    const doc = {
      scrollTop: se.scrollTop,
      scrollHeight: se.scrollHeight,
      clientHeight: window.innerHeight || se.clientHeight,
    };

    if (
      e.cancelable &&
      shouldPreventDocumentOverscroll({
        dx,
        dy,
        doc,
        ancestors,
        hasFixedOverlay,
      })
    ) {
      e.preventDefault();
    }
  };

  const onTouchEnd = () => {
    active = false;
  };

  document.addEventListener('touchstart', onTouchStart, { passive: true });
  document.addEventListener('touchmove', onTouchMove, { passive: false });
  document.addEventListener('touchend', onTouchEnd, { passive: true });
  document.addEventListener('touchcancel', onTouchEnd, { passive: true });

  return () => {
    document.removeEventListener('touchstart', onTouchStart);
    document.removeEventListener('touchmove', onTouchMove);
    document.removeEventListener('touchend', onTouchEnd);
    document.removeEventListener('touchcancel', onTouchEnd);
  };
}
