import test from 'node:test';
import assert from 'node:assert/strict';
import type { SiteCourse } from '../content-model/siteData';
import { ACTIVE_UNIT_LINE_OFFSET_PX, pickActiveUnitId } from './activeUnit';
import { computeSvgMountWindow } from './savannaViewport';
import {
  buildCourseSectionMap,
  computePrewarmBand,
  computeUnitScrollTop,
  doesMountWindowCoverViewport,
  isJumpFrameReady,
  isScrollSettled,
  JUMP_BANNER_CLEARANCE_PX,
} from './sectionJump';
import { emptyProgress } from './store';
import { getTheme, readTheme, setTheme } from './theme';

function makeCourse(slug: string, unitDefs: Array<{ id: string; lessons: string[] }>): SiteCourse {
  return {
    id: `crs:${slug}`,
    slug,
    title: slug,
    subtitle: '',
    level: 'beginner',
    order: 1,
    status: 'draft',
    review: { status: 'draft' },
    sources: [],
    units: unitDefs.map((u, ui) => ({
      id: u.id,
      title: `Раздел ${ui + 1}`,
      source_ids: [],
      lessons: u.lessons.map((lid, li) => ({
        id: lid,
        title: `Урок ${li + 1}`,
        status: 'draft',
        review: { status: 'draft' },
        cards: [],
        source_ids: [],
        legacy_lesson_ids: [],
        exercises: [],
        terms: [],
      })),
    })),
  };
}

test('computeUnitScrollTop ставит целевой раздел под баннером так, что pickActiveUnitId сразу выбирает его', () => {
  const bannerBottom = 70;
  const docHeight = 25600;
  const viewportHeight = 844;
  const unitsDoc = [
    { id: 'unit:slon-1', yStart: 0 },
    { id: 'unit:slon-6', yStart: 10196 },
    { id: 'unit:slon-7', yStart: 12318 },
    { id: 'unit:slon-9', yStart: 22140 },
  ];

  for (const target of unitsDoc) {
    const scrollY = computeUnitScrollTop({
      unitDocTop: target.yStart,
      bannerBottom,
      docHeight,
      viewportHeight,
    });
    const rects = unitsDoc.map((u) => ({ id: u.id, top: u.yStart - scrollY }));
    const active = pickActiveUnitId(rects, bannerBottom + ACTIVE_UNIT_LINE_OFFSET_PX);
    assert.equal(active, target.id, `прыжок на ${target.id} (scrollY=${scrollY})`);
    if (target.yStart > bannerBottom + JUMP_BANNER_CLEARANCE_PX) {
      assert.equal(target.yStart - scrollY, bannerBottom + JUMP_BANNER_CLEARANCE_PX);
    }
  }
});

test('computeUnitScrollTop зажимает координату в пределах документа [0, docHeight - viewportHeight]', () => {
  assert.equal(
    computeUnitScrollTop({ unitDocTop: 0, bannerBottom: 72, docHeight: 24872, viewportHeight: 844 }),
    0,
  );
  assert.equal(
    computeUnitScrollTop({ unitDocTop: 24700, bannerBottom: 72, docHeight: 24872, viewportHeight: 844 }),
    24872 - 844,
  );
});

test('computePrewarmBand готовит SVG-бакет для далёкого раздела 24 872px маршрута без пустого кадра', () => {
  const bandDocTop = 0;
  const bandHeight = 24872;
  const viewportHeight = 844;

  for (const targetScrollY of [12240, 18400, 22060]) {
    const band = computePrewarmBand(targetScrollY, bandDocTop, bandHeight, viewportHeight, 360);
    assert.ok(band, `бакет должен рассчитаться для scrollY=${targetScrollY}`);
    const win = computeSvgMountWindow(band.top, band.bot, bandHeight, 720);
    assert.ok(win.y0 <= targetScrollY, `окно монтирования должно покрывать верх вьюпорта (${win.y0} <= ${targetScrollY})`);
    assert.ok(
      win.y1 >= Math.min(bandHeight, targetScrollY + viewportHeight),
      `окно монтирования должно покрывать низ вьюпорта (${win.y1} >= ${targetScrollY + viewportHeight})`,
    );
  }

  // Если прыгаем далеко за пределы полосы саванны (в другой курс ниже), предпрогрев не нужен.
  assert.equal(computePrewarmBand(28500, 0, 24872, 844, 360, 720), null);
});

test('buildCourseSectionMap корректно рассчитывает прогресс, фокусный раздел и статусы разделов', () => {
  const course = makeCourse('slonovedenie', [
    { id: 'unit:slon-1', lessons: ['lsn:1', 'lsn:2'] },
    { id: 'unit:slon-2', lessons: ['lsn:3', 'lsn:4'] },
    { id: 'unit:slon-3', lessons: ['lsn:5', 'lsn:6'] },
  ]);
  const p = emptyProgress();
  p.lessons['lsn:1'] = { done: true, best: 100, n: 1, at: '2026-01-01T00:00:00Z' };
  p.lessons['lsn:2'] = { done: true, best: 90, n: 1, at: '2026-01-01T00:00:00Z' };
  p.lessons['lsn:3'] = { done: true, best: 80, n: 1, at: '2026-01-01T00:00:00Z' };

  const summary = buildCourseSectionMap(course, p, 'unit:slon-3');
  assert.equal(summary.done, 3);
  assert.equal(summary.total, 6);
  assert.equal(summary.pct, 50);
  assert.equal(summary.started, true);
  assert.equal(summary.completed, false);
  assert.equal(summary.focusUnitIndex, 1);
  assert.equal(summary.focusUnit?.id, 'unit:slon-2');

  assert.equal(summary.items[0]?.status, 'done');
  assert.equal(summary.items[1]?.status, 'active');
  assert.equal(summary.items[2]?.status, 'here');
});

test('isJumpFrameReady не снимает оверлей, пока scrollY и SVG-окно не покроют целевой вьюпорт', () => {
  assert.equal(isScrollSettled(18674, 18676, 4), true);
  assert.equal(isScrollSettled(0, 18676, 4), false);

  assert.equal(doesMountWindowCoverViewport({ y0: 0, y1: 1920 }, 18674, 19518, 24872), false);
  assert.equal(doesMountWindowCoverViewport({ y0: 17520, y1: 20640 }, 18674, 19518, 24872), true);

  // Прокрутка ещё не успела приземлиться -> не готово
  assert.equal(
    isJumpFrameReady({
      actualScrollY: 0,
      targetScrollY: 18674,
      bandDocTop: 0,
      bandHeight: 24872,
      viewportHeight: 844,
      mountedWindow: { y0: 17520, y1: 20640 },
    }),
    false,
  );

  // Прокрутка приземлилась, но SVG ещё в старом бакете 0..1920 -> не готово
  assert.equal(
    isJumpFrameReady({
      actualScrollY: 18674,
      targetScrollY: 18674,
      bandDocTop: 0,
      bandHeight: 24872,
      viewportHeight: 844,
      mountedWindow: { y0: 0, y1: 1920 },
    }),
    false,
  );

  // И прокрутка, и SVG-окно покрывают целевой экран -> готово
  assert.equal(
    isJumpFrameReady({
      actualScrollY: 18674,
      targetScrollY: 18674,
      bandDocTop: 0,
      bandHeight: 24872,
      viewportHeight: 844,
      mountedWindow: { y0: 17520, y1: 20640 },
    }),
    true,
  );
});

test('приложение всегда работает в дневной теме и безопасно игнорирует старые значения в localStorage', () => {
  assert.equal(getTheme(), 'light');
  setTheme('dark');
  assert.equal(getTheme(), 'light');
  assert.equal(readTheme({ getItem: () => 'dark' }), 'light');
  assert.equal(readTheme({ getItem: () => 'auto' }), 'light');
  assert.equal(readTheme({ getItem: () => null }), 'light');
  assert.equal(
    readTheme({
      getItem: () => {
        throw new Error('storage unavailable');
      },
    }),
    'light',
  );
});
