/* End-to-end tests (npm run test:e2e): the acceptance checklist of the brief (§27) in a real browser, against a
   production build served by `vite preview` and the Firebase emulators. Both are started here and stopped
   after; emulators that are already running (npm run emulators) are used as they are.

   The build goes to tests/e2e/.artifacts/dist, never to dist/: it always talks to the emulators, so it must
   never be the one that gets deployed. */
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium, defineConfig } from '@playwright/test';

const PORT = 4300;
const OUT = 'tests/e2e/.artifacts';

/* Chromium: CHROME_PATH if set, else Playwright's own (npx playwright install chromium), else any Chromium
   already in Playwright's cache, else the system one. */
function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  if (existsSync(chromium.executablePath())) return undefined;
  const cache = join(homedir(), '.cache', 'ms-playwright');
  const cached = existsSync(cache)
    ? readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()
      .map((d) => join(cache, d, 'chrome-linux64', 'chrome')).find((f) => existsSync(f))
    : undefined;
  if (cached) return cached;
  return existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined;
}

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: `${OUT}/results`,
  /* One at a time: the two-phone session test measures seconds, and a software-rendered WebGL page is heavy. */
  workers: 1,
  fullyParallel: false,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'en-US',
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
    launchOptions: { executablePath: chromePath(), args: ['--enable-unsafe-swiftshader'] },
  },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: [
    {
      name: 'Emulators',
      command: 'npx firebase emulators:start --only auth,firestore --project demo-daira',
      url: 'http://127.0.0.1:8080/',
      reuseExistingServer: true,
      timeout: 120_000,
      gracefulShutdown: { signal: 'SIGINT', timeout: 15_000 },
    },
    {
      name: 'Preview',
      command: `npx vite build --outDir ${OUT}/dist --emptyOutDir && npx vite preview --outDir ${OUT}/dist --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}/`,
      env: { VITE_USE_EMULATOR: 'true' },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
