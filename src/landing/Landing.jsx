/* The landing at / (brief §5 to §9): a header, the dot field behind, five scenes with real text, the
   stillness counter of scene 1, and the footer. The dots are decorative; everything they say is in the text.
   Scene 1 runs in the field (scenes.js, "hero"); this page shows its state: the counter, the reveal line.
   Scenes 2 to 5 take their shapes from the scroll in issue #19. */
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { LANG_OPTIONS, useLang } from '../i18n/index.jsx';
import { parts, useLandingT } from '../i18n/landing.js';
import { loadApp } from '../app/load.js';
import { SOURCE_URL } from '../lib/links.js';
import { Button } from '../ui/controls.jsx';
import DotField from './DotField.jsx';
import { fmtStill } from './format.js';
import '../styles/landing.css';

/* Shared with the field's scenes, and kept for the whole visit (page load), so the completion of scene 1
   happens once even if the visitor opens the app and comes back. */
const visit = { heroDone: false, keyboardAt: 0 };

const LANG_NAMES = { ar: 'العربية', fr: 'Français', en: 'English' };

/* 28×28: a teal 270° arc from 12 o'clock, round caps, and the wood sukūn inside (brief §5). */
function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" focusable="false">
      <path d="M14 3 A11 11 0 1 1 3 14" fill="none" stroke="#00897B" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="14" cy="14" r="3.6" fill="none" stroke="#C9A66B" strokeWidth="1.6" />
    </svg>
  );
}

/* "ع · FR · EN" (brief §4): three buttons, the current one pressed. */
function LangSwitch({ value, onChange, label }) {
  return (
    <div className="lang-switch" role="group" aria-label={label}>
      {LANG_OPTIONS.map((o, i) => (
        <Fragment key={o.value}>
          {i > 0 ? <span className="lang-sep" aria-hidden="true">·</span> : null}
          <button type="button" lang={o.lang} aria-label={LANG_NAMES[o.value]} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        </Fragment>
      ))}
    </div>
  );
}

export default function Landing() {
  const t = useLandingT();
  const { lang, setLang } = useLang();
  const [done, setDone] = useState(visit.heroDone);
  const [motion, setMotion] = useState(true); // false without WebGL2 (the static shapes arrive with #20)
  const counterRef = useRef(null);
  const shown = useRef('00.0');
  const doneRef = useRef(visit.heroDone);
  const prefetch = () => { loadApp(); };

  // Every frame: the counter (only when its text changes) and, once, the completion.
  const onFrame = useCallback((f) => {
    const s = f.state;
    const text = fmtStill(s.stillFor || 0);
    if (text !== shown.current && counterRef.current) { counterRef.current.textContent = text; shown.current = text; }
    if (s.heroDone && !doneRef.current) { doneRef.current = true; setDone(true); }
  }, []);

  // Keyboard focus anywhere on the page counts as stillness (brief §9).
  useEffect(() => {
    const onFocus = (e) => {
      try { if (e.target.matches(':focus-visible')) visit.keyboardAt = performance.now(); } catch { /* old engines */ }
    };
    document.addEventListener('focusin', onFocus);
    return () => document.removeEventListener('focusin', onFocus);
  }, []);

  const footer = parts(t('footer'));
  return (
    <div className="landing">
      <header className="landing-header">
        <a href="/" className="landing-logo" aria-label={t('home_link')}>
          <Logo />
          <span className="wm">Daira</span>
          <span className="wm-ar" lang="ar">دائرة</span>
        </a>
        <LangSwitch value={lang} onChange={setLang} label={t('language')} />
        <Button size="sm" href="/start" onPointerEnter={prefetch} onFocus={prefetch} onPointerDown={prefetch}>{t('cta')}</Button>
      </header>

      <DotField scene="hero" state={visit} onFrame={onFrame} onUnsupported={() => setMotion(false)} />

      <main>
        <section className="scene scene-1" data-scene="1" aria-labelledby="s1-title">
          <div className="scene-frame">
            <div className="scene-text">
              <h1 id="s1-title">{t('h1')}</h1>
              <p>{t('hero_sub')}</p>
              <p className={'hero-complete' + (done ? ' is-in' : '')} aria-hidden={done ? undefined : 'true'}>{t('complete')}</p>
            </div>
            {motion ? (
              <div className={'still-counter' + (done ? ' is-done' : '')} role="timer" aria-label={t('counter_label')}>
                <bdi ref={counterRef}>00.0</bdi>
                <span aria-hidden="true">{t('counter_label')}</span>
              </div>
            ) : null}
            <p className="hero-hint">{t('hint')}</p>
          </div>
        </section>

        <section className="scene scene-2" data-scene="2" aria-labelledby="s2-title">
          <div className="scene-frame">
            <div className="scene-text">
              <h2 id="s2-title">{t('s2_title')}</h2>
              <p>{t('s2_text')}</p>
            </div>
          </div>
        </section>

        <section className="scene scene-3" data-scene="3" aria-labelledby="s3-title">
          <div className="scene-frame">
            <div className="scene-text">
              <h2 id="s3-title">{t('s3_title')}</h2>
              <p>{t('s3_text')}</p>
            </div>
          </div>
        </section>

        <section className="scene scene-4" data-scene="4" aria-labelledby="s4-title">
          <div className="scene-frame">
            <div className="scene-text">
              <h2 id="s4-title">{t('s4_title')}</h2>
              <p>{t('s4_text')}</p>
            </div>
          </div>
        </section>

        <section className="scene scene-5" data-scene="5" aria-labelledby="s5-title">
          <div className="scene-frame">
            <div className="scene-text">
              <h2 id="s5-title" className="eyebrow">{t('s5_eyebrow')}</h2>
              <p>{t('s5_text')}</p>
              <div className="scene-cta">
                <Button size="sm" href="/start" onPointerEnter={prefetch} onFocus={prefetch} onPointerDown={prefetch}>{t('cta')}</Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <p>
          {footer.slice(0, -1).join(' · ')} · <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">{footer[footer.length - 1]}</a>
        </p>
      </footer>
    </div>
  );
}
