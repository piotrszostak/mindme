/* Linki w tekście węzła (4.2, decyzja 2026-12-13): `[tekst](url)` i goły adres; odczyt, wyświetlany tekst, pomiar. */
const { test, expect } = require('@playwright/test');
const { open, loadMap, texts } = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

/** linie węzła o tekście `t` bez znaczników linków (ikona ↗ jako „↗”) */
const shown = (page, t) =>
  page.evaluate(
    x =>
      vis()
        .find(n => n.text === x)
        ?.lines.map(unmark),
    t
  );

test.describe('odczyt linków', () => {
  test('[tekst](url): lista linków i tekst wyświetlany bez adresu, z ↗ na końcu', async ({ page }) => {
    expect(await page.evaluate(() => linkList('[Strona www](https://example.com) dla klienta'))).toEqual([
      { t: 'Strona www', u: 'https://example.com' },
    ]);
    await loadMap(page, '# R\n\n- [Strona www](https://example.com) dla klienta\n');
    expect(await shown(page, '[Strona www](https://example.com) dla klienta')).toEqual(['Strona www dla klienta ↗']);
  });

  test('goły adres: klikalny, na mapie skrócony do domeny i początku ścieżki', async ({ page }) => {
    const r = await page.evaluate(() =>
      [
        'https://example.com',
        'https://www.example.com/',
        'https://example.com/a',
        'https://example.com/raport/2026/q4',
        'http://example.com/a?b=1',
      ].map(shortUrl)
    );
    expect(r).toEqual(['example.com', 'example.com', 'example.com/a', 'example.com/raport…', 'example.com/a…']);
    expect(await page.evaluate(() => linkList('zobacz https://example.com/raport/2026/q4'))).toEqual([
      { t: 'example.com/raport…', u: 'https://example.com/raport/2026/q4' },
    ]);
    await loadMap(page, '# R\n\n- zobacz https://example.com/raport/2026/q4\n');
    expect(await shown(page, 'zobacz https://example.com/raport/2026/q4')).toEqual(['zobacz example.com/raport… ↗']);
  });

  test('kropka i nawias po gołym adresie nie należą do adresu', async ({ page }) => {
    expect(
      await page.evaluate(() => linkList('patrz https://example.com/a. (albo https://x.pl)').map(l => l.u))
    ).toEqual(['https://example.com/a', 'https://x.pl']);
  });

  test('kilka linków w węźle – w kolejności; mailto: jest linkiem, ftp: nie', async ({ page }) => {
    expect(
      await page.evaluate(() =>
        linkList('opinie: [Ania](https://a.pl) i [Bartek](mailto:b@b.pl), [stary](ftp://x.pl)').map(l => l.t)
      )
    ).toEqual(['Ania', 'Bartek']);
  });

  test('\\[…\\] z ukośnikiem – dosłownie, bez linku (zasada 0.18)', async ({ page }) => {
    expect(await page.evaluate(() => linkList('\\[a](https://x.pl)'))).toEqual([]);
    await loadMap(page, '# R\n\n- \\[a](https://x.pl)\n');
    expect(await shown(page, '\\[a](https://x.pl)')).toEqual(['[a](https://x.pl)']);
  });

  test('węzeł bez linków – tekst bez zmian, bez ↗', async ({ page }) => {
    await loadMap(page, '# R\n\n- [nie link] (tekst)\n');
    expect(await shown(page, '[nie link] (tekst)')).toEqual(['[nie link] (tekst)']);
  });

  test('plik zapisuje się bez zmian – tekst węzła zostaje surowym Markdownem', async ({ page }) => {
    const md = '# R\n\n- [Strona www](https://example.com)\n- zobacz https://example.com/raport/2026/q4\n';
    await loadMap(page, md);
    expect(await texts(page)).toBe(md);
  });
});

test.describe('pomiar', () => {
  test('szerokość liczona z tekstu wyświetlanego, nie z adresu', async ({ page }) => {
    const w = await page.evaluate(() => {
      const f = (/** @type {string} */ t) => fit(/** @type {MapNode} */ ({ id: -5, text: t, children: [] })).w;
      return [f('[Strona](https://example.com/bardzo/dlugi/adres)'), f('[Strona]'), f('Strona')];
    });
    expect(w[0]).toBeLessThan(w[1] + 20);
    expect(w[0]).toBeGreaterThan(w[2]);
  });

  test('długi tekst linku zawija się, a każda linia ma domknięty link', async ({ page }) => {
    const L = await page.evaluate(() => {
      const t = '[' + 'bardzo długi tekst linku '.repeat(4).trim() + '](https://example.com)';
      return fit(/** @type {MapNode} */ ({ id: -5, text: t, children: [] })).L;
    });
    expect(L.length).toBeGreaterThan(1);
    for (const l of L) {
      const open = [...l].filter(c => c >= '\uE000' && c < '\uE0FE').length,
        close = [...l].filter(c => c === '\uE0FF').length;
      expect(open).toBe(close);
    }
  });
});
