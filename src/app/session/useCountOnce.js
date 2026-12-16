/* A completed session counts once for the circle's week (ADR-004). The phones take the same turns as for
   the phase (useTurnOrder); a phone that sees it counted already does nothing, and one that leaves the
   summary before its turn counts at once on the way out (the transaction and the rules still keep the
   week to one count per session). Only for a session that ran out, not for "End session". */
import { useEffect, useRef } from 'react';
import { countSession } from '../../firebase/api.js';
import { turnDelay } from '../../lib/turns.js';

/* `summary`: the summary this page shows, or null; `counted`: whether the week lists its session already. */
export function useCountOnce({ code, uid, summary, counted, order }) {
  const due = !!(summary && summary.natural && !counted);
  const weekId = due ? summary.weekId : null;
  const sessionId = due ? summary.sessionId : null;
  const later = useRef(null); // the count waiting for this phone's turn
  useEffect(() => {
    later.current = null;
    if (!weekId) return undefined;
    const count = () => {
      later.current = null;
      countSession(code, weekId, sessionId); // never throws: if it fails, the next phone counts
    };
    const wait = turnDelay(order.current, uid);
    if (!wait) { count(); return undefined; }
    later.current = count;
    const timer = setTimeout(count, wait);
    return () => clearTimeout(timer);
  }, [code, uid, weekId, sessionId, order]);
  useEffect(() => () => { if (later.current) later.current(); }, []);
}
