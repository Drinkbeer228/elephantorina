/** Чистая логика уроков: порядок вариантов, вопросы на термины, разбор адреса. */
import type { Exercise, Term } from '../content-model/types';

export const REVIEW_PREFIX = 'review:';

/**
 * Все опубликованные уроки курса открыты сразу; `next` указывает на первый
 * непройденный урок для автопрокрутки и подсветки текущего шага.
 */
export function unlockedLessons(course: { units: { lessons: { id: string }[] }[] }, isDone: (lessonId: string) => boolean): { open: Set<string>; next: string | undefined } {
  const open = new Set<string>();
  let next: string | undefined;
  for (const l of course.units.flatMap((u) => u.lessons)) {
    open.add(l.id);
    if (!isDone(l.id) && next === undefined) next = l.id;
  }
  return { open, next };
}

/**
 * Находит id следующего активного урока основного пути (исключая необязательные
 * повторения раздела и сундуки, которые не блокируют продвижение).
 */
export function getCurrentLessonId(
  nodes: readonly { id: string; kind: 'lesson' | 'review' | 'chest'; done: boolean; locked: boolean }[],
): string | undefined {
  return nodes.find((n) => n.kind === 'lesson' && !n.done && !n.locked)?.id;
}

/** Все существующие опубликованные разделы курса открыты сразу. */
export function unitReached(course: { units: { id: string; lessons: { id: string }[] }[] }, unitId: string, _isDone: (lessonId: string) => boolean): boolean {
  return !!course.units.find((u) => u.id === unitId)?.lessons.length;
}

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Порядок показа вариантов: перемешан по id упражнения и номеру попытки; одинаков при каждой перерисовке. */
export function optionOrder(id: string, n: number, attempt: number): number[] {
  const idx = Array.from({ length: n }, (_, i) => i);
  return idx.map((i) => [i, hash(`${id}#${attempt}#${i}`)] as const).sort((a, b) => a[1] - b[1]).map(([i]) => i);
}

/** Порядок шагов: перед каждым заданием — ещё не показанные карточки до нужной ему; остаток карточек — в конце. */
export function interleave<C, E extends { id: string }>(cards: C[], exercises: E[], cardOf: Record<string, number>): ({ card: C } | { exercise: E })[] {
  const out: ({ card: C } | { exercise: E })[] = [];
  let shown = 0;
  const upTo = (n: number) => { for (; shown <= n && shown < cards.length; shown++) out.push({ card: cards[shown]! }); };
  for (const e of exercises) { upTo(cardOf[e.id] ?? cards.length - 1); out.push({ exercise: e }); }
  upTo(cards.length - 1);
  return out;
}

/**
 * Задания для «Повторения раздела»: только из пройденных уроков, чтобы не спрашивать то, чего пользователь ещё не изучал.
 * Набор меняется каждый день.
 */
export function reviewPool<E extends { id: string }>(unit: { lessons: { id: string; exercises: E[] }[] }, isDone: (lessonId: string) => boolean, day: string, size: number): E[] {
  const all = unit.lessons.filter((l) => isDone(l.id)).flatMap((l) => l.exercises);
  return [...all].sort((a, b) => hash(`${a.id}${day}`) - hash(`${b.id}${day}`)).slice(0, size);
}

export interface Choice { id: string; prompt: string; options: string[]; answer: number; explanation: string; notes: (string | null)[]; termId?: string }

/** Вопросы «Что означает …?» из терминов: верное определение и три чужих того же курса (или того же урока). */
export function termQuestions(terms: Term[], pool: Term[], prompt: (term: string) => string = (t) => `Что означает «${t}»?`): Choice[] {
  const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const out: Choice[] = [];
  for (const t of terms) {
    const other = pool.filter((x) => norm(x.term) !== norm(t.term) && x.definition !== t.definition);
    const dist = other.map((x) => x.definition).filter((d, i, a) => a.indexOf(d) === i).sort((a, b) => hash(t.id + a) - hash(t.id + b)).slice(0, 3);
    if (dist.length < 2) continue;
    const at = hash(t.id) % (dist.length + 1);
    const options = [...dist];
    options.splice(at, 0, t.definition);
    out.push({ id: `term:${t.id}`, prompt: prompt(t.term), options, answer: at, explanation: '', notes: options.map(() => null), termId: t.id });
  }
  return out;
}

export interface TermPair { id: string; term: string; definition: string }

/** Разбивает термины урока на раунды по 3–4 пары (для «Найди пары» на мобильном экране). */
export function termPairRounds(terms: readonly TermPair[], maxPerRound = 4): TermPair[][] {
  if (terms.length < 2) return [];
  const rounds: TermPair[][] = [];
  for (let i = 0; i < terms.length; i += maxPerRound) {
    const chunk = terms.slice(i, i + maxPerRound);
    if (chunk.length === 1 && rounds.length) {
      const prev = rounds[rounds.length - 1]!;
      rounds[rounds.length - 1] = prev.slice(0, -1);
      rounds.push([...prev.slice(-1), chunk[0]!]);
    } else {
      rounds.push(chunk);
    }
  }
  return rounds.filter((r) => r.length >= 2);
}

export function toChoice(e: Exercise): Choice | null {
  if (e.type !== 'single_choice') return null;
  return { id: e.id, prompt: e.prompt, options: e.options, answer: e.correct_index, explanation: e.explanation, notes: e.option_notes ?? e.options.map(() => null) };
}

export type Route =
  | { page: 'home' }
  | { page: 'settings' }
  | { page: 'course'; slug: string; unit?: string }
  | { page: 'guide'; course: string; unit: string }
  | { page: 'lesson'; id: string; course: string }
  | { page: 'library'; source?: string; all?: boolean }
  | { page: 'article'; id: string }
  | { page: 'glossary' }
  | { page: 'review' }
  | { page: 'review-session' }
  | { page: 'about' }
  | { page: 'demo-sort' }
  | { page: 'book'; id: string };

const BOOK_ID = /^[a-z]+\/[a-z0-9-]+$/;

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, '') || '/';
  const [path = '/', query = ''] = raw.split('?');
  const q = new URLSearchParams(query);
  const seg = path.split('/').filter(Boolean).map((s) => { try { return decodeURIComponent(s); } catch { return s; } });
  const rest = (from: number) => seg.slice(from).join('/');
  switch (seg[0]) {
    case 'settings':
    case 'profile':
      return { page: 'settings' };
    case 'course': return seg[1] ? { page: 'course', slug: seg[1], ...(q.get('unit') ? { unit: q.get('unit')! } : {}) } : { page: 'home' };
    case 'guide': return seg[1] && seg[2] ? { page: 'guide', course: seg[1], unit: seg.slice(2).join('/') } : { page: 'home' };
    case 'lesson': return seg[1] && seg[2] ? { page: 'lesson', course: seg[1], id: seg.slice(2).join('/') } : { page: 'home' };
    case 'library': if (seg[1] === 'book' && BOOK_ID.test(rest(2))) return { page: 'article', id: rest(2) };
      return { page: 'library', ...(q.get('s') ? { source: q.get('s')! } : {}), ...(q.has('all') ? { all: true } : {}) };
    case 'glossary': return { page: 'glossary' };
    case 'review': return seg[1] === 'session' ? { page: 'review-session' } : { page: 'review' };
    case 'quests': case 'league': return { page: 'home' };
    case 'about': return { page: 'about' };
    case 'demo': return seg[1] === 'sort' ? { page: 'demo-sort' } : { page: 'home' };
    // Прежние адреса старого приложения: книга, тест по книге, термины книги.
    case 'book': case 'terms': return BOOK_ID.test(rest(1)) ? { page: 'book', id: rest(1) } : { page: 'home' };
    case 'test': return seg[1] === 'book' && BOOK_ID.test(rest(2)) ? { page: 'book', id: rest(2) } : { page: 'review' };
    default: return { page: 'home' };
  }
}

export const enc = (s: string) => s.split('/').map(encodeURIComponent).join('/');
export const href = {
  home: '#/',
  settings: '#/settings',
  course: (slug: string, unit?: string) => `#/course/${slug}${unit ? `?unit=${encodeURIComponent(unit)}` : ''}`,
  guide: (course: string, unit: string) => `#/guide/${course}/${enc(unit)}`,
  lesson: (course: string, id: string) => `#/lesson/${course}/${enc(id)}`,
  library: (source?: string) => `#/library${source ? `?s=${encodeURIComponent(source)}` : ''}`,
  allSources: '#/library?all=1',
  glossary: '#/glossary',
  book: (id: string) => `#/library/book/${id}`,
  review: '#/review',
  reviewSession: '#/review/session',
  quests: '#/quests',
  league: '#/league',
  about: '#/about',
  demoSort: '#/demo/sort',
};

/** Старые адреса вида `?book=<id>` и `?course=&lesson=` превращаются в адрес нового сайта. */
export function legacySearchToHash(search: string): string | null {
  const q = new URLSearchParams(search);
  const book = q.get('book');
  if (book && BOOK_ID.test(book)) return `#/book/${book}`;
  if (q.get('course') || q.get('lesson')) return '#/';
  return null;
}

/** Склонение: plural(5, 'урок', 'урока', 'уроков'). */
export function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

/** Включён ли dev-флаг вида `?flag=1` (доступен строго в dev-режиме сборки). */
export function isDevToolEnabled(flag: string, isDev: boolean, searchAndHash: string): boolean {
  if (!isDev) return false;
  const escaped = flag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`[?&]${escaped}=1(?:[&#]|$)`).test(searchAndHash);
}
