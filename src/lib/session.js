/* A circle's session, derived from `startedAt` and the two lengths at a given server time, never from a
   local counter: every phone that asks at the same moment gets the same answer. A session nobody ended
   simply runs out (phase idle), so a stale `phase: 'focus'` never blocks the circle. */

export function toMillis(t) {
  if (t == null) return null;
  if (typeof t === 'number') return t;
  if (t instanceof Date) return t.getTime();
  if (typeof t.toMillis === 'function') return t.toMillis(); // Firestore Timestamp
  return null;
}

const IDLE = Object.freeze({ phase: 'idle', live: false, sessionId: null, progress: 0, phaseEndsAt: null, startedAt: null });

/* → { phase: 'idle' | 'focus' | 'break', live, sessionId, startedAt, progress (0..1 within the phase),
       phaseEndsAt (server ms, null while the start time is still on its way to the server) } */
export function sessionState(circle, now) {
  if (!circle || !circle.sessionId || (circle.phase !== 'focus' && circle.phase !== 'break')) return IDLE;
  const focusMs = Math.max(0, Number(circle.focusMin) || 0) * 60000;
  const breakMs = Math.max(0, Number(circle.breakMin) || 0) * 60000;
  const base = { live: true, sessionId: circle.sessionId };
  const start = toMillis(circle.startedAt);
  if (start == null) return { ...base, phase: 'focus', startedAt: null, progress: 0, phaseEndsAt: null }; // just written
  const t = Math.max(0, now - start); // a phone slightly behind the server sees the session at its first second
  if (t < focusMs) return { ...base, phase: 'focus', startedAt: start, progress: t / focusMs, phaseEndsAt: start + focusMs };
  if (t < focusMs + breakMs) {
    return { ...base, phase: 'break', startedAt: start, progress: (t - focusMs) / breakMs, phaseEndsAt: start + focusMs + breakMs };
  }
  return IDLE;
}

const lengths = (circle) => ({
  focusMs: Math.max(0, Number(circle && circle.focusMin) || 0) * 60000,
  breakMs: Math.max(0, Number(circle && circle.breakMin) || 0) * 60000,
});

/* When the circle's session runs out (server ms), or null before its start time is known. */
export function sessionEnd(circle) {
  const start = toMillis(circle && circle.startedAt);
  if (start == null) return null;
  const { focusMs, breakMs } = lengths(circle);
  return start + focusMs + breakMs;
}

/* How much of the stretch [from, to) (server ms) fell inside the session's focus and inside its break:
   what a phone adds to its own count for a stretch its page was visible. Time before the start or after
   the end counts for nothing. */
export function splitSpan(circle, from, to) {
  const start = toMillis(circle && circle.startedAt);
  if (start == null || !(to > from)) return { focusMs: 0, breakMs: 0 };
  const { focusMs, breakMs } = lengths(circle);
  const overlap = (a, b) => Math.max(0, Math.min(to, b) - Math.max(from, a));
  return { focusMs: overlap(start, start + focusMs), breakMs: overlap(start + focusMs, start + focusMs + breakMs) };
}
