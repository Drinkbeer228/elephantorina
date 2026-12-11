/**
 * Собирает данные сайта в public/content/: manifest.json, courses/*.json, glossary.json, id-map.json.
 * Запускается перед сборкой сайта (`npm run build`).
 */
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildLangData, buildSiteData } from '../../src/content-model/siteData';
import { validateTranslations } from '../../src/content-model/i18n';
import { validateContent } from '../../src/content-model/validate';
import { ROOT, loadContent } from './lib';
import { checkAliases } from './aliases-check';

const set = loadContent();
const errors = validateContent(set).filter((x) => x.severity === 'error');
if (errors.length) throw new Error(`В содержимом ${errors.length} ошибок, первая: ${errors[0].where}: ${errors[0].message}`);
const terr = validateTranslations(set, (set.translations ?? []).map((t) => t.file)).filter((x) => x.severity === 'error');
if (terr.length) throw new Error(`В переводах ${terr.length} ошибок, первая: ${terr[0].where}: ${terr[0].message}`);
const aliasErrors = checkAliases(set, false).errors;
if (aliasErrors.length) throw new Error(`В карте id ${aliasErrors.length} ошибок, первая: ${aliasErrors[0]}`);
const raw = { ...buildSiteData(set, 'tmp'), i18n: buildLangData(set) };
const articles = join(ROOT, 'content', 'articles');
const articleHash = createHash('sha1');
const mdFiles = (dir: string) => readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((x) => x.endsWith('.md')).sort();
for (const f of mdFiles(articles)) articleHash.update(f).update(readFileSync(join(articles, f)));
const articlesEn = join(ROOT, 'content', 'articles-en');
for (const f of mdFiles(articlesEn)) articleHash.update(`en/${f}`).update(readFileSync(join(articlesEn, f)));
const version = createHash('sha1').update(articleHash.digest('hex')).update(JSON.stringify(raw)).digest('hex').slice(0, 10);
const data = buildSiteData(set, version);
const langs = buildLangData(set);
const out = join(ROOT, 'public', 'content');
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'courses'), { recursive: true });
const w = (p: string, x: unknown) => writeFileSync(join(out, p), JSON.stringify(x));
cpSync(articles, join(out, 'articles'), { recursive: true });
cpSync(articlesEn, join(out, 'articles-en'), { recursive: true });
// Какие статьи переведены и как называются: без списка сайт не отличит отсутствующий файл от страницы-заглушки.
w('articles-en/index.json', Object.fromEntries(mdFiles(articlesEn).map((f) => [f.replace(/\\/g, '/').slice(0, -3), /^title: (['"])(.*)\1$/m.exec(readFileSync(join(articlesEn, f), 'utf8'))?.[2]?.replace(/''/g, "'") ?? ''])));
w('manifest.json', data.manifest);
w('glossary.json', data.glossary);
w('id-map.json', data.idMap);
for (const [slug, c] of Object.entries(data.courses)) w(`courses/${slug}.json`, c);
for (const [lang, d] of Object.entries(langs)) {
  mkdirSync(join(out, 'i18n', lang, 'courses'), { recursive: true });
  w(`i18n/${lang}/manifest.json`, d!.manifest);
  w(`i18n/${lang}/glossary.json`, d!.glossary);
  for (const [slug, o] of Object.entries(d!.courses)) w(`i18n/${lang}/courses/${slug}.json`, o);
}
const s = data.manifest.stats;
console.log(`public/content: версия ${version}; курсов ${s.courses}, уроков ${s.lessons}, упражнений ${s.exercises.draft + s.exercises.editorial + s.exercises.expert} (черновиков ${s.exercises.draft}, редакционно ${s.exercises.editorial}, экспертно ${s.exercises.expert}), терминов ${s.terms.draft + s.terms.editorial + s.terms.expert}, источников ${s.sources}`);
