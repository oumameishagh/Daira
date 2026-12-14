/* Reads and writes for Daira's data model. The rules themselves live in src/lib/score.js (pure);
   this file only moves data between Firestore and those functions. */
import { collection, doc, documentId, getDoc, getDocs, query, runTransaction, serverTimestamp, setDoc, where } from 'firebase/firestore';
import { fb } from './init.js';
import { addDays, dayKey } from '../lib/time.js';
import { DEFAULT_GOALS, scoreUpdate } from '../lib/score.js';
import { isCode, randomCode } from '../lib/code.js';

/* How many past days a recompute loads (streaks older than this continue from records.streakStart). */
export const WINDOW_DAYS = 120;

export const userRef = (uid) => doc(fb().db, 'users', uid);
export const dayRef = (uid, key) => doc(fb().db, 'users', uid, 'days', key);
export const recordsRef = (uid) => doc(fb().db, 'users', uid, 'records', 'main');

/* A write is saved on the device at once and sent when the network allows. Wait for the server up to
   `ms`, then carry on: on a slow connection the user should not stare at a button. */
export function settled(write, ms = 5000) {
  return Promise.race([write, new Promise((resolve) => setTimeout(resolve, ms))]);
}

export async function getProfile(uid) {
  const snap = await getDoc(userRef(uid));
  return snap.exists() ? snap.data() : null;
}

/* users/{uid}.goals = { studyH, pattern, sleepH, phoneFreeH }, then today's score follows the new goals. */
export async function saveGoals(uid, goals) {
  await settled(setDoc(userRef(uid), { goals }, { merge: true }));
  recomputeScores(uid, { goals }).catch(() => { /* recomputed again after the next session or check-in */ });
}

/* users/{uid} = { name, lang, createdAt }. Merged, so signing in again on the same device keeps the goals. */
export function createProfile(uid, { name, lang }) {
  return settled(setDoc(userRef(uid), { name, lang, createdAt: serverTimestamp() }, { merge: true }));
}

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

/* ---------- Circles ---------- */

export const MAX_MEMBERS = 8;
export const circleRef = (code) => doc(fb().db, 'circles', code);
export const memberRef = (code, uid) => doc(fb().db, 'circles', code, 'members', uid);

/* A reason the UI shows as one sentence: 'no_circle', 'full' or 'net_err' (the i18n key). */
export class CircleError extends Error {
  constructor(key) { super(key); this.key = key; }
}

/* Transactions need the server. Offline, or on a connection too slow to answer, stop waiting after `ms`. */
function online(work, ms = 8000) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.reject(new CircleError('net_err'));
  let timer;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new CircleError('net_err')), ms); });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

const freshMember = (name) => ({ name, status: 'idle', leaves: 0, lastSeen: serverTimestamp() });

/* circles/{code} = { name, weeklyGoal, members: [uid], hostId: uid, phase: 'idle', createdAt } and the
   host's member document, in one transaction. A code already taken is skipped and another one drawn. */
export async function createCircle(uid, { name, weeklyGoal, memberName }) {
  const { db } = fb();
  const attempt = async () => {
    for (let i = 0; i < 6; i++) {
      const code = randomCode();
      const made = await runTransaction(db, async (tx) => {
        if ((await tx.get(circleRef(code))).exists()) return false;
        tx.set(circleRef(code), { name, weeklyGoal, members: [uid], hostId: uid, phase: 'idle', createdAt: serverTimestamp() });
        tx.set(memberRef(code, uid), freshMember(memberName));
        return true;
      });
      if (made) return code;
    }
    throw new CircleError('net_err'); // six taken codes in a row: something else is wrong
  };
  try {
    return await online(attempt());
  } catch (e) {
    throw e instanceof CircleError ? e : new CircleError('net_err');
  }
}

/* Adds the user to circles/{code}.members and writes their member document, in one transaction, so two
   people joining at once cannot push a circle past 8. Joining a circle you are already in just opens it. */
export async function joinCircle(uid, code, memberName) {
  if (!isCode(code)) throw new CircleError('no_circle');
  const { db } = fb();
  const attempt = runTransaction(db, async (tx) => {
    const snap = await tx.get(circleRef(code));
    if (!snap.exists()) throw new CircleError('no_circle');
    const members = snap.data().members || [];
    if (members.includes(uid)) return;
    if (members.length >= MAX_MEMBERS) throw new CircleError('full');
    tx.update(circleRef(code), { members: [...members, uid] });
    tx.set(memberRef(code, uid), freshMember(memberName));
  });
  try {
    await online(attempt);
  } catch (e) {
    throw e instanceof CircleError ? e : new CircleError('net_err');
  }
}
