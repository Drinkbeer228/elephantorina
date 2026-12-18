import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../../scripts/content/lib';
import { PATH_OBSTACLES } from './pathObstacles';

const lessonIds = new Set(loadContent().courses.flatMap((c) => c.units.flatMap((u) => u.lessons.map((l) => l.id))));

test('PATH_OBSTACLES: каждый ключ — id существующего урока (иначе препятствие молча не рисуется)', () => {
  const dead = Object.keys(PATH_OBSTACLES).filter((id) => !lessonIds.has(id));
  assert.deepEqual(dead, []);
});
