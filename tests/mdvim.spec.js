// Tryb vim w edytorze .md (decyzja 2026-11-30): Esc z pisania → vim; do mapy :q albo przycisk „Mapa” (2026-12-03,
// drugi Esc już nie); ruch, edycja, szukanie, komendy „:”, zaznaczanie v / V, Tab / Shift+Tab – wcięcie. Stan pola zapisujemy w tekście: `|` – kursor (w vimie: przed znakiem pod blokiem).
const { test, expect } = require('@playwright/test');
const { open } = require('./helpers');

test.beforeEach(async ({ page }) => {
  await open(page);
  await page.click('#bt');
  await expect(page.locator('#txt')).toBeFocused();
});

/** tekst z `|` do pola (kursor tam), potem Esc → vim */
async function vim(page, marked) {
  await page.fill('#txt', marked.replace('|', ''));
  await page.evaluate(m => {
    const p = m.indexOf('|');
    $('txt').setSelectionRange(p + 1, p + 1); // Esc cofa kursor o znak
  }, marked);
  await page.keyboard.press('Escape');
}
/** tekst pola z `|` w miejscu kursora */
const state = page =>
  page.evaluate(() => {
    const t = $('txt');
    return t.value.slice(0, t.selectionStart) + '|' + t.value.slice(t.selectionStart);
  });
/** naciśnięcia po kolei; napis bez spacji – każdy znak osobno */
async function keys(page, ...ks) {
  for (const k of ks) {
    if (k.length > 1 && !/^(Escape|Enter|Tab|Backspace|Arrow\w+|\w+\+.+)$/.test(k))
      for (const ch of k) await page.keyboard.press(ch);
    else await page.keyboard.press(k);
  }
}
const mode = page => page.locator('#mode');

test.describe('tryby', () => {
  test('wejście w .md – pisanie; Esc → vim (kursor o znak w lewo, blok), litery nie piszą; drugi Esc zostaje w vimie, przycisk „Mapa” → mapa', async ({
    page,
  }) => {
    await expect(mode(page)).toHaveText('TEKST · INSERT');
    await expect(page.locator('#hint')).toContainText(':q');
    await vim(page, '# R\n\n- ab|c\n');
    await expect(mode(page)).toHaveText('TEKST · VIM');
    expect(await state(page)).toBe('# R\n\n- ab|c\n');
    await expect(page.locator('#mdHl .vc')).toHaveText('c');
    expect(await page.locator('#txt').evaluate(e => getComputedStyle(e).caretColor)).toBe('rgba(0, 0, 0, 0)');
    await keys(page, 'z', 'Enter');
    expect(await state(page)).toBe('# R\n\n- ab|c\n');
    await keys(page, 'Escape', 'Escape');
    await expect(page.locator('#txt')).toBeVisible();
    await expect(page.locator('#txt')).toBeFocused();
    await expect(mode(page)).toHaveText('TEKST · VIM');
    expect(await state(page)).toBe('# R\n\n- ab|c\n');
    await expect(page.locator('#hint')).toContainText(':q');
    await page.click('#bv');
    await expect(page.locator('#txt')).toBeHidden();
    await expect(mode(page)).toHaveText('NORMAL');
    await page.click('#bt');
    await expect(mode(page)).toHaveText('TEKST · INSERT'); // ponowne wejście – od pisania
  });

  test('kursor-blok na pustej linii i na początku linii; Esc na początku linii nie cofa', async ({ page }) => {
    await vim(page, '# R\n|\n');
    expect(await state(page)).toBe('# R\n|\n');
    await expect(page.locator('#mdHl .vc')).toHaveCount(1);
    await page.keyboard.press('i');
    await keys(page, 'x', 'Escape');
    expect(await state(page)).toBe('# R\n|x\n');
  });

  test('i a I A o O – pisanie w odpowiednim miejscu, napis INSERT, Esc wraca do vima', async ({ page }) => {
    const cases = [
      ['i', '  a|bc\n', '  aX|bc\n'],
      ['a', '  a|bc\n', '  abX|c\n'],
      ['I', '  ab|c\n', '  X|abc\n'],
      ['A', '  a|bc\n', '  abcX|\n'],
      ['o', 'a|b\nc\n', 'ab\nX|\nc\n'],
      ['O', 'ab\n|c\n', 'ab\nX|\nc\n'],
    ];
    for (const [k, from, to] of cases) {
      await page.evaluate(() => $('txt').focus());
      await page.keyboard.press('i'); // z poprzedniego przypadku jesteśmy w vimie
      await vim(page, from);
      await page.keyboard.press(k);
      await expect(mode(page)).toHaveText('TEKST · INSERT');
      await page.keyboard.type('X');
      await page.keyboard.press('Escape');
      await expect(mode(page)).toHaveText('TEKST · VIM');
      expect(await state(page), k).toBe(to.replace('X|', '|X'));
    }
  });

  test('klik myszą w vimie przesuwa blok, tryb zostaje', async ({ page }) => {
    await vim(page, '# Raz dwa|\n');
    const b = await page.locator('#mdHl').evaluate(d => {
      const r = document.createRange(),
        n = d.firstChild;
      r.setStart(n, 2);
      r.setEnd(n, 3);
      return r.getBoundingClientRect().toJSON();
    });
    await page.mouse.click(b.x + 2, b.y + b.height / 2);
    await expect(mode(page)).toHaveText('TEKST · VIM');
    expect(await state(page)).toBe('# |Raz dwa\n');
  });
});

test.describe('ruch', () => {
  const cases = [
    ['h', '- a|bc\n', '- |abc\n'],
    ['h', '- abc\n|xy\n', '- abc\n|xy\n'], // nie przechodzi do poprzedniej linii
    ['l', '- a|bc\n', '- ab|c\n'],
    ['l', '- ab|c\n', '- ab|c\n'], // nie za ostatni znak
    ['3l', '|abcdef\n', 'abc|def\n'],
    ['j', 'ab|cd\nxyz\n', 'abcd\nxy|z\n'],
    ['j', 'abc|d\nx\nlong\n', 'abcd\n|x\nlong\n'], // krótsza linia – ostatni znak
    ['jj', 'abc|d\nx\nlong\n', 'abcd\nx\nlon|g\n'], // kolumna zapamiętana
    ['k', 'abcd\nx|y\n', 'a|bcd\nxy\n'],
    ['2j', '|a\nb\nc\nd\n', 'a\nb\n|c\nd\n'],
    ['w', '|ab cd\n', 'ab |cd\n'],
    ['w', '|ab, cd\n', 'ab|, cd\n'], // znaki przestankowe to osobne słowo
    ['w', 'a|b\ncd\n', 'ab\n|cd\n'],
    ['w', 'a|b\n\ncd\n', 'ab\n|\ncd\n'], // pusta linia to słowo
    ['2w', '|zółw ma łąkę\n', 'zółw ma |łąkę\n'], // polskie litery w słowie
    ['b', 'ab c|d\n', 'ab |cd\n'],
    ['b', 'ab |cd\n', '|ab cd\n'],
    ['b', 'ab\n|cd\n', '|ab\ncd\n'],
    ['e', '|ab cd\n', 'a|b cd\n'],
    ['e', 'a|b cd\n', 'ab c|d\n'],
    ['0', '  ab|c\n', '|  abc\n'],
    ['^', '  ab|c\n', '  |abc\n'],
    ['$', '|abc\nde\n', 'ab|c\nde\n'],
    ['2$', '|abc\nde\n', 'abc\nd|e\n'],
    ['G', '|a\nb\n  c\n', 'a\nb\n  |c\n'],
    ['2G', '|a\n  b\nc\n', 'a\n  |b\nc\n'],
    ['gg', 'a\nb\nc|c\n', '|a\nb\ncc\n'],
    ['3gg', '|a\nb\n c\n', 'a\nb\n |c\n'],
    ['Backspace', 'a|b\n', '|ab\n'],
  ];
  for (const [k, from, to] of cases)
    test(`${k}: ${JSON.stringify(from)}`, async ({ page }) => {
      await vim(page, from);
      await keys(page, k);
      expect(await state(page)).toBe(to);
      await expect(mode(page)).toHaveText('TEKST · VIM');
    });

  test('blok jedzie za kursorem; strzałki też ruszają blokiem', async ({ page }) => {
    await vim(page, '|ab\ncd\n');
    await keys(page, 'l');
    await expect(page.locator('#mdHl .vc')).toHaveText('b');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator('#mdHl .vc')).toHaveText('d');
  });
});

test.describe('edycja', () => {
  const cases = [
    ['x', 'a|bc\n', 'a|c\n'],
    ['x', 'ab|c\n', 'a|b\n'], // ostatni znak – kursor cofa się
    ['3x', 'a|bcdef\n', 'a|ef\n'],
    ['9x', 'a|bc\nd\n', '|a\nd\n'], // nie dalej niż do końca linii
    ['dd', 'a\nb|b\nc\n', 'a\n|c\n'],
    ['dd', 'a\n  b\nc|c\n', 'a\n  |b\n'], // ostatnia linia
    ['2dd', '|a\nb\nc\n', '|c\n'],
    ['dw', 'a|b cd\n', 'a|cd\n'],
    ['dw', 'ab |cd\nef\n', 'ab| \nef\n'], // ostatnie słowo linii – bez łączenia linii
    ['d2w', '|ab cd ef\n', '|ef\n'],
    ['de', '|ab cd\n', '| cd\n'],
    ['db', 'ab c|d\n', 'ab |d\n'],
    ['d$', 'a|bc\nd\n', '|a\nd\n'],
    ['d0', 'ab|c\n', '|c\n'],
    ['dj', 'a\n|b\nc\nd\n', 'a\n|d\n'],
    ['dG', 'a\n|b\nc\n', '|a\n'],
    ['dgg', 'a\nb\n|c\nd\n', '|d\n'],
    ['ddp', '|a\nb\nc\n', 'b\n|a\nc\n'],
    ['ddP', 'a\n|b\nc\n', 'a\n|b\nc\n'],
    ['yyp', '  |a\nb\n', '  a\n  |a\nb\n'],
    ['yy2P', 'a\n|b\n', 'a\n|b\nb\nb\n'],
    ['ywP', '|ab cd\n', 'ab| ab cd\n'],
    ['xp', '|ab\n', 'b|a\n'],
    ['ywp', '|ab\n', 'aa|bb\n'],
    ['y$', 'a|bc\n', 'a|bc\n'],
    ['dwu', 'a|b cd\n', 'a|b cd\n'],
  ];
  for (const [k, from, to] of cases)
    test(`${k}: ${JSON.stringify(from)}`, async ({ page }) => {
      await vim(page, from);
      await keys(page, k);
      expect(await state(page)).toBe(to);
      await expect(mode(page)).toHaveText('TEKST · VIM');
    });

  test('cw, cc, c$ – zmiana: tekst znika, pisanie w jego miejscu', async ({ page }) => {
    for (const [k, from, to] of [
      ['cw', 'a|b cd\n', 'aX| cd\n'], // cw jak ce
      ['cc', 'a\nb|b\nc\n', 'a\nX|\nc\n'],
      ['c$', 'a|bc\n', 'aX|\n'],
    ]) {
      await page.evaluate(() => $('txt').focus());
      await page.keyboard.press('i');
      await vim(page, from);
      await keys(page, k);
      await expect(mode(page)).toHaveText('TEKST · INSERT');
      await page.keyboard.type('X');
      expect(await state(page), k).toBe(to);
      await page.keyboard.press('Escape');
    }
  });

  test('u cofa, Ctrl+R ponawia (bez przeładowania strony); 2u – dwa kroki', async ({ page }) => {
    await vim(page, '|a\nb\nc\n');
    await keys(page, 'dd', 'dd');
    expect(await state(page)).toBe('|c\n');
    await keys(page, '2u');
    expect(await page.inputValue('#txt')).toBe('a\nb\nc\n');
    await page.evaluate(() => (window.__alive = 1));
    await page.keyboard.press('Control+r');
    expect(await page.evaluate(() => window.__alive)).toBe(1);
    expect(await page.inputValue('#txt')).toBe('b\nc\n');
    await expect(mode(page)).toHaveText('TEKST · VIM');
  });

  test('Esc przerywa rozpoczęty operator (d, potem Esc, potem w – tylko ruch)', async ({ page }) => {
    await vim(page, '|ab cd\n');
    await keys(page, 'd', 'Escape', 'w');
    expect(await state(page)).toBe('ab |cd\n');
    await expect(page.locator('#txt')).toBeVisible();
    await keys(page, '3', 'Escape', 'Escape', 'l'); // licznik skasowany, drugi Esc nie wychodzi do mapy
    expect(await state(page)).toBe('ab c|d\n');
    await expect(page.locator('#txt')).toBeVisible();
  });
});

test.describe('szukanie i komendy „:”', () => {
  test('/ szuka od kursora w dół, Enter przyjmuje trafienie (tryb vim zostaje); n / N dalej, z zawijaniem', async ({
    page,
  }) => {
    await vim(page, '|ab\ncd ab\nab\n');
    await page.keyboard.press('/');
    await expect(page.locator('#mdQ')).toBeFocused();
    await expect(page.locator('#mdQ')).toHaveValue('');
    await page.keyboard.type('ab');
    await page.keyboard.press('Enter');
    await expect(page.locator('#mdFind')).toBeHidden();
    await expect(page.locator('#txt')).toBeFocused();
    await expect(mode(page)).toHaveText('TEKST · VIM');
    expect(await state(page)).toBe('ab\ncd |ab\nab\n'); // następne, nie to pod kursorem
    await keys(page, 'n');
    expect(await state(page)).toBe('ab\ncd ab\n|ab\n');
    await keys(page, 'n'); // za ostatnim – od początku
    expect(await state(page)).toBe('|ab\ncd ab\nab\n');
    await keys(page, 'N');
    expect(await state(page)).toBe('ab\ncd ab\n|ab\n');
    await keys(page, '2N');
    expect(await state(page)).toBe('|ab\ncd ab\nab\n');
    await keys(page, 'dw', 'n'); // ostatnie szukanie zostaje
    expect(await state(page)).toBe('\ncd |ab\nab\n');
  });

  test('/ i Esc – kursor wraca na miejsce; n bez szukania – komunikat', async ({ page }) => {
    await vim(page, 'a|b\ncd\n');
    await keys(page, 'n');
    await expect(page.locator('#info')).toContainText('/');
    await page.keyboard.press('/');
    await page.keyboard.type('cd');
    await page.keyboard.press('Escape');
    await expect(page.locator('#mdFind')).toBeHidden();
    expect(await state(page)).toBe('a|b\ncd\n');
    await expect(mode(page)).toHaveText('TEKST · VIM');
  });

  test(':w zapisuje i zostaje w vimie; :q wraca do mapy; :wq i :x – mapa i zapis; nieznana – komunikat', async ({
    page,
  }) => {
    await page.evaluate(() => {
      window.__saved = 0;
      window.save = async () => {
        window.__saved++;
      };
    });
    await vim(page, '# R\n\n- a|\n');
    await page.keyboard.press(':');
    await expect(page.locator('#mdQ')).toHaveValue(':');
    await page.keyboard.type('w');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => window.__saved)).toBe(1);
    await expect(page.locator('#mdFind')).toBeHidden();
    await expect(page.locator('#txt')).toBeFocused();
    await expect(mode(page)).toHaveText('TEKST · VIM');
    await page.keyboard.press(':');
    await page.keyboard.type('zz');
    await page.keyboard.press('Enter');
    await expect(page.locator('#info')).toContainText('nieznana komenda: zz');
    await page.keyboard.press(':');
    await page.keyboard.type('q');
    await page.keyboard.press('Enter');
    await expect(page.locator('#txt')).toBeHidden();
    expect(await page.evaluate(() => window.__saved)).toBe(1);
    for (const c of ['wq', 'x']) {
      await page.click('#bt');
      await page.keyboard.press('Escape');
      await page.keyboard.press(':');
      await page.keyboard.type(c);
      await page.keyboard.press('Enter');
      await expect(page.locator('#txt')).toBeHidden();
    }
    expect(await page.evaluate(() => window.__saved)).toBe(3);
  });

  test(':wq z liniami, których mapa nie pokaże – „Wróć do tekstu” nie zapisuje i zostawia vim', async ({ page }) => {
    await page.evaluate(() => {
      window.__saved = 0;
      window.save = async () => {
        window.__saved++;
      };
    });
    await vim(page, '# T\n\nAkapit.|\n');
    await page.keyboard.press(':');
    await page.keyboard.type('wq');
    await page.keyboard.press('Enter');
    await expect(page.locator('dialog[open]')).toContainText('Linie, których mapa nie pokaże');
    await page.keyboard.press('Enter'); // Wróć do tekstu
    await expect(page.locator('#txt')).toBeVisible();
    expect(await page.evaluate(() => window.__saved)).toBe(0);
    await expect(mode(page)).toHaveText('TEKST · VIM');
  });
});

test.describe('zaznaczanie v / V', () => {
  /** zaznaczenie pola jako «…» */
  const sel = page =>
    page.evaluate(() => {
      const t = $('txt'),
        v = t.value;
      return (
        v.slice(0, t.selectionStart) + '«' + v.slice(t.selectionStart, t.selectionEnd) + '»' + v.slice(t.selectionEnd)
      );
    });

  test('v + ruch zaznacza znaki (VISUAL, blok na końcu), Esc – vim na końcu zaznaczenia', async ({ page }) => {
    await vim(page, 'a|bcd\n');
    await keys(page, 'v', 'll');
    await expect(mode(page)).toHaveText('TEKST · VISUAL');
    expect(await sel(page)).toBe('a«bcd»\n');
    await expect(page.locator('#mdHl .vc')).toHaveText('d');
    await keys(page, 'h', 'h', 'h'); // przez kotwicę na drugą stronę
    expect(await sel(page)).toBe('«ab»cd\n');
    await page.keyboard.press('Escape');
    await expect(mode(page)).toHaveText('TEKST · VIM');
    expect(await state(page)).toBe('|abcd\n');
  });

  test('V + j zaznacza całe linie; v w trybie V przełącza na znaki, drugi v kończy', async ({ page }) => {
    await vim(page, 'ab\nc|d\nef\nx\n');
    await keys(page, 'V', 'j');
    expect(await sel(page)).toBe('ab\n«cd\nef»\nx\n');
    await keys(page, 'v');
    expect(await sel(page)).toBe('ab\nc«d\nef»\nx\n');
    await keys(page, 'v');
    await expect(mode(page)).toHaveText('TEKST · VIM');
  });

  const cases = [
    ['vlld', '|abcd\n', '|d\n'],
    ['vex', 'x |ab cd\n', 'x | cd\n'],
    ['veyP', '|ab cd\n', 'a|bab cd\n'],
    ['Vjd', 'a\n|b\nc\nd\n', 'a\n|d\n'],
    ['Vjy', 'a\n|b\nc\n', 'a\n|b\nc\n'],
    ['Vj>', 'a\n|b\n- c\n', 'a\n  |b\n  - c\n'],
    ['V<', '    |a\n', '  |a\n'],
    ['vjd', 'a|b\ncd\n', '|a\n'],
  ];
  for (const [k, from, to] of cases)
    test(`${k}: ${JSON.stringify(from)}`, async ({ page }) => {
      await vim(page, from);
      await keys(page, k);
      expect(await state(page)).toBe(to);
      await expect(mode(page)).toHaveText('TEKST · VIM');
    });

  test('Vjyp wkleja linie pod; vc zmienia zaznaczenie', async ({ page }) => {
    await vim(page, '|a\nb\nc\n');
    await keys(page, 'V', 'j', 'y', 'G', 'p');
    expect(await state(page)).toBe('a\nb\nc\n|a\nb\n');
    await keys(page, 'gg', 'v', 'c');
    await expect(mode(page)).toHaveText('TEKST · INSERT');
    await page.keyboard.type('X');
    expect(await page.inputValue('#txt')).toBe('X\nb\nc\na\nb\n');
  });

  test('przeciągnięcie myszą w trybie vim – zaznaczanie znakami', async ({ page }) => {
    await vim(page, '|abcdef\n');
    await page.evaluate(() => {
      $('txt').setSelectionRange(1, 4);
      $('txt').dispatchEvent(new MouseEvent('mouseup'));
    });
    await expect(mode(page)).toHaveText('TEKST · VISUAL');
    await expect(page.locator('#mdHl .vc')).toHaveText('d');
    await keys(page, 'd');
    expect(await state(page)).toBe('a|ef\n');
  });
});

test.describe('r, R, c (prośba użytkownika 2026-12-01) – każda zmiana jednym krokiem u', () => {
  const cases = [
    ['rx', 'a|bc\n', 'a|xc\n'],
    ['3rx', 'a|bcd\n', 'axx|x\n'],
    ['5rx', 'a|bcd\n', 'a|bcd\n'], // za mało znaków w linii – bez zmian
    ['rxu', 'a|bc\n', 'a|bc\n'],
    ['3rxu', 'a|bcd\n', 'a|bcd\n'],
  ];
  for (const [k, from, to] of cases)
    test(`${k}: ${JSON.stringify(from)}`, async ({ page }) => {
      await vim(page, from);
      await keys(page, k);
      expect(await state(page)).toBe(to);
      await expect(mode(page)).toHaveText('TEKST · VIM');
    });

  test('r i Esc – nic nie zmienia', async ({ page }) => {
    await vim(page, 'a|bc\n');
    await keys(page, 'r', 'Escape');
    expect(await state(page)).toBe('a|bc\n');
    await expect(page.locator('#txt')).toBeVisible();
  });

  test('R nadpisuje, na końcu linii dopisuje; Backspace przywraca; Esc – vim; u cofa całość', async ({ page }) => {
    await vim(page, 'a|bc\nd\n');
    await page.keyboard.press('R');
    await expect(mode(page)).toHaveText('TEKST · REPLACE');
    await page.keyboard.type('XYZW');
    expect(await page.inputValue('#txt')).toBe('aXYZW\nd\n');
    await keys(page, 'Backspace', 'Backspace', 'Backspace');
    expect(await page.inputValue('#txt')).toBe('aXc\nd\n'); // dopisane znikają, nadpisane wracają
    await page.keyboard.press('Escape');
    await expect(mode(page)).toHaveText('TEKST · VIM');
    expect(await state(page)).toBe('a|Xc\nd\n');
    await keys(page, 'u');
    expect(await page.inputValue('#txt')).toBe('abc\nd\n');
  });

  const ch = [
    ['ce', '|ab cd\n', 'X cd\n'],
    ['cb', 'ab c|d\n', 'ab Xd\n'],
    ['c0', 'ab|c\n', 'Xc\n'],
    ['c^', '  ab|c\n', '  Xc\n'],
    ['C', 'a|bc\nd\n', 'aX\nd\n'],
    ['2cw', '|ab cd ef\n', 'X ef\n'],
    ['c2w', '|ab cd ef\n', 'X ef\n'],
    ['cc', '  a|b\nc\n', 'X\nc\n'],
    ['vlc', 'a|bcd\n', 'aXd\n'],
    ['Vc', 'a\n|b\nc\n', 'a\nX\nc\n'],
  ];
  for (const [k, from, to] of ch)
    test(`${k}: ${JSON.stringify(from)} – zmiana, potem u cofa naraz`, async ({ page }) => {
      await vim(page, from);
      await keys(page, k);
      await expect(mode(page)).toHaveText('TEKST · INSERT');
      await page.keyboard.type('X');
      expect(await page.inputValue('#txt')).toBe(to);
      await page.keyboard.press('Escape');
      await keys(page, 'u');
      expect(await page.inputValue('#txt')).toBe(from.replace('|', ''));
    });

  test('o + pisanie kilku znaków – u cofa całość jednym krokiem', async ({ page }) => {
    await vim(page, '|a\n');
    await keys(page, 'o');
    await page.keyboard.type('xyz');
    await page.keyboard.press('Escape');
    expect(await page.inputValue('#txt')).toBe('a\nxyz\n');
    await keys(page, 'u');
    expect(await page.inputValue('#txt')).toBe('a\n');
    await page.keyboard.press('Control+r');
    expect(await page.inputValue('#txt')).toBe('a\nxyz\n');
  });
});

test.describe('Tab / Shift+Tab – wcięcie (2026-12-03)', () => {
  const normal = [
    ['Tab', '- a|b\n- c\n', '  - a|b\n- c\n'],
    ['Shift+Tab', '  - a|b\n- c\n', '- a|b\n- c\n'],
    ['Shift+Tab', '- a|b\n', '- a|b\n'], // bez wcięcia – nic
  ];
  for (const [k, from, to] of normal)
    test(`vim: ${k} ${JSON.stringify(from)}`, async ({ page }) => {
      await vim(page, from);
      await keys(page, k);
      expect(await state(page)).toBe(to);
      await expect(mode(page)).toHaveText('TEKST · VIM');
      await expect(page.locator('#txt')).toBeFocused();
    });

  test('vim: Tab na pustej linii – dwie spacje, blok na ostatniej', async ({ page }) => {
    await vim(page, 'a|\n\n');
    await keys(page, 'j', 'Tab');
    expect(await state(page)).toBe('a\n | \n');
  });

  test('vim: Tab dwa razy, u cofa po jednym kroku; licznik nie mnoży', async ({ page }) => {
    await vim(page, '- a|b\n');
    await keys(page, 'Tab', 'Tab');
    expect(await page.inputValue('#txt')).toBe('    - ab\n');
    await keys(page, 'u');
    expect(await page.inputValue('#txt')).toBe('  - ab\n');
    await keys(page, 'u');
    expect(await page.inputValue('#txt')).toBe('- ab\n');
    await keys(page, '0', '3', 'Tab', 'l');
    expect(await state(page)).toBe('  -| ab\n'); // jedno wcięcie, licznik skasowany: l o jeden znak
  });

  test('V + j + Tab / Shift+Tab – wcięcie zaznaczonych linii, potem vim', async ({ page }) => {
    await vim(page, 'a\n|b\n- c\nd\n');
    await keys(page, 'V', 'j', 'Tab');
    expect(await state(page)).toBe('a\n  |b\n  - c\nd\n');
    await expect(mode(page)).toHaveText('TEKST · VIM');
    await keys(page, 'V', 'j', 'Shift+Tab');
    expect(await state(page)).toBe('a\n|b\n- c\nd\n');
    await keys(page, 'u');
    expect(await page.inputValue('#txt')).toBe('a\n  b\n  - c\nd\n');
  });

  test('pisanie w vimie (i): Tab / Shift+Tab zmieniają wcięcie linii, tryb zostaje; Esc + u cofa całe pisanie', async ({
    page,
  }) => {
    await vim(page, '- a|b\n');
    await keys(page, 'i');
    await expect(mode(page)).toHaveText('TEKST · INSERT');
    await page.keyboard.type('X');
    await keys(page, 'Tab');
    expect(await state(page)).toBe('  - aX|b\n');
    await keys(page, 'Tab', 'Shift+Tab');
    expect(await state(page)).toBe('  - aX|b\n');
    await expect(mode(page)).toHaveText('TEKST · INSERT');
    await expect(page.locator('#txt')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(mode(page)).toHaveText('TEKST · VIM');
    await keys(page, 'u');
    expect(await page.inputValue('#txt')).toBe('- ab\n');
  });
});
