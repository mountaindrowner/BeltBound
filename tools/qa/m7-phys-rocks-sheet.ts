/**
 * node tools/qa/m7-phys-rocks-sheet.ts [out-dir]   (requires `npm run art:compile` first)
 *
 * M7-PHYS-01-ROCKS offline sheet: real rock sprites from the compiled atlas, drawn through src/render/rock-break.ts
 * exactly as the flight scene draws them (the same pure functions), from whole to fully cracked, then the break frame
 * by frame; one row per rock, normal and Reduce motion. Writes `sheet-1x.png` and `sheet-4x.png` (black space behind,
 * one cell per moment). Pure and offline: nothing is generated or fetched; the atlas is read, never written.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PNG } from 'pngjs';
import { Raster } from '../art/lib/raster.ts';
import { BreakPool, ChipPool, crackIndex, crackLength, crackOrder, crackSteps, drawCrack, ROCK_BREAK, rockFrame, rockTones, seamHash, seamLayout, type PixelSink, type RockSize } from '../../src/render/rock-break.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-phys-rocks'));
mkdirSync(OUT, { recursive: true });

interface Page {
  readonly frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
  readonly png: PNG;
}
const pages: Page[] = [['sprites.json', 'sprites.png'], ['sprites-1.json', 'sprites-1.png']].map(([j, p]) => ({
  frames: (JSON.parse(readFileSync(join(ROOT, 'public/assets', j!), 'utf8')) as { frames: Page['frames'] }).frames,
  png: PNG.sync.read(readFileSync(join(ROOT, 'public/assets', p!))),
}));

function sprite(id: string): { w: number; h: number; rgba: Uint8Array } | null {
  for (const p of pages) {
    const f = p.frames[id]?.frame;
    if (!f) continue;
    const rgba = new Uint8Array(f.w * f.h * 4);
    for (let y = 0; y < f.h; y++) rgba.set(p.png.data.subarray(((f.y + y) * p.png.width + f.x) * 4, ((f.y + y) * p.png.width + f.x + f.w) * 4), y * f.w * 4);
    return { w: f.w, h: f.h, rgba };
  }
  return null;
}

const ROWS: readonly { id: string; size: RockSize; rock: string }[] = [
  { id: 'asteroid.ferrite.small', size: 'small', rock: 'asteroid.004' },
  { id: 'asteroid.ferrite.small-rich', size: 'small', rock: 'asteroid.011' },
  { id: 'asteroid.ice.small-b', size: 'small', rock: 'asteroid.020' },
  { id: 'asteroid.xenon.small-c', size: 'small', rock: 'asteroid.007' },
  { id: 'asteroid.quartz.small-rich', size: 'small', rock: 'asteroid.031' },
  { id: 'asteroid.copper.medium', size: 'medium', rock: 'asteroid.002' },
  { id: 'asteroid.reef.medium-rich', size: 'medium', rock: 'asteroid.015' },
  { id: 'asteroid.silicate.medium-c', size: 'medium', rock: 'asteroid.018' },
  { id: 'asteroid.ferrite.large-rich', size: 'large', rock: 'asteroid.001' },
  { id: 'asteroid.carbon.large-b', size: 'large', rock: 'asteroid.026' },
];
const BREAK_TIMES = [0, 150, 300, 450, 600, 750, 900, 1050];
const STILL_TIMES = [0, 400, 760];
const SEED = 1301;
const CELL = 72;

const cellsPerRow = Math.max(...ROWS.map((r) => crackSteps(r.size))) + BREAK_TIMES.length + STILL_TIMES.length + 1;
const sheet = new Raster(cellsPerRow * CELL, ROWS.length * CELL);
sheet.fill([8, 13, 25, 255]);

ROWS.forEach((row, ri) => {
  const s = sprite(row.id);
  if (!s) throw new Error(`atlas has no ${row.id}`);
  const plain = row.id.endsWith('-rich') ? sprite(row.id.slice(0, -5))?.rgba ?? null : null;
  const frame = rockFrame(s.w, s.h, s.rgba, plain);
  const layout = seamLayout(SEED, row.rock, row.size, frame);
  const order = crackOrder(layout, frame, -Math.PI / 2 - 0.4);
  const index = crackIndex(order, frame);
  const tones = rockTones(frame);
  const steps = crackSteps(row.size);
  const cell = (ci: number): { left: number; top: number; sink: PixelSink } => {
    const left = ci * CELL + Math.floor((CELL - s.w) / 2);
    const top = ri * CELL + Math.floor((CELL - s.h) / 2);
    const sink: PixelSink = {
      fill: (c, x, y, w, h) => {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (sheet.inBounds(x + i, y + j)) sheet.set(x + i, y + j, [(c >> 16) & 255, (c >> 8) & 255, c & 255, 255]);
      },
    };
    return { left, top, sink };
  };
  const blitRock = (left: number, top: number): void => {
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
      const i = (y * s.w + x) * 4;
      if (s.rgba[i + 3]! >= 128) sheet.set(left + x, top + y, [s.rgba[i]!, s.rgba[i + 1]!, s.rgba[i + 2]!, 255]);
    }
  };
  let ci = 0;
  for (let stage = 0; stage < steps; stage++, ci++) {
    const { left, top, sink } = cell(ci);
    blitRock(left, top);
    drawCrack(sink, frame, order, index, crackLength(order.length / 2, stage, row.size), tones, left, top, 0);
    // The chip of this step, a moment after it jumped.
    if (stage > 0) {
      const chips = new ChipPool();
      const tip = crackLength(order.length / 2, stage, row.size) - 1;
      const tx = order[tip * 2]!;
      const ty = order[tip * 2 + 1]!;
      chips.spawn(0, left + tx, top + ty, tx - layout.hubX || 1, ty - layout.hubY || -1, tones.chip, tones.crack, row.size === 'small' ? 1 : 2, false);
      chips.draw(120, sink);
    }
  }
  ci = Math.max(...ROWS.map((r) => crackSteps(r.size)));
  for (const t of BREAK_TIMES) {
    const { left, top, sink } = cell(ci++);
    const pool = new BreakPool();
    pool.start(0, frame, layout, index, seamHash(SEED, row.rock), left, top, false);
    pool.draw(t, sink);
  }
  ci++;
  for (const t of STILL_TIMES) {
    const { left, top, sink } = cell(ci++);
    const pool = new BreakPool();
    pool.start(0, frame, layout, index, seamHash(SEED, row.rock), left, top, true);
    pool.draw(t, sink);
  }
});

writeFileSync(join(OUT, 'sheet-1x.png'), sheet.toPng());
writeFileSync(join(OUT, 'sheet-4x.png'), sheet.scaled(4).toPng());
console.log(`sheet: ${ROWS.length} rocks; columns: crack stages (whole to fully cracked, with the step's chip), the break at ${BREAK_TIMES.join(', ')} ms, then Reduce motion at ${STILL_TIMES.join(', ')} ms (break ${ROCK_BREAK.breakMs} ms, still ${ROCK_BREAK.stillEndMs} ms)`);
