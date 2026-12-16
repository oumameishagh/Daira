import { describe, expect, it, vi } from 'vitest';

/* The clock module keeps one offset per page: these tests run in order, from unmeasured to measured. */
const server = vi.hoisted(() => ({ ahead: 0 }));
vi.mock('firebase/firestore', () => ({
  serverTimestamp: () => 'server time',
  setDoc: async () => {},
  getDocFromCache: async () => ({ get: () => Date.now() + server.ahead }),
}));
const { clockMeasured, clockReady, onClockChange, serverNow, stampAndCalibrate } = await import('../../src/firebase/clock.js');

describe('the clock offset', () => {
  it('is the phone\'s own clock until measured, and clockReady says so after its wait', async () => {
    expect(clockMeasured()).toBe(false);
    expect(Math.abs(serverNow() - Date.now())).toBeLessThan(50);
    await expect(clockReady(20)).resolves.toBe(false);
  });

  it('is measured by a heartbeat: a waiting clockReady resolves true, listeners hear it once', async () => {
    server.ahead = 90_000; // the server is a minute and a half ahead of this phone
    const heard = vi.fn();
    const off = onClockChange(heard);
    const ready = clockReady(5000);
    await stampAndCalibrate({ path: 'circles/ABCD/members/u1' });
    await expect(ready).resolves.toBe(true);
    expect(clockMeasured()).toBe(true);
    expect(Math.abs(serverNow() - Date.now() - 90_000)).toBeLessThan(50);
    expect(heard).toHaveBeenCalledTimes(1);
    await stampAndCalibrate({ path: 'circles/ABCD/members/u1' }); // the same offset again: nothing to tell
    expect(heard).toHaveBeenCalledTimes(1);
    off();
  });

  it('once measured, clockReady resolves at once', async () => {
    await expect(clockReady(0)).resolves.toBe(true);
  });
});
