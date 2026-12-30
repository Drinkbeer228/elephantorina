import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  ALLOWED_TYPES,
  buildCuratedChangelog,
  normalizeCuratedItems,
  parseGitHead,
} from '../../scripts/content/changelog.mjs';

const FORBIDDEN_PATTERNS = [
  /тёмн|сумерк|dark\s*theme|dusk/i,
  /worldmap/i,
  /тамагочи|tamagotchi/i,
  /pilot=0/i,
  /lottie/i,
  /каменн/i,
  /болюс|bolus/i,
];

test('parseGitHead разбирает hash|YYYY-MM-DD и отвергает некорректные строки', () => {
  assert.deepEqual(parseGitHead('abc1234|2026-12-30\n'), { hash: 'abc1234', date: '2026-12-30' });
  assert.equal(parseGitHead(''), null);
  assert.equal(parseGitHead('bad-line'), null);
  assert.equal(parseGitHead('abc1234|not-a-date'), null);
});

test('normalizeCuratedItems сортирует от новых к старым, сохраняя порядок внутри дня', () => {
  const out = normalizeCuratedItems([
    { date: '2026-12-10', hash: 'a1', type: 'content', scope: 'lessons', text: 'Старая запись' },
    { date: '2026-12-20', hash: 'b1', type: 'feat', scope: 'ui', text: 'Первая за 20-е', text_en: 'First on 20th' },
    { date: '2026-12-20', hash: 'b2', type: 'fix', scope: null, text: 'Вторая за 20-е' },
  ]);

  assert.deepEqual(out, [
    { date: '2026-12-20', hash: 'b1', type: 'feat', scope: 'ui', text: 'Первая за 20-е', text_en: 'First on 20th' },
    { date: '2026-12-20', hash: 'b2', type: 'fix', scope: null, text: 'Вторая за 20-е' },
    { date: '2026-12-10', hash: 'a1', type: 'content', scope: 'lessons', text: 'Старая запись' },
  ]);
});

test('normalizeCuratedItems отклоняет дубли hash, неверные типы и пустые тексты', () => {
  assert.throws(() => normalizeCuratedItems([]), /непустым массивом/);
  assert.throws(
    () => normalizeCuratedItems([{ date: '2026-12-30', hash: 'x1', type: 'chore', text: 'Шум' }]),
    /недопустимый тип/,
  );
  assert.throws(
    () =>
      normalizeCuratedItems([
        { date: '2026-12-30', hash: 'dup', type: 'feat', text: 'Раз' },
        { date: '2026-12-29', hash: 'dup', type: 'fix', text: 'Два' },
      ]),
    /дублирующийся hash/,
  );
});

test('buildCuratedChangelog сохраняет курируемые записи и берёт version из HEAD при наличии git', () => {
  const sample = [
    { date: '2026-12-29', hash: 'm1', type: 'design', scope: 'path', text: 'Деревянные указатели' },
    { date: '2026-12-28', hash: 'm2', type: 'feat', scope: 'ui', text: 'Звуки интерфейса' },
  ];

  const withGit = buildCuratedChangelog(sample, '999aaaa|2026-12-30');
  assert.deepEqual(withGit.version, { hash: '999aaaa', date: '2026-12-30' });
  assert.equal(withGit.items.length, 2);
  assert.equal(withGit.items[0].text, 'Деревянные указатели');

  const withoutGit = buildCuratedChangelog(sample, '');
  assert.deepEqual(withoutGit.version, { hash: 'm1', date: '2026-12-29' });
});

test('content/changelog.json и public/changelog.json синхронизированы, двуязычны и без отменённых фич', () => {
  const src = JSON.parse(readFileSync(resolve(process.cwd(), 'content/changelog.json'), 'utf8'));
  const pub = JSON.parse(readFileSync(resolve(process.cwd(), 'public/changelog.json'), 'utf8'));

  assert.equal(typeof pub.version?.date, 'string');
  assert.equal(typeof pub.version?.hash, 'string');
  assert.ok(pub.version.date.length > 0 && pub.version.hash.length > 0);
  assert.ok(Array.isArray(pub.items) && pub.items.length >= 15 && pub.items.length <= 25);
  assert.deepEqual(pub.items, normalizeCuratedItems(src.items));

  for (let i = 0; i < pub.items.length; i++) {
    const item = pub.items[i];
    assert.ok(ALLOWED_TYPES.has(item.type), `недопустимый тип ${item.type}`);
    assert.match(item.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(typeof item.hash === 'string' && item.hash.length > 0);
    assert.ok(typeof item.text === 'string' && item.text.length > 0);
    assert.ok(typeof item.text_en === 'string' && item.text_en.length > 0, `нет EN-перевода для ${item.hash}`);
    for (const pat of FORBIDDEN_PATTERNS) {
      assert.doesNotMatch(item.text, pat, `запрещённое упоминание в RU: ${item.text}`);
      assert.doesNotMatch(item.text_en, pat, `запрещённое упоминание в EN: ${item.text_en}`);
    }
    if (i > 0) {
      assert.ok(pub.items[i - 1].date >= item.date, 'список должен идти от новых записей к старым');
    }
  }
});
