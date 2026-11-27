/**
 * npm run art:review
 *
 * Builds contact sheets for human art review at true logical resolution
 * (1x), 2x and 4x nearest-neighbour on the game backdrop colour. Writes the
 * small tracked review sheet art/review/m0-candidates.png and larger working
 * sheets to artifacts/art-review/ (ignored).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildArt, REPO_ROOT } from './lib/build.ts';
import { drawText, textWidth } from './lib/pixel-font.ts';
import { Raster } from './lib/raster.ts';

const build = buildArt();
if (build.errors.length > 0) {
  console.error(build.errors.join('\n'));
  process.exit(1);
}

const backdrop = build.palette.colour('space-navy', 0);
const panel = build.palette.colour('space-navy', 1);
const label = build.palette.colour('steel', 3);
const SCALES = [1, 2, 4];
const GAP = 6;

const order = [
  ...build.loadoutIds,
  ...[...build.sprites.keys()].filter((id) => id.startsWith('hull.')),
  ...[...build.sprites.keys()].filter((id) => id.startsWith('kit.')),
  ...[...build.sprites.keys()].filter((id) => id.startsWith('fx.')),
  ...[...build.sprites.keys()].filter((id) => id.startsWith('asteroid.')),
];

const cells = order.map((id) => {
  const s = build.sprites.get(id)!;
  const text = `${id} ${s.raster.width}x${s.raster.height}`;
  const artWidth = SCALES.reduce((sum, k) => sum + s.raster.width * k + GAP, 0);
  return { s, text, width: Math.max(artWidth, textWidth(text) + GAP), height: s.raster.height * 4 + 12 };
});

const SHEET_W = 480;
let x = GAP;
let y = GAP;
let rowH = 0;
const placed = cells.map((c) => {
  if (x + c.width > SHEET_W) {
    x = GAP;
    y += rowH + GAP;
    rowH = 0;
  }
  const pos = { c, x, y };
  x += c.width + GAP;
  rowH = Math.max(rowH, c.height);
  return pos;
});

const sheet = new Raster(SHEET_W, y + rowH + GAP);
sheet.fill(backdrop);
for (const { c, x: px, y: py } of placed) {
  for (let yy = 0; yy < c.height; yy++) for (let xx = 0; xx < c.width; xx++) if (yy >= c.height - 8) sheet.set(px + xx, py + yy, panel);
  drawText(sheet, c.text, px + 2, py + c.height - 6, label);
  let cx = px;
  for (const k of SCALES) {
    sheet.blit(c.s.raster.scaled(k), cx, py);
    cx += c.s.raster.width * k + GAP;
  }
}

const trackedPath = join(REPO_ROOT, 'art/review/m0-candidates.png');
writeFileSync(trackedPath, sheet.toPng());

const outDir = join(REPO_ROOT, 'artifacts/art-review');
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'm0-candidates@3x.png'), sheet.scaled(3).toPng());
for (const id of build.loadoutIds) {
  writeFileSync(join(outDir, `${id}@8x.png`), build.sprites.get(id)!.raster.scaled(8).toPng());
}
for (const [file, raster] of build.images) {
  if (file.startsWith('bg/')) writeFileSync(join(outDir, file.replace('bg/', 'bg-').replace('.png', '@2x.png')), raster.scaled(2).toPng());
}
console.log(`art:review wrote ${trackedPath} and working sheets in artifacts/art-review/`);
