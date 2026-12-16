import { describe, expect, it } from 'vitest';
import { SPARE, COLORS } from '../../src/landing/dots.js';
import { friends, wheel, best, arcSpans, weekCount, pickN, stage, AICHA, wordMorph } from '../../src/landing/scenes.js';
import { closingPosition, storyPosition, ARCS, SCENE_NAMES } from '../../src/landing/story.js';

const DT = 1 / 60;
const TAU = Math.PI * 2;

function fakeField(n = 1000, w = 1280, h = 800, rtl = false) {
  const total = n + SPARE, F = () => new Float32Array(total);
  const f = {
    n, max: n, total, spareStart: n, spareOn: false, w, h, rtl, time: 0, now: 1000,
    x: F(), y: F(), tx: F(), ty: F(), tr: F(), tg: F(), tb: F(), ta: F(), tl: new Uint8Array(total),
    pointer: { x: 0, y: 0, active: false, speed: 0, moved: -1e4, factor: 0 },
    state: { progress: 0 },
  };
  for (let i = 0; i < total; i++) { f.x[i] = Math.random() * w; f.y[i] = Math.random() * h; }
  return f;
}
function run(scene, f, s) {
  for (let k = 0; k < Math.round(s / DT); k++) { f.now += DT * 1000; f.time += DT; scene.update(f, f.time, DT); }
}
const same = (a, b) => Math.abs(a - b) < 1e-6;
const isColor = (f, i, c) => same(f.tr[i], c[0]) && same(f.tg[i], c[1]) && same(f.tb[i], c[2]);

describe('scroll story (brief §10)', () => {
  // 800 px viewport: hero 100 vh, scene 2 180 vh, scene 3 100 vh, scene 4 140 vh, scene 5 100 vh, footer 100 px.
  const secs = [[0, 800], [800, 1440], [2240, 800], [3040, 1120], [4160, 800]].map(([top, height]) => ({ top, height }));
  const at = (scrollY) => storyPosition(secs, { scrollY, vh: 800, docHeight: 5060 });

  it('a scene takes over when its section reaches the middle of the viewport', () => {
    expect(at(0).active).toBe(0);
    expect(at(399).active).toBe(0);
    expect(at(400)).toEqual({ active: 1, progress: 0 });
    expect(at(1840).active).toBe(2);
    expect(at(2640).active).toBe(3);
    expect(at(3760).active).toBe(4);
  });

  it('progress runs to 1 when the section has played out: its sticky part, or the end of the page', () => {
    expect(at(800).progress).toBeCloseTo(400 / 1040, 6); // scene 2 pinned: its text is centred
    expect(at(1440).progress).toBe(1); // scene 2's bottom at the viewport's bottom
    expect(at(1800).progress).toBe(1); // held until scene 3 takes over
    expect(at(2040).progress).toBeCloseTo(0.5, 6);
    expect(at(2240).progress).toBe(1); // scene 3 fills the viewport
    expect(at(3240).progress).toBeCloseTo(600 / 720, 6); // scene 4 grows while it pins
    expect(at(3360).progress).toBe(1); // the end of its sticky part
    expect(at(4010).progress).toBeCloseTo(250 / 500, 6);
    expect(at(4260)).toEqual({ active: 4, progress: 1 }); // the end of the page
  });

  it('names the five scenes in order', () => {
    expect(SCENE_NAMES).toEqual(['hero', 'friends', 'wheel', 'best', 'word']);
  });
});

describe('scene 2: four friends', () => {
  function setup(progress = 0.3, rtl = false) {
    const f = fakeField(1000, 1280, 800, rtl), s = friends();
    f.state.progress = progress;
    s.enter(f);
    run(s, f, DT);
    return { f, s };
  }
  // Which ring each dot belongs to, from its target: the nearest centre.
  function rings(f) {
    const { cx, cy, u } = stage(f), dir = f.rtl ? -1 : 1, out = [];
    for (let k = 0; k < 4; k++) { const A = (k * TAU) / 4; out.push([cx + dir * Math.sin(A) * 0.2 * u, cy - Math.cos(A) * 0.2 * u]); }
    return { cx, cy, u, out };
  }

  it('four teal rings of 0.09 m on a 0.2 m circle, a quarter each, and 4% on the wood ring (0.32 m, 50%)', () => {
    const { f } = setup();
    const { cx, cy, u, out } = rings(f);
    const count = [0, 0, 0, 0, 0];
    for (let i = 0; i < f.n; i++) {
      if (isColor(f, i, COLORS.wood)) {
        count[4]++;
        expect(Math.abs(Math.hypot(f.tx[i] - cx, f.ty[i] - cy) - 0.32 * u)).toBeLessThan(1.5 * 5);
        expect(f.ta[i]).toBeCloseTo(0.5, 5);
        continue;
      }
      expect(isColor(f, i, COLORS.teal)).toBe(true);
      const k = out.map(([x, y]) => Math.hypot(f.tx[i] - x, f.ty[i] - y)).reduce((b, d, j, a) => (d < a[b] ? j : b), 0);
      count[k]++;
      expect(Math.abs(Math.hypot(f.tx[i] - out[k][0], f.ty[i] - out[k][1]) - 0.09 * u)).toBeLessThan(3 * 5);
    }
    expect(count[4]).toBe(40);
    for (let k = 0; k < 4; k++) expect(count[k]).toBe(240);
  });

  it('Aicha (ring 3, at 6 o\'clock) leaves at 0.55: grey, 0.12 m further out over 0.6 s, with her label', () => {
    const { f, s } = setup(0.5);
    expect(f.anchors.labels[0]).toMatchObject({ id: 's2', on: false });
    f.state.progress = 0.6;
    run(s, f, 0.3);
    expect(s.aicha().away).toBe(true);
    expect(s.aicha().d).toBeGreaterThan(0.9); // ease-calm: most of the way after half the time
    expect(s.aicha().d).toBeLessThan(1);
    run(s, f, 0.35);
    expect(s.aicha().d).toBe(1);
    const { cx, cy, u } = stage(f);
    let grey = 0, far = 0;
    for (let i = 0; i < f.n; i++) if (isColor(f, i, COLORS.grey)) { grey++; if (f.ty[i] - cy > 0.32 * u - 0.09 * u - 20) far++; }
    expect(grey).toBe(240);
    expect(far).toBe(240); // her ring is centred 0.32 m below the centre now
    expect(f.anchors.labels[0]).toMatchObject({ on: true, state: 'left', uy: 1 });
    expect(f.anchors.labels[0].ux).toBeCloseTo(0, 9);
    expect(f.anchors.labels[0].y).toBeCloseTo(cy + 0.32 * u + 0.09 * u + 14, 0);
    expect(Math.abs(f.anchors.labels[0].x - cx)).toBeLessThan(1e-6);
  });

  it('she comes back at 0.85 with one soft pulse (× 1.15 → 1 over 0.5 s), teal, "back"', () => {
    const { f, s } = setup(0.7);
    expect(s.aicha()).toEqual({ away: true, d: 1 }); // entered mid-scene: already out, no animation
    f.state.progress = 0.9;
    run(s, f, DT);
    const { cx, cy, u } = stage(f);
    const ringR = () => { // her ring's radius around its centre
      let sum = 0, k = 0;
      const c = cy + (0.2 + 0.12 * s.aicha().d) * u;
      for (let i = 0; i < f.n; i++) if (f.ty[i] > cy + 0.1 * u && Math.abs(f.tx[i] - cx) < 0.12 * u && !isColor(f, i, COLORS.wood)) { sum += Math.hypot(f.tx[i] - cx, f.ty[i] - c); k++; }
      return sum / k / (0.09 * u);
    };
    expect(ringR()).toBeGreaterThan(1.12);
    run(s, f, 0.6);
    expect(ringR()).toBeCloseTo(1, 1);
    expect(s.aicha()).toEqual({ away: false, d: 0 });
    let teal = 0;
    for (let i = 0; i < f.n; i++) if (isColor(f, i, COLORS.teal)) teal++;
    expect(teal).toBe(960);
    expect(f.anchors.labels[0]).toMatchObject({ on: true, state: 'back' });
  });

  it('in RTL the shape centres on 42% of the width', () => {
    const { f } = setup(0.3, true);
    let sx = 0;
    for (let i = 0; i < f.n; i++) sx += f.tx[i];
    expect(sx / f.n / f.w).toBeCloseTo(0.42, 2);
    expect(AICHA).toBe(2);
  });
});

describe('scene 3: the balance wheel', () => {
  it('four arcs, 35 / 15 / 35 / 15 %, with 3° gaps, from 12 o\'clock', () => {
    const spans = arcSpans();
    const deg = (r) => (r * 180) / Math.PI;
    expect(spans.map((s) => s.color)).toEqual(['teal', 'amber', 'violet', 'rose']);
    expect(spans.map((s) => s.icon)).toEqual(['book', 'cup', 'moon', 'device-mobile-off']);
    expect(deg(spans[0].from)).toBeCloseTo(1.5, 6);
    for (let k = 1; k < 4; k++) expect(deg(spans[k].from - spans[k - 1].to)).toBeCloseTo(3, 6);
    expect(deg(TAU - spans[3].to)).toBeCloseTo(1.5, 6);
    for (let k = 0; k < 4; k++) expect((spans[k].to - spans[k].from) / (TAU - 4 * (3 * Math.PI) / 180)).toBeCloseTo(ARCS[k].share, 6);
  });

  it('dots fill the arcs by share, none in the gaps, on R = 0.28 m with σ 10 px', () => {
    const f = fakeField(2000), s = wheel(), spans = arcSpans();
    s.enter(f); run(s, f, DT);
    const per = [0, 0, 0, 0];
    for (let i = 0; i < f.n; i++) {
      const a = s.angleOfDot(i), k = s.arcOfDot(i);
      per[k]++;
      expect(a).toBeGreaterThanOrEqual(spans[k].from);
      expect(a).toBeLessThanOrEqual(spans[k].to);
    }
    expect(per.map((v) => Math.round(v / 20))).toEqual([35, 15, 35, 15]);
  });

  it('the arcs draw in one after another as progress goes 0 → 0.6; labels show from the middle of their arc', () => {
    const f = fakeField(2000), s = wheel(), spans = arcSpans();
    s.enter(f);
    f.state.progress = 0.3; // half the sweep: π
    run(s, f, DT);
    for (let i = 0; i < f.n; i++) {
      const drawn = s.angleOfDot(i) <= Math.PI;
      expect(isColor(f, i, drawn ? COLORS[ARCS[s.arcOfDot(i)].color] : COLORS.ink)).toBe(true);
      expect(f.ta[i]).toBeCloseTo(drawn ? 1 : 0.2, 5);
      expect(f.tl[i]).toBe(drawn ? 1 : 0);
    }
    expect(f.anchors.labels.map((l) => l.on)).toEqual(spans.map((sp) => sp.mid <= Math.PI));
    f.state.progress = 0.6;
    run(s, f, DT);
    expect(f.anchors.labels.every((l) => l.on)).toBe(true);
    // each label sits outside its arc's middle, pointing outward
    const { cx, cy, u } = stage(f);
    for (const [k, l] of f.anchors.labels.entries()) {
      expect(Math.hypot(l.x - cx, l.y - cy)).toBeCloseTo(0.28 * u + 34, 6);
      expect(l.ux).toBeCloseTo(Math.sin(spans[k].mid), 6);
    }
  });
});

describe('scene 4: you vs your best week', () => {
  it('inner 40% grey at 60% on 0.2 m; outer 60% teal growing 0.2 m → 0.3 m by progress 0.7', () => {
    const f = fakeField(1000), s = best();
    s.enter(f);
    const { cx, cy, u } = stage(f);
    const radii = () => {
      const r = [[], []];
      for (let i = 0; i < f.n; i++) r[s.isOuter(i) ? 1 : 0].push(Math.hypot(f.tx[i] - cx, f.ty[i] - cy));
      return r.map((a) => [a.length, a.reduce((x, y) => x + y, 0) / a.length]);
    };
    for (const [p, outerR, n] of [[0, 0.2, 19], [0.35, 0.25, 20], [0.7, 0.3, 22], [1, 0.3, 22]]) {
      f.state.progress = p;
      run(s, f, DT);
      const [[ni, ri], [no, ro]] = radii();
      expect([ni, no]).toEqual([400, 600]);
      expect(ri / u).toBeCloseTo(0.2, 2);
      expect(ro / u).toBeCloseTo(outerR, 2);
      expect(f.anchors.labels[0]).toMatchObject({ id: 's4', x: cx, y: cy, on: true, n });
    }
    for (let i = 0; i < f.n; i++) {
      expect(isColor(f, i, s.isOuter(i) ? COLORS.teal : COLORS.grey)).toBe(true);
      expect(f.ta[i]).toBeCloseTo(s.isOuter(i) ? 1 : 0.6, 5);
    }
  });

  it('this week counts 19 → 22', () => {
    expect([0, 0.2, 0.34, 0.5, 0.67, 0.99, 1, 2].map(weekCount)).toEqual([19, 19, 20, 20, 21, 21, 22, 22]);
  });
});

describe('scene 5: exactly N places from the word', () => {
  it('more pixels than dots: exactly N distinct ones', () => {
    const px = [], py = [];
    for (let i = 0; i < 5000; i++) { px.push(i); py.push(-i); }
    const P = pickN(px, py, 1200);
    expect(P.x.length).toBe(1200);
    const seen = new Set();
    for (let i = 0; i < 1200; i++) { expect(P.y[i]).toBe(-P.x[i]); seen.add(P.x[i]); }
    expect(seen.size).toBe(1200);
  });

  it('fewer pixels than dots: every pixel used, then reused within ±1.5 px', () => {
    const px = [0, 10, 20], py = [0, 0, 0];
    const P = pickN(px, py, 10);
    expect(P.x.length).toBe(10);
    for (let i = 0; i < 3; i++) expect([P.x[i], P.y[i]]).toEqual([px[i], 0]);
    for (let i = 3; i < 10; i++) {
      expect(Math.abs(P.x[i] - px[i % 3])).toBeLessThanOrEqual(1.5);
      expect(Math.abs(P.y[i])).toBeLessThanOrEqual(1.5);
    }
  });
});

describe('the closing transition', () => {
  it('starts with the artwork in view and finishes by the end of a short page', () => {
    const at = (scrollY) => closingPosition({ top: 4020 - scrollY, height: 200 }, 4000, { scrollY, vh: 844, docHeight: 4600 });
    expect(at(3400)).toEqual({ visible: false, progress: 0 });
    expect(at(3470)).toMatchObject({ visible: true });
    expect(at(3575).progress).toBeGreaterThan(at(3470).progress);
    expect(at(3756)).toEqual({ visible: true, progress: 1 });
  });

  it('holds the word, releases the rightmost particles first, and settles the whole circle', () => {
    expect(wordMorph(0.25, 100, 200)).toBe(0);
    expect(wordMorph(0.5, 100, 200)).toBeGreaterThan(wordMorph(0.5, -100, 200));
    expect(wordMorph(0.82, -100, 200)).toBe(1);
  });
});
