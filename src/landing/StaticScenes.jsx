/* The landing's static shapes (brief §26). With reduced motion, Save-Data, a slow network, no WebGL2 or the
   motion paused there is no canvas: each scene shows the final shape of its dots as an inline SVG, in the
   same place and the same colours (the geometry comes from story.js, as for the dots). A band of dots is a
   few dotted strokes (a zero-length dash with round caps every few px), so a shape is a handful of elements.
   `view` is { w, h, rtl, free }: the frame's size in CSS px, the direction, and on desktop the room beside
   scene 5's text. The SVG is drawn in those px, so the dots keep their size at every width. */
import {
  AICHA, BEST_GROWTH, BEST_R, KUFI_METRICS, WHEEL_R, WORD,
  arcSpans, friendsRings, stageOf, wordBox,
} from './story.js';

/* Rows of dots across a band: [radial offset, dot diameter, spacing, opacity], in px. */
const BANDS = {
  ring: [[-1.5, 2.4, 3.4, 0.75], [0, 3, 3, 1], [1.5, 2.4, 3.8, 0.75]], // scene 1's ring, settled (σ under 2 px)
  sukun: [[-0.8, 2, 2.8, 0.8], [0.8, 2, 3.2, 0.8]], // σ 1.5 px
  small: [[-2.2, 2.2, 3.6, 0.7], [0, 2.6, 3.2, 1], [2.2, 2.2, 3.8, 0.7]], // σ 3 px: scenes 2 and 4
  thin: [[0, 2, 6.5, 1]], // scene 2's shared ring: 4% of the dots
  wide: [[-8, 2.4, 6, 0.75], [0, 2.8, 5, 1], [8, 2.4, 6, 0.75]], // σ 10 px: the wheel, in rows like the app's MiniWheel
};

const r1 = (v) => Math.round(v * 10) / 10;

/* A band of dots around a circle, or along the arc `arc(offset)` returns a path for. */
function Band({ band, tone, opacity, x, y, r, arc }) {
  return (
    <g className={'st-' + tone} opacity={opacity}>
      {BANDS[band].map(([o, d, gap, a], i) => {
        const dots = { strokeWidth: d, strokeDasharray: `0 ${gap}`, strokeDashoffset: r1(i * 1.7), opacity: a };
        return arc
          ? <path key={i} d={arc(o)} {...dots} />
          : <circle key={i} cx={r1(x)} cy={r1(y)} r={r1(r + o)} {...dots} />;
      })}
    </g>
  );
}

/* An arc of radius R from angle a0 to a1 (from 12 o'clock), clockwise in LTR, counter-clockwise in RTL. */
function arcPath(cx, cy, R, a0, a1, dir) {
  const px = (a) => r1(cx + dir * Math.sin(a) * R), py = (a) => r1(cy - Math.cos(a) * R);
  return `M${px(a0)} ${py(a0)}A${r1(R)} ${r1(R)} 0 ${a1 - a0 > Math.PI ? 1 : 0} ${dir > 0 ? 1 : 0} ${px(a1)} ${py(a1)}`;
}

function shape(scene, view) {
  const { w, h, rtl } = view, st = stageOf(w, h, rtl), { cx, cy, u } = st;
  switch (scene) {
    case 2: { // four friends and the shared ring; Aicha has left: grey, drifted out (her label says so)
      const rings = friendsRings(st, rtl, 1);
      return rings.map((c, k) => (k === 4
        ? <Band key={k} band="thin" tone="wood" opacity={0.5} x={c.x} y={c.y} r={c.r} />
        : <Band key={k} band="small" tone={k === AICHA ? 'grey' : 'teal'} x={c.x} y={c.y} r={c.r} />));
    }
    case 3: { // the wheel: four arcs, drawn
      const R = WHEEL_R * u, dir = rtl ? -1 : 1;
      return arcSpans().map((s) => (
        <Band key={s.color} band="wide" tone={s.color} arc={(o) => arcPath(cx, cy, R + o, s.from, s.to, dir)} />
      ));
    }
    case 4: // the best week inside, this week grown around it
      return (
        <>
          <Band band="small" tone="grey" opacity={0.6} x={cx} y={cy} r={BEST_R * u} />
          <Band band="small" tone="teal" x={cx} y={cy} r={(BEST_R + BEST_GROWTH) * u} />
        </>
      );
    case 5: { // «دائرة» in Reem Kufi, filled with a grid of ink dots, where the dots would write it
      const b = wordBox(st, w, view.free), size = b.width / KUFI_METRICS.advance;
      const baseline = b.y + ((KUFI_METRICS.ascent - KUFI_METRICS.descent) / 2) * size; // the ink centred on y
      return (
        <>
          <defs>
            <pattern id="st-word-dots" width="4.5" height="4.5" patternUnits="userSpaceOnUse">
              <circle cx="2.25" cy="2.25" r="1.15" className="st-ink-dot" />
            </pattern>
          </defs>
          <text
            className="st-word" lang="ar" direction="rtl" x={r1(b.x)} y={r1(baseline)} textAnchor="middle"
            fontSize={r1(size)} textLength={r1(b.width)} lengthAdjust="spacingAndGlyphs" fill="url(#st-word-dots)"
          >{WORD}</text>
        </>
      );
    }
    default:
      return null;
  }
}

const orbitDots = Array.from({ length: 420 }, (_, i) => {
  const angle = i * 2.399963;
  const spread = Math.sin(i * 12.9898) * Math.sin(i * 4.786) * (8 + 20 * Math.sin(angle - 0.8) ** 2);
  const radius = i % 13 === 0 ? 15 + spread / 5 : 124 + spread;
  return {
    cx: r1(180 + Math.sin(angle) * radius), cy: r1(180 + Math.cos(angle) * radius),
    r: i % 11 === 0 ? 1.7 : i % 3 === 0 ? 1.2 : 0.8, opacity: 0.25 + (i % 9) / 13,
  };
});

function HeroOrbit() {
  return (
    <svg className="static-shape hero-static" viewBox="0 0 360 360" aria-hidden="true">
      {orbitDots.map((dot, i) => <circle key={i} {...dot} />)}
    </svg>
  );
}

export default function StaticShape({ scene, view }) {
  if (scene === 1) return <HeroOrbit />;
  if (!view || !view.w || !view.h) return null;
  return (
    <svg className="static-shape" width={view.w} height={view.h} viewBox={`0 0 ${view.w} ${view.h}`} aria-hidden="true" focusable="false">
      {shape(scene, view)}
    </svg>
  );
}
