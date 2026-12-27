import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCenteredListScrollTop,
  computeListEdgeFades,
  resolveCourseStepIndex,
  resolveFocusTrapIndex,
  shouldDismissOnBackdropClick,
} from './modulePickerLogic';

test('computeCenteredListScrollTop центрирует активный раздел и зажимает scrollTop в границах контейнера', () => {
  // Список помещается целиком (например, 4 раздела курса Ветеринария) -> 0
  assert.equal(
    computeCenteredListScrollTop({
      rowOffsetTop: 112,
      rowHeight: 56,
      listClientHeight: 280,
      listScrollHeight: 224,
    }),
    0,
  );

  // Первый раздел -> 0
  assert.equal(
    computeCenteredListScrollTop({
      rowOffsetTop: 0,
      rowHeight: 56,
      listClientHeight: 260,
      listScrollHeight: 540,
    }),
    0,
  );

  // Средний раздел -> ровно по центру видимого окна списка
  assert.equal(
    computeCenteredListScrollTop({
      rowOffsetTop: 224,
      rowHeight: 56,
      listClientHeight: 260,
      listScrollHeight: 540,
    }),
    122,
  );

  // Последний раздел -> зажат на maxScroll (540 - 260 = 280)
  assert.equal(
    computeCenteredListScrollTop({
      rowOffsetTop: 484,
      rowHeight: 56,
      listClientHeight: 260,
      listScrollHeight: 540,
    }),
    280,
  );
});

test('resolveFocusTrapIndex корректно зацикливает Tab и Shift+Tab внутри компактного диалога', () => {
  assert.equal(resolveFocusTrapIndex(0, 0, false), -1);
  assert.equal(resolveFocusTrapIndex(0, 4, false), 1);
  assert.equal(resolveFocusTrapIndex(3, 4, false), 0);
  assert.equal(resolveFocusTrapIndex(0, 4, true), 3);
  assert.equal(resolveFocusTrapIndex(2, 4, true), 1);
  // Фокус вне списка -> крайний элемент по направлению
  assert.equal(resolveFocusTrapIndex(-1, 4, false), 0);
  assert.equal(resolveFocusTrapIndex(-1, 4, true), 3);
});

test('shouldDismissOnBackdropClick закрывает только по прямому тапу вне окна и не мешает прыжку', () => {
  assert.equal(
    shouldDismissOnBackdropClick({
      isDirectBackdropTarget: true,
      pointerStartedInsideDialog: false,
      isJumping: false,
    }),
    true,
  );
  assert.equal(
    shouldDismissOnBackdropClick({
      isDirectBackdropTarget: false,
      pointerStartedInsideDialog: false,
      isJumping: false,
    }),
    false,
  );
  assert.equal(
    shouldDismissOnBackdropClick({
      isDirectBackdropTarget: true,
      pointerStartedInsideDialog: true,
      isJumping: false,
    }),
    false,
  );
  assert.equal(
    shouldDismissOnBackdropClick({
      isDirectBackdropTarget: true,
      pointerStartedInsideDialog: false,
      isJumping: true,
    }),
    false,
  );
});

test('computeListEdgeFades включает верхнее и нижнее затухание только там, где есть скрытый скролл', () => {
  assert.deepEqual(
    computeListEdgeFades({ scrollTop: 0, clientHeight: 300, scrollHeight: 280 }),
    { fadeTop: false, fadeBottom: false },
  );
  assert.deepEqual(
    computeListEdgeFades({ scrollTop: 0, clientHeight: 260, scrollHeight: 540 }),
    { fadeTop: false, fadeBottom: true },
  );
  assert.deepEqual(
    computeListEdgeFades({ scrollTop: 120, clientHeight: 260, scrollHeight: 540 }),
    { fadeTop: true, fadeBottom: true },
  );
  assert.deepEqual(
    computeListEdgeFades({ scrollTop: 280, clientHeight: 260, scrollHeight: 540 }),
    { fadeTop: true, fadeBottom: false },
  );
});

test('resolveCourseStepIndex циклически переключает курсы влево и вправо', () => {
  assert.equal(resolveCourseStepIndex(0, 0, 1), -1);
  assert.equal(resolveCourseStepIndex(0, 1, 1), 0);
  assert.equal(resolveCourseStepIndex(0, 1, -1), 0);
  assert.equal(resolveCourseStepIndex(0, 2, 1), 1);
  assert.equal(resolveCourseStepIndex(1, 2, 1), 0);
  assert.equal(resolveCourseStepIndex(0, 2, -1), 1);
  assert.equal(resolveCourseStepIndex(1, 2, -1), 0);
  assert.equal(resolveCourseStepIndex(2, 3, 1), 0);
  assert.equal(resolveCourseStepIndex(-1, 3, -1), 2);
});

