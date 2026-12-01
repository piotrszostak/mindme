/* ---- tryb vim w edytorze .md (decyzja 2026-11-30, tylko komputer) ----
   Po wejściu w .md pisanie jak w zwykłym polu (INSERT); Esc → tryb vim (VIM), drugi Esc → mapa.
   Pole `#txt` zostaje zwykłym polem tekstowym: kursor vima to jego zaznaczenie (początek), kursor-blok rysuje
   warstwa `#mdHl` (mdbar.js), a każda zmiana tekstu idzie przez `mdApply` (Ctrl+Z / u cofa ją). */

/** tryb: '' – pisanie, 'n' – vim, 'v' – zaznaczanie znakami, 'V' – zaznaczanie liniami */
let vm = /** @type {'' | 'n' | 'v' | 'V'} */ ('');
/** wpisane, a jeszcze niewykonane klawisze vima: licznik, operator, prefiks `g` */
let vk = '';

/** vim tylko na komputerze: na telefonie (układ ≤ 600 px albo ekran bez myszy) Esc dalej wraca do mapy */
const vimOk = () => !matchMedia('(max-width: 600px), (hover: none)').matches;
/** napis trybu na pasku stanu */
function vimMode() {
  setMode('TEKST · ' + (vm === 'n' ? 'VIM' : vm ? 'VISUAL' : 'INSERT'));
  document.body.classList.toggle('md-vim', !!vm);
}
/** wejście w widok .md, wyjście z niego, podgląd – zawsze od pisania */
function vimReset() {
  vm = '';
  vk = '';
  if (tv && vimOk()) {
    vimMode();
    hint('Esc – tryb vim, Esc Esc – wróć do mapy');
  } else document.body.classList.remove('md-vim');
}

/* ---- tekst: linie i pozycje ---- */
/** początek linii z pozycją p @param {string} v @param {number} p */
const vLs = (v, p) => v.lastIndexOf('\n', p - 1) + 1;
/** koniec linii (pozycja znaku `\n` albo koniec tekstu) @param {string} v @param {number} p */
const vLe = (v, p) => {
  const i = v.indexOf('\n', p);
  return i < 0 ? v.length : i;
};
/** pozycja dozwolona w trybie vim: na znaku linii, nie za jej końcem (pusta linia – na jej początku)
 * @param {string} v @param {number} p */
function vClamp(v, p) {
  p = Math.max(0, Math.min(p, v.length));
  const s = vLs(v, p),
    e = vLe(v, p);
  return e > s ? Math.min(p, e - 1) : s;
}

/** kursor vima (początek zaznaczenia pola) */
const vCur = () => $('txt').selectionStart;
/** ustaw kursor (tryb vim: zaznaczenie zwinięte) @param {number} p */
function vGo(p) {
  const t = $('txt');
  p = vClamp(t.value, p);
  t.setSelectionRange(p, p);
  mdMark();
}

/** zakresy do narysowania na warstwie: kursor-blok @returns {[number, number, string][]} */
function vimMarks() {
  if (!tv || mdPv || !vm || document.activeElement !== $('txt')) return [];
  const t = $('txt');
  const p = vm === 'n' ? t.selectionStart : vHead;
  return [[p, p + 1, 'vc']];
}
/** głowa zaznaczenia v / V (kursor-blok); kotwica to drugi koniec */
let vHead = 0;

/** przejście do pisania w pozycji p @param {number} p */
function vInsert(p) {
  const t = $('txt');
  vm = '';
  vk = '';
  t.setSelectionRange(p, p);
  vimMode();
  mdMark();
}

/**
 * klawisz w trybie vim; true – obsłużony (nie trafia dalej)
 * @param {KeyboardEvent} e
 */
function vimKey(e) {
  const t = $('txt'),
    v = t.value,
    p = vCur(),
    k = e.key,
    c = e.ctrlKey || e.metaKey;
  if (k === 'Escape') {
    if (vk) vk = '';
    else if (vm === 'n') {
      /* „Wróć do tekstu” w pytaniu o utracone linie – zostajemy w vimie */
      toggleText().then(() => tv && (vimMode(), mdMark()));
    } else {
      vm = 'n';
      vGo(vHead);
      vimMode();
    }
    return true;
  }
  if (c || e.altKey) return false; /* Ctrl+S, Ctrl+Z, Alt+↑… – jak w pisaniu */
  if (k.length !== 1) {
    /* strzałki, Home, End… ruszają kursorem pola; klawisze edycji nic nie robią */
    return ['Enter', 'Tab', 'Backspace', 'Delete'].includes(k);
  }
  switch (k) {
    case 'i':
      vInsert(p);
      break;
    case 'a':
      vInsert(Math.min(p + 1, vLe(v, p)));
      break;
    case 'I':
      vInsert(vLs(v, p) + (/^[ \t]*/.exec(v.slice(vLs(v, p)))?.[0].length || 0));
      break;
    case 'A':
      vInsert(vLe(v, p));
      break;
    case 'o':
    case 'O': {
      const at = k === 'o' ? vLe(v, p) : vLs(v, p);
      mdApply({ from: at, to: at, text: '\n', s: at, e: at });
      vInsert(k === 'o' ? at + 1 : at);
      break;
    }
  }
  return true;
}

/* przed obsługą pola z files.js (Esc → mapa) i mdbar.js (Tab, Enter): nasłuch w fazie przechwytywania */
$('txt').addEventListener(
  'keydown',
  e => {
    if (e.isComposing || !tv || mdPv) return;
    if (!vm) {
      if (!vimOk() || e.key !== 'Escape' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      /* pisanie → vim: kursor cofa się o znak, jak w vimie */
      const t = $('txt'),
        p = t.selectionStart;
      vm = 'n';
      vk = '';
      vimMode();
      hint('Esc – wróć do mapy, i – pisanie');
      vGo(p > vLs(t.value, p) ? p - 1 : p);
    } else if (!vimKey(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  },
  { capture: true }
);
/* klik myszą w trybie vim przesuwa kursor-blok (trybu nie zmienia) */
for (const ev of ['mouseup', 'keyup', 'focus', 'blur'])
  $('txt').addEventListener(ev, () => {
    if (!vm) return;
    if (ev === 'mouseup' && vm === 'n') vGo(vCur());
    else mdMark();
  });
