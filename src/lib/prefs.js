/* Per-device preferences in localStorage. Every access is wrapped: private browsing or a full
   quota must never break the page, it only means the choice is not remembered. */

const USER = 'daira.user';
const MOTION = 'daira.motion';
const LANG = 'daira.lang';

function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key, value) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* not remembered, nothing else to do */ }
}

/* The saved user: { uid, name, lang }. Decides the route guards without waiting for the network. */
export function getUser() {
  try {
    const u = JSON.parse(read(USER));
    return u && typeof u.uid === 'string' ? u : null;
  } catch {
    return null;
  }
}
export function setUser(user) {
  write(USER, user ? JSON.stringify(user) : null);
}

export function isMotionPaused() {
  return read(MOTION) === 'paused';
}
export function setMotionPaused(paused) {
  write(MOTION, paused ? 'paused' : null);
  const el = document.documentElement;
  if (paused) el.setAttribute('data-motion', 'paused');
  else el.removeAttribute('data-motion');
}

/* The week whose new personal best already rippled on «My week»: the ripple plays once per week. */
const RIPPLE = 'daira.ripple';
export function rippledFor(weekId) {
  return read(RIPPLE) === weekId;
}
export function setRippled(weekId) {
  write(RIPPLE, weekId);
}

/* "Delete my data": forget everything this device remembers about the user. */
export function clearAll() {
  write(USER, null);
  write(MOTION, null);
  write(LANG, null);
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith('daira.')) localStorage.removeItem(k);
    }
    sessionStorage.clear();
  } catch { /* nothing stored */ }
}
