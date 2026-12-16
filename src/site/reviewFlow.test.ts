/** Регресс для бага «Повторение раздела не открывается»: прохождение review
 *  пишет прогресс по ключу review:uX и не ломает порядок открытия уроков. */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { completeLesson, emptyProgress } from './store';
import { unlockedLessons } from './logic';

const course = {
  units: [
    { id: 'u1', lessons: [{ id: 'l1.1.1' }, { id: 'l1.1.2' }] },
    { id: 'u2', lessons: [{ id: 'l1.2.1' }] },
  ],
};

describe('review flow', () => {
  it('completeLesson пишет прогресс по ключу review:uX', () => {
    const p = completeLesson(emptyProgress(), 'review:u1', 'm1', 60);
    assert.equal(p.lessons['review:u1']?.done, true);
    assert.equal(p.lessons['review:u1']?.best, 60);
  });

  it('review:uX не мешает вычислению следующего непройденного урока, а все уроки открыты сразу', () => {
    const done = (id: string) => id === 'l1.1.1' || id === 'review:u1';
    const { open, next } = unlockedLessons(course, done);
    assert.equal(next, 'l1.1.2');
    assert.ok(open.has('l1.1.2'));
    assert.ok(open.has('l1.2.1'));
  });
});
