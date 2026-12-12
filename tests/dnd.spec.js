// Przeciąganie węzłów myszą: miejsce upuszczenia, gałąź, sąsiedzi, auto-przewijanie.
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

test.describe('mysz: przeciąganie (drag and drop)', () => {
  async function dragTo(page, from, [x, y], { drop = true } = {}) {
    await page.mouse.move(from.cx, from.cy);
    await page.mouse.down();
    await page.mouse.move(from.cx + 15, from.cy + 5, { steps: 3 });
    await page.mouse.move(x, y, { steps: 8 });
    if (drop) await page.mouse.up();
  }

  test('upuszczenie na środku węzła → dziecko; Ctrl+Z cofa', async ({ page }) => {
    await loadMap(page, MD);
    await dragTo(page, await box(page, 'Trzy'), at(await box(page, '1a'), 0.85, 0.5), { drop: false });
    expect(await phParent(page)).toBe('1a'); // podgląd: miejsce otwarte pod 1a
    await expect(page.locator('#g path.band')).toHaveCount(1); // rozciągnięta gałąź do nowego rodzica
    await page.mouse.up();
    expect(await texts(page)).toContain('  - 1a\n    - Trzy\n');
    expect(await phParent(page)).toBeNull();
    await page.keyboard.press('Control+z');
    expect(await texts(page)).toBe('# Środek\n\n- Jeden\n  - 1a\n  - 1b\n- Dwa\n- Trzy\n');
  });

  /* 2026-12-03: do zwiniętej gałęzi nie da się dodać dziecka – środek zwiniętego węzła wstawia brata */
  test('upuszczenie na środku zwiniętego węzła → brat, gałąź zostaje zwinięta', async ({ page }) => {
    await loadMap(page, '# R\n- a <!--c-->\n  - a1\n- b\n- c\n');
    await dragTo(page, await box(page, 'c'), at(await box(page, 'a'), 0.5, 0.6), { drop: false });
    expect(await phParent(page)).toBe('R');
    expect(await page.evaluate(() => vis().find(n => n.text === 'a').collapsed)).toBe(true);
    await page.mouse.up();
    expect(await texts(page)).toBe('# R\n\n- a <!--c-->\n  - a1\n- c\n- b\n');
  });

  test('upuszczenie na górnym / dolnym pasku węzła → brat przed / za', async ({ page }) => {
    await loadMap(page, MD);
    await dragTo(page, await box(page, 'Trzy'), at(await box(page, 'Jeden'), 0.85, 0.15));
    expect(await texts(page)).toContain('# Środek\n\n- Trzy\n- Jeden\n');
    await dragTo(page, await box(page, 'Trzy'), at(await box(page, '1a'), 0.15, 0.85));
    expect(await texts(page)).toContain('  - 1a\n  - Trzy\n  - 1b\n');
  });

  /* 2026-12-05 (znane problemy, punkt 5): środek = dziecko także po lewej stronie węzła */
  test('upuszczenie na lewej części środka węzła → dziecko', async ({ page }) => {
    await loadMap(page, MD);
    await dragTo(page, await box(page, 'Trzy'), at(await box(page, 'Dwa'), 0.2, 0.5));
    expect(await texts(page)).toContain('- Dwa\n  - Trzy\n');
  });

  test('przed węzłem od strony rodzica → brat, nie dziecko', async ({ page }) => {
    await loadMap(page, MD);
    await dragTo(page, await box(page, 'Trzy'), at(await box(page, 'Dwa'), -0.1, 0.4));
    expect(await texts(page)).toContain('- Trzy\n- Dwa\n');
  });

  test('układ „dół”: środek → dziecko, lewy / prawy pasek → brat przed / za', async ({ page }) => {
    /* cel mierzony po podniesieniu węzła (sąsiedzi się przesuwają), skok prosto w punkt */
    async function drop(from, to, fx) {
      const f = await box(page, from);
      await page.mouse.move(f.cx, f.cy);
      await page.mouse.down();
      await page.mouse.move(f.cx, f.cy + 40, { steps: 3 });
      await page.mouse.move(...at(await box(page, to), fx, 0.5));
      await page.mouse.up();
    }
    await loadMap(page, '<!--layout:down-->\n# R\n- a\n- b\n- c\n');
    await page.evaluate(() => deselect());
    await drop('c', 'a', 0.5);
    expect(await texts(page)).toContain('- a\n  - c\n- b\n');
    await page.keyboard.press('Control+z');
    await drop('c', 'b', 0.1);
    expect(await texts(page)).toContain('- a\n- c\n- b\n');
    await page.keyboard.press('Control+z');
    await drop('a', 'b', 0.9);
    expect(await texts(page)).toContain('- b\n- a\n- c\n');
  });

  test.describe('układy „lewo” i „obie strony”', () => {
    /* cel mierzony po podniesieniu węzła (sąsiedzi się przesuwają), skok prosto w punkt */
    async function drop(page, from, to, fx, fy) {
      const f = await box(page, from);
      await page.mouse.move(f.cx, f.cy);
      await page.mouse.down();
      await page.mouse.move(f.cx + 15, f.cy + 5, { steps: 3 });
      await page.mouse.move(...at(await box(page, to), fx, fy));
      await page.mouse.up();
    }
    /** strona węzła względem jego korzenia: 'L' / 'R' */
    const sides = page =>
      page.evaluate(() =>
        Object.fromEntries(
          vis()
            .filter(n => !n.top && find(n.id).p !== root)
            .map(n => [n.text, n.s < 0 ? 'L' : 'R'])
        )
      );
    const L4 = '# R\n- a\n  - a1\n- b\n- c\n- d\n';
    /* load() zostawia przesunięcie poziome – lewa strona mapy byłaby poza ekranem */
    async function loadL(page, layout) {
      await loadMap(page, `<!--layout:${layout}-->\n` + L4);
      await page.evaluate(() => (deselect(), fitView()));
    }

    test('„lewo”: środek → dziecko (także po stronie rodzica), pasek górny / dolny → brat; Ctrl+Z cofa', async ({
      page,
    }) => {
      await loadL(page, 'left');
      const before = await texts(page);
      expect(Object.values(await sides(page))).toEqual(['L', 'L', 'L', 'L', 'L']);
      await drop(page, 'd', 'b', 0.5, 0.5);
      expect(await texts(page)).toContain('- b\n  - d\n- c\n');
      await page.keyboard.press('Control+z');
      expect(await texts(page)).toBe(before);
      /* rodzic jest po prawej – prawa część środka też daje dziecko (odbicie testu „lewej części” z układu „prawo”) */
      await drop(page, 'd', 'b', 0.8, 0.5);
      expect(await texts(page)).toContain('- b\n  - d\n- c\n');
      await page.keyboard.press('Control+z');
      await drop(page, 'd', 'b', 0.5, 0.15);
      expect(await texts(page)).toContain('- a1\n- d\n- b\n- c\n');
      await page.keyboard.press('Control+z');
      await drop(page, 'a', 'c', 0.5, 0.85);
      expect(await texts(page)).toContain('- b\n- c\n- a\n  - a1\n- d\n');
      await page.keyboard.press('Control+z');
      expect(await texts(page)).toBe(before);
    });

    test('„lewo”: przed węzłem od strony rodzica (z prawej) → brat, nie dziecko', async ({ page }) => {
      await loadL(page, 'left');
      await drop(page, 'd', 'b', 1.1, 0.4);
      expect(await texts(page)).toContain('- a1\n- d\n- b\n- c\n');
    });

    test('„obie strony”: środek → dziecko, pasek górny / dolny → brat; Ctrl+Z cofa', async ({ page }) => {
      await loadL(page, 'both');
      const before = await texts(page);
      expect(await sides(page)).toEqual({ a: 'R', a1: 'R', b: 'R', c: 'L', d: 'L' }); // pierwsza połowa po prawej
      await drop(page, 'd', 'a', 0.5, 0.5); // z lewej strony na prawą
      expect(await texts(page)).toContain('- a\n  - a1\n  - d\n- b\n- c\n');
      await page.keyboard.press('Control+z');
      expect(await texts(page)).toBe(before);
      await drop(page, 'b', 'd', 0.5, 0.5); // z prawej na lewą
      expect(await texts(page)).toContain('- c\n- d\n  - b\n');
      await page.keyboard.press('Control+z');
      await drop(page, 'a1', 'b', 0.5, 0.15);
      expect(await texts(page)).toContain('- a\n- a1\n- b\n- c\n- d\n');
      await page.keyboard.press('Control+z');
      await drop(page, 'a1', 'c', 0.5, 0.85);
      expect(await texts(page)).toContain('- a\n- b\n- c\n- a1\n- d\n');
      await page.keyboard.press('Control+z');
      expect(await texts(page)).toBe(before);
    });

    test('„obie strony”: przed węzłem od strony rodzica → brat (po lewej stronie rodzic jest z prawej)', async ({
      page,
    }) => {
      await loadL(page, 'both');
      await drop(page, 'a1', 'd', 1.1, 0.4);
      expect(await texts(page)).toContain('- c\n- a1\n- d\n');
    });

    /* dziś strona gałęzi głównej wynika tylko z kolejności (pierwsza połowa w prawo, reszta w lewo), więc
       przeniesienie na drugą stronę zmienia kolejność i może przerzucić też sąsiada */
    test('„obie strony”: gałąź główna na drugą stronę korzenia – kolejność decyduje o stronie', async ({ page }) => {
      await loadL(page, 'both');
      await drop(page, 'b', 'd', 0.5, 0.85); // za ostatnią po lewej
      expect(await texts(page)).toMatch(/\n- a\n  - a1\n- c\n- d\n- b\n$/);
      expect(await sides(page)).toEqual({ a: 'R', a1: 'R', c: 'R', d: 'L', b: 'L' }); // „c” przeszło na prawą
      await page.keyboard.press('Control+z');
      expect(await sides(page)).toEqual({ a: 'R', a1: 'R', b: 'R', c: 'L', d: 'L' });
      await drop(page, 'd', 'a', 0.5, 0.15); // przed pierwszą po prawej
      expect(await texts(page)).toMatch(/\n- d\n- a\n  - a1\n- b\n- c\n$/);
      expect(await sides(page)).toEqual({ d: 'R', a: 'R', a1: 'R', b: 'L', c: 'L' }); // „b” przeszło na lewą
    });
  });

  test('cała gałąź jedzie razem z węzłem', async ({ page }) => {
    await loadMap(page, MD);
    await page.evaluate(() => deselect()); // pasek nad zaznaczonym korzeniem zasłania „Jeden”
    const j = await box(page, 'Jeden'),
      a0 = await box(page, '1a');
    const t = await box(page, 'Trzy');
    await dragTo(page, j, [t.cx + 40, t.cy + 60], { drop: false });
    const a1 = await box(page, '1a'),
      j1 = await box(page, 'Jeden');
    expect(a1.x - j1.x).toBeCloseTo(a0.x - j.x, 0); // potomek zachowuje położenie względem rodzica
    expect(a1.y - j1.y).toBeCloseTo(a0.y - j.y, 0);
    /* prosto w środek: tor od dołu przez dolny pasek „Trzy” otworzyłby miejsce za nim i „Trzy” uciekłoby spod kursora */
    await page.mouse.move(...at(await box(page, 'Trzy'), 0.85, 0.5));
    await page.mouse.up();
    expect(await texts(page)).toContain('- Trzy\n  - Jeden\n    - 1a\n    - 1b\n');
  });

  test('sąsiedzi robią miejsce na żywo', async ({ page }) => {
    await loadMap(page, '# R\n- a\n- b\n- c\n- d\n');
    const y0 = (await box(page, 'b')).y,
      d = await box(page, 'd');
    await dragTo(page, d, at(await box(page, 'b'), 0.15, 0.25), { drop: false });
    expect(await phParent(page)).toBe('R');
    expect((await box(page, 'b')).y).toBeGreaterThan(y0 + 20); // „b” zjechało, bo przed nim otwarło się miejsce
    await page.keyboard.press('Escape'); // anulowanie przywraca układ
    expect(await texts(page)).toBe('# R\n\n- a\n- b\n- c\n- d\n');
    expect((await box(page, 'b')).y).toBeCloseTo(y0, 0);
    await page.mouse.up();
  });

  test('upuszczenie daleko od węzłów wraca na miejsce bez wpisu do historii', async ({ page }) => {
    await loadMap(page, MD);
    const before = await texts(page),
      u = await page.evaluate(() => undoS.length);
    const sv = await page.locator('#sv').boundingBox();
    await dragTo(page, await box(page, 'Dwa'), [sv.x + 15, sv.y + sv.height - 15]);
    expect(await texts(page)).toBe(before);
    expect(await page.evaluate(() => undoS.length)).toBe(u);
  });

  test('korzenia nie da się przeciągnąć – przesuwa widok', async ({ page }) => {
    await loadMap(page, MD);
    const r = await box(page, 'Środek');
    await dragTo(page, r, [r.cx + 60, r.cy + 30]);
    expect(await texts(page)).toBe('# Środek\n\n- Jeden\n  - 1a\n  - 1b\n- Dwa\n- Trzy\n');
    expect((await box(page, 'Środek')).x - r.x).toBeCloseTo(60, -1);
  });

  test('przeciąganie tła przesuwa widok', async ({ page }) => {
    await loadMap(page, MD);
    const sv = await page.locator('#sv').boundingBox(),
      b0 = await box(page, 'Środek');
    await page.mouse.move(sv.x + 20, sv.y + 80); // tło pod wyspami górnego paska
    await page.mouse.down();
    await page.mouse.move(sv.x + 120, sv.y + 130, { steps: 5 });
    await page.mouse.up();
    const b1 = await box(page, 'Środek');
    expect(b1.x - b0.x).toBeCloseTo(100, 0);
    expect(b1.y - b0.y).toBeCloseTo(50, 0);
  });
});

test('przyszły rodzic jest podświetlony w trakcie przeciągania', async ({ page }) => {
  await loadMap(page, MD);
  const a = await box(page, 'Trzy'),
    t = await box(page, '1a');
  await page.mouse.move(a.cx, a.cy);
  await page.mouse.down();
  await page.mouse.move(a.cx + 15, a.cy, { steps: 3 });
  await page.mouse.move(t.x + t.w * 0.85, t.cy, { steps: 8 });
  await expect(page.locator(`#g .n.target[data-id="${t.id}"]`)).toHaveCount(1);
  await expect(page.locator('#g .n.target')).toHaveCount(1);
  await page.mouse.up();
  await expect(page.locator('#g .n.target')).toHaveCount(0);
});

test.describe('auto-przewijanie przy przeciąganiu', () => {
  test.use({ reducedMotion: 'no-preference' });
  test('przy krawędzi rusza dopiero po chwili i jest łagodne', async ({ page }) => {
    await loadMap(page, MD);
    await expect.poll(() => page.evaluate(() => raf)).toBe(0); // animacja wczytania zakończona
    const a = await box(page, 'Dwa'),
      sv = await page.locator('#sv').boundingBox();
    await page.mouse.move(a.cx, a.cy);
    await page.mouse.down();
    await page.mouse.move(a.cx + 15, a.cy, { steps: 3 });
    const tx0 = await page.evaluate(() => tx);
    await page.mouse.move(sv.x + sv.width - 10, a.cy, { steps: 6 }); // przy prawej krawędzi
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => tx)).toBe(tx0); // jeszcze nic – zwłoka
    await page.waitForTimeout(1000);
    const moved = tx0 - (await page.evaluate(() => tx));
    expect(moved).toBeGreaterThan(20); // przewija…
    expect(moved).toBeLessThan(400); // …ale spokojnie (dawniej ~700 px/s od razu)
    await page.keyboard.press('Escape');
    await page.mouse.up();
  });
});
