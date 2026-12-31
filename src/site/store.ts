/**
 * Прогресс Слонолинго: хранится в localStorage этого устройства, без аккаунтов и внешней синхронизации.
 * Чистые функции: состояние на входе, новое состояние на выходе.
 */
import { ALIASES } from './aliases';
import { normalizeProgress } from './progressAliases';
import type { ResolvedAliases } from '../content-model/aliases';
import {
  applyCalfVisit, defaultCalfState, normalizeCalfState,
  type CalfState,
} from './calf';
export type TrainerId =
  | 'ethogram-body-signals'
  | 'pc-rotation-safety'
  | 'coprology-diet-diagnostics';

export interface TrainerRecord {
  score: number;
  at: string;
}

export type TrainerProgressMap = Partial<Record<TrainerId, TrainerRecord>>;

export const PROGRESS_KEY = 'slonolingo.progress.v1';
export const LEGACY_PROGRESS_KEY = 'elephantorina.progress.v2';
export const TRAINER_PROGRESS_KEY = 'elephantorina.trainers.v1';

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
  /** Опыт по дням (ГГГГ-ММ-ДД): для дневной цели. */
  xpByDay?: Record<string, number>;
  /** Дневная цель в XP (по умолчанию DEFAULT_GOAL). */
  goal?: number;
  /** Заморозки серии: сколько в запасе и какие пропущенные дни ими закрыты. */
  freezes?: number;
  /** День, в который выдана последняя заморозка за семидневный рубеж: не даёт выдать вторую в тот же день. */
  freezeAt?: string;
  frozen?: string[];
  /** Полученные награды за задания дня по ключу дня ГГГГ-ММ-ДД. */
  questClaimed?: Record<string, string[]>;
  /** Открытые на пути сундуки: id разделов. */
  chests?: string[];
  /** Устаревшее поле прежнего профиля; сохраняется для обратной совместимости. */
  player?: Record<string, unknown>;
  /** Состояние слонёнка в разделе «Практика». */
  calf?: CalfState;
  /** Лучшие результаты практикумов для киперов (0–100). */
  trainers?: TrainerProgressMap;
  /** Результаты практикумов из отдельного ключа `elephantorina.trainers.v1` уже перенесены. */
  trainersMigrated?: boolean;
  /** Прежний прогресс старого приложения уже перенесён. */
  migrated?: boolean;
  /** Ревизия карты совместимости id (content/id-aliases.json), по которой прогресс нормализован последний раз. Справочное поле: нормализация идемпотентна и от него не зависит. */
  aliasRev?: number;
  /** Архив исходных записей, влитых в другие id или удалённых картой: чтобы слияние можно было пересчитать. Пишется, только если ключа ещё нет. */
  retired?: { lessons?: Record<string, LessonRecord>; ex?: Record<string, ExRecord>; chests?: string[]; bolus?: Record<string, string> };
}

export const emptyProgress = (): Progress => ({ v: 1, lessons: {}, ex: {} });

const KNOWN_TRAINER_IDS = new Set<string>([
  'ethogram-body-signals',
  'pc-rotation-safety',
  'coprology-diet-diagnostics',
]);

function normalizeTrainerRecords(raw: unknown): TrainerProgressMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: TrainerProgressMap = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!KNOWN_TRAINER_IDS.has(id) || !value || typeof value !== 'object' || Array.isArray(value)) continue;
    const rec = value as { score?: unknown; at?: unknown };
    if (typeof rec.score !== 'number' || !Number.isFinite(rec.score)) continue;
    const score = Math.max(0, Math.min(100, Math.round(rec.score)));
    const at = typeof rec.at === 'string' && rec.at.trim() ? rec.at : new Date(0).toISOString();
    out[id as TrainerId] = { score, at };
  }
  return out;
}

const isPlainRecord = (v: unknown): v is Record<string, unknown> =>
  Boolean(v) && typeof v === 'object' && !Array.isArray(v);

export function parseProgress(raw: string | null, aliases: ResolvedAliases = ALIASES): Progress {
  if (!raw) return emptyProgress();
  try {
    const x = JSON.parse(raw);
    if (x && x.v === 1 && isPlainRecord(x.lessons) && isPlainRecord(x.ex)) {
      const merged: Progress = { ...emptyProgress(), ...x };
      if (x.days !== undefined) {
        merged.days = Array.isArray(x.days) ? x.days.filter((d: unknown): d is string => typeof d === 'string') : [];
      }
      if (x.frozen !== undefined) {
        merged.frozen = Array.isArray(x.frozen) ? x.frozen.filter((d: unknown): d is string => typeof d === 'string') : [];
      }
      if (x.chests !== undefined) {
        merged.chests = Array.isArray(x.chests) ? x.chests.filter((c: unknown): c is string => typeof c === 'string') : [];
      }
      if (x.xpByDay !== undefined && !isPlainRecord(x.xpByDay)) {
        delete merged.xpByDay;
      }
      if (x.calf !== undefined) merged.calf = normalizeCalfState(x.calf);
      if (x.trainers !== undefined) {
        const norm = normalizeTrainerRecords(x.trainers);
        if (Object.keys(norm).length > 0) merged.trainers = norm;
        else delete merged.trainers;
      }
      if (x.trainersMigrated !== undefined) merged.trainersMigrated = !!x.trainersMigrated;
      return normalizeProgress(merged, aliases);
    }
  } catch {
    /* повреждённые данные: начинаем заново */
  }
  return emptyProgress();
}

/** Через сколько дней повторять упражнение из коробки 0–4. */
export const INTERVAL_DAYS = [0, 1, 3, 7, 21];
const DAY = 86_400_000;

export const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parseDay = (k: string): Date => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const gapDays = (a: string, b: string): number => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / DAY);
const addDays = (k: string, n: number): string => { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); };

/** Отмечает рабочий день. Если пропущено несколько дней, а заморозок хватает на все, пропуски закрываются заморозками. */
function touch(p: Progress, now: Date): Pick<Progress, 'days' | 'frozen' | 'freezes'> {
  const k = dayKey(now);
  const days = p.days ?? [];
  if (days.includes(k)) return { days, frozen: p.frozen, freezes: p.freezes };
  let frozen = p.frozen;
  let freezes = p.freezes ?? 0;
  const last = [...days, ...(frozen ?? [])].sort().pop();
  if (last) {
    const missed = gapDays(last, k) - 1;
    if (missed >= 1 && missed <= freezes) {
      frozen = [...(frozen ?? []), ...Array.from({ length: missed }, (_, i) => addDays(last, i + 1))].slice(-400);
      freezes -= missed;
    }
  }
  return { days: [...days, k].slice(-400), frozen, freezes };
}

/** Серия: сколько дней подряд была работа; серия не обрывается, пока не пропущен целый вчерашний день. */
export function streak(p: Progress, now = new Date()): number {
  const days = new Set(p.days ?? []);
  const frozen = new Set(p.frozen ?? []);
  const d = new Date(now);
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  for (;;) {
    const k = dayKey(d);
    if (days.has(k)) n++;
    else if (!frozen.has(k)) break;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export const LESSON_XP = 10;
export const REPEAT_XP = 5;
export const MAX_FREEZES = 2;
/** Надбавка за урок без единой ошибки с первого раза (только при первом прохождении). */
export const PERFECT_BONUS = 5;
export const REPEAT_PERFECT_BONUS = 2;
export const COMBO_BONUS = 3;
export const QUEST_XP_REWARD = 5;
export const ALL_QUESTS_BONUS_XP = 10;
export const lessonXp = (alreadyDone: boolean, perfect: boolean, comboBonus = 0): number =>
  (alreadyDone ? REPEAT_XP + (perfect ? REPEAT_PERFECT_BONUS : 0) : LESSON_XP + (perfect ? PERFECT_BONUS : 0)) + comboBonus;

function applyStreakFreezeMilestone(p: Progress, now: Date): Progress {
  const k = dayKey(now);
  const reached = streak(p, now);
  if (reached > 0 && reached % 7 === 0 && p.freezeAt !== k) {
    return { ...p, freezes: Math.min(MAX_FREEZES, (p.freezes ?? 0) + 1), freezeAt: k };
  }
  return p;
}

export function recordAnswer(
  p: Progress,
  exId: string,
  course: string,
  ok: boolean,
  now = new Date(),
  isRetry = false,
): Progress {
  const prev = p.ex[exId];
  if (isRetry) {
    // Внутриурочный повтор ошибки не стирает её из долговременного повторения Лейтнера:
    // сохраняем last: false и box: 0 (не повышаем до 1), фиксируя попытку.
    if (prev && !prev.last) {
      return {
        ...p,
        ...touch(p, now),
        ex: {
          ...p.ex,
          [exId]: { ...prev, n: prev.n + 1, ok: prev.ok + (ok ? 1 : 0), last: false, box: 0, at: now.toISOString() },
        },
      };
    }
    if (ok) {
      return {
        ...p,
        ...touch(p, now),
        ex: {
          ...p.ex,
          [exId]: { c: course, n: (prev?.n ?? 0) + 1, ok: (prev?.ok ?? 0) + 1, last: false, box: 0, at: now.toISOString() },
        },
      };
    }
  }
  const box = ok ? Math.min((prev?.box ?? 0) + 1, 4) : 0;
  return { ...p, ...touch(p, now), ex: { ...p.ex, [exId]: { c: course, n: (prev?.n ?? 0) + 1, ok: (prev?.ok ?? 0) + (ok ? 1 : 0), last: ok, box, at: now.toISOString() } } };
}

export const LESSON_PASS_PCT = 40;

export function completeLesson(p: Progress, lessonId: string, course: string, percent: number, now = new Date(), perfect = false, comboBonus = 0): Progress {
  const prev = p.lessons[lessonId];
  const passed = percent >= LESSON_PASS_PCT;
  const gain = passed ? lessonXp(!!prev?.done, perfect, comboBonus) : 0;
  const t = touch(p, now);
  const k = dayKey(now);
  const prevBest = prev?.best ?? 0;
  const out: Progress = {
    ...p, ...t,
    xp: (p.xp ?? 0) + gain,
    xpByDay: { ...(p.xpByDay ?? {}), [k]: (p.xpByDay?.[k] ?? 0) + gain },
    last: { lesson: lessonId, course },
    lessons: {
      ...p.lessons,
      [lessonId]: {
        done: !!prev?.done || passed,
        best: passed ? Math.max(prevBest, percent) : prevBest,
        n: (prev?.n ?? 0) + 1,
        at: now.toISOString(),
      },
    },
  };
  return applyStreakFreezeMilestone(out, now);
}

/** Завершает быструю тренировку ошибок/повторения: даёт честный XP и обновляет серию дня. */
export function completeReviewSession(p: Progress, okCount: number, total: number, now = new Date(), comboBonus = 0): { progress: Progress; gained: number } {
  const gained = total > 0 ? Math.max(REPEAT_XP, okCount * 2) + (okCount === total ? 3 : 0) + comboBonus : 0;
  const t = touch(p, now);
  const k = dayKey(now);
  const out: Progress = applyStreakFreezeMilestone({
    ...p, ...t,
    xp: (p.xp ?? 0) + gained,
    xpByDay: { ...(p.xpByDay ?? {}), [k]: (p.xpByDay?.[k] ?? 0) + gained },
  }, now);
  return { progress: out, gained };
}

/** Выдаёт награды за выполненные задания дня (не чаще одного раза на каждое задание за сутки). */
export function claimQuestRewards(
  p: Progress,
  completedIds: readonly ('xp' | 'answers' | 'repeat')[],
  now = new Date(),
): { progress: Progress; xp: number; freezes: number; claimedIds: string[] } {
  const k = dayKey(now);
  const existing = new Set(p.questClaimed?.[k] ?? []);
  const newlyClaimed: string[] = [];
  let xp = 0;
  let freezes = 0;
  for (const id of completedIds) {
    if (!existing.has(id)) {
      existing.add(id);
      newlyClaimed.push(id);
      xp += QUEST_XP_REWARD;
    }
  }
  const allThreeDone = completedIds.includes('xp') && completedIds.includes('answers') && completedIds.includes('repeat');
  if (allThreeDone && !existing.has('all')) {
    existing.add('all');
    newlyClaimed.push('all');
    if ((p.freezes ?? 0) < MAX_FREEZES) freezes += 1;
    else xp += ALL_QUESTS_BONUS_XP;
  }
  if (!newlyClaimed.length) return { progress: p, xp: 0, freezes: 0, claimedIds: [] };
  const prunedClaimed = Object.fromEntries(
    Object.entries({ ...(p.questClaimed ?? {}), [k]: [...existing] })
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14),
  );
  return {
    progress: {
      ...p,
      xp: (p.xp ?? 0) + xp,
      xpByDay: xp > 0 ? { ...(p.xpByDay ?? {}), [k]: (p.xpByDay?.[k] ?? 0) + xp } : p.xpByDay,
      freezes: Math.min(MAX_FREEZES, (p.freezes ?? 0) + freezes),
      questClaimed: prunedClaimed,
    },
    xp,
    freezes,
    claimedIds: newlyClaimed,
  };
}

export const CHEST_XP = 5;

/** Завершает сценку в уголке слонёнка: спокойно обновляет фазу взросления и счётчик фактов (без XP и серий). */
export function completeCalfVisit(p: Progress): { progress: Progress; shownFactIndex: number } {
  const cur = p.calf ? normalizeCalfState(p.calf) : defaultCalfState();
  const { state: nextCalf, shownFactIndex } = applyCalfVisit(cur);
  return {
    progress: { ...p, calf: nextCalf },
    shownFactIndex,
  };
}
/** Сундук на пути: опыт выдаётся один раз. Серию не продлевает — это награда, а не занятие. */
export function openChest(p: Progress, unitId: string, now = new Date()): Progress {
  if (p.chests?.includes(unitId)) return p;
  const k = dayKey(now);
  return {
    ...p,
    chests: [...(p.chests ?? []), unitId],
    xp: (p.xp ?? 0) + CHEST_XP,
    xpByDay: { ...(p.xpByDay ?? {}), [k]: (p.xpByDay?.[k] ?? 0) + CHEST_XP },
  };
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

/** Подготовленные статьи библиотеки открыты сразу без прохождения разделов. */
export function articleOpen(_section: { lessons: string[] } | undefined, _p: Progress): boolean {
  return true;
}

/** Сохраняет результат практикума киперов, не перезаписывая более высокий лучший результат. */
export function recordTrainerScore(p: Progress, trainerId: TrainerId, score: number, now = new Date()): Progress {
  const cleanScore = Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 0;
  const prev = p.trainers?.[trainerId];
  const best = prev ? Math.max(prev.score, cleanScore) : cleanScore;
  const at = prev && prev.score > cleanScore ? prev.at : now.toISOString();
  return {
    ...p,
    trainers: {
      ...(p.trainers ?? {}),
      [trainerId]: { score: best, at },
    },
  };
}

/**
 * Переносит результаты практикумов из прежнего ключа `elephantorina.trainers.v1`
 * в единое хранилище `slonolingo.progress.v1`, сохраняя лучший балл (`Math.max`).
 */
export function migrateTrainerProgress(
  p: Progress,
  legacyRaw: string | null,
): { progress: Progress; moved: number } {
  let parsedLegacy: unknown = null;
  if (legacyRaw) {
    try {
      parsedLegacy = JSON.parse(legacyRaw);
    } catch {
      parsedLegacy = null;
    }
  }
  const legacy = normalizeTrainerRecords(parsedLegacy);
  const existing = normalizeTrainerRecords(p.trainers);
  const merged: TrainerProgressMap = { ...existing };
  let moved = 0;
  for (const [id, rec] of Object.entries(legacy) as [TrainerId, TrainerRecord][]) {
    const cur = merged[id];
    if (!cur || rec.score > cur.score) {
      merged[id] = rec;
      moved++;
    }
  }
  const hasAny = Object.keys(merged).length > 0;
  const next: Progress = {
    ...p,
    ...(hasAny ? { trainers: merged } : {}),
    trainersMigrated: true,
  };
  if (!hasAny) delete next.trainers;
  return { progress: next, moved };
}

/** Чистое состояние прогресса после осознанного сброса (флаги миграций уже выставлены). */
export const createResetProgress = (): Progress => ({
  v: 1,
  lessons: {},
  ex: {},
  migrated: true,
  trainersMigrated: true,
});

/** Удаляет прежний ключ практикумов при полном сбросе прогресса, чтобы старые записи не перенеслись повторно. */
export function clearLegacyTrainerProgress(storage: Pick<Storage, 'removeItem'> | undefined = safe()): void {
  try {
    storage?.removeItem(TRAINER_PROGRESS_KEY);
  } catch {
    /* хранилище недоступно */
  }
}

/**
 * Удаляет все устаревшие ключи прогресса (`elephantorina.progress.v2` и `elephantorina.trainers.v1`)
 * при полном сбросе, чтобы миграция никогда не воскресила сброшенные данные.
 */
export function clearAllLegacyProgress(storage: Pick<Storage, 'removeItem'> | undefined = safe()): void {
  try {
    storage?.removeItem(LEGACY_PROGRESS_KEY);
  } catch {
    /* хранилище недоступно */
  }
  clearLegacyTrainerProgress(storage);
}

export function loadProgress(
  storage: (Pick<Storage, 'getItem'> & Partial<Pick<Storage, 'setItem'>>) | undefined = safe(),
): Progress {
  try {
    const p = parseProgress(storage?.getItem(PROGRESS_KEY) ?? null);
    if (!p.trainersMigrated) {
      const legacyRaw = storage?.getItem(TRAINER_PROGRESS_KEY) ?? null;
      if (legacyRaw !== null) {
        const { progress: migrated } = migrateTrainerProgress(p, legacyRaw);
        if (storage?.setItem) {
          saveProgress(migrated, { setItem: storage.setItem.bind(storage) });
        }
        return migrated;
      }
    }
    return p;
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
