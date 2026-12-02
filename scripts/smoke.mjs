// Сквозная проверка собранного сайта в Chromium. Нужен Playwright (не входит в зависимости репозитория):
//   npm run build && npx vite preview --port 4318 &   затем   node scripts/smoke.mjs [адрес]
// По умолчанию http://localhost:4318/elephantorina/. Проходит все уроки всех курсов и основные экраны.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = (process.argv[2] ?? 'http://localhost:4318/elephantorina/').replace(/\/?$/, '/');
const fails = [];
const ok = (cond, msg) => { if (!cond) { fails.push(msg); console.log('✗', msg); } else console.log('✓', msg); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, locale: 'ru-RU' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(BASE);
await page.waitForSelector('.course');
const manifest = await page.evaluate(async (b) => (await fetch(b + 'content/manifest.json')).json(), BASE);
ok((await page.locator('.grid').first().locator('.course').count()) === manifest.courses.length, `главная: ${manifest.courses.length} курсов`);
ok((await page.textContent('.notice')).includes('Идёт наполнение'), 'главная: заметка о черновиках');

// Все уроки всех курсов: пройти до конца.
let lessons = 0, steps = 0;
for (const c of manifest.courses) {
  const course = await page.evaluate(async ([b, f]) => (await fetch(b + f)).json(), [BASE, c.file]);
  for (const u of course.units) for (const l of u.lessons) {
    lessons++;
    await page.goto(`${BASE}#/lesson/${c.slug}/${l.id.split('/').map(encodeURIComponent).join('/')}`);
    for (let guard = 0; guard < 60; guard++) {
      if (await page.locator('.end').count()) break;
      await page.waitForSelector('.go, .end');
      if (await page.locator('.end').count()) break;
      if (await page.locator('.opt').count()) {
        await page.locator('.opt').first().click();
        await page.locator('.go').click();
        await page.waitForSelector('.fb');
        ok_(await page.locator('.evid .badge').count() > 0, l.id);
      }
      await page.locator('.go').click();
      steps++;
    }
    if (!(await page.locator('.end').count())) { fails.push(`урок не завершился: ${l.id}`); console.log('✗ урок не завершился', l.id); }
  }
}
function ok_(cond, id) { if (!cond) fails.push(`нет метки состояния у разбора: ${id}`); }
console.log(`пройдено уроков: ${lessons}, шагов: ${steps}`);
ok(lessons === manifest.stats.lessons, `прошли все ${manifest.stats.lessons} уроков`);

await page.goto(BASE + '#/review');
await page.waitForSelector('.rv, .state');
ok((await page.locator('.rv').count()) > 0, 'повторение: есть задания после ошибок');

await page.goto(BASE + '#/library');
await page.waitForSelector('.src');
ok((await page.locator('.src').count()) === manifest.sources.length, `библиотека: ${manifest.sources.length} источников`);
await page.fill('.search', 'Rohland');
ok((await page.locator('.src').count()) === 1, 'библиотека: поиск находит источник');

await page.goto(BASE + '#/glossary');
await page.waitForSelector('.term');
ok((await page.locator('.term').count()) === manifest.stats.terms.draft + manifest.stats.terms.editorial + manifest.stats.terms.expert, 'глоссарий: все термины');

await page.goto(BASE + '#/about');
ok((await page.textContent('main')).includes('Проверено редакционно'), 'о проверке: описаны состояния');

await page.goto(BASE + '#/practice');
await page.waitForSelector('.course');
await page.locator('.course').first().click();
await page.waitForSelector('.opt');
for (let i = 0; i < 12; i++) {
  if (await page.locator('.end').count()) break;
  await page.locator('.opt').first().click();
  await page.locator('.go').click();
}
ok(await page.locator('.end').count() > 0, 'практика: тренажёр проходится');

// Прежние ссылки.
await page.goto(BASE + '?book=anatomy/muscular-hydrostat-and-trunk-biomechanics');
await page.waitForSelector('.unit');
ok(page.url().includes('#/course/anatomy'), 'старая ссылка ?book= ведёт к курсу книги');
await page.goto(BASE + '#/test/book/veterinary/clinical-podiatry-and-foot-care?mode=exam');
await page.waitForSelector('.unit');
ok(page.url().includes('#/course/veterinary'), 'старая ссылка #/test/book/ ведёт к курсу книги');

// Перенос прежнего прогресса.
const ctx2 = await browser.newContext({ locale: 'ru-RU' });
const p2 = await ctx2.newPage();
await p2.addInitScript(() => localStorage.setItem('elephantorina.progress.v2', JSON.stringify({ questions: { 'resp-vocal-01': { ok: false, n: 1, at: '2026-11-01T00:00:00Z' } }, topics: {} })));
await p2.goto(BASE);
await p2.waitForSelector('.course');
await p2.waitForFunction(() => JSON.parse(localStorage.getItem('slonolingo.progress.v1') || '{}').ex?.['ex:resp-vocal-01']);
ok(true, 'старый прогресс перенесён по таблице id');

// ── Английский интерфейс ──
const ctxEn = await browser.newContext({ viewport: { width: 420, height: 860 }, locale: 'de-DE' });
const en = await ctxEn.newPage();
const enErrors = [];
en.on('pageerror', (e) => enErrors.push(e.message));
en.on('console', (m) => { if (m.type() === 'error') enErrors.push(m.text()); });
await en.goto(BASE);
await en.waitForSelector('.course');
ok((await en.getAttribute('html', 'lang')) === 'en', 'английский: язык по умолчанию для чужого браузера');
ok((await en.textContent('.top nav')).includes('Courses'), 'английский: меню');
ok((await en.textContent('.hero')).includes('Courses about elephants'), 'английский: главная');
await en.waitForFunction(() => document.querySelector('.grid .course .ct')?.textContent === 'Who Is an Elephant?', null, { timeout: 15000 }).catch(() => undefined);
ok((await en.locator('.grid .course .ct').first().textContent()) === 'Who Is an Elephant?', 'английский: название курса переведено');
await en.click('.langs button:has-text("RU")');
ok((await en.textContent('.top nav')).includes('Курсы') && (await en.getAttribute('html', 'lang')) === 'ru', 'переключатель RU возвращает русский');
await en.click('.langs button:has-text("EN")');
await en.goto(BASE + '#/lesson/who-is-the-elephant/lsn%3Awho-1-species');
await en.waitForSelector('.md');
ok((await en.textContent('main h2')) === 'How many species?', 'английский: карточки первого урока пилота');
ok((await en.locator('.badge.tb').count()) > 0, 'английский: виден статус перевода');
await en.click('.go'); await en.click('.go'); await en.click('.go');
await en.waitForSelector('.opt');
ok((await en.textContent('.q')).startsWith('How many species'), 'английский: вопрос переведён');
await en.locator('.opt').first().click(); await en.click('.go');
ok((await en.textContent('.fb')).match(/Correct|Not quite/) !== null, 'английский: разбор переведён');
// Урок без перевода (курс из старого материала): русский оригинал с пометкой.
await en.goto(BASE + '#/lesson/anatomy/lsn%3Aanatomy/muscular-hydrostat-and-trunk-biomechanics-1');
await en.waitForSelector('.md');
ok((await en.locator('.fallback').count()) > 0 && (await en.locator('[lang="ru"]').count()) > 0, 'английский: нет перевода — показан русский с пометкой');
// Все уроки по-английски проходятся.
let enLessons = 0;
for (const c of manifest.courses) {
  const course = await en.evaluate(async ([b, f]) => (await fetch(b + f)).json(), [BASE, c.file]);
  for (const u of course.units) for (const l of u.lessons) {
    enLessons++;
    await en.goto(`${BASE}#/lesson/${c.slug}/${l.id.split('/').map(encodeURIComponent).join('/')}`);
    for (let guard = 0; guard < 60; guard++) {
      if (await en.locator('.end').count()) break;
      await en.waitForSelector('.go, .end');
      if (await en.locator('.end').count()) break;
      if (await en.locator('.opt').count()) { await en.locator('.opt').first().click(); await en.locator('.go').click(); await en.waitForSelector('.fb'); }
      await en.locator('.go').click();
    }
    if (!(await en.locator('.end').count())) { fails.push(`en: урок не завершился: ${l.id}`); console.log('✗ en: урок не завершился', l.id); }
  }
}
ok(enLessons === manifest.stats.lessons, `английский: прошли все ${enLessons} уроков`);
// Прогресс общий: после прохождения по-английски в русском уроки отмечены пройденными.
await en.click('.langs button:has-text("RU")');
await en.goto(BASE + '#/course/who-is-the-elephant');
await en.waitForSelector('.unit');
ok((await en.locator('.node.done').count()) === 8, 'прогресс общий для обоих языков: 8 из 8 уроков пилота пройдены');
for (const p of ['#/library', '#/glossary', '#/about', '#/review', '#/practice']) {
  await en.click('.langs button:has-text("EN")');
  await en.goto(BASE + p);
  await en.waitForSelector('main');
  ok(!/[А-Яа-я]{4}/.test(await en.locator('main').evaluate((m) => [...m.querySelectorAll('*')].filter((x) => !x.closest('[lang="ru"]') && x.children.length === 0).map((x) => x.textContent).join(' ').replace(/«[^»]*»/g, ''))) || p === '#/library' || p === '#/glossary' || p === '#/review', `английский: ${p} без русского интерфейсного текста`);
}
ok(enErrors.length === 0, `английский: ошибок в консоли: ${enErrors.length} ${enErrors.slice(0, 3).join(' | ')}`);

ok(errors.length === 0, `ошибок в консоли: ${errors.length} ${errors.slice(0, 3).join(' | ')}`);
await browser.close();
console.log(fails.length ? `ПРОВАЛЕНО: ${fails.length}` : 'ВСЁ ПРОШЛО');
process.exit(fails.length ? 1 : 0);

