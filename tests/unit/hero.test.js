import { describe, expect, it } from 'vitest';
import { SPARE, COLORS } from '../../src/landing/dots.js';
import { hero, stage, isMobile, easeInOutCubic, IDLE_MS } from '../../src/landing/scenes.js';
import { fmtStill } from '../../src/landing/format.js';

const DT = 1 / 60;

function fakeField(n = 1000, w = 1280, h = 800, rtl = false) {
  const total = n + SPARE, F = () => new Float32Array(total);
  const f = {
    n, max: n, total, spareStart: n, spareOn: false, w, h, rtl, time: 0, now: 1000,
    x: F(), y: F(), tx: F(), ty: F(), tr: F(), tg: F(), tb: F(), ta: F(), tl: new Uint8Array(total),
    pointer: { x: 0, y: 0, active: false, speed: 0, moved: -1e4, factor: 0 },
    state: {},
  };
  for (let i = 0; i < total; i++) { f.x[i] = Math.random() * w; f.y[i] = Math.random() * h; }
  return f;
}

/* Run the scene for `s` seconds of 60 fps frames; `move` (px/s) moves the pointer every frame. */
function run(scene, f, s, { move = 0 } = {}) {
  const frames = Math.round(s / DT);
  for (let k = 0; k < frames; k++) {
    f.now += DT * 1000; f.time += DT;
    if (move) { f.pointer.moved = f.now; f.pointer.speed = move; f.pointer.active = true; }
    scene.update(f, f.time, DT);
  }
}

function setup(...args) {
  const f = fakeField(...args), s = hero();
  s.enter(f);
  return { f, s };
}

describe('scene 1: stillness (brief §9)', () => {
  it('waits 600 ms without movement, then rises at 1.2 a second', () => {
    const { f, s } = setup();
    run(s, f, IDLE_MS / 1000 - 0.05);
    expect(f.state.still).toBe(0);
    run(s, f, 0.55);
    expect(f.state.still).toBeGreaterThan(0.55);
    expect(f.state.still).toBeLessThan(0.65);
    run(s, f, 1);
    expect(f.state.still).toBe(1);
  });

  it('falls at 8 × speedFactor while moving, and the counter starts again from 0', () => {
    const { f, s } = setup();
    run(s, f, 2);
    expect(f.state.still).toBe(1);
    expect(f.state.stillFor).toBeGreaterThan(1.9);
    run(s, f, 0.05, { move: 600 }); // speedFactor 1: 8 a second for 50 ms
    expect(f.state.still).toBeCloseTo(1 - 0.4, 1);
    expect(f.state.stillFor).toBeLessThan(0.02);
    run(s, f, 0.05, { move: 60 }); // slow: speedFactor clamps to 0.3
    expect(f.state.still).toBeCloseTo(0.6 - 8 * 0.3 * 0.05, 1);
  });

  it('a single movement loosens the ring a little, then it holds until 600 ms of stillness', () => {
    const { f, s } = setup();
    run(s, f, 2);
    run(s, f, DT, { move: 30 });
    run(s, f, 0.4);
    const held = f.state.still;
    expect(held).toBeLessThan(0.8);
    expect(held).toBeGreaterThan(0.6);
    run(s, f, 0.15);
    expect(f.state.still).toBeCloseTo(held, 5);
    run(s, f, 0.2);
    expect(f.state.still).toBeGreaterThan(held);
  });

  it('keyboard focus counts as stillness: no 600 ms wait, until the pointer moves', () => {
    const { f, s } = setup();
    run(s, f, 1);
    run(s, f, 0.2, { move: 600 });
    f.state.keyboardAt = f.now + 1; // focus moved by the keyboard, just after the last pointer event
    run(s, f, 0.15); // well under 600 ms
    const kb = f.state.still;
    expect(kb).toBeCloseTo(0.15 * 1.2, 1);
    run(s, f, DT, { move: 600 }); // the pointer moves again: movement wins
    expect(f.state.still).toBeLessThan(kb);
    run(s, f, 0.3);
    expect(f.state.still).toBeLessThan(kb); // and the 600 ms wait is back
  });
});

describe('scene 1: the ring and the sukūn', () => {
  it('94% of the dots on R = 0.30 m, 6% on the sukūn (0.045 m), around the shape centre', () => {
    const { f, s } = setup(1000);
    run(s, f, 3);
    const { cx, cy, base, m } = stage(f);
    let ring = 0, suk = 0;
    for (let i = 0; i < f.n; i++) {
      const d = Math.hypot(f.tx[i] - cx, f.ty[i] - cy);
      if (s.isSukun(i)) { suk++; expect(Math.abs(d - 0.045 * m)).toBeLessThan(1.5 * 5); }
      else { ring++; expect(Math.abs(d - base)).toBeLessThan(6 * 0.3 * 5); } // σ = 6 px × (1 − 0.7)
    }
    expect(suk).toBe(60);
    expect(ring).toBe(940);
  });

  it('targets mix chaos and ring by easeInOutCubic(still)', () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
    const { f, s } = setup(400);
    run(s, f, 0.3);
    const { cx, cy, base } = stage(f);
    let near = 0;
    for (let i = 0; i < f.n; i++) if (Math.abs(Math.hypot(f.tx[i] - cx, f.ty[i] - cy) - base) < 20) near++;
    expect(near).toBeLessThan(f.n * 0.2); // still 0: scattered
  });

  it('spring and jitter follow still: k = 0.012 + 0.05 still, jitter = 1.6 (1 − still)', () => {
    const { f, s } = setup(100);
    run(s, f, 0.1);
    expect(f.k).toBeCloseTo(0.012, 5);
    expect(f.jitter).toBeCloseTo(1.6, 5);
    run(s, f, 2);
    expect(f.k).toBeCloseTo(0.062, 5);
    expect(f.jitter).toBeCloseTo(0, 5);
    expect([f.repelR, f.repelS]).toEqual([140, 1]);
  });
});

describe('scene 1: fill and completion', () => {
  const isTeal = (f, i) => Math.abs(f.tg[i] - COLORS.teal[1]) < 1e-6;

  it('fills clockwise over 6 s once still > 0.95: ring dots below fill × 2π turn teal and lit', () => {
    const { f, s } = setup(1000);
    run(s, f, 1.5); // still reaches 0.95 at about 1.4 s
    const start = f.state.fill;
    run(s, f, 3);
    expect(f.state.fill - start).toBeCloseTo(0.5, 1);
    const fillA = f.state.fill * Math.PI * 2;
    for (let i = 0; i < f.n; i++) {
      const want = !s.isSukun(i) && s.angleOfDot(i) < fillA;
      expect(isTeal(f, i)).toBe(want);
      expect(f.tl[i]).toBe(want ? 1 : 0);
    }
  });

  it('completes once: ripple from R to 1.6 R over 1.4 s, fading, and heroDone', () => {
    const { f, s } = setup(500);
    run(s, f, 7.6);
    expect(f.state.fill).toBe(1);
    expect(f.state.heroDone).toBe(true);
    expect(f.spareOn).toBe(true);
    const { cx, cy, base } = stage(f);
    const r0 = Math.hypot(f.tx[f.spareStart] - cx, f.ty[f.spareStart] - cy);
    run(s, f, 1.4);
    const r1 = Math.hypot(f.tx[f.spareStart] - cx, f.ty[f.spareStart] - cy);
    expect(r0).toBeLessThan(base * 1.6);
    expect(r1).toBeGreaterThan(base * 1.6 - 6);
    expect(r1).toBeLessThan(base * 1.6 + 6);
    expect(f.ta[f.spareStart]).toBeLessThan(0.05);
    run(s, f, 0.6);
    expect(f.spareOn).toBe(false);
  });

  it('movement empties the fill three times faster than it grew', () => {
    const { f, s } = setup(200);
    run(s, f, 5);
    const before = f.state.fill;
    run(s, f, 0.2, { move: 600 });
    expect(before - f.state.fill).toBeCloseTo(0.1, 2);
  });

  it('at most once per visit: no ripple when the visit already completed', () => {
    const { f, s } = setup(200);
    f.state.heroDone = true;
    run(s, f, 9);
    expect(f.state.fill).toBe(1);
    expect(f.spareOn).toBe(false);
  });
});

describe('layout helpers', () => {
  it('mobile layout: 700 px and below, and portrait tablets up to 1023 px', () => {
    expect(isMobile(390, 844)).toBe(true);
    expect(isMobile(700, 400)).toBe(true);
    expect(isMobile(768, 1024)).toBe(true);
    expect(isMobile(1024, 768)).toBe(false);
    expect(isMobile(1024, 1366)).toBe(false);
    expect(isMobile(900, 700)).toBe(false);
    const f = fakeField(10, 768, 1024);
    expect(stage(f)).toMatchObject({ cx: 384, cy: 1024 * 0.38, base: 768 * 0.36 });
  });

  it('the counter shows seconds as 00.0 and stops at 99.9', () => {
    expect(fmtStill(0)).toBe('00.0');
    expect(fmtStill(0.06)).toBe('00.0');
    expect(fmtStill(3.47)).toBe('03.4');
    expect(fmtStill(12.3)).toBe('12.3');
    expect(fmtStill(250)).toBe('99.9');
    expect(fmtStill(-1)).toBe('00.0');
  });
});
