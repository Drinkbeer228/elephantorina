import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PATH_MODE, PATH_MODE_KEY, readPathMode, writePathMode } from './pathMode';

function memStorage(initial: Record<string, string> = {}) {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    dump: () => Object.fromEntries(data.entries()),
  };
}

test('readPathMode defaults to classic when missing or invalid', () => {
  assert.equal(readPathMode(undefined), DEFAULT_PATH_MODE);
  assert.equal(readPathMode(memStorage()), 'classic');
  assert.equal(readPathMode(memStorage({ [PATH_MODE_KEY]: 'invalid' })), 'classic');
});

test('writePathMode and readPathMode persist both classic and world-map modes', () => {
  const st = memStorage();
  writePathMode('world-map', st);
  assert.equal(readPathMode(st), 'world-map');
  assert.equal(st.dump()[PATH_MODE_KEY], 'world-map');

  writePathMode('classic', st);
  assert.equal(readPathMode(st), 'classic');
  assert.equal(st.dump()[PATH_MODE_KEY], 'classic');
});

test('readPathMode and writePathMode handle throwing storage gracefully', () => {
  const broken = {
    getItem: () => { throw new Error('denied'); },
    setItem: () => { throw new Error('quota'); },
  };
  assert.equal(readPathMode(broken), 'classic');
  assert.doesNotThrow(() => writePathMode('world-map', broken));
});
