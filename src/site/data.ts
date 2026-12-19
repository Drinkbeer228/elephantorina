/** Загрузка данных сайта: манифест, курсы, глоссарий, таблица прежних id. Каждый файл — один раз. */
import { useEffect, useState } from 'react';
import type { CourseOverlay, GlossaryEntry, LangManifest, Manifest, SiteCourse, SiteData, TItem } from '../content-model/siteData';
import type { Lang } from './i18n';

const base = () => import.meta.env.BASE_URL.replace(/\/?$/, '/');
let version = '';
let manifestPromise: Promise<Manifest> | null = null;
const cache = new Map<string, Promise<unknown>>();

function load<T>(path: string, useVersion = true): Promise<T> {
  const url = `${base()}${path}${useVersion && version ? `?v=${version}` : ''}`;
  let p = cache.get(url) as Promise<T> | undefined;
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${path}: ${r.status}`);
      const ct = r.headers.get('content-type') || '';
      if (ct.includes('text/html')) throw new Error(`${path}: ожидался JSON, но получен HTML (${ct})`);
      return r.json() as Promise<T>;
    });
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

/** Переведённые статьи и их английские названия; для русского — пусто. */
export const loadArticleTitles = async (lang: Lang): Promise<Record<string, string>> => {
  if (lang !== 'en') return {};
  await loadManifest();
  return load<Record<string, string>>('content/articles-en/index.json').catch(() => ({}));
};

/** Текст статьи: отдельный файл, чтобы не скачивать всю библиотеку сразу. */
export const loadArticle = async (id: string, lang: Lang = 'ru'): Promise<{ text: string; title: string | null; translated: boolean }> => {
  const m = await loadManifest();
  const en = lang === 'en' ? await load<Record<string, string>>('content/articles-en/index.json').catch(() => null) : null;
  const translated = !!en && id in en;
  const r = await fetch(`${base()}content/${translated ? 'articles-en' : 'articles'}/${id}.md?v=${m.version}`);
  if (!r.ok) throw new Error(`${id}: ${r.status}`);
  return { text: await r.text(), title: translated ? en[id] || null : null, translated };
};
export const loadManifest = (): Promise<Manifest> => {
  if (!manifestPromise) {
    manifestPromise = load<Manifest>('content/manifest.json', false).then((m) => {
      version = m.version;
      return m;
    });
    manifestPromise.catch(() => { manifestPromise = null; });
  }
  return manifestPromise;
};
export const loadCourse = async (slug: string): Promise<SiteCourse> => { await loadManifest(); return load<SiteCourse>(`content/courses/${slug}.json`); };
export const loadGlossary = async (): Promise<GlossaryEntry[]> => { await loadManifest(); return load<GlossaryEntry[]>('content/glossary.json'); };
export const loadIdMap = async (): Promise<SiteData['idMap']> => { await loadManifest(); return load<SiteData['idMap']>('content/id-map.json'); };

/** id заданий, которые сейчас идут в тест. Нужны, чтобы счётчики и повторение не считали скрытые задания. */
export const loadShown = async (): Promise<Set<string>> => new Set((await loadIdMap()).shown);

/** Переводы: манифест языка и наложения курсов. Для русского — ничего (оригинал). Файлы запрашиваются, только если они есть. */
export const loadLangManifest = async (lang: Lang): Promise<LangManifest | null> => {
  if (lang === 'ru') return null;
  await loadManifest();
  return load<LangManifest>(`content/i18n/${lang}/manifest.json`).catch(() => null);
};
export const loadLangCourse = async (lang: Lang, slug: string): Promise<CourseOverlay | null> => {
  const lm = await loadLangManifest(lang);
  if (!lm || !lm.overlays.includes(slug)) return null;
  return load<CourseOverlay>(`content/i18n/${lang}/courses/${slug}.json`).catch(() => null);
};
export const loadLangGlossary = async (lang: Lang): Promise<Record<string, TItem<{ term: string; definition: string }>> | null> => {
  if (lang === 'ru') return null;
  await loadManifest();
  return load<Record<string, TItem<{ term: string; definition: string }>>>(`content/i18n/${lang}/glossary.json`).catch(() => null);
};

export type ChangelogType = 'feat' | 'fix' | 'content' | 'design';

export interface ChangelogEntry {
  date: string;
  hash: string;
  type: ChangelogType;
  scope?: string | null;
  text: string;
}

export interface ChangelogData {
  version: { date: string; hash: string };
  items: ChangelogEntry[];
}

export const loadChangelog = (): Promise<ChangelogData | null> =>
  load<ChangelogData>('changelog.json').catch(() => null);

export type Async<T> = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; value: T };

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): Async<T> {
  const [s, setS] = useState<Async<T>>({ state: 'loading' });
  useEffect(() => {
    let alive = true;
    setS({ state: 'loading' });
    fn().then((value) => alive && setS({ state: 'ready', value }), (e: unknown) => alive && setS({ state: 'error', message: e instanceof Error ? e.message : String(e) }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return s;
}
