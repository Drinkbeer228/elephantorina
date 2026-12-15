import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { allExercises } from './validate';
import { loadContent, ROOT } from '../../scripts/content/lib';

test('у каждого рисунка карточки и sort-упражнения есть файл и подпись/alt', () => {
  const set = loadContent();
  const cardImages = set.courses.flatMap((c) => c.units.flatMap((u) => u.lessons.flatMap((l) => (l.intro_cards ?? []).flatMap((k) => k.images ?? []))));
  assert.ok(cardImages.length > 0);
  for (const p of cardImages) assert.ok(p.caption.trim() && existsSync(`${ROOT}public/${p.file}`), p.file);

  for (const ex of allExercises(set)) {
    if (ex.type !== 'sort') continue;
    for (const c of ex.cards) {
      if (!c.image) continue;
      assert.ok(c.image.alt.trim() && existsSync(`${ROOT}public/${c.image.file}`), `${ex.id}/${c.id}: ${c.image.file}`);
    }
  }
});
