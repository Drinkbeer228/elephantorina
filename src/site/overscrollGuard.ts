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

export interface CachedScrollAncestor {
  el: Pick<Element, 'scrollTop' | 'scrollHeight' | 'clientHeight'>;
  overflowY: string;
}

/** Читает актуальные метрики прокрутки только из кэшированных элементов без вызова getComputedStyle. */
export function readCachedAncestorMetrics(cached: readonly CachedScrollAncestor[]): ScrollBoxMetrics[] {
  const out: ScrollBoxMetrics[] = [];
  for (let i = 0; i < cached.length; i++) {
    const entry = cached[i]!;
    out.push({
      scrollTop: entry.el.scrollTop,
      scrollHeight: entry.el.scrollHeight,
      clientHeight: entry.el.clientHeight,
      overflowY: entry.overflowY,
    });
  }
  return out;
}

function collectScrollAncestors(target: EventTarget | null): {
  ancestors: CachedScrollAncestor[];
  hasFixedOverlay: boolean;
} {
  const ancestors: CachedScrollAncestor[] = [];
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
        el,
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
  let touchTarget: EventTarget | null = null;
  let ancestorsCollected = false;
  let cachedAncestors: CachedScrollAncestor[] = [];
  let cachedOverlay = false;

  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length !== 1) {
      active = false;
      touchTarget = null;
      ancestorsCollected = false;
      cachedAncestors = [];
      cachedOverlay = false;
      return;
    }
    const target = e.target;
    if (target instanceof HTMLInputElement && target.type === 'range') {
      active = false;
      touchTarget = null;
      ancestorsCollected = false;
      cachedAncestors = [];
      cachedOverlay = false;
      return;
    }
    const touch = e.touches[0]!;
    active = true;
    lastX = touch.clientX;
    lastY = touch.clientY;
    // Не вызываем getComputedStyle на каждый обычный тап (touchstart без touchmove):
    // собираем предков лениво только при первом реальном touchmove жеста.
    touchTarget = target;
    ancestorsCollected = false;
    cachedAncestors = [];
    cachedOverlay = false;
  };

  const onTouchMove = (e: TouchEvent) => {
    if (!active || e.touches.length !== 1) return;
    if (!ancestorsCollected) {
      const collected = collectScrollAncestors(touchTarget);
      cachedAncestors = collected.ancestors;
      cachedOverlay = collected.hasFixedOverlay;
      ancestorsCollected = true;
    }
    const touch = e.touches[0]!;
    const dx = touch.clientX - lastX;
    const dy = touch.clientY - lastY;
    lastX = touch.clientX;
    lastY = touch.clientY;

    // Используем предки и флаги, закэшированные при старте движения (без getComputedStyle на каждый touchmove).
    const ancestors = cachedAncestors.length > 0 ? readCachedAncestorMetrics(cachedAncestors) : [];
    const hasFixedOverlay = cachedOverlay;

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
    touchTarget = null;
    ancestorsCollected = false;
    cachedAncestors = [];
    cachedOverlay = false;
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
