/**
 * npm run art:compile [-- --update-hashes]
 *
 * Compiles tracked art recipes into the generated runtime asset directory
 * (public/assets). Deterministic, offline, never calls an external generator.
 * Fails if output pixels drift from art/recipes/expected-hashes.json unless
 * --update-hashes is passed (an explicit, reviewable promotion step).
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { buildArt, EXPECTED_HASHES_PATH, hashDrift, REPO_ROOT } from './lib/build.ts';

const OUT_DIR = join(REPO_ROOT, 'public/assets');
const update = process.argv.includes('--update-hashes');

const build = buildArt();
if (build.errors.length > 0) {
  console.error(`art:compile failed validation:\n  ${build.errors.join('\n  ')}`);
  process.exit(1);
}

if (update) {
  const sorted = Object.fromEntries(Object.entries(build.hashes).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(EXPECTED_HASHES_PATH, JSON.stringify(sorted, null, 2) + '\n');
  console.log(`updated ${EXPECTED_HASHES_PATH}`);
} else {
  const drift = hashDrift(build.hashes);
  if (drift.length > 0) {
    console.error(`art:compile output differs from tracked expected hashes:\n  ${drift.join('\n  ')}\nReview the art (npm run art:review), then run: npm run art:compile -- --update-hashes`);
    process.exit(1);
  }
}

rmSync(OUT_DIR, { recursive: true, force: true });
for (const [file, raster] of build.images) {
  const path = join(OUT_DIR, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, raster.toPng());
}
for (const [file, data] of build.json) {
  writeFileSync(join(OUT_DIR, file), JSON.stringify(data, null, 2) + '\n');
}
console.log(`art:compile wrote ${build.images.size} images, ${build.json.size} manifests, ${build.sprites.size} atlas sprites to public/assets`);
