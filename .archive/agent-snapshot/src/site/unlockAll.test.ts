import test from 'node:test';
import assert from 'node:assert/strict';
import { openCourses } from './header';
import { unlockedLessons } from './logic';
import { completeLesson, emptyProgress } from './store';
import {
  UNLOCK_ALL_KEY,
  isCourseUnlockedView,
  isLessonUnlockedView,
  readUnlockAll,
  writeUnlockAll,
} from './unlockAll';

function memStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear() { map.clear(); },
    key(i: number) { return [...map.keys()][i] ?? null; },
    getItem(k: string) { return map.get(k) ?? null; },
    setItem(k: string, v: string) { map.set(k, v); },
    removeItem(k: string) { map.delete(k); },
  };
}

const courses = [
  { slug: 'c1', lessons: 2, lesson_ids: ['a', 'b'] },
  { slug: 'c2', lessons: 2, lesson_ids: ['c', 'd'] },
];
const course = { units: [{ lessons: [{ id: 'a' }, { id: 'b' }] }, { lessons: [{ id: 'c' }, { id: 'd' }] }] };

test('unlockAll: хранится отдельно в localStorage и по умолчанию выключен', () => {
  const s = memStorage();
  assert.equal(readUnlockAll(s), false);
  writeUnlockAll(true, s);
  assert.equal(s.getItem(UNLOCK_ALL_KEY), '1');
  assert.equal(readUnlockAll(s), true);
  writeUnlockAll(false, s);
  assert.equal(s.getItem(UNLOCK_ALL_KEY), null);
  assert.equal(readUnlockAll(s), false);
});

test('unlockAll выкл: замки работают как раньше', () => {
  const p = emptyProgress();
  const openCourseSet = openCourses(courses, p);
  const { open: openLessonSet } = unlockedLessons(course, (id) => !!p.lessons[id]?.done);

  assert.equal(isCourseUnlockedView(openCourseSet, 'c1', false), true);
  assert.equal(isCourseUnlockedView(openCourseSet, 'c2', false), false);
  assert.equal(isLessonUnlockedView(openLessonSet, 'a', false), true);
  assert.equal(isLessonUnlockedView(openLessonSet, 'b', false), false);
  assert.equal(isLessonUnlockedView(openLessonSet, 'd', false), false);
});

test('unlockAll вкл: все уроки и модули открыты только на чтение', () => {
  const p = emptyProgress();
  const openCourseSet = openCourses(courses, p);
  const { open: openLessonSet } = unlockedLessons(course, (id) => !!p.lessons[id]?.done);

  assert.equal(isCourseUnlockedView(openCourseSet, 'c1', true), true);
  assert.equal(isCourseUnlockedView(openCourseSet, 'c2', true), true);
  assert.equal(isLessonUnlockedView(openLessonSet, 'a', true), true);
  assert.equal(isLessonUnlockedView(openLessonSet, 'b', true), true);
  assert.equal(isLessonUnlockedView(openLessonSet, 'd', true), true);
});

test('unlockAll не влияет на сохранение прогресса и базовую логику открытия', () => {
  const s = memStorage();
  writeUnlockAll(true, s);
  const p = completeLesson(emptyProgress(), 'c', 'c2', 100);
  assert.equal(p.lessons.c?.done, true);
  assert.equal(p.lessons.a, undefined);

  // При выключении dev-флага прогресс остаётся честным: d по-прежнему закрыт, т.к. a и b не пройдены.
  writeUnlockAll(false, s);
  const { open } = unlockedLessons(course, (id) => !!p.lessons[id]?.done);
  assert.equal(isLessonUnlockedView(open, 'c', false), true);
  assert.equal(isLessonUnlockedView(open, 'd', false), false);
});
