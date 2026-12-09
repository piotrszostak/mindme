/* Widok .md (3.3 krok 5): pasek edycji linii – na komputerze na środku górnego paska, na telefonie na dole.
   Czynności działają na liniach z kursorem albo zaznaczeniem i idą przez execCommand('insertText'),
   więc Ctrl+Z w polu tekstowym je cofa (historia przeglądarki). Szukanie w tekście – małe pole pod paskiem. */

/** @type {MdAct[]} czynności paska – jedna tabela dla paska i pomocy;
    `p` – miejsce na pasku telefonu (decyzja 2026-11-30), bez `p` – na telefonie schowane (szukanie – pod lupą u góry) */
const MDA = [
  { id: 'del', ic: 'delline', t: 'Usuń całą linię', k: 'Ctrl+Shift+K', l: 'Usuń', p: 6 },
  { id: 'up', ic: 'up', t: 'Przenieś linię w górę', k: 'Alt+↑', l: 'W górę', p: 4 },
  { id: 'down', ic: 'down', t: 'Przenieś linię w dół', k: 'Alt+↓', l: 'W dół', p: 5 },
  { id: 'indent', ic: 'indent', t: 'Zwiększ wcięcie', k: 'Tab', l: 'Zwiększ', d: '2 spacje', p: 2 },
  { id: 'outdent', ic: 'outdent', t: 'Zmniejsz wcięcie', k: 'Shift+Tab', l: 'Zmniejsz', p: 3 },
  { id: 'paste', ic: 'paste', t: 'Wklej', k: 'Ctrl+V', l: 'Wklej', sep: true, d: 'ze schowka systemowego' },
  {
    id: 'item',
    ic: 'bullets',
    t: 'Nowy punkt listy',
    k: 'Enter',
    l: 'Punkt',
    d: 'Enter na linii listy; przycisk – „- ” przed tekstem linii (za wcięciem), także w pustej linii; na punkcie usuwa „- ”',
    p: 1,
  },
  { id: 'find', ic: 'search', t: 'Szukaj w tekście', k: 'Ctrl+F', l: 'Szukaj', sep: true },
  { id: 'undo', ic: 'undo', t: 'Cofnij', k: 'Ctrl+Z', l: 'Cofnij', p: 7, ph: true },
];
/** przyciski czynności; na telefonie CSS ustawia je w kolejności `p` (--p), resztę chowa (klasa `pm`) */
const mdButtons = () =>
  MDA.map(
    a =>
      (a.sep ? '<span class="sep"></span>' : '') +
      `<button type="button" data-md="${a.id}" data-tip="${a.t} (${a.k})" aria-label="${a.t}"` +
      (a.p ? ` style="--p:${a.p}"` : ' class="pm"') +
      (a.ph ? ' class="ph" disabled' : '') +
      `>${icon(a.ic)}<span class="ml">${a.l}</span></button>`
  ).join('');

/** numer linii pozycji @param {string} v @param {number} p */
const lineAt = (v, p) => v.slice(0, p).split('\n').length - 1;
/**
 * linie z kursorem / zaznaczeniem: a..b; zaznaczenie kończące się na początku linii jej nie obejmuje
 * @param {string} v @param {number} s @param {number} e
 */
function mdLines(v, s, e) {
  const L = v.split('\n'),
    /** @type {number[]} początki linii */
    st = [];
  L.reduce((o, l) => (st.push(o), o + l.length + 1), 0);
  const a = lineAt(v, s);
  let b = lineAt(v, e);
  if (b > a && v[e - 1] === '\n') b--;
  return { L, st, a, b, end: (/** @type {number} */ i) => st[i] + L[i].length };
}
/** znak listy na początku linii: [całość, wcięcie, znak] @param {string} l */
const listMark = l => l.match(/^(\s*)([-*+]) /);

/**
 * zmiana tekstu przez czynność: zastąp [from, to) tekstem `text`, potem zaznacz [s, e) (pozycje w nowym tekście);
 * null – czynność nic nie zmienia (pierwsza linia w górę, brak wcięcia…)
 * @param {string} id @param {string} v @param {number} s @param {number} e @returns {MdEdit | null}
 */
function mdEdit(id, v, s, e) {
  const { L, st, a, b, end } = mdLines(v, s, e),
    blk = L.slice(a, b + 1).join('\n');
  if (id === 'del') {
    if (!v) return null;
    if (b < L.length - 1) {
      /* za usuniętymi tylko końcowe „\n” – kursor na koniec poprzedniej linii, nie w pustą linię pod listą */
      const c = b === L.length - 2 && !L[b + 1] && a > 0 ? st[a] - 1 : st[a];
      return { from: st[a], to: st[b + 1], text: '', s: c, e: c };
    }
    if (a > 0) return { from: st[a] - 1, to: v.length, text: '', s: st[a] - 1, e: st[a] - 1 };
    return { from: 0, to: v.length, text: '', s: 0, e: 0 };
  }
  if (id === 'up') {
    if (a === 0) return null;
    const d = L[a - 1].length + 1;
    return { from: st[a - 1], to: end(b), text: blk + '\n' + L[a - 1], s: s - d, e: e - d };
  }
  if (id === 'down') {
    if (b === L.length - 1) return null;
    const d = L[b + 1].length + 1;
    return { from: st[a], to: end(b + 1), text: L[b + 1] + '\n' + blk, s: s + d, e: e + d };
  }
  if (id === 'indent' || id === 'outdent') {
    /** zmiana długości początku każdej linii a..b (dodane +2 / usunięte −n spacji) */
    const dl = L.slice(a, b + 1).map(l =>
      id === 'indent' ? (a === b || l.trim() ? 2 : 0) : -(l.match(/^(\t| {1,2})/)?.[0].length || 0)
    );
    if (dl.every(x => !x)) return null;
    /** pozycja po zmianie @param {number} p @param {boolean} keep zaznaczenie od początku linii zostaje na nim */
    const map = (p, keep) => {
      let o = p;
      for (let i = a; i <= b; i++) {
        const x = dl[i - a];
        if (p < st[i] || (p === st[i] && keep && x > 0)) break;
        o += x < 0 ? -Math.min(-x, p - st[i]) : x;
      }
      return o;
    };
    const text = L.slice(a, b + 1)
      .map((l, i) => (dl[i] > 0 ? '  ' + l : l.slice(-dl[i])))
      .join('\n');
    return { from: st[a], to: end(b), text, s: map(s, s < e), e: map(e, false) };
  }
  if (id === 'item') {
    /* przełącznik: linia bez znaku listy dostaje „- ” po wcięciu, punkt go traci */
    const live = L.slice(a, b + 1).filter(l => l.trim());
    if (live.length) {
      /** @type {number[]} miejsca wstawienia „- ” (pozycje w starym tekście) */
      const at = [];
      for (let i = a; i <= b; i++)
        if (L[i].trim() && !listMark(L[i]) && !/^\s*(#|<!--)/.test(L[i]))
          at.push(st[i] + (L[i].match(/^\s*/)?.[0].length ?? 0));
      /* same punkty (nagłówek i znacznik zostają) – znak listy znika, wcięcie i tekst zostają */
      if (!at.length) {
        /** @type {number[]} początki znaków listy „- ” do usunięcia (pozycje w starym tekście) */
        const rm = [];
        for (let i = a; i <= b; i++) {
          const m = listMark(L[i]);
          if (m) rm.push(st[i] + m[1].length);
        }
        if (!rm.length) return null;
        /** pozycja po zmianie; kursor w usuwanym znaku – na początek tekstu @param {number} p */
        const back = p => rm.reduce((o, q) => o - Math.max(0, Math.min(2, p - q)), p);
        let text = '';
        rm.reduce((o, q) => ((text += v.slice(o, q)), q + 2), st[a]);
        text += v.slice(rm[rm.length - 1] + 2, end(b));
        return { from: st[a], to: end(b), text, s: back(s), e: back(e) };
      }
      /** pozycja po zmianie; kursor we wcięciu – za nowym znakiem @param {number} p @param {boolean} start */
      const map = (p, start) => {
        let o = p;
        for (const q of at) {
          if (s === e && p >= st[lineAt(v, q)] && p <= q) o += q - p + 2;
          else if (p > q || (p === q && !start)) o += 2;
        }
        return o;
      };
      let text = '';
      at.reduce((o, q) => ((text += v.slice(o, q) + '- '), q), st[a]);
      text += v.slice(at[at.length - 1], end(b));
      return { from: st[a], to: end(b), text, s: map(s, s < e), e: map(e, false) };
    }
    /* pusta linia (same spacje też): punkt w tej samej linii, za jej wcięciem */
    const p = end(b) + 2;
    return { from: end(b), to: end(b), text: '- ', s: p, e: p };
  }
  if (id === 'enter') {
    /* Enter na linii listy (kursor za znakiem listy): nowy punkt; na pustym punkcie – koniec listy */
    const m = listMark(L[a]);
    if (!m || a !== b || s - st[a] < m[0].length) return null;
    if (L[a] === m[0] && s === e && s === end(a)) return { from: st[a], to: end(a), text: '', s: st[a], e: st[a] };
    const ins = '\n' + m[1] + m[2] + ' ';
    return { from: s, to: e, text: ins, s: s + ins.length, e: s + ins.length };
  }
  return null;
}

/** wykonaj zmianę w polu tak, by trafiła do historii cofania przeglądarki @param {MdEdit} p */
function mdApply(p) {
  const t = $('txt'),
    want = t.value.slice(0, p.from) + p.text + t.value.slice(p.to);
  t.focus();
  t.setSelectionRange(p.from, p.to);
  if (p.from !== p.to || p.text) {
    const ok = p.text ? document.execCommand('insertText', false, p.text) : document.execCommand('delete');
    if (!ok || t.value !== want) {
      /* przeglądarka bez execCommand w polu: zmiana bez kroku cofania */
      t.value = want;
      t.dispatchEvent(new Event('input'));
    }
  }
  t.setSelectionRange(p.s, p.e);
}
/** Cofnij / Ponów z górnego paska: historia pola, ta sama co Ctrl+Z (wpisy i czynności paska) @param {'undo' | 'redo'} c */
function mdHistory(c) {
  $('txt').focus();
  document.execCommand(c);
}
/** ile kroków da się ponowić w polu (przeglądarka tego nie podaje): cofnięcie +1, ponowienie −1, inna zmiana – 0 */
let mdRedoN = 0;
/** czy w polu jest co cofnąć (przeglądarka tego też nie podaje): zmiany od otwarcia widoku – zmiana i ponowienie +1,
 * cofnięcie −1; cofnięcie do tekstu z otwarcia (`tvOrig`) – 0, bo przeglądarka łączy pisanie w jeden krok;
 * zmiana bez kroku historii (`Event`, nie `InputEvent` – zapas `mdApply`) się nie liczy */
let mdUndoN = 0;
/** Cofnij / Ponów na górnym pasku w widoku .md – szare, gdy nie ma czego cofnąć / ponowić */
const mdHistSync = () => {
  if (!tv) return;
  $('bu').disabled = !mdUndoN;
  $('br').disabled = !mdRedoN;
  const u = $('mdBar').querySelector('[data-md="undo"]');
  if (u instanceof HTMLButtonElement) u.disabled = !mdUndoN;
};
/** punkt wstawiony Enterem: `p` – pozycja za „- ”, `before` – tekst do niej; null – brak */
let mdAuto = /** @type {{ p: number, before: string } | null} */ (null);
/** własny znak listy wpisany zaraz za punktem z Entera zastępuje go – zamiast „- - …” (znane problemy 9) */
function mdAutoMark() {
  const t = $('txt'),
    m = mdAuto;
  if (!m) return;
  const typed = t.value.slice(m.p, t.selectionStart);
  if (t.selectionStart !== t.selectionEnd || t.value.slice(0, m.p) !== m.before || !/^[-*+] ?$/.test(typed))
    return void (mdAuto = null);
  if (typed.length < 2) return;
  mdAuto = null;
  mdApply({ from: m.p - 2, to: m.p, text: '', s: t.selectionStart - 2, e: t.selectionStart - 2 });
}
$('txt').addEventListener('compositionend', mdAutoMark);
$('txt').addEventListener('input', e => {
  const k = e instanceof InputEvent ? e.inputType : '';
  if (e instanceof InputEvent && !e.isComposing && k.startsWith('insert')) mdAutoMark();
  else if (!(e instanceof InputEvent && e.isComposing)) mdAuto = null;
  mdRedoN = k === 'historyUndo' ? mdRedoN + 1 : k === 'historyRedo' ? Math.max(0, mdRedoN - 1) : 0;
  if (k === 'historyUndo') mdUndoN = $('txt').value === tvOrig ? 0 : Math.max(0, mdUndoN - 1);
  else if (k) mdUndoN++;
  mdHistSync();
});
/** czynność paska na liniach z kursorem / zaznaczeniem @param {string} id */
async function mdDo(id) {
  const t = $('txt');
  if (!tv) return;
  if (id === 'find') return mdFindOpen();
  if (id === 'undo') return mdHistory('undo');
  if (id === 'paste') {
    let c;
    try {
      c = await navigator.clipboard.readText();
    } catch (e) {
      return info(
        'przeglądarka nie daje dostępu do schowka – ' +
          (matchMedia('(hover: none)').matches ? 'przytrzymaj tekst i wybierz „Wklej”' : 'wklej przez Ctrl+V')
      );
    }
    if (!c) return info('schowek jest pusty');
    const p = t.selectionStart + c.length;
    return mdApply({ from: t.selectionStart, to: t.selectionEnd, text: c, s: p, e: p });
  }
  const p = mdEdit(id, t.value, t.selectionStart, t.selectionEnd);
  if (p) mdApply(p);
  else t.focus();
}
$('txt').addEventListener('keydown', e => {
  if (e.isComposing || e.defaultPrevented) return;
  const c = e.ctrlKey || e.metaKey,
    k = e.key;
  let id = '';
  if (e.altKey && !c && !e.shiftKey && (k === 'ArrowUp' || k === 'ArrowDown')) id = k === 'ArrowUp' ? 'up' : 'down';
  else if (k === 'Tab' && !c && !e.altKey) id = e.shiftKey ? 'outdent' : 'indent';
  else if (c && e.shiftKey && !e.altKey && e.code === 'KeyK') id = 'del';
  else if (c && !e.shiftKey && !e.altKey && e.code === 'KeyF') id = 'find';
  else if (k === 'Enter' && !c && !e.shiftKey && !e.altKey) {
    const t = $('txt'),
      p = mdEdit('enter', t.value, t.selectionStart, t.selectionEnd);
    if (!p) return; /* zwykła nowa linia */
    e.preventDefault();
    mdApply(p);
    if (p.text) mdAuto = { p: p.s, before: t.value.slice(0, p.s) };
    return;
  }
  if (!id) return;
  e.preventDefault();
  mdDo(id);
});

/* ---- dotyk: przytrzymanie albo podwójne stuknięcie zaznacza słowo pod palcem ----
   Litery pola są przezroczyste, widać warstwę `#mdHl` – słowo wybieramy z niej (to, które widać pod palcem),
   a nie zdajemy się na wybór przeglądarki. */
/**
 * słowo (litery, cyfry, `_`) przy pozycji p – pod nią albo kończące się na niej; null – brak
 * @param {string} v @param {number} p @returns {[number, number] | null}
 */
function mdWordAt(v, p) {
  const w = (/** @type {number} */ i) => i >= 0 && i < v.length && /[\p{L}\p{N}_]/u.test(v[i]);
  if (!w(p)) p--;
  if (!w(p)) return null;
  let a = p,
    b = p + 1;
  while (w(a - 1)) a--;
  while (w(b)) b++;
  return [a, b];
}
/** pozycja w tekście pod punktem ekranu – z widocznej warstwy (pole na chwilę przepuszcza dotyk); −1 – poza tekstem
 * @param {number} x @param {number} y */
function mdPosAt(x, y) {
  const t = $('txt'),
    d = $('mdHl');
  /** @type {Node | null | undefined} */
  let n;
  let o = 0;
  t.style.pointerEvents = 'none';
  try {
    if (document.caretPositionFromPoint) {
      const c = document.caretPositionFromPoint(x, y);
      n = c?.offsetNode;
      o = c?.offset ?? 0;
    } else if (document.caretRangeFromPoint) {
      const r = document.caretRangeFromPoint(x, y);
      n = r?.startContainer;
      o = r?.startOffset ?? 0;
    }
  } finally {
    t.style.pointerEvents = '';
  }
  if (!n || !d.contains(n)) return -1;
  const r = document.createRange();
  r.setStart(d, 0);
  r.setEnd(n, o);
  return Math.min(r.toString().length, t.value.length);
}
/** zaznacz słowo pod palcem; jeszcze raz chwilę później – przeglądarka zaznacza po swojemu po naszym
 * @param {number} x @param {number} y */
function mdWordSel(x, y) {
  const t = $('txt');
  if (!tv) return;
  const w = mdWordAt(t.value, mdPosAt(x, y));
  if (!w) return;
  const v = t.value,
    set = () => {
      if (t.value !== v || (t.selectionStart === w[0] && t.selectionEnd === w[1])) return;
      if (document.activeElement !== t) t.focus({ preventScroll: true });
      t.setSelectionRange(w[0], w[1]);
    };
  set();
  setTimeout(set, 250);
}
/** stuknięcia i przytrzymanie palcem w polu `#txt` */
const mdTouch = {
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  hold: undefined,
  x: 0,
  y: 0,
  /** ostatnie stuknięcie: czas i miejsce */
  t: 0,
  tx: 0,
  ty: 0,
};
$('txt').addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  clearTimeout(mdTouch.hold);
  Object.assign(mdTouch, { x: e.clientX, y: e.clientY });
  mdTouch.hold = setTimeout(() => mdWordSel(mdTouch.x, mdTouch.y), 500);
});
$('txt').addEventListener('pointermove', e => {
  if (e.pointerType === 'touch' && Math.hypot(e.clientX - mdTouch.x, e.clientY - mdTouch.y) > 10)
    clearTimeout(mdTouch.hold);
});
/* przewijanie palcem przerywa przytrzymanie (pointercancel przychodzi też przy zaznaczaniu przez przeglądarkę) */
$('txt').addEventListener('scroll', () => clearTimeout(mdTouch.hold));
$('txt').addEventListener('pointerup', e => {
  if (e.pointerType !== 'touch') return;
  clearTimeout(mdTouch.hold);
  const now = e.timeStamp,
    dbl = now - mdTouch.t < 400 && Math.hypot(e.clientX - mdTouch.tx, e.clientY - mdTouch.ty) < 24;
  Object.assign(mdTouch, { t: dbl ? 0 : now, tx: e.clientX, ty: e.clientY });
  if (dbl) setTimeout(() => mdWordSel(e.clientX, e.clientY));
});

/* ---- szukanie w tekście ---- */
/** @type {[number, number][]} trafienia [od, do) w tekście */
let mdHits = [];
let mdHi = -1;
/** pozycja kursora przy otwarciu pola – od niej szuka się pierwszego trafienia */
let mdFrom = 0;
/** kursor / zaznaczenie przy otwarciu pola – wraca, gdy szukanie nic nie znajdzie @type {[number, number]} */
let mdOld = [0, 0];
/** zaznaczenie w tekście to trafienie postawione przez szukanie (nie kursor użytkownika) */
let mdMoved = false;
/**
 * wystąpienia zapytania bez polskich znaków i wielkości liter (jak szukanie na mapie)
 * @param {string} q @param {string} v @returns {[number, number][]}
 */
function textHits(q, v) {
  const w = plain(q);
  if (!w) return [];
  let s = '',
    off = 0;
  /** @type {number[]} pozycja w `v` (UTF-16) każdego znaku `s` */
  const at = [];
  for (const ch of v) {
    let p = plainC.get(ch);
    if (p === undefined) plainC.set(ch, (p = plain(ch)));
    s += p;
    for (let k = 0; k < p.length; k++) at.push(off);
    off += ch.length;
  }
  at.push(off);
  /** @type {[number, number][]} */
  const r = [];
  for (let j = s.indexOf(w); j >= 0; j = s.indexOf(w, j + w.length)) r.push([at[j], at[j + w.length]]);
  return r;
}
function mdFindOpen() {
  const t = $('txt'),
    q = $('mdQ'),
    sel = t.value.slice(t.selectionStart, t.selectionEnd);
  mdFrom = t.selectionStart;
  mdOld = [t.selectionStart, t.selectionEnd];
  mdMoved = false;
  if (sel && !sel.includes('\n')) q.value = sel;
  $('mdFind').hidden = false;
  document.body.classList.add('md-find');
  mdMark(); /* pole szukania zmienia górny odstęp tekstu */
  q.focus();
  q.select();
  if (q.value) mdSearch(0);
}
/** @param {boolean} [back] fokus z powrotem w tekście */
function mdFindClose(back = true) {
  if ($('mdFind').hidden) return;
  if (document.activeElement === $('mdQ')) $('mdQ').blur();
  $('mdFind').hidden = true;
  document.body.classList.remove('md-find');
  mdMark(null);
  if (back && tv) $('txt').focus();
  vimFindDone(); /* mdvim.js: kursor-blok na trafieniu albo z powrotem */
}
/** pokaż trafienie: 0 – pierwsze od kursora (wpisywanie), 1 – następne, −1 – poprzednie @param {number} d */
function mdSearch(d) {
  const t = $('txt'),
    q = $('mdQ'),
    n = $('mdQn');
  mdHits = textHits(q.value, t.value);
  if (!q.value || !mdHits.length) {
    /* trafienie z wcześniejszej litery („ab” przed „abx”) nie zostaje zaznaczone – kursor wraca */
    if (mdMoved) t.setSelectionRange(mdOld[0], mdOld[1]);
    mdMoved = false;
    mdMark(null);
    return (n.textContent = q.value ? '0 trafień' : '');
  }
  if (d === 0 || mdHi < 0)
    mdHi = Math.max(
      0,
      mdHits.findIndex(h => h[0] >= mdFrom)
    );
  else mdHi = (mdHi + d + mdHits.length) % mdHits.length;
  const [a, b] = mdHits[mdHi];
  n.textContent = `${mdHi + 1} z ${mdHits.length}`;
  /* zaznaczenie w tekście; chwilowy fokus przewija pole do trafienia */
  t.focus({ preventScroll: true });
  t.setSelectionRange(a, b);
  mdMoved = true;
  q.focus({ preventScroll: true });
  mdMark([a, b]);
}
/** bieżące wyróżnione trafienie szukania (null – brak) @type {[number, number] | null} */
let mdHlAt = null;
/**
 * warstwa `#mdHl` pod polem `#txt` (pole ma przezroczyste litery): ten sam krój, odstępy i zawijanie, rysuje tekst
 * z wyszarzonymi komentarzami `<!--…-->` (decyzja 2026-11-30 „Czytelność pliku .md”) i wyróżnienie trafienia –
 * zaznaczenia w polu bez fokusu przeglądarka nie pokazuje (fokus jest w polu szukania)
 * @param {[number, number] | null} [h] trafienie; bez argumentu – to samo co ostatnio
 */
function mdMark(h) {
  if (h !== undefined) mdHlAt = h;
  const d = $('mdHl'),
    t = $('txt');
  document.body.classList.toggle('md-hl', !!mdHlAt);
  if (!tv) return void (d.textContent = '');
  /** @type {[number, number, string][]} */
  const r = mdHlAt ? [[mdHlAt[0], mdHlAt[1], 'hl']] : [];
  d.style.padding = getComputedStyle(t).padding;
  d.style.paddingRight = parseFloat(getComputedStyle(t).paddingRight) + t.offsetWidth - t.clientWidth + 'px';
  d.innerHTML = mdPaint(t.value, r.concat(vimMarks())) + '\n';
  d.scrollTop = t.scrollTop;
}
/** komentarz HTML; `\<!--` na początku tekstu węzła to zwykły tekst (zasada 0.18) */
const MD_CM = /(?<!\\)<!--[\s\S]*?-->/g;

/**
 * HTML warstwy: tekst pocięty w miejscach, gdzie zaczyna się albo kończy komentarz (`.cm`) albo zakres z `r`
 * (`hl` – trafienie szukania, jako `<mark>`; `vc` – kursor-blok vima, mdvim.js); kursor na końcu linii albo tekstu
 * stoi na dodanej spacji
 * @param {string} v @param {[number, number, string][]} r [od, do), klasa
 */
function mdPaint(v, r) {
  const esc = (/** @type {string} */ y) => y.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  /** @type {[number, number, string][]} */
  const all = [...v.matchAll(MD_CM)].map(m => [m.index || 0, (m.index || 0) + m[0].length, 'cm']);
  /* kursor na `\n` albo za tekstem: blok na spacji przed końcem linii */
  const at = new Set([0, v.length]);
  for (const x of r) {
    if (x[2] === 'vc' && (x[0] >= v.length || v[x[0]] === '\n')) x[1] = x[0];
    all.push(x);
  }
  for (const x of all) at.add(x[0]).add(x[1]);
  const cut = [...at].filter(i => i >= 0 && i <= v.length).sort((a, b) => a - b);
  let o = '';
  for (let i = 0; i < cut.length; i++) {
    const a = cut[i],
      b = cut[i + 1] ?? a;
    const cls = all.filter(x => x[0] < b && x[1] > a).map(x => x[2]);
    if (all.some(x => x[2] === 'vc' && x[0] === a && x[1] === a)) o += '<span class="vc"> </span>';
    if (b <= a) continue;
    const s = esc(v.slice(a, b));
    if (!cls.length) o += s;
    else if (cls.includes('hl')) o += `<mark class="${cls.join(' ')}">${s}</mark>`;
    else o += `<span class="${cls.join(' ')}">${s}</span>`;
  }
  return o;
}

/* ---- budowa paska i pola szukania ---- */
/* przełącznik Mapa / .md i lupa (szukanie w tekście) – na górnym pasku */
$('mdBar').innerHTML = mdButtons();
$('mdQx').innerHTML = icon('close');
/* przycisk nie zabiera fokusu z tekstu (na telefonie klawiatura zostaje) */
$('mdBar').addEventListener('mousedown', e => e.preventDefault());
$('mdBar').addEventListener('click', e => {
  const el = asEl(e.target);
  const b = el?.closest('[data-md]');
  if (b instanceof HTMLElement && b.dataset.md) mdDo(b.dataset.md);
});
$('mdQ').addEventListener('input', () => vimQInput() || mdSearch(0)); /* „:” z vima – komenda, nie szukanie */
$('mdQ').addEventListener('keydown', e => {
  e.stopPropagation();
  const c = e.ctrlKey || e.metaKey;
  if (c && e.code === 'KeyS') {
    e.preventDefault(); /* zapis mapy, nie okno „Zapisz stronę” */
    save();
  } else if (c && e.code === 'KeyF') {
    e.preventDefault();
    $('mdQ').select();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (!e.shiftKey && vimQEnter()) return; /* pole z vima: / przyjmuje trafienie, : wykonuje komendę */
    mdSearch(e.shiftKey ? -1 : 1);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    mdFindClose();
  }
});
$('mdQx').addEventListener('click', () => mdFindClose());
/* tekst się zmienił – wyróżnienie nieaktualne; przewijanie – warstwa jedzie z tekstem */
$('txt').addEventListener('input', () => {
  mdMoved = false; /* kursor po pisaniu należy do użytkownika */
  mdMark(null);
});
$('txt').addEventListener('pointerdown', () => (mdMoved = false)); /* kursor postawiony palcem / myszą */
$('txt').addEventListener('scroll', () => ($('mdHl').scrollTop = $('txt').scrollTop));
/** pasek między wyspami górnego paska (na telefonie CSS kładzie go na dole) */
function mdPlace() {
  const l = $('tl').getBoundingClientRect().right,
    r = $('tr').getBoundingClientRect().left,
    s = document.documentElement.style;
  s.setProperty('--mdL', l + 8 + 'px');
  s.setProperty('--mdR', innerWidth - r + 8 + 'px');
  /* mieści się – bez przewijania, żeby objaśnienia pod przyciskami nie były ucinane */
  const b = $('mdBar');
  b.classList.remove('fits');
  b.classList.toggle('fits', b.scrollWidth <= b.clientWidth);
}
/** wejście w widok .md i wyjście z niego (z `syncText`) */
function mdView() {
  /* wyjście z .md chowa pole #txt – koniec pisania także wtedy, gdy przeglądarka nie wyśle `focusout` (nodebar.js) */
  if (!tv && document.body.classList.contains('v-md')) pbTypedEnd();
  document.body.classList.toggle('v-md', tv);
  /* pole szukania z kroku 3 (palette.js) – w widoku .md jego miejsce zajmuje ten pasek */
  srAvail(!tv);
  if (tv) mdPlace();
  else mdFindClose(false);
  vimReset();
  mdMark(null);
  mdRedoN = mdUndoN = 0; /* tekst wczytany od nowa – liczymy historię pola od zera */
  mdHistSync();
}
window.addEventListener('resize', () => {
  if (!tv) return;
  mdPlace();
  mdMark();
});

/* ---- klawiatura telefonu (decyzja 2026-11-30): pasek widoku .md (#mdBar) stoi nad nią; pasek mapy (#pbar) od 2026-12-03 zostaje pod nią (nodebar.js, pbDropSync) ----
   Chrome i Firefox na Androidzie: `interactive-widget=resizes-content` w index.html – okno maleje razem z klawiaturą.
   Zapas dla przeglądarek, które tylko zmniejszają widoczny obszar (Safari, starsze): --kb = wysokość pod nim. */
function kbFit() {
  const v = window.visualViewport,
    /* przy powiększeniu palcami widoczny obszar też maleje – to nie klawiatura */
    kb = v && v.scale < 1.05 ? Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)) : 0;
  document.documentElement.style.setProperty('--kb', kb + 'px');
}
window.visualViewport?.addEventListener('resize', kbFit);
window.visualViewport?.addEventListener('scroll', kbFit);
window.addEventListener('resize', kbFit);
kbFit();
