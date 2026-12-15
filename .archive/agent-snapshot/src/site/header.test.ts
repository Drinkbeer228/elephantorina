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

const LEGACY_COLORS = ['#2bb673', '#1d9bf0', '#a259e6', '#00a896', '#ea7a1a', '#e85d99', '#5c7cfa', '#e55b48'];

test('палитра: первые 8 цветов не сдвинулись, девятый добавлен в конец', () => {
  assert.deepEqual([...COURSE_COLORS].slice(0, 8), LEGACY_COLORS);
  assert.equal(COURSE_COLORS.length, 9);
  assert.equal(COURSE_COLORS[8], '#86961a');
  assert.equal(new Set(COURSE_COLORS).size, 9);
});

test('golden: цвета девяти этапов курса «Слоноведение» (courseIdx = 0)', () => {
  const golden = [
    '#2bb673', '#1d9bf0', '#a259e6', '#00a896', '#ea7a1a',
    '#e85d99', '#5c7cfa', '#e55b48', '#86961a',
  ];
  assert.deepEqual(golden.map((_, ui) => unitColor(0, ui)), golden);
  assert.equal(new Set(golden.map((_, ui) => unitColor(0, ui))).size, 9);
});

test('unitColor(idx, ui) === courseColor(idx + ui) для idx, ui = 0..8', () => {
  for (let idx = 0; idx <= 8; idx++) {
    for (let ui = 0; ui <= 8; ui++) {
      assert.equal(unitColor(idx, ui), courseColor(idx + ui), `idx=${idx} ui=${ui}`);
    }
  }
});

test('unitColor: курс не найден в манифесте (индекс -1) ведёт себя как первый курс', () => {
  for (let ui = 0; ui <= 8; ui++) assert.equal(unitColor(-1, ui), unitColor(0, ui));
});
