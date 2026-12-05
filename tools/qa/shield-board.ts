/**
 * node tools/qa/shield-board.ts   (requires `npm run art:compile` for the sprite atlas)
 *
 * M6-SHIELD-01 evidence board: the shield looks drawn offline by the game's own code (src/render/shield-fx.ts) round
 * real hull sprites from the compiled atlas, frame by frame at fixed 70 ms steps, so every pixel of every step can be
 * judged without a browser. Each sheet is a row per case and a column per frame, at 1x logical pixels scaled up by
 * whole numbers (nearest neighbour). Writes docs/testing/evidence/<QA_TICKET or m6-shield-01>/board/*.png.
 * Deterministic: no clock, no randomness. Not the game: no sprite light, no motion between frames, no HUD.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PNG } from 'pngjs';
import { ShieldFx, type PixelSink, type ShieldBody, type ShieldFrameOptions } from '../../src/render/shield-fx.ts';
import { impactSize, patternFor, type ImpactSize, type ShieldSide } from '../../src/render/shield-look.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const TICKET = process.env['QA_TICKET'] ?? 'm6-shield-01';
if (!/^[a-z0-9-]+$/.test(TICKET)) throw new Error(`QA_TICKET must be lowercase letters, digits and dashes, got ${TICKET}`);
const OUT = join(ROOT, 'docs/testing/evidence', TICKET, 'board');
mkdirSync(OUT, { recursive: true });

const atlas = PNG.sync.read(readFileSync(join(ROOT, 'public/assets/sprites.png')));
const frames = (JSON.parse(readFileSync(join(ROOT, 'public/assets/sprites.json'), 'utf8')) as { frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }> }).frames;
const registry = (JSON.parse(readFileSync(join(ROOT, 'public/assets/registry.json'), 'utf8')) as { sprites: Record<string, { size: [number, number]; pivot: [number, number] }> }).sprites;

const NAVY = 0x080d19;
const NOWHERE: PixelSink = { fill: () => undefined };

class Canvas implements PixelSink {
  readonly data: Uint8Array;
  readonly w: number;
  readonly h: number;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Uint8Array(w * h * 4);
    this.fill(NAVY, 0, 0, w, h);
  }
  fill(colour: number, x: number, y: number, w: number, h: number): void {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, (colour >> 16) & 255, (colour >> 8) & 255, colour & 255);
  }
  set(x: number, y: number, r: number, g: number, b: number): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const k = (y * this.w + x) * 4;
    this.data[k] = r;
    this.data[k + 1] = g;
    this.data[k + 2] = b;
    this.data[k + 3] = 255;
  }
}

/** A hull sprite at its pivot (cx, cy), turned by `heading` with nearest-neighbour sampling (as the game rotates it). */
function blitSprite(c: Canvas, id: string, cx: number, cy: number, heading: number): void {
  const f = frames[id]!.frame;
  const meta = registry[id]!;
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  const reach = Math.ceil(Math.hypot(f.w, f.h));
  for (let y = -reach; y <= reach; y++) {
    for (let x = -reach; x <= reach; x++) {
      // Inverse-rotate the destination pixel into the sprite (pivot-relative).
      const sx = Math.floor(x * cos + y * sin + meta.pivot[0]);
      const sy = Math.floor(-x * sin + y * cos + meta.pivot[1]);
      if (sx < 0 || sy < 0 || sx >= f.w || sy >= f.h) continue;
      const k = ((f.y + sy) * atlas.width + f.x + sx) * 4;
      if (atlas.data[k + 3]! < 128) continue;
      c.set(cx + x, cy + y, atlas.data[k]!, atlas.data[k + 1]!, atlas.data[k + 2]!);
    }
  }
}

/** The hull's centre from its pivot (as the flight scene places the bubble). */
function centre(id: string, px: number, py: number, heading: number): { x: number; y: number } {
  const m = registry[id]!;
  const ox = m.size[0] / 2 - m.pivot[0];
  const oy = m.size[1] / 2 - m.pivot[1];
  return { x: Math.round(px + ox * Math.cos(heading) - oy * Math.sin(heading)), y: Math.round(py + ox * Math.sin(heading) + oy * Math.cos(heading)) };
}

interface Case {
  readonly name: string;
  readonly sprite: string;
  readonly side: ShieldSide;
  readonly heading: number;
  /** Share at each frame. */
  readonly share: (frame: number) => number;
  /** Things that happen before drawing a frame. */
  readonly events?: (fx: ShieldFx, frame: number, body: ShieldBody) => void;
  readonly rest?: boolean;
  readonly wall?: boolean;
  readonly opts?: Partial<ShieldFrameOptions>;
  /** Milliseconds between frames (default one step, 70). */
  readonly every?: number;
}

const OPTS: ShieldFrameOptions = { still: false, minimal: false, sun: [-0.6, -0.8] };

function hitFrom(deg: number): number {
  return (deg * Math.PI) / 180;
}

function sheet(name: string, cases: readonly Case[], cell: number, SCALE = 3, FRAMES = 10): void {
  const label = 12;
  const W = FRAMES * cell;
  const H = cases.length * (cell + label);
  const c = new Canvas(W, H);
  cases.forEach((cs, row) => {
    const fx = new ShieldFx();
    const meta = registry[cs.sprite]!;
    for (let f = 0; f < FRAMES; f++) {
      const ox = f * cell;
      const oy = row * (cell + label) + label;
      // Each frame is drawn in its own cell-sized canvas with the ship at the same place (pieces and sparks keep
      // world positions between frames), then copied into the sheet with a frame line.
      const one = new Canvas(cell, cell);
      const px = Math.floor(cell / 2);
      const py = Math.floor(cell / 2);
      blitSprite(one, cs.sprite, px, py, cs.heading);
      const at = centre(cs.sprite, px, py, cs.heading);
      const body: ShieldBody = { key: cs.name, x: at.x, y: at.y, w: meta.size[0], h: meta.size[1], heading: cs.heading, share: cs.share(f), side: cs.side, pattern: patternFor(cs.side, cs.sprite), margin: cs.wall ? 8 : 2, rest: cs.rest ?? true, ...(cs.wall ? { wall: true } : {}) };
      // Frame 0 settles the memory (first sight draws no change); every later frame advances the clock first, then
      // the frame's events land, then it is drawn (as in the game, where hits arrive before the overlay is drawn).
      if (f > 0) fx.frame(NOWHERE, [], cs.every ?? 70, { ...OPTS, ...cs.opts });
      cs.events?.(fx, f, body);
      fx.frame(one, [body], 0, { ...OPTS, ...cs.opts });
      for (let y = 0; y < cell; y++) {
        for (let x = 0; x < cell; x++) {
          const k = (y * cell + x) * 4;
          c.set(ox + x, oy + y, one.data[k]!, one.data[k + 1]!, one.data[k + 2]!);
        }
      }
      c.fill(0x152137, ox, oy - 1, cell, 1);
      c.fill(0x152137, ox, oy, 1, cell);
    }
    // A row tick in the label strip: ours teal, theirs coral (no text renderer here; names are in the file and the report).
    c.fill(cs.side === 'ours' ? 0x74c5b3 : 0xef8269, 2, row * (cell + label) + 3, 6, 6);
  });
  const png = new PNG({ width: W * SCALE, height: H * SCALE });
  for (let y = 0; y < H * SCALE; y++) {
    for (let x = 0; x < W * SCALE; x++) {
      const s = (Math.floor(y / SCALE) * W + Math.floor(x / SCALE)) * 4;
      const d = (y * W * SCALE + x) * 4;
      png.data[d] = c.data[s]!;
      png.data[d + 1] = c.data[s + 1]!;
      png.data[d + 2] = c.data[s + 2]!;
      png.data[d + 3] = 255;
    }
  }
  writeFileSync(join(OUT, `${name}.png`), PNG.sync.write(png));
  console.log(`${name}.png: ${cases.map((x) => x.name).join(', ')}`);
}

const hit = (angle: number, size: ImpactSize, at = 1) => (fx: ShieldFx, f: number, b: ShieldBody) => {
  if (f === at) fx.impact(b.key, angle, size);
};

const KESTREL = 'hull.union.kestrel';
const JACKAL = 'hull.ragline.jackal';
const TERN = 'hull.helix.tern';
const SENTRY = 'station.meridian.sentry';
const CHIMERA = 'hull.ragline.chimera';

// 1. Impacts: ours small/medium/large, theirs by maker.
sheet('impacts', [
  { name: 'ours-small', sprite: KESTREL, side: 'ours', heading: 0, share: () => 1, events: hit(hitFrom(-60), 'small') },
  { name: 'ours-medium', sprite: KESTREL, side: 'ours', heading: 0, share: () => 1, events: hit(hitFrom(-60), 'medium') },
  { name: 'ours-large', sprite: KESTREL, side: 'ours', heading: 0.4, share: () => 1, events: hit(hitFrom(-60), 'large') },
  { name: 'theirs-ragline-large', sprite: JACKAL, side: 'theirs', heading: Math.PI, share: () => 1, events: hit(hitFrom(100), 'large') },
  { name: 'theirs-helix-large', sprite: TERN, side: 'theirs', heading: Math.PI, share: () => 1, events: hit(hitFrom(100), 'large') },
  { name: 'theirs-meridian-large', sprite: SENTRY, side: 'theirs', heading: Math.PI, share: () => 1, events: hit(hitFrom(100), 'large') },
], 84);

// 2. Charge: rest glint over time, low flicker with segments dropping, collapse, recharge from zero.
sheet('charge', [
  { name: 'ours-rest', sprite: KESTREL, side: 'ours', heading: 0, share: () => 1, every: 180 },
  { name: 'ours-rest-half', sprite: KESTREL, side: 'ours', heading: 0, share: () => 0.5, every: 180 },
  { name: 'ours-low-falling', sprite: KESTREL, side: 'ours', heading: 0, share: (f) => Math.max(0.02, 0.28 - f * 0.028), every: 110 },
  { name: 'ours-collapse', sprite: KESTREL, side: 'ours', heading: 0, share: (f) => (f < 1 ? 0.05 : 0), events: hit(hitFrom(-60), 'large', 1) },
  { name: 'ours-recharge', sprite: KESTREL, side: 'ours', heading: 0, share: (f) => (f < 1 ? 0 : 0.01 + f * 0.035) },
  { name: 'theirs-low', sprite: JACKAL, side: 'theirs', heading: Math.PI, share: () => 0.12, every: 110 },
  { name: 'theirs-collapse', sprite: JACKAL, side: 'theirs', heading: Math.PI, share: (f) => (f < 1 ? 0.05 : 0) },
], 84);

// 3. A boss's shield wall: holding, struck, broken (the generator down).
sheet('wall', [
  { name: 'wall-holding', sprite: CHIMERA, side: 'theirs', heading: Math.PI, share: () => 1, wall: true, every: 180 },
  { name: 'wall-struck', sprite: CHIMERA, side: 'theirs', heading: Math.PI, share: () => 1, wall: true, events: hit(hitFrom(80), 'large') },
  { name: 'wall-broken', sprite: CHIMERA, side: 'theirs', heading: Math.PI, share: (f) => (f < 1 ? 1 : 0), wall: true },
], 136);

// 4. Settings: Reduce motion (no travel, steady), Screen effects off (minimal); plating sparks (no bubble).
sheet('settings', [
  { name: 'still-impact', sprite: KESTREL, side: 'ours', heading: 0, share: () => 1, events: hit(hitFrom(-60), 'large'), opts: { still: true } },
  { name: 'still-collapse', sprite: KESTREL, side: 'ours', heading: 0, share: (f) => (f < 1 ? 0.05 : 0), opts: { still: true } },
  { name: 'minimal-impact', sprite: KESTREL, side: 'ours', heading: 0, share: () => 1, events: hit(hitFrom(-60), 'large'), opts: { minimal: true } },
  { name: 'minimal-collapse', sprite: KESTREL, side: 'ours', heading: 0, share: (f) => (f < 1 ? 0.05 : 0), opts: { minimal: true } },
  {
    name: 'plating-glance', sprite: JACKAL, side: 'theirs', heading: Math.PI, share: () => 0, rest: false, every: 50,
    events: (fx, f, b) => {
      if (f === 1 || f === 5) fx.glance(b.key, b.x, b.y, hitFrom(f === 1 ? 100 : 60), 20);
    },
  },
], 84);

// 5. Zoomed (6x): the first eight steps of a large hit, ours and theirs, and a collapse.
sheet('zoom', [
  { name: 'ours-large', sprite: KESTREL, side: 'ours', heading: 0, share: () => 1, events: hit(hitFrom(-60), 'large') },
  { name: 'theirs-ragline-large', sprite: JACKAL, side: 'theirs', heading: Math.PI, share: () => 1, events: hit(hitFrom(100), 'large') },
  { name: 'ours-collapse', sprite: KESTREL, side: 'ours', heading: 0, share: (f) => (f < 1 ? 0.05 : 0) },
], 64, 6, 8);

console.log(`sizes: a 6-point hit on a 40-point shield is ${impactSize(6000, 40000)}; 1 on 40 ${impactSize(1000, 40000)}; 2 on 40 ${impactSize(2000, 40000)}`);
