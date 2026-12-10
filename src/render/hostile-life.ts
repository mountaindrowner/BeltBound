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
 * - heat and cargo stay at their neutral 0: a hostile has no heat bar and no hold in the simulation.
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
}

export function hostileLifeMemory(): HostileLifeMemory {
  return { shield: -1, chargeMs: 0 };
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
  readonly paused: boolean;
  readonly dtMs: number;
}

/** This frame's cues for a hostile, updating its memory (the shield it had, the refill hold). */
export function hostileLifeCues(mem: HostileLifeMemory, read: HostileLifeRead): LifeCues {
  const { shield, shieldMax } = read;
  let broke = false;
  if (!read.paused) {
    const rose = mem.shield >= 0 && shield > mem.shield && shield < shieldMax;
    mem.chargeMs = rose ? HOSTILE_CHARGE_HOLD_MS : Math.max(0, mem.chargeMs - Math.max(0, read.dtMs));
    broke = mem.shield > 0 && shield <= 0 && shieldMax > 0;
    mem.shield = shield;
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
  };
}
