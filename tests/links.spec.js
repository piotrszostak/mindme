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

test.describe('na mapie i otwieranie', () => {
  const MD =
    '# R\n\n- [Strona](https://example.com/a) i [Druga](https://example.org/b)\n- Jeden https://example.net\n- Bez linku\n';
  const two = '[Strona](https://example.com/a) i [Druga](https://example.org/b)',
    one = 'Jeden https://example.net';
  const pick = (page, t) => page.evaluate(x => go(vis().find(n => n.text === x).id), t);
  /** okna otwarte przez `window.open` zamiast prawdziwych kart */
  const stubOpen = page =>
    page.evaluate(() => {
      window._opened = [];
      window.open = (u, t, f) => (window._opened.push([u, t, f]), null);
    });
  const opened = page => page.evaluate(() => window._opened);
  const rectOf = (page, t, sel) =>
    page.evaluate(
      ([x, s]) => {
        const id = vis().find(n => n.text === x).id;
        const r = document.querySelector(`#g .n[data-id="${id}"] ${s}`).getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      },
      [t, sel]
    );

  test.beforeEach(async ({ page }) => {
    await loadMap(page, MD);
    await stubOpen(page);
  });

  test('tekst linku podkreślony; ↗ widać tylko na zaznaczonym węźle, a węzeł nie zmienia szerokości', async ({
    page,
  }) => {
    await page.evaluate(() => deselect());
    const id = await page.evaluate(x => vis().find(n => n.text === x).id, one);
    const lk = page.locator(`#g .n[data-id="${id}"] .lk`);
    await expect(lk).toHaveCSS('visibility', 'hidden');
    await expect(page.locator(`#g .n[data-id="${id}"] .lnk`)).toHaveAttribute('style', /underline/);
    const w0 = await page.evaluate(i => find(i).n.w, id);
    await pick(page, one);
    await expect(page.locator(`#g .n[data-id="${id}"] .lk`)).toHaveCSS('visibility', 'visible');
    expect(await page.evaluate(i => find(i).n.w, id)).toBe(w0);
  });

  test('klik w ↗ zaznaczonego węzła otwiera link w nowej karcie (noopener)', async ({ page }) => {
    await pick(page, one);
    const p = await rectOf(page, one, '.lk');
    await page.mouse.click(p.x, p.y);
    expect(await opened(page)).toEqual([['https://example.net', '_blank', 'noopener']]);
  });

  test('klik w tekst linku tylko zaznacza; Ctrl+klik otwiera ten link', async ({ page }) => {
    await page.evaluate(() => deselect());
    const ids = await page.evaluate(x => vis().find(n => n.text === x).id, two);
    const p = await page.evaluate(i => {
      const r = document.querySelectorAll(`#g .n[data-id="${i}"] .lnk`)[1].getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, ids);
    await page.mouse.click(p.x, p.y);
    expect(await page.evaluate(() => S().n.text)).toBe(two);
    expect(await opened(page)).toEqual([]);
    await page.keyboard.down('Control');
    await page.mouse.click(p.x, p.y);
    await page.keyboard.up('Control');
    expect(await opened(page)).toEqual([['https://example.org/b', '_blank', 'noopener']]);
  });

  test('Ctrl+Enter, gx i :url otwierają jedyny link; bez linku – komunikat', async ({ page }) => {
    await pick(page, one);
    await page.keyboard.press('Control+Enter');
    await page.keyboard.press('g');
    await page.keyboard.press('x');
    await page.evaluate(() => exec('url'));
    expect((await opened(page)).map(o => o[0])).toEqual(Array(3).fill('https://example.net'));
    expect(await page.evaluate(() => editing)).toBeFalsy();
    await pick(page, 'Bez linku');
    await page.keyboard.press('Control+Enter');
    await expect(page.locator('#info')).toContainText('węzeł nie ma linku');
    expect((await opened(page)).length).toBe(3);
  });

  test('kilka linków – lista nazw do wyboru', async ({ page }) => {
    await pick(page, two);
    await page.keyboard.press('Control+Enter');
    await expect(page.locator('#menu [data-act="url-0"]')).toContainText('Strona');
    await expect(page.locator('#menu [data-act="url-1"]')).toContainText('Druga');
    expect(await opened(page)).toEqual([]);
    await page.locator('#menu [data-act="url-1"]').click();
    expect(await opened(page)).toEqual([['https://example.org/b', '_blank', 'noopener']]);
  });

  test('menu podręczne: „Otwórz link” tylko przy węźle z linkiem', async ({ page }) => {
    for (const [t, has] of [
      [one, 1],
      ['Bez linku', 0],
    ]) {
      await pick(page, t);
      await page.evaluate(() => ctxMenu(100, 100));
      await expect(page.locator('#menu [data-act="url"]')).toHaveCount(has);
      await page.keyboard.press('Escape');
    }
  });

  test('eksport SVG: link podkreślony, bez ↗ (zaznaczony węzeł)', async ({ page }) => {
    await pick(page, one);
    const s = await page.evaluate(async () => (await exportSvg()).s);
    expect(s).toContain('text-decoration:underline');
    expect(s).not.toContain('↗');
  });
});

test.describe('szukanie, drzewko i eksport', () => {
  const S_MD =
    '# R\n\n- [Strona klienta](https://example.com/oferta) i reszta\n- https://docs.example.org/a/b\n- Klienci\n';
  const found = page => page.evaluate(() => hits.map(id => find(id).n.text));

  test('szukanie po tekście widocznym i po adresie, nie po samym zapisie Markdown', async ({ page }) => {
    await loadMap(page, S_MD);
    await page.evaluate(() => search('klien'));
    expect(await found(page)).toEqual(['[Strona klienta](https://example.com/oferta) i reszta', 'Klienci']);
    await page.evaluate(() => search('oferta'));
    expect(await found(page)).toEqual(['[Strona klienta](https://example.com/oferta) i reszta']);
    await page.evaluate(() => search('docs.example.org/a/b'));
    expect(await found(page)).toEqual(['https://docs.example.org/a/b']);
    await page.evaluate(() => search(']('));
    expect(await found(page)).toEqual([]);
  });

  test('lista trafień: tekst widoczny z wyróżnieniem; trafienie tylko w adresie – dopisek „w adresie”', async ({
    page,
  }) => {
    await loadMap(page, S_MD);
    const rows = async q => {
      await page.evaluate(x => hitList(x), q);
      return page.$$eval('#srL .pi', r =>
        r.map(x => [
          x.querySelector('.pt').textContent,
          [...x.querySelectorAll('.pt .m')].map(m => m.textContent).join(''),
          x.querySelector('.ps')?.textContent ?? '',
        ])
      );
    };
    expect(await rows('strona')).toEqual([['Strona klienta i reszta', 'Strona', 'R']]);
    expect(await rows('oferta')).toEqual([['Strona klienta i reszta', '', 'w adresie · R']]);
  });

  test('drzewko: link podkreślony, bez ↗; zawężanie wyróżnia litery w tekście widocznym', async ({ page }) => {
    await loadMap(page, S_MD);
    await page.evaluate(() => setView('tree'));
    const row = page.locator('#tree .trw .tt').nth(1);
    await expect(row).toHaveText('Strona klienta i reszta');
    await expect(row.locator('.trk')).toHaveText('Strona klienta');
    expect(await row.locator('.trk').evaluate(e => getComputedStyle(e).textDecorationLine)).toBe('underline');
    await expect(page.locator('#tree .trw .tt').nth(2)).toHaveText('docs.example.org/a…');
    await expect(page.locator('#tree')).not.toContainText('↗');
    await page.evaluate(() => treeFilter('klienta i'));
    await expect(row.locator('mark')).toHaveText(['klienta', ' i']);
    await page.evaluate(() => treeFilter('oferta'));
    await expect(page.locator('#tree .trw .tt')).toHaveText(['R', 'Strona klienta i reszta']);
  });

  test('eksport .md bez znaczników: link zostaje w zapisie Markdown', async ({ page }) => {
    await loadMap(page, '# R\n\n- [Strona](https://example.com) <!--id:k3-->\n- https://example.org\n');
    const md = await page.evaluate(() => plainMd(serialize(root)));
    expect(md).toContain('- [Strona](https://example.com)\n');
    expect(md).toContain('- https://example.org\n');
    expect(md).not.toContain('<!--');
  });
});

test.describe('wklejanie adresu w edycji', () => {
  /** edycja węzła „Strona domowa” z zaznaczonym fragmentem [s, e) */
  const editSel = async (page, s, e) => {
    await loadMap(page, '# R\n\n- Strona domowa\n');
    await page.evaluate(() => startEdit(vis().find(n => n.text === 'Strona domowa').id));
    await page.evaluate(([a, b]) => $('ed').setSelectionRange(a, b), [s, e]);
  };
  /** zdarzenie `paste` z tekstem; true = aplikacja przejęła wklejanie @param {boolean} [plain] najpierw Ctrl+Shift+V */
  const paste = (page, t, plain = false) =>
    page.evaluate(
      ([x, p]) => {
        const ed = $('ed');
        ed.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'V', code: 'KeyV', ctrlKey: true, shiftKey: p, bubbles: true })
        );
        const dt = new DataTransfer();
        dt.setData('text/plain', x);
        const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
        ed.dispatchEvent(ev);
        return ev.defaultPrevented;
      },
      [t, plain]
    );
  const ed = page => page.evaluate(() => [$('ed').value, $('ed').selectionStart]);

  test('adres przy zaznaczonym fragmencie → [fragment](adres), kursor za „)”; Ctrl+Z w polu cofa', async ({ page }) => {
    await editSel(page, 0, 6);
    expect(await paste(page, ' https://example.com/a \n')).toBe(true);
    expect(await ed(page)).toEqual(['[Strona](https://example.com/a) domowa', 31]);
    await page.keyboard.press('Control+z');
    expect((await ed(page))[0]).toBe('Strona domowa');
  });

  test('mailto: też; bez zaznaczenia, inny tekst albo Ctrl+Shift+V – zwykłe wklejanie', async ({ page }) => {
    await editSel(page, 7, 13);
    expect(await paste(page, 'mailto:a@b.pl')).toBe(true);
    expect((await ed(page))[0]).toBe('Strona [domowa](mailto:a@b.pl)');
    await editSel(page, 0, 6);
    expect(await paste(page, 'https://pl.wikipedia.org/wiki/Foo_(bar)')).toBe(true);
    const v = (await ed(page))[0];
    expect(v).toBe('[Strona](https://pl.wikipedia.org/wiki/Foo_%28bar%29) domowa');
    expect(await page.evaluate(t => linkList(t).length, v)).toBe(1);
    for (const [s, e, t, plain] of [
      [3, 3, 'https://example.com', false],
      [0, 6, 'zwykły tekst', false],
      [0, 6, 'ftp://example.com', false],
      [0, 6, 'https://example.com', true],
    ]) {
      await editSel(page, s, e);
      expect(await paste(page, t, plain)).toBe(false);
      expect((await ed(page))[0]).toBe('Strona domowa');
    }
  });
});
