const { test, expect } = require('@playwright/test');
const { open } = require('./helpers');

/* R.2 (2026-12-12): cofanie i ponawianie po każdej operacji z ops.js – utrwala dzisiejsze zachowanie przed etapem 4.
   Każdy wiersz: zaznaczony węzeł, operacja (kod w przeglądarce; `id('tekst')` – id węzła). Sprawdzamy, że operacja
   coś zmienia, Ctrl+Z wraca do zapisu i zaznaczenia sprzed niej, a Ctrl+Y – do stanu po niej. */

test.beforeEach(async ({ page }) => open(page));

const MAP =
  '# R <!--id:r1-->\n\n- a <!--id:a1--> <!--rel:b1-->\n  - a1\n  - a2\n- b <!--id:b1--> <!--c-->\n  - b1x\n- c\n\n' +
  '# S\n\n- s1\n';

const OPS = [
  ['usuń', 'a2', 'del()'],
  ['usuń węzeł z połączeniem', 'b', 'del()'],
  ['wytnij', 'a1', 'cut()'],
  ['wklej jako brata', 'a1', "sel = id('c'); copy(); sel = id('a1'); paste(false)"],
  ['wklej jako dziecko', 'a1', "sel = id('c'); copy(); sel = id('a1'); paste(true)"],
  ['wklej tekst', 'a1', "pasteText('x\\n- y', true)"],
  ['powiel', 'a', 'duplicate()'],
  ['przesuń w górę', 'c', 'moveSib(-1)'],
  ['przesuń w dół', 'a1', 'moveSib(1)'],
  ['wcięcie', 'a2', 'indent()'],
  ['cofnięcie wcięcia', 'a1', 'outdent()'],
  ['przenieś do', 'c', "moveTo(id('s1'))"],
  ['zwiń', 'a', 'fold()'],
  ['rozwiń', 'b', 'fold(false)'],
  ['zwiń wszystko', 'a1', 'foldAll(true)'],
  ['rozwiń wszystko', 'a', 'foldAll(false)'],
  ['pokaż do poziomu', 'a', 'foldTo(1)'],
  ['połącz', 'c', "connect(id('s1'))"],
  ['usuń połączenia', 'a', 'unlink()'],
  ['odwróć kierunek', 'a', "relFlip(id('a'), id('b'))"],
  ['w obie strony', 'a', "relBoth(id('a'), id('b'))"],
  ['usuń połączenie', 'a', "relDel(id('a'), id('b'))"],
];

for (const [name, at, op] of OPS)
  test(`cofanie i ponawianie: ${name}`, async ({ page }) => {
    const r = await page.evaluate(
      ([m, at, op]) => {
        load(m);
        const id = (/** @type {string} */ t) => allNodes().find(n => n.text === t)?.id;
        sel = id(at);
        render();
        const state = () => ({ md: serialize(root), sel: S()?.n.text });
        const before = state();
        new Function('id', op)(id);
        return { before, after: state() };
      },
      [MAP, at, op]
    );
    expect(r.after.md).not.toBe(r.before.md);
    const state = () => page.evaluate(() => ({ md: serialize(root), sel: S()?.n.text }));
    await page.keyboard.press('Control+z');
    expect(await state()).toEqual(r.before);
    await page.keyboard.press('Control+y');
    expect(await state()).toEqual(r.after);
  });

test('odrzucona operacja nie zmienia mapy i nie dopisuje kroku do historii', async ({ page }) => {
  const r = await page.evaluate(m => {
    load(m);
    const id = (/** @type {string} */ t) => allNodes().find(n => n.text === t)?.id;
    const md = serialize(root),
      n = undoS.length,
      out = [];
    /* wcięcie pod zwinięty węzeł, przesunięcie poza brzeg, przeniesienie do własnej gałęzi, połączenie z samym sobą */
    for (const [at, f] of [
      ['c', () => indent()],
      ['a', () => moveSib(-1)],
      ['a', () => moveTo(id('a1'))],
      ['a', () => connect(id('a'))],
    ]) {
      sel = id(/** @type {string} */ (at));
      /** @type {() => void} */ (f)();
      out.push(serialize(root) === md && undoS.length === n);
    }
    return out;
  }, MAP);
  expect(r).toEqual([true, true, true, true]);
});
