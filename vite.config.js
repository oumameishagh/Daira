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

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig({
  plugins: [jsonSection(), react()],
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
