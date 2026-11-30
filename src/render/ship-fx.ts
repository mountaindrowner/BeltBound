/**
 * Ship engine and damage looks (M6-SHIP-FX-01): pure, render-only rules. Nothing here reads or changes the
 * simulation; the scene feeds in what it already draws (throttle, speed share, the brake input, hull share).
 *
 * - Plumes are pixel cells built from a hull's engine profile (art/recipes/engines.json, compiled into the
 *   registry): five palette tones, hard alpha, one cell per logical pixel, never a gradient. Each shape is a
 *   design language (chemical cone, ion needle, shock diamonds, brass beads, bubbles, rings...).
 * - Flicker is a pattern per profile with a period and phase from the hull's seed, on real time.
 * - Boost: a short, subtle flare in the plume only (a little longer, hotter frames, a small pixel ring at the
 *   nozzles) when thrust starts after a rest or the stick goes to full from slow. It is the engines' own rule: it
 *   does not use or move the camera (the camera's speed effects are off, owner 2026-11-30).
 * - Braking: ports (retro jets, side vents, gills, wing flaps or a field emitter) open while the brake is held and
 *   the ship is moving, puff, and close after.
 * - Damage: scorch stage 1 below 60% hull (made stronger in M6-COMBAT-01b: more and darker marks, steady smoke wisps,
 *   a light flicker), stage 2 below 30% (stronger still); lights flicker; dead ships go dark.
 */
import type { FlickerPattern, PlumeShape, RegistryDamage, RegistryEngine } from './asset-registry.ts';

/** Tuning (render-only). Times in real milliseconds. */
export const SHIP_FX = {
  /** The flare: how long, how much longer the plume gets at its peak, and how long its frames run hot. */
  boostMs: 420,
  boostAttackMs: 70,
  boostHoldMs: 120,
  boostLength: 1.35,
  boostHotMs: 220,
  /** The ring at the nozzles: how long it grows. */
  boostRingMs: 200,
  /** Thrust from rest: throttle at or above `boostFromRest` after at least `boostRestMs` idle (at or below `boostIdle`). */
  boostFromRest: 0.3,
  boostIdle: 0.05,
  boostRestMs: 350,
  /** Full stick: throttle at or above this, from below `boostFromThrottle`, below `boostMaxShare` of top speed. */
  boostFullStick: 0.95,
  boostFromThrottle: 0.85,
  boostMaxShare: 0.75,
  boostCooldownMs: 900,
  /** Brake ports: open and close times; the ship must be moving faster than this (units/s) for them to work. */
  panelOpenMs: 90,
  panelCloseMs: 180,
  brakeMinSpeed: 3,
  /** A puff from every port this often while braking (twice as long with Reduce motion), and a burst at the start. */
  puffEveryMs: 55,
  brakeBurst: 2,
  /** Damage stages by hull share. */
  stageOne: 0.6,
  stageTwo: 0.3,
  /** A smoke wisp from the leaks this often (ms) at stage 1 and stage 2 (M6-COMBAT-01b: stage 1 made stronger). */
  smokeOneMs: 90,
  smokeTwoMs: 50,
  /** Every engine and damage particle on screen, shared by all ships (masterplan §14.1: 500 particles in all). */
  particleCap: 160,
  /** Reduce motion: flicker this many times slower, sparks and puffs at this share. */
  reducedFlickerSlow: 3,
  reducedEmission: 0.5,
} as const;

/** Plume cells: 0 is empty, 1..5 index the profile's five colours (fringe .. hottest). */
export interface PlumeCells {
  readonly w: number;
  readonly h: number;
  readonly cells: Uint8Array;
}

/** A small integer hash (deterministic, no state). */
export function hash3(a: number, b: number, c = 0): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Side margin of a plume frame (forks, bubbles and motes spread past the nozzle). */
export const PLUME_PAD = 3;

/** Tone along the plume (5 at the throat, cooling toward the tail). */
function toneAt(t: number): number {
  return t < 0.16 ? 5 : t < 0.4 ? 4 : t < 0.7 ? 3 : 2;
}

/**
 * One plume frame: `length` rows from the nozzle (row 0) backward, `frame` 0..2 for flicker, `hot` for the boost.
 * The frame is `width + 2 * PLUME_PAD` wide (even), centred on a pixel edge so it sits on the nozzle anchor.
 */
export function plumeCells(shape: PlumeShape, width: number, length: number, frame: number, hot: boolean, seed: number): PlumeCells {
  const w = width + PLUME_PAD * 2;
  const h = Math.max(1, Math.round(length));
  const cells = new Uint8Array(w * h);
  const cx = w / 2;
  const hw0 = Math.max(1, width / 2);
  const f = ((frame % 3) + 3) % 3;
  const put = (x: number, y: number, tone: number): void => {
    if (x < 0 || y < 0 || x >= w || y >= h || tone <= 0) return;
    const v = Math.min(5, hot ? tone + 1 : tone);
    cells[y * w + x] = v;
  };
  /** A symmetric row of half-width `hw` (whole pixels), its outer columns a tone down, shifted by `dx`. */
  const row = (y: number, hw: number, tone: number, dx = 0): void => {
    const half = Math.max(1, Math.round(hw));
    for (let k = 0; k < half; k++) {
      const t = k === half - 1 && half >= 2 ? Math.max(1, tone - 1) : tone;
      put(cx - 1 - k + dx, y, t);
      put(cx + k + dx, y, t);
    }
  };
  for (let y = 0; y < h; y++) {
    const t = h <= 1 ? 0 : y / (h - 1);
    const tone = toneAt(t);
    const jag = hash3(y, f, seed) % 4 === 0 ? 1 : 0;
    switch (shape) {
      case 'cone': {
        if (t > 0.82) {
          if ((y + f) % 2 === 0) row(y, 1, 2);
          break;
        }
        const hw = Math.max(1, Math.round(hw0 * (1 - 0.5 * t) - (t > 0.35 ? jag : 0)));
        row(y, hw, tone);
        // A ragged outer flame in the fringe tone along the first half.
        if (t > 0.08 && t < 0.55 && (y + f) % 2 === 0) {
          put(cx - 1 - hw, y, 1);
          put(cx + hw, y, 1);
        }
        break;
      }
      case 'furnace': {
        row(y, Math.max(1, hw0 * (1 - 0.4 * t) - jag), tone);
        if (t > 0.6 && hash3(y, f, seed + 7) % 3 === 0) put(cx + ((hash3(y, f) % (width + 2)) - (width + 2) / 2), Math.min(h - 1, y), 2);
        break;
      }
      case 'sooty': {
        if (t < 0.55) row(y, Math.max(1, hw0 * (1 - 0.7 * t) - (t > 0.3 ? jag : 0)), tone);
        else if ((y + f * 2) % 3 !== 0) {
          // Soot puffs: the fringe tone, a little off the axis.
          const dx = (hash3(Math.floor(y / 2), f, seed) % 3) - 1;
          row(y, 1, 1, dx);
        }
        break;
      }
      case 'needle': {
        const node = (y + 3 * (2 - f)) % Math.max(5, Math.round(h / 2)) === 0;
        if (t > 0.88) row(y, 1, 2);
        else row(y, hw0 >= 2 && t < 0.6 ? hw0 : 1, node ? 5 : tone);
        break;
      }
      case 'seam': {
        const half = Math.max(1, hw0 - (width >= 4 ? 1 : 0));
        row(y, half, y === h - 1 ? 2 : t < 0.3 ? 5 : t < 0.7 ? 4 : 3);
        if ((y + f * 2) % 6 === 0 && t < 0.8) {
          put(cx - half - 1, y, 1);
          put(cx + half, y, 1);
        }
        break;
      }
      case 'diamonds': {
        const period = Math.max(4, Math.round(h / 4));
        const k = y % period;
        let hw = Math.max(1, Math.round(hw0 * (1 - 0.5 * t)));
        if (t > 0.82) {
          if ((y + f) % 2 === 0) row(y, 1, 2);
          break;
        }
        if (k === Math.floor(period / 2)) hw = Math.max(1, hw - 1);
        row(y, hw, tone);
        if (k === 0 && y > 0) {
          row(y, hw + (f === 1 ? 1 : 0), 4);
          row(y, 1, 5);
        }
        break;
      }
      case 'beads': {
        const seg = h >= 8 ? 3 : 2;
        const gap = h >= 8 ? 2 : 1;
        const p = (y + f) % (seg + gap);
        if (y === 0 || p < seg) {
          const edge = p === 0 || p === seg - 1;
          row(y, Math.max(1, Math.round(hw0 * (1 - 0.5 * t)) - (edge && hw0 > 1 ? 1 : 0)), tone);
        }
        break;
      }
      case 'blocks': {
        const side = Math.max(2, Math.round(hw0 * 2));
        const p = y % (side + 1);
        // Square blocks one tone each (from where the block starts), the last row of each dimming on frame 1.
        const blockStart = y - p;
        const blockTone = toneAt(blockStart / Math.max(1, h - 1)) - (p === side - 1 && f === 1 ? 1 : 0);
        if (y === 0 || p < side) row(y, t > 0.7 ? Math.max(1, hw0 - 1) : hw0, Math.max(2, blockTone));
        break;
      }
      case 'bubbles': {
        if (t < 0.35) row(y, Math.max(1, hw0 * (1 - 1.5 * t)), tone);
        break;
      }
      case 'motes': {
        if (t < 0.3) row(y, Math.max(1, hw0 * (1 - 1.5 * t)), tone);
        break;
      }
      case 'rings': {
        row(y, 1, tone);
        if (y > 1 && (y + 2 * (2 - f)) % 5 === 0) {
          const r = Math.round(hw0 + (t < 0.5 ? 1 : 0));
          put(cx - r, y, Math.max(2, tone - 1));
          put(cx + r - 1, y, Math.max(2, tone - 1));
          if (r >= 3) {
            put(cx - r + 1, y - 1, 2);
            put(cx + r - 2, y - 1, 2);
          }
        }
        break;
      }
      case 'ribbon': {
        const amp = Math.min(2, h / 7);
        const dx = y < 2 ? 0 : Math.round(Math.sin(t * Math.PI * 2.2 + f * 2.09) * amp * t);
        row(y, y < 2 ? hw0 + 1 : hw0, tone, dx);
        break;
      }
      case 'fork': {
        if (t < 0.4) row(y, Math.max(1, hw0 * (1 - 0.5 * t)), tone);
        else {
          const o = Math.round((t - 0.4) * hw0 * 2.2) + (f === 1 && t > 0.7 ? 1 : 0);
          put(cx - 1 - o, y, tone);
          put(cx + o, y, tone);
        }
        break;
      }
      case 'wisp': {
        const half = Math.max(1, Math.round(hw0));
        for (let k = 0; k < half; k++) {
          for (const x of [cx - 1 - k, cx + k]) if (t <= 0.25 || (x + y + f) % 2 === 0) put(x, y, Math.max(1, Math.min(4, tone) - 1));
        }
        break;
      }
      case 'prism': {
        const widths = [1, hw0, hw0 + 1, hw0, 1];
        const p = (y + f * 2) % 6;
        if (y === 0) row(y, hw0, 5);
        else if (p < 5) row(y, Math.max(1, Math.round(widths[p]! * (1 - 0.4 * t))), p === 2 ? Math.min(5, tone + 1) : tone);
        break;
      }
    }
  }
  // Bubbles and motes: drifting dots behind a short throat (positions from the frame and seed).
  if (shape === 'bubbles' || shape === 'motes') {
    const n = shape === 'bubbles' ? Math.max(2, Math.round(h / 4)) : Math.max(3, Math.round(h / 3));
    const run = Math.max(1, Math.round(h * 0.7));
    for (let i = 0; i < n; i++) {
      const by = Math.round(h * 0.28) + ((i * (shape === 'bubbles' ? 4 : 3) + f * 2 + (hash3(i, seed) % 3)) % run);
      if (by >= h) continue;
      const tone = Math.max(2, toneAt(by / Math.max(1, h - 1)) - (shape === 'motes' && hash3(i, f, seed) % 2 === 0 ? 1 : 0));
      const span = width + 2;
      const bx = Math.round(cx + ((hash3(i, shape === 'motes' ? f : 0, seed + 3) % span) - span / 2));
      if (shape === 'motes') put(bx, by, tone);
      else if (i % 2 === 0) {
        put(bx, by, tone);
        put(bx - 1, by, tone);
        put(bx, by + 1, Math.max(2, tone - 1));
        put(bx - 1, by + 1, Math.max(2, tone - 1));
      } else {
        // A hollow bubble: four pixels round a gap.
        put(bx, by - 1, tone);
        put(bx - 1, by, tone);
        put(bx + 1, by, tone);
        put(bx, by + 1, Math.max(2, tone - 1));
      }
    }
  }
  // The throat is the hottest row on every shape.
  if (h >= 2) for (let k = 0; k < Math.max(1, Math.round(hw0)); k++) {
    if (cells[cx - 1 - k] !== 0) cells[cx - 1 - k] = 5;
    if (cells[cx + k] !== 0) cells[cx + k] = 5;
  }
  return { w, h, cells };
}

/** The idle glow at a nozzle: one or two rows, no plume. */
export function idleCells(width: number, glow: 1 | 2): PlumeCells {
  const w = width + PLUME_PAD * 2;
  const cells = new Uint8Array(w * glow);
  const cx = w / 2;
  const half = Math.max(1, width / 2);
  for (let k = 0; k < half; k++) {
    const t = k === half - 1 && half >= 2 ? 2 : 3;
    cells[cx - 1 - k] = t;
    cells[cx + k] = t;
  }
  if (glow === 2) for (let k = 0; k < Math.max(1, half - 1); k++) {
    cells[w + cx - 1 - k] = 2;
    cells[w + cx + k] = 2;
  }
  return { w, h: glow, cells };
}

/** The flicker frame (0..2) and a length factor at real time `ms`. Reduce motion slows it and keeps the length. */
export function flicker(pattern: FlickerPattern, periodMs: number, seed: number, ms: number, reduced: boolean): { frame: number; length: number } {
  const period = Math.max(16, periodMs) * (reduced ? SHIP_FX.reducedFlickerSlow : 1);
  const phase = (seed % 997) / 997;
  const k = Math.floor(ms / period + phase * 3);
  const seq = [0, 1, 2, 1];
  switch (pattern) {
    case 'steady':
    case 'shimmer':
      return { frame: pattern === 'steady' ? seq[((k % 4) + 4) % 4]! : ((k % 3) + 3) % 3, length: 1 };
    case 'flutter':
      return { frame: hash3(k, seed) % 3, length: reduced ? 1 : 0.9 + 0.05 * (hash3(k, seed, 2) % 3) };
    case 'sputter':
      return { frame: hash3(k, seed) % 3, length: reduced ? 1 : hash3(k, seed, 5) % 7 === 0 ? 0.55 : 0.95 + 0.05 * (hash3(k, seed, 2) % 2) };
    case 'pulse': {
      const p = (ms / (period * 3) + phase) % 1;
      return { frame: Math.floor(p * 3) % 3, length: reduced ? 1 : 0.82 + 0.18 * Math.sin(p * Math.PI * 2) };
    }
  }
}

/** The boost's length factor and whether its frames run hot, `age` ms after it started (null: none). */
export function boostShape(age: number | null): { length: number; hot: boolean; ring: number | null } {
  if (age === null || age < 0 || age >= SHIP_FX.boostMs) return { length: 1, hot: false, ring: null };
  const peak = SHIP_FX.boostLength - 1;
  let k: number;
  if (age < SHIP_FX.boostAttackMs) k = age / SHIP_FX.boostAttackMs;
  else if (age < SHIP_FX.boostHoldMs) k = 1;
  else {
    const t = (age - SHIP_FX.boostHoldMs) / (SHIP_FX.boostMs - SHIP_FX.boostHoldMs);
    k = 1 - t * t * (3 - 2 * t);
  }
  return { length: 1 + peak * k, hot: age < SHIP_FX.boostHotMs, ring: age < SHIP_FX.boostRingMs ? age / SHIP_FX.boostRingMs : null };
}

/** Pixel length of one nozzle's plume (0: show the idle glow or nothing). */
export function plumeLength(engine: Pick<RegistryEngine, 'length'>, scale: number, throttle: number, boost: number, flick: number): number {
  const th = Number.isFinite(throttle) ? Math.max(0, Math.min(1, throttle)) : 0;
  if (th <= 0.02) return 0;
  return Math.max(2, Math.round(engine.length * scale * (0.3 + 0.7 * th) * boost * flick));
}

/** The longest plume a profile can show (its sheet is built this tall). */
export function maxPlume(engine: Pick<RegistryEngine, 'length' | 'nozzles'>): number {
  const scale = Math.max(1, ...engine.nozzles.map((n) => n.scale));
  return Math.ceil(engine.length * scale * SHIP_FX.boostLength * 1.05) + 1;
}

/** Per-ship engine memory (render-only). */
export interface DriveFx {
  /** Ms since the boost started, or null. */
  readonly boostAge: number | null;
  readonly cooldown: number;
  readonly prevThrottle: number;
  /** How long the throttle has been idle (ms, capped). */
  readonly idleMs: number;
  readonly braking: boolean;
  /** 0 closed .. 1 open. */
  readonly panel: number;
  /** Ms since braking started (while braking). */
  readonly brakeAge: number;
  /** Emission clock for the brake puffs (ms). */
  readonly puffClock: number;
}

export const REST_DRIVE: DriveFx = { boostAge: null, cooldown: 0, prevThrottle: 0, idleMs: 10_000, braking: false, panel: 0, brakeAge: 0, puffClock: 0 };

export interface DriveInput {
  readonly throttle: number;
  /** Speed as a share of top speed. */
  readonly share: number;
  /** Brake held and the ship moving faster than `brakeMinSpeed`. */
  readonly braking: boolean;
  readonly dtMs: number;
  /** A surge seen from outside (ships with no throttle, read from their motion): flare now. */
  readonly surge: boolean;
  readonly reducedMotion: boolean;
}

export interface DriveStep {
  readonly fx: DriveFx;
  readonly boostStarted: boolean;
  readonly brakeStarted: boolean;
  /** Puffs to emit from every port this frame. */
  readonly puffs: number;
}

export function stepDrive(fx: DriveFx, input: DriveInput): DriveStep {
  const dt = Math.max(0, Math.min(100, Number.isFinite(input.dtMs) ? input.dtMs : 0));
  const throttle = Number.isFinite(input.throttle) ? Math.max(0, Math.min(1, input.throttle)) : 0;
  let boostAge = fx.boostAge === null ? null : fx.boostAge + dt;
  if (boostAge !== null && boostAge >= SHIP_FX.boostMs) boostAge = null;
  let cooldown = Math.max(0, fx.cooldown - dt);
  let boostStarted = false;
  const share = Number.isFinite(input.share) ? input.share : 1;
  const fromRest = throttle >= SHIP_FX.boostFromRest && fx.idleMs >= SHIP_FX.boostRestMs;
  const fullStick = throttle >= SHIP_FX.boostFullStick && fx.prevThrottle < SHIP_FX.boostFromThrottle && share < SHIP_FX.boostMaxShare;
  if ((input.surge || fromRest || fullStick) && cooldown <= 0 && !input.braking) {
    boostAge = 0;
    cooldown = SHIP_FX.boostCooldownMs;
    boostStarted = true;
  }
  const idleMs = throttle <= SHIP_FX.boostIdle ? Math.min(10_000, fx.idleMs + dt) : throttle >= SHIP_FX.boostFromRest ? 0 : fx.idleMs;
  const brakeStarted = input.braking && !fx.braking;
  const panel = input.braking ? Math.min(1, fx.panel + dt / SHIP_FX.panelOpenMs) : Math.max(0, fx.panel - dt / SHIP_FX.panelCloseMs);
  const every = SHIP_FX.puffEveryMs * (input.reducedMotion ? 2 : 1);
  let puffClock = input.braking ? fx.puffClock + dt : 0;
  let puffs = brakeStarted ? SHIP_FX.brakeBurst : 0;
  while (input.braking && puffClock >= every) {
    puffClock -= every;
    puffs++;
  }
  return {
    fx: { boostAge, cooldown, prevThrottle: throttle, idleMs, braking: input.braking, panel, brakeAge: input.braking ? (fx.braking ? fx.brakeAge + dt : 0) : 0, puffClock },
    boostStarted,
    brakeStarted,
    puffs: Math.min(puffs, 4),
  };
}

/** Damage stage from the hull share: 0 whole, 1 below 60%, 2 below 30%. */
export function damageStage(hullShare: number): 0 | 1 | 2 {
  const s = Number.isFinite(hullShare) ? hullShare : 1;
  return s < SHIP_FX.stageTwo ? 2 : s < SHIP_FX.stageOne ? 1 : 0;
}

/** Whether a hurt ship's lights are out this instant (a brownout flicker); a dead ship's always are. */
export function lightsOut(stage: 0 | 1 | 2, dead: boolean, seed: number, ms: number, reduced: boolean): boolean {
  if (dead) return true;
  if (stage === 0) return false;
  const k = Math.floor(ms / 70);
  const h = hash3(k, seed, 11);
  // Stage 1 (M6-COMBAT-01b, stronger): a light brownout flicker about one beat in nine; none with Reduce motion.
  if (stage === 1) return !reduced && h % 9 === 0;
  return reduced ? h % 31 === 0 : h % 6 === 0 || (h % 11 === 0 && hash3(k - 1, seed, 11) % 6 === 0);
}

/** Unpack a damage map's pixel lists (see RegistryDamage). */
export function decodeDamage(d: RegistryDamage): { scorch: [number, number, number, string][]; lights: [number, number, string][] } {
  const scorch = d.scorch === '' ? [] : d.scorch.split(';').map((p) => {
    const [x, y, s, c] = p.split(',').map(Number) as [number, number, number, number];
    return [x, y, s, d.colours[c]!] as [number, number, number, string];
  });
  const lights = d.lights === '' ? [] : d.lights.split(';').map((p) => {
    const [x, y, c] = p.split(',').map(Number) as [number, number, number];
    return [x, y, d.colours[c]!] as [number, number, string];
  });
  return { scorch, lights };
}

/**
 * The look a ship's hull sprite takes: scorch stage and lights. `null` stage-0-lit means the atlas frame itself.
 */
export function hullVariant(stage: 0 | 1 | 2, out: boolean): string | null {
  return stage === 0 && !out ? null : `s${stage}${out ? 'x' : ''}`;
}

/** Hex colour to 0xRRGGBB. */
export function hexToInt(hex: string): number {
  return parseInt(hex.slice(1), 16);
}
