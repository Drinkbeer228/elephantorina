/** Загрузка данных сайта: манифест, курсы, глоссарий, таблица прежних id. Каждый файл — один раз. */
import { useEffect, useState } from 'react';
import type { GlossaryEntry, Manifest, SiteCourse, SiteData } from '../content-model/siteData';

const base = () => import.meta.env.BASE_URL.replace(/\/?$/, '/');
let version = '';
const cache = new Map<string, Promise<unknown>>();

function load<T>(path: string): Promise<T> {
  const url = `${base()}${path}${version ? `?v=${version}` : ''}`;
  let p = cache.get(url) as Promise<T> | undefined;
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${path}: ${r.status}`);
      return r.json() as Promise<T>;
    });
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}

export const loadManifest = async (): Promise<Manifest> => {
  const m = await load<Manifest>('content/manifest.json');
  version = m.version;
  return m;
};
export const loadCourse = async (slug: string): Promise<SiteCourse> => { await loadManifest(); return load<SiteCourse>(`content/courses/${slug}.json`); };
export const loadGlossary = async (): Promise<GlossaryEntry[]> => { await loadManifest(); return load<GlossaryEntry[]>('content/glossary.json'); };
export const loadIdMap = async (): Promise<SiteData['idMap']> => { await loadManifest(); return load<SiteData['idMap']>('content/id-map.json'); };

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
