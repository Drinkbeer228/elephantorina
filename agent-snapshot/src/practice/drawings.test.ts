import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

test('every keeper drawing exists on disk', () => {
  const source = readFileSync(new URL('../ui/TrainerIllustrations.tsx', import.meta.url), 'utf8');
  const files = source.match(/img\/keepers\/[a-z-]+\.webp/g) ?? [];
  assert.equal(files.length, 4);
  for (const f of files) assert.ok(existsSync(new URL(`../../public/${f}`, import.meta.url)), f);
});
