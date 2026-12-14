/**
 * Маршруты в hash, чтобы GitHub Pages не требовал 404-обходов.
 * Входящие ссылки из библиотеки: `?book=<id>`; старые ссылки на уроки: `?course=&lesson=`.
 */
import { useEffect, useState } from 'react';
import { getTrainer, type TrainerId } from '../practice/trainers';

export type Mode = 'practice' | 'exam';

export type Route =
  | { kind: 'home'; station?: true }
  | { kind: 'book'; id: string }
  | { kind: 'terms'; id: string }
  | { kind: 'test'; scope: 'book'; id: string; mode: Mode }
  | { kind: 'test'; scope: 'mix'; discipline: string | null; mode: Mode }
  | { kind: 'test'; scope: 'mistakes'; mode: Mode }
  | { kind: 'practice'; id?: TrainerId; station?: true }
  | { kind: 'station'; id?: TrainerId }
  | { kind: 'list' };

const BOOK_ID = /^[a-z]+\/[a-z0-9-]+$/;

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, '') || '/';
  const [path = '/', query = ''] = raw.split('?');
  const params = new URLSearchParams(query);
  const mode: Mode = params.get('mode') === 'exam' ? 'exam' : 'practice';
  const station = params.get('mode') === 'station';
  const seg = path.split('/').filter(Boolean);
  const rest = (from: number) => seg.slice(from).join('/');

  if (seg[0] === 'book' && BOOK_ID.test(rest(1))) return { kind: 'book', id: rest(1) };
  if (seg[0] === 'terms' && BOOK_ID.test(rest(1))) return { kind: 'terms', id: rest(1) };
  if (seg[0] === 'test' && seg[1] === 'book' && BOOK_ID.test(rest(2))) return { kind: 'test', scope: 'book', id: rest(2), mode };
  if (seg[0] === 'test' && seg[1] === 'mix') return { kind: 'test', scope: 'mix', discipline: params.get('d'), mode };
  if (seg[0] === 'test' && seg[1] === 'mistakes') return { kind: 'test', scope: 'mistakes', mode };
  if (seg[0] === 'station') {
    const trainer = getTrainer(seg[1]);
    return trainer ? { kind: 'station', id: trainer.id } : { kind: 'station' };
  }
  if (seg[0] === 'practice') {
    const trainer = getTrainer(seg[1]);
    return {
      kind: 'practice',
      ...(trainer ? { id: trainer.id } : {}),
      ...(station ? { station: true as const } : {}),
    };
  }
  if (seg[0] === 'list') return { kind: 'list' };
  return station ? { kind: 'home', station: true } : { kind: 'home' };
}

export function href(r: Route): string {
  switch (r.kind) {
    case 'home':
      return r.station ? '#/?mode=station' : '#/';
    case 'book':
      return `#/book/${r.id}`;
    case 'terms':
      return `#/terms/${r.id}`;
    case 'station':
      return r.id ? `#/station/${r.id}` : '#/station';
    case 'practice': {
      const base = r.id ? `#/practice/${r.id}` : '#/practice';
      return r.station ? `${base}?mode=station` : base;
    }
    case 'list':
      return '#/list';
    case 'test': {
      const m = r.mode === 'exam' ? 'mode=exam' : '';
      if (r.scope === 'book') return `#/test/book/${r.id}${m ? '?' + m : ''}`;
      if (r.scope === 'mistakes') return `#/test/mistakes${m ? '?' + m : ''}`;
      const q = [r.discipline ? `d=${encodeURIComponent(r.discipline)}` : '', m].filter(Boolean).join('&');
      return `#/test/mix${q ? '?' + q : ''}`;
    }
  }
}

export function isStationMode(route: Route, search = ''): boolean {
  if (route.kind === 'station') return true;
  if ((route.kind === 'practice' || route.kind === 'home') && route.station) return true;
  return new URLSearchParams(search).get('mode') === 'station';
}

/**
 * Разбирает входящие параметры поиска. Возвращает hash, на который нужно перейти, или null.
 * `lessonToBook` переводит старый id урока в книгу.
 */
export function incomingHash(search: string, lessonToBook: (lesson: string | null) => string | null): string | null {
  const p = new URLSearchParams(search);
  const station = p.get('mode') === 'station';
  const trainerId = p.get('trainer') ?? p.get('practice');
  if (trainerId !== null) {
    const trainer = getTrainer(trainerId);
    return href({
      kind: 'practice',
      ...(trainer ? { id: trainer.id } : {}),
      ...(station ? { station: true as const } : {}),
    });
  }
  const book = p.get('book');
  if (book && BOOK_ID.test(book)) return href({ kind: 'book', id: book });
  const legacy = lessonToBook(p.get('lesson'));
  if (legacy) return href({ kind: 'book', id: legacy });
  if (p.has('book') || p.has('lesson') || p.has('course')) return href(station ? { kind: 'home', station: true } : { kind: 'home' });
  return null;
}

export function navigate(r: Route): void {
  window.location.hash = href(r);
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
