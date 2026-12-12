import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ALLOWED_TYPES = new Set(['feat', 'fix', 'content', 'design']);
export const DROPPED_TYPES = new Set(['chore', 'refactor', 'test', 'ci', 'docs', 'revert']);

const COMMIT_MSG_RE = /^([a-zA-Z]+)(?:\(([^)]*)\))?:\s*(.+)$/;

/**
 * Курируемые правки по хешу коммита: переопределение текста/типа/scope
 * или полное скрытие служебных коммитов. Хеши сравниваются по префиксу
 * (допускаются и 7-, и 8-символьные сокращения).
 */
export const OVERRIDES = [
  {
    hash: '52bbbfc2',
    type: 'feat',
    scope: 'practice',
    text: 'тамагочи «Слонёнок»: уход за малышом, мини-сценки и факты об азиатских слонах',
  },
  {
    hash: '85b2633a',
    type: 'feat',
    scope: 'ui',
    text: 'обновлённые экраны урока и зачёта: панели наград, прогресс и плавные переходы',
  },
  { hash: '8fc304ff', hidden: true },
];

function overrideFor(hash) {
  return OVERRIDES.find((o) => hash.startsWith(o.hash) || o.hash.startsWith(hash)) ?? null;
}

/**
 * Разбирает строку вида `hash|YYYY-MM-DD|type(scope): text`.
 * Возвращает null, если строка некорректна или тип коммита отбрасывается.
 */
export function parseCommitLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const firstPipe = trimmed.indexOf('|');
  if (firstPipe === -1) return null;
  const secondPipe = trimmed.indexOf('|', firstPipe + 1);
  if (secondPipe === -1) return null;

  const hash = trimmed.slice(0, firstPipe).trim();
  const date = trimmed.slice(firstPipe + 1, secondPipe).trim();
  const subject = trimmed.slice(secondPipe + 1).trim();
  if (!hash || !date || !subject) return null;

  const match = COMMIT_MSG_RE.exec(subject);
  if (!match) return null;

  const rawType = match[1].toLowerCase();
  if (DROPPED_TYPES.has(rawType) || !ALLOWED_TYPES.has(rawType)) return null;

  const scope = match[2] ? match[2].trim() : null;
  const text = match[3].trim();
  if (!text) return null;

  return { date, hash, type: rawType, scope: scope || null, text };
}

/**
 * Собирает структуру public/changelog.json из вывода `git log` и HEAD.
 */
export function buildChangelogFromGitLog(logOutput, headOutput) {
  const lines = logOutput.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const items = [];
  for (const line of lines) {
    const parsed = parseCommitLine(line);
    if (!parsed) continue;
    const ov = overrideFor(parsed.hash);
    if (ov?.hidden) continue;
    items.push(
      ov
        ? {
            ...parsed,
            type: ov.type ?? parsed.type,
            scope: ov.scope ?? parsed.scope,
            text: ov.text ?? parsed.text,
          }
        : parsed,
    );
  }

  let version = { date: '', hash: '' };
  const headLine = (headOutput || '').trim() || lines[0] || '';
  if (headLine) {
    const parts = headLine.split('|');
    if (parts.length >= 2) {
      version = {
        hash: parts[0].trim(),
        date: parts[1].trim(),
      };
    }
  }

  return { version, items };
}

export function generateChangelog(outPath = resolve(process.cwd(), 'public/changelog.json')) {
  let logOutput = '';
  let headOutput = '';
  try {
    logOutput = execFileSync(
      'git',
      ['log', '-n', '60', '--pretty=format:%h|%ad|%s', '--date=short'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
    headOutput = execFileSync(
      'git',
      ['log', '-1', '--pretty=format:%h|%ad', '--date=short'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
  } catch {
    if (existsSync(outPath)) {
      try {
        const existing = JSON.parse(readFileSync(outPath, 'utf8'));
        console.log(`changelog: git недоступен, сохранён текущий ${outPath} (${existing.items?.length ?? 0} зап.)`);
        return existing;
      } catch {
        // Если существующий файл повреждён, перепишем пустым валидным JSON ниже.
      }
    }
    const empty = { version: { date: '', hash: '' }, items: [] };
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, `${JSON.stringify(empty, null, 2)}\n`, 'utf8');
    console.log(`changelog: git недоступен, создан пустой ${outPath}`);
    return empty;
  }

  const data = buildChangelogFromGitLog(logOutput, headOutput);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  console.log(`changelog: ${data.items.length} записей -> ${outPath} (${data.version.date} · ${data.version.hash})`);
  return data;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  generateChangelog();
}
