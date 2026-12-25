# Słownik pojęć

Jedna nazwa na jedno pojęcie – w interfejsie, w planie (`ROADMAP.md`), w dokumentacji i w rozmowie. Nowe pojęcie dopisz tutaj, zanim pojawi się w interfejsie albo w planie. Skróty nazw w kodzie (`sel`, `tx`…) opisuje „Słowniczek stanu” w `CLAUDE.md`.

## Mapa i jej części

| Pojęcie               | Znaczenie                                                                                            | W kodzie                                                    |
| --------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| plik                  | jeden plik `.md`; może zawierać kilka map                                                            | `parse`, `serialize`                                        |
| mapa                  | korzeń z całym drzewem; „Nowa mapa” zastępuje ją pustą albo szablonem, „Dodaj korzeń” dokłada obok    | dziecko `root`                                              |
| szablon               | gotowa mapa do wyboru w „Nowa mapa” (SWOT, 5 Whys, Retrospective); nazwa po angielsku, węzły po polsku; rozszerzenie „Szablony map” (`tpl`) | `TPL`, `newMapPick`                                         |
| korzeń                | najwyższy węzeł mapy (`# tytuł` w pliku)                                                             | `root.children[i]` – sam `root` to niewidoczny kontener map |
| węzeł                 | jeden punkt mapy (`- tekst` w pliku)                                                                 | `MapNode`                                                   |
| gałąź                 | węzeł razem ze wszystkimi potomkami („Kopiuj gałąź”)                                                 |                                                             |
| kolor gałęzi          | kolor głównej gałęzi (poziom 1), dziedziczony przez jej potomków                                     | `COL`                                                       |
| rodzic, dziecko, brat | brat to węzeł o tym samym rodzicu; wszyscy razem to rodzeństwo („Między rodzeństwem”)                |                                                             |
| poziom                | odległość od korzenia: korzeń = 0, główne gałęzie = 1 (`z1`…`z9`)                                    |                                                             |
| linia                 | połączenie rodzica z dzieckiem („Grubość linii”, „Kształt linii” w grupie „Połączenia” panelu wyglądu); w planie i kodzie także „krawędź” | `edgeD`                                                     |
| układ                 | rozmieszczenie mapy: w prawo, w lewo, na obie strony, w dół; później radialny (6.4), „wcięcia” (6.5, nazwa robocza – nie „drzewo”, bo to widok 3.6); w rozszerzeniu oś czasu i ość ryby (8.10) | `dir`, `LAY`                                                |
| numeracja             | opcja wyglądu: numery 1, 1.1, 1.1.1 przed tekstem węzła; tylko rysunek, tekst węzła bez zmian (5.8)  |                                                             |
| licznik ukrytych      | „+N” na końcu zwiniętego węzła – ile węzłów schowano (5.4); nie mylić z numeracją ani z licznikiem vim |                                                             |

## Treść węzła

| Pojęcie               | Znaczenie                                                                                 | Zadanie |
| --------------------- | ----------------------------------------------------------------------------------------- | ------- |
| tekst węzła           | może mieć kilka linii (Ctrl+Enter w edycji)                                               | ✅      |
| notatka do węzła      | dłuższy tekst pod węzłem (`>` w pliku), na mapie ikona 📝; **nie mylić z kartką**         | 4.1     |
| zadanie (pole wyboru) | węzeł z polem wyboru (`- [ ]` / `- [x]`); gdy chodzi o punkt planu, mów „zadanie z planu” | 4.3     |
| tag                   | `#słowo` w tekście węzła                                                                  | 4.4     |
| filtr tagu            | przygasza węzły bez wybranego tagu; tag działa na całą gałąź; układ się nie zmienia       | 4.4     |
| link, obrazek         | `[tekst](url)`, `![opis](url)` w tekście węzła                                            | 4.2     |

## Elementy poza drzewem

| Pojęcie             | Znaczenie                                                                                  | Zadanie |
| ------------------- | ------------------------------------------------------------------------------------------ | ------- |
| relacja             | przerywana strzałka między dwoma dowolnymi węzłami, z etykietą; w jedną stronę albo w obie | 7.2     |
| identyfikator węzła | krótka trwała nazwa węzła w pliku (`<!--id:k3-->`), tylko gdy węzeł ma relację; kopia dostaje nowy węzeł bez niej | R.5 |
| klamra podsumowania | klamra przy kilku sąsiednich braciach z krótkim tekstem, bez dzieci                        | 7.3     |
| granice             | obrys wokół gałęzi                                                                         | etap 9  |
| kartka              | swobodna ramka z tekstem (legenda, tl;dr, strona tytułowa); przesuwa się razem z mapą      | 7.6     |

## Wygląd

| Pojęcie             | Znaczenie                                                                                                                                                           | W kodzie         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| styl mapy           | wszystkie ustawienia z panelu „Wygląd mapy”; plik zapisuje tylko różnice od domyślnych (`<!--style:…-->`)                                                           | `ST`, `DEF`      |
| motyw mapy          | gotowy zestaw wartości stylu, wygląd według poziomów: Klasyczny, Minimalistyczny, Czytelny (5.7), Organiczny, Odręczny (7.5); samo „motyw” znaczy zawsze motyw mapy |                  |
| tło w kropki       | kropki pod mapą, jadą wolniej niż mapa (paralaksa); ustawienie urządzenia w menu ☰ (`:dots`), nie motyw i nie styl mapy | `#dots`, `mm.dots` |
| głębia tła         | to, że kropki tła jadą wolniej niż mapa (w kodzie: paralaksa); przełącznik w menu ☰ (`:depth`), ustawienie urządzenia; wyłączona – kropki jadą razem z mapą. W interfejsie nie piszemy „paralaksa” | `mm.depth`, `data-depth` |
| tryb jasny / ciemny | wygląd całej aplikacji („Tryb jasny / ciemny”, `:theme`); nie zapisuje się w pliku mapy; nie nazywaj go „motywem”                                                   | `mm.theme`       |
| paleta kolorów      | zestaw kolorów gałęzi (grupa „Kolory” w panelu); zawsze z dopowiedzeniem „kolorów”, bo samo „paleta” myli się z paletą komend                                      | `PAL0`, `mm.pal` |

## Ekran i obsługa

| Pojęcie                                 | Znaczenie                                                                                                                                                                        | W kodzie              |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| widok                                   | co zajmuje ekran: mapa, „Widok Markdown” (w planie też „.md”), „Drzewko” (3.6 – mapa jako wcięta lista; nie „konspekt”); przesuwanie i zoom mapy to „przesunięcie” i „przybliżenie” – w nowych tekstach nie „widok” | `tv`, `trv`; `tx`, `ty`, `k` |
| tryb (na pasku stanu)                   | NORMAL – mapa, INSERT – edycja tekstu, COMMAND – komenda „:”, TEKST – widok Markdown (na komputerze z dopiskiem trybu vim edytora: TEKST · VIM / INSERT / VISUAL)                                                                                             | `setMode`             |
| tryb skupienia                          | widać tylko gałąź węzła w centrum skupienia (stoi jak korzeń); przodkowie w klikalnej ścieżce pod górnym paskiem (4.5); czynność „Skup się”; osobno: tryb prezentacji (8.7) |                       |
| sprawdzanie mapy                        | czynność „Sprawdź mapę” (`:lint`, 4.8): lista problemów „Sprawdzanie mapy (N)” w trybie listy palety; problem = „uwaga”, brak problemów = „Bez uwag”; nie „lint” w interfejsie | `LINT`, `lintList` |
| łączenie (wybór celu)                   | po „Połącz z…”: źródło w przerywanej ramce, klik albo dotknięcie węzła tworzy relację; Esc, „Anuluj” albo klik w tło przerywa (3.8) | `pick`, `linkPick` |
| zaznaczenie                             | zaznaczony węzeł; później zaznaczanie wielu węzłów (7.1)                                                                                                                         | `sel`                 |
| grupa węzłów                            | kilka węzłów pokazanych razem (wspólny obrys albo tło, może z nazwą); klik w grupę zaznacza wszystkie; szczegóły z wywiadu (7.7); **nie mylić z gałęzią ani z filtrem tagu** |                       |
| edycja                                  | zmiana tekstu w samym węźle                                                                                                                                                      | `editing`, `edId`     |
| zwinięcie / rozwinięcie                 | ukrycie dzieci węzła; na mapie „…” na końcu tekstu, w pliku `<!--c-->`                                                                                                           | `collapsed`           |
| przeciąganie, miejsce upuszczenia       | przenoszenie gałęzi myszą albo palcem; miejsce upuszczenia to puste miejsce, które otwiera się w mapie                                                                           | `dnd`, `ph`           |
| przycisk „+”                            | jeden przy zaznaczonym węźle, po stronie dzieci: klik dodaje dziecko (3.4)                                                                                                                       |                       |
| pasek górny, pasek stanu                | przyciski u góry; wąski pasek z trybem (NORMAL…) i komunikatami pod mapą – tylko na komputerze (na telefonie od 2026-11-30 go nie ma) | `hint`, `info`        |
| nazwa pliku, kropka zapisu              | na górnym pasku telefonu napis z nazwą otwartego pliku (bez pliku – tytuł pierwszego korzenia + „.md”) i kolorowa kropka stanu zapisu: zapisano w pliku, tylko w przeglądarce, zmiany czekają, nie zapisano; stuknięcie pokazuje opis | `#fn`, `saveK`, `dotSync` |
| dymek komunikatu                        | na telefonie komunikat z paska stanu na ok. 3 s nad dolnym paskiem; napis łączenia zostaje do końca wybierania celu | `toast` |
| pasek edycji linii, „Zwiększ / Zmniejsz” | pasek czynności w widoku .md (na telefonie na dole: Punkt, Zwiększ, Zmniejsz, W górę, W dół, Usuń, Cofnij); „Zwiększ / Zmniejsz wcięcie” dodaje / zdejmuje jeden poziom wcięcia (Tab / Shift+Tab) – nie „Wsuń / Wysuń” | `MDA` (mdbar.js) |
| dolny pasek telefonu  | czynności zaznaczonego węzła na telefonie (≤ 600 px): pasek u dołu ekranu w trzech trybach – mapa, węzeł, łączenie; podczas edycji węzła schowany (3.3 krok 6, 3.8, układ 2026-11-30); przyciski: Dodaj, Wklej, Edytuj, Połącz, Usuń, Więcej; „Dodaj” / „Wklej” przy zaznaczeniu rozwijają Brat / Dziecko, bez zaznaczenia od razu tworzą nowy korzeń; „Więcej” – panel od dołu nad paskiem (tytuł, uchwyt, ✕ – jak „Wygląd mapy”) z czynnościami węzła spoza paska i sekcją „Mapa” (Układ – rozwija nad sobą rząd 4 kafelków, Dopasuj, Zwiń / Rozwiń wszystko, Wygląd mapy), ten sam panel otwiera przytrzymanie tła i węzła (2026-12-02, 2026-12-04); pasek nad węzłem na komputerze usunięty 2026-11-29 | `pbar` |
| menu ☰, menu podręczne, menu układu     | menu aplikacji (dawniej „…”: plik, eksport, tryb, pomoc); menu węzła albo tła (prawy przycisk, przytrzymanie, klawisz Menu); wybór układu                                                          | `moreMenu`, `ctxMenu` |
| panel „Wygląd mapy”                     | panel stylu mapy w grupach (Tekst, Węzły, Połączenia, Odstępy, Kolory; później Motyw): na komputerze z prawej, na telefonie od dołu do połowy ekranu, nagłówkiem przeciągany na cały ekran                                                                                                                                               | `side.js`             |
| polecenie / czynność                    | jedna rzecz do zrobienia z nazwą, skrótami i komendą; w interfejsie „polecenie”, w kodzie i planie „czynność”                                                                    | `ACT`                 |
| paleta komend                           | pole „Szukaj w mapie lub wpisz polecenie…” w górnym pasku (Ctrl+K, `/`, Ctrl+F, `:`; od 3.3) – węzły i czynności; czynność `pal` nadal nazywa się „Wszystkie polecenia…”                | `openPal`             |
| komenda „:”                             | polecenie wpisane w palecie po dwukropku, np. `:w`, `:layout down`                                                                                                               | `exec`                |
| szukanie, trafienie, lista trafień      | Ctrl+F albo `/`, zawsze bez polskich znaków i wielkości liter; trafienie to znaleziony węzeł; lista trafień – wszystkie naraz pod polem szukania (Alt+Enter, 2.5; przycisk „wszystkie” usunięty w 3.3) | `search`, `jump`, `hitList` |
| tryb listy (palety)                     | paleta z węzłami albo innymi pozycjami zamiast poleceń, z tytułem nad listą: lista trafień (2.5), „Przenieś do…” (2.7), `:lint` (4.8)                                           | `openList`            |
| przenieś do…                            | przeniesienie zaznaczonej gałęzi jako ostatniego dziecka węzła wybranego z listy (Ctrl+M, `m`, `:m`, menu podręczne; 2.7); lista pomija samą gałąź i jej potomków | `moveList`, `moveTo` |
| ścieżka (od korzenia)                   | przodkowie węzła od korzenia mapy, „Mapa › Projekt”; na liście trafień drobnym tekstem pod węzłem; w trybie skupienia – klikalna na pasku górnym (4.5)                          | `nodeItems`           |
| skrót zwykły / skrót vim / ukryty alias | każda czynność ma skrót zwykły i vim; ukryty alias działa, ale nie ma go w pomocy, menu ani README                                                                               | `normal()`            |
| prefiks, licznik (vim)                  | prefiks – pierwszy klawisz skrótu z dwóch (`z`, `g`, `y`, `d`, np. `z` w `za`); licznik – liczba przed skrótem, np. `3` w `3j` (trzy razy)                                       | `pend`, `cnt`         |
| dymek podpowiedzi                       | okienko w lewym dolnym rogu, nad paskiem stanu: po prefiksie albo liczniku i chwili bez kolejnego klawisza pokazuje dalsze klawisze i nazwy czynności (2.6, „which-key”)        | `whichkey.js`, `#wk`  |

## Zapis i schowek

| Pojęcie           | Znaczenie                                                                                | W kodzie |
| ----------------- | ---------------------------------------------------------------------------------------- | -------- |
| autozapis         | zapis po każdej zmianie w pamięci przeglądarki; w Chrome i Edge także do otwartego pliku | `mm.md`  |
| karta (przeglądarki) | karta albo okno aplikacji z tą samą mapą; zapis z innej karty nie znika po cichu („Mapę zmieniono w innej karcie”); nie mylić z kartą decyzji | `toStorage`, `lsLast` |
| plik zmieniony na dysku | otwarty plik zmieniony przez inny program (np. Syncthing); przy niezapisanych zmianach – pytanie, a zapis do pliku czeka | `diskAsk`, `fhConflict` |
| zapis             | zapis do pliku (Ctrl+S, `:w`)                                                            |          |
| schowek aplikacji | gałąź skopiowana w aplikacji (`p` / `P`)                                                 | `yank`   |
| schowek systemowy | tekst z innych aplikacji (Ctrl+V)                                                        |          |
| frontmatter       | blok `---` … `---` na początku pliku; zachowany bez zmian, niewidoczny na mapie          |          |
| pominięte linie   | linie pliku, których mapa nie pokazuje; plik z nimi nie zapisuje się sam                 |          |
| eksport           | obraz mapy (SVG albo PNG) albo „.md bez znaczników” – czysta lista bez `<!--…-->`                                                                 |          |
| „Udostępnij”      | tekst wysłany do mindme z innej aplikacji na telefonie (T.4)                             |          |

## Plan i praca

| Pojęcie                 | Znaczenie                                                                                                                   |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| etap, zadanie z planu   | punkty `ROADMAP.md` (np. etap X, zadanie 3.4)                                                                               |
| karta decyzji (🗳)       | 2–3 opcje ze skutkiem, kosztem i rekomendacją; wybór trafia do `docs/decyzje.md`                                            |
| podstawa / rozszerzenie | podstawa jest zawsze włączona; rozszerzenie (etap 8) jest domyślnie wyłączone i ma przełącznik na liście „Rozszerzenia” (☰, `:ext`; w kodzie `EXT`, `mm.ext`)     |
| wtyczka                 | tylko biblioteka Capacitora (np. pliki na Androidzie); funkcja z przełącznikiem to rozszerzenie – mechanizmu wtyczek nie ma |
| prototyp                | kod na próbę w `www/_prototyp/` (poza gitem), wyrzucany po decyzji                                                          |
| bramka                  | `npm run verify` uruchamiany przed każdym commitem                                                                          |

## Nazwy z innych aplikacji

| U nich                                                                        | U nas                                 |
| ----------------------------------------------------------------------------- | ------------------------------------- |
| topic (SimpleMind, Xmind), block (Logseq), headline (Org-mode), card (Gingko) | węzeł                                 |
| theme (Xmind)                                                                 | motyw mapy                            |
| dark mode, theme (jasny / ciemny)                                             | tryb jasny / ciemny                   |
| summary (Mind Elixir, Xmind)                                                  | klamra podsumowania                   |
| boundary (Xmind)                                                              | granice                               |
| relationship, arrow (Xmind, Mind Elixir)                                      | relacja                               |
| note, sticky note (Whimsical)                                                 | kartka                                |
| note (Xmind, MindNode)                                                        | notatka do węzła                      |
| hoist, zoom in, narrow (Workflowy, Logseq, Org-mode)                          | tryb skupienia                        |
| refile (Org-mode)                                                             | przenieś do…                          |
| command palette                                                               | paleta komend („Wszystkie polecenia”) |
| vault (Obsidian)                                                              | — (odrzucone)                         |
