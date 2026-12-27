import { test, expect } from '@playwright/test';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { noMail } from './no-mail.js';

const OTHER_CACHE = 'cache of another project';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

// A browser that has the old site and its service worker, and a server whose files can be switched.
async function keepOldSite(playwright, browserName, testInfo) {
  // The real old site, as it was online.
  const oldSite = testInfo.outputPath('old-site');
  mkdirSync(oldSite);
  execSync(`git archive origin/gh-pages | tar -x -C "${oldSite}"`);

  const served = { pages: oldSite, helper: oldSite };
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost');
    const file = join(pathname === '/sw.js' ? served.helper : served.pages, pathname.endsWith('/') ? pathname + 'index.html' : pathname);
    try {
      const body = readFileSync(file);
      response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise(done => server.listen(0, done));
  // The old site starts its service worker on https or on the name localhost, not on 127.0.0.1.
  const address = `http://localhost:${server.address().port}/`;

  const openBrowser = async () => {
    const browser = await playwright[browserName].launchPersistentContext(testInfo.outputPath('profile'));
    await browser.route(/google/, route => route.abort());
    await noMail(browser);
    return browser;
  };

  await test.step('the old site moves into the browser', async () => {
    const browser = await openBrowser();
    const page = await browser.newPage();
    await page.goto(address);
    await expect.poll(async () => (await kept(page)).caches.length).toBe(2);
    // From the second visit on, the service worker answers instead of the server.
    await page.goto(address);
    expect((await kept(page)).workers).toBe(1);
    await page.evaluate(name => caches.open(name), OTHER_CACHE);
    await browser.close();
  });

  return { address, openBrowser, served, close: () => server.close() };
}

const kept = page =>
  page.evaluate(async () => ({
    workers: (await navigator.serviceWorker.getRegistrations()).length,
    caches: await caches.keys(),
  }));

test('a browser that kept the old site gets the new one', async ({ playwright, browserName }, testInfo) => {
  const { address, openBrowser, served, close } = await keepOldSite(playwright, browserName, testInfo);
  served.pages = served.helper = 'dist';

  await test.step('the next visit ends on the new site, with nothing left of the old one', async () => {
    const browser = await openBrowser();
    const page = await browser.newPage();
    await page.goto(address + '?utm_source=cv#about');
    await expect(page.getByRole('link', { name: 'My CV' })).toBeVisible({ timeout: 15_000 });
    // Tries again when the reload by sw.js gets in between.
    await expect(async () => {
      expect(await kept(page)).toEqual({ workers: 0, caches: [OTHER_CACHE] });
    }).toPass({ timeout: 15_000 });
    await browser.close();
  });

  close();
});

test('the page does not reload for ever while the old one is still served', async ({ playwright, browserName }, testInfo) => {
  const { address, openBrowser, served, close } = await keepOldSite(playwright, browserName, testInfo);
  served.helper = 'dist';

  const browser = await openBrowser();
  const page = await browser.newPage();
  let loads = 0;
  page.on('framenavigated', () => loads++);
  await page.goto(address);
  // The new service worker ran: the caches are gone.
  await expect.poll(async () => (await kept(page)).caches, { timeout: 15_000 }).toEqual([OTHER_CACHE]);
  await page.waitForTimeout(3000);
  expect(loads).toBeLessThan(3);
  await browser.close();

  close();
});
