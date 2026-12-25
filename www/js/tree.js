/* Widok drzewa (3.6, decyzja 2026-12-09): mapa jako wcięta lista na cały ekran zamiast mapy. Wiersz = węzeł;
   zaznaczenie, zwinięcia i zmiany są wspólne z mapą (ten sam model), więc lista przebudowuje się po każdym `render()`. */

/** widok drzewa włączony */
let trv = false;
/** panel wyglądu był otwarty przed wejściem w drzewko */
let trSideBack = false;

/** bieżący widok @returns {'map' | 'md' | 'tree'} */
const curView = () => (tv ? 'md' : trv ? 'tree' : 'map');

/** przełącza widok; wyjście z .md może zostać anulowane (niezapisane linie) @param {'map' | 'md' | 'tree'} v */
async function setView(v) {
  if (v === curView()) return;
  closeNote(); /* pole notatki stoi przy węźle / wierszu widoku, który znika */
  if (tv) {
    await toggleText();
    if (tv) return;
  }
  if (trv) treeOff();
  if (v === 'md') await toggleText();
  else if (v === 'tree') treeOn();
}

function treeOn() {
  if (editing) endEdit();
  closeMenu(true);
  /* panel wyglądu chowa się na czas drzewka i wraca razem z mapą (jak w .md) */
  trSideBack = $('side').classList.contains('open');
  if (trSideBack) toggleSide();
  trv = true;
  document.body.classList.add('v-tree');
  hint('Esc – wróć do mapy');
  treeDraw();
  treeShowSel();
  syncText();
}

function treeOff() {
  if (editing) endEdit();
  trv = false;
  document.body.classList.remove('v-tree');
  $('tree').innerHTML = '';
  hint('');
  if (trSideBack) toggleSide();
  trSideBack = false;
  syncText();
  render();
}

/** liczba węzłów wszystkich map @param {MapNode} n @returns {number} */
const treeCount = (n = root) => n.children.reduce((s, c) => s + 1 + treeCount(c), 0);

/** HTML jednego wiersza i (gdy rozwinięty) jego dzieci @param {MapNode} n @param {string} col @param {number} d
    @returns {string} */
function treeRow(n, col, d) {
  const kids = n.children.length,
    /* przy zawężaniu rozwinięte są gałęzie z trafieniami, zwinięcia w mapie bez zmian */
    open = kids && (trShow ? n.children.some(c => trShow?.keep.has(c.id)) : !n.collapsed),
    cl = col || 'var(--acc)';
  const tw = kids
    ? `<span class="tw" aria-hidden="true">${icon(open ? 'fold' : 'unfold')}</span>`
    : '<span class="tw"></span>';
  const cs = TCNT.get(n.id),
    more =
      (cs ? `<span class="tn tcn" title="zrobione / wszystkie zadania w gałęzi">${cs}</span>` : '') +
      (kids && !open && !trShow ? `<span class="tn">+${treeCount(n)}</span>` : '') +
      treeRels(n);
  /* zadanie (4.3): pole przed tekstem, stuknięcie odhacza; zrobione przekreślone (CSS `.done`) */
  const tc =
    n.task === undefined
      ? ''
      : `<span class="tc${n.task ? ' on' : ''}" role="checkbox" aria-checked="${!!n.task}" title="Odhacz">${n.task ? icon('check') : ''}</span>`;
  const row =
    `<div class="trw${n.id === sel ? ' sel' : ''}${d ? '' : ' top'}${trShow?.hit.has(n.id) ? ' hit' : ''}${n.task ? ' done' : ''}${TDIM.has(n.id) ? ' dim' : ''}"` +
    ` role="treeitem" data-id="${n.id}" aria-level="${d + 1}" aria-selected="${n.id === sel}"` +
    `${kids ? ` aria-expanded="${!!open}"` : ''} style="--c:${cl}">${tw}<span class="td"></span>${tc}` +
    `<span class="tt">${treeText(n)}</span>${more}` +
    /* uchwyt do przeciągania – bez niego przy korzeniu mapy (całej mapy się nie przenosi) */
    (d ? `<span class="trh" title="Przeciągnij, żeby przenieść">${icon('grip')}</span>` : '') +
    '</div>' +
    /* notatka (4.1, decyzja 2026-12-12): cała, szara, pod wierszem; stuknięcie otwiera pole notatki */
    (hasNote(n)
      ? `<div class="trn" data-note="${n.id}" title="Edytuj notatkę">${esc(noteLines(n.note).join('\n'))}</div>`
      : '');
  if (!open) return row;
  /* kolor gałęzi jak na mapie: dzieci korzenia dostają kolejne kolory palety, głębsze – kolor rodzica; przy
     zawężaniu indeks z pełnej listy, więc kolor się nie zmienia */
  const ch = n.children
    .map((c, i) => (trShow && !trShow.keep.has(c.id) ? '' : treeRow(c, d === 0 ? COL[i % COL.length] : col, d + 1)))
    .join('');
  return row + `<div class="tg" role="group" style="--c:${d ? cl : 'var(--line)'}">${ch}</div>`;
}

/** węzły z trwałym identyfikatorem (`key`) – cele połączeń; liczone przy każdym rysowaniu @type {Map<string, MapNode>} */
let trKeys = new Map();
/** ikony połączeń wychodzących z węzła (decyzja 2026-12-09): w dymku nazwa celu, stuknięcie przeskakuje do celu
    @param {MapNode} n */
function treeRels(n) {
  return ((extOn('rel') && n.rel) || []) /* wyłączone rozszerzenie (8.0) – bez ikon */
    .map(k => trKeys.get(k))
    .filter(t => t && t !== n)
    .map(t => {
      const tip = '→ ' + (t?.text.replace(/\s+/g, ' ').trim() || '…');
      return `<button type="button" class="trl" data-to="${t?.id}" title="${esc(tip)}" aria-label="Połączenie ${esc(tip)}">${icon('link')}</button>`;
    })
    .join('');
}

/** przebudowa listy (po `render()`, gdy drzewko widać); przewinięcie zostaje */
function treeDraw() {
  if (!trv) return;
  const t = $('tree'),
    y = t.scrollTop,
    n = treeCount();
  trKeys = new Map();
  (function w(/** @type {MapNode} */ m) {
    if (m.key) trKeys.set(m.key, m);
    m.children.forEach(w);
  })(root);
  t.style.setProperty('--ff', ff()); /* krój mapy */
  trShow = trQ ? treeMatches(trQ) : null;
  const head = trShow
    ? trShow.hit.size
      ? `${trShow.hit.size} z ${n} ${pl(n, 'węzła', 'węzłów', 'węzłów')}`
      : 'Brak pasujących węzłów'
    : `${n} ${pl(n, 'węzeł', 'węzły', 'węzłów')}`;
  t.innerHTML =
    `<div class="th">${head}</div>` +
    tops()
      .filter(r => !trShow || trShow.keep.has(r.id))
      .map(r => (fc ? treeRow(r, fcCol(), fcDepth()) : treeRow(r, '', 0)))
      .join('');
  t.scrollTop = y;
}

/* ---- zawężanie (decyzja 2026-11-27, D1 + D2): pole „Szukaj…” w drzewku pokazuje tylko pasujące wiersze i ich
   przodków (rozwiniętych na czas szukania, bez zmiany zwinięć w mapie); dopasowanie jak w szukaniu – bez polskich
   znaków i wielkości liter (`matchAt`, palette.js) ---- */
/** zapytanie ('' – bez zawężania) */
let trQ = '';
/** wynik zawężania dla bieżącego rysowania: trafienia (z pozycjami liter) i wszystkie pokazane id @type {{hit: Map<number, number[]>, keep: Set<number>} | null} */
let trShow = null;
/** @param {string} q */
function treeMatches(q) {
  /** @type {Map<number, number[]>} */
  const hit = new Map(),
    keep = new Set();
  /** @param {MapNode} n @returns {boolean} czy w gałęzi jest trafienie */
  const w = n => {
    let any = false;
    for (const c of n.children) if (w(c)) any = true;
    const k = n.top ? null : nodeMatch(q, n),
      m = typeof k === 'string' ? [] : k; /* trafienie w notatce / adresie: wiersz zostaje, bez wyróżnionych liter */
    if (m) hit.set(n.id, m);
    if (m || any) keep.add(n.id);
    return !!m || any;
  };
  w(root);
  return { hit, keep };
}
/** ustaw zapytanie i przerysuj; zaznaczenie przechodzi na pierwsze trafienie, jeśli było poza nimi @param {string} q */
function treeFilter(q) {
  if (q === trQ) return;
  trQ = q;
  document.body.classList.toggle('tree-f', !!q);
  if (!trv) return;
  if (q) {
    const m = treeMatches(q).hit;
    if (m.size && !m.has(sel)) sel = vis().find(n => m.has(n.id))?.id || [...m.keys()][0];
  }
  render(); /* zaznaczenie mogło się zmienić */
}
/** ↑↓ w polu szukania: poprzednie / następne trafienie w kolejności listy @param {number} d */
function treeFilterMove(d) {
  const ids = [...$('tree').querySelectorAll('.trw.hit')].map(r => +(/** @type {HTMLElement} */ (r).dataset.id || 0));
  if (!ids.length) return;
  const i = ids.indexOf(sel);
  go(ids[i < 0 ? 0 : Math.max(0, Math.min(ids.length - 1, i + d))]);
}
/** tekst wiersza tak, jak go widać: linki podkreślone (`.trk`, bez ↗ – decyzja 2026-12-13), litery trafienia
 * wyróżnione (pozycje w `linkShown`) @param {MapNode} n */
function treeText(n) {
  const m = trShow?.hit.get(n.id),
    lk = n.text.includes('](') || n.text.includes('://'),
    tg = n.text.includes('#');
  if (!n.text) return '&nbsp;';
  if (!m && !lk && !tg) return esc(n.text);
  const h = new Set(m),
    t = tagMark(lk ? linkScan(n.text).s : n.text);
  let s = '',
    on = false,
    i = 0;
  for (const c of t) {
    const st = c >= '' && c < '';
    if (st || c === LK_END) {
      /* <mark> domknięty przed granicą linku i otwarty za nią – poprawne zagnieżdżenie */
      s += (on ? '</mark>' : '') + (st ? '<span class="trk">' : '</span>') + (on ? '<mark>' : '');
      continue;
    }
    if (c === TG_S || c === TG_E) {
      /* tag (4.4): pigułka jak na mapie */
      s += (on ? '</mark>' : '') + (c === TG_S ? '<span class="trg">' : '</span>') + (on ? '<mark>' : '');
      continue;
    }
    if (h.has(i++) !== on) s += (on = !on) ? '<mark>' : '</mark>';
    s += esc(c);
  }
  return s + (on ? '</mark>' : '');
}

/** strzałki jak w konspekcie, niezależnie od układu mapy (decyzja 2026-12-09): ↑↓ – poprzedni / następny widoczny wiersz,
    ← – zwiń, a zwinięty albo bez dzieci: do rodzica, → – rozwiń, a rozwinięty: do pierwszego dziecka
    @param {string} key */
function treeArrow(key) {
  const f = S();
  if (!f) return go(first().id);
  const n = f.n,
    kids = n.children.length > 0;
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const v = vis(),
      i = v.indexOf(n) + (key === 'ArrowDown' ? 1 : -1);
    if (i >= 0 && i < v.length) go(v[i].id);
  } else if (key === 'ArrowLeft') {
    if (kids && !n.collapsed) fold(true);
    else if (f.p && f.p !== root) go(f.p.id);
  } else if (kids) {
    if (n.collapsed) fold(false);
    else go(n.children[0].id);
  }
}

/** Alt+strzałki i H J K L w drzewku: ↑↓ – przesuń między braćmi, → – wsuń pod poprzedniego brata, ← – wysuń
    @param {string} key */
function treeShift(key) {
  if (key === 'ArrowUp' || key === 'ArrowDown') moveSib(key === 'ArrowDown' ? 1 : -1);
  else if (key === 'ArrowRight') indent();
  else outdent();
}

/** id wiersza pod elementem (0 – poza wierszem) @param {EventTarget | null} t */
const treeRowId = t => +(/** @type {HTMLElement | null} */ (asEl(t)?.closest('#tree .trw'))?.dataset.id || 0);
/** ostatnie stuknięcie – własne wykrywanie dwukliku, bo przebudowa listy po pierwszym kliknięciu gubi `dblclick` */
let trTap = { id: 0, t: 0 };
/** przytrzymanie palcem: licznik, punkt startu, czy menu już otwarte (kliknięcie po puszczeniu połykane) */
let trHold = 0,
  trHoldAt = { x: 0, y: 0, id: 0 },
  trHeld = false;

/* mysz i dotyk: stuknięcie w wiersz zaznacza, w strzałkę – zwija / rozwija (zaznacza też ten wiersz), dwa razy – edycja */
$('tree').addEventListener('click', e => {
  if (trHeld) return void (trHeld = false);
  if (performance.now() - trDropT < 400 || asEl(e.target)?.closest('.trh')) return; /* po przeciąganiu za uchwyt */
  const nt = /** @type {HTMLElement | null} */ (asEl(e.target)?.closest('#tree .trn'));
  if (nt) {
    if (editing) endEdit();
    return noteTap(+(nt.dataset.note || 0));
  }
  const id = treeRowId(e.target);
  if (!id) return void (editing && endEdit()); /* klik obok wierszy zatwierdza edycję, jak na mapie */
  if (asEl(e.target)?.closest('.tc')) {
    /* pole zadania (4.3): odhacza bez zmiany zaznaczenia; drugie szybkie kliknięcie – znowu odhacza, nie edycja */
    trTap = { id: 0, t: 0 };
    if (editing) endEdit();
    return tickTask(id);
  }
  const to = /** @type {HTMLElement | null} */ (asEl(e.target)?.closest('.trl'));
  if (to) {
    /* połączenie: skok do celu, droga do niego się rozwija (jak przy szukaniu) */
    trTap = { id: 0, t: 0 };
    if (editing) endEdit();
    sel = +(to.dataset.to || 0);
    showSel();
    return render();
  }
  if (asEl(e.target)?.closest('.tw') && find(id)?.n.children.length) {
    trTap = { id: 0, t: 0 };
    if (editing) endEdit();
    sel = id;
    return fold();
  }
  if (editing?.id === id) return;
  const now = performance.now(),
    dbl = trTap.id === id && now - trTap.t < 400;
  trTap = dbl ? { id: 0, t: 0 } : { id, t: now };
  if (editing) endEdit();
  if (dbl) startEdit(id);
  else go(id, true);
});
/* przytrzymanie palcem (500 ms, jak na mapie): na telefonie panel „Więcej” węzła, bez dolnego paska – menu podręczne */
$('tree').addEventListener('pointerdown', e => {
  trHeld = false;
  clearTimeout(trHold);
  const id = treeRowId(e.target);
  if (e.pointerType !== 'touch' || !id || editing?.id === id) return;
  trHoldAt = { x: e.clientX, y: e.clientY, id };
  trHold = setTimeout(() => {
    if (menuOpen) return;
    trHeld = true;
    navigator.vibrate && navigator.vibrate(15);
    if (editing) endEdit();
    go(trHoldAt.id, true);
    if (barMoreBtn().getClientRects().length) barMore();
    else ctxMenu(trHoldAt.x, trHoldAt.y, true);
  }, 500);
});
$('tree').addEventListener('pointermove', e => {
  if (Math.hypot(e.clientX - trHoldAt.x, e.clientY - trHoldAt.y) > 10) clearTimeout(trHold);
});
for (const ev of ['pointerup', 'pointercancel']) $('tree').addEventListener(ev, () => clearTimeout(trHold));
/* prawy przycisk myszy: menu podręczne wiersza; systemowe menu przytrzymania palcem – nigdy */
$('tree').addEventListener('contextmenu', e => {
  e.preventDefault();
  const id = treeRowId(e.target);
  if (trHeld || !id || editing?.id === id) return;
  if (editing) endEdit();
  go(id, true);
  ctxMenu(e.clientX, e.clientY);
});

/* ---- przeciąganie za uchwyt ⋮⋮ (decyzja 2026-12-09): górny / dolny brzeg wiersza (30%, jak na mapie) = brat
   przed / po, środek = ostatnie dziecko; przy korzeniu mapy tylko dziecko; nie do własnej gałęzi; jedno cofnięcie ---- */
/** trwające przeciąganie: id węzła, wiersz pod palcem i miejsce @type {{id: number, to: number, at: 'b' | 'a' | 'c' | ''} | null} */
let trDrag = null;
/** czas ostatniego puszczenia uchwytu */
let trDropT = -Infinity; /* nie 0: tuż po wczytaniu strony `performance.now()` bywa < 400 ms */
/** brzeg wiersza, który znaczy „brat” (reszta – dziecko) */
const TR_EDGE = 0.3;
/** wyczyść znaczniki miejsca upuszczenia */
const trDropClear = () =>
  $('tree')
    .querySelectorAll('.drop-b, .drop-a, .drop-c')
    .forEach(e => e.classList.remove('drop-b', 'drop-a', 'drop-c'));
$('tree').addEventListener('pointerdown', e => {
  const h = asEl(e.target)?.closest('.trh');
  if (!h) return;
  e.preventDefault();
  e.stopPropagation(); /* bez przytrzymania (menu) */
  clearTimeout(trHold);
  if (editing) endEdit();
  const id = treeRowId(h);
  trDrag = { id, to: 0, at: '' };
  try {
    $('tree').setPointerCapture(e.pointerId);
  } catch (_) {}
  $('tree').querySelector(`.trw[data-id="${id}"]`)?.classList.add('dragging');
  document.body.classList.add('tree-drag');
});
$('tree').addEventListener('pointermove', e => {
  if (!trDrag) return;
  const t = $('tree'),
    b = t.getBoundingClientRect();
  /* przy krawędzi lista sama się przewija */
  if (e.clientY < b.top + 70) t.scrollTop -= 10;
  else if (e.clientY > b.bottom - 90) t.scrollTop += 10;
  trDropClear();
  trDrag.to = 0;
  trDrag.at = '';
  const r = /** @type {HTMLElement | null} */ (
    document.elementFromPoint(e.clientX, e.clientY)?.closest('#tree .trw') || null
  );
  if (!r) return;
  const to = +(r.dataset.id || 0),
    f = find(to);
  if (!f || find(to, /** @type {MapNode} */ (find(trDrag.id)?.n))) return; /* nie do własnej gałęzi */
  const rr = r.getBoundingClientRect(),
    y = (e.clientY - rr.top) / rr.height;
  /** @type {'b' | 'a' | 'c'} */
  const at = f.p === root ? 'c' : y < TR_EDGE ? 'b' : y > 1 - TR_EDGE ? 'a' : 'c';
  trDrag.to = to;
  trDrag.at = at;
  r.classList.add('drop-' + at);
});
/** puść: przenieś gałąź (`ok` – false przy anulowaniu) @param {boolean} ok */
function trDrop(ok) {
  const d = trDrag;
  if (!d) return;
  trDrag = null;
  trDropClear();
  document.body.classList.remove('tree-drag');
  $('tree').querySelector('.dragging')?.classList.remove('dragging');
  trDropT = performance.now(); /* kliknięcie po puszczeniu nie zaznacza wiersza pod palcem */
  const f = find(d.id),
    t = find(d.to);
  if (!ok || !f || !f.p || !t || !d.at) return;
  /** @type {MapNode} */
  let p = t.n,
    i = t.n.children.length;
  if (d.at !== 'c' && t.p) {
    p = t.p;
    i = t.p.children.indexOf(t.n) + (d.at === 'a' ? 1 : 0);
  }
  /* to samo miejsce – nic */
  const j = f.p.children.indexOf(f.n);
  if (p === f.p && (i === j || i === j + 1)) return;
  snap();
  f.p.children.splice(j, 1);
  if (p === f.p && i > j) i--;
  p.children.splice(i, 0, f.n);
  sel = f.n.id;
  showSel(); /* cel rozwinięty – przeniesiona gałąź widoczna */
  changed();
}
$('tree').addEventListener('pointerup', () => trDrop(true));
$('tree').addEventListener('pointercancel', () => trDrop(false));
/* palec na uchwycie nie przewija listy (przeglądarka nie przejmie ruchu, rozpęd nie zostaje – pułapka z CLAUDE.md) */
$('tree').addEventListener(
  'touchmove',
  e => {
    if (trDrag) e.preventDefault();
  },
  { passive: false }
);

/** pole edycji nad tekstem wiersza (zamiast nad węzłem mapy, `placeEd`) */
function treePlaceEd() {
  const r = $('tree').querySelector(`.trw[data-id="${edId}"]`),
    t = r?.querySelector('.tt');
  if (!r || !t) return;
  const m = $('main').getBoundingClientRect(),
    rr = r.getBoundingClientRect(),
    tr = t.getBoundingClientRect(),
    cs = getComputedStyle(t);
  Object.assign($('ed').style, {
    left: tr.left - m.left - 6 + 'px',
    top: tr.top - m.top - 4 + 'px',
    width: rr.right - tr.left + 2 + 'px',
    height: tr.height + 8 + 'px',
    fontSize: cs.fontSize,
    fontFamily: cs.fontFamily,
    fontWeight: cs.fontWeight,
    lineHeight: cs.lineHeight,
    borderRadius: '6px',
    padding: '2px 4px',
  });
  $('edemo').style.display = 'none'; /* przycisk emoji tylko na mapie; Ctrl+. działa */
}

/** zaznaczony wiersz w polu widzenia */
function treeShowSel() {
  const r = sel && $('tree').querySelector(`.trw[data-id="${sel}"]`);
  if (r) r.scrollIntoView({ block: 'nearest' });
}
