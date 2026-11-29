// Relacje (7.2): przerywana strzałka między węzłami, zapis `<!--id:…-->` / `<!--rel:…-->` (R.5).
const { test, expect } = require('@playwright/test');
const { open, loadMap, box } = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

const MAP = '# R\n\n- a <!--id:k1--> <!--rel:k2-->\n  - a1\n- b\n  - b1 <!--id:k2-->\n- c\n';
/** początek i koniec ścieżki relacji (px ekranu) */
const ends = page =>
  page.$$eval('#g path.rel', ps =>
    ps.map(p => {
      const L = p.getTotalLength(),
        m = p.getScreenCTM(),
        pt = t => {
          const q = p.getPointAtLength(t);
          return { x: q.x * m.a + m.e, y: q.y * m.d + m.f };
        };
      return { a: pt(0), b: pt(L) };
    })
  );
const near = (pt, b) => pt.x > b.x - 8 && pt.x < b.x + b.w + 8 && pt.y > b.y - 8 && pt.y < b.y + b.h + 8;

test.describe('relacje: rysowanie', () => {
  test('przerywana linia ze strzałką od brzegu źródła do brzegu celu', async ({ page }) => {
    await loadMap(page, MAP);
    const rel = page.locator('#g path.rel');
    await expect(rel).toHaveCount(1);
    expect(await rel.getAttribute('stroke-dasharray')).toBeTruthy();
    expect(await rel.getAttribute('marker-end')).toBe('url(#relA)');
    await expect(page.locator('#g marker#relA')).toHaveCount(1);
    const [e] = await ends(page),
      a = await box(page, 'a'),
      b = await box(page, 'b1');
    expect(near(e.a, a)).toBe(true);
    expect(near(e.b, b)).toBe(true);
  });

  test('jedzie za węzłem: po przeniesieniu celu koniec linii przy nowym miejscu', async ({ page }) => {
    await loadMap(page, MAP);
    await page.evaluate(() => {
      go(vis().find(n => n.text === 'b1').id);
      const f = S();
      snap();
      f.p.children.splice(f.p.children.indexOf(f.n), 1);
      root.children[0].children.push(f.n); // b1 na koniec, pod „c”
      changed();
    });
    const [e] = await ends(page),
      b = await box(page, 'b1');
    expect(near(e.b, b)).toBe(true);
  });

  test('bez linii: cel w zwiniętej gałęzi, nieznany identyfikator, mapa bez relacji', async ({ page }) => {
    await loadMap(page, MAP.replace('- b\n', '- b <!--c-->\n'));
    await expect(page.locator('#g path.rel')).toHaveCount(0);
    await loadMap(page, MAP.replace('rel:k2', 'rel:zz'));
    await expect(page.locator('#g path.rel')).toHaveCount(0);
    await loadMap(page, '# R\n\n- a\n');
    await expect(page.locator('#g path.rel, #g marker')).toHaveCount(0);
  });

  test('eksport SVG: relacja z kolorem zamiast zmiennej CSS', async ({ page }) => {
    await loadMap(page, MAP);
    const dl = page.waitForEvent('download');
    await page.evaluate(() => exportImg('svg'));
    const s = require('fs').readFileSync(await (await dl).path(), 'utf8');
    expect(s).toContain('class="rel"');
    expect(s).toContain('marker id="relA"');
    expect(s).not.toContain('var(--');
  });
});
