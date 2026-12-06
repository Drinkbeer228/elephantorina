// «Мини-версия»: вопросы, написанные по тексту карточек уроков (ex:mini-*).
// Это черновики без сверки с источником: правило «подтверждённый источник» для них снято,
// всё остальное держится — цитата дословно в карточке урока, числа из ответа есть в цитате, статус draft.
import test from 'node:test';
import assert from 'node:assert/strict';
import { taughtExercises } from './taught';
import { validateContent } from './validate';
import { loadContent } from '../../scripts/content/lib';

const real = loadContent();
const allEx = real.banks.flatMap((b) => b.file.exercises);
const exOf = new Map(allEx.map((e) => [e.id, e]));
const lessons = real.courses.flatMap((c) => c.units.flatMap((u) => u.lessons));
const MINI = 'ex:mini-';

test('мини-версия: 45 заданий, все показываются, все — черновики с источником', () => {
  const shown = lessons.flatMap((l) => taughtExercises(l, exOf).map((e) => e.id)).filter((id) => id.startsWith(MINI));
  assert.equal(shown.length, 45);
  assert.equal(new Set(shown).size, 45);
  for (const id of shown) {
    const e = exOf.get(id)!;
    assert.equal(e.review.status, 'draft', id);
    assert.ok(e.source_refs.length >= 1, id);
    assert.ok(e.source_refs.every((r) => !r.verified), `${id}: мини-версия не выдаётся за сверенную`);
  }
});

test('мини-версия: ни одно задание не отброшено проверкой «чему учили»', () => {
  const all = allEx.filter((e) => e.id.startsWith(MINI)).map((e) => e.id);
  assert.equal(all.length, 45);
  const shown = new Set(lessons.flatMap((l) => taughtExercises(l, exOf).map((e) => e.id)));
  assert.deepEqual(all.filter((id) => !shown.has(id)), []);
});

test('мини-версия: валидация данных без ошибок', () => {
  assert.deepEqual(validateContent(real).filter((x) => x.severity === 'error').slice(0, 5), []);
});
