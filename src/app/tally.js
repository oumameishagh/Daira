/* What this phone counts for itself during one session (brief §19): the milliseconds its page was visible
   during focus and during break, the times it was left, and how much of that has already gone to the
   day. Kept in sessionStorage under the session's id, so a reload carries on where it was and never adds
   the same minutes twice. If sessionStorage is unavailable, the count lives only as long as the page. */

const PREFIX = 'daira.tally.';
const EMPTY = { focusMs: 0, breakMs: 0, leaves: 0, addedFocusMs: 0, addedBreakMs: 0, closed: false };

const num = (v) => (typeof v === 'number' && isFinite(v) && v > 0 ? v : 0);

export function readTally(sessionId) {
  try {
    const t = JSON.parse(sessionStorage.getItem(PREFIX + sessionId));
    if (t && typeof t === 'object') {
      return {
        focusMs: num(t.focusMs), breakMs: num(t.breakMs), leaves: num(t.leaves),
        addedFocusMs: num(t.addedFocusMs), addedBreakMs: num(t.addedBreakMs), closed: t.closed === true,
      };
    }
  } catch { /* nothing stored, or storage refused */ }
  return { ...EMPTY };
}

export function saveTally(sessionId, tally) {
  try { sessionStorage.setItem(PREFIX + sessionId, JSON.stringify(tally)); } catch { /* kept in memory only */ }
}

/* A session this page was in and whose end it has not handled yet (the page reloaded after the end). */
export function hasOpenTally(sessionId) {
  try {
    const raw = sessionStorage.getItem(PREFIX + sessionId);
    return !!raw && !readTally(sessionId).closed;
  } catch {
    return false;
  }
}

/* Close the tally: what is left to add to the day, in minutes (two decimals), and the totals for the
   summary. A second close (after rejoining, then ending again) returns only what came since. */
export function closeTally(sessionId, tally) {
  const toMin = (ms) => Math.round(ms / 600) / 100;
  const studyMin = toMin(tally.focusMs - tally.addedFocusMs);
  const breakMin = toMin(tally.breakMs - tally.addedBreakMs);
  const closed = { ...tally, addedFocusMs: tally.focusMs, addedBreakMs: tally.breakMs, closed: true };
  saveTally(sessionId, closed);
  return { studyMin: Math.max(0, studyMin), breakMin: Math.max(0, breakMin), tally: closed };
}
