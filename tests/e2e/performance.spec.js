/* Largest Contentful Paint of the landing under DevTools' "Fast 3G" (562.5 ms latency, 1.44 Mbps down,
   675 kbps up), with the CPU slowed 4× for the phones: under 2.5 s, and the layout does not jump. */
import { test, expect, track } from './helpers.js';

const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };
const CASES = [
  ['desktop', { viewport: { width: 1280, height: 800 } }, 1],
  ['phone', PHONE, 4],
  ['phone, reduced motion', { ...PHONE, reducedMotion: 'reduce' }, 4],
];

for (const [label, options, cpu] of CASES) {
  test(`LCP under Fast 3G below 2.5 s: ${label}`, async ({ browser, errors }) => {
    const ctx = await browser.newContext({ baseURL: test.info().project.use.baseURL, ...options });
    const page = await ctx.newPage();
    track(page, errors);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 562.5, downloadThroughput: 180_000, uploadThroughput: 84_375 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
    await page.addInitScript(() => {
      window.__lcp = 0;
      window.__cls = 0;
      new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__lcp = e.startTime; })
        .observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; })
        .observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto('/', { waitUntil: 'load', timeout: 60_000 });
    await page.waitForTimeout(3000);
    const { lcp, cls } = await page.evaluate(() => ({ lcp: window.__lcp, cls: window.__cls }));
    test.info().annotations.push({ type: 'LCP', description: `${Math.round(lcp)} ms, CLS ${cls.toFixed(3)}` });
    expect(lcp).toBeGreaterThan(0);
    expect(lcp).toBeLessThan(2500);
    expect(cls).toBeLessThan(0.1);
    await ctx.close();
  });
}
