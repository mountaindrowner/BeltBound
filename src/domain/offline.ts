import { SIM_HZ } from './clock.ts';
import { stepColony } from './colony.ts';
import type { Content } from './content-types.ts';
import type { GameEvent, GameState } from './state.ts';

/** Masterplan §05.4: offline production is capped (initially 30 minutes). */
export const OFFLINE_CAP_MS = 30 * 60 * 1000;

export interface OfflineResult {
  readonly state: GameState;
  /** Real time actually credited, after clamping. */
  readonly appliedMs: number;
  readonly batches: number;
}

/**
 * Credit the colony for real time that passed while the game was closed or
 * in the background. Only machines with power, inputs and storage advance;
 * drones hold position, no story timer or danger advances. The result is a
 * function of the saved state and `nowMs` alone, so reloading the same save
 * twice can never pay out twice.
 */
export function applyOffline(content: Content, state: GameState, nowMs: number): OfflineResult {
  if (!Number.isFinite(nowMs)) return { state, appliedMs: 0, batches: 0 };
  const elapsed = state.wallClockMs > 0 ? nowMs - state.wallClockMs : 0;
  // Negative (clock moved back) or absurd gaps are clamped; the clock is re-anchored either way.
  const appliedMs = Math.max(0, Math.min(OFFLINE_CAP_MS, Number.isFinite(elapsed) ? elapsed : 0));
  // Integer arithmetic: 2 minutes is exactly 3600 ticks, not 3599.99.
  const ticks = Math.floor((appliedMs * SIM_HZ) / 1000);
  let batches = 0;
  // Every colony independently, in claim order, in closed-game mode: fuel burners stay dark unless their content allows otherwise.
  const colonies = state.colonies.map((start) => {
    let colony = start;
    if (ticks <= 0) return colony;
    const events: GameEvent[] = [];
    for (let i = 0; i < ticks; i++) {
      const next = stepColony(content, colony, events, 'offline');
      // A tick that changes nothing is a fixed point: every later tick would be identical.
      if (next === colony) break;
      colony = next;
    }
    batches += events.filter((e) => e.type === 'BatchFinished').length;
    return colony;
  });
  return { state: { ...state, colonies, wallClockMs: nowMs }, appliedMs, batches };
}
