import { SeededRandom } from '../domain/random.ts';
import { softenRows } from './depth-blur.ts';

/**
 * Living sky bodies: the distant giants, moons, suns, comets and leviathans behind a sector
 * (masterplan §10.1 "planet disks with terminator shading, rings, moons ...
 * subtle animated aurora"). One pure, deterministic model serves both sides:
 * `npm run art:compile` renders frame t = 0 into the tracked, hashed PNG, and
 * the flight scene renders later frames into a canvas a few times a second.
 *
 * Pixel-art rules hold for every frame: colours come only from the palette
 * ramps carried in the spec, alpha is 0 or 255, shading is ordered dither
 * between ramp tones, nothing is resampled. Motion is either geometry moving
 * through a fixed surface map (bands drifting, storms turning, ring
 * particles orbiting) or palette cycling (rim pulse, aurora, corona
 * flicker, molten glow): a time-varying choice of ramp index per pixel.
 *
 * No Phaser, DOM or clock in here; time is a number of seconds passed in.
 */

/** Window [x, y, w, h] actually generated, x and y relative to the body centre (bodies are often mostly off screen); clamped to the body's box. */
export type SkyCrop = readonly [number, number, number, number];

export interface SkyLight {
  /** Screen direction toward the light, degrees (y down): -135 is upper-left. */
  readonly azimuth: number;
  /** Degrees toward the viewer: positive gives a gibbous disc, negative a crescent. */
  readonly elevation: number;
  /** Slow swing of the terminator, degrees of azimuth (elevation swings half as much). */
  readonly sway: number;
  /** Seconds for one full swing. */
  readonly period: number;
}

export interface SkyRing {
  /** Inner and outer edge as multiples of the planet radius. */
  readonly inner: number;
  readonly outer: number;
  /** Ring colours, dark to light. */
  readonly ramp: readonly string[];
  /** Number of dark divisions cut through the ring. */
  readonly gaps: number;
}

export interface SkyGiantSpec {
  readonly kind: 'giant';
  readonly seed: number;
  readonly radius: number;
  /** Surface ramp, dark to light. */
  readonly ramp: readonly string[];
  /** Brightest ramp index the bands use; the play area stays readable when this is low. */
  readonly maxTone: number;
  /** Deep night side. */
  readonly night: string;
  /** Storm colours (dark to light), or none. */
  readonly storms: readonly string[] | null;
  /** Aurora colours cycled over the polar night, or none. */
  readonly aurora: readonly string[] | null;
  /** Atmosphere rim colours [halo, limb]. */
  readonly atmosphere: readonly [string, string];
  readonly ring: SkyRing | null;
  /**
   * A cloud deck above the bands (M6-ART-LIGHT-01): `cover` 0..1 of the disc, `drift` its speed as a multiple of
   * the surface spin (its own rate, so the layers slide over each other). Clouds take the light like the bands
   * and cast a shadow a pixel or two away from the star. Absent: no clouds.
   */
  readonly clouds?: { readonly cover: number; readonly drift: number } | null;
  /** Axis roll in the screen plane and pole tilt toward the viewer, degrees. */
  readonly roll: number;
  readonly pitch: number;
  readonly light: SkyLight;
  /** Surface speed at the centre of the disc, pixels per second. */
  readonly spin: number;
  readonly crop: SkyCrop | null;
}

export interface SkyMoonSpec {
  readonly kind: 'moon';
  readonly seed: number;
  readonly radius: number;
  readonly ramp: readonly string[];
  readonly maxTone: number;
  readonly night: string;
  readonly craters: number;
  /** Molten crack colours cycled as a glow (dark to light), or none. */
  readonly molten: readonly string[] | null;
  readonly roll: number;
  readonly pitch: number;
  readonly light: SkyLight;
  readonly spin: number;
  readonly crop: SkyCrop | null;
}

export interface SkySunSpec {
  readonly kind: 'sun';
  readonly seed: number;
  readonly radius: number;
  /** Sun ramp, dark to light; the brightest tone is the core. */
  readonly ramp: readonly string[];
  /** Corona extent as a multiple of the radius. */
  readonly corona: number;
  /** Diffraction spike length as a multiple of the radius (0: none). */
  readonly spikes: number;
  /** Surface speed (granulation, spots), pixels per second. */
  readonly spin: number;
  readonly crop: SkyCrop | null;
}

/**
 * A comet (masterplan §10.1 Pale: "pale blue comet tail"): a lumpy nucleus lit
 * like a moon, a coma that breathes around it, a broad curved dust tail with
 * striae and a narrow straight ion tail, both streaming away from the light.
 * Motion: streamers and knots travel down the tails, the coma breathes, the
 * nucleus terminator sways. `radius` is the coma's; the box covers the tail.
 */
export interface SkyCometSpec {
  readonly kind: 'comet';
  readonly seed: number;
  /** Coma radius in pixels. */
  readonly radius: number;
  /** Nucleus radius as a share of the coma radius. */
  readonly nucleus: number;
  /** Nucleus rock ramp, dark to light, and the brightest index it uses. */
  readonly ramp: readonly string[];
  readonly maxTone: number;
  readonly night: string;
  /** Coma and dust tail colours, dark to light (the brightest only next to the nucleus). */
  readonly coma: readonly string[];
  /** Ion tail colours, dark to light. */
  readonly ion: readonly string[];
  /** Tail direction on screen, degrees (y down, 0 = right). */
  readonly angle: number;
  /** Tail length as a multiple of the coma radius. */
  readonly length: number;
  /** Dust tail half-angle and its bend over the tail's length, degrees (positive bends clockwise). */
  readonly spread: number;
  readonly bend: number;
  readonly light: SkyLight;
  /** Speed of streamers travelling down the tail, pixels per second. */
  readonly spin: number;
  /** Tail brightness: 1 for a comet seen from outside, more from inside its tail (the far tail stays visible). */
  readonly density: number;
  readonly crop: SkyCrop | null;
}

/**
 * A leviathan (masterplan §10.1 Nacre: "dark leviathan silhouette"): a vast creature swimming in the gas shell,
 * seen from below as a dark shape against the sky. A long tapering body, swept pectoral fins and a tail fluke;
 * it swims in place: a wave runs down the body from head to tail, the tail swinging most, the fins beat slowly,
 * and two rows of photophores along its flanks pulse in a wave toward the tail, with one pale eye. Lit faintly
 * along the edge toward the light. `radius` is half its length; the box is square so any heading fits.
 */
export interface SkyLeviathanSpec {
  readonly kind: 'leviathan';
  readonly seed: number;
  /** Half the body length, pixels. */
  readonly radius: number;
  /** Body colours dark to light, and the brightest index the body uses (keep it low: a silhouette). */
  readonly ramp: readonly string[];
  readonly maxTone: number;
  /** The shadowed underside. */
  readonly night: string;
  /** Photophore and eye colours, dark to light. */
  readonly lights: readonly string[];
  /** Screen direction the head points, degrees (y down, 0 = right). */
  readonly heading: number;
  /** Body wave amplitude as a share of the half length (0.02–0.12 reads as swimming, not wriggling). */
  readonly swim: number;
  readonly light: SkyLight;
  /** Speed of the wave travelling down the body, pixels per second. */
  readonly spin: number;
  readonly crop: SkyCrop | null;
}

export type SkyBodySpec = SkyGiantSpec | SkyMoonSpec | SkySunSpec | SkyCometSpec | SkyLeviathanSpec;

/** Axis roll and pitch in degrees (suns and comets have none). */
function rollPitch(spec: SkyBodySpec): readonly [number, number] {
  return spec.kind === 'giant' || spec.kind === 'moon' ? [spec.roll, spec.pitch] : [0, 0];
}

/** Slow positional drift of a landmark layer: amplitude in pixels [x, y] and period in seconds. */
export interface SkyDrift {
  readonly amplitude: readonly [number, number];
  readonly period: number;
}

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;
function bayer(x: number, y: number): number {
  return (BAYER4[((y & 3) << 2) | (x & 3)]! + 0.5) / 16;
}

/** RGBA bytes in memory order, whatever the platform's endianness (ImageData and PNG both use RGBA order). */
export function packColour(hex: string): number {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
  if (!m) throw new Error(`invalid colour ${hex}`);
  const n = parseInt(m[1]!, 16);
  return new Uint32Array(new Uint8Array([(n >> 16) & 255, (n >> 8) & 255, n & 255, 255]).buffer)[0]!;
}

/** Every colour a body can ever draw (for palette checks). */
export function skyColours(spec: SkyBodySpec): string[] {
  if (spec.kind === 'sun') return [...spec.ramp];
  if (spec.kind === 'comet') return [...spec.ramp, spec.night, ...spec.coma, ...spec.ion];
  if (spec.kind === 'leviathan') return [...spec.ramp, spec.night, ...spec.lights];
  if (spec.kind === 'moon') return [...spec.ramp, spec.night, ...(spec.molten ?? [])];
  return [...spec.ramp, spec.night, ...(spec.storms ?? []), ...(spec.aurora ?? []), ...spec.atmosphere, ...(spec.ring?.ramp ?? [])];
}

/** Unit vector toward the light at time t (seconds). Periodic with the light's period. */
export function lightAt(light: SkyLight, t: number): readonly [number, number, number] {
  const phase = light.period > 0 ? Math.sin((TAU * t) / light.period) : 0;
  const az = (light.azimuth + light.sway * phase) * DEG;
  const el = (light.elevation + light.sway * 0.5 * (light.period > 0 ? Math.cos((TAU * t) / light.period) : 0)) * DEG;
  return [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
}

/** Atmosphere rim pulse in [0, 1]: a slow breath, period 7.5 s. */
export function rimPulse(t: number): number {
  return 0.5 + 0.5 * Math.sin((TAU * t) / 7.5);
}

/** Whole-pixel offset of a drifting layer at time t. */
export function driftOffset(drift: SkyDrift | undefined, t: number): readonly [number, number] {
  if (!drift || drift.period <= 0) return [0, 0];
  const a = (TAU * t) / drift.period;
  // `+ 0` turns -0 into 0 so offsets compare cleanly.
  return [Math.round(drift.amplitude[0] * Math.sin(a)) + 0, Math.round(drift.amplitude[1] * Math.sin(a + Math.PI / 2) - drift.amplitude[1]) + 0];
}

/** Presentation time for the living sky: seconds since the sector was entered, following the game's fixed ticks. */
export interface SkyClock {
  readonly t: number;
  readonly tick: number;
}

/**
 * Advance the sky clock to `tick`. While `frozen` (Reduce motion, or the game
 * paused) time stands still and resumes later without a jump. Starts at t = 0,
 * the frame the compiler wrote to the PNG.
 */
export function advanceSkyClock(clock: SkyClock | null, tick: number, frozen: boolean): SkyClock {
  if (!clock) return { t: 0, tick };
  if (frozen) return { t: clock.t, tick };
  return { t: clock.t + Math.max(0, tick - clock.tick) / 30, tick };
}

/** Full box of a body before cropping: even size, centre on a pixel edge. */
export function skyBox(spec: SkyBodySpec): { readonly w: number; readonly h: number; readonly cx: number; readonly cy: number } {
  const r = spec.radius;
  let hx = r + 3;
  let hy = r + 3;
  if (spec.kind === 'sun') {
    hx = hy = Math.max(r * spec.corona, r * spec.spikes) + 2;
  } else if (spec.kind === 'comet') {
    hx = hy = r * Math.max(1, spec.length) + 2;
  } else if (spec.kind === 'giant' && spec.ring) {
    const a = spec.ring.outer * r;
    const b = a * Math.sin(Math.max(1, spec.pitch) * DEG);
    const ro = spec.roll * DEG;
    hx = Math.max(hx, Math.hypot(a * Math.cos(ro), b * Math.sin(ro)) + 1);
    hy = Math.max(hy, Math.hypot(a * Math.sin(ro), b * Math.cos(ro)) + 1);
  }
  const w = 2 * Math.ceil(hx) + 2;
  const h = 2 * Math.ceil(hy) + 2;
  return { w, h, cx: w / 2, cy: h / 2 };
}

/** The window actually generated: the crop clamped to the box. */
export function skyWindow(spec: SkyBodySpec): { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly box: ReturnType<typeof skyBox> } {
  const box = skyBox(spec);
  if (!spec.crop) return { x: 0, y: 0, w: box.w, h: box.h, box };
  const [cx0, cy0, cw, ch] = spec.crop;
  const x = Math.max(0, Math.min(box.w - 1, box.cx + cx0));
  const y = Math.max(0, Math.min(box.h - 1, box.cy + cy0));
  const x1 = Math.max(x + 1, Math.min(box.w, box.cx + cx0 + cw));
  const y1 = Math.max(y + 1, Math.min(box.h, box.cy + cy0 + ch));
  return { x, y, w: x1 - x, h: y1 - y, box };
}

/** Periodic value noise on a cells×cells grid; periodic in u and v with period 1. */
function periodicNoise(rng: SeededRandom, cellsU: number, cellsV: number): (u: number, v: number) => number {
  const grid = new Float32Array(cellsU * cellsV);
  for (let i = 0; i < grid.length; i++) grid[i] = rng.nextFloat();
  const g = (x: number, y: number): number => grid[(((y % cellsV) + cellsV) % cellsV) * cellsU + (((x % cellsU) + cellsU) % cellsU)]!;
  return (u, v) => {
    const x = u * cellsU;
    const y = v * cellsV;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = (x - x0) * (x - x0) * (3 - 2 * (x - x0));
    const fy = (y - y0) * (y - y0) * (3 - 2 * (y - y0));
    const top = g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx;
    const bottom = g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  };
}

/** Lattice value noise in 3D (hashed, no tables), in [0, 1]. Sampled on the unit sphere, so poles never pinch. */
function noise3(seed: number, x: number, y: number, z: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  const sx = x - x0;
  const sy = y - y0;
  const sz = z - z0;
  const fx = sx * sx * (3 - 2 * sx);
  const fy = sy * sy * (3 - 2 * sy);
  const fz = sz * sz * (3 - 2 * sz);
  const h = (i: number, j: number, k: number): number => {
    let v = (seed ^ Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1440662683)) | 0;
    v = Math.imul(v ^ (v >>> 13), 1274126177);
    v ^= v >>> 16;
    return (v >>> 0) / 4294967296;
  };
  const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
  const c00 = lerp(h(x0, y0, z0), h(x0 + 1, y0, z0), fx);
  const c10 = lerp(h(x0, y0 + 1, z0), h(x0 + 1, y0 + 1, z0), fx);
  const c01 = lerp(h(x0, y0, z0 + 1), h(x0 + 1, y0, z0 + 1), fx);
  const c11 = lerp(h(x0, y0 + 1, z0 + 1), h(x0 + 1, y0 + 1, z0 + 1), fx);
  return lerp(lerp(c00, c10, fy), lerp(c01, c11, fy), fz);
}

function pow2AtLeast(n: number): number {
  let p = 64;
  while (p < n) p *= 2;
  return p;
}

/** Surface-map codes: 0–7 surface ramp tone, 8–15 accent (storm) ramp tone, 16–23 emissive phase, 255 not yet computed. */
const ACCENT = 8;
const EMISSIVE = 16;
const UNSET = 255;
/** Budget units charged for computing one surface-map cell. */
const CELL_COST = 4;

const F_DISC = 1;
const F_HALO = 2;
const F_RING = 4;
const F_RING_FRONT = 8;
/** Samples along a leviathan's spine. */
const LEV_BINS = 512;

/**
 * One body, rendered incrementally: `work(t, budget)` renders up to `budget`
 * pixels of the current frame (which started at time t) and returns true
 * when a whole frame is complete in `pixels`. Surface-map cells and per-pixel
 * geometry are computed lazily the first time they are needed, inside the
 * same budget, so building a body never stalls a frame.
 */
export class SkyBody {
  readonly spec: SkyBodySpec;
  readonly width: number;
  readonly height: number;
  /** Packed RGBA pixels of the frame being drawn (complete after work() returns true). */
  readonly pixels: Uint32Array;
  /**
   * What to show: `pixels` itself, or with `soften` a softened copy finished after each frame (the background's depth
   * of field, M6-ART-LIGHT-01), worked inside the same budget. Complete whenever work() returns true.
   */
  readonly display: Uint32Array;
  private readonly softMix: number | null;
  private softRow = -1;
  /** Pixel centre of the body inside this window (for positioning). */
  readonly centre: readonly [number, number];

  private readonly ox: number;
  private readonly oy: number;
  private readonly cx: number;
  private readonly cy: number;
  private readonly R: number;
  private rowsBuilt = 0;
  private frameRow = 0;
  private frameT = 0;

  // Geometry, per pixel of the window.
  private readonly flags: Uint8Array;
  private readonly nx: Float32Array;
  private readonly ny: Float32Array;
  private readonly nz: Float32Array;
  private readonly lat: Uint16Array;
  private readonly lon: Float32Array;
  private readonly ringIdx: Uint8Array;
  private readonly ringAng: Float32Array;
  private readonly px: Float32Array;
  private readonly py: Float32Array;
  private readonly pz: Float32Array;

  // Surface map (lazy) and tables.
  private readonly U: number;
  private readonly H: number;
  private readonly surface: Uint8Array;
  private readonly rowSpeed: Float32Array;
  private readonly cell: (row: number, col: number) => number;
  /** Cloud deck (giants with clouds): 0 clear, 1 thin, 2 thick; lazily filled like the surface map. */
  private cloud: ((row: number, col: number) => number) | null = null;
  private readonly cloudMap: Uint8Array;
  private readonly lut: {
    ramp: Uint32Array; accent: Uint32Array; aurora: Uint32Array; ring: Uint32Array; night: number; halo: number; limb: number; emissive: Uint32Array;
  };
  private readonly axis: readonly [number, number, number];
  private readonly auroraRow: Uint8Array;
  private readonly profile: Uint8Array;
  private readonly kepler: Float32Array;
  private readonly ringNoise: Float32Array;
  private readonly streamer: Float32Array;
  private readonly streamerPhase: readonly [number, number, number];

  // Comets. Everything that does not move is worked out once per pixel when its row is built, so a frame only
  // samples the two travelling noises: tail position (0..1, or -1 outside the tail), striae and knot coordinates
  // across each tail (-1 outside it) with their fixed amplitudes, the coma's fixed density, jets (strength, and
  // which jet in `code`), and nucleus surface tones (`code` on the disc).
  private readonly tailT: Float32Array;
  private readonly dustU: Float32Array;
  private readonly dustA: Float32Array;
  private readonly ionU: Float32Array;
  private readonly ionA: Float32Array;
  private readonly comaA: Float32Array;
  private readonly jetA: Float32Array;
  private readonly code: Uint8Array;
  private readonly cometTables: { readonly edge: Float32Array; readonly dust: (u: number, v: number) => number; readonly knots: (u: number, v: number) => number; readonly seed: number } | null;

  // Leviathans: each pixel's place along the body (0 tail .. 1 head, outside [0, 1] beyond it) and across it
  // (pixels, + to the right of the heading), fixed; the swimming wave is worked out per frame.
  private readonly levU: Float32Array;
  private readonly levC: Float32Array;
  private readonly levPhase: number;
  private readonly levSpine = new Float32Array(LEV_BINS);
  /** The body's half-width and the dark saddles on its back, by place along it (fixed: worked out once). */
  private levHw: Float32Array | null = null;
  private levSaddle: Uint8Array | null = null;

  // Per-frame constants.
  private L: readonly [number, number, number] = [0, 0, 1];
  private rim = 0.5;

  constructor(spec: SkyBodySpec, options: { readonly soften?: number } = {}) {
    this.spec = spec;
    const win = skyWindow(spec);
    this.width = win.w;
    this.height = win.h;
    this.softMix = options.soften !== undefined && options.soften > 0 ? options.soften : null;
    this.ox = win.x;
    this.oy = win.y;
    this.cx = win.box.cx;
    this.cy = win.box.cy;
    this.R = spec.radius;
    this.centre = [win.box.cx - win.x, win.box.cy - win.y];
    const n = win.w * win.h;
    this.pixels = new Uint32Array(n);
    this.display = this.softMix !== null ? new Uint32Array(n) : this.pixels;
    this.flags = new Uint8Array(n);
    this.nx = new Float32Array(n);
    this.ny = new Float32Array(n);
    this.nz = new Float32Array(n);
    this.lat = new Uint16Array(n);
    this.lon = new Float32Array(n);
    const ringed = spec.kind === 'giant' && spec.ring !== null;
    this.ringIdx = new Uint8Array(ringed ? n : 0);
    this.ringAng = new Float32Array(ringed ? n : 0);
    this.px = new Float32Array(ringed ? n : 0);
    this.py = new Float32Array(ringed ? n : 0);
    this.pz = new Float32Array(ringed ? n : 0);

    const rng = new SeededRandom(spec.seed);
    const pack = (xs: readonly string[] | null | undefined): Uint32Array => Uint32Array.from((xs ?? []).map(packColour));
    this.lut = {
      ramp: pack(spec.ramp),
      accent: pack(spec.kind === 'giant' ? spec.storms : null),
      aurora: pack(spec.kind === 'giant' ? spec.aurora : null),
      ring: pack(spec.kind === 'giant' ? spec.ring?.ramp : null),
      night: spec.kind === 'sun' ? 0 : packColour(spec.night),
      halo: spec.kind === 'giant' ? packColour(spec.atmosphere[0]) : 0,
      limb: spec.kind === 'giant' ? packColour(spec.atmosphere[1]) : 0,
      emissive: pack(spec.kind === 'moon' ? spec.molten : null),
    };

    // Planet axis (north pole), tilted toward the viewer by `pitch` and rolled in the screen plane.
    const roll = rollPitch(spec)[0] * DEG;
    const pitch = rollPitch(spec)[1] * DEG;
    this.axis = [Math.sin(roll) * Math.cos(pitch), -Math.cos(roll) * Math.cos(pitch), Math.sin(pitch)];

    this.H = 2 * this.R;
    this.U = pow2AtLeast(Math.ceil(TAU * this.R));
    this.surface = new Uint8Array(this.H * this.U).fill(UNSET);
    // Half the surface map's resolution: cloud shapes are broad, and a quarter of the cells keeps them cheap.
    this.cloudMap = new Uint8Array(spec.kind === 'giant' && spec.clouds ? (this.H >> 1) * (this.U >> 1) + this.U : 0).fill(UNSET);
    this.rowSpeed = new Float32Array(this.H).fill(1);
    this.auroraRow = new Uint8Array(this.H);
    this.profile = new Uint8Array(64);
    this.kepler = new Float32Array(64);
    this.ringNoise = new Float32Array(0);
    this.streamer = new Float32Array(256);
    this.streamerPhase = [rng.nextFloat() * TAU, rng.nextFloat() * TAU, rng.nextFloat() * TAU];

    const comet = spec.kind === 'comet';
    const m = comet ? n : 0;
    this.tailT = new Float32Array(m);
    this.dustU = new Float32Array(m);
    this.dustA = new Float32Array(m);
    this.ionU = new Float32Array(m);
    this.ionA = new Float32Array(m);
    this.comaA = new Float32Array(m);
    this.jetA = new Float32Array(m);
    this.code = new Uint8Array(m);
    this.cometTables = comet ? this.cometSetup(rng) : null;
    const lev = spec.kind === 'leviathan';
    this.levU = new Float32Array(lev ? n : 0);
    this.levC = new Float32Array(lev ? n : 0);
    this.levPhase = lev ? rng.nextFloat() * TAU : 0;
    if (spec.kind === 'comet' || spec.kind === 'leviathan') {
      this.cell = () => 0;
    } else if (spec.kind === 'giant') {
      this.cell = this.giantSurface(spec, rng);
      if (spec.ring) this.ringNoise = this.ringTables(spec.ring, rng);
    } else if (spec.kind === 'moon') {
      this.cell = this.moonSurface(spec, rng);
    } else {
      this.cell = this.sunSurface(rng);
    }
  }

  /** Bands with irregular edges, per-band speeds (differential rotation), storms that ride their band. */
  private giantSurface(spec: SkyGiantSpec, rng: SeededRandom): (row: number, col: number) => number {
    const H = this.H;
    const hi = spec.maxTone;
    const mid = Math.max(1, hi - 1);
    const lo = Math.max(1, hi - 2);
    const cycle = [mid, hi, lo, mid, lo];
    const bandTone = new Uint8Array(H);
    const bandOf = new Uint16Array(H);
    const stormRows: { row: number; half: number; col: number; a: number; big: boolean }[] = [];
    const wantStorm = spec.storms ? [Math.round(H * 0.66), Math.round(H * 0.38)] : [];
    let row = 0;
    let k = 0;
    let band = 0;
    while (row < H) {
      let thick = 2 + rng.nextInt(Math.max(2, Math.floor(this.R / 7)));
      const storm = wantStorm.find((s) => s >= row && s < row + thick + 6);
      if (storm !== undefined) {
        thick = Math.max(thick, Math.max(9, Math.round(this.R / 5)));
        const big = stormRows.length === 0;
        const half = Math.max(2, Math.floor(thick / 2) - (big ? 1 : 2));
        // Storms start on the near face (longitude 0 faces the viewer) and travel west across it as the planet turns.
        stormRows.push({ row: row + Math.floor(thick / 2), half, col: (big ? 0.1 : 0.3) + rng.nextFloat() * 0.06, a: (half * (big ? 2.4 : 1.6)) / this.U, big });
        wantStorm.splice(wantStorm.indexOf(storm), 1);
      }
      const speed = 1 + (rng.nextFloat() - 0.5) * 0.6;
      const tone = cycle[k % cycle.length]!;
      for (let i = 0; i < thick && row < H; i++, row++) {
        bandTone[row] = tone;
        bandOf[row] = band;
        this.rowSpeed[row] = speed;
      }
      k += 1 + rng.nextInt(2);
      band++;
    }
    if (spec.aurora) for (let r = 0; r < H; r++) {
      const sl = 1 - (r + 0.5) / this.R; // +1 at the north pole (row 0)
      if (sl > 0.875 && sl < 0.905) this.auroraRow[r] = 1;
    }
    const seedW = rng.nextInt(1 << 30);
    const seedE = rng.nextInt(1 << 30);
    // Derived, not drawn: drawing more from the generator would move every ring and storm that comes after.
    const seedS = (seedE ^ 0x5bd1e995) & 0x3fffffff;
    const seedC = (seedE ^ 0x27d4eb2f) & 0x3fffffff;
    if (spec.clouds) {
      const cover = spec.clouds.cover;
      const thin = 0.66 - (cover - 0.3) * 0.45;
      const thick = thin + 0.075;
      this.cloud = (r, c) => {
        const [cx, cy, cz] = this.spherePoint(r, c);
        const v = noise3(seedC, cx * 3, cy * 3, cz * 20) * 0.62 + noise3(seedC + 1, cx * 9, cy * 9, cz * 44) * 0.38;
        return v > thick ? 2 : v > thin ? 1 : 0;
      };
    }
    const wob = Math.max(2, Math.round(this.R / 24));
    const U = this.U;
    return (r, c) => {
      const u = c / U;
      const [x, y, z, sl] = this.spherePoint(r, c);
      const e = noise3(seedE, x * 9, y * 9, z * 9) * 0.7 + noise3(seedE + 1, x * 23, y * 23, z * 23) * 0.3;
      if (Math.abs(sl) > 0.9) return e > 0.55 ? mid : lo;
      const shift = Math.round((noise3(seedW, x * 3.2, y * 3.2, z * 3.2) - 0.5) * 2 * wob);
      const rr = Math.max(0, Math.min(H - 1, r + shift));
      let tone = bandTone[rr]!;
      if (e > 0.68) tone = bandTone[Math.min(H - 1, rr + 2)]!;
      else if (e < 0.28) tone = Math.max(1, tone - 1);
      // Fine streaks drawn out along the band (M6-ART-LIGHT-01): texture inside each band, never past its tones.
      const streak = noise3(seedS, x * 4, y * 4, z * 64);
      if (streak > 0.77 && e > 0.4) tone = Math.min(hi, tone + 1);
      else if (streak < 0.2) tone = Math.max(lo, tone - 1);
      for (const s of stormRows) {
        let du = u - s.col;
        du -= Math.round(du);
        const dv = (r - s.row) / s.half;
        const q = (du / s.a) ** 2 + dv * dv;
        if (q < 1) return q < 0.45 ? ACCENT + (s.big ? 2 : 3) : ACCENT + 1;
        if (q < 1.6 && bandOf[r] === bandOf[s.row]) return Math.max(1, tone - 1);
      }
      return tone;
    };
  }

  /** Point on the unit sphere for a surface-map cell (x, y in the equator plane, z along the axis) and its sin(latitude). */
  private spherePoint(r: number, c: number): readonly [number, number, number, number] {
    const sl = 1 - (r + 0.5) / this.R;
    const cl = Math.sqrt(Math.max(0, 1 - sl * sl));
    const a = (c / this.U) * TAU;
    return [cl * Math.cos(a), cl * Math.sin(a), sl, sl];
  }

  private ringTables(ring: SkyRing, rng: SeededRandom): Float32Array {
    // Radial profile: two or three bright bands, dark divisions.
    const top = ring.ramp.length - 1;
    for (let i = 0; i < 64; i++) {
      const f = i / 63;
      const tone = f < 0.2 ? 1 : f < 0.58 ? Math.min(top, 3) : f < 0.8 ? 2 : 1;
      this.profile[i] = Math.max(1, Math.min(top, tone));
      this.kepler[i] = Math.pow(ring.inner / (ring.inner + (ring.outer - ring.inner) * f), 1.5);
    }
    for (let g = 0; g < ring.gaps; g++) {
      const at = g === 0 ? 38 + rng.nextInt(6) : 8 + rng.nextInt(50);
      const w = g === 0 ? 4 : 1 + rng.nextInt(2);
      for (let i = at; i < Math.min(64, at + w); i++) this.profile[i] = 0;
    }
    const groups = 16;
    const cols = 512;
    const noise = periodicNoise(rng, 64, groups);
    const out = new Float32Array(groups * cols);
    for (let g = 0; g < groups; g++) for (let c = 0; c < cols; c++) out[g * cols + c] = noise(c / cols, g / groups);
    return out;
  }

  /** Grey maria, craters with a lit rim toward the upper-left, optional molten cracks. */
  private moonSurface(spec: SkyMoonSpec, rng: SeededRandom): (row: number, col: number) => number {
    const hi = spec.maxTone;
    const seed = rng.nextInt(1 << 30);
    const craters = Array.from({ length: spec.craters }, () => {
      // Crater centres spread over the sphere; size as an angle.
      const z = rng.nextFloat() * 1.6 - 0.8;
      const a = rng.nextFloat() * TAU;
      const c = Math.sqrt(1 - z * z);
      return { x: c * Math.cos(a), y: c * Math.sin(a), z, r: 0.12 + rng.nextFloat() * 0.22 };
    });
    return (r, c) => {
      const [x, y, z] = this.spherePoint(r, c);
      if (spec.molten) {
        const k = Math.abs(noise3(seed + 2, x * 3, y * 3, z * 3) - 0.5);
        if (k < 0.045) return EMISSIVE + (Math.floor((x + 2) * 9 + (z + 2) * 5) % 4);
      }
      let tone = noise3(seed, x * 2.5, y * 2.5, z * 2.5) > 0.56 ? Math.max(1, hi - 1) : hi;
      if (noise3(seed + 1, x * 12, y * 12, z * 12) > 0.74) tone = Math.max(1, tone - 1);
      for (const k of craters) {
        const dot = Math.max(-1, Math.min(1, x * k.x + y * k.y + z * k.z));
        const d = Math.acos(dot) / k.r;
        if (d < 0.75) return Math.max(1, hi - 2);
        // Rim: bright on the side toward the pole-up, upper-left of the crater as seen near the disc centre.
        if (d < 1) return z - k.z > 0 ? hi : Math.max(1, hi - 2);
      }
      return tone;
    };
  }

  private sunSurface(rng: SeededRandom): (row: number, col: number) => number {
    const seed = rng.nextInt(1 << 30);
    const spots = Array.from({ length: 2 }, () => {
      const z = rng.nextFloat() * 0.8 - 0.4;
      const a = rng.nextFloat() * TAU;
      const c = Math.sqrt(1 - z * z);
      return { x: c * Math.cos(a), y: c * Math.sin(a), z, r: 0.05 + rng.nextFloat() * 0.05 };
    });
    return (r, c) => {
      const [x, y, z] = this.spherePoint(r, c);
      for (const s of spots) {
        const d = Math.acos(Math.max(-1, Math.min(1, x * s.x + y * s.y + z * s.z))) / s.r;
        if (d < 0.5) return 3;
        if (d < 1) return 2;
      }
      return noise3(seed, x * 14, y * 14, z * 14) > 0.58 ? 1 : 0;
    };
  }

  /** Build per-pixel geometry for one row of the window. */
  private buildRow(y: number): void {
    const { width, R, cx, cy } = this;
    const spec = this.spec;
    if (spec.kind === 'comet') {
      this.cometBuildRow(spec, y);
      return;
    }
    if (spec.kind === 'leviathan') {
      const ca = Math.cos(spec.heading * DEG);
      const sa = Math.sin(spec.heading * DEG);
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const dx = x + this.ox + 0.5 - cx;
        const dy = y + this.oy + 0.5 - cy;
        this.levU[i] = ((dx * ca + dy * sa) / R + 1) / 2;
        this.levC[i] = -dx * sa + dy * ca;
      }
      return;
    }
    const [ax, ay, az] = this.axis;
    // Equator basis: e1 across the screen, e2 toward the viewer at longitude 0.
    const roll = rollPitch(spec)[0] * DEG;
    const pitch = rollPitch(spec)[1] * DEG;
    const e1x = Math.cos(roll);
    const e1y = Math.sin(roll);
    const e2x = -Math.sin(roll) * Math.sin(pitch);
    const e2y = Math.cos(roll) * Math.sin(pitch);
    const e2z = Math.cos(pitch);
    const ring = spec.kind === 'giant' ? spec.ring : null;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const dx = x + this.ox + 0.5 - cx;
      const dy = y + this.oy + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      let f = 0;
      if (d <= R) {
        f |= F_DISC;
        const nx = dx / R;
        const ny = dy / R;
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        this.nx[i] = nx;
        this.ny[i] = ny;
        this.nz[i] = nz;
        const sl = Math.max(-1, Math.min(1, nx * ax + ny * ay + nz * az));
        this.lat[i] = Math.max(0, Math.min(this.H - 1, Math.floor((1 - sl) * R)));
        this.lon[i] = Math.atan2(nx * e1x + ny * e1y, nx * e2x + ny * e2y + nz * e2z) / TAU;
      } else if (spec.kind === 'giant' && d <= R + 2.6) {
        // Atmosphere: a dense inner rim and a thin outer haze (M6-ART-LIGHT-01); nz holds the height above the disc.
        f |= F_HALO;
        this.nx[i] = dx / d;
        this.ny[i] = dy / d;
        this.nz[i] = d - R;
      }
      if (spec.kind === 'sun') {
        // Suns keep distance (in radii) and screen angle instead of a normal.
        this.nx[i] = d / R;
        this.ny[i] = (Math.atan2(dy, dx) / TAU + 1) % 1;
      }
      if (ring) {
        // The ring plane passes through the centre with normal = axis; find the plane point under this pixel.
        const pz = -(dx * ax + dy * ay) / az;
        const rho = Math.hypot(dx, dy, pz) / R;
        if (rho >= ring.inner && rho <= ring.outer) {
          const front = (f & F_DISC) === 0 || pz > 0;
          if (front) {
            f |= F_RING;
            if ((f & F_DISC) !== 0) f |= F_RING_FRONT;
            this.ringIdx[i] = Math.min(63, Math.floor(((rho - ring.inner) / (ring.outer - ring.inner)) * 64));
            this.ringAng[i] = (Math.atan2(dx * e1x + dy * e1y, dx * e2x + dy * e2y + pz * e2z) / TAU + 1) % 1;
            this.px[i] = dx / R;
            this.py[i] = dy / R;
            this.pz[i] = pz / R;
          }
        }
      }
      this.flags[i] = f;
    }
  }

  private sample(row: number, u: number): number {
    const col = Math.floor((u - Math.floor(u)) * this.U) & (this.U - 1);
    const k = row * this.U + col;
    let v = this.surface[k]!;
    if (v === UNSET) {
      v = this.cell(row, col);
      this.surface[k] = v;
      this.cellsComputed++;
    }
    return v;
  }

  private cloudAt(row: number, u: number): number {
    const half = this.U >> 1;
    const col = Math.floor((u - Math.floor(u)) * half) & (half - 1);
    const r2 = row >> 1;
    const k = r2 * half + col;
    let v = this.cloudMap[k]!;
    if (v === UNSET) {
      v = this.cloud!(Math.min(this.H - 1, r2 * 2 + 1), col * 2);
      this.cloudMap[k] = v;
      // Two noise samples against a surface cell's four or more: charged as half a cell.
      this.cellsComputed += 0.5;
    }
    return v;
  }

  private beginFrame(t: number): void {
    this.frameT = t;
    const spec = this.spec;
    this.rim = rimPulse(t);
    if (spec.kind !== 'sun') this.L = lightAt(spec.light, t);
    else {
      const [p1, p2, p3] = this.streamerPhase;
      for (let k = 0; k < 256; k++) {
        const a = (k / 256) * TAU;
        this.streamer[k] = 0.5 * Math.sin(3 * a + 0.23 * t + p1) + 0.32 * Math.sin(5 * a - 0.17 * t + p2) + 0.18 * Math.sin(11 * a + 0.41 * t + p3);
      }
    }
  }

  /** Work done by the last work() call, in pixel units (a row at a time, so it can pass the budget by about two rows). */
  spent = 0;
  /** Surface-map cells computed so far; a new cell costs about as much as four pixels, so it counts against the budget. */
  private cellsComputed = 0;

  /** Render up to `budget` pixels of the current frame. Returns true when a frame has just been completed. */
  work(t: number, budget: number): boolean {
    if (this.frameRow === 0) this.beginFrame(t);
    let spent = 0;
    while (spent < budget && this.frameRow < this.height) {
      const y = this.frameRow;
      if (y >= this.rowsBuilt) {
        this.buildRow(y);
        this.rowsBuilt = y + 1;
        spent += this.width;
      }
      const cellsBefore = this.cellsComputed;
      if (this.spec.kind === 'giant') this.giantRow(this.spec, y);
      else if (this.spec.kind === 'moon') this.moonRow(this.spec, y);
      else if (this.spec.kind === 'comet') this.cometRow(this.spec, y);
      else if (this.spec.kind === 'leviathan') this.leviathanRow(this.spec, y);
      else this.sunRow(this.spec, y);
      spent += this.width + (this.cellsComputed - cellsBefore) * CELL_COST;
      this.frameRow++;
    }
    if (this.frameRow < this.height) {
      this.spent = spent;
      return false;
    }
    if (this.softMix !== null) {
      // Soften the finished frame a row at a time (about one budget unit per pixel), then show it.
      if (this.softRow < 0) this.softRow = 0;
      const src = new Uint8Array(this.pixels.buffer, this.pixels.byteOffset, this.pixels.byteLength);
      const dst = new Uint8Array(this.display.buffer, this.display.byteOffset, this.display.byteLength);
      while (spent < budget && this.softRow < this.height) {
        const rows = Math.max(1, Math.min(this.height - this.softRow, Math.floor((budget - spent) / this.width)));
        softenRows(src, dst, this.width, this.height, this.softRow, this.softRow + rows, this.softMix);
        this.softRow += rows;
        spent += rows * this.width;
      }
      this.spent = spent;
      if (this.softRow < this.height) return false;
      this.softRow = -1;
    }
    this.spent = spent;
    this.frameRow = 0;
    return true;
  }

  /** Render a whole frame at time t (used by the compiler and tests). */
  renderFrame(t: number): Uint32Array {
    this.frameRow = 0;
    this.work(t, Number.POSITIVE_INFINITY);
    return this.pixels;
  }

  /** A lumpy, elongated nucleus outline (radius per screen angle), static surface noise, and periodic striae for the tails. */
  private cometSetup(rng: SeededRandom): NonNullable<SkyBody['cometTables']> {
    const lump = periodicNoise(rng, 9, 1);
    const edge = new Float32Array(256);
    const dust = periodicNoise(rng, 40, 6);
    const knots = periodicNoise(rng, 10, 5);
    const seed = rng.nextInt(1 << 30);
    // An elongated, lumpy body (a comet nucleus is a rubble pile, never a ball), its long axis at a seeded angle.
    const axis = rng.nextFloat() * Math.PI;
    for (let k = 0; k < 256; k++) {
      const a = (k / 256) * TAU - axis;
      const ellipse = 1 / Math.sqrt(Math.cos(a) ** 2 + (Math.sin(a) / 0.74) ** 2);
      edge[k] = ellipse * (0.72 + 0.28 * lump(k / 256, 0));
    }
    return { edge, dust, knots, seed };
  }

  private cometBuildRow(spec: SkyCometSpec, y: number): void {
    const { width, R, cx, cy } = this;
    const tables = this.cometTables!;
    const ca = Math.cos(spec.angle * DEG);
    const sa = Math.sin(spec.angle * DEG);
    const rn = R * spec.nucleus;
    const L = R * spec.length;
    const spread = Math.tan(spec.spread * DEG);
    const bend = Math.tan(spec.bend * DEG);
    // Jets leave the sunlit face; they follow the light's mean direction (its slow sway is too small to matter here).
    const [l0x, l0y] = lightAt(spec.light, 0);
    const sunward = Math.atan2(l0y, l0x);
    const small = rn < R * 0.3;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const dx = x + this.ox + 0.5 - cx;
      const dy = y + this.oy + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      const al = dx * ca + dy * sa;
      const ac = -dx * sa + dy * ca;
      const theta = Math.atan2(dy, dx);
      const k = Math.floor(((theta / TAU + 1) % 1) * 256) & 255;
      const re = rn * tables.edge[k]!;
      this.tailT[i] = -1;
      this.dustU[i] = -1;
      this.ionU[i] = -1;
      if (d <= re) {
        this.flags[i] = F_DISC;
        const nx = dx / re;
        const ny = dy / re;
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        this.nx[i] = nx;
        this.ny[i] = ny;
        this.nz[i] = nz;
        // Dark crust with brighter ice patches; fixed to the rock (the nucleus turns too slowly to see).
        const e = noise3(tables.seed, nx * 3.1 + 7, ny * 3.1 + 3, nz * 3.1) * 0.7 + noise3(tables.seed + 1, nx * 8, ny * 8, nz * 8) * 0.3;
        this.code[i] = e > 0.62 ? spec.maxTone : e > 0.42 ? Math.max(1, spec.maxTone - 1) : Math.max(1, spec.maxTone - 2);
        continue;
      }
      this.flags[i] = F_HALO;
      // Coma: densest at the nucleus, stretched a little down the tail, thinner on the sunward side, with hoods and
      // shells so it is never one flat ring.
      const stretch = al > 0 ? d / (1 + 0.6 * Math.min(1, al / (R * 2))) : d * 1.08;
      const comaD = Math.max(0, Math.min(1, 1 - (stretch - rn) / (R - rn)));
      const hood = tables.knots((((theta - spec.angle * DEG) / TAU) % 1 + 1) % 1, (d / (R * 2.3)) % 1);
      this.comaA[i] = comaD * comaD * comaD * (small ? 1 + 0.35 * hood : 0.4 + 0.6 * hood);
      // Jets: three narrow fans of gas off the sunlit face.
      this.jetA[i] = 0;
      this.code[i] = 0;
      if (d < rn + R * 0.9) {
        const rel = theta - sunward;
        for (let j = 0; j < 3; j++) {
          let da = rel - (j - 1) * 0.55 - 0.12;
          da -= TAU * Math.round(da / TAU);
          if (Math.abs(da) > 0.13) continue;
          const jet = (1 - (d - rn) / (R * 0.9)) * (1 - Math.abs(da) / 0.13) * 1.3;
          if (jet > this.jetA[i]!) {
            this.jetA[i] = jet;
            this.code[i] = j + 1;
          }
        }
      }
      if (al > 0 && al < L) {
        const tt = al / L;
        this.tailT[i] = tt;
        // Dust tail: a fan that widens and bends away; it grows in out of the coma, never on a hard line.
        const u = (ac - al * bend * tt) / (R * 0.7 + al * spread);
        if (u > -1 && u < 1) {
          this.dustU[i] = (u * 0.5 + 0.5) * 0.999;
          this.dustA[i] = (1 - u * u) * Math.pow(1 - tt, 1.3) * Math.min(1, al / (R * 0.6)) * 0.95 * spec.density;
        }
        // Ion tail: straight and narrow, bluer.
        const ui = (ac + R * 0.05) / (R * 0.16 + al * 0.035);
        if (ui > -1 && ui < 1) {
          this.ionU[i] = (ui * 0.5 + 0.5) * 0.999;
          this.ionA[i] = (1 - Math.abs(ui)) * Math.pow(1 - tt, 0.8) * spec.density;
        }
      }
    }
  }

  private cometRow(spec: SkyCometSpec, y: number): void {
    const { width, pixels, flags, lut, R } = this;
    const tables = this.cometTables!;
    const t = this.frameT;
    const [lx, ly, lz] = this.L;
    const coma = this.cometColours ??= { coma: Uint32Array.from(spec.coma.map(packColour)), ion: Uint32Array.from(spec.ion.map(packColour)) };
    const comaTop = coma.coma.length - 1;
    const ionTop = coma.ion.length - 1;
    const tailLength = spec.length;
    // The coma breathes a little with the rim pulse; striae and knots travel down the tails; jets flicker.
    const breath = 0.94 + 0.08 * this.rim;
    const flow = (t * spec.spin) / (R * spec.length);
    const flicker = [0, 0.7 + 0.3 * Math.sin(t * 0.6), 0.7 + 0.3 * Math.sin(t * 0.6 + 2.1), 0.7 + 0.3 * Math.sin(t * 0.6 + 4.2)];
    const rampTop = Math.min(spec.maxTone, lut.ramp.length - 1);
    // A small head glows to its brightest tone; a near, big nucleus keeps its coma a step dimmer (play reads over it).
    const comaHigh = Math.min(comaTop, spec.nucleus < 0.3 ? 3 : 2);
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const f = flags[i]!;
      const b = bayer(x + this.ox, y + this.oy);
      if ((f & F_DISC) !== 0) {
        const lit = this.nx[i]! * lx + this.ny[i]! * ly + this.nz[i]! * lz;
        const s = lit + (b - 0.5) * 0.34;
        if (s < -0.1) pixels[i] = lut.night;
        else if (s < 0.06) pixels[i] = lut.ramp[0]!;
        else pixels[i] = lut.ramp[Math.max(0, Math.min(rampTop, this.code[i]! + (s < 0.3 ? -1 : s > 0.8 ? 1 : 0)))]!;
        continue;
      }
      let dens = this.comaA[i]! * breath;
      let ramp = coma.coma;
      let top = comaHigh;
      const jet = this.jetA[i]! * flicker[this.code[i]!]!;
      if (jet > dens) {
        dens = jet;
        top = Math.min(comaTop, 3);
      }
      const tt = this.tailT[i]!;
      if (tt >= 0) {
        // Near the head the tails may use their mid tone; down the tail they stay dark so play reads over them.
        const al = tt * tailLength;
        const du = this.dustU[i]!;
        if (du >= 0) {
          const v = tt - flow;
          const dust = this.dustA[i]! * (0.35 + 0.85 * tables.dust(du, v - Math.floor(v)));
          if (dust > dens) {
            dens = dust;
            top = Math.min(comaTop, al < 1.1 + 0.9 * b ? 2 : 1);
          }
        }
        const iu = this.ionU[i]!;
        if (iu >= 0) {
          const v = tt * 1.6 - flow * 2.2;
          const ion = this.ionA[i]! * (0.45 + 0.75 * tables.knots(iu, v - Math.floor(v)));
          if (ion > dens * 0.9) {
            dens = ion;
            ramp = coma.ion;
            top = Math.min(ionTop, al < 1.4 + 1.2 * b ? 2 : 1);
          }
        }
      }
      let colour = 0;
      if (dens > b * 0.92 + 0.05) {
        const tone = dens > 0.85 ? top : dens > 0.55 ? Math.max(0, top - 1) : dens > 0.3 ? Math.max(0, top - 2) : 0;
        colour = ramp[Math.min(top, tone)]!;
      }
      pixels[i] = colour;
    }
  }
  private cometColours: { coma: Uint32Array; ion: Uint32Array } | null = null;

  /** The body's spine offset along its length at the frame's time: a wave from head to tail, growing toward the tail. */
  private leviathanSpine(spec: SkyLeviathanSpec): void {
    const phase = (this.frameT * spec.spin) / (2 * this.R) * TAU + this.levPhase;
    for (let k = 0; k < LEV_BINS; k++) {
      const u = k / (LEV_BINS - 1);
      const tail = Math.pow(1 - u, 1.5);
      this.levSpine[k] = spec.swim * this.R * tail * Math.sin((1 - u) * Math.PI * 1.6 - phase);
    }
  }

  private leviathanRow(spec: SkyLeviathanSpec, y: number): void {
    const { width, pixels, lut, R } = this;
    if (y === 0) this.leviathanSpine(spec);
    const lights = this.levLights ??= Uint32Array.from(spec.lights.map(packColour));
    const lightTop = lights.length - 1;
    const t = this.frameT;
    const H = R * 0.27;
    if (this.levHw === null) {
      this.levHw = new Float32Array(LEV_BINS);
      this.levSaddle = new Uint8Array(LEV_BINS);
      for (let k = 0; k < LEV_BINS; k++) {
        const uc = k / (LEV_BINS - 1);
        // A rounded head, widest a third of the way back, then a long taper to a narrow tail stock.
        const head = uc > 0.8 ? Math.sqrt(Math.max(0, 1 - ((uc - 0.8) / 0.2) ** 2)) : 1;
        this.levHw[k] = uc >= 1 ? 0 : H * (uc < 0.62 ? Math.pow(Math.sin(((uc / 0.62) * Math.PI) / 2), 1.3) : 1) * head;
        // Mottling: faint dark saddles across the back, so the hide is not one flat tone.
        this.levSaddle[k] = Math.sin(uc * 40 + Math.sin(uc * 9) * 2) > 0.7 ? 1 : 0;
      }
    }
    const hwTable = this.levHw;
    const saddles = this.levSaddle!;
    // Nothing reaches further from the spine than a fin tip or a fluke lobe (plus the wave): skip those pixels at once.
    const farthest = Math.max(H * 1.5, H + R * 0.3) + spec.swim * R + 2;
    // Fins beat slowly (their reach breathes), out of step with the body wave.
    const beat = Math.sin(t * 0.55 + this.levPhase);
    const reach = H + R * (0.26 + 0.04 * beat);
    const top = Math.min(spec.maxTone, lut.ramp.length - 1);
    // Light across the body: the screen direction toward the light, measured against the body's right-hand side.
    const [lx, ly] = this.L;
    const ca = Math.cos(spec.heading * DEG);
    const sa = Math.sin(spec.heading * DEG);
    const side = -lx * sa + ly * ca;
    // Photophore spacing along the body, in pixels; each spot is a round dot, a little jittered off its row.
    const spacing = Math.max(5, R * 0.075);
    const dot = R > 100 ? 1.25 : 0.8;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const u = this.levU[i]!;
      let colour = 0;
      if (u > -0.02 && u < 1.02 && Math.abs(this.levC[i]!) <= farthest) {
        const uc = Math.max(0, Math.min(1, u));
        const bin = Math.round(uc * (LEV_BINS - 1));
        const c = this.levC[i]! - this.levSpine[bin]!;
        const a = Math.abs(c);
        const hw = hwTable[bin]!;
        // Tail fluke: two crescent lobes swept back from the tail stock.
        let fluke = false;
        if (uc < 0.13) {
          const f = uc / 0.13;
          const span = H * 1.5 * (1 - f * 0.85);
          fluke = a <= span && a >= span * 0.25 * (1 - f) && uc >= 0.13 * (a / (H * 1.5)) ** 1.6 * 0.9;
        }
        // Pectoral fins: broad paddles behind the head, rounded at the tip, swept a little back.
        let fin = false;
        if (a > hw - 1 && a < reach) {
          const f = (a - hw) / Math.max(1, reach - hw);
          const mid = 0.62 - 0.07 * f;
          const half = 0.075 * Math.sqrt(Math.max(0, 1 - f * f));
          fin = Math.abs(uc - mid) <= half;
        }
        const b = bayer(x + this.ox, y + this.oy);
        if (a <= hw || fluke || fin) {
          const n = a <= hw && hw > 0 ? c / hw : c > 0 ? 0.75 : -0.75;
          const saddle = saddles[bin] === 1 ? 0.25 : 0;
          const lit = n * side + (b - 0.5) * 0.5 - saddle;
          const edge = a <= hw ? a > hw - 1.3 : false;
          let tone = lit > 0.5 ? top : lit > -0.15 ? Math.max(0, top - 1) : 0;
          if (edge && lit > 0.3) tone = Math.min(lut.ramp.length - 1, top + 1);
          colour = lit < -0.6 ? lut.night : lut.ramp[tone]!;
          if (a <= hw && uc > 0.12 && uc < 0.84) {
            // Photophores: two rows along the flanks that narrow toward the tail, pulsing in a wave toward it.
            const al = uc * 2 * R;
            const k = Math.round(al / spacing);
            const jitter = Math.sin(k * 12.9898) * 0.08;
            const rowC = hw * (0.52 + jitter) * Math.sign(c || 1);
            if (Math.hypot(al - k * spacing, c - rowC) <= dot && k % 3 !== 2) {
              const pulse = 0.5 + 0.5 * Math.sin(t * 1.7 - uc * 11 + this.levPhase);
              colour = lights[Math.min(lightTop, pulse > 0.75 ? 3 : pulse > 0.4 ? 2 : 1)]!;
            }
          }
          // One pale eye on each side of the head, small and dim.
          if (a <= hw && Math.hypot(uc * 2 * R - 0.885 * 2 * R, a - hw * 0.62) <= dot) colour = lights[Math.min(lightTop, 2)]!;
        }
      }
      pixels[i] = colour;
    }
  }
  private levLights: Uint32Array | null = null;

  private giantRow(spec: SkyGiantSpec, y: number): void {
    const { width, pixels, flags, lut } = this;
    const t = this.frameT;
    const [lx, ly, lz] = this.L;
    const [ax, ay, az] = this.axis;
    const la = lx * ax + ly * ay + lz * az;
    const spinFrac = spec.spin / (TAU * this.R);
    const ring = spec.ring;
    const rim = this.rim;
    const top = spec.maxTone;
    const rampTop = lut.ramp.length - 1;
    const auroraShift = t * 0.05;
    const clouds = this.cloud !== null && spec.clouds ? spec.clouds : null;
    const cloudSpin = clouds ? spinFrac * clouds.drift : 0;
    // Cloud shadows fall a pixel or two away from the star, across the screen.
    const lxy = Math.hypot(lx, ly) || 1;
    const shX = Math.round((-lx / lxy) * 1.6);
    const shY = Math.round((-ly / lxy) * 1.6);
    // Clouds may rise a tone above the bands but never to the ramp's brightest (kept for ships and signals).
    const cloudTop = Math.max(0, Math.min(rampTop - 1, top + 1));
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const f = flags[i]!;
      if (f === 0) {
        pixels[i] = 0;
        continue;
      }
      const bx = x + this.ox;
      const by = y + this.oy;
      const b = bayer(bx, by);
      let colour = 0;
      if ((f & F_DISC) !== 0) {
        const nx = this.nx[i]!;
        const ny = this.ny[i]!;
        const nz = this.nz[i]!;
        const row = this.lat[i]!;
        const code = this.sample(row, this.lon[i]! + t * spinFrac * this.rowSpeed[row]!);
        const lit = nx * lx + ny * ly + nz * lz;
        const s = lit + (b - 0.5) * 0.3;
        if (s < -0.13) {
          colour = lut.night;
          if (this.auroraRow[row] && lut.aurora.length > 0) {
            // Aurora: thin curtains along the polar oval, palette-cycled, drifting and breathing.
            const lonA = this.lon[i]! + auroraShift;
            const wave = 0.5 + 0.5 * Math.sin(lonA * TAU * 7 + 2 * Math.sin(t * 0.11 + lonA * TAU * 3));
            if (wave * 0.75 + rim * 0.2 > b + 0.32) colour = lut.aurora[Math.min(lut.aurora.length - 2, wave > 0.8 ? 2 : wave > 0.55 ? 1 : 0)]!;
          }
        } else if (s < 0.02) {
          colour = lut.ramp[0]!;
        } else {
          let tone = code & 7;
          const accent = code >= ACCENT && code < EMISSIVE;
          tone += s < 0.24 ? -1 : s > 0.76 ? 1 : 0;
          if (ring && la !== 0) {
            // Ring shadow on the disc: from this point toward the light, where does the ray cross the ring plane?
            const k = -(nx * ax + ny * ay + nz * az) / la;
            if (k > 0) {
              const qx = nx + k * lx;
              const qy = ny + k * ly;
              const qz = nz + k * lz;
              const rho = Math.sqrt(qx * qx + qy * qy + qz * qz);
              if (rho >= ring.inner && rho <= ring.outer && this.profile[Math.min(63, Math.floor(((rho - ring.inner) / (ring.outer - ring.inner)) * 64))]! > 0) tone -= 1;
            }
          }
          // Limb darkening: the disc's edge turns away from us and dims a step (a rounder, deeper ball).
          if (nz < 0.34 && b < (0.34 - nz) / 0.22) tone -= 1;
          let cloud = 0;
          if (clouds) {
            const lonC = this.lon[i]! + t * cloudSpin;
            cloud = this.cloudAt(row, lonC);
            if (cloud === 1 && b > 0.55) cloud = 0;
            if (cloud === 0) {
              // Shadow of a cloud standing between this point and the star.
              const sx2 = x - shX;
              const sy2 = y - shY;
              if (sx2 >= 0 && sy2 >= 0 && sx2 < width && sy2 < this.height) {
                const j = sy2 * width + sx2;
                if ((flags[j]! & F_DISC) !== 0 && j < (this.rowsBuilt * width) && this.cloudAt(this.lat[j]!, this.lon[j]! + t * cloudSpin) === 2) tone -= 1;
              }
            }
          }
          if (cloud > 0) colour = lut.ramp[Math.max(0, Math.min(cloudTop, (cloud === 2 && s > 0.7 ? cloudTop : top) - (s < 0.24 ? 1 : 0) - (nz < 0.2 ? 1 : 0)))]!;
          else if (accent) colour = lut.accent[Math.max(0, Math.min(lut.accent.length - 1, tone))]!;
          else colour = lut.ramp[Math.max(0, Math.min(Math.min(top, rampTop), tone))]!;
          // Limb: the lit edge of the atmosphere breathes (palette cycling on a dither threshold).
          if (lit > 0.2 && nz < 0.24 && b < 0.15 + 0.55 * rim) colour = lut.limb;
        }
      } else if ((f & F_HALO) !== 0 && (f & F_RING) === 0) {
        const facing = this.nx[i]! * lx + this.ny[i]! * ly;
        const above = this.nz[i]!;
        if (above <= 1.6) {
          if (facing > 0.2 && b < (0.2 + 0.4 * rim) * facing) colour = lut.halo;
        } else if (facing > 0.45 && b < (0.1 + 0.15 * rim) * facing) colour = lut.halo;
      }
      if ((f & F_RING) !== 0 && ring) {
        const pi = this.ringIdx[i]!;
        const base = this.profile[pi]!;
        if (base > 0) {
          // Ring particles orbit: inner lanes faster (Kepler), clumps drift past and glint.
          const g = pi >> 2;
          let a = this.ringAng[i]! - t * 0.0035 * this.kepler[pi]!;
          a -= Math.floor(a);
          const n = this.ringNoise[g * 512 + (Math.floor(a * 512) & 511)]!;
          if (n > 0.15 + (b - 0.5) * 0.16) {
            let tone = base + (n > 0.84 ? 1 : 0) + ((f & F_RING_FRONT) !== 0 ? 1 : 0);
            const ppx = this.px[i]!;
            const ppy = this.py[i]!;
            const ppz = this.pz[i]!;
            const pl = ppx * lx + ppy * ly + ppz * lz;
            const shadow = pl < 0 && ppx * ppx + ppy * ppy + ppz * ppz - pl * pl < 1;
            if (shadow) tone = b > 0.45 ? 0 : -1;
            // The ring never takes the ramp's brightest tone: that is kept for ships, pickups and signals.
            if (tone >= 0) colour = lut.ring[Math.min(lut.ring.length - 2, tone)]!;
            else if ((f & F_DISC) === 0) colour = 0;
          }
        }
      }
      pixels[i] = colour;
    }
  }

  private moonRow(spec: SkyMoonSpec, y: number): void {
    const { width, pixels, flags, lut } = this;
    const t = this.frameT;
    const [lx, ly, lz] = this.L;
    const spinFrac = spec.spin / (TAU * this.R);
    const glow = Math.floor(t * 0.8);
    const rampTop = Math.min(spec.maxTone, lut.ramp.length - 1);
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if ((flags[i]! & F_DISC) === 0) {
        pixels[i] = 0;
        continue;
      }
      const b = bayer(x + this.ox, y + this.oy);
      const nx = this.nx[i]!;
      const ny = this.ny[i]!;
      const nz = this.nz[i]!;
      const code = this.sample(this.lat[i]!, this.lon[i]! + t * spinFrac);
      const lit = nx * lx + ny * ly + nz * lz;
      const s = lit + (b - 0.5) * 0.34;
      if (code >= EMISSIVE && lut.emissive.length > 0) {
        // Molten cracks glow on both sides of the terminator, cycling up and down their ramp.
        const cycle = [0, 1, 2, 1];
        const k = cycle[(code - EMISSIVE + glow) % 4]!;
        pixels[i] = lut.emissive[Math.min(lut.emissive.length - 1, k + (s < 0 ? 0 : 1))]!;
        continue;
      }
      if (s < -0.12) pixels[i] = lut.night;
      else if (s < 0.04) pixels[i] = lut.ramp[0]!;
      else {
        // Limb darkening (M6-ART-LIGHT-01): the edge dims a step, so the moon reads as a ball, not a disc.
        const tone = (code & 7) + (s < 0.26 ? -1 : s > 0.8 ? 1 : 0) - (nz < 0.3 && b < (0.3 - nz) / 0.2 ? 1 : 0);
        pixels[i] = lut.ramp[Math.max(0, Math.min(rampTop, tone))]!;
      }
    }
  }

  private sunRow(spec: SkySunSpec, y: number): void {
    const { width, pixels, lut } = this;
    const t = this.frameT;
    const top = lut.ramp.length - 1;
    const C = spec.corona;
    const spinFrac = spec.spin / (TAU * this.R);
    const spikeLen = spec.spikes * (1 + 0.12 * Math.sin((TAU * t) / 5.3));
    const cxp = this.cx - this.ox;
    const cyp = this.cy - this.oy;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const b = bayer(x + this.ox, y + this.oy);
      const d = this.nx[i]!;
      let colour = 0;
      if ((this.flags[i]! & F_DISC) !== 0) {
        // Limb darkening in hard steps; granulation and spots ride the slow spin.
        const code = this.sample(this.lat[i]!, this.lon[i]! + t * spinFrac);
        const step = d < 0.62 ? 0 : d < 0.9 ? 1 : 2;
        // Granules boil: a sparse dither whose threshold moves; spots are darker, umbra darkest.
        const boil = code === 1 && b < 0.22 + 0.18 * Math.sin(t * 0.8 + this.lon[i]! * 60);
        const drop = code === 3 ? 2 : code === 2 || boil ? 1 : 0;
        colour = lut.ramp[Math.max(0, top - step - drop)]!;
      } else if (d <= C) {
        // Corona: streamers that turn and breathe (the threshold moves, the pixels stay on the grid).
        const fall = (C - d) / (C - 1);
        const str = this.streamer[Math.floor(this.ny[i]! * 256) & 255]!;
        const density = fall * Math.sqrt(fall) * (0.62 + 0.62 * str);
        if (density > b * 0.92 + 0.03) {
          const rel = (d - 1) / (C - 1);
          colour = lut.ramp[Math.max(0, top - (rel < 0.18 ? 2 : rel < 0.5 ? 3 : 4))]!;
        }
      }
      if (spikeLen > 0) {
        const dx = x + 0.5 - cxp;
        const dy = y + 0.5 - cyp;
        const along = Math.max(Math.abs(dx), Math.abs(dy)) / this.R;
        if ((Math.abs(dx) <= 0.5 || Math.abs(dy) <= 0.5) && along > 1.05 && along < spikeLen) colour = lut.ramp[Math.max(0, top - (along < spikeLen * 0.6 ? 1 : 2))]!;
      }
      pixels[i] = colour;
    }
  }
}

/** Render one whole frame of a body (compiler, tests). */
export function renderSkyFrame(spec: SkyBodySpec, t: number): { width: number; height: number; pixels: Uint32Array } {
  const body = new SkyBody(spec);
  return { width: body.width, height: body.height, pixels: body.renderFrame(t) };
}

/**
 * Shares a per-frame pixel budget between the bodies of a sector, one body
 * at a time in turn, so the total cost per frame is bounded and each body
 * refreshes every few frames. Returns the indices of bodies whose frame
 * completed in this step.
 */
export class SkyScheduler {
  private readonly bodies: readonly SkyBody[];
  private current = 0;

  constructor(bodies: readonly SkyBody[]) {
    this.bodies = bodies;
  }

  step(t: number, budget: number): number[] {
    const done: number[] = [];
    let left = budget;
    // At most one pass over the bodies per step: a body that does not finish keeps the rest of the budget.
    for (let k = 0; k < this.bodies.length && left > 0; k++) {
      const body = this.bodies[this.current]!;
      const complete = body.work(t, left);
      left -= body.spent;
      if (!complete) break;
      done.push(this.current);
      this.current = (this.current + 1) % this.bodies.length;
    }
    return done;
  }
}
