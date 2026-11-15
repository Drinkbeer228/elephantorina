/**
 * Сводка для формуляра станции: ключ `ers_progress_v1:elephantorina`, схема `ers.progress/1`
 * (research-station: docs/station/CONTRACT.md, §2). Только id книги, статус, дата и лучший процент зачёта.
 * Пишет только этот модуль; собственный прогресс (`elephantorina.progress.v2`) остаётся источником правды.
 */
import type { Progress } from '../test/progress';
import {
  loadTrainerRecords,
  STATION_PROGRESS_KEY as TRAINER_STATION_KEY,
  toStationTrainerItems,
  type StationScenarioItem,
} from '../practice/trainers';

export const STATION_PROGRESS_KEY = TRAINER_STATION_KEY;
const MAX_ITEMS = 500;

export interface StationItem { kind: 'quiz'; status: 'started' | 'done'; at: string; score?: number; ref: { book: string } }
export type AnyStationItem = StationItem | StationScenarioItem;
export interface StationSummary { schema: 'ers.progress/1'; module: 'elephantorina'; updatedAt: string; items: Record<string, AnyStationItem> }

/** Книга — один элемент: «done», когда зачёт сдан; «started» после любой попытки. */
export function toStationSummary(p: Progress, now = new Date().toISOString()): StationSummary {
  const items: Record<string, AnyStationItem> = {};
  const topics = Object.entries(p.topics)
    .sort((a, b) => (a[1].at < b[1].at ? 1 : -1))
    .slice(0, MAX_ITEMS);
  for (const [book, t] of topics) {
    const item: StationItem = { kind: 'quiz', status: t.passed ? 'done' : 'started', at: t.at, ref: { book } };
    if (t.attempts > 0) item.score = t.best;
    items[book] = item;
  }
  const updatedAt = topics.length ? topics[0][1].at : now;
  return { schema: 'ers.progress/1', module: 'elephantorina', updatedAt, items };
}

export function writeStationSummary(
  p: Progress,
  storage?: Pick<Storage, 'setItem'> & Partial<Pick<Storage, 'getItem'>>,
): void {
  try {
    const s = storage ?? (typeof localStorage === 'undefined' ? undefined : localStorage);
    const summary = toStationSummary(p);
    if (s && typeof s.getItem === 'function') {
      const preserved: Record<string, StationScenarioItem> = {};
      try {
        const raw = s.getItem(STATION_PROGRESS_KEY);
        if (raw) {
          const prev = JSON.parse(raw) as { items?: Record<string, unknown> };
          if (prev?.items && typeof prev.items === 'object') {
            for (const [k, v] of Object.entries(prev.items)) {
              if (v && typeof v === 'object' && (v as { kind?: unknown }).kind === 'scenario') {
                preserved[k] = v as StationScenarioItem;
              }
            }
          }
        }
      } catch {
        /* повреждённый JSON игнорируем */
      }
      const fromTrainers = toStationTrainerItems(loadTrainerRecords({ getItem: s.getItem.bind(s) }));
      const mergedScenarios = { ...preserved, ...fromTrainers };
      const scenarioDates = Object.values(mergedScenarios).map((x) => x.at).filter(Boolean);
      for (const d of scenarioDates) {
        if (d > summary.updatedAt) summary.updatedAt = d;
      }
      summary.items = { ...summary.items, ...mergedScenarios };
    }
    s?.setItem(STATION_PROGRESS_KEY, JSON.stringify(summary));
  } catch {
    /* нет места или память закрыта — станция просто не увидит сводку */
  }
}
