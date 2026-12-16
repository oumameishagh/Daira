/* What this phone counts of the session `sid` (ADR-004, brief §19): from the moment the page shows the
   session, its visible time, split into focus and break by server time; the stretch itself is measured
   with performance.now(), so a correction of the clock offset never adds or removes time. Saved in
   sessionStorage (app/tally.js), so a reload carries on. Meanwhile it tells the circle: in the session
   (status = phase), out of the circle when the page is hidden, back when it shows again, and a heartbeat
   every minute while visible.

   Returns { done, settle }. settle() ends this phone's session once: the minutes not added yet go to today
   and the member is back to idle; it returns { at, tally } for the summary. `done` (a ref) turns true then,
   and is shared with the page: after it nothing is counted, marked or announced again. The session is
   settled in three ways: by the page ("End session" calls settle()); here, once `over` (its time ran out,
   or the circle moved on), then onOver({ at, tally }) tells the page; and on leaving the page while it runs
   (the back button). A reload does not unmount the page, so the count carries on after it. */
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';
import { addSessionMinutes, enterSession, heartbeat, markLeft, markStatus } from '../../firebase/api.js';
import { serverNow } from '../../firebase/clock.js';
import { splitSpan } from '../../lib/session.js';
import { closeTally, readTally, saveTally } from '../tally.js';

export function useSessionTally({ sid, uid, code, name, phase, sessionCircle, over, onOver }) {
  const done = useRef(false);
  // The latest phase, session circle and name, for the listeners below (set before any of them can run).
  const latest = useRef({ phase, sessionCircle, name });
  useLayoutEffect(() => { latest.current = { phase, sessionCircle, name }; });
  const tallyRef = useRef(null);
  const flushRef = useRef(() => {});

  useEffect(() => {
    if (!sid) return undefined;
    const tally = { ...readTally(sid), closed: false }; // after a reload, or back in after ending early
    tallyRef.current = tally;
    saveTally(sid, tally);
    let mark = document.visibilityState === 'visible' ? performance.now() : null; // visible since, or null
    const flush = () => {
      if (mark === null || done.current) return;
      const p = performance.now(), to = serverNow();
      const add = splitSpan(latest.current.sessionCircle, to - (p - mark), to);
      tally.focusMs += add.focusMs;
      tally.breakMs += add.breakMs;
      mark = p;
      saveTally(sid, tally);
    };
    flushRef.current = flush;

    enterSession(uid, code, { sessionId: sid, status: mark !== null ? latest.current.phase : 'left', name: latest.current.name });
    const onVisibility = () => {
      if (done.current) return;
      if (document.visibilityState === 'hidden') {
        flush();
        mark = null;
        tally.leaves += 1;
        saveTally(sid, tally);
        markLeft(uid, code);
      } else {
        mark = performance.now();
        markStatus(uid, code, latest.current.phase);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flush);
    const tick = setInterval(flush, 5000);
    const beat = setInterval(() => { if (document.visibilityState === 'visible') heartbeat(uid, code); }, 60000);
    return () => {
      flush();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flush);
      clearInterval(tick);
      clearInterval(beat);
    };
  }, [sid, uid, code]);

  const settle = useCallback(() => {
    flushRef.current();
    done.current = true;
    const { studyMin, breakMin, tally } = closeTally(sid, tallyRef.current || readTally(sid));
    const at = new Date();
    markStatus(uid, code, 'idle');
    addSessionMinutes(uid, { studyMin, breakMin }, at).catch(() => { /* saved on the device; the score follows later */ });
    return { at, tally };
  }, [sid, uid, code]);

  // The session is over: settled, then the page opens its summary (declared after the tally effect, so a
  // page reloaded after the end has reopened its tally before settling it).
  const announce = useEffectEvent((result) => onOver(result));
  useEffect(() => {
    if (over && sid && !done.current) announce(settle());
  }, [over, sid, settle]);

  // Unmounted while the session runs: settled as "End session" would (declared after the tally effect, so
  // its cleanup has flushed the last visible stretch first).
  const onLeave = useRef(null);
  useLayoutEffect(() => { onLeave.current = () => { if (sid && !done.current) settle(); }; });
  useEffect(() => () => onLeave.current(), []);

  return { done, settle };
}
