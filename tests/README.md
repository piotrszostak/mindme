# Testy (Playwright)

    npm i && npx playwright install chromium firefox
    npm test            # sam uruchomi `npx serve www -l 3000`, jeśli nie działa
    PW_PORT=3101 npx playwright test …   # inny port: równoległa kopia repozytorium (worktree) albo zajęty :3000

Jeden plik = jeden obszar (szukaj testów po nazwie pliku, nie czytaj wszystkich):

| plik                                                                  | obszar                                                                                                                                |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `parser.spec.js`                                                      | Markdown ⇄ model, wiele korzeni, round-trip, frontmatter                                                                              |
| `files.spec.js`                                                       | otwieranie i zapis plików, ochrona linii spoza mapy, plik zmieniony na dysku, inna karta                                              |
| `layout.spec.js`, `wrap.spec.js`                                      | układy, brak nakładania, zawijanie, emoji w tekście                                                                                   |
| `topbar.spec.js`                                                      | pasek, przełącznik i widok Markdown, menu „…”                                                                                         |
| `mdbar.spec.js`                                                       | widok .md: pasek edycji linii, szukanie w tekście, Ctrl+Z, także w **Firefoksie**                                                     |
| `mdvim.spec.js`                                                       | widok .md: tryb vim (Esc, ruch, edycja, szukanie, „:”, v / V), także w **Firefoksie**                                                 |
| `menu.spec.js`                                                        | menu podręczne, kopiuj/wytnij/wklej/usuń                                                                                              |
| `nodebar.spec.js`                                                     | „+” (klik i przeciąganie), dolny pasek telefonu, także w **Firefoksie**                                                               |
| `telefon.spec.js` (zestawy `telefon`, `telefon-firefox`)              | emulowany telefon (Pixel 7: dotyk, mobilny UA): przepływy palcem, nic nie wystaje poza ekran; zrzut z każdego testu w `test-results/` |
| `nocny.spec.js`                                                       | „Tryb nocny” Brave / Chrome (flaga `forceDarkModeEnabled`): ekran z nim = ekran bez niego, oba motywy                                 |
| `tasks.spec.js`                                                       | zadania (4.3): pole wyboru, „Zadanie” (Ctrl+Enter, `t`, `:task`), klik w pole, menu                                                   |
| `tags.spec.js`                                                        | tagi (4.4): rozpoznawanie `#słowo`, lista tagów z pliku, pigułka, filtr gałęzi                                                        |
| `notes.spec.js`                                                       | notatki do węzła (4.1): ikona 📝, pole notatki, skróty, menu, drzewko, szukanie                                                       |
| `relation.spec.js`                                                    | relacje (7.2): rysowanie, „Połącz” i „Usuń połączenia”                                                                                |
| `selection.spec.js`                                                   | odznaczanie, praca bez zaznaczenia                                                                                                    |
| `undo.spec.js`                                                        | cofanie i ponawianie po każdej operacji z `ops.js`, odrzucona operacja bez kroku w historii                                           |
| `edit.spec.js`                                                        | edycja w węźle                                                                                                                        |
| `keys.spec.js`                                                        | **wszystkie skróty** (zwykły + vim), także w **Firefoksie**                                                                           |
| `search.spec.js`                                                      | szukanie „/” i Ctrl+F, n / N, także w **Firefoksie**                                                                                  |
| `palette.spec.js`                                                     | paleta komend (Ctrl+K, `:`), `ACT`, tryb listy, „Przenieś do…”, także w **Firefoksie**                                                |
| `navigation.spec.js`                                                  | strzałki zgodne z układem, Alt+strzałki                                                                                               |
| `dnd.spec.js`, `touch.spec.js`                                        | przeciąganie myszą, gesty dotykowe                                                                                                    |
| `animation.spec.js`                                                   | sprężyny, wyrastanie/chowanie węzłów                                                                                                  |
| `style.spec.js`, `emoji.spec.js`, `multiroot.spec.js`, `view.spec.js` | panel wyglądu, emoji, wiele korzeni, pomoc i widok                                                                                    |
| `fonts.spec.js`                                                       | dołączone kroje: polskie znaki, pomiar po wczytaniu, eksport SVG/PNG, też **Firefox**                                                 |
| `pwa.spec.js`                                                         | `sw.js` ma w cache każdy plik z `index.html`                                                                                          |
| `perf.spec.js` (tylko `npm run perf`)                                 | wydajność na dużej mapie (`bigMap`), progi                                                                                            |

Wspólne pomocniki (`box`, `act`, `texts`, `MD`…) są w `helpers.js`.

Testy działają z `reducedMotion: 'reduce'` (pozycje od razu końcowe); blok „animacja” włącza ruch sam.

## W obrazie z Containerfile

Chromium i jego biblioteki są już w obrazie (`/ms-playwright`) – wystarczy `npm i && npm test`.
Wersja w Containerfile musi być równa `@playwright/test` w package.json (przypięta: 1.65.1).

## Stary kontener bez roota (brak bibliotek Chromium)

`playwright install-deps` wymaga roota. Zamiast tego biblioteki są rozpakowane z .deb do `.pw-libs/root`,
a `playwright.config.js` sam dokłada je do `LD_LIBRARY_PATH`:

    D=$PWD/.pw-libs; mkdir -p $D/lists/partial $D/cache/archives/partial $D/debs
    O="-o Dir::State::Lists=$D/lists -o Dir::Cache=$D/cache -o Debug::NoLocking=1 -o APT::Sandbox::User=$(id -un)"
    apt-get $O update
    (cd $D/debs && apt-get $O download libnspr4 libnss3 libatk1.0-0 libatk-bridge2.0-0 libdbus-1-3 libxcomposite1 \
      libxdamage1 libxfixes3 libxrandr2 libgbm1 libxkbcommon0 libasound2 libatspi2.0-0 libwayland-server0 libdrm2 \
      libxshmfence1 libxi6)
    for f in $D/debs/*.deb; do dpkg -x $f $D/root; done

Firefox wymaga dodatkowo bibliotek GTK3 (`libgtk-3-0` z zależnościami, `libx11-xcb1`, `libxcursor1`, `libdbus-glib-1-2`, `libxtst6`)
pobranych tak samo do `.pw-libs/root`. Ma własne, nowsze NSS – `playwright.config.js` stawia jego katalog na początku `LD_LIBRARY_PATH`.
