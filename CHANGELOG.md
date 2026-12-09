# Changelog

What changed in each release of mindme. Details and reasons (in Polish): [`docs/decyzje.md`](docs/decyzje.md).

## 0.4.0 – 2026-12-09

First tagged release. Files saved by 0.3 open without changes.

**Phone**

- Bottom bar with the selected node's actions, “More” and “Map style” as panels sliding up from the bottom, command palette and help as floating islands.
- Starting map with touch gestures (desktop gets one with mouse and shortcuts).
- “+” next to the selected node – tap for a child, drag to place it; larger touch targets, double tap selects a word.
- Long press on a top bar icon shows its name.
- Map fits the screen on open; editing zooms to 100%; the browser’s forced dark mode no longer repaints the app.
- More reliable file opening in Brave / Chrome on Android (file name shown on top, “opened” toast).

**Map**

- Arrows (relations) between nodes, with their own menu (delete one or all of a node’s arrows, undo from the toast).
- Dotted background with optional parallax, palettes, bundled fonts (Nunito, Kalam, Archivo Narrow), “Map style” panel saved in the file.
- Drag & drop: centre of a node = child, edge = sibling; the view scrolls only as much as needed.
- “Move to…” (Ctrl+M, `m`, `:m`), “New root – separate map next to it”, an only child sits on its parent’s axis.

**Markdown view**

- Edit bar (indent, outdent, bullet toggle, delete line), search in text, faded markers, map settings at the end of the file.
- Vim mode on desktop (Tab / Shift+Tab indent, `:q` back to the map); on the phone Enter continues the list.

**Keyboard and search**

- One table of actions for help, menus, palette and the which-key hint (prefix or count + 400 ms).
- Search ignores Polish diacritics and case, list of all matches, fuzzy palette search by name or shortcut.

**Safety and export**

- Autosave never overwrites a file changed on disk (e.g. Syncthing) or a map from another tab – it asks; warning when browser storage is full.
- “New map” asks when the current one would be lost.
- Export to Markdown without hidden markers, plus SVG and PNG.

**Development**

- Type checking (JSDoc, strict), Oxfmt, commit gate with tests of the changed area; full tests and a performance check only for `v*` tags.

## 0.3.0 – 2026-11-22

Starting point of this repository: mind-map PWA with Markdown files, four layouts and Playwright tests.
