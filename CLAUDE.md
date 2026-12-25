# mindme – notatki dla agenta

PWA bez frameworka i bez budowania: `www/` to gotowe pliki statyczne. Interfejs po polsku. Najpierw PWA; inne platformy (APK, Linux) dopiero po niej (`ROADMAP.md`, „Po PWA”).

Bieżąca praca – notatka z `/przekazanie` (lokalna, poza gitem) wczytuje się sama, gdy plik istnieje; to stan ze startu sesji: @HANDOVER.md

## Polecenia

- `npm run serve` – podgląd (http://localhost:3000, port ze zmiennej `PORT`); w aplikacji desktopowej panel podglądu, serwer `mindme` z `.claude/launch.json` – każda rozmowa dostaje własny wolny port (`autoPort`), więc adres bierz z `preview_start`, nie zakładaj :3000; gdy mimo to odmawia („Port configured is already in use”), najpierw `preview_list` i użyj serwera, który już działa, dopiero potem nowa nazwa wpisu i port
- `npx playwright test tests/menu.spec.js` – jeden obszar w trakcie pracy; `-g "nazwa"` – jeden test
- `npm run check` – TypeScript (JSDoc, tryb strict) – szybki, uruchamiaj po każdej zmianie
- `npm run format` – Oxfmt (zamiast Prettiera od 2026-12-05, wersja przypięta – aktualizacja tylko świadomie, z przejrzeniem różnic; uruchamiasz na końcu kroku, przed commitem); `npm run format:check` – samo sprawdzenie; bramka `.githooks/pre-commit` – typy + format + testy tylko obszaru zmienionych plików (wybór: `scripts/obszary.js`, mapa plik → testy; nowy plik w `www/js/` dopisz tam); `npm run verify` – typy + format + wszystkie testy + pomiar wydajności, tylko przy kamieniu milowym (tag `v*`; `.githooks/pre-push` uruchamia je sam przed wysłaniem tagu). To zastępuje globalne „całość przed commitem” (decyzja 2026-12-05)
- CI na GitHubie: push na `main` – tylko typy i formatowanie, potem Pages; pełne testy przy tagu `v*` albo ręcznie („Run workflow”)
- `npm run perf` – sam pomiar wydajności (`tests/perf.spec.js`, progi w `docs/decyzje.md`); tylko sam, bez innych testów naraz
- `npx playwright install --only-shell chromium firefox` – przeglądarki do testów (po zmianie wersji Playwrighta)

## Typy

Pliki zostają `.js` (bez budowania); typy w JSDoc, wspólne interfejsy w `types/globals.d.ts` (`MapNode`, `Found`, `MapStyle`, `DragState`, `Elements`…).
`$('id')` zwraca typ z mapy `Elements` – nowy element z id dopisz tam. Nie wyciszaj błędów `any` bez potrzeby.

## Mapa plików `www/js/` (zwykłe skrypty, NIE moduły – wspólny zakres globalny, kolejność w index.html ma znaczenie)

| plik                          | zawartość                                                                                                                                                 |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| core.js                       | `DEF`/`ST` (styl mapy), `parse`/`serialize`, stan, `snap`/`undo`/`redo`, `find`, `vis`, `S()`, `need()`, `deselect()`                                     |
| icons.js                      | `IC`, `icon()`, `LAY` (nazwy układów)                                                                                                                     |
| layout.js                     | `applyStyle`, pomiar `tw`, `wrap`, `fit(n)` (rozmiar węzła), `lay()` (wiele korzeni), `layD` (układ „dół”)                                                |
| render.js                     | `render(keepView)`, animacja (`pos`, `step`, `draw`, `kick`, duchy), `edgeD`, `nodeHTML`, `fitView`, `centerSel`, `changed()`                             |
| edit.js                       | edycja w węźle: `startEdit`, `endEdit`, `placeEd`, `addSib`, `addChild`                                                                                   |
| note.js                       | notatka do węzła (4.1): pole `#note` (komputer – okienko pod węzłem, telefon – panel od dołu), `openNote`, `closeNote` (zapis, jeden krok cofania), `delNote`, `noteHit` (stuknięcie 📝) |
| ops.js                        | `del(cut)`, `cut`, `copy`, `duplicate`, `paste`, `moveSib`, `indent`, `outdent`, `moveTo` („Przenieś do…”), `fold`, `foldAll`, `foldTo`, `go`, `arrow`                               |
| emoji.js / menu.js            | okienko emoji / `openMenu`, `ctxMenu` (menu podręczne), `moreMenu`, `setLayout`                                                                           |
| keys.js                       | `normal(ev)` – wszystkie skróty; `exec`/`cmdFind` (komendy „:”), `search`, `jump` (szukanie „/” jak vim, Ctrl+F jak przeglądarka)                         |
| files.js / help.js / side.js  | pliki i autozapis (`autosave`, `toStorage`, `diskAsk`, `reloadIfChanged`, stan zapisu `saveK`), widok Markdown, tryb jasny / ciemny (`toggleTheme`), tło w kropki (`toggleDots`) / `HELP` / panel „Wygląd mapy”, `PAL0`, `cleanStyle` |
| mdbar.js                      | widok .md: pasek edycji linii (`MDA` – jedna tabela czynności, `mdEdit` – zmiana tekstu, `mdApply` przez `execCommand`, więc Ctrl+Z cofa), szukanie w tekście (`#mdFind`, wyróżnienie `#mdHl`) |
| mdvim.js                      | widok .md: tryb vim w polu `#txt` (komputer; Esc → vim, do mapy `:q` albo przycisk „Mapa” – drugi Esc nie; Tab / Shift+Tab – wcięcie przez `mdEdit`); stan `vm`, schowek `vReg`, zmiany tekstu przez `mdApply` |
| tree.js                       | widok drzewa (3.6): `trv`, `setView` / `curView` (Mapa / .md / Drzewko), `treeDraw` (po każdym `render()`), strzałki jak w konspekcie (`treeArrow`, `treeShift`), edycja nad wierszem (`treePlaceEd`), zawężanie polem szukania (`treeFilter`), połączenia, przeciąganie za ⋮⋮ (`trDrag`) |
| actions.js / palette.js       | `ACT` – jedna tabela czynności (nazwa, skróty, komenda „:”, dostępność) dla pomocy, menu i palety / paleta komend (`openPal`), ostatnio użyte `mm.cmd`    |
| ext.js                        | rozszerzenia (8.0): `EXT` – tabela (id, nazwa, opis), `extOn(id)`, `extToggle`, lista z przełącznikami `openExt` (☰, `:ext`); czynność z polem `ext` w `ACT` widać tylko przy włączonym (`actOn`), zapis `mm.ext` |
| lint.js                       | „Sprawdź mapę” (4.8, `:lint`): `LINT` – tabela reguł (rozszerzenia dopisują swoje), `lintItems` (zakres: plik albo gałąź skupienia), `lintList` (lista albo „Bez uwag”) |
| whichkey.js                   | dymek podpowiedzi (`#wk`): po prefiksie vim albo liczniku i 400 ms – dalsze klawisze z `ACT` (`v`, `cnt`); tylko patrzy na klawisze, obsługuje je `normal()` |
| nodebar.js                    | telefon: dolny pasek (`PB_BAR`, `pbSync`, menu Dodaj / Wklej / Układ), „+” przy węźle, nazwa pliku i kropka zapisu (`bvtSync`, czyta `saveK`), dymek `toast` |
| dnd.js / pointer.js / main.js | przeciąganie / mysz i dotyk (własny dwuklik, przytrzymanie), eksport (`exportSvg`, `exportMd`, `exportImg`) / start aplikacji                                                                             |

## Słowniczek stanu (krótkie nazwy)

`root` – niewidoczny kontener `{id:0, top:true}`, jego dzieci to korzenie map · `sel` – id zaznaczonego (0 = brak) ·
`tx,ty,k` – przesunięcie i zoom · `dir` – układ · `n.x,n.y,n.w,n.h,n.lines,n.s` – wynik układu (y = środek) ·
`pos` – pozycje wyświetlane (animacja) · `dnd` – trwające przeciąganie (`ph` = miejsce, id −1) ·
`editing`/`edId` – edycja · `tv` / `trv` – widok .md / drzewko · `tagF` – filtr tagu (nazwa małymi, '' = wyłączony), `TDIM` – przygaszone przez niego · `yank` – skopiowana gałąź · `ST` – styl mapy (zapisywany w pliku) ·
`fh` – otwarty plik · `fhSkip` – jego linie spoza mapy · `fhConflict` – plik zmieniony na dysku, zapis czeka na decyzję · `lastMod` – czas pliku przy ostatnim odczycie / zapisie · `lsLast` – ostatni autozapis tej karty · `dirty` – zmiany, których nie ma w pliku.

Nazwy pojęć w interfejsie, planie i rozmowie: `docs/slownik.md`. Nowe pojęcie dopisz tam, zanim trafi do interfejsu albo planu; nie twórz drugiej nazwy dla tego samego.

## Zasady

- Zmiana modelu → `snap()` przed, `changed()` po (cofanie + autozapis). Zaznaczenie bez zmian → `go(id)` / `render()`.
- Nowy plik w `www/` → dopisz do `index.html` (właściwa kolejność) i do listy w `www/sw.js` (pilnuje `pwa.spec.js`).
- Skróty: każda czynność = skrót zwykły (Ctrl/klawisz specjalny) + vim; ukryte aliasy to tylko dawne F1, F2, F3, Shift+F10 (działają, nie ma ich w `HELP`, menu ani README; nowych nie dodajemy); nazwę i skróty wpisz w `ACT` (actions.js – z niej biorą pomoc, menu, paleta i dymek podpowiedzi; skrót vim z licznikiem – `cnt: true`), naciśnięcie obsłuż w `normal()`, zaktualizuj `keys.spec.js` i tabelę w `docs/obsluga.md` (README po angielsku – tylko krótki opis).
- Format pliku: `# korzeń` (wiele = wiele korzeni), `<!--layout:…-->`, `<!--style:{tylko różnice od DEF}-->`, listy `- `, `<!--c-->` = zwinięty; na końcu linii węzła też `<!--id:k3-->` (identyfikator) i `<!--rel:m7-->` (relacja) – odczyt i zapis tylko przez `marks` / `lineOut` (core.js).
- Rozszerzenie (8.0) wyłączone, każde tak samo – bez pytania, karta tylko przy odstępstwie: dane w pliku zostają bez zmian, a na ekranie (mapa, drzewko, eksport) ich nie widać; czynności znikają z menu, palety, pomocy, dymka podpowiedzi i dolnego paska telefonu (bez szarych przycisków), skróty i komendy „:” tylko podpowiadają (`extGate`); wyłączenie w trakcie kończy jego stan (filtr, skupienie, widok, wybór celu); otwarcie mapy z jego danymi – raz dymek, gdzie włączyć (pole `has` w `EXT`); przełączenie nie wchodzi do cofania (`docs/decyzje.md`, 2026-12-25).
- Format pliku i klucze autozapisu (`mm.md`, `mm.theme`, `mm.pal`, `mm.emo`, `mm.cmd`, `mm.ext`) zmieniasz tylko po karcie decyzji. Plik z wersji 0.3 musi się wczytać bez strat (testy „strażnik formatu” w `parser.spec.js`); nowy format = nowa stała obok, starych nie zmieniasz.
- Testy: Playwright z `reducedMotion: 'reduce'` (pozycje od razu końcowe; testy animacji ustawiają `no-preference`). Logikę testujesz przez `page.evaluate` jak w `tests/parser.spec.js`; obszary w `tests/README.md`, pomocniki w `tests/helpers.js`.
- Commity na `main`. Do commita konkretne pliki (`git add <pliki>`), nigdy `git add -A` ani `git add .` – sandbox podkłada w folderze puste pliki-zaślepki (`.bashrc`, `.gitconfig`, `.mcp.json`…).
- Plan zmiany dotykającej kilku miejsc ma punkt „Podagenci: które kroki równolegle”; „ok” na plan to prośba o tych podagentów.
- Pod koniec kroku usuwasz własne pliki robocze (szkice, makiety po wyborze, stare kopie i wersje) i wymieniasz je w raporcie.
- Pliki w projekcie zmieniasz narzędziem Edit/Write, nie komendą (`sed -i`, skrypt `python3`, `cat >`) – Edit nie pyta o zgodę, komenda tak (post-mortem 2026-12-01: 17 z 24 pytań). Komendą tylko to, czego Edit nie sięga (pliki poza projektem).
- Komendy bez `cd` na początku – katalog roboczy to już projekt, a `cd` w złożonej komendzie (`cd …; grep …`) wywołuje pytanie o zgodę (post-mortem 2026-12-10: 7 razy w 3 sesjach). Inny katalog – ścieżka w argumencie (`git -C`, `grep -n wzór ścieżka`).
- Druga sesja, która zapisuje cokolwiek w repozytorium (kod albo dokumentację, np. `ROADMAP.md`), startuje we własnym worktree (`start_session` z `use_worktree: true` – worktree zakłada aplikacja; agent komendą `git worktree add` nie może, bo sandbox ma `.git/worktrees` tylko do odczytu); w tym samym katalogu tylko sesje czytające. Jej gałąź łączy po kolei sesja główna (`git merge --ff-only` albo merge), przez bramkę.
- Otwarte błędy i rzeczy do sprawdzenia → `docs/znane-problemy.md` (w gicie); `HANDOVER.md` (lokalny) tylko na bieżącą pracę.
- Zmiany widoczne na ekranie oglądasz w panelu podglądu (serwer `mindme`), także w rozmiarze telefonu. Dotyk, przeciąganie i płynność: `/na-telefonie`.
- Zmianę na telefon sprawdzasz sam, zanim oddasz: `npx playwright test --project=telefon --project=telefon-firefox` (emulowany Pixel 7 i Firefox z UA Androida), nowy przepływ palcem dopisz do `tests/telefon.spec.js`, zrzuty z `test-results/` obejrzyj. Użytkownikowi zostaje tylko to, czego emulacja nie odda (klawiatura, wybór pliku, ustawienia przeglądarki) – powiedz wprost, co. Tryb nocny Brave / Chrome odtwarza flaga `--blink-settings=forceDarkModeEnabled=true`.
- Prototypy (`/prototyp`): `www/_prototyp/<temat>/`, w podglądzie `/_prototyp/<temat>/`; katalog jest w `.gitignore` – prototypów nie commitujesz; po skończonym zadaniu (wybór wpisany do `docs/decyzje.md`, wdrożenie w commicie) usuwasz katalog prototypu bez pytania.

## Pułapki (już raz nas ugryzły)

- Nadpisanie pliku albo autozapisu bez sprawdzenia, czy ktoś go nie zmienił (Syncthing, druga karta) – gubi dane. Zapis do pliku najpierw `diskChange` (czas i treść), autozapis bez pliku – `toStorage` (porównanie z `lsLast`); widok Markdown – `textLossOk`. Nowe miejsca zapisu idą tą samą drogą (zasada 0.19 w ROADMAP).
- Ctrl+S w polu z `stopPropagation` (`#ed`, `#txt`) nie dociera do `normal()` – przeglądarka otworzy „Zapisz stronę”; takie pole obsługuje Ctrl+S samo.
- Ukryty element z fokusem (`#ed`, `#cmd`, panel) połyka klawisze w Chromium → przy chowaniu `blur()`.
- `render()` przebudowuje DOM → przeglądarka nie wyśle `click`/`dblclick`; dwuklik wykrywamy sami (`pointer.js`).
- W trybie mapy każdy zwykły znak musi mieć `preventDefault()`, inaczej Firefox otwiera szybkie wyszukiwanie.
- Emoji: osobne `<tspan class="emo">` z kolorową czcionką + osobny pomiar (`cvE`), dzielenie słów po grafemach.
- Okienko z pytaniem (`ask`, `<dialog>` w `files.js`): wynik oddawaj przy wyborze, nie w zdarzeniu `close` (przychodzi z opóźnieniem i trafia w następne pytanie); `returnValue` po Esc jest w Chromium pusty, a `Number('')` = 0 = przycisk domyślny; Enter, który okienko otworzył (np. `:w` z palety), nie może wybrać przycisku.
- Ctrl+V w trybie mapy: fokus na chwilę w niewidocznym `#clip` (Firefox poza polem tekstowym nie wysyła `paste` dla Ctrl+Shift+V); nie rób `preventDefault()` na Ctrl+V, bo `paste` nie nadejdzie.
- Schowek: pod `http://` innym niż localhost (telefon przez `10.0.0.x`) i w Firefoksie na Androidzie nie ma `navigator.clipboard` → wklejanie idzie przez okienko „wklej tutaj” (na https://piotrszostak.github.io/mindme/ schowek działa). Brak `sw.js` w dzienniku serwera = przeglądarka uznała adres za niebezpieczny.
- Globalna reguła `svg` w `app.css` (100% szerokości i wysokości) rozdmuchuje każdą wstawioną ikonę (prototypy, porównania) → rozmiar w `style`.
- Ukryty panel podglądu animuje wolno, zrzut łapie stan pośredni → nakładanie węzłów sprawdzaj liczbowo (pozycje docelowe), nie tylko na zrzucie.
- Sprawdzanie w podglądzie (`load()`, zmiany na mapie, `toggleTheme`, `toggleDots`) nadpisuje zapis użytkownika (`mm.md`, `mm.theme`, `mm.dots`) → najpierw kopia tych kluczy z `localStorage`, na koniec przywrócenie i przeładowanie strony.
- Formatowanie nie dzieje się samo → przed commitem `npx oxfmt` na zmienionych plikach z `www/`, `tests/`, `types/`, `scripts/` (dokumentacji nie – zob. niżej), inaczej bramka zatrzyma commit.
- Serwer podglądu (`npm run serve`) przekierowuje `…/x.html` na `…/x` i `…/index.html` na katalog bez ukośnika – gubi przy tym `?parametry`, a ścieżki względne trafiają piętro wyżej → w prototypach pełna ścieżka i adres bez `.html`.
- Serwer podglądu uruchomiony przez agenta działa w sandboxie – telefon go nie widzi („unable to connect”, choć ufw wyłączone) → sprawdzanie na telefonie przez serwer w terminalu użytkownika: `npx serve www -l tcp://0.0.0.0:3001`, adres `http://10.0.0.222:3001`.
- Przy zmianie wyglądu („dopasuj styl do aplikacji”) elementy już ustalone w `docs/decyzje.md` (np. pełny akcent wybranej pozycji palety) zostają – zmieniasz je tylko kartą; raz zmienione po cichu musiały wracać.
- Panel podglądu pokazuje stary CSS / JS z pamięci Service Workera (np. odstępy sprzed zmiany) → przed oglądaniem zmiany wyrejestruj SW i wyczyść `caches` (`javascript_tool`), potem przeładuj.
- Podgląd bez `reducedMotion`: tuż po `load()` węzły jeszcze jadą – symulowany dotyk trafia w zły węzeł; odczekaj ok. 1 s.
- Na telefonie start oddala mapę (`openView`, zoom 75–100%), a `load()` w teście zostawia ten zoom → test liczący piksele pod 100% (np. ruch z „+”) ustawia najpierw `k = 1`.
- `#menu` jako panel od dołu znika dopiero po zjeździe (0,5 s) → kod, który zaraz otwiera następne menu, woła `closeMenu(true)` (robi to `openMenu`); w testach z animacją `toBeHidden()`, nie natychmiastowe sprawdzenie.
- `ROADMAP.md` i `docs/*.md` nie przechodzą przez formatowanie (bramka sprawdza kod) – nie formatuj całych plików, diff zrobi się nieczytelny, a blokada gita nie pozwoli cofnąć tego przez `git checkout`.
- Pełne sprawdzenie przy kamieniu milowym (`npm run verify`, pre-push tagu) zawodzi na pomiarze wydajności (`npm run perf`), gdy komputer jest zajęty (np. gra) → najpierw `uptime` i `ps -eo pcpu,comm --sort=-pcpu | head`, potem pomiar poprzedniego commitu (`git stash`, `npm run perf`, `git stash pop`); bramki nie omijasz – commit po zwolnieniu komputera.
- Awaryjnie, gdy mimo zasady o worktree dwie sesje piszą w tym katalogu: bramka sprawdza dysk i odrzuca commit przy cudzych niezapisanych zmianach w `www/` / `tests/` → poczekaj na commit drugiej; gdy obie czekają, czekająca odkłada **tylko swoje** (`git stash push --keep-index -- www tests`), druga commituje, potem `git stash pop`; cudzej pracy nie stashujesz, bramki nie omijasz, `git add` tylko własnych plików.
- Kilka gotowych zmian naraz → osobne commity: bramka wymaga, by wszystkie zmiany w `www/` / `tests/` / `types/` były w commicie, więc przed każdym `git add` jego plików, `git stash push --keep-index --include-untracked -- www tests types`, commit, `git stash pop` (skrypt w tle – bramka trwa od kilku sekund do ok. 2 min, zależnie od obszaru; w tym czasie nie edytuj `www/` ani `tests/`).
- Komenda w tle: postęp czytasz z jej pliku wyjścia, więc bez `| grep` / `| tail` na końcu (potok oddaje tekst dopiero po zakończeniu) – skrypt sam wypisuje krótkie linie postępu; `ps` nic nie powie, bo w sandboxie nie widzi procesów innych komend.
- `git commit -F` / `--template` blokuje blokada gita → dłuższy opis przez kilka `-m`.
- `innerHTML` zapisuje elementy SVG jako `<rect …></rect>`, nie `<rect …/>` → wzorce wycinające coś z eksportu (`exportSvg`) muszą łapać obie formy.
- Pomocnicy w osobnych kopiach repozytorium (worktree) startują z `origin/main`, nie z lokalnego `main` → najpierw `git merge --ff-only main`; testy z `PW_PORT=31xx` (inaczej trafią na serwer na :3000 z innym kodem); bez commitów – zmiany łączy i przepuszcza przez bramkę po kolei sesja główna.
- Subagenci równolegle w tym samym katalogu: każdy dostaje swoje pliki (w `app.css` tylko swoje reguły), własny `PW_PORT=31xx` i zakaz commitów; ich testy potrafią paść na cudzej, niedokończonej pracy (np. `ReferenceError` funkcji z drugiego pliku) – powtórz po zakończeniu wszystkich; commituje sesja główna po przejrzeniu całości.
- `#top` ma `pointer-events: none` (mapa między wyspami dostaje dotyk) → element poza wyspą (np. nazwa pliku `#fn`) potrzebuje `pointer-events: auto`, inaczej stuknięcie trafia w mapę.
- Panel podglądu bywa wąski (ok. 520 px) – bez emulacji pokazuje już układ telefonu (≤ 600 px); wygląd komputera sprawdzają testy, nie zrzut z wąskiego panelu.
- Kontener bez roota: biblioteki z `.pw-libs/` dokładane tylko w kontenerze, poza nim psują `/bin/sh` (zob. `tests/README.md`); Firefox ma własne NSS.
- Zestaw `telefon` bierze tylko pliki pasujące do `telefon\.spec\.js` → chwilowy plik zrzutów telefonu nazwij `tests/_shots-telefon.spec.js` (`--project=telefon`); w tym zestawie animacje działają (panel wjeżdża) – czekaj, aż element stanie (`transform` = `none`), zanim w niego stukniesz.
- Przeciąganie palcem w Chromium: `page.touchscreen` umie tylko stuknąć → ruch przez CDP `Input.dispatchTouchEvent` (`touchStart` / `touchMove` / `touchEnd`, jak w `telefon.spec.js`); Firefox dotyku nie emuluje.
- Uchwyt do przeciągania z tekstem (nagłówek panelu): zaznaczony tekst przy następnym chwycie zaczyna systemowe przeciąganie → `pointercancel` z `clientY` = 0 → `user-select: none` na uchwycie i przy `pointercancel` ostatnie położenie z `pointermove`.
- Zmiana wysokości / układu przy `pointerup` przesuwa element pod palec, a kliknięcie dosyłane po stuknięciu trafia już w niego (suwak zmieniał się sam) → przełączanie po stuknięciu w `click`, nie w `pointerup`.
- Szybko puszczony uchwyt zostawia rozpęd przewijania – następne stuknięcie tylko go zatrzymuje, `click` nie przychodzi → każdy nowy uchwyt do przeciągania: `touchmove` z `preventDefault()` (`passive: false`), jak `.msh` i `#side .hh`.
- Udawane `mousedown` po stuknięciu zabiera fokus polu otwartemu w `pointerup` (dwukrotne stuknięcie → edycja) → `pointer.js` blokuje je przez 600 ms po dotyku; test dwukrotnego stuknięcia w `telefon.spec.js` (`page.touchscreen.tap`) to pilnuje.
- Test, który otwiera okienko `ask` przez `void page.evaluate(…)` i kończy się przy otwartym okienku, pada z „page.evaluate: Test ended” mimo zielonych asercji → na końcu zamknij okienko przyciskiem.
- `PLAYWRIGHT_BROWSERS_PATH` ustawiają tylko ustawienia Claude Code – w terminalu użytkownika Playwright szuka przeglądarek w `~/.cache/ms-playwright` („Executable doesn't exist”, pre-push tagu v0.6.0 padł) → haki w `.githooks/` same ustawiają `.pw-browsers`, gdy zmiennej brak; nowy skrypt uruchamiany przez użytkownika – tak samo.
- Nowy plik w `.githooks/` agent zapisze, ale `chmod +x` sandbox odrzuca („Read-only file system”) – git po cichu pominie hak; bit w gicie `git update-index --chmod=+x`, na dysku `chmod +x` robi użytkownik.
- Test przeciągania myszą: po podniesieniu węzła sąsiedzi się przesuwają, a tor przez brzeg celu (górny / dolny pasek = brat) otwiera miejsce pod kursorem i cel ucieka → cel mierz po starcie przeciągania (`box` po pierwszym ruchu) i jedź prosto w punkt (bez `steps`).
- Przeglądarka testowa (headless) chowa paski przewijania – zrzut ich nie pokaże; wygląd paska sprawdza użytkownik na telefonie, układ (co się przewija) – test.
- Prototyp na prawdziwej aplikacji (kopia `index.html` ze skryptami `/js/…`) autozapisuje do `mm.md` użytkownika (ten sam adres) → na początku prototypu `Storage.prototype.getItem/setItem/removeItem` dla `localStorage` podmienione na pamięć; własne nazwy w skrypcie prototypu nie mogą się powtarzać z globalnymi aplikacji (`pick` → „Identifier 'pick' has already been declared”).
- Zrzut panelu podglądu bywa pomniejszony (okno 1024 px, zrzut 800 px) → współrzędne z `getBoundingClientRect` przelicz przez skalę zrzutu, zanim klikniesz `computer`; inaczej klik trafia obok (w sąsiedni węzeł).
- Każde uruchomienie Playwrighta czyści `test-results/` → zrzuty do obejrzenia zapisuj do scratchpadu (ścieżka bezwzględna w `page.screenshot`), inaczej następny przebieg testów skasuje je przed `Read`.
- Blokada „kliknięcie tuż po X” liczona od czasu (`performance.now() - t < 400`) z `t = 0` na starcie połyka pierwsze kliknięcia po wczytaniu strony (w testach `performance.now()` bywa < 400 ms) → początkowo `-Infinity`.
- `git stash drop` / `clear` blokuje blokada gita – po zgodzie użytkownika podaj mu komendę do wykonania.
- Zmiana nazwy albo przeniesienie folderu projektu (2026-12-12: `mindmap-project` → `mindme`): bezwzględny `core.hooksPath` po cichu wyłączył bramkę, a worktree straciły połączenie z repozytorium → `core.hooksPath` względny (`.githooks`); po przeniesieniu sprawdź `git config core.hooksPath`, `git worktree list` (porzucone: `git worktree prune` robi użytkownik) i bezwzględne ścieżki w `.claude/settings.json`.
- Prawdziwy zapis pliku w teście: uchwyt z OPFS (`navigator.storage.getDirectory()`) podstawiony do `showOpenFilePicker` (`files.spec.js`); w trakcie `createWritable` plik chwilowo znika (`NotFoundError`) → odczyt w `expect.poll` z `.catch(() => '')`.
- Czy przeglądarka ma dostęp do plików (`showOpenFilePicker`) sprawdzaj na adresie aplikacji, nie `about:blank` – tam i Chromium go nie ma (to nie bezpieczny adres).
- `boundingBox()` Playwrighta dla `tspan` w Firefoksie daje całą linię tekstu, nie fragment → prostokąt ikony w tekście (📝) przez `evaluate(e => e.getBoundingClientRect())`.
- Panel, który otwiera się pod palcem (przytrzymanie → „Więcej”), dostaje kliknięcie dosłane po podniesieniu palca → `#menu` przyjmuje kliknięcie wskaźnika tylko po `pointerdown` w menu (`menuDown`); nowy taki panel – ta sama ochrona.
- Panel od dołu na telefonie (`openMenu` z tytułem) liczy położenie od dolnego paska, a w widoku .md `#pbar` jest schowany (prostokąt zerowy) i panel wyjeżdża nad ekran → każdy panel dostępny z ☰ sprawdź też w widoku .md (`tv` → `#mdBar`).
- Przycisk-ikona o stałym rozmiarze: wspólny styl przycisków ma `padding: 6px 10px` i spycha ikonę w bok („✕ krzywo”) → `padding: 0`.
- Pole zamykane „kliknięciem obok” (`pointerdown` w fazie przechwytywania) i otwierane tym samym przyciskiem w `pointerup` otwiera się od nowa → zapamiętaj, które naciśnięcie zamknęło (`noteShut` w note.js).
- Tekst wyświetlany węzła (`n.lines`) ma niewidoczne znaczniki: linki E000–E0FF, tagi `TG_S` / `TG_E` (E100 / E101, każdy szeroki na `TP`) → kod liczący położenie znaków pomija je (jak `wordAt`, `tagRects`), a `Edit` w liniach z tymi znakami w wyrażeniach nie trafia – kotwicz na sąsiednich liniach.
- Sandbox nie widzi `~/Downloads` (nagrania, zrzuty użytkownika) → użytkownik kopiuje plik do `.roleplay/` (poza gitem); klatki z wideo: `ffmpeg -vf "fps=1,scale=480:-1,tile=4x2"`.
- Bramka sprawdza CSS (`narzedzia/style-zmienne.js`): odstęp, zaokrąglenie albo kolor na sztywno poza `:root` zatrzymuje commit → nowa wartość jako zmienna w bloku `:root` obok reguły (np. `--taskR`); sprawdzenie przed commitem `node narzedzia/style-zmienne.js`.
- Nowy test w `scripts/obszary.js` (plik → testy) zmienia listę oczekiwaną w `tests/obszary.spec.js` (np. dla `edit.js`) – popraw ją w tym samym commicie.
- Testy mierzące piksele (łamanie linii, przyciski ≥ 44 px) zależą od czcionki: u użytkownika Noto Sans, Ubuntu na GitHubie ma DejaVu Sans (CI przy v0.5.0 / v0.6.0 padło) → CI ustawia Noto (`.github/fontconfig.conf`); błąd tylko w CI odtwarzasz przez `FONTCONFIG_FILE` z inną czcionką, a dziennik i `test-results` z GitHuba (wymagają logowania) użytkownik kopiuje do `.roleplay/`.
- Plik testów spoza `testMatch` projektu `firefox` (np. `files.spec.js`) w prawdziwym Firefoksie: chwilowa konfiguracja w scratchpadzie (`-c`), z `webServer.cwd` = katalog projektu, inaczej serwer nie wstaje („Timed out waiting … config.webServer”).

# Granice pracy

- Pracujesz w sandboxie: tylko folder projektu, bez katalogu domowego, sieć tylko do domen z `.claude/settings.json`. Odmowa sandboxa albo blokady to informacja, nie przeszkoda do obejścia: powiedz, czego brakuje, i zaproponuj najwęższy wyjątek.
- `.claude/settings*.json` i `.claude/hooks/` zmienia tylko użytkownik (zapis zablokowany; nie zmieniasz ich także wtedy, gdy narzędzie zapyta o zgodę): zapisujesz propozycję `.claude/do-centrali/<krótka-nazwa>.md` (nagłówek `rodzaj: ustawienie`, `cel: projekt`, `dlaczego:`, pod nim sam fragment JSON), użytkownik klika w edytorze centrali („Do zrobienia”) „Wgraj do projektu”; przypominasz o restarcie. Fragment do wklejenia tylko, gdy edytora nie ma pod ręką.
- `zbuduj`, `narzedzia/` i `.githooks/` (np. bramka) to pliki projektu, nie ustawienia: zmieniasz je sam narzędziami Edit i Write po zgodzie użytkownika w oknie, a nie Bashem ani propozycją do centrali.
- Przeglądarki Playwrighta leżą w `.pw-browsers/` (zmienna `PLAYWRIGHT_BROWSERS_PATH` z ustawień); po zmianie wersji Playwrighta `npx playwright install chromium-headless-shell firefox`.
