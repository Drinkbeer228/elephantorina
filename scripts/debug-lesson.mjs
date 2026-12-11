import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', e => console.log('PAGE ERROR:', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE ERROR:', m.text()); });
try {
  await page.goto('http://localhost:4318/elephantorina/#/lesson/slonovedenie/lsn:slon-1-1', { waitUntil: 'load' });
  await page.waitForTimeout(3000);
  console.log('URL:', page.url());
  console.log('Buttons on page:', await page.locator('button').allTextContents());
  console.log('Checkbar .go count:', await page.locator('.go').count());
  console.log('End .end count:', await page.locator('.end').count());
  console.log('Main HTML:', await page.locator('main').innerHTML());
} catch (e) {
  console.log('ERROR:', e);
}
await browser.close();
