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
import { readFileSync } from 'node:fs';
import { emptyProgress, migrateLegacy, mistakeCount } from '../site/store';
import { SORT_DEMO_EXERCISE, SORT_DEMO_LESSON } from './sortDemoFixture';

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
/** Черновые уроки в сайт не идут, поэтому уроки «сайтовых» проверок помечены проверенными. */
const VERIFIED = { status: 'verified', level: 'editorial' } as const;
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

test('sort: каждая карточка проверяется по intro_cards; пропуск одной карточки или числа — ошибка', () => {
  const sortMap = new Map<string, Exercise>([[SORT_DEMO_EXERCISE.id, SORT_DEMO_EXERCISE]]);
  assert.deepEqual(checkSupport(SORT_DEMO_LESSON, sortMap), []);
  assert.deepEqual(taughtExercises(SORT_DEMO_LESSON, sortMap).map((e) => e.id), [SORT_DEMO_EXERCISE.id]);

  // Убираем подтверждение только для 1 из 8 карточек — упражнение не проходит проверку и не идёт в урок
  const missingOne: Lesson = {
    ...SORT_DEMO_LESSON,
    exercise_support: {
      [SORT_DEMO_EXERCISE.id]: SORT_DEMO_LESSON.exercise_support![SORT_DEMO_EXERCISE.id]!.filter((r) => r.card_id !== 'c8'),
    },
  };
  assert.deepEqual(checkSupport(missingOne, sortMap).map((p) => p.code), ['taught_sort_card_missing']);
  assert.deepEqual(taughtExercises(missingOne, sortMap), []);

  // Несуществующая карточка сортировки и выдуманная цитата
  const badCardRef: Lesson = {
    ...SORT_DEMO_LESSON,
    exercise_support: {
      [SORT_DEMO_EXERCISE.id]: [
        ...SORT_DEMO_LESSON.exercise_support![SORT_DEMO_EXERCISE.id]!.slice(0, 7),
        { card_id: 'c999', card: 3, quote: 'У африканского лесного слона бивни более тонкие, прямые и направлены вниз.' },
      ],
    },
  };
  const badCodes = checkSupport(badCardRef, sortMap).map((p) => p.code);
  assert.ok(badCodes.includes('taught_sort_card_unknown'));
  assert.ok(badCodes.includes('taught_sort_card_missing'));

  // В карточке c2 есть числа 2–3, подменим цитату на цитату без этих чисел из той же вводной карточки
  const missingNum: Lesson = {
    ...SORT_DEMO_LESSON,
    exercise_support: {
      [SORT_DEMO_EXERCISE.id]: SORT_DEMO_LESSON.exercise_support![SORT_DEMO_EXERCISE.id]!.map((r) =>
        r.card_id === 'c2' ? { ...r, quote: 'Сегодня на Земле живут три вида слонов.' } : r,
      ),
    },
  };
  assert.deepEqual(checkSupport(missingNum, sortMap).map((p) => p.code), ['taught_number_missing']);
});

test('сайт: в урок идут только подтверждённые задания; урок без материала не показывается', () => {
  const es = [ex(1), ex(2)];
  const l = lesson({ review: VERIFIED, exercise_support: { 'ex:t-1': [{ card: 0, quote: 'Сегодня живут три вида слонов' }] } });
  const empty: Lesson = { id: 'lsn:t-2', title: 'Пустой', exercise_ids: ['ex:t-2'], review: VERIFIED };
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
    // скрытые курсы и разделы в сайте отсутствуют
    const site = data.courses[c.id.replace(/^crs:/, '')]?.units.find((x) => x.id === u.id)?.lessons.find((x) => x.id === l.id);
    const taught = new Set(taughtExercises(l, exById).map((e) => e.id));
    for (const e of site?.exercises ?? []) { shown++; assert.ok(taught.has(e.id), `${l.id}: «${e.id}» показано без подтверждения`); }
  }
  assert.ok(shown > 0);
});

test('перенесённый пилот: задания, ответов на которые нет в карточках урока, в тест не идут (отзыв первого тестировщика)', () => {
  const site = buildSiteData(real, 'v').courses['slonovedenie']!;
  const l1 = site.units.flatMap((u) => u.lessons).find((l) => l.id === 'lsn:slon-7-4')!;
  const ids = l1.exercises.map((e) => e.id);
  assert.ok(!ids.includes('ex:who-1-species-04'), 'прежний статус МСОП — в карточках его нет');
  assert.ok(!ids.includes('ex:who-1-species-05'), 'вывод 2018 года об изоляции — в карточках его нет');
  assert.ok(ids.includes('ex:who-1-species-02'));
  for (const l of site.units.flatMap((u) => u.lessons)) assert.ok(l.exercises.length >= 3, `${l.id}: после отбора в уроке осталось ${l.exercises.length} заданий`);
});

// ───────── Список разрешённых заданий (заморожен, не вычисляется из проверяемых данных) ─────────

const ALLOW: string[] = (JSON.parse(readFileSync(new URL('./taught.allowlist.json', import.meta.url), 'utf8')) as { exercises: string[] }).exercises;
const DOUBTFUL = ['ex:who-4-suction-06', 'ex:who-4-suction-04', 'ex:who-6-family-06', 'ex:who-5-diet-06', 'ex:step-9-49-1-4', 'ex:step-5-27-1-4'];
const exOf = new Map(real.banks.flatMap((b) => b.file.exercises).map((e) => [e.id, e]));

test('список разрешённых заданий: без повторов и отсортирован; сомнительные в нём не стоят', () => {
  assert.equal(new Set(ALLOW).size, ALLOW.length);
  assert.deepEqual(ALLOW, [...ALLOW].sort());
  assert.equal(ALLOW.length, 971); // +66 «Слоноведение», 11 новых уроков (3-9..3-11, 6-13..6-14, 8-7..8-11, 9-13); ранее 905: +12 «Слоноведение», Волна В (lsn:slon-9-11, lsn:slon-9-12); ранее 893: +12 «Слоноведение», Волна Б (черновики lsn:slon-2-13, lsn:slon-2-14); ранее 881: +12 «Слоноведение», Волна А (черновики lsn:slon-7-12, lsn:slon-8-6); ранее 869: +60 «Слоноведение», 10 интегрированных уроков из Workshop (1-6, 1-7, 3-6, 6-5, 6-8, 6-9, 6-10, 7-9, 8-4, 8-5); ранее 809: +120 «Слоноведение», 20 волновых уроков; ранее 689: +36 «Ветеринария», уроки V15–V20 (eehv-15..20); ранее 653: +36 «Ветеринария», уроки V9–V14 (podiatry-9, welfare-10, transport-11, monitoring-12, quarantine-13, emergency-14); ранее 617: −41: старые задания «Ветеринарии» сняты при публикации курса; ранее 658: +12 «Ветеринария», уроки об EEHV (vet-eehv-7, vet-eehv-8); ранее 646: +12 «Ветеринария», уроки об EEHV (vet-eehv-5, vet-eehv-6); ранее 634: +12 «Ветеринария», уроки о коликах (vet-colic-3) и выкармливании сирот (vet-orphans-4); ранее 622: +12 «Ветеринария», уроки об анестезии (vet-anesthesia-1) и положении тела (vet-position-2); ранее 610: +42 «Слоноведение», уроки 7-5, 7-6, 7-7, 8-3, 9-6, 9-7, 9-8; ранее 568: +36 «Слоноведение», уроки 4-6, 4-7, 4-8, 4-9, 6-3, 6-4; ранее 532: +24 уроки 2-8, 2-9, 2-10, 3-4; ранее 508: −3 при слиянии пилота в «Слоноведение» (ex:who-1-species-01, ex:who-5-diet-04, ex:who-6-family-02); ранее 511 (+2 и −1 в уроке об анестезии; +28 «Слоноведение», этап 9; +14 этап 8; +14 этап 7; +14 этап 6; +21 этап 5; +35 этап 4; +21 этап 3; +35 этап 2; +14 уровни 1.3 и 1.4; +7 уровень 1.2; +7 уровень 1.1; +45 «мини-версия»; 255 = 51 до «Анатомии»: −3, +24; +25 «Этология», +12 «Культура», +26 «Экология» и «Охрана», +30 «Когнитивистика», +26 «Таксономия», +31 «Ветеринария», +13 «Геномика», +14 «Палеонтология», +6 «Материал без книги»)
  for (const id of DOUBTFUL) assert.ok(!ALLOW.includes(id), id);
});

test('подтверждённые в данных задания совпадают со списком: потеря и случайное добавление — ошибка', () => {
  const got = real.courses.flatMap((c) => c.units.flatMap((u) => u.lessons.flatMap((l) => taughtExercises(l, exOf).map((e) => e.id))));
  assert.deepEqual([...got].sort(), ALLOW, `потеряно: ${ALLOW.filter((x) => !got.includes(x))}; лишнее: ${got.filter((x) => !ALLOW.includes(x))}`);
});

test('в сайт идёт ровно разрешённый список (без черновых уроков), и таблица shown совпадает с ним', () => {
  const data = buildSiteData(real, 'v');
  const site = Object.values(data.courses).flatMap((c) => c.units.flatMap((u) => u.lessons.flatMap((l) => l.exercises.map((e) => e.id))));
  // Черновые уроки в сайт не идут: их задания остаются в списке разрешённых, но на сайте появятся после сверки урока.
  const live = new Set(real.courses.flatMap((c) => c.units.flatMap((u) => u.lessons.filter((l) => (l.review ?? c.review).status !== 'draft').flatMap((l) => l.exercise_ids))));
  const expected = ALLOW.filter((id) => live.has(id));
  assert.deepEqual([...site].sort(), expected);
  assert.deepEqual(data.idMap.shown, expected);
});

test('шесть сомнительных заданий выведены из теста, но остались в данных', () => {
  const data = buildSiteData(real, 'v');
  const shown = new Set(data.idMap.shown);
  const supported = new Set(real.courses.flatMap((c) => c.units.flatMap((u) => u.lessons.flatMap((l) => Object.keys(l.exercise_support ?? {})))));
  const listed = new Set(real.courses.flatMap((c) => c.units.flatMap((u) => u.lessons.flatMap((l) => l.exercise_ids))));
  for (const id of DOUBTFUL) {
    assert.ok(!shown.has(id) && !supported.has(id), `${id} не должно идти в тест`);
    assert.ok(exOf.has(id) && listed.has(id), `${id} должно остаться в банке и в уроке`);
  }
});

// ───────── Пустые курсы и разделы ─────────

test('сайт: курс без доступных уроков и раздел без уроков скрыты; исходные материалы целы', () => {
  const es = [ex(1), ex(2), ex(3)];
  const read: Lesson = { id: 'lsn:r', title: 'Чтение', intro_cards: [{ heading: 'Текст', body: CARD }], source_ids: ['src:t/a'], exercise_ids: [], review: VERIFIED };
  const hiddenOnly: Lesson = { id: 'lsn:h', title: 'Без материала', exercise_ids: ['ex:t-2'], review: VERIFIED };
  const s = set(read, es);
  s.courses[0]!.units.push({ id: 'unit:empty', title: 'Пустой', library_book_id: 'a/empty', lessons: [hiddenOnly] });
  s.courses.push({ id: 'crs:none', title: 'Пустой курс', level: 'beginner', sources: [], review: { status: 'draft' }, units: [{ id: 'unit:n', title: 'Н', library_book_id: 'a/none', lessons: [{ id: 'lsn:n', title: 'Н', exercise_ids: ['ex:t-3'] }] }] });
  const data = buildSiteData(s, 'v');
  assert.deepEqual(Object.keys(data.courses), ['t']);
  assert.deepEqual(data.manifest.courses.map((c) => c.slug), ['t']);
  assert.deepEqual(data.courses.t!.units.map((u) => u.id), ['unit:t']);
  assert.deepEqual(data.manifest.legacyBooks, {});
  // чтение без упражнений не блокируется
  assert.deepEqual(data.courses.t!.units[0]!.lessons.map((l) => [l.id, l.exercises.length, l.cards.length]), [['lsn:r', 0, 1]]);
  // скрытое остаётся в исходных данных, и результаты по нему переносятся
  assert.equal(s.courses.length, 2);
  assert.equal(data.idMap.course['ex:t-3'], 'none');
  assert.deepEqual(data.idMap.shown, []);
});

test('настоящие данные: в каталоге нет курсов и разделов без уроков', () => {
  const data = buildSiteData(real, 'v');
  for (const c of data.manifest.courses) assert.ok(c.lessons > 0, c.slug);
  for (const c of Object.values(data.courses)) for (const u of c.units) assert.ok(u.lessons.length > 0, `${c.slug}/${u.id}`);
  const g = real.courses.find((c) => c.id === 'crs:genomics')!;
  assert.equal(g.units.flatMap((u) => u.lessons.flatMap((l) => l.exercise_ids)).length, 29, 'исходные материалы genomics целы');
  // Курсы целиком из черновых уроков в сайт не идут (их задания остаются в данных и в списке разрешённых).
  for (const slug of ['genomics', 'ethogram', 'culture', 'ecology', 'conservation']) assert.ok(!data.manifest.courses.some((c) => c.slug === slug), `${slug}: черновой курс не должен быть в сайте`);
});

// ───────── Старый прогресс ─────────

test('прежний прогресс переносится для всех 300 заданий, в том числе скрытых; счётчик считает только доступные', () => {
  const data = buildSiteData(real, 'v');
  const legacy = { questions: Object.fromEntries(real.idMap.filter((m) => m.kind === 'question').map((m) => [m.legacy_id, { ok: false, n: 1, at: '2026-11-01T00:00:00Z' }])) };
  assert.equal(Object.keys(legacy.questions).length, 300);
  const r = migrateLegacy(emptyProgress(), JSON.stringify(legacy), data.idMap.map, data.idMap.course);
  // 20 заданий старых уроков «Ветеринарии» сняты (алиас delete): их прежние id остаются в таблице, но на сайте переносить некуда.
  const gone = new Set((JSON.parse(readFileSync(new URL('../../content/id-aliases.json', import.meta.url), 'utf8')) as { entries: { from: string; type: string }[] }).entries.filter((a) => a.type === 'delete').map((a) => a.from));
  const retired = real.idMap.filter((m) => m.kind === 'question' && gone.has(m.new_id)).length;
  assert.equal(retired, 20);
  assert.equal(r.moved, 300 - retired);
  assert.equal(r.skipped, retired);
  assert.equal(mistakeCount(r.progress), 300 - retired, 'история хранится целиком');
  const shown = new Set(data.idMap.shown);
  const visible = mistakeCount(r.progress, shown);
  assert.equal(visible, Object.keys(r.progress.ex).filter((id) => shown.has(id)).length);
  assert.ok(visible < 300 - retired);
});
