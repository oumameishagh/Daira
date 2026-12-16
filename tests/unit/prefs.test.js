import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearAll, getUser, setUser } from '../../src/lib/prefs.js';

/* localStorage and sessionStorage for the node test environment. */
function storage() {
  const m = new Map();
  return {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    clear: () => m.clear(),
  };
}

beforeEach(() => {
  globalThis.localStorage = storage();
  globalThis.sessionStorage = storage();
});
afterEach(() => {
  delete globalThis.localStorage;
  delete globalThis.sessionStorage;
});

describe('the device user', () => {
  it('keeps the uid and the name only', () => {
    setUser({ uid: 'u1', name: 'Mariam', lang: 'ar', extra: 1 });
    expect(JSON.parse(localStorage.getItem('daira.user'))).toEqual({ uid: 'u1', name: 'Mariam' });
    expect(getUser()).toEqual({ uid: 'u1', name: 'Mariam' });
  });

  it('reads a user saved by an older version, without its language', () => {
    localStorage.setItem('daira.user', JSON.stringify({ uid: 'u1', name: 'Sidi', lang: 'fr' }));
    expect(getUser()).toEqual({ uid: 'u1', name: 'Sidi' });
    localStorage.setItem('daira.user', JSON.stringify({ uid: 'u1' }));
    expect(getUser()).toEqual({ uid: 'u1', name: '' });
  });

  it('is null when nothing valid is stored', () => {
    expect(getUser()).toBeNull();
    localStorage.setItem('daira.user', '{oops');
    expect(getUser()).toBeNull();
    localStorage.setItem('daira.user', JSON.stringify({ name: 'x' }));
    expect(getUser()).toBeNull();
  });

  it('is forgotten with every other daira.* key by clearAll, the language included', () => {
    setUser({ uid: 'u1', name: 'Mariam' });
    localStorage.setItem('daira.lang', 'ar');
    localStorage.setItem('other.app', 'kept');
    sessionStorage.setItem('daira.tally', '{}');
    clearAll();
    expect(localStorage.getItem('daira.user')).toBeNull();
    expect(localStorage.getItem('daira.lang')).toBeNull();
    expect(localStorage.getItem('other.app')).toBe('kept');
    expect(sessionStorage.length).toBe(0);
  });
});
