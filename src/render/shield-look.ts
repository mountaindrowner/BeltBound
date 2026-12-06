/**
 * Shield looks, the pure half (M6-SHIELD-01; owner 2026-12-05: "the way that shields look, because right now they
 * don't look like much"). Presentation only: these functions read numbers the simulation already has (a shield's
 * share, a hit's size and direction) and never change game state.
 *
 * The language (masterplan §10.3 "shield ring segments"; visual direction "weight by screen time"):
 * - an energy shield is a bubble fitted round the hull (an ellipse from the sprite's size, turned with the ship),
 *   nearly invisible at rest: a glint that runs round its rim and a sparse crescent on the star's side, both sized by
 *   the charge;
 * - a hit lights a patch of the maker's lattice where it lands and a ripple runs along the rim, in stepped frames and
 *   palette ramps (ours a `magic-violet` honeycomb ward with a prism glint where it is struck; theirs `hazard-red`, or
 *   the Red Wake's and scavengers' magic ramps, in their maker's pattern);
 * - under 30% the bubble breaks into segments that drop out (and flicker) as the charge falls and knit back as it
 *   rises; at zero it shatters; from zero it knits round the hull;
 * - armour plating has no bubble: a hit it turns aside glints on the plate and sparks glance off.
 * The impure half (pools, timing, drawing into a pixel sink) is src/render/shield-fx.ts.
 */
import { MAGIC_GREEN, MAGIC_RED, MAGIC_VIOLET, PRISM } from './magic-palette.ts';

/** Ours (player and allies), theirs (hostiles), or a hostile faction's magic: Red Wake red, scavenger green (Magitech R1). */
export type ShieldSide = 'ours' | 'theirs' | 'red' | 'green';
/** The lattice a shield shows where it is struck: ours a honeycomb; theirs by maker. */
export type ShieldPattern = 'hex' | 'net' | 'slit' | 'arc';
export type ImpactSize = 'small' | 'medium' | 'large';

/**
 * Palette ramps, dark to light (art/style/palette.json). Since the Magitech retrofit R1 (docs/adr/0003-magitech-direction.md)
 * ours is a ward in `magic-violet` (its five lightest tones; `coolant-teal` before), the Red Wake's `magic-red` and
 * scavengers' `magic-green`; every other hostile keeps `hazard-red` (colour meaning map).
 */
export const SHIELD_RAMP: Readonly<Record<ShieldSide, readonly number[]>> = {
  ours: MAGIC_VIOLET.slice(1),
  theirs: [0x512636, 0x883a47, 0xc35454, 0xef8269, 0xffd6a8],
  red: [...MAGIC_RED],
  green: [...MAGIC_GREEN],
};
/** Ours glints with a prism pixel where a hit lands (magic-prism; never on enemy wards). */
export const WARD_GLINT: readonly number[] = PRISM;
/** Plating: `steel` for the plate's glint, `industrial-ochre` light tones for the sparks it throws. */
export const PLATE_RAMP: readonly number[] = [0x26313e, 0x47596b, 0x70889a, 0xa7bbc4, 0xd7e0de];
export const PLATE_SPARKS: readonly number[] = [0xe2ad58, 0xffe1a0];

/** Under this share of its maximum a shield breaks into segments. */
export const LOW_SHARE = 0.3;
/** One animation step (ms): every shield effect moves in whole steps, never smoothly. */
export const STEP_MS = 70;
/** At most one bright (top-tone) flash this often (ms) anywhere: three a second at most (visual direction, safety). */
export const FLASH_GAP_MS = 340;
/** How deep (px) inside the rim a struck patch shows its lattice. */
export const BAND_DEPTH = 8;
/** Rim pixels between the 1-px gaps that cut a low shield into segments, roughly. */
const SEGMENT_PX = 9;

/** A rim pixel, relative to the bubble's centre, with its angle from the centre (radians, screen axes, y down). */
export interface RimPixel {
  readonly x: number;
  readonly y: number;
  readonly a: number;
}

/** A pixel inside the rim, with how deep inside it is (px, 0 at the rim). */
export interface BandPixel {
  readonly x: number;
  readonly y: number;
  readonly depth: number;
}

export interface BubbleShape {
  readonly rx: number;
  readonly ry: number;
  /** The rim in angle order (a closed loop), so a distance along it is an index distance. */
  readonly rim: readonly RimPixel[];
  /** Pixels within BAND_DEPTH of the rim. */
  readonly band: readonly BandPixel[];
}

/** Bubble half-axes (across, along the hull) for a sprite `w` x `h` (facing north): its half-size plus a margin, kept round enough to read as a bubble. */
export function bubbleAxes(w: number, h: number, margin: number): { readonly rx: number; readonly ry: number } {
  let rx = Math.max(6, Math.ceil(w / 2) + margin);
  let ry = Math.max(6, Math.ceil(h / 2) + margin);
  // Never more than 1.5:1, so a long hull still wears a bubble, not a sleeve.
  if (ry > rx * 1.5) rx = Math.ceil(ry / 1.5);
  if (rx > ry * 1.5) ry = Math.ceil(rx / 1.5);
  return { rx, ry };
}

/** Headings are cached in this many steps (twice the hull's 32 visual headings). */
const ROT_STEPS = 64;
const shapes = new Map<string, BubbleShape>();

/**
 * The bubble's pixels: an ellipse of half-axes `rx` (across the hull) and `ry` (along it), turned clockwise by
 * `heading` (0 = north), rasterised on whole pixels. The rim is every inside pixel with an outside 4-neighbour, so it
 * is one clean pixel wide. Cached per size and heading step.
 */
export function bubbleShape(rx: number, ry: number, heading: number): BubbleShape {
  const step = ((Math.round((heading / (Math.PI * 2)) * ROT_STEPS) % ROT_STEPS) + ROT_STEPS) % ROT_STEPS;
  const key = `${rx},${ry},${step}`;
  const hit = shapes.get(key);
  if (hit) return hit;
  const rot = (step / ROT_STEPS) * Math.PI * 2;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  // Normalised radius: 1 on the ellipse (ship-local: x across, y along the hull).
  const norm = (x: number, y: number): number => {
    const lx = x * c + y * s;
    const ly = -x * s + y * c;
    return Math.hypot(lx / rx, ly / ry);
  };
  const reach = Math.max(rx, ry) + 1;
  const minor = Math.min(rx, ry);
  const rim: RimPixel[] = [];
  const band: BandPixel[] = [];
  for (let y = -reach; y <= reach; y++) {
    for (let x = -reach; x <= reach; x++) {
      const n = norm(x, y);
      if (n > 1) continue;
      const edge = norm(x + 1, y) > 1 || norm(x - 1, y) > 1 || norm(x, y + 1) > 1 || norm(x, y - 1) > 1;
      if (edge) rim.push({ x, y, a: Math.atan2(y, x) });
      const depth = (1 - n) * minor;
      if (depth < BAND_DEPTH) band.push({ x, y, depth: edge ? 0 : depth });
    }
  }
  rim.sort((p, q) => p.a - q.a || p.x - q.x || p.y - q.y);
  const shape: BubbleShape = { rx, ry, rim, band };
  if (shapes.size > 512) shapes.clear();
  shapes.set(key, shape);
  return shape;
}

/** The rim index nearest angle `a` (radians, screen axes). */
export function rimIndex(rim: readonly RimPixel[], a: number): number {
  if (rim.length === 0) return 0;
  const t = Math.atan2(Math.sin(a), Math.cos(a));
  let lo = 0;
  let hi = rim.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (rim[mid]!.a < t) lo = mid + 1;
    else hi = mid;
  }
  const prev = (lo - 1 + rim.length) % rim.length;
  const gap = (i: number): number => Math.abs(Math.atan2(Math.sin(rim[i]!.a - t), Math.cos(rim[i]!.a - t)));
  return gap(prev) < gap(lo) ? prev : lo;
}

/** Distance between two rim indices going the short way round a loop of `n`. */
export function loopDistance(i: number, j: number, n: number): number {
  const d = Math.abs(i - j) % n;
  return Math.min(d, n - d);
}

/** How many segments a low shield breaks into: about one per 9 rim pixels, 8 to 20. */
export function segmentCount(rimLength: number): number {
  return Math.max(8, Math.min(20, Math.round(rimLength / SEGMENT_PX)));
}

/**
 * Which of `n` segments a direction `a` (radians, screen axes) falls in on a hull facing `heading` (0 = north,
 * clockwise). Segments turn with the hull: segment 0 starts at the nose and they run clockwise. Also the segment an
 * impact from that direction lands in.
 */
export function segmentAt(a: number, heading: number, n: number): number {
  // Bearing from the nose, clockwise, 0..2π (screen angle -π/2 is north).
  const turn = Math.PI * 2;
  const b = (((a + Math.PI / 2 - heading) % turn) + turn) % turn;
  return Math.min(n - 1, Math.floor((b / turn) * n));
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/**
 * The order segments stand in: the first `k` stand at a charge that keeps `k`. A stride walk, so a failing shield
 * loses pieces all round it (a broken shell, not a shell open on one side). A permutation of 0..n-1.
 */
export function segmentOrder(n: number): number[] {
  const stride = [5, 7, 3, 11, 13].find((s) => s < n && gcd(s, n) === 1) ?? 1;
  return Array.from({ length: n }, (_, i) => (i * stride) % n);
}

export type ShieldMode = 'down' | 'low' | 'up';

/** Charge → look: nothing at zero, segments under LOW_SHARE, the quiet bubble above. */
export function shieldMode(share: number): ShieldMode {
  if (!(share > 0)) return 'down';
  return share < LOW_SHARE ? 'low' : 'up';
}

/** Segments still standing at this share (all of them from LOW_SHARE up; at least one while any charge is left). */
export function standingSegments(share: number, n: number): number {
  if (!(share > 0)) return 0;
  if (share >= LOW_SHARE) return n;
  return Math.max(1, Math.min(n, Math.ceil((share / LOW_SHARE) * n)));
}

/** A hit's size from the shield it took against the shield's maximum (both milli-points): bigger shots, bigger patch. */
export function impactSize(shieldDamage: number, shieldMax: number): ImpactSize {
  if (!(shieldMax > 0) || !(shieldDamage > 0)) return 'small';
  const f = shieldDamage / shieldMax;
  return f >= 0.08 ? 'large' : f >= 0.025 ? 'medium' : 'small';
}

/** Patch radius (px) by hit size. */
export const PATCH_RADIUS: Readonly<Record<ImpactSize, number>> = { small: 6, medium: 8, large: 11 };

export interface ImpactFrame {
  readonly step: number;
  /** Patch radius this step (px). */
  readonly radius: number;
  /** Ramp tone of the lattice, and of the core round the point struck (-1: no core). */
  readonly tone: number;
  readonly core: number;
  /** Blend the lattice down a tone with ordered dither this step (between two tones). */
  readonly blend: boolean;
  /** The ripple's front, in rim pixels from the point struck (null: none this step), and its tone. */
  readonly ripple: number | null;
  readonly rippleTone: number;
  /** The whole bubble shows itself, dotted, in this tone while the hit is fresh (-1: not this step). */
  readonly shell: number;
}

/**
 * One impact `age` ms old, or null once it is over. Stepped: the core flares (top tone only if `bright`), the patch
 * opens to its radius, then steps down the ramp with one dithered blend between tones; the ripple runs along the rim
 * a few pixels a step, fading as it goes. `still` (Reduce motion): the patch shows at full size and fades in place,
 * no ripple. `minimal` (Screen effects off): a short patch, no ripple, no blends.
 */
export function impactFrame(age: number, size: ImpactSize, opts: { readonly still: boolean; readonly minimal: boolean; readonly bright: boolean }): ImpactFrame | null {
  if (!(age >= 0)) return null;
  const step = Math.floor(age / STEP_MS);
  const full = PATCH_RADIUS[size];
  const extra = size === 'large' ? 2 : size === 'medium' ? 1 : 0;
  if (opts.minimal) {
    if (step > 3) return null;
    return { step, radius: full, tone: step < 2 ? 3 : 2, core: step === 0 ? 3 : -1, blend: false, ripple: null, rippleTone: 0, shell: step < 2 ? 1 : -1 };
  }
  // Tones by step: 3, 3, 3/2 blend, 2, 2/1 blend, 1 … then gone (bigger hits hold their bright steps longer).
  const tones = [3, 3, ...Array<number>(extra).fill(3), 3, 2, 2, 1, 1];
  const blends = [false, false, ...Array<boolean>(extra).fill(false), true, false, true, false, true];
  if (step >= tones.length) return null;
  const top = opts.bright ? 4 : 3;
  const core = step === 0 ? top : step === 1 ? 3 : step <= 1 + extra ? 3 : -1;
  const radius = opts.still || step > 0 ? full : Math.max(2, Math.ceil(full / 2));
  // The ripple: from step 1, `speed` rim pixels a step, as far as `reach`; tone 3 then down the ramp.
  const speed = size === 'large' ? 7 : size === 'medium' ? 6 : 5;
  const reach = size === 'large' ? 60 : size === 'medium' ? 40 : 24;
  const front = step >= 1 ? full + (step - 1) * speed : null;
  const ripple = opts.still || front === null || front > reach ? null : front;
  const rippleTone = ripple === null ? 0 : Math.max(1, 3 - Math.floor(((ripple - full) * 3) / (reach - full + 1)));
  const shell = step < 2 ? 2 : step < 4 + extra ? 1 : -1;
  return { step, radius, tone: tones[step]!, core, blend: blends[step]!, ripple, rippleTone, shell };
}

/**
 * Where a shot from direction `a` (radians, screen axes, from the centre toward the shooter) meets a bubble of
 * half-axes `rx` x `ry` on a hull facing `heading`: the offset from the bubble's centre. Shots at a shielded hull stop
 * here (the hit lands on the shield, not the hull).
 */
export function rimPoint(rx: number, ry: number, heading: number, a: number): { readonly x: number; readonly y: number } {
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const lx = ca * Math.cos(heading) + sa * Math.sin(heading);
  const ly = -ca * Math.sin(heading) + sa * Math.cos(heading);
  const r = 1 / Math.max(1e-6, Math.hypot(lx / rx, ly / ry));
  return { x: ca * r, y: sa * r };
}

/** May a bright flash start now, given the last one? (At most three a second.) */
export function flashAllowed(lastFlash: number, now: number): boolean {
  return now - lastFlash >= FLASH_GAP_MS;
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** 4x4 ordered-dither threshold (0..15) for a world pixel. */
export function bayer4(x: number, y: number): number {
  return BAYER4[((y & 3) << 2) | (x & 3)]!;
}

const mod = (v: number, m: number): number => ((v % m) + m) % m;
/** Honeycomb, 8 x 6: pointy-top cells 3 px across inside, 1-px walls, offset rows. */
const HEX = ['#...#...', '#...#...', '.#.#.#.#', '..#...#.', '..#...#.', '.#.#.#.#'];
/** Helix: stepped light slits with breaks (their "white light slits"). */
const SLIT = ['###.####.', '.........', '.........', '#.####.##', '.........', '.........'];

/**
 * Is pixel (x, y) (relative to the bubble's centre) on the lattice? Ours: a honeycomb. Theirs: Ragline and the Red
 * Wake a diamond net (their bolts are diamonds); Helix light slits; Meridian concentric arcs with 1-px breaks.
 */
export function latticeOn(pattern: ShieldPattern, x: number, y: number): boolean {
  switch (pattern) {
    case 'hex':
      return HEX[mod(y, 6)]![mod(x, 8)] === '#';
    case 'slit':
      return SLIT[mod(y, 6)]![mod(x, 9)] === '#';
    case 'arc': {
      const r = Math.round(Math.hypot(x, y));
      return r % 3 === 0 && mod(Math.round(Math.atan2(y, x) * r), 9) !== 0;
    }
    case 'net':
      return mod(x + y, 6) === 0 || mod(x - y, 6) === 0;
  }
}

/**
 * The lattice cell a pixel belongs to (its centre), for patterns made of cells (honeycomb, diamond net), so a struck
 * patch lights whole cells and its edge is cell-shaped; null for the line patterns (slits, arcs).
 */
export function latticeCell(pattern: ShieldPattern, x: number, y: number): { readonly x: number; readonly y: number } | null {
  // Candidate centres on two offset grids; the nearest wins (ties to the first, so a wall pixel has one owner).
  const grids: readonly (readonly [number, number, number, number])[] =
    pattern === 'hex' ? [[2, 0.5, 4, 6], [0, 3.5, 4, 6]] : pattern === 'net' ? [[3, 0, 6, 6], [0, 3, 6, 6]] : [];
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (const [ox, oy, sx, sy] of grids) {
    const i0 = Math.round((x - ox) / sx);
    const j0 = Math.round((y - oy) / sy);
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      for (let j = j0 - 1; j <= j0 + 1; j++) {
        const cx = ox + i * sx;
        const cy = oy + j * sy;
        // Cells are taller than wide in the honeycomb: weigh rows so the hexagon, not a circle, decides.
        const d = Math.hypot(x - cx, (y - cy) * (pattern === 'hex' ? 0.75 : 1));
        if (d < bestD - 1e-9) {
          bestD = d;
          best = { x: cx, y: cy };
        }
      }
    }
  }
  return best;
}

/** The pattern a ship's shield shows, by side and maker (its sprite id: `hull.<maker>.…`, `station.meridian.…`). */
export function patternFor(side: ShieldSide, sprite: string): ShieldPattern {
  if (side === 'ours') return 'hex';
  if (sprite.startsWith('hull.helix.')) return 'slit';
  if (sprite.includes('meridian')) return 'arc';
  return 'net';
}

/** Glint length on the rim at rest (px): 2 at a low charge to 5 when full. */
export function glintLength(share: number): number {
  return 2 + Math.round(Math.max(0, Math.min(1, share)) * 3);
}

/**
 * The crescent on the star's side at rest: rim pixels whose outward direction faces the light at least this much
 * (cosine). A full shield shows a wider crescent; a weaker one a narrower one (the charge at a glance).
 */
export function crescentThreshold(share: number): number {
  return 1 - 0.45 * Math.max(0, Math.min(1, share));
}

/** The light direction for the crescent: the sector's star, else the house light from the upper-left. */
export function lightDirection(sun: readonly [number, number]): readonly [number, number] {
  const m = Math.hypot(sun[0], sun[1]);
  return m > 0.05 ? [sun[0] / m, sun[1] / m] : [-Math.SQRT1_2, -Math.SQRT1_2];
}

/** A low shield's unsteady segments blink on and off in steps this long (ms): about 2.3 blinks a second, under the 3-a-second limit. */
export const FLICKER_MS = 220;

/**
 * Is a low shield's segment lit at `now`? The weakest `unsteady` of the standing ones blink (each on its own phase);
 * the rest hold. `still` (Reduce motion): nothing blinks.
 */
export function segmentLit(rank: number, standing: number, now: number, seg: number, still: boolean): boolean {
  const unsteady = standing <= 2 ? 1 : 2;
  if (still || rank < standing - unsteady) return true;
  return Math.floor((now + seg * 131) / FLICKER_MS) % 2 === 0;
}

/** The collapse's length (ms) and its steps: a full flash of the lattice, then pieces fly and fade. */
export const SHATTER_MS = 640;
/** Knitting back from zero: the stitch runs round the hull in this long (ms). */
export const KNIT_MS = 560;

/** Ramp tone of a collapse piece at `age` ms (-1 once gone): 3, 2 then 1, a dithered blend between each. */
export function shatterTone(age: number): { readonly tone: number; readonly blend: boolean; readonly dissolve: number } {
  if (!(age >= 0) || age >= SHATTER_MS) return { tone: -1, blend: false, dissolve: 1 };
  const step = Math.floor(age / STEP_MS);
  const tones = [4, 3, 3, 3, 2, 2, 2, 1, 1, 1];
  const t = tones[Math.min(step, tones.length - 1)]!;
  return { tone: t, blend: step === 3 || step === 6, dissolve: step >= 7 ? (step - 6) / 4 : 0 };
}

/** How far round the knitting stitch has run (0..1, stepped), or null when done. */
export function knitProgress(age: number): number | null {
  if (!(age >= 0) || age >= KNIT_MS + STEP_MS * 2) return null;
  const steps = Math.ceil(KNIT_MS / STEP_MS);
  return Math.min(1, Math.floor(age / STEP_MS) / steps);
}

/** A cheap stable hash of a body's key, so glints and segments of different ships do not move in step. */
export function keySeed(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (h >>> 0) % 997;
}
