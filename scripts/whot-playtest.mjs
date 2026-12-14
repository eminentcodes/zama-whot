import { inBrowser } from './browser-kit.mjs';

await inBrowser(async (browser, origin) => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const issues = [];
  const calls = [];
  page.on('request', request => { if (request.url().includes('sponsor-guest')) calls.push(request.method()); });
  page.on('console', message => { if (message.type() === 'error') issues.push(`console: ${message.text()}`); });
  page.on('pageerror', error => issues.push(`pageerror: ${error.message}`));

  await page.goto(`${origin}/table`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[aria-label="Set up a table"]');
  const cta = page.getByRole('button', { name: /Practice now/ });
  const hit = await cta.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return { rect: { x: rect.x, y: rect.y, w: rect.width, h: rect.height }, top: top?.outerHTML.slice(0, 180), pointer: getComputedStyle(element).pointerEvents };
  });
  console.log('cta', hit);
  await cta.evaluate(element => element.click());
  await page.waitForSelector('[data-hand-card]');
  await page.waitForTimeout(2600);

  const cards = page.locator('[data-hand-card]');
  const count = await cards.count();
  let played = false;
  for (let index = 0; index < count; ++index) {
    await cards.nth(index).click();
    await page.waitForTimeout(140);
    const play = page.getByRole('button', { name: /^Play / });
    if (await play.count() && await play.first().isEnabled()) {
      await play.first().click();
      played = true;
      break;
    }
  }

  await page.waitForTimeout(2600);
  const status = await page.locator('.turn-copy').textContent();
  const hand = await page.locator('[data-hand-card]').count();
  await page.screenshot({ path: 'artifacts/whot-playtest.png' });

  await page.getByRole('button', { name: 'Connect', exact: true }).evaluate(element => element.click());
  await page.waitForSelector('dialog[open]');
  await page.getByRole('button', { name: /Create a Sepolia guest wallet/ }).evaluate(element => element.click());
  await page.waitForTimeout(15000);
  const guest = await page.locator('dialog[open] [role="status"]').textContent();
  const header = await page.getByRole('button', { name: /0x|Connect/, exact: false }).last().textContent();
  const direct = await page.evaluate(async () => {
    try {
      const response = await fetch('/api/sponsor-guest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address: '0x0000000000000000000000000000000000000001' }) });
      return { status: response.status, body: await response.json() };
    } catch (error) { return { error: error.name }; }
  });
  await page.screenshot({ path: 'artifacts/whot-guest.png' });
  console.log(JSON.stringify({ played, status, hand, guest, header, calls, direct, issues }));
  await page.close();
});
