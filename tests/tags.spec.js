/* Tagi i filtrowanie (4.4, decyzja 2026-12-20): `#słowo` w tekście węzła, pigułka, filtr gałęzi. */
const { test, expect } = require('@playwright/test');
const { open, loadMap } = require('./helpers');

/* rozszerzenie (8.0), domyślnie wyłączone; włączanie i wyłączanie – ext.spec.js */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mm.ext', 'tags'));
  await open(page);
});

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

/** zaznacza węzeł o tekście `t` */
const pick = (page, t) => page.evaluate(x => go(vis().find(n => n.text === x).id), t);
const IMD = '# R\n\n- Strona #praca\n  - Tekst\n- Dwa tagi #pilne #Dom\n- Bez tagu\n- Dom #dom\n';

test.describe('włączanie filtra', () => {
  test('Ctrl+Shift+F i # przy jednym tagu – filtr; drugi raz – wyłącza; Ctrl+F dalej szuka', async ({ page }) => {
    await loadMap(page, IMD);
    await pick(page, 'Strona #praca');
    await page.keyboard.press('Control+Shift+F');
    expect(await page.evaluate(() => tagF)).toBe('praca');
    await expect(page.locator('#sr')).not.toBeFocused();
    await page.keyboard.press('Control+Shift+F');
    expect(await page.evaluate(() => tagF)).toBe('');
    await page.keyboard.press('#');
    expect(await page.evaluate(() => tagF)).toBe('praca');
    await page.keyboard.press('#');
    expect(await page.evaluate(() => tagF)).toBe('');
    await page.keyboard.press('Control+f');
    await expect(page.locator('#sr')).toBeFocused();
  });

  test('kilka tagów – lista do wyboru (pisownia z pliku)', async ({ page }) => {
    await loadMap(page, IMD);
    await pick(page, 'Dwa tagi #pilne #Dom');
    await page.keyboard.press('Control+Shift+F');
    await expect(page.locator('#menu [data-act="tagf-pilne"]')).toHaveText(/#pilne/);
    await expect(page.locator('#menu [data-act="tagf-dom"]')).toHaveText(/#Dom/);
    await page.locator('#menu [data-act="tagf-dom"]').click();
    expect(await page.evaluate(() => tagF)).toBe('dom');
    expect(await dimmed(page)).toEqual(['R', 'Strona #praca', 'Tekst', 'Bez tagu']);
  });

  test('węzeł bez tagu – paleta z tagami z pliku i liczbą węzłów; litery zawężają', async ({ page }) => {
    await loadMap(page, IMD);
    await pick(page, 'Bez tagu');
    await page.keyboard.press('Control+Shift+F');
    await expect(page.locator('#sr')).toHaveValue(':tag ');
    const rows = () =>
      page.$$eval('#srL .pi', r =>
        r.map(x => [x.querySelector('.pt').textContent, x.querySelector('.ps')?.textContent])
      );
    await expect.poll(rows).toEqual([
      ['#Dom', '2 węzły'],
      ['#praca', '1 węzeł'],
      ['#pilne', '1 węzeł'],
    ]);
    await page.keyboard.type('pi');
    await expect.poll(rows).toEqual([['#pilne', '1 węzeł']]);
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => tagF)).toBe('pilne');
  });

  test(':tag nazwa włącza, :tag wyłącza', async ({ page }) => {
    await loadMap(page, IMD);
    await page.evaluate(() => exec('tag #Praca'));
    expect(await page.evaluate(() => tagF)).toBe('praca');
    await page.evaluate(() => exec('tag'));
    expect(await page.evaluate(() => tagF)).toBe('');
  });

  test('zwykły klik w pigułkę zaznacza; Ctrl+klik filtruje, ten sam drugi raz wyłącza', async ({ page }) => {
    await loadMap(page, IMD);
    await page.evaluate(() => deselect());
    const p = await page.evaluate(() => {
      const id = vis().find(n => n.text === 'Strona #praca').id,
        r = document.querySelector(`#g .n[data-id="${id}"] .tgp`).getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await page.mouse.click(p.x, p.y);
    expect(await page.evaluate(() => [S()?.n.text, tagF])).toEqual(['Strona #praca', '']);
    await page.keyboard.down('Control');
    await page.mouse.click(p.x, p.y);
    expect(await page.evaluate(() => tagF)).toBe('praca');
    await page.waitForTimeout(500); /* drugie kliknięcie nie jest dwuklikiem */
    await page.mouse.click(p.x, p.y);
    await page.keyboard.up('Control');
    expect(await page.evaluate(() => tagF)).toBe('');
  });

  test('menu podręczne: „Filtruj tag” przy węźle z tagiem, „Wyłącz filtr” przy włączonym', async ({ page }) => {
    await loadMap(page, IMD);
    await pick(page, 'Bez tagu');
    await page.evaluate(() => ctxMenu(100, 100));
    await expect(page.locator('#menu [data-act="tagf"]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await pick(page, 'Strona #praca');
    await page.evaluate(() => ctxMenu(100, 100));
    await page.locator('#menu [data-act="tagf"]').click();
    expect(await page.evaluate(() => tagF)).toBe('praca');
    await pick(page, 'Bez tagu');
    await page.evaluate(() => ctxMenu(100, 100));
    await expect(page.locator('#menu [data-act="tagf"]')).toHaveText(/Wyłącz filtr #praca/);
    await page.locator('#menu [data-act="tagf"]').click();
    expect(await page.evaluate(() => tagF)).toBe('');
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
