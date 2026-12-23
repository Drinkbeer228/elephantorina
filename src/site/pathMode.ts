/** Переключатель режима экрана «Путь»: классический вертикальный список или интерактивная карта мира. */
import { useSyncExternalStore } from 'react';

export type PathMode = 'classic' | 'world-map';
export const PATH_MODE_KEY = 'slonolingo.pathMode.v1';
export const DEFAULT_PATH_MODE: PathMode = 'classic';

export function readPathMode(storage: Pick<Storage, 'getItem'> | undefined): PathMode {
  try {
    const raw = storage?.getItem(PATH_MODE_KEY);
    if (raw === 'classic' || raw === 'world-map') return raw;
  } catch {
    /* хранилище недоступно */
  }
  return DEFAULT_PATH_MODE;
}

export function writePathMode(mode: PathMode, storage: Pick<Storage, 'setItem'> | undefined): void {
  try {
    storage?.setItem(PATH_MODE_KEY, mode);
  } catch {
    /* хранилище недоступно */
  }
}

const getStorage = (): Storage | undefined => {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

let currentMode: PathMode = readPathMode(getStorage());
const subs = new Set<() => void>();

export const getPathMode = (): PathMode => currentMode;

export function setPathMode(mode: PathMode): void {
  if (currentMode === mode) {
    writePathMode(mode, getStorage());
    return;
  }
  currentMode = mode;
  writePathMode(mode, getStorage());
  subs.forEach((fn) => fn());
}

/** Синхронизирует модуль с localStorage (удобно в тестах или после внешнего обновления). */
export function syncPathModeFromStorage(storage: Pick<Storage, 'getItem'> | undefined = getStorage()): PathMode {
  currentMode = readPathMode(storage);
  subs.forEach((fn) => fn());
  return currentMode;
}

export const usePathMode = (): PathMode =>
  useSyncExternalStore(
    (fn) => {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
    getPathMode,
  );
