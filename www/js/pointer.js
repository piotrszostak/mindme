/* Zdarzenia myszy i dotyku: klik, dwuklik, przytrzymanie, PPM, zoom, pinch. */
/* ---- zdarzenia: mysz i dotyk ---- */
/** @type {PointerDrag | null} */
let drag = null;
let moved = 0;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let hold;
let lastTap = { t: 0, id: 0 },
  pd = 0,
  lastPT = 'mouse',
  tapShut = false; /* to naciśnięcie zamknęło menu / paletę / emoji – stuknięcie tła wtedy nie odznacza */
document.addEventListener(
  'pointerdown',
  e => {
    const t = e.target instanceof Node ? e.target : null;
    /* naciśnięcie przycisku, który menu otworzył: zamyka i zapamiętuje, żeby następny klik go nie otworzył */
    menuShut = menuOpen && menuBy && t && menuBy.contains(t) ? menuBy : null;
    tapShut =
      (menuOpen && !$('menu').contains(t)) || (palOpen && !$('srW').contains(t)) || (emoOpen && !$('emo').contains(t));
    if (menuOpen && !$('menu').contains(t)) closeMenu();
    if (palOpen && !$('srW').contains(t) && !$('srBtn').contains(t)) closePal(); /* ✕ w miejscu lupy zamyka sam */
    if (emoOpen && !$('emo').contains(t) && t !== $('edemo')) closeEmoji();
  },
  true
);
/** pas wokół strzałki połączenia, który łapie stuknięcie / klik (px ekranu w każdą stronę; decyzje 2026-12-08) */
const REL_HIT = 12;
/** strzałka połączenia najbliżej punktu ekranu, w pasie `REL_HIT` (węzeł pod palcem sprawdza wołający – wygrywa)
 * @param {number} cx @param {number} cy @returns {Rel | null} */
function relAt(cx, cy) {
  if (!drawR.length) return null;
  const [mx, my] = mapPt(cx, cy),
    lim = REL_HIT / k;
  /** @type {Rel | null} */
  let best = null,
    bd = lim;
  for (const r of drawR) {
    const el = r.el,
      L = el.getTotalLength(),
      st = Math.max(1, Math.min(lim / 2, L / 40));
    for (let s = 0; s <= L; s += st) {
      const q = el.getPointAtLength(s),
        d = Math.hypot(q.x - mx, q.y - my);
      if (d < bd) {
        bd = d;
        best = { p: r.p, c: r.c, bi: !!r.bi };
      }
    }
  }
  return best;
}
sv.addEventListener('pointerdown', e => {
  lastPT = e.pointerType;
  if (e.button > 0 || pd || dnd) return;
  const id = nodeAt(e.target),
    touch = e.pointerType === 'touch';
  drag = { x: e.clientX, y: e.clientY, tx, ty, id, touch };
  moved = 0;
  try {
    sv.setPointerCapture(e.pointerId);
  } catch (_) {}
  clearTimeout(hold);
  /* dotyk: przytrzymanie gdziekolwiek = menu podręczne, jak PPM (na węźle najpierw go zaznacza) */
  if (touch) hold = setTimeout(holdFire, 500);
});
function holdFire() {
  clearTimeout(hold);
  if (!drag || !drag.touch || moved > 10 || pd || dnd || menuOpen || pick) return;
  navigator.vibrate && navigator.vibrate(15);
  const d = drag;
  drag = null;
  if (editing) endEdit();
  const bar = barMoreBtn().getClientRects().length > 0;
  if (d.id) go(d.id, true);
  /* telefon: panel „Więcej” (węzeł – dla niego, tło – zaznaczenie zostaje; 2026-12-02, 2026-12-04) */
  if (bar) return barMore();
  if (!d.id) deselect();
  ctxMenu(d.x, d.y, true);
} /* przytrzymanie: węzeł → jego menu; tło → na telefonie „Więcej” dolnego paska, bez paska – odznacz i menu całej mapy */
sv.addEventListener('pointermove', e => {
  /* mysz nad strzałką połączenia (poza węzłem) – kursor „rączka” */
  if (!drag && e.pointerType === 'mouse')
    sv.classList.toggle('onrel', !pick && !nodeAt(e.target) && !!relAt(e.clientX, e.clientY));
  if (!drag) return;
  if (dnd) return dndMove(e.clientX, e.clientY);
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
  if (moved <= (drag.touch ? 10 : 4)) return;
  clearTimeout(hold);
  if (drag.id && !pick && dndStart(drag.id, drag.x, drag.y, drag.touch)) return dndMove(e.clientX, e.clientY);
  tx = drag.tx + dx;
  ty = drag.ty + dy;
  apply();
});
/* udawane zdarzenia myszy po stuknięciu: `mousedown` na mapie zabierał fokus polu edycji otwartemu dwukrotnym
   stuknięciem (emulacja Chromium) – po dotyku nie zmienia fokusu */
let touchUpT = 0;
sv.addEventListener('mousedown', e => {
  if (Date.now() - touchUpT < 600) e.preventDefault();
});
sv.addEventListener('pointerup', e => {
  if (e.pointerType === 'touch') touchUpT = Date.now();
  clearTimeout(hold);
  if (!drag) return;
  const d = drag;
  drag = null;
  if (dnd) return dndEnd(false);
  if (moved > (d.touch ? 10 : 4)) return;
  if (pick) return pickEnd(d.id); /* „Połącz z…”: węzeł = cel, tło = anuluj */
  /* własne wykrywanie dwukliku/dwustuknięcia: render po 1. kliknięciu usuwa element, więc przeglądarka nie wyśle click/dblclick */
  const now = Date.now(),
    key = d.id || -1,
    dbl = lastTap.id === key && now - lastTap.t < 400;
  lastTap = dbl ? { t: 0, id: 0 } : { t: now, id: key };
  if (!d.id) {
    /* strzałka połączenia: jej menu (stuknięcie, które zamknęło inne menu, tylko je zamyka) */
    const r = tapShut || editing ? null : relAt(d.x, d.y);
    if (r) return relMenu([r], 0, d.touch, d.x, d.y);
    if (editing) endEdit();
    else if (sheet() && $('side').classList.contains('open')) toggleSide();
    else if (d.touch ? !tapShut : dbl) deselect();
    return;
  } /* tło: dotyk – stuknięcie odznacza (chyba że zamknęło menu), mysz – dwuklik odznacza;
       telefon z otwartym „Wyglądem mapy” – zamyka panel, zaznaczenie zostaje (karta 2026-12-05) */
  if (editing && editing.id !== d.id) endEdit();
  /* pole zadania (4.3): odhacza od razu, bez zmiany zaznaczenia; drugie szybkie kliknięcie – znowu odhacza, nie edycja */
  if (!editing && taskHit(d.id, d.x, d.y, d.touch ? 10 : 3)) {
    lastTap = { t: 0, id: 0 };
    return tickTask(d.id);
  }
  /* 📝 – otwiera notatkę (4.1); pole trafienia większe od ikony, palcem bardziej */
  if (!editing && noteHit(d.id, d.x, d.y, d.touch ? 12 : 4)) {
    lastTap = { t: 0, id: 0 };
    return noteTap(d.id); /* drugie kliknięcie zamyka */
  }
  /* linki (4.2): ↗ na zaznaczonym węźle otwiera (kilka linków – lista); Ctrl/Cmd+klik w tekst linku – ten link */
  if (!editing && d.id === sel && linkIcHit(d.id, d.x, d.y, d.touch ? 12 : 4)) {
    lastTap = { t: 0, id: 0 };
    return openLinks(d.id, { x: d.x, y: d.y }, d.touch);
  }
  const li = !editing && (e.ctrlKey || e.metaKey) ? linkAt(d.id, d.x, d.y) : -1;
  if (li >= 0) {
    lastTap = { t: 0, id: 0 };
    go(d.id, true);
    return openUrl(linkList(/** @type {Found} */ (find(d.id)).n.text)[li].u);
  }
  /* Ctrl+klik w pigułkę tagu (4.4): filtr tego tagu, ten sam drugi raz – wyłącza; zwykły klik zaznacza jak dotąd */
  const tg = !editing && (e.ctrlKey || e.metaKey) ? tagAt(d.id, d.x, d.y) : '';
  if (tg) {
    lastTap = { t: 0, id: 0 };
    go(d.id, true);
    return setTagF(tagF === tg ? '' : tg);
  }
  if (dbl) {
    const f = d.touch ? find(d.id) : null; /* palec: słowo pod palcem (prośba użytkownika 2026-12-04); mysz bez zmian */
    return startEdit(d.id, false, undefined, false, f && wordAt(f.n, ...mapPt(d.x, d.y)));
  }
  go(d.id, true);
}); /* klik nie przesuwa widoku – inaczej 2. klik dwukliku trafia obok */
sv.addEventListener('pointercancel', () => {
  clearTimeout(hold);
  if (dnd) dndEnd(true);
  drag = null;
});
window.addEventListener(
  'keydown',
  e => {
    if (e.key === 'Escape' && dnd) {
      e.preventDefault();
      e.stopPropagation();
      drag = null;
      dndEnd(true);
    }
  },
  true
);
sv.addEventListener('contextmenu', e => {
  e.preventDefault();
  if (lastPT === 'touch' || e.pointerType === 'touch')
    return holdFire(); /* Android: systemowe „przytrzymanie” przychodzi przed naszym licznikiem */
  clearTimeout(hold);
  if (menuOpen || dnd) return;
  if (pick) pickEnd(0);
  drag = null;
  if (editing) endEdit();
  const id = nodeAt(e.target);
  if (id) go(id, true);
  ctxMenu(e.clientX, e.clientY);
});
sv.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse' || drag) return;
  hint(
    nodeAt(e.target)
      ? 'dwuklik – edytuj · PPM – menu · przeciągnij – przenieś'
      : 'przeciągnij – przesuń widok · kółko – zoom · PPM – menu · dwuklik – odznacz'
  );
});
sv.addEventListener('pointerleave', () => {
  if (!editing && !drag) hint('');
});
sv.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    closeMenu();
    const r = sv.getBoundingClientRect(),
      mx = e.clientX - r.left,
      my = e.clientY - r.top,
      nk = Math.max(0.2, Math.min(3, k * (e.deltaY < 0 ? 1.1 : 0.9)));
    tx = mx - ((mx - tx) * nk) / k;
    ty = my - ((my - ty) * nk) / k;
    k = nk;
    apply();
  },
  { passive: false }
);
sv.addEventListener(
  'touchstart',
  e => {
    if (e.touches.length === 2) {
      pd = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      if (dnd) dndEnd(true);
      drag = null;
      clearTimeout(hold);
    }
  },
  { passive: true }
);
sv.addEventListener(
  'touchmove',
  e => {
    if (e.touches.length !== 2 || !pd) return;
    const a = e.touches[0],
      b = e.touches[1],
      d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
      r = sv.getBoundingClientRect(),
      mx = (a.clientX + b.clientX) / 2 - r.left,
      my = (a.clientY + b.clientY) / 2 - r.top,
      nk = Math.max(0.2, Math.min(3, (k * d) / pd));
    tx = mx - ((mx - tx) * nk) / k;
    ty = my - ((my - ty) * nk) / k;
    k = nk;
    pd = d;
    apply();
  },
  { passive: true }
);
sv.addEventListener('touchend', () => {
  pd = 0;
});
/** pobierz plik @param {Blob} b @param {string} n nazwa */
function dl(b, n) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = n;
  a.click();
}
/** zakres `unicode-range` → pary [od, do] @param {string} r np. „U+0000-00FF,U+0131” */
const uniRanges = r =>
  r.split(',').map(p => {
    const [a, b] = p.trim().replace(/^U\+/i, '').split('-');
    return [parseInt(a, 16), parseInt(b || a, 16)];
  });
/**
 * Dołączony krój mapy do osadzenia w eksporcie: reguły `@font-face` z plikiem jako `data:font/woff2;base64,…`,
 * tylko grubość mapy i podzbiory ze znakami z tekstu (obraz SVG w `<img>` – także PNG – nie wczyta pliku z zewnątrz).
 * Krój systemowy albo brak pliku (offline bez pamięci) → '' (eksport z czcionką zapasową).
 * @param {string} text tekst mapy
 */
async function ownFontCSS(text) {
  const fam = has(OWN_FONTS, ST.font) ? OWN_FONTS[ST.font] : '';
  if (!fam) return '';
  const w = fw() === 'bold' ? '700' : '400',
    cps = [...new Set([...text].map(c => /** @type {number} */ (c.codePointAt(0))))];
  /** @type {CSSFontFaceRule[]} */
  const faces = [];
  for (const sh of document.styleSheets) {
    try {
      for (const r of sh.cssRules) if (r instanceof CSSFontFaceRule) faces.push(r);
    } catch (e) {} // arkusz z innej domeny – bez dostępu do reguł
  }
  let css = '';
  for (const r of faces) {
    const st = r.style,
      ur = st.getPropertyValue('unicode-range'),
      u = st.getPropertyValue('src').match(/url\(["']?([^"')]+)["']?\)/);
    if (st.getPropertyValue('font-family').replace(/["']/g, '') !== fam || st.getPropertyValue('font-weight') !== w)
      continue;
    if (!u || (ur && !cps.some(c => uniRanges(ur).some(([a, b]) => c >= a && c <= b)))) continue;
    try {
      const res = await fetch(new URL(u[1], r.parentStyleSheet?.href || location.href));
      if (!res.ok) continue;
      const by = new Uint8Array(await res.arrayBuffer());
      let bin = '';
      for (let i = 0; i < by.length; i += 0x8000) bin += String.fromCharCode(...by.subarray(i, i + 0x8000));
      css += `@font-face{font-family:'${fam}';font-weight:${w};src:url(data:font/woff2;base64,${btoa(bin)}) format('woff2')${ur ? ';unicode-range:' + ur : ''}}`;
    } catch (e) {}
  }
  return css;
}
/** mapa jako dokument SVG (do pobrania i do rysowania PNG) */
async function exportSvg() {
  if (editing) endEdit();
  const keep = fc;
  if (keep) {
    fc = 0; /* eksport zawsze całej mapy (4.5) – na chwilę bez skupienia, w tym samym kroku (przed `await`) */
    render(true);
  }
  let pic;
  try {
    pic = svgBody();
  } finally {
    if (keep) {
      fc = keep;
      render(true);
      settle();
    }
  }
  const font = await ownFontCSS(pic.txt);
  const s = `<svg xmlns="http://www.w3.org/2000/svg" width="${pic.w}" height="${pic.h}" viewBox="${pic.b.x0 - pic.P} ${pic.b.y0 - pic.P} ${pic.w} ${pic.h}"><rect x="${pic.b.x0 - pic.P}" y="${pic.b.y0 - pic.P}" width="${pic.w}" height="${pic.h}" style="fill:${pic.v('--bg')}"/><style>${font}.emo{font-family:'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif;font-weight:normal}rect{fill:${pic.v('--card')};stroke-width:${ST.nb}}text{fill:${pic.v('--fg')};font:${fw()} ${ST.fs}px ${ff().replace(/"/g, "'")};dominant-baseline:central}</style>${pic.inner}</svg>`;
  return { s, w: pic.w, h: pic.h };
}
/** treść obrazu z bieżącego rysunku (bez czcionek) */
function svgBody() {
  settle();
  const b = bounds();
  /* relacje wybrzuszają się poza węzły – obraz obejmuje też ich krzywe (współrzędne mapy, jak `bounds`) */
  for (const r of drawR) {
    const q = r.el.getBBox();
    b.x0 = Math.min(b.x0, q.x);
    b.y0 = Math.min(b.y0, q.y);
    b.x1 = Math.max(b.x1, q.x + q.width);
    b.y1 = Math.max(b.y1, q.y + q.height);
  }
  const v = (/** @type {string} */ p) => getComputedStyle(document.documentElement).getPropertyValue(p).trim(),
    P = 20,
    w = b.x1 - b.x0 + 2 * P,
    h = b.y1 - b.y0 + 2 * P;
  const inner = $('g')
    .innerHTML.replace(/var\(--acc\)/g, v('--acc'))
    .replace(/var\(--fg\)/g, v('--fg')) /* relacje */
    .replace(/var\(--card\)/g, v('--card')) /* ptaszek zadania (4.3) */
    .replace(/<rect class="si"[^>]*>(<\/rect>)?/g, '') /* obwódka zaznaczenia */
    .replace(/<tspan class="lk">[^<]*<\/tspan>/g, '') /* ↗ linku (4.2) – tylko na ekranie */
    .replace(/<g class="pd"[\s\S]*?<\/g>/g, '') /* kółko „+” (bez zagnieżdżonych <g>) */
    .replace(/<mask id="pdm"[\s\S]*?<\/mask>/g, '') /* i jego maska */
    .replace(/ class="n[^"]*"/g, '');
  return { b, P, w, h, v, inner, txt: $('g').textContent || '' };
}
/** czysty Markdown: bez znaczników `<!--…-->` (`\<!--` to zwykły tekst, zasada 0.18); linia z samymi znacznikami znika
 * @param {string} v */
const plainMd = v =>
  v.replace(/^[ \t]*(?:(?<!\\)<!--[\s\S]*?-->[ \t]*)+(?:\n|$)/gm, '').replace(/[ \t]*(?<!\\)<!--[\s\S]*?-->/g, '');
/** eksport .md bez znaczników (decyzja 2026-12-01): styl, układ, zwinięcia, identyfikatory i relacje przepadają;
 * w widoku .md – tekst z pola, także niezatwierdzone zmiany */
function exportMd() {
  dl(new Blob([plainMd(tv ? $('txt').value : serialize(root))], { type: 'text/markdown' }), 'mapa.md');
}
/** eksport mapy @param {string} t svg | png */
async function exportImg(t) {
  const { s, w, h } = await exportSvg();
  if (t === 'png') {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas');
      c.width = w * 2;
      c.height = h * 2;
      const x = c.getContext('2d');
      if (!x) return;
      x.scale(2, 2);
      x.drawImage(im, 0, 0);
      c.toBlob(bl => bl && dl(bl, 'mapa.png'));
    };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  } else dl(new Blob([s], { type: 'image/svg+xml' }), 'mapa.svg');
}
