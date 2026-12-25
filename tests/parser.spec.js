const { test, expect } = require('@playwright/test');
const { open } = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

const tree = (page, md) =>
  page.evaluate(m => {
    const strip = n => ({ text: n.text, ...(n.collapsed ? { collapsed: true } : {}), children: n.children.map(strip) });
    const f = parse(m);
    return { root: strip(f.children[0]), roots: f.children.map(strip), dir };
  }, md);

test('parsuje tytuł i zagnieżdżone listy', async ({ page }) => {
  const { root, dir } = await tree(page, '# Projekt\n\n- A\n  - A1\n  - A2\n    - A2a\n- B\n');
  expect(dir).toBe('right');
  expect(root).toEqual({
    text: 'Projekt',
    children: [
      {
        text: 'A',
        children: [
          { text: 'A1', children: [] },
          { text: 'A2', children: [{ text: 'A2a', children: [] }] },
        ],
      },
      { text: 'B', children: [] },
    ],
  });
});

test('akceptuje markery * i +, tabulatory i CRLF', async ({ page }) => {
  const { root } = await tree(page, '# T\r\n* a\r\n\t+ b\r\n\t\t- c\r\n');
  expect(root).toEqual({
    text: 'T',
    children: [{ text: 'a', children: [{ text: 'b', children: [{ text: 'c', children: [] }] }] }],
  });
});

test('bez nagłówka tworzy korzeń „Mapa”; pusty plik też', async ({ page }) => {
  expect((await tree(page, '- x\n- y')).root).toEqual({
    text: 'Mapa',
    children: [
      { text: 'x', children: [] },
      { text: 'y', children: [] },
    ],
  });
  expect((await tree(page, '')).root).toEqual({ text: 'Mapa', children: [] });
});

test('zbyt głębokie wcięcie jest przycinane do poziomu rodzic+1', async ({ page }) => {
  const { root } = await tree(page, '# T\n- a\n        - b\n- c');
  expect(root.children[0].children[0].text).toBe('b');
  expect(root.children[1].text).toBe('c');
});

test('każdy nagłówek # to osobny korzeń; zwykłe linie są ignorowane', async ({ page }) => {
  const { roots } = await tree(page, '# Pierwszy\nzwykły tekst\n- p1\n# Drugi\n- a\n  - a1\n## nie nagłówek mapy\n');
  expect(roots.map(r => r.text)).toEqual(['Pierwszy', 'Drugi']);
  expect(roots[0].children.map(c => c.text)).toEqual(['p1']);
  expect(roots[1].children[0]).toEqual({ text: 'a', children: [{ text: 'a1', children: [] }] });
});

test('pusty korzeń w środku nie zostawia podwójnych pustych linii', async ({ page }) => {
  const md = '# A\n\n- a\n\n# B\n\n# C\n\n- c\n';
  expect(await page.evaluate(m => serialize(parse(m)), md)).toBe(md);
});

test('wiele korzeni: zapis i odczyt bez strat, układ tylko raz pod pierwszym tytułem', async ({ page }) => {
  const md = '# A\n<!--layout:both-->\n\n- a1\n  - a11\n\n# B <!--c-->\n\n- b1\n\n# C\n\n';
  expect(await page.evaluate(m => serialize(parse(m)), md)).toBe(md);
  expect(
    await page.evaluate(m => {
      const f = parse(m);
      return [f.children.length, f.children[1].collapsed, dir];
    }, md)
  ).toEqual([3, true, 'both']);
});

test('<!--c--> oznacza zwinięty węzeł i jest usuwany z tekstu', async ({ page }) => {
  const { root } = await tree(page, '# T\n- a <!--c-->\n  - b\n');
  expect(root.children[0]).toEqual({ text: 'a', collapsed: true, children: [{ text: 'b', children: [] }] });
});

test('<!--layout:X--> ustawia kierunek', async ({ page }) => {
  for (const d of ['left', 'both', 'down', 'right'])
    expect((await tree(page, `# T\n<!--layout:${d}-->\n- a`)).dir).toBe(d);
});

test('serialize: format, zwinięcie tylko z dziećmi, layout tylko gdy ≠ right', async ({ page }) => {
  const out = await page.evaluate(() => {
    const r = parse('# T\n<!--layout:both-->\n- a <!--c-->\n  - b\n- liść <!--c-->\n');
    return serialize(r);
  });
  expect(out).toBe('# T\n<!--layout:both-->\n\n- a <!--c-->\n  - b\n- liść\n');
  expect(await page.evaluate(() => serialize(parse('# T\n- a')))).toBe('# T\n\n- a\n');
});

test('round-trip parse∘serialize jest stabilny (także znaki specjalne)', async ({ page }) => {
  const md =
    '# Zażółć <gęślą> & "jaźń"\n<!--layout:down-->\n\n- A & B\n  - <tag> <!--c-->\n    - głęboko\n- 100% * 2\n';
  expect(await page.evaluate(m => serialize(parse(m)), md)).toBe(md);
  expect(await page.evaluate(() => selfTest())).toBe(true);
});

// Strażnik formatu: plik zapisany przez wersję 0.3 – nie zmieniać. Nowy format = nowa stała obok, stare muszą się wczytywać.
const FORMAT_0_3 =
  '# 🗺️ Plan & „marzenia” <!--c-->\n<!--layout:both-->\n<!--style:{"edgeStyle":"elbow","fs":16}-->\n\n' +
  '- Praca <b>\n  - Projekt "Alfa" <!--c-->\n    - Szczegół 100%\n  - Spotkania\n- Dom 🏠\n\n' +
  '# Pusty\n\n# Drugi korzeń\n\n- Jeden\n  - Dwa\n';

test('strażnik formatu: plik z wersji 0.3 wczytuje się bez strat', async ({ page }) => {
  const { roots, dir } = await tree(page, FORMAT_0_3);
  expect(dir).toBe('both');
  expect(await page.evaluate(() => [ST.edgeStyle, ST.fs])).toEqual(['elbow', 16]);
  expect(roots).toEqual([
    {
      text: '🗺️ Plan & „marzenia”',
      collapsed: true,
      children: [
        {
          text: 'Praca <b>',
          children: [
            { text: 'Projekt "Alfa"', collapsed: true, children: [{ text: 'Szczegół 100%', children: [] }] },
            { text: 'Spotkania', children: [] },
          ],
        },
        { text: 'Dom 🏠', children: [] },
      ],
    },
    { text: 'Pusty', children: [] },
    { text: 'Drugi korzeń', children: [{ text: 'Jeden', children: [{ text: 'Dwa', children: [] }] }] },
  ]);
  expect(await page.evaluate(m => serialize(parse(m)), FORMAT_0_3)).toBe(FORMAT_0_3);
});

test('strażnik formatu: mapa z autozapisu (mm.md) otwiera się po starcie', async ({ page }) => {
  await page.addInitScript(md => localStorage.setItem('mm.md', md), FORMAT_0_3);
  await open(page);
  expect(await page.evaluate(() => serialize(root))).toBe(FORMAT_0_3);
  await expect(page.locator('#g')).toContainText('Jeden');
});

// Strażnik formatu (frontmatter, od 2026-11-25): blok `---` z pierwszej linii zostaje w pliku bez zmian.
const FM_BLOCK = '---\ntitle: "Wyjazd"  \ntags:\n  - wyjazd\n  - lato\nopis: |\n\n\tlinia z tabulatorem\n---';
const FORMAT_FM = FM_BLOCK + '\n# Plan <!--c-->\n<!--layout:both-->\n\n- Bilety\n  - Pociąg\n\n# Drugi\n\n- x\n';

test('frontmatter: zostaje w pliku bez zmian i nie trafia na mapę', async ({ page }) => {
  const { roots } = await tree(page, FORMAT_FM);
  expect(roots).toEqual([
    { text: 'Plan', collapsed: true, children: [{ text: 'Bilety', children: [{ text: 'Pociąg', children: [] }] }] },
    { text: 'Drugi', children: [{ text: 'x', children: [] }] },
  ]);
  expect(await page.evaluate(m => serialize(parse(m)), FORMAT_FM)).toBe(FORMAT_FM);
});

test('frontmatter tylko od pierwszej linii i tylko z zamykającym ---', async ({ page }) => {
  const save = md => page.evaluate(m => serialize(parse(m)), md);
  expect(await save('# T\n---\na: 1\n---\n- x\n')).toBe('# T\n\n- x\n');
  expect(await save('\n---\na: 1\n---\n# T\n')).toBe('# T\n\n');
  expect(await save('---\na: 1\n# T\n- x\n')).toBe('# T\n\n- x\n');
  expect(await save('---\n---\n# T\n')).toBe('---\n---\n# T\n\n');
  expect(await save('---\r\na: 1\r\n---\r\n# T\r\n- x\r\n')).toBe('---\na: 1\n---\n# T\n\n- x\n');
});

test('frontmatter: przechowują go autozapis, cofanie i widok tekstowy; nowa mapa zaczyna bez niego', async ({
  page,
}) => {
  await page.addInitScript(md => localStorage.setItem('mm.md', md), FORMAT_FM);
  await open(page);
  expect(await page.evaluate(() => serialize(root))).toBe(FORMAT_FM);
  expect(await page.evaluate(() => selfTest())).toBe(true);

  await page.click('#bt');
  expect(await page.inputValue('#txt')).toBe(FORMAT_FM);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => serialize(root))).toBe(FORMAT_FM);

  await page.evaluate(() => load('# Inna\n\n- y\n'));
  expect(await page.evaluate(() => root.fm)).toBeUndefined();
  await page.evaluate(() => undo());
  expect(await page.evaluate(() => serialize(root))).toBe(FORMAT_FM);

  /* nowa mapa nie bierze układu ani stylu otwartej mapy (decyzja 2026-11-28: wygląd nowych map), ani frontmattera */
  await page.evaluate(() => newMap('Nowa'));
  expect(await page.evaluate(() => serialize(root))).toBe(
    '# Nowa\n<!--style:{"gapX":100,"gapY":20,"gapTree":100}-->\n\n'
  );
});

// Strażnik formatu (wiele linii w węźle, od 2026-11-25): wcięta linia tuż pod punktem to dalszy ciąg tekstu węzła.
const FORMAT_ML =
  '# R\n\n- pierwsza\n  druga linia\n  - dziecko\n    linia dziecka\n- zwinięty <!--c-->\n  ciąg dalszy\n  - ukryty\n' +
  '- z ucieczką\n  \\- nie lista\n  \\> nie cytat\n  \\# nie nagłówek\n  \\1. nie numer\n  \\<!-- nie znacznik\n  \\\\ukośnik\n';

test('wiele linii w węźle: wcięte linie pod punktem to dalszy ciąg tekstu; zapis bez zmian', async ({ page }) => {
  const { root } = await tree(page, FORMAT_ML);
  expect(root.children).toEqual([
    {
      text: 'pierwsza\ndruga linia',
      children: [{ text: 'dziecko\nlinia dziecka', children: [] }],
    },
    { text: 'zwinięty\nciąg dalszy', collapsed: true, children: [{ text: 'ukryty', children: [] }] },
    {
      text: 'z ucieczką\n- nie lista\n> nie cytat\n# nie nagłówek\n1. nie numer\n<!-- nie znacznik\n\\ukośnik',
      children: [],
    },
  ]);
  expect(await page.evaluate(m => serialize(parse(m)), FORMAT_ML)).toBe(FORMAT_ML);
  expect(await page.evaluate(m => parse(m).skip, FORMAT_ML)).toBe(0);
});

test('wiele linii: dalszy ciąg musi być wcięty; cytat, nagłówek, numer, znacznik i akapit po pustej linii – nie', async ({
  page,
}) => {
  const md =
    '# R\n\n- a\nbez wcięcia\n- b\n  > cytat\n  <!--znacznik-->\n  ## nagłówek\n  1. numer\n\n  po pustej linii\n- c\n';
  const { root } = await tree(page, md);
  expect(root.children.map(n => n.text)).toEqual(['a', 'b', 'c']);
  /* od 4.1 cytat pod punktem to notatka (nie jest już pomijany) */
  expect(await page.evaluate(m => parse(m).skip, md)).toBe(5);
  expect(await page.evaluate(m => parse(m).children[0].children[1].note, md)).toBe('cytat');
  expect(await page.evaluate(() => parse('# R\nakapit pod tytułem\n- a\n').skip)).toBe(1); // pod tytułem mapy – jak dotąd
});

test('wiele linii: puste linie w tekście węzła nie trafiają do pliku', async ({ page }) => {
  const out = await page.evaluate(() => {
    const t = parse('# R\n\n- x\n');
    t.children[0].children[0].text = 'a\n\n   \nb';
    return serialize(t);
  });
  expect(out).toBe('# R\n\n- a\n  b\n');
});

// Strażnik formatu (R.2, 2026-12-12): wszystkie znaczniki naraz – przed etapem 4, który zmienia `parse`. Nie zmieniać.
const FORMAT_ALL =
  '---\ntitle: Wszystko\n---\n# Główna <!--id:g1-->\n<!--layout:down-->\n<!--style:{"edgeStyle":"elbow","fs":16}-->\n\n' +
  '- Zwinięty <!--id:z1--> <!--rel:k2--> <!--c-->\n  druga linia\n  - ukryty\n' +
  '- Cel <!--id:k2-->\n  \\- nie lista\n' +
  '- kod <\\!--id:x9-->\n\n# Pusta\n\n# Trzecia <!--rel:g1,zz-->\n\n- t1\n  - t2 <!--id:t2-->\n';

test('strażnik formatu: wszystkie znaczniki naraz – odczyt bez strat, zapis co do znaku', async ({ page }) => {
  const got = await page.evaluate(m => {
    const strip = n => ({
      text: n.text,
      ...(n.key ? { key: n.key } : {}),
      ...(n.rel ? { rel: n.rel } : {}),
      ...(n.collapsed ? { collapsed: true } : {}),
      children: n.children.map(strip),
    });
    const r = parse(m);
    return { fm: r.fm, dir, st: [ST.edgeStyle, ST.fs], roots: r.children.map(strip), out: serialize(r) };
  }, FORMAT_ALL);
  expect(got.fm).toBe('---\ntitle: Wszystko\n---');
  expect(got.dir).toBe('down');
  expect(got.st).toEqual(['elbow', 16]);
  expect(got.roots).toEqual([
    {
      text: 'Główna',
      key: 'g1',
      children: [
        {
          text: 'Zwinięty\ndruga linia',
          key: 'z1',
          rel: ['k2'],
          collapsed: true,
          children: [{ text: 'ukryty', children: [] }],
        },
        { text: 'Cel\n- nie lista', key: 'k2', children: [] },
        { text: 'kod <!--id:x9-->', children: [] },
      ],
    },
    { text: 'Pusta', children: [] },
    {
      text: 'Trzecia',
      rel: ['g1', 'zz'],
      children: [{ text: 't1', children: [{ text: 't2', key: 't2', children: [] }] }],
    },
  ]);
  expect(got.out).toBe(FORMAT_ALL);
});

// 8.0 (decyzja 2026-12-25): rozszerzenie zmienia tylko ekran – plik z danymi każdego z nich zapisuje się
// co do znaku przy wyłączonych, włączonych i po przełączeniu w trakcie.
const FORMAT_EXT =
  '# Projekt #praca <!--id:p1-->\n<!--layout:both-->\n\n' +
  '- Strona #www #Pilne <!--id:k1--> <!--rel:k2,zz-->\n  > notatka #nie-tag?\n  - [ ] zadanie #praca\n' +
  '- Cel <!--id:k2--> <!--c-->\n  - ukryty #1\n- [x] gotowe\n\n# Druga <!--rel:k1-->\n\n- x #tag\n';

test('rozszerzenia (8.0): plik z tagami, id i połączeniami zapisuje się co do znaku – wyłączone, włączone, przełączane', async ({
  page,
}) => {
  const out = await page.evaluate(m => {
    const ids = EXT.map(e => e.id);
    const res = {};
    load(m);
    res.off = serialize(root);
    for (const id of ids) extToggle(id);
    res.on = serialize(root);
    load(m);
    setView('tree');
    res.onTree = serialize(root);
    setView('map');
    for (const id of ids) extToggle(id);
    res.toggled = serialize(root);
    return { ids, res };
  }, FORMAT_EXT);
  expect(out.ids).toEqual(['lint', 'tpl', 'focus', 'tree', 'tags', 'rel']);
  for (const k of ['off', 'on', 'onTree', 'toggled']) expect(out.res[k], k).toBe(FORMAT_EXT);
});

// Strażnik formatu notatek (4.1, 2026-12-12): `>` pod węzłem w kolumnie treści, pod tytułem mapy – tuż pod `# …`. Nie zmieniać.
const FORMAT_NOTE =
  '# Główna <!--id:g1-->\n> notatka korzenia\n<!--layout:down-->\n\n' +
  '- Zakupy\n  druga linia\n  > mleko, chleb\n  >\n  > - nie lista, tekst notatki\n  - Dziecko <!--c-->\n    > notatka dziecka\n    - wnuk\n' +
  '- Cel\n  \\> to nie notatka\n\n# Druga\n\n- x\n';

test('strażnik formatu notatek: odczyt bez strat, zapis co do znaku', async ({ page }) => {
  const got = await page.evaluate(m => {
    const strip = n => ({
      text: n.text,
      ...(n.note !== undefined ? { note: n.note } : {}),
      children: n.children.map(strip),
    });
    const r = parse(m);
    return { skip: r.skip, roots: r.children.map(strip), out: serialize(r) };
  }, FORMAT_NOTE);
  expect(got.skip).toBe(0);
  expect(got.roots).toEqual([
    {
      text: 'Główna',
      note: 'notatka korzenia',
      children: [
        {
          text: 'Zakupy\ndruga linia',
          note: 'mleko, chleb\n\n- nie lista, tekst notatki',
          children: [{ text: 'Dziecko', note: 'notatka dziecka', children: [{ text: 'wnuk', children: [] }] }],
        },
        { text: 'Cel\n> to nie notatka', children: [] },
      ],
    },
    { text: 'Druga', children: [{ text: 'x', children: [] }] },
  ]);
  expect(got.out).toBe(FORMAT_NOTE);
});

test('notatki: `>` bez wcięcia pod punktem i po pustej linii – pominięte jak dotąd', async ({ page }) => {
  const got = await page.evaluate(() => {
    const r = parse('# R\n\n- a\n> bez wcięcia\n- b\n\n  > po pustej linii\n');
    return { skip: r.skip, notes: r.children[0].children.map(n => n.note) };
  });
  expect(got).toEqual({ skip: 2, notes: [undefined, undefined] });
});

test('notatki: zapis pomija puste linie na początku i końcu, pustą notatkę i spacje na końcu linii', async ({
  page,
}) => {
  const out = await page.evaluate(() => {
    const t = parse('# R\n\n- a\n- b\n');
    t.children[0].note = '\n \n';
    t.children[0].children[0].note = '\nx  \n\ny\n\n';
    t.children[0].children[1].note = '';
    return serialize(t);
  });
  expect(out).toBe('# R\n\n- a\n  > x\n  >\n  > y\n- b\n');
});

test('notatki: kopia gałęzi (duplikuj, wklej) zachowuje notatkę', async ({ page }) => {
  const note = await page.evaluate(() => {
    const t = parse('# R\n\n- a\n  > n1\n  - b\n    > n2\n');
    const c = clone(t.children[0].children[0]);
    return [c.note, c.children[0].note, branchMd(c)];
  });
  expect(note).toEqual(['n1', 'n2', '- a\n  > n1\n  - b\n    > n2\n']);
});

test('komenda :test raportuje round-trip OK', async ({ page }) => {
  await page.keyboard.press(':');
  await page.keyboard.type('test');
  await page.keyboard.press('Enter');
  await expect(page.locator('#info')).toHaveText('round-trip OK');
});

test('widok tekstowy: edycja markdownu przebudowuje mapę', async ({ page }) => {
  await page.click('#bt');
  await page.fill('#txt', '# Nowa\n- x\n  - y\n- z\n');
  await page.keyboard.press('Escape'); // pisanie → tryb vim (mdvim.js)
  await page.keyboard.type(':q'); // tryb vim → mapa
  await page.keyboard.press('Enter');
  await expect(page.locator('#g .n')).toHaveCount(4);
  const texts = await page.$$eval('#g .n text', ts => ts.map(t => t.textContent).sort());
  expect(texts).toEqual(['Nowa', 'x', 'y', 'z']);
});

// Bezpieczeństwo (A.1): styl i układ z pliku trafiają do SVG mapy i do panelu, więc wczytujemy tylko poprawne wartości.
const ATAK = '"/><image href="x" src="x" onerror="window.__xss=(window.__xss||0)+1"/>';
const styled = style => `# Mapa\n<!--style:${JSON.stringify(style)}-->\n\n- a\n  - b\n- c\n`;

test('styl z pliku: HTML w wartościach nie dodaje elementów ani nie uruchamia skryptu', async ({ page }) => {
  /* elementy mapy i panelu (z próbkami kolorów) oraz atrybuty zdarzeń (on…) */
  const shape = () =>
    page.evaluate(() => {
      const els = [...document.querySelectorAll('#g *, #side *')];
      return {
        tags: els.map(e => e.tagName).join(' '),
        on: els.flatMap(e => [...e.attributes].map(a => a.name)).filter(n => n.startsWith('on')),
      };
    });
  await page.evaluate(m => load(m), styled({ fill: 'tint' }));
  const clean = await shape();
  await page.evaluate(
    m => load(m),
    styled({
      fill: 'tint',
      colors: [ATAK, '#2f9e44', '#2f6fed', '#c2185b', '#f08c00', '#0b7285'],
      radius: '8" onmouseover="window.__xss=1',
      edge: '2' + ATAK,
    })
  );
  expect.soft(await shape()).toEqual(clean);
  await page.waitForTimeout(300); /* czas na zdarzenie „error” obrazka, gdyby jednak powstał */
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
});

test('styl z pliku: niepoprawne pole dostaje wartość domyślną, a pasek stanu je wymienia', async ({ page }) => {
  const cases = [
    // [styl w pliku, styl po zapisie, pola w komunikacie]
    [
      '{"font":"mono","weight":"heavy","palette":"Tęcza","edge":0.5,"radius":-1,"fs":"16","gapTree":240,"colors":["#fff","#000"]}',
      '{"font":"mono","edge":0.5,"gapTree":240}',
      'weight, palette, radius, fs, colors',
    ],
    [
      '{"palette":"constructor","font":"toString","colors":["#FFF","#000","#123456","#abc","#ABCDEF","#0b7285"]}',
      '{"colors":["#FFF","#000","#123456","#abc","#ABCDEF","#0b7285"]}',
      'font, palette',
    ],
    ['{zepsuty', '', 'style'],
    ['[1,2]', '', 'style'],
    ['{"edgeStyle":"elbow","fs":16}', '{"edgeStyle":"elbow","fs":16}', ''],
  ];
  for (const [inp, out, bad] of cases) {
    await page.evaluate(() => info(''));
    await page.evaluate(m => load(m), `# T\n<!--style:${inp}-->\n\n- a\n`);
    expect(await page.evaluate(() => serialize(root))).toBe(`# T\n${out ? `<!--style:${out}-->\n` : ''}\n- a\n`);
    await expect(page.locator('#info')).toHaveText(bad ? 'pominięto niepoprawne ustawienia z pliku: ' + bad : '');
  }
});

test('układ z pliku: nieznana nazwa = układ domyślny, a pasek stanu ją wymienia', async ({ page }) => {
  for (const d of ['spirala', 'constructor']) {
    await page.evaluate(() => info(''));
    await page.evaluate(m => load(m), `# T\n<!--layout:${d}-->\n\n- a\n`);
    expect(await page.evaluate(() => [dir, serialize(root)])).toEqual(['right', '# T\n\n- a\n']);
    await expect(page.locator('#side .lays .on')).toHaveAttribute('data-act', 'lay-right');
    await expect(page.locator('#info')).toHaveText('pominięto niepoprawne ustawienia z pliku: layout');
  }
});

test('układ z pliku: nieznana nazwa w autozapisie (mm.md) nie blokuje startu', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mm.md', '# T\n<!--layout:spirala-->\n\n- a\n'));
  await open(page);
  await expect(page.locator('#g')).toContainText('a');
  expect(await page.evaluate(() => dir)).toBe('right');
});

// Edytory, które usuwają spacje na końcu linii, robią z „# ” i „- ” (pusty tytuł, pusty węzeł) samo „#” i „-”.
test('pusty tytuł i pusty węzeł bez spacji na końcu linii nadal są mapą i węzłem', async ({ page }) => {
  const r = await page.evaluate(() => {
    const t = parse('#\n\n- a\n-\n  - b\n*\n');
    return { skip: t.skip, roots: t.children.map(n => n.text), kids: t.children[0].children.map(n => n.text) };
  });
  expect(r).toEqual({ skip: 0, roots: [''], kids: ['a', '', ''] });
  expect(await page.evaluate(() => parse('---\n- a\n').skip)).toBe(1); /* `---` (linia pozioma) nadal nie jest węzłem */
});

// Układ i styl zapisują się tylko pod pierwszym tytułem; taki znacznik pod inną mapą zmieniał po cichu cały plik.
test('<!--layout--> i <!--style--> pod drugą mapą: pominięte i policzone, układ bez zmian', async ({ page }) => {
  const r = await page.evaluate(() => {
    const t = parse('# A\n\n- a\n\n# B\n<!--layout:down-->\n<!--style:{"fs":20}-->\n\n- b\n');
    return { skip: t.skip, dir, fs: ST.fs };
  });
  expect(r).toEqual({ skip: 2, dir: 'right', fs: 14 });
});

test.describe('znaczniki na końcu linii: identyfikator i relacje (R.5)', () => {
  const rt = (page, md) => page.evaluate(m => serialize(parse(m)), md);
  const nodes = (page, md) =>
    page.evaluate(m => {
      const a = [];
      const w = n => {
        if (!n.top) a.push({ text: n.text, key: n.key, rel: n.rel, c: n.collapsed });
        n.children.forEach(w);
      };
      w(parse(m));
      return a;
    }, md);

  test('odczyt w dowolnej kolejności, zapis w stałej: id, rel, c', async ({ page }) => {
    const md =
      '# R <!--id:r1-->\n\n- a <!--c--> <!--rel:b2,c3--> <!--id:a1-->\n  - a1\n- b <!--id:b2-->\n- c <!--id:c3-->\n';
    const ns = await nodes(page, md);
    expect(ns[1]).toEqual({ text: 'a', key: 'a1', rel: ['b2', 'c3'], c: true });
    expect(ns[0]).toMatchObject({ text: 'R', key: 'r1' });
    expect(await rt(page, md)).toBe(
      '# R <!--id:r1-->\n\n- a <!--id:a1--> <!--rel:b2,c3--> <!--c-->\n  - a1\n- b <!--id:b2-->\n- c <!--id:c3-->\n'
    );
  });

  test('stały zapis: drugi zapis bez zmian; relacja do nieznanego węzła zostaje w pliku', async ({ page }) => {
    const md = '# R\n\n- a <!--id:k1--> <!--rel:k2,zz-->\n- b <!--id:k2-->\n';
    expect(await rt(page, md)).toBe(md);
  });

  test('zasada 0.18: tekst wyglądający jak znacznik zapisuje się z <\\!-- i wraca bez zmian', async ({ page }) => {
    const back = await page.evaluate(() => {
      const r = parse('# R\n\n- x\n');
      r.children[0].children[0].text = 'kod <!--id:k9-->';
      r.children[0].children.push({ id: 999, text: 'zw <!--c-->', children: [], collapsed: false });
      const s = serialize(r),
        p = parse(s);
      return { s, t: p.children[0].children.map(n => [n.text, n.key ?? null, n.collapsed]) };
    });
    expect(back.s).toBe('# R\n\n- kod <\\!--id:k9-->\n- zw <\\!--c-->\n');
    expect(back.t).toEqual([
      ['kod <!--id:k9-->', null, false],
      ['zw <!--c-->', null, false],
    ]);
  });

  test('strażnik formatu: plik bez nowych znaczników zapisuje się jak dotąd (także <!--c-->)', async ({ page }) => {
    const md = '# Mapa\n\n- A <!--c-->\n  - A1\n- B\n  dalsza linia\n';
    expect(await rt(page, md)).toBe(md);
    expect((await nodes(page, md)).every(n => n.key === undefined && n.rel === undefined)).toBe(true);
  });

  test(':test – próbka z identyfikatorem, relacją i tekstem jak znacznik przechodzi zapis i odczyt', async ({
    page,
  }) => {
    expect(await page.evaluate(() => selfTest())).toBe(true);
  });

  test('identyfikator przeżywa przeniesienie, cofanie, ponowienie, wycięcie i wklejenie; kopia go nie dostaje', async ({
    page,
  }) => {
    const md = '# R\n\n- a <!--id:k1--> <!--rel:k2-->\n- b <!--id:k2-->\n- c\n';
    const out = await page.evaluate(m => {
      root = parse(m);
      const by = t => vis().find(n => n.text === t),
        txt = () => serialize(root),
        r = {};
      render();
      go(by('a').id);
      moveSib(1); // a pod b
      r.moved = txt();
      undo();
      r.undo = txt();
      redo();
      r.redo = txt();
      go(by('a').id);
      cut();
      go(by('c').id);
      paste(true);
      r.cutPaste = txt();
      go(by('c').id);
      paste(true); // druga kopia – identyfikator już jest w mapie
      r.second = txt();
      go(by('b').id);
      duplicate();
      r.dup = txt();
      return r;
    }, md);
    expect(out.moved).toBe('# R\n\n- b <!--id:k2-->\n- a <!--id:k1--> <!--rel:k2-->\n- c\n');
    expect(out.undo).toBe(md);
    expect(out.redo).toBe(out.moved);
    expect(out.cutPaste).toBe('# R\n\n- b <!--id:k2-->\n- c\n  - a <!--id:k1--> <!--rel:k2-->\n');
    expect(out.second).toBe('# R\n\n- b <!--id:k2-->\n- c\n  - a <!--id:k1--> <!--rel:k2-->\n  - a\n');
    expect(out.dup).toBe('# R\n\n- b <!--id:k2-->\n- b\n- c\n  - a <!--id:k1--> <!--rel:k2-->\n  - a\n');
  });
});

// Strażnik formatu zadań (4.3, decyzja 2026-12-17): `- [ ] tekst` / `- [x] tekst` – pole przed tekstem i emotką. Nie zmieniać.
const FORMAT_TASK =
  '# Dom [ ] nie zadanie\n\n' +
  '- [ ] 🛒 Zakupy <!--id:z1--> <!--c-->\n  - [x] mleko\n  - chleb\n' +
  '- [x] Zrobione\n  druga linia\n  > notatka\n' +
  '- \\[ ] dosłownie\n' +
  '- [ ] \n' +
  '- [ ]bez spacji\n';

test.describe('zadania (4.3)', () => {
  const nodes = (page, md) =>
    page.evaluate(m => {
      const a = [];
      const w = n => {
        if (!n.top) a.push({ text: n.text, task: n.task ?? null });
        n.children.forEach(w);
      };
      const r = parse(m);
      w(r);
      return { a, out: serialize(r), skip: r.skip };
    }, md);

  test('strażnik formatu zadań: odczyt bez strat, zapis co do znaku', async ({ page }) => {
    const got = await nodes(page, FORMAT_TASK);
    expect(got.skip).toBe(0);
    expect(got.a).toEqual([
      { text: 'Dom [ ] nie zadanie', task: null },
      { text: '🛒 Zakupy', task: 0 },
      { text: 'mleko', task: 1 },
      { text: 'chleb', task: null },
      { text: 'Zrobione\ndruga linia', task: 1 },
      { text: '[ ] dosłownie', task: null },
      { text: '', task: 0 },
      { text: '[ ]bez spacji', task: null },
    ]);
    expect(got.out).toBe(FORMAT_TASK);
  });

  test('[X] wczytuje się jako zrobione, zapis jako [x]', async ({ page }) => {
    const got = await nodes(page, '# R\n\n- [X] duże\n');
    expect(got.a[1]).toEqual({ text: 'duże', task: 1 });
    expect(got.out).toBe('# R\n\n- [x] duże\n');
  });

  test('tekst zaczynający się od „[ ] ” w zwykłym węźle zapisuje się z \\ i wraca bez zmian', async ({ page }) => {
    const back = await page.evaluate(() => {
      const r = parse('# R\n\n- a\n- b\n');
      r.children[0].children[0].text = '[ ] a';
      r.children[0].children[1].text = '[x] b';
      const s = serialize(r);
      return { s, t: parse(s).children[0].children.map(n => [n.text, n.task ?? null]) };
    });
    expect(back.s).toBe('# R\n\n- \\[ ] a\n- \\[x] b\n');
    expect(back.t).toEqual([
      ['[ ] a', null],
      ['[x] b', null],
    ]);
  });

  test('zadanie przeżywa kopię, cofanie i ponowienie; :test zna zadania', async ({ page }) => {
    const out = await page.evaluate(() => {
      root = parse('# R\n\n- [x] a\n  - [ ] b\n');
      const c = clone(root.children[0].children[0]);
      snap();
      root.children[0].children[0].task = 0;
      undo();
      const afterUndo = root.children[0].children[0].task;
      redo();
      return { c: [c.task, c.children[0].task], afterUndo, afterRedo: root.children[0].children[0].task };
    });
    expect(out).toEqual({ c: [1, 0], afterUndo: 1, afterRedo: 0 });
    expect(await page.evaluate(() => SELF_MD.includes('- [ ] ') && SELF_MD.includes('- [x] '))).toBe(true);
    expect(await page.evaluate(() => selfTest())).toBe(true);
  });
});
