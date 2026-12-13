/* Notatka do węzła (4.1, decyzja 2026-12-12): pole `#note` – na komputerze okienko pod węzłem, na telefonie panel
   od dołu nad klawiaturą. Enter – nowa linia; Esc, Ctrl+Enter, ✕ i kliknięcie obok zamykają i zapisują;
   cała edycja to jeden krok cofania; puste pole usuwa notatkę. */
/** @type {{ id: number, pre: string } | null} otwarta notatka: węzeł i stan sprzed otwarcia (cofanie) */
let noteEd = null;
const noteEl = $('note'),
  noteT = $('noteT');

/** otwórz notatkę węzła `id` (bez notatki – puste pole) @param {number} [id] */
function openNote(id = sel) {
  const f = id ? find(id) : null;
  if (!f) return info('najpierw zaznacz węzeł');
  if (noteEd) {
    if (noteEd.id === id) return void noteT.focus();
    closeNote();
  }
  if (editing) endEdit();
  closeMenu();
  closeEmoji();
  sel = id;
  noteEd = { id, pre: snapStr() };
  noteT.value = f.n.note || '';
  $('noteH').textContent = f.n.text.split('\n')[0] || '(bez tekstu)';
  noteEl.classList.toggle('sheet', sheet());
  noteEl.classList.add('open');
  render(true);
  notePlace();
  noteT.focus({ preventScroll: true });
  noteT.setSelectionRange(noteT.value.length, noteT.value.length);
  setMode('NOTATKA');
  hint('Enter – nowa linia · Esc / Ctrl+Enter / klik obok – zapisz i zamknij');
}
/** zapisz pole do modelu: jeden krok cofania na całą edycję; zwraca, czy coś się zmieniło
 * @param {boolean} [keep] zostaw pole otwarte (zapis w tle, np. przy schowaniu karty) */
function noteCommit(keep) {
  if (!noteEd) return false;
  const f = find(noteEd.id);
  if (!f) return false;
  const v = noteLines(noteT.value).join('\n'),
    old = f.n.note || '';
  if (v === noteLines(old).join('\n')) return false;
  if (v) f.n.note = v;
  else delete f.n.note;
  /* jak `snap()`, ale ze stanem sprzed otwarcia pola */
  undoS.push(noteEd.pre);
  if (undoS.length > 300) undoS.shift();
  redoS = [];
  histN++;
  if (keep) noteEd.pre = snapStr();
  changed();
  return true;
}
/** zamknij pole notatki, zapisując zmiany */
function closeNote() {
  if (!noteEd) return;
  const ch = noteCommit();
  noteEd = null;
  noteT.blur(); /* ukryte pole z fokusem połyka klawisze (Chromium) */
  noteEl.classList.remove('open');
  setMode('NORMAL');
  hint('');
  if (!ch) render(true);
}
/** „Usuń notatkę” z menu @param {number} [id] */
function delNote(id = sel) {
  const f = id ? find(id) : null;
  if (!f || !hasNote(f.n)) return info('węzeł nie ma notatki');
  if (noteEd && noteEd.id === id) {
    noteT.value = '';
    return closeNote();
  }
  snap();
  delete f.n.note;
  changed();
}
/** czy punkt ekranu trafia w ikonę 📝 węzła `id` (z zapasem `pad` px) @param {number} id @param {number} x @param {number} y @param {number} pad */
function noteHit(id, x, y, pad) {
  const r = document.querySelector(`#g .n[data-id="${id}"] .nt`)?.getBoundingClientRect();
  return !!r && x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
}
/** komputer: okienko pod węzłem (nad nim, gdy brak miejsca), w granicach ekranu; telefon – CSS (panel od dołu) */
function notePlace() {
  if (!noteEd || noteEl.classList.contains('sheet')) return;
  /* drzewko: pod wierszem (przykrywa jego notatkę – to ona jest w polu), mapa: pod węzłem */
  const r = document
    .querySelector(trv ? `#tree .trw[data-id="${noteEd.id}"]` : `#g .n[data-id="${noteEd.id}"] rect`)
    ?.getBoundingClientRect();
  if (!r) return;
  const w = noteEl.offsetWidth,
    h = noteEl.offsetHeight,
    below = r.bottom + 8,
    top = below + h <= innerHeight - 4 ? below : Math.max(4, r.top - h - 8);
  noteEl.style.left = Math.max(4, Math.min(r.left, innerWidth - w - 4)) + 'px';
  noteEl.style.top = top + 'px';
}
noteT.addEventListener('keydown', e => {
  e.stopPropagation(); /* klawisze piszą w polu, nie trafiają do skrótów mapy */
  if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
    e.preventDefault();
    closeNote();
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault(); /* Ctrl+S z pola nie dociera do `normal()` – zapis tutaj */
    closeNote();
    save();
  }
});
$('noteX').innerHTML = icon('close');
$('noteX').addEventListener('click', () => closeNote());
/** notatka zamknięta naciśnięciem obok: węzeł i czas – ponowne kliknięcie 📝 (albo notatki w drzewku) zamyka,
 * a nie otwiera od nowa (prośba użytkownika 2026-12-13) */
let noteShut = { id: 0, t: -Infinity };
/* kliknięcie obok zamyka i zapisuje; samo kliknięcie działa dalej (np. zaznacza inny węzeł) */
document.addEventListener(
  'pointerdown',
  e => {
    if (!noteEd) return void (noteShut = { id: 0, t: -Infinity }); /* liczy się tylko naciśnięcie, które zamknęło */
    if (e.target instanceof Node && noteEl.contains(e.target)) return;
    noteShut = { id: noteEd.id, t: performance.now() };
    closeNote();
  },
  true
);
/** stuknięcie w 📝 albo w notatkę w drzewku: otwiera, a gdy to samo naciśnięcie właśnie ją zamknęło – nic
 * @param {number} id */
function noteTap(id) {
  if (noteShut.id === id && performance.now() - noteShut.t < 1000) return void (noteShut = { id: 0, t: -Infinity });
  openNote(id);
}
/* schowanie karty (inna aplikacja na telefonie, zamknięcie) – zapis bez zamykania, żeby nic nie zginęło */
document.addEventListener('visibilitychange', () => {
  if (document.hidden) noteCommit(true);
});
window.addEventListener('resize', () => {
  if (!noteEd) return;
  noteEl.classList.toggle('sheet', sheet());
  notePlace();
});
