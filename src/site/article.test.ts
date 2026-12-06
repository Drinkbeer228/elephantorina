import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { splitArticle } from './article';
import { parseHash, href } from './logic';
import { loadContent } from '../../scripts/content/lib';

const books = loadContent().sources.flatMap((s) => (s.library_book_id ? [s.library_book_id] : []));

test('у каждой книги библиотеки есть статья, а у статьи — все картинки', () => {
  assert.equal(books.length, 63);
  for (const id of books) {
    const file = `content/articles/${id}.md`;
    assert.ok(existsSync(file), file);
    for (const m of readFileSync(file, 'utf8').matchAll(/!\[[^\]]*\]\(\/images\/([^)\s]+)\)/g)) assert.ok(existsSync(`public/img/articles/${m[1]!.replace(/\.\w+$/, '.jpg')}`), m[1]);
  }
});

test('адрес статьи разбирается, шапка и сноски отделяются от текста', () => {
  assert.deepEqual(parseHash(href.book(books[0]!)), { page: 'article', id: books[0] });
  const a = splitArticle('---\ntitle: x\n---\n# Заголовок\nТекст [^1].\n\n[^1]: Источник.\n');
  assert.deepEqual(a.notes, [{ id: '1', text: 'Источник.' }]);
  assert.ok(!a.body.includes('title:') && !a.body.includes('# Заголовок') && !a.body.includes('Источник'));
});
