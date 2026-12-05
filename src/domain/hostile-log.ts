import type { Content, EnemyDef } from './content-types.ts';
import { hasShipyard } from './extra-spots.ts';
import { hostiles } from './hostiles.ts';
import type { EnemyState, GameEvent, GameState } from './state.ts';

/**
 * PIP's log of hostiles fought (M6-SIM-01, schema 30; owner, 2026-12-05: "a battle sim where your ship can fight in a
 * simulated arena against different enemies, basic, harder, and then harder"). The Workshop's battle sim plays back
 * this log (docs/design/ship-builder.md §10: "the sim only knows ships you have met, which scales it to the campaign
 * with no extra rule"), so the save keeps which kinds of hostile the player has traded fire with.
 *
 * `GameState.hostileLog` holds enemy definition ids, least recently fought first: a hostile fought again moves to the
 * end, so the last entry that is a boss is the most recent boss met. A hostile counts as fought on the tick the
 * player's guns or missiles go at it, or its guns, missiles or ram go at the player (ShotLanded, ShotMissed,
 * MissileLaunched, RamHit, and the player's beam hits in HostileHit): a patrol that only hails is not logged, nor a
 * creature that never noticed you. Pure: `noteFought` is called by stepWorld after the fight is judged.
 *
 * Which logged hostiles the sim can field (`simFields`): ships and creatures that fight on their own. Not the parts of a
 * boss (the Glassmother's limbs), not Meridian constructs (vault sentries and arena beacons hold a post), not pebble
 * mites (they latch on, they do not fight).
 */

export const SIM_TIERS = ['basic', 'harder', 'hardest'] as const;
export type SimTier = (typeof SIM_TIERS)[number];

/** How long a round may run before it ends "not beaten" (§10: 3 minutes, 8 for the boss window), in seconds. */
export const SIM_CAP_SECONDS: Readonly<Record<SimTier, number>> = { basic: 180, harder: 180, hardest: 480 };

/** Harder is a pair (the strongest and the next) when the strongest alone is under this many times Basic's threat. */
export const HARDER_PAIR_BELOW = 4;

/** The most entries the log can hold: one per enemy definition, bounded for the save. */
export const HOSTILE_LOG_MAX = 64;

/** Whether the sim can field this hostile: a ship or creature that fights on its own (see the file comment). */
export function simFields(content: Content, def: EnemyDef): boolean {
  if (def.construct) return false;
  if (def.id === content.fauna.falserocks?.mites.enemy) return false;
  for (const other of content.enemies.values()) if (other.parts?.enemy === def.id) return false;
  return true;
}

/**
 * A plain measure of how hard a hostile is to beat: what it can take (hull and shield) times what it deals (its
 * gun's damage per second). Damage taken over a fight grows with both, so it orders the log from weakest to strongest.
 */
export function threatOf(def: EnemyDef): number {
  return (def.hull + def.shield) * Math.max(1, def.weapon.dps);
}

/** The definition of a hostile instance seen before or after the tick (it may have died during it). */
function defOf(before: GameState, after: GameState, id: string): string | null {
  const find = (s: GameState): EnemyState | undefined => hostiles(s).find((e) => e.id === id);
  return (find(after) ?? find(before))?.def ?? null;
}

/** Log every hostile fought this tick (events from `from` on), moving each to the end. Unchanged state when nothing was fought. */
export function noteFought(content: Content, before: GameState, after: GameState, events: readonly GameEvent[], from = 0): GameState {
  const fought: string[] = [];
  const add = (instance: string): void => {
    const def = defOf(before, after, instance);
    if (def !== null && content.enemies.has(def) && !fought.includes(def)) fought.push(def);
  };
  for (let i = from; i < events.length; i++) {
    const e = events[i]!;
    if (e.type === 'ShotLanded' || e.type === 'ShotMissed') {
      if (e.shooter === 'player') add(e.target);
      else if (e.target === 'player') add(e.shooter);
    } else if (e.type === 'MissileLaunched') {
      if (e.from === 'player') add(e.target);
      else if (e.target === 'player') add(e.from);
    } else if (e.type === 'RamHit') add(e.enemy);
    else if (e.type === 'HostileHit' && e.guns !== undefined) add(e.enemy);
  }
  if (fought.length === 0) return after;
  const log = after.hostileLog;
  // Already the newest entries in this order: nothing to move.
  if (log.length >= fought.length && fought.every((d, i) => log[log.length - fought.length + i] === d)) return after;
  const kept = log.filter((d) => !fought.includes(d));
  return { ...after, hostileLog: [...kept, ...fought].slice(-HOSTILE_LOG_MAX) };
}

/** The sim opens once PIP has logged a fight (§10: "unlocked after your first fight, so the log has a ship in it"). */
export function simUnlocked(state: Pick<GameState, 'hostileLog'>): boolean {
  return state.hostileLog.length > 0;
}

/** Player-facing refusals (candidate words, narrative/passes/2026-12-05-battle-sim.md). */
export const SIM_REFUSALS = {
  locked: 'Opens after your first fight',
  undocked: 'Dock at a shipyard to use the sim',
  noYard: 'No sim here: try a station that sells hulls',
} as const;

/** Why the sim cannot be used here now (a station with a shipyard, after the first fight), or null when it can. */
export function simBlocker(content: Content, state: GameState): string | null {
  if (state.dockedAt === null) return SIM_REFUSALS.undocked;
  const station = content.sectors.get(state.sectorId)?.stations.find((s) => s.id === state.dockedAt);
  if (!station || !hasShipyard(station)) return SIM_REFUSALS.noYard;
  if (!simUnlocked(state)) return SIM_REFUSALS.locked;
  return null;
}

/** One opponent line-up: the hostiles flown at you (the first leads), and whether it is a boss at its real stats. */
export interface SimOpponent {
  readonly tier: SimTier;
  readonly enemies: readonly string[];
  readonly boss: boolean;
  readonly capSeconds: number;
  /** Stable key for "the change since the last round with this opponent". */
  readonly key: string;
}

/**
 * The three opponents the log gives now (§10), each null when the log has nothing for it:
 * - basic: the weakest ordinary hostile fought;
 * - harder: the strongest ordinary hostile fought, alone when it is at least HARDER_PAIR_BELOW times Basic's threat,
 *   else with the next strongest (or a second of itself when the log has only one kind);
 * - hardest: the most recent boss met, at its real stats; before any boss, a wing of three of the strongest.
 * Ties break by id, so the same log always gives the same line-ups.
 */
export function simOpponents(content: Content, state: Pick<GameState, 'hostileLog'>): Readonly<Record<SimTier, SimOpponent | null>> {
  const defs = state.hostileLog.map((id) => content.enemies.get(id)).filter((d): d is EnemyDef => d !== undefined && simFields(content, d));
  const ordinary = defs.filter((d) => d.boss === null).sort((a, b) => threatOf(a) - threatOf(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const bosses = defs.filter((d) => d.boss !== null);
  const make = (tier: SimTier, enemies: readonly string[], boss: boolean): SimOpponent => ({ tier, enemies, boss, capSeconds: SIM_CAP_SECONDS[tier], key: `${tier}:${enemies.join('+')}` });
  const weakest = ordinary[0] ?? null;
  const strongest = ordinary.at(-1) ?? null;
  let harder: SimOpponent | null = null;
  if (weakest !== null && strongest !== null) {
    if (threatOf(strongest) >= threatOf(weakest) * HARDER_PAIR_BELOW) harder = make('harder', [strongest.id], false);
    else harder = make('harder', [strongest.id, (ordinary.at(-2) ?? strongest).id], false);
  }
  const lastBoss = bosses.at(-1) ?? null;
  const hardest = lastBoss !== null ? make('hardest', [lastBoss.id], true) : strongest !== null ? make('hardest', [strongest.id, strongest.id, strongest.id], false) : null;
  return { basic: weakest === null ? null : make('basic', [weakest.id], false), harder, hardest };
}
