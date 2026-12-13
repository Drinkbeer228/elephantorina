import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PRACTICE_DIRECTIONS,
  validatePracticeMaterial,
  type PracticeMaterial,
} from '../content-model/practiceTypes';
import {
  PRACTICE_FILTERS,
  PRACTICE_MATERIALS,
  buildPracticeCatalog,
  filterPracticeDirections,
  resolvePracticeFilter,
} from './practiceCatalog';

test('каркас Практики содержит ровно 4 целевых направления и честное пустое состояние без придуманных материалов', () => {
  assert.deepEqual(PRACTICE_DIRECTIONS, [
    'human-elephant',
    'behavior-situations',
    'research-experiments',
    'elephant-stories',
  ]);
  assert.deepEqual(PRACTICE_FILTERS, ['all', ...PRACTICE_DIRECTIONS]);
  assert.equal(PRACTICE_MATERIALS.length, 0);

  const catalog = buildPracticeCatalog();
  assert.deepEqual(catalog.map((d) => d.id), [...PRACTICE_DIRECTIONS]);
  assert.ok(catalog.every((d) => d.materials.length === 0));
});

test('каталог Практики раскладывает проверенные материалы по их направлениям', () => {
  const sample: PracticeMaterial = {
    id: 'case:demo-1',
    direction: 'human-elephant',
    kind: 'case',
    title: 'Sample verified case',
    summary: 'Short verified summary.',
    sources: ['src:example-1'],
    quotes: [{ text: 'Verified quote.', sourceId: 'src:example-1', location: 'p. 12' }],
    reviewStatus: 'editorial',
  };

  assert.deepEqual(validatePracticeMaterial(sample), []);

  const catalog = buildPracticeCatalog([sample]);
  assert.equal(catalog.find((d) => d.id === 'human-elephant')!.materials.length, 1);
  assert.equal(catalog.find((d) => d.id === 'behavior-situations')!.materials.length, 0);
  assert.equal(catalog.find((d) => d.id === 'research-experiments')!.materials.length, 0);
  assert.equal(catalog.find((d) => d.id === 'elephant-stories')!.materials.length, 0);
});

test('валидатор единицы Практики требует опору на источники и заполненные поля', () => {
  const invalid: PracticeMaterial = {
    id: '',
    direction: 'research-experiments',
    kind: 'study',
    title: '',
    summary: '',
    sources: [],
    quotes: [{ text: '', sourceId: '' }],
    reviewStatus: 'draft',
  };
  const errors = validatePracticeMaterial(invalid);
  assert.ok(errors.includes('missing id'));
  assert.ok(errors.includes('missing title'));
  assert.ok(errors.includes('missing summary'));
  assert.ok(errors.includes('at least one source is required'));
  assert.ok(errors.includes('empty quote text'));
  assert.ok(errors.includes('quote missing sourceId'));
});

test('фильтрация направлений и разбор маршрутного идентификатора Практики', () => {
  const catalog = buildPracticeCatalog();
  assert.equal(filterPracticeDirections(catalog, 'all').length, 4);

  for (const id of PRACTICE_DIRECTIONS) {
    assert.equal(resolvePracticeFilter(id), id);
    const filtered = filterPracticeDirections(catalog, id);
    assert.deepEqual(filtered.map((d) => d.id), [id]);
  }

  // Архивные и неизвестные id мягко откатываются на 'all'
  assert.equal(resolvePracticeFilter(undefined), 'all');
  assert.equal(resolvePracticeFilter('atlas'), 'all');
  assert.equal(resolvePracticeFilter('who'), 'all');
  assert.equal(resolvePracticeFilter('find'), 'all');
  assert.equal(resolvePracticeFilter('calf'), 'all');
});
