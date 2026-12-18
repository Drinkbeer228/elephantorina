// Чтение и запись папки content/ (только Node). Проверка и сборка живут в src/content-model и диска не касаются.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BankFile, ContentSet, CoursesFile, IdMapFile, SourcesFile } from '../../src/content-model/types';
import type { CourseRegistryFile } from '../../src/content-model/courseRegistry';
import type { TranslationFile } from '../../src/content-model/i18n';
import {
  assembleDiscoveredPath,
  type DiscoveredLevelInput,
  type DiscoveredSectionInput,
  type RawLessonFile,
  type RawLevelFile,
  type RawSectionFile,
  type SectionTheme,
} from '../../src/content-model/pathLayout';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const CONTENT = join(ROOT, 'content');

function jsonFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? jsonFiles(p) : n.endsWith('.json') ? [p] : [];
  });
}

function readJson<T>(p: string): T {
  return JSON.parse(readFileSync(p, 'utf8')) as T;
}

/** Автоматически находит разделы, необязательные theme.json, уровни и файлы уроков в `content/path/`. */
function loadPathSections(pathDir: string): DiscoveredSectionInput[] {
  if (!existsSync(pathDir)) return [];
  const entries = readdirSync(pathDir).sort();
  const out: DiscoveredSectionInput[] = [];

  for (const dirName of entries) {
    const secDir = join(pathDir, dirName);
    if (!statSync(secDir).isDirectory()) continue;
    const sectionFile = join(secDir, 'section.json');
    if (!existsSync(sectionFile)) continue;

    const section = readJson<RawSectionFile>(sectionFile);
    const themeFile = join(secDir, 'theme.json');
    const theme = existsSync(themeFile) ? readJson<SectionTheme>(themeFile) : undefined;

    const levelsDir = join(secDir, 'levels');
    const levels: DiscoveredLevelInput[] = [];
    if (existsSync(levelsDir)) {
      const levelEntries = readdirSync(levelsDir).sort();
      for (const name of levelEntries) {
        if (!name.endsWith('.json')) continue;
        const levelPath = join(levelsDir, name);
        if (!statSync(levelPath).isFile()) continue;
        const data = readJson<RawLevelFile>(levelPath);
        const lessonSubdir = join(levelsDir, name.replace(/\.json$/i, ''));
        const lessonFiles = existsSync(lessonSubdir) && statSync(lessonSubdir).isDirectory()
          ? readdirSync(lessonSubdir)
              .filter((f) => f.endsWith('.json'))
              .sort()
              .map((fileName) => ({ fileName, data: readJson<RawLessonFile>(join(lessonSubdir, fileName)) }))
          : undefined;
        levels.push({ fileName: name, data, ...(lessonFiles ? { lessonFiles } : {}) });
      }
    }

    out.push({ dirName, section, ...(theme ? { theme } : {}), levels });
  }

  return out;
}

export function loadContent(dir = CONTENT): ContentSet {
  const sources = readJson<SourcesFile>(join(dir, 'sources.json')).sources;
  const idMap = readJson<IdMapFile>(join(dir, 'id-map.json')).entries;

  let courses: ContentSet['courses'] = [];
  const banks = jsonFiles(join(dir, 'bank'))
    .sort()
    .map((p) => ({ path: relative(dir, p).replace(/\\/g, '/'), file: readJson<BankFile>(p) }));

  // Основной источник: автоматическое обнаружение из `content/path/`.
  const pathDir = join(dir, 'path');
  if (existsSync(pathDir)) {
    const discovered = loadPathSections(pathDir);
    if (discovered.length > 0) {
      const assembled = assembleDiscoveredPath(discovered);
      courses.push(...assembled.courses);
      banks.push(...assembled.inlineBanks);
    }
  } else {
    // Резервный режим для временных тестовых фикстур с прежним форматом `courses.json` / `courses/*.json`.
    try {
      courses = readJson<CoursesFile>(join(dir, 'courses.json')).courses;
    } catch {
      // курсов пока нет
    }
    try {
      for (const f of readdirSync(join(dir, 'courses')).filter((n) => n.endsWith('.json')).sort()) {
        courses.push(...readJson<CoursesFile>(join(dir, 'courses', f)).courses);
      }
    } catch {
      // отдельных файлов курсов нет
    }
  }

  const translations: NonNullable<ContentSet['translations']> = [];
  try {
    for (const lang of readdirSync(join(dir, 'i18n'))) {
      for (const f of readdirSync(join(dir, 'i18n', lang)).filter((n) => n.endsWith('.json')).sort()) {
        translations.push({ path: `i18n/${lang}/${f}`, file: readJson<TranslationFile>(join(dir, 'i18n', lang, f)) });
      }
    }
  } catch {
    // переводов пока нет
  }

  let aliases: ContentSet['aliases'];
  try {
    aliases = readJson<{ entries: NonNullable<ContentSet['aliases']> }>(join(dir, 'id-aliases.json')).entries;
  } catch {
    // карты совместимости нет
  }

  let courseRegistry: CourseRegistryFile | undefined;
  try {
    courseRegistry = readJson<CourseRegistryFile>(join(dir, 'course-registry.json'));
  } catch {
    // центральный реестр больше не требуется при работе с content/path/
  }

  return {
    sources,
    banks,
    courses,
    idMap,
    translations,
    ...(aliases ? { aliases } : {}),
    ...(courseRegistry ? { courseRegistry } : {}),
  };
}
