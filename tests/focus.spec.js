/* Tryb skupienia (4.5, decyzja 2026-12-20): widać tylko gałąź węzła w centrum skupienia, stoi jak korzeń;
   przodkowie w ścieżce pod paskiem; stan widoku – nie w pliku. */
const { test, expect } = require('@playwright/test');
const { open, loadMap, expectNoOverlaps, boxes } = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

const MD =
  '# Projekt\n\n- Marketing\n  - Strona www\n    - Treści\n    - Grafika\n  - Ulotki\n- Finanse\n  - Budżet\n\n# Dom\n\n- Zakupy\n';
/** teksty węzłów widocznych na mapie (model i SVG) */
const shown = page =>
  page.evaluate(() => {
    const ids = [...document.querySelectorAll('#g .n:not(.leave)')].map(g =>
      Number(/** @type {SVGGElement} */ (g).dataset.id)
    );
    return { vis: vis().map(n => n.text), svg: ids.map(id => find(id)?.n.text).sort() };
  });
/** zaznacza węzeł o tekście `t` */
const pick = (page, t) => page.evaluate(t => go(/** @type {MapNode} */ (vis().find(n => n.text === t)).id), t);

test.describe('włączanie i wyłączanie', () => {
  test('f skupia: widać tylko gałąź, reszta pliku (też inne mapy) ukryta; plik bez zmian', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Strona www');
    await page.keyboard.press('f');
    const s = await shown(page);
    expect(s.vis).toEqual(['Strona www', 'Treści', 'Grafika']);
    expect(s.svg).toEqual(['Grafika', 'Strona www', 'Treści']);
    expect(await page.evaluate(() => serialize(root))).toBe(MD);
  });

  test('węzeł w skupieniu stoi jak korzeń: dzieci po obu stronach w układzie „obie”, bez nakładania', async ({
    page,
  }) => {
    await loadMap(page, '<!--layout:both-->\n# R\n\n- A\n  - B\n    - 1\n    - 2\n    - 3\n    - 4\n- C\n');
    await pick(page, 'B');
    await page.keyboard.press('f');
    const b = await boxes(page);
    const r = /** @type {any} */ (b.find(n => n.text === 'B'));
    const sides = b.filter(n => n.text !== 'B').map(n => (n.x > r.x ? 'P' : 'L'));
    expect(sides.sort()).toEqual(['L', 'L', 'P', 'P']);
    expectNoOverlaps(b);
  });

  test('f na węźle w centrum wyłącza; f na innym przenosi skupienie głębiej', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Marketing');
    await page.keyboard.press('f');
    expect((await shown(page)).vis).toEqual(['Marketing', 'Strona www', 'Treści', 'Grafika', 'Ulotki']);
    await pick(page, 'Strona www');
    await page.keyboard.press('f');
    expect((await shown(page)).vis).toEqual(['Strona www', 'Treści', 'Grafika']);
    await page.keyboard.press('f');
    expect(await page.evaluate(() => [fc, vis().length])).toEqual([0, 10]);
  });

  test('Ctrl+E i :focus działają jak f', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Finanse');
    await page.keyboard.press('Control+e');
    expect((await shown(page)).vis).toEqual(['Finanse', 'Budżet']);
    await page.keyboard.press('Control+e');
    expect(await page.evaluate(() => fc)).toBe(0);
    await page.evaluate(() => exec('focus'));
    expect((await shown(page)).vis).toEqual(['Finanse', 'Budżet']);
    await page.evaluate(() => exec('focus'));
    expect(await page.evaluate(() => fc)).toBe(0);
  });

  test('bez zaznaczenia – komunikat, skupienie się nie włącza', async ({ page }) => {
    await loadMap(page, MD);
    await page.evaluate(() => deselect());
    await page.keyboard.press('f');
    expect(await page.evaluate(() => fc)).toBe(0);
    await expect(page.locator('#info')).toContainText('zaznacz');
  });

  test('Esc wyłącza skupienie, zaznaczenie zostaje; najpierw filtr tagu', async ({ page }) => {
    await loadMap(page, '# R\n\n- A #x\n  - B\n- C\n');
    await pick(page, 'A #x');
    await page.keyboard.press('f');
    await page.evaluate(() => setTagF('x'));
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => [tagF, !!fc])).toEqual(['', true]);
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => [fc, S()?.n.text])).toEqual([0, 'A #x']);
  });

  test('wczytanie innego pliku wyłącza skupienie', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Marketing');
    await page.keyboard.press('f');
    await loadMap(page, '# Nowa\n\n- X\n');
    expect(await page.evaluate(() => [fc, vis().map(n => n.text)])).toEqual([0, ['Nowa', 'X']]);
  });
});

test.describe('drzewko', () => {
  test('drzewko pokazuje tę samą gałąź', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Marketing');
    await page.keyboard.press('f');
    await page.evaluate(() => setView('tree'));
    const t = await page.locator('#tree .trw').allTextContents();
    expect(t.map(s => s.trim())).toEqual(['Marketing', 'Strona www', 'Treści', 'Grafika', 'Ulotki']);
  });
});
