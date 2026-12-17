/* Daira's commands: every write to Firestore (ADR-007). The score rules live in lib/score.js (pure); this
   file moves data between Firestore and those functions. A command throws only an ApiError, whose key the
   UI translates: 'no_circle', 'full', 'net_err' or 'save_err'. Each command is one of three kinds:
   1. own-document writes (ownWrite): saved on the device at once, offline too; resolved when the server
      confirms, or after 5 s; 'save_err' only when the server refuses the write itself;
   2. network transactions (online): they need the server; 'no_circle', 'full' or 'net_err', within 8 s;
   3. background: never throw; a failure is dropped, and the next call (or another phone) repairs it. */
import {
  arrayRemove, arrayUnion, collection, doc, documentId, getDoc, getDocFromServer, getDocs, increment, query, runTransaction, serverTimestamp,
  setDoc, where, writeBatch,
} from 'firebase/firestore';
import { fb } from './init.js';
import { paths } from './paths.js';
import { addDays, dayKey } from '../lib/time.js';
import { scoreUpdate } from '../lib/score.js';
import { cleanGoals } from '../lib/goals.js';
import { isCode, randomCode, randomId } from '../lib/code.js';
import { sessionState } from '../lib/session.js';
import { clockReady, serverNow, stampAndCalibrate } from './clock.js';

/* How many past days a recompute loads (streaks older than this continue from records.streakStart). */
export const WINDOW_DAYS = 120;

export const userRef = (uid) => doc(fb().db, ...paths.user(uid));
export const dayRef = (uid, key) => doc(fb().db, ...paths.day(uid, key));
export const recordsRef = (uid) => doc(fb().db, ...paths.records(uid));

/* The one error a command throws: `key` is the i18n key of the sentence the UI shows. */
export class ApiError extends Error {
  constructor(key) { super(key); this.key = key; }
}

/* Kind 1. A write is saved on the device at once and sent when the network allows. Wait for the server up
   to `ms`, then carry on: on a slow connection the user should not stare at a button. */
export function ownWrite(write, ms = 5000) {
  return Promise.race([write, new Promise((resolve) => setTimeout(resolve, ms))])
    .then(() => undefined, () => { throw new ApiError('save_err'); });
}

/* Kind 3: after a write that changes a score, the records follow when the server can be read. */
function recomputeLater(uid, options) {
  recomputeScores(uid, options).catch(() => { /* recomputed again after the next session or check-in */ });
}

export async function getProfile(uid) {
  const snap = await getDoc(userRef(uid));
  return snap.exists() ? snap.data() : null;
}

/* Kind 1. users/{uid}.goals = { studyH, pattern, sleepH, phoneFreeH }, then today's score follows the new
   goals (in the background). */
export async function saveGoals(uid, goals) {
  await ownWrite(setDoc(userRef(uid), { goals }, { merge: true }));
  recomputeLater(uid, { goals });
}

/* Kind 1. Merge fields into users/{uid}: the language, the goals with a new session pattern... */
export function saveProfile(uid, fields) {
  return ownWrite(setDoc(userRef(uid), fields, { merge: true }));
}

/* Kind 1. users/{uid} = { name, lang, createdAt }. Merged, so signing in again on the same device keeps
   the goals. */
export function createProfile(uid, { name, lang }) {
  return ownWrite(setDoc(userRef(uid), { name, lang, createdAt: serverTimestamp() }, { merge: true }));
}

/* Recompute today's score, this week's score, the streak and the records after anything that changes a
   score (a session ending, the evening check-in, new goals). Returns what it computed. It reads the server
   (or the device's cache) and throws Firestore's own errors: the commands run it as background work
   (recomputeLater). */
export async function recomputeScores(uid, { goals, now = new Date() } = {}) {
  const { db } = fb();
  const today = dayKey(now);
  const windowStart = addDays(today, -WINDOW_DAYS);
  const [daysSnap, recSnap, userSnap] = await Promise.all([
    getDocs(query(collection(db, ...paths.days(uid)), where(documentId(), '>=', windowStart))),
    getDoc(recordsRef(uid)),
    goals ? null : getDoc(userRef(uid)),
  ]);
  const g = cleanGoals(goals || (userSnap && userSnap.exists() ? userSnap.data().goals : null));
  const days = {};
  daysSnap.forEach((d) => { days[d.id] = d.data(); });
  const update = scoreUpdate({ days, goals: g, records: recSnap.exists() ? recSnap.data() : {}, now, windowStart });

  const writes = [setDoc(recordsRef(uid), update.records)];
  if (update.dayScoreChanged) writes.push(setDoc(dayRef(uid, update.today), { score: update.dayScore }, { merge: true }));
  await Promise.all(writes);

  days[update.today] = { ...(days[update.today] || {}), score: update.dayScore };
  return { ...update, days, goals: g };
}

/* Kind 1. A session's visible minutes go to today (users/{uid}/days/{today}.studyMin and .breakMin), then
   today's score and the records follow (in the background). */
export async function addSessionMinutes(uid, { studyMin, breakMin }, now = new Date()) {
  if (studyMin > 0 || breakMin > 0) {
    await ownWrite(setDoc(dayRef(uid, dayKey(now)), { studyMin: increment(studyMin), breakMin: increment(breakMin) }, { merge: true }));
  }
  recomputeLater(uid, { now });
}

/* Kind 1. The evening check-in (brief §20): last night's sleep and today's phone-free time on today's day,
   then today's score and the records follow (in the background: offline, the day is still saved). */
export async function saveCheckin(uid, { sleepH, phoneFreeH }, now = new Date()) {
  await ownWrite(setDoc(dayRef(uid, dayKey(now)), { sleepH, phoneFreeH }, { merge: true }));
  recomputeLater(uid, { now });
}

/* ---------- Circles ---------- */

export const MAX_MEMBERS = 8;
export const circleRef = (code) => doc(fb().db, ...paths.circle(code));
export const memberRef = (code, uid) => doc(fb().db, ...paths.member(code, uid));


const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
const asApiError = (e) => (e instanceof ApiError ? e : new ApiError('net_err'));

/* Kind 2. Transactions need the server. Offline, or on a connection too slow to answer, stop waiting after
   `ms` (the work itself goes on). Whatever goes wrong comes out as an ApiError the UI can name: its own
   key, or 'net_err' for anything else (a failed transaction, a refused write). */
export function online(work, ms = 8000) {
  if (offline()) return Promise.reject(new ApiError('net_err'));
  let timer;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new ApiError('net_err')), ms); });
  return Promise.race([work, timeout])
    .catch((e) => { throw asApiError(e); })
    .finally(() => clearTimeout(timer));
}

const freshMember = (name) => ({ name, status: 'idle', leaves: 0, lastSeen: serverTimestamp() });

/* Kind 2. circles/{code} = { name, weeklyGoal, members: [uid], hostId: uid, phase: 'idle', createdAt }
   and the host's member document, in one transaction. A code already taken is skipped and another one drawn.
   Resolves with the code. Not bounded in time (ADR-005): the page waits on it with online(), and when that
   wait runs out, it waits on this same promise again instead of making a second circle. */
export function createCircle(uid, { name, weeklyGoal, memberName }) {
  if (offline()) return Promise.reject(new ApiError('net_err'));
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
    throw new ApiError('net_err'); // six taken codes in a row: something else is wrong
  };
  return attempt().catch((e) => { throw asApiError(e); });
}

/* Kind 2. Adds the user to circles/{code}.members and writes their member document, in one transaction, so two
   people joining at once cannot push a circle past 8. Joining a circle you are already in just opens it.
   Two people joining at the same moment both read the same list. The uid is added with arrayUnion, so the
   server adds it to the list as it is when the write lands (a whole list read earlier would drop the other
   joiner, and the rules refuse that). If the rules still refuse (the circle changed in between, say it just
   filled up), the join reads it again once, and says 'full' or joins. */
export async function joinCircle(uid, code, memberName) {
  if (!isCode(code)) throw new ApiError('no_circle');
  const { db } = fb();
  const circle = circleRef(code);
  const member = memberRef(code, uid);
  const once = () => runTransaction(db, async (tx) => {
    const snap = await tx.get(circle);
    if (!snap.exists()) throw new ApiError('no_circle');
    const members = snap.data().members || [];
    if (members.includes(uid)) return;
    if (members.length >= MAX_MEMBERS) throw new ApiError('full');
    tx.update(circle, { members: arrayUnion(uid) });
    tx.set(member, freshMember(memberName));
  });
  const attempt = once().catch((e) => {
    if (e && e.code === 'permission-denied') return once();
    throw e;
  });
  await online(attempt);
}

/* Kind 1. A new name on the profile, then on the member document of every circle (in the background), so
   friends see the new initial. A circle that misses it is repaired by the next visit to its page (the
   arrival heartbeat writes the name). */
export async function saveName(uid, name) {
  await saveProfile(uid, { name });
  renameInCircles(uid, name).catch(() => { /* repaired by the next arrival heartbeat */ });
}

async function renameInCircles(uid, name) {
  const { db } = fb();
  const circles = await getDocs(query(collection(db, ...paths.circles()), where('members', 'array-contains', uid)));
  if (circles.empty) return;
  const batch = writeBatch(db);
  circles.forEach((c) => batch.set(memberRef(c.id, uid), { name }, { merge: true }));
  await batch.commit();
}

/* ---------- Delete my data ---------- */

/* Kind 2. Everything stored about the user, in the order the rules allow: leave every circle (uid out of
   `members`, member document deleted), then the days, the records and the profile. Safe to run again
   after a failure. The account itself and this device's data are the caller's last steps (forgetDevice,
   clearAll). */
export async function deleteUserData(uid) {
  const { db } = fb();
  const work = async () => {
    const circles = await getDocs(query(collection(db, ...paths.circles()), where('members', 'array-contains', uid)));
    for (const c of circles.docs) await removeFromCircle(uid, c.id);
    const days = await getDocs(collection(db, ...paths.days(uid)));
    const refs = [...days.docs.map((d) => d.ref), recordsRef(uid), userRef(uid)];
    for (let i = 0; i < refs.length; i += 400) { // a batch holds at most 500 writes
      const batch = writeBatch(db);
      refs.slice(i, i + 400).forEach((r) => batch.delete(r));
      await batch.commit();
    }
  };
  await online(work(), 20000);
}

/* ---------- On the circle page ---------- */

/* Out of circles/{code}: uid out of `members` and the member document deleted, in one batch. */
function removeFromCircle(uid, code) {
  const batch = writeBatch(fb().db);
  batch.update(circleRef(code), { members: arrayRemove(uid) });
  batch.delete(memberRef(code, uid));
  return batch.commit();
}

/* Kind 2. Leaving the circle. */
export async function leaveCircle(uid, code) {
  await online(removeFromCircle(uid, code));
}

/* Kind 3. Presence while on the circle page: `here` marks the member as present between sessions (status idle,
   name repaired if the document lost it); every later beat only refreshes lastSeen. Each beat also
   measures the server clock. Fire and forget: offline, the beats wait in the local queue. */
export function heartbeat(uid, code, { here = false, name } = {}) {
  const fields = here ? { status: 'idle', ...(name ? { name } : {}) } : {};
  stampAndCalibrate(memberRef(code, uid), fields).catch(() => { /* not a member any more, or offline */ });
}

/* Kind 2. Start a session, as a transaction on the circle: only when no session is running (a session that ran
   out counts as none). If someone else started one a moment earlier, theirs is the session: its id is
   returned and nothing is written. Whether a session ran out is decided in server time, so the start
   first waits (up to 3 s) for the clock offset the page's first heartbeat measures. If the rules still
   refuse it (a session this phone took for over is running by the server's clock), that session is the
   one to join: its id is returned. */
export async function startSession(code, { focusMin, breakMin }) {
  const { db } = fb();
  if (offline()) throw new ApiError('net_err');
  await clockReady(3000);
  const attempt = runTransaction(db, async (tx) => {
    const snap = await tx.get(circleRef(code));
    if (!snap.exists()) throw new ApiError('no_circle');
    const running = sessionState(snap.data(), serverNow());
    if (running.live) return running.sessionId;
    const sessionId = randomId();
    tx.update(circleRef(code), { phase: 'focus', sessionId, startedAt: serverTimestamp(), focusMin, breakMin });
    return sessionId;
  }).catch(async (e) => {
    if (!e || e.code !== 'permission-denied') throw e;
    const circle = (await getDocFromServer(circleRef(code))).data();
    if (circle && circle.sessionId && (circle.phase === 'focus' || circle.phase === 'break')) return circle.sessionId;
    throw e;
  });
  return online(attempt);
}

/* ---------- On the session page ---------- */

/* Kind 3. Entering the session page: status = the phase (or 'left' if the page opened in the background). The
   first time in this session also resets `leaves` and records the sessionId; a reload keeps the count. */
export async function enterSession(uid, code, { sessionId, status, name }) {
  const ref = memberRef(code, uid);
  let again = false;
  try {
    const snap = await getDoc(ref);
    again = snap.exists() && snap.get('sessionId') === sessionId;
  } catch { /* offline with nothing cached: treat as the first time */ }
  const fields = again ? { status } : { status, sessionId, leaves: 0, ...(name ? { name } : {}) };
  return stampAndCalibrate(ref, fields).catch(() => {});
}

/* Kind 3. The page went to the background: out of the circle, one more time left. */
export function markLeft(uid, code) {
  setDoc(memberRef(code, uid), { status: 'left', leaves: increment(1), lastSeen: serverTimestamp() }, { merge: true }).catch(() => {});
}

/* Kind 3. Back on the page (status = the current phase), or done with the session (status = 'idle'). */
export function markStatus(uid, code, status) {
  stampAndCalibrate(memberRef(code, uid), { status }).catch(() => {});
}

const PHASE_ORDER = { focus: 0, break: 1, idle: 2 };

/* Kind 3. Write a phase change the clock says has happened (focus → break → idle). Every phone in the
   session tries; the transaction checks the sessionId and the phase written so far, so only the first one
   writes and the phase never goes back. Resolves true if this phone wrote it, false otherwise (including a
   failure: the next phone will). */
export function advancePhase(code, sessionId, target) {
  return runTransaction(fb().db, async (tx) => {
    const snap = await tx.get(circleRef(code));
    if (!snap.exists()) return false;
    const c = snap.data();
    const from = PHASE_ORDER[c.phase] ?? PHASE_ORDER.idle;
    if (c.sessionId !== sessionId || PHASE_ORDER[target] <= from) return false;
    tx.update(circleRef(code), { phase: target });
    return true;
  }).catch(() => false);
}

export const weekRef = (code, weekId) => doc(fb().db, ...paths.week(code, weekId));

/* Kind 3. A session the circle completed counts once towards its weekly challenge: +1 to sessionsDone only
   if the sessionId is not in countedSessions yet, so any phone may try and the circle still gets exactly
   one. Resolves true if this phone counted it, false otherwise (including a failure: the next phone will). */
export function countSession(code, weekId, sessionId) {
  return runTransaction(fb().db, async (tx) => {
    const snap = await tx.get(weekRef(code, weekId));
    const w = snap.exists() ? snap.data() : {};
    const counted = Array.isArray(w.countedSessions) ? w.countedSessions : [];
    if (counted.includes(sessionId)) return false;
    tx.set(weekRef(code, weekId), { sessionsDone: (Number(w.sessionsDone) || 0) + 1, countedSessions: [...counted, sessionId] });
    return true;
  }).catch(() => false);
}
