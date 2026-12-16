import { describe, expect, it } from 'vitest';
import { STALE_MS, STATUS_WORD, circlePeople, memberStatus, orderedMembers, studyingCount } from '../../src/app/presence.js';

const NOW = 1_000_000_000;
const session = { live: true, sessionId: 's', phase: 'focus' };
const doc = (id, extra = {}) => ({ id, name: id[0].toUpperCase() + id.slice(1), lastSeen: NOW - 1000, ...extra });

describe('orderedMembers', () => {
  it('keeps join order and drops documents of people no longer in the circle', () => {
    const docs = [doc('bob'), doc('eve'), doc('alice')];
    expect(orderedMembers(['alice', 'bob', 'carol'], docs).map((m) => m.id)).toEqual(['alice', 'bob']);
    expect(orderedMembers(undefined, docs)).toEqual([]);
    expect(orderedMembers(['alice'], undefined)).toEqual([]);
  });
});

describe('memberStatus', () => {
  it('shows the phase for members in the session, and grey for one who left', () => {
    expect(memberStatus(doc('a', { sessionId: 's', status: 'focus' }), NOW, session)).toBe('focus');
    expect(memberStatus(doc('a', { sessionId: 's', status: 'break' }), NOW, { ...session, phase: 'break' })).toBe('break');
    expect(memberStatus(doc('a', { sessionId: 's', status: 'left', lastSeen: NOW - STALE_MS * 2 }), NOW, session)).toBe('left');
  });

  it('ignores a status from an earlier session, and reads an old heartbeat as offline', () => {
    expect(memberStatus(doc('a', { sessionId: 'old', status: 'focus' }), NOW, session)).toBe('idle');
    expect(memberStatus(doc('a', { lastSeen: NOW - STALE_MS - 1 }), NOW, session)).toBe('offline');
  });
});

describe('circlePeople', () => {
  it('builds what the circle and session pages show', () => {
    const t = (key) => `<${key}>`;
    const docs = [doc('bob', { sessionId: 's', status: 'focus' }), doc('alice', { name: 'سارة', sessionId: 's', status: 'left' })];
    const people = circlePeople({ members: ['alice', 'bob'] }, docs, { uid: 'bob', now: NOW, session, t });
    expect(people).toEqual([
      { id: 'alice', name: 'سارة', you: false, initial: 'س', status: 'left', label: `سارة · <${STATUS_WORD.left}>` },
      { id: 'bob', name: 'Bob', you: true, initial: 'B', status: 'focus', label: 'Bob · <focus>' },
    ]);
    expect(studyingCount(orderedMembers(['alice', 'bob'], docs), NOW, session)).toBe(1);
  });

  it('copes with a circle still loading and a member without a name', () => {
    expect(circlePeople(null, [], { uid: 'x', now: NOW, session, t: String })).toEqual([]);
    const [p] = circlePeople({ members: ['x'] }, [{ id: 'x' }], { uid: 'x', now: NOW, session: null, t: String });
    expect(p).toMatchObject({ name: '', initial: '·', status: 'idle' });
  });
});
