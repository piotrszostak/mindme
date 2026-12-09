# Znane problemy i rzeczy do sprawdzenia

Otwarte sprawy, które nie są zadaniem w planie (`ROADMAP.md`) ani decyzją (`docs/decyzje.md`; otwarte decyzje – tamże, „Otwarte”). Załatwione usuwaj – ślad zostaje w historii gita. `HANDOVER.md` (lokalny) służy tylko bieżącej pracy (decyzja A.6, 2026-11-26).

## Błędy

- **Wklejanie w edycji przez pasek schowka klawiatury** (np. Gboard, bez zdarzenia `paste`): w teście ostatnie złamanie linii znika („dwatrzy”), a edycja się zamyka (`ed` → `input` w `edit.js` bierze to za Enter). Na telefonie niesprawdzone; poprawka musi odróżnić wklejenie od Entera klawiatury ekranowej – tylko z próbą na telefonie.

## Do sprawdzenia

- **Wklej w Firefoksie na Androidzie przez https** (po wysłaniu commitów, https://piotrszostak.github.io/mindme/): czy po powrocie z innej aplikacji „Wklej” czyta schowek sam (okienko Firefoksa „Wklej”), czy pokazuje nasze okienko z polem. Przez `http://` (2026-12-02, runda 3): okienko z polem – zgodnie z planem; stara gałąź już się nie wkleja; użytkownik zostawia okienko.

- **Runda 4 na telefonie (2026-12-02)**: potwierdzone – „+” z opóźnieniem (dwustuknięcie edytuje, czekanie nie przeszkadza), dymek nad dolnym paskiem w Firefox Focus, paleta z wysuniętą klawiaturą. Do sprawdzenia: dymek w drugim forku Firefoksa (wcześniej się nie pokazywał; brak odpowiedzi), poprawki z tej rundy – pomoc zasłaniająca dolny pasek, „+” równo z ramką węzła przy dużym przybliżeniu.

- **Układ telefonu 2026-11-30 na prawdziwym telefonie** (sprawdzone przez użytkownika, przeglądarka nieznana): pasek .md nad klawiaturą działa; edycja węzła bez paska – dobrze. Poprawki z tej rundy (górny pasek z nazwą i kropką zapisu, bez linii stanu, „Punkt” na początku i we wcięciu, zaznaczenie treści przy edycji na dotyku) – do ponownego sprawdzenia. Niesprawdzone: druga przeglądarka na Androidzie (Chrome / Firefox), Safari na iOS (tam pasek podnosi tylko zapas `--kb`).

- **Etap 2 na prawdziwych urządzeniach** (2026-11-27, testy przechodzą w Chromium i Firefoksie): Ctrl+M („Przenieś do…”) w prawdziwym Firefoksie nie wycisza karty (testy widzą tylko, że strona dostaje klawisz); na telefonie przycisk „wszystkie” i lista trafień, „Przenieś do…” z menu po przytrzymaniu węzła (wysuwa się klawiatura), dymek podpowiedzi nie przeszkadza.
- **Ochrona danych z A.7 w prawdziwych warunkach** (2026-11-27, testy przechodzą, w przeglądarce niesprawdzone): w Chrome otwarty plik w folderze Syncthinga zmieniony na drugim urządzeniu przy niezapisanych zmianach → pytanie; mapa otwarta w dwóch kartach (albo w karcie i w zainstalowanej aplikacji) → druga karta wczytuje zmiany sama. Service Worker przy bardzo słabym zasięgu: start z cache po ok. 3 s.
- **Na telefonie:** wklejanie kilku linii przez „Wklej jako dziecko” dało spację, choć test zachowuje linie. Użytkownik uznał, że działa. Jeśli wróci: najpierw odświeżenie karty (podejrzenie: stary kod w karcie otwartej przed `3166f4b`).
- **W Obsidianie:** plik z węzłem wielolinijkowym (linie wcięte pod punktem) – czy Obsidian pokazuje go jako jeden punkt listy.

- **3.3 na prawdziwych urządzeniach** (2026-11-28, testy przechodzą w Chromium i Firefoksie): Ctrl+Shift+K (usuń linię w widoku .md) w prawdziwym Firefoksie otwiera też konsolę WWW – czy strona go przechwytuje; na telefonie wysuwana klawiatura może zasłonić dolny pasek widoku .md (meta viewport bez `interactive-widget`); lupa i pole szukania na cały ekran; panel wyglądu na cały ekran; instalacja PWA z nowymi plikami (pamięć `mm-v6`).; dolny pasek telefonu (krok 6, 2026-11-29): czy w trybie edycji wysuwana klawiatura nie zasłania „Gotowe”, czy menu „Więcej” mieści się nad paskiem przy małej wysokości ekranu

## Do przedyskutowania (symulowane persony na telefonie, 2026-12-03)

Z `/user-roleplay`: nowicjusz, niecierpliwy zaawansowany i ostrożny senior na emulowanym Pixelu 7 (raport lokalny, poza gitem: `.roleplay/2026-12-03-telefon/report.md`). Symulacja, nie ludzie; każda zmiana działania – kartą. 1–8 potwierdzone na zrzutach, 9–10 tylko z dzienników.

1. **„Cofnij” w dymku „Usunięto” cofa nie to** (błąd, zaufanie): dymek wisi po kolejnej zmianie (tu: zmiana nazwy innego węzła), jego „Cofnij” cofa ostatnią zmianę, nie usunięcie. Do wyboru: dymek znika przy następnej zmianie albo cofa właśnie usunięcie. – **naprawione 2026-12-05:** dymek z „Cofnij” znika przy następnej zmianie i przy cofnięciu (założenie agenta; test w `nodebar.spec.js`).
2. **„Nowa mapa” zastępuje bieżącą bez pytania** – odzyskanie tylko strzałką cofania; nowa mapa mała w lewym górnym rogu. Pytanie, dymek z „Cofnij”, nowa mapa na środku? – **zrobione 2026-12-05:** pytanie, gdy coś zginie, nowa mapa na środku (`docs/decyzje.md`).
3. **Widok skacze, mapa wyjeżdża za brzeg wąskiego ekranu** (3 persony): korzeń za lewą krawędzią; „+” przy prawym brzegu przesuwa widok tak, że reszta mapy znika (`ensureVisible` centruje zamiast przesunąć minimalnie). – **naprawione 2026-12-05:** najmniejsze przesunięcie z miejscem na „+” (test w `view.spec.js`); do oceny na prawdziwym telefonie.
4. **Po „Dopasuj całą mapę” napisy za małe** (3 persony), „+” duży i przycięty przy brzegu; edycja w ciemno (mapa nie przybliża się przy edycji). Dolna granica zoomu przy dopasowaniu? – **częściowo 2026-12-04:** przy otwarciu mapy na telefonie dopasowanie z progiem 75%, edycja przybliża do 100% (`docs/decyzje.md`); zostaje „+” przycięty przy brzegu i skoki widoku z punktu 3. – **2026-12-05:** „+” po dopasowaniu mieści się na ekranie (boczny margines 56 px na telefonie), skoki z punktu 3 naprawione; gdy mapa nie mieści się nawet przy 75%, skrajny węzeł dalej może być za brzegiem (świadomie – czytelność ważniejsza).
5. **Upuszczenie na środek węzła robi brata, nie dziecko** – dziecko dopiero przy prawym brzegu. Wyraźniejszy podgląd miejsca albo środek = dziecko? – **zrobione 2026-12-05:** środek = dziecko, górny / dolny brzeg = brat (`docs/decyzje.md`; testy w `dnd.spec.js`); do oceny na prawdziwym telefonie.
6. **„Wygląd mapy” bez „Zamknij”** – stuknięcie w mapę nie zamyka (odznacza węzeł), tylko zsunięcie uchwytu; dymek „Usunięto” zasłania suwak panelu. – **zrobione 2026-12-05:** ✕ wrócił 2026-12-04; stuknięcie w tło zamyka panel (zaznaczenie zostaje), dymek stoi nad panelem (`docs/decyzje.md`; testy w `telefon.spec.js`); do oceny na prawdziwym telefonie.
7. **Usunięcie połączenia bez „Cofnij” w dymku** (węzeł ma); „Usuń połączenia” tylko w menu po przytrzymaniu, tuż nad „Usuń gałąź”; strzałki nie da się wybrać stuknięciem; cienka i blada, linia przechodzi przez inny węzeł. – **częściowo 2026-12-08:** dymek po „Usuń połączenia” ma „Cofnij” (test w `nodebar.spec.js`); kreska oddziela go od „Usuń gałąź” (karta, `menu.spec.js`); menu połączenia po stuknięciu w strzałkę i linia omijająca węzły (9c521d8); wygląd: wyraźna szara, 2,4 px (prototyp, karta). Na gęstej, rozległej mapie długie połączenie dalej potrafi przejść pod węzłami (łuk wygina się najwyżej o ok. 310 px; pomoże dopiero krzywa z kilku odcinków).
8. **Szara linia `<!--style:{…}-->` na górze widoku .md** bez zmian w wyglądzie – „coś technicznego, czego nie powinnam ruszać”. Skąd różnica od `DEF` na telefonie? Schować w widoku? – **zamknięte 2026-12-08:** to wygląd nowych map (odstępy 100 / 20 / 100 ≠ `DEF`); linia zostaje szara (karta, `docs/decyzje.md`).
9. **.md na telefonie:** Enter sam wstawia „- ”, własny myślnik daje „- - …”; „Cofnij” na pasku cofa po jednej literze; po „Usuń” linii zostaje pusta linia. – **częściowo 2026-12-09:** własny „- ” po Enterze zastępuje wstawiony (jeden punkt), po „Usuń” ostatniej linii kursor na końcu poprzedniej – Enter bez dziury (testy w `mdbar.spec.js`, `telefon.spec.js`; na prawdziwym telefonie z klawiaturą ekranową niesprawdzone). Zostaje „Cofnij” po jednej literze.
10. **Słowa i ikony dla początkujących:** „węzeł / gałąź / brat / dziecko” niejasne bez pomocy; ikony górnego paska bez podpisów; kropka zapisu niezrozumiała, dopóki się jej nie stuknie; brak „Zapisano” po zmianie (senior).

Co chwalą (nie psuć): start z przykładową mapą i podpisanym paskiem; usuwanie bez pytania z dużym „Cofnij”; Enter = brat, „+” = dziecko; lupa jako paleta szukająca po węzłach; linia dopisana w .md od razu na mapie.

## Zależności

- ~~Akcje GitHuba na Node 20~~ – podniesione 2026-12-09 (decyzje); lekkie CI i Pages po pushu 0a33e83 bez ostrzeżeń; do sprawdzenia: pełne CI przy tagu `v*`. Publikacja Pages bywa odrzucana mimo wysłanej paczki (błąd GitHuba, actions/deploy-pages#458) – CI ponawia po 60 s; gdy GitHub to naprawi, ponowną próbę można usunąć.
- Ostrzeżenia `npm audit` z `@capacitor/cli` 6 i API 34 zniknęły razem z Capacitorem (2026-11-27); przy porcie – nowa karta (`ROADMAP.md`, „Po PWA”).
