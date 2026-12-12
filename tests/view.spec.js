// Widok i pomoc: podpowiedzi, dopasowanie, panel pomocy.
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

test('podpowiedź w pasku stanu po najechaniu na węzeł i tło', async ({ page }) => {
  await loadMap(page, MD);
  const b = await box(page, 'Dwa');
  await page.mouse.move(b.cx, b.cy);
  await expect(page.locator('#hint')).toContainText('dwuklik – edytuj');
  const sv = await page.locator('#sv').boundingBox();
  await page.mouse.move(sv.x + 10, sv.y + sv.height - 10);
  await expect(page.locator('#hint')).toContainText('kółko – zoom');
});

test('mapa startowa na komputerze opisuje mysz i skróty z tabeli czynności', async ({ page }) => {
  await page.evaluate(() => localStorage.removeItem('mm.md'));
  await open(page);
  const md = await texts(page);
  expect(md).toContain('# Zacznij tutaj');
  expect(md).toContain('- Dwuklik albo Spacja – edytuj tekst');
  expect(md).not.toContain('Stuknij');
  expect(md).toContain('- Gotowe? Menu ☰ → Nowa mapa');
  await page.locator('#bm').click();
  await expect(page.locator('#menu [data-act="new"]')).toBeVisible();
  await page.keyboard.press('Escape');
  const k = await page.evaluate(() => Object.fromEntries(ACT.filter(a => a.k).map(a => [a.id, a.k])));
  expect(k.edit).toContain('Spacja'); // skróty z mapy startowej muszą istnieć
  expect(k.child).toContain('Tab');
  expect(k.sib).toContain('Enter');
  expect(k.help).toContain('Ctrl+/');
  expect(await page.evaluate(() => localStorage.getItem('mm.md'))).toBeNull(); // bez zmian nic się nie zapisuje
});

test('dwuklik na tle i „=” dopasowują widok do ekranu', async ({ page }) => {
  await loadMap(
    page,
    MD + '- ' + 'x '.repeat(5) + '\n'.repeat(1) + Array.from({ length: 30 }, (_, i) => `- węzeł ${i}`).join('\n')
  );
  await page.keyboard.press('=');
  const sv = await page.locator('#sv').boundingBox();
  const all = await page.$$eval('#g .n rect', rs =>
    rs.map(r => r.getBoundingClientRect()).map(r => ({ t: r.top, b: r.bottom }))
  );
  expect(Math.min(...all.map(r => r.t))).toBeGreaterThanOrEqual(sv.y);
  expect(Math.max(...all.map(r => r.b))).toBeLessThanOrEqual(sv.y + sv.height);
});

/* decyzja 2026-12-12: po otwarciu mapy i przy starcie zawsze dopasowanie – także na komputerze i w układzie „w lewo”
   (wcześniej korzeń stał przy lewej krawędzi, a gałęzie wychodziły za ekran) */
const LEFT = '# Korzeń\n<!--layout:left-->\n\n- pierwsza gałąź\n  - liść a\n  - liść b\n- druga gałąź\n- trzecia\n';
const allInView = async page => {
  const sv = await page.locator('#sv').boundingBox();
  const rs = await page.$$eval('#g .n rect', rs => rs.map(r => r.getBoundingClientRect().toJSON()));
  expect(rs.length).toBeGreaterThanOrEqual(6);
  for (const r of rs) {
    expect(r.left).toBeGreaterThanOrEqual(sv.x);
    expect(r.right).toBeLessThanOrEqual(sv.x + sv.width);
    expect(r.top).toBeGreaterThanOrEqual(sv.y);
    expect(r.bottom).toBeLessThanOrEqual(sv.y + sv.height);
  }
};

test('start na komputerze: cała mapa w widoku, także w układzie „w lewo”; małej nie powiększa', async ({ page }) => {
  await page.addInitScript(m => localStorage.setItem('mm.md', m), LEFT);
  await open(page);
  await allInView(page);
  expect(await page.evaluate(() => k)).toBe(1);
});

test('otwarcie pliku na komputerze: cała mapa w widoku, także po przesunięciu widoku', async ({ page }) => {
  await page.evaluate(() => ((tx = -2000), (ty = 900), apply()));
  await page.evaluate(m => openText(m), LEFT);
  await allInView(page);
});

test.describe('pomoc', () => {
  test('komputer: panel na dolnej połowie, w kolumnach, mapa nad nim widoczna', async ({ page }) => {
    await page.keyboard.press('?');
    const h = await page.locator('#help').boundingBox(),
      m = await page.locator('#main').boundingBox();
    expect(Math.abs(h.y - (m.y + m.height / 2))).toBeLessThan(2);
    expect(Math.abs(h.y + h.height - (m.y + m.height))).toBeLessThan(2);
    const cols = await page.$eval('#help .hb', e => getComputedStyle(e).gridTemplateColumns.split(' ').length);
    expect(cols).toBeGreaterThan(1);
    await expect(page.locator('#help h3')).toHaveCount(9); // także „Szukanie”, „Widok .md” i „Widok .md – tryb vim”
    await expect(page.locator('#help kbd').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#help')).toBeHidden();
  });

  test('przycisk zamknięcia i klawisz ? przełączają pomoc; klik w treść jej nie zamyka', async ({ page }) => {
    await page.keyboard.press('?');
    await page.locator('#help h3').first().click();
    await expect(page.locator('#help')).toBeVisible();
    await page.keyboard.press('?');
    await expect(page.locator('#help')).toBeHidden();
    await page.click('#bm');
    await act(page, 'help').click();
    await page.click('#hx');
    await expect(page.locator('#help')).toBeHidden();
  });

  test.describe('telefon', () => {
    test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    test('pełny ekran, jedna kolumna, czytelna czcionka, najpierw dotyk', async ({ page }) => {
      await page.click('#bm');
      await page.waitForTimeout(400);
      await act(page, 'help').click();
      const h = await page.locator('#help').boundingBox(),
        p = await page.locator('#pbar').boundingBox();
      const tl = await page.locator('#tl').boundingBox();
      expect(h.y).toBeGreaterThanOrEqual(tl.y + tl.height); // pod wyspami górnego paska, nagłówek pomocy widoczny
      expect(h.y).toBeCloseTo(tl.y + tl.height + 12, 0); // odstęp jak od krawędzi ekranu (12 px, 2026-12-03)
      expect(h.y + h.height).toBeCloseTo(p.y + p.height, 0); // zasłania dolny pasek: kończy się tam, gdzie on (2026-12-02)
      expect(await page.$eval('#help .hb', e => getComputedStyle(e).gridTemplateColumns.split(' ').length)).toBe(1);
      expect(await page.$eval('#help dd', e => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(16);
      await expect(page.locator('#help h3').first()).toHaveText('Dotyk');
      const over = await page.$eval('#help .hb', e => e.scrollWidth - e.clientWidth);
      expect(over).toBeLessThanOrEqual(0); // nic nie wystaje w poziomie
      await page.click('#hx');
      await expect(page.locator('#help')).toBeHidden();
    });
  });
});

test('pomoc na komputerze przesuwa mapę nad panel i oddaje ją po zamknięciu', async ({ page }) => {
  const ty0 = await page.evaluate(() => ty);
  await page.keyboard.press('?');
  const h = await page.locator('#help').boundingBox();
  expect(await page.evaluate(() => ty)).toBeCloseTo(ty0 - h.height / 2, 0);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => ty)).toBeCloseTo(ty0, 0);
});

test('pasek przewijania: cienki w każdym przewijanym miejscu, kolor zgodny z trybem', async ({ page }) => {
  // każde pole tekstowe i każdy element z overflow auto/scroll (także ukryte panele)
  const bars = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('*')]
        .filter(e => {
          const s = getComputedStyle(e);
          return e.tagName === 'TEXTAREA' || /auto|scroll/.test(s.overflowX + s.overflowY);
        })
        .map(e => {
          const s = getComputedStyle(e);
          return { id: e.id || e.className, w: s.scrollbarWidth, c: s.scrollbarColor };
        })
    );
  const theme = t => page.evaluate(t => (document.documentElement.dataset.theme = t), t);
  await page.evaluate(() => drawEmoji()); // siatka emoji powstaje dopiero przy otwarciu okienka
  await theme('light');
  const light = await bars();
  const ids = light.map(b => b.id);
  for (const id of ['srL', 'sb', 'txt', 'hb', 'grid', 'askf']) expect(ids).toContain(id);
  for (const b of light) {
    expect(b, b.id).toMatchObject({ w: 'thin' });
    expect(b.c, b.id).not.toBe('auto');
  }
  await theme('dark');
  const dark = await bars();
  for (const [i, b] of dark.entries()) {
    expect(b, b.id).toMatchObject({ w: 'thin' });
    expect(b.c, b.id).not.toBe(light[i].c); // ciemny tryb = inny kolor paska
  }
});

/* Widok skakał na wąskim ekranie (persony 2026-12-03, znane problemy 3): węzeł przy brzegu trafiał na środek ekranu
   i reszta mapy wyjeżdżała za brzeg – teraz widok przesuwa się tylko o tyle, ile trzeba (z miejscem na „+”) */
test.describe('zaznaczony węzeł przy brzegu: najmniejsze przesunięcie widoku', () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  /** zaznacza `t`, ustawia widok tak, by prawy brzeg węzła był `gap` px od prawej krawędzi, i odświeża widok */
  const nearRight = (page, t, gap) =>
    page.evaluate(
      ([t, gap]) => {
        k = 1;
        const n = vis().find(n => n.text === t);
        sel = n.id;
        const W = $('sv').getBoundingClientRect().width - rightIn();
        tx = W - gap - (n.x + n.w);
        ty = 300;
        render();
        lay();
        const r = vis().find(n => n.text === 'Korzeń');
        return { W, right: n.x + n.w + tx, left: n.x + tx, rootLeft: r.x + tx };
      },
      [t, gap]
    );

  test('węzeł przy prawym brzegu: obok zostaje miejsce na „+”, reszta mapy nie znika', async ({ page }) => {
    await loadMap(page, '# Korzeń\n\n- Gałąź\n  - Liść\n');
    const r = await nearRight(page, 'Liść', 5);
    expect(r.right).toBeLessThanOrEqual(r.W - 50); // miejsce na „+” (44 px) przy brzegu
    expect(r.right).toBeGreaterThan(r.W - 80); // tylko tyle, ile trzeba – nie na środek
    expect(r.rootLeft).toBeGreaterThanOrEqual(0); // korzeń dalej na ekranie
  });

  test('węzeł daleko od brzegu: widok stoi', async ({ page }) => {
    await loadMap(page, '# Korzeń\n\n- Gałąź\n  - Liść\n');
    const r = await nearRight(page, 'Liść', 120);
    expect(r.right).toBeCloseTo(r.W - 120, 0);
  });

  /* po „Dopasuj całą mapę” „+” przy skrajnym węźle wystawał za ekran (persony 2026-12-03, znane problemy 4) */
  test('„Dopasuj całą mapę”: „+” przy skrajnym węźle cały na ekranie', async ({ page }) => {
    await loadMap(page, '# Korzeń\n\n- Gałąź pierwsza\n  - Liść daleko po prawej stronie\n- Druga\n');
    await page.evaluate(() => {
      go(vis().find(n => n.text.startsWith('Liść')).id);
      fitView();
    });
    const vw = page.viewportSize().width;
    await expect
      .poll(async () => {
        const b = await page.locator('#plus').boundingBox();
        return b && b.x >= 0 && b.x + b.width <= vw;
      })
      .toBe(true);
  });

  test('węzeł przy lewym brzegu: przesunięcie tylko do marginesu', async ({ page }) => {
    await loadMap(page, '# Korzeń\n\n- Gałąź\n  - Liść\n');
    const r = await page.evaluate(() => {
      k = 1;
      const n = vis().find(n => n.text === 'Gałąź');
      sel = n.id;
      tx = -n.x - 20; /* lewy brzeg węzła 20 px za ekranem */
      ty = 300;
      render();
      lay();
      return n.x + tx;
    });
    expect(r).toBeGreaterThanOrEqual(30);
    expect(r).toBeLessThan(70);
  });
});
