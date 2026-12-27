import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isScrollableY,
  readCachedAncestorMetrics,
  shouldPreventDocumentOverscroll,
} from './overscrollGuard';

const longDoc = { scrollTop: 0, scrollHeight: 2400, clientHeight: 844 };

test('blocks pulling down at top of document (pull-to-refresh)', () => {
  assert.equal(
    shouldPreventDocumentOverscroll({
      dx: 0,
      dy: 18,
      doc: { ...longDoc, scrollTop: 0 },
      ancestors: [],
    }),
    true,
  );
});

test('allows dragging up at top of document so normal scroll down works', () => {
  assert.equal(
    shouldPreventDocumentOverscroll({
      dx: 0,
      dy: -18,
      doc: { ...longDoc, scrollTop: 0 },
      ancestors: [],
    }),
    false,
  );
});

test('allows both directions in middle of document', () => {
  const midDoc = { ...longDoc, scrollTop: 500 };
  assert.equal(shouldPreventDocumentOverscroll({ dx: 0, dy: 24, doc: midDoc, ancestors: [] }), false);
  assert.equal(shouldPreventDocumentOverscroll({ dx: 0, dy: -24, doc: midDoc, ancestors: [] }), false);
});

test('blocks pulling up at bottom of document (rubber-band overscroll)', () => {
  const bottomDoc = { scrollTop: 1556, scrollHeight: 2400, clientHeight: 844 };
  assert.equal(
    shouldPreventDocumentOverscroll({ dx: 0, dy: -14, doc: bottomDoc, ancestors: [] }),
    true,
  );
  assert.equal(
    shouldPreventDocumentOverscroll({ dx: 0, dy: 14, doc: bottomDoc, ancestors: [] }),
    false,
  );
});

test('allows inner scrollable container when it can still scroll', () => {
  const modalBody = { scrollTop: 120, scrollHeight: 900, clientHeight: 400, overflowY: 'auto' };
  assert.equal(
    shouldPreventDocumentOverscroll({
      dx: 0,
      dy: 16,
      doc: { ...longDoc, scrollTop: 0 },
      ancestors: [modalBody],
      hasFixedOverlay: true,
    }),
    false,
  );
  assert.equal(
    shouldPreventDocumentOverscroll({
      dx: 0,
      dy: -16,
      doc: { ...longDoc, scrollTop: 0 },
      ancestors: [modalBody],
      hasFixedOverlay: true,
    }),
    false,
  );
});

test('blocks overscroll chaining when inner modal container hits top or bottom boundary', () => {
  const atTopModal = { scrollTop: 0, scrollHeight: 900, clientHeight: 400, overflowY: 'auto' };
  const atBottomModal = { scrollTop: 500, scrollHeight: 900, clientHeight: 400, overflowY: 'auto' };

  assert.equal(
    shouldPreventDocumentOverscroll({
      dx: 0,
      dy: 12,
      doc: { ...longDoc, scrollTop: 200 },
      ancestors: [atTopModal],
      hasFixedOverlay: true,
    }),
    true,
  );
  assert.equal(
    shouldPreventDocumentOverscroll({
      dx: 0,
      dy: -12,
      doc: { ...longDoc, scrollTop: 200 },
      ancestors: [atBottomModal],
      hasFixedOverlay: true,
    }),
    true,
  );
});

test('never blocks horizontal swipes (unit pills, tables)', () => {
  assert.equal(
    shouldPreventDocumentOverscroll({
      dx: 24,
      dy: 4,
      doc: { ...longDoc, scrollTop: 0 },
      ancestors: [],
    }),
    false,
  );
});

test('isScrollableY requires scrollable overflow and excess height', () => {
  assert.equal(isScrollableY({ scrollTop: 0, scrollHeight: 500, clientHeight: 500, overflowY: 'auto' }), false);
  assert.equal(isScrollableY({ scrollTop: 0, scrollHeight: 600, clientHeight: 500, overflowY: 'hidden' }), false);
  assert.equal(isScrollableY({ scrollTop: 0, scrollHeight: 600, clientHeight: 500, overflowY: 'auto' }), true);
});

test('readCachedAncestorMetrics reads live scroll metrics using cached overflowY', () => {
  const el = { scrollTop: 40, scrollHeight: 900, clientHeight: 400 };
  const cached = [{ el, overflowY: 'auto' }];

  const first = readCachedAncestorMetrics(cached);
  assert.deepEqual(first, [{ scrollTop: 40, scrollHeight: 900, clientHeight: 400, overflowY: 'auto' }]);

  el.scrollTop = 0;
  const second = readCachedAncestorMetrics(cached);
  assert.deepEqual(second, [{ scrollTop: 0, scrollHeight: 900, clientHeight: 400, overflowY: 'auto' }]);
  assert.equal(
    shouldPreventDocumentOverscroll({
      dx: 0,
      dy: 12,
      doc: { ...longDoc, scrollTop: 100 },
      ancestors: second,
      hasFixedOverlay: true,
    }),
    true,
  );
});
