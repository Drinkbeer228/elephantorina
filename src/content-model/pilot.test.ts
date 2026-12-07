/**
 * Пилотный курс «Кто такой слон?»: проверки состава, источников и качества вариантов.
 * Требования строже общих: у пилота нет права на «терпимые» нарушения.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBundle } from './bundle';
import { checkExercise, lengthCue } from './quality';
import { allExercises, allTerms, isVerified, validateContent } from './validate';
import type { ContentSet, Exercise, Term } from './types';
import { loadContent } from '../../scripts/content/lib';

const set = loadContent();
const COURSE_ID = 'crs:who-is-the-elephant';
const course = set.courses.find((c) => c.id === COURSE_ID)!;
const lessons = course.units.flatMap((u) => u.lessons);
const exById = new Map(allExercises(set).map((e) => [e.id, e]));
const tmById = new Map(allTerms(set).map((t) => [t.id, t]));
const pilotEx = lessons.flatMap((l) => l.exercise_ids.map((id) => exById.get(id)!));
const pilotTerms = [...tmById.values()].filter((t) => t.id.startsWith('tm:who-'));
const texts = (e: Exercise) => (e.type === 'single_choice' ? e.options : e.options.map((o) => o.text));
const correctIdx = (e: Exercise) => (e.type === 'single_choice' ? [e.correct_index] : e.options.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0));
const asVerified = (s: ContentSet): ContentSet => {
  const v = <T extends Exercise | Term>(x: T): T => (x.id.startsWith('ex:who-') || x.id.startsWith('tm:who-') ? { ...x, review: { status: 'verified', level: 'editorial', reviewer: 'проверка', reviewed_at: '2026-12-02' } } : x);
  return { ...s, courses: s.courses.map((c) => (c.id === COURSE_ID ? { ...c, review: { status: 'verified', level: 'editorial', reviewer: 'проверка', reviewed_at: '2026-12-02' } } : c)), banks: s.banks.map((b) => ({ ...b, file: { ...b.file, exercises: b.file.exercises.map(v), terms: b.file.terms.map(v) } })) };
};

test('состав курса: 4 раздела, 8 уроков, по 6 упражнений в уроке, термины', () => {
  assert.equal(course.units.length, 4);
  assert.equal(lessons.length, 8);
  for (const l of lessons) {
    assert.equal(l.exercise_ids.length, 6, l.id);
    assert.ok((l.intro_cards?.length ?? 0) >= 2, l.id);
    assert.ok(l.source_ids && l.source_ids.length >= 1, l.id);
  }
  assert.equal(pilotEx.length, 48);
  assert.ok(pilotTerms.length >= 10);
  assert.ok(pilotEx.every(Boolean));
});

test('пилот проходит все правила проверенного содержимого (проверка «как будто verified»)', () => {
  const errors = validateContent(asVerified(set)).filter((x) => x.severity === 'error');
  assert.deepEqual(errors.slice(0, 5), []);
});

test('у каждого задания и термина сверенные источники, и они входят в источники урока', () => {
  for (const l of lessons) {
    const lessonSources = new Set(l.source_ids);
    for (const id of l.exercise_ids) {
      const e = exById.get(id)!;
      assert.ok(e.source_refs.length >= 1, id);
      for (const r of e.source_refs) {
        assert.equal(r.verified, true, id);
        assert.ok(r.evidence_note && r.basis, id);
        assert.ok(lessonSources.has(r.source_id), `${id}: источник ${r.source_id} не указан у урока ${l.id}`);
      }
    }
  }
  for (const t of pilotTerms) assert.ok(t.source_refs.every((r) => r.verified && r.evidence_note), t.id);
});

test('варианты: строго по качеству, без допусков', () => {
  for (const e of pilotEx) {
    const issues = checkExercise(e);
    assert.deepEqual(issues, [], e.id);
    const t = texts(e);
    const wrong = t.filter((_, i) => !correctIdx(e).includes(i));
    const cue = lengthCue(t[correctIdx(e)[0]], wrong);
    assert.ok(cue.ratio <= 1.25, `${e.id}: правильный длиннее неверных в ${cue.ratio.toFixed(2)} раза`);
    assert.ok(cue.shortest >= 0.5, `${e.id}: есть слишком короткий неверный вариант`);
    if (e.type === 'single_choice') {
      assert.equal(e.options.length, 4, e.id);
      assert.ok(e.option_notes && e.option_notes.length === 4 && e.option_notes[e.correct_index] === null, e.id);
      assert.ok(e.option_notes.every((n, i) => (i === e.correct_index ? n === null : !!n)), `${e.id}: нужен разбор каждого неверного варианта`);
    } else {
      assert.equal(e.options.length, 3, e.id);
      assert.equal(e.options.filter((o) => o.correct).length, 1, e.id);
    }
  }
});

test('по набору: правильный ответ на разных позициях и не всегда самый длинный', () => {
  const choice = pilotEx.filter((e): e is Extract<Exercise, { type: 'single_choice' }> => e.type === 'single_choice');
  const pos = [0, 1, 2, 3].map((p) => choice.filter((e) => e.correct_index === p).length / choice.length);
  for (const share of pos) assert.ok(share >= 0.15 && share <= 0.35, `позиции: ${pos.join(', ')}`);
  const strict = pilotEx.filter((e) => lengthCue(texts(e)[correctIdx(e)[0]], texts(e).filter((_, i) => i !== correctIdx(e)[0])).strictLongest).length;
  assert.ok(strict / pilotEx.length <= 0.35, `правильный самый длинный в ${strict} из ${pilotEx.length}`);
});

test('нет шаблонных подсказок в тексте вариантов', () => {
  for (const e of pilotEx) {
    for (const t of texts(e)) {
      assert.ok(!/все перечисленн|ни один из перечисленн|всё вышеперечисленн/i.test(t), `${e.id}: «${t}»`);
      assert.ok(!/(^|\s)(всегда|никогда|исключительно|абсолютно)(\s|$)/i.test(t), `${e.id}: абсолютное слово в «${t}»`);
    }
  }
});

test('интерфейсный текст пилота без латиницы', () => {
  const ui = (s: string) => s.replace(/\$[^$]*\$/g, '');
  const bad = (s: string) => /[A-Za-z]/.test(ui(s));
  for (const e of pilotEx) {
    const all = e.type === 'single_choice' ? [e.prompt, e.explanation, ...e.options, ...(e.option_notes ?? [])] : [e.title, e.situation, ...e.options.flatMap((o) => [o.text, o.feedback])];
    for (const s of all) if (s) assert.ok(!bad(s), `${e.id}: латиница в «${s}»`);
  }
  for (const l of lessons) for (const c of l.intro_cards ?? []) assert.ok(!bad(c.heading + c.body), `${l.id}: латиница в карточке`);
  for (const t of pilotTerms) assert.ok(!bad(t.term + t.definition), t.id);
});

test('пилот: курс, задания и термины проверены (verified) и попадают в публикуемую сборку', () => {
  assert.equal(course.review.status, 'verified');
  assert.ok(pilotEx.every(isVerified));
  assert.ok(pilotTerms.every(isVerified));
  const b = buildBundle(set);
  assert.deepEqual(b.courses.map((c) => c.id).sort(), ['crs:slonovedenie', COURSE_ID].sort());
  assert.equal(b.exercises.length, 48 + 28 + 35 + 21 + 35 + 21 + 14 + 14 + 14 + 28 + 5 + 2); // 28 — этап 1 «Слоноведения», 7 — седация и анестезия из ветеринарии
  assert.equal(b.terms.length, pilotTerms.length);
  // в сборку входят только источники, на которые ссылается проверенное
  assert.ok(b.sources.every((s) => s.bibliography_status === 'verified'));
  assert.ok(b.sources.length >= 9);
});

test('старые черновики, которые заменены, остаются черновиками и помечены', () => {
  for (const e of pilotEx) for (const r of e.replaces ?? []) {
    const old = exById.get(r)!;
    assert.ok(old && !isVerified(old), r);
    assert.match(old.review.notes ?? '', /Заменено/, r);
  }
});

test('пилот проверен на редакционном уровне, не экспертном', () => {
  for (const x of [...pilotEx, ...pilotTerms, course]) {
    assert.equal(x.review.level, 'editorial');
    assert.match(x.review.notes ?? '', /не независимая|нет независимой|ещё впереди/i);
  }
});

test('страница просмотра актуальна и содержит весь курс', async () => {
  const { readFileSync } = await import('node:fs');
  const { renderReviewPage } = await import('./reviewPage');
  const { CONTENT } = await import('../../scripts/content/lib');
  const html = renderReviewPage(set, COURSE_ID);
  assert.equal(readFileSync(`${CONTENT}/pilot/review.html`, 'utf8'), html, 'запустите npm run content:review-page');
  for (const e of pilotEx) assert.ok(html.includes(`id="${e.id}"`), e.id);
  for (const l of lessons) assert.ok(html.includes(`id="${l.id}"`), l.id);
  for (const t of pilotTerms) assert.ok(html.includes(`id="${t.id}"`), t.id);
  assert.match(html, /не независимая экспертная рецензия/);
});
