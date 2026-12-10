/**
 * node tools/qa/ship-life-lean-sheet.ts [out-dir]   (requires a prior `npm run art:compile`)
 *
 * Attachments that lean with their part (M7-SHIP-LIFE-POLISH), offline from the compiled atlas: a hull composed in a
 * leaning pose by the game's own rules (src/render/ship-life.ts), with what rides it drawn the way src/render/
 * ship-fx-layer.ts places it, before and after this ticket:
 * - plumes (src/render/ship-fx.ts plumeCells, full throttle, flicker frame 0) from each nozzle's seat on its part:
 *   before straight aft, after turned by the part's lean (lifeTilt, in half heading steps) and drawn with nearest-pixel
 *   sampling as the GPU draws a turned image;
 * - the hull's signature magic piece (src/render/ship-magic.ts, frame 0): before moved by its part's box (lifeShifts),
 *   after by the hull pixel under its middle, lean included.
 * Writes `lean-<hull>-4x.png` (rest, before, after side by side at 4x on the game backdrop) to
 * docs/testing/evidence/m7-ship-life-polish/ (or `out-dir`). Heading 0 (north up): the scene turns the whole ship by its
 * heading; the comparison is the part's own tilt. Read-only.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { AssetRegistry, RegistrySprite } from '../../src/render/asset-registry.ts';
import { HEADING_STEPS, quantizeHeading } from '../../src/render/pixel-math.ts';
import { plumeCells } from '../../src/render/ship-fx.ts';
import { composeLife, createLife, lifeOwners, lifePixelShift, lifeShifts, lifeTilt, mountPixel, type LifeLayer, type LifeState } from '../../src/render/ship-life.ts';
import { magicLook, magicSheet } from '../../src/render/ship-magic.ts';
import { Palette } from '../art/lib/palette.ts';
import { drawText } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const ASSETS = join(ROOT, 'public/assets');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-ship-life-polish'));
mkdirSync(OUT, { recursive: true });

const registry = JSON.parse(readFileSync(join(ASSETS, 'registry.json'), 'utf8')) as AssetRegistry;
const lifeAtlas = Raster.fromPng(readFileSync(join(ASSETS, registry.life!.image)));
const lightAtlas = Raster.fromPng(readFileSync(join(ASSETS, registry.life!.light)));
const lifeFrames = (JSON.parse(readFileSync(join(ASSETS, registry.life!.data), 'utf8')) as { frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }> }).frames;
const palette = Palette.load(join(ROOT, 'art/style/palette.json'));
const BACKDROP = palette.colour('space-navy', 0);
const PANEL = palette.colour('space-navy', 1);
const LABEL = palette.colour('steel', 3);
const LEAN_STEPS = HEADING_STEPS * 2;
const NC = 5;

/** The hulls and poses shown: a part leaning with a nozzle or the magic piece on it. */
const CASES: readonly { readonly name: string; readonly id: string; readonly caption: string; readonly moves: Record<string, Partial<Record<'dx' | 'dy' | 'lean', number>>> }[] = [
  { name: 'kestrel', id: 'ship.kestrel.base', caption: 'turn: nacelles lean 1', moves: { nozL: { lean: 1 }, nozR: { lean: 1 }, podL: { lean: 1 }, podR: { lean: 1 }, capL: { lean: 1 }, capR: { lean: 1 } } },
  { name: 'needle', id: 'hull.vela.needle', caption: 'turn: nozzles lean 1', moves: { nozL: { lean: 1 }, nozR: { lean: 1 }, finL: { lean: 1 }, finR: { lean: 1 } } },
  { name: 'chimera', id: 'hull.ragline.chimera', caption: 'turn and slide: port arm leans 3', moves: { armL: { lean: 3 } } },
];

function crop(atlas: Raster, f: { x: number; y: number; w: number; h: number }): Uint8Array {
  const out = new Uint8Array(f.w * f.h * 4);
  for (let y = 0; y < f.h; y++) out.set(atlas.data.subarray(((f.y + y) * atlas.width + f.x) * 4, ((f.y + y) * atlas.width + f.x + f.w) * 4), y * f.w * 4);
  return out;
}

const rgb = (hex: string): Rgba => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 255];

/** Room round the padded pose for plumes. */
const MARGIN = 18;

function frame(meta: RegistrySprite, layers: readonly LifeLayer[], life: LifeState, owner: Int16Array, after: boolean, still: boolean): Raster {
  const pad = meta.life!.pad;
  const W = meta.size[0] + pad * 2;
  const H = meta.size[1] + pad * 2;
  const shown = still ? new Int8Array(life.shown.length) : life.shown;
  const colour = new Uint8Array(W * H * 4);
  composeLife(layers, meta.size, pad, shown, colour, new Uint8Array(W * H * 4));
  const r = new Raster(W + MARGIN * 2, H + MARGIN * 2);
  r.fill(BACKDROP);
  // The pivot in this raster.
  const px = meta.pivot[0] + pad + MARGIN;
  const py = meta.pivot[1] + pad + MARGIN;
  const state: LifeState = still ? { ...life, shown: new Int8Array(life.shown.length) } : life;
  const seat = (x: number, y: number): { at: number; dx: number; dy: number } => {
    const at = mountPixel(owner, meta.size, meta.pivot, x, y);
    if (at < 0) return { at, dx: 0, dy: 0 };
    return { at, ...lifePixelShift(state, owner[at]!, at % meta.size[0], Math.floor(at / meta.size[0])) };
  };
  // Plumes under the hull (the scene puts them below it).
  const e = meta.engine;
  if (e) {
    const tones = e.colours.map(rgb);
    for (const n of e.nozzles) {
      const cells = plumeCells(e.shape, e.width, Math.round(e.length * n.scale), 0, false, e.seed);
      const s = seat(n.x, n.y);
      const tilt = after && s.at >= 0 ? lifeTilt(state, owner[s.at]!) : 0;
      const rot = tilt === 0 ? 0 : quantizeHeading(tilt, LEAN_STEPS);
      // The image's origin (0.5, 0) on the nozzle; each target pixel samples the turned texture at its centre.
      const ox = px + n.x + s.dx;
      const oy = py + n.y + s.dy;
      const c = Math.cos(rot);
      const sn = Math.sin(rot);
      for (let ty = -2; ty < cells.h + 3; ty++)
        for (let tx = -cells.w; tx < cells.w; tx++) {
          const wx = tx + 0.5;
          const wy = ty + 0.5;
          // Inverse rotation into the image's frame.
          const ix = wx * c + wy * sn + cells.w / 2;
          const iy = -wx * sn + wy * c;
          const u = Math.floor(ix);
          const v = Math.floor(iy);
          if (u < 0 || v < 0 || u >= cells.w || v >= cells.h) continue;
          const tone = cells.cells[v * cells.w + u]!;
          if (tone === 0) continue;
          const x = ox + tx;
          const y = oy + ty;
          if (x >= 0 && y >= 0 && x < r.width && y < r.height) r.set(x, y, tones[tone - 1]!);
        }
    }
  }
  // The magic piece: its far half under the hull, its near half over it (frame 0).
  const piece = (half: 'far' | 'near'): void => {
    if (!meta.magic) return;
    const sheet = magicSheet(meta.magic, magicLook(meta.magic, undefined, meta.magic.glint));
    const ax = sheet.x + sheet.w / 2;
    const ay = sheet.y + sheet.h / 2;
    const mid = seat(ax, ay);
    let dx = 0;
    let dy = 0;
    if (after && mid.at >= 0) [dx, dy] = [mid.dx, mid.dy];
    else
      for (const [rx, ry, rw, rh, mx, my] of lifeShifts(state, meta.pivot)) {
        if (ax >= rx && ax <= rx + rw && ay >= ry && ay <= ry + rh) {
          [dx, dy] = [mx, my];
          break;
        }
      }
    const layer = half === 'far' ? sheet.far[0]! : sheet.near[0]!;
    for (let i = 0; i < layer.length; i++) {
      const v = layer[i]!;
      if (v === 0) continue;
      const x = px + sheet.x + (i % sheet.w) + dx;
      const y = py + sheet.y + Math.floor(i / sheet.w) + dy;
      if (x >= 0 && y >= 0 && x < r.width && y < r.height) r.set(x, y, [(v >> 16) & 255, (v >> 8) & 255, v & 255, 255]);
    }
  };
  piece('far');
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4;
      if (colour[o + 3]) r.set(x + MARGIN, y + MARGIN, [colour[o]!, colour[o + 1]!, colour[o + 2]!, 255]);
    }
  piece('near');
  return r;
}

for (const c of CASES) {
  const meta = registry.sprites[c.id];
  if (!meta?.life) throw new Error(`${c.id} has no ship life`);
  const layers: LifeLayer[] = meta.life.parts.map((part) => ({ part, colour: crop(lifeAtlas, lifeFrames[part.frame]!.frame), light: crop(lightAtlas, lifeFrames[part.frame]!.frame) }));
  const owner = lifeOwners(layers, meta.size);
  const life = createLife(meta.life);
  for (const [id, m] of Object.entries(c.moves)) {
    const i = meta.life.parts.findIndex((p) => p.id === id);
    if (i < 0) throw new Error(`${c.id}: no part ${id}`);
    life.shown[i * NC] = m.dx ?? 0;
    life.shown[i * NC + 1] = m.dy ?? 0;
    life.shown[i * NC + 2] = m.lean ?? 0;
  }
  const frames = [frame(meta, layers, life, owner, false, true), frame(meta, layers, life, owner, false, false), frame(meta, layers, life, owner, true, false)];
  const titles = ['REST', `BEFORE: ${c.caption.toUpperCase()}`, 'AFTER: PLUMES AND PIECE LEAN'];
  const Z = 4;
  const gap = 12;
  const fw = frames[0]!.width * Z;
  const out = new Raster(gap + 3 * (fw + gap), gap + 12 + frames[0]!.height * Z + gap);
  out.fill(PANEL);
  frames.forEach((f, k) => {
    const x = gap + k * (fw + gap);
    drawText(out, titles[k]!, x, gap - 2, LABEL);
    out.blit(f.scaled(Z), x, gap + 10);
  });
  writeFileSync(join(OUT, `lean-${c.name}-4x.png`), out.toPng());
  console.log(`${c.id}: ${c.caption} -> lean-${c.name}-4x.png`);
}
