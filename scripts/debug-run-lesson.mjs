import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage();
const END = '.end:not(.retry-intro .end)';
async function runLesson(page) {
  let steps = 0;
  for (let guard = 0; guard < 80; guard++) {
    if (await page.locator(END).count()) { console.log('Found END at guard', guard); break; }
    await page.waitForSelector('.go, .end', { timeout: 10000 });
    if (await page.locator(END).count()) { console.log('Found END after wait at guard', guard); break; }
    if (await page.locator('.pairs-grid').count()) console.log('Pairs grid');
    if (await page.locator('.opt').count()) {
      console.log('Answering option at guard', guard);
      await page.locator('.opt').first().click();
      await page.locator('.go').click();
      await page.waitForSelector('.verdict');
    }
    console.log('Clicking go at guard', guard);
    await page.locator('.go').first().click();
    steps++;
  }
  return steps;
}

try {
  await page.goto('http://localhost:4318/elephantorina/#/lesson/slonovedenie/lsn%3Aslon-1-1', { waitUntil: 'load' });
  const s = await runLesson(page);
  console.log('Finished lsn:slon-1-1 in steps:', s);
} catch (e) {
  console.log('ERROR:', e);
  console.log('HTML:', await page.content());
}
await browser.close();
