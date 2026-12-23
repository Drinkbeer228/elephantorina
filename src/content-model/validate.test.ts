import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBundle } from './bundle';
import { buildSiteData } from './siteData';
import { checkCase, checkChoice, checkSort, lengthCue } from './quality';
import { SORT_DEMO_CONTENT_SET, SORT_DEMO_EXERCISE } from './sortDemoFixture';
import { validateContent } from './validate';
import { SCHEMA_VERSION, type ContentSet, type Exercise, type SingleChoice, type SortExercise, type Source } from './types';

const SRC: Source = { id: 'src:t/a', kind: 'article', title: 'A', rights: 'open', bibliography_status: 'verified', doi: '10.1/x', citation: 'A. 2026.', checked_via: 'Crossref', checked_at: '2026-12-02' };
const choice = (over: Partial<SingleChoice> = {}): SingleChoice => ({
  id: 'ex:q1', legacy_ids: ['q1'], type: 'single_choice', prompt: 'Вопрос?',
  options: ['Первый вариант ответа', 'Второй вариант ответа', 'Третий вариант ответа'], correct_index: 1, explanation: 'Потому что.',
  source_refs: [{ source_id: 'src:t/a', verified: true, basis: 'full_text', evidence_note: 'раздел 2' }], review: { status: 'verified', level: 'editorial', reviewer: 'проверяющий', reviewed_at: '2026-12-02' },
  origin: { kind: 'topic-file', ref: 'x' }, ...over,
});
const set = (exercises: Exercise[], extra: Partial<ContentSet> = {}): ContentSet => ({
  sources: [SRC], courses: [], idMap: exercises.flatMap((e) => e.legacy_ids.map((l) => ({ legacy_id: l, new_id: e.id, kind: 'question' as const }))),
  banks: [{ path: 'bank/a.json', file: { schema: SCHEMA_VERSION, source_id: 'src:t/a', exercises, terms: [] } }], ...extra,
});
const codes = (s: ContentSet, sev?: 'error' | 'warning') => validateContent(s).filter((x) => !sev || x.severity === sev).map((x) => x.code);

test('корректное проверенное задание проходит без замечаний', () => {
  assert.deepEqual(validateContent(set([choice()])), []);
});

test('повторный id и повторный прежний id — ошибки', () => {
  const a = choice();
  const b = choice({ legacy_ids: ['q2'] });
  assert.ok(codes(set([a, b]), 'error').includes('id_duplicate'));
  const c = choice({ id: 'ex:q3', legacy_ids: ['q1'] });
  assert.ok(codes(set([a, c]), 'error').includes('legacy_duplicate'));
});

test('verified требует проверяющего, дату и сверенную ссылку', () => {
  const bad = choice({ review: { status: 'verified' }, source_refs: [{ source_id: 'src:t/a', verified: false }] });
  const c = codes(set([bad]), 'error');
  for (const k of ['verified_no_reviewer', 'verified_no_date', 'verified_no_source']) assert.ok(c.includes(k), k);
});

test('черновик без источника допустим, но не публикуется', () => {
  const d = choice({ review: { status: 'draft' }, source_refs: [] });
  assert.deepEqual(codes(set([d]), 'error'), []);
  const b = buildBundle(set([d, choice({ id: 'ex:q9', legacy_ids: ['q9'] })]));
  assert.deepEqual(b.exercises.map((e) => e.id), ['ex:q9']);
});

test('ошибки качества у черновика — предупреждения, у проверенного — ошибки', () => {
  const longCorrect = ['Короткий', 'Тоже короткий', 'Правильный вариант, написанный намного длиннее остальных вариантов'];
  const draft = choice({ review: { status: 'draft' }, options: longCorrect, correct_index: 2 });
  assert.ok(codes(set([draft]), 'warning').includes('correct_much_longer'));
  assert.ok(!codes(set([draft]), 'error').includes('correct_much_longer'));
  const ver = choice({ options: longCorrect, correct_index: 2 });
  assert.ok(codes(set([ver]), 'error').includes('correct_much_longer'));
});

test('подсказка длиной: порог и граничный случай', () => {
  assert.equal(lengthCue('aaaa', ['aaaa', 'aa']).strictLongest, false);
  assert.ok(lengthCue('a'.repeat(14), ['a'.repeat(10)]).ratio > 1.3);
  const equal = checkChoice(choice({ options: ['aaaaaaaa', 'bbbbbbbb', 'cccccccc'] }));
  assert.deepEqual(equal.filter((i) => i.code === 'correct_much_longer'), []);
});

test('число вариантов, дубли, индекс ответа', () => {
  const two = checkChoice(choice({ options: ['да', 'нет'], correct_index: 0 })).map((i) => i.code);
  assert.ok(two.includes('options_count'));
  const dup = checkChoice(choice({ options: ['Один', 'один!', 'Три'] })).map((i) => i.code);
  assert.ok(dup.includes('option_duplicate'));
  assert.ok(checkChoice(choice({ correct_index: 7 })).some((i) => i.code === 'answer_out_of_range'));
});

test('случай: нужен верный вариант и разбор каждого', () => {
  const c = checkCase({ ...choice(), type: 'case_decision', title: 't', situation: 's', options: [{ text: 'аа', correct: false, feedback: '' }, { text: 'бб', correct: false, feedback: 'x' }, { text: 'вв', correct: false, feedback: 'y' }] } as never);
  const k = c.map((i) => i.code);
  assert.ok(k.includes('case_no_correct') && k.includes('case_feedback_missing'));
});

test('набор проверенных заданий не должен подсказывать длиной', () => {
  const many = Array.from({ length: 12 }, (_, i) => choice({ id: `ex:l${i}`, legacy_ids: [`l${i}`], options: ['коротко', 'тоже коротко', 'чуть длиннее остальных'], correct_index: 2 }));
  assert.ok(codes(set(many), 'error').includes('set_longest_bias'));
});

test('в содержимом нельзя хранить условия доступа и допуски', () => {
  const sneaky = { ...choice(), unlock: { book: 'anatomy/x' } } as unknown as Exercise;
  assert.ok(codes(set([sneaky]), 'error').includes('unknown_key'));
  const course = { id: 'crs:a', title: 'A', level: 'beginner' as const, sources: [{ source_id: 'src:t/a', role: 'required' as const }], units: [], review: { status: 'draft' as const }, requires_clearance: true } as never;
  assert.ok(codes(set([choice()], { courses: [course] }), 'error').includes('unknown_key'));
});

test('проверенный курс не может содержать черновик; такой курс не публикуется', () => {
  const draft = choice({ review: { status: 'draft' } });
  const course = { id: 'crs:a', title: 'A', level: 'beginner' as const, sources: [{ source_id: 'src:t/a', role: 'required' as const }], units: [{ id: 'unit:1', title: 'U', lessons: [{ id: 'lsn:1', title: 'L', exercise_ids: [draft.id] }] }], review: { status: 'verified' as const, level: 'editorial' as const, reviewer: 'я', reviewed_at: '2026-12-02' } };
  assert.ok(codes(set([draft], { courses: [course] }), 'error').includes('verified_course_draft_item'));
  assert.throws(() => buildBundle(set([draft], { courses: [course] })));
});

test('таблица соответствий: пропавший или битый прежний id — ошибка', () => {
  const s = set([choice()]);
  s.idMap = [];
  assert.ok(codes(s, 'error').includes('idmap_missing'));
  const s2 = set([choice()]);
  s2.idMap.push({ legacy_id: 'zzz', new_id: 'ex:нет', kind: 'question' });
  assert.ok(codes(s2, 'error').includes('idmap_dangling'));
});

test('ссылка на несуществующий источник — ошибка', () => {
  assert.ok(codes(set([choice({ source_refs: [{ source_id: 'src:нет', verified: true }] })]), 'error').includes('source_missing'));
});

test('сверенная ссылка требует пометки «на чём сверено», источник — проверенных выходных данных', () => {
  const noNote = choice({ source_refs: [{ source_id: 'src:t/a', verified: true }] });
  assert.ok(codes(set([noNote]), 'error').includes('verified_no_evidence'));
  const s = set([choice()]);
  s.sources = [{ ...SRC, bibliography_status: 'unverified' }];
  assert.ok(codes(s, 'error').includes('verified_source_unverified'));
  const s2 = set([choice()]);
  s2.sources = [{ ...SRC, checked_at: undefined }];
  assert.ok(codes(s2, 'error').includes('source_verified_no_check'));
});

test('набор проверенных заданий: правильный ответ не должен жить на одной позиции', () => {
  const many = Array.from({ length: 24 }, (_, i) => choice({ id: `ex:p${i}`, legacy_ids: [`p${i}`], correct_index: i < 12 ? 0 : i % 3 }));
  assert.ok(codes(set(many), 'error').includes('set_position_bias'));
});

test('вводные карточки требуют источников; источник урока должен быть в курсе', () => {
  const ex = choice();
  const mk = (lesson: object, sources = [{ source_id: 'src:t/a', role: 'required' as const }]) => ({ id: 'crs:a', title: 'A', level: 'beginner' as const, sources, units: [{ id: 'unit:1', title: 'U', lessons: [{ id: 'lsn:1', title: 'L', origin: 'notebooklm' as const, exercise_ids: [ex.id], ...lesson }] }], review: { status: 'draft' as const } });
  assert.ok(codes(set([ex], { courses: [mk({ intro_cards: [{ heading: 'h', body: 'b' }] })] }), 'warning').includes('lesson_cards_no_source'));
  const vcourse = { ...mk({ intro_cards: [{ heading: 'h', body: 'b' }] }), review: { status: 'verified' as const, level: 'editorial' as const, reviewer: 'я', reviewed_at: '2026-12-02' } };
  assert.ok(codes(set([ex], { courses: [vcourse] }), 'error').includes('lesson_cards_no_source'));
  const verified = { ...mk({ source_ids: ['src:t/a'] }, []), review: { status: 'verified' as const, level: 'editorial' as const, reviewer: 'я', reviewed_at: '2026-12-02' } };
  assert.ok(codes(set([ex], { courses: [verified] }), 'error').includes('lesson_source_not_in_course'));
});

test('verified требует уровня проверки; экспертная проверка — заметок рецензента', () => {
  const noLevel = choice({ review: { status: 'verified', reviewer: 'я', reviewed_at: '2026-12-02' } });
  assert.ok(codes(set([noLevel]), 'error').includes('verified_no_level'));
  const expert = choice({ review: { status: 'verified', level: 'expert', reviewer: 'я', reviewed_at: '2026-12-02' } });
  assert.ok(codes(set([expert]), 'error').includes('expert_no_notes'));
  const ok = choice({ review: { status: 'verified', level: 'expert', reviewer: 'Имя, должность', reviewed_at: '2026-12-02', notes: 'Замечания учтены.' } });
  assert.deepEqual(validateContent(set([ok])), []);
});

test('упражнение sort: демо-фикстура NotebookLM валидна без ошибок', () => {
  const findings = validateContent(SORT_DEMO_CONTENT_SET);
  assert.deepEqual(findings.filter((x) => x.severity === 'error'), []);
});

test('упражнение sort: проверки категорий, карточек, объяснений, картинок и лишних ключей', () => {
  const badSort: SortExercise = {
    ...SORT_DEMO_EXERCISE,
    id: 'ex:sort-bad',
    prompt: ' ',
    categories: [{ id: 'a', label: 'Категория А' }],
    cards: [
      { id: 'k1', text: 'Карточка 1', category_id: 'missing', feedback: '', image: { file: '', alt: 'x' } },
      { id: 'k1', text: 'карточка 1!', category_id: 'a', feedback: 'Ок' },
    ],
  };
  const issues = checkSort(badSort).map((i) => i.code);
  for (const code of [
    'prompt_empty',
    'sort_categories_count',
    'sort_card_duplicate',
    'sort_card_category_missing',
    'sort_feedback_missing',
    'sort_image_invalid',
  ]) {
    assert.ok(issues.includes(code), code);
  }
  const sneaky = {
    ...SORT_DEMO_EXERCISE,
    id: 'ex:sort-sneaky',
    cards: SORT_DEMO_EXERCISE.cards.map((c, i) => (i === 0 ? { ...c, secret_hint: 'x' } : c)),
  } as unknown as Exercise;
  assert.ok(codes(set([sneaky]), 'error').includes('unknown_key'));
});

test('раздел может ссылаться на источники (unit.source_ids); несуществующий источник — ошибка', () => {
  const ex = choice();
  const mkCourse = (unitSourceIds: string[]) => ({
    id: 'crs:a',
    title: 'A',
    level: 'beginner' as const,
    sources: [{ source_id: 'src:t/a', role: 'required' as const }],
    units: [
      {
        id: 'unit:1',
        title: 'U',
        source_ids: unitSourceIds,
        lessons: [
          {
            id: 'lsn:1',
            title: 'L',
            origin: 'notebooklm' as const,
            intro_cards: [{ heading: 'H', body: 'B' }],
            source_ids: ['src:t/a'],
            exercise_ids: [ex.id],
            review: { status: 'verified' as const, level: 'editorial' as const, reviewer: 'я', reviewed_at: '2026-12-02' },
          },
          {
            id: 'lsn:draft',
            title: 'D',
            intro_cards: [{ heading: 'H', body: 'B' }],
            source_ids: ['src:t/a'],
            exercise_ids: [ex.id],
            review: { status: 'draft' as const },
          },
        ],
      },
    ],
    review: { status: 'verified' as const, level: 'editorial' as const, reviewer: 'я', reviewed_at: '2026-12-02' },
  });
  assert.deepEqual(codes(set([ex], { courses: [mkCourse(['src:t/a'])] }), 'error'), []);
  assert.ok(codes(set([ex], { courses: [mkCourse(['src:missing'])] }), 'error').includes('source_missing'));
  const site = buildSiteData(set([ex], { courses: [mkCourse(['src:t/a'])] }), 'v');
  assert.deepEqual(site.courses.a!.units[0]!.source_ids, ['src:t/a']);
  assert.deepEqual(site.courses.a!.units[0]!.lessons.map((l) => l.id), ['lsn:1']);
  assert.equal(site.courses.a!.units[0]!.lessons[0]!.origin, 'notebooklm');
});

test('origin урока: обязателен для опубликованных, "notebooklm" и "legacy" валидны, черновики не затрагиваются', () => {
  const ex = choice();
  const baseCourse = (lessonOver: Record<string, unknown>, courseStatus: 'verified' | 'draft' = 'verified') => ({
    id: 'crs:orig',
    title: 'Origin Test',
    level: 'beginner' as const,
    sources: [{ source_id: 'src:t/a', role: 'required' as const }],
    units: [
      {
        id: 'unit:orig-1',
        title: 'U',
        lessons: [
          {
            id: 'lsn:orig-1',
            title: 'L',
            intro_cards: [{ heading: 'H', body: 'B' }],
            source_ids: ['src:t/a'],
            exercise_ids: [ex.id],
            ...lessonOver,
          },
        ],
      },
    ],
    review: courseStatus === 'verified'
      ? { status: 'verified' as const, level: 'editorial' as const, reviewer: 'я', reviewed_at: '2026-12-02' }
      : { status: 'draft' as const },
  });

  // Опубликованный урок без origin -> ошибка
  assert.ok(codes(set([ex], { courses: [baseCourse({})] }), 'error').includes('lesson_origin_missing'));
  // Некорректное значение -> ошибка
  assert.ok(codes(set([ex], { courses: [baseCourse({ origin: 'manual' })] }), 'error').includes('lesson_origin_invalid'));
  // Оба допустимых значения проходят и попадают в SiteLesson
  for (const orig of ['notebooklm', 'legacy'] as const) {
    const s = set([ex], { courses: [baseCourse({ origin: orig })] });
    assert.deepEqual(codes(s, 'error'), []);
    const site = buildSiteData(s, 'v');
    assert.equal(site.courses.orig!.units[0]!.lessons[0]!.origin, orig);
  }
  // Черновики без origin и скрытые курсы со старым object-origin допустимы
  assert.deepEqual(codes(set([ex], { courses: [baseCourse({}, 'draft')] }), 'error'), []);
  assert.deepEqual(
    codes(set([ex], { courses: [baseCourse({ origin: { kind: 'legacy-course', ref: 'x' } }, 'draft')] }), 'error'),
    [],
  );
});
