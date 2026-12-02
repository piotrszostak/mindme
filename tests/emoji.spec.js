// Okienko emoji i wstawianie emoji.
const { test, expect } = require('@playwright/test');
const { open, loadMap, MD, LONG, box, texts, selText, menu, expectEditorOver, at, phParent } = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

test.describe('emoji', () => {
  const pick = async (page, e) => {
    await page.locator(`#emo [data-e="${e}"]`).click();
  };
  test('Ctrl+. (w menu podręcznym już nie ma): emoji na początku tekstu węzła, cofalne', async ({ page }) => {
    await loadMap(page, MD);
    const b = await box(page, 'Dwa');
    await page.mouse.click(b.cx, b.cy);
    await page.keyboard.press('Control+Period');
    await expect(page.locator('#emo')).toBeVisible();
    await expect(page.locator('#emo .tabs button')).toHaveCount(6); // bez „Ostatnich”, dopóki nic nie użyto
    await page.locator('#emo [data-tab="Symbole"]').click();
    await pick(page, '✅');
    await expect(page.locator('#emo')).toBeHidden();
    expect(await texts(page)).toContain('- ✅ Dwa\n');
    await page.keyboard.press('Control+z');
    expect(await texts(page)).toContain('- Dwa\n');
  });

  test('w edycji przy oddalonej mapie (węzeł < 24 px na ekranie) przycisku 😊 nie ma (2026-12-02)', async ({
    page,
  }) => {
    await loadMap(page, MD);
    const eb = page.locator('#edemo');
    await page.evaluate(() => {
      const n = vis().find(n => n.text === 'Trzy');
      k = 20 / n.h;
      apply();
      startEdit(n.id);
    });
    await expect(page.locator('#ed')).toBeVisible();
    await expect(eb).toBeHidden();
    await page.evaluate(() => {
      k = 1;
      apply();
      placeEd();
    });
    await expect(eb).toBeVisible();
  });

  test('w edycji: przycisk 😊 przy polu, wstawia na początku, kursor za emoji i spacją, edycja trwa', async ({
    page,
  }) => {
    await loadMap(page, MD);
    const b = await box(page, 'Trzy');
    await page.mouse.dblclick(b.cx, b.cy);
    const eb = page.locator('#edemo'),
      ed = await page.locator('#ed').boundingBox();
    await expect(eb).toBeVisible();
    expect((await eb.boundingBox()).x).toBeGreaterThanOrEqual(ed.x + ed.width);
    await page.keyboard.press('End'); // kursor na końcu – emoji i tak idzie na początek
    await eb.click();
    await pick(page, '😀');
    await expect(page.locator('#ed')).toBeFocused();
    expect(await page.locator('#ed').evaluate(e => [e.value, e.selectionStart, e.selectionEnd])).toEqual([
      '😀 Trzy',
      3,
      3,
    ]);
    await page.keyboard.type('x');
    await page.keyboard.press('Enter');
    expect(await texts(page)).toContain('- 😀 xTrzy\n');
    await expect(eb).toBeHidden();
  });

  test('Ctrl+. w edycji i poza nią; Esc zamyka okienko, nie kończąc edycji; „Ostatnie”', async ({ page }) => {
    await loadMap(page, MD);
    const b = await box(page, 'Dwa');
    await page.mouse.dblclick(b.cx, b.cy);
    await page.keyboard.press('Control+.');
    await expect(page.locator('#emo')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#emo')).toBeHidden();
    await expect(page.locator('#ed')).toBeFocused();
    await page.keyboard.press('Control+.');
    await page.locator('#emo [data-tab="Symbole"]').click();
    await expect(page.locator('#ed')).toBeFocused(); // zmiana zakładki nie zabiera fokusu
    await pick(page, '🔥');
    await page.keyboard.press('Escape');
    expect(await texts(page)).toContain('- 🔥 Dwa\n');
    await page.keyboard.press('ArrowDown'); // Trzy
    await page.keyboard.press('Control+.');
    await expect(page.locator('#emo .cap')).toHaveText('Ostatnio użyte');
    await pick(page, '🔥');
    expect(await texts(page)).toContain('- 🔥 Trzy\n');
  });

  test('najwyżej jedno emoji z wyboru: nowe zastępuje to na początku, emoji w środku zostaje', async ({ page }) => {
    await loadMap(page, '# R\n- a 😀 b\n- ✅Zrobione\n- 🔥\n');
    const pickFor = async (text, e) => {
      await page.evaluate(t => go(vis().find(n => n.text === t).id), text);
      await page.keyboard.press('Control+.');
      await page.locator('#emo [data-tab="Symbole"]').click();
      await pick(page, e);
    };
    await pickFor('a 😀 b', '⭐');
    expect(await texts(page)).toContain('- ⭐ a 😀 b\n');
    await pickFor('⭐ a 😀 b', '❌');
    expect(await texts(page)).toContain('- ❌ a 😀 b\n'); // zastąpione, bez podwójnego emoji ani spacji
    await pickFor('✅Zrobione', '⭐');
    expect(await texts(page)).toContain('- ⭐ Zrobione\n');
    await pickFor('🔥', '✅');
    expect(await texts(page)).toContain('- ✅\n');
    await page.keyboard.press('Control+z');
    expect(await texts(page)).toContain('- 🔥\n');
  });

  test('w edycji: emoji na początku zastąpione, kursor za nim; bez podwójnej spacji', async ({ page }) => {
    await loadMap(page, '# R\n- 😀  tekst 😀\n');
    const b = await box(page, '😀  tekst 😀');
    await page.mouse.dblclick(b.cx, b.cy);
    await page.keyboard.press('Control+.');
    await page.locator('#emo [data-tab="Symbole"]').click();
    await pick(page, '⭐');
    expect(await page.locator('#ed').evaluate(e => [e.value, e.selectionStart])).toEqual(['⭐ tekst 😀', 2]);
    await page.keyboard.press('Enter');
    expect(await texts(page)).toContain('- ⭐ tekst 😀\n');
  });

  test('emoji na początku węzła większe (1,2×), także w eksporcie; węzeł mierzony z nim', async ({ page }) => {
    const L = 'długi tekst węzła, który zawinie się na kilka linii, bo jest naprawdę długi';
    await loadMap(page, `# R\n- 😀 abc\n- abc 😀\n- 🚀 ${L}\n- ${L}\n`);
    const info = await page.evaluate(() =>
      vis().map(n => {
        const g = document.querySelector(`#g .n[data-id="${n.id}"]`),
          r = g.querySelector('rect').getBoundingClientRect(),
          e = g.querySelector('.emo')?.getBoundingClientRect(),
          ls = [...g.querySelectorAll('text > tspan')];
        return {
          t: n.text,
          w: n.w,
          h: n.h,
          big: [...g.querySelectorAll('.emo')].map(e => e.classList.contains('lead')),
          size: [...g.querySelectorAll('.emo')].map(e => parseFloat(getComputedStyle(e).fontSize)),
          fs: parseFloat(getComputedStyle(g.querySelector('text')).fontSize),
          lines: ls.map(t => ({ w: t.getComputedTextLength(), y: +t.getAttribute('y') })),
          emo: e && { top: e.top, bottom: e.bottom },
          rect: { top: r.top, bottom: r.bottom },
        };
      })
    );
    const by = Object.fromEntries(info.map(i => [i.t, i]));
    const lead = by['😀 abc'],
      mid = by['abc 😀'],
      longE = by['🚀 ' + L],
      longP = by[L];
    expect(lead.big).toEqual([true]);
    expect(mid.big).toEqual([false]);
    expect(lead.size[0]).toBeCloseTo(lead.fs * 1.2, 1);
    expect(mid.size[0]).toBeCloseTo(mid.fs, 1);
    expect(lead.w).toBeGreaterThan(mid.w); // szerokość liczy większe emoji
    for (const n of [lead, mid, longE]) for (const l of n.lines) expect(l.w + 11).toBeLessThanOrEqual(n.w + 0.5);
    // kilka linii: pierwsza z emoji wyższa, węzeł rośnie, emoji mieści się w prostokącie, linie się nie nakładają
    expect(longE.lines.length).toBeGreaterThan(1);
    expect(longE.lines.length).toBe(longP.lines.length);
    expect(longE.h).toBeGreaterThan(longP.h);
    expect(longE.emo.top).toBeGreaterThanOrEqual(longE.rect.top);
    expect(lead.emo.top).toBeGreaterThanOrEqual(lead.rect.top);
    expect(lead.emo.bottom).toBeLessThanOrEqual(lead.rect.bottom);
    expect(longE.lines[1].y - longE.lines[0].y).toBeGreaterThan(18);
    for (let i = 2; i < longE.lines.length; i++) expect(longE.lines[i].y - longE.lines[i - 1].y).toBeCloseTo(18);
    expect(lead.h).toBe(30); // jedna linia – wysokość jak dotąd
    const svg = await page.evaluate(async () => (await exportSvg()).s);
    expect(svg).toMatch(/<tspan class="emo lead" style="font-size:1.2em">😀<\/tspan>/);
  });

  test('klik obok zamyka okienko', async ({ page }) => {
    await loadMap(page, MD);
    await page.keyboard.press('Control+.');
    await expect(page.locator('#emo')).toBeVisible();
    const sv = await page.locator('#sv').boundingBox();
    await page.mouse.click(sv.x + 10, sv.y + sv.height - 10);
    await expect(page.locator('#emo')).toBeHidden();
  });
});
