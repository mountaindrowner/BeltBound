import { SIM_HZ } from '../domain/clock.ts';
import { MISSILE_REFUSALS, missileSalvo, type MissileBlocker } from '../domain/combat.ts';
import type { Content } from '../domain/content-types.ts';
import { missileRacks, rackLeft, rackNextTick, rackOf, rackReloadTicks, RACK_STOCK, REARM_TICKS } from '../domain/missile-racks.ts';
import type { GameState } from '../domain/state.ts';
import type { ShipStats } from '../domain/stats.ts';
import { inFight } from './spell-views.ts';

/**
 * The MISSILE button (M7-COMBAT-HANDSON; owner, 2026-12-09: "if I have missiles, there's a missile button that allows me
 * to launch at target"): shown only with a missile rack fitted, undocked, in a fight (as the spells are). The count is
 * every missile left in every rack; the ring fills as the soonest rack reloads (or, empty, rebuilds its next missile). Enabled and the reason come
 * from the same rule the `LaunchMissiles` command checks (src/domain/combat.ts `missileSalvo`); nothing here changes state.
 */
export interface MissileButtonView {
  /** Missiles left across every rack, and the most they can hold. */
  readonly left: number;
  readonly stock: number;
  readonly enabled: boolean;
  /** What holds it back (the look: reloading greys it with its ring; empty reds the count), or null. */
  readonly blockedBy: MissileBlocker | null;
  /** Why it cannot launch now, or what a press does. */
  readonly reason: string;
  /** Whole seconds until a rack is loaded (0 when one is), and how far through the soonest reload, 0-1. */
  readonly wait: number;
  readonly charged: number;
}

export function missileButton(content: Content, state: GameState, stats: ShipStats): MissileButtonView | null {
  const racks = missileRacks(stats);
  if (racks.length === 0 || state.dockedAt !== null || !inFight(state)) return null;
  const left = racks.reduce((n, r) => n + rackLeft(state.systems.racks, r.slot, state.tick), 0);
  // The soonest rack to be ready: its reload, or for an empty rack its next missile rebuilt.
  let soonest = Infinity;
  let charged = 0;
  for (const r of racks) {
    const empty = rackLeft(state.systems.racks, r.slot, state.tick) === 0;
    const next = rackNextTick(state.systems.racks, r.slot, state.tick);
    const toGo = Math.max(0, next - state.tick);
    if (toGo < soonest) {
      soonest = toGo;
      const span = empty && rackOf(state.systems.racks, r.slot, state.tick).rearmTick >= next ? REARM_TICKS : rackReloadTicks(r.def);
      charged = 1 - toGo / span;
    }
  }
  const salvo = missileSalvo(content, state, stats);
  const blockedBy = salvo.blocker;
  const reason = blockedBy === null ? `${left} ${left === 1 ? 'missile' : 'missiles'} left` : MISSILE_REFUSALS[blockedBy];
  return { left, stock: racks.length * RACK_STOCK, enabled: blockedBy === null, blockedBy, reason, wait: soonest === Infinity ? 0 : Math.ceil(soonest / SIM_HZ), charged: Math.max(0, Math.min(1, charged)) };
}

/** How far through a cooldown that ends at `readyTick` and lasts `seconds` the button is, 0-1 (1: ready). */
export function cooldownCharged(state: Pick<GameState, 'tick'>, readyTick: number, seconds: number): number {
  const left = readyTick - state.tick;
  if (left <= 0) return 1;
  return Math.max(0, Math.min(1, 1 - left / Math.max(1, Math.round(seconds * SIM_HZ))));
}
