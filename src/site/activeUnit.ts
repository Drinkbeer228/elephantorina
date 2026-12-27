export interface UnitRectTop {
  id: string;
  top: number;
}

export const ACTIVE_UNIT_LINE_OFFSET_PX = 24;
export const ACTIVE_UNIT_SYNC_INTERVAL_MS = 80;

/**
 * Активный раздел — последний, чьё начало уже ушло под нижнюю кромку верхней плашки (+24px).
 * Если ни один раздел ещё не дошёл до линии (начало страницы), возвращается первый.
 */
export function pickActiveUnitId(
  units: readonly UnitRectTop[],
  line: number,
): string {
  let id = '';
  for (let i = 0; i < units.length; i++) {
    const u = units[i]!;
    if (!id || u.top <= line) id = u.id;
  }
  return id;
}

export interface ActiveUnitTrackerEnv {
  getScrollY: () => number;
  getBannerBottom: () => number;
  getUnits: () => readonly UnitRectTop[];
  addListener: (type: 'scroll' | 'scrollend' | 'resize', handler: () => void) => void;
  removeListener: (type: 'scroll' | 'scrollend' | 'resize', handler: () => void) => void;
  setIntervalFn: (handler: () => void, ms: number) => ReturnType<typeof setInterval>;
  clearIntervalFn: (id: ReturnType<typeof setInterval>) => void;
  intervalMs?: number;
}

export type ScrollSyncReason = 'scroll' | 'scrollend' | 'resize' | 'drift';
export type ScrollSyncListener = (reason: ScrollSyncReason, scrollY: number) => void;

const readBrowserScrollY = (): number =>
  window.scrollY || document.documentElement?.scrollTop || document.scrollingElement?.scrollTop || 0;

export interface SharedScrollHubEnv {
  getScrollY: () => number;
  addListener: (type: 'scroll' | 'scrollend' | 'resize', handler: (type: 'scroll' | 'scrollend' | 'resize') => void) => void;
  removeListener: (type: 'scroll' | 'scrollend' | 'resize', handler: (type: 'scroll' | 'scrollend' | 'resize') => void) => void;
  setIntervalFn: (handler: () => void, ms: number) => ReturnType<typeof setInterval>;
  clearIntervalFn: (id: ReturnType<typeof setInterval>) => void;
  intervalMs?: number;
}

/**
 * Создаёт единый ref-counted источник уведомлений о скролле и дрейфе scrollY.
 * Держит ровно один таймер setInterval(80ms) вне зависимости от числа подписчиков
 * (трекер активного раздела, виртуализация окна JungleScene и т.д.).
 */
export function createScrollSyncHub(customEnv?: SharedScrollHubEnv) {
  const listeners = new Set<ScrollSyncListener>();
  let detachAll: (() => void) | null = null;
  let lastScrollY = Number.NaN;

  const ensureAttached = () => {
    if (detachAll || (customEnv === undefined && typeof window === 'undefined')) return;

    let env: SharedScrollHubEnv;
    let vv: VisualViewport | null = null;
    if (customEnv) {
      env = customEnv;
    } else {
      vv = window.visualViewport ?? null;
      env = {
        getScrollY: readBrowserScrollY,
        addListener: () => {},
        removeListener: () => {},
        setIntervalFn: (handler, ms) => window.setInterval(handler, ms) as unknown as ReturnType<typeof setInterval>,
        clearIntervalFn: (id) => window.clearInterval(id as unknown as number),
      };
    }

    lastScrollY = env.getScrollY();

    const emit = (reason: ScrollSyncReason) => {
      const y = env.getScrollY();
      lastScrollY = y;
      listeners.forEach((fn) => fn(reason, y));
    };

    const onScroll = () => emit('scroll');
    const onScrollEnd = () => emit('scrollend');
    const onResize = () => emit('resize');

    if (customEnv) {
      env.addListener('scroll', onScroll);
      env.addListener('scrollend', onScrollEnd);
      env.addListener('resize', onResize);
    } else {
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('scrollend', onScrollEnd, { passive: true });
      window.addEventListener('resize', onResize, { passive: true });
      vv?.addEventListener('scroll', onScroll, { passive: true });
      vv?.addEventListener('resize', onResize, { passive: true });
    }

    const timerId = env.setIntervalFn(() => {
      const y = env.getScrollY();
      if (y !== lastScrollY) {
        lastScrollY = y;
        listeners.forEach((fn) => fn('drift', y));
      }
    }, env.intervalMs ?? ACTIVE_UNIT_SYNC_INTERVAL_MS);

    detachAll = () => {
      if (customEnv) {
        customEnv.removeListener('scroll', onScroll);
        customEnv.removeListener('scrollend', onScrollEnd);
        customEnv.removeListener('resize', onResize);
      } else {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('scrollend', onScrollEnd);
        window.removeEventListener('resize', onResize);
        vv?.removeEventListener('scroll', onScroll);
        vv?.removeEventListener('resize', onResize);
      }
      env.clearIntervalFn(timerId);
      lastScrollY = Number.NaN;
      detachAll = null;
    };
  };

  return {
    subscribe(listener: ScrollSyncListener): () => void {
      listeners.add(listener);
      ensureAttached();
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && detachAll) {
          detachAll();
        }
      };
    },
    subscriberCount: () => listeners.size,
  };
}

const defaultScrollHub = createScrollSyncHub();

/**
 * Подписывает слушателя на общий лёгкий трекер скролла/размера/дрейфа scrollY
 * (один общий setInterval(80ms) на всю страницу).
 */
export function subscribeScrollSync(listener: ScrollSyncListener): () => void {
  return defaultScrollHub.subscribe(listener);
}

export interface ActiveUnitTrackerOptions {
  /** Пока возвращает `true` (например, на время прыжка), трекер не шлёт колбэк и сбрасывает кэш `lastUnitId`. */
  isPaused?: () => boolean;
}

/** Читает текущий активный раздел напрямую из DOM по той же линии под `.banner`, что и трекер скролла. */
export function readActiveUnitIdFromDom(): string {
  if (typeof document === 'undefined') return '';
  const units: UnitRectTop[] = Array.from(document.querySelectorAll('.unit'), (el) => ({
    id: el.id,
    top: el.getBoundingClientRect().top,
  }));
  if (units.length === 0) return '';
  const bannerBottom = document.querySelector('.banner')?.getBoundingClientRect().bottom ?? 0;
  return pickActiveUnitId(units, bannerBottom + ACTIVE_UNIT_LINE_OFFSET_PX);
}

/**
 * Подписывает обновление активного раздела на события прокрутки и изменения размера,
 * плюс проверяет сдвиг scrollY по таймеру, чтобы программный window.scrollTo не ждал
 * задержанный BeginMainFrame / scroll-событие (например, при переключении темы на тяжёлой сцене).
 */
export function attachActiveUnitTracker(
  onActiveUnit: (unitId: string) => void,
  env?: ActiveUnitTrackerEnv,
  options?: ActiveUnitTrackerOptions,
): () => void {
  let lastUnitId: string | null = null;
  const isPaused = options?.isPaused;

  if (!env) {
    const syncDom = () => {
      if (isPaused?.()) {
        lastUnitId = null;
        return;
      }
      const id = readActiveUnitIdFromDom();
      if (id && id !== lastUnitId) {
        lastUnitId = id;
        onActiveUnit(id);
      }
    };
    syncDom();
    return subscribeScrollSync(syncDom);
  }

  let lastScrollY = Number.NaN;

  const sync = () => {
    lastScrollY = env.getScrollY();
    if (isPaused?.()) {
      lastUnitId = null;
      return;
    }
    const units = env.getUnits();
    if (units.length === 0) return;
    const line = env.getBannerBottom() + ACTIVE_UNIT_LINE_OFFSET_PX;
    const id = pickActiveUnitId(units, line);
    if (id && id !== lastUnitId) {
      lastUnitId = id;
      onActiveUnit(id);
    }
  };

  const checkDrift = () => {
    if (isPaused?.()) {
      lastUnitId = null;
      lastScrollY = env.getScrollY();
      return;
    }
    if (env.getScrollY() !== lastScrollY) sync();
  };

  sync();
  env.addListener('scroll', sync);
  env.addListener('scrollend', sync);
  env.addListener('resize', sync);
  const timerId = env.setIntervalFn(checkDrift, env.intervalMs ?? ACTIVE_UNIT_SYNC_INTERVAL_MS);

  return () => {
    env.removeListener('scroll', sync);
    env.removeListener('scrollend', sync);
    env.removeListener('resize', sync);
    env.clearIntervalFn(timerId);
  };
}
