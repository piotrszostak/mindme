// Relacje (7.2): przerywana strzałka między węzłami, zapis `<!--id:…-->` / `<!--rel:…-->` (R.5).
const { test, expect } = require('@playwright/test');
const { open, loadMap, box } = require('./helpers');

/* rozszerzenie (8.0), domyślnie wyłączone; włączanie i wyłączanie – ext.spec.js */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mm.ext', 'rel'));
  await open(page);
});

const MAP = '# R\n\n- a <!--id:k1--> <!--rel:k2-->\n  - a1\n- b\n  - b1 <!--id:k2-->\n- c\n';
/** początek i koniec relacji (px ekranu); koniec – czubek grotu (linia kończy się u jego podstawy, REL_HEAD wcześniej) */
const ends = page =>
  page.$$eval('#g path.rel', ps =>
    ps.map(p => {
      const L = p.getTotalLength(),
        m = p.getScreenCTM(),
        scr = q => ({ x: q.x * m.a + m.e, y: q.y * m.d + m.f }),
        e = p.getPointAtLength(L),
        f = p.getPointAtLength(L - 1),
        d = Math.hypot(e.x - f.x, e.y - f.y),
        h = REL_HEAD;
      return {
        a: scr(p.getPointAtLength(0)),
        b: scr({ x: e.x + ((e.x - f.x) / d) * h, y: e.y + ((e.y - f.y) / d) * h }),
      };
    })
  );
const near = (pt, b) => pt.x > b.x - 8 && pt.x < b.x + b.w + 8 && pt.y > b.y - 8 && pt.y < b.y + b.h + 8;

test.describe('relacje: rysowanie', () => {
  /* „cienka i blada” (persony 2026-12-03) → wyraźna szara (prototyp, karta 2026-12-08) */
  test('wygląd: grubsza, prawie nieprzezroczysta przerywana linia w kolorze tekstu', async ({ page }) => {
    await loadMap(page, MAP);
    const rel = page.locator('#g path.rel');
    await expect(rel).toHaveAttribute('stroke', 'var(--fg)');
    await expect(rel).toHaveAttribute('stroke-width', '2.4');
    await expect(rel).toHaveAttribute('stroke-opacity', '.9');
    await expect(rel).toHaveAttribute('stroke-dasharray', '9 5');
    await expect(page.locator('#relA path')).toHaveAttribute('fill-opacity', '.9');
  });

  test('przerywana linia ze strzałką od brzegu źródła do brzegu celu', async ({ page }) => {
    await loadMap(page, MAP);
    const rel = page.locator('#g path.rel');
    await expect(rel).toHaveCount(1);
    expect(await rel.getAttribute('stroke-dasharray')).toBeTruthy();
    expect(await rel.getAttribute('marker-end')).toBe('url(#relA)');
    await expect(page.locator('#g marker#relA')).toHaveCount(1);
    const [e] = await ends(page),
      a = await box(page, 'a'),
      b = await box(page, 'b1');
    expect(near(e.a, a)).toBe(true);
    expect(near(e.b, b)).toBe(true);
  });

  test('relacja pod węzłami: linia przed węzłami w SVG, węzeł ją przykrywa (2026-12-01)', async ({ page }) => {
    await loadMap(page, MAP);
    const order = await page.$eval('#g', g => {
      const all = [...g.children];
      return { rel: all.findIndex(e => e.matches('path.rel')), node: all.findIndex(e => e.matches('g.n')) };
    });
    expect(order.rel).toBeGreaterThanOrEqual(0);
    expect(order.rel).toBeLessThan(order.node);
  });

  test('w dwie strony (A→B i B→A): jedna linia z grotami na obu końcach; plik bez zmian (2026-12-01)', async ({
    page,
  }) => {
    const BI = '# R\n\n- a <!--id:k1--> <!--rel:k2-->\n  - a1\n- b\n  - b1 <!--id:k2--> <!--rel:k1-->\n- c\n';
    await loadMap(page, BI);
    const rel = page.locator('#g path.rel');
    await expect(rel).toHaveCount(1);
    expect(await rel.getAttribute('marker-end')).toBe('url(#relA)');
    expect(await rel.getAttribute('marker-start')).toBe('url(#relA)');
    expect(await page.evaluate(() => serialize(root))).toBe(BI);
    /* zwykła relacja – bez grotu na początku */
    await loadMap(page, MAP);
    expect(await page.locator('#g path.rel').getAttribute('marker-start')).toBeNull();
  });

  test('grot zasłania linię: przerywana kreska kończy się u podstawy grotu, grot sięga brzegu węzła', async ({
    page,
  }) => {
    const BI = '# R\n\n- a <!--id:k1--> <!--rel:k2-->\n  - a1\n- b\n  - b1 <!--id:k2--> <!--rel:k1-->\n- c\n';
    for (const [map, both] of [
      [MAP, false],
      [BI, true],
    ]) {
      await loadMap(page, map);
      const r = await page.evaluate(() => {
        const p = /** @type {SVGPathElement} */ (document.querySelector('#g path.rel')),
          m = /** @type {SVGMarkerElement} */ (document.querySelector('#g marker#relA')),
          head = /** @type {SVGPathElement} */ (m.querySelector('path')),
          vb = m.viewBox.baseVal,
          k =
            (m.markerWidth.baseVal.value / vb.width) *
            (m.getAttribute('markerUnits') === 'userSpaceOnUse' ? 1 : Number(p.getAttribute('stroke-width'))),
          hb = head.getBBox(),
          refX = m.refX.baseVal.value,
          L = p.getTotalLength(),
          /* koniec linii, kierunek wyjścia (na zewnątrz linii) i czubek grotu, współrzędne mapy */
          tip = (/** @type {number} */ t, /** @type {number} */ t2) => {
            const e = p.getPointAtLength(t),
              f = p.getPointAtLength(t2),
              d = Math.hypot(e.x - f.x, e.y - f.y),
              ux = (e.x - f.x) / d,
              uy = (e.y - f.y) / d,
              fwd = (hb.x + hb.width - refX) * k;
            return { x: e.x + ux * fwd, y: e.y + uy * fwd };
          },
          gap = (/** @type {{x: number, y: number}} */ q, /** @type {MapNode} */ n) => {
            const P = pos.get(n.id) || n;
            return Math.max(Math.abs(q.x - (P.x + n.w / 2)) - n.w / 2, Math.abs(q.y - P.y) - n.h / 2);
          },
          a = vis().find(n => n.text === 'a'),
          b = vis().find(n => n.text === 'b1');
        return {
          /* o ile linia wchodzi pod grot (px mapy): część grotu za punktem zaczepienia */
          under: (refX - hb.x) * k,
          tipEnd: gap(tip(L, L - 1), /** @type {MapNode} */ (b)),
          tipStart: gap(tip(0, 1), /** @type {MapNode} */ (a)),
        };
      });
      expect(r.under).toBeLessThanOrEqual(0.5);
      expect(r.tipEnd).toBeGreaterThan(0);
      expect(r.tipEnd).toBeLessThan(6);
      if (both) {
        expect(r.tipStart).toBeGreaterThan(0);
        expect(r.tipStart).toBeLessThan(6);
      }
    }
  });

  test('jedzie za węzłem: po przeniesieniu celu koniec linii przy nowym miejscu', async ({ page }) => {
    await loadMap(page, MAP);
    await page.evaluate(() => {
      go(vis().find(n => n.text === 'b1').id);
      const f = S();
      snap();
      f.p.children.splice(f.p.children.indexOf(f.n), 1);
      root.children[0].children.push(f.n); // b1 na koniec, pod „c”
      changed();
    });
    const [e] = await ends(page),
      b = await box(page, 'b1');
    expect(near(e.b, b)).toBe(true);
  });

  test('bez linii: cel w zwiniętej gałęzi, nieznany identyfikator, mapa bez relacji', async ({ page }) => {
    await loadMap(page, MAP.replace('- b\n', '- b <!--c-->\n'));
    await expect(page.locator('#g path.rel')).toHaveCount(0);
    await loadMap(page, MAP.replace('rel:k2', 'rel:zz'));
    await expect(page.locator('#g path.rel')).toHaveCount(0);
    await loadMap(page, '# R\n\n- a\n');
    await expect(page.locator('#g path.rel, #g marker')).toHaveCount(0);
  });

  test('eksport SVG: relacja z kolorem zamiast zmiennej CSS', async ({ page }) => {
    await loadMap(page, MAP);
    const dl = page.waitForEvent('download');
    await page.evaluate(() => exportImg('svg'));
    const s = require('fs').readFileSync(await (await dl).path(), 'utf8');
    expect(s).toContain('class="rel"');
    expect(s).toContain('marker id="relA"');
    expect(s).not.toContain('var(--');
  });

  test('eksport: obraz obejmuje wybrzuszenie relacji między skrajnymi węzłami', async ({ page }) => {
    /* od dołu do góry – łuk w prawo, poza krótkie węzły */
    await loadMap(page, '# R\n\n- a <!--id:k1-->\n- b\n- c\n- d\n- e\n- f\n- g\n- h\n- i <!--id:k2--> <!--rel:k1-->\n');
    const { vb, rel } = await page.evaluate(async () => {
      const { s } = await exportSvg(),
        v = /viewBox="([-\d. ]+)"/.exec(s)[1].split(' ').map(Number),
        q = drawR[0].el.getBBox();
      return { vb: v, rel: [q.x, q.y, q.x + q.width, q.y + q.height] };
    });
    expect(rel[0]).toBeGreaterThanOrEqual(vb[0]);
    expect(rel[1]).toBeGreaterThanOrEqual(vb[1]);
    expect(rel[2]).toBeLessThanOrEqual(vb[0] + vb[2]);
    expect(rel[3]).toBeLessThanOrEqual(vb[1] + vb[3]);
  });
});

/* menu połączenia (decyzje 2026-12-08): odwróć, w obie strony / w jedną stronę, usuń jedno połączenie */
test.describe('relacje: operacje na jednym połączeniu', () => {
  const md = '# R\n\n- a <!--id:k1--> <!--rel:k2,k3-->\n- b <!--id:k2-->\n- c <!--id:k3-->\n';
  /** wywołaj operację `fn(id źródła, id celu)` po tekstach węzłów */
  const op = (page, fn, a, b) =>
    page.evaluate(
      ([fn, a, b]) => {
        const id = t => vis().find(n => n.text === t).id;
        globalThis[fn](id(a), id(b));
        return serialize(root);
      },
      [fn, a, b]
    );

  test('lista połączeń węzła: wychodzące i przychodzące, dwukierunkowe raz', async ({ page }) => {
    await loadMap(page, '# R\n\n- a <!--id:k1--> <!--rel:k2,k3-->\n- b <!--id:k2--> <!--rel:k1-->\n- c <!--id:k3-->\n');
    const ls = t =>
      page.evaluate(
        t => relsOf(vis().find(n => n.text === t)).map(r => `${r.p.text}>${r.c.text}${r.bi ? '<' : ''}`),
        t
      );
    expect(await ls('a')).toEqual(['a>b<', 'a>c']);
    expect(await ls('b')).toEqual(['a>b<']);
    expect(await ls('c')).toEqual(['a>c']);
  });

  test('odwróć kierunek: b → a; Ctrl+Z wraca', async ({ page }) => {
    await loadMap(page, md);
    expect(await op(page, 'relFlip', 'a', 'b')).toBe(
      '# R\n\n- a <!--id:k1--> <!--rel:k3-->\n- b <!--id:k2--> <!--rel:k1-->\n- c <!--id:k3-->\n'
    );
    await page.evaluate(() => undo());
    expect(await page.evaluate(() => serialize(root))).toBe(md);
  });

  test('w obie strony i z powrotem w jedną stronę', async ({ page }) => {
    await loadMap(page, md);
    expect(await op(page, 'relBoth', 'a', 'c')).toBe(
      '# R\n\n- a <!--id:k1--> <!--rel:k2,k3-->\n- b <!--id:k2-->\n- c <!--id:k3--> <!--rel:k1-->\n'
    );
    await expect(page.locator('#g path.rel[marker-start]')).toHaveCount(1);
    expect(await op(page, 'relBoth', 'a', 'c')).toBe(md);
    await expect(page.locator('#g path.rel[marker-start]')).toHaveCount(0);
  });

  /** punkt ekranu na strzałce: środek, albo 10 px obok niego (w pasie trafiania) */
  const relPt = (page, i = 0, off = 0) =>
    page.$$eval(
      '#g path.rel',
      (ps, [i, off]) => {
        const p = ps[i],
          L = p.getTotalLength(),
          q = p.getPointAtLength(L / 2),
          q2 = p.getPointAtLength(L / 2 + 1),
          m = p.getScreenCTM(),
          dx = q2.x - q.x,
          dy = q2.y - q.y,
          d = Math.hypot(dx, dy) || 1;
        /* prostopadle do linii, w pikselach ekranu */
        return { x: q.x * m.a + m.e + (-dy / d) * off, y: q.y * m.d + m.f + (dx / d) * off };
      },
      [i, off]
    );

  test('klik w strzałkę (także 10 px obok) otwiera jej menu i podświetla ją; Esc zamyka', async ({ page }) => {
    await loadMap(page, '# R\n\n- a <!--id:k1--> <!--rel:k3-->\n- b\n- c <!--id:k3-->\n');
    const at = await relPt(page, 0, 10);
    await page.mouse.move(at.x, at.y);
    await expect(page.locator('#sv')).toHaveClass(/onrel/);
    await page.mouse.click(at.x, at.y);
    await expect(page.locator('#menu .mh')).toHaveText('Połączenie: a → c');
    await expect(page.locator('#g path.rel.hot')).toHaveCount(1);
    await expect(page.locator('#menu button', { hasText: 'Usuń wszystkie' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('#menu')).toBeHidden();
    await expect(page.locator('#g path.rel.hot')).toHaveCount(0);
    // daleko od linii – zwykłe tło, bez menu
    const far = await relPt(page, 0, 40);
    await page.mouse.click(far.x, far.y);
    await expect(page.locator('#menu')).toBeHidden();
  });

  test('stuknięcie palcem w strzałkę: menu, „W obie strony” rysuje dwa groty', async ({ page }) => {
    await loadMap(page, '# R\n\n- a <!--id:k1--> <!--rel:k3-->\n- b\n- c <!--id:k3-->\n');
    const at = await relPt(page, 0, 8);
    await page.evaluate(({ x, y }) => {
      const o = { clientX: x, clientY: y, pointerId: 5, pointerType: 'touch', bubbles: true, isPrimary: true };
      sv.dispatchEvent(new PointerEvent('pointerdown', o));
      sv.dispatchEvent(new PointerEvent('pointerup', o));
    }, at);
    await expect(page.locator('#menu .mh')).toHaveText('Połączenie: a → c');
    await page.waitForTimeout(400); /* menu po dotyku przez chwilę nie przyjmuje stuknięć */
    await page.locator('#menu button', { hasText: 'W obie strony' }).click();
    await expect(page.locator('#g path.rel[marker-start]')).toHaveCount(1);
  });

  test('Ctrl+Shift+L: menu przy pierwszej strzałce węzła; l / h – następna / poprzednia; j / k, Enter', async ({
    page,
  }) => {
    await loadMap(page, md);
    await page.evaluate(() => go(vis().find(n => n.text === 'a').id));
    await page.keyboard.press('Control+Shift+L');
    const head = page.locator('#menu .mh');
    await expect(head).toHaveText('Połączenie: a → b (1/2)');
    await expect(page.locator('#menu button', { hasText: 'Usuń wszystkie połączenia węzła' })).toHaveCount(1);
    await page.keyboard.press('l');
    await expect(head).toHaveText('Połączenie: a → c (2/2)');
    await page.keyboard.press('l');
    await expect(head).toHaveText('Połączenie: a → b (1/2)');
    await page.keyboard.press('h');
    await expect(head).toHaveText('Połączenie: a → c (2/2)');
    await expect(page.locator('#menu button:focus')).toHaveText('Odwróć kierunek');
    await page.keyboard.press('j');
    await expect(page.locator('#menu button:focus')).toHaveText('W obie strony');
    await page.keyboard.press('k');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(page.locator('#menu button:focus')).toHaveText('Usuń połączenie');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => serialize(root))).toBe(
      '# R\n\n- a <!--id:k1--> <!--rel:k2-->\n- b <!--id:k2-->\n- c\n'
    );
  });

  test('usuń jedno połączenie (także dwukierunkowe), inne zostają; dymek z „Cofnij”', async ({ page }) => {
    await loadMap(page, '# R\n\n- a <!--id:k1--> <!--rel:k2,k3-->\n- b <!--id:k2--> <!--rel:k1-->\n- c <!--id:k3-->\n');
    expect(await op(page, 'relDel', 'a', 'b')).toBe('# R\n\n- a <!--id:k1--> <!--rel:k3-->\n- b\n- c <!--id:k3-->\n');
    await expect(page.locator('#g path.rel')).toHaveCount(1);
    await expect(page.locator('#info')).toContainText('usunięto połączenie');
    await page.evaluate(() => undo());
    await expect(page.locator('#g path.rel')).toHaveCount(2);
  });
});

test.describe('relacje: „Połącz” i „Połączenia…”', () => {
  const PLAIN = '# R\n\n- a\n- b\n- c\n';
  const select = (page, t) => page.evaluate(t => go(vis().find(n => n.text === t).id), t);
  /** przeciągnij „+” zaznaczonego węzła i puść w punkcie (x, y) */
  const dragPlusTo = async (page, x, y) => {
    const r = await page.locator('#plus:visible:not(.grow)').boundingBox(); /* po wyrośnięciu – wcześniej nieklikalny */
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.mouse.down();
    await page.mouse.move((r.x + x) / 2, (r.y + y) / 2, { steps: 3 });
    await page.mouse.move(x, y, { steps: 3 });
    await page.mouse.up();
  };
  const item = (page, name) => page.locator('#menu button', { hasText: name });

  test('puszczenie „+” na innym węźle od razu łączy (3.8, bez menu); cofanie zabiera relację', async ({ page }) => {
    await loadMap(page, PLAIN);
    await select(page, 'a');
    const c = await box(page, 'c');
    await dragPlusTo(page, c.cx, c.cy);
    await expect(page.locator('#menu')).toBeHidden();
    await expect(page.locator('#g path.rel')).toHaveCount(1);
    const md = await page.evaluate(() => serialize(root));
    expect(md).toMatch(/^# R\n\n- a <!--id:(k\w+)--> <!--rel:(k\w+)-->\n- b\n- c <!--id:\2-->\n$/);
    await page.keyboard.press('Control+z');
    expect(await page.evaluate(() => serialize(root))).toBe(PLAIN);
    await expect(page.locator('#g path.rel')).toHaveCount(0);
  });

  test('puszczenie na tle albo na tym samym węźle: bez „Połącz”', async ({ page }) => {
    await loadMap(page, PLAIN);
    await select(page, 'a');
    const a = await box(page, 'a');
    await dragPlusTo(page, a.cx + 300, a.cy + 200);
    await expect(page.locator('#menu')).toBeVisible();
    await expect(item(page, 'Połącz')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await dragPlusTo(page, a.cx, a.cy);
    await expect(item(page, 'Połącz')).toHaveCount(0);
  });

  test('menu podręczne: „Połączenia…” tylko przy węźle z relacją; plik wraca do stanu sprzed połączenia', async ({
    page,
  }) => {
    await loadMap(page, '# R\n\n- a <!--id:k1--> <!--rel:k2-->\n- b <!--id:k2-->\n- c <!--id:k3-->\n');
    for (const [t, has] of [
      ['c', false],
      ['b', true],
    ]) {
      const b = await box(page, t);
      await page.mouse.click(b.cx, b.cy, { button: 'right' });
      await expect(item(page, 'Połączenia…')).toHaveCount(has ? 1 : 0);
      if (!has) await page.keyboard.press('Escape');
    }
    await item(page, 'Połączenia…').click(); // przy celu – menu połączenia przychodzącego
    await expect(page.locator('#menu .mh')).toHaveText('Połączenie: a → b');
    await expect(page.locator('#g path.rel.hot')).toHaveCount(1);
    await item(page, 'Usuń połączenie').click();
    expect(await page.evaluate(() => serialize(root))).toBe('# R\n\n- a\n- b\n- c <!--id:k3-->\n'); // k3 z pliku zostaje
    await expect(page.locator('#g path.rel')).toHaveCount(0);
  });

  test('„Połącz z…” (Ctrl+L): źródło w przerywanej ramce, klik w węzeł łączy; Esc i klik w tło anulują', async ({
    page,
  }) => {
    await loadMap(page, PLAIN);
    await select(page, 'a');
    await page.keyboard.press('Control+l');
    await expect(page.locator('#g .n.pick')).toHaveCount(1);
    await expect(page.locator('#plus')).toBeHidden(); // „+” nie działa obok wybierania celu
    await page.keyboard.press('Escape');
    await expect(page.locator('#g .n.pick')).toHaveCount(0);
    await expect(page.locator('#info')).toContainText('anulowano');
    await page.keyboard.press('Control+l');
    const a = await box(page, 'a');
    await page.mouse.click(a.cx + 300, a.cy + 200); // tło
    await expect(page.locator('#g .n.pick')).toHaveCount(0);
    expect(await page.evaluate(() => serialize(root))).toBe(PLAIN);
    await page.keyboard.press('Control+l');
    const c = await box(page, 'c');
    await page.mouse.click(c.cx, c.cy);
    expect(await page.evaluate(() => serialize(root))).toMatch(
      /^# R\n\n- a <!--id:k\w+--> <!--rel:(k\w+)-->\n- b\n- c <!--id:\1-->\n$/
    );
    expect(await page.evaluate(() => S().n.text)).toBe('a');
    await expect(page.locator('#g path.rel')).toHaveCount(1);
  });

  test('usunięcie celu usuwa relację (cofnięcie przywraca); wycięcie i wklejenie ją zostawia', async ({ page }) => {
    const md = '# R\n\n- a <!--id:k1--> <!--rel:k2-->\n- b <!--id:k2-->\n- c\n';
    await loadMap(page, md);
    await select(page, 'b');
    await page.keyboard.press('Delete');
    expect(await page.evaluate(() => serialize(root))).toBe('# R\n\n- a <!--id:k1-->\n- c\n');
    await page.keyboard.press('Control+z');
    expect(await page.evaluate(() => serialize(root))).toBe(md);
    await select(page, 'b');
    await page.keyboard.press('Control+x');
    await select(page, 'c');
    await page.evaluate(() => paste(true));
    expect(await page.evaluate(() => serialize(root))).toBe(
      '# R\n\n- a <!--id:k1--> <!--rel:k2-->\n- c\n  - b <!--id:k2-->\n'
    );
    await expect(page.locator('#g path.rel')).toHaveCount(1);
  });
});
