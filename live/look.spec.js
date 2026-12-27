import { test, expect } from '@playwright/test';

let errors;
test.beforeEach(({ page }) => {
  errors = [];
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

test('the address without www leads here', async ({ request }) => {
  const answer = await request.get('https://nigelmarshal.com/');
  expect(answer.status()).toBe(200);
  expect(answer.url()).toBe('https://www.nigelmarshal.com/');
});

test('the files that no page asks for are there', async ({ request }) => {
  // sw.js takes visitors of the old site to this one; share.png is the picture beside a shared link
  for (const file of ['/sw.js', '/share.png']) expect((await request.get(file)).status(), file).toBe(200);
});
