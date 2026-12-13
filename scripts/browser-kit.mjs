import { once } from 'node:events';
import { createServer } from 'node:http';
import next from 'next';
import { chromium } from 'playwright-core';

async function preview() {
  if (process.env.ARCADE_ORIGIN) {
    const url = new URL(process.env.ARCADE_ORIGIN);
    if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) throw new Error('Browser checks run against a local arcade only.');
    return { origin: url.origin, close() {} };
  }
  const app = next({ dev: false, dir: process.cwd(), hostname: '127.0.0.1' });
  await app.prepare();
  const server = createServer(app.getRequestHandler());
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    async close() { await new Promise(resolve => server.close(resolve)); await app.close(); },
  };
}

export async function inBrowser(work) {
  const site = await preview();
  let browser;
  try {
    browser = await chromium.launch({
      channel: process.env.BROWSER_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : 'chrome'),
      headless: true,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
    return await work(browser, site.origin);
  } finally { try { await browser?.close(); } finally { await site.close(); } }
}
