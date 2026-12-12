/**
 * Чистая логика раздела «Слонёнок» (тамагочи): потребности, убыль со временем,
 * фазы роста, рационы, факт-карточки и стрик дней ухода.
 */

export type CalfSceneKind = 'feed' | 'wash' | 'play';
export type CalfFeedId = 'acacia' | 'banana' | 'sugarcane' | 'bamboo';

export interface CalfState {
  hunger: number;
  cleanliness: number;
  mood: number;
  careCount: number;
  /** Дни ухода (ГГГГ-ММ-ДД по местному времени). */
  careDays: string[];
  /** ISO-метка времени последнего расчёта убыли потребностей. */
  lastDecayAt: string;
  /** Индекс следующей факт-карточки. */
  factIndex: number;
}

export const CALF_MIN_STAT = 0;
export const CALF_MAX_STAT = 100;
export const CALF_INITIAL_STAT = 70;
/** Скорость убыли каждой потребности: 1.25 балла в час (~30 за сутки). */
export const CALF_DECAY_PER_HOUR = 1.25;
export const CALF_WASH_GAIN = 30;
export const CALF_PLAY_GAIN = 30;

export const CALF_FEEDS: readonly { id: CalfFeedId; gain: number; titleKey: `calf.feed.${CalfFeedId}`; descKey: `calf.feed.${CalfFeedId}.desc` }[] = [
  { id: 'acacia', gain: 20, titleKey: 'calf.feed.acacia', descKey: 'calf.feed.acacia.desc' },
  { id: 'banana', gain: 25, titleKey: 'calf.feed.banana', descKey: 'calf.feed.banana.desc' },
  { id: 'sugarcane', gain: 30, titleKey: 'calf.feed.sugarcane', descKey: 'calf.feed.sugarcane.desc' },
  { id: 'bamboo', gain: 35, titleKey: 'calf.feed.bamboo', descKey: 'calf.feed.bamboo.desc' },
] as const;

export const CALF_PHASES = [
  { at: 0, key: 'calf.phase.0' },
  { at: 3, key: 'calf.phase.1' },
  { at: 8, key: 'calf.phase.2' },
  { at: 15, key: 'calf.phase.3' },
] as const;
export type CalfPhaseKey = (typeof CALF_PHASES)[number]['key'];

export const CALF_FACT_KEYS = [
  'calf.fact.0',
  'calf.fact.1',
  'calf.fact.2',
  'calf.fact.3',
  'calf.fact.4',
  'calf.fact.5',
] as const;
export type CalfFactKey = (typeof CALF_FACT_KEYS)[number];

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

const clampStat = (v: unknown, fallback = CALF_INITIAL_STAT): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(CALF_MIN_STAT, Math.min(CALF_MAX_STAT, Math.round(v)));
};

export function localDayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function defaultCalfState(now = new Date()): CalfState {
  return {
    hunger: CALF_INITIAL_STAT,
    cleanliness: CALF_INITIAL_STAT,
    mood: CALF_INITIAL_STAT,
    careCount: 0,
    careDays: [],
    lastDecayAt: now.toISOString(),
    factIndex: 0,
  };
}

/** Мягко нормализует сохранённое состояние слонёнка при загрузке (graceful migration). */
export function normalizeCalfState(raw: unknown, now = new Date()): CalfState {
  if (!raw || typeof raw !== 'object') return defaultCalfState(now);
  const r = raw as Record<string, unknown>;
  const careCount = typeof r.careCount === 'number' && Number.isFinite(r.careCount) && r.careCount >= 0 ? Math.floor(r.careCount) : 0;
  const careDays = Array.isArray(r.careDays)
    ? [...new Set(r.careDays.filter((x): x is string => typeof x === 'string' && DAY_RE.test(x)))].sort().slice(-400)
    : [];
  const parsedDecay = typeof r.lastDecayAt === 'string' ? Date.parse(r.lastDecayAt) : NaN;
  const lastDecayAt = Number.isFinite(parsedDecay) ? new Date(parsedDecay).toISOString() : now.toISOString();
  const factRaw = typeof r.factIndex === 'number' && Number.isFinite(r.factIndex) && r.factIndex >= 0 ? Math.floor(r.factIndex) : 0;
  return {
    hunger: clampStat(r.hunger),
    cleanliness: clampStat(r.cleanliness),
    mood: clampStat(r.mood),
    careCount,
    careDays,
    lastDecayAt,
    factIndex: factRaw % CALF_FACT_KEYS.length,
  };
}

/** Уменьшает потребности пропорционально времени отсутствия. Ничего не блокирует. */
export function decayCalf(state: CalfState, now = new Date()): CalfState {
  const lastMs = Date.parse(state.lastDecayAt);
  if (!Number.isFinite(lastMs)) return { ...state, lastDecayAt: now.toISOString() };
  const elapsed = now.getTime() - lastMs;
  if (elapsed <= 0) return state;
  const drop = Math.floor((elapsed / HOUR_MS) * CALF_DECAY_PER_HOUR);
  if (drop <= 0) return state;
  const consumedMs = Math.floor((drop / CALF_DECAY_PER_HOUR) * HOUR_MS);
  const nextAt = new Date(Math.min(now.getTime(), lastMs + consumedMs)).toISOString();
  return {
    ...state,
    hunger: clampStat(state.hunger - drop, 0),
    cleanliness: clampStat(state.cleanliness - drop, 0),
    mood: clampStat(state.mood - drop, 0),
    lastDecayAt: nextAt,
  };
}

export interface CalfPhaseInfo {
  index: number;
  key: CalfPhaseKey;
  from: number;
  to: number | null;
  pct: number;
}

export function calfPhase(careCount: number): CalfPhaseInfo {
  let index = 0;
  CALF_PHASES.forEach((p, i) => {
    if (careCount >= p.at) index = i;
  });
  const cur = CALF_PHASES[index]!;
  const nxt = CALF_PHASES[index + 1];
  const pct = nxt ? Math.min(100, Math.round(((careCount - cur.at) / (nxt.at - cur.at)) * 100)) : 100;
  return { index, key: cur.key, from: cur.at, to: nxt ? nxt.at : null, pct };
}

/** Стрик дней ухода подряд (не обрывается, пока не пропущен целый вчерашний день). */
export function calfStreak(state: Pick<CalfState, 'careDays'>, now = new Date()): number {
  const days = new Set(state.careDays);
  const d = new Date(now);
  if (!days.has(localDayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(localDayKey(d))) {
    n++;
    d.setTime(d.getTime() - DAY_MS);
  }
  return n;
}

/** Слонёнок грустный, если любая из потребностей упала до нуля. */
export function isCalfSad(state: Pick<CalfState, 'hunger' | 'cleanliness' | 'mood'>): boolean {
  return state.hunger <= 0 || state.cleanliness <= 0 || state.mood <= 0;
}

/** Возвращает рацион по id или первый по умолчанию. */
export function getCalfFeed(id?: CalfFeedId) {
  return CALF_FEEDS.find((f) => f.id === id) ?? CALF_FEEDS[0]!;
}

/** Применяет завершение сценки к состоянию слонёнка и возвращает индекс показанной факт-карточки. */
export function applyCalfCare(
  rawState: CalfState,
  scene: CalfSceneKind,
  feedId?: CalfFeedId,
  now = new Date(),
): { state: CalfState; shownFactIndex: number } {
  const decayed = decayCalf(rawState, now);
  const k = localDayKey(now);
  const careDays = decayed.careDays.includes(k) ? decayed.careDays : [...decayed.careDays, k].slice(-400);
  const shownFactIndex = decayed.factIndex % CALF_FACT_KEYS.length;
  const nextFactIndex = (shownFactIndex + 1) % CALF_FACT_KEYS.length;

  let { hunger, cleanliness, mood } = decayed;
  if (scene === 'feed') hunger = clampStat(hunger + getCalfFeed(feedId).gain);
  else if (scene === 'wash') cleanliness = clampStat(cleanliness + CALF_WASH_GAIN);
  else mood = clampStat(mood + CALF_PLAY_GAIN);

  return {
    state: {
      hunger,
      cleanliness,
      mood,
      careCount: decayed.careCount + 1,
      careDays,
      lastDecayAt: now.toISOString(),
      factIndex: nextFactIndex,
    },
    shownFactIndex,
  };
}
