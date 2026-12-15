import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { ATLAS, adjacentZoneId, clampView, hotspotsBlock, toPercent } from './atlas';

test('every picture exists and every zone has a point for every species', () => {
  const images = [...ATLAS.species.map((s) => s.image), ...ATLAS.zones.flatMap((z) => (z.deeper.insetImage ? [z.deeper.insetImage] : []))];
  for (const img of images) assert.ok(existsSync(new URL(`../../public/${img}`, import.meta.url)), img);
  for (const z of ATLAS.zones) for (const s of ATLAS.species) {
    const p = z.hotspots[s.id];
    assert.ok(p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100, `${z.id}/${s.id}`);
    assert.ok(z.speciesDiff[s.id], `${z.id}/${s.id}`);
  }
});

test('zoom stays within limits and the drawing cannot be dragged away', () => {
  assert.deepEqual(clampView({ scale: 0.2, x: 50, y: 50 }, 400, 300), { scale: 1, x: 0, y: 0 });
  assert.deepEqual(clampView({ scale: 9, x: 100, y: -9999 }, 400, 300), { scale: 4, x: 0, y: -900 });
});

test('calibration gives percents and a block ready to paste', () => {
  assert.deepEqual(toPercent(150, 90, { left: 50, top: 40, width: 400, height: 200 }), { x: 25, y: 25 });
  assert.match(hotspotsBlock('forest', { head: { x: 1, y: 2 } }), /"head": \{ "x": 1, "y": 2 \}/);
});

test('adjacentZoneId cycles forward/backward with wrap-around and respects filtered subsets', () => {
  const keyZones = ATLAS.zones.filter((z) => z.isKeyDifference);
  assert.ok(keyZones.length >= 2);
  assert.equal(adjacentZoneId([], null, 1), null);
  assert.equal(adjacentZoneId(keyZones, null, 1), keyZones[0]!.id);
  assert.equal(adjacentZoneId(keyZones, null, -1), keyZones[keyZones.length - 1]!.id);
  assert.equal(adjacentZoneId(keyZones, keyZones[0]!.id, 1), keyZones[1]!.id);
  assert.equal(adjacentZoneId(keyZones, keyZones[0]!.id, -1), keyZones[keyZones.length - 1]!.id);
  assert.equal(adjacentZoneId(keyZones, keyZones[keyZones.length - 1]!.id, 1), keyZones[0]!.id);
});
