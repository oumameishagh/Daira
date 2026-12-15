/* The landing's text and links over the dot field. The layout and the scenes arrive with issues #18 to #20. */
import { LANG_OPTIONS, useLang } from '../i18n/index.jsx';
import { useLandingT } from '../i18n/landing.js';
import { loadApp } from '../app/load.js';
import { Button, SegmentedControl } from '../ui/controls.jsx';
import DotField from './DotField.jsx';
import '../styles/landing.css';

export default function Landing() {
  const t = useLandingT();
  const { lang, setLang } = useLang();
  const prefetch = () => { loadApp(); };
  return (
    <div className="landing">
      <header className="landing-header">
        <a href="/" className="landing-logo" aria-label={t('home_link')}>Daira <span lang="ar">دائرة</span></a>
        <SegmentedControl options={LANG_OPTIONS} value={lang} onChange={setLang} label={t('language')} />
        <Button size="sm" href="/start" onPointerEnter={prefetch} onFocus={prefetch} onPointerDown={prefetch}>{t('cta')}</Button>
      </header>
      <DotField scene="chaos" />
      <main>
        <h1>{t('h1')}</h1>
        <p>{t('hero_sub')}</p>
      </main>
    </div>
  );
}
