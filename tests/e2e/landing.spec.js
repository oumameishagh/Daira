/* The landing (brief §27): the dots canvas, the static mode, 375 px phones, Arabic, no red. */
import { test, expect, expectFailures, redPixels } from './helpers.js';

const scenes = (page) => page.locator('.scene');

test('the dots canvas is there, behind real text', async ({ page }) => {
  await page.goto('/');
  const canvas = page.locator('canvas#dots');
  await expect(canvas).toBeAttached();
  await expect(canvas).toHaveAttribute('aria-hidden', 'true');
  expect(await canvas.evaluate((c) => c.width > 0 && c.height > 0)).toBe(true);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Phones down. Let’s study together.');
  await expect(page.getByRole('link', { name: 'Open Daira' }).first()).toHaveAttribute('href', '/start');
  await expect(scenes(page)).toHaveCount(5);
  expect(await redPixels(page)).toBe(0);
});

test('the hero text is in the page itself, before any JavaScript', async ({ page }) => {
  expectFailures(page);
  await page.route('**/assets/*.js', (route) => route.abort());
  await page.goto('/');
  await expect(page.locator('.pre-hero h1').filter({ visible: true })).toHaveText('Phones down. Let’s study together.');
  await expect(page.locator('.pre-hero').filter({ visible: true }).getByRole('link', { name: 'Start my first circle' })).toHaveAttribute('href', '/start?create=1');
  await expect(page.locator('.pre-hero').filter({ visible: true })).toHaveCount(1);
});

for (const [label, prepare] of [
  ['reduced motion', (page) => page.emulateMedia({ reducedMotion: 'reduce' })],
  ['Save-Data', (page) => page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'connection', { configurable: true, get: () => ({ saveData: true, addEventListener() {} }) });
  })],
]) {
  test(`${label}: static SVG shapes and no canvas`, async ({ page }) => {
    await prepare(page);
    await page.goto('/');
    await expect(page.locator('.landing.is-static')).toBeVisible();
    await expect(page.locator('svg.static-shape')).toHaveCount(4);
    await expect(page.locator('canvas')).toHaveCount(0);
    await expect(page.locator('.hero-complete')).toHaveClass(/is-in/);
    for (let i = 0; i < 5; i++) {
      await scenes(page).nth(i).scrollIntoViewIfNeeded();
      expect(await redPixels(page), `red pixels in scene ${i + 1}`).toBe(0);
    }
  });
}

for (const lang of ['en', 'fr', 'ar']) {
  test(`375 px, ${lang}: the hero action precedes the circle and sits above the fold`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.addInitScript((l) => localStorage.setItem('daira.lang', l), lang);
    await page.emulateMedia({ reducedMotion: 'reduce' }); // the shapes as SVG, so their place can be measured
    await page.goto('/');
    await expect(page.locator('svg.static-shape')).toHaveCount(4);
    for (let i = 0; i < 5; i++) {
      await scenes(page).nth(i).scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    }
    await page.locator('.hero-copy').scrollIntoViewIfNeeded();
    const [ringTop, textBottom, actionBottom] = await page.evaluate(() => {
      const frame = document.querySelector('.scene-1 .scene-frame');
      const ring = frame.querySelector('.hero-panel').getBoundingClientRect().top + scrollY;
      return [ring, frame.querySelector('.scene-text').getBoundingClientRect().bottom + scrollY, frame.querySelector('.hero-actions a').getBoundingClientRect().bottom + scrollY];
    });
    expect(ringTop).toBeGreaterThanOrEqual(textBottom);
    expect(actionBottom).toBeLessThan(667);
  });
}

test('Arabic mirrors the layout; numbers stay left to right', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page).toHaveTitle('دائرة · لندرس معًا');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('الهاتف جانبًا. لنركّز معًا.');
  const [logo, cta] = await Promise.all([
    page.locator('.landing-logo').boundingBox(),
    page.locator('.landing-header').getByRole('link', { name: 'افتح دائرة' }).boundingBox(),
  ]);
  expect(logo.x).toBeGreaterThan(cta.x); // the logo on the right, the button on the left
  const text = await page.locator('.scene-1 .scene-text').boundingBox();
  expect(text.x + text.width).toBeGreaterThan(1280 - 200); // the text block starts from the right
  const counter = page.locator('.still-counter bdi');
  await expect(counter).toHaveText(/^\d\d\.\d$/);
  expect(await counter.evaluate((el) => getComputedStyle(el).unicodeBidi)).toBe('isolate');
});

test('390 px: the last circle fades where it is as its scene scrolls away, nothing jumps to the top', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const canvas = page.locator('canvas#dots');
  await expect(canvas).toBeAttached();
  // Where scene 4's frame lets go, and where the closing section takes over (the middle of the viewport).
  const [from, to] = await page.evaluate(() => {
    const top = (s) => document.querySelector(s).getBoundingClientRect().top + scrollY;
    const s4 = document.querySelector('.scene-4');
    return [top('.scene-4') + s4.offsetHeight - innerHeight, top('.scene-5') - innerHeight / 2];
  });
  const label = page.locator('.s4-label');
  const opacity = (loc) => loc.evaluate((el) => Number(getComputedStyle(el).opacity));
  const scroll = (y) => page.evaluate((v) => window.scrollTo(0, v), y);

  await scroll(from - 40); // pinned: all there
  await expect(label).toHaveClass(/is-on/);
  await expect.poll(() => opacity(canvas)).toBe(1);
  await expect.poll(() => opacity(label.locator('.s4-row'))).toBe(1);
  const pinned = await label.boundingBox();

  await scroll(from + (to - from) * 0.25); // a quarter of the way out: half faded, in the same place
  await expect.poll(() => opacity(canvas)).toBeLessThan(0.75);
  await expect.poll(() => opacity(label.locator('.s4-row'))).toBeLessThan(0.75);
  expect(Math.abs((await label.boundingBox()).y - pinned.y)).toBeLessThan(2);

  await scroll(from + (to - from) * 0.6); // past the fade: gone before the text reaches the centre
  await expect.poll(() => opacity(canvas)).toBe(0);

  await scroll(to + 2); // the closing takes over: the canvas goes, the label stays where it was
  await expect(canvas).toHaveCount(0);
  await expect(label).not.toHaveClass(/is-on/);
  expect(await label.evaluate((el) => el.style.transform)).not.toBe('');
  expect(Math.abs((await label.boundingBox()).y - pinned.y)).toBeLessThan(2);

  await scroll(from - 40); // and back: the circle comes back whole
  await expect(canvas).toBeAttached();
  await expect.poll(() => opacity(canvas)).toBe(1);
  await expect(label).toHaveClass(/is-on/);
});

for (const [lang, width, height] of [['ar', 390, 844], ['fr', 1440, 900]]) {
  test(`${lang}: the closing text and action are centred after the animated scenes`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript((value) => localStorage.setItem('daira.lang', value), lang);
    await page.goto('/');
    const canvas = page.locator('canvas#dots');
    await expect(canvas).toBeAttached();

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const closing = page.locator('.scene-5');
    const action = closing.getByRole('link');
    await expect(canvas).toHaveCount(0);
    await expect(closing.locator('svg.static-shape, .closing-art')).toHaveCount(0);
    await expect(action).toBeInViewport({ ratio: 1 });
    await expect(closing.locator('h2')).toHaveCSS('text-align', 'center');
    await expect(closing.locator('p')).toHaveCSS('text-align', 'center');
    const button = await action.boundingBox();
    expect(button.x + button.width / 2).toBeCloseTo(width / 2, 0);
    await page.screenshot({ path: info.outputPath(`centered-closing-${lang}.jpg`) });

    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(canvas).toBeAttached();
    await action.click();
    await expect(page).toHaveURL(/\/start$/);
  });
}
