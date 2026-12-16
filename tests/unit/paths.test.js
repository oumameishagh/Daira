import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { paths } from '../../src/firebase/paths.js';

const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');

const documents = {
  user: paths.user('u1'), day: paths.day('u1', '2026-12-16'), records: paths.records('u1'),
  circle: paths.circle('K7QX'), member: paths.member('K7QX', 'u1'), week: paths.week('K7QX', '2026-W51'),
};
const collections = {
  days: paths.days('u1'), circles: paths.circles(), members: paths.members('K7QX'), weeks: paths.weeks('K7QX'),
};

describe('the Firestore schema', () => {
  it('names every path the app reads or writes', () => {
    expect(Object.keys(paths).sort()).toEqual([...Object.keys(documents), ...Object.keys(collections)].sort());
  });

  it('builds documents from an even number of segments, collections from an odd one', () => {
    for (const p of Object.values(documents)) expect(p.length % 2).toBe(0);
    for (const p of Object.values(collections)) expect(p.length % 2).toBe(1);
  });

  it('nests each document in its collection', () => {
    expect(paths.day('u1', 'd')).toEqual([...paths.days('u1'), 'd']);
    expect(paths.member('K7QX', 'u1')).toEqual([...paths.members('K7QX'), 'u1']);
    expect(paths.week('K7QX', 'w')).toEqual([...paths.weeks('K7QX'), 'w']);
    expect(paths.circle('K7QX')).toEqual([...paths.circles(), 'K7QX']);
  });

  it('stays within what the security rules match', () => {
    expect(rules).toContain('match /users/{userId}/{document=**}');
    expect(rules).toContain('match /circles/{code}');
    expect(rules).toContain('match /members/{memberId}');
    expect(rules).toContain('match /weeks/{weekId}');
    for (const p of Object.values(documents)) expect(['users', 'circles']).toContain(p[0]);
    for (const p of [...Object.values(documents), ...Object.values(collections)].filter((x) => x[0] === 'circles')) {
      if (p.length > 2) expect(['members', 'weeks']).toContain(p[2]);
    }
  });
});
