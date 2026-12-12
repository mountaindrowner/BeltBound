/**
 * node tools/qa/m7-roster-03-murmur-sheet.ts [out-dir]
 *
 * M7-ROSTER-03-MURMUR evidence (the owner rejected the M7-ROSTER-02 drawing, 2026-12-11: "too minimal, too basic ...
 * not symmetrical"), offline and deterministic, from the art build and the same pure ship-life rules the game runs
 * (src/render/ship-life.ts). Writes to docs/testing/evidence/m7-roster-03/murmur/ (or `out-dir`):
 * - `before-after-1x.png` and `before-after-5x.png`: the rejected Murmur (rendered from its recipe at commit 06e1acf),
 *   the redraw, the Jackal and the Tern, on the game backdrop at one scale (1x is game size);
 * - `symmetry-5x.png`: the redraw, its mirror image, and the pixels where the two differ (only the ward stone, which
 *   the Magitech layer lights from the upper-left, within a tone);
 * - `horns-1x.png` and `horns-4x.png`: the listening horns over time: a scan pulse, cruise, a near miss on each side and
 *   parking (the gill lids close fore to aft, the horns lie down);
 * - `horn-flick-strip-5x.png`: rest, scan at full turn-in, a near miss each side and parked, side by side.
 * Read-only apart from the files it writes.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { RegistrySprite } from '../../src/render/asset-registry.ts';
import { composeLife, createLife, stepLife, type LifeInput, type LifeLayer, type LifeState } from '../../src/render/ship-life.ts';
import { buildArt } from '../art/lib/build.ts';
import { drawText, textWidth } from '../art/lib/pixel-font.ts';
import { Raster } from '../art/lib/raster.ts';
import { rasterizeRecipe, spriteRecipeSchema } from '../art/lib/sprite-recipe.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-roster-03/murmur'));
mkdirSync(OUT, { recursive: true });

const art = buildArt();
if (art.errors.length > 0) throw new Error(art.errors.join('\n'));
const registry = art.json.get('registry.json') as { sprites: Record<string, RegistrySprite> };
const BACKDROP = art.palette.colour('space-navy', 0);
const PANEL = art.palette.colour('space-navy', 1);
const LABEL = art.palette.colour('steel', 3);
const MARK = art.palette.colour('hazard-red', 3);
const HULL = 'hull.morrow.murmur';
const DT = 1000 / 60;

/** A sheet of labelled cells on the backdrop. */
function sheet(cells: readonly { readonly label: string; readonly art: Raster }[], perRow: number, title: string): Raster {
  const gap = 6;
  const cw = Math.max(...cells.map((c) => Math.max(c.art.width, textWidth(c.label)))) + gap;
  const ch = Math.max(...cells.map((c) => c.art.height)) + 10;
  const rows = Math.ceil(cells.length / perRow);
  const out = new Raster(Math.max(gap + perRow * cw, textWidth(title) + gap * 2), 12 + rows * (ch + gap));
  out.fill(PANEL);
  drawText(out, title, gap, 3, LABEL);
  cells.forEach((c, i) => {
    const x = gap + (i % perRow) * cw;
    const y = 12 + Math.floor(i / perRow) * (ch + gap);
    for (let yy = 0; yy < ch - 8; yy++) for (let xx = 0; xx < cw - gap; xx++) out.set(x + xx, y + yy, BACKDROP);
    out.blit(c.art, x + Math.floor((cw - gap - c.art.width) / 2), y + Math.floor((ch - 8 - c.art.height) / 2));
    drawText(out, c.label, x, y + ch - 7, LABEL);
  });
  return out;
}
const scaled = (r: Raster, k: number): Raster => (k === 1 ? r : r.scaled(k));
const plain = (id: string): Raster => art.sprites.get(id)!.raster;

// 1. Before and after, beside the Jackal and the Tern.
const oldRecipe = spriteRecipeSchema.parse(JSON.parse(execFileSync('git', ['-C', ROOT, 'show', '06e1acf:art/recipes/hulls/murmur.json'], { encoding: 'utf8' })));
const before = rasterizeRecipe(oldRecipe, art.palette);
const lineup = [
  { label: 'OLD MURMUR', art: before },
  { label: 'NEW MURMUR', art: plain(HULL) },
  { label: 'JACKAL', art: plain('hull.ragline.jackal') },
  { label: 'TERN', art: plain('hull.helix.tern') },
];
const compare = sheet(lineup, lineup.length, 'M7-ROSTER-03. MURMUR REDRAW. CANDIDATE');
writeFileSync(join(OUT, 'before-after-1x.png'), compare.toPng());
writeFileSync(join(OUT, 'before-after-5x.png'), scaled(compare, 5).toPng());

// 2. Symmetry: the sprite, its mirror, and where they differ.
{
  const s = plain(HULL);
  const mirror = new Raster(s.width, s.height);
  const diff = new Raster(s.width, s.height);
  for (let y = 0; y < s.height; y++) {
    for (let x = 0; x < s.width; x++) {
      const a = s.get(x, y);
      const b = s.get(s.width - 1 - x, y);
      mirror.set(x, y, b);
      if (a[3] === 0 && b[3] === 0) continue;
      const same = a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
      diff.set(x, y, same ? art.palette.colour('space-navy', 2) : MARK);
    }
  }
  const sym = sheet([{ label: 'AS DRAWN', art: s }, { label: 'MIRRORED', art: mirror }, { label: 'DIFFERENT PX', art: diff }], 3, 'MURMUR SYMMETRY. RED: PIXELS THAT DIFFER FROM THEIR MIRROR');
  writeFileSync(join(OUT, 'symmetry-5x.png'), scaled(sym, 5).toPng());
}

// 3. The horns over time.
const meta = registry.sprites[HULL]!;
const layers: LifeLayer[] = meta.life!.parts.map((part) => {
  const f = art.life.frames.get(part.frame)!;
  return { part, colour: f.colour.data, light: f.light.data };
});
function pose(s: LifeState): Raster {
  const pad = meta.life!.pad;
  const w = meta.size[0] + pad * 2;
  const h = meta.size[1] + pad * 2;
  const colour = new Uint8Array(w * h * 4);
  composeLife(layers, meta.size, pad, s.shown, colour, new Uint8Array(colour.length));
  const r = new Raster(w, h);
  r.data.set(colour);
  return r;
}
const still: LifeInput = { throttle: 0, braking: false, vx: 0, vy: 0, heading: 0, dock: 0, stage: 0, dead: false, hitFrom: null, shotAt: null, boost: false, dtMs: DT, seed: 7, reducedMotion: false };
function run(s: LifeState, ms: number, input: Partial<LifeInput>, first: Partial<LifeInput> = {}): void {
  for (let t = 0; t < ms - 1e-6; t += DT) stepLife(s, { ...still, ...input, ...(t === 0 ? first : {}) });
}
const cells: { label: string; art: Raster }[] = [];
const strip: { label: string; art: Raster }[] = [];
{
  const s = createLife(meta.life!);
  cells.push({ label: 'rest', art: pose(s) });
  strip.push({ label: 'rest', art: pose(s) });
  let t = 0;
  let deepest = 0;
  for (const at of [300, 700, 1000, 1300, 1700, 2000]) {
    run(s, at - t, { scanning: true });
    t = at;
    const lean = s.shown[meta.life!.parts.findIndex((p) => p.id === 'hornL') * 5 + 2]!;
    cells.push({ label: `scan ${(at / 1000).toFixed(1)}s`, art: pose(s) });
    if (lean < deepest) {
      deepest = lean;
      strip[1] = { label: 'scan, turned in', art: pose(s) };
    }
  }
  run(s, 900, {});
  cells.push({ label: 'scan over', art: pose(s) });
}
{
  const s = createLife(meta.life!);
  run(s, 400, { throttle: 1, speedShare: 0.9 });
  cells.push({ label: 'cruise in', art: pose(s) });
  run(s, 900, { throttle: 1, speedShare: 0.9 });
  cells.push({ label: 'cruise', art: pose(s) });
}
for (const [label, from] of [['miss port', Math.PI], ['miss stbd', 0]] as const) {
  const s = createLife(meta.life!);
  run(s, 120, {}, { flinchFrom: from });
  cells.push({ label: `${label} .1s`, art: pose(s) });
  strip.push({ label, art: pose(s) });
  run(s, 330, {});
  cells.push({ label: `${label} .45s`, art: pose(s) });
  run(s, 500, {});
  cells.push({ label: `${label} 1s`, art: pose(s) });
}
{
  const s = createLife(meta.life!);
  run(s, 6150, { speedShare: 0 });
  for (const step of [150, 150, 150, 600]) {
    run(s, step, { speedShare: 0 });
    cells.push({ label: 'parking', art: pose(s) });
  }
  cells[cells.length - 1]!.label = 'parked';
  strip.push({ label: 'parked', art: pose(s) });
}
const horns = sheet(cells, 7, 'MURMUR LISTENING HORNS. SCAN PULSE. CRUISE. NEAR MISS EACH SIDE. PARK. CANDIDATE');
writeFileSync(join(OUT, 'horns-1x.png'), horns.toPng());
writeFileSync(join(OUT, 'horns-4x.png'), scaled(horns, 4).toPng());
writeFileSync(join(OUT, 'horn-flick-strip-5x.png'), scaled(sheet(strip, strip.length, 'MURMUR HORN MOVES'), 5).toPng());
console.log(`wrote the Murmur redraw evidence to ${OUT}`);
