/* Notatki do węzła (4.1, decyzja 2026-12-12): ikona na mapie, pole notatki, skróty, menu, drzewko, szukanie. */
const { test, expect } = require('@playwright/test');
const { open, loadMap, texts } = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

const MD = '# R\n\n- Zakupy\n  > mleko, chleb\n- Bez notatki\n';
/** id węzła o tekście `t` */
const idOf = (page, t) => page.evaluate(x => vis().find(n => n.text === x)?.id, t);

test.describe('ikona na mapie', () => {
  test('węzeł z notatką ma 📝 na końcu tekstu, bez notatki – nie; węzeł jest szerszy o ikonę', async ({ page }) => {
    await loadMap(page, MD);
    const id = await idOf(page, 'Zakupy');
    await expect(page.locator(`#g .n[data-id="${id}"] .nt`)).toHaveText('📝');
    await expect(page.locator('#g .nt')).toHaveCount(1);
    const w = await page.evaluate(() => {
      const n = vis().find(n => n.text === 'Zakupy'),
        a = n.w;
      delete n.note;
      return [a, fit(n).w];
    });
    expect(w[0]).toBeGreaterThan(w[1]);
  });

  test('zwinięta gałąź z notatką: ikona przed „…”', async ({ page }) => {
    await loadMap(page, '# R\n\n- a <!--c-->\n  > n\n  - b\n');
    expect(
      await page.evaluate(() =>
        vis()
          .find(n => n.text === 'a')
          ?.lines.join(' ')
      )
    ).toBe('a 📝 …');
  });

  test('pusta notatka (same `>`) nie daje ikony', async ({ page }) => {
    await loadMap(page, '# R\n\n- a\n  >\n');
    await expect(page.locator('#g .nt')).toHaveCount(0);
  });

  test('tekst kończący się 📝 bez notatki nie jest ikoną notatki', async ({ page }) => {
    await loadMap(page, '# R\n\n- pisz 📝\n');
    await expect(page.locator('#g .nt')).toHaveCount(0);
  });

  test('eksport SVG: sama ikona, bez treści notatki', async ({ page }) => {
    await loadMap(page, MD);
    const s = await page.evaluate(async () => (await exportSvg()).s);
    expect(s).toContain('📝');
    expect(s).not.toContain('mleko');
  });

  test('zapis mapy bez zmian zostawia notatkę w pliku', async ({ page }) => {
    await loadMap(page, MD);
    expect(await texts(page)).toBe(MD);
  });
});
