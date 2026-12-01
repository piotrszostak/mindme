/* ---- tryb vim w edytorze .md (decyzja 2026-11-30, tylko komputer) ----
   Po wejściu w .md pisanie jak w zwykłym polu (INSERT); Esc → tryb vim (VIM), drugi Esc → mapa.
   Pole `#txt` zostaje zwykłym polem tekstowym: kursor vima to jego zaznaczenie (początek), kursor-blok rysuje
   warstwa `#mdHl` (mdbar.js), a każda zmiana tekstu idzie przez `mdApply` (Ctrl+Z / u cofa ją). */

/** tryb: '' – pisanie, 'n' – vim, 'v' – zaznaczanie znakami, 'V' – zaznaczanie liniami */
let vm = /** @type {'' | 'n' | 'v' | 'V'} */ ('');
/** wpisane, a jeszcze niewykonane klawisze vima: licznik, operator (d c y), prefiks `g` */
let vk = { n: '', op: '', g: false };
const vkNone = () => ({ n: '', op: '', g: false });
/** kolumna zapamiętana przy ruchu j / k (krótsza linia po drodze jej nie gubi); -1 – brak */
let vWant = -1;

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
  vk = vkNone();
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

/** numer linii pozycji p @param {string} v @param {number} p */
const vLn = (v, p) => {
  let n = 0;
  for (let i = v.indexOf('\n'); i >= 0 && i < p; i = v.indexOf('\n', i + 1)) n++;
  return n;
};
/** ostatnia linia (końcowe `\n` nie tworzy nowej linii, jak w vimie) @param {string} v */
const vLast = v => vLn(v, v.length) - (v.endsWith('\n') && v.length ? 1 : 0);
/** początek linii nr n (obcięty do istniejących) @param {string} v @param {number} n */
function vLineAt(v, n) {
  n = Math.max(0, Math.min(n, vLast(v)));
  let p = 0;
  for (let i = 0; i < n; i++) p = v.indexOf('\n', p) + 1;
  return p;
}
/** pierwszy niebiały znak linii z pozycją p @param {string} v @param {number} p */
const vFirst = (v, p) => {
  const s = vLs(v, p);
  return s + (/^[ \t]*/.exec(v.slice(s, vLe(v, p)))?.[0].length || 0);
};
/** rodzaj znaku do ruchu po słowach: 0 – biały, 1 – litera / cyfra / `_`, 2 – reszta @param {string | undefined} ch */
const vCls = ch => (ch === undefined || /\s/.test(ch) ? 0 : /[\p{L}\p{N}_]/u.test(ch) ? 1 : 2);
/** początek następnego słowa (pusta linia też jest słowem) @param {string} v @param {number} i */
function vW(v, i) {
  const c = vCls(v[i]);
  if (c) while (i < v.length && vCls(v[i]) === c) i++;
  while (i < v.length && !vCls(v[i])) {
    if (v[i] === '\n' && v[i + 1] === '\n') return i + 1;
    i++;
  }
  return i;
}
/** początek bieżącego albo poprzedniego słowa @param {string} v @param {number} i */
function vB(v, i) {
  i--;
  while (i > 0 && !vCls(v[i])) {
    if (v[i] === '\n' && v[i - 1] === '\n') return i;
    i--;
  }
  const c = vCls(v[i]);
  while (i > 0 && vCls(v[i - 1]) === c) i--;
  return Math.max(0, i);
}
/** koniec bieżącego albo następnego słowa @param {string} v @param {number} i */
function vE(v, i) {
  i++;
  while (i < v.length && !vCls(v[i])) i++;
  const c = vCls(v[i]);
  while (i + 1 < v.length && vCls(v[i + 1]) === c) i++;
  return Math.min(i, v.length);
}
/**
 * ruch vima z pozycji p; null – to nie ruch. `lin` – liniowy (j k G gg: operator bierze całe linie),
 * `inc` – włącznie ze znakiem docelowym (e $: operator bierze też ten znak)
 * @param {string} k klawisz (gg jako 'g') @param {number} n licznik (0 – brak) @param {string} v @param {number} p
 * @param {boolean} op ruch dla operatora (l i $ mogą dojść do końca linii)
 * @returns {{ to: number, lin?: boolean, inc?: boolean } | null}
 */
function vMotion(k, n, v, p, op) {
  const m = n || 1,
    s = vLs(v, p),
    e = vLe(v, p);
  if (k !== 'j' && k !== 'k') vWant = -1;
  switch (k) {
    case 'h':
    case 'Backspace':
      return { to: Math.max(s, p - m) };
    case 'l':
    case ' ':
      return { to: Math.min(op ? e : Math.max(s, e - 1), p + m) };
    case 'j':
    case 'k': {
      if (vWant < 0) vWant = p - s;
      const ln = vLn(v, p) + (k === 'j' ? m : -m),
        a = vLineAt(v, ln);
      return { to: Math.min(a + vWant, Math.max(a, vLe(v, a) - (op ? 0 : 1))), lin: true };
    }
    case 'w': {
      let i = p;
      for (let x = 0; x < m; x++) i = vW(v, i);
      return { to: i };
    }
    case 'b': {
      let i = p;
      for (let x = 0; x < m; x++) i = vB(v, i);
      return { to: i };
    }
    case 'e': {
      let i = p;
      for (let x = 0; x < m; x++) i = vE(v, i);
      return { to: i, inc: true };
    }
    case '0':
      return { to: s };
    case '^':
      return { to: vFirst(v, p) };
    case '$': {
      const a = vLineAt(v, vLn(v, p) + m - 1),
        z = vLe(v, a);
      return { to: op ? Math.max(a, z - 1) : z, inc: op && z > a };
    }
    case 'G':
    case 'g':
      return { to: vFirst(v, vLineAt(v, n ? n - 1 : k === 'G' ? vLast(v) : 0)), lin: true };
  }
  return null;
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
  vk = vkNone();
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
    if (vk.n || vk.op || vk.g) vk = vkNone();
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
    if (k === 'Backspace') {
      vGo(/** @type {{ to: number }} */ (vMotion('h', parseInt(vk.n, 10) || 0, v, p, false)).to);
      vk = vkNone();
    }
    return ['Enter', 'Tab', 'Backspace', 'Delete'].includes(k);
  }
  if (/[0-9]/.test(k) && (k !== '0' || vk.n) && !vk.g) {
    vk.n += k;
    return true;
  }
  if (k === 'g' && !vk.g) {
    vk.g = true;
    return true;
  }
  const n = parseInt(vk.n, 10) || 0;
  const mk = vk.g ? (k === 'g' ? 'g' : '') : k;
  vk.g = false;
  const mv = mk ? vMotion(mk, n, v, p, false) : null;
  if (mv) {
    vk = vkNone();
    vGo(mv.to);
    return true;
  }
  vk = vkNone();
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
      vk = vkNone();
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
    if ((ev === 'mouseup' || ev === 'keyup') && vm === 'n') vGo(vCur()); /* strzałka nie zostawia bloku za linią */
    else mdMark();
  });
