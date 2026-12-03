// „Tryb nocny” Brave / Chrome na Androidzie (Auto Dark Mode) przyciemnia strony; odtwarza go flaga Blinka
// forceDarkModeEnabled. Aplikacja ma oba motywy, więc przeglądarka nie może jej przemalowywać: ekran z trybem nocnym
// = ekran bez niego, piksel w piksel (zgłoszenie 2026-12-03: jasny motyw, kropki i „+” przy „pastelowe” w Brave;
// w ciemnym motywie znikały kropki i psuła się maska kółka „+”). Poprawka: `color-scheme: only …` w app.css.
const { test, expect, devices } = require('@playwright/test');
const { open, loadMap, MD } = require('./helpers');

const { defaultBrowserType, ...pixel } = devices['Pixel 7'];
test.use(pixel);

/** zrzuty mapy (z „+” przy „pastelowe”), widoku .md i panelu „Wygląd mapy” w motywie `theme` */
async function shots(page, theme) {
  await open(page);
  await page.evaluate(t => toggleTheme(t), theme);
  await loadMap(page, MD);
  await page.evaluate(() => {
    ST.fill = 'tint';
    go(vis().find(n => n.text === 'Dwa').id);
  });
  await expect(page.locator('#plus:not(.grow)')).toBeVisible();
  const out = { mapa: await page.screenshot({ scale: 'css' }) };
  await page.evaluate(() => toggleText());
  await expect(page.locator('#txt')).toBeVisible();
  out.md = await page.screenshot({ scale: 'css' });
  await page.evaluate(() => (toggleText(), toggleSide()));
  await expect(page.locator('#side')).toHaveClass(/open/);
  await page.waitForTimeout(300); // wysuwanie panelu (przejście CSS nie zależy od reducedMotion)
  out.side = await page.screenshot({ scale: 'css' });
  return out;
}

for (const theme of ['light', 'dark']) {
  test(`motyw ${theme === 'light' ? 'jasny' : 'ciemny'}: tryb nocny przeglądarki niczego nie zmienia`, async ({
    page,
    playwright,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'tryb nocny – Chromium (Brave, Chrome)');
    const forced = await playwright.chromium.launch({ args: ['--blink-settings=forceDarkModeEnabled=true'] });
    try {
      const ctx = await forced.newContext({ ...test.info().project.use, ...pixel, reducedMotion: 'reduce' });
      const a = await shots(page, theme),
        b = await shots(await ctx.newPage(), theme);
      for (const v of /** @type {const} */ (['mapa', 'md', 'side'])) {
        if (!a[v].equals(b[v])) {
          await test.info().attach(`${v}-bez`, { body: a[v], contentType: 'image/png' });
          await test.info().attach(`${v}-nocny`, { body: b[v], contentType: 'image/png' });
        }
        expect(a[v].equals(b[v]), `${v}: zrzut z trybem nocnym inny niż bez niego`).toBe(true);
      }
    } finally {
      await forced.close();
    }
  });
}
