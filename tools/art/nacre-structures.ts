import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ART_ROOT } from './lib/build.ts';

/**
 * Draws Nacre's candidate structures (M4-17a) as indexed pixel recipes in art/recipes/stations: Farwatch Lab
 * (`station.farwatch.lab`), a Farwatch observation buoy (`station.farwatch.buoy`), and the Silent Vault's black
 * Meridian pylon (`station.meridian.vault-pylon`) and sealed Heart (`station.meridian.vault-heart`). Seen from
 * above, facing north. Deterministic shape functions (no randomness, no external input) write each grid once;
 * the tracked JSON grids are the art source, compiled like every recipe, and all of them are candidate art.
 *
 * Usage: node tools/art/nacre-structures.ts   (rewrites the four recipe files)
 */

type Grid = string[][];

function grid(w: number, h: number): Grid {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => '.'));
}

function put(g: Grid, x: number, y: number, ch: string): void {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  if (yi >= 0 && yi < g.length && xi >= 0 && xi < g[0]!.length) g[yi]![xi] = ch;
}

/** Fill every pixel whose centre passes `test`. */
function fill(g: Grid, test: (x: number, y: number) => boolean, ch: string): void {
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0]!.length; x++) if (test(x + 0.5, y + 0.5)) g[y]![x] = ch;
}

const disc = (g: Grid, cx: number, cy: number, r: number, ch: string): void => fill(g, (x, y) => Math.hypot(x - cx, y - cy) <= r, ch);
const ring = (g: Grid, cx: number, cy: number, r0: number, r1: number, ch: string): void => fill(g, (x, y) => { const d = Math.hypot(x - cx, y - cy); return d >= r0 && d <= r1; }, ch);
/** Pixels x0..x1, y0..y1 inclusive. */
const rect = (g: Grid, x0: number, y0: number, x1: number, y1: number, ch: string): void => fill(g, (x, y) => Math.floor(x) >= x0 && Math.floor(x) <= x1 && Math.floor(y) >= y0 && Math.floor(y) <= y1, ch);

/** A straight bar of half-width `hw` from (x0, y0) to (x1, y1). */
function bar(g: Grid, x0: number, y0: number, x1: number, y1: number, hw: number, ch: string): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = dx * dx + dy * dy;
  fill(g, (x, y) => {
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / len2));
    return Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy)) <= hw;
  }, ch);
}

/** A convex polygon (points in order). */
function poly(g: Grid, pts: readonly (readonly [number, number])[], ch: string): void {
  fill(g, (x, y) => {
    let sign = 0;
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i]!;
      const [bx, by] = pts[(i + 1) % pts.length]!;
      const c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
      if (c === 0) continue;
      const s = Math.sign(c);
      if (sign === 0) sign = s;
      else if (s !== sign) return false;
    }
    return true;
  }, ch);
}

interface Legend { readonly [ch: string]: { ramp: string; tone: number; shade: 'auto' | 'flat' | 'round' } }

function write(file: string, recipe: { id: string; description: string; size: [number, number]; pivot: [number, number]; legend: Legend; rows: Grid; anchors?: unknown[] }): void {
  const out = {
    id: recipe.id,
    assetVersion: 1,
    kind: 'station',
    approval: 'candidate',
    description: recipe.description,
    forward: 'north',
    size: recipe.size,
    pivot: recipe.pivot,
    mirror: false,
    outline: { ramp: 'space-navy', tone: 0 },
    legend: recipe.legend,
    rows: recipe.rows.map((r) => r.join('')),
    anchors: recipe.anchors ?? [],
  };
  const path = join(ART_ROOT, 'recipes/stations', file);
  writeFileSync(path, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`wrote ${path}`);
}

// ---------------------------------------------------------------- Farwatch Lab
{
  const W = 112;
  const C = 56;
  const g = grid(W, W);
  const TAU = Math.PI * 2;
  // Specimen tanks round the outside: five glowing jars on short struts.
  const tanks = [0, 60, 120, 180, 270].map((deg) => [C + Math.cos((deg * Math.PI) / 180) * 45, C + Math.sin((deg * Math.PI) / 180) * 45] as const);
  for (const [tx, ty] of tanks) bar(g, C + (tx - C) * 0.78, C + (ty - C) * 0.78, tx, ty, 1, 's');
  // Telescope boom to the north-east with its dish; hydrophone vanes to the north-west and south-west.
  bar(g, C + 24, C - 24, 101, 11, 1.4, 's');
  disc(g, 101, 11, 6.5, 'D');
  disc(g, 101, 11, 2.2, 'd');
  for (const [ax, ay, bx, by] of [[C - 26, C - 22, 9, 16], [C - 26, C + 22, 9, 96]] as const) {
    bar(g, ax, ay, bx, by, 0.8, 's');
    // Vane fins across the boom.
    for (let k = 1; k <= 4; k++) {
      const t = k / 5;
      const px = ax + (bx - ax) * t;
      const py = ay + (by - ay) * t;
      const nx = -(by - ay);
      const ny = bx - ax;
      const n = Math.hypot(nx, ny);
      bar(g, px - (nx / n) * 5, py - (ny / n) * 5, px + (nx / n) * 5, py + (ny / n) * 5, 0.6, 'v');
    }
  }
  // Docking arm to the south with twin prongs and amber guide lamps.
  rect(g, C - 4, C + 34, C + 3, 104, 'A');
  rect(g, C - 10, 100, C - 6, 110, 'A');
  rect(g, C + 5, 100, C + 9, 110, 'A');
  rect(g, C - 10, 99, C + 9, 102, 'A');
  for (const y of [70, 80, 90, 100]) { put(g, C - 5, y, 'Y'); put(g, C + 4, y, 'Y'); }
  // Habitat ring with warm windows, on four spokes.
  ring(g, C, C, 29, 37, 'H');
  ring(g, C, C, 32.5, 33.6, 'h');
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * TAU;
    if (k % 7 === 0) continue;
    put(g, C + Math.cos(a) * 33, C + Math.sin(a) * 33, 'W');
  }
  for (const deg of [45, 135, 225, 315]) {
    const a = (deg * Math.PI) / 180;
    bar(g, C + Math.cos(a) * 20, C + Math.sin(a) * 20, C + Math.cos(a) * 30, C + Math.sin(a) * 30, 1.6, 'S');
  }
  // Tanks on top of their struts.
  for (const [tx, ty] of tanks) {
    disc(g, tx, ty, 6.2, 'T');
    disc(g, tx - 0.5, ty - 0.5, 2.4, 'L');
    put(g, tx + 3, ty + 3, 't');
  }
  // The greenhouse dome: glass over a garden, six ribs and a frame ring.
  ring(g, C, C, 19, 22, 'F');
  disc(g, C, C, 19, 'G');
  fill(g, (x, y) => {
    const d = Math.hypot(x - C, y - C);
    if (d > 17) return false;
    // Garden beds: lumpy patches under the glass.
    const v = Math.sin(x * 0.7) * Math.cos(y * 0.6) + Math.sin((x + y) * 0.35);
    return v > 0.35;
  }, 'g');
  fill(g, (x, y) => Math.hypot(x - C, y - C) <= 16 && Math.sin(x * 0.9 + 1) * Math.cos(y * 0.8) > 0.8, 'l');
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.26;
    bar(g, C + Math.cos(a) * 4, C + Math.sin(a) * 4, C + Math.cos(a) * 19, C + Math.sin(a) * 19, 0.45, 'F');
  }
  disc(g, C, C, 3.2, 'F');
  put(g, C - 1, C - 1, 'L');
  write('farwatch-lab.json', {
    id: 'station.farwatch.lab',
    description: "Farwatch Lab: Farwatch's research station in Nacre. A glass greenhouse dome over a living garden at the hub, a white habitat ring with warm windows on four spokes, five glowing specimen tanks on struts round the rim, an observation telescope boom to the north-east, hydrophone vane arrays to the west and a docking arm with amber guide lamps to the south.",
    size: [W, W],
    pivot: [56, 56],
    legend: {
      H: { ramp: 'vela-alloy', tone: 2, shade: 'round' },
      h: { ramp: 'vela-alloy', tone: 1, shade: 'flat' },
      W: { ramp: 'thrum-glow', tone: 2, shade: 'flat' },
      S: { ramp: 'steel', tone: 2, shade: 'auto' },
      s: { ramp: 'steel', tone: 1, shade: 'flat' },
      v: { ramp: 'eidu-ribbon', tone: 1, shade: 'flat' },
      A: { ramp: 'steel', tone: 2, shade: 'auto' },
      Y: { ramp: 'industrial-ochre', tone: 3, shade: 'flat' },
      D: { ramp: 'vela-alloy', tone: 2, shade: 'round' },
      d: { ramp: 'steel', tone: 1, shade: 'flat' },
      T: { ramp: 'eidu-ribbon', tone: 2, shade: 'round' },
      t: { ramp: 'eidu-ribbon', tone: 1, shade: 'flat' },
      L: { ramp: 'eidu-ribbon', tone: 4, shade: 'flat' },
      F: { ramp: 'vela-alloy', tone: 3, shade: 'flat' },
      G: { ramp: 'coolant-teal', tone: 1, shade: 'flat' },
      g: { ramp: 'organic-green', tone: 2, shade: 'round' },
      l: { ramp: 'organic-green', tone: 4, shade: 'flat' },
    },
    rows: g,
    anchors: [{ id: 'dock', type: 'utility', x: 0, y: 54, layer: 0 }],
  });
}

// ---------------------------------------------------------------- observation buoy
{
  const W = 24;
  const H = 40;
  const g = grid(W, H);
  // Four hydrophone vanes swept out from the float.
  for (const [dx, dy] of [[-10, -9], [10, -9], [-10, 11], [10, 11]] as const) bar(g, 12, 20, 12 + dx, 20 + dy, 0.6, 'v');
  for (const [dx, dy] of [[-10, -9], [10, -9], [-10, 11], [10, 11]] as const) put(g, 12 + dx, 20 + dy, 'L');
  // A spar mast through the float, a lamp on top.
  rect(g, 11, 3, 12, 36, 'M');
  disc(g, 12, 20, 5.2, 'B');
  ring(g, 12, 20, 3.4, 4.2, 'b');
  disc(g, 12, 3.5, 2.2, 'L');
  rect(g, 10, 35, 13, 37, 'M');
  write('farwatch-buoy.json', {
    id: 'station.farwatch.buoy',
    description: 'Farwatch observation buoy: a white spar mast through a round float, four green hydrophone vanes with tip lamps for listening to the gas shell, and a glowing lamp at the masthead.',
    size: [W, H],
    pivot: [12, 20],
    legend: {
      M: { ramp: 'vela-alloy', tone: 2, shade: 'auto' },
      B: { ramp: 'vela-alloy', tone: 2, shade: 'round' },
      b: { ramp: 'organic-green', tone: 2, shade: 'flat' },
      v: { ramp: 'eidu-ribbon', tone: 1, shade: 'flat' },
      L: { ramp: 'eidu-ribbon', tone: 4, shade: 'flat' },
    },
    rows: g,
  });
}

// ---------------------------------------------------------------- vault pylon
{
  const W = 56;
  const H = 76;
  const C = 28;
  const g = grid(W, H);
  // A chamfered black slab, stepped in two tiers, a raised spine, seams that run up the faces and stop.
  const slab = (inset: number): [number, number][] => [[C - 22 + inset, 4 + inset], [C + 22 - inset, 4 + inset], [C + 26 - inset, 14 + inset], [C + 26 - inset, 62 - inset], [C + 22 - inset, 72 - inset], [C - 22 + inset, 72 - inset], [C - 26 + inset, 62 - inset], [C - 26 + inset, 14 + inset]];
  poly(g, slab(0), 'P');
  poly(g, slab(6), 'Q');
  poly(g, slab(12), 'P');
  rect(g, C - 2, 10, C + 1, 66, 'R');
  // Seams: thin Meridian light up the outer tier, each stopping short.
  for (const [x, y0, y1] of [[C - 19, 20, 44], [C + 18, 30, 58], [C - 9, 14, 30], [C + 9, 48, 66]] as const) rect(g, x, y0, x, y1, 'm');
  for (const [x, y] of [[C - 19, 44], [C + 18, 30], [C - 9, 30], [C + 9, 48]] as const) put(g, x, y, 'M');
  // The face toward the Nave carries a single glyph socket.
  disc(g, C, 9, 2.4, 'q');
  write('vault-pylon.json', {
    id: 'station.meridian.vault-pylon',
    description: 'A Silent Vault pylon: a black Meridian slab seen from above, chamfered and stepped in two tiers with a raised spine, faint Meridian-blue seams running up its faces and stopping short, and a glyph socket on the face toward the Nave (north).',
    size: [W, H],
    pivot: [28, 38],
    legend: {
      // Landmarks are drawn under a dim ruin tint (src/render/flight-scene.ts), so the black glass is authored a step
      // or two lighter than it reads in the game.
      P: { ramp: 'tessel-graphite', tone: 2, shade: 'auto' },
      Q: { ramp: 'tessel-graphite', tone: 3, shade: 'auto' },
      R: { ramp: 'tessel-graphite', tone: 4, shade: 'auto' },
      m: { ramp: 'meridian-seam', tone: 1, shade: 'flat' },
      M: { ramp: 'meridian-seam', tone: 2, shade: 'flat' },
      q: { ramp: 'space-navy', tone: 1, shade: 'flat' },
    },
    rows: g,
  });
}

// ---------------------------------------------------------------- vault heart
{
  const W = 104;
  const C = 52;
  const g = grid(W, W);
  const faces = 9;
  const R = 46;
  const corner = (k: number, r: number): [number, number] => {
    const a = (k / faces) * Math.PI * 2 - Math.PI / 2;
    return [C + Math.cos(a) * r, C + Math.sin(a) * r];
  };
  // Nine facets of black glass, alternately catching a little light; a seam ring; a warm core no one can explain.
  for (let k = 0; k < faces; k++) poly(g, [[C, C], corner(k, R), corner(k + 1, R)], k % 2 === 0 ? 'A' : 'B');
  for (let k = 0; k < faces; k++) bar(g, ...corner(k, R - 2), ...corner(k + 1, R - 2), 0.7, 'E');
  for (let k = 0; k < faces; k++) bar(g, C, C, ...corner(k, R - 3), 0.5, 'e');
  ring(g, C, C, 24, 25.2, 'm');
  for (let k = 0; k < faces; k++) {
    const [x, y] = corner(k + 0.5, 24.6);
    disc(g, x, y, 1.4, 'M');
  }
  for (let k = 0; k < faces; k++) poly(g, [[C, C], corner(k, 14), corner(k + 1, 14)], k % 2 === 0 ? 'B' : 'A');
  disc(g, C, C, 5.5, 'r');
  disc(g, C - 0.5, C - 0.5, 2.6, 'O');
  write('vault-heart.json', {
    id: 'station.meridian.vault-heart',
    description: "The Silent Vault's sealed Heart: a nine-faced reliquary-core of black glass seen from above, its facets alternately catching faint light, a ring of nine Meridian-blue seam lamps, a darker inner crown and, at the very centre, a small warm red-orange glow.",
    size: [W, W],
    pivot: [52, 52],
    legend: {
      A: { ramp: 'tessel-graphite', tone: 2, shade: 'flat' },
      B: { ramp: 'tessel-graphite', tone: 3, shade: 'flat' },
      E: { ramp: 'tessel-graphite', tone: 4, shade: 'flat' },
      e: { ramp: 'tessel-graphite', tone: 1, shade: 'flat' },
      m: { ramp: 'meridian-seam', tone: 1, shade: 'flat' },
      M: { ramp: 'meridian-seam', tone: 2, shade: 'flat' },
      r: { ramp: 'hazard-red', tone: 1, shade: 'round' },
      O: { ramp: 'hazard-red', tone: 3, shade: 'flat' },
    },
    rows: g,
  });
}
