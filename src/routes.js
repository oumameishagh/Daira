/* The route table and the redirect rules. Pure functions, shared by the entry and the app chunk. */

export const ROUTES = [
  { name: 'landing', path: '/' },
  { name: 'demo', path: '/demo', app: true },
  { name: 'start', path: '/start', app: true },
  { name: 'goals', path: '/goals', app: true, auth: true },
  { name: 'home', path: '/home', app: true, auth: true, tab: 'home' },
  { name: 'session', path: '/circle/:code/session', app: true, auth: true },
  { name: 'circle', path: '/circle/:code', app: true, auth: true, tab: 'home' },
  { name: 'week', path: '/week', app: true, auth: true, tab: 'week' },
  { name: 'settings', path: '/settings', app: true, auth: true, tab: 'settings' },
  { name: 'how', path: '/how', app: true, auth: true, tab: 'settings' },
];

/* '/circle/:code' + '/circle/K7M2' → { code: 'K7M2' }; no match → null. A trailing slash is ignored. */
export function matchPath(pattern, path) {
  const a = pattern.split('/').filter(Boolean);
  const b = path.replace(/\/+$/, '').split('/').filter(Boolean);
  if (a.length !== b.length) return null;
  const params = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) {
      try { params[a[i].slice(1)] = decodeURIComponent(b[i]); } catch { return null; }
    } else if (a[i] !== b[i]) {
      return null;
    }
  }
  return params;
}

export function resolve(path) {
  for (const route of ROUTES) {
    const params = matchPath(route.path, path);
    if (params) return { route, params };
  }
  return null;
}

/* Where to send the visitor instead, or null to stay.
   - unknown path → the landing
   - no saved user on an app route → /start (except /week?demo=1, sample data needs no account)
   - a saved user on /start → /home */
export function redirectFor(path, search, user) {
  const hit = resolve(path);
  if (!hit) return '/';
  const { route } = hit;
  if (route.name === 'start' && user) {
    return new URLSearchParams(search).get('create') === '1' ? '/home?create=1' : '/home';
  }
  if (route.auth && !user) {
    const demo = route.name === 'week' && new URLSearchParams(search).get('demo') === '1';
    return demo ? null : '/start';
  }
  return null;
}
