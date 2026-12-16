/* The way into the app (brief §27): a new visitor, a returning visitor, the sample week. */
import { test, expect, fsGet, signUp } from './helpers.js';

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

test('the primary landing action continues through onboarding to circle creation', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Create your first circle' }).click();
  await expect(page).toHaveURL(/\/start\?create=1$/);
  await page.locator('input').fill('Noor');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/\/goals\?create=1$/);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog', { name: 'Create or join a circle' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goto('/start?create=1');
  await expect(page.getByRole('dialog', { name: 'Create or join a circle' })).toBeVisible();
});

test('the jury demo completes and opens the sample week without contacting Firebase', async ({ page }) => {
  const firebase = [];
  page.on('request', (request) => { if (/:8080\/|:9099\//.test(request.url())) firebase.push(request.url()); });
  await page.goto('/');
  await page.getByRole('link', { name: 'Watch the demo' }).click();
  await expect(page.getByText('Demo · simulated data')).toBeVisible();
  await page.getByRole('button', { name: 'Create sample circle' }).click();
  await expect(page.locator('.living-orb')).toHaveCount(1);
  await page.getByRole('button', { name: 'Add sample participants' }).click();
  await expect(page.locator('.living-orb')).toHaveCount(4);
  await page.getByRole('button', { name: 'Start sample focus' }).click();
  await expect(page.getByRole('timer')).toHaveText('00:12');
  await expect(page.getByRole('heading', { name: 'Session complete' })).toBeVisible({ timeout: 16_000 });
  await page.getByRole('link', { name: 'See the sample week' }).click();
  await expect(page.locator('.week-sample')).toHaveText('Sample data');
  await expect(page.locator('.week-day.is-recorded')).toHaveCount(7);
  expect(firebase).toEqual([]);
});

test('settings save preferences and ask before deleting the profile', async ({ page }) => {
  const uid = await signUp(page, 'Noor');
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Nour');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.settings-value')).toHaveText('Nour');

  const pattern = page.getByRole('radiogroup', { name: 'Default session length' });
  await pattern.getByRole('radio', { name: '50/10' }).press('ArrowLeft');
  await expect(pattern.getByRole('radio', { name: '25/5' })).toBeChecked();
  await page.getByRole('link', { name: 'Daily goals' }).click();
  await expect(page.getByRole('radio', { name: '25/5' })).toBeChecked();
  await page.getByRole('group', { name: 'Study', exact: true }).getByRole('button', { name: 'More' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.getByRole('switch', { name: 'Pause motion' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'paused');
  await page.getByRole('radio', { name: 'Français' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await page.reload();
  await expect(page.getByRole('radio', { name: '25/5' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Français' })).toBeChecked();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'paused');

  const deleteButton = page.locator('.settings-reset');
  await deleteButton.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(deleteButton).toBeFocused();
  expect(await fsGet(`users/${uid}`)).toMatchObject({ name: 'Nour', lang: 'fr', goals: { studyH: 3.5, pattern: '25/5' } });
  await deleteButton.click();
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(await fsGet(`users/${uid}`)).toBeNull();
});
