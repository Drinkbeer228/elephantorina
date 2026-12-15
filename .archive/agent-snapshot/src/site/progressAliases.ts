/**
 * Нормализация прогресса по карте совместимости id (content/id-aliases.json).
 * Чистые функции: прогресс и карта на входе, новый прогресс на выходе. Вызывается из parseProgress при каждой загрузке.
 *
 * Гарантии:
 *  - идемпотентность: источник удаляется в той же операции, где его данные вливаются в цель, поэтому norm(norm(p)) = norm(p);
 *  - монотонность: n, ok, best, done, at только растут, «пройден» не пропадает;
 *  - опыт, серия, заморозки и награды заданий дня (xp, xpByDay, days, frozen, freezes, freezeAt, questClaimed) не трогаются никогда;
 *  - id, которых нет в карте, не трогаются (защита от потери данных при ошибке в карте);
 *  - исходные записи уходят в `retired` (пишутся, только если там ещё нет такого ключа), чтобы слияние можно было пересчитать.
 */
import type { Carry, Resolved, ResolvedAliases } from '../content-model/aliases';
import type { ExRecord, LessonRecord, Progress } from './store';

type Retired = NonNullable<Progress['retired']>;

const REVIEW = 'review:';
const isEmpty = (a: ResolvedAliases): boolean => Object.values(a.byKind).every((m) => m.size === 0);
const time = (s: string): number => { const t = Date.parse(s); return Number.isFinite(t) ? t : -Infinity; };
const laterAt = (a: string, b: string): string => (time(b) > time(a) || (time(a) === -Infinity && time(b) === -Infinity && b > a) ? b : a);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

interface Hit { key: string; rec: LessonRecord; carry: Carry }

/** Куда ведёт ключ записи об уроке: обычный урок или `review:<раздел>`. */
function lessonAlias(key: string, al: ResolvedAliases): { to: string[]; carry: Carry } | undefined {
  if (key.startsWith(REVIEW)) {
    const r = al.byKind.unit.get(key.slice(REVIEW.length));
    return r && { to: r.to.map((t) => REVIEW + t), carry: r.carry };
  }
  const r = al.byKind.lesson.get(key);
  return r && { to: r.to, carry: r.carry };
}

/** Все источники цели (для carry=all): ключи в том же виде, что и в `lessons`. */
function lessonSources(target: string, al: ResolvedAliases): string[] {
  return target.startsWith(REVIEW)
    ? (al.sourcesOf.unit.get(target.slice(REVIEW.length)) ?? []).map((s) => REVIEW + s)
    : al.sourcesOf.lesson.get(target) ?? [];
}

function foldLessons(lessons: Record<string, LessonRecord>, al: ResolvedAliases, retired: Retired): Record<string, LessonRecord> {
  const out: Record<string, LessonRecord> = { ...lessons };
  const pending = new Map<string, Hit[]>();
  for (const [key, rec] of Object.entries(lessons)) {
    const a = lessonAlias(key, al);
    if (!a) continue;
    delete out[key];
    const merged = retired.lessons?.[key];
    if (!merged) (retired.lessons ??= {})[key] = rec;
    else if (same(merged, rec)) continue; // этот источник уже влит раньше (например, вкладка со старой версией записала его заново)
    for (const t of a.to) pending.set(t, [...(pending.get(t) ?? []), { key, rec, carry: a.carry }]);
  }
  for (const [t, hits] of pending) {
    const cur = out[t];
    const doneSrc = (src: string): boolean => hits.some((h) => h.key === src && h.rec.done) || !!retired.lessons?.[src]?.done;
    const allDone = lessonSources(t, al).every(doneSrc);
    const carried = hits.filter((h) => h.rec.done && (h.carry === 'full' || (h.carry === 'all' && allDone)));
    out[t] = {
      done: !!cur?.done || carried.length > 0,
      best: Math.max(cur?.best ?? 0, ...carried.map((h) => h.rec.best)),
      n: (cur?.n ?? 0) + hits.reduce((s, h) => s + h.rec.n, 0),
      at: [cur?.at, ...hits.map((h) => h.rec.at)].filter((x): x is string => typeof x === 'string').reduce(laterAt, ''),
    };
  }
  return out;
}

function foldEx(ex: Record<string, ExRecord>, al: ResolvedAliases, retired: Retired): Record<string, ExRecord> {
  const out: Record<string, ExRecord> = { ...ex };
  const pending = new Map<string, { rec: ExRecord; course?: string }[]>();
  for (const [id, rec] of Object.entries(ex)) {
    const r: Resolved | undefined = al.byKind.exercise.get(id);
    if (!r) {
      const nc = al.courseSlug.get(rec.c);
      if (nc) out[id] = { ...rec, c: nc };
      continue;
    }
    delete out[id];
    const merged = retired.ex?.[id];
    if (!merged) (retired.ex ??= {})[id] = rec;
    else if (same(merged, rec)) continue;
    for (const t of r.to) pending.set(t, [...(pending.get(t) ?? []), { rec, course: r.course }]);
  }
  for (const [t, hits] of pending) {
    const all = [...(out[t] ? [out[t]] : []), ...hits.map((h) => h.rec)];
    const latest = Math.max(...all.map((r) => time(r.at)));
    const tied = all.filter((r) => time(r.at) === latest);
    const pick = tied.reduce((a, b) => (b.box < a.box ? b : a));
    out[t] = {
      c: hits.find((h) => h.course)?.course ?? out[t]?.c ?? pick.c,
      n: all.reduce((s, r) => s + r.n, 0),
      ok: all.reduce((s, r) => s + r.ok, 0),
      last: tied.every((r) => r.last),
      box: pick.box,
      at: all.map((r) => r.at).reduce(laterAt, ''),
    };
  }
  return out;
}

function foldChests(chests: string[], al: ResolvedAliases, retired: Retired): string[] {
  const out: string[] = [];
  const add = (id: string) => { if (!out.includes(id)) out.push(id); };
  for (const id of chests) {
    const r = al.byKind.unit.get(id);
    if (!r) { add(id); continue; }
    if (!(retired.chests ?? []).includes(id)) retired.chests = [...(retired.chests ?? []), id];
    r.to.forEach(add);
  }
  return out;
}

export function normalizeProgress(p: Progress, al: ResolvedAliases): Progress {
  if (isEmpty(al)) return p;
  const retired: Retired = { ...(p.retired?.lessons ? { lessons: { ...p.retired.lessons } } : {}), ...(p.retired?.ex ? { ex: { ...p.retired.ex } } : {}), ...(p.retired?.chests ? { chests: [...p.retired.chests] } : {}), ...(p.retired?.bolus ? { bolus: { ...p.retired.bolus } } : {}) };
  const { last, ...rest } = p;
  const out: Progress = { ...rest, lessons: foldLessons(p.lessons, al, retired), ex: foldEx(p.ex, al, retired), aliasRev: al.rev };
  if (p.chests) out.chests = foldChests(p.chests, al, retired);
  if (p.course) out.course = al.courseSlug.get(p.course) ?? p.course;
  if (last) {
    const lr = al.byKind.lesson.get(last.lesson);
    const lesson = lr ? (lr.to.length === 1 ? lr.to[0] : undefined) : last.lesson;
    if (lesson) out.last = { lesson, course: al.courseSlug.get(last.course) ?? last.course };
  }
  if (Object.keys(retired).length) out.retired = retired;
  return out;
}

/** Якоря Болюса (slug курса → id узла): ключ и значение прогоняются через карту. Ключ источника удаляется. */
export function normalizeBolusAnchors(anchors: Record<string, string>, al: ResolvedAliases): { anchors: Record<string, string>; retired: Record<string, string> } {
  if (isEmpty(al)) return { anchors, retired: {} };
  const mapValue = (v: string): string => {
    if (v.startsWith(REVIEW) || v.startsWith('chest:')) {
      const pre = v.startsWith(REVIEW) ? REVIEW : 'chest:';
      const r = al.byKind.unit.get(v.slice(pre.length));
      return r && r.to.length === 1 ? pre + r.to[0] : v;
    }
    const r = al.byKind.lesson.get(v);
    return r && r.to.length === 1 ? r.to[0] : v;
  };
  const out: Record<string, string> = {};
  const retired: Record<string, string> = {};
  for (const [slug, v] of Object.entries(anchors)) {
    const target = al.courseSlug.get(slug);
    if (target === undefined) { out[slug] = mapValue(v); continue; }
    retired[slug] = v;
    if (!(target in anchors) && !(target in out)) out[target] = mapValue(v);
  }
  return { anchors: out, retired };
}
