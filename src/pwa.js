/* The service worker (src/sw.js): production builds only, registered once the page has loaded so it never
   competes with the first paint. Without it the site works the same, only without the offline cache. */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const start = () => {
    const firstVisit = !navigator.serviceWorker.controller;
    navigator.serviceWorker.register('/sw.js').then(() => {
      if (!firstVisit) return;
      // This page loaded before the worker existed: hand it the files already loaded, to cache them too,
      // and those still loading (the app chunk can still be on its way) as they arrive.
      navigator.serviceWorker.ready.then((reg) => {
        const own = location.origin + '/assets/';
        const send = (entries) => {
          const urls = entries.map((e) => e.name).filter((u) => u.startsWith(own));
          if (urls.length && reg.active) reg.active.postMessage({ type: 'warm', urls });
        };
        send(performance.getEntriesByType('resource'));
        new PerformanceObserver((list) => send(list.getEntries())).observe({ type: 'resource' });
      });
    }).catch(() => {});
  };
  // Installing the app asks for all of it: the worker caches the whole build (see src/sw.js).
  window.addEventListener('appinstalled', () => {
    navigator.serviceWorker.ready.then((reg) => reg.active && reg.active.postMessage({ type: 'install' }));
  });
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
