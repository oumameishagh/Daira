/* Every write the app makes today, replayed against the security rules (ADR-001). Run with `npm run test:rules`.

   The functions are the real ones from src/firebase/api.js and src/firebase/clock.js. Only `fb()` is swapped
   for a test database signed in as the acting user, and every write they start (setDoc, batch commits,
   transactions, the fire-and-forget ones and those started in the background) is collected and must be
   accepted. Reads are collected too, only to know when background work is over. A rule that refuses one of them refuses a phone in production, including one still running an
   older version from its cache: this file stays green through every rule change. */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, Timestamp } from 'firebase/firestore';
import {
  addSessionMinutes, advancePhase, countSession, createCircle, createProfile, deleteUserData, enterSession, heartbeat,
  joinCircle, leaveCircle, markLeft, markStatus, recomputeScores, saveCheckin, saveGoals, saveName, saveProfile,
  startSession,
} from '../../src/firebase/api.js';
import { randomId } from '../../src/lib/code.js';
import { isoWeekId } from '../../src/lib/time.js';

// vi.mock is hoisted above the imports, so api.js and clock.js load with both mocks in place.
const state = vi.hoisted(() => ({ db: null, writes: [], ops: [], skew: 0 }));

vi.mock('../../src/firebase/init.js', () => ({ fb: () => ({ db: state.db }) }));

// The phone's idea of server time, `skew` ms off (0 unless a test sets it): a phone whose clock is wrong.
vi.mock('../../src/firebase/clock.js', async (importOriginal) => {
  const clock = await importOriginal();
  return { ...clock, serverNow: () => clock.serverNow() + state.skew };
});

vi.mock('firebase/firestore', async (importOriginal) => {
  const fs = await importOriginal();
  const track = (p) => { state.writes.push(p); state.ops.push(p); return p; };
  const trackRead = (p) => { state.ops.push(p); return p; };
  return {
    ...fs,
    getDoc: (...args) => trackRead(fs.getDoc(...args)),
    getDocs: (...args) => trackRead(fs.getDocs(...args)),
    setDoc: (...args) => track(fs.setDoc(...args)),
    runTransaction: (...args) => track(fs.runTransaction(...args)),
    writeBatch: (...args) => {
      const batch = fs.writeBatch(...args);
      const commit = batch.commit.bind(batch);
      batch.commit = () => track(commit());
      return batch;
    },
  };
});

vi.setConfig({ testTimeout: 30000, hookTimeout: 60000 });

let env;
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-daira',
    firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') },
  });
});
afterEach(() => { state.skew = 0; return env.clearFirestore(); });
afterAll(() => env.cleanup());

const dbs = new Map();
const dbOf = (uid) => {
  if (!dbs.has(uid)) dbs.set(uid, env.authenticatedContext(uid).firestore());
  return dbs.get(uid);
};

/* Waits until every read and write started so far has settled and nothing new starts within a moment
   (saveGoals, for one, recomputes the scores in the background after it returns: reads, then writes). */
async function drain() {
  for (let seen = -1; seen !== state.ops.length;) {
    seen = state.ops.length;
    await Promise.allSettled(state.ops);
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
}

/* Runs `act` as `uid`; every write it starts must be accepted. Returns what `act` returned. */
async function allowed(uid, act) {
  await drain();
  state.db = dbOf(uid);
  state.writes.length = 0;
  state.ops.length = 0;
  const result = await act();
  await drain();
  expect(state.writes.length, 'the act made no write').toBeGreaterThan(0);
  const refused = (await Promise.allSettled(state.writes))
    .filter((r) => r.status === 'rejected')
    .map((r) => r.reason?.message || String(r.reason));
  expect(refused).toEqual([]);
  return result;
}

const asAdmin = (work) => env.withSecurityRulesDisabled((ctx) => work(ctx.firestore()));
const read = async (path) => {
  let data;
  await asAdmin(async (d) => { data = (await getDoc(doc(d, path))).data(); });
  return data;
};
const patch = (path, data) => asAdmin((d) => setDoc(doc(d, path), data, { merge: true }));

/* Names at the longest the app lets through: 20 for a person (Start, Settings), 24 for a circle (the
   create sheet). `maxLength` and `slice` count UTF-16 units, so ten emoji fill a person's name. */
const NAMES = {
  latin: { person: 'Marie-Christine Dubo', circle: 'L3 Réseaux et Systèmes 2' },
  arabic: { person: 'نور الهدى بن عبد الله'.slice(0, 20), circle: 'حلقة مراجعة الشبكات والنظم'.slice(0, 24) },
  emoji: { person: '🙂'.repeat(10), circle: '📚'.repeat(12) },
};
const PATTERNS = { '25/5': { focusMin: 25, breakMin: 5 }, '50/10': { focusMin: 50, breakMin: 10 }, quick: { focusMin: 0.5, breakMin: 0.25 } };
const GOALS = { studyH: 4, pattern: '25/5', sleepH: 8, phoneFreeH: 2 };

/* A circle made by `host` through createCircle, with `others` joined through joinCircle. */
async function circleWith(host, others = [], name = NAMES.latin) {
  const code = await allowed(host, () => createCircle(host, { name: name.circle, weeklyGoal: 10, memberName: name.person }));
  for (const uid of others) await allowed(uid, () => joinCircle(uid, code, name.person));
  return code;
}

/* A session in the circle that started `minutesAgo` minutes ago by the server clock, as if a phone had
   started it then: phases are only written once their time is up. */
async function pastSession(code, pattern, minutesAgo) {
  const sessionId = randomId();
  await patch(`circles/${code}`, {
    phase: 'focus', sessionId, startedAt: Timestamp.fromMillis(Date.now() - minutesAgo * 60000), ...pattern,
  });
  return sessionId;
}

describe('test data', () => {
  it('uses names at the longest length the app allows', () => {
    for (const { person, circle } of Object.values(NAMES)) {
      expect(person.length).toBe(20);
      expect(circle.length).toBe(24);
    }
  });
});

describe('profile, days and records (users/{uid})', () => {
  it('createProfile, saveProfile and saveGoals (with its background recompute)', async () => {
    for (const [lang, name] of [['fr', NAMES.latin], ['ar', NAMES.arabic], ['en', NAMES.emoji]]) {
      await allowed('alice', () => createProfile('alice', { name: name.person, lang }));
    }
    await allowed('alice', () => saveProfile('alice', { lang: 'fr' }));
    await allowed('alice', () => saveProfile('alice', { goals: { ...GOALS, pattern: '50/10' } }));
    await allowed('alice', () => saveGoals('alice', GOALS));
    expect((await read('users/alice/records/main'))?.weekScores).toBeTypeOf('object');
  });

  it('addSessionMinutes, saveCheckin and recomputeScores', async () => {
    await allowed('alice', () => createProfile('alice', { name: 'Alice', lang: 'fr' }));
    await allowed('alice', () => addSessionMinutes('alice', { studyMin: 48, breakMin: 9 }));
    await allowed('alice', () => addSessionMinutes('alice', { studyMin: 0.5, breakMin: 0.25 }));
    await allowed('alice', () => saveCheckin('alice', { sleepH: 7.5, phoneFreeH: 1 }));
    await allowed('alice', () => recomputeScores('alice'));
    await allowed('alice', () => recomputeScores('alice', { goals: GOALS }));
  });
});

describe('circles: create, join, rename', () => {
  it.each(Object.keys(NAMES))('createCircle and joinCircle with %s names', async (kind) => {
    const code = await circleWith('alice', ['bob', 'carol'], NAMES[kind]);
    const c = await read(`circles/${code}`);
    expect(c).toMatchObject({ name: NAMES[kind].circle, members: ['alice', 'bob', 'carol'], hostId: 'alice', phase: 'idle' });
    expect((await read(`circles/${code}/members/bob`))?.name).toBe(NAMES[kind].person);
  });

  it('lets the eighth member join', async () => {
    const code = await circleWith('m1', ['m2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8']);
    expect((await read(`circles/${code}`)).members).toHaveLength(8);
  });

  /* Two phones tapping Join together: both transactions read the same members list. Each starts as its own
     user before either is done (joinCircle takes its database when it is called). */
  async function joinTogether(code, uids) {
    await drain();
    const runs = uids.map((uid) => {
      state.db = dbOf(uid);
      return joinCircle(uid, code, `Name ${uid}`);
    });
    const results = await Promise.allSettled(runs);
    return results.map((r) => (r.status === 'fulfilled' ? 'joined' : r.reason?.key || r.reason?.message));
  }

  it('lets two people join at the same moment: both get in', async () => {
    const code = await circleWith('alice');
    expect(await joinTogether(code, ['bob', 'carol'])).toEqual(['joined', 'joined']);
    expect((await read(`circles/${code}`)).members.toSorted()).toEqual(['alice', 'bob', 'carol']);
    expect((await read(`circles/${code}/members/bob`))?.name).toBe('Name bob');
    expect((await read(`circles/${code}/members/carol`))?.name).toBe('Name carol');
  });

  it("two people racing for the eighth place: one gets in, the other is told the circle is 'full'", async () => {
    const code = await circleWith('m1', ['m2', 'm3', 'm4', 'm5', 'm6', 'm7']);
    expect((await joinTogether(code, ['n1', 'n2'])).toSorted()).toEqual(['full', 'joined']);
    expect((await read(`circles/${code}`)).members).toHaveLength(8);
  });

  it('saveName renames the profile and the member document in every circle', async () => {
    const k1 = await circleWith('alice', ['bob']);
    const k2 = await circleWith('carol', ['alice']);
    await allowed('alice', () => saveName('alice', NAMES.arabic.person));
    expect((await read(`circles/${k1}/members/alice`)).name).toBe(NAMES.arabic.person);
    expect((await read(`circles/${k2}/members/alice`)).name).toBe(NAMES.arabic.person);
  });
});

describe('circles: presence', () => {
  it('heartbeat: arriving (status idle, name repaired) and the later beats', async () => {
    const code = await circleWith('alice', ['bob']);
    await allowed('bob', () => heartbeat('bob', code, { here: true, name: NAMES.emoji.person }));
    await allowed('bob', () => heartbeat('bob', code, { here: true }));
    await allowed('bob', () => heartbeat('bob', code));
    expect((await read(`circles/${code}/members/bob`))).toMatchObject({ name: NAMES.emoji.person, status: 'idle' });
  });

  it('heartbeat creates the member document when it is missing', async () => {
    const code = await circleWith('alice', ['bob', 'carol']);
    await asAdmin((d) => deleteDoc(doc(d, `circles/${code}/members/bob`)));
    await asAdmin((d) => deleteDoc(doc(d, `circles/${code}/members/carol`)));
    await allowed('bob', () => heartbeat('bob', code, { here: true, name: 'Bob' }));
    await allowed('carol', () => heartbeat('carol', code));
    expect(await read(`circles/${code}/members/carol`)).toHaveProperty('lastSeen');
  });
});

describe('circles: sessions', () => {
  it.each(Object.keys(PATTERNS))('startSession with the %s pattern', async (p) => {
    const code = await circleWith('alice', ['bob']);
    const sessionId = await allowed('bob', () => startSession(code, PATTERNS[p]));
    expect(sessionId).toMatch(/^[0-9a-f]{16}$/);
    expect(await read(`circles/${code}`)).toMatchObject({ phase: 'focus', sessionId, ...PATTERNS[p] });
  });

  it('startSession replaces a session that ran out, whatever phase it was left in', async () => {
    const code = await circleWith('alice', ['bob']);
    const old = await pastSession(code, PATTERNS['50/10'], 120);
    const sessionId = await allowed('alice', () => startSession(code, PATTERNS['25/5']));
    expect(sessionId).not.toBe(old);
    await patch(`circles/${code}`, { phase: 'break', startedAt: Timestamp.fromMillis(Date.now() - 2 * 3600000) });
    expect(await allowed('bob', () => startSession(code, PATTERNS.quick))).toMatch(/^[0-9a-f]{16}$/);
  });

  it('startSession joins the running session when the rules refuse the start (a phone whose clock is ahead)', async () => {
    const code = await circleWith('alice', ['bob']);
    const running = await pastSession(code, PATTERNS['25/5'], 1);
    await drain();
    state.db = dbOf('bob');
    state.skew = 40 * 60000; // bob's phone thinks the session ended ten minutes ago
    expect(await startSession(code, PATTERNS['50/10'])).toBe(running);
    expect(await read(`circles/${code}`)).toMatchObject({ sessionId: running, focusMin: 25, breakMin: 5 });
  });

  it('enterSession (first time, again, from the background), markLeft and markStatus', async () => {
    const code = await circleWith('alice', ['bob']);
    const sessionId = await allowed('alice', () => startSession(code, PATTERNS['50/10']));
    await allowed('bob', () => enterSession('bob', code, { sessionId, status: 'focus', name: NAMES.arabic.person }));
    await allowed('bob', () => enterSession('bob', code, { sessionId, status: 'focus', name: NAMES.arabic.person }));
    await allowed('alice', () => enterSession('alice', code, { sessionId, status: 'left' }));
    await allowed('bob', () => markLeft('bob', code));
    await allowed('bob', () => markLeft('bob', code));
    await allowed('bob', () => markStatus('bob', code, 'focus'));
    await allowed('bob', () => markStatus('bob', code, 'break'));
    await allowed('bob', () => markStatus('bob', code, 'idle'));
    expect(await read(`circles/${code}/members/bob`)).toMatchObject({ sessionId, leaves: 2, status: 'idle' });
  });

  it.each(Object.keys(PATTERNS))('advancePhase focus → break → idle with the %s pattern', async (p) => {
    const pattern = PATTERNS[p];
    const code = await circleWith('alice', ['bob']);
    const sessionId = await pastSession(code, pattern, pattern.focusMin + 0.1);
    expect(await allowed('bob', () => advancePhase(code, sessionId, 'break'))).toBe(true);
    await patch(`circles/${code}`, { startedAt: Timestamp.fromMillis(Date.now() - (pattern.focusMin + pattern.breakMin + 0.1) * 60000) });
    expect(await allowed('alice', () => advancePhase(code, sessionId, 'idle'))).toBe(true);
    expect((await read(`circles/${code}`)).phase).toBe('idle');
  });

  it('advancePhase focus → idle, for a phone that missed the break', async () => {
    const code = await circleWith('alice', ['bob']);
    const sessionId = await pastSession(code, PATTERNS['25/5'], 31);
    expect(await allowed('bob', () => advancePhase(code, sessionId, 'idle'))).toBe(true);
  });

  it('countSession adds each session once to the week', async () => {
    const code = await circleWith('alice', ['bob']);
    const weekId = isoWeekId(new Date());
    const s1 = randomId();
    const s2 = randomId();
    expect(await allowed('alice', () => countSession(code, weekId, s1))).toBe(true);
    expect(await allowed('bob', () => countSession(code, weekId, s1))).toBe(false);
    expect(await allowed('bob', () => countSession(code, weekId, s2))).toBe(true);
    expect(await read(`circles/${code}/weeks/${weekId}`)).toEqual({ sessionsDone: 2, countedSessions: [s1, s2] });
  });
});

describe('circles: leaving and deleting my data', () => {
  it('leaveCircle, as a member and as the host', async () => {
    const code = await circleWith('alice', ['bob', 'carol']);
    await allowed('bob', () => leaveCircle('bob', code));
    await allowed('alice', () => leaveCircle('alice', code));
    expect((await read(`circles/${code}`)).members).toEqual(['carol']);
    await allowed('carol', () => leaveCircle('carol', code));
    expect((await read(`circles/${code}`)).members).toEqual([]);
  });

  it('deleteUserData leaves every circle, then deletes the days, the records and the profile', async () => {
    await allowed('alice', () => createProfile('alice', { name: 'Alice', lang: 'fr' }));
    await allowed('alice', () => addSessionMinutes('alice', { studyMin: 25, breakMin: 5 }));
    const k1 = await circleWith('alice', ['bob']);
    const k2 = await circleWith('bob', ['alice']);
    await allowed('alice', () => deleteUserData('alice'));
    expect((await read(`circles/${k1}`)).members).toEqual(['bob']);
    expect((await read(`circles/${k2}`)).members).toEqual(['bob']);
    expect(await read('users/alice')).toBeUndefined();
  });
});

describe('errors the UI names (ApiError keys)', () => {
  const as = (uid) => { state.db = dbOf(uid); };

  it("'no_circle' for a code nobody uses, 'full' for a circle of eight", async () => {
    as('bob');
    await expect(joinCircle('bob', 'ZZZZ', 'Bob')).rejects.toMatchObject({ key: 'no_circle' });
    await expect(joinCircle('bob', 'bad', 'Bob')).rejects.toMatchObject({ key: 'no_circle' });
    const code = await circleWith('m1', ['m2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8']);
    as('bob');
    await expect(joinCircle('bob', code, 'Bob')).rejects.toMatchObject({ key: 'full' });
  });

  it("'net_err' for a write the rules refuse", async () => {
    const code = await circleWith('alice');
    as('eve');
    await expect(startSession(code, PATTERNS['25/5'])).rejects.toMatchObject({ key: 'net_err' });
    await expect(leaveCircle('eve', code)).rejects.toMatchObject({ key: 'net_err' });
  });

  it("'save_err' for a write to someone else's documents (refused, not merely offline)", async () => {
    as('eve');
    await expect(saveProfile('alice', { lang: 'fr' })).rejects.toMatchObject({ key: 'save_err' });
    await expect(saveCheckin('alice', { sleepH: 7, phoneFreeH: 1 })).rejects.toMatchObject({ key: 'save_err' });
  });

  it('background commands never throw: a refused phase change or count resolves false', async () => {
    const code = await circleWith('alice');
    const sessionId = await pastSession(code, PATTERNS.quick, 1);
    as('eve');
    await expect(advancePhase(code, sessionId, 'idle')).resolves.toBe(false);
    await expect(countSession(code, isoWeekId(new Date()), sessionId)).resolves.toBe(false);
  });
});
