// Widok .md (3.3 krok 5): pasek edycji linii – usuń, przenieś, wsuń, wysuń, wklej, nowy punkt, szukaj.
// Stan pola zapisujemy w tekście: `|` – kursor, `«…»` – zaznaczenie.
const { test, expect } = require('@playwright/test');
const { open, act } = require('./helpers');

const T = '# R\n\n- a\n  - b\n- c\n';

test.beforeEach(async ({ page }) => {
  await open(page);
  await page.click('#bt');
  await expect(page.locator('#txt')).toBeVisible();
});

/** wpisuje tekst do widoku .md i ustawia kursor / zaznaczenie z znaczników */
async function setMd(page, marked) {
  const text = marked.replace(/[|«»]/g, '');
  await page.fill('#txt', text);
  await page.evaluate(m => {
    const s = m.search(/[|«]/),
      e = m.includes('»') ? m.indexOf('»') - 1 : s;
    $('txt').setSelectionRange(s, e);
  }, marked);
}
/** tekst pola ze znacznikami kursora / zaznaczenia */
const state = page =>
  page.evaluate(() => {
    const t = $('txt'),
      v = t.value,
      s = t.selectionStart,
      e = t.selectionEnd;
    return s === e ? v.slice(0, s) + '|' + v.slice(s) : v.slice(0, s) + '«' + v.slice(s, e) + '»' + v.slice(e);
  });
const btn = (page, id) => page.locator(`#mdBar [data-md="${id}"]`);
/** czynność z klawiatury i z przycisku daje to samo */
async function both(page, from, key, id, to) {
  await setMd(page, from);
  await page.keyboard.press(key);
  expect(await state(page), `${key}: ${JSON.stringify(from)}`).toBe(to);
  await setMd(page, from);
  await btn(page, id).click();
  expect(await state(page), `przycisk ${id}: ${JSON.stringify(from)}`).toBe(to);
}

test.describe('widok .md: pasek edycji', () => {
  test('pasek tylko w widoku .md; przyciski z jednej tabeli, z objaśnieniem i skrótem', async ({ page }) => {
    const bar = page.locator('#mdBar');
    await expect(bar).toBeVisible();
    await expect(page.locator('body')).toHaveClass(/\bv-md\b/);
    const names = [
      'Usuń całą linię',
      'Przenieś linię w górę',
      'Przenieś linię w dół',
      'Zwiększ wcięcie',
      'Zmniejsz wcięcie',
      'Wklej',
      'Nowy punkt listy',
      'Szukaj w tekście',
    ];
    const all = [...names, 'Cofnij']; /* Cofnij tylko na telefonie – na komputerze jest w górnym pasku */
    await expect(bar.locator('button:visible')).toHaveCount(names.length);
    await expect(bar.locator('button[data-md]')).toHaveCount(all.length);
    for (const [i, b] of (await bar.locator('button[data-md]').all()).entries()) {
      await expect(b).toHaveAttribute('aria-label', all[i]);
      expect(await b.getAttribute('data-tip')).toMatch(new RegExp(`^${all[i]} \\(.+\\)$`));
      await expect(b.locator('svg.ic')).toHaveCount(1);
    }
    expect(await page.evaluate(() => MDA.map(a => a.t))).toEqual(all);
    await page.keyboard.press('Escape'); // pisanie → tryb vim (mdvim.js)
    await page.click('#bv'); // tryb vim → mapa (przycisk „Mapa”; Esc w vimie już nie wychodzi)
    await expect(page.locator('#txt')).toBeHidden();
    await expect(bar).toBeHidden();
    await expect(page.locator('#mdFind')).toBeHidden();
    await expect(page.locator('body')).not.toHaveClass(/\bv-md\b/);
  });

  test('przyciski nie zabierają fokusu z tekstu', async ({ page }) => {
    await setMd(page, '# R\n\n- a|\n');
    await btn(page, 'indent').click();
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('txt');
  });

  test('usuń całą linię (Ctrl+Shift+K): jedna, kilka, ostatnia, jedyna', async ({ page }) => {
    await both(page, '# R\n\n- a\n  - |b\n- c\n', 'Control+Shift+K', 'del', '# R\n\n- a\n|- c\n');
    await both(page, '# R\n\n- «a\n  - b»\n- c\n', 'Control+Shift+K', 'del', '# R\n\n|- c\n');
    // zaznaczenie kończące się na początku linii jej nie obejmuje
    await both(page, '# R\n\n«- a\n»  - b\n- c\n', 'Control+Shift+K', 'del', '# R\n\n|  - b\n- c\n');
    await both(page, '# R\n- a\n- |c', 'Control+Shift+K', 'del', '# R\n- a|');
    await both(page, '# |R', 'Control+Shift+K', 'del', '|');
    // ostatnia linia przed końcowym „\n”: kursor na końcu poprzedniej, nie w pustej linii pod listą
    // (Enter po „Usuń” robił dziurę – persona, znane problemy 9)
    await both(page, '# R\n- a\n- |c\n', 'Control+Shift+K', 'del', '# R\n- a|\n');
    await both(page, '# R\n- «a\n- c»\n', 'Control+Shift+K', 'del', '# R|\n');
  });

  test('Enter, potem własny „- ”: jeden punkt, nie „- - ” (znane problemy 9)', async ({ page }) => {
    await setMd(page, '# R\n\n- a|\n');
    await page.keyboard.press('Enter');
    await page.keyboard.type('- Marketing');
    expect(await state(page)).toBe('# R\n\n- a\n- Marketing|\n');
    // wcięcie zostaje, wpisany znak listy wygrywa
    await setMd(page, '# R\n\n  - a|\n');
    await page.keyboard.press('Enter');
    await page.keyboard.type('* x');
    expect(await state(page)).toBe('# R\n\n  - a\n  * x|\n');
    // zamiana to osobny krok cofania: Ctrl+Z (po cofnięciu „x”) przywraca to, co wpisano
    await page.keyboard.press('Control+z');
    expect(await page.inputValue('#txt')).toBe('# R\n\n  - a\n  * \n');
    await page.keyboard.press('Control+z');
    expect(await page.inputValue('#txt')).toBe('# R\n\n  - a\n  - * \n');
    // „- - ” wpisane samemu (bez Enter przed nim) zostaje
    await setMd(page, '# R\n\n|');
    await page.keyboard.type('- - x');
    expect(await state(page)).toBe('# R\n\n- - x|');
    // po Enterze inny tekst niż znak listy – bez zmian
    await setMd(page, '# R\n\n- a|\n');
    await page.keyboard.press('Enter');
    await page.keyboard.type('-1');
    expect(await state(page)).toBe('# R\n\n- a\n- -1|\n');
  });

  test('przenieś linię w górę / w dół (Alt+↑ / Alt+↓): zaznaczenie jedzie z linią', async ({ page }) => {
    await both(page, '# R\n\n- a\n  - b\n- |c\n', 'Alt+ArrowUp', 'up', '# R\n\n- a\n- |c\n  - b\n');
    await both(page, '# R\n\n- a\n  - b\n- «c»\n', 'Alt+ArrowUp', 'up', '# R\n\n- a\n- «c»\n  - b\n');
    await both(page, '# R\n\n- a\n  - «b\n- c»\n', 'Alt+ArrowUp', 'up', '# R\n\n  - «b\n- c»\n- a\n');
    await both(page, '# R\n\n- |a\n  - b\n- c\n', 'Alt+ArrowDown', 'down', '# R\n\n  - b\n- |a\n- c\n');
    await both(page, '# R\n\n«- a\n  - b\n»- c\n', 'Alt+ArrowDown', 'down', '# R\n\n- c\n«- a\n  - b\n»');
  });

  test('pierwsza linia w górę i ostatnia w dół – bez zmian i bez kroku cofania', async ({ page }) => {
    await both(page, '# |R\n- a', 'Alt+ArrowUp', 'up', '# |R\n- a');
    await both(page, '# R\n- |a', 'Alt+ArrowDown', 'down', '# R\n- |a');
    await both(page, '«# R\n- a»', 'Alt+ArrowDown', 'down', '«# R\n- a»');
    await page.evaluate(() => {
      window.__inputs = 0;
      $('txt').addEventListener('input', () => window.__inputs++);
    });
    await setMd(page, '# R\n- |a');
    await page.evaluate(() => (window.__inputs = 0));
    await page.keyboard.press('Alt+ArrowDown');
    await btn(page, 'down').click();
    await page.evaluate(() => $('txt').setSelectionRange(0, 0));
    await page.keyboard.press('Alt+ArrowUp');
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => window.__inputs)).toBe(0); // nic nie trafiło do historii cofania
  });

  test('wsuń i wysuń (Tab / Shift+Tab) o 2 spacje', async ({ page }) => {
    await both(page, '# R\n\n- a\n  - b\n- |c\n', 'Tab', 'indent', '# R\n\n- a\n  - b\n  - |c\n');
    await both(page, '# R\n\n- a\n  - |b\n- c\n', 'Shift+Tab', 'outdent', '# R\n\n- a\n- |b\n- c\n');
    // kilka linii; pusta linia w zaznaczeniu bez wcięcia; zaznaczenie od początku linii obejmuje całe linie
    await both(page, '# R\n«\n- a\n  - b»\n- c\n', 'Tab', 'indent', '# R\n«\n  - a\n    - b»\n- c\n');
    await both(page, '# R\n\n«- a\n  - b\n- c»\n', 'Shift+Tab', 'outdent', '# R\n\n«- a\n- b\n- c»\n');
    await both(page, '# R\n\n- a\n    - «b»\n', 'Shift+Tab', 'outdent', '# R\n\n- a\n  - «b»\n');
    // kursor przed wcięciem zostaje na początku linii
    await both(page, '# R\n\n- a\n | - b\n', 'Shift+Tab', 'outdent', '# R\n\n- a\n|- b\n');
    // bez wcięcia – bez zmiany
    await both(page, '# R\n\n- |a\n', 'Shift+Tab', 'outdent', '# R\n\n- |a\n');
  });

  test('Punkt w niepustej linii: „- ” na wysokości wcięcia, przed tekstem; bez nowej linii', async ({ page }) => {
    const item = async (from, to) => {
      await setMd(page, from);
      await btn(page, 'item').click();
      expect(await state(page), JSON.stringify(from)).toBe(to);
    };
    await item('# R\n\n    ab|c\n', '# R\n\n    - ab|c\n');
    await item('# R\n\nAkapit|\n', '# R\n\n- Akapit|\n');
    await item('# R\n\n\tx|\n', '# R\n\n\t- x|\n');
    // kursor we wcięciu – za nowym znakiem listy
    await item('# R\n\n | x\n', '# R\n\n  - |x\n');
    // dalszy ciąg tekstu punktu – staje się punktem
    await item('- a\n  dalej|\n', '- a\n  - dalej|\n');
    // kilka linii: każda niepusta bez znaku listy; zaznaczenie obejmuje nowe znaki
    await item('# R\n\n«a\n- b\n\nc»\n', '# R\n\n«- a\n- b\n\n- c»\n');
    // Ctrl+Z cofa całą zmianę
    await item('# R\n\n    ab|c\n', '# R\n\n    - ab|c\n');
    await page.keyboard.press('Control+z');
    expect(await page.inputValue('#txt')).toBe('# R\n\n    abc\n');
  });

  test('Punkt na linii, która już jest punktem: przełącznik – znak listy znika, wcięcie i tekst zostają', async ({
    page,
  }) => {
    const item = async (from, to) => {
      await setMd(page, from);
      await btn(page, 'item').click();
      expect(await state(page), JSON.stringify(from)).toBe(to);
    };
    await item('# R\n\n- a|\n', '# R\n\na|\n');
    await item('  - |coś\n- b\n', '  |coś\n- b\n');
    await item('  * |x\n', '  |x\n');
    await item('  + b|\n', '  b|\n');
    await item('- [ ] zadanie|\n', '[ ] zadanie|\n');
    // kursor w znaku listy – na początek tekstu
    await item('  -| x\n', '  |x\n');
    // pusty punkt – zostaje samo wcięcie
    await item('  - |\n', '  |\n');
    // kilka linii, wszystkie punktami: znaki znikają ze wszystkich; zaznaczenie obejmuje te same linie
    await item('«- a\n  - b»\n', '«a\n  b»\n');
    // drugie naciśnięcie przywraca punkt; Ctrl+Z cofa jedno naciśnięcie
    await item('- a|\n  dalej\n- b\n', 'a|\n  dalej\n- b\n');
    await btn(page, 'item').click();
    expect(await state(page)).toBe('- a|\n  dalej\n- b\n');
    await page.keyboard.press('Control+z');
    expect(await page.inputValue('#txt')).toBe('a\n  dalej\n- b\n');
  });

  test('Punkt: nagłówek albo znacznik – bez zmian i bez kroku cofania', async ({ page }) => {
    for (const from of ['# |R\n', '<!--layout:down-->|\n']) {
      await setMd(page, from);
      await page.evaluate(() => {
        window.__inputs = 0;
        $('txt').addEventListener('input', () => window.__inputs++);
      });
      await btn(page, 'item').click();
      expect(await state(page), JSON.stringify(from)).toBe(from);
      expect(await page.evaluate(() => window.__inputs)).toBe(0);
      expect(await page.evaluate(() => document.activeElement?.id)).toBe('txt');
    }
  });

  test('Punkt w pustej linii: punkt w tej samej linii, za jej wcięciem; drugie naciśnięcie go usuwa', async ({
    page,
  }) => {
    const item = async (from, to) => {
      await setMd(page, from);
      await btn(page, 'item').click();
      expect(await state(page), JSON.stringify(from)).toBe(to);
    };
    await item('# R\n|\n- a\n', '# R\n- |\n- a\n');
    await item('- a\n|\n', '- a\n- |\n');
    await item('  |\n', '  - |\n');
    await item('- a\n  - b\n    |\n', '- a\n  - b\n    - |\n');
    await item('|', '- |');
    await btn(page, 'item').click();
    expect(await state(page)).toBe('|');
  });

  test('Punkt: ikona listy punktowanej (trzy kropki z kreską)', async ({ page }) => {
    const r = await page.evaluate(() => ({ ic: MDA.find(a => a.id === 'item')?.ic, d: IC.bullets }));
    expect(r.ic).toBe('bullets');
    expect((r.d.match(/h\.01/g) || []).length).toBe(3);
    await expect(btn(page, 'item').locator('svg.ic path')).toHaveAttribute('d', r.d);
  });

  test('Enter na linii listy: nowy punkt (dzieli linię); na pustym punkcie kończy listę; poza listą zwykła linia', async ({
    page,
  }) => {
    await setMd(page, '# R\n\n- a|\n  - b\n');
    await page.keyboard.press('Enter');
    expect(await state(page)).toBe('# R\n\n- a\n- |\n  - b\n');
    await page.keyboard.press('Enter');
    expect(await state(page)).toBe('# R\n\n- a\n|\n  - b\n');
    await setMd(page, '# R\n\n  - ab|cd\n');
    await page.keyboard.press('Enter');
    expect(await state(page)).toBe('# R\n\n  - ab\n  - |cd\n');
    await setMd(page, '# R|\n');
    await page.keyboard.press('Enter');
    expect(await state(page)).toBe('# R\n|\n');
    await setMd(page, '|- a\n');
    await page.keyboard.press('Enter'); // kursor przed znakiem listy – zwykła nowa linia
    expect(await state(page)).toBe('\n|- a\n');
  });

  test('Ctrl+Z w polu cofa każdą czynność, Ctrl+Shift+Z ponawia', async ({ page }) => {
    await setMd(page, '# R\n\n- a\n  - |b\n- c\n');
    for (const k of ['Shift+Tab', 'Alt+ArrowUp', 'Tab', 'Control+Shift+K']) await page.keyboard.press(k);
    expect(await page.inputValue('#txt')).toBe('# R\n\n- a\n- c\n');
    const steps = ['# R\n\n  - b\n- a\n- c\n', '# R\n\n- b\n- a\n- c\n', '# R\n\n- a\n- b\n- c\n', T];
    for (const s of steps) {
      await page.keyboard.press('Control+z');
      expect(await page.inputValue('#txt')).toBe(s);
    }
    await page.keyboard.press('Control+Shift+z');
    expect(await page.inputValue('#txt')).toBe('# R\n\n- a\n- b\n- c\n');
  });

  test('wklej: tekst ze schowka systemowego w miejscu kursora; bez dostępu – komunikat', async ({ page }) => {
    await page.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { readText: () => Promise.resolve('x\n  - y') },
      })
    );
    await setMd(page, '# R\n\n- a«b»c\n');
    await btn(page, 'paste').click();
    await expect.poll(() => state(page)).toBe('# R\n\n- ax\n  - y|c\n');
    await page.keyboard.press('Control+z');
    expect(await page.inputValue('#txt')).toBe('# R\n\n- abc\n');
    await page.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: { readText: () => Promise.reject(new DOMException('brak zgody', 'NotAllowedError')) },
      })
    );
    await setMd(page, '# R\n\n- a|\n');
    await btn(page, 'paste').click();
    await expect(page.locator('#info')).toContainText('schowka');
    expect(await state(page)).toBe('# R\n\n- a|\n');
  });

  test('szukaj (Ctrl+F): licznik, Enter – następne, Shift+Enter – poprzednie, bez polskich znaków, Esc zamyka pole', async ({
    page,
  }) => {
    await setMd(page, '# Żółw\n\n- zolw\n  - b\n- ZÓŁW|\n');
    await page.keyboard.press('Control+f');
    const q = page.locator('#mdQ'),
      n = page.locator('#mdQn');
    await expect(page.locator('#mdFind')).toBeVisible();
    await expect(q).toBeFocused();
    await q.fill('zolw');
    await expect(n).toHaveText('1 z 3'); // od kursora w dół, potem od początku: tu kursor na końcu → pierwsze
    expect(await state(page)).toBe('# «Żółw»\n\n- zolw\n  - b\n- ZÓŁW\n');
    await q.press('Enter');
    await expect(n).toHaveText('2 z 3');
    // trafienie widać, choć fokus jest w polu szukania: wyróżnienie pod tekstem, w tym samym miejscu co tekst
    await expect(page.locator('#mdHl mark')).toHaveText('zolw');
    await expect(page.locator('#mdHl mark')).toBeVisible();
    const m = await page.locator('#mdHl mark').boundingBox(),
      lh = await page.evaluate(() => parseFloat(getComputedStyle($('txt')).lineHeight) || 17),
      top = await page.evaluate(
        () => $('txt').getBoundingClientRect().top + parseFloat(getComputedStyle($('txt')).paddingTop)
      );
    expect(Math.abs(m.y - (top + 2 * lh))).toBeLessThan(lh / 2); // trzecia linia tekstu
    expect(await state(page)).toBe('# Żółw\n\n- «zolw»\n  - b\n- ZÓŁW\n');
    await q.press('Enter');
    await q.press('Enter'); // za ostatnim – znów pierwsze
    await expect(n).toHaveText('1 z 3');
    await q.press('Shift+Enter');
    await expect(n).toHaveText('3 z 3');
    expect(await state(page)).toBe('# Żółw\n\n- zolw\n  - b\n- «ZÓŁW»\n');
    await q.fill('xyz');
    await expect(n).toHaveText('0 trafień');
    await q.fill('b');
    await expect(n).toHaveText('1 z 1');
    await q.press('Escape');
    await expect(page.locator('#mdFind')).toBeHidden();
    await expect(page.locator('#mdHl mark')).toHaveCount(0);
    await expect(page.locator('#txt')).toBeVisible(); // Esc w polu szukania nie wraca do mapy
    await expect(page.locator('#txt')).toBeFocused();
    expect(await state(page)).toBe('# Żółw\n\n- zolw\n  - «b»\n- ZÓŁW\n');
  });

  test('szukaj bez trafienia: po zamknięciu (Esc, ✕) kursor tam, gdzie był przed szukaniem, bez zaznaczenia', async ({
    page,
  }) => {
    const q = page.locator('#mdQ'),
      n = page.locator('#mdQn');
    // pisane po literze: „ab” jest w tekście (zaznaczone w trakcie), „abx” – nie
    for (const close of ['Escape', 'x']) {
      await setMd(page, '# R\n\n- ab|c\n- d\n');
      await page.keyboard.press('Control+f');
      await q.pressSequentially('abx');
      await expect(n).toHaveText('0 trafień');
      if (close === 'Escape') await q.press('Escape');
      else await page.locator('#mdQx').click();
      await expect(page.locator('#mdFind')).toBeHidden();
      await expect(page.locator('#txt')).toBeFocused();
      expect(await state(page), close).toBe('# R\n\n- ab|c\n- d\n');
    }
    // fraza, której nie ma wcale, i przycisk lupy
    await setMd(page, '# R\n\n- abc\n- |d\n');
    await btn(page, 'find').click();
    await q.pressSequentially('zz');
    await expect(n).toHaveText('0 trafień');
    await q.press('Escape');
    expect(await state(page)).toBe('# R\n\n- abc\n- |d\n');
    // trafienie po drodze, potem fraza skrócona do trafienia – zostaje zaznaczone trafienie (jak dziś)
    await setMd(page, '# R\n\n- abc\n- |d\n');
    await page.keyboard.press('Control+f');
    await q.pressSequentially('abx');
    await q.press('Backspace');
    await expect(n).toHaveText('1 z 1');
    await q.press('Escape');
    expect(await state(page)).toBe('# R\n\n- «ab»c\n- d\n');
  });

  test('szukaj: zaznaczony tekst trafia do pola; przycisk otwiera pole; trafienie daleko w tekście jest widoczne', async ({
    page,
  }) => {
    const long = '# R\n' + Array.from({ length: 200 }, (_, i) => `- w${i}`).join('\n') + '\n- cel\n';
    await setMd(page, long.replace('cel', '«cel»'));
    await page.evaluate(() => ($('txt').scrollTop = 0));
    await page.keyboard.press('Control+f');
    await expect(page.locator('#mdQ')).toHaveValue('cel');
    await page.locator('#mdQx').click();
    await expect(page.locator('#mdFind')).toBeHidden();
    await setMd(page, long.replace('# R', '# |R'));
    await btn(page, 'find').click();
    await expect(page.locator('#mdQ')).toBeFocused();
    await page.locator('#mdQ').fill('cel');
    await expect(page.locator('#mdQn')).toHaveText('1 z 1');
    expect(await page.evaluate(() => $('txt').scrollTop)).toBeGreaterThan(1000);
  });

  test('Esc wraca do mapy, Ctrl+S zapisuje – w tekście i w polu szukania', async ({ page }) => {
    await page.evaluate(() => {
      window.__saved = 0;
      window.save = async () => {
        window.__saved++;
      };
    });
    await setMd(page, '# R\n\n- a|\n');
    await page.keyboard.press('Control+s');
    await page.keyboard.press('Control+f');
    await page.locator('#mdQ').press('Control+s');
    expect(await page.evaluate(() => window.__saved)).toBe(2);
    await expect(page.locator('#txt')).toBeVisible();
    await page.locator('#mdQ').press('Escape');
    await page.keyboard.press('Escape'); // pisanie → tryb vim (mdvim.js)
    await page.keyboard.type(':q'); // tryb vim → mapa
    await page.keyboard.press('Enter');
    await expect(page.locator('#txt')).toBeHidden();
    await expect(page.locator('#mdBar')).toBeHidden();
    expect(await page.evaluate(() => vis().map(n => n.text))).toEqual(['R', 'a']);
  });

  test('pole szukania znika razem z widokiem .md i nie wraca samo', async ({ page }) => {
    await page.keyboard.press('Control+f');
    await expect(page.locator('#mdFind')).toBeVisible();
    await page.click('#bv');
    await expect(page.locator('#mdFind')).toBeHidden();
    await page.click('#bt');
    await expect(page.locator('#mdBar')).toBeVisible();
    await expect(page.locator('#mdFind')).toBeHidden();
  });
});

test.describe('widok .md: miejsce paska', () => {
  const rect = (page, sel) => page.locator(sel).boundingBox();
  const apart = (a, b) =>
    a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

  for (const w of [1280, 760]) {
    test(`komputer ${w} px: pasek u góry między wyspami, bez nachodzenia; pole szukania pod nim`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      const bar = await rect(page, '#mdBar'),
        l = await rect(page, '#tl'),
        r = await rect(page, '#tr');
      expect(bar.y).toBeLessThan(20);
      expect(bar.x).toBeGreaterThanOrEqual(l.x + l.width);
      expect(bar.x + bar.width).toBeLessThanOrEqual(r.x);
      // wszystkie przyciski widać bez przewijania
      expect(await page.evaluate(() => $('mdBar').scrollWidth <= $('mdBar').clientWidth)).toBe(true);
      await page.keyboard.press('Control+f');
      const f = await rect(page, '#mdFind');
      for (const o of [bar, l, r]) expect(apart(f, o)).toBe(true);
      // pierwsza linia tekstu nie chowa się pod polem szukania
      const pad = await page.evaluate(() => parseFloat(getComputedStyle($('txt')).paddingTop));
      expect(pad).toBeGreaterThanOrEqual(f.y + f.height - (await rect(page, '#txt')).y);
    });
  }

  test('telefon 375 px: pasek na dole, tekst pod nim widać, ostatnia linia nad nim; bez paska stanu', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    const bar = await rect(page, '#mdBar'),
      txt = await rect(page, '#txt');
    // wyspa jak górne: 12 px od krawędzi ekranu (2026-12-03)
    expect(bar.y + bar.height).toBeCloseTo(740 - 12, 0);
    expect(bar.x).toBeCloseTo(12, 0);
    expect(bar.width).toBeCloseTo(375 - 24, 0);
    // tekst do dołu ekranu (jak mapa); wypełnienie pod tekstem sięga nad pasek z odstępem (2026-12-03)
    expect(txt.y + txt.height).toBeCloseTo(740, 0);
    const pad = await page.$eval('#txt', e => parseFloat(getComputedStyle(e).paddingBottom));
    expect(txt.y + txt.height - pad).toBeLessThanOrEqual(bar.y - 12 + 1);
    expect(await page.$eval('#mdHl', e => e.style.paddingBottom)).toBe(pad + 'px'); // warstwa pod tekstem równo
    await expect(page.locator('#st')).toBeHidden();
    // wszystkie przyciski telefonu mieszczą się bez przewijania
    expect(await page.evaluate(() => $('mdBar').scrollWidth <= $('mdBar').clientWidth)).toBe(true);
    // podpisy pod ikonami
    await expect(btn(page, 'del')).toContainText('Usuń');
    await page.keyboard.press('Control+f');
    const f = await rect(page, '#mdFind'),
      tl = await rect(page, '#tl');
    expect(f.y).toBeGreaterThanOrEqual(tl.y + tl.height);
    expect(f.x + f.width).toBeLessThanOrEqual(375);
  });
});

test.describe('widok .md na telefonie: przyciski', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
  });

  test('kolejność: Punkt, Zwiększ, Zmniejsz, W górę, W dół, Usuń, Cofnij; bez Wklej, „Widok”, „Więcej” i Szukaj', async ({
    page,
  }) => {
    const vis = await page.evaluate(() =>
      [...$('mdBar').querySelectorAll('button')]
        .filter(b => b.getBoundingClientRect().width > 0)
        .sort((a, b) => a.getBoundingClientRect().x - b.getBoundingClientRect().x)
        .map(b => b.textContent)
    );
    expect(vis).toEqual(['Punkt', 'Zwiększ', 'Zmniejsz', 'W górę', 'W dół', 'Usuń', 'Cofnij']);
    await expect(btn(page, 'paste')).toBeHidden();
    await expect(page.locator('#mdBar')).not.toContainText('Widok');
    await expect(page.locator('#mdBar')).not.toContainText('Więcej');
    await expect(btn(page, 'find')).toBeHidden();
  });

  test('Cofnij na pasku: szare bez zmian, po zmianie cofa ją, fokus zostaje w tekście', async ({ page }) => {
    await expect(btn(page, 'undo')).toBeDisabled();
    const before = await page.inputValue('#txt');
    await setMd(page, '# R\n\n- a|\n');
    await expect(btn(page, 'undo')).toBeEnabled();
    await btn(page, 'undo').click();
    await expect.poll(() => page.inputValue('#txt')).toBe(before);
    await expect(btn(page, 'undo')).toBeDisabled();
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('txt');
  });
});

/* klawiatura telefonu: widoczny obszar maleje (visualViewport) albo całe okno (interactive-widget=resizes-content) */
test.describe('telefon: dolny pasek nad klawiaturą', () => {
  const KB = 812 - 330,
    GAP = 12; /* pasek – wyspa 12 px nad dolną krawędzią widocznego obszaru (2026-12-03, wcześniej 6) */
  test.beforeEach(async ({ page }) => {
    // udawany visualViewport – przeglądarka bez resizes-content (np. Safari): klawiatura zmniejsza tylko widoczny obszar
    await page.addInitScript(() => {
      const v = Object.assign(new EventTarget(), { height: innerHeight, offsetTop: 0, scale: 1 });
      Object.defineProperty(window, 'visualViewport', { get: () => v, configurable: true });
    });
    await page.setViewportSize({ width: 375, height: 812 });
    await open(page); // wspólny beforeEach otworzył stronę przed podmianą visualViewport
    await page.evaluate(() => tv || toggleText()); // przełącznik widoku na telefonie jest gdzie indziej niż #bt
    await expect(page.locator('#txt')).toBeVisible();
  });
  /** klawiatura zasłania `h` px od dołu */
  const kb = (page, h) =>
    page.evaluate(h => {
      Object.assign(visualViewport, { height: innerHeight - h });
      visualViewport.dispatchEvent(new Event('resize'));
    }, h);
  const bottom = async (page, sel) => {
    const r = await page.locator(sel).boundingBox();
    return r.y + r.height;
  };

  test('widok .md: #mdBar 12 px nad dolną krawędzią widocznego obszaru, tekst nad paskiem', async ({ page }) => {
    await kb(page, KB);
    expect(await bottom(page, '#mdBar')).toBeCloseTo(812 - KB - GAP, 0);
    // tekst kończy się nad klawiaturą; jego wypełnienie sięga nad pasek
    expect(await bottom(page, '#txt')).toBeCloseTo(812 - KB, 0);
    const pad = await page.$eval('#txt', e => parseFloat(getComputedStyle(e).paddingBottom));
    expect((await bottom(page, '#txt')) - pad).toBeLessThanOrEqual((await page.locator('#mdBar').boundingBox()).y);
    await kb(page, 0);
    expect(await bottom(page, '#mdBar')).toBeCloseTo(812 - GAP, 0);
  });

  test('mapa: #pbar zostaje na dole ekranu pod klawiaturą (2026-12-03), mapa kończy się nad klawiaturą', async ({
    page,
  }) => {
    await page.keyboard.press('Escape'); // z widoku .md do mapy
    await expect(page.locator('#pbar')).toBeVisible();
    await kb(page, KB);
    expect(await bottom(page, '#pbar')).toBeCloseTo(812 - GAP, 0);
    expect(await bottom(page, '#sv')).toBeLessThanOrEqual(812 - KB + 1);
  });

  test('powiększenie palcami (scale > 1) to nie klawiatura – pasek zostaje na dole', async ({ page }) => {
    await page.evaluate(() => {
      Object.assign(visualViewport, { height: innerHeight / 2, scale: 2 });
      visualViewport.dispatchEvent(new Event('resize'));
    });
    expect(await bottom(page, '#mdBar')).toBeCloseTo(812 - GAP, 0);
  });

  test('przeglądarka z resizes-content: okno maleje – paski dalej na dole okna', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 400 });
    await page.evaluate(() => visualViewport.dispatchEvent(new Event('resize')));
    expect(await bottom(page, '#mdBar')).toBeCloseTo(400 - GAP, 0);
    await page.keyboard.press('Escape');
    /* okno zmalało przy pisaniu w #txt = klawiatura: pasek mapy zostaje na dole ekranu, pod nią (2026-12-03) */
    expect(await bottom(page, '#pbar')).toBeCloseTo(812 - GAP, 0);
  });

  test('meta viewport: interactive-widget=resizes-content', async ({ page }) => {
    expect(await page.locator('meta[name="viewport"]').getAttribute('content')).toContain(
      'interactive-widget=resizes-content'
    );
  });
});

test.describe('czytelność (decyzja 2026-11-30, krok 1)', () => {
  test('komentarze <!--…--> wyszarzone, zwykły tekst nie; warstwa nadąża za pisaniem', async ({ page }) => {
    await setMd(page, '# R\n<!--layout:down-->\n\n- a <!--id:k1--> <!--rel:k2-->\n- \\<!--tekst-->\n- c|\n');
    const cm = page.locator('#mdHl .cm');
    await expect(cm).toHaveText(['<!--layout:down-->', '<!--id:k1-->', '<!--rel:k2-->']); // `\<!--` to tekst węzła
    const col = loc => loc.evaluate(e => getComputedStyle(e).color);
    expect(await col(cm.first())).not.toBe(await col(page.locator('#mdHl')));
    // tekst rysuje warstwa pod polem, pole ma przezroczyste litery i widoczny kursor
    expect(await col(page.locator('#txt'))).toBe('rgba(0, 0, 0, 0)');
    await expect(page.locator('#mdHl')).toBeVisible();
    // komentarz w tym samym miejscu co w polu: druga linia
    const b = await cm.first().boundingBox(),
      lh = await page.evaluate(() => parseFloat(getComputedStyle($('txt')).lineHeight) || 17),
      top = await page.evaluate(
        () => $('txt').getBoundingClientRect().top + parseFloat(getComputedStyle($('txt')).paddingTop)
      );
    expect(Math.abs(b.y - (top + lh))).toBeLessThan(lh / 2);
    await page.keyboard.type(' <!--c-->');
    await expect(cm).toHaveCount(4);
    await page.click('[data-md="del"]'); // czynność paska (execCommand) też odświeża warstwę
    await expect(cm).toHaveCount(3);
  });
});

test.describe('widok .md: Cofnij i Ponów na górnym pasku', () => {
  test('Ponów szare, gdy nie ma czego ponowić: po cofnięciu włączone, po ponowieniu i nowej zmianie znów szare', async ({
    page,
  }) => {
    const br = page.locator('#br');
    await expect(br).toBeDisabled(); /* zaraz po wejściu w widok .md */
    await setMd(page, T + '|');
    await expect(br).toBeDisabled();
    await page.keyboard.insertText('x');
    await page.keyboard.insertText('y');
    await expect(br).toBeDisabled();
    await page.click('#bu');
    await page.click('#bu');
    await expect(br).toBeEnabled();
    await page.click('#br');
    await expect(br).toBeEnabled(); /* zostało jeszcze jedno */
    await page.click('#br');
    await expect(br).toBeDisabled();
    expect(await page.inputValue('#txt')).toBe(T + 'xy');
    /* Ctrl+Z / Ctrl+Shift+Z z klawiatury liczą się tak samo */
    await page.keyboard.press('Control+z');
    await expect(br).toBeEnabled();
    await page.keyboard.press('Control+Shift+z');
    await expect(br).toBeDisabled();
    /* nowa zmiana po cofnięciu (wpis albo czynność paska) kasuje ponawianie */
    await page.click('#bu');
    await expect(br).toBeEnabled();
    await page.keyboard.insertText('z');
    await expect(br).toBeDisabled();
    await page.click('#bu');
    await expect(br).toBeEnabled();
    await btn(page, 'del').click();
    await expect(br).toBeDisabled();
    /* powrót do mapy i ponowne wejście – od zera */
    await page.click('#bu');
    await expect(br).toBeEnabled();
    await page.evaluate(() => ($('txt').value = tvOrig)); /* bez pytania o utratę zmian */
    await page.click('#bv');
    await expect(page.locator('#txt')).toBeHidden();
    await page.click('#bt');
    await expect(br).toBeDisabled();
  });

  test('Cofnij szare, gdy w tekście nie ma czego cofnąć: po zmianie włączone, po cofnięciu do początku znów szare', async ({
    page,
  }) => {
    const bu = page.locator('#bu');
    await expect(bu).toBeDisabled(); /* zaraz po wejściu w widok .md */
    await page.evaluate(() => $('txt').setSelectionRange(0, 0));
    await page.keyboard.insertText('x');
    await expect(bu).toBeEnabled();
    await page.keyboard.insertText('y');
    await page.click('#bu');
    await expect(bu).toBeEnabled(); /* zostało „x” */
    await page.click('#bu');
    expect(await page.inputValue('#txt')).toBe(await page.evaluate(() => tvOrig));
    await expect(bu).toBeDisabled();
    /* ponowienie to znów zmiana do cofnięcia */
    await page.click('#br');
    await expect(bu).toBeEnabled();
    await page.keyboard.press('Control+z');
    await expect(bu).toBeDisabled();
    /* pisanie znak po znaku (Chromium – krok na znak, Firefox łączy w jeden): włączone, dopóki tekst nie wróci
       do tego z otwarcia; potem szare */
    await page.keyboard.type('abc');
    const orig = await page.evaluate(() => tvOrig);
    for (let i = 0; i < 3 && (await page.inputValue('#txt')) !== orig; i++) {
      await expect(bu).toBeEnabled();
      await page.keyboard.press('Control+z');
    }
    expect(await page.inputValue('#txt')).toBe(orig);
    await expect(bu).toBeDisabled();
    /* tekst z otwarcia po cofnięciu = koniec historii, nawet gdy licznik naliczył więcej kroków
       (przeglądarka na telefonie łączy pisanie w jeden krok) */
    await page.keyboard.insertText('q');
    await page.evaluate(() => (mdUndoN = 5));
    await page.keyboard.press('Control+z');
    await expect(bu).toBeDisabled();
    /* czynność paska też włącza */
    await btn(page, 'del').click();
    await expect(bu).toBeEnabled();
    /* powrót do mapy i ponowne wejście – od zera */
    await page.evaluate(() => ($('txt').value = tvOrig)); /* bez pytania o utratę zmian */
    await page.click('#bv');
    await expect(page.locator('#txt')).toBeHidden();
    await page.click('#bt');
    await expect(bu).toBeDisabled();
  });

  test('przyciski cofają i ponawiają wpisany tekst, fokus zostaje w polu', async ({ page }) => {
    await setMd(page, T + '|');
    const map = await page.evaluate(() => serialize(root));
    await expect(page.locator('#bu')).toBeEnabled();
    await page.keyboard.insertText('xyz'); /* jeden krok historii (pisanie znak po znaku Chromium cofa po znaku) */
    expect(await page.inputValue('#txt')).toBe(T + 'xyz');
    await page.click('#bu');
    expect(await page.inputValue('#txt')).toBe(T);
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('txt');
    await page.click('#br');
    expect(await page.inputValue('#txt')).toBe(T + 'xyz');
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('txt');
    /* mapa nietknięta – przyciski nie poszły do undo/redo mapy */
    expect(await page.evaluate(() => serialize(root))).toBe(map);
  });

  test('cofają i ponawiają czynność paska (usuń linię)', async ({ page }) => {
    await setMd(page, '# R\n\n- a\n  - |b\n- c\n');
    await btn(page, 'del').click();
    expect(await state(page)).toBe('# R\n\n- a\n|- c\n');
    await page.click('#bu');
    expect(await page.inputValue('#txt')).toBe('# R\n\n- a\n  - b\n- c\n');
    await page.click('#br');
    expect(await page.inputValue('#txt')).toBe('# R\n\n- a\n- c\n');
  });

  test('po powrocie do mapy przyciski cofają mapę', async ({ page }) => {
    await page.click('#bv');
    await expect(page.locator('#txt')).toBeHidden();
    const before = await page.evaluate(() => serialize(root));
    await page.keyboard.press('Tab'); /* nowe dziecko */
    await page.keyboard.type('nowy');
    await page.keyboard.press('Enter');
    const after = await page.evaluate(() => serialize(root));
    expect(after).not.toBe(before);
    await page.click('#bu');
    expect(await page.evaluate(() => serialize(root))).toBe(before);
    await page.click('#br');
    expect(await page.evaluate(() => serialize(root))).toBe(after);
  });
});

test.describe('eksport .md bez znaczników (decyzja 2026-12-01; zastępuje podgląd do czytania)', () => {
  const md =
    '# R\n<!--layout:down-->\n<!--style:{"fs":16}-->\n\n- a <!--id:k1--> <!--rel:k2-->\n  - a1\n- \\<!--tekst-->\n- c <!--c--> <!--id:k2-->\n  - c1\n';
  test('menu ☰ → „Eksportuj .md bez znaczników”: lista bez <!--…-->, tekst i wcięcia te same', async ({ page }) => {
    await page.evaluate(m => load(m), md);
    await page.click('#bv').catch(() => {}); // z widoku .md z beforeEach wracamy do mapy
    await page.click('#bm');
    const [d] = await Promise.all([page.waitForEvent('download'), act(page, 'mdx').click()]);
    expect(d.suggestedFilename()).toBe('mapa.md');
    const out = require('fs').readFileSync(await d.path(), 'utf8');
    expect(out).toBe('# R\n\n- a\n  - a1\n- \\<!--tekst-->\n- c\n  - c1\n');
    expect(await page.evaluate(() => serialize(root))).toContain('<!--id:k1-->'); // sam plik bez zmian
  });

  test('widok .md nie ma już przycisku podglądu; :export md bierze tekst z pola', async ({ page }) => {
    await expect(page.locator('#bmc')).toHaveCount(0);
    await setMd(page, '# Nowy <!--id:k9-->\n\n- x|\n');
    const [d] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => exec('export md'))]);
    expect(d.suggestedFilename()).toBe('mapa.md');
    expect(require('fs').readFileSync(await d.path(), 'utf8')).toBe('# Nowy\n\n- x\n');
  });
});

test.describe('widok .md na dotyku: zaznaczenie słowa pod palcem', () => {
  test.use({ hasTouch: true }); // szerokość komputera – przełącznik #bt z beforeEach widoczny

  /** środek słowa w widocznej warstwie tekstu (#mdHl) */
  const wordBox = (page, w) =>
    page.evaluate(w => {
      const d = $('mdHl'),
        it = document.createTreeWalker(d, NodeFilter.SHOW_TEXT);
      for (let n; (n = /** @type {Text} */ (it.nextNode()));) {
        const i = n.data.indexOf(w);
        if (i < 0) continue;
        const r = document.createRange();
        r.setStart(n, i);
        r.setEnd(n, i + w.length);
        const b = r.getBoundingClientRect();
        return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      }
      return null;
    }, w);
  const selText = page =>
    page.evaluate(() => {
      const t = $('txt');
      return t.value.slice(t.selectionStart, t.selectionEnd);
    });
  const TXT = '# R\n\n- alfa beta gamma delta\n- zażółć gęślą jaźń\n';

  test('słowo przy pozycji: litery z polskimi znakami i cyfry; kursor za słowem; bez słowa – null', async ({
    page,
  }) => {
    const r = await page.evaluate(() => {
      const v = 'alfa beta  gęślą9 x';
      return [6, 5, 9, 10, 13, 0, 18, 19].map(p => mdWordAt(v, p)).concat([mdWordAt('a  b', 2), mdWordAt('', 0)]);
    });
    expect(r).toEqual([[5, 9], [5, 9], [5, 9], null, [11, 17], [0, 4], [18, 19], [18, 19], null, null]);
  });

  test('podwójne stuknięcie zaznacza słowo pod palcem, nie ostatnie w linii', async ({ page, browserName }) => {
    // Firefox z dotykiem: drugie stuknięcie w miejsce kursora zabiera jego uchwyt (AccessibleCaret) – strona go nie dostaje
    test.skip(browserName !== 'chromium', 'drugie stuknięcie nie dociera do strony w Firefoksie');
    await page.fill('#txt', TXT);
    for (const w of ['beta', 'gęślą']) {
      await page.evaluate(() => $('txt').setSelectionRange(0, 0));
      const b = await wordBox(page, w);
      await page.touchscreen.tap(b.x, b.y);
      await page.touchscreen.tap(b.x, b.y);
      await expect.poll(() => selText(page)).toBe(w);
    }
  });

  test('przytrzymanie palcem zaznacza słowo pod palcem; przesunięcie palca (przewijanie) – nie', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'dotyk z przytrzymaniem przez CDP – tylko Chromium');
    await page.fill('#txt', TXT);
    await page.evaluate(() => $('txt').setSelectionRange(0, 0));
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const b = await wordBox(page, 'gamma');
    await touch('touchStart', b.x, b.y);
    await page.waitForTimeout(800);
    await touch('touchEnd');
    await expect.poll(() => selText(page)).toBe('gamma');
    // palec przesunięty po przyłożeniu – bez zaznaczania
    await page.evaluate(() => $('txt').setSelectionRange(0, 0));
    const c = await wordBox(page, 'alfa');
    await touch('touchStart', c.x, c.y);
    await touch('touchMove', c.x, c.y + 40);
    await page.waitForTimeout(800);
    await touch('touchEnd');
    expect(await selText(page)).not.toBe('alfa');
  });
});
