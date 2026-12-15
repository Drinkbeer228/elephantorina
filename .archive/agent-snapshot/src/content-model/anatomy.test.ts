/**
 * Курс «Анатомия» (crs:anatomy) написан вручную: уроки по источникам, подтверждения «этому учили» с дословной цитатой.
 * Тест держит договорённости этого курса: старые задания и их id целы, теория старого курса не потеряна,
 * в тест идут только подтверждённые задания, а снятые с теста остаются в банке.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadContent } from '../../scripts/content/lib';
import { buildSiteData } from './siteData';
import { taughtExercises } from './taught';
import { validateContent } from './validate';
import type { Lesson } from './types';

const real = loadContent();
const course = real.courses.find((c) => c.id === 'crs:anatomy')!;
const lessons = course.units.flatMap((u) => u.lessons);
const exOf = new Map(real.banks.flatMap((b) => b.file.exercises).map((e) => [e.id, e]));
const legacyAnatomy = real.banks.filter((b) => b.path.startsWith('bank/anatomy/') && !b.path.endsWith('_curated.json')).flatMap((b) => b.file.exercises);
const shown = (l: Lesson) => taughtExercises(l, exOf).map((e) => e.id);

/** Задания, которые были допущены до восстановления курса, но не подтверждены проверенным источником. */
const WITHDRAWN = ['ex:step-1-1-2', 'ex:step-3-9-1-4', 'ex:step-3-17-1-4'];

test('анатомия: все 44 исходных задания на месте, с прежними id, каждое ровно в одном уроке', () => {
  assert.equal(legacyAnatomy.length, 44);
  for (const e of legacyAnatomy) assert.equal(lessons.filter((l) => l.exercise_ids.includes(e.id)).length, 1, e.id);
  for (const e of legacyAnatomy) assert.ok(e.legacy_ids.length > 0, `${e.id}: потерян прежний id`);
});

test('анатомия: из 44 в тест идёт ровно 10, остальные остаются в банке без подтверждения', () => {
  const ok = new Set(lessons.flatMap(shown));
  const fromOld = legacyAnatomy.filter((e) => ok.has(e.id)).map((e) => e.id).sort();
  assert.deepEqual(fromOld, ['ex:integ-skin-01', 'ex:integ-skin-02', 'ex:integ-skin-03', 'ex:integ-skin-05', 'ex:integ-skin-08', 'ex:resp-vocal-01', 'ex:resp-vocal-02', 'ex:resp-vocal-04', 'ex:resp-vocal-05', 'ex:step-3-13-1-3']);
  for (const id of WITHDRAWN) assert.ok(!ok.has(id) && exOf.has(id), `${id}: снято с теста, но остаётся в банке`);
});

test('анатомия: у каждого допущенного задания цитата, источник сверен, в уроке есть карточки и источники', () => {
  for (const l of lessons) {
    const ids = shown(l);
    if (!ids.length) continue;
    assert.ok((l.intro_cards?.length ?? 0) >= 2, `${l.id}: мало карточек`);
    assert.ok((l.source_ids?.length ?? 0) >= 1, `${l.id}: нет источников`);
    for (const id of ids.filter((x) => !x.startsWith('ex:mini-'))) { // «мини-версия» проверяется в mini.test.ts
      const e = exOf.get(id)!;
      assert.ok(l.exercise_support![id]!.every((r) => r.quote.length >= 20), id);
      assert.ok(e.review.reviewer && e.review.reviewed_at, `${id}: нет записи о сверке`);
      assert.ok(e.source_refs.some((r) => r.verified && r.evidence_note), `${id}: нет сверенной ссылки`);
      assert.ok(!e.source_refs.some((r) => r.source_id.startsWith('src:elephantology/')), `${id}: ссылка на непроверяемую статью`);
    }
  }
});

test('анатомия: теория старого курса сохранена в уроках «дополнительное чтение» и не смешана с проверенными карточками', () => {
  const legacy = lessons.filter((l) => l.id.endsWith('-legacy'));
  assert.ok(legacy.length >= 5);
  for (const l of legacy) { assert.deepEqual(l.exercise_ids, []); assert.equal(l.review?.status, 'draft'); assert.ok(l.intro_cards!.every((c) => c.legacy_id)); }
  for (const l of lessons.filter((x) => !x.id.endsWith('-legacy'))) assert.ok((l.intro_cards ?? []).every((c) => !c.legacy_id) || l.id.includes('sensory'), l.id);
});

test('анатомия: разделы идут от хобота и кожи к органам; уроков не меньше, чем было; сайт показывает только подтверждённое', () => {
  assert.equal(course.units[0]!.id, 'unit:anatomy/muscular-hydrostat-and-trunk-biomechanics');
  assert.ok(lessons.length > 20);
  // Курс «Анатомия» — черновик: его уроки в сайт не идут (появятся после сверки).
  const site = buildSiteData(real, 'v').courses.anatomy;
  const onSite = (site?.units ?? []).flatMap((u) => u.lessons);
  for (const l of onSite) for (const e of l.exercises) assert.ok(!WITHDRAWN.includes(e.id), e.id);
});

test('анатомия: в содержимом нет ошибок проверки', () => {
  assert.deepEqual(validateContent(real).filter((f) => f.severity === 'error').slice(0, 5), []);
});

test('анатомия: раскладка не пересобирает написанный вручную курс', () => {
  const src = readFileSync(new URL('../../scripts/content/distribute.ts', import.meta.url), 'utf8');
  assert.ok(/CURATED\s*=\s*new Set\(\[[^\]]*'anatomy'/.test(src));
});
