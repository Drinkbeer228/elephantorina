import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRiverShoals,
  buildRiverSubpath,
  computeCorridorTiles,
  computeSavannaCanopyStyle,
  computeSvgMountWindow,
  isBandInWindow,
  isPointInWindow,
  quantizeViewportBand,
  shouldRecenterViewportBand,
} from './savannaViewport';

describe('savannaViewport helpers', () => {
  it('quantizes viewport ranges cleanly within SVG bounds', () => {
    assert.deepEqual(quantizeViewportBand(120, 960, 24000, 360), { top: 0, bot: 1080 });
    assert.deepEqual(quantizeViewportBand(400, 1100, 24000, 360), { top: 360, bot: 1440 });
    assert.deepEqual(quantizeViewportBand(-120, 25000, 24000, 360), { top: 0, bot: 24000 });
    assert.deepEqual(quantizeViewportBand(100, 500, 0, 360), { top: 0, bot: 0 });
  });

  it('computes clamped SVG mount windows', () => {
    assert.deepEqual(computeSvgMountWindow(0, 1080, 24872, 1500), { y0: 0, y1: 2580, span: 2580 });
    assert.deepEqual(computeSvgMountWindow(10080, 11160, 24872, 1500), { y0: 8580, y1: 12660, span: 4080 });
    assert.deepEqual(computeSvgMountWindow(24000, 24872, 24872, 1500), { y0: 22500, y1: 24872, span: 2372 });
    assert.deepEqual(computeSvgMountWindow(0, 100, 0, 1500), { y0: 0, y1: 0, span: 1 });
  });

  it('uses hysteresis in shouldRecenterViewportBand so small scrolls do not churn SVG backing store', () => {
    const band = { top: 10080, bot: 11160 }; // with margin=840 -> y0=9240, y1=12000; safe edge=360 -> [9600, 11640]
    assert.equal(shouldRecenterViewportBand(10100, 10944, band, 24872, 840, 360), false);
    assert.equal(shouldRecenterViewportBand(9700, 10544, band, 24872, 840, 360), false);
    assert.equal(shouldRecenterViewportBand(9500, 10344, band, 24872, 840, 360), true);
    assert.equal(shouldRecenterViewportBand(10850, 11694, band, 24872, 840, 360), true);
    assert.equal(shouldRecenterViewportBand(22000, 22844, band, 24872, 840, 360), true);
    // Clamped at top boundary (y0 === 0): never asks to shift upward past 0
    assert.equal(shouldRecenterViewportBand(0, 844, { top: 0, bot: 1080 }, 24872, 840, 360), false);
    // Clamped at bottom boundary (y1 === height): never asks to shift downward past height
    assert.equal(shouldRecenterViewportBand(24028, 24872, { top: 23760, bot: 24872 }, 24872, 840, 360), false);
  });

  it('computes overlapping mirrored corridor tile slices covering the mounted window', () => {
    const topTiles = computeCorridorTiles(0, 1920, 680, 580);
    assert.equal(topTiles[0]?.index, 0);
    assert.equal(topTiles[0]?.y, 0);
    assert.equal(topTiles[0]?.mirrored, false);
    assert.equal(topTiles[1]?.index, 1);
    assert.equal(topTiles[1]?.y, 580);
    assert.equal(topTiles[1]?.mirrored, true);
    assert.ok(topTiles[topTiles.length - 1]!.y + 680 >= 1920);

    const deepTiles = computeCorridorTiles(18000, 20600, 680, 580);
    assert.ok(deepTiles.length >= 4 && deepTiles.length <= 7, `expected 4..7 slices, got ${deepTiles.length}`);
    assert.ok(deepTiles[0]!.y <= 18000 && deepTiles[0]!.y + 680 > 18000);
    assert.ok(deepTiles[deepTiles.length - 1]!.y + 680 >= 20600);
    assert.deepEqual(computeCorridorTiles(500, 500, 680, 580), []);
  });

  it('slices river spline to exact segments within window without distorting tangents', () => {
    const pts = [
      { x: 180, y: 0 },
      { x: 195, y: 200 },
      { x: 230, y: 450 },
      { x: 165, y: 720 },
      { x: 195, y: 1000 },
      { x: 210, y: 1300 },
    ];
    const full = buildRiverSubpath(pts, -100, 1500, 0.45);
    assert.ok(full.startsWith('M 180 0 C '), `unexpected full subpath start: ${full}`);
    assert.ok(full.endsWith('210 1300'), `unexpected full subpath end: ${full}`);
    assert.equal((full.match(/ C /g) ?? []).length, pts.length - 1);

    const mid = buildRiverSubpath(pts, 350, 800, 0.45);
    assert.ok(mid.startsWith('M 195 200 C '), `unexpected mid subpath start: ${mid}`);
    assert.ok(mid.endsWith('195 1000'), `unexpected mid subpath end: ${mid}`);
    assert.equal((mid.match(/ C /g) ?? []).length, 3);
    assert.equal(buildRiverSubpath(pts, 2000, 2400, 0.45), '');
  });

  it('checks band and point intersections with margin', () => {
    assert.equal(isBandInWindow(500, 900, 1000, 1800, 200), true);
    assert.equal(isBandInWindow(500, 750, 1000, 1800, 200), false);
    assert.equal(isBandInWindow(1950, 2300, 1000, 1800, 200), true);
    assert.equal(isBandInWindow(2050, 2300, 1000, 1800, 200), false);

    assert.equal(isPointInWindow(1400, 1000, 1800, 200), true);
    assert.equal(isPointInWindow(820, 1000, 1800, 200), true);
    assert.equal(isPointInWindow(780, 1000, 1800, 200), false);
  });

  it('enforces >=0.85 canopy opacity across trees and shrubs even at 0% progress without season prop', () => {
    for (const kind of ['acacia', 'baobab', 'scrubBush', 'thornBush']) {
      const dormant = computeSavannaCanopyStyle(kind, 0.16, 0.62, null);
      assert.ok(dormant.opacity >= 0.85, `${kind} opacity at 0% should stay >= 0.85, got ${dormant.opacity}`);
      assert.ok(dormant.scale >= 0.84, `${kind} scale at 0% should stay >= 0.84, got ${dormant.scale}`);

      const winterSeason = computeSavannaCanopyStyle(kind, 0.12, 0.58, {
        canopyFullness: 0.4,
        canopyScale: 0.72,
      });
      assert.ok(winterSeason.opacity >= 0.85, `${kind} dry-season opacity should stay >= 0.85, got ${winterSeason.opacity}`);
    }

    const fullBloom = computeSavannaCanopyStyle('acacia', 0.96, 1.03, {
      canopyFullness: 1,
      canopyScale: 1.02,
    });
    assert.equal(fullBloom.opacity, 0.96);
    assert.equal(fullBloom.scale, 1.03);
  });

  it('places subtle river shoals only on calmer straight stretches clear of crossings', () => {
    const pts = [
      { x: 195, y: 0 },
      { x: 198, y: 110 },
      { x: 202, y: 230 },
      { x: 268, y: 340 }, // steep curve -> skipped
      { x: 200, y: 460 },
      { x: 200, y: 580 },
      { x: 200, y: 700 },
      { x: 202, y: 820 },
    ];
    const crossings = [{ x: 200, y: 520, angleDeg: 0, done: false, fromBank: 'left' as const, toBank: 'right' as const }];
    const shoals = buildRiverShoals(pts, crossings, 17, true);
    assert.ok(shoals.length >= 1, 'should generate at least one straight-stretch shoal');
    for (const s of shoals) {
      assert.ok(Math.abs(s.y - 520) >= 84, `shoal at y=${s.y} must stay clear of stone ford`);
      assert.ok(s.rx > 0 && s.rx < 17, 'shoal width must stay inside channel half-width');
    }
  });
});
