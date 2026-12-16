import { eveningZone, test, expect } from './helpers.js';

const viewports = [320, 360, 390, 412, 768, 1024, 1440].map((width) => ({
  width, height: width === 320 ? 568 : width === 360 ? 640 : width <= 412 ? 844 : 900,
}));

async function checkWidths(page, label, cta) {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => document.fonts.ready);
    const { width, scrollWidth } = await page.evaluate(() => ({
      width: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(scrollWidth, `${label} at ${viewport.width}px`).toBeLessThanOrEqual(width);
    if (cta) {
      const box = await cta.boundingBox();
      expect(box.y + box.height, `${label} CTA at ${viewport.width}px`).toBeLessThan(viewport.height);
    }
  }
}

async function capture(page, info, file) {
  const path = info.outputPath(`${file}.jpg`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path, type: 'jpeg', quality: 88, animations: 'disabled' });
  await info.attach(file, { path, contentType: 'image/jpeg' });
}

for (const lang of ['en', 'fr', 'ar']) {
  test.describe(`${lang} layouts`, () => {
    test.use({ timezoneId: eveningZone(), reducedMotion: 'reduce' });
    test('public and signed-in routes fit the requested viewport widths', async ({ page }, info) => {
      await page.addInitScript((value) => localStorage.setItem('daira.lang', value), lang);
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      await expect(page.locator('.landing.is-static')).toBeVisible();
      await checkWidths(page, `${lang} landing`, page.locator('.hero-actions a').first());
      if (lang === 'en') await capture(page, info, 'after-landing');
      if (lang === 'ar') {
        await page.setViewportSize({ width: 390, height: 844 });
        await capture(page, info, 'after-landing-ar');
      }

      await page.locator('.hero-actions a').nth(1).click();
      await expect(page.locator('.demo-stage')).toBeVisible();
      await checkWidths(page, `${lang} demo`);
      if (lang === 'en') {
        await page.getByRole('button', { name: 'Create sample circle' }).click();
        await page.getByRole('button', { name: 'Add sample participants' }).click();
        await capture(page, info, 'after-demo');
      }
      await page.goto('/week?demo=1');
      await expect(page.locator('.week-days')).toBeVisible();
      await checkWidths(page, `${lang} sample week`);
      if (lang === 'en') await capture(page, info, 'after-week');

      await page.goto('/start');
      await expect(page.locator('.start input')).toBeFocused();
      await checkWidths(page, `${lang} start`);
      if (lang === 'ar') {
        await page.setViewportSize({ width: 390, height: 844 });
        await capture(page, info, 'after-start-ar');
      }
      await page.locator('.start input').fill(lang === 'ar' ? 'مريم' : 'Mariam');
      await page.locator('.start button[type="submit"]').click();
      await expect(page.locator('.goal-preview')).toBeVisible();
      await checkWidths(page, `${lang} goals`);
      await page.locator('.page-actions button').click();
      await expect(page.locator('.today-card')).toBeVisible();
      await checkWidths(page, `${lang} home`);
      if (lang === 'en') await capture(page, info, 'after-home');

      await page.locator('.app-top-nav a[href="/settings"]').click();
      await expect(page.locator('#settings-privacy')).toBeVisible();
      await checkWidths(page, `${lang} settings`);
      if (lang === 'fr') await capture(page, info, 'after-settings-fr');
      await page.locator('.settings-link[href="/how"]').click();
      await expect(page.locator('.how-points')).toBeVisible();
      await checkWidths(page, `${lang} help`);
      await page.locator('.app-top-nav a[href="/week"]').click();
      await expect(page.locator('.week-empty')).toBeVisible();
      await checkWidths(page, `${lang} empty week`);

      await page.setViewportSize({ width: 320, height: 568 });
      await page.locator('.app-bottom-nav a[href="/home"]').click();
      await page.locator('.focus-links button').first().click();
      await expect(page.locator('.sheet-form:visible input')).toBeFocused();
      await checkWidths(page, `${lang} circle creation`);
      await page.locator('.sheet-form:visible input').fill(lang === 'ar' ? 'دائرة المكتبة' : lang === 'fr' ? 'Cercle de la bibliothèque' : 'Library circle');
      await page.locator('.sheet-form:visible button[type="submit"]').click();
      await page.locator('.sheet-created button').last().click();
      await expect(page.locator('.living-orb')).toHaveCount(1);
      await checkWidths(page, `${lang} circle lobby`);
      await page.locator('.circle-cta button').click();
      await expect(page.getByRole('timer')).toHaveAttribute('dir', 'ltr');
      await checkWidths(page, `${lang} session`);
      if (lang === 'en') {
        await page.setViewportSize({ width: 390, height: 844 });
        await capture(page, info, 'after-session');
      }
      await page.locator('.session-end').click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.keyboard.press('Shift+Tab');
      await expect(page.getByRole('dialog').getByRole('button').last()).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(page.locator('.session-end')).toBeFocused();
    });
  });
}
