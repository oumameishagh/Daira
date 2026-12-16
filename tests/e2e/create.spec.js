/* One circle per creation (ADR-005): on a connection too slow to answer within the page's wait, "Create"
   tapped again waits on the same creation instead of making a second circle. */
import { test, expect, signUp, fsList } from './helpers.js';

test('a slow creation, tapped again after the wait ran out, makes one circle and shows it', async ({ page }) => {
  test.setTimeout(90_000);
  const uid = await signUp(page, 'Mariam');

  // Every transaction's commit reaches Firestore 10 s late: longer than the page waits (8 s).
  await page.route(/documents:commit/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 10_000));
    await route.continue();
  });

  await page.locator('.empty-state').getByRole('button', { name: 'Create a circle' }).click();
  const sheet = page.getByRole('dialog', { name: 'Create or join a circle' });
  const name = sheet.locator('input.dr-input');
  await name.fill('Révisions');
  await sheet.getByRole('button', { name: 'Create a circle' }).click();

  // The wait runs out: the page says so, and keeps the fields as they were sent.
  await expect(sheet.getByRole('alert')).toHaveText('Daira could not reach the internet. Check your connection and try again.', { timeout: 12_000 });
  await expect(name).toBeDisabled();
  await expect(sheet.getByRole('button', { name: 'More' })).toBeDisabled();

  // Tapped again: it waits on the same creation, which goes through.
  await sheet.getByRole('button', { name: 'Create a circle' }).click();
  await expect(sheet.locator('.code-xl')).toHaveText(/^[A-Z2-9]{4}$/, { timeout: 15_000 });
  await expect(sheet.locator('.created-name')).toHaveText('Révisions');
  const code = (await sheet.locator('.code-xl').textContent()).trim();

  // One circle for this user, the one shown.
  const mine = (await fsList('circles')).filter((c) => c.hostId === uid);
  expect(mine.map((c) => [c.id, c.name])).toEqual([[code, 'Révisions']]);
});
