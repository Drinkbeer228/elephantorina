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
function buildAnswerMap(course, ov) {
  const map = new Map();
  const add = (prompt, opt) => {
    if (!prompt || !opt) return;
    const k = prompt.trim();
    if (!map.has(k)) map.set(k, new Set());
    map.get(k).add(opt.trim());
  };
  for (const u of course.units) {
    for (const l of u.lessons) {
      for (const e of l.exercises) {
        if (e.type === 'single_choice') {
          add(e.prompt, e.options[e.correct_index]);
          const ovEx = ov?.exercises?.[e.id]?.text;
          if (ovEx?.prompt && ovEx.options?.length === e.options.length) add(ovEx.prompt, ovEx.options[e.correct_index]);
        } else if (e.type === 'case_decision') {
          const cOpt = e.options.find((o) => o.correct);
          if (cOpt) add(e.situation, cOpt.text);
          const ovEx = ov?.exercises?.[e.id]?.text;
          const cIdx = e.options.findIndex((o) => o.correct);
          if (ovEx?.situation && ovEx.options?.length === e.options.length && cIdx >= 0) add(ovEx.situation, ovEx.options[cIdx]?.text);
        }
      }
      for (const tm of l.terms) {
        add(`Что означает «${tm.term}»?`, tm.definition);
        add(`What does “${tm.term}” mean?`, tm.definition);
        const ovTm = ov?.terms?.[tm.id]?.text;
        if (ovTm?.term && ovTm?.definition) add(`What does “${ovTm.term}” mean?`, ovTm.definition);
      }
    }
  }
  return map;
}
/** Проходит открытый урок до конца: при наличии answers выбирает верный вариант (иначе первый), «Проверить», «Продолжить». Возвращает число шагов. */
async function runLesson(page, onAnswer, answers) {
  let steps = 0;
  for (let guard = 0; guard < 80; guard++) {
    if (await page.locator(END).count()) break;
    await page.waitForSelector('.go, .end');
    if (await page.locator(END).count()) break;
    if (await page.locator('.pairs-grid').count()) await solvePairs(page);
    if (await page.locator('.opt').count()) {
      let clicked = false;
      if (answers) {
        const promptLoc = page.locator('.q, .case-text').first();
        const q = (await promptLoc.count()) ? ((await promptLoc.textContent()) ?? '').trim() : '';
        const want = answers.get(q);
        if (want) {
          const txts = await page.locator('.opt .opt-txt').allTextContents();
          const idx = txts.findIndex((t) => want.has(t.trim()));
          if (idx >= 0) { await page.locator('.opt').nth(idx).click({ force: true }); clicked = true; }
        }
      }
      if (!clicked) await page.locator('.opt').first().click({ force: true });
      await page.locator('.go:not([disabled])').waitFor({ state: 'visible', timeout: 5000 });
      await page.locator('.go:not([disabled])').click({ force: true });
      await page.waitForSelector('.verdict');
      if (onAnswer) await onAnswer();
    }
    await page.locator('.go:not([disabled])').waitFor({ state: 'visible', timeout: 5000 });
    await page.locator('.go:not([disabled])').click({ force: true });
    steps++;
  }
  return steps;
}

/** Закрывает приветственное окно «Термин дня» (MotdModal), если оно открыто в текущей сессии. */
async function dismissMotd(page, timeout = 2500) {
  const modal = page.locator('[data-testid="motd-modal"]');
  const appeared = await modal.waitFor({ state: 'visible', timeout }).then(() => true).catch(() => false);
  if (!appeared) return false;
  await page.locator('[data-testid="motd-cta"]').click();
  await modal.waitFor({ state: 'hidden', timeout: 3000 });
  return true;
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 420, height: 860 }, locale: 'ru-RU', reducedMotion: 'reduce' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await goto(page, BASE);
await page.waitForSelector('.node');
// Приветственное окно со случайным термином открывается один раз за сессию.
const motdShown = await page.locator('[data-testid="motd-modal"]').waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false);
if (motdShown) {
  await page.waitForSelector('.motd-term-name', { timeout: 5000 });
  const termName = ((await page.locator('.motd-term-name').textContent()) ?? '').trim();
  ok(termName.length > 0, `приветствие (MOTD): показан термин «${termName}»`);
  await page.locator('[data-testid="motd-cta"]').click();
  await page.locator('[data-testid="motd-modal"]').waitFor({ state: 'hidden', timeout: 3000 });
  ok((await page.locator('[data-testid="motd-modal"]').count()) === 0, 'приветствие (MOTD): закрывается по кнопке');
} else {
  ok(false, 'приветствие (MOTD): не открылось при первом визите');
}
const manifest = await page.evaluate(async (b) => (await fetch(b + 'content/manifest.json')).json(), BASE);
const slonCourseMeta = manifest.courses.find((c) => c.slug === 'slonovedenie');

// Главный экран — путь выбранного курса (один активный раздел-биом на экране).
ok((await page.textContent('h1')).includes('Слоноведение'), 'путь: открыт курс «Слоноведение»');
ok(
  (await page.locator('[data-testid="biome-block-view"]').count()) === 1 &&
  (await page.locator('.unit').count()) === 1 &&
  (await page.locator('.banner').count()) === 1,
  'путь: активный раздел-биом и общая плашка раздела',
);
ok((await page.locator('.tabbar .tab:visible').count()) === 3, 'нижняя панель: 3 вкладки');
await page.locator('.node.cur').click();
await page.waitForSelector('.pop');
const popHeading = ((await page.locator('.pop h3').textContent()) ?? '').trim();
const popSub = ((await page.locator('.pop .sub').textContent()) ?? '').trim();
ok(popHeading.length > 0 && popSub.includes('Урок') && (await page.locator('.pop .btn').count()) === 1, 'путь: карточка урока с заголовком, номером и кнопкой старта');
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

// Навигатор курсов и разделов (ModulePicker): открывается с плашки пути.
await goto(page, BASE);
await page.waitForSelector('.banner-main');
ok((await page.locator('[data-testid="motd-modal"]').count()) === 0, 'приветствие (MOTD): повторно в той же сессии не открывается');
await page.locator('.banner-main').click();
await page.waitForSelector('[data-testid="courses-picker"]');
ok((await page.locator('[data-testid^="courses-dot-"]').count()) === manifest.courses.length, `модули: ${manifest.courses.length} курса в переключателе`);
ok((await page.locator('.mpick-unit-row').count()) === slonCourseMeta.units, `модули: ${slonCourseMeta.units} разделов в «Слоноведении»`);
await page.locator('[data-testid="courses-next"]').click();
ok((await page.locator('[data-testid="courses-picker"]').getAttribute('data-course-slug')) !== 'slonovedenie', 'модули: стрелка переключает курс');
await page.keyboard.press('Escape');
ok((await page.locator('.mpick').count()) === 0, 'модули: Escape закрывает список');

// Все уроки всех курсов.
let lessons = 0, steps = 0, verdicts = 0;
for (const c of manifest.courses) {
  const course = await page.evaluate(async ([b, f]) => (await fetch(b + f)).json(), [BASE, c.file]);
  const answers = buildAnswerMap(course);
  for (const u of course.units) for (const l of u.lessons) {
    lessons++;
    await goto(page, lessonUrl(c.slug, l.id));
    steps += await runLesson(page, async () => { verdicts += (await page.locator('.verdict-rich').count()) > 0 ? 1 : 0; }, answers);
    if (!(await page.locator(END).count())) { fails.push(`урок не завершился: ${l.id}`); console.log('✗ урок не завершился', l.id); }
  }
}
console.log(`пройдено уроков: ${lessons}, шагов: ${steps}`);
ok(lessons === manifest.stats.lessons, `прошли все ${manifest.stats.lessons} уроков`);
// Жёсткая проверка против тихой потери и лишних заданий: задания опубликованных курсов входят в allowlist и совпадают с id-map.shown.
{
  const allow = JSON.parse((await import('node:fs')).readFileSync(new URL('../src/content-model/taught.allowlist.json', import.meta.url), 'utf8')).exercises;
  const idMap = await page.evaluate(async (b) => (await fetch(b + 'content/id-map.json')).json(), BASE);
  const seenIds = [];
  for (const c of manifest.courses) {
    const course = await page.evaluate(async ([b, f]) => (await fetch(b + f)).json(), [BASE, c.file]);
    for (const u of course.units) { if (!u.lessons.length) fails.push(`пустой раздел в каталоге: ${c.slug}/${u.id}`); for (const l of u.lessons) for (const e of l.exercises) seenIds.push(e.id); }
    if (!c.lessons) fails.push(`курс без уроков в каталоге: ${c.slug}`);
  }
  const extra = seenIds.filter((x) => !allow.includes(x));
  ok(!extra.length && seenIds.length === idMap.shown.length, `задания в тесте ⊆ разрешённых и совпадают с shown (${seenIds.length} из ${allow.length}; лишних ${extra.length})`);
  ok(!manifest.courses.some((c) => c.slug === 'genomics'), 'черновой курс genomics скрыт из каталога');
  // Старая ссылка на урок скрытого курса: обычное «урок не найден», а не техническая ошибка загрузки.
  await goto(page, BASE + '#/lesson/genomics/lsn:epi-1');
  await page.waitForSelector('.state');
  const hiddenText = (await page.locator('.state').first().textContent()) ?? '';
  ok(hiddenText.includes('Такого урока нет') && !/JSON|Unexpected|<!doctype/i.test(hiddenText), `ссылка на урок скрытого курса: «${hiddenText.trim()}»`);
}
const shownEx = manifest.stats.exercises.draft + manifest.stats.exercises.editorial + manifest.stats.exercises.expert;
ok(shownEx > 0 && verdicts >= shownEx, `у каждого задания показан разбор ответа (${verdicts} из ${shownEx} заданий)`);

// Настройки: звук, приветствие, сводка прогресса, офлайн-статус и «Что нового».
await goto(page, BASE + '#/settings');
await page.waitForSelector('.settings-card');
ok((await page.locator('[data-testid="settings-changelog"]').count()) === 1, 'настройки: раздел «Что нового» на месте');
ok((await page.locator('[data-testid="settings-offline-row"]').count()) === 1, 'настройки: строка офлайн-режима на месте');
await page.waitForSelector('[data-testid="settings-course-prog-slonovedenie"]');
const slonProgText = ((await page.locator('[data-testid="settings-course-prog-slonovedenie"]').textContent()) ?? '').trim();
ok(slonProgText.includes(`${slonCourseMeta.lessons} / ${slonCourseMeta.lessons}`), `настройки: прогресс «Слоноведения» отражён полностью (${slonProgText})`);
await page.locator('[data-sound-toggle="off"]').click();
ok((await page.locator('[data-sound-toggle="off"]').getAttribute('aria-pressed')) === 'true', 'настройки: переключение звука работает');
await page.locator('[data-sound-toggle="on"]').click();
await page.locator('[data-testid="settings-motd-off"]').click();
ok((await page.locator('[data-testid="settings-motd-off"]').getAttribute('aria-pressed')) === 'true', 'настройки: переключение приветствия работает');
await page.locator('[data-testid="settings-motd-on"]').click();
await goto(page, BASE + '#/profile');
await page.waitForSelector('.settings-card');
ok((await page.locator('[data-testid="settings-changelog"]').count()) === 1, 'настройки: прежний адрес #/profile тоже открывает настройки');

// Повторение раздела и отметка пройденных уроков на активном разделе пути.
await goto(page, BASE + '#/course/slonovedenie');
await page.waitForSelector('.node');
const activeDoneNodes = await page.locator('.node.done').count();
const totalDoneInStore = await page.evaluate(() => {
  const p = JSON.parse(localStorage.getItem('slonolingo.progress.v1') || '{}');
  return Object.values(p.lessons || {}).filter((x) => x && x.done).length;
});
ok(activeDoneNodes >= 6 && totalDoneInStore === manifest.stats.lessons, `путь: пройденные уроки отмечены (в активном разделе ${activeDoneNodes}, всего ${totalDoneInStore})`);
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
const expectedLibItems = manifest.sources.filter((s) => Boolean(s.library_book_id)).length;
ok((await page.locator('.libitem').count()) === expectedLibItems && (await page.locator('.liblocked').count()) === 0, 'библиотека: все опубликованные статьи открыты сразу без замков');
await page.click('.libgroup >> nth=0 >> summary');
ok(await page.locator('.libitem >> nth=0').isVisible(), 'библиотека: аккордеон раскрывается на месте');

// Новый ученик: статьи библиотеки открыты сразу без замка; панель материала в уроке и шторка источника в глоссарии открываются поверх и закрываются.
{
  const fresh = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ru-RU', reducedMotion: 'reduce' });
  const f = await fresh.newPage();
  f.on('pageerror', (e) => errors.push(e.message));
  const sampleBook = Object.keys(manifest.legacyBooks)[0] ?? manifest.sources.find((s) => s.library_book_id)?.library_book_id;
  if (sampleBook) {
    await goto(f, BASE + '#/library/book/' + sampleBook);
    await f.waitForSelector('.article');
    ok((await f.locator('.lockbox').count()) === 0 && (await f.locator('.article').count()) === 1, 'открытый доступ: прямая ссылка сразу открывает статью без замка');
  }
  await goto(f, lessonUrl('slonovedenie', manifest.courses.find((c) => c.slug === 'slonovedenie').lesson_ids[0]));
  await f.waitForSelector('.go');
  while (!(await f.locator('.peekbtn').count())) {
    await f.locator('.go:not([disabled])').click({ force: true });
    await f.waitForSelector('.go');
  }
  const lessonHref = f.url();
  await f.locator('.peekbtn').click();
  await f.waitForSelector('.notes-pane');
  ok((await f.locator('.notes-pane').count()) === 1 && f.url() === lessonHref, 'урок: панель теории открывается поверх, урок на месте');
  await f.locator('.notes-close').click();
  ok((await f.locator('.notes-pane').count()) === 0 && (await f.locator('.leavebox').count()) === 0, 'урок: панель теории закрывается без выхода');

  await goto(f, BASE + '#/glossary');
  const src = f.locator('.term-sources .srclink').first();
  await src.waitFor();
  const glosUrl = f.url();
  await src.click();
  await f.waitForSelector('.sheet');
  ok((await f.locator('.sheet').count()) === 1 && f.url() === glosUrl, 'глоссарий: источник открывается поверх в шторке');
  await f.keyboard.press('Escape');
  ok((await f.locator('.sheet').count()) === 0, 'глоссарий: шторка источника закрывается по Escape');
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
await page.waitForSelector('[data-testid="about-sources"]');
ok((await page.textContent('main')).includes('Об источниках') && (await page.locator('[data-testid="about-sources"]').count()) === 1, 'об источниках: сводка на месте');

// Прежние ссылки без ошибок открывают приложение (для скрытых книг — перенаправление на главную пути).
await goto(page, BASE + '?book=anatomy/muscular-hydrostat-and-trunk-biomechanics');
await page.waitForSelector('.unit');
ok(page.url().includes('#/'), 'старая ссылка ?book= корректно перенаправляет на путь');
await goto(page, BASE + '#/test/book/veterinary/clinical-podiatry-and-foot-care?mode=exam');
await page.waitForSelector('.unit');
ok(page.url().includes('#/'), 'старая ссылка #/test/book/ корректно перенаправляет на путь');

// Перенос прежнего прогресса и полный сброс без воскрешения старых данных.
{
  const ctx2 = await browser.newContext({ locale: 'ru-RU' });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', (e) => errors.push(e.message));
  await goto(p2, BASE);
  await p2.waitForSelector('.node');
  await dismissMotd(p2);
  await p2.evaluate(() => {
    localStorage.removeItem('slonolingo.progress.v1');
    localStorage.setItem('elephantorina.progress.v2', JSON.stringify({ questions: { 'resp-vocal-01': { ok: false, n: 1, at: '2026-11-01T00:00:00Z' } }, topics: {} }));
    localStorage.setItem('elephantorina.trainers.v1', JSON.stringify({ 'ethogram-body-signals': { score: 80, at: '2026-11-20T12:00:00Z' } }));
  });
  await p2.reload({ waitUntil: 'load' });
  await p2.waitForSelector('.node');
  await p2.waitForFunction(() => {
    const p = JSON.parse(localStorage.getItem('slonolingo.progress.v1') || '{}');
    return Boolean(p.ex?.['ex:resp-vocal-01'] && p.trainers?.['ethogram-body-signals']?.score === 80);
  });
  ok(true, 'старый прогресс перенесён по таблице id (progress.v2 + trainers.v1)');

  await goto(p2, BASE + '#/settings');
  await p2.waitForSelector('.settings-danger-row button.danger');
  await p2.locator('.settings-danger-row button.danger').click();
  await p2.waitForSelector('.sheet button.danger');
  await p2.locator('.sheet button.danger').click();
  await p2.waitForSelector('.sheet', { state: 'detached' });

  const afterReset = await p2.evaluate(() => ({
    current: JSON.parse(localStorage.getItem('slonolingo.progress.v1') || '{}'),
    legacyProgress: localStorage.getItem('elephantorina.progress.v2'),
    legacyTrainers: localStorage.getItem('elephantorina.trainers.v1'),
  }));
  ok(
    Object.keys(afterReset.current.lessons || {}).length === 0 &&
    Object.keys(afterReset.current.ex || {}).length === 0 &&
    afterReset.legacyProgress === null &&
    afterReset.legacyTrainers === null,
    'сброс прогресса: очищает текущий прогресс и удаляет elephantorina.progress.v2 и elephantorina.trainers.v1',
  );

  // Даже после перезагрузки миграция не воскрешает сброшенное.
  await p2.reload({ waitUntil: 'load' });
  await p2.waitForSelector('.settings-card');
  const afterReload = await p2.evaluate(() => JSON.parse(localStorage.getItem('slonolingo.progress.v1') || '{}'));
  ok(
    Object.keys(afterReload.lessons || {}).length === 0 &&
    Object.keys(afterReload.ex || {}).length === 0 &&
    !afterReload.trainers,
    'сброс прогресса: после перезагрузки старые данные не воскресают',
  );
  await ctx2.close();
}

// ── Английский интерфейс ──
const ctxEn = await browser.newContext({ viewport: { width: 420, height: 860 }, locale: 'de-DE', reducedMotion: 'reduce' });
const en = await ctxEn.newPage();
const enErrors = [];
en.on('pageerror', (e) => enErrors.push(e.message));
en.on('console', (m) => { if (m.type() === 'error') enErrors.push(m.text()); });
await goto(en, BASE);
await en.waitForSelector('.node');
await dismissMotd(en);
ok((await en.getAttribute('html', 'lang')) === 'en', 'английский: язык по умолчанию для чужого браузера');
ok((await en.textContent('.tabbar')).includes('Path') && (await en.textContent('.tabbar')).includes('Library'), 'английский: нижняя панель');
await en.waitForFunction(() => document.querySelector('h1')?.textContent === 'Elephant Studies', null, { timeout: 15000 }).catch(() => undefined);
ok((await en.textContent('h1')) === 'Elephant Studies', 'английский: название курса переведено');
// На телефоне переключатель языка живёт в настройках.
await goto(en, BASE + '#/settings');
await en.click('.langs button:visible:has-text("RU")');
ok((await en.textContent('.tabbar')).includes('Путь') && (await en.getAttribute('html', 'lang')) === 'ru', 'переключатель RU возвращает русский');
await en.click('.langs button:visible:has-text("EN")');
await goto(en, BASE + '#/lesson/slonovedenie/lsn%3Aslon-1-1');
await en.waitForSelector('.md');
ok((await en.textContent('main h1')) === 'How many species?', 'английский: карточки первого урока');
ok((await en.locator('.badge.tb.t-draft').count()) === 0, 'английский: пометки о черновом переводе нет');
while (!(await en.locator('.opt').count())) await en.click('.go');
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
  const ov = await en.evaluate(async ([b, slug]) => fetch(b + 'content/i18n/en/courses/' + slug + '.json').then((r) => (r.ok ? r.json() : null)).catch(() => null), [BASE, c.slug]);
  const answers = buildAnswerMap(course, ov);
  for (const u of course.units) for (const l of u.lessons) {
    enLessons++;
    await goto(en, lessonUrl(c.slug, l.id));
    if (!fallbackChecked && l.cards?.length && !enCards.has(l.id)) {
      fallbackChecked = true;
      await en.waitForSelector('.md');
      ok((await en.locator('.fallback').count()) > 0 && (await en.locator('[lang="ru"]').count()) > 0, `английский: нет перевода — показан русский с пометкой (${l.id})`);
    }
    await runLesson(en, undefined, answers).catch((e) => { throw new Error(`en: ${l.id}: ${e.message}`); });
    if (!(await en.locator(END).count())) { fails.push(`en: урок не завершился: ${l.id}`); console.log('✗ en: урок не завершился', l.id); }
  }
}
ok(enLessons === manifest.stats.lessons, `английский: прошли все ${enLessons} уроков`);
await goto(en, BASE + '#/settings');
await en.click('.langs button:visible:has-text("RU")');
await en.waitForSelector('[data-testid="settings-course-prog-slonovedenie"]');
const slonLessons = slonCourseMeta.lessons;
const sharedProgText = ((await en.locator('[data-testid="settings-course-prog-slonovedenie"]').textContent()) ?? '').trim();
await goto(en, BASE + '#/course/slonovedenie');
await en.waitForSelector('.node');
const activeUnitNodesEn = await en.locator('.node:not(.review)').count();
const activeUnitDoneEn = await en.locator('.node.done:not(.review)').count();
ok(
  sharedProgText.includes(`${slonLessons} / ${slonLessons}`) && activeUnitNodesEn > 0 && activeUnitDoneEn === activeUnitNodesEn,
  `прогресс общий для обоих языков: все ${slonLessons} уроков курса пройдены (${sharedProgText})`,
);
await goto(en, BASE + '#/settings');
await en.click('.langs button:visible:has-text("EN")');
// Второй курс по-английски: названия курса, разделов и уроков — на английском, без русского в оболочке.
await goto(en, BASE + '#/course/veterinary');
await en.waitForSelector('.banner');
await en.waitForFunction(() => document.querySelector('h1')?.textContent === 'Veterinary Medicine and Pathology', null, { timeout: 15000 }).catch(() => undefined);
const heads = await en.locator('h1, .banner .bh').allTextContents();
ok(heads.every((x) => !/[А-Яа-я]/.test(x)), `английский: названия курса и разделов без русского (${heads.slice(0, 2).join(' | ')})`);
await en.locator('.node').first().click();
await en.waitForSelector('.pop');
ok(!/[А-Яа-я]/.test(await en.locator('.pop h3').textContent()), 'английский: название урока в карточке без русского');
const z = await en.evaluate(() => [getComputedStyle(document.querySelector('.pop')).zIndex, getComputedStyle(document.querySelector('.banner')).zIndex]);
const parseZ = (v) => (v === 'auto' ? 0 : Number(v));
ok(parseZ(z[0]) > parseZ(z[1]), `карточка урока выше плашек разделов (z ${z[0]} > ${z[1]})`);
for (const p of ['#/library', '#/glossary', '#/about', '#/review', '#/settings']) {
  await goto(en, BASE + p);
  await en.waitForSelector('main');
  const ruText = await en.locator('main').evaluate((m) => [...m.querySelectorAll('*')].filter((x) => !x.closest('[lang="ru"]') && x.children.length === 0).map((x) => x.textContent).join(' ').replace(/«[^»]*»/g, ''));
  const ruAllowed = ['#/library', '#/glossary', '#/review'].includes(p);
  ok(ruAllowed || !/[А-Яа-я]{4}/.test(ruText), `английский: ${p} без русского интерфейсного текста`);
}
// Подпись гравюры в EN-режиме должна быть переведена на английский и совпадать в alt, figcaption и лайтбоксе.
await goto(en, lessonUrl('slonovedenie', 'lsn:slon-2-6'));
await en.waitForSelector('[data-testid="cardpic-trigger"]');
const enCap = ((await en.locator('.cardpics figcaption').first().textContent()) ?? '').trim();
const enAlt = ((await en.locator('.cardpics img').first().getAttribute('alt')) ?? '').trim();
ok(enCap.length > 0 && enCap === enAlt && !/[А-Яа-яЁё]/.test(enCap), `английский: подпись гравюры локализована (${enCap})`);
await en.locator('[data-testid="cardpic-trigger"]').first().click();
await en.waitForSelector('[data-testid="image-lightbox"][role="dialog"][aria-modal="true"]');
const lbEnCap = ((await en.locator('[data-testid="image-lightbox-caption"]').textContent()) ?? '').trim();
ok(lbEnCap === enCap && !/[А-Яа-яЁё]/.test(lbEnCap), `английский: лайтбокс показывает локализованную подпись (${lbEnCap})`);
await en.keyboard.press('Escape');
await en.waitForSelector('[data-testid="image-lightbox"]', { state: 'detached' });

// ── Проверка переполнения, 404, console.error и лайтбокса на 390×844 и 1440×900 ──
const keyRoutes = [
  { hash: '#/', waitFor: '.node' },
  { hash: '#/library', waitFor: 'main' },
  { hash: '#/review', waitFor: 'main' },
  { hash: '#/settings', waitFor: 'main' },
  { hash: '#/lesson/slonovedenie/lsn%3Aslon-2-6', waitFor: '[data-testid="cardpic-trigger"]' },
];
for (const vp of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
  const tag = `${vp.width}×${vp.height}`;
  const vpCtx = await browser.newContext({ viewport: vp, locale: 'ru-RU', reducedMotion: 'reduce' });
  const vpPage = await vpCtx.newPage();
  const vpErrors = [];
  const vp404 = [];
  vpPage.on('pageerror', (e) => vpErrors.push(e.message));
  vpPage.on('console', (m) => { if (m.type() === 'error') vpErrors.push(m.text()); });
  vpPage.on('response', (res) => { if (res.status() === 404) vp404.push(res.url()); });

  for (const route of keyRoutes) {
    await goto(vpPage, BASE + route.hash);
    await vpPage.waitForSelector(route.waitFor, { timeout: 15000 });
    if (route.hash === '#/') await dismissMotd(vpPage);
    await vpPage.waitForTimeout(120);
    const overflow = await vpPage.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }));
    ok(
      overflow.scrollW <= overflow.innerW,
      `${tag} ${route.hash}: нет горизонтального переполнения (${overflow.scrollW} <= ${overflow.innerW})`,
    );

    if (route.hash.includes('lsn%3Aslon-2-6')) {
      const trigger = vpPage.locator('[data-testid="cardpic-trigger"]').first();
      await trigger.click();
      const dialog = vpPage.locator('[data-testid="image-lightbox"][role="dialog"][aria-modal="true"]');
      await dialog.waitFor({ state: 'visible', timeout: 5000 });
      const lbState = await vpPage.evaluate(() => {
        const img = document.querySelector('.lightbox-img');
        const cap = document.querySelector('[data-testid="image-lightbox-caption"]');
        return {
          complete: Boolean(img && img.complete && img.naturalWidth > 0),
          captionLen: (cap?.textContent ?? '').trim().length,
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        };
      });
      ok(
        lbState.complete && lbState.captionLen > 0 && lbState.scrollW <= lbState.innerW,
        `${tag}: лайтбокс гравюры открылся без переполнения и с загруженным изображением`,
      );
      await vpPage.keyboard.press('Escape');
      await dialog.waitFor({ state: 'detached', timeout: 5000 });
      const focusRestored = await vpPage.evaluate(() =>
        Boolean(document.activeElement?.matches('[data-testid="cardpic-trigger"]')),
      );
      ok(focusRestored, `${tag}: после закрытия лайтбокса по Escape фокус вернулся на кнопку гравюры`);
    }
  }
  ok(vp404.length === 0, `${tag}: нет 404 ответов (${vp404.length} ${vp404.slice(0, 3).join(' | ')})`);
  ok(vpErrors.length === 0, `${tag}: нет console.error/pageerror (${vpErrors.length} ${vpErrors.slice(0, 3).join(' | ')})`);
  await vpCtx.close();
}

ok(enErrors.length === 0, `английский: ошибок в консоли: ${enErrors.length} ${enErrors.slice(0, 3).join(' | ')}`);
ok(errors.length === 0, `ошибок в консоли: ${errors.length} ${errors.slice(0, 3).join(' | ')}`);
await browser.close();
console.log(fails.length ? `ПРОВАЛЕНО: ${fails.length}` : 'ВСЁ ПРОШЛО');
process.exit(fails.length ? 1 : 0);
