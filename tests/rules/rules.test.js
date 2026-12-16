/* Firestore security rules, run against the emulator: `npm run test:rules`. */
import { afterAll, afterEach, beforeAll, describe, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, getDocs, collection, query, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';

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
    await assertSucceeds(setDoc(doc(db('alice'), 'circles/K7M2'), circleData(['alice'])));
  });

  it('rejects other members, another host, bad codes and bad settings', async () => {
    const a = db('alice');
    await assertFails(setDoc(doc(a, 'circles/K7M2'), circleData(['alice', 'bob'])));
    await assertFails(setDoc(doc(a, 'circles/K7M2'), circleData(['alice'], { hostId: 'bob' })));
    await assertFails(setDoc(doc(a, 'circles/k7m2'), circleData(['alice'])));
    await assertFails(setDoc(doc(a, 'circles/IO01'), circleData(['alice'])));
    await assertFails(setDoc(doc(a, 'circles/K7M2X'), circleData(['alice'])));
    await assertFails(setDoc(doc(a, 'circles/K7M2'), circleData(['alice'], { name: '' })));
    await assertFails(setDoc(doc(a, 'circles/K7M2'), circleData(['alice'], { name: 'x'.repeat(25) })));
    await assertFails(setDoc(doc(a, 'circles/K7M2'), circleData(['alice'], { weeklyGoal: 2 })));
    await assertFails(setDoc(doc(a, 'circles/K7M2'), circleData(['alice'], { weeklyGoal: 31 })));
    await assertFails(setDoc(doc(a, 'circles/K7M2'), circleData(['alice'], { phase: 'focus' })));
    await assertFails(setDoc(doc(db(null), 'circles/K7M2'), circleData(['alice'])));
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
    batch.set(doc(b, 'circles/K7M2/members/bob'), { name: 'Bob', status: 'idle', leaves: 0 });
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

describe('circles: members updating', () => {
  it('lets a member start a session and change phase', async () => {
    await seed('circles/K7M2', circleData(['alice', 'bob']));
    await assertSucceeds(updateDoc(doc(db('bob'), 'circles/K7M2'), { phase: 'focus', sessionId: 's1', focusMin: 50, breakMin: 10 }));
  });

  it('blocks non-members from changing a circle', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    await assertFails(updateDoc(doc(db('bob'), 'circles/K7M2'), { phase: 'focus' }));
  });

  it('lets a member leave, but not remove or add someone else', async () => {
    await seed('circles/K7M2', circleData(['alice', 'bob', 'carol']));
    const b = db('bob');
    await assertFails(updateDoc(doc(b, 'circles/K7M2'), { members: ['bob', 'carol'] }));
    await assertFails(updateDoc(doc(b, 'circles/K7M2'), { members: ['alice', 'bob', 'carol', 'dave'] }));
    await assertSucceeds(updateDoc(doc(b, 'circles/K7M2'), { members: ['alice', 'carol'] }));
  });

  it('never deletes a circle', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    await assertFails(deleteDoc(doc(db('alice'), 'circles/K7M2')));
  });
});

describe('member documents', () => {
  it('can be written only by their own uid, who must be a member', async () => {
    await seed('circles/K7M2', circleData(['alice', 'bob']));
    const a = db('alice');
    await assertSucceeds(setDoc(doc(a, 'circles/K7M2/members/alice'), { name: 'Alice', status: 'focus', leaves: 0 }));
    await assertSucceeds(updateDoc(doc(a, 'circles/K7M2/members/alice'), { status: 'left', leaves: 1 }));
    await assertFails(setDoc(doc(a, 'circles/K7M2/members/bob'), { name: 'Bob', status: 'left' }));
    await assertFails(setDoc(doc(db('eve'), 'circles/K7M2/members/eve'), { name: 'Eve', status: 'focus' }));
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
  it('is readable and writable by members only', async () => {
    await seed('circles/K7M2', circleData(['alice']));
    const a = db('alice');
    await assertSucceeds(setDoc(doc(a, 'circles/K7M2/weeks/2026-W51'), { sessionsDone: 1, countedSessions: ['s1'] }));
    await assertSucceeds(getDoc(doc(a, 'circles/K7M2/weeks/2026-W51')));
    await assertFails(getDoc(doc(db('bob'), 'circles/K7M2/weeks/2026-W51')));
    await assertFails(setDoc(doc(db('bob'), 'circles/K7M2/weeks/2026-W51'), { sessionsDone: 9 }));
  });
});
