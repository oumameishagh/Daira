/* The landing at / (brief §5 to §10, §26): a header, the dot field behind, five scenes with real text, the
   stillness counter of scene 1, and the footer. The dots are decorative; what they say is in the text, and
   the labels that follow them are repeated for screen readers in their sections.
   Scrolling picks the field's scene and its progress (story.js); the field's scenes (scenes.js) report
   where their labels go, and onFrame puts them there.
   Static mode (motion.js): no canvas and no engine; each scene shows its final shape as an SVG
   (StaticScenes.jsx) with its labels in place, and scene 1 shows its ring complete. */
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LANG_OPTIONS, useLang } from '../i18n/index.jsx';
import { parts, useLandingT } from '../i18n/landing.js';
import { loadApp } from '../app/load.js';
import { SOURCE_URL } from '../lib/links.js';
import { isMotionPaused, setMotionPaused } from '../lib/prefs.js';
import { Button } from '../ui/Button.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Brand } from '../ui/Brand.jsx';
import DotField from './DotField.jsx';
import StaticShape from './StaticScenes.jsx';
import { fmtStill } from './format.js';
import { readSystem, systemReason, watchSystem } from './motion.js';
import { ARCS, SCENE_NAMES, aichaAnchor, closingPosition, friendsRings, stageOf, storyPosition, weekCount, wheelAnchors } from './story.js';
import '../styles/landing.css';

/* The page supplies scroll progress and the two artwork frames. The hero records stillness for the visit. */
const visit = { heroDone: false, keyboardAt: 0, progress: 0, vw: 0 };
const FINAL_SCENE = SCENE_NAMES.length - 1;

/* "ع · FR · EN" (brief §4): three buttons, the current one pressed. */
function LangSwitch({ value, onChange, label }) {
  return (
    <div className="lang-switch" role="group" aria-label={label}>
      {LANG_OPTIONS.map((o, i) => (
        <Fragment key={o.value}>
          {i > 0 ? <span className="lang-sep" aria-hidden="true">·</span> : null}
          <button type="button" lang={o.lang} aria-label={o.name} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        </Fragment>
      ))}
    </div>
  );
}

/* Put a label at its anchor L { x, y, ux, uy, on, state?, n? }: it extends outward from (x, y) in the
   direction (ux, uy), and stays 8 px inside the sides of a frame vw wide. Its size is kept on the element
   until it changes (see the ResizeObserver in Landing). Writes only what changed. */
function placeLabel(el, L, vw, lang) {
  if (L.state !== undefined && el.dataset.state !== L.state) { el.dataset.state = L.state; el.__size = null; }
  if (L.n !== undefined && el.__n !== L.n) { el.__n = L.n; const n = el.querySelector('.n'); if (n) n.textContent = String(L.n); }
  if (!el.__size || el.__lang !== lang) { el.__size = [el.offsetWidth, el.offsetHeight]; el.__lang = lang; }
  const [w, h] = el.__size;
  const x = Math.max(8, Math.min(vw - 8 - w, L.x + ((L.ux - 1) / 2) * w));
  const y = L.y + ((L.uy - 1) / 2) * h;
  const tr = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  if (el.__tr !== tr) { el.style.transform = tr; el.__tr = tr; }
  if (!!el.__on !== !!L.on) { el.__on = !!L.on; el.classList.toggle('is-on', !!L.on); }
}

/* The labels of the static shapes: Aicha has left (grey, with her words), the four arcs, this week at 22. */
function staticAnchors(view) {
  const st = stageOf(view.w, view.h, view.rtl);
  return [
    { id: 's2', ...aichaAnchor(friendsRings(st, view.rtl, 1)), on: true, state: 'left' },
    ...wheelAnchors(st, view.rtl).map((L) => ({ ...L, on: true })),
    { id: 's4', x: st.cx, y: st.cy, ux: 0, uy: 0, on: true, n: weekCount(1) },
  ];
}

function clipTo(box, width, height) {
  return `inset(${box.top}px ${width - box.right}px ${height - box.bottom}px ${box.left}px)`;
}

/* "This week 22/28" → its words, and the number the dots count up. */
function splitScore(text) {
  const m = text.match(/(\d+)\/(\d+)/);
  if (!m) return { words: text, total: '' };
  return { words: text.replace(m[0], '').trim(), total: m[2] };
}

export default function Landing() {
  const t = useLandingT();
  const { lang, setLang } = useLang();
  const [active, setActive] = useState(0);
  const [done, setDone] = useState(visit.heroDone);
  // Static mode: why, or null while the dots run (motion.js). The system's reasons can change live.
  const [sys, setSys] = useState(() => systemReason(readSystem()));
  const [noGL, setNoGL] = useState(false); // WebGL2 exists, but no context could be made
  const [paused, setPaused] = useState(isMotionPaused);
  const reason = sys || (noGL ? 'no-webgl2' : null) || (paused ? 'paused' : null);
  const still = reason !== null;
  const stillRef = useRef(still);
  useLayoutEffect(() => { stillRef.current = still; }, [still]);
  // The shared viewport geometry of the static scenes in the middle of the story.
  const [view, setView] = useState(() => ({
    w: document.documentElement.clientWidth, h: window.innerHeight, rtl: document.documentElement.dir === 'rtl',
  }));
  const viewRef = useRef(view);
  useLayoutEffect(() => { viewRef.current = view; }, [view]);
  const landingRef = useRef(null);
  const orbitRef = useRef(null);
  const counterRef = useRef(null);
  const shown = useRef('00.0');
  const doneRef = useRef(visit.heroDone);
  const labels = useRef({}); // id → element
  const labelOn = useRef(new Set());
  const closingRef = useRef(null);
  const measureRef = useRef(null);
  const prefetch = () => { loadApp().catch(() => {}); };
  // Static labels go where staticAnchors says, once per change (no frames to move them).
  const placeStatic = () => {
    const v = viewRef.current;
    for (const L of staticAnchors(v)) { const el = labels.current[L.id]; if (el) placeLabel(el, L, v.w, lang); }
  };
  const placeStaticRef = useRef(placeStatic);
  useLayoutEffect(() => { placeStaticRef.current = placeStatic; });
  // A label's box changes with its text, its language and its font arriving late: size it again then
  // (on the next frame with the dots; right away for the static labels).
  const sizes = useRef(undefined);
  const watch = useCallback(() => {
    if (sizes.current === undefined) {
      sizes.current = typeof ResizeObserver === 'function'
        ? new ResizeObserver((es) => {
          for (const e of es) e.target.__size = null;
          if (stillRef.current) placeStaticRef.current();
        })
        : null;
    }
    return sizes.current;
  }, []);
  // A callback ref per label: it keeps labels.current and the size watch up to date.
  const label = useCallback((id) => (el) => {
    const prev = labels.current[id];
    if (prev && prev !== el && watch()) watch().unobserve(prev);
    if (el) { labels.current[id] = el; if (watch()) watch().observe(el); } else delete labels.current[id];
  }, [watch]);

  // Every frame: the counter (only when its text changes), the completion once, and the dots' labels.
  const onFrame = useCallback((f) => {
    const s = f.state;
    const text = fmtStill(s.stillFor || 0);
    if (text !== shown.current && counterRef.current) { counterRef.current.textContent = text; shown.current = text; }
    if (s.heroDone && !doneRef.current) { doneRef.current = true; setDone(true); }

    const list = (f.anchors && f.anchors.labels) || [];
    const vw = s.vw || document.documentElement.clientWidth; // measured on scroll and resize, so a frame never forces a layout for it
    const seen = new Set();
    for (const L of list) {
      const el = labels.current[L.id];
      if (!el) continue;
      seen.add(L.id);
      placeLabel(el, L, vw, lang);
      if (L.on) labelOn.current.add(L.id);
    }
    for (const id of labelOn.current) {
      if (seen.has(id)) continue;
      const el = labels.current[id];
      if (el) { el.__on = false; el.classList.remove('is-on'); }
      labelOn.current.delete(id);
    }
  }, [lang]);

  useEffect(() => {
    const ro = watch();
    if (ro) for (const el of Object.values(labels.current)) ro.observe(el);
    return () => { if (ro) ro.disconnect(); sizes.current = undefined; };
  }, [watch]);

  // The OS motion setting and the connection can change while the page is open.
  useEffect(() => watchSystem(() => setSys(systemReason(readSystem()))), []);

  // Static mode: the labels in their places, again when the frame, the direction or the words change.
  useLayoutEffect(() => { if (still) placeStatic(); });
  // Back to the dots: the labels start hidden, and the frames move them.
  useLayoutEffect(() => {
    if (still) return;
    for (const el of Object.values(labels.current)) {
      el.__on = false; el.__tr = null; el.style.transform = ''; el.classList.remove('is-on');
    }
    labelOn.current.clear();
  }, [still]);

  /* "Pause motion" in the footer: the same per-device setting as the app's (brief §26). */
  const togglePause = () => {
    const next = !paused;
    setMotionPaused(next);
    setPaused(next);
  };

  // Keyboard focus anywhere on the page counts as stillness (brief §9).
  useEffect(() => {
    const onFocus = (e) => {
      try { if (e.target.matches(':focus-visible')) visit.keyboardAt = performance.now(); } catch { /* old engines */ }
    };
    document.addEventListener('focusin', onFocus);
    return () => document.removeEventListener('focusin', onFocus);
  }, []);

  // Measure the active scene and any local artwork frame before the canvas draws.
  useLayoutEffect(() => {
    let raf = 0;
    const observer = new ResizeObserver(() => schedule());
    if (orbitRef.current) observer.observe(orbitRef.current);
    if (closingRef.current) observer.observe(closingRef.current);
    const measure = () => {
      raf = 0;
      const y = window.scrollY, vh = window.innerHeight, vw = document.documentElement.clientWidth;
      const secs = [...document.querySelectorAll('.landing main > section')].map((el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top + y, height: r.height };
      });
      if (!secs.length) return;
      const scroll = { scrollY: y, vh, docHeight: document.documentElement.scrollHeight };
      const pos = storyPosition(secs, scroll);
      visit.progress = pos.progress;
      visit.vw = vw;
      if (pos.active === 0 && orbitRef.current) {
        const box = orbitRef.current.getBoundingClientRect();
        visit.heroBox = box;
        landingRef.current?.style.setProperty('--orbit-clip', clipTo(box, vw, vh));
      }
      if (stillRef.current) {
        const frame = landingRef.current.querySelector('.scene-2 .scene-frame');
        const h = frame ? frame.clientHeight : vh;
        const rtl = document.documentElement.dir === 'rtl';
        setView((v) => (v.w === vw && v.h === h && v.rtl === rtl ? v : { w: vw, h, rtl }));
        return;
      }
      if (closingRef.current) {
        const box = closingRef.current.getBoundingClientRect();
        const closing = closingPosition(box, secs[FINAL_SCENE].top, scroll);
        if (closing.visible) {
          visit.closingBox = box;
          visit.closingProgress = closing.progress;
          landingRef.current.style.setProperty('--closing-clip', clipTo(box, vw, vh));
          // The legible SVG carries the opening beat while the field springs into the same frame.
          const particles = Math.min(1, Math.max(0, (closing.progress - 0.12) / 0.18));
          landingRef.current.style.setProperty('--closing-particles', particles.toFixed(3));
          setActive(FINAL_SCENE);
          return;
        }
      }
      setActive(pos.active);
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measureRef.current = (now) => (now === true ? measure() : schedule());
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    // A font arriving late can change the height of a section.
    const fonts = document.fonts;
    if (fonts && fonts.addEventListener) fonts.addEventListener('loadingdone', schedule);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (fonts && fonts.removeEventListener) fonts.removeEventListener('loadingdone', schedule);
    };
  }, []);
  // A new language moves the text (and in Arabic mirrors it), and a new mode needs its own measures.
  useLayoutEffect(() => { if (measureRef.current) measureRef.current(true); }, [lang, still]);

  const complete = still || done; // static mode shows scene 1 complete
  const footer = parts(t('footer'));
  const arcs = parts(t('s3_arcs'));
  const [bestText, thisText, exampleText] = parts(t('s4_numbers'));
  const thisWeek = splitScore(thisText || '');
  return (
    <div ref={landingRef} className={'landing' + (still ? ' is-static' : '')} data-static={reason || undefined} data-hero={active === 0} data-closing={active === FINAL_SCENE}>
      <header className="landing-header">
        <Brand className="landing-logo" label={t('home_link')} />
        <LangSwitch value={lang} onChange={setLang} label={t('language')} />
        <Button size="sm" href="/start" onPointerEnter={prefetch} onFocus={prefetch} onPointerDown={prefetch}>{t('cta')}</Button>
      </header>

      {still ? null : (
        <DotField scene={SCENE_NAMES[active]} state={visit} onFrame={onFrame} onUnsupported={() => setNoGL(true)} />
      )}

      <main>
        <section className="scene scene-1" data-scene="1" aria-labelledby="s1-title">
          <div className="scene-frame">
            <div className="scene-text hero-copy">
              <span className="hero-kicker">{t('hero_kicker')}</span>
              <h1 id="s1-title">{t('h1')} <em>{t('hero_accent')}</em></h1>
              <p>{t('hero_sub')}</p>
              <div className="hero-actions">
                <Button href="/start?create=1" onPointerEnter={prefetch} onFocus={prefetch}>{t('hero_cta')} <Icon name="arrow-forward" size={18} /></Button>
                <Button href="/demo" variant="text" icon="play">{t('hero_demo')}</Button>
              </div>
            </div>
            <div className="hero-panel">
              <div className="hero-panel-head">
                <p>{t('living_title')}</p>
                <span>{t(still ? 'living_static' : 'living_preview')}</span>
              </div>
              <div className="hero-orbit" ref={orbitRef}>
                <div className="orbit-guides" aria-hidden="true" />
                {still ? <StaticShape scene={1} view={view} /> : null}
              </div>
              <div className="hero-panel-foot">
                <p className={'hero-complete' + (complete ? ' is-in' : '')}>{complete ? t('complete') : t('hint')}</p>
                {still ? null : (
                  <div className="still-counter" role="timer" aria-label={t('counter_label')}>
                    <bdi ref={counterRef} dir="ltr">00.0</bdi>
                    <span aria-hidden="true">{t('counter_label')}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="scene scene-2" data-scene="2" aria-labelledby="s2-title">
          <div className="scene-frame">
            {still ? <StaticShape scene={2} view={view} /> : null}
            <div className="scene-text">
              <h2 id="s2-title">{t('s2_title')}</h2>
              <p>{t('s2_text')}</p>
            </div>
            <div className="dot-label s2-label" ref={label('s2')} aria-hidden="true" data-state="">
              <span className="status-dot" />
              <span className="when-left">{t('s2_left')}</span>
              <span className="when-back">{t('s2_back')}</span>
            </div>
          </div>
        </section>

        <section className="scene scene-3" data-scene="3" aria-labelledby="s3-title">
          <div className="scene-frame">
            {still ? <StaticShape scene={3} view={view} /> : null}
            <div className="scene-text">
              <h2 id="s3-title">{t('s3_title')}</h2>
              <p>{t('s3_text')}</p>
              <p className="sr-only">{arcs.join(', ')}</p>
            </div>
            {ARCS.map((arc, k) => (
              <div key={arc.icon} className={'dot-label s3-label is-' + arc.color} ref={label('s3-' + k)} aria-hidden="true">
                <Icon name={arc.icon} size={16} />
                <span>{arcs[k]}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="scene scene-4" data-scene="4" aria-labelledby="s4-title">
          <div className="scene-frame">
            {still ? <StaticShape scene={4} view={view} /> : null}
            <div className="scene-text">
              <h2 id="s4-title">{t('s4_title')}</h2>
              <p>{t('s4_text')}</p>
              <p className="sr-only">{parts(t('s4_numbers')).join(', ')}</p>
            </div>
            <div className="dot-label s4-label" ref={label('s4')} aria-hidden="true">
              <span className="s4-this">{thisWeek.words}</span>
              <span className="s4-row">
                <bdi className="s4-num"><span className="n">19</span>/{thisWeek.total}</bdi>
                <span className="s4-tag">{exampleText}</span>
              </span>
              <span className="s4-best">{bestText}</span>
            </div>
          </div>
        </section>

        <section className="scene scene-5" data-scene="5" aria-labelledby="s5-title">
          <div className="closing-frame">
            <div ref={closingRef} className="closing-art" aria-hidden="true">
              {still || active === FINAL_SCENE ? <StaticShape scene={5} /> : null}
            </div>
            <div className="closing-copy">
              <h2 id="s5-title">{t('s5_eyebrow')}</h2>
              <p>{t('s5_text')}</p>
              <Button href="/start" onPointerEnter={prefetch} onFocus={prefetch} onPointerDown={prefetch}>
                {t('cta')} <Icon name="arrow-forward" size={18} />
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <p>
          {footer.slice(0, -1).join(' · ')} · <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">{footer[footer.length - 1]}</a>
        </p>
        {/* When the system already asks for stillness (or cannot draw the dots), there is nothing to pause. */}
        {sys || noGL ? null : (
          <p>
            <button type="button" className="motion-toggle" onClick={togglePause}>
              {paused ? t('resume_motion') : t('pause_motion')}
            </button>
          </p>
        )}
      </footer>
    </div>
  );
}
