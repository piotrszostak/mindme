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
    open = kids && !n.collapsed,
    cl = col || 'var(--acc)';
  const tw = kids
    ? `<span class="tw" aria-hidden="true">${icon(open ? 'fold' : 'unfold')}</span>`
    : '<span class="tw"></span>';
  const more = kids && !open ? `<span class="tn">+${treeCount(n)}</span>` : '';
  const row =
    `<div class="trw${n.id === sel ? ' sel' : ''}${d ? '' : ' top'}" role="treeitem" data-id="${n.id}"` +
    ` aria-level="${d + 1}" aria-selected="${n.id === sel}"${kids ? ` aria-expanded="${!!open}"` : ''}` +
    ` style="--c:${cl}">${tw}<span class="td"></span><span class="tt">${esc(n.text) || '&nbsp;'}</span>${more}</div>`;
  if (!open) return row;
  /* kolor gałęzi jak na mapie: dzieci korzenia dostają kolejne kolory palety, głębsze – kolor rodzica */
  const ch = n.children.map((c, i) => treeRow(c, d === 0 ? COL[i % COL.length] : col, d + 1)).join('');
  return row + `<div class="tg" role="group" style="--c:${d ? cl : 'var(--line)'}">${ch}</div>`;
}

/** przebudowa listy (po `render()`, gdy drzewko widać); przewinięcie zostaje */
function treeDraw() {
  if (!trv) return;
  const t = $('tree'),
    y = t.scrollTop,
    n = treeCount();
  t.style.setProperty('--ff', ff()); /* krój mapy */
  t.innerHTML =
    `<div class="th">${n} ${pl(n, 'węzeł', 'węzły', 'węzłów')}</div>` +
    root.children.map(r => treeRow(r, '', 0)).join('');
  t.scrollTop = y;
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
  const id = treeRowId(e.target);
  if (!id) return void (editing && endEdit()); /* klik obok wierszy zatwierdza edycję, jak na mapie */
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
