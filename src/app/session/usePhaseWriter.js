/* The circle's stored phase follows its clock (ADR-004): when the clock says the break or the end has
   come, the phones in the session write it, taking turns (useTurnOrder): the first at once, the next 1.5 s
   later if the change has not shown up by then, and so on. Only with a measured clock offset, so a phone
   that is minutes ahead never ends a phase early for everyone (the rules refuse an early phase too). */
import { useEffect, useState } from 'react';
import { advancePhase } from '../../firebase/api.js';
import { clockMeasured, onClockChange } from '../../firebase/clock.js';
import { turnDelay } from '../../lib/turns.js';

function useClockMeasured() {
  const [measured, setMeasured] = useState(clockMeasured);
  useEffect(() => {
    if (measured) return undefined;
    return onClockChange(() => setMeasured(clockMeasured()));
  }, [measured]);
  return measured;
}

/* `sid`: the session this page shows; `sessionId` and `stored`: the circle's current session and stored
   phase; `target`: the phase the clock says it is ('idle' once the session is over). */
export function usePhaseWriter({ code, uid, sid, sessionId, stored, target, order }) {
  const measured = useClockMeasured();
  useEffect(() => {
    if (!sid || sessionId !== sid || !measured || target === stored) return undefined;
    const write = () => advancePhase(code, sid, target); // never throws: if it fails, the next phone writes
    const wait = turnDelay(order.current, uid);
    if (!wait) { write(); return undefined; }
    const timer = setTimeout(write, wait);
    return () => clearTimeout(timer);
  }, [code, uid, sid, sessionId, stored, target, measured, order]);
}
