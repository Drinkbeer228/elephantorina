import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PATH_OBSTACLES } from './pathObstacles';

const file = JSON.parse(readFileSync(new URL('../../content/courses.json', import.meta.url), 'utf8')) as {
  courses: { units: { lessons: { id: string }[] }[] }[];
};
const lessonIds = new Set(file.courses.flatMap((c) => c.units.flatMap((u) => u.lessons.map((l) => l.id))));

test('PATH_OBSTACLES: каждый ключ — id существующего урока (иначе препятствие молча не рисуется)', () => {
  const dead = Object.keys(PATH_OBSTACLES).filter((id) => !lessonIds.has(id));
  assert.deepEqual(dead, []);
});
