/* The shapes the dots take (brief §9, §10). A scene is { enter(f), update(f, t, dt) } for the engine in dots.js:
   `enter` gives every dot its place in the shape, `update` writes this frame's targets and colours.
   Shape places are kept as parameters (angle, radial offset…), so a shape can breathe or move every frame
   for the cost of a little arithmetic. */
import { COLORS, SPARE, assignByAngle, gauss } from './dots.js';
import { ARCS } from './story.js';

export { ARCS };

const TAU = Math.PI * 2;

export const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const easeCalm = (x) => 1 - Math.pow(1 - x, 5); // --ease-calm, cubic-bezier(0.22, 1, 0.36, 1)
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/* The page's mobile layout (brief §7): 700 px and below, and portrait tablets up to 1023 px, where text
   beside the shape would not fit. landing.css uses the same rule. */
export const isMobile = (w, h) => w <= 700 || (w <= 1023 && h >= w);

/* Where shapes sit and how big they are (brief §7): centre at 58% / 50% (42% in RTL); on mobile 50% / 38%.
   m = min(vw, vh); the base radius is 0.30 m, 0.36 m on mobile. Scenes 2 to 4 give their sizes in m
   (0.09 m, 0.2 m…) for desktop; u scales them like the base radius: u = m, or 1.2 m on mobile. */
export function stage(f) {
  const mobile = isMobile(f.w, f.h);
  const m = Math.min(f.w, f.h);
  return {
    cx: f.w * (mobile ? 0.5 : f.rtl ? 0.42 : 0.58),
    cy: f.h * (mobile ? 0.38 : 0.5),
    m,
    base: m * (mobile ? 0.36 : 0.3),
    u: m * (mobile ? 1.2 : 1),
    mobile,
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

/* ---------- scenes 2 to 5: the scroll story (brief §10) ----------
   f.state.progress (0…1) is the scroll progress through the scene's section, written by the page. Every
   scene below stores, per dot, the parameters of its place (group, angle, radial offset), so moving parts
   (Aicha's drift, the growing ring, the button the sukūn follows) cost a little arithmetic per frame.
   f.anchors.labels lists the DOM labels the page places: { id, x, y, ux, uy, on, … }, where (ux, uy) is
   the outward direction the label extends in from (x, y). */

// Pair dots and places by angle around (cx, cy). place(j, out) writes place j at the starting geometry.
function assignPlaces(f, place, cx, cy) {
  const n = f.n, P = { x: new Float32Array(n), y: new Float32Array(n) };
  for (let j = 0; j < n; j++) place(j, P);
  return assignByAngle(f.x, f.y, P.x, P.y, n, cx, cy);
}

function calm(f, k = 0.03) {
  f.k = k; f.jitter = 0; f.repelR = 90; f.repelS = 0.8; // outside scene 1 (brief §8)
}

/* Scene 2, four friends. Four teal rings (0.09 m) on a 0.2 m circle, from 12 o'clock, each with a quarter
   of the dots; the shared timer: 4% of the dots on a thin wood ring (0.32 m) at 50%. Ring 3 is Aicha: at
   progress 0.55 she turns grey and drifts out by 0.12 m over 0.6 s; at 0.85 she comes back with one soft
   pulse (radius × 1.15 → 1 over 0.5 s) and turns teal. Her label: "left" from 0.55, "back" from 0.85. */
export const AICHA = 2;
export function friends() {
  let grp, sn, cs, off;
  let first = true, away = false, d = 0, dFrom = 0, dAt = -1, pulseAt = -1;
  const geo = (f, drift = 0, pulse = 1) => {
    const { cx, cy, u } = stage(f), dir = f.rtl ? -1 : 1, rings = [];
    for (let k = 0; k < 4; k++) {
      const A = (k * TAU) / 4, R = 0.2 * u + (k === AICHA ? drift * 0.12 * u : 0);
      rings.push({ x: cx + dir * Math.sin(A) * R, y: cy - Math.cos(A) * R, r: 0.09 * u * (k === AICHA ? pulse : 1), ox: dir * Math.sin(A), oy: -Math.cos(A) });
    }
    rings.push({ x: cx, y: cy, r: 0.32 * u }); // the shared timer
    return { cx, cy, rings };
  };
  return {
    name: 'friends',
    enter(f) {
      const n = f.n, nS = Math.max(1, Math.round(n * 0.04)), rest = n - nS;
      const sg = new Uint8Array(n), sa = new Float32Array(n), so = new Float32Array(n);
      let j = 0;
      for (let q = 0; q < nS; q++, j++) { sg[j] = 4; sa[j] = ((q + 0.5) / nS) * TAU; so[j] = gauss() * 1.5; }
      for (let k = 0; k < 4; k++) {
        const nk = Math.floor(rest / 4) + (k < rest % 4 ? 1 : 0);
        for (let q = 0; q < nk; q++, j++) { sg[j] = k; sa[j] = ((q + 0.5) / nk) * TAU; so[j] = gauss() * 3; }
      }
      const { cx, cy, rings } = geo(f, away ? 1 : 0);
      const slotOf = assignPlaces(f, (q, P) => {
        const c = rings[sg[q]];
        polar(f, c.x, c.y, sa[q], c.r + so[q], P, q);
      }, cx, cy);
      grp = new Uint8Array(n); sn = new Float32Array(n); cs = new Float32Array(n); off = new Float32Array(n);
      for (let i = 0; i < n; i++) { const q = slotOf[i]; grp[i] = sg[q]; sn[i] = Math.sin(sa[q]); cs[i] = Math.cos(sa[q]); off[i] = so[q]; }
      hideSpare(f);
    },
    update(f, t) {
      const p = f.state.progress || 0;
      const nowAway = p >= 0.55 && p < 0.85;
      if (first) { first = false; away = nowAway; d = away ? 1 : 0; }
      else if (nowAway !== away) {
        away = nowAway; dFrom = d; dAt = t;
        if (!away && p >= 0.85) pulseAt = t;
      }
      if (dAt >= 0) d = dFrom + ((away ? 1 : 0) - dFrom) * easeCalm(clamp01((t - dAt) / 0.6));
      const pulse = pulseAt >= 0 ? 1 + 0.15 * (1 - easeCalm(clamp01((t - pulseAt) / 0.5))) : 1;
      const { rings } = geo(f, d, pulse), dir = f.rtl ? -1 : 1;
      const { teal, grey, wood } = COLORS;
      for (let i = 0; i < f.n; i++) {
        const g = grp[i], c = rings[g], rr = c.r + off[i];
        f.tx[i] = c.x + dir * sn[i] * rr;
        f.ty[i] = c.y - cs[i] * rr;
        if (g === 4) { setColor(f, i, wood, 0.5); f.tl[i] = 0; }
        else if (g === AICHA && away) { setColor(f, i, grey); f.tl[i] = 0; }
        else { setColor(f, i, teal); f.tl[i] = 1; }
      }
      calm(f);
      const a = rings[AICHA], gap = a.r + 14;
      const state = p >= 0.85 ? 'back' : p >= 0.55 ? 'left' : '';
      f.anchors = { labels: [{ id: 's2', x: a.x + a.ox * gap, y: a.y + a.oy * gap, ux: a.ox, uy: a.oy, on: !!state, state }] };
    },
    aicha: () => ({ away, d }),
  };
}

/* Scene 3, the balance wheel. One ring (0.28 m, σ 10 px) in four arcs with 3° gaps, from 12 o'clock:
   Study 35% teal, Breaks 15% amber, Sleep 35% violet, Phone-free 15% rose. The arcs draw in one after the
   other as progress goes 0 → 0.6 (undrawn places wait in faint ink); each label shows once its arc is half
   drawn, just outside the arc's middle. */
const GAP = (3 * Math.PI) / 180;
export function arcSpans() {
  const free = TAU - ARCS.length * GAP;
  let a = GAP / 2;
  return ARCS.map((arc) => { const from = a, to = a + arc.share * free; a = to + GAP; return { ...arc, from, to, mid: (from + to) / 2 }; });
}
export function wheel() {
  let ang, arcOf, off;
  const spans = arcSpans();
  return {
    name: 'wheel',
    enter(f) {
      const n = f.n, { cx, cy, u } = stage(f), R = 0.28 * u;
      const free = TAU - ARCS.length * GAP;
      const sa = new Float32Array(n), sk = new Uint8Array(n), so = new Float32Array(n);
      for (let j = 0; j < n; j++) {
        let s = ((j + 0.5) / n) * free, k = 0; // walk the arcs, skipping the gaps
        while (k < spans.length - 1 && s > spans[k].to - spans[k].from) { s -= spans[k].to - spans[k].from; k++; }
        sa[j] = spans[k].from + s; sk[j] = k; so[j] = gauss() * 10;
      }
      const slotOf = assignPlaces(f, (q, P) => polar(f, cx, cy, sa[q], R + so[q], P, q), cx, cy);
      ang = new Float32Array(n); arcOf = new Uint8Array(n); off = new Float32Array(n);
      for (let i = 0; i < n; i++) { const q = slotOf[i]; ang[i] = sa[q]; arcOf[i] = sk[q]; off[i] = so[q]; }
      hideSpare(f);
    },
    update(f) {
      const p = f.state.progress || 0, sweep = clamp01(p / 0.6) * TAU;
      const { cx, cy, u } = stage(f), R = 0.28 * u, out = { x: f.tx, y: f.ty }, dir = f.rtl ? -1 : 1;
      for (let i = 0; i < f.n; i++) {
        polar(f, cx, cy, ang[i], R + off[i], out, i);
        const drawn = ang[i] <= sweep;
        if (drawn) { setColor(f, i, COLORS[ARCS[arcOf[i]].color]); f.tl[i] = 1; }
        else { setColor(f, i, COLORS.ink, 0.2); f.tl[i] = 0; }
      }
      calm(f);
      const gap = R + 34; // outside the band (3.4 σ)
      f.anchors = {
        labels: spans.map((s, k) => {
          const ux = dir * Math.sin(s.mid), uy = -Math.cos(s.mid);
          return { id: 's3-' + k, x: cx + ux * gap, y: cy + uy * gap, ux, uy, on: sweep >= s.mid };
        }),
      };
    },
    angleOfDot: (i) => ang[i],
    arcOfDot: (i) => arcOf[i],
  };
}

/* Scene 4, you vs your best week. Two concentric rings: inner 0.2 m, 40% of the dots, grey at 60% ("Best
   week 19/28"); outer 60%, teal, its radius growing 0.2 m → 0.3 m as progress goes 0 → 0.7 while its
   number counts 19 → 22. */
export function best() {
  let outer, sn, cs, off;
  return {
    name: 'best',
    enter(f) {
      const n = f.n, { cx, cy, u } = stage(f), nIn = Math.round(n * 0.4);
      const sg = new Uint8Array(n), sa = new Float32Array(n), so = new Float32Array(n);
      for (let j = 0; j < n; j++) {
        const o = j >= nIn ? 1 : 0, k = o ? j - nIn : j, nk = o ? n - nIn : nIn;
        sg[j] = o; sa[j] = ((k + 0.5) / nk) * TAU; so[j] = gauss() * 3;
      }
      const R0 = 0.2 * u, R1 = R0 + 0.1 * u * clamp01((f.state.progress || 0) / 0.7);
      const slotOf = assignPlaces(f, (q, P) => polar(f, cx, cy, sa[q], (sg[q] ? R1 : R0) + so[q], P, q), cx, cy);
      outer = new Uint8Array(n); sn = new Float32Array(n); cs = new Float32Array(n); off = new Float32Array(n);
      for (let i = 0; i < n; i++) { const q = slotOf[i]; outer[i] = sg[q]; sn[i] = Math.sin(sa[q]); cs[i] = Math.cos(sa[q]); off[i] = so[q]; }
      hideSpare(f);
    },
    update(f) {
      const x = clamp01((f.state.progress || 0) / 0.7);
      const { cx, cy, u } = stage(f), R0 = 0.2 * u, R1 = R0 + 0.1 * u * x, dir = f.rtl ? -1 : 1;
      for (let i = 0; i < f.n; i++) {
        const rr = (outer[i] ? R1 : R0) + off[i];
        f.tx[i] = cx + dir * sn[i] * rr;
        f.ty[i] = cy - cs[i] * rr;
        if (outer[i]) { setColor(f, i, COLORS.teal); f.tl[i] = 1; } else { setColor(f, i, COLORS.grey, 0.6); f.tl[i] = 0; }
      }
      calm(f);
      f.anchors = { labels: [{ id: 's4', x: cx, y: cy, ux: 0, uy: 0, on: true, n: weekCount(x) }] };
    },
    isOuter: (i) => outer[i] === 1,
  };
}
/* This week's number at growth x (0…1): 19 → 22. */
export const weekCount = (x) => 19 + Math.floor(3 * clamp01(x) + 1e-9);

/* Scene 5, from the lawh to the phone. «دائرة» rasterised in Reem Kufi 600 (width min(0.7 vw, 900 px),
   and on desktop no wider than the space beside the text, f.state.free) gives exactly N ink places. At
   progress 0.6 every dot collapses into the sukūn: a ring of 18 px centred 28 px before the inline-start
   edge of the "Open Daira" button (f.state.cta, which the page keeps up to date as it scrolls). */
export const WORD = 'دائرة';
const KUFI = '"Reem Kufi"';
const kufiReady = () => {
  try { for (const face of document.fonts) if (face.family.replace(/"/g, '') === 'Reem Kufi' && face.status === 'loaded') return true; } catch { /* no FontFaceSet */ }
  return false;
};

/* Every opaque pixel of the word, on a grid fine enough for n places, relative to the word's centre. */
export function rasterWord(text, width, family) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  g.font = `600 100px ${family}`;
  const size = (100 * width) / Math.max(1, g.measureText(text).width);
  const font = `600 ${size}px ${family}`;
  g.font = font;
  const mt = g.measureText(text);
  const asc = Math.ceil(mt.actualBoundingBoxAscent || size * 0.9), desc = Math.ceil(mt.actualBoundingBoxDescent || size * 0.3);
  const W = Math.ceil(width) + 8, H = asc + desc + 8;
  c.width = W; c.height = H;
  g.font = font; g.direction = 'rtl'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#000';
  g.fillText(text, W / 2, 4 + asc);
  const a = g.getImageData(0, 0, W, H).data;
  return { W, H, alpha: (x, y) => a[(y * W + x) * 4 + 3] };
}

/* Places on a grid over the opaque pixels: the grid step is chosen so there are at least n, then exactly n
   are picked; with too few, places are reused with ±1.5 px jitter (brief §10). */
export function pickPlaces(r, n) {
  let ink = 0;
  for (let y = 0; y < r.H; y++) for (let x = 0; x < r.W; x++) if (r.alpha(x, y) > 127) ink++;
  const step = Math.max(1, Math.floor(Math.sqrt(ink / n)));
  const px = [], py = [];
  for (let y = 0; y < r.H; y += step) for (let x = 0; x < r.W; x += step) if (r.alpha(x, y) > 127) { px.push(x - r.W / 2); py.push(y - r.H / 2); }
  return pickN(px, py, n);
}
export function pickN(px, py, n) {
  const k = px.length, X = new Float32Array(n), Y = new Float32Array(n);
  if (!k) return { x: X, y: Y };
  if (k >= n) { // n of them, spread evenly: a random subset keeps the grid's even density
    const idx = Array.from({ length: k }, (_, i) => i);
    for (let i = 0; i < n; i++) { const j = i + Math.floor(Math.random() * (k - i)); const tmp = idx[i]; idx[i] = idx[j]; idx[j] = tmp; X[i] = px[idx[i]]; Y[i] = py[idx[i]]; }
  } else {
    for (let i = 0; i < n; i++) {
      const j = i % k, again = i >= k;
      X[i] = px[j] + (again ? (Math.random() * 2 - 1) * 1.5 : 0);
      Y[i] = py[j] + (again ? (Math.random() * 2 - 1) * 1.5 : 0);
    }
  }
  return { x: X, y: Y };
}

export const SUKUN_R = 18, SUKUN_GAP = 28;
export function word() {
  let wx = null, wy = null, sukA = null, collapsed = false, withKufi = false, alive = true;
  const centre = (f) => {
    const st = stage(f), fr = f.state.free;
    if (!st.mobile && fr && fr.x1 > fr.x0) return { x: (fr.x0 + fr.x1) / 2, y: st.cy, width: Math.min(0.7 * f.w, 900, fr.x1 - fr.x0) };
    return { x: st.cx, y: st.cy, width: Math.min(0.7 * f.w, 900) };
  };
  const sukun = (f) => {
    const c = f.state.cta;
    if (c) return { x: c[0], y: c[1] };
    const st = stage(f);
    return { x: st.cx, y: st.cy };
  };
  function shape(f) {
    const c = centre(f);
    withKufi = kufiReady();
    const r = rasterWord(WORD, c.width, withKufi ? `${KUFI}, "IBM Plex Sans Arabic", sans-serif` : '"IBM Plex Sans Arabic", sans-serif');
    const P = pickPlaces(r, f.n);
    const slotOf = assignByAngle(f.x, f.y, P.x.map((v) => v + c.x), P.y.map((v) => v + c.y), f.n, c.x, c.y);
    wx = new Float32Array(f.n); wy = new Float32Array(f.n);
    for (let i = 0; i < f.n; i++) { wx[i] = P.x[slotOf[i]]; wy[i] = P.y[slotOf[i]]; }
  }
  function collapse(f) {
    const s = sukun(f), n = f.n, P = { x: new Float32Array(n), y: new Float32Array(n) }, sa = new Float32Array(n);
    for (let j = 0; j < n; j++) { sa[j] = ((j + 0.5) / n) * TAU; polar(f, s.x, s.y, sa[j], SUKUN_R, P, j); }
    const slotOf = assignByAngle(f.x, f.y, P.x, P.y, n, s.x, s.y);
    sukA = new Float32Array(n);
    for (let i = 0; i < n; i++) sukA[i] = sa[slotOf[i]];
  }
  return {
    name: 'word',
    enter(f) {
      alive = true;
      shape(f);
      collapsed = false; sukA = null;
      hideSpare(f);
      // The word needs Reem Kufi: if it is not there yet, draw it in the sans now and again once it loads.
      if (!withKufi && document.fonts && document.fonts.load) {
        document.fonts.load(`600 100px ${KUFI}`, WORD).then(() => { if (alive && kufiReady() && !withKufi) shape(f); }, () => {});
      }
    },
    update(f) {
      const p = f.state.progress || 0, now = p >= 0.6;
      if (now && !collapsed) collapse(f);
      collapsed = now;
      const { ink } = COLORS;
      if (collapsed) {
        const s = sukun(f), out = { x: f.tx, y: f.ty };
        for (let i = 0; i < f.n; i++) { polar(f, s.x, s.y, sukA[i], SUKUN_R, out, i); setColor(f, i, ink); f.tl[i] = 0; }
        calm(f, 0.05);
      } else {
        const c = centre(f);
        for (let i = 0; i < f.n; i++) { f.tx[i] = c.x + wx[i]; f.ty[i] = c.y + wy[i]; setColor(f, i, ink); f.tl[i] = 0; }
        calm(f);
      }
      f.anchors = null;
    },
    leave() { alive = false; },
    isCollapsed: () => collapsed,
    usesKufi: () => withKufi,
  };
}

export const SCENES = { chaos, ring, hero, friends, wheel, best, word };
