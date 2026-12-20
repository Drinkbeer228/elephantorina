import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEcologicalStopProfile,
  computeSavannaLife,
  computeSavannaPropVitality,
  computeSavannaRiverLife,
  savannaPropStage,
} from './savannaLife';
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
    assert.ok(a.nodeOases.every((o) => o.sprouts.length >= 2));
    assert.ok(a.nodeOases.every((o) => o.tufts.length >= 6));
    const totalFlowers = a.nodeOases.reduce(
      (sum, o) => sum + o.tufts.filter((t) => t.hasFlower).length,
      0,
    );
    assert.ok(totalFlowers >= 24, `expected rich flower coverage, got ${totalFlowers}`);
  });

  it('keeps savanna tufts and sprouts clear of water, node circles, stars, and each other on mobile', () => {
    const mobileNodes: JungleNodeSpot[] = [
      { id: 'm-0', x: 265, y: 120, bank: 'right', kind: 'lesson', done: true, hasCast: false, unitIndex: 0 },
      { id: 'm-1', x: 125, y: 245, bank: 'left', kind: 'lesson', done: true, hasCast: false, unitIndex: 0 },
      { id: 'm-2', x: 265, y: 370, bank: 'right', kind: 'lesson', done: true, hasCast: false, unitIndex: 0 },
    ];
    const mobileRiver: Point2D[] = [
      { x: 195, y: 0 },
      { x: 195, y: 250 },
      { x: 195, y: 520 },
    ];
    const state = computeSavannaLife({
      nodes: mobileNodes,
      units: [{ id: 'unit:m', yStart: 40, yEnd: 460, color: '#82b64f' }],
      riverPts: mobileRiver,
      width: 390,
      height: 520,
      compact: true,
      riverHalfWidth: 17,
    });
    assert.equal(state.nodeOases.length, 3);
    for (const o of state.nodeOases) {
      assert.ok(o.tufts.length >= 4, `expected >=4 mobile tufts for ${o.id}, got ${o.tufts.length}`);
      for (const t of o.tufts) {
        assert.ok(Math.abs(t.x - 195) >= 31, `mobile tuft on river: x=${t.x}`);
        assert.ok(Math.hypot(t.x - o.x, t.y - o.y) >= 37, `mobile tuft on node: ${o.id}`);
      }
      for (let i = 0; i < o.tufts.length; i++) {
        for (let j = i + 1; j < o.tufts.length; j++) {
          const d = Math.hypot(o.tufts[i]!.x - o.tufts[j]!.x, o.tufts[i]!.y - o.tufts[j]!.y);
          assert.ok(d >= 18, `mobile tufts too close: ${d}`);
        }
      }
    }
  });
});

describe('computeSavannaPropVitality', () => {
  it('keeps all original savanna plants dormant with zero bloom at 0% progress', () => {
    const kinds = ['acacia', 'baobab', 'scrubBush', 'thornBush', 'cactus', 'dryGrass', 'sandStone'];
    for (const kind of kinds) {
      const pv = computeSavannaPropVitality(0, 140, 220, kind);
      assert.equal(pv.vitality, 0, `${kind} vitality should be 0 at rawLife=0`);
      assert.equal(pv.stage, 'dormant', `${kind} stage should be dormant at rawLife=0`);
      assert.equal(pv.bloomOpacity, 0, `${kind} bloomOpacity should be 0 at rawLife=0`);
    }
    assert.equal(computeSavannaPropVitality(0, 140, 220, 'thornBush').foliageOpacity, 0);
    assert.ok(computeSavannaPropVitality(0, 140, 220, 'acacia').foliageOpacity <= 0.2);
    assert.ok(computeSavannaPropVitality(0, 140, 220, 'baobab').foliageOpacity <= 0.2);
    assert.ok(computeSavannaPropVitality(0, 140, 220, 'scrubBush').foliageOpacity < 0.6);
  });

  it('maps vitality monotonically through all five botanical stages', () => {
    assert.equal(savannaPropStage(0), 'dormant');
    assert.equal(savannaPropStage(0.15), 'budding');
    assert.equal(savannaPropStage(0.42), 'sprouting');
    assert.equal(savannaPropStage(0.68), 'leafy');
    assert.equal(savannaPropStage(0.92), 'blooming');

    const steps = [0, 0.08, 0.2, 0.4, 0.6, 0.8, 1.0];
    let prev = computeSavannaPropVitality(steps[0]!, 180, 240, 'acacia');
    for (let i = 1; i < steps.length; i++) {
      const cur = computeSavannaPropVitality(steps[i]!, 180, 240, 'acacia');
      assert.ok(cur.vitality >= prev.vitality, `expected monotonic vitality at ${steps[i]}`);
      assert.ok(cur.foliageOpacity >= prev.foliageOpacity, `expected monotonic foliageOpacity at ${steps[i]}`);
      assert.ok(cur.foliageScale >= prev.foliageScale, `expected monotonic foliageScale at ${steps[i]}`);
      assert.ok(cur.bloomOpacity >= prev.bloomOpacity, `expected monotonic bloomOpacity at ${steps[i]}`);
      prev = cur;
    }
    assert.ok(prev.vitality >= 0.84 && prev.bloomOpacity > 0.7);
  });

  it('produces natural deterministic heterogeneity across different trees and avoids sudden jumps on 1st lesson', () => {
    const a1 = computeSavannaPropVitality(0.55, 110, 180, 'acacia');
    const a2 = computeSavannaPropVitality(0.55, 110, 180, 'acacia');
    assert.deepEqual(a1, a2);

    const vitVals = [
      computeSavannaPropVitality(0.55, 110, 180, 'acacia').vitality,
      computeSavannaPropVitality(0.55, 920, 210, 'acacia').vitality,
      computeSavannaPropVitality(0.55, 240, 390, 'baobab').vitality,
      computeSavannaPropVitality(0.55, 860, 460, 'scrubBush').vitality,
      computeSavannaPropVitality(0.55, 310, 520, 'thornBush').vitality,
    ];
    const unique = new Set(vitVals);
    assert.ok(unique.size >= 4, `expected varied recovery rates across plants, got ${vitVals.join(', ')}`);

    // First small progress increment must wake plants gently, not jump to full green
    const gentle = computeSavannaPropVitality(0.12, 180, 240, 'acacia');
    assert.ok(gentle.vitality < 0.25, `expected gentle first step, got ${gentle.vitality}`);
    assert.equal(gentle.bloomOpacity, 0);
  });
});

describe('savanna-to-forest ecological succession', () => {
  it('keeps forestMaturity at 0 and emits zero forestProps when uncompleted or early in a section', () => {
    const nodes = [
      { id: 'u1-1', x: 640, y: 120, bank: 'right' as const, kind: 'lesson' as const, done: false, hasCast: false },
      { id: 'u1-2', x: 650, y: 260, bank: 'right' as const, kind: 'lesson' as const, done: false, hasCast: false },
      { id: 'u1-3', x: 520, y: 400, bank: 'left' as const, kind: 'review' as const, done: false, hasCast: false },
      { id: 'u2-1', x: 520, y: 620, bank: 'left' as const, kind: 'lesson' as const, done: false, hasCast: false },
      { id: 'u2-2', x: 640, y: 760, bank: 'right' as const, kind: 'lesson' as const, done: false, hasCast: false },
    ];
    const units = [
      { id: 'unit:1', yStart: 0, yEnd: 500, color: '#82b64f' },
      { id: 'unit:2', yStart: 500, yEnd: 900, color: '#82b64f' },
    ];
    const zero = computeSavannaLife({ nodes, units, width: 1200, height: 900, compact: false, riverHalfWidth: 21 });
    assert.equal(zero.unitStates[0]!.forestMaturity, 0);
    assert.equal(zero.unitStates[1]!.forestMaturity, 0);
    assert.equal(zero.forestProps.length, 0);

    // 1 of 3 done (33% < 50%) — still strictly recovering savanna, no forest trees yet
    const early = computeSavannaLife({
      nodes: nodes.map((n, i) => ({ ...n, done: i === 0 })),
      units,
      width: 1200,
      height: 900,
      compact: false,
      riverHalfWidth: 21,
    });
    assert.equal(early.unitStates[0]!.forestMaturity, 0);
    assert.equal(early.forestProps.length, 0);
  });

  it('transforms a completed savanna unit into mature forest while keeping uncompleted units dry', () => {
    const riverPts = [
      { x: 600, y: 0 },
      { x: 580, y: 300 },
      { x: 620, y: 600 },
      { x: 600, y: 900 },
    ];
    const nodes = [
      { id: 'u1-1', x: 650, y: 120, bank: 'right' as const, kind: 'lesson' as const, done: true, hasCast: false },
      { id: 'u1-2', x: 660, y: 260, bank: 'right' as const, kind: 'lesson' as const, done: true, hasCast: false },
      { id: 'u1-3', x: 520, y: 400, bank: 'left' as const, kind: 'review' as const, done: true, hasCast: false },
      { id: 'u2-1', x: 520, y: 620, bank: 'left' as const, kind: 'lesson' as const, done: false, hasCast: false },
      { id: 'u2-2', x: 650, y: 760, bank: 'right' as const, kind: 'lesson' as const, done: false, hasCast: false },
    ];
    const units = [
      { id: 'unit:1', yStart: 0, yEnd: 500, color: '#82b64f' },
      { id: 'unit:2', yStart: 500, yEnd: 900, color: '#82b64f' },
    ];
    const state = computeSavannaLife({
      nodes,
      units,
      riverPts,
      width: 1200,
      height: 900,
      compact: false,
      riverHalfWidth: 21,
    });
    assert.equal(state.unitStates[0]!.completed, true);
    assert.equal(state.unitStates[0]!.forestMaturity, 1);
    assert.equal(state.unitStates[1]!.forestMaturity, 0);
    assert.ok(state.forestProps.length >= 4, `expected mature forest props in completed unit, got ${state.forestProps.length}`);
    for (const fp of state.forestProps) {
      assert.equal(fp.unitId, 'unit:1', 'forest props must stay inside completed unit');
      assert.ok(fp.prop.y < 500, `forest prop leaked into uncompleted unit: y=${fp.prop.y}`);
      assert.ok(fp.prop.x >= 18 && fp.prop.x <= 1182);
    }
    assert.ok(state.forestAtY(250) > 0.8);
    assert.equal(state.forestAtY(750), 0);
  });

  it('works cleanly on compact mobile viewports without overlapping nodes or leaving bounds', () => {
    const riverPts = [
      { x: 195, y: 0 },
      { x: 185, y: 260 },
      { x: 205, y: 520 },
    ];
    const nodes = [
      { id: 'm-1', x: 243, y: 110, bank: 'right' as const, kind: 'lesson' as const, done: true, hasCast: false },
      { id: 'm-2', x: 147, y: 270, bank: 'left' as const, kind: 'lesson' as const, done: true, hasCast: false },
      { id: 'm-3', x: 243, y: 420, bank: 'right' as const, kind: 'review' as const, done: true, hasCast: false },
    ];
    const units = [{ id: 'unit:m1', yStart: 0, yEnd: 520, color: '#82b64f' }];
    const state = computeSavannaLife({
      nodes,
      units,
      riverPts,
      width: 390,
      height: 520,
      compact: true,
      riverHalfWidth: 17,
    });
    assert.equal(state.unitStates[0]!.forestMaturity, 1);
    assert.ok(state.forestProps.length >= 3);
    for (const fp of state.forestProps) {
      assert.ok(fp.prop.x >= 10 && fp.prop.x <= 380);
      for (const n of nodes) {
        assert.ok(Math.hypot(fp.prop.x - n.x, fp.prop.y - n.y) >= 39, `mobile forest prop hit node ${n.id}`);
      }
    }
  });

  it('builds vertically feathered ecological stop profiles and forest lilypads strictly inside mature reaches', () => {
    const riverPts = [
      { x: 600, y: 0 },
      { x: 580, y: 240 },
      { x: 620, y: 480 },
      { x: 590, y: 720 },
      { x: 600, y: 920 },
    ];
    const nodes = [
      { id: 'u1-1', x: 650, y: 110, bank: 'right' as const, kind: 'lesson' as const, done: true, hasCast: false },
      { id: 'u1-2', x: 660, y: 230, bank: 'right' as const, kind: 'lesson' as const, done: true, hasCast: false },
      { id: 'u1-3', x: 530, y: 360, bank: 'left' as const, kind: 'review' as const, done: true, hasCast: false },
      { id: 'u2-1', x: 530, y: 580, bank: 'left' as const, kind: 'lesson' as const, done: true, hasCast: false },
      { id: 'u2-2', x: 650, y: 710, bank: 'right' as const, kind: 'lesson' as const, done: false, hasCast: false },
      { id: 'u2-3', x: 650, y: 840, bank: 'right' as const, kind: 'review' as const, done: false, hasCast: false },
    ];
    const units = [
      { id: 'unit:1', yStart: 0, yEnd: 460, color: '#e5933a' },
      { id: 'unit:2', yStart: 460, yEnd: 920, color: '#82b64f' },
    ];
    const state = computeSavannaLife({
      nodes,
      units,
      riverPts,
      width: 1200,
      height: 920,
      compact: false,
      riverHalfWidth: 21,
    });

    // Unit 1 (100% done): restoration=1, forestMaturity=1; Unit 2 (1/3 done): restoration>0, forestMaturity=0
    assert.equal(state.unitStates[0]!.restoration, 1);
    assert.equal(state.unitStates[0]!.forestMaturity, 1);
    assert.ok(state.unitStates[1]!.restoration > 0.25 && state.unitStates[1]!.restoration < 0.8);
    assert.equal(state.unitStates[1]!.forestMaturity, 0);

    // River vitality blends mature upper unit (1.0) -> recovering middle unit (~0.2-0.4)
    assert.ok(state.riverVitalityAtY(200) > 0.9);
    assert.ok(state.riverVitalityAtY(750) > 0.15 && state.riverVitalityAtY(750) < 0.6);

    // Forest lilypads appear only in mature forest river reach (< 460)
    assert.ok(state.forestRiverFeatures.some((rf) => rf.feature.kind === 'lilypad'));
    for (const rf of state.forestRiverFeatures) {
      assert.ok(rf.feature.y < 460, `forest river feature leaked to y=${rf.feature.y}`);
    }

    const fStops = buildEcologicalStopProfile(state.unitStates, 920, (u) => u.forestMaturity);
    assert.ok(fStops.length >= 4);
    assert.equal(fStops[0]!.y, 0);
    assert.equal(fStops[0]!.v, 1);
    assert.equal(fStops[fStops.length - 1]!.y, 920);
    assert.equal(fStops[fStops.length - 1]!.v, 0);
  });
});


