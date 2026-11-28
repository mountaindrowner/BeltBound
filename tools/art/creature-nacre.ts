import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ART_ROOT } from './lib/build.ts';

/**
 * Draws chapter 6's candidate procedural sprites (M4-17b) as indexed pixel recipes, once, with deterministic shape
 * functions (no randomness, no external input): the tracked JSON grids in art/recipes are the art source, compiled like
 * every recipe. All facing north, pivot at the centre, light from the upper left, palette ramps only.
 *
 * - Creatures (art/recipes/creatures): the Glassmother (192 px) with its telegraph, damaged and pacified states and one
 *   armoured limb; the shardling (40), spore ray (64) and armoured crawler (64). The PixelLab batch (M5-ART-04) may
 *   replace any creature id with a bespoke sprite of the same id and size (tools/art/lib/build.ts addBespokeCreatures);
 *   nothing in the game reads their pixels (limbs, nodules and telegraph rings sit at content offsets).
 * - Meridian structures (art/recipes/stations; design language "Meridian Legacy": interlocked rings, pale alloy,
 *   luminous seams, gaps of one or two pixels): a sentry, an arena beacon, a vault console and the vault seal (shut and
 *   open).
 * - The advanced lab building (art/recipes/buildings), in the Union Works colony style.
 *
 * Usage: node tools/art/creature-nacre.ts   (rewrites those recipe files)
 */

type Legend = Record<string, { ramp: string; tone: number; shade: 'auto' | 'flat' | 'round' }>;

interface Recipe {
  id: string;
  dir: 'creatures' | 'stations' | 'buildings';
  file: string;
  kind: 'creature' | 'station' | 'building';
  description: string;
  size: number;
  height?: number;
  legend: Legend;
  paint: (x: number, y: number) => string;
  anchors?: { id: string; type: 'emission' | 'exhaust' | 'utility'; x: number; y: number; layer: number }[];
  manufacturer?: string;
  species?: string;
}

const ell = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
const ring = (x: number, y: number, cx: number, cy: number, r: number, w: number): boolean => Math.abs(Math.hypot(x + 0.5 - cx, y + 0.5 - cy) - r) <= w / 2;
const seg = (x: number, y: number, ax: number, ay: number, bx: number, by: number, w: number): boolean => {
  const px = x + 0.5 - ax;
  const py = y + 0.5 - ay;
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - t * dx, py - t * dy) <= w / 2;
};

// ---------- The Glassmother ----------

type GlassState = 'base' | 'telegraph' | 'damaged' | 'pacified';
/** Limb sockets (pixel offsets from the centre, matching content's limb offsets, which are world units at 1 px = 1 unit). */
const SOCKETS: [number, number][] = [[-58, -40], [58, -40], [-52, 46], [52, 46]];
/** Nodules at the content's offsets: crown, heart, tail. */
const NODULES: [number, number][] = [[0, -62], [0, 6], [0, 64]];

function glassmother(state: GlassState): (x: number, y: number) => string {
  const C = 96;
  return (x, y) => {
    const dx = x + 0.5 - C;
    const dy = y + 0.5 - C;
    // Nodules: rings of light on the spine.
    for (const [nx, ny] of NODULES) {
      const d = Math.hypot(dx - nx, dy - ny);
      if (d <= 3.2) return state === 'pacified' ? 'g' : 'N';
      if (d <= 5.2) return 'n';
    }
    // The soft core: a long glowing body down the middle, in a glass mantle.
    const core = ell(x + 0.5, y + 0.5, C, C, 22, 58);
    const mantle = ell(x + 0.5, y + 0.5, C, C, 44 + 3 * Math.sin(dy / 7), 80);
    // Limb sockets: stumps where the separate limb sprites attach.
    for (const [sx, sy] of SOCKETS) {
      if (Math.hypot(dx - sx * 0.72, dy - sy * 0.72) <= 9) return 'S';
      if (seg(x, y, C, C, C + sx * 0.72, C + sy * 0.72, 10) && mantle > 0.85) return 'S';
    }
    if (core <= 1) {
      if (state === 'telegraph') return core <= 0.45 ? 'W' : 'V';
      if (state === 'pacified') return core <= 0.45 ? 'G' : 'g';
      return core <= 0.35 ? 'V' : 'v';
    }
    if (mantle <= 1) {
      // Facets: diagonal glass panes, lit upper-left; cracks when damaged.
      const facet = (Math.floor((dx + dy + 200) / 22) + Math.floor((dx - dy + 200) / 28)) % 3;
      if (state === 'damaged' && (seg(x, y, C - 34, C - 52, C - 14, C - 18, 2.2) || seg(x, y, C + 24, C + 22, C + 30, C + 60, 2.2) || seg(x, y, C + 38, C - 34, C + 24, C - 6, 2.2) || seg(x, y, C - 38, C + 30, C - 22, C + 48, 2.2))) return 'K';
      if (mantle >= 0.86) return state === 'telegraph' ? 'W' : 'e';
      return facet === 0 ? 'I' : facet === 1 ? 'i' : 'j';
    }
    // Frond crown and tail streamers of bioluminescent ribbon.
    for (const k of [-1, 1]) {
      if (seg(x, y, C + k * 14, C - 78, C + k * 30, C - 92, 3)) return state === 'pacified' ? 'g' : 'r';
      if (seg(x, y, C + k * 10, C + 78, C + k * 22 + Math.sin(y / 5) * 3, C + 94, 2.4)) return 'r';
    }
    return '.';
  };
}

const GLASS_LEGEND: Legend = {
  I: { ramp: 'ice-rock', tone: 3, shade: 'auto' },
  i: { ramp: 'ice-rock', tone: 2, shade: 'flat' },
  j: { ramp: 'silicate-rock', tone: 3, shade: 'flat' },
  e: { ramp: 'ice-rock', tone: 4, shade: 'flat' },
  S: { ramp: 'quor-violet', tone: 1, shade: 'round' },
  V: { ramp: 'quor-violet', tone: 4, shade: 'flat' },
  v: { ramp: 'quor-violet', tone: 2, shade: 'round' },
  W: { ramp: 'meridian-seam', tone: 2, shade: 'flat' },
  N: { ramp: 'thrum-glow', tone: 3, shade: 'flat' },
  n: { ramp: 'thrum-glow', tone: 1, shade: 'flat' },
  G: { ramp: 'organic-green', tone: 4, shade: 'flat' },
  g: { ramp: 'organic-green', tone: 2, shade: 'flat' },
  r: { ramp: 'eidu-ribbon', tone: 3, shade: 'flat' },
  K: { ramp: 'space-navy', tone: 0, shade: 'flat' },
};

/** One armoured limb: a tapering glass claw, base at the bottom (it points away from the body, drawn turned outward). */
function limb(x: number, y: number): string {
  const cx = 16;
  const t = y / 40;
  const half = 3 + Math.round((1 - t) * 0) + Math.round(t * 6);
  const d = Math.abs(x + 0.5 - cx);
  if (y < 2 || y > 39) return '.';
  const w = y < 10 ? 1 + (y - 2) * 0.5 : half;
  if (d > w) return '.';
  if (y > 33) return 'S';
  // Banded armour segments.
  if (y % 7 === 0) return 'j';
  return x < cx ? 'I' : 'i';
}

// ---------- Fauna ----------

function shardling(x: number, y: number): string {
  const C = 20;
  const dx = Math.abs(x + 0.5 - C);
  // A glass dart: a pointed body with swept fins and a glowing heat-sense pit.
  if (ell(x + 0.5, y + 0.5, C, 21, 5.5, 15) <= 1) {
    if (ell(x + 0.5, y + 0.5, C, 12, 2, 2) <= 1) return 'H';
    return x + 0.5 < C ? 'I' : 'i';
  }
  if (y >= 18 && y <= 32 && dx <= 5.5 + (y - 18) * 0.9 && dx >= 4 && y - 18 >= (dx - 4) * 0.8) return 'f';
  if (y >= 35 && y <= 38 && dx <= 1 + (y - 35)) return 'f';
  return '.';
}

function sporeRay(x: number, y: number): string {
  const C = 32;
  const dx = x + 0.5 - C;
  const ady = Math.abs(dx);
  // Broad wings in a shallow V, a thick body, a whip tail; spore pores glow along the wing edges.
  const body = ell(x + 0.5, y + 0.5, C, 30, 8, 18);
  const wingTop = 18 + ady * 0.18;
  const wingBottom = 40 - ady * 0.32;
  const wing = ady <= 30 && y >= wingTop && y <= wingBottom;
  if (body <= 1) {
    if (ell(x + 0.5, y + 0.5, C, 20, 3, 2) <= 1) return 'E';
    return 'B';
  }
  if (wing) {
    const pore = ady > 10 && Math.round(ady) % 6 === 0 && Math.abs(y - (wingBottom - 2)) <= 0.6;
    if (pore) return 'P';
    if (y >= wingBottom - 1.2) return 'b';
    return dx < 0 ? 'W' : 'w';
  }
  if (Math.abs(dx - Math.sin(y / 3) * 1.2) <= 0.8 && y > 47 && y < 63) return 'b';
  return '.';
}

function crawler(x: number, y: number): string {
  const C = 32;
  const dx = x + 0.5 - C;
  // A domed chitin shell in plates (the front arc, its armour, faces north), legs out to the sides, mandibles forward.
  const shell = ell(x + 0.5, y + 0.5, C, 33, 19, 23);
  if (shell <= 1) {
    const band = Math.floor((y - 10) / 7);
    if (Math.abs(y - (10 + band * 7)) < 0.6 && shell > 0.05) return 'k';
    if (y < 18) return 'F';
    return dx < 0 ? 'A' : 'a';
  }
  for (let i = 0; i < 3; i++) {
    const ly = 24 + i * 10;
    if (seg(x, y, C - 17, ly, C - 27, ly + 5, 2) || seg(x, y, C + 17, ly, C + 27, ly + 5, 2)) return 'l';
  }
  if (seg(x, y, C - 5, 11, C - 8, 4, 2.2) || seg(x, y, C + 5, 11, C + 8, 4, 2.2)) return 'm';
  if (ell(x + 0.5, y + 0.5, C, 9, 4, 3) <= 1) return 'E';
  return '.';
}

// ---------- Meridian structures ----------

function sentry(x: number, y: number): string {
  const C = 18;
  // Two interlocked rings around a seam core, with a forward emitter; gaps of one pixel between the slabs.
  if (Math.hypot(x + 0.5 - C, y + 0.5 - C) <= 3.2) return 'L';
  if (seg(x, y, C, C - 4, C, C - 15, 2.4)) return y < C - 12 ? 'L' : 'P';
  const a = Math.atan2(y + 0.5 - C, x + 0.5 - C);
  const gap = Math.abs(Math.sin(a * 3)) < 0.18;
  if (ring(x, y, C, C, 8, 3) && !gap) return 'P';
  if (ring(x, y, C, C, 13.5, 3) && Math.abs(Math.cos(a * 2)) > 0.25) return 'p';
  if (ring(x, y, C, C, 10.8, 1)) return 's';
  return '.';
}

function beacon(x: number, y: number): string {
  const C = 16;
  if (Math.hypot(x + 0.5 - C, y + 0.5 - C) <= 2.5) return 'L';
  const a = Math.atan2(y + 0.5 - C, x + 0.5 - C);
  if (ring(x, y, C, C, 7, 2.6) && Math.abs(Math.sin(a * 2)) > 0.2) return 'P';
  if (ring(x, y, C, C, 12, 2.4) && Math.abs(Math.cos(a * 2)) > 0.2) return 'p';
  if (ring(x, y, C, C, 9.5, 1)) return 's';
  return '.';
}

function consoleSlab(x: number, y: number): string {
  const C = 16;
  // A fractured monolith in two slabs that do not touch, a seam of light in the gap, a glyph plate on top.
  const left = x >= 6 && x <= 14 && y >= 5 && y <= 27;
  const right = x >= 17 && x <= 25 && y >= 5 && y <= 27;
  if (x === 15 || x === 16) return y >= 6 && y <= 26 ? 's' : '.';
  if (left || right) {
    if (Math.abs(x + 0.5 - C) < 9 && y >= 12 && y <= 18 && (x + y) % 3 === 0) return 'L';
    return left ? 'P' : 'p';
  }
  if (ring(x, y, C, C, 14, 1.2) && (x + y) % 4 < 2) return 's';
  return '.';
}

function seal(open: boolean): (x: number, y: number) => string {
  const C = 60;
  return (x, y) => {
    const d = Math.hypot(x + 0.5 - C, y + 0.5 - C);
    const a = Math.atan2(y + 0.5 - C, x + 0.5 - C);
    if (open) {
      if (d < 34) return '.';
      if (d < 36) return 's';
    } else {
      // Petals of pale alloy meeting at a seam cross.
      if (d <= 34) {
        if (Math.abs(x + 0.5 - C) <= 1 || Math.abs(y + 0.5 - C) <= 1) return 'L';
        if (d <= 5) return 'L';
        return (Math.floor((a + Math.PI) / (Math.PI / 2)) % 2 === 0) ? 'P' : 'p';
      }
      if (d <= 36) return 's';
    }
    if (ring(x, y, C, C, 44, 10) && Math.abs(Math.sin(a * 4)) > 0.12) return 'P';
    if (ring(x, y, C, C, 55, 6) && Math.abs(Math.cos(a * 3)) > 0.2) return 'p';
    if (ring(x, y, C, C, 50, 1)) return 's';
    return '.';
  };
}

const MERIDIAN: Legend = {
  P: { ramp: 'meridian-pale', tone: 3, shade: 'auto' },
  p: { ramp: 'meridian-pale', tone: 2, shade: 'auto' },
  s: { ramp: 'meridian-seam', tone: 1, shade: 'flat' },
  L: { ramp: 'meridian-seam', tone: 2, shade: 'flat' },
};

// ---------- The advanced lab ----------

function lab(x: number, y: number): string {
  // A glass culture dome on an ochre frame, two vats and a relic bench (22 x 16, like the other colony buildings).
  if (y >= 12 && y <= 15 && x >= 1 && x <= 20) return y === 12 ? 'O' : 'S';
  if (ell(x + 0.5, y + 0.5, 8, 9, 6.5, 6) <= 1 && y <= 12) return ell(x + 0.5, y + 0.5, 7, 7, 2, 2) <= 1 ? 'W' : 'G';
  if (x >= 15 && x <= 17 && y >= 5 && y <= 11) return y === 5 ? 's' : 'T';
  if (x >= 18 && x <= 20 && y >= 7 && y <= 11) return y === 7 ? 's' : 'V';
  return '.';
}

const recipes: Recipe[] = [
  ...(['base', 'telegraph', 'damaged', 'pacified'] as const).map((st): Recipe => ({
    id: st === 'base' ? 'creature.glassmother' : `creature.glassmother.${st}`,
    dir: 'creatures',
    file: st === 'base' ? 'glassmother.json' : `glassmother-${st}.json`,
    kind: 'creature',
    description: {
      base: 'Glassmother (candidate, procedural): a living chandelier seen from above, facing north. A long violet core under a faceted glass mantle, four limb sockets, three luminous resonant nodules down the spine, ribbon fronds fore and aft. The armoured limbs are separate sprites. Stand-in until the PixelLab batch.',
      telegraph: 'Glassmother telegraph state (candidate, procedural): the core and mantle edge flare pale with resonance before an attack.',
      damaged: 'Glassmother damaged state (candidate, procedural): dark cracks across the glass mantle.',
      pacified: 'Glassmother pacified state (candidate, procedural): the core cooled to a calm green glow, the nodules quiet.',
    }[st],
    size: 192,
    legend: GLASS_LEGEND,
    paint: glassmother(st),
    anchors: [{ id: 'core', type: 'emission', x: 0, y: -40, layer: 1 }],
  })),
  { id: 'creature.glassmother.limb', dir: 'creatures', file: 'glassmother-limb.json', kind: 'creature', description: 'Glassmother limb (candidate, procedural): one armoured glass claw, banded, its living base at the bottom. Drawn at each limb anchor, turned outward from the body.', size: 32, height: 40, legend: GLASS_LEGEND, paint: limb },
  { id: 'creature.shardling', dir: 'creatures', file: 'shardling.json', kind: 'creature', description: 'Shardling (candidate, procedural): a hand-sized glass dart with swept fins and a warm heat-sense pit at the nose. Stand-in until the PixelLab batch.', size: 40,
    legend: { I: { ramp: 'ice-rock', tone: 3, shade: 'auto' }, i: { ramp: 'ice-rock', tone: 2, shade: 'flat' }, f: { ramp: 'coolant-teal', tone: 2, shade: 'flat' }, H: { ramp: 'industrial-ochre', tone: 4, shade: 'flat' } }, paint: shardling },
  { id: 'creature.spore-ray', dir: 'creatures', file: 'spore-ray.json', kind: 'creature', description: 'Spore ray (candidate, procedural): a broad violet glider in a shallow V, emerald spore pores along its trailing wing edges, a whip tail. Stand-in until the PixelLab batch.', size: 64,
    legend: { B: { ramp: 'quor-violet', tone: 2, shade: 'round' }, W: { ramp: 'quor-violet', tone: 3, shade: 'auto' }, w: { ramp: 'quor-violet', tone: 2, shade: 'flat' }, b: { ramp: 'quor-violet', tone: 1, shade: 'flat' }, P: { ramp: 'organic-green', tone: 4, shade: 'flat' }, E: { ramp: 'organic-green', tone: 3, shade: 'flat' } }, paint: sporeRay,
    anchors: [{ id: 'mouth', type: 'emission', x: 0, y: -12, layer: 1 }] },
  { id: 'creature.armored-crawler', dir: 'creatures', file: 'armored-crawler.json', kind: 'creature', description: 'Armoured crawler (candidate, procedural): a domed chitin shell in plates facing north (its armoured front), six legs, forward mandibles. Stand-in until the PixelLab batch.', size: 64,
    legend: { A: { ramp: 'pelagi-coral', tone: 2, shade: 'round' }, a: { ramp: 'pelagi-coral', tone: 1, shade: 'round' }, F: { ramp: 'pelagi-coral', tone: 3, shade: 'auto' }, k: { ramp: 'space-navy', tone: 1, shade: 'flat' }, l: { ramp: 'belt-rock', tone: 1, shade: 'flat' }, m: { ramp: 'belt-rock', tone: 3, shade: 'flat' }, E: { ramp: 'organic-green', tone: 3, shade: 'flat' } }, paint: crawler },
  { id: 'station.meridian.sentry', dir: 'stations', file: 'meridian-sentry.json', kind: 'station', description: 'Meridian sentry (candidate, procedural): two interlocked pale rings around a seam core with a forward emitter; the gaps between its slabs are one pixel. Faces north (its emitter).', size: 36, legend: MERIDIAN, paint: sentry, species: 'meridian',
    anchors: [{ id: 'emitter', type: 'emission', x: 0, y: -15, layer: 1 }] },
  { id: 'station.meridian.beacon', dir: 'stations', file: 'meridian-beacon.json', kind: 'station', description: 'Meridian beacon (candidate, procedural): broken concentric rings of pale alloy around a singing seam of light.', size: 32, legend: MERIDIAN, paint: beacon, species: 'meridian' },
  { id: 'station.meridian.vault-console', dir: 'stations', file: 'meridian-vault-console.json', kind: 'station', description: 'Meridian vault console (candidate, procedural): a fractured monolith of two slabs with a seam of light between them and a glyph plate; a broken ring of seam light around it.', size: 32, legend: MERIDIAN, paint: consoleSlab, species: 'meridian' },
  { id: 'station.meridian.vault-seal', dir: 'stations', file: 'meridian-vault-seal.json', kind: 'station', description: 'Meridian vault seal, shut (candidate, procedural): four pale petals meeting at a seam cross inside two broken rings.', size: 120, legend: MERIDIAN, paint: seal(false), species: 'meridian' },
  { id: 'station.meridian.vault-seal.open', dir: 'stations', file: 'meridian-vault-seal-open.json', kind: 'station', description: 'Meridian vault seal, open (candidate, procedural): the petals gone, the rings around a dark way in.', size: 120, legend: MERIDIAN, paint: seal(true), species: 'meridian' },
  { id: 'building.union.advanced-lab', dir: 'buildings', file: 'advanced-lab.json', kind: 'building', description: 'Union Works advanced lab (candidate, procedural): a glass culture dome on an ochre frame, a coolant vat and a violet bio-gel vat beside it.', size: 22, height: 16, manufacturer: 'union-works', species: 'human',
    legend: { O: { ramp: 'industrial-ochre', tone: 2, shade: 'auto' }, S: { ramp: 'steel', tone: 1, shade: 'flat' }, G: { ramp: 'ice-rock', tone: 3, shade: 'round' }, W: { ramp: 'organic-green', tone: 3, shade: 'flat' }, T: { ramp: 'coolant-teal', tone: 2, shade: 'auto' }, V: { ramp: 'quor-violet', tone: 2, shade: 'auto' }, s: { ramp: 'steel', tone: 3, shade: 'flat' } }, paint: lab },
];

for (const r of recipes) {
  const w = r.size;
  const h = r.height ?? r.size;
  const rows: string[] = [];
  for (let y = 0; y < h; y++) {
    let row = '';
    for (let x = 0; x < w; x++) row += r.paint(x, y);
    rows.push(row);
  }
  const recipe = {
    id: r.id,
    assetVersion: 1,
    kind: r.kind,
    approval: 'candidate',
    description: r.description,
    forward: 'north',
    ...(r.manufacturer ? { manufacturer: r.manufacturer } : {}),
    species: r.species ?? 'creature',
    size: [w, h],
    pivot: [Math.floor(w / 2), Math.floor(h / 2)],
    mirror: false,
    outline: { ramp: 'space-navy', tone: 0 },
    legend: r.legend,
    rows,
    anchors: r.anchors ?? [],
  };
  const out = join(ART_ROOT, 'recipes', r.dir, r.file);
  writeFileSync(out, `${JSON.stringify(recipe, null, 2)}\n`);
  console.log(`wrote ${out}`);
}
