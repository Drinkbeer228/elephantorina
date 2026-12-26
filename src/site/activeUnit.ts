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

/**
 * Подписывает обновление активного раздела на события прокрутки и изменения размера,
 * плюс проверяет сдвиг scrollY по таймеру, чтобы программный window.scrollTo не ждал
 * задержанный BeginMainFrame / scroll-событие (например, при переключении темы на тяжёлой сцене).
 */
export function attachActiveUnitTracker(
  onActiveUnit: (unitId: string) => void,
  env?: ActiveUnitTrackerEnv,
): () => void {
  const e: ActiveUnitTrackerEnv = env ?? {
    getScrollY: () => window.scrollY || document.documentElement?.scrollTop || document.scrollingElement?.scrollTop || 0,
    getBannerBottom: () => document.querySelector('.banner')?.getBoundingClientRect().bottom ?? 0,
    getUnits: () =>
      Array.from(document.querySelectorAll('.unit'), (el) => ({
        id: el.id,
        top: el.getBoundingClientRect().top,
      })),
    addListener: (type, handler) => window.addEventListener(type, handler, { passive: true }),
    removeListener: (type, handler) => window.removeEventListener(type, handler),
    setIntervalFn: (handler, ms) => window.setInterval(handler, ms) as unknown as ReturnType<typeof setInterval>,
    clearIntervalFn: (id) => window.clearInterval(id as unknown as number),
  };

  let lastScrollY = Number.NaN;
  let lastUnitId: string | null = null;

  const sync = () => {
    lastScrollY = e.getScrollY();
    const units = e.getUnits();
    if (units.length === 0) return;
    const line = e.getBannerBottom() + ACTIVE_UNIT_LINE_OFFSET_PX;
    const id = pickActiveUnitId(units, line);
    if (id && id !== lastUnitId) {
      lastUnitId = id;
      onActiveUnit(id);
    }
  };

  const checkDrift = () => {
    if (e.getScrollY() !== lastScrollY) sync();
  };

  sync();
  e.addListener('scroll', sync);
  e.addListener('scrollend', sync);
  e.addListener('resize', sync);
  const timerId = e.setIntervalFn(checkDrift, e.intervalMs ?? ACTIVE_UNIT_SYNC_INTERVAL_MS);

  return () => {
    e.removeListener('scroll', sync);
    e.removeListener('scrollend', sync);
    e.removeListener('resize', sync);
    e.clearIntervalFn(timerId);
  };
}
