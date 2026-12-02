/** Тема оформления: как в системе, тёмная или светлая. Хранится в браузере, применяется атрибутом на <html>. */
import { useSyncExternalStore } from 'react';

export type Theme = 'auto' | 'dark' | 'light';
export const THEME_KEY = 'slonolingo.theme';
export const THEMES: Theme[] = ['auto', 'dark', 'light'];

export function readTheme(storage: Pick<Storage, 'getItem'> | undefined): Theme {
  try {
    const t = storage?.getItem(THEME_KEY);
    if (t === 'dark' || t === 'light' || t === 'auto') return t;
  } catch {
    /* хранилище недоступно */
  }
  return 'auto';
}
const store = (): Storage | undefined => { try { return typeof localStorage === 'undefined' ? undefined : localStorage; } catch { return undefined; } };

let theme: Theme = readTheme(store());
const subs = new Set<() => void>();
const apply = () => { if (typeof document !== 'undefined') document.documentElement.dataset.theme = theme; };
apply();

export const getTheme = (): Theme => theme;
export function setTheme(t: Theme): void {
  theme = t;
  try { store()?.setItem(THEME_KEY, t); } catch { /* ничего */ }
  apply();
  subs.forEach((s) => s());
}
export const useTheme = (): Theme => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, getTheme);
