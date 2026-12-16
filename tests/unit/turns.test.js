import { describe, expect, it } from 'vitest';
import { TURN_GAP_MS, turnDelay, turnOrder } from '../../src/lib/turns.js';

const p = (id, status) => ({ id, status });

describe('turnOrder', () => {
  it('lists the people studying, by uid, whatever order they come in', () => {
    const people = [p('zed', 'focus'), p('amy', 'break'), p('bob', 'left'), p('cat', 'offline'), p('dan', 'idle'), p('eve', 'focus')];
    expect(turnOrder(people)).toEqual(['amy', 'eve', 'zed']);
  });

  it('is empty with nobody studying', () => {
    expect(turnOrder([])).toEqual([]);
    expect(turnOrder(undefined)).toEqual([]);
  });
});

describe('turnDelay', () => {
  it('lets the first write at once and each next one a gap later', () => {
    const order = ['amy', 'eve', 'zed'];
    expect(turnDelay(order, 'amy')).toBe(0);
    expect(turnDelay(order, 'eve')).toBe(TURN_GAP_MS);
    expect(turnDelay(order, 'zed')).toBe(2 * TURN_GAP_MS);
  });

  it('puts a phone that is not in the order after everyone', () => {
    expect(turnDelay(['amy', 'eve'], 'bob')).toBe(2 * TURN_GAP_MS);
    expect(turnDelay([], 'bob')).toBe(0);
  });
});
