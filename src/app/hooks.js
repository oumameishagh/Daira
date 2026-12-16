/* Small hooks shared by the app pages: my name, visibility on screen, a ticking clock, the wake lock. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { clockMeasured, onClockChange, serverNow } from '../firebase/clock.js';
import { useCollection, useDocData } from '../firebase/live.js';
import { useProfile } from './data.js';
import { getUser, setUser } from '../lib/prefs.js';
import { sessionState } from '../lib/session.js';

/* My name (ADR-002): the profile's, else the copy this device keeps (before the profile loads, offline).
   Used to show it and in what others see (presence, joining, creating a circle). When the profile says
   otherwise (renamed on another phone), the device copy follows. `profile` is the page's own
   useProfile(uid) state, if it has one: then no second listener is opened. */
export function useMyName(uid, profile) {
  const own = useProfile(uid && !profile ? uid : null);
  const data = (profile || own).data;
  const saved = data && typeof data.name === 'string' && data.name ? data.name : null;
  useEffect(() => {
    const device = getUser();
    if (saved && device && device.uid === uid && device.name !== saved) setUser({ uid, name: saved });
  }, [uid, saved]);
  if (saved) return saved;
  const device = getUser();
  return device && device.uid === uid ? device.name : '';
}

/* True while the element is on screen (or close to it): live listeners only for what is in view. */
export function useInView(rootMargin = '120px') {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setInView(true); return undefined; }
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);
  return [ref, inView];
}

/* Server time for a page that shows a circle's session: refreshed every `every` ms while a session runs
   (10 s on the circle page, 1 s for the session timer), at the exact moment a phase ends, and every 30 s
   otherwise (heartbeats going stale). */
export function useSessionNow(circle, every = 10000) {
  const [, setTick] = useState(0);
  const now = serverNow(); // read on every render: fresh whenever the circle changes, not only on the timer
  const st = sessionState(circle, now);
  useEffect(() => {
    let wait = 30000;
    if (st.live) wait = st.phaseEndsAt ? Math.max(50, Math.min(every, st.phaseEndsAt - serverNow() + 50)) : Math.min(every, 1000);
    const id = setTimeout(() => setTick((x) => x + 1), wait);
    return () => clearTimeout(id);
  });
  useEffect(() => onClockChange(() => setTick((x) => x + 1)), []); // the first measurement on a phone whose clock is off
  return now;
}

/* The inline size of an element, kept up to date (sizes a ring to its column). A callback ref, so it
   follows the element even when the page swaps it (a loader giving way to the real layout). */
export function useWidth(fallback = 320) {
  const [width, setWidth] = useState(fallback);
  const observer = useRef(null);
  const ref = useCallback((el) => {
    if (observer.current) { observer.current.disconnect(); observer.current = null; }
    if (!el) return;
    setWidth(el.clientWidth || fallback);
    if (typeof ResizeObserver === 'undefined') return;
    observer.current = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.current.observe(el);
  }, [fallback]);
  useEffect(() => () => { if (observer.current) observer.current.disconnect(); }, []);
  return [ref, width];
}

/* The current time, refreshed every `ms` (the greeting switches at 18:00 without a reload). */
export function useNow(ms = 60000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/* Keep the screen on while `active`, asking again each time the page comes back (the browser drops the
   lock when the page is hidden). Not available over plain http (LAN testing): the screen may then sleep. */
export function useWakeLock(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return undefined;
    let lock = null;
    let stopped = false;
    async function request() {
      if (document.visibilityState !== 'visible') return;
      try {
        const l = await navigator.wakeLock.request('screen');
        if (stopped) l.release().catch(() => {});
        else lock = l;
      } catch { /* refused (battery saver, permissions): nothing else to do */ }
    }
    request();
    const onShow = () => { if (document.visibilityState === 'visible') request(); };
    document.addEventListener('visibilitychange', onShow);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', onShow);
      if (lock) lock.release().catch(() => {});
    };
  }, [active]);
}

/* True once this phone's clock offset is measured, or after 4 s without an answer (offline). Until then
   a phone whose clock is wrong must not conclude the session is over. */
export function useClockSettled() {
  const [ok, setOk] = useState(clockMeasured);
  useEffect(() => {
    if (ok) return undefined;
    const off = onClockChange(() => setOk(true));
    const id = setTimeout(() => setOk(true), 4000);
    return () => { off(); clearTimeout(id); };
  }, [ok]);
  return ok;
}

// Until every page reads through app/data.js (#45, #46).
export { useCollection, useDocData };
