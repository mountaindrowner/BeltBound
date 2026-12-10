/**
 * node tools/qa/ship-life-sheet.ts [out-dir] [frames-dir | -] [ship,ship,...]   (requires a prior `npm run art:compile`)
 *
 * Ship life evidence (M7-SHIP-LIFE), offline from the compiled atlas: public/assets/registry.json and life.png are
 * read as the game reads them, and each ship is flown through a fixed script by the same pure rules the game runs
 * (src/render/ship-life.ts: stepLife, composeLife). Writes to docs/testing/evidence/m7-ship-life/ (or `out-dir`):
 * - `<ship>-strip-1x.png` and `<ship>-strip-4x.png`: rest, accelerating, braking, turning left, turning right, a hull
 *   hit, the idle breath, and badly damaged (stage-2 scorch, the hanging part), side by side on the game backdrop;
 * - `<ship>-moves.txt`: each moment's pixel moves per part, and checks: the rest frame is the atlas sprite exactly,
 *   every frame is palette-only with hard alpha, Reduce motion holds the rest pose;
 * - with `frames-dir`: a numbered PNG per frame of the whole tour (30 fps, 3x) for tools/qa/ship-life-gif.py;
 * - with more than one ship: `contact-sheet-1x.png`, every ship's moments at game size, one row per ship.
 * `-` skips the tour frames; the ship list (short names) picks ships, all of them by default (M7-SHIP-LIFE-02).
 * The pixels are the sprite's own colours (the game also lights them by the sector's star). Read-only.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { AssetRegistry, RegistrySprite } from '../../src/render/asset-registry.ts';
import { composeLife, createLife, lifeOwners, lifePaint, stepLife, type LifeInput, type LifeLayer, type LifeState } from '../../src/render/ship-life.ts';
import { Palette } from '../art/lib/palette.ts';
import { drawText } from '../art/lib/pixel-font.ts';
import { Raster } from '../art/lib/raster.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const ASSETS = join(ROOT, 'public/assets');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-ship-life'));
const FRAMES = process.argv[3] && process.argv[3] !== '-' ? resolve(process.argv[3]) : null;
const PICK = process.argv[4] ? new Set(process.argv[4].split(',')) : null;
mkdirSync(OUT, { recursive: true });

const ALL_SHIPS: readonly [string, string][] = [
  ['kestrel', 'ship.kestrel.base'],
  ['needle', 'hull.vela.needle'],
  ['manta', 'hull.pelagi.manta'],
  ['taproot', 'hull.chantry.taproot'],
  // M7-SHIP-LIFE-02: the next eight flown hulls, small and medium first.
  ['burro', 'hull.union.burro'],
  ['gnat', 'hull.ragline.gnat'],
  ['pipit', 'hull.vela.pipit'],
  ['jackal', 'hull.ragline.jackal'],
  ['lantern', 'hull.vela.lantern'],
  ['mule', 'hull.union.mule'],
  ['wasp', 'hull.helix.wasp'],
  ['osprey', 'hull.tessel.osprey'],
];
const SHIPS = ALL_SHIPS.filter(([short]) => PICK === null || PICK.has(short));
if (SHIPS.length === 0) throw new Error(`no ship matches ${process.argv[4]}`);

const registry = JSON.parse(readFileSync(join(ASSETS, 'registry.json'), 'utf8')) as AssetRegistry;
const lifeAtlas = Raster.fromPng(readFileSync(join(ASSETS, registry.life!.image)));
const lifeFrames = (JSON.parse(readFileSync(join(ASSETS, registry.life!.data), 'utf8')) as { frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }> }).frames;
const lightAtlas = Raster.fromPng(readFileSync(join(ASSETS, registry.life!.light)));
const spriteAtlas = Raster.fromPng(readFileSync(join(ASSETS, registry.atlas.image)));
const spriteFrames = (JSON.parse(readFileSync(join(ASSETS, registry.atlas.data), 'utf8')) as { frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }> }).frames;
const palette = Palette.load(join(ROOT, 'art/style/palette.json'));
const allowed = palette.allColours();
const BACKDROP = palette.colour('space-navy', 0);
const PANEL = palette.colour('space-navy', 1);
const LABEL = palette.colour('steel', 3);

function crop(atlas: Raster, f: { x: number; y: number; w: number; h: number }): Uint8Array {
  const out = new Uint8Array(f.w * f.h * 4);
  for (let y = 0; y < f.h; y++) out.set(atlas.data.subarray(((f.y + y) * atlas.width + f.x) * 4, ((f.y + y) * atlas.width + f.x + f.w) * 4), y * f.w * 4);
  return out;
}

function layersOf(meta: RegistrySprite): LifeLayer[] {
  return meta.life!.parts.map((part) => ({ part, colour: crop(lifeAtlas, lifeFrames[part.frame]!.frame), light: crop(lightAtlas, lifeFrames[part.frame]!.frame) }));
}

/** One frame of input: what the scene would pass. */
interface Beat {
  throttle?: number;
  braking?: boolean;
  /** Turn rate (rad/s, + clockwise) and forward acceleration (units/s²) this beat. */
  turn?: number;
  accel?: number;
  hit?: boolean;
  stage?: 0 | 1 | 2;
  reduced?: boolean;
}

/** A flight: (ms, beat) spans run in order at 60 fps; returns the state after `ms` of the last span ends. */
class Flight {
  readonly life: LifeState;
  heading = 0;
  speed = 0;
  vx = 0;
  vy = 0;
  constructor(meta: RegistrySprite) {
    this.life = createLife(meta.life!);
  }
  fly(ms: number, beat: Beat, each?: () => void): void {
    const dt = 1000 / 60;
    for (let t = 0; t < ms - 1e-6; t += dt) {
      this.heading += ((beat.turn ?? 0) * dt) / 1000;
      this.speed = Math.max(0, this.speed + ((beat.accel ?? 0) * dt) / 1000);
      this.vx = Math.sin(this.heading) * this.speed;
      this.vy = -Math.cos(this.heading) * this.speed;
      const input: LifeInput = {
        throttle: beat.throttle ?? 0,
        braking: beat.braking ?? false,
        vx: this.vx,
        vy: this.vy,
        heading: this.heading,
        dock: 0,
        stage: beat.stage ?? 0,
        dead: false,
        // A hit from the right (east) on the first frame of the beat.
        hitFrom: beat.hit && t === 0 ? this.heading + Math.PI / 2 : null,
        shotAt: null,
        boost: false,
        dtMs: dt,
        seed: 7,
        reducedMotion: beat.reduced ?? false,
      };
      stepLife(this.life, input);
      each?.();
    }
  }
}

const MOMENTS: readonly { name: string; script: (f: Flight) => void; stage?: 2 }[] = [
  { name: 'rest', script: () => undefined },
  { name: 'accelerating', script: (f) => f.fly(420, { throttle: 1, accel: 150 }) },
  { name: 'braking', script: (f) => (f.fly(1600, { throttle: 1, accel: 60 }), f.fly(320, { braking: true, accel: -200 })) },
  { name: 'turning left', script: (f) => f.fly(520, { turn: -2.4 }) },
  { name: 'turning right', script: (f) => f.fly(520, { turn: 2.4 }) },
  {
    name: 'hit',
    script: (f) => {
      // A hit from the right: kept at the frame of the biggest jolt in its first 300 ms.
      let best = -1;
      let pose = new Int8Array(f.life.shown.length);
      f.fly(300, { hit: true }, () => {
        const n = f.life.shown.reduce((s, v) => s + Math.abs(v), 0);
        if (n > best) [best, pose] = [n, f.life.shown.slice()];
      });
      f.life.shown.set(pose);
    },
  },
  {
    name: 'idle breath',
    script: (f) => {
      // Quiet until the breath is fully in, then to the first frame it is out.
      f.fly(2600, {});
      for (let k = 0; k < 400 && f.life.shown.every((v) => v === 0); k++) f.fly(1000 / 60, {});
    },
  },
  { name: 'damaged', stage: 2, script: (f) => f.fly(1500, { stage: 2 }) },
];

function compose(meta: RegistrySprite, layers: readonly LifeLayer[], shown: Int8Array, variant: string | null): Raster {
  const life = meta.life!;
  const pad = life.pad;
  const w = meta.size[0] + pad * 2;
  const h = meta.size[1] + pad * 2;
  const colour = new Uint8Array(w * h * 4);
  const light = new Uint8Array(w * h * 4);
  const paint = variant && meta.damage ? lifePaint(meta.damage, variant) : null;
  composeLife(layers, meta.size, pad, shown, colour, light, paint, paint ? lifeOwners(layers, meta.size) : null);
  const r = new Raster(w, h);
  r.data.set(colour);
  return r;
}

function onBackdrop(r: Raster, scale: number): Raster {
  const out = new Raster(r.width * scale, r.height * scale);
  out.fill(BACKDROP);
  const big = scale === 1 ? r : r.scaled(scale);
  for (let i = 0; i < big.data.length; i += 4) if (big.data[i + 3] !== 0) out.data.set(big.data.subarray(i, i + 4), i);
  return out;
}

const NC = 5;
/** Each ship's 1x moments, for the contact sheet. */
const contact: { short: string; frames: Raster[] }[] = [];
for (const [short, id] of SHIPS) {
  const meta = registry.sprites[id];
  if (!meta?.life) throw new Error(`${id} has no ship life in the registry`);
  const layers = layersOf(meta);
  const lines: string[] = [`${id}: ${meta.life.parts.length} parts (${meta.life.parts.map((p) => p.id).join(', ')}), pad ${meta.life.pad} px`];
  // Check: the rest pose is the atlas sprite, pixel for pixel.
  const rest = compose(meta, layers, new Int8Array(meta.life.parts.length * NC), null);
  const sprite = crop(spriteAtlas, spriteFrames[id]!.frame);
  let diff = 0;
  for (let y = 0; y < meta.size[1]; y++)
    for (let x = 0; x < meta.size[0]; x++)
      for (let c = 0; c < 4; c++) if (rest.data[((y + meta.life.pad) * rest.width + x + meta.life.pad) * 4 + c] !== sprite[(y * meta.size[0] + x) * 4 + c]) diff++;
  lines.push(`rest pose vs atlas sprite: ${diff === 0 ? 'identical' : `${diff} channel values differ`}`);
  const frames: { name: string; r: Raster }[] = [];
  for (const m of MOMENTS) {
    const f = new Flight(meta);
    m.script(f);
    const r = compose(meta, layers, f.life.shown, m.stage === 2 ? 's2' : null);
    frames.push({ name: m.name, r });
    const moved = meta.life.parts
      .map((p, i) => ({ p, v: [...f.life.shown.subarray(i * NC, i * NC + NC)] }))
      .filter((x) => x.v.some((n) => n !== 0))
      .map(({ p, v }) => `${p.id} ${['dx', 'dy', 'lean', 'sweep', 'flare'].map((k, j) => (v[j] ? `${k}${v[j]! > 0 ? '+' : ''}${v[j]}` : '')).filter(Boolean).join(' ')}`);
    lines.push(`${m.name}: ${moved.length === 0 ? 'rest' : moved.join('; ')}`);
    for (const c of r.colours()) if (!allowed.has(c)) lines.push(`  NOT PALETTE: ${c}`);
    if (r.hasPartialAlpha()) lines.push('  PARTIAL ALPHA');
  }
  // Check: Reduce motion holds the rest pose through the same moves.
  const still = new Flight(meta);
  let moved = 0;
  still.fly(600, { throttle: 1, accel: 150, reduced: true }, () => (moved += still.life.shown.some((v) => v !== 0) ? 1 : 0));
  still.fly(600, { turn: 2.4, hit: true, reduced: true, stage: 2 }, () => (moved += still.life.shown.some((v) => v !== 0) ? 1 : 0));
  lines.push(`reduce motion: ${moved === 0 ? 'rest pose held on every frame' : `${moved} frames moved`}`);
  writeFileSync(join(OUT, `${short}-moves.txt`), lines.join('\n') + '\n');
  contact.push({ short, frames: frames.map((f) => f.r) });

  for (const scale of [1, 4]) {
    const gap = scale === 1 ? 4 : 12;
    const label = scale === 1 ? 0 : 12;
    const cw = frames[0]!.r.width * scale;
    const ch = frames[0]!.r.height * scale;
    const strip = new Raster(gap + frames.length * (cw + gap), gap + ch + label + gap);
    strip.fill(PANEL);
    frames.forEach((fr, k) => {
      const x = gap + k * (cw + gap);
      strip.blit(onBackdrop(fr.r, scale), x, gap);
      if (label) drawText(strip, fr.name.toUpperCase(), x, gap + ch + 3, LABEL);
    });
    writeFileSync(join(OUT, `${short}-strip-${scale}x.png`), strip.toPng());
  }
  console.log(lines.join('\n'));

  if (FRAMES) {
    // The tour for the GIF: quiet, thrust, coast, brake, turn left, turn right, a hit, quiet again.
    const dir = join(FRAMES, short);
    mkdirSync(dir, { recursive: true });
    const f = new Flight(meta);
    let n = 0;
    let tick = 0;
    const grab = (): void => {
      // 30 fps: every other 60 Hz step.
      if (tick++ % 2 !== 0) return;
      writeFileSync(join(dir, `f${String(n++).padStart(4, '0')}.png`), onBackdrop(compose(meta, layers, f.life.shown, null), 3).toPng());
    };
    f.fly(3200, {}, grab);
    f.fly(1200, { throttle: 1, accel: 150 }, grab);
    f.fly(500, { accel: 0 }, grab);
    f.fly(900, { braking: true, accel: -220 }, grab);
    f.fly(400, {}, grab);
    f.fly(900, { turn: -2.4 }, grab);
    f.fly(400, {}, grab);
    f.fly(900, { turn: 2.4 }, grab);
    f.fly(500, {}, grab);
    f.fly(700, { hit: true }, grab);
    f.fly(1800, {}, grab);
  }
}

if (contact.length > 1) {
  // The contact sheet: one row per ship at game size, its name on the left, the moments in MOMENTS order.
  const gap = 4;
  const label = 4 * Math.max(...contact.map((c) => c.short.length)) + gap;
  const cell = Math.max(...contact.flatMap((c) => c.frames.map((f) => f.width)));
  const rows = contact.map((c) => Math.max(...c.frames.map((f) => f.height)));
  const sheet = new Raster(gap + label + MOMENTS.length * (cell + gap), gap + rows.reduce((n, h) => n + h + gap, 0));
  sheet.fill(PANEL);
  let y = gap;
  contact.forEach((c, i) => {
    drawText(sheet, c.short.toUpperCase(), gap, y + Math.floor(rows[i]! / 2) - 2, LABEL);
    c.frames.forEach((f, k) => sheet.blit(onBackdrop(f, 1), gap + label + k * (cell + gap) + Math.floor((cell - f.width) / 2), y + Math.floor((rows[i]! - f.height) / 2)));
    y += rows[i]! + gap;
  });
  writeFileSync(join(OUT, 'contact-sheet-1x.png'), sheet.toPng());
  console.log(`contact sheet: ${contact.length} ships -> ${join(OUT, 'contact-sheet-1x.png')}`);
}
