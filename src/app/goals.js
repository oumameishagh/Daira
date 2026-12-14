/* The four goals, always shown together with their colour, icon and word (brief §15). */
import { DEFAULT_GOALS } from '../lib/score.js';

export { DEFAULT_GOALS };

export const GOALS = [
  { key: 'study', field: 'studyH', cls: 'study', icon: 'book', label: 'goal_study', min: 1, max: 8, step: 0.5 },
  { key: 'breaks', field: 'pattern', cls: 'breaks', icon: 'cup', label: 'goal_breaks' },
  { key: 'sleep', field: 'sleepH', cls: 'sleep', icon: 'moon', label: 'goal_sleep', min: 5, max: 10, step: 0.5 },
  { key: 'phoneFree', field: 'phoneFreeH', cls: 'phone-free', icon: 'device-mobile-off', label: 'goal_phone', hint: 'phone_hint', min: 0.5, max: 4, step: 0.5 },
];

export const PATTERNS = [
  { value: '25/5', focusMin: 25, breakMin: 5 },
  { value: '50/10', focusMin: 50, breakMin: 10 },
];

export function patternOf(value) {
  return PATTERNS.find((p) => p.value === value) || PATTERNS[1];
}

/* Goals read from Firestore, with anything missing or out of range replaced by the default. */
export function cleanGoals(g) {
  g = g || {}; // null while a profile is still loading
  const out = { ...DEFAULT_GOALS };
  for (const goal of GOALS) {
    const v = g[goal.field];
    if (goal.field === 'pattern') { if (PATTERNS.some((p) => p.value === v)) out.pattern = v; continue; }
    if (typeof v === 'number' && v >= goal.min && v <= goal.max) out[goal.field] = v;
  }
  return out;
}

/* The goals page's preview wheel: each arc grows with its goal (value / max of its range);
   breaks shows the session pattern (25/5 half, 50/10 full). */
export function previewFractions(g) {
  return {
    study: g.studyH / 8,
    breaks: g.pattern === '25/5' ? 0.5 : 1,
    sleep: g.sleepH / 10,
    phoneFree: g.phoneFreeH / 4,
  };
}
