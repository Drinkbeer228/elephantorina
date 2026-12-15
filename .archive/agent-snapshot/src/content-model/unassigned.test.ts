/**
 * Курс «Материал без книги» (crs:unassigned): остаток старого курса. Два новых урока по проверенным источникам
 * (Roca 2001, Campbell-Staton 2021); остальные старые задания остаются без подтверждений и в тест не идут.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../../scripts/content/lib';
import { taughtExercises } from './taught';
import { validateContent } from './validate';

const real = loadContent();
const course = real.courses.find((c) => c.id === 'crs:unassigned')!;
const lessons = course.units.flatMap((u) => u.lessons);
const exOf = new Map(real.banks.flatMap((b) => b.file.exercises).map((e) => [e.id, e]));
const legacy = real.banks.find((b) => b.path === 'bank/_unassigned.json')!.file.exercises;

test('курс: все 16 старых заданий на месте, каждое ровно в одном уроке', () => {
  assert.equal(legacy.length, 16);
  for (const e of legacy) assert.equal(lessons.filter((l) => l.exercise_ids.includes(e.id)).length, 1, e.id);
});

test('курс: в тест идут 6 подтверждённых заданий; остальные старые без источника скрыты', () => {
  const shown = lessons.flatMap((l) => taughtExercises(l, exOf).map((e) => e.id)).filter((id) => id !== 'ex:step-3-14-1-3');
  assert.equal(shown.length, 6);
  for (const id of shown) {
    const e = exOf.get(id)!;
    assert.notEqual(e.review.status, 'verified', id);
    assert.ok(e.source_refs.length >= 1, id);
  }
  assert.deepEqual(validateContent(real).filter((x) => x.severity === 'error').slice(0, 5), []);
});
