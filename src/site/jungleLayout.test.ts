import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBankPolygons,
  buildFireflies,
  buildJungleProps,
  buildSmoothSvgPath,
  computeRiverPoints,
  findRiverCrossings,
  module1TagOnRight,
  module1WaveOffset,
  type JungleNodeSpot,
} from './jungleLayout';

function sampleNodes(): JungleNodeSpot[] {
  return [
    { id: 'n0', x: 344 + module1WaveOffset(0), y: 90, bank: 'right', kind: 'lesson', done: true, hasCast: true, castSide: 'left' },
    { id: 'n1', x: 344 + module1WaveOffset(1), y: 186, bank: 'right', kind: 'chest', done: false, hasCast: false },
    { id: 'n2', x: 344 + module1WaveOffset(2), y: 282, bank: 'left', kind: 'lesson', done: false, hasCast: false },
    { id: 'n3', x: 344 + module1WaveOffset(4), y: 470, bank: 'left', kind: 'lesson', done: false, hasCast: true, castSide: 'right' },
  ];
}

describe('jungleLayout', () => {
  it('places every Module 1 node cleanly on Left or Right Bank (no x=0 river center stranded nodes)', () => {
    for (let i = 0; i < 15; i++) {
      const off = module1WaveOffset(i);
      assert.ok(Math.abs(off) >= 36, `Expected node ${i} to sit on left or right bank clearing, got ${off}`);
    }
  });

  it('keeps Module 1 node tags on the outer bank opposite river & cast characters', () => {
    assert.equal(module1TagOnRight(46, { role: 'researcher', side: 'left', attitude: 'stand' }), true);
    assert.equal(module1TagOnRight(-46, { role: 'dogFriend', side: 'right', attitude: 'crouch' }), false);
    assert.equal(module1TagOnRight(-48, undefined), false);
    assert.equal(module1TagOnRight(62, undefined), true);
  });

  it('threads the winding river strictly between nodes and adjacent bank cast characters', () => {
    const nodes = sampleNodes();
    const pts = computeRiverPoints(nodes, 688, 600);
    assert.ok(pts.length >= nodes.length + 2);

    // At n0 (Right Bank, researcher on left): river x must stay strictly left of node left edge (x - 38)
    const p0 = pts.find((p) => p.y === 90)!;
    assert.ok(p0.x < nodes[0]!.x - 38, `River at n0 (${p0.x}) should pass left of node0 (${nodes[0]!.x - 38})`);

    // At n3 (Left Bank, dogFriend on right): river x must stay strictly right of node right edge (x + 38)
    const p3 = pts.find((p) => p.y === 470)!;
    assert.ok(p3.x > nodes[3]!.x + 38, `River at n3 (${p3.x}) should pass right of node3 (${nodes[3]!.x + 38})`);
  });

  it('builds valid smooth SVG curves, bank polygons, and river crossings between opposite banks', () => {
    const nodes = sampleNodes();
    const pts = computeRiverPoints(nodes, 688, 600);
    const riverD = buildSmoothSvgPath(pts);
    assert.ok(riverD.startsWith('M ') && riverD.includes(' C '));

    const banks = buildBankPolygons(pts, 688, 600, 32);
    assert.ok(banks.leftBankPath.endsWith('Z'));
    assert.ok(banks.rightBankPath.endsWith('Z'));

    const crossings = findRiverCrossings(nodes);
    assert.equal(crossings.length, 1);
    assert.equal(crossings[0]!.y, (186 + 282) / 2);
  });

  it('places props and night fireflies cleanly within both desktop and mobile viewports', () => {
    const mobileNodes: JungleNodeSpot[] = [
      { id: 'm0', x: 195 + module1WaveOffset(0), y: 90, bank: 'right', kind: 'lesson', done: true, hasCast: true, castSide: 'left' },
      { id: 'm1', x: 195 + module1WaveOffset(2), y: 270, bank: 'left', kind: 'lesson', done: false, hasCast: false },
    ];
    const props = buildJungleProps(mobileNodes, [{ id: 'u2', y: 180, hasCast: true, castSide: 'right' }], 390);
    const fireflies = buildFireflies(mobileNodes, 390);
    assert.ok(props.length >= 4);
    assert.ok(fireflies.length >= 2);
    for (const f of fireflies) {
      assert.ok(f.x >= 20 && f.x <= 370);
    }
  });
});
