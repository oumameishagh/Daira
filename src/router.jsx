/* A tiny History API router: enough for Daira's nine routes, a few hundred bytes instead of a library. */
import { useEffect, useMemo, useSyncExternalStore } from 'react';

const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
if (typeof window !== 'undefined') window.addEventListener('popstate', emit);

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const snapshot = () => window.location.pathname + window.location.search;

export function navigate(to, { replace = false } = {}) {
  const url = new URL(to, window.location.href);
  const next = url.pathname + url.search + url.hash;
  if (next === window.location.pathname + window.location.search + window.location.hash) return;
  window.history[replace ? 'replaceState' : 'pushState'](null, '', next);
  if (!replace) window.scrollTo(0, 0);
  emit();
}

/* { path, search, query } for the current URL; re-renders on every navigation. */
export function useLocation() {
  const s = useSyncExternalStore(subscribe, snapshot, () => '/');
  return useMemo(() => {
    const i = s.indexOf('?');
    const path = i < 0 ? s : s.slice(0, i);
    const search = i < 0 ? '' : s.slice(i);
    return { path, search, query: new URLSearchParams(search) };
  }, [s]);
}

/* Same-origin <a href> clicks become client-side navigations, so links (tab bar, buttons with href)
   need no special component. New-tab clicks, downloads and target=_blank are left to the browser. */
export function useLinkInterception() {
  useEffect(() => {
    function onClick(e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      e.preventDefault();
      navigate(url.pathname + url.search + url.hash);
    }
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);
}
