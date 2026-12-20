/* Edycja tekstu bezpośrednio w węźle (textarea nałożona na węzeł). */
/* ---- edycja bezpośrednio w węźle ---- */
function placeEd() {
  if (!edId) return;
  if (trv) return treePlaceEd(); /* drzewko: nad tekstem wiersza (tree.js) */
  const f = find(edId);
  if (!f || f.n.x === undefined) return;
  const n = f.n,
    e = $('ed'),
    b = 2,
    q = pos.get(n.id) || n,
    /* zadanie (4.3): pole wyboru zostaje widoczne – edycja zaczyna się tuż za nim, tekst w tym samym miejscu co na mapie */
    ti = taskIn(n),
    sh = ti ? PX + TB + 2 : 0,
    pl = PX + ti - sh;
  Object.assign(e.style, {
    left: (q.x + sh) * k + tx + 'px',
    top: (q.y - n.h / 2) * k + ty + 'px',
    width: (n.w - sh) * k + 'px',
    height: n.h * k + 'px',
    fontSize: ST.fs * k + 'px',
    fontFamily: ff(),
    fontWeight: fw(),
    lineHeight: LH * k + 'px',
    borderRadius: ST.radius * k + 'px',
    padding: `${Math.max(0, ((n.h - n.lines.length * LH) / 2) * k - b)}px ${Math.max(0, PX * k - b - 2)}px ${Math.max(0, ((n.h - n.lines.length * LH) / 2) * k - b)}px ${Math.max(0, pl * k - b)}px`,
  });
  e.scrollTop = 0;
  e.scrollLeft = 0;
  const eb = $('edemo'),
    mw = $('main').clientWidth,
    bw = eb.offsetWidth || 30;
  /* przy oddalonej mapie (węzeł na ekranie < 24 px) przycisk byłby większy od węzła – bez niego (Ctrl+. działa) */
  eb.style.display = n.h * k < 24 ? 'none' : 'block';
  eb.style.left = Math.min(mw - bw - 4, (q.x + n.w) * k + tx + 6) + 'px';
  eb.style.top = q.y * k + ty - bw / 2 + 'px';
} /* 2 px zapasu po prawej; przeglądarka potrafi przewinąć pole do kursora przed powiększeniem */
/* czy ostatnie wejście to dotyk (pointerdown palcem), a nie mysz / klawisz – po rodzaju wskaźnika, nie szerokości ekranu */
let edTouch = false;
document.addEventListener('pointerdown', e => (edTouch = e.pointerType === 'touch'), true);
document.addEventListener('keydown', () => (edTouch = false), true);
/** litera, cyfra albo podkreślnik – część słowa @param {string} ch */
const wordCh = ch => /[\p{L}\p{N}_]/u.test(ch);
/**
 * Słowo pod punktem mapy (mx, my) w węźle: [początek, koniec] w `n.text`, poza słowem – null.
 * Linie z układu (`n.lines`, zawijanie gubi nowe linie i powtórzone spacje), szerokości jak w układzie (`tw`).
 * @param {MapNode} n @param {number} mx @param {number} my @returns {[number, number] | null}
 */
function wordAt(n, mx, my) {
  const L = n.lines || [],
    s = n.text;
  if (!L.length) return null;
  const ex = emoExtra(L),
    top = n.y - (L.length * LH + ex) / 2,
    li = Math.max(0, Math.min(L.length - 1, Math.floor((my - top - ex) / LH))),
    l = L[li],
    m = li ? tw : twFirst,
    dx = mx - n.x - PX - taskIn(n);
  /* znak pod palcem (po grafemach – emoji w całości) */
  let c = -1,
    acc = '';
  for (const g of graphemes(l)) {
    if (m(acc + g) > dx) {
      c = acc.length;
      break;
    }
    acc += g;
  }
  if (c < 0) c = l.length - 1;
  if (l[c] === TG_S) c++; /* znaczniki tagu (4.4) – litera obok */
  if (l[c] === TG_E && c > 0) c--;
  if (l[c] === ' ' && c > 0) c--; /* odstęp – słowo po lewej */
  /* pozycja w linii → pozycja w `n.text`: znaki poza odstępami są te same, odstępy i nowe linie się sklejają */
  let p = 0;
  for (let j = 0; j <= li; j++)
    for (let q = 0; q < L[j].length; q++) {
      while (p < s.length && /\s/.test(s[p])) p++;
      if (L[j][q] === ' ' || L[j][q] === TG_S || L[j][q] === TG_E) continue;
      if (j === li && q === c) {
        if (!wordCh(s[p] || '')) return null;
        let a = p,
          b = p;
        while (a > 0 && wordCh(s[a - 1])) a--;
        while (b < s.length && wordCh(s[b])) b++;
        return [a, b];
      }
      p++;
    }
  return null;
}
/**
 * Edycja tekstu w węźle.
 * @param {number} id
 * @param {boolean} [isNew] nowy węzeł (pusty zostanie usunięty)
 * @param {number} [back] co zaznaczyć, jeśli nowy węzeł zniknie
 * @param {boolean} [blank] zacznij od pustego tekstu (vim `c`); pusty po zatwierdzeniu przywraca poprzedni
 * @param {[number, number] | null} [word] dotyk: zaznacz to słowo zamiast całej treści (dwukrotne stuknięcie)
 */
function startEdit(id, isNew, back, blank, word) {
  if (!id) return;
  if (editing) {
    if (editing.id === id) return;
    endEdit();
  }
  closeMenu();
  const f = find(id);
  if (!f) return;
  sel = id;
  showSel();
  const pre = snapStr(),
    old = f.n.text;
  if (blank) f.n.text = '';
  edId = id;
  setMode('INSERT');
  render();
  if (sheet() && k < 1) centerSel(true); /* telefon: nie pisz w drobnym węźle po „Dopasuj” (przegląd UX 2026-12-04) */
  const e = $('ed');
  /* tekst jak pole zadania – w edycji z `\`, inaczej zatwierdzenie zrobiłoby z niego (nowe) pole (4.3) */
  e.value = (f.p !== root && TASK_RE.test(f.n.text) ? '\\' : '') + f.n.text;
  const shown = e.value;
  edNl = (e.value.match(/\n/g) || []).length;
  e.style.display = 'block';
  e.focus({ preventScroll: true });
  /* dotyk + istniejący tekst: zaznacz całość, pisanie zastępuje (decyzja 2026-11-30), a przy dwukrotnym stuknięciu
     słowo pod palcem (2026-12-04); inaczej kursor na końcu */
  const all = edTouch && !isNew && e.value !== '',
    [ra, rb] = all ? word || [0, e.value.length] : [e.value.length, e.value.length];
  e.setSelectionRange(ra, rb);
  editing = { id, isNew, pre, old, back };
  /* Android potrafi zwinąć zaznaczenie przy wysuwaniu klawiatury – raz jeszcze w następnej klatce, jeśli nic się nie zmieniło */
  if (all)
    requestAnimationFrame(() => {
      if (editing && editing.id === id && document.activeElement === e && e.value === shown)
        e.setSelectionRange(ra, rb);
    });
  placeEd();
  hint('Enter / Esc / klik obok – zatwierdź · Tab – zatwierdź i dodaj dziecko · Ctrl+Enter – nowa linia');
}
/* zwraca true, jeśli węzeł został (pusty nowy węzeł jest usuwany) */
/** zatwierdź edycję; zwraca true, jeśli węzeł został @param {boolean} [keepFocus] @returns {boolean} */
function endEdit(keepFocus) {
  if (!editing) return false;
  const ed = editing,
    e = $('ed');
  editing = null;
  edId = 0;
  let kept = true;
  const f = find(ed.id);
  if (f) {
    /* każda linia osobno: spacje zwinięte, puste linie usunięte; tytuł mapy w jednej linii */
    let t = e.value
      .split('\n')
      .map(l => l.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join(f.p === root ? ' ' : '\n');
    /* „[ ] ” / „[x] ” na początku – zadanie, „\[ ] ” – dosłownie (4.3, zasada 0.18); tytuł mapy – zawsze tekst */
    const task0 = f.n.task,
      tk = f.p === root ? null : TASK_RE.exec(t);
    if (tk) {
      f.n.task = tk[1] === ' ' ? 0 : 1;
      t = t.slice(tk[0].length) || (ed.isNew ? '' : ed.old);
    } else if (f.p !== root) t = t.replace(TASK_ESC, '$1');
    if (!t) {
      if (ed.isNew && f.p) {
        f.p.children.splice(f.p.children.indexOf(f.n), 1);
        sel = ed.back || f.p.id;
        undoS.pop();
        kept = false;
      } else f.n.text = ed.old;
    } else {
      f.n.text = t;
      if (!ed.isNew && (t !== ed.old || f.n.task !== task0)) {
        undoS.push(ed.pre);
        redoS = [];
      }
    }
  }
  if (!keepFocus) e.blur();
  e.style.display = 'none';
  $('edemo').style.display = 'none';
  closeEmoji();
  setMode('NORMAL');
  hint('');
  changed();
  return kept;
}
const ed = $('ed');
/** liczba złamań linii wstawionych świadomie (Ctrl+Enter); nowe ponad nią to Enter z klawiatury ekranowej */
let edNl = 0;
ed.addEventListener('input', () => {
  if (!editing) return;
  const nl = (ed.value.match(/\n/g) || []).length;
  if (nl > edNl) {
    /* klawiatury ekranowe nie wysyłają keydown Enter, tylko wstawiają znak nowej linii – usuń go i zatwierdź */
    const i = ed.selectionStart - 1;
    ed.value =
      ed.value[i] === '\n' ? ed.value.slice(0, i) + ed.value.slice(i + 1) : ed.value.replace(/\n(?=[^\n]*$)/, '');
    return edKey('Enter');
  }
  edNl = nl;
  const f = find(editing.id);
  if (f) {
    f.n.text = ed.value;
    render();
  }
});
/** klawisze w polu edycji; true = obsłużony @param {string} key @param {boolean} [shift] */
function edKey(key, shift) {
  if (!editing) return false;
  const id = editing.id;
  if (key === 'Escape') {
    endEdit();
    return true;
  }
  if (key === 'Enter' && !shift) {
    endEdit();
    return true;
  } /* zatwierdź i zostaw węzeł zaznaczony; kolejny Enter doda brata */
  if (key === 'Tab' && !shift) {
    if (endEdit(true)) addChild(id);
    else ed.blur();
    return true;
  }
  if (key === 'Tab') {
    return true;
  } /* Shift+Tab: nie wychodź z pola */
  return false;
}
/** ostatni klawisz w polu to Ctrl+Shift+V – wklejenie dosłowne (zdarzenie `paste` tego nie mówi) */
let edPlainPaste = false;
ed.addEventListener('keydown', ev => {
  edPlainPaste = (ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.code === 'KeyV';
  if (!editing) return;
  ev.stopPropagation();
  if (emoOpen && ev.key === 'Escape') {
    ev.preventDefault();
    return closeEmoji();
  } /* Esc najpierw zamyka okienko emoji */
  if ((ev.ctrlKey || ev.metaKey) && ev.code === 'KeyS') {
    ev.preventDefault(); /* zapis mapy (zatwierdza edycję), nie okno „Zapisz stronę” przeglądarki */
    save();
    return;
  }
  if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
    /* Ctrl+Enter: nowa linia w tekście węzła (tytuł mapy ma jedną linię) */
    ev.preventDefault();
    const f = find(editing.id);
    if (!f || f.p === root) return;
    edNl++;
    ed.setRangeText('\n', ed.selectionStart, ed.selectionEnd, 'end');
    ed.dispatchEvent(new Event('input'));
    return;
  }
  if ((ev.ctrlKey || ev.metaKey) && ev.key === '.') {
    ev.preventDefault();
    const r = $('edemo').getBoundingClientRect();
    return openEmoji(r.left, r.bottom + 4);
  }
  if (edKey(ev.key, ev.shiftKey)) ev.preventDefault();
});
/* wklejanie w edycji: tylko tekst; nowe linie zostają liniami węzła (w tytule mapy – spacje); bez tego nowa linia
   zatwierdziłaby edycję jak Enter z klawiatury ekranowej */
ed.addEventListener('paste', e => {
  const t = e.clipboardData?.getData('text/plain'),
    plain = edPlainPaste;
  edPlainPaste = false;
  if (editing && t && !plain && pasteLink(t)) return e.preventDefault();
  if (!editing || !t || !/[\r\n]/.test(t)) return;
  e.preventDefault();
  const f = find(editing.id),
    one = t
      .replace(/\r\n?/g, '\n')
      .replace(/^\s*\n|\n\s*$/g, '')
      .replace(/[ \t]*\n\s*/g, f && f.p === root ? ' ' : '\n');
  edNl += (one.match(/\n/g) || []).length;
  ed.setRangeText(one, ed.selectionStart, ed.selectionEnd, 'end');
  ed.dispatchEvent(new Event('input'));
});
/** wklejony sam adres przy zaznaczonym fragmencie → `[fragment](adres)`, kursor za `)`; przez execCommand, więc
 * Ctrl+Z w polu cofa; true = wstawiono link @param {string} clip tekst ze schowka */
function pasteLink(clip) {
  /* nawiasy w adresie (np. Wikipedia) zakodowane – inaczej `linkScan` nie uzna `[…](…)` za link */
  const url = clip.trim().replace(/\(/g, '%28').replace(/\)/g, '%29'),
    s = ed.selectionStart,
    e = ed.selectionEnd,
    frag = ed.value.slice(s, e);
  if (!/^(https?:\/\/|mailto:)\S+$/i.test(url) || !frag || /[\n[\]]/.test(frag)) return false;
  const link = `[${frag}](${url})`,
    want = ed.value.slice(0, s) + link + ed.value.slice(e);
  if (!document.execCommand('insertText', false, link) || ed.value !== want) {
    /* przeglądarka bez execCommand w polu: zmiana bez kroku cofania */
    ed.value = want;
    ed.setSelectionRange(s + link.length, s + link.length);
    ed.dispatchEvent(new Event('input'));
  }
  return true;
}
ed.addEventListener('blur', () => {
  if (editing && document.hasFocus()) endEdit();
});
/** nowy brat (dla kontenera / korzenia bez rodzica – dziecko) @param {number} id @param {boolean | number} after */
function addSib(id, after) {
  const f = find(id);
  if (!f) return;
  const p = f.p;
  if (!p || id === fc) return addChild(id); /* węzeł w skupieniu stoi jak korzeń (4.5) */
  const back = sel;
  snap();
  const n = mk('');
  p.children.splice(p.children.indexOf(f.n) + (after ? 1 : 0), 0, n);
  startEdit(n.id, true, back);
}
/** nowe dziecko – na końcu albo na miejscu `at` @param {number} id @param {number} [at] */
function addChild(id, at) {
  const f = find(id),
    back = sel;
  if (!f) return;
  const why = shutWhy(f.n);
  if (why) return info(why);
  snap();
  const n = mk('');
  f.n.children.splice(at ?? f.n.children.length, 0, n);
  f.n.collapsed = false;
  startEdit(n.id, true, back);
}
