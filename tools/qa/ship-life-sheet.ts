/**
 * node tools/qa/ship-life-sheet.ts [out-dir] [frames-dir | -] [ship,ship,...]   (requires a prior `npm run art:compile`)
 *
 * Ship life evidence (M7-SHIP-LIFE, v2 M7-SHIP-LIFE-V2), offline from the compiled atlas: public/assets/registry.json
 * and life.png are read as the game reads them, and each ship is flown through fixed scripts by the same pure rules the
 * game runs (src/render/ship-life.ts: stepLife, composeLife, forEachPuff). Writes to
 * docs/testing/evidence/m7-ship-life-v2/ (or `out-dir`):
 * - `<ship>-strip-1x.png` and `<ship>-strip-4x.png`: every motion of the vocabulary (docs/design/ship-life/
 *   motion-vocabulary.md) on four labelled rows: continuous responses (with M7-SHIP-LIFE-03's target lock and
 *   boarding link), modes, reflexes and thruster puffs;
 * - `<ship>-moves.txt`: each moment's pixel moves per part, and checks: the rest frame is the atlas sprite exactly,
 *   every frame is palette-only with hard alpha, under Reduce motion the modes reach the same pose without passing it,
 *   reflexes stay within a pixel and the puffs still fire; and cracks (M7-SHIP-LIFE-04): hull pixels that were inside
 *   the hull at rest and open in a moment or a tour frame with hull on both sides (a tear between parts; a gap that
 *   opens between two separate floating pieces also counts, so read the strip before calling one a fault);
 * - with `frames-dir`: a numbered PNG per frame of the tour (rest, cruise, combat, mining, scan, dock, warp; 30 fps,
 *   3x, labelled, with puffs; the fight locked on, then a boarding link) for tools/qa/ship-life-gif.py;
 * - with more than one ship: `contact-sheet-1x.png`, every ship's moments at game size, one row per ship.
 * `-` skips the tour frames; the ship list (short names) picks ships, all of them by default (M7-SHIP-LIFE-02).
 * The pixels are the sprite's own colours (the game also lights them by the sector's star); puffs use the player's
 * magic fire ramp, as in the game. Read-only.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { AssetRegistry, RegistrySprite } from '../../src/render/asset-registry.ts';
import { MAGIC_FIRE } from '../../src/render/magic-palette.ts';
import { composeLife, createLife, forEachPuff, LIFE, lifeMode, lifeOwners, lifePaint, stepLife, VENT_DIR, type LifeCues, type LifeInput, type LifeLayer, type LifeState } from '../../src/render/ship-life.ts';
import { Palette } from '../art/lib/palette.ts';
import { drawText } from '../art/lib/pixel-font.ts';
import { Raster, type Rgba } from '../art/lib/raster.ts';

const ROOT = resolve(import.meta.dirname, '../..');
const ASSETS = join(ROOT, 'public/assets');
const OUT = resolve(process.argv[2] ?? join(ROOT, 'docs/testing/evidence/m7-ship-life-v2'));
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
  // M7-SHIP-LIFE-03: the four medium hulls, written with the v2 vocabulary from the start.
  ['mole', 'hull.union.mole'],
  ['sifter', 'hull.ragline.sifter'],
  ['shade', 'hull.ragline.shade'],
  ['tern', 'hull.helix.tern'],
  // M7-SHIP-LIFE-04: the ten heavy hulls, the two that hostiles fly first (the Breaker, the Helix shield frigate).
  ['chimera', 'hull.ragline.chimera'],
  ['bastion', 'hull.helix.bastion'],
  ['dredger', 'hull.union.dredger'],
  ['atlas', 'hull.klykk.atlas'],
  ['specter', 'hull.helix.specter'],
  ['hammerhead', 'hull.union.hammerhead'],
  ['hearth', 'hull.glubbi.hearth'],
  ['nomad', 'hull.vela.nomad'],
  ['reliquary', 'hull.meridian.reliquary'],
  ['titan', 'hull.union.titan'],
  // M7-SHIP-LIFE-05: the six capital hulls, the one hostiles fly first (the Crownbreaker's Leviathan), then by price.
  ['leviathan', 'hull.helix.leviathan'],
  ['forge-ark', 'hull.union.forge-ark'],
  ['mothership', 'hull.tessel.mothership'],
  ['worldbreaker', 'hull.union.worldbreaker'],
  ['dominion', 'hull.helix.dominion'],
  ['meridian-one', 'hull.meridian.meridian-one'],
  // M7-ROSTER-02-BELL: the Quor resonance miner, written in the v2 vocabulary from the start.
  ['bell', 'hull.quor.bell'],
  // M7-ROSTER-02: the first new roster hull, the Morrow scout (its listening horns).
  ['murmur', 'hull.morrow.murmur'],
  // M7-ROSTER-02-VOW: the Klykk escort (it steers with its engine arms).
  ['vow', 'hull.klykk.vow'],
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
/** Puff tones as the game draws them for the player (src/render/ship-fx-layer.ts: the magic fire's light, mid, dark). */
const rgba = (hex: string): Rgba => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 255];
const PUFF_TONES: readonly Rgba[] = [rgba(MAGIC_FIRE.ours[3]), rgba(MAGIC_FIRE.ours[2]), rgba(MAGIC_FIRE.ours[1])];
/** Room round the padded pose for the puffs. */
const MARGIN = 4;
const NC = 5;
const DT = 1000 / 60;

function crop(atlas: Raster, f: { x: number; y: number; w: number; h: number }): Uint8Array {
  const out = new Uint8Array(f.w * f.h * 4);
  for (let y = 0; y < f.h; y++) out.set(atlas.data.subarray(((f.y + y) * atlas.width + f.x) * 4, ((f.y + y) * atlas.width + f.x + f.w) * 4), y * f.w * 4);
  return out;
}

function layersOf(meta: RegistrySprite): LifeLayer[] {
  return meta.life!.parts.map((part) => ({ part, colour: crop(lifeAtlas, lifeFrames[part.frame]!.frame), light: crop(lightAtlas, lifeFrames[part.frame]!.frame) }));
}

/** One beat of flight: held inputs, and events on its first frame. */
interface Beat {
  throttle?: number;
  braking?: boolean;
  /** Turn rate (rad/s, + clockwise) and forward acceleration (units/s²) this beat. */
  turn?: number;
  accel?: number;
  /** Sideways acceleration (units/s², + right) this beat. */
  slide?: number;
  stage?: 0 | 1 | 2;
  dock?: number;
  /** Events on the first frame. */
  hit?: boolean;
  shot?: boolean;
  boost?: boolean;
  events?: LifeCues;
}

/** A flight: (ms, beat) spans at 60 fps, with held cues (`cues`: heat, cargo, Arcshell, mode wishes). */
class Flight {
  readonly life: LifeState;
  heading = 0;
  speed = 0;
  side = 0;
  reduced = false;
  cues: LifeCues = {};
  top = 150;
  constructor(meta: RegistrySprite) {
    this.life = createLife(meta.life!);
  }
  fly(ms: number, beat: Beat, each?: () => void): void {
    for (let t = 0; t < ms - 1e-6; t += DT) {
      this.heading += ((beat.turn ?? 0) * DT) / 1000;
      this.speed = Math.max(0, this.speed + ((beat.accel ?? 0) * DT) / 1000);
      this.side += ((beat.slide ?? 0) * DT) / 1000;
      if (!beat.slide) this.side *= 0.9;
      const fx = Math.sin(this.heading);
      const fy = -Math.cos(this.heading);
      const first = t === 0;
      const input: LifeInput = {
        throttle: beat.throttle ?? 0,
        braking: beat.braking ?? false,
        vx: fx * this.speed - fy * this.side,
        vy: fy * this.speed + fx * this.side,
        heading: this.heading,
        dock: beat.dock ?? 0,
        stage: beat.stage ?? 0,
        dead: false,
        // A hit from the right of the ship (atan2, as the scene measures it).
        hitFrom: beat.hit && first ? this.heading : null,
        shotAt: beat.shot && first ? this.heading : null,
        boost: (beat.boost ?? false) && first,
        dtMs: DT,
        seed: 7,
        reducedMotion: this.reduced,
        speedShare: Math.min(1, this.speed / this.top),
        ...this.cues,
        ...(first ? beat.events : {}),
      };
      stepLife(this.life, input);
      each?.();
    }
  }
}

/** A frame: the pose shown and the puff pixels (sprite coordinates and tone). */
interface Snap {
  readonly shown: Int8Array;
  readonly puffs: readonly number[];
}

function snap(f: Flight): Snap {
  const puffs: number[] = [];
  forEachPuff(f.life, (vent, vx, vy, cells) => {
    const [ax, ay] = VENT_DIR[vent.dir];
    for (let k = 0; k < cells.length; k += 3) puffs.push(vx + ax * cells[k]! - ay * cells[k + 1]!, vy + ay * cells[k]! + ax * cells[k + 1]!, cells[k + 2]!);
  });
  return { shown: f.life.shown.slice(), puffs };
}

const weight = (s: Snap): number => s.shown.reduce((n, v) => n + Math.abs(v), 0);

/**
 * Cracks (M7-SHIP-LIFE-04): pixels inside the hull at rest (all four neighbours drawn) that a pose leaves open with hull
 * on both sides of them within 3 px along a row or a column: a part torn from its neighbour, not an outer edge pulled
 * in or sheared. Both rasters are the composed pose without puffs, the same size.
 */
function cracksOf(rest: Raster, pose: Raster): number {
  const w = rest.width;
  const h = rest.height;
  const on = (r: Raster, x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && r.data[(y * w + x) * 4 + 3]! > 0;
  const reach = 3;
  let n = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!on(rest, x, y) || on(pose, x, y)) continue;
      if (!on(rest, x - 1, y) || !on(rest, x + 1, y) || !on(rest, x, y - 1) || !on(rest, x, y + 1)) continue;
      const both = (dx: number, dy: number): boolean => {
        let a = false;
        let b = false;
        for (let k = 1; k <= reach; k++) {
          a ||= on(pose, x - dx * k, y - dy * k);
          b ||= on(pose, x + dx * k, y + dy * k);
        }
        return a && b;
      };
      if (both(1, 0) || both(0, 1)) n++;
    }
  }
  return n;
}

/** Fly a span and keep its biggest pose (`peak`), its most puff pixels (`puff`), or its last frame. */
function keep(f: Flight, ms: number, beat: Beat, pick: 'peak' | 'puff' | 'end'): Snap {
  let best: Snap | null = null;
  let score = -1;
  f.fly(ms, beat, () => {
    const s = snap(f);
    const n = pick === 'peak' ? weight(s) : pick === 'puff' ? s.puffs.length * 100 + weight(s) : 0;
    if (pick === 'end' || n > score) [best, score] = [s, n];
  });
  return best ?? snap(f);
}

/** A moment: its frame, or null when this ship has nothing to show for it (no part answers; logged, not drawn). */
type Moment = { readonly name: string; readonly stage?: 2; readonly run: (f: Flight) => Snap | null };

/** Into a mode: the wish held until settled (twice its shift), then two frames of its pulse (if it has one). */
const modeMoment = (name: string, cues: LifeCues, beat: Beat = {}): Moment[] => [
  {
    name,
    run: (f) => {
      f.cues = cues;
      f.fly(LIFE.modeDwellMs + f.life.feel.modeMs * 2 + 200, beat);
      return snap(f);
    },
  },
  {
    name: `${name} pulse`,
    run: (f) => {
      f.cues = cues;
      f.fly(LIFE.modeDwellMs + f.life.feel.modeMs * 2 + 200, beat);
      const settled = snap(f).shown.join();
      let other: Snap | null = null;
      f.fly(2400, beat, () => {
        const s = snap(f);
        if (other === null && s.shown.join() !== settled) other = s;
      });
      // No pulse in this mode on this ship: nothing more to show.
      return other;
    },
  },
];

const ROWS: readonly { readonly title: string; readonly moments: readonly Moment[] }[] = [
  {
    title: 'continuous',
    moments: [
      { name: 'rest', run: (f) => snap(f) },
      { name: 'accelerating', run: (f) => (f.fly(420, { throttle: 1, accel: 150 }), snap(f)) },
      { name: 'braking', run: (f) => (f.fly(900, { throttle: 1, accel: 60 }), f.fly(320, { braking: true, accel: -200 }), snap(f)) },
      { name: 'turn left', run: (f) => (f.fly(520, { turn: -2.4 }), snap(f)) },
      { name: 'turn right', run: (f) => (f.fly(520, { turn: 2.4 }), snap(f)) },
      { name: 'vectoring', run: (f) => (f.fly(520, { turn: 2.4, throttle: 1 }), snap(f)) },
      { name: 'strafe right', run: (f) => keep(f, 400, { events: { strafeKick: 1 } }, 'peak') },
      { name: 'heat 70', run: (f) => ((f.cues = { heat: 0.7 }), f.fly(900, {}), snap(f)) },
      { name: 'heat shimmer', run: (f) => ((f.cues = { heat: 0.95 }), f.fly(900, {}), keep(f, 200, {}, 'peak')) },
      { name: 'hold full', run: (f) => ((f.cues = { cargo: 1 }), f.fly(1500, {}), snap(f)) },
      { name: 'arcshell refill', run: (f) => ((f.cues = { wardCharging: true }), f.fly(900, {}), snap(f)) },
      // M7-SHIP-LIFE-03: a hostile locked as the target, and a boarding link running.
      { name: 'target lock', run: (f) => ((f.cues = { locked: true }), f.fly(900, {}), snap(f)) },
      { name: 'boarding', run: (f) => ((f.cues = { boarding: true }), f.fly(900, {}), keep(f, 600, {}, 'peak')) },
      { name: 'damaged', stage: 2, run: (f) => (f.fly(1500, { stage: 2 }), snap(f)) },
    ],
  },
  {
    title: 'modes',
    moments: [
      ...modeMoment('cruise', {}, { throttle: 1 }).map((m) => ({ ...m, run: (f: Flight): Snap | null => ((f.speed = 140), m.run(f)) })),
      {
        name: 'combat settle',
        run: (f) => {
          // The frame of the biggest swing past the mark while shifting in.
          f.cues = { combat: true };
          f.fly(LIFE.modeDwellMs, {});
          let best: Snap | null = null;
          let score = -1;
          const target = (() => {
            const g = new Flight(registry.sprites[shipNow]!);
            g.cues = { combat: true };
            g.fly(LIFE.modeDwellMs + g.life.feel.modeMs * 3, {});
            return g.life.shown.slice();
          })();
          f.fly(f.life.feel.modeMs * 1.2, {}, () => {
            const s = snap(f);
            const past = s.shown.reduce((n, v, i) => n + Math.abs(v - target[i]!), 0);
            if (past > score && s.shown.some((v, i) => Math.abs(v) > Math.abs(target[i]!))) [best, score] = [s, past];
          });
          return best ?? snap(f);
        },
      },
      ...modeMoment('combat', { combat: true }),
      ...modeMoment('mining', { mining: true }),
      ...modeMoment('scan', { scanning: true }),
      ...modeMoment('dock', {}, { dock: 1 }),
      { name: 'warp', run: (f) => keep(f, 120, { events: { fold: true } }, 'end') },
      { name: 'warp unfolding', run: (f) => (f.fly(LIFE.foldHoldMs + 60, { events: { fold: true } }), keep(f, f.life.feel.modeMs * 0.5, {}, 'end')) },
      ...modeMoment('park', {}).map((m) => ({ ...m, run: (f: Flight): Snap | null => (f.fly(LIFE.parkAfterMs, {}), m.run(f)) })),
    ],
  },
  {
    title: 'reflexes',
    moments: [
      // M7-SHIP-LIFE-POLISH: 700 ms, not 300: a part lagging up to the 400 ms cap (the Chimera's reel) answers late.
      { name: 'recoil', run: (f) => keep(f, 700, { shot: true }, 'peak') },
      { name: 'missile', run: (f) => keep(f, 700, { events: { launch: true } }, 'peak') },
      { name: 'hit', run: (f) => keep(f, 300, { hit: true }, 'peak') },
      { name: 'near miss', run: (f) => keep(f, 300, { events: { flinchFrom: f.heading } }, 'peak') },
      { name: 'rock shudder', run: (f) => keep(f, 160, { events: { bumpFrom: f.heading - Math.PI / 2, bumpPower: 1 } }, 'peak') },
      { name: 'cast', run: (f) => keep(f, 700, { events: { cast: true } }, 'peak') },
      { name: 'dodge right', run: (f) => keep(f, 250, { events: { dodge: 1 } }, 'peak') },
      { name: 'boost', run: (f) => keep(f, 300, { boost: true }, 'peak') },
      // M7-ROSTER-02-BELL: a Quor bell struck nearby (only parts with a `bell` move answer).
      { name: 'bell struck', run: (f) => keep(f, 500, { events: { bell: true } }, 'peak') },
      { name: 'shell breaks', run: (f) => ((f.cues = { wardCharging: true }), f.fly(900, {}), (f.cues = {}), keep(f, 300, { events: { wardBroke: true } }, 'peak')) },
    ],
  },
  {
    title: 'puffs',
    moments: [
      { name: 'strafe puffs', run: (f) => keep(f, 160, { events: { strafeKick: 1 } }, 'puff') },
      { name: 'turn start', run: (f) => keep(f, 260, { turn: 3.2 }, 'puff') },
      { name: 'retro', run: (f) => (f.fly(900, { throttle: 1, accel: 160 }), keep(f, 200, { braking: true, accel: -200 }, 'puff')) },
      { name: 'venting', run: (f) => keep(f, 100, { events: { heatRecovered: true } }, 'puff') },
      { name: 'ready click', run: (f) => keep(f, 100, { events: { strafeReady: true } }, 'puff') },
    ],
  },
];
let shipNow = '';

function compose(meta: RegistrySprite, layers: readonly LifeLayer[], s: Snap, variant: string | null): Raster {
  const life = meta.life!;
  const pad = life.pad;
  const w = meta.size[0] + pad * 2;
  const h = meta.size[1] + pad * 2;
  const colour = new Uint8Array(w * h * 4);
  const light = new Uint8Array(w * h * 4);
  const paint = variant && meta.damage ? lifePaint(meta.damage, variant) : null;
  composeLife(layers, meta.size, pad, s.shown, colour, light, paint, paint ? lifeOwners(layers, meta.size) : null);
  const pose = new Raster(w, h);
  pose.data.set(colour);
  const r = new Raster(w + MARGIN * 2, h + MARGIN * 2);
  r.blit(pose, MARGIN, MARGIN);
  for (let k = 0; k < s.puffs.length; k += 3) {
    const x = s.puffs[k]! + pad + MARGIN;
    const y = s.puffs[k + 1]! + pad + MARGIN;
    if (x >= 0 && y >= 0 && x < r.width && y < r.height) r.set(x, y, PUFF_TONES[s.puffs[k + 2]!]!);
  }
  return r;
}

function onBackdrop(r: Raster, scale: number): Raster {
  const out = new Raster(r.width * scale, r.height * scale);
  out.fill(BACKDROP);
  const big = scale === 1 ? r : r.scaled(scale);
  for (let i = 0; i < big.data.length; i += 4) if (big.data[i + 3] !== 0) out.data.set(big.data.subarray(i, i + 4), i);
  return out;
}

const movesOf = (meta: RegistrySprite, shown: Int8Array): string => {
  const moved = meta
    .life!.parts.map((p, i) => ({ p, v: [...shown.subarray(i * NC, i * NC + NC)] }))
    .filter((x) => x.v.some((n) => n !== 0))
    .map(({ p, v }) => `${p.id} ${['dx', 'dy', 'lean', 'sweep', 'flare'].map((k, j) => (v[j] ? `${k}${v[j]! > 0 ? '+' : ''}${v[j]}` : '')).filter(Boolean).join(' ')}`);
  return moved.length === 0 ? 'rest' : moved.join('; ');
};

/**
 * Tearing at 1x (M7-SHIP-LIFE-03): the pose (no puffs) against the rest pose. A piece that comes away (more
 * 8-connected pieces of opaque pixels than at rest), or a hole (a pixel opaque at rest, transparent now, with opaque
 * pixels on three or four sides). Returns a line to log, or null when whole.
 */
function tears(pose: Raster, rest: Raster): string | null {
  const pieces = (r: Raster): number => {
    const seen = new Uint8Array(r.width * r.height);
    let n = 0;
    for (let i = 0; i < seen.length; i++) {
      if (seen[i] || r.data[i * 4 + 3] === 0) continue;
      n++;
      const stack = [i];
      seen[i] = 1;
      while (stack.length > 0) {
        const j = stack.pop()!;
        const x = j % r.width;
        const y = Math.floor(j / r.width);
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= r.width || ny >= r.height) continue;
            const k = ny * r.width + nx;
            if (!seen[k] && r.data[k * 4 + 3] !== 0) {
              seen[k] = 1;
              stack.push(k);
            }
          }
      }
    }
    return n;
  };
  const a = (r: Raster, x: number, y: number): boolean => x >= 0 && y >= 0 && x < r.width && y < r.height && r.data[(y * r.width + x) * 4 + 3] !== 0;
  const holes: string[] = [];
  // M7-SHIP-LIFE-POLISH: a hole beside a notch the art already has (two or more open sides at rest) is that notch
  // moved along with its parts, not a tear; counted apart so the two can be told.
  let moved = 0;
  for (let y = 0; y < pose.height; y++)
    for (let x = 0; x < pose.width; x++) {
      if (a(pose, x, y) || !a(rest, x, y)) continue;
      if ([a(pose, x - 1, y), a(pose, x + 1, y), a(pose, x, y - 1), a(pose, x, y + 1)].filter(Boolean).length < 3) continue;
      holes.push(`${x},${y}`);
      if ([a(rest, x - 1, y), a(rest, x + 1, y), a(rest, x, y - 1), a(rest, x, y + 1)].filter(Boolean).length <= 2) moved++;
    }
  const now = pieces(pose);
  const was = pieces(rest);
  const out = [now > was ? `COMES AWAY: ${now} pieces (rest ${was})` : '', holes.length > 0 ? `HOLES: ${holes.length} (${holes.slice(0, 4).join(' ')})${moved ? ` [${moved} beside a notch the rest pose has]` : ''}` : ''].filter(Boolean);
  return out.length === 0 ? null : out.join('; ');
}

/** Reduce motion checks: each mode reaches its settled pose without passing it, reflexes stay within a pixel, puffs fire. */
function reduceChecks(meta: RegistrySprite): string[] {
  const out: string[] = [];
  const modes: [string, LifeCues, Beat][] = [
    ['combat', { combat: true }, {}],
    ['mining', { mining: true }, {}],
    ['scan', { scanning: true }, {}],
    ['dock', {}, { dock: 1 }],
  ];
  let overshoots = 0;
  let differs = 0;
  for (const [name, cues, beat] of modes) {
    const calm = new Flight(meta);
    calm.cues = cues;
    calm.fly(LIFE.modeDwellMs + calm.life.feel.modeMs * 2 + 200, beat);
    const still = new Flight(meta);
    still.reduced = true;
    still.cues = cues;
    let passed = 0;
    let lastShown = still.life.shown.slice();
    still.fly(LIFE.modeDwellMs + still.life.feel.modeMs * 2 + 200, beat, () => {
      // Without pulses the reduced pose may differ only by the pulse; check it never runs past 0..final on a component.
      lastShown = still.life.shown.slice();
    });
    const final = lastShown;
    const check = new Flight(meta);
    check.reduced = true;
    check.cues = cues;
    check.fly(LIFE.modeDwellMs + check.life.feel.modeMs * 2 + 200, beat, () => {
      check.life.shown.forEach((v, i) => {
        const f = final[i]!;
        if ((f >= 0 && (v < 0 || v > f)) || (f <= 0 && (v > 0 || v < f))) passed++;
      });
    });
    overshoots += passed;
    // The reduced mode pose is the full pose without its pulse: compare where the full one has no pulse on.
    if (final.join() !== calm.life.shown.join()) differs++;
    out.push(`reduce motion ${name}: ${movesOf(meta, final)}${passed ? ` (${passed} values ran past)` : ''}`);
  }
  out.push(`reduce motion modes: ${overshoots === 0 ? 'no swing past the mark' : `${overshoots} values ran past`}; ${4 - differs} of 4 modes equal the full-motion settled frame (the rest differ by a pulse)`);
  const r = new Flight(meta);
  r.reduced = true;
  let worst = 0;
  const events: Beat[] = [{ hit: true }, { shot: true }, { boost: true }, { events: { launch: true } }, { events: { cast: true } }, { events: { dodge: 1 } }, { events: { strafeKick: 1 } }, { events: { bumpFrom: 0, bumpPower: 1 } }];
  for (const b of events) r.fly(300, b, () => (worst = Math.max(worst, ...r.life.shown.map((v) => Math.abs(v)))));
  out.push(`reduce motion reflexes: at most ${worst} px`);
  let puffs = 0;
  const p = new Flight(meta);
  p.reduced = true;
  p.fly(200, { events: { strafeKick: 1 } }, () => (puffs = Math.max(puffs, snap(p).puffs.length)));
  out.push(`reduce motion puffs: ${puffs > 0 ? `kept (${puffs} pixels at most)` : 'none (no side vents)'}`);
  return out;
}

/** Each ship's 1x moments (every row, in order), for the contact sheet. */
const contact: { short: string; frames: Raster[] }[] = [];
for (const [short, id] of SHIPS) {
  shipNow = id;
  const meta = registry.sprites[id];
  if (!meta?.life) throw new Error(`${id} has no ship life in the registry`);
  const layers = layersOf(meta);
  const life = meta.life;
  const lines: string[] = [`${id}: ${life.parts.length} parts (${life.parts.map((p) => p.id).join(', ')}), pad ${life.pad} px, ${life.vents.length} vents, mode shift ${life.feel.modeMs} ms, settle ${life.feel.settle} px`];
  // Check: the rest pose is the atlas sprite, pixel for pixel.
  const restShown = new Int8Array(life.parts.length * NC);
  const restPose = compose(meta, layers, { shown: restShown, puffs: [] }, null);
  const sprite = crop(spriteAtlas, spriteFrames[id]!.frame);
  let diff = 0;
  const o = life.pad + MARGIN;
  for (let y = 0; y < meta.size[1]; y++) for (let x = 0; x < meta.size[0]; x++) for (let c = 0; c < 4; c++) if (restPose.data[((y + o) * restPose.width + x + o) * 4 + c] !== sprite[(y * meta.size[0] + x) * 4 + c]) diff++;
  lines.push(`rest pose vs atlas sprite: ${diff === 0 ? 'identical' : `${diff} channel values differ`}`);
  const rows: { title: string; frames: { name: string; r: Raster }[] }[] = [];
  let momentCracks = 0;
  for (const row of ROWS) {
    const frames: { name: string; r: Raster }[] = [];
    for (const m of row.moments) {
      const f = new Flight(meta);
      const s = m.run(f);
      if (s === null) continue;
      if (m.name !== 'rest' && s.puffs.length === 0 && s.shown.every((v) => v === 0)) {
        lines.push(`${row.title} / ${m.name}: no part answers on this ship`);
        continue;
      }
      const r = compose(meta, layers, s, m.stage === 2 ? 's2' : null);
      frames.push({ name: m.name, r });
      const cracks = cracksOf(restPose, compose(meta, layers, { shown: s.shown, puffs: [] }, null));
      momentCracks += cracks;
      lines.push(`${row.title} / ${m.name}: ${movesOf(meta, s.shown)}${s.puffs.length ? `; puffs ${s.puffs.length / 3} px` : ''}${lifeMode(f.life) ? ` [mode ${lifeMode(f.life)}]` : ''}${cracks ? ` CRACKS ${cracks}` : ''}`);
      for (const c of r.colours()) if (!allowed.has(c)) lines.push(`  NOT PALETTE: ${c}`);
      if (r.hasPartialAlpha()) lines.push('  PARTIAL ALPHA');
      // M7-SHIP-LIFE-03, the 1x check for tearing: no piece comes away from the hull, no hole opens in it.
      const torn = tears(compose(meta, layers, { shown: s.shown, puffs: [] }, null), restPose);
      if (torn) lines.push(`  ${torn}`);
    }
    rows.push({ title: row.title, frames });
  }
  lines.push(...reduceChecks(meta));
  contact.push({ short, frames: rows.flatMap((row) => row.frames.map((f) => f.r)) });

  for (const scale of [1, 4]) {
    const gap = scale === 1 ? 3 : 10;
    const label = scale === 1 ? 0 : 12;
    const title = 10;
    const cw = rows[0]!.frames[0]!.r.width * scale;
    const ch = rows[0]!.frames[0]!.r.height * scale;
    const cols = Math.max(...rows.map((r) => r.frames.length));
    const rowH = title + ch + label + gap;
    const strip = new Raster(gap + cols * (cw + gap), gap + rows.length * rowH);
    strip.fill(PANEL);
    rows.forEach((row, ri) => {
      const top = gap + ri * rowH;
      drawText(strip, row.title.toUpperCase(), gap, top + 1, LABEL);
      row.frames.forEach((fr, k) => {
        const x = gap + k * (cw + gap);
        strip.blit(onBackdrop(fr.r, scale), x, top + title);
        if (label) drawText(strip, fr.name.toUpperCase(), x, top + title + ch + 3, LABEL);
      });
    });
    writeFileSync(join(OUT, `${short}-strip-${scale}x.png`), strip.toPng());
  }

  {
    // The tour: rest, up to cruise, a fight (shots, a strafe, a dodge, a turn), braking into mining, a scan, docking, a Fold.
    // Always flown for the crack check (M7-SHIP-LIFE-04: every frame, springs and settles included); frames written with `frames-dir`.
    const dir = FRAMES ? join(FRAMES, short) : null;
    if (dir) mkdirSync(dir, { recursive: true });
    const f = new Flight(meta);
    let n = 0;
    let tick = 0;
    let caption = 'rest';
    let tourCracks = 0;
    let crackFrames = 0;
    const grab = (): void => {
      // 30 fps: every other 60 Hz step.
      if (tick++ % 2 !== 0) return;
      const s = snap(f);
      const cracks = cracksOf(restPose, compose(meta, layers, { shown: s.shown, puffs: [] }, null));
      tourCracks = Math.max(tourCracks, cracks);
      if (cracks) crackFrames++;
      if (!dir) return;
      const frame = onBackdrop(compose(meta, layers, s, null), 3);
      drawText(frame, `${caption}${lifeMode(f.life) ? ` / ${lifeMode(f.life)}` : ''}`.toUpperCase(), 3, 3, LABEL);
      writeFileSync(join(dir, `f${String(n++).padStart(4, '0')}.png`), frame.toPng());
    };
    const at = (c: string): void => void (caption = c);
    f.fly(800, {}, grab);
    at('cruise');
    f.fly(2200, { throttle: 1, accel: 80 }, grab);
    f.fly(600, { throttle: 0.8 }, grab);
    at('combat');
    f.cues = { combat: true, locked: true };
    f.fly(500, { braking: true, accel: -150 }, grab);
    for (let k = 0; k < 3; k++) f.fly(300, { shot: true, throttle: 0.4 }, grab);
    at('combat: strafe');
    f.fly(500, { events: { strafeKick: 1 }, slide: 200 }, grab);
    at('combat: dodge');
    f.fly(400, { events: { dodge: -1 } }, grab);
    at('combat: turn');
    f.fly(500, { turn: -2.6, throttle: 0.6 }, grab);
    f.fly(400, {}, grab);
    // M7-SHIP-LIFE-03: a boarding link from this ship (the Jackal's claw), still locked on.
    at('combat: boarding');
    f.cues = { combat: true, locked: true, boarding: true };
    f.fly(1400, {}, grab);
    at('mining');
    f.cues = { mining: true };
    f.fly(2400, {}, grab);
    at('scan');
    f.cues = { scanning: true };
    f.fly(2400, {}, grab);
    at('dock');
    f.cues = {};
    f.speed = 0;
    f.fly(2200, { dock: 1 }, grab);
    f.fly(600, {}, grab);
    at('warp (fold)');
    f.fly(1600, { events: { fold: true } }, grab);
    at('rest');
    f.fly(800, {}, grab);
    lines.push(`cracks (hull pixels opened with hull on both sides): moments ${momentCracks}, tour ${crackFrames === 0 ? 'none' : `${crackFrames} frames, at most ${tourCracks} px`}`);
  }
  writeFileSync(join(OUT, `${short}-moves.txt`), lines.join('\n') + '\n');
  console.log(lines.join('\n'));
}

if (contact.length > 1) {
  // The contact sheet: one row per ship at game size, its name on the left, its moments in strip order.
  const gap = 4;
  const label = 4 * Math.max(...contact.map((c) => c.short.length)) + gap;
  const cell = Math.max(...contact.flatMap((c) => c.frames.map((f) => f.width)));
  const rows = contact.map((c) => Math.max(...c.frames.map((f) => f.height)));
  const sheet = new Raster(gap + label + Math.max(...contact.map((c) => c.frames.length)) * (cell + gap), gap + rows.reduce((n, h) => n + h + gap, 0));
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
