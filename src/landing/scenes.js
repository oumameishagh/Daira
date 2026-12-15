/* The shapes the dots take (brief §9, §10). A scene is { enter(f), update(f, t, dt) } for the engine in dots.js:
   `enter` gives every dot its place in the shape, `update` writes this frame's targets and colours.
   Shape places are kept as parameters (angle, radial offset…), so a shape can breathe or move every frame
   for the cost of a little arithmetic. */
import { COLORS, SPARE, assignByAngle, gauss } from './dots.js';

const TAU = Math.PI * 2;

export const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);

/* The page's mobile layout (brief §7): 700 px and below, and portrait tablets up to 1023 px, where text
   beside the shape would not fit. landing.css uses the same rule. */
export const isMobile = (w, h) => w <= 700 || (w <= 1023 && h >= w);

/* Where shapes sit and how big they are (brief §7): centre at 58% / 50% (42% in RTL); on mobile 50% / 38%.
   m = min(vw, vh); the base radius is 0.30 m, 0.36 m on mobile. */
export function stage(f) {
  const mobile = isMobile(f.w, f.h);
  const m = Math.min(f.w, f.h);
  return {
    cx: f.w * (mobile ? 0.5 : f.rtl ? 0.42 : 0.58),
    cy: f.h * (mobile ? 0.38 : 0.5),
    m,
    base: m * (mobile ? 0.36 : 0.3),
  };
}

/* A point at angle a (from 12 o'clock) and radius R: clockwise in LTR, counter-clockwise in RTL. */
export function polar(f, cx, cy, a, R, out, i) {
  out.x[i] = cx + (f.rtl ? -Math.sin(a) : Math.sin(a)) * R;
  out.y[i] = cy - Math.cos(a) * R;
}

function setColor(f, i, c, a = 1) {
  f.tr[i] = c[0]; f.tg[i] = c[1]; f.tb[i] = c[2]; f.ta[i] = a;
}

function hideSpare(f) {
  for (let i = f.spareStart; i < f.total; i++) f.ta[i] = 0;
}

/* Chaos targets (brief §9): a random point in the viewport per dot, wandering by 0.35 px a frame and
   bouncing off the edges. Kept through resizes, relative to the viewport. */
function wanderer() {
  const W = { x: null, y: null, w: 0, h: 0 };
  W.enter = (f) => {
    if (!W.x || W.x.length !== f.total) {
      W.x = new Float32Array(f.total); W.y = new Float32Array(f.total);
      for (let i = 0; i < f.total; i++) { W.x[i] = Math.random() * f.w; W.y[i] = Math.random() * f.h; }
    } else if (W.w && W.h && (W.w !== f.w || W.h !== f.h)) {
      for (let i = 0; i < f.total; i++) { W.x[i] *= f.w / W.w; W.y[i] *= f.h / W.h; }
    }
    W.w = f.w; W.h = f.h;
  };
  W.step = (f, dt) => {
    const step = 0.35 * dt * 60, gx = W.x, gy = W.y;
    for (let i = 0; i < f.n; i++) {
      const a = Math.random() * TAU;
      let x = gx[i] + Math.cos(a) * step, y = gy[i] + Math.sin(a) * step;
      if (x < 0 || x > f.w) x = gx[i] - Math.cos(a) * step;
      if (y < 0 || y > f.h) y = gy[i] - Math.sin(a) * step;
      gx[i] = x; gy[i] = y;
    }
  };
  return W;
}

/* Restless ink (brief §9, "chaos"): wandering targets, jitter 1.6, a weak spring. */
export function chaos() {
  const W = wanderer();
  return {
    name: 'chaos',
    enter(f) { W.enter(f); hideSpare(f); },
    update(f, t, dt) {
      W.step(f, dt);
      for (let i = 0; i < f.n; i++) {
        f.tx[i] = W.x[i]; f.ty[i] = W.y[i];
        setColor(f, i, COLORS.ink);
        f.tl[i] = 0;
      }
      f.k = 0.012; f.jitter = 1.6; f.repelR = 140; f.repelS = 1;
      f.anchors = null;
    },
  };
}

/* One breathing ring at the shape centre (radius 0.30 m, σ 6 px): the base of scene 1's ring, and the
   simplest shape to check the engine with. Anchor `top`: the ring's 12 o'clock. */
export function ring({ color = 'ink', sigma = 6 } = {}) {
  let ang = null, off = null;
  const pos = { x: null, y: null };
  return {
    name: 'ring',
    enter(f) {
      const n = f.n, { cx, cy, base } = stage(f);
      const sa = new Float32Array(n), so = new Float32Array(n);
      pos.x = new Float32Array(n); pos.y = new Float32Array(n);
      for (let j = 0; j < n; j++) {
        sa[j] = ((j + 0.5) / n) * TAU;
        so[j] = gauss() * sigma;
        polar(f, cx, cy, sa[j], base + so[j], pos, j);
      }
      const slotOf = assignByAngle(f.x, f.y, pos.x, pos.y, n, cx, cy);
      ang = new Float32Array(n); off = new Float32Array(n);
      for (let i = 0; i < n; i++) { ang[i] = sa[slotOf[i]]; off[i] = so[slotOf[i]]; }
      hideSpare(f);
    },
    update(f, t) {
      const { cx, cy, base } = stage(f);
      const R = base * (1 + 0.012 * Math.sin(t * 1.2)); // breathing
      const c = COLORS[color] || COLORS.ink;
      const out = { x: f.tx, y: f.ty };
      for (let i = 0; i < f.n; i++) {
        polar(f, cx, cy, ang[i], R + off[i], out, i);
        setColor(f, i, c);
        f.tl[i] = color === 'teal' ? 1 : 0;
      }
      f.k = 0.03; f.jitter = 0; f.repelR = 90; f.repelS = 0.8;
      f.anchors = { top: [cx, cy - R] };
    },
    angleOfDot: (i) => ang[i],
  };
}

/* Scene 1, be still (brief §9). The page's state object (f.state) carries:
     keyboardAt when keyboard focus last moved (performance.now ms): counts as stillness, until the pointer
                moves again;
     heroDone   the completion happened this visit (it happens once);
   and this scene writes still (0…1), fill (0…1) and stillFor (seconds since the last movement).

   still: after 600 ms without movement it rises at 1.2 a second; while the pointer or a finger moves it
   falls at 8 × speedFactor a second. Targets are mix(chaos, ring, easeInOutCubic(still)): 94% of the dots
   on the ring (radius 0.30 m, σ 6 px × (1 − 0.7 still)), 6% on the sukūn at the centre (0.045 m, σ 1.5 px).
   fill: grows to 1 over 6 s while still > 0.95; ring dots whose angle is below fill × 2π turn teal and lit;
   movement empties it three times faster. When it first reaches 1: the ripple (the 220 spare dots, from R
   to 1.6 R over 1.4 s, fading) and heroDone. */
export const MOVING_MS = 120; // a movement keeps loosening the ring this long after its last event
export const IDLE_MS = 600;

export function hero() {
  const W = wanderer();
  let ang = null, sn = null, cs = null, g = null, suk = null, rg = null;
  let still = 0, fill = 0, startAt = -1, rippleAt = -1;
  // Places in one group (ring or sukūn), sorted by angle with the dots that take them.
  function assign(f, idx, R, cx, cy) {
    const k = idx.length;
    if (!k) return;
    const sa = new Float32Array(k), px = new Float32Array(k), py = new Float32Array(k);
    const dx = new Float32Array(k), dy = new Float32Array(k);
    const out = { x: px, y: py };
    for (let j = 0; j < k; j++) { sa[j] = ((j + 0.5) / k) * TAU; polar(f, cx, cy, sa[j], R, out, j); }
    for (let q = 0; q < k; q++) { dx[q] = f.x[idx[q]]; dy[q] = f.y[idx[q]]; }
    const slotOf = assignByAngle(dx, dy, px, py, k, cx, cy);
    for (let q = 0; q < k; q++) {
      const i = idx[q], a = sa[slotOf[q]];
      ang[i] = a; sn[i] = Math.sin(a); cs[i] = Math.cos(a); g[i] = gauss();
    }
  }
  return {
    name: 'hero',
    enter(f) {
      W.enter(f);
      const n = f.n, { cx, cy, base, m } = stage(f);
      ang = new Float32Array(n); sn = new Float32Array(n); cs = new Float32Array(n); g = new Float32Array(n);
      suk = new Uint8Array(n);
      const ringIdx = [], sukIdx = [];
      for (let i = 0; i < n; i++) {
        suk[i] = i % 50 < 3 ? 1 : 0; // 6%, spread evenly over the dots and independent of their seeds
        (suk[i] ? sukIdx : ringIdx).push(i);
      }
      assign(f, ringIdx, base, cx, cy);
      assign(f, sukIdx, 0.045 * m, cx, cy);
      if (!rg) { rg = new Float32Array(SPARE); for (let j = 0; j < SPARE; j++) rg[j] = gauss() * 1.5; }
      hideSpare(f);
    },
    update(f, t, dt) {
      const P = f.pointer, S = f.state;
      if (startAt < 0) startAt = f.now;
      const lastMove = Math.max(P.moved, startAt);
      const ago = f.now - lastMove;
      const keyboard = S.keyboardAt > 0 && S.keyboardAt > P.moved;
      const moving = P.moved > startAt && ago < MOVING_MS && !keyboard;
      if (moving) {
        const speedFactor = Math.min(1.5, Math.max(0.3, P.speed / 600));
        still = Math.max(0, still - 8 * speedFactor * dt);
        fill = Math.max(0, fill - dt / 2); // grew over 6 s: empties three times faster
      } else {
        if (ago >= IDLE_MS || keyboard) still = Math.min(1, still + 1.2 * dt);
        if (still > 0.95 && fill < 1) {
          fill = Math.min(1, fill + dt / 6);
          if (fill === 1 && !S.heroDone) { S.heroDone = true; rippleAt = t; }
        }
      }
      S.still = still; S.fill = fill; S.stillFor = Math.max(0, ago) / 1000;

      W.step(f, dt);
      const { cx, cy, base, m } = stage(f);
      const e = easeInOutCubic(still), sigma = 6 * (1 - 0.7 * still), sukR = 0.045 * m;
      const dir = f.rtl ? -1 : 1, fillA = fill * TAU, gx = W.x, gy = W.y;
      const { ink, teal } = COLORS;
      for (let i = 0; i < f.n; i++) {
        const rr = suk[i] ? sukR + g[i] * 1.5 : base + g[i] * sigma;
        const rx = cx + dir * sn[i] * rr, ry = cy - cs[i] * rr;
        f.tx[i] = gx[i] + (rx - gx[i]) * e;
        f.ty[i] = gy[i] + (ry - gy[i]) * e;
        const lit = !suk[i] && ang[i] < fillA;
        setColor(f, i, lit ? teal : ink);
        f.tl[i] = lit ? 1 : 0;
      }
      f.k = 0.012 + still * 0.05; f.jitter = (1 - still) * 1.6; f.repelR = 140; f.repelS = 1;
      f.anchors = null;

      // The ripple: like a stone in still water. Spare dots are placed, not sprung; their alpha eases.
      if (rippleAt >= 0) {
        const p = (t - rippleAt) / 1.4;
        if (p > 1.4) { f.spareOn = false; rippleAt = -1; hideSpare(f); return; }
        f.spareOn = true;
        const R = base * (1 + 0.6 * easeOutCubic(Math.min(1, p))), out = { x: f.tx, y: f.ty };
        for (let j = 0; j < SPARE; j++) {
          const i = f.spareStart + j;
          polar(f, cx, cy, ((j + 0.5) / SPARE) * TAU, R + rg[j], out, i);
          setColor(f, i, teal, Math.max(0, 1 - p));
          f.tl[i] = 1;
        }
      }
    },
    angleOfDot: (i) => ang[i],
    isSukun: (i) => suk[i] === 1,
  };
}

export const SCENES = { chaos, ring, hero };
