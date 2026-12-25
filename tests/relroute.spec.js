// Relacje: linia omija łukiem węzły na swojej drodze, układ mapy się nie zmienia (decyzja 2026-12-08).
const { test, expect } = require('@playwright/test');
const { open, loadMap } = require('./helpers');

/* rozszerzenie (8.0), domyślnie wyłączone; włączanie i wyłączanie – ext.spec.js */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mm.ext', 'rel'));
  await open(page);
});

/** „Jeden → Trzy”: prosta krzywa szłaby pod „Dwa” */
const THROUGH = '# R\n\n- Jeden <!--rel:k3-->\n- Dwa\n- Trzy <!--id:k3-->\n';

/** punkty ścieżek relacji (px mapy), które wpadają w prostokąt węzła innego niż końce (z marginesem 2 px) */
const hits = page =>
  page.evaluate(() => {
    const out = [];
    for (const r of drawR) {
      const L = r.el.getTotalLength();
      for (let s = 0; s <= L; s += 2) {
        const pt = r.el.getPointAtLength(s);
        for (const n of vis()) {
          if (n === r.p || n === r.c) continue;
          if (pt.x > n.x - 2 && pt.x < n.x + n.w + 2 && pt.y > n.y - n.h / 2 - 2 && pt.y < n.y + n.h / 2 + 2)
            out.push({ node: n.text, x: Math.round(pt.x), y: Math.round(pt.y) });
        }
      }
    }
    return out;
  });

/* krótkie połączenie między braćmi odlatywało wielkim łukiem za korzeń, poza ekran (prototyp 2026-12-08):
   wygięcie najwyżej ok. 0,6 długości połączenia (min. 45 px) – lepiej przejść pod węzłem niż zniknąć z ekranu */
test('łuk nie odlatuje daleko: wybrzuszenie najwyżej ok. 0,6 długości połączenia', async ({ page }) => {
  await loadMap(
    page,
    '# Projekt\n- Pomysły <!--id:k1--> <!--rel:k4-->\n  - Szkic\n  - Notatki\n- Plan <!--id:k2-->\n  - Etap 1\n  - Etap 2\n' +
      '- Ludzie <!--id:k3-->\n- Budżet <!--id:k4-->\n- Termin <!--id:k5-->\n'
  );
  const r = await page.evaluate(() => {
    const { p: a, c: b, el } = drawR[0],
      p = P(a),
      q = P(b),
      ax = p.x + a.w / 2,
      bx = q.x + b.w / 2,
      L = Math.hypot(bx - ax, q.y - p.y),
      T = el.getTotalLength();
    let far = 0;
    for (let s = 0; s <= T; s += 2) {
      const pt = el.getPointAtLength(s);
      far = Math.max(far, Math.abs((bx - ax) * (p.y - pt.y) - (ax - pt.x) * (q.y - p.y)) / L);
    }
    return { far, L };
  });
  expect(r.far).toBeLessThanOrEqual(Math.max(45, 0.6 * r.L));
});

/** ścieżka sprzed omijania (wzorzec: zwykła relacja bez przeszkód ma zostać taka sama) */
const plain = page =>
  page.evaluate(() =>
    drawR.map(({ p: a, c: b, bi }) => {
      const p = P(a),
        q = P(b),
        ax = p.x + a.w / 2,
        bx = q.x + b.w / 2,
        L = Math.hypot(bx - ax, q.y - p.y) || 1,
        ux = (bx - ax) / L,
        uy = (q.y - p.y) / L;
      const edge = (n, cx, cy, vx, vy) => {
        const t = Math.min(vx ? n.w / 2 / Math.abs(vx) : 1e9, vy ? n.h / 2 / Math.abs(vy) : 1e9) + 3;
        return [cx + vx * t, cy + vy * t];
      };
      const [x1, y1] = edge(a, ax, p.y, ux, uy),
        [x2, y2] = edge(b, bx, q.y, -ux, -uy),
        o = Math.min(70, L * 0.22),
        dx = (x2 - x1) / 3,
        dy = (y2 - y1) / 3,
        c1x = x1 + dx - uy * o,
        c1y = y1 + dy + ux * o,
        c2x = x2 - dx - uy * o,
        c2y = y2 - dy + ux * o;
      const back = (x, y, cx, cy) => {
        const d = Math.hypot(cx - x, cy - y),
          t = Math.min(REL_HEAD, d / 2) / (d || 1);
        return [x + (cx - x) * t, y + (cy - y) * t];
      };
      const [ex, ey] = back(x2, y2, c2x, c2y),
        [sx, sy] = bi ? back(x1, y1, c1x, c1y) : [x1, y1];
      return { want: `M${sx} ${sy}C${c1x} ${c1y} ${c2x} ${c2y} ${ex} ${ey}`, got: relD(a, b, bi) };
    })
  );

test.describe('relacje: omijanie węzłów', () => {
  test('prosta linia przez trzeci węzeł → łuk obok niego, węzły stoją w miejscu', async ({ page }) => {
    const before = await loadMap(page, THROUGH);
    const rel = page.locator('#g path.rel');
    await expect(rel).toHaveCount(1);
    expect(await hits(page)).toEqual([]);
    /* eksport SVG: ta sama ścieżka, a obraz obejmuje cały łuk */
    const ex = await page.evaluate(async () => {
      const { s } = await exportSvg(),
        q = drawR[0].el.getBBox(),
        vb = /viewBox="([^"]+)"/.exec(s)[1].split(' ').map(Number);
      return {
        same: s.includes(`d="${drawR[0].el.getAttribute('d')}"`),
        inside: q.x >= vb[0] && q.y >= vb[1] && q.x + q.width <= vb[0] + vb[2] && q.y + q.height <= vb[1] + vb[3],
      };
    });
    expect(ex).toEqual({ same: true, inside: true });
    /* układ mapy bez zmian: te same prostokąty co bez relacji */
    const bare = await loadMap(page, THROUGH.replace(' <!--rel:k3-->', ''));
    const noId = list => list.map(({ id, ...r }) => r);
    expect(noId(before)).toEqual(noId(bare));
  });

  test('w dwie strony i w układzie „dół” – też omija', async ({ page }) => {
    await loadMap(page, '# R\n\n- Jeden <!--id:k1--> <!--rel:k3-->\n- Dwa\n- Trzy <!--id:k3--> <!--rel:k1-->\n');
    expect(await page.locator('#g path.rel').getAttribute('marker-start')).toBe('url(#relA)');
    expect(await hits(page)).toEqual([]);
    await loadMap(page, '<!--layout:down-->\n# R\n\n- Jeden <!--rel:k3-->\n- Dwa\n- Trzy <!--id:k3-->\n');
    expect(await hits(page)).toEqual([]);
  });

  test('relacja bez przeszkód: kształt jak dotąd (istniejące mapy bez zmian)', async ({ page }) => {
    await loadMap(page, '# R\n\n- a <!--id:k1--> <!--rel:k2-->\n  - a1\n- b\n  - b1 <!--id:k2-->\n- c\n');
    const [r] = await plain(page);
    expect(await hits(page)).toEqual([]);
    expect(r.got).toBe(r.want);
  });
});
