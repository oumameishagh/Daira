/* Dates in the user's local time. Days are keyed "YYYY-MM-DD"; weeks are ISO weeks ("2026-W51", Monday first).
   Arithmetic runs on UTC copies of the local calendar date, so daylight-saving changes never shift a day. */

const pad = (n) => String(n).padStart(2, '0');
const DAY_MS = 86400000;

/* Local calendar date → "YYYY-MM-DD". */
export function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/* "YYYY-MM-DD" → that day at local midnight. */
export function parseDayKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function utcOf(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
function keyOfUtc(ms) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(key, n) {
  return keyOfUtc(utcOf(key) + n * DAY_MS);
}

/* Whole days from key `a` to key `b` (negative when b is earlier). */
export function daysBetween(a, b) {
  return Math.round((utcOf(b) - utcOf(a)) / DAY_MS);
}

/* Monday = 0 … Sunday = 6. */
export function weekdayIndex(key) {
  return (new Date(utcOf(key)).getUTCDay() + 6) % 7;
}

/* ISO 8601 week id: the week belongs to the year of its Thursday. */
export function isoWeekId(date = new Date()) {
  const key = typeof date === 'string' ? date : dayKey(date);
  const thursday = new Date(utcOf(key) + (3 - weekdayIndex(key)) * DAY_MS);
  const year = thursday.getUTCFullYear();
  const week = Math.floor((thursday - Date.UTC(year, 0, 1)) / DAY_MS / 7) + 1;
  return `${year}-W${pad(week)}`;
}

/* The seven day keys, Monday to Sunday, of the ISO week containing `date`. */
export function weekKeys(date = new Date()) {
  const key = typeof date === 'string' ? date : dayKey(date);
  const monday = addDays(key, -weekdayIndex(key));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}
