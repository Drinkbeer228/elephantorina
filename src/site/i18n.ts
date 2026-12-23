/** Язык интерфейса: словари, подстановки, множественные числа, переключатель. */
import { useSyncExternalStore } from 'react';
import { en } from './messages.en';
import { ru, type Key } from './messages.ru';

export type Lang = 'ru' | 'en';
export const LANGS: Lang[] = ['ru', 'en'];
export const LANG_KEY = 'slonolingo.lang';
export type { Key };

const dicts = { ru, en } as const;

/** Язык по умолчанию: сохранённый выбор, затем `?lang=`, затем язык браузера (русский — ru, остальные — en). */
export function detectLang(storage: Pick<Storage, 'getItem'> | undefined, search: string, navLang: string | undefined): Lang {
  const q = new URLSearchParams(search).get('lang');
  if (q === 'ru' || q === 'en') return q;
  try {
    const s = storage?.getItem(LANG_KEY);
    if (s === 'ru' || s === 'en') return s;
  } catch {
    /* хранилище недоступно */
  }
  return (navLang ?? 'ru').toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

function safeStorage(): Storage | undefined {
  try { return typeof localStorage === 'undefined' ? undefined : localStorage; } catch { return undefined; }
}

let lang: Lang = typeof window === 'undefined' ? 'ru' : detectLang(safeStorage(), window.location.search, navigator.language);
const subs = new Set<() => void>();
const apply = () => { if (typeof document !== 'undefined') document.documentElement.lang = lang; };
apply();

export const getLang = (): Lang => lang;
export function setLang(l: Lang): void {
  if (l === lang) return;
  lang = l;
  try { safeStorage()?.setItem(LANG_KEY, l); } catch { /* ничего */ }
  apply();
  subs.forEach((s) => s());
}
export const useLang = (): Lang => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, getLang, getLang);

type Params = Record<string, string | number>;
const fill = (s: string, p?: Params) => (p ? s.replace(/\{(\w+)\}/g, (_, k: string) => String(p[k] ?? `{${k}}`)) : s);

export function translate(l: Lang, key: Key, params?: Params): string {
  const m = dicts[l][key] ?? ru[key];
  return typeof m === 'string' ? fill(m, params) : key;
}

/** Множественное число: форма берётся по правилам языка (в русском one/few/many, в английском one/other). */
export function translatePlural(l: Lang, key: Key, n: number, params?: Params): string {
  const m = dicts[l][key] ?? ru[key];
  if (typeof m === 'string') return fill(m, { n, ...params });
  const cat = new Intl.PluralRules(l).select(n) as 'one' | 'few' | 'many' | 'other';
  const f = (m as Record<string, string>)[cat] ?? (m as Record<string, string>).other ?? (m as Record<string, string>).many ?? '';
  return fill(f, { n, ...params });
}

/** Подпись и функции перевода для компонентов: `const { t, tp } = useT()`. */
export function useT() {
  const l = useLang();
  return { lang: l, t: (k: Key, p?: Params) => translate(l, k, p), tp: (k: Key, n: number, p?: Params) => translatePlural(l, k, n, p) };
}
