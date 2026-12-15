/* When the landing shows static shapes instead of the dot field (brief §26): the visitor's system asks for
   less motion (prefers-reduced-motion) or less data (Save-Data, a slow-2g or 2g connection), or the browser
   has no WebGL2. The visitor can also pause the motion from the footer (the same per-device "Pause motion"
   as the app's settings, src/lib/prefs.js). In static mode the engine is never downloaded. */

/* The WebGL2 context the engine draws with. The page asks for it before downloading the engine, so a browser
   that cannot draw never loads it; the engine then gets this same context back. */
export const GL_ATTRS = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true };

export const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

/* Why the system calls for static shapes, or null when the dots may run. */
export function systemReason({ reduce, saveData, effectiveType, webgl2 }) {
  if (reduce) return 'reduced-motion';
  if (saveData) return 'save-data';
  if (effectiveType === 'slow-2g' || effectiveType === '2g') return 'slow-network';
  if (!webgl2) return 'no-webgl2';
  return null;
}

/* What the browser says. Network Information and matchMedia are optional: without them, nothing is asked. */
export function readSystem() {
  const c = typeof navigator !== 'undefined' ? navigator.connection : null;
  return {
    reduce: typeof matchMedia === 'function' && matchMedia(REDUCED_MOTION).matches,
    saveData: !!(c && c.saveData),
    effectiveType: (c && c.effectiveType) || '',
    webgl2: typeof WebGL2RenderingContext === 'function',
  };
}

/* Calls back when any of it changes (the OS setting, the connection). Returns the unsubscribe. */
export function watchSystem(onChange) {
  const mq = typeof matchMedia === 'function' ? matchMedia(REDUCED_MOTION) : null;
  const c = typeof navigator !== 'undefined' ? navigator.connection : null;
  if (mq && mq.addEventListener) mq.addEventListener('change', onChange);
  if (c && c.addEventListener) c.addEventListener('change', onChange);
  return () => {
    if (mq && mq.removeEventListener) mq.removeEventListener('change', onChange);
    if (c && c.removeEventListener) c.removeEventListener('change', onChange);
  };
}
