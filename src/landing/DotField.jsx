/* The canvas behind the landing (brief §5): canvas#dots, fixed, aria-hidden. The engine and its scenes are
   a separate chunk (field.js), imported after the first paint, so the page's text is always there first.
   `scene` names a scene in scenes.js; `state` is an object shared with the scenes (they read scroll progress
   from it and write scene 1's stillness to it); onFrame(field) after every frame, for DOM that follows the
   field; onUnsupported() when there is no WebGL2 (or the chunk cannot load): the page then shows its static
   shapes. The WebGL2 context is asked for before the chunk is downloaded, so a browser that cannot draw
   never loads the engine. */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { GL_ATTRS } from './motion.js';

export default function DotField({ scene = 'chaos', state, onFrame, onAnchors, onUnsupported, onDowngrade }) {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const modRef = useRef(null);
  // The latest props, for the engine's callbacks (set after each render, before any frame can read them).
  const latest = useRef(null);
  useLayoutEffect(() => { latest.current = { scene, onFrame, onAnchors, onUnsupported, onDowngrade }; });

  useEffect(() => {
    let alive = true, engine = null, timer = 0;
    const fail = () => { if (alive && latest.current.onUnsupported) latest.current.onUnsupported(); };
    function load() {
      let gl;
      try { gl = canvasRef.current && canvasRef.current.getContext('webgl2', GL_ATTRS); } catch { gl = null; }
      if (!gl) { fail(); return; }
      import('./field.js').then((m) => {
        if (!alive || !canvasRef.current) return;
        const c = navigator.connection;
        const count = m.dotCount({ width: window.innerWidth, saveData: !!(c && c.saveData), cores: navigator.hardwareConcurrency || 8 });
        try {
          engine = m.createField(canvasRef.current, {
            count,
            state: state || {},
            onFrame: (f) => { if (latest.current.onFrame) latest.current.onFrame(f); },
            onAnchors: (a) => { if (latest.current.onAnchors) latest.current.onAnchors(a); },
            onDowngrade: (n) => { if (latest.current.onDowngrade) latest.current.onDowngrade(n); },
          });
        } catch { engine = null; } // a shader the GPU refuses: same as no WebGL2
        if (!engine) { fail(); return; }
        engineRef.current = engine;
        modRef.current = m;
        engine.setScene(m.SCENES[latest.current.scene]());
        if (import.meta.env.DEV) window.__dots = { engine, SCENES: m.SCENES }; // for the browser checks
      }, fail);
    }
    // After the first paint: a frame, then a task.
    const frame = requestAnimationFrame(() => { timer = setTimeout(load, 0); });
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      if (engine) engine.destroy();
      engineRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const engine = engineRef.current, m = modRef.current;
    if (engine && m && m.SCENES[scene]) engine.setScene(m.SCENES[scene]());
  }, [scene]);

  return <canvas id="dots" ref={canvasRef} className="dots-canvas" aria-hidden="true" />;
}
