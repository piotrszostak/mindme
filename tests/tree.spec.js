// Widok drzewa (3.6): mapa jako wcięta lista na cały ekran (www/js/tree.js).
const { test, expect } = require('@playwright/test');
const { open, loadMap, MD, texts } = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

const rows = page => page.locator('#tree .trw');
const row = (page, text) =>
  page.locator('#tree .trw', { has: page.locator('.tt', { hasText: new RegExp(`^${text}$`) }) });

test.describe('wejście i wyjście', () => {
  test('przycisk „Drzewko” pokazuje listę zamiast mapy, „Mapa” wraca; zaznaczenie zostaje', async ({ page }) => {
    await loadMap(page, MD);
    await page.evaluate(() => go(find(root.children[0].children[1].id).n.id));
    await page.locator('#btr').click();
    await expect(page.locator('#tree')).toBeVisible();
    await expect(page.locator('#sv')).toBeHidden();
    await expect(page.locator('#btr')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#bv')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#bp')).toBeDisabled(); // „Aa” wyszarzone
    await expect(rows(page)).toHaveCount(6);
    await expect(row(page, 'Dwa')).toHaveClass(/sel/);
    await page.locator('#bv').click();
    await expect(page.locator('#tree')).toBeHidden();
    await expect(page.locator('#sv')).toBeVisible();
    expect(await page.evaluate(() => [trv, S().n.text])).toEqual([false, 'Dwa']);
  });

  test('Ctrl+Shift+O i gt przełączają, Esc wraca do mapy; komenda :tree', async ({ page }) => {
    await loadMap(page, MD);
    await page.keyboard.press('Control+Shift+O');
    expect(await page.evaluate(() => trv)).toBe(true);
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => trv)).toBe(false);
    await page.keyboard.press('g');
    await page.keyboard.press('t');
    expect(await page.evaluate(() => trv)).toBe(true);
    await page.keyboard.press('g');
    await page.keyboard.press('t');
    expect(await page.evaluate(() => trv)).toBe(false);
    await page.evaluate(() => exec('tree'));
    expect(await page.evaluate(() => trv)).toBe(true);
  });

  test('z .md prosto do drzewka i z drzewka do .md', async ({ page }) => {
    await loadMap(page, MD);
    await page.locator('#bt').click();
    await page.locator('#btr').click();
    expect(await page.evaluate(() => [tv, trv])).toEqual([false, true]);
    await page.locator('#bt').click();
    expect(await page.evaluate(() => [tv, trv])).toEqual([true, false]);
    await expect(page.locator('#tree')).toBeHidden();
  });

  test('panel wyglądu chowa się na czas drzewka i wraca z mapą', async ({ page }) => {
    await loadMap(page, MD);
    await page.locator('#bp').click();
    await expect(page.locator('#side')).toHaveClass(/open/);
    await page.locator('#btr').click();
    await expect(page.locator('#side')).not.toHaveClass(/open/);
    await page.locator('#bv').click();
    await expect(page.locator('#side')).toHaveClass(/open/);
  });
});

test.describe('lista', () => {
  test('wcięcie, kolory gałęzi jak na mapie, liczba węzłów, „+N” przy zwiniętym', async ({ page }) => {
    await loadMap(page, '# Środek\n- Jeden\n  - 1a\n  - 1b<!--c-->\n    - x\n    - y\n- Dwa\n');
    await page.locator('#btr').click();
    await expect(page.locator('#tree .th')).toHaveText('7 węzłów');
    await expect(rows(page)).toHaveCount(5); // x i y schowane w zwiniętym 1b
    const lv = await rows(page).evaluateAll(rs => rs.map(r => [r.textContent, r.getAttribute('aria-level')]));
    expect(lv).toEqual([
      ['Środek', '1'],
      ['Jeden', '2'],
      ['1a', '3'],
      ['1b+2', '3'],
      ['Dwa', '2'],
    ]);
    await expect(row(page, '1b')).toHaveAttribute('aria-expanded', 'false');
    await expect(row(page, 'Jeden')).toHaveAttribute('aria-expanded', 'true');
    // kropka w kolorze gałęzi z mapy (dzieci korzenia – kolejne kolory palety)
    const dot = t =>
      row(page, t)
        .locator('.td')
        .evaluate(e => getComputedStyle(e).backgroundColor);
    const col = await page.evaluate(() => [COL[0], COL[1]]);
    const rgb = c =>
      page.evaluate(c => {
        const e = document.createElement('i');
        e.style.color = c;
        document.body.appendChild(e);
        const v = getComputedStyle(e).color;
        e.remove();
        return v;
      }, c);
    expect(await dot('Jeden')).toBe(await rgb(col[0]));
    expect(await dot('1a')).toBe(await rgb(col[0]));
    expect(await dot('Dwa')).toBe(await rgb(col[1]));
  });

  test('wiele map: każdy korzeń na najwyższym poziomie; tekst wielolinijkowy w jednym wierszu', async ({ page }) => {
    await loadMap(page, '# A\n- a1\n  druga linia\n# B\n- b1\n');
    await page.locator('#btr').click();
    await expect(page.locator('#tree .trw.top')).toHaveCount(2);
    await expect(row(page, 'a1\ndruga linia')).toHaveCount(1);
    await expect(page.locator('#tree .th')).toHaveText('4 węzły');
  });

  test('zmiana modelu (np. Enter – nowy brat) od razu widoczna w drzewku', async ({ page }) => {
    await loadMap(page, MD);
    await page.evaluate(() => go(root.children[0].children[2].id));
    await page.locator('#btr').click();
    await page.evaluate(() => {
      snap();
      S().p.children.push(mk('Cztery'));
      changed();
    });
    await expect(row(page, 'Cztery')).toHaveCount(1);
    await page.keyboard.press('Control+z');
    await expect(row(page, 'Cztery')).toHaveCount(0);
    expect(await texts(page)).not.toContain('Cztery');
  });
});
