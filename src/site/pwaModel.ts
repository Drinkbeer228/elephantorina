/** Чистая логика состояний офлайн-режима, проверки обновлений и классификации сетевых ошибок. */

export type PwaCacheState =
  | 'idle'
  | 'caching'
  | 'ready'
  | 'update-ready'
  | 'quota-error'
  | 'unsupported';

export interface PwaState {
  online: boolean;
  cacheState: PwaCacheState;
  lastCheckedAt: number | null;
  updateChecking: boolean;
  showReadyToast: boolean;
  dismissedNotice: boolean;
}

export type PwaStatusBannerKind =
  | 'offline'
  | 'update-ready'
  | 'caching'
  | 'ready-toast'
  | 'quota-error'
  | null;

export const UPDATE_CHECK_MIN_INTERVAL_MS = 60_000;

export function createInitialPwaState(online: boolean, supported: boolean): PwaState {
  return {
    online,
    cacheState: supported ? 'idle' : 'unsupported',
    lastCheckedAt: null,
    updateChecking: false,
    showReadyToast: false,
    dismissedNotice: false,
  };
}

/** Определяет ошибку переполнения хранилища (часто возникает в iOS Safari при ограниченной квоте). */
export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') {
    return typeof err === 'string' && /quota/i.test(err);
  }
  const e = err as { name?: unknown; code?: unknown; message?: unknown };
  const name = typeof e.name === 'string' ? e.name : '';
  const message = typeof e.message === 'string' ? e.message : '';
  const code = typeof e.code === 'number' ? e.code : 0;
  if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') return true;
  if (code === 22 || code === 1014) return true;
  return /quota|storage.*full|exceeded/i.test(message);
}

/** Определяет, вызвана ли ошибка отсутствием сети / недоступностью незакешированного ресурса офлайн. */
export function isLikelyOfflineError(err: unknown, isOnline: boolean): boolean {
  if (err && typeof err === 'object' && 'offline' in err && (err as { offline?: unknown }).offline === true) {
    return true;
  }
  const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const name = err instanceof Error ? err.name : '';
  const looksLikeNetworkFailure =
    name === 'TypeError' ||
    /failed to fetch|load failed|networkerror|network request failed|internet disconnected|offline/i.test(msg);
  if (!isOnline) {
    // В офлайне сетевые сбои и промахи кеша считаем офлайн-ошибкой, но не явный HTTP 404.
    if (/:\s*404\b/.test(msg)) return false;
    return true;
  }
  return looksLikeNetworkFailure && /offline|internet disconnected/i.test(msg);
}

/** Проверяет, пора ли опрашивать сервер на наличие новой версии Service Worker / контента. */
export function shouldCheckForUpdate(
  lastCheckedAt: number | null,
  now: number,
  online: boolean,
  minIntervalMs = UPDATE_CHECK_MIN_INTERVAL_MS,
): boolean {
  if (!online) return false;
  if (lastCheckedAt === null) return true;
  return now - lastCheckedAt >= minIntervalMs;
}

/** Выбирает единственный ненавязчивый индикатор с учётом приоритета состояний. */
export function deriveStatusBannerKind(state: PwaState): PwaStatusBannerKind {
  if (state.cacheState === 'update-ready' && state.online && !state.dismissedNotice) {
    return 'update-ready';
  }
  if (!state.online) {
    return 'offline';
  }
  if (state.cacheState === 'quota-error' && !state.dismissedNotice) {
    return 'quota-error';
  }
  if (state.cacheState === 'caching') {
    return 'caching';
  }
  if (state.cacheState === 'ready' && state.showReadyToast) {
    return 'ready-toast';
  }
  return null;
}

/** Определяет ошибку загрузки ленивого JS/CSS-чанка (динамический import() в Vite/браузерах). */
export function isChunkLoadError(err: unknown): boolean {
  if (!err) return false;
  const name = err instanceof Error ? err.name : typeof err === 'object' && 'name' in err ? String((err as { name?: unknown }).name ?? '') : '';
  const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : typeof err === 'object' && 'message' in err ? String((err as { message?: unknown }).message ?? '') : '';
  if (name === 'ChunkLoadError') return true;
  return /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|unable to preload css|loading chunk [\w-]+ failed|loading css chunk [\w-]+ failed/i.test(msg);
}

/**
 * Определяет, действительно ли приложение готово к офлайн-работе в текущей вкладке:
 * необходим активный контроллер Service Worker (`navigator.serviceWorker.controller`)
 * и непустой прекеш в CacheStorage.
 */
export function resolveOfflineReadyState(
  hasController: boolean,
  hasPopulatedPrecache: boolean,
  isFirstInstallPending = false,
): PwaCacheState {
  if (hasController && hasPopulatedPrecache) return 'ready';
  return isFirstInstallPending ? 'caching' : 'idle';
}

/** Убирает параметр версии `?v=...` для сопоставления с прекешем Workbox (`ignoreURLParametersMatching: [/^v$/]`). */
export function stripContentVersionParam(url: string): string {
  try {
    const parsed = new URL(url, 'https://elephantorina.local');
    parsed.searchParams.delete('v');
    const search = parsed.searchParams.toString();
    return `${parsed.pathname}${search ? `?${search}` : ''}`;
  } catch {
    return url.replace(/([?&])v=[^&]*(&?)/, (_m, p1: string, p2: string) => (p1 === '?' && p2 ? '?' : '')).replace(/\?$/, '');
  }
}
