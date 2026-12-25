/* Tryb skupienia (4.5, decyzja 2026-12-20): widać tylko gałąź węzła w centrum skupienia, stoi jak korzeń;
   przodkowie w ścieżce pod paskiem; stan widoku – nie w pliku. */
const { test, expect } = require('@playwright/test');
const { open, loadMap, expectNoOverlaps, boxes, box, at, texts } = require('./helpers');

/* rozszerzenie (8.0), domyślnie wyłączone; włączanie i wyłączanie – ext.spec.js */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mm.ext', 'focus'));
  await open(page);
});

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

test.describe('brzegi', () => {
  test('Enter na węźle w centrum dodaje dziecko, nie brata', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Marketing');
    await page.keyboard.press('f');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Nowe');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => [fc === S()?.p?.id, fcN()?.children.map(c => c.text)])).toEqual([
      true,
      ['Strona www', 'Ulotki', 'Nowe'],
    ]);
  });

  test('strzałki, hjkl, 0 i $ nie wychodzą poza gałąź', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Strona www');
    await page.keyboard.press('f');
    for (const k of ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'h', 'k', 'j', '0', '$']) {
      await page.keyboard.press(k);
      expect(await page.evaluate(() => [S()?.n.text, !!fc]), k).toEqual(['Strona www', true]);
    }
    await page.keyboard.press('ArrowRight');
    expect(await page.evaluate(() => S()?.n.text)).toBe('Treści');
    await page.keyboard.press('ArrowLeft');
    expect(await page.evaluate(() => S()?.n.text)).toBe('Strona www');
  });

  test('układ „obie”: strzałka w lewo z węzła w centrum idzie do dziecka po lewej', async ({ page }) => {
    await loadMap(page, '<!--layout:both-->\n# R\n\n- A\n  - B\n    - 1\n    - 2\n    - 3\n    - 4\n- C\n');
    await pick(page, 'B');
    await page.keyboard.press('f');
    await page.keyboard.press('ArrowLeft');
    const t = await page.evaluate(() => [S()?.n.text, S()?.n.s]);
    expect(t[1]).toBe(-1);
    expect(['3', '4']).toContain(t[0]);
  });

  test('usunięty węzeł w centrum – skupienie na najbliższym przodku; cofnięcie przywraca węzeł w gałęzi', async ({
    page,
  }) => {
    await loadMap(page, MD);
    await pick(page, 'Strona www');
    await page.keyboard.press('f');
    await page.keyboard.press('Delete');
    expect((await shown(page)).vis).toEqual(['Marketing', 'Ulotki']);
    await page.keyboard.press('Control+z');
    expect((await shown(page)).vis).toEqual(['Marketing', 'Strona www', 'Treści', 'Grafika', 'Ulotki']);
  });

  test('węzeł w centrum zniknął z modelu (np. zmiana z drugiej karty) – skupienie na korzeniu jego mapy', async ({
    page,
  }) => {
    await loadMap(page, MD);
    await pick(page, 'Marketing');
    await page.keyboard.press('f');
    await page.evaluate(() => {
      const p = /** @type {MapNode} */ (find(fc)?.p);
      p.children.splice(p.children.indexOf(/** @type {MapNode} */ (fcN())), 1);
      sel = p.id;
      render(true);
    });
    expect((await shown(page)).vis).toEqual(['Projekt', 'Finanse', 'Budżet']); /* inna mapa („Dom”) dalej ukryta */
  });

  test('szukanie: trafienie poza gałęzią wyłącza skupienie i zaznacza trafienie', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Marketing');
    await page.keyboard.press('f');
    await page.evaluate(() => search('Zakupy'));
    expect(await page.evaluate(() => [fc, S()?.n.text])).toEqual([0, 'Zakupy']);
    /* nie po cichu (decyzja 2026-12-25, punkt 5) – dymek widać też na telefonie, gdzie nie ma paska stanu */
    await expect(page.locator('#toast')).toContainText(/skupienie wyłączone/i);
  });

  test('Drzewko: zawężanie, które wynosi zaznaczenie poza gałąź, wyłącza skupienie z dymkiem', async ({ page }) => {
    await page.evaluate(() => extToggle('tree'));
    await loadMap(page, MD);
    await pick(page, 'Marketing');
    await page.keyboard.press('f');
    await page.evaluate(() => setView('tree'));
    await page.evaluate(() => treeFilter('Zakupy'));
    expect(await page.evaluate(() => [fc, S()?.n.text])).toEqual([0, 'Zakupy']);
    await expect(page.locator('#toast')).toContainText('Skupienie wyłączone');
  });

  test('wyłączenie przez f nie pokazuje dymka o wyjściu poza gałąź', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Marketing');
    await page.keyboard.press('f');
    await page.keyboard.press('f');
    await expect(page.locator('#toast')).not.toContainText('poza gałęzią');
  });

  test('szukanie w gałęzi zostawia skupienie', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Marketing');
    await page.keyboard.press('f');
    await page.evaluate(() => search('Ulotki'));
    expect(await page.evaluate(() => [!!fc, S()?.n.text])).toEqual([true, 'Ulotki']);
  });

  /** chwyta węzeł `from` myszą i jedzie w punkt (fx, fy) węzła `to`; `drop` – puszcza */
  async function drag(page, from, to, fx, fy, drop = true) {
    const a = await box(page, from);
    await page.mouse.move(a.cx, a.cy);
    await page.mouse.down();
    await page.mouse.move(a.cx + 15, a.cy + 5, { steps: 3 });
    await page.mouse.move(...at(await box(page, to), fx, fy));
    if (drop) await page.mouse.up();
  }

  test('przeciąganie w gałęzi zostawia skupienie (także w trakcie)', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Strona www');
    await page.keyboard.press('f');
    await drag(page, 'Treści', 'Grafika', 0.5, 0.95, false);
    expect(await page.evaluate(() => [!!dnd, fcN()?.text])).toEqual([true, 'Strona www']);
    await page.mouse.up();
    expect((await shown(page)).vis).toEqual(['Strona www', 'Grafika', 'Treści']);
  });

  test('przeniesienie poza gałąź wyłącza skupienie: przeciąganie obok węzła w centrum, „Przenieś do…”, Shift+Tab', async ({
    page,
  }) => {
    await loadMap(page, MD);
    await pick(page, 'Strona www');
    await page.keyboard.press('f');
    await drag(page, 'Treści', 'Strona www', 0.5, 0.95, false);
    expect(await page.evaluate(() => fc)).not.toBe(0); /* w trakcie skupienie zostaje, podpowiedź mówi, co się stanie */
    await expect(page.locator('#hint')).toContainText('skupienie się wyłączy');
    await page.mouse.up();
    expect(await page.evaluate(() => [fc, S()?.n.text])).toEqual([0, 'Treści']);
    expect(await texts(page)).toContain('  - Strona www\n    - Grafika\n  - Treści\n');

    await pick(page, 'Strona www');
    await page.keyboard.press('f');
    await pick(page, 'Grafika');
    await page.evaluate(() => moveTo(root.children[1].id)); /* do mapy „Dom” */
    expect(await page.evaluate(() => [fc, S()?.n.text])).toEqual([0, 'Grafika']);

    await pick(page, 'Marketing');
    await page.keyboard.press('f');
    await pick(page, 'Ulotki');
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => [fc, S()?.n.text])).toEqual([0, 'Ulotki']);
  });

  test('relacja do węzła poza gałęzią – bez linii; w gałęzi – jest', async ({ page }) => {
    await page.evaluate(() => extToggle('rel')); /* rozszerzenie (8.0) */
    await loadMap(
      page,
      '# R\n\n- A\n  - B <!--id:b1--> <!--rel:c1-->\n  - D <!--id:d1-->\n- C <!--id:c1--> <!--rel:d1-->\n'
    );
    expect(await page.locator('#g path.rel').count()).toBe(2);
    await pick(page, 'A');
    await page.keyboard.press('f');
    expect(await page.locator('#g path.rel').count()).toBe(0);
    await page.evaluate(() => {
      const b = /** @type {MapNode} */ (vis().find(n => n.text === 'B'));
      b.rel = ['d1'];
      render(true);
    });
    expect(await page.locator('#g path.rel').count()).toBe(1);
  });

  test('eksport SVG obejmuje całą mapę, skupienie zostaje', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Strona www');
    await page.keyboard.press('f');
    const s = await page.evaluate(async () => (await exportSvg()).s);
    for (const t of ['Projekt', 'Finanse', 'Dom', 'Zakupy', 'Treści']) expect(s).toContain(t);
    expect((await shown(page)).vis).toEqual(['Strona www', 'Treści', 'Grafika']);
  });
});

test.describe('menu', () => {
  test('menu podręczne: „Skup się” na węźle; włączone – „Wyłącz skupienie” na węźle w centrum', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Marketing');
    await page.evaluate(() => ctxMenu(100, 100));
    await page.locator('#menu [data-act="focus"]').click();
    expect((await shown(page)).vis[0]).toBe('Marketing');
    await pick(page, 'Ulotki');
    await page.evaluate(() => ctxMenu(100, 100));
    await expect(page.locator('#menu [data-act="focus"]')).toHaveText(/Skup się/);
    await page.keyboard.press('Escape');
    await pick(page, 'Marketing');
    await page.evaluate(() => ctxMenu(100, 100));
    await expect(page.locator('#menu [data-act="focus"]')).toHaveText(/Wyłącz skupienie/);
    await page.locator('#menu [data-act="focus"]').click();
    expect(await page.evaluate(() => fc)).toBe(0);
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

test.describe('ścieżka', () => {
  const MDL =
    '# Projekt\n\n- Marketing\n  - Strona www\n    - Treści #t\n    - Grafika\n  - Ulotki\n- Finanse\n\n# Dom\n\n- Zakupy\n';
  const segs = page => page.locator('#fcP .fcS').allTextContents();

  test('pokazuje przodków i węzeł w centrum; bez skupienia ukryta', async ({ page }) => {
    await loadMap(page, MD);
    await expect(page.locator('#fcP')).toBeHidden();
    await pick(page, 'Strona www');
    await page.keyboard.press('f');
    await expect(page.locator('#fcP')).toBeVisible();
    expect((await segs(page)).map(s => s.trim())).toEqual(['Projekt', 'Marketing', 'Strona www']);
    await page.keyboard.press('Escape');
    await expect(page.locator('#fcP')).toBeHidden();
  });

  test('klik w przodka przenosi skupienie; ✕ wyłącza; w widoku .md ukryta', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Strona www');
    await page.keyboard.press('f');
    await page.locator('#fcP .fcS', { hasText: 'Marketing' }).click();
    expect((await shown(page)).vis).toEqual(['Marketing', 'Strona www', 'Treści', 'Grafika', 'Ulotki']);
    expect((await segs(page)).map(s => s.trim())).toEqual(['Projekt', 'Marketing']);
    await page.evaluate(() => setView('md'));
    await expect(page.locator('#fcP')).toBeHidden();
    await page.evaluate(() => setView('map'));
    await expect(page.locator('#fcP')).toBeVisible();
    await page.locator('#fcPX').click();
    await expect(page.locator('#fcP')).toBeHidden();
    expect(await page.evaluate(() => fc)).toBe(0);
  });

  test('długa ścieżka na wąskim ekranie: skrócona od lewej, ostatni element widać', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 700 });
    await loadMap(
      page,
      '# Bardzo długa nazwa korzenia mapy\n\n- Druga bardzo długa nazwa gałęzi\n  - Trzecia długa nazwa poziomu\n    - Ostatni\n'
    );
    await pick(page, 'Ostatni');
    await page.evaluate(() => toggleFocus());
    const s = (await segs(page)).map(x => x.trim());
    expect(s.at(-1)).toBe('Ostatni');
    expect(s.length).toBeLessThan(4);
    await expect(page.locator('#fcP')).toContainText('…');
    const b = await page.locator('#fcP').boundingBox();
    expect(b && b.x >= 0 && b.x + b.width <= 360).toBe(true);
  });

  test('filtr tagu i skupienie naraz: obie pigułki widać, nie nakładają się', async ({ page }) => {
    await loadMap(page, MDL);
    await pick(page, 'Marketing');
    await page.keyboard.press('f');
    await page.evaluate(() => setTagF('t'));
    await expect(page.locator('#tagF')).toBeVisible();
    await expect(page.locator('#fcP')).toBeVisible();
    const a = /** @type {any} */ (await page.locator('#fcP').boundingBox());
    const t = /** @type {any} */ (await page.locator('#tagF').boundingBox());
    expect(t.y).toBeGreaterThanOrEqual(a.y + a.height);
  });
});
