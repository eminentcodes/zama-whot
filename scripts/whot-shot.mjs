import { inBrowser } from './browser-kit.mjs';

await inBrowser(async (browser, origin) => {
  for (const [name, width, height] of [['phone', 390, 844], ['desktop', 1440, 900]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const issues = [];
    page.on('console', message => { if (message.type() === 'error' || message.type() === 'warning') issues.push(`${message.type()}: ${message.text()}`); });
    page.on('pageerror', error => issues.push(`pageerror: ${error.message}`));
    await page.goto(`${origin}/arena?game=whot`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-whot-world]');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `artifacts/whot-${name}.png` });
    console.log(name, issues);
    if (name === 'phone') {
      await page.goto(`${origin}/arena`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('h1');
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      await page.screenshot({ path: 'artifacts/lobby-phone.png' });
    }
    await page.close();
  }
});
