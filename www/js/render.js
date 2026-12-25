/* Rysowanie SVG i animacja (sprężyny, „duchy” zwijanych węzłów), widok, dopasowanie. */
/* ---- animacja: pozycja wyświetlana (sprężyna) dąży do pozycji z układu ---- */
/** @type {Map<number, Pos>} pozycje wyświetlane węzłów */
const pos = new Map();
const RM = matchMedia('(prefers-reduced-motion: reduce)');
/** @type {DrawNode[]} */
let drawN = [];
/** @type {DrawEdge[]} */
let drawE = [];
/** @type {DrawEdge[]} relacje (7.2): `p` – źródło, `c` – cel */
let drawR = [];
let raf = 0;
let lastT = 0;
/** @type {DragState | null} */
let dnd = null;
/** @type {Map<number, number>} rodzic każdego węzła z poprzedniej klatki (dla duchów) */
let lastPar = new Map();
/** @type {Ghost[]} */
let ghosts = [];
/** pozycja wyświetlana węzła (tworzona przy pierwszym użyciu) @param {MapNode} n @returns {Pos} */
function P(n) {
  let p = pos.get(n.id);
  if (!p) {
    p = { x: n.x, y: n.y, vx: 0, vy: 0 };
    pos.set(n.id, p);
  }
  return p;
}
/* krzywa między pozycjami wyświetlanymi; strona liczona z położenia, więc gałąź „rozciąga się” za przeciąganym węzłem */
/** ścieżka SVG krawędzi rodzic → dziecko @param {MapNode} p @param {MapNode} c */
function edgeD(p, c) {
  const a = P(p),
    b = P(c),
    es = ST.edgeStyle;
  if (dir === 'down') {
    const x1 = a.x + p.w / 2,
      y1 = a.y + p.h / 2,
      x2 = b.x + c.w / 2,
      y2 = b.y - c.h / 2,
      m = Math.max(22, Math.abs(y2 - y1) / 2);
    if (es === 'straight') return `M${x1} ${y1}L${x2} ${y2}`;
    if (es === 'elbow') return `M${x1} ${y1}V${y1 + (y2 - y1) / 2}H${x2}V${y2}`;
    return `M${x1} ${y1}C${x1} ${y1 + m} ${x2} ${y2 - m} ${x2} ${y2}`;
  }
  const s = b.x + c.w / 2 >= a.x + p.w / 2 ? 1 : -1,
    x1 = s > 0 ? a.x + p.w : a.x,
    x2 = s > 0 ? b.x : b.x + c.w,
    m = Math.max(25, Math.abs(x2 - x1) / 2);
  if (es === 'straight') return `M${x1} ${a.y}L${x2} ${b.y}`;
  if (es === 'elbow') return `M${x1} ${a.y}H${x1 + (x2 - x1) / 2}V${b.y}H${x2}`;
  return `M${x1} ${a.y}C${x1 + m * s} ${a.y} ${x2 - m * s} ${b.y} ${x2} ${b.y}`;
}
/**
 * Relacja (7.2): zakrzywiona przerywana linia od brzegu źródła do brzegu celu, wybrzuszona w bok (Bézier; gdy przecina
 * inny węzeł – wygina się mocniej obok niego, zob. `relHits`), z pozycji wyświetlanych – jedzie razem z animacją. Koniec z grotem cofnięty o długość grotu: kreska
 * kończy się u jego podstawy, czubek dochodzi do brzegu węzła (półprzezroczysty grot nie pokazuje linii pod sobą).
 * @param {MapNode} a źródło @param {MapNode} b cel @param {boolean} [bi] grot także na początku
 */
function relD(a, b, bi = false) {
  const p = P(a),
    q = P(b),
    ax = p.x + a.w / 2,
    bx = q.x + b.w / 2,
    L = Math.hypot(bx - ax, q.y - p.y) || 1,
    ux = (bx - ax) / L,
    uy = (q.y - p.y) / L;
  /** punkt tuż za brzegiem prostokąta węzła w kierunku (vx, vy)
   * @type {(n: MapNode, cx: number, cy: number, vx: number, vy: number) => [number, number]} */
  const edge = (n, cx, cy, vx, vy) => {
    const t = Math.min(vx ? n.w / 2 / Math.abs(vx) : 1e9, vy ? n.h / 2 / Math.abs(vy) : 1e9) + 3;
    return [cx + vx * t, cy + vy * t];
  };
  let [x1, y1] = edge(a, ax, p.y, ux, uy),
    [x2, y2] = edge(b, bx, q.y, -ux, -uy);
  const o = Math.min(70, L * 0.22),
    dx = (x2 - x1) / 3,
    dy = (y2 - y1) / 3;
  let c1x = x1 + dx - uy * o,
    c1y = y1 + dy + ux * o,
    c2x = x2 - dx - uy * o,
    c2y = y2 - dy + ux * o;
  /* omijanie (decyzja 2026-12-08): gdy krzywa przecina inny węzeł, większe wygięcie w bok – najpierw w stronę,
     po której jest mniej węzłów; układ mapy się nie zmienia */
  const obs = relObstacles(a, b, ax, p.y, bx, q.y);
  /* nic nie pomaga – zostaje wariant z najmniejszą liczbą przeciętych węzłów (przy remisie zwykły łuk) */
  let best = obs.length ? relHits(obs, x1, y1, c1x, c1y, c2x, c2y, x2, y2) : 0;
  if (best) {
    let side = 0;
    for (const r of obs) side += Math.sign((r.x + r.w / 2 - ax) * -uy + (r.y + r.h / 2 - p.y) * ux);
    const s0 = side > 0 ? -1 : 1;
    /* łuk odchodzi o ok. 3/4 przesunięcia – najwyżej ok. 0,6 długości połączenia (min. 45 px), inaczej krótkie
       połączenie odlatywało za korzeń, poza ekran (prototyp 2026-12-08); wtedy lepiej przejść pod węzłem */
    const maxOff = Math.max(60, L * 0.8);
    for (const off of REL_BENDS) {
      if (off > maxOff) break;
      for (const s of [s0, -s0]) {
        const k = off * s,
          d1x = ax + (bx - ax) / 3 - uy * k,
          d1y = p.y + (q.y - p.y) / 3 + ux * k,
          d2x = bx - (bx - ax) / 3 - uy * k,
          d2y = q.y - (q.y - p.y) / 3 + ux * k,
          e1 = relEdge(a, ax, p.y, d1x, d1y),
          e2 = relEdge(b, bx, q.y, d2x, d2y),
          h = relHits(obs, e1[0], e1[1], d1x, d1y, d2x, d2y, e2[0], e2[1], best);
        if (h < best) {
          best = h;
          [x1, y1] = e1;
          [x2, y2] = e2;
          [c1x, c1y, c2x, c2y] = [d1x, d1y, d2x, d2y];
        }
        if (!h) break;
      }
      if (!best) break;
    }
  }
  /** punkt (x, y) cofnięty o długość grotu w stronę punktu kontrolnego (cx, cy) – wzdłuż stycznej końca
   * @type {(x: number, y: number, cx: number, cy: number) => [number, number]} */
  const back = (x, y, cx, cy) => {
    const d = Math.hypot(cx - x, cy - y),
      t = Math.min(REL_HEAD, d / 2) / (d || 1);
    return [x + (cx - x) * t, y + (cy - y) * t];
  };
  const [ex, ey] = back(x2, y2, c2x, c2y),
    [sx, sy] = bi ? back(x1, y1, c1x, c1y) : [x1, y1];
  return `M${sx} ${sy}C${c1x} ${c1y} ${c2x} ${c2y} ${ex} ${ey}`;
}
/* omijanie węzłów przez relację: przesunięcia punktów kontrolnych w bok (px mapy), od najmniejszego; łuk odchodzi
   od cięciwy o ok. 3/4 przesunięcia */
const REL_BENDS = [30, 50, 75, 105, 140, 185, 240, 310];
const REL_PAD = 4; /* odstęp linii od cudzego węzła */
/**
 * Prostokąty (z marginesem) widocznych węzłów poza końcami relacji, w zasięgu największego łuku – z pozycji wyświetlanych.
 * @param {MapNode} a @param {MapNode} b @param {number} ax @param {number} ay @param {number} bx @param {number} by
 * @returns {{x: number, y: number, w: number, h: number}[]}
 */
function relObstacles(a, b, ax, ay, bx, by) {
  const m = REL_BENDS[REL_BENDS.length - 1] * 0.75 + REL_PAD,
    lx = Math.min(ax, bx) - m,
    rx = Math.max(ax, bx) + m,
    ty = Math.min(ay, by) - m,
    by2 = Math.max(ay, by) + m,
    out = [];
  for (const d of drawN) {
    const n = d.n;
    if (d.ghost || n === a || n === b) continue;
    const p = P(n),
      r = { x: p.x - REL_PAD, y: p.y - n.h / 2 - REL_PAD, w: n.w + 2 * REL_PAD, h: n.h + 2 * REL_PAD };
    if (r.x < rx && r.x + r.w > lx && r.y < by2 && r.y + r.h > ty) out.push(r);
  }
  return out;
}
/** punkt tuż za brzegiem węzła (środek cx, cy) w stronę punktu (tx, ty)
 * @param {MapNode} n @param {number} cx @param {number} cy @param {number} tx @param {number} ty @returns {[number, number]} */
function relEdge(n, cx, cy, tx, ty) {
  const L = Math.hypot(tx - cx, ty - cy) || 1,
    vx = (tx - cx) / L,
    vy = (ty - cy) / L,
    t = Math.min(vx ? n.w / 2 / Math.abs(vx) : 1e9, vy ? n.h / 2 / Math.abs(vy) : 1e9) + 3;
  return [cx + vx * t, cy + vy * t];
}
/**
 * Ile prostokątów przecina krzywa Béziera (x0,y0)–(x3,y3) z punktami kontrolnymi (x1,y1), (x2,y2) – łamana z 20 odcinków.
 * @param {{x: number, y: number, w: number, h: number}[]} rs
 * @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1
 * @param {number} x2 @param {number} y2 @param {number} x3 @param {number} y3
 * @param {number} [limit] wystarczy wiedzieć, czy przecina co najmniej tyle (szybciej)
 */
function relHits(rs, x0, y0, x1, y1, x2, y2, x3, y3, limit = Infinity) {
  const N = REL_SEG,
    pt = REL_PT;
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      u = 1 - t;
    pt[2 * i] = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
    pt[2 * i + 1] = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
  }
  /* krzywa leży w otoczce punktów kontrolnych – prostokąt poza nią odpada od razu */
  const lx = Math.min(x0, x1, x2, x3),
    rx = Math.max(x0, x1, x2, x3),
    ty = Math.min(y0, y1, y2, y3),
    by = Math.max(y0, y1, y2, y3);
  let hits = 0;
  for (const r of rs) {
    if (r.x > rx || r.x + r.w < lx || r.y > by || r.y + r.h < ty) continue;
    for (let i = 0; i < N; i++) {
      const ax = pt[2 * i],
        ay = pt[2 * i + 1],
        bx = pt[2 * i + 2],
        by2 = pt[2 * i + 3];
      if (Math.max(ax, bx) < r.x || Math.min(ax, bx) > r.x + r.w) continue;
      if (Math.max(ay, by2) < r.y || Math.min(ay, by2) > r.y + r.h) continue;
      if (segRect(ax, ay, bx, by2, r)) {
        if (++hits >= limit) return hits;
        break;
      }
    }
  }
  return hits;
}
const REL_SEG = 20; /* odcinki łamanej przybliżającej krzywą */
const REL_PT = new Float64Array(2 * REL_SEG + 2);
/** czy odcinek (x0,y0)–(x1,y1) przecina prostokąt (przycinanie Lianga–Barsky’ego)
 * @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 @param {{x: number, y: number, w: number, h: number}} r */
function segRect(x0, y0, x1, y1, r) {
  const dx = x1 - x0,
    dy = y1 - y0;
  let t0 = 0,
    t1 = 1;
  /** @param {number} pp @param {number} qq */
  const clip = (pp, qq) => {
    if (!pp) return qq >= 0;
    const t = qq / pp;
    if (pp < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    return t0 <= t1;
  };
  return clip(-dx, x0 - r.x) && clip(dx, r.x + r.w - x0) && clip(-dy, y0 - r.y) && clip(dy, r.y + r.h - y0);
}
/* relacje pod węzłami (2026-12-01: węzeł przykrywa linię), w neutralnym kolorze tekstu (eksport podmienia `var(--fg)`);
   grot – znacznik SVG, `auto-start-reverse` – ten sam grot na początku relacji w dwie strony; zaczepiony podstawą
   (`refX="0"`) na końcu linii, w pikselach mapy (`userSpaceOnUse`), więc `relD` wie, o ile skrócić linię */
const REL_HEAD = 11.2; /* długość grotu (px mapy) = markerWidth */
const REL_DEFS =
  `<defs><marker id="relA" viewBox="0 0 10 10" refX="0" refY="5" markerUnits="userSpaceOnUse" markerWidth="${REL_HEAD}" markerHeight="${REL_HEAD}" orient="auto-start-reverse">` +
  '<path d="M0 1L10 5L0 9z" fill="var(--fg)" fill-opacity=".9"/></marker></defs>';
/** ostatnie 📝 w liniach węzła to ikona notatki (`fit` dokleja ją na końcu): klasa `nt` – do stuknięcia i testów
 * @param {string} ts linie węzła jako SVG */
const noteMark = ts => {
  const at = ts.lastIndexOf('>' + NOTE_IC + '</tspan>'),
    open = ts.lastIndexOf('<tspan class="emo', at);
  return at < 0 || open < 0 ? ts : ts.slice(0, open) + '<tspan class="nt emo' + ts.slice(open + 17);
};
/** czy punkt w prostokącie (z zapasem `pad` px) @param {DOMRect} r @param {number} x @param {number} y @param {number} pad */
const inRect = (r, x, y, pad) => x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
/** czy punkt ekranu trafia w ↗ linku węzła `id` (4.2) @param {number} id @param {number} x @param {number} y @param {number} pad */
const linkIcHit = (id, x, y, pad) => {
  const e = document.querySelector(`#g .n[data-id="${id}"] .lk`);
  return !!e && inRect(e.getBoundingClientRect(), x, y, pad);
};
/** numer linku pod punktem ekranu w węźle `id` albo −1 @param {number} id @param {number} x @param {number} y */
const linkAt = (id, x, y) => {
  for (const e of document.querySelectorAll(`#g .n[data-id="${id}"] .lnk`))
    if (inRect(e.getBoundingClientRect(), x, y, 2)) return Number(/** @type {SVGElement} */ (e).dataset.l);
  return -1;
};
/** tag (małymi, bez `#`) pigułki pod punktem ekranu w węźle `id` albo '' (4.4); pigułki i ich tspan w tej samej
 * kolejności @param {number} id @param {number} x @param {number} y */
const tagAt = (id, x, y) => {
  const g = document.querySelector(`#g .n[data-id="${id}"]`);
  if (!g) return '';
  const R = g.querySelectorAll('.tgp'),
    T = g.querySelectorAll('tspan.tag');
  for (let i = 0; i < R.length; i++)
    if (inRect(R[i].getBoundingClientRect(), x, y, 1)) return (T[i]?.textContent || '').replace(/^#/, '').toLowerCase();
  return '';
};
/** czy punkt ekranu trafia w pole zadania węzła `id` (z zapasem `pad` px) @param {number} id @param {number} x @param {number} y @param {number} pad */
const taskHit = (id, x, y, pad) => {
  const e = document.querySelector(`#g .n[data-id="${id}"] .tb`);
  return !!e && inRect(e.getBoundingClientRect(), x, y, pad);
};
/** @param {MapNode} n @param {string} col kolor gałęzi @param {string} [extra] dodatkowe klasy */
function nodeHTML(n, col, extra = '') {
  const cl = col || 'var(--acc)';
  if (n.ph)
    return `<g class="n ph" data-id="-1"><rect x="${n.x}" y="${n.y - n.h / 2}" width="${n.w}" height="${n.h}" rx="${ST.radius}" stroke="${cl}"/></g>`;
  const cls =
    'n' +
    (n.id === sel ? ' sel' : '') +
    (n.id === pick ? ' pick' : '') +
    (n.id === edId ? ' ed' : '') +
    (TDIM.has(n.id) ? ' dim' : '') +
    extra;
  /* większe emoji na początku: pierwsza linia wyższa o `ex`, kolejne niżej o `ex` */
  const ex = emoExtra(n.lines),
    top = n.y - (n.lines.length * LH + ex) / 2,
    tx = n.x + PX + taskIn(n),
    cs = TCNT.get(n.id),
    /* licznik zadań (4.3) w ostatniej linii: mniejszy i przygaszony – styl inline, działa w eksporcie */
    cnt = cs ? `<tspan class="cnt" style="font-size:${CNT_FS}em;opacity:.6"> ${cs}</tspan>` : '',
    lastL = n.lines.length - 1;
  let ts = n.lines
    .map(
      (l, i) =>
        `<tspan x="${tx}" y="${top + (i ? ex : ex / 2) + (i + 0.5) * LH}">${lineHTML(l, i === 0)}${i === lastL ? cnt : ''}</tspan>`
    )
    .join('');
  if (hasNote(n)) ts = noteMark(ts);
  /* link (4.2): podkreślony, w kolorze gałęzi (przy pełnym wypełnieniu biały jak tekst) – inline, działa w eksporcie */
  if (ts.includes('class="lnk"'))
    ts = ts.replaceAll(
      '<tspan class="lnk"',
      `<tspan class="lnk" style="text-decoration:underline${ST.fill === 'solid' ? '' : ';fill:' + cl}"`
    );
  /* wypełnienie inline (wygrywa z CSS i działa w eksporcie) */
  const on = ST.fill !== 'none',
    fs = on ? ` style="fill:${cl};fill-opacity:${ST.fill === 'tint' ? 0.16 : 1}"` : '',
    /* zrobione zadanie (4.3): przekreślone i przygaszone */
    tst =
      (on && ST.fill === 'solid' ? 'fill:#fff;' : '') +
      (n.task === 1 ? 'text-decoration:line-through;opacity:.55' : ''),
    tf = tst ? ` style="${tst}"` : '';
  const pd = n.id === sel && !extra ? plusDisc(cl) : '';
  return `${pd && plusMask(n)}<g class="${cls}" data-id="${n.id}"><title>${esc(n.text)}</title>${pd}<rect x="${n.x}" y="${n.y - n.h / 2}" width="${n.w}" height="${n.h}" rx="${ST.radius}" stroke="${cl}"${fs}/>${n.id === sel ? selRing(n) : ''}${taskBox(n, top + ex / 2 + LH / 2, cl)}${ts.includes('class="tag"') ? tagRects(n, top, ex, tx, cl) : ''}<text${tf}>${ts}</text></g>`;
}
/** pole zadania (4.3) na wysokości pierwszej linii; kolor gałęzi, przy pełnym wypełnieniu biały – styl inline (eksport)
 * @param {MapNode} n @param {number} cy środek pierwszej linii @param {string} cl kolor gałęzi */
function taskBox(n, cy, cl) {
  if (n.task === undefined) return '';
  const x = n.x + PX,
    y = cy - TB / 2,
    solid = ST.fill === 'solid',
    c = solid ? '#fff' : cl,
    r = `<rect x="${x}" y="${y}" width="${TB}" height="${TB}" rx="${Math.round(TB / 5)}" style="fill:${n.task ? c : 'none'};stroke:${c};stroke-width:1.5;stroke-dasharray:none"/>`,
    k = n.task
      ? `<path d="M${x + TB * 0.24} ${y + TB * 0.52}l${TB * 0.2} ${TB * 0.2} ${TB * 0.34}-${TB * 0.42}" style="fill:none;stroke:${solid ? cl : 'var(--card)'};stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round"/>`
      : '';
  return `<g class="tb${n.task ? ' on' : ''}">${r}${k}</g>`;
}
/** kółko „+” pod zaznaczonym węzłem (2026-12-02): przed prostokątem, więc węzeł zasłania jego wewnętrzną połowę;
    ukryte, dopóki `nbSync` nie pokaże, położenie i rozmiar – `placeNb` (nodebar.js); w eksporcie wycinane
    @param {string} cl */
const plusDisc = cl => `<g class="pd" display="none"><circle mask="url(#pdm)" style="fill:${cl}"/><line/><line/></g>`;
/** maska kółka „+”: wycina wnętrze węzła – przy półprzezroczystym wypełnieniu kółko nie prześwituje; przed grupą
    węzła (jej pierwszy `rect` to ramka – testy i pomiary), współrzędne i tak liczone w układzie kółka
    @param {MapNode} n */
const plusMask = n => {
  const t = n.y - n.h / 2,
    B = 1e5;
  return `<mask id="pdm" maskUnits="userSpaceOnUse" x="${n.x - B}" y="${t - B}" width="${2 * B}" height="${2 * B}"><rect x="${n.x - B}" y="${t - B}" width="${2 * B}" height="${2 * B}" style="fill:#fff;stroke:none"/><rect x="${n.x}" y="${t}" width="${n.w}" height="${n.h}" rx="${ST.radius}" style="fill:#000;stroke:none"/></mask>`;
};
/** zaznaczenie (2026-12-01): przerywana obwódka 4 px do środka węzła; w eksporcie wycinana @param {MapNode} n */
const selRing = n =>
  `<rect class="si" x="${n.x + 4}" y="${n.y - n.h / 2 + 4}" width="${n.w - 8}" height="${n.h - 8}" rx="${Math.max(0, ST.radius - 3)}"/>`;
/** @type {Set<number>} węzły przygaszone filtrem tagu (4.4), liczone przy każdym `render()` */
let TDIM = new Set();
/** filtr tagu: przygaszone węzły i pigułka „#tag ✕” pod górnym paskiem; tag, którego już nie ma w pliku,
 * wyłącza filtr sam */
function tagFSync() {
  const D = tagF ? tagDim(tagF) : null;
  if (!D) tagF = '';
  TDIM = D || new Set();
  const e = $('tagF');
  e.hidden = !tagF || tv;
  if (tagF) $('tagFT').textContent = '#' + (tagCounts().get(tagF)?.t || tagF);
}
/** ścieżka skupienia (4.5): pigułka „Projekt › Marketing › Strona www ✕” pod górnym paskiem; skracana od lewej */
function fcPathSync() {
  const e = $('fcP');
  /** @type {MapNode[]} */
  const path = [];
  for (let f = fcF(); f; f = f.p && f.p !== root ? find(f.p.id) : null) path.unshift(f.n);
  e.hidden = !path.length || tv;
  const t = $('fcPT');
  if (e.hidden) return t.replaceChildren();
  const mk = (/** @type {number} */ i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fcS';
    b.dataset.id = String(path[i].id);
    b.textContent = path[i].text.replace(/[\uE000-\uE1FF]/g, '') || '·';
    return b;
  };
  const draw = (/** @type {number} */ from) => {
    t.replaceChildren();
    if (from) {
      const d = document.createElement('span');
      d.className = 'fcD';
      d.textContent = '…';
      t.append(d);
    }
    for (let i = from; i < path.length; i++) {
      if (i > from || from) {
        const s = document.createElement('span');
        s.className = 'fcD';
        s.textContent = '›';
        t.append(s);
      }
      t.append(mk(i));
    }
  };
  let from = 0;
  draw(0);
  while (from < path.length - 1 && t.scrollWidth > t.clientWidth + 1) draw(++from);
}
/** przenosi skupienie na przodka `id` albo (0) wyłącza je */
/** @param {number} id */
function fcGoto(id) {
  fc = id;
  if (id && !sel) sel = id;
  render(true);
  fitView();
}
$('fcP').addEventListener('click', ev => {
  const b = /** @type {HTMLElement} */ (ev.target).closest('.fcS');
  if (b instanceof HTMLElement && b.dataset.id) fcGoto(Number(b.dataset.id));
});
$('fcPX').onclick = () => fcGoto(0);
/** włącza filtr tagu `t` (bez `#`, dowolna wielkość liter) albo wyłącza ('') @param {string} t */
function setTagF(t) {
  const want = t.replace(/^#/, '').toLowerCase();
  tagF = want;
  render(true);
  if (want && !tagF) info(`brak tagu #${want} w pliku`);
  else info(tagF ? `filtr: #${tagF} · Esc wyłącza` : 'filtr tagu wyłączony', true);
}
/** układ + przebudowa SVG; `keepView` – nie przesuwaj widoku do zaznaczenia @param {boolean} [keepView] */
function render(keepView) {
  for (const r of root.children) delete r.task; /* tytuł mapy nie bywa zadaniem (4.3) – np. po wysunięciu zadania */
  fcCheck();
  lay();
  tagFSync();
  fcPathSync();
  let nd = '';
  /** @type {[MapNode, string] | null} rodzic miejsca upuszczenia i jego kolor */
  let band = null;
  /** @type {[MapNode, MapNode, string, string][]} krawędzie: rodzic, dziecko, kolor, klasa */
  const E = [];
  /** @type {MapNode[]} */
  const N = [];
  /** @type {Map<number, number>} */
  const par = new Map();
  /** @type {Map<number, string>} */
  const C = new Map();
  /** @param {MapNode} n @param {string} col @param {MapNode} p */
  const w = (n, col, p) => {
    par.set(n.id, p.id);
    C.set(n.id, col);
    if (!pos.has(n.id)) {
      const q = pos.get(p.id);
      pos.set(n.id, q ? { x: q.x, y: q.y, vx: 0, vy: 0 } : { x: n.x, y: n.y, vx: 0, vy: 0 });
    } /* nowy węzeł „wyrasta” z rodzica */
    const ch = n.collapsed ? [] : n.children;
    ch.forEach((c, i) => {
      const cc = p === root ? COL[i % COL.length] : col;
      E.push([n, c, cc, c.ph ? 'phe' : '']);
      if (c.ph) band = [n, cc];
      w(c, cc, n);
    });
    N.push(n);
    nd += nodeHTML(n, col, band && band[0] === n ? ' target' : '');
  }; /* przyszły rodzic podświetlony */
  const ff = fcF();
  if (ff && ff.p) w(ff.n, fcCol(), ff.p); /* skupienie: gałąź w swoim kolorze */
  else tops().forEach(r => w(r, '', root));
  if (dnd) {
    const d = dnd;
    /** @param {MapNode} n @param {number} p */
    const v = (n, p) => {
      par.set(n.id, p);
      C.set(n.id, d.col);
      const ch = n.collapsed ? [] : n.children;
      ch.forEach(c => {
        E.push([n, c, d.col, '']);
        v(c, n.id);
      });
      N.push(n);
      nd += nodeHTML(n, d.col, ' dragging');
    };
    v(d.node, 0);
    if (band) E.push([band[0], d.node, band[1], 'band']);
  }
  /* duchy: węzły, które były widoczne, a teraz nie są – jadą do najbliższego widocznego przodka */
  const live = new Set(N.map(n => n.id));
  /** @type {Map<number, Ghost>} */
  const G = new Map();
  if (!RM.matches) {
    for (const g of ghosts) G.set(g.n.id, g);
    for (const d of drawN) if (d.n.id > 0 && !d.ghost && !live.has(d.n.id)) G.set(d.n.id, { n: d.n, col: d.col });
  }
  ghosts = [];
  for (const [id, g] of G) {
    if (live.has(id)) continue;
    let a = lastPar.get(id);
    while (a && !live.has(a)) a = lastPar.get(a);
    const f = a && find(a);
    if (!f) continue;
    g.anc = f.n;
    ghosts.push(g);
    const pp = lastPar.get(id);
    if (pp !== undefined) par.set(id, pp);
  }
  lastPar = par;
  const GE = ghosts.map(g => /** @type {[MapNode, MapNode, string, string]} */ ([g.anc, g.n, g.col, 'leave'])),
    AE = GE.concat(E);
  /* relacje między widocznymi węzłami (ukryty koniec w zwiniętej gałęzi – bez linii) */
  /** @type {Map<string, MapNode>} */
  const KEY = new Map();
  for (const n of N) if (n.key) KEY.set(n.key, n);
  /** @type {[MapNode, MapNode, boolean][]} źródło, cel, w dwie strony (A→B i B→A – jedna linia z dwoma grotami) */
  const R = [];
  /* wyłączone rozszerzenie (8.0) – bez strzałek, plik je zachowuje */
  for (const n of N)
    for (const key of (extOn('rel') && n.rel) || []) {
      const t = KEY.get(key);
      if (!t || t === n) continue;
      const back = !!n.key && (t.rel || []).includes(n.key);
      if (back && R.some(([p, c]) => p === t && c === n)) continue; /* para już narysowana od drugiej strony */
      R.push([n, t, back]);
    }
  $('g').innerHTML =
    AE.map(
      e =>
        `<path class="${e[3]}${TDIM.has(e[1].id) ? ' dim' : ''}" fill="none" stroke="${e[2]}" stroke-width="${ST.edge}"/>`
    ).join('') +
    (R.length
      ? REL_DEFS +
        R.map(
          ([p, c, bi]) =>
            `<path class="rel${TDIM.has(p.id) && TDIM.has(c.id) ? ' dim' : ''}" fill="none" stroke="var(--fg)" stroke-opacity=".9" stroke-width="2.4" stroke-dasharray="9 5"${bi ? ' marker-start="url(#relA)"' : ''} marker-end="url(#relA)" pointer-events="none"/>`
        ).join('')
      : '') +
    ghosts.map(g => nodeHTML(g.n, g.col, ' leave')).join('') +
    nd;
  const ps = $('g').querySelectorAll('path'),
    gs = /** @type {NodeListOf<SVGGElement>} */ ($('g').querySelectorAll('g.n'));
  drawE = AE.map((e, i) => ({ p: e[0], c: e[1], el: ps[i], ghost: i < GE.length ? ghosts[i] : null }));
  const rs = /** @type {NodeListOf<SVGPathElement>} */ ($('g').querySelectorAll('path.rel'));
  drawR = R.map(([p, c, bi], i) => ({ p, c, bi, el: rs[i], ghost: null }));
  if (relHot) relHotSync(); /* menu połączenia otwarte – podświetlenie przeżywa przebudowę */
  /** @type {{n: MapNode, col: string, ghost?: Ghost}[]} */
  const all = ghosts.map(g => ({ n: g.n, col: g.col, ghost: g }));
  for (const n of N) all.push({ n, col: C.get(n.id) || '' });
  drawN = all.map((d, i) => ({ ...d, g: gs[i] }));
  nbSync();
  if (trv) {
    treeDraw(); /* drzewko pokazuje ten sam model (tree.js) */
    if (!keepView) treeShowSel();
  }
  if (!keepView) ensureVisible();
  apply();
  kick();
}
/* cel węzła: pozycja z układu, a w trakcie przeciągania – kursor (+ przesunięcie potomków) */
/** @param {MapNode} n @returns {[number, number]} */
function target(n) {
  if (dnd) {
    if (n === dnd.node) return [dnd.gx, dnd.gy];
    const o = dnd.off.get(n.id);
    if (o) return [dnd.gx + o[0], dnd.gy + o[1]];
  }
  return [n.x, n.y];
}
/** krok sprężyn; zwraca true, jeśli coś się jeszcze rusza @param {number} dt [s] @param {boolean} [snap] od razu do celu */
function step(dt, snap) {
  let moving = false;
  const K = 260,
    D = 24; /* lekko niedotłumiona sprężyna – delikatne „dobicie” */
  for (const d of drawN) {
    const n = d.n,
      p = P(n),
      gh = d.ghost;
    let gx, gy;
    if (gh) {
      const anc = /** @type {MapNode} */ (gh.anc),
        a = P(anc);
      gx = a.x + (anc.w - n.w) / 2;
      gy = a.y;
    } else [gx, gy] = target(n);
    if (snap || (dnd && n === dnd.node)) {
      p.x = gx;
      p.y = gy;
      p.vx = p.vy = 0;
      if (gh) gh.done = true;
      continue;
    }
    p.vx += (K * (gx - p.x) - D * p.vx) * dt;
    p.vy += (K * (gy - p.y) - D * p.vy) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (gh) {
      const dist = Math.hypot(gx - p.x, gy - p.y);
      if (!gh.d0) gh.d0 = Math.max(dist, 1);
      gh.k = Math.min(1, dist / gh.d0);
      if (dist < 3) {
        gh.done = true;
        p.x = gx;
        p.y = gy;
        p.vx = p.vy = 0;
      } else moving = true;
      continue;
    }
    if (Math.abs(gx - p.x) > 0.3 || Math.abs(gy - p.y) > 0.3 || Math.abs(p.vx) > 4 || Math.abs(p.vy) > 4) moving = true;
    else {
      p.x = gx;
      p.y = gy;
      p.vx = p.vy = 0;
    }
  }
  return moving;
}
function draw() {
  for (const d of drawN) {
    const p = P(d.n);
    d.g.setAttribute('transform', `translate(${p.x - d.n.x} ${p.y - d.n.y})`);
    if (d.ghost) d.g.style.opacity = String(d.ghost.done ? 0 : (d.ghost.k ?? 1));
  }
  for (const e of drawE) {
    e.el.setAttribute('d', edgeD(e.p, e.c));
    if (e.ghost) e.el.style.opacity = String(e.ghost.done ? 0 : (e.ghost.k ?? 1));
  }
  for (const r of drawR) r.el.setAttribute('d', relD(r.p, r.c, r.bi));
  placeEd();
  placeNb();
  notePlace();
}
function reap() {
  if (!ghosts.some(g => g.done)) return;
  drawN = drawN.filter(d => !(d.ghost && d.ghost.done && (d.g.remove(), 1)));
  drawE = drawE.filter(e => !(e.ghost && e.ghost.done && (e.el.remove(), 1)));
  ghosts = ghosts.filter(g => !g.done);
}
function kick() {
  if (RM.matches) {
    step(0, true);
    draw();
    reap();
    return;
  }
  draw();
  if (!raf) {
    lastT = performance.now();
    raf = requestAnimationFrame(frame);
  }
}
/** @param {number} t czas z requestAnimationFrame */
function frame(t) {
  raf = 0;
  const dt = Math.min(1 / 30, Math.max(0, (t - lastT) / 1000)) || 1 / 60;
  lastT = t;
  if (dnd) edgePan();
  const m = step(dt);
  draw();
  reap();
  if (m || dnd) raf = requestAnimationFrame(frame);
}
function settle() {
  step(0, true);
  draw();
  reap();
}
/* kropki tła jadą wolniej niż mapa (paralaksa, w menu „Głębia tła”), oczko stałe 24 px; przy ograniczonym ruchu –
   razem z mapą. Bez głębi (2026-12-03) – siatka przypięta do mapy, żeby łatwiej się odnaleźć: oczko 24 px mapy
   rośnie z zoomem, a poza 16–48 px ekranu podwaja się albo dzieli na pół (dalej przypięte do mapy).
   Warstwa jest o jedno oczko większa od ekranu (`--dot` w app.css), więc wystarczy przesunięcie modulo oczko */
const DOT = 24,
  dotSlow = matchMedia('(prefers-reduced-motion: reduce)');
/** oczko kropek na ekranie (px) */
function dotStep() {
  if (depthOn()) return DOT;
  let g = DOT * k;
  while (g < 16) g *= 2;
  while (g > 48) g /= 2;
  return g;
}
/** @param {number} v przesunięcie mapy (px) @param {number} g oczko */
const dotShift = (v, g) => ((((v * (dotSlow.matches || !depthOn() ? 1 : 0.5)) % g) + g) % g).toFixed(1);
function apply() {
  $('g').setAttribute('transform', `translate(${tx} ${ty}) scale(${k})`);
  const d = $('dots'),
    g = dotStep(),
    gs = g.toFixed(2) + 'px';
  if (d.style.getPropertyValue('--dot') !== gs) d.style.setProperty('--dot', gs);
  d.style.transform = `translate(${dotShift(tx, g)}px, ${dotShift(ty, g)}px)`;
  placeEd();
  placeNb();
  notePlace();
}
/** ile góry mapy zasłaniają wyspy górnego paska (px od górnej krawędzi mapy) @param {DOMRect} r prostokąt mapy */
function topIn(r) {
  return Math.max(0, $('tl').getBoundingClientRect().bottom - r.top);
}
/** ile prawej części mapy zajmuje otwarty panel wyglądu (px; 0, gdy panel zamknięty albo wyspa od dołu na telefonie) */
function rightIn() {
  const s = $('side');
  return s.classList.contains('open') && !sheet() ? s.offsetWidth : 0;
}
/** ile dołu mapy zasłania panel wyglądu wysunięty od dołu (telefon, do połowy ekranu) albo dolny pasek z odstępem
 * (telefon; pod klawiaturą – nic; px) @param {DOMRect} r */
function bottomIn(r) {
  const s = $('side'),
    b = $('pbar');
  /* wyspa `fixed`: `offsetTop` od góry okna, bez przesunięcia animacji wysuwania; panel stoi nad dolnym paskiem
     (2026-12-04), więc zasłania połowę ekranu i pasek – stąd granica 3/4, nie 1/2 */
  if (s.classList.contains('open') && !s.classList.contains('full') && sheet())
    return Math.max(0, Math.min(r.height * 0.75, r.bottom - s.offsetTop));
  if (!b.getClientRects().length) return 0;
  const gap = parseFloat(getComputedStyle(b).getPropertyValue('--barGap')) || 0;
  return Math.max(0, Math.min(r.height / 2, r.bottom - b.getBoundingClientRect().top + gap));
}
/** odstęp węzła od bocznego brzegu widoku: na telefonie obok węzła jest „+” (do 44 px) – margines z miejscem na niego */
const sideM = () => (sheet() ? 56 : 30);
function ensureVisible() {
  const f = S();
  if (!f) return;
  const n = f.n,
    r = $('sv').getBoundingClientRect(),
    T = topIn(r),
    W = r.width - rightIn(),
    H = r.height - bottomIn(r),
    sx = n.x * k + tx,
    sy = n.y * k + ty,
    w = n.w * k,
    M = sideM();
  /* najmniejsze przesunięcie zamiast środka ekranu: środek wyrzucał resztę mapy za brzeg wąskiego ekranu
     (persony 2026-12-03); węzeł szerszy niż widok – od lewej */
  if (w > W - 2 * M) tx = M - n.x * k;
  else if (sx < M) tx += M - sx;
  else if (sx + w > W - M) tx -= sx + w - (W - M);
  if (ty === 0) ty = (T + H) / 2 - n.y * k;
  else if (sy < T + 30) ty += T + 30 - sy;
  else if (sy > H - 30) ty -= sy - (H - 30);
}
function bounds(v = vis()) {
  return v.reduce(
    (a, n) => ({
      x0: Math.min(a.x0, n.x),
      x1: Math.max(a.x1, n.x + n.w),
      y0: Math.min(a.y0, n.y - n.h / 2),
      y1: Math.max(a.y1, n.y + n.h / 2),
    }),
    { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }
  );
}
/** najmniejszy zoom dopasowania przy otwarciu mapy na telefonie – mniejsze napisy są nieczytelne (przegląd UX 2026-12-04) */
const FIT_MIN = 0.75;
/** cała mapa w widoku; `min` / `max` – granice zoomu; gdy mapa się nie mieści, zaznaczony węzeł zostaje na ekranie
    @param {number} [min] @param {number} [max] */
function fitView(min = 0.2, max = 1.5) {
  lay();
  const b = bounds(),
    r = $('sv').getBoundingClientRect(),
    T = topIn(r),
    W = r.width - rightIn(),
    H = r.height - bottomIn(r),
    P = 30,
    PX = sideM(); /* „+” przy skrajnym węźle nie wystaje za ekran (persony 2026-12-03) */
  k = Math.max(min, Math.min(max, (W - 2 * PX) / (b.x1 - b.x0), (H - T - 2 * P) / (b.y1 - b.y0)));
  tx = W / 2 - ((b.x0 + b.x1) / 2) * k;
  ty = (T + H) / 2 - ((b.y0 + b.y1) / 2) * k;
  let f = S();
  while (f && f.p && f.p !== root) f = find(f.p.id);
  if (f) {
    /* mapa się nie mieści (granica `min`): najmniejsze przesunięcie, przy którym korzeń mapy z zaznaczeniem jest
       cały w widoku, 12 px od brzegu jak wyspy (za szeroki – od lewej) */
    const n = f.n,
      M = 12;
    tx = Math.max(M - n.x * k, Math.min(W - M - (n.x + n.w) * k, tx));
    ty = Math.max(T + M + (n.h / 2) * k - n.y * k, Math.min(H - M - (n.h / 2) * k - n.y * k, ty));
  }
  apply();
}
/** widok przy starcie i po otwarciu pliku: cała mapa (zoom od `FIT_MIN` do 100% – małej nie powiększa), na telefonie
    i na komputerze (decyzja 2026-12-12) */
function openView() {
  fitView(FIT_MIN, 1);
}
/** zaznaczony węzeł na środku widoku; `zoom` – przybliż co najmniej do 100% @param {boolean} [zoom] */
function centerSel(zoom) {
  const f = need();
  if (!f) return;
  lay();
  const n = f.n,
    r = $('sv').getBoundingClientRect();
  if (zoom) k = Math.max(k, 1);
  tx = (r.width - rightIn()) / 2 - (n.x + n.w / 2) * k;
  ty = (topIn(r) + r.height - bottomIn(r)) / 2 - n.y * k;
  apply();
}
/** po zmianie modelu: render + autozapis @param {boolean} [keepView] */
function changed(keepView) {
  if (toastHist >= 0 && toastHist !== histN) toast('');
  render(keepView);
  dirty = true;
  saveMsg('dirty', '● zmiany…');
  clearTimeout(timer);
  timer = setTimeout(autosave, 500);
}
function showSel() {
  let f = S();
  while (f && f.p) {
    if (f.p.collapsed) f.p.collapsed = false;
    f = find(f.p.id);
  }
}
