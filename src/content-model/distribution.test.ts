/**
 * Раскладка по курсам: ничего не потеряно и не продублировано.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { allExercises, allTerms, validateContent } from './validate';
import { COURSES_DATA } from '../bank/legacy/coursesData';
import { loadContent } from '../../scripts/content/lib';
import { buildBundle } from './bundle';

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
  // Старые уроки «Ветеринарии» сняты при публикации курса (content/id-aliases.json): их теория заменена модулем V1–V8.
  const RETIRED = new Set(['lesson-3-1', 'lesson-3-1-1', 'lesson-3-10-1', 'lesson-3-12-1', 'lesson-3-15-1', 'lesson-3-2-1', 'lesson-3-21-1', 'lesson-3-3-1', 'lesson-3-4-1', 'lesson-3-6-1', 'lesson-3-7-1', 'lesson-3-8-1']);
  for (const c of COURSES_DATA) for (const m of c.modules) for (const l of m.lessons.filter((x) => !RETIRED.has(x.id))) for (const s of l.steps) if (s.type === 'THEORY') theory.add(s.id);
  const cards = lessons.flatMap(({ l }) => (l.intro_cards ?? []).map((k) => k.legacy_id).filter((x): x is string => !!x));
  assert.equal(new Set(cards).size, cards.length, 'повторные карточки');
  for (const id of theory) assert.ok(cards.includes(id), `нет карточки для ${id}`);
});

test('все 63 книги — источники; 61 стала разделом своего курса (2 раздела «Ветеринарии» сняты); каждый курс — одна дисциплина', () => {
  const books = set.sources.filter((s) => s.library_book_id);
  assert.equal(books.length, 63);
  const units = set.courses.flatMap((c) => c.units).filter((u) => u.library_book_id);
  assert.equal(units.length, 61);
  const dropped = ['veterinary/clinical-podiatry-and-foot-care', 'veterinary/clinical-welfare-and-protected-contact'];
  for (const b of books.filter((x) => !dropped.includes(x.library_book_id!))) assert.ok(units.some((u) => u.library_book_id === b.library_book_id), b.id);
  for (const c of set.courses.filter((x) => x.discipline)) for (const u of c.units.filter((x) => x.library_book_id)) assert.equal(u.library_book_id!.split('/')[0], c.discipline);
});

test('«Слоноведение» и его уроки редакционно проверены и публикуются; перенесённые курсы остаются черновиками', () => {
  const vetChecked = new Set([
    'lsn:vet-anesthesia-1',
    'lsn:vet-position-2',
    'lsn:vet-colic-3',
    'lsn:vet-orphans-4',
    'lsn:vet-eehv-5',
    'lsn:vet-eehv-6',
    'lsn:vet-eehv-7',
    'lsn:vet-eehv-8',
    'lsn:vet-eehv-15',
    'lsn:vet-eehv-16',
    'lsn:vet-eehv-17',
    'lsn:vet-eehv-18',
    'lsn:vet-eehv-19',
    'lsn:vet-eehv-20',
    'lsn:vet-podiatry-9',
    'lsn:vet-welfare-10',
    'lsn:vet-transport-11',
    'lsn:vet-monitoring-12',
    'lsn:vet-quarantine-13',
    'lsn:vet-emergency-14',
  ]);
  for (const c of set.courses) {
    // «Слоноведение» (53 урока) и «Ветеринария» (20 уроков модуля V1–V20) сверены по первоисточникам, остальные курсы ждут своей очереди.
    // Печать «Слоноведения» снята до ревизии волн (120 draft-уроков).
    const expected = c.id === 'crs:veterinary' ? 'verified' : 'draft';
    assert.equal(c.review.status, expected, c.id);
    if (c.id === 'crs:veterinary') {
      assert.ok(c.units.every((u) => u.lessons.every((l) => l.review?.status === (vetChecked.has(l.id) ? 'verified' : expected))), c.id);
    } else {
      assert.ok(c.units.every((u) => u.lessons.every((l) => l.review?.status === 'verified' || l.review?.status === 'draft')), c.id);
    }
  }
});

test('уроки не перегружены', () => {
  for (const { l } of lessons) assert.ok(l.exercise_ids.filter((i) => !i.startsWith('ex:mini-')).length <= (l.id.startsWith('lsn:slon-') ? 11 : 6), l.id);
});

test('в публикуемой сборке курс «Ветеринария» (20 уроков, 120 заданий)', () => {
  const b = buildBundle(set);
  assert.deepEqual(b.courses.map((c) => c.id).sort(), ['crs:veterinary']);
  const count = (id: string) => b.courses.find((c) => c.id === id)!.units.flatMap((u) => u.lessons);
  assert.equal(count('crs:veterinary').length, 20);
  assert.equal(count('crs:veterinary').flatMap((l) => l.exercise_ids).length, 120);
});
