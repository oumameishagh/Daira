import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GOALS, dayFractions, dayPoints, isNewBest, previousBest, scoreUpdate, streak, updateRecords, weekAverages, weekScore,
} from '../../src/lib/score.js';
import { weekKeys } from '../../src/lib/time.js';

const goals = { studyH: 3, pattern: '50/10', sleepH: 7, phoneFreeH: 1 };
const full = { studyMin: 180, breakMin: 30, sleepH: 7, phoneFreeH: 1 }; // 4/4

describe('day points (brief §23)', () => {
  it('give the study point from goals.studyH × 60 minutes', () => {
    expect(dayPoints({ studyMin: 179 }, goals).study).toBe(false);
    expect(dayPoints({ studyMin: 180 }, goals).study).toBe(true);
  });
  it('give the break point for at least 15% of the time studied, never with no study', () => {
    expect(dayPoints({ studyMin: 100, breakMin: 15 }, goals).breaks).toBe(true);
    expect(dayPoints({ studyMin: 100, breakMin: 14.9 }, goals).breaks).toBe(false);
    expect(dayPoints({ studyMin: 0, breakMin: 30 }, goals).breaks).toBe(false);
  });
  it('give sleep and phone-free points only when answered and reached', () => {
    expect(dayPoints({}, goals)).toMatchObject({ sleep: false, phoneFree: false, score: 0 });
    expect(dayPoints({ sleepH: 7, phoneFreeH: 1 }, goals)).toMatchObject({ sleep: true, phoneFree: true, score: 2 });
    expect(dayPoints({ sleepH: 6.5, phoneFreeH: 0.5 }, goals).score).toBe(0);
  });
  it("score Mariam's Monday 3/4 (48 min focus, 10 min break, 7 h sleep, 1 h phone-free)", () => {
    expect(dayPoints({ studyMin: 48, breakMin: 10, sleepH: 7, phoneFreeH: 1 }, goals).score).toBe(3);
    expect(dayPoints(full, goals).score).toBe(4);
  });
  it('use the default goals when none are given', () => {
    expect(DEFAULT_GOALS).toEqual({ studyH: 3, pattern: '50/10', sleepH: 7, phoneFreeH: 1 });
    expect(dayPoints(full).score).toBe(4);
  });
});

describe('wheel fractions', () => {
  it('fill each arc toward its goal, capped at 1', () => {
    expect(dayFractions({ studyMin: 130, breakMin: 10, sleepH: 7, phoneFreeH: 0.5 }, goals)).toEqual({
      study: 130 / 180, breaks: 10 / 19.5, sleep: 1, phoneFree: 0.5,
    });
    expect(dayFractions({ studyMin: 600, breakMin: 600, sleepH: 12, phoneFreeH: 6 }, goals)).toEqual({ study: 1, breaks: 1, sleep: 1, phoneFree: 1 });
    expect(dayFractions({}, goals)).toEqual({ study: 0, breaks: 0, sleep: 0, phoneFree: 0 });
  });
  it('average each goal over the days so far for the week wheel', () => {
    const days = { '2026-12-14': full, '2026-12-15': {} };
    expect(weekAverages(days, ['2026-12-14', '2026-12-15'], goals)).toEqual({ study: 0.5, breaks: 0.5, sleep: 0.5, phoneFree: 0.5 });
    expect(weekAverages(days, [], goals)).toEqual({ study: 0, breaks: 0, sleep: 0, phoneFree: 0 });
  });
});

describe('week score and streak', () => {
  const keys = weekKeys('2026-12-14');
  it('sum stored day scores Monday to Sunday, out of 28', () => {
    const days = Object.fromEntries(keys.map((k, i) => [k, { score: [2, 3, 3, 2, 4, 4, 4][i] }]));
    expect(weekScore(days, keys, goals)).toBe(22);
    expect(weekScore({}, keys, goals)).toBe(0);
  });
  it('compute a score for days stored without one', () => {
    expect(weekScore({ '2026-12-14': full }, keys, goals)).toBe(4);
  });
  it('count consecutive 4/4 days ending today', () => {
    const days = { '2026-12-16': { score: 4 }, '2026-12-17': { score: 4 }, '2026-12-18': { score: 4 } };
    expect(streak(days, '2026-12-18', goals)).toBe(3);
  });
  it('end yesterday while today is not 4/4 yet', () => {
    const days = { '2026-12-16': { score: 4 }, '2026-12-17': { score: 4 }, '2026-12-18': { score: 2 } };
    expect(streak(days, '2026-12-18', goals)).toBe(2);
  });
  it('drop to 0 after a gap, and count only from the latest run', () => {
    expect(streak({ '2026-12-15': { score: 4 }, '2026-12-16': { score: 4 } }, '2026-12-18', goals)).toBe(0);
    const days = { '2026-12-12': { score: 4 }, '2026-12-13': { score: 3 }, '2026-12-14': { score: 4 } };
    expect(streak(days, '2026-12-14', goals)).toBe(1);
  });
});

describe('records', () => {
  it('track the best week, its id and the best streak', () => {
    let r = updateRecords({}, { weekId: '2026-W50', weekScore: 19, currentStreak: 2, streakStart: '2026-12-12' });
    expect(r).toMatchObject({ bestWeek: 19, bestWeekId: '2026-W50', bestStreak: 2, currentStreak: 2, streakStart: '2026-12-12' });
    r = updateRecords(r, { weekId: '2026-W51', weekScore: 22, currentStreak: 0 });
    expect(r).toMatchObject({ bestWeek: 22, bestWeekId: '2026-W51', bestStreak: 2, currentStreak: 0, streakStart: null });
    expect(r.weekScores).toEqual({ '2026-W50': 19, '2026-W51': 22 });
  });
  it('keep the earlier week as best on a tie', () => {
    const r = updateRecords({ weekScores: { '2026-W50': 19 } }, { weekId: '2026-W51', weekScore: 19, currentStreak: 0 });
    expect(r.bestWeekId).toBe('2026-W50');
  });
  it('show "best" as the best week before this one, and a new best only when beaten', () => {
    const r = { weekScores: { '2026-W49': 15, '2026-W50': 19, '2026-W51': 22 } };
    expect(previousBest(r, '2026-W51')).toBe(19);
    expect(isNewBest(r, '2026-W51', 22)).toBe(true);
    expect(isNewBest(r, '2026-W51', 19)).toBe(false);
    expect(previousBest({ weekScores: { '2026-W51': 5 } }, '2026-W51')).toBeNull();
    expect(isNewBest({}, '2026-W51', 5)).toBe(false);
  });
});

describe('scoreUpdate (what a recompute writes)', () => {
  const friday = new Date(2026, 11, 18, 21, 0);
  it("computes today's score, the week score, the streak and the records", () => {
    const days = {
      '2026-12-14': { score: 2 }, '2026-12-15': { score: 4 }, '2026-12-16': { score: 4 },
      '2026-12-17': { score: 4 }, '2026-12-18': { studyMin: 180, breakMin: 30, sleepH: 8, phoneFreeH: 2 },
    };
    const up = scoreUpdate({ days, goals, records: { weekScores: { '2026-W50': 15 } }, now: friday, windowStart: '2026-08-20' });
    expect(up).toMatchObject({ today: '2026-12-18', dayScore: 4, dayScoreChanged: true, weekId: '2026-W51', weekScore: 18 });
    expect(up.records).toMatchObject({ bestWeek: 18, bestWeekId: '2026-W51', currentStreak: 4, bestStreak: 4, streakStart: '2026-12-15' });
  });
  it('reports no change when today already has its score', () => {
    const up = scoreUpdate({ days: { '2026-12-18': { ...full, score: 4 } }, goals, now: friday });
    expect(up.dayScoreChanged).toBe(false);
  });
  it('gives the same streak however many times it runs in a day', () => {
    const days = { '2026-12-17': { score: 4 }, '2026-12-18': full };
    const a = scoreUpdate({ days, goals, now: friday, windowStart: '2026-08-20' });
    const b = scoreUpdate({ days, goals, records: a.records, now: friday, windowStart: '2026-08-20' });
    expect(b.records.currentStreak).toBe(2);
    expect(b.records).toEqual(a.records);
  });
  it('continues a streak older than the loaded days from records.streakStart', () => {
    const days = { '2026-12-16': { score: 4 }, '2026-12-17': { score: 4 }, '2026-12-18': full };
    const up = scoreUpdate({ days, goals, records: { currentStreak: 40, streakStart: '2026-11-07' }, now: friday, windowStart: '2026-12-16' });
    expect(up.records.currentStreak).toBe(42); // 7 Nov to 18 Dec
    expect(up.records.streakStart).toBe('2026-11-07');
  });
});
