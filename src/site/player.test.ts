import test from 'node:test';
import assert from 'node:assert/strict';
import { NAME_MAX, setPlayer, toAvatar } from './playerTypes';
import { emptyProgress, parseProgress } from './store';

test('имя и аватарка меняются по отдельности и не трогают остальной прогресс', () => {
  const a = setPlayer({ ...emptyProgress(), xp: 30 }, { name: 'Маша' });
  const b = setPlayer(a, { avatar: 'owl' });
  assert.deepEqual(b.player, { name: 'Маша', avatar: 'owl' });
  assert.equal(b.xp, 30);
  assert.deepEqual(parseProgress(JSON.stringify(b)).player, b.player);
});

test('имя обрезается', () => {
  assert.equal(setPlayer(emptyProgress(), { name: 'а'.repeat(50) }).player?.name.length, NAME_MAX);
});

test('убранная аватарка заменяется на первую из новых', () => {
  assert.equal(toAvatar('joy'), 'elephant');
  assert.equal(toAvatar('owl'), 'owl');
});
