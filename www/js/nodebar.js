/* „+” przy zaznaczonym węźle (3.4) i dolny pasek telefonu (3.3 krok 6) – elementy HTML nad mapą, poza `#g`,
   więc nie trafiają do eksportu, a `render()` ich nie przebudowuje (zwykły `click` działa). */
/** objaśnienie: nazwa i pierwszy skrót zwykły + vim, np. „Dodaj dziecko (Tab, a)” @param {Act} a */
const nbTip = a => {
  const ks = [a.k && a.k[0], a.v && a.v[0]].filter(Boolean).join(', ');
  return a.t + (ks ? ` (${ks})` : '');
};
/** jeden „+” przy zaznaczonym węźle: klik dodaje dziecko (decyzja 2026-11-29); tu tylko obszar kliknięcia,
    widoczne kółko rysuje mapa pod węzłem (`plusDisc` w render.js, 2026-12-02) */
const plusEl = $('plus');
plusEl.dataset.tip = nbTip(actOf('child'));
plusEl.setAttribute('aria-label', actOf('child').t);
/* klik nie zabiera fokusu: klawisze dalej trafiają do mapy */
plusEl.addEventListener('mousedown', e => e.preventDefault());
/** nowe dziecko zaznaczonego węzła i od razu edycja */
function plusChild() {
  if (!sel || editing) return;
  const f = S();
  /* korzeń w „na obie strony”: „+” z prawej, a lewe dzieci to druga połowa listy (layTree) – nowe dziecko na koniec prawej */
  if (f && f.p === root && dir === 'both') {
    const n = f.n.children.length,
      m = Math.ceil(n / 2);
    return addChild(sel, n % 2 ? m - 1 : m);
  }
  addChild(sel);
}
/** przeciągnięcie z „+” (2026-11-29): przerywana linia za wskaźnikiem, po puszczeniu menu dodawania; `skip` – klik po przeciągnięciu */
const plusDrag = { id: -1, x0: 0, y0: 0, on: false, skip: false };
const plusLn = $('plusLn'),
  plusLine = /** @type {SVGLineElement} */ (plusLn.querySelector('line')),
  /* dziura w masce linii w miejscu węzła: przy ruchu w stronę węzła linia chowa się pod nim jak kółko „+” */
  plusHole = /** @type {SVGRectElement} */ (plusLn.querySelector('.hole'));
plusEl.addEventListener('click', () => {
  if (plusDrag.skip) return void (plusDrag.skip = false);
  plusChild();
});
plusEl.addEventListener('pointerdown', e => {
  if (!sel || editing || e.button) return;
  try {
    plusEl.setPointerCapture(e.pointerId); /* ruch poza „+” dalej trafia tutaj */
  } catch {
    /* wskaźnik już nieaktywny – przeciąganie i tak działa, dopóki jest nad „+” */
  }
  Object.assign(plusDrag, { id: e.pointerId, x0: e.clientX, y0: e.clientY, on: false, skip: false });
});
plusEl.addEventListener('pointermove', e => {
  if (e.pointerId !== plusDrag.id) return;
  if (!plusDrag.on && Math.hypot(e.clientX - plusDrag.x0, e.clientY - plusDrag.y0) < 8) return;
  plusDrag.on = true;
  /* początek na brzegu widocznego kółka (`.pd`), w stronę palca – nie na środku obszaru kliknięcia, który leży
     obok kółka (linia wisiała obok „+” i przecinała go przy ruchu wstecz, 2026-12-03) */
  const m = $('main').getBoundingClientRect(),
    b = (nbS.pd?.querySelector('circle') || plusEl).getBoundingClientRect(),
    cx = b.left + b.width / 2,
    cy = b.top + b.height / 2,
    d = Math.hypot(e.clientX - cx, e.clientY - cy),
    r = Math.min(b.width, b.height) / 2;
  if (d <= r) return void plusLn.toggleAttribute('hidden', true); /* palec nad kółkiem – bez linii */
  plusLine.setAttribute('x1', String(cx + ((e.clientX - cx) * r) / d - m.left));
  plusLine.setAttribute('y1', String(cy + ((e.clientY - cy) * r) / d - m.top));
  plusLine.setAttribute('x2', String(e.clientX - m.left));
  plusLine.setAttribute('y2', String(e.clientY - m.top));
  const nr = $('g').querySelector(`.n[data-id="${sel}"] rect`)?.getBoundingClientRect();
  if (nr)
    setAt(plusHole, { x: nr.left - m.left, y: nr.top - m.top, width: nr.width, height: nr.height, rx: ST.radius * k });
  plusLn.style.setProperty('--c', plusEl.style.getPropertyValue('--c'));
  plusLn.toggleAttribute('hidden', false);
});
/** koniec przeciągania; `menu` – puszczone (nie przerwane): menu w miejscu puszczenia @param {PointerEvent} e @param {boolean} menu */
function plusEnd(e, menu) {
  /* węzeł pod miejscem puszczenia (do „Połącz”); linia i „+” nie zasłaniają (pointer-events) */
  const hit = asEl(document.elementFromPoint(e.clientX, e.clientY))?.closest('#g .n'),
    to = hit instanceof SVGElement ? Number(hit.dataset.id) : 0;
  if (e.pointerId !== plusDrag.id) return;
  plusDrag.id = -1;
  plusLn.toggleAttribute('hidden', true);
  if (!plusDrag.on) return; /* zwykły klik – obsłuży go `click` */
  plusDrag.skip = true;
  setTimeout(() => (plusDrag.skip = false)); /* `click` przychodzi zaraz po `pointerup` albo wcale */
  if (!menu) return;
  /* na innym węźle – od razu relacja (3.8, da się cofnąć); na tle albo na tym samym węźle – menu */
  if (to && to !== sel && find(to) && extOn('rel')) connect(to);
  else plusMenu(e.clientX, e.clientY, e.pointerType === 'touch');
}
plusEl.addEventListener('pointerup', e => plusEnd(e, true));
plusEl.addEventListener('pointercancel', e => plusEnd(e, false));
/**
 * menu po przeciągnięciu z „+” na tło: dodaj dziecko / brata, wklej jako dziecko – nazwy i kolejność jak w menu podręcznym
 * @param {number} x @param {number} y @param {boolean} touch
 */
function plusMenu(x, y, touch) {
  const f = S();
  if (!f) return;
  openMenu(
    [
      { head: 'Węzeł: ' + (f.n.text || '…') },
      mi('child', { f: plusChild, sub: MSUB.child }),
      mi('sib', sibName(f.p === root, 'Dodaj brata', 'Nowy korzeń')),
      mi('paste', {
        t: 'Wklej jako dziecko',
        sub: MSUB.child,
        f: () => pasteClip(true, touch),
        off: !!shutWhy(f.n),
      }),
    ],
    x,
    y,
    touch
  );
}
/* większe „+” po dotyku (ok. 28 px), także na laptopie z ekranem dotykowym */
document.addEventListener(
  'pointerdown',
  e => document.documentElement.classList.toggle('pt-touch', e.pointerType === 'touch'),
  true
);

/* ---- położenie: liczone w każdej klatce animacji (draw/apply), więc tylko z danych w pamięci, bez pomiarów DOM ---- */
/** stan z ostatniego `render()` */
/** @type {{on: boolean, s: number, id: number, t: number, pd: SVGGElement | null}} `pd` – kółko „+” w mapie */
const nbS = { on: false, s: 1, id: 0, t: 0, pd: null };
/** czas od zaznaczenia nowego węzła do chwili, gdy „+” daje się kliknąć: dłuższy niż okno dwukliku (400 ms, pointer.js) –
    drugie stuknięcie dwukliku nie trafi w „+” zamiast w węzeł (2026-12-02); animacja w app.css (`.plus.grow`) */
const PLUS_WAIT = 450;
/** obszar kliknięcia „+” (`--hit` w app.css; na dotyku 44 px) */
const nbM = { H: 32 };
function nbMeasure() {
  nbM.H = document.documentElement.classList.contains('pt-touch') || matchMedia('(hover: none)').matches ? 44 : 32;
}
nbMeasure();
new ResizeObserver(() => {
  nbMeasure();
  placeNb();
}).observe($('sv'));
/* rozmiar „+” zależy od wskaźnika (klasa `pt-touch`) */
new MutationObserver(() => {
  nbMeasure();
  placeNb();
}).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
/* ---- telefon (≤ 600 px, tylko CSS decyduje, czy go widać): dolny pasek zależny od zaznaczenia (3.3 krok 6, układ 2026-11-30) ---- */
/** tryb → [czynność z `ACT` albo własna, podpis]; w edycji pasek schowany (sama klawiatura) */
const PB_BAR = /** @type {[string, string][]} */ ([
  ['add', 'Dodaj'],
  ['paste', 'Wklej'],
  ['edit', 'Edytuj'],
  ['link', 'Połącz'],
  ['del', 'Usuń'],
  ['menu', 'Więcej'],
]);
/* jeden pasek z zaznaczeniem i bez (decyzja 2026-11-30, druga runda): czynności węzła bez zaznaczenia szare;
   „Układ”, „Dopasuj”, „Zwiń / Rozwiń wszystko” i „Wygląd” – w „Więcej”, sekcja „Mapa” (`moreItems`, 2026-12-02);
   „Zwiń / Rozwiń” węzła i „Duplikuj” – w „Więcej” */
const PB = {
  mapa: PB_BAR,
  węzeł: PB_BAR,
  edycja: [],
  łączenie: [['cancel', 'Anuluj']],
};
/** przyciski spoza `ACT` (albo z własnym działaniem): ikona i pełna nazwa */
const PB_OWN = /** @type {Record<string, [string, string]>} */ ({
  add: ['plus', 'Dodaj brata albo dziecko'],
  paste: ['paste', 'Wklej jako brata albo dziecko'],
  menu: ['more', 'Więcej czynności'],
  cancel: ['close', 'Anuluj łączenie'],
});
let pbMode = '';
/** po `render()` i zmianie widoku: tryb paska i dostępność czynności */
function pbSync() {
  const bar = $('pbar'),
    f = S(),
    mode = edId || editing ? 'edycja' : pick ? 'łączenie' : f ? 'węzeł' : 'mapa';
  if (mode !== pbMode) {
    pbMode = mode;
    bar.dataset.mode = mode;
    bar.innerHTML = PB[/** @type {keyof typeof PB} */ (mode)]
      .filter(([id]) => idOn(id)) /* bez czynności wyłączonych rozszerzeń (8.0) – bez szarych przycisków */
      .map(([id, l]) => {
        const [ic, t] = PB_OWN[id] || [actOf(id).ic || '', actOf(id).t];
        return `<button type="button" data-pb="${id}" aria-label="${esc(t)}">${icon(ic)}<span>${l}</span></button>`;
      })
      .join('');
  }
  for (const b of bar.querySelectorAll('button')) {
    const id = b.dataset.pb || '';
    if (PB_OWN[id]) continue;
    const a = actOf(id);
    b.disabled = !!(a.off && a.off());
  }
}
/** przy zaznaczonym korzeniu albo bez zaznaczenia brat to nowy korzeń */
const pbSibRoot = () => {
  const f = S();
  return !f || f.p === root;
};
/** ostatni wskaźnik to palec (albo urządzenie bez najechania) – wklejanie może otworzyć okienko „wklej tutaj” */
const pbTouch = () => document.documentElement.classList.contains('pt-touch') || matchMedia('(hover: none)').matches;
/** „Dodaj” z dolnego paska przy zaznaczeniu: menu Brat / Dziecko jak w menu podręcznym (bez zaznaczenia menu nie ma – nowy korzeń)
 * @param {number} x @param {number} y */
function addMenu(x, y) {
  openMenu(
    [
      { head: 'Dodaj' },
      mi('sib', { ...sibName(pbSibRoot(), 'Brat', 'Nowy korzeń'), off: false }),
      mi('child', { t: 'Dziecko', sub: MSUB.child }),
    ],
    x,
    y,
    true
  );
}
/** „Wklej” z dolnego paska przy zaznaczeniu: jako brat albo jako dziecko (schowek systemowy jak w menu podręcznym);
 * brat przy korzeniu – nowy korzeń; bez zaznaczenia menu nie ma – od razu nowy korzeń @param {number} x @param {number} y */
function pasteMenu(x, y) {
  const touch = pbTouch();
  openMenu(
    [
      { head: 'Wklej' },
      {
        id: 'pb-psib',
        ic: actOf('sib').ic || '',
        ...sibName(pbSibRoot(), 'Jako brat', 'Jako nowy korzeń'),
        f: () => pasteClip(false, touch),
      },
      {
        id: 'pb-pchild',
        ic: actOf('child').ic || '',
        t: 'Jako dziecko',
        sub: MSUB.child,
        off: !S() || !!needOpen(),
        f: () => pasteClip(true, touch),
      },
    ],
    x,
    y,
    true
  );
}
/** przycisk „Więcej” dolnego paska – nad nim otwiera się jego menu (także z przytrzymania tła) */
const barMoreBtn = () => $('pbar').querySelector('[data-pb="menu"]') || $('pbar');
/** „Więcej” – panel od dołu nad paskiem (przegląd UX 2026-12-04); drugie naciśnięcie przycisku zamyka */
const barMore = () =>
  menuToggle(barMoreBtn(), () => {
    if ($('side').classList.contains('open')) toggleSide(); /* jeden panel naraz – „Wygląd mapy” zjeżdża */
    ctxMenu(0, 0, true, true);
  });
$('pbar').addEventListener('mousedown', e => e.preventDefault()); /* klik nie zabiera fokusu mapie */
$('pbar').addEventListener('click', e => {
  const b = asEl(e.target)?.closest('button');
  if (!(b instanceof HTMLButtonElement) || b.disabled) return;
  const id = b.dataset.pb || '';
  /* bez zaznaczenia nie ma wyboru brat / dziecko – od razu nowy korzeń (2026-12-02) */
  if (!S() && (id === 'add' || id === 'paste')) closeMenu();
  if (id === 'add') return S() ? menuAbove(b, addMenu) : actOf('sib').f?.();
  if (id === 'paste') return S() ? menuAbove(b, pasteMenu) : void pasteClip(false, pbTouch());
  if (id === 'menu') return barMore();
  if (id === 'cancel') return pickEnd(0);
  actOf(id).f?.();
});
/** nazwa pliku na górnym pasku telefonu: otwarty plik (z uchwytem albo wczytany / pobrany bez niego – `fhName`),
 * bez pliku tytuł pierwszego korzenia z „.md”, pusta mapa – „.md” */
function bvtName() {
  if (fh && fh.name) return fh.name;
  if (fhName) return fhName;
  const t = (root.children[0]?.text || '').trim();
  return t ? t + '.md' : '.md';
}
/** nazwy widoków w dymku ikony widoku na telefonie */
const VIEW_T = { map: 'Mapa', md: 'Tekst Markdown (.md)', tree: 'Drzewko' };
/** górny pasek telefonu (2026-11-30): nazwa pliku jako napis na tle mapy, a przełącznik widoku – sama ikona bieżącego
 * widoku, która rozwija menu Mapa / .md / Drzewko (3.6; wcześniej ikona widoku docelowego) */
function bvtSync() {
  const n = bvtName();
  if ($('fnT').textContent !== n) $('fnT').textContent = n;
  dotSync();
  const b = $('bvt'),
    v = curView();
  if (b.dataset.v === v) return;
  b.dataset.v = v;
  b.innerHTML = icon(v === 'md' ? 'text' : v); /* sama ikona (2026-11-30) */
  b.dataset.tip = 'Widok: ' + VIEW_T[v];
  b.setAttribute('aria-label', b.dataset.tip);
  /* lupa: w .md szukanie w tekście, na mapie paleta */
  const sb = $('srBtn');
  sb.dataset.tip = tv ? 'Szukaj w tekście (Ctrl+F)' : 'Szukaj w mapie lub wpisz polecenie (Ctrl+K)';
  sb.setAttribute('aria-label', sb.dataset.tip);
}
/** opis stanu zapisu (kropka, dymek po stuknięciu w nazwę) */
function saveDesc() {
  if (saveK === 'file') return 'Zapisano w pliku ' + bvtName();
  if (saveK === 'dirty') return 'Zmiany czekają na zapis…';
  if (saveK === 'err') return 'Nie zapisano: ' + $('save').textContent.replace(/^⚠\s*/, '');
  return fh
    ? 'Zapisano tylko w przeglądarce – plik czeka na zapis (☰ → Zapisz)'
    : 'Zapisano w przeglądarce, bez pliku (☰ → Zapisz tworzy plik)';
}
/** kropka zapisu przy nazwie pliku: kolor według stanu (`saveK`), opis w objaśnieniu */
function dotSync() {
  const d = $('dot'),
    t = saveDesc();
  d.dataset.k = saveK;
  if (d.getAttribute('aria-label') === t) return;
  d.setAttribute('aria-label', t);
  $('fn').title = t;
}
/* ---- górny pasek, dotyk (punkt 10, decyzja 2026-12-09): ikony bez podpisów – przytrzymanie pokazuje nazwę
   w dymku `#lpTip` i niczego nie wykonuje (kliknięcie po puszczeniu jest połykane); dymek znika po puszczeniu ---- */
const lpTip = document.createElement('div');
lpTip.id = 'lpTip';
lpTip.hidden = true;
lpTip.setAttribute('role', 'tooltip');
document.body.appendChild(lpTip);
/** nazwa przycisku z objaśnienia – bez skrótów w nawiasie i opisu po dwukropku @param {string} t */
const tipName = t => t.replace(/\s*\(.*\)\s*$/, '').replace(/:.*$/, '');
/** czas oczekiwania; ruch palca dalej niż `lpMove` px (przewinięcie, przesunięcie) – bez dymka */
const lpWait = 500,
  lpMove = 10;
let lpT = 0,
  /** miejsce przyłożenia palca @type {[number, number] | null} */
  lpAt = null,
  /** czas puszczenia po pokazanym dymku – następne kliknięcie połykamy */
  lpUp = 0,
  /** przycisk z ostatnim dymkiem – połykamy kliknięcie tylko w niego @type {Element | null} */
  lpBtn = null;
function lpHide() {
  clearTimeout(lpT);
  lpAt = null;
  lpTip.hidden = true;
}
/** dymek pod przyciskiem, cały na ekranie @param {HTMLElement} b */
function lpShow(b) {
  lpBtn = b;
  lpTip.textContent = tipName(b.dataset.tip || '');
  lpTip.hidden = false;
  const r = b.getBoundingClientRect(),
    w = lpTip.offsetWidth;
  lpTip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  lpTip.style.top = r.bottom + 6 + 'px';
}
document.addEventListener(
  'pointerdown',
  e => {
    lpHide();
    if (e.pointerType !== 'touch' || !(e.target instanceof Element)) return;
    const b = e.target.closest('#top button[data-tip]');
    if (!(b instanceof HTMLElement)) return;
    lpAt = [e.clientX, e.clientY];
    lpT = window.setTimeout(() => lpShow(b), lpWait);
  },
  true
);
document.addEventListener('pointermove', e => {
  if (lpAt && Math.hypot(e.clientX - lpAt[0], e.clientY - lpAt[1]) > lpMove) lpHide();
});
for (const t of ['pointerup', 'pointercancel'])
  document.addEventListener(t, () => {
    if (!lpTip.hidden) lpUp = Date.now();
    lpHide();
  });
document.addEventListener(
  'click',
  e => {
    if (!lpUp || Date.now() - lpUp > 600) return;
    lpUp = 0;
    if (!(e.target instanceof Element) || e.target.closest('button') !== lpBtn) return;
    e.preventDefault();
    e.stopPropagation();
  },
  true
);
/* systemowe menu przytrzymania (Android) nie zasłania dymka */
$('top').addEventListener('contextmenu', e => {
  if (e.target instanceof Element && e.target.closest('button')) e.preventDefault();
});
/** komunikat na telefonie (2026-11-30, bez paska stanu): dymek nad dolnym paskiem na 3 s (z przyciskiem – 5 s),
 * podczas łączenia do końca wybierania */
let toastT = 0;
/** `histN` z chwili pokazania dymka z przyciskiem (−1 = bez przycisku); inna wartość w `changed()` chowa dymek,
 * bo jego „Cofnij” cofnąłby już inną zmianę (2026-12-05) */
let toastHist = -1;
/** tekst dymka: bez podpowiedzi skrótów klawiszowych (na telefonie ich nie ma), od wielkiej litery
 * @param {string} t np. „usunięto (Ctrl+Z – cofnij)” → „Usunięto” */
function toastText(t) {
  const KEY = /\b(Ctrl|Shift|Alt|Esc|Enter|Tab)\b/;
  const short = t
    .replace(/\s*\(([^()]*)\)/g, (m, x) => (KEY.test(x) ? '' : m))
    .split(' · ')
    .filter(x => !KEY.test(x))
    .join(' · ')
    .trim();
  /* cały tekst był podpowiedzią klawiszową (np. „wklej przez Ctrl+V” w wąskim oknie z myszą) – zostaje, zamiast pustego dymka */
  t = short || t.trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}
/** @param {string} t pusty – chowa dymek @param {{ t: string, f: () => void }} [act] przycisk w dymku (np. „Cofnij”) */
function toast(t, act) {
  const e = $('toast');
  clearTimeout(toastT);
  e.textContent = toastText(t);
  toastHist = t && act ? histN : -1;
  if (t && act) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = act.t;
    b.addEventListener('mousedown', ev => ev.preventDefault()); /* klik nie zabiera fokusu mapie */
    b.onclick = () => {
      toast('');
      act.f();
    };
    e.append(' ', b);
  }
  e.classList.toggle('on', !!t);
  if (t && !toastRaf) toastPlace();
  const hide = () => (pick ? (toastT = setTimeout(hide, 500)) : e.classList.remove('on'));
  if (t) toastT = setTimeout(hide, act ? 5000 : 3000);
}
let toastRaf = 0;
/** miejsce dymka (2026-12-02): `--toastAt` = górna krawędź widocznego dolnego paska (#pbar, w widoku .md #mdBar),
 * bez paska – dolna krawędź widocznego obszaru; co klatkę, dopóki dymek widać, więc idzie za paskiem
 * (klawiatura, zmiana trybu); wcześniej stała w CSS rozjeżdżała się z paskiem (Firefox Focus) */
function toastPlace() {
  const e = $('toast');
  if (!e.classList.contains('on')) return void (toastRaf = 0);
  const bar = [$('pbar'), $('mdBar')].find(b => b.getClientRects().length),
    v = window.visualViewport,
    low = v ? v.offsetTop + v.height : innerHeight,
    /* #pbar pod klawiaturą (pbDropSync) – dymek nad klawiaturą */
    y = bar ? Math.min(bar.getBoundingClientRect().top, low) : low,
    /* telefon: nad otwartym „Wyglądem mapy” – inaczej zasłaniał jego suwaki (znane problemy, punkt 6) */
    side = sheet() && $('side').classList.contains('open') ? $('side').getBoundingClientRect().top : Infinity;
  e.style.setProperty('--toastAt', Math.min(y, side) + 'px');
  toastRaf = requestAnimationFrame(toastPlace);
}

/* ---- telefon (decyzja 2026-12-03): dolny pasek mapy zawsze na dole ekranu, klawiatura go zakrywa ----
   `interactive-widget=resizes-content` (index.html, potrzebne widokowi .md i mapie w edycji) zmniejsza okno razem
   z klawiaturą; `--pbDrop` = o ile okno jest niższe od pełnej wysokości – o tyle #pbar zjeżdża (app.css).
   Pełna wysokość: z fokusem w polu tekstowym i chwilę po nim tylko rośnie (klawiatura chowa się po końcu edycji,
   a okno rośnie dopiero potem – pasek nie staje wtedy na środku ekranu); bez pola – bieżąca (pasek adresu,
   podział ekranu); nowa szerokość (obrót) – od nowa.
   Po tej chwili (`PB_AFTER`) pełna wysokość wraca do bieżącej także bez `resize`: Brave chowa przy klawiaturze swój
   dolny pasek i pokazuje go dopiero po niej, więc okno bywa przez moment WYŻSZE niż w spoczynku – bez powrotu ta
   różnica zostawała w `--pbDrop` i #pbar stał pod ekranem (zgłoszenie 2026-12-03). */
const pbFull = { h: innerHeight, w: innerWidth, typedAt: -Infinity };
const PB_AFTER = 1500;
/** fokus w widocznym polu, które otwiera klawiaturę ekranową (pole schowane z fokusem, np. #txt po wyjściu z .md,
 * klawiatury nie trzyma) @param {Element | null} a */
const pbTyping = a =>
  !!a &&
  (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT' || /** @type {HTMLElement} */ (a).isContentEditable) &&
  a.getClientRects().length > 0;
let pbSettle = 0;
function pbDropSync() {
  const left = pbFull.typedAt + PB_AFTER - performance.now(),
    field = pbTyping(document.activeElement),
    typing = field || left > 0;
  pbFull.h = innerWidth !== pbFull.w || !typing ? innerHeight : Math.max(pbFull.h, innerHeight);
  pbFull.w = innerWidth;
  document.documentElement.style.setProperty('--pbDrop', pbFull.h - innerHeight + 'px');
  clearTimeout(pbSettle);
  if (!field && left > 0) pbSettle = setTimeout(pbDropSync, left + 50);
}
/** koniec pisania (pole straciło fokus albo zniknęło razem z widokiem .md) – za `PB_AFTER` pasek wraca na dół okna */
function pbTypedEnd() {
  pbFull.typedAt = performance.now();
  pbDropSync();
}
document.addEventListener('focusout', e => {
  if (pbTyping(/** @type {Element} */ (e.target))) pbTypedEnd();
});
window.addEventListener('resize', pbDropSync);
pbDropSync();

/**
 * Przełącznik na górnym pasku (2026-11-29): „Zwiń wszystko”, gdy widać rozwinięty węzeł poniżej korzeni (to zwija `foldAll`),
 * inaczej „Rozwiń wszystko”; mapa bez niczego do zwinięcia i rozwinięcia – wyszarzony. Przejście po widocznych węzłach, O(n).
 */
function bzSync() {
  let open = false,
    shut = false;
  (function w(n, d) {
    for (const c of n.children) {
      if (!c.children.length) continue;
      if (c.collapsed) shut = true;
      else {
        if (d >= 1) open = true;
        w(c, d + 1);
      }
    }
  })(root, 0);
  const b = $('bz'),
    id = open || !shut ? 'foldall' : 'unfoldall';
  b.disabled = tv || (!open && !shut);
  if (b.dataset.act === id) return;
  const a = actOf(id);
  b.dataset.act = id;
  b.innerHTML = icon(a.ic || '');
  b.dataset.tip = nbTip(a);
  b.setAttribute('aria-label', b.dataset.tip);
}
/** Cofnij / Ponów na górnej wyspie: na mapie szare, gdy historia pusta; w widoku .md cofają tekst
 * (według liczników `mdUndoN` / `mdRedoN` z mdbar.js) */
function histSync() {
  $('bu').disabled = tv ? !mdUndoN : !undoS.length;
  $('br').disabled = tv ? !mdRedoN : !redoS.length;
}
/** „Więcej” → Mapa: „Rozwiń wszystko”, gdy choć jeden węzeł (także ukryty) jest zwinięty, inaczej „Zwiń wszystko”;
 * szare, gdy nie ma czego zwinąć @returns {MenuItem} */
function pbFoldItem() {
  let shut = false,
    any = false;
  (function w(/** @type {MapNode} */ n) {
    for (const c of n.children) {
      if (!c.children.length) continue;
      any = true;
      if (c.collapsed) shut = true;
      w(c);
    }
  })(root);
  return mi(shut ? 'unfoldall' : 'foldall', { off: !any });
}
/** po `render()` i zmianie widoku: czy widać „+” i w kolorze gałęzi */
function nbSync() {
  bzSync();
  histSync();
  pbSync();
  bvtSync();
  const f =
    sel && !edId && !editing && !dnd && !tv && !trv && !pick ? S() : null; /* 3.8: bez „+” przy wybieraniu celu */
  nbS.on = !!f;
  plusEl.hidden = !f;
  nbS.pd = /** @type {SVGGElement | null} */ ($('g').querySelector('.pd'));
  if (!sel) nbS.id = 0;
  if (!f) plusLn.toggleAttribute('hidden', true);
  if (!f) return void nbS.pd?.setAttribute('display', 'none');
  if (nbS.id !== sel) {
    /* nowy węzeł: „+” wyrasta z brzegu z opóźnieniem, do końca nieklikalny; po edycji tego samego – od razu */
    nbS.id = sel;
    plusEl.classList.remove('grow');
    void plusEl.offsetWidth; /* restart animacji */
    plusEl.classList.add('grow');
    clearTimeout(nbS.t);
    nbS.t = setTimeout(() => {
      plusEl.classList.remove('grow');
      nbS.pd?.classList.remove('grow');
    }, PLUS_WAIT);
  }
  if (nbS.pd) {
    nbS.pd.removeAttribute('display');
    nbS.pd.classList.toggle('grow', plusEl.classList.contains('grow'));
  }
  const root1 = f.p === root;
  nbS.s = dir === 'down' ? 0 : root1 ? (dir === 'left' ? -1 : 1) : f.n.s || 1;
  const d = drawN.find(d => d.n === f.n);
  plusEl.style.setProperty('--c', (d && d.col) || 'var(--acc)');
}
/** atrybuty liczbowe elementu SVG (2 miejsca po przecinku) @param {Element} e @param {Record<string, number>} at */
function setAt(e, at) {
  for (const [key, val] of Object.entries(at)) e.setAttribute(key, val.toFixed(2));
}
/** „+” przy wyświetlanej pozycji zaznaczonego węzła (jedzie razem z animacją, przesuwaniem i zoomem) */
function placeNb() {
  if (!nbS.on) return;
  const f = S();
  if (!f || f.n.x === undefined) return;
  const n = f.n,
    q = pos.get(n.id) || n,
    L = q.x * k + tx,
    w = n.w * k,
    h = n.h * k,
    T = (q.y - n.h / 2) * k + ty,
    cy = q.y * k + ty,
    H = nbM.H,
    R = H === 44 ? 14 : 11; /* zwykły promień półkola (`--r` w app.css) */
  /* półkole przyklejone do brzegu po stronie dzieci, na środku; obszar kliknięcia od brzegu na zewnątrz;
     średnica najwyżej 80% wysokości węzła, a przy węźle niższym niż 28 px – pełne kółko 4 px obok (2026-12-02);
     przy przybliżeniu średnica co najmniej 50% wysokości węzła, obszar kliknięcia rośnie razem z półkolem (2026-12-02) */
  const side = nbS.s === 0 ? 'd' : nbS.s > 0 ? 'r' : 'l',
    free = h < 28,
    r = free ? R : Math.min(Math.max(R, 0.25 * h), 0.4 * h),
    hit = Math.max(H, Math.ceil(2 * r)),
    o = free ? 4 + R - H / 2 : 0 /* środek kółka 4 px + promień od brzegu, na środku obszaru kliknięcia */,
    /* od zewnętrznej krawędzi ramki (2026-12-02): obrys SVG leży w połowie na zewnątrz prostokąta i rośnie z k */
    half = (ST.nb || 0) / 2,
    b = half * k,
    [x, y] =
      side === 'd'
        ? [L + w / 2 - hit / 2, T + h + b + o]
        : [side === 'r' ? L + w + b + o : L - b - hit - o, cy - hit / 2];
  if (plusEl.dataset.side !== side) plusEl.dataset.side = side;
  if (plusEl.hasAttribute('data-free') !== free) plusEl.toggleAttribute('data-free', free);
  const hs = hit === H ? '' : hit + 'px';
  if (plusEl.style.getPropertyValue('--hit') !== hs) plusEl.style.setProperty('--hit', hs);
  plusEl.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  /* widoczne kółko w mapie (współrzędne węzła z modelu – grupa węzła jedzie razem z animacją): środek na zewnętrznej
     krawędzi ramki, węzeł zasłania wewnętrzną połowę; odklejone – całe, 4 px obok; znak „+” na środku widocznej części */
  const pd = nbS.pd;
  if (!pd) return;
  const [ux, uy] = side === 'd' ? [0, 1] : side === 'r' ? [1, 0] : [-1, 0],
    ex = side === 'd' ? n.x + n.w / 2 : side === 'r' ? n.x + n.w + half : n.x - half,
    ey = side === 'd' ? n.y + n.h / 2 + half : n.y,
    rm = r / k,
    c0 = free ? (4 + R) / k : 0 /* środek kółka od krawędzi ramki */,
    s0 = free ? c0 : rm / 2 /* środek znaku „+” */,
    [cx, cY, sx, sy] = [ex + ux * c0, ey + uy * c0, ex + ux * s0, ey + uy * s0],
    a = rm * (free ? 0.23 : 0.2) /* pół długości kreski (jak dawna ikona 24 px) */,
    [c, lh, lv] = [...pd.children];
  setAt(c, { cx, cy: cY, r: rm });
  /* znak „+” z dwóch kresek (`line`, nie `path` – ścieżki w mapie to krawędzie) */
  setAt(lh, { x1: sx - a, y1: sy, x2: sx + a, y2: sy });
  setAt(lv, { x1: sx, y1: sy - a, x2: sx, y2: sy + a });
  pd.style.strokeWidth = (rm * (free ? 0.14 : 0.12)).toFixed(2);
}
