import test from 'node:test';
import assert from 'node:assert/strict';
import { unlockedLessons, unitReached, parseHash, href } from './logic';
import { articleOpen, completeLesson, emptyProgress } from './store';

const course = { units: [{ lessons: [{ id: 'a' }, { id: 'b' }] }, { lessons: [{ id: 'c' }, { id: 'd' }] }] };

test('новый курс: все опубликованные уроки открыты сразу, next указывает на первый', () => {
  const { open, next } = unlockedLessons(course, () => false);
  assert.deepEqual([...open].sort(), ['a', 'b', 'c', 'd']);
  assert.equal(next, 'a');
});

test('пройденные уроки сдвигают next на следующий непройденный через границу раздела', () => {
  const done = new Set(['a', 'b']);
  const { open, next } = unlockedLessons(course, (id) => done.has(id));
  assert.deepEqual([...open].sort(), ['a', 'b', 'c', 'd']);
  assert.equal(next, 'c');
});

test('старый прогресс с пропуском: все уроки открыты, next указывает на первый непройденный', () => {
  const done = new Set(['a', 'c']);
  const { open, next } = unlockedLessons(course, (id) => done.has(id));
  assert.deepEqual([...open].sort(), ['a', 'b', 'c', 'd']);
  assert.equal(next, 'b');
});

test('курс пройден: все открыты, следующего нет', () => {
  const { open, next } = unlockedLessons(course, () => true);
  assert.equal(open.size, 4);
  assert.equal(next, undefined);
});

test('справочник любого существующего раздела открыт сразу', () => {
  const c = { units: [{ id: 'u1', lessons: [{ id: 'a' }] }, { id: 'u2', lessons: [{ id: 'b' }] }] };
  assert.equal(unitReached(c, 'u1', () => false), true);
  assert.equal(unitReached(c, 'u2', () => false), true);
  assert.equal(unitReached(c, 'missing', () => false), false);
});

test('статьи библиотеки открыты сразу независимо от прогресса', () => {
  const section = { lessons: ['a', 'b'] };
  const done = (...ids: string[]) => ids.reduce((p, id) => completeLesson(p, id, 'c', 100), emptyProgress());
  assert.equal(articleOpen(section, done()), true);
  assert.equal(articleOpen(section, done('a')), true);
  assert.equal(articleOpen(section, done('a', 'b')), true);
  assert.equal(articleOpen(undefined, done()), true);
});

test('прежний адрес источника и «Все источники» разбираются', () => {
  assert.deepEqual(parseHash(href.library('src:rohland-2010')), { page: 'library', source: 'src:rohland-2010' });
  assert.deepEqual(parseHash(href.allSources), { page: 'library', all: true });
});
