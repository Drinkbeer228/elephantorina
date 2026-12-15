import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { loadContent, ROOT } from '../../scripts/content/lib';

test('у каждого рисунка карточки есть файл и подпись', () => {
  const images = loadContent().courses.flatMap((c) => c.units.flatMap((u) => u.lessons.flatMap((l) => (l.intro_cards ?? []).flatMap((k) => k.images ?? []))));
  assert.ok(images.length > 0);
  for (const p of images) assert.ok(p.caption.trim() && existsSync(`${ROOT}public/${p.file}`), p.file);
});
