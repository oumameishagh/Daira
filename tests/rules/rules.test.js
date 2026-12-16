/* Firestore security rules, run against the emulator: `npm run test:rules`. */
import { afterAll, afterEach, beforeAll, describe, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import {
  deleteDoc, doc, getDoc, getDocs, collection, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch,
} from 'firebase/firestore';

vi.setConfig({ testTimeout: 30000, hookTimeout: 60000 });

let env;
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-daira',
    firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') },
  });
});
afterEach(() => env.clearFirestore());
afterAll(() => env.cleanup());

const db = (uid) => (uid ? env.authenticatedContext(uid).firestore() : env.unauthenticatedContext().firestore());
const seed = (path, data) => env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), path), data));
const circleData = (members, extra = {}) => ({
  name: 'L3 Réseaux', weeklyGoal: 10, members, hostId: members[0], phase: 'idle', createdAt: 1, ...extra,
});
/* A circle as createCircle writes it. */
const newCircle = (members, extra = {}) => circleData(members, { createdAt: serverTimestamp(), ...extra });

/* Sessions: ids as randomId makes them, a start time `min` minutes ago by the server clock. */
const HEX = 'a1b2c3d4e5f60718';
const HEX2 = '0f1e2d3c4b5a6978';
const ago = (min) => Timestamp.fromMillis(Date.now() - min * 60000);
const running = (extra = {}) => ({ phase: 'focus', sessionId: HEX, startedAt: ago(1), focusMin: 25, breakMin: 5, ...extra });
const start = (extra = {}) => ({ phase: 'focus', sessionId: HEX2, startedAt: serverTimestamp(), focusMin: 25, breakMin: 5, ...extra });

describe('users tree', () => {
  it('lets a user read and write their own profile, days and records', async () => {
    const a = db('alice');
    await assertSucceeds(setDoc(doc(a, 'users/alice'), { name: 'Alice', lang: 'fr' }));
    await assertSucceeds(getDoc(doc(a, 'users/alice')));
    await assertSucceeds(setDoc(doc(a, 'users/alice/days/2026-12-14'), { studyMin: 48 }));
    await assertSucceeds(setDoc(doc(a, 'users/alice/records/main'), { bestWeek: 19 }));
    await assertSucceeds(getDocs(collection(a, 'users/alice/days')));
  });

  it("blocks reading or writing another user's data", async () => {
    await seed('users/alice', { name: 'Alice' });
    await seed('users/alice/days/2026-12-14', { studyMin: 48 });
    const b = db('bob');
    await assertFails(getDoc(doc(b, 'users/alice')));
    await assertFails(getDoc(doc(b, 'users/alice/days/2026-12-14')));
    await assertFails(getDocs(collection(b, 'users/alice/days')));
    await assertFails(setDoc(doc(b, 'users/alice/records/main'), { bestWeek: 28 }));
    await assertFails(updateDoc(doc(b, 'users/alice'), { name: 'Eve' }));
  });

  it('blocks visitors who are not signed in', async () => {
    await seed('users/alice', { name: 'Alice' });
    await assertFails(getDoc(doc(db(null), 'users/alice')));
    await assertFails(setDoc(doc(db(null), 'users/x'), { name: 'X' }));
  });
});

describe('circles: create and read', () => {
  it('lets a user create a circle as its sole member and host', async () => {
    await assertSucceeds(setDoc(doc(db('alice'), 'circles/K7M2'), newCircle(['alice'])));
  });

  it('rejects other members, another host, bad codes and bad settings', async () => {
    const a = db('alice');
    await assertFails(setDoc(doc(a, 'circles/K7M2'), newCircle(['alice', 'bob'])));
    await assertFails(setDoc(doc(a, 'circles/K7M2'), newCircle(['alice'], { hostId: 'bob' })));
    await assertFails(setDoc(doc(a, 'circles/k7m2'), newCircle(['alice'])));
    await assertFails(setDoc(doc(a, 'circles/IO01'), newCircle(['alice'])));
    await assertFails(setDoc(doc(a, 'circles/K7M2X'), newCircle(['alice'])));
    await assertFails(setDoc(doc(a, 'circles/K7M2'), newCircle(['alice'], { name: '' })));
    await assertFails(setDoc(doc(a, 'circles/K7M2'), newCircle(['alice'], { name: 'x'.repeat(25) })));
    await assertFails(setDoc(doc(a, 'circles/K7M2'), newCircle(['alice'], { weeklyGoal: 2 })));
    await assertFails(setDoc(doc(a, 'circles/K7M2'), newCircle(['alice'], { weeklyGoal: 31 })));
    await assertFails(setDoc(doc(a, 'circles/K7M2'), newCircle(['alice'], { phase: 'focus' })));
    await assertFails(setDoc(doc(db(null), 'circles/K7M2'), newCircle(['alice'])));
  });

  it('rejects extra fields and a creation time that is not the server\'s', async () => {
    const a = db('alice');
    await assertFails(setDoc(doc(a, 'circles/K7M2'), newCircle(['alice'], { sessionId: HEX })));
    await assertFails(setDoc(doc(a, 'circles/K7M2'), newCircle(['alice'], { createdAt: Timestamp.now() })));
    await assertFails(setDoc(doc(a, 'circles/K7M2'), circleData(['alice'])));
  });

  it('lets any signed-in user read a circle (to join by code), but not visitors', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    await assertSucceeds(getDoc(doc(db('bob'), 'circles/K7M2')));
    await assertSucceeds(getDoc(doc(db('bob'), 'circles/ZZZZ')));
    await assertFails(getDoc(doc(db(null), 'circles/K7M2')));
  });

  it('lets a user list the circles they belong to', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    await assertSucceeds(getDocs(query(collection(db('alice'), 'circles'), where('members', 'array-contains', 'alice'))));
  });
});

describe('circles: joining', () => {
  it('lets a non-member add exactly themselves', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    await assertSucceeds(updateDoc(doc(db('bob'), 'circles/K7M2'), { members: ['alice', 'bob'] }));
  });

  it('lets a non-member join and create their member document in one batch', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    const b = db('bob');
    const batch = writeBatch(b);
    batch.update(doc(b, 'circles/K7M2'), { members: ['alice', 'bob'] });
    batch.set(doc(b, 'circles/K7M2/members/bob'), { name: 'Bob', status: 'idle', leaves: 0, lastSeen: serverTimestamp() });
    await assertSucceeds(batch.commit());
  });

  it('blocks adding someone else, adding two people, or changing anything else while joining', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    const b = db('bob');
    await assertFails(updateDoc(doc(b, 'circles/K7M2'), { members: ['alice', 'carol'] }));
    await assertFails(updateDoc(doc(b, 'circles/K7M2'), { members: ['alice', 'bob', 'carol'] }));
    await assertFails(updateDoc(doc(b, 'circles/K7M2'), { members: ['bob'] }));
    await assertFails(updateDoc(doc(b, 'circles/K7M2'), { members: ['alice', 'bob'], name: 'Mine' }));
    await assertFails(updateDoc(doc(b, 'circles/K7M2'), { phase: 'focus' }));
  });

  it('blocks joining a full circle (8 members)', async () => {
    const eight = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'];
    await seed('circles/K7M2', circleData(eight));
    await assertFails(updateDoc(doc(db('bob'), 'circles/K7M2'), { members: [...eight, 'bob'] }));
  });

  it('lets the eighth member join', async () => {
    const seven = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7'];
    await seed('circles/K7M2', circleData(seven));
    await assertSucceeds(updateDoc(doc(db('bob'), 'circles/K7M2'), { members: [...seven, 'bob'] }));
  });
});

describe('circles: starting a session', () => {
  it.each([[25, 5], [50, 10], [0.5, 0.25]])('lets a member start a %s/%s session', async (focusMin, breakMin) => {
    await seed('circles/K7M2', circleData(['alice', 'bob']));
    await assertSucceeds(updateDoc(doc(db('bob'), 'circles/K7M2'), start({ focusMin, breakMin })));
  });

  it('lets a start replace a session that ran out, or one left broken', async () => {
    const a = doc(db('alice'), 'circles/K7M2');
    await seed('circles/K7M2', circleData(['alice'], running({ phase: 'break', startedAt: ago(200) })));
    await assertSucceeds(updateDoc(a, start()));
    await seed('circles/K7M2', circleData(['alice'], { phase: 'focus', sessionId: HEX }));
    await assertSucceeds(updateDoc(a, start()));
    await seed('circles/K7M2', circleData(['alice'], running({ focusMin: 45, breakMin: 3, startedAt: 7 })));
    await assertSucceeds(updateDoc(a, start({ focusMin: 50, breakMin: 10 })));
  });

  it('refuses a start while a session is still running by the server clock (#41)', async () => {
    const b = doc(db('bob'), 'circles/K7M2');
    await seed('circles/K7M2', circleData(['alice', 'bob'], running()));
    await assertFails(updateDoc(b, start()));
    await seed('circles/K7M2', circleData(['alice', 'bob'], running({ phase: 'break', startedAt: ago(27) })));
    await assertFails(updateDoc(b, start({ focusMin: 50, breakMin: 10 })));
    await seed('circles/K7M2', circleData(['alice', 'bob'], running({ startedAt: ago(29.8) })));
    await assertFails(updateDoc(b, start()));
  });

  it('lets a start through in the last five seconds of a session, as for idle', async () => {
    await seed('circles/K7M2', circleData(['alice', 'bob'], running({ phase: 'break', startedAt: ago(29.95) })));
    await assertSucceeds(updateDoc(doc(db('bob'), 'circles/K7M2'), start()));
  });

  it('rejects a start with a bad id, phase, time or pattern, or with anything else', async () => {
    // A session that ran out, so that each start below is refused for its own reason only.
    await seed('circles/K7M2', circleData(['alice', 'bob'], running({ startedAt: ago(200) })));
    const b = doc(db('bob'), 'circles/K7M2');
    await assertFails(updateDoc(b, start({ sessionId: 's1' })));
    await assertFails(updateDoc(b, start({ sessionId: HEX })));
    await assertFails(updateDoc(b, start({ sessionId: HEX2.toUpperCase() })));
    await assertFails(updateDoc(b, start({ phase: 'break' })));
    await assertFails(updateDoc(b, start({ startedAt: Timestamp.now() })));
    await assertFails(updateDoc(b, start({ startedAt: ago(-60) })));
    await assertFails(updateDoc(b, start({ focusMin: 30, breakMin: 5 })));
    await assertFails(updateDoc(b, start({ focusMin: 25, breakMin: 10 })));
    await assertFails(updateDoc(b, start({ focusMin: '25' })));
    await assertFails(updateDoc(b, start({ name: 'Mine' })));
    await assertFails(updateDoc(b, start({ hostId: 'bob' })));
    await assertFails(updateDoc(b, { phase: 'focus', sessionId: HEX2, focusMin: 50, breakMin: 10 }));
  });

  it('rejects a start with no start time on a new circle', async () => {
    await seed('circles/K7M2', circleData(['alice', 'bob']));
    await assertFails(updateDoc(doc(db('bob'), 'circles/K7M2'), { phase: 'focus', sessionId: HEX, focusMin: 50, breakMin: 10 }));
  });

  it('blocks non-members from changing a circle', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    await assertFails(updateDoc(doc(db('bob'), 'circles/K7M2'), start()));
    await assertFails(updateDoc(doc(db('bob'), 'circles/K7M2'), { phase: 'focus' }));
  });
});

describe('circles: advancing the phase', () => {
  it.each([[25, 5], [50, 10], [0.5, 0.25]])('lets a member move %s/%s focus → break → idle once each is due', async (focusMin, breakMin) => {
    const b = doc(db('bob'), 'circles/K7M2');
    await seed('circles/K7M2', circleData(['alice', 'bob'], running({ focusMin, breakMin, startedAt: ago(focusMin + 0.05) })));
    await assertSucceeds(updateDoc(b, { phase: 'break' }));
    await seed('circles/K7M2', circleData(['alice', 'bob'], running({ phase: 'break', focusMin, breakMin, startedAt: ago(focusMin + breakMin + 0.05) })));
    await assertSucceeds(updateDoc(b, { phase: 'idle' }));
  });

  it('lets a phone that missed the break move focus → idle', async () => {
    await seed('circles/K7M2', circleData(['alice', 'bob'], running({ startedAt: ago(31) })));
    await assertSucceeds(updateDoc(doc(db('bob'), 'circles/K7M2'), { phase: 'idle' }));
  });

  it('allows a phase up to 5 s early, not more', async () => {
    const b = doc(db('bob'), 'circles/K7M2');
    await seed('circles/K7M2', circleData(['alice', 'bob'], running({ startedAt: Timestamp.fromMillis(Date.now() - 25 * 60000 + 15000) })));
    await assertFails(updateDoc(b, { phase: 'break' }));
    await seed('circles/K7M2', circleData(['alice', 'bob'], running({ startedAt: Timestamp.fromMillis(Date.now() - 25 * 60000 + 2000) })));
    await assertSucceeds(updateDoc(b, { phase: 'break' }));
    await seed('circles/K7M2', circleData(['alice', 'bob'], running({ phase: 'break', startedAt: Timestamp.fromMillis(Date.now() - 30 * 60000 + 15000) })));
    await assertFails(updateDoc(b, { phase: 'idle' }));
  });

  it('rejects going back, standing still, or changing anything else with the phase', async () => {
    const b = doc(db('bob'), 'circles/K7M2');
    await seed('circles/K7M2', circleData(['alice', 'bob'], running({ startedAt: ago(26) })));
    await assertFails(updateDoc(b, { phase: 'focus' }));
    await assertFails(updateDoc(b, { phase: 'paused' }));
    await assertFails(updateDoc(b, { phase: 'break', sessionId: HEX2 }));
    await assertFails(updateDoc(b, { phase: 'break', focusMin: 0.5, breakMin: 0.25 }));
    await assertFails(updateDoc(b, { phase: 'break', startedAt: ago(40) }));
    await seed('circles/K7M2', circleData(['alice', 'bob'], running({ phase: 'break', startedAt: ago(31) })));
    await assertFails(updateDoc(b, { phase: 'focus' }));
    await assertFails(updateDoc(b, { phase: 'break' }));
    await seed('circles/K7M2', circleData(['alice', 'bob'], running({ phase: 'idle', startedAt: ago(31) })));
    await assertFails(updateDoc(b, { phase: 'break' }));
  });

  it('rejects advancing a circle whose session cannot be timed', async () => {
    const a = doc(db('alice'), 'circles/K7M2');
    await seed('circles/K7M2', circleData(['alice'], { phase: 'focus', sessionId: HEX }));
    await assertFails(updateDoc(a, { phase: 'idle' }));
    await seed('circles/K7M2', circleData(['alice'], running({ focusMin: 45, breakMin: 3, startedAt: ago(100) })));
    await assertFails(updateDoc(a, { phase: 'idle' }));
    await seed('circles/K7M2', circleData(['alice'], running({ startedAt: Date.now() - 100 * 60000 })));
    await assertFails(updateDoc(a, { phase: 'idle' }));
  });
});

describe('circles: leaving and fixed fields', () => {
  it('lets a member leave, but not remove or add someone else', async () => {
    await seed('circles/K7M2', circleData(['alice', 'bob', 'carol']));
    const b = db('bob');
    await assertFails(updateDoc(doc(b, 'circles/K7M2'), { members: ['bob', 'carol'] }));
    await assertFails(updateDoc(doc(b, 'circles/K7M2'), { members: ['alice', 'bob', 'carol', 'dave'] }));
    await assertSucceeds(updateDoc(doc(b, 'circles/K7M2'), { members: ['alice', 'carol'] }));
  });

  it('rejects leaving and changing something else in the same write', async () => {
    await seed('circles/K7M2', circleData(['alice', 'bob', 'carol'], running({ startedAt: ago(40) })));
    const b = doc(db('bob'), 'circles/K7M2');
    await assertFails(updateDoc(b, { members: ['alice', 'carol'], phase: 'idle' }));
    await assertFails(updateDoc(b, { members: ['alice', 'carol'], hostId: 'carol' }));
  });

  it('never changes the name, the weekly goal, the host or the creation time', async () => {
    await seed('circles/K7M2', circleData(['alice', 'bob']));
    const a = doc(db('alice'), 'circles/K7M2');
    await assertFails(updateDoc(a, { name: 'Autre' }));
    await assertFails(updateDoc(a, { weeklyGoal: 12 }));
    await assertFails(updateDoc(a, { hostId: 'bob' }));
    await assertFails(updateDoc(a, { createdAt: serverTimestamp() }));
  });

  it('never deletes a circle', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    await assertFails(deleteDoc(doc(db('alice'), 'circles/K7M2')));
  });
});

describe('member documents', () => {
  /* A member document as joinCircle and the heartbeats write it. */
  const fresh = (name) => ({ name, status: 'idle', leaves: 0, lastSeen: serverTimestamp() });

  it('can be written only by their own uid, who must be a member', async () => {
    await seed('circles/K7M2', circleData(['alice', 'bob']));
    const a = db('alice');
    await assertSucceeds(setDoc(doc(a, 'circles/K7M2/members/alice'), fresh('Alice')));
    await assertSucceeds(updateDoc(doc(a, 'circles/K7M2/members/alice'), { status: 'left', leaves: 1, lastSeen: serverTimestamp() }));
    await assertFails(setDoc(doc(a, 'circles/K7M2/members/bob'), fresh('Bob')));
    await assertFails(setDoc(doc(db('eve'), 'circles/K7M2/members/eve'), fresh('Eve')));
  });

  it('can be created with only some of the fields (a heartbeat before the join wrote it)', async () => {
    await seed('circles/K7M2', circleData(['alice', 'bob']));
    await assertSucceeds(setDoc(doc(db('alice'), 'circles/K7M2/members/alice'), { lastSeen: serverTimestamp() }));
    await assertSucceeds(setDoc(doc(db('bob'), 'circles/K7M2/members/bob'), { status: 'idle', name: 'Bob', lastSeen: serverTimestamp() }));
  });

  it('rejects other fields and invalid values, on create and on update', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    const ref = doc(db('alice'), 'circles/K7M2/members/alice');
    const bad = [
      { ...fresh('Alice'), role: 'host' },
      fresh(''),
      fresh('x'.repeat(21)),
      fresh(42),
      { ...fresh('Alice'), status: 'away' },
      { ...fresh('Alice'), leaves: -1 },
      { ...fresh('Alice'), leaves: 1.5 },
      { ...fresh('Alice'), lastSeen: Timestamp.now() },
      { ...fresh('Alice'), sessionId: 's1' },
    ];
    for (const data of bad) await assertFails(setDoc(ref, data));
    await seed('circles/K7M2/members/alice', { name: 'Alice', status: 'idle', leaves: 0, lastSeen: 1 });
    for (const data of bad) await assertFails(setDoc(ref, data, { merge: true }));
    await assertFails(updateDoc(ref, { status: 'away' }));
    await assertFails(updateDoc(ref, { lastSeen: 5 }));
  });

  it('checks only the fields a write changes, so older documents stay writable', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    await seed('circles/K7M2/members/alice', { name: 'A name longer than twenty', status: 'gone', leaves: 'x', lastSeen: 1 });
    const ref = doc(db('alice'), 'circles/K7M2/members/alice');
    await assertSucceeds(setDoc(ref, { status: 'idle', lastSeen: serverTimestamp() }, { merge: true }));
    await assertSucceeds(setDoc(ref, { name: 'Alice' }, { merge: true }));
  });

  it('are readable by members only', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    await seed('circles/K7M2/members/alice', { name: 'Alice', status: 'focus' });
    await assertSucceeds(getDoc(doc(db('alice'), 'circles/K7M2/members/alice')));
    await assertSucceeds(getDocs(collection(db('alice'), 'circles/K7M2/members')));
    await assertFails(getDoc(doc(db('bob'), 'circles/K7M2/members/alice')));
    await assertFails(getDocs(collection(db('bob'), 'circles/K7M2/members')));
  });

  it('can be deleted by their owner when leaving', async () => {
    await seed('circles/K7M2', circleData(['alice', 'bob']));
    await seed('circles/K7M2/members/bob', { name: 'Bob' });
    await seed('circles/K7M2/members/alice', { name: 'Alice' });
    await assertFails(deleteDoc(doc(db('bob'), 'circles/K7M2/members/alice')));
    await assertSucceeds(deleteDoc(doc(db('bob'), 'circles/K7M2/members/bob')));
  });
});

describe('weekly challenge', () => {
  const week = 'circles/K7M2/weeks/2026-W51';

  it('is readable by members only', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    await seed(week, { sessionsDone: 1, countedSessions: [HEX] });
    await assertSucceeds(getDoc(doc(db('alice'), week)));
    await assertFails(getDoc(doc(db('bob'), week)));
  });

  it('lets a member count one session at a time', async () => {
    await seed('circles/K7M2', circleData(['alice', 'bob']));
    await assertSucceeds(setDoc(doc(db('alice'), week), { sessionsDone: 1, countedSessions: [HEX] }));
    await assertSucceeds(setDoc(doc(db('bob'), week), { sessionsDone: 2, countedSessions: [HEX, HEX2] }));
    await assertFails(setDoc(doc(db('carol'), 'circles/K7M2/weeks/2026-W52'), { sessionsDone: 1, countedSessions: [HEX] }));
  });

  it('counts on from an older document without the list, or with a list that is not one', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    await seed(week, { sessionsDone: 3 });
    await assertSucceeds(setDoc(doc(db('alice'), week), { sessionsDone: 4, countedSessions: [HEX] }));
    await seed(week, { sessionsDone: 3, countedSessions: 'none' });
    await assertSucceeds(setDoc(doc(db('alice'), week), { sessionsDone: 4, countedSessions: [HEX] }));
  });

  it('rejects any other change to the count', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    await seed(week, { sessionsDone: 1, countedSessions: [HEX] });
    const ref = doc(db('alice'), week);
    const third = 'ffffffffffffffff';
    await assertFails(setDoc(ref, { sessionsDone: 9, countedSessions: [HEX, HEX2] }));
    await assertFails(setDoc(ref, { sessionsDone: 2, countedSessions: [HEX, HEX] }));
    await assertFails(setDoc(ref, { sessionsDone: 3, countedSessions: [HEX, HEX2, third] }));
    await assertFails(setDoc(ref, { sessionsDone: 2, countedSessions: [HEX2, third] }));
    await assertFails(setDoc(ref, { sessionsDone: 2, countedSessions: [HEX, 's1'] }));
    await assertFails(setDoc(ref, { sessionsDone: 1, countedSessions: [HEX] }));
    await assertFails(setDoc(ref, { sessionsDone: 0, countedSessions: [] }));
    await assertFails(setDoc(ref, { sessionsDone: 2, countedSessions: [HEX, HEX2], note: 'x' }));
    await assertFails(setDoc(ref, { sessionsDone: 2.5, countedSessions: [HEX, HEX2] }));
    await assertFails(deleteDoc(ref));
  });

  it('rejects week ids that isoWeekId does not make', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    for (const id of ['2026-51', '2026-W5', 'week', '2026-W51x']) {
      await assertFails(setDoc(doc(db('alice'), `circles/K7M2/weeks/${id}`), { sessionsDone: 1, countedSessions: [HEX] }));
    }
  });

  it('holds at most 500 sessions in a week', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    const ids = Array.from({ length: 500 }, (_, i) => i.toString(16).padStart(16, '0'));
    await seed(week, { sessionsDone: 499, countedSessions: ids.slice(0, 499) });
    await assertSucceeds(setDoc(doc(db('alice'), week), { sessionsDone: 500, countedSessions: ids }));
    await assertFails(setDoc(doc(db('alice'), week), { sessionsDone: 501, countedSessions: [...ids, HEX] }));
  });
});
