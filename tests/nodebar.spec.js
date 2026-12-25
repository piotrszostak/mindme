// Jeden „+” przy zaznaczonym węźle (3.4; pasek nad węzłem usunięty 2026-11-29) i dolny pasek telefonu (3.3 krok 6), także w Firefoksie.
const { test, expect } = require('@playwright/test');
const { open, loadMap, MD, box, texts } = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

const plus = page => page.locator('#plus:visible');
/** środek widocznego „+” */
const plusBox = async page => {
  const r = await page.locator('#plus:visible:not(.grow)').boundingBox(); /* po wyrośnięciu – wcześniej nieklikalny */
  return { ...r, cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
};
const select = (page, t) => page.evaluate(t => go(vis().find(n => n.text === t).id), t);
/** telefon: ikona widoku rozwija menu (3.6), potem pozycja `id` (vmap, vmd, vtree) */
const viewPick = async (page, id) => {
  await page.locator('#bvt').click();
  await page.locator(`#menu [data-act="${id}"]`).click();
};

test.describe('dolny pasek telefonu (3.3 krok 6)', () => {
  const pb = page => page.locator('#pbar');
  const pbBtn = (page, id) => page.locator(`#pbar [data-pb="${id}"]`);
  const ids = page => page.$$eval('#pbar button', bs => bs.map(b => b.dataset.pb));
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    /* „Połączenia” (8.0) włączone – pełny pasek z „Połącz”; bez niego – ext.spec.js */
    await page.evaluate(() => extToggle('rel'));
    await loadMap(page, MD);
  });

  test('na komputerze go nie ma, a przełącznik widoków jest u góry', async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 700 });
    await expect(pb(page)).toBeHidden();
    await expect(page.locator('#views')).toBeVisible();
    await expect(page.locator('#bvt')).toBeHidden();
    for (const id of ['bf', 'bz', 'bp']) await expect(page.locator('#' + id)).toBeVisible();
  });

  /* 2026-12-03: klawiatura zakrywa pasek, nie podnosi go; resizes-content – okno maleje razem z klawiaturą */
  test('klawiatura (okno maleje): pasek zostaje na dole ekranu, także zanim klawiatura się schowa', async ({
    page,
  }) => {
    const bottom = async () => {
      const b = await pb(page).boundingBox();
      return b.y + b.height;
    };
    const y0 = await bottom();
    await select(page, 'Dwa');
    await page.evaluate(() => startEdit(sel));
    await page.setViewportSize({ width: 360, height: 400 }); // klawiatura wysunięta
    await expect(pb(page)).toBeHidden(); // w edycji sama klawiatura
    const ed = await page.locator('#ed').boundingBox();
    expect(ed.y + ed.height).toBeLessThanOrEqual(400); // węzeł w edycji nad klawiaturą
    await page.keyboard.press('Escape'); // koniec edycji – okno jeszcze nie urosło
    await expect(pb(page)).toBeVisible(); // pod klawiaturą, nie na środku ekranu
    await expect.poll(bottom).toBeCloseTo(y0, 0);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.setViewportSize({ width: 360, height: 740 }); // klawiatura schowana
    await expect.poll(bottom).toBeCloseTo(y0, 0);
  });

  test('zmiana wysokości okna bez pisania (pasek adresu, podział ekranu): pasek na dole okna', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 500 });
    const b = await pb(page).boundingBox();
    expect(b.y + b.height).toBeCloseTo(500 - 12, 0);
  });

  test('tryb zależy od zaznaczenia: mapa, węzeł, łączenie; w edycji paska nie ma', async ({ page }) => {
    await expect(page.locator('#views')).toBeHidden();
    await page.evaluate(() => deselect());
    await expect(pb(page)).toHaveAttribute('data-mode', 'mapa');
    // jeden pasek z zaznaczeniem i bez (2026-11-30); „Układ” i „Dopasuj” w „Więcej” (2026-12-02)
    const BAR = ['add', 'paste', 'edit', 'link', 'del', 'menu'];
    expect(await ids(page)).toEqual(BAR);
    for (const id of ['edit', 'link', 'del']) await expect(pbBtn(page, id)).toBeDisabled();
    for (const id of ['add', 'paste', 'menu']) await expect(pbBtn(page, id)).toBeEnabled();
    await select(page, 'Jeden');
    await expect(pb(page)).toHaveAttribute('data-mode', 'węzeł');
    expect(await ids(page)).toEqual(BAR); // bez „Zwiń” węzła
    for (const id of ['edit', 'link', 'del']) await expect(pbBtn(page, id)).toBeEnabled();
    await expect(pbBtn(page, 'add')).toContainText('Dodaj'); // podpis pod ikoną
    const below = () => page.evaluate(() => bottomIn($('sv').getBoundingClientRect()));
    expect(await below()).toBeGreaterThan(0); // dopasowanie widoku omija pasek
    await page.evaluate(() => startEdit(sel));
    await expect(pb(page)).toHaveAttribute('data-mode', 'edycja');
    await expect(pb(page)).toBeHidden(); // sama klawiatura
    expect(await ids(page)).toEqual([]);
    expect(await below()).toBe(0); // bez paska nic dołu mapy nie zasłania
    await page.keyboard.press('Enter'); // Enter zatwierdza
    await expect(pb(page)).toHaveAttribute('data-mode', 'węzeł');
    await expect(pb(page)).toBeVisible();
  });

  test('pasek – wyspa nad mapą na dole ekranu; mapa sięga pod niego (paska stanu na telefonie nie ma)', async ({
    page,
  }) => {
    const b = await pb(page).boundingBox(),
      sv = await page.locator('#sv').boundingBox();
    // wyspa jak górne: 12 px od krawędzi ekranu z każdej strony (2026-12-03)
    expect(b.y + b.height).toBeCloseTo(page.viewportSize().height - 12, 0);
    expect(b.x).toBeCloseTo(12, 0);
    expect(b.width).toBeCloseTo(360 - 24, 0);
    // górne wyspy: ten sam odstęp z góry i z boków (wcześniej 8 px z góry, 6 px z boków)
    const tl = await page.locator('#tl').boundingBox(),
      tr = await page.locator('#tr').boundingBox();
    expect([tl.x, tl.y, 360 - (tr.x + tr.width), tr.y].map(Math.round)).toEqual([12, 12, 12, 12]);
    // mapa do dołu ekranu, widać ją wokół paska jak wokół górnych wysp (2026-12-03; wcześniej kończyła się nad paskiem)
    expect(sv.y + sv.height).toBeCloseTo(page.viewportSize().height, 0);
    await expect(page.locator('#st')).toBeHidden();
    // dopasowanie („=”) kładzie mapę nad paskiem, nie pod nim
    await page.keyboard.press('=');
    const nodes = await page.$$eval('#g .n rect', rs => rs.map(r => r.getBoundingClientRect().bottom));
    expect(Math.max(...nodes)).toBeLessThanOrEqual(b.y - 12);
  });

  test('„Dodaj” otwiera nad paskiem menu Brat / Dziecko; dodają węzeł i edytują', async ({ page }) => {
    await select(page, 'Dwa');
    await pbBtn(page, 'add').click();
    const top = (await pb(page).boundingBox()).y,
      m = await page.locator('#menu').boundingBox();
    expect(m.y + m.height).toBeLessThanOrEqual(top);
    expect(await page.locator('#menu .mi span').allInnerTexts()).toEqual(['Brat', 'Dziecko']);
    await page.locator('#menu [data-act="child"]').click();
    expect(await page.evaluate(() => !!editing && S().p.text)).toBe('Dwa');
    await page.keyboard.type('nowe dziecko');
    await page.keyboard.press('Enter');
    await select(page, 'Dwa');
    await pbBtn(page, 'add').click();
    await page.locator('#menu [data-act="sib"]').click();
    expect(await page.evaluate(() => !!editing && S().p.text)).toBe('Środek');
    await page.keyboard.type('nowy brat');
    await page.keyboard.press('Enter');
    expect(await texts(page)).toBe(
      '# Środek\n\n- Jeden\n  - 1a\n  - 1b\n- Dwa\n  - nowe dziecko\n- nowy brat\n- Trzy\n'
    );
  });

  /* 2026-12-03: do zwiniętej gałęzi nie da się dodać dziecka */
  test('zwinięty węzeł: „Dziecko” w „Dodaj” i „Jako dziecko” w „Wklej” wyłączone, „Brat” działa', async ({ page }) => {
    await page.evaluate(() => {
      vis().find(n => n.text === 'Jeden').collapsed = true;
      render();
    });
    await select(page, 'Jeden');
    await pbBtn(page, 'add').click();
    await expect(page.locator('#menu [data-act="child"]')).toBeDisabled();
    await expect(page.locator('#menu [data-act="sib"]')).toBeEnabled();
    await pbBtn(page, 'add').click(); // drugie kliknięcie zamyka
    await pbBtn(page, 'paste').click();
    await expect(page.locator('#menu [data-act="pb-pchild"]')).toBeDisabled();
    await expect(page.locator('#menu [data-act="pb-psib"]')).toBeEnabled();
  });

  test('menu „Dodaj” i „Wklej”: ikony w jednej kolumnie stałej szerokości, tekst zaczyna się w jednym miejscu', async ({
    page,
  }) => {
    await select(page, 'Jeden');
    for (const id of ['add', 'paste']) {
      await pbBtn(page, id).click();
      const xs = await page.$$eval('#menu .mi', bs =>
        bs.map(b => {
          const s = b.querySelector('svg').getBoundingClientRect(),
            t = b.querySelector('span').getBoundingClientRect();
          return [Math.round(s.left), Math.round(s.width), Math.round(t.left)];
        })
      );
      expect(xs.length).toBe(2);
      expect(new Set(xs.map(x => x.join())).size).toBe(1); // ta sama kolumna ikony i początek tekstu
      await page.evaluate(() => closeMenu());
    }
  });

  test('przyciski węzła wykonują czynność: Edytuj, Wklej jako dziecko, Usuń (bez schowka, cofa górny pasek)', async ({
    page,
  }) => {
    await select(page, 'Trzy');
    await pbBtn(page, 'edit').click();
    await expect(pb(page)).toHaveAttribute('data-mode', 'edycja');
    await page.keyboard.press('Enter');
    /* „Wklej”: jak w menu podręcznym; bez dostępu do schowka systemowego – gałąź skopiowana w mapie */
    await page.evaluate(
      () => (navigator.clipboard.read = navigator.clipboard.readText = () => Promise.reject(new Error('brak')))
    );
    await select(page, 'Trzy');
    await page.evaluate(() => copy());
    await select(page, 'Dwa');
    await expect(pbBtn(page, 'paste')).toBeEnabled();
    await pbBtn(page, 'paste').click();
    await page.locator('#menu [data-act="pb-pchild"]').click(); // menu: jako brat / jako dziecko
    await expect.poll(() => page.evaluate(() => vis().filter(n => n.text === 'Trzy').length)).toBe(2);
    expect(await page.evaluate(() => S().p.text)).toBe('Dwa'); // wklejona gałąź jest dzieckiem „Dwa”
    await page.locator('#bu').click();
    const before = await page.evaluate(() => serialize(root));
    await page.evaluate(() => (yank = null));
    await select(page, 'Trzy');
    await pbBtn(page, 'del').click();
    expect(await page.evaluate(() => serialize(root))).not.toContain('Trzy');
    expect(await page.evaluate(() => yank)).toBeFalsy();
    await page.locator('#bu').click(); // „Cofnij” na górnym pasku
    expect(await page.evaluate(() => serialize(root))).toBe(before);
  });

  /* wąskie okno komputera (Brave pod http://10.0.0.x – bez schowka): „Wklej” myszą pokazywało pusty dymek,
     bo `toastText` wycinał jedyne zdanie z „Ctrl+V” (2026-12-03) */
  test('Wklej myszą bez dostępu do schowka i bez gałęzi – dymek mówi, co zrobić (nie jest pusty)', async ({ page }) => {
    await page.evaluate(() => {
      navigator.clipboard.read = navigator.clipboard.readText = () => Promise.reject(new Error('brak'));
      yank = null;
      deselect();
      render();
    });
    await pbBtn(page, 'paste').click();
    await expect(page.locator('#toast')).toBeVisible();
    await expect(page.locator('#toast')).toContainText('schowka');
  });

  test('pusty po wycięciu skrótów tekst dymka – zostaje cały, dymek nigdy nie jest pusty', async ({ page }) => {
    expect(await page.evaluate(() => toastText('wklej przez Ctrl+V'))).toBe('Wklej przez Ctrl+V');
    expect(await page.evaluate(() => toastText('Zapisano · Ctrl+S zapisuje'))).toBe('Zapisano');
  });

  test('Dodaj i Wklej – menu brat / dziecko (bez zaznaczenia od razu nowy korzeń); Więcej → Mapa: Układ, Dopasuj, Zwiń / Rozwiń wszystko, Wygląd', async ({
    page,
  }) => {
    const m = id => page.locator(`#menu [data-act="${id}"]`);
    await page.evaluate(() => deselect());
    await pbBtn(page, 'add').click(); // bez zaznaczenia bez menu: od razu nowy korzeń obok obecnego i edycja (2026-12-02)
    await expect(page.locator('#menu')).toBeHidden();
    expect(await page.evaluate(() => !!editing && S().p === root && root.children.length)).toBe(2);
    await page.keyboard.type('Drugi');
    await page.keyboard.press('Enter');
    expect(await texts(page)).toMatch(/^# Środek\n[^]*- Trzy\n\n# Drugi\n+$/);
    await select(page, 'Jeden');
    await pbBtn(page, 'add').click();
    for (const id of ['sib', 'child']) await expect(m(id)).toBeEnabled();
    await expect(m('sib').locator('span')).toHaveText('Brat');
    await page.evaluate(() => closeMenu());
    await select(page, 'Drugi');
    await pbBtn(page, 'add').click();
    await expect(m('sib').locator('span')).toHaveText('Nowy korzeń'); // przy korzeniu brat to nowy korzeń
    await expect(m('sib').locator('.ms')).toHaveText('osobna mapa obok');
    await expect(m('child').locator('.ms')).toHaveText('poziom niżej');
    await page.evaluate(() => closeMenu());
    // Wklej: jako brat albo dziecko; przy korzeniu brat = nowy korzeń; bez zaznaczenia od razu nowy korzeń
    await select(page, 'Trzy');
    await page.evaluate(() => copy());
    await select(page, 'Drugi');
    await pbBtn(page, 'paste').click();
    expect(await page.locator('#menu .mi span').allInnerTexts()).toEqual(['Jako nowy korzeń', 'Jako dziecko']);
    expect(await page.locator('#menu .mi .ms').allInnerTexts()).toEqual(['osobna mapa obok', 'poziom niżej']);
    await expect(m('pb-pchild')).toBeEnabled();
    await m('pb-psib').click();
    await expect.poll(() => page.evaluate(() => root.children.map(n => n.text))).toEqual(['Środek', 'Drugi', 'Trzy']);
    await select(page, 'Jeden');
    await pbBtn(page, 'paste').click();
    await expect(m('pb-psib').locator('span')).toHaveText('Jako brat');
    await expect(m('pb-psib').locator('.ms')).toHaveText('ten sam poziom');
    await m('pb-psib').click();
    await expect
      .poll(() => page.evaluate(() => root.children[0].children.map(n => n.text)))
      .toEqual(['Jeden', 'Trzy', 'Dwa', 'Trzy']);
    await page.evaluate(() => deselect());
    await pbBtn(page, 'paste').click(); // bez menu: wklejona gałąź to nowy korzeń na końcu
    await expect(page.locator('#menu')).toBeHidden();
    await expect
      .poll(() => page.evaluate(() => root.children.map(n => n.text)))
      .toEqual(['Środek', 'Drugi', 'Trzy', 'Trzy']);
    // Więcej → Mapa → Układ: w tym samym panelu pod wierszem „Układ” rząd czterech kafelków, bieżący wyróżniony;
    // górna krawędź panelu stoi, reszta zjeżdża w dół (prośba użytkownika 2026-12-04; wcześniej nad wierszem)
    await pbBtn(page, 'menu').click();
    await expect(m('lay-right')).toBeHidden(); // zwinięte, dopóki nie stukniesz „Układ”
    const top0 = (await page.locator('#menu').boundingBox()).y,
      fit0 = (await m('fit').boundingBox()).y;
    await m('pb-lay').click();
    await page.waitForTimeout(400);
    expect((await page.locator('#menu').boundingBox()).y).toBeCloseTo(top0, 0); // panel nie rośnie w górę
    expect((await m('fit').boundingBox()).y).toBeGreaterThan(fit0 + 20); // pozycja pod „Układ” zjechała w dół
    await expect(page.locator('#menu')).toHaveClass(/sheet/); // panel został
    await expect(m('lay-right')).toHaveClass(/on/);
    const row = await m('pb-lay').boundingBox();
    const tiles = [];
    for (const d of ['right', 'left', 'both', 'down']) tiles.push(await m('lay-' + d).boundingBox());
    for (const t of tiles) {
      expect(Math.abs(t.y - tiles[0].y)).toBeLessThan(1); // jeden rząd
      expect(t.y).toBeGreaterThanOrEqual(row.y + row.height - 1); // pod wierszem „Układ”
    }
    const lm = await page.locator('#menu').boundingBox();
    expect(lm.y + lm.height).toBeLessThanOrEqual((await pb(page).boundingBox()).y);
    await m('lay-down').click();
    expect(await page.evaluate(() => dir)).toBe('down');
    // Więcej → Mapa → Dopasuj
    await page.evaluate(() => (tx = ty = 300));
    await pbBtn(page, 'menu').click();
    await m('fit').click();
    expect(await page.evaluate(() => tx !== 300 || ty !== 300)).toBe(true);
    // Więcej → Mapa: nic nie jest zwinięte – „Zwiń wszystko”
    await pbBtn(page, 'menu').click();
    await expect(page.locator('#menu')).toContainText('Mapa');
    await expect(m('unfoldall')).toHaveCount(0);
    await m('foldall').click();
    expect(await page.evaluate(() => find(vis().find(n => n.text === 'Jeden').id).n.collapsed)).toBe(true);
    await pbBtn(page, 'menu').click();
    await expect(m('foldall')).toHaveCount(0);
    await m('unfoldall').click();
    expect(await page.evaluate(() => vis().some(n => n.text === '1a'))).toBe(true);
    // choć jeden zwinięty węzeł (także głęboko) – „Rozwiń wszystko”
    await select(page, 'Jeden');
    await page.evaluate(() => fold(true));
    await pbBtn(page, 'menu').click();
    await expect(m('foldall')).toHaveCount(0);
    await expect(m('unfoldall')).toBeEnabled();
    await page.evaluate(() => closeMenu());
    await pbBtn(page, 'menu').click();
    await m('side').click();
    await expect(page.locator('#side')).toHaveClass(/open/);
  });

  test('Cofnij / Ponów na górnej wyspie szare, gdy nie ma czego cofnąć / ponowić', async ({ page }) => {
    const bu = page.locator('#bu'),
      br = page.locator('#br');
    await page.evaluate(() => {
      undoS.length = 0;
      redoS.length = 0;
      render(true);
    });
    await expect(bu).toBeDisabled();
    await expect(br).toBeDisabled();
    await select(page, 'Trzy');
    await pbBtn(page, 'del').click();
    await expect(bu).toBeEnabled();
    await expect(br).toBeDisabled();
    await bu.click();
    await expect(bu).toBeDisabled();
    await expect(br).toBeEnabled();
    await br.click();
    await expect(bu).toBeEnabled();
    await expect(br).toBeDisabled();
    await page.keyboard.press('Control+z'); // klawisz też odświeża
    await expect(bu).toBeDisabled();
    // w widoku .md przyciski cofają tekst: oba szare, dopóki nic nie zmieniono (liczniki – mdbar.spec.js)
    await viewPick(page, 'vmd');
    await expect(bu).toBeDisabled();
    await expect(br).toBeDisabled();
    await viewPick(page, 'vmap');
    await expect(br).toBeEnabled();
    await expect(bu).toBeDisabled();
  });

  test('dymek: wielka litera, bez skrótów; po usunięciu „Cofnij”; po przeniesieniu bez dymka; pasek stanu bez zmian', async ({
    page,
  }) => {
    const toast = page.locator('#toast');
    await select(page, 'Dwa');
    await pbBtn(page, 'del').click();
    await expect(toast).toBeVisible();
    await expect(toast).toHaveText(/^Usunięto/);
    await expect(toast).not.toContainText('Ctrl');
    await expect(page.locator('#info')).toHaveText('usunięto (Ctrl+Z – cofnij)'); // pasek stanu (komputer) bez zmian
    const undoB = toast.getByRole('button', { name: 'Cofnij' });
    await expect(undoB).toBeVisible();
    await undoB.click();
    expect(await texts(page)).toContain('- Dwa');
    await expect(toast).toBeHidden();
    // inne komunikaty: wielka litera, bez „(Ctrl+…)”, bez przycisku
    await page.evaluate(() => info('połączono z „X” (Ctrl+Z – cofnij)'));
    await expect(toast).toHaveText('Połączono z „X”');
    await expect(toast.locator('button')).toHaveCount(0);
    await page.evaluate(() => info('wczytano plik z dysku · Ctrl+Z przywraca twoje zmiany'));
    await expect(toast).toHaveText('Wczytano plik z dysku');
    await page.evaluate(() => info('', true));
    await page.evaluate(() => toast(''));
    // przeniesienie: „Przenieś do…”, w górę / w dół, przeciąganie – bez dymka
    await select(page, 'Trzy');
    await page.evaluate(() => moveTo(vis().find(n => n.text === 'Jeden').id));
    await page.evaluate(() => moveSib(-1));
    await expect(toast).toBeHidden();
    await expect(page.locator('#info')).toContainText('przeniesiono do'); // pasek stanu dalej mówi
    const a = await box(page, 'Dwa'),
      b = await box(page, '1a');
    await page.mouse.move(a.cx, a.cy);
    await page.mouse.down();
    await page.mouse.move(a.cx + 15, a.cy + 5, { steps: 3 });
    await page.mouse.move(b.x + b.w * 0.85, b.cy, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => page.evaluate(() => S()?.p.text)).toBe('1a');
    await expect(page.locator('#info')).toContainText('przeniesiono');
    await expect(toast).toBeHidden();
  });

  /* „Cofnij” w dymku cofało ostatnią zmianę, nie usunięcie (persony 2026-12-03, znane problemy 1):
     dymek z „Cofnij” znika, gdy historia cofania się zmieni (nowa zmiana, cofnięcie) */
  /* usunięcie połączenia bez „Cofnij” w dymku (persony 2026-12-03, znane problemy 7) */
  test('po usunięciu połączeń dymek ma „Cofnij”, które przywraca połączenie', async ({ page }) => {
    const toast = page.locator('#toast');
    await select(page, 'Dwa');
    await page.evaluate(() => connect(vis().find(n => n.text === 'Trzy').id));
    await page.evaluate(() => toast(''));
    expect(await page.evaluate(() => relCount(S().n))).toBe(1);
    await page.evaluate(() => unlink());
    expect(await page.evaluate(() => relCount(S().n))).toBe(0);
    await expect(toast).toHaveText(/^Usunięto połączenia/);
    const undoB = toast.getByRole('button', { name: 'Cofnij' });
    await expect(undoB).toBeVisible();
    await undoB.click();
    await expect(toast).toBeHidden();
    expect(await page.evaluate(() => relCount(vis().find(n => n.text === 'Dwa')))).toBe(1);
  });

  test('dymek „Usunięto” znika po następnej zmianie i po cofnięciu', async ({ page }) => {
    const toast = page.locator('#toast');
    await select(page, 'Dwa');
    await pbBtn(page, 'del').click();
    await expect(toast.getByRole('button', { name: 'Cofnij' })).toBeVisible();
    await page.evaluate(() => {
      snap();
      vis().find(n => n.text === 'Trzy').text = 'Inny';
      changed();
    });
    await expect(toast).toBeHidden();
    expect(await texts(page)).toContain('- Inny');
    // cofnięcie paskiem: dymek znika, inaczej jego „Cofnij” cofnęłoby o krok za dużo
    await select(page, 'Inny');
    await pbBtn(page, 'del').click();
    await expect(toast.getByRole('button', { name: 'Cofnij' })).toBeVisible();
    await page.evaluate(() => undo());
    await expect(toast).toBeHidden();
    expect(await texts(page)).toContain('- Inny');
  });

  test('6 przycisków mieści się na 360 px', async ({ page }) => {
    const bar = await pb(page).boundingBox();
    for (const b of await page.locator('#pbar button').all()) {
      const r = await b.boundingBox();
      expect(r.x).toBeGreaterThanOrEqual(bar.x);
      expect(r.x + r.width).toBeLessThanOrEqual(bar.x + bar.width + 0.5);
      expect(await b.evaluate(e => e.scrollWidth <= e.clientWidth + 1)).toBe(true); // podpis nie wystaje
    }
  });

  test('„Połącz”: pasek w trybie „łączenie” z „Anuluj”; stuknięcie w węzeł łączy', async ({ page }) => {
    await select(page, 'Dwa');
    await pbBtn(page, 'link').click();
    await expect(pb(page)).toHaveAttribute('data-mode', 'łączenie');
    expect(await ids(page)).toEqual(['cancel']);
    /* bez paska stanu napis „wybierz węzeł docelowy” jest w dymku nad dolnym paskiem – do końca wybierania */
    const toast = page.locator('#toast');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText('węzeł docelowy dla „Dwa”');
    expect((await toast.boundingBox()).y + (await toast.boundingBox()).height).toBeLessThanOrEqual(
      (await pb(page).boundingBox()).y
    );
    await page.waitForTimeout(3600);
    await expect(toast).toBeVisible(); // zwykły komunikat znika po 3 s, ten nie
    await pbBtn(page, 'cancel').click();
    await expect(pb(page)).toHaveAttribute('data-mode', 'węzeł');
    await pbBtn(page, 'link').click();
    const b = await box(page, 'Trzy');
    await page.mouse.click(b.cx, b.cy);
    await expect(pb(page)).toHaveAttribute('data-mode', 'węzeł');
    expect(await page.evaluate(() => serialize(root))).toMatch(
      /- Dwa <!--id:k\w+--> <!--rel:(k\w+)-->\n- Trzy <!--id:\1-->/
    );
  });

  test('„Więcej” otwiera menu podręczne nad paskiem (tam też Zwiń / Rozwiń węzła)', async ({ page }) => {
    await select(page, 'Jeden');
    await pbBtn(page, 'menu').click();
    await expect(page.locator('#menu .msh b')).toHaveText('Węzeł: Jeden'); // tytuł panelu zamiast „Więcej” (2026-12-04)
    await expect(page.locator('#menu .mh')).toHaveText(['Mapa']);
    const top = (await pb(page).boundingBox()).y;
    const m = await page.locator('#menu').boundingBox();
    expect(m.y + m.height).toBeLessThanOrEqual(top);
    await expect(page.locator('#menu [data-act="fold"]')).toBeVisible();
    // sekcja „Mapa”: Układ, Dopasuj, Zwiń / Rozwiń wszystko, Wygląd mapy – na końcu menu
    const acts = await page.$$eval('#menu .mi', bs => bs.map(b => b.dataset.act));
    expect(acts.slice(-4)).toEqual(['pb-lay', 'fit', 'foldall', 'side']);
    await expect(page.locator('#menu [data-act="pb-lay"] span')).toHaveText('Układ');
    await page.evaluate(() => closeMenu());
    await page.evaluate(() => deselect());
    await pbBtn(page, 'menu').click();
    expect((await page.locator('#menu').boundingBox()).y).toBeLessThan(top);
  });

  test('przytrzymanie tła: nie odznacza, otwiera „Więcej”; przytrzymanie węzła – ten sam panel dla węzła', async ({
    page,
  }) => {
    /** palec: wciśnięcie, 650 ms, puszczenie (jak w touch.spec.js) */
    const hold = (x, y) =>
      page.evaluate(
        ([x, y]) =>
          new Promise(res => {
            const ev = (/** @type {string} */ type, /** @type {Element} */ t) =>
              t.dispatchEvent(
                new PointerEvent(type, {
                  pointerType: 'touch',
                  pointerId: 7,
                  isPrimary: true,
                  bubbles: true,
                  cancelable: true,
                  clientX: x,
                  clientY: y,
                  button: 0,
                })
              );
            ev('pointerdown', document.elementFromPoint(x, y));
            setTimeout(() => {
              ev('pointerup', document.getElementById('sv'));
              res(0);
            }, 650);
          }),
        [x, y]
      );
    const menuBox = () => page.locator('#menu').boundingBox();
    const heads = page.locator('#menu .msh b'); // tytuł panelu: węzeł albo jego brak (2026-12-04)
    /** miejsce i treść menu „Więcej” otwartego palcem przyciskiem paska (po dotyku pozycje są większe – `pt-touch`) */
    const viaButton = async () => {
      await page.$eval('#pbar [data-pb="menu"]', b => {
        b.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }));
        /** @type {HTMLElement} */ (b).click();
      });
      const r = [await menuBox(), await page.locator('#menu').innerText()];
      await page.evaluate(() => closeMenu());
      await page.waitForTimeout(450);
      return r;
    };
    const sv = await page.locator('#sv').boundingBox();
    // tło z zaznaczeniem: zaznaczenie zostaje, to samo menu „Więcej” w tym samym miejscu
    await select(page, 'Jeden');
    const [ref, refText] = await viaButton();
    await hold(sv.x + 15, sv.y + 60);
    await expect(page.locator('#menu')).toBeVisible();
    expect(await page.evaluate(() => S()?.n.text)).toBe('Jeden');
    await expect(heads).toHaveText('Węzeł: Jeden');
    expect(await page.locator('#menu').innerText()).toBe(refText);
    expect(await menuBox()).toEqual(ref);
    await page.evaluate(() => closeMenu());
    // tło bez zaznaczenia: menu „Więcej” całej mapy, też nad przyciskiem
    await page.evaluate(() => deselect());
    const [ref2, refText2] = await viaButton();
    await hold(sv.x + 15, sv.y + 60);
    await expect(heads).toHaveText('Brak zaznaczenia');
    expect(await page.locator('#menu').innerText()).toBe(refText2);
    expect(await menuBox()).toEqual(ref2);
    await page.evaluate(() => closeMenu());
    // węzeł: zaznacza go i otwiera ten sam panel „Więcej” (przegląd UX 2026-12-04; wcześniej menu przy palcu)
    await page.waitForTimeout(450);
    const b = await box(page, 'Trzy');
    await hold(b.cx, b.cy);
    expect(await page.evaluate(() => S()?.n.text)).toBe('Trzy');
    await expect(heads).toHaveText('Węzeł: Trzy');
    /* to samo miejsce nad paskiem; wysokość inna – bez dzieci „Zwiń” jest szare, na dole (karta 2026-12-04) */
    const t = await menuBox();
    expect([t.x, t.width, t.y + t.height]).toEqual([ref.x, ref.width, ref.y + ref.height]);
  });

  test('górny pasek: ☰ | Cofnij, Ponów | nazwa pliku z kropką | przełącznik widoku | Szukaj; bez Dopasuj, Zwiń wszystko i „Aa”', async ({
    page,
  }) => {
    const shown = await page.$$eval('#top button', bs => bs.filter(b => b.offsetParent).map(b => b.id));
    expect(shown).toEqual(['bm', 'bu', 'br', 'bvt', 'srBtn']);
    const x = async sel => (await page.locator(sel).boundingBox()).x;
    const order = [];
    for (const id of ['#bm', '#bu', '#br', '#fn', '#dot', '#bvt', '#srBtn']) order.push(await x(id));
    expect([...order].sort((a, b) => a - b)).toEqual(order); // kolejność od lewej
    expect(await x('#srBtn')).toBeGreaterThan(300); // Szukaj przy prawej krawędzi
    const bvt = page.locator('#bvt'),
      name = page.locator('#fnT');
    await expect(name).toHaveText('Środek.md'); // bez pliku: tytuł pierwszego korzenia
    await expect(bvt).toHaveText(''); // sama ikona bieżącego widoku (3.6)
    await expect(bvt).toHaveAttribute('aria-label', 'Widok: Mapa');
    await expect(bvt.locator('svg.ic')).toHaveCount(1);
    expect(await page.locator('#fn').evaluate(e => !e.closest('.island'))).toBe(true); // nazwa na tle mapy, poza wyspą
    expect(await bvt.evaluate(e => e.closest('.island') === $('srBtn').closest('.island'))).toBe(true); // obok lupy
    await viewPick(page, 'vmd');
    expect(await page.evaluate(() => tv)).toBe(true);
    await expect(pb(page)).toBeHidden(); // w widoku .md własny pasek
    await expect(bvt).toHaveText('');
    await expect(bvt).toBeVisible();
    // w .md lupa zostaje i otwiera szukanie w tekście zamiast palety
    const sb = page.locator('#srBtn');
    await expect(sb).toBeVisible();
    await expect(sb).toHaveAttribute('aria-label', 'Szukaj w tekście (Ctrl+F)');
    await sb.click();
    await expect(page.locator('#mdFind')).toBeVisible();
    await expect(page.locator('#srRes')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(page.locator('#mdFind')).toBeHidden();
    await expect(bvt).toHaveAttribute('aria-label', 'Widok: Tekst Markdown (.md)');
    await expect(name).toHaveText('Środek.md'); // nazwa pliku także w widoku .md
    await viewPick(page, 'vmap');
    expect(await page.evaluate(() => tv)).toBe(false);
    await expect(bvt).toHaveAttribute('aria-label', 'Widok: Mapa');
    await expect(pb(page)).toBeVisible();
    const l = await page.locator('#tl').boundingBox(),
      r = await page.locator('#tr').boundingBox();
    expect(l.x + l.width).toBeLessThan(r.x); // wyspy się nie nakładają
  });

  test('nazwa pliku to zwykły napis, nie przycisk; stuknięcie pokazuje stan zapisu', async ({ page }) => {
    const fn = page.locator('#fn');
    expect(await fn.evaluate(e => e.tagName)).toBe('SPAN');
    expect(await fn.evaluate(e => !!e.closest('button') || e.querySelector('button') !== null)).toBe(false);
    await expect(fn).not.toHaveAttribute('role', 'button');
    await expect(fn).not.toHaveAttribute('tabindex', /.*/);
    await expect(page.getByRole('button', { name: /Środek\.md/ })).toHaveCount(0);
    await page.evaluate(() => info('', true));
    await fn.click();
    await expect(page.locator('#toast')).toBeVisible();
    await expect(page.locator('#toast')).toHaveText(await page.locator('#dot').getAttribute('aria-label'));
  });

  test('kropka zapisu: zmiana mapy – czeka na zapis, po autozapisie – w przeglądarce, po zapisie do pliku – w pliku', async ({
    page,
  }) => {
    const dot = page.locator('#dot');
    await expect(dot).toBeVisible();
    await expect(dot).toHaveAttribute('role', 'img');
    await page.evaluate(() => {
      snap();
      root.children[0].text = 'Plan';
      changed();
    });
    await expect(dot).toHaveAttribute('data-k', 'dirty');
    await expect(dot).toHaveAttribute('aria-label', 'Zmiany czekają na zapis…');
    const ring = await dot.evaluate(e => getComputedStyle(e).backgroundColor);
    await expect(dot).toHaveAttribute('data-k', 'local'); // autozapis po 500 ms
    await expect(dot).toHaveAttribute('aria-label', /Zapisano w przeglądarce/);
    await expect(page.locator('#fn')).toHaveAttribute('title', /Zapisano w przeglądarce/);
    const blue = await dot.evaluate(e => getComputedStyle(e).backgroundColor);
    expect(blue).not.toBe(ring);
    await page.evaluate(() => {
      const f = { lastModified: 0, text: async () => '' };
      fh = /** @type {any} */ ({
        name: 'Plan.md',
        getFile: async () => f,
        createWritable: async () => ({ write: async () => {}, close: async () => {} }),
      });
      lastMod = 0;
      return save();
    });
    await expect(dot).toHaveAttribute('data-k', 'file');
    await expect(dot).toHaveAttribute('aria-label', 'Zapisano w pliku Plan.md');
    await expect(page.locator('#fnT')).toHaveText('Plan.md');
    expect(await dot.evaluate(e => getComputedStyle(e).backgroundColor)).not.toBe(blue);
    await page.evaluate(async () => {
      dirty = true; // plik zmieniony na dysku przy niezapisanych zmianach – konflikt
      const prev = askRes;
      askRes = /** @type {any} */ (() => {}); // inne pytanie otwarte – bez okienka
      await diskAsk({ t: '# Inny\n', mod: 10 });
      askRes = prev;
    });
    await expect(dot).toHaveAttribute('data-k', 'err');
    await expect(dot).toHaveAttribute('aria-label', 'Nie zapisano: plik zmieniony na dysku – Ctrl+S');
  });

  test('nazwa pliku odświeża się po zmianie tytułu i pliku; długa obcięta wielokropkiem', async ({ page }) => {
    const bvt = page.locator('#fnT'),
      tl = page.locator('#tl'),
      tr = page.locator('#tr');
    await select(page, 'Środek');
    await page.evaluate(() => startEdit(sel));
    await page.keyboard.press('Control+a');
    await page.keyboard.type('Projekt domu');
    await page.keyboard.press('Enter');
    await expect(bvt).toHaveText('Projekt domu.md'); // zmiana tytułu
    await page.evaluate(() => {
      fh = { name: 'Bardzo długa nazwa pliku z notatkami o remoncie.md' }; // jak po „Otwórz” / „Zapisz jako”
      render();
    });
    await expect(bvt).toHaveText('Bardzo długa nazwa pliku z notatkami o remoncie.md');
    const v = bvt;
    expect(await v.evaluate(e => e.scrollWidth > e.clientWidth)).toBe(true); // wielokropek, nie szerszy pasek
    expect(await v.evaluate(e => getComputedStyle(e).textOverflow)).toBe('ellipsis');
    const l = await tl.boundingBox(),
      r = await tr.boundingBox();
    expect(l.x + l.width).toBeLessThan(r.x); // pasek się nie rozpycha
    expect(r.x + r.width).toBeLessThanOrEqual(360);
    await page.evaluate(() => newMap('')); // nowa mapa bez pliku – znów tytuł korzenia
    await expect(bvt).toHaveText('Nowa mapa.md');
    await page.evaluate(() => {
      root.children[0].text = '';
      render();
    });
    await expect(bvt).toHaveText('.md'); // pusty tytuł
  });

  /* karta 2026-12-04: panel wyglądu stoi nad paskiem, jak „Więcej” (wcześniej pasek się chował) */
  test('otwarty panel wyglądu nie chowa paska', async ({ page }) => {
    await page.evaluate(() => deselect());
    await page.evaluate(() => toggleSide());
    await expect(page.locator('#side')).toHaveClass(/open/);
    await expect(pb(page)).toBeVisible();
  });
});

test.describe('przycisk „+” przy węźle', () => {
  const MAP = '# R\n- a\n  - a1\n- b\n- c\n';
  /** @param {string} d */
  const withLayout = d => MAP.replace('\n', `\n<!--layout:${d}-->\n`);

  test('tylko przy zaznaczonym węźle, jeden; paska nad węzłem nie ma', async ({ page }) => {
    await loadMap(page, MAP);
    await page.evaluate(() => deselect());
    await expect(page.locator('.plus:visible')).toHaveCount(0);
    for (const t of ['R', 'b']) {
      await select(page, t);
      await expect(page.locator('.plus:visible')).toHaveCount(1);
    }
    await expect(page.locator('#nbar')).toHaveCount(0);
    expect(await plus(page).getAttribute('aria-label')).toBe('Dodaj dziecko');
    expect(await plus(page).getAttribute('data-tip')).toBe('Dodaj dziecko (Tab, a)');
  });

  /* 2026-12-03: do zwiniętej gałęzi nie da się dodać dziecka */
  test('zwinięty węzeł: klik „+” odmawia z komunikatem, menu po przeciągnięciu ma „Dodaj dziecko” wyłączone', async ({
    page,
  }) => {
    await loadMap(page, '# R\n- a <!--c-->\n  - a1\n- b\n');
    await select(page, 'a');
    await plus(page).click();
    expect(await texts(page)).toBe('# R\n\n- a <!--c-->\n  - a1\n- b\n');
    await expect(page.locator('#info')).toHaveText('gałąź zwinięta – rozwiń ją, żeby dodać');
    expect(await page.evaluate(() => !!editing)).toBe(false);
    await page.evaluate(() => plusMenu(200, 200, false));
    await expect(page.locator('#menu [data-act="child"]')).toBeDisabled();
    await expect(page.locator('#menu [data-act="sib"]')).toBeEnabled();
    await expect(page.locator('#menu [data-act="paste"]')).toBeDisabled();
  });

  for (const d of ['right', 'left', 'both', 'down'])
    test(`układ ${d}: „+” po stronie dzieci, na środku węzła`, async ({ page }) => {
      await loadMap(page, d === 'right' ? MAP : withLayout(d));
      /* węzeł „a” – po stronie dzieci ma „a1” */
      await select(page, 'a');
      const n = await box(page, 'a'),
        kid = await box(page, 'a1'),
        c = await plusBox(page);
      if (d === 'down') {
        expect(c.cy).toBeGreaterThan(n.y + n.h); // pod węzłem, w stronę dzieci
        expect(c.cy).toBeLessThan(kid.y);
        expect(Math.abs(c.cx - n.cx)).toBeLessThan(2);
      } else {
        expect(Math.abs(c.cy - n.cy)).toBeLessThan(2);
        if (kid.cx > n.cx) expect(c.cx).toBeGreaterThan(n.x + n.w);
        else expect(c.cx).toBeLessThan(n.x);
      }
      /* korzeń: „+” z prawej (w „z lewej” – z lewej) */
      await select(page, 'R');
      const r = await box(page, 'R'),
        p = await plusBox(page);
      if (d === 'left') expect(p.cx).toBeLessThan(r.x);
      else if (d === 'down') expect(p.cy).toBeGreaterThan(r.y + r.h);
      else expect(p.cx).toBeGreaterThan(r.x + r.w);
    });

  /** widoczna część kółka „+” w mapie (2026-12-02; połowa pod węzłem, odklejone – całe): ekranowy prostokąt i czy odklejone */
  const plusShape = page =>
    page.evaluate(() => {
      const b = /** @type {Element} */ (document.querySelector('.pd circle')).getBoundingClientRect(),
        r = b.width / 2,
        side = plusEl.dataset.side,
        free = plusEl.hasAttribute('data-free');
      let [l, t, w, h] = [b.left, b.top, b.width, b.height];
      if (!free && side === 'r') [l, w] = [l + r, r];
      if (!free && side === 'l') w = r;
      if (!free && side === 'd') [t, h] = [t + r, r];
      return { l, t, w, h, free };
    });
  /** odległość środka kółka „+” od zewnętrznej krawędzi ramki węzła (px na ekranie, na zewnątrz dodatnia) */
  const discGap = page =>
    page.evaluate(() => {
      const n = S().n,
        half = (ST.nb / 2) * k,
        sv = /** @type {SVGSVGElement} */ ($('g').ownerSVGElement).getBoundingClientRect(),
        c = /** @type {Element} */ (document.querySelector('.pd circle')).getBoundingClientRect(),
        [cx, cy] = [c.left + c.width / 2, c.top + c.height / 2],
        [L, T] = [n.x * k + tx + sv.left, (n.y - n.h / 2) * k + ty + sv.top],
        side = plusEl.dataset.side;
      return side === 'r' ? cx - (L + n.w * k + half) : side === 'l' ? L - half - cx : cy - (T + n.h * k + half);
    });

  for (const d of ['right', 'left', 'down'])
    test(`układ ${d}: „+” to kółko wychodzące spod węzła, obszar stuknięcia 44 px na dotyku (2026-12-01)`, async ({
      page,
    }) => {
      await page.evaluate(() => document.documentElement.classList.add('pt-touch'));
      await loadMap(page, d === 'right' ? MAP : withLayout(d));
      await select(page, 'a');
      const n = await box(page, 'a'),
        c = await plusBox(page);
      expect(Math.round(c.width)).toBeGreaterThanOrEqual(44);
      expect(Math.round(c.height)).toBeGreaterThanOrEqual(44);
      /* obszar stuknięcia zaczyna się na zewnętrznej krawędzi ramki (`box` w Firefoksie obejmuje ramkę, w Chromium nie –
         stąd tolerancja 2,5 px) */
      if (d === 'right') expect(Math.abs(c.x - (n.x + n.w))).toBeLessThan(2.5);
      if (d === 'left') expect(Math.abs(c.x + c.width - n.x)).toBeLessThan(2.5);
      if (d === 'down') expect(Math.abs(c.y - (n.y + n.h))).toBeLessThan(2.5);
      /* widoczne kółko w kolorze gałęzi, pod węzłem (w jego grupie przed prostokątem), środek na krawędzi ramki;
         przycisk sam niewidoczny */
      const v = await page.evaluate(() => {
        const pd = /** @type {Element} */ (document.querySelector('.pd'));
        return {
          fill: getComputedStyle(/** @type {Element} */ (pd.querySelector('circle'))).fill,
          under: pd.parentElement?.classList.contains('sel') && pd.nextElementSibling?.tagName === 'rect',
          bd: getComputedStyle(plusEl).borderTopWidth,
          bg: getComputedStyle(plusEl).backgroundColor,
        };
      });
      expect(v.fill).not.toBe('none');
      expect(v.under).toBe(true);
      expect(v.bd).toBe('0px');
      expect(v.bg).toBe('rgba(0, 0, 0, 0)');
      expect(Math.abs(await discGap(page))).toBeLessThan(0.6);
      const s = await plusShape(page);
      if (d === 'down') expect(s.w).toBeCloseTo(2 * s.h, 0);
      else expect(s.h).toBeCloseTo(2 * s.w, 0);
    });

  /** powiększenie, przy którym węzeł „a” ma na ekranie wysokość hPx @param {number} hPx */
  const zoomTo = (page, hPx) =>
    page.evaluate(h => {
      const n = vis().find(n => n.text === 'a');
      k = h / n.h;
      apply();
    }, hPx);
  for (const d of ['right', 'left', 'down'])
    test(`układ ${d}: przy oddaleniu półkole „+” najwyżej 80% wysokości węzła, poniżej 28 px odkleja się w kółko (2026-12-02)`, async ({
      page,
    }) => {
      await page.evaluate(() => document.documentElement.classList.add('pt-touch'));
      await loadMap(page, d === 'right' ? MAP : withLayout(d));
      await select(page, 'a');
      /* zwykłe powiększenie – półkole jak dotąd (promień 14 px na dotyku; 0,5 × 50 px < 28 px) */
      await zoomTo(page, 50);
      let s = await plusShape(page);
      expect(s.free).toBe(false);
      expect(Math.max(s.w, s.h)).toBeCloseTo(28, 0);
      /* węzeł 30 px: średnica ≤ 24 px, nadal przyklejone */
      await zoomTo(page, 30);
      s = await plusShape(page);
      expect(s.free).toBe(false);
      expect(Math.max(s.w, s.h)).toBeLessThanOrEqual(30 * 0.8 + 0.5);
      let n = await box(page, 'a'),
        c = await plusBox(page);
      if (d === 'right') expect(Math.abs(c.x - (n.x + n.w))).toBeLessThan(2.5); // tolerancja jak wyżej
      if (d === 'left') expect(Math.abs(c.x + c.width - n.x)).toBeLessThan(2.5);
      if (d === 'down') expect(Math.abs(c.y - (n.y + n.h))).toBeLessThan(2.5);
      /* węzeł 20 px: pełne kółko w zwykłym rozmiarze, 4 px od brzegu, obszar stuknięcia 44 px */
      await zoomTo(page, 20);
      s = await plusShape(page);
      expect(s.free).toBe(true);
      expect(s.w).toBeCloseTo(28, 0);
      expect(s.h).toBeCloseTo(28, 0);
      n = await box(page, 'a');
      c = await plusBox(page);
      expect(Math.round(c.width)).toBeGreaterThanOrEqual(44);
      /* środek kółka 4 px + promień od brzegu (położenie zaokrąglane do piksela) */
      const gap = d === 'right' ? c.cx - (n.x + n.w) : d === 'left' ? n.x - c.cx : c.cy - (n.y + n.h);
      expect(Math.abs(gap - (4 + 14))).toBeLessThan(1.5);
      /* klik w kółko dodaje dziecko */
      const before = await page.evaluate(() => vis().length);
      await plus(page).click();
      await page.keyboard.type('nowy');
      await page.keyboard.press('Enter');
      expect(await page.evaluate(() => vis().length)).toBe(before + 1);
    });

  for (const d of ['right', 'left', 'down'])
    test(`układ ${d}: przy przybliżeniu półkole „+” co najmniej 50% wysokości węzła, obszar stuknięcia obejmuje półkole (2026-12-02)`, async ({
      page,
    }) => {
      await page.evaluate(() => document.documentElement.classList.add('pt-touch'));
      await loadMap(page, d === 'right' ? MAP : withLayout(d));
      await select(page, 'a');
      for (const hPx of [80, 200]) {
        await zoomTo(page, hPx);
        const s = await plusShape(page);
        expect(s.free).toBe(false);
        const dia = Math.max(s.w, s.h);
        expect(dia).toBeGreaterThanOrEqual(hPx * 0.5 - 0.5);
        expect(dia).toBeLessThanOrEqual(hPx * 0.8 + 0.5);
        /* nadal na krawędzi ramki – środek kółka na jej zewnętrznej krawędzi (z położenia w modelu) */
        expect(Math.abs(await discGap(page))).toBeLessThan(0.6);
        const c = await plusBox(page);
        /* obszar stuknięcia nie mniejszy niż 44 px i obejmuje całą widoczną część kółka (zaokrąglenie do piksela) */
        expect(Math.round(c.width)).toBeGreaterThanOrEqual(44);
        expect(Math.round(c.height)).toBeGreaterThanOrEqual(44);
        expect(s.l).toBeGreaterThanOrEqual(c.x - 1);
        expect(s.t).toBeGreaterThanOrEqual(c.y - 1);
        expect(s.l + s.w).toBeLessThanOrEqual(c.x + c.width + 1);
        expect(s.t + s.h).toBeLessThanOrEqual(c.y + c.height + 1);
      }
      /* stuknięcie w półkole blisko jego krawędzi (daleko od środka) dodaje dziecko */
      const c = await plusBox(page),
        s = await plusShape(page),
        [px, py] =
          d === 'right'
            ? [c.x + s.w * 0.5, c.cy + s.h * 0.35]
            : d === 'left'
              ? [c.x + c.width - s.w * 0.5, c.cy + s.h * 0.35]
              : [c.cx + s.w * 0.35, c.y + s.h * 0.5];
      const before = await page.evaluate(() => vis().length);
      await page.mouse.click(px, py);
      await page.keyboard.type('nowy');
      await page.keyboard.press('Enter');
      expect(await page.evaluate(() => vis().length)).toBe(before + 1);
    });

  for (const d of ['right', 'left', 'down'])
    test(`układ ${d}: kółko „+” wychodzi spod ramki przy każdej grubości, zaokrągleniu i wypełnieniu, także przy dużym przybliżeniu (2026-12-02)`, async ({
      page,
    }) => {
      await page.evaluate(() => document.documentElement.classList.add('pt-touch'));
      for (const st of [
        '',
        '<!--style:{"nb":6,"radius":24,"fill":"tint"}-->\n',
        '<!--style:{"nb":0,"fill":"solid"}-->\n',
      ]) {
        await loadMap(page, (d === 'right' ? MAP : withLayout(d)).replace('\n', '\n' + st));
        await select(page, 'a');
        for (const kk of [1, 4]) {
          await page.evaluate(kk => {
            k = kk;
            apply();
          }, kk);
          expect(Math.abs(await discGap(page))).toBeLessThan(0.6); // środek na zewnętrznej krawędzi ramki
          /* pod węzłem; maska wycina wnętrze węzła (półprzezroczyste wypełnienie nie pokazuje kółka) */
          const v = await page.evaluate(() => {
            const pd = /** @type {Element} */ (document.querySelector('.pd')),
              m = document.querySelector('#pdm rect:last-child');
            return {
              under: pd.nextElementSibling?.tagName === 'rect',
              mask: pd.querySelector('circle')?.getAttribute('mask'),
              hole: m && [m.getAttribute('width'), m.getAttribute('height')].map(Number),
              node: [S().n.w, S().n.h],
            };
          });
          expect(v.under).toBe(true);
          expect(v.mask).toBe('url(#pdm)');
          expect(v.hole).toEqual(v.node);
        }
      }
    });

  test('wyrasta z opóźnieniem: przez okno dwukliku nieklikalny, po edycji tego samego węzła od razu', async ({
    page,
  }) => {
    await loadMap(page, MAP);
    const pe = () =>
      page.locator('#plus').evaluate(e => [e.classList.contains('grow'), getComputedStyle(e).pointerEvents]);
    /* czas od zaznaczenia do klikalności – dłuższy niż okno dwukliku (400 ms, pointer.js) */
    const ms = await page.evaluate(async () => {
      go(vis().find(n => n.text === 'b').id);
      const t0 = performance.now();
      if (getComputedStyle(plusEl).pointerEvents !== 'none') return 0;
      await new Promise(ok => {
        const o = new MutationObserver(() => plusEl.classList.contains('grow') || (o.disconnect(), ok(0)));
        o.observe(plusEl, { attributes: true });
      });
      return performance.now() - t0;
    });
    expect(ms).toBeGreaterThan(400);
    expect(await pe()).toEqual([false, 'auto']);
    await page.evaluate(() => startEdit(sel));
    await page.keyboard.press('Escape');
    expect(await pe()).toEqual([false, 'auto']);
    await select(page, 'a');
    expect(await pe()).toEqual([true, 'none']);
  });

  test('klik dodaje dziecko i od razu edytuje; cofanie usuwa', async ({ page }) => {
    await loadMap(page, MAP);
    await select(page, 'b');
    const before = await texts(page);
    await plus(page).click();
    await expect(page.locator('#ed')).toBeVisible();
    await expect(page.locator('.plus:visible')).toHaveCount(0); // schowany w trakcie edycji
    await page.keyboard.type('b1');
    await page.keyboard.press('Enter');
    expect(await texts(page)).toContain('- b\n  - b1\n');
    expect(await page.evaluate(() => S().n.text)).toBe('b1');
    await page.keyboard.press('Control+z');
    expect(await texts(page)).toBe(before);
  });

  test('klik nie zabiera klawiatury mapie', async ({ page }) => {
    await loadMap(page, MAP);
    await select(page, 'b');
    await plus(page).click();
    await page.keyboard.press('Escape'); // koniec edycji – klawisze wracają do mapy
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!editing)).toBe(true);
  });

  test('„na obie strony”: „+” korzenia z prawej dodaje dziecko po prawej', async ({ page }) => {
    await loadMap(page, withLayout('both'));
    await select(page, 'R');
    await plus(page).click();
    await page.keyboard.type('P');
    await page.keyboard.press('Enter');
    const n = await box(page, 'P'),
      r = await box(page, 'R');
    expect(n.cx).toBeGreaterThan(r.x + r.w);
  });

  test('schowany w trakcie przeciągania', async ({ page }) => {
    await loadMap(page, MAP);
    await select(page, 'b');
    const b = await box(page, 'b');
    await page.mouse.move(b.cx, b.cy);
    await page.mouse.down();
    await page.mouse.move(b.cx + 30, b.cy + 40, { steps: 5 });
    await expect(page.locator('.plus:visible')).toHaveCount(0);
    await page.mouse.up();
    await expect(plus(page)).toBeVisible();
  });

  /** przeciągnięcie z „+” o (dx, dy) myszą */
  const dragPlus = async (page, dx, dy) => {
    const c = await plusBox(page);
    await page.mouse.move(c.cx, c.cy);
    await page.mouse.down();
    await page.mouse.move(c.cx + dx / 2, c.cy + dy / 2, { steps: 3 });
    await page.mouse.move(c.cx + dx, c.cy + dy, { steps: 3 });
    await expect(page.locator('#plusLn')).toBeVisible(); // przerywana linia za wskaźnikiem
    await page.mouse.up();
    return { x: c.cx + dx, y: c.cy + dy };
  };
  const menuIds = page => page.$$eval('#menu button', bs => bs.map(b => b.dataset.act));

  test('przeciągnięcie: linia za wskaźnikiem, po puszczeniu menu w tym miejscu; węzeł bez zmian', async ({ page }) => {
    await loadMap(page, MAP);
    await select(page, 'b');
    const before = await texts(page);
    const p = await dragPlus(page, 80, 60);
    await expect(page.locator('#plusLn')).toBeHidden();
    await expect(page.locator('#menu')).toBeVisible();
    expect(await menuIds(page)).toEqual(['child', 'sib', 'paste']);
    await expect(page.locator('#menu [data-act="paste"] span')).toHaveText('Wklej jako dziecko');
    const m = await page.locator('#menu').boundingBox();
    expect(Math.abs(m.x - p.x)).toBeLessThan(2);
    expect(await texts(page)).toBe(before); // samo przeciągnięcie niczego nie dodaje
    await expect(page.locator('#ed')).toBeHidden();
  });

  test('menu po przeciągnięciu: dziecko, brat, wklej jako dziecko', async ({ page }) => {
    await loadMap(page, MAP);
    await select(page, 'b');
    await dragPlus(page, 60, 40);
    await page.locator('#menu [data-act="child"]').click();
    await page.keyboard.type('b1');
    await page.keyboard.press('Enter');
    expect(await texts(page)).toContain('- b\n  - b1\n');
    await select(page, 'b');
    await dragPlus(page, 60, 40);
    await page.locator('#menu [data-act="sib"]').click();
    await page.keyboard.type('b+');
    await page.keyboard.press('Enter');
    expect(await texts(page)).toContain('  - b1\n- b+\n- c\n');
    await select(page, 'a1');
    await page.keyboard.press('Control+c');
    await select(page, 'c');
    await dragPlus(page, 60, 40);
    await page.evaluate(() => (navigator.clipboard.readText = () => Promise.reject(new Error('brak')))); // tylko gałąź z mapy
    await page.locator('#menu [data-act="paste"]').click();
    await expect.poll(() => texts(page)).toContain('- c\n  - a1\n');
  });

  test('krótki ruch to nadal klik: dodaje dziecko', async ({ page }) => {
    await loadMap(page, MAP);
    await select(page, 'b');
    const c = await plusBox(page);
    await page.mouse.move(c.cx, c.cy);
    await page.mouse.down();
    await page.mouse.move(c.cx + 3, c.cy + 2);
    await page.mouse.up();
    await expect(page.locator('#ed')).toBeVisible();
    await expect(page.locator('#menu')).toBeHidden();
  });

  test('na telefonie (≤ 600 px) też jest', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await loadMap(page, MD);
    await select(page, 'Dwa');
    await expect(plus(page)).toHaveCount(1);
  });

  test('eksport SVG bez „+”', async ({ page }) => {
    await loadMap(page, MAP);
    await select(page, 'a');
    await expect(plus(page)).toBeVisible();
    const dl = page.waitForEvent('download');
    await page.evaluate(() => exportImg('svg'));
    const s = require('fs').readFileSync(await (await dl).path(), 'utf8');
    expect(s).toContain('>a1<');
    expect(s).not.toMatch(/plus|data-act|stroke-dasharray/);
  });
});

test.describe('„+” na dotyku', () => {
  test.use({ hasTouch: true });
  test('obszar stuknięcia 44 px (2026-12-01); stuknięcie dodaje dziecko i edytuje', async ({ page, browserName }) => {
    test.skip(browserName === 'firefox', 'Firefox: Playwright nie emuluje dotyku (hasTouch)');
    await loadMap(page, '# R\n- a\n');
    await select(page, 'a');
    const p = plus(page);
    await p.dispatchEvent('pointerdown', { pointerType: 'touch' }); // ostatni wskaźnik – palec (laptop z ekranem dotykowym też)
    const b = await p.boundingBox();
    expect(b.width).toBeGreaterThanOrEqual(44);
    expect(b.height).toBeGreaterThanOrEqual(44);
    await p.tap();
    await expect(page.locator('#ed')).toBeVisible();
    expect(await texts(page)).toBe('# R\n\n- a\n  - \n');
  });
  test('przeciągnięcie palcem otwiera menu dodawania', async ({ page, browserName }) => {
    test.skip(browserName === 'firefox', 'Firefox: Playwright nie emuluje dotyku (hasTouch)');
    await loadMap(page, '# R\n- a\n');
    await select(page, 'a');
    const c = await plusBox(page),
      ev = (type, x, y) =>
        page.dispatchEvent('#plus', type, {
          pointerId: 7,
          pointerType: 'touch',
          clientX: x,
          clientY: y,
          button: 0,
          isPrimary: true,
        });
    await ev('pointerdown', c.cx, c.cy);
    await ev('pointermove', c.cx + 40, c.cy + 30);
    await ev('pointerup', c.cx + 40, c.cy + 30);
    await expect(page.locator('#menu')).toBeVisible();
    expect(await page.$$eval('#menu button', bs => bs.map(b => b.dataset.act))).toEqual(['child', 'sib', 'paste']);
  });
});

test.describe('drugie kliknięcie przycisku zamyka jego menu', () => {
  test('☰, „Więcej” i „Dodaj” na telefonie oraz ☰ na komputerze', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await loadMap(page, MD);
    const menu = page.locator('#menu');
    const twice = async sel => {
      await page.click(sel);
      await expect(menu).toBeVisible();
      await page.click(sel);
      await expect(menu).toBeHidden();
      await page.click(sel); // trzecie – znów otwiera
      await expect(menu).toBeVisible();
      await page.click(sel);
      await expect(menu).toBeHidden();
    };
    await page.evaluate(() => deselect());
    await twice('#bm');
    await twice('#pbar [data-pb="menu"]');
    await select(page, 'Jeden');
    await twice('#pbar [data-pb="add"]');
    await twice('#pbar [data-pb="menu"]');
    // inny przycisk przy otwartym menu otwiera swoje
    await page.click('#pbar [data-pb="add"]');
    await page.click('#pbar [data-pb="menu"]');
    await expect(menu).toBeVisible();
    await expect(menu).not.toContainText('Dziecko');
    await page.setViewportSize({ width: 1000, height: 700 });
    await page.evaluate(() => closeMenu());
    await twice('#bm');
  });
});

/* dymek stoi nad faktycznym dolnym paskiem (#pbar, w widoku .md #mdBar), nie nad stałą liczbą pikseli –
   w Firefox Focus stał w złym miejscu (2026-12-02) */
test.describe('dymek nad dolnym paskiem', () => {
  const r = (page, sel) => page.locator(sel).boundingBox();
  const show = page => page.evaluate(() => toast('Usunięto', { t: 'Cofnij', f: () => {} }));
  /** dolna krawędź dymka 10 px nad górną krawędzią paska, dymek poziomo na środku ekranu */
  async function expectAbove(page, barSel) {
    await expect(page.locator('#toast')).toBeVisible();
    await expect
      .poll(async () => {
        const t = await r(page, '#toast'),
          b = await r(page, barSel);
        return Math.round(b.y - (t.y + t.height));
      })
      .toBe(10);
    const t = await r(page, '#toast');
    expect(Math.abs(t.x + t.width / 2 - 180)).toBeLessThanOrEqual(1);
    expect(t.y).toBeGreaterThanOrEqual(0);
  }
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await loadMap(page, MD);
  });

  test('zwykły pasek', async ({ page }) => {
    await show(page);
    await expectAbove(page, '#pbar');
  });

  test('pasek innej wysokości – dymek liczony od paska, nie od stałej', async ({ page }) => {
    await page.evaluate(() => {
      $('pbar').style.flexBasis = '72px';
    });
    await show(page);
    await expectAbove(page, '#pbar');
  });

  test('klawiatura (--kb): pasek zostaje na dole, dymek idzie nad klawiaturę, także gdy już jest widoczny', async ({
    page,
  }) => {
    await show(page);
    await expectAbove(page, '#pbar');
    const pbY = (await r(page, '#pbar')).y;
    /* widoczny obszar maleje o 280 px (przeglądarka bez resizes-content), mdbar.js ustawia --kb */
    await page.evaluate(() => {
      const v = Object.assign(new EventTarget(), { height: innerHeight - 280, offsetTop: 0, scale: 1 });
      Object.defineProperty(window, 'visualViewport', { get: () => v, configurable: true });
      document.documentElement.style.setProperty('--kb', '280px');
    });
    expect((await r(page, '#pbar')).y).toBeCloseTo(pbY, 0);
    await expect
      .poll(async () => {
        const t = await r(page, '#toast');
        return Math.round(740 - 280 - (t.y + t.height));
      })
      .toBe(10);
  });

  test('widok .md: nad paskiem edycji linii', async ({ page }) => {
    await viewPick(page, 'vmd');
    await expect(page.locator('#mdBar')).toBeVisible();
    await show(page);
    await expectAbove(page, '#mdBar');
  });

  test('bez dolnego paska (edycja węzła): 10 px nad dolną krawędzią ekranu', async ({ page }) => {
    await select(page, 'Dwa');
    await page.evaluate(() => startEdit(sel));
    await expect(page.locator('#pbar')).toBeHidden();
    await show(page);
    const t = await r(page, '#toast');
    expect(Math.round(740 - (t.y + t.height))).toBe(10);
  });
});
