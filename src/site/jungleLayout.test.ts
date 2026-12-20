import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  biomeForCourse,
  resolveBiomePlan,
  BIOME_TRANSITION_HEIGHT,
  buildBankPolygons,
  buildBoundaryTrailSegments,
  buildFireflies,
  buildJungleProps,
  buildRiverFeatures,
  buildRiverScene,
  buildSavannaProps,
  buildSavannaRiverFeatures,
  buildSmoothSvgPath,
  clearRiverSceneCache,
  computeRiverPoints,
  computeUnitSignpostSpot,
  cubicBezierPoint,
  findRiverCrossings,
  JUNGLE_COURSE_SLUG,
  module1TagOnRight,
  module1WaveOffset,
  savannaWaveOffset,
  splitCubicBezier,
  wrapUnitSignLines,
  type JungleNodeSpot,
} from './jungleLayout';

function sampleNodes(midX = 344): JungleNodeSpot[] {
  return [
    { id: 'n0', x: midX + module1WaveOffset(0), y: 90, bank: 'right', kind: 'lesson', done: true, hasCast: true, castSide: 'left' },
    { id: 'n1', x: midX + module1WaveOffset(1), y: 186, bank: 'right', kind: 'chest', done: false, hasCast: false },
    { id: 'n2', x: midX + module1WaveOffset(2), y: 282, bank: 'left', kind: 'lesson', done: false, hasCast: false },
    { id: 'n3', x: midX + module1WaveOffset(4), y: 470, bank: 'left', kind: 'lesson', done: false, hasCast: true, castSide: 'right' },
  ];
}

describe('jungleLayout', () => {
  it('places every Module 1 / Jungle node cleanly on Left or Right Bank (no x=0 river center stranded nodes)', () => {
    for (let i = 0; i < 50; i++) {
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

  it('threads the winding river strictly between nodes and adjacent bank cast characters without clipping node circles', () => {
    const nodes = sampleNodes();
    const pts = computeRiverPoints(nodes, 688, 600);
    assert.ok(pts.length >= nodes.length + 2);

    const p0 = pts.find((p) => p.y === 90)!;
    assert.ok(p0.x < nodes[0]!.x - 38, `River at n0 (${p0.x}) should pass left of node0 (${nodes[0]!.x - 38})`);

    const p3 = pts.find((p) => p.y === 470)!;
    assert.ok(p3.x > nodes[3]!.x + 38, `River at n3 (${p3.x}) should pass right of node3 (${nodes[3]!.x + 38})`);

    const mobNodes = sampleNodes(195);
    const mobPts = computeRiverPoints(mobNodes, 390, 600);
    for (const n of mobNodes) {
      if (n.hasCast) continue;
      const np = mobPts.find((p) => p.y === n.y)!;
      assert.ok(Math.abs(np.x - n.x) >= 66, `Mobile river (${np.x}) too close to node ${n.id} (${n.x})`);
    }
  });

  it('builds organic scalloped bank polygons, shoreline strokes, and river crossings', () => {
    const nodes = sampleNodes();
    const pts = computeRiverPoints(nodes, 688, 600);
    const riverD = buildSmoothSvgPath(pts);
    assert.ok(riverD.startsWith('M ') && riverD.includes(' C '));

    const banks = buildBankPolygons(pts, 688, 600, 25);
    assert.ok(banks.leftBankPath.endsWith('Z'));
    assert.ok(banks.rightBankPath.endsWith('Z'));
    assert.ok(banks.leftShorePath.startsWith('M '));
    assert.ok(banks.rightShorePath.startsWith('M '));
    assert.ok(banks.leftEdgePts.length > pts.length);

    const crossings = findRiverCrossings(nodes);
    assert.equal(crossings.length, 1);
    assert.equal(crossings[0]!.y, (186 + 282) / 2);
    assert.equal(crossings[0]!.fromBank, 'right');
    assert.equal(crossings[0]!.toBank, 'left');
  });

  it('places diverse botanical props clear of node centers and within viewport bounds', () => {
    const nodes = sampleNodes(344);
    const props = buildJungleProps(nodes, [{ id: 'u2', y: 376, hasCast: false }], 688, 600);
    const kinds = new Set(props.map((p) => p.kind));
    assert.ok(kinds.has('tree'));
    assert.ok(kinds.has('berryBush'));
    assert.ok(kinds.has('fern'));
    assert.ok(kinds.has('mushrooms'));
    assert.ok(kinds.has('wildflowers'));
    assert.ok(kinds.has('butterfly'));
    assert.ok(kinds.has('grassPatch'));

    // Large foreground props must never overlap node button centers
    for (const p of props) {
      assert.ok(p.x >= 0 && p.x <= 688);
      if (p.kind === 'tree' || p.kind === 'berryBush' || p.kind === 'fern' || p.kind === 'bush') {
        for (const n of nodes) {
          assert.ok(Math.hypot(p.x - n.x, p.y - n.y) >= 48, `Prop ${p.kind} at (${p.x},${p.y}) overlaps node ${n.id}`);
        }
      }
    }
  });

  it('places river lily pads and pebbles away from bridges and within both desktop and mobile viewports', () => {
    const mobileNodes = sampleNodes(195);
    const features = buildRiverFeatures(mobileNodes, 390, 600);
    const crossings = findRiverCrossings(mobileNodes);
    assert.ok(features.length >= 1);
    for (const f of features) {
      assert.ok(f.x > 20 && f.x < 370);
      for (const c of crossings) {
        assert.ok(Math.hypot(f.x - c.x, f.y - c.y) >= 42);
      }
    }

    const props = buildJungleProps(mobileNodes, [{ id: 'u2', y: 376, hasCast: true, castSide: 'right' }], 390, 600);
    const fireflies = buildFireflies(mobileNodes, 390);
    assert.ok(props.length >= 8);
    assert.ok(fireflies.length >= 4);
    for (const f of fireflies) {
      assert.ok(f.x >= 18 && f.x <= 372);
    }
  });

  it('builds a continuous multi-unit river scene and caches it by courseSlug until layout changes', () => {
    clearRiverSceneCache();
    const multiUnitNodes: JungleNodeSpot[] = [
      { id: 'u1-a', x: 390, y: 90, bank: 'right', kind: 'lesson', done: true, hasCast: true, castSide: 'left' },
      { id: 'u1-b', x: 296, y: 210, bank: 'left', kind: 'review', done: true, hasCast: false },
      { id: 'u2-a', x: 394, y: 410, bank: 'right', kind: 'lesson', done: false, hasCast: true, castSide: 'left' },
      { id: 'u2-b', x: 298, y: 540, bank: 'left', kind: 'lesson', done: false, hasCast: false },
    ];
    const seps = [{ id: 'u2', y: 310, hasCast: false }];

    const sceneA = buildRiverScene({
      courseSlug: 'jungle-scene-test',
      nodes: multiUnitNodes,
      seps,
      width: 688,
      height: 700,
      riverHalfWidth: 26,
    });
    assert.ok(sceneA);
    assert.equal(sceneA.crossings.length, 3);
    assert.ok(sceneA.crossings.some((c) => c.y === (210 + 410) / 2));

    // Repeated call with identical courseSlug + geometry returns exact cached scene reference
    const sceneB = buildRiverScene({
      courseSlug: 'jungle-scene-test',
      nodes: multiUnitNodes,
      seps,
      width: 688,
      height: 700,
      riverHalfWidth: 26,
    });
    assert.strictEqual(sceneB, sceneA);

    // Geometry/height change invalidates cache cleanly
    const sceneResized = buildRiverScene({
      courseSlug: 'jungle-scene-test',
      nodes: multiUnitNodes,
      seps,
      width: 688,
      height: 760,
      riverHalfWidth: 26,
    });
    assert.ok(sceneResized);
    assert.notStrictEqual(sceneResized, sceneA);
  });

  it('maps course slugs cleanly to biomes and places all Module 2 Savanna nodes on clear left/right banks', () => {
    assert.equal(biomeForCourse(JUNGLE_COURSE_SLUG), 'jungle');
    assert.equal(biomeForCourse('veterinary'), 'jungle');
    assert.equal(biomeForCourse('who-is-the-elephant'), null);
    assert.equal(biomeForCourse('slonovedenie'), 'savanna');
    assert.equal(biomeForCourse('other-course'), null);
    assert.equal(biomeForCourse(undefined), null);

    for (let i = 0; i < 50; i++) {
      const off = savannaWaveOffset(i);
      assert.ok(Math.abs(off) >= 44, `Expected savanna node ${i} to sit on bank clearing, got ${off}`);
    }
  });

  it('builds Savanna & Sands biome props with cliffs, acacias, baobabs, lizard rocks, scrub bushes, boundary cacti, and zero jungle props', () => {
    clearRiverSceneCache();
    const midX = 344;
    const savannaNodes: JungleNodeSpot[] = [
      { id: 'lsn:slon-1-1', x: midX + savannaWaveOffset(0), y: 92, bank: 'right', kind: 'lesson', done: false, hasCast: true, castSide: 'left' },
      { id: 'lsn:slon-1-2', x: midX + savannaWaveOffset(1), y: 190, bank: 'right', kind: 'lesson', done: false, hasCast: false },
      { id: 'chest:unit:slon-1', x: midX + savannaWaveOffset(2), y: 288, bank: 'right', kind: 'chest', done: false, hasCast: false },
      { id: 'lsn:slon-1-3', x: midX + savannaWaveOffset(3), y: 392, bank: 'left', kind: 'lesson', done: false, hasCast: false },
      { id: 'lsn:slon-1-4', x: midX + savannaWaveOffset(4), y: 492, bank: 'left', kind: 'lesson', done: false, hasCast: false },
      { id: 'review:unit:slon-1', x: midX + savannaWaveOffset(5), y: 590, bank: 'left', kind: 'review', done: false, hasCast: false },
    ];
    const props = buildSavannaProps(savannaNodes, [{ id: 'unit:slon-2', x: 298, y: 690, hasCast: false }], 688, 760);
    const kinds = new Set(props.map((p) => p.kind));

    assert.ok(kinds.has('cliff'));
    assert.ok(kinds.has('acacia'));
    assert.ok(kinds.has('baobab'));
    assert.ok(kinds.has('cactus'));
    assert.ok(kinds.has('lizardRock'));
    assert.ok(kinds.has('scrubBush'));
    assert.ok(kinds.has('dryGrass'));
    assert.equal(kinds.has('tree'), false);
    assert.equal(kinds.has('mushrooms'), false);
    assert.equal(kinds.has('berryBush'), false);

    for (const p of props) {
      assert.ok(p.x >= 0 && p.x <= 688);
      if (p.kind !== 'crackedEarth' && p.kind !== 'sandHollow' && p.kind !== 'cliff') {
        for (const n of savannaNodes) {
          assert.ok(Math.hypot(p.x - n.x, p.y - n.y) >= 44, `Savanna prop ${p.kind} at (${p.x},${p.y}) overlaps node ${n.id}`);
        }
      }
    }

    const rf = buildSavannaRiverFeatures(savannaNodes, 688, 760);
    assert.ok(rf.some((f) => f.kind === 'glint'));
    assert.equal(rf.some((f) => f.kind === 'lilypad'), false);

    const savannaScene = buildRiverScene({
      courseSlug: 'slonovedenie',
      biome: 'savanna',
      nodes: savannaNodes,
      seps: [],
      width: 688,
      height: 760,
      riverHalfWidth: 21,
    });
    assert.ok(savannaScene);
    assert.equal(savannaScene.crossings.length, 1);
    assert.equal(savannaScene.crossings[0]!.fromBank, 'right');
    assert.equal(savannaScene.crossings[0]!.toBank, 'left');
  });

  it('builds seamless biome boundary transition inside a single river scene without altering crossings or nodes', () => {
    clearRiverSceneCache();
    const nodes = sampleNodes(344);
    const totalHeight = 470 + 120 + BIOME_TRANSITION_HEIGHT;

    const plainScene = buildRiverScene({
      courseSlug: 'biome-transition-test',
      biome: 'jungle',
      nodes,
      seps: [{ id: 'u2', y: 376, hasCast: false }],
      width: 688,
      height: 590,
      riverHalfWidth: 26,
    });
    const transScene = buildRiverScene({
      courseSlug: 'biome-transition-test',
      biome: 'jungle',
      nextBiome: 'savanna',
      transitionHeight: BIOME_TRANSITION_HEIGHT,
      nodes,
      seps: [{ id: 'u2', y: 376, hasCast: false }],
      width: 688,
      height: totalHeight,
      riverHalfWidth: 26,
    });

    assert.ok(plainScene && transScene);
    assert.notStrictEqual(transScene, plainScene);
    assert.equal(transScene.crossings.length, plainScene.crossings.length);
    assert.equal(transScene.transitionStartY, totalHeight - BIOME_TRANSITION_HEIGHT);
    assert.ok(transScene.signpost);
    assert.ok(transScene.signpost.y > transScene.transitionStartY!);
    assert.ok(transScene.riverPts[transScene.riverPts.length - 1]!.y > totalHeight);

    const jungleProps = transScene.props.filter((p) => p.biome === 'jungle');
    const savannaProps = transScene.props.filter((p) => p.biome === 'savanna');
    assert.ok(jungleProps.length > 0);
    assert.ok(savannaProps.length > 0);
    assert.ok(savannaProps.some((p) => p.kind === 'acacia' || p.kind === 'baobab'));
    assert.ok(savannaProps.some((p) => p.kind === 'termiteMound'));
    assert.ok(savannaProps.some((p) => p.opacity !== undefined && p.opacity < 1));
    assert.ok(jungleProps.some((p) => p.opacity !== undefined && p.opacity < 1));
    assert.ok(transScene.riverFeatures.some((rf) => rf.biome === 'savanna'));
  });

  it('computes trail-aligned unit signpost spots and splits boundary trails cleanly around the plank and post', () => {
    // 1. De Casteljau subdivision preserves curve point at t
    const p0 = { x: 286, y: 380 };
    const p1 = { x: 286, y: 467 };
    const p2 = { x: 298, y: 467 };
    const p3 = { x: 298, y: 554 };
    const mid = cubicBezierPoint(p0, p1, p2, p3, 0.5);
    const split = splitCubicBezier(p0, p1, p2, p3, 0.5);
    assert.ok(Math.abs(split.left[3].x - mid.x) < 1e-6);
    assert.ok(Math.abs(split.left[3].y - mid.y) < 1e-6);
    assert.ok(Math.abs(split.right[0].x - mid.x) < 1e-6);

    // 2. Same-bank unit boundary centers signpost directly on Bezier midpoint & breaks trail around box
    const samePrev: JungleNodeSpot = { id: 'u1-end', x: 286, y: 380, bank: 'left', kind: 'review', done: true, hasCast: false };
    const sameNext: JungleNodeSpot = { id: 'u2-start', x: 298, y: 554, bank: 'left', kind: 'lesson', done: false, hasCast: false };
    const sameSpot = computeUnitSignpostSpot(samePrev, sameNext, { yTop: 429, yBot: 505 });
    assert.equal(sameSpot.crossingY, undefined);
    assert.equal(sameSpot.y, 467);
    assert.ok(sameSpot.x >= 286 && sameSpot.x <= 298);

    const sameTrail = buildBoundaryTrailSegments(samePrev, sameNext, sameSpot);
    assert.ok(sameTrail.beforePath.startsWith('M 286 380 C '));
    assert.ok(sameTrail.afterPath.endsWith('298 554'));
    const preNums = sameTrail.beforePath.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
    const postNums = sameTrail.afterPath.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
    const preEndY = preNums[preNums.length - 1]!;
    const postStartY = postNums[1]!;
    assert.ok(preEndY <= sameSpot.y - 24, `Upper trail segment should stop above plank (${preEndY} vs ${sameSpot.y - 25})`);
    assert.ok(postStartY >= sameSpot.y + 35, `Lower trail segment should resume below post (${postStartY} vs ${sameSpot.y + 36})`);

    // 3. Cross-bank unit boundary places signpost inland on prev bank with delayed Stone Ford crossing below it
    const crossPrev: JungleNodeSpot = { id: 's1-end', x: 392, y: 288, bank: 'right', kind: 'chest', done: false, hasCast: false };
    const crossNext: JungleNodeSpot = { id: 's2-start', x: 294, y: 500, bank: 'left', kind: 'lesson', done: false, hasCast: false };
    const crossSpot = computeUnitSignpostSpot(crossPrev, crossNext, { yTop: 337, yBot: 451 }, 688);
    assert.equal(crossSpot.x, 410);
    assert.equal(crossSpot.y, 373);
    assert.equal(crossSpot.crossingY, 429);

    const crossTrail = buildBoundaryTrailSegments(crossPrev, crossNext, crossSpot, 344);
    assert.ok(crossTrail.beforePath.endsWith('410 348'));
    assert.ok(crossTrail.afterPath.startsWith('M 410 409 C '));
    assert.ok(crossTrail.afterPath.includes('344 429 C '));
    assert.ok(crossTrail.afterPath.endsWith('294 500'));

    const riverWithCrossSign = computeRiverPoints(
      [crossPrev, crossNext],
      688,
      620,
      'savanna',
      undefined,
      [{ id: 's2', ...crossSpot, hasCast: false }],
    );
    const ptAtSignY = riverWithCrossSign.find((pt) => pt.y === crossSpot.y);
    assert.ok(ptAtSignY && crossSpot.x - ptAtSignY.x >= 80 + 21, 'River should hold clear of cross-bank signpost plank');

    // 4. Unit boundary flora in jungle avoids nodes & never spawns desert cacti
    const seps = [{ id: 'u2', x: 292, y: 467, hasCast: false }];
    const props = buildJungleProps([samePrev, sameNext], seps, 688, 700);
    assert.equal(props.some((pr) => pr.kind === 'cactus'), false);
    assert.ok(props.some((pr) => pr.kind !== 'grassPatch' && Math.abs(pr.y - 467) < 40));
    for (const pr of props) {
      if (pr.kind === 'grassPatch') continue;
      assert.ok(Math.hypot(pr.x - samePrev.x, pr.y - samePrev.y) >= 42, `Prop ${pr.kind} overlapped prev node`);
      assert.ok(Math.hypot(pr.x - sameNext.x, pr.y - sameNext.y) >= 42, `Prop ${pr.kind} overlapped next node`);
    }

    // 4b. Savanna places varied cacti cleanly near multiple unit boundaries without overlapping nodes
    const multiSavannaNodes: JungleNodeSpot[] = [
      { id: 's1', x: 145, y: 120, bank: 'left', kind: 'review', done: false, hasCast: false },
      { id: 's2', x: 145, y: 310, bank: 'left', kind: 'lesson', done: false, hasCast: false },
      { id: 's3', x: 243, y: 500, bank: 'right', kind: 'review', done: false, hasCast: false },
      { id: 's4', x: 243, y: 690, bank: 'right', kind: 'lesson', done: false, hasCast: false },
    ];
    const multiSeps = [
      { id: 'u2', x: 145, y: 215, hasCast: false },
      { id: 'u3', x: 243, y: 595, hasCast: false },
    ];
    const mobSavProps = buildSavannaProps(multiSavannaNodes, multiSeps, 390, 820);
    const cacti = mobSavProps.filter((pr) => pr.kind === 'cactus');
    assert.equal(cacti.length, 2);
    assert.notEqual(cacti[0]!.variant, cacti[1]!.variant);
    for (const c of cacti) {
      for (const n of multiSavannaNodes) {
        assert.ok(Math.hypot(c.x - n.x, c.y - n.y) >= 52, `Cactus at (${c.x},${c.y}) too close to node ${n.id}`);
      }
    }

    // 5. Title wrapping stays balanced within <= 3 lines
    assert.deepEqual(wrapUnitSignLines('Хобот и питание'), ['Хобот и питание']);
    const two = wrapUnitSignLines('Этап 3. Питание и работа организма');
    assert.equal(two.length, 2);
    assert.ok(two.every((l) => l.length <= 22));
    const longTwo = wrapUnitSignLines('Этап 7. Происхождение и разнообразие');
    assert.equal(longTwo.length, 2);
    assert.ok(longTwo.every((l) => l.length <= 22));
  });

  it('biomePlan: slonovedenie — единая саванна (сегментные планы выключены решением)', () => {
    const segs = resolveBiomePlan('slonovedenie', 9);
    assert.deepEqual(segs, [{ fromUnit: 0, toUnit: 8, biome: 'savanna' }]);
  });
  it('biomePlan: курс без плана — целиком fallback (savanna)', () => {
    assert.deepEqual(resolveBiomePlan('some-draft', 4), [{ fromUnit: 0, toUnit: 3, biome: 'savanna' }]);
    assert.deepEqual(resolveBiomePlan('veterinary', 2), [{ fromUnit: 0, toUnit: 1, biome: 'jungle' }]);
  });
  it('biomePlan: плана нет — весь курс добирается fallback (savanna)', () => {
    const segs = resolveBiomePlan('slonovedenie', 5);
    assert.deepEqual(segs, [{ fromUnit: 0, toUnit: 4, biome: 'savanna' }]);
  });

  it('builds organic riverBedPath with natural width variation and seamless seam width matching', () => {
    clearRiverSceneCache();
    const nodes: JungleNodeSpot[] = [
      { id: 'r1', x: 648, y: 120, bank: 'right', kind: 'lesson', done: false, hasCast: false },
      { id: 'r2', x: 658, y: 290, bank: 'right', kind: 'lesson', done: false, hasCast: false },
      { id: 'r3', x: 540, y: 490, bank: 'left', kind: 'lesson', done: false, hasCast: false },
      { id: 'r4', x: 648, y: 690, bank: 'right', kind: 'lesson', done: false, hasCast: false },
    ];
    const scene = buildRiverScene({
      courseSlug: 'geo-test',
      biome: 'savanna',
      nextBiome: 'jungle',
      transitionHeight: 280,
      startAtCenter: false,
      endAtCenter: true,
      nodes,
      seps: [],
      width: 1200,
      height: 1120,
      riverHalfWidth: 21,
    });
    assert.ok(scene);
    assert.ok(scene.banks.riverBedPath && scene.banks.riverBedPath.startsWith('M ') && scene.banks.riverBedPath.endsWith('Z'));

    // Measure half-widths along the river to confirm organic narrowing/widening (not constant pipe)
    const widths: number[] = [];
    for (let i = 0; i < scene.banks.leftEdgePts.length; i++) {
      const l = scene.banks.leftEdgePts[i]!;
      const ri = scene.banks.rightEdgePts[i]!;
      widths.push(Math.hypot(ri.x - l.x, ri.y - l.y));
    }
    const minW = Math.min(...widths);
    const maxW = Math.max(...widths);
    assert.ok(maxW - minW >= 8, `expected organic width variation >=8px, got min=${minW.toFixed(1)} max=${maxW.toFixed(1)}`);
    // Headwater near top (!startAtCenter) should be narrower than widest meander reach
    assert.ok(widths[0]! < maxW - 4, `expected narrower headwater (${widths[0]!.toFixed(1)}) than max (${maxW.toFixed(1)})`);
    // Boundary seam (endAtCenter) stays centered near exact 2*riverHalfWidth (42px)
    const endW = widths[widths.length - 1]!;
    assert.ok(Math.abs(endW - 42) <= 2, `expected seamless end width near 42px, got ${endW.toFixed(1)}`);
  });

  it('builds a bounded watershed with a springhead source and terminal lagoon clear of margins, plus vitality width modulation', () => {
    clearRiverSceneCache();
    const nodes: JungleNodeSpot[] = [
      { id: 'w1', x: 648, y: 180, bank: 'right', kind: 'lesson', done: true, hasCast: false },
      { id: 'w2', x: 658, y: 340, bank: 'right', kind: 'lesson', done: true, hasCast: false },
      { id: 'w3', x: 540, y: 540, bank: 'left', kind: 'lesson', done: false, hasCast: false },
      { id: 'w4', x: 648, y: 740, bank: 'right', kind: 'lesson', done: false, hasCast: false },
    ];
    const scene = buildRiverScene({
      courseSlug: 'watershed-test',
      biome: 'savanna',
      startAtCenter: false,
      endAtCenter: false,
      naturalHeadwater: true,
      terminusY: 880,
      vitalityStops: [
        { y: 0, v: 1 },
        { y: 420, v: 1 },
        { y: 560, v: 0 },
        { y: 1080, v: 0 },
      ],
      nodes,
      seps: [],
      width: 1200,
      height: 1080,
      riverHalfWidth: 21,
    });
    assert.ok(scene);
    assert.ok(scene.headwater, 'expected springhead endpoint');
    assert.ok(scene.terminus, 'expected terminal lagoon endpoint');
    assert.ok(scene.riverPts[0]!.y >= 40, `river should start cleanly below header banner, got y=${scene.riverPts[0]!.y}`);
    assert.ok(scene.riverPts[scene.riverPts.length - 1]!.y <= 900, `river should terminate before .path-end, got y=${scene.riverPts[scene.riverPts.length - 1]!.y}`);
    assert.ok(scene.banks.shoreContourPath && scene.banks.shoreContourPath.includes('Z'), 'expected closed perimeter shoreContourPath');
    for (const rf of scene.riverFeatures) {
      assert.ok(rf.y > scene.headwater!.y + 8 && rf.y < scene.terminus!.y - 10, `river feature leaked past endpoints at y=${rf.y}`);
    }
    const upperIdx = scene.riverPts.findIndex((pt) => pt.y >= 260 && pt.y <= 320);
    const lowerIdx = scene.riverPts.findIndex((pt) => pt.y >= 640 && pt.y <= 700);
    assert.ok(upperIdx > 0 && lowerIdx > upperIdx);
    const upperLeft = scene.banks.leftEdgePts[Math.min(scene.banks.leftEdgePts.length - 1, upperIdx * 3)]!;
    const upperRight = scene.banks.rightEdgePts[Math.min(scene.banks.rightEdgePts.length - 1, upperIdx * 3)]!;
    const lowerLeft = scene.banks.leftEdgePts[Math.min(scene.banks.leftEdgePts.length - 1, lowerIdx * 3)]!;
    const lowerRight = scene.banks.rightEdgePts[Math.min(scene.banks.rightEdgePts.length - 1, lowerIdx * 3)]!;
    const upperW = Math.hypot(upperRight.x - upperLeft.x, upperRight.y - upperLeft.y);
    const lowerW = Math.hypot(lowerRight.x - lowerLeft.x, lowerRight.y - lowerLeft.y);
    assert.ok(upperW > lowerW + 6, `expected lush upper reach (${upperW.toFixed(1)}) wider than dry lower reach (${lowerW.toFixed(1)})`);
  });
});
