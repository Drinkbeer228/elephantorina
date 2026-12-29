import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { SiteSource } from '../content-model/siteData';
import { setLang, getLang } from './i18n';
import { LessonOriginNotice } from './LessonPage';
import { dedupeSources, sourceBibLabel } from './ui';

test('LessonOriginNotice: не отображает название инструмента подготовки материала (RU и EN)', () => {
  const prev = getLang();
  try {
    setLang('ru');
    assert.equal(renderToStaticMarkup(createElement(LessonOriginNotice, { origin: 'notebooklm' })), '');
    setLang('en');
    assert.equal(renderToStaticMarkup(createElement(LessonOriginNotice, { origin: 'notebooklm' })), '');
    assert.equal(renderToStaticMarkup(createElement(LessonOriginNotice, { origin: 'legacy' })), '');
    assert.equal(renderToStaticMarkup(createElement(LessonOriginNotice, {})), '');
  } finally {
    setLang(prev);
  }
});

test('dedupeSources: убирает дубли по id, DOI и названию+году, но сохраняет разные работы одного автора', () => {
  const base = { rights: 'link_only' as const, bibliography_status: 'verified' as const, used_in: [] as SiteSource['used_in'] };
  const map = new Map<string, SiteSource>([
    ['src:a', { ...base, id: 'src:a', title: 'Same Paper', authors: ['Smith A.'], year: 2020, doi: '10.1000/abc', kind: 'paper' }],
    ['src:a-dup-doi', { ...base, id: 'src:a-dup-doi', title: 'Same Paper (Copy)', authors: ['Smith A.'], year: 2020, doi: 'https://doi.org/10.1000/ABC', kind: 'paper' }],
    ['src:b', { ...base, id: 'src:b', title: 'Field Notes.pdf', authors: ['Jones B.'], year: 2019, kind: 'paper' }],
    ['src:b-dup-title', { ...base, id: 'src:b-dup-title', title: 'field notes', authors: ['Jones B.'], year: 2019, kind: 'paper' }],
    ['src:poole-poaching', { ...base, id: 'src:poole-poaching', title: 'Poole 1989 The effect of poaching on elephant populations.pdf', authors: ['Poole J. H.'], year: 1989, kind: 'paper' }],
    ['src:poole-guarding', { ...base, id: 'src:poole-guarding', title: '1989 Poole mate guarding reproductive success female choice african elephants.pdf', authors: ['Poole J. H.'], year: 1989, doi: '10.1016/0003-3472(89)90068-7', kind: 'paper' }],
  ]);

  const deduped = dedupeSources(
    ['src:a', 'src:a', 'src:a-dup-doi', 'src:b', 'src:b-dup-title', 'src:poole-poaching', 'src:poole-guarding', 'src:missing'],
    map,
  );

  assert.deepEqual(
    deduped.map((x) => x.id),
    ['src:a', 'src:b', 'src:poole-poaching', 'src:poole-guarding', 'src:missing'],
  );

  const l1 = sourceBibLabel(map.get('src:poole-poaching'), 'src:poole-poaching');
  const l2 = sourceBibLabel(map.get('src:poole-guarding'), 'src:poole-guarding');
  assert.notEqual(l1, l2);
  assert.ok(!l1.endsWith('.pdf'));
  assert.ok(!l2.endsWith('.pdf'));
  assert.ok(l1.includes('Poole J. H., 1989'));
  assert.ok(l2.includes('Poole J. H., 1989'));
  assert.equal(sourceBibLabel(undefined, 'src:missing'), 'missing');
});
