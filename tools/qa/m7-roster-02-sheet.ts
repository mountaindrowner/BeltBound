/**
 * node tools/qa/m7-roster-02-sheet.ts [out-dir]
 *
 * M7-ROSTER-02 evidence for the Murmur (Morrow scout), offline and deterministic, from the art build and the same pure
 * ship-life rules the game runs (src/render/ship-life.ts). Writes to docs/testing/evidence/m7-roster-02/ (or `out-dir`):
 * - `murmur-review-1x.png` and `murmur-review-4x.png`: the Murmur with its guns at rest beside the small ships and the
 *   Lantern and Jackal it sits between on price, on the game's backdrop (1x is game size);
 * - `murmur-horns-1x.png` and `murmur-horns-4x.png`: the listening horns, labelled frames over time: a scan pulse (rise
 *   and spread, then turning in and back while the echoes come in), cruise (the horns fold flat), a near miss on each
 *   side (that horn flicks flat), and parking (the intake lids close fore to aft, the horns lie down).
 * Read-only apart from the files it writes.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { RegistrySprite } from '../../src/render/asset-registry.ts';
import { composeLife, createLife, stepLife, type LifeInput, type LifeLayer, type LifeState } from '../../src/render/ship-life.ts';
import { buildArt } from '../art/lib/build.ts';
import { drawText, textWidth } from '../art/lib/pixel-font.ts';
import { Raster } from '../art/lib/raster.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-roster-02'));
mkdirSync(OUT, { recursive: true });

const art = buildArt();
if (art.errors.length > 0) throw new Error(art.errors.join('\n'));
const registry = art.json.get('registry.json') as { sprites: Record<string, RegistrySprite> };
const BACKDROP = art.palette.colour('space-navy', 0);
const PANEL = art.palette.colour('space-navy', 1);
const LABEL = art.palette.colour('steel', 3);
const HULL = 'hull.morrow.murmur';
const DT = 1000 / 60;

/** A sheet of labelled cells on the backdrop. */
function sheet(cells: readonly { readonly label: string; readonly art: Raster }[], perRow: number, title: string): Raster {
  const gap = 6;
  const cw = Math.max(...cells.map((c) => Math.max(c.art.width, textWidth(c.label)))) + gap;
  const ch = Math.max(...cells.map((c) => c.art.height)) + 10;
  const rows = Math.ceil(cells.length / perRow);
  const out = new Raster(gap + perRow * cw, 12 + rows * (ch + gap));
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

/** The sheet at a whole scale. */
const scaled = (r: Raster, k: number): Raster => (k === 1 ? r : r.scaled(k));

// 1. Review: the bare hulls side by side at game size.
const plain = (id: string): Raster => art.sprites.get(id)!.raster;
const lineup: [string, string][] = [
  ['Gnat', 'hull.ragline.gnat'],
  ['Kestrel', 'hull.union.kestrel'],
  ['Pipit', 'hull.vela.pipit'],
  ['Needle', 'hull.vela.needle'],
  ['Lantern', 'hull.vela.lantern'],
  ['Murmur', HULL],
  ['Jackal', 'hull.ragline.jackal'],
];
const review = sheet(lineup.map(([label, id]) => ({ label, art: plain(id) })), lineup.length, 'M7-ROSTER-02. MURMUR BESIDE THE SMALL SHIPS AND THE LANTERN AND JACKAL. CANDIDATE');
writeFileSync(join(OUT, 'murmur-review-1x.png'), review.toPng());
writeFileSync(join(OUT, 'murmur-review-4x.png'), scaled(review, 4).toPng());

// 2. The horns over time.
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
// A scan pulse: 2 s (the scene's LIFE_SCAN_S), sampled.
{
  const s = createLife(meta.life!);
  cells.push({ label: 'rest', art: pose(s) });
  let t = 0;
  for (const at of [300, 700, 1000, 1300, 1700, 2000]) {
    run(s, at - t, { scanning: true });
    t = at;
    cells.push({ label: `scan ${(at / 1000).toFixed(1)}s`, art: pose(s) });
  }
  run(s, 900, {});
  cells.push({ label: 'scan over', art: pose(s) });
}
// Cruise: flying fast and steady, the horns fold flat along the hull.
{
  const s = createLife(meta.life!);
  run(s, 400, { throttle: 1, speedShare: 0.9 });
  cells.push({ label: 'cruise in', art: pose(s) });
  run(s, 900, { throttle: 1, speedShare: 0.9 });
  cells.push({ label: 'cruise', art: pose(s) });
}
// Near misses: a shot passing to port (west), then one to starboard (east); atan2 angles as the scene measures them.
for (const [label, from] of [['miss port', Math.PI], ['miss stbd', 0]] as const) {
  const s = createLife(meta.life!);
  run(s, 120, {}, { flinchFrom: from });
  cells.push({ label: `${label} .1s`, art: pose(s) });
  run(s, 330, {});
  cells.push({ label: `${label} .45s`, art: pose(s) });
  run(s, 500, {});
  cells.push({ label: `${label} 1s`, art: pose(s) });
}
// Parking: quiet past the park time; the lids close fore to aft, the horns lie down.
{
  const s = createLife(meta.life!);
  run(s, 6150, { speedShare: 0 });
  for (const step of [150, 150, 150, 600]) {
    run(s, step, { speedShare: 0 });
    cells.push({ label: 'parking', art: pose(s) });
  }
  cells[cells.length - 1]!.label = 'parked';
}
const horns = sheet(cells, 7, 'MURMUR LISTENING HORNS. SCAN PULSE. CRUISE. NEAR MISS EACH SIDE. PARK. CANDIDATE');
writeFileSync(join(OUT, 'murmur-horns-1x.png'), horns.toPng());
writeFileSync(join(OUT, 'murmur-horns-4x.png'), scaled(horns, 4).toPng());
console.log(`wrote murmur-review-{1x,4x}.png and murmur-horns-{1x,4x}.png to ${OUT}`);
