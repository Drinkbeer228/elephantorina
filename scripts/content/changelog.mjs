import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ALLOWED_TYPES = new Set(['feat', 'fix', 'content', 'design']);
export const DROPPED_TYPES = new Set(['chore', 'refactor', 'test', 'ci', 'docs', 'revert']);

const COMMIT_MSG_RE = /^([a-zA-Z]+)(?:\(([^)]*)\))?:\s*(.+)$/;
const FALLBACK_NO_GIT_DATE = '2026-12-29';

/**
 * Курируемые правки по хешу коммита: переопределение текста/типа/scope
 * или полное скрытие служебных коммитов. Хеши сравниваются по префиксу
 * (допускаются и 7-, и 8-символьные сокращения).
 */
export const OVERRIDES = [
  {
    hash: 'f8907a5',
    date: '2026-12-29',
    type: 'feat',
    scope: 'path',
    text: 'индикаторы-полоски переключения курсов и единая высота шапки в выборе разделов',
  },
  {
    hash: '17e1c07',
    date: '2026-12-29',
    type: 'feat',
    scope: 'path',
    text: 'грунтовая дорога в саванне и лесная тропа в джунглях, зигзаг табличек, живой пунктир и чистый верх без «НАЧАТЬ»',
  },
  {
    hash: 'b0c9c7a',
    date: '2026-12-28',
    type: 'feat',
    scope: 'path',
    text: 'звуки кликов (с переключателем в настройках) и каменные таблички уровней с тремя состояниями',
  },
  {
    hash: '903774d',
    date: '2026-12-28',
    type: 'feat',
    scope: 'path',
    text: 'отдельные блоки биомов с обновлённым оформлением саванны и джунглей',
  },
  {
    hash: 'eb9f650',
    date: '2026-12-27',
    type: 'fix',
    scope: 'path',
    text: 'синхронизация выбора разделов и плавная подгрузка сцен при прокрутке',
  },
  {
    hash: 'fd854d8',
    date: '2026-12-27',
    type: 'feat',
    scope: 'ui',
    text: 'атмосферный слой на картах, новый Справочник раздела и обновлённые Настройки',
  },
  {
    hash: '729a050',
    date: '2026-12-26',
    type: 'fix',
    scope: 'path',
    text: 'исправлена обрезка всплывающей карточки урока у краёв экрана',
  },
  {
    hash: 'fdfce9c',
    date: '2026-12-26',
    type: 'feat',
    scope: 'path',
    text: 'ускорена отрисовка саванны и подобрано кадрирование сцены',
  },
  {
    hash: '9473c46',
    date: '2026-12-21',
    type: 'content',
    scope: 'lessons',
    text: 'добавлены новые уроки и задания в курсе «Слоноведение»',
  },
  {
    hash: '5a67a7a',
    date: '2026-12-20',
    type: 'content',
    scope: 'lessons',
    text: 'расширены практические задания и материалы в «Слоноведении»',
  },
  {
    hash: 'aaa9f92',
    date: '2026-12-20',
    type: 'content',
    scope: 'lessons',
    text: 'дополнены уроки и вопросы в курсе «Слоноведение»',
  },
  {
    hash: 'ea452f4',
    date: '2026-12-19',
    type: 'feat',
    scope: 'ui',
    text: 'улучшены карточки урока и локализация интерфейса',
  },
  {
    hash: 'a867989',
    date: '2026-12-18',
    type: 'fix',
    scope: 'path',
    text: 'отцентрированы начальная и конечная точки тропы',
  },
  {
    hash: '6b35c6a',
    date: '2026-12-16',
    type: 'content',
    scope: 'path',
    text: 'добавлены темы оформления для курсов и новые раскладки пути',
  },
  {
    hash: '8ea1b71',
    date: '2026-12-15',
    type: 'content',
    scope: 'content',
    text: 'обновлены материалы курсов и статусы проверки',
  },
  { hash: 'd5903fa', hidden: true },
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

function hashesMatch(a, b) {
  return a.startsWith(b) || b.startsWith(a);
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

/**
 * В окружении без `.git` применяет курируемые OVERRIDES к существующему JSON:
 * скрывает помеченные коммиты, обновляет тексты существующих и добавляет новые
 * записи без дублей. При наличии `.git` всегда используется `buildChangelogFromGitLog`.
 */
function mergeOverridesWithoutGit(existing) {
  const rawItems = Array.isArray(existing?.items) ? existing.items : [];
  const merged = [];

  for (const item of rawItems) {
    if (!item?.hash) continue;
    const ov = overrideFor(item.hash);
    if (ov?.hidden) continue;
    if (merged.some((m) => hashesMatch(m.hash, item.hash))) continue;
    merged.push(
      ov
        ? {
            ...item,
            date: ov.date ?? item.date,
            type: ov.type ?? item.type,
            scope: ov.scope ?? item.scope,
            text: ov.text ?? item.text,
          }
        : item,
    );
  }

  const pending = [];
  for (const ov of OVERRIDES) {
    if (ov.hidden || !ov.text || !ov.type) continue;
    if (!ALLOWED_TYPES.has(ov.type)) continue;
    if (merged.some((m) => hashesMatch(m.hash, ov.hash))) continue;
    pending.push({
      date: ov.date ?? FALLBACK_NO_GIT_DATE,
      hash: ov.hash,
      type: ov.type,
      scope: ov.scope ?? null,
      text: ov.text,
    });
  }

  const items = [...pending, ...merged].sort((a, b) => b.date.localeCompare(a.date));
  const prevVersion = existing?.version ?? { hash: '', date: '' };
  const newest = items[0];
  const version = newest && (!prevVersion.date || newest.date >= prevVersion.date)
    ? { hash: newest.hash, date: newest.date }
    : prevVersion;

  return { version, items, added: pending.length };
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
        const { version, items, added } = mergeOverridesWithoutGit(existing);
        const updated = { version, items };
        writeFileSync(outPath, `${JSON.stringify(updated, null, 2)}\n`, 'utf8');
        console.log(
          `changelog: git недоступен, применён OVERRIDES к ${outPath} (${items.length} зап., добавлено ${added}; ${version.date} · ${version.hash})`,
        );
        return updated;
      } catch {
        // Если существующий файл повреждён, перепишем валидным JSON ниже.
      }
    }
    const { version, items } = mergeOverridesWithoutGit({ version: { date: '', hash: '' }, items: [] });
    const fallback = { version, items };
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, `${JSON.stringify(fallback, null, 2)}\n`, 'utf8');
    console.log(`changelog: git недоступен, создан ${outPath} из OVERRIDES (${items.length} зап.)`);
    return fallback;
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
