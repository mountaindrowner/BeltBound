/**
 * node tools/art/machine-portrait.ts
 *
 * Review sheet for Archivist-7's code-drawn portrait (M8-WORLD-TERMINUS, tools/art/lib/machine-portrait.ts): every
 * expression and talk frame at 1x and 4x on the dialogue box's backdrop, written to
 * artifacts/art-review/machine-portrait.png, with each image's colour count and its talk frames' changed pixels. The
 * portrait itself is compiled by `npm run art:compile` (tools/art/lib/build.ts `SCRIPT_PORTRAITS`); this touches no
 * tracked file.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ART_ROOT, REPO_ROOT } from './lib/build.ts';
import { archivistImages } from './lib/machine-portrait.ts';
import { Palette } from './lib/palette.ts';
import { Raster } from './lib/raster.ts';
import { talkFrameBase, talkFrameProblems } from './lib/talk-frames.ts';

const palette = Palette.load(join(ART_ROOT, 'style/palette.json'));
const images = archivistImages(palette);
const ids = [...images.keys()];
const gap = 8;
const SHOW_4X = ['portrait.ship-ai.archivist-7.neutral', 'portrait.ship-ai.archivist-7.answering', 'portrait.ship-ai.archivist-7.answering.talk2'];
const sheet = new Raster(Math.max(gap + ids.length * (96 + gap), gap + SHOW_4X.length * (96 * 4 + gap)), gap + 112 + gap + 112 * 4 + gap);
sheet.fill([21, 33, 55, 255]);
ids.forEach((id, i) => {
  const img = images.get(id)!;
  sheet.blit(img, gap + i * (96 + gap), gap);
  const base = talkFrameBase(id);
  const problems = base ? talkFrameProblems(id, img, images.get(base)!) : [];
  console.log(`${id}: ${img.colours().size} colours${problems.length ? `; ${problems.join('; ')}` : ''}`);
});
// The 4x row: each expression, and a talk frame.
let x = gap;
for (const id of SHOW_4X) {
  sheet.blit(images.get(id)!.scaled(4), x, gap + 112 + gap);
  x += 96 * 4 + gap;
}
const out = join(REPO_ROOT, 'artifacts/art-review');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'machine-portrait.png'), sheet.toPng());
console.log(`wrote ${join(out, 'machine-portrait.png')}`);
