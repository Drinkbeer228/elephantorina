/**
 * Собирает данные сайта в public/content/: manifest.json, courses/*.json, glossary.json, id-map.json.
 * Запускается перед сборкой сайта (`npm run build`) и после `npm run workshop:ingest -- --apply`.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildLangData, buildSiteData } from '../../src/content-model/siteData';
import { validateTranslations } from '../../src/content-model/i18n';
import { validateContent } from '../../src/content-model/validate';
import { ROOT, loadContent } from './lib';
import { checkAliases } from './aliases-check';

function writeFileIfChanged(root: string, relPath: string, content: Buffer | string, kept: Set<string>): void {
  const norm = relPath.replace(/\\/g, '/');
  kept.add(norm);
  const dest = join(root, relPath);
  const buf = typeof content === 'string' ? Buffer.from(content, 'utf8') : content;
  if (existsSync(dest)) {
    const prev = readFileSync(dest);
    if (prev.equals(buf)) return;
  }
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, buf);
}

function copyDirInPlace(srcDir: string, outRoot: string, relPrefix: string, kept: Set<string>): void {
  if (!existsSync(srcDir)) return;
  for (const entry of readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = join(srcDir, entry.name);
    const relPath = join(relPrefix, entry.name);
    if (entry.isDirectory()) {
      copyDirInPlace(srcPath, outRoot, relPath, kept);
    } else if (entry.isFile()) {
      writeFileIfChanged(outRoot, relPath, readFileSync(srcPath), kept);
    }
  }
}

function pruneObsolete(dir: string, outRoot: string, kept: Set<string>): void {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      pruneObsolete(full, outRoot, kept);
      if (readdirSync(full).length === 0) rmSync(full, { recursive: true, force: true });
    } else if (entry.isFile()) {
      const rel = relative(outRoot, full).replace(/\\/g, '/');
      if (!kept.has(rel)) rmSync(full, { force: true });
    }
  }
}

export function buildSiteDataFiles(rootDir = ROOT): {
  version: string;
  stats: ReturnType<typeof buildSiteData>['manifest']['stats'];
} {
  const contentDir = join(rootDir, 'content');
  const set = loadContent(contentDir);
  const errors = validateContent(set).filter((x) => x.severity === 'error');
  if (errors.length) throw new Error(`В содержимом ${errors.length} ошибок, первая: ${errors[0].where}: ${errors[0].message}`);
  const terr = validateTranslations(set, (set.translations ?? []).map((t) => t.file)).filter((x) => x.severity === 'error');
  if (terr.length) throw new Error(`В переводах ${terr.length} ошибок, первая: ${terr[0].where}: ${terr[0].message}`);
  if (existsSync(join(contentDir, 'id-aliases.json'))) {
    const aliasErrors = checkAliases(set, false).errors;
    if (aliasErrors.length) throw new Error(`В карте id ${aliasErrors.length} ошибок, первая: ${aliasErrors[0]}`);
  }
  const raw = { ...buildSiteData(set, 'tmp'), i18n: buildLangData(set) };
  const articles = join(contentDir, 'articles');
  const articleHash = createHash('sha1');
  const mdFiles = (dir: string) => (existsSync(dir) ? readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((x) => x.endsWith('.md')).sort() : []);
  for (const f of mdFiles(articles)) articleHash.update(f).update(readFileSync(join(articles, f)));
  const articlesEn = join(contentDir, 'articles-en');
  for (const f of mdFiles(articlesEn)) articleHash.update(`en/${f}`).update(readFileSync(join(articlesEn, f)));
  const version = createHash('sha1').update(articleHash.digest('hex')).update(JSON.stringify(raw)).digest('hex').slice(0, 10);
  const data = buildSiteData(set, version);
  const langs = buildLangData(set);
  const out = join(rootDir, 'public', 'content');
  // Пишем на месте и удаляем только устаревшие файлы, чтобы работающий Vite не терял вложенные папки из кэша public/ и не отдавал HTML вместо JSON.
  mkdirSync(join(out, 'courses'), { recursive: true });
  const kept = new Set<string>();
  const w = (p: string, x: unknown) => writeFileIfChanged(out, p, JSON.stringify(x), kept);
  copyDirInPlace(articles, out, 'articles', kept);
  copyDirInPlace(articlesEn, out, 'articles-en', kept);
  mkdirSync(join(out, 'articles-en'), { recursive: true });
  w(
    'articles-en/index.json',
    Object.fromEntries(
      mdFiles(articlesEn).map((f) => [
        f.replace(/\\/g, '/').slice(0, -3),
        /^title: (['"])(.*)\1$/m.exec(readFileSync(join(articlesEn, f), 'utf8'))?.[2]?.replace(/''/g, "'") ?? '',
      ]),
    ),
  );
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
  pruneObsolete(out, out, kept);
  return { version, stats: data.manifest.stats };
}

const isEntryPoint = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isEntryPoint) {
  const { version, stats: s } = buildSiteDataFiles(ROOT);
  console.log(
    `public/content: версия ${version}; курсов ${s.courses}, уроков ${s.lessons}, упражнений ${s.exercises.draft + s.exercises.editorial + s.exercises.expert} (черновиков ${s.exercises.draft}, редакционно ${s.exercises.editorial}, экспертно ${s.exercises.expert}), терминов ${s.terms.draft + s.terms.editorial + s.terms.expert}, источников ${s.sources}`,
  );
}
