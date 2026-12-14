import { describe, expect, it } from 'vitest';
import { sessionState, toMillis } from '../../src/lib/session.js';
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

describe('memberStatus', () => {
  const now = T0;
  const m = (status, agoMs) => ({ status, lastSeen: agoMs == null ? undefined : { toMillis: () => now - agoMs } });

  it('shows the session status while a session runs', () => {
    expect(memberStatus(m('focus', 1000), now)).toBe('focus');
    expect(memberStatus(m('break', 1000), now)).toBe('break');
    expect(memberStatus(m('left', 1000), now)).toBe('left');
    expect(memberStatus(m('idle', 1000), now)).toBe('idle');
  });

  it('is offline after 150 s without a heartbeat, in or out of a session', () => {
    expect(memberStatus(m('focus', 151000), now)).toBe('offline');
    expect(memberStatus(m('idle', 151000), now, false)).toBe('offline');
    expect(memberStatus(m('focus', 149000), now)).toBe('focus');
  });

  it('is "here" between sessions, whatever status was left behind', () => {
    expect(memberStatus(m('focus', 1000), now, false)).toBe('idle');
    expect(memberStatus(m('left', 1000), now, false)).toBe('idle');
  });

  it('counts only members in focus or break', () => {
    expect(studyingCount([m('focus', 0), m('break', 0), m('left', 0), m('idle', 0), m('focus', 200000)], now)).toBe(2);
  });
});

describe('randomId', () => {
  it('is 16 hex characters', () => {
    expect(randomId()).toMatch(/^[0-9a-f]{16}$/);
    expect(randomId(() => [0, 1, 15, 16, 255, 128, 7, 10])).toBe('00010f10ff80070a');
  });
});
