// Typy wspólne dla skryptów z www/js (zwykłe skrypty – wspólny zakres globalny).
// Plik tylko dla TypeScriptu (`npm run check`), nie jest ładowany w przeglądarce.

/** Węzeł mapy. Pola układu (x, y, w, h, lines, s) wypełnia `lay()`; `y` to środek węzła. */
interface MapNode {
  id: number;
  text: string;
  children: MapNode[];
  collapsed: boolean;
  /** niewidoczny kontener `root` (id 0); jego dzieci to korzenie map */
  top?: boolean;
  /** frontmatter pliku (`---` … `---`, bez końcowego znaku nowej linii) – tylko w kontenerze `root` */
  fm?: string;
  /** trwały identyfikator w pliku (`<!--id:k3-->`), tylko gdy węzeł ma relację (R.5) */
  key?: string;
  /** relacje: identyfikatory węzłów docelowych (`<!--rel:m7-->`) */
  rel?: string[];
  /** notatka do węzła (4.1): surowy tekst, w pliku linie `>` pod węzłem; brak = bez notatki */
  note?: string;
  /** zadanie (4.3): 0 – do zrobienia `[ ]`, 1 – zrobione `[x]`; brak = zwykły węzeł (korzeń nigdy) */
  task?: 0 | 1;
  /** liczba linii, których mapa nie pokazuje – tylko w kontenerze zwróconym przez `parse` */
  skip?: number;
  /** numery tych linii (od 1, razem z frontmatterem) – tylko w kontenerze zwróconym przez `parse` */
  skipAt?: number[];
  /** miejsce upuszczenia w trakcie przeciągania (id −1) */
  ph?: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  lines: string[];
  /** strona gałęzi: 1 – prawo, −1 – lewo, 0 – układ „dół” */
  s: number;
}

/** Wynik `find()`: węzeł i jego rodzic (`null` tylko dla kontenera). */
interface Found {
  n: MapNode;
  p: MapNode | null;
}

/** Styl mapy zapisywany w pliku jako `<!--style:{…}-->` (tylko różnice od `DEF`). */
interface MapStyle {
  font: string;
  weight: string;
  palette: string;
  edge: number;
  edgeStyle: string;
  nb: number;
  radius: number;
  fill: string;
  fs: number;
  maxw: number;
  gapX: number;
  gapY: number;
  gapTree: number;
  colors: string[];
}
type StyleKey = keyof MapStyle;

/** Pozycja wyświetlana węzła (animacja sprężynowa). */
interface Pos {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** Węzeł chowający się do przodka po zwinięciu/usunięciu. */
interface Ghost {
  n: MapNode;
  col: string;
  anc?: MapNode;
  d0?: number;
  k?: number;
  done?: boolean;
}

/** Element narysowany w bieżącej klatce. */
interface DrawNode {
  n: MapNode;
  col: string;
  g: SVGGElement;
  ghost?: Ghost;
}
interface DrawEdge {
  p: MapNode;
  c: MapNode;
  el: SVGPathElement;
  ghost: Ghost | null;
  /** relacja w dwie strony – grot także na początku (tylko relacje) */
  bi?: boolean;
}

/** Trwające przeciąganie węzła. */
interface DragState {
  id: number;
  node: MapNode;
  ph: MapNode;
  pre: string;
  col: string;
  off: Map<number, [number, number]>;
  from: [number, number];
  gdx: number;
  gdy: number;
  gx: number;
  gy: number;
  cx: number;
  cy: number;
  home: DropTarget;
  target?: number;
  edgeT?: number;
  /** przeciąganie palcem: miejsce upuszczenia przenosi się ze zwłoką */
  touch?: boolean;
  /** miejsce, nad którym palec czeka (jeszcze nieprzeniesione) */
  wait?: DropTarget;
}
/** Miejsce upuszczenia: rodzic i brat, przed którym wstawić (`null` = na koniec). */
interface DropTarget {
  p: MapNode;
  before: MapNode | null;
}

/** Wciśnięcie wskaźnika na mapie (przed rozpoznaniem gestu). */
interface PointerDrag {
  x: number;
  y: number;
  tx: number;
  ty: number;
  id: number;
  touch: boolean;
}

/** Trwająca edycja tekstu w węźle. */
interface EditState {
  id: number;
  isNew?: boolean;
  pre: string;
  old: string;
  back?: number;
}

/** Czynność z tabeli `ACT` (actions.js): pomoc, menu i paleta komend biorą z niej nazwę i skróty. */
interface Act {
  id: string;
  /** nazwa (w pomocy z małej litery) */
  t: string;
  ic?: string;
  /** skróty zwykłe; pierwszy jest pokazywany w menu i w palecie */
  k?: string[];
  /** skróty vim */
  v?: string[];
  /** skrót vim przyjmuje licznik (np. 3j) – pokazuje go dymek podpowiedzi po wpisaniu liczby; obsługa w `normal()` */
  cnt?: boolean;
  /** komenda „:” (bez dwukropka) i jej inne zapisy */
  c?: string;
  ca?: string[];
  /** objaśnienie w menu (po najechaniu); w pomocy w nawiasie, jeśli nie ma `d` */
  tip?: string;
  /** dopisek w pomocy */
  d?: string;
  /** uruchom; bez `f` czynność jest tylko w pomocy (poruszanie się) */
  f?: () => unknown;
  /** powód niedostępności ('' = dostępna) */
  off?: () => string;
  /** id rozszerzenia (`EXT`); wyłączone – czynności nie ma w menu ani w palecie */
  ext?: string;
  /** false – nie pokazuj w palecie */
  pal?: boolean;
  /** wiersz w pomocy: false – brak, para – zamiast skrótów i nazwy */
  help?: false | [string, string];
}

/** Pozycja na liście palety komend. */
interface PalItem {
  id: string;
  t: string;
  keys: string[];
  /** powód niedostępności ('' = dostępna) */
  off: string;
  f: () => unknown;
  /** id zapamiętywane jako ostatnio użyte ('' – nie zapamiętuj) */
  rec: string;
  /** pozycje dopasowanych znaków nazwy (`[...t]`) – wyróżnione litery */
  hit?: number[];
  /** tryb listy: drobna, wyszarzona linia pod tekstem (ścieżka od korzenia) */
  sub?: string;
}

/** Pozycja trybu listy palety (`openList`; dla węzłów mapy – `nodeItems`). */
interface ListItem {
  /** id węzła (albo inny numer pozycji) */
  id: number;
  /** tekst w jednym wierszu (za długi kończy się „…”) */
  t: string;
  /** drobna linia pod tekstem, np. ścieżka „Mapa › Projekt” ('' – bez niej) */
  sub?: string;
  /** pozycje znaków `[...t]` do wyróżnienia, gdy nic nie wpisano */
  hit?: number[];
  /** powód niedostępności (szara, na końcu, strzałki ją pomijają) */
  off?: string;
}

/** Tryb listy palety (`openList`): lista trafień (2.5), „Przenieś do…” (2.7), `:lint` (4.8). */
interface PalList {
  /** tytuł nad listą, np. „Trafienia (7)” */
  title: string;
  items: ListItem[];
  /** Enter / klik – paleta jest już zamknięta */
  pick: (it: ListItem) => unknown;
  /** wpisywane litery zawężają listę (dopasowanie z 2.3); bez tego pole jest tylko do odczytu i niewidoczne */
  filter?: boolean;
  /** przy zawężaniu litery pasują także do ścieżki (`sub`), np. „proj bad” znajdzie „Badania” pod „Projekt” */
  path?: boolean;
  /** podpowiedź w pustym polu (domyślnie „Wpisz, żeby zawęzić…”) */
  hint?: string;
  /** napis, gdy nic nie pasuje (domyślnie „Nic nie pasuje”) */
  none?: string;
}

/** Pozycja menu (`openMenu`). */
interface MenuItem {
  ic: string;
  t: string;
  f: () => unknown;
  id?: string;
  k?: string;
  tip?: string;
  off?: boolean;
  on?: boolean;
  /** szary dopisek pod nazwą – gdzie powstanie węzeł (`MSUB`, punkt 10) */
  sub?: string;
  /** stuknięcie nie zamyka menu (np. „Układ” rozwija kafelki w panelu) */
  keep?: boolean;
}
/** rząd kafelków w menu, zwinięty, dopóki pozycja z `keep` go nie rozwinie (`menuGrid`) */
interface MenuGrid {
  grid: MenuItem[];
  gid: string;
}
type MenuEntry = MenuItem | '-' | { head: string } | MenuGrid;

/** Pozycja panelu „Wygląd mapy”: suwak (min/max/step) albo przyciski wyboru (opts). */
interface SideItem {
  k: StyleKey;
  t: string;
  font?: number;
  opts?: [string, string][];
  min?: number;
  max?: number;
  step?: number;
  u?: string;
}

/** Elementy strony według id – typ zwracany przez `$()`. */
/** czynność paska widoku .md (mdbar.js, `MDA`) */
interface MdAct {
  id: string;
  ic: string;
  /** nazwa (objaśnienie, aria-label, pomoc) */
  t: string;
  /** skrót w polu tekstu */
  k: string;
  /** krótki podpis pod ikoną (telefon) */
  l: string;
  /** dopisek w pomocy */
  d?: string;
  /** kreska przed przyciskiem */
  sep?: boolean;
  /** miejsce na pasku telefonu (1…); brak – na telefonie w menu „Więcej” */
  p?: number;
  /** tylko na pasku telefonu (na komputerze jest w górnym pasku) */
  ph?: boolean;
}
/** zmiana tekstu w widoku .md: zastąp [from, to) tekstem `text`, potem zaznacz [s, e) */
interface MdEdit {
  from: number;
  to: number;
  text: string;
  s: number;
  e: number;
}
interface Elements {
  top: HTMLDivElement;
  main: HTMLDivElement;
  sv: SVGSVGElement;
  dots: HTMLDivElement;
  g: SVGGElement;
  txt: HTMLTextAreaElement;
  ed: HTMLTextAreaElement;
  edemo: HTMLButtonElement;
  plus: HTMLButtonElement;
  plusLn: SVGSVGElement;
  pbar: HTMLDivElement;
  help: HTMLDivElement;
  side: HTMLElement;
  menu: HTMLDivElement;
  emo: HTMLDivElement;
  note: HTMLDivElement;
  noteH: HTMLElement;
  noteX: HTMLButtonElement;
  noteT: HTMLTextAreaElement;
  srW: HTMLDivElement;
  srBox: HTMLDivElement;
  srBack: HTMLButtonElement;
  srIc: HTMLSpanElement;
  sr: HTMLInputElement;
  srK: HTMLElement;
  fcP: HTMLDivElement;
  fcPT: HTMLSpanElement;
  fcPX: HTMLButtonElement;
  tagF: HTMLDivElement;
  tagFT: HTMLSpanElement;
  tagFX: HTMLButtonElement;
  srRes: HTMLDivElement;
  srT: HTMLDivElement;
  srL: HTMLDivElement;
  srBtn: HTMLButtonElement;
  clip: HTMLTextAreaElement;
  ask: HTMLDialogElement;
  askt: HTMLParagraphElement;
  askf: HTMLTextAreaElement;
  askb: HTMLDivElement;
  wk: HTMLDivElement;
  st: HTMLDivElement;
  mode: HTMLSpanElement;
  info: HTMLSpanElement;
  hint: HTMLSpanElement;
  save: HTMLSpanElement;
  tl: HTMLDivElement;
  tr: HTMLDivElement;
  bm: HTMLButtonElement;
  bu: HTMLButtonElement;
  br: HTMLButtonElement;
  bf: HTMLButtonElement;
  bz: HTMLButtonElement;
  bvt: HTMLButtonElement;
  fn: HTMLSpanElement;
  fnT: HTMLSpanElement;
  dot: HTMLSpanElement;
  toast: HTMLDivElement;
  bv: HTMLButtonElement;
  bt: HTMLButtonElement;
  btr: HTMLButtonElement;
  tree: HTMLDivElement;
  bp: HTMLButtonElement;
  mdBar: HTMLDivElement;
  mdHl: HTMLDivElement;
  mdFind: HTMLDivElement;
  mdQ: HTMLInputElement;
  mdQn: HTMLSpanElement;
  mdQx: HTMLButtonElement;
  // tworzone dynamicznie (pomoc, panel wyglądu)
  hx: HTMLButtonElement;
  sx: HTMLButtonElement;
  sreset: HTMLButtonElement;
  paledit: HTMLButtonElement;
  palreset: HTMLButtonElement;
  paled: HTMLDivElement;
  sdef: HTMLButtonElement;
  slay: HTMLSpanElement;
  spal: HTMLSpanElement;
  [k: `sn-${string}`]: HTMLInputElement;
}

// File System Access API (Chrome/Edge) – brak w lib.dom
interface FileSystemFileHandle {
  createWritable(): Promise<{ write(d: string): Promise<void>; close(): Promise<void> }>;
}
interface Window {
  showSaveFilePicker?: (o?: object) => Promise<FileSystemFileHandle>;
  showOpenFilePicker?: (o?: object) => Promise<FileSystemFileHandle[]>;
}
