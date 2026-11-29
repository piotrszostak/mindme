// Jeden „+” przy zaznaczonym węźle (3.4; pasek nad węzłem usunięty 2026-11-29) i dolny pasek telefonu (3.3 krok 6), także w Firefoksie.
const { test, expect } = require('@playwright/test');
const { open, loadMap, MD, box, texts } = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

const plus = page => page.locator('#plus:visible');
/** środek widocznego „+” */
const plusBox = async page => {
  const r = await plus(page).boundingBox();
  return { ...r, cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
};
const select = (page, t) => page.evaluate(t => go(vis().find(n => n.text === t).id), t);

test.describe('dolny pasek telefonu (3.3 krok 6)', () => {
  const pb = page => page.locator('#pbar');
  const pbBtn = (page, id) => page.locator(`#pbar [data-pb="${id}"]`);
  const ids = page => page.$$eval('#pbar button', bs => bs.map(b => b.dataset.pb));
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await loadMap(page, MD);
  });

  test('na komputerze go nie ma, a przełącznik widoków jest u góry', async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 700 });
    await expect(pb(page)).toBeHidden();
    await expect(page.locator('#views')).toBeVisible();
  });

  test('tryb zależy od zaznaczenia: mapa, węzeł, edycja; przełącznik widoków u góry schowany', async ({ page }) => {
    await expect(page.locator('#views')).toBeHidden();
    await page.evaluate(() => deselect());
    await expect(pb(page)).toHaveAttribute('data-mode', 'mapa');
    expect(await ids(page)).toEqual(['view', 'unfoldall', 'foldall', 'menu']);
    await select(page, 'Jeden');
    await expect(pb(page)).toHaveAttribute('data-mode', 'węzeł');
    expect(await ids(page)).toEqual(['child', 'sib', 'edit', 'link', 'del', 'fold', 'menu']); // 3.8
    await expect(pbBtn(page, 'child')).toContainText('Dziecko'); // podpis pod ikoną
    await page.evaluate(() => startEdit(sel));
    await expect(pb(page)).toHaveAttribute('data-mode', 'edycja');
    expect(await ids(page)).toEqual(['done']);
  });

  test('pasek na dole ekranu; mapa i pasek stanu kończą się nad nim', async ({ page }) => {
    const b = await pb(page).boundingBox(),
      sv = await page.locator('#sv').boundingBox(),
      st = await page.locator('#st').boundingBox();
    expect(b.y + b.height).toBeGreaterThan(735);
    expect(b.width).toBe(360);
    expect(sv.y + sv.height).toBeLessThanOrEqual(b.y + 1);
    expect(st.y + st.height).toBeLessThanOrEqual(b.y + 1);
  });

  test('przyciski węzła wykonują czynność: Dziecko, Edytuj, Usuń (bez schowka, cofa górny pasek), Zwiń / Rozwiń', async ({
    page,
  }) => {
    await select(page, 'Dwa');
    await pbBtn(page, 'child').click();
    expect(await page.evaluate(() => !!editing && S().p.text)).toBe('Dwa');
    await pbBtn(page, 'done').click();
    await select(page, 'Trzy');
    await pbBtn(page, 'edit').click();
    await expect(pb(page)).toHaveAttribute('data-mode', 'edycja');
    await pbBtn(page, 'done').click();
    const before = await page.evaluate(() => serialize(root));
    await select(page, 'Trzy');
    await pbBtn(page, 'del').click();
    expect(await page.evaluate(() => serialize(root))).not.toContain('Trzy');
    expect(await page.evaluate(() => yank)).toBeFalsy();
    await page.locator('#bu').click(); // „Cofnij” na górnym pasku
    expect(await page.evaluate(() => serialize(root))).toBe(before);
    await select(page, 'Jeden');
    await pbBtn(page, 'fold').click();
    expect(await page.evaluate(() => S().n.collapsed)).toBe(true);
    await expect(pbBtn(page, 'fold')).toContainText('Rozwiń');
    await select(page, 'Dwa');
    await expect(pbBtn(page, 'fold')).toBeDisabled();
  });

  test('„Połącz”: pasek w trybie „łączenie” z „Anuluj”; stuknięcie w węzeł łączy', async ({ page }) => {
    await select(page, 'Dwa');
    await pbBtn(page, 'link').click();
    await expect(pb(page)).toHaveAttribute('data-mode', 'łączenie');
    expect(await ids(page)).toEqual(['cancel']);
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

  test('„Gotowe” zatwierdza tekst, a fokus nie ucieka z pola przed kliknięciem', async ({ page }) => {
    await select(page, 'Dwa');
    await page.evaluate(() => startEdit(sel));
    await page.keyboard.type('!');
    await pbBtn(page, 'done').click();
    expect(await page.evaluate(() => [!!editing, S().n.text])).toEqual([false, 'Dwa!']);
    await expect(pb(page)).toHaveAttribute('data-mode', 'węzeł');
  });

  test('„Więcej” i „Widok” otwierają menu nad paskiem; „Widok” przełącza na .md i z powrotem', async ({ page }) => {
    await select(page, 'Dwa');
    await pbBtn(page, 'menu').click();
    await expect(page.locator('#menu .mh')).toHaveText('Węzeł: Dwa');
    const top = (await pb(page).boundingBox()).y;
    let m = await page.locator('#menu').boundingBox();
    expect(m.y + m.height).toBeLessThanOrEqual(top);
    await page.evaluate(() => closeMenu());
    await page.evaluate(() => deselect());
    await pbBtn(page, 'view').click();
    m = await page.locator('#menu').boundingBox();
    expect(m.y + m.height).toBeLessThanOrEqual(top);
    await page.locator('#menu [data-act="vmd"]').click();
    expect(await page.evaluate(() => tv)).toBe(true);
    await expect(pb(page)).toBeHidden(); // w widoku .md własny pasek
    await page.locator('#mdView').click();
    await expect(page.locator('#menu [data-act="vmd"]')).toHaveClass(/on/);
    await page.locator('#menu [data-act="vmap"]').click();
    expect(await page.evaluate(() => tv)).toBe(false);
    await expect(pb(page)).toBeVisible();
  });

  test('otwarty panel wyglądu (cały ekran) chowa pasek', async ({ page }) => {
    await page.locator('#bp').click();
    await expect(pb(page)).toBeHidden();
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
  test('ok. 28 px; stuknięcie dodaje dziecko i edytuje', async ({ page, browserName }) => {
    test.skip(browserName === 'firefox', 'Firefox: Playwright nie emuluje dotyku (hasTouch)');
    await loadMap(page, '# R\n- a\n');
    await select(page, 'a');
    const p = plus(page);
    await p.dispatchEvent('pointerdown', { pointerType: 'touch' }); // ostatni wskaźnik – palec (laptop z ekranem dotykowym też)
    const b = await p.boundingBox();
    expect(b.width).toBeGreaterThanOrEqual(26);
    expect(b.width).toBeLessThanOrEqual(30);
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
