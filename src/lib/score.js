/* Daira's scoring rules (brief §23). Pure functions: no Firebase, no clock unless one is passed in.
   A day has up to four points (study, breaks, sleep, phone-free); a week, Monday to Sunday, up to 28. */
import { addDays, dayKey, daysBetween, isoWeekId, weekKeys } from './time.js';

export const DEFAULT_GOALS = { studyH: 3, pattern: '50/10', sleepH: 7, phoneFreeH: 1 };
const BREAK_SHARE = 0.15;
const clamp01 = (v) => (v > 1 ? 1 : v > 0 ? v : 0);
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);

/* Which of the four points a day earns. A missing answer (sleep or phone-free not given) earns nothing. */
export function dayPoints(day = {}, goals = DEFAULT_GOALS) {
  const studyMin = num(day.studyMin), breakMin = num(day.breakMin);
  const study = studyMin >= goals.studyH * 60;
  const breaks = studyMin > 0 && breakMin >= BREAK_SHARE * studyMin;
  const sleep = typeof day.sleepH === 'number' && day.sleepH >= goals.sleepH;
  const phoneFree = typeof day.phoneFreeH === 'number' && day.phoneFreeH >= goals.phoneFreeH;
  return { study, breaks, sleep, phoneFree, score: +study + +breaks + +sleep + +phoneFree };
}

/* How far each goal is reached today, 0..1, for the wheels. Breaks: 15% of the time studied. */
export function dayFractions(day = {}, goals = DEFAULT_GOALS) {
  const studyMin = num(day.studyMin);
  return {
    study: clamp01(studyMin / (goals.studyH * 60)),
    breaks: studyMin > 0 ? clamp01(num(day.breakMin) / (BREAK_SHARE * studyMin)) : 0,
    sleep: clamp01(num(day.sleepH) / goals.sleepH),
    phoneFree: clamp01(num(day.phoneFreeH) / goals.phoneFreeH),
  };
}

/* A day's score as stored when it was computed (goals may have changed since), or computed now. */
export function scoreOf(day, goals = DEFAULT_GOALS) {
  if (!day) return 0;
  return typeof day.score === 'number' ? day.score : dayPoints(day, goals).score;
}

/* Sum of day scores over the given keys (out of 28 for a full week). */
export function weekScore(days, keys, goals = DEFAULT_GOALS) {
  return keys.reduce((sum, k) => sum + scoreOf(days[k], goals), 0);
}

/* Average of each goal's daily fraction over the days so far (missing days count as 0), for the week wheel. */
export function weekAverages(days, keysSoFar, goals = DEFAULT_GOALS) {
  const total = { study: 0, breaks: 0, sleep: 0, phoneFree: 0 };
  if (!keysSoFar.length) return total;
  for (const k of keysSoFar) {
    const f = dayFractions(days[k] || {}, goals);
    for (const g in total) total[g] += f[g];
  }
  for (const g in total) total[g] /= keysSoFar.length;
  return total;
}

/* Consecutive 4/4 days ending today, or ending yesterday when today is not (yet) 4/4.
   Also returns the streak's first day (`start`), so the records can remember where it began. */
export function streakInfo(days, today, goals = DEFAULT_GOALS) {
  let end = today;
  if (scoreOf(days[today], goals) < 4) end = addDays(today, -1);
  let n = 0, k = end;
  while (scoreOf(days[k], goals) >= 4) { n++; k = addDays(k, -1); }
  return { streak: n, start: n ? addDays(k, 1) : null, end };
}

export function streak(days, today, goals = DEFAULT_GOALS) {
  return streakInfo(days, today, goals).streak;
}

/* New records after this week's score and the current streak are known.
   weekScores keeps every week's score, so "best week" can be shown as the best week before this one. */
export function updateRecords(prev = {}, { weekId, weekScore: score, currentStreak, streakStart = null }) {
  const weekScores = { ...(prev.weekScores || {}), [weekId]: score };
  let bestWeek = -1, bestWeekId = null;
  for (const id of Object.keys(weekScores).sort()) {
    if (weekScores[id] > bestWeek) { bestWeek = weekScores[id]; bestWeekId = id; }
  }
  return {
    bestWeek,
    bestWeekId,
    bestStreak: Math.max(num(prev.bestStreak), currentStreak),
    currentStreak,
    streakStart: currentStreak ? streakStart : null,
    weekScores,
  };
}

/* The best score of any week other than `weekId`, or null when there is no other week yet. */
export function previousBest(records, weekId) {
  const scores = (records && records.weekScores) || {};
  let best = null;
  for (const [id, s] of Object.entries(scores)) if (id !== weekId && (best === null || s > best)) best = s;
  return best;
}

export function isNewBest(records, weekId, score) {
  const prev = previousBest(records, weekId);
  return prev !== null && score > prev;
}

/* Everything a recompute writes, from the recent days (keyed by day, including today), the goals and
   the previous records. `windowStart` is the oldest day key that was loaded: a streak that reaches it
   began earlier, at the start the records remember. */
export function scoreUpdate({ days, goals = DEFAULT_GOALS, records = {}, now = new Date(), windowStart }) {
  const today = dayKey(now);
  const todayDay = days[today] || {};
  const dayScore = dayPoints(todayDay, goals).score;
  const withToday = { ...days, [today]: { ...todayDay, score: dayScore } };
  const weekId = isoWeekId(now);
  const score = weekScore(withToday, weekKeys(now), goals);
  let { streak: current, start, end } = streakInfo(withToday, today, goals);
  if (current && windowStart && start <= windowStart && records.streakStart && records.streakStart < start) {
    start = records.streakStart;
    current = daysBetween(start, end) + 1;
  }
  return {
    today,
    dayScore,
    dayScoreChanged: todayDay.score !== dayScore,
    weekId,
    weekScore: score,
    records: updateRecords(records, { weekId, weekScore: score, currentStreak: current, streakStart: start }),
  };
}
