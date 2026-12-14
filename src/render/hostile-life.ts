/**
 * Ship life cues for a hostile (M7-SHIP-LIFE-POLISH): what a raider's moving parts read each frame, from the hostile
 * state the scene already has. Render only and read only: nothing here touches game state, and nothing new is saved.
 *
 * The player's ship reads its cues in src/render/flight-scene.ts (playerLifeCues). A hostile has less state, so:
 * - speed share and weapons hot (on the attack), as before (M7-SHIP-LIFE-V2);
 * - the Arcshell refilling: its shield rose since the last frame and is below its full shield, held a moment (shields
 *   rise in 30 Hz ticks, frames come faster), the same rule as the player's; the shell breaking: it fell to nothing;
 * - a missile launched this frame (a `MissileLaunched` event from it, gathered by the scene);
 * - gun recoil is not a cue here: the scene calls ShipFx.fired on the tick it draws a bolt leaving the hostile's gun;
 * - heat and cargo stay at their neutral 0: a hostile has no heat bar and no hold in the simulation;
 * - a strafe kick (M7-AI-FLIGHT): a hostile with side thrusters kicks sideways now and then; its thrusters' ready tick
 *   moving on is the kick, and its side gives the side puffs (`strafeKick`), as the player's STRAFE does.
 * Pure and allocation-light (one small object per hostile per frame, like the cue object it replaces).
 */
import type { LifeCues } from './ship-life.ts';

/** How long a shield's rise counts as refilling (it rises once per tick); the player's rule (LIFE_CHARGE_HOLD_MS). */
export const HOSTILE_CHARGE_HOLD_MS = 400;

/** What the scene remembers per hostile between frames (render memory only). */
export interface HostileLifeMemory {
  /** Its shield last frame (milli-points; -1 before the first frame), and how long the refill cue still holds. */
  shield: number;
  chargeMs: number;
  /** Its side thrusters' ready tick last frame (-1 before the first frame): a new one is a strafe kick (M7-AI-FLIGHT). */
  strafeReady: number;
}

export function hostileLifeMemory(): HostileLifeMemory {
  return { shield: -1, chargeMs: 0, strafeReady: -1 };
}

/**
 * How a hostile's engines read (M7-AI-FLIGHT). A hostile flying a hull keeps its flight like the player's ship
 * (src/domain/hostile-flight.ts): the plume follows the thrust it applied, the parts read its real velocity, and its
 * heading turns as it turns, so the life rig's thrust, turn and brake cues come from what it did, not a guess. A ship
 * that does not fly (no flight kept) reads as before: the plume from its speed share, its velocity from how it moved.
 */
export function hostileDrive(flown: boolean, enemy: { readonly vx: number; readonly vy: number; readonly throttle: number }, measured: { readonly share: number; readonly vx: number; readonly vy: number }): { throttle: number; vx: number; vy: number } {
  if (!flown) return { throttle: measured.share > 0.05 ? 0.35 + 0.65 * measured.share : 0, vx: measured.vx, vy: measured.vy };
  const thrust = Number.isFinite(enemy.throttle) ? Math.max(0, Math.min(1, enemy.throttle)) : 0;
  return { throttle: thrust > 0.05 ? 0.35 + 0.65 * thrust : 0, vx: enemy.vx, vy: enemy.vy };
}

/** What the scene reads off a hostile this frame. */
export interface HostileLifeRead {
  /** Speed as a share of its top speed, and whether it is on the attack (weapons hot). */
  readonly share: number;
  readonly attacking: boolean;
  /** Its shield now and full (milli-points). */
  readonly shield: number;
  readonly shieldMax: number;
  /** A missile left it since the last frame. */
  readonly launched: boolean;
  /** Disabled (engines and guns down): no cue but its speed. */
  readonly dead: boolean;
  /** Its side thrusters (M7-AI-FLIGHT): the tick they are ready again and the last kick's side; a new tick is a kick. */
  readonly strafeReadyTick?: number;
  readonly strafeSide?: 'left' | 'right' | null;
  readonly paused: boolean;
  readonly dtMs: number;
}

/** This frame's cues for a hostile, updating its memory (the shield it had, the refill hold). */
export function hostileLifeCues(mem: HostileLifeMemory, read: HostileLifeRead): LifeCues {
  const { shield, shieldMax } = read;
  let broke = false;
  let kick = 0;
  if (!read.paused) {
    const rose = mem.shield >= 0 && shield > mem.shield && shield < shieldMax;
    mem.chargeMs = rose ? HOSTILE_CHARGE_HOLD_MS : Math.max(0, mem.chargeMs - Math.max(0, read.dtMs));
    broke = mem.shield > 0 && shield <= 0 && shieldMax > 0;
    mem.shield = shield;
    // A strafe kick (M7-AI-FLIGHT): its thrusters' ready tick moved on since the last frame. Side puffs come only from this.
    const ready = read.strafeReadyTick ?? -1;
    if (mem.strafeReady >= 0 && ready > mem.strafeReady && read.strafeSide != null) kick = read.strafeSide === 'right' ? 1 : -1;
    mem.strafeReady = ready;
  }
  const live = !read.dead;
  return {
    speedShare: read.share,
    combat: live && read.attacking,
    heat: 0,
    cargo: 0,
    wardCharging: live && mem.chargeMs > 0,
    wardBroke: live && broke,
    launch: live && !read.paused && read.launched,
    strafeKick: live ? kick : 0,
  };
}
