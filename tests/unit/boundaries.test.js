import { existsSync, readFileSync } from 'node:fs';
import { dirname, extname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/* The entry chunk (ADR-006): everything src/main.jsx loads before the landing's first paint, followed
   through static imports only (a dynamic import() starts a chunk of its own). It must never reach the
   Firebase SDK or src/firebase/, and reaches src/app/ only at app/load.js, whose import() is the app. */
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const STATIC = /^\s*(?:import|export)\s+(?:[\w*${}\s,]+\s+from\s+)?['"]([^'"]+)['"]/gm;

function resolveImport(from, spec) {
  const base = resolve(dirname(from), spec.split('?')[0]); // './ar.json?section=landing': the file is ar.json
  for (const p of [base, base + '.js', base + '.jsx', base + '/index.js']) if (existsSync(p) && extname(p)) return p;
  throw new Error(`cannot resolve ${spec} from ${relative(root, from)}`);
}

function entryGraph(start) {
  const files = new Set();
  const packages = new Set();
  const queue = [start];
  while (queue.length) {
    const file = queue.pop();
    if (files.has(file)) continue;
    files.add(file);
    if (!/\.(js|jsx)$/.test(file)) continue; // CSS and JSON: nothing to follow
    for (const [, spec] of readFileSync(file, 'utf8').matchAll(STATIC)) {
      if (spec.startsWith('.')) queue.push(resolveImport(file, spec));
      else packages.add(spec);
    }
  }
  return { files: [...files].map((f) => relative(root, f)).sort(), packages: [...packages].sort() };
}

const { files, packages } = entryGraph(resolve(root, 'src/main.jsx'));

describe('the entry chunk', () => {
  it('holds the landing and the router', () => {
    expect(files).toEqual(expect.arrayContaining(['src/App.jsx', 'src/landing/Landing.jsx', 'src/router.jsx']));
  });

  it('never loads Firebase', () => {
    expect(packages.filter((p) => p === 'firebase' || p.startsWith('firebase/'))).toEqual([]);
    expect(files.filter((f) => f.startsWith('src/firebase/'))).toEqual([]);
  });

  it('reaches the app only through app/load.js', () => {
    expect(files.filter((f) => f.startsWith('src/app/'))).toEqual(['src/app/load.js']);
    expect(readFileSync(resolve(root, 'src/app/load.js'), 'utf8')).toMatch(/import\(['"]\.\/AppRoot\.jsx['"]\)/);
  });

  it('is read the way Vite reads it: every static import is found', () => {
    // A self-check of the import pattern above, on a file with every form the source uses.
    const sample = "import A from './a.js';\nimport { b,\n  c } from './b.js';\nimport './c.css';\nexport { d } from './d.js';\nconst e = () => import('./e.js');\n";
    expect([...sample.matchAll(STATIC)].map((m) => m[1])).toEqual(['./a.js', './b.js', './c.css', './d.js']);
  });
});
