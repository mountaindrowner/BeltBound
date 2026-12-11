/**
 * node tools/qa/bell-fork-strip.ts [out-dir]   (requires a prior `npm run art:compile`)
 *
 * The Bell's signature move over time (M7-ROSTER-02-BELL), offline from the compiled atlas, flown by the same pure
 * rules the game runs (src/render/ship-life.ts: createLife, stepLife, composeLife), at 60 steps a second:
 * - **mining:** the beam held on, settled, then a frame every 100 ms for 1.2 s: the tines spread and shiver on a
 *   0.4 s beat while the ring steps round one crystal at a time, clockwise from the top right;
 * - **warp:** cruising, then a lane jump wished: a frame every 40 ms as the tines close to one point and the ring
 *   draws tight;
 * - **bell struck:** parked, then a Quor bell struck nearby (the `bell` cue from the domain's `BellStruck`): a frame
 *   every 35 ms as the tines shiver once in answer and stop.
 * Each frame is labelled with its row and the ms since the row began. Writes `bell-fork-strip-1x.png` and
 * `bell-fork-strip-4x.png` to docs/testing/evidence/m7-roster-bell/ (or `out-dir`). Read-only.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { AssetRegistry, RegistrySprite } from '../../src/render/asset-registry.ts';
import { composeLife, createLife, stepLife, type LifeCues, type LifeInput, type LifeLayer, type LifeState } from '../../src/render/ship-life.ts';
import { Palette } from '../art/lib/palette.ts';
import { drawText } from '../art/lib/pixel-font.ts';
import { Raster } from '../art/lib/raster.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const ASSETS = join(ROOT, 'public/assets');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-roster-bell'));
mkdirSync(OUT, { recursive: true });
const HULL = 'hull.quor.bell';
const DT = 1000 / 60;

type Frame = { x: number; y: number; w: number; h: number };
const registry = JSON.parse(readFileSync(join(ASSETS, 'registry.json'), 'utf8')) as AssetRegistry;
const lifeAtlas = Raster.fromPng(readFileSync(join(ASSETS, registry.life!.image)));
const lightAtlas = Raster.fromPng(readFileSync(join(ASSETS, registry.life!.light)));
const lifeFrames = (JSON.parse(readFileSync(join(ASSETS, registry.life!.data), 'utf8')) as { frames: Record<string, { frame: Frame }> }).frames;
const palette = Palette.load(join(ROOT, 'art/style/palette.json'));
const BACKDROP = palette.colour('space-navy', 0);
const PANEL = palette.colour('space-navy', 1);
const LABEL = palette.colour('steel', 3);
const meta = registry.sprites[HULL] as RegistrySprite | undefined;
if (!meta?.life) throw new Error(`${HULL} has no ship life in the registry: run npm run art:compile`);

function crop(atlas: Raster, f: Frame): Uint8Array {
  const out = new Uint8Array(f.w * f.h * 4);
  for (let y = 0; y < f.h; y++) out.set(atlas.data.subarray(((f.y + y) * atlas.width + f.x) * 4, ((f.y + y) * atlas.width + f.x + f.w) * 4), y * f.w * 4);
  return out;
}
const layers: LifeLayer[] = meta.life.parts.map((part) => ({ part, colour: crop(lifeAtlas, lifeFrames[part.frame]!.frame), light: crop(lightAtlas, lifeFrames[part.frame]!.frame) }));
const pad = meta.life.pad;
const W = meta.size[0] + pad * 2;
const H = meta.size[1] + pad * 2;

function pose(s: LifeState): Raster {
  const colour = new Uint8Array(W * H * 4);
  composeLife(layers, meta!.size, pad, s.shown, colour, new Uint8Array(colour.length));
  const r = new Raster(W, H);
  r.fill(BACKDROP);
  for (let i = 0; i < colour.length; i += 4) if (colour[i + 3] !== 0) r.data.set(colour.subarray(i, i + 4), i);
  return r;
}

const still: LifeInput = { throttle: 0, braking: false, vx: 0, vy: 0, heading: 0, dock: 0, stage: 0, dead: false, hitFrom: null, shotAt: null, boost: false, dtMs: DT, seed: 7, reducedMotion: false };
const cruise: Partial<LifeInput> = { throttle: 0.6, vy: -90, speedShare: 0.6 };

/** Fly `ms` holding `cues`, with `events` on the first step only. */
function fly(s: LifeState, ms: number, cues: Partial<LifeInput>, events: LifeCues = {}): void {
  for (let t = 0; t < ms - 1e-6; t += DT) stepLife(s, { ...still, ...cues, ...(t === 0 ? events : {}) });
}

/** A row: frames every `every` ms for `count` frames, holding `cues`, with `events` on the first step. */
function row(title: string, s: LifeState, cues: Partial<LifeInput>, every: number, count: number, events: LifeCues = {}): { title: string; frames: { label: string; r: Raster }[] } {
  const frames: { label: string; r: Raster }[] = [{ label: '0', r: pose(s) }];
  for (let k = 1; k < count; k++) {
    fly(s, every, cues, k === 1 ? events : {});
    frames.push({ label: `${Math.round(k * every)}`, r: pose(s) });
  }
  return { title, frames };
}

const mining = createLife(meta.life);
fly(mining, 1500, { mining: true });
const warp = createLife(meta.life);
fly(warp, 1500, cruise);
const bell = createLife(meta.life);
fly(bell, 1500, {});
const rows = [
  row('mining: beam on, time in ms', mining, { mining: true }, 100, 13),
  row('warp wished, time in ms', warp, { ...cruise, warp: true }, 40, 11),
  row('quor bell struck nearby, time in ms', bell, {}, 35, 13, { bell: true }),
];

for (const scale of [1, 4]) {
  const gap = scale === 1 ? 3 : 10;
  const label = scale === 1 ? 0 : 12;
  const title = 10;
  const cw = W * scale;
  const ch = H * scale;
  const cols = Math.max(...rows.map((r) => r.frames.length));
  const rowH = title + ch + label + gap;
  const strip = new Raster(gap + cols * (cw + gap), gap + rows.length * rowH);
  strip.fill(PANEL);
  rows.forEach((rw, ri) => {
    const top = gap + ri * rowH;
    drawText(strip, rw.title.toUpperCase(), gap, top + 1, LABEL);
    rw.frames.forEach((fr, k) => {
      const x = gap + k * (cw + gap);
      strip.blit(scale === 1 ? fr.r : fr.r.scaled(scale), x, top + title);
      if (label) drawText(strip, fr.label, x, top + title + ch + 3, LABEL);
    });
  });
  writeFileSync(join(OUT, `bell-fork-strip-${scale}x.png`), strip.toPng());
}
console.log(`wrote ${join(OUT, 'bell-fork-strip-1x.png')} and -4x.png`);
