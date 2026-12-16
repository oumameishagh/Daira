/* Daira's documents as the app reads them (ADR-007): one shape per document, whatever an older version of
   the app or a hand-edited document left there. A missing or malformed field reads as null (an empty list
   for lists, an empty map for maps); a normalizer never fills in a default: a weekly goal of 10 or the
   default goals are each page's choice. Times read as server milliseconds. Each takes the document's id
   and its data, and returns null for a document that does not exist. */
import { toMillis } from './session.js';

export const PHASES = ['idle', 'focus', 'break'];
export const STATUSES = ['idle', 'focus', 'break', 'left'];

const str = (v) => (typeof v === 'string' ? v : null);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const oneOf = (v, allowed) => (allowed.includes(v) ? v : null);
const strings = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
const object = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
const numbers = (v) => Object.fromEntries(Object.entries(object(v) || {}).filter(([, x]) => num(x) !== null));

/* users/{uid} */
export function profileOf(id, d) {
  if (!d) return null;
  return { id, name: str(d.name), lang: str(d.lang), goals: object(d.goals), createdAt: toMillis(d.createdAt) };
}

/* users/{uid}/days/{YYYY-MM-DD} */
export function dayOf(id, d) {
  if (!d) return null;
  return {
    id, studyMin: num(d.studyMin), breakMin: num(d.breakMin), sleepH: num(d.sleepH), phoneFreeH: num(d.phoneFreeH),
    score: num(d.score),
  };
}

/* users/{uid}/records/main */
export function recordsOf(id, d) {
  if (!d) return null;
  return {
    id, weekScores: numbers(d.weekScores), bestWeek: num(d.bestWeek), bestWeekId: str(d.bestWeekId),
    bestStreak: num(d.bestStreak), currentStreak: num(d.currentStreak), streakStart: str(d.streakStart),
  };
}

/* circles/{code} */
export function circleOf(id, d) {
  if (!d) return null;
  return {
    id, name: str(d.name), weeklyGoal: num(d.weeklyGoal), members: strings(d.members), hostId: str(d.hostId),
    phase: oneOf(d.phase, PHASES), sessionId: str(d.sessionId), startedAt: toMillis(d.startedAt),
    focusMin: num(d.focusMin), breakMin: num(d.breakMin), createdAt: toMillis(d.createdAt),
  };
}

/* circles/{code}/members/{uid} */
export function memberOf(id, d) {
  if (!d) return null;
  return {
    id, name: str(d.name), status: oneOf(d.status, STATUSES), leaves: num(d.leaves), lastSeen: toMillis(d.lastSeen),
    sessionId: str(d.sessionId),
  };
}

/* circles/{code}/weeks/{YYYY-Www} */
export function weekOf(id, d) {
  if (!d) return null;
  return { id, sessionsDone: num(d.sessionsDone), countedSessions: strings(d.countedSessions) };
}
