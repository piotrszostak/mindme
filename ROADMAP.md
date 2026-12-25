# Plan rozwoju mindme – instrukcje dla agenta

Przed pracą przeczytaj `CLAUDE.md`, `HANDOVER.md` (lokalny, poza gitem), `docs/decyzje.md` i `docs/znane-problemy.md`. Zadania rób **po kolei**; jedno zadanie = jeden commit. Decyzji, której tu nie ma, nie zgaduj – zapytaj użytkownika.

**Najpierw PWA.** Cały plan aż do części „Po PWA” dotyczy aplikacji w przeglądarce (https://piotrszostak.github.io/mindme/, instalowanej z przeglądarki na komputerze i telefonie). Inne platformy (APK na Androida, aplikacja na Linuksa) – dopiero potem, z nowym wyborem narzędzi (decyzja 2026-11-27).

**Kolejność:** 2 → 3 → R.2 → 4 → 5 → 6 → 8 → R → X → P → Po PWA. Etap 9 – tylko na wyraźną prośbę. Numery zadań się nie zmieniają (odsyła do nich `docs/decyzje.md`); etapy dodane później mają litery. Zrobione zadania są tu jednym zdaniem – szczegóły w `docs/decyzje.md` i w historii gita.

**Dlaczego tak:** najpierw rzeczy tanie, które dają najwięcej (szukanie, panel, treść węzła). Funkcje, które naraz dotykają przeciągania, nawigacji, układu i formatu pliku, są na końcu (etap X), a przed nimi etap R porządkuje kod, żeby każda z nich była osobnym plikiem, a nie łatkami w dziesięciu miejscach.

**Znaczniki:** 🗳 karta decyzji – zmienia format pliku albo dodaje klucz w pamięci przeglądarki: najpierw opcje, wybór zapisany w `docs/decyzje.md`, dopiero potem kod. ⏸ STOP – zadanie kończy się pokazaniem wyniku albo pytaniem; czekaj na zgodę.

## Stan (2026-12-25)

- Zrobione: 0, 1, A, 2, 3, R.2 (szczegóły niżej i w `docs/decyzje.md`); ostatnie wydanie 0.5.0; 0.6.0 (4.4–4.8 i 8.0) przygotowane 2026-12-25 – czeka na sprawdzenie na telefonie i tag.
- **Teraz: 8.0 Lista rozszerzeń** – mała podstawa, reszta domyślnie wyłączona (decyzja 2026-12-25: podział i kolejność w `docs/decyzje.md`; ma pierwszeństwo przed opisami etapów niżej). Lista i wszystkie sześć rozszerzeń („Sprawdź mapę”, szablony, „Skup się”, Drzewko, tagi, połączenia) gotowe (2026-12-25); akceptacja etapu (round-trip, `HELP`, README) zrobiona; dalej: tag `v0.6.0`.
- Etap 4 – Treść węzła:
  - 4.1 notatki, 4.2 linki, 4.3 zadania, 4.4 tagi, 4.5 skupienie, 4.6 .md na żywo, 4.7 szablony – zrobione.
  - 4.8 `:lint` – zrobione 2026-12-20 („Sprawdź mapę”, ustalenia w `docs/decyzje.md`).
  - 4.2 obrazki – rozszerzenie, tylko na prośbę.
  - Akceptacja etapu (README, `HELP`, round-trip) – po rozszerzeniach; potem wydanie 0.6.0 (`npm run verify`, tag, push – użytkownik).
- Później do podstawy: 5.4 „+N”, 7.1 zaznaczanie wielu węzłów (z R.4). Pozostałe nowe funkcje – jako rozszerzenia, tylko na prośbę użytkownika.

## Zasada nadrzędna: prostota

mindme ma być **prosta, intuicyjna i przejrzysta**, a dopiero potem bogata w funkcje.

- Nowa widoczna opcja (przycisk, przełącznik, pozycja menu) musi coś zastąpić albo trafić do rozszerzeń (etap 8).
- Jedna oczywista droga do każdej czynności (skrót zwykły i vim to ta sama droga). Najpierw ulepszaj to, co jest.
- Ustawienia domyślne dają dzisiejszy wygląd. Zmiana wyglądu istniejących map – tylko po pokazaniu „przed i po” i zgodzie.
- **Podstawa** jest zawsze włączona. **Rozszerzenia** są domyślnie wyłączone; wyłączone nie pojawiają się w menu, palecie ani pomocy, a ich zapis w pliku zostaje bez zmian.
- Jeśli da się prościej, niż tu opisano – zaproponuj to przed kodowaniem.

## 0. Zasady w każdym zadaniu

1. **Bez frameworka, bez budowania, bez nowych zależności w `www/`.** Algorytmy pisz sam.
2. **Plik `.md` jest głównym źródłem danych.** Nowe dane – standardowy Markdown albo `<!--…-->`. Plik bez nowych funkcji zapisuje się **bajt w bajt jak dziś**, stare pliki otwierają się bez zmian. Rozszerzenie formatu: karta decyzji, round-trip w `tests/parser.spec.js`, `selfTest()` (`:test`), opis w README i `HELP` („Format pliku”).
3. **Model:** `snap()` przed zmianą, `changed()` po. Nowe pola węzła – do `MapNode` (`types/globals.d.ts`), nowe pola stylu – do `DEF`.
4. **Nowy plik w `www/`** – do `index.html` (właściwa kolejność), `www/sw.js` i mapy plików w `CLAUDE.md`.
5. **Skróty:** jedna czynność = jeden skrót zwykły + jeden vim, wpis w `ACT` (`actions.js`), obsługa w `normal()` (`keys.js`), testy w `keys.spec.js`, tabela w README. Bez nowych ukrytych aliasów (zostają F1, F2, F3, Shift+F10; Ctrl+Y jest widoczny). Sprawdzaj `ev.code`, gdy `ev.key` zależy od układu klawiatury; przy Caps Lock normalizuj literę według Shift. **Zakazane:** `Ctrl+Alt+litera` (AltGr – polskie znaki), `Alt+litera`, `Ctrl+W/T/N/Tab`, `Ctrl+Shift+N/T`, `Ctrl+Spacja`, `Ctrl+strzałki`, `Alt+1…8`. Skrót, którego przeglądarka może nie oddać (np. `Ctrl+H`), sprawdź najpierw w Chromium i Firefoksie.
6. **Animacje:** 150–300 ms, tylko jako sygnał zmiany; wszystko z jednej czynności rusza i kończy się razem, następna czynność przejmuje ruch bez kolejki; nic się nie zapętla; wszystkie respektują `prefers-reduced-motion` (`RM` w `render.js`).
7. **Czytelność przed efektem.** Kolor należy do gałęzi, nie do węzła. Subtelne animacje i wskazówki stanu (5.3–5.5) działają zawsze, bez przełącznika; efekty zmieniające wygląd mapy w spoczynku – tylko w motywie (5.7).
8. Po każdej zmianie `npm run check` i testy obszaru; przed commitem bramka (`.githooks/pre-commit`), `npm run verify` – przy tagu `v*` (decyzja 2026-12-05, `CLAUDE.md`). Na koniec etapu: `HANDOVER.md` i `docs/znane-problemy.md`.
9. Interfejs po polsku. Użytkownik nie jest frontendowcem – w podsumowaniach tłumacz krótko.
10. **Aplikacja dla jednej osoby** – bez funkcji pracy grupowej bez wyraźnej zgody.
11. **Błąd: najpierw test, który pada**, potem poprawka. Nie wiesz, jak odtworzyć – zapytaj o kroki.
12. **Bez mechanizmu wtyczek.** Rozszerzenie to wpis w tabeli (8.0) i sprawdzenie flagi; funkcja z własnym zapisem i rysowaniem – osobny plik. Bez punktów zaczepienia na zapas.
13. Filtry szukania (np. `has:note`) powstają dopiero w 8.2; pola w panelu właściwości – tylko jeśli panel powstanie (3.5).
14. Testy skrótów, szukania i schowka – także w Firefoksie (`testMatch` projektu `firefox` w `playwright.config.js`).
15. Dotyk, przeciąganie i płynność sprawdzaj też na telefonie (`/na-telefonie`).
16. **Nowe znaczniki `<!--…-->`** tylko wtedy, gdy nie da się zwykłym Markdownem, i dopiero po R.5.
17. **Wydajność:** pomiar z A.2 jest stałym testem; zadanie, po którym próg nie przechodzi, nie jest skończone.
18. **Tekst, który już jest w mapach.** Karta decyzji każdego rozszerzenia formatu mówi, co z węzłami, które już dziś wyglądają jak nowy zapis (np. „[ ] x”, `#słowo`, tekst kończący się `^abc`), i jak zapisać taki tekst dosłownie (np. `\` na początku, jak w dalszych liniach węzła). Test: stary plik z takim tekstem zapisuje się bez zmian.
19. **Dane nie znikają po cichu.** Każde miejsce, które nadpisuje plik, autozapis albo tekst widoku Markdown, najpierw sprawdza, czy nie straci cudzej albo nowszej treści (wzór: `diskAsk`, `toStorage`, `textLossOk` w `files.js`).

---

## Zrobione

Wydania (tag `v*`) i ich zmiany dla użytkownika: `CHANGELOG.md` – przy każdym tagu nowy wpis na górze. Ostatnie: **0.5.0** (2026-12-17).

- **Etapy 0, 1 i A:** sprawdzanie stylu i układu z pliku (A.1), pomiar wydajności z progami (A.2; cel: płynnie do 500 węzłów, także na telefonie), aliasy klawiszy (A.3), usunięcie Tauri (A.5), porządki (A.6).
- **A.7 Ochrona danych (2026-11-27):** autozapis nie nadpisuje pliku zmienionego na dysku (np. przez Syncthing) ani mapy z innej karty – pyta; ostrzeżenie przy pełnej pamięci przeglądarki; widok Markdown nie gubi po cichu linii, których mapa nie pokaże; Ctrl+S w edycji i w widoku Markdown; hjkl idą tam, gdzie strzałki, a Alt+strzałki i H J K L przesuwają w stronę strzałki – w każdym układzie; nazwa „mindme” wszędzie; `#` i `-` bez spacji; `<!--layout/style-->` pod drugą mapą liczone jako pominięte; Service Worker nie czeka na wolną sieć dłużej niż 3 s; Capacitor usunięty do czasu portu (decyzje 2026-11-27).
- **T.1:** adres https na GitHub Pages, publikacja po zielonych testach.
- **Etap 2 (2.1–2.7, 2026-11-27):** szukanie Ctrl+F i „/” (bez polskich znaków i wielkości liter), wklejanie ze schowka systemowego, wyszukiwanie przybliżone w palecie, cienki pasek przewijania, lista wszystkich trafień w palecie (Alt+Enter albo „wszystkie”; tryb listy `openList` także dla 4.8), dymek podpowiedzi klawiszy po prefiksie i liczniku, „Przenieś do…” (Ctrl+M, `m`, `:m`, menu podręczne).

## Odłożone

- **A.4 Edycja palet bez pamięci przeglądarki** – rozstrzygnięte 2026-11-28 (`docs/decyzje.md`, „3.3: ustalenia przed pracą”): edycja zmienia tylko kolory tej mapy (zapis w pliku), `mm.pal` przestaje być czytane; wdrożenie w 3.3 razem z panelem (krok 2).
- **A.8 Safari (WebKit) ⏸** – najpierw zapytaj, czy użytkownik używa iPhone’a albo Safari. Jeśli tak: projekt `webkit` w `playwright.config.js` (najpierw skróty, szukanie, schowek, dotyk), `npx playwright install webkit` w CI, poprawki różnic. Jeśli nie – zapisz w `docs/decyzje.md`, że Safari nie jest celem.

---

# PODSTAWA (etapy 2–6)

## Etap 3 – Panel boczny i menu

### 3.2 Projekt panelu i menu ✅ (2026-11-27, wariant C)

Tylko wywiad i makiety, **bez zmian w kodzie aplikacji**. Cel: **na wierzchu mniej niż dziś** (wzór: Excalidraw).

1. **Spis** tego, co jest w panelu „Wygląd mapy”, menu podręcznym, „…” i menu układu, oraz co dojdzie: motywy (5.7) w miejsce przełączników (co zostaje pod „Więcej”, co znika z panelu – pola nadal czytają się i zapisują w pliku); lista układów; przyciski „+” (3.4); przełącznik widoków Mapa / .md / Drzewko (3.6, jeden z wariantów – kolumny jak w Gingko Writer); miejsca dla minimapy, relacji, „Podsumuj”, „Nowa kartka” (etap X) – bez kodu; lista „Rozszerzenia” (8.0); pytanie: czy potrzebny panel właściwości węzła. Wariant do makiet (wzór z rynku, 2026-12-02): panel wyglądu od dołu z zakładkami Układ / Motyw / Inne, układy i motywy jako kafelki z miniaturą podglądu zamiast listy przełączników.
2. **Wywiad** (`/wypytaj`): co przeszkadza, czego używasz najrzadziej; komputer czy telefon; panel z boku czy od dołu; zawsze czy na żądanie; podział „Mapa / Węzeł / Ustawienia aplikacji”; ikony czy podpisy.
3. **Makiety** (`/prototyp`, `www/_prototyp/panel/`): 2–3 warianty, komputer i telefon, jasny i ciemny, zmienne kolorów z `app.css`; każda wypisuje, **co znika z wierzchu**. Pokaż w podglądzie i na telefonie.
4. **Czekaj na wybór**; zapisz w `docs/decyzje.md` wariant, powody i odrzucone opcje.

### 3.3 Nowy panel i menu ✅ (2026-11-29)

Według makiety. Najpierw przenieś to, co jest, bez zmiany działania; potem nowe miejsca. Menu budowane z `ACT`. Testy: `style.spec.js`, `menu.spec.js`, `topbar.spec.js`, `touch.spec.js`. Prototyp usuń po wdrożeniu (za zgodą).

### 3.4 Przyciski „+” przy zaznaczonym węźle ✅ (2026-11-28)

Decyzja 2026-11-26 (wzór: SimpleMind, wariant 1): tylko przy zaznaczonym węźle, na komputerze i dotyku. „+” dziecko – po stronie dzieci, na środku wysokości (korzeń w „na obie strony” – z obu stron); „+” brat poniżej – w dolnym rogu od strony rodzica; na dotyku ok. 28 px. Klik dodaje węzeł i od razu otwiera edycję. Założenia: korzeń bez „+” brata; w „w dół” przyciski obrócone; schowane w trakcie edycji i przeciągania; poza eksportem SVG/PNG. Pasek narzędzi przy węźle – tylko jeśli przewiduje go 3.2. Testy: `touch.spec.js`, `menu.spec.js`.

### 3.7 Prostsze menu węzła (2026-11-29, `docs/decyzje.md`)

Bez paska nad węzłem, jeden „+” (klik = dziecko) ✅; menu podręczne bez emoji, „Dopasuj”, „Zwiń / Rozwiń wszystko” ✅; przełącznik „Zwiń / Rozwiń wszystko” na górnym pasku obok „Dopasuj” ✅; przeciągnięcie z „+” → menu: Dodaj dziecko / brata, Wklej jako dziecko, Połącz (relacja, 2026-11-29) ✅. Testy: `nodebar.spec.js`, `menu.spec.js`, `topbar.spec.js`.

### 3.8 Porządek w menu – ujednolicenie albo okrojenie ✅ (prośba użytkownika 2026-11-29; wynik wywiadu w `docs/decyzje.md`)

**Zrobione 2026-11-29:** menu podręczne 8 pozycji; „Połącz z…” i „Usuń połączenia” w `ACT` (Ctrl+L / `r`, Ctrl+Shift+L / `R`); „+” na węźle łączy od razu; dolny pasek telefonu: Dziecko, Brat, Edytuj, Połącz, Usuń, Zwiń, Więcej. Opis zadania poniżej – dla historii.

Dziś czynności węzła są w kilku miejscach, każde z trochę innym zestawem i nazwami: menu podręczne, menu po przeciągnięciu z „+”, dolny pasek telefonu (3 tryby), menu ☰, menu układu, menu widoku na telefonie, paleta. Cel: **jedna lista czynności węzła, mniej pozycji na wierzchu**.

1. **Spis** (bez kodu): tabela „czynność × miejsce” – gdzie jest, pod jaką nazwą, czego brakuje; dubli i rzadko używanych szukaj razem z użytkownikiem.
2. **Karta decyzji:** A – ujednolicenie (wszystkie menu węzła z jednej listy w `ACT`, ta sama kolejność i nazwy, miejsce tylko odcina końcówkę), B – okrojenie (w menu tylko 5–7 najczęstszych, reszta w palecie i pod skrótami), C – połączenie obu. Pokaż „przed i po” na komputerze i telefonie.
3. Wdrożenie według wyboru, pozycje spoza `ACT` (dziś „Połącz z…”, „Usuń połączenia”) trafiają do `ACT` – razem z resztą 7.2. Zaznaczenie wielu węzłów (7.1) i grupy (7.7) dostaną miejsce w tym samym schemacie, bez osobnego menu.

Testy: `menu.spec.js`, `nodebar.spec.js`, `touch.spec.js`, `topbar.spec.js`; zapis wyboru w `docs/decyzje.md`.

### 3.5 Panel właściwości węzła – tylko jeśli jest w projekcie

**Pominięte** (decyzja 2026-11-27, `docs/decyzje.md`): projekt 3.2 nie przewiduje panelu; notatka, link i zadanie z „⋯” na pasku nad węzłem.

Jeden opis pól (nazwa, rodzaj, odczyt i zapis do węzła) buduje panel; każda zmiana to `snap()` / `changed()`. Jeśli projekt go nie przewiduje – pomiń i zapisz w `docs/decyzje.md`.

### 3.6 Widok drzewa ✅

**Zrobione 2026-12-10** (ustalenia: `docs/decyzje.md`, 2026-12-09): „Drzewko” na cały ekran – wiersz = węzeł, czynności jak na mapie, strzałki jak w konspekcie, zwinięcia wspólne z mapą, zawężanie polem szukania, ikona połączenia, przeciąganie za ⋮⋮; na telefonie ikona widoku rozwija menu Mapa / .md / Drzewko. Kod: `tree.js`, testy: `tree.spec.js`, `telefon.spec.js`.

## R.2 Testy utrwalające dzisiejsze zachowanie (przed etapem 4) ✅

**Zrobione 2026-12-12:** strażnik formatu ze wszystkimi znacznikami (`parser.spec.js`), cofanie po każdej operacji (`undo.spec.js`), granice map (`navigation.spec.js`), przeciąganie w każdym układzie i przy wielu korzeniach (`dnd.spec.js`, `multiroot.spec.js`); wykryte drobiazgi – `docs/znane-problemy.md`.

Przeniesione z etapu R (2026-11-27): etapy 4 i 5 zmieniają `parse`, `fit` i `nodeHTML`, więc testy przydają się wcześniej. Tylko testy, bez zmian w `www/`: przeciąganie w każdym układzie i przy wielu korzeniach, nawigacja strzałkami i `hjkl` na granicach map, zapis wszystkich znaczników, cofanie po każdej operacji z `ops.js`. Zakres pokaż użytkownikowi przed pisaniem.

## Etap 4 – Treść węzła

`parse()` (`core.js`) rozpoznaje tytuł, elementy listy, wcięte linie pod punktem (dalsze linie węzła), `<!--layout…-->` / `<!--style…-->` pod pierwszym tytułem i frontmatter; **inne linie pomija i liczy**. Rozszerzenie nie może pomylić swojego zapisu z dalszą linią węzła. Tekst w modelu zostaje surowym Markdownem; edycja pokazuje źródło, mapa – wersję wyrenderowaną. `tw`, `wrap`, `fit` mierzą **tekst wyświetlany** (np. bez `](url)`); każdy wyróżniony fragment to osobny `<tspan>`, jak emoji. Przy każdym zadaniu – zasada 0.18.

### 4.1 Notatki do węzła ✅ (2026-12-13)

Format (decyzja 2026-11-25): cytat `>` pod węzłem, w kolumnie treści (głębokość·2 + 2 spacje); kolejne linie `>` to ta sama notatka; wcięta linia bez `>` to dalszy ciąg tekstu węzła.

```markdown
- Węzeł
  druga linia węzła
  > Pierwsza linia notatki
  > druga linia notatki
  - Dziecko
```

Model `n.note?: string`. Na mapie ikona 📝; edycja według projektu 3.2; komenda `:note`. Notatka w eksporcie Markdown i w drzewku (3.6); w SVG/PNG tylko ikona. Wygląd, edycja, skróty, szukanie – decyzja 2026-12-12.

### 4.2 Linki i obrazki – linki ✅ (2026-12-17), obrazki czekają

Linki – ustalone w wywiadzie (decyzja 2026-12-13), zrobione: mapa, drzewko, szukanie (też „w adresie”), eksport .md, opis w `docs/obsluga.md`. Obrazki – później, osobnym zadaniem (najpierw `/wypytaj`).

- ✅ `[tekst](url)` i goły `https://…` (skrócony na mapie) – „tekst” w kolorze gałęzi, podkreślony. Klik zaznacza jak dotąd; Ctrl/Cmd+klik albo ↗ (tylko na zaznaczonym węźle) otwiera w nowej karcie (`noopener`); „Otwórz link” w menu, palecie i „Więcej” (kilka linków – lista). Ctrl+V adresu na zaznaczony fragment w edycji robi link.
- (później) `![opis](url)` – miniatura nad tekstem, szerokość najwyżej `ST.maxw`, wliczona do `fit()`; do wczytania obrazka miejsce zarezerwowane.
- Eksport PNG z obrazkiem z innej domeny może się nie udać – wtedy `info()` z wyjaśnieniem, nigdy cicha awaria.

### 4.3 Zadania ✅ (2026-12-17)

Ustalone w wywiadzie (decyzja 2026-12-17). Format `- [ ] tekst` / `- [x] tekst`, model `n.task?: 0 | 1`. Pole wyboru przed tekstem (i przed emotką); klik w pole odhacza; „Zadanie” (Ctrl+Enter, vim `t`) przełącza zwykły → `[ ]` → `[x]` → zwykły; „Otwórz link” przechodzi na Alt+Enter. Wykonane – przygaszone i przekreślone. Rodzic z zadaniami w dzieciach pokazuje „3/5”. Przełączenie da się cofnąć. Terminy – rozszerzenie 8.3.

### 4.4 Tagi i filtrowanie ✅ (2026-12-20)

Tag: `(^|\s)#[\p{L}\d_-]+` (flaga `u`), nie wewnątrz URL; wyświetlany jako pigułka w kolorze gałęzi. Klik w tag albo `:tag nazwa` włącza filtr: węzeł z tagiem **i jego potomkowie** pełnym kolorem, reszta przygaszona (ok. 0,25), układ bez zmian (decyzja 2026-11-26). `:tag` bez argumentu albo Esc wyłącza. Szczegóły z wywiadu 2026-12-20 (`docs/decyzje.md`): Ctrl+klik w pigułkę, „Filtruj tag” (Ctrl+Shift+F, vim `#`), jeden tag naraz, „#tag ✕” na górnym pasku, lista tagów w palecie.

### 4.5 Tryb skupienia ✅ (2026-12-20)

**Ustalenia z wywiadu 2026-12-20 w `docs/decyzje.md` – mają pierwszeństwo przed opisem niżej** (m.in. węzeł stoi jak korzeń, przodkowie tylko w ścieżce pod paskiem; Ctrl+E). `f` i `:focus` włączają i wyłączają, Esc wyłącza. Widać tylko ścieżkę od korzenia i poddrzewo zaznaczonego węzła; reszta ukryta i nie zajmuje miejsca (stan widoku, nie zapisuje się do pliku). Wejście i wyjście – istniejące sprężyny i „duchy”. Na pasku górnym klikalna ścieżka „Projekt › Marketing › Strona www” (decyzja 2026-11-26): klik przenosi skupienie.

### 4.6 Widok Markdown na żywo ✅ (2026-12-20)

**Ustalenia z wywiadu 2026-12-20 w `docs/decyzje.md` – mają pierwszeństwo przed opisem niżej** (m.in. mapa nadąża mimo linii, których nie pokaże; cały pobyt w .md = jeden krok cofania; pusty tekst nie zmienia mapy).

Dziś widok Markdown (`:text`) zmienia mapę dopiero przy zamknięciu, a linie, których mapa nie pokaże, wywołują pytanie (A.7). Zadanie: mapa dogania tekst w trakcie pisania (ok. 300 ms po ostatnim klawiszu, przez `snap()` – da się cofnąć), zaznaczenie zostaje na węźle o tej samej ścieżce. Dopóki są linie, których mapa nie pokaże, model się nie zmienia, a `info()` raz podaje numer pierwszej takiej linii. Testy: akapit nie zmienia mapy; po poprawce mapa się aktualizuje.

### 4.7 Szablony przy nowej mapie ✅ (2026-12-20)

**Ustalenia z wywiadu 2026-12-20 w `docs/decyzje.md` – mają pierwszeństwo przed opisem niżej** (m.in. szablon zastępuje mapę jak „Nowa mapa”, nie trafia obok; trzy warianty retrospektywy).

„Nowa mapa” i `:new` proponują pustą mapę albo 2–3 wbudowane szablony (SWOT, 5× Dlaczego, retrospektywa – zestaw potwierdź). Szablon trafia do bieżącego pliku jako nowa mapa. Własne szablony – etap 9.

### 4.8 `:lint` – sprawdzanie mapy

Lista problemów w trybie listy z 2.5, bez automatycznych poprawek: pusty węzeł, ten sam tekst u rodzeństwa, niepoprawny URL (tylko format), gałąź głębsza niż 7. Rozszerzenia dopisują reguły; pojedyncze reguły bez przełączników.

**Akceptacja etapu 4:** round-trip każdego rozszerzenia w `parser.spec.js`, testy interakcji, aktualne README i `HELP`.

## Etap 5 – Wygląd i animacje

5.1–5.6 bez przełączników (wyłącza je tylko `RM`); 5.7 zbiera zmiany wyglądu w motywy.

1. **Wyrastanie gałęzi:** krawędź `pathLength="1"` i `stroke-dashoffset` 1 → 0 przez ok. 200 ms; węzeł krycie 0 → 1 i skala 0,9 → 1 od ok. 60% czasu krawędzi; zwijanie – istniejące „duchy”. Test w `animation.spec.js` (`no-preference` i `reduce`).
2. **Lot kamery:** `go()`, skok do trafienia, `zz`, Shift+2 poza ekran – płynna zmiana `tx`, `ty` (i `k`) przez ok. 250 ms; ruch użytkownika przerywa lot.
3. **Ścieżka do korzenia:** krawędzie do zaznaczonego węzła z klasą `path` (odrobinę grubsze). Bez przyciemniania reszty.
4. **Licznik ukrytych:** zwinięty węzeł pokazuje „+N”. Musi dać się odróżnić od numeracji (5.8): licznik na końcu węzła, po stronie dzieci, numer przed tekstem.
5. **Poświata zaznaczenia:** `drop-shadow` w kolorze gałęzi zamiast ramki; poza eksportem. Pokaż „przed i po”.
6. **Ruch kreskami** tylko na krawędzi do miejsca upuszczenia przy przeciąganiu.
7. **Motywy mapy** (decyzja 2026-11-26, opcja C; prototyp `www/_prototyp/motywy/`). Wygląd zależy od **poziomu** (korzeń, poziom 1, głębsze), nigdy od węzła:
   - **Klasyczny** – dzisiejszy, domyślny;
   - **Minimalistyczny** – bez ramek i tła; duży pogrubiony korzeń; poziom 1 na grubej linii w kolorze gałęzi, głębsze mniejsze na cienkiej; linia gałęzi przechodzi w podkreślenie;
   - **Czytelny** – korzeń: ciemna pigułka; poziom 1: pigułka w kolorze gałęzi, tekst według luminancji; głębsze: jasne tło w kolorze gałęzi; większy tekst; kolanka z zaokrągleniem.

   Motyw to zestaw pól stylu: plik zapisuje tylko różnice od `DEF`, **bez klucza „motyw”**; panel rozpoznaje motyw po wartościach („Własny” po zmianie szczegółów); motyw nie zmienia palety. Nowe pola w `DEF` z wartościami dającymi dzisiejszy wygląd (np. `edgeStyle: 'round'`, grubość malejąca z poziomem, kształt węzła według poziomu). Testy w `style.spec.js`: każdy motyw ustawia swoje pola; „Klasyczny” zapisuje się bajt w bajt jak dziś; round-trip nowych pól. Organiczny i Odręczny – 7.5.
8. **Numeracja 🗳** (prośba użytkownika 2026-12-02; wzór: SimpleMind) – opcja wyglądu, **domyślnie wyłączona**, włączana i wyłączana w panelu wyglądu: numery 1, 1.1, 1.1.1 przed tekstem węzła, liczone w każdej mapie osobno, korzeń bez numeru. Numer to tylko rysunek – tekst węzła i jego linia w pliku bez zmian; w pliku najwyżej pole stylu (np. `num`), zapisywane tylko po włączeniu. Nie gryzie się z licznikiem ukrytych (5.4): numer przed tekstem, mniejszy i przygaszony, „+N” na końcu; zwinięcie nie przenumerowuje rodzeństwa. **Karta:** pełne numery czy tylko numer gałęzi (1–9 w kółku przy poziomie 1); czy w eksporcie SVG/PNG i Markdown (domyślnie: obrazek tak, Markdown nie). Testy: `style.spec.js` (round-trip, plik bez zmian po wyłączeniu), numer razem z „+N”.

## Etap 6 – Poprawki układów (`layout.js`)

Bez elkjs; zmiany wyglądu istniejących map – „przed i po” i pytanie.

1. **Upakowanie wielu map** w siatkę metodą „półek”, w kolejności z pliku, w proporcjach okna.
2. **Zwarty układ „w dół”:** gdy wszystkie dzieci są liśćmi – pionowo pod rodzicem. Bez nowej pozycji w menu.
3. _(opcjonalnie, zapytaj)_ **Kompaktowe drzewo** (Reingold–Tilford).
5. **Układ „wcięcia” w prawo i w lewo 🗳** (prośba użytkownika 2026-12-02; wzór: „Tree chart” z aplikacji z rynku; uchyla odrzucony „konspekt drzewiasty” – nowy powód: na wąskim ekranie telefonu mapa rośnie w dół, nie wszerz). Korzeń u góry, dzieci jedno pod drugim pod rodzicem, wcięte w prawo (albo w lewo); linia schodzi pionowo z rodzica i odbija poziomo do każdego dziecka, jak drzewo folderów. Dwie pozycje w menu układu z ikonami, `:layout`, `<!--layout:…-->` (**karta:** nazwy w pliku). Nawigacja: ↓ / ↑ po kolejnych węzłach jak w liście, → do pierwszego dziecka, ← do rodzica (do potwierdzenia); przeciąganie – miejsce upuszczenia jak w liście. Robić po R.6 (układ jako jeden opis) – inaczej to łatki w `arrow`, `edgeD`, `dnd.js`; rozważyć wcześniejsze R.6, bo wersja na telefon jest teraz pierwsza. Nazwa „wcięcia” robocza – nie „drzewo”, żeby nie mylić z widokiem drzewka (3.6). Testy: `layout.spec.js` (brak nakładania, wiele korzeni), `navigation.spec.js`.
6. **„W dół” z wcięciami ⏸** (do przegadania, 2026-12-02; wzór: SimpleMind) – korzeń i poziom 1 jak w „w dół”, pod każdym węzłem poziomu 1 jego gałąź we „wcięciach”. Bardzo zwarte na telefonie. Najpierw rozmowa: osobny układ, wariant 6.2 (dziś: tylko gdy wszystkie dzieci są liśćmi), czy przełącznik przy „w dół”. Po 6.5.

---

# ROZSZERZENIA (etap 8, domyślnie wyłączone)

**Przed startem zapytaj, które i w jakiej kolejności.** 8.1, 8.4, 8.5, 8.6 – odrzucone.

### 8.0 Lista rozszerzeń 🗳

Tabela `EXT` (id, nazwa, opis); czynności w `ACT` dostają pole `ext`, więc wyłączone rozszerzenie znika z menu, palety i pomocy bez osobnego kodu. Lista z przełącznikami w miejscu z 3.2. **Karta:** gdzie pamiętać włączone (pamięć przeglądarki czy plik). Wyłączone nie zmienia zapisu pliku. Testy: menu, paleta i pomoc w obu stanach; plik bez zmian.

### 8.10 Układy dodatkowe: oś czasu i ość ryby 🗳 (decyzja użytkownika 2026-12-02 – rozszerzenie, nie podstawa)

Przeniesione z etapu 9. Po R.6 i 8.0: każdy układ to osobny plik i wpis z polem `ext`, więc wyłączony znika z menu układu i palety. **Oś czasu** – korzeń z lewej (wariant: z prawej), dzieci w kolejności z pliku na poziomej osi, ich gałęzie nad i pod osią na przemian; wariant pionowy – oś w dół, gałęzie na przemian w lewo i w prawo (wzór: zrzut „Dissertation”). **Ość ryby** – korzeń jako głowa z prawej (wariant: z lewej), dzieci jako ości ukośne na przemian w górę i w dół, wnuki poziomo na ościach. Plik z takim układem przy wyłączonym rozszerzeniu: **karta** – włączyć samo czy pokazać w „w prawo” bez utraty `<!--layout:…-->`. Testy: `layout.spec.js`, plik bez zmian po wczytaniu.

### 8.2 Szukanie zaawansowane (wzór: KFind)

Wielkość liter (Aa) i wyrażenie regularne (.*); filtry `depth:2`, `in:folded`, `is:task`, `is:done`, `has:note`, `has:link`, `#tag`, `due:`; znajdź i zamień `:s/stare/nowe/` (poddrzewo) i `:%s/stare/nowe/g` (plik) – jeden krok cofania, `info('zamieniono N')`. Testy w `search.spec.js`.

### 8.3 Terminy zadań 🗳

Format Obsidian Tasks: `- [ ] tekst 📅 2026-12-01`; data jako pigułka, po terminie wyróżniona; wybór daty w menu. Zapytaj o `✅ data` przy odhaczaniu. Filtr `due:` i reguła `:lint`. Wyłączone – data widoczna jako zwykły tekst.

### 8.7 Tryb prezentacji (wzór: Xmind)

`:present`: slajd = węzeł w kolejności z pliku do wybranej głębokości (domyślnie 2); lot kamery (5.2), reszta przygaszona; układ bez zmian. → / Spacja / PageDown, ← / PageUp, Esc; na telefonie przesunięcie palcem; pełny ekran, jeśli dostępny. Stan widoku, nie zapisuje się.

### 8.8 Arkusz 🗳 (prośba użytkownika 2026-12-01)

Widok albo eksport mapy jako tabeli (np. poziomy jako kolumny). Przed budową wywiad: widok czy tylko eksport, edycja w tabeli, format eksportu.

### 8.9 Fiszki / test wiedzy 🗳 (prośba użytkownika 2026-12-01)

Nauka z mapy: węzeł jako pytanie, dzieci jako odpowiedź. Przed budową wywiad: skąd pytania, czy wynik się zapamiętuje (gdzie), tryb na telefonie.

---

# NA KONIEC (nadal PWA)

## Etap R – Przygotowanie kodu przed trudnymi funkcjami

Działanie i wygląd bez zmian: istniejące testy przechodzą bez zmian (wolno dopisywać), plik bajt w bajt, pomiar z A.2 przed i po; jedna zmiana = jeden commit.

- **R.1 Przegląd i plan ⏸** – miejsca, których dotknie etap X: `sel` (`ops.js`, `keys.js`, `menu.js`, `dnd.js`), kod zależny od `dir` (`lay`, `layD`, `edgeD`, `arrow`, upuszczanie w `dnd.js`, `LAY`), znaczniki w `serialize()`, przebudowa DOM w `render()`. Pokaż R.3–R.8 z oceną kosztu i potrzeby; niepotrzebne pomiń (zapis w `docs/decyzje.md`).
- **R.3 Stan w nazwanych obiektach** – zmienne globalne (`sel`, `tx`, `ty`, `k`, `dir`, `editing`, `dnd`…) w kilku obiektach (np. `view`, `doc`, `ui`); nazwy pokaż przed zmianą; jeden obiekt na commit; dalej zwykłe skrypty.
- **R.4 Zaznaczenie jako lista** (przygotowanie 7.1) – operacje z `ops.js` i przeciąganie przyjmują listę węzłów (na razie zawsze jeden). Zasady: węzeł i jego potomek naraz → tylko przodek; kolejność według pliku; jedna operacja = jeden krok cofania.
- **R.5 Znaczniki na końcu linii i identyfikator węzła** ✅ (2026-11-29: karta – ukryte komentarze, `docs/decyzje.md`) (przygotowanie 7.2, 7.3, 7.6) – jedna funkcja odczytu (dowolna kolejność) i zapisu (stała kolejność) znaczników; trwały identyfikator węzła, w pliku tylko tam, gdzie potrzebny. **Karta:** zapis identyfikatora (`^abc123` jak w Obsidianie albo `<!--id:abc123-->`; zasada 0.18) i relacji z kierunkiem strzałek. Testy: identyfikator przeżywa przeniesienie, cofanie, ponowienie, wycięcie i wklejenie; kopia dostaje nowy.
- **R.6 Układ jako jeden opis** (przygotowanie 6.4, 7.3, 7.5) – np. `LAYOUTS.right = { lay, edge, nav, drop, name, icon }`; najpierw 4 istniejące układy bez zmian działania.
- **R.7 Warstwy rysowania** (przygotowanie 7.2–7.6) – pod krawędziami, krawędzie, węzły, nad węzłami; każda warstwa mówi, czy trafia do eksportu.
- **R.8 Rysowanie bez przebudowy całej mapy** – tylko jeśli pomiar pokaże potrzebę; aktualizacja według `data-id`; nie ruszaj własnego wykrywania dwukliku (`CLAUDE.md`).

## Etap X – Trudne funkcje (od najmniej ryzykownej)

Każde zadanie zaczyna się od sprawdzenia, czy przygotowanie z R jest gotowe; zamiast obejścia – wróć do R.

- **7.7 Grupy węzłów ⏸ 🗳** (prośba użytkownika 2026-11-29; 7.1, R.5, R.7) – zaznaczenie kilku węzłów (7.1) i pokazanie ich razem jako **grupy**: wspólny obrys albo tło za węzłami, opcjonalnie nazwa grupy; klik w grupę zaznacza wszystkie jej węzły. Najpierw wywiad (`/wypytaj`): czy grupa jest trwała (zapis w pliku – karta, np. `<!--grp:g1-->` na końcu linii węzła) czy tylko chwilowa (stan widoku); czy obejmuje dowolne węzły, czy tylko gałąź / sąsiednich braci (dowolne – obrys może nachodzić na inne węzły, układ się nie zmienia); kolor – kolor gałęzi czy własny. Zastępuje „granice (obrys gałęzi)” z etapu 9. To nie „grupowanie według tagu” (odrzucone) – do tego jest filtr tagu 4.4. W eksporcie. Testy: `group.spec.js`, strażnik formatu w `parser.spec.js`.
- **7.4 Minimapa** (R.7) – podgląd pliku z prostokątem widoku, klik i przeciąganie przesuwa widok; pojawia się sama, gdy mapa się nie mieści; nie na telefonie, nie w pliku, nie w eksporcie.
- **7.1 Zaznaczanie wielu węzłów** (R.4) – Shift+klik, vim `v` + ruch, lasso Shift+przeciąganie tła; gest na dotyku ustal. Operacje: usuń, kopiuj / wytnij, przeciągnij, zwiń / rozwiń, wsuń / wysuń, przełącz zadanie. `sel` zostaje głównym węzłem, lista (np. `msel`) – do słowniczka w `CLAUDE.md`. Testy: `multiselect.spec.js`, `dnd.spec.js`.
- **7.5 Motywy Organiczny i Odręczny** (R.6, R.7) – Organiczny: koła malejące od korzenia, grube gałęzie zwężające się, krzywe od środka do środka. Odręczny: drżące podwójne linie (stałe dla węzła, także w eksporcie), kreskowanie, owal / prostokąt / kreska według poziomu. **Karta (czcionka):** darmowa czcionka odręczna (np. Excalifont, OFL) – rozmiar, licencja, plik w `www/` i `sw.js`.
- **6.4 Układ radialny** (R.6) – osobny plik i wpis; `:layout radial`, `<!--layout:radial-->`; korzeń w środku, poziomy na okręgach, kąt poddrzewa proporcjonalny do liczby liści (Eades), promień rośnie do braku nakładania; tekst poziomo; nawigacja → na zewnątrz, ← do środka, ↑ / ↓ po kącie; przeciąganie i wiele korzeni. Wzór wyglądu (zrzut „Orbital Station”, 2026-12-02): radialny z motywem Organiczny (7.5) – korzeń jako duże koło w środku, poziom 1 jako kółka na okręgu, głębsze mniejsze na zewnątrz; to pokrywa warianty orbitalne i „bąbelkowe”, bez osobnych układów. Testy: `layout.spec.js`, `navigation.spec.js`.
- **7.2 Relacje** (R.5, R.7) – **część zrobiona 2026-11-29** (wcześniej, z 3.7): zapis, rysowanie ze strzałką, „Połącz” z „+”, „Usuń połączenia” w menu podręcznym, usunięcie celu usuwa; „Połącz z…” i „Usuń połączenia” w `ACT` ze skrótami (3.8); **zostaje:** etykieta, „W obie strony” / „Odwróć kierunek”. Pierwotny opis: zakrzywiona przerywana linia ze strzałką i etykietą, neutralny kolor, Bézier bez omijania przeszkód, **bez uchwytów**; domyślnie w jedną stronę, w menu „W obie strony” i „Odwróć kierunek”. „Połącz z…” w menu i palecie, potem wybór celu (`info('wybierz węzeł docelowy, Esc anuluje')`). Zawsze widoczne; w skupieniu tylko między widocznymi. Przeniesienie nie zrywa, usunięcie celu usuwa (cofnięcie przywraca). W eksporcie.
- **7.3 Klamra podsumowania 🗳** (7.1, R.5–R.7) – klamra przy kilku sąsiednich braciach z krótkim tekstem, bez dzieci; „Podsumuj” z zaznaczenia; zajmuje miejsce w układzie; co przy przeniesieniu lub usunięciu brata – ustal. **Karta:** zapis w pliku. W eksporcie.
- **7.6 Kartka 🗳** (R.5, R.7) – swobodna ramka z tekstem (legenda, tl;dr), dowolnie wiele, miejsce liczone od korzenia jej mapy; pasek edycji wstawia znaczniki Markdown. „Nowa kartka” w menu mapy i palecie. **Karta:** zapis czytelny w innym edytorze, niemylący się z węzłami ani z pominiętymi liniami. W eksporcie.

## Etap P – Poprawki wydajności

Tylko to, co przekracza progi z A.2, od najwolniejszego miejsca; osobny commit z pomiarem „przed i po”; działanie i wygląd bez zmian. Cel: 500 węzłów płynnie, także na telefonie (1000 nie jest celem).

---

# PO PWA – inne platformy

Zaczynamy dopiero, gdy użytkownik uzna PWA za gotową. **Pierwsza karta decyzji:** narzędzie i jego najnowsza wersja (np. Capacitor), wymagania Google Play co do wersji Androida (API), rozmiar narzędzi. Ustalone wcześniej: `appId` `io.github.piotrszostak.mindme`, nazwa pod ikoną „mindme” (decyzja 2026-11-26). Capacitor 6 usunięto z projektu 2026-11-27 (przy nim `npm audit` zgłaszał 5 ostrzeżeń, a szablon budował pod API 34, którego Google Play już nie przyjmuje). Czytaj dokumentację dla wybranej wersji.

- **T.2 Pierwszy APK 🗳** – biblioteka i `npx cap add android`; co z `android/` trafia do gita – według dokumentacji, klucze podpisu tylko w plikach z `.gitignore`. Narzędzia to 2–4 GB – zapytaj przed instalacją (A – sama linia poleceń i Java 17, polecana; B – Android Studio; C – APK w CI, inny klucz przy każdym budowaniu). W WebView sprawdź `/na-telefonie`: wklejanie, przytrzymanie, przeciąganie, klawiaturę ekranową.
- **T.3 Pliki na Androidzie** – systemowe okienka „Otwórz” i „Zapisz”, aplikacja pamięta plik i sama do niego zapisuje (wzór: Markor; bez przeglądarki plików). Biblioteka – karta (opcje, rozmiar, licencja, data wydania); bez budowania – wtyczka przez `Capacitor.Plugins`. Ochrona przed nadpisaniem jak w A.7.
- **T.4 „Udostępnij” do mindme** – udostępniony tekst to nowa mapa na końcu otwartego pliku, zaznaczona, ze strukturą jak przy wklejaniu (2.2); da się cofnąć. W PWA `share_target` w manifeście (Firefox na Androidzie go nie obsługuje – sprawdź inne przeglądarki), w APK wtyczka – karta biblioteki.
- **Aplikacja na Linuksa (Tauri)** – usunięta w A.5; wraca razem z `src-tauri/`, jeśli użytkownik poprosi.

---

## Etap 9 – Później (tylko na prośbę użytkownika)

- Import notatki Markdown (np. z Obsidiana) jako nowa mapa – nagłówki i listy to węzły, akapity, tabele i kod to notatki (wymaga 4.1); oryginał nietknięty.
- Eksport mapy jako dokument (nagłówki i akapity; wzór: Gingko Writer).
- Szybkie wpisywanie pomysłów; eksport i import PDF / OPML / FreeMind / Xmind; AI; historia wersji; współpraca na żywo (zob. 0.10).
- Układ dla jednej gałęzi (`<!--layout:nazwa-->` na końcu linii węzła); granice (obrys gałęzi) – przeniesione do 7.7; oś czasu i ość ryby – przeniesione do 8.10.
- Eksport do Mermaid `mindmap` i do jednego pliku HTML ze zwijaniem (jak Markmap).
- Z Workflowy: stała ścieżka nad mapą, ukrywanie wykonanych zadań, węzły lustrzane. Z Freeplane i Logseq: style warunkowe, pola `klucz:: wartość`.
- Własne szablony z wybranego folderu.

## Odrzucone (nie proponuj ponownie)

- Burza mózgów z licznikiem i głosowaniem (aplikacja dla jednej osoby).
- Pełna zgodność z notatkami Obsidiana z przełącznikiem (zastąpiona ochroną: frontmatter zostaje, pominięte linie są liczone; import w etapie 9).
- Kalkulator w palecie; ranking palety według częstości (zostaje „5 ostatnio użytych”); paleta dla zaawansowanych (prefiksy `@`, `#`, własne komendy); osobne szukanie węzłów w palecie (jest 2.5).
- Zoom kontekstowy (węzły znikające przy oddalaniu); układ grawitacyjny z `<!--pin-->` (układ „konspekt drzewiasty” wrócił 2026-12-02 jako „wcięcia”, 6.5).
- Układy „schemat organizacyjny w górę” (lustro „w dół”, mały pożytek) i „mapa pojęć” (swobodne rozmieszczenie – nie pasuje do pliku Markdown) (2026-12-02).
- Osobne przełączniki wyglądu (są motywy 5.7); wygląd pojedynczego węzła; zdjęcie w tle mapy; uchwyty do wyginania relacji; „+” po najechaniu myszą.
- Mechanizm wtyczek (wystarczy lista z flagami 8.0); grupowanie według tagu; folder jako vault, `[[wikilinki]]` i linki zwrotne (do tego jest Obsidian); ukryte aliasy klawiszy na przyszłość.
- Przeglądarka plików na Androidzie (wystarczą systemowe okienka); drzewko obok mapy (drzewko to osobny widok 3.6).

## Rozszerzenia formatu pliku

Każde wymaga karty decyzji (🗳) i zasady 0.18. Kolejność znaczników na końcu linii ustala R.5 (dziś tylko `<!--c-->`); parser przyjmuje je w dowolnej kolejności, zapis zawsze w tej samej.

| Zapis                                                             | Znaczenie                                     | Zadanie       |
| ----------------------------------------------------------------- | --------------------------------------------- | ------------- |
| frontmatter `---` … `---` na początku pliku                       | zachowany bez zmian, niewidoczny na mapie     | ✅ 2026-11-25 |
| wcięta linia tuż pod `- węzeł`                                    | dalszy ciąg tekstu węzła (Ctrl+Enter)         | ✅ 2026-11-25 |
| cytat `>` pod `- węzeł`                                           | notatka                                       | 4.1           |
| `[tekst](url)`, `![opis](url)`                                    | link, obrazek                                 | 4.2           |
| `- [ ] …` / `- [x] …`                                             | zadanie                                       | 4.3           |
| `#tag` w tekście                                                  | tag                                           | 4.4           |
| nowe pola w `<!--style:{…}-->`                                    | motywy mapy                                   | 5.7, 7.5      |
| `<!--layout:radial-->`                                            | układ radialny                                | 6.4           |
| `<!--id:k3-->`, `<!--rel:m7-->` na końcu linii (2026-11-29)        | relacje                                       | R.5, 7.2      |
| przynależność do grupy (do ustalenia, może tylko stan widoku)     | grupa węzłów                                  | 7.7           |
| klamra przy kilku braciach (do ustalenia)                         | podsumowanie                                  | 7.3           |
| kartka z miejscem liczonym od korzenia (do ustalenia)             | kartka                                        | 7.6           |
| `📅 RRRR-MM-DD` (może też `✅ RRRR-MM-DD`)                        | termin zadania (rozszerzenie)                 | 8.3           |
