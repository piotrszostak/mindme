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

  test('eksport .md bez znaczników zostawia notatki', async ({ page }) => {
    await loadMap(page, '# R <!--id:r1-->\n> o mapie\n\n- a <!--c-->\n  > n1\n  - b\n');
    expect(await page.evaluate(() => plainMd(serialize(root)))).toBe('# R\n> o mapie\n\n- a\n  > n1\n  - b\n');
  });

  test('zapis mapy bez zmian zostawia notatkę w pliku', async ({ page }) => {
    await loadMap(page, MD);
    expect(await texts(page)).toBe(MD);
  });
});

test.describe('skróty, komendy i menu', () => {
  const pick = (page, t) => page.evaluate(x => go(vis().find(n => n.text === x).id), t);

  test('Ctrl+Shift+Enter i gn otwierają pole (bez wpisanego znaku); Ctrl+Shift+Backspace i dn usuwają', async ({
    page,
  }) => {
    await loadMap(page, MD);
    await pick(page, 'Bez notatki');
    await page.keyboard.press('Control+Shift+Enter');
    await expect(page.locator('#noteT')).toBeFocused();
    await expect(page.locator('#noteT')).toHaveValue('');
    await page.keyboard.type('a');
    await page.keyboard.press('Escape');
    await pick(page, 'Zakupy');
    await page.keyboard.press('g');
    await page.keyboard.press('n');
    await expect(page.locator('#noteT')).toHaveValue('mleko, chleb');
    await page.keyboard.press('Escape');
    expect(await texts(page)).toBe('# R\n\n- Zakupy\n  > mleko, chleb\n- Bez notatki\n  > a\n');
    await page.keyboard.press('d');
    await page.keyboard.press('n');
    expect(await texts(page)).toBe('# R\n\n- Zakupy\n- Bez notatki\n  > a\n');
    await pick(page, 'Bez notatki');
    await page.keyboard.press('Control+Shift+Backspace');
    expect(await texts(page)).toBe('# R\n\n- Zakupy\n- Bez notatki\n');
    await page.keyboard.press('d');
    await page.keyboard.press('n'); /* bez notatki – tylko komunikat */
    await expect(page.locator('#info')).toContainText('węzeł nie ma notatki');
    expect(await page.evaluate(() => S().n.text)).toBe('Bez notatki');
  });

  test(':note z pola poleceń otwiera notatkę, Enter nie trafia do pola; :nonote usuwa', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Zakupy');
    await page.evaluate(() => openPal());
    await page.locator('#sr').fill(':note');
    await page.keyboard.press('Enter');
    await expect(page.locator('#noteT')).toBeFocused();
    await expect(page.locator('#noteT')).toHaveValue('mleko, chleb');
    await page.keyboard.press('Escape');
    await page.evaluate(() => exec('nonote'));
    expect(await texts(page)).toBe('# R\n\n- Zakupy\n- Bez notatki\n');
  });

  test('menu podręczne: „Notatka”, a „Usuń notatkę” tylko przy węźle z notatką', async ({ page }) => {
    await loadMap(page, MD);
    for (const [t, has] of [
      ['Zakupy', true],
      ['Bez notatki', false],
    ]) {
      await pick(page, t);
      await page.evaluate(() => ctxMenu(100, 100));
      await expect(page.locator('#menu [data-act="note"]')).toBeVisible();
      await expect(page.locator('#menu [data-act="delnote"]')).toHaveCount(has ? 1 : 0);
      await page.keyboard.press('Escape');
    }
    await pick(page, 'Zakupy');
    await page.evaluate(() => ctxMenu(100, 100));
    await page.locator('#menu [data-act="note"]').click();
    await expect(page.locator('#noteT')).toHaveValue('mleko, chleb');
  });

  test('pomoc wymienia skróty notatki', async ({ page }) => {
    await page.evaluate(() => toggleHelp());
    await expect(page.locator('#help')).toContainText('Ctrl+Shift+Enter');
    await expect(page.locator('#help')).toContainText('usuń notatkę');
    await expect(page.locator('#help')).toContainText('> notatka');
  });
});

test.describe('szukanie', () => {
  const S_MD = '# R\n\n- Zakupy\n  > mleko, chleb\n- Mleczarnia\n- Inne\n  > bez trafień\n';

  test('„/” i n / N trafiają też węzeł, który ma słowo tylko w notatce (bez polskich znaków)', async ({ page }) => {
    await loadMap(page, S_MD);
    await page.evaluate(() => search('mlek'));
    expect(await page.evaluate(() => hits.map(id => find(id).n.text))).toEqual(['Zakupy']);
    await page.evaluate(() => search('mle'));
    expect(await page.evaluate(() => hits.map(id => find(id).n.text))).toEqual(['Zakupy', 'Mleczarnia']);
    await page.evaluate(() => search('TRAFIEN'));
    expect(await page.evaluate(() => S().n.text)).toBe('Inne');
  });

  test('lista trafień: dopisek „w notatce” przy trafieniu tylko w notatce', async ({ page }) => {
    await loadMap(page, S_MD);
    await page.evaluate(() => hitList('mle'));
    const rows = await page.$$eval('#srL .pi', r =>
      r.map(x => [x.querySelector('.pt').textContent, x.querySelector('.ps')?.textContent ?? ''])
    );
    expect(rows).toEqual([
      ['Zakupy', 'w notatce · R'],
      ['Mleczarnia', 'R'],
    ]);
  });

  test('drzewko: zawężanie zostawia wiersz z trafieniem w notatce', async ({ page }) => {
    await loadMap(page, S_MD);
    await page.evaluate(() => {
      setView('tree');
      treeFilter('chleb');
    });
    await expect(page.locator('#tree .trw .tt')).toHaveText(['R', 'Zakupy']);
    await expect(page.locator('#tree .trn')).toHaveText('mleko, chleb');
  });
});

test.describe('drzewko', () => {
  const TREE = '# R\n\n- Lista\n  - Zakupy\n    > mleko, chleb\n    > masło\n  - Sprzątanie\n';

  test('cała notatka szara pod wierszem; znika ze zwiniętą gałęzią; stuknięcie otwiera pole pod wierszem', async ({
    page,
  }) => {
    await loadMap(page, TREE);
    await page.evaluate(() => setView('tree'));
    const n = page.locator('#tree .trn');
    await expect(n).toHaveCount(1);
    await expect(n).toHaveText('mleko, chleb\nmasło');
    const row = await page.locator('#tree .trw', { hasText: 'Zakupy' }).boundingBox(),
      nb = await n.boundingBox();
    expect(nb.y).toBeGreaterThanOrEqual(row.y + row.height - 1);
    const [c, f] = await n.evaluate(e => [getComputedStyle(e).color, getComputedStyle(e.previousElementSibling).color]);
    expect(c).not.toBe(f);
    await n.click();
    await expect(page.locator('#noteT')).toHaveValue('mleko, chleb\nmasło');
    const wb = await page.locator('#note').boundingBox();
    expect(wb.y).toBeGreaterThanOrEqual(row.y + row.height - 1);
    await page.keyboard.type('\nser');
    await page.keyboard.press('Escape');
    await expect(n).toHaveText('mleko, chleb\nmasło\nser');
    expect(await page.evaluate(() => trv)).toBe(true);
    await page.evaluate(() => {
      sel = vis().find(n => n.text === 'Lista').id;
      fold();
    });
    await expect(page.locator('#tree .trn')).toHaveCount(0);
  });
});

test.describe('pole notatki', () => {
  test('kliknięcie 📝 otwiera pole z notatką pod węzłem, Esc zapisuje zmianę; jedno Ctrl+Z cofa całą edycję', async ({
    page,
  }) => {
    await loadMap(page, MD);
    const id = await idOf(page, 'Zakupy');
    await page.locator(`#g .n[data-id="${id}"] .nt`).click();
    const t = page.locator('#noteT');
    await expect(t).toBeVisible();
    await expect(t).toBeFocused();
    await expect(t).toHaveValue('mleko, chleb');
    await expect(page.locator('#noteH')).toHaveText('Zakupy');
    /* okienko pod węzłem */
    const nb = await page.locator(`#g .n[data-id="${id}"] rect`).first().boundingBox(),
      wb = await page.locator('#note').boundingBox();
    expect(wb.y).toBeGreaterThan(nb.y + nb.height - 1);
    await t.press('End');
    await t.press('Enter'); /* Enter – nowa linia, pole zostaje */
    await page.keyboard.type('jajka');
    await expect(t).toBeVisible();
    await t.press('Escape');
    await expect(page.locator('#note')).toBeHidden();
    expect(await texts(page)).toBe('# R\n\n- Zakupy\n  > mleko, chleb\n  > jajka\n- Bez notatki\n');
    await page.keyboard.press('Control+z');
    expect(await texts(page)).toBe(MD);
    await page.keyboard.press('Control+Shift+z');
    expect(await texts(page)).toContain('  > jajka\n');
  });

  test('drugie kliknięcie 📝 zamyka i zapisuje (nie otwiera od nowa); trzecie znowu otwiera', async ({ page }) => {
    await loadMap(page, MD);
    const ic = page.locator('#g .nt');
    await ic.click();
    await expect(page.locator('#note')).toBeVisible();
    await page.keyboard.type(' i ser');
    await ic.click();
    await expect(page.locator('#note')).toBeHidden();
    expect(await texts(page)).toContain('  > mleko, chleb i ser\n');
    await ic.click();
    await expect(page.locator('#note')).toBeVisible();
  });

  test('✕ na środku swojego przycisku', async ({ page }) => {
    await loadMap(page, MD);
    await page.evaluate(() => openNote(vis().find(n => n.text === 'Zakupy').id));
    const [b, s] = await page.evaluate(() =>
      [$('noteX'), $('noteX').querySelector('svg')].map(e => e.getBoundingClientRect().toJSON())
    );
    expect(Math.abs(s.x - b.x - (b.right - s.right))).toBeLessThan(1);
    expect(Math.abs(s.y - b.y - (b.bottom - s.bottom))).toBeLessThan(1);
  });

  test('Ctrl+Enter i kliknięcie obok też zapisują i zamykają; bez zmian – bez kroku cofania', async ({ page }) => {
    await loadMap(page, MD);
    const n = await page.evaluate(() => undoS.length);
    await page.evaluate(() => openNote(vis().find(n => n.text === 'Bez notatki').id));
    await page.keyboard.type('nowa');
    await page.keyboard.press('Control+Enter');
    await expect(page.locator('#note')).toBeHidden();
    expect(await texts(page)).toBe(MD.replace('- Bez notatki\n', '- Bez notatki\n  > nowa\n'));
    await page.evaluate(() => openNote(vis().find(n => n.text === 'Zakupy').id));
    await page.keyboard.type(' i masło');
    await page.mouse.click(5, 300); /* tło mapy */
    await expect(page.locator('#note')).toBeHidden();
    expect(await texts(page)).toContain('  > mleko, chleb i masło\n');
    const m = await page.evaluate(() => undoS.length);
    await page.evaluate(() => openNote(vis().find(n => n.text === 'Zakupy').id));
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => undoS.length)).toBe(m);
    expect(m).toBe(n + 2);
  });

  test('klawisze w polu nie działają jak skróty mapy (j, Delete, Tab nie zmieniają mapy)', async ({ page }) => {
    await loadMap(page, MD);
    await page.evaluate(() => openNote(vis().find(n => n.text === 'Zakupy').id));
    await page.keyboard.type('jjdd');
    await page.keyboard.press('Delete');
    expect(await page.evaluate(() => S().n.text)).toBe('Zakupy');
    await page.keyboard.press('Escape');
    expect(await texts(page)).toContain('  > mleko, chlebjjdd\n');
  });

  test('wyczyszczone pole usuwa notatkę i ikonę; delNote usuwa jednym krokiem cofania', async ({ page }) => {
    await loadMap(page, MD);
    await page.evaluate(() => openNote(vis().find(n => n.text === 'Zakupy').id));
    await page.locator('#noteT').fill('  \n ');
    await page.keyboard.press('Escape');
    expect(await texts(page)).toBe('# R\n\n- Zakupy\n- Bez notatki\n');
    await expect(page.locator('#g .nt')).toHaveCount(0);
    await page.keyboard.press('Control+z');
    await expect(page.locator('#g .nt')).toHaveCount(1);
    await page.evaluate(() => delNote(vis().find(n => n.text === 'Zakupy').id));
    expect(await texts(page)).toBe('# R\n\n- Zakupy\n- Bez notatki\n');
    await page.keyboard.press('Control+z');
    expect(await texts(page)).toBe(MD);
  });

  test('notatka korzenia: pole i zapis tuż pod tytułem', async ({ page }) => {
    await loadMap(page, MD);
    await page.evaluate(() => openNote(root.children[0].id));
    await page.keyboard.type('o mapie');
    await page.keyboard.press('Escape');
    expect(await texts(page)).toBe(MD.replace('# R\n', '# R\n> o mapie\n'));
  });

  test('wczytanie innej mapy (np. plik zmieniony na dysku) najpierw zapisuje i zamyka notatkę; Ctrl+Z wraca', async ({
    page,
  }) => {
    await loadMap(page, MD);
    await page.evaluate(() => openNote(vis().find(n => n.text === 'Bez notatki').id));
    await page.keyboard.type('przed');
    await page.evaluate(() => load('# Inna\n\n- x\n'));
    await expect(page.locator('#note')).toBeHidden();
    await page.evaluate(() => undo());
    expect(await texts(page)).toContain('- Bez notatki\n  > przed\n');
  });

  test('schowanie karty zapisuje notatkę bez zamykania pola', async ({ page }) => {
    await loadMap(page, MD);
    await page.evaluate(() => openNote(vis().find(n => n.text === 'Bez notatki').id));
    await page.keyboard.type('w tle');
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await texts(page)).toContain('  > w tle\n');
    await expect(page.locator('#note')).toBeVisible();
  });
});
