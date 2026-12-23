import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ART_ROOT } from './lib/build.ts';

/**
 * Draws Terminus's candidate structures (M8-WORLD-TERMINUS, docs/design/campaign-ch7-8-2026-12.md §3.3 and §3.4) as
 * indexed pixel recipes, once, with deterministic shape functions (no randomness, no external input). Seen from above,
 * facing north, light from the upper left, palette ramps only. All candidate art. Design language "Meridian Legacy"
 * (interlocked rings, pale alloy and black graphite, luminous seams, gaps of one or two pixels), like the vault's.
 *
 * - `station.jump-gate-broken` (stations): the Broken Gate's ring, 208 px: a great ring of graphite segments, three of
 *   them gone and one drifted out of true, its seams dark but for a few cells still lit; drawn as a landmark over the
 *   jump gate at its centre.
 * - `station.archive-stacks`: the Archive's stacks, three rows of tall black slabs with pale caps and seams.
 * - `station.archive-cache`: a sealed pale case on the stack floor (a cache landmark).
 * - `station.archive-index`: the reading room's index plates, a grid of plates with numbers on them and no words.
 * - `station.meridian-archivist`: the lens on its machine panel (the Archive's contact sprite; T6 adds the contact).
 * - `station.heart-core`: the Heart Chamber's core, 200 px, three spokes to its stabilisers; the vault seal sits on it.
 * - `station.meridian-emitter`: the Guardian's emitter, a beacon's rings round a three-pronged horn.
 * - `station.choir-buoy`: one of the Choir's route buoys (Rill's beacon chain at the Broken Gate).
 * - `building.union.gate-relay` (buildings): the gate relay, a coil mast on a Union frame with a relic cell.
 *
 * Usage: node tools/art/terminus-structures.ts   (rewrites those recipe files)
 */

type Legend = Record<string, { ramp: string; tone: number; shade: 'auto' | 'flat' | 'round' }>;

const ring = (x: number, y: number, cx: number, cy: number, r: number, w: number): boolean => Math.abs(Math.hypot(x + 0.5 - cx, y + 0.5 - cy) - r) <= w / 2;
const seg = (x: number, y: number, ax: number, ay: number, bx: number, by: number, w: number): boolean => {
  const px = x + 0.5 - ax;
  const py = y + 0.5 - ay;
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - t * dx, py - t * dy) <= w / 2;
};
/** Deterministic hash in 0..1. */
const hash = (x: number, y: number, salt: number): number => {
  let h = Math.imul(x * 374761393 + y * 668265263 + salt * 2246822519, 1);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Angle in degrees 0..360 from north, clockwise. */
const bearing = (dx: number, dy: number): number => ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;

const MERIDIAN: Legend = {
  P: { ramp: 'meridian-pale', tone: 3, shade: 'auto' },
  p: { ramp: 'meridian-pale', tone: 2, shade: 'auto' },
  q: { ramp: 'meridian-pale', tone: 0, shade: 'flat' },
  s: { ramp: 'meridian-seam', tone: 1, shade: 'flat' },
  S: { ramp: 'meridian-seam', tone: 0, shade: 'flat' },
  L: { ramp: 'meridian-seam', tone: 2, shade: 'flat' },
  G: { ramp: 'tessel-graphite', tone: 3, shade: 'auto' },
  g: { ramp: 'tessel-graphite', tone: 2, shade: 'auto' },
  e: { ramp: 'tessel-graphite', tone: 1, shade: 'flat' },
  E: { ramp: 'tessel-graphite', tone: 4, shade: 'flat' },
  K: { ramp: 'space-navy', tone: 0, shade: 'flat' },
  k: { ramp: 'space-navy', tone: 1, shade: 'flat' },
  V: { ramp: 'quor-violet', tone: 3, shade: 'flat' },
  v: { ramp: 'quor-violet', tone: 1, shade: 'flat' },
};

// ---------- The Broken Gate's ring ----------

/** The ring's gaps (bearing ranges, degrees) and the one drifted segment. */
const GAPS: readonly [number, number][] = [[28, 52], [150, 166], [262, 290]];
const DRIFT = { from: 196, to: 236, out: 9 };

function brokenRing(x: number, y: number): string {
  const C = 104;
  let dx = x + 0.5 - C;
  let dy = y + 0.5 - C;
  let b = bearing(dx, dy);
  // The drifted segment: drawn pushed out along its own bearing.
  if (b >= DRIFT.from - 4 && b <= DRIFT.to + 4) {
    const mid = (((DRIFT.from + DRIFT.to) / 2) * Math.PI) / 180;
    dx -= Math.sin(mid) * DRIFT.out;
    dy += Math.cos(mid) * DRIFT.out;
    b = bearing(dx, dy);
    if (b < DRIFT.from || b > DRIFT.to) return '.';
  } else if (b > DRIFT.from - 6 && b < DRIFT.to + 6) return '.';
  for (const [a0, a1] of GAPS) if (b >= a0 && b <= a1) {
    // A few broken stubs float in the gaps.
    const d = Math.hypot(dx, dy);
    const mid = (a0 + a1) / 2;
    if (Math.abs(b - mid) < 2.4 && d > 84 && d < 90) return 'e';
    return '.';
  }
  const d = Math.hypot(dx, dy);
  if (d > 95 || d < 74) return '.';
  // Segment joints every 15 degrees: a one-pixel gap.
  const cell = Math.floor(b / 15);
  if (Math.abs(b - Math.round(b / 15) * 15) < 0.55) return '.';
  // Inner and outer lips of pale alloy, a graphite body between, the seam down the middle.
  if (d > 93) return 'p';
  if (d < 76) return 'P';
  if (Math.abs(d - 84.5) < 0.8) return hash(cell, 1, 7) < 0.22 ? 'L' : 'S';
  // Node blocks at every third joint.
  if (cell % 3 === 0 && Math.abs(b - cell * 15 - 7.5) < 3) return 'G';
  return d < 84.5 ? 'g' : 'e';
}

// ---------- The Archive ----------

/** The stacks: three rows of slabs (x0, x1 per slab; rows' y0, y1). */
const STACK_ROWS = [
  { y0: 6, y1: 52, xs: [[8, 34], [40, 66], [72, 98], [130, 156], [162, 188], [194, 220], [226, 250]] },
  { y0: 62, y1: 108, xs: [[8, 34], [40, 66], [72, 98], [104, 124], [162, 188], [194, 220], [226, 250]] },
  { y0: 118, y1: 164, xs: [[8, 34], [40, 66], [104, 124], [130, 156], [162, 188], [194, 220]] },
];

function stacks(x: number, y: number): string {
  for (const row of STACK_ROWS) {
    if (y < row.y0 || y > row.y1) continue;
    for (const [x0, x1] of row.xs) {
      if (x < x0! || x > x1!) continue;
      // A slab seen from above: a pale cap at the top edge, a graphite face, seams of light in shelves.
      if (y <= row.y0 + 2) return 'P';
      if (x === x0 || x === x1) return x === x0 ? 'G' : 'e';
      if ((y - row.y0) % 8 === 4) return hash(Math.floor(x / 6), y, x0!) < 0.3 ? 's' : 'S';
      if ((x - x0!) % 9 === 0) return 'e';
      return 'g';
    }
    // Bridges between the slabs at the middle of the row.
    if (Math.abs(y - (row.y0 + row.y1) / 2) <= 1 && x > 8 && x < 250 && x % 2 === 0) return 'k';
  }
  return '.';
}

function cache(x: number, y: number): string {
  const C = 20;
  // A sealed pale case: a lid in two halves with a seam between, a lamp at each end, a broken ring round it.
  if (x >= 8 && x <= 31 && y >= 11 && y <= 28) {
    if (x === 19 || x === 20) return 'L';
    if (y === 11 || x === 8) return 'P';
    if (y === 28 || x === 31) return 'q';
    if ((x - 8) % 6 === 0) return 'g';
    return x < 19 ? 'P' : 'p';
  }
  if (seg(x, y, 10, 9, 29, 9, 2) || seg(x, y, 10, 30, 29, 30, 2)) return 'e';
  if (ring(x, y, C, C, 17, 1.2) && Math.abs(Math.sin(Math.atan2(y + 0.5 - C, x + 0.5 - C) * 2)) > 0.35) return 's';
  return '.';
}

/** The index plates: digits drawn as 3x5 cells; plates in a 4 x 3 grid, each with a number and no word. */
const DIGITS: Record<string, string> = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001011001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001111',
};
const INDEX = ['14', '7', '303', '22', '9', '61', '118', '40', '5', '271', '86', '33'];

function indexPlates(x: number, y: number): string {
  const cols = 4;
  const pw = 18;
  const ph = 12;
  const gx = Math.floor((x - 2) / (pw + 2));
  const gy = Math.floor((y - 2) / (ph + 2));
  if (x < 2 || y < 2 || gx >= cols || gy >= 3) return '.';
  const lx = x - 2 - gx * (pw + 2);
  const ly = y - 2 - gy * (ph + 2);
  if (lx >= pw || ly >= ph) return '.';
  // The number, centred, in seam light.
  const num = INDEX[gy * cols + gx]!;
  const w = num.length * 4 - 1;
  const ox = Math.floor((pw - w) / 2);
  const oy = 4;
  const cx = lx - ox;
  const cy = ly - oy;
  if (cx >= 0 && cx < w && cy >= 0 && cy < 5 && cx % 4 < 3) {
    const g = DIGITS[num[Math.floor(cx / 4)]!]!;
    if (g[cy * 3 + (cx % 4)] === '1') return 'L';
  }
  if (lx === 0 || ly === 0) return 'P';
  if (lx === pw - 1 || ly === ph - 1) return 'e';
  return 'g';
}

function archivist(x: number, y: number): string {
  const C = 24;
  const dx = x + 0.5 - C;
  const dy = y + 0.5 - C;
  const d = Math.hypot(dx, dy);
  // The lens: a lit eye of seam light in a pale bezel, set in a square machine panel with vents and a broken ring round it.
  if (d <= 4) return 'L';
  if (d <= 7) return 's';
  if (d <= 8.6) return 'K';
  if (d <= 10.6) return 'P';
  if (x >= 9 && x <= 38 && y >= 9 && y <= 38) {
    if (x === 9 || y === 9) return 'G';
    if (x === 38 || y === 38) return 'e';
    if (y >= 33 && y <= 35 && x >= 14 && x <= 33 && x % 2 === 0) return 'k';
    if ((x === 12 || x === 35) && (y === 12 || y === 35)) return 'P';
    return 'g';
  }
  if (ring(x, y, C, C, 21, 1.6) && Math.abs(Math.cos(Math.atan2(dy, dx) * 2)) > 0.3) return 'p';
  return '.';
}

function heartCore(x: number, y: number): string {
  const C = 100;
  const dx = x + 0.5 - C;
  const dy = y + 0.5 - C;
  const d = Math.hypot(dx, dy);
  const b = bearing(dx, dy);
  // Three spokes to the stabilisers (north, south-east, south-west): graphite arms with a seam down them.
  for (const a of [0, 120, 240]) {
    const r = (a * Math.PI) / 180;
    const ex = C + Math.sin(r) * 98;
    const ey = C - Math.cos(r) * 98;
    if (d > 58 && seg(x, y, C, C, ex, ey, 2)) return 'L';
    if (d > 58 && seg(x, y, C, C, ex, ey, 9)) return d > 92 ? 'P' : 'g';
  }
  if (d > 86) return '.';
  // Outer rim of pale alloy in twelve plates; an inner graphite floor; a violet glow round the seat of the seal.
  if (d > 78) return Math.abs(b - Math.round(b / 30) * 30) < 0.9 ? '.' : d > 84 ? 'p' : 'P';
  if (d > 76) return 'K';
  if (Math.abs(d - 68) < 0.8) return 'L';
  if (d > 62) return Math.abs(b - Math.round(b / 15) * 15) < 1.2 ? 'e' : 'G';
  if (d > 58) return d > 61 ? 'v' : 'V';
  // The core under the seal: a bright seam well.
  if (d > 20) return Math.floor(d / 6) % 2 === 0 ? 'g' : 'e';
  return d > 10 ? 's' : 'L';
}

function emitter(x: number, y: number): string {
  const C = 18;
  const dx = x + 0.5 - C;
  const dy = y + 0.5 - C;
  const d = Math.hypot(dx, dy);
  const a = Math.atan2(dy, dx);
  // A beacon's broken rings round a three-pronged horn of seam light: what the Guardian hears.
  if (d <= 2.6) return 'L';
  for (const k of [0, 1, 2]) {
    const r = -Math.PI / 2 + (k * 2 * Math.PI) / 3;
    if (seg(x, y, C, C, C + Math.cos(r) * 9, C + Math.sin(r) * 9, 2.2)) return 's';
    if (Math.hypot(dx - Math.cos(r) * 10, dy - Math.sin(r) * 10) <= 1.8) return 'L';
  }
  if (ring(x, y, C, C, 13.2, 2.6) && Math.abs(Math.sin(a * 3)) > 0.22) return 'P';
  if (ring(x, y, C, C, 16.4, 1.4) && Math.abs(Math.cos(a * 3)) > 0.3) return 'p';
  return '.';
}

// ---------- The Choir's route buoys ----------

function buoy(x: number, y: number): string {
  const C = 12;
  const dx = x + 0.5 - C;
  const dy = y + 0.5 - C;
  const d = Math.hypot(dx, dy);
  // A steel float, a ring of ochre lantern glass round it, a brass cap with the lamp; four short fins.
  if (d <= 2) return 'Y';
  if (d <= 4) return 'B';
  if (d <= 5.2) return 'k';
  if (d <= 7.4) return Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI / 4))) % 2 === 0 ? 'O' : 'o';
  if (d <= 8.6) return 'T';
  for (const [fx, fy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) if (seg(x, y, C + fx * 8, C + fy * 8, C + fx * 11, C + fy * 11, 2)) return 'T';
  return '.';
}

const BUOY: Legend = {
  T: { ramp: 'steel', tone: 2, shade: 'auto' },
  k: { ramp: 'space-navy', tone: 1, shade: 'flat' },
  O: { ramp: 'industrial-ochre', tone: 3, shade: 'flat' },
  o: { ramp: 'industrial-ochre', tone: 1, shade: 'flat' },
  B: { ramp: 'klykk-brass', tone: 3, shade: 'round' },
  Y: { ramp: 'thrum-glow', tone: 2, shade: 'flat' },
};

// ---------- The gate relay (a colony building) ----------

function relay(x: number, y: number): string {
  // A Union frame (22 x 16), a coil mast on it wound with seam light, a relic cell clamped beside it.
  if (y >= 12 && y <= 15 && x >= 1 && x <= 20) return y === 12 ? 'O' : 'T';
  if (x >= 6 && x <= 11 && y >= 1 && y <= 11) {
    if (x === 6 || x === 11) return 'T';
    return y % 3 === 0 ? 'l' : 'c';
  }
  if (x >= 14 && x <= 18 && y >= 6 && y <= 11) return y === 6 ? 'w' : x === 14 ? 'W' : 'R';
  if (y === 0 && x >= 7 && x <= 10) return 'l';
  return '.';
}

const RELAY: Legend = {
  O: { ramp: 'industrial-ochre', tone: 2, shade: 'auto' },
  T: { ramp: 'steel', tone: 1, shade: 'flat' },
  c: { ramp: 'steel', tone: 3, shade: 'round' },
  l: { ramp: 'meridian-seam', tone: 1, shade: 'flat' },
  W: { ramp: 'meridian-pale', tone: 3, shade: 'flat' },
  w: { ramp: 'steel', tone: 3, shade: 'flat' },
  R: { ramp: 'quor-violet', tone: 2, shade: 'auto' },
};

interface Recipe {
  id: string;
  dir: 'stations' | 'buildings';
  file: string;
  kind: 'station' | 'building';
  description: string;
  w: number;
  h: number;
  legend: Legend;
  paint: (x: number, y: number) => string;
  manufacturer?: string;
  species?: string;
  atlasPage?: number;
  /** The R5 World Magitech layer (tools/art/lib/magitech.ts): the Choir's and the colony's own humstone. Meridian works carry none. */
  magitech?: Record<string, unknown>;
}

const BY = 'Drawn by tools/art/terminus-structures.ts (M8-WORLD-TERMINUS).';
const recipes: Recipe[] = [
  { id: 'station.jump-gate-broken', dir: 'stations', file: 'jump-gate-broken.json', kind: 'station', w: 208, h: 208, legend: MERIDIAN, paint: brokenRing, species: 'meridian', atlasPage: 2,
    description: `The Broken Gate's ring (candidate, procedural), 208 px: a great ring of black graphite segments between pale alloy lips, a dark seam down its middle with a few cells still lit blue, nodes at every third joint; three segments gone (stubs floating in the gaps) and one drifted out of true to the south-west. Drawn as a landmark over the jump gate at its centre. ${BY}` },
  { id: 'station.archive-stacks', dir: 'stations', file: 'archive-stacks.json', kind: 'station', w: 258, h: 170, legend: MERIDIAN, paint: stacks, species: 'meridian', atlasPage: 2,
    description: `The Archive's stacks (candidate, procedural): three rows of tall black slabs seen from above, each with a pale cap on its north edge and shelves of faint blue seam light down its face, a few slabs missing, catwalks between them. ${BY}` },
  { id: 'station.archive-cache', dir: 'stations', file: 'archive-cache.json', kind: 'station', w: 40, h: 40, legend: MERIDIAN, paint: cache, species: 'meridian',
    description: `An Archive cache (candidate, procedural): a sealed case of pale alloy with a lid in two halves and a lit seam between them, graphite runners at each end, a broken ring of seam light round it. ${BY}` },
  { id: 'station.archive-index', dir: 'stations', file: 'archive-index.json', kind: 'station', w: 84, h: 46, legend: MERIDIAN, paint: indexPlates, species: 'meridian',
    description: `The Archive's reading room (candidate, procedural): twelve graphite index plates with pale top edges in a grid, each with a number lit in seam blue and no word anywhere. ${BY}` },
  { id: 'station.meridian-archivist', dir: 'stations', file: 'meridian-archivist.json', kind: 'station', w: 48, h: 48, legend: MERIDIAN, paint: archivist, species: 'meridian',
    description: `The Archive's lens (candidate, procedural): a lit blue lens in a pale bezel, set in a square graphite machine panel with bolts and a vent grille, a broken pale ring round it. The Archivist's contact sprite; its portrait is drawn by tools/art/machine-portrait.ts. ${BY}` },
  { id: 'station.heart-core', dir: 'stations', file: 'heart-core.json', kind: 'station', w: 200, h: 200, legend: MERIDIAN, paint: heartCore, species: 'meridian', atlasPage: 2,
    description: `The Heart Chamber's core (candidate, procedural), 200 px: a round graphite floor in a rim of twelve pale plates, a violet glow round the seat where the vault seal sits, a seam ring of light, and three graphite spokes with lit seams out to the stabilisers (north, south-east, south-west). ${BY}` },
  { id: 'station.meridian-emitter', dir: 'stations', file: 'meridian-emitter.json', kind: 'station', w: 36, h: 36, legend: MERIDIAN, paint: emitter, species: 'meridian',
    description: `A Meridian emitter (candidate, procedural): broken rings of pale alloy round a three-pronged horn of seam light, each prong tipped with a lit node. The Guardian answers its tone. ${BY}` },
  { id: 'station.choir-buoy', dir: 'stations', file: 'choir-buoy.json', kind: 'station', w: 24, h: 24, legend: BUOY, paint: buoy, manufacturer: 'choir-of-routes',
    magitech: { magic: 'violet', glint: false, clasp: 'klykk-brass', note: 'The lamp burns in a humstone glass: the Choir light their routes with it.', features: [{ kind: 'glass', rect: [10, 10, 4, 4], from: 'thrum-glow' }] },
    description: `A Choir of Routes route buoy (candidate, procedural): a steel float with four short fins, a ring of ochre lantern glass round a brass cap and its lamp. Rill's chain of them marks the way in to Gatewatch. ${BY}` },
  { id: 'building.union.gate-relay', dir: 'buildings', file: 'gate-relay.json', kind: 'building', w: 22, h: 16, legend: RELAY, paint: relay, manufacturer: 'union-works', species: 'human',
    magitech: { magic: 'violet', glint: true, clasp: 'steel', note: 'The relic cell is set in humstone glass, which holds the ring open from far away.', features: [{ kind: 'glass', rect: [15, 7, 4, 5], from: 'quor-violet' }] },
    description: `Union Works gate relay (candidate, procedural): a steel coil mast wound with blue seam light on an ochre frame, a violet relic cell in a pale clamp beside it. ${BY}` },
];

for (const r of recipes) {
  const rows: string[] = [];
  for (let y = 0; y < r.h; y++) {
    let row = '';
    for (let x = 0; x < r.w; x++) row += r.paint(x, y);
    rows.push(row);
  }
  const used = new Set(rows.join(''));
  const legend = Object.fromEntries(Object.entries(r.legend).filter(([k]) => used.has(k)));
  const recipe = {
    id: r.id,
    assetVersion: 1,
    kind: r.kind,
    approval: 'candidate',
    description: r.description,
    forward: 'north',
    ...(r.manufacturer ? { manufacturer: r.manufacturer } : {}),
    // Atlas page 2 (page 0 is full; page 1 holds the Nacre and Pale ports): every Terminus sprite.
    atlasPage: r.atlasPage ?? 2,
    ...(r.species ? { species: r.species } : {}),
    ...(r.magitech ? { magitech: r.magitech } : {}),
    size: [r.w, r.h],
    pivot: [Math.floor(r.w / 2), Math.floor(r.h / 2)],
    mirror: false,
    outline: { ramp: 'space-navy', tone: 0 },
    legend,
    rows,
    anchors: [],
  };
  const out = join(ART_ROOT, 'recipes', r.dir, r.file);
  writeFileSync(out, `${JSON.stringify(recipe, null, 2)}\n`);
  console.log(`wrote ${out}`);
}
