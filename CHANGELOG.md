# Changelog

What changed in each release of mindme. Details and reasons (in Polish): [`docs/decyzje.md`](docs/decyzje.md).

## 0.5.0 – 2026-12-17

Node content: notes, links and tasks. Files saved by 0.3 and 0.4 open without changes.

**Notes**

- A note under any node, saved in the file as a `>` quote under the node; 📝 on the map opens it.
- Desktop: note box under the node; phone: panel sliding up from the bottom.
- Ctrl+Shift+Enter, `gn`, `:note`, “Note” and “Delete note” in menus; search also finds text in notes; notes are shown in the tree view and in the Markdown export.

**Links**

- `[text](url)` and bare `https://…` (shortened on the map), underlined in the branch colour.
- Ctrl/Cmd+click or ↗ on the selected node opens the link in a new tab; “Open link” (Alt+Enter) in menus and palette, a list when there are several.
- Pasting an address onto selected text while editing makes a link; search also matches inside addresses.

**Tasks**

- `- [ ] text` / `- [x] text` in the file; a checkbox in front of the node text – click to tick it.
- “Task” (Ctrl+Enter, `t`) cycles plain → open → done → plain; can be undone.
- Done tasks are faded and struck through; a parent shows how many of its tasks are done (“3/5”).
- Tasks in the tree view and in SVG / PNG export.

**Tree view**

- Outline of the map (Ctrl+Shift+O, `gt`, `:tree`): arrows and `hjkl` like an outliner, Alt+arrows / `HJKL` move nodes, editing in the row, context menu, filter field, arrow targets, drag by the ⋮⋮ handle (mouse and touch).

**Other**

- The whole map fits the view on start and after opening a file, also on desktop.
- Saving without file access downloads a copy and says the original is unchanged, with a hint how to overwrite it.
- More tests: undo / redo after every operation, navigation and dragging in every layout, a format guard with all markers at once.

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
