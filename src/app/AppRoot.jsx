/* The app shell: toasts, the page for the current route, and the tab bar on the pages that have it. */
import { useEffect, useRef } from 'react';
import { TabBar, ToastHost, cx } from '../ui/index.js';
import { Brand } from '../ui/Brand.jsx';
import { useT } from '../i18n/app.js';
import { authReady } from '../firebase/init.js';
import { getUser, setUser } from '../lib/prefs.js';
import { navigate } from '../router.jsx';
import '../styles/app.css';
import Start from './pages/Start.jsx';
import Goals from './pages/Goals.jsx';
import Home from './pages/Home.jsx';
import Circle from './pages/Circle.jsx';
import Session from './pages/Session.jsx';
import Week from './pages/Week.jsx';
import Settings from './pages/Settings.jsx';
import How from './pages/How.jsx';
import Demo from './pages/Demo.jsx';

const PAGES = { start: Start, goals: Goals, home: Home, circle: Circle, session: Session, week: Week, settings: Settings, how: How, demo: Demo };

export default function AppRoot({ route, params, query, path }) {
  const t = useT();
  const mainRef = useRef(null);
  const firstRender = useRef(true);
  const sample = route.name === 'demo' || (route.name === 'week' && query.get('demo') === '1');
  const showTabs = route.tab && !sample;

  /* After a navigation, move focus to the new page so screen readers and keyboards start at its top. */
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    if (mainRef.current && !mainRef.current.contains(document.activeElement)) mainRef.current.focus({ preventScroll: true });
  }, [path]);

  /* The saved user must still be this device's Firebase account (site data may have been cleared).
     If not, forget it and start again. Works offline: Firebase restores the account from the device. */
  useEffect(() => {
    if (sample) return undefined;
    const saved = getUser();
    if (!saved) return undefined;
    let alive = true;
    authReady().then((user) => {
      if (alive && (!user || user.uid !== saved.uid)) {
        setUser(null);
        navigate('/start', { replace: true });
      }
    });
    return () => { alive = false; };
  }, [sample]);

  const Page = PAGES[route.name];
  const tabs = [
    { key: 'home', icon: 'home', label: t('tab_home'), href: '/home' },
    { key: 'week', icon: 'chart-donut', label: t('tab_week'), href: '/week' },
    { key: 'settings', icon: 'settings', label: t('tab_settings'), href: '/settings' },
  ];
  return (
    <ToastHost>
      {route.name === 'session' ? null : (
        <header className="app-header">
          <div className="app-header-inner">
            <Brand href={showTabs ? '/home' : '/'} />
            {showTabs ? <TabBar items={tabs} active={route.tab} label={t('tab_bar')} className="app-top-nav" /> : null}
          </div>
        </header>
      )}
      <main ref={mainRef} tabIndex={-1} className={cx('app-main', 'route-' + route.name, showTabs && 'has-tabs', route.name === 'session' && 'is-full')}>
        <Page key={path} params={params} query={query} />
      </main>
      {showTabs ? <TabBar fixed className="app-bottom-nav" items={tabs} active={route.tab} label={t('tab_bar')} /> : null}
    </ToastHost>
  );
}
