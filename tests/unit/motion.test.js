import { describe, expect, it } from 'vitest';
import { GL_ATTRS, systemReason } from '../../src/landing/motion.js';
import { AICHA, KUFI_METRICS, aichaAnchor, arcSpans, friendsRings, stageOf, weekCount, wheelAnchors, wordBox } from '../../src/landing/story.js';
import { stage } from '../../src/landing/scenes.js';

const ok = { reduce: false, saveData: false, effectiveType: '4g', webgl2: true };

describe('static mode: when the system asks for it (brief §26)', () => {
  it('the dots run when nothing asks for stillness', () => {
    expect(systemReason(ok)).toBe(null);
    expect(systemReason({ ...ok, effectiveType: '3g' })).toBe(null);
    expect(systemReason({ ...ok, effectiveType: '' })).toBe(null); // no Network Information API
  });
  it('reduced motion, Save-Data, slow-2g or 2g, no WebGL2', () => {
    expect(systemReason({ ...ok, reduce: true })).toBe('reduced-motion');
    expect(systemReason({ ...ok, saveData: true })).toBe('save-data');
    expect(systemReason({ ...ok, effectiveType: '2g' })).toBe('slow-network');
    expect(systemReason({ ...ok, effectiveType: 'slow-2g' })).toBe('slow-network');
    expect(systemReason({ ...ok, webgl2: false })).toBe('no-webgl2');
  });
  it('the engine and the page ask for the same context', () => {
    expect(GL_ATTRS).toEqual({ alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true });
  });
});

describe('shared geometry: the static shapes sit where the dots do', () => {
  it('stageOf is the stage the scenes use', () => {
    for (const [w, h, rtl] of [[1280, 800, false], [1280, 800, true], [390, 844, false], [768, 1024, true]]) {
      expect(stageOf(w, h, rtl)).toEqual(stage({ w, h, rtl }));
    }
    expect(stageOf(1280, 800, false)).toMatchObject({ cx: 742.4, cy: 400, base: 240, u: 800, mobile: false });
    expect(stageOf(390, 844, false)).toMatchObject({ cx: 195, cy: 320.72, base: 140.4, u: 468, mobile: true });
  });
  it('four rings from 12 o\'clock, Aicha at 6, drifting outward; the shared ring last', () => {
    const st = stageOf(1280, 800, false);
    const home = friendsRings(st, false), away = friendsRings(st, false, 1);
    expect(home).toHaveLength(5);
    expect(home[0].x).toBeCloseTo(742.4); expect(home[0].y).toBeCloseTo(400 - 160);
    expect(home[1].x).toBeCloseTo(742.4 + 160); // clockwise: 3 o'clock second
    expect(away[AICHA].y).toBeCloseTo(400 + 0.32 * 800);
    expect(away[AICHA].r).toBeCloseTo(0.09 * 800);
    expect(home[4]).toMatchObject({ x: 742.4, y: 400, r: 256 });
    const a = aichaAnchor(away);
    expect(a.x).toBeCloseTo(742.4); expect(a.y).toBeCloseTo(400 + 0.32 * 800 + 0.09 * 800 + 14);
    expect([a.ux, a.uy].map((v) => Math.round(v))).toEqual([0, 1]);
    expect(friendsRings(stageOf(1280, 800, true), true)[1].x).toBeCloseTo(0.42 * 1280 - 160); // RTL: 3 o'clock on the left
  });
  it('wheel labels sit 34 px outside the band, at each arc\'s middle, mirrored in RTL', () => {
    const st = stageOf(1280, 800, false);
    const L = wheelAnchors(st, false), R = wheelAnchors(stageOf(1280, 800, true), true);
    const spans = arcSpans();
    expect(L.map((l) => l.id)).toEqual(['s3-0', 's3-1', 's3-2', 's3-3']);
    L.forEach((l, k) => {
      expect(Math.hypot(l.x - st.cx, l.y - st.cy)).toBeCloseTo(0.28 * 800 + 34);
      expect(l.mid).toBeCloseTo(spans[k].mid);
    });
    expect(L[0].x).toBeGreaterThan(st.cx); // Study, right in LTR
    expect(R[0].x).toBeLessThan(0.42 * 1280); // left in RTL
  });
  it('the word: in the room beside the text on desktop, centred on phones; 22 at full growth', () => {
    expect(wordBox(stageOf(1280, 800, false), 1280, { x0: 486, x1: 1248 })).toEqual({ x: 867, y: 400, width: 762 });
    expect(wordBox(stageOf(1920, 1080, false), 1920, { x0: 486, x1: 1888 }).width).toBe(900);
    expect(wordBox(stageOf(390, 844, false), 390, { x0: 10, x1: 300 })).toMatchObject({ x: 195, width: 273 });
    expect(KUFI_METRICS.advance).toBeGreaterThan(1.9);
    expect(weekCount(1)).toBe(22);
  });
});
