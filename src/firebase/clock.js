/* Server time on this phone. Sessions are timed from the server's startedAt, so a phone whose clock is a
   few minutes off must not see a different timer. Each heartbeat writes lastSeen: serverTimestamp(); the
   server's value, read back after the write is acknowledged, against the moment halfway through the round
   trip, gives the offset. Until the first heartbeat the offset is 0 (the phone's own clock). */
import { getDocFromCache, serverTimestamp, setDoc } from 'firebase/firestore';
import { toMillis } from '../lib/session.js';

let offset = 0;
let measured = false;
const listeners = new Set();

/* Whether the offset has been measured at least once. Until then a phone with a wrong clock must not decide
   anything for the circle (such as ending a phase). */
export function clockMeasured() {
  return measured;
}

export function serverNow() {
  return Date.now() + offset;
}

/* Called after the first measurement, and whenever one moves the offset by more than a second.
   Returns the unsubscribe function. */
export function onClockChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/* Resolves true once the offset is measured (at once if it already is), or false after `ms` without a
   measurement (offline, or no heartbeat sent yet). For a decision that must not rest on the phone's own
   clock alone, such as whether the circle's session has run out. */
export function clockReady(ms = 3000) {
  if (measured) return Promise.resolve(true);
  return new Promise((resolve) => {
    const settle = (ok) => { clearTimeout(timer); off(); resolve(ok); };
    const off = onClockChange(() => settle(true));
    const timer = setTimeout(() => settle(false), ms);
  });
}

/* Merge `fields` and a fresh lastSeen into `ref`, then measure the offset from that write. Resolves once the
   server has acknowledged the write (never, while offline: callers do not wait on it). */
export async function stampAndCalibrate(ref, fields = {}) {
  const t0 = Date.now();
  await setDoc(ref, { ...fields, lastSeen: serverTimestamp() }, { merge: true });
  const t1 = Date.now();
  if (t1 - t0 > 5000) return; // a slow round trip says little about the clock
  const seen = toMillis((await getDocFromCache(ref)).get('lastSeen'));
  if (seen == null) return;
  const next = seen - (t0 + t1) / 2;
  const notify = !measured || Math.abs(next - offset) > 1000;
  offset = next;
  measured = true;
  if (notify) listeners.forEach((fn) => fn());
}
