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
  TB = Math.round(13 * f);
  TG = Math.round(6 * f);
  TP = Math.round(5 * f);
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
/* znaczniki linków (core.js `linkScan`): początek E000–E0FD, koniec E0FF – bez szerokości; ikona ↗ – E0FE */
const LK_MK = /[-]/g;
/** linia bez znaczników linków, ikona jako „↗” @param {string} l */
const unmark = l => l.replace(LK_MK, '').replaceAll(LK_IC, '↗').replace(TG_MK, '');
/* znaczniki tagu (core.js `tagMark`) – każdy ma szerokość odstępu w pigułce `TP` */
const TG_MK = /[]/g;
/** odstęp tekstu tagu od brzegu pigułki w px (z rozmiarem tekstu, przelicza `applyStyle`) */
let TP = 5;
/** szerokość tekstu w px @param {string} s */
const tw = s => {
  let ic = 0,
    tp = 0;
  if (s.includes(TG_S) || s.includes(TG_E)) {
    tp = (s.match(TG_MK) || []).length * TP;
    s = s.replace(TG_MK, '');
  }
  if (/[-]/.test(s)) {
    ic = s.split(LK_IC).length - 1;
    s = s.replace(LK_MK, '').replaceAll(LK_IC, '');
  }
  const wi = (ic ? ic * cv.measureText('↗').width : 0) + tp;
  if (!EMO_RE.test(s)) return cv.measureText(s).width + wi;
  let w = wi;
  for (const [t, e] of segs(s)) w += (e ? cvE : cv).measureText(t).width;
  return w;
};
/** znaczniki linków w linii SVG → tspan: link w kolorze gałęzi i podkreślony (styl inline nadaje `nodeHTML`),
 * ikona ↗ – w czcionce tekstu (U+FE0E), widoczna tylko na zaznaczonym węźle (CSS) @param {string} h */
const linkHTML = h =>
  h
    .replace(/[-]/g, c => `<tspan class="lnk" data-l="${c.charCodeAt(0) - 0xe000}">`)
    .replaceAll(LK_END, '</tspan>')
    .replaceAll(LK_IC, '<tspan class="lk">↗︎</tspan>');
/** linie z linkami: link przecięty zawinięciem domknięty na końcu linii i otwarty na początku następnej
 * @param {string[]} L */
const linkBalance = L => {
  let open = '';
  return L.map(l => {
    let o = open + l;
    for (const c of l) open = c >= '' && c <= '' ? c : c === LK_END ? '' : open;
    return open ? o + LK_END : o;
  });
};
/** linia węzła jako SVG (emoji w osobnych tspan; w pierwszej linii emoji na początku większe – rozmiar inline,
 * żeby działał też w eksporcie) @param {string} l @param {boolean} [first] */
const lineHTML = (l, first) => (l.includes(TG_S) ? tagHTML(lineHTML0(l, first)) : lineHTML0(l, first));
/** znaczniki tagów w linii SVG → tspan `.tag` przesunięty o `TP` od brzegu pigułki; tekst za tagiem w tspan
 * przesuniętym o `TP` (domknięty na końcu linii; tło pigułki rysuje `tagRects`) @param {string} h */
const tagHTML = h => {
  let k = 0;
  return (
    h.replaceAll(TG_S, `<tspan class="tag" dx="${TP}">`).replaceAll(TG_E, () => {
      k++;
      return `</tspan><tspan dx="${TP}">`;
    }) + '</tspan>'.repeat(k)
  );
};
/** linie z tagami: tag przecięty zawinięciem (bardzo długie słowo) domknięty na końcu linii i otwarty w następnej
 * @param {string[]} L */
const tagBalance = L => {
  let open = false;
  return L.map(l => {
    const o = (open ? TG_S : '') + l;
    for (const c of l) open = c === TG_S ? true : c === TG_E ? false : open;
    return open ? o + TG_E : o;
  });
};
/** tło pigułek tagów w liniach węzła: jasne w kolorze gałęzi (przy pełnym wypełnieniu białe), styl inline – eksport
 * @param {MapNode} n @param {number} top @param {number} ex @param {number} tx początek tekstu @param {string} cl */
function tagRects(n, top, ex, tx, cl) {
  let out = '';
  const h = Math.round(ST.fs * 1.35),
    st =
      ST.fill === 'solid'
        ? 'fill:#fff;fill-opacity:.3;stroke:none'
        : `fill:${cl};fill-opacity:${ST.fill === 'tint' ? 0.22 : 0.16};stroke:none`;
  n.lines.forEach((l, i) => {
    const m = i ? tw : twFirst,
      cy = top + (i ? ex : ex / 2) + (i + 0.5) * LH;
    for (let a = l.indexOf(TG_S); a >= 0; a = l.indexOf(TG_S, a + 1)) {
      const b = l.indexOf(TG_E, a),
        x = tx + m(l.slice(0, a)),
        w = tw(l.slice(a, b < 0 ? l.length : b + 1));
      out += `<rect class="tgp" x="${x}" y="${cy - h / 2}" width="${w}" height="${h}" rx="${h / 2}" style="${st}"/>`;
    }
  });
  return out;
}
/** linia węzła jako SVG bez tagów @param {string} l @param {boolean} [first] */
const lineHTML0 = (l, first) => {
  const h = lineSegs(l, first);
  return /[-]/.test(l) ? linkHTML(h) : h;
};
/** @param {string} l @param {boolean} [first] */
const lineSegs = (l, first) =>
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
 * @param {string} s @param {number} [max] szerokość (węższa przy polu zadania) @returns {string[]} */
function wrap(s, max = MAXT) {
  if (!s.includes('\n')) return wrap1(s, true, max);
  let first = true;
  return s.split('\n').flatMap(p => {
    if (!p.trim()) return [];
    const L = wrap1(p, first, max);
    first = false;
    return L;
  });
}
/** zawijanie jednej linii do szerokości `max`; `first` – pierwsza linia węzła (większe emoji na początku)
 * @param {string} s @param {boolean} [first] @param {number} [max] @returns {string[]} */
function wrap1(s, first, max = MAXT) {
  const out = [];
  let line = '';
  /** @param {string} t */
  const m = t => (first && !out.length ? twFirst(t) : tw(t));
  for (let word of s.split(/\s+/).filter(Boolean)) {
    const t = line ? line + ' ' + word : word;
    if (m(t) <= max) {
      line = t;
      continue;
    }
    if (line) out.push(line);
    /* zbyt długie słowo dzielone po grafemach – nigdy w środku emoji */
    if (m(word) > max) {
      let g = graphemes(word),
        cur = '';
      for (const ch of g) {
        if (cur && m(cur + ch) > max) {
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
/** pole zadania (4.3): bok kwadratu `TB` i odstęp do tekstu `TG` w px (z rozmiarem tekstu, przelicza `applyStyle`) */
let TB = 13,
  TG = 6;
/** wcięcie tekstu przez pole zadania (0 – zwykły węzeł) @param {MapNode} n */
const taskIn = n => (n.task === undefined ? 0 : TB + TG);
/** licznik zadań (4.3): id węzła → „zrobione/wszystkie” w całej gałęzi (bez niego samego); tylko węzły z zadaniami w gałęzi */
let TCNT = new Map();
/** przelicza `TCNT` jednym przejściem drzewa (przed każdym układem) */
function taskCount() {
  TCNT = new Map();
  /** @param {MapNode} n @returns {[number, number]} zrobione i wszystkie zadania w gałęzi razem z `n` */
  const w = n => {
    let d = 0,
      t = 0;
    for (const c of n.children) {
      const [cd, ct] = w(c);
      d += cd;
      t += ct;
    }
    if (t && !n.top) TCNT.set(n.id, d + '/' + t);
    return n.task === undefined ? [d, t] : [d + n.task, t + 1];
  };
  w(root);
}
/** licznik mniejszy od tekstu (CSS / styl inline w `nodeHTML`) */
const CNT_FS = 0.8;
/** @type {Map<string, {L: string[], w: number, h: number}>} pamięć pomiaru tekstu */
const wc = new Map();
/** rozmiar węzła i jego linie (z pamięci `wc`) @param {MapNode} n */
function fit(n) {
  if (n.ph) {
    n.lines = [];
    return n;
  }
  /* ikona notatki (4.1) na końcu tekstu, przed „…” zwiniętej gałęzi; `nodeHTML` robi z niej przycisk */
  /* linki (4.2): tekst wyświetlany ze znacznikami, ↗ za tekstem – miejsce zawsze, widać ją na zaznaczonym węźle */
  const lk = n.text.includes('](') || n.text.includes('://') ? linkScan(n.text) : null,
    t = tagMark(lk ? lk.s : n.text) + (lk?.L.length ? ' ' + LK_IC : '');
  const s = t + (hasNote(n) ? ' ' + NOTE_IC : '') + (n.collapsed && n.children.length ? ' …' : '');
  /* zadanie (4.3): pole przed tekstem – cały tekst wcięty o `ti`, w pamięci pomiaru osobny klucz */
  /* licznik „2/3” za ostatnią linią (poza tekstem – nie zawija się, nie trafia do szukania) */
  const ti = taskIn(n),
    cs = TCNT.get(n.id) || '',
    key = (ti ? '\u0001' : '') + s + (cs ? '\u0002' + cs : '');
  let r = wc.get(key);
  if (!r) {
    let L = lk?.L.length ? linkBalance(wrap(s, MAXT - ti)) : wrap(s, MAXT - ti);
    if (s.includes(TG_S)) L = tagBalance(L);
    const wl = L.map((l, i) => (i ? tw(l) : twFirst(l)));
    if (cs) wl[wl.length - 1] += tw(' ' + cs) * CNT_FS;
    r = {
      L,
      w: Math.max(44, Math.ceil(Math.max(...wl)) + 2 * PX + ti),
      h: Math.max(H, L.length * LH + emoExtra(L) + PY),
    };
    if (wc.size > 5000) wc.clear();
    wc.set(key, r);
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
/** układ „dół”; zwraca rzeczywistą szerokość gałęzi (z miejscem na jedyne dziecko pod środkiem rodzica)
 * @param {MapNode} n @param {number} l lewa krawędź @param {number} d poziom @returns {number} */
function layD(n, l, d) {
  n.s = 0;
  n.w = W(n);
  const ch = n.collapsed ? [] : n.children,
    gap = ST.gapY + 6;
  n.y = RT[d] + RH[d] / 2;
  let x = l;
  for (const c of ch) x += layD(c, x, d + 1) + gap;
  const kw = ch.length ? x - gap - l : 0;
  if (ch.length === 1) {
    /* jedyne dziecko dokładnie pod środkiem rodzica (linia bez schodka); gdy rodzic wystaje w lewo poza
       gałąź, gałąź dziecka przesuwa się w całości w prawo – szerokość liczona po przesunięciu, więc
       sąsiedzi się odsuną (dawniej szerokość z góry i przy braku miejsca dziecko zostawało obok osi) */
    const f = ch[0],
      c = f.x + f.w / 2,
      s = Math.max(0, l - (c - n.w / 2));
    if (s) shXY(f, s, 0);
    n.x = c + s - n.w / 2;
    return Math.max(kw + s, n.x + n.w - l);
  }
  const w = Math.max(n.w, kw);
  /* nad skrajnymi dziećmi (jak w układach poziomych), nie nad środkiem całej gałęzi – przy głębokiej
     gałęzi tamto dawało poziome linie przez pół mapy; w granicach własnej gałęzi, żeby nie wejść na sąsiada */
  const f = ch[0],
    z = ch[ch.length - 1],
    c = ch.length ? (f.x + z.x + z.w) / 2 : l + w / 2;
  n.x = Math.min(Math.max(c - n.w / 2, l), l + w - n.w);
  return w;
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
  taskCount();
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
