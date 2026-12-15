/**
 * Проставляет `src_hash` в новых записях перевода (там, где его ещё нет): отпечаток русского оригинала на момент перевода.
 * Записи, у которых хеш уже есть, не трогает: иначе устаревший перевод выдавал бы себя за свежий.
 *   npx tsx scripts/content/i18n-stamp.ts
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hashText, sourceText, translatables, type TranslationFile } from '../../src/content-model/i18n';
import { CONTENT, loadContent } from './lib';

const set = loadContent();
const src = translatables(set);
let stamped = 0;
for (const lang of readdirSync(join(CONTENT, 'i18n'))) {
  for (const f of readdirSync(join(CONTENT, 'i18n', lang)).filter((n) => n.endsWith('.json'))) {
    const path = join(CONTENT, 'i18n', lang, f);
    const file = JSON.parse(readFileSync(path, 'utf8')) as TranslationFile;
    for (const e of file.entries) {
      if (e.src_hash) continue;
      const o = src.get(e.id);
      if (!o) throw new Error(`нет оригинала: ${e.id}`);
      e.src_hash = hashText(sourceText(o));
      stamped++;
    }
    writeFileSync(path, JSON.stringify(file, null, 2) + '\n');
  }
}
console.log(`проставлено отпечатков: ${stamped}`);
