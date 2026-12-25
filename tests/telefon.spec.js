// Telefon „naprawdę”: emulacja urządzenia (Pixel 7 w Chromium – dotyk, mobilny UA, gęstość pikseli; Firefox z ekranem i UA Androida),
// zestawy „telefon” i „telefon-firefox” w playwright.config.js. Inne pliki sprawdzają telefon tylko wąskim oknem komputera.
// Tu: przepływy palcem od startu do zmiany na mapie i niezmienniki ekranu (nic nie wystaje, brak przewijania w bok).
const { test, expect } = require('@playwright/test');
const { open, loadMap, MD, box, texts, selText } = require('./helpers');

test.beforeEach(async ({ page }) => {
  await open(page);
  await loadMap(page, MD);
});

/** stuknięcie palcem, a bez emulacji dotyku (Firefox) – kliknięcie */
const press = async (page, loc) =>
  (await page.evaluate(() => navigator.maxTouchPoints > 0)) ? loc.tap() : loc.click();
/** telefon: ikona widoku rozwija menu (3.6), potem pozycja `id` (vmap, vmd, vtree) */
const viewPick = async (page, id) => {
  /* Drzewko to rozszerzenie (8.0), domyślnie wyłączone; włączanie – ext.spec.js */
  if (id === 'vtree') await page.evaluate(() => extOn('tree') || extToggle('tree'));
  await press(page, page.locator('#bvt'));
  await press(page, page.locator(`#menu [data-act="${id}"]`));
};
const pressAt = async (page, x, y) =>
  (await page.evaluate(() => navigator.maxTouchPoints > 0)) ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);

/** każdy widoczny element z `sel` cały na ekranie; `onlyX` – w panelu przewijanym w pionie tylko szerokość */
async function expectOnScreen(page, sel, onlyX = false) {
  const out = await page.$$eval(
    sel,
    (els, onlyX) =>
      els
        .map(e => ({ e, r: e.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && r.height > 0)
        .filter(
          ({ r }) =>
            r.left < -0.5 || r.right > innerWidth + 0.5 || (!onlyX && (r.top < -0.5 || r.bottom > innerHeight + 0.5))
        )
        .map(({ e, r }) => `${e.id || e.dataset.pb || e.dataset.act || e.textContent}: ${JSON.stringify(r)}`),
    onlyX
  );
  expect(out, 'poza ekranem').toEqual([]);
}
const noSideScroll = page =>
  expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), {
      message: 'strona przewija się w bok',
    })
    .toBeLessThanOrEqual(0);

/** elementy z `sel` widoczne na ekranie, których obszar stuknięcia (to, co trafia `elementFromPoint` od środka
 * w cztery strony – z rozszerzeniem `::after`) jest mniejszy niż 44×44 px */
const smallTargets = (page, sel) =>
  page.$$eval(sel, els =>
    els
      .map(e => ({ e, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight)
      .filter(({ e, r }) => {
        const cx = r.left + r.width / 2,
          cy = r.top + r.height / 2,
          inside = (x, y) => {
            const h = document.elementFromPoint(x, y);
            return !!h && (h === e || e.contains(h));
          };
        if (!inside(cx, r.top + 1) || !inside(cx, r.bottom - 1)) return false; // zasłonięty / ucięty – sprawdzi go inny widok
        const reach = (dx, dy) => {
          let d = 0;
          while (d < 30 && inside(cx + dx * (d + 1), cy + dy * (d + 1))) d++;
          return d;
        };
        return reach(-1, 0) + reach(1, 0) + 1 < 44 || reach(0, -1) + reach(0, 1) + 1 < 44;
      })
      .map(
        ({ e, r }) =>
          `${e.id || e.dataset.pb || e.dataset.act || e.className || e.tagName} ${Math.round(r.width)}×${Math.round(r.height)}`
      )
  );

/* przegląd UX 2026-12-04, „Większe przyciski”: obszar stuknięcia ≥ 44 px, wygląd bez zmian */
test('obszar stuknięcia przycisków i pól co najmniej 44×44 px', async ({ page, browserName }) => {
  test.skip(browserName === 'firefox', 'Firefox bez emulacji dotyku zgłasza mysz – rozmiary komputerowe');
  expect(await smallTargets(page, '#top button, #pbar button')).toEqual([]);
  await pressAt(page, ...(await box(page, 'Jeden').then(b => [b.cx, b.cy])));
  await press(page, page.locator('#pbar [data-pb="menu"]'));
  await expect.poll(() => page.locator('#menu').evaluate(e => getComputedStyle(e).transform)).toBe('none');
  expect(await smallTargets(page, '#menu button')).toEqual([]);
  await press(page, page.locator('#menu [data-act="side"]'));
  await expect.poll(() => page.locator('#side').evaluate(e => getComputedStyle(e).transform)).toBe('none');
  const sideSel = '#side button, #side input, #side select';
  expect(await smallTargets(page, sideSel)).toEqual([]);
  await page.locator('#paledit').scrollIntoViewIfNeeded(); // dół panelu: kolory, „Edytuj paletę”
  expect(await smallTargets(page, sideSel)).toEqual([]);
  await page.evaluate(() => toggleSide());
  await press(page, page.locator('#bm'));
  await expect(page.locator('#menu')).toBeVisible();
  expect(await smallTargets(page, '#menu button')).toEqual([]);
  await page.evaluate(() => closeMenu(true));
  await viewPick(page, 'vmd');
  await expect(page.locator('#mdBar')).toBeVisible();
  expect(await smallTargets(page, '#mdBar button, #top button')).toEqual([]);
});

test('rozszerzenia: ☰ → panel od dołu, stuknięcie włącza i nie zamyka, ✕ zamyka; czynność jest w ☰', async ({
  page,
}) => {
  await press(page, page.locator('#bm'));
  await press(page, page.locator('#menu [data-act="ext"]'));
  const m = page.locator('#menu'),
    sw = page.locator('#menu [data-act="ext-lint"]');
  await expect(m).toHaveClass(/sheet/);
  await expect.poll(() => m.evaluate(e => e.getAnimations().length)).toBe(0); // panel wjechał
  await expectOnScreen(page, '#menu, #menu button, #menu .ms, #menu kbd');
  expect(await smallTargets(page, '#menu button')).toEqual([]);
  await expect(sw.locator('kbd')).toBeVisible(); // skróty są na dotyku schowane, stan przełącznika nie
  await press(page, sw);
  await expect(sw).toHaveAttribute('aria-checked', 'true');
  await expect(m).toBeVisible();
  await press(page, page.locator('#menu .msx'));
  await expect(m).toBeHidden();
  await press(page, page.locator('#bm'));
  await expect(page.locator('#menu [data-act="lint"]')).toBeVisible();
});

test('rozszerzenia w widoku .md (bez dolnego paska mapy): panel cały na ekranie', async ({ page }) => {
  await viewPick(page, 'vmd');
  await expect(page.locator('#mdBar')).toBeVisible();
  await press(page, page.locator('#bm'));
  await press(page, page.locator('#menu [data-act="ext"]'));
  const m = page.locator('#menu');
  await expect(m).toHaveClass(/sheet/);
  await expect.poll(() => m.evaluate(e => e.getAnimations().length)).toBe(0);
  await expectOnScreen(page, '#menu, #menu button');
  await press(page, page.locator('#menu [data-act="ext-lint"]'));
  await expect(page.locator('#menu [data-act="ext-lint"]')).toHaveAttribute('aria-checked', 'true');
});

/* prośba użytkownika 2026-12-04 */
test('dwukrotne stuknięcie w słowo otwiera edycję z tym słowem zaznaczonym', async ({ page }) => {
  await loadMap(page, '# Środek\n- Ala ma kota\n');
  await page.waitForTimeout(300);
  const [x, y] = await page.evaluate(() => {
    const n = vis().find(n => n.text === 'Ala ma kota'),
      r = $('sv').getBoundingClientRect();
    return [r.left + tx + (n.x + PX + tw('Ala ma ') + tw('kota') / 2) * k, r.top + ty + n.y * k];
  });
  await pressAt(page, x, y);
  await pressAt(page, x, y);
  await expect(page.locator('#ed')).toBeFocused();
  const w = await page.locator('#ed').evaluate(e => e.value.slice(e.selectionStart, e.selectionEnd));
  expect(w).toBe((await page.evaluate(() => navigator.maxTouchPoints > 0)) ? 'kota' : ''); // Firefox bez dotyku – mysz
});

test('emulacja: mobilna przeglądarka z wąskim ekranem', async ({ page, browserName }) => {
  const env = await page.evaluate(() => ({ ua: navigator.userAgent, w: innerWidth, touch: navigator.maxTouchPoints }));
  expect(env.ua).toContain('Android');
  expect(env.w).toBeLessThanOrEqual(600);
  if (browserName === 'chromium') expect(env.touch).toBeGreaterThan(0);
});

test('start: górny i dolny pasek mieszczą się na ekranie, bez przewijania w bok', async ({ page }) => {
  await expect(page.locator('#pbar')).toBeVisible();
  await expect(page.locator('#bvt')).toBeVisible();
  await expectOnScreen(page, '#top button, #pbar button');
  await noSideScroll(page);
  const b = await page.locator('#pbar').boundingBox();
  expect(b.y + b.height).toBeGreaterThan(page.viewportSize().height - 40); // na dole ekranu
});

test('mapa startowa opisuje gesty palcem i mieści się na ekranie', async ({ page, browserName }) => {
  test.skip(browserName === 'firefox', 'Firefox bez emulacji dotyku zgłasza mysz – dostaje mapę komputerową');
  await page.evaluate(() => localStorage.removeItem('mm.md'));
  await open(page);
  const md = await texts(page);
  expect(md).toContain('# Zacznij tutaj');
  expect(md).toContain('- Stuknij 2× – edytuj tekst');
  expect(md).not.toContain('Dwuklik');
  expect(md).toContain('- Przytrzymaj ikonę u góry – jej nazwa'); // ikony bez podpisów (punkt 10)
  expect(md).toContain('- Gotowe? Menu ☰ → Nowa mapa'); // „Nowa mapa” jest w ☰, nie w „Więcej” (uwaga z telefonu)
  await press(page, page.locator('#bm'));
  await expect(page.locator('#menu [data-act="new"]')).toBeVisible();
  await page.evaluate(() => closeMenu(true));
  const bar = await page.locator('#pbar').boundingBox();
  const top = await page.locator('#top').boundingBox();
  const out = await page.$$eval(
    '#sv g.n > rect',
    (els, lim) =>
      els
        .map(e => ({ t: e.parentElement?.textContent, r: e.getBoundingClientRect() }))
        .filter(({ r }) => r.left < 0 || r.right > innerWidth || r.top < lim.top || r.bottom > lim.bottom)
        .map(({ t }) => t),
    { top: top.y + top.height, bottom: bar.y }
  );
  expect(out).toEqual([]); // cała mapa widoczna między paskami
});

test('stuknięcie w węzeł zaznacza go, „+” dodaje dziecko, wpisany tekst trafia do mapy', async ({ page }) => {
  const b = await box(page, 'Dwa');
  await pressAt(page, b.cx, b.cy);
  await expect.poll(() => selText(page)).toBe('Dwa');
  await press(page, page.locator('#plus:visible'));
  await expect(page.locator('#ed')).toBeVisible();
  await page.keyboard.type('Nowy');
  await page.keyboard.press('Enter');
  await expect.poll(() => texts(page)).toContain('- Dwa\n  - Nowy\n');
  await noSideScroll(page);
});

/* zgłoszenie 2026-12-03: linia zaczynała się na środku niewidocznego obszaru dotyku (22 px obok kółka) –
   wisiała obok „+”, a przy ruchu w lewo przecinała „+” i węzeł */
test('przeciąganie palcem z „+”: linia zaczyna się na brzegu widocznego kółka, w stronę palca', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'prawdziwy dotyk (CDP) tylko w Chromium');
  /* ruchy ułożone pod zoom 100% (ostatni, 14 px, wychodzi poza kółko); start na telefonie mapę oddala (openView) */
  await page.evaluate(() => ((k = 1), go(vis().find(n => n.text === 'Dwa').id)));
  await expect(page.locator('#plus:not(.grow)')).toBeVisible(); // „+” już wyrósł
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const p = await page.locator('#plus').boundingBox();
  const x0 = p.x + p.width / 2,
    y0 = p.y + p.height / 2;
  for (const [dx, dy] of [
    [60, 0],
    [40, 120],
    [-150, 60],
    [10, -200],
    [0, 14],
  ]) {
    await touch('touchStart', x0, y0);
    for (let s = 1; s <= 8; s++) await touch('touchMove', x0 + (dx * s) / 8, y0 + (dy * s) / 8);
    await expect(page.locator('#plusLn')).toBeVisible();
    const g = await page.evaluate(() => {
      const l = /** @type {SVGLineElement} */ (document.querySelector('#plusLn line')),
        c = document.querySelector('.pd circle').getBoundingClientRect(),
        m = $('main').getBoundingClientRect(),
        a = (/** @type {string} */ n) => Number(l.getAttribute(n));
      return {
        cx: c.x + c.width / 2 - m.left,
        cy: c.y + c.height / 2 - m.top,
        r: c.width / 2,
        x1: a('x1'),
        y1: a('y1'),
        x2: a('x2'),
        y2: a('y2'),
      };
    });
    const at = `ruch ${dx},${dy}: ${JSON.stringify(g)}`;
    expect(Math.hypot(g.x1 - g.cx, g.y1 - g.cy), at).toBeCloseTo(g.r, 0); // na brzegu kółka
    const toEnd = Math.hypot(g.x2 - g.cx, g.y2 - g.cy);
    expect(toEnd - Math.hypot(g.x2 - g.x1, g.y2 - g.y1), at).toBeCloseTo(g.r, 0); // od strony palca: nie przecina „+”
    /* ruch w stronę węzła: część linii nad węzłem schowana (dziura w masce = prostokąt węzła) */
    const hole = await page.evaluate(() => {
      const h = document.querySelector('#plusLn .hole'),
        m = $('main').getBoundingClientRect(),
        r = document.querySelector(`#g .n[data-id="${sel}"] rect`).getBoundingClientRect();
      return [h.getAttribute('x') - (r.left - m.left), h.getAttribute('width') - r.width];
    });
    for (const v of hole) expect(Math.abs(v), at).toBeLessThan(1);
    await touch('touchEnd');
    await page.evaluate(() => closeMenu());
  }
});

/* 2026-12-03: panel rósł już przy podniesieniu palca, a kliknięcie, które przeglądarka wysyła po stuknięciu, trafiało
   w to samo miejsce – w suwak pod palcem („Maks. szerokość tekstu” zmieniała się sama) */
test('stuknięcie w nagłówek „Wygląd mapy” rozciąga panel i niczego w nim nie zmienia', async ({ page }) => {
  await press(page, page.locator('#pbar [data-pb="menu"]'));
  await press(page, page.locator('#menu [data-act="side"]'));
  await expect(page.locator('#side')).toHaveClass(/open/);
  const st0 = await page.evaluate(() => JSON.stringify(ST));
  await press(page, page.locator('#side .hh b'));
  await expect(page.locator('#side')).toHaveClass(/full/);
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => JSON.stringify(ST))).toBe(st0);
  await press(page, page.locator('#side .hh b'));
  await expect(page.locator('#side')).not.toHaveClass(/full/);
  expect(await page.evaluate(() => JSON.stringify(ST))).toBe(st0);
});

/* uwaga użytkownika 2026-12-03: „mniejszy próg pchnięcia” – krótkie pociągnięcie palcem przeskakuje o jeden stan */
test('„Wygląd mapy”: krótkie pociągnięcie palcem za uchwyt – cały ekran, połowa, zamknięcie', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'prawdziwy dotyk (CDP) tylko w Chromium');
  await press(page, page.locator('#pbar [data-pb="menu"]'));
  await press(page, page.locator('#menu [data-act="side"]'));
  const cdp = await page.context().newCDPSession(page);
  /* panel stoi na miejscu (wysuwanie i zmiana wysokości skończone) */
  const still = () =>
    expect.poll(() => page.evaluate(() => getComputedStyle($('side')).transform), { timeout: 2000 }).toBe('none');
  const swipe = async dy => {
    await still();
    const g = await page.locator('#side .grip').boundingBox();
    const x = g.x + g.width / 2,
      y = g.y + 10;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    for (let s = 1; s <= 4; s++)
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y: y + (dy * s) / 4, id: 1 }],
      });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const side = page.locator('#side'),
    h0 = (await side.boundingBox()).height;
  await swipe(-80); // wysokość tam, gdzie puszczono (2026-12-04)
  await still();
  expect((await side.boundingBox()).height).toBeCloseTo(h0 + 80, -1);
  await swipe(160);
  await still();
  await expect(side).toHaveClass(/open/);
  expect((await side.boundingBox()).height).toBeCloseTo(h0 - 80, -1);
  await swipe(200); // poniżej 30% ekranu – zamyka
  await expect(side).not.toHaveClass(/open/);
});

/* prośba użytkownika 2026-12-04: „popraw paski przewijania” – przewija się lista, nie cały panel z nagłówkiem */
test('„Więcej”: przewija się tylko lista pod nagłówkiem, nagłówek stoi', async ({ page }) => {
  await page.evaluate(() => deselect()); // szare pozycje na dole – lista dłuższa niż panel
  await press(page, page.locator('#pbar [data-pb="menu"]'));
  const m = page.locator('#menu');
  await expect.poll(() => m.evaluate(e => getComputedStyle(e).transform)).toBe('none');
  const head0 = await m.locator('.msh').boundingBox();
  const scrolled = await m.evaluate(e => {
    const l = /** @type {HTMLElement} */ (e.querySelector('.msb'));
    l.scrollTop = 60;
    return { list: l.scrollTop, panel: e.scrollTop, headIn: !!l.querySelector('.msh') };
  });
  expect(scrolled.list).toBeGreaterThan(0);
  expect(scrolled.panel).toBe(0);
  expect(scrolled.headIn).toBe(false);
  expect(await m.locator('.msh').boundingBox()).toEqual(head0);
});

/* karta 2026-12-04: niedostępne pozycje „Więcej” na dole – panel otwiera się na wysokość dostępnych, uchwyt rozciąga */
test('„Więcej”: szare pozycje pod dostępnymi, widać je po rozciągnięciu uchwytem w górę', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'prawdziwy dotyk (CDP) tylko w Chromium');
  await page.evaluate(() => deselect());
  await press(page, page.locator('#pbar [data-pb="menu"]'));
  const m = page.locator('#menu');
  await expect.poll(() => m.evaluate(e => getComputedStyle(e).transform)).toBe('none');
  const order = await m.locator('button.mi').evaluateAll(bs => bs.map(b => (b.disabled ? 'x' : 'o')).join(''));
  expect(order).toMatch(/^o+x+$/); // najpierw dostępne, potem szare
  const firstOff = m.locator('button.mi:disabled').first();
  const hidden = async () =>
    (await firstOff.boundingBox()).y >= (await m.boundingBox()).y + (await m.boundingBox()).height - 1;
  expect(await hidden()).toBe(true); // szare poza panelem
  const cdp = await page.context().newCDPSession(page);
  const g = await m.locator('.grip').boundingBox(),
    x = g.x + g.width / 2,
    y = g.y + g.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  for (let s = 1; s <= 6; s++)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y - (300 * s) / 6, id: 1 }],
    });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(m).toBeVisible();
  expect(await hidden()).toBe(false); // po rozciągnięciu widać szare
  const tl = await page.locator('#tl').boundingBox();
  expect((await m.boundingBox()).y).toBeGreaterThanOrEqual(tl.y + tl.height); // najwyżej do górnych wysp
  /* zaraz po szybko puszczonym uchwycie stuknięcie działa (rozpęd przewijania połykał pierwsze stuknięcie) */
  await page.waitForTimeout(300);
  await m.locator('[data-act="side"]').tap();
  await expect(page.locator('#side')).toHaveClass(/open/);
});

test('„Więcej” na dolnym pasku: menu całe na ekranie', async ({ page }) => {
  await press(page, page.locator('#pbar [data-pb="menu"]'));
  await expect(page.locator('#menu')).toBeVisible();
  await expectOnScreen(page, '#menu, #menu button');
});

/* przegląd UX 2026-12-04, punkt 4: „Więcej” jako panel od dołu z uchwytem i ✕, bez pozycji z dolnego paska */
test('„Więcej”: panel od dołu przez całą szerokość nad paskiem, bez powtórek z paska, ✕ zamyka', async ({ page }) => {
  await pressAt(page, ...(await box(page, 'Jeden').then(b => [b.cx, b.cy])));
  await press(page, page.locator('#pbar [data-pb="menu"]'));
  const m = page.locator('#menu');
  await expect(m).toHaveClass(/sheet/);
  await expect(m.locator('.grip')).toBeVisible();
  const r = await m.boundingBox(),
    bar = await page.locator('#pbar').boundingBox(),
    W = page.viewportSize().width;
  expect(r.x).toBeLessThan(16);
  expect(r.x + r.width).toBeGreaterThan(W - 16);
  expect(r.y + r.height).toBeLessThanOrEqual(bar.y); // pasek dalej widać
  expect(r.y + r.height).toBeGreaterThan(bar.y - 20); // tuż nad nim
  const ids = await m.locator('button[data-act]').evaluateAll(bs => bs.map(b => b.dataset.act));
  for (const id of ['child', 'sib', 'paste', 'link', 'del']) expect(ids).not.toContain(id);
  for (const id of ['copy', 'cut', 'fit', 'side']) expect(ids).toContain(id);
  await expectOnScreen(page, '#menu');
  await press(page, m.locator('.msx'));
  await expect(m).toBeHidden();
});

test('„Więcej”: ściągnięcie uchwytu w dół zamyka, krótki ruch nie', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'prawdziwy dotyk (CDP) tylko w Chromium');
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const m = page.locator('#menu');
  const pull = async dy => {
    const g = await m.locator('.grip').boundingBox(),
      x = g.x + g.width / 2,
      y = g.y + g.height / 2;
    await touch('touchStart', x, y);
    for (let s = 1; s <= 6; s++) await touch('touchMove', x, y + (dy * s) / 6);
    await touch('touchEnd');
  };
  await press(page, page.locator('#pbar [data-pb="menu"]'));
  await expect(m).toBeVisible();
  await pull(12);
  await expect(m).toBeVisible();
  await expect.poll(() => m.evaluate(e => getComputedStyle(e).transform)).toBe('none'); // stoi, nie zjeżdża
  await pull(400); // poniżej najmniejszej wysokości (30% ekranu albo wysokość przy otwarciu) – zamyka
  await expect(m).toBeHidden();
});

/* karty 2026-12-04: „Wygląd mapy” spójny z „Więcej” – nad dolnym paskiem (pasek widać), z ✕ */
test('„Wygląd mapy”: nad dolnym paskiem jak „Więcej”, ✕ zamyka, „Więcej” przełącza na swój panel', async ({ page }) => {
  await press(page, page.locator('#pbar [data-pb="menu"]'));
  await press(page, page.locator('#menu [data-act="side"]'));
  const s = page.locator('#side');
  await expect(s).toHaveClass(/open/);
  await expect(page.locator('#pbar')).toBeVisible();
  await expect.poll(() => s.evaluate(e => getComputedStyle(e).transform)).toBe('none'); // wjechał
  const r = await s.boundingBox(),
    bar = await page.locator('#pbar').boundingBox();
  expect(r.y + r.height).toBeLessThanOrEqual(bar.y);
  expect(r.y + r.height).toBeGreaterThan(bar.y - 20);
  await expect(page.locator('#sx')).toBeVisible();
  await press(page, page.locator('#pbar [data-pb="menu"]')); // „Więcej” przy otwartym „Wyglądzie mapy”
  await expect(s).not.toHaveClass(/open/);
  await expect(page.locator('#menu')).toHaveClass(/sheet/);
  await press(page, page.locator('#menu [data-act="side"]'));
  await expect(s).toHaveClass(/open/);
  await press(page, page.locator('#sx'));
  await expect(s).not.toHaveClass(/open/);
});

/* 2026-12-05 (znane problemy, punkt 6; karta): stuknięcie w tło nad panelem zamyka go jak „Więcej” i niczego nie odznacza;
   stuknięcie węzła zaznacza, panel zostaje */
test('„Wygląd mapy”: stuknięcie w tło zamyka panel, zaznaczenie zostaje; węzeł – panel zostaje', async ({ page }) => {
  await page.evaluate(() => go(vis().find(n => n.text === 'Dwa').id));
  await page.evaluate(() => toggleSide());
  const s = page.locator('#side');
  await expect(s).toHaveClass(/open/);
  await expect.poll(() => s.evaluate(e => getComputedStyle(e).transform)).toBe('none');
  await press(page, page.locator('#g .n', { hasText: 'Jeden' }).first());
  await expect(s).toHaveClass(/open/);
  expect(await page.evaluate(() => find(sel).n.text)).toBe('Jeden');
  const r = await s.boundingBox(),
    sv = await page.locator('#sv').boundingBox();
  /* puste miejsce mapy nad panelem: pierwszy punkt od lewej, pod którym nie ma węzła */
  const pt = await page.evaluate(
    ([x0, y]) => {
      for (let x = x0 + 8; x < x0 + 300; x += 8)
        if (document.elementFromPoint(x, y)?.closest('#sv') && !document.elementFromPoint(x, y)?.closest('.n'))
          return [x, y];
      return null;
    },
    [sv.x, r.y - 12]
  );
  expect(pt).not.toBeNull();
  await pressAt(page, ...pt);
  await expect(s).not.toHaveClass(/open/);
  expect(await page.evaluate(() => find(sel).n.text)).toBe('Jeden');
});

test('dymek „Usunięto” nad otwartym panelem „Wygląd mapy”, nie na nim', async ({ page }) => {
  await page.evaluate(() => go(vis().find(n => n.text === 'Dwa').id));
  await page.evaluate(() => toggleSide());
  const s = page.locator('#side');
  await expect.poll(() => s.evaluate(e => getComputedStyle(e).transform)).toBe('none');
  await page.evaluate(() => del());
  const t = page.locator('#toast');
  await expect(t).toHaveClass(/on/);
  await expect(s).toHaveClass(/open/);
  await expect
    .poll(async () => (await t.boundingBox()).y + (await t.boundingBox()).height)
    .toBeLessThanOrEqual((await s.boundingBox()).y);
});

test('przytrzymanie węzła otwiera ten sam panel co „Więcej”', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'prawdziwy dotyk (CDP) tylko w Chromium');
  const cdp = await page.context().newCDPSession(page);
  const b = await box(page, 'Dwa');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.cx, y: b.cy, id: 1 }] });
  await page.waitForTimeout(700);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.locator('#menu')).toHaveClass(/sheet/);
  await expect(page.locator('#menu .msh b')).toHaveText('Węzeł: Dwa'); // tytuł panelu zamiast „Więcej” (2026-12-04)
});

test('widok .md: przełącznik, pasek edycji na ekranie, zmiana tekstu wraca na mapę', async ({ page }) => {
  await viewPick(page, 'vmd');
  await expect(page.locator('#txt')).toBeVisible();
  await expect(page.locator('#mdBar')).toBeVisible();
  await expectOnScreen(page, '#mdBar button, #top button');
  await noSideScroll(page);
  await press(page, page.locator('#txt'));
  await page.keyboard.press('Control+End');
  await page.keyboard.type('- Cztery\n');
  await viewPick(page, 'vmap');
  await expect(page.locator('#txt')).toBeHidden();
  await expect.poll(() => texts(page)).toContain('- Cztery\n');
});

/* 4.6 (decyzja 2026-12-20): telefon nie ma paska stanu – numer linii, której mapa nie pokaże, mówi dymek */
test('widok .md na żywo: akapit – dymek z numerem linii, mapa w tle nadąża', async ({ page }) => {
  await viewPick(page, 'vmd');
  await press(page, page.locator('#txt'));
  await page.keyboard.press('Control+End');
  await page.keyboard.type('Akapit\n- Pięć\n');
  await expect(page.locator('#toast')).toContainText('mapa jej nie pokaże');
  await expect.poll(() => page.evaluate(() => vis().map(n => n.text))).toContain('Pięć');
  await expect(page.locator('#txt')).toBeVisible();
});

/* punkt 10 (decyzja 2026-12-09): ikony górnego paska bez podpisów – przytrzymanie pokazuje nazwę, nic nie wykonuje */
test('górny pasek: przytrzymanie ikony pokazuje dymek z nazwą i jej nie wykonuje; stuknięcie działa', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'prawdziwy dotyk (CDP) tylko w Chromium');
  const cdp = await page.context().newCDPSession(page);
  const hold = async (sel, ms) => {
    const b = await page.locator(sel).boundingBox();
    const x = b.x + b.width / 2,
      y = b.y + b.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    await page.waitForTimeout(ms);
  };
  const up = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const tip = page.locator('#lpTip');
  for (const [sel, name] of [
    ['#bm', 'Menu'],
    ['#bu', 'Cofnij'], // wyłączony (nic do cofnięcia) – nazwa i tak widać
    ['#bvt', 'Widok'], // nazwa bez dopisku po dwukropku („Widok: Mapa”)
    ['#srBtn', 'Szukaj w mapie lub wpisz polecenie'],
  ]) {
    await hold(sel, 700);
    await expect(tip).toBeVisible();
    await expect(tip).toHaveText(name);
    // dymek pod ikoną, cały na ekranie
    const [t, b] = [await tip.boundingBox(), await page.locator(sel).boundingBox()];
    expect(t.y).toBeGreaterThanOrEqual(b.y + b.height - 1);
    expect(t.x).toBeGreaterThanOrEqual(0);
    expect(t.x + t.width).toBeLessThanOrEqual(page.viewportSize().width);
    await up();
    await expect(tip).toBeHidden();
  }
  // nic się nie wykonało: menu zamknięte, widok mapy, paleta zamknięta
  await page.waitForTimeout(300);
  await expect(page.locator('#menu')).toBeHidden();
  expect(await page.evaluate(() => !!tv)).toBe(false);
  await expect(page.locator('#cmd')).toBeHidden();
  // krótkie stuknięcie – bez dymka, przycisk działa
  await hold('#bm', 80);
  await up();
  await expect(tip).toBeHidden();
  await expect(page.locator('#menu')).toBeVisible();
});

/* zgłoszenie z telefonu (2026-12-09): dolny pasek .md miał pasek przewijania i dawał się przesuwać – niewidoczne
   pola stuknięcia (::after) wystawały o 1 px, a na 320 px przyciski się nie mieściły */
for (const w of [320, 412])
  test(`widok .md ${w} px: dolny pasek nie przewija się, wszystkie przyciski całe w nim`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 800 });
    await viewPick(page, 'vmd');
    await expect(page.locator('#mdBar')).toBeVisible();
    const r = await page.evaluate(() => {
      const b = $('mdBar'),
        cs = getComputedStyle(b),
        o = b.getBoundingClientRect(),
        out = [...b.querySelectorAll('button')]
          .filter(x => x.offsetWidth)
          .map(x => x.getBoundingClientRect())
          .filter(x => x.left < o.left || x.right > o.right || x.top < o.top || x.bottom > o.bottom).length;
      return { ox: cs.overflowX, oy: cs.overflowY, out, n: b.querySelectorAll('button').length };
    });
    expect(['hidden', 'clip']).toContain(r.ox);
    expect(['hidden', 'clip']).toContain(r.oy);
    expect(r.out).toBe(0);
  });

/* persona z 2026-12-03 (znane problemy 9): Enter + własne „- ” dawało „- - …”, a po „Usuń” na pasku Enter robił dziurę */
test('widok .md: Enter i własny myślnik – jeden punkt; „Usuń” ostatniej linii, Enter – bez pustej linii', async ({
  page,
}) => {
  await viewPick(page, 'vmd');
  await press(page, page.locator('#txt'));
  await page.keyboard.press('Control+End');
  await page.keyboard.press('Backspace'); // kursor na końcu ostatniego punktu, przed końcowym „\n”
  await page.keyboard.press('Enter');
  await page.keyboard.type('- Marketing');
  const v = await page.inputValue('#txt');
  expect(v).toMatch(/\n- Marketing$/);
  await press(page, page.locator('#mdBar [data-md="del"]'));
  await page.keyboard.press('Enter');
  await page.keyboard.type('Sprzedaż');
  expect(await page.inputValue('#txt')).toBe(v.replace(/- Marketing$/, '- Sprzedaż'));
});

/* zgłoszenie z Brave (2026-12-03): po pisaniu w .md i powrocie do mapy dolnego paska nie było. Brave chowa swój dolny
   pasek przy klawiaturze i pokazuje go dopiero po niej: przy chowaniu klawiatury okno jest chwilę WYŻSZE niż w spoczynku,
   a `pbFull.h` (największa wysokość w czasie pisania) to zapamiętywało – #pbar zostawał o tę różnicę pod ekranem */
for (const [name, viaDialog] of [
  ['od razu', false],
  ['przez okienko „Linie, których mapa nie pokaże”', true],
]) {
  test(`klawiatura i dolny pasek przeglądarki (Brave): po powrocie z .md pasek mapy cały na ekranie – ${name}`, async ({
    page,
  }) => {
    const { width: W, height: H } = page.viewportSize(),
      KB = 300,
      TB = 56; /* dolny pasek Brave */
    /* zmiana wysokości okna; Chromium łączy zdarzenia `resize` z jednej klatki – czekamy, aż strona je dostanie */
    const resize = async height => {
      await page.setViewportSize({ width: W, height });
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    };
    await viewPick(page, 'vmd');
    await expect(page.locator('#txt')).toBeVisible();
    await page.locator('#txt').focus();
    await resize(H - KB); // klawiatura
    await resize(H - KB + TB); // Brave chowa swój pasek
    await page.keyboard.press('Control+End');
    await page.keyboard.type(viaDialog ? 'zwykły tekst\ninny\n' : '- Cztery\n');
    /* klawiatura schowana gestem „wstecz” – fokus zostaje w polu; okno najpierw bez paska Brave, potem z nim */
    await resize(H + TB);
    await resize(H);
    await viewPick(page, 'vmap');
    if (viaDialog) await press(page, page.locator('#askb button', { hasText: 'Zamknij mimo to' }));
    await expect(page.locator('#txt')).toBeHidden();
    await expect(page.locator('#pbar')).toBeVisible();
    /* bez dalszego `resize` – okno już ma swoją wysokość */
    await expect
      .poll(
        async () => {
          const b = await page.locator('#pbar').boundingBox();
          return b.y + b.height;
        },
        { timeout: 4000 }
      )
      .toBeLessThanOrEqual(H);
    await expectOnScreen(page, '#pbar button');
  });
}

/* przegląd UX 2026-12-04, punkt 5: przy starcie mapa wychodziła za prawą krawędź, a po „Dopasuj” pisało się w drobnym węźle */
const WIDE = '# Wyjazd w góry\n- Sprzęt do spania\n  - Śpiwór\n  - Karimata\n- Jedzenie\n- Trasa\n';
const BIG =
  '# Korzeń dużej mapy\n' +
  Array.from({ length: 12 }, (_, i) => `- gałąź numer ${i}\n  - liść pierwszy ${i}\n  - liść drugi ${i}`).join('\n') +
  '\n';
/** prostokąty węzłów na ekranie */
const nodeRects = page =>
  page.$$eval('#g .n rect', rs => rs.map(r => r.getBoundingClientRect()).map(r => ({ l: r.left, r: r.right })));

test('otwarcie mapy: cała mapa w poprzek ekranu, napisy nie mniejsze niż zwykle', async ({ page }) => {
  await page.addInitScript(m => localStorage.setItem('mm.md', m), WIDE); // przed skryptami aplikacji – autozapis tego nie nadpisze
  await open(page);
  const k = await page.evaluate(() => k);
  expect(k).toBeGreaterThanOrEqual(await page.evaluate(() => FIT_MIN));
  for (const r of await nodeRects(page)) {
    expect(r.l).toBeGreaterThanOrEqual(0);
    expect(r.r).toBeLessThanOrEqual(page.viewportSize().width);
  }
});

test('otwarcie dużej mapy z pliku: zoom nie spada poniżej progu, korzeń na ekranie', async ({ page }) => {
  await page.evaluate(m => openText(m), BIG); // to, co robi „Otwórz plik…” po wyborze pliku
  expect(await page.evaluate(() => k)).toBeCloseTo(await page.evaluate(() => FIT_MIN), 5);
  const b = await box(page, 'Korzeń dużej mapy');
  const W = page.viewportSize().width;
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.w).toBeLessThanOrEqual(W);
});

test('edycja przy oddalonej mapie przybliża węzeł do 100% i stawia go na środku', async ({ page }) => {
  await loadMap(page, BIG);
  await page.evaluate(() => fitView()); // „Dopasuj całą mapę” – mała skala
  expect(await page.evaluate(() => k)).toBeLessThan(1);
  await press(page, page.locator('#pbar [data-pb="edit"]'));
  await expect(page.locator('#ed')).toBeVisible();
  expect(await page.evaluate(() => k)).toBeGreaterThanOrEqual(1);
  const b = await box(page, 'Korzeń dużej mapy');
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.w).toBeLessThanOrEqual(page.viewportSize().width);
});

test('panel „Wygląd mapy” i szukanie mieszczą się na ekranie', async ({ page }) => {
  await press(page, page.locator('#pbar [data-pb="menu"]')); // na telefonie „Wygląd” jest w „Więcej”
  await press(page, page.locator('#menu [data-act="side"]'));
  await expect(page.locator('#side')).toHaveClass(/open/);
  await expectOnScreen(page, '#side button', true);
  await noSideScroll(page);
  await page.evaluate(() => toggleSide());
  await press(page, page.locator('#srBtn'));
  await expect(page.locator('#sr')).toBeVisible();
  await expectOnScreen(page, '#sr');
  await noSideScroll(page);
});

/* 3.6 widok drzewa: wejście z menu widoku, stuknięcie zaznacza, dwukrotne – edycja, przytrzymanie – „Więcej” wiersza */
test('drzewko: stuknięcie, dwukrotne stuknięcie, przytrzymanie; lista na ekranie, dolny pasek działa', async ({
  page,
  browserName,
}) => {
  await viewPick(page, 'vtree');
  await expect(page.locator('#tree')).toBeVisible();
  await expect(page.locator('#pbar')).toBeVisible();
  await expectOnScreen(page, '#tree .trw', true);
  await noSideScroll(page);
  const row = t => page.locator('#tree .trw', { has: page.locator('.tt', { hasText: new RegExp(`^${t}$`) }) });
  await press(page, row('1b').locator('.tt'));
  expect(await selText(page)).toBe('1b');
  // dolny pasek: Dodaj → Brat, od razu edycja pod wierszem
  await press(page, page.locator('#pbar [data-pb="add"]'));
  await press(page, page.locator('#menu [data-act="sib"]'));
  await expect(page.locator('#ed')).toBeVisible();
  await page.keyboard.type('Nowy');
  await page.keyboard.press('Enter');
  await expect(row('Nowy')).toHaveCount(1);
  await page.screenshot({ path: test.info().outputPath('drzewko.png') });
  if (browserName !== 'chromium') return; // dotyk (CDP) tylko w Chromium
  await page.locator('#ed').evaluate(e => e.blur());
  await page.waitForTimeout(700); // bez połykania kliknięć po dotyku
  const b = await row('Dwa').locator('.tt').boundingBox();
  await page.touchscreen.tap(b.x + 5, b.y + b.height / 2);
  await page.touchscreen.tap(b.x + 5, b.y + b.height / 2);
  await expect(page.locator('#ed')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#ed')).toBeHidden();
  const cdp = await page.context().newCDPSession(page);
  const t = await row('Trzy').boundingBox(),
    p = { x: t.x + 30, y: t.y + t.height / 2, id: 1 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
  await page.waitForTimeout(700);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.locator('#menu')).toHaveClass(/sheet/);
  await expect(page.locator('#menu .msh b')).toHaveText('Węzeł: Trzy');
});

test('drzewko: przeciągnięcie palcem za uchwyt ⋮⋮ przenosi gałąź, lista się przy tym nie przewija', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'prawdziwy dotyk (CDP) tylko w Chromium');
  await viewPick(page, 'vtree');
  await page.waitForTimeout(700);
  const row = t => page.locator('#tree .trw', { has: page.locator('.tt', { hasText: new RegExp(`^${t}$`) }) });
  const cdp = await page.context().newCDPSession(page);
  const h = await row('Trzy').locator('.trh').boundingBox(),
    t = await row('Jeden').boundingBox();
  const pt = (x, y) => [{ x, y, id: 1 }];
  const y0 = await page.locator('#tree').evaluate(e => e.scrollTop);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: pt(h.x + h.width / 2, h.y + h.height / 2),
  });
  for (let i = 1; i <= 6; i++)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: pt(
        h.x + h.width / 2 - i * 20,
        h.y + h.height / 2 + ((t.y + t.height / 2 - h.y - h.height / 2) * i) / 6
      ),
    });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => texts(page)).toContain('- Jeden\n  - 1a\n  - 1b\n  - Trzy');
  expect(await page.locator('#tree').evaluate(e => e.scrollTop)).toBe(y0);
  await expect(page.locator('#menu')).toBeHidden(); // bez menu przytrzymania
});

test('link (4.2): stuknięcie ↗ zaznaczonego węzła otwiera; kilka linków – lista; „Otwórz link” w „Więcej”', async ({
  page,
}) => {
  await loadMap(page, '# R\n\n- Raport https://example.com/r\n- [A](https://a.example) [B](https://b.example)\n');
  await page.evaluate(() => {
    window._opened = [];
    window.open = u => (window._opened.push(u), null);
  });
  const pickT = t => page.evaluate(x => go(vis().find(n => n.text.startsWith(x)).id), t);
  const ic = () => page.locator('#g .n.sel .lk').evaluate(e => e.getBoundingClientRect().toJSON());
  await pickT('Raport');
  await page.waitForTimeout(300);
  let r = await ic();
  await pressAt(page, r.x + r.width / 2, r.y + r.height / 2);
  await expect.poll(() => page.evaluate(() => window._opened)).toEqual(['https://example.com/r']);
  await expect(page.locator('#ed')).toBeHidden();
  await pickT('[A]');
  await page.waitForTimeout(300);
  r = await ic();
  await pressAt(page, r.x + r.width / 2, r.y + r.height / 2);
  await expect(page.locator('#menu [data-act="url-1"]')).toBeVisible();
  await expectOnScreen(page, '#menu');
  await press(page, page.locator('#menu [data-act="url-1"]'));
  await expect.poll(() => page.evaluate(() => window._opened.at(-1))).toBe('https://b.example');
  await expect(page.locator('#menu')).toBeHidden();
  await press(page, page.locator('#pbar [data-pb="menu"]'));
  await expect(page.locator('#menu [data-act="url"]')).toBeVisible();
});

test('notatka: stuknięcie 📝 otwiera panel od dołu na całą szerokość, ✕ zapisuje', async ({ page }) => {
  await loadMap(page, '# R\n\n- Zakupy\n  > mleko\n- b\n');
  await page.waitForTimeout(300);
  /* prostokąt z przeglądarki: `boundingBox()` Playwrighta w Firefoksie daje dla `tspan` całą linię tekstu */
  const ic = await page.locator('#g .nt').evaluate(e => e.getBoundingClientRect().toJSON());
  await pressAt(page, ic.x + ic.width / 2, ic.y + ic.height / 2);
  const p = page.locator('#note');
  await expect(p).toBeVisible();
  await expect(p).toHaveClass(/sheet/);
  await expect.poll(() => p.evaluate(e => getComputedStyle(e).transform)).toBe('none');
  const b = await p.boundingBox(),
    vw = await page.evaluate(() => innerWidth);
  expect(b.width).toBeGreaterThan(vw - 40);
  await expectOnScreen(page, '#note, #noteX, #noteT');
  await page.locator('#noteT').fill('mleko\nchleb');
  await press(page, page.locator('#noteX'));
  await expect(p).toBeHidden();
  expect(await texts(page)).toBe('# R\n\n- Zakupy\n  > mleko\n  > chleb\n- b\n');
  await noSideScroll(page);
  /* drzewko: notatka pod wierszem, stuknięcie – ten sam panel */
  await viewPick(page, 'vtree');
  await press(page, page.locator('#tree .trn'));
  await expect(p).toHaveClass(/sheet/);
  await expect(page.locator('#noteT')).toHaveValue('mleko\nchleb');
  await press(page, page.locator('#noteX'));
  await expect(p).toBeHidden();
  await expectOnScreen(page, '#tree .trn', true);
});

/* zadania (4.3): stuknięcie w pole odhacza (bez edycji), „Zadanie” w „Więcej”, pole w drzewku */
test('zadanie: stuknięcie w pole odhacza, „Zadanie” w „Więcej” przełącza, w drzewku pole też', async ({ page }) => {
  await loadMap(page, '# R\n\n- [ ] mleko\n- Pranie\n');
  await page.evaluate(() => {
    k = 1;
    render(true);
  });
  await page.waitForTimeout(1000);
  const tb = await page.evaluate(() => {
    const n = vis().find(n => n.text === 'mleko'),
      r = document.querySelector(`#g .n[data-id="${n.id}"] .tb`).getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  });
  await pressAt(page, ...tb);
  expect(await page.evaluate(() => vis().find(n => n.text === 'mleko').task)).toBe(1);
  expect(await page.evaluate(() => editing)).toBeFalsy();
  await pressAt(page, ...(await box(page, 'Pranie').then(b => [b.cx, b.cy])));
  await press(page, page.locator('#pbar [data-pb="menu"]'));
  const m = page.locator('#menu');
  await expect(m.locator('[data-act="task"]')).toBeVisible();
  await press(page, m.locator('[data-act="task"]'));
  expect(await texts(page)).toContain('- [ ] Pranie\n');
  await expect(m).toBeHidden();
  await viewPick(page, 'vtree');
  const c = page.locator('#tree .trw', { hasText: 'Pranie' }).locator('.tc');
  await press(page, c);
  expect(await texts(page)).toContain('- [x] Pranie\n');
  await expectOnScreen(page, '#tree .tc', true);
});

/* tagi (4.4): stuknięcie w pigułkę tylko zaznacza; „Filtruj tag” w „Więcej”; „#tag ✕” pod paskiem na ekranie, ✕ wyłącza */
test('tag: stuknięcie zaznacza, „Filtruj tag” w „Więcej” włącza filtr, ✕ pod paskiem wyłącza', async ({ page }) => {
  await page.evaluate(() => extToggle('tags')); /* rozszerzenie (8.0), domyślnie wyłączone */
  await loadMap(page, '# R\n\n- Strona #praca\n- Pranie\n');
  await page.evaluate(() => {
    k = 1;
    render(true);
  });
  await page.waitForTimeout(1000);
  const tp = await page.evaluate(() => {
    const n = vis().find(n => n.text === 'Strona #praca'),
      r = document.querySelector(`#g .n[data-id="${n.id}"] .tgp`).getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  });
  await pressAt(page, ...tp);
  expect(await page.evaluate(() => [S()?.n.text, tagF])).toEqual(['Strona #praca', '']);
  await press(page, page.locator('#pbar [data-pb="menu"]'));
  const m = page.locator('#menu');
  await expect(m.locator('[data-act="tagf"]')).toBeVisible();
  await press(page, m.locator('[data-act="tagf"]'));
  expect(await page.evaluate(() => tagF)).toBe('praca');
  await expect(m).toBeHidden();
  await expectOnScreen(page, '#tagF', true);
  const bars = await page.evaluate(() =>
    [$('tagF').getBoundingClientRect(), $('top').querySelector('.island').getBoundingClientRect()].map(r => [
      r.top,
      r.bottom,
    ])
  );
  expect(bars[0][0]).toBeGreaterThan(bars[1][1]); /* pod wyspami górnego paska, nie na nich */
  await press(page, page.locator('#tagFX'));
  expect(await page.evaluate(() => tagF)).toBe('');
  await expect(page.locator('#tagF')).toBeHidden();
});

/* skupienie (4.5): „Skup się” w „Więcej”, potem „Wyłącz skupienie” w tym samym miejscu */
test('skupienie: „Skup się” w „Więcej” pokazuje gałąź, drugi raz – wyłącza', async ({ page }) => {
  await page.evaluate(() => extToggle('focus')); /* rozszerzenie (8.0) */
  await loadMap(page, '# R\n\n- A\n  - A1\n- B\n');
  await page.waitForTimeout(1000);
  await pressAt(page, ...(await box(page, 'A').then(b => [b.cx, b.cy])));
  await press(page, page.locator('#pbar [data-pb="menu"]'));
  const m = page.locator('#menu');
  await press(page, m.locator('[data-act="focus"]'));
  expect(await page.evaluate(() => vis().map(n => n.text))).toEqual(['A', 'A1']);
  await expect(m).toBeHidden();
  await press(page, page.locator('#pbar [data-pb="menu"]'));
  await expect(m.locator('[data-act="focus"]')).toHaveText(/Wyłącz skupienie/);
  await press(page, m.locator('[data-act="focus"]'));
  expect(await page.evaluate(() => fc)).toBe(0);
});

test('„Nowa mapa” z szablonu (4.7): ☰ → lista cała na ekranie, SWOT, „Zastąp” → edycja tytułu', async ({ page }) => {
  await page.evaluate(() => extToggle('tpl')); /* rozszerzenie (8.0) */
  await press(page, page.locator('#bm'));
  await press(page, page.locator('#menu [data-act="new"]'));
  const ask = page.locator('#ask');
  await expect(ask.locator('button')).toHaveText(['Pusta mapa', 'SWOT', '5 Whys', 'Retrospective …', 'Anuluj']);
  await expectOnScreen(page, '#askb button');
  await press(page, ask.getByRole('button', { name: 'SWOT' }));
  await press(page, ask.getByRole('button', { name: 'Zastąp' })); /* mapa testowa nie jest w pliku */
  await expect(page.locator('#ed')).toBeVisible();
  expect(await page.evaluate(() => root.children[0].children.map(n => n.text))).toEqual([
    'Mocne strony',
    'Słabe strony',
    'Szanse',
    'Zagrożenia',
  ]);
  /* cała mapa na ekranie, nie korzeń na środku i gałęzie za prawym brzegiem (decyzja 2026-12-25, punkt 6) */
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          [...document.querySelectorAll('#g .n')]
            .map(g => g.getBoundingClientRect())
            .filter(r => r.left < 0 || r.right > innerWidth).length
      )
    )
    .toBe(0);
});
