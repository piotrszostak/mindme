# Do zrobienia – UX na telefonie (przegląd 2026-12-04)

Źródło: przegląd UX mindme na telefonie i porównanie z MindNode, Xmind i MindMeister (zrzuty z App Store) oraz uwagi użytkownika do tego przeglądu.
Prototyp z przeglądu (łatka `mindme-prototyp-ux.patch`) **nie trafia do repo** – najwyżej jako podgląd pomysłu, kod pisz od nowa.

**Zasada dla agenta:** punkty 1–5 są **do przedyskutowania** ⏸ STOP. Nie pisz kodu, dopóki użytkownik nie wybierze opcji.
W każdym punkcie przygotuj kartę decyzji: 2–3 opcje ze skutkiem, kosztem i rekomendacją. Wybór trafia do `docs/decyzje.md`, a nowe nazwy do `docs/slownik.md`.
Przed kartą przeczytaj powiązane wpisy w `ROADMAP.md` i `docs/decyzje.md` (podane przy punktach), żeby nie wracać do rozstrzygniętych spraw.

## Do przedyskutowania

Wybory użytkownika (2026-12-04) – szczegóły w `docs/decyzje.md`.

### 1. Odkrywanie gestów na początku ✅
- **Wybór:** przykładowa mapa startowa (bez nowego klucza), osobna dla telefonu i komputera – wdrożona 2026-12-04. Nieaktualna podpowiedź dotykowa poprawiona.
- **Problem:** podwójne stuknięcie (edycja) i przytrzymanie (menu) nie są nigdzie pokazane na telefonie. Podpowiedź z `main.js` (`hint`) trafia do paska stanu, którego na telefonie nie ma.
- **Opcje do karty:**
  - jednorazowe dymki przy pierwszym uruchomieniu (2–3 kroki);
  - podpowiedź w kontekście, np. po pierwszym zaznaczeniu węzła: „stuknij 2× – edytuj”;
  - przykładowa mapa startowa, której węzły same opisują gesty.
- **Uwaga:** zapamiętanie „już pokazano” to nowy klucz w pamięci przeglądarki, więc wymaga karty decyzji (ROADMAP, znacznik 🗳).

### 2. Jednoznaczne „Dodaj” ✅
- **Wybór:** najwyżej 6 przycisków; „Dodaj” zostaje rozwijanym menu, „Dziecko” szare, gdy nie można go wybrać (tak już działa).
- **Problem:** „Dodaj” na dolnym pasku nie mówi, czy doda brata, czy dziecko. Wybór jest dopiero w rozwijanym menu.
- **Wzór:** MindMeister ma osobne przyciski brat / dziecko na skrajach paska, w zasięgu kciuka.
- **Opcje do karty:**
  - dwa przyciski „Brat” i „Dziecko” zamiast „Dodaj”;
  - „Dodaj” zawsze dodaje brata, a dziecko dodaje „+” przy węźle (już dziś tak działa);
  - zostaje jak jest, ale z jaśniejszą ikoną i podpisem.
- **Zależność:** decyzja 2026-11-29 („+” dodaje dziecko) i 2026-12-02 („Dodaj” bez zaznaczenia tworzy nowy korzeń).

### 3. Widok konspektu ✅
- **Wybór:** nazwa „.md” zostaje (także z przyszłym konspektem); na razie bez zmian.
- **Problem:** widok „.md” to surowy Markdown. Konkurencja ma sformatowaną, wciętą listę (konspekt) jako drugi tryb pracy, wygodny do szybkiego pisania na telefonie.
- **Opcje do karty:**
  - zmiana samej nazwy i ikony przełącznika („.md” → „Konspekt”);
  - konspekt jako czytelna lista (kolory gałęzi, zwijanie) nad tym samym plikiem;
  - zostawić „.md” bez zmian.
- **Zależność:** przed kartą sprawdź w `ROADMAP.md` 3.6 „Widok drzewa”, 4.6 „Widok Markdown na żywo”, 6.5 / 6.6 (układ „wcięcia”) i odrzucony „konspekt drzewiasty” w `docs/decyzje.md`.

### 4. Skrócenie menu „Więcej” ✅ (zrobione 2026-12-04)
- **Wybór:** panel wysuwany od dołu, u góry uchwyt do przesuwania i ✕ do zamykania. Lista (karta 2026-12-04): jedno menu jak dotąd, bez pozycji, które są już na dolnym pasku.
- **Problem:** „Więcej” ma 14 pozycji (sekcja węzła i sekcja „Mapa”). Na telefonie menu nie mieści się nad paskiem i jest przyciskane do góry ekranu, daleko od przycisku, który je otworzył.
- **Opcje do karty:**
  - rozdzielić na „Węzeł” (przytrzymanie węzła) i „Mapa” (przytrzymanie tła albo ☰);
  - zostawić w „Więcej” tylko rzadkie czynności, a częste przenieść na pasek;
  - menu jako panel wysuwany od dołu.
- **Wzór dla ostatniej opcji:** wszystkie trzy aplikacje konkurencji. Uwaga z prototypu: przy 14 pozycjach na iPhonie 13 panel od dołu też wymaga przewijania, więc sam panel nie wystarczy bez skrócenia listy.
- **Zależność:** ROADMAP 3.7, 3.8 oraz wpis 2026-12-02 o sekcji „Mapa” w „Więcej”.

### 5. Dopasuj ✅
- **Zrobione 2026-12-04:** dopasowanie przy otwarciu mapy na telefonie (zoom 75–100%, korzeń zawsze na ekranie) i przybliżenie do 100% przy edycji; bez osobnego przycisku.
- **Problem:** przy starcie na telefonie mapa wychodzi za prawą krawędź, a „Dopasuj” jest schowane w „Więcej → Mapa”.
- **Opcje do karty:**
  - dopasowanie widoku przy otwarciu mapy na telefonie;
  - osobny przycisk „Dopasuj” w zasięgu kciuka;
  - jedno i drugie.
- **Uwaga z prototypu:** po dopasowaniu mapa bywa mała, więc przy edycji węzła widok trzeba przybliżyć do 100% (`centerSel(true)`), inaczej pisze się w drobnym węźle.

## Inne (rozstrzygnięte przez użytkownika)

- **Stan zapisu jako kropka zostaje.** Nie dodawaj napisu ani ikony przy kropce. Opis po stuknięciu w nazwę (`saveDesc`) zostaje bez zmian.
- ✅ (2026-12-04, zrzuty przed / po pokazane) **Większe przyciski – tak, ale kształt zostaje.** Obszar stuknięcia przycisków na telefonie ma mieć co najmniej 44 px (iOS) / 48 dp (Android). Dziś górne wyspy mają 40×40, przyciski dolnego paska 40 px wysokości, a „Edytuj paletę” w „Wyglądzie mapy” 29 px.
  - Nie zmieniaj kształtu: wyspy, zaokrąglenia i układ zostają, bez okrągłych przycisków jak u konkurencji.
  - Ten punkt nie wymaga karty, ale ⏸ STOP po zmianie: pokaż zrzuty przed i po.
  - Zaktualizuj testy rozmiarów w `tests/nodebar.spec.js` i `tests/telefon.spec.js`.
