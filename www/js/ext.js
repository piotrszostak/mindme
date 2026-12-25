/* Rozszerzenia (8.0, decyzja 2026-12-25): lista z przełącznikami w menu ☰, na początku wszystkie wyłączone.
   Czynność z polem `ext` w `ACT` widać tylko przy włączonym; wybór to ustawienie urządzenia (`mm.ext`), nie pliku. */

/** nazwa i krótki opis (jedna linia, mieści się na telefonie); `help` – wiersze pomocy spoza `ACT` (klucz z `HELP`),
 * które przy wyłączonym znikają; `has` – węzeł ma dane rozszerzenia (przy wyłączonym niewidoczne – dymek przy otwarciu
 * mapy, `extDataHint`), `dn` – ich nazwa w dymku
 * @type {{ id: string, t: string, d: string, help?: string[], has?: (n: MapNode) => boolean, dn?: string }[]} */
const EXT = [
  { id: 'lint', t: 'Sprawdź mapę', d: 'puste węzły, powtórki, błędne linki' },
  { id: 'tpl', t: 'Szablony map', d: 'SWOT, 5 Whys, retrospektywa w „Nowa mapa”' },
  { id: 'focus', t: 'Skup się', d: 'tylko gałąź zaznaczonego węzła' },
  { id: 'tree', t: 'Drzewko', d: 'mapa jako wcięta lista' },
  {
    id: 'tags',
    t: 'Tagi',
    d: 'pigułki #tag i filtrowanie gałęzi',
    help: ['#tag'],
    has: n => !!tagList(n.text).length,
    dn: 'tagi',
  },
  {
    id: 'rel',
    t: 'Połączenia',
    d: 'przerywane strzałki między węzłami',
    help: ['<!--id:…-->|<!--rel:…-->'],
    has: n => !!n.rel?.length,
    dn: 'połączenia',
  },
];

/** włączone; nieznane nazwy (z nowszej wersji) też tu zostają @type {Set<string>} */
let extSet = new Set();
/** @param {string} id */
const extOn = id => extSet.has(id);
/** czynność z tabeli dostępna: z podstawy albo z włączonego rozszerzenia @param {Act} a */
const actOn = a => !a.ext || extOn(a.ext);

function extLoad() {
  try {
    extSet = new Set((localStorage.getItem('mm.ext') || '').split(',').filter(Boolean));
  } catch (e) {}
}
extLoad();

/** @param {string} id */
function extToggle(id) {
  const on = !extOn(id);
  extLoad(); /* druga karta mogła w międzyczasie przełączyć inne */
  if (on) extSet.add(id);
  else extSet.delete(id);
  try {
    if (extSet.size) localStorage.setItem('mm.ext', [...extSet].join(','));
    else localStorage.removeItem('mm.ext');
  } catch (e) {}
  if (!on && id === 'focus' && fc) {
    fc = 0; /* wyłączenie kończy skupienie – inaczej nie byłoby czym go wyłączyć */
    render(true);
    fitView();
  }
  if (!on && id === 'tree' && trv) setView('map'); /* zaznaczenie zostaje */
  if (id === 'tags') {
    tagF = ''; /* wyłączenie kończy filtr; pigułki (`tagMark`) zmieniają rozmiar węzłów – nowy układ */
    render(true);
  }
  if (id === 'rel') {
    if (!on && pick) pickEnd(0); /* wyłączenie kończy wybieranie celu */
    if (!on && relHot) closeMenu(true);
    render(true); /* strzałki znikają / wracają */
  }
  extUi();
  buildHelp(); /* pomoc pokazuje tylko włączone */
}
/** elementy stałe na ekranie, które należą do rozszerzeń (przełącznik widoku: Mapa | .md | Drzewko) */
function extUi() {
  $('btr').hidden = !extOn('tree');
  pbMode = ''; /* dolny pasek telefonu od nowa – bez czynności wyłączonych */
  pbSync();
}
/** otwarta mapa ma dane wyłączonych rozszerzeń (strzałki, pigułki) – raz dymek, gdzie je włączyć; `true` – pokazany */
function extDataHint() {
  const ns = allNodes().filter(n => !n.top),
    d = EXT.filter(e => e.has && e.dn && !extOn(e.id) && ns.some(e.has)).map(e => e.dn);
  if (!d.length) return false;
  info(`Mapa ma ${d.join(' i ')} – włącz w ☰ › Rozszerzenia`);
  return true;
}
/** pozycja o id czynności dostępna (id spoza `ACT` – zawsze) @param {string} id */
const idOn = id => {
  const a = ACT.find(x => x.id === id);
  return !a || actOn(a);
};
/** podpowiedź przy czynności wyłączonego rozszerzenia @param {Act} a */
const extHint = a => info(`„${a.t}” jest wyłączone – włącz w ☰ › Rozszerzenia`);
/** skrót klawiszowy czynności `id`: przy wyłączonym rozszerzeniu tylko podpowiedź @param {string} id @returns {boolean} czy wykonać */
function extGate(id) {
  const a = actOf(id);
  if (actOn(a)) return true;
  extHint(a);
  return false;
}

/** komputer: w miejscu menu ☰, telefon: panel od dołu jak „Więcej” */
function openExt() {
  const [x, y] = below($('bm'));
  if (sheet() && $('side').classList.contains('open')) toggleSide(); /* jeden panel naraz */
  openMenu(
    [
      ...(sheet() ? [] : [{ head: 'Rozszerzenia' }]),
      ...EXT.map(e => ({
        id: 'ext-' + e.id,
        ic: 'check',
        t: e.t,
        sub: e.d,
        k: ' ' /* miejsce na stan – wpisuje go `extSync` */,
        keep: true,
        f: () => {
          extToggle(e.id);
          extSync();
        },
      })),
    ],
    x,
    y,
    false,
    sheet() ? 'Rozszerzenia' : undefined
  );
  extSync();
}
/** stan przełączników w otwartej liście – bez budowania jej od nowa, żeby fokus został */
function extSync() {
  for (const e of EXT) {
    const b = $('menu').querySelector(`[data-act="ext-${e.id}"]`),
      s = b?.querySelector('kbd');
    if (!b || !s) continue;
    b.setAttribute('role', 'menuitemcheckbox');
    b.setAttribute('aria-checked', String(extOn(e.id)));
    b.classList.toggle('on', extOn(e.id));
    s.textContent = extOn(e.id) ? 'włączone' : 'wyłączone';
  }
}
