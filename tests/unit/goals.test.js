import { describe, expect, it } from 'vitest';
import { DEFAULT_GOALS, GOAL_RANGES, PATTERNS, cleanGoals, patternOf } from '../../src/lib/goals.js';
import { BREAK_SHARE, breakTargetMin, dayPoints } from '../../src/lib/score.js';

describe('cleanGoals', () => {
  it('keeps goals in range and a known pattern', () => {
    const g = { studyH: 4.5, pattern: '25/5', sleepH: 8, phoneFreeH: 2 };
    expect(cleanGoals(g)).toEqual(g);
  });

  it('replaces anything missing, out of range or of the wrong type with the default', () => {
    expect(cleanGoals(null)).toEqual(DEFAULT_GOALS);
    expect(cleanGoals({ studyH: 9, pattern: '45/15', sleepH: '8', phoneFreeH: 0 })).toEqual(DEFAULT_GOALS);
    expect(cleanGoals({ sleepH: 10 })).toEqual({ ...DEFAULT_GOALS, sleepH: 10 });
  });

  it('accepts both ends of each range', () => {
    for (const [field, { min, max }] of Object.entries(GOAL_RANGES)) {
      expect(cleanGoals({ [field]: min })[field]).toBe(min);
      expect(cleanGoals({ [field]: max })[field]).toBe(max);
    }
  });
});

describe('patterns', () => {
  it('finds a pattern by its value, 50/10 by default', () => {
    expect(patternOf('25/5')).toEqual({ value: '25/5', focusMin: 25, breakMin: 5 });
    expect(patternOf('nope')).toBe(PATTERNS[1]);
    expect(PATTERNS[1].value).toBe(DEFAULT_GOALS.pattern);
  });
});

describe('breakTargetMin', () => {
  it('is the break time that earns the breaks point, rounded up', () => {
    expect(BREAK_SHARE).toBe(0.15);
    expect(breakTargetMin(100)).toBe(15);
    expect(breakTargetMin(130)).toBe(20);
    expect(breakTargetMin(0)).toBe(0);
    expect(breakTargetMin(undefined)).toBe(0);
    expect(dayPoints({ studyMin: 130, breakMin: breakTargetMin(130) }).breaks).toBe(true);
  });
});
