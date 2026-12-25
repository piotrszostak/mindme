/* Menu: podręczne (PPM / przytrzymanie / klawisz Menu), ☰, układ. */
/* ---- menu kontekstowe (PPM / długie przytrzymanie / klawisz Menu) ---- */
/* czy wskaźnik nacisnął w menu od jego otwarcia: kliknięcie dosłane po przytrzymaniu, które menu otworzyło, trafiało
   w pozycję pod podniesionym palcem (panel urósł o „Notatkę” i przykrył miejsce przytrzymania – „Kopiuj gałąź”
   zamykało panel); kliknięcie z klawiatury (`detail` = 0) przechodzi zawsze */
let menuDown = false;
$('menu').addEventListener('pointerdown', () => (menuDown = true), true);
$('menu').addEventListener(
  'click',
  e => {
    if (e.detail > 0 && !menuDown) {
      e.preventDefault();
      e.stopPropagation();
    }
  },
  true
);
/** @param {MenuEntry[]} items @param {number} x @param {number} y @param {boolean} [touch] otwarte palcem
    @param {string} [sheet] telefon: panel od dołu nad dolnym paskiem z tym tytułem, uchwytem i ✕ (`x`, `y` pominięte) */
function openMenu(items, x, y, touch, sheet) {
  closeMenu(true);
  /* czynności wyłączonych rozszerzeń (8.0) znikają z każdego menu */
  items = items.filter(it => !(typeof it === 'object' && 'id' in it && it.id && !idOn(it.id)));
  const m = $('menu');
  m.innerHTML = '';
  menuDown = false;
  m.classList.remove('out', 'drag', 'sheet');
  m.style.pointerEvents = '';
  if (sheet) void m.offsetWidth; /* wjazd od nowa także wtedy, gdy panel jeszcze zjeżdżał */
  m.classList.toggle('sheet', !!sheet);
  if (sheet) m.appendChild(sheetHead(sheet));
  /* panel: przewija się tylko lista pod nagłówkiem – pasek przewijania nie biegnie obok tytułu ani przez zaokrąglone
     rogi (prośba użytkownika 2026-12-04: „popraw paski przewijania”) */
  const box = sheet ? m.appendChild(Object.assign(document.createElement('div'), { className: 'msb' })) : m;
  /** @param {MenuItem} it @param {string} [cls] */
  const btn = (it, cls = 'mi') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.setAttribute('role', 'menuitem');
    if (it.id) b.dataset.act = it.id;
    if (it.tip) b.title = it.tip;
    b.disabled = !!it.off;
    if (it.on) b.classList.add('on');
    if (it.sub) b.classList.add('sub');
    b.innerHTML =
      icon(it.ic) +
      `<span>${esc(it.t)}</span>` +
      (it.sub ? `<small class="ms">${esc(it.sub)}</small>` : '') +
      (it.k ? `<kbd>${esc(it.k)}</kbd>` : '');
    b.onclick = () => {
      if (!it.keep) closeMenu();
      it.f();
    };
    return b;
  };
  for (const it of items) {
    if (it === '-') {
      box.appendChild(document.createElement('hr'));
      continue;
    }
    if ('head' in it) {
      const h = document.createElement('div');
      h.className = 'mh';
      h.textContent = it.head;
      box.appendChild(h);
      continue;
    }
    if ('grid' in it) {
      /* zwinięty rząd kafelków (wysokość 0 – kafelki poza kolejnością Tab); rozwija go `menuGrid` */
      const g = document.createElement('div'),
        inner = document.createElement('div');
      g.className = 'mgrid';
      g.dataset.g = it.gid;
      g.inert = true;
      inner.className = 'in';
      for (const t of it.grid) inner.appendChild(btn(t, 'mt'));
      g.appendChild(inner);
      box.appendChild(g);
      continue;
    }
    box.appendChild(btn(it));
  }
  m.style.display = sheet ? 'flex' : 'block';
  m.style.left = m.style.top = m.style.bottom = m.style.maxHeight = m.style.height = m.style.transform = '';
  if (sheet) {
    /* nad dolnym paskiem (pasek dalej widać), najwyżej do górnych wysp; dłuższa lista przewija się w panelu */
    /* w widoku .md zamiast paska mapy (schowany – prostokąt zerowy) stoi pasek edycji */
    const bar = $(tv ? 'mdBar' : 'pbar').getBoundingClientRect(),
      gap = parseFloat(getComputedStyle($('pbar')).getPropertyValue('--barGap')) || 6;
    m.style.bottom = innerHeight - bar.top + gap + 'px';
    m.style.setProperty('--sb', m.style.bottom); /* wjazd spod dolnej krawędzi ekranu (app.css) */
    m.style.maxHeight = bar.top - gap - $('tl').getBoundingClientRect().bottom - gap + 'px';
    /* szare pozycje na dole (moreItems): panel otwiera się nad kreską przed nimi; widać je po rozciągnięciu uchwytem
       albo przewinięciu (karta 2026-12-04) */
    const off = m.querySelector('button.mi:disabled'),
      cut = off?.previousElementSibling instanceof HTMLHRElement ? off.previousElementSibling : off;
    const pb = parseFloat(getComputedStyle(m).paddingBottom) || 0; /* pod listą */
    if (cut instanceof HTMLElement && cut.offsetTop + pb < m.offsetHeight)
      m.style.height = Math.max(cut.offsetTop + pb, MENU_MIN) + 'px';
  } else {
    m.style.left = m.style.top = '0px';
    const r = m.getBoundingClientRect();
    m.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 4)) + 'px';
    m.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 4)) + 'px';
  }
  /* palec po długim przytrzymaniu nie może „kliknąć” pozycji pod sobą */
  if (touch && !sheet) {
    m.style.pointerEvents = 'none';
    setTimeout(() => (m.style.pointerEvents = ''), 350);
  }
  menuOpen = true;
  const first = m.querySelector('button:not(:disabled)');
  if (!(first instanceof HTMLElement)) return;
  if (!touch) first.focus({ preventScroll: true });
}
/** przycisk, który otworzył menu; to samo menu zamknięte naciśnięciem tego przycisku (pointer.js) – klik go nie otwiera znów
 * @type {Element | null} */
let menuBy = null,
  menuShut = /** @type {Element | null} */ (null);
/** otwórz menu przyciskiem `b` – drugie naciśnięcie tego samego przycisku tylko je zamyka
 * @param {Element} b @param {() => void} open */
function menuToggle(b, open) {
  if (menuShut === b) return void (menuShut = null);
  open();
  if (menuOpen) menuBy = b;
}
/** @param {boolean} [instant] bez zjazdu panelu */
function closeMenu(instant) {
  if (relHot) {
    relHot = null;
    relHotSync();
  }
  if (!menuOpen) return;
  menuBy = null;
  menuOpen = false;
  const m = $('menu');
  /* panel „Więcej” zjeżdża w dół jak „Wygląd mapy” (`SHEET_MS`, także z miejsca, do którego go ściągnięto) i znika
     po zjeździe; `instant` – zaraz otworzy się następne menu (openMenu) */
  if (!instant && m.classList.contains('sheet') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    m.classList.remove('drag');
    m.classList.add('out');
    m.style.transform = '';
    m.style.pointerEvents = 'none';
    return void setTimeout(() => {
      if (menuOpen) return; /* w międzyczasie otwarto menu – openMenu już je odświeżyło */
      m.style.display = 'none';
      m.classList.remove('sheet', 'out');
      m.style.pointerEvents = '';
    }, SHEET_MS);
  }
  m.style.display = 'none';
  m.classList.remove('sheet', 'drag', 'out');
  m.style.pointerEvents = '';
}
/** nagłówek panelu menu: uchwyt (ściągnięcie w dół o 30 px zamyka, jak „Wygląd mapy”), tytuł i ✕
 * @param {string} title @returns {HTMLElement} */
function sheetHead(title) {
  const h = document.createElement('div'),
    m = $('menu');
  h.className = 'msh';
  h.innerHTML = `<span class="grip" aria-hidden="true"></span><b>${esc(title)}</b><button type="button" class="msx" aria-label="Zamknij">${icon('close')}</button>`;
  /** @type {HTMLElement} */ (h.querySelector('.msx')).onclick = () => closeMenu();
  /** początek i ostatnie położenie palca (przy `pointercancel` clientY bywa 0) */
  let y0 = -1,
    dy = 0;
  /** wysokość przy chwycie, najmniejsza (niżej – zamyka się) i największa (do górnych wysp, nie wyżej niż treść) */
  let h0 = 0,
    lo = 0,
    hi = 0;
  h.addEventListener('pointerdown', e => {
    if (e.target instanceof Element && e.target.closest('.msx')) return;
    y0 = e.clientY;
    dy = 0;
    h0 = m.offsetHeight;
    lo = Math.min(h0, innerHeight * SHEET_MIN);
    const list = m.querySelector('.msb'),
      whole = h0 + (list ? list.scrollHeight - list.clientHeight : 0); /* wysokość z całą listą */
    hi = Math.max(h0, Math.min(parseFloat(m.style.maxHeight) || innerHeight, whole));
    try {
      h.setPointerCapture(e.pointerId);
    } catch {
      /* wskaźnik już nieaktywny */
    }
    m.classList.add('drag');
  });
  /* wysokość idzie za palcem między `lo` i `hi` (prośba użytkownika 2026-12-04); poniżej `lo` panel zjeżdża w dół */
  h.addEventListener('pointermove', e => {
    if (y0 < 0) return;
    dy = e.clientY - y0;
    const want = h0 - dy;
    m.style.height = Math.max(lo, Math.min(hi, want)) + 'px';
    m.style.transform = want < lo ? `translateY(${lo - want}px)` : '';
  });
  /** puszczenie: ściągnięty 30 px poniżej najmniejszej wysokości zamyka się, inaczej zostaje na tej wysokości */
  const end = () => {
    if (y0 < 0) return;
    y0 = -1;
    m.classList.remove('drag');
    if (h0 - dy < lo - 30) closeMenu();
    else m.style.transform = '';
  };
  h.addEventListener('pointerup', end);
  h.addEventListener('pointercancel', end);
  /* szybko puszczony uchwyt zostawiał rozpęd przewijania – pierwsze stuknięcie w pozycję tylko go zatrzymywało */
  h.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  return h;
}
/** klawiatura w otwartym menu @param {KeyboardEvent} ev */
function menuKey(ev) {
  const bs = [...$('menu').querySelectorAll('button:not(:disabled)')].filter(b => b instanceof HTMLElement),
    i = bs.findIndex(b => b === document.activeElement);
  /* menu połączenia: h / l – następna / poprzednia strzałka węzła; j / k jak ↓ / ↑ (decyzje 2026-12-08) */
  const relSide = relHot && !ev.ctrlKey && !ev.altKey && !ev.metaKey ? { h: -1, l: 1 }[ev.key] : 0;
  if (relSide) {
    ev.preventDefault();
    if (relList.length > 1) relMenu(relList, relI + relSide);
    return void (/** @type {HTMLElement | undefined} */ ($('menu').querySelector('button:not(:disabled)'))?.focus());
  }
  const vim = !ev.ctrlKey && !ev.altKey && !ev.metaKey ? { j: 'ArrowDown', k: 'ArrowUp' }[ev.key] : undefined;
  if (ev.key === 'Escape') {
    ev.preventDefault();
    closeMenu();
  } else if (vim) {
    ev.preventDefault();
    const d = vim === 'ArrowDown' ? 1 : -1;
    bs[(i + d + bs.length) % bs.length].focus();
  } else if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(ev.key)) {
    ev.preventDefault();
    const d = /Down|Right/.test(ev.key) ? 1 : -1;
    bs[(i + d + bs.length) % bs.length].focus();
  } else if (ev.key === 'Tab') {
    ev.preventDefault();
    bs[(i + (ev.shiftKey ? -1 : 1) + bs.length) % bs.length].focus();
  }
}
/* ---- menu połączenia (decyzje 2026-12-08): stuknięcie w strzałkę, Ctrl+Shift+L / R, „Połączenia…” ---- */
/** podświetlona strzałka (menu otwarte) @type {{ p: MapNode, c: MapNode } | null} */
let relHot = null;
/** strzałki węzła, po których chodzą h / l (otwarte z klawiatury albo z menu węzła), i bieżąca */
let relList = /** @type {Rel[]} */ ([]),
  relI = 0;
/** narysowana strzałka połączenia `p`–`c` (dowolny kierunek) @param {MapNode} p @param {MapNode} c */
const relDrawn = (p, c) => drawR.find(r => (r.p === p && r.c === c) || (r.p === c && r.c === p));
/** podświetlenie strzałki z otwartym menu (`render()` przebudowuje strzałki, więc woła to po sobie) */
function relHotSync() {
  for (const r of drawR) r.el.classList.toggle('hot', !!relHot && r === relDrawn(relHot.p, relHot.c));
}
/** środek strzałki na ekranie @param {SVGPathElement} el @returns {[number, number]} */
function relMid(el) {
  const q = el.getPointAtLength(el.getTotalLength() / 2),
    m = el.getScreenCTM();
  return m ? [q.x * m.a + m.e, q.y * m.d + m.f] : nodeScreen();
}
/** menu połączenia `list[i]` przy jego strzałce (albo w punkcie x, y)
 * @param {Rel[]} list @param {number} i @param {boolean} [touch] @param {number} [x] @param {number} [y] */
function relMenu(list, i, touch, x, y) {
  if (!list.length) return;
  relList = list;
  relI = (i + list.length) % list.length;
  const r = list[relI],
    el = relDrawn(r.p, r.c)?.el;
  const [mx, my] = x !== undefined && y !== undefined ? [x, y] : el ? relMid(el) : nodeScreen();
  const name = (/** @type {MapNode} */ n) => n.text.split('\n')[0] || '…';
  openMenu(
    [
      {
        head:
          `Połączenie: ${name(r.p)} ${r.bi ? '↔' : '→'} ${name(r.c)}` +
          (list.length > 1 ? ` (${relI + 1}/${list.length})` : ''),
      },
      { id: 'rel-flip', ic: 'redo', t: 'Odwróć kierunek', off: r.bi, f: () => relFlip(r.p.id, r.c.id) },
      { id: 'rel-both', ic: 'link', t: r.bi ? 'W jedną stronę' : 'W obie strony', f: () => relBoth(r.p.id, r.c.id) },
      '-',
      { id: 'rel-del', ic: 'del', t: 'Usuń połączenie', f: () => relDel(r.p.id, r.c.id) },
      ...(list.length > 1
        ? [{ id: 'rel-all', ic: 'unlink', t: 'Usuń wszystkie połączenia węzła', f: () => unlink() }]
        : []),
    ],
    mx,
    my,
    touch
  );
  relHot = { p: r.p, c: r.c };
  relHotSync();
}
/** menu połączeń zaznaczonego węzła (Ctrl+Shift+L / R, „Połączenia…”) @param {boolean} [touch] */
function relMenuSel(touch) {
  const f = need();
  if (!f) return;
  const list = relsOf(f.n);
  if (!list.length) return info('węzeł nie ma połączeń');
  relMenu(list, 0, touch);
}
/** dopiski pod pozycjami z wyborem miejsca nowego węzła (decyzja 2026-12-09, punkt 10) */
const MSUB = { sib: 'ten sam poziom', child: 'poziom niżej', root: 'osobna mapa obok' };
/** „brat” albo – przy korzeniu / bez zaznaczenia – „nowy korzeń”, z dopiskiem
 * @param {boolean} isRoot @param {string} sibT nazwa dla brata @param {string} rootT nazwa dla nowego korzenia */
const sibName = (isRoot, sibT, rootT) => (isRoot ? { t: rootT, sub: MSUB.root } : { t: sibT, sub: MSUB.sib });
/** pozycja menu z tabeli czynności; `o` – zmiany zależne od stanu (np. etykieta) @param {string} id @param {Partial<MenuItem>} [o] @returns {MenuItem} */
function mi(id, o) {
  const a = actOf(id);
  return {
    ic: a.ic || '',
    t: a.t,
    k: actKey(a),
    tip: a.tip,
    f: a.f || (() => {}),
    off: !!(a.off && a.off()),
    id: a.id,
    ...o,
  };
}
/** jedno menu podręczne – zawsze dla zaznaczonego węzła @param {number} x @param {number} y @param {boolean} [touch] @param {boolean} [bar] z „Więcej” dolnego paska – dochodzi sekcja „Mapa” */
function ctxMenu(x, y, touch, bar) {
  openMenu(bar ? moreItems() : ctxItems(!!touch), x, y, touch, bar ? moreTitle() : undefined);
}
/** tytuł panelu „Więcej”: zaznaczony węzeł albo jego brak (prośba użytkownika 2026-12-04, wcześniej „Więcej”) */
function moreTitle() {
  const n = S()?.n;
  return n ? 'Węzeł: ' + (n.text.replace(/\s+/g, ' ').trim() || '…') : 'Brak zaznaczenia';
}
/** pozycje menu podręcznego zaznaczonego węzła (albo całej mapy) @param {boolean} touch otwarte palcem @returns {MenuEntry[]} */
function ctxItems(touch) {
  const f = S(),
    n = f && f.n,
    isRoot = !!f && f.p === root;
  return [
    { head: n ? 'Węzeł: ' + (n.text || '…') : 'Brak zaznaczenia – cała mapa' },
    /* 3.8: 8 pozycji w stałej kolejności (dodaj | schowek | połączenia, usuń); reszta w palecie i pod skrótami */
    mi('child', { sub: MSUB.child }),
    mi('sib', sibName(!n || isRoot, 'Dodaj brata', 'Nowy korzeń')),
    mi('fold', n && n.collapsed ? { ic: 'unfold', t: 'Rozwiń' } : { t: 'Zwiń' }),
    '-',
    mi('copy'),
    mi('cut'),
    mi('paste', {
      t: n ? 'Wklej jako dziecko' : 'Wklej jako nowy korzeń',
      sub: n ? MSUB.child : MSUB.root,
      /* jak Ctrl+V: schowek systemowy (przeglądarka może zapytać o zgodę); bez dostępu na dotyku okienko z polem */
      tip: 'Tekst z innych aplikacji (lista → gałąź) albo gałąź skopiowana w mapie – jak Ctrl+V',
      f: () => pasteClip(true, touch) /* przy PPM `touch` bywa pominięte */,
      off: !!shutWhy(n) /* nie do zwiniętej gałęzi */,
    }),
    '-',
    ...(n && linkList(n.text).length ? [mi('url', { f: () => openLinks(sel, undefined, touch) })] : []),
    /* filtr tagu (4.4): przy węźle z tagiem; włączony – „Wyłącz filtr” niezależnie od węzła */
    ...(tagF
      ? [mi('tagf', { t: 'Wyłącz filtr #' + tagF })]
      : n && tagList(n.text).length
        ? [mi('tagf', { f: () => tagCmd(sel, undefined, touch) })]
        : []),
    /* skupienie (4.5): na węźle; włączone – „Wyłącz skupienie” na węźle w centrum i bez zaznaczenia */
    ...(n || fc ? [mi('focus', fc && (!n || fc === sel) ? { t: 'Wyłącz skupienie' } : {})] : []),
    ...(n && !isRoot ? [mi('task')] : []) /* zadanie (4.3); na telefonie przez „Więcej” */,
    mi('note'),
    ...(n && hasNote(n) ? [mi('delnote')] : []),
    mi('link'),
    ...(n && relCount(n) ? [mi('rels', { f: () => relMenuSel(touch) })] : []),
    '-' /* „Połączenia…” nie tuż nad „Usuń gałąź” (karta 2026-12-08) */,
    mi('del'),
  ];
}
/** „Więcej” dolnego paska telefonu – jedyna lista jego pozycji (do wzięcia też na komputer): czynności węzła
 * jak w menu podręcznym i sekcja „Mapa” z tym, czego pasek nie ma (decyzje 2026-11-30, 2026-12-02) @returns {MenuEntry[]} */
function moreItems() {
  /* bez tego, co jest na dolnym pasku – Dodaj, Wklej, Połącz, Usuń (przegląd UX 2026-12-04) */
  const onBar = ['child', 'sib', 'paste', 'link', 'del'],
    /* nagłówek „Węzeł: …” jest tytułem panelu (`moreTitle`) */
    node = ctxItems(true).filter(
      it => typeof it === 'string' || ('head' in it ? false : 'grid' in it || !onBar.includes(it.id || ''))
    ),
    /** @type {MenuEntry[]} */
    all = [
      ...node,
      { head: 'Mapa' },
      /* „Układ” rozwija pod sobą rząd czterech kafelków w tym samym panelu (karta 2026-12-04; prośba użytkownika
         tego samego dnia: „reszta idzie w dół zamiast do góry” – wcześniej nad wierszem) */
      { id: 'pb-lay', ic: LAY[dir][0], t: 'Układ', keep: true, f: () => menuGrid('lay') },
      { gid: 'lay', grid: Object.keys(LAY).map(d => mi('lay-' + d, { t: LAY[d][1], on: d === dir })) },
      mi('fit'),
      pbFoldItem(),
      mi('side', { t: 'Wygląd mapy' }),
    ],
    isOff = (/** @type {MenuEntry} */ it) => typeof it === 'object' && !('head' in it) && !('grid' in it) && !!it.off,
    off = all.filter(isOff);
  /* niedostępne na dole, za kreską – panel otwiera się nad nimi (karta 2026-12-04) */
  /** @type {MenuEntry[]} */
  const tail = off.length ? ['-', ...off] : [];
  return [...tidyMenu(all.filter(it => !isOff(it))), ...tail];
}
/** bez kresek na brzegach i podwójnych, bez kreski przed nagłówkiem i nagłówków bez pozycji
 * @param {MenuEntry[]} L @returns {MenuEntry[]} */
function tidyMenu(L) {
  /** @param {MenuEntry | undefined} it */
  const gap = it => it === undefined || it === '-' || (typeof it === 'object' && 'head' in it);
  const out = L.filter((it, i) => (it === '-' ? !gap(L[i + 1]) && i > 0 && L[i - 1] !== '-' : true));
  return out.filter((it, i) => !(typeof it === 'object' && 'head' in it && gap(out[i + 1])));
}
/** @param {number} x @param {number} y */
function moreMenu(x, y) {
  openMenu(
    [
      { head: 'Plik' },
      mi('open'),
      mi('save'),
      mi('new'),
      { head: 'Eksport' },
      mi('svg'),
      mi('png'),
      mi('mdx'),
      '-',
      mi('lint'),
      mi('theme'),
      mi('dots', { on: dotsOn() }),
      mi('depth', { on: depthOn() }),
      mi('ext'),
      mi('help'),
    ],
    x,
    y
  );
}
/** wybór widoku – na telefonie zamiast przełącznika Mapa / .md / Drzewko w górnym pasku (3.3 krok 6, 3.6)
    @param {number} x @param {number} y */
function viewMenu(x, y) {
  const v = curView();
  openMenu(
    [
      { head: 'Widok' },
      { id: 'vmap', ic: 'map', t: 'Mapa', on: v === 'map', f: () => setView('map') },
      { id: 'vmd', ic: 'text', t: 'Tekst Markdown (.md)', on: v === 'md', f: () => setView('md') },
      ...(extOn('tree') ? [{ id: 'vtree', ic: 'tree', t: 'Drzewko', on: v === 'tree', f: () => setView('tree') }] : []),
    ],
    x,
    y
  );
}
/** rozwiń / zwiń rząd kafelków `gid` w otwartym menu; wysokość jedzie płynnie, pozycja, która go rozwija, dostaje
    `.exp` (strzałka) @param {string} gid */
function menuGrid(gid) {
  const m = $('menu'),
    g = /** @type {HTMLElement | null} */ (m.querySelector(`.mgrid[data-g="${gid}"]`));
  if (!g) return;
  const open = g.inert;
  g.inert = !open;
  /* górna krawędź panelu stoi – wysokość zostaje, pozycje pod kafelkami zjeżdżają w dół (przewijają się w panelu) */
  if (m.classList.contains('sheet') && !m.style.height) m.style.height = m.offsetHeight + 'px';
  g.style.height = open ? /** @type {HTMLElement} */ (g.firstElementChild).offsetHeight + 'px' : '0px';
  g.previousElementSibling?.classList.toggle('exp', open);
  /* rozwinięte kafelki całe w widoku panelu (dłuższa lista przewija się w nim) */
  if (open) setTimeout(() => g.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 260);
}
/** menu otwarte przyciskiem dolnego paska telefonu – nad przyciskiem, nie na pasku @param {Element} b @param {(x: number, y: number) => void} open */
function menuAbove(b, open) {
  const r = b.getBoundingClientRect(),
    m = $('menu');
  menuToggle(b, () => {
    open(r.left, r.top);
    if (menuOpen) m.style.top = Math.max(4, r.top - m.offsetHeight - 6) + 'px';
  });
}
/** środek zaznaczonego węzła na ekranie (albo środek widoku) @returns {[number, number]} */
function nodeScreen() {
  const f = S(),
    r = $('sv').getBoundingClientRect();
  if (!f) return [r.left + r.width / 2, r.top + r.height / 3];
  const n = f.n;
  return [r.left + (n.x + n.w / 2) * k + tx, r.top + (n.y + n.h / 2) * k + ty];
}
/** @param {string} d right | left | both | down */
function setLayout(d) {
  if (!LAY[d] || d === dir) return;
  snap(); /* układ zapisuje się w pliku, więc jego zmianę da się cofnąć */
  dir = d;
  syncLayout();
  changed(true);
  fitView(); /* nowy układ ma inny kształt – cała mapa w widoku */
}
/** bieżący układ wciśnięty w panelu wyglądu */
function syncLayout() {
  for (const b of document.querySelectorAll('#side .lays button'))
    b.classList.toggle('on', b instanceof HTMLElement && b.dataset.act === 'lay-' + dir);
  const n = $('slay');
  if (n) n.textContent = LAY[dir][1];
}
