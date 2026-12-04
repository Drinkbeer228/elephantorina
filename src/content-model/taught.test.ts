/**
 * Правило «тест проверяет только то, чему учили в уроке».
 * Задание попадает в урок на сайте, только если у урока есть подтверждение: номер карточки и дословная цитата,
 * из которой следует правильный ответ. Всё остальное остаётся в данных, но в тест не идёт.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSupport, normQuote, numbersIn, taughtExercises } from './taught';
import { buildSiteData } from './siteData';
import { validateContent } from './validate';
import { reviewPool } from '../site/logic';
import { SCHEMA_VERSION, type ContentSet, type Exercise, type Lesson, type SingleChoice, type Source } from './types';
import { loadContent } from '../../scripts/content/lib';

const SRC: Source = { id: 'src:t/a', kind: 'article', title: 'A', rights: 'open', bibliography_status: 'unverified' };
const ex = (n: number, correct = 'Три вида', over: Partial<SingleChoice> = {}): SingleChoice => ({
  id: `ex:t-${n}`, legacy_ids: [`t-${n}`], type: 'single_choice', prompt: `Вопрос ${n}?`, options: ['Один вид', correct, 'Пять видов'], correct_index: 1, explanation: '',
  source_refs: [], review: { status: 'draft' }, origin: { kind: 'topic-file', ref: 'x' }, ...over,
});
const CARD = 'Сегодня живут **три вида** слонов:\nазиатский и два африканских. Оценка 2,6–5,6 млн лет назад.';
const lesson = (over: Partial<Lesson> = {}): Lesson => ({
  id: 'lsn:t-1', title: 'Урок', intro_cards: [{ heading: 'Виды', body: CARD }], source_ids: ['src:t/a'], exercise_ids: ['ex:t-1', 'ex:t-2'], ...over,
});
const set = (l: Lesson, exercises: Exercise[]): ContentSet => ({
  sources: [SRC], idMap: exercises.flatMap((e) => e.legacy_ids.map((x) => ({ legacy_id: x, new_id: e.id, kind: 'question' as const }))),
  courses: [{ id: 'crs:t', title: 'Курс', level: 'beginner', sources: [], review: { status: 'draft' }, units: [{ id: 'unit:t', title: 'Раздел', lessons: [l] }] }],
  banks: [{ path: 'bank/a.json', file: { schema: SCHEMA_VERSION, exercises, terms: [] } }],
});
const byId = (es: Exercise[]) => new Map(es.map((e) => [e.id, e]));
const problems = (l: Lesson, es: Exercise[]) => checkSupport(l, byId(es)).map((p) => p.code);

test('цитата сравнивается без разметки и переносов строк', () => {
  assert.equal(normQuote('Сегодня живут **три вида** слонов:\nазиатский'), 'сегодня живут три вида слонов: азиатский');
  assert.deepEqual(numbersIn('около 2,6–5,6 млн, 30 раз'), ['2,6', '5,6', '30']);
});

test('подтверждённое задание проходит; без подтверждения в тест не идёт', () => {
  const l = lesson({ exercise_support: { 'ex:t-1': [{ card: 0, quote: 'Сегодня живут три вида слонов' }] } });
  const es = [ex(1), ex(2)];
  assert.deepEqual(problems(l, es), []);
  assert.deepEqual(taughtExercises(l, byId(es)).map((e) => e.id), ['ex:t-1']);
});

test('подтверждение с выдуманной цитатой, чужой карточкой или чужим заданием — ошибка', () => {
  const es = [ex(1), ex(2)];
  assert.deepEqual(problems(lesson({ exercise_support: { 'ex:t-1': [{ card: 0, quote: 'Лесные слоны живут в Азии и Африке' }] } }), es), ['taught_quote_not_in_card']);
  assert.deepEqual(problems(lesson({ exercise_support: { 'ex:t-1': [{ card: 3, quote: 'Сегодня живут три вида слонов' }] } }), es), ['taught_card_missing']);
  assert.deepEqual(problems(lesson({ exercise_support: { 'ex:t-9': [{ card: 0, quote: 'Сегодня живут три вида слонов' }] } }), es), ['taught_unknown_exercise']);
  assert.deepEqual(problems(lesson({ exercise_support: { 'ex:t-1': [{ card: 0, quote: 'три вида' }] } }), es), ['taught_quote_short']);
  assert.deepEqual(problems(lesson({ exercise_support: { 'ex:t-1': [] } }), es), ['taught_no_quote']);
});

test('число из правильного ответа должно стоять в цитате', () => {
  const es = [ex(1, 'Около 2,6–5,6 млн лет'), ex(2, 'Около 30 млн лет')];
  const l = lesson({ exercise_support: { 'ex:t-1': [{ card: 0, quote: 'Оценка 2,6–5,6 млн лет назад' }], 'ex:t-2': [{ card: 0, quote: 'Оценка 2,6–5,6 млн лет назад' }] } });
  assert.deepEqual(problems(l, es), ['taught_number_missing']);
});

test('проверка содержимого: плохое подтверждение — ошибка, неподтверждённое задание — предупреждение', () => {
  const es = [ex(1), ex(2)];
  const good = lesson({ exercise_support: { 'ex:t-1': [{ card: 0, quote: 'Сегодня живут три вида слонов' }] } });
  const f = validateContent(set(good, es));
  assert.deepEqual(f.filter((x) => x.severity === 'error'), []);
  assert.deepEqual(f.filter((x) => x.code === 'exercise_not_taught').map((x) => x.where.includes('lsn:t-1')), [true]);
  const bad = lesson({ exercise_support: { 'ex:t-1': [{ card: 0, quote: 'Лесные слоны живут в Азии и Африке' }] } });
  assert.ok(validateContent(set(bad, es)).some((x) => x.severity === 'error' && x.code === 'taught_quote_not_in_card'));
});

test('сайт: в урок идут только подтверждённые задания; урок без материала не показывается', () => {
  const es = [ex(1), ex(2)];
  const l = lesson({ exercise_support: { 'ex:t-1': [{ card: 0, quote: 'Сегодня живут три вида слонов' }] } });
  const empty: Lesson = { id: 'lsn:t-2', title: 'Пустой', exercise_ids: ['ex:t-2'] };
  const s = set(l, es);
  s.courses[0]!.units[0]!.lessons.push(empty);
  const data = buildSiteData(s, 'v');
  const site = data.courses.t!.units[0]!.lessons;
  assert.deepEqual(site.map((x) => x.id), ['lsn:t-1']);
  assert.deepEqual(site[0]!.exercises.map((e) => e.id), ['ex:t-1']);
  assert.equal(data.manifest.stats.withheld, 2);
});

test('повторение раздела берёт задания только из пройденных уроков', () => {
  const mk = (id: string, n: number) => ({ id, exercises: Array.from({ length: n }, (_, i) => ({ id: `${id}:${i}` })) });
  const unit = { lessons: [mk('a', 3), mk('b', 3), mk('c', 3)] };
  const pool = reviewPool(unit, (id) => id !== 'c', '2026-12-04', 8);
  assert.equal(pool.length, 6);
  assert.ok(pool.every((e) => !e.id.startsWith('c:')));
  assert.deepEqual(reviewPool(unit, () => false, '2026-12-04', 8), []);
});

// ───────── Настоящее содержимое ─────────

const real = loadContent();

test('настоящие данные: подтверждения не содержат ошибок', () => {
  const errors = validateContent(real).filter((x) => x.code.startsWith('taught_'));
  assert.deepEqual(errors.slice(0, 5), []);
});

test('настоящие данные: в сайт не попадает ни одного задания без подтверждения материалом урока', () => {
  const data = buildSiteData(real, 'v');
  const exById = new Map(real.banks.flatMap((b) => b.file.exercises).map((e) => [e.id, e]));
  let shown = 0;
  for (const c of real.courses) for (const u of c.units) for (const l of u.lessons) {
    const site = data.courses[c.id.replace(/^crs:/, '')]!.units.find((x) => x.id === u.id)!.lessons.find((x) => x.id === l.id);
    const taught = new Set(taughtExercises(l, exById).map((e) => e.id));
    for (const e of site?.exercises ?? []) { shown++; assert.ok(taught.has(e.id), `${l.id}: «${e.id}» показано без подтверждения`); }
  }
  assert.ok(shown > 0);
});

test('пилот: задания, ответов на которые нет в карточках урока, в тест не идут (отзыв первого тестировщика)', () => {
  const site = buildSiteData(real, 'v').courses['who-is-the-elephant']!;
  const l1 = site.units.flatMap((u) => u.lessons).find((l) => l.id === 'lsn:who-1-species')!;
  const ids = l1.exercises.map((e) => e.id);
  assert.ok(!ids.includes('ex:who-1-species-04'), 'прежний статус МСОП — в карточках его нет');
  assert.ok(!ids.includes('ex:who-1-species-05'), 'вывод 2018 года об изоляции — в карточках его нет');
  assert.ok(ids.includes('ex:who-1-species-01'));
  for (const l of site.units.flatMap((u) => u.lessons)) assert.ok(l.exercises.length >= 3, `${l.id}: после отбора в уроке осталось ${l.exercises.length} заданий`);
});
