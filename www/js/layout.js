/* Układ mapy: pomiar i zawijanie tekstu, układy right/left/both/down, wiele korzeni. */
/* ---- układ + render ---- */
let H = 30,
  GAP = 10,
  COL = DEF.colors.slice(),
  PX = 11,
  PY = 12;
/* zawijanie: maks. szerokość tekstu MAXT px, wysokość linii LH; pomiar przez canvas */
let LH = 18,
  MAXT = 220;
/** kontekst 2D do pomiaru tekstu (zawsze dostępny w przeglądarkach) */
function ctx2d() {
  const c = document.createElement('canvas').getContext('2d');
  if (!c) throw new Error('Brak obsługi canvas 2D');
  return c;
}
const cv = ctx2d();
cv.font = '14px system-ui,sans-serif';
/* przelicz stałe układu ze stylu (domyślnie: tekst 14 px → węzeł 30 px, linia 18 px, margines 11 px) */
function applyStyle() {
  if (!stDirty) return;
  stDirty = false;
  const f = ST.fs / 14;
  H = Math.round(30 * f);
  LH = Math.round(18 * f);
  PX = Math.round(11 * f);
  PY = Math.round(12 * f);
  MAXT = ST.maxw;
  GAP = ST.gapY;
  COL = ST.colors;
  cv.font = fw() + ' ' + ST.fs + 'px ' + ff();
  cvE.font = ST.fs + 'px ' + EMOJI_FONTS;
  cvL.font = ST.fs * EMO_BIG + 'px ' + EMOJI_FONTS;
  wc.clear();
  const g = $('g');
  g.style.setProperty('--nb', String(ST.nb));
  g.style.setProperty('--fs', ST.fs + 'px');
  g.style.setProperty('--ff', ff());
  g.style.setProperty('--fw', fw());
  loadOwnFont();
}
/* dołączony krój: canvas mierzy czcionką zapasową, dopóki plik się nie wczyta – mapa rysuje się od razu,
   a po wczytaniu układ liczy się od nowa (pomiar + przerysowanie); każdy krój i grubość tylko raz */
/** @type {Set<string>} „rodzina|grubość” wczytane albo w trakcie wczytywania */
const ownLoaded = new Set();
/* próbka z obu podzbiorów (latin i latin-ext), żeby wczytały się oba pliki kroju */
const OWN_SAMPLE = 'Aaąćęłńóśźż';
function loadOwnFont() {
  const fam = has(OWN_FONTS, ST.font) ? OWN_FONTS[ST.font] : '',
    w = fw(),
    key = fam + '|' + w;
  if (!fam || ownLoaded.has(key) || !document.fonts) return;
  ownLoaded.add(key);
  const retry = () => ownLoaded.delete(key);
  document.fonts.load(`${w} 16px '${fam}'`, OWN_SAMPLE).then(f => {
    if (!f.length) return retry();
    if (has(OWN_FONTS, ST.font) && OWN_FONTS[ST.font] === fam && fw() === w) {
      stDirty = true;
      render(true);
    }
  }, retry);
}
/* emoji mierzone i rysowane kolorową czcionką emoji (czcionka tekstu bywa z czarno-białymi wersjami, np. DejaVu) */
const EMO_RE =
  /(\p{Regional_Indicator}{2}|[#*0-9]️?⃣|\p{Extended_Pictographic}(?:️|\p{Emoji_Modifier}|‍\p{Extended_Pictographic}️?)*)/u;
const cvE = ctx2d();
/* emoji na początku węzła (z okienka emoji) – większe od tekstu; tylko w pierwszej linii */
const EMO_BIG = 1.2;
const EMO_LEAD = new RegExp('^' + EMO_RE.source, 'u');
const cvL = ctx2d();
/** emoji na początku tekstu albo '' @param {string} s */
const leadEmo = s => s.match(EMO_LEAD)?.[0] || '';
/** szerokość pierwszej linii węzła (większe emoji na początku) @param {string} s */
const twFirst = s => {
  const e = leadEmo(s);
  return e ? tw(s) - cvE.measureText(e).width + cvL.measureText(e).width : tw(s);
};
/** dodatkowa wysokość pierwszej linii z większym emoji (tylko przy kilku liniach – jedna mieści się w H)
 * @param {string[]} L */
const emoExtra = L => (L.length > 1 && leadEmo(L[0]) ? Math.ceil(LH * (EMO_BIG - 1)) : 0);
/** tekst → odcinki [tekst, czyEmoji] @type {(s: string) => [string, boolean][]} */
const segs = s =>
  s
    .split(EMO_RE)
    .map((t, i) => /** @type {[string, boolean]} */ ([t, i % 2 === 1]))
    .filter(x => x[0]); /* [tekst, czy emoji] */
/** szerokość tekstu w px @param {string} s */
const tw = s => {
  if (!EMO_RE.test(s)) return cv.measureText(s).width;
  let w = 0;
  for (const [t, e] of segs(s)) w += (e ? cvE : cv).measureText(t).width;
  return w;
};
/** linia węzła jako SVG (emoji w osobnych tspan; w pierwszej linii emoji na początku większe – rozmiar inline,
 * żeby działał też w eksporcie) @param {string} l @param {boolean} [first] */
const lineHTML = (l, first) =>
  segs(l)
    .map(([t, e], i) =>
      !e
        ? esc(t)
        : first && i === 0
          ? `<tspan class="emo lead" style="font-size:${EMO_BIG}em">${t}</tspan>`
          : `<tspan class="emo">${t}</tspan>`
    )
    .join('');
/** @type {(w: string) => string[]} */
const graphemes = w =>
  window.Intl && Intl.Segmenter
    ? [...new Intl.Segmenter('pl', { granularity: 'grapheme' }).segment(w)].map(x => x.segment)
    : Array.from(w);
/** linie tekstu węzła: najpierw złamania z tekstu (Ctrl+Enter), potem zawijanie każdej do szerokości MAXT
 * @param {string} s @returns {string[]} */
function wrap(s) {
  if (!s.includes('\n')) return wrap1(s, true);
  let first = true;
  return s.split('\n').flatMap(p => {
    if (!p.trim()) return [];
    const L = wrap1(p, first);
    first = false;
    return L;
  });
}
/** zawijanie jednej linii do szerokości MAXT; `first` – pierwsza linia węzła (większe emoji na początku)
 * @param {string} s @param {boolean} [first] @returns {string[]} */
function wrap1(s, first) {
  const out = [];
  let line = '';
  /** @param {string} t */
  const m = t => (first && !out.length ? twFirst(t) : tw(t));
  for (let word of s.split(/\s+/).filter(Boolean)) {
    const t = line ? line + ' ' + word : word;
    if (m(t) <= MAXT) {
      line = t;
      continue;
    }
    if (line) out.push(line);
    /* zbyt długie słowo dzielone po grafemach – nigdy w środku emoji */
    if (m(word) > MAXT) {
      let g = graphemes(word),
        cur = '';
      for (const ch of g) {
        if (cur && m(cur + ch) > MAXT) {
          out.push(cur);
          cur = '';
        }
        cur += ch;
      }
      word = cur;
    }
    line = word;
  }
  if (line || !out.length) out.push(line);
  return out;
}
/** @type {Map<string, {L: string[], w: number, h: number}>} pamięć pomiaru tekstu */
const wc = new Map();
/** rozmiar węzła i jego linie (z pamięci `wc`) @param {MapNode} n */
function fit(n) {
  if (n.ph) {
    n.lines = [];
    return n;
  }
  const s = n.text + (n.collapsed && n.children.length ? ' …' : '');
  let r = wc.get(s);
  if (!r) {
    const L = wrap(s);
    const wl = L.map((l, i) => (i ? tw(l) : twFirst(l)));
    r = { L, w: Math.max(44, Math.ceil(Math.max(...wl)) + 2 * PX), h: Math.max(H, L.length * LH + emoExtra(L) + PY) };
    if (wc.size > 5000) wc.clear();
    wc.set(s, r);
  }
  n.lines = r.L;
  n.w = r.w;
  n.h = r.h;
  return r;
}
/** @param {MapNode} n */
function W(n) {
  return fit(n).w;
}
/** przesuń gałąź w pionie @param {MapNode} n @param {number} d */
function shY(n, d) {
  n.y += d;
  if (!n.collapsed) n.children.forEach(c => shY(c, d));
}
/** układ poziomy gałęzi; zwraca jej wysokość @param {MapNode} n @param {number} x @param {number} y @param {number} s strona @returns {number} */
function layN(n, x, y, s) {
  n.x = x;
  n.s = s;
  n.w = W(n);
  const ch = n.collapsed ? [] : n.children;
  if (!ch.length) {
    n.y = y + n.h / 2;
    return n.h;
  }
  let t = grp(ch, x, n.w, y, s);
  if (t < n.h) {
    ch.forEach(c => shY(c, (n.h - t) / 2));
    t = n.h;
  }
  n.y = (ch[0].y + ch[ch.length - 1].y) / 2;
  return t;
}
/** układ rodzeństwa @param {MapNode[]} list @param {number} px @param {number} pw @param {number} y @param {number} s */
function grp(list, px, pw, y, s) {
  let t = 0;
  for (const c of list) {
    const w = W(c),
      x = s > 0 ? px + pw + ST.gapX : px - ST.gapX - w;
    t += layN(c, x, y + t, s) + GAP;
  }
  return t - GAP;
}
/** szerokość gałęzi w układzie „dół” @param {MapNode} n @returns {number} */
function sw(n) {
  n.w = W(n);
  const ch = n.collapsed ? [] : n.children;
  return Math.max(n.w, ch.reduce((a, c) => a + sw(c), 0) + Math.max(0, ch.length - 1) * (ST.gapY + 6));
}
/** @type {number[]} */
let RT = [];
/** @type {number[]} */
let RH = []; /* układ w dół: górna krawędź i wysokość każdego rzędu (poziomu) */
/** wysokości rzędów w układzie „dół” @param {MapNode} n @param {number} d @param {number[]} a @returns {number[]} */
function rows(n, d, a) {
  W(n);
  a[d] = Math.max(a[d] || 0, n.h);
  if (!n.collapsed) n.children.forEach(c => rows(c, d + 1, a));
  return a;
}
/** układ „dół” @param {MapNode} n @param {number} l lewa krawędź @param {number} d poziom */
function layD(n, l, d) {
  n.s = 0;
  const w = sw(n),
    ch = n.collapsed ? [] : n.children;
  n.y = RT[d] + RH[d] / 2;
  let x = l;
  for (const c of ch) {
    layD(c, x, d + 1);
    x += sw(c) + ST.gapY + 6;
  }
  /* nad skrajnymi dziećmi (jak w układach poziomych), nie nad środkiem całej gałęzi – przy głębokiej
     gałęzi tamto dawało poziome linie przez pół mapy; w granicach własnej gałęzi, żeby nie wejść na sąsiada */
  const f = ch[0],
    z = ch[ch.length - 1],
    c = ch.length ? (f.x + z.x + z.w) / 2 : l + w / 2;
  n.x = Math.min(Math.max(c - n.w / 2, l), l + w - n.w);
  if (ch.length === 1 && Math.abs(n.x + n.w / 2 - c) > 0.01) onlyUnder(n, f, l, w, c);
}
/** jedyne dziecko dokładnie pod środkiem rodzica (łamana linia bez schodka): przesuwa rodzica i gałąź dziecka
 * w całości, nie wychodząc poza szerokość gałęzi rodzica [l, l+w] – inaczej zostaje jak było
 * @param {MapNode} n @param {MapNode} f jedyne dziecko @param {number} l @param {number} w @param {number} c środek dziecka */
function onlyUnder(n, f, l, w, c) {
  const fw = sw(f);
  /* gałąź dziecka zaczyna się w l (layD); przesunięcie d: l+d ∈ [l, l+w-fw], rodzic x = c+d-n.w/2 ∈ [l, l+w-n.w] */
  const lo = Math.max(0, l - c + n.w / 2),
    hi = Math.min(w - fw, l + w - c - n.w / 2);
  if (lo > hi + 0.01) return;
  const d = Math.min(Math.max(0, lo), hi);
  if (d) shXY(f, d, 0);
  n.x = c + d - n.w / 2;
}
/** układ jednego drzewa (korzeń w x=0) @param {MapNode} r */
function layTree(r) {
  r.w = W(r);
  r.s = 1;
  r.x = 0;
  const ch = r.collapsed ? [] : r.children;
  if (dir === 'down') {
    RH = rows(r, 0, []);
    RT = [];
    RH.reduce((y, h, i) => ((RT[i] = y), y + h + ST.gapX - 4), 0);
    return layD(r, 0, 0);
  }
  let R = ch;
  /** @type {MapNode[]} lewa strona (układy left/both) */
  let L = [];
  if (dir === 'left') {
    R = [];
    L = ch;
  } else if (dir === 'both') {
    const m = Math.ceil(ch.length / 2);
    R = ch.slice(0, m);
    L = ch.slice(m);
  }
  if (R.length) grp(R, 0, r.w, 0, 1);
  if (L.length) grp(L, 0, r.w, 0, -1);
  /* korzeń w połowie między skrajnymi dziećmi, jak każdy węzeł (layN); środek całej wysokości
     odsuwał go daleko od dzieci przy głębokiej gałęzi */
  /** @param {MapNode[]} a */
  const mid = a => (a[0].y + a[a.length - 1].y) / 2;
  r.y = R.length ? mid(R) : L.length ? mid(L) : H / 2;
  if (R.length && L.length) {
    const d = r.y - mid(L);
    L.forEach(c => shY(c, d));
  }
}
/** @param {MapNode} n @param {number} dx @param {number} dy */
function shXY(n, dx, dy) {
  n.x += dx;
  n.y += dy;
  if (!n.collapsed) n.children.forEach(c => shXY(c, dx, dy));
}
function lay() {
  applyStyle();
  let off = 0;
  for (const r of root.children) {
    layTree(r);
    const b = bounds(vis(r));
    if (dir === 'down') {
      shXY(r, off - b.x0, 0);
      off += b.x1 - b.x0 + ST.gapTree + 20;
    } else {
      shXY(r, 0, off - b.y0);
      off += b.y1 - b.y0 + ST.gapTree;
    }
  }
}
