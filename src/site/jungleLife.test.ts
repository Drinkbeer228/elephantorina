import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeJungleLife } from './jungleLife';
import type { JungleNodeSpot, Point2D, RiverCrossing } from './jungleLayout';

function makeNodes(doneFlags: boolean[]): JungleNodeSpot[] {
  return doneFlags.map((done, i) => ({
    id: `jn-${i}`,
    x: i % 2 === 0 ? 480 : 320,
    y: 120 + i * 120,
    bank: i % 2 === 0 ? 'right' : 'left',
    kind: 'lesson',
    done,
    hasCast: false,
    unitIndex: 0,
  }));
}

const sampleRiver: Point2D[] = [
  { x: 400, y: 0 },
  { x: 400, y: 400 },
  { x: 400, y: 800 },
];

const sampleCrossings: RiverCrossing[] = [
  { x: 400, y: 180, angleDeg: 0, fromBank: 'right', toBank: 'left', done: true },
];

describe('computeJungleLife', () => {
  it('adds zero restoration flora when no levels are completed', () => {
    const state = computeJungleLife({
      nodes: makeNodes([false, false, false, false]),
      riverPts: sampleRiver,
      crossings: sampleCrossings,
      width: 800,
      height: 700,
      compact: false,
      riverHalfWidth: 26,
    });
    assert.equal(state.doneCount, 0);
    assert.equal(state.groundPatches.length, 0);
    assert.equal(state.flora.length, 0);
  });

  it('grows wildflowers, grass patches, and shrubs only around completed nodes without overlapping river or crossings', () => {
    const state = computeJungleLife({
      nodes: makeNodes([true, true, false, false]),
      riverPts: sampleRiver,
      crossings: sampleCrossings,
      width: 800,
      height: 700,
      compact: false,
      riverHalfWidth: 26,
    });
    assert.equal(state.doneCount, 2);
    assert.ok(state.groundPatches.length >= 2);
    assert.ok(state.flora.some((p) => p.kind === 'wildflowers'));
    assert.ok(state.flora.some((p) => p.kind === 'fern' || p.kind === 'bush' || p.kind === 'berryBush'));

    for (const p of [...state.groundPatches, ...state.flora]) {
      assert.ok(Math.abs(p.x - 400) >= 44, `prop too close to river: x=${p.x}`);
      assert.ok(Math.hypot(p.x - 400, p.y - 180) >= 64, `prop too close to bridge: (${p.x}, ${p.y})`);
      // Must stay well above uncompleted nodes below y=360
      assert.ok(p.y < 330, `prop leaked into uncompleted section: y=${p.y}`);
    }
  });

  it('is deterministic and works cleanly on compact mobile viewports', () => {
    const mobileNodes: JungleNodeSpot[] = [
      { id: 'jm-0', x: 265, y: 120, bank: 'right', kind: 'lesson', done: true, hasCast: false, unitIndex: 0 },
      { id: 'jm-1', x: 125, y: 245, bank: 'left', kind: 'lesson', done: true, hasCast: false, unitIndex: 0 },
    ];
    const mobileRiver: Point2D[] = [
      { x: 195, y: 0 },
      { x: 195, y: 400 },
    ];
    const a = computeJungleLife({
      nodes: mobileNodes,
      riverPts: mobileRiver,
      width: 390,
      height: 400,
      compact: true,
      riverHalfWidth: 20,
    });
    const b = computeJungleLife({
      nodes: mobileNodes,
      riverPts: mobileRiver,
      width: 390,
      height: 400,
      compact: true,
      riverHalfWidth: 20,
    });
    assert.deepEqual(a, b);
    assert.ok(a.flora.length >= 4);
    for (const p of [...a.groundPatches, ...a.flora]) {
      assert.ok(p.x >= 14 && p.x <= 376, `out of mobile bounds: x=${p.x}`);
      assert.ok(Math.abs(p.x - 195) >= 34, `too close to mobile river: x=${p.x}`);
    }
  });
});
