/* Operacje na węzłach: usuń/wytnij/kopiuj/wklej, przesuwanie, zwijanie, nawigacja. */
/* ---- operacje ---- */
/* usuń – bez kopiowania; wytnij – kopiuje i usuwa */
/** @param {boolean} [cut] także skopiuj (wytnij) */
function del(cut) {
  const f = need();
  const p = f && f.p;
  if (!f || !p) return;
  if (p === root && root.children.length < 2) return info('nie można usunąć jedynego korzenia');
  snap();
  if (cut) clipPut((yank = clone(f.n)));
  const i = p.children.indexOf(f.n);
  p.children.splice(i, 1);
  if (!cut) dropRels(f.n);
  sel = (p.children[i] || p.children[i - 1] || p).id;
  /* na telefonie dymek z „Cofnij” */
  if (cut) info('wycięto (Ctrl+V – wklej)');
  else info('usunięto (Ctrl+Z – cofnij)', false, { t: 'Cofnij', f: undo });
  changed();
}
/* ---- relacje (7.2): `n.rel` – identyfikatory celów, `n.key` – identyfikator nadawany przy pierwszym połączeniu ---- */
/** każdy węzeł mapy @returns {MapNode[]} */
const allNodes = (n = root, a = /** @type {MapNode[]} */ ([])) => {
  if (!n.top) a.push(n);
  n.children.forEach(c => allNodes(c, a));
  return a;
};
/** identyfikator węzła; nowy – krótki, niepowtarzalny w mapie @param {MapNode} n */
function keyOf(n) {
  if (n.key) return n.key;
  const have = new Set(allNodes().map(m => m.key));
  let k = '';
  do k = 'k' + Math.random().toString(36).slice(2, 6);
  while (have.has(k));
  return (n.key = k);
}
/** połącz zaznaczony węzeł z węzłem `to` (przerywana strzałka do niego) @param {number} to */
function connect(to) {
  const f = need(),
    t = find(to);
  if (!f || !t || t.n === f.n || t.n.top) return;
  const k = t.n.key;
  if (k && f.n.rel?.includes(k)) return info('te węzły są już połączone');
  snap();
  (f.n.rel ||= []).push(keyOf(t.n));
  keyOf(f.n);
  info(`połączono z „${t.n.text.split('\n')[0]}” (Ctrl+Z – cofnij)`);
  changed(true);
}
/* „Połącz z…” (3.8): wybór celu – klik / dotknięcie węzła albo strzałki i Enter; Esc, Ctrl+L / `r` albo tło przerywa */
/** id węzła źródłowego podczas wybierania celu (0 – nie wybieramy) */
let pick = 0;
function linkPick() {
  if (pick) return pickEnd(0);
  const f = need();
  if (!f) return;
  pick = f.n.id;
  render(true);
  const t = f.n.text.split('\n')[0],
    touch = document.documentElement.classList.contains('pt-touch') || matchMedia('(hover: none)').matches;
  /* na dotyku bez klawiszy – „Anuluj” jest na dolnym pasku */
  info(
    touch
      ? `dotknij węzeł docelowy dla „${t}”`
      : `wybierz węzeł docelowy dla „${t}” (Enter – połącz z zaznaczonym, Esc – anuluj)`
  );
  pbSync();
}
/** koniec wybierania: `to` – cel (0 – anuluj) @param {number} to */
function pickEnd(to) {
  const from = pick;
  pick = 0;
  if (to && to !== from && find(from)) {
    sel = from;
    connect(to);
  } else {
    if (to === from && to) sel = from;
    info(to ? 'wybierz inny węzeł niż źródłowy' : 'anulowano łączenie');
    render(true);
  }
  pbSync();
}
/** relacje, w których jest węzeł: wychodzące i przychodzące @param {MapNode} n */
const relCount = n =>
  (n.rel?.length || 0) + (n.key ? allNodes().filter(m => m.rel?.includes(/** @type {string} */ (n.key))).length : 0);
/**
 * Usuń relacje zaznaczonego węzła (wychodzące i przychodzące). Identyfikatory, których już nic nie używa, znikają z pliku
 * (tylko u węzłów, których dotyczyła zmiana – nieużywane identyfikatory z pliku zostają).
 */
function unlink() {
  const f = need();
  if (!f || !relCount(f.n)) return;
  snap();
  const ns = allNodes(),
    touched = new Set([f.n]);
  for (const k of f.n.rel || []) for (const m of ns) if (m.key === k) touched.add(m);
  delete f.n.rel;
  for (const m of ns)
    if (f.n.key && m.rel?.includes(f.n.key)) {
      touched.add(m);
      m.rel = m.rel.filter(k => k !== f.n.key);
      if (!m.rel.length) delete m.rel;
    }
  dropKeys(touched);
  info('usunięto połączenia (Ctrl+Z – cofnij)', false, { t: 'Cofnij', f: undo }); /* jak przy usunięciu węzła */
  changed(true);
}
/* ---- linki (4.2, decyzja 2026-12-13) ---- */
/** adres w nowej karcie; `noopener` – nowa karta nie sięga do aplikacji @param {string} u */
function openUrl(u) {
  window.open(u, '_blank', 'noopener');
}
/** „Otwórz link”: jeden link – od razu, kilka – lista nazw przy węźle (albo w punkcie `at`)
 * @param {number} [id] @param {{ x: number, y: number }} [at] @param {boolean} [touch] */
function openLinks(id = sel, at, touch) {
  const f = id ? find(id) : null;
  if (!f) return info('najpierw zaznacz węzeł');
  const L = linkList(f.n.text);
  if (!L.length) return info('węzeł nie ma linku');
  if (L.length === 1) return openUrl(L[0].u);
  const [x, y] = at ? [at.x, at.y] : nodeScreen();
  openMenu(
    [
      { head: 'Otwórz link' },
      ...L.map((l, i) => {
        const s = shortUrl(l.u);
        return { id: 'url-' + i, ic: 'url', t: l.t, tip: l.u, f: () => openUrl(l.u), ...(s !== l.t ? { sub: s } : {}) };
      }),
    ],
    x,
    y,
    touch
  );
}
/** „Filtruj tag” (4.4, decyzja 2026-12-20): włączony filtr – wyłącza; jeden tag węzła – filtr od razu; kilka – lista
 * przy węźle (jak „Otwórz link”); węzeł bez tagu – paleta z tagami z pliku
 * @param {number} [id] @param {{ x: number, y: number }} [at] @param {boolean} [touch] */
function tagCmd(id = sel, at, touch) {
  if (tagF) return setTagF('');
  const f = id ? find(id) : null,
    L = f ? tagList(f.n.text) : [];
  if (!L.length) return openPal(':tag ');
  if (L.length === 1) return setTagF(L[0]);
  const C = tagCounts(),
    [x, y] = at ? [at.x, at.y] : nodeScreen();
  openMenu(
    [
      { head: 'Filtruj tag' },
      ...L.map(t => ({ id: 'tagf-' + t, ic: 'tag', t: '#' + (C.get(t)?.t || t), f: () => setTagF(t) })),
    ],
    x,
    y,
    touch
  );
}
/** identyfikatory, których po zmianie nic nie używa, znikają z pliku (tylko u węzłów, których dotyczyła zmiana)
 * @param {Iterable<MapNode>} touched */
function dropKeys(touched) {
  const used = new Set(allNodes().flatMap(m => m.rel || []));
  for (const m of touched) if (m.key && !m.rel && !used.has(m.key)) delete m.key;
}
/* ---- jedno połączenie (menu połączenia, decyzje 2026-12-08): `p` → `c`, dwukierunkowe (`bi`) – jedna pozycja ---- */
/** @typedef {{ p: MapNode, c: MapNode, bi: boolean }} Rel */
/** czy `a` wskazuje na `b` @param {MapNode} a @param {MapNode} b */
const relTo = (a, b) => !!b.key && !!a.rel?.includes(b.key);
/** połączenia węzła (wychodzące, potem przychodzące; dwukierunkowe raz) @param {MapNode} n @returns {Rel[]} */
function relsOf(n) {
  const ns = allNodes(),
    /** @type {Rel[]} */ out = [];
  for (const k of n.rel || []) {
    const c = ns.find(m => m.key === k);
    if (!c || c === n) continue;
    const bi = relTo(c, n);
    /* dwukierunkowe – od węzła wyżej w mapie, jak rysuje `render` (ta sama nazwa z obu końców) */
    out.push(bi && ns.indexOf(c) < ns.indexOf(n) ? { p: c, c: n, bi } : { p: n, c, bi });
  }
  for (const m of ns) if (m !== n && relTo(m, n) && !relTo(n, m)) out.push({ p: m, c: n, bi: false });
  return out;
}
/** węzły połączenia po id; `null`, gdy połączenia nie ma @param {number} a @param {number} b */
function relPair(a, b) {
  const p = find(a)?.n,
    c = find(b)?.n;
  return p && c && (relTo(p, c) || relTo(c, p)) ? { p, c } : null;
}
/** usuń kierunek `a` → `b` @param {MapNode} a @param {MapNode} b */
function relCut(a, b) {
  if (!a.rel) return;
  a.rel = a.rel.filter(k => k !== b.key);
  if (!a.rel.length) delete a.rel;
}
/** odwróć kierunek jednokierunkowego połączenia @param {number} a źródło @param {number} b cel */
function relFlip(a, b) {
  const r = relPair(a, b);
  if (!r || !relTo(r.p, r.c) || relTo(r.c, r.p)) return;
  snap();
  relCut(r.p, r.c);
  (r.c.rel ||= []).push(keyOf(r.p));
  dropKeys([r.p, r.c]);
  info('odwrócono kierunek połączenia (Ctrl+Z – cofnij)');
  changed(true);
}
/** w obie strony; dwukierunkowe → w jedną stronę (`a` → `b`) @param {number} a @param {number} b */
function relBoth(a, b) {
  const r = relPair(a, b);
  if (!r) return;
  snap();
  if (relTo(r.c, r.p) && relTo(r.p, r.c)) {
    relCut(r.c, r.p);
    dropKeys([r.p, r.c]);
    info('połączenie w jedną stronę (Ctrl+Z – cofnij)');
  } else {
    const [s, t] = relTo(r.p, r.c) ? [r.c, r.p] : [r.p, r.c];
    (s.rel ||= []).push(keyOf(t));
    info('połączenie w obie strony (Ctrl+Z – cofnij)');
  }
  changed(true);
}
/** usuń jedno połączenie (oba kierunki) @param {number} a @param {number} b */
function relDel(a, b) {
  const r = relPair(a, b);
  if (!r) return;
  snap();
  relCut(r.p, r.c);
  relCut(r.c, r.p);
  dropKeys([r.p, r.c]);
  info('usunięto połączenie (Ctrl+Z – cofnij)', false, { t: 'Cofnij', f: undo });
  changed(true);
}
/** po usunięciu gałęzi: relacje do jej węzłów znikają (wycięcie je zostawia – wklejona gałąź łączy się z powrotem)
 * @param {MapNode} gone */
function dropRels(gone) {
  const keys = new Set(
    allNodes(gone)
      .map(m => m.key)
      .concat(gone.key)
      .filter(Boolean)
  );
  if (!keys.size) return;
  for (const m of allNodes())
    if (m.rel) {
      m.rel = m.rel.filter(k => !keys.has(k));
      if (!m.rel.length) delete m.rel;
    }
}
function cut() {
  del(true);
}
/** duplikuj gałąź: kopia zaraz za oryginałem i zaznaczona (kopia korzenia = nowa mapa) */
function duplicate() {
  const f = need();
  if (!f || !f.p) return;
  snap();
  const c = clone(f.n);
  freshKeys([c]);
  f.p.children.splice(f.p.children.indexOf(f.n) + 1, 0, c);
  sel = c.id;
  info('zduplikowano gałąź (Ctrl+Z – cofnij)');
  changed();
}
function copy() {
  const f = need();
  if (!f) return;
  clipPut((yank = clone(f.n)));
  info('skopiowano gałąź');
}
/** gałąź także do schowka systemowego (lista Markdown); gdy się nie da (brak zgody, http, WebView) – po cichu
 * @param {MapNode} n */
function clipPut(n) {
  const t = (clipLast = branchMd(n));
  /* najpierw zdarzenie „kopiuj” (działa też na http i w WebView, bez pytania o zgodę), potem Clipboard API */
  /** @param {ClipboardEvent} e */
  const h = e => {
    e.clipboardData?.setData('text/plain', t);
    e.preventDefault();
  };
  document.addEventListener('copy', h);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch (e) {}
  document.removeEventListener('copy', h);
  if (!ok)
    try {
      navigator.clipboard.writeText(t).catch(() => {});
    } catch (e) {}
  yankOwn = true; /* po execCommand: jego zdarzenie „copy” (wyżej) nie kasuje flagi */
}
/** schowek systemowy na pewno ma gałąź `yank`: skopiowana w aplikacji i od tego czasu nie wyszliśmy z niej ani nie
 * skopiowano tekstu – „Wklej” z menu nie czyta schowka (Android przy każdym odczycie pokazuje okienko „Wklej”) */
let yankOwn = false;
const yankStale = () => (yankOwn = false);
/* wyjście z aplikacji (mogła skopiować coś inna) albo kopiowanie tekstu w polu edycji / widoku .md */
window.addEventListener('blur', yankStale);
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && yankStale());
document.addEventListener('copy', yankStale, true); /* przechwytywanie – stopPropagation w polu nie przeszkodzi */
document.addEventListener('cut', yankStale, true);
/* bez zaznaczenia wklejana gałąź staje się bratem korzeni (nowym korzeniem) */
/** wklej gałąź z wewnętrznego schowka (vim p / P, menu) @param {boolean} asChild jako dziecko zaznaczonego (inaczej jako brat) */
function paste(asChild) {
  if (!yank) return info('schowek pusty');
  insert([clone(yank)], asChild);
}
/** Ctrl+V: tekst ze schowka systemowego; własny (skopiowany w aplikacji) albo pusty – gałąź z wewnętrznego schowka.
 * Wersja HTML (wyrenderowana notatka, strona WWW) ma strukturę, której zwykły tekst nie ma – wtedy ona wygrywa.
 * @param {string} t zwykły tekst @param {boolean} asChild @param {string} [html] wersja HTML schowka */
function pasteText(t, asChild, html = '') {
  t = t.replace(/\r\n?/g, '\n');
  /** @type {MapNode[]} */
  let ns = [];
  if (t !== clipLast) {
    if (/<(li|h[1-6])\b/i.test(html)) ns = htmlNodes(html);
    if (!ns.length) ns = textNodes(t);
  }
  if (!ns.length) return paste(asChild);
  insert(ns, asChild);
}
/** „Wklej” z menu (jak Ctrl+V): świeżo skopiowana gałąź (`yankOwn`) – od razu, bez odczytu;
 * inaczej tekst (i HTML) ze schowka systemowego; gdy przeglądarka nie daje dostępu (http,
 * Firefox na Androidzie, WebView) albo odmówi – na dotyku okienko z polem, w które wkleja się systemowym „Wklej”,
 * a myszą gałąź skopiowana w mapie (na komputerze tekst z innych aplikacji wkleja Ctrl+V)
 * @param {boolean} asChild @param {boolean} [dialog] okienko „wklej tutaj” przy braku dostępu (dotyk) */
async function pasteClip(asChild, dialog = true) {
  const why = asChild ? shutWhy(S()?.n) : ''; /* przed odczytem schowka – bez pytania o zgodę i okienka na darmo */
  if (why) return info(why);
  if (yankOwn && yank) return paste(asChild);
  let t = '',
    html = '',
    ok = false;
  try {
    for (const it of await navigator.clipboard.read()) {
      if (it.types.includes('text/plain')) t = await (await it.getType('text/plain')).text();
      if (it.types.includes('text/html')) html = await (await it.getType('text/html')).text();
    }
    ok = true;
  } catch (e) {
    try {
      t = await navigator.clipboard.readText();
      ok = true;
    } catch (e) {}
  }
  if (ok) return pasteText(t, asChild, html);
  if (!dialog) return yank ? paste(asChild) : info('przeglądarka nie daje dostępu do schowka – wklej przez Ctrl+V');
  const c = await ask(
    'Przytrzymaj pole i wybierz „Wklej”.',
    ['Wstaw', ...(yank ? ['Wklej skopiowaną gałąź'] : []), 'Anuluj'],
    true
  );
  if (c === -2) pasteText(askPaste.t, asChild, askPaste.html);
  else if (c === 0 && $('askf').value.trim()) pasteText($('askf').value, asChild); /* tekst z klawiatury ekranowej */
  else if (c === 1 && yank) paste(asChild);
}
/** Węzły pod nagłówkami: stos nagłówków (`#` › `##` …) i miejsce na kolejne węzły. */
function heads() {
  /** @type {MapNode[]} */
  const top = [];
  /** @type {{ lvl: number, n: MapNode }[]} */
  const hs = [];
  return {
    top,
    /** dzieci ostatniego nagłówka (bez nagłówka – najwyższy poziom) */
    into: () => (hs.length ? hs[hs.length - 1].n.children : top),
    /** nagłówek poziomu `lvl`: trafia pod najbliższy wyższy nagłówek @param {number} lvl @param {string} text */
    head(lvl, text) {
      while (hs.length && hs[hs.length - 1].lvl >= lvl) hs.pop();
      const n = mk(text);
      this.into().push(n);
      hs.push({ lvl, n });
    },
  };
}
/** tekst z innej aplikacji → węzły: nagłówki `#` tworzą poziomy, lista z wcięciami – hierarchię; kolejne zwykłe linie
 * (bez pustej linii między nimi) to jeden węzeł z kilkoma liniami, a linia pod punktem listy – jego kolejna linia
 * @param {string} t @returns {MapNode[]} */
function textNodes(t) {
  const HD = /^\s{0,3}(#{1,6})\s+(.*)$/,
    LI = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/,
    ls = t.split('\n').map(l => l.replace(/\t/g, '  ')),
    body = ls.filter(l => l.trim() && !HD.test(l)),
    base = body.length ? Math.min(...body.map(l => l.length - l.trimStart().length)) : 0;
  const h = heads();
  /** @type {MapNode[]} ostatni węzeł na każdej głębokości (pod bieżącym nagłówkiem) */
  let st = [];
  /** @type {MapNode | null} węzeł, do którego dokleja się następna zwykła linia */
  let last = null;
  for (const l of ls) {
    if (!l.trim()) {
      last = null; /* pusta linia kończy akapit */
      continue;
    }
    const hd = HD.exec(l);
    if (hd) {
      h.head(hd[1].length, marks(hd[2]).t.trim()); /* relacje z innej mapy – bez nich */
      st = [];
      last = null;
      continue;
    }
    const m = LI.exec(l);
    if (!m && last && l.trim()[0] === '>') {
      addNote(last, l.trim()); /* cytat pod punktem – notatka, jak w pliku (gałąź skopiowana w innej karcie) */
      continue;
    }
    if (!m && last) {
      last.text += '\n' + l.trim(); /* kolejna linia tego samego węzła */
      continue;
    }
    const ind = m ? m[1].length : l.length - l.trimStart().length,
      d = Math.min(Math.floor((ind - base) / 2), st.length),
      x0 = (m ? m[2] : l.trim()).trimEnd(),
      tk = m ? TASK_RE.exec(x0) : null /* zadanie tylko w punkcie listy, jak w pliku */,
      x = tk ? x0.slice(tk[0].length) : m ? x0.replace(TASK_ESC, '$1') : x0,
      n = mk(marks(x).t);
    n.collapsed = marks(x).c;
    if (tk) n.task = tk[1] === ' ' ? 0 : 1;
    (d ? st[d - 1].children : h.into()).push(n);
    st.length = d;
    st.push(n);
    last = n;
  }
  return h.top;
}
/** HTML ze schowka → węzły: nagłówki, listy (zagnieżdżone), akapity; tylko tekst, nic się nie wykonuje ani nie wczytuje
 * @param {string} html @returns {MapNode[]} */
function htmlNodes(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html'),
    BR = '\u2028' /* <br> – nowa linia w węźle (zwykłe \n w źródle HTML to tylko spacja) */,
    BLOCK = /^(H[1-6]|UL|OL|LI|P|DIV|PRE|BLOCKQUOTE|TABLE|TR|SECTION|ARTICLE|HEADER|FOOTER|MAIN|DL|DT|DD|FIGURE|HR)$/;
  doc.querySelectorAll('br').forEach(b => b.replaceWith(BR));
  doc.querySelectorAll('script, style, template, noscript').forEach(e => e.remove());
  const h = heads();
  /** @param {string} s */
  const lines = s => {
    /* akapit to jeden węzeł; <br> w nim – kolejna linia węzła */
    const x = s
      .split(BR)
      .map(p => p.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('\n');
    if (x) h.into().push(mk(x));
  };
  /** tekst punktu listy bez list w nim zagnieżdżonych @param {Element} li */
  const own = li => {
    const c = /** @type {Element} */ (li.cloneNode(true));
    c.querySelectorAll('ul, ol').forEach(x => x.remove());
    return (c.textContent || '').replace(/\s+/g, ' ').trim();
  };
  /** @param {Element} l lista @param {MapNode[]} into */
  const list = (l, into) => {
    for (const li of Array.from(l.children)) {
      if (li.tagName !== 'LI') continue;
      const n = mk(own(li));
      for (const sub of Array.from(li.querySelectorAll('ul, ol')))
        if (sub.parentElement && sub.parentElement.closest('li') === li) list(sub, n.children);
      if (n.text) into.push(n);
      else into.push(...n.children); /* punkt bez tekstu – jego dzieci idą piętro wyżej */
    }
  };
  /** @param {Element} el */
  const walk = el => {
    let buf = '';
    for (const c of Array.from(el.childNodes)) {
      if (c instanceof Element && BLOCK.test(c.tagName)) {
        lines(buf);
        buf = '';
        const tag = c.tagName;
        if (/^H[1-6]$/.test(tag)) h.head(Number(tag[1]), (c.textContent || '').replace(/\s+/g, ' ').trim());
        else if (tag === 'UL' || tag === 'OL') list(c, h.into());
        else if (tag === 'TR')
          lines(
            Array.from(c.children, td => (td.textContent || '').trim())
              .filter(Boolean)
              .join(' | ')
          );
        else walk(c);
      } else if (c.nodeType === Node.TEXT_NODE || c instanceof Element) buf += c.textContent; /* tekst w linii */
    }
    lines(buf);
  };
  walk(doc.body);
  return h.top.filter(n => n.text);
}
/** wstaw węzły jako dzieci / braci zaznaczonego (bez zaznaczenia – nowe mapy); jeden krok cofania
 * @param {MapNode[]} ns @param {boolean} asChild */
function insert(ns, asChild) {
  const f = S(),
    why = f && (asChild || !f.p) ? shutWhy(f.n) : '';
  if (why) return info(why);
  snap();
  freshKeys(ns);
  /* nowe mapy (bez zaznaczenia albo bracia tytułu mapy): tytuł mapy ma jedną linię */
  if (!f || (!asChild && f.p === root)) ns.forEach(n => (n.text = n.text.replace(/\n/g, ' ')));
  if (!f) root.children.push(...ns);
  else if (asChild || !f.p) {
    f.n.children.push(...ns);
    f.n.collapsed = false;
  } else f.p.children.splice(f.p.children.indexOf(f.n) + 1, 0, ...ns);
  sel = ns[0].id;
  /** @type {(n: MapNode) => number} */
  const size = n => 1 + n.children.reduce((a, c) => a + size(c), 0),
    c = ns.reduce((a, n) => a + size(n), 0);
  info(`wklejono ${c} ${pl(c, 'węzeł', 'węzły', 'węzłów')}`);
  changed();
}
/** @param {number} d −1 w górę, 1 w dół */
function moveSib(d) {
  const f = need();
  if (!f || !f.p) return;
  const a = f.p.children,
    i = a.indexOf(f.n),
    j = i + d;
  if (j < 0 || j >= a.length) return;
  /* na obie strony: gałąź główna zostaje po swojej stronie (strona wynika z kolejności, więc zamiana z sąsiadem
     z drugiej strony przeniosłaby ją na drugą stronę mapy) */
  if (dir === 'both' && f.p !== root && find(f.p.id)?.p === root && a[j].s !== f.n.s) return;
  snap();
  [a[i], a[j]] = [a[j], a[i]];
  changed();
}
function indent() {
  const f = need();
  if (!f || !f.p) return;
  const a = f.p.children,
    i = a.indexOf(f.n);
  if (!i) return;
  const why = shutWhy(a[i - 1]);
  if (why) return info(why);
  snap();
  a.splice(i, 1);
  a[i - 1].children.push(f.n);
  a[i - 1].collapsed = false;
  changed();
}
function outdent() {
  const f = need();
  if (!f || !f.p) return;
  const g = find(f.p.id);
  if (!g || !g.p) return;
  snap();
  f.p.children.splice(f.p.children.indexOf(f.n), 1);
  g.p.children.splice(g.p.children.indexOf(f.p) + 1, 0, f.n);
  changed();
}
/* ---- „Przenieś do…” (2.7, wzór: refile w Org-mode) ---- */
/** lista węzłów wszystkich map bez zaznaczonej gałęzi (sama gałąź i jej potomkowie); wybór – `moveTo` */
function moveList() {
  const why = needMove();
  if (why) return info(why);
  const f = /** @type {Found} */ (S()),
    out = new Set();
  (function w(/** @type {MapNode} */ n) {
    out.add(n.id);
    n.children.forEach(w);
  })(f.n);
  /* litery pasują do tekstu węzła i do ścieżki (decyzja 2026-11-27); trafienia w samym tekście są na górze */
  openList({
    title: 'Przenieś do…',
    items: nodeItems(n => !out.has(n.id)),
    pick: it => moveTo(it.id),
    filter: true,
    path: true,
  });
}
/** przenieś zaznaczoną gałąź jako ostatnie dziecko węzła `id`; zwinięci przodkowie nowego miejsca się rozwijają
 * @param {number} id */
function moveTo(id) {
  const f = need(),
    t = find(id);
  if (!f || !f.p || !t || find(id, f.n)) return; /* nie do własnej gałęzi */
  const why = shutWhy(t.n);
  if (why) return info(why);
  const a = t.n.children,
    name = `„${t.n.text.split('\n')[0]}”`;
  if (a[a.length - 1] === f.n) return info('gałąź już jest ostatnim dzieckiem ' + name);
  snap();
  f.p.children.splice(f.p.children.indexOf(f.n), 1);
  a.push(f.n);
  showSel(); /* rozwija cel i jego przodków – gałąź jest widoczna */
  info(`przeniesiono do ${name} (Ctrl+Z – cofnij)`, true); /* na telefonie bez dymka – węzeł widać na nowym miejscu */
  changed();
}
/** @param {boolean} [v] zwiń/rozwiń; bez argumentu – przełącz */
function fold(v) {
  const f = need();
  if (!f || !f.n.children.length) return;
  snap();
  f.n.collapsed = v === undefined ? !f.n.collapsed : v;
  changed();
}
/* zadania (4.3, decyzja 2026-12-17) */
/** „Zadanie”: zwykły → [ ] → [x] → zwykły; tytuł mapy nie bywa zadaniem */
const taskWhy = () => {
  const f = S();
  return !f ? 'najpierw zaznacz węzeł' : f.p === root ? 'tytuł mapy nie może być zadaniem' : '';
};
function toggleTask() {
  const why = taskWhy();
  if (why) return info(why);
  const n = /** @type {Found} */ (S()).n;
  snap();
  if (n.task === 1) delete n.task;
  else n.task = n.task === 0 ? 1 : 0;
  changed(true);
}
/** klik w pole: [ ] ↔ [x] bez zmiany zaznaczenia @param {number} id */
function tickTask(id) {
  const f = find(id);
  if (!f || f.n.task === undefined) return;
  snap();
  f.n.task = f.n.task ? 0 : 1;
  changed(true);
}
/** @param {boolean} v true – zwiń wszystko poniżej korzeni */
function foldAll(v) {
  snap();
  (function w(n, d) {
    if (d >= (v ? 2 : 1) && n.children.length) n.collapsed = v;
    n.children.forEach(c => w(c, d + 1));
  })(root, 0); /* zwiń: wszystko poniżej korzeni; rozwiń: wszystko */
  if (v) selVisible();
  changed();
}
/** pokaż do poziomu `lv` (vim z1–z9; korzeń = poziom 0): węzły na poziomie ≥ lv zwinięte, płytsze rozwinięte @param {number} lv */
function foldTo(lv) {
  snap();
  (function w(n, d) {
    if (!n.top && n.children.length) n.collapsed = d >= lv;
    n.children.forEach(c => w(c, n.top ? 0 : d + 1));
  })(root, 0);
  selVisible();
  changed();
}
/* zaznaczenie schowane w zwiniętej gałęzi przechodzi na najwyższego zwiniętego przodka */
function selVisible() {
  let f = S();
  while (f && f.p) {
    if (f.p.collapsed) sel = f.p.id;
    f = find(f.p.id);
  }
}
/** tryb skupienia (4.5): zaznaczony węzeł w centrum; na węźle w centrum (albo Esc) – wyłącza */
function toggleFocus() {
  if (fc && (fc === sel || !sel)) {
    fc = 0;
    info('skupienie wyłączone', true);
  } else {
    const f = need();
    if (!f) return;
    fc = f.n.id;
    info('skupienie · Esc wyłącza', true);
  }
  render(true);
  fitView();
}
/** zaznacz węzeł @param {number} id @param {boolean} [keepView] */
function go(id, keepView) {
  if (!inFc(id)) return; /* skupienie (4.5): strzałki i skoki nie wychodzą poza gałąź */
  sel = id;
  render(keepView);
}
/** przejdź o `d·n` braci @param {number} d @param {number} n */
function sibIdx(d, n) {
  const f = S();
  if (!f) return go(first().id);
  if (!f.p) return;
  const pf = find(f.p.id);
  /* dzieci korzenia w układzie „obie” – tylko te po tej samej stronie */
  const a =
    f.p !== root && pf && (pf.p === root || f.p.id === fc) ? f.p.children.filter(c => c.s === f.n.s) : f.p.children;
  let i = a.indexOf(f.n) + d * n;
  i = Math.max(0, Math.min(a.length - 1, i));
  go(a[i].id);
}
/** @param {MapNode} n @param {(c: MapNode) => boolean} [pred] */
function toChild(n, pred = () => true) {
  if (n.collapsed && n.children.length) {
    n.collapsed = false;
    lay();
  }
  const c = (n.collapsed ? [] : n.children).find(pred);
  if (c) go(c.id);
}
/**
 * Alt+strzałki i H J K L: przesunięcie zgodne z tym, co widać – w stronę strzałki. Wzdłuż rodzeństwa
 * (w pionie, a w układzie „w dół” w poziomie) – zamiana z sąsiadem; w stronę dzieci – wsuń, w stronę rodzica – wysuń.
 * @param {string} key ArrowUp | ArrowDown | ArrowLeft | ArrowRight
 */
function shift(key) {
  const f = S();
  if (!f) return;
  if (trv) return treeShift(key);
  const v = key === 'ArrowUp' || key === 'ArrowDown',
    fwd = key === 'ArrowDown' || key === 'ArrowRight';
  if (dir === 'down') return v ? (fwd ? indent() : outdent()) : moveSib(fwd ? 1 : -1);
  if (v) return moveSib(fwd ? 1 : -1);
  /* strona dzieci: korzeń mapy – według układu, inne węzły – strona ich gałęzi (`s` z `lay()`) */
  const side = f.p === root || f.n.id === fc ? (dir === 'left' ? -1 : 1) : f.n.s;
  return (fwd ? 1 : -1) === side ? indent() : outdent();
}
/* strzałki zgodne z tym, co widać na ekranie (zależnie od układu i strony) */
/** strzałki zgodne z tym, co widać (układ i strona) @param {string} key */
function arrow(key) {
  if (trv) return treeArrow(key);
  const f = S();
  if (!f) return go(first().id);
  const n = f.n;
  const p = f.p;
  if (!p) return;
  if (dir === 'down') {
    if (key === 'ArrowUp') {
      if (p !== root) go(p.id);
    } else if (key === 'ArrowDown') toChild(n);
    else sibIdx(key === 'ArrowRight' ? 1 : -1, 1);
    return;
  }
  if (key === 'ArrowUp' || key === 'ArrowDown') return sibIdx(key === 'ArrowDown' ? 1 : -1, 1);
  const s = key === 'ArrowRight' ? 1 : -1;
  if (p === root || n.id === fc) return toChild(n, c => c.s === s); /* węzeł w skupieniu stoi jak korzeń */
  if (n.s === s) toChild(n);
  else go(p.id);
}
