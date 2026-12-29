import test from 'node:test';
import assert from 'node:assert/strict';
import type { SiteUnit } from '../content-model/siteData';
import {
  computeCenteredListScrollTop,
  computeListEdgeFades,
  resolveCourseStepIndex,
  resolveFocusTrapIndex,
  resolvePickerCourseBiome,
  resolvePickerHeaderUnit,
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

test('resolvePickerHeaderUnit синхронизирует заголовок шапки с активным «Вы здесь», а в другом курсе показывает focusUnit', () => {
  const mkUnit = (id: string, title: string): SiteUnit => ({ id, title, source_ids: [], lessons: [] });
  const u1 = mkUnit('u1', 'Знакомство');
  const u3 = mkUnit('u3', 'Питание и работа организма');
  const v1 = mkUnit('v1', 'Осмотр');

  // В текущем курсе «Вы здесь» стоит на 03, тогда как focusUnit — на 01: шапка обязана показать 03.
  const currentCourseHeader = resolvePickerHeaderUnit({
    focusUnit: u1,
    items: [
      { unit: u1, unitIndex: 0, done: 0, total: 3, pct: 0, unlocked: true, completed: false, isHere: false, isFocus: true, status: 'active' },
      { unit: u3, unitIndex: 2, done: 0, total: 3, pct: 0, unlocked: true, completed: false, isHere: true, isFocus: false, status: 'here' },
    ],
  });
  assert.equal(currentCourseHeader?.id, 'u3');

  // При переключении стрелками на другой курс без «Вы здесь» шапка показывает focusUnit этого курса.
  const otherCourseHeader = resolvePickerHeaderUnit({
    focusUnit: v1,
    items: [
      { unit: v1, unitIndex: 0, done: 0, total: 2, pct: 0, unlocked: true, completed: false, isHere: false, isFocus: true, status: 'active' },
    ],
  });
  assert.equal(otherCourseHeader?.id, 'v1');
});

test('resolvePickerCourseBiome привязывает оформление ModulePicker к биому выбранного курса', () => {
  assert.equal(resolvePickerCourseBiome(undefined), 'neutral');
  assert.equal(resolvePickerCourseBiome({ slug: 'slonovedenie' }), 'savanna');
  assert.equal(resolvePickerCourseBiome({ slug: 'veterinary' }), 'jungle');
  assert.equal(resolvePickerCourseBiome({ slug: 'custom', biome: 'savanna' }), 'savanna');
  assert.equal(resolvePickerCourseBiome({ slug: 'custom', theme: { biome: 'jungle' } }), 'jungle');
  assert.equal(
    resolvePickerCourseBiome({ slug: 'slonovedenie', biome: 'savanna', theme: { biome: 'neutral' } }),
    'neutral',
  );
  assert.equal(resolvePickerCourseBiome({ slug: 'unknown-course' }), 'neutral');
});
