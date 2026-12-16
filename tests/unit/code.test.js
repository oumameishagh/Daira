import { describe, expect, it } from 'vitest';
import { CODE_ALPHABET, isCode, randomCode } from '../../src/lib/code.js';

describe('circle codes', () => {
  it('uses 31 characters with no look-alikes', () => {
    expect(CODE_ALPHABET).toHaveLength(31);
    expect(new Set(CODE_ALPHABET).size).toBe(31);
    for (const c of 'ILO01') expect(CODE_ALPHABET).not.toContain(c);
  });

  it('recognises valid codes only', () => {
    expect(isCode('K7M2')).toBe(true);
    expect(isCode('k7m2')).toBe(false);
    expect(isCode('K7M')).toBe(false);
    expect(isCode('K7M2A')).toBe(false);
    expect(isCode('KOM2')).toBe(false); // letter O
    expect(isCode('K1M2')).toBe(false); // digit 1
    expect(isCode('../x')).toBe(false);
    expect(isCode(null)).toBe(false);
  });

  it('makes valid codes', () => {
    for (let i = 0; i < 2000; i++) expect(isCode(randomCode())).toBe(true);
  });

  it('skips bytes that would favour some characters', () => {
    const queue = [255, 248, 0, 30, 31, 247];
    const bytes = (n) => queue.splice(0, n).concat(Array(Math.max(0, n - queue.length)).fill(1));
    // 255 and 248 are dropped; 0 → A, 30 → 9, 31 → A, 247 → 247 % 31 = 30 → 9
    expect(randomCode(bytes)).toBe('A9A9');
  });

  it('spreads characters evenly', () => {
    const counts = {};
    for (let i = 0; i < 31000 / 4; i++) for (const c of randomCode()) counts[c] = (counts[c] || 0) + 1;
    expect(Object.keys(counts)).toHaveLength(31);
    for (const n of Object.values(counts)) expect(n).toBeGreaterThan(800); // expected 1000 each
    for (const n of Object.values(counts)) expect(n).toBeLessThan(1200);
  });
});
