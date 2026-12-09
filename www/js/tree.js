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

/* mysz i dotyk: stuknięcie w wiersz zaznacza, w strzałkę – zwija / rozwija (zaznacza też ten wiersz) */
$('tree').addEventListener('click', e => {
  const t = asEl(e.target),
    r = /** @type {HTMLElement | null} */ (t?.closest('.trw'));
  if (!r) return;
  const id = +(r.dataset.id || 0);
  if (t?.closest('.tw') && find(id)?.n.children.length) {
    sel = id;
    fold();
  } else go(id, true);
});

/** zaznaczony wiersz w polu widzenia */
function treeShowSel() {
  const r = sel && $('tree').querySelector(`.trw[data-id="${sel}"]`);
  if (r) r.scrollIntoView({ block: 'nearest' });
}
