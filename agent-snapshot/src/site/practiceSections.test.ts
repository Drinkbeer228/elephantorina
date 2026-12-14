import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../../scripts/content/lib';
import { buildSiteData } from '../content-model/siteData';
import { unitColor, unitProgress } from './header';
import { href, parseHash } from './logic';
import {
  PRACTICE_COURSE_SLUG,
  buildPracticeSections,
  practiceSectionForLesson,
  resolvePracticeSection,
} from './practiceSections';
import { PRACTICE_DIRECTIONS } from './practiceCatalog';
import { emptyProgress } from './store';

const data = buildSiteData(loadContent(), 'v');
const course = data.courses[PRACTICE_COURSE_SLUG]!;
const courseIdx = data.manifest.courses.findIndex((c) => c.slug === PRACTICE_COURSE_SLUG);
const sections = buildPracticeSections(course, courseIdx);

test('разделы Практики один к одному повторяют разделы Пути: число, порядок, id', () => {
  assert.equal(sections.length, 9);
  assert.deepEqual(sections.map((s) => s.unit.id), course.units.map((u) => u.id));
  assert.deepEqual(sections.map((s) => s.unit.id), Array.from({ length: 9 }, (_, i) => `unit:slon-${i + 1}`));
  assert.deepEqual(sections.map((s) => s.n), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(sections.map((s) => s.slug), Array.from({ length: 9 }, (_, i) => `slon-${i + 1}`));
  assert.equal(new Set(sections.map((s) => s.slug)).size, 9);
});

test('идентичность пар: цвет раздела Практики равен цвету того же раздела на Пути для всех 9 этапов', () => {
  assert.ok(courseIdx >= 0);
  sections.forEach((s, i) => assert.equal(s.color, unitColor(courseIdx, i), s.unit.id));
  assert.equal(new Set(sections.map((s) => s.color)).size, 9);
});

test('резолв маршрута: короткий id, полный id и мягкий откат на каталог', () => {
  assert.equal(resolvePracticeSection(sections, 'slon-1')?.unit.id, 'unit:slon-1');
  assert.equal(resolvePracticeSection(sections, 'slon-9')?.unit.id, 'unit:slon-9');
  assert.equal(resolvePracticeSection(sections, 'unit:slon-3')?.unit.id, 'unit:slon-3');
  assert.equal(resolvePracticeSection(sections, undefined), null);
  assert.equal(resolvePracticeSection(sections, ''), null);
  assert.equal(resolvePracticeSection(sections, 'slon-10'), null);
  assert.equal(resolvePracticeSection(sections, 'slon-0'), null);
});

test('старые ссылки #/practice/<направление> открывают каталог, а не раздел', () => {
  assert.equal(PRACTICE_DIRECTIONS.length, 4);
  for (const dir of PRACTICE_DIRECTIONS) {
    const route = parseHash(`#/practice/${dir}`);
    assert.deepEqual(route, { page: 'practice', id: dir });
    assert.equal(resolvePracticeSection(sections, dir), null, dir);
  }
});

test('маршруты: каталог, раздел, ссылки из Пути', () => {
  assert.deepEqual(parseHash('#/practice'), { page: 'practice' });
  assert.deepEqual(parseHash('#/practice/slon-1'), { page: 'practice', id: 'slon-1' });
  assert.deepEqual(parseHash('#/station/slon-2'), { page: 'practice', id: 'slon-2' });
  assert.equal(href.practiceUnit('unit:slon-4'), '#/practice/slon-4');
  for (const s of sections) {
    const route = parseHash(href.practiceUnit(s.unit.id));
    assert.deepEqual(route, { page: 'practice', id: s.slug });
    assert.equal(resolvePracticeSection(sections, s.slug)?.unit.id, s.unit.id);
  }
});

test('счёт изученных уроков раздела берётся из Progress.lessons, без отдельного хранилища', () => {
  const p = emptyProgress();
  const first = sections[0]!;
  assert.equal(unitProgress(first.unit, p).done, 0);
  assert.equal(unitProgress(first.unit, p).total, first.unit.lessons.length);
  const [a, b] = first.unit.lessons;
  p.lessons[a!.id] = { done: true, best: 100, n: 1, at: '2026-01-01T00:00:00Z' };
  p.lessons[b!.id] = { done: false, best: 40, n: 1, at: '2026-01-01T00:00:00Z' };
  assert.equal(unitProgress(first.unit, p).done, 1);
  assert.equal(unitProgress(sections[1]!.unit, p).done, 0);
});

test('урок находит свой раздел Практики; неизвестный урок раздела не имеет', () => {
  for (const s of sections) {
    for (const l of s.unit.lessons) assert.equal(practiceSectionForLesson(sections, l.id)?.unit.id, s.unit.id, l.id);
  }
  assert.equal(practiceSectionForLesson(sections, 'lsn:нет-такого'), null);
});

test('в разделах Практики нет собственных заголовков: название берётся из Пути', () => {
  for (const s of sections) assert.ok(s.unit.title.trim().length > 0, s.unit.id);
  assert.equal(sections.reduce((n, s) => n + s.unit.lessons.length, 0), course.units.flatMap((u) => u.lessons).length);
});
