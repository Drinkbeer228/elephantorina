/**
 * Собирает данные сайта в public/content/: manifest.json, courses/*.json, glossary.json, id-map.json.
 * Запускается перед сборкой сайта (`npm run build`).
 */
import { createHash } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildSiteData } from '../../src/content-model/siteData';
import { validateContent } from '../../src/content-model/validate';
import { ROOT, loadContent } from './lib';

const set = loadContent();
const errors = validateContent(set).filter((x) => x.severity === 'error');
if (errors.length) throw new Error(`В содержимом ${errors.length} ошибок, первая: ${errors[0].where}: ${errors[0].message}`);
const raw = buildSiteData(set, 'tmp');
const version = createHash('sha1').update(JSON.stringify(raw)).digest('hex').slice(0, 10);
const data = buildSiteData(set, version);
const out = join(ROOT, 'public', 'content');
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'courses'), { recursive: true });
const w = (p: string, x: unknown) => writeFileSync(join(out, p), JSON.stringify(x));
w('manifest.json', data.manifest);
w('glossary.json', data.glossary);
w('id-map.json', data.idMap);
for (const [slug, c] of Object.entries(data.courses)) w(`courses/${slug}.json`, c);
const s = data.manifest.stats;
console.log(`public/content: версия ${version}; курсов ${s.courses}, уроков ${s.lessons}, упражнений ${s.exercises.draft + s.exercises.editorial + s.exercises.expert} (черновиков ${s.exercises.draft}, редакционно ${s.exercises.editorial}, экспертно ${s.exercises.expert}), терминов ${s.terms.draft + s.terms.editorial + s.terms.expert}, источников ${s.sources}`);
