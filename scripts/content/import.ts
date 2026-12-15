/**
 * CLI-инструмент автоматического импорта пакетов NotebookLM из `content-inbox/` в `crs:slonovedenie`.
 *
 * По умолчанию работает только в режиме предварительного просмотра (dry-run): ничего не записывает.
 * Для реального импорта передайте `--apply`.
 *
 * Примеры:
 *   npm run content:import
 *   npm run content:import -- --course crs:slonovedenie --unit unit:slon-1 --after lsn:slon-1-4
 *   npm run content:import -- --apply --file lsn-slon-1-8.json --course crs:slonovedenie --unit unit:slon-1 --end
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, posix, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  CURATED_BANK_PATH,
  EN_SLON_TRANSLATION_PATH,
  SUPPORTED_IMPORT_COURSE_ID,
  formatCoursePlacementHint,
  planContentImport,
  type CliPlacementOverride,
  type ImportPlanResult,
  type InboxPackageInput,
  type ResolveImageFn,
} from '../../src/content-model/importer';
import type { TranslationFile } from '../../src/content-model/i18n';
import type { BankFile, CoursesFile } from '../../src/content-model/types';
import { checkAliases } from './aliases-check';
import { CONTENT, ROOT, loadContent } from './lib';

export interface RunImportOptions {
  rootDir?: string;
  contentDir?: string;
  inboxDir?: string;
  publicDir?: string;
  apply?: boolean;
  files?: string[];
  placement?: CliPlacementOverride;
}

export interface RunImportOutput {
  exitCode: number;
  report: string;
  plan?: ImportPlanResult;
  writtenFiles: string[];
  copiedImages: string[];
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

function lessonSlugOf(lessonId: string): string {
  return lessonId.replace(/^lsn:/, '').replace(/[^A-Za-z0-9._-]+/g, '-');
}

export function createInboxImageResolver(inboxDir: string, publicDir: string): ResolveImageFn {
  const allInboxFiles = collectFiles(inboxDir, (rel) => !rel.endsWith('.json') && !rel.endsWith('.md'));

  return (packagePath, lessonId, rawFile) => {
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
          error: `в content-inbox/ найдено несколько файлов «${fileName}» (${byBasename.join(', ')}); укажите точный относительный путь`,
        };
      }
    }

    if (foundInboxRel) {
      const sourcePath = resolve(inboxDir, foundInboxRel);
      const targetFile = normalized.startsWith('img/')
        ? normalized
        : posix.join('img', 'slonovedenie', slug, fileName);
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
      error: `изображение «${rawFile}» не найдено ни в content-inbox/, ни в public/`,
    };
  };
}

export function runContentImport(options: RunImportOptions = {}): RunImportOutput {
  const rootDir = options.rootDir ?? ROOT;
  const contentDir = options.contentDir ?? (options.rootDir ? join(options.rootDir, 'content') : CONTENT);
  const inboxDir = options.inboxDir ?? join(rootDir, 'content-inbox');
  const publicDir = options.publicDir ?? join(rootDir, 'public');
  const apply = options.apply === true;
  const placement = options.placement ?? {};

  const lines: string[] = [];
  lines.push(apply ? '=== ИМПОРТ КОНТЕНТА (РЕЖИМ ЗАПИСИ: --apply) ===' : '=== ИМПОРТ КОНТЕНТА (ПРЕДВАРИТЕЛЬНЫЙ ПРОСМОТР / DRY-RUN) ===');

  if (!existsSync(inboxDir)) {
    lines.push(`Папка «${relative(rootDir, inboxDir) || 'content-inbox'}» не найдена.`);
    return { exitCode: 1, report: lines.join('\n'), writtenFiles: [], copiedImages: [] };
  }

  let selectedJsonFiles: string[];
  if (options.files && options.files.length > 0) {
    selectedJsonFiles = [];
    for (const f of options.files) {
      const rel = f.replace(/\\/g, '/').replace(/^content-inbox\//, '').replace(/^\.\//, '');
      const abs = resolve(inboxDir, rel);
      if (!isInsideDir(inboxDir, abs) || !existsSync(abs) || !statSync(abs).isFile()) {
        lines.push(`ОШИБКА: файл «${f}» не найден внутри content-inbox/`);
        return { exitCode: 1, report: lines.join('\n'), writtenFiles: [], copiedImages: [] };
      }
      selectedJsonFiles.push(relative(inboxDir, abs).replace(/\\/g, '/'));
    }
  } else {
    selectedJsonFiles = collectFiles(inboxDir, (rel) => rel.endsWith('.json'));
  }

  if (selectedJsonFiles.length === 0) {
    lines.push('В папке content-inbox/ нет JSON-пакетов для импорта.');
    lines.push('Положите файл формата NotebookLM ({ lesson, exercises, translations }) в content-inbox/ и повторите команду.');
    return { exitCode: 0, report: lines.join('\n'), writtenFiles: [], copiedImages: [] };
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
    return { exitCode: 1, report: lines.join('\n'), writtenFiles: [], copiedImages: [] };
  }

  const baseSet = loadContent(contentDir);
  const resolveImage = createInboxImageResolver(inboxDir, publicDir);
  const plan = planContentImport(baseSet, inputs, placement, resolveImage);

  // Дополнительно проверяем карту id-aliases на объединённом наборе (для реального каталога content/)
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
    lines.push(`  Курс: ${pkg.courseId} | Раздел: ${pkg.unitId} («${pkg.unitTitle}»)`);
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
    if (pkg.images.length > 0) {
      lines.push(`  Изображения (${pkg.images.length}):`);
      for (const img of pkg.images) {
        if (img.action === 'copy') {
          lines.push(`    - скопировать: content-inbox/${img.inboxRelPath} -> public/${img.targetFile}`);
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
    if (plan.errors.every((e) => !e.includes('Доступные разделы'))) {
      const course = baseSet.courses.find((c) => c.id === SUPPORTED_IMPORT_COURSE_ID);
      if (course) {
        lines.push('');
        lines.push(formatCoursePlacementHint(course));
      }
    }
    return { exitCode: 1, report: lines.join('\n'), plan, writtenFiles: [], copiedImages: [] };
  }

  if (!apply) {
    lines.push('');
    lines.push('Проверка пройдена без ошибок. Изменения на диск НЕ записывались (dry-run).');
    lines.push('Для реального импорта запустите ту же команду с флагом --apply.');
    return { exitCode: 0, report: lines.join('\n'), plan, writtenFiles: [], copiedImages: [] };
  }

  // Реальная запись (--apply)
  const writtenFiles: string[] = [];
  const copiedImages: string[] = [];

  for (const pkg of plan.packages) {
    for (const img of pkg.images) {
      if (img.action === 'copy' && img.sourcePath) {
        const dest = resolve(publicDir, img.targetFile);
        if (existsSync(dest)) {
          lines.push(`ОШИБКА при записи: файл «public/${img.targetFile}» уже существует`);
          return { exitCode: 1, report: lines.join('\n'), plan, writtenFiles, copiedImages };
        }
        mkdirSync(dirname(dest), { recursive: true });
        copyFileSync(img.sourcePath, dest);
        copiedImages.push(`public/${img.targetFile}`);
      }
    }
  }

  const coursesPath = join(contentDir, 'courses.json');
  const coursesJson = JSON.parse(readFileSync(coursesPath, 'utf8')) as CoursesFile;
  coursesJson.courses = coursesJson.courses.map((c) =>
    c.id === SUPPORTED_IMPORT_COURSE_ID ? plan.updatedCourse : c,
  );
  writeFileSync(coursesPath, JSON.stringify(coursesJson, null, 2) + '\n');
  writtenFiles.push('content/courses.json');

  const bankPath = join(contentDir, CURATED_BANK_PATH);
  const bankJson = JSON.parse(readFileSync(bankPath, 'utf8')) as BankFile;
  bankJson.exercises = plan.updatedBank.exercises;
  bankJson.terms = plan.updatedBank.terms;
  writeFileSync(bankPath, JSON.stringify(bankJson, null, 2) + '\n');
  writtenFiles.push(`content/${CURATED_BANK_PATH}`);

  const totalNewTranslations = plan.packages.reduce((sum, p) => sum + p.translations.length, 0);
  if (totalNewTranslations > 0) {
    const trPath = join(contentDir, EN_SLON_TRANSLATION_PATH);
    const trJson = JSON.parse(readFileSync(trPath, 'utf8')) as TranslationFile;
    trJson.entries = plan.updatedTranslationFile.entries;
    writeFileSync(trPath, JSON.stringify(trJson, null, 2) + '\n');
    writtenFiles.push(`content/${EN_SLON_TRANSLATION_PATH}`);
  }

  lines.push('');
  lines.push('Импорт успешно выполнен (--apply).');
  lines.push(`Обновлены файлы: ${writtenFiles.join(', ')}`);
  if (copiedImages.length > 0) lines.push(`Скопированы изображения: ${copiedImages.join(', ')}`);
  lines.push('Дальше проверьте проект: npm run content:check && npm run content:site && npm run typecheck && npm run build');

  return { exitCode: 0, report: lines.join('\n'), plan, writtenFiles, copiedImages };
}

function printHelp(): void {
  console.log(`Использование:
  npm run content:import -- [опции]

Опции:
  --apply              Реальная запись в content/ и public/img/ (без флага — только предпросмотр)
  --file <путь>        Конкретный JSON-файл внутри content-inbox/ (можно указать несколько раз)
  --course <id>        ID курса (сейчас поддерживается ${SUPPORTED_IMPORT_COURSE_ID})
  --unit <id>          ID раздела (например unit:slon-1)
  --after <id>         ID урока, после которого вставить новый материал (например lsn:slon-1-4)
  --end                Добавить урок в конец указанного раздела
  -h, --help           Показать справку`);
}

export function parseImportArgs(argv: string[]): {
  help?: boolean;
  apply: boolean;
  files: string[];
  placement: CliPlacementOverride;
} {
  let apply = process.env.npm_config_apply === 'true';
  const files: string[] = [];
  const placement: CliPlacementOverride = {};

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '--') continue;
    if (arg === '-h' || arg === '--help') return { help: true, apply, files, placement };
    if (arg === '--apply') { apply = true; continue; }
    if (arg === '--end') { placement.end = true; continue; }
    if (arg === '--course' || arg === '--unit' || arg === '--after' || arg === '--file') {
      const val = argv[++i];
      if (!val || val.startsWith('-')) throw new Error(`Для флага ${arg} требуется значение`);
      if (arg === '--course') placement.courseId = val;
      else if (arg === '--unit') placement.unitId = val;
      else if (arg === '--after') placement.afterLessonId = val;
      else files.push(val);
      continue;
    }
    throw new Error(`Неизвестный аргумент: «${arg}». Запустите с --help для справки.`);
  }

  return { apply, files, placement };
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
