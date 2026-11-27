/**
 * node tools/art/preview.ts <recipe.json> [more.json ...]
 *
 * Fast authoring loop for one or more sprite recipes: validates each recipe
 * and writes artifacts/art-review/preview/<id>.png showing it at 1x, 2x and
 * 6x on the game backdrop. Touches no tracked or shared file.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ART_ROOT, REPO_ROOT } from './lib/build.ts';
import { Palette } from './lib/palette.ts';
import { Raster } from './lib/raster.ts';
import { rasterizeRecipe, spriteRecipeSchema, validateRecipe } from './lib/sprite-recipe.ts';

const palette = Palette.load(join(ART_ROOT, 'style/palette.json'));
const outDir = join(REPO_ROOT, 'artifacts/art-review/preview');
mkdirSync(outDir, { recursive: true });
let failed = false;

for (const file of process.argv.slice(2)) {
  const parsed = spriteRecipeSchema.safeParse(JSON.parse(readFileSync(file, 'utf8')));
  if (!parsed.success) {
    console.error(`${file}: ${parsed.error.message}`);
    failed = true;
    continue;
  }
  const recipe = parsed.data;
  const errors = validateRecipe(recipe, palette);
  if (errors.length > 0) {
    console.error(errors.join('\n'));
    failed = true;
    continue;
  }
  const sprite = rasterizeRecipe(recipe, palette);
  const off = [...sprite.colours()].filter((c) => !palette.allColours().has(c));
  if (off.length > 0) console.error(`${recipe.id}: off-palette colours ${off.join(', ')}`);
  const gap = 8;
  const sheet = new Raster(sprite.width * 9 + gap * 4, sprite.height * 6 + gap * 2);
  sheet.fill(palette.colour('space-navy', 0));
  let x = gap;
  for (const k of [1, 2, 6]) {
    sheet.blit(sprite.scaled(k), x, gap);
    x += sprite.width * k + gap;
  }
  const path = join(outDir, `${recipe.id}.png`);
  writeFileSync(path, sheet.toPng());
  console.log(`${recipe.id} ${sprite.width}x${sprite.height} -> ${path}`);
}
process.exit(failed ? 1 : 0);
