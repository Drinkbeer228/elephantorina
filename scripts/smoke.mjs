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
const ctx = await browser.newContext({ viewport: { width: 420, height: 860 } });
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
const ctx2 = await browser.newContext();
const p2 = await ctx2.newPage();
await p2.addInitScript(() => localStorage.setItem('elephantorina.progress.v2', JSON.stringify({ questions: { 'resp-vocal-01': { ok: false, n: 1, at: '2026-11-01T00:00:00Z' } }, topics: {} })));
await p2.goto(BASE);
await p2.waitForSelector('.course');
await p2.waitForFunction(() => JSON.parse(localStorage.getItem('slonolingo.progress.v1') || '{}').ex?.['ex:resp-vocal-01']);
ok(true, 'старый прогресс перенесён по таблице id');

ok(errors.length === 0, `ошибок в консоли: ${errors.length} ${errors.slice(0, 3).join(' | ')}`);
await browser.close();
console.log(fails.length ? `ПРОВАЛЕНО: ${fails.length}` : 'ВСЁ ПРОШЛО');
process.exit(fails.length ? 1 : 0);
