/* Daira's dot field (brief §1, §8): thousands of ink dots on paper, drawn as raw WebGL2 points. No framework,
   no library. Physics runs on the CPU in Float32Arrays; one interleaved buffer [x, y, size, r, g, b, a] per
   dot is uploaded each frame with bufferSubData.

   A scene (scenes.js) says where every dot should be: `enter(f)` gives each dot its place in the shape (dots
   and places both sorted by angle, see assignByAngle), and `update(f, t, dt)` writes this frame's targets
   (f.tx, f.ty), colour targets (f.tr, f.tg, f.tb, f.ta), lit flags (f.tl) and the field's k, jitter and
   pointer repel; an optional `leave()` is called when the scene is replaced. This module moves the dots
   there, and handles what every scene shares: the per-dot delay and the stronger spring of a scene change,
   the pointer, the frame budget, resizing. Scenes may also read f.pointer (moved: the time of the last real
   movement, in ms like f.now) and keep their own results in f.state, which the page reads in onFrame. */
import { GL_ATTRS } from './motion.js';

const TAU = Math.PI * 2;
const STRIDE = 7; // x, y, size, r, g, b, a
export const SPARE = 220; // extra dots, hidden until a scene uses them (the completion ripple, brief §9)

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export const COLORS = {
  ink: hex('#192536'), teal: hex('#087F72'), wood: hex('#C5A059'),
  mint: hex('#A5EFD1'), sea: hex('#5EA999'),
  amber: hex('#9A6D1B'), violet: hex('#7058D1'), rose: hex('#B64374'), grey: hex('#697A79'),
};

/* How many dots this device gets (brief §8). */
export function dotCount({ width, saveData = false, cores = 8 }) {
  if (saveData || cores <= 2) return 1200;
  if (width <= 700) return 2200;
  if (width <= 1023) return 3500;
  return 6000;
}

/* The second stable seed: r2 = fract(sin(r × 91.7) × 43758.5453). */
export function seed2(r) {
  const x = Math.sin(r * 91.7) * 43758.5453;
  return x - Math.floor(x);
}

/* A normal random number (Box–Muller). */
export function gauss() {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(TAU * Math.random());
}

/* Angle of (x, y) around (cx, cy), from 12 o'clock, clockwise on screen, in [0, 2π). */
export function angleOf(x, y, cx, cy) {
  const a = Math.atan2(x - cx, cy - y);
  return a < 0 ? a + TAU : a;
}

function sortedByAngle(xs, ys, n, cx, cy) {
  const keys = new Float64Array(n);
  for (let i = 0; i < n; i++) keys[i] = angleOf(xs[i], ys[i], cx, cy);
  const idx = new Uint32Array(n);
  for (let i = 0; i < n; i++) idx[i] = i;
  return idx.sort((a, b) => keys[a] - keys[b]);
}

/* Which place each dot takes in a new shape (brief §8): dots, by where they are now, and places, by where
   they are in the shape, are both sorted by angle around the shape's centre and paired in that order, so
   neighbours stay neighbours and no dot crosses the screen. Returns slotOf: dot i → place slotOf[i]. */
export function assignByAngle(dotX, dotY, sx, sy, n, cx, cy) {
  const dots = sortedByAngle(dotX, dotY, n, cx, cy);
  const slots = sortedByAngle(sx, sy, n, cx, cy);
  const slotOf = new Uint32Array(n);
  for (let i = 0; i < n; i++) slotOf[dots[i]] = slots[i];
  return slotOf;
}

const VERT = `#version 300 es
layout(location = 0) in vec2 a_pos;
layout(location = 1) in float a_size;
layout(location = 2) in vec4 a_color;
uniform vec2 u_res;
uniform float u_dpr;
out vec4 v_color;
void main() {
  vec2 c = a_pos / u_res * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  gl_PointSize = a_size * u_dpr;
  v_color = a_color;
}`;

// Soft disc: alpha = smoothstep(0.5, 0.32, d), written as 1 − smoothstep(0.32, 0.5, d) (GLSL needs edge0 < edge1).
const FRAG = `#version 300 es
precision mediump float;
in vec4 v_color;
out vec4 o;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = (1.0 - smoothstep(0.32, 0.5, d)) * v_color.a;
  if (a <= 0.0) discard;
  o = vec4(v_color.rgb * a, a);
}`;

// 256 random unit vectors for the jitter, so each dot needs one Math.random() a frame instead of a sin and a cos.
const JX = new Float32Array(256), JY = new Float32Array(256);
for (let i = 0; i < 256; i++) { const a = Math.random() * TAU; JX[i] = Math.cos(a); JY[i] = Math.sin(a); }

/* Start the field on `canvas` (fixed, filling the viewport). Returns null without WebGL2: the page then shows
   its static shapes. Options: count (dots, see dotCount), state (an object shared with the page: scenes read
   it, e.g. scroll progress, and write to it, e.g. scene 1's stillness), onFrame(f) after every frame,
   onAnchors(anchors) each frame a scene has anchors (points DOM labels follow), onDowngrade(n) when the frame
   budget halves the dots. */
export function createField(canvas, { count, state = {}, onFrame, onAnchors, onDowngrade } = {}) {
  let gl = canvas.getContext('webgl2', GL_ATTRS); // the page may have asked for it already (motion.js)
  if (!gl) return null;

  const max = count, total = max + SPARE;
  const F = (n = total) => new Float32Array(n);
  const f = {
    n: max, max, total, spareStart: max, spareOn: false, state,
    w: 1, h: 1, dpr: 1, rtl: false, time: 0, now: 0, // time: seconds since start; now: this frame's timestamp, ms
    x: F(), y: F(), vx: F(), vy: F(), // position and velocity, CSS px
    tx: F(), ty: F(), tr: F(), tg: F(), tb: F(), ta: F(), tl: new Uint8Array(total), // targets, written by the scene
    r: F(), r2: F(), // stable seeds
    cr: F(), cg: F(), cb: F(), ca: F(), // colour now (eases toward the target at 4 per second)
    free: new Uint8Array(total), // 1: placed at its target directly (spare dots), no spring
    k: 0.03, damping: 0.86, jitter: 0, repelR: 140, repelS: 1,
    pointer: { x: -1e4, y: -1e4, active: false, speed: 0, moved: -1e4, factor: 0, touch: false },
    anchors: null,
    budget: true, // the frame-budget check below; probes on slow headless GL turn it off
    debugSlowMs: 0, // probes: busy-wait this long every frame
  };
  // Where each dot's target was when the scene changed: kept until the dot's delay is over.
  const hx = F(), hy = F(), hr = F(), hg = F(), hb = F(), ha = F(), hl = new Uint8Array(total);
  const delay = F(), base = F(), size = F();
  const data = new Float32Array(total * STRIDE);

  const ink = COLORS.ink;
  for (let i = 0; i < total; i++) {
    const r = Math.random();
    f.r[i] = r;
    f.r2[i] = seed2(r);
    delay[i] = r * 0.35; // brief §8: each dot waits r × 0.35 s before a new scene's target applies
    base[i] = 0.55 + r * 0.4; // its alpha
    size[i] = 1.1 + Math.pow(f.r2[i], 3) * 1.9; // its size in CSS px
    f.cr[i] = f.tr[i] = ink[0]; f.cg[i] = f.tg[i] = ink[1]; f.cb[i] = f.tb[i] = ink[2];
    f.ca[i] = f.ta[i] = i < max ? 1 : 0;
    f.free[i] = i < max ? 0 : 1;
  }

  /* ---------- GL ---------- */
  let program, buffer, uRes, uDpr;
  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function initGL() {
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    uRes = gl.getUniformLocation(program, 'u_res');
    uDpr = gl.getUniformLocation(program, 'u_dpr');
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    const B = STRIDE * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, B, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, B, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, B, 12);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // premultiplied alpha: ink on paper, never additive
    gl.clearColor(0, 0, 0, 0);
  }
  initGL();

  /* ---------- size ---------- */
  let scene = null;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth <= 700 ? 1.5 : 2);
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    if (w === f.w && h === f.h && dpr === f.dpr) return;
    const first = f.w === 1 && f.h === 1;
    if (!first) { // keep the dots where they were, relative to the viewport
      const sx = w / f.w, sy = h / f.h;
      for (let i = 0; i < total; i++) { f.x[i] *= sx; f.y[i] *= sy; }
    } else {
      for (let i = 0; i < total; i++) { f.x[i] = Math.random() * w; f.y[i] = Math.random() * h; f.tx[i] = f.x[i]; f.ty[i] = f.y[i]; }
    }
    f.w = w; f.h = h; f.dpr = dpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    if (scene) (scene.resize || scene.enter)(f);
  }
  f.rtl = document.documentElement.dir === 'rtl';
  resize();

  /* ---------- pointer ---------- */
  const P = f.pointer;
  let lastEvent = 0;
  function onMove(e) {
    const now = performance.now();
    // Chrome sends a pointermove when the page scrolls or changes under a resting mouse: that is not movement.
    if (e.type === 'pointermove' && e.clientX === P.x && e.clientY === P.y) return;
    if (P.active && lastEvent) {
      const dt = Math.max(1, now - lastEvent) / 1000;
      const v = Math.hypot(e.clientX - P.x, e.clientY - P.y) / dt;
      P.speed = P.speed * 0.6 + v * 0.4;
    }
    P.x = e.clientX; P.y = e.clientY; P.active = true; P.moved = now; P.touch = e.pointerType === 'touch';
    lastEvent = now;
  }
  function onLeave(e) {
    if (e.type === 'pointerout' && e.relatedTarget) return; // moved onto another element, still in the window
    if (e.type === 'pointerup' && e.pointerType !== 'touch') return; // a mouse button released: still there
    P.active = false; P.speed = 0;
  }
  // A finger that scrolls the page sends pointercancel and no more pointer moves: touches still count as movement.
  function onTouch(e) {
    const t = e.touches && e.touches[0];
    if (t) onMove({ clientX: t.clientX, clientY: t.clientY, pointerType: 'touch' });
  }
  const passive = { passive: true };
  const listeners = [
    ['pointermove', onMove], ['pointerdown', onMove], ['pointerup', onLeave], ['pointercancel', onLeave],
    ['pointerout', onLeave], ['touchstart', onTouch], ['touchmove', onTouch], ['resize', resize],
  ];
  for (const [type, fn] of listeners) window.addEventListener(type, fn, passive);
  const onDir = new MutationObserver(() => {
    const rtl = document.documentElement.dir === 'rtl';
    if (rtl !== f.rtl) { f.rtl = rtl; if (scene) (scene.resize || scene.enter)(f); }
  });
  onDir.observe(document.documentElement, { attributes: true, attributeFilter: ['dir'] });

  /* ---------- scenes ---------- */
  let changedAt = -1e9;
  function setScene(next) {
    if (next === scene) return;
    if (scene) { // hold every dot's current target until its own delay is over
      hx.set(f.tx); hy.set(f.ty); hr.set(f.tr); hg.set(f.tg); hb.set(f.tb); ha.set(f.ta); hl.set(f.tl);
      changedAt = f.time;
      if (scene.leave) scene.leave();
    }
    scene = next;
    f.spareOn = false;
    f.anchors = null;
    scene.enter(f);
  }

  /* ---------- frame ---------- */
  let raf = 0, running = false, last = 0, t0 = performance.now();
  let sampleSum = 0, samples = 0, warmup = 30, downgraded = false;

  function step(now) {
    raf = running ? requestAnimationFrame(step) : 0;
    const raw = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    const dt = Math.min(raw, 0.033);
    f.time = (now - t0) / 1000;
    f.now = now;

    // Frame budget: if 60 frames average over 22 ms, halve the dots, once (brief §1).
    if (raw < 0.25 && f.budget) {
      if (warmup > 0) warmup--;
      else if (!downgraded && (sampleSum += raw, ++samples === 60)) {
        if (sampleSum / 60 > 0.022) {
          downgraded = true;
          f.n = Math.max(1, Math.floor(f.n / 2));
          if (scene) scene.enter(f);
          if (onDowngrade) onDowngrade(f.n);
        }
        sampleSum = 0; samples = 0;
      }
    }
    if (f.debugSlowMs) { const until = performance.now() + f.debugSlowMs; while (performance.now() < until); }

    // The pointer pushes dots only while it moves (speedFactor 0.3…1.5, brief §8).
    P.speed *= Math.exp(-dt * 6);
    P.factor = P.active && now - P.moved < 250 ? Math.min(1.5, Math.max(0.3, P.speed / 600)) : 0;

    if (scene) scene.update(f, f.time, dt);
    simulate(dt);
    draw();
    if (onAnchors && f.anchors) onAnchors(f.anchors);
    if (onFrame) onFrame(f);
  }

  function simulate(dt) {
    const s = dt * 60; // the brief's per-frame physics, at any frame rate
    const since = f.time - changedAt;
    const k = since < 0.8 ? Math.max(f.k, 0.06) : f.k; // shapes form crisply after a change
    const ks = k * s, damp = Math.pow(f.damping, s), jit = f.jitter * s;
    const ease = Math.min(1, 4 * dt);
    const R = f.repelR, R2 = R * R, push = P.factor * 2.2 * f.repelS * s, px = P.x, py = P.y;
    const holding = since < 0.35;
    const { x, y, vx, vy, tx, ty, tr, tg, tb, ta, tl, cr, cg, cb, ca, free } = f;

    const run = (from, to) => {
      for (let i = from; i < to; i++) {
        let gx = tx[i], gy = ty[i], gr = tr[i], gg = tg[i], gb = tb[i], ga = ta[i], lit = tl[i];
        if (holding && since < delay[i]) { gx = hx[i]; gy = hy[i]; gr = hr[i]; gg = hg[i]; gb = hb[i]; ga = ha[i]; lit = hl[i]; }
        if (free[i]) {
          x[i] = gx; y[i] = gy;
        } else {
          let ax = (gx - x[i]) * ks, ay = (gy - y[i]) * ks;
          if (jit) { const j = (Math.random() * 256) | 0; ax += JX[j] * jit; ay += JY[j] * jit; }
          if (push) {
            const dx = x[i] - px, dy = y[i] - py, d2 = dx * dx + dy * dy;
            if (d2 < R2) {
              const d = Math.sqrt(d2) || 0.001, q = 1 - d / R, force = q * q * push / d;
              ax += (dx - 0.4 * dy) * force; // outward, plus a 0.4 swirl
              ay += (dy + 0.4 * dx) * force;
            }
          }
          vx[i] = (vx[i] + ax) * damp;
          vy[i] = (vy[i] + ay) * damp;
          x[i] += vx[i] * s;
          y[i] += vy[i] * s;
        }
        cr[i] += (gr - cr[i]) * ease; cg[i] += (gg - cg[i]) * ease; cb[i] += (gb - cb[i]) * ease; ca[i] += (ga - ca[i]) * ease;
        const o = i * STRIDE;
        data[o] = x[i]; data[o + 1] = y[i];
        data[o + 2] = lit ? size[i] * 1.2 : size[i];
        data[o + 3] = cr[i]; data[o + 4] = cg[i]; data[o + 5] = cb[i];
        data[o + 6] = ca[i] * base[i];
      }
    };
    run(0, f.n);
    if (f.spareOn) run(f.spareStart, total);
  }

  function draw() {
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uRes, f.w, f.h);
    gl.uniform1f(uDpr, f.dpr);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, f.n * STRIDE);
    gl.drawArrays(gl.POINTS, 0, f.n);
    if (f.spareOn) {
      gl.bufferSubData(gl.ARRAY_BUFFER, f.spareStart * STRIDE * 4, data, f.spareStart * STRIDE, SPARE * STRIDE);
      gl.drawArrays(gl.POINTS, f.spareStart, SPARE);
    }
  }

  function start() {
    if (running) return;
    running = true; last = 0;
    raf = requestAnimationFrame(step);
  }
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  // A lost GPU context (another tab, a driver reset) comes back with nothing in it: rebuild and go on.
  function onLost(e) { e.preventDefault(); stop(); }
  function showPage() { if (document.hidden) stop(); else if (!gl.isContextLost()) start(); }
  function onRestored() { initGL(); showPage(); }
  document.addEventListener('visibilitychange', showPage);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  function destroy() {
    stop();
    if (scene && scene.leave) scene.leave();
    for (const [type, fn] of listeners) window.removeEventListener(type, fn, passive);
    onDir.disconnect();
    document.removeEventListener('visibilitychange', showPage);
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    gl = null;
  }

  showPage();
  return { field: f, setScene, current: () => scene, start, stop, destroy, resize, gl: () => gl };
}
