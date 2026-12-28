import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { answerWithMadeUpCv, CV } from './made-up-cv.js';
import { noMail } from './no-mail.js';

const HOME = 'https://www.nigelmarshal.com/'; // the page asks for Google and GoatCounter only at its real address
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.pdf': 'application/pdf' };

// What the test does not answer fails, so nothing reaches Google or GoatCounter: Chromium looks up no name, the others are sent to a proxy that is not there.
test.use({
  launchOptions: [
    ({ browserName }, use) =>
      use(browserName === 'chromium' ? { args: ['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost'] } : { proxy: { server: 'http://127.0.0.1:9' } }),
    { scope: 'worker' },
  ],
});

// Stands in for Google's script: takes the queue of the page, sets the two cookies and sends each event.
function standIn() {
  const ID = 'G-4SG0CCLV8Q';
  const send = (name, fields) => {
    if (window['ga-disable-' + ID]) return;
    for (const cookie of ['_ga', '_ga_4SG0CCLV8Q']) document.cookie = cookie + '=1;path=/;domain=.nigelmarshal.com';
    fetch('https://www.google-analytics.com/g/collect?' + new URLSearchParams({ event: name, ...fields }), { mode: 'no-cors' });
  };
  const take = ([command, name, fields = {}]) => {
    if (command === 'config') send('page_view');
    if (command === 'event') send(name, fields);
  };
  window.dataLayer.forEach(take);
  window.dataLayer.push = take;
}

let errors, asked, google, goat;
test.beforeEach(async ({ context }) => {
  errors = [];
  asked = []; // every address the page asked for
  google = { blocked: false };
  goat = { blocked: false };
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    asked.push(url);
    if (['www.nigelmarshal.com', 'localhost'].includes(url.hostname)) {
      const path = url.pathname === '/' ? '/index.html' : url.pathname;
      return route.fulfill({ contentType: TYPES[extname(path)] ?? 'application/octet-stream', body: readFileSync(join('dist', path)) });
    }
    if (goat.blocked && /goatcounter/.test(url.hostname)) return route.abort('blockedbyclient');
    if (!/google/.test(url.hostname)) return route.fulfill({ contentType: 'text/html', body: 'there' });
    if (google.blocked) return route.abort('blockedbyclient');
    return route.fulfill({ contentType: 'text/javascript', body: url.pathname === '/gtag/js' ? `(${standIn})()` : '' });
  });
  await answerWithMadeUpCv(context);
  await noMail(context);
});
test.afterEach(() => expect(errors).toEqual([]));

const toGoogle = () => asked.filter(url => /google/.test(url.hostname)).map(String);
const events = name =>
  asked
    .filter(url => url.pathname === '/g/collect')
    .map(url => Object.fromEntries(url.searchParams))
    .filter(({ event }) => !name || event === name);
const names = () => events().map(({ event }) => event);
// What GoatCounter is told, each time all of it. 153 is its number for a browser that a program drives.
const toGoat = () => asked.filter(url => /goatcounter/.test(url.hostname)).map(url => Object.fromEntries(url.searchParams));
const toGoatNames = () => toGoat().map(({ p }) => p);
const googleCookies = async context => (await context.cookies()).map(({ name }) => name).filter(name => name.startsWith('_g'));

const open = async context => {
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(HOME);
  return page;
};
const answer = async (page, word) => {
  await page.getByRole('button', { name: 'cookies?' }).click();
  await page.getByRole('button', { name: word, exact: true }).click();
  await expect(page.getByRole('region', { name: 'Cookies' })).toBeHidden();
};
const saidYesBefore = context => context.addInitScript(() => localStorage.setItem('cookies-answer', JSON.stringify({ yes: true, at: Date.now(), text: 2 })));
// The browser of a test never hides a page, so the page is told that it is hidden.
const hide = page =>
  page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  });
const longEnough = page => page.waitForTimeout(3500); // Google's script is asked for within 3 s

const goatButton = page => page.getByRole('button', { name: /with GoatCounter/ });
const unfoldAll = async page => {
  await page.getByRole('button', { name: 'cookies?' }).click();
  await page.getByRole('button', { name: 'what exactly?' }).click();
};
const comesBack = page => page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));

test('GoatCounter, no answer: one page view, then the main clicks, by name only', async ({ context }) => {
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(HOME + '?who=me', { referer: 'https://example.com/from?who=me' });
  const width = await page.evaluate(() => String(screen.width));
  await page.waitForTimeout(700);
  expect(toGoat(), 'not while the card may still be landing').toEqual([]);
  await expect.poll(toGoat).toEqual([{ p: '/', r: expect.stringMatching(/^https:\/\/example\.com\/(from)?$/), s: width, b: '153' }]);
  expect(asked.find(url => /goatcounter/.test(url.hostname)).href).toMatch(/^https:\/\/nigelmarshal\.goatcounter\.com\/count\?/);

  await page.getByRole('button', { name: 'Make the cat type' }).click(); // not one of the main clicks
  await page.getByRole('button', { name: 'email' }).click();
  await page.getByRole('link', { name: 'write to me' }).click();
  for (const name of ['GitHub', 'LinkedIn']) {
    const [tab] = await Promise.all([context.waitForEvent('page'), page.getByRole('link', { name }).click()]);
    await tab.close();
  }
  await page.getByRole('link', { name: 'Watch my CV build' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByRole('link', { name: 'Download PDF' }).click();
  const clicks = ['email_open', 'email_write', 'profile_click_github', 'profile_click_linkedin', 'cv_watch', 'cv_download'];
  await expect.poll(() => toGoat().slice(1)).toEqual(clicks.map(p => ({ p, e: 'true', b: '153' })));
  expect(toGoogle()).toEqual([]);
  expect(await context.cookies()).toEqual([]);
});

for (const word of ['yes', 'no'])
  test(`GoatCounter, ${word}: it counts as before`, async ({ context }) => {
    const page = await open(context);
    await answer(page, word);
    await expect(page.getByRole('status').first()).toHaveText(/Google Analytics is (on|off)\./);
    await page.getByRole('button', { name: 'email' }).click();
    await expect.poll(toGoatNames).toEqual(['/', 'email_open']);
    await page.reload();
    await expect.poll(toGoatNames).toEqual(['/', 'email_open', '/']);
    if (word === 'yes') await expect.poll(names).toEqual(['page_view', 'cookies_yes', 'email_open', 'page_view']);
    else expect(toGoogle()).toEqual([]);
  });

test('GoatCounter refused with the keyboard, then undone', async ({ context }) => {
  const page = await open(context);
  const other = await open(context);
  await expect.poll(toGoatNames).toEqual(['/', '/']);
  await page.bringToFront();
  await unfoldAll(page);
  await expect(goatButton(page)).toHaveText('don’t count me with GoatCounter');
  await goatButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status').first()).toHaveText('GoatCounter does not count you in this browser.');
  await expect(goatButton(page)).toHaveText('count me with GoatCounter again');
  await expect(goatButton(page)).toBeFocused();

  await page.getByRole('button', { name: 'email' }).click();
  await expect(other.locator('#goat')).toHaveText('count me with GoatCounter again'); // a tab that was open already
  await other.getByRole('button', { name: 'email' }).click();
  await comesBack(other);
  await page.reload();
  await longEnough(page);
  await page.getByRole('button', { name: 'email' }).click();
  expect(toGoatNames(), 'refused').toEqual(['/', '/']);

  await unfoldAll(page);
  await expect(page.getByText('GoatCounter does not count you in this browser.')).toBeVisible();
  await goatButton(page).focus();
  await page.keyboard.press('Space');
  await expect.poll(toGoatNames, 'this page was not counted yet, the other tab was').toEqual(['/', '/', '/']);
  await page.getByRole('link', { name: 'write to me' }).click();
  await expect.poll(toGoatNames, 'the clicks before are not sent later').toEqual(['/', '/', '/', 'email_write']);
  await page.reload();
  await expect.poll(toGoatNames).toEqual(['/', '/', '/', 'email_write', '/']);
  expect(toGoogle()).toEqual([]);
});

test('GoatCounter refused in another tab, while this page was put away', async ({ context }) => {
  const page = await open(context);
  await expect.poll(toGoatNames).toEqual(['/']);
  // No storage event reaches a page in the same tab, as none reaches a page that is put away.
  await page.evaluate(() => localStorage.setItem('goatcounter-refused', '1'));
  await comesBack(page);
  await expect(page.locator('#goat')).toHaveText('count me with GoatCounter again');
  await page.getByRole('button', { name: 'email' }).click();
  await page.waitForTimeout(1000);
  expect(toGoatNames()).toEqual(['/']);
  await unfoldAll(page);
  await expect(goatButton(page)).toHaveText('count me with GoatCounter again');
});

test('GoatCounter: the button does what it says, also when another tab was faster', async ({ context }) => {
  const page = await open(context);
  await expect.poll(toGoatNames).toEqual(['/']);
  await unfoldAll(page);
  await page.evaluate(() => localStorage.setItem('goatcounter-refused', '1')); // this page has not heard of it
  await expect(goatButton(page)).toHaveText('don’t count me with GoatCounter');
  await goatButton(page).click();
  await expect(goatButton(page)).toHaveText('count me with GoatCounter again');
  expect(await page.evaluate(() => localStorage.getItem('goatcounter-refused'))).toBe('1');
});

for (const [what, leaveOrClick, told] of [
  ['who leaves', hide, ['/']],
  ['who presses email', page => page.getByRole('button', { name: 'email' }).click(), ['/', 'email_open']],
])
  test(`GoatCounter: ${what} while the page still loads is counted`, async ({ context }) => {
    const page = await context.newPage();
    await page.route(url => /\.(png|jpe?g|webp|avif)$/.test(url.pathname), () => {}); // a picture that never comes
    await page.goto(HOME, { waitUntil: 'domcontentloaded' });
    await longEnough(page);
    expect(toGoat(), 'not loaded yet').toEqual([]);
    await leaveOrClick(page);
    await expect.poll(toGoatNames).toEqual(told);
  });

test('GoatCounter blocked: everything on the card works', async ({ context }) => {
  goat.blocked = true;
  const page = await open(context);
  await expect.poll(toGoatNames).toEqual(['/']);
  await page.getByRole('button', { name: 'email' }).click();
  await expect(page.getByRole('link', { name: 'write to me' })).toBeVisible();
  await answer(page, 'yes');
  await expect.poll(names, 'Google counts all the same').toEqual(['page_view', 'cookies_yes']);
  await page.getByRole('link', { name: 'Watch my CV build' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('button', { name: 'Back to the card' })).toBeVisible();
});

test('GoatCounter without localStorage: a refusal holds for this page', async ({ context }) => {
  await context.addInitScript(() => Object.defineProperty(window, 'localStorage', { get: () => { throw new DOMException('not here', 'SecurityError'); } }));
  const page = await open(context);
  await expect.poll(toGoatNames).toEqual(['/']);
  await unfoldAll(page);
  await goatButton(page).click();
  await expect(page.locator('#goat-now')).toHaveText('GoatCounter does not count you until you leave this page.');
  await comesBack(page);
  await page.getByRole('button', { name: 'email' }).click();
  await page.waitForTimeout(1000);
  expect(toGoatNames(), 'refused').toEqual(['/']);

  await goatButton(page).click();
  await page.getByRole('link', { name: 'write to me' }).click();
  await expect.poll(toGoatNames, 'undone').toEqual(['/', 'email_write']);
  await page.reload();
  await expect.poll(toGoatNames).toEqual(['/', 'email_write', '/']);
});

test('GoatCounter: a page in a tab behind is counted once it is seen, a local copy never', async ({ context }) => {
  const page = await context.newPage();
  await page.goto('http://localhost/');
  await page.getByRole('button', { name: 'email' }).click();
  await longEnough(page);
  expect(toGoat(), 'local copy').toEqual([]);

  await context.addInitScript(() => Object.defineProperty(document, 'hidden', { value: true, configurable: true }));
  await page.goto(HOME);
  await longEnough(page);
  expect(toGoat(), 'behind').toEqual([]);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  });
  await expect.poll(toGoatNames).toEqual(['/']);
});

test('no answer and no: nothing goes to Google', async ({ context }) => {
  const page = await open(context);
  await page.getByRole('button', { name: 'email' }).click();
  await longEnough(page);
  expect(toGoogle(), 'no answer').toEqual([]);

  await answer(page, 'no');
  await page.getByRole('button', { name: 'email' }).click();
  await page.reload();
  await longEnough(page);
  expect(toGoogle(), 'no').toEqual([]);
  expect(asked.filter(url => /web-vitals/.test(url.pathname))).toEqual([]);
  expect(await context.cookies()).toEqual([]);
  await expect(page.getByRole('button', { name: 'cookies?' })).toBeHidden();
});

test('yes: one page view, then one event for each click', async ({ context }) => {
  const page = await open(context);
  await page.getByRole('button', { name: 'email' }).click();
  await answer(page, 'yes');
  await expect.poll(names, 'the click before the yes is not sent').toEqual(['page_view', 'cookies_yes']);
  expect(await googleCookies(context)).toEqual(['_ga', '_ga_4SG0CCLV8Q']);

  await page.getByRole('link', { name: 'write to me' }).click();
  await page.getByRole('link', { name: 'website' }).click();
  await page.getByRole('link', { name: 'GitHub' }).click();
  await page.bringToFront();
  await page.getByRole('link', { name: 'turn over', exact: true }).click();
  await expect.poll(names).toEqual(['page_view', 'cookies_yes', 'email_write', 'site_click', 'profile_click', 'card_turn']);
  expect(events('cookies_yes')).toEqual([{ event: 'cookies_yes', from: 'card' }]);
  expect(events('profile_click')).toEqual([{ event: 'profile_click', network: 'github' }]);
});

test('yes on an earlier visit: counted once, not asked again', async ({ context }) => {
  await saidYesBefore(context);
  const page = await open(context);
  await longEnough(page);
  expect(names()).toEqual(['page_view']);
  await expect(page.getByRole('button', { name: 'cookies?' })).toBeHidden();
});

test('yes to an older text: asked again, nothing counted until then', async ({ context }) => {
  await context.addInitScript(() => localStorage.getItem('cookies-answer') ?? localStorage.setItem('cookies-answer', JSON.stringify({ yes: true, at: Date.now() })));
  const page = await open(context);
  await longEnough(page);
  expect(toGoogle()).toEqual([]);

  await page.getByRole('link', { name: 'turn over', exact: true }).click();
  await page.getByRole('button', { name: 'cookies', exact: true }).click();
  await page.getByRole('button', { name: 'yes', exact: true }).click();
  await expect.poll(() => events('cookies_yes')).toEqual([{ event: 'cookies_yes', from: 'back' }]);
  await page.getByRole('link', { name: 'turn back' }).click();
  await page.waitForTimeout(500);
  expect(names(), 'the back was in view before the yes: its time is not sent').toEqual(['page_view', 'cookies_yes']);
  await page.reload();
  await expect.poll(names, 'the new yes holds').toEqual(['page_view', 'cookies_yes', 'page_view']);
});

test('from yes back to no: the cookies are gone and nothing more is sent', async ({ context }) => {
  const page = await open(context);
  await answer(page, 'yes');
  await expect.poll(() => googleCookies(context)).toHaveLength(2);

  await page.getByRole('link', { name: 'turn over', exact: true }).click();
  await page.getByRole('button', { name: 'cookies', exact: true }).click();
  await expect.poll(names).toEqual(['page_view', 'cookies_yes', 'card_turn']);
  const before = toGoogle().length;
  await page.getByRole('button', { name: 'no', exact: true }).click();
  expect(await googleCookies(context)).toEqual([]);

  await page.getByRole('button', { name: 'not me' }).click();
  await page.reload();
  await longEnough(page);
  expect(toGoogle()).toHaveLength(before);
  expect(await googleCookies(context)).toEqual([]);
});

test('a page that the back button brings back takes the answer of now', async ({ context }) => {
  const page = await open(context);
  await answer(page, 'yes');
  await expect.poll(names).toEqual(['page_view', 'cookies_yes']);
  // The browser of a test keeps no page whole, so the page is told that it was put away and is back.
  await page.evaluate(() => {
    localStorage.setItem('cookies-answer', JSON.stringify({ yes: false, at: Date.now() }));
    dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  await page.getByRole('button', { name: 'email' }).click();
  await page.waitForTimeout(1000);
  expect(names()).toEqual(['page_view', 'cookies_yes']);
  expect(await googleCookies(context)).toEqual([]);
});

test('Google blocked: everything on the card works', async ({ context }) => {
  google.blocked = true;
  const page = await open(context);
  await answer(page, 'yes');
  await expect.poll(toGoogle).toHaveLength(1);
  for (const name of ['GitHub', 'LinkedIn']) {
    const [tab] = await Promise.all([context.waitForEvent('page'), page.getByRole('link', { name }).click()]);
    await expect(tab).toHaveURL(new RegExp(name, 'i'));
    await tab.close();
  }
  await page.getByRole('button', { name: 'email' }).click();
  await expect(page.getByRole('link', { name: 'write to me' })).toBeVisible();
  await page.getByRole('link', { name: 'Watch my CV build' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('button', { name: 'Back to the card' })).toBeVisible();
});

test('how long the CV was open', async ({ context }) => {
  const page = await open(context);
  await answer(page, 'yes');
  await page.getByRole('link', { name: 'Watch my CV build' }).click();
  await expect(page.getByRole('dialog', { name: 'My CV' })).toBeVisible();
  await page.waitForTimeout(3000);
  await page.keyboard.press('Escape');
  await expect.poll(() => events('cv_close')).toHaveLength(1);
  const seconds = Number(events('cv_close')[0].seconds);
  expect(seconds).toBeGreaterThanOrEqual(3);
  expect(seconds).toBeLessThan(8);
});

test('how far the CV was read', async ({ context }) => {
  await saidYesBefore(context);
  const page = await open(context);
  const cv = page.getByRole('dialog', { name: 'My CV' });
  const see = async scroll => {
    const before = events('cv_close').length;
    await page.getByRole('link', { name: 'Watch my CV build' }).click();
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect.poll(() => page.locator('#room').evaluate(room => room.scrollTop)).toBe(0); // it glided to its top
    if (scroll) {
      await page.locator('#room').hover();
      await page.mouse.wheel(0, 5000);
      await expect.poll(() => page.locator('#room').evaluate(room => room.scrollHeight - room.clientHeight - room.scrollTop)).toBeLessThan(1);
      await page.waitForTimeout(100); // the page hears of the scroll a moment later
    }
    await page.keyboard.press('Escape');
    await expect(cv).toBeHidden();
    await expect.poll(() => events('cv_close').length).toBe(before + 1);
    return Number(events('cv_close').at(-1).read_percent);
  };
  const first = await see(false);
  expect(first).toBeGreaterThan(20);
  expect(first).toBeLessThan(80);
  expect(await see(true)).toBe(100);
  expect(await see(false), 'each time from the start').toBe(first);

  await page.getByRole('link', { name: 'Watch my CV build' }).click();
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await expect.poll(() => events('cv_close').at(-1).read_percent, 'closed while it was made').toBe('0');
});

for (const reducedMotion of ['no-preference', 'reduce'])
  test(`how far the CV was read on a phone, motion: ${reducedMotion}`, async ({ context }) => {
    await saidYesBefore(context);
    const page = await open(context);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ reducedMotion });
    const close = async count => {
      await page.keyboard.press('Escape');
      await expect.poll(() => events('cv_close')).toHaveLength(count);
      return Number(events('cv_close').at(-1).read_percent);
    };
    const see = async () => {
      await page.getByRole('link', { name: 'Watch my CV build' }).click();
      if (reducedMotion !== 'reduce') await page.getByRole('button', { name: 'Skip' }).click();
      await expect(page.locator('#cv')).toHaveClass(/read/);
      await page.waitForTimeout(1000); // the room has its full height
      return page.locator('#room').evaluate(room => Math.round((room.clientHeight / room.scrollHeight) * 100));
    };
    const firstScreen = await see();
    expect(firstScreen).toBeLessThan(100);
    expect(await close(1), 'not scrolled').toBe(firstScreen);

    await see();
    await page.locator('#room').evaluate(room => (room.scrollTop = room.scrollHeight)); // one jump, as the End key makes
    await page.waitForTimeout(100);
    expect(await close(2), 'one jump to the end').toBe(100);
  });

test('how long the back of the card was in view', async ({ context }) => {
  await saidYesBefore(context);
  const page = await open(context);
  await page.getByRole('link', { name: 'turn over', exact: true }).click();
  await page.waitForTimeout(2000);
  await page.getByRole('link', { name: 'turn back' }).click();
  await expect.poll(() => events('back_close')).toHaveLength(1);
  const seconds = Number(events('back_close')[0].seconds);
  expect(seconds).toBeGreaterThanOrEqual(2);
  expect(seconds).toBeLessThan(6);
});

test('the CV is slow, does not answer or does not load', async ({ context }) => {
  await saidYesBefore(context);
  let wait = 1500;
  await context.route(CV + 'cv-data.js', route => wait && setTimeout(() => route.fallback().catch(() => {}), wait));
  let page = await open(context);
  await page.getByRole('link', { name: 'Watch my CV build' }).click();
  await expect.poll(() => names().filter(name => name.startsWith('cv_'))).toEqual(['cv_slow', 'cv_watch']);

  wait = 0; // never
  page = await open(context);
  await page.getByRole('link', { name: 'Watch my CV build' }).click();
  await expect(page).toHaveURL(CV + 'cv.pdf', { timeout: 9000 });
  expect(events('cv_failed')).toEqual([{ event: 'cv_failed', message: 'no answer in 5 s' }]);

  await context.route(CV + 'cv-data.js', route => route.abort());
  await context.route(CV + 'cv.pdf', route => setTimeout(() => route.fallback().catch(() => {}), 1500)); // the page stays a while after the failure
  const slow = events('cv_slow').length;
  page = await open(context);
  await expect.poll(() => names().at(-1), 'the script of Google is there').toBe('page_view');
  await page.getByRole('link', { name: 'Watch my CV build' }).click();
  await expect(page).toHaveURL(CV + 'cv.pdf');
  expect(events('cv_failed').at(-1)).toEqual({ event: 'cv_failed', message: 'cv-data.js did not load' });
  expect(events('cv_slow'), 'it failed fast, it was not slow').toHaveLength(slow);
});

test('the CV fails while the page itself still loads: counted all the same', async ({ context }) => {
  await saidYesBefore(context);
  await context.route('**/img/cut-small.webp', () => {}); // never answers, so the page is never done
  await context.route(CV + 'cv-data.js', () => {});
  const page = await context.newPage();
  await page.goto(HOME, { waitUntil: 'domcontentloaded' });
  await page.getByRole('link', { name: 'Watch my CV build' }).click();
  await expect(page).toHaveURL(CV + 'cv.pdf', { timeout: 9000 });
  expect(names()).toEqual(['page_view', 'cv_slow', 'cv_failed']);
});

test('a link in the text of the CV', async ({ context }) => {
  await saidYesBefore(context);
  const page = await open(context);
  await page.getByRole('link', { name: 'Watch my CV build' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByText('Read it as text').click();
  await page.getByRole('link', { name: 'Fence Company' }).click();
  await expect.poll(() => events('cv_link_click')).toEqual([{ event: 'cv_link_click', link: 'example.com' }]);
});

test('how fast the page is, once it is put away', async ({ context }) => {
  await saidYesBefore(context);
  const page = await open(context);
  await longEnough(page);
  await page.getByRole('button', { name: 'email' }).click();
  await page.waitForTimeout(500);
  await hide(page);
  await expect.poll(() => events('page_speed').map(({ metric }) => metric).sort()).toEqual(['CLS', 'INP', 'LCP']);
});

test('an error in one of my files, without what was in quotes', async ({ context }) => {
  await context.route('**/broken.js', route => route.fulfill({ contentType: 'text/javascript', body: `throw new Error('no "secret" here')` }));
  await saidYesBefore(context);
  const page = await open(context);
  await longEnough(page);
  await page.addScriptTag({ url: '/broken.js' });
  await expect.poll(() => events('page_error')).toEqual([{ event: 'page_error', message: 'broken.js:1 Error: no … here' }]);
  errors = []; // the one that this test made
});
