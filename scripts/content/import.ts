/**
 * Универсальный CLI-импортёр пакетов NotebookLM для «Мастерской» (`npm run workshop:ingest` / `npm run content:import`).
 *
 * По умолчанию работает только в режиме предварительного просмотра (dry-run): ничего не записывает.
 * Для реального импорта передайте `--apply`.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, posix, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { BiomeTemplate } from '../../src/content-model/courseRegistry';
import {
  DEFAULT_ARCHIVE_DIR,
  DEFAULT_INBOX_DIR,
  formatAllCoursesHint,
  planContentImport,
  type CliPlacementOverride,
  type ImportPlanResult,
  type InboxPackageInput,
  type ResolveImageFn,
} from '../../src/content-model/importer';
import type { TranslationFile } from '../../src/content-model/i18n';
import { SCHEMA_VERSION, type BankFile, type Course, type CoursesFile } from '../../src/content-model/types';
import { checkAliases } from './aliases-check';
import { buildSiteDataFiles } from './build-site-data';
import { CONTENT, ROOT, loadContent } from './lib';

export interface RunImportOptions {
  rootDir?: string;
  contentDir?: string;
  inboxDir?: string;
  archiveDir?: string;
  publicDir?: string;
  apply?: boolean;
  archive?: boolean;
  rebuildSite?: boolean;
  files?: string[];
  placement?: CliPlacementOverride;
}

export interface RunImportOutput {
  exitCode: number;
  report: string;
  plan?: ImportPlanResult;
  writtenFiles: string[];
  copiedImages: string[];
  archivedFiles: string[];
}

function isInsideDir(baseDir: string, candidatePath: string): boolean {
  const base = resolve(baseDir);
  const target = resolve(candidatePath);
  return target === base || target.startsWith(base + sep);
}

function collectFiles(dir: string, predicate: (rel: string) => boolean, root = dir): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    if (name.startsWith('.')) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...collectFiles(full, predicate, root));
    } else if (st.isFile()) {
      const rel = relative(root, full).replace(/\\/g, '/');
      if (predicate(rel)) out.push(rel);
    }
  }
  return out;
}

function removeEmptyParentDirs(startDir: string, stopDir: string): void {
  let cur = resolve(startDir);
  const root = resolve(stopDir);
  while (cur !== root && isInsideDir(root, cur)) {
    try {
      if (readdirSync(cur).length === 0) {
        rmSync(cur, { recursive: true, force: true });
        cur = dirname(cur);
      } else {
        break;
      }
    } catch {
      break;
    }
  }
}

function moveToArchive(srcAbs: string, destAbs: string): string {
  mkdirSync(dirname(destAbs), { recursive: true });
  let finalDest = destAbs;
  if (existsSync(finalDest)) {
    const ext = posix.extname(finalDest);
    const stem = finalDest.slice(0, finalDest.length - ext.length);
    let n = 1;
    while (existsSync(`${stem}--${n}${ext}`)) n++;
    finalDest = `${stem}--${n}${ext}`;
  }
  try {
    renameSync(srcAbs, finalDest);
  } catch {
    copyFileSync(srcAbs, finalDest);
    rmSync(srcAbs, { force: true });
  }
  return finalDest;
}

function lessonSlugOf(lessonId: string): string {
  return lessonId.replace(/^lsn:/, '').replace(/[^A-Za-z0-9._-]+/g, '-');
}

export function createInboxImageResolver(inboxDir: string, publicDir: string): ResolveImageFn {
  const allInboxFiles = collectFiles(inboxDir, (rel) => !rel.endsWith('.json') && !rel.endsWith('.md'));

  return (packagePath, courseSlug, lessonId, rawFile) => {
    const normalized = rawFile.trim().replace(/\\/g, '/').replace(/^\.\//, '');
    if (!normalized || normalized.includes('\0') || normalized.startsWith('/')) {
      return { ok: false, error: `недопустимый путь к изображению «${rawFile}»` };
    }
    const parts = normalized.split('/');
    if (parts.some((p) => p === '' || p === '.' || p === '..')) {
      return { ok: false, error: `небезопасный путь к изображению «${rawFile}»` };
    }

    const fileName = posix.basename(normalized);
    const slug = lessonSlugOf(lessonId);
    const pkgDir = dirname(packagePath) === '.' ? '' : dirname(packagePath);
    const pkgStem = basename(packagePath, '.json');

    const candidateRels = [
      ...(pkgDir ? [posix.join(pkgDir, normalized), posix.join(pkgDir, 'images', fileName), posix.join(pkgDir, 'img', fileName)] : []),
      normalized,
      ...(normalized.startsWith('img/') ? [normalized.slice(4)] : []),
      posix.join(pkgStem, normalized),
      posix.join(pkgStem, fileName),
      posix.join(slug, normalized),
      posix.join(slug, fileName),
      posix.join('images', fileName),
      posix.join('img', fileName),
    ];

    let foundInboxRel: string | undefined;
    for (const rel of candidateRels) {
      const abs = resolve(inboxDir, rel);
      if (isInsideDir(inboxDir, abs) && existsSync(abs) && statSync(abs).isFile()) {
        foundInboxRel = relative(inboxDir, abs).replace(/\\/g, '/');
        break;
      }
    }

    if (!foundInboxRel) {
      const byBasename = allInboxFiles.filter((rel) => posix.basename(rel) === fileName);
      if (byBasename.length === 1) {
        foundInboxRel = byBasename[0];
      } else if (byBasename.length > 1) {
        return {
          ok: false,
          error: `во входящей папке найдено несколько файлов «${fileName}» (${byBasename.join(', ')}); укажите точный относительный путь`,
        };
      }
    }

    if (foundInboxRel) {
      const sourcePath = resolve(inboxDir, foundInboxRel);
      const targetFile = normalized.startsWith('img/')
        ? normalized
        : posix.join('img', courseSlug, slug, fileName);
      const targetAbs = resolve(publicDir, targetFile);
      const publicImgRoot = resolve(publicDir, 'img');
      if (!isInsideDir(publicImgRoot, targetAbs)) {
        return { ok: false, error: `путь назначения «public/${targetFile}» выходит за пределы public/img/` };
      }
      if (existsSync(targetAbs)) {
        return {
          ok: false,
          error: `целевое изображение «public/${targetFile}» уже существует — молчаливая перезапись запрещена`,
        };
      }
      return {
        ok: true,
        value: {
          targetFile,
          action: 'copy',
          sourcePath,
          inboxRelPath: foundInboxRel,
        },
      };
    }

    if (normalized.startsWith('img/')) {
      const existingAbs = resolve(publicDir, normalized);
      if (isInsideDir(resolve(publicDir, 'img'), existingAbs) && existsSync(existingAbs) && statSync(existingAbs).isFile()) {
        return {
          ok: true,
          value: {
            targetFile: normalized,
            action: 'reuse_existing',
          },
        };
      }
    }

    return {
      ok: false,
      error: `изображение «${rawFile}» не найдено ни во входящей папке, ни в public/`,
    };
  };
}

export function runContentImport(options: RunImportOptions = {}): RunImportOutput {
  const rootDir = options.rootDir ?? ROOT;
  const contentDir = options.contentDir ?? (options.rootDir ? join(options.rootDir, 'content') : CONTENT);
  const inboxDir = options.inboxDir ?? join(rootDir, DEFAULT_INBOX_DIR);
  const archiveDir = options.archiveDir ?? join(rootDir, DEFAULT_ARCHIVE_DIR);
  const publicDir = options.publicDir ?? join(rootDir, 'public');
  const apply = options.apply === true;
  const shouldArchive = options.archive ?? true;
  const shouldRebuildSite = options.rebuildSite ?? (!options.rootDir && apply);
  const placement = options.placement ?? {};

  const lines: string[] = [];
  lines.push(apply ? '=== МАСТЕРСКАЯ: ИМПОРТ УРОКОВ (РЕЖИМ ЗАПИСИ: --apply) ===' : '=== МАСТЕРСКАЯ: ИМПОРТ УРОКОВ (ПРЕДВАРИТЕЛЬНЫЙ ПРОСМОТР / DRY-RUN) ===');

  if (!existsSync(inboxDir)) {
    lines.push(`Папка входящих пакетов «${relative(rootDir, inboxDir) || DEFAULT_INBOX_DIR}» не найдена.`);
    return { exitCode: 1, report: lines.join('\n'), writtenFiles: [], copiedImages: [], archivedFiles: [] };
  }

  let selectedJsonFiles: string[];
  if (options.files && options.files.length > 0) {
    selectedJsonFiles = [];
    for (const f of options.files) {
      const rel = f
        .replace(/\\/g, '/')
        .replace(/^workshop\/01-lessons\/02-inbox\//, '')
        .replace(/^content-inbox\//, '')
        .replace(/^\.\//, '');
      const abs = resolve(inboxDir, rel);
      if (!isInsideDir(inboxDir, abs) || !existsSync(abs) || !statSync(abs).isFile()) {
        lines.push(`ОШИБКА: файл «${f}» не найден внутри ${relative(rootDir, inboxDir) || DEFAULT_INBOX_DIR}/`);
        return { exitCode: 1, report: lines.join('\n'), writtenFiles: [], copiedImages: [], archivedFiles: [] };
      }
      selectedJsonFiles.push(relative(inboxDir, abs).replace(/\\/g, '/'));
    }
  } else {
    selectedJsonFiles = collectFiles(inboxDir, (rel) => rel.endsWith('.json'));
  }

  if (selectedJsonFiles.length === 0) {
    lines.push(`Во входящей папке (${relative(rootDir, inboxDir) || DEFAULT_INBOX_DIR}/) нет JSON-пакетов.`);
    lines.push(`Положите пакет формата NotebookLM в ${DEFAULT_INBOX_DIR}/ (или перенесите готовый файл из workshop/01-lessons/01-ready-notebooklm/) и повторите команду.`);
    return { exitCode: 0, report: lines.join('\n'), writtenFiles: [], copiedImages: [], archivedFiles: [] };
  }

  const inputs: InboxPackageInput[] = [];
  const parseErrors: string[] = [];
  for (const rel of selectedJsonFiles) {
    try {
      const raw = JSON.parse(readFileSync(join(inboxDir, rel), 'utf8')) as unknown;
      inputs.push({ packagePath: rel, raw });
    } catch (err) {
      parseErrors.push(`${rel}: ошибка разбора JSON (${err instanceof Error ? err.message : String(err)})`);
    }
  }

  if (parseErrors.length > 0) {
    for (const e of parseErrors) lines.push(`ОШИБКА: ${e}`);
    return { exitCode: 1, report: lines.join('\n'), writtenFiles: [], copiedImages: [], archivedFiles: [] };
  }

  const baseSet = loadContent(contentDir);
  const resolveImage = createInboxImageResolver(inboxDir, publicDir);
  const plan = planContentImport(baseSet, inputs, placement, resolveImage);

  if (plan.ok && existsSync(join(contentDir, 'id-aliases.json'))) {
    const aliasCheck = checkAliases(plan.mergedSet, false);
    if (aliasCheck.errors.length > 0) {
      for (const e of aliasCheck.errors) plan.errors.push(`Карта id-aliases: ${e}`);
      plan.ok = false;
    }
  }

  lines.push(`Найдено пакетов: ${inputs.length} (${selectedJsonFiles.join(', ')})`);

  for (const pkg of plan.packages) {
    const wherePos = pkg.insertMode === 'end'
      ? `в конец раздела «${pkg.unitId}»`
      : `после урока «${pkg.afterLessonId}» в разделе «${pkg.unitId}»`;
    lines.push('');
    lines.push(`Пакет: ${pkg.packagePath}`);
    lines.push(`  Курс: ${pkg.courseId} («${pkg.courseTitle}»${pkg.createdCourse ? ', БУДЕТ СОЗДАН НОВЫЙ КУРС' : ''}, биом: ${pkg.biome})`);
    lines.push(`  Раздел: ${pkg.unitId} («${pkg.unitTitle}»${pkg.createdUnit ? ', БУДЕТ СОЗДАН НОВЫЙ РАЗДЕЛ' : ''})`);
    lines.push(`  Место вставки: ${wherePos} (позиция #${pkg.insertIndex + 1})`);
    lines.push(`  Урок: ${pkg.lesson.id} — «${pkg.lesson.title}» (статус: ${pkg.lesson.review?.status}, карточек: ${pkg.lesson.intro_cards?.length ?? 0})`);
    lines.push(`  Упражнений: ${pkg.exercises.length} (${pkg.exercises.map((e) => e.id).join(', ')})`);
    if (pkg.terms.length > 0) {
      lines.push(`  Терминов: ${pkg.terms.length} (${pkg.terms.map((t) => t.id).join(', ')})`);
    }
    lines.push(`  Переводов EN: ${pkg.translations.length} (отпечатки src_hash проставлены и сверены)`);
    if (pkg.addedCourseSources.length > 0) {
      lines.push(`  Новые источники в курсе: ${pkg.addedCourseSources.join(', ')}`);
    }
    if (pkg.addedUnitSources.length > 0) {
      lines.push(`  Источники раздела: ${pkg.addedUnitSources.join(', ')}`);
    }
    if (pkg.images.length > 0) {
      lines.push(`  Изображения (${pkg.images.length}):`);
      for (const img of pkg.images) {
        if (img.action === 'copy') {
          lines.push(`    - скопировать: ${relative(rootDir, inboxDir)}/${img.inboxRelPath} -> public/${img.targetFile}`);
        } else {
          lines.push(`    - переиспользовать существующее: public/${img.targetFile}`);
        }
      }
    }
  }

  if (plan.warnings.length > 0) {
    lines.push('');
    lines.push(`Предупреждения (${plan.warnings.length}):`);
    for (const w of plan.warnings) lines.push(`  - ${w}`);
  }

  if (!plan.ok) {
    lines.push('');
    lines.push(`ОШИБКИ (${plan.errors.length}) — импорт остановлен, файлы не изменены:`);
    for (const e of plan.errors) lines.push(`  - ${e}`);
    if (Object.keys(plan.suggestions).length === 0 && plan.errors.every((e) => !e.includes('Доступные курсы'))) {
      lines.push('');
      lines.push(formatAllCoursesHint(baseSet.courses, baseSet.courseRegistry));
    }
    return { exitCode: 1, report: lines.join('\n'), plan, writtenFiles: [], copiedImages: [], archivedFiles: [] };
  }

  if (!apply) {
    lines.push('');
    lines.push('Проверка пройдена без ошибок. Изменения на диск НЕ записывались (dry-run).');
    lines.push('Все новые уроки и задания останутся в статусе «draft» и не попадут на сайт до отдельной проверки.');
    lines.push('Для применения запустите: npm run workshop:ingest -- --apply');
    return { exitCode: 0, report: lines.join('\n'), plan, writtenFiles: [], copiedImages: [], archivedFiles: [] };
  }

  // Реальная запись (--apply)
  const writtenFiles: string[] = [];
  const copiedImages: string[] = [];
  const archivedFiles: string[] = [];

  for (const pkg of plan.packages) {
    for (const img of pkg.images) {
      if (img.action === 'copy' && img.sourcePath) {
        const dest = resolve(publicDir, img.targetFile);
        if (existsSync(dest)) {
          lines.push(`ОШИБКА при записи: файл «public/${img.targetFile}» уже существует`);
          return { exitCode: 1, report: lines.join('\n'), plan, writtenFiles, copiedImages, archivedFiles };
        }
        mkdirSync(dirname(dest), { recursive: true });
        copyFileSync(img.sourcePath, dest);
        copiedImages.push(`public/${img.targetFile}`);
      }
    }
  }

  // Запись затронутых курсов, банков и переводов
  for (const cp of plan.coursePlans) {
    const courseAbs = join(contentDir, cp.courseFile);
    mkdirSync(dirname(courseAbs), { recursive: true });
    if (existsSync(courseAbs)) {
      const existing = JSON.parse(readFileSync(courseAbs, 'utf8')) as CoursesFile;
      const hasCourse = existing.courses.some((c) => c.id === cp.courseId);
      existing.courses = hasCourse
        ? existing.courses.map((c) => (c.id === cp.courseId ? cp.updatedCourse : c))
        : [...existing.courses, cp.updatedCourse];
      writeFileSync(courseAbs, JSON.stringify(existing, null, 2) + '\n');
    } else {
      const newCoursesFile: CoursesFile = { schema: SCHEMA_VERSION, courses: [cp.updatedCourse] };
      writeFileSync(courseAbs, JSON.stringify(newCoursesFile, null, 2) + '\n');
    }
    writtenFiles.push(`content/${cp.courseFile}`);

    const bankAbs = join(contentDir, cp.bankPath);
    mkdirSync(dirname(bankAbs), { recursive: true });
    if (existsSync(bankAbs)) {
      const bankJson = JSON.parse(readFileSync(bankAbs, 'utf8')) as BankFile;
      bankJson.exercises = cp.updatedBank.exercises;
      bankJson.terms = cp.updatedBank.terms;
      writeFileSync(bankAbs, JSON.stringify(bankJson, null, 2) + '\n');
    } else {
      writeFileSync(bankAbs, JSON.stringify(cp.updatedBank, null, 2) + '\n');
    }
    writtenFiles.push(`content/${cp.bankPath}`);

    if (cp.updatedTranslationFile.entries.length > 0 || existsSync(join(contentDir, cp.translationPath))) {
      const trAbs = join(contentDir, cp.translationPath);
      mkdirSync(dirname(trAbs), { recursive: true });
      writeFileSync(trAbs, JSON.stringify(cp.updatedTranslationFile, null, 2) + '\n');
      writtenFiles.push(`content/${cp.translationPath}`);
    }

    if (cp.createdCourse) {
      const titlesPath = join(contentDir, 'i18n', 'en', 'course-titles.json');
      if (existsSync(titlesPath)) {
        const tf = JSON.parse(readFileSync(titlesPath, 'utf8')) as TranslationFile;
        const hasTitle = tf.entries.some((e) => e.id === cp.courseId);
        if (!hasTitle && cp.courseTitleEn) {
          const courseEntry = cp.updatedTranslationFile.entries.find((e) => e.id === cp.courseId);
          if (courseEntry) tf.entries.push(courseEntry);
          writeFileSync(titlesPath, JSON.stringify(tf, null, 2) + '\n');
          writtenFiles.push('content/i18n/en/course-titles.json');
        }
      }
    }
  }

  // Обновляем реестр курсов, если создавался новый курс или реестра ещё не было
  if (plan.coursePlans.some((c) => c.createdCourse) || existsSync(join(contentDir, 'course-registry.json'))) {
    const regAbs = join(contentDir, 'course-registry.json');
    writeFileSync(regAbs, JSON.stringify(plan.updatedRegistry, null, 2) + '\n');
    writtenFiles.push('content/course-registry.json');
  }

  // Архивация обработанных пакетов и исходников картинок из входящей папки
  if (shouldArchive) {
    const day = new Date().toISOString().slice(0, 10);
    const archivedImages = new Set<string>();
    for (const pkg of plan.packages) {
      const pkgArchiveRoot = join(archiveDir, pkg.courseSlug, day);
      const srcJson = resolve(inboxDir, pkg.packagePath);
      const destJson = join(pkgArchiveRoot, pkg.packagePath);
      if (existsSync(srcJson)) {
        const moved = moveToArchive(srcJson, destJson);
        archivedFiles.push(relative(rootDir, moved).replace(/\\/g, '/'));
        removeEmptyParentDirs(dirname(srcJson), inboxDir);
      }
      for (const img of pkg.images) {
        if (img.action === 'copy' && img.sourcePath && img.inboxRelPath && !archivedImages.has(img.sourcePath) && existsSync(img.sourcePath)) {
          archivedImages.add(img.sourcePath);
          const movedImg = moveToArchive(img.sourcePath, join(pkgArchiveRoot, img.inboxRelPath));
          archivedFiles.push(relative(rootDir, movedImg).replace(/\\/g, '/'));
          removeEmptyParentDirs(dirname(img.sourcePath), inboxDir);
        }
      }
    }
  }

  if (shouldRebuildSite) {
    const siteRes = buildSiteDataFiles(rootDir);
    lines.push(`Данные сайта пересобраны (public/content, версия ${siteRes.version}; активных уроков на сайте: ${siteRes.stats.lessons}).`);
  }

  lines.push('');
  lines.push('Импорт успешно выполнен (--apply).');
  lines.push(`Обновлены файлы: ${[...new Set(writtenFiles)].join(', ')}`);
  if (copiedImages.length > 0) lines.push(`Скопированы изображения: ${copiedImages.join(', ')}`);
  if (archivedFiles.length > 0) lines.push(`Перенесено в архив: ${archivedFiles.join(', ')}`);
  lines.push('Дальше проверьте проект: npm run typecheck && npm run content:check && npm test && npm run build');

  return { exitCode: 0, report: lines.join('\n'), plan, writtenFiles: [...new Set(writtenFiles)], copiedImages, archivedFiles };
}

function printHelp(): void {
  console.log(`Использование:
  npm run workshop:ingest -- [опции]

Опции:
  --apply                     Записать изменения в content/, public/img/, архив и пересобрать сайт
  --no-archive                Не переносить обработанный пакет в архив (04-archive/)
  --no-site                   Не пересобирать public/content/ после импорта
  --file <путь>               Конкретный JSON-файл во входящей папке (можно указать несколько раз)
  --course <id>               ID курса (например crs:slonovedenie, crs:veterinary, crs:ecology)
  --unit <id>                 ID раздела (например unit:slon-1)
  --after <id>                ID урока, после которого вставить материал (например lsn:slon-1-4)
  --end                       Добавить урок в конец раздела
  --create-unit <название>    Создать новый раздел с указанным --unit id и названием
  --unit-en <название>        Английское название для создаваемого раздела
  --create-course <название>  Зарегистрировать новый курс (вместе с --course crs:<slug> и --create-unit)
  --course-en <название>      Английское название для нового курса
  --biome <savanna|jungle>    Шаблон биома для нового курса (по умолчанию savanna)
  --level <уровень>           Уровень нового курса (beginner|intermediate|advanced|clinical)
  --unit-source <src:...>     Привязать источник или статью к разделу (можно указать несколько раз)
  -h, --help                  Показать справку`);
}

export function parseImportArgs(argv: string[]): {
  help?: boolean;
  apply: boolean;
  archive?: boolean;
  rebuildSite?: boolean;
  files: string[];
  placement: CliPlacementOverride;
} {
  let apply = process.env.npm_config_apply === 'true';
  let archive: boolean | undefined;
  let rebuildSite: boolean | undefined;
  const files: string[] = [];
  const placement: CliPlacementOverride = {};

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '--') continue;
    if (arg === '-h' || arg === '--help') return { help: true, apply, files, placement };
    if (arg === '--apply') { apply = true; continue; }
    if (arg === '--no-archive') { archive = false; continue; }
    if (arg === '--no-site') { rebuildSite = false; continue; }
    if (arg === '--end') { placement.end = true; continue; }
    if (
      arg === '--course' ||
      arg === '--unit' ||
      arg === '--after' ||
      arg === '--file' ||
      arg === '--create-unit' ||
      arg === '--unit-en' ||
      arg === '--create-course' ||
      arg === '--course-en' ||
      arg === '--biome' ||
      arg === '--level' ||
      arg === '--unit-source'
    ) {
      const val = argv[++i];
      if (!val || val.startsWith('-')) throw new Error(`Для флага ${arg} требуется значение`);
      if (arg === '--course') placement.courseId = val;
      else if (arg === '--unit') placement.unitId = val;
      else if (arg === '--after') placement.afterLessonId = val;
      else if (arg === '--create-unit') placement.createUnitTitle = val;
      else if (arg === '--unit-en') placement.createUnitTitleEn = val;
      else if (arg === '--create-course') placement.createCourseTitle = val;
      else if (arg === '--course-en') placement.createCourseTitleEn = val;
      else if (arg === '--unit-source') {
        placement.unitSourceIds = [...(placement.unitSourceIds ?? []), val];
      } else if (arg === '--biome') {
        if (val !== 'savanna' && val !== 'jungle') throw new Error(`Неизвестный биом «${val}» (допустимо: savanna, jungle)`);
        placement.biome = val as BiomeTemplate;
      } else if (arg === '--level') {
        if (val !== 'beginner' && val !== 'intermediate' && val !== 'advanced' && val !== 'clinical') {
          throw new Error(`Неизвестный уровень «${val}»`);
        }
        placement.level = val;
      } else files.push(val);
      continue;
    }
    throw new Error(`Неизвестный аргумент: «${arg}». Запустите с --help для справки.`);
  }

  return {
    apply,
    ...(archive !== undefined ? { archive } : {}),
    ...(rebuildSite !== undefined ? { rebuildSite } : {}),
    files,
    placement,
  };
}

const isEntryPoint = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isEntryPoint) {
  try {
    const parsed = parseImportArgs(process.argv.slice(2));
    if (parsed.help) {
      printHelp();
      process.exit(0);
    }
    const res = runContentImport({
      apply: parsed.apply,
      ...(parsed.archive !== undefined ? { archive: parsed.archive } : {}),
      ...(parsed.rebuildSite !== undefined ? { rebuildSite: parsed.rebuildSite } : {}),
      files: parsed.files,
      placement: parsed.placement,
    });
    console.log(res.report);
    process.exit(res.exitCode);
  } catch (err) {
    console.error(`ОШИБКА: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
