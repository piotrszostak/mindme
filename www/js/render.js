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
 * Relacja (7.2): zakrzywiona przerywana linia od brzegu źródła do brzegu celu, wybrzuszona w bok (Bézier, bez omijania
 * przeszkód), z pozycji wyświetlanych – jedzie razem z animacją. Koniec z grotem cofnięty o długość grotu: kreska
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
  const [x1, y1] = edge(a, ax, p.y, ux, uy),
    [x2, y2] = edge(b, bx, q.y, -ux, -uy),
    o = Math.min(70, L * 0.22),
    nx = -uy * o,
    ny = ux * o,
    dx = (x2 - x1) / 3,
    dy = (y2 - y1) / 3,
    c1x = x1 + dx + nx,
    c1y = y1 + dy + ny,
    c2x = x2 - dx + nx,
    c2y = y2 - dy + ny;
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
/* relacje pod węzłami (2026-12-01: węzeł przykrywa linię), w neutralnym kolorze tekstu (eksport podmienia `var(--fg)`);
   grot – znacznik SVG, `auto-start-reverse` – ten sam grot na początku relacji w dwie strony; zaczepiony podstawą
   (`refX="0"`) na końcu linii, w pikselach mapy (`userSpaceOnUse`), więc `relD` wie, o ile skrócić linię */
const REL_HEAD = 11.2; /* długość grotu (px mapy) = markerWidth */
const REL_DEFS =
  `<defs><marker id="relA" viewBox="0 0 10 10" refX="0" refY="5" markerUnits="userSpaceOnUse" markerWidth="${REL_HEAD}" markerHeight="${REL_HEAD}" orient="auto-start-reverse">` +
  '<path d="M0 1L10 5L0 9z" fill="var(--fg)" fill-opacity=".6"/></marker></defs>';
/** @param {MapNode} n @param {string} col kolor gałęzi @param {string} [extra] dodatkowe klasy */
function nodeHTML(n, col, extra = '') {
  const cl = col || 'var(--acc)';
  if (n.ph)
    return `<g class="n ph" data-id="-1"><rect x="${n.x}" y="${n.y - n.h / 2}" width="${n.w}" height="${n.h}" rx="${ST.radius}" stroke="${cl}"/></g>`;
  const cls =
    'n' + (n.id === sel ? ' sel' : '') + (n.id === pick ? ' pick' : '') + (n.id === edId ? ' ed' : '') + extra;
  /* większe emoji na początku: pierwsza linia wyższa o `ex`, kolejne niżej o `ex` */
  const ex = emoExtra(n.lines),
    top = n.y - (n.lines.length * LH + ex) / 2,
    ts = n.lines
      .map(
        (l, i) =>
          `<tspan x="${n.x + PX}" y="${top + (i ? ex : ex / 2) + (i + 0.5) * LH}">${lineHTML(l, i === 0)}</tspan>`
      )
      .join('');
  /* wypełnienie inline (wygrywa z CSS i działa w eksporcie) */
  const on = ST.fill !== 'none',
    fs = on ? ` style="fill:${cl};fill-opacity:${ST.fill === 'tint' ? 0.16 : 1}"` : '',
    tf = on && ST.fill === 'solid' ? ' style="fill:#fff"' : '';
  const pd = n.id === sel && !extra ? plusDisc(cl) : '';
  return `${pd && plusMask(n)}<g class="${cls}" data-id="${n.id}"><title>${esc(n.text)}</title>${pd}<rect x="${n.x}" y="${n.y - n.h / 2}" width="${n.w}" height="${n.h}" rx="${ST.radius}" stroke="${cl}"${fs}/>${n.id === sel ? selRing(n) : ''}<text${tf}>${ts}</text></g>`;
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
/** układ + przebudowa SVG; `keepView` – nie przesuwaj widoku do zaznaczenia @param {boolean} [keepView] */
function render(keepView) {
  lay();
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
  root.children.forEach(r => w(r, '', root));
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
  for (const n of N)
    for (const key of n.rel || []) {
      const t = KEY.get(key);
      if (!t || t === n) continue;
      const back = !!n.key && (t.rel || []).includes(n.key);
      if (back && R.some(([p, c]) => p === t && c === n)) continue; /* para już narysowana od drugiej strony */
      R.push([n, t, back]);
    }
  $('g').innerHTML =
    AE.map(e => `<path class="${e[3]}" fill="none" stroke="${e[2]}" stroke-width="${ST.edge}"/>`).join('') +
    (R.length
      ? REL_DEFS +
        R.map(
          ([, , bi]) =>
            `<path class="rel" fill="none" stroke="var(--fg)" stroke-opacity=".6" stroke-width="1.6" stroke-dasharray="7 5"${bi ? ' marker-start="url(#relA)"' : ''} marker-end="url(#relA)" pointer-events="none"/>`
        ).join('')
      : '') +
    ghosts.map(g => nodeHTML(g.n, g.col, ' leave')).join('') +
    nd;
  const ps = $('g').querySelectorAll('path'),
    gs = /** @type {NodeListOf<SVGGElement>} */ ($('g').querySelectorAll('g.n'));
  drawE = AE.map((e, i) => ({ p: e[0], c: e[1], el: ps[i], ghost: i < GE.length ? ghosts[i] : null }));
  const rs = /** @type {NodeListOf<SVGPathElement>} */ ($('g').querySelectorAll('path.rel'));
  drawR = R.map(([p, c, bi], i) => ({ p, c, bi, el: rs[i], ghost: null }));
  /** @type {{n: MapNode, col: string, ghost?: Ghost}[]} */
  const all = ghosts.map(g => ({ n: g.n, col: g.col, ghost: g }));
  for (const n of N) all.push({ n, col: C.get(n.id) || '' });
  drawN = all.map((d, i) => ({ ...d, g: gs[i] }));
  nbSync();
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
/** widok po otwarciu mapy: na telefonie cała mapa (zoom od `FIT_MIN` do 100% – małej nie powiększa),
    na komputerze zaznaczony węzeł jak dotąd */
function openView() {
  if (sheet()) fitView(FIT_MIN, 1);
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
