/* The rules of the four goals (brief §15): the defaults, the ranges, the session patterns, and goals read
   from Firestore made safe to use. Pure; the colours, icons and words of each goal are in app/goals.js. */

export const DEFAULT_GOALS = { studyH: 3, pattern: '50/10', sleepH: 7, phoneFreeH: 1 };

/* The goals set in hours, in steps of half an hour. */
export const GOAL_RANGES = {
  studyH: { min: 1, max: 8, step: 0.5 },
  sleepH: { min: 5, max: 10, step: 0.5 },
  phoneFreeH: { min: 0.5, max: 4, step: 0.5 },
};

/* The session patterns, focus and break in minutes (the breaks goal). */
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
  if (PATTERNS.some((p) => p.value === g.pattern)) out.pattern = g.pattern;
  for (const [field, range] of Object.entries(GOAL_RANGES)) {
    const v = g[field];
    if (typeof v === 'number' && v >= range.min && v <= range.max) out[field] = v;
  }
  return out;
}
