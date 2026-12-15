import test from 'node:test';
import assert from 'node:assert/strict';
import { loadContent } from '../../scripts/content/lib';
import { findRegistryCourse, resolveCourseOrder, resolveRegistryBiome } from './courseRegistry';
import { buildSiteData } from './siteData';

test('реестр курсов покрывает все курсы проекта и задаёт биомы и порядок', () => {
  const set = loadContent();
  assert.ok(set.courseRegistry, 'content/course-registry.json должен загружаться');
  for (const c of set.courses) {
    const entry = findRegistryCourse(set.courseRegistry, c.id);
    assert.ok(entry, `курс ${c.id} отсутствует в course-registry.json`);
    assert.ok(entry.biome === 'savanna' || entry.biome === 'jungle');
  }
  assert.equal(resolveRegistryBiome(set.courseRegistry, 'veterinary'), 'jungle');
  assert.equal(resolveRegistryBiome(set.courseRegistry, 'slonovedenie'), 'savanna');
  assert.ok(resolveCourseOrder(set.courseRegistry, 'slonovedenie') < resolveCourseOrder(set.courseRegistry, 'veterinary'));
});

test('сохранность опубликованного среза: 93 урока, 582 задания, 165 уроков Углублений скрыты', () => {
  const set = loadContent();
  const data = buildSiteData(set, 'v');
  assert.equal(data.manifest.stats.lessons, 93);
  const shownCount = data.manifest.stats.exercises.draft + data.manifest.stats.exercises.editorial + data.manifest.stats.exercises.expert;
  assert.equal(shownCount, 582);
  assert.deepEqual(data.manifest.courses.map((c) => c.slug), ['slonovedenie', 'veterinary']);

  const deepening = set.courses.filter((c) => c.id !== 'crs:slonovedenie' && c.id !== 'crs:veterinary');
  const deepeningLessons = deepening.reduce((sum, c) => sum + c.units.reduce((s, u) => s + u.lessons.length, 0), 0);
  assert.equal(deepeningLessons, 165);
  for (const c of deepening) {
    const slug = c.id.replace(/^crs:/, '');
    assert.equal(data.courses[slug], undefined, `черновой курс Углублений ${slug} не должен публиковаться`);
  }
});
