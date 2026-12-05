# mindme – rozwój

Instrukcja obsługi: [`docs/obsluga.md`](docs/obsluga.md). Plan: [`ROADMAP.md`](ROADMAP.md). Decyzje: [`docs/decyzje.md`](docs/decyzje.md).

## Uruchomienie

```bash
npm install
npm run serve
```

Podgląd na http://localhost:3000 (inny port: zmienna `PORT`). Bez instalacji wystarczy `npx serve www`.

## Struktura

```
www/
  index.html, css/app.css    strona i style
  js/*.js                    kod (zwykłe skrypty, ładowane po kolei – opis każdego w 1. linii)
  sw.js, manifest.webmanifest  tryb offline (PWA)
types/globals.d.ts           typy wspólne (węzeł mapy, styl, elementy strony)
tests/*.spec.js              testy Playwright, jeden plik = jeden obszar (opis w tests/README.md)
docs/                        instrukcja, decyzje, zrzut ekranu i przykładowa mapa
```

| Polecenie        | Co robi                                                                                |
| ---------------- | -------------------------------------------------------------------------------------- |
| `npm run serve`  | podgląd na http://localhost:3000 (port ze zmiennej `PORT`)                             |
| `npm run check`  | sprawdzanie typów TypeScriptem (JSDoc, tryb `strict`)                                  |
| `npm test`       | testy Playwright: Chromium, a skróty klawiszowe także w Firefoksie                     |
| `npm run format` | formatowanie (Oxfmt)                                                                   |
| `npm run verify` | typy + formatowanie + wszystkie testy + pomiar wydajności (przed tagiem wersji `v*`)   |
| `npm run perf`   | sam pomiar wydajności na dużej mapie (progi w `docs/decyzje.md`)                       |

Pierwsze uruchomienie testów wymaga przeglądarek: `npx playwright install --with-deps chromium firefox`.

Przed commitem bramka (`.githooks/pre-commit`) sprawdza typy, formatowanie i testy obszaru zmienionych plików.

**CI na GitHubie** (`.github/workflows/ci.yml`): push na `main` – typy i formatowanie, potem publikacja `www/` na GitHub Pages (https://piotrszostak.github.io/mindme/). Pełne testy – przy tagu `v*` albo ręcznie („Run workflow”).

**Dlaczego JavaScript, a nie TypeScript?** Aplikacja nie ma etapu budowania: pliki z `www/` działają od razu jako PWA. TypeScript sprawdza ten sam kod na podstawie adnotacji JSDoc (`npm run check`), więc korzyści z typów zostają, a kompilacji nie ma.

**Pliki skryptów są zwykłymi skryptami, a nie modułami ES.** Dzielą jeden zakres globalny, więc ich kolejność w `index.html` ma znaczenie. Nowy plik trzeba dopisać także do listy cache w `www/sw.js`. Pilnuje tego test `tests/pwa.spec.js`.

## Inne platformy

Najpierw powstaje aplikacja w przeglądarce (PWA). APK na Androida i aplikacja na Linuksa – później (`ROADMAP.md`, „Po PWA”).

## Kontener (Podman / Docker)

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
