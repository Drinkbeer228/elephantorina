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

test('в content/ нет ошибок проверки', () => {
  const errors = validateContent(set).filter((x) => x.severity === 'error');
  assert.deepEqual(errors.slice(0, 5), []);
});

test('перенесено всё: 284 ручных вопроса и случая, 16 без книги, 198 терминов', () => {
  const ex = allExercises(set);
  const tm = allTerms(set);
  const unassigned = set.banks.find((b) => b.path === 'bank/_unassigned.json')!.file.exercises;
  assert.equal(unassigned.length, 16);
  assert.equal(ex.length - unassigned.length, 284);
  assert.equal(tm.length, 198);
  assert.equal(set.sources.length, 63);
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

test('после переноса всё — черновики, публикуемая сборка пуста', () => {
  const items = [...allExercises(set), ...allTerms(set)];
  assert.ok(items.every((x) => !isVerified(x)));
  const b = buildBundle(set);
  assert.equal(b.exercises.length + b.terms.length + b.courses.length + b.sources.length, 0);
  assert.deepEqual(b.id_map, {});
});

test('у каждого перенесённого задания с книгой есть ссылка на источник-статью (не проверенная)', () => {
  for (const { path, file } of set.banks) {
    if (path === 'bank/_unassigned.json') continue;
    for (const x of [...file.exercises, ...file.terms]) {
      assert.equal(x.source_refs.length, 1, x.id);
      assert.equal(x.source_refs[0].verified, false);
      assert.equal(x.source_refs[0].source_id, file.source_id);
    }
  }
});
