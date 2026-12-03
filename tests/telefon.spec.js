// Telefon „naprawdę”: emulacja urządzenia (Pixel 7 w Chromium – dotyk, mobilny UA, gęstość pikseli; Firefox z ekranem i UA Androida),
// zestawy „telefon” i „telefon-firefox” w playwright.config.js. Inne pliki sprawdzają telefon tylko wąskim oknem komputera.
// Tu: przepływy palcem od startu do zmiany na mapie i niezmienniki ekranu (nic nie wystaje, brak przewijania w bok).
const { test, expect } = require('@playwright/test');
const { open, loadMap, MD, box, texts, selText } = require('./helpers');

test.beforeEach(async ({ page }) => {
  await open(page);
  await loadMap(page, MD);
});

/** stuknięcie palcem, a bez emulacji dotyku (Firefox) – kliknięcie */
const press = async (page, loc) =>
  (await page.evaluate(() => navigator.maxTouchPoints > 0)) ? loc.tap() : loc.click();
const pressAt = async (page, x, y) =>
  (await page.evaluate(() => navigator.maxTouchPoints > 0)) ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);

/** każdy widoczny element z `sel` cały na ekranie; `onlyX` – w panelu przewijanym w pionie tylko szerokość */
async function expectOnScreen(page, sel, onlyX = false) {
  const out = await page.$$eval(
    sel,
    (els, onlyX) =>
      els
        .map(e => ({ e, r: e.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && r.height > 0)
        .filter(
          ({ r }) =>
            r.left < -0.5 || r.right > innerWidth + 0.5 || (!onlyX && (r.top < -0.5 || r.bottom > innerHeight + 0.5))
        )
        .map(({ e, r }) => `${e.id || e.dataset.pb || e.dataset.act || e.textContent}: ${JSON.stringify(r)}`),
    onlyX
  );
  expect(out, 'poza ekranem').toEqual([]);
}
const noSideScroll = page =>
  expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), {
      message: 'strona przewija się w bok',
    })
    .toBeLessThanOrEqual(0);

test('emulacja: mobilna przeglądarka z wąskim ekranem', async ({ page, browserName }) => {
  const env = await page.evaluate(() => ({ ua: navigator.userAgent, w: innerWidth, touch: navigator.maxTouchPoints }));
  expect(env.ua).toContain('Android');
  expect(env.w).toBeLessThanOrEqual(600);
  if (browserName === 'chromium') expect(env.touch).toBeGreaterThan(0);
});

test('start: górny i dolny pasek mieszczą się na ekranie, bez przewijania w bok', async ({ page }) => {
  await expect(page.locator('#pbar')).toBeVisible();
  await expect(page.locator('#bvt')).toBeVisible();
  await expectOnScreen(page, '#top button, #pbar button');
  await noSideScroll(page);
  const b = await page.locator('#pbar').boundingBox();
  expect(b.y + b.height).toBeGreaterThan(page.viewportSize().height - 40); // na dole ekranu
});

test('stuknięcie w węzeł zaznacza go, „+” dodaje dziecko, wpisany tekst trafia do mapy', async ({ page }) => {
  const b = await box(page, 'Dwa');
  await pressAt(page, b.cx, b.cy);
  await expect.poll(() => selText(page)).toBe('Dwa');
  await press(page, page.locator('#plus:visible'));
  await expect(page.locator('#ed')).toBeVisible();
  await page.keyboard.type('Nowy');
  await page.keyboard.press('Enter');
  await expect.poll(() => texts(page)).toContain('- Dwa\n  - Nowy\n');
  await noSideScroll(page);
});

test('„Więcej” na dolnym pasku: menu całe na ekranie', async ({ page }) => {
  await press(page, page.locator('#pbar [data-pb="menu"]'));
  await expect(page.locator('#menu')).toBeVisible();
  await expectOnScreen(page, '#menu, #menu button');
});

test('widok .md: przełącznik, pasek edycji na ekranie, zmiana tekstu wraca na mapę', async ({ page }) => {
  await press(page, page.locator('#bvt'));
  await expect(page.locator('#txt')).toBeVisible();
  await expect(page.locator('#mdBar')).toBeVisible();
  await expectOnScreen(page, '#mdBar button, #top button');
  await noSideScroll(page);
  await press(page, page.locator('#txt'));
  await page.keyboard.press('Control+End');
  await page.keyboard.type('- Cztery\n');
  await press(page, page.locator('#bvt'));
  await expect(page.locator('#txt')).toBeHidden();
  await expect.poll(() => texts(page)).toContain('- Cztery\n');
});

test('panel „Wygląd mapy” i szukanie mieszczą się na ekranie', async ({ page }) => {
  await press(page, page.locator('#pbar [data-pb="menu"]')); // na telefonie „Wygląd” jest w „Więcej”
  await press(page, page.locator('#menu [data-act="side"]'));
  await expect(page.locator('#side')).toHaveClass(/open/);
  await expectOnScreen(page, '#side button', true);
  await noSideScroll(page);
  await page.evaluate(() => toggleSide());
  await press(page, page.locator('#srBtn'));
  await expect(page.locator('#sr')).toBeVisible();
  await expectOnScreen(page, '#sr');
  await noSideScroll(page);
});
