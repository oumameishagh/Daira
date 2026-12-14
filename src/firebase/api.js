/* Reads and writes for Daira's data model. The rules themselves live in src/lib/score.js (pure);
   this file only moves data between Firestore and those functions. */
import { collection, doc, documentId, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { fb } from './init.js';
import { addDays, dayKey } from '../lib/time.js';
import { DEFAULT_GOALS, scoreUpdate } from '../lib/score.js';

/* How many past days a recompute loads (streaks older than this continue from records.streakStart). */
export const WINDOW_DAYS = 120;

export const userRef = (uid) => doc(fb().db, 'users', uid);
export const dayRef = (uid, key) => doc(fb().db, 'users', uid, 'days', key);
export const recordsRef = (uid) => doc(fb().db, 'users', uid, 'records', 'main');

/* Recompute today's score, this week's score, the streak and the records after anything that changes a
   score (a session ending, the evening check-in, new goals). Returns what it computed, for the UI. */
export async function recomputeScores(uid, { goals, now = new Date() } = {}) {
  const { db } = fb();
  const today = dayKey(now);
  const windowStart = addDays(today, -WINDOW_DAYS);
  const [daysSnap, recSnap, userSnap] = await Promise.all([
    getDocs(query(collection(db, 'users', uid, 'days'), where(documentId(), '>=', windowStart))),
    getDoc(recordsRef(uid)),
    goals ? null : getDoc(userRef(uid)),
  ]);
  const g = goals || (userSnap && userSnap.exists() && userSnap.data().goals) || DEFAULT_GOALS;
  const days = {};
  daysSnap.forEach((d) => { days[d.id] = d.data(); });
  const update = scoreUpdate({ days, goals: g, records: recSnap.exists() ? recSnap.data() : {}, now, windowStart });

  const writes = [setDoc(recordsRef(uid), update.records)];
  if (update.dayScoreChanged) writes.push(setDoc(dayRef(uid, update.today), { score: update.dayScore }, { merge: true }));
  await Promise.all(writes);

  days[update.today] = { ...(days[update.today] || {}), score: update.dayScore };
  return { ...update, days, goals: g };
}
