import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ALLOWED_TYPES = new Set(['feat', 'fix', 'content', 'design']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const DEFAULT_SOURCE_PATH = resolve(process.cwd(), 'content/changelog.json');
export const DEFAULT_OUTPUT_PATH = resolve(process.cwd(), 'public/changelog.json');

/**
 * Проверяет и нормализует курируемые записи из `content/changelog.json`.
 * Сохраняет порядок записей внутри одной даты и сортирует от новых к старым.
 */
export function normalizeCuratedItems(rawItems) {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new Error('changelog: поле items должно быть непустым массивом');
  }

  const seenHashes = new Set();
  const normalized = rawItems.map((raw, idx) => {
    if (!raw || typeof raw !== 'object') {
      throw new Error(`changelog: запись #${idx} должна быть объектом`);
    }
    const date = typeof raw.date === 'string' ? raw.date.trim() : '';
    const hash = typeof raw.hash === 'string' ? raw.hash.trim() : '';
    const type = typeof raw.type === 'string' ? raw.type.trim().toLowerCase() : '';
    const scope = typeof raw.scope === 'string' && raw.scope.trim() ? raw.scope.trim() : null;
    const text = typeof raw.text === 'string' ? raw.text.trim() : '';
    const textEn = typeof raw.text_en === 'string' && raw.text_en.trim() ? raw.text_en.trim() : undefined;

    if (!ISO_DATE_RE.test(date)) {
      throw new Error(`changelog: некорректная дата "${date}" в записи #${idx}`);
    }
    if (!hash) {
      throw new Error(`changelog: пустой hash в записи #${idx}`);
    }
    if (seenHashes.has(hash)) {
      throw new Error(`changelog: дублирующийся hash "${hash}" в записи #${idx}`);
    }
    seenHashes.add(hash);
    if (!ALLOWED_TYPES.has(type)) {
      throw new Error(`changelog: недопустимый тип "${type}" в записи "${hash}"`);
    }
    if (!text) {
      throw new Error(`changelog: пустой текст в записи "${hash}"`);
    }

    return textEn
      ? { date, hash, type, scope, text, text_en: textEn }
      : { date, hash, type, scope, text };
  });

  // Стабильная сортировка по дате (от новых к старым), внутри одного дня порядок сохраняется.
  return [...normalized].sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Разбирает строку HEAD вида `hash|YYYY-MM-DD` (если git доступен).
 */
export function parseGitHead(headOutput) {
  const trimmed = (headOutput || '').trim();
  if (!trimmed) return null;
  const parts = trimmed.split('|');
  if (parts.length < 2) return null;
  const hash = parts[0].trim();
  const date = parts[1].trim();
  if (!hash || !ISO_DATE_RE.test(date)) return null;
  return { hash, date };
}

/**
 * Собирает итоговый объект `public/changelog.json` исключительно из курируемого списка.
 * Git используется только для отметки `version` (если доступен), но никогда не перезаписывает `items`.
 */
export function buildCuratedChangelog(rawItems, headOutput = '') {
  const items = normalizeCuratedItems(rawItems);
  const head = parseGitHead(headOutput);
  const newest = items[0];
  const version = head ?? { hash: newest.hash, date: newest.date };
  return { version, items };
}

export function loadCuratedSource(srcPath = DEFAULT_SOURCE_PATH) {
  const parsed = JSON.parse(readFileSync(srcPath, 'utf8'));
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.items)) {
    throw new Error(`changelog: некорректная структура ${srcPath}`);
  }
  return parsed.items;
}

function readGitHeadSafe() {
  try {
    return execFileSync(
      'git',
      ['log', '-1', '--pretty=format:%h|%ad', '--date=short'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
  } catch {
    return '';
  }
}

export function generateChangelog(
  outPath = DEFAULT_OUTPUT_PATH,
  srcPath = DEFAULT_SOURCE_PATH,
) {
  const rawItems = loadCuratedSource(srcPath);
  const data = buildCuratedChangelog(rawItems, readGitHeadSafe());
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  console.log(
    `changelog: ${data.items.length} курируемых записей -> ${outPath} (${data.version.date} · ${data.version.hash})`,
  );
  return data;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  generateChangelog();
}
