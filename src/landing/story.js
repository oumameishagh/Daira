/* Which scene the viewport is in, and how far through it (brief §10). A scene takes over when its section's
   top reaches the middle of the viewport, and its progress runs 0 → 1 until its section has played out: its
   bottom at the bottom of the viewport (the end of the sticky part for scenes 2 and 4, fully in view for
   the others), or, for the last scene, the end of the page. Scene 1's progress is not used.
   sections: [{ top, height }] in page coordinates; returns { active, progress }. */
export function storyPosition(sections, { scrollY, vh, docHeight }) {
  const mid = scrollY + vh / 2;
  let active = 0;
  for (let i = 1; i < sections.length; i++) if (mid >= sections[i].top) active = i;
  const s = sections[active];
  const end = active === sections.length - 1 ? docHeight - vh / 2 : s.top + s.height - vh / 2;
  const span = end - s.top;
  const progress = span > 0 ? Math.min(1, Math.max(0, (mid - s.top) / span)) : 1;
  return { active, progress };
}

export const SCENE_NAMES = ['hero', 'friends', 'wheel', 'best', 'word'];

/* ---------- geometry, shared by the dots (scenes.js) and the static shapes (StaticScenes.jsx) ----------
   Angles are measured from 12 o'clock; a shape runs clockwise in LTR and counter-clockwise in RTL. */
const TAU = Math.PI * 2;

/* The page's mobile layout (brief §7): 700 px and below, and portrait tablets up to 1023 px, where text
   beside the shape would not fit. landing.css uses the same rule. */
export const isMobile = (w, h) => w <= 700 || (w <= 1023 && h >= w);

/* Where shapes sit and how big they are (brief §7): centre at 58% / 50% (42% in RTL); on mobile 50% / 38%.
   m = min(vw, vh); the base radius is 0.30 m, 0.36 m on mobile. Scenes 2 to 4 give their sizes in m
   (0.09 m, 0.2 m…) for desktop; u scales them like the base radius: u = m, or 1.2 m on mobile. */
export function stageOf(w, h, rtl) {
  const mobile = isMobile(w, h);
  const m = Math.min(w, h);
  return {
    cx: w * (mobile ? 0.5 : rtl ? 0.42 : 0.58),
    cy: h * (mobile ? 0.38 : 0.5),
    m,
    base: m * (mobile ? 0.36 : 0.3),
    u: m * (mobile ? 1.2 : 1),
    mobile,
  };
}

/* Scene 1: the sukūn at the ring's centre, 0.045 m. */
export const SUKUN_SHARE = 0.045;

/* Scene 2: four rings of 0.09 u on a 0.2 u circle, from 12 o'clock; ring 3 is Aicha, who drifts out by
   0.12 u (drift 0 → 1) and pulses (radius × pulse). Last, the shared timer ring (0.32 u). (ox, oy): the
   outward direction of each friend. */
export const AICHA = 2;
export function friendsRings({ cx, cy, u }, rtl, drift = 0, pulse = 1) {
  const dir = rtl ? -1 : 1, rings = [];
  for (let k = 0; k < 4; k++) {
    const A = (k * TAU) / 4, R = 0.2 * u + (k === AICHA ? drift * 0.12 * u : 0);
    const ox = dir * Math.sin(A), oy = -Math.cos(A);
    rings.push({ x: cx + ox * R, y: cy + oy * R, r: 0.09 * u * (k === AICHA ? pulse : 1), ox, oy });
  }
  rings.push({ x: cx, y: cy, r: 0.32 * u, ox: 0, oy: 0 }); // the shared timer
  return rings;
}
/* Aicha's label: 14 px outside her ring, extending outward. */
export function aichaAnchor(rings) {
  const a = rings[AICHA], gap = a.r + 14;
  return { x: a.x + a.ox * gap, y: a.y + a.oy * gap, ux: a.ox, uy: a.oy };
}

/* Scene 3's four arcs, in order from 12 o'clock: shared by the dots and their labels. */
export const ARCS = [
  { share: 0.35, color: 'teal', icon: 'book' },
  { share: 0.15, color: 'amber', icon: 'cup' },
  { share: 0.35, color: 'violet', icon: 'moon' },
  { share: 0.15, color: 'rose', icon: 'device-mobile-off' },
];
/* The wheel: radius 0.28 u, the arcs split by 3° gaps (half a gap either side of 12 o'clock). */
export const WHEEL_R = 0.28;
export const ARC_GAP = (3 * Math.PI) / 180;
export function arcSpans() {
  const free = TAU - ARCS.length * ARC_GAP;
  let a = ARC_GAP / 2;
  return ARCS.map((arc) => { const from = a, to = a + arc.share * free; a = to + ARC_GAP; return { ...arc, from, to, mid: (from + to) / 2 }; });
}
/* Each arc's label: 34 px outside the band (3.4 σ of its 10 px scatter), at the arc's middle, extending
   outward. `mid` is the arc's middle angle, for the drawing order. */
export function wheelAnchors({ cx, cy, u }, rtl) {
  const dir = rtl ? -1 : 1, gap = WHEEL_R * u + 34;
  return arcSpans().map((s, k) => {
    const ux = dir * Math.sin(s.mid), uy = -Math.cos(s.mid);
    return { id: 's3-' + k, x: cx + ux * gap, y: cy + uy * gap, ux, uy, mid: s.mid };
  });
}

/* Scene 4: the best week on an inner ring (0.2 u), this week on an outer ring growing 0.2 u → 0.3 u while
   its number counts 19 → 22 (growth x, 0…1). */
export const BEST_R = 0.2, BEST_GROWTH = 0.1;
export const weekCount = (x) => 19 + Math.floor(3 * Math.min(1, Math.max(0, x)) + 1e-9);

/* The closing word and ring use the same centre inside the artwork's own frame. */
export const WORD = 'دائرة';
export function wordBox({ left, top, width, height }) {
  return {
    x: left + width / 2,
    y: top + height / 2,
    width: Math.max(1, Math.round(Math.min(width * 0.77, height * 1.24, 520))),
    radius: Math.min(width, height) * 0.39,
  };
}

/* Start once the chapter reaches mid-screen or the artwork is already fully in view. */
export function closingPosition(box, sectionTop, { scrollY, vh, docHeight }) {
  const artTop = scrollY + box.top;
  const start = Math.min(sectionTop - vh / 2, artTop + box.height - 0.9 * vh);
  const end = Math.min(artTop + box.height / 2 - 0.28 * vh, docHeight - vh);
  return {
    visible: scrollY >= start,
    progress: end > start ? Math.min(1, Math.max(0, (scrollY - start) / (end - start))) : Number(scrollY >= end),
  };
}

/* Reem Kufi 600 for the word, per px of font size (measured in Chromium): its advance, and its ink above
   and below the baseline. The static word is sized and centred with them, like the rasterised one. */
export const KUFI_METRICS = { advance: 2.018, ascent: 0.8, descent: 0.21 };
