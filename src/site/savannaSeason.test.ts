import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRealProgressSeasonAtY,
  computeSavannaSeasonFlora,
  computeSavannaSeasonVisual,
  computeSavannaSectionBlend,
  getSection1TransitionRange,
  seasonStageLabel,
} from './savannaSeason';
import type { JungleNodeSpot, RiverCrossing } from './jungleLayout';

const SAMPLE_RIVER = Array.from({ length: 16 }, (_, i) => ({
  x: 195 + Math.sin(i * 0.5) * 42,
  y: i * 80,
}));

const SAMPLE_NODES: JungleNodeSpot[] = [
  { id: 'n1', x: 112, y: 180, bank: 'left', unitIndex: 0, done: false, hasCast: false, kind: 'lesson' },
  { id: 'n2', x: 278, y: 380, bank: 'right', unitIndex: 0, done: false, hasCast: false, kind: 'lesson' },
  { id: 'n3', x: 120, y: 620, bank: 'left', unitIndex: 0, done: false, hasCast: false, kind: 'lesson' },
  { id: 'n4', x: 270, y: 860, bank: 'right', unitIndex: 0, done: false, hasCast: false, kind: 'review' },
];

const SAMPLE_CROSSINGS: RiverCrossing[] = [
  { x: 195, y: 280, angleDeg: 0, fromBank: 'left', toBank: 'right', done: false },
  { x: 195, y: 500, angleDeg: 0, fromBank: 'right', toBank: 'left', done: false },
];

test('computeSavannaSeasonVisual models dry-to-lush savanna restoration across all 5 stages with dual-theme hex tokens', () => {
  const s0 = computeSavannaSeasonVisual(0);
  const s25 = computeSavannaSeasonVisual(0.25);
  const s50 = computeSavannaSeasonVisual(0.5);
  const s75 = computeSavannaSeasonVisual(0.75);
  const s100 = computeSavannaSeasonVisual(1);

  assert.equal(s0.stage, 'dry');
  assert.equal(s25.stage, 'sprout');
  assert.equal(s50.stage, 'spring');
  assert.equal(s75.stage, 'growing');
  assert.equal(s100.stage, 'lush');

  // Dry stage has zero forest/bloom/sprout overlays and bare woody branches clearly visible
  assert.equal(s0.sproutStrength, 0);
  assert.equal(s0.shrubStrength, 0);
  assert.equal(s0.bloomStrength, 0);
  assert.equal(s0.forestPresence, 0);
  assert.equal(s0.dryBranchOpacity, 1);

  // Sprouts emerge first at 25%, before wildflowers dominate at 50%+
  assert.ok(s25.sproutStrength > 0.35 && s25.sproutStrength > s25.bloomStrength);
  assert.ok(s50.shrubStrength > s25.shrubStrength && s50.bloomStrength > 0.45);
  assert.ok(s75.forestPresence > s50.forestPresence && s75.forestPresence < 1);
  assert.equal(s100.forestPresence, 1);
  assert.equal(s100.bloomStrength, 1);

  // Canopy fills steadily from sparse dry branches to full mature crown
  assert.ok(s0.canopyFullness < s25.canopyFullness);
  assert.ok(s25.canopyFullness < s50.canopyFullness);
  assert.ok(s50.canopyFullness < s75.canopyFullness);
  assert.ok(s75.canopyFullness < s100.canopyFullness);

  // Dry earth palette uses valid dual-theme hex tokens (warm ochre at 0%, green at 100%)
  for (const stage of [s0, s25, s50, s75, s100]) {
    const vars = stage.cssVars as Record<string, string | number>;
    assert.match(String(vars['--sf-s1-l-bank']), /^#[0-9a-f]{6}$/i);
    assert.match(String(vars['--sf-s1-d-bank']), /^#[0-9a-f]{6}$/i);
    assert.match(String(vars['--sf-s1-l-river-mid']), /^#[0-9a-f]{6}$/i);
    assert.match(String(vars['--sf-s1-d-river-mid']), /^#[0-9a-f]{6}$/i);
  }
  const v0 = s0.cssVars as Record<string, string>;
  const r0 = parseInt(v0['--sf-s1-l-bank']!.slice(1, 3), 16);
  const g0 = parseInt(v0['--sf-s1-l-bank']!.slice(3, 5), 16);
  const b0 = parseInt(v0['--sf-s1-l-bank']!.slice(5, 7), 16);
  assert.ok(r0 > g0 && g0 > b0, 'Light 0% dry savanna bank should be warm ochre earth, not grey');

  assert.equal(seasonStageLabel(-0.4), 'dry');
  assert.equal(seasonStageLabel(1.5), 'lush');
});

test('computeSavannaSectionBlend provides a wide smooth transition across Section 1 -> Section 2', () => {
  const section1EndY = 1314;
  const nextUnitH = 1956;
  const totalH = 19376;
  const [start, end] = getSection1TransitionRange(section1EndY, nextUnitH, totalH);

  assert.ok(end - start >= 600, `transition span ${end - start}px should be wide and gradual`);
  assert.equal(computeSavannaSectionBlend(0, section1EndY, true, nextUnitH, totalH), 1);
  assert.equal(computeSavannaSectionBlend(start, section1EndY, true, nextUnitH, totalH), 1);
  const mid = computeSavannaSectionBlend((start + end) / 2, section1EndY, true, nextUnitH, totalH);
  assert.ok(mid > 0.45 && mid < 0.55, `midpoint blend=${mid} should be ~0.5`);
  assert.equal(computeSavannaSectionBlend(end, section1EndY, true, nextUnitH, totalH), 0);
  assert.equal(computeSavannaSectionBlend(end + 200, section1EndY, true, nextUnitH, totalH), 0);

  // Monotonically non-increasing across the boundary
  let prev = 1;
  for (let y = start; y <= end; y += 60) {
    const val = computeSavannaSectionBlend(y, section1EndY, true, nextUnitH, totalH);
    assert.ok(val <= prev + 0.001, `non-monotonic blend at y=${y}: ${val} > ${prev}`);
    prev = val;
  }
});

test('computeRealProgressSeasonAtY interpolates completed, active, and uncompleted nodes smoothly', () => {
  const nodes = [
    { y: 100, done: true },
    { y: 300, done: true },
    { y: 500, done: false }, // active
    { y: 700, done: false },
  ];
  assert.equal(computeRealProgressSeasonAtY(80, nodes, 2), 1);
  assert.equal(computeRealProgressSeasonAtY(300, nodes, 2), 1);
  const active = computeRealProgressSeasonAtY(500, nodes, 2);
  assert.ok(active > 0.3 && active < 0.55, `active node=${active} should be intermediate`);
  assert.equal(computeRealProgressSeasonAtY(700, nodes, 2), 0);
  const betweenDoneAndActive = computeRealProgressSeasonAtY(400, nodes, 2);
  assert.ok(betweenDoneAndActive > active && betweenDoneAndActive < 1);
});

test('computeSavannaSeasonFlora remains scoped within Section 1 and avoids nodes/tags/crossings', () => {
  const maxY = 1040;
  const flora = computeSavannaSeasonFlora({
    width: 390,
    maxY,
    compact: true,
    riverHalfWidth: 17,
    riverPts: SAMPLE_RIVER,
    nodes: SAMPLE_NODES,
    crossings: SAMPLE_CROSSINGS,
  });
  assert.ok(flora.tufts.length >= 6);
  assert.ok(flora.bankTufts.length >= 4);
  assert.ok(flora.sprouts.length >= 2);
  assert.ok(flora.wildflowers.length >= 2);
  for (const t of [...flora.tufts, ...flora.bankTufts]) assert.ok(t.y <= maxY - 20);
  for (const s of flora.sprouts) assert.ok(s.y <= maxY - 20);
  for (const w of flora.wildflowers) assert.ok(w.y <= maxY - 20);
});
