/* Zadania (4.3, decyzja 2026-12-17): pole wyboru przed tekstem, czynność „Zadanie”, klik w pole, licznik. */
const { test, expect } = require('@playwright/test');
const { open, loadMap, texts } = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

const MD = '# Dom\n\n- Zakupy\n  - [ ] mleko\n  - [x] chleb\n- Pranie\n';
const pick = (page, t) => page.evaluate(x => go(vis().find(n => n.text === x).id), t);
const task = (page, t) => page.evaluate(x => vis().find(n => n.text === x).task ?? null, t);
/** prostokąt pola wyboru węzła na ekranie */
const tbox = (page, t) =>
  page.evaluate(x => {
    const n = vis().find(n => n.text === x),
      r = document.querySelector(`#g .n[data-id="${n.id}"] .tb`)?.getBoundingClientRect();
    return r ? { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 } : null;
  }, t);

test.describe('czynność „Zadanie”', () => {
  test('Ctrl+Enter przełącza w kółko: zwykły → [ ] → [x] → zwykły; każdy krok do cofnięcia', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Pranie');
    const seen = [];
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Control+Enter');
      seen.push(await task(page, 'Pranie'));
    }
    expect(seen).toEqual([0, 1, null]);
    expect(await page.evaluate(() => editing)).toBeFalsy();
    await page.keyboard.press('Control+z');
    expect(await task(page, 'Pranie')).toBe(1);
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+z');
    expect(await texts(page)).toBe(MD);
  });

  test('vim `t` i komenda :task robią to samo', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Pranie');
    await page.keyboard.press('t');
    expect(await task(page, 'Pranie')).toBe(0);
    await page.evaluate(() => exec('task'));
    expect(await task(page, 'Pranie')).toBe(1);
    expect(await texts(page)).toContain('- [x] Pranie\n');
  });

  test('tytuł mapy nie bywa zadaniem – komunikat, bez zmian', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'Dom');
    await page.keyboard.press('Control+Enter');
    await expect(page.locator('#info')).toContainText('tytuł mapy nie może być zadaniem');
    expect(await task(page, 'Dom')).toBe(null);
    expect(await texts(page)).toBe(MD);
  });

  test('zadanie, które stało się tytułem mapy, traci pole (plik i tak go nie zapisze)', async ({ page }) => {
    await loadMap(page, '# Dom\n\n- [ ] mleko\n');
    await pick(page, 'mleko');
    await page.evaluate(() => outdent());
    expect(await page.evaluate(() => root.children.map(r => [r.text, r.task ?? null]))).toEqual([
      ['Dom', null],
      ['mleko', null],
    ]);
  });
});

test.describe('pole na mapie', () => {
  test('zadanie ma pole przed tekstem; węzeł szerszy, tekst bez „[ ]”', async ({ page }) => {
    await loadMap(page, '# R\n\n- mleko\n');
    const w0 = await page.evaluate(() => vis()[1].w);
    expect(await tbox(page, 'mleko')).toBeNull();
    await loadMap(page, '# R\n\n- [ ] mleko\n');
    const n = await page.evaluate(() => ({ w: vis()[1].w, lines: vis()[1].lines }));
    expect(n.lines).toEqual(['mleko']);
    const fs = await page.evaluate(() => ST.fs);
    expect(n.w - w0).toBeGreaterThan(fs);
    const b = await tbox(page, 'mleko');
    expect(b).not.toBeNull();
    /* pole przed tekstem, w obrysie węzła */
    const tx = await page.evaluate(() => {
      const n = vis()[1];
      return document.querySelector(`#g .n[data-id="${n.id}"] text tspan`).getBoundingClientRect().x;
    });
    expect(b.x + b.w).toBeLessThanOrEqual(tx);
  });

  test('zrobione zadanie ma zaznaczone pole, do zrobienia – puste', async ({ page }) => {
    await loadMap(page, MD);
    const on = await page.evaluate(() =>
      ['mleko', 'chleb'].map(t => {
        const n = vis().find(n => n.text === t);
        return document.querySelector(`#g .n[data-id="${n.id}"] .tb`).classList.contains('on');
      })
    );
    expect(on).toEqual([false, true]);
  });

  test('klik w pole odhacza od razu, także niezaznaczony węzeł; zaznaczenie bez zmian; jeden krok cofania', async ({
    page,
  }) => {
    await loadMap(page, MD);
    await pick(page, 'Pranie');
    const sel0 = await page.evaluate(() => sel);
    const b = await tbox(page, 'mleko');
    await page.mouse.click(b.cx, b.cy);
    expect(await task(page, 'mleko')).toBe(1);
    expect(await page.evaluate(() => sel)).toBe(sel0);
    const b2 = await tbox(page, 'mleko');
    await page.mouse.click(b2.cx, b2.cy);
    expect(await task(page, 'mleko')).toBe(0);
    await page.keyboard.press('Control+z');
    expect(await task(page, 'mleko')).toBe(1);
    await page.keyboard.press('Control+z');
    expect(await texts(page)).toBe(MD);
  });

  test('edycja zadania: pole edycji zaczyna się za polem wyboru, tekst bez „[ ]”', async ({ page }) => {
    await loadMap(page, MD);
    await pick(page, 'mleko');
    await page.keyboard.press('i');
    const b = await tbox(page, 'mleko'),
      e = await page.locator('#ed').boundingBox();
    expect(e.x).toBeGreaterThanOrEqual(b.x + b.w);
    expect(await page.locator('#ed').inputValue()).toBe('mleko');
  });

  test('menu podręczne: „Zadanie” przy węźle, nie przy tytule mapy', async ({ page }) => {
    await loadMap(page, MD);
    for (const [t, has] of [
      ['Pranie', true],
      ['Dom', false],
    ]) {
      await pick(page, t);
      await page.evaluate(() => ctxMenu(100, 100));
      await expect(page.locator('#menu [data-act="task"]')).toHaveCount(has ? 1 : 0);
      await page.keyboard.press('Escape');
    }
  });

  test('szybkie dwa kliknięcia w pole to dwa odhaczenia, nie edycja', async ({ page }) => {
    await loadMap(page, MD);
    const b = await tbox(page, 'mleko');
    await page.mouse.dblclick(b.cx, b.cy);
    expect(await page.evaluate(() => editing)).toBeFalsy();
    expect(await task(page, 'mleko')).toBe(0);
  });
});
