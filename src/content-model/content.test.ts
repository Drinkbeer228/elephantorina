/**
 * Проверка перенесённого содержимого в `content/` против старого банка: ничего не потеряно,
 * каждый прежний id ведёт на новый, черновики не публикуются.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildBundle } from './bundle';
import { allExercises, allTerms, isVerified, validateContent } from './validate';
import { loadContent, ROOT } from '../../scripts/content/lib';
import { QUIZ_QUESTIONS } from '../bank/legacy/quizData';

const set = loadContent();
// Записи id-map, чьи задания и термины сняты (покрыты алиасом delete): таблица прежних id вечная, в банках их уже нет.
const deletedIds = new Set((set.aliases ?? []).filter((a) => a.type === 'delete').map((a) => a.from));
const retiredQ = set.idMap.filter((m) => m.kind === 'question' && deletedIds.has(m.new_id)).length;
const retiredT = set.idMap.filter((m) => m.kind === 'term' && deletedIds.has(m.new_id)).length;

test('в content/ нет ошибок проверки', () => {
  const errors = validateContent(set).filter((x) => x.severity === 'error');
  assert.deepEqual(errors.slice(0, 5), []);
});

test('перенесено всё: 284 ручных вопроса и случая, 16 без книги, 198 терминов', () => {
  const ex = allExercises(set);
  const tm = allTerms(set);
  const unassigned = set.banks.find((b) => b.path === 'bank/_unassigned.json')!.file.exercises;
  assert.equal(unassigned.length, 16);
  assert.equal(ex.filter((x) => !x.id.startsWith('ex:who-') && !x.id.startsWith('ex:anat-') && !x.id.startsWith('ex:ethol-') && !x.id.startsWith('ex:cult-') && !x.id.startsWith('ex:cons-') && !x.id.startsWith('ex:eco-') && !x.id.startsWith('ex:cogn-') && !x.id.startsWith('ex:tax-') && !x.id.startsWith('ex:vet-') && !x.id.startsWith('ex:gen-') && !x.id.startsWith('ex:pal-') && !x.id.startsWith('ex:una-') && !x.id.startsWith('ex:mini-') && !x.id.startsWith('ex:slon-')).length - unassigned.length + retiredQ, 284);
  assert.equal(retiredQ, 20);
  assert.equal(set.idMap.filter((m) => m.kind === 'question').length, 300, 'таблица прежних id: 300 вопросов цела');
  assert.equal(tm.filter((x) => !x.id.startsWith('tm:who-')).length + retiredT, 198);
  assert.equal(retiredT, 41);
  assert.equal(set.idMap.filter((m) => m.kind === 'term').length, 198, 'таблица прежних id: 198 терминов цела');
  assert.equal(set.sources.filter((x) => x.id.startsWith('src:elephantology/')).length, 63);
});

test('каждый вопрос старых тем (src/bank/topics) найден по прежнему id', () => {
  const map = new Map(set.idMap.map((m) => [m.legacy_id, m.new_id]));
  const dir = join(ROOT, 'src/bank/topics');
  let n = 0;
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.ts'))) {
    const text = readFileSync(join(dir, f), 'utf8');
    for (const m of text.matchAll(/\bid"?:\s*["']([^"']+)["']/g)) {
      n++;
      assert.ok(map.has(m[1]), `нет в таблице: ${m[1]} (${f})`);
    }
  }
  assert.ok(n >= 184);
  for (const q of QUIZ_QUESTIONS) assert.ok(map.has(q.id), `нет в таблице: ${q.id}`);
});

test('прежние id вопросов на термины (`term:<id>`) ведут на карточки', () => {
  const tq = set.idMap.filter((m) => m.kind === 'term_question');
  assert.ok(tq.length > 100);
  for (const m of tq) {
    assert.ok(m.legacy_id.startsWith('term:'));
    assert.ok(m.new_id.startsWith('tm:'));
    assert.equal(m.legacy_id.slice(5), m.new_id.slice(3));
  }
});

test('перенесённое из старого банка — только черновики и в публикацию не попадает', () => {
  const old = [...allExercises(set), ...allTerms(set)].filter((x) => !x.id.startsWith('ex:who-') && !x.id.startsWith('ex:anat-') && !x.id.startsWith('ex:ethol-') && !x.id.startsWith('ex:cult-') && !x.id.startsWith('ex:cons-') && !x.id.startsWith('ex:eco-') && !x.id.startsWith('ex:cogn-') && !x.id.startsWith('ex:tax-') && !x.id.startsWith('ex:vet-') && !x.id.startsWith('ex:gen-') && !x.id.startsWith('ex:pal-') && !x.id.startsWith('ex:una-') && !x.id.startsWith('ex:mini-') && !x.id.startsWith('ex:slon-') && !x.id.startsWith('tm:who-'));
  assert.equal(old.length, 300 + 198 - retiredQ - retiredT);
  assert.ok(old.every((x) => !isVerified(x)));
  const b = buildBundle(set);
  // Опубликовано «Слоноведение» (все 36 уроков, включая материалы бывшего пилота) и проверенные уроки ветеринарии.
  assert.ok([...b.exercises, ...b.terms].every((x) => x.id.includes(':who-') || x.id.startsWith('ex:slon-1-') || x.id.startsWith('ex:slon-2-') || x.id.startsWith('ex:slon-3-') || x.id.startsWith('ex:slon-4-') || x.id.startsWith('ex:slon-5-') || x.id.startsWith('ex:slon-6-') || x.id.startsWith('ex:slon-7-') || x.id.startsWith('ex:slon-8-') || x.id.startsWith('ex:slon-9-') || x.id.startsWith('ex:vet-xyl-') || x.id.startsWith('ex:vet-etor-') || x.id.startsWith('ex:vet-immob-') || x.id.startsWith('ex:vet-anesthesia-') || x.id.startsWith('ex:vet-position-') || x.id.startsWith('ex:vet-colic-') || x.id.startsWith('ex:vet-orphans-') || x.id.startsWith('ex:vet-eehv-') || x.id.startsWith('ex:vet-podiatry-') || x.id.startsWith('ex:vet-welfare-') || x.id.startsWith('ex:vet-transport-') || x.id.startsWith('ex:vet-monitoring-') || x.id.startsWith('ex:vet-quarantine-') || x.id.startsWith('ex:vet-emergency-')));
  assert.deepEqual(b.id_map, {});
});

test('у каждого перенесённого задания с книгой есть ссылка на источник-статью (не проверенная)', () => {
  // Задания, переписанные в курсах «Анатомия» и «Этология» под проверенные источники, ссылаются уже на статьи-источники (см. anatomy.test.ts).
  const rewritten = new Set(set.courses.filter((c) => c.id === 'crs:anatomy' || c.id === 'crs:ethogram' || c.id === 'crs:culture' || c.id === 'crs:ecology' || c.id === 'crs:conservation' || c.id === 'crs:cognition' || c.id === 'crs:taxonomy' || c.id === 'crs:veterinary' || c.id === 'crs:genomics' || c.id === 'crs:paleontology' || c.id === 'crs:unassigned').flatMap((c) => c.units.flatMap((u) => u.lessons.flatMap((l) => Object.keys(l.exercise_support ?? {})))));
  for (const { path, file } of set.banks) {
    if (path === 'bank/_unassigned.json' || path.startsWith('bank/pilot/') || path.endsWith('/_curated.json')) continue;
    for (const x of [...file.exercises, ...file.terms]) {
      if (rewritten.has(x.id)) continue;
      assert.equal(x.source_refs.length, 1, x.id);
      assert.equal(x.source_refs[0].verified, false);
      assert.equal(x.source_refs[0].source_id, file.source_id);
    }
  }
});
