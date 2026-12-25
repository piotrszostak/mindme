# mindme – instrukcja obsługi

Aplikacja: **https://piotrszostak.github.io/mindme/** (w Chrome lub Edge _Zainstaluj aplikację_, na Androidzie _Dodaj do ekranu głównego_ – działa wtedy offline). Przykładową mapę wczytasz z [`przyklad.md`](przyklad.md) (menu `…` → _Otwórz plik…_). Uruchomienie u siebie i rozwój: [`CONTRIBUTING.md`](../CONTRIBUTING.md).

## Zapis

Mapa zapisuje się automatycznie w pamięci przeglądarki. _Zapisz_ (Ctrl+S) zapisuje ją do pliku. W Chrome i Edge zapis trafia bezpośrednio do otwartego pliku, w pozostałych przeglądarkach plik jest pobierany. Gdy otwarty plik zmieni się na dysku (np. przez Syncthing), mapa bez niezapisanych zmian wczytuje go sama, a z nimi – pyta: zapisać jako nowy plik, wczytać z dysku czy nadpisać. Tak samo przy mapie zmienionej w innej karcie.

## Obsługa

|                      | Mysz                    | Dotyk                          |
| -------------------- | ----------------------- | ------------------------------ |
| zaznacz              | klik                    | stuknięcie                     |
| edytuj tekst         | dwuklik węzła           | podwójne stuknięcie węzła      |
| menu podręczne       | prawy przycisk          | przytrzymanie (węzła albo tła) |
| nazwa ikony u góry   | najechanie              | przytrzymanie ikony            |
| odznacz              | dwuklik tła             | stuknięcie tła                 |
| przenieś gałąź       | przeciągnij węzeł       | przeciągnij węzeł              |
| przesuń widok / zoom | przeciągnij tło / kółko | przeciągnij tło / dwa palce    |

**Przenoszenie:** węzeł upuszczony na środku innego węzła zostaje jego dzieckiem, a upuszczony przy jego górnym lub dolnym brzegu (w układzie „dół” – lewym lub prawym) staje się bratem przed nim lub za nim. Esc anuluje przeciąganie, Ctrl+Z cofa przeniesienie.

**Edycja w węźle:** Enter lub Esc zatwierdza, a kolejny Enter dodaje brata. Tab zatwierdza i dodaje dziecko. Ctrl+Enter wstawia nową linię w tekście węzła. Ctrl+. albo przycisk 😊 wstawia emoji.

**Widok .md:** pasek nad tekstem (na telefonie na dole ekranu, nad klawiaturą; szukanie w tekście pod lupą w prawym górnym rogu) działa na liniach z kursorem albo zaznaczeniem: Ctrl+Shift+K usuwa całą linię, Alt+↑ / Alt+↓ przenoszą ją w górę / w dół, Tab / Shift+Tab (przyciski „Zwiększ” / „Zmniejsz”) zwiększają / zmniejszają wcięcie o 2 spacje, „Wklej” wstawia tekst ze schowka (na telefonie bez przycisku – przytrzymaj tekst i wybierz „Wklej”), na telefonie „Cofnij” z prawej strony paska cofa ostatnią zmianę, Enter na linii listy dodaje nowy punkt (na pustym punkcie kończy listę), Ctrl+F szuka w tekście (Enter / Shift+Enter – następne / poprzednie trafienie). Ctrl+Z cofa każdą z tych zmian. Mapa zmienia się w tle w trakcie pisania (ok. 0,3 s po ostatnim klawiszu), autozapis też; linia, której mapa nie pokaże (np. zwykły akapit), nie zatrzymuje reszty – pasek stanu (na telefonie dymek) raz podaje jej numer, a przy wyjściu z widoku pada pytanie. Pusty tekst mapy nie zmienia. Po powrocie do mapy Ctrl+Z cofa całą edycję w .md naraz. Ctrl+S zapisuje. Na telefonie Esc wraca do mapy; na komputerze Esc przechodzi do trybu vim, a do mapy wraca `:q` albo przycisk „Mapa” u góry.

**Drzewko** (rozszerzenie – włącz w ☰ › Rozszerzenia; wyłączone: przełącznik widoku ma tylko „Mapa” i „.md”, Ctrl+Shift+O, `gt` i `:tree` tylko mówią, gdzie je włączyć, a wyłączenie w drzewku wraca do mapy z tym samym zaznaczeniem)**:** trzeci widok obok „Mapa” i „.md” (u góry przycisk „Drzewko”, Ctrl+Shift+O, `gt`, `:tree`; na telefonie ikona widoku w prawym górnym rogu rozwija menu Mapa / .md / Drzewko). Pokazuje mapę jako wciętą listę: kropka w kolorze gałęzi, linia wcięcia pod rozwiniętym rodzicem, przy zwiniętym „+N”, u góry liczba węzłów. Wiersz to węzeł – zaznaczenie, zwinięcia, skróty, menu podręczne i dolny pasek telefonu działają jak na mapie (Enter – brat, Tab – dziecko, Del, Ctrl+Z), dwuklik albo dwukrotne stuknięcie edytuje tekst w wierszu. Strzałki i `hjkl` działają jak w konspekcie: ↑ / ↓ – poprzedni / następny wiersz, ← zwija albo idzie do rodzica, → rozwija albo idzie do pierwszego dziecka; Alt+strzałki (`K` `J` `L` `H`) przesuwają, wsuwają i wysuwają. Uchwyt ⋮⋮ po prawej przenosi gałąź: upuszczona przy górnym lub dolnym brzegu wiersza staje się bratem, na środku – dzieckiem. Ikona połączenia przy wierszu pokazuje w dymku cel i przeskakuje do niego. Pole „Szukaj…” zawęża listę do pasujących wierszy i ich przodków (↑ / ↓ chodzą po trafieniach, Enter zostawia zaznaczenie, Esc zamyka); polecenia – po `:`. Esc wraca do mapy.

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
| połącz z… (strzałka do węzła) / połączenia…     | Ctrl+L / Ctrl+Shift+L                | `r` / `R`, komendy `:link` / `:rels`                  |
| notatka / usuń notatkę                          | Ctrl+Shift+Enter / Ctrl+Shift+Backspace | `gn` / `dn`, komendy `:note` / `:nonote`           |
| zadanie: zwykły → [ ] → [x] → zwykły            | Ctrl+Enter                           | `t`, komenda `:task`                                  |
| otwórz link (kilka – lista do wyboru)           | Alt+Enter                            | `gx`, komenda `:url`                                  |
| filtruj tag / wyłącz filtr                      | Ctrl+Shift+F (drugi raz – wyłącza)   | `#`, komenda `:tag nazwa` / `:tag`                    |
| skup się na gałęzi / wyłącz skupienie           | Ctrl+E (na węźle w centrum – wyłącza) | `f`, komenda `:focus`                                |
| cofnij / ponów                                  | Ctrl+Z / Ctrl+Shift+Z, Ctrl+Y        | `u` / Ctrl+R                                          |
| szukaj, następne, poprzednie                    | Ctrl+F, Ctrl+G, Ctrl+Shift+G         | `/`, `n`, `N`                                         |
| lista wszystkich trafień (w polu szukania)      | Alt+Enter                            | Alt+Enter                                             |
| dopasuj całą mapę / pokaż zaznaczony węzeł      | Shift+1 / Shift+2 (z przybliżeniem)  | `=` / `zz`                                            |
| menu podręczne / odznacz                        | klawisz Menu / Esc                   |                                                       |
| emoji / pomoc                                   | Ctrl+. / Ctrl+/                      | `?`                                                   |
| wszystkie polecenia (paleta komend)             | Ctrl+K                               | `:`                                                   |
| drzewko (mapa jako wcięta lista) / wróć do mapy | Ctrl+Shift+O / Esc                   | `gt`, komenda `:tree`                                 |

**Dymek podpowiedzi:** gdy po `z`, `g`, `y`, `d` albo liczbie (np. `3`) przez chwilę nie naciśniesz kolejnego klawisza, w lewym dolnym rogu pojawia się lista dalszych klawiszy z nazwami czynności; kolejny klawisz albo Esc go zamyka.

Schowek: kopiowanie i wycinanie zapisują gałąź także w schowku systemowym jako listę Markdown (można ją wkleić do notatki). Ctrl+V / Ctrl+Shift+V wklejają też tekst z innych aplikacji, np. notatkę z Obsidiana albo fragment strony: nagłówki tworzą poziomy, lista z wcięciami staje się gałęzią, a kilka zwykłych linii jedna pod drugą – jednym węzłem z kilkoma liniami (pusta linia zaczyna następny węzeł). „Wklej” w menu (myszą i palcem) działa jak Ctrl+V: bierze schowek systemowy (przeglądarka może zapytać o zgodę, Firefox pokazuje małe „Wklej” do kliknięcia), a gdy jest pusty albo przeglądarka odmówi – gałąź skopiowaną w aplikacji. Na telefonie bez dostępu do schowka (np. Firefox na Androidzie) otwiera okienko: przytrzymaj pole i wybierz „Wklej”. `p` / `P` zawsze wklejają gałąź skopiowaną w aplikacji.

Gdy nic nie jest zaznaczone, Enter i wklejanie tworzą nową mapę (nowy korzeń).

**Szukanie:** wszystko wpisuje się w pole „Szukaj w mapie lub wpisz polecenie…” na środku górnego paska (na telefonie – lupa w prawym górnym rogu). Po Ctrl+F pole zostaje otwarte jak w przeglądarce: Enter i Shift+Enter przechodzą do następnego i poprzedniego trafienia, a Esc zamyka pole. Po `/` Enter szuka i zamyka pole jak w vim, a dalej działają `n` i `N`. Wielkość liter i polskie znaki nie mają znaczenia: „zolw” znajdzie „Żółw”, a „laka” – „łąka”. Trafienia widać od razu pod polem, a Alt+Enter otwiera listę wszystkich trafień: tekst węzła w jednym wierszu (linie złączone „ · ”) i drobna ścieżka od korzenia, np. „Mapa › Projekt”. Enter albo klik przechodzi do węzła (zwinięte gałęzie się rozwijają), Esc zamyka listę, a `n` / `N` idą dalej od wybranego trafienia.

**Nowa mapa i szablony:** „Nowa mapa” (menu ☰, paleta, `:new`) tworzy od razu pustą mapę z tytułem w edycji. Z włączonym rozszerzeniem „Szablony map” (☰ › Rozszerzenia) najpierw otwiera listę: Pusta mapa, SWOT, 5 Whys, Retrospective … (ta ma trzy warianty do wyboru w drugim okienku). Strzałki albo `j` / `k` wybierają, Enter tworzy (sam Enter – pusta mapa), Esc zamyka bez zmian. Nowa mapa zastępuje bieżącą (pytanie, gdy bieżąca nie jest zapisana w pliku; Ctrl+Z wraca), a jej tytuł od razu jest w edycji – wpisz temat albo naciśnij Esc. `:new tytuł` tworzy pustą mapę z tym tytułem bez listy.

**Paleta komend:** Ctrl+K (albo klik w pole u góry) otwiera to samo pole: puste pokazuje 5 ostatnio użytych poleceń i pozostałe ze skrótami, a wpisany tekst daje dwie grupy – „W mapie” (węzły) i „Czynności”. Po `:` pole przyjmuje komendy jak w vim (np. `:w`, `:layout down`). Wpisany tekst zawęża listę: słowa można podać w dowolnej kolejności, bez polskich znaków (np. „zw wsz” znajdzie „Zwiń wszystko”). Można też wpisać skrót, np. „ctrl+d” albo „dd”, żeby znaleźć czynność, która go ma. Strzałki wybierają, Enter uruchamia, a Esc zamyka. Pasek stanu na dole tylko pokazuje tryb i komunikaty. Na telefonie paska stanu nie ma: u góry jest nazwa pliku z kolorową kropką stanu zapisu (zielona – zapisano w pliku, niebieska – tylko w przeglądarce, pomarańczowe kółko – zmiany czekają na zapis, czerwona – nie zapisano; stuknięcie w nazwę pokazuje opis), a komunikaty pojawiają się na chwilę w dymku nad dolnym paskiem (bez skrótów klawiszowych; po usunięciu węzła z przyciskiem „Cofnij”). Na telefonie lupa otwiera paletę i na ten czas zmienia się w ✕, który ją zamyka.

**Połącz z…** (rozszerzenie „Połączenia” – włącz w ☰ › Rozszerzenia; wyłączone: strzałek nie widać na mapie, w drzewku i w eksporcie, ale plik je zachowuje, na telefonie nie ma przycisku „Połącz”, „+” puszczony na węźle otwiera menu jak na tle, a Ctrl+L, `r`, Ctrl+Shift+L, `R`, `:link` i `:rels` tylko mówią, gdzie je włączyć)**:** Ctrl+L (albo `r`, `:link`, menu podręczne, przycisk „Połącz” na telefonie) zaczyna wybieranie celu: zaznaczony węzeł dostaje przerywaną ramkę, a klik lub dotknięcie innego węzła rysuje do niego przerywaną strzałkę (relację). Z klawiatury: strzałki albo `hjkl` i Enter. Esc, ponowne Ctrl+L albo klik w tło anulują. Przeciągnięcie „+” i puszczenie go na innym węźle łączy od razu. Strzałka omija węzły, które stoją jej na drodze.

**Menu połączenia:** klik albo stuknięcie w strzałkę (wystarczy obok niej) podświetla ją i otwiera menu: „Odwróć kierunek”, „W obie strony” (przy dwukierunkowej „W jedną stronę”), „Usuń połączenie”. Ctrl+Shift+L (`R`, `:rels`, „Połączenia…” w menu podręcznym) otwiera to menu przy strzałce zaznaczonego węzła: Tab, `j` / `k` albo strzałki chodzą po pozycjach, `h` / `l` przechodzą do poprzedniej / następnej strzałki węzła, Enter wykonuje, Esc zamyka; przy kilku połączeniach na dole jest „Usuń wszystkie połączenia węzła”. Ctrl+Z cofa każdą z tych zmian.

**Notatka do węzła:** dłuższy tekst przy węźle; na mapie widać tylko ikonę 📝 na końcu tekstu. Kliknięcie albo stuknięcie 📝, Ctrl+Shift+Enter (`gn`, `:note`) albo „Notatka” w menu podręcznym otwiera pole – na komputerze okienko pod węzłem, na telefonie panel od dołu nad klawiaturą. Enter robi nową linię; Esc, Ctrl+Enter, ✕ albo kliknięcie obok zapisują i zamykają (cała edycja to jeden krok Ctrl+Z). Wyczyszczone pole albo „Usuń notatkę” (Ctrl+Shift+Backspace, `dn`, `:nonote`) usuwa notatkę. W pliku notatka to cytat `>` pod węzłem (pod tytułem mapy – tuż pod nim).

**Zadania:** „Zadanie” (Ctrl+Enter, `t`, `:task`, menu podręczne, na telefonie „Więcej”) stawia przed tekstem pole wyboru; kolejne użycie odhacza, trzecie zdejmuje pole. Kliknięcie albo stuknięcie w pole odhacza od razu, także niezaznaczony węzeł. Każda zmiana to jeden krok Ctrl+Z. Wpisanie „[ ] ” albo „[x] ” na początku tekstu w edycji też robi zadanie (`\[ ]` – dosłownie). Zrobione zadania są przekreślone i przygaszone. Węzeł, w którego gałęzi są zadania, pokazuje za tekstem licznik „zrobione/wszystkie” (np. 2/3), także przy zwiniętej gałęzi. W drzewku pole i licznik działają tak samo. Eksport SVG/PNG pokazuje pole, przekreślenie i licznik, a „.md bez znaczników” zostawia `- [ ]` / `- [x]`. Tytuł mapy nie bywa zadaniem. W pliku `- [ ] tekst` / `- [x] tekst`; zwykły węzeł, którego tekst zaczyna się od „[ ] ”, ma w pliku `\[ ]`.

**Linki:** w tekście węzła piszesz `[tekst](https://…)` albo sam adres `https://…` (także `mailto:`). Na mapie i w drzewku widać tylko tekst linku – w kolorze gałęzi, podkreślony; sam adres jest skrócony do domeny i początku ścieżki. Klik w link tylko zaznacza węzeł; Ctrl+klik (Cmd+klik), ↗ na końcu zaznaczonego węzła, Alt+Enter (`gx`, `:url`) albo „Otwórz link” w menu otwiera go w nowej karcie (przy kilku linkach – lista do wyboru). W edycji węzła wklejenie adresu (Ctrl+V) na zaznaczony fragment robi z niego link; Ctrl+Shift+V wkleja adres dosłownie. Szukanie trafia w tekst linku i w sam adres (na liście trafień dopisek „w adresie”). Eksport SVG/PNG pokazuje podkreślenie bez ↗, a „.md bez znaczników” zostawia linki w zapisie Markdown. `\[…](…)` z ukośnikiem to zwykły tekst.

**Tagi** (rozszerzenie – włącz w ☰ › Rozszerzenia; wyłączone: `#praca` to zwykły tekst bez pigułki, Ctrl+klik tylko zaznacza, Ctrl+Shift+F, `#` i `:tag` tylko mówią, gdzie je włączyć, a wyłączenie kończy trwający filtr)**:** `#słowo` w tekście węzła (np. „Strona #praca”) to tag – na mapie i w drzewku pigułka w kolorze gałęzi. Tag musi mieć literę (`#1` to zwykły tekst), a wielkość liter nie ma znaczenia (`#Praca` = `#praca`). Filtr tagu przygasza wszystko poza węzłami z tym tagiem i ich gałęziami; mapa się nie przesuwa. Włącza go Ctrl+klik (Cmd+klik) w pigułkę, „Filtruj tag” (Ctrl+Shift+F, `#`, menu podręczne, na telefonie „Więcej”; przy kilku tagach – lista do wyboru) albo `:tag nazwa` – paleta podpowiada wszystkie tagi z pliku z liczbą węzłów. Naraz działa jeden tag. Pod górnym paskiem widać wtedy „#praca ✕”: ✕, Esc, `:tag` albo ponowne Ctrl+Shift+F / `#` wyłączają filtr. Filtr nie zapisuje się w pliku, a eksport pokazuje całą mapę bez przygaszenia.

**Skupienie** (rozszerzenie – włącz w ☰ › Rozszerzenia; wyłączone: `f`, Ctrl+E i `:focus` tylko mówią, gdzie je włączyć, a wyłączenie kończy trwające skupienie): „Skup się” (`f`, Ctrl+E, `:focus`, menu podręczne, na telefonie „Więcej”) pokazuje tylko gałąź zaznaczonego węzła – stoi w środku jak korzeń, reszta pliku (też inne mapy) znika z mapy i z drzewka. Pod górnym paskiem widać ścieżkę, np. „Projekt › Marketing › Strona www ✕”: klik w przodka przenosi skupienie na niego, ✕ wyłącza. `f` na innym węźle przenosi skupienie głębiej; `f` na węźle w centrum, Esc (po filtrze tagu) albo „Wyłącz skupienie” – wyłączają. Enter na węźle w centrum dodaje dziecko, strzałki nie wychodzą poza gałąź; trafienie szukania poza gałęzią albo przeniesienie węzła poza nią (przeciągnięcie obok węzła w centrum, „Przenieś do…”, Shift+Tab) wyłącza skupienie. Usunięty węzeł w centrum przenosi skupienie na najbliższego przodka. Skupienie nie zapisuje się w pliku, widok .md i eksport pokazują całość.

**Rozszerzenia:** „Rozszerzenia…” w menu ☰ (także w palecie i pod `:ext`) to lista dodatkowych funkcji z przełącznikami; na początku wszystkie są wyłączone. Klik, stuknięcie albo Enter włącza i wyłącza od razu, lista zostaje otwarta, Esc ją zamyka. Wyłączonej funkcji nie ma w menu ani w palecie, a jej komenda podpowiada, gdzie ją włączyć. Wybór pamięta przeglądarka, osobno na każdym urządzeniu; plik mapy się nie zmienia. Otwarta mapa z tagami albo połączeniami przy wyłączonym rozszerzeniu pokazuje raz dymek, np. „Mapa ma połączenia – włącz w ☰ › Rozszerzenia”. Na liście są „Sprawdź mapę”, „Szablony map”, „Skup się”, „Drzewko”, „Tagi” i „Połączenia”.

**Sprawdź mapę** (rozszerzenie – najpierw włącz w ☰ › Rozszerzenia): paleta („Sprawdź mapę”), `:lint` albo „Więcej” (☰) otwiera listę „Sprawdzanie mapy (N)”: puste węzły (też samo pole zadania), ten sam tekst u braci (bez wielkości liter; uwaga przy każdym poza pierwszym), link `[tekst](adres)` z błędnym adresem (bez `http(s)://` / `mailto:` albo bez serwera) i gałęzie głębsze niż 7 poziomów (wpis przy węźle na poziomie 8, korzeń = 1). Pod każdym węzłem powód i ścieżka. Enter albo klik zaznacza węzeł i rozwija zwiniętych przodków. Nic się nie poprawia samo. W skupieniu sprawdza tylko jego gałąź, inaczej cały plik. Brak problemów – dymek „Bez uwag”. Bez skrótu klawiszowego (rzadka czynność).

**Przenieś do…:** Ctrl+M (albo `m`, `:m`, pozycja w menu podręcznym) na zaznaczonej gałęzi otwiera listę węzłów wszystkich map – bez samej gałęzi i jej potomków. Wpisane litery zawężają listę jak w palecie (pasuje tekst węzła), Enter albo klik przenosi gałąź jako ostatnie dziecko wybranego węzła, a zwinięte miejsce docelowe się rozwija. Zaznaczenie zostaje na przeniesionej gałęzi, Ctrl+Z cofa całość jednym krokiem, Esc nic nie zmienia.

`:` otwiera tę samą paletę z wpisanym dwukropkiem, a pełna komenda staje się pierwszą pozycją listy. Komendy: `w`, `e`, `m` (przenieś do…), `link` / `rels` (połącz z… / menu połączenia), `new [tytuł]`, `tag [nazwa]` (filtr tagu; bez nazwy – wyłącza), `focus` (skup się), `lint` (sprawdź mapę), `text`, `tree`, `fit`, `test`, `layout right|left|both|down`, `export svg|png|md`, `theme dark|light`, `dots` (tło w kropki – włącz / wyłącz), `depth` (głębia tła: kropki jadą wolniej niż mapa – włącz / wyłącz), `ext` (lista rozszerzeń). Pełna lista skrótów jest w aplikacji pod Ctrl+/ (albo `?`).

## Wygląd mapy

Panel „Aa”: układ (w prawo, w lewo, na obie strony, w dół), 8 palet kolorów (kolory można poprawić dla jednej mapy), czcionka (w tym dołączone Nunito, Kalam, Archivo Narrow – licencja OFL, `www/fonts/OFL.txt`), linie, obramowania, wypełnienia, odstępy. Ustawienia zapisują się w pliku. Nowe mapy dostają szersze odstępy albo wygląd ustawiony przyciskiem „Ustaw jako domyślny wygląd nowych map”.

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
