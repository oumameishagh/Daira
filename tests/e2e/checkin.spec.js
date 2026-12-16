/* The evening check-in offline (ADR-007): the answers are saved on the device at once, and the score's
   follow-up (which needs the server) never makes the day look unsaved. */
import { test, expect, newPhone, signUp, goOffline, eveningZone } from './helpers.js';

test('a check-in saved offline says the day is saved, and never that it failed', async ({ browser, errors }) => {
  test.setTimeout(60_000);
  const phone = await newPhone(browser, errors, 'A', { timezoneId: eveningZone() });
  await signUp(phone, 'Nour');

  await goOffline(phone);
  await phone.locator('.checkin-card').getByRole('button', { name: 'Answer 2 questions' }).click();
  const sheet = phone.getByRole('dialog', { name: 'How was your day?' });
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(sheet.getByRole('status')).toHaveText('Your day is saved.');

  // Past the wait for the server (5 s) and the score's follow-up: still no error.
  await phone.waitForTimeout(8000);
  await expect(sheet.getByRole('alert')).toHaveCount(0);
  await goOffline(phone, false);
});
