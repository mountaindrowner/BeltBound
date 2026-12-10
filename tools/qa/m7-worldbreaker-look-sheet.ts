/**
 * node tools/qa/m7-worldbreaker-look-sheet.ts [out-dir] [frames-dir]
 *
 * M7-WORLDBREAKER-LOOK evidence, offline and read-only, from the art build (tools/art/lib/build.ts) as `art:compile`
 * makes it. Writes to docs/testing/evidence/m7-worldbreaker-look/ (or `out-dir`):
 * - `worldbreaker-old-resize-now-1x.png` and `-4x.png`: the Worldbreaker as drawn at 89c8b7c (the design the owner
 *   liked), at 59982c0 (the resize batch's redraw) and now, each cropped to its drawn pixels, nose up, bottoms aligned;
 * - `worldbreaker-jaws-1x.png` and `-3x.png`: the arms and the stasis field through the cradle rig and the ship life's
 *   rigged moves exactly as the flight scene does it (src/render/cradle-rig.ts stepCradleRig, cradleRigMoves,
 *   src/render/ship-life.ts setLifeRig, src/render/stasis-field.ts), the rock drawn from its own sprite at true size
 *   under the field and the hull: EMPTY; OPEN for a meteoroid, a rock and a boulder; HOLD each; the boulder BRAKE (settled
 *   forward) and TURN (lagging); HAND (docked: pins back, arms out, the field fading, the rock pushed out); AWAY (let
 *   go: drifting ahead, the arms back to rest). Each moment is the rig run on its inputs until it settles;
 * - `stasis-field-1x.png` and `-3x.png`: the held boulder's field over eight steps of its pulses and shimmer, then
 *   the same under Reduce motion (STILL), the fore half of the hull only;
 * - with `frames-dir`: numbered 3x frames of the field running (`<frames-dir>/stasis-field/`), for
 *   `python3 -I tools/qa/ship-life-gif.py <frames-dir> <out-dir>`;
 * - `sheet-log.txt`: sizes, and each moment's rig pose.
 * The old pictures come from `git show <rev>:art/recipes/hulls/worldbreaker.json` (read only). Whole-number scales only.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { RegistrySprite } from '../../src/render/asset-registry.ts';
import { CRADLE_RIG, cradleRigMoves, createCradleRig, stepCradleRig, type CradleRigInput, type CradleRigPose } from '../../src/render/cradle-rig.ts';
import { composeLife, createLife, setLifeRig, type LifeLayer } from '../../src/render/ship-life.ts';
import { stasisFieldPixels } from '../../src/render/stasis-field.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { ASTEROID_KINDS } from '../../src/domain/sector.ts';
import { buildArt } from '../art/lib/build.ts';
import { drawText } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';
import { rasterizeRecipe, spriteRecipeSchema } from '../art/lib/sprite-recipe.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-worldbreaker-look'));
const FRAMES = process.argv[3] ? resolve(process.argv[3]) : null;
mkdirSync(OUT, { recursive: true });

const BG: Rgba = [8, 13, 25, 255];
const INK: Rgba = [167, 187, 196, 255];
const GOLD: Rgba = [240, 196, 92, 255];
const ID = 'hull.union.worldbreaker';

const art = buildArt();
if (art.errors.length > 0) throw new Error(art.errors.slice(0, 5).join('\n'));
const content = bundledContent();
const report: string[] = [];

function crop(r: Raster): Raster {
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
  const out = new Raster(x1 - x0 + 1, y1 - y0 + 1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.set(x - x0, y - y0, r.get(x, y));
  return out;
}

function sheet(w: number, h: number): Raster {
  const r = new Raster(w, h);
  r.fill(BG);
  return r;
}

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

// 1. Old, resize, now.
{
  const file = 'art/recipes/hulls/worldbreaker.json';
  const at = (rev: string): Raster => crop(rasterizeRecipe(spriteRecipeSchema.parse(JSON.parse(execFileSync('git', ['show', `${rev}:${file}`], { cwd: ROOT, encoding: 'utf8' }))), art.palette));
  const pics: [string, Raster, Rgba][] = [
    ['OLD 89C8B7C', at('89c8b7c'), INK],
    ['RESIZE 59982C0', at('59982c0'), INK],
    ['NOW', crop(art.sprites.get(ID)!.raster), GOLD],
  ];
  const gap = 12;
  const tall = Math.max(...pics.map(([, r]) => r.height));
  const r = sheet(pics.reduce((w, [, p]) => w + p.width + gap, gap), tall + gap * 2 + 8);
  let x = gap;
  for (const [label, p, ink] of pics) {
    drawText(r, label, x, 3, ink);
    over(r, p, x, gap + 8 + tall - p.height);
    x += p.width + gap;
    report.push(`${label}: drawn ${p.width}x${p.height}`);
  }
  write('worldbreaker-old-resize-now', r, [1, 4]);
}

// 2. The arms and the field, through the rig.
const registry = art.json.get('registry.json') as { sprites: Record<string, RegistrySprite> };
const meta = registry.sprites[ID]!;
const layers: LifeLayer[] = meta.life!.parts.map((part) => {
  const f = art.life.frames.get(part.frame)!;
  return { part, colour: f.colour.data, light: f.light.data };
});
const pad = meta.life!.pad;
const W = meta.size[0] + pad * 2;
const H = meta.size[1] + pad * 2;
const [px, py] = meta.pivot;
const family = content.resources.get('resource.ferrite-ore')!.asteroidSprite;
const radius = (kind: string): number => ASTEROID_KINDS.find((k) => k.kind === kind)!.radius;
const IDLE: CradleRigInput = { held: null, jaws: { open: false, width: 0 }, docked: false, braking: 0, turnRate: 0, let: false, dtMs: 16, reducedMotion: false };

/** Run the rig through phases of inputs (each held for its ms) and return the last pose. */
function runRig(phases: readonly [Partial<CradleRigInput>, number][]): CradleRigPose {
  const s = createCradleRig();
  let pose = stepCradleRig(s, IDLE);
  for (const [input, ms] of phases) for (let t = 0; t < ms; t += 16) pose = stepCradleRig(s, { ...IDLE, ...input, let: input.let === true && t === 0 });
  return pose;
}
const openFor = (kind: string): Partial<CradleRigInput> => ({ jaws: { open: true, width: Math.ceil(radius(kind) * 2) + 2 } });
const holdFor = (kind: string): Partial<CradleRigInput> => ({ held: { radius: radius(kind) } });

interface Moment {
  readonly label: string;
  readonly pose: CradleRigPose;
  readonly kind: string | null;
  /** A rock drifting off ahead (px fore of where it sat). */
  readonly ahead?: number;
  readonly still?: boolean;
  readonly nowMs?: number;
}
const MOMENTS: readonly Moment[] = [
  { label: 'EMPTY', pose: runRig([[{}, 1000]]), kind: null },
  { label: 'OPEN S', pose: runRig([[openFor('small'), 1500]]), kind: null },
  { label: 'OPEN M', pose: runRig([[openFor('medium'), 1500]]), kind: null },
  { label: 'OPEN L', pose: runRig([[openFor('large'), 1500]]), kind: null },
  { label: 'HOLD S', pose: runRig([[openFor('small'), 1000], [holdFor('small'), 1500]]), kind: 'small' },
  { label: 'HOLD M', pose: runRig([[openFor('medium'), 1000], [holdFor('medium'), 1500]]), kind: 'medium' },
  { label: 'HOLD L', pose: runRig([[openFor('large'), 1000], [holdFor('large'), 1500]]), kind: 'large' },
  { label: 'BRAKE', pose: runRig([[holdFor('large'), 1500], [{ ...holdFor('large'), braking: 1 }, 1000]]), kind: 'large' },
  { label: 'TURN', pose: runRig([[holdFor('large'), 1500], [{ ...holdFor('large'), turnRate: 1 }, 1000]]), kind: 'large' },
  { label: 'HAND', pose: runRig([[holdFor('large'), 1500], [{ ...holdFor('large'), docked: true }, CRADLE_RIG.handMs / 2]]), kind: 'large' },
  { label: 'AWAY', pose: { ...runRig([[holdFor('large'), 1500], [{ ...holdFor('large'), docked: true }, CRADLE_RIG.handMs + 100], [{ docked: true, let: true }, 200]]), rock: { x: 0, y: -CRADLE_RIG.handPushPx } }, kind: 'large', ahead: 30 },
];

const field: number[] = [];
/** One framed moment: the rock under, the field, the hull over (the fore half only: the arms and the crusher). */
function frameOf(m: Moment, label: boolean): Raster {
  const life = createLife(meta.life!);
  for (const mv of cradleRigMoves(m.pose)) setLifeRig(life, mv.part, mv.dx, 0);
  const colour = new Uint8Array(W * H * 4);
  composeLife(layers, meta.size, pad, new Int8Array(layers.length * 5), colour, new Uint8Array(colour.length), null, null, life.rig);
  const bottom = Math.min(H, pad + py - 20);
  const top = label ? 10 : 2;
  const frame = sheet(W, bottom + top + 2);
  if (label) drawText(frame, m.label, 2, 2, m.label.startsWith('HOLD') ? GOLD : INK);
  const ox = pad + px;
  const oy = pad + py + top;
  if (m.kind !== null && m.pose.rock !== null) {
    const rock = art.sprites.get(`${family}.${m.kind}`)!;
    const cx = ox + CRADLE_RIG.rockAt[0] + m.pose.rock.x;
    const cy = oy + CRADLE_RIG.rockAt[1] + m.pose.rock.y - (m.ahead ?? 0);
    // Centred on the grip point, as the flight scene draws it (origin 0.5).
    over(frame, rock.raster, Math.round(cx - rock.raster.width / 2), Math.round(cy - rock.raster.height / 2));
    if (m.ahead === undefined) {
      const n = stasisFieldPixels(m.pose, radius(m.kind), m.nowMs ?? 360, m.still === true, field);
      for (let i = 0; i < n; i++) {
        const c = field[i * 3 + 2]!;
        const x = ox + field[i * 3]!;
        const y = oy + field[i * 3 + 1]!;
        if (frame.inBounds(x, y)) frame.set(x, y, [(c >> 16) & 255, (c >> 8) & 255, c & 255, 255]);
      }
    }
  }
  for (let y = 0; y < bottom; y++)
    for (let x = 0; x < W; x++) {
      const k = (y * W + x) * 4;
      if (colour[k + 3] !== 0) frame.set(x, y + top, [colour[k]!, colour[k + 1]!, colour[k + 2]!, 255]);
    }
  return frame;
}

function strip(moments: readonly Moment[], label: boolean): Raster {
  const frames = moments.map((m) => frameOf(m, label));
  const r = sheet((W + 4) * frames.length + 4, frames[0]!.height + 4);
  frames.forEach((f, i) => over(r, f, 4 + i * (W + 4), 2));
  return r;
}

write('worldbreaker-jaws', strip(MOMENTS, true), [1, 3]);
for (const m of MOMENTS) report.push(`${m.label}: jaw ${m.pose.jaw} pin ${m.pose.pin} field ${m.pose.field}${m.pose.rock ? ` rock ${m.pose.rock.x},${m.pose.rock.y}` : ''}${m.ahead ? ` drifting ${m.ahead} px ahead` : ''}`);

// 3. The field running, and still.
const hold = MOMENTS.find((m) => m.label === 'HOLD L')!;
const running: Moment[] = Array.from({ length: 8 }, (_, k) => ({ ...hold, label: `STEP ${k}`, nowMs: k * 120 }));
write('stasis-field', strip([...running, { ...hold, label: 'STILL', still: true, nowMs: 5000 }], true), [1, 3]);
report.push('stasis field: HOLD L over 8 steps of 120 ms, then STILL (Reduce motion)');
if (FRAMES) {
  const dir = join(FRAMES, 'stasis-field');
  mkdirSync(dir, { recursive: true });
  for (let k = 0; k < 60; k++) writeFileSync(join(dir, `${String(k).padStart(3, '0')}.png`), frameOf({ ...hold, label: '', nowMs: k * 33 }, false).scaled(3).toPng());
  report.push(`field frames: 60 at 33 ms in <frames-dir>/stasis-field`);
}

writeFileSync(join(OUT, 'sheet-log.txt'), report.join('\n') + '\n');
console.log(report.join('\n'));
