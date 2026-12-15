import { describe, expect, it } from 'vitest';
import { angleOf, assignByAngle, dotCount, gauss, seed2 } from '../../src/landing/dots.js';
import { chaos, ring, stage } from '../../src/landing/scenes.js';

const TAU = Math.PI * 2;

describe('dot count (brief §8)', () => {
  it('by width, Save-Data and cores', () => {
    expect(dotCount({ width: 1440 })).toBe(6000);
    expect(dotCount({ width: 1024 })).toBe(6000);
    expect(dotCount({ width: 1023 })).toBe(3500);
    expect(dotCount({ width: 701 })).toBe(3500);
    expect(dotCount({ width: 700 })).toBe(2200);
    expect(dotCount({ width: 390 })).toBe(2200);
    expect(dotCount({ width: 1440, saveData: true })).toBe(1200);
    expect(dotCount({ width: 1440, cores: 2 })).toBe(1200);
  });
});

describe('seeds and angles', () => {
  it('r2 = fract(sin(r × 91.7) × 43758.5453), in 0…1', () => {
    const x = Math.sin(0.5 * 91.7) * 43758.5453;
    expect(seed2(0.5)).toBeCloseTo(x - Math.floor(x), 6);
    for (let i = 0; i < 100; i++) { const v = seed2(Math.random()); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(1); }
  });
  it('angle from 12 o\'clock, clockwise on screen', () => {
    expect(angleOf(0, -1, 0, 0)).toBeCloseTo(0);
    expect(angleOf(1, 0, 0, 0)).toBeCloseTo(Math.PI / 2);
    expect(angleOf(0, 1, 0, 0)).toBeCloseTo(Math.PI);
    expect(angleOf(-1, 0, 0, 0)).toBeCloseTo(1.5 * Math.PI);
  });
  it('gauss has mean 0 and σ 1', () => {
    let s = 0, s2 = 0; const n = 20000;
    for (let i = 0; i < n; i++) { const g = gauss(); s += g; s2 += g * g; }
    expect(Math.abs(s / n)).toBeLessThan(0.05);
    expect(Math.sqrt(s2 / n)).toBeCloseTo(1, 1);
  });
});

describe('assignByAngle (dots never criss-cross)', () => {
  const n = 500, cx = 400, cy = 300;
  const dx = new Float32Array(n), dy = new Float32Array(n), sx = new Float32Array(n), sy = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    dx[i] = Math.random() * 800; dy[i] = Math.random() * 600;
    const a = Math.random() * TAU, R = 100 + Math.random() * 40;
    sx[i] = cx + Math.sin(a) * R; sy[i] = cy - Math.cos(a) * R;
  }
  const slotOf = assignByAngle(dx, dy, sx, sy, n, cx, cy);
  it('gives every dot its own place', () => {
    expect(new Set(slotOf).size).toBe(n);
  });
  it('keeps the angular order: dots sorted by angle get places sorted by angle', () => {
    const order = [...Array(n).keys()].sort((a, b) => angleOf(dx[a], dy[a], cx, cy) - angleOf(dx[b], dy[b], cx, cy));
    const placeAngles = order.map((i) => angleOf(sx[slotOf[i]], sy[slotOf[i]], cx, cy));
    for (let i = 1; i < n; i++) expect(placeAngles[i]).toBeGreaterThanOrEqual(placeAngles[i - 1]);
  });
});

/* A field as the engine gives it to scenes, without WebGL. */
function fakeField(n = 1000, w = 1280, h = 800, rtl = false) {
  const total = n + 220, F = () => new Float32Array(total);
  const f = { n, max: n, total, spareStart: n, w, h, rtl, x: F(), y: F(), tx: F(), ty: F(), tr: F(), tg: F(), tb: F(), ta: F(), tl: new Uint8Array(total) };
  for (let i = 0; i < total; i++) { f.x[i] = Math.random() * w; f.y[i] = Math.random() * h; }
  return f;
}

describe('scenes', () => {
  it('stage: centre at 58% / 50% (42% in RTL); mobile 50% / 38%, base 0.36 m', () => {
    expect(stage({ w: 1280, h: 800, rtl: false })).toMatchObject({ cx: 742.4, cy: 400, m: 800, base: 240 });
    expect(stage({ w: 1280, h: 800, rtl: true }).cx).toBeCloseTo(537.6);
    expect(stage({ w: 390, h: 844, rtl: false })).toMatchObject({ cx: 195, cy: 844 * 0.38, m: 390 });
    expect(stage({ w: 390, h: 844, rtl: false }).base).toBeCloseTo(140.4);
  });
  it('ring: every dot near radius 0.30 m around the centre, clockwise order kept', () => {
    const f = fakeField();
    const s = ring();
    s.enter(f);
    s.update(f, 0, 1 / 60);
    const { cx, cy, base } = stage(f);
    let far = 0;
    // σ 6 px: 6 σ out happens about once in 500 000 runs of 1000 dots (4.5 σ failed about one run in 150).
    for (let i = 0; i < f.n; i++) if (Math.abs(Math.hypot(f.tx[i] - cx, f.ty[i] - cy) - base) > 6 * 6) far++;
    expect(far).toBe(0);
    expect(f.anchors.top[0]).toBeCloseTo(cx);
  });
  it('ring in RTL runs counter-clockwise: the first places are left of 12 o\'clock', () => {
    const f = fakeField(1000, 1280, 800, true);
    const s = ring({ sigma: 0 });
    s.enter(f);
    s.update(f, 0, 1 / 60);
    const { cx } = stage(f);
    const firstQuarter = [...Array(f.n).keys()].filter((i) => s.angleOfDot(i) < Math.PI / 2);
    expect(firstQuarter.every((i) => f.tx[i] <= cx + 0.001)).toBe(true);
  });
  it('chaos: targets inside the viewport, ink, spare dots hidden', () => {
    const f = fakeField(600, 390, 844);
    const s = chaos();
    s.enter(f);
    for (let k = 0; k < 120; k++) s.update(f, k / 60, 1 / 60);
    for (let i = 0; i < f.n; i++) {
      expect(f.tx[i]).toBeGreaterThanOrEqual(-1); expect(f.tx[i]).toBeLessThanOrEqual(391);
      expect(f.ty[i]).toBeGreaterThanOrEqual(-1); expect(f.ty[i]).toBeLessThanOrEqual(845);
    }
    expect(f.ta[f.spareStart]).toBe(0);
    expect(f.jitter).toBe(1.6);
  });
});
