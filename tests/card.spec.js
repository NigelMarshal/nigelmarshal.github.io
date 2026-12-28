import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { answerWithMadeUpCv, CV } from './made-up-cv.js';
import { noMail } from './no-mail.js';

let errors;
test.beforeEach(async ({ page, context }) => {
  errors = [];
  page.on('pageerror', error => errors.push(error.message));
  // GitHub and LinkedIn are answered here, nothing leaves this computer.
  await context.route(/github\.com|linkedin\.com/, route => route.fulfill({ contentType: 'text/html', body: 'there' }));
  await answerWithMadeUpCv(context);
  await noMail(context);
});
test.afterEach(() => expect(errors).toEqual([]));

// What the line on the card says when it lies flat, from left to right.
const line = page =>
  page.evaluate(() =>
    [...document.querySelectorAll('.piece .flat')]
      .filter(piece => getComputedStyle(piece).visibility === 'visible')
      .sort((a, b) => a.getBoundingClientRect().x - b.getBoundingClientRect().x)
      .map(piece => piece.textContent)
      .join(''),
  );
const lineSays = (page, text) => expect.poll(() => line(page), { timeout: 10_000 }).toBe(text);

const front = page => page.getByRole('link', { name: 'turn over', exact: true });
const back = page => page.getByRole('link', { name: 'turn back' });
const isTurned = page => page.locator('#card.turned').count().then(Boolean);
const settle = page => page.waitForTimeout(1300);

const openCard = async page => {
  await page.goto('/');
  await lineSays(page, 'nigelmarshal.com');
};
const turnOver = async page => {
  await front(page).click();
  await expect(back(page)).toBeFocused();
  await settle(page);
};

// Pushes the card with the mouse: from a place on it over a distance, both as parts of its size.
const push = async (page, [fromX, fromY], [byX, byY]) => {
  const card = await page.locator('#hold').boundingBox();
  const x = card.x + card.width * fromX;
  const y = card.y + card.height * fromY;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + card.width * byX, y + card.height * byY, { steps: 12 });
  await page.mouse.up();
  await settle(page);
};

// Moves a finger over the card. Playwright cannot do this in all three browsers, so the page gets the events of a finger.
// `press`: the id of what gets a click at the moment the finger leaves.
const finger = (page, byX, byY, press) =>
  page.evaluate(
    ([byX, byY, press]) => {
      const card = document.getElementById('card');
      card.setPointerCapture = () => {}; // no real finger to hold on to
      const { x, y, width, height } = card.getBoundingClientRect();
      const send = (type, part) =>
        card.dispatchEvent(
          new PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId: 7, clientX: x + width / 2 + byX * part, clientY: y + height - 30 + byY * part }),
        );
      send('pointerdown', 0);
      for (let i = 1; i <= 10; i++) send('pointermove', i / 10);
      send('pointerup', 1);
      if (press) document.getElementById(press).click();
    },
    [byX, byY, press],
  );
const swipe = async (page, byX, byY, press) => {
  await finger(page, byX, byY, press);
  await settle(page);
};

test('the line is my address', async ({ page }) => {
  await openCard(page);
  await expect(page).toHaveTitle('Nigel Marshal | Frontend Engineer');
});

test('only the front page names its address for search engines', async ({ page }) => {
  const canonical = page.locator('link[rel=canonical]');
  await page.goto('/');
  await expect(canonical).toHaveAttribute('href', 'https://www.nigelmarshal.com/');
  await page.goto('/404.html');
  await expect(canonical).toHaveCount(0);
});

test('search engines and other sites read who I am, and find the icons', async ({ page, request }) => {
  await page.goto('/');
  const [site, me, profile] = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())['@graph'];
  expect(site).toMatchObject({ '@type': 'WebSite', name: 'Nigel Marshal' });
  expect(me).toMatchObject({ '@type': 'Person', name: 'Nigel Marshal', worksFor: { name: 'Indie Campers' } });
  expect(profile).toMatchObject({ '@type': 'ProfilePage', mainEntity: { '@id': me['@id'] }, primaryImageOfPage: me.image });
  expect((await request.get(new URL(me.image).pathname)).headers()['content-type']).toBe('image/webp');
  const links = await page.locator('#front a').evaluateAll(all => all.map(a => a.href));
  expect(links, 'the same profiles as on the card').toEqual(expect.arrayContaining(me.sameAs));
  for (const icon of ['/favicon.ico', '/favicon.png', '/apple-touch-icon.png']) expect((await request.get(icon)).status(), icon).toBe(200);
});

test('search engines get a list of the addresses: the front page and the CV', async ({ page, request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Sitemap: https://www.nigelmarshal.com/sitemap.xml');
  const list = await (await request.get('/sitemap.xml')).text();
  await page.goto('/');
  const home = await page.locator('link[rel=canonical]').getAttribute('href');
  const cv = await page.getByRole('link', { name: 'or the PDF' }).getAttribute('href');
  expect([...list.matchAll(/<loc>(.*?)<\/loc>/g)].map(found => found[1])).toEqual([home, cv]);
});

test('the photo on the back comes after the first screen, or at once when the card is turned before that', async ({ page }) => {
  const asked = [];
  page.on('request', request => asked.push(new URL(request.url()).pathname));
  let letGo;
  const held = new Promise(done => (letGo = done));
  await page.route('**/img/cut-small.webp', async route => { await held; await route.continue(); }); // the page is not done loading until this one is there
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await lineSays(page, 'nigelmarshal.com');
  expect(asked).not.toContain('/img/photo.webp');
  expect(asked).not.toContain('/img/laptop.webp');
  const photo = page.locator('.print img');
  const isThere = () => photo.evaluate(img => img.complete && img.naturalWidth > 0 && img.getClientRects().length > 0);
  await push(page, [0.5, 0.05], [0.5, 0]);
  await expect(page.locator('#card.turned')).toBeVisible();
  await expect.poll(isThere).toBe(true);
  await expect.poll(() => asked, 'the parts of the cat come with the turn').toContain('/img/laptop.webp');
  letGo();
  await page.goto('/');
  await expect.poll(isThere, 'nobody turned the card').toBe(true);
});

test('every letter is in the page: no font file is asked for', async ({ page }) => {
  const fonts = [];
  page.on('request', request => request.url().includes('.woff2') && !request.url().startsWith('data:') && fonts.push(request.url()));
  await openCard(page);
  expect(await page.evaluate(() => document.fonts.check('500 15px Bricolage') && document.fonts.check('27px "Reenie Beanie"'))).toBe(true);
  await page.getByRole('button', { name: 'cookies?' }).click();
  await page.getByRole('button', { name: 'what exactly?' }).click();
  await page.getByRole('button', { name: 'no', exact: true }).click(); // now the paper says the date of the answer
  await turnOver(page);
  await page.getByRole('button', { name: 'not me' }).click();
  await back(page).click();
  await settle(page);
  await page.getByRole('link', { name: 'Watch my CV build' }).click();
  await page.getByText('Read it as text').click();
  await expect(page.getByText('100% dry')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' }); // the keys of the cat stand still
  await page.goto('/');
  for (const key of ['k', '{']) {
    await page.locator('#cat').click();
    await expect(page.locator(`.key[data-key="${key}"]`)).toBeVisible();
    await expect(page.locator('.key')).toHaveCount(0);
  }
  await page.goto('/404.html');
  await page.waitForLoadState('load');
  expect(fonts, 'letters missing in src/fonts/make.sh').toEqual([]);
  await page.goto('/');
  await page.locator('.role').evaluate(role => (role.textContent = 'é')); // a letter that is not in the page
  await expect.poll(() => fonts.length, 'the whole font comes for it').toBe(1);
});

test('a screen reader hears where the words lead, "turn over" last', async ({ page }) => {
  await openCard(page);
  await expect(page.getByRole('link', { name: 'me (turns the card over)', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'email' }).click();
  await expect(page.getByRole('link', { name: 'write to me nigelmarshal@gmail.com', exact: true })).toBeVisible();
  const last = await page.evaluate(() => [...document.querySelectorAll('#front :is(a, button)')].at(-1).id);
  expect(last).toBe('turn');
  await page.getByRole('button', { name: 'Make the cat type' }).click();
  await expect(page.locator('#cat .key').first()).toHaveAttribute('aria-hidden', 'true');
});

test('wider text spacing cuts nothing off', async ({ page }) => {
  // The spacing that WCAG 1.4.12 asks a page to stand.
  const spacing = '* { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important } p { margin-bottom: 2em !important }';
  for (const width of [360, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.addStyleTag({ content: spacing });
    const pdf = await page.getByRole('link', { name: 'or the PDF' }).boundingBox();
    expect(pdf.x + pdf.width, 'the link to the PDF at ' + width).toBeLessThanOrEqual(width);
    await turnOver(page);
    const link = await back(page).boundingBox();
    const card = await page.locator('#back').boundingBox();
    expect(link.y + link.height, 'the end of the back at ' + width).toBeLessThanOrEqual(card.y + card.height);
  }
});

test('email unfolds the mail address, Escape folds it back', async ({ page }) => {
  await openCard(page);
  await page.getByRole('button', { name: 'email' }).click();
  await lineSays(page, 'nigelmarshal@gmail.com');
  await expect(page.getByRole('link', { name: 'write to me' })).toHaveAttribute('href', 'mailto:nigelmarshal@gmail.com');
  await page.keyboard.press('Escape');
  await lineSays(page, 'nigelmarshal.com');
  await expect(page.getByRole('link', { name: 'write to me' })).toBeHidden();
});

test('GitHub and LinkedIn open in a new tab, from both sides', async ({ page, context }) => {
  const opens = async (name, address) => {
    const [tab] = await Promise.all([context.waitForEvent('page'), page.getByRole('link', { name }).click()]);
    await expect(tab).toHaveURL(address);
    await tab.close();
  };
  await openCard(page);
  for (const side of ['front', 'back']) {
    if (side === 'back') await turnOver(page);
    await opens('GitHub', 'https://github.com/NigelMarshal');
    await opens('LinkedIn', 'https://www.linkedin.com/in/nigelmarshal/');
  }
  await expect(page).toHaveURL('/');
});

test('the card turns over and back', async ({ page }) => {
  await openCard(page);
  await turnOver(page);
  await expect(front(page)).toBeHidden();
  await expect(page.locator('.bio')).toHaveText('I make frontend things by aggressively typing on my keyboard.', { timeout: 10_000 });
  await back(page).click();
  await expect(front(page)).toBeFocused();
  await expect(back(page)).toBeHidden();
});

test('the mouse pushes the card over', async ({ page }) => {
  await openCard(page);
  await push(page, [0.9, 0.95], [-0.5, 0]);
  expect(await isTurned(page), 'pushed to the left').toBe(true);
  await back(page).click();
  await settle(page);
  await push(page, [0.5, 0.94], [0, -0.6]);
  expect(await isTurned(page), 'pushed up from the bottom').toBe(true);
  await expect(page.locator('#card')).toHaveAttribute('data-axis', 'x');
  await back(page).click();
  await settle(page);
  await push(page, [0.5, 0.94], [0, -0.15]);
  expect(await isTurned(page), 'pushed a little: it falls back').toBe(false);
});

test('a finger turns the card sideways, up and down is for the page', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openCard(page);
  await swipe(page, 0, -250);
  expect(await isTurned(page)).toBe(false);
  await swipe(page, -200, 0);
  expect(await isTurned(page)).toBe(true);
});

test('a push with a finger does not swallow the next press of Enter', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openCard(page);
  await finger(page, -200, 0); // no wait: the key comes right after
  await back(page).focus();
  await page.keyboard.press('Enter');
  await settle(page);
  expect(await isTurned(page)).toBe(false);
});

test('the click at the end of a push does nothing', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openCard(page);
  await swipe(page, -200, 0, 'turn-back');
  expect(await isTurned(page)).toBe(true);
});

test('a push with a finger does not swallow the next click of a screen reader', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openCard(page);
  await swipe(page, -200, 0);
  await back(page).evaluate(button => button.click()); // a click with no finger, no mouse and no key before it
  await settle(page);
  expect(await isTurned(page)).toBe(false);
});

test('"turn over" pressed before the scripts are there: the card stays turned, and turns back', async ({ page, context }) => {
  let send;
  const sent = new Promise(done => (send = done));
  // The first script. The others wait for it.
  await context.route('**/measure.js', async route => {
    await sent;
    await route.fallback();
  });
  await page.goto('/', { waitUntil: 'commit' });
  await front(page).click();
  await expect(back(page)).toBeVisible();
  send();
  await page.waitForLoadState();
  await settle(page);
  await expect(page).toHaveURL('/');
  await expect(page.locator('.bio')).toHaveText('I make frontend things by aggressively typing on my keyboard.', { timeout: 10_000 });
  await back(page).click();
  await settle(page);
  await expect(back(page)).toBeHidden();
  await expect(page.locator('.role')).toBeVisible();
});

test('the CV opens, ends and closes', async ({ page }) => {
  await openCard(page);
  await page.getByRole('link', { name: 'Watch my CV build' }).click();
  const cv = page.getByRole('dialog', { name: 'My CV' });
  await expect(cv.getByRole('status')).toContainText('A replay');
  await expect(cv.getByRole('status')).toHaveText('Done. That was a replay.', { timeout: 15_000 });
  await cv.getByText('Read it as text').click();
  await expect(cv.getByRole('heading', { name: 'Skills' })).toBeVisible();
  await cv.getByRole('button', { name: 'Back to the card' }).click();
  await expect(cv).toBeHidden();
  await expect(page.getByRole('link', { name: 'Watch my CV build' })).toBeFocused();
});

test('the CV does not answer: after five seconds the PDF opens', async ({ page, context }) => {
  await context.route(CV + 'cv-data.js', () => {}); // never answered
  let asked = 0;
  let askedAt;
  await context.route(CV + 'cv.pdf', route => {
    asked++;
    askedAt = Date.now();
    setTimeout(() => route.fallback().catch(() => {}), 1500); // asked for again: the first one is gone
  });
  // Playwright cannot look at a page that is on its way out, so the page notes itself when the button last said so.
  await context.addInitScript(() =>
    setInterval(() => {
      const wait = document.querySelector('.watch .wait');
      if (wait && getComputedStyle(wait).visibility === 'visible') sessionStorage.setItem('last seen', Date.now());
    }, 50),
  );
  await openCard(page);
  const watch = page.getByRole('link', { name: 'Watch my CV build' });
  await watch.click();
  await watch.click(); // a second press while it waits changes nothing
  await expect(page).toHaveURL(CV + 'cv.pdf', { timeout: 9000 });
  expect(asked).toBe(1);
  await openCard(page);
  const lastSeen = await page.evaluate(() => Number(sessionStorage.getItem('last seen')));
  expect(lastSeen - askedAt).toBeGreaterThan(700); // it still said so while the PDF was on its way
});

test('the CV is slow: the button says so until it opens', async ({ page, context }) => {
  // Answered before: else the question about cookies is read out at the same place.
  await context.addInitScript(() => localStorage.setItem('cookies-answer', JSON.stringify({ yes: false, at: Date.now() })));
  await context.route(CV + 'cv-data.js', route => setTimeout(() => route.fallback(), 2500));
  await openCard(page);
  const wait = page.getByText('getting my CV…');
  await expect(wait).toBeHidden();
  await page.getByRole('link', { name: 'Watch my CV build' }).click();
  await expect(wait).toBeVisible({ timeout: 2000 });
  await expect(page.locator('#news')).toHaveText('Getting my CV.');
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByRole('button', { name: 'Back to the card' }).click();
  await expect(wait).toBeHidden();
  await expect(page.locator('#news')).toBeEmpty();
});

test('a browser that does not know :has() or (width>=…) shows the desktop card and turns it too', async ({ page, context }) => {
  // It drops each rule with a word it does not know, as every browser does with this made-up one.
  await context.route(url => url.pathname === '/', async route => {
    const html = await (await route.fetch()).text();
    await route.fulfill({ contentType: 'text/html', body: html.replaceAll(':has(', ':made-up(').replace(/\(width(?=[<>=])/g, '(made-up') });
  });
  await openCard(page);
  expect((await page.locator('#hold').boundingBox()).width, 'not the card of a phone').toBeGreaterThan(800);
  await turnOver(page);
  await expect(page.locator('#back')).toBeVisible();
  await expect(page.locator('.print img')).toBeVisible();
  await expect(page.locator('#front')).toBeHidden();
});

test('the CV comes half: the PDF opens without the five seconds', async ({ page, context }) => {
  for (const half of ['window.cvData = { source: "', 'window.cvData = { text: "<h3>Skills</h3>" }']) {
    await context.route(CV + 'cv-data.js', route => route.fulfill({ contentType: 'text/javascript', body: half }));
    await openCard(page);
    await page.getByRole('link', { name: 'Watch my CV build' }).click();
    await expect(page, half).toHaveURL(CV + 'cv.pdf', { timeout: 3000 });
  }
  errors = []; // the first half is no JavaScript
});

test('the picture of the CV fails once: after that the text is there once', async ({ page, context }) => {
  let asked = 0;
  await context.route(CV + 'cv.svg', route => (++asked === 1 ? route.fulfill({ status: 503 }) : route.fallback()));
  await openCard(page);
  const watch = page.getByRole('link', { name: 'Watch my CV build' });
  await watch.hover(); // this already asks for the CV
  await expect.poll(() => asked).toBe(1);
  await page.waitForTimeout(500);
  await watch.click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('button', { name: 'Back to the card' })).toBeVisible();
  expect(asked).toBe(2);
  await expect(page.locator('#words h3', { hasText: 'Skills' })).toHaveCount(1);
});

test.describe('with a finger', () => {
  // Firefox has no phone setting.
  test.use({ viewport: { width: 393, height: 660 }, hasTouch: true, isMobile: ({ browserName }, use) => use(browserName !== 'firefox') });

  const ring = page =>
    page.evaluate(() => {
      const { activeElement } = document;
      return activeElement.matches(':focus-visible') && !/, 0\)$|^transparent$/.test(getComputedStyle(activeElement).outlineColor);
    });

  test('no focus ring after a tap, the Tab key brings it', async ({ page }) => {
    await openCard(page);
    await front(page).tap();
    await expect(back(page)).toBeFocused();
    await settle(page);
    expect(await ring(page)).toBe(false);
    await page.keyboard.press('Shift+Tab');
    // Safari on a Mac steps over links and buttons, unless Option is held too.
    if (await page.evaluate(() => document.activeElement === document.body)) await page.keyboard.press('Alt+Tab');
    expect(await ring(page)).toBe(true);
  });

  test('no focus ring after a tap, Option+Tab brings it', async ({ page, browserName }) => {
    test.skip(browserName !== 'webkit', 'Only Safari reaches links with Option+Tab.');
    await openCard(page);
    await page.getByRole('link', { name: 'Turn the card over to see the photo large' }).tap();
    await settle(page);
    await back(page).tap();
    await settle(page);
    await expect(page.locator('#photo')).toBeFocused();
    expect(await ring(page)).toBe(false);
    await page.keyboard.press('Alt+Tab');
    expect(await ring(page)).toBe(true);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the card turns and every way to reach me is a link', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'email', exact: true })).toHaveAttribute('href', 'mailto:nigelmarshal@gmail.com');
    await expect(page.getByRole('link', { name: 'Watch my CV build' })).toHaveAttribute('href', CV + 'cv.pdf');
    await expect(page.getByRole('link', { name: 'or the PDF' })).toHaveAttribute('href', CV + 'cv.pdf');
    await expect(page.getByRole('link', { name: 'GitHub' })).toBeVisible();
    await expect(page.locator('.name .flat')).toBeVisible();
    await front(page).click();
    await expect(back(page)).toBeVisible();
    await expect(page.locator('.bio')).toBeVisible();
    await back(page).click();
    await expect(front(page)).toBeVisible();
  });
});

test.describe('in a dark high-contrast theme', () => {
  test.use({ colorScheme: 'dark', contextOptions: { forcedColors: 'active', reducedMotion: 'reduce' } });
  test.skip(({ browserName }) => browserName !== 'chromium', 'Playwright shows such a theme only in Chromium');

  test('the CV stays black on white', async ({ page }) => {
    const background = selector => page.locator(selector).evaluate(element => getComputedStyle(element).backgroundColor);
    await page.goto('/');
    expect(await background('body'), 'the theme is on').toBe('rgb(0, 0, 0)');
    await page.getByRole('link', { name: 'Watch my CV build' }).click();
    await expect(page.locator('#page-img')).toBeVisible();
    expect(await background('#page')).toBe('rgb(255, 255, 255)'); // the picture is black letters without a ground of its own
  });
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('nothing moves and everything works', async ({ page }) => {
    const moving = () => page.evaluate(() => document.getAnimations().length);
    await page.goto('/');
    expect(await line(page)).toBe('nigelmarshal.com');
    await page.getByRole('button', { name: 'email' }).click();
    expect(await line(page)).toBe('nigelmarshal@gmail.com');
    await front(page).click();
    expect(await moving()).toBe(0);
    await expect(page.locator('.bio')).toHaveText('I make frontend things by aggressively typing on my keyboard.');
    await back(page).click();
    await page.getByRole('link', { name: 'Watch my CV build' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'My CV, one page.' })).toBeVisible();
    expect(await moving()).toBe(0);
  });

  test('axe finds nothing', async ({ page }) => {
    const check = async what => {
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(violation => violation.id + ': ' + violation.nodes.map(node => node.target)), what).toEqual([]);
    };
    await page.goto('/');
    await page.getByRole('button', { name: 'cookies?' }).click();
    await page.getByRole('button', { name: 'what exactly?' }).click();
    await check('front, with the question about cookies');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'email' }).click();
    await check('front, with the mail address');
    await front(page).click();
    await check('back');
    await back(page).click();
    await page.getByRole('link', { name: 'Watch my CV build' }).click();
    await page.getByText('Read it as text').click();
    await check('CV');
    await page.goto('/404.html');
    await check('page not found');
  });

  for (const width of [320, 360, 1440]) {
    test(`nothing is wider than the window at ${width}`, async ({ page }) => {
      const tooWide = () =>
        page.evaluate(() => [
          ...(document.documentElement.scrollWidth > innerWidth ? ['the page'] : []),
          ...[...document.querySelectorAll('a, button, p, h2, img')]
            .filter(element => element.checkVisibility({ visibilityProperty: true }))
            .filter(element => element.getBoundingClientRect().left < 0 || element.getBoundingClientRect().right > innerWidth)
            .map(element => element.id || element.className || element.textContent),
        ]);
      await page.setViewportSize({ width, height: 740 });
      await page.goto('/');
      await page.getByRole('button', { name: 'cookies?' }).click();
      await page.getByRole('button', { name: 'what exactly?' }).click();
      await page.getByRole('button', { name: 'email' }).click();
      expect(await tooWide(), 'front').toEqual([]);
      await front(page).click();
      expect(await tooWide(), 'back').toEqual([]);
      await back(page).click();
      await page.getByRole('link', { name: 'Watch my CV build' }).click();
      await expect(page.getByRole('button', { name: 'Back to the card' })).toBeVisible();
      expect(await tooWide(), 'CV').toEqual([]);
    });
  }
});
