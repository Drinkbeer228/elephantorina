import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE ERROR:', m.text()); });
page.on('response', r => { if (r.status() >= 400) console.log('HTTP ERROR:', r.status(), r.url()); });
try {
  await page.goto('http://localhost:4318/elephantorina/', { waitUntil: 'load' });
  console.log('URL:', page.url());
  await page.waitForTimeout(2000);
  console.log('Full body:', await page.evaluate(() => document.body.innerHTML));
} catch (e) {
  console.log('ERROR:', e);
}
await browser.close();
