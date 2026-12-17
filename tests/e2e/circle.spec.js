/* Two phones, one evening (brief §27): a circle created and joined with its code, a live session (with
   ?quick=1: 30 s of focus, 15 s of break), one phone switching apps, the summaries, the check-in, My week. */
import { isoWeekId } from '../../src/lib/time.js';
import { test, expect, newPhone, signUp, setVisible, eveningZone, dayKeyIn, fsGet, fsList, fsPut, redPixels } from './helpers.js';

const seconds = async (page) => {
  const [m, s] = (await page.locator('.session-time').textContent()).split(':').map(Number);
  return m * 60 + s;
};
const orbOf = (page, initial) => page.locator('.living-orb', { hasText: new RegExp(`^${initial}$`) });
const stats = (dialog) => dialog.locator('.summary-stat').evaluateAll((rows) => rows.map((r) => [
  r.querySelector('dt').textContent, r.querySelector('dd').textContent,
]));

/* Monday to Wednesday of last week, in the phone's time zone: three full days (4/4 each). With the records
   the app keeps of last week (12/28), My week has a best week to show. */
function lastWeek(zone) {
  const [y, m, d] = dayKeyIn(zone).split('-').map(Number);
  const today = new Date(Date.UTC(y, m - 1, d));
  const monday = new Date(today);
  monday.setUTCDate(today.getUTCDate() - ((today.getUTCDay() + 6) % 7) - 7);
  return [0, 1, 2].map((i) => new Date(monday.getTime() + i * 86_400_000).toISOString().slice(0, 10));
}

test('two phones, one evening: circle, live session, summary, check-in, My week', async ({ browser, errors }) => {
  test.setTimeout(240_000);
  const zone = eveningZone();
  const a = await newPhone(browser, errors, 'A', { timezoneId: zone });
  const b = await newPhone(browser, errors, 'B', { timezoneId: zone });
  const uidA = await signUp(a, 'Mariam');
  await signUp(b, 'Sidi');

  // Last week as the app keeps it, for My week at the end. Seeded once A's records exist (saving the goals
  // at sign-up computes them in the background), so that write cannot replace the seed; every later
  // recompute (the session's minutes, the check-in) reads the records first and keeps last week.
  await expect.poll(async () => !!(await fsGet(`users/${uidA}/records/main`)), { timeout: 10_000 }).toBe(true);
  const days = lastWeek(zone);
  for (const day of days) {
    await fsPut(`users/${uidA}/days/${day}`, { studyMin: 180, breakMin: 30, sleepH: 8, phoneFreeH: 2, score: 4 });
  }
  const lastWeekId = isoWeekId(days[0]);
  await fsPut(`users/${uidA}/records/main`, { weekScores: { [lastWeekId]: 12 }, bestWeek: 12, bestWeekId: lastWeekId, bestStreak: 3, currentStreak: 0 });
  let code;

  await test.step('A creates a circle, B joins with its code, both see each other live', async () => {
    await a.locator('.focus-links').getByRole('button', { name: 'Create a circle' }).click();
    const create = a.getByRole('dialog', { name: 'Create or join a circle' });
    await create.locator('input.dr-input').fill('L3 Réseaux');
    await create.getByRole('button', { name: 'Create a circle' }).click();
    await expect(create.locator('.code-xl')).toHaveText(/^[A-Z2-9]{4}$/);
    code = (await create.locator('.code-xl').textContent()).trim();
    await create.getByRole('button', { name: 'Open the circle' }).click();
    await expect(a).toHaveURL(new RegExp(`/circle/${code}$`));

    await b.locator('.focus-links').getByRole('button', { name: 'Join with a code' }).click();
    const join = b.getByRole('dialog', { name: 'Create or join a circle' });
    await join.locator('.dr-code-box').first().focus();
    await b.keyboard.type(code);
    await join.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(b).toHaveURL(new RegExp(`/circle/${code}$`));

    await expect(a.locator('.member-row .member-name')).toHaveText(['Mariam (you)', 'Sidi']);
    await expect(b.locator('.member-row .member-name')).toHaveText(['Mariam', 'Sidi (you)']);
    await expect(a.locator('.living-orb')).toHaveCount(2);
    await expect(b.locator('.living-orb')).toHaveCount(2);
  });

  await test.step('Start moves both phones into the session; both timers show the same time', async () => {
    await a.goto(`/circle/${code}?quick=1`);
    await a.getByRole('button', { name: 'Start session' }).click();
    await expect(a).toHaveURL(/\/session$/);
    await expect(b).toHaveURL(/\/session$/);
    await expect(a.locator('.session-time')).toBeVisible();
    await expect(b.locator('.session-time')).toBeVisible();
    await a.waitForTimeout(1500);
    const [ta, tb] = await Promise.all([seconds(a), seconds(b)]);
    expect(Math.abs(ta - tb)).toBeLessThanOrEqual(1);
    await a.screenshot({ path: test.info().outputPath('after-session-together.jpg'), type: 'jpeg', quality: 88 });
  });

  await test.step('B switches apps: grey on A within 2 s with a toast; coming back restores it', async () => {
    await setVisible(b, false);
    await expect(orbOf(a, 'S')).toHaveClass(/is-left/, { timeout: 2000 });
    await expect(a.locator('.dr-toast', { hasText: 'Sidi · away from Daira' })).toBeVisible({ timeout: 2000 });
    expect(await redPixels(a), 'the "left" state is grey, never red').toBe(0);
    await setVisible(b, true);
    await expect(orbOf(a, 'S')).toHaveClass(/is-focus/, { timeout: 2000 });
    await expect(a.locator('.dr-toast', { hasText: 'Sidi · here again' })).toBeVisible({ timeout: 2000 });
  });

  await test.step('the break starts on both phones together, and a phone writes it to the circle', async () => {
    await expect(a.locator('.session-phase')).toHaveText('Break', { timeout: 40_000 });
    await expect(b.locator('.session-phase')).toHaveText('Break', { timeout: 2000 });
    await expect.poll(async () => (await fsGet(`circles/${code}`)).phase, { timeout: 10_000 }).toBe('break');
  });

  const summaryA = a.getByRole('dialog', { name: 'You finished the session!' });
  await test.step('both summaries: focus minutes, times left, the circle +1 exactly once', async () => {
    const summaryB = b.getByRole('dialog', { name: 'You finished the session!' });
    await expect(summaryA).toBeVisible({ timeout: 30_000 });
    await expect(summaryB).toBeVisible({ timeout: 3000 });
    const [sa, sb] = [await stats(summaryA), await stats(summaryB)];
    expect(sa.map(([label]) => label)).toEqual(['Focus minutes', 'Times away from the screen', 'Circle progress']);
    expect(sa[0][1]).toMatch(/^\d+$/);
    expect([sa[1][1], sb[1][1]]).toEqual(['0', '1']);
    expect([sa[2][1], sb[2][1]]).toEqual(['+1 → 1/10', '+1 → 1/10']);
    await expect(summaryB.getByText('Life interrupts. You can always find your focus again.')).toBeVisible();
    await expect(summaryA.getByText('Life interrupts. You can always find your focus again.')).toHaveCount(0);
    await expect.poll(async () => (await fsList(`circles/${code}/weeks`)).map((w) => [w.sessionsDone, (w.countedSessions || []).length]))
      .toEqual([[1, 1]]);
    await expect.poll(async () => (await fsGet(`circles/${code}`)).phase, { timeout: 10_000 }).toBe('idle');
  });

  await test.step('the evening check-in completes the day\'s wheel', async () => {
    await summaryA.getByRole('button', { name: 'Done' }).click();
    await expect(a).toHaveURL(/\/home$/);
    await a.locator('.checkin-card').getByRole('button', { name: 'Two quick questions' }).click();
    const sheet = a.getByRole('dialog', { name: 'Take a moment for today' });
    const phoneFree = sheet.locator('.sheet-field', { hasText: 'How much time did you spend away from your phone today, outside of study?' });
    await phoneFree.getByRole('button', { name: 'More' }).click();
    await phoneFree.getByRole('button', { name: 'More' }).click();
    await expect(phoneFree.locator('.dr-stepper-value')).toHaveText('1 h');
    await expect(sheet.locator('.sheet-field', { hasText: 'How many hours did you sleep last night?' }).locator('.dr-stepper-value')).toHaveText('7 h');
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(sheet.getByRole('status')).toHaveText('Your check-in is saved. Thanks for taking a moment for yourself.');
    await expect(sheet.locator('.dr-dot-sleep')).toHaveCount(40);
    await expect(sheet.locator('.dr-dot-phone-free')).toHaveCount(40);
    await expect(sheet.locator('.dr-dot-breaks')).toHaveCount(40);
    await expect(sheet.locator('.checkin-score')).toHaveText('3/4');
    await sheet.getByRole('button', { name: 'Done' }).click();
  });

  await test.step('My week: the score out of 28, the best week, the streak, the circle challenge', async () => {
    await a.getByRole('navigation').getByRole('link', { name: 'My week' }).click();
    await expect(a).toHaveURL(/\/week$/);
    await expect(a.locator('.week-score-value')).toHaveText('3/28');
    await expect(a.locator('.week-best')).toHaveText('Best week 12/28');
    await expect(a.locator('.week-streak-card .card-title').first()).toHaveText('One balanced day is enough to start a streak');
    await expect(a.locator('.week-day.is-recorded .week-day-value')).toHaveText('3/4');
    const challenge = a.locator('.week-section .dr-progress');
    await expect(challenge.locator('.dr-progress-label')).toHaveText('L3 Réseaux');
    await expect(challenge.locator('.dr-progress-value')).toHaveText('1/10');
  });
});
