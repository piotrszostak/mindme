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

## Zależności

- **Akcje GitHuba na Node 20:** `actions/checkout@v4` i `actions/configure-pages@v5` dają w CI ostrzeżenie o wycofywanym Node 20 (działają, GitHub uruchamia je na Node 24). Podnieść wersje, gdy oficjalny wzór `pages/static.yml` je zmieni (stan z 2026-11-26).
- Ostrzeżenia `npm audit` z `@capacitor/cli` 6 i API 34 zniknęły razem z Capacitorem (2026-11-27); przy porcie – nowa karta (`ROADMAP.md`, „Po PWA”).
