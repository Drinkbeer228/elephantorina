import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGuideTabs,
  initialOpenLessonIds,
  nextGuideTabByKey,
  resolveActiveGuideTab,
  toggleLessonAccordion,
} from './guidebookNav';

test('buildGuideTabs: keeps order cards -> articles -> terms and hides zero counts', () => {
  assert.deepEqual(
    buildGuideTabs({ cardsCount: 28, articlesCount: 2, termsCount: 0 }),
    [
      { id: 'cards', count: 28 },
      { id: 'articles', count: 2 },
    ],
  );
  assert.deepEqual(
    buildGuideTabs({ cardsCount: 49, articlesCount: 8, termsCount: 3 }),
    [
      { id: 'cards', count: 49 },
      { id: 'articles', count: 8 },
      { id: 'terms', count: 3 },
    ],
  );
  assert.deepEqual(
    buildGuideTabs({ cardsCount: 0, articlesCount: 0, termsCount: 5 }),
    [{ id: 'terms', count: 5 }],
  );
  assert.deepEqual(
    buildGuideTabs({ cardsCount: 0, articlesCount: 0, termsCount: 0 }),
    [],
  );
});

test('resolveActiveGuideTab: picks first non-empty tab when current is absent or hidden', () => {
  const tabs = buildGuideTabs({ cardsCount: 28, articlesCount: 2, termsCount: 0 });
  assert.equal(resolveActiveGuideTab(tabs, null), 'cards');
  assert.equal(resolveActiveGuideTab(tabs, 'terms'), 'cards');
  assert.equal(resolveActiveGuideTab(tabs, 'articles'), 'articles');
  assert.equal(resolveActiveGuideTab([], 'cards'), null);
});

test('initialOpenLessonIds and toggleLessonAccordion manage accordion expansion without mutating input', () => {
  const open = initialOpenLessonIds(['l1', 'l2', 'l3']);
  assert.deepEqual([...open], ['l1']);

  const withSecond = toggleLessonAccordion(open, 'l2');
  assert.deepEqual([...open], ['l1']);
  assert.deepEqual([...withSecond].sort(), ['l1', 'l2']);

  const closedFirst = toggleLessonAccordion(withSecond, 'l1');
  assert.deepEqual([...closedFirst], ['l2']);

  assert.deepEqual([...initialOpenLessonIds([])], []);
});

test('nextGuideTabByKey supports ArrowLeft, ArrowRight, Home, and End with wrap-around', () => {
  const tabs = buildGuideTabs({ cardsCount: 49, articlesCount: 8, termsCount: 3 });
  assert.equal(nextGuideTabByKey(tabs, 'cards', 'ArrowRight'), 'articles');
  assert.equal(nextGuideTabByKey(tabs, 'terms', 'ArrowRight'), 'cards');
  assert.equal(nextGuideTabByKey(tabs, 'cards', 'ArrowLeft'), 'terms');
  assert.equal(nextGuideTabByKey(tabs, 'articles', 'ArrowLeft'), 'cards');
  assert.equal(nextGuideTabByKey(tabs, 'articles', 'Home'), 'cards');
  assert.equal(nextGuideTabByKey(tabs, 'cards', 'End'), 'terms');
  assert.equal(nextGuideTabByKey(tabs, 'cards', 'Enter'), null);
});
