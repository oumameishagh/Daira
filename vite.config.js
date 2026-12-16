import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/* `import ar from './ar.json?section=landing'` loads only that section of the JSON file.
   The landing and the app import different sections of the same src/i18n/*.json files, so each
   chunk carries only its own strings (a plain named import keeps the whole file in the shared chunk). */
function jsonSection() {
  const PREFIX = '\0json-section:';
  return {
    name: 'daira-json-section',
    enforce: 'pre',
    async resolveId(source, importer) {
      const m = source.match(/^(.*\.json)\?section=(\w+)$/);
      if (!m) return null;
      const resolved = await this.resolve(m[1], importer, { skipSelf: true });
      return resolved ? PREFIX + resolved.id + '?' + m[2] : null;
    },
    load(id) {
      if (!id.startsWith(PREFIX)) return null;
      const rest = id.slice(PREFIX.length);
      const q = rest.lastIndexOf('?');
      const file = rest.slice(0, q), section = rest.slice(q + 1);
      this.addWatchFile(file);
      const data = JSON.parse(readFileSync(file, 'utf8'))[section];
      if (!data) this.error(`No section "${section}" in ${file}`);
      return 'export default ' + JSON.stringify(data) + ';';
    },
    /* Dev server: the sections are virtual modules, so an edited JSON file does not reach them by itself.
       Drop the stale sections and reload the page. */
    handleHotUpdate({ file, server }) {
      if (!file.endsWith('.json')) return undefined;
      const stale = [...server.moduleGraph.idToModuleMap.entries()]
        .filter(([id]) => id.startsWith(PREFIX + file + '?'))
        .map(([, mod]) => mod);
      if (!stale.length) return undefined;
      stale.forEach((mod) => server.moduleGraph.invalidateModule(mod));
      server.ws.send({ type: 'full-reload' });
      return [];
    },
  };
}

/* index.html: the hero in the three languages, written into #root with the
   landing's own classes, so the first paint shows the text in its final place before any JavaScript runs.
   The inline style in index.html shows only the visitor's language, and only on "/". React replaces it. */
function prerenderHero() {
  const MARKER = '<!-- pre-hero -->';
  const esc = (str) => str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const icon = (size, path, flip = false) => `<svg class="dr-icon${flip ? ' dr-icon-flip' : ''}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  return {
    name: 'daira-prerender-hero',
    transformIndexHtml(html) {
      if (!html.includes(MARKER)) return html;
      const blocks = ['ar', 'fr', 'en'].map((lang) => {
        const file = new URL(`./src/i18n/${lang}.json`, import.meta.url);
        const t = JSON.parse(readFileSync(file, 'utf8')).landing;
        return `<div class="landing pre-hero" lang="${lang}"><main><section class="scene scene-1"><div class="scene-frame">`
          + `<div class="scene-text hero-copy"><span class="hero-kicker">${esc(t.hero_kicker)}</span><h1>${esc(t.h1)} <em>${esc(t.hero_accent)}</em></h1><p>${esc(t.hero_sub)}</p>`
          + `<div class="hero-actions"><a class="dr-btn dr-btn-primary" href="/start?create=1"><span>${esc(t.hero_cta)} ${icon(18, 'M5 12h14m-6 6l6-6-6-6', true)}</span></a>`
          + `<a class="dr-btn dr-btn-text" href="/demo">${icon(20, 'M7 4l13 8-13 8z')}<span>${esc(t.hero_demo)}</span></a></div></div>`
          + `<div class="hero-panel"><div class="hero-panel-head"><p>${esc(t.living_title)}</p><span>${esc(t.living_static)}</span></div><div class="hero-orbit"><div class="orbit-guides"></div></div>`
          + '<div class="hero-panel-foot"></div></div></div></section></main></div>';
      });
      return html.replace(MARKER, blocks.join(''));
    },
  };
}

/* dist/sw.js: the service worker in src/sw.js with this build filled in: an id that changes whenever a file
   changes (it names the cache) and the list of every JS and CSS file (to refresh, after an update, the chunks
   a visitor had cached). Written by hand, so no PWA plugin. */
function serviceWorker() {
  const MARKER = "const BUILD = { id: 'dev', assets: [] };";
  return {
    name: 'daira-service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      const assets = Object.keys(bundle).filter((f) => /^assets\/.+\.(js|css|woff2)$/.test(f)).sort().map((f) => '/' + f);
      const id = createHash('sha256').update(assets.join('\n')).digest('hex').slice(0, 10);
      const source = readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8');
      if (!source.includes(MARKER)) this.error('src/sw.js: the BUILD line was not found');
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: source.replace(MARKER, `const BUILD = ${JSON.stringify({ id, assets })};`) });
    },
  };
}

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig({
  plugins: [jsonSection(), react(), prerenderHero(), serviceWorker()],
  define: { __APP_VERSION__: JSON.stringify(version) }, // shown in the Settings footer
  build: {
    target: 'es2020',
    manifest: true, // dist/.vite/manifest.json: what `npm run budget` counts (not deployed: firebase.json ignores dot folders)
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            /* React gets its own chunk: the landing's 35 KB budget counts everything except React. */
            { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
});
