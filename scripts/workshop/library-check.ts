/**
 * Проверка и отчёт по Научной библиотеке Мастерской (`npm run workshop:library-check`).
 *
 * Проверяет:
 *  - карту связей `workshop/02-library/02-catalog/originals-map.json` против `content/sources.json`;
 *  - наличие всех указанных файлов внутри `workshop/02-library/01-originals/`;
 *  - отсутствие оригинальных публикаций (PDF/EPUB/DOCX) в `public/`;
 *  - непривязанные файлы в `01-originals/`;
 *  - сводку: источники, библиография, статьи RU/EN и связи с уроками.
 *
 * С флагом `--write-summary` сохраняет отчёт в `workshop/02-library/02-catalog/library-summary.json`.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadContent } from '../content/lib';

export interface OriginalLinkEntry {
  source_id: string;
  file: string;
  format?: 'pdf' | 'epub' | 'docx' | 'txt' | 'other';
  notes?: string;
}

export interface OriginalsMapFile {
  schema: 'slonolingo.library-originals/1';
  description?: string;
  entries: OriginalLinkEntry[];
}

export interface LibraryCheckResult {
  exitCode: number;
  report: string;
  summary: {
    sourcesTotal: number;
    sourcesVerifiedBib: number;
    articlesRu: number;
    articlesEn: number;
    originalsFiles: number;
    linkedOriginals: number;
    unlinkedOriginals: string[];
    errors: string[];
  };
}

const DOC_EXT_RE = /\.(pdf|epub|docx?|djvu|rtf)$/i;

function collectFiles(dir: string, root = dir): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    if (name.startsWith('.')) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...collectFiles(full, root));
    else if (st.isFile()) out.push(relative(root, full).replace(/\\/g, '/'));
  }
  return out;
}

function isInside(base: string, target: string): boolean {
  const b = resolve(base);
  const t = resolve(target);
  return t === b || t.startsWith(b + sep);
}

export function runLibraryCheck(options: { rootDir?: string; writeSummary?: boolean } = {}): LibraryCheckResult {
  const rootDir = options.rootDir ?? ROOT;
  const contentDir = join(rootDir, 'content');
  const libraryDir = join(rootDir, 'workshop', '02-library');
  const originalsDir = join(libraryDir, '01-originals');
  const mapPath = join(libraryDir, '02-catalog', 'originals-map.json');
  const publicDir = join(rootDir, 'public');

  const set = loadContent(contentDir);
  const sourceIds = new Set(set.sources.map((s) => s.id));
  const errors: string[] = [];

  let mapData: OriginalsMapFile = { schema: 'slonolingo.library-originals/1', entries: [] };
  if (existsSync(mapPath)) {
    try {
      mapData = JSON.parse(readFileSync(mapPath, 'utf8')) as OriginalsMapFile;
    } catch (e) {
      errors.push(`Ошибка чтения originals-map.json: ${e instanceof Error ? e.message : String(e)}`);
    }
  } else {
    errors.push('Не найден файл workshop/02-library/02-catalog/originals-map.json');
  }

  const allOriginalDocs = collectFiles(originalsDir).filter((rel) => rel !== 'README.md' && !rel.endsWith('/README.md'));
  const linkedFiles = new Set<string>();
  const seenSources = new Set<string>();

  for (const entry of mapData.entries ?? []) {
    if (!sourceIds.has(entry.source_id)) {
      errors.push(`originals-map.json: source_id «${entry.source_id}» отсутствует в content/sources.json`);
    }
    if (seenSources.has(entry.source_id)) {
      errors.push(`originals-map.json: дублируется запись для «${entry.source_id}»`);
    }
    seenSources.add(entry.source_id);

    const rel = entry.file.replace(/\\/g, '/').replace(/^\.\//, '');
    const target = resolve(originalsDir, rel);
    if (!isInside(originalsDir, target)) {
      errors.push(`originals-map.json: путь «${entry.file}» выходит за пределы workshop/02-library/01-originals/`);
      continue;
    }
    if (!existsSync(target) || !statSync(target).isFile()) {
      errors.push(`originals-map.json: для «${entry.source_id}» не найден файл workshop/02-library/01-originals/${rel}`);
    } else {
      linkedFiles.add(relative(originalsDir, target).replace(/\\/g, '/'));
    }
  }

  const publicDocs = collectFiles(publicDir).filter((rel) => DOC_EXT_RE.test(rel));
  for (const rel of publicDocs) {
    errors.push(`Оригинальный документ «public/${rel}» попал в public/ — уберите его в workshop/02-library/01-originals/`);
  }

  const unlinkedOriginals = allOriginalDocs.filter((rel) => !linkedFiles.has(rel));
  const articlesRu = collectFiles(join(contentDir, 'articles')).filter((r) => r.endsWith('.md')).length;
  const articlesEn = collectFiles(join(contentDir, 'articles-en')).filter((r) => r.endsWith('.md')).length;
  const sourcesVerifiedBib = set.sources.filter((s) => s.bibliography_status === 'verified').length;

  const summary = {
    sourcesTotal: set.sources.length,
    sourcesVerifiedBib,
    articlesRu,
    articlesEn,
    originalsFiles: allOriginalDocs.length,
    linkedOriginals: linkedFiles.size,
    unlinkedOriginals,
    errors,
  };

  if (options.writeSummary && errors.length === 0) {
    const usedBy = new Map<string, string[]>();
    for (const c of set.courses) {
      for (const u of c.units) {
        for (const l of u.lessons) {
          for (const sid of l.source_ids ?? []) {
            const arr = usedBy.get(sid) ?? [];
            if (!arr.includes(l.id)) arr.push(l.id);
            usedBy.set(sid, arr);
          }
        }
      }
    }
    const outPath = join(libraryDir, '02-catalog', 'library-summary.json');
    writeFileSync(
      outPath,
      JSON.stringify(
        {
          generated_at: new Date().toISOString(),
          stats: {
            sources_total: sourcesVerifiedBib,
            sources_all: set.sources.length,
            articles_ru: articlesRu,
            articles_en: articlesEn,
            originals_files: allOriginalDocs.length,
            linked_originals: linkedFiles.size,
          },
          linked_entries: mapData.entries,
          sources_with_lessons: [...usedBy.entries()].map(([source_id, lessons]) => ({ source_id, lessons })),
        },
        null,
        2,
      ) + '\n',
    );
  }

  const lines: string[] = [
    '=== НАУЧНАЯ БИБЛИОТЕКА МАСТЕРСКОЙ ===',
    `Источников в content/sources.json: ${set.sources.length} (библиография проверена: ${sourcesVerifiedBib})`,
    `Подготовленных статей для чтения: ${articlesRu} RU, ${articlesEn} EN (content/articles*)`,
    `Оригинальных файлов в 01-originals/: ${allOriginalDocs.length} (связано с sources.json: ${linkedFiles.size})`,
  ];
  if (unlinkedOriginals.length > 0) {
    lines.push(`Непривязанные оригиналы (${unlinkedOriginals.length}) — добавьте их в workshop/02-library/02-catalog/originals-map.json:`);
    for (const f of unlinkedOriginals) lines.push(`  - ${f}`);
  }
  if (errors.length > 0) {
    lines.push(`ОШИБКИ (${errors.length}):`);
    for (const e of errors) lines.push(`  - ${e}`);
  } else {
    lines.push('Проверка библиотеки пройдена без ошибок.');
  }

  return { exitCode: errors.length > 0 ? 1 : 0, report: lines.join('\n'), summary };
}

const isEntryPoint = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isEntryPoint) {
  const res = runLibraryCheck({ writeSummary: process.argv.includes('--write-summary') });
  console.log(res.report);
  process.exit(res.exitCode);
}
