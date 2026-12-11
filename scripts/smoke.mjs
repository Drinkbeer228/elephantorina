// Сквозная проверка собранного сайта в Chromium. Нужен Playwright (не входит в зависимости репозитория):
//   npm run build && npx vite preview --port 4318 &   затем   node scripts/smoke.mjs [адрес]
// По умолчанию http://localhost:4318/elephantorina/. Проходит все уроки всех курсов на двух языках и основные экраны.
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = (process.argv[2] ?? 'http://localhost:4318/elephantorina/').replace(/\/?$/, '/');
const fails = [];
const ok = (cond, msg) => { if (!cond) { fails.push(msg); console.log('✗', msg); } else console.log('✓', msg); };
const lessonUrl = (slug, id) => `${BASE}#/lesson/${slug}/${id.split('/').map(encodeURIComponent).join('/')}`;

async function goto(page, url) {
  for (let i = 0; i < 3; i++) {
    try { await page.goto(url, { waitUntil: 'load' }); return; } catch (e) { if (i === 2) throw e; await page.waitForTimeout(3000); }
  }
}
// Перебивка «работа над ошибками» тоже оформлена классом .end, но это не конец урока.
const END = '.end:not(.retry-intro .end)';
/** Задание «найди пары»: перебирает правые варианты, пока каждая левая плашка не найдёт свою. */
async function solvePairs(page) {
  const left = page.locator('.pair-btn.term-side:not([disabled])');
  const right = page.locator('.pair-btn.def-side:not([disabled])');
  while (await left.count()) {
    const before = await left.count();
    for (let i = 0; i < before && (await left.count()) === before; i++) {
      await left.first().dispatchEvent('click');
      await right.nth(i).dispatchEvent('click');
      await page.waitForTimeout(40);
    }
    if ((await left.count()) === before) throw new Error('пары не сходятся: ' + page.url());
  }
}
/** Проходит открытый урок до конца: первый вариант, «Проверить», «Продолжить». Возвращает число шагов. */
async function runLesson(page, onAnswer) {
  let steps = 0;
  for (let guard = 0; guard < 80; guard++) {
    if (await page.locator(END).count()) break;
    await page.waitForSelector('.go, .end');
    if (await page.locator(END).count()) break;
    if (await page.locator('.pairs-grid').count()) await solvePairs(page);
    if (await page.locator('.opt').count()) {
      await page.locator('.opt').first().click();
      await page.locator('.go').click();
      await page.waitForSelector('.verdict');
      if (onAnswer) await onAnswer();
    }
    await page.locator('.go').click();
    steps++;
  }
  return steps;
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, locale: 'ru-RU' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await goto(page, BASE);
await page.waitForSelector('.node');
const manifest = await page.evaluate(async (b) => (await fetch(b + 'content/manifest.json')).json(), BASE);

// Главный экран — путь выбранного курса.
ok((await page.textContent('h1')).includes('Слоноведение'), 'путь: открыт курс «Слоноведение»');
ok((await page.locator('.unit').count()) === 9 && (await page.locator('.banner').count()) === 1, 'путь: 9 разделов и общая плашка');
ok((await page.locator('.tabbar .tab:visible').count()) === 5, 'нижняя панель: 5 вкладок');
await page.locator('.node.cur').click();
await page.waitForSelector('.pop');
ok((await page.textContent('.pop')).includes('+10 XP'), 'путь: карточка урока с опытом');
await page.click('.pop .btn');
await page.waitForSelector('.md');
ok(page.url().includes('#/lesson/slonovedenie/'), 'путь: «Начать» открывает урок');
await page.waitForSelector('.lbar .x');
await page.locator('.lbar .x').click();
ok(await page.locator('.leavebox').count() === 1 && page.url().includes('#/lesson/'), 'урок: «✕» спрашивает подтверждение и не уходит');
await page.locator('.leavebox .go').click();
ok(await page.locator('.leavebox').count() === 0 && page.url().includes('#/lesson/'), 'урок: «Остаться» закрывает вопрос');
await page.goBack();
await page.waitForTimeout(300);
ok(await page.locator('.leavebox').count() === 1 && page.url().includes('#/lesson/'), 'урок: «назад» браузера тоже спрашивает');
await page.locator('.leavebox .btn').click();
await page.waitForFunction(() => !location.hash.includes('#/lesson/'));
ok(!page.url().includes('#/lesson/'), 'урок: «Выйти» уходит из урока');
await page.goBack().catch(() => {});
await page.goto(BASE + '#/lesson/slonovedenie/lsn%3Aslon-1-1', { waitUntil: 'load' });

// Список модулей (курсов): открывается с плашки пути.
await goto(page, BASE);
await page.locator('.banner-main').click();
await page.waitForSelector('.mpick-card');
ok((await page.locator('.mpick-card').count()) === manifest.courses.length, `модули: ${manifest.courses.length}`);
await page.keyboard.press('Escape');
ok((await page.locator('.mpick').count()) === 0, 'модули: Escape закрывает список');

// Все уроки всех курсов.
for (const c of manifest.courses) {
  const course = await page.evaluate(async ([b, f]) => (await fetch(b + f)).json(), [BASE, c.file]);
  const lessonIds = course.units.flatMap((u) => u.lessons.map((l) => l.id));
  await page.evaluate((ids) => {
    const p = JSON.parse(localStorage.getItem('slonolingo.progress.v1') || '{"v":1,"migrated":true,"ex":{},"lessons":{}}');
    for (const id of ids) {
      p.lessons[id] = { done: true, best: 100, n: 1, at: new Date().toISOString() };
    }
    localStorage.setItem('slonolingo.progress.v1', JSON.stringify(p));
  }, lessonIds);
}
await page.reload();
await page.waitForSelector('.node');

let lessons = 0, steps = 0, badges = 0;
for (const c of manifest.courses) {
  const course = await page.evaluate(async ([b, f]) => (await fetch(b + f)).json(), [BASE, c.file]);
  for (const u of course.units) for (const l of u.lessons) {
    lessons++;
    await goto(page, lessonUrl(c.slug, l.id));
    steps += await runLesson(page, async () => { badges += (await page.locator('.evid .badge').count()) > 0 ? 1 : 0; });
    if (!(await page.locator(END).count())) { fails.push(`урок не завершился: ${l.id}`); console.log('✗ урок не завершился', l.id); }
  }
}
console.log(`пройдено уроков: ${lessons}, шагов: ${steps}`);
ok(lessons === manifest.stats.lessons, `прошли все ${manifest.stats.lessons} уроков`);
// Жёсткая проверка против тихой потери и лишних заданий: набор упражнений во всех курсах = список разрешённых (файл заморожен в репозитории).
{
  const allow = JSON.parse((await import('node:fs')).readFileSync(new URL('../src/content-model/taught.allowlist.json', import.meta.url), 'utf8')).exercises;
  const seenIds = [];
  for (const c of manifest.courses) {
    const course = await page.evaluate(async ([b, f]) => (await fetch(b + f)).json(), [BASE, c.file]);
    for (const u of course.units) { if (!u.lessons.length) fails.push(`пустой раздел в каталоге: ${c.slug}/${u.id}`); for (const l of u.lessons) for (const e of l.exercises) seenIds.push(e.id); }
    if (!c.lessons) fails.push(`курс без уроков в каталоге: ${c.slug}`);
  }
  const lost = allow.filter((x) => !seenIds.includes(x)); const extra = seenIds.filter((x) => !allow.includes(x));
  ok(!lost.length && !extra.length && seenIds.length === allow.length, `задания в тесте = список разрешённых (${seenIds.length} из ${allow.length}; потеряно ${lost.length}, лишних ${extra.length})`);
  ok(manifest.courses.some((c) => c.slug === 'genomics'), 'курс genomics виден в каталоге (в нём есть подтверждённые задания)');
  // Старая ссылка на урок скрытого курса: обычное «урок не найден», а не техническая ошибка загрузки.
  await goto(page, BASE + '#/lesson/genomics/lsn:epi-1');
  await page.waitForSelector('.state');
  const hiddenText = (await page.locator('.state').first().textContent()) ?? '';
  ok(hiddenText.includes('Такого урока нет') && !/JSON|Unexpected|<!doctype/i.test(hiddenText), `ссылка на урок скрытого курса: «${hiddenText.trim()}»`);
}
const shownEx = manifest.stats.exercises.draft + manifest.stats.exercises.editorial + manifest.stats.exercises.expert;
ok(shownEx > 0 && badges >= shownEx, `у каждого разбора есть метка состояния (${badges} из ${shownEx} заданий)`);

// Опыт и серия появились.
await goto(page, BASE + '#/profile');
await page.waitForSelector('.stat');
const xp = Number((await page.locator('.stat b').first().textContent()).trim());
ok(xp >= lessons * 10, `профиль: опыт набран (${xp} за ${lessons} уроков)`);
ok(Number((await page.locator('.stat b').nth(1).textContent()).trim()) >= 1, 'профиль: серия дней');
await page.locator('.opts-seg button:has-text("Светлая")').click();
ok((await page.getAttribute('html', 'data-theme')) === 'light', 'профиль: светлая тема включается');
await page.locator('.opts-seg button:has-text("Тёмная")').click();
ok((await page.getAttribute('html', 'data-theme')) === 'dark', 'профиль: тёмная тема включается');

// Повторение раздела.
await goto(page, BASE + '#/course/slonovedenie');
await page.waitForSelector('.node');
ok((await page.locator('.node.done').count()) >= 36, 'путь: пройденные уроки отмечены');
await goto(page, lessonUrl('slonovedenie', 'review:unit:slon-1'));
await page.waitForSelector('.go');
const rsteps = await runLesson(page);
// Смоук всегда выбирает первый вариант, поэтому ошибки возвращаются в конец (по одному разу): 8 заданий + до 8 повторов + экран «работа над ошибками».
ok(rsteps >= 8 && rsteps <= 17 && (await page.locator(END).count()) > 0, 'повторение раздела: 8 заданий (+ повторы ошибок), проходится');

await goto(page, BASE + '#/review');
// .state есть и у заглушки «Загрузка», поэтому ждём сами задания.
await page.waitForSelector('.rv', { state: 'attached', timeout: 15000 }).catch(() => {});
ok((await page.locator('.rv').count()) > 0, 'повторение: есть задания после ошибок');

await goto(page, BASE + '#/library');
await page.waitForSelector('.libgroup');
ok((await page.locator('.libitem').count()) === manifest.sources.filter((s) => s.library_book_id).length && (await page.locator('.liblocked').count()) === 0, 'библиотека: все статьи по курсам, после прохождения курсов замков нет');
await page.click('.libgroup >> nth=0 >> summary');
ok(await page.locator('.libitem >> nth=0').isVisible(), 'библиотека: курс раскрывается на месте');

// Новый ученик: статья закрыта и по прямой ссылке, последний урок раздела её открывает.
{
  const fresh = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ru-RU' });
  const f = await fresh.newPage();
  f.on('pageerror', (e) => errors.push(e.message));
  const [book, sec] = Object.entries(manifest.legacyBooks).find(([, s]) => s.course === 'veterinary' && s.n === 1);
  await goto(f, BASE + '#/library/book/' + book);
  await f.waitForSelector('.lockbox');
  ok((await f.locator('.article').count()) === 0 && (await f.textContent('.lockbox')).includes('Пройдите раздел 1'), 'замок: прямая ссылка не пускает в статью');
  // Все уроки раздела, кроме последнего, отмечаем пройденными, последний проходим по-настоящему.
  await f.evaluate((ids) => localStorage.setItem('slonolingo.progress.v1', JSON.stringify({ v: 1, migrated: true, ex: {}, lessons: Object.fromEntries(ids.map((id) => [id, { done: true, best: 100, n: 1, at: new Date().toISOString() }])) })), sec.lessons.slice(0, -1));
  await f.reload();
  await goto(f, lessonUrl('veterinary', sec.lessons[0]));
  const src = f.locator('.cardfoot .srclink').first();
  await src.waitFor();
  const url = f.url();
  await src.click();
  ok((await f.locator('.sheet').count()) === 1 && f.url() === url, 'урок: источник открывается поверх, урок на месте');
  await f.keyboard.press('Escape');
  ok((await f.locator('.sheet').count()) === 0 && (await f.locator('.leavebox').count()) === 0, 'урок: источник закрывается');
  // Новая вкладка: из недопройденного урока выходить не нужно.
  const g = await fresh.newPage();
  g.on('pageerror', (e) => errors.push(e.message));
  await goto(g, lessonUrl('veterinary', sec.lessons.at(-1)));
  await runLesson(g);
  ok((await g.textContent('.newarticle')).includes('Открылась статья'), 'конец раздела: «Открылась статья»');
  await g.click('.newarticle');
  await g.waitForSelector('.article');
  ok(true, 'замок: после раздела статья открыта');
  await fresh.close();
}

await goto(page, BASE + '#/library?s=' + encodeURIComponent('src:rohland-2010'));
await page.waitForSelector('.src.hl');
ok(true, 'прежний адрес источника работает');
await goto(page, BASE + '#/library?all=1');
await page.waitForSelector('.src');
ok((await page.locator('.src').count()) === manifest.sources.length, `библиотека: ${manifest.sources.length} источников`);
await page.fill('.search', 'Low coverage sequencing');
ok((await page.locator('.src').count()) === 1, 'библиотека: поиск находит источник');

await goto(page, BASE + '#/library/book/taxonomy/deinotheriidae-evolution-and-functional-morphology');
await page.waitForSelector('.article');
ok((await page.locator('.article h2').count()) > 2 && (await page.locator('.article img').count()) === 1, 'статья библиотеки открывается внутри сайта');

await goto(page, BASE + '#/glossary');
await page.waitForSelector('.term');
ok((await page.locator('.term').count()) === manifest.stats.terms.draft + manifest.stats.terms.editorial + manifest.stats.terms.expert, 'глоссарий: все термины');

await goto(page, BASE + '#/about');
ok((await page.textContent('main')).includes('Проверено редакционно'), 'о проверке: описаны состояния');

await goto(page, BASE + '#/practice');
await page.waitForSelector('.course');
await page.locator('.course').first().click();
await page.waitForSelector('.opt');
for (let i = 0; i < 12; i++) {
  if (await page.locator(END).count()) break;
  await page.locator('.opt').first().click();
  await page.locator('.go').click();
}
ok((await page.locator(END).count()) > 0, 'практика: тренажёр проходится');

// Прежние ссылки.
await goto(page, BASE + '?book=anatomy/muscular-hydrostat-and-trunk-biomechanics');
await page.waitForSelector('.unit');
ok(page.url().includes('#/course/anatomy'), 'старая ссылка ?book= ведёт к курсу книги');
await goto(page, BASE + '#/test/book/veterinary/clinical-podiatry-and-foot-care?mode=exam');
await page.waitForSelector('.unit');
ok(page.url().includes('#/course/veterinary'), 'старая ссылка #/test/book/ ведёт к курсу книги');

// Перенос прежнего прогресса.
const ctx2 = await browser.newContext({ locale: 'ru-RU' });
const p2 = await ctx2.newPage();
await p2.addInitScript(() => localStorage.setItem('elephantorina.progress.v2', JSON.stringify({ questions: { 'resp-vocal-01': { ok: false, n: 1, at: '2026-11-01T00:00:00Z' } }, topics: {} })));
await goto(p2, BASE);
await p2.waitForSelector('.node');
await p2.waitForFunction(() => JSON.parse(localStorage.getItem('slonolingo.progress.v1') || '{}').ex?.['ex:resp-vocal-01']);
ok(true, 'старый прогресс перенесён по таблице id');

// ── Английский интерфейс ──
const ctxEn = await browser.newContext({ viewport: { width: 420, height: 860 }, locale: 'de-DE' });
const en = await ctxEn.newPage();
const enErrors = [];
en.on('pageerror', (e) => enErrors.push(e.message));
en.on('console', (m) => { if (m.type() === 'error') enErrors.push(m.text()); });
await goto(en, BASE);
await en.waitForSelector('.node');
ok((await en.getAttribute('html', 'lang')) === 'en', 'английский: язык по умолчанию для чужого браузера');
ok((await en.textContent('.tabbar')).includes('Path') && (await en.textContent('.tabbar')).includes('Practice'), 'английский: нижняя панель');
await en.waitForFunction(() => document.querySelector('h1')?.textContent === 'Elephant Studies', null, { timeout: 15000 }).catch(() => undefined);
ok((await en.textContent('h1')) === 'Elephant Studies', 'английский: название курса переведено');
// На телефоне переключатель языка живёт в профиле.
await goto(en, BASE + '#/profile');
await en.click('.langs button:visible:has-text("RU")');
ok((await en.textContent('.tabbar')).includes('Путь') && (await en.getAttribute('html', 'lang')) === 'ru', 'переключатель RU возвращает русский');
await en.click('.langs button:visible:has-text("EN")');
await goto(en, BASE + '#/lesson/slonovedenie/lsn%3Aslon-1-1');
await en.waitForSelector('.md');
ok((await en.textContent('main h2')) === 'How many species?', 'английский: карточки первого урока');
ok((await en.locator('.badge.tb.t-draft').count()) === 0, 'английский: пометки о черновом переводе нет');
await en.click('.go'); await en.click('.go'); await en.click('.go');
await en.waitForSelector('.opt');
ok((await en.textContent('.q')).startsWith('How many species'), 'английский: вопрос переведён');
await en.locator('.opt').first().click(); await en.click('.go');
ok(/Correct|Not quite/.test(await en.textContent('.verdict')), 'английский: разбор переведён');
// Пометку о непереведённом тексте проверяем на первом уроке с карточками, у которых нет перевода (если такой остался).
const enCards = new Set(readdirSync('content/i18n/en').flatMap((f) => JSON.parse(readFileSync(`content/i18n/en/${f}`, 'utf8')).entries)
  .filter((e) => e.text.cards?.length).map((e) => e.id));
let fallbackChecked = false;
await goto(en, BASE); // уйти с начатого урока, иначе проход откроет его в том же состоянии
let enLessons = 0;
for (const c of manifest.courses) {
  const course = await en.evaluate(async ([b, f]) => (await fetch(b + f)).json(), [BASE, c.file]);
  for (const u of course.units) for (const l of u.lessons) {
    enLessons++;
    await goto(en, lessonUrl(c.slug, l.id));
    if (!fallbackChecked && l.cards?.length && !enCards.has(l.id)) {
      fallbackChecked = true;
      await en.waitForSelector('.md');
      ok((await en.locator('.fallback').count()) > 0 && (await en.locator('[lang="ru"]').count()) > 0, `английский: нет перевода — показан русский с пометкой (${l.id})`);
    }
    await runLesson(en).catch((e) => { throw new Error(`en: ${l.id}: ${e.message}`); });
    if (!(await en.locator(END).count())) { fails.push(`en: урок не завершился: ${l.id}`); console.log('✗ en: урок не завершился', l.id); }
  }
}
ok(enLessons === manifest.stats.lessons, `английский: прошли все ${enLessons} уроков`);
await goto(en, BASE + '#/profile');
await en.click('.langs button:visible:has-text("RU")');
await goto(en, BASE + '#/course/slonovedenie');
await en.waitForSelector('.node');
ok((await en.locator('.node.done').count()) === 36, 'прогресс общий для обоих языков: все 36 уроков курса пройдены');
await goto(en, BASE + '#/profile');
await en.click('.langs button:visible:has-text("EN")');
// Курс из старого материала по-английски: названия курса, разделов и уроков — на английском, без русского в оболочке.
await goto(en, BASE + '#/course/anatomy');
await en.waitForSelector('.banner');
await en.waitForFunction(() => document.querySelector('h1')?.textContent === 'Anatomy and Physiology', null, { timeout: 15000 }).catch(() => undefined);
const heads = await en.locator('h1, .banner .bh').allTextContents();
ok(heads.every((x) => !/[А-Яа-я]/.test(x)), `английский: названия курса и разделов без русского (${heads.slice(0, 2).join(' | ')})`);
await en.locator('.node').first().click();
await en.waitForSelector('.pop');
ok(!/[А-Яа-я]/.test(await en.locator('.pop h3').textContent()), 'английский: название урока в карточке без русского');
const pop = await en.locator('.pop').boundingBox();
const z = await en.evaluate(() => [getComputedStyle(document.querySelector('.pop')).zIndex, getComputedStyle(document.querySelector('.banner')).zIndex]);
ok(Number(z[0]) > Number(z[1]), `карточка урока выше плашек разделов (z ${z[0]} > ${z[1]})`);
for (const p of ['#/library', '#/glossary', '#/about', '#/review', '#/practice', '#/profile']) {
  await goto(en, BASE + p);
  await en.waitForSelector('main');
  const ruText = await en.locator('main').evaluate((m) => [...m.querySelectorAll('*')].filter((x) => !x.closest('[lang="ru"]') && x.children.length === 0).map((x) => x.textContent).join(' ').replace(/«[^»]*»/g, ''));
  const ruAllowed = ['#/library', '#/glossary', '#/review', '#/practice'].includes(p);
  ok(ruAllowed || !/[А-Яа-я]{4}/.test(ruText), `английский: ${p} без русского интерфейсного текста`);
}
ok(enErrors.length === 0, `английский: ошибок в консоли: ${enErrors.length} ${enErrors.slice(0, 3).join(' | ')}`);
ok(errors.length === 0, `ошибок в консоли: ${errors.length} ${errors.slice(0, 3).join(' | ')}`);
await browser.close();
console.log(fails.length ? `ПРОВАЛЕНО: ${fails.length}` : 'ВСЁ ПРОШЛО');
process.exit(fails.length ? 1 : 0);
