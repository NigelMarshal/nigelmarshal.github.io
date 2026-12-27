import { test, expect } from '@playwright/test';
import { noMail } from '../tests/no-mail.js';

let errors, counted;
test.beforeEach(async ({ page }) => {
  errors = [];
  counted = []; // what GoatCounter would be told. It is answered here: this look is no visit, and a bad day over there is no fault of the site
  await noMail(page);
  await page.route(/goatcounter\.com/, route => {
    counted.push(new URL(route.request().url()).searchParams.get('p'));
    return route.fulfill({ status: 200 });
  });
  page.on('request', request => /google|doubleclick/.test(new URL(request.url()).hostname) && errors.push('Google, before a yes: ' + request.url())); // nobody says yes here
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', answer => answer.status() >= 400 && errors.push(answer.status() + ' ' + answer.url())); // a file that is gone
  page.on('requestfailed', request => errors.push('no answer: ' + request.url()));
});
test.afterEach(() => expect(errors).toEqual([]));

test('the card is there and turns over and back', async ({ page }) => {
  expect((await page.goto('/')).status()).toBe(200);
  const front = page.getByRole('link', { name: 'turn over', exact: true });
  const back = page.getByRole('link', { name: 'turn back' });
  await front.click();
  await expect(page.locator('#card.turned')).toBeVisible();
  await expect(back).toBeFocused(); // card.js did it, not the plain link
  await expect(page.locator('.bio')).toHaveText('I make frontend things by aggressively typing on my keyboard.', { timeout: 15_000 });
  await back.click();
  await expect(page.locator('#card.turned')).toHaveCount(0);
  await expect(front).toBeFocused();
});

test('the CV opens, as a replay and as a PDF', async ({ page, request }) => {
  await page.goto('/');
  const pdf = await request.get(await page.getByRole('link', { name: 'or the PDF' }).getAttribute('href'));
  expect(pdf.status()).toBe(200);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');
  await page.getByRole('link', { name: 'Watch my CV build' }).click();
  const cv = page.getByRole('dialog', { name: 'My CV' });
  await expect(cv.getByRole('status')).toHaveText('Done. That was a replay.', { timeout: 25_000 });
});

test('a visit is counted by GoatCounter, and Google is not asked', async ({ page }) => {
  await page.goto('/');
  await expect.poll(() => counted).toEqual(['/']);
  await page.waitForTimeout(3500); // Google's script would be asked for within 3 s
});

test('the address without www leads here', async ({ request }) => {
  const answer = await request.get('https://nigelmarshal.com/');
  expect(answer.status()).toBe(200);
  expect(answer.url()).toBe('https://www.nigelmarshal.com/');
});

test('the files that no page asks for are there', async ({ request }) => {
  // sw.js takes visitors of the old site to this one; share.png is the picture beside a shared link; sitemap.xml is for search engines
  for (const file of ['/sw.js', '/share.png', '/sitemap.xml']) expect((await request.get(file)).status(), file).toBe(200);
});
