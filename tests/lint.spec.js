// 4.8 „Sprawdź mapę” (:lint, decyzja 2026-12-20): lista problemów w trybie listy palety, bez poprawiania.
const { test, expect } = require('@playwright/test');
const { open, loadMap, texts } = require('./helpers');

/* rozszerzenie (8.0), domyślnie wyłączone; włączanie i wyłączanie – ext.spec.js */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mm.ext', 'lint'));
  await open(page);
});

/** wynik sprawdzania jako [tekst węzła, podpis] */
const scan = page => page.evaluate(() => lintItems().map(it => [it.t, it.sub]));
const pal = page => page.locator('#srRes');
const names = page => page.$$eval('#srL .pi .pt', s => s.map(x => x.textContent));
const pick = (page, t) =>
  page.evaluate(t => {
    sel = vis().find(n => n.text === t).id;
    render();
  }, t);

test.describe('reguły', () => {
  test('poprawna mapa: brak uwag', async ({ page }) => {
    await loadMap(page, '# Mapa\n- A [strona](https://example.com)\n- B [poczta](mailto:a@b.pl)\n');
    expect(await scan(page)).toEqual([]);
  });

  test('pusty węzeł – też sam pole zadania bez tekstu', async ({ page }) => {
    await loadMap(page, '# Mapa\n- A\n  - \n- [ ] \n- B\n');
    expect(await scan(page)).toEqual([
      ['(pusty)', 'pusty węzeł · Mapa › A'],
      ['(pusty)', 'pusty węzeł · Mapa'],
    ]);
  });

  test('ten sam tekst u braci: bez wielkości liter i spacji na brzegach; uwaga przy każdym poza pierwszym', async ({
    page,
  }) => {
    await loadMap(page, '# Mapa\n- Pomysły\n- pomysły\n- POMYSŁY\n- Kot\n- Kót\n- X\n  - Pomysły\n');
    await page.evaluate(() => {
      root.children[0].children[1].text = ' pomysły '; /* spacji na brzegach plik nie zachowa */
    });
    expect(await scan(page)).toEqual([
      [' pomysły ', 'ten sam tekst co brat · Mapa'],
      ['POMYSŁY', 'ten sam tekst co brat · Mapa'],
    ]);
  });

  test('błędny adres linku: bez http(s) / mailto albo bez nazwy serwera; poprawne i dosłowne \\[…] bez uwag', async ({
    page,
  }) => {
    await loadMap(
      page,
      '# Mapa\n- [a](htps:/x)\n- [b](www.example.com)\n- [c](https://)\n- [d](mailto:)\n- [e](http://localhost:3000/x)\n- \\[f](zle)\n'
    );
    expect(await scan(page)).toEqual([
      ['[a](htps:/x)', 'błędny adres linku · Mapa'],
      ['[b](www.example.com)', 'błędny adres linku · Mapa'],
      ['[c](https://)', 'błędny adres linku · Mapa'],
      ['[d](mailto:)', 'błędny adres linku · Mapa'],
    ]);
  });

  test('poziom 8 (korzeń = 1): jeden wpis na pierwszy węzeł poziomu 8, głębsze bez uwag', async ({ page }) => {
    const deep = ['Mapa', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((t, i) =>
      i ? '  '.repeat(i - 1) + '- ' + t : '# ' + t
    );
    await loadMap(page, deep.join('\n') + '\n- F2\n');
    expect(await scan(page)).toEqual([['G', 'gałąź głębsza niż 7 poziomów · Mapa › A › B › C › D › E › F']]);
  });

  test('wiele map w pliku i zwinięte gałęzie też są sprawdzane; kolejność jak w mapie', async ({ page }) => {
    await loadMap(page, '# Jedna\n- X <!--c-->\n  - \n# Druga\n- Y\n- y\n');
    expect(await scan(page)).toEqual([
      ['(pusty)', 'pusty węzeł · Jedna › X'],
      ['y', 'ten sam tekst co brat · Druga'],
    ]);
  });

  test('w skupieniu – tylko jego gałąź', async ({ page }) => {
    await loadMap(page, '# Mapa\n- A\n  - \n- B\n  - \n');
    await pick(page, 'B');
    await page.evaluate(() => toggleFocus());
    expect(await scan(page)).toEqual([['(pusty)', 'pusty węzeł · Mapa › B']]);
  });

  test('w skupieniu węzeł w centrum nie jest porównywany z braćmi spoza gałęzi; same spacje = „(pusty)”', async ({
    page,
  }) => {
    await loadMap(page, '# Mapa\n- B\n- b\n  - x\n');
    await page.evaluate(() => {
      sel = root.children[0].children[1].id;
      root.children[0].children[1].children[0].text = '  ';
      toggleFocus();
    });
    expect(await scan(page)).toEqual([['(pusty)', 'pusty węzeł · Mapa › b']]);
  });
});

test.describe('wywołanie i lista', () => {
  test(':lint otwiera „Sprawdzanie mapy (N)”; wybór rozwija gałąź i zaznacza węzeł; mapa bez zmian', async ({
    page,
  }) => {
    await loadMap(page, '# Mapa\n- A <!--c-->\n  - \n- B\n- b\n');
    const before = await texts(page);
    await page.keyboard.press(':');
    await page.keyboard.type('lint');
    await page.keyboard.press('Enter');
    await expect(pal(page)).toBeVisible();
    await expect(page.locator('#srT')).toHaveText('Sprawdzanie mapy (2)');
    expect(await names(page)).toEqual(['(pusty)', 'b']);
    await page.keyboard.press('Enter');
    await expect(pal(page)).toBeHidden();
    expect(await page.evaluate(() => [S().p.text, S().p.collapsed])).toEqual(['A', false]);
    /* rozwinięcie to tylko widok – w pliku i historii bez zmian (jak przy szukaniu) */
    expect(await page.evaluate(() => S().n.text)).toBe('');
    expect(await texts(page)).toBe(before.replace(' <!--c-->', ''));
  });

  test('w skupieniu wybór z listy nie wyłącza skupienia', async ({ page }) => {
    await loadMap(page, '# Mapa\n- B\n  - \n');
    await pick(page, 'B');
    await page.evaluate(() => toggleFocus());
    await page.evaluate(() => lintList());
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => [fcN()?.text, S().n.text])).toEqual(['B', '']);
  });

  test('bez uwag: dymek „Bez uwag”, paleta zamknięta', async ({ page }) => {
    await loadMap(page, '# Mapa\n- A\n');
    await page.evaluate(() => lintList());
    await expect(page.locator('#info')).toContainText('Bez uwag');
    await expect(pal(page)).toBeHidden();
  });

  test('w palecie jako „Sprawdź mapę”, w menu „Więcej”; bez skrótu klawiszowego', async ({ page }) => {
    const a = await page.evaluate(() => {
      const x = actOf('lint');
      return { t: x.t, c: x.c, k: x.k || [], v: x.v || [] };
    });
    expect(a).toEqual({ t: 'Sprawdź mapę', c: 'lint', k: [], v: [] });
    await page.evaluate(() => moreMenu(10, 10));
    await expect(page.locator('#menu [data-act="lint"]')).toBeVisible();
  });
});
