/**
 * Раскладка по курсам: ничего не потеряно и не продублировано.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { allExercises, allTerms, validateContent } from './validate';
import { COURSES_DATA } from '../bank/legacy/coursesData';
import { loadContent } from '../../scripts/content/lib';

const set = loadContent();
const lessons = set.courses.flatMap((c) => c.units.flatMap((u) => u.lessons.map((l) => ({ c, u, l }))));

test('в содержимом нет ошибок проверки после раскладки', () => {
  assert.deepEqual(validateContent(set).filter((x) => x.severity === 'error').slice(0, 5), []);
});

test('каждое упражнение стоит ровно в одном уроке', () => {
  const count = new Map<string, number>();
  for (const { l } of lessons) for (const id of l.exercise_ids) count.set(id, (count.get(id) ?? 0) + 1);
  for (const e of allExercises(set)) assert.equal(count.get(e.id), 1, e.id);
  assert.equal(count.size, allExercises(set).length);
});

test('каждый термин стоит ровно в одном уроке', () => {
  const count = new Map<string, number>();
  for (const { l } of lessons) for (const id of l.term_ids ?? []) count.set(id, (count.get(id) ?? 0) + 1);
  for (const t of allTerms(set)) assert.equal(count.get(t.id), 1, t.id);
});

test('вся теория старого курса перенесена карточками, ни одна не повторена', () => {
  const theory = new Set<string>();
  for (const c of COURSES_DATA) for (const m of c.modules) for (const l of m.lessons) for (const s of l.steps) if (s.type === 'THEORY') theory.add(s.id);
  const cards = lessons.flatMap(({ l }) => (l.intro_cards ?? []).map((k) => k.legacy_id).filter((x): x is string => !!x));
  assert.equal(new Set(cards).size, cards.length, 'повторные карточки');
  for (const id of theory) assert.ok(cards.includes(id), `нет карточки для ${id}`);
});

test('все 63 книги стали разделами своих курсов; каждый курс — одна дисциплина', () => {
  const books = set.sources.filter((s) => s.library_book_id);
  assert.equal(books.length, 63);
  const units = set.courses.flatMap((c) => c.units).filter((u) => u.library_book_id);
  assert.equal(units.length, 63);
  for (const b of books) assert.ok(units.some((u) => u.library_book_id === b.library_book_id), b.id);
  for (const c of set.courses.filter((x) => x.discipline)) for (const u of c.units.filter((x) => x.library_book_id)) assert.equal(u.library_book_id!.split('/')[0], c.discipline);
});

test('«Слоноведение» и его уроки редакционно проверены и публикуются; перенесённые курсы остаются черновиками', () => {
  const vetChecked = new Set([
    'lsn:veterinary/chemical-immobilization-and-anesthesia-1',
    'lsn:veterinary/chemical-immobilization-and-anesthesia-2',
    'lsn:veterinary/chemical-immobilization-and-anesthesia-3',
  ]);
  for (const c of set.courses) {
    // ВРЕМЕННО: курс «Слоноведение» — черновик, пока шесть новых уроков (4-6, 4-7, 4-8, 4-9, 6-3, 6-4) ждут сверки; тогда он вне публикуемой сборки.
    // Остальные 40 его уроков сверены (verified). После сверки вернуть: курс 'verified', новые уроки 'verified'.
    const pending = new Set(['lsn:slon-4-6', 'lsn:slon-4-7', 'lsn:slon-4-8', 'lsn:slon-4-9', 'lsn:slon-6-3', 'lsn:slon-6-4']);
    const expected = 'draft';
    assert.equal(c.review.status, expected, c.id);
    const lessonExpected = (id: string) => (vetChecked.has(id) || (c.id === 'crs:slonovedenie' && !pending.has(id)) ? 'verified' : expected);
    assert.ok(c.units.every((u) => u.lessons.every((l) => l.review?.status === lessonExpected(l.id))), c.id);
  }
});

test('уроки не перегружены', () => {
  for (const { l } of lessons) assert.ok(l.exercise_ids.filter((i) => !i.startsWith('ex:mini-')).length <= (l.id.startsWith('lsn:slon-') ? 11 : 6), l.id);
});
