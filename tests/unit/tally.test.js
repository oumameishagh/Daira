import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeTally, hasOpenTally, readTally, saveTally } from '../../src/app/tally.js';

/* sessionStorage for the node test environment. */
function storage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}

const SID = 'a1b2c3d4e5f60718';
const MIN = 60000;

beforeEach(() => { globalThis.sessionStorage = storage(); });
afterEach(() => { delete globalThis.sessionStorage; });

describe('the tally of one session', () => {
  it('starts empty and open', () => {
    expect(readTally(SID)).toEqual({ focusMs: 0, breakMs: 0, leaves: 0, addedFocusMs: 0, addedBreakMs: 0, closed: false });
    expect(hasOpenTally(SID)).toBe(false); // nothing stored: this page was never in the session
  });

  it('carries over a reload', () => {
    saveTally(SID, { ...readTally(SID), focusMs: 12 * MIN, leaves: 1 });
    expect(readTally(SID)).toMatchObject({ focusMs: 12 * MIN, leaves: 1, closed: false });
    expect(hasOpenTally(SID)).toBe(true);
  });

  it('reads anything else as nothing', () => {
    sessionStorage.setItem('daira.tally.' + SID, JSON.stringify({ focusMs: -5, breakMs: 'x', leaves: Infinity, closed: 'yes' }));
    expect(readTally(SID)).toEqual({ focusMs: 0, breakMs: 0, leaves: 0, addedFocusMs: 0, addedBreakMs: 0, closed: false });
    sessionStorage.setItem('daira.tally.' + SID, '{not json');
    expect(readTally(SID).focusMs).toBe(0);
  });

  it('closes once: the minutes to add, then nothing more', () => {
    const tally = { ...readTally(SID), focusMs: 25 * MIN, breakMs: 5 * MIN, leaves: 2 };
    const first = closeTally(SID, tally);
    expect(first).toMatchObject({ studyMin: 25, breakMin: 5 });
    expect(first.tally).toMatchObject({ addedFocusMs: 25 * MIN, addedBreakMs: 5 * MIN, closed: true, leaves: 2 });
    expect(hasOpenTally(SID)).toBe(false);
    const again = closeTally(SID, readTally(SID));
    expect(again).toMatchObject({ studyMin: 0, breakMin: 0 });
  });

  it('after rejoining, a second close adds only what came since', () => {
    closeTally(SID, { ...readTally(SID), focusMs: 10 * MIN });
    const back = { ...readTally(SID), closed: false }; // the page opens the session again
    back.focusMs += 6 * MIN;
    back.breakMs += 90000;
    const second = closeTally(SID, back);
    expect(second).toMatchObject({ studyMin: 6, breakMin: 1.5 });
    expect(second.tally.focusMs).toBe(16 * MIN); // the summary still shows the whole session
  });

  it('rounds to two decimals of a minute', () => {
    expect(closeTally(SID, { ...readTally(SID), focusMs: 61234 }).studyMin).toBe(1.02);
  });

  it('works without storage, for as long as the page lives', () => {
    globalThis.sessionStorage = {
      getItem: () => { throw new Error('refused'); },
      setItem: () => { throw new Error('refused'); },
    };
    expect(() => saveTally(SID, { focusMs: MIN })).not.toThrow();
    expect(readTally(SID).focusMs).toBe(0);
    expect(hasOpenTally(SID)).toBe(false);
    expect(closeTally(SID, { ...readTally(SID), focusMs: 3 * MIN }).studyMin).toBe(3);
  });
});
