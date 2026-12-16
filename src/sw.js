/* Daira's service worker, written by hand (no Workbox). This is a plain worker script, not a module of the
   app: the `serviceWorker()` plugin in vite.config.js copies it to dist/sw.js and fills in BUILD below. The
   page registers it after load, in production builds only (src/pwa.js).

   - Pages (navigations): network first, so a deploy shows at once. When the network fails, or is slower
     than NAV_TIMEOUT, the saved index.html answers instead and the app starts from the cache.
   - Hashed files under /assets/: cache first. A new build gives them new names, so a hit is never stale.
   - Google Fonts (the CSS and the font files): stale-while-revalidate.
   - Anything else (Firestore, Auth, the emulators, other sites, every non-GET) is left to the network.

   One cache per build ("daira-<id>": index.html and its /assets/ files) plus "daira-fonts". A new build's
   worker waits until no page of the old build is open, then deletes the old build's cache. */

const BUILD = { id: 'dev', assets: [] }; // filled in at build time: { id, every JS and CSS file of the build }
const PREFIX = 'daira-';
const CACHE = PREFIX + BUILD.id;
const FONTS = PREFIX + 'fonts';
const SHELL = '/index.html';
const NAV_TIMEOUT = 3000;
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
/* A saved file answers its URL whatever the Vary header says (vite preview sends "Vary: Origin", and a
   script's request carries headers the saved one did not): hashed files and font URLs never change. */
const ANY = { ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(precache());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX) && key !== CACHE && key !== FONTS) await caches.delete(key);
    }
    // The page request starts while the worker is still waking up, instead of after.
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // /__/ is Firebase Hosting's reserved path (auth handlers, init.json): never answered with the app.
    if (req.mode === 'navigate' && !url.pathname.startsWith('/__/')) event.respondWith(page(event));
    else if (url.pathname.startsWith('/assets/')) event.respondWith(cacheFirst(event));
  } else if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(staleWhileRevalidate(event));
  }
});

/* Messages from the page (src/pwa.js):
   - "warm": the /assets/ files it loaded before the worker existed (first visit only). They come out of the
     browser's HTTP cache, so nothing is downloaded twice.
   - "install": the visitor installed the app, so the whole build is cached and its first start works offline,
     even for a visitor who had only seen the landing. */
self.addEventListener('message', (event) => {
  const msg = event.data || {};
  let paths = null;
  if (msg.type === 'install') paths = BUILD.assets;
  else if (msg.type === 'warm' && Array.isArray(msg.urls)) {
    paths = msg.urls
      .map((u) => new URL(u, location.origin))
      .filter((u) => u.origin === location.origin && u.pathname.startsWith('/assets/'))
      .map((u) => u.pathname);
  }
  if (!paths) return;
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all(
    paths.map((p) => cache.match(p, ANY).then((hit) => hit || cache.add(p))),
  )).catch(() => {}));
});

/* index.html and the files it loads straight away, so the next visit starts without the network. After an
   update, also the new build of every chunk the old cache held (the app, the dot engine): what worked
   offline before still does, and a chunk this visitor never used is still never downloaded. */
async function precache() {
  const cache = await caches.open(CACHE);
  const res = await fetch(SHELL, { cache: 'reload' });
  if (!res.ok) throw new Error(`index.html: ${res.status}`);
  const html = await res.clone().text();
  await cache.put(SHELL, res);
  const paths = new Set(await usedBefore());
  for (const m of html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) paths.add(m[1]);
  await cache.addAll([...paths]);
}

async function usedBefore() {
  const names = new Set();
  for (const key of await caches.keys()) {
    if (!key.startsWith(PREFIX) || key === CACHE || key === FONTS) continue;
    for (const req of await (await caches.open(key)).keys()) names.add(chunkName(new URL(req.url).pathname));
  }
  return BUILD.assets.filter((path) => names.has(chunkName(path)));
}

// "/assets/AppRoot-NovrwEw9.js" → "/assets/AppRoot.js": Vite names files [name]-[8-character hash][ext].
const chunkName = (path) => path.replace(/-[\w-]{8}(\.\w+)$/, '$1');

function page(event) {
  const network = Promise.resolve(event.preloadResponse).then((res) => res || fetch(event.request));
  // Every good page response becomes the saved index.html (copied before the page reads it).
  event.waitUntil(network.then((res) => {
    if (!res.ok || !isHtml(res)) return undefined;
    const copy = res.clone();
    return caches.open(CACHE).then((cache) => cache.put(SHELL, copy));
  }).catch(() => {}));
  return (async () => {
    try {
      const res = await Promise.race([network, new Promise((resolve) => setTimeout(resolve, NAV_TIMEOUT))]);
      if (res) return res;
    } catch { /* offline: answer from the cache */ }
    const saved = await (await caches.open(CACHE)).match(SHELL);
    return saved || network; // nothing saved yet: wait for the network after all
  })();
}

const isHtml = (res) => (res.headers.get('content-type') || '').startsWith('text/html');

async function cacheFirst(event) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(event.request, ANY);
  if (hit) return hit;
  const res = await fetch(event.request);
  // Firebase Hosting answers a file that no longer exists with index.html: never keep that as a script.
  if (res.ok && !isHtml(res)) event.waitUntil(cache.put(event.request, res.clone()));
  return res;
}

async function staleWhileRevalidate(event) {
  const cache = await caches.open(FONTS);
  const hit = await cache.match(event.request, ANY);
  const fresh = fetch(event.request).then((res) => {
    // The stylesheet is fetched without CORS, so its response is opaque (status 0): kept as well.
    if (res.ok || res.type === 'opaque') event.waitUntil(cache.put(event.request, res.clone()));
    return res;
  });
  if (!hit) return fresh;
  event.waitUntil(fresh.catch(() => {}));
  return hit;
}
