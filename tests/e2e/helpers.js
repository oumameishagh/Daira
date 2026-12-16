/* Shared pieces of the end-to-end tests: the console-error guard, phones, the Firestore emulator. */
import { test as base, expect } from '@playwright/test';

/* "No console errors" (brief §27): every console error and uncaught exception fails the test it happened in.
   Google Fonts is left out (a third-party file; without internet the page falls back to the system fonts),
   and so is a page the test breaks on purpose: taken offline, or its scripts blocked (see expectFailures). */
const IGNORED = /fonts\.(googleapis|gstatic)\.com/;

export function track(page, errors, label = '') {
  const tag = label ? `${label}: ` : '';
  page.on('console', (msg) => {
    if (msg.type() !== 'error' || page.daira_failing) return;
    if (IGNORED.test(`${msg.text()} ${msg.location().url || ''}`)) return;
    errors.push(tag + msg.text());
  });
  page.on('pageerror', (err) => {
    if (!page.daira_failing) errors.push(tag + err.message);
  });
}

export const test = base.extend({
  errors: async ({}, use) => { await use([]); },
  page: async ({ page, errors }, use) => {
    track(page, errors);
    await use(page);
  },
  noConsoleErrors: [async ({ errors }, use) => {
    await use();
    expect(errors, 'console errors').toEqual([]);
  }, { auto: true }],
});
export { expect };

/* From here on, failed loads and their errors are what the test asked for: they are not counted. */
export function expectFailures(page, on = true) {
  page.daira_failing = on;
}

export async function goOffline(page, offline = true) {
  // Back online, errors count again only once the network is: a retry that failed while offline (Firestore
  // keeps trying) must not be counted against the test.
  if (offline) expectFailures(page, true);
  await page.context().setOffline(offline);
  if (!offline) expectFailures(page, false);
}

/* A phone: its own browser context (own storage, own sign-in), 390 × 844 by default. */
export async function newPhone(browser, errors, label, options = {}) {
  const { width = 390, height = 844, ...rest } = options;
  const ctx = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    locale: 'en-US',
    viewport: { width, height },
    isMobile: true,
    hasTouch: true,
    ...rest,
  });
  const page = await ctx.newPage();
  track(page, errors, label);
  return page;
}

/* A new visitor's way in: /start, a name, the goals as they are, then /home. */
export async function signUp(page, name) {
  await page.goto('/start');
  await page.locator('input').fill(name);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/\/goals$/, { timeout: 15_000 });
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page).toHaveURL(/\/home$/, { timeout: 15_000 });
  return page.evaluate(() => JSON.parse(localStorage.getItem('daira.user')).uid);
}

/* Switching apps, as the page sees it. A headless browser keeps every page visible, so the test sets
   document.visibilityState and fires visibilitychange, exactly what the browser does on a real phone. */
export function setVisible(page, visible) {
  return page.evaluate((v) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'visible' : 'hidden') });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => !v });
    document.dispatchEvent(new Event('visibilitychange'));
  }, visible);
}

/* A time zone where it is 20:xx right now, for the evening check-in (shown after 19:00) on the real clock.
   Etc/GMT names have the sign reversed: Etc/GMT-3 is UTC+3. */
export function eveningZone() {
  const utc = new Date().getUTCHours();
  for (let offset = -12; offset <= 14; offset++) {
    if ((utc + offset + 24) % 24 !== 20) continue;
    return offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`;
  }
  throw new Error('no time zone at 20:00');
}

/* "YYYY-MM-DD" of a date in a time zone, the way the app keys its days. */
export function dayKeyIn(timeZone, date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

/* Pixels whose hue is red (345°–15°) and clearly coloured. Rose (#D6588F) sits at 334°, so it never counts. */
export async function redPixels(page) {
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const canvas = new OffscreenCanvas(img.width, img.height);
    const g = canvas.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data;
    let red = 0;
    for (let i = 0; i < d.length; i += 4) {
      const [r, gr, b] = [d[i], d[i + 1], d[i + 2]];
      const max = Math.max(r, gr, b), chroma = max - Math.min(r, gr, b);
      if (chroma <= 60 || max !== r) continue;
      const hue = (60 * ((gr - b) / chroma) + 360) % 360;
      if (hue >= 345 || hue <= 15) red++;
    }
    return red;
  }, png);
}

/* ---------- the Firestore emulator, as an administrator ("Bearer owner" passes the rules) ---------- */
const FS = 'http://127.0.0.1:8080/v1/projects/demo-daira/databases/(default)/documents/';
const ADMIN = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };

const encode = (v) => (v === null ? { nullValue: null }
  : Array.isArray(v) ? { arrayValue: { values: v.map(encode) } }
  : v instanceof Date ? { timestampValue: v.toISOString() }
  : typeof v === 'string' ? { stringValue: v }
  : typeof v === 'boolean' ? { booleanValue: v }
  : Number.isInteger(v) ? { integerValue: String(v) }
  : typeof v === 'number' ? { doubleValue: v }
  : { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encode(x)])) } });

const decode = (v) => ('stringValue' in v ? v.stringValue
  : 'integerValue' in v ? Number(v.integerValue)
  : 'doubleValue' in v ? v.doubleValue
  : 'booleanValue' in v ? v.booleanValue
  : 'timestampValue' in v ? v.timestampValue
  : 'nullValue' in v ? null
  : 'arrayValue' in v ? (v.arrayValue.values || []).map(decode)
  : 'mapValue' in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, decode(x)]))
  : v);

export async function fsPut(path, data) {
  const res = await fetch(FS + path, { method: 'PATCH', headers: ADMIN, body: JSON.stringify({ fields: encode(data).mapValue.fields }) });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
}

export async function fsGet(path) {
  const res = await fetch(FS + path, { headers: ADMIN });
  if (res.status === 404) return null;
  const body = await res.json();
  return decode({ mapValue: { fields: body.fields || {} } });
}

export async function fsList(path) {
  const res = await fetch(FS + path, { headers: ADMIN });
  const body = await res.json();
  return (body.documents || []).map((d) => ({ id: d.name.split('/').pop(), ...decode({ mapValue: { fields: d.fields || {} } }) }));
}
