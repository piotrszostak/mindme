// Gesty dotykowe (symulowane zdarzenia pointer).
const { test, expect } = require('@playwright/test');
const {
  open,
  loadMap,
  MD,
  LONG,
  box,
  texts,
  selText,
  menu,
  act,
  expectEditorOver,
  at,
  phParent,
} = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

test('stuknięcie bez prostokątnego błysku Chromium (Brave, Chrome na Androidzie) – podświetla `:active` z zaokrągleniem', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'własność tylko w Chromium');
  for (const sel of ['#pbar button', '#top button', 'body'])
    expect(await page.evaluate(s => getComputedStyle(document.querySelector(s)).webkitTapHighlightColor, sel)).toBe(
      'rgba(0, 0, 0, 0)'
    );
});

test.describe('dotyk', () => {
  const touch = (page, type, x, y, id = 7) =>
    page.evaluate(
      ([type, x, y, id]) => {
        const t = type === 'pointerdown' ? document.elementFromPoint(x, y) : document.getElementById('sv');
        t.dispatchEvent(
          new PointerEvent(type, {
            pointerType: 'touch',
            pointerId: id,
            isPrimary: true,
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            button: 0,
          })
        );
      },
      [type, x, y, id]
    );
  const tap = async (page, x, y) => {
    await touch(page, 'pointerdown', x, y);
    await touch(page, 'pointerup', x, y);
  };
  async function swipe(page, [x0, y0], [x1, y1], { up = true } = {}) {
    await touch(page, 'pointerdown', x0, y0);
    for (let i = 1; i <= 8; i++) await touch(page, 'pointermove', x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8);
    if (up) await touch(page, 'pointerup', x1, y1);
  }

  test('przytrzymanie węzła → zaznacza i otwiera to samo menu co PPM', async ({ page }) => {
    await loadMap(page, MD);
    const r = await box(page, 'Dwa');
    await page.mouse.click(r.cx, r.cy, { button: 'right' });
    const desktop = await menu(page).innerText();
    await page.keyboard.press('Escape');
    const b = await box(page, 'Trzy');
    await touch(page, 'pointerdown', b.cx, b.cy);
    await page.waitForTimeout(650);
    await expect(menu(page)).toBeVisible();
    await expect(page.locator('#ed')).toBeHidden();
    expect(await selText(page)).toBe('Trzy');
    expect(await menu(page).innerText()).toBe(desktop.replace('Węzeł: Dwa', 'Węzeł: Trzy'));
    expect(await page.$eval('#menu', m => m.style.pointerEvents)).toBe('none'); // palec nie „kliknie” pozycji pod sobą
    await touch(page, 'pointerup', b.cx, b.cy);
    await expect(menu(page)).toBeVisible(); // puszczenie nie zamyka menu
    await page.waitForTimeout(400);
    await act(page, 'child').click();
    await expect(page.locator('#ed')).toBeFocused();
  });

  // telefon (dolny pasek): przytrzymanie tła otwiera „Więcej” bez odznaczania – nodebar.spec.js
  test('przytrzymanie tła bez dolnego paska → odznacza węzeł i otwiera menu całej mapy (z wklejaniem)', async ({
    page,
  }) => {
    await loadMap(page, MD);
    const b = await box(page, 'Dwa');
    await tap(page, b.cx, b.cy);
    const sv = await page.locator('#sv').boundingBox();
    await page.waitForTimeout(450);
    await touch(page, 'pointerdown', sv.x + 15, sv.y + sv.height - 15);
    await page.waitForTimeout(650);
    expect(await page.evaluate(() => sel)).toBe(0);
    await expect(page.locator('#g .n.sel')).toHaveCount(0);
    await expect(page.locator('#menu .mh')).toHaveText('Brak zaznaczenia – cała mapa');
    await expect(act(page, 'paste')).toHaveText(/Wklej jako nowy korzeń/);
    await expect(act(page, 'paste')).toBeEnabled(); // schowek systemowy, nawet gdy w aplikacji nic nie skopiowano
    await touch(page, 'pointerup', sv.x + 15, sv.y + sv.height - 15);
    await expect(menu(page)).toBeVisible(); // puszczenie nie zamyka menu
  });

  test('stuknięcie tła odznacza węzeł, bez menu', async ({ page }) => {
    await loadMap(page, MD);
    const b = await box(page, 'Dwa');
    await tap(page, b.cx, b.cy);
    expect(await selText(page)).toBe('Dwa');
    const sv = await page.locator('#sv').boundingBox();
    await page.waitForTimeout(450);
    await tap(page, sv.x + 15, sv.y + sv.height - 15);
    expect(await page.evaluate(() => sel)).toBe(0);
    await expect(page.locator('#g .n.sel')).toHaveCount(0);
    await expect(menu(page)).toBeHidden();
  });

  test('podwójne stuknięcie tła nie otwiera menu', async ({ page }) => {
    await loadMap(page, MD);
    const b = await box(page, 'Dwa');
    await tap(page, b.cx, b.cy);
    const sv = await page.locator('#sv').boundingBox();
    await page.waitForTimeout(450);
    await tap(page, sv.x + 15, sv.y + sv.height - 15);
    await tap(page, sv.x + 15, sv.y + sv.height - 15);
    await page.waitForTimeout(600);
    await expect(menu(page)).toBeHidden();
    expect(await page.evaluate(() => sel)).toBe(0);
  });

  test('stuknięcie tła zamykające menu nie odznacza węzła', async ({ page }) => {
    await loadMap(page, MD);
    const b = await box(page, 'Trzy');
    await touch(page, 'pointerdown', b.cx, b.cy);
    await page.waitForTimeout(650);
    await touch(page, 'pointerup', b.cx, b.cy);
    await expect(menu(page)).toBeVisible();
    await page.waitForTimeout(400);
    const sv = await page.locator('#sv').boundingBox();
    await tap(page, sv.x + 15, sv.y + sv.height - 15);
    await expect(menu(page)).toBeHidden();
    expect(await selText(page)).toBe('Trzy');
  });

  test('stuknięcie tła w trakcie edycji kończy edycję, węzeł zostaje zaznaczony', async ({ page }) => {
    await loadMap(page, MD);
    const b = await box(page, 'Dwa');
    await tap(page, b.cx, b.cy);
    await tap(page, b.cx, b.cy);
    await expect(page.locator('#ed')).toBeFocused();
    await page.keyboard.type('X');
    const sv = await page.locator('#sv').boundingBox();
    await page.waitForTimeout(450);
    await tap(page, sv.x + 15, sv.y + sv.height - 15);
    await expect(page.locator('#ed')).toBeHidden();
    expect(await selText(page)).toBe('X');
  });

  test('ruch palcem przed upływem przytrzymania nie otwiera menu', async ({ page }) => {
    await loadMap(page, MD);
    const sv = await page.locator('#sv').boundingBox();
    await touch(page, 'pointerdown', sv.x + 20, sv.y + 20);
    await touch(page, 'pointermove', sv.x + 60, sv.y + 40);
    await page.waitForTimeout(650);
    await expect(menu(page)).toBeHidden();
    await touch(page, 'pointerup', sv.x + 60, sv.y + 40);
  });

  test('podwójne stuknięcie węzła → edycja w węźle', async ({ page }) => {
    await loadMap(page, MD);
    const b = await box(page, 'Trzy');
    await tap(page, b.cx, b.cy);
    await tap(page, b.cx, b.cy);
    await expect(page.locator('#ed')).toBeFocused();
    await expectEditorOver(page, 'Trzy');
    await expect(menu(page)).toBeHidden();
  });

  const edSel = page =>
    page.evaluate(() => {
      const e = /** @type {HTMLTextAreaElement} */ (document.getElementById('ed'));
      return [e.selectionStart, e.selectionEnd, e.value.length];
    });

  test('podwójne stuknięcie węzła z jednym słowem → całe zaznaczone, pisanie je zastępuje', async ({ page }) => {
    await loadMap(page, MD);
    const b = await box(page, 'Trzy');
    await tap(page, b.cx, b.cy);
    await tap(page, b.cx, b.cy);
    await expect(page.locator('#ed')).toBeFocused();
    expect(await edSel(page)).toEqual([0, 4, 4]);
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    expect(await edSel(page)).toEqual([0, 4, 4]); // ponowne zaznaczenie w następnej klatce niczego nie psuje
    await page.keyboard.type('Cztery');
    await page.keyboard.press('Escape');
    expect(await texts(page)).toContain('- Cztery\n');
    expect(await texts(page)).not.toContain('Trzy');
  });

  /** punkt na ekranie w środku słowa `w` z linii `li` węzła o tekście `t` (pomiar jak w układzie) */
  const wordPt = (page, t, li, w) =>
    page.evaluate(
      ([t, li, w]) => {
        const n = vis().find(n => n.text === t),
          r = $('sv').getBoundingClientRect(),
          l = n.lines[li],
          m = li ? tw : twFirst,
          a = l.indexOf(w),
          top = n.y - (n.lines.length * LH) / 2;
        return [r.left + tx + (n.x + PX + m(l.slice(0, a)) + m(w) / 2) * k, r.top + ty + (top + (li + 0.5) * LH) * k];
      },
      [t, li, w]
    );
  const edWord = page =>
    page.evaluate(() => {
      const e = /** @type {HTMLTextAreaElement} */ (document.getElementById('ed'));
      return e.value.slice(e.selectionStart, e.selectionEnd);
    });

  /* prośba użytkownika 2026-12-04: dwukrotne stuknięcie zaznacza słowo pod palcem (zmienia „całą treść” z 2026-11-30) */
  test('podwójne stuknięcie w słowo → zaznaczone to słowo, pisanie zastępuje tylko je', async ({ page }) => {
    await loadMap(page, '# Środek\n- Ala ma kota\n');
    const [x, y] = await wordPt(page, 'Ala ma kota', 0, 'kota');
    await tap(page, x, y);
    await tap(page, x, y);
    await expect(page.locator('#ed')).toBeFocused();
    expect(await edWord(page)).toBe('kota');
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    expect(await edWord(page)).toBe('kota'); // ponowne zaznaczenie w następnej klatce
    await page.keyboard.type('psa');
    await page.keyboard.press('Escape');
    expect(await texts(page)).toContain('- Ala ma psa\n');
  });

  test('podwójne stuknięcie w słowo w drugiej linii zawiniętego tekstu i po nowej linii', async ({ page }) => {
    await loadMap(page, `# Środek\n- ${LONG}\n`);
    const n2 = await page.evaluate(t => vis().find(n => n.text === t).lines, LONG);
    const w = n2[1].split(' ')[1];
    let [x, y] = await wordPt(page, LONG, 1, w);
    await tap(page, x, y);
    await tap(page, x, y);
    expect(await edWord(page)).toBe(w);
    await page.keyboard.press('Escape');
    const t = 'Pierwsza linia\n\ndrugie  słowo'; // nowa linia, pusta linia i podwójna spacja znikają w rysunku
    await page.evaluate(t => {
      load('# Środek\n- x\n');
      find(vis()[1].id).n.text = t;
      render();
    }, t);
    [x, y] = await wordPt(page, t, 1, 'słowo');
    await tap(page, x, y);
    await tap(page, x, y);
    expect(await edWord(page)).toBe('słowo');
  });

  test('„Edytuj” z dolnego paska po dotyku → cała treść zaznaczona', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await loadMap(page, MD);
    await page.evaluate(() => go(find(vis().find(n => n.text === 'Dwa').id).n.id));
    const b = await page.locator('#pbar [data-pb="edit"]').boundingBox();
    await touch(page, 'pointerdown', b.x + b.width / 2, b.y + b.height / 2);
    await page.locator('#pbar [data-pb="edit"]').dispatchEvent('click');
    await expect(page.locator('#ed')).toBeFocused();
    expect(await edSel(page)).toEqual([0, 3, 3]);
  });

  test('dotyk, potem klawisz Spacja (klawiatura przy tablecie) → kursor na końcu', async ({ page }) => {
    await loadMap(page, MD);
    const b = await box(page, 'Trzy');
    await tap(page, b.cx, b.cy);
    await page.keyboard.press(' ');
    await expect(page.locator('#ed')).toBeFocused();
    expect(await edSel(page)).toEqual([4, 4, 4]);
  });

  test('nowy węzeł po dotyku → puste pole, nic do zaznaczenia', async ({ page }) => {
    await loadMap(page, MD);
    const b = await box(page, 'Trzy');
    await tap(page, b.cx, b.cy);
    await page.evaluate(() => addChild(sel));
    await expect(page.locator('#ed')).toBeFocused();
    expect(await edSel(page)).toEqual([0, 0, 0]);
  });

  test('pojedyncze stuknięcie tylko zaznacza', async ({ page }) => {
    await loadMap(page, MD);
    const b = await box(page, 'Trzy');
    await tap(page, b.cx, b.cy);
    await page.waitForTimeout(600);
    expect(await selText(page)).toBe('Trzy');
    await expect(menu(page)).toBeHidden();
    await expect(page.locator('#ed')).toBeHidden();
  });

  test('systemowe „przytrzymanie” (contextmenu z Androida) od razu otwiera nasze menu', async ({ page }) => {
    await loadMap(page, MD);
    const b = await box(page, 'Dwa');
    await touch(page, 'pointerdown', b.cx, b.cy);
    await page.waitForTimeout(300); // przed naszym licznikiem 500 ms
    await page.evaluate(
      ([x, y]) =>
        document.elementFromPoint(x, y).dispatchEvent(
          new PointerEvent('contextmenu', {
            pointerType: 'touch',
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
          })
        ),
      [b.cx, b.cy]
    );
    await expect(menu(page)).toBeVisible();
    expect(await selText(page)).toBe('Dwa');
    await page.waitForTimeout(400); // licznik nie otwiera menu drugi raz
    await expect(page.locator('#menu .mh')).toHaveCount(1);
    await touch(page, 'pointerup', b.cx, b.cy);
    await expect(menu(page)).toBeVisible();
  });

  test('przeciągnięcie węzła palcem przenosi go', async ({ page }) => {
    await loadMap(page, MD);
    await swipe(
      page,
      [(await box(page, 'Trzy')).cx, (await box(page, 'Trzy')).cy],
      at(await box(page, '1b'), 0.85, 0.5)
    );
    expect(await texts(page)).toContain('  - 1b\n    - Trzy\n');
  });

  test('przeciąganie palcem: miejsce upuszczenia przenosi się dopiero, gdy palec postoi ok. 0,2 s', async ({
    page,
  }) => {
    await loadMap(page, '# R\n- a\n- b\n- c\n- d\n');
    /** dzieci R; „_” = miejsce upuszczenia */
    const slots = () =>
      page.evaluate(() => {
        const f = find(-1);
        return f && f.p.children.map(c => (c.ph ? '_' : c.text)).join(',');
      });
    const d = await box(page, 'd');
    await swipe(page, [d.cx, d.cy], at(await box(page, 'b'), 0.15, 0.25), { up: false });
    expect(await slots()).toBe('a,b,c,_'); // palec dopiero dojechał – węzły jeszcze stoją
    await page.waitForTimeout(350);
    expect(await slots()).toBe('a,_,b,c'); // postał – miejsce otwiera się przed „b”
    const a = await box(page, 'a');
    await touch(page, 'pointermove', ...at(a, 0.85, 0.5));
    expect(await slots()).toBe('a,_,b,c'); // przejazd nad „a” niczego nie rusza
    await touch(page, 'pointerup', ...at(a, 0.85, 0.5)); // puszczenie od razu – węzeł i tak trafia pod palec
    expect(await texts(page)).toBe('# R\n\n- a\n  - d\n- b\n- c\n');
  });

  test('przeciągnięcie tła palcem przesuwa widok', async ({ page }) => {
    await loadMap(page, MD);
    const sv = await page.locator('#sv').boundingBox(),
      r0 = await box(page, 'Środek');
    await swipe(page, [sv.x + 20, sv.y + 80], [sv.x + 100, sv.y + 120]); // tło pod wyspami górnego paska
    const r1 = await box(page, 'Środek');
    expect(r1.x - r0.x).toBeCloseTo(80, 0);
    expect(await texts(page)).toBe('# Środek\n\n- Jeden\n  - 1a\n  - 1b\n- Dwa\n- Trzy\n');
  });
});

test.describe('„Wklej” w menu (dotyk i mysz) bierze schowek systemowy jak Ctrl+V', () => {
  const MD = '# R\n- a\n- b\n';
  const openTouchMenu = async page => {
    await page.evaluate(() => ctxMenu(100, 100, true));
    await page.waitForTimeout(400); /* menu dotykowe przez 350 ms nie przyjmuje stuknięć */
  };

  test('tekst z innej aplikacji wkleja się ze strukturą; po odmowie przeglądarki – okienko „wklej tutaj”', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await loadMap(page, MD);
    await page.evaluate(() => navigator.clipboard.writeText('# Lista\n- x\n  - y'));
    await page.evaluate(() => go(vis().find(n => n.text === 'b').id));
    await openTouchMenu(page);
    await expect(act(page, 'paste')).toBeEnabled(); // nic nie skopiowano w aplikacji, ale schowek systemowy ma tekst
    await act(page, 'paste').click();
    await expect(page.locator('#info')).toHaveText('wklejono 3 węzły');
    expect(await page.evaluate(() => serialize(root))).toBe('# R\n\n- a\n- b\n  - Lista\n    - x\n      - y\n');

    /* przeglądarka odmawia odczytu – okienko „wklej tutaj” (szczegóły w clipboard.spec.js); tu gałąź z aplikacji */
    await page.evaluate(() => {
      const no = () => Promise.reject(new DOMException('', 'NotAllowedError'));
      Object.defineProperty(navigator, 'clipboard', { value: { read: no, readText: no, writeText: no } });
      go(vis().find(n => n.text === 'a').id);
      copy();
      window.dispatchEvent(new Event('blur')); // wyjście z aplikacji – „Wklej” znów pyta schowek systemowy
      go(vis().find(n => n.text === 'b').id);
    });
    await openTouchMenu(page);
    await act(page, 'paste').click();
    await expect(page.locator('#ask')).toBeVisible();
    await page.click('#askb >> text=Wklej skopiowaną gałąź');
    await expect(page.locator('#info')).toHaveText('wklejono 1 węzeł');
    expect(await page.evaluate(() => S().p.text)).toBe('b');
  });

  test('na komputerze (prawy przycisk) „Wklej” działa jak Ctrl+V; po odmowie przeglądarki – gałąź z aplikacji, bez okienka', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await loadMap(page, MD);
    await page.evaluate(() => navigator.clipboard.writeText('# Lista\n- x\n  - y'));
    await page.evaluate(() => go(vis().find(n => n.text === 'b').id));
    await page.evaluate(() => ctxMenu(100, 100));
    await expect(act(page, 'paste')).toBeEnabled(); // nic nie skopiowano w aplikacji, ale schowek systemowy ma tekst
    await act(page, 'paste').click();
    await expect(page.locator('#info')).toHaveText('wklejono 3 węzły');
    expect(await page.evaluate(() => serialize(root))).toBe('# R\n\n- a\n- b\n  - Lista\n    - x\n      - y\n');

    /* przeglądarka odmawia odczytu: bez okienka „wklej tutaj” (na komputerze jest Ctrl+V) */
    await page.evaluate(() => {
      const no = () => Promise.reject(new DOMException('', 'NotAllowedError'));
      Object.defineProperty(navigator, 'clipboard', { value: { read: no, readText: no, writeText: no } });
      yank = null;
      go(vis().find(n => n.text === 'a').id);
    });
    await page.evaluate(() => ctxMenu(100, 100));
    await act(page, 'paste').click();
    await expect(page.locator('#info')).toHaveText('przeglądarka nie daje dostępu do schowka – wklej przez Ctrl+V');
    await page.evaluate(() => {
      copy(); // a
      go(vis().find(n => n.text === 'b').id);
    });
    await page.evaluate(() => ctxMenu(100, 100));
    await act(page, 'paste').click();
    await expect(page.locator('#ask')).toBeHidden();
    await expect(page.locator('#info')).toHaveText('wklejono 1 węzeł');
    expect(await page.evaluate(() => S().p.text)).toBe('b');
  });
});
