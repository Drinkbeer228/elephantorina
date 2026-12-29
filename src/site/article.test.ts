import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { GlossaryEntry, Manifest, TItem } from '../content-model/siteData';
import { ArticleBody, parseFootRefIds, resolveArticleLang, splitArticle } from './article';
import { translate } from './i18n';
import { groupLibraryArticles, resolveLibraryDisciplineKey } from './libraryModel';
import { parseHash, href } from './logic';
import { articleOpen, emptyProgress } from './store';
import { loadContent } from '../../scripts/content/lib';

const books = loadContent().sources.flatMap((s) => (s.library_book_id ? [s.library_book_id] : []));
const manifest = JSON.parse(readFileSync('public/content/manifest.json', 'utf8')) as Manifest;
const glossary = JSON.parse(readFileSync('public/content/glossary.json', 'utf8')) as GlossaryEntry[];
const enArticleIndex = JSON.parse(readFileSync('public/content/articles-en/index.json', 'utf8')) as Record<string, string>;
const enGlossary = JSON.parse(readFileSync('public/content/i18n/en/glossary.json', 'utf8')) as Record<
  string,
  TItem<{ term: string; definition: string }>
>;

function walkMarkdownIds(dir: string, prefix = ''): string[] {
  const out: string[] = [];
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${ent.name}` : ent.name;
    if (ent.isDirectory()) out.push(...walkMarkdownIds(join(dir, ent.name), rel));
    else if (ent.name.endsWith('.md')) out.push(rel.replace(/\.md$/, ''));
  }
  return out.sort();
}

test('у каждой книги библиотеки есть статья, а у статьи — все картинки', () => {
  assert.equal(books.length, 63);
  for (const id of books) {
    const file = `content/articles/${id}.md`;
    assert.ok(existsSync(file), file);
    for (const m of readFileSync(file, 'utf8').matchAll(/!\[[^\]]*\]\(\/images\/([^)\s]+)\)/g)) {
      assert.ok(existsSync(`public/img/articles/${m[1]!.replace(/\.\w+$/, '.jpg')}`), m[1]);
    }
  }
});

test('адрес статьи разбирается, шапка и сноски отделяются от текста', () => {
  assert.deepEqual(parseHash(href.book(books[0]!)), { page: 'article', id: books[0] });
  const a = splitArticle('---\ntitle: x\n---\n# Заголовок\n\n---\n## Раздел 1\nТекст [^1].\n\n---\n\n## Раздел 2\nЕщё текст.\n\n[^1]: Источник.\n');
  assert.deepEqual(a.notes, [{ id: '1', text: 'Источник.' }]);
  assert.ok(!a.body.includes('title:') && !a.body.includes('# Заголовок') && !a.body.includes('Источник'));
  assert.ok(a.body.trimStart().startsWith('## Раздел 1'), 'ведущий разделитель --- над первым заголовком должен удаляться');
  assert.ok(a.body.includes('\n---\n'), 'внутренние разделители --- между разделами должны сохраняться');
});

test('FootRef разбирает групповые сноски [^1, ^2], не падает на отсутствующих и ArticleBody выставляет динамический lang', () => {
  assert.deepEqual(parseFootRefIds('1'), ['1']);
  assert.deepEqual(parseFootRefIds('1, ^2'), ['1', '2']);
  assert.deepEqual(parseFootRefIds(' 3 ; ^5 ,  ^7 '), ['3', '5', '7']);
  assert.deepEqual(parseFootRefIds('ref_shoshani_1996, ^ref_miles_1972'), ['ref_shoshani_1996', 'ref_miles_1972']);
  assert.deepEqual(parseFootRefIds('2, ^2, ^4'), ['2', '4']);
  assert.deepEqual(parseFootRefIds('   '), []);

  assert.equal(resolveArticleLang(false), 'ru');
  assert.equal(resolveArticleLang(true), 'en');

  const md = '# Title\nFact [^1, ^2; ^missing].\n\n[^1]: First note.\n[^2]: Second note.\n';
  const htmlEn = renderToStaticMarkup(createElement(ArticleBody, { source: md, notesTitle: 'Notes', lang: 'en' }));
  assert.match(htmlEn, /<div class="md article" lang="en">/);
  assert.match(htmlEn, /<button type="button" class="fnref">1<\/button>/);
  assert.match(htmlEn, /<button type="button" class="fnref">2<\/button>/);
  assert.match(htmlEn, /<span class="fnref">missing<\/span>/);

  const htmlRu = renderToStaticMarkup(createElement(ArticleBody, { source: md, notesTitle: 'Сноски', lang: 'ru' }));
  assert.match(htmlRu, /<div class="md article" lang="ru">/);
});

test('Библиотека: groupLibraryArticles включает все 63 статьи без потерь, дублей и пустого slonovedenie', () => {
  const ruDisk = walkMarkdownIds('public/content/articles');
  const enDisk = walkMarkdownIds('public/content/articles-en');
  const ruDiskSet = new Set(ruDisk);
  const enDiskSet = new Set(enDisk);

  const grouped = groupLibraryArticles(manifest, enArticleIndex);
  const allIds = grouped.all.map((a) => a.id);
  const uniqueIds = new Set(allIds);
  const groupedIds = grouped.groups.flatMap((g) => g.list.map((a) => a.id));

  // Нет дублей, нет потерянных статей, 1-в-1 соответствие с public/content/articles
  assert.equal(uniqueIds.size, allIds.length, 'нет дублирующихся library_book_id в manifest.sources');
  assert.equal(allIds.length, 63, 'в манифесте ровно 63 статьи');
  assert.equal(grouped.ungrouped.length, 0, 'ни одна статья не потеряна вне аккордеонов');
  assert.equal(groupedIds.length, 63, 'сумма счётчиков всех аккордеонов равна 63');
  assert.equal(new Set(groupedIds).size, 63, 'нет дублей статей между группами');
  assert.deepEqual([...uniqueIds].sort(), ruDisk, 'список ID статей в манифесте совпадает с public/content/articles');

  // Активные курсы идут первыми, пустой slonovedenie скрыт, остальные дисциплины идут следом с переводами
  assert.equal(grouped.groups[0]?.slug, 'veterinary');
  assert.equal(grouped.groups[0]?.kind, 'course');
  assert.equal(grouped.groups[0]?.list.length, 6);
  assert.equal(grouped.groups.some((g) => g.slug === 'slonovedenie'), false, 'пустой аккордеон slonovedenie не отображается');

  const counts = Object.fromEntries(grouped.groups.map((g) => [g.slug, g.list.length]));
  assert.deepEqual(counts, {
    veterinary: 6,
    taxonomy: 8,
    anatomy: 10,
    ethogram: 8,
    cognition: 6,
    ecology: 8,
    conservation: 7,
    culture: 5,
    paleontology: 3,
    genomics: 2,
  });

  for (const g of grouped.groups.filter((x) => x.kind === 'discipline')) {
    const key = resolveLibraryDisciplineKey(g.slug);
    assert.ok(key, `для дисциплины ${g.slug} есть ключ i18n`);
    assert.ok(translate('ru', key).trim().length > 0);
    assert.ok(translate('en', key).trim().length > 0);
  }

  // Все 63 статьи открыты сразу независимо от прогресса и имеют валидный маршрут #/library/book/<id>
  const fresh = emptyProgress();
  for (const a of grouped.all) {
    assert.ok(a.title.trim().length > 0, `пустой заголовок статьи ${a.id}`);
    assert.deepEqual(parseHash(href.book(a.id)), { page: 'article', id: a.id }, `битый маршрут статьи ${a.id}`);
    assert.equal(articleOpen(a.sec, fresh), true, `статья ${a.id} должна быть открыта сразу при пустом прогрессе`);
  }

  // EN-индекс 1-в-1 синхронизирован с public/content/articles-en и подмножеством RU-статей
  const enIndexIds = Object.keys(enArticleIndex).sort();
  assert.deepEqual(enIndexIds, enDisk, 'articles-en/index.json совпадает с файлами на диске');
  for (const id of enIndexIds) {
    assert.ok(ruDiskSet.has(id), `EN-статья ${id} существует без RU-оригинала`);
    assert.ok(enArticleIndex[id]!.trim().length > 0, `пустой EN-заголовок для ${id}`);
  }
  assert.equal(enDiskSet.size, 31);
  assert.equal(grouped.all.filter((a) => a.titleLang === 'en').length, 31);
});

test('Библиотека: валидация тел статей, ссылок, источников и глоссария', () => {
  const ruDisk = walkMarkdownIds('public/content/articles');
  const ruDiskSet = new Set(ruDisk);
  const enDisk = walkMarkdownIds('public/content/articles-en');
  const sourceIds = new Set<string>();

  assert.equal(manifest.stats.sources, manifest.sources.length);
  for (const s of manifest.sources) {
    assert.ok(!sourceIds.has(s.id), `дубликат source.id: ${s.id}`);
    sourceIds.add(s.id);
    assert.ok(s.title.trim().length > 0, `пустой заголовок источника ${s.id}`);
    if (s.library_book_id) {
      assert.ok(ruDiskSet.has(s.library_book_id), `отсутствует файл статьи ${s.library_book_id}`);
      assert.equal(s.url, `#/library/book/${s.library_book_id}`, `некорректный внутренний url у ${s.id}`);
    } else if (s.url) {
      assert.doesNotThrow(() => new URL(s.url!), `невалидный url у ${s.id}: ${s.url}`);
    }
  }

  const validateDir = (dir: string, ids: string[]) => {
    for (const id of ids) {
      const raw = readFileSync(join(dir, `${id}.md`), 'utf8');
      const { body, notes } = splitArticle(raw);
      assert.ok(body.trim().length >= 500, `слишком короткое тело статьи ${dir}/${id}.md`);
      for (const n of notes) {
        assert.ok(n.text.trim().length > 0, `пустая сноска [^${n.id}] в ${dir}/${id}.md`);
      }
      for (const m of body.matchAll(/(!)?\[([^\]]*)\]\(([^)\s]+)\)/g)) {
        const isImg = Boolean(m[1]);
        const url = m[3]!;
        if (isImg) {
          const imgM = /^\/images\/([^)\s]+)$/.exec(url);
          assert.ok(imgM, `неожиданный путь картинки ${url} в ${dir}/${id}.md`);
          const jpg = imgM[1]!.replace(/\.\w+$/, '.jpg');
          assert.ok(existsSync(join('public/img/articles', jpg)), `нет файла картинки ${jpg} для ${dir}/${id}.md`);
        } else if (/^https?:\/\//.test(url)) {
          assert.doesNotThrow(() => new URL(url), `битый http-url ${url} в ${dir}/${id}.md`);
        } else {
          const bookM = /([a-z0-9-]+\/[a-z0-9-]+)\.md(?:#.*)?$/.exec(url);
          assert.ok(bookM && ruDiskSet.has(bookM[1]!), `битая внутренняя ссылка ${url} в ${dir}/${id}.md`);
        }
      }
    }
  };
  validateDir('public/content/articles', ruDisk);
  validateDir('public/content/articles-en', enDisk);

  const seenTerms = new Set<string>();
  for (const entry of glossary) {
    assert.ok(!seenTerms.has(entry.id), `дубликат термина ${entry.id}`);
    seenTerms.add(entry.id);
    assert.ok(entry.term.trim().length > 0, `пустой термин ${entry.id}`);
    assert.ok(entry.definition.trim().length > 0, `пустое определение ${entry.id}`);
    assert.ok(entry.source_ids.length > 0, `у термина ${entry.id} нет источников`);
    const seenSrc = new Set<string>();
    for (const sid of entry.source_ids) {
      assert.ok(!seenSrc.has(sid), `повтор source_id ${sid} у термина ${entry.id}`);
      seenSrc.add(sid);
      assert.ok(sourceIds.has(sid), `термин ${entry.id} ссылается на отсутствующий источник ${sid}`);
    }
  }
  for (const [id, item] of Object.entries(enGlossary)) {
    assert.ok(seenTerms.has(id), `лишний EN-перевод термина ${id}`);
    assert.ok(item.text.term.trim().length > 0 && item.text.definition.trim().length > 0, `пустой EN-термин ${id}`);
  }
});
