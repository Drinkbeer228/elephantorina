import test from 'node:test';
import assert from 'node:assert/strict';
import { courseColor, courseProgress, unitProgress } from './header';
import { emptyProgress } from './store';

test('courseProgress считает пройденные уроки и процент', () => {
  const p = emptyProgress();
  p.lessons['l1'] = { done: true, best: 100, n: 1, at: '2026-01-01T00:00:00Z' };
  p.lessons['l2'] = { done: true, best: 80, n: 1, at: '2026-01-01T00:00:00Z' };

  assert.deepEqual(
    courseProgress({ lessons: 4, lesson_ids: ['l1', 'l2', 'l3', 'l4'] }, p),
    { done: 2, total: 4, pct: 50 },
  );

  assert.deepEqual(
    courseProgress({ lessons: 0, lesson_ids: [] }, p),
    { done: 0, total: 0, pct: 0 },
  );
});

test('unitProgress учитывает открытые уроки и завершённость раздела', () => {
  const p = emptyProgress();
  p.lessons['u1-1'] = { done: true, best: 100, n: 1, at: '2026-01-01T00:00:00Z' };
  const open = new Set(['u1-1', 'u1-2']);

  assert.deepEqual(
    unitProgress({ lessons: [{ id: 'u1-1' }, { id: 'u1-2' }] as never }, p, open),
    { done: 1, total: 2, pct: 50, unlocked: true, completed: false },
  );

  assert.deepEqual(
    unitProgress({ lessons: [{ id: 'u2-1' }, { id: 'u2-2' }] as never }, p, open),
    { done: 0, total: 2, pct: 0, unlocked: false, completed: false },
  );

  p.lessons['u1-2'] = { done: true, best: 90, n: 1, at: '2026-01-01T00:00:00Z' };
  assert.deepEqual(
    unitProgress({ lessons: [{ id: 'u1-1' }, { id: 'u1-2' }] as never }, p, open),
    { done: 2, total: 2, pct: 100, unlocked: true, completed: true },
  );
});

test('courseColor циклически возвращает цвет без выхода за границы массива', () => {
  assert.equal(courseColor(0), courseColor(8));
  assert.equal(courseColor(-3), courseColor(3));
});
