// Górny pasek: ikony, objaśnienia, kolejność, przełącznik Markdown/mapa, menu „…”.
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

test.describe('górny pasek', () => {
  test('ikony z objaśnieniami („Aa” i podpisy widoków to napisy); operacje na węzłach w menu', async ({ page }) => {
    const btns = page.locator('#top button');
    await expect(btns).toHaveCount(14); // z „Wróć”, lupą pola szukania i przełącznikiem widoku (widać je tylko na telefonie) oraz ✕ skupienia i filtra tagu
    const text = { bv: 'Mapa', bt: '.md', btr: 'Drzewko', bp: 'Aa' }; // bvt – sama ikona; nazwa pliku to napis na tle mapy (#fn)
    for (const b of await btns.all()) {
      const id = await b.getAttribute('id');
      await expect(b.locator('svg.ic')).toHaveCount(id === 'bp' ? 0 : 1);
      expect((await b.innerText()).trim()).toBe(text[id] || '');
      expect(await b.getAttribute('data-tip')).toBeTruthy();
      expect(await b.getAttribute('aria-label')).toBe(await b.getAttribute('data-tip'));
    }
    for (const id of ['bn', 'bc', 'be', 'bd', 'bh']) await expect(page.locator('#' + id)).toHaveCount(0);
  });

  test('przełącznik Mapa / .md: wciśnięty bieżący widok; w .md układ, dopasuj i „Aa” wyszarzone, historia działa', async ({
    page,
  }) => {
    const bv = page.locator('#bv'),
      bt = page.locator('#bt'),
      off = ['bf', 'bz', 'bp'];
    await loadMap(page, MD); // dwa poziomy – „zwiń wszystko” ma co zwinąć
    await expect(bv).toHaveAttribute('aria-pressed', 'true');
    await expect(bt).toHaveAttribute('aria-pressed', 'false');
    await bt.click();
    await expect(page.locator('#txt')).toBeVisible();
    await expect(bt).toHaveAttribute('aria-pressed', 'true');
    await expect(bv).toHaveAttribute('aria-pressed', 'false');
    for (const id of off) await expect(page.locator('#' + id)).toBeDisabled();
    await expect(page.locator('#bu')).toBeDisabled(); // w tekście nic do cofnięcia (mdbar.spec.js)
    await expect(page.locator('#br')).toBeDisabled(); // nic do ponowienia (mdbar.spec.js)
    await bt.click(); // wciśnięty widok – bez zmiany
    await expect(page.locator('#txt')).toBeVisible();
    await bv.click();
    await expect(page.locator('#txt')).toBeHidden();
    await expect(bv).toHaveAttribute('aria-pressed', 'true');
    await expect(bt).toHaveAttribute('aria-pressed', 'false');
    for (const id of off) await expect(page.locator('#' + id)).toBeEnabled();
  });

  test('„Zwiń / Rozwiń wszystko” obok „Dopasuj”: jeden przycisk przełącza się według mapy; cofanie', async ({
    page,
  }) => {
    const bz = page.locator('#bz');
    await loadMap(page, MD);
    const tl = await page.$$eval('#tl button', bs => bs.map(b => b.id));
    expect(tl.indexOf('bz')).toBe(tl.indexOf('bf') + 1);
    await expect(bz).toHaveAttribute('data-tip', 'Zwiń wszystko (zM)');
    await expect(bz).toHaveAttribute('aria-label', 'Zwiń wszystko (zM)');
    await bz.click();
    expect(await texts(page)).toContain('- Jeden <!--c-->');
    await expect(bz).toHaveAttribute('data-tip', 'Rozwiń wszystko (zR)');
    await bz.click();
    expect(await texts(page)).not.toContain('<!--c-->');
    await expect(bz).toHaveAttribute('data-tip', 'Zwiń wszystko (zM)');
    await page.keyboard.press('Control+z');
    expect(await texts(page)).toContain('- Jeden <!--c-->');
    await expect(bz).toHaveAttribute('data-tip', 'Rozwiń wszystko (zR)');
    /* zwinięty ręcznie jeden węzeł, reszta rozwinięta – „Zwiń wszystko” */
    await loadMap(page, '# R\n- a <!--c-->\n  - a1\n- b\n  - b1\n');
    await expect(bz).toHaveAttribute('data-tip', 'Zwiń wszystko (zM)');
    /* nic do zwinięcia – wyszarzony */
    await loadMap(page, '# R\n- a\n- b\n');
    await expect(bz).toBeDisabled();
  });

  test('panel wyglądu chowa się na czas widoku .md i wraca razem z mapą', async ({ page }) => {
    await page.click('#bp');
    await expect(page.locator('#side')).toHaveClass(/open/);
    await page.click('#bt');
    await expect(page.locator('#side')).not.toHaveClass(/open/);
    await page.keyboard.press('Escape'); // pisanie → tryb vim (mdvim.js)
    await page.click('#bv'); // tryb vim → mapa (przycisk „Mapa”)
    await expect(page.locator('#txt')).toBeHidden();
    await expect(page.locator('#side')).toHaveClass(/open/);
    await expect(page.locator('#bp')).toHaveClass(/on/);
  });

  test('wyspy nad mapą: mapa od górnej krawędzi, „Dopasuj” nie chowa węzłów pod przyciskami', async ({ page }) => {
    await loadMap(page, LONG);
    expect((await page.locator('#sv').boundingBox()).y).toBeLessThanOrEqual(1);
    await page.click('#bf');
    const under = (await page.locator('#tl').boundingBox()).y + (await page.locator('#tl').boundingBox()).height;
    const tops = await page.$$eval('#g .n', ns => ns.map(n => n.getBoundingClientRect().top));
    expect(Math.min(...tops)).toBeGreaterThanOrEqual(under);
  });

  test('zapis w widoku tekstowym zapisuje to, co jest w tekście', async ({ page }) => {
    await page.evaluate(() => {
      window.showSaveFilePicker = undefined;
    }); // bez systemowego okna → pobranie pliku
    await page.click('#bt');
    await page.fill('#txt', '# Z tekstu\n- a\n');
    const dl = page.waitForEvent('download');
    await page.click('#bm');
    await act(page, 'save').click();
    const f = await (await dl).path();
    expect(require('fs').readFileSync(f, 'utf8')).toBe('# Z tekstu\n\n- a\n');
  });

  test('objaśnienie pojawia się po najechaniu', async ({ page }) => {
    await page.hover('#bu');
    await page.waitForTimeout(600);
    const tip = await page.$eval('#bu', b => getComputedStyle(b, '::after').content);
    expect(tip).toContain('Cofnij');
  });

  test('układ wybiera się w panelu „Aa” – bieżący wciśnięty; na pasku nie ma przycisku układu', async ({ page }) => {
    await expect(page.locator('#bl')).toHaveCount(0);
    await page.click('#bp');
    const lays = page.locator('#side .lays button');
    await expect(lays).toHaveCount(4);
    await expect(page.locator('#side .lays [data-act="lay-right"]')).toHaveClass(/on/);
    await page.click('#side .lays [data-act="lay-both"]');
    expect(await page.evaluate(() => dir)).toBe('both');
    await expect(page.locator('#side .lays .on')).toHaveAttribute('data-act', 'lay-both');
    await expect(page.locator('#side')).toHaveClass(/open/); // panel zostaje otwarty
  });

  test('menu „więcej”: tryb jasny / ciemny, pomoc', async ({ page }) => {
    await page.click('#bm');
    await act(page, 'theme').click();
    const t1 = await page.evaluate(() => document.documentElement.dataset.theme);
    await page.click('#bm');
    await act(page, 'theme').click();
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).not.toBe(t1);
    await page.click('#bm');
    await act(page, 'help').click();
    await expect(page.locator('#help')).toBeVisible();
    await page.click('#hx');
    await expect(page.locator('#help')).toBeHidden();
  });
});

test.describe('pasek: ☰ po lewej, widoki i panel wyglądu po prawej', () => {
  test('☰ jest pierwsze, zaczyna się od „Plik” i „Otwórz”; ostatnie „Aa”', async ({ page }) => {
    const ids = await page.$$eval('#top button', bs => bs.map(b => b.id));
    expect(ids[0]).toBe('bm');
    expect(ids[ids.length - 1]).toBe('bp');
    await expect(page.locator('#bo')).toHaveCount(0);
    await page.click('#bm');
    const m = await menu(page).boundingBox(),
      b = await page.locator('#bm').boundingBox();
    expect(Math.abs(m.x - b.x)).toBeLessThan(2); // rozwija się pod przyciskiem, przy lewej krawędzi
    await expect(page.locator('#menu .mh').first()).toHaveText('Plik');
    await expect(page.locator('#menu .mh').nth(1)).toHaveText('Eksport');
    await expect(page.locator('#menu button').first()).toHaveAttribute('data-act', 'open');
    await expect(act(page, 'open').locator('kbd')).toHaveText('Ctrl+O');
  });
});

test.describe('pasek: kolejność', () => {
  test('z lewej ☰, cofnij, ponów, dopasuj, zwiń / rozwiń; na środku pole szukania; z prawej Mapa / .md i „Aa”', async ({
    page,
  }) => {
    const ids = await page.$$eval('#top button', bs => bs.map(b => b.id));
    expect(ids).toEqual([
      'bm',
      'bu',
      'br',
      'bf',
      'bz',
      'srBack',
      'fcPX',
      'tagFX',
      'bv',
      'bt',
      'btr',
      'bvt',
      'srBtn',
      'bp',
    ]); // srBack, bvt, srBtn – telefon; fcPX, tagFX – pod paskiem, przy skupieniu i filtrze tagu
    await expect(page.locator('#fn')).toBeHidden(); // nazwa pliku z kropką zapisu – tylko telefon
    await expect(page.locator('#bs')).toHaveCount(0);
    const x = async id => (await page.locator('#' + id).boundingBox()).x;
    const w = page.viewportSize().width;
    expect(await x('bz')).toBeLessThan(w / 3); // ostatni z lewej grupy nadal przy lewej krawędzi
    expect(await x('bv')).toBeGreaterThan(w / 2);
    expect(await x('bp')).toBeGreaterThan(w - 60); // panel wyglądu przy prawej krawędzi
    for (const id of ['bm', 'bu', 'br', 'bf', 'bz']) await expect(page.locator('#' + id)).not.toHaveClass(/tr/);
    for (const id of ['bv', 'bt', 'srBtn', 'bp']) await expect(page.locator('#' + id)).toHaveClass(/tr/); // objaśnienie w lewo
  });

  test('telefon 360 px: wyspy się nie nakładają', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const l = await page.locator('#tl').boundingBox(),
      r = await page.locator('#tr').boundingBox();
    expect(l.x).toBeGreaterThanOrEqual(0);
    expect(l.x + l.width).toBeLessThan(r.x);
    expect(r.x + r.width).toBeLessThanOrEqual(360);
  });

  /** wygląd wyspy górnego paska (☰) i dolnego paska telefonu oraz ich przycisków, w trybie jasnym i ciemnym */
  const islandLook = page =>
    page.evaluate(() =>
      ['light', 'dark'].map(theme => {
        document.documentElement.dataset.theme = theme;
        const look = (/** @type {Element} */ e) => {
          const s = getComputedStyle(e);
          return [
            s.backgroundColor,
            s.borderTopWidth,
            s.borderTopColor,
            s.borderTopLeftRadius,
            s.boxShadow,
            s.paddingTop,
          ];
        };
        const btn = (/** @type {Element} */ b) => {
          const s = getComputedStyle(b),
            ic = /** @type {Element} */ (b.querySelector('svg')).getBoundingClientRect();
          return [b.getBoundingClientRect().height, s.borderTopLeftRadius, s.backgroundColor, ic.width, ic.height];
        };
        return {
          top: look(/** @type {Element} */ ($('tl'))),
          bar: look($('pbar')),
          topBtn: btn($('bu')),
          barBtn: btn(/** @type {Element} */ ($('pbar').querySelector('button'))),
          topH: $('tl').getBoundingClientRect().height,
          barH: $('pbar').getBoundingClientRect().height,
        };
      })
    );
  const expectSameIslands = async (/** @type {import('@playwright/test').Page} */ page) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await loadMap(page, MD);
    const [light, dark] = await islandLook(page);
    for (const l of [light, dark]) {
      expect(l.bar).toEqual(l.top); // tło, ramka, zaokrąglenie, cień, odstęp
      expect(l.barBtn).toEqual(l.topBtn); // wysokość i zaokrąglenie przycisku, tło, rozmiar ikony
      expect(l.barH).toBe(l.topH);
    }
    expect(dark.bar[0]).not.toBe(light.bar[0]); // tło idzie za trybem
  };
  test('telefon: dolny pasek wygląda jak wyspa górnego (wysokość, promień, tło, cień, ikony; jasny i ciemny)', async ({
    page,
  }) => expectSameIslands(page));

  test.describe('na dotyku (przyciski 40 px)', () => {
    test.use({ hasTouch: true, isMobile: true });
    test('pomoc jak wyspa górnego paska (2026-12-02): tło, ramka, promień, cień; odstęp od górnego paska, zasłania dolny; ✕ jak przycisk paska', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await page.evaluate(() => toggleHelp());
      await expect(page.locator('#help')).toBeVisible();
      const s = await page.evaluate(() => {
        const st = e => {
            const c = getComputedStyle(e);
            return [c.backgroundColor, c.borderTopWidth, c.borderRadius, c.boxShadow];
          },
          r = id => document.getElementById(id).getBoundingClientRect(),
          x = getComputedStyle(document.getElementById('hx')),
          b = getComputedStyle(document.getElementById('bu'));
        return {
          help: st(document.getElementById('help')),
          isl: st(document.getElementById('tl')),
          h: r('help'),
          tl: r('tl'),
          pbar: r('pbar'),
          // środek dolnego paska: trafia w pomoc, gdy panel leży nad paskiem
          overBar: (() => {
            const p = r('pbar');
            return !!document.elementFromPoint(p.left + p.width / 2, p.top + p.height / 2)?.closest('#help');
          })(),
          x: [x.borderTopWidth, x.borderRadius, x.height],
          bu: [b.borderTopWidth, b.borderRadius, b.height],
        };
      });
      expect(s.help).toEqual(s.isl);
      expect(s.x).toEqual(s.bu);
      expect(s.h.left).toBeCloseTo(s.tl.left, 0);
      expect(s.h.top).toBeGreaterThan(s.tl.bottom);
      // zasłania dolny pasek (2026-12-02): kończy się tam, gdzie pasek, i leży nad nim
      expect(s.pbar.height).toBeGreaterThan(0);
      expect(s.h.bottom).toBeGreaterThanOrEqual(s.pbar.bottom - 1);
      expect(s.h.bottom).toBeLessThanOrEqual(s.pbar.bottom + 1);
      expect(s.overBar).toBe(true);
    });
    test('dolny pasek jak wyspa górnego, przycisk 40 px', async ({ page }) => {
      await expectSameIslands(page);
      expect(await page.locator('#bu').evaluate(b => b.getBoundingClientRect().height)).toBe(40);
    });
  });

  test('„Zapisz” jest w menu „…” zaraz pod „Otwórz”, ze skrótem Ctrl+S', async ({ page }) => {
    await page.click('#bm');
    expect(await page.$$eval('#menu button', bs => bs.slice(0, 2).map(b => b.dataset.act))).toEqual(['open', 'save']);
    await expect(act(page, 'save').locator('kbd')).toHaveText('Ctrl+S');
    await page.evaluate(() => {
      window.showSaveFilePicker = undefined;
    });
    const dl = page.waitForEvent('download');
    await act(page, 'save').click();
    expect((await dl).suggestedFilename()).toBe('mapa.md');
  });
});

test.describe('pasek stanu', () => {
  const HINT = 'przytrzymaj – menu · stuknij 2× – edytuj';
  const MSG = 'Pominięto 2 linie spoza mapy – plik na dysku bez zmian';
  const show = page =>
    page.evaluate(
      ([h, m]) => {
        hint(h);
        $('save').textContent = '✓ zapisano lokalnie';
        info(m);
      },
      [HINT, MSG]
    );

  test('komputer: komunikat ma pierwszeństwo przed podpowiedzią i pełny tekst w objaśnieniu', async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 700 });
    await show(page);
    /* szerokość tekstu z Range (nie scrollWidth – zaokrągla i nie widzi ucięcia o ułamek piksela) */
    const [w, tw] = await page.$eval('#info', e => {
      const r = document.createRange();
      r.selectNodeContents(e);
      return [e.getBoundingClientRect().width, r.getBoundingClientRect().width];
    });
    expect(w).toBeGreaterThanOrEqual(tw);
    await expect(page.locator('#info')).toHaveAttribute('title', MSG);
  });

  test('komputer: dymka komunikatów nie ma', async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 700 });
    await show(page);
    await expect(page.locator('#st')).toBeVisible();
    await expect(page.locator('#toast')).toBeHidden();
  });

  test('telefon: paska stanu nie ma; komunikat cały w dymku nad dolnym paskiem, znika po 3 s', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.locator('#st')).toBeHidden();
    const toast = page.locator('#toast');
    await expect(toast).toBeHidden(); // wynik testu przy starcie – tylko w pasku stanu
    await show(page);
    await expect(toast).toBeVisible();
    await expect(toast).toHaveText(MSG); // podpowiedź i stan zapisu nie trafiają do dymka
    const [w, sw, sh, ch] = await page.$eval('#toast', e => [
      e.clientWidth,
      e.scrollWidth,
      e.scrollHeight,
      e.clientHeight,
    ]);
    expect(w).toBeGreaterThanOrEqual(sw); // cały tekst, zawinięty
    expect(ch).toBeGreaterThanOrEqual(sh);
    const t = await toast.boundingBox(),
      pb = await page.locator('#pbar').boundingBox();
    expect(t.x).toBeGreaterThanOrEqual(0);
    expect(t.x + t.width).toBeLessThanOrEqual(375);
    expect(t.y + t.height).toBeLessThanOrEqual(pb.y);
    expect(await toast.evaluate(e => getComputedStyle(e).pointerEvents)).toBe('none'); // nie zasłania mapy
    await expect(toast).toBeHidden({ timeout: 4500 });
    await page.evaluate(() => info('7', true)); // licznik vim – bez dymka
    await page.waitForTimeout(200);
    await expect(toast).toBeHidden();
  });
});

/* Widok Markdown: tekst, którego mapa nie pokaże, nie może zniknąć po cichu. */
test.describe('widok Markdown: linie, których mapa nie pokaże', () => {
  const ask = page => page.locator('#ask');
  test.beforeEach(async ({ page }) => {
    await page.evaluate(() => load('# T\n\n- a\n- b\n'));
  });

  test('zamknięcie bez zmian w tekście nie zmienia mapy, zaznaczenia ani historii', async ({ page }) => {
    await page.evaluate(() => go(first().children[1].id));
    const before = await page.evaluate(() => ({ sel, u: undoS.length }));
    await page.click('#bt');
    await page.keyboard.press('Escape'); // pisanie → tryb vim (mdvim.js)
    await page.click('#bv'); // tryb vim → mapa (przycisk „Mapa”)
    await expect(page.locator('#txt')).toBeHidden();
    expect(await page.evaluate(() => ({ sel, u: undoS.length }))).toEqual(before);
  });

  test('akapit w tekście: pytanie przed zamknięciem; Wróć do tekstu (domyślny) / Zamknij mimo to', async ({ page }) => {
    await page.click('#bt');
    const md = '# T\n\nAkapit.\n\n- a\n';
    await page.fill('#txt', md);
    await page.keyboard.press('Escape'); // pisanie → tryb vim (mdvim.js)
    await page.click('#bv'); // tryb vim → mapa (przycisk „Mapa”)
    await expect(ask(page)).toContainText('Linie, których mapa nie pokaże (1), znikną.');
    await expect(ask(page).locator('button')).toHaveText(['Wróć do tekstu', 'Zamknij mimo to']);
    await page.keyboard.press('Enter');
    await expect(ask(page)).toBeHidden();
    await expect(page.locator('#txt')).toBeVisible();
    expect(await page.inputValue('#txt')).toBe(md);
    await expect(page.locator('#mode')).toHaveText('TEKST · VIM'); // po „Wróć do tekstu” dalej vim
    await page.keyboard.type(':q');
    await page.keyboard.press('Enter');
    await ask(page).getByRole('button', { name: 'Zamknij mimo to' }).click();
    await expect(page.locator('#txt')).toBeHidden();
    expect(await page.evaluate(() => vis().map(n => n.text))).toEqual(['T', 'a']);
  });

  test('zapis w widoku tekstowym z akapitem też pyta', async ({ page }) => {
    await page.click('#bt');
    await page.fill('#txt', '# T\n\nAkapit.\n\n- a\n');
    await page.keyboard.press('Control+s');
    await expect(ask(page).locator('button')).toHaveText(['Wróć do tekstu', 'Zapisz mimo to']);
  });
});

/* 4.6: mapa dogania tekst w trakcie pisania (decyzja 2026-12-20) – autozapis łapie pisanie, cały pobyt w .md to jeden krok cofania. */
test.describe('widok Markdown na żywo', () => {
  const vt = page => page.evaluate(() => vis().map(n => n.text));
  const toMap = async page => {
    await page.keyboard.press('Escape'); // pisanie → tryb vim
    await page.click('#bv');
    await expect(page.locator('#txt')).toBeHidden();
  };
  test.beforeEach(async ({ page }) => {
    await page.evaluate(() => load('# T\n\n- a\n- b\n'));
    await page.click('#bt');
  });

  test('pisanie zmienia mapę w tle i autozapis, tekst zostaje na ekranie', async ({ page }) => {
    await page.fill('#txt', '# T\n\n- a\n- b\n- c\n');
    await expect.poll(() => vt(page)).toEqual(['T', 'a', 'b', 'c']);
    await expect.poll(() => page.evaluate(() => localStorage.getItem('mm.md'))).toContain('- c');
    await expect(page.locator('#txt')).toBeVisible();
  });

  test('akapit nie zatrzymuje mapy; pasek stanu podaje numer jego linii; po poprawce mapa nadąża', async ({ page }) => {
    await page.fill('#txt', '# T\n\nAkapit.\n\n- a\n- x\n');
    await expect.poll(() => vt(page)).toEqual(['T', 'a', 'x']);
    await expect(page.locator('#info')).toContainText('linia 3');
    await page.fill('#txt', '# T\n\n- Akapit.\n\n- a\n- x\n');
    await expect.poll(() => vt(page)).toEqual(['T', 'Akapit.', 'a', 'x']);
  });

  test('cały pobyt w .md to jeden krok cofania na mapie', async ({ page }) => {
    const u0 = await page.evaluate(() => undoS.length);
    await page.fill('#txt', '# T\n\n- a\n- b\n- c\n');
    await expect.poll(() => vt(page)).toEqual(['T', 'a', 'b', 'c']);
    await page.fill('#txt', '# T\n\n- a\n- b\n- c\n- d\n');
    await expect.poll(() => vt(page)).toEqual(['T', 'a', 'b', 'c', 'd']);
    await toMap(page);
    expect(await page.evaluate(() => undoS.length)).toBe(u0 + 1);
    expect(await vt(page)).toEqual(['T', 'a', 'b', 'c', 'd']);
    await page.evaluate(() => undo());
    expect(await vt(page)).toEqual(['T', 'a', 'b']);
  });

  test('zaznaczenie zostaje na węźle o tej samej ścieżce', async ({ page }) => {
    await toMap(page);
    await page.evaluate(() => go(first().children[1].id)); // „b”
    await page.click('#bt');
    await page.fill('#txt', '# T\n\n- nowy\n- a\n- b\n');
    await expect.poll(() => vt(page)).toEqual(['T', 'nowy', 'a', 'b']);
    expect(await page.evaluate(() => S().n.text)).toBe('b');
  });

  test('pusty tekst nie zmienia mapy ani autozapisu', async ({ page }) => {
    await page.fill('#txt', '# T\n\n- a\n- b\n- c\n');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('mm.md'))).toContain('- c');
    await page.fill('#txt', '');
    await page.waitForTimeout(900); // dłużej niż opóźnienie mapy (300 ms) i autozapisu (500 ms)
    expect(await vt(page)).toEqual(['T', 'a', 'b', 'c']);
    expect(await page.evaluate(() => localStorage.getItem('mm.md'))).toContain('- c');
  });

  test('wyjście od razu po pisaniu: mapa ma ostatni tekst bez czekania', async ({ page }) => {
    await page.fill('#txt', '# T\n\n- a\n- b\n- z\n');
    await toMap(page);
    expect(await vt(page)).toEqual(['T', 'a', 'b', 'z']);
  });
});

test.describe('tło w kropki', () => {
  const dotsShown = page => page.locator('#dots').evaluate(e => getComputedStyle(e).display !== 'none');
  const dotsXY = page =>
    page.locator('#dots').evaluate(e => {
      const m = new DOMMatrix(getComputedStyle(e).transform);
      return [m.e, m.f];
    });

  test('domyślnie włączone; menu ☰ wyłącza, wybór zostaje po przeładowaniu; :dots włącza z powrotem', async ({
    page,
  }) => {
    expect(await dotsShown(page)).toBe(true);
    await page.click('#bm');
    await expect(act(page, 'dots')).toHaveClass(/on/);
    await act(page, 'dots').click();
    expect(await dotsShown(page)).toBe(false);
    expect(await page.evaluate(() => localStorage.getItem('mm.dots'))).toBe('off');
    await page.reload();
    expect(await dotsShown(page)).toBe(false);
    await page.click('#bm');
    await expect(act(page, 'dots')).not.toHaveClass(/on/);
    await page.keyboard.press('Escape');
    await page.evaluate(() => exec('dots'));
    expect(await dotsShown(page)).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem('mm.dots'))).toBeNull();
  });

  test('ograniczony ruch: kropki jadą razem z mapą (modulo oczko 24 px)', async ({ page }) => {
    await page.evaluate(() => ((tx = 10), (ty = 30), apply()));
    expect(await dotsXY(page)).toEqual([10, 6]);
  });

  test.describe('z animacją', () => {
    test.use({ reducedMotion: 'no-preference' });
    test('paralaksa: kropki jadą o połowę wolniej niż mapa', async ({ page }) => {
      await page.evaluate(() => ((tx = 10), (ty = 30), apply()));
      expect(await dotsXY(page)).toEqual([5, 15]);
      await page.evaluate(() => ((tx = -10), apply()));
      expect((await dotsXY(page))[0]).toBe(19);
    });

    /* prośba użytkownika 2026-12-03: paralaksę da się wyłączyć w menu ☰ – nazwa „Głębia tła”, zapis `mm.depth` */
    test('„Głębia tła” w menu ☰: wyłączona – kropki jadą razem z mapą; wybór zostaje po przeładowaniu; :depth włącza', async ({
      page,
    }) => {
      await page.click('#bm');
      await expect(act(page, 'depth')).toHaveClass(/on/);
      await expect(act(page, 'depth')).toContainText('Głębia tła');
      await act(page, 'depth').click();
      await page.evaluate(() => ((tx = 10), (ty = 30), apply()));
      expect(await dotsXY(page)).toEqual([10, 6]); // jak przy ograniczonym ruchu
      expect(await page.evaluate(() => localStorage.getItem('mm.depth'))).toBe('off');
      await page.reload();
      await page.evaluate(() => ((tx = 10), (ty = 30), apply()));
      expect(await dotsXY(page)).toEqual([10, 6]);
      await page.click('#bm');
      await expect(act(page, 'depth')).not.toHaveClass(/on/);
      await page.keyboard.press('Escape');
      await page.evaluate(() => exec('depth'));
      await page.evaluate(() => apply());
      expect(await dotsXY(page)).toEqual([5, 15]);
      expect(await page.evaluate(() => localStorage.getItem('mm.depth'))).toBeNull();
    });

    /* prośba użytkownika 2026-12-03: bez głębi kropki są siatką przypiętą do mapy (łatwiej się odnaleźć) – odstęp
       rośnie z zoomem; poza 16–48 px siatka się podwaja / dzieli, dalej przypięta do mapy */
    test('bez głębi: siatka przypięta do mapy – odstęp i przesunięcie idą za zoomem', async ({ page }) => {
      await page.evaluate(() => toggleDepth());
      const grid = () =>
        page.locator('#dots').evaluate(e => {
          const s = getComputedStyle(e),
            m = new DOMMatrix(s.transform);
          return [parseFloat(s.backgroundSize), m.e];
        });
      await page.evaluate(() => ((k = 2), (tx = 30), (ty = 0), apply()));
      expect(await grid()).toEqual([48, 30]); // 24 × 2
      await page.evaluate(() => ((k = 0.3), apply()));
      const [g, x] = await grid();
      expect(g).toBeCloseTo(28.8, 1); // 24 × 0,3 = 7,2 → ×2 ×2
      expect(x).toBeCloseTo(30 - g, 1);
      await page.evaluate(() => ((k = 3), apply()));
      expect((await grid())[0]).toBeCloseTo(36, 1); // 72 → połowa
      /* ten sam punkt mapy na tej samej kropce po przesunięciu: przesunięcie warstwy = tx modulo odstęp */
      await page.evaluate(() => ((k = 1), (tx = 100), apply()));
      expect(await grid()).toEqual([24, 4]);
    });

    test('z głębią odstęp stały 24 px przy każdym zoomie (jak dotąd)', async ({ page }) => {
      await page.evaluate(() => ((k = 2), apply()));
      expect(await page.locator('#dots').evaluate(e => parseFloat(getComputedStyle(e).backgroundSize))).toBe(24);
    });

    test('„Głębia tła” szara, gdy tło w kropki wyłączone', async ({ page }) => {
      await page.evaluate(() => toggleDots());
      await page.click('#bm');
      await expect(act(page, 'depth')).toBeDisabled();
    });
  });
});
