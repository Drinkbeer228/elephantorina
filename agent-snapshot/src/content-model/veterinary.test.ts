/**
 * Курс «Ветеринария» (crs:veterinary) написан вручную по тем же правилам, что и «Анатомия»:
 * старые задания и их id целы, теория старого курса не потеряна, в тест идут только подтверждённые задания.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../../scripts/content/lib';
import { taughtExercises } from './taught';
import { validateContent } from './validate';

const MINI = 'ex:mini-';
const real = loadContent();
const course = real.courses.find((c) => c.id === 'crs:veterinary')!;
const lessons = course.units.flatMap((u) => u.lessons);
const exOf = new Map(real.banks.flatMap((b) => b.file.exercises).map((e) => [e.id, e]));
const legacy = real.banks.filter((b) => b.path.startsWith('bank/veterinary/') && !b.path.endsWith('_curated.json')).flatMap((b) => b.file.exercises);

test('курс: 20 уроков нового модуля; прежние уроки и их задания сняты, старых id нет в активных списках', () => {
  assert.equal(lessons.length, 20);
  assert.ok(lessons.every((l) => !l.id.startsWith('lsn:veterinary/')));
  assert.equal(legacy.length, 0);
  assert.equal(lessons.flatMap((l) => l.exercise_ids).length, 120);
  assert.equal(course.review.status, 'verified');
});

test('курс: задания со сверенными источниками; проверенными объявлены только сверенные уроки; цитаты дословны', () => {
  const shown = lessons.flatMap((l) => taughtExercises(l, exOf).map((e) => e.id)).filter((id) => !id.startsWith(MINI)); // «мини-версия» проверяется в mini.test.ts
  assert.equal(shown.length, 120);
  for (const id of shown) {
    const e = exOf.get(id)!;
    assert.equal(e.review.status === 'verified', /^ex:vet-(xyl|etor|immob|anesthesia|position|colic|orphans|eehv|podiatry|welfare|transport|monitoring|quarantine|emergency)-/.test(id), id);
    assert.ok(e.source_refs.length >= 1, id);
  }
  assert.deepEqual(validateContent(real).filter((x) => x.severity === 'error').slice(0, 5), []);
});
