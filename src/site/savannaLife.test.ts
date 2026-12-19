import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeSavannaLife, computeSavannaRiverLife } from './savannaLife';
import type { JungleNodeSpot, JungleUnitBand, Point2D } from './jungleLayout';

function makeNodes(doneFlags: boolean[], unitBreak = 3): JungleNodeSpot[] {
  return doneFlags.map((done, i) => ({
    id: `n-${i}`,
    x: i % 2 === 0 ? 480 : 320,
    y: 120 + i * 110,
    bank: i % 2 === 0 ? 'right' : 'left',
    kind: i % unitBreak === unitBreak - 1 ? 'review' : 'lesson',
    done,
    hasCast: false,
    unitIndex: Math.floor(i / unitBreak),
  }));
}

const sampleUnits: JungleUnitBand[] = [
  { id: 'unit:1', yStart: 40, yEnd: 380, color: '#e5933a' },
  { id: 'unit:2', yStart: 400, yEnd: 740, color: '#82b64f' },
];

const sampleRiver: Point2D[] = [
  { x: 400, y: 0 },
  { x: 400, y: 400 },
  { x: 400, y: 800 },
];

describe('computeSavannaRiverLife', () => {
  it('keeps dry-season creek calm at 0% and enlivens gradually to 100%', () => {
    const r0 = computeSavannaRiverLife(0);
    const r50 = computeSavannaRiverLife(0.5);
    const r100 = computeSavannaRiverLife(1);

    assert.equal(r0.vitality, 0);
    assert.equal(r100.vitality, 1);
    assert.ok(r0.flowDurationSec > r50.flowDurationSec && r50.flowDurationSec > r100.flowDurationSec);
    assert.ok(r0.streamOpacity < r50.streamOpacity && r50.streamOpacity < r100.streamOpacity);
    assert.ok(r0.glintOpacity < r50.glintOpacity && r50.glintOpacity < r100.glintOpacity);
    assert.ok(r0.foamOpacity < r50.foamOpacity && r50.foamOpacity < r100.foamOpacity);
  });

  it('clamps out-of-range inputs safely', () => {
    const neg = computeSavannaRiverLife(-2);
    const big = computeSavannaRiverLife(5);
    assert.equal(neg.vitality, 0);
    assert.equal(big.vitality, 1);
  });
});

describe('computeSavannaLife', () => {
  it('handles empty node list without throwing', () => {
    const state = computeSavannaLife({
      nodes: [],
      units: [],
      width: 800,
      height: 600,
      compact: false,
      riverHalfWidth: 21,
    });
    assert.equal(state.doneCount, 0);
    assert.equal(state.totalCount, 0);
    assert.equal(state.overallRatio, 0);
    assert.equal(state.nodeOases.length, 0);
    assert.equal(state.trailPatches.length, 0);
    assert.equal(state.propLifeAt(200, 200), 0);
  });

  it('leaves savanna completely dry at 0% completion', () => {
    const nodes = makeNodes([false, false, false, false, false, false]);
    const state = computeSavannaLife({
      nodes,
      units: sampleUnits,
      riverPts: sampleRiver,
      width: 800,
      height: 800,
      compact: false,
      riverHalfWidth: 21,
    });
    assert.equal(state.doneCount, 0);
    assert.equal(state.overallRatio, 0);
    assert.equal(state.nodeOases.length, 0);
    assert.equal(state.trailPatches.length, 0);
    assert.equal(state.propLifeAt(480, 120), 0);
    assert.equal(state.propLifeAt(320, 670), 0);
    assert.ok(state.unitStates.every((u) => u.washStrength === 0 && !u.completed));
  });

  it('greens completed nodes locally while keeping distant uncompleted sections dry', () => {
    const nodes = makeNodes([true, false, false, false, false, false]);
    const state = computeSavannaLife({
      nodes,
      units: sampleUnits,
      riverPts: sampleRiver,
      width: 800,
      height: 800,
      compact: false,
      riverHalfWidth: 21,
    });
    assert.equal(state.doneCount, 1);
    assert.equal(state.nodeOases.length, 1);
    assert.equal(state.nodeOases[0]!.id, 'n-0');
    assert.ok(state.nodeOases[0]!.tufts.length >= 2);

    // Near completed node should be noticeably alive
    const nearLife = state.propLifeAt(480, 120);
    assert.ok(nearLife > 0.7, `expected near life > 0.7, got ${nearLife}`);

    // Far uncompleted unit should remain completely dry
    const farLife = state.propLifeAt(320, 670);
    assert.equal(farLife, 0);

    // No tufts placed directly inside river channel
    for (const t of state.nodeOases[0]!.tufts) {
      assert.ok(Math.abs(t.x - 400) >= 39, `tuft too close to river center: x=${t.x}`);
    }
  });

  it('boosts cumulative territory greening when a section is completed', () => {
    const partialNodes = makeNodes([true, true, false, false, false, false]);
    const fullUnit1Nodes = makeNodes([true, true, true, false, false, false]);

    const partial = computeSavannaLife({
      nodes: partialNodes,
      units: sampleUnits,
      riverPts: sampleRiver,
      width: 800,
      height: 800,
      compact: false,
      riverHalfWidth: 21,
    });
    const fullUnit1 = computeSavannaLife({
      nodes: fullUnit1Nodes,
      units: sampleUnits,
      riverPts: sampleRiver,
      width: 800,
      height: 800,
      compact: false,
      riverHalfWidth: 21,
    });

    assert.equal(partial.unitStates[0]!.completed, false);
    assert.equal(fullUnit1.unitStates[0]!.completed, true);
    assert.ok(fullUnit1.unitStates[0]!.washStrength > partial.unitStates[0]!.washStrength);
    assert.equal(fullUnit1.unitStates[1]!.washStrength, 0);
    assert.ok(fullUnit1.propLifeAt(180, 260) > partial.propLifeAt(180, 260));
    assert.ok(fullUnit1.riverLife.vitality > partial.riverLife.vitality);
    // Completed trail segments connect adjacent done nodes
    assert.ok(fullUnit1.trailPatches.some((p) => p.strength > 0.8));
  });

  it('produces deterministic output for identical inputs and high vitality at 100%', () => {
    const nodes = makeNodes([true, true, true, true, true, true]);
    const a = computeSavannaLife({
      nodes,
      units: sampleUnits,
      riverPts: sampleRiver,
      width: 800,
      height: 800,
      compact: false,
      riverHalfWidth: 21,
    });
    const b = computeSavannaLife({
      nodes,
      units: sampleUnits,
      riverPts: sampleRiver,
      width: 800,
      height: 800,
      compact: false,
      riverHalfWidth: 21,
    });
    assert.deepEqual(a.nodeOases, b.nodeOases);
    assert.deepEqual(a.trailPatches, b.trailPatches);
    assert.equal(a.overallRatio, 1);
    assert.equal(a.nodeOases.length, 6);
    assert.ok(a.unitStates.every((u) => u.completed && u.washStrength > 0.9));
    assert.ok(a.nodeOases.every((o) => o.sprouts.length >= 1));
  });
});
