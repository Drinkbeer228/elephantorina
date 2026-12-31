/** Загрузка данных сайта: манифест, курсы, глоссарий, таблица прежних id. Каждый файл — один раз. */
import { useCallback, useEffect, useState } from 'react';
import type { CourseOverlay, GlossaryEntry, LangManifest, Manifest, SiteCourse, SiteData, TItem } from '../content-model/siteData';
import type { Lang } from './i18n';
import { isLikelyOfflineError } from './pwaModel';

const base = () => (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');
let version = '';
let manifestPromise: Promise<Manifest> | null = null;
const cache = new Map<string, Promise<unknown>>();

export class OfflineResourceError extends Error {
  readonly offline = true;
  readonly resource: string;

  constructor(resource: string, cause?: unknown) {
    super(`${resource}: offline`);
    this.name = 'OfflineResourceError';
    this.resource = resource;
    if (cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = cause;
    }
  }
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

async function fetchJsonOnce<T>(url: string, path: string): Promise<{ data?: T; retryable?: boolean; error?: Error }> {
  try {
    const r = await fetch(url);
    if (!r.ok) {
      const retryable = !isBrowserOffline() && (r.status === 502 || r.status === 503 || r.status === 504);
      return { retryable, error: new Error(`${path}: ${r.status}`) };
    }
    const ct = r.headers.get('content-type') || '';
    if (ct.includes('text/html')) {
      return { retryable: !isBrowserOffline(), error: new Error(`${path}: ожидался JSON, но получен HTML (${ct})`) };
    }
    return { data: (await r.json()) as T };
  } catch (e) {
    const offlineNow = isBrowserOffline();
    if (isLikelyOfflineError(e, !offlineNow)) {
      return { retryable: !offlineNow, error: new OfflineResourceError(path, e) };
    }
    return { retryable: !offlineNow, error: e instanceof Error ? e : new Error(String(e)) };
  }
}

function load<T>(path: string, useVersion = true): Promise<T> {
  const url = `${base()}${path}${useVersion && version ? `?v=${version}` : ''}`;
  let p = cache.get(url) as Promise<T> | undefined;
  if (!p) {
    p = (async () => {
      const first = await fetchJsonOnce<T>(url, path);
      if (!first.error) return first.data as T;
      if (!first.retryable) throw first.error;
      await new Promise((res) => setTimeout(res, 350));
      const second = await fetchJsonOnce<T>(url, path);
      if (!second.error) return second.data as T;
      throw second.error;
    })();
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

/** Индекс английских переводов статей (для бейджа RU / EN в справочнике на любом языке). */
export const loadEnArticleIndex = async (): Promise<Record<string, string>> => {
  await loadManifest();
  return load<Record<string, string>>('content/articles-en/index.json').catch(() => ({}));
};

/** Переведённые статьи и их английские названия; для русского — пусто. */
export const loadArticleTitles = async (lang: Lang): Promise<Record<string, string>> => {
  if (lang !== 'en') return {};
  return loadEnArticleIndex();
};

async function fetchMarkdownOnce(url: string, id: string): Promise<string> {
  let r: Response;
  try {
    r = await fetch(url);
  } catch (e) {
    if (isLikelyOfflineError(e, !isBrowserOffline())) {
      throw new OfflineResourceError(id, e);
    }
    throw e instanceof Error ? e : new Error(String(e));
  }
  if (!r.ok) {
    throw new Error(`${id}: ${r.status}`);
  }
  const ct = r.headers.get('content-type') || '';
  if (ct.includes('text/html')) {
    throw new Error(`${id}: 404`);
  }
  return r.text();
}

/** Текст статьи: отдельный файл, чтобы не скачивать всю библиотеку сразу. */
export const loadArticle = async (id: string, lang: Lang = 'ru'): Promise<{ text: string; title: string | null; translated: boolean }> => {
  const m = await loadManifest();
  const en = lang === 'en' ? await load<Record<string, string>>('content/articles-en/index.json').catch(() => null) : null;
  const translated = !!en && id in en;
  const ruUrl = `${base()}content/articles/${id}.md?v=${m.version}`;
  if (translated) {
    const enUrl = `${base()}content/articles-en/${id}.md?v=${m.version}`;
    try {
      const text = await fetchMarkdownOnce(enUrl, id);
      return { text, title: en[id] || null, translated: true };
    } catch {
      // Если EN-файл недоступен (например, не попал в кеш), пробуем оригинальную русскую версию.
      const fallbackText = await fetchMarkdownOnce(ruUrl, id);
      return { text: fallbackText, title: null, translated: false };
    }
  }
  const text = await fetchMarkdownOnce(ruUrl, id);
  return { text, title: null, translated: false };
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
export const loadManifestCourses = async (): Promise<{ manifest: Manifest; courses: SiteCourse[] }> => {
  const manifest = await loadManifest();
  const courses = await Promise.all(manifest.courses.map((mc) => load<SiteCourse>(`content/courses/${mc.slug}.json`)));
  return { manifest, courses };
};
export const loadGlossary = async (): Promise<GlossaryEntry[]> => { await loadManifest(); return load<GlossaryEntry[]>('content/glossary.json'); };
export const loadIdMap = async (): Promise<SiteData['idMap']> => { await loadManifest(); return load<SiteData['idMap']>('content/id-map.json'); };

/** id заданий, которые сейчас идут в тест. Нужны, чтобы счётчики и повторение не считали скрытые задания. */
export const loadShown = async (): Promise<Set<string>> => new Set((await loadIdMap()).shown);

/** Выбирает только те slug курсов, для которых оверлей действительно заявлен в языковом манифесте. */
export const selectOverlaySlugs = (slugs: readonly string[], langManifest: LangManifest | null): string[] => {
  if (!langManifest || slugs.length === 0) return [];
  const available = new Set(langManifest.overlays);
  return slugs.filter((slug) => available.has(slug));
};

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
/** Загружает языковой манифест и оверлеи курсов единым проходом через общий кэш манифеста. */
export const loadCourseOverlays = async (
  lang: Lang,
  slugs?: readonly string[],
): Promise<{ langManifest: LangManifest | null; overlays: Record<string, CourseOverlay | null> }> => {
  if (lang === 'ru') return { langManifest: null, overlays: {} };
  const targetSlugs = slugs ?? (await loadManifest()).courses.map((c) => c.slug);
  if (targetSlugs.length === 0) return { langManifest: null, overlays: {} };
  const lm = await loadLangManifest(lang);
  if (!lm) return { langManifest: null, overlays: {} };
  const available = new Set(selectOverlaySlugs(targetSlugs, lm));
  const pairs = await Promise.all(
    targetSlugs.map(async (slug) => [
      slug,
      available.has(slug)
        ? await load<CourseOverlay>(`content/i18n/${lang}/courses/${slug}.json`).catch(() => null)
        : null,
    ] as const),
  );
  return { langManifest: lm, overlays: Object.fromEntries(pairs) };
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
  text_en?: string;
}

export interface ChangelogData {
  version: { date: string; hash: string };
  items: ChangelogEntry[];
}

function isValidChangelogData(raw: unknown): raw is ChangelogData {
  if (!raw || typeof raw !== 'object') return false;
  const d = raw as Record<string, unknown>;
  return Array.isArray(d.items) && !!d.version && typeof d.version === 'object';
}

export const loadChangelog = async (): Promise<ChangelogData | null> => {
  const url = `${base()}changelog.json`;
  const maxAttempts = isBrowserOffline() ? 1 : 2;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const r = await fetch(url, { cache: 'no-cache' });
      if (!r.ok) {
        if (attempt + 1 < maxAttempts) {
          await new Promise((res) => setTimeout(res, 250));
          continue;
        }
        return null;
      }
      const ct = r.headers.get('content-type') || '';
      if (ct.includes('text/html')) {
        if (attempt + 1 < maxAttempts) {
          await new Promise((res) => setTimeout(res, 250));
          continue;
        }
        return null;
      }
      const data: unknown = await r.json();
      if (!isValidChangelogData(data)) return null;
      return data;
    } catch {
      if (attempt + 1 < maxAttempts) {
        await new Promise((res) => setTimeout(res, 250));
        continue;
      }
      return null;
    }
  }
  return null;
};

export type Async<T> =
  | { state: 'loading' }
  | { state: 'error'; message: string; offline: boolean; retry: () => void }
  | { state: 'ready'; value: T };

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): Async<T> {
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const [s, setS] = useState<Async<T>>({ state: 'loading' });
  useEffect(() => {
    let alive = true;
    setS({ state: 'loading' });
    fn().then(
      (value) => alive && setS({ state: 'ready', value }),
      (e: unknown) => {
        if (!alive) return;
        const offline = isLikelyOfflineError(e, !isBrowserOffline());
        setS({
          state: 'error',
          message: e instanceof Error ? e.message : String(e),
          offline,
          retry,
        });
      },
    );
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);
  return s;
}
