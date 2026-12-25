/* Klawiatura (tryb Normal: skrót zwykły + vim), wyszukiwanie (`search`, `jump`) i komendy „:” (`exec`). */
/* ---- tryb Normal (klawiatura) ---- */
/* Skróty: dla każdej czynności standardowy (Ctrl/klawisz specjalny) i vim; dawne klawisze (F1, F2, F3, Shift+F10)
   zostają jako ukryte aliasy – działają, ale nie ma ich w pomocy, w menu ani w README (decyzja A.3); nowych nie dodajemy. */
/* Nie przypisujemy: Ctrl+Alt+litera (AltGr: ą ć ę…), Alt+litera (menu przeglądarki, znaki na macOS), Ctrl+W/T/N/Tab,
   Ctrl+Shift+N/T (przeglądarka ich nie oddaje), Ctrl+Spacja (macOS), Ctrl+strzałki (pulpity macOS), Alt+1…8 (karty Chrome). */
/** tryb Normal: wszystkie skróty mapy @param {KeyboardEvent} ev */
function normal(ev) {
  if (dnd) return;
  const ctrl = ev.ctrlKey || ev.metaKey,
    sh = ev.shiftKey;
  let c = ev.key;
  /* Caps Lock: o wielkości litery decyduje Shift – inaczej „j” staje się „J” i zamiast poruszać, przesuwa węzły */
  if (c.length === 1 && c.toLowerCase() !== c.toUpperCase() && ev.getModifierState('CapsLock'))
    c = sh ? c.toUpperCase() : c.toLowerCase();
  /* sam modyfikator to jeszcze nie klawisz: Shift przed R w „zR” albo J w „3J” nie kasuje prefiksu ani licznika */
  if (c === 'Shift' || c === 'CapsLock' || c === 'AltGraph') return;
  /* „Połącz z…”: wybieranie celu – strzałki i hjkl wybierają, Enter łączy, Esc, `r` i Ctrl+L przerywają; inny skrót
     z Ctrl przerywa i działa dalej (Ctrl+S nie może otworzyć „Zapisz stronę”), pozostałe klawisze nic nie robią */
  if (pick) {
    const nav = !ctrl && !ev.altKey && (c.startsWith('Arrow') || (c.length === 1 && 'hjkl'.includes(c)));
    if (!nav) {
      if (ctrl && c.toLowerCase() !== 'l') pickEnd(0);
      else {
        if (c.length === 1 || c === 'Enter' || c === 'Escape' || c === 'Tab' || ctrl) ev.preventDefault();
        if (c === 'Enter') return pickEnd(sel);
        if (c === 'Escape' || c === 'r' || ctrl) return pickEnd(0);
        return;
      }
    }
  }
  if (ctrl && ev.altKey) {
    if (c.length === 1) ev.preventDefault(); /* AltGr (ą ć ę ł ń ó ś ź ż na Windowsie) – w trybie mapy nic nie robi */
    return;
  }
  if (ctrl) {
    const k = c.length === 1 ? c.toLowerCase() : c;
    /** @type {Record<string, (() => unknown) | null>} */
    const ctrlKeys = {
      z: sh ? redo : undo,
      y: redo /* drugi zwykły skrót „Ponów” (jak w Office), widoczny w pomocy */,
      r: redo,
      s: save,
      o: sh
        ? () => extGate('tree') && setView(trv ? 'map' : 'tree')
        : openFile /* Chrome: menedżer zakładek – oddaje skrót stronie */,
      c: copy,
      d: duplicate,
      x: cut,
      f: sh ? () => extGate('tagf') && tagCmd() : () => openFind(true) /* Ctrl+Shift+F – filtr tagu (4.4) */,
      k: () => openPal(),
      m: moveList /* Firefox: wyciszanie karty – oddaje je stronie (preventDefault) */,
      l: sh
        ? () => extGate('rels') && relMenuSel()
        : () =>
            extGate('link') &&
            linkPick() /* przeglądarka: pasek adresu – w trybie mapy oddaje skrót stronie (preventDefault) */,
      g: () => jump(sh ? -1 : 1),
      e: sh
        ? null
        : () =>
            extGate('focus') && toggleFocus() /* skupienie (4.5); przeglądarka: pole szukania – oddaje skrót stronie */,
      Enter: sh ? () => openNote() : toggleTask /* notatka (4.1) / zadanie (4.3) */,
      Backspace: sh ? () => delNote() : null,
      '/': toggleHelp,
      '.': () => {
        const [x, y] = nodeScreen();
        openEmoji(x, y);
      },
    };
    if (k === 'v') {
      /* wkleja zdarzenie `paste` (niżej) – bez preventDefault, inaczej nie nadejdzie; fokus na chwilę w niewidocznym
         polu, bo Firefox poza polem tekstowym nie wysyła `paste` dla Ctrl+Shift+V */
      pasteSib = sh;
      const c = $('clip');
      c.value = '';
      c.focus();
      setTimeout(() => document.activeElement === c && c.blur(), 300); /* nic nie wklejono – fokus wraca */
      return;
    }
    const m = ctrlKeys[k];
    if (m) {
      ev.preventDefault();
      m();
    }
    return;
  }
  if (ev.altKey) {
    /** @type {Record<string, () => void>} */
    if (c.startsWith('Arrow')) {
      ev.preventDefault();
      shift(c); /* zgodnie z układem, jak strzałki */
    } else if (c === 'Enter' && !sh) {
      ev.preventDefault();
      openLinks(); /* otwórz link (4.2; od 4.3 Ctrl+Enter to „Zadanie”) */
    }
    return;
  }
  if (c === 'ContextMenu' || (c === 'F10' && sh) /* Shift+F10 – ukryty alias */) {
    ev.preventDefault();
    const [x, y] = nodeScreen();
    return ctxMenu(x, y);
  }
  /* każdy zwykły znak w trybie mapy należy do aplikacji – inaczej Firefox („szukaj podczas pisania”, „/”) przejmie klawiaturę */
  if (c.length === 1) ev.preventDefault();
  /* Shift+1 / Shift+2 po fizycznym klawiszu: znak (!, @, 1…) zależy od układu klawiatury */
  if (sh && (ev.code === 'Digit1' || ev.code === 'Digit2')) {
    ev.preventDefault();
    pend = '';
    cnt = 0;
    return ev.code === 'Digit1' ? fitView() : centerSel(true);
  }
  /* z + cyfra = pokaż do poziomu N; sprawdzane przed licznikiem, inaczej cyfra zostałaby licznikiem */
  if (pend === 'z' && /^[1-9]$/.test(c)) {
    pend = '';
    cnt = 0;
    return foldTo(+c);
  }
  if (/^[0-9]$/.test(c) && (c !== '0' || cnt)) {
    cnt = cnt * 10 + +c;
    info(cnt + '', true); /* licznik vim – tylko w pasku stanu */
    return;
  }
  if (c === 'Escape' && cnt && !pend) {
    cnt = 0; /* Esc po liczniku tylko go kasuje (jak po prefiksie) – nie odznacza */
    return info('', true);
  }
  const n = cnt || 1,
    f = S();
  if (pend) {
    const p = pend + c;
    pend = '';
    cnt = 0;
    if (p === 'gg') go(first().id);
    else if (p === 'gt') extGate('tree') && setView(trv ? 'map' : 'tree');
    else if (p === 'gn') openNote();
    else if (p === 'gx') openLinks();
    else if (p === 'dd') cut();
    else if (p === 'dn') delNote();
    else if (p === 'yy') copy();
    else if (p === 'za') fold();
    else if (p === 'zz') centerSel();
    else if (p === 'zR') foldAll(false);
    else if (p === 'zM') foldAll(true);
    return;
  }
  if ('gdyz'.includes(c) && c.length === 1) {
    pend = c;
    return;
  }
  cnt = 0;
  switch (c) {
    case 'h':
    case 'j':
    case 'k':
    case 'l': {
      /* te same kierunki co strzałki, zgodnie z układem (h ←, j ↓, k ↑, l →); z licznikiem – tyle razy */
      const key = /** @type {Record<string, string>} */ ({
        h: 'ArrowLeft',
        j: 'ArrowDown',
        k: 'ArrowUp',
        l: 'ArrowRight',
      })[c];
      for (let i = 0; i < n; i++) arrow(key);
      break;
    }
    case 'ArrowUp':
    case 'ArrowDown':
    case 'ArrowLeft':
    case 'ArrowRight':
      arrow(c);
      break;
    case 'Home':
    case 'End':
    case 'G': {
      const v = vis();
      go(c === 'Home' ? first().id : v[v.length - 1].id);
      break;
    }
    case '0':
      if (f && f.p) go(f.p.children[0].id);
      break;
    case '$':
      if (f && f.p) go(f.p.children[f.p.children.length - 1].id);
      break;
    case 'Enter':
      addSib(sel, !sh);
      break;
    case 'o':
    case 's':
      addSib(sel, 1);
      break;
    case 'O':
    case 'S':
      addSib(sel, 0);
      break;
    case 'Tab':
      if (sh) outdent();
      else addChild(sel);
      break;
    case 'a':
      addChild(sel);
      break;
    case ' ':
      if (sh) fold();
      else startEdit(sel);
      break;
    case 'F2': // ukryty alias
    case 'i':
    case 'e':
      startEdit(sel);
      break;
    case 'c':
      startEdit(sel, false, undefined, true);
      break;
    case 'Delete':
    case 'Backspace': // Mac nie ma klawisza Delete
    case 'x':
      del();
      break;
    case 'p':
      paste(true);
      break;
    case 'P':
      paste(false);
      break;
    case 'H':
    case 'J':
    case 'K':
    case 'L': {
      /* przesuń, wsuń, wysuń – jak Alt+strzałki, zgodnie z układem; z licznikiem – tyle razy */
      const key = /** @type {Record<string, string>} */ ({
        H: 'ArrowLeft',
        J: 'ArrowDown',
        K: 'ArrowUp',
        L: 'ArrowRight',
      })[c];
      for (let i = 0; i < n; i++) shift(key);
      break;
    }
    case 'm':
      moveList();
      break;
    case 't':
      toggleTask();
      break;
    case 'r':
      if (extGate('link')) linkPick();
      break;
    case 'R':
      if (extGate('rels')) relMenuSel();
      break;
    case 'u':
      for (let i = 0; i < n; i++) undo();
      break;
    case 'F3': // ukryty alias
      jump(sh ? -1 : 1);
      break;
    case 'n':
      jump(1);
      break;
    case 'N':
      jump(-1);
      break;
    case '=':
      fitView();
      break;
    case ':':
      openPal(':');
      break;
    case '/':
      openFind(false);
      break;
    case '#':
      if (extGate('tagf')) tagCmd(); /* filtr tagu (4.4) */
      break;
    case 'f':
      if (extGate('focus')) toggleFocus(); /* skupienie (4.5) */
      break;
    case '?':
    case 'F1': // ukryty alias
      toggleHelp();
      break;
    case 'Escape':
      if ($('help').classList.contains('open')) toggleHelp();
      else if ($('side').classList.contains('open')) toggleSide();
      else if (tagF) setTagF(''); /* filtr tagu (4.4) – przed wyjściem z drzewka i odznaczeniem */
      else if (fc) toggleFocus(); /* skupienie (4.5) – zaznaczenie zostaje */
      else if (trv) setView('map'); /* z drzewka Esc wraca do mapy, zaznaczenie zostaje (3.6) */
      else deselect();
      break;
    default:
      return;
  }
  ev.preventDefault();
}
/* Ctrl+V / Ctrl+Shift+V w trybie mapy: tekst ze schowka systemowego (bez pytania o zgodę, w odróżnieniu od
   navigator.clipboard.readText); pola tekstowe wklejają same */
let pasteSib = false;
document.addEventListener('paste', e => {
  const sib = pasteSib;
  pasteSib = false;
  const clip = e.target === $('clip');
  if (clip) $('clip').blur();
  if (mode !== 'NORMAL' || tv || editing || menuOpen || emoOpen) return;
  if (!clip && asEl(e.target)?.closest('input, textarea')) return;
  e.preventDefault();
  const cd = e.clipboardData;
  pasteText(cd?.getData('text/plain') || '', !sib, cd?.getData('text/html') || '');
});
/* ---- wyszukiwanie (pole w górnym pasku – palette.js: `openFind`) i komendy „:” ---- */
/** @param {string} q @param {number} [d] 1 – od pierwszego trafienia, −1 – od ostatniego */
function search(q, d = 1) {
  /* bez polskich znaków i wielkości liter, jak lista trafień (`matchAt` w palette.js) */
  hits = (function w(/** @type {MapNode} */ n, /** @type {number[]} */ a = []) {
    if (!n.top && nodeMatch(q, n)) a.push(n.id); /* także słowa z notatki (4.1) */
    n.children.forEach(c => w(c, a));
    return a;
  })(root);
  hi = d > 0 ? -1 : 0;
  if (!hits.length) return info('0 trafień');
  jump(d);
}
/** następne (1) / poprzednie (−1) trafienie @param {number} d */
function jump(d) {
  if (hits.length) hitGo((hi + d + hits.length) % hits.length);
}
/** przejdź do i-tego trafienia (rozwija zwiniętych przodków) @param {number} i */
function hitGo(i) {
  hi = i;
  sel = hits[hi];
  showSel();
  const was = fc;
  render(); /* nie `go` – trafienie poza gałęzią w skupieniu ma je wyłączyć (`fcCheck`), nie zostać pominięte */
  info(`trafienie ${hi + 1} z ${hits.length}` + (was && !fc ? ' · skupienie wyłączone' : ''));
}
/** komenda „:” → czynność (null – nieznana) @param {string} c @returns {{ id: string, t: string, f: () => unknown } | null} */
function cmdFind(c) {
  const [a, ...r] = c.trim().split(/\s+/),
    arg = r.join(' '),
    full = [a, ...r].join(' ');
  if (a === 'test')
    return { id: '', t: 'Test zapisu', f: () => info(selfTest() ? 'round-trip OK' : 'round-trip BŁĄD') };
  if (a === 'tag')
    return !idOn('tagf') /* wyłączone rozszerzenie (8.0) – jak niżej */
      ? { id: '', t: 'Filtruj tag – wyłączone rozszerzenie', f: () => extHint(actOf('tagf')) }
      : arg
        ? { id: 'tagf', t: `Filtruj tag #${arg.replace(/^#/, '')}`, f: () => setTagF(arg) }
        : { id: 'tagf', t: 'Wyłącz filtr tagu', f: () => setTagF('') };
  if (a === 'new' && arg) return { id: 'new', t: `Nowa mapa „${arg}”`, f: () => newMapAsk(arg) };
  if (a === 'theme' && (arg === 'dark' || arg === 'light'))
    return { id: 'theme', t: arg === 'dark' ? 'Tryb ciemny' : 'Tryb jasny', f: () => toggleTheme(arg) };
  /** @param {(n: string) => boolean} ok */
  const by = ok => ACT.find(x => x.f && x.c && [x.c, ...(x.ca || [])].some(ok));
  /* cała komenda (np. „layout down”), inaczej pierwsze słowo komendy bez argumentów (np. „w plik.md” jak „w”) */
  const x = by(n => n === full) || by(n => !n.includes(' ') && n === a);
  /* komenda wyłączonego rozszerzenia (8.0): wykonanie mówi, gdzie je włączyć; bez id – poza ostatnio użytymi */
  if (x && !actOn(x))
    return {
      id: '',
      t: `${x.t} – wyłączone rozszerzenie`,
      f: () => extHint(x),
    };
  return x && x.f ? { id: x.id, t: x.t, f: x.f } : null;
}
/** komenda „:” (w polu w górnym pasku) @param {string} c */
function exec(c) {
  const x = cmdFind(c);
  if (x) x.f();
  else info('nieznana komenda: ' + c.trim().split(/\s+/)[0]);
}
/* ---- zdarzenia: klawiatura ---- */
window.addEventListener('keydown', ev => {
  if (menuOpen) return menuKey(ev);
  if (emoOpen && ev.key === 'Escape') {
    ev.preventDefault();
    return closeEmoji();
  }
  if ($('side').classList.contains('open') && asEl(ev.target)?.closest('#side')) {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      toggleSide();
    }
    return;
  }
  if (mode === 'NORMAL' && !tv) normal(ev);
});
