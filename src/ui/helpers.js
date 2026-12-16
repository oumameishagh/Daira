/* Shared helpers, ported from Daira-Design-System/components/bundle.js. */
import { useLayoutEffect, useRef, useState } from 'react';

export function cx(...parts) {
  return parts.filter(Boolean).join(' ');
}

export function clamp01(v) {
  v = +v || 0;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/* The stable per-dot seed from the brief: r2 = fract(sin(r × 91.7) × 43758.5453). */
export function seed(i) {
  const x = Math.sin((i + 1) * 91.7) * 43758.5453;
  return x - Math.floor(x);
}

/* A point on a ring: frac 0..1 from 12 o'clock, clockwise in LTR, counter-clockwise in RTL. */
export function ringPoint(cx0, cy0, r, frac, dir) {
  const a = frac * Math.PI * 2;
  let sx = Math.sin(a) * r;
  if (dir === 'rtl') sx = -sx;
  return [cx0 + sx, cy0 - Math.cos(a) * r];
}

/* Direction from the prop, or read from the element's computed style (so it follows <html dir>). Read
   again whenever <html dir> changes: a new language re-renders the page, and with it this hook. */
export function useDir(dirProp) {
  const ref = useRef(null);
  const [dir, setDir] = useState(dirProp || 'ltr');
  const pageDir = typeof document === 'undefined' ? null : document.documentElement.dir;
  useLayoutEffect(() => {
    if (dirProp || !ref.current) return;
    const d = window.getComputedStyle(ref.current).direction;
    if (d) setDir(d);
  }, [dirProp, pageDir]);
  return [ref, dirProp || dir];
}

export function useControllable(value, defaultValue, onChange) {
  const [inner, setInner] = useState(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? value : inner;
  function set(v) {
    if (!controlled) setInner(v);
    if (onChange) onChange(v);
  }
  return [current, set];
}

export function dotRadius(r, n, k, lo, hi) {
  const v = ((2 * Math.PI * r) / n) * k;
  return v < lo ? lo : v > hi ? hi : v;
}

/* True when motion should stop: the OS setting or the per-device "Pause motion" switch. */
export function motionPaused() {
  if (typeof window === 'undefined') return false;
  return (
    document.documentElement.getAttribute('data-motion') === 'paused' ||
    (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  );
}
