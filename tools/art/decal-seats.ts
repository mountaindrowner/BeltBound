/**
 * node tools/art/decal-seats.ts [--check]
 *
 * M8-ENDGAME A1 (docs/design/endgame-side-quests-2026-12.md §6.1): where a pilot's decal is painted on each hull. For
 * every hull in content/hulls.json it finds, for the largest decal cut that fits (9, 7 or 5 px, tools/art/decals.ts), the
 * box on the hull's own sprite that is
 * - wholly hull: every pixel opaque, with a one-pixel ring of hull round it too, so no pixel of it is on the silhouette's
 *   outline and the decal's own outline never touches open space (dark panel lines inside the hull may be painted over);
 * - off the kits: no kit anchor (the sprite's utility and mining anchors, the content slots' and extra mounts' `at`)
 *   within KIT_CLEAR of the box, no running lamp under it, and no pixel a fitted-module variant of the hull
 *   (`spriteByModule`) paints differently;
 * - still: inside the ship life core where the hull has ship life (no moving part's box overlaps it), so the decal does
 *   not tear when a part moves;
 * - flat: the fewest colour changes inside the box, then nearest the hull's long axis, then nearest its middle.
 * Deterministic and offline: it reads the compiled sprites (tools/art/lib/build.ts), never the file it writes.
 *
 * - no flag: write art/recipes/decals/seats.json.
 * - `--check`: write nothing; fail when the tracked file differs from what the art gives.
 * The render reads the file (src/render/decals.ts); tests/unit/endgame-art.test.ts checks every seat against the rules.
 * This module also builds the A1 review sheet (`endgameSheet`), which `npm run art:review` writes to
 * art/review/endgame-candidates.png.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildArt, REPO_ROOT, type ArtBuild } from './lib/build.ts';
import { DECAL_CUTS, DECAL_SIZE, type DecalCut } from './decals.ts';
import { drawText, textWidth } from './lib/pixel-font.ts';
import { Raster } from './lib/raster.ts';
import { LIVERIES, liveryTable, repaint } from '../../src/render/livery.ts';
import { stampDecal } from '../../src/render/decals.ts';
import { hullOnStand } from '../../src/render/monuments.ts';

export const SEATS_PATH = join(REPO_ROOT, 'art/recipes/decals/seats.json');
/** No kit anchor may sit closer than this to the decal box (logical px). */
export const KIT_CLEAR = 2;
/** Anchor types a kit is drawn on (src/render/weapon-mounts.ts `kitPlacements`): guns, deck kits and mining tools. */
const KIT_TYPES: ReadonlySet<string> = new Set(['utility', 'mining']);

interface HullContent {
  readonly id: string;
  readonly sprite: string;
  readonly slots: readonly { readonly id: string; readonly at?: readonly [number, number] }[];
  readonly extraMounts?: readonly { readonly id: string; readonly at: readonly [number, number] }[];
  readonly spriteByModule?: Readonly<Record<string, string>>;
}

/** A seat: the decal box's top-left pixel edge relative to the hull sprite's pivot (x right, y toward the stern). */
export interface DecalSeat {
  readonly sprite: string;
  /** The decal cut that fits (9, 7 or 5 px; tools/art/decals.ts). */
  readonly size: DecalCut;
  readonly x: number;
  readonly y: number;
}

export interface SeatFile {
  readonly note: string;
  readonly seats: Readonly<Record<string, DecalSeat>>;
}

export function readHulls(): HullContent[] {
  return (JSON.parse(readFileSync(join(REPO_ROOT, 'content/hulls.json'), 'utf8')) as { hulls: HullContent[] }).hulls;
}

/** Ramps whose top tone glows (tools/art/lib/sprite-light.ts). */
const GLOW_TOPS: ReadonlySet<string> = new Set(['hazard-red', 'coolant-teal', 'exhaust', 'thrum-glow', 'tessel-trace', 'meridian-seam']);
let rampIndex: Map<string, string> | null = null;
/** The first ramp holding a colour (the light data's rule), or null for one off the palette. */
function rampOfHex(build: ArtBuild, hex: string): string | null {
  if (rampIndex === null) {
    rampIndex = new Map();
    for (const [name, tones] of Object.entries(build.palette.data.ramps as Record<string, string[]>)) for (const t of tones) if (!rampIndex.has(t.toUpperCase())) rampIndex.set(t.toUpperCase(), name);
  }
  return rampIndex.get(hex) ?? null;
}

const hexAt = (data: Uint8Array, i: number): string => '#' + [data[i]!, data[i + 1]!, data[i + 2]!].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();

/** Every kit anchor of a hull, pivot-relative: its sprite's anchors and its content slots' and extra mounts' points. */
export function kitAnchors(build: ArtBuild, hull: HullContent): [number, number][] {
  const s = build.sprites.get(hull.sprite)!;
  return [
    ...s.anchors.filter((a) => KIT_TYPES.has(a.type)).map((a) => [a.x, a.y] as [number, number]),
    ...hull.slots.flatMap((slot) => (slot.at ? [[slot.at[0], slot.at[1]] as [number, number]] : [])),
    ...(hull.extraMounts ?? []).map((m) => [m.at[0], m.at[1]] as [number, number]),
  ];
}

/** Why a box at (bx, by) (sprite pixels, top-left) is no seat for this hull, or null when it is one. */
export function seatProblem(build: ArtBuild, hull: HullContent, bx: number, by: number, strict = true, n: number = DECAL_SIZE, ring = 1): string | null {
  const s = build.sprites.get(hull.sprite)!;
  const r = s.raster;

  // Wholly hull, with a ring of hull round it.
  for (let y = by - ring; y < by + n + ring; y++) {
    for (let x = bx - ring; x < bx + n + ring; x++) {
      if (x < 0 || y < 0 || x >= r.width || y >= r.height) return `pixel ${x},${y} is off the sprite`;
      const i = (y * r.width + x) * 4;
      if (r.data[i + 3] === 0) return `pixel ${x},${y} is open space`;
    }
  }
  // Off the kits.
  const [px, py] = s.pivot;
  for (const [ax, ay] of kitAnchors(build, hull)) {
    const x = px + ax;
    const y = py + ay;
    if (x >= bx - KIT_CLEAR && x <= bx + n + KIT_CLEAR && y >= by - KIT_CLEAR && y <= by + n + KIT_CLEAR) return `kit anchor ${ax},${ay} is within ${KIT_CLEAR} px`;
  }
  // Nor over a running lamp (an emission anchor: the cockpit light blinks there), nor over a gem (a magic ramp) or a
  // glowing pixel (a glow ramp's top tone: glass, lamps, engines): a decal is painted on the hull's plating.
  for (const a of s.anchors) if (a.type === 'emission' && px + a.x >= bx && px + a.x < bx + n && py + a.y >= by && py + a.y < by + n) return `lamp ${a.id} is under it`;
  for (let y = by; y < by + n; y++) {
    for (let x = bx; x < bx + n; x++) {
      const hex = hexAt(r.data, (y * r.width + x) * 4);
      const ramp = rampOfHex(build, hex);
      if (ramp !== null && (ramp.startsWith('magic-') || (GLOW_TOPS.has(ramp) && build.palette.data.ramps[ramp]!.at(-1)!.toUpperCase() === hex))) return `pixel ${x},${y} is ${ramp} glass or glow, not plating`;
    }
  }
  for (const variant of Object.values(hull.spriteByModule ?? {})) {
    const v = build.sprites.get(variant);
    if (!v) continue;
    const ox = v.pivot[0] - px;
    const oy = v.pivot[1] - py;
    for (let y = by; y < by + n; y++) {
      for (let x = bx; x < bx + n; x++) {
        const i = (y * r.width + x) * 4;
        const j = ((y + oy) * v.raster.width + (x + ox)) * 4;
        if (x + ox < 0 || y + oy < 0 || x + ox >= v.raster.width || y + oy >= v.raster.height || v.raster.data[j + 3] === 0 || hexAt(v.raster.data, j) !== hexAt(r.data, i)) return `${variant} paints pixel ${x},${y} differently`;
      }
    }
  }
  // Still: inside the ship life core.
  if (strict) {
    const life = build.life.life.get(hull.sprite);
    for (const part of life?.parts ?? []) {
      if (part.id === 'core') continue;
      if (bx < part.x + part.w && bx + n > part.x && by < part.y + part.h && by + n > part.y) return `ship life part ${part.id} moves over it`;
    }
  }
  return null;
}

/** Colour changes between neighbours inside the box: low is flat. */
function roughness(build: ArtBuild, sprite: string, bx: number, by: number, n: number): number {
  const r = build.sprites.get(sprite)!.raster;
  let edges = 0;
  for (let y = by; y < by + n; y++) {
    for (let x = bx; x < bx + n; x++) {
      const here = hexAt(r.data, (y * r.width + x) * 4);
      if (x + 1 < bx + n && hexAt(r.data, (y * r.width + x + 1) * 4) !== here) edges++;
      if (y + 1 < by + n && hexAt(r.data, ((y + 1) * r.width + x) * 4) !== here) edges++;
    }
  }
  return edges;
}

/**
 * The best seat on one hull: the largest decal cut that fits, the life-core rule kept where any box of that cut keeps
 * it; null when not even the smallest cut fits anywhere.
 */
export function planSeat(build: ArtBuild, hull: HullContent): DecalSeat | null {
  const s = build.sprites.get(hull.sprite)!;
  const [px, py] = s.pivot;
  const cx = s.raster.width / 2;
  const cy = s.raster.height / 2;
  for (const n of DECAL_CUTS) {
    for (const strict of [true, false]) {
      let best: { score: number; x: number; y: number } | null = null;
      for (let by = 1; by + n < s.raster.height; by++) {
        for (let bx = 1; bx + n < s.raster.width; bx++) {
          if (seatProblem(build, hull, bx, by, strict, n) !== null) continue;
          const offAxis = Math.abs(bx + n / 2 - cx);
          const offMiddle = Math.abs(by + n / 2 - cy) / s.raster.height;
          const score = roughness(build, hull.sprite, bx, by, n) * 4 + offAxis * 3 + offMiddle * 20;
          if (best === null || score < best.score - 1e-9) best = { score, x: bx, y: by };
        }
      }
      if (best) return { sprite: hull.sprite, size: n, x: best.x - px, y: best.y - py };
    }
  }
  return null;
}

export function planSeats(build: ArtBuild): { file: SeatFile; errors: string[] } {
  const errors: string[] = [];
  const seats: Record<string, DecalSeat> = {};
  for (const hull of readHulls()) {
    if (!build.sprites.has(hull.sprite)) {
      errors.push(`${hull.id}: no sprite ${hull.sprite}`);
      continue;
    }
    const seat = planSeat(build, hull);
    if (seat === null) errors.push(`${hull.id}: no box of flat hull off its kits for even the ${DECAL_CUTS.at(-1)} px decal`);
    else seats[hull.id] = seat;
  }
  const note =
    'Decal seats (M8-ENDGAME A1), written by `node tools/art/decal-seats.ts` from the compiled hull sprites; never hand-edited. Per hull: the decal cut that fits (size 9, 7 or 5 px) and its box\'s top-left pixel edge relative to the hull sprite\'s pivot (x right, y toward the stern), on its base sprite. Painted by src/render/decals.ts.';
  return { file: { note, seats }, errors };
}

const isMain = process.argv[1] !== undefined && import.meta.url.endsWith(process.argv[1].split('/').pop()!);
if (isMain) {
  const build = buildArt();
  if (build.errors.length > 0) {
    console.error(build.errors.join('\n'));
    process.exit(1);
  }
  const { file, errors } = planSeats(build);
  if (errors.length > 0) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  const text = JSON.stringify(file, null, 2) + '\n';
  if (process.argv.includes('--check')) {
    const tracked = readFileSync(SEATS_PATH, 'utf8');
    if (tracked !== text) {
      console.error(`${SEATS_PATH} is out of date; run node tools/art/decal-seats.ts`);
      process.exit(1);
    }
    console.log(`decal seats up to date (${Object.keys(file.seats).length} hulls)`);
  } else {
    writeFileSync(SEATS_PATH, text);
    console.log(`wrote ${SEATS_PATH} (${Object.keys(file.seats).length} hulls)`);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The A1 review sheet (written by `npm run art:review`): liveries, decals on their seats, monuments and the quest icons.

/** Three hulls of each class for the livery rows (small to capital), as the plan's acceptance names. */
export const LIVERY_SHOWCASE: readonly (readonly [string, readonly string[]])[] = [
  ['S', ['hull.union.kestrel', 'hull.vela.needle', 'hull.ragline.gnat']],
  ['M', ['hull.ragline.jackal', 'hull.helix.wasp', 'hull.tessel.osprey']],
  ['H', ['hull.klykk.atlas', 'hull.helix.specter', 'hull.meridian.reliquary']],
  ['C', ['hull.union.forge-ark', 'hull.helix.leviathan', 'hull.tessel.mothership']],
];
/** Each new icon beside the icon it was copied from. */
const ICON_PAIRS: readonly (readonly [string, string])[] = [
  ['icon.res.miner-pod.16', 'icon.res.lantern-pod.16'],
  ['icon.res.bell-crate.16', 'icon.hud.cargo.16'],
  ['icon.res.winter-stock.16', 'icon.hud.cargo.16'],
  ['icon.res.relic-specimen.16', 'icon.res.comet-specimen.16'],
];

/** A sprite repainted in a livery and, optionally, with a decal cut stamped at a seat (box top-left in its pixels). */
export function dressedRaster(raster: Raster, swaps: Readonly<Record<string, string>>, decal: Raster | null = null, at: readonly [number, number] = [0, 0]): Raster {
  const out = new Raster(raster.width, raster.height);
  const painted = repaint(raster.data, null, liveryTable(swaps)).colour;
  if (decal !== null) stampDecal(painted, null, raster.width, raster.height, at[0], at[1], { data: decal.data, w: decal.width, h: decal.height });
  out.data.set(painted);
  return out;
}

/** The sheet at 1x (liveries, every hull with a decal, monuments, icons) plus 4x rows of the small things. */
export function endgameSheet(build: ArtBuild): { sheet: Raster; big: Raster } {
  const backdrop = build.palette.colour('space-navy', 0);
  const label = build.palette.colour('steel', 3);
  const head = build.palette.colour('industrial-ochre', 3);
  const GAP = 6;
  const W = 1200;
  type Piece = { r: Raster; x: number; y: number } | { text: string; x: number; y: number; colour: readonly [number, number, number, number] };
  const pieces: Piece[] = [];
  let y = GAP;
  const heading = (text: string): void => {
    pieces.push({ text, x: GAP, y, colour: head });
    y += 10;
  };
  /** A row of rasters (scaled by k), each with a caption under it, wrapped at the sheet width. */
  const row = (items: readonly { r: Raster; caption: string }[], k: number): void => {
    let x = GAP;
    let rowH = 0;
    for (const it of items) {
      const w = Math.max(it.r.width * k, textWidth(it.caption)) + GAP;
      if (x + w > W) {
        x = GAP;
        y += rowH + 12;
        rowH = 0;
      }
      pieces.push({ r: k === 1 ? it.r : it.r.scaled(k), x, y });
      pieces.push({ text: it.caption, x, y: y + it.r.height * k + 2, colour: label });
      x += w;
      rowH = Math.max(rowH, it.r.height * k);
    }
    y += rowH + 14;
  };
  const spriteOf = (id: string): Raster => build.sprites.get(id)!.raster;
  const hulls = readHulls();
  const hullSprite = (id: string): string => hulls.find((h) => h.id === id)!.sprite;
  const liveries = LIVERIES.map((l) => [l.id, l.swaps] as const);

  heading('LIVERIES STANDARD FOUNDER RAGLINE REGISTRY AT 1X - THREE HULLS OF EACH CLASS');
  for (const [cls, ids] of LIVERY_SHOWCASE) {
    row(ids.flatMap((id) => liveries.map(([lid, swaps]) => ({ r: dressedRaster(spriteOf(hullSprite(id)), swaps), caption: `${cls} ${id.split('.')[2]} ${lid.split('.')[1]}` }))), 1);
  }
  heading('LIVERIES ON SHIP LIFE PARTS - KESTREL AT 2X');
  const lifeFrames = [...build.life.frames].filter(([f]) => f.includes('ship.kestrel.base'));
  for (const [lid, swaps] of liveries) row(lifeFrames.map(([f, fr]) => ({ r: dressedRaster(fr.colour, swaps), caption: `${lid.split('.')[1]} ${f.split('.').at(-1)}` })), 2);
  heading('LIVERIES AT 4X');
  row(['hull.union.kestrel', 'hull.ragline.jackal'].flatMap((id) => liveries.map(([lid, swaps]) => ({ r: dressedRaster(spriteOf(hullSprite(id)), swaps), caption: `${id.split('.')[2]} ${lid.split('.')[1]}` }))), 4);

  heading('DECALS - 9 7 AND 5 PX CUTS AT 1X AND 4X');
  const decalIds = [...build.sprites.keys()].filter((id) => id.startsWith('decal.')).sort();
  row(decalIds.map((id) => ({ r: spriteOf(id), caption: id.replace('decal.', '') })), 1);
  row(decalIds.map((id) => ({ r: spriteOf(id), caption: id.replace('decal.', '') })), 4);
  heading('EVERY HULL WITH A DECAL ON ITS SEAT AT 2X - DECALS IN TURN');
  const seats = (JSON.parse(readFileSync(SEATS_PATH, 'utf8')) as SeatFile).seats;
  const decalNames = ['industrial', 'collector', 'fleet', 'explorer', 'commerce'];
  row(hulls.map((h, i) => {
    const seat = seats[h.id]!;
    const s = build.sprites.get(h.sprite)!;
    const cut = `decal.${decalNames[i % decalNames.length]}${seat.size === 9 ? '' : seat.size === 7 ? '.small' : '.tiny'}`;
    return { r: dressedRaster(s.raster, {}, spriteOf(cut), [s.pivot[0] + seat.x, s.pivot[1] + seat.y]), caption: `${h.id.split('.')[2]} ${seat.size}` };
  }), 2);

  heading('MONUMENTS AT 1X AND 4X - THE COLLECTOR WITH A HULL ON ITS DECK');
  const monuments = [...build.sprites.keys()].filter((id) => id.startsWith('monument.')).sort();
  const withHull = (): Raster => {
    const plinth = build.sprites.get('monument.collector')!;
    const hull = build.sprites.get(hullSprite('hull.helix.wasp'))!;
    const stand = plinth.anchors.find((a) => a.id === 'stand')!;
    const [ox, oy] = hullOnStand(stand, { size: [hull.raster.width, hull.raster.height], pivot: hull.pivot, anchors: [] });
    const hx = plinth.pivot[0] + ox - hull.pivot[0];
    const hy = plinth.pivot[1] + oy - hull.pivot[1];
    const left = Math.min(0, hx);
    const top = Math.min(0, hy);
    const out = new Raster(Math.max(plinth.raster.width, hx + hull.raster.width) - left, Math.max(plinth.raster.height, hy + hull.raster.height) - top);
    out.blit(plinth.raster, -left, -top);
    out.blit(hull.raster, hx - left, hy - top);
    return out;
  };
  row([...monuments.map((id) => ({ r: spriteOf(id), caption: id.replace('monument.', '') })), { r: withHull(), caption: 'collector with wasp' }], 1);
  row(monuments.map((id) => ({ r: spriteOf(id), caption: id.replace('monument.', '') })), 4);

  heading('QUEST ICONS BESIDE THE ICONS THEY CAME FROM AT 1X AND 4X');
  const icons = ICON_PAIRS.flatMap(([n, from]) => [{ r: spriteOf(n), caption: n.replace('icon.res.', '').replace('.16', '') }, { r: spriteOf(from), caption: `from ${from.split('.')[2]}` }]);
  row(icons, 1);
  row(icons, 4);

  const sheet = new Raster(W, y + GAP);
  sheet.fill(backdrop);
  for (const p of pieces) {
    if ('r' in p) sheet.blit(p.r, p.x, p.y);
    else drawText(sheet, p.text, p.x, p.y, p.colour);
  }
  return { sheet, big: sheet.scaled(2) };
}
