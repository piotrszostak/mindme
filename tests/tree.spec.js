// Widok drzewa (3.6): mapa jako wcięta lista na cały ekran (www/js/tree.js).
const { test, expect } = require('@playwright/test');
const { open, loadMap, MD, texts } = require('./helpers');

/* rozszerzenie (8.0), domyślnie wyłączone; włączanie i wyłączanie – ext.spec.js */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mm.ext', 'tree,rel')); /* rel – ikony połączeń */
  await open(page);
});

const rows = page => page.locator('#tree .trw');
const row = (page, text) =>
  page.locator('#tree .trw', { has: page.locator('.tt', { hasText: new RegExp(`^${text}$`) }) });

test.describe('wejście i wyjście', () => {
  test('przycisk „Drzewko” pokazuje listę zamiast mapy, „Mapa” wraca; zaznaczenie zostaje', async ({ page }) => {
    await loadMap(page, MD);
    await page.evaluate(() => go(find(root.children[0].children[1].id).n.id));
    await page.locator('#btr').click();
    await expect(page.locator('#tree')).toBeVisible();
    await expect(page.locator('#sv')).toBeHidden();
    await expect(page.locator('#btr')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#bv')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#bp')).toBeDisabled(); // „Aa” wyszarzone
    await expect(rows(page)).toHaveCount(6);
    await expect(row(page, 'Dwa')).toHaveClass(/sel/);
    await page.locator('#bv').click();
    await expect(page.locator('#tree')).toBeHidden();
    await expect(page.locator('#sv')).toBeVisible();
    expect(await page.evaluate(() => [trv, S().n.text])).toEqual([false, 'Dwa']);
  });

  test('Ctrl+Shift+O i gt przełączają, Esc wraca do mapy; komenda :tree', async ({ page }) => {
    await loadMap(page, MD);
    await page.keyboard.press('Control+Shift+O');
    expect(await page.evaluate(() => trv)).toBe(true);
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => trv)).toBe(false);
    await page.keyboard.press('g');
    await page.keyboard.press('t');
    expect(await page.evaluate(() => trv)).toBe(true);
    await page.keyboard.press('g');
    await page.keyboard.press('t');
    expect(await page.evaluate(() => trv)).toBe(false);
    await page.evaluate(() => exec('tree'));
    expect(await page.evaluate(() => trv)).toBe(true);
  });

  test('z .md prosto do drzewka i z drzewka do .md', async ({ page }) => {
    await loadMap(page, MD);
    await page.locator('#bt').click();
    await page.locator('#btr').click();
    expect(await page.evaluate(() => [tv, trv])).toEqual([false, true]);
    await page.locator('#bt').click();
    expect(await page.evaluate(() => [tv, trv])).toEqual([true, false]);
    await expect(page.locator('#tree')).toBeHidden();
  });

  test('panel wyglądu chowa się na czas drzewka i wraca z mapą', async ({ page }) => {
    await loadMap(page, MD);
    await page.locator('#bp').click();
    await expect(page.locator('#side')).toHaveClass(/open/);
    await page.locator('#btr').click();
    await expect(page.locator('#side')).not.toHaveClass(/open/);
    await page.locator('#bv').click();
    await expect(page.locator('#side')).toHaveClass(/open/);
  });
});

test.describe('zaznaczanie, strzałki i zwijanie', () => {
  const MDF = '# Środek\n- Jeden\n  - 1a\n  - 1b\n    - x\n- Dwa\n';
  const at = page => page.evaluate(() => S()?.n.text);
  test('↑↓ i jk – widoczne wiersze po kolei, przez poziomy; strzałki niezależne od układu', async ({ page }) => {
    await loadMap(page, MDF);
    await page.evaluate(() => setLayout('left'));
    await page.locator('#btr').click();
    await page.evaluate(() => go(root.children[0].id));
    const seq = [];
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('ArrowDown');
      seq.push(await at(page));
    }
    expect(seq).toEqual(['Jeden', '1a', '1b', 'x', 'Dwa']);
    await page.keyboard.press('ArrowDown'); // ostatni zostaje
    expect(await at(page)).toBe('Dwa');
    await page.keyboard.press('k');
    await page.keyboard.press('k');
    expect(await at(page)).toBe('1b');
    await page.keyboard.press('j');
    expect(await at(page)).toBe('x');
  });

  test('← zwija, potem idzie do rodzica; → rozwija, potem do pierwszego dziecka; cofanie zwinięcia', async ({
    page,
  }) => {
    await loadMap(page, MDF);
    await page.locator('#btr').click();
    await page.evaluate(() => go(vis().find(n => n.text === 'Jeden').id));
    await page.keyboard.press('ArrowLeft');
    expect(await page.evaluate(() => S().n.collapsed)).toBe(true);
    await expect(row(page, '1a')).toHaveCount(0);
    await expect(row(page, 'Jeden')).toContainText('+3');
    await page.keyboard.press('ArrowLeft');
    expect(await at(page)).toBe('Środek');
    await page.keyboard.press('ArrowLeft'); // korzeń rozwinięty – zwija całą mapę
    await expect(rows(page)).toHaveCount(1);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    expect(await at(page)).toBe('Jeden');
    await page.keyboard.press('l'); // rozwija
    await expect(row(page, '1a')).toHaveCount(1);
    await page.keyboard.press('l');
    expect(await at(page)).toBe('1a');
    // zwinięcie wspólne z mapą i z cofaniem
    await page.keyboard.press('Control+z');
    expect(await page.evaluate(() => find(vis()[1].id).n.collapsed)).toBe(true);
    await page.locator('#bv').click();
    await expect(page.locator('#sv g.n', { hasText: /^1a$/ })).toHaveCount(0);
  });

  test('Alt+strzałki i H J K L: przesuń, wsuń, wysuń', async ({ page }) => {
    await loadMap(page, MDF);
    await page.locator('#btr').click();
    await page.evaluate(() => go(vis().find(n => n.text === 'Dwa').id));
    await page.keyboard.press('Alt+ArrowUp');
    expect(await texts(page)).toContain('- Dwa\n- Jeden');
    await page.keyboard.press('Alt+ArrowDown');
    await page.keyboard.press('Alt+ArrowRight'); // pod „Jeden”
    expect(await page.evaluate(() => S().p.text)).toBe('Jeden');
    await page.keyboard.press('H');
    expect(await page.evaluate(() => S().p.text)).toBe('Środek');
  });

  test('klik w wiersz zaznacza, w strzałkę zwija i rozwija', async ({ page }) => {
    await loadMap(page, MDF);
    await page.locator('#btr').click();
    await row(page, '1b').locator('.tt').click();
    expect(await at(page)).toBe('1b');
    await expect(row(page, '1b')).toHaveClass(/sel/);
    await row(page, 'Jeden').locator('.tw').click();
    expect(await at(page)).toBe('Jeden');
    await expect(row(page, '1a')).toHaveCount(0);
    await row(page, 'Jeden').locator('.tw').click();
    await expect(row(page, '1a')).toHaveCount(1);
  });
});

test('szukanie zawęża listę do trafień i przodków; ↓ chodzi po trafieniach, Enter zostawia zaznaczenie', async ({
  page,
}) => {
  await loadMap(page, '# Środek\n- Jeden<!--c-->\n  - łódka\n- Dwa\n  - lodówka\n- Trzy\n');
  await page.locator('#btr').click();
  await page.locator('#sr').click();
  await page.keyboard.type('lod');
  await expect(page.locator('#srRes')).toBeHidden();
  await expect(rows(page)).toHaveCount(5); // Środek, Jeden, łódka (ze zwiniętej gałęzi), Dwa, lodówka
  await expect(page.locator('#tree .trw.hit')).toHaveCount(2);
  await expect(page.locator('#tree .th')).toHaveText('2 z 6 węzłów');
  expect(await page.evaluate(() => S().n.text)).toBe('lodówka'); // pierwsze trafienie widoczne w mapie
  await page.keyboard.press('ArrowUp');
  expect(await page.evaluate(() => S().n.text)).toBe('łódka');
  await page.keyboard.press('ArrowDown');
  expect(await page.evaluate(() => S().n.text)).toBe('lodówka');
  await page.keyboard.press('Enter');
  await expect(rows(page)).toHaveCount(5); // Jeden znów zwinięty: Środek, Jeden, Dwa, lodówka, Trzy
  expect(await page.evaluate(() => [S().n.text, find(vis()[1].id).n.collapsed])).toEqual(['lodówka', true]);
});

test('połączenie: ikona przy wierszu z nazwą celu; stuknięcie przeskakuje do celu i rozwija drogę', async ({
  page,
}) => {
  await loadMap(page, '# Środek\n- A<!--rel:k1-->\n- B<!--c-->\n  - Cel<!--id:k1-->\n');
  await page.locator('#btr').click();
  const l = row(page, 'A').locator('.trl');
  await expect(l).toHaveCount(1);
  await expect(l).toHaveAttribute('title', '→ Cel');
  await expect(row(page, 'Cel')).toHaveCount(0); // w zwiniętej gałęzi
  await l.click();
  await expect(row(page, 'Cel')).toHaveClass(/sel/);
  expect(await page.evaluate(() => S().n.text)).toBe('Cel');
});

test.describe('przeciąganie za uchwyt ⋮⋮', () => {
  const MDD = '# Środek\n- Jeden\n  - 1a\n- Dwa\n- Trzy\n';
  /** przeciągnij uchwyt wiersza `from` na wiersz `to`, w punkt `fy` wysokości (0 – góra, 1 – dół) */
  const drag = async (page, from, to, fy) => {
    const h = await row(page, from).locator('.trh').boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    const t = await row(page, to).boundingBox();
    await page.mouse.move(t.x + 60, t.y + t.height * fy, { steps: 4 });
    await page.mouse.up();
  };
  test('środek wiersza – ostatnie dziecko; górny brzeg – brat przed; jedno cofnięcie', async ({ page }) => {
    await loadMap(page, MDD);
    await page.locator('#btr').click();
    await drag(page, 'Trzy', 'Jeden', 0.5);
    expect(await texts(page)).toContain('- Jeden\n  - 1a\n  - Trzy\n- Dwa');
    expect(await page.evaluate(() => S().n.text)).toBe('Trzy');
    await drag(page, 'Trzy', 'Jeden', 0.1);
    expect(await texts(page)).toContain('- Trzy\n- Jeden\n  - 1a\n- Dwa');
    await page.keyboard.press('Control+z');
    expect(await texts(page)).toContain('- Jeden\n  - 1a\n  - Trzy\n- Dwa');
  });

  test('dolny brzeg – brat po; nie do własnej gałęzi; korzeń mapy bez uchwytu', async ({ page }) => {
    await loadMap(page, MDD);
    await page.locator('#btr').click();
    await expect(row(page, 'Środek').locator('.trh')).toHaveCount(0);
    await drag(page, 'Jeden', 'Dwa', 0.9);
    expect(await texts(page)).toContain('- Dwa\n- Jeden\n  - 1a\n- Trzy');
    const before = await texts(page);
    await drag(page, 'Jeden', '1a', 0.5);
    expect(await texts(page)).toBe(before);
    await expect(page.locator('#tree .drop-b, #tree .drop-a, #tree .drop-c, #tree .dragging')).toHaveCount(0);
  });
});

test.describe('lista', () => {
  test('wcięcie, kolory gałęzi jak na mapie, liczba węzłów, „+N” przy zwiniętym', async ({ page }) => {
    await loadMap(page, '# Środek\n- Jeden\n  - 1a\n  - 1b<!--c-->\n    - x\n    - y\n- Dwa\n');
    await page.locator('#btr').click();
    await expect(page.locator('#tree .th')).toHaveText('7 węzłów');
    await expect(rows(page)).toHaveCount(5); // x i y schowane w zwiniętym 1b
    const lv = await rows(page).evaluateAll(rs => rs.map(r => [r.textContent, r.getAttribute('aria-level')]));
    expect(lv).toEqual([
      ['Środek', '1'],
      ['Jeden', '2'],
      ['1a', '3'],
      ['1b+2', '3'],
      ['Dwa', '2'],
    ]);
    await expect(row(page, '1b')).toHaveAttribute('aria-expanded', 'false');
    await expect(row(page, 'Jeden')).toHaveAttribute('aria-expanded', 'true');
    // kropka w kolorze gałęzi z mapy (dzieci korzenia – kolejne kolory palety)
    const dot = t =>
      row(page, t)
        .locator('.td')
        .evaluate(e => getComputedStyle(e).backgroundColor);
    const col = await page.evaluate(() => [COL[0], COL[1]]);
    const rgb = c =>
      page.evaluate(c => {
        const e = document.createElement('i');
        e.style.color = c;
        document.body.appendChild(e);
        const v = getComputedStyle(e).color;
        e.remove();
        return v;
      }, c);
    expect(await dot('Jeden')).toBe(await rgb(col[0]));
    expect(await dot('1a')).toBe(await rgb(col[0]));
    expect(await dot('Dwa')).toBe(await rgb(col[1]));
  });

  test('wiele map: każdy korzeń na najwyższym poziomie; tekst wielolinijkowy w jednym wierszu', async ({ page }) => {
    await loadMap(page, '# A\n- a1\n  druga linia\n# B\n- b1\n');
    await page.locator('#btr').click();
    await expect(page.locator('#tree .trw.top')).toHaveCount(2);
    await expect(row(page, 'a1\ndruga linia')).toHaveCount(1);
    await expect(page.locator('#tree .th')).toHaveText('4 węzły');
  });

  test('zmiana modelu (np. Enter – nowy brat) od razu widoczna w drzewku', async ({ page }) => {
    await loadMap(page, MD);
    await page.evaluate(() => go(root.children[0].children[2].id));
    await page.locator('#btr').click();
    await page.evaluate(() => {
      snap();
      S().p.children.push(mk('Cztery'));
      changed();
    });
    await expect(row(page, 'Cztery')).toHaveCount(1);
    await page.keyboard.press('Control+z');
    await expect(row(page, 'Cztery')).toHaveCount(0);
    expect(await texts(page)).not.toContain('Cztery');
  });
});

test.describe('czynności jak na mapie', () => {
  const MDF = '# Środek\n- Jeden\n  - 1a\n- Dwa\n';
  test('dwuklik w wiersz – edycja nad tekstem wiersza; Enter zatwierdza, Esc wraca do drzewka', async ({ page }) => {
    await loadMap(page, MDF);
    await page.locator('#btr').click();
    await row(page, 'Dwa').locator('.tt').dblclick();
    const ed = page.locator('#ed');
    await expect(ed).toBeVisible();
    const [e, t] = [await ed.boundingBox(), await row(page, 'Dwa').boundingBox()];
    expect(Math.abs(e.y + e.height / 2 - (t.y + t.height / 2))).toBeLessThan(6); // na wysokości wiersza
    expect(e.x + e.width).toBeLessThanOrEqual(t.x + t.width + 4);
    await page.keyboard.press('Control+a');
    await page.keyboard.type('Dwa zmienione');
    await expect(row(page, 'Dwa zmienione')).toHaveCount(1); // na żywo
    await page.keyboard.press('Escape');
    await expect(ed).toBeHidden();
    expect(await page.evaluate(() => trv)).toBe(true); // Esc kończy tylko edycję
    expect(await texts(page)).toContain('- Dwa zmienione');
    await page.keyboard.press('Control+z');
    expect(await texts(page)).toContain('- Dwa\n');
  });

  test('Enter – nowy brat, Tab – nowe dziecko (od razu w edycji), Del – usuwa', async ({ page }) => {
    await loadMap(page, MDF);
    await page.locator('#btr').click();
    await row(page, 'Jeden').click();
    await page.keyboard.press('Enter');
    await expect(page.locator('#ed')).toBeVisible();
    await page.keyboard.type('Brat');
    await page.keyboard.press('Tab'); // zatwierdź i dodaj dziecko
    await page.keyboard.type('Wnuk');
    await page.keyboard.press('Enter');
    await expect(page.locator('#ed')).toBeHidden();
    expect(await texts(page)).toContain('- Jeden\n  - 1a\n- Brat\n  - Wnuk\n- Dwa');
    await expect(row(page, 'Wnuk')).toHaveAttribute('aria-level', '3');
    await page.keyboard.press('Delete');
    await expect(row(page, 'Wnuk')).toHaveCount(0);
    await page.keyboard.press('Space'); // edycja zaznaczonego
    await expect(page.locator('#ed')).toBeVisible();
  });

  test('prawy przycisk na wierszu: zaznacza i otwiera menu podręczne; „Usuń” działa', async ({ page }) => {
    await loadMap(page, MDF);
    await page.locator('#btr').click();
    await row(page, '1a').click({ button: 'right' });
    await expect(page.locator('#menu')).toBeVisible();
    expect(await page.evaluate(() => S().n.text)).toBe('1a');
    await page.locator('#menu [data-act="del"]').click();
    await expect(row(page, '1a')).toHaveCount(0);
  });

  test('klik obok wierszy zatwierdza edycję', async ({ page }) => {
    await loadMap(page, MDF);
    await page.locator('#btr').click();
    await row(page, 'Dwa').locator('.tt').dblclick();
    await page.keyboard.type('!');
    const b = await page.locator('#tree').boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height - 30);
    await expect(page.locator('#ed')).toBeHidden();
    expect(await texts(page)).toContain('- Dwa!');
  });
});

test.describe('zadania (4.3)', () => {
  const T = '# Dom\n\n- Zakupy\n  - [ ] mleko\n  - [x] chleb\n- Pranie\n';

  test('pole przed tekstem, zrobione przekreślone, licznik przy rodzicu; tekst bez „[ ]”', async ({ page }) => {
    await loadMap(page, T);
    await page.locator('#btr').click();
    await expect(row(page, 'mleko').locator('.tc')).toHaveCount(1);
    await expect(row(page, 'mleko').locator('.tc.on')).toHaveCount(0);
    await expect(row(page, 'chleb').locator('.tc.on')).toHaveCount(1);
    await expect(row(page, 'Pranie').locator('.tc')).toHaveCount(0);
    expect(
      await row(page, 'chleb')
        .locator('.tt')
        .evaluate(e => getComputedStyle(e).textDecorationLine)
    ).toBe('line-through');
    expect(
      await row(page, 'mleko')
        .locator('.tt')
        .evaluate(e => getComputedStyle(e).textDecorationLine)
    ).toBe('none');
    await expect(row(page, 'Zakupy').locator('.tcn')).toHaveText('1/2');
    await expect(row(page, 'Dom').locator('.tcn')).toHaveText('1/2');
    await expect(row(page, 'Pranie').locator('.tcn')).toHaveCount(0);
  });

  test('klik w pole odhacza bez zmiany zaznaczenia i bez edycji; jeden krok cofania', async ({ page }) => {
    await loadMap(page, T);
    await page.locator('#btr').click();
    await row(page, 'Pranie').click();
    await row(page, 'mleko').locator('.tc').dblclick();
    expect(await page.evaluate(() => S().n.text)).toBe('Pranie');
    expect(await page.evaluate(() => editing)).toBeFalsy();
    expect(await texts(page)).toBe(T); // dwa odhaczenia – z powrotem
    await row(page, 'mleko').locator('.tc').click();
    expect(await texts(page)).toContain('- [x] mleko\n');
    await page.keyboard.press('Control+z');
    expect(await texts(page)).toBe(T);
  });

  test('Ctrl+Enter w drzewku przełącza zaznaczony wiersz', async ({ page }) => {
    await loadMap(page, T);
    await page.locator('#btr').click();
    await row(page, 'Pranie').click();
    await page.keyboard.press('Control+Enter');
    await expect(row(page, 'Pranie').locator('.tc')).toHaveCount(1);
  });
});
