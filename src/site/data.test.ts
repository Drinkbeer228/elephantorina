import test from 'node:test';
import assert from 'node:assert/strict';
import type { LangManifest } from '../content-model/siteData';
import {
  loadCourseOverlays,
  loadManifestCourses,
  selectOverlaySlugs,
} from './data';

test('selectOverlaySlugs filters requested slugs against language manifest', () => {
  const lm = {
    lang: 'en',
    courses: {},
    coverage: {
      exercises: { total: 0, translated: 0, editorial: 0, expert: 0 },
      terms: { total: 0, translated: 0, editorial: 0, expert: 0 },
      lessons: { total: 0, translated: 0, editorial: 0, expert: 0 },
      courses: { total: 0, translated: 0, editorial: 0, expert: 0 },
    },
    overlays: ['slonovedenie'],
    stale: [],
  } satisfies LangManifest;

  assert.deepEqual(selectOverlaySlugs(['slonovedenie', 'veterinary'], lm), ['slonovedenie']);
  assert.deepEqual(selectOverlaySlugs(['slonovedenie'], null), []);
  assert.deepEqual(selectOverlaySlugs([], lm), []);
});

test('loadManifestCourses and loadCourseOverlays reuse cached manifest and skip ru overlays', async () => {
  const originalFetch = globalThis.fetch;
  const calls: string[] = [];
  const manifestPayload = {
    schema: 'slonolingo.site/1',
    version: 'vtest123',
    courses: [
      { id: 'crs:a', slug: 'alpha', title: 'Alpha', subtitle: '', level: 'beginner', order: 1, status: 'draft', units: 1, lessons: 1, lesson_ids: [], exercises: { draft: 1, editorial: 0, expert: 0 }, terms: { draft: 0, editorial: 0, expert: 0 }, cards: 0, file: 'content/courses/alpha.json' },
      { id: 'crs:b', slug: 'beta', title: 'Beta', subtitle: '', level: 'clinical', order: 2, status: 'editorial', units: 1, lessons: 1, lesson_ids: [], exercises: { draft: 0, editorial: 1, expert: 0 }, terms: { draft: 0, editorial: 0, expert: 0 }, cards: 0, file: 'content/courses/beta.json' },
    ],
    sources: [],
    legacyBooks: {},
    stats: { courses: 2, units: 2, lessons: 2, exercises: { draft: 1, editorial: 1, expert: 0 }, terms: { draft: 0, editorial: 0, expert: 0 }, cards: 0, sources: 0, withheld: 0 },
  };
  const responses: Record<string, unknown> = {
    '/content/manifest.json': manifestPayload,
    '/content/courses/alpha.json?v=vtest123': { id: 'crs:a', slug: 'alpha', units: [] },
    '/content/courses/beta.json?v=vtest123': { id: 'crs:b', slug: 'beta', units: [] },
    '/content/i18n/en/manifest.json?v=vtest123': {
      lang: 'en',
      courses: {},
      coverage: {
        exercises: { total: 0, translated: 0, editorial: 0, expert: 0 },
        terms: { total: 0, translated: 0, editorial: 0, expert: 0 },
        lessons: { total: 0, translated: 0, editorial: 0, expert: 0 },
        courses: { total: 0, translated: 0, editorial: 0, expert: 0 },
      },
      overlays: ['alpha'],
      stale: [],
    },
    '/content/i18n/en/courses/alpha.json?v=vtest123': { lang: 'en', slug: 'alpha', units: {}, lessons: {}, exercises: {} },
  };

  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    calls.push(url);
    if (!(url in responses)) {
      return new Response('not found', { status: 404, headers: { 'content-type': 'text/plain' } });
    }
    return new Response(JSON.stringify(responses[url]), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    const ru = await loadCourseOverlays('ru');
    assert.deepEqual(ru, { langManifest: null, overlays: {} });
    assert.equal(calls.length, 0);

    const bundle = await loadManifestCourses();
    assert.equal(bundle.manifest.version, 'vtest123');
    assert.deepEqual(bundle.courses.map((c) => c.slug), ['alpha', 'beta']);

    const en = await loadCourseOverlays('en');
    assert.equal(en.langManifest?.lang, 'en');
    assert.ok(en.overlays.alpha);
    assert.equal(en.overlays.beta, null);

    // manifest.json fetched once, beta overlay never requested (absent from lm.overlays)
    assert.equal(calls.filter((u) => u === '/content/manifest.json').length, 1);
    assert.equal(calls.filter((u) => u.includes('/i18n/en/courses/beta.json')).length, 0);
    assert.equal(calls.filter((u) => u === '/content/i18n/en/manifest.json?v=vtest123').length, 1);

    // Repeated call hits URL cache with zero extra requests
    const before = calls.length;
    await loadCourseOverlays('en');
    assert.equal(calls.length, before);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
