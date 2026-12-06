/** Ступени, дневная цель и неделя серии: чистые функции поверх `Progress` (хранение — в store.ts). */
import { dayKey, type Progress } from './store';

export const GOALS = [10, 20, 30] as const;
export const DEFAULT_GOAL = 10;

/** Ступени по накопленному опыту: порог входа и ключ названия в сообщениях. */
export const RANKS = [
  { at: 0, key: 'rank.0' },
  { at: 30, key: 'rank.1' },
  { at: 100, key: 'rank.2' },
  { at: 250, key: 'rank.3' },
  { at: 500, key: 'rank.4' },
  { at: 1000, key: 'rank.5' },
] as const;
export type RankKey = (typeof RANKS)[number]['key'];

export interface RankInfo { index: number; key: RankKey; from: number; to: number | null; pct: number }
export function rankOf(xp: number): RankInfo {
  let index = 0;
  RANKS.forEach((r, i) => { if (xp >= r.at) index = i; });
  const cur = RANKS[index];
  const nxt = RANKS[index + 1];
  return { index, key: cur.key, from: cur.at, to: nxt ? nxt.at : null, pct: nxt ? Math.round(((xp - cur.at) / (nxt.at - cur.at)) * 100) : 100 };
}

export const goalOf = (p: Progress): number => (GOALS as readonly number[]).includes(p.goal ?? 0) ? (p.goal as number) : DEFAULT_GOAL;
export const xpToday = (p: Progress, now = new Date()): number => p.xpByDay?.[dayKey(now)] ?? 0;

/** Семь дней текущей недели (с понедельника): был ли рабочий день, закрыт ли заморозкой, сегодня ли. */
export interface WeekDay { key: string; label: number; done: boolean; frozen: boolean; today: boolean; future: boolean }
export function weekDays(p: Progress, now = new Date()): WeekDay[] {
  const days = new Set(p.days ?? []);
  const frozen = new Set(p.frozen ?? []);
  const start = new Date(now);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const today = dayKey(now);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = dayKey(d);
    return { key, label: i, done: days.has(key), frozen: frozen.has(key), today: key === today, future: key > today };
  });
}

export interface Quest { id: 'xp' | 'answers' | 'repeat'; have: number; need: number; done: boolean; claimed: boolean }

/** Задания дня считаются по записям прогресса за сегодня; факт получения награды хранится в `questClaimed`. */
export function quests(p: Progress, now = new Date()): Quest[] {
  const today = dayKey(now);
  const sameDay = (iso: string): boolean => { const t = new Date(iso); return Number.isFinite(t.getTime()) && dayKey(t) === today; };
  const answered = Object.values(p.ex).filter((r) => sameDay(r.at));
  const goal = goalOf(p);
  const claimedSet = new Set(p.questClaimed?.[today] ?? []);
  const mk = (id: Quest['id'], have: number, need: number): Quest => ({ id, have: Math.min(have, need), need, done: have >= need, claimed: claimedSet.has(id) });
  return [
    mk('xp', xpToday(p, now), goal),
    mk('answers', answered.length, 10),
    // «Повтор»: верные ответы на вопросы, которые уже встречались раньше.
    mk('repeat', answered.filter((r) => r.last && r.n > 1).length, 3),
  ];
}

export function allQuestsBonusClaimed(p: Progress, now = new Date()): boolean {
  return (p.questClaimed?.[dayKey(now)] ?? []).includes('all');
}

/** Опыт за текущую неделю (с понедельника). */
export function weeklyXp(p: Progress, now = new Date()): number {
  const keys = new Set(weekDays(p, now).map((d) => d.key));
  return Object.entries(p.xpByDay ?? {}).reduce((s, [k, v]) => s + (keys.has(k) ? v : 0), 0);
}
