// Tryb vim w edytorze .md (decyzja 2026-11-30): Esc z pisania → vim, drugi Esc → mapa; ruch, edycja, szukanie,
// komendy „:”, zaznaczanie v / V. Stan pola zapisujemy w tekście: `|` – kursor (w vimie: przed znakiem pod blokiem).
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
    if (k.length > 1 && !/^[A-Z][a-z]|\+/.test(k)) for (const ch of k) await page.keyboard.press(ch);
    else await page.keyboard.press(k);
  }
}
const mode = page => page.locator('#mode');

test.describe('tryby', () => {
  test('wejście w .md – pisanie; Esc → vim (kursor o znak w lewo, blok), litery nie piszą; drugi Esc → mapa', async ({
    page,
  }) => {
    await expect(mode(page)).toHaveText('TEKST · INSERT');
    await vim(page, '# R\n\n- ab|c\n');
    await expect(mode(page)).toHaveText('TEKST · VIM');
    expect(await state(page)).toBe('# R\n\n- ab|c\n');
    await expect(page.locator('#mdHl .vc')).toHaveText('c');
    expect(await page.locator('#txt').evaluate(e => getComputedStyle(e).caretColor)).toBe('rgba(0, 0, 0, 0)');
    await keys(page, 'z', 'Enter', 'Tab');
    expect(await state(page)).toBe('# R\n\n- ab|c\n');
    await page.keyboard.press('Escape');
    await expect(page.locator('#txt')).toBeHidden();
    await expect(mode(page)).toHaveText('NORMAL');
    await page.click('#bt');
    await expect(mode(page)).toHaveText('TEKST · INSERT'); // ponowne wejście – od pisania
  });

  test('kursor-blok na pustej linii i na początku linii; Esc na początku linii nie cofa', async ({ page }) => {
    await vim(page, '# R\n\n|');
    expect(await state(page)).toBe('# R\n\n|');
    await expect(page.locator('#mdHl .vc')).toHaveCount(1);
    await page.keyboard.press('i');
    await keys(page, 'x', 'Escape');
    expect(await state(page)).toBe('# R\n\n|x');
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

  test('podgląd do czytania wraca do pisania', async ({ page }) => {
    await vim(page, '# R|\n');
    await page.click('#bmc');
    await page.click('#bmc');
    await expect(mode(page)).toHaveText('TEKST · INSERT');
  });
});
