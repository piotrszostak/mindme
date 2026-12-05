# mindme

**mindme** to lekka aplikacja do map myśli, która zapisuje mapy jako zwykłe pliki **Markdown**. Działa w przeglądarce i offline (PWA), na komputerze i na telefonie. Obsługuje mysz, dotyk i klawiaturę, także skróty w stylu **vim**.

![Zrzut ekranu: mapa w układzie „na obie strony”](docs/screenshot.png)

- **Plik `.md` jako mapa** – czytelny w każdym edytorze, dobrze współpracuje z gitem i Syncthingiem.
- **Edycja bezpośrednio w węźle**, zawijanie długiego tekstu, emoji.
- **Przeciąganie gałęzi** z animacją: sąsiednie węzły robią miejsce, gałąź „rozciąga się” za kursorem.
- **4 układy**: w prawo, w lewo, na obie strony, w dół; wiele map (korzeni) w jednym pliku.
- **Wygląd każdej mapy** (panel „Aa”): układ, 8 palet kolorów (kolory można poprawić dla jednej mapy), czcionka (w tym dołączone Nunito, Kalam, Archivo Narrow – licencja OFL, `www/fonts/OFL.txt`), linie, obramowania, wypełnienia, odstępy. Ustawienia zapisują się w pliku. Nowe mapy dostają szersze odstępy albo wygląd ustawiony przyciskiem „Ustaw jako domyślny wygląd nowych map”.
- **Bez frameworka i bez budowania** – czysty JavaScript sprawdzany przez TypeScript, testy w Playwright.

## Szybki start

```bash
npx serve www -l 3000
```

Otwórz http://localhost:3000. Przykładową mapę wczytasz z [`docs/przyklad.md`](docs/przyklad.md) (menu `…` → _Otwórz plik…_).

Mapa zapisuje się automatycznie w pamięci przeglądarki. _Zapisz_ (Ctrl+S) zapisuje ją do pliku. W Chrome i Edge zapis trafia bezpośrednio do otwartego pliku, w pozostałych przeglądarkach plik jest pobierany. Gdy otwarty plik zmieni się na dysku (np. przez Syncthing), mapa bez niezapisanych zmian wczytuje go sama, a z nimi – pyta: zapisać jako nowy plik, wczytać z dysku czy nadpisać. Tak samo przy mapie zmienionej w innej karcie.

## Obsługa

|                      | Mysz                    | Dotyk                          |
| -------------------- | ----------------------- | ------------------------------ |
| zaznacz              | klik                    | stuknięcie                     |
| edytuj tekst         | dwuklik węzła           | podwójne stuknięcie węzła      |
| menu podręczne       | prawy przycisk          | przytrzymanie (węzła albo tła) |
| odznacz              | dwuklik tła             | stuknięcie tła                 |
| przenieś gałąź       | przeciągnij węzeł       | przeciągnij węzeł              |
| przesuń widok / zoom | przeciągnij tło / kółko | przeciągnij tło / dwa palce    |

**Przenoszenie:** węzeł upuszczony na środku innego węzła zostaje jego dzieckiem, a upuszczony przy jego górnym lub dolnym brzegu (w układzie „dół” – lewym lub prawym) staje się bratem przed nim lub za nim. Esc anuluje przeciąganie, Ctrl+Z cofa przeniesienie.

**Edycja w węźle:** Enter lub Esc zatwierdza, a kolejny Enter dodaje brata. Tab zatwierdza i dodaje dziecko. Ctrl+Enter wstawia nową linię w tekście węzła. Ctrl+. albo przycisk 😊 wstawia emoji.

**Widok .md:** pasek nad tekstem (na telefonie na dole ekranu, nad klawiaturą; szukanie w tekście pod lupą w prawym górnym rogu) działa na liniach z kursorem albo zaznaczeniem: Ctrl+Shift+K usuwa całą linię, Alt+↑ / Alt+↓ przenoszą ją w górę / w dół, Tab / Shift+Tab (przyciski „Zwiększ” / „Zmniejsz”) zwiększają / zmniejszają wcięcie o 2 spacje, „Wklej” wstawia tekst ze schowka (na telefonie bez przycisku – przytrzymaj tekst i wybierz „Wklej”), na telefonie „Cofnij” z prawej strony paska cofa ostatnią zmianę, Enter na linii listy dodaje nowy punkt (na pustym punkcie kończy listę), Ctrl+F szuka w tekście (Enter / Shift+Enter – następne / poprzednie trafienie). Ctrl+Z cofa każdą z tych zmian. Ctrl+S zapisuje. Na telefonie Esc wraca do mapy; na komputerze Esc przechodzi do trybu vim, a do mapy wraca `:q` albo przycisk „Mapa” u góry.

**Tryb vim w widoku .md (komputer):** po wejściu w widok .md piszesz jak w zwykłym polu (pasek stanu: „TEKST · INSERT”). Esc włącza tryb vim („TEKST · VIM”, kursor-blok na literze): `i` `a` `I` `A` `o` `O` wracają do pisania, klik myszą przesuwa kursor. Kolejny Esc nie wychodzi z vima (kasuje tylko wpisany licznik albo operator); do mapy wraca `:q` albo przycisk „Mapa” u góry. Tab / Shift+Tab zwiększa / zmniejsza wcięcie linii (w zaznaczeniu `v` / `V` – zaznaczonych linii), także w trakcie pisania; `u` cofa jedno wcięcie. Ruch: `h` `j` `k` `l`, `w` `b` `e`, `0` `^` `$`, `gg` `G`, z licznikiem (np. `5j`, `12G`). Edycja: `x`, `dd`, `yy`, `p` `P`, `u` i Ctrl+R, operatory `d` `c` `y` z ruchem (np. `dw`, `cw`, `d$`, `y2j`), `cc`, `C`, `r` (zamiana znaku, np. `3rx`) i `R` (nadpisywanie; Backspace przywraca nadpisany znak). Zmiana razem z wpisanym tekstem to jeden krok `u`. `y` i `p` używają własnego schowka vima, Ctrl+V dalej wkleja ze schowka systemowego. `/` otwiera pole szukania w tekście (Enter przechodzi do trafienia, Esc wraca na miejsce), `n` / `N` – następne / poprzednie. W tym samym polu `:w` zapisuje, `:q` wraca do mapy, `:wq` i `:x` wracają do mapy i zapisują. `v` zaznacza znaki, `V` całe linie (przeciągnięcie myszą też zaznacza); ruch rozszerza zaznaczenie, a `d` / `x`, `y`, `c`, `>` i `<` usuwają, kopiują, zmieniają albo robią wcięcie / wysunięcie.

### Klawiatura

Każda czynność ma skrót zwykły i skrót vim:

| Czynność                                        | Zwykły                               | vim                                                   |
| ----------------------------------------------- | ------------------------------------ | ----------------------------------------------------- |
| poruszanie (zgodnie z układem)                  | strzałki                             | `h` `j` `k` `l` (z licznikiem, np. `3j`)              |
| pierwszy węzeł                                  | Home                                 | `gg`                                                  |
| ostatni węzeł                                   | End                                  | `G`                                                   |
| edytuj / od pustego tekstu                      | Spacja                               | `i` lub `e` / `c`                                     |
| brat poniżej / powyżej                          | Enter / Shift+Enter                  | `o` lub `s` / `O` lub `S`                             |
| dziecko                                         | Tab                                  | `a`                                                   |
| duplikuj gałąź (kopia za oryginałem)            | Ctrl+D                               |                                                       |
| kopiuj / wytnij / usuń (bez kopiowania)         | Ctrl+C / Ctrl+X / Del lub Backspace  | `yy` / `dd` / `x`                                     |
| wklej jako dziecko / brata                      | Ctrl+V / Ctrl+Shift+V                | `p` / `P`                                             |
| zwiń / rozwiń                                   | Shift+Spacja                         | `za` (wszystko: `zM` / `zR`, do poziomu N: `z1`…`z9`) |
| przesuń, wsuń, wysuń (zgodnie z układem)        | Alt+strzałki (wysuń także Shift+Tab) | `K` `J`, `L`, `H`                                     |
| przenieś do… (jako ostatnie dziecko)            | Ctrl+M                               | `m`, komenda `:m`                                     |
| połącz z… (strzałka do węzła) / usuń połączenia | Ctrl+L / Ctrl+Shift+L                | `r` / `R`, komendy `:link` / `:unlink`                |
| cofnij / ponów                                  | Ctrl+Z / Ctrl+Shift+Z, Ctrl+Y        | `u` / Ctrl+R                                          |
| szukaj, następne, poprzednie                    | Ctrl+F, Ctrl+G, Ctrl+Shift+G         | `/`, `n`, `N`                                         |
| lista wszystkich trafień (w polu szukania)      | Alt+Enter                            | Alt+Enter                                             |
| dopasuj całą mapę / pokaż zaznaczony węzeł      | Shift+1 / Shift+2 (z przybliżeniem)  | `=` / `zz`                                            |
| menu podręczne / odznacz                        | klawisz Menu / Esc                   |                                                       |
| emoji / pomoc                                   | Ctrl+. / Ctrl+/                      | `?`                                                   |
| wszystkie polecenia (paleta komend)             | Ctrl+K                               | `:`                                                   |

**Dymek podpowiedzi:** gdy po `z`, `g`, `y`, `d` albo liczbie (np. `3`) przez chwilę nie naciśniesz kolejnego klawisza, w lewym dolnym rogu pojawia się lista dalszych klawiszy z nazwami czynności; kolejny klawisz albo Esc go zamyka.

Schowek: kopiowanie i wycinanie zapisują gałąź także w schowku systemowym jako listę Markdown (można ją wkleić do notatki). Ctrl+V / Ctrl+Shift+V wklejają też tekst z innych aplikacji, np. notatkę z Obsidiana albo fragment strony: nagłówki tworzą poziomy, lista z wcięciami staje się gałęzią, a kilka zwykłych linii jedna pod drugą – jednym węzłem z kilkoma liniami (pusta linia zaczyna następny węzeł). „Wklej” w menu (myszą i palcem) działa jak Ctrl+V: bierze schowek systemowy (przeglądarka może zapytać o zgodę, Firefox pokazuje małe „Wklej” do kliknięcia), a gdy jest pusty albo przeglądarka odmówi – gałąź skopiowaną w aplikacji. Na telefonie bez dostępu do schowka (np. Firefox na Androidzie) otwiera okienko: przytrzymaj pole i wybierz „Wklej”. `p` / `P` zawsze wklejają gałąź skopiowaną w aplikacji.

Gdy nic nie jest zaznaczone, Enter i wklejanie tworzą nową mapę (nowy korzeń).

**Szukanie:** wszystko wpisuje się w pole „Szukaj w mapie lub wpisz polecenie…” na środku górnego paska (na telefonie – lupa w prawym górnym rogu). Po Ctrl+F pole zostaje otwarte jak w przeglądarce: Enter i Shift+Enter przechodzą do następnego i poprzedniego trafienia, a Esc zamyka pole. Po `/` Enter szuka i zamyka pole jak w vim, a dalej działają `n` i `N`. Wielkość liter i polskie znaki nie mają znaczenia: „zolw” znajdzie „Żółw”, a „laka” – „łąka”. Trafienia widać od razu pod polem, a Alt+Enter otwiera listę wszystkich trafień: tekst węzła w jednym wierszu (linie złączone „ · ”) i drobna ścieżka od korzenia, np. „Mapa › Projekt”. Enter albo klik przechodzi do węzła (zwinięte gałęzie się rozwijają), Esc zamyka listę, a `n` / `N` idą dalej od wybranego trafienia.

**Paleta komend:** Ctrl+K (albo klik w pole u góry) otwiera to samo pole: puste pokazuje 5 ostatnio użytych poleceń i pozostałe ze skrótami, a wpisany tekst daje dwie grupy – „W mapie” (węzły) i „Czynności”. Po `:` pole przyjmuje komendy jak w vim (np. `:w`, `:layout down`). Wpisany tekst zawęża listę: słowa można podać w dowolnej kolejności, bez polskich znaków (np. „zw wsz” znajdzie „Zwiń wszystko”). Można też wpisać skrót, np. „ctrl+d” albo „dd”, żeby znaleźć czynność, która go ma. Strzałki wybierają, Enter uruchamia, a Esc zamyka. Pasek stanu na dole tylko pokazuje tryb i komunikaty. Na telefonie paska stanu nie ma: u góry jest nazwa pliku z kolorową kropką stanu zapisu (zielona – zapisano w pliku, niebieska – tylko w przeglądarce, pomarańczowe kółko – zmiany czekają na zapis, czerwona – nie zapisano; stuknięcie w nazwę pokazuje opis), a komunikaty pojawiają się na chwilę w dymku nad dolnym paskiem (bez skrótów klawiszowych; po usunięciu węzła z przyciskiem „Cofnij”). Na telefonie lupa otwiera paletę i na ten czas zmienia się w ✕, który ją zamyka.

**Połącz z…:** Ctrl+L (albo `r`, `:link`, menu podręczne, przycisk „Połącz” na telefonie) zaczyna wybieranie celu: zaznaczony węzeł dostaje przerywaną ramkę, a klik lub dotknięcie innego węzła rysuje do niego przerywaną strzałkę (relację). Z klawiatury: strzałki albo `hjkl` i Enter. Esc, ponowne Ctrl+L albo klik w tło anulują. Przeciągnięcie „+” i puszczenie go na innym węźle łączy od razu. Ctrl+Shift+L (`R`) usuwa połączenia zaznaczonego węzła; Ctrl+Z cofa jedno i drugie.

**Przenieś do…:** Ctrl+M (albo `m`, `:m`, pozycja w menu podręcznym) na zaznaczonej gałęzi otwiera listę węzłów wszystkich map – bez samej gałęzi i jej potomków. Wpisane litery zawężają listę jak w palecie (pasuje tekst węzła), Enter albo klik przenosi gałąź jako ostatnie dziecko wybranego węzła, a zwinięte miejsce docelowe się rozwija. Zaznaczenie zostaje na przeniesionej gałęzi, Ctrl+Z cofa całość jednym krokiem, Esc nic nie zmienia.

`:` otwiera tę samą paletę z wpisanym dwukropkiem, a pełna komenda staje się pierwszą pozycją listy. Komendy: `w`, `e`, `m` (przenieś do…), `link` / `unlink` (połącz z… / usuń połączenia), `new [tytuł]`, `text`, `fit`, `test`, `layout right|left|both|down`, `export svg|png|md`, `theme dark|light`, `dots` (tło w kropki – włącz / wyłącz), `depth` (głębia tła: kropki jadą wolniej niż mapa – włącz / wyłącz). Pełna lista skrótów jest w aplikacji pod Ctrl+/ (albo `?`).

## Format pliku

```markdown
# Pierwsza mapa

<!--layout:both-->
<!--style:{"edgeStyle":"elbow","palette":"Ocean","colors":["#0077b6","#00a6c8","#023e8a","#48cae4","#0096c7","#5e60ce"]}-->

- Gałąź
  - Dziecko
  - Zwinięty węzeł <!--c-->
    - ukryte dziecko

# Druga mapa w tym samym pliku

- …
```

- `# Tytuł` zaczyna mapę. Każdy kolejny nagłówek `#` to osobna mapa (korzeń).
- Węzły to lista `-`, `*` albo `+`. Każde wcięcie o 2 spacje (lub tabulator) oznacza poziom niżej.
- Węzeł może mieć kilka linii tekstu: kolejne linie są wcięte tuż pod punktem (bez pustej linii). Linia, która zaczynałaby się od znaku o innym znaczeniu (`-`, `#`, `>`, numer…), dostaje w pliku `\` na początku.
- `<!--c-->` na końcu linii oznacza zwinięty węzeł.
- `<!--id:k3-->` i `<!--rel:m7-->` na końcu linii zapisują połączenie (przerywaną strzałkę) do węzła z `<!--id:m7-->`.
- `<!--layout:…-->` i `<!--style:{…}-->` pod pierwszym tytułem zapisują układ i wygląd (pod inną mapą są pomijane jak inne linie). W pliku są tylko ustawienia różne od domyślnych. Wartości, których nie da się ustawić w aplikacji (np. spoza zakresu suwaka, nieznany układ), są pomijane – pasek stanu podaje ich nazwy.
- Frontmatter, czyli blok `---` … `---` od pierwszej linii pliku (np. `tags:` z Obsidiana), zostaje w pliku bez zmian. Mapa go nie pokazuje, ale widać go i można poprawić w widoku tekstowym (`:text`).
- Inne linie (akapity, nagłówki `##`, tabele) nie trafiają na mapę, a zapis by je usunął. Dlatego plik z takimi liniami nie zapisuje się sam: Ctrl+S pyta, czy zapisać mapę jako nowy plik, czy nadpisać ten.

## Instalacja

### PWA (telefon i komputer)

Wersja z `main` publikuje się sama na GitHub Pages, gdy testy w CI przejdą: **https://piotrszostak.github.io/mindme/** (`.github/workflows/ci.yml`). W Chrome lub Edge wybierz _Zainstaluj aplikację_, a na Androidzie _Dodaj do ekranu głównego_. Aplikacja działa wtedy offline.

### Inne platformy

Najpierw powstaje aplikacja w przeglądarce (PWA). APK na Androida i aplikacja na Linuksa – później (`ROADMAP.md`, „Po PWA”).

## Rozwój

```
www/
  index.html, css/app.css    strona i style
  js/*.js                    kod (zwykłe skrypty, ładowane po kolei – opis każdego w 1. linii)
  sw.js, manifest.webmanifest  tryb offline (PWA)
types/globals.d.ts           typy wspólne (węzeł mapy, styl, elementy strony)
tests/*.spec.js              testy Playwright, jeden plik = jeden obszar (opis w tests/README.md)
docs/                        zrzut ekranu i przykładowa mapa
```

| Polecenie        | Co robi                                                                                             |
| ---------------- | --------------------------------------------------------------------------------------------------- |
| `npm run serve`  | podgląd na http://localhost:3000                                                                    |
| `npm run check`  | sprawdzanie typów TypeScriptem (JSDoc, tryb `strict`)                                               |
| `npm test`       | testy Playwright: Chromium, a skróty klawiszowe także w Firefoksie                                  |
| `npm run format` | formatowanie (Oxfmt)                                                                                |
| `npm run verify` | typy + formatowanie + wszystkie testy + pomiar wydajności (przy tagu wersji `v*`; w CI bez pomiaru) |
| `npm run perf`   | sam pomiar wydajności na dużej mapie (progi w `docs/decyzje.md`)                                    |

Pierwsze uruchomienie testów wymaga przeglądarek: `npx playwright install --with-deps chromium firefox`.

**Dlaczego JavaScript, a nie TypeScript?** Aplikacja nie ma etapu budowania: pliki z `www/` działają od razu jako PWA. TypeScript sprawdza ten sam kod na podstawie adnotacji JSDoc (`npm run check`), więc korzyści z typów zostają, a kompilacji nie ma.

**Pliki skryptów są zwykłymi skryptami, a nie modułami ES.** Dzielą jeden zakres globalny, więc ich kolejność w `index.html` ma znaczenie. Nowy plik trzeba dopisać także do listy cache w `www/sw.js`. Pilnuje tego test `tests/pwa.spec.js`.

### Kontener (Podman / Docker)

```bash
podman build -t mindme -f Containerfile .
podman run -it --rm -p 3000:3000 -v "$PWD":/work:Z mindme bash
# w kontenerze: npm install && npm run verify && npm run serve
```

Opcja `-p 3000:3000` musi być podana przy `run`, bo sam `Containerfile` deklaruje tylko `EXPOSE 3000`.

Obraz z agentem (Claude Code) to osobny plik, budowany na obrazie `mindme`:

```bash
podman build -t mindme-agent -f Containerfile.agent .
podman run -it --rm -p 3000:3000 -v "$PWD":/work:Z mindme-agent bash
```

Wskazówki dla agentów AI (mapa kodu, zasady, znane pułapki) są w [`CLAUDE.md`](CLAUDE.md).

## Licencja

[MIT](LICENSE)
