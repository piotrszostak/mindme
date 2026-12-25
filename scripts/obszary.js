/* Testy obszaru do bramki przed commitem (decyzja 2026-12-05): z listy zmienionych plików wybiera pliki testów,
   które ich dotyczą. Pełne sprawdzenie (`npm run verify`) zostaje na kamień milowy (tag wersji).
   Użycie: node scripts/obszary.js plik… → wypisuje pliki testów (jeden na linię); „WSZYSTKIE” = cały zestaw. */

/** pliki aplikacji → testy ich obszaru (nazwy z tests/, bez `.spec.js`) */
const MAPA = {
  'www/js/core.js': [
    'parser',
    'keys',
    'selection',
    'multiroot',
    'relation',
    'menu',
    'undo',
    'notes',
    'links',
    'tasks',
    'tags',
    'focus',
  ],
  'www/js/icons.js': ['view', 'menu', 'topbar'],
  'www/js/layout.js': ['layout', 'wrap', 'multiroot', 'fonts', 'notes', 'links', 'tasks', 'tags', 'focus'],
  'www/js/render.js': [
    'layout',
    'animation',
    'view',
    'nodebar',
    'relation',
    'relroute',
    'notes',
    'links',
    'tasks',
    'tags',
    'focus',
  ],
  'www/js/edit.js': ['edit', 'wrap', 'telefon', 'links', 'tasks', 'tags', 'focus'],
  'www/js/ops.js': ['menu', 'keys', 'clipboard', 'nodebar', 'navigation', 'undo', 'links', 'tasks', 'tags', 'focus'],
  'www/js/note.js': ['notes', 'telefon'],
  'www/js/emoji.js': ['emoji'],
  'www/js/menu.js': ['menu', 'telefon', 'links', 'tasks', 'tags', 'ext'],
  'www/js/keys.js': ['keys', 'search', 'navigation', 'links', 'tasks', 'tags', 'focus', 'ext'],
  'www/js/files.js': ['files', 'topbar', 'parser', 'tags', 'focus'],
  'www/js/help.js': ['view', 'topbar'],
  'www/js/side.js': ['style', 'nocny', 'telefon'],
  'www/js/mdbar.js': ['mdbar', 'topbar'],
  'www/js/mdvim.js': ['mdvim'],
  'www/js/tree.js': ['tree', 'nodebar', 'topbar', 'notes', 'tags', 'focus'],
  'www/js/actions.js': ['palette', 'keys', 'menu', 'view', 'links', 'tasks', 'tags', 'focus', 'lint', 'ext'],
  'www/js/palette.js': ['palette', 'search', 'notes', 'tags', 'lint', 'ext'],
  'www/js/lint.js': ['lint'],
  'www/js/ext.js': ['ext', 'lint', 'palette', 'menu', 'telefon'],
  'www/js/whichkey.js': ['keys'],
  'www/js/nodebar.js': ['nodebar', 'telefon'],
  'www/js/dnd.js': ['dnd', 'touch', 'focus'],
  'www/js/pointer.js': ['touch', 'dnd', 'hover', 'telefon', 'notes', 'links', 'tasks', 'tags', 'focus'],
  'www/js/main.js': ['view', 'files', 'fonts'],
  'www/css/app.css': ['telefon', 'nocny', 'topbar', 'hover'],
  'www/css/fonts.css': ['fonts'],
  'www/index.html': ['pwa', 'view', 'telefon'],
  'www/sw.js': ['pwa'],
  'www/manifest.webmanifest': ['pwa'],
};
/** zmiana tu dotyczy wszystkich testów */
const CALOSC = /^(tests\/helpers\.js|playwright\.config\.js|package(-lock)?\.json)$/;
/** bez testów w przeglądarce (wystarczą typy i formatowanie) */
const BEZ_TESTOW = /^(types\/|tsconfig.*\.json$|tests\/perf\.spec\.js$|www\/(icon-\d+\.png|fonts\/OFL\.txt)$)/;

/** @param {string[]} pliki zmienione ścieżki względem repozytorium @returns {string[] | 'WSZYSTKIE'} */
function obszary(pliki) {
  const wynik = new Set();
  for (const p of pliki) {
    if (CALOSC.test(p)) return 'WSZYSTKIE';
    if (BEZ_TESTOW.test(p)) continue;
    const spec = /^tests\/([\w-]+)\.spec\.js$/.exec(p);
    if (spec) wynik.add(spec[1]);
    else if (MAPA[p]) MAPA[p].forEach(t => wynik.add(t));
    else if (/^www\/fonts\//.test(p)) wynik.add('fonts');
    /* nieznany plik aplikacji albo testów (nowy plik bez wpisu w MAPA) – bezpieczniej wszystko */
    else if (/^(www|tests)\//.test(p)) return 'WSZYSTKIE';
  }
  return [...wynik].sort().map(t => `tests/${t}.spec.js`);
}

module.exports = { obszary, MAPA };

if (require.main === module) {
  const w = obszary(process.argv.slice(2));
  console.log(w === 'WSZYSTKIE' ? w : w.join('\n'));
}
