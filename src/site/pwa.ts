/** Регистрация Service Worker, отслеживание онлайн/офлайн и безопасное обновление приложения без потери прогресса. */
import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';
import {
  createInitialPwaState,
  isQuotaExceededError,
  resolveOfflineReadyState,
  shouldCheckForUpdate,
  type PwaState,
} from './pwaModel';

const swSupported = typeof window !== 'undefined' && 'serviceWorker' in navigator;

let state: PwaState = createInitialPwaState(
  typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
  swSupported,
);

const listeners = new Set<() => void>();
let initialized = false;
let registrationRef: ServiceWorkerRegistration | null = null;
let updateSWFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let readyToastTimer: number | null = null;
let pendingReadyToast = false;
let readyToastShown = false;
let reloadOnControllerChange = false;
let reloadingForUpdate = false;

function emit() {
  for (const fn of listeners) fn();
}

function setState(updater: (prev: PwaState) => PwaState) {
  const next = updater(state);
  if (
    next.online === state.online &&
    next.cacheState === state.cacheState &&
    next.lastCheckedAt === state.lastCheckedAt &&
    next.updateChecking === state.updateChecking &&
    next.showReadyToast === state.showReadyToast &&
    next.dismissedNotice === state.dismissedNotice
  ) {
    return;
  }
  state = next;
  emit();
}

function scheduleReadyToastClear() {
  if (typeof window === 'undefined') return;
  if (readyToastTimer !== null) window.clearTimeout(readyToastTimer);
  readyToastTimer = window.setTimeout(() => {
    readyToastTimer = null;
    setState((prev) => ({ ...prev, showReadyToast: false }));
  }, 3200);
}

/** Проверяет, что Workbox-прекеш реально существует и не пуст (защита от ложного «Готов» после выселения CacheStorage). */
async function hasPopulatedPrecache(): Promise<boolean> {
  if (typeof caches === 'undefined') return true;
  try {
    const keys = await caches.keys();
    const precacheNames = keys.filter((k) => /precache/i.test(k));
    if (precacheNames.length === 0) return false;
    for (const name of precacheNames) {
      const cache = await caches.open(name);
      const entries = await cache.keys();
      if (entries.length > 0) return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function syncOfflineReadyState(opts: { notifyToast: boolean; isFirstInstall?: boolean }): Promise<void> {
  if (!swSupported) return;
  const hasController = Boolean(navigator.serviceWorker.controller);
  if (!hasController) {
    if (opts.notifyToast || opts.isFirstInstall) {
      pendingReadyToast = true;
      setState((prev) =>
        prev.cacheState === 'update-ready' || prev.cacheState === 'quota-error'
          ? prev
          : { ...prev, cacheState: resolveOfflineReadyState(false, false, true) },
      );
    }
    return;
  }

  const hasPrecache = await hasPopulatedPrecache();
  const nextState = resolveOfflineReadyState(
    Boolean(navigator.serviceWorker.controller),
    hasPrecache,
    Boolean(opts.isFirstInstall && !hasPrecache),
  );

  if (nextState === 'ready') {
    const shouldToast = (opts.notifyToast || pendingReadyToast) && !readyToastShown;
    pendingReadyToast = false;
    if (shouldToast) readyToastShown = true;
    setState((prev) => {
      if (prev.cacheState === 'update-ready') return prev;
      return {
        ...prev,
        cacheState: 'ready',
        showReadyToast: shouldToast ? true : prev.showReadyToast,
      };
    });
    if (shouldToast) {
      scheduleReadyToastClear();
    }
    return;
  }

  setState((prev) =>
    prev.cacheState === 'update-ready' || prev.cacheState === 'quota-error'
      ? prev
      : { ...prev, cacheState: nextState },
  );
}

function attachInstallingWorker(worker: ServiceWorker, isFirstInstall: boolean) {
  if (isFirstInstall) {
    setState((prev) => (prev.cacheState === 'update-ready' ? prev : { ...prev, cacheState: 'caching' }));
  }
  worker.addEventListener('statechange', () => {
    if (worker.state === 'installed') {
      if (navigator.serviceWorker.controller && !isFirstInstall) {
        setState((prev) => ({
          ...prev,
          cacheState: 'update-ready',
          dismissedNotice: false,
        }));
      } else {
        void syncOfflineReadyState({ notifyToast: true, isFirstInstall: true });
      }
    } else if (worker.state === 'activated' && isFirstInstall) {
      void syncOfflineReadyState({ notifyToast: true, isFirstInstall: true });
    } else if (worker.state === 'redundant' && isFirstInstall) {
      pendingReadyToast = false;
      // В iOS Safari установка прекеша может прерваться при нехватке квоты хранилища.
      if (navigator.storage?.estimate) {
        navigator.storage
          .estimate()
          .then(({ usage, quota }) => {
            if (quota && usage && usage / quota > 0.9) {
              setState((prev) => ({ ...prev, cacheState: 'quota-error', dismissedNotice: false }));
            } else {
              setState((prev) => (prev.cacheState === 'caching' ? { ...prev, cacheState: 'idle' } : prev));
            }
          })
          .catch(() => {
            setState((prev) => (prev.cacheState === 'caching' ? { ...prev, cacheState: 'idle' } : prev));
          });
      }
    }
  });
}

function bindRegistration(reg: ServiceWorkerRegistration) {
  registrationRef = reg;

  if (reg.waiting) {
    setState((prev) => ({ ...prev, cacheState: 'update-ready', dismissedNotice: false }));
  } else if (reg.installing) {
    attachInstallingWorker(reg.installing, !navigator.serviceWorker.controller);
  } else if (reg.active) {
    void syncOfflineReadyState({ notifyToast: false, isFirstInstall: false });
  }

  reg.addEventListener('updatefound', () => {
    const installing = reg.installing;
    if (!installing) return;
    attachInstallingWorker(installing, !navigator.serviceWorker.controller);
  });
}

/** Проверяет наличие новой версии Service Worker и контента, не затрагивая localStorage. */
export async function checkForAppUpdate(force = false): Promise<boolean> {
  if (!swSupported || !registrationRef) return false;
  const now = Date.now();
  if (!force && !shouldCheckForUpdate(state.lastCheckedAt, now, state.online)) {
    return false;
  }
  if (!state.online) return false;

  setState((prev) => ({ ...prev, updateChecking: true, lastCheckedAt: now }));
  try {
    await registrationRef.update();
    if (registrationRef.waiting) {
      setState((prev) => ({
        ...prev,
        cacheState: 'update-ready',
        updateChecking: false,
        dismissedNotice: false,
      }));
      return true;
    }
    setState((prev) => ({ ...prev, updateChecking: false }));
    return false;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      setState((prev) => ({
        ...prev,
        cacheState: 'quota-error',
        updateChecking: false,
        dismissedNotice: false,
      }));
    } else {
      setState((prev) => ({ ...prev, updateChecking: false }));
    }
    return false;
  }
}

/** Атомарно активирует уже скачанную новую версию и перезагружает оболочку (прогресс в localStorage сохраняется). */
export async function applyAppUpdate(): Promise<void> {
  if (typeof window === 'undefined') return;
  reloadOnControllerChange = true;

  const waiting = registrationRef?.waiting ?? null;
  if (waiting) {
    try {
      waiting.postMessage({ type: 'SKIP_WAITING' });
      return;
    } catch {
      // Переходим к updateSWFn / reload ниже.
    }
  }
  if (updateSWFn) {
    try {
      await updateSWFn(true);
      return;
    } catch {
      // Фолбэк ниже, если SW уже сменил контроллер.
    }
  }
  if (!reloadingForUpdate) {
    reloadingForUpdate = true;
    window.location.reload();
  }
}

export function dismissPwaNotice(): void {
  setState((prev) => ({ ...prev, dismissedNotice: true, showReadyToast: false }));
}

export function initPwa(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const onOnline = () => {
    setState((prev) => ({ ...prev, online: true }));
    void checkForAppUpdate(false);
  };
  const onOffline = () => {
    setState((prev) => ({ ...prev, online: false }));
  };
  const onVisibility = () => {
    if (!document.hidden && state.online) {
      void checkForAppUpdate(false);
    }
  };

  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  document.addEventListener('visibilitychange', onVisibility);

  if (!swSupported) {
    setState((prev) => ({ ...prev, cacheState: 'unsupported' }));
    return;
  }

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadOnControllerChange) {
      reloadOnControllerChange = false;
      if (!reloadingForUpdate) {
        reloadingForUpdate = true;
        window.location.reload();
      }
      return;
    }
    if (pendingReadyToast || state.cacheState === 'caching' || state.cacheState === 'idle') {
      void syncOfflineReadyState({ notifyToast: pendingReadyToast, isFirstInstall: false });
    }
  });

  // `virtual:pwa-register` автоматически возвращает безопасную заглушку в `vite dev` и реальную регистрацию в production build.
  updateSWFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      setState((prev) => ({
        ...prev,
        cacheState: 'update-ready',
        dismissedNotice: false,
      }));
    },
    onOfflineReady() {
      void syncOfflineReadyState({ notifyToast: true, isFirstInstall: true });
    },
    onRegisteredSW(_swUrl, registration) {
      if (registration) {
        bindRegistration(registration);
      }
    },
    onRegisterError(err) {
      if (isQuotaExceededError(err)) {
        setState((prev) => ({
          ...prev,
          cacheState: 'quota-error',
          dismissedNotice: false,
        }));
      }
    },
  });
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getSnapshot(): PwaState {
  return state;
}

export function usePwaStatus(): PwaState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
