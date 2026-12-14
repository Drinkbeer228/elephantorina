/**
 * Курс «Палеонтология» (crs:paleontology) написан вручную по тем же правилам, что и «Анатомия»:
 * старые задания и их id целы, теория старого курса не потеряна, в тест идут только подтверждённые задания.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../../scripts/content/lib';
import { taughtExercises } from './taught';
import { validateContent } from './validate';

const MINI = 'ex:mini-';
const real = loadContent();
const course = real.courses.find((c) => c.id === 'crs:paleontology')!;
const lessons = course.units.flatMap((u) => u.lessons);
const exOf = new Map(real.banks.flatMap((b) => b.file.exercises).map((e) => [e.id, e]));
const legacy = real.banks.filter((b) => b.path.startsWith('bank/paleontology/') && !b.path.endsWith('_curated.json')).flatMap((b) => b.file.exercises);

test('курс: все исходные задания на месте, с прежними id, каждое ровно в одном уроке', () => {
  assert.equal(legacy.length, 13);
  for (const e of legacy) {
    assert.equal(lessons.filter((l) => l.exercise_ids.includes(e.id)).length, 1, e.id);
    assert.ok(e.legacy_ids.length > 0, `${e.id}: потерян прежний id`);
  }
});

test('курс: подтверждённые задания — черновики со сверенными источниками; цитаты дословны', () => {
  const shown = lessons.flatMap((l) => taughtExercises(l, exOf).map((e) => e.id)).filter((id) => !id.startsWith(MINI)); // «мини-версия» проверяется в mini.test.ts
  assert.equal(shown.length, 16);
  for (const id of shown) {
    const e = exOf.get(id)!;
    assert.notEqual(e.review.status, 'verified', id);
    assert.ok(e.source_refs.length >= 1, id);
  }
  assert.deepEqual(validateContent(real).filter((x) => x.severity === 'error').slice(0, 5), []);
});
