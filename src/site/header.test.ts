import test from 'node:test';
import assert from 'node:assert/strict';
import { COURSE_COLORS, courseColor, courseProgress, unitColor, unitProgress } from './header';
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
  assert.equal(courseColor(0), courseColor(COURSE_COLORS.length));
  assert.equal(courseColor(-3), courseColor(3));
});

test('golden: цвета девяти этапов курса «Слоноведение»', () => {
  const golden = [
    '#2bb673', '#1d9bf0', '#a259e6', '#00a896', '#ea7a1a',
    '#e85d99', '#5c7cfa', '#e55b48', '#86961a',
  ];
  assert.deepEqual(COURSE_COLORS, golden);
  assert.deepEqual(golden.map((_, ui) => unitColor(0, ui)), golden);
});

test('unitColor эквивалентен courseColor для индексов курсов и этапов 0..8', () => {
  for (let idx = 0; idx <= 8; idx++) {
    for (let ui = 0; ui <= 8; ui++) {
      assert.equal(unitColor(idx, ui), courseColor(idx + ui), `idx=${idx} ui=${ui}`);
    }
  }
});

test('unitColor использует цвета первого курса, если курс не найден', () => {
  for (let ui = 0; ui <= 8; ui++) assert.equal(unitColor(-1, ui), unitColor(0, ui));
});
