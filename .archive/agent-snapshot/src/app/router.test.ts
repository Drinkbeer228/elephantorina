import test from 'node:test';
import assert from 'node:assert/strict';
import { href, incomingHash, isStationMode, parseHash, type Route } from './router';

test('routes round-trip', () => {
  const routes: Route[] = [
    { kind: 'home' },
    { kind: 'home', station: true },
    { kind: 'book', id: 'anatomy/muscular-hydrostat-and-trunk-biomechanics' },
    { kind: 'terms', id: 'ecology/ecosystem-breakdown-syndrome' },
    { kind: 'test', scope: 'book', id: 'ecology/ecosystem-breakdown-syndrome', mode: 'exam' },
    { kind: 'test', scope: 'mix', discipline: 'anatomy', mode: 'practice' },
    { kind: 'test', scope: 'mix', discipline: null, mode: 'exam' },
    { kind: 'test', scope: 'mistakes', mode: 'practice' },
    { kind: 'practice' },
    { kind: 'practice', id: 'ethogram-body-signals' },
    { kind: 'practice', id: 'pc-rotation-safety' },
    { kind: 'practice', id: 'coprology-diet-diagnostics' },
    { kind: 'practice', station: true },
    { kind: 'practice', id: 'ethogram-body-signals', station: true },
    { kind: 'station' },
    { kind: 'station', id: 'pc-rotation-safety' },
    { kind: 'list' },
  ];
  for (const r of routes) assert.deepEqual(parseHash(href(r)), r);
});

test('garbage goes home', () => {
  assert.deepEqual(parseHash('#/book/../../etc'), { kind: 'home' });
  assert.deepEqual(parseHash(''), { kind: 'home' });
});

test('incoming links from the library', () => {
  const map = (l: string | null) => (l === 'lesson-3-18-1' ? 'anatomy/trunk' : null);
  assert.equal(incomingHash('?book=anatomy/muscular-hydrostat-and-trunk-biomechanics', map), '#/book/anatomy/muscular-hydrostat-and-trunk-biomechanics');
  assert.equal(incomingHash('?course=track-4-evolution&lesson=lesson-3-18-1', map), '#/book/anatomy/trunk');
  assert.equal(incomingHash('?course=x&lesson=unknown', map), '#/');
  assert.equal(incomingHash('?trainer=pc-rotation-safety', map), '#/practice/pc-rotation-safety');
  assert.equal(incomingHash('?trainer=pc-rotation-safety&mode=station', map), '#/practice/pc-rotation-safety?mode=station');
  assert.equal(incomingHash('?practice=unknown', map), '#/practice');
  assert.equal(incomingHash('', map), null);
});

test('isStationMode distinguishes standalone vs station mode routes and query params', () => {
  assert.equal(isStationMode(parseHash('#/'), ''), false);
  assert.equal(isStationMode(parseHash('#/practice'), ''), false);
  assert.equal(isStationMode(parseHash('#/practice/ethogram-body-signals'), ''), false);

  assert.equal(isStationMode(parseHash('#/station'), ''), true);
  assert.equal(isStationMode(parseHash('#/station/ethogram-body-signals'), ''), true);
  assert.equal(isStationMode(parseHash('#/practice?mode=station'), ''), true);
  assert.equal(isStationMode(parseHash('#/practice/pc-rotation-safety?mode=station'), ''), true);
  assert.equal(isStationMode(parseHash('#/practice/pc-rotation-safety'), '?mode=station'), true);
  assert.equal(isStationMode(parseHash('#/'), '?mode=station'), true);
});
