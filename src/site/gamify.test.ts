import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_GOAL, goalOf, rankOf, weekDays, xpToday } from './gamify';
import { completeLesson, emptyProgress } from './store';

test('ступень по опыту: границы и прогресс до следующей', () => {
  assert.equal(rankOf(0).index, 0);
  assert.equal(rankOf(29).index, 0);
  assert.equal(rankOf(30).index, 1);
  assert.equal(rankOf(15).pct, 50);
  const top = rankOf(5000);
  assert.equal(top.index, 5);
  assert.equal(top.to, null);
  assert.equal(top.pct, 100);
});

test('дневная цель: по умолчанию 10, неизвестное значение заменяется', () => {
  assert.equal(goalOf(emptyProgress()), DEFAULT_GOAL);
  assert.equal(goalOf({ ...emptyProgress(), goal: 20 }), 20);
  assert.equal(goalOf({ ...emptyProgress(), goal: 7 }), DEFAULT_GOAL);
});

test('неделя с понедельника: отмечены рабочие дни и сегодня', () => {
  const wed = new Date(2026, 0, 7, 12); // среда
  const p = completeLesson(emptyProgress(), 'lsn:a', 'c', 100, wed);
  const w = weekDays(p, wed);
  assert.equal(w.length, 7);
  assert.equal(w[2].today, true);
  assert.equal(w[2].done, true);
  assert.equal(w[0].done, false);
  assert.equal(w[3].future, true);
  assert.equal(xpToday(p, wed), 10);
});
