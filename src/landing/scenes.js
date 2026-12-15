/* The shapes the dots take (brief §9, §10). A scene is { enter(f), update(f, t, dt) } for the engine in dots.js:
   `enter` gives every dot its place in the shape, `update` writes this frame's targets and colours.
   Shape places are kept as parameters (angle, radial offset…), so a shape can breathe or move every frame
   for the cost of a little arithmetic. Scene 1's stillness (issue #18) and scenes 2 to 5 (issue #19) build on
   these. */
import { COLORS, assignByAngle, gauss } from './dots.js';

const TAU = Math.PI * 2;

/* Where shapes sit and how big they are (brief §7): centre at 58% / 50% (42% in RTL); on mobile 50% / 38%.
   m = min(vw, vh); the base radius is 0.30 m, 0.36 m on mobile. */
export function stage(f) {
  const mobile = f.w <= 700;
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

/* Restless ink (brief §9, "chaos"): every dot's target is a random point in the viewport that wanders by
   0.35 px a frame; jitter 1.6; a weak spring. */
export function chaos() {
  let gx = null, gy = null, w = 0, h = 0;
  return {
    name: 'chaos',
    enter(f) {
      if (!gx || gx.length !== f.total) {
        gx = new Float32Array(f.total); gy = new Float32Array(f.total);
        for (let i = 0; i < f.total; i++) { gx[i] = Math.random() * f.w; gy[i] = Math.random() * f.h; }
      } else if (w && h) { // resized: same places, relative to the viewport
        for (let i = 0; i < f.total; i++) { gx[i] *= f.w / w; gy[i] *= f.h / h; }
      }
      w = f.w; h = f.h;
      hideSpare(f);
    },
    update(f, t, dt) {
      const step = 0.35 * dt * 60;
      for (let i = 0; i < f.n; i++) {
        const a = Math.random() * TAU;
        let x = gx[i] + Math.cos(a) * step, y = gy[i] + Math.sin(a) * step;
        if (x < 0 || x > f.w) x = gx[i] - Math.cos(a) * step; // bounce off the edges
        if (y < 0 || y > f.h) y = gy[i] - Math.sin(a) * step;
        gx[i] = x; gy[i] = y;
        f.tx[i] = x; f.ty[i] = y;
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

export const SCENES = { chaos, ring };
