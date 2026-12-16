/* npm run budget (brief §1): the landing's JavaScript must stay within 35 KB gzipped, React excluded.
   Run it after a build (npm run build && npm run budget). It reads the build manifest (dist/.vite/manifest.json,
   which Firebase Hosting does not serve) and counts every chunk the page at / loads:
     - the entry chunk and everything it imports statically;
     - the lazy chunks the landing loads by itself: dynamic imports of modules under src/landing/ (the dots);
     - the service worker (dist/sw.js), registered once the page has loaded.
   Not counted: React's vendor chunk, and the app's chunks, which load only when the visitor opens the app.
   Sizes are gzip at the default level, in kB of 1000 bytes like Vite's build report (the stricter reading of
   "35 KB"). Exits 1 over budget. */
import { existsSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const LIMIT_KB = 35;
const EXCLUDED = new Set(['vendor-react']);
const dist = new URL('../dist/', import.meta.url);
const manifestFile = new URL('.vite/manifest.json', dist);

if (!existsSync(manifestFile)) {
  console.error('No build manifest at dist/.vite/manifest.json: run `npm run build` first.');
  process.exit(2);
}
const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
const entryKey = Object.keys(manifest).find((k) => manifest[k].isEntry && k.endsWith('index.html'));
if (!entryKey) {
  console.error('The manifest has no index.html entry.');
  process.exit(2);
}

const KB = 1000;
const kb = (n) => (n / KB).toFixed(2);
const rows = [], seen = new Set(), skipped = [];
function count(key, why) {
  const chunk = manifest[key];
  if (!chunk || seen.has(chunk.file)) return;
  seen.add(chunk.file);
  if (EXCLUDED.has(chunk.name)) { skipped.push(chunk.file); return; }
  const code = readFileSync(new URL(chunk.file, dist));
  rows.push({ file: chunk.file, why, raw: code.length, gz: gzipSync(code).length });
  for (const k of chunk.imports || []) count(k, why === 'entry' ? 'entry import' : why);
  for (const k of chunk.dynamicImports || []) if (k.startsWith('src/landing/')) count(k, 'lazy, landing');
}
count(entryKey, 'entry');
const sw = new URL('sw.js', dist);
if (existsSync(sw)) {
  const code = readFileSync(sw);
  rows.push({ file: 'sw.js', why: 'service worker, after load', raw: code.length, gz: gzipSync(code).length });
}

const total = rows.reduce((s, r) => s + r.gz, 0);
const width = Math.max(...rows.map((r) => r.file.length));
console.log(`JavaScript loaded on / (gzip):\n`);
for (const r of rows) console.log(`  ${r.file.padEnd(width)}  ${kb(r.raw).padStart(7)} kB  →  ${kb(r.gz).padStart(6)} kB gz   ${r.why}`);
console.log(`\n  ${'total'.padEnd(width)}  ${''.padStart(7)}       ${kb(total).padStart(6)} kB gz   limit ${LIMIT_KB} kB`);
if (skipped.length) console.log(`  not counted: ${skipped.join(', ')} (React)`);

if (total > LIMIT_KB * KB) {
  console.error(`\nOver budget by ${kb(total - LIMIT_KB * KB)} kB.`);
  process.exit(1);
}
console.log(`\nWithin budget, ${kb(LIMIT_KB * KB - total)} kB to spare.`);
