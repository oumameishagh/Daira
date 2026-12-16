import { describe, expect, it } from 'vitest';
import { CIRCLE_NAME_MAX, PERSON_NAME_MAX, cleanName, initialOf } from '../../src/lib/names.js';

describe('cleanName', () => {
  it('trims and makes every run of spaces one', () => {
    expect(cleanName('  Mariam   Sidi \t Ahmed  ', PERSON_NAME_MAX)).toBe('Mariam Sidi Ahmed');
    expect(cleanName('   ', PERSON_NAME_MAX)).toBe('');
    expect(cleanName(undefined, PERSON_NAME_MAX)).toBe('');
  });

  it('cuts at the limit, counted the way maxLength and the rules count', () => {
    expect(cleanName('x'.repeat(30), PERSON_NAME_MAX)).toBe('x'.repeat(20));
    expect(cleanName('حلقة مراجعة الشبكات والنظم والبرمجة', CIRCLE_NAME_MAX)).toHaveLength(24);
  });

  it('never cuts an emoji or a letter with its accent in half', () => {
    const name = cleanName('a' + '🙂'.repeat(10), PERSON_NAME_MAX);
    expect(name).toBe('a' + '🙂'.repeat(9));
    expect(name.length).toBeLessThanOrEqual(PERSON_NAME_MAX);
    const decomposed = 'x'.repeat(19) + 'é';
    expect(cleanName(decomposed, PERSON_NAME_MAX)).toBe('x'.repeat(19));
  });

  it('leaves no space at the end after a cut', () => {
    expect(cleanName('x'.repeat(19) + ' yz', PERSON_NAME_MAX)).toBe('x'.repeat(19));
  });
});

describe('initialOf', () => {
  it('is the first character, upper-cased, in any script', () => {
    expect(initialOf('mariam')).toBe('M');
    expect(initialOf('  élodie')).toBe('É');
    expect(initialOf('سارة')).toBe('س');
    expect(initialOf('🙂 Sidi')).toBe('🙂');
    expect(initialOf('émile')).toBe('É');
  });

  it('is a dot when there is no name', () => {
    expect(initialOf('')).toBe('·');
    expect(initialOf(null)).toBe('·');
  });
});
