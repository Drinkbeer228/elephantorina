import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ALLOWED_TYPES, buildChangelogFromGitLog, parseCommitLine } from '../../scripts/content/changelog.mjs';

test('parseCommitLine оставляет только feat, fix, content, design и разбирает type(scope): text', () => {
  assert.deepEqual(
    parseCommitLine('abc1234|2026-12-12|content(vet): ветмодуль V15–V20: геномика и диагностика'),
    {
      date: '2026-12-12',
      hash: 'abc1234',
      type: 'content',
      scope: 'vet',
      text: 'ветмодуль V15–V20: геномика и диагностика',
    },
  );

  assert.deepEqual(
    parseCommitLine('def5678|2026-12-10|feat: окно «Что нового»'),
    {
      date: '2026-12-10',
      hash: 'def5678',
      type: 'feat',
      scope: null,
      text: 'окно «Что нового»',
    },
  );

  for (const dropped of ['chore', 'refactor', 'test', 'ci', 'docs', 'revert']) {
    assert.equal(parseCommitLine(`1112223|2026-12-09|${dropped}(core): служебный коммит`), null);
  }
  assert.equal(parseCommitLine('1112223|2026-12-09|Merge pull request #42 from branch'), null);
});

test('buildChangelogFromGitLog берёт version из HEAD даже если HEAD был отфильтрован', () => {
  const head = '999aaaa|2026-12-12';
  const log = [
    '999aaaa|2026-12-12|chore(ci): обновить workflow',
    '888bbbb|2026-12-11|fix(path): поправлен прыжок Болюса',
    '777cccc|2026-12-10|design(savanna): обновлена палитра',
    '666dddd|2026-12-09|test(ui): тесты шапки',
  ].join('\n');

  const out = buildChangelogFromGitLog(log, head);
  assert.deepEqual(out.version, { date: '2026-12-12', hash: '999aaaa' });
  assert.deepEqual(out.items, [
    { date: '2026-12-11', hash: '888bbbb', type: 'fix', scope: 'path', text: 'поправлен прыжок Болюса' },
    { date: '2026-12-10', hash: '777cccc', type: 'design', scope: 'savanna', text: 'обновлена палитра' },
  ]);
});

test('public/changelog.json валиден, содержит version и записи отсортированы от новых к старым', () => {
  const raw = JSON.parse(readFileSync(resolve(process.cwd(), 'public/changelog.json'), 'utf8'));
  assert.equal(typeof raw.version?.date, 'string');
  assert.equal(typeof raw.version?.hash, 'string');
  assert.ok(raw.version.date.length > 0 && raw.version.hash.length > 0);
  assert.ok(Array.isArray(raw.items) && raw.items.length >= 10);

  for (let i = 0; i < raw.items.length; i++) {
    const item = raw.items[i];
    assert.ok(ALLOWED_TYPES.has(item.type), `недопустимый тип ${item.type}`);
    assert.match(item.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(typeof item.hash === 'string' && item.hash.length > 0);
    assert.ok(typeof item.text === 'string' && item.text.length > 0);
    if (i > 0) {
      assert.ok(raw.items[i - 1].date >= item.date, 'список должен идти от новых записей к старым');
    }
  }
});
