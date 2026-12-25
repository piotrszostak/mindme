/* Start: górny pasek, wczytanie zapisanej mapy, pierwszy render. */
buildHelp();
extUi();
buildSide();
/* ---- górny pasek: ikony (przełącznik widoków także z podpisem) + objaśnienia ---- */
document.querySelectorAll('#top [data-tip]').forEach(b => {
  if (!(b instanceof HTMLElement)) return;
  if (b.dataset.ic)
    b.innerHTML = icon(b.dataset.ic) + (b.dataset.lbl ? `<span class="vl">${b.dataset.lbl}</span>` : '');
  b.setAttribute('aria-label', b.dataset.tip || '');
});
/** punkt pod przyciskiem (pozycja menu) @param {Element} b @returns {[number, number]} */
const below = b => {
  const r = b.getBoundingClientRect();
  return [r.left, r.bottom + 4];
};
$('bp').onclick = toggleSide;
$('bu').onclick = () => (tv ? mdHistory('undo') : undo());
$('br').onclick = () => (tv ? mdHistory('redo') : redo());
/* w widoku .md przycisk nie zabiera fokusu z tekstu (na telefonie klawiatura zostaje) */
for (const id of /** @type {const} */ (['bu', 'br']))
  $(id).addEventListener('mousedown', e => tv && e.preventDefault());
$('bf').onclick = () => fitView();
$('tagFX').onclick = () => setTagF('');
$('bz').onclick = () => actOf($('bz').dataset.act || 'foldall').f?.();
$('bt').onclick = () => setView('md');
$('btr').onclick = () => setView('tree');
/* telefon: ikona bieżącego widoku rozwija menu Mapa / .md / Drzewko (3.6) */
$('bvt').onclick = () =>
  menuToggle($('bvt'), () => {
    const [x, y] = below($('bvt'));
    viewMenu(x, y);
  });
$('fn').onclick = () => toast(saveDesc()); /* nazwa i kropka zapisu: stuknięcie pokazuje stan zapisu */
$('bv').onclick = () => setView('map');
$('bm').onclick = () =>
  menuToggle($('bm'), () => {
    const [x, y] = below($('bm'));
    moreMenu(x, y);
  });
try {
  const th = localStorage.getItem('mm.theme');
  if (th) document.documentElement.dataset.theme = th;
  if (localStorage.getItem('mm.dots') === 'off') document.documentElement.dataset.dots = 'off';
  if (localStorage.getItem('mm.depth') === 'off') document.documentElement.dataset.depth = 'off';
} catch (e) {}
try {
  const s = (lsLast = localStorage.getItem('mm.md'));
  if (s) {
    root = parse(s);
    sel = first().id;
  } else useNewLook(); /* pierwszy start: mapa startowa z wyglądem nowych map */
} catch (e) {}
syncLayout();
syncText();
window.addEventListener('resize', () => {
  closeMenu();
  closeEmoji();
  render();
});
render();
openView();
const selfOk = selfTest();
info(selfOk ? 'round-trip OK · ? = pomoc' : 'round-trip BŁĄD', selfOk); /* na telefonie tylko błąd */
if (selfOk) extDataHint(); /* zapisana mapa z danymi wyłączonych rozszerzeń – zamiast powitania */
hint(
  matchMedia('(hover: none)').matches
    ? 'przytrzymaj – menu · stuknij 2× – edytuj'
    : 'dwuklik – edytuj · PPM – menu · przeciągnij węzeł – przenieś'
);
