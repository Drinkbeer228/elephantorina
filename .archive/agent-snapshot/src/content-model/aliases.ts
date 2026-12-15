/**
 * Карта постоянной совместимости id (`content/id-aliases.json`).
 * Чистые функции без доступа к диску: их используют и проверка сборки (scripts/content/check.ts), и сайт (прогресс, Болюс).
 *
 * Запись: «старый id → новый id (или несколько, или никуда)». Источник (`from`) обязан быть мёртвым: его больше нет в контенте.
 * Карта только растёт: запись нельзя удалить или перенаправить, исправление — новой записью «B → C».
 */

export const ALIASES_SCHEMA = 'slonolingo.aliases/1';

export type AliasKind = 'course' | 'unit' | 'lesson' | 'exercise' | 'term';
export type AliasType = 'rename' | 'merge' | 'split' | 'delete';
/** Что переносить из «пройден» при слиянии: full — ИЛИ по источникам; all — только если пройдены все источники; none — ничего. */
export type Carry = 'full' | 'all' | 'none';

export interface AliasEntry {
  from: string;
  to: string | string[] | null;
  kind: AliasKind;
  type: AliasType;
  carry?: Carry;
  /** Ревизия карты, в которой запись появилась (необязательна). */
  rev?: number;
  /** Только для kind=exercise: slug курса, где лежит целевое задание (сайт пишет его в `ex[id].c`). */
  course?: string;
  note?: string;
}

export interface AliasFile {
  schema: typeof ALIASES_SCHEMA;
  rev: number;
  entries: AliasEntry[];
}

export interface Resolved {
  kind: AliasKind;
  type: AliasType;
  carry: Carry;
  /** Конечные цели после сворачивания цепочек; пусто — запись удалена. */
  to: string[];
  /** Для заданий: slug курса конечной цели. */
  course?: string;
}

export interface ResolvedAliases {
  rev: number;
  byKind: Record<AliasKind, Map<string, Resolved>>;
  /** Для каждой цели — все источники, ведущие в неё (нужно для carry=all). */
  sourcesOf: Record<AliasKind, Map<string, string[]>>;
  /** slug старого курса → slug нового. */
  courseSlug: Map<string, string>;
}

export const PREFIX: Record<AliasKind, string> = { course: 'crs:', unit: 'unit:', lesson: 'lsn:', exercise: 'ex:', term: 'tm:' };
const KINDS = Object.keys(PREFIX) as AliasKind[];
const TYPES: AliasType[] = ['rename', 'merge', 'split', 'delete'];
export const slugOf = (courseId: string): string => courseId.replace(/^crs:/, '');

export const emptyAliases = (): ResolvedAliases => resolveAliases({ schema: ALIASES_SCHEMA, rev: 0, entries: [] });

const toList = (to: AliasEntry['to']): string[] => (to === null ? [] : Array.isArray(to) ? to : [to]);

/** Находит цикл среди записей; возвращает путь или null. Запись → её цели того же вида, которые сами являются источниками. */
export function findCycle(entries: readonly AliasEntry[]): string[] | null {
  const next = new Map<string, string[]>();
  for (const e of entries) next.set(`${e.kind}|${e.from}`, toList(e.to).map((t) => `${e.kind}|${t}`));
  const state = new Map<string, 1 | 2>();
  const stack: string[] = [];
  const visit = (n: string): string[] | null => {
    if (state.get(n) === 2) return null;
    if (state.get(n) === 1) return [...stack.slice(stack.indexOf(n)), n];
    state.set(n, 1);
    stack.push(n);
    for (const m of next.get(n) ?? []) {
      const c = visit(m);
      if (c) return c;
    }
    stack.pop();
    state.set(n, 2);
    return null;
  };
  for (const n of next.keys()) {
    const c = visit(n);
    if (c) return c.map((x) => x.split('|')[1]);
  }
  return null;
}

/** Сворачивает цепочки A→B→C в A→C и B→C. Бросает ошибку на цикле. */
export function resolveAliases(file: AliasFile): ResolvedAliases {
  const cycle = findCycle(file.entries);
  if (cycle) throw new Error(`цикл в карте id: ${cycle.join(' → ')}`);
  const direct: Record<AliasKind, Map<string, AliasEntry>> = { course: new Map(), unit: new Map(), lesson: new Map(), exercise: new Map(), term: new Map() };
  for (const e of file.entries) if (!direct[e.kind].has(e.from)) direct[e.kind].set(e.from, e);
  const finals = (kind: AliasKind, id: string, course?: string): { id: string; course?: string }[] => {
    const e = direct[kind].get(id);
    if (!e) return [{ id, course }];
    return toList(e.to).flatMap((t) => finals(kind, t, e.course));
  };
  const byKind: ResolvedAliases['byKind'] = { course: new Map(), unit: new Map(), lesson: new Map(), exercise: new Map(), term: new Map() };
  const sourcesOf: ResolvedAliases['sourcesOf'] = { course: new Map(), unit: new Map(), lesson: new Map(), exercise: new Map(), term: new Map() };
  const courseSlug = new Map<string, string>();
  for (const kind of KINDS) {
    for (const [from, e] of direct[kind]) {
      const fin = finals(kind, from);
      const to = [...new Set(fin.map((f) => f.id))];
      const r: Resolved = { kind, type: to.length ? e.type : 'delete', carry: e.carry ?? 'none', to, ...(kind === 'exercise' && fin[0]?.course ? { course: fin[0].course } : {}) };
      byKind[kind].set(from, r);
      for (const t of to) sourcesOf[kind].set(t, [...(sourcesOf[kind].get(t) ?? []), from]);
      if (kind === 'course' && to.length === 1) courseSlug.set(slugOf(from), slugOf(to[0]));
    }
  }
  return { rev: file.rev, byKind, sourcesOf, courseSlug };
}

/** Живой контент, с которым сверяется карта. */
export interface LiveIds {
  course: ReadonlySet<string>;
  unit: ReadonlySet<string>;
  lesson: ReadonlySet<string>;
  exercise: ReadonlySet<string>;
  /** Термины (необязательно: прежние вызовы и тесты их не задают). */
  term?: ReadonlySet<string>;
  /** id задания → slug курса, где оно лежит. */
  exerciseCourse: ReadonlyMap<string, string>;
}

const liveHas = (live: LiveIds, kind: AliasKind, id: string): boolean => (live[kind] as ReadonlySet<string> | undefined)?.has(id) ?? false;

/** Правило «только добавлять»: каждая запись прежней ревизии на месте и не изменена (кроме `note`). */
export function checkAppendOnly(prev: AliasFile, next: AliasFile): string[] {
  const out: string[] = [];
  if (next.rev < prev.rev) out.push(`ревизия карты уменьшилась: ${prev.rev} → ${next.rev}`);
  const sig = (e: AliasEntry) => JSON.stringify([e.kind, e.from, e.to, e.type, e.carry ?? null, e.course ?? null]);
  const now = new Map(next.entries.map((e) => [`${e.kind}|${e.from}`, e]));
  for (const e of prev.entries) {
    const n = now.get(`${e.kind}|${e.from}`);
    if (!n) out.push(`запись «${e.from}» удалена: карта только растёт`);
    else if (sig(n) !== sig(e)) out.push(`запись «${e.from}» изменена: исправляйте новой записью, а не правкой старой`);
  }
  const added = next.entries.length !== prev.entries.length;
  if (added && next.rev <= prev.rev) out.push(`добавлены записи, но ревизия не выросла (${prev.rev} → ${next.rev})`);
  return out;
}

/** Проверки сборки. Возвращает список ошибок (пусто — карта в порядке). */
export function validateAliases(file: AliasFile, live: LiveIds, prev?: AliasFile): string[] {
  const out: string[] = [];
  if (!file || file.schema !== ALIASES_SCHEMA) return [`id-aliases: schema должна быть «${ALIASES_SCHEMA}»`];
  if (!Number.isInteger(file.rev) || file.rev < 0) out.push('id-aliases: rev должен быть целым числом ≥ 0');
  if (!Array.isArray(file.entries)) return [...out, 'id-aliases: entries должен быть массивом'];
  const seen = new Set<string>();
  for (const e of file.entries) {
    const where = `id-aliases «${e?.from}»`;
    if (!e || typeof e.from !== 'string' || !KINDS.includes(e.kind) || !TYPES.includes(e.type)) { out.push(`${where}: нет from, kind или type, либо они неверны`); continue; }
    const p = PREFIX[e.kind];
    if (!e.from.startsWith(p)) out.push(`${where}: для kind=${e.kind} id должен начинаться с «${p}»`);
    const key = `${e.kind}|${e.from}`;
    if (seen.has(key)) out.push(`${where}: источник встречается дважды (исправление — запись «следующий → новый», а не вторая запись)`);
    seen.add(key);
    if (e.to !== null && typeof e.to !== 'string' && !(Array.isArray(e.to) && e.to.length >= 2 && e.to.every((t) => typeof t === 'string'))) out.push(`${where}: to — id, массив из ≥2 id или null`);
    if (e.type === 'delete' && e.to !== null) out.push(`${where}: delete требует to: null`);
    if (e.type !== 'delete' && e.to === null) out.push(`${where}: to: null допустим только у delete`);
    if ((e.type === 'rename' || e.type === 'merge') && Array.isArray(e.to)) out.push(`${where}: ${e.type} ведёт в один id`);
    if (e.type === 'split' && !Array.isArray(e.to)) out.push(`${where}: split ведёт в массив из ≥2 id`);
    if ((e.kind === 'course' || e.kind === 'exercise') && Array.isArray(e.to)) out.push(`${where}: курс и задание не делятся (to — один id)`);
    if (e.carry !== undefined && !['full', 'all', 'none'].includes(e.carry)) out.push(`${where}: carry — full, all или none`);
    if (e.carry === 'full' && e.type !== 'rename') out.push(`${where}: carry=full только для rename`);
    if (e.carry === 'all' && e.type !== 'merge') out.push(`${where}: carry=all только для merge`);
    if (e.rev !== undefined && (!Number.isInteger(e.rev) || e.rev > file.rev)) out.push(`${where}: rev записи больше rev карты`);
    if (liveHas(live, e.kind, e.from)) out.push(`${where}: источник ещё существует в контенте (он должен быть мёртв)`);
    for (const t of toList(e.to)) {
      if (!t.startsWith(p)) out.push(`${where}: цель «${t}» другого вида (ожидается «${p}…»)`);
      else if (!liveHas(live, e.kind, t) && !file.entries.some((x) => x.kind === e.kind && x.from === t)) out.push(`${where}: цели «${t}» нет в контенте и в карте`);
    }
    if (e.kind === 'exercise' && e.to !== null) {
      const real = typeof e.to === 'string' ? live.exerciseCourse.get(e.to) : undefined;
      if (!e.course) out.push(`${where}: у задания нужен course (slug курса цели)`);
      else if (real && real !== e.course) out.push(`${where}: course «${e.course}» не совпадает с курсом цели «${real}»`);
    }
  }
  const cycle = findCycle(file.entries);
  if (cycle) out.push(`id-aliases: цикл ${cycle.join(' → ')}`);
  if (prev) out.push(...checkAppendOnly(prev, file));
  return out;
}
