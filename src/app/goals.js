/* The four goals, always shown together with their colour, icon and word (brief §15). Their rules
   (defaults, ranges, patterns) are in lib/goals.js. */
import { DEFAULT_GOALS, GOAL_RANGES, PATTERNS, cleanGoals, patternOf } from '../lib/goals.js';

export { DEFAULT_GOALS, PATTERNS, cleanGoals, patternOf };

export const GOALS = [
  { key: 'study', field: 'studyH', cls: 'study', icon: 'book', label: 'goal_study', ...GOAL_RANGES.studyH },
  { key: 'breaks', field: 'pattern', cls: 'breaks', icon: 'cup', label: 'goal_breaks' },
  { key: 'sleep', field: 'sleepH', cls: 'sleep', icon: 'moon', label: 'goal_sleep', ...GOAL_RANGES.sleepH },
  { key: 'phoneFree', field: 'phoneFreeH', cls: 'phone-free', icon: 'device-mobile-off', label: 'goal_phone', hint: 'phone_hint', ...GOAL_RANGES.phoneFreeH },
];

/* The patterns as SegmentedControl options. */
export const PATTERN_OPTIONS = PATTERNS.map((p) => ({ value: p.value, label: p.value }));

/* A circle's weekly challenge, in sessions: the default for a new circle, and the range the rules accept. */
export const DEFAULT_WEEKLY_GOAL = 10;
export const WEEKLY_GOAL_RANGE = { min: 3, max: 30 };

/* The goals page's preview wheel: each arc grows with its goal (value / max of its range);
   breaks shows the session pattern (25/5 half, 50/10 full). */
export function previewFractions(g) {
  return {
    study: g.studyH / GOAL_RANGES.studyH.max,
    breaks: g.pattern === '25/5' ? 0.5 : 1,
    sleep: g.sleepH / GOAL_RANGES.sleepH.max,
    phoneFree: g.phoneFreeH / GOAL_RANGES.phoneFreeH.max,
  };
}
