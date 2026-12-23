import test from 'node:test';
import assert from 'node:assert/strict';
import { interleave } from './logic';
import { buildSiteData } from '../content-model/siteData';
import { loadContent } from '../../scripts/content/lib';

test('уровень 1.1: карточка, затем её вопросы (К1 · 1 · К2 · 2–3 · К3 · 4–7)', () => {
  const data = buildSiteData(loadContent(), 'v');
  const l = data.courses.slonovedenie!.units[0]!.lessons[0]!;
  const order = interleave(l.cards.map((_, i) => `К${i + 1}`), l.exercises, l.card_of!).map((s) => ('card' in s ? s.card : s.exercise.id.slice(-1)));
  assert.deepEqual(order, ['К1', '1', 'К2', '2', '3', 'К3', '4', '5', '6', '7']);
});

test('чередование включено только там, где отмечено', () => {
  const data = buildSiteData(loadContent(), 'v');
  const on = Object.values(data.courses).flatMap((c) => c.units.flatMap((u) => u.lessons.filter((l) => l.card_of).map((l) => l.id)));
  assert.deepEqual(on, ['lsn:slon-1-1', 'lsn:slon-1-2', 'lsn:slon-1-3', 'lsn:slon-1-6', 'lsn:slon-1-7', 'lsn:slon-1-4', 'lsn:slon-1-10', 'lsn:slon-1-11', 'lsn:slon-2-1', 'lsn:slon-2-2', 'lsn:slon-2-3', 'lsn:slon-2-4', 'lsn:slon-2-5', 'lsn:slon-2-8', 'lsn:slon-2-9', 'lsn:slon-2-10', 'lsn:slon-2-11', 'lsn:slon-2-12', 'lsn:slon-2-13', 'lsn:slon-2-14', 'lsn:slon-3-1', 'lsn:slon-3-2', 'lsn:slon-3-3', 'lsn:slon-3-4', 'lsn:slon-3-6', 'lsn:slon-3-7', 'lsn:slon-3-8', 'lsn:slon-3-9', 'lsn:slon-3-10', 'lsn:slon-3-11', 'lsn:slon-4-1', 'lsn:slon-4-2', 'lsn:slon-4-3', 'lsn:slon-4-4', 'lsn:slon-4-5', 'lsn:slon-4-6', 'lsn:slon-4-7', 'lsn:slon-4-8', 'lsn:slon-4-9', 'lsn:slon-4-10', 'lsn:slon-4-11', 'lsn:slon-5-1', 'lsn:slon-5-2', 'lsn:slon-5-3', 'lsn:slon-5-5', 'lsn:slon-5-6', 'lsn:slon-5-7', 'lsn:slon-5-8', 'lsn:slon-5-9', 'lsn:slon-5-10', 'lsn:slon-6-1', 'lsn:slon-6-5', 'lsn:slon-6-2', 'lsn:slon-6-3', 'lsn:slon-6-4', 'lsn:slon-6-11', 'lsn:slon-6-12', 'lsn:slon-6-8', 'lsn:slon-6-9', 'lsn:slon-6-10', 'lsn:slon-6-13', 'lsn:slon-6-14', 'lsn:slon-7-1', 'lsn:slon-7-2', 'lsn:slon-7-9', 'lsn:slon-7-5', 'lsn:slon-7-6', 'lsn:slon-7-7', 'lsn:slon-7-10', 'lsn:slon-7-11', 'lsn:slon-7-12', 'lsn:slon-8-1', 'lsn:slon-8-2', 'lsn:slon-8-3', 'lsn:slon-8-4', 'lsn:slon-8-5', 'lsn:slon-8-6', 'lsn:slon-8-7', 'lsn:slon-8-8', 'lsn:slon-8-9', 'lsn:slon-8-10', 'lsn:slon-8-11', 'lsn:slon-9-1', 'lsn:slon-9-2', 'lsn:slon-9-3', 'lsn:slon-9-4', 'lsn:slon-9-6', 'lsn:slon-9-7', 'lsn:slon-9-8', 'lsn:slon-9-9', 'lsn:slon-9-10', 'lsn:slon-9-11', 'lsn:slon-9-12', 'lsn:slon-9-13', 'lsn:vet-anesthesia-1', 'lsn:vet-position-2', 'lsn:vet-eehv-5', 'lsn:vet-eehv-6', 'lsn:vet-eehv-7', 'lsn:vet-eehv-8', 'lsn:vet-eehv-15', 'lsn:vet-eehv-16', 'lsn:vet-eehv-17', 'lsn:vet-eehv-18', 'lsn:vet-eehv-19', 'lsn:vet-eehv-20', 'lsn:vet-orphans-4', 'lsn:vet-colic-3', 'lsn:vet-podiatry-9', 'lsn:vet-welfare-10', 'lsn:vet-transport-11', 'lsn:vet-monitoring-12', 'lsn:vet-quarantine-13', 'lsn:vet-emergency-14']);
});
