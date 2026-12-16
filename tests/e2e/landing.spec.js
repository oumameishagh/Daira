/* The landing (brief §27): the dots canvas, the static mode, 375 px phones, Arabic, no red. */
import { test, expect, expectFailures, redPixels } from './helpers.js';

const scenes = (page) => page.locator('.scene');

test('the dots canvas is there, behind real text', async ({ page }) => {
  await page.goto('/');
  const canvas = page.locator('canvas#dots');
  await expect(canvas).toBeAttached();
  await expect(canvas).toHaveAttribute('aria-hidden', 'true');
  expect(await canvas.evaluate((c) => c.width > 0 && c.height > 0)).toBe(true);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Put your phone down. Find your focus.');
  await expect(page.getByRole('link', { name: 'Open Daira' }).first()).toHaveAttribute('href', '/start');
  await expect(scenes(page)).toHaveCount(5);
  expect(await redPixels(page)).toBe(0);
});

test('the hero text is in the page itself, before any JavaScript', async ({ page }) => {
  expectFailures(page);
  await page.route('**/assets/*.js', (route) => route.abort());
  await page.goto('/');
  await expect(page.locator('.pre-hero h1').filter({ visible: true })).toHaveText('Put your phone down. Find your focus.');
  await expect(page.locator('.pre-hero').filter({ visible: true }).getByRole('link', { name: 'Create your first circle' })).toHaveAttribute('href', '/start?create=1');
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
    await expect(page.locator('svg.static-shape')).toHaveCount(5);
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
    await expect(page.locator('svg.static-shape')).toHaveCount(5);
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
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ضع هاتفك جانبًا. واستعد تركيزك.');
  const [logo, cta] = await Promise.all([
    page.locator('.landing-logo').boundingBox(),
    page.locator('.landing-header').getByRole('link', { name: 'افتح Daira' }).boundingBox(),
  ]);
  expect(logo.x).toBeGreaterThan(cta.x); // the logo on the right, the button on the left
  const text = await page.locator('.scene-1 .scene-text').boundingBox();
  expect(text.x + text.width).toBeGreaterThan(1280 - 200); // the text block starts from the right
  const counter = page.locator('.still-counter bdi');
  await expect(counter).toHaveText(/^\d\d\.\d$/);
  expect(await counter.evaluate((el) => getComputedStyle(el).unicodeBidi)).toBe('isolate');
});

test('Arabic mobile finale keeps the word and ring in one frame and the action in reach', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('daira.lang', 'ar'));
  await page.goto('/');
  await expect(page.locator('canvas#dots')).toBeAttached();
  await page.evaluate(() => document.fonts.ready);

  const art = page.locator('.closing-art');
  const size = await art.boundingBox();
  const scrollRange = await art.evaluate((element) => {
    const art = element.getBoundingClientRect();
    const chapter = element.closest('section').getBoundingClientRect();
    return [Math.min(chapter.top - innerHeight / 2, art.bottom - 0.9 * innerHeight), document.documentElement.scrollHeight - innerHeight];
  });
  const [start, end] = scrollRange;
  expect(end).toBeGreaterThan(start);

  for (const [phase, progress] of [['word', 0.12], ['gather', 0.52], ['ring', 1]]) {
    await page.evaluate((top) => window.scrollTo(0, top), start + (end - start) * progress);
    await expect(page.locator('.landing')).toHaveAttribute('data-closing', 'true');
    await expect(page.locator('canvas#dots')).toHaveCSS('clip-path', /^inset/);
    await expect(art).toBeInViewport({ ratio: 0.98 });
    expect(await art.boundingBox()).toMatchObject({ x: size.x, width: size.width, height: size.height });
    if (phase === 'word') await expect(art.locator('.closing-static')).toHaveCSS('opacity', /^(?:1|0\.9\d*)$/);
    if (phase === 'ring') await expect(art.locator('.closing-static')).toHaveCSS('opacity', '0');
    await page.waitForTimeout(700); // capture each particle arrangement after its spring has settled
    await page.screenshot({ path: info.outputPath(`closing-${phase}.jpg`) });
  }
  await expect(page.locator('.closing-copy a')).toBeInViewport({ ratio: 1 });
  await page.locator('.closing-copy a').click();
  await expect(page).toHaveURL(/\/start$/);
});
