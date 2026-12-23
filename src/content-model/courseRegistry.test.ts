import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../../scripts/content/lib';
import { buildSiteData } from './siteData';

test('автообнаружение content/path/ загружает все разделы, порядок и необязательные темы без course-registry.json', () => {
  const set = loadContent();
  assert.equal(set.courseRegistry, undefined, 'content/course-registry.json не должен требоваться');
  assert.equal(set.courses.length, 12);

  const slon = set.courses.find((c) => c.id === 'crs:slonovedenie');
  const vet = set.courses.find((c) => c.id === 'crs:veterinary');
  assert.ok(slon && vet);
  assert.equal(slon.theme?.biome, 'savanna');
  assert.equal(vet.theme?.biome, 'jungle');
  assert.ok((slon.order ?? 99) < (vet.order ?? 99));

  // Черновики не обязаны иметь theme.json — оформление полностью опционально.
  const anatomy = set.courses.find((c) => c.id === 'crs:anatomy');
  assert.ok(anatomy);
  assert.equal(anatomy.theme, undefined);
});

test('сохранность опубликованного среза: 120 уроков, 744 задания, 165 уроков Углублений скрыты', () => {
  const set = loadContent();
  const data = buildSiteData(set, 'v');
  assert.equal(data.manifest.stats.lessons, 120);
  const shownCount = data.manifest.stats.exercises.draft + data.manifest.stats.exercises.editorial + data.manifest.stats.exercises.expert;
  assert.equal(shownCount, 744);
  assert.deepEqual(data.manifest.courses.map((c) => c.slug), ['slonovedenie', 'veterinary']);

  const deepening = set.courses.filter((c) => c.id !== 'crs:slonovedenie' && c.id !== 'crs:veterinary');
  const deepeningLessons = deepening.reduce((sum, c) => sum + c.units.reduce((s, u) => s + u.lessons.length, 0), 0);
  assert.equal(deepeningLessons, 165);
  for (const c of deepening) {
    const slug = c.id.replace(/^crs:/, '');
    assert.equal(data.courses[slug], undefined, `черновой курс Углублений ${slug} не должен публиковаться`);
  }
});
