import { SIM_HZ } from './clock.ts';
import type { Content, EnemyDef } from './content-types.ts';
import type { EnemyState, GameEvent, GameState } from './state.ts';

/**
 * Dodge through the telegraph (M7-COMBAT-FEEL, item 1 of docs/design/combat-active-2026-12.md). A hostile charges for
 * 0.7 s before each volley (the charge telegraph, `CYCLE.charge` in src/domain/combat.ts). For the last
 * `DODGE.windowTicks` (0.4 s) of the charge it has **locked** on you: it fires down the line it saw at the lock, leading
 * you by the way you were moving then. Change how you cross that line before it fires and the whole volley (every
 * shot of that firing phase) misses.
 *
 * The rule, judged on the tick the volley would start:
 * - **At the lock** (the window opens) the hostile notes your speed across its line of fire (signed, in 5 u/s steps).
 * - **When it fires** you are moving across its line at `crossAtLeast` u/s or more, and at least `changeAtLeast` u/s
 *   more that way than at the lock (starting to slide, or reversing a slide). Real lateral motion that changed in the
 *   window: drifting, or holding an orbit at the same speed across, does not count; it led you.
 * - **And you made it happen:** STRAFE fired inside the window (from the lock to `strafeLeadTicks` before the volley,
 *   so the kick has carried the hull clear), or the stick pushed hard (`throttleAtLeast` of full thrust) as it fires
 *   (a boost).
 *
 * Tuning (src/domain/flight.ts handling, so a normal player can do it on purpose): STRAFE kicks 100 to 120 u/s across
 * the nose, so a kick anywhere in the window passes with the nose roughly on the hostile; a kick well before the lock
 * does not (you are already sliding when it locks, and it leads you). A Kestrel (no side thrusters), nose on the
 * raider and at rest, turns first: full stick sideways reaches 35 u/s across after about 12 ticks, so a push started
 * from the glow up to about 0.27 s into it passes; one started at the lock is too late. The volley's shots still fly
 * and go past (`ShotMissed`). Missiles home and are not dodged this way.
 *
 * Ordinary hostiles only: a boss's charge has its own telegraph (a danger ring or a ram lane) and its own answer.
 *
 * No new saved field: the note is kept in the hostile's `rammedTick`, which only a boss's ram phase uses (its last
 * contact). For any other hostile the field holds `lock tick - code` (code 0 to 32: the speed across in 5 u/s steps
 * from -80 to +80), written on every lock tick while it attacks you, and then the volley's first tick once a clean
 * dodge is judged. Every value is at or before the current tick and above 0 (0 is never), so the save codec's timer
 * check holds and a reload mid-charge judges the same. An older value is at least 108 ticks back, outside the codes.
 */
export const DODGE = {
  /** The lock: the last 12 ticks (0.4 s) of the charge. */
  windowTicks: 12,
  /** Across its line at least this fast when it fires (u/s). */
  crossAtLeast: 35,
  /** And at least this much faster that way than at the lock (u/s). */
  changeAtLeast: 30,
  /** A STRAFE counts from the lock until this many ticks (0.1 s) before the volley. */
  strafeLeadTicks: 3,
  /** A push counts at this share of full thrust or more as it fires (a boost). */
  throttleAtLeast: 0.8,
} as const;

/** The lock note's steps: 5 u/s each, 16 either side of still (±80 u/s; faster reads as the end step). */
const NOTE_STEP = 5;
const NOTE_SIDE = 16;

/**
 * The ship's speed across the line from `from` to it (u/s), signed: positive one way round, negative the other. Its own
 * velocity only, as the hit roll's `crossingSpeed` (src/domain/accuracy.ts) takes it. NaN reads as still.
 */
export function signedCrossing(from: { readonly x: number; readonly y: number }, ship: { readonly x: number; readonly y: number; readonly vx: number; readonly vy: number }): number {
  const dx = ship.x - from.x;
  const dy = ship.y - from.y;
  const d = Math.hypot(dx, dy);
  if (!(d > 0) || !Number.isFinite(d)) return 0;
  const vx = Number.isFinite(ship.vx) ? ship.vx : 0;
  const vy = Number.isFinite(ship.vy) ? ship.vy : 0;
  return (vx * dy - vy * dx) / d + 0;
}

/** The ticks of a charge (cycle numbers) where the lock falls and the volley starts; null when the charge is too short. */
export function dodgeWindow(rhythm: { readonly charge: number }): { readonly lock: number; readonly fire: number } | null {
  const lock = rhythm.charge - DODGE.windowTicks;
  return lock >= 1 ? { lock, fire: rhythm.charge } : null;
}

/** Whether this hostile's charge can be dodged this way at all (an ordinary hostile, not a boss). */
export function dodgeable(def: Pick<EnemyDef, 'boss'>): boolean {
  return def.boss === null;
}

/** The tick the ship last fired STRAFE (from its cooldown), or null if it has none or never has. */
export function strafeTick(content: Content, state: GameState): number | null {
  const thrusters = content.hulls.get(state.hullId)?.strafe ?? null;
  if (thrusters === null || state.systems.strafe.side === null) return null;
  return state.systems.strafe.readyTick - Math.round(thrusters.cooldownSeconds * SIM_HZ);
}

/**
 * The judgement on the volley's first tick: whether the ship has crossed the line cleanly. `atLock` is its signed speed
 * across the line as noted at the lock, `crossing` its signed speed across the line now, `strafedAt` the tick of its
 * last STRAFE (or null), `throttle` the share of thrust it is applying now. Pure.
 */
export function cleanDodge(atLock: number, crossing: number, lockTick: number, fireTick: number, strafedAt: number | null, throttle: number): boolean {
  if (!Number.isFinite(crossing) || !Number.isFinite(atLock) || Math.abs(crossing) < DODGE.crossAtLeast) return false;
  const way = crossing < 0 ? -1 : 1;
  if ((crossing - atLock) * way < DODGE.changeAtLeast) return false;
  const kicked = strafedAt !== null && Number.isFinite(strafedAt) && strafedAt >= lockTick && strafedAt <= fireTick - DODGE.strafeLeadTicks;
  const pushed = Number.isFinite(throttle) && throttle >= DODGE.throttleAtLeast;
  return kicked || pushed;
}

/** The note for a speed across the line at the lock: 0 to 32 (NaN reads as still). */
export function noteCode(crossing: number): number {
  const step = Number.isFinite(crossing) ? Math.round(crossing / NOTE_STEP) : 0;
  return Math.max(-NOTE_SIDE, Math.min(NOTE_SIDE, step)) + NOTE_SIDE;
}

/** The speed across the line noted at this charge's lock (to its 5 u/s step), or null when nothing was noted then. */
export function lockNote(enemy: Pick<EnemyState, 'rammedTick'>, lockTick: number): number | null {
  if (enemy.rammedTick <= 0) return null;
  const code = lockTick - enemy.rammedTick;
  return code >= 0 && code <= NOTE_SIDE * 2 ? (code - NOTE_SIDE) * NOTE_STEP + 0 : null;
}

/**
 * One tick of the dodge for a hostile attacking the player's ship (called after it has moved, before it fires). On the
 * lock tick it notes how fast the ship crosses its line; on the volley's first tick, while `engaging` (working, in the
 * fight, nothing in the way), it judges the dodge, marks the volley spent and says so (`VolleyDodged`). Pure.
 */
export function stepDodge(content: Content, state: GameState, def: Pick<EnemyDef, 'boss'>, enemy: EnemyState, rhythm: { readonly charge: number }, engaging: boolean, events: GameEvent[]): EnemyState {
  if (!dodgeable(def)) return enemy;
  const w = dodgeWindow(rhythm);
  if (w === null) return enemy;
  if (enemy.cycle === w.lock) {
    const note = state.tick - noteCode(signedCrossing(enemy, state.ship));
    return note >= 1 ? { ...enemy, rammedTick: note } : enemy;
  }
  if (enemy.cycle === w.fire && engaging) {
    const lockTick = state.tick - (w.fire - w.lock);
    const atLock = lockNote(enemy, lockTick);
    if (atLock === null) return enemy;
    const crossing = signedCrossing(enemy, state.ship);
    if (!cleanDodge(atLock, crossing, lockTick, state.tick, strafeTick(content, state), state.ship.throttle)) return enemy;
    events.push({ type: 'VolleyDodged', enemy: enemy.id, side: crossing < 0 ? 'left' : 'right' });
    return { ...enemy, rammedTick: state.tick };
  }
  return enemy;
}

/** Whether this firing phase's volley was dodged cleanly: every shot of it misses. `cycle` is in the firing phase. */
export function volleyDodged(def: Pick<EnemyDef, 'boss'>, enemy: Pick<EnemyState, 'cycle' | 'rammedTick'>, rhythm: { readonly charge: number }, tick: number): boolean {
  // 0 is "never": a note is always written at tick 1 or later.
  if (!dodgeable(def) || enemy.cycle < rhythm.charge || enemy.rammedTick <= 0) return false;
  return enemy.rammedTick === tick - (enemy.cycle - rhythm.charge);
}

/** For the telegraph (render, HUD): the hostile has locked and the dodge window is open now. */
export function lockedOn(def: Pick<EnemyDef, 'boss'>, enemy: Pick<EnemyState, 'cycle' | 'mode'>, rhythm: { readonly charge: number }): boolean {
  const w = dodgeable(def) ? dodgeWindow(rhythm) : null;
  return w !== null && enemy.mode === 'attack' && enemy.cycle >= w.lock && enemy.cycle < w.fire;
}
