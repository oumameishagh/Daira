/* Entry: language, route guards, the landing (in the entry chunk, for a fast first paint)
   and the app (a lazy chunk with Firebase, never downloaded on the landing). */
import { lazy, Suspense, useLayoutEffect } from 'react';
import { LangProvider } from './i18n/index.jsx';
import { navigate, useLinkInterception, useLocation } from './router.jsx';
import { redirectFor, resolve } from './routes.js';
import { getUser } from './lib/prefs.js';
import { loadApp } from './app/load.js';
import { Loader } from './ui/Loader.jsx';
import Landing from './landing/Landing.jsx';

const AppRoot = lazy(loadApp);

function Routes() {
  useLinkInterception();
  const loc = useLocation();
  const redirect = redirectFor(loc.path, loc.search, getUser());
  useLayoutEffect(() => {
    if (redirect) navigate(redirect, { replace: true });
  }, [redirect]);
  if (redirect) return null;

  const { route, params } = resolve(loc.path);
  if (route.name === 'landing') return <Landing />;
  return (
    <Suspense fallback={<div className="app-loading"><Loader /></div>}>
      <AppRoot route={route} params={params} query={loc.query} path={loc.path} />
    </Suspense>
  );
}

export default function App() {
  return (
    <LangProvider>
      <Routes />
    </LangProvider>
  );
}
