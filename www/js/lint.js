/* „Sprawdź mapę” (:lint, 4.8, decyzja 2026-12-20): lista problemów w trybie listy palety, bez poprawiania.
   Reguły w jednej tabeli `LINT` – rozszerzenia dopisują swoje. Zakres: cały plik, w skupieniu tylko jego gałąź. */

/** @typedef {{ sibs: MapNode[], depth: number }} LintCtx `depth` – poziom węzła, korzeń mapy = 1 */
/** @type {{ why: string, test: (n: MapNode, c: LintCtx) => boolean }[]} */
const LINT = [
  { why: 'pusty węzeł', test: n => !n.text.trim() },
  {
    why: 'ten sam tekst co brat',
    test: (n, c) => {
      const k = lintKey(n);
      return !!k && c.sibs.findIndex(s => lintKey(s) === k) < c.sibs.indexOf(n);
    },
  },
  { why: 'błędny adres linku', test: n => lintUrls(n.text).some(u => !urlOk(u)) },
  { why: 'gałąź głębsza niż 7 poziomów', test: (_, c) => c.depth === 8 },
];
/** @param {MapNode} n */
const lintKey = n => n.text.trim().toLowerCase();
/** adresy z `[tekst](adres)`; bez dosłownych `\[…]` i obrazków `![…]` @param {string} s */
const lintUrls = s => [...s.matchAll(/(^|[^\\!])\[[^\]\n]+\]\(([^)\s]*)\)/g)].map(m => m[2]);
/** @param {string} u */
function urlOk(u) {
  if (/^mailto:[^@\s]+@[^@\s]+$/.test(u)) return true;
  if (!/^https?:\/\//.test(u)) return false;
  try {
    return !!new URL(u).hostname;
  } catch {
    return false;
  }
}
/** pozycje listy: jedna na węzeł z problemem (powody po przecinku), kolejność jak w mapie
 * @returns {ListItem[]} */
function lintItems() {
  /** @type {ListItem[]} */
  const out = [];
  (function w(/** @type {MapNode} */ n, /** @type {string[]} */ path, depth, on) {
    on = on || n.id === fc;
    n.children.forEach(c => {
      /* węzeł w centrum skupienia nie widzi braci spoza gałęzi */
      const sibs = on ? n.children : [c];
      const why = on || c.id === fc ? LINT.filter(r => r.test(c, { sibs, depth })).map(r => r.why) : [];
      if (why.length)
        out.push({
          id: c.id,
          t: c.text.trim() ? oneLine(linkShown(c.text)).t : '(pusty)',
          sub: [why.join(', '), path.join(' › ')].filter(Boolean).join(' · '),
        });
      w(c, [...path, linkShown(c.text).split('\n')[0]], depth + 1, on);
    });
  })(root, [], 1, !fc);
  return out;
}
/** „Sprawdź mapę”: lista problemów albo dymek „Bez uwag”; wybór rozwija przodków i zaznacza węzeł */
function lintList() {
  const items = lintItems();
  if (!items.length) return info('Bez uwag');
  openList({
    title: `Sprawdzanie mapy (${items.length})`,
    items,
    pick: it => {
      sel = it.id;
      showSel();
      render();
    },
  });
}
