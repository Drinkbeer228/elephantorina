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
  SAVANNA_ZONE2_ID,
  SAVANNA_ZONE3_ID,
  SAVANNA_ZONE4_ID,
  SAVANNA_ZONE5_ID,
  SAVANNA_ZONE6_ID,
  SAVANNA_ZONE7_ID,
  SAVANNA_ZONE8_ID,
  SAVANNA_ZONE9_ID,
  savannaWaveOffset,
  splitCubicBezier,
  wrapUnitSignLines,
  zoneWeightAtY,
  type JungleNodeSpot,
  type JungleSepSpot,
  type JungleUnitBand,
} from './jungleLayout';

function zoneSpot(
  p: Pick<JungleNodeSpot, 'id' | 'x' | 'y' | 'bank' | 'unitIndex'> &
    Partial<Pick<JungleNodeSpot, 'kind' | 'done' | 'hasCast' | 'castSide'>>,
): JungleNodeSpot {
  return { kind: 'lesson', done: false, hasCast: false, ...p };
}

function zoneSep(
  p: Pick<JungleSepSpot, 'id' | 'y'> & Partial<Pick<JungleSepSpot, 'x' | 'crossingY' | 'hasCast' | 'castSide'>>,
): JungleSepSpot {
  return { hasCast: false, ...p };
}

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

  it('computes smooth Zone 2 boundary weights across 1->2 and 2->3 transitions', () => {
    const band: Pick<JungleUnitBand, 'yStart' | 'yEnd'> = { yStart: 900, yEnd: 2400 };
    assert.equal(zoneWeightAtY(860, band), 0);
    assert.equal(zoneWeightAtY(2540, band), 0);
    const entryMid = zoneWeightAtY(940, band);
    assert.ok(entryMid > 0 && entryMid < 1, `expected smooth 1->2 entry taper, got ${entryMid}`);
    assert.equal(zoneWeightAtY(1500, band), 1);
    const exitMid = zoneWeightAtY(2440, band);
    assert.ok(exitMid > 0 && exitMid < 1, `expected smooth 2->3 exit taper, got ${exitMid}`);
  });

  it('places cohesive Zone 2 kopje landmarks, rock slabs, small mounds, and cracked earth cleanly on 390px mobile without UI or river overlaps', () => {
    clearRiverSceneCache();
    const width = 390;
    const midX = width / 2;
    const mobOffset = (idx: number) => Math.round(savannaWaveOffset(idx) * 0.78);
    // Simulate Unit 1 tail -> full 14-lesson Unit 2 -> Unit 3 start at 390px mobile
    const nodes: JungleNodeSpot[] = [];
    for (let i = 0; i < 20; i++) {
      const off = mobOffset(i);
      const unitIndex = i < 3 ? 0 : i < 18 ? 1 : 2;
      nodes.push({
        id: `n-${i}`,
        x: midX + off,
        y: 120 + i * 138,
        bank: off >= 0 ? 'right' : 'left',
        kind: i === 17 ? 'review' : 'lesson',
        done: i < 2,
        hasCast: i === 0 || i === 9 || i === 15,
        ...(i === 0 ? { castSide: 'left' as const } : i === 9 ? { castSide: 'right' as const } : i === 15 ? { castSide: 'left' as const } : {}),
        unitIndex,
      });
    }
    const seps = [
      { id: SAVANNA_ZONE2_ID, y: 470, x: midX, hasCast: true, castSide: 'left' as const },
      { id: 'unit:slon-3', y: 2540, x: midX, hasCast: false },
    ];
    const units: JungleUnitBand[] = [
      { id: 'unit:slon-1', yStart: 80, yEnd: 460, color: '#22c55e' },
      { id: SAVANNA_ZONE2_ID, yStart: 480, yEnd: 2530, color: '#0ea5e9' },
      { id: 'unit:slon-3', yStart: 2550, yEnd: 2950, color: '#f59e0b' },
    ];
    const height = 2980;
    const scene = buildRiverScene({
      courseSlug: 'savanna-z2-mobile-test',
      biome: 'savanna',
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth: 17,
    });
    assert.ok(scene);

    const z2 = scene.props.filter((p) => p.zoneId === SAVANNA_ZONE2_ID);
    assert.ok(z2.length >= 12, `expected rich Zone 2 scenery, got ${z2.length}`);
    assert.ok(z2.filter((p) => p.kind === 'cliff').length >= 2, 'expected at least 2 Zone 2 granite kopje landmarks');
    assert.ok(z2.some((p) => p.kind === 'lizardRock'), 'expected Zone 2 sun-warmed granite slabs');
    assert.ok(z2.some((p) => p.kind === 'termiteMound'), 'expected Zone 2 small termite mounds');
    assert.ok(z2.some((p) => p.kind === 'crackedEarth'), 'expected Zone 2 cracked clay ground details');
    assert.ok(
      z2.some((p) => p.kind === 'scrubBush' || p.kind === 'acacia' || p.kind === 'thornBush'),
      'expected Zone 2 shady pocket vegetation',
    );

    // Every non-cliff Zone 2 prop avoids node discs, companion .cast-slot boxes, mobile `.node-tag` boxes, river water & centered `.unit-sep-pill`
    for (const p of z2) {
      assert.ok(p.y >= 450 && p.y <= 2660, `Zone 2 prop ${p.kind} leaked far outside Unit 2 at y=${p.y}`);
      if (p.kind !== 'cliff') {
        for (const n of nodes) {
          assert.ok(Math.hypot(p.x - n.x, p.y - n.y) >= 44, `Zone 2 prop ${p.kind} overlapped node ${n.id}`);
          if (n.hasCast && n.castSide) {
            const castCenterX = n.castSide === 'left' ? n.x - 140 : n.x + 140;
            const inCast = Math.abs(p.x - castCenterX) < 50 && Math.abs(p.y - n.y) < 48;
            assert.equal(inCast, false, `Zone 2 prop ${p.kind} (${p.x},${p.y}) overlapped .cast-slot of ${n.id}`);
          }
          const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
          const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
          const inTagBox = p.x >= tagLeft - 14 && p.x <= tagRight + 14 && p.y >= n.y + 12 && p.y <= n.y + 94;
          assert.equal(inTagBox, false, `Zone 2 prop ${p.kind} (${p.x},${p.y}) overlapped mobile .node-tag of ${n.id}`);
        }
        for (const sep of seps) {
          const inSepPill = Math.abs(p.x - width / 2) < 150 && Math.abs(p.y - sep.y) < 34;
          assert.equal(inSepPill, false, `Zone 2 prop ${p.kind} overlapped sep pill ${sep.id}`);
        }
      }
    }

    // Jungle biome never emits Savanna Zone 2 props
    const jungleScene = buildRiverScene({
      courseSlug: 'veterinary-z2-none',
      biome: 'jungle',
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth: 20,
    });
    assert.ok(jungleScene);
    assert.equal(jungleScene.props.filter((p) => p.zoneId === SAVANNA_ZONE2_ID).length, 0);
  });

  it('places Zone 3 lowland salt lick near existing river, 1–2 small termite mounds, sedge, moist grass & soft earth on 390px mobile without overlaps', () => {
    clearRiverSceneCache();
    const width = 390;
    const midX = width / 2;
    const mobOffset = (idx: number) => Math.round(savannaWaveOffset(idx) * 0.78);
    // Simulate Unit 2 tail -> full 11-node Unit 3 (10 lessons + review) -> Unit 4 start at 390px mobile
    const nodes: JungleNodeSpot[] = [];
    for (let i = 0; i < 16; i++) {
      const off = mobOffset(15 + i);
      const unitIndex = i < 2 ? 1 : i < 13 ? 2 : 3;
      nodes.push({
        id: `z3n-${i}`,
        x: midX + off,
        y: 120 + i * 138,
        bank: off >= 0 ? 'right' : 'left',
        kind: i === 12 ? 'review' : 'lesson',
        done: false,
        hasCast: i === 2 || i === 7 || i === 11,
        ...(i === 2 ? { castSide: 'left' as const } : i === 7 ? { castSide: 'right' as const } : i === 11 ? { castSide: 'left' as const } : {}),
        unitIndex,
      });
    }
    const seps = [
      { id: SAVANNA_ZONE3_ID, y: 332, x: midX, hasCast: false },
      { id: 'unit:slon-4', y: 1850, x: midX, hasCast: false },
    ];
    const units: JungleUnitBand[] = [
      { id: SAVANNA_ZONE2_ID, yStart: 80, yEnd: 320, color: '#0ea5e9' },
      { id: SAVANNA_ZONE3_ID, yStart: 344, yEnd: 1838, color: '#f59e0b' },
      { id: 'unit:slon-4', yStart: 1862, yEnd: 2300, color: '#ec4899' },
    ];
    const height = 2320;
    const riverHalfWidth = 17;
    const scene = buildRiverScene({
      courseSlug: 'savanna-z3-mobile-test',
      biome: 'savanna',
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth,
    });
    assert.ok(scene);

    const z3 = scene.props.filter((p) => p.zoneId === SAVANNA_ZONE3_ID);
    const saltLicks = z3.filter((p) => p.kind === 'saltLick');
    const mounds = z3.filter((p) => p.kind === 'termiteMound');
    const sedges = z3.filter((p) => p.kind === 'sedgeClump');
    const moistGrasses = z3.filter((p) => p.kind === 'moistGrass');
    const softEarths = z3.filter((p) => p.kind === 'softEarth');

    assert.ok(saltLicks.length >= 1 && saltLicks.length <= 2, `expected 1-2 saltLick elements, got ${saltLicks.length}`);
    assert.ok(mounds.length >= 1 && mounds.length <= 2, `expected 1-2 termiteMound elements, got ${mounds.length}`);
    assert.ok(sedges.length >= 3, `expected sedgeClump bank flora, got ${sedges.length}`);
    assert.ok(moistGrasses.length >= 3, `expected moistGrass lowland tufts, got ${moistGrasses.length}`);
    assert.ok(softEarths.length >= 6, `expected softEarth damp patches, got ${softEarths.length}`);

    // Verify no overlapping with nodes, .cast-slot, mobile .node-tag, sep pills, or water channel
    for (const p of z3) {
      assert.ok(p.y >= 316 && p.y <= 1962, `Zone 3 prop ${p.kind} leaked far outside Unit 3 at y=${p.y}`);
      for (const n of nodes) {
        assert.ok(Math.hypot(p.x - n.x, p.y - n.y) >= 44, `Zone 3 prop ${p.kind} overlapped node ${n.id}`);
        if (n.hasCast && n.castSide) {
          const castCenterX = n.castSide === 'left' ? n.x - 140 : n.x + 140;
          const inCast = Math.abs(p.x - castCenterX) < 50 && Math.abs(p.y - n.y) < 48;
          assert.equal(inCast, false, `Zone 3 prop ${p.kind} (${p.x},${p.y}) overlapped .cast-slot of ${n.id}`);
        }
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        const inTagBox = p.x >= tagLeft - 14 && p.x <= tagRight + 14 && p.y >= n.y + 12 && p.y <= n.y + 94;
        assert.equal(inTagBox, false, `Zone 3 prop ${p.kind} (${p.x},${p.y}) overlapped mobile .node-tag of ${n.id}`);
      }
      for (const sep of seps) {
        const inSepPill = Math.abs(p.x - width / 2) < 150 && Math.abs(p.y - sep.y) < 34;
        assert.equal(inSepPill, false, `Zone 3 prop ${p.kind} overlapped sep pill ${sep.id}`);
      }
    }

    // Salt lick sits near the river bank without entering the water channel
    for (const sl of saltLicks) {
      let minDistToRiver = Infinity;
      for (const pt of scene.riverPts) {
        const d = Math.hypot(sl.x - pt.x, sl.y - pt.y);
        if (d < minDistToRiver) minDistToRiver = d;
      }
      assert.ok(
        minDistToRiver >= riverHalfWidth + 16 && minDistToRiver <= riverHalfWidth + 110,
        `Expected saltLick near riverbank (dist ${minDistToRiver.toFixed(1)})`,
      );
    }

    // Changing Unit 3 bounds invalidates buildRiverScene cache cleanly
    const shiftedUnits = units.map((u) => (u.id === SAVANNA_ZONE3_ID ? { ...u, yEnd: u.yEnd + 40 } : u));
    const shiftedScene = buildRiverScene({
      courseSlug: 'savanna-z3-mobile-test',
      biome: 'savanna',
      units: shiftedUnits,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth,
    });
    assert.notStrictEqual(shiftedScene, scene);

    // Jungle biome never emits Savanna Zone 3 props
    const jungleScene = buildRiverScene({
      courseSlug: 'veterinary-z3-none',
      biome: 'jungle',
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth: 20,
    });
    assert.ok(jungleScene);
    assert.equal(jungleScene.props.filter((p) => p.zoneId === SAVANNA_ZONE3_ID).length, 0);
  });

  it('places Zone 4 gathering groves (tree+bush clusters), shade anchors & riverside trail accents on 390px mobile without overlaps', () => {
    clearRiverSceneCache();
    const width = 390;
    const midX = width / 2;
    const mobOffset = (idx: number) => Math.round(savannaWaveOffset(idx) * 0.78);
    // Simulate Unit 3 tail -> full 12-node Unit 4 (11 lessons + review) -> Unit 5 start at 390px mobile
    const nodes: JungleNodeSpot[] = [];
    for (let i = 0; i < 17; i++) {
      const off = mobOffset(26 + i);
      const unitIndex = i < 2 ? 2 : i < 14 ? 3 : 4;
      nodes.push({
        id: `z4n-${i}`,
        x: midX + off,
        y: 120 + i * 138,
        bank: off >= 0 ? 'right' : 'left',
        kind: i === 13 ? 'review' : 'lesson',
        done: false,
        hasCast: i === 3 || i === 8 || i === 12,
        ...(i === 3 ? { castSide: 'left' as const } : i === 8 ? { castSide: 'right' as const } : i === 12 ? { castSide: 'left' as const } : {}),
        unitIndex,
      });
    }
    const seps = [
      { id: SAVANNA_ZONE4_ID, y: 332, x: midX, hasCast: false },
      { id: 'unit:slon-5', y: 1988, x: midX, hasCast: false },
    ];
    const units: JungleUnitBand[] = [
      { id: SAVANNA_ZONE3_ID, yStart: 80, yEnd: 320, color: '#f59e0b' },
      { id: SAVANNA_ZONE4_ID, yStart: 344, yEnd: 1976, color: '#ec4899' },
      { id: 'unit:slon-5', yStart: 2000, yEnd: 2440, color: '#14b8a6' },
    ];
    const height = 2460;
    const riverHalfWidth = 17;
    const scene = buildRiverScene({
      courseSlug: 'savanna-z4-mobile-test',
      biome: 'savanna',
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth,
    });
    assert.ok(scene);

    const z4 = scene.props.filter((p) => p.zoneId === SAVANNA_ZONE4_ID);
    const trees = z4.filter((p) => p.kind === 'acacia' || p.kind === 'baobab');
    const bushes = z4.filter((p) => p.kind === 'scrubBush' || p.kind === 'thornBush');
    const trailTraces = z4.filter((p) => p.kind === 'sandHollow' || p.kind === 'softEarth');
    const bankAccents = z4.filter((p) => p.kind === 'sandStone' || p.kind === 'dryGrass' || p.kind === 'moistGrass');

    assert.ok(trees.length >= 2 && trees.length <= 4, `expected 2-4 gathering grove trees, got ${trees.length}`);
    assert.ok(bushes.length >= 3, `expected companion bush clusters, got ${bushes.length}`);
    assert.ok(trailTraces.length >= 5, `expected riverside trail & resting earth traces, got ${trailTraces.length}`);
    assert.ok(bankAccents.length >= 4, `expected bank pebble/grass accents, got ${bankAccents.length}`);

    // At least one tree has a companion bush clustered nearby (<= 55px)
    const hasCluster = trees.some((t) =>
      bushes.some((b) => Math.hypot(t.x - b.x, t.y - b.y) <= 55),
    );
    assert.equal(hasCluster, true, 'expected at least one tree+bush gathering cluster');

    // Verify no overlapping with nodes, .cast-slot, mobile .node-tag, sep pills, crossings, or river water
    for (const p of z4) {
      assert.ok(p.y >= 316 && p.y <= 2100, `Zone 4 prop ${p.kind} leaked far outside Unit 4 at y=${p.y}`);
      for (const n of nodes) {
        assert.ok(Math.hypot(p.x - n.x, p.y - n.y) >= 44, `Zone 4 prop ${p.kind} overlapped node ${n.id}`);
        if (n.hasCast && n.castSide) {
          const castCenterX = n.castSide === 'left' ? n.x - 140 : n.x + 140;
          const inCast = Math.abs(p.x - castCenterX) < 50 && Math.abs(p.y - n.y) < 48;
          assert.equal(inCast, false, `Zone 4 prop ${p.kind} (${p.x},${p.y}) overlapped .cast-slot of ${n.id}`);
        }
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        const inTagBox = p.x >= tagLeft - 14 && p.x <= tagRight + 14 && p.y >= n.y + 12 && p.y <= n.y + 94;
        assert.equal(inTagBox, false, `Zone 4 prop ${p.kind} (${p.x},${p.y}) overlapped mobile .node-tag of ${n.id}`);
      }
      for (const sep of seps) {
        const inSepPill = Math.abs(p.x - width / 2) < 150 && Math.abs(p.y - sep.y) < 34;
        assert.equal(inSepPill, false, `Zone 4 prop ${p.kind} overlapped sep pill ${sep.id}`);
      }
      for (const c of scene.crossings) {
        assert.ok(Math.hypot(p.x - c.x, p.y - c.y) >= 38, `Zone 4 prop ${p.kind} overlapped crossing at (${c.x},${c.y})`);
      }
      let minRiverDist = Infinity;
      for (const pt of scene.riverPts) {
        const d = Math.hypot(p.x - pt.x, p.y - pt.y);
        if (d < minRiverDist) minRiverDist = d;
      }
      assert.ok(minRiverDist >= riverHalfWidth + 6, `Zone 4 prop ${p.kind} entered river channel (dist=${minRiverDist.toFixed(1)})`);
    }

    // Changing Unit 4 bounds invalidates buildRiverScene cache cleanly
    const shiftedUnits = units.map((u) => (u.id === SAVANNA_ZONE4_ID ? { ...u, yEnd: u.yEnd + 40 } : u));
    const shiftedScene = buildRiverScene({
      courseSlug: 'savanna-z4-mobile-test',
      biome: 'savanna',
      units: shiftedUnits,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth,
    });
    assert.notStrictEqual(shiftedScene, scene);

    // Jungle biome never emits Savanna Zone 4 props
    const jungleScene = buildRiverScene({
      courseSlug: 'veterinary-z4-none',
      biome: 'jungle',
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth: 20,
    });
    assert.ok(jungleScene);
    assert.equal(jungleScene.props.filter((p) => p.zoneId === SAVANNA_ZONE4_ID).length, 0);
  });

  it('builds Savanna Zone 5 (unit:slon-5) yellow-barked fever-tree grove & bush shelters cleanly on mobile 390px without overlaps', () => {
    clearRiverSceneCache();
    const width = 390;
    const nodes: JungleNodeSpot[] = [
      zoneSpot({ id: 'lsn:slon-4-11', x: 138, y: 120, bank: 'left', unitIndex: 3 }),
      zoneSpot({ id: 'rev:slon-4', x: 138, y: 260, bank: 'left', unitIndex: 3, kind: 'review' }),
      zoneSpot({ id: 'lsn:slon-5-1', x: 252, y: 452, bank: 'right', unitIndex: 4 }),
      zoneSpot({ id: 'lsn:slon-5-2', x: 252, y: 604, bank: 'right', hasCast: true, castSide: 'left', unitIndex: 4 }),
      zoneSpot({ id: 'lsn:slon-5-3', x: 252, y: 756, bank: 'right', unitIndex: 4 }),
      zoneSpot({ id: 'lsn:slon-5-4', x: 138, y: 928, bank: 'left', unitIndex: 4 }),
      zoneSpot({ id: 'lsn:slon-5-5', x: 138, y: 1080, bank: 'left', unitIndex: 4 }),
      zoneSpot({ id: 'lsn:slon-5-6', x: 138, y: 1232, bank: 'left', hasCast: true, castSide: 'right', unitIndex: 4 }),
      zoneSpot({ id: 'lsn:slon-5-7', x: 252, y: 1404, bank: 'right', unitIndex: 4 }),
      zoneSpot({ id: 'lsn:slon-5-8', x: 252, y: 1556, bank: 'right', unitIndex: 4 }),
      zoneSpot({ id: 'lsn:slon-5-9', x: 252, y: 1708, bank: 'right', unitIndex: 4 }),
      zoneSpot({ id: 'lsn:slon-5-10', x: 138, y: 1880, bank: 'left', unitIndex: 4 }),
      zoneSpot({ id: 'rev:slon-5', x: 138, y: 2032, bank: 'left', unitIndex: 4, kind: 'review' }),
      zoneSpot({ id: 'lsn:slon-6-1', x: 252, y: 2224, bank: 'right', unitIndex: 5 }),
      zoneSpot({ id: 'lsn:slon-6-2', x: 252, y: 2376, bank: 'right', unitIndex: 5 }),
    ];
    const seps: JungleSepSpot[] = [
      zoneSep({ id: 'sep-5', x: 195, y: 356, crossingY: 394 }),
      zoneSep({ id: 'sep-6', x: 195, y: 2128, crossingY: 2166 }),
    ];
    const units: JungleUnitBand[] = [
      { id: SAVANNA_ZONE4_ID, yStart: 80, yEnd: 320, color: '#ec4899' },
      { id: SAVANNA_ZONE5_ID, yStart: 344, yEnd: 2092, color: '#f97316' },
      { id: 'unit:slon-6', yStart: 2116, yEnd: 2480, color: '#8b5cf6' },
    ];
    const height = 2500;
    const riverHalfWidth = 17;
    const scene = buildRiverScene({
      courseSlug: 'savanna-z5-mobile-test',
      biome: 'savanna',
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth,
    });
    assert.ok(scene);

    const z5 = scene.props.filter((p) => p.zoneId === SAVANNA_ZONE5_ID);
    const feverTrees = z5.filter((p) => p.kind === 'acacia' && (p.variant === 3 || p.variant === 4));
    const bushes = z5.filter((p) => p.kind === 'scrubBush' || p.kind === 'thornBush');
    const softGround = z5.filter((p) => p.kind === 'softEarth');
    const bankAccents = z5.filter((p) => p.kind === 'sandStone' || p.kind === 'dryGrass' || p.kind === 'moistGrass');

    assert.ok(feverTrees.length >= 2 && feverTrees.length <= 4, `expected 2-4 yellow-barked fever trees, got ${feverTrees.length}`);
    assert.ok(bushes.length >= 4, `expected sheltering bush groups, got ${bushes.length}`);
    assert.ok(softGround.length >= 4, `expected soft shelter earth pockets, got ${softGround.length}`);
    assert.ok(bankAccents.length >= 4, `expected bank grass/pebble accents, got ${bankAccents.length}`);

    // All fever trees stay cleanly inside 390px mobile viewport margins (no clipped trunks/canopies)
    for (const t of feverTrees) {
      assert.ok(t.x >= 46 && t.x <= width - 46, `fever tree at x=${t.x} too close to viewport edge`);
    }

    // At least one fever tree has a companion sheltering bush tucked beneath its canopy (<= 55px)
    const hasUnderCanopyShelter = feverTrees.some((t) =>
      bushes.some((b) => Math.hypot(t.x - b.x, t.y - b.y) <= 55),
    );
    assert.equal(hasUnderCanopyShelter, true, 'expected at least one fever tree + under-canopy bush shelter');

    // Verify no overlapping with nodes, .cast-slot, mobile .node-tag, sep pills, crossings, or river water
    for (const p of z5) {
      assert.ok(p.y >= 316 && p.y <= 2220, `Zone 5 prop ${p.kind} leaked far outside Unit 5 at y=${p.y}`);
      for (const n of nodes) {
        assert.ok(Math.hypot(p.x - n.x, p.y - n.y) >= 44, `Zone 5 prop ${p.kind} overlapped node ${n.id}`);
        if (n.hasCast && n.castSide) {
          const castCenterX = n.castSide === 'left' ? n.x - 140 : n.x + 140;
          const inCast = Math.abs(p.x - castCenterX) < 50 && Math.abs(p.y - n.y) < 48;
          assert.equal(inCast, false, `Zone 5 prop ${p.kind} (${p.x},${p.y}) overlapped .cast-slot of ${n.id}`);
        }
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        const inTagBox = p.x >= tagLeft - 14 && p.x <= tagRight + 14 && p.y >= n.y + 12 && p.y <= n.y + 94;
        assert.equal(inTagBox, false, `Zone 5 prop ${p.kind} (${p.x},${p.y}) overlapped mobile .node-tag of ${n.id}`);
      }
      for (const sep of seps) {
        const inSepPill = Math.abs(p.x - width / 2) < 150 && Math.abs(p.y - sep.y) < 34;
        assert.equal(inSepPill, false, `Zone 5 prop ${p.kind} overlapped sep pill ${sep.id}`);
      }
      for (const c of scene.crossings) {
        assert.ok(Math.hypot(p.x - c.x, p.y - c.y) >= 38, `Zone 5 prop ${p.kind} overlapped crossing at (${c.x},${c.y})`);
      }
      let minRiverDist = Infinity;
      for (const pt of scene.riverPts) {
        const d = Math.hypot(p.x - pt.x, p.y - pt.y);
        if (d < minRiverDist) minRiverDist = d;
      }
      assert.ok(minRiverDist >= riverHalfWidth + 6, `Zone 5 prop ${p.kind} entered river channel (dist=${minRiverDist.toFixed(1)})`);
    }

    // Changing Unit 5 bounds invalidates buildRiverScene cache cleanly
    const shiftedUnits = units.map((u) => (u.id === SAVANNA_ZONE5_ID ? { ...u, yEnd: u.yEnd + 40 } : u));
    const shiftedScene = buildRiverScene({
      courseSlug: 'savanna-z5-mobile-test',
      biome: 'savanna',
      units: shiftedUnits,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth,
    });
    assert.notStrictEqual(shiftedScene, scene);

    // Jungle biome never emits Savanna Zone 5 props
    const jungleScene = buildRiverScene({
      courseSlug: 'veterinary-z5-none',
      biome: 'jungle',
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth: 20,
    });
    assert.ok(jungleScene);
    assert.equal(jungleScene.props.filter((p) => p.zoneId === SAVANNA_ZONE5_ID).length, 0);
  });

  it('builds Savanna Zone 6 (unit:slon-6) quiet clearing of old acacias, fallen branches/litter & calm stone waymarkers on mobile 390px without overlaps', () => {
    clearRiverSceneCache();
    const width = 390;
    const nodes: JungleNodeSpot[] = [
      zoneSpot({ id: 'lsn:slon-5-10', x: 138, y: 120, bank: 'left', unitIndex: 4 }),
      zoneSpot({ id: 'rev:slon-5', x: 138, y: 260, bank: 'left', unitIndex: 4, kind: 'review' }),
      zoneSpot({ id: 'lsn:slon-6-1', x: 252, y: 452, bank: 'right', unitIndex: 5 }),
      zoneSpot({ id: 'lsn:slon-6-5', x: 252, y: 604, bank: 'right', hasCast: true, castSide: 'left', unitIndex: 5 }),
      zoneSpot({ id: 'lsn:slon-6-2', x: 252, y: 756, bank: 'right', unitIndex: 5 }),
      zoneSpot({ id: 'lsn:slon-6-3', x: 138, y: 928, bank: 'left', unitIndex: 5 }),
      zoneSpot({ id: 'lsn:slon-6-4', x: 138, y: 1080, bank: 'left', unitIndex: 5 }),
      zoneSpot({ id: 'lsn:slon-6-11', x: 138, y: 1232, bank: 'left', hasCast: true, castSide: 'right', unitIndex: 5 }),
      zoneSpot({ id: 'lsn:slon-6-12', x: 252, y: 1404, bank: 'right', unitIndex: 5 }),
      zoneSpot({ id: 'lsn:slon-6-8', x: 252, y: 1556, bank: 'right', unitIndex: 5 }),
      zoneSpot({ id: 'lsn:slon-6-9', x: 252, y: 1708, bank: 'right', unitIndex: 5 }),
      zoneSpot({ id: 'lsn:slon-6-10', x: 138, y: 1880, bank: 'left', unitIndex: 5 }),
      zoneSpot({ id: 'lsn:slon-6-13', x: 138, y: 2032, bank: 'left', unitIndex: 5 }),
      zoneSpot({ id: 'lsn:slon-6-14', x: 138, y: 2184, bank: 'left', unitIndex: 5 }),
      zoneSpot({ id: 'rev:slon-6', x: 252, y: 2356, bank: 'right', unitIndex: 5, kind: 'review' }),
      zoneSpot({ id: 'lsn:slon-7-1', x: 138, y: 2548, bank: 'left', unitIndex: 6 }),
      zoneSpot({ id: 'lsn:slon-7-2', x: 138, y: 2700, bank: 'left', unitIndex: 6 }),
    ];
    const seps: JungleSepSpot[] = [
      zoneSep({ id: 'sep-6', x: 195, y: 356, crossingY: 394 }),
      zoneSep({ id: 'sep-7', x: 195, y: 2452, crossingY: 2490 }),
    ];
    const units: JungleUnitBand[] = [
      { id: SAVANNA_ZONE5_ID, yStart: 80, yEnd: 320, color: '#f97316' },
      { id: SAVANNA_ZONE6_ID, yStart: 344, yEnd: 2416, color: '#8b5cf6' },
      { id: 'unit:slon-7', yStart: 2440, yEnd: 2800, color: '#14b8a6' },
    ];
    const height = 2820;
    const riverHalfWidth = 17;
    const scene = buildRiverScene({
      courseSlug: 'savanna-z6-mobile-test',
      biome: 'savanna',
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth,
    });
    assert.ok(scene);

    const z6 = scene.props.filter((p) => p.zoneId === SAVANNA_ZONE6_ID);
    const oldAcacias = z6.filter((p) => p.kind === 'acacia' && (p.variant === 5 || p.variant === 6));
    const waymarkers = z6.filter((p) => p.kind === 'sandStone' && (p.variant === 2 || p.variant === 3));
    const branchesAndLitter = z6.filter((p) => p.kind === 'sandHollow' && (p.variant === 3 || p.variant === 4));
    const bankAccents = z6.filter((p) => p.kind === 'dryGrass' || p.kind === 'softEarth' || p.kind === 'sandStone');

    assert.ok(oldAcacias.length >= 3 && oldAcacias.length <= 5, `expected 3-5 aged spreading acacias, got ${oldAcacias.length}`);
    assert.ok(waymarkers.length >= 2 && waymarkers.length <= 5, `expected 2-5 calm stone waymarkers, got ${waymarkers.length}`);
    assert.ok(branchesAndLitter.length >= 6, `expected fallen branches & leaf litter pockets, got ${branchesAndLitter.length}`);
    assert.ok(bankAccents.length >= 6, `expected quiet clearing floor & grass accents, got ${bankAccents.length}`);

    // All aged acacias stay cleanly inside 390px mobile viewport margins (zero edge clipping)
    for (const t of oldAcacias) {
      assert.ok(t.x >= 46 && t.x <= width - 46, `old acacia at x=${t.x} too close to viewport edge`);
    }

    // At least one old acacia has fallen branch / leaf litter resting underneath (<= 55px)
    const hasUnderCanopyLitter = oldAcacias.some((t) =>
      branchesAndLitter.some((b) => Math.hypot(t.x - b.x, t.y - b.y) <= 55),
    );
    assert.equal(hasUnderCanopyLitter, true, 'expected at least one old acacia with fallen branch/leaf litter underneath');

    // Verify no overlapping with nodes, .cast-slot, mobile .node-tag, sep pills, crossings, or river water
    for (const p of z6) {
      assert.ok(p.y >= 316 && p.y <= 2545, `Zone 6 prop ${p.kind} leaked far outside Unit 6 at y=${p.y}`);
      for (const n of nodes) {
        assert.ok(Math.hypot(p.x - n.x, p.y - n.y) >= 44, `Zone 6 prop ${p.kind} overlapped node ${n.id}`);
        if (n.hasCast && n.castSide) {
          const castCenterX = n.castSide === 'left' ? n.x - 140 : n.x + 140;
          const inCast = Math.abs(p.x - castCenterX) < 50 && Math.abs(p.y - n.y) < 48;
          assert.equal(inCast, false, `Zone 6 prop ${p.kind} (${p.x},${p.y}) overlapped .cast-slot of ${n.id}`);
        }
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        const inTagBox = p.x >= tagLeft - 14 && p.x <= tagRight + 14 && p.y >= n.y + 12 && p.y <= n.y + 94;
        assert.equal(inTagBox, false, `Zone 6 prop ${p.kind} (${p.x},${p.y}) overlapped mobile .node-tag of ${n.id}`);
      }
      for (const sep of seps) {
        const inSepPill = Math.abs(p.x - width / 2) < 150 && Math.abs(p.y - sep.y) < 34;
        assert.equal(inSepPill, false, `Zone 6 prop ${p.kind} overlapped sep pill ${sep.id}`);
      }
      for (const c of scene.crossings) {
        assert.ok(Math.hypot(p.x - c.x, p.y - c.y) >= 38, `Zone 6 prop ${p.kind} overlapped crossing at (${c.x},${c.y})`);
      }
      let minRiverDist = Infinity;
      for (const pt of scene.riverPts) {
        const d = Math.hypot(p.x - pt.x, p.y - pt.y);
        if (d < minRiverDist) minRiverDist = d;
      }
      assert.ok(minRiverDist >= riverHalfWidth + 6, `Zone 6 prop ${p.kind} entered river channel (dist=${minRiverDist.toFixed(1)})`);
    }

    // Changing Unit 6 bounds invalidates buildRiverScene cache cleanly
    const shiftedUnits = units.map((u) => (u.id === SAVANNA_ZONE6_ID ? { ...u, yEnd: u.yEnd + 40 } : u));
    const shiftedScene = buildRiverScene({
      courseSlug: 'savanna-z6-mobile-test',
      biome: 'savanna',
      units: shiftedUnits,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth,
    });
    assert.notStrictEqual(shiftedScene, scene);

    // Jungle biome never emits Savanna Zone 6 props
    const jungleScene = buildRiverScene({
      courseSlug: 'veterinary-z6-none',
      biome: 'jungle',
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth: 20,
    });
    assert.ok(jungleScene);
    assert.equal(jungleScene.props.filter((p) => p.zoneId === SAVANNA_ZONE6_ID).length, 0);
  });

  it('builds Savanna Zone 7 (unit:slon-7) stratified ancient outcrops, dry erosion gullies, stony benches & unclipped living acacias on mobile 390px without overlaps', () => {
    clearRiverSceneCache();
    const width = 390;
    const nodes: JungleNodeSpot[] = [
      zoneSpot({ id: 'lsn:slon-6-14', x: 138, y: 120, bank: 'left', unitIndex: 5 }),
      zoneSpot({ id: 'rev:slon-6', x: 252, y: 260, bank: 'right', unitIndex: 5, kind: 'review' }),
      zoneSpot({ id: 'lsn:slon-7-1', x: 138, y: 452, bank: 'left', unitIndex: 6 }),
      zoneSpot({ id: 'lsn:slon-7-2', x: 138, y: 604, bank: 'left', hasCast: true, castSide: 'right', unitIndex: 6 }),
      zoneSpot({ id: 'lsn:slon-7-3', x: 138, y: 756, bank: 'left', unitIndex: 6 }),
      zoneSpot({ id: 'lsn:slon-7-4', x: 252, y: 928, bank: 'right', unitIndex: 6 }),
      zoneSpot({ id: 'lsn:slon-7-5', x: 252, y: 1080, bank: 'right', unitIndex: 6 }),
      zoneSpot({ id: 'lsn:slon-7-6', x: 252, y: 1232, bank: 'right', hasCast: true, castSide: 'left', unitIndex: 6 }),
      zoneSpot({ id: 'lsn:slon-7-7', x: 138, y: 1404, bank: 'left', unitIndex: 6 }),
      zoneSpot({ id: 'lsn:slon-7-9', x: 138, y: 1556, bank: 'left', unitIndex: 6 }),
      zoneSpot({ id: 'lsn:slon-7-10', x: 138, y: 1708, bank: 'left', unitIndex: 6 }),
      zoneSpot({ id: 'lsn:slon-7-11', x: 252, y: 1880, bank: 'right', unitIndex: 6 }),
      zoneSpot({ id: 'lsn:slon-7-12', x: 252, y: 2032, bank: 'right', unitIndex: 6 }),
      zoneSpot({ id: 'rev:slon-7', x: 252, y: 2184, bank: 'right', unitIndex: 6, kind: 'review' }),
      zoneSpot({ id: 'lsn:slon-8-1', x: 138, y: 2376, bank: 'left', unitIndex: 7 }),
      zoneSpot({ id: 'lsn:slon-8-2', x: 138, y: 2528, bank: 'left', unitIndex: 7 }),
    ];
    const seps: JungleSepSpot[] = [
      zoneSep({ id: 'sep-7', x: 195, y: 356, crossingY: 394 }),
      zoneSep({ id: 'sep-8', x: 195, y: 2280, crossingY: 2318 }),
    ];
    const units: JungleUnitBand[] = [
      { id: SAVANNA_ZONE6_ID, yStart: 80, yEnd: 320, color: '#8b5cf6' },
      { id: SAVANNA_ZONE7_ID, yStart: 344, yEnd: 2244, color: '#14b8a6' },
      { id: 'unit:slon-8', yStart: 2268, yEnd: 2620, color: '#22c55e' },
    ];
    const height = 2640;
    const riverHalfWidth = 17;
    const scene = buildRiverScene({
      courseSlug: 'savanna-z7-mobile-test',
      biome: 'savanna',
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth,
    });
    assert.ok(scene);

    const z7 = scene.props.filter((p) => p.zoneId === SAVANNA_ZONE7_ID);
    const strataCliffs = z7.filter((p) => p.kind === 'cliff' && (p.variant === 4 || p.variant === 5));
    const strataSlabs = z7.filter((p) => p.kind === 'sandStone' && (p.variant === 4 || p.variant === 5));
    const dryGullies = z7.filter((p) => p.kind === 'sandHollow' && (p.variant === 5 || p.variant === 6));
    const acacias = z7.filter((p) => p.kind === 'acacia');

    assert.ok(strataCliffs.length >= 3 && strataCliffs.length <= 5, `expected 3-5 stratified escarpments, got ${strataCliffs.length}`);
    assert.ok(strataSlabs.length >= 3, `expected >= 3 layered sedimentary terrace slabs, got ${strataSlabs.length}`);
    assert.ok(dryGullies.length >= 6, `expected >= 6 dry erosion gullies & stony washes, got ${dryGullies.length}`);
    assert.ok(acacias.length >= 2 && acacias.length <= 4, `expected 2-4 unclipped living acacias, got ${acacias.length}`);

    // All living acacias stay strictly unclipped inside 390px mobile viewport margins
    for (const t of acacias) {
      const halfW = 43 * t.scale;
      assert.ok(t.x - halfW >= 5 && t.x + halfW <= width - 5, `Zone 7 acacia at x=${t.x} (scale=${t.scale}) clips viewport edge`);
    }

    // Verify zero overlaps for both edge cliffs and interior props against nodes, casts, tags, seps, crossings, obstacles, and river
    for (const p of z7) {
      assert.ok(p.y >= 316 && p.y <= 2370, `Zone 7 prop ${p.kind} leaked far outside Unit 7 at y=${p.y}`);
      if (p.kind === 'cliff') {
        const reachX = 58 * p.scale;
        const x0 = p.flip ? width - reachX : 0;
        const x1 = p.flip ? width : reachX;
        const y0 = p.y - 38 * p.scale;
        const y1 = p.y + 32 * p.scale;
        for (const n of nodes) {
          const nx = Math.max(x0, Math.min(n.x, x1));
          const ny = Math.max(y0, Math.min(n.y, y1));
          assert.ok(Math.hypot(n.x - nx, n.y - ny) >= 44, `Zone 7 cliff overlapped node ${n.id}`);
          const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
          const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
          const hitsTag = x1 >= tagLeft && x0 <= tagRight && y1 >= n.y + 16 && y0 <= n.y + 98;
          assert.equal(hitsTag, false, `Zone 7 cliff at y=${p.y} overlapped mobile .node-tag of ${n.id}`);
          if (n.hasCast && n.castSide) {
            const castCenterX = n.castSide === 'left' ? n.x - 140 : n.x + 140;
            const hitsCast = x1 >= castCenterX - 50 && x0 <= castCenterX + 50 && y1 >= n.y - 46 && y0 <= n.y + 46;
            assert.equal(hitsCast, false, `Zone 7 cliff at y=${p.y} overlapped .cast-slot of ${n.id}`);
          }
        }
        for (const sep of seps) {
          const hitsSep = x1 >= width / 2 - 150 && x0 <= width / 2 + 150 && y1 >= sep.y - 34 && y0 <= sep.y + 34;
          assert.equal(hitsSep, false, `Zone 7 cliff at y=${p.y} overlapped sep pill ${sep.id}`);
        }
        continue;
      }

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i]!;
        assert.ok(Math.hypot(p.x - n.x, p.y - n.y) >= 44, `Zone 7 prop ${p.kind} overlapped node ${n.id}`);
        if (n.hasCast && n.castSide) {
          const castCenterX = n.castSide === 'left' ? n.x - 140 : n.x + 140;
          const inCast = Math.abs(p.x - castCenterX) < 50 && Math.abs(p.y - n.y) < 48;
          assert.equal(inCast, false, `Zone 7 prop ${p.kind} (${p.x},${p.y}) overlapped .cast-slot of ${n.id}`);
        }
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        const inTagBox = p.x >= tagLeft - 14 && p.x <= tagRight + 14 && p.y >= n.y + 12 && p.y <= n.y + 94;
        assert.equal(inTagBox, false, `Zone 7 prop ${p.kind} (${p.x},${p.y}) overlapped mobile .node-tag of ${n.id}`);
        if (i + 1 < nodes.length) {
          const next = nodes[i + 1]!;
          const dySpan = next.y - n.y;
          if (dySpan > 90 && dySpan < 340 && n.unitIndex === next.unitIndex) {
            const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
            const obsY = (n.y + next.y) / 2;
            const inObs = Math.abs(p.x - obsX) < 54 && Math.abs(p.y - obsY) < 26;
            assert.equal(inObs, false, `Zone 7 prop ${p.kind} (${p.x},${p.y}) overlapped inter-node obstacle between ${n.id} and ${next.id}`);
          }
        }
      }
      for (const sep of seps) {
        const inSepPill = Math.abs(p.x - width / 2) < 150 && Math.abs(p.y - sep.y) < 34;
        assert.equal(inSepPill, false, `Zone 7 prop ${p.kind} overlapped sep pill ${sep.id}`);
      }
      for (const c of scene.crossings) {
        assert.ok(Math.hypot(p.x - c.x, p.y - c.y) >= 38, `Zone 7 prop ${p.kind} overlapped crossing at (${c.x},${c.y})`);
      }
      let minRiverDist = Infinity;
      for (const pt of scene.riverPts) {
        const d = Math.hypot(p.x - pt.x, p.y - pt.y);
        if (d < minRiverDist) minRiverDist = d;
      }
      assert.ok(minRiverDist >= riverHalfWidth + 6, `Zone 7 prop ${p.kind} entered river channel (dist=${minRiverDist.toFixed(1)})`);
    }

    // Changing Unit 7 bounds invalidates buildRiverScene cache cleanly
    const shiftedUnits = units.map((u) => (u.id === SAVANNA_ZONE7_ID ? { ...u, yEnd: u.yEnd + 40 } : u));
    const shiftedScene = buildRiverScene({
      courseSlug: 'savanna-z7-mobile-test',
      biome: 'savanna',
      units: shiftedUnits,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth,
    });
    assert.notStrictEqual(shiftedScene, scene);

    // Jungle biome never emits Savanna Zone 7 props
    const jungleScene = buildRiverScene({
      courseSlug: 'veterinary-z7-none',
      biome: 'jungle',
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth: 20,
    });
    assert.ok(jungleScene);
    assert.equal(jungleScene.props.filter((p) => p.zoneId === SAVANNA_ZONE7_ID).length, 0);
  });

  it('places Zone 8 charred regrowth trunks, shrub fringes, and grassy plain patches cleanly on mobile 390px without overlaps', () => {
    clearRiverSceneCache();
    const width = 390;
    const nodes: JungleNodeSpot[] = [
      zoneSpot({ id: 'rev:slon-7', x: 252, y: 120, bank: 'right', unitIndex: 6, kind: 'review' }),
      zoneSpot({ id: 'lsn:slon-8-1', x: 138, y: 312, bank: 'left', hasCast: true, castSide: 'right', unitIndex: 7 }),
      zoneSpot({ id: 'lsn:slon-8-2', x: 138, y: 464, bank: 'left', unitIndex: 7 }),
      zoneSpot({ id: 'lsn:slon-8-3', x: 252, y: 636, bank: 'right', unitIndex: 7 }),
      zoneSpot({ id: 'lsn:slon-8-4', x: 252, y: 788, bank: 'right', unitIndex: 7 }),
      zoneSpot({ id: 'lsn:slon-8-5', x: 138, y: 960, bank: 'left', hasCast: true, castSide: 'right', unitIndex: 7 }),
      zoneSpot({ id: 'lsn:slon-8-6', x: 138, y: 1112, bank: 'left', unitIndex: 7 }),
      zoneSpot({ id: 'lsn:slon-8-7', x: 252, y: 1284, bank: 'right', unitIndex: 7 }),
      zoneSpot({ id: 'lsn:slon-8-8', x: 252, y: 1436, bank: 'right', unitIndex: 7 }),
      zoneSpot({ id: 'lsn:slon-8-9', x: 138, y: 1608, bank: 'left', unitIndex: 7 }),
      zoneSpot({ id: 'lsn:slon-8-10', x: 138, y: 1760, bank: 'left', unitIndex: 7 }),
      zoneSpot({ id: 'lsn:slon-8-11', x: 252, y: 1932, bank: 'right', unitIndex: 7 }),
      zoneSpot({ id: 'rev:slon-8', x: 252, y: 2084, bank: 'right', unitIndex: 7, kind: 'review' }),
      zoneSpot({ id: 'lsn:slon-9-1', x: 138, y: 2276, bank: 'left', unitIndex: 8 }),
    ];
    const seps: JungleSepSpot[] = [
      zoneSep({ id: 'sep-8', x: 195, y: 216, crossingY: 254 }),
      zoneSep({ id: 'sep-9', x: 195, y: 2180, crossingY: 2218 }),
    ];
    const units: JungleUnitBand[] = [
      { id: SAVANNA_ZONE7_ID, yStart: 40, yEnd: 180, color: '#14b8a6' },
      { id: SAVANNA_ZONE8_ID, yStart: 204, yEnd: 2144, color: '#e55b48' },
      { id: 'unit:slon-9', yStart: 2168, yEnd: 2440, color: '#eab308' },
    ];
    const height = 2480;
    const riverHalfWidth = 17;
    const scene = buildRiverScene({
      courseSlug: 'savanna-z8-mobile-test',
      biome: 'savanna',
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth,
    });
    assert.ok(scene);

    const z8 = scene.props.filter((p) => p.zoneId === SAVANNA_ZONE8_ID);
    const charred = z8.filter((p) => p.kind === 'acacia' && (p.variant === 7 || p.variant === 8));
    const livingAcacias = z8.filter((p) => p.kind === 'acacia' && p.variant !== 7 && p.variant !== 8);
    const shrubClusters = z8.filter((p) => p.kind === 'scrubBush' && p.variant === 3);
    const allShrubs = z8.filter((p) => p.kind === 'scrubBush');
    const plainPatches = z8.filter((p) => p.kind === 'softEarth' && p.variant === 2);
    const plainGrass = z8.filter((p) => p.kind === 'moistGrass' && p.variant === 3);

    assert.equal(charred.length, 1, `expected strictly 1 charred regrowth landmark, got ${charred.length}`);
    assert.equal(charred[0]?.variant, 7, `expected single charred landmark to be v7 trunk with regrowth, got v${charred[0]?.variant}`);
    assert.ok(livingAcacias.length >= 2 && livingAcacias.length <= 3, `expected 2-3 living acacias, got ${livingAcacias.length}`);
    assert.ok(shrubClusters.length >= 2, `expected >= 2 dense shrub fringe clusters (v3), got ${shrubClusters.length}`);
    assert.ok(allShrubs.length >= 5, `expected >= 5 shrub fringe props total, got ${allShrubs.length}`);
    assert.ok(plainPatches.length >= 5, `expected >= 5 grassy plain loam patches (v2), got ${plainPatches.length}`);
    assert.ok(plainGrass.length >= 2, `expected >= 2 plain grass mosaic tufts (v3), got ${plainGrass.length}`);

    // Living acacias and charred regrowth trunks remain unclipped inside 390px mobile viewport
    for (const t of [...charred, ...livingAcacias]) {
      const halfW = (t.variant === 7 ? 32 : t.variant === 8 ? 28 : 43) * t.scale;
      assert.ok(t.x - halfW >= 5 && t.x + halfW <= width - 5, `Zone 8 tree/snag v=${t.variant} at x=${t.x} (scale=${t.scale}) clips viewport edge`);
    }

    // Zero overlaps with nodes, casts, mobile .node-tag, obstacles, sep pills, crossings, and river
    for (const p of z8) {
      assert.ok(p.y >= 176 && p.y <= 2270, `Zone 8 prop ${p.kind} leaked far outside Unit 8 at y=${p.y}`);
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i]!;
        assert.ok(Math.hypot(p.x - n.x, p.y - n.y) >= 44, `Zone 8 prop ${p.kind} overlapped node ${n.id}`);
        if (n.hasCast && n.castSide) {
          const castCenterX = n.castSide === 'left' ? n.x - 140 : n.x + 140;
          const inCast = Math.abs(p.x - castCenterX) < 50 && Math.abs(p.y - n.y) < 48;
          assert.equal(inCast, false, `Zone 8 prop ${p.kind} (${p.x},${p.y}) overlapped .cast-slot of ${n.id}`);
        }
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        const inTagBox = p.x >= tagLeft - 14 && p.x <= tagRight + 14 && p.y >= n.y + 12 && p.y <= n.y + 94;
        assert.equal(inTagBox, false, `Zone 8 prop ${p.kind} (${p.x},${p.y}) overlapped mobile .node-tag of ${n.id}`);
        if (i + 1 < nodes.length) {
          const next = nodes[i + 1]!;
          const dySpan = next.y - n.y;
          if (dySpan > 90 && dySpan < 340 && n.unitIndex === next.unitIndex) {
            const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
            const obsY = (n.y + next.y) / 2;
            const inObs = Math.abs(p.x - obsX) < 54 && Math.abs(p.y - obsY) < 26;
            assert.equal(inObs, false, `Zone 8 prop ${p.kind} (${p.x},${p.y}) overlapped obstacle between ${n.id} and ${next.id}`);
          }
        }
      }
      for (const sep of seps) {
        const inSepPill = Math.abs(p.x - width / 2) < 150 && Math.abs(p.y - sep.y) < 34;
        assert.equal(inSepPill, false, `Zone 8 prop ${p.kind} overlapped sep pill ${sep.id}`);
      }
      for (const c of scene.crossings) {
        assert.ok(Math.hypot(p.x - c.x, p.y - c.y) >= 38, `Zone 8 prop ${p.kind} overlapped crossing at (${c.x},${c.y})`);
      }
      let minRiverDist = Infinity;
      for (const pt of scene.riverPts) {
        const d = Math.hypot(p.x - pt.x, p.y - pt.y);
        if (d < minRiverDist) minRiverDist = d;
      }
      assert.ok(minRiverDist >= riverHalfWidth + 6, `Zone 8 prop ${p.kind} entered river channel (dist=${minRiverDist.toFixed(1)})`);
    }

    // Changing Unit 8 bounds invalidates buildRiverScene cache cleanly
    const shiftedUnits = units.map((u) => (u.id === SAVANNA_ZONE8_ID ? { ...u, yEnd: u.yEnd + 40 } : u));
    const shiftedScene = buildRiverScene({
      courseSlug: 'savanna-z8-mobile-test',
      biome: 'savanna',
      units: shiftedUnits,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth,
    });
    assert.notStrictEqual(shiftedScene, scene);

    // Jungle biome never emits Savanna Zone 8 props
    const jungleScene = buildRiverScene({
      courseSlug: 'veterinary-z8-none',
      biome: 'jungle',
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth: 20,
    });
    assert.ok(jungleScene);
    assert.equal(jungleScene.props.filter((p) => p.zoneId === SAVANNA_ZONE8_ID).length, 0);
  });

  it('places Zone 9 calm boundary cairns, airy acacias & wide glade clearings cleanly on 390px mobile', () => {
    clearRiverSceneCache();
    const width = 390;
    const height = 2400;
    const riverHalfWidth = 17;
    const midX = width / 2;
    const units: JungleUnitBand[] = [
      { id: SAVANNA_ZONE8_ID, yStart: 0, yEnd: 240, color: '#e55b48' },
      { id: SAVANNA_ZONE9_ID, yStart: 240, yEnd: 2150, color: '#eab308' },
    ];
    const nodes: JungleNodeSpot[] = Array.from({ length: 13 }, (_, idx) => {
      const bank = idx % 2 === 0 ? 'right' : 'left';
      const offset = savannaWaveOffset(idx);
      const x = Math.round(midX + offset);
      return {
        id: `lsn:slon-9-${idx + 1}`,
        x,
        y: 330 + idx * 145,
        bank,
        kind: idx % 5 === 4 ? 'chest' : 'lesson',
        done: false,
        unitIndex: 8,
        hasCast: idx % 4 === 1,
        castSide: idx % 4 === 1 ? (bank === 'right' ? 'left' : 'right') : undefined,
      };
    });
    const seps: JungleSepSpot[] = [zoneSep({ id: 'sep-z9', y: 240 })];

    const scene = buildRiverScene({
      courseSlug: 'savanna-z9-mobile-test',
      biome: 'savanna',
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth,
    });
    assert.ok(scene);

    const z9 = scene.props.filter((p) => p.zoneId === SAVANNA_ZONE9_ID);
    const cairns = z9.filter((p) => p.kind === 'sandStone' && (p.variant === 6 || p.variant === 7));
    const livingAcacias = z9.filter((p) => p.kind === 'acacia');
    const glades = z9.filter((p) => p.kind === 'softEarth');
    const shrubs = z9.filter((p) => p.kind === 'scrubBush');

    assert.ok(cairns.length >= 3 && cairns.length <= 4, `expected 3-4 natural boundary cairns, got ${cairns.length}`);
    assert.ok(livingAcacias.length >= 2 && livingAcacias.length <= 3, `expected 2-3 airy living acacias, got ${livingAcacias.length}`);
    assert.ok(glades.length >= 5, `expected >= 5 sunlit glade loam patches, got ${glades.length}`);
    assert.ok(shrubs.length <= 3, `expected sparse shrubs (<= 3) preserving calm open corridor, got ${shrubs.length}`);

    // Living acacias remain strictly unclipped inside 390px mobile viewport
    for (const t of livingAcacias) {
      const halfW = 43 * t.scale;
      assert.ok(t.x - halfW >= 5 && t.x + halfW <= width - 5, `Zone 9 acacia at x=${t.x} (scale=${t.scale}) clips viewport edge`);
    }

    // Zero overlaps with nodes, casts, mobile .node-tag, obstacles, sep pills, crossings, and river
    for (const p of z9) {
      assert.ok(p.y >= 240 && p.y <= 2150, `Zone 9 prop ${p.kind} leaked outside Unit 9 at y=${p.y}`);
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i]!;
        assert.ok(Math.hypot(p.x - n.x, p.y - n.y) >= 44, `Zone 9 prop ${p.kind} overlapped node ${n.id}`);
        if (n.hasCast && n.castSide) {
          const castCenterX = n.castSide === 'left' ? n.x - 140 : n.x + 140;
          const inCast = Math.abs(p.x - castCenterX) < 50 && Math.abs(p.y - n.y) < 48;
          assert.equal(inCast, false, `Zone 9 prop ${p.kind} (${p.x},${p.y}) overlapped .cast-slot of ${n.id}`);
        }
        const tagLeft = n.bank === 'right' ? n.x - 62 : n.x - 82;
        const tagRight = n.bank === 'right' ? n.x + 84 : n.x + 62;
        const inTagBox = p.x >= tagLeft - 14 && p.x <= tagRight + 14 && p.y >= n.y + 12 && p.y <= n.y + 94;
        assert.equal(inTagBox, false, `Zone 9 prop ${p.kind} (${p.x},${p.y}) overlapped mobile .node-tag of ${n.id}`);
        if (i + 1 < nodes.length) {
          const next = nodes[i + 1]!;
          const dySpan = next.y - n.y;
          if (dySpan > 90 && dySpan < 340 && n.unitIndex === next.unitIndex) {
            const obsX = width / 2 + Math.round(((n.x - width / 2) + (next.x - width / 2)) / 2);
            const obsY = (n.y + next.y) / 2;
            const inObs = Math.abs(p.x - obsX) < 54 && Math.abs(p.y - obsY) < 26;
            assert.equal(inObs, false, `Zone 9 prop ${p.kind} (${p.x},${p.y}) overlapped obstacle between ${n.id} and ${next.id}`);
          }
        }
      }
      for (const sep of seps) {
        const inSepPill = Math.abs(p.x - width / 2) < 150 && Math.abs(p.y - sep.y) < 34;
        assert.equal(inSepPill, false, `Zone 9 prop ${p.kind} overlapped sep pill ${sep.id}`);
      }
      for (const c of scene.crossings) {
        assert.ok(Math.hypot(p.x - c.x, p.y - c.y) >= 38, `Zone 9 prop ${p.kind} overlapped crossing at (${c.x},${c.y})`);
      }
      let minRiverDist = Infinity;
      for (const pt of scene.riverPts) {
        const d = Math.hypot(p.x - pt.x, p.y - pt.y);
        if (d < minRiverDist) minRiverDist = d;
      }
      assert.ok(minRiverDist >= riverHalfWidth + 6, `Zone 9 prop ${p.kind} entered river channel (dist=${minRiverDist.toFixed(1)})`);
    }

    // Changing Unit 9 bounds invalidates buildRiverScene cache cleanly
    const shiftedUnits = units.map((u) => (u.id === SAVANNA_ZONE9_ID ? { ...u, yEnd: u.yEnd + 40 } : u));
    const shiftedScene = buildRiverScene({
      courseSlug: 'savanna-z9-mobile-test',
      biome: 'savanna',
      units: shiftedUnits,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth,
    });
    assert.notStrictEqual(shiftedScene, scene);

    // Jungle biome never emits Savanna Zone 9 props
    const jungleScene = buildRiverScene({
      courseSlug: 'veterinary-z9-none',
      biome: 'jungle',
      units,
      nodes,
      seps,
      width,
      height,
      riverHalfWidth: 20,
    });
    assert.ok(jungleScene);
    assert.equal(jungleScene.props.filter((p) => p.zoneId === SAVANNA_ZONE9_ID).length, 0);
  });
});
