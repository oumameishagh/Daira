/* Small hooks shared by the app pages: live Firestore reads, visibility on screen, and a ticking clock. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { fb } from '../firebase/init.js';
import { onClockChange, serverNow } from '../firebase/clock.js';
import { getUser, setUser } from '../lib/prefs.js';
import { sessionState } from '../lib/session.js';

/* Live data of one document: { data, ready, error }. `path` is an array like ['users', uid], or null to
   pause listening (the last data stays). */
export function useDocData(path) {
  const key = path ? path.join('/') : null;
  const [state, setState] = useState({ data: null, ready: !key, error: null });
  useEffect(() => {
    if (!key) { setState((s) => ({ ...s, ready: true })); return undefined; } // paused: keep the last data
    setState((s) => ({ ...s, ready: false }));
    return onSnapshot(
      doc(fb().db, key),
      // 'estimate': a serverTimestamp() just written reads as the local time until the server's arrives
      (snap) => setState({ data: snap.exists() ? snap.data({ serverTimestamps: 'estimate' }) : null, ready: true, error: null }),
      (error) => setState({ data: null, ready: true, error }),
    );
  }, [key]);
  return state;
}

/* Live documents of a collection, optionally filtered by one where() clause:
   useCollection(['circles'], ['members', 'array-contains', uid]) → { docs: [{ id, ...data }], ready, error }. */
export function useCollection(path, filter) {
  const key = path ? path.join('/') + (filter ? '?' + filter.join(' ') : '') : null;
  const [state, setState] = useState({ docs: [], ready: !key, error: null });
  useEffect(() => {
    if (!key) { setState((s) => ({ ...s, ready: true })); return undefined; } // paused: keep the last docs
    const col = collection(fb().db, path.join('/'));
    const q = filter ? query(col, where(...filter)) : col;
    return onSnapshot(
      q,
      (snap) => setState({ docs: snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })), ready: true, error: null }),
      (error) => setState({ docs: [], ready: true, error }),
    );
  }, [key]); // the key encodes both path and filter
  return state;
}

/* My name (ADR-002): the profile's, else the copy this device keeps (before the profile loads, offline).
   Used to show it and in what others see (presence, joining, creating a circle). When the profile says
   otherwise (renamed on another phone), the device copy follows. `profile` is the page's own live
   users/{uid} state, if it has one: then no second listener is opened. */
export function useMyName(uid, profile) {
  const own = useDocData(uid && !profile ? ['users', uid] : null);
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
