import test from 'node:test';
import assert from 'node:assert/strict';
import { runLibraryCheck } from '../../scripts/workshop/library-check';

test('научная библиотека: карта связей чиста, оригиналы не попали в public/', () => {
  const res = runLibraryCheck({ writeSummary: false });
  assert.equal(res.exitCode, 0, res.report);
  assert.equal(res.summary.sourcesTotal, 263);
  assert.equal(res.summary.articlesRu, 63);
  assert.equal(res.summary.errors.length, 0);
});
