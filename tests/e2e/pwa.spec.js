/* Installable and resilient (issue #21): the manifest, the service worker, offline. */
import { chromium } from '@playwright/test';
import { test, expect, goOffline, signUp, track } from './helpers.js';

const controlled = (page) => page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20_000 });
const cached = (page, re) => page.waitForFunction(async (src) => {
  for (const key of await caches.keys()) {
    for (const req of await (await caches.open(key)).keys()) if (new RegExp(src).test(req.url)) return true;
  }
  return false;
}, re.source, { timeout: 20_000 });

/* Chrome never offers to install from a private window, and Playwright's contexts are private: this one
   test runs in a normal profile. */
test('installable: the manifest, and a service worker that takes the page', async ({ errors }) => {
  const { launchOptions, baseURL } = test.info().project.use;
  const ctx = await chromium.launchPersistentContext(test.info().outputPath('profile'), { ...launchOptions, baseURL });
  const page = ctx.pages()[0];
  track(page, errors);
  await page.goto('/');
  const manifest = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
  expect(manifest).toMatchObject({ name: 'Daira', start_url: '/home', display: 'standalone', background_color: '#F5F3E9', theme_color: '#F5F3E9' });
  expect(manifest.icons.map((i) => i.purpose).sort()).toEqual(['any', 'maskable']);
  await controlled(page);
  const cdp = await page.context().newCDPSession(page);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  expect(installabilityErrors).toEqual([]);
  await ctx.close();
});

test('offline: the landing opens from the cache; the app, never loaded, says so and comes back with "Try again"', async ({ page }) => {
  await page.goto('/');
  await controlled(page);
  await cached(page, /\/assets\/field-/);
  await goOffline(page);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Phones down. Let’s study together.');
  await expect(page.locator('canvas#dots')).toBeAttached();
  await page.goto('/start');
  await expect(page.getByRole('alert')).toContainText('We couldn’t open Daira. Check your connection and give it another try.');
  await goOffline(page, false);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('input')).toBeVisible();
});

test('offline after using the app: /home and the sample week still open', async ({ page }) => {
  await signUp(page, 'Nour');
  await controlled(page);
  await cached(page, /\/assets\/AppRoot-.*\.js$/);
  await goOffline(page);
  await page.reload();
  await expect(page.getByRole('navigation')).toBeVisible();
  await page.goto('/week?demo=1');
  await expect(page.locator('.week-sample')).toHaveText('Sample week');
  await goOffline(page, false);
});
