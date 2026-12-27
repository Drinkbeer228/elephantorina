/** Тема оформления: по умолчанию светлая; тёмная и «как в системе» включаются в настройках или кнопкой в меню. */
import { useSyncExternalStore } from 'react';

export type Theme = 'auto' | 'dark' | 'light';
export const THEME_KEY = 'slonolingo.theme';
export const THEMES: Theme[] = ['light', 'dark', 'auto'];
export const DEFAULT_THEME: Theme = 'light';

export function readTheme(storage: Pick<Storage, 'getItem'> | undefined): Theme {
  try {
    const t = storage?.getItem(THEME_KEY);
    if (t === 'dark' || t === 'light' || t === 'auto') return t;
  } catch {
    /* хранилище недоступно */
  }
  return DEFAULT_THEME;
}
const store = (): Storage | undefined => { try { return typeof localStorage === 'undefined' ? undefined : localStorage; } catch { return undefined; } };

/** В текущем спринте фиксируем базовый дневной режим (light); тёмные токены и API сохранены. */
export const DAY_ONLY_THEME = true;

let theme: Theme = DAY_ONLY_THEME ? DEFAULT_THEME : readTheme(store());
const subs = new Set<() => void>();
const apply = () => {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = DAY_ONLY_THEME ? DEFAULT_THEME : theme;
  }
};
apply();

export const getTheme = (): Theme => (DAY_ONLY_THEME ? DEFAULT_THEME : theme);
export function setTheme(t: Theme): void {
  theme = DAY_ONLY_THEME ? DEFAULT_THEME : t;
  if (!DAY_ONLY_THEME) {
    try { store()?.setItem(THEME_KEY, t); } catch { /* ничего */ }
  }
  apply();
  subs.forEach((s) => s());
}
export const useTheme = (): Theme => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, getTheme);
