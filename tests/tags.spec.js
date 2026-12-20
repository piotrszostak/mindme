/* Tagi i filtrowanie (4.4, decyzja 2026-12-20): `#słowo` w tekście węzła, pigułka, filtr gałęzi. */
const { test, expect } = require('@playwright/test');
const { open, loadMap } = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

test.describe('rozpoznawanie tagów', () => {
  test('#słowo po spacji albo na początku; wielkość liter nie rozdziela', async ({ page }) => {
    const r = await page.evaluate(() =>
      ['#praca', 'Strona #praca', 'Raport #Praca #pilne', 'zażółć #gęślą_jaźń-2', 'a #praca #PRACA'].map(tagList)
    );
    expect(r).toEqual([['praca'], ['praca'], ['praca', 'pilne'], ['gęślą_jaźń-2'], ['praca']]);
  });

  test('bez litery to nie tag (#1, #2026); # w środku słowa też nie', async ({ page }) => {
    const r = await page.evaluate(() => ['zadanie #1', 'rok #2026', 'C#', 'a#b', '# ', '#', '#2026q4'].map(tagList));
    expect(r).toEqual([[], [], [], [], [], [], ['2026q4']]);
  });

  test('znaki przestankowe kończą tag', async ({ page }) => {
    expect(await page.evaluate(() => tagList('to #praca, a to #dom. (#pilne)'))).toEqual(['praca', 'dom']);
  });

  test('nie w adresie ani w linku', async ({ page }) => {
    const r = await page.evaluate(() =>
      [
        'https://example.com/#sekcja',
        'zobacz https://example.com/a #praca',
        '[strona #x](https://example.com/#y) #dom',
      ].map(tagList)
    );
    expect(r).toEqual([[], ['praca'], ['dom']]);
  });

  test('lista tagów z pliku: liczba węzłów, pisownia z pierwszego wystąpienia', async ({ page }) => {
    await loadMap(
      page,
      '# Projekt #Praca\n\n- Strona #praca #pilne\n  - Tekst #praca\n\n# Dom\n\n- Zakupy #pilne\n- C# i #1\n'
    );
    expect(await page.evaluate(() => [...tagCounts()])).toEqual([
      ['praca', { t: 'Praca', c: 3 }],
      ['pilne', { t: 'pilne', c: 2 }],
    ]);
  });

  test('strażnik formatu: plik z tagami zapisuje się bez zmian', async ({ page }) => {
    const md = '# Projekt #praca\n\n- Strona #Praca #pilne\n  - Tekst\n- C# i #1\n';
    await loadMap(page, md);
    expect(await page.evaluate(() => serialize(root))).toBe(md);
  });
});
