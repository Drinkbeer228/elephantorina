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

import { quests, weeklyXp } from './gamify';
import { recordAnswer } from './store';

test('задания дня: опыт, ответы и повторы считаются за сегодня', () => {
  const now = new Date(2026, 0, 7, 12);
  let p = completeLesson(emptyProgress(), 'lsn:a', 'c', 100, now);
  assert.deepEqual(quests(p, now).map((q) => [q.id, q.done]), [['xp', true], ['answers', false], ['repeat', false]]);
  for (let i = 0; i < 10; i++) p = recordAnswer(p, `ex:${i}`, 'c', true, now);
  assert.equal(quests(p, now)[1].done, true);
  for (let i = 0; i < 3; i++) p = recordAnswer(p, `ex:${i}`, 'c', true, now); // повторно
  assert.equal(quests(p, now)[2].done, true);
  assert.equal(quests(p, new Date(2026, 0, 8))[1].have, 0, 'на следующий день счётчики с нуля');
});

test('опыт недели считается с понедельника', () => {
  const wed = new Date(2026, 0, 7, 12);
  let p = completeLesson(emptyProgress(), 'lsn:a', 'c', 100, new Date(2026, 0, 4, 12)); // воскресенье прошлой недели
  p = completeLesson(p, 'lsn:b', 'c', 100, wed);
  assert.equal(weeklyXp(p, wed), 10);
});
