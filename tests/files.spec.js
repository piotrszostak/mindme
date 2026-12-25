const { test, expect } = require('@playwright/test');
const { open, selText } = require('./helpers');

test.beforeEach(async ({ page }) => open(page));

/* Plik z treścią, której mapa nie pokazuje (akapit i nagłówek ##): nie może zniknąć z dysku bez zgody użytkownika. */
const MIXED = '# Plan\n\nAkapit, którego mapa nie pokazuje.\n\n## Nagłówek\n\n- a\n  - b\n';

/**
 * Podstawia okna wyboru pliku (File System Access API, Chrome/Edge). Plik „org” ma treść `md`;
 * zapisy trafiają do `window.__w.org` / `window.__w.nowy`. `window.__disk(tekst)` zmienia plik na dysku.
 */
const stubFiles = (page, md) =>
  page.evaluate(m => {
    window.__w = { org: [], nowy: [] };
    const disk = { org: { text: m, t: 1 }, nowy: { text: '', t: 1 } };
    window.__disk = text => (disk.org = { text, t: disk.org.t + 1 });
    const handle = name => ({
      name,
      getFile: async () => ({ text: async () => disk[name].text, lastModified: disk[name].t }),
      createWritable: async () => ({
        write: async d => {
          window.__w[name].push(d);
          disk[name].text = d;
        },
        close: async () => {},
      }),
    });
    window.showOpenFilePicker = async () => [handle('org')];
    window.showSaveFilePicker = async () => handle('nowy');
  }, md);

const writes = page => page.evaluate(() => window.__w);
/** otwórz plik przez (podstawione) okno wyboru i wymuś autozapis, który dziś rusza 0,5 s po otwarciu */
const openAndAutosave = page =>
  page.evaluate(async () => {
    await openFile();
    await autosave();
  });
const ask = page => page.locator('#ask');

test('plik z treścią spoza mapy: otwarcie niczego w nim nie zapisuje, autozapis tylko w przeglądarce', async ({
  page,
}) => {
  await stubFiles(page, MIXED);
  await openAndAutosave(page);
  expect(await writes(page)).toEqual({ org: [], nowy: [] });
  await expect(page.locator('#info')).toHaveText('Pominięto 2 linie spoza mapy – plik na dysku bez zmian');
  await expect(page.locator('#save')).toHaveText('✓ zapisano lokalnie');
  expect(await page.evaluate(() => localStorage.getItem('mm.md'))).toBe('# Plan\n\n- a\n  - b\n');
  await expect(ask(page)).toBeHidden();
});

test('plik bez takich linii (także z frontmatterem) zapisuje się sam, jak dotąd', async ({ page }) => {
  const md = '---\ntags: [a]\n---\n# Plan\n\n- a\n';
  await stubFiles(page, md);
  await openAndAutosave(page);
  expect((await writes(page)).org).toEqual([md]);
  await expect(page.locator('#save')).toHaveText('✓ zapisano w pliku');
  await expect(page.locator('#info')).not.toContainText('Pominięto');
});

test('licznik pominiętych linii: tylko niepuste linie spoza mapy, bez frontmattera; odmiana słowa „linia”', async ({
  page,
}) => {
  const skip = md => page.evaluate(m => parse(m).skip, md);
  expect(await skip('# T\n\n- a\n<!--layout:down-->\n   \n')).toBe(0);
  expect(await skip('---\ntags:\n  - x\n---\n# T\n- a\n')).toBe(0);
  expect(await skip(MIXED)).toBe(2);
  expect(await skip('---\nbez zamknięcia\n# T\n|a|b|\n')).toBe(3);
  expect(await page.evaluate(() => [1, 2, 5, 12, 22].map(skipInfo))).toEqual([
    'Pominięto 1 linię spoza mapy – plik na dysku bez zmian',
    'Pominięto 2 linie spoza mapy – plik na dysku bez zmian',
    'Pominięto 5 linii spoza mapy – plik na dysku bez zmian',
    'Pominięto 12 linii spoza mapy – plik na dysku bez zmian',
    'Pominięto 22 linie spoza mapy – plik na dysku bez zmian',
  ]);
});

test('Ctrl+S i :w przy takim pliku pytają: Zapisz jako nowy plik (domyślny) / Nadpisz / Anuluj', async ({ page }) => {
  await stubFiles(page, MIXED);
  await openAndAutosave(page);
  await page.keyboard.press('Control+s');
  await expect(ask(page)).toBeVisible();
  await expect(ask(page)).toContainText('Ten plik ma treść, której mapa nie pokazuje (2 linie). Zapis ją usunie.');
  await expect(ask(page).locator('button')).toHaveText(['Zapisz jako nowy plik', 'Nadpisz', 'Anuluj']);
  await expect(ask(page).locator('button').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(ask(page)).toBeHidden();

  await page.keyboard.press(':');
  await page.keyboard.type('w');
  await page.keyboard.press('Enter');
  await expect(ask(page)).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await writes(page)).toEqual({ org: [], nowy: [] });
});

test('Nadpisz: plik dostaje mapę, a dalej zapisuje się sam bez pytania', async ({ page }) => {
  await stubFiles(page, MIXED);
  await openAndAutosave(page);
  await page.keyboard.press('Control+s');
  await ask(page).getByRole('button', { name: 'Nadpisz' }).click();
  await expect(ask(page)).toBeHidden();
  await expect(page.locator('#save')).toHaveText('✓ zapisano w pliku');
  expect((await writes(page)).org).toEqual(['# Plan\n\n- a\n  - b\n']);

  await page.keyboard.press('Control+s');
  await expect(page.locator('#save')).toHaveText('✓ zapisano w pliku');
  await expect(ask(page)).toBeHidden();
  expect((await writes(page)).org).toHaveLength(2);
});

test('Zapisz jako nowy plik (Enter): zapis trafia do nowego pliku, oryginał zostaje nietknięty', async ({ page }) => {
  await stubFiles(page, MIXED);
  await openAndAutosave(page);
  await page.keyboard.press('Control+s');
  await expect(ask(page).locator('button').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(ask(page)).toBeHidden();
  await expect(page.locator('#save')).toHaveText('✓ zapisano w pliku');
  expect(await writes(page)).toEqual({ org: [], nowy: ['# Plan\n\n- a\n  - b\n'] });
  await page.evaluate(() => autosave());
  expect((await writes(page)).org).toEqual([]);
});

test('Zapisz jako nowy plik, ale okno zapisu anulowane: plik dalej czeka na decyzję', async ({ page }) => {
  await stubFiles(page, MIXED);
  await openAndAutosave(page);
  await page.evaluate(
    () => (window.showSaveFilePicker = async () => Promise.reject(new DOMException('', 'AbortError')))
  );
  await page.keyboard.press('Control+s');
  await expect(ask(page).locator('button').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(ask(page)).toBeHidden();
  await page.evaluate(() => autosave());
  expect(await writes(page)).toEqual({ org: [], nowy: [] });
  await page.keyboard.press('Control+s');
  await expect(ask(page)).toBeVisible();
});

test('Anuluj i Esc: nic się nie zapisuje, a klawisze znowu sterują mapą', async ({ page }) => {
  await stubFiles(page, MIXED);
  await openAndAutosave(page);
  await page.keyboard.press('Control+s');
  await ask(page).getByRole('button', { name: 'Anuluj' }).click();
  await expect(ask(page)).toBeHidden();
  await page.keyboard.press('Control+s');
  await expect(ask(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(ask(page)).toBeHidden();
  expect(await writes(page)).toEqual({ org: [], nowy: [] });
  await page.evaluate(() => go(first().children[0].id));
  await page.keyboard.press('l'); // vim: do dziecka
  expect(await selText(page)).toBe('b');
});

test('plik zmieniony na dysku: przeładowanie z nowymi liniami spoza mapy znowu wstrzymuje zapis do pliku', async ({
  page,
}) => {
  await stubFiles(page, '# Plan\n\n- a\n');
  await openAndAutosave(page);
  expect((await writes(page)).org).toHaveLength(1);
  await page.evaluate(() => window.__disk('# Plan\n\nDopisane w innym programie.\n\n- a\n- c\n'));
  await page.evaluate(async () => {
    await reloadIfChanged();
    await autosave();
  });
  expect(await page.evaluate(() => vis().map(n => n.text))).toEqual(['Plan', 'a', 'c']);
  expect((await writes(page)).org).toHaveLength(1);
  await expect(page.locator('#info')).toHaveText('Pominięto 1 linię spoza mapy – plik na dysku bez zmian');
});

/* Plik zmieniony na dysku (np. przez Syncthing), a mapa ma niezapisane zmiany: zapis nie może go nadpisać po cichu. */
const DISK_Q = 'Plik zmieniono na dysku (np. Syncthing albo inny program), a mapa ma niezapisane zmiany.';
/** zmiana tekstu pierwszego węzła, jak edycja (autozapis rusza po 0,5 s) */
const editFirst = (page, t) =>
  page.evaluate(x => {
    snap();
    first().children[0].text = x;
    changed();
  }, t);
const mapTexts = page => page.evaluate(() => vis().map(n => n.text));
/** otwarty plik „# Plan / a”, potem zmiana na dysku (dopisane „z”) i zmiana na mapie („a” → „b”) */
const conflict = async page => {
  await stubFiles(page, '# Plan\n\n- a\n');
  await openAndAutosave(page);
  await page.evaluate(() => window.__disk('# Plan\n\n- a\n- z\n'));
  await editFirst(page, 'b');
  await expect(ask(page)).toContainText(DISK_Q);
};

test.describe('plik zmieniony na dysku przy niezapisanych zmianach', () => {
  test('autozapis pyta zamiast nadpisywać: Zapisz jako nowy plik (domyślny) / Wczytaj z dysku / Nadpisz plik', async ({
    page,
  }) => {
    await conflict(page);
    await expect(ask(page).locator('button')).toHaveText(['Zapisz jako nowy plik', 'Wczytaj z dysku', 'Nadpisz plik']);
    expect((await writes(page)).org).toHaveLength(1);
  });

  test('Wczytaj z dysku: mapa z pliku, a Ctrl+Z przywraca własne zmiany', async ({ page }) => {
    await conflict(page);
    await ask(page).getByRole('button', { name: 'Wczytaj z dysku' }).click();
    expect(await mapTexts(page)).toEqual(['Plan', 'a', 'z']);
    expect((await writes(page)).org.every(w => !w.includes('- b'))).toBe(true);
    await page.keyboard.press('Control+z');
    expect(await mapTexts(page)).toEqual(['Plan', 'b']);
  });

  test('Nadpisz plik: plik dostaje mapę i dalej zapisuje się sam', async ({ page }) => {
    await conflict(page);
    await ask(page).getByRole('button', { name: 'Nadpisz plik' }).click();
    await expect(page.locator('#save')).toHaveText('✓ zapisano w pliku');
    expect((await writes(page)).org.at(-1)).toBe('# Plan\n\n- b\n');
    await editFirst(page, 'c');
    await expect(page.locator('#save')).toHaveText('✓ zapisano w pliku');
    expect((await writes(page)).org.at(-1)).toBe('# Plan\n\n- c\n');
  });

  test('Zapisz jako nowy plik: oba pliki zostają', async ({ page }) => {
    await conflict(page);
    await ask(page).locator('button').first().click();
    await expect(page.locator('#save')).toHaveText('✓ zapisano w pliku');
    expect((await writes(page)).nowy).toEqual(['# Plan\n\n- b\n']);
    expect((await writes(page)).org).toHaveLength(1);
  });

  test('Esc: plik bez zmian, kolejne zmiany bez pytania tylko w przeglądarce, Ctrl+S pyta znowu', async ({ page }) => {
    await conflict(page);
    await page.keyboard.press('Escape');
    await expect(ask(page)).toBeHidden();
    await editFirst(page, 'c');
    await expect(page.locator('#save')).toHaveText('⚠ plik zmieniony na dysku – Ctrl+S');
    await expect(ask(page)).toBeHidden();
    expect((await writes(page)).org).toHaveLength(1);
    expect(await page.evaluate(() => localStorage.getItem('mm.md'))).toBe('# Plan\n\n- c\n');
    await page.keyboard.press('Control+s');
    await expect(ask(page)).toContainText(DISK_Q);
  });

  test('przeładowanie co 2 s przy niezapisanych zmianach też pyta (bez okienka przeglądarki)', async ({ page }) => {
    await stubFiles(page, '# Plan\n\n- a\n');
    await openAndAutosave(page);
    await page.evaluate(() => {
      window.__disk('# Plan\n\n- a\n- z\n');
      dirty = true;
      window.confirm = () => {
        throw new Error('confirm');
      };
      reloadIfChanged();
    });
    await expect(ask(page)).toContainText(DISK_Q);
  });
});

/* Dwie karty (albo karta i aplikacja zainstalowana z przeglądarki) mają wspólny autozapis `mm.md`. */
const OTHER = '# Z innej karty\n\n- x\n';
test.describe('autozapis zmieniony w innej karcie', () => {
  test.beforeEach(async ({ page }) => {
    await page.evaluate(() => load('# Plan\n\n- a\n'));
    await expect(page.locator('#save')).toHaveText('✓ zapisano lokalnie');
  });

  test('karta bez niezapisanych zmian wczytuje mapę z innej karty sama', async ({ page }) => {
    await page.evaluate(v => {
      localStorage.setItem('mm.md', v);
      window.dispatchEvent(new StorageEvent('storage', { key: 'mm.md', newValue: v }));
    }, OTHER);
    expect(await mapTexts(page)).toEqual(['Z innej karty', 'x']);
    await expect(ask(page)).toBeHidden();
  });

  test('karta ze zmianami nie nadpisuje innej: pytanie; „Wczytaj tamtą wersję” i Ctrl+Z wraca do swojej', async ({
    page,
  }) => {
    await editFirst(page, 'moja');
    await page.evaluate(v => {
      localStorage.setItem('mm.md', v);
      window.dispatchEvent(new StorageEvent('storage', { key: 'mm.md', newValue: v }));
    }, OTHER);
    await expect(ask(page)).toContainText('Mapę zmieniono w innej karcie albo oknie aplikacji.');
    await expect(ask(page).locator('button')).toHaveText(['Wczytaj tamtą wersję', 'Zostaw moją']);
    expect(await page.evaluate(() => localStorage.getItem('mm.md'))).toBe(OTHER);
    await ask(page).locator('button').first().click();
    expect(await mapTexts(page)).toEqual(['Z innej karty', 'x']);
    await page.keyboard.press('Control+z');
    expect(await mapTexts(page)).toEqual(['Plan', 'moja']);
  });

  test('„Zostaw moją”: autozapis dostaje mapę tej karty', async ({ page }) => {
    await editFirst(page, 'moja');
    await page.evaluate(v => localStorage.setItem('mm.md', v), OTHER);
    await ask(page).getByRole('button', { name: 'Zostaw moją' }).click();
    await expect(page.locator('#save')).toHaveText('✓ zapisano lokalnie');
    expect(await page.evaluate(() => localStorage.getItem('mm.md'))).toBe('# Plan\n\n- moja\n');
  });
});

test('pamięć przeglądarki pełna: ostrzeżenie zamiast „zapisano lokalnie”', async ({ page }) => {
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('', 'QuotaExceededError');
    };
  });
  await editFirst(page, 'b');
  await expect(page.locator('#save')).toHaveText('⚠ nie zapisano w przeglądarce – zapisz plik (Ctrl+S)');
});

/* Przeglądarka bez File System Access API (Brave i Firefox na Androidzie): plik wybiera się przez <input type=file>,
   bez uchwytu – aplikacja nie widzi pliku na dysku, tylko jego treść z chwili wyboru. */
test.describe('otwieranie pliku bez okna wyboru pliku (input)', () => {
  const V1 = '# Zakupy\n\n- mleko\n- chleb\n';
  const V2 = '# Zakupy\n\n- mleko\n- masło\n  - extra\n'; /* „chleb” usunięty, dodane „masło” i „extra” */
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      delete window.showOpenFilePicker;
      delete window.showSaveFilePicker;
    });
    await open(page);
  });
  /** otwórz plik `name` z treścią `md` przez <input type=file> (jak ☰ → Otwórz) */
  const pick = async (page, name, md) => {
    const fc = page.waitForEvent('filechooser');
    await page.evaluate(() => void openFile());
    await (await fc).setFiles({ name, mimeType: 'text/markdown', buffer: Buffer.from(md) });
  };

  test('ponowne otwarcie pliku zmienionego w innym programie pokazuje nową treść, także po przeładowaniu', async ({
    page,
  }) => {
    await pick(page, 'zakupy.md', V1);
    await expect.poll(() => mapTexts(page)).toEqual(['Zakupy', 'mleko', 'chleb']);
    await expect(page.locator('#save')).toHaveText('✓ zapisano lokalnie');
    await editFirst(page, 'mleko 2%'); /* zmiana na mapie, potem plik zmieniony gdzie indziej */
    await pick(page, 'zakupy.md', V2);
    await expect.poll(() => mapTexts(page)).toEqual(['Zakupy', 'mleko', 'masło', 'extra']);
    await expect(page.locator('#save')).toHaveText('✓ zapisano lokalnie');
    await expect(ask(page)).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('mm.md'))).toBe(V2);
    await page.reload();
    await expect(page.locator('#info')).toContainText('round-trip OK');
    expect(await mapTexts(page)).toEqual(['Zakupy', 'mleko', 'masło', 'extra']);
  });

  test('otwarcie w widoku .md pokazuje treść pliku w polu tekstowym', async ({ page }) => {
    await pick(page, 'zakupy.md', V1);
    await expect.poll(() => mapTexts(page)).toEqual(['Zakupy', 'mleko', 'chleb']);
    await page.evaluate(() => toggleText());
    await pick(page, 'zakupy.md', V2);
    await expect.poll(() => page.locator('#txt').inputValue()).toBe(V2);
    await page.evaluate(() => toggleText());
    expect(await mapTexts(page)).toEqual(['Zakupy', 'mleko', 'masło', 'extra']);
  });

  test('górny pasek pokazuje nazwę wczytanego pliku; nowa mapa ją zdejmuje', async ({ page }) => {
    await pick(page, 'zakupy.md', V1);
    await expect(page.locator('#fnT')).toHaveText('zakupy.md');
    await editFirst(page, 'mleko 2%');
    await expect(page.locator('#fnT')).toHaveText('zakupy.md');
    await pick(page, 'lista.md', '# Inna\n');
    await expect(page.locator('#fnT')).toHaveText('lista.md');
    const dl = page.waitForEvent('download');
    await page.evaluate(() => save()); /* bez okna zapisu: pobranie pod nazwą otwartego pliku */
    expect((await dl).suggestedFilename()).toBe('lista.md');
    await page.evaluate(() => newMap('Szkic'));
    await expect(page.locator('#fnT')).toHaveText('Szkic.md');
    await page.evaluate(() => save());
    await expect(page.locator('#fnT')).toHaveText('mapa.md');
  });

  test('pole wyboru pliku czeka w stronie do wyboru (inaczej telefon może je sprzątnąć i wybór przepada)', async ({
    page,
  }) => {
    const fc = page.waitForEvent('filechooser');
    await page.evaluate(() => void openFile());
    await fc;
    expect(await page.evaluate(() => document.querySelectorAll('body > input[type=file]').length)).toBe(1);
    await (await fc).setFiles({ name: 'a.md', mimeType: 'text/markdown', buffer: Buffer.from('# A\n') });
    await expect.poll(() => mapTexts(page)).toEqual(['A']);
    expect(await page.evaluate(() => document.querySelectorAll('body > input[type=file]').length)).toBe(0);
  });
});

/* Widok Markdown: okienko „Linie, których mapa nie pokaże” wymienia te linie (numer i treść), żeby było wiadomo, co zniknie. */
const PHONE_MD =
  '# Nowa mapa\n<!--style:{"gapX":100,"gapY":20,"gapTree":100}-->\n\nEjejel\n- hrud\n- JFK\'s\n- jako tako\n    - JFK\'s\nDisks';
/** wejście w widok .md z tekstem `md` i próba powrotu do mapy (okienko zostaje otwarte) */
const textThenBack = async (page, md) => {
  await page.evaluate(() => toggleText());
  await page.fill('#txt', md);
  await page.evaluate(() => void toggleText());
  await expect(ask(page)).toBeVisible();
};
const lostItems = page => page.locator('#askl li');

/* Cały przepływ z prośby użytkownika (2026-12-12): otwórz plik1.md, połącz węzły, Ctrl+S, otwórz ponownie – zmiany są. */
test.describe('zapis do otwartego pliku: otwórz, połącz węzły, Ctrl+S, otwórz ponownie', () => {
  const P1 = '# Plan\n\n- a\n- b\n';
  const link = page =>
    page.evaluate(() => {
      const ns = allNodes();
      sel = ns.find(n => n.text === 'a').id;
      connect(ns.find(n => n.text === 'b').id);
    });
  const LINKED = /^# Plan\n\n- a <!--id:\w+--> <!--rel:\w+-->\n- b <!--id:\w+-->\n$/;

  test('z dostępem do plików (Chrome, Edge): prawdziwy plik na dysku nadpisany w miejscu', async ({ page }) => {
    /* prawdziwy plik w prywatnym systemie plików strony (OPFS) – ten sam uchwyt i zapis co plik z okna „Otwórz” */
    const usePlik = () =>
      page.evaluate(async () => {
        const h = await (await navigator.storage.getDirectory()).getFileHandle('plik1.md', { create: true });
        window.showOpenFilePicker = async () => [h];
        window.showSaveFilePicker = async () => {
          throw new Error('zapis nie może pytać o nowy plik');
        };
      });
    /* w trakcie zapisu przeglądarka podmienia plik – wtedy chwilowo go nie ma (pusty wynik, poll spróbuje znowu) */
    const disk = () =>
      page.evaluate(async () =>
        (await (await navigator.storage.getDirectory()).getFileHandle('plik1.md'))
          .getFile()
          .then(f => f.text())
          .catch(() => '')
      );
    await usePlik();
    await page.evaluate(async m => {
      const w = await (await (await navigator.storage.getDirectory()).getFileHandle('plik1.md')).createWritable();
      await w.write(m);
      await w.close();
    }, P1);
    await page.evaluate(() => openFile());
    await expect.poll(() => mapTexts(page)).toEqual(['Plan', 'a', 'b']);
    await link(page);
    await expect.poll(disk).toMatch(LINKED); /* autozapis – bez Ctrl+S */
    await page.keyboard.press('Control+s');
    await expect(page.locator('#save')).toHaveText('✓ zapisano w pliku');
    await expect.poll(disk).toMatch(LINKED);

    /* następne otwarcie (nowa sesja, pusta pamięć przeglądarki) – połączenie wczytane z pliku */
    await page.evaluate(() => localStorage.removeItem('mm.md'));
    await page.reload();
    await expect(page.locator('#info')).toContainText('round-trip OK');
    await usePlik();
    await page.evaluate(() => openFile());
    await expect.poll(() => mapTexts(page)).toEqual(['Plan', 'a', 'b']);
    expect(await page.evaluate(() => serialize(root))).toMatch(LINKED);
    expect(await page.evaluate(() => allNodes().find(n => n.text === 'a').rel?.length)).toBe(1);
  });

  test('bez dostępu do plików (Firefox, Brave, Android): Ctrl+S pobiera kopię pod nazwą otwartego pliku', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      delete window.showOpenFilePicker;
      delete window.showSaveFilePicker;
    });
    await open(page);
    const fc = page.waitForEvent('filechooser');
    await page.evaluate(() => void openFile());
    await (await fc).setFiles({ name: 'plik1.md', mimeType: 'text/markdown', buffer: Buffer.from(P1) });
    await expect.poll(() => mapTexts(page)).toEqual(['Plan', 'a', 'b']);
    await link(page);
    const dl = page.waitForEvent('download');
    await page.keyboard.press('Control+s');
    const d = await dl;
    expect(d.suggestedFilename()).toBe('plik1.md');
    expect(require('fs').readFileSync(await d.path(), 'utf8')).toMatch(LINKED);
    await expect(page.locator('#save')).toHaveText('✓ pobrano plik1.md');
  });
});

/* decyzja 2026-12-12: bez dostępu do plików pobranie mówi wprost, że to kopia, a raz podpowiada, jak nadpisać oryginał */
test.describe('bez dostępu do plików: komunikat po pobraniu kopii', () => {
  const noAccess = page =>
    page.addInitScript(() => {
      delete window.showOpenFilePicker;
      delete window.showSaveFilePicker;
    });
  const pickP1 = async page => {
    const fc = page.waitForEvent('filechooser');
    await page.evaluate(() => void openFile());
    await (await fc).setFiles({ name: 'plik1.md', mimeType: 'text/markdown', buffer: Buffer.from('# Plan\n\n- a\n') });
    await expect.poll(() => page.evaluate(() => S()?.n.text)).toBe('Plan');
  };
  const saveDl = async page => {
    const dl = page.waitForEvent('download');
    await page.keyboard.press('Control+s');
    await dl;
  };
  const infoBar = page => page.locator('#info');

  test('otwarty plik: „pobrano kopię … – oryginał bez zmian”, podpowiedź tylko za pierwszym razem', async ({
    page,
  }) => {
    await noAccess(page);
    await open(page);
    await pickP1(page);
    await saveDl(page);
    await expect(infoBar(page)).toHaveText(
      'pobrano kopię plik1.md – oryginał bez zmian · ta przeglądarka nie nadpisuje plików; w Chrome i Edge zapis trafia do oryginału'
    );
    await saveDl(page);
    await expect(infoBar(page)).toHaveText('pobrano kopię plik1.md – oryginał bez zmian');
  });

  test('mapa bez otwartego pliku: zwykłe „pobrano mapa.md”, bez słowa o oryginale', async ({ page }) => {
    await noAccess(page);
    await open(page);
    await saveDl(page);
    await expect(infoBar(page)).toHaveText('pobrano mapa.md');
    await saveDl(page); /* drugi zapis to dalej mapa bez pliku, nie „kopia” */
    await expect(infoBar(page)).toHaveText('pobrano mapa.md');
  });

  test.describe('Firefox', () => {
    test.use({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0' });
    test('podpowiedź: ustawienie „Zawsze pytaj, gdzie zapisać pliki”', async ({ page }) => {
      await noAccess(page);
      await open(page);
      await pickP1(page);
      await saveDl(page);
      await expect(infoBar(page)).toHaveText(
        'pobrano kopię plik1.md – oryginał bez zmian · żeby nadpisać oryginał: Ustawienia → „Zawsze pytaj, gdzie zapisać pliki” i wskaż ten plik'
      );
    });
  });

  test.describe('Brave', () => {
    test('podpowiedź: flaga dostępu do plików', async ({ page }) => {
      await noAccess(page);
      await page.addInitScript(() =>
        Object.defineProperty(navigator, 'brave', { value: { isBrave: async () => true } })
      );
      await open(page);
      await pickP1(page);
      await saveDl(page);
      await expect(infoBar(page)).toHaveText(
        'pobrano kopię plik1.md – oryginał bez zmian · żeby zapisywać w oryginale: włącz brave://flags/#file-system-access-api'
      );
    });
  });

  test.describe('Android', () => {
    test.use({
      userAgent: 'Mozilla/5.0 (Android 14; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0',
    });
    test('podpowiedź: telefon nie nadpisze oryginału', async ({ page }) => {
      await noAccess(page);
      await open(page);
      await pickP1(page);
      await saveDl(page);
      await expect(infoBar(page)).toHaveText(
        'pobrano kopię plik1.md – oryginał bez zmian · przeglądarka na telefonie nie nadpisuje plików'
      );
    });
  });
});

test.describe('widok Markdown: okienko wymienia znikające linie', () => {
  test('lista linii spoza mapy: numer linii i treść, najwyżej kilka pierwszych; układ i styl mapy bez zmian', async ({
    page,
  }) => {
    const sl = (md, max) => page.evaluate(([m, x]) => skipList(m, x), [md, max]);
    expect(await sl(PHONE_MD)).toEqual({
      n: 2,
      lines: [
        { no: 4, t: 'Ejejel' },
        { no: 9, t: 'Disks' },
      ],
    });
    expect(await sl('# T\n- a\n')).toEqual({ n: 0, lines: [] });
    /* frontmatter się nie liczy, ale numery linii są liczone od początku tekstu; `---` dalej w tekście to zwykła linia */
    expect(await sl('---\ntags: [a]\n---\n---\n# T\n  wcięta\n- a\n  dalszy ciąg\n|x|')).toEqual({
      n: 3,
      lines: [
        { no: 4, t: '---' },
        { no: 6, t: 'wcięta' },
        { no: 9, t: '|x|' },
      ],
    });
    /* frontmatter bez zamknięcia to zwykłe linie; układ i styl pod drugą mapą też znikają */
    expect(await sl('---\n# A\n# B\n<!--layout:down-->')).toEqual({
      n: 2,
      lines: [
        { no: 1, t: '---' },
        { no: 4, t: '<!--layout:down-->' },
      ],
    });
    const many = '# T\n' + Array.from({ length: 8 }, (_, i) => `akapit ${i + 1}`).join('\n');
    expect(await sl(many, 3)).toEqual({
      n: 8,
      lines: [
        { no: 2, t: 'akapit 1' },
        { no: 3, t: 'akapit 2' },
        { no: 4, t: 'akapit 3' },
      ],
    });
    await page.evaluate(() => load('# M\n<!--layout:down-->\n<!--style:{"gapX":77}-->\n- a\n'));
    await sl(many);
    expect(await page.evaluate(() => [dir, ST.gapX])).toEqual(['down', 77]);
  });

  test('okienko przy wyjściu z widoku .md pokazuje znikające linie z numerami', async ({ page }) => {
    await textThenBack(page, PHONE_MD);
    await expect(ask(page)).toContainText('Linie, których mapa nie pokaże (2), znikną.');
    await expect(lostItems(page)).toHaveText(['4Ejejel', '9Disks']);
    await expect(lostItems(page).locator('.no')).toHaveText(['4', '9']);
    await expect(ask(page).locator('button')).toHaveText(['Wróć do tekstu', 'Zamknij mimo to']);
    await page.keyboard.press('Escape');
    await expect(ask(page)).toBeHidden();
    /* następne pytanie bez listy nie pokazuje starych linii */
    await page.evaluate(() => void ask('Inne pytanie', ['OK']));
    await expect(lostItems(page)).toHaveCount(0);
    await expect(page.locator('#askl')).toBeHidden();
  });

  test('wiele linii: pierwsze 5 i „…i jeszcze N”; długie ucięte z „…”; tekst wstawiony dosłownie', async ({ page }) => {
    const long = 'Bardzo długi akapit '.repeat(10).trim();
    const md = ['# T', '<img src=x onerror="window.__x=1">', long, 'c', 'd', 'e', 'f', 'g'].join('\n');
    await textThenBack(page, md);
    await expect(ask(page)).toContainText('(7)');
    await expect(lostItems(page)).toHaveCount(6);
    await expect(lostItems(page).nth(0)).toHaveText('2<img src=x onerror="window.__x=1">');
    expect(await ask(page).locator('img').count()).toBe(0);
    const t = await lostItems(page).nth(1).locator('.tx').textContent();
    expect(t.length).toBeLessThan(long.length);
    expect(t.endsWith('…')).toBe(true);
    expect(long.startsWith(t.slice(0, -1))).toBe(true);
    await expect(lostItems(page).nth(5)).toHaveText('…i jeszcze 2');
  });

  test('zapis w widoku .md z takimi liniami: to samo okienko z listą', async ({ page }) => {
    await page.evaluate(() => toggleText());
    await page.fill('#txt', PHONE_MD);
    await page.keyboard.press('Control+s');
    await expect(ask(page).locator('button')).toHaveText(['Wróć do tekstu', 'Zapisz mimo to']);
    await expect(lostItems(page)).toHaveText(['4Ejejel', '9Disks']);
  });
});

test.describe('okienko znikających linii na telefonie', () => {
  test.use({ viewport: { width: 412, height: 839 }, hasTouch: true, isMobile: true });

  test('mieści się na ekranie, długie linie nie poszerzają okienka', async ({ page }) => {
    const md = ['# T', 'x'.repeat(200), 'Bardzo długi akapit '.repeat(10), 'c', 'd', 'e', 'f', 'g'].join('\n');
    await textThenBack(page, md);
    const r = await ask(page).evaluate(d => {
      const b = d.getBoundingClientRect();
      return {
        l: b.left,
        r: b.right,
        t: b.top,
        b: b.bottom,
        sw: d.scrollWidth,
        cw: d.clientWidth,
        W: innerWidth,
        H: innerHeight,
      };
    });
    expect(r.l).toBeGreaterThanOrEqual(0);
    expect(r.r).toBeLessThanOrEqual(r.W);
    expect(r.t).toBeGreaterThanOrEqual(0);
    expect(r.b).toBeLessThanOrEqual(r.H);
    expect(r.sw).toBeLessThanOrEqual(r.cw);
    for (const b of await ask(page).locator('button').all()) await expect(b).toBeInViewport({ ratio: 1 });
    await expect(lostItems(page)).toHaveCount(6);
  });
});

/* „Nowa mapa” zastępowała bieżącą bez pytania (persony 2026-12-03, znane problemy 2; decyzja 2026-12-05):
   pytanie tylko, gdy coś zginie – mapa bez pliku (nie startowa, nie pusta) albo niezapisane zmiany w pliku */
test.describe('„Nowa mapa”: pytanie, gdy coś zginie', () => {
  const MAP = '# Moja\n\n- a\n- b\n';
  const rootText = page => page.evaluate(() => root.children[0].text);

  test('mapa startowa i pusta nowa mapa: bez pytania', async ({ page }) => {
    await page.evaluate(() => newMapAsk(''));
    await expect(ask(page)).toBeHidden();
    expect(await rootText(page)).toBe('Nowa mapa');
    await page.evaluate(() => newMapAsk('Druga'));
    await expect(ask(page)).toBeHidden();
    expect(await rootText(page)).toBe('Druga');
  });

  test('mapa bez pliku: „Anuluj” zostawia, „Zastąp” zastępuje, Ctrl+Z przywraca', async ({ page }) => {
    await page.evaluate(m => load(m), MAP);
    void page.evaluate(() => newMapAsk(''));
    await expect(ask(page)).toBeVisible();
    await expect(ask(page)).toContainText('nie jest zapisana w pliku');
    await expect(ask(page).locator('button')).toHaveText(['Zapisz jako plik…', 'Zastąp', 'Anuluj']);
    await ask(page).getByRole('button', { name: 'Anuluj' }).click();
    await expect(ask(page)).toBeHidden();
    expect(await rootText(page)).toBe('Moja');
    void page.evaluate(() => newMapAsk(''));
    await ask(page).getByRole('button', { name: 'Zastąp' }).click();
    await expect.poll(() => rootText(page)).toBe('Nowa mapa');
    await page.evaluate(() => undo());
    expect(await rootText(page)).toBe('Moja');
  });

  test('„Zapisz jako plik…”: zapis do nowego pliku, potem nowa mapa; przerwany wybór pliku – mapa zostaje', async ({
    page,
  }) => {
    await stubFiles(page, '');
    await page.evaluate(m => load(m), MAP);
    await page.evaluate(
      () => (window.showSaveFilePicker = async () => Promise.reject(new DOMException('', 'AbortError')))
    );
    void page.evaluate(() => newMapAsk(''));
    await ask(page).getByRole('button', { name: 'Zapisz jako plik…' }).click();
    await expect(ask(page)).toBeHidden();
    expect(await rootText(page)).toBe('Moja');
    await stubFiles(page, '');
    void page.evaluate(() => newMapAsk(''));
    await ask(page).getByRole('button', { name: 'Zapisz jako plik…' }).click();
    await expect.poll(() => rootText(page)).toBe('Nowa mapa');
    expect((await writes(page)).nowy.at(-1)).toContain('# Moja');
  });

  test('plik zapisany: bez pytania; niezapisane zmiany w pliku: pytanie', async ({ page }) => {
    await stubFiles(page, MAP);
    await openAndAutosave(page);
    await page.evaluate(() => newMapAsk('X'));
    await expect(ask(page)).toBeHidden();
    expect(await rootText(page)).toBe('X');
    await openAndAutosave(page);
    await page.evaluate(() => {
      fhConflict = true; /* zapis czeka na decyzję – zmiany nie są w pliku */
      snap();
      root.children[0].text = 'Zmiana';
      changed();
    });
    void page.evaluate(() => newMapAsk(''));
    await expect(ask(page)).toBeVisible();
    await expect(ask(page)).toContainText('niezapisane zmiany');
    await ask(page).getByRole('button', { name: 'Anuluj' }).click();
    await expect(ask(page)).toBeHidden();
    expect(await rootText(page)).toBe('Zmiana');
  });

  test('nowa mapa na środku widoku, nie w rogu', async ({ page }) => {
    await page.evaluate(() => newMapAsk(''));
    const r = await page.evaluate(() => {
      const b = document.querySelector('#sv .node rect, #sv g[data-id] rect').getBoundingClientRect(),
        v = $('sv').getBoundingClientRect();
      return { dx: b.x + b.width / 2 - (v.x + v.width / 2), dy: b.y + b.height / 2 - (v.y + v.height / 2) };
    });
    expect(Math.abs(r.dx)).toBeLessThan(80);
    expect(Math.abs(r.dy)).toBeLessThan(80);
  });
});

/* 4.7 (decyzja 2026-12-20): „Nowa mapa” = okienko z listą szablonów; lista po angielsku, węzły po polsku;
   szablon zastępuje mapę jak dotąd; po utworzeniu edycja korzenia */
test.describe('4.7 Szablony przy nowej mapie', () => {
  /** treść mapy bez znaczników (styl, układ) */
  const md = page => page.evaluate(() => serialize(root).replace(/<!--.*?-->\n?/g, ''));
  /* od 8.0 szablony to rozszerzenie – tu włączone; wyłączone sprawdza test na końcu */
  test.beforeEach(async ({ page }) => page.evaluate(() => extOn('tpl') || extToggle('tpl')));
  /** szablon po nazwie listy (wariant retrospektywy – druga nazwa) */
  const build = (page, n, v = '') =>
    page.evaluate(
      ([n, v]) => {
        const t = TPL.find(x => x.n === n);
        newMap('', (v ? t.v.find(x => x.n === v) : t).m());
        return serialize(root).replace(/<!--.*?-->\n?/g, '');
      },
      [n, v]
    );

  test('treść szablonów: SWOT, łańcuch 5 Whys, trzy retrospektywy; zapis i odczyt bez strat', async ({ page }) => {
    expect(await build(page, 'SWOT')).toBe('# SWOT\n\n- Mocne strony\n- Słabe strony\n- Szanse\n- Zagrożenia\n');
    expect(await build(page, '5 Whys')).toBe(
      '# Problem\n\n- Dlaczego?\n  - Dlaczego?\n    - Dlaczego?\n      - Dlaczego?\n' +
        '        - Dlaczego?\n          - Przyczyna źródłowa\n'
    );
    const R = 'Retrospective';
    expect(await build(page, R, 'Went well / Improve / Actions')).toBe(
      '# Retrospektywa\n\n- Co poszło dobrze\n- Co poprawić\n- Działania\n'
    );
    expect(await build(page, R, 'Start / Stop / Continue')).toBe(
      '# Retrospektywa\n\n- Zacząć\n- Przestać\n- Kontynuować\n'
    );
    expect(await build(page, R, 'Mad / Sad / Glad')).toBe('# Retrospektywa\n\n- Złość\n- Smutek\n- Radość\n');
    for (const t of await page.evaluate(() => TPL.flatMap(x => (x.v || [x]).map(y => serialize(forest([y.m()]))))))
      expect(await page.evaluate(s => serialize(parse(s)), t)).toBe(t);
  });

  test('okienko: lista, Enter = pusta mapa z edycją korzenia; Esc nic nie zmienia', async ({ page }) => {
    const before = await md(page);
    void page.evaluate(() => newMapPick());
    await expect(ask(page).locator('button')).toHaveText(['Pusta mapa', 'SWOT', '5 Whys', 'Retrospective …', 'Anuluj']);
    await page.keyboard.press('Escape');
    await expect(ask(page)).toBeHidden();
    expect(await md(page)).toBe(before);
    void page.evaluate(() => newMapPick());
    await expect(ask(page)).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(ask(page)).toBeHidden();
    await expect(page.locator('#ed')).toBeVisible();
    await page.keyboard.press('Escape');
    expect(await md(page)).toBe('# Nowa mapa\n\n');
  });

  test('strzałki i j / k przesuwają wybór; SWOT z edycją korzenia; Ctrl+Z wraca', async ({ page }) => {
    const before = await md(page);
    void page.evaluate(() => newMapPick());
    await expect(ask(page)).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('j');
    await page.keyboard.press('k');
    await expect(ask(page).getByRole('button', { name: 'SWOT' })).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp'); /* z góry na dół listy */
    await expect(ask(page).getByRole('button', { name: 'Anuluj' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.locator('#ed')).toBeVisible();
    await page.keyboard.type('SWOT: nowa praca');
    await page.keyboard.press('Enter');
    await expect.poll(() => md(page)).toMatch(/^# SWOT: nowa praca\n\n- Mocne strony\n/);
    await page.evaluate(() => {
      undo();
      undo();
    });
    expect(await md(page)).toBe(before);
  });

  test('Retrospective …: drugie okienko z wariantami; Esc zamyka wszystko', async ({ page }) => {
    const before = await md(page);
    void page.evaluate(() => newMapPick());
    await ask(page).getByRole('button', { name: 'Retrospective …' }).click();
    await expect(ask(page).locator('button')).toHaveText([
      'Went well / Improve / Actions',
      'Start / Stop / Continue',
      'Mad / Sad / Glad',
      'Anuluj',
    ]);
    await page.keyboard.press('Escape');
    await expect(ask(page)).toBeHidden();
    expect(await md(page)).toBe(before);
    void page.evaluate(() => newMapPick());
    await ask(page).getByRole('button', { name: 'Retrospective …' }).click();
    await ask(page).getByRole('button', { name: 'Start / Stop / Continue' }).click();
    await expect(page.locator('#ed')).toBeVisible();
    await page.keyboard.press('Escape');
    expect(await md(page)).toBe('# Retrospektywa\n\n- Zacząć\n- Przestać\n- Kontynuować\n');
  });

  test('mapa bez pliku: najpierw szablon, potem pytanie o zapis; „Anuluj” zostawia mapę', async ({ page }) => {
    await page.evaluate(() => load('# Moja\n\n- a\n'));
    void page.evaluate(() => newMapPick());
    await ask(page).getByRole('button', { name: 'SWOT' }).click();
    await expect(ask(page)).toContainText('nie jest zapisana w pliku');
    await ask(page).getByRole('button', { name: 'Anuluj' }).click();
    await expect(ask(page)).toBeHidden();
    await expect(page.locator('#ed')).toBeHidden();
    expect(await md(page)).toBe('# Moja\n\n- a\n');
    void page.evaluate(() => newMapPick());
    await ask(page).getByRole('button', { name: 'SWOT' }).click();
    await ask(page).getByRole('button', { name: 'Zastąp' }).click();
    await expect(page.locator('#ed')).toBeVisible();
    await page.keyboard.press('Escape');
    expect(await md(page)).toMatch(/^# SWOT\n/);
  });

  test('8.0 rozszerzenie wyłączone: „Nowa mapa” od razu pusta z edycją korzenia, bez listy', async ({ page }) => {
    await page.evaluate(() => extToggle('tpl'));
    expect(await page.evaluate(() => extOn('tpl'))).toBe(false);
    await page.evaluate(() => load('# Moja\n\n- a\n'));
    void page.evaluate(() => newMapPick());
    await expect(ask(page)).toContainText('nie jest zapisana w pliku'); /* pytanie o zapis zostaje */
    await expect(ask(page).locator('button')).toHaveText(['Zapisz jako plik…', 'Zastąp', 'Anuluj']);
    await ask(page).getByRole('button', { name: 'Zastąp' }).click();
    await expect(page.locator('#ed')).toBeVisible();
    await page.keyboard.type('Temat');
    await page.keyboard.press('Enter');
    await expect.poll(() => md(page)).toBe('# Temat\n\n');
  });
});
