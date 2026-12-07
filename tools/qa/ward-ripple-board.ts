/**
 * node tools/qa/ward-ripple-board.ts [out-dir]   (requires `npm run art:compile` for the sprite atlas)
 *
 * Magitech R1b evidence board: the ward ripples drawn offline by the game's own code (src/render/shield-fx.ts and
 * src/render/ward-ripple.ts) round the Kestrel and a Red Wake skirmisher from the compiled atlas, frame by frame at
 * fixed steps, with the far side drawn under the hull and the near side over it as the flight scene layers them. One
 * strip per case, each frame a cell, 1x logical pixels scaled up 4x (nearest neighbour). Writes board-*.png to
 * docs/testing/evidence/magitech-ripple/ (or `out-dir`). Deterministic: no clock, no randomness. Not the game: no
 * sprite light, no motion, no HUD; the browser capture (tools/qa/magitech-ripple-capture.ts) is the in-game evidence.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PNG } from 'pngjs';
import { ShieldFx, type PixelSink, type ShieldBody } from '../../src/render/shield-fx.ts';
import { patternFor, type ImpactSize, type ShieldSide } from '../../src/render/shield-look.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/magitech-ripple'));
mkdirSync(OUT, { recursive: true });

const atlas = PNG.sync.read(readFileSync(join(ROOT, 'public/assets/sprites.png')));
const frames = (JSON.parse(readFileSync(join(ROOT, 'public/assets/sprites.json'), 'utf8')) as { frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }> }).frames;
const registry = (JSON.parse(readFileSync(join(ROOT, 'public/assets/registry.json'), 'utf8')) as { sprites: Record<string, { size: [number, number] }> }).sprites;

const NAVY = 0x080d19;
const CELL = 72;
const SCALE = 4;

/** One logical-pixel frame: the far layer, the hull sprite (north up, centred), then the near layer. */
class Frame {
  readonly px = new Uint32Array(CELL * CELL).fill(NAVY);
  readonly back: PixelSink = { fill: (c, x, y, w, h) => this.rect(c, x, y, w, h) };
  readonly front: PixelSink = { fill: (c, x, y, w, h) => this.rect(c, x, y, w, h) };
  rect(c: number, x: number, y: number, w: number, h: number): void {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < CELL && j < CELL) this.px[j * CELL + i] = c;
  }
  hull(id: string): void {
    const f = frames[id]!.frame;
    const [w, h] = registry[id]!.size;
    const ox = Math.round(CELL / 2 - w / 2);
    const oy = Math.round(CELL / 2 - h / 2);
    for (let y = 0; y < f.h; y++) {
      for (let x = 0; x < f.w; x++) {
        const k = ((f.y + y) * atlas.width + f.x + x) * 4;
        if (atlas.data[k + 3]! < 128) continue;
        this.rect((atlas.data[k]! << 16) | (atlas.data[k + 1]! << 8) | atlas.data[k + 2]!, ox + x, oy + y, 1, 1);
      }
    }
  }
}

interface Case {
  readonly name: string;
  readonly sprite: string;
  readonly side: ShieldSide;
  readonly frames: number;
  readonly every: number;
  readonly still?: boolean;
  /** Before frame `f`: hits to land (direction in degrees, screen axes, from the hull toward the shooter) and the share. */
  readonly script: (f: number) => { readonly hits?: readonly (readonly [number, ImpactSize])[]; readonly share: number };
}

const CASES: readonly Case[] = [
  { name: 'one-hit', sprite: 'ship.kestrel.base', side: 'ours', frames: 14, every: 35, script: (f) => ({ hits: f === 1 ? [[10, 'medium']] : [], share: 1 }) },
  { name: 'overlapping', sprite: 'ship.kestrel.base', side: 'ours', frames: 16, every: 35, script: (f) => ({ hits: f === 1 ? [[-130, 'medium']] : f === 5 ? [[75, 'small']] : f === 9 ? [[160, 'large']] : [], share: 1 }) },
  { name: 'break', sprite: 'ship.kestrel.base', side: 'ours', frames: 22, every: 35, script: (f) => ({ hits: f === 1 ? [[10, 'large']] : [], share: f < 2 ? 0.05 : 0 }) },
  { name: 'red-wake', sprite: 'hull.ragline.jackal', side: 'red', frames: 14, every: 35, script: (f) => ({ hits: f === 1 ? [[150, 'medium']] : [], share: 1 }) },
  { name: 'reduce-motion', sprite: 'ship.kestrel.base', side: 'ours', frames: 6, every: 35, still: true, script: (f) => ({ hits: f === 1 ? [[10, 'medium']] : [], share: 1 }) },
];

for (const cs of CASES) {
  if (!frames[cs.sprite] || !registry[cs.sprite]) throw new Error(`sprite ${cs.sprite} is not in the atlas; run npm run art:compile`);
  const [w, h] = registry[cs.sprite]!.size;
  const fx = new ShieldFx();
  const png = new PNG({ width: cs.frames * CELL * SCALE, height: CELL * SCALE });
  for (let f = 0; f < cs.frames; f++) {
    const step = cs.script(f);
    for (const [deg, size] of step.hits ?? []) fx.impact('k', (deg * Math.PI) / 180, size);
    const body: ShieldBody = { key: 'k', x: CELL / 2, y: CELL / 2, w, h, heading: 0, share: step.share, side: cs.side, pattern: patternFor(cs.side, cs.sprite), margin: 2, rest: true };
    // Far pixels are collected first, then the hull, then the near ones (the scene's layer order).
    const frame = new Frame();
    const near: [number, number, number][] = [];
    fx.frame({ fill: (c, x, y) => void near.push([c, x, y]) }, [body], cs.every, { still: cs.still === true, minimal: false, sun: [-0.6, -0.8] }, null, frame.back);
    frame.hull(cs.sprite);
    for (const [c, x, y] of near) frame.rect(c, x, y, 1, 1);
    for (let y = 0; y < CELL * SCALE; y++) {
      for (let x = 0; x < CELL * SCALE; x++) {
        const c = frame.px[Math.floor(y / SCALE) * CELL + Math.floor(x / SCALE)]!;
        // A one-pixel frame line between cells.
        const edge = x === 0 && f > 0;
        const k = (y * cs.frames * CELL * SCALE + f * CELL * SCALE + x) * 4;
        png.data[k] = edge ? 40 : (c >> 16) & 255;
        png.data[k + 1] = edge ? 50 : (c >> 8) & 255;
        png.data[k + 2] = edge ? 70 : c & 255;
        png.data[k + 3] = 255;
      }
    }
  }
  writeFileSync(join(OUT, `board-${cs.name}.png`), PNG.sync.write(png));
  console.log(`board-${cs.name}.png: ${cs.frames} frames every ${cs.every} ms${cs.still === true ? ' (Reduce motion)' : ''}`);
}
