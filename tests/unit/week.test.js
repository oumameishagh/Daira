import { describe, expect, it } from 'vitest';
import { DEFAULT_GOALS, dayPoints, hasData, streakNow, weekView } from '../../src/lib/score.js';
import { weekKeys } from '../../src/lib/time.js';
import { demoWeek } from '../../src/app/demo.js';

describe('demo week (/week?demo=1)', () => {
  const demo = demoWeek(new Date(2026, 11, 16)); // a Wednesday
  const v = weekView(demo);
  it('scores [2, 3, 3, 2, 4, 4, 4] = 22/28 against the default goals', () => {
    expect(Object.values(demo.days).map((d) => dayPoints(d, DEFAULT_GOALS).score)).toEqual([2, 3, 3, 2, 4, 4, 4]);
    expect(v.score).toBe(22);
  });
  it('beats the best week (19), three balanced days in a row, every day shown', () => {
    expect(v.best).toBe(19);
    expect(v.newBest).toBe(true);
    expect(v.streak).toBe(3);
    expect(v.dayScores).toEqual([2, 3, 3, 2, 4, 4, 4]);
    expect(v.empty).toBe(false);
  });
  it('covers the week of the date given, Monday to Sunday', () => {
    expect(Object.keys(demo.days)).toEqual(weekKeys('2026-12-16'));
    expect(demo.today).toBe('2026-12-20');
    expect(demo.circles[0]).toMatchObject({ name: 'L3 Réseaux', weeklyGoal: 10, sessionsDone: 8 });
  });
});

describe('weekView', () => {
  const today = '2026-12-16'; // Wednesday of 2026-W51
  it('averages the wheel over the days so far, missing days as 0', () => {
    const v = weekView({ today, days: { '2026-12-14': { studyMin: 180, breakMin: 27, sleepH: 7, phoneFreeH: 1 } } });
    expect(v.averages.study).toBeCloseTo(1 / 3);
    expect(v.averages.sleep).toBeCloseTo(1 / 3);
  });
  it('no dot for days still to come', () => {
    expect(weekView({ today, days: {} }).dayScores).toEqual([0, 0, 0, null, null, null, null]);
  });
  it('distinguishes a recorded zero from score-only, missing and upcoming days', () => {
    const v = weekView({ today, days: { '2026-12-14': { score: 0 }, '2026-12-15': { phoneFreeH: 0 } } });
    expect(v.dayStates).toEqual(['unrecorded', 'recorded', 'unrecorded', 'upcoming', 'upcoming', 'upcoming', 'upcoming']);
    expect(v.dayScores.slice(0, 3)).toEqual([0, 0, 0]);
  });
  it('uses the stored score of a day when there is one', () => {
    expect(weekView({ today, days: { '2026-12-15': { score: 3 } } }).score).toBe(3);
  });
  it('is empty only for a first week with nothing in it yet', () => {
    expect(weekView({ today, days: { '2026-12-16': { score: 0 } } }).empty).toBe(true);
    expect(weekView({ today, days: { '2026-12-16': { sleepH: 7 } } }).empty).toBe(false);
    expect(weekView({ today, days: {}, records: { weekScores: { '2026-W50': 9 } } }).empty).toBe(false);
  });
  it('best is the best other week; not a new best on equal score', () => {
    const records = { weekScores: { '2026-W49': 12, '2026-W50': 9, '2026-W51': 20 } };
    const v = weekView({ today, days: { '2026-12-14': { score: 4 }, '2026-12-15': { score: 4 }, '2026-12-16': { score: 4 } }, records });
    expect(v.best).toBe(12);
    expect(v.newBest).toBe(false);
    expect(weekView({ today, days: {}, records }).best).toBe(12);
  });
});

describe('streakNow', () => {
  it('keeps a streak that ends today or yesterday', () => {
    expect(streakNow({ currentStreak: 3, streakStart: '2026-12-14' }, '2026-12-16')).toBe(3);
    expect(streakNow({ currentStreak: 3, streakStart: '2026-12-13' }, '2026-12-16')).toBe(3);
  });
  it('drops a streak once a day was missed', () => {
    expect(streakNow({ currentStreak: 3, streakStart: '2026-12-12' }, '2026-12-16')).toBe(0);
  });
  it('0 without records', () => {
    expect(streakNow({}, '2026-12-16')).toBe(0);
    expect(streakNow(null, '2026-12-16')).toBe(0);
  });
  it('crosses a year boundary', () => {
    expect(streakNow({ currentStreak: 2, streakStart: '2026-12-31' }, '2027-01-02')).toBe(2);
  });
});

describe('hasData', () => {
  it('a stored score alone is not data', () => {
    expect(hasData({ score: 0 })).toBe(false);
    expect(hasData(null)).toBe(false);
    expect(hasData({ phoneFreeH: 0 })).toBe(true);
    expect(hasData({ studyMin: 0.5 })).toBe(true);
  });
});
