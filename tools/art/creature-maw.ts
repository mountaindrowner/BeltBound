import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ART_ROOT } from './lib/build.ts';

/**
 * Draws the candidate Comet Maw (`creature.comet-maw`, M4-15b) as an indexed pixel recipe: 160x160 logical pixels,
 * facing north, pivot at the centre. Deterministic shape functions (no randomness, no external input) write the
 * grid once; the tracked JSON grid in art/recipes/creatures is the art source, compiled like every recipe. The
 * PixelLab batch (M5-ART-03) may replace it with a bespoke sprite of the same id and size; nothing in the game reads
 * its pixels (telegraph overlays sit at offsets from its collision radius, src/render/flight-scene.ts).
 *
 * Usage: node tools/art/creature-maw.ts   (rewrites art/recipes/creatures/comet-maw.json)
 */

const W = 160;
const H = 160;
const CX = 80;

/** Half-width of the body at row y (0 outside the body). */
function body(y: number): number {
  if (y < 8 || y > 146) return 0;
  // A rounded head (half an ellipse), a long tapering trunk, then a thin tail.
  if (y < 52) return Math.round(48 * Math.sqrt(Math.max(0, 1 - ((52 - y) / 45) ** 2)));
  if (y < 112) return 48 - Math.round(((y - 52) / 60) * 24);
  return Math.max(2, 24 - Math.round(((y - 112) / 34) * 22));
}

/** Pectoral fins: swept-back wings between rows 56 and 104. */
function fin(x: number, y: number): boolean {
  const d = Math.abs(x - CX);
  if (y < 56 || y > 104) return false;
  const reach = 46 + Math.round(((y - 56) / 48) * 30);
  const inner = body(y);
  const tip = 104 - Math.round(((d - inner) / Math.max(1, reach - inner)) * 30);
  return d > inner - 2 && d <= reach && y <= tip && y >= 56 + Math.round((d - inner) * 0.35);
}

/** Tail fronds: three streamers trailing from the tail. */
function frond(x: number, y: number): boolean {
  if (y < 132 || y > 159) return false;
  for (const [ox, lean, sway] of [[0, 0, 2], [-6, -0.45, 3], [6, 0.45, 3]] as const) {
    const fx = CX + ox + Math.round((y - 132) * lean + Math.sin((y - 132) / 4) * sway);
    if (Math.abs(x - fx) <= (y < 148 ? 1 : 0)) return true;
  }
  return false;
}

/** The gaping maw at the head: an ellipse cut into the front of the body. */
function maw(x: number, y: number): number {
  // Centred on the front edge, so the mouth breaks the silhouette: a wide crescent gape.
  const dx = (x - CX) / 26;
  const dy = (y - 14) / 15;
  return dx * dx + dy * dy;
}

/** Ice plates down the back: rounded tiles in a centre column and two flank columns. */
function plate(x: number, y: number): 'P' | 'p' | null {
  const tiles: [number, number, number, number][] = [];
  for (let i = 0; i < 5; i++) tiles.push([CX, 52 + i * 14, 11, 6]);
  for (let i = 0; i < 4; i++) {
    tiles.push([CX - 24 + i * 2, 58 + i * 13, 8, 5]);
    tiles.push([CX + 24 - i * 2, 58 + i * 13, 8, 5]);
  }
  for (const [tx, ty, rx, ry] of tiles) {
    const dx = (x - tx) / rx;
    const dy = (y - ty) / ry;
    const d = dx * dx + dy * dy;
    if (d <= 0.62) return 'P';
    if (d <= 1) return 'p';
  }
  return null;
}

const rows: string[] = [];
for (let y = 0; y < H; y++) {
  let row = '';
  for (let x = 0; x < W; x++) {
    const d = Math.abs(x - CX);
    const half = body(y);
    let ch = '.';
    if (frond(x, y)) ch = (y + x) % 5 === 0 ? 'G' : 'F';
    if (fin(x, y)) ch = 'F';
    if (half > 0 && d <= half) {
      ch = d > half - 5 && y > 40 ? 'b' : 'B';
      const pl = plate(x, y);
      if (pl !== null) ch = pl;
    }
    // Luminous lateral lines along each flank and the fin edges (restrained accents).
    if (ch === 'b' && y >= 60 && y <= 116 && y % 8 === 0 && d === half - 2) ch = 'G';
    if (ch === 'F' && !fin(x + (x < CX ? -1 : 1), y) && !frond(x, y) && y % 4 === 0) ch = 'g';
    // The maw: a dark mouth with a rim of ice teeth.
    const m = maw(x, y);
    if (half > 0 && d <= half + 1 && y < 34) {
      if (m <= 0.3 && y < 12) ch = '.';
      else if (m <= 1) ch = 'M';
      else if (m <= 1.3 && (x % 4 === 0 || x % 4 === 1)) ch = 'T';
    }
    // Throat glow at the back of the gape.
    if (((x - CX) / 9) ** 2 + ((y - 20) / 3) ** 2 <= 1) ch = 'g';
    // Eyes behind the maw.
    if (y >= 36 && y <= 38 && (Math.abs(x - (CX - 30)) <= 2 || Math.abs(x - (CX + 30)) <= 2)) ch = 'E';
    row += ch;
  }
  rows.push(row);
}

const recipe = {
  id: 'creature.comet-maw',
  assetVersion: 1,
  kind: 'creature',
  approval: 'candidate',
  description: 'Comet Maw (candidate, procedural): a filter-feeding creature of the comet tail seen from above, facing north. Gaping ice-toothed maw, swept fins, ice plates down its back, luminous teal lateral lines and three trailing tail fronds. Stand-in until the PixelLab batch.',
  forward: 'north',
  species: 'creature',
  size: [W, H],
  pivot: [80, 80],
  mirror: false,
  outline: { ramp: 'space-navy', tone: 0 },
  legend: {
    B: { ramp: 'ice-rock', tone: 1, shade: 'round' },
    b: { ramp: 'ice-rock', tone: 0, shade: 'flat' },
    P: { ramp: 'ice-rock', tone: 3, shade: 'auto' },
    p: { ramp: 'ice-rock', tone: 2, shade: 'flat' },
    F: { ramp: 'coolant-teal', tone: 1, shade: 'auto' },
    G: { ramp: 'coolant-teal', tone: 4, shade: 'flat' },
    g: { ramp: 'coolant-teal', tone: 3, shade: 'flat' },
    M: { ramp: 'space-navy', tone: 0, shade: 'flat' },
    T: { ramp: 'ice-rock', tone: 4, shade: 'flat' },
    E: { ramp: 'meridian-seam', tone: 2, shade: 'flat' },
  },
  rows,
  anchors: [
    { id: 'mouth', type: 'emission', x: 0, y: -54, layer: 1 },
    { id: 'tail', type: 'exhaust', x: 0, y: 74, layer: -1 },
  ],
};

const out = join(ART_ROOT, 'recipes/creatures/comet-maw.json');
writeFileSync(out, `${JSON.stringify(recipe, null, 2)}\n`);
console.log(`wrote ${out}`);
