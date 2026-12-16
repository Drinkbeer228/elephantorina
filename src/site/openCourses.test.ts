import test from 'node:test';
import assert from 'node:assert/strict';
import { openCourses } from './header';
import { emptyProgress, type Progress } from './store';

type C = Parameters<typeof openCourses>[0][number];

const course = (slug: string, ids: string[]): C => ({ slug, lessons: ids.length, lesson_ids: ids });
const A = course('a', ['a1', 'a2', 'a3']);
const B = course('b', ['b1', 'b2']);
const D = course('d', ['d1', 'd2']);
const courses = [A, B, D];

function done(...ids: string[]): Progress {
  const p = emptyProgress();
  for (const id of ids) p.lessons[id] = { done: true, best: 100, n: 1, at: '2026-01-01T00:00:00Z' };
  return p;
}
const open = (p: Progress) => [...openCourses(courses, p)].sort();

test('openCourses: без прогресса открыты все опубликованные курсы', () => {
  assert.deepEqual(open(emptyProgress()), ['a', 'b', 'd']);
});

test('openCourses: при частичном, полном или стороннем прогрессе все опубликованные курсы остаются открытыми', () => {
  assert.deepEqual(open(done('a1')), ['a', 'b', 'd']);
  assert.deepEqual(open(done('a1', 'a3')), ['a', 'b', 'd']);
  assert.deepEqual(open(done('b1')), ['a', 'b', 'd']);
  assert.deepEqual(open(done('a1', 'a2', 'a3', 'b1', 'b2')), ['a', 'b', 'd']);
  assert.deepEqual(open(done('x1', 'x2', 'x3')), ['a', 'b', 'd']);
});

test('openCourses: пустой список курсов даёт пустое множество', () => {
  assert.deepEqual([...openCourses([], emptyProgress())], []);
});
