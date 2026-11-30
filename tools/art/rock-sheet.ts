/**
 * node tools/art/rock-sheet.ts [out-dir] [scale]
 *
 * The rock look grammar on one sheet per size class (M6-WORLD-01, docs/design/world-edges-and-rocks.md): a row per
 * resource family, columns for the three forms (a, b, c) plain and then rich, nearest-neighbour at `scale` (4 by
 * default) on the game backdrop. For review only; writes PNGs to `out-dir` (default artifacts/art-review/rocks).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildArt, REPO_ROOT } from './lib/build.ts';
import { drawText, textWidth } from './lib/pixel-font.ts';
import { Raster } from './lib/raster.ts';

const outDir = resolve(process.argv[2] ?? join(REPO_ROOT, 'artifacts/art-review/rocks'));
const scale = Number(process.argv[3] ?? 4);
const build = buildArt();
if (build.errors.length > 0) {
  console.error(build.errors.join('\n'));
  process.exit(1);
}
const backdrop = build.palette.colour('space-navy', 0);
const label = build.palette.colour('steel', 3);
const families = [...new Set([...build.sprites.keys()].filter((id) => /^asteroid\.[a-z0-9-]+\.medium-b$/.test(id)).map((id) => id.split('.')[1]!))];
const columns = ['', '-b', '-c', '-rich', '-b-rich', '-c-rich'];
const heads = ['a', 'b', 'c', 'a rich', 'b rich', 'c rich'];
const NAMES = { small: 'meteoroid', medium: 'rock', large: 'boulder' } as const;
/** Pixel text at twice size (the font is tiny next to 4x art). */
const text2 = (target: Raster, t: string, x: number, y: number): void => {
  const r = new Raster(textWidth(t) + 1, 8);
  drawText(r, t, 0, 0, label);
  target.blit(r.scaled(2), x, y);
};
mkdirSync(outDir, { recursive: true });
for (const size of ['small', 'medium', 'large'] as const) {
  const px = build.sprites.get(`asteroid.${families[0]}.${size}`)!.raster.width * scale;
  const labelW = Math.max(...families.map((f) => textWidth(f))) * 2 + 12;
  const cell = px + 8;
  const sheet = new Raster(labelW + cell * columns.length + 8, 40 + cell * families.length);
  sheet.fill(backdrop);
  text2(sheet, `${size} (${NAMES[size]}) x${scale}`, 6, 6);
  for (const [i, h] of heads.entries()) text2(sheet, h, labelW + i * cell, 22);
  for (const [r, family] of families.entries()) {
    const y = 36 + r * cell;
    text2(sheet, family, 6, y + Math.floor(px / 2) - 6);
    for (const [k, suffix] of columns.entries()) {
      const s = build.sprites.get(`asteroid.${family}.${size}${suffix}`);
      if (s) sheet.blit(s.raster.scaled(scale), labelW + k * cell, y);
    }
  }
  const file = join(outDir, `rocks-${size}-x${scale}.png`);
  writeFileSync(file, sheet.toPng());
  console.log(`wrote ${file} (${sheet.width}x${sheet.height})`);
}
