/* Entry: language, route guards, the landing (in the entry chunk, for a fast first paint)
   and the app (a lazy chunk with Firebase, never downloaded on the landing). */
import { Component, lazy, Suspense, useLayoutEffect } from 'react';
import { LangProvider } from './i18n/index.jsx';
import { useLandingT } from './i18n/landing.js';
import { navigate, useLinkInterception, useLocation } from './router.jsx';
import { redirectFor, resolve } from './routes.js';
import { getUser } from './lib/prefs.js';
import { loadApp } from './app/load.js';
import { Button } from './ui/Button.jsx';
import { Loader } from './ui/Loader.jsx';
import Landing from './landing/Landing.jsx';

const AppRoot = lazy(loadApp);

/* The app chunk could not load (offline before it was ever cached, or the network dropped): say so and offer
   a reload, instead of a blank page. A failed lazy import stays failed, so trying again means reloading. */
class AppLoadBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <LoadFailed /> : this.props.children;
  }
}

function LoadFailed() {
  const t = useLandingT();
  return (
    <div className="app-loading app-load-failed" role="alert">
      <div>
        <p>{t('load_err')}</p>
        <Button onClick={() => window.location.reload()}>{t('retry')}</Button>
      </div>
    </div>
  );
}

function Routes() {
  useLinkInterception();
  const t = useLandingT();
  const loc = useLocation();
  const redirect = redirectFor(loc.path, loc.search, getUser());
  useLayoutEffect(() => {
    document.title = t('page_title');
    document.querySelector('meta[name="description"]')?.setAttribute('content', t('page_description'));
  }, [t]);
  useLayoutEffect(() => {
    if (redirect) navigate(redirect, { replace: true });
  }, [redirect]);
  if (redirect) return null;

  const { route, params } = resolve(loc.path);
  if (route.name === 'landing') return <Landing />;
  return (
    <AppLoadBoundary>
      <Suspense fallback={<div className="app-loading"><Loader label={t('loading')} /></div>}>
        <AppRoot route={route} params={params} query={loc.query} path={loc.path} />
      </Suspense>
    </AppLoadBoundary>
  );
}

export default function App() {
  return (
    <LangProvider>
      <Routes />
    </LangProvider>
  );
}
