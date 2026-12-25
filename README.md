# mindme

A lightweight mind-map app that stores maps as plain **Markdown** files. Runs in the browser and offline (PWA), on desktop and phone, with mouse, touch and keyboard – including **vim-style** keys. _Interface in Polish._

**▶ Try it: https://piotrszostak.github.io/mindme/** – in Chrome or Edge choose _Install app_, on Android _Add to Home screen_ to use it offline.

![Screenshot: a map in the “both sides” layout](docs/screenshot.png)

## Features

- **A `.md` file is the map** – readable in any editor, friendly to git, Syncthing and Obsidian.
- **Safe saving** – autosave in the browser, direct save to the opened file (Chrome, Edge; other browsers download it); if the file changes on disk or in another tab, mindme asks instead of overwriting.
- **In-place editing**, multi-line nodes, notes (📝), Markdown links, tasks (`- [ ]`) with progress on the parent (“3/5”), emoji, animated branch drag & drop.
- **Markdown view** – edit the file as text; the map follows as you type.
- **Small core, optional extras** – the features below are extensions, all off by default; switch them on in ☰ → _Extensions_ (`:ext`). When one is off, its data stays in the file untouched – it is just not shown, and its shortcuts only tell you where to turn it on.
  - **Check map** (`:lint`) – lists empty nodes, duplicate siblings, broken link addresses and branches deeper than 7 levels.
  - **Map templates** – “New map” offers SWOT, 5 Whys and retrospectives; off, it creates an empty map right away.
  - **Focus** – show just one branch (`f` or Ctrl+E), with its path under the toolbar.
  - **Outline** – the same map as an indented list (edit, fold, search, drag rows by the handle).
  - **Tags** – `#tags` as pills, with a filter that dims everything outside the tagged branches (Ctrl+Shift+F).
  - **Connections** – dashed arrows between any two nodes.
- **4 layouts**, several maps in one file, per-map style (palettes, fonts, lines, spacing) stored in the file.
- **Keyboard first** – every action has a regular and a vim shortcut, command palette (Ctrl+K), diacritics-insensitive search.
- **Export** to SVG, PNG and Markdown.
- **Browsers** – Firefox, Chrome and Edge, on desktop and Android (tested in Firefox and Chromium). Saving straight to the opened file needs Chrome or Edge; Firefox downloads the file instead.

All shortcuts are listed in the app: **Ctrl+/** or `?`. Full user guide (in Polish): [`docs/obsluga.md`](docs/obsluga.md).

## File format

```markdown
# Map

<!--layout:both-->

- Branch
  > a note under the node
  - Child
  - Folded node <!--c-->
    - hidden child
```

Each `#` heading is a separate map; the indented list is the tree; a `>` quote under a node is its note. Settings and state live in HTML comments, invisible in other Markdown tools. Details: [`docs/obsluga.md`](docs/obsluga.md#format-pliku).

## Run locally

```bash
npx serve www
```

No framework, no build step: plain JavaScript type-checked by TypeScript (JSDoc), tested with Playwright. Developer notes (in Polish): [`CONTRIBUTING.md`](CONTRIBUTING.md), plan: [`ROADMAP.md`](ROADMAP.md), releases: [`CHANGELOG.md`](CHANGELOG.md).

## License

[MIT](LICENSE). Bundled fonts (Nunito, Kalam, Archivo Narrow) – [OFL](www/fonts/OFL.txt).
