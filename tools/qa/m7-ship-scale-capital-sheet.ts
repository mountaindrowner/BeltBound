/**
 * node tools/qa/m7-ship-scale-capital-sheet.ts [out-dir] [old-rev]
 *
 * M7-SHIP-SCALE-CAPITAL evidence, offline and read-only, from the art build (tools/art/lib/build.ts) as `art:compile`
 * makes it. Writes to docs/testing/evidence/m7-ship-scale-capital/ (or `out-dir`):
 * - `<hull>-old-vs-new-1x.png` and `-4x.png`: the hull as drawn at `old-rev` (default 89c8b7c, before the redraw; for
 *   the Leviathan that is the pilot's picture) beside the hull now, each cropped to its drawn pixels, nose up;
 * - `lineup-1x.png` and `lineup-2x.png`: every flown hull at true scale, by class (S, M, H, C) and price, the six
 *   capitals of this ticket labelled in gold;
 * - `worldbreaker-jaws-1x.png` and `-3x.png`: the Worldbreaker's jaws (src/render/cradle-rig.ts, drawn through the
 *   ship life's rigged moves, src/render/ship-life.ts setLifeRig, and the held rock as its own sprite under the hull,
 *   as the flight scene draws them): empty; open for a meteoroid, a rock and a boulder; holding and locked on each;
 *   the boulder settled on braking and lagging in a turn; the hand-over at a dock; and drifting off once handed over.
 * The old pictures come from `git show <old-rev>:art/recipes/hulls/<file>.json` (read only). Whole-number scales only.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { RegistrySprite } from '../../src/render/asset-registry.ts';
import { CRADLE_RIG, cradleRigMoves, holdJaw, openJaw, type CradleRigPose } from '../../src/render/cradle-rig.ts';
import { composeLife, createLife, setLifeRig, type LifeLayer } from '../../src/render/ship-life.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { ASTEROID_KINDS } from '../../src/domain/sector.ts';
import { buildArt } from '../art/lib/build.ts';
import { drawText } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';
import { rasterizeRecipe, spriteRecipeSchema } from '../art/lib/sprite-recipe.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-ship-scale-capital'));
const REV = process.argv[3] ?? '89c8b7c';
if (!/^[0-9a-f]{7,40}$/.test(REV)) throw new Error(`old-rev must be a commit id, got ${REV}`);
mkdirSync(OUT, { recursive: true });

const BG: Rgba = [8, 13, 25, 255];
const INK: Rgba = [167, 187, 196, 255];
const GOLD: Rgba = [240, 196, 92, 255];
const CAPITALS: readonly [string, string][] = [
  ['leviathan', 'hull.helix.leviathan'],
  ['mothership', 'hull.tessel.mothership'],
  ['meridian-one', 'hull.meridian.meridian-one'],
  ['forge-ark', 'hull.union.forge-ark'],
  ['worldbreaker', 'hull.union.worldbreaker'],
  ['dominion', 'hull.helix.dominion'],
];

const art = buildArt();
if (art.errors.length > 0) throw new Error(art.errors.slice(0, 5).join('\n'));
const content = bundledContent();

/** The opaque bounds of a raster: [x0, y0, x1, y1] inclusive. */
function bounds(r: Raster): [number, number, number, number] {
  let x0 = r.width;
  let y0 = r.height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < r.height; y++)
    for (let x = 0; x < r.width; x++)
      if (r.alpha(x, y) !== 0) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  return [x0, y0, x1, y1];
}

function crop(r: Raster): Raster {
  const [x0, y0, x1, y1] = bounds(r);
  const out = new Raster(x1 - x0 + 1, y1 - y0 + 1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.set(x - x0, y - y0, r.get(x, y));
  return out;
}

function sheet(w: number, h: number): Raster {
  const r = new Raster(w, h);
  r.fill(BG);
  return r;
}

/** Copy the opaque pixels of `src` onto `dst` at (dx, dy). */
function over(dst: Raster, src: Raster, dx: number, dy: number): void {
  for (let y = 0; y < src.height; y++)
    for (let x = 0; x < src.width; x++) {
      if (src.alpha(x, y) === 0) continue;
      if (dst.inBounds(dx + x, dy + y)) dst.set(dx + x, dy + y, src.get(x, y));
    }
}

function write(name: string, r: Raster, scales: readonly number[]): void {
  for (const k of scales) writeFileSync(join(OUT, `${name}-${k}x.png`), (k === 1 ? r : r.scaled(k)).toPng());
}

// 1. Old beside new.
const report: string[] = [];
for (const [name, id] of CAPITALS) {
  const file = `art/recipes/hulls/${name}.json`;
  const old = spriteRecipeSchema.parse(JSON.parse(execFileSync('git', ['show', `${REV}:${file}`], { cwd: ROOT, encoding: 'utf8' })));
  const a = crop(rasterizeRecipe(old, art.palette));
  const b = crop(art.sprites.get(id)!.raster);
  const gap = 12;
  const r = sheet(a.width + b.width + gap * 3, Math.max(a.height, b.height) + gap * 2 + 8);
  drawText(r, 'OLD', gap, 3, INK);
  drawText(r, 'NEW', gap * 2 + a.width, 3, GOLD);
  over(r, a, gap, gap + 8 + (Math.max(a.height, b.height) - a.height));
  over(r, b, gap * 2 + a.width, gap + 8 + (Math.max(a.height, b.height) - b.height));
  write(`${name}-old-vs-new`, r, [1, 4]);
  report.push(`${id}: drawn ${a.width}x${a.height} -> ${b.width}x${b.height}`);
}

// 2. Every flown hull at true scale, by class and price.
const ORDER = ['S', 'M', 'H', 'C'] as const;
const hulls = [...content.hulls.values()].filter((h) => art.sprites.has(h.sprite)).sort((p, q) => ORDER.indexOf(p.class as (typeof ORDER)[number]) - ORDER.indexOf(q.class as (typeof ORDER)[number]) || p.price - q.price);
const rows = ORDER.map((c) => hulls.filter((h) => h.class === c).map((h) => ({ id: h.id, r: crop(art.sprites.get(h.sprite)!.raster) })));
const gap = 8;
const lineW = Math.max(...rows.map((row) => row.reduce((w, s) => w + s.r.width + gap, gap)));
const rowH = rows.map((row) => Math.max(0, ...row.map((s) => s.r.height)) + 12);
const lineup = sheet(lineW + 16, rowH.reduce((a, b) => a + b + gap, gap));
let y = gap;
rows.forEach((row, i) => {
  drawText(lineup, ORDER[i]!, 2, y, INK);
  let x = gap + 8;
  for (const s of row) {
    over(lineup, s.r, x, y + 10 + rowH[i]! - 12 - s.r.height);
    if (CAPITALS.some(([, id]) => id === s.id)) for (let k = 0; k < s.r.width; k++) lineup.set(x + k, y + 7, GOLD);
    x += s.r.width + gap;
  }
  y += rowH[i]! + gap;
});
write('lineup', lineup, [1, 2]);
report.push(`lineup: ${hulls.length} hulls`);

// 3. The Worldbreaker's jaws.
const registry = art.json.get('registry.json') as { sprites: Record<string, RegistrySprite> };
const meta = registry.sprites['hull.union.worldbreaker']!;
const layers: LifeLayer[] = meta.life!.parts.map((part) => {
  const f = art.life.frames.get(part.frame)!;
  return { part, colour: f.colour.data, light: f.light.data };
});
const pad = meta.life!.pad;
const W = meta.size[0] + pad * 2;
const H = meta.size[1] + pad * 2;
const family = content.resources.get('resource.ferrite-ore')!.asteroidSprite;
const radius = (kind: string): number => ASTEROID_KINDS.find((k) => k.kind === kind)!.radius;

interface Moment {
  readonly label: string;
  readonly pose: CradleRigPose;
  readonly kind: string | null;
  /** Extra rock offset (a rock drifting off ahead of the jaws). */
  readonly ahead?: number;
}
// The rig's own rules (M7-WORLDBREAKER-LOOK: the arms hold the rock in a field, they no longer bite it; that ticket's
// tools/qa/m7-worldbreaker-look-sheet.ts also draws the field).
const open = (kind: string): CradleRigPose => ({ jaw: openJaw(Math.ceil(radius(kind) * 2) + 2), pin: 0, field: 0, rock: null, let: false });
const locked = (kind: string, rock = { x: 0, y: 0 }): CradleRigPose => ({ jaw: holdJaw(radius(kind)), pin: CRADLE_RIG.pinTravel, field: CRADLE_RIG.fieldFull, rock, let: false });
const MOMENTS: readonly Moment[] = [
  { label: 'EMPTY', pose: { jaw: 0, pin: 0, field: 0, rock: null, let: false }, kind: null },
  { label: 'OPEN S', pose: open('small'), kind: null },
  { label: 'OPEN M', pose: open('medium'), kind: null },
  { label: 'OPEN L', pose: open('large'), kind: null },
  { label: 'HOLD S', pose: locked('small'), kind: 'small' },
  { label: 'HOLD M', pose: locked('medium'), kind: 'medium' },
  { label: 'HOLD L', pose: locked('large'), kind: 'large' },
  { label: 'BRAKE', pose: locked('large', { x: 0, y: -CRADLE_RIG.settleBigPx }), kind: 'large' },
  { label: 'TURN', pose: locked('large', { x: -CRADLE_RIG.lagPx, y: 0 }), kind: 'large' },
  { label: 'HAND', pose: { jaw: CRADLE_RIG.handOpenPx, pin: 0, field: 0, rock: { x: 0, y: -CRADLE_RIG.handPushPx }, let: false }, kind: 'large' },
  { label: 'AWAY', pose: { jaw: 0, pin: 0, field: 0, rock: { x: 0, y: -CRADLE_RIG.handPushPx }, let: true }, kind: 'large', ahead: 30 },
];
// Only the fore half of the hull matters here: the cradle and the crusher.
const top = 0;
const bottom = Math.min(H, pad + meta.pivot[1] - 20);
const cell = sheet(W, bottom - top + 12);
const jaws = sheet((W + 4) * MOMENTS.length + 4, cell.height + 4);
MOMENTS.forEach((m, i) => {
  const life = createLife(meta.life!);
  for (const mv of cradleRigMoves(m.pose)) setLifeRig(life, mv.part, mv.dx, 0);
  const colour = new Uint8Array(W * H * 4);
  composeLife(layers, meta.size, pad, new Int8Array(layers.length * 5), colour, new Uint8Array(colour.length), null, null, life.rig);
  const hull = new Raster(W, H);
  for (let k = 0; k < W * H; k++) if (colour[k * 4 + 3] !== 0) hull.set(k % W, Math.floor(k / W), [colour[k * 4]!, colour[k * 4 + 1]!, colour[k * 4 + 2]!, 255]);
  const frame = sheet(W, bottom - top + 12);
  drawText(frame, m.label, 2, 2, m.label.startsWith('HOLD') || m.label === 'EMPTY' ? GOLD : INK);
  if (m.kind !== null && m.pose.rock !== null) {
    const rock = art.sprites.get(`${family}.${m.kind}`)!;
    // Under the hull, centred on the grip line (the flight scene draws it with origin 0.5).
    const cx = pad + meta.pivot[0] + CRADLE_RIG.rockAt[0] + m.pose.rock.x;
    const cy = pad + meta.pivot[1] + CRADLE_RIG.rockAt[1] + m.pose.rock.y - (m.ahead ?? 0);
    over(frame, rock.raster, Math.round(cx - rock.raster.width / 2), Math.round(cy - rock.raster.height / 2) - top + 10);
  }
  for (let yy = top; yy < bottom; yy++) for (let xx = 0; xx < W; xx++) if (hull.alpha(xx, yy) !== 0) frame.set(xx, yy - top + 10, hull.get(xx, yy));
  over(jaws, frame, 4 + i * (W + 4), 2);
});
write('worldbreaker-jaws', jaws, [1, 3]);
report.push(`worldbreaker jaws: ${MOMENTS.map((m) => `${m.label} jaw ${m.pose.jaw} pin ${m.pose.pin}${m.pose.rock ? ` rock ${m.pose.rock.x},${m.pose.rock.y}` : ''}`).join('; ')}`);
writeFileSync(join(OUT, 'sheet-log.txt'), report.join('\n') + '\n');
console.log(report.join('\n'));
