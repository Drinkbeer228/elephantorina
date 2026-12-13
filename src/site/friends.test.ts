import test from 'node:test';
import assert from 'node:assert/strict';
import { payload, ranked, weekStart, type Row } from './friends';
import { setPlayer } from './playerTypes';
import { emptyProgress } from './store';

const now = new Date(2026, 11, 9);

test('без имени ничего не отправляется', () => {
  assert.equal(payload(emptyProgress(), now), null);
  assert.equal(payload(setPlayer(emptyProgress(), { name: '  ' }), now), null);
});

test('отправляются только имя, аватарка и очки', () => {
  const p = setPlayer({ ...emptyProgress(), xp: 40, xpByDay: { '2026-12-08': 15, '2026-11-30': 25 } }, { name: ' Маша ' });
  assert.deepEqual(payload(p, now), { p_name: 'Маша', p_avatar: 'elephant', p_xp: 40, p_week_xp: 15, p_week: '2026-12-07' });
});

test('очки прошлой недели не считаются недельными', () => {
  const row = (name: string, week: string, week_xp: number, xp: number): Row => ({ name, avatar: 'owl', week, week_xp, xp, me: false });
  const out = ranked([row('старый', '2026-11-30', 90, 500), row('новый', weekStart(now), 5, 5)], weekStart(now));
  assert.deepEqual(out.map((r) => [r.name, r.week_xp]), [['новый', 5], ['старый', 0]]);
});
