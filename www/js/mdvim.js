/* ---- tryb vim w edytorze .md (decyzja 2026-11-30, tylko komputer) ----
   Po wejściu w .md pisanie jak w zwykłym polu (INSERT); Esc → tryb vim (VIM). Do mapy: `:q` albo przycisk „Mapa”
   (drugi Esc nic nie robi, jak w vimie – 2026-12-03). Tab / Shift+Tab – wcięcie linii (mdEdit z mdbar.js).
   Pole `#txt` zostaje zwykłym polem tekstowym: kursor vima to jego zaznaczenie (początek), kursor-blok rysuje
   warstwa `#mdHl` (mdbar.js), a każda zmiana tekstu idzie przez `mdApply` (Ctrl+Z / u cofa ją). */

/** tryb: '' – pisanie, 'n' – vim, 'v' – zaznaczanie znakami, 'V' – zaznaczanie liniami */
let vm = /** @type {'' | 'n' | 'v' | 'V' | 'R'} */ ('');
/** tekst przed zmianą, która otworzyła pisanie (i, c, o, R…); przy Esc całe pisanie staje się jednym krokiem cofania */
let vIns = /** @type {string | null} */ (null);
/** R: znaki nadpisane po kolei (null – dopisany za końcem linii); Backspace je przywraca */
let vRs = /** @type {(string | null)[]} */ ([]);
/** wpisane, a jeszcze niewykonane klawisze vima: licznik, operator (d c y), prefiks `g` */
let vk = { n: '', m: 0, op: '', g: false, r: false };
const vkNone = () => ({ n: '', m: 0, op: '', g: false, r: false });
/** schowek vima (y, d, x, c → p, P); `lin` – całe linie. Osobny od schowka systemowego (Ctrl+V). */
let vReg = { t: '', lin: false };
/** kolumna zapamiętana przy ruchu j / k (krótsza linia po drodze jej nie gubi); -1 – brak */
let vWant = -1;

/** podpowiedź w trybie vim: jak wrócić do pisania i do mapy */
const VIM_HINT = 'i – pisanie, :q albo przycisk „Mapa” – wróć do mapy';
/** vim tylko na komputerze: na telefonie (układ ≤ 600 px albo ekran bez myszy) Esc dalej wraca do mapy */
const vimOk = () => !matchMedia('(max-width: 600px), (hover: none)').matches;
/** napis trybu na pasku stanu */
function vimMode() {
  setMode('TEKST · ' + (vm ? { n: 'VIM', v: 'VISUAL', V: 'VISUAL', R: 'REPLACE' }[vm] : 'INSERT'));
  document.body.classList.toggle('md-vim', !!vm && vm !== 'R');
}
/** wejście w widok .md, wyjście z niego, podgląd – zawsze od pisania */
function vimReset() {
  vm = '';
  vIns = null;
  vRs = [];
  vk = vkNone();
  if (tv && vimOk()) {
    vimMode();
    hint('Esc – tryb vim, w nim :q – wróć do mapy');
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
  const t = $('txt'),
    v = t.value,
    z = vLineAt(v, vLast(v));
  /* nie na „linii” za końcowym `\n` (jak w vimie) */
  p = vClamp(v, Math.min(p, vLe(v, z)));
  t.setSelectionRange(p, p);
  mdMark();
}

/** zakresy do narysowania na warstwie: kursor-blok @returns {[number, number, string][]} */
function vimMarks() {
  if (!tv || !vm || vm === 'R' || document.activeElement !== $('txt')) return [];
  const t = $('txt');
  const p = vm === 'n' ? t.selectionStart : vHead;
  return [[p, p + 1, 'vc']];
}
/** głowa zaznaczenia v / V (kursor-blok); kotwica to drugi koniec */
let vHead = 0;

/** przejście do pisania w pozycji p @param {number} p */
/** @param {number} p @param {string} [v0] tekst przed zmianą (c, o) – inaczej bieżący */
function vInsert(p, v0) {
  const t = $('txt');
  vIns = v0 ?? t.value;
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
    p = vm === 'n' ? vCur() : vHead,
    k = e.key,
    c = e.ctrlKey || e.metaKey;
  if (k === 'Escape') {
    /* jak w vimie: Esc kasuje wpisany prefiks, sam nic nie robi; do mapy :q albo przycisk „Mapa” (2026-12-03) */
    if (vk.n || vk.op || vk.g || vk.r) vk = vkNone();
    else if (vm === 'n') hint(VIM_HINT);
    else {
      vm = 'n';
      vGo(vHead);
      vimMode();
    }
    return true;
  }
  if (c && !e.altKey && !e.shiftKey && e.code === 'KeyR') {
    /* ponów (nie przeładowanie strony) */
    vHist('redo', parseInt(vk.n, 10) || 1);
    vk = vkNone();
    return true;
  }
  if (c || e.altKey) return false; /* Ctrl+S, Ctrl+Z, Alt+↑… – jak w pisaniu */
  if (k === 'Tab') {
    /* wcięcie linii (mdEdit z mdbar.js, jak Tab w zwykłym polu); w v / V – zaznaczonych linii, jak > / < */
    if (vm !== 'n') return vimVisualKey(e.shiftKey ? '<' : '>', v, p);
    vk = vkNone();
    const ed = mdEdit(e.shiftKey ? 'outdent' : 'indent', v, p, p);
    if (ed) {
      mdApply(ed);
      vGo(ed.s);
    }
    return true;
  }
  const arrow = { ArrowLeft: 'h', ArrowRight: 'l', ArrowUp: 'k', ArrowDown: 'j' }[k];
  if (vm !== 'n' && arrow && !e.shiftKey) return vimVisualKey(arrow, v, p);
  if (k.length !== 1) {
    /* strzałki, Home, End… ruszają kursorem pola; klawisze edycji nic nie robią */
    if (k === 'Backspace') {
      vGo(/** @type {{ to: number }} */ (vMotion('h', parseInt(vk.n, 10) || 0, v, p, false)).to);
      vk = vkNone();
    }
    return ['Enter', 'Backspace', 'Delete'].includes(k);
  }
  if (vk.r) {
    /* r<znak>: zamiana m znaków od kursora (za mało w linii – nic), kursor na ostatnim */
    const m = parseInt(vk.n, 10) || 1;
    vk = vkNone();
    if (k.length === 1 && vLe(v, p) - p >= m) {
      mdApply({ from: p, to: p + m, text: k.repeat(m), s: p, e: p });
      vGo(p + m - 1);
    }
    return true;
  }
  if (/[0-9]/.test(k) && (k !== '0' || vk.n) && !vk.g) {
    vk.n += k;
    return true;
  }
  if (k === 'g' && !vk.g) {
    vk.g = true;
    return true;
  }
  if (vm !== 'n') return vimVisualKey(k, v, p);
  const n0 = parseInt(vk.n, 10) || 0,
    n = vk.m ? vk.m * (n0 || 1) : n0,
    m = n || 1;
  if ('dcy'.includes(k) && !vk.g) {
    if (!vk.op) {
      /* d, c, y – czekają na ruch; ten sam klawisz drugi raz (dd, cc, yy) – całe linie */
      vk = { ...vkNone(), m: n0, op: k };
      return true;
    }
    if (vk.op === k) {
      vOp(k, p, vLineAt(v, vLn(v, p) + m - 1), true, false);
      vk = vkNone();
      return true;
    }
  }
  let mk = vk.g ? (k === 'g' ? 'g' : '') : k;
  let mv = mk ? vMotion(mk, n, v, p, !!vk.op) : null;
  /* cw jak ce (vim): do końca bieżącego słowa, bez odstępu za nim */
  if (vk.op === 'c' && mk === 'w' && vCls(v[p])) {
    let i = p;
    while (i + 1 < v.length && vCls(v[i + 1]) === vCls(v[p])) i++;
    for (let x = 1; x < m; x++) i = vE(v, i);
    mv = { to: i, inc: true };
    mk = 'e';
  }
  const op = vk.op;
  vk = vkNone();
  if (mv && op) {
    let to = mv.to;
    /* dw na ostatnim słowie linii nie łączy linii */
    if (mk === 'w' && to > vLe(v, p) && vLe(v, p) > p) to = vLe(v, p);
    vOp(op, p, to, !!mv.lin, !!mv.inc);
    return true;
  }
  if (mv) {
    vGo(mv.to);
    return true;
  }
  if (op) return true; /* operator z nieznanym ruchem – przerwany */
  switch (k) {
    case 'x': {
      const e = vLe(v, p);
      if (e > p) vOp('d', p, Math.min(e, p + m), false, false);
      break;
    }
    case 'p':
    case 'P':
      vPut(k === 'p', m);
      break;
    case 'u':
      vHist('undo', m);
      break;
    case '/':
    case ':':
      vimFindOpen(k === ':');
      break;
    case 'n':
    case 'N':
      vNext(k === 'n' ? 1 : -1, m);
      break;
    case 'r':
      vk = { ...vkNone(), n: n ? String(n) : '', r: true };
      break;
    case 'R':
      vIns = v;
      vRs = [];
      vm = 'R';
      t.setSelectionRange(p, p);
      vimMode();
      mdMark();
      break;
    case 'C': {
      const mv = /** @type {{ to: number, inc?: boolean }} */ (vMotion('$', n, v, p, true));
      vOp('c', p, mv.to, false, !!mv.inc);
      break;
    }
    case 'v':
    case 'V':
      vm = k;
      vA = vHead = p;
      vimMode();
      vSel();
      break;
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
      vInsert(k === 'o' ? at + 1 : at, v);
      break;
    }
  }
  return true;
}

/** cofnij / ponów n razy (historia pola – ta sama co Ctrl+Z) @param {'undo' | 'redo'} c @param {number} n */
function vHist(c, n) {
  for (let i = 0; i < n; i++) mdHistory(c);
  vGo(vCur());
}
/**
 * operator d / c / y od kursora p do pozycji `to`
 * @param {string} op @param {number} p @param {number} to @param {boolean} lin całe linie @param {boolean} inc ze znakiem `to`
 */
function vOp(op, p, to, lin, inc) {
  const v = $('txt').value;
  let a, b;
  if (lin) {
    const l1 = Math.min(vLn(v, p), vLn(v, to)),
      l2 = Math.max(vLn(v, p), vLn(v, to));
    a = vLineAt(v, l1);
    b = vLe(v, vLineAt(v, l2));
    vReg = { t: v.slice(a, b), lin: true };
    if (op === 'y') return vGo(vLn(v, p) === l1 ? p : a);
    if (op === 'c') {
      mdApply({ from: a, to: b, text: '', s: a, e: a });
      return vInsert(a, v);
    }
    /* d: linie razem z końcem linii (ostatnia – z końcem poprzedniej) */
    if (b < v.length) b++;
    else if (a > 0) a--;
    mdApply({ from: a, to: b, text: '', s: a, e: a });
    const w = $('txt').value;
    return vGo(vFirst(w, vLineAt(w, l1)));
  }
  a = Math.min(p, to);
  b = Math.max(p, to) + (inc ? 1 : 0);
  if (b <= a && op !== 'c') return vGo(a);
  vReg = { t: v.slice(a, b), lin: false };
  if (op === 'y') return vGo(a);
  mdApply({ from: a, to: b, text: '', s: a, e: a });
  if (op === 'c') return vInsert(a, v);
  vGo(a);
}
/** wklej schowek vima n razy: p – za kursorem / pod linią, P – przed / nad @param {boolean} after @param {number} n */
function vPut(after, n) {
  const v = $('txt').value,
    p = vCur(),
    r = vReg;
  if (!r.t && !r.lin) return;
  if (r.lin) {
    const body = Array(n).fill(r.t).join('\n');
    const at = after ? vLe(v, p) : vLs(v, p),
      text = after ? '\n' + body : body + '\n',
      s = after ? at + 1 : at;
    mdApply({ from: at, to: at, text, s, e: s });
    return vGo(vFirst($('txt').value, s));
  }
  const body = r.t.repeat(n),
    at = after && vLe(v, p) > p ? p + 1 : p;
  mdApply({ from: at, to: at, text: body, s: at, e: at });
  vGo(at + body.length - 1);
}

/* ---- zaznaczanie v (znaki) i V (linie): kotwica `vA`, głowa `vHead` (kursor-blok); zaznaczenie pola pokazuje zakres ---- */
let vA = 0;
/** zaznaczenie pola według kotwicy i głowy */
function vSel() {
  const t = $('txt'),
    v = t.value;
  let a = Math.min(vA, vHead),
    b = Math.max(vA, vHead);
  if (vm === 'V') {
    a = vLs(v, a);
    b = vLe(v, b);
  } else b = Math.min(b + 1, v.length);
  t.setSelectionRange(a, b, vHead < vA ? 'backward' : 'forward');
  mdMark();
}
/**
 * klawisz w trybie zaznaczania (licznik i prefiks g już w `vk`)
 * @param {string} k @param {string} v @param {number} p głowa @returns {true}
 */
function vimVisualKey(k, v, p) {
  const n = parseInt(vk.n, 10) || 0,
    mk = vk.g ? (k === 'g' ? 'g' : '') : k;
  vk = vkNone();
  const mv = mk ? vMotion(mk, n, v, p, false) : null;
  if (mv) {
    vHead = vClamp(v, mv.to);
    return (vSel(), true);
  }
  const a = Math.min(vA, vHead),
    b = Math.max(vA, vHead),
    lin = vm === 'V';
  if (k === 'v' || k === 'V') {
    if (vm === k) {
      vm = 'n';
      vimMode();
      vGo(vHead);
    } else {
      vm = k;
      vimMode();
      vSel();
    }
    return true;
  }
  if ('dxyc<>'.includes(k)) {
    vm = 'n';
    vimMode();
    if (k === '<' || k === '>') {
      const ed = mdEdit(k === '>' ? 'indent' : 'outdent', v, vLs(v, a), vLe(v, b));
      if (ed) mdApply(ed);
      const w = $('txt').value;
      vGo(vFirst(w, vLineAt(w, vLn(v, a))));
    } else vOp(k === 'x' ? 'd' : k, a, b, lin, !lin);
  }
  return true;
}

/* ---- / n N i komendy „:” – w polu szukania w tekście (#mdQ, mdbar.js) ---- */
/** kursor przed `/` albo `:` (Esc w polu wraca tutaj); -1 – pole otwarte nie z vima */
let vFind = -1;
/** Enter w polu: przyjmij trafienie */
let vFindOk = false;
/** pole zaczęte od `:` – komenda zamiast szukania */
let vCmd = false;
/** @param {boolean} cmd */
function vimFindOpen(cmd) {
  const p = vCur(),
    q = $('mdQ');
  mdFindOpen();
  vFind = p;
  vCmd = cmd;
  mdFrom = p + 1; /* jak w vimie: następne trafienie, nie to pod kursorem */
  mdHits = [];
  mdHi = -1;
  q.value = cmd ? ':' : '';
  $('mdQn').textContent = cmd ? 'w, q, wq, x' : '';
  mdMark(null);
}
/** wpisywanie w polu: komenda nie szuka; true – obsłużone */
function vimQInput() {
  if (vCmd && $('mdQ').value.startsWith(':')) return true;
  vCmd = false;
  return false;
}
/** Enter w polu otwartym z vima; true – obsłużony */
function vimQEnter() {
  if (vFind < 0) return false;
  const q = $('mdQ').value;
  if (vCmd && q.startsWith(':')) {
    vimCmdRun(q.slice(1).trim());
    return true;
  }
  vFindOk = true;
  if (!mdHits.length && q) info('nie znaleziono: ' + q);
  mdFindClose();
  return true;
}
/** pole szukania zamknięte (mdFindClose): kursor na przyjętym trafieniu albo z powrotem przed `/` */
function vimFindDone() {
  if (!vm) return;
  const h = vFindOk ? mdHits[mdHi] : null,
    at = h ? h[0] : vFind >= 0 ? vFind : vCur();
  vFind = -1;
  vFindOk = false;
  vCmd = false;
  if (vm === 'n') vGo(at);
}
/** n / N: następne / poprzednie wystąpienie ostatnio szukanego tekstu @param {number} d @param {number} m */
function vNext(d, m) {
  const q = $('mdQ').value;
  if (!q || q.startsWith(':')) return info('najpierw szukaj: /');
  const h = textHits(q, $('txt').value);
  if (!h.length) return info('nie znaleziono: ' + q);
  let p = vCur();
  for (let x = 0; x < m; x++) {
    let i = d > 0 ? h.findIndex(([a]) => a > p) : h.length - 1 - [...h].reverse().findIndex(([a]) => a < p);
    if (i >= h.length) i = -1;
    if (i < 0) i = d > 0 ? 0 : h.length - 1;
    p = h[i][0];
  }
  vGo(p);
}
/** komenda „:” w widoku .md: w – zapis, q – mapa, wq / x – mapa i zapis @param {string} c */
async function vimCmdRun(c) {
  $('mdQ').value = '';
  vFindOk = false;
  mdFindClose();
  /* „Wróć do tekstu” w pytaniu o utracone linie – zostajemy w vimie */
  const back = () => tv && (vimMode(), mdMark());
  if (c === 'w') save();
  else if (c === 'q') await toggleText().then(back);
  else if (c === 'wq' || c === 'x') {
    /* najpierw zamknięcie (tekst trafia do mapy, pyta o utracone linie), potem zapis mapy */
    await toggleText();
    if (!tv) save();
    else back();
  } else info(`nieznana komenda: ${c} (w widoku .md: :w, :q, :wq, :x)`);
}

/**
 * koniec pisania (Esc): zmiany od wejścia w pisanie (`vIns`) zamienia na jeden krok cofania, jak w vimie –
 * cofa kroki pola aż do tekstu sprzed zmiany i wstawia różnicę jedną zmianą
 */
function vGroup() {
  const t = $('txt'),
    v0 = vIns,
    s1 = t.value,
    p1 = t.selectionStart;
  vIns = null;
  vRs = [];
  if (v0 === null || v0 === s1) return;
  for (let i = 0; i < 2000 && t.value !== v0; i++) {
    const was = t.value;
    mdHistory('undo');
    if (t.value === was) break; /* historia się skończyła */
  }
  const v = t.value;
  let a = 0;
  while (a < v.length && a < s1.length && v[a] === s1[a]) a++;
  let z = 0;
  while (z < v.length - a && z < s1.length - a && v[v.length - 1 - z] === s1[s1.length - 1 - z]) z++;
  mdApply({ from: a, to: v.length - z, text: s1.slice(a, s1.length - z), s: p1, e: p1 });
}
/**
 * klawisz w trybie nadpisywania R; true – obsłużony. Znak zastępuje ten pod kursorem (na końcu linii dopisuje),
 * Backspace przywraca nadpisany znak; inne klawisze (strzałki, Enter) działają jak w pisaniu
 * @param {KeyboardEvent} e
 */
function vReplaceKey(e) {
  const t = $('txt'),
    v = t.value,
    p = t.selectionStart,
    k = e.key;
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  if (k === 'Backspace') {
    const o = vRs.pop();
    if (o !== undefined) mdApply({ from: p - 1, to: p, text: o ?? '', s: p - 1, e: p - 1 });
    else {
      /* przed miejscem, od którego zaczęło się nadpisywanie – sam ruch w lewo */
      const q = Math.max(vLs(v, p), p - 1);
      t.setSelectionRange(q, q);
    }
    return true;
  }
  if (k.length !== 1) {
    vRs = [];
    return false;
  }
  const end = p >= vLe(v, p);
  vRs.push(end ? null : v[p]);
  mdApply({ from: p, to: end ? p : p + 1, text: k, s: p + 1, e: p + 1 });
  return true;
}

/* przed obsługą pola z files.js (Esc → mapa) i mdbar.js (Tab, Enter): nasłuch w fazie przechwytywania */
$('txt').addEventListener(
  'keydown',
  e => {
    if (e.isComposing || !tv) return;
    if (!vm) {
      if (!vimOk() || e.key !== 'Escape' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      /* pisanie → vim: całe pisanie jednym krokiem cofania; kursor cofa się o znak, jak w vimie */
      vGroup();
      const t = $('txt'),
        p = t.selectionStart;
      vm = 'n';
      vk = vkNone();
      vimMode();
      hint(VIM_HINT);
      vGo(p > vLs(t.value, p) ? p - 1 : p);
    } else if (vm === 'R' && e.key === 'Escape') {
      vGroup();
      const t = $('txt'),
        p = t.selectionStart;
      vm = 'n';
      vimMode();
      vGo(p > vLs(t.value, p) ? p - 1 : p);
    } else if (vm === 'R' ? !vReplaceKey(e) : !vimKey(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  },
  { capture: true }
);
/* klik myszą w trybie vim przesuwa kursor-blok (trybu nie zmienia) */
for (const ev of ['mouseup', 'keyup', 'focus', 'blur'])
  $('txt').addEventListener(ev, () => {
    if (!vm) return;
    const t = $('txt');
    if (ev === 'mouseup' && vm === 'n' && t.selectionEnd > t.selectionStart) {
      /* przeciągnięcie myszą – zaznaczanie znakami */
      vm = 'v';
      vA = t.selectionStart;
      vHead = Math.max(vA, t.selectionEnd - 1);
      vimMode();
      vSel();
    } else if ((ev === 'mouseup' || ev === 'keyup') && vm === 'n')
      vGo(vCur()); /* strzałka nie zostawia bloku za linią */
    else mdMark();
  });
