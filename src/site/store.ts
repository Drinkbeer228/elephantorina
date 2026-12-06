/**
 * Прогресс Слонолинго: хранится в localStorage этого устройства, без аккаунтов и серверов.
 * Чистые функции: состояние на входе, новое состояние на выходе.
 */
export const PROGRESS_KEY = 'slonolingo.progress.v1';
export const LEGACY_PROGRESS_KEY = 'elephantorina.progress.v2';

export interface ExRecord {
  /** Курс (slug), в котором лежит упражнение: нужен, чтобы подгрузить его при повторении. */
  c: string;
  n: number;
  ok: number;
  /** Последний ответ верный. */
  last: boolean;
  /** Коробка повторения 0–4: чем выше, тем реже повторяем. */
  box: number;
  at: string;
}
export interface LessonRecord { done: boolean; best: number; n: number; at: string }
export interface Progress {
  v: 1;
  lessons: Record<string, LessonRecord>;
  ex: Record<string, ExRecord>;
  last?: { lesson: string; course: string };
  /** Курс, который сейчас на экране «Путь». */
  course?: string;
  /** Опыт: +10 за первое прохождение урока. */
  xp?: number;
  /** Дни, в которые была работа (ГГГГ-ММ-ДД по местному времени): из них считается серия. */
  days?: string[];
  /** Прежний прогресс старого приложения уже перенесён. */
  migrated?: boolean;
}

export const emptyProgress = (): Progress => ({ v: 1, lessons: {}, ex: {} });

export function parseProgress(raw: string | null): Progress {
  if (!raw) return emptyProgress();
  try {
    const x = JSON.parse(raw);
    if (x && x.v === 1 && typeof x.lessons === 'object' && typeof x.ex === 'object') return { ...emptyProgress(), ...x };
  } catch {
    /* повреждённые данные: начинаем заново */
  }
  return emptyProgress();
}

/** Через сколько дней повторять упражнение из коробки 0–4. */
export const INTERVAL_DAYS = [0, 1, 3, 7, 21];
const DAY = 86_400_000;

export const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const withDay = (days: string[] | undefined, now: Date): string[] => {
  const k = dayKey(now);
  const list = days ?? [];
  return list.includes(k) ? list : [...list, k].slice(-400);
};

/** Серия: сколько дней подряд была работа; серия не обрывается, пока не пропущен целый вчерашний день. */
export function streak(p: Progress, now = new Date()): number {
  const days = new Set(p.days ?? []);
  const d = new Date(now);
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export const LESSON_XP = 10;
/** Надбавка за урок без единой ошибки с первого раза (только при первом прохождении). */
export const PERFECT_BONUS = 5;
export const lessonXp = (alreadyDone: boolean, perfect: boolean): number => (alreadyDone ? 0 : LESSON_XP + (perfect ? PERFECT_BONUS : 0));

export function recordAnswer(p: Progress, exId: string, course: string, ok: boolean, now = new Date()): Progress {
  const prev = p.ex[exId];
  const box = ok ? Math.min((prev?.box ?? 0) + 1, 4) : 0;
  return { ...p, days: withDay(p.days, now), ex: { ...p.ex, [exId]: { c: course, n: (prev?.n ?? 0) + 1, ok: (prev?.ok ?? 0) + (ok ? 1 : 0), last: ok, box, at: now.toISOString() } } };
}

export function completeLesson(p: Progress, lessonId: string, course: string, percent: number, now = new Date(), perfect = false): Progress {
  const prev = p.lessons[lessonId];
  return { ...p, days: withDay(p.days, now), xp: (p.xp ?? 0) + lessonXp(!!prev?.done, perfect), last: { lesson: lessonId, course }, lessons: { ...p.lessons, [lessonId]: { done: true, best: Math.max(prev?.best ?? 0, percent), n: (prev?.n ?? 0) + 1, at: now.toISOString() } } };
}

export function visitLesson(p: Progress, lessonId: string, course: string): Progress {
  return p.last?.lesson === lessonId ? p : { ...p, last: { lesson: lessonId, course } };
}

/** Упражнения, которые пора повторить: ошибочные сразу, верные — по интервалу коробки. Сначала самые давние. */
export function dueForReview(p: Progress, now = new Date()): string[] {
  const due: [string, number][] = [];
  for (const [id, r] of Object.entries(p.ex)) {
    const at = Date.parse(r.at);
    const wait = (r.last ? INTERVAL_DAYS[r.box] ?? 21 : 0) * DAY;
    if (!Number.isFinite(at)) continue;
    if (!r.last || (r.box < 4 && now.getTime() - at >= wait)) due.push([id, at]);
  }
  return due.sort((a, b) => a[1] - b[1]).map(([id]) => id);
}

/**
 * Число ошибок. Без `shown` — вся история (записи хранятся, даже если задание сейчас скрыто из теста).
 * С `shown` — только по заданиям, которые сейчас можно повторить: так счётчик совпадает со списком повторения.
 */
export const mistakeCount = (p: Progress, shown?: ReadonlySet<string>): number => Object.entries(p.ex).filter(([id, r]) => !r.last && (!shown || shown.has(id))).length;

interface LegacyProgress { questions?: Record<string, { ok: boolean; n: number; at: string }> }

/**
 * Переносит результаты старого приложения (`elephantorina.progress.v2`): ответы на вопросы по прежним id.
 * Вопросы на термины (`term:…`) и зачёты по книгам не переносятся: в новой системе другой порядок.
 */
export function migrateLegacy(p: Progress, legacyRaw: string | null, map: Record<string, string>, courseOf: Record<string, string>): { progress: Progress; moved: number; skipped: number } {
  let moved = 0;
  let skipped = 0;
  const out = { ...p, ex: { ...p.ex }, migrated: true };
  let legacy: LegacyProgress = {};
  try {
    legacy = JSON.parse(legacyRaw ?? '{}');
  } catch {
    return { progress: out, moved, skipped };
  }
  for (const [oldId, r] of Object.entries(legacy.questions ?? {})) {
    const id = map[oldId];
    if (!id || !id.startsWith('ex:') || !courseOf[id]) { skipped++; continue; }
    if (out.ex[id]) continue;
    out.ex[id] = { c: courseOf[id], n: r.n ?? 1, ok: r.ok ? 1 : 0, last: !!r.ok, box: r.ok ? 2 : 0, at: r.at ?? new Date(0).toISOString() };
    moved++;
  }
  return { progress: out, moved, skipped };
}

export function loadProgress(storage: Pick<Storage, 'getItem'> | undefined = safe()): Progress {
  try {
    return parseProgress(storage?.getItem(PROGRESS_KEY) ?? null);
  } catch {
    return emptyProgress();
  }
}
export function saveProgress(p: Progress, storage: Pick<Storage, 'setItem'> | undefined = safe()): void {
  try {
    storage?.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    /* хранилище недоступно: прогресс живёт до закрытия страницы */
  }
}
function safe(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}
