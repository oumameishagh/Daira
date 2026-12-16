import { describe, expect, it } from 'vitest';
import { sessionEnd, sessionState, splitSpan, toMillis } from '../../src/lib/session.js';
import { memberStatus, studyingCount } from '../../src/app/presence.js';
import { randomId } from '../../src/lib/code.js';

const T0 = Date.UTC(2026, 11, 14, 9, 0, 0);
const circle = (over = {}) => ({ phase: 'focus', sessionId: 's1', startedAt: T0, focusMin: 50, breakMin: 10, ...over });
const min = (n) => n * 60000;

describe('sessionState', () => {
  it('is idle without a session', () => {
    expect(sessionState(null, T0).phase).toBe('idle');
    expect(sessionState({ phase: 'idle' }, T0)).toMatchObject({ phase: 'idle', live: false });
    expect(sessionState(circle({ sessionId: null }), T0).live).toBe(false);
  });

  it('follows the clock through focus, break and the end', () => {
    expect(sessionState(circle(), T0)).toMatchObject({ phase: 'focus', live: true, progress: 0, phaseEndsAt: T0 + min(50) });
    expect(sessionState(circle(), T0 + min(25)).progress).toBeCloseTo(0.5);
    expect(sessionState(circle(), T0 + min(50))).toMatchObject({ phase: 'break', progress: 0, phaseEndsAt: T0 + min(60) });
    expect(sessionState(circle(), T0 + min(55)).progress).toBeCloseTo(0.5);
    expect(sessionState(circle(), T0 + min(60))).toMatchObject({ phase: 'idle', live: false });
  });

  it('lets time decide, whatever phase was last written', () => {
    expect(sessionState(circle({ phase: 'break' }), T0 + min(1)).phase).toBe('focus');
    expect(sessionState(circle({ phase: 'focus' }), T0 + min(52)).phase).toBe('break');
    expect(sessionState(circle({ phase: 'focus' }), T0 + min(300)).phase).toBe('idle'); // abandoned session
  });

  it('treats a phone behind the server as the first second', () => {
    expect(sessionState(circle(), T0 - 2000)).toMatchObject({ phase: 'focus', progress: 0 });
  });

  it('is live in focus while the server start time is pending', () => {
    expect(sessionState(circle({ startedAt: null }), T0)).toMatchObject({ phase: 'focus', live: true, phaseEndsAt: null });
  });

  it('reads Firestore timestamps and dates', () => {
    expect(toMillis({ toMillis: () => 42 })).toBe(42);
    expect(toMillis(new Date(7))).toBe(7);
    expect(toMillis(null)).toBe(null);
    expect(sessionState(circle({ startedAt: { toMillis: () => T0 } }), T0 + min(51)).phase).toBe('break');
  });

  it('handles the 30 s test session', () => {
    const q = circle({ focusMin: 0.5, breakMin: 0.25 });
    expect(sessionState(q, T0 + 29000).phase).toBe('focus');
    expect(sessionState(q, T0 + 30000).phase).toBe('break');
    expect(sessionState(q, T0 + 45000).phase).toBe('idle');
  });
});

describe('splitSpan and sessionEnd', () => {
  const c = { startedAt: 1000000, focusMin: 50, breakMin: 10 };
  const M = 60000;
  it('ends after focus and break', () => {
    expect(sessionEnd(c)).toBe(1000000 + 60 * M);
    expect(sessionEnd({ ...c, startedAt: null })).toBe(null);
  });
  it('counts a stretch inside the focus as focus', () => {
    expect(splitSpan(c, 1000000 + 5 * M, 1000000 + 7 * M)).toEqual({ focusMs: 2 * M, breakMs: 0 });
  });
  it('splits a stretch across the start of the break', () => {
    expect(splitSpan(c, 1000000 + 49 * M, 1000000 + 52 * M)).toEqual({ focusMs: M, breakMs: 2 * M });
  });
  it('ignores time before the start and after the end', () => {
    expect(splitSpan(c, 0, 1000000 + 120 * M)).toEqual({ focusMs: 50 * M, breakMs: 10 * M });
    expect(splitSpan(c, 1000000 + 61 * M, 1000000 + 62 * M)).toEqual({ focusMs: 0, breakMs: 0 });
    expect(splitSpan(c, 0, 999999)).toEqual({ focusMs: 0, breakMs: 0 });
  });
  it('counts nothing for an empty or reversed stretch, or before the start time is known', () => {
    expect(splitSpan(c, 1000000 + M, 1000000 + M)).toEqual({ focusMs: 0, breakMs: 0 });
    expect(splitSpan(c, 1000000 + 2 * M, 1000000 + M)).toEqual({ focusMs: 0, breakMs: 0 });
    expect(splitSpan({ ...c, startedAt: null }, 0, 2e9)).toEqual({ focusMs: 0, breakMs: 0 });
  });
  it('works with the quick lengths (30 s / 15 s)', () => {
    expect(splitSpan({ startedAt: 0, focusMin: 0.5, breakMin: 0.25 }, 0, 1e9)).toEqual({ focusMs: 30000, breakMs: 15000 });
  });
});

describe('memberStatus', () => {
  const now = T0;
  const live = (phase = 'focus') => ({ live: true, phase, sessionId: 's1' });
  const idle = { live: false, phase: 'idle', sessionId: null };
  const m = (status, agoMs, sessionId = 's1') => ({ status, sessionId, lastSeen: agoMs == null ? undefined : { toMillis: () => now - agoMs } });

  it('shows the session phase for members in it', () => {
    expect(memberStatus(m('focus', 1000), now, live())).toBe('focus');
    expect(memberStatus(m('focus', 1000), now, live('break'))).toBe('break'); // nobody has to write the break
    expect(memberStatus(m('break', 1000), now, live('break'))).toBe('break');
    expect(memberStatus(m('left', 1000), now, live())).toBe('left');
    expect(memberStatus(m('idle', 1000), now, live())).toBe('idle'); // ended it for themselves
  });

  it('keeps "out of the circle" however long it lasts, but a silent phone in focus reads offline', () => {
    expect(memberStatus(m('left', 600000), now, live())).toBe('left');
    expect(memberStatus(m('focus', 151000), now, live())).toBe('offline');
    expect(memberStatus(m('focus', 149000), now, live())).toBe('focus');
  });

  it('ignores a status left over from another session', () => {
    expect(memberStatus(m('left', 1000, 'old'), now, live())).toBe('idle');
    expect(memberStatus(m('focus', 1000, null), now, live())).toBe('idle');
    expect(memberStatus(m('left', 600000, 'old'), now, live())).toBe('offline');
  });

  it('is here or offline between sessions', () => {
    expect(memberStatus(m('focus', 1000), now, idle)).toBe('idle');
    expect(memberStatus(m('left', 1000), now, idle)).toBe('idle');
    expect(memberStatus(m('idle', 151000), now, idle)).toBe('offline');
    expect(memberStatus(m('idle', undefined), now, idle)).toBe('idle');
  });

  it('counts only members in focus or break', () => {
    const ms = [m('focus', 0), m('break', 0), m('left', 0), m('idle', 0), m('focus', 200000), m('focus', 0, 'old')];
    expect(studyingCount(ms, now, live())).toBe(2);
    expect(studyingCount(ms, now, idle)).toBe(0);
  });
});

describe('randomId', () => {
  it('is 16 hex characters', () => {
    expect(randomId()).toMatch(/^[0-9a-f]{16}$/);
    expect(randomId(() => [0, 1, 15, 16, 255, 128, 7, 10])).toBe('00010f10ff80070a');
  });
});
