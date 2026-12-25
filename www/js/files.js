/* Pliki (otwórz/zapisz/autozapis), widok tekstowy Markdown, tryb jasny / ciemny. */
/* ---- pliki i autozapis ---- */
/** zapis do pliku czeka na decyzję: plik zmieniono na dysku, a mapa ma niezapisane zmiany (zob. `diskAsk`) */
let fhConflict = false;
/** czas zmiany otwartego pliku przy ostatnim odczycie albo zapisie */
let lastMod = 0;
/** @type {string | null} autozapis, który ta karta ostatnio zapisała albo wczytała; inny w pamięci = zapis z innej karty */
let lsLast = null;
const DISK_Q = 'Plik zmieniono na dysku (np. Syncthing albo inny program), a mapa ma niezapisane zmiany.';
/** stan zapisu (kropka zapisu na telefonie, 2026-11-30): `file` – zapisano w pliku, `local` – tylko w pamięci przeglądarki,
 * `dirty` – zmiany czekają na zapis, `err` – nie zapisano (błąd, brak miejsca, zmiana na dysku albo w innej karcie)
 * @typedef {'file' | 'local' | 'dirty' | 'err'} SaveK */
/** @type {SaveK} */
let saveK = 'local';
/** stan zapisu: napis w pasku stanu i kropka przy nazwie pliku @param {SaveK} k @param {string} t */
function saveMsg(k, t) {
  saveK = k;
  $('save').textContent = t;
  dotSync();
}
/** @returns {Promise<void>} */
async function autosave() {
  if (dnd) {
    clearTimeout(timer);
    timer = setTimeout(autosave, 500);
    return;
  }
  const md = serialize(root),
    ls = await toStorage(md);
  if (ls === 'other') return; /* mapa z innej karty: rozstrzyga pytanie */
  const toFile = !!fh && !fhSkip && !fhConflict; /* plik z liniami spoza mapy czeka na „Nadpisz” (zob. save) */
  if (fh && toFile) {
    try {
      const c = await diskChange(md);
      if (c) return diskAsk(c);
      const w = await fh.createWritable();
      await w.write(md);
      await w.close();
      lastMod = (await fh.getFile()).lastModified;
    } catch (e) {
      saveMsg('err', '⚠ błąd zapisu pliku');
      return;
    }
  }
  if (toFile || (!fh && ls === 'ok')) dirty = false;
  if (toFile) saveMsg('file', '✓ zapisano w pliku');
  else if (ls === 'full') saveMsg('err', '⚠ nie zapisano w przeglądarce – zapisz plik (Ctrl+S)');
  else if (fhConflict) saveMsg('err', '⚠ plik zmieniony na dysku – Ctrl+S');
  else saveMsg('local', '✓ zapisano lokalnie');
}
/**
 * Autozapis w pamięci przeglądarki. Bez otwartego pliku to jedyna kopia mapy, więc zapis z innej karty
 * (albo okna aplikacji) nie może zniknąć po cichu – wtedy pytanie.
 * @param {string} md @returns {Promise<'ok' | 'full' | 'other'>} `full` – brak miejsca, `other` – czeka na decyzję
 */
async function toStorage(md) {
  try {
    const cur = localStorage.getItem('mm.md');
    if (!fh && cur !== null && cur !== lsLast && cur !== md) {
      if (askRes) return 'other'; /* inne pytanie otwarte – zapytamy przy następnym zapisie */
      const c = await ask('Mapę zmieniono w innej karcie albo oknie aplikacji.', [
        'Wczytaj tamtą wersję',
        'Zostaw moją',
      ]);
      const v = localStorage.getItem('mm.md');
      if (c === 0 && v !== null) {
        lsLast = v;
        fhName = '';
        load(v);
        info('wczytano mapę z innej karty · Ctrl+Z przywraca twoją', false, { t: 'Przywróć moją', f: undo });
      }
      if (c !== 1) {
        if (c < 0) saveMsg('err', '⚠ mapa zmieniona w innej karcie');
        return 'other';
      }
    }
    localStorage.setItem('mm.md', md);
    lsLast = md;
    return 'ok';
  } catch (e) {
    return 'full';
  }
}
/* inna karta zapisała mapę: karta bez otwartego pliku i bez niezapisanych zmian wczytuje ją od razu;
   przy niezapisanych zmianach rozstrzyga pytanie w `toStorage` */
window.addEventListener('storage', e => {
  if (e.key !== 'mm.md' || e.newValue === null || fh || dirty || editing || tv || askRes) return;
  const v = e.newValue;
  if (v === serialize(root)) return void (lsLast = v);
  lsLast = v;
  fhName = '';
  load(v);
  info('wczytano mapę zmienioną w innej karcie');
});
/** otwarty plik zmieniony na dysku od ostatniego odczytu albo zapisu (tę samą treść pomija)
 * @param {string} md bieżąca mapa @returns {Promise<{ t: string, mod: number } | null>} */
async function diskChange(md) {
  if (!fh) return null;
  const f = await fh.getFile();
  if (f.lastModified <= lastMod) return null;
  const t = await f.text();
  if (t !== md) return { t, mod: f.lastModified };
  lastMod = f.lastModified;
  return null;
}
/** plik zmieniony na dysku: bez niezapisanych zmian – wczytaj; z nimi – zapytaj, a do decyzji nie zapisuj do pliku
 * @param {{ t: string, mod: number }} c @returns {Promise<void>} */
async function diskAsk(c) {
  if (!dirty) {
    lastMod = c.mod;
    if (!loadFile(c.t)) info('przeładowano zmiany z pliku');
    return;
  }
  fhConflict = true;
  saveMsg('err', '⚠ plik zmieniony na dysku – Ctrl+S');
  if (askRes) return; /* inne pytanie otwarte – zapytamy przy Ctrl+S */
  const k = await ask(DISK_Q, ['Zapisz jako nowy plik', 'Wczytaj z dysku', 'Nadpisz plik']);
  if (k < 0 || !fh) return;
  if (k === 0) return void (await saveNew());
  const f = await fh.getFile();
  lastMod = f.lastModified;
  fhConflict = false;
  if (k === 2) return autosave();
  if (!loadFile(await f.text()))
    info('wczytano plik z dysku · Ctrl+Z przywraca twoje zmiany', false, { t: 'Przywróć moje', f: undo });
}
/** otwarty plik zmieniony na dysku (np. w innym programie) → wczytaj go ponownie albo zapytaj; sprawdzane co 2 s */
async function reloadIfChanged() {
  if (!fh || editing || fhConflict || askRes) return;
  try {
    const c = await diskChange(serialize(root));
    if (c) await diskAsk(c);
  } catch (e) {}
}
setInterval(reloadIfChanged, 2000);
async function save() {
  if (editing) endEdit();
  if (tv) {
    if (!(await textLossOk('Zapisz mimo to'))) return;
    mdLive();
  }
  fhConflict = false; /* Ctrl+S sprawdza plik na dysku od nowa (i pyta, jeśli się zmienił) */
  if (fh && fhSkip) {
    const c = await ask(
      `Ten plik ma treść, której mapa nie pokazuje (${fhSkip} ${lin(fhSkip, 'linia')}). Zapis ją usunie.`,
      ['Zapisz jako nowy plik', 'Nadpisz', 'Anuluj']
    );
    if (c === 1) {
      fhSkip = 0;
      return autosave();
    }
    if (c === 0) return saveNew();
    return;
  }
  return fh ? autosave() : saveNew();
}
/** zapis do nowego pliku: okno zapisu (Chrome/Edge), a bez niego pobranie `mapa.md`
 * @returns {Promise<boolean>} false – wybór pliku przerwany */
async function saveNew() {
  if (window.showSaveFilePicker) {
    try {
      fh = await window.showSaveFilePicker({
        suggestedName: 'mapa.md',
        types: [{ accept: { 'text/markdown': ['.md'] } }],
      });
      fhName = '';
      fhSkip = 0;
      fhConflict = false;
      /* plik wybrany do zapisu to nie „zmiana na dysku” – bez tego świeżo utworzony (pusty, nowszy od `lastMod`)
         wywoływał pytanie o plik zmieniony na dysku (2026-12-05) */
      lastMod = (await fh.getFile()).lastModified;
      bvtSync(); /* nazwa nowego pliku na przełączniku widoku (telefon) */
      await autosave();
      return true;
    } catch (e) {
      if (isAbort(e)) return false;
    }
  }
  const copy = !!fhName && fhName === fhOpened; /* kopia otwartego pliku, nie nowa mapa */
  fhName ||= 'mapa.md'; /* pobranie pod nazwą otwartego pliku */
  dl(new Blob([serialize(root)], { type: 'text/markdown' }), fhName);
  saveMsg('local', '✓ pobrano ' + fhName);
  if (!copy) info('pobrano ' + fhName);
  else {
    /* decyzja 2026-12-12: wprost, że oryginał się nie zmienił; jak go nadpisać – raz na otwarcie strony */
    info(`pobrano kopię ${fhName} – oryginał bez zmian` + (copyTipShown ? '' : ' · ' + copyTip()));
    copyTipShown = true;
  }
  bvtSync();
  return true;
}
/** nazwa pliku otwartego bez uchwytu – jego zapis to pobranie kopii */
let fhOpened = '';
let copyTipShown = false;
/** jak w tej przeglądarce zapisać do oryginału (przeglądarka bez dostępu do plików) */
function copyTip() {
  const ua = navigator.userAgent;
  if (/Android|iPhone|iPad/.test(ua)) return 'przeglądarka na telefonie nie nadpisuje plików';
  if ('brave' in navigator) return 'żeby zapisywać w oryginale: włącz brave://flags/#file-system-access-api';
  if (/Firefox\//.test(ua))
    return 'żeby nadpisać oryginał: Ustawienia → „Zawsze pytaj, gdzie zapisać pliki” i wskaż ten plik';
  return 'ta przeglądarka nie nadpisuje plików; w Chrome i Edge zapis trafia do oryginału';
}
/** forma słowa „linia” po liczbie @param {number} n @param {'linia' | 'linię'} one forma dla 1 */
const lin = (n, one) => pl(n, one, 'linie', 'linii');
/** komunikat po otwarciu pliku z liniami spoza mapy @param {number} n */
const skipInfo = n => `Pominięto ${n} ${lin(n, 'linię')} spoza mapy – plik na dysku bez zmian`;
/**
 * Okienko z pytaniem; pierwszy przycisk jest domyślny (Enter), Esc = −1.
 * Z polem (`field`): wklejenie w pole kończy pytanie wynikiem −2, a tekst i HTML są w `askPaste`.
 * @param {string} text @param {string[]} labels @param {boolean} [field] pole tekstowe nad przyciskami
 * @param {[string, string][]} [items] lista pod pytaniem: [numer, tekst] (wstawiane jako tekst, nie HTML)
 * @param {boolean} [list] przyciski jeden pod drugim (wybór z listy, strzałki / j k)
 * @returns {Promise<number>} numer wybranego przycisku
 */
function ask(text, labels, field = false, items = [], list = false) {
  const d = $('ask');
  askEnd(-1); /* poprzednie pytanie (jeśli jeszcze otwarte) kończy się jak „Anuluj” */
  askKey = false;
  d.classList.toggle('field', field);
  d.classList.toggle('list', list);
  $('askf').value = '';
  $('askt').textContent = text;
  askL.replaceChildren(
    ...items.map(([no, t]) => {
      const li = document.createElement('li'),
        a = document.createElement('span'),
        b = document.createElement('span');
      a.className = 'no';
      a.textContent = no;
      b.className = 'tx';
      b.textContent = t;
      li.append(a, b);
      return li;
    })
  );
  $('askb').replaceChildren(
    ...labels.map((l, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = l;
      b.onclick = e => {
        if (e.detail || askKey) askEnd(i); /* Enter, który otworzył okienko (np. z palety „:w”), nie wybiera */
      };
      return b;
    })
  );
  d.showModal();
  /** @type {HTMLElement} */ ($('askb').firstChild).focus();
  return new Promise(res => (askRes = res));
}
/* Wynik oddajemy od razu przy wyborze, nie w zdarzeniu `close`: przychodzi z opóźnieniem i trafiłoby
   w pytanie otwarte zaraz po nim; `returnValue` też nie – Esc w Chromium zamyka z pustym (Number('') = 0). */
/** @type {((i: number) => void) | null} */
let askRes = null;
/** lista pod pytaniem (np. znikające linie widoku .md); pusta – ukryta */
const askL = document.createElement('ol');
askL.id = 'askl';
$('askt').after(askL);
/** klawisz naciśnięty w otwartym okienku – dopiero wtedy przycisk wybrany klawiaturą działa */
let askKey = false;
/** tekst i HTML wklejone w pole okienka (wynik −2) */
let askPaste = { t: '', html: '' };
$('askf').addEventListener('paste', e => {
  const cd = e.clipboardData;
  if (!cd) return;
  e.preventDefault();
  askPaste = { t: cd.getData('text/plain'), html: cd.getData('text/html') };
  askEnd(-2);
});
/** @param {number} i numer przycisku, −1 = Anuluj */
function askEnd(i) {
  const d = $('ask'),
    res = askRes;
  askRes = null;
  if (d.open) {
    if (asEl(document.activeElement)?.closest('#ask')) /** @type {HTMLElement} */ (document.activeElement).blur();
    d.close();
  }
  if (res) res(i);
}
$('ask').addEventListener('keydown', e => {
  askKey = true;
  e.stopPropagation(); /* klawisze okienka nie sterują mapą */
  if (e.key === 'Escape') {
    e.preventDefault();
    askEnd(-1);
    return;
  }
  const dn = e.key === 'ArrowDown' || e.key === 'j',
    up = e.key === 'ArrowUp' || e.key === 'k';
  if (!$('ask').classList.contains('list') || !(dn || up) || e.ctrlKey || e.altKey || e.metaKey) return;
  e.preventDefault();
  const bs = [...$('askb').children],
    i = bs.indexOf(/** @type {Element} */ (document.activeElement));
  /** @type {HTMLElement} */ (bs[(i + (dn ? 1 : -1) + bs.length) % bs.length]).focus();
});
$('ask').addEventListener('cancel', e => {
  e.preventDefault(); /* inne prośby o zamknięcie (np. „wstecz” na Androidzie) – jak Anuluj */
  askEnd(-1);
});
/** wczytaj mapę z Markdownu (cofalne) @param {string} txt @returns {number} linie, których mapa nie pokazuje */
function load(txt) {
  if (editing) endEdit();
  closeNote(); /* zapis notatki w starej mapie (jeden krok cofania) – nowa mapa ma inne id węzłów */
  snap();
  root = parse(txt);
  fc = 0; /* nowa mapa – skupienie wyłączone (4.5) */
  const n = root.skip || 0;
  delete root.skip;
  syncLayout();
  syncSide();
  sel = first().id;
  ty = 0;
  changed();
  return n;
}
/** nowa mapa z jednym korzeniem (cofalne)
 * @param {string} t tytuł (pusty – „Nowa mapa”) @param {MapNode} [m] gotowy korzeń (szablon) zamiast pustego */
function newMap(t, m) {
  snap();
  root = forest([m || mk(t || 'Nowa mapa')]);
  sel = first().id;
  fh = null;
  fhName = '';
  fhSkip = 0;
  fhConflict = false;
  useNewLook(); /* wygląd nowych map, nie otwartej (decyzja 2026-11-28) */
  changed();
  /* pusta: na środku widoku, nie w rogu (persony 2026-12-03); szablon: cała mapa – na telefonie gałęzie
     wychodziły za prawy brzeg (decyzja 2026-12-25) */
  if (m?.children.length) fitView(0.2, 1);
  else centerSel();
}
/** mapa, której utrata nic nie kosztuje: startowa (bez zmian) albo sam korzeń bez dzieci */
function mapTrivial() {
  const plain = (/** @type {string} */ s) =>
    s
      .replace(/<!--.*?-->/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  const m = root.children;
  if (m.length === 1 && !m[0].children.length) return true;
  const cur = plain(serialize(root));
  return cur === plain(START_TOUCH) || cur === plain(START_DESK);
}
/** „Nowa mapa” z menu i palety (decyzja 2026-12-05): pyta tylko, gdy bieżąca mapa zginęłaby –
 * nie ma jej w pliku (i nie jest startowa ani pusta) albo zmian nie udało się zapisać do pliku
 * @param {string} t tytuł (pusty – „Nowa mapa”) @param {MapNode} [m] gotowy korzeń (szablon)
 * @returns {Promise<boolean>} czy nowa mapa powstała */
async function newMapAsk(t, m) {
  if (editing) endEdit();
  if (fh && dirty) await autosave(); /* zmiany czekające na autozapis idą do pliku od razu */
  const q = fh
    ? dirty && `Mapa ma niezapisane zmiany w pliku „${fh.name}”.`
    : !mapTrivial() && 'Bieżąca mapa nie jest zapisana w pliku. Nowa mapa ją zastąpi.';
  if (q) {
    const c = await ask(q, ['Zapisz jako plik…', 'Zastąp', 'Anuluj']);
    if (c === 0) {
      if (fh) {
        await save();
        if (dirty) return false;
      } else if (!(await saveNew())) return false;
    } else if (c !== 1) return false;
  }
  newMap(t, m);
  return true;
}
/** gałąź z listy tekstów (bez dzieci) @param {string} t @param {string[]} ch */
const tplNode = (t, ch) =>
  mk(
    t,
    ch.map(x => mk(x))
  );
/** szablon: nazwa na liście i korzeń (`m`) albo warianty do drugiego wyboru (`v`)
 * @typedef {{ n: string, m?: () => MapNode, v?: Tpl[] }} Tpl */
/** szablony nowej mapy (4.7, decyzja 2026-12-20): nazwy metod po angielsku, węzły po polsku @type {Tpl[]} */
const TPL = [
  { n: 'SWOT', m: () => tplNode('SWOT', ['Mocne strony', 'Słabe strony', 'Szanse', 'Zagrożenia']) },
  {
    n: '5 Whys',
    m: () => {
      let n = mk('Przyczyna źródłowa');
      for (let i = 0; i < 5; i++) n = mk('Dlaczego?', [n]);
      return mk('Problem', [n]);
    },
  },
  {
    n: 'Retrospective',
    v: [
      {
        n: 'Went well / Improve / Actions',
        m: () => tplNode('Retrospektywa', ['Co poszło dobrze', 'Co poprawić', 'Działania']),
      },
      { n: 'Start / Stop / Continue', m: () => tplNode('Retrospektywa', ['Zacząć', 'Przestać', 'Kontynuować']) },
      { n: 'Mad / Sad / Glad', m: () => tplNode('Retrospektywa', ['Złość', 'Smutek', 'Radość']) },
    ],
  },
];
/** „Nowa mapa” z menu, palety i `:new`: wybór pustej mapy albo szablonu, potem edycja tytułu (4.7);
 * bez rozszerzenia „Szablony map” (8.0) od razu pusta */
async function newMapPick() {
  if (editing) endEdit();
  const pick = /** @param {string} q @param {Tpl[]} l */ async (q, l) =>
    l[await ask(q, [...l.map(x => x.n + (x.v ? ' …' : '')), 'Anuluj'], false, [], true)];
  /** @type {Tpl | undefined} */
  let t = { n: 'Pusta mapa', m: () => mk('Nowa mapa') };
  if (extOn('tpl')) t = await pick('Nowa mapa', [t, ...TPL]);
  if (t?.v) t = await pick(t.n, t.v);
  if (!t?.m || !(await newMapAsk('', t.m()))) return;
  startEdit(first().id);
  $('ed').select(); /* pisanie zastępuje nazwę szablonu, Esc ją zostawia */
}
/** otwarty plik: linie spoza mapy wstrzymują zapis do niego (zob. save) @param {string} txt */
function loadFile(txt) {
  const t = $('txt');
  /* widok .md: niezapisany tekst trafia najpierw do mapy (Ctrl+Z na mapie go przywróci), a pole dostaje treść pliku */
  mdLive();
  fhSkip = load(txt);
  dirty = false;
  if (tv) {
    t.value = tvOrig = mdLiveLast = serialize(root);
    mdLiveSnap = false; /* dalsze pisanie – nowy krok cofania, po wczytaniu pliku */
  }
  if (fhSkip) info(skipInfo(fhSkip));
  else extDataHint();
  return fhSkip;
}
/** plik wybrany przez użytkownika: wczytaj i pokaż (na telefonie cała mapa – `openView`) @param {string} txt @returns {number} */
function openText(txt) {
  const n = loadFile(txt);
  openView();
  return n;
}
/** nazwa pliku otwartego bez uchwytu (przez <input type=file>, np. Brave i Firefox na Androidzie) albo pobranego
 * przy zapisie – tylko do pokazania na górnym pasku; zapis do niego nie trafia (pusta, gdy jest uchwyt `fh`) */
let fhName = '';
/** pole wyboru pliku trzymane do czasu wyboru: odłączone od strony i bez odwołania mogłoby zniknąć
 * (sprzątanie pamięci), zanim system odda wybrany plik – wtedy `change` nie przychodzi @type {HTMLInputElement | null} */
let pickEl = null;
async function openFile() {
  if (window.showOpenFilePicker) {
    try {
      const [h] = await window.showOpenFilePicker({ types: [{ accept: { 'text/markdown': ['.md', '.txt'] } }] });
      fh = h;
      fhName = '';
      fhConflict = false;
      const f = await h.getFile();
      lastMod = f.lastModified;
      openText(await f.text());
      return;
    } catch (e) {
      if (isAbort(e)) return;
      fh = null;
      fhSkip = 0;
    }
  }
  pickEl?.remove();
  const i = (pickEl = document.createElement('input'));
  i.type = 'file';
  i.accept = '.md,.txt';
  i.hidden = true;
  document.body.append(i);
  const done = () => {
    i.remove();
    if (pickEl === i) pickEl = null;
  };
  i.oncancel = done;
  i.onchange = async () => {
    const file = i.files && i.files[0];
    done();
    if (!file) return;
    const txt = await file.text();
    /* bez uchwytu: autozapis tylko w przeglądarce, nie do poprzednio otwartego pliku */
    fh = null;
    fhConflict = false;
    fhName = fhOpened = file.name;
    if (!openText(txt)) info('otwarto ' + file.name);
  };
  i.click();
}
/* ---- widok tekstowy ---- */
/** tekst widoku Markdown przy otwarciu – bez zmian w nim zamknięcie nie wczytuje mapy od nowa */
let tvOrig = '';
/** ile znikających linii okienko wymienia z nazwy */
const LOST_MAX = 5;
/** najdłuższy pokazywany fragment znikającej linii (dłuższe – ucięte z „…”) */
const LOST_LEN = 80;
/**
 * Linie tekstu, których mapa nie pokaże: liczba i pierwsze `max` (numer linii od 1, treść bez wcięcia).
 * Bez zmiany układu i stylu bieżącej mapy; numery linii podaje `parse` (`skipAt`).
 * @param {string} md @param {number} [max]
 * @returns {{ n: number, lines: { no: number, t: string }[] }}
 */
function skipList(md, max = LOST_MAX) {
  const d = dir,
    s = ST;
  const all = parse(md),
    n = all.skip || 0,
    ls = md.split(/\r?\n/),
    lines = (all.skipAt || []).slice(0, max).map(no => ({ no, t: ls[no - 1].trim() }));
  dir = d;
  ST = s;
  stDirty = true;
  return { n, lines };
}
/** w widoku Markdown są linie, których mapa nie pokaże → pytanie z ich listą; true – można iść dalej
 * @param {string} go napis przycisku „mimo to” */
async function textLossOk(go) {
  const { n, lines } = skipList($('txt').value);
  if (!n) return true;
  const items = lines.map(
    ({ no, t }) =>
      /** @type {[string, string]} */ ([String(no), t.length > LOST_LEN ? t.slice(0, LOST_LEN - 1) + '…' : t])
  );
  if (n > lines.length) items.push(['', `…i jeszcze ${n - lines.length}`]);
  if ((await ask(`Linie, których mapa nie pokaże (${n}), znikną.`, ['Wróć do tekstu', go], false, items)) === 1)
    return true;
  $('txt').focus();
  return false;
}
/* ---- widok .md na żywo (4.6, decyzja 2026-12-20) ---- */
/** opóźnienie mapy za tekstem (ms po ostatnim klawiszu) */
const MD_LIVE_MS = 300;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let mdLiveT;
/** tekst ostatnio przeniesiony na mapę */
let mdLiveLast = '';
/** pobyt w .md ma już swój krok cofania (cały pobyt = jeden krok) */
let mdLiveSnap = false;
/** numer pierwszej linii, której mapa nie pokaże, już podany w pasku stanu (0 – brak) */
let mdLiveBad = 0;
/** ścieżka węzła od korzenia mapy: tekst i miejsce wśród rodzeństwa na każdym poziomie @param {number} id */
function nodePath(id) {
  const p = [];
  for (let f = find(id); f && f.p; f = find(f.p.id)) p.unshift({ t: f.n.text, i: f.p.children.indexOf(f.n) });
  return p;
}
/** węzeł o tej ścieżce w bieżącej mapie: ten sam tekst (najpierw na tym samym miejscu), inaczej to samo miejsce;
 * gdy poziomu brak – najgłębszy znaleziony (0 – żaden) @param {{ t: string, i: number }[]} p */
function byPath(p) {
  let n = root;
  for (const s of p) {
    const c = n.children;
    if (!c.length) break;
    n = c[s.i]?.text === s.t ? c[s.i] : c.find(x => x.text === s.t) || c[Math.min(s.i, c.length - 1)];
  }
  return n === root ? 0 : n.id;
}
/** tekst z widoku .md na mapę (bez widoku i bez czekania); pusty tekst mapy nie zmienia */
function mdLive() {
  clearTimeout(mdLiveT);
  const v = $('txt').value;
  if (!tv || v === mdLiveLast || !v.trim()) return;
  mdLiveLast = v;
  const ps = sel ? nodePath(sel) : null,
    pf = fc ? nodePath(fc) : null;
  if (!mdLiveSnap) snap();
  mdLiveSnap = true;
  root = parse(v);
  const bad = root.skipAt?.[0] || 0;
  delete root.skip;
  delete root.skipAt;
  if (bad && bad !== mdLiveBad) info(`linia ${bad}: mapa jej nie pokaże`);
  mdLiveBad = bad;
  syncLayout();
  syncSide();
  fc = pf ? byPath(pf) : 0;
  sel = (ps && byPath(ps)) || first()?.id || 0;
  changed(true);
}
$('txt').addEventListener('input', () => {
  clearTimeout(mdLiveT);
  mdLiveT = setTimeout(mdLive, MD_LIVE_MS);
});
/** panel wyglądu był otwarty przed wejściem w widok .md */
let sideBack = false;
async function toggleText() {
  if (editing) endEdit();
  closeMenu();
  const t = $('txt');
  if (!tv) {
    /* panel wyglądu chowa się na czas widoku .md i wraca razem z mapą */
    sideBack = $('side').classList.contains('open');
    if (sideBack) toggleSide();
    tv = true;
    t.value = tvOrig = mdLiveLast = serialize(root);
    mdLiveSnap = false;
    mdLiveBad = 0;
    t.style.display = 'block';
    t.focus();
    setMode('TEKST');
    hint('Esc – wróć do mapy');
  } else {
    if (t.value !== tvOrig && !(await textLossOk('Zamknij mimo to'))) return;
    mdLive(); /* ostatnie klawisze, na które mapa jeszcze czekała */
    tv = false;
    t.style.display = 'none';
    setMode('NORMAL');
    hint('');
    if (sideBack) toggleSide();
    sideBack = false;
  }
  syncText();
}
function syncText() {
  $('tagF').hidden = !tagF || tv; /* filtr tagu (4.4) nie dotyczy tekstu .md */
  fcPathSync(); /* ścieżka skupienia (4.5) – tak samo */
  $('bt').setAttribute('aria-pressed', String(tv));
  $('btr').setAttribute('aria-pressed', String(trv));
  $('bv').setAttribute('aria-pressed', String(!tv && !trv));
  /* „Aa” wyszarzone w widoku .md i w drzewku (makieta 3.2 C) */
  /* Cofnij / Ponów działają też w .md (historia pola tekstowego, mdbar.js) */
  /** @type {const} */ (['bf', 'bp']).forEach(i => ($(i).disabled = tv || trv));
  bzSync();
  nbSync(); /* „+” schowany w widoku .md */
  placeNb();
  mdView(); /* pasek edycji .md (mdbar.js) */
}
$('txt').addEventListener('keydown', e => {
  e.stopPropagation();
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') {
    e.preventDefault(); /* zapis mapy, nie okno „Zapisz stronę” przeglądarki */
    save();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    toggleText();
  }
});
/* ---- tryb jasny / ciemny ---- */
/** tło mapy w kropki – ustawienie urządzenia (`mm.dots` = 'off', gdy wyłączone; domyślnie włączone) */
const dotsOn = () => document.documentElement.dataset.dots !== 'off';
function toggleDots() {
  const on = !dotsOn();
  if (on) delete document.documentElement.dataset.dots;
  else document.documentElement.dataset.dots = 'off';
  try {
    if (on) localStorage.removeItem('mm.dots');
    else localStorage.setItem('mm.dots', 'off');
  } catch (e) {}
  info(on ? 'Tło w kropki włączone' : 'Tło w kropki wyłączone');
}
/** „Głębia tła” (2026-12-03): kropki jadą wolniej niż mapa – ustawienie urządzenia (`mm.depth` = 'off', gdy
    wyłączona; domyślnie włączona); wyłączona – kropki jadą razem z mapą (`dotShift` w render.js) */
const depthOn = () => document.documentElement.dataset.depth !== 'off';
function toggleDepth() {
  const on = !depthOn();
  if (on) delete document.documentElement.dataset.depth;
  else document.documentElement.dataset.depth = 'off';
  try {
    if (on) localStorage.removeItem('mm.depth');
    else localStorage.setItem('mm.depth', 'off');
  } catch (e) {}
  apply();
  info(on ? 'Głębia tła włączona' : 'Głębia tła wyłączona');
}
/** @param {string} [v] dark | light; bez argumentu – przełącz */
function toggleTheme(v) {
  const d = document.documentElement,
    now = d.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  d.dataset.theme = v === 'dark' || v === 'light' ? v : now === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem('mm.theme', d.dataset.theme);
  } catch (e) {}
}
