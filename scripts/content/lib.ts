// Чтение и запись папки content/ (только Node). Проверка и сборка живут в src/content-model и диска не касаются.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BankFile, ContentSet, CoursesFile, IdMapFile, SourcesFile } from '../../src/content-model/types';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const CONTENT = join(ROOT, 'content');

function jsonFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? jsonFiles(p) : n.endsWith('.json') ? [p] : [];
  });
}

export function loadContent(dir = CONTENT): ContentSet {
  const read = <T>(p: string) => JSON.parse(readFileSync(p, 'utf8')) as T;
  const sources = read<SourcesFile>(join(dir, 'sources.json')).sources;
  const idMap = read<IdMapFile>(join(dir, 'id-map.json')).entries;
  let courses: ContentSet['courses'] = [];
  try {
    courses = read<CoursesFile>(join(dir, 'courses.json')).courses;
  } catch {
    // курсов пока нет
  }
  try {
    for (const f of readdirSync(join(dir, 'courses')).filter((n) => n.endsWith('.json')).sort()) courses.push(...read<CoursesFile>(join(dir, 'courses', f)).courses);
  } catch {
    // отдельных файлов курсов нет
  }
  const banks = jsonFiles(join(dir, 'bank'))
    .sort()
    .map((p) => ({ path: relative(dir, p).replace(/\\/g, '/'), file: read<BankFile>(p) }));
  return { sources, banks, courses, idMap };
}
