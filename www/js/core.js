/* Pomocniki, styl mapy (domyślne wartości), model: parser i zapis Markdown, stan aplikacji, historia (cofnij/ponów). */
/**
 * Element strony o danym id; typ wynika z mapy `Elements` (types/globals.d.ts).
 * @template {keyof Elements} K
 * @param {K} id
 * @returns {Elements[K]}
 */
const $ = id => /** @type {any} */ (document.getElementById(id));
const DEF = {
  font: 'system',
  weight: 'normal',
  palette: 'Domyślna',
  edge: 2,
  edgeStyle: 'curve',
  nb: 2,
  radius: 8,
  fill: 'none',
  fs: 14,
  maxw: 220,
  gapX: 50,
  gapY: 10,
  gapTree: 60,
  colors: ['#e4572e', '#2f9e44', '#2f6fed', '#c2185b', '#f08c00', '#0b7285'],
};
/* wygląd nowej mapy, gdy nie ustawiono własnego (`mm.def`, zob. newLook w side.js); DEF zostaje bez zmian,
   bo plik zapisuje różnice od DEF – inna wartość DEF rozsunęłaby stare mapy (decyzja 2026-11-28) */
/** czas wjazdu i zjazdu paneli „Więcej” i „Wygląd mapy” w ms – to samo co `--sheetT` w app.css (karta 2026-12-04) */
const SHEET_MS = 250;
/** najmniejsza wysokość „Wyglądu mapy” i rozciągniętego „Więcej” (część ekranu); puszczone niżej – zamykają się
 * (prośba użytkownika 2026-12-04: wysokość tam, gdzie puszczono, „trochę mniejsze od połowy”) */
const SHEET_MIN = 0.3;
/** najmniejsza wysokość „Więcej” przy otwarciu nad szarymi pozycjami (nagłówek + 1–2 pozycje), px */
const MENU_MIN = 100;
/** @type {MapStyle} */
const NEWDEF = { ...JSON.parse(JSON.stringify(DEF)), gapX: 100, gapY: 20, gapTree: 100 };
/** @type {MapStyle} styl bieżącej mapy */
let ST = JSON.parse(JSON.stringify(DEF));
/** styl zmieniony – `applyStyle()` przeliczy stałe układu */
let stDirty = true;
/* kroje: systemowe albo dołączone do aplikacji (css/fonts.css, pliki w fonts/ – w pamięci Service Workera, działa offline);
   każdy z zapasowymi krojami. Klucze zapisują się w plikach map – nie zmieniać. */
/** @type {Record<string, [string, string]>} krój: [nazwa, stos czcionek] */
const FONTS = {
  system: ['Systemowa', 'system-ui,sans-serif'],
  serif: ['Szeryfowa', 'Georgia,"Times New Roman","DejaVu Serif",serif'],
  mono: ['Maszynowa', 'ui-monospace,"Cascadia Code","DejaVu Sans Mono",monospace'],
  round: ['Zaokrąglona', 'Nunito,ui-rounded,"SF Pro Rounded",Quicksand,"Varela Round",system-ui,sans-serif'],
  hand: ['Odręczna', 'Kalam,"Comic Neue","Comic Sans MS","Segoe Print","Bradley Hand",cursive'],
  narrow: [
    'Wąska',
    '"Archivo Narrow","Arial Narrow","Roboto Condensed","Liberation Sans Narrow",sans-serif-condensed,sans-serif',
  ],
};
/** dołączone kroje (`@font-face` w css/fonts.css): klucz z FONTS → rodzina @type {Record<string, string>} */
const OWN_FONTS = { round: 'Nunito', hand: 'Kalam', narrow: 'Archivo Narrow' };
/* emoji zawsze z kolorowej czcionki systemu – ta sama kolejność w pomiarze (canvas) i w SVG */
const EMOJI_FONTS = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif',
  EMOJI_FF = ',"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji"';
const ff = () => (FONTS[ST.font] || FONTS.system)[1] + EMOJI_FF,
  fw = () => (ST.weight === 'bold' ? 'bold' : 'normal');
/* tylko różnice względem domyślnych trafiają do pliku */
function styleStr() {
  /** @type {Partial<MapStyle>} */
  const o = {};
  for (const key of /** @type {StyleKey[]} */ (Object.keys(DEF)))
    if (JSON.stringify(ST[key]) !== JSON.stringify(DEF[key])) /** @type {any} */ (o)[key] = ST[key];
  return Object.keys(o).length ? JSON.stringify(o) : '';
}
/** układ: right | left | both | down */
var dir = 'right';
let uid = 0;
/** @type {(t: string, ch?: MapNode[]) => MapNode} nowy węzeł (pola układu uzupełnia `lay()`) */
const mk = (t, ch = []) => /** @type {MapNode} */ ({ id: ++uid, text: t, children: ch, collapsed: false });
/** polska odmiana po liczbie: 1 węzeł, 2–4 węzły, 5 węzłów (ale 22 węzły, 12 węzłów)
 * @param {number} n @param {string} one @param {string} few @param {string} many */
const pl = (n, one, few, many) =>
  n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many;
/** anulowanie okna wyboru pliku przez użytkownika @param {unknown} e */
const isAbort = e => e instanceof DOMException && e.name === 'AbortError';
/** cel zdarzenia jako element (lub null) @param {EventTarget | null} t @returns {Element | null} */
const asEl = t => (t instanceof Element ? t : null);
/** własne pole obiektu (nie z prototypu, jak `constructor`) @param {object} o @param {string} k */
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/** @param {string} s */
const esc = s =>
  s.replace(
    /[&<>"]/g,
    c => /** @type {Record<string, string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
  );
/* ---- model, parser, serializer ---- */
/* model: `root` to niewidoczny kontener (id 0); jego dzieci to korzenie map – każdy zapisany jako osobny nagłówek „# …” */
/** @param {MapNode[]} ch */
const forest = ch => /** @type {MapNode} */ ({ id: 0, text: '', children: ch, collapsed: false, top: true });
/* znaczniki na końcu pierwszej linii węzła (R.5, decyzja 2026-11-29): zwinięty `<!--c-->`, identyfikator `<!--id:k3-->`,
   relacje `<!--rel:m7,x2-->` (do węzłów o tych identyfikatorach); odczyt w dowolnej kolejności, zapis w stałej: id, rel, c */
const MKV = '(c|id:[\\w-]+|rel:[\\w-]+(?:,[\\w-]+)*)',
  MK_RE = new RegExp('\\s*<!--' + MKV + '-->\\s*$');
/* tekst węzła, który kończy się jak znacznik (wpisany ręcznie), ma w pliku `<\!--` (zasada 0.18) */
const MK_TXT = new RegExp('<!--(' + MKV + '-->\\s*)$'),
  MK_ESC = new RegExp('<\\\\!--(' + MKV + '-->\\s*)$');
/** @param {string} x pierwsza linia węzła z pliku @returns {{ t: string, c: boolean, key?: string, rel?: string[] }} */
function marks(x) {
  /** @type {{ t: string, c: boolean, key?: string, rel?: string[] }} */
  const o = { t: x, c: false };
  let m;
  while ((m = MK_RE.exec(o.t))) {
    const v = m[1];
    if (v === 'c') o.c = true;
    else if (v.startsWith('id:')) o.key = v.slice(3);
    else o.rel = [...v.slice(4).split(','), ...(o.rel || [])];
    o.t = o.t.slice(0, m.index);
  }
  o.t = o.t.replace(MK_ESC, '<!--$1');
  return o;
}
/** węzeł z pierwszej linii w pliku (tekst i znaczniki) @param {string} x */
function mkMarked(x) {
  const o = marks(x),
    n = mk(o.t);
  n.collapsed = o.c;
  if (o.key) n.key = o.key;
  if (o.rel) n.rel = o.rel;
  return n;
}
/** pierwsza linia węzła do zapisu: tekst (`<\!--`, gdy wygląda jak znacznik) i znaczniki @param {MapNode} n @param {string} first */
const lineOut = (n, first) =>
  first.replace(MK_TXT, '<\\!--$1') +
  (n.key ? ` <!--id:${n.key}-->` : '') +
  (n.rel && n.rel.length ? ` <!--rel:${n.rel.join(',')}-->` : '') +
  (n.collapsed && n.children.length ? ' <!--c-->' : '');
/* zadanie (4.3): `[ ] ` / `[x] ` na początku punktu listy; tekst zwykłego węzła, który tak się zaczyna, ma w pliku `\[`
   (zasada 0.18) */
const TASK_RE = /^\[([ xX])\](?: |$)/,
  TASK_ESC = /^\\(\[[ xX]\](?: |$))/;
/** punkt listy z pliku → węzeł (pole zadania, tekst, znaczniki) @param {string} x */
function mkItem(x) {
  const m = TASK_RE.exec(x),
    n = mkMarked(m ? x.slice(m[0].length) : x.replace(TASK_ESC, '$1'));
  if (m) n.task = m[1] === ' ' ? 0 : 1;
  return n;
}
/** początek punktu listy w pliku: pole zadania albo `\` przed tekstem, który wyglądałby jak pole @param {MapNode} n @param {string} first */
const taskOut = (n, first) => (n.task === undefined ? (TASK_RE.test(first) ? '\\' : '') : n.task ? '[x] ' : '[ ] ');
/* linia dalszego ciągu tekstu węzła, która w pliku znaczyłaby co innego (lista, nagłówek, cytat, numer, tabela,
   blok kodu, znacznik), dostaje `\` na początku; bez `\` taka linia nie jest dalszym ciągiem */
const ESC_RE = /^([-*+>#|\\]|\d+[.)]|<!--|```|~~~)/;
/** linie notatki bez pustych na początku i końcu i bez spacji na końcu linii (4.1) @param {string | undefined} note */
const noteLines = note => {
  const ls = (note || '').split('\n').map(l => l.trimEnd());
  while (ls.length && !ls[0].trim()) ls.shift();
  while (ls.length && !ls[ls.length - 1].trim()) ls.pop();
  return ls;
};
/* linki (4.2, decyzja 2026-12-13): `[tekst](url)` z http(s) albo mailto, `\[…](…)` dosłownie (zasada 0.18),
   goły adres http(s) po spacji albo na początku – bez kropki, przecinka i nawiasu na końcu */
const LINK_RE =
  /(\\?)\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:)[^\s()]+)\)|(^|\s)(https?:\/\/[^\s<>]*[^\s<>.,;:!?)\]'"»”])/g;
/* znaczniki w tekście wyświetlanym (prywatne znaki Unicode): początek linku nr i = E000+i, koniec, ikona ↗ */
const LK_END = '',
  LK_IC = '',
  LK_MAX = 0xfe;
/** goły adres skrócony na mapie: domena (bez www.) i pierwszy człon ścieżki, reszta jako „…” @param {string} u */
function shortUrl(u) {
  if (u.startsWith('mailto:')) return u.slice(7);
  const m = /^https?:\/\/(?:www\.)?([^/?#]*)([^?#]*)(.*)$/.exec(u);
  if (!m) return u;
  const seg = m[2].split('/').filter(Boolean),
    more = seg.length > 1 || !!m[3];
  return m[1] + (seg.length ? '/' + seg[0] : '') + (more ? '…' : '');
}
/** tekst węzła → tekst wyświetlany ze znacznikami linków i lista linków (tekst na mapie, adres)
 * @param {string} s @returns {{s: string, L: {t: string, u: string}[]}} */
function linkScan(s) {
  /** @type {{t: string, u: string}[]} */
  const L = [];
  let out = '',
    last = 0;
  for (const m of s.matchAll(LINK_RE)) {
    out += s.slice(last, m.index);
    last = /** @type {number} */ (m.index) + m[0].length;
    if (m[3] && m[1]) {
      out += m[0].slice(1);
      continue;
    }
    if (!m[3]) out += m[4];
    const t = m[3] ? m[2] : shortUrl(m[5]);
    if (L.length >= LK_MAX) {
      out += m[3] ? m[0] : m[5];
      continue;
    }
    out += String.fromCharCode(0xe000 + L.length) + t + LK_END;
    L.push({ t, u: m[3] || m[5] });
  }
  return { s: out + s.slice(last), L };
}
/** linki w tekście węzła, w kolejności @param {string} s */
const linkList = s => (s.includes('](') || s.includes('://') ? linkScan(s).L : []);
/** tekst węzła tak, jak go widać: bez adresów i znaczników (szukanie, lista trafień, drzewko) @param {string} s */
const linkShown = s => (s.includes('](') || s.includes('://') ? linkScan(s).s.replace(/[-]/g, '') : s);
/* tagi (4.4, decyzja 2026-12-20): `#słowo` po spacji albo na początku, z co najmniej jedną literą (`#1` to tekst);
   w adresie i w linku nie ma tagów – `linkScan` zamienia link na znaczniki, a znacznik nie jest spacją */
const TAG_RE = /(^|\s)#([\p{L}\d_-]*\p{L}[\p{L}\d_-]*)/gu;
/** tekst węzła bez linków (tagi szukane tylko poza nimi) @param {string} s */
const tagSrc = s => (s.includes('](') || s.includes('://') ? linkScan(s).s.replace(/[-][^]*/g, ' ') : s);
/** tagi w tekście węzła, małymi literami, bez powtórzeń, w kolejności @param {string} s @returns {string[]} */
const tagList = s => {
  if (!s.includes('#')) return [];
  const out = new Set();
  for (const m of tagSrc(s).matchAll(TAG_RE)) out.add(m[2].toLowerCase());
  return [...out];
};
/* znaczniki tagu w tekście wyświetlanym (prywatne znaki Unicode, poza zakresem linków E000–E0FF): początek, koniec */
const TG_S = '',
  TG_E = '';
/** tekst wyświetlany (już po `linkScan`) z tagami w znacznikach; w tekście linku tagów nie ma @param {string} s */
const tagMark = s =>
  s.includes('#') && extOn('tags') /* wyłączone rozszerzenie (8.0): `#praca` to zwykły tekst */
    ? s
        .split(/([-][^]*)/)
        .map((p, i) => (i % 2 ? p : p.replace(TAG_RE, (_, a, t) => a + TG_S + '#' + t + TG_E)))
        .join('')
    : s;
/** wszystkie tagi z pliku: nazwa małymi → pisownia z pierwszego wystąpienia i liczba węzłów @returns {Map<string, {t: string, c: number}>} */
function tagCounts() {
  /** @type {Map<string, {t: string, c: number}>} */
  const M = new Map();
  /** @param {MapNode} n */
  const w = n => {
    if (!n.top && n.text.includes('#')) {
      const seen = new Set();
      for (const m of tagSrc(n.text).matchAll(TAG_RE)) {
        const k = m[2].toLowerCase(),
          e = M.get(k);
        if (seen.has(k)) continue;
        seen.add(k);
        if (e) e.c++;
        else M.set(k, { t: m[2], c: 1 });
      }
    }
    n.children.forEach(w);
  };
  w(root);
  return M;
}
/** ikona notatki na mapie (4.1) */
const NOTE_IC = '📝';
/** czy węzeł ma notatkę (niepustą) @param {MapNode} n */
const hasNote = n => !!n.note && /\S/.test(n.note);
/** dopisuje linię `>` z pliku (bez wcięcia) do notatki węzła @param {MapNode} n @param {string} x */
const addNote = (n, x) => {
  const v = x.slice(1).replace(/^ /, '');
  n.note = n.note === undefined ? v : n.note + '\n' + v;
};
/** notatka jako cytat `>` z wcięciem `pad` (decyzja 2026-11-25) @param {MapNode} n @param {string} pad */
const noteMd = (n, pad) =>
  noteLines(n.note)
    .map(l => pad + (l ? '> ' + l : '>') + '\n')
    .join('');
/** gałąź jako lista Markdown, jak w pliku (także w schowku systemowym); kolejne linie tekstu węzła – wcięte pod punktem
 * @param {MapNode} n @param {number} [d] głębokość @returns {string} */
const branchMd = (n, d = 0) => {
  const [first, ...rest] = n.text.split('\n'),
    pad = '  '.repeat(d);
  return (
    pad +
    '- ' +
    taskOut(n, first) +
    lineOut(n, first) +
    '\n' +
    rest
      .map(l => l.trim())
      .filter(Boolean)
      .map(l => pad + '  ' + (ESC_RE.test(l) ? '\\' : '') + l + '\n')
      .join('') +
    noteMd(n, pad + '  ') +
    n.children.map(c => branchMd(c, d + 1)).join('')
  );
};
/** Model → Markdown. @param {MapNode} t kontener `root` */
function serialize(t) {
  return (
    (t.fm !== undefined ? t.fm + '\n' : '') +
    t.children
      .map((r, i) => {
        let o =
          '# ' +
          lineOut(r, r.text.replace(/\n/g, ' ')) /* tytuł mapy ma jedną linię */ +
          '\n' +
          noteMd(r, '') +
          (i === 0 && dir !== 'right' ? '<!--layout:' + dir + '-->\n' : '') +
          (i === 0 && styleStr() ? '<!--style:' + styleStr() + '-->\n' : '') +
          '\n';
        o += r.children.map(c => branchMd(c)).join('');
        return i < t.children.length - 1 ? o.replace(/\n\n$/, '\n') : o;
      })
      .join('\n')
  );
} /* bloki rozdziela dokładnie jedna pusta linia */
const FM_RE = /^---[ \t]*$/;
/** Markdown → model (zwraca kontener z licznikiem `skip`; ustawia też `dir` i `ST`). @param {string} md */
function parse(md) {
  const t = forest([]);
  t.skip = 0;
  t.skipAt = [];
  let st = null;
  /** @type {string[]} ustawienia z pliku z niepoprawną wartością (zostaje domyślna) */
  const bad = [];
  dir = 'right';
  ST = JSON.parse(JSON.stringify(DEF));
  stDirty = true;
  let ls = md.split(/\r?\n/);
  /* frontmatter: blok od `---` w pierwszej linii do następnego `---` – zostaje bez zmian, nie trafia na mapę */
  const e = FM_RE.test(ls[0]) ? ls.findIndex((l, i) => i > 0 && FM_RE.test(l)) : -1;
  if (e > 0) {
    t.fm = ls.slice(0, e + 1).join('\n');
    ls = ls.slice(e + 1);
  }
  const off = e > 0 ? e + 1 : 0; /* numer linii w tekście = indeks + off + 1 */
  /** linia, której mapa nie pokazuje: licznik i numer (okienko w widoku .md wymienia te linie) @param {number} i */
  const skip = i => {
    t.skip = (t.skip || 0) + 1;
    t.skipAt?.push(i + off + 1);
  };
  /** @type {MapNode | null} punkt listy, którego dalszym ciągiem może być następna linia */
  let last = null,
    lastInd = 0;
  /** @type {MapNode | null} tytuł mapy, pod którym może stać jego notatka (`>` tuż pod `# …`, także po układzie i stylu) */
  let head = null;
  for (const [i, line] of ls.entries()) {
    const l = line.replace(/\t/g, '  ');
    let m;
    if (!l.trim()) {
      last = null; /* pusta linia kończy tekst punktu */
      head = null;
      continue;
    }
    if (head && l[0] === '>') {
      addNote(head, l.trimEnd());
      continue;
    }
    /* `#` i `-` bez tekstu: pusty tytuł i pusty węzeł po edytorze, który usunął spację na końcu linii */
    if ((m = /^#(?:\s+(.*))?$/.exec(l))) {
      last = null;
      const r = mkMarked(m[1] || '');
      t.children.push(r);
      st = [r];
      head = r;
      continue;
    }
    if (t.children.length > 1 && /^<!--(layout|style):/.test(l)) {
      skip(i); /* układ i styl zapisują się tylko pod pierwszym tytułem – pod inną mapą zmieniałyby cały plik */
      continue;
    }
    if ((m = /^<!--layout:(\w+)-->/.exec(l))) {
      if (has(LAY, m[1])) dir = m[1];
      else bad.push('layout');
      continue;
    }
    if ((m = /^<!--style:(.*)-->\s*$/.exec(l))) {
      /** @type {unknown} */
      let o = null;
      try {
        o = JSON.parse(m[1]);
      } catch (e) {}
      const [ok, b] = cleanStyle(o);
      Object.assign(ST, ok);
      bad.push(...b);
      continue;
    }
    if ((m = /^(\s*)[-*+](?:\s+(.*))?$/.exec(l))) {
      head = null;
      if (!st) {
        const r = mk('Mapa');
        t.children.push(r);
        st = [r];
      }
      let d = Math.min(Math.floor(m[1].length / 2), st.length - 1),
        n = mkItem(m[2] || '');
      st[d].children.push(n);
      st.length = d + 1;
      st.push(n);
      last = n;
      lastInd = m[1].length;
    } else if (last && l.length - l.trimStart().length > lastInd && l.trim()[0] === '>') {
      addNote(last, l.trim()); /* notatka węzła (4.1): cytat `>` pod punktem */
    } else if (last && l.length - l.trimStart().length > lastInd && (l.trim()[0] === '\\' || !ESC_RE.test(l.trim()))) {
      /* wcięta linia tuż pod punktem: dalszy ciąg tekstu węzła (`>` – notatka, `<!--` – znaczniki) */
      const x = l.trim();
      last.text += '\n' + (x[0] === '\\' ? x.slice(1) : x);
    } else skip(i); /* linia, której mapa nie pokazuje (akapit, `##`, tabela…) */
  }
  if (!t.children.length) t.children.push(mk('Mapa'));
  if (bad.length) info('pominięto niepoprawne ustawienia z pliku: ' + [...new Set(bad)].join(', '));
  return t;
}
/* próbka dla `:test` z rozszerzeniami formatu (frontmatter, wiele linii w węźle); nowe rozszerzenie = dopisz je tutaj */
const SELF_MD =
  '---\ntags:\n  - test\n---\n# Test\n> notatka\n\n- a\n  druga linia\n  \\- nie lista\n  > notatka\n  >\n  > druga\n- b <!--id:k1--> <!--rel:k2-->\n- c <!--id:k2-->\n- d <\\!--c-->\n- [ ] e\n  - [x] f\n- \\[ ] g\n';
/** `:test`: zapis i odczyt bieżącej mapy oraz próbki dają ten sam tekst */
function selfTest() {
  const d = dir,
    st = ST,
    ok = [serialize(root), SELF_MD].every(a => serialize(parse(a)) === a);
  dir = d;
  ST = st;
  return ok;
}
/* ---- stan ---- */
/* mapa startowa (pusty autozapis) uczy gestów – osobno dotyk i komputer (decyzja 2026-12-04) */
const START_TOUCH =
  '# Zacznij tutaj\n\n- Stuknij 2× – edytuj tekst\n- Przytrzymaj węzeł – menu „Więcej”\n- Przytrzymaj ikonę u góry – jej nazwa\n- „+” – dziecko: węzeł poziom niżej\n- Dodaj → Brat – węzeł obok, jak te tutaj\n- Przeciągnij węzeł – przenieś\n- Przesuń tło – przesuń mapę · dwa palce – przybliż\n- Gotowe? Menu ☰ → Nowa mapa\n';
const START_DESK =
  '# Zacznij tutaj\n\n- Dwuklik albo Spacja – edytuj tekst\n- Prawy przycisk myszy – menu\n- Tab – dziecko: węzeł poziom niżej\n- Enter – brat: węzeł obok, jak te tutaj\n- Przeciągnij węzeł – przenieś\n- Ctrl+/ albo ? – wszystkie skróty\n- Gotowe? Menu ☰ → Nowa mapa\n';
let root = parse(matchMedia('(hover: none)').matches ? START_TOUCH : START_DESK),
  sel = root.children[0].children[0].id;
/** tryb skupienia (4.5): id węzła w centrum, 0 = wyłączony; stan widoku, nie pliku */
let fc = 0;
/** węzeł w centrum skupienia (null – wyłączone albo węzła już nie ma) */
const fcN = () => (fc ? find(fc)?.n || null : null);
/** węzeł w centrum skupienia z rodzicem */
const fcF = () => (fc ? find(fc) : null);
/** przodkowie węzła w centrum (najbliższy pierwszy) z ostatniego rysowania – na wypadek jego usunięcia @type {number[]} */
let fcPath = [];
/** węzeł w centrum usunięty – skupienie na najbliższym istniejącym przodku; zaznaczenie poza gałęzią (szukanie,
 * wklejenie, przeniesienie) – skupienie gaśnie; w trakcie przeciągania liczy się dopiero upuszczenie (przeciągany
 * węzeł jest wtedy poza drzewem, na jego miejscu stoi `ph`) */
function fcCheck() {
  if (!fc) return;
  let f = find(fc);
  if (!f) {
    fc = fcPath.find(id => id && find(id)) || 0;
    f = fc ? find(fc) : null;
  }
  if (!f || (sel && !dnd && !find(sel, f.n))) {
    fc = 0;
    fcPath = [];
    if (f) info('Skupienie wyłączone – zaznaczenie poza gałęzią'); /* nie po cichu (decyzja 2026-12-25) */
    return;
  }
  fcPath = [];
  for (let p = f.p; p && !p.top; p = find(p.id)?.p || null) fcPath.push(p.id);
}
/** czy węzeł należy do gałęzi w skupieniu (bez skupienia – każdy) @param {number} id */
const inFc = id => !fc || !!find(id, fcN() || root);
/** głębokość węzła w centrum (0 – korzeń mapy) */
function fcDepth() {
  let d = 0;
  for (let f = fcF(); f && f.p && f.p !== root; f = find(f.p.id)) d++;
  return d;
}
/** kolor gałęzi węzła w centrum ('' – korzeń mapy) */
const fcCol = () => {
  const f = fcF();
  return f && f.p && f.p !== root ? branchCol(f) : '';
};
/** widoczne drzewa: gałąź w skupieniu albo wszystkie mapy */
const tops = () => {
  const n = fcN();
  return n ? [n] : root.children;
};
/** tryb klawiatury: NORMAL | INSERT | COMMAND | SEARCH | TEKST */
let mode = 'NORMAL';
/** @type {string[]} historia cofania (zrzuty `snapStr()`) */
let undoS = [];
/** @type {string[]} */
let redoS = [];
/** licznik zmian historii cofania (snap / undo / redo) – dymek z „Cofnij” znika, gdy się zmieni */
let histN = 0;
/** @type {MapNode | null} skopiowana / wycięta gałąź */
let yank = null;
/** tekst, który aplikacja ostatnio zapisała do schowka systemowego (Ctrl+V z nim = wklej `yank`) */
let clipLast = '';
/** licznik vim (np. 3 w „3j”) i pierwszy znak skrótu dwuznakowego (np. g w „gg”) */
let cnt = 0;
let pend = '';
/** przesunięcie i zoom widoku */
let tx = 60;
let ty = 0;
let k = 1;
/** @type {EditState | null} */
let editing = null;
/** id węzła w edycji (0 = brak) */
let edId = 0;
/** @type {number[]} trafienia wyszukiwania i bieżący indeks */
let hits = [];
let hi = 0;
/** @type {FileSystemFileHandle | null} otwarty plik (File System Access API) */
let fh = null;
/** linie otwartego pliku, których mapa nie pokazuje; > 0 – autozapis do pliku wstrzymany do „Nadpisz” */
let fhSkip = 0;
/** zmiany, których nie ma jeszcze w otwartym pliku (przeładowanie z dysku pyta wtedy o zgodę) */
let dirty = false;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let timer;
let menuOpen = false;
/** widok tekstowy (Markdown) włączony */
let tv = false;
/** filtr tagu (4.4): nazwa małymi literami albo '' – stan widoku, nie trafia do pliku ani do cofania */
let tagF = '';
/** węzły przygaszone filtrem tagu `t`: bez tagu u siebie i u przodków (tag działa na całą gałąź);
 * null – żaden węzeł nie ma tego tagu @param {string} t */
function tagDim(t) {
  const D = new Set();
  let any = false;
  /** @param {MapNode} n @param {boolean} lit */
  const w = (n, lit) => {
    const own = !n.top && !lit && tagList(n.text).includes(t);
    if (own) any = true;
    if (!n.top && !lit && !own) D.add(n.id);
    n.children.forEach(c => w(c, lit || own));
  };
  w(root, false);
  return any ? D : null;
}
/** @type {(id: number, n?: MapNode, p?: MapNode | null) => Found | null} */
const find = (id, n = root, p = null) =>
  n.id === id ? { n, p } : n.children.reduce((/** @type {Found | null} */ r, c) => r || find(id, c, n), null);
const S = () => (sel ? find(sel) : null);
/* operacje na węźle bez zaznaczenia: komunikat zamiast błędu */
const need = () => {
  const f = S();
  if (!f) info('najpierw zaznacz węzeł');
  return f;
};
/** czemu węzeł nie przyjmie nowego dziecka ('' = przyjmie): do zwiniętej gałęzi nie dodajemy (2026-12-03) – dodawanie,
 * wklejanie, przeciąganie, „Przenieś do…” i wcięcie pytają tutaj; liść oznaczony jako zwinięty nic nie ukrywa
 * @param {MapNode | null | undefined} n */
const shutWhy = n => (n && n.collapsed && n.children.length ? 'gałąź zwinięta – rozwiń ją, żeby dodać' : '');
function deselect() {
  if (editing) endEdit();
  if (!sel) return;
  sel = 0;
  render(true);
  info('odznaczono', true); /* tylko pasek stanu – dymek na telefonie byłby szumem */
}
const first = () => tops()[0];
/** @type {(n?: MapNode, a?: MapNode[]) => MapNode[]} widoczne węzły (bez zwiniętych; w skupieniu – tylko gałąź) */
const vis = (n = fcN() || root, a = []) => {
  if (!n.top) a.push(n);
  if (!n.collapsed) n.children.forEach(c => vis(c, a));
  return a;
};
/** @type {(n: MapNode) => MapNode} */
const clone = n =>
  /** @type {MapNode} */ ({
    id: ++uid,
    text: n.text,
    collapsed: n.collapsed,
    children: n.children.map(clone),
    ...(n.key ? { key: n.key } : {}),
    ...(n.rel ? { rel: [...n.rel] } : {}),
    ...(n.note !== undefined ? { note: n.note } : {}),
    ...(n.task !== undefined ? { task: n.task } : {}),
  });
/**
 * Przed wstawieniem gałęzi (wklej, duplikuj): identyfikator, który już jest w mapie, to kopia – kopia dostaje nowy węzeł
 * bez identyfikatora i bez relacji (wycięta i wklejona gałąź zachowuje oba). @param {MapNode[]} ns
 */
function freshKeys(ns) {
  /** @type {Set<string>} */
  const have = new Set();
  /** @type {(n: MapNode) => void} */
  const w = n => {
    if (n.key) have.add(n.key);
    n.children.forEach(w);
  };
  w(root);
  /** @type {(n: MapNode) => void} */
  const f = n => {
    if (n.key && have.has(n.key)) {
      delete n.key;
      delete n.rel;
    }
    n.children.forEach(f);
  };
  ns.forEach(f);
}
const snapStr = () => JSON.stringify({ root, sel, st: ST, dir });
function snap() {
  undoS.push(snapStr());
  if (undoS.length > 300) undoS.shift();
  redoS = [];
  histN++;
}
/** @param {string} s */
function restore(s) {
  const o = JSON.parse(s);
  root = o.root;
  sel = o.sel;
  if (o.dir && o.dir !== dir) {
    dir = o.dir;
    syncLayout();
  }
  if (o.st) {
    ST = o.st;
    stDirty = true;
    syncSide();
  }
}
function undo() {
  if (editing) endEdit();
  const s = undoS.pop();
  if (s === undefined) return info('nic do cofnięcia');
  redoS.push(snapStr());
  histN++;
  restore(s);
  changed();
}
function redo() {
  if (editing) endEdit();
  const s = redoS.pop();
  if (s === undefined) return info('nic do ponowienia');
  undoS.push(snapStr());
  histN++;
  restore(s);
  changed();
}
/** komunikat w pasku stanu, na telefonie (bez paska stanu) – dymek nad dolnym paskiem (bez skrótów, od wielkiej litery)
 * @param {string} t @param {boolean} [quiet] tylko w pasku stanu (np. licznik vim, wynik testu przy starcie, przeniesienie)
 * @param {{ t: string, f: () => void }} [act] przycisk w dymku, np. „Cofnij” po usunięciu */
function info(t, quiet, act) {
  const e = $('info');
  e.textContent = t;
  e.title = t; /* pełny tekst, gdy pasek go ucina */
  if (!quiet) toast(t, act);
}
/** podpowiedź w pasku stanu @param {string} t */
function hint(t) {
  $('hint').textContent = t;
}
/** @param {string} m */
function setMode(m) {
  mode = m;
  $('mode').textContent = m;
}
