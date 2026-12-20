/* Tagi i filtrowanie (4.4, decyzja 2026-12-20): `#słowo` w tekście węzła, pigułka, filtr gałęzi. */
const { test, expect } = require('@playwright/test');
const { open, loadMap } = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

test.describe('rozpoznawanie tagów', () => {
  test('#słowo po spacji albo na początku; wielkość liter nie rozdziela', async ({ page }) => {
    const r = await page.evaluate(() =>
      ['#praca', 'Strona #praca', 'Raport #Praca #pilne', 'zażółć #gęślą_jaźń-2', 'a #praca #PRACA'].map(tagList)
    );
    expect(r).toEqual([['praca'], ['praca'], ['praca', 'pilne'], ['gęślą_jaźń-2'], ['praca']]);
  });

  test('bez litery to nie tag (#1, #2026); # w środku słowa też nie', async ({ page }) => {
    const r = await page.evaluate(() => ['zadanie #1', 'rok #2026', 'C#', 'a#b', '# ', '#', '#2026q4'].map(tagList));
    expect(r).toEqual([[], [], [], [], [], [], ['2026q4']]);
  });

  test('znaki przestankowe kończą tag', async ({ page }) => {
    expect(await page.evaluate(() => tagList('to #praca, a to #dom. (#pilne)'))).toEqual(['praca', 'dom']);
  });

  test('nie w adresie ani w linku', async ({ page }) => {
    const r = await page.evaluate(() =>
      [
        'https://example.com/#sekcja',
        'zobacz https://example.com/a #praca',
        '[strona #x](https://example.com/#y) #dom',
      ].map(tagList)
    );
    expect(r).toEqual([[], ['praca'], ['dom']]);
  });

  test('lista tagów z pliku: liczba węzłów, pisownia z pierwszego wystąpienia', async ({ page }) => {
    await loadMap(
      page,
      '# Projekt #Praca\n\n- Strona #praca #pilne\n  - Tekst #praca\n\n# Dom\n\n- Zakupy #pilne\n- C# i #1\n'
    );
    expect(await page.evaluate(() => [...tagCounts()])).toEqual([
      ['praca', { t: 'Praca', c: 3 }],
      ['pilne', { t: 'pilne', c: 2 }],
    ]);
  });

  test('tekst wyświetlany: tagi w znacznikach, nie w tekście linku', async ({ page }) => {
    const r = await page.evaluate(() =>
      [tagMark('Strona #praca i #1'), tagMark(linkScan('[a #x](https://e.com) #dom').s)].map(s =>
        s.replace(/[-]/g, '').replaceAll(TG_S, '<').replaceAll(TG_E, '>')
      )
    );
    expect(r).toEqual(['Strona <#praca> i #1', 'a #x <#dom>']);
  });

  test('strażnik formatu: plik z tagami zapisuje się bez zmian', async ({ page }) => {
    const md = '# Projekt #praca\n\n- Strona #Praca #pilne\n  - Tekst\n- C# i #1\n';
    await loadMap(page, md);
    expect(await page.evaluate(() => serialize(root))).toBe(md);
  });
});

const FMD = '# Projekt\n\n- Strona #Praca\n  - Tekst\n- Marketing\n  - Reklamy #praca\n  - Ulotki\n- Dom\n';
/** teksty węzłów przygaszonych na mapie, w kolejności z pliku */
const dimmed = page =>
  page.evaluate(() => {
    const D = new Set(
      [...document.querySelectorAll('#g .n.dim')].map(g => Number(/** @type {SVGGElement} */ (g).dataset.id))
    );
    return vis()
      .filter(n => D.has(n.id))
      .map(n => n.text);
  });

test.describe('filtr tagu', () => {
  test('przygasza węzły bez tagu w gałęzi; układ się nie zmienia; plik bez zmian', async ({ page }) => {
    const before = await loadMap(page, FMD);
    await page.evaluate(() => setTagF('#PRACA'));
    expect(await dimmed(page)).toEqual(['Projekt', 'Marketing', 'Ulotki', 'Dom']);
    expect(await page.locator('#g path.dim').count()).toBe(3); /* krawędzie do przygaszonych: Marketing, Ulotki, Dom */
    const after = await page.evaluate(() => vis().map(n => [n.x, n.y]));
    expect(after).toEqual(before.map(b => [b.x, b.y]));
    expect(await page.evaluate(() => serialize(root))).toBe(FMD);
    await expect(page.locator('#info')).toContainText('filtr: #praca');
  });

  test('pigułka pod paskiem: pisownia z pliku, ✕ wyłącza', async ({ page }) => {
    await loadMap(page, FMD);
    await expect(page.locator('#tagF')).toBeHidden();
    await page.evaluate(() => setTagF('praca'));
    await expect(page.locator('#tagF')).toBeVisible();
    await expect(page.locator('#tagFT')).toHaveText('#Praca');
    await page.evaluate(() => setView('md'));
    await expect(page.locator('#tagF')).toBeHidden();
    await page.evaluate(() => setView('map'));
    await expect(page.locator('#tagF')).toBeVisible();
    await page.locator('#tagFX').click();
    await expect(page.locator('#tagF')).toBeHidden();
    expect(await dimmed(page)).toEqual([]);
  });

  test('Esc wyłącza filtr, zaznaczenie zostaje; drugie Esc odznacza', async ({ page }) => {
    await loadMap(page, FMD);
    await page.evaluate(() => {
      go(vis()[1].id);
      setTagF('praca');
    });
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => [tagF, sel === vis()[1].id])).toEqual(['', true]);
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => sel)).toBe(0);
  });

  test('tag usunięty z pliku wyłącza filtr; nieznany tag – komunikat', async ({ page }) => {
    await loadMap(page, '# R\n\n- A #x\n- B\n');
    await page.evaluate(() => setTagF('x'));
    await page.evaluate(() => {
      snap();
      vis()[1].text = 'A';
      changed();
    });
    await expect(page.locator('#tagF')).toBeHidden();
    expect(await page.evaluate(() => tagF)).toBe('');
    await page.evaluate(() => setTagF('nie-ma'));
    await expect(page.locator('#info')).toContainText('brak tagu #nie-ma');
    await expect(page.locator('#tagF')).toBeHidden();
  });

  test('drzewko przygasza te same wiersze', async ({ page }) => {
    await loadMap(page, FMD);
    await page.evaluate(() => {
      setView('tree');
      setTagF('praca');
    });
    await expect(page.locator('#tree .trw.dim .tt')).toHaveText(['Projekt', 'Marketing', 'Ulotki', 'Dom']);
  });
});

test.describe('pigułka', () => {
  test('na mapie: tło pod tagiem, tekst za tagiem nie nachodzi, węzeł szerszy o odstępy', async ({ page }) => {
    await loadMap(page, '# R\n\n- Strona #praca dla klienta\n- Strona praca dla klienta\n');
    const r = await page.evaluate(() => {
      const [a, b] = vis().slice(1);
      const g = /** @type {Element} */ (document.querySelector(`#g .n[data-id="${a.id}"]`));
      const box = (/** @type {string} */ q) => /** @type {Element} */ (g.querySelector(q)).getBoundingClientRect();
      const pill = box('rect.tgp'),
        tag = box('tspan.tag'),
        after = box('tspan.tag + tspan');
      return {
        shown: a.lines.map(unmark),
        dw: Math.round(a.w - b.w - tw('#') - 2 * TP),
        inside: tag.left >= pill.left && tag.right <= pill.right + 0.5,
        gapL: Math.round(tag.left - pill.left),
        clear: after.left >= pill.right - 0.5,
        frame: /** @type {Element} */ (g.querySelector('rect')).classList.contains('tgp'),
      };
    });
    expect(r.shown).toEqual(['Strona #praca dla klienta']);
    expect(Math.abs(r.dw)).toBeLessThanOrEqual(1);
    expect(r.inside).toBe(true);
    expect(r.gapL).toBeGreaterThanOrEqual(3);
    expect(r.clear).toBe(true);
    expect(r.frame).toBe(false);
  });

  test('w eksporcie SVG pigułka zostaje', async ({ page }) => {
    await loadMap(page, '# R\n\n- Strona #praca\n');
    const s = await page.evaluate(async () => (await exportSvg()).s);
    expect(s).toContain('class="tgp"');
    expect(s).toContain('#praca');
  });

  test('w drzewku: pigułka w wierszu, szukanie wyróżnia litery tagu', async ({ page }) => {
    await loadMap(page, '# R\n\n- Strona #praca dla klienta\n');
    await page.evaluate(() => setView('tree'));
    const row = page.locator('#tree .trw .tt').nth(1);
    await expect(row).toHaveText('Strona #praca dla klienta');
    await expect(row.locator('.trg')).toHaveText('#praca');
    await page.evaluate(() => treeFilter('praca dla'));
    await expect(page.locator('#tree .trw .tt mark').first()).toBeVisible();
    await expect(page.locator('#tree .trw .tt').nth(1)).toHaveText('Strona #praca dla klienta');
  });
});
