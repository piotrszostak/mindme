// Widok .md (3.3 krok 5): pasek edycji linii – usuń, przenieś, wcięcie, wysunięcie, wklej, nowy punkt, szukaj.
// Stan pola zapisujemy w tekście: `|` – kursor, `«…»` – zaznaczenie.
const { test, expect } = require('@playwright/test');
const { open } = require('./helpers');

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
      'Wcięcie',
      'Wysunięcie',
      'Wklej',
      'Nowy punkt listy',
      'Szukaj w tekście',
    ];
    await expect(bar.locator('button:visible')).toHaveCount(names.length);
    await expect(bar.locator('button[data-md]')).toHaveCount(names.length);
    for (const [i, b] of (await bar.locator('button[data-md]').all()).entries()) {
      await expect(b).toHaveAttribute('aria-label', names[i]);
      expect(await b.getAttribute('data-tip')).toMatch(new RegExp(`^${names[i]} \\(.+\\)$`));
      await expect(b.locator('svg.ic')).toHaveCount(1);
    }
    expect(await page.evaluate(() => MDA.map(a => a.t))).toEqual(names);
    await page.keyboard.press('Escape'); // pisanie → tryb vim (mdvim.js)
    await page.keyboard.press('Escape'); // tryb vim → mapa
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
    await both(page, '# R\n- a\n- |c', 'Control+Shift+K', 'del', '# R\n|- a');
    await both(page, '# |R', 'Control+Shift+K', 'del', '|');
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

  test('wcięcie i wysunięcie (Tab / Shift+Tab) o 2 spacje', async ({ page }) => {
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

  test('nowy punkt listy: przycisk – pod bieżącą linią z jej wcięciem', async ({ page }) => {
    await setMd(page, '# R\n\n- a\n  - |b\n- c\n');
    await btn(page, 'item').click();
    expect(await state(page)).toBe('# R\n\n- a\n  - b\n  - |\n- c\n');
    await setMd(page, '# |R\n');
    await btn(page, 'item').click();
    expect(await state(page)).toBe('# R\n- |\n');
  });

  test('nowy punkt listy: wcięcie, zaznaczenie, dalszy ciąg tekstu, znaczniki, pusta linia, akapit', async ({
    page,
  }) => {
    const item = async (from, to) => {
      await setMd(page, from);
      await btn(page, 'item').click();
      expect(await state(page), JSON.stringify(from)).toBe(to);
    };
    // wcięty punkt – nowy w tym samym wcięciu i z tym samym znakiem listy
    await item('# R\n\n- a\n    - |Szczegół\n- c\n', '# R\n\n- a\n    - Szczegół\n    - |\n- c\n');
    await item('  * |x\n', '  * x\n  * |\n');
    // kilka linii zaznaczonych – pod ostatnią, z jej wcięciem
    await item('# R\n\n«- a\n    - b»\n- c\n', '# R\n\n- a\n    - b\n    - |\n- c\n');
    // dalszy ciąg tekstu punktu (wcięta linia bez myślnika) – nowy punkt obok jego punktu, pod całym tekstem
    await item(
      '- a\n    - b\n      dalej|\n      jeszcze\n- c\n',
      '- a\n    - b\n      dalej\n      jeszcze\n    - |\n- c\n'
    );
    await item('- |a\n  druga linia\n- c\n', '- a\n  druga linia\n- |\n- c\n');
    // znaczniki na końcu linii (identyfikator, zwinięcie) nie przechodzą na nowy punkt
    await item('- a <!--id:k3--> <!--c-->|\n  - b\n', '- a <!--id:k3--> <!--c-->\n- |\n  - b\n');
    // pusta linia, akapit i wcięty tekst po pustej linii – punkt na poziomie głównym
    await item('# R\n|\n- a\n', '# R\n\n- |\n- a\n');
    await item('# R\n\nAkapit|\n', '# R\n\nAkapit\n- |\n');
    await item('- a\n\n  tekst|\n', '- a\n\n  tekst\n- |\n');
    // Ctrl+Z cofa wstawiony punkt
    await page.keyboard.press('Control+z');
    expect(await page.inputValue('#txt')).toBe('- a\n\n  tekst\n');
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
    await btn(page, 'item').click();
    expect(await page.inputValue('#txt')).toBe('# R\n\n- a\n- \n- c\n');
    const steps = [
      '# R\n\n- a\n- c\n',
      '# R\n\n  - b\n- a\n- c\n',
      '# R\n\n- b\n- a\n- c\n',
      '# R\n\n- a\n- b\n- c\n',
      T,
    ];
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
    await page.keyboard.press('Escape'); // tryb vim → mapa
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

  test('telefon 375 px: pasek na dole, tekst nad nim, bez paska stanu', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    const bar = await rect(page, '#mdBar'),
      txt = await rect(page, '#txt');
    // wyspa jak górne: 6 px od krawędzi ekranu
    expect(bar.y + bar.height).toBeCloseTo(740 - 6, 0);
    expect(bar.x).toBeCloseTo(6, 0);
    expect(bar.width).toBeCloseTo(375 - 12, 0);
    expect(txt.y + txt.height).toBeLessThanOrEqual(bar.y + 1);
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

  test('kolejność: Punkt, Wcięcie, Wysuń, W górę, W dół, Usuń, Wklej; bez „Widok”, „Więcej” i Szukaj (lupa u góry)', async ({
    page,
  }) => {
    const vis = await page.evaluate(() =>
      [...$('mdBar').querySelectorAll('button')]
        .filter(b => b.getBoundingClientRect().width > 0)
        .sort((a, b) => a.getBoundingClientRect().x - b.getBoundingClientRect().x)
        .map(b => b.textContent)
    );
    expect(vis).toEqual(['Punkt', 'Wcięcie', 'Wysuń', 'W górę', 'W dół', 'Usuń', 'Wklej']);
    await expect(page.locator('#mdBar')).not.toContainText('Widok');
    await expect(page.locator('#mdBar')).not.toContainText('Więcej');
    await expect(btn(page, 'find')).toBeHidden();
  });

  test('Wklej na pasku: tekst ze schowka w miejscu kursora, fokus zostaje w tekście', async ({ page }) => {
    await setMd(page, '# R\n\n- a|\n');
    await page.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { readText: () => Promise.resolve('X') },
      })
    );
    await btn(page, 'paste').click();
    await expect.poll(() => state(page)).toBe('# R\n\n- aX|\n');
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('txt');
  });
});

/* klawiatura telefonu: widoczny obszar maleje (visualViewport) albo całe okno (interactive-widget=resizes-content) */
test.describe('telefon: dolny pasek nad klawiaturą', () => {
  const KB = 812 - 330,
    GAP = 6; /* pasek – wyspa 6 px nad dolną krawędzią widocznego obszaru */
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

  test('widok .md: #mdBar 6 px nad dolną krawędzią widocznego obszaru, tekst nad paskiem', async ({ page }) => {
    await kb(page, KB);
    expect(await bottom(page, '#mdBar')).toBeCloseTo(812 - KB - GAP, 0);
    expect(await bottom(page, '#txt')).toBeLessThanOrEqual((await page.locator('#mdBar').boundingBox()).y + 1);
    await kb(page, 0);
    expect(await bottom(page, '#mdBar')).toBeCloseTo(812 - GAP, 0);
  });

  test('mapa: #pbar 6 px nad dolną krawędzią widocznego obszaru, mapa nad paskiem', async ({ page }) => {
    await page.keyboard.press('Escape'); // z widoku .md do mapy
    await expect(page.locator('#pbar')).toBeVisible();
    await kb(page, KB);
    expect(await bottom(page, '#pbar')).toBeCloseTo(812 - KB - GAP, 0);
    expect(await bottom(page, '#sv')).toBeLessThanOrEqual((await page.locator('#pbar').boundingBox()).y + 1);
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
    expect(await bottom(page, '#pbar')).toBeCloseTo(400 - GAP, 0);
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
  test('przyciski włączone; cofają i ponawiają wpisany tekst, fokus zostaje w polu', async ({ page }) => {
    await setMd(page, T + '|');
    const map = await page.evaluate(() => serialize(root));
    await expect(page.locator('#bu')).toBeEnabled();
    await expect(page.locator('#br')).toBeEnabled();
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

test.describe('podgląd do czytania (decyzja 2026-11-30)', () => {
  test('przycisk przy przełączniku: tekst bez znaczników, bez edycji; drugi klik wraca do edycji', async ({ page }) => {
    const md = '# R\n<!--layout:down-->\n\n- a <!--id:k1--> <!--rel:k2-->\n- \\<!--tekst-->\n- c <!--id:k2-->\n';
    await setMd(page, md + '|');
    const b = page.locator('#bmc'),
      hl = page.locator('#mdHl');
    await expect(b).toBeVisible();
    await b.click();
    await expect(b).toHaveAttribute('aria-pressed', 'true');
    expect(await hl.evaluate(e => e.textContent)).toBe('# R\n\n- a\n- \\<!--tekst-->\n- c\n\n');
    await expect(page.locator('#txt')).toBeHidden();
    for (const id of ['del', 'indent', 'find']) await expect(page.locator(`[data-md="${id}"]`)).toBeDisabled();
    for (const id of ['bu', 'br', 'srBtn']) await expect(page.locator('#' + id)).toBeDisabled();
    await page.evaluate(() => (mdDo('del'), mdHistory('undo'))); // czynności i cofanie nic nie zmieniają
    expect(await page.evaluate(() => $('txt').value)).toBe(md);
    await b.click();
    await expect(b).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#txt')).toBeVisible();
    await expect(page.locator('#mdHl .cm')).toHaveCount(4);
    await expect(page.locator('[data-md="del"]')).toBeEnabled();
    await expect(page.locator('#bu')).toBeEnabled();
  });

  test('wyjście do mapy kończy podgląd; na mapie przycisku nie ma', async ({ page }) => {
    await page.click('#bmc');
    await page.click('#bv');
    await expect(page.locator('#bmc')).toBeHidden();
    await page.click('#bt');
    await expect(page.locator('#bmc')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#txt')).toBeVisible();
  });
});
