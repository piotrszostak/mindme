// 8.0 Lista „Rozszerzenia” (decyzja 2026-12-25): domyślnie wyłączone; wyłączone nie widać w menu ani w palecie,
// wybór pamięta przeglądarka (`mm.ext`), plik mapy bez zmian.
const { test, expect } = require('@playwright/test');
const { open, loadMap, texts, act, menu, box } = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

const stored = page => page.evaluate(() => localStorage.getItem('mm.ext'));
const openExt = async page => {
  await page.click('#bm');
  await act(page, 'ext').click();
};
const palNames = async (page, q) => {
  await page.keyboard.press('Control+k');
  await page.locator('#sr').fill(q);
  const n = await page.$$eval('#srL .pi .pt', s => s.map(x => x.textContent));
  await page.keyboard.press('Escape');
  return n;
};

test('na początku wyłączone: „Sprawdź mapę” nie ma w menu ☰ ani w palecie', async ({ page }) => {
  await page.click('#bm');
  await expect(act(page, 'ext')).toBeVisible();
  await expect(act(page, 'lint')).toHaveCount(0);
  await page.keyboard.press('Escape');
  expect(await palNames(page, 'sprawdź mapę')).not.toContain('Sprawdź mapę');
  expect(await stored(page)).toBe(null);
});

test('przełącznik włącza od razu, lista zostaje otwarta; po przeładowaniu dalej włączone; drugi raz wyłącza', async ({
  page,
}) => {
  await loadMap(page, '# Mapa\n- A\n- a\n');
  const before = await texts(page);
  await openExt(page);
  const sw = act(page, 'ext-lint');
  await expect(sw).toHaveAttribute('aria-checked', 'false');
  await expect(sw.locator('kbd')).toHaveText('wyłączone');
  await sw.click();
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await expect(sw.locator('kbd')).toHaveText('włączone');
  expect(await stored(page)).toBe('lint');
  await page.keyboard.press('Escape');
  await expect(menu(page)).toBeHidden();
  expect(await palNames(page, 'sprawdź mapę')).toContain('Sprawdź mapę');

  await open(page);
  await loadMap(page, '# Mapa\n- A\n- a\n'); // autozapis jest opóźniony – mapa sprzed przeładowania mogła nie zdążyć
  await page.click('#bm');
  await act(page, 'lint').click();
  await expect(page.locator('#srT')).toHaveText('Sprawdzanie mapy (1)');
  await page.keyboard.press('Escape');
  expect(await texts(page)).toBe(before);

  await openExt(page);
  await act(page, 'ext-lint').click();
  expect(await stored(page)).toBe(null);
  await page.keyboard.press('Escape');
  expect(await palNames(page, 'sprawdź mapę')).not.toContain('Sprawdź mapę');
});

test('klawiatura: :ext otwiera listę, Enter przełącza i zostawia fokus, Esc zamyka', async ({ page }) => {
  await page.keyboard.press(':');
  await page.keyboard.type('ext');
  await page.keyboard.press('Enter');
  const sw = act(page, 'ext-lint');
  await expect(sw).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await expect(sw).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu(page)).toBeHidden();
});

test(':lint przy wyłączonym: podpowiedź, gdzie włączyć; nie trafia do ostatnio użytych', async ({ page }) => {
  await loadMap(page, '# Mapa\n- A\n- a\n');
  await page.keyboard.press(':');
  await page.keyboard.type('lint');
  await page.keyboard.press('Enter');
  await expect(page.locator('#info')).toHaveText('„Sprawdź mapę” jest wyłączone – włącz w ☰ › Rozszerzenia');
  await expect(page.locator('#srRes')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('mm.cmd'))).toBe(null);
});

test('ostatnio użyte: po wyłączeniu rozszerzenia jego czynność znika z listy', async ({ page }) => {
  await loadMap(page, '# Mapa\n- A\n- a\n');
  await page.evaluate(() => extToggle('lint'));
  await page.keyboard.press(':');
  await page.keyboard.type('lint');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  expect(await palNames(page, '')).toContain('Sprawdź mapę');
  await page.evaluate(() => extToggle('lint'));
  expect(await palNames(page, '')).not.toContain('Sprawdź mapę');
});

test('nieznane nazwy w mm.ext (z nowszej wersji) zostają po przełączeniu', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('mm.ext', 'przyszle,lint'));
  await page.reload();
  expect(await page.evaluate(() => extOn('lint'))).toBe(true);
  await page.evaluate(() => extToggle('lint'));
  expect(await stored(page)).toBe('przyszle');
  await page.evaluate(() => extToggle('lint'));
  expect(await stored(page)).toBe('przyszle,lint');
});

test('lista ma oba rozszerzenia: „Sprawdź mapę” i „Szablony map”', async ({ page }) => {
  await openExt(page);
  await expect(act(page, 'ext-lint')).toBeVisible();
  await expect(act(page, 'ext-tpl')).toContainText('Szablony map');
  await act(page, 'ext-tpl').click();
  expect(await stored(page)).toBe('tpl');
});

test('wąski telefon: lista mieści się bez przewijania w bok, stan przy każdej pozycji widoczny', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openExt(page);
  await expect(act(page, 'ext-focus')).toBeVisible();
  const [sw, cw] = await page.evaluate(() => {
    const b = /** @type {HTMLElement} */ ($('menu').querySelector('.msb') || $('menu'));
    return [b.scrollWidth, b.clientWidth];
  });
  expect(sw).toBeLessThanOrEqual(cw);
  for (const k of await page.locator('#menu [data-act^="ext-"] kbd').all())
    await expect(k).toBeInViewport({ ratio: 1 });
});

test.describe('„Skup się” jako rozszerzenie (decyzja 2026-12-25)', () => {
  const MD = '# Mapa\n- A\n  - A1\n- B\n';
  const pickA = page => page.evaluate(() => go(/** @type {MapNode} */ (vis().find(n => n.text === 'A')).id));
  const HINT = '„Skup się” jest wyłączone – włącz w ☰ › Rozszerzenia';

  test('wyłączone: f, Ctrl+E i :focus tylko podpowiadają, gdzie włączyć', async ({ page }) => {
    await loadMap(page, MD);
    await pickA(page);
    for (const k of ['f', 'Control+e']) {
      await page.evaluate(() => ($('info').textContent = ''));
      await page.keyboard.press(k);
      expect(await page.evaluate(() => fc), k).toBe(0);
      await expect(page.locator('#info'), k).toHaveText(HINT);
    }
    await page.evaluate(() => ($('info').textContent = ''));
    await page.keyboard.press(':');
    await page.keyboard.type('focus');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => fc)).toBe(0);
    await expect(page.locator('#info')).toHaveText(HINT);
  });

  test('wyłączone: nie ma go w menu podręcznym, palecie ani pomocy; włączone – jest', async ({ page }) => {
    await loadMap(page, MD);
    await pickA(page);
    const inMenu = async () => {
      await page.evaluate(() => ctxMenu(100, 100));
      const n = await act(page, 'focus').count();
      await page.keyboard.press('Escape');
      return n;
    };
    const inHelp = async () => {
      await page.keyboard.press('?');
      const t = await page.locator('#help').textContent();
      await page.keyboard.press('Escape');
      return /skup się/.test(t || '');
    };
    expect(await inMenu()).toBe(0);
    expect(await palNames(page, 'skup')).not.toContain('Skup się');
    expect(await inHelp()).toBe(false);
    await openExt(page);
    await expect(act(page, 'ext-focus')).toContainText('Skup się');
    await act(page, 'ext-focus').click();
    expect(await stored(page)).toBe('focus');
    await page.keyboard.press('Escape');
    expect(await inMenu()).toBe(1);
    expect(await palNames(page, 'skup')).toContain('Skup się');
    expect(await inHelp()).toBe(true);
    await page.keyboard.press('f');
    expect(await page.evaluate(() => vis().map(n => n.text))).toEqual(['A', 'A1']);
  });

  test('wyłączenie na liście kończy trwające skupienie – mapa wraca cała', async ({ page }) => {
    await loadMap(page, MD);
    await page.evaluate(() => extToggle('focus'));
    await pickA(page);
    await page.keyboard.press('f');
    expect(await page.evaluate(() => vis().length)).toBe(2);
    await openExt(page);
    await act(page, 'ext-focus').click();
    expect(await page.evaluate(() => [fc, vis().length])).toEqual([0, 4]);
  });
});

test.describe('Drzewko jako rozszerzenie (decyzja 2026-12-25)', () => {
  const MD = '# Mapa\n- A\n  - A1\n- B\n';
  const HINT = '„Drzewko” jest wyłączone – włącz w ☰ › Rozszerzenia';
  const viewItems = async page => {
    await page.evaluate(() => viewMenu(100, 100));
    const ids = await page.$$eval('#menu [data-act^="v"]', b => b.map(x => x.getAttribute('data-act')));
    await page.keyboard.press('Escape');
    return ids;
  };

  test('wyłączone: przełącznik tylko Mapa i .md, menu widoku bez Drzewka; skróty tylko podpowiadają', async ({
    page,
  }) => {
    await loadMap(page, MD);
    await expect(page.locator('#btr')).toBeHidden();
    await expect(page.locator('#bv')).toBeVisible();
    expect(await viewItems(page)).toEqual(['vmap', 'vmd']);
    for (const k of [['Control+Shift+O'], ['g', 't']]) {
      await page.evaluate(() => ($('info').textContent = ''));
      for (const x of k) await page.keyboard.press(x);
      expect(await page.evaluate(() => trv), k.join(' ')).toBe(false);
      await expect(page.locator('#info'), k.join(' ')).toHaveText(HINT);
    }
    await page.evaluate(() => ($('info').textContent = ''));
    await page.keyboard.press(':');
    await page.keyboard.type('tree');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => trv)).toBe(false);
    await expect(page.locator('#info')).toHaveText(HINT);
    expect(await palNames(page, 'drzewko')).not.toContain('Drzewko');
  });

  test('włączone: przycisk i pozycja w menu widoku wracają, skrót otwiera drzewko', async ({ page }) => {
    await loadMap(page, MD);
    await openExt(page);
    await expect(act(page, 'ext-tree')).toContainText('Drzewko');
    await act(page, 'ext-tree').click();
    expect(await stored(page)).toBe('tree');
    await page.keyboard.press('Escape');
    await expect(page.locator('#btr')).toBeVisible();
    expect(await viewItems(page)).toEqual(['vmap', 'vmd', 'vtree']);
    await page.keyboard.press('Control+Shift+O');
    expect(await page.evaluate(() => trv)).toBe(true);
  });

  test('wyłączenie w widoku drzewka – od razu mapa, zaznaczenie zostaje', async ({ page }) => {
    await loadMap(page, MD);
    await page.evaluate(() => extToggle('tree'));
    const id = await page.evaluate(() => {
      const a = /** @type {MapNode} */ (vis().find(n => n.text === 'A1'));
      go(a.id);
      setView('tree');
      return a.id;
    });
    expect(await page.evaluate(() => trv)).toBe(true);
    await page.evaluate(() => extToggle('tree'));
    expect(await page.evaluate(() => [trv, sel])).toEqual([false, id]);
    await expect(page.locator('#tree')).toBeHidden();
    await expect(page.locator('#btr')).toBeHidden();
  });
});

test.describe('Tagi jako rozszerzenie (decyzja 2026-12-25)', () => {
  const MD = '# Mapa\n- Strona #praca\n  - Tekst\n- Pranie\n';
  const HINT = '„Filtruj tag” jest wyłączone – włącz w ☰ › Rozszerzenia';
  const pickS = page =>
    page.evaluate(() => go(/** @type {MapNode} */ (vis().find(n => n.text === 'Strona #praca')).id));
  const inHelp = async page => {
    await page.keyboard.press('?');
    const t = (await page.locator('#help').textContent()) || '';
    await page.keyboard.press('Escape');
    return [/filtruj tag/i.test(t), t.includes('tag w tekście węzła')];
  };

  test('wyłączone: #praca to zwykły tekst na mapie i w drzewku, Ctrl+klik tylko zaznacza', async ({ page }) => {
    await loadMap(page, MD);
    await expect(page.locator('tspan.tag')).toHaveCount(0);
    await expect(page.locator('rect.tgp')).toHaveCount(0);
    await expect(page.locator('g[data-id] text').first()).toBeVisible();
    expect(await texts(page)).toContain('Strona #praca');
    const b = await page.evaluate(() => {
      const n = /** @type {MapNode} */ (vis().find(n => n.text === 'Strona #praca'));
      const r = /** @type {Element} */ (document.querySelector(`g[data-id="${n.id}"] rect`)).getBoundingClientRect();
      return { x: r.right - 20, y: r.top + r.height / 2, id: n.id };
    });
    await page.keyboard.down('Control');
    await page.mouse.click(b.x, b.y);
    await page.keyboard.up('Control');
    expect(await page.evaluate(() => [tagF, sel])).toEqual(['', b.id]);
    await page.evaluate(() => (extToggle('tree'), setView('tree')));
    await expect(page.locator('#tree .trg')).toHaveCount(0);
  });

  test('wyłączone: Ctrl+Shift+F, # i :tag tylko podpowiadają; bez pozycji w menu, palecie i pomocy', async ({
    page,
  }) => {
    await loadMap(page, MD);
    await pickS(page);
    for (const k of ['Control+Shift+F', '#']) {
      await page.evaluate(() => ($('info').textContent = ''));
      await page.keyboard.press(k);
      expect(await page.evaluate(() => tagF), k).toBe('');
      await expect(page.locator('#info'), k).toHaveText(HINT);
      await expect(menu(page), k).toBeHidden();
    }
    await page.evaluate(() => ($('info').textContent = ''));
    await page.keyboard.press(':');
    await page.keyboard.type('tag praca');
    expect(await page.$$eval('#srL .pi .pt', s => s.map(x => x.textContent))).not.toContain('#praca');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => tagF)).toBe('');
    await expect(page.locator('#info')).toHaveText(HINT);
    await page.evaluate(() => ctxMenu(100, 100));
    await expect(act(page, 'tagf')).toHaveCount(0);
    await page.keyboard.press('Escape');
    expect(await palNames(page, 'filtruj')).not.toContain('Filtruj tag');
    expect(await inHelp(page)).toEqual([false, false]);
  });

  test('włączone: pigułka, Ctrl+Shift+F filtruje, pozycje wracają', async ({ page }) => {
    await loadMap(page, MD);
    await openExt(page);
    await expect(act(page, 'ext-tags')).toContainText('Tagi');
    await act(page, 'ext-tags').click();
    expect(await stored(page)).toBe('tags');
    await page.keyboard.press('Escape');
    await expect(page.locator('tspan.tag')).toHaveCount(1);
    await expect(page.locator('rect.tgp')).toHaveCount(1);
    expect(await inHelp(page)).toEqual([true, true]);
    await pickS(page);
    await page.keyboard.press('Control+Shift+F');
    expect(await page.evaluate(() => tagF)).toBe('praca');
    await expect(page.locator('#tagF')).toBeVisible();
  });

  test('wyłączenie przy trwającym filtrze – filtr znika od razu, pigułki też', async ({ page }) => {
    await loadMap(page, MD);
    await page.evaluate(() => extToggle('tags'));
    await pickS(page);
    await page.keyboard.press('#');
    expect(await page.evaluate(() => tagF)).toBe('praca');
    await openExt(page);
    await act(page, 'ext-tags').click();
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => [tagF, TDIM.size])).toEqual(['', 0]);
    await expect(page.locator('#tagF')).toBeHidden();
    await expect(page.locator('tspan.tag')).toHaveCount(0);
  });
});

test.describe('Połączenia jako rozszerzenie (decyzja 2026-12-25)', () => {
  const MD = '# Mapa\n- A <!--id:k1--> <!--rel:k2-->\n- B <!--id:k2-->\n- C\n';
  const pickT = (page, t) => page.evaluate(t => go(/** @type {MapNode} */ (vis().find(n => n.text === t)).id), t);
  const inHelp = async page => {
    await page.keyboard.press('?');
    const t = (await page.locator('#help').textContent()) || '';
    await page.keyboard.press('Escape');
    return [/połącz z/i.test(t), t.includes('<!--rel:')];
  };

  test('wyłączone: strzałek nie ma na mapie ani w drzewku, plik zachowuje połączenia; po włączeniu wracają', async ({
    page,
  }) => {
    await loadMap(page, MD);
    await expect(page.locator('#g path.rel')).toHaveCount(0);
    expect(await page.evaluate(() => serialize(root))).toContain('- A <!--id:k1--> <!--rel:k2-->');
    await page.evaluate(() => (extToggle('tree'), setView('tree')));
    await expect(page.locator('#tree .trl')).toHaveCount(0);
    await page.evaluate(() => setView('map'));
    await openExt(page);
    await expect(act(page, 'ext-rel')).toContainText('Połączenia');
    await act(page, 'ext-rel').click();
    expect(await stored(page)).toBe('tree,rel');
    await page.keyboard.press('Escape');
    await expect(page.locator('#g path.rel')).toHaveCount(1);
  });

  test('wyłączone: Ctrl+L, r, Ctrl+Shift+L, R, :link, :rels tylko podpowiadają; bez pozycji w menu, palecie i pomocy', async ({
    page,
  }) => {
    await loadMap(page, MD);
    await pickT(page, 'A');
    const L = '„Połącz z…” jest wyłączone – włącz w ☰ › Rozszerzenia',
      R = '„Połączenia…” jest wyłączone – włącz w ☰ › Rozszerzenia';
    for (const [k, h] of [
      ['Control+l', L],
      ['r', L],
      ['Control+Shift+L', R],
      ['Shift+R', R],
    ]) {
      await page.evaluate(() => ($('info').textContent = ''));
      await page.keyboard.press(k);
      expect(await page.evaluate(() => pick), k).toBe(0);
      await expect(page.locator('#info'), k).toHaveText(h);
      await expect(menu(page), k).toBeHidden();
    }
    for (const [c, h] of [
      ['link', L],
      ['rels', R],
    ]) {
      await page.evaluate(() => ($('info').textContent = ''));
      await page.keyboard.press(':');
      await page.keyboard.type(c);
      await page.keyboard.press('Enter');
      expect(await page.evaluate(() => pick), c).toBe(0);
      await expect(page.locator('#info'), c).toHaveText(h);
    }
    await page.evaluate(() => ctxMenu(100, 100));
    await expect(act(page, 'link')).toHaveCount(0);
    await expect(act(page, 'rels')).toHaveCount(0);
    await page.keyboard.press('Escape');
    expect(await palNames(page, 'połącz')).not.toContain('Połącz z…');
    expect(await inHelp(page)).toEqual([false, false]);
    await page.evaluate(() => extToggle('rel'));
    expect(await inHelp(page)).toEqual([true, true]);
  });

  test('wyłączenie w trakcie „Połącz z…” anuluje, przy otwartym menu połączenia – zamyka', async ({ page }) => {
    await loadMap(page, MD);
    await page.evaluate(() => extToggle('rel'));
    await pickT(page, 'C');
    await page.keyboard.press('Control+l');
    expect(await page.evaluate(() => pick)).toBeGreaterThan(0);
    await page.evaluate(() => extToggle('rel'));
    expect(await page.evaluate(() => pick)).toBe(0);
    await page.evaluate(() => extToggle('rel'));
    await pickT(page, 'A');
    await page.keyboard.press('Control+Shift+L');
    await expect(menu(page)).toBeVisible();
    await page.evaluate(() => extToggle('rel'));
    await expect(menu(page)).toBeHidden();
    expect(await page.evaluate(() => relHot)).toBe(null);
  });

  test('wyłączone: duplikat jak przy włączonym (bez połączenia), usunięcie celu sprząta połączenie w pliku', async ({
    page,
  }) => {
    await loadMap(page, MD);
    await pickT(page, 'A');
    await page.keyboard.press('Control+d');
    expect((await page.evaluate(() => serialize(root))).match(/<!--rel:k2-->/g)?.length).toBe(1);
    await pickT(page, 'B');
    await page.keyboard.press('Delete');
    expect(await page.evaluate(() => serialize(root))).not.toContain('rel:');
  });

  test('otwarcie mapy z połączeniami przy wyłączonym: raz dymek, gdzie włączyć; z tagami – wspólny', async ({
    page,
  }) => {
    await page.evaluate(m => loadFile(m), MD);
    await expect(page.locator('#info')).toHaveText('Mapa ma połączenia – włącz w ☰ › Rozszerzenia');
    await page.evaluate(m => loadFile(m), '# Mapa\n- A #praca <!--id:k1--> <!--rel:k2-->\n- B <!--id:k2-->\n');
    await expect(page.locator('#info')).toHaveText('Mapa ma tagi i połączenia – włącz w ☰ › Rozszerzenia');
    await page.evaluate(() => ($('info').textContent = ''));
    await page.evaluate(() => extToggle('rel'));
    await page.evaluate(m => loadFile(m), MD);
    await expect(page.locator('#info')).toHaveText('');
    await page.evaluate(m => loadFile(m), '# Mapa\n- Bez niczego\n');
    await expect(page.locator('#info')).toHaveText('');
  });

  test('start z zapisaną mapą z połączeniami: dymek zamiast powitania', async ({ page }) => {
    await page.addInitScript(m => localStorage.setItem('mm.md', m), MD);
    await page.goto('/');
    await expect(page.locator('#info')).toHaveText('Mapa ma połączenia – włącz w ☰ › Rozszerzenia');
  });

  test('wyłączone: „+” puszczony na inny węzeł otwiera menu jak na tle, bez połączenia', async ({ page }) => {
    await loadMap(page, '# R\n\n- a\n- b\n- c\n');
    await pickT(page, 'a');
    const r = await page.locator('#plus:visible:not(.grow)').boundingBox(),
      c = await box(page, 'c');
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.mouse.down();
    await page.mouse.move((r.x + c.cx) / 2, (r.y + c.cy) / 2, { steps: 3 });
    await page.mouse.move(c.cx, c.cy, { steps: 3 });
    await page.mouse.up();
    await expect(menu(page)).toBeVisible();
    expect(await page.evaluate(() => serialize(root))).not.toContain('rel:');
  });

  test('telefon: pasek bez „Połącz” (5 przycisków), po włączeniu – 6', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await loadMap(page, MD);
    const ids = () => page.$$eval('#pbar button', bs => bs.map(b => b.dataset.pb));
    expect(await ids()).toEqual(['add', 'paste', 'edit', 'del', 'menu']);
    await page.evaluate(() => extToggle('rel'));
    expect(await ids()).toEqual(['add', 'paste', 'edit', 'link', 'del', 'menu']);
  });
});

test('przełączenie nie wchodzi do cofania', async ({ page }) => {
  await loadMap(page, '# Mapa\n- A\n');
  const n = await page.evaluate(() => {
    const a = undoS.length;
    extToggle('lint');
    return undoS.length - a;
  });
  expect(n).toBe(0);
});
