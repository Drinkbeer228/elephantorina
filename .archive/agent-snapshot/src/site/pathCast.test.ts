import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { planPathCast, tagOnRightForNode, wideSideForOffset, type CastUnitInput, type PathRole } from './pathCast';

const wave = (n: number) => Math.round(Math.sin((n * Math.PI) / 3) * 72);

function makeUnits(counts: number[], curGlobalIndex = 0): CastUnitInput[] {
  let g = 0;
  return counts.map((count, ui) => {
    const waveOffsets = Array.from({ length: count }, (_, i) => wave(g + i));
    const currentNodeIndex = curGlobalIndex >= g && curGlobalIndex < g + count ? curGlobalIndex - g : -1;
    g += count;
    return {
      id: `unit-${ui}`,
      nodeCount: count,
      currentNodeIndex,
      waveOffsets,
    };
  });
}

describe('pathCast planner', () => {
  it('places all 6 core requested archetypes across a 4-unit course', () => {
    const units = makeUnits([4, 4, 4, 4], 0);
    const plans = planPathCast(units);
    const seen = new Set<PathRole>();
    for (const p of plans) {
      for (const slot of Object.values(p.nodes)) seen.add(slot.role);
      if (p.separator) seen.add(p.separator.role);
    }
    for (const required of ['researcher', 'doctor', 'mechanic', 'gardener', 'traveler', 'dogFriend'] as const) {
      assert.ok(seen.has(required), `Expected role ${required} in default 4-unit course`);
    }
  });

  it('never places node characters on adjacent global nodes', () => {
    const units = makeUnits([1, 2, 4, 6, 3, 7], 5);
    const plans = planPathCast(units);
    const occupiedGlobalIndices: number[] = [];
    let g = 0;
    units.forEach((u, ui) => {
      const p = plans[ui]!;
      for (const idxStr of Object.keys(p.nodes)) {
        occupiedGlobalIndices.push(g + Number(idxStr));
      }
      g += u.nodeCount;
    });

    for (let i = 1; i < occupiedGlobalIndices.length; i++) {
      const gap = occupiedGlobalIndices[i]! - occupiedGlobalIndices[i - 1]!;
      assert.ok(gap >= 2, `Expected global gap >= 2 between node characters, got ${gap}`);
    }
  });

  it('always places node-tag on the opposite side of any node character', () => {
    const units = makeUnits([4, 6, 5], 2);
    const plans = planPathCast(units);
    units.forEach((u, ui) => {
      const p = plans[ui]!;
      for (let i = 0; i < u.nodeCount; i++) {
        const slot = p.nodes[i];
        const off = u.waveOffsets[i]!;
        const tagRight = tagOnRightForNode(off, slot);
        if (slot) {
          assert.equal(slot.side, wideSideForOffset(off));
          assert.notEqual(tagRight, slot.side === 'right', 'node-tag must never share a side with a character');
        }
      }
    });
  });

  it('keeps separator characters strictly on ui > 0 and alternates sides', () => {
    const units = makeUnits([4, 4, 4, 4, 4, 4]);
    const plans = planPathCast(units);
    assert.equal(plans[0]!.separator, null);
    const sepSides = plans.filter((p) => p.separator).map((p) => p.separator!.side);
    assert.ok(sepSides.length >= 2);
    for (let i = 1; i < sepSides.length; i++) {
      assert.notEqual(sepSides[i], sepSides[i - 1]);
    }
  });

  it('handles empty and single-node units safely and deterministically', () => {
    const units = makeUnits([0, 1, 1, 8]);
    const first = planPathCast(units);
    const second = planPathCast(units);
    assert.deepEqual(first, second);
    assert.deepEqual(first[0]!.nodes, {});
  });
});
