/**
 * Чистая логика спокойного уголка наблюдения за азиатским слонёнком:
 * фазы взросления, существующие рационы сценок и циклирование факт-карточек.
 * Без убывающих шкал, штрафов, серий и XP.
 */

export type CalfSceneKind = 'feed' | 'wash' | 'play';
export type CalfFeedId = 'acacia' | 'banana' | 'sugarcane' | 'bamboo';

export interface CalfState {
  /** Суммарное число завершённых сценок наблюдения (определяет фазу взросления). */
  careCount: number;
  /** Индекс следующей факт-карточки. */
  factIndex: number;
}

export const CALF_FEEDS: readonly { id: CalfFeedId; titleKey: `calf.feed.${CalfFeedId}`; descKey: `calf.feed.${CalfFeedId}.desc` }[] = [
  { id: 'acacia', titleKey: 'calf.feed.acacia', descKey: 'calf.feed.acacia.desc' },
  { id: 'banana', titleKey: 'calf.feed.banana', descKey: 'calf.feed.banana.desc' },
  { id: 'sugarcane', titleKey: 'calf.feed.sugarcane', descKey: 'calf.feed.sugarcane.desc' },
  { id: 'bamboo', titleKey: 'calf.feed.bamboo', descKey: 'calf.feed.bamboo.desc' },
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

export function defaultCalfState(): CalfState {
  return {
    careCount: 0,
    factIndex: 0,
  };
}

/**
 * Мягко нормализует сохранённое состояние слонёнка при загрузке (graceful migration).
 * Прежние поля тамагочи (hunger/cleanliness/mood/careDays/lastDecayAt) безопасно отбрасываются,
 * а накопленный прогресс взросления (careCount) и индекс факта сохраняются.
 */
export function normalizeCalfState(raw: unknown): CalfState {
  if (!raw || typeof raw !== 'object') return defaultCalfState();
  const r = raw as Record<string, unknown>;
  const careCount = typeof r.careCount === 'number' && Number.isFinite(r.careCount) && r.careCount >= 0 ? Math.floor(r.careCount) : 0;
  const factRaw = typeof r.factIndex === 'number' && Number.isFinite(r.factIndex) && r.factIndex >= 0 ? Math.floor(r.factIndex) : 0;
  return {
    careCount,
    factIndex: factRaw % CALF_FACT_KEYS.length,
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

/** Возвращает рацион по id или первый по умолчанию. */
export function getCalfFeed(id?: CalfFeedId) {
  return CALF_FEEDS.find((f) => f.id === id) ?? CALF_FEEDS[0]!;
}

/** Фиксирует завершение сценки наблюдения: плавно продвигает взросление и выдаёт следующую факт-карточку. */
export function applyCalfVisit(rawState: CalfState): { state: CalfState; shownFactIndex: number } {
  const cur = normalizeCalfState(rawState);
  const shownFactIndex = cur.factIndex % CALF_FACT_KEYS.length;
  const nextFactIndex = (shownFactIndex + 1) % CALF_FACT_KEYS.length;
  return {
    state: {
      careCount: cur.careCount + 1,
      factIndex: nextFactIndex,
    },
    shownFactIndex,
  };
}
