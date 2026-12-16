import { describe, expect, it } from 'vitest';
import { circleOf, dayOf, memberOf, profileOf, recordsOf, weekOf } from '../../src/lib/model.js';
import { sessionState } from '../../src/lib/session.js';
import { memberStatus } from '../../src/app/presence.js';

/* A Firestore Timestamp, as the SDK hands it over. */
const ts = (ms) => ({ toMillis: () => ms });

describe('documents as the app reads them', () => {
  it('a document that does not exist is null', () => {
    for (const of of [profileOf, dayOf, recordsOf, circleOf, memberOf, weekOf]) expect(of('x', null)).toBeNull();
  });

  it('a circle: times in milliseconds, unknown phases and wrong types as null, members as strings', () => {
    const c = circleOf('K7QX', {
      name: 'L3', weeklyGoal: 10, members: ['u1', 7, 'u2'], hostId: 'u1', phase: 'focus', sessionId: 'a1b2c3d4e5f60718',
      startedAt: ts(1_000_000), focusMin: 0.5, breakMin: 0.25, createdAt: ts(5), extra: 'kept out',
    });
    expect(c).toEqual({
      id: 'K7QX', name: 'L3', weeklyGoal: 10, members: ['u1', 'u2'], hostId: 'u1', phase: 'focus', sessionId: 'a1b2c3d4e5f60718',
      startedAt: 1_000_000, focusMin: 0.5, breakMin: 0.25, createdAt: 5,
    });
    expect(circleOf('K7QX', { phase: 'paused', weeklyGoal: '10', members: 'u1', startedAt: 'yesterday' }))
      .toMatchObject({ phase: null, weeklyGoal: null, members: [], startedAt: null, name: null });
  });

  it('never fills in a default', () => {
    expect(circleOf('K7QX', {})).toMatchObject({ weeklyGoal: null, focusMin: null, breakMin: null });
    expect(profileOf('u1', {})).toMatchObject({ goals: null, name: null, lang: null });
    expect(weekOf('2026-W51', {})).toEqual({ id: '2026-W51', sessionsDone: null, countedSessions: [] });
    expect(dayOf('2026-12-16', {})).toEqual({ id: '2026-12-16', studyMin: null, breakMin: null, sleepH: null, phoneFreeH: null, score: null });
  });

  it('a circle read this way times its session as the raw one did', () => {
    const raw = { phase: 'break', sessionId: 'a1b2c3d4e5f60718', startedAt: ts(0), focusMin: 25, breakMin: 5 };
    const now = 26 * 60000;
    expect(sessionState(circleOf('K7QX', raw), now)).toEqual(sessionState(raw, now));
  });

  it('a member read this way shows the same status as the raw one', () => {
    const session = { live: true, sessionId: 'a1b2c3d4e5f60718', phase: 'focus' };
    const raw = { name: 'Sidi', status: 'left', leaves: 2, lastSeen: ts(1000), sessionId: 'a1b2c3d4e5f60718' };
    expect(memberOf('u2', raw)).toEqual({ id: 'u2', name: 'Sidi', status: 'left', leaves: 2, lastSeen: 1000, sessionId: 'a1b2c3d4e5f60718' });
    for (const now of [2000, 200_000]) expect(memberStatus(memberOf('u2', raw), now, session)).toBe(memberStatus(raw, now, session));
    expect(memberOf('u2', { status: 'asleep', leaves: -1.5 })).toMatchObject({ status: null, leaves: -1.5 });
  });

  it('records keep only numeric week scores', () => {
    expect(recordsOf('main', { weekScores: { '2026-W50': 12, '2026-W49': 'x' }, bestWeek: 12, bestWeekId: '2026-W50', streakStart: 3 }))
      .toEqual({ id: 'main', weekScores: { '2026-W50': 12 }, bestWeek: 12, bestWeekId: '2026-W50', bestStreak: null, currentStreak: null, streakStart: null });
  });

  it('a profile keeps its goals as stored, for cleanGoals to read', () => {
    const goals = { studyH: 4, pattern: '25/5', sleepH: 8, phoneFreeH: 2 };
    expect(profileOf('u1', { name: 'Nour', lang: 'ar', goals })).toMatchObject({ name: 'Nour', lang: 'ar', goals });
    expect(profileOf('u1', { goals: ['x'] }).goals).toBeNull();
  });
});
