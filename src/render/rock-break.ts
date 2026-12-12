import type { Content } from '../domain/content-types.ts';
import { awakeRocks, mimicOf, MOON_ROCK } from '../domain/falserocks.ts';
import type { AsteroidState, GameEvent, GameState } from '../domain/state.ts';

/**
 * Rocks that crack along their seams as you mine them and break apart at the end (M7-PHYS-01-ROCKS; proposal 1 of
 * docs/design/interactive-physicality-2026-12.md, owner-approved 2026-12-12). Presentation only: this reads the game
 * state and never writes it, so saves and determinism are untouched. flight-scene.ts draws what these pure helpers
 * return; src/audio/routing.ts sounds the same crack steps and breaks (`rockBreakEvents`), so picture and sound land on
 * the same frame.
 *
 * - **Seams.** Each rock has two or three seams, from an FNV-1a hash of the sector seed and the rock id (the way
 *   src/domain/rock-looks.ts picks a form, salted so it never matches the form pick): the same rock always cracks the
 *   same way. A seam is a straight break with at most one kink, run from a hub near the rock's middle out to its rim in
 *   whole pixels. Straight breaks, never the Falserock crust's peel (`falserock-draw.ts`), and never on a Falserock.
 *   A boulder's first seam runs right through the hub, so a boulder breaks into three or four pieces; a rock or a
 *   meteoroid into two or three.
 * - **Cracks.** The stage follows `remaining / initialYield`, in a few steps by size. As it rises the crack grows a few
 *   pixels at a time: in from the rim along the seam nearest where the beam touches, to the hub, then out along the
 *   others. Drawn in the rock's own outline colour (dark enough to read at 1x), with a light lip on its lower-right side
 *   (light from the upper left). It never covers the bright lode of a rich rock: it passes under it.
 * - **Chips.** One chip of the rock's own colour jumps off the crack's tip at each step, slows and is gone.
 * - **Break.** At the last unit the rock splits along its seams (the cracked pixels open as gaps) into its pieces. They
 *   drift apart slowly, tumble a step or two (an exact three-shear rotation, so no pixel is lost or doubled) and crumble
 *   away in whole-pixel steps, outer pixels first, in about a second.
 * - **Reduce motion.** Cracks still show (they tell you how empty the rock is); chips do not fly (one still pixel for a
 *   moment); the break is a two-step crumble in place, with no drift and no tumble.
 * - **Phones.** Nothing is allocated per frame: breaks and chips live in typed-array pools with hard caps (the oldest is
 *   dropped), and drawing goes through a sink. Layouts are made once per rock, when it first cracks.
 *
 * All colours come from the rock's own sprite (so from the palette), whole pixels only.
 */

export type RockSize = AsteroidState['kind'];

export const ROCK_BREAK = {
  /** Crack steps before the break, by size: stage 0 is whole, steps - 1 is fully cracked, steps is broken. */
  steps: { small: 5, medium: 7, large: 9 } as Readonly<Record<RockSize, number>>,
  /** A chip's life (ms), launch speed (px/s) and the pool's cap. */
  chipMs: 420,
  chipSpeed: 36,
  maxChips: 12,
  /** The break: how long (ms), drift speed (px/s), when each tumble step falls (ms), when each crumble level falls. */
  breakMs: 1100,
  driftSpeed: 9,
  tumbleAt: [260, 600] as readonly number[],
  crumbleAt: [450, 650, 850, 1000] as readonly number[],
  /** Reduce motion: two crumble steps in place (from 0 and from `stillStepMs`), gone at `stillEndMs`. */
  stillStepMs: 380,
  stillEndMs: 760,
  /** Hard caps: breaks at once, pieces in one break, pixels in one break. */
  maxBreaks: 3,
  maxPieces: 4,
  maxBreakPixels: 4096,
  /** One tumble step (rad): a sixteenth of a turn. */
  tumbleStep: Math.PI / 8,
} as const;

/** The sprite frame of a rock, decoded once: its colours (-1 transparent) and, for a rich look, where its lode is. */
export interface RockFrame {
  readonly w: number;
  readonly h: number;
  /** 0xRRGGBB per pixel, row-major; -1 where transparent. */
  readonly colour: Int32Array;
  /** 1 where the rich look's lode is (pixels that differ from the same rock's plain look); null for a plain rock. */
  readonly lode: Uint8Array | null;
}

/** Decode RGBA bytes (row-major, hard alpha) into a frame; `plain` is the same form's plain look, for a rich rock's lode. */
export function rockFrame(w: number, h: number, rgba: ArrayLike<number>, plain: ArrayLike<number> | null = null): RockFrame {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0 || rgba.length < w * h * 4) throw new Error(`bad rock frame ${w}x${h}`);
  const colour = new Int32Array(w * h);
  let lode: Uint8Array | null = null;
  if (plain !== null && plain.length >= w * h * 4) lode = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = rgba[i * 4 + 3]!;
    colour[i] = a < 128 ? -1 : (rgba[i * 4]! << 16) | (rgba[i * 4 + 1]! << 8) | rgba[i * 4 + 2]!;
    if (lode !== null && a >= 128 && (plain![i * 4]! !== rgba[i * 4]! || plain![i * 4 + 1]! !== rgba[i * 4 + 1]! || plain![i * 4 + 2]! !== rgba[i * 4 + 2]!)) lode[i] = 1;
  }
  return { w, h, colour, lode };
}

/** The tones a rock is cracked with, all taken from its own sprite: the outline (the crack), its light face (the lip), its body (chips). */
export interface RockTones {
  readonly crack: number;
  readonly lip: number;
  readonly chip: number;
}

const luma = (c: number): number => ((c >> 16) & 255) * 299 + ((c >> 8) & 255) * 587 + (c & 255) * 114;

export function rockTones(frame: RockFrame): RockTones {
  const { w, h, colour } = frame;
  const outline = new Map<number, number>();
  const body = new Map<number, number>();
  let interior = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = colour[y * w + x]!;
      if (c < 0) continue;
      const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1 || colour[y * w + x - 1]! < 0 || colour[y * w + x + 1]! < 0 || colour[(y - 1) * w + x]! < 0 || colour[(y + 1) * w + x]! < 0;
      if (edge) outline.set(c, (outline.get(c) ?? 0) + 1);
      else if (frame.lode?.[y * w + x] !== 1) {
        body.set(c, (body.get(c) ?? 0) + 1);
        interior++;
      }
    }
  }
  const most = (m: Map<number, number>, skip: number): number => {
    let best = -1;
    let n = -1;
    for (const [c, k] of m) if (c !== skip && (k > n || (k === n && c < best))) [best, n] = [c, k];
    return best;
  };
  const crack = most(outline, -2);
  const chip = most(body, crack);
  let lip = chip;
  for (const [c, k] of body) if (c !== crack && k * 25 >= interior && (luma(c) > luma(lip) || (luma(c) === luma(lip) && c < lip))) lip = c;
  return { crack: crack < 0 ? 0 : crack, lip: lip < 0 ? 0 : lip, chip: chip < 0 ? (crack < 0 ? 0 : crack) : chip };
}

// ---------- Seams ----------

/** FNV-1a over the sector seed and rock id (as src/domain/rock-looks.ts does), salted for the seams. */
export function seamHash(seed: number, rockId: string): number {
  let h = 0x811c9dc5;
  const text = `${seed}|seam|${rockId}`;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** A small deterministic stream from the hash (for the angles and kinks). */
function stream(h: number): () => number {
  let s = h || 0x9e3779b9;
  return () => {
    s = Math.imul(s ^ (s >>> 15), 2246822507) >>> 0;
    s = Math.imul(s ^ (s >>> 13), 3266489909) >>> 0;
    s = (s ^ (s >>> 16)) >>> 0;
    return s / 4294967296;
  };
}

/** How many seams a rock has (two or three): the same rock always the same. */
export function seamCount(seed: number, rockId: string): 2 | 3 {
  return (seamHash(seed, rockId) & 1) === 0 ? 2 : 3;
}

export interface SeamRay {
  /** Which seam this ray belongs to (a boulder's first seam has two rays, through the hub). */
  readonly seam: number;
  /** Its heading from the hub (rad, frame space: x right, y down). */
  readonly angle: number;
  /** Its pixels from the hub outwards (the hub itself not included), x and y interleaved. */
  readonly path: Int16Array;
}

export interface SeamLayout {
  readonly seams: 2 | 3;
  readonly hubX: number;
  readonly hubY: number;
  readonly rays: readonly SeamRay[];
}

const opaqueAt = (f: RockFrame, x: number, y: number): boolean => x >= 0 && y >= 0 && x < f.w && y < f.h && f.colour[y * f.w + x]! >= 0;

/** A ray from the hub in whole pixels: straight on `angle` for `kinkAt` steps, then on `angle + bend`, to the rim. */
function trace(f: RockFrame, hx: number, hy: number, angle: number, kinkFraction: number, bend: number): Int16Array {
  const out: number[] = [];
  const march = (ox: number, oy: number, a: number, limit: number): [number, number] => {
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const m = Math.max(Math.abs(dx), Math.abs(dy));
    let x = ox;
    let y = oy;
    for (let i = 1; i <= limit; i++) {
      const px = Math.round(ox + (dx / m) * i);
      const py = Math.round(oy + (dy / m) * i);
      if (!opaqueAt(f, px, py)) return [x, y];
      out.push(px, py);
      x = px;
      y = py;
    }
    return [x, y];
  };
  // How far the rim is straight out, to place the kink.
  let reach = 0;
  {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const m = Math.max(Math.abs(dx), Math.abs(dy));
    while (reach < f.w + f.h && opaqueAt(f, Math.round(hx + (dx / m) * (reach + 1)), Math.round(hy + (dy / m) * (reach + 1)))) reach++;
  }
  const first = Math.max(1, Math.round(reach * kinkFraction));
  const [kx, ky] = march(hx, hy, angle, first);
  if (out.length / 2 >= first) march(kx, ky, angle + bend, f.w + f.h);
  return Int16Array.from(out);
}

/** A rock's seams: stable for the same sector seed and rock id (and sprite). */
export function seamLayout(seed: number, rockId: string, size: RockSize, frame: RockFrame): SeamLayout {
  const h = seamHash(seed, rockId);
  const next = stream(h);
  const seams = seamCount(seed, rockId);
  // The hub: the middle of the rock's pixels, nudged a pixel by the hash, and on the rock.
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (let y = 0; y < frame.h; y++) for (let x = 0; x < frame.w; x++) if (frame.colour[y * frame.w + x]! >= 0) [sx, sy, n] = [sx + x, sy + y, n + 1];
  const cx = n === 0 ? Math.floor(frame.w / 2) : Math.round(sx / n);
  const cy = n === 0 ? Math.floor(frame.h / 2) : Math.round(sy / n);
  const nx = cx + Math.floor(next() * 3) - 1;
  const ny = cy + Math.floor(next() * 3) - 1;
  const [hubX, hubY] = opaqueAt(frame, nx, ny) ? [nx, ny] : [cx, cy];
  const base = next() * Math.PI * 2;
  const large = size === 'large';
  // Two seams meet at the hub as one bent break (two pieces); three as a three-way star (three pieces). A boulder's
  // first seam runs on through the hub to the far side, so its second seam turns off square: three or four pieces.
  const angles = seams === 2 ? [base, base + (large ? Math.PI / 2 : Math.PI) + (next() - 0.5) * (large ? 0.4 : 1)] : [base, base + (Math.PI * 2) / 3 + (next() - 0.5) * 0.6, base + (Math.PI * 4) / 3 + (next() - 0.5) * 0.6];
  const rays: SeamRay[] = [];
  const add = (seam: number, angle: number): void => {
    const kink = 0.4 + next() * 0.2;
    const bend = (next() < 0.5 ? -1 : 1) * (0.15 + next() * 0.2);
    rays.push({ seam, angle, path: trace(frame, hubX, hubY, angle, kink, bend) });
  };
  angles.forEach((a, i) => add(i, a));
  if (large) add(0, base + Math.PI + (next() - 0.5) * 0.3);
  return { seams, hubX, hubY, rays };
}

/** The angular gap between two headings (rad, 0..π). */
function gap(a: number, b: number): number {
  const d = Math.abs((((a - b) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
  return d;
}

/**
 * The order the crack grows in: in from the rim along the ray nearest `touch` (the beam's side, frame space; null:
 * the first seam), to the hub, then out along the others, nearest first. Pixels as x, y pairs; no pixel twice.
 */
export function crackOrder(layout: SeamLayout, frame: RockFrame, touch: number | null): Int16Array {
  const rays = layout.rays.map((r, i) => ({ r, i, d: touch === null || !Number.isFinite(touch) ? i : gap(r.angle, touch) }));
  rays.sort((a, b) => a.d - b.d || a.i - b.i);
  const seen = new Uint8Array(frame.w * frame.h);
  const out: number[] = [];
  const put = (x: number, y: number): void => {
    const k = y * frame.w + x;
    if (seen[k] === 1) return;
    seen[k] = 1;
    out.push(x, y);
  };
  const first = rays[0]?.r.path ?? new Int16Array(0);
  for (let i = first.length - 2; i >= 0; i -= 2) put(first[i]!, first[i + 1]!);
  put(layout.hubX, layout.hubY);
  for (const { r } of rays.slice(1)) for (let i = 0; i < r.path.length; i += 2) put(r.path[i]!, r.path[i + 1]!);
  return Int16Array.from(out);
}

/** Each pixel's place in the crack order, plus one (0: not on a seam), for the lip and the pieces. */
export function crackIndex(order: Int16Array, frame: RockFrame): Int16Array {
  const index = new Int16Array(frame.w * frame.h);
  for (let i = 0; i < order.length; i += 2) index[order[i + 1]! * frame.w + order[i]!] = i / 2 + 1;
  return index;
}

// ---------- Stage ----------

/** How many crack steps a rock of this size has before it breaks. */
export function crackSteps(size: RockSize): number {
  return ROCK_BREAK.steps[size] ?? ROCK_BREAK.steps.medium;
}

/**
 * The crack stage from the rock's yield: 0 while whole, rising by whole steps as it empties, `steps - 1` (fully
 * cracked) with one unit left, `steps` once it is empty (broken). Bad values read as whole.
 */
export function crackStage(remaining: number, initialYield: number, size: RockSize): number {
  const steps = crackSteps(size);
  if (!Number.isFinite(remaining) || !Number.isFinite(initialYield) || initialYield <= 0) return 0;
  if (remaining <= 0) return steps;
  if (remaining >= initialYield) return 0;
  return Math.min(steps - 1, Math.floor(((initialYield - remaining) * steps) / initialYield));
}

/** How many crack pixels show at a stage: none while whole, all of them fully cracked. */
export function crackLength(total: number, stage: number, size: RockSize): number {
  const steps = crackSteps(size);
  if (!Number.isFinite(stage) || stage <= 0 || total <= 0) return 0;
  if (stage >= steps - 1) return total;
  return Math.max(1, Math.round((total * stage) / (steps - 1)));
}

// ---------- Which rocks crack ----------

/**
 * Whether a rock cracks: a field rock being worked, never a Falserock (a dormant Lurker or the false moon reads as
 * waking when its crust splits, so its rock must never crack like ore), never one whose creature is out.
 */
export function crackable(content: Content, state: GameState, rock: AsteroidState): boolean {
  if (rock.id === MOON_ROCK || awakeRocks(state).has(rock.id)) return false;
  return mimicOf(content, state, rock) === null;
}

export interface RockBreakEvent {
  readonly kind: 'crack' | 'break';
  readonly rock: string;
  /** The stage reached. */
  readonly stage: number;
  /** Who cut it: your beam, or a colony drone (silent: the colony is not a soundtrack). */
  readonly by: 'ship' | 'drone';
}

const NONE: readonly RockBreakEvent[] = Object.freeze([]);

/**
 * The crack steps and breaks in one batch of game events (`state` is the state after them): a field rock's stage rising
 * is a crack, reaching empty a break. Rocks in the Worldbreaker's jaws are not field rocks (the cradle has its own chip
 * and split); drones count only in this sector.
 */
export function rockBreakEvents(content: Content, state: GameState, events: readonly GameEvent[]): readonly RockBreakEvent[] {
  let out: RockBreakEvent[] | null = null;
  // Units cut from each rock later in this batch, to know each event's own before and after.
  let later: Map<string, number> | null = null;
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]!;
    if (e.type !== 'OreExtracted' && e.type !== 'DroneMined') continue;
    if (!(e.units > 0)) continue;
    if (e.type === 'OreExtracted' && (state.systems.cradle?.rock === e.asteroid || events.some((x) => x.type === 'RockCrushed' && x.rock === e.asteroid))) continue;
    if (e.type === 'DroneMined' && !content.sectors.get(state.sectorId)?.claimSites.some((s) => s.id === e.site)) continue;
    const rock = state.asteroids.find((a) => a.id === e.asteroid);
    if (!rock || rock.resource !== e.resource) continue;
    later ??= new Map();
    const after = rock.remaining + (later.get(rock.id) ?? 0);
    later.set(rock.id, (later.get(rock.id) ?? 0) + e.units);
    if (!crackable(content, state, { ...rock, remaining: Math.max(1, after) })) continue;
    const was = crackStage(after + e.units, rock.initialYield, rock.kind);
    const now = crackStage(after, rock.initialYield, rock.kind);
    if (now <= was) continue;
    out ??= [];
    out.unshift({ kind: after <= 0 ? 'break' : 'crack', rock: rock.id, stage: now, by: e.type === 'OreExtracted' ? 'ship' : 'drone' });
  }
  return out ?? NONE;
}

// ---------- Drawing helpers ----------

/** Where drawing goes: a whole-pixel rectangle in one colour (world space). */
export interface PixelSink {
  fill(colour: number, x: number, y: number, w: number, h: number): void;
}

/**
 * Draw a rock's crack (its first `visible` pixels in crack order) at the sprite's top-left (`left`, `top`) turned by
 * `rotation` about the sprite's middle (a knocked meteoroid tumbles): the crack in the outline colour, never over the
 * lode, and a light lip on its lower-right side. No allocation.
 */
export function drawCrack(sink: PixelSink, frame: RockFrame, order: Int16Array, index: Int16Array, visible: number, tones: RockTones, left: number, top: number, rotation: number): void {
  const n = Math.min(visible, order.length / 2);
  if (n <= 0) return;
  const turn = rotation !== 0 && Number.isFinite(rotation) ? rotation : 0;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const w = frame.w;
  for (let i = 0; i < n; i++) {
    const x = order[i * 2]!;
    const y = order[i * 2 + 1]!;
    const k = y * w + x;
    if (frame.lode?.[k] === 1) continue;
    plot(sink, tones.crack, x, y, frame, left, top, turn, cos, sin);
    // The lip: the groove's lower-right wall faces the light (upper left).
    const lx = x + 1;
    const ly = y + 1;
    if (lx + 1 >= w || ly + 1 >= frame.h) continue;
    const lk = ly * w + lx;
    const on = index[lk]!;
    if (frame.colour[lk]! < 0 || frame.lode?.[lk] === 1 || (on > 0 && on <= n)) continue;
    // Only on the body, not on the outline: the rock's edge stays dark and crisp.
    if (frame.colour[lk + 1]! < 0 || frame.colour[lk + w]! < 0 || frame.colour[lk - 1]! < 0 || frame.colour[lk - w]! < 0) continue;
    plot(sink, tones.lip, lx, ly, frame, left, top, turn, cos, sin);
  }
}

/** One frame pixel to the sink, turned with its sprite about the sprite's middle. */
function plot(sink: PixelSink, colour: number, x: number, y: number, frame: RockFrame, left: number, top: number, turn: number, cos: number, sin: number): void {
  if (turn === 0) {
    sink.fill(colour, left + x, top + y, 1, 1);
    return;
  }
  const hw = frame.w / 2;
  const hh = frame.h / 2;
  const dx = x + 0.5 - hw;
  const dy = y + 0.5 - hh;
  sink.fill(colour, left + Math.floor(hw + dx * cos - dy * sin), top + Math.floor(hh + dx * sin + dy * cos), 1, 1);
}

// ---------- Chips ----------

/** Chips that jump off a crack's tip: a pool with a hard cap (the oldest is reused). */
export class ChipPool {
  readonly cap: number;
  private readonly x = new Float32Array(ROCK_BREAK.maxChips);
  private readonly y = new Float32Array(ROCK_BREAK.maxChips);
  private readonly vx = new Float32Array(ROCK_BREAK.maxChips);
  private readonly vy = new Float32Array(ROCK_BREAK.maxChips);
  private readonly born = new Float64Array(ROCK_BREAK.maxChips);
  private readonly colour = new Int32Array(ROCK_BREAK.maxChips);
  private readonly dark = new Int32Array(ROCK_BREAK.maxChips);
  private readonly size = new Uint8Array(ROCK_BREAK.maxChips);
  private readonly still = new Uint8Array(ROCK_BREAK.maxChips);
  private readonly live = new Uint8Array(ROCK_BREAK.maxChips);
  private nextSlot = 0;

  constructor(cap: number = ROCK_BREAK.maxChips) {
    this.cap = Math.max(1, Math.min(ROCK_BREAK.maxChips, Math.floor(cap)));
  }

  /** A chip from (x, y), thrown along (dx, dy) (a unit-ish direction away from the rock), in `colour`, fading to `dark`. */
  spawn(now: number, x: number, y: number, dx: number, dy: number, colour: number, dark: number, size: 1 | 2, still: boolean): void {
    if (!Number.isFinite(now) || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const i = this.nextSlot;
    this.nextSlot = (this.nextSlot + 1) % this.cap;
    const m = Math.hypot(dx, dy) || 1;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = (dx / m) * ROCK_BREAK.chipSpeed;
    this.vy[i] = (dy / m) * ROCK_BREAK.chipSpeed;
    this.born[i] = now;
    this.colour[i] = colour;
    this.dark[i] = dark;
    this.size[i] = size;
    this.still[i] = still ? 1 : 0;
    this.live[i] = 1;
  }

  /** Chips alive at `now`. */
  count(now: number): number {
    let n = 0;
    for (let i = 0; i < this.cap; i++) if (this.live[i] === 1 && now - this.born[i]! < ROCK_BREAK.chipMs) n++;
    return n;
  }

  /** Where chip `i` is at `now` (whole pixels), or null once gone. For tests and drawing. */
  at(i: number, now: number): { x: number; y: number } | null {
    if (i < 0 || i >= this.cap || this.live[i] !== 1) return null;
    const t = (now - this.born[i]!) / 1000;
    if (t < 0 || t * 1000 >= ROCK_BREAK.chipMs) return null;
    if (this.still[i] === 1) return { x: Math.round(this.x[i]! + Math.sign(this.vx[i]!) * 2), y: Math.round(this.y[i]! + Math.sign(this.vy[i]!) * 2) };
    // Thrown and slowing: it travels as if braked to a stop at the end of its life.
    const life = ROCK_BREAK.chipMs / 1000;
    const s = t - (t * t) / (2 * life);
    return { x: Math.round(this.x[i]! + this.vx[i]! * s), y: Math.round(this.y[i]! + this.vy[i]! * s) };
  }

  draw(now: number, sink: PixelSink): void {
    for (let i = 0; i < this.cap; i++) {
      if (this.live[i] !== 1) continue;
      const age = now - this.born[i]!;
      if (age >= ROCK_BREAK.chipMs || age < 0) {
        if (age >= ROCK_BREAK.chipMs) this.live[i] = 0;
        continue;
      }
      const t = age / 1000;
      const life = ROCK_BREAK.chipMs / 1000;
      const still = this.still[i] === 1;
      if (still && age >= ROCK_BREAK.chipMs * 0.6) continue;
      const s = still ? 0 : t - (t * t) / (2 * life);
      const x = still ? Math.round(this.x[i]! + Math.sign(this.vx[i]!) * 2) : Math.round(this.x[i]! + this.vx[i]! * s);
      const y = still ? Math.round(this.y[i]! + Math.sign(this.vy[i]!) * 2) : Math.round(this.y[i]! + this.vy[i]! * s);
      // A whole-tone step to the dark for its last third; a two-pixel chip drops to one first.
      const late = age >= (ROCK_BREAK.chipMs * 2) / 3;
      const size = late ? 1 : this.size[i]!;
      sink.fill(late ? this.dark[i]! : this.colour[i]!, x, y, size, size);
    }
  }

  clear(): void {
    this.live.fill(0);
  }
}

// ---------- The break ----------

/** One rock breaking: its pixels split into pieces, in a pool slot. */
interface BreakSlot {
  live: boolean;
  born: number;
  still: boolean;
  left: number;
  top: number;
  count: number;
  pieces: number;
}

/**
 * The pieces of a rock: its pixels off the seams, split by the seams into 4-connected regions (an 8-connected crack
 * line separates them), biggest first, at most `ROCK_BREAK.maxPieces`; slivers under 3 pixels crumble at once. If the
 * seams fail to cut the rock (a stub of a rock), the line of the first seam halves it, so a break always has 2 to 4.
 * Returns the piece of each pixel (-1: none) and the count.
 */
export function splitPieces(frame: RockFrame, layout: SeamLayout, index: Int16Array): { readonly piece: Int8Array; readonly count: number } {
  const { w, h } = frame;
  const label = new Int32Array(w * h).fill(-1);
  const sizes: number[] = [];
  const stack: number[] = [];
  for (let k = 0; k < w * h; k++) {
    if (frame.colour[k]! < 0 || index[k]! > 0 || label[k]! >= 0) continue;
    const id = sizes.length;
    let n = 0;
    stack.push(k);
    label[k] = id;
    while (stack.length > 0) {
      const p = stack.pop()!;
      n++;
      const x = p % w;
      const y = (p - x) / w;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (frame.colour[q]! < 0 || index[q]! > 0 || label[q]! >= 0) continue;
        label[q] = id;
        stack.push(q);
      }
    }
    sizes.push(n);
  }
  const rank = sizes.map((n, id) => ({ n, id })).sort((a, b) => b.n - a.n || a.id - b.id);
  const keep = new Map<number, number>();
  for (const { n, id } of rank) if (n >= 3 && keep.size < ROCK_BREAK.maxPieces) keep.set(id, keep.size);
  const piece = new Int8Array(w * h).fill(-1);
  for (let k = 0; k < w * h; k++) {
    const l = label[k]!;
    if (l >= 0 && keep.has(l)) piece[k] = keep.get(l)!;
  }
  let count = keep.size;
  if (count < 2) {
    // Halve the rock along the first seam's line.
    const a = layout.rays[0]?.angle ?? 0;
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    let sides = 0;
    for (let k = 0; k < w * h; k++) {
      if (piece[k] !== 0) continue;
      const x = k % w;
      const y = (k - x) / w;
      if ((x - layout.hubX) * nx + (y - layout.hubY) * ny > 0) {
        piece[k] = 1;
        sides |= 2;
      } else sides |= 1;
    }
    count = sides === 3 ? 2 : count;
  }
  return { piece, count };
}

/** A break's pose at an age, written into `out` (no allocation): crumble level, tumble steps, drift (px). */
function poseInto(age: number, still: boolean, out: { level: number; tumble: number; drift: number }): { level: number; tumble: number; drift: number } {
  out.tumble = 0;
  out.drift = 0;
  if (still) {
    // Two steps in place: about half gone, then most of it, then nothing.
    out.level = age < 0 ? 0 : age < ROCK_BREAK.stillStepMs ? 1 : age < ROCK_BREAK.stillEndMs ? 3 : 4;
    return out;
  }
  let level = 0;
  for (const t of ROCK_BREAK.crumbleAt) if (age >= t) level++;
  out.level = age >= ROCK_BREAK.breakMs ? 4 : level;
  for (const t of ROCK_BREAK.tumbleAt) if (age >= t) out.tumble++;
  out.drift = (Math.max(0, age) / 1000) * ROCK_BREAK.driftSpeed;
  return out;
}

/**
 * The breaks under way: a pool of `ROCK_BREAK.maxBreaks` slots, each holding up to `maxBreakPixels` pixels in typed
 * arrays made once. A new break past the cap takes the oldest slot. Drawing allocates nothing.
 */
export class BreakPool {
  readonly cap: number;
  private readonly slots: BreakSlot[];
  private readonly px: Int16Array;
  private readonly py: Int16Array;
  private readonly colour: Int32Array;
  private readonly piece: Int8Array;
  /** Each pixel's crumble rank (0..255): the higher, the longer it lasts (inner pixels last longest). */
  private readonly keep: Uint8Array;
  /** Per piece (slot * maxPieces + piece): its middle, drift direction, tumble steps and turn. */
  private readonly cx: Float32Array;
  private readonly cy: Float32Array;
  private readonly dx: Float32Array;
  private readonly dy: Float32Array;
  private readonly turns: Int8Array;
  private readonly run = { colour: -1, x: 0, y: 0, len: 0 };
  private readonly scratch = { level: 0, tumble: 0, drift: 0 };

  constructor(cap: number = ROCK_BREAK.maxBreaks) {
    this.cap = Math.max(1, Math.min(8, Math.floor(cap)));
    this.slots = Array.from({ length: this.cap }, () => ({ live: false, born: 0, still: false, left: 0, top: 0, count: 0, pieces: 0 }));
    const n = this.cap * ROCK_BREAK.maxBreakPixels;
    this.px = new Int16Array(n);
    this.py = new Int16Array(n);
    this.colour = new Int32Array(n);
    this.piece = new Int8Array(n);
    this.keep = new Uint8Array(n);
    const p = this.cap * ROCK_BREAK.maxPieces;
    this.cx = new Float32Array(p);
    this.cy = new Float32Array(p);
    this.dx = new Float32Array(p);
    this.dy = new Float32Array(p);
    this.turns = new Int8Array(p);
  }

  /**
   * A rock breaks at `now`: its sprite's top-left at (`left`, `top`), its pixels off the seams split into pieces. The
   * hash picks each piece's tumble. Returns the slot used and the piece count.
   */
  start(now: number, frame: RockFrame, layout: SeamLayout, index: Int16Array, hash: number, left: number, top: number, still: boolean): { readonly slot: number; readonly pieces: number } {
    let slot = this.slots.findIndex((s) => !s.live);
    if (slot < 0) {
      slot = 0;
      for (let i = 1; i < this.cap; i++) if (this.slots[i]!.born < this.slots[slot]!.born) slot = i;
    }
    const s = this.slots[slot]!;
    const { piece, count } = splitPieces(frame, layout, index);
    const base = slot * ROCK_BREAK.maxBreakPixels;
    const pBase = slot * ROCK_BREAK.maxPieces;
    const sums = new Float64Array(ROCK_BREAK.maxPieces * 3);
    let n = 0;
    const next = stream(hash ^ 0x5bd1e995);
    for (let y = 0; y < frame.h && n < ROCK_BREAK.maxBreakPixels; y++) {
      for (let x = 0; x < frame.w && n < ROCK_BREAK.maxBreakPixels; x++) {
        const k = y * frame.w + x;
        const p = piece[k]!;
        if (p < 0) continue;
        this.px[base + n] = x;
        this.py[base + n] = y;
        this.colour[base + n] = frame.colour[k]!;
        this.piece[base + n] = p;
        sums[p * 3] = sums[p * 3]! + x;
        sums[p * 3 + 1] = sums[p * 3 + 1]! + y;
        sums[p * 3 + 2] = sums[p * 3 + 2]! + 1;
        n++;
      }
    }
    let far = 1;
    for (let p = 0; p < count; p++) {
      const m = sums[p * 3 + 2]! || 1;
      const cx = sums[p * 3]! / m;
      const cy = sums[p * 3 + 1]! / m;
      this.cx[pBase + p] = Math.round(cx);
      this.cy[pBase + p] = Math.round(cy);
      let dx = cx - layout.hubX;
      let dy = cy - layout.hubY;
      const d = Math.hypot(dx, dy);
      if (d < 0.5) [dx, dy] = [Math.cos(p * 2.1), Math.sin(p * 2.1)];
      const k = Math.hypot(dx, dy) || 1;
      this.dx[pBase + p] = dx / k;
      this.dy[pBase + p] = dy / k;
      // One or two tumble steps, either way.
      this.turns[pBase + p] = (next() < 0.5 ? 1 : 2) * (next() < 0.5 ? -1 : 1);
    }
    for (let i = 0; i < n; i++) {
      const p = this.piece[base + i]!;
      const r = Math.hypot(this.px[base + i]! - this.cx[pBase + p]!, this.py[base + i]! - this.cy[pBase + p]!);
      far = Math.max(far, r);
    }
    // Crumbs: a rock wider than 30 px crumbles in 2x2 crumbs, a smaller one in single pixels; outer crumbs go first,
    // with a little scatter so the edge breaks up rather than shrinking evenly (never a dissolve of loose dots).
    const crumb = frame.w > 30 ? 2 : 1;
    const per = Math.ceil(frame.w / crumb);
    const scatter = new Uint8Array(per * Math.ceil(frame.h / crumb));
    for (let k = 0; k < scatter.length; k++) scatter[k] = Math.floor(next() * 256);
    for (let i = 0; i < n; i++) {
      const p = this.piece[base + i]!;
      const bx = Math.floor(this.px[base + i]! / crumb);
      const by = Math.floor(this.py[base + i]! / crumb);
      const r = Math.hypot(bx * crumb + (crumb - 1) / 2 - this.cx[pBase + p]!, by * crumb + (crumb - 1) / 2 - this.cy[pBase + p]!) / far;
      this.keep[base + i] = Math.max(0, Math.min(255, Math.round((1 - Math.min(1, r)) * 205 + (scatter[by * per + bx]! / 255) * 50)));
    }
    s.live = true;
    s.born = now;
    s.still = still;
    s.left = Math.round(left);
    s.top = Math.round(top);
    s.count = n;
    s.pieces = count;
    return { slot, pieces: count };
  }

  /** Breaks under way at `now`. */
  active(now: number): number {
    let n = 0;
    for (const s of this.slots) if (s.live && now - s.born < (s.still ? ROCK_BREAK.stillEndMs : ROCK_BREAK.breakMs)) n++;
    return n;
  }

  /** Pieces alive at `now` (never more than cap x maxPieces). */
  pieces(now: number): number {
    let n = 0;
    for (const s of this.slots) if (s.live && now - s.born < (s.still ? ROCK_BREAK.stillEndMs : ROCK_BREAK.breakMs)) n += s.pieces;
    return n;
  }

  /** The crumble level at an age (0 whole .. 4 gone), the tumble steps taken, and the drift (px). */
  static pose(age: number, still: boolean): { level: number; tumble: number; drift: number } {
    return poseInto(age, still, { level: 0, tumble: 0, drift: 0 });
  }

  /** Draw every break at `now` into the sink, merging runs of one colour on a row. No allocation. */
  draw(now: number, sink: PixelSink): void {
    for (let si = 0; si < this.cap; si++) {
      const s = this.slots[si]!;
      if (!s.live) continue;
      const age = now - s.born;
      const pose = poseInto(age, s.still, this.scratch);
      if (pose.level >= 4) {
        s.live = false;
        continue;
      }
      if (age < 0) continue;
      const base = si * ROCK_BREAK.maxBreakPixels;
      const pBase = si * ROCK_BREAK.maxPieces;
      const threshold = pose.level * 64;
      this.run.colour = -1;
      for (let i = 0; i < s.count; i++) {
        if (this.keep[base + i]! < threshold) continue;
        const p = this.piece[base + i]!;
        const cx = this.cx[pBase + p]!;
        const cy = this.cy[pBase + p]!;
        let x = this.px[base + i]! - cx;
        let y = this.py[base + i]! - cy;
        const steps = Math.min(pose.tumble, Math.abs(this.turns[pBase + p]!));
        if (steps > 0) {
          // An exact rotation on the pixel grid by three shears (every pixel lands once, none doubled or lost).
          const theta = steps * ROCK_BREAK.tumbleStep * Math.sign(this.turns[pBase + p]!);
          const a = -Math.tan(theta / 2);
          const b = Math.sin(theta);
          x = x + Math.round(a * y);
          y = y + Math.round(b * x);
          x = x + Math.round(a * y);
        }
        const ox = Math.round(this.dx[pBase + p]! * pose.drift);
        const oy = Math.round(this.dy[pBase + p]! * pose.drift);
        this.emit(sink, this.colour[base + i]!, s.left + cx + x + ox, s.top + cy + y + oy);
      }
      this.flush(sink);
    }
  }

  private emit(sink: PixelSink, colour: number, x: number, y: number): void {
    const r = this.run;
    if (r.colour === colour && r.y === y && r.x + r.len === x) {
      r.len++;
      return;
    }
    this.flush(sink);
    r.colour = colour;
    r.x = x;
    r.y = y;
    r.len = 1;
  }

  private flush(sink: PixelSink): void {
    const r = this.run;
    if (r.colour >= 0 && r.len > 0) sink.fill(r.colour, r.x, r.y, r.len, 1);
    r.colour = -1;
    r.len = 0;
  }

  clear(): void {
    for (const s of this.slots) s.live = false;
  }
}
