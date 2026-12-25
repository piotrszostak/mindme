// 8.0 Lista „Rozszerzenia” (decyzja 2026-12-25): domyślnie wyłączone; wyłączone nie widać w menu ani w palecie,
// wybór pamięta przeglądarka (`mm.ext`), plik mapy bez zmian.
const { test, expect } = require('@playwright/test');
const { open, loadMap, texts, act, menu } = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

const stored = page => page.evaluate(() => localStorage.getItem('mm.ext'));
const openExt = async page => {
  await page.click('#bm');
  await act(page, 'ext').click();
};
const palNames = async (page, q) => {
  await page.keyboard.press('Control+k');
  await page.locator('#sr').fill(q);
  const n = await page.$$eval('#srL .pi .pt', s => s.map(x => x.textContent));
  await page.keyboard.press('Escape');
  return n;
};

test('na początku wyłączone: „Sprawdź mapę” nie ma w menu ☰ ani w palecie', async ({ page }) => {
  await page.click('#bm');
  await expect(act(page, 'ext')).toBeVisible();
  await expect(act(page, 'lint')).toHaveCount(0);
  await page.keyboard.press('Escape');
  expect(await palNames(page, 'sprawdź mapę')).not.toContain('Sprawdź mapę');
  expect(await stored(page)).toBe(null);
});

test('przełącznik włącza od razu, lista zostaje otwarta; po przeładowaniu dalej włączone; drugi raz wyłącza', async ({
  page,
}) => {
  await loadMap(page, '# Mapa\n- A\n- a\n');
  const before = await texts(page);
  await openExt(page);
  const sw = act(page, 'ext-lint');
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  await expect(sw.locator('kbd')).toHaveText('wyłączone');
  await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await expect(sw.locator('kbd')).toHaveText('włączone');
  expect(await stored(page)).toBe('lint');
  await page.keyboard.press('Escape');
  await expect(menu(page)).toBeHidden();
  expect(await palNames(page, 'sprawdź mapę')).toContain('Sprawdź mapę');

  await open(page);
  await loadMap(page, '# Mapa\n- A\n- a\n'); // autozapis jest opóźniony – mapa sprzed przeładowania mogła nie zdążyć
  await page.click('#bm');
  await act(page, 'lint').click();
  await expect(page.locator('#srT')).toHaveText('Sprawdzanie mapy (1)');
  await page.keyboard.press('Escape');
  expect(await texts(page)).toBe(before);

  await openExt(page);
  await act(page, 'ext-lint').click();
  expect(await stored(page)).toBe(null);
  await page.keyboard.press('Escape');
  expect(await palNames(page, 'sprawdź mapę')).not.toContain('Sprawdź mapę');
});

test('klawiatura: :ext otwiera listę, Enter przełącza i zostawia fokus, Esc zamyka', async ({ page }) => {
  await page.keyboard.press(':');
  await page.keyboard.type('ext');
  await page.keyboard.press('Enter');
  const sw = act(page, 'ext-lint');
  await expect(sw).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await expect(sw).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu(page)).toBeHidden();
});

test(':lint przy wyłączonym: podpowiedź, gdzie włączyć; nie trafia do ostatnio użytych', async ({ page }) => {
  await loadMap(page, '# Mapa\n- A\n- a\n');
  await page.keyboard.press(':');
  await page.keyboard.type('lint');
  await page.keyboard.press('Enter');
  await expect(page.locator('#info')).toHaveText('„Sprawdź mapę” jest wyłączone – włącz w ☰ › Rozszerzenia');
  await expect(page.locator('#srRes')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('mm.cmd'))).toBe(null);
});

test('ostatnio użyte: po wyłączeniu rozszerzenia jego czynność znika z listy', async ({ page }) => {
  await loadMap(page, '# Mapa\n- A\n- a\n');
  await page.evaluate(() => extToggle('lint'));
  await page.keyboard.press(':');
  await page.keyboard.type('lint');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  expect(await palNames(page, '')).toContain('Sprawdź mapę');
  await page.evaluate(() => extToggle('lint'));
  expect(await palNames(page, '')).not.toContain('Sprawdź mapę');
});

test('nieznane nazwy w mm.ext (z nowszej wersji) zostają po przełączeniu', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('mm.ext', 'przyszle,lint'));
  await page.reload();
  expect(await page.evaluate(() => extOn('lint'))).toBe(true);
  await page.evaluate(() => extToggle('lint'));
  expect(await stored(page)).toBe('przyszle');
  await page.evaluate(() => extToggle('lint'));
  expect(await stored(page)).toBe('przyszle,lint');
});

test('lista ma oba rozszerzenia: „Sprawdź mapę” i „Szablony map”', async ({ page }) => {
  await openExt(page);
  await expect(act(page, 'ext-lint')).toBeVisible();
  await expect(act(page, 'ext-tpl')).toContainText('Szablony map');
  await act(page, 'ext-tpl').click();
  expect(await stored(page)).toBe('tpl');
});

test('przełączenie nie wchodzi do cofania', async ({ page }) => {
  await loadMap(page, '# Mapa\n- A\n');
  const n = await page.evaluate(() => {
    const a = undoS.length;
    extToggle('lint');
    return undoS.length - a;
  });
  expect(n).toBe(0);
});
