/* The way into the app (brief §27): a new visitor, a returning visitor, the sample week. */
import { test, expect, signUp } from './helpers.js';

test('a new visitor goes landing → /start → /goals → /home; a returning visitor lands on /home', async ({ page }) => {
  await page.goto('/');
  await page.locator('.landing-header').getByRole('link', { name: 'Open Daira' }).click();
  await expect(page).toHaveURL(/\/start$/);
  await signUp(page, 'Mariam');
  await expect(page.locator('.greeting')).toContainText('Mariam');
  await expect(page.getByRole('navigation')).toBeVisible();

  // Returning: /start sends them home, and so does the landing's button.
  await page.goto('/start');
  await expect(page).toHaveURL(/\/home$/);
  await page.goto('/');
  await page.locator('.landing-header').getByRole('link', { name: 'Open Daira' }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.locator('.greeting')).toContainText('Mariam');
});

test('an app page without an account goes to /start', async ({ page }) => {
  await page.goto('/home');
  await expect(page).toHaveURL(/\/start$/);
  await expect(page.locator('input')).toBeFocused();
});

test('/week?demo=1 shows the "Sample data" badge, without an account', async ({ page }) => {
  await page.goto('/week?demo=1');
  await expect(page).toHaveURL(/\/week\?demo=1$/);
  await expect(page.locator('.week-sample')).toHaveText('Sample data');
  await expect(page.locator('.week-score-value')).toHaveText('22/28');
});
