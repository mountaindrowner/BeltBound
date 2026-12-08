import { MAGIC_VIOLET } from './magic-palette.ts';

/**
 * Hit and kill juice (M7-COMBAT-FEEL, item 2 of docs/design/combat-active-2026-12.md). Presentation only: nothing here
 * reads or writes a game rule. flight-scene.ts calls these pure helpers and draws what they return.
 *
 * - **Hitstop:** a big hit (a railgun slug, a plasma lance's first burn of a burst, a crit, a part broken) holds the
 *   drawn frame for two or three frames. The simulation keeps stepping underneath (the scene only skips drawing), so a
 *   fight runs the same with it on or off. Off under Reduce motion and with Screen effects off; at most one in
 *   `HITSTOP.gapMs`, so a fast fight does not stutter.
 * - **Kills:** hull chunks that drift slowly out of the wreck and fade in steps (whole pixels, palette colours), a
 *   harder shake and a short kick away from the blast. Fewer chunks under Reduce motion or with Screen effects off,
 *   and a hard cap on chunks alive at once, so a phone never draws many.
 * - **Your killing shot:** a short bright mark on the kill, a four-point glint with a white core, and a line back
 *   along the shot for a moment. Under Reduce motion it is drawn still (no growing core, no line).
 *
 * A "crit": the game has no critical-hit rule, so a single tick's hit that takes `critShare` or more of the hostile's
 * whole shield and hull is drawn as one.
 */

export const HITSTOP = {
  /** Frames held for a heavy gun's hit (a railgun slug, a plasma lance). */
  heavyFrames: 2,
  /** Frames held for a crit or a part broken. */
  bigFrames: 3,
  /** At most one hold in this long (ms). */
  gapMs: 350,
  /** A plasma lance burns every tick: only the first burn after this long quiet holds (ms). */
  burstQuietMs: 500,
  /** A hit that takes this share (permille) of the hostile's full shield plus hull in one tick is a crit. */
  critShare: 125,
} as const;

export type BigHit = 'rail' | 'plasma' | 'crit' | 'part';

/** The guns that make a heavy hit, by module (and their editions). */
export function heavyGun(module: string): 'rail' | 'plasma' | null {
  const base = module.replace(/\.(efficient|heavy|precision)$/, '');
  return base === 'module.weapon.railgun-mk1' ? 'rail' : base === 'module.weapon.plasma-lance-mk1' ? 'plasma' : null;
}

/**
 * What kind of big hit a hostile took this tick, or null: `byGun` is what each of your fitted guns put into it (the
 * HostileHit event's `guns`), `modules` your fitted guns' modules by the same index, `dealt` the hit's shield plus hull
 * (milli-points), `full` the hostile's full shield plus hull (milli-points).
 */
export function bigHitOf(byGun: readonly number[] | undefined, modules: readonly string[], dealt: number, full: number): BigHit | null {
  if (Number.isFinite(dealt) && Number.isFinite(full) && full > 0 && dealt * 1000 >= full * HITSTOP.critShare) return 'crit';
  let plasma = false;
  for (let i = 0; i < (byGun?.length ?? 0); i++) {
    if ((byGun![i] ?? 0) <= 0) continue;
    const kind = heavyGun(modules[i] ?? '');
    if (kind === 'rail') return 'rail';
    if (kind === 'plasma') plasma = true;
  }
  return plasma ? 'plasma' : null;
}

/** The hitstop memory: when the last hold began and when a plasma lance last burned (ms, real time). */
export interface HitstopMemory {
  readonly lastAt: number;
  readonly plasmaAt: number;
}

export const NO_HITSTOP: HitstopMemory = { lastAt: -Infinity, plasmaAt: -Infinity };

/** Whether a big hit at `now` holds the frame, and for how many frames; with the new memory. Pure. */
export function hitstop(memory: HitstopMemory, kind: BigHit | null, now: number, settings: { readonly reducedMotion: boolean; readonly screenEffects: boolean }): { readonly memory: HitstopMemory; readonly frames: number } {
  if (kind === null || !Number.isFinite(now)) return { memory, frames: 0 };
  const plasmaAt = kind === 'plasma' ? now : memory.plasmaAt;
  const quietBurst = kind !== 'plasma' || now - memory.plasmaAt >= HITSTOP.burstQuietMs;
  if (settings.reducedMotion || !settings.screenEffects || !quietBurst || now - memory.lastAt < HITSTOP.gapMs) return { memory: { ...memory, plasmaAt }, frames: 0 };
  return { memory: { lastAt: now, plasmaAt }, frames: kind === 'crit' || kind === 'part' ? HITSTOP.bigFrames : HITSTOP.heavyFrames };
}

// ---------- Kill debris ----------

/** One hull chunk drifting out of a wreck: world position, velocity (u/s), age and life (s), size and colour. */
export interface DriftChunk {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  readonly life: number;
  readonly w: number;
  readonly h: number;
  readonly colour: number;
}

export const KILL_DEBRIS = {
  /** Chunks a kill throws: full, and with Reduce motion or Screen effects off. */
  count: 14,
  fewCount: 7,
  /** Chunks alive at once, across every kill (a phone budget). */
  cap: 48,
  /** Outward drift speed (u/s): slow, so they hang in the shot. */
  minSpeed: 8,
  maxSpeed: 26,
  /** Seconds each lives. */
  minLife: 2.2,
  maxLife: 3.4,
  /** Drag per second (share of speed kept). */
  keepPerSecond: 0.6,
} as const;

/** Hull plate colours (the explosion's plates) and a hot edge or two. */
const CHUNK_COLOURS = [0x6c7a93, 0xa7bbc4, 0x435a73, 0xd7e0de, 0x883a47, 0xe2ad58] as const;

/**
 * The chunks a kill at (x, y) throws, carrying the wreck's own drift (vx, vy) and a slow fan outward. A fixed pattern
 * turned by `seed`, so kills look alike in kind but not identical. Pure.
 */
export function killDebris(x: number, y: number, vx: number, vy: number, seed: number, few: boolean): DriftChunk[] {
  const n = few ? KILL_DEBRIS.fewCount : KILL_DEBRIS.count;
  const turn = ((Number.isFinite(seed) ? Math.abs(Math.floor(seed)) : 0) % 360) * (Math.PI / 180);
  const carry = (v: number): number => (Number.isFinite(v) ? Math.max(-60, Math.min(60, v)) * 0.5 : 0);
  const out: DriftChunk[] = [];
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2 + ((i * 37) % 7) / 14;
    const k = ((i * 53) % 11) / 10;
    const speed = KILL_DEBRIS.minSpeed + (KILL_DEBRIS.maxSpeed - KILL_DEBRIS.minSpeed) * k;
    const big = i % 4 === 0;
    out.push({
      x: Math.round(x),
      y: Math.round(y),
      vx: Math.cos(a) * speed + carry(vx),
      vy: Math.sin(a) * speed + carry(vy),
      age: 0,
      life: KILL_DEBRIS.minLife + (KILL_DEBRIS.maxLife - KILL_DEBRIS.minLife) * (((i * 29) % 9) / 8),
      w: big ? 3 : i % 3 === 0 ? 1 : 2,
      h: big ? 2 : i % 3 === 0 ? 1 : 2,
      colour: CHUNK_COLOURS[i % CHUNK_COLOURS.length]!,
    });
  }
  return out;
}

/** Adds a kill's chunks, dropping the oldest past the cap. */
export function addChunks(alive: readonly DriftChunk[], fresh: readonly DriftChunk[]): DriftChunk[] {
  const all = [...alive, ...fresh];
  return all.length > KILL_DEBRIS.cap ? all.slice(all.length - KILL_DEBRIS.cap) : all;
}

/** One frame of drift: moves and slows each chunk, ages it, and drops the dead. Mutates the chunks it keeps. */
export function stepChunks(chunks: readonly DriftChunk[], dtMs: number): DriftChunk[] {
  const dt = Number.isFinite(dtMs) && dtMs > 0 ? Math.min(dtMs, 100) / 1000 : 0;
  const keep = Math.pow(KILL_DEBRIS.keepPerSecond, dt);
  const out: DriftChunk[] = [];
  for (const c of chunks) {
    c.age += dt;
    if (c.age >= c.life) continue;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= keep;
    c.vy *= keep;
    out.push(c);
  }
  return out;
}

/** A chunk's opacity: full, then fading in three flat steps over its last half (no smooth ramp). */
export function chunkAlpha(age: number, life: number): number {
  if (!(life > 0) || !Number.isFinite(age)) return 0;
  const t = age / life;
  return t < 0.5 ? 1 : t < 0.7 ? 0.75 : t < 0.88 ? 0.5 : t < 1 ? 0.25 : 0;
}

/** A chunk turns as it drifts: its long side swaps every so often (whole pixels, no rotation); still under Reduce motion. */
export function chunkSize(c: Pick<DriftChunk, 'w' | 'h' | 'age'>, still: boolean): { readonly w: number; readonly h: number } {
  if (still || c.w === c.h) return { w: c.w, h: c.h };
  return Math.floor(c.age * 3) % 2 === 0 ? { w: c.w, h: c.h } : { w: c.h, h: c.w };
}

// ---------- The kill's camera ----------

/** The kill's shake (amplitude in pixels, ms): harder than a hit's. Off under Reduce motion (the scene's shake rule). */
export const KILL_SHAKE = { amp: 4, ms: 380 } as const;

/**
 * The kill's kick: the view shoved away from the blast by up to `px` pixels for `ms`, easing back, in whole pixels.
 * Off under Reduce motion and with Screen effects off (the heavy gun's kick rule). `since` in ms.
 */
export function killKick(since: number, angle: number, still: boolean, screenEffects: boolean): { readonly x: number; readonly y: number } {
  const ms = 140;
  const px = 3;
  if (still || !screenEffects || !Number.isFinite(since) || since < 0 || since >= ms || !Number.isFinite(angle)) return { x: 0, y: 0 };
  const k = Math.round(px * (1 - since / ms));
  return { x: Math.round(-Math.cos(angle) * k) + 0, y: Math.round(-Math.sin(angle) * k) + 0 };
}

// ---------- Your killing shot ----------

export interface MarkRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly colour: number;
}

/** How long the kill mark shows (ms). */
export const KILL_MARK_MS = 320;

/**
 * Your killing shot's mark at the kill, relative to its centre: a four-point glint (pale gold arms on a dark rim, a
 * white core) that flares out and shrinks back over KILL_MARK_MS. Still (Reduce motion): one steady size. Empty once
 * done. Pure.
 */
export function killMark(ageMs: number, still: boolean): MarkRect[] {
  if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs >= KILL_MARK_MS) return [];
  const t = ageMs / KILL_MARK_MS;
  const arm = still ? 6 : Math.max(2, Math.round(9 * (t < 0.25 ? 0.6 + t * 1.6 : 1 - (t - 0.25) / 0.75 * 0.75)));
  const lit = still || t < 0.6 ? 0xffe1a0 : MAGIC_VIOLET[4];
  const rims: MarkRect[] = [
    { x: -arm - 1, y: -1, w: arm * 2 + 3, h: 3, colour: 0x080d19 },
    { x: -1, y: -arm - 1, w: 3, h: arm * 2 + 3, colour: 0x080d19 },
  ];
  const arms: MarkRect[] = [
    { x: -arm, y: 0, w: arm * 2 + 1, h: 1, colour: lit },
    { x: 0, y: -arm, w: 1, h: arm * 2 + 1, colour: lit },
  ];
  const core = still || t >= 0.5 ? [{ x: 0, y: 0, w: 1, h: 1, colour: 0xffffff }] : [{ x: -1, y: -1, w: 3, h: 3, colour: 0xffffff }];
  return [...rims, ...arms, ...core];
}

/** The shot line's opacity back to your ship (`ageMs` after the kill): bright for a moment, none under Reduce motion. */
export function shotLineAlpha(ageMs: number, still: boolean): number {
  if (still || !Number.isFinite(ageMs) || ageMs < 0 || ageMs >= 140) return 0;
  return ageMs < 50 ? 1 : 0.5;
}

// ---------- The clean dodge's cue ----------

/** How long the dodge's whoosh streaks show (ms). */
export const DODGE_CUE_MS = 300;

/**
 * The clean dodge's streaks (M7-COMBAT-FEEL item 1): three short pale lines trailing the hull, back along its motion
 * (`angle` the way it moves), spread across it, shortening as they fade, plus one ring flash on the first frames
 * (none under Reduce motion or with Screen effects off). Offsets in whole pixels from the ship's centre.
 */
export function dodgeStreaks(ageMs: number, angle: number, radius: number, still: boolean, screenEffects: boolean): { readonly lines: readonly { x0: number; y0: number; x1: number; y1: number; alpha: number }[]; readonly ring: number | null } {
  if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs >= DODGE_CUE_MS || !Number.isFinite(angle)) return { lines: [], ring: null };
  const t = ageMs / DODGE_CUE_MS;
  const r = Math.max(4, Math.round(Number.isFinite(radius) ? radius : 8));
  const bx = -Math.cos(angle);
  const by = -Math.sin(angle);
  const px = -by;
  const py = bx;
  const alpha = t < 0.4 ? 1 : t < 0.7 ? 0.66 : 0.33;
  const length = Math.max(3, Math.round((still ? 10 : 16) * (1 - t * 0.6)));
  const lines = [-1, 0, 1].map((k) => {
    const sx = bx * (r + 2) + px * k * Math.round(r * 0.6);
    const sy = by * (r + 2) + py * k * Math.round(r * 0.6);
    const l = k === 0 ? length : Math.round(length * 0.7);
    return { x0: Math.round(sx), y0: Math.round(sy), x1: Math.round(sx + bx * l), y1: Math.round(sy + by * l), alpha };
  });
  return { lines, ring: !still && screenEffects && ageMs < 70 ? r + 3 : null };
}
