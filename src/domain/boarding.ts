import { SIM_HZ } from './clock.ts';
import { addUnits } from './colony.ts';
import { homeStation, isDisabled } from './combat.ts';
import type { Content, EnemyDef, HullClass } from './content-types.ts';
import type { EnemyState, GameEvent, GameState } from './state.ts';
import { shipStats } from './stats.ts';
import { changeReputation, raidIntervalTicks } from './reputation.ts';

/**
 * Boarding and capture (masterplan Part IV §9.4). Deterministic, with no dice:
 * the player's boarding strength (crew security by hull size plus a boarding
 * pod) is set against the target's crew security, scaled by how damaged it is
 * and halved while its engines and guns are down, plus a size penalty. At or
 * above even odds the team takes the ship; from 75% a boarding charge makes
 * up the difference; below that it cannot be done. The pod must stay within
 * range for five uninterrupted seconds with the target's shields down.
 */

export const BOARD_RANGE = 60;
export const LINK_TICKS = 5 * SIM_HZ;
export const CHARGE_RESOURCE = 'resource.boarding-charge';
/** Reputation the target's faction loses when you take one of its ships. */
export const CAPTURE_REPUTATION = -10;
const SIZE_PENALTY: Readonly<Record<HullClass, number>> = { S: 0, M: 10, H: 25, C: 50 };
const MARGINAL_PERMILLE = 750;
/** Ships owned in total, including the one being flown (shared with the hangar). */
export const MAX_SHIPS = 6;

export interface Contest {
  /** Your side: crew security plus pod, in milli-points. */
  readonly attacker: number;
  /** Their side after damage, disable and size, in milli-points. */
  readonly defender: number;
  /** attacker / defender in permille. */
  readonly oddsPermille: number;
  readonly outcome: 'certain' | 'needs-charge' | 'impossible';
}

export function contest(content: Content, state: GameState, enemy: EnemyState): Contest {
  const def = content.enemies.get(enemy.def)!;
  const prize = content.hulls.get(def.captureHull)!;
  const attacker = shipStats(content, state).boarding * 1000;
  const weaponsOnline = isDisabled(enemy, state.tick) ? 500 : 1000;
  const scaled = Math.floor((def.security * enemy.hull * weaponsOnline) / (def.hull * 1000));
  const defender = Math.max(1, scaled + SIZE_PENALTY[prize.class] * 1000);
  const oddsPermille = Math.floor((attacker * 1000) / defender);
  const outcome = oddsPermille >= 1000 ? 'certain' : oddsPermille >= MARGINAL_PERMILLE ? 'needs-charge' : 'impossible';
  return { attacker, defender, oddsPermille, outcome };
}

export type BoardingBlocker = 'docked' | 'no-hostile' | 'no-pod' | 'shields-up' | 'out-of-range' | 'hangar-full' | 'too-strong' | 'no-charge' | 'already-boarding';

/** Why a boarding cannot start right now, or null if it can. Used by the command and the HUD. */
export function boardingBlocker(content: Content, state: GameState): BoardingBlocker | null {
  if (state.boarding !== null) return 'already-boarding';
  if (state.dockedAt !== null) return 'docked';
  const enemy = state.encounter.enemy;
  if (!enemy || state.target !== enemy.id) return 'no-hostile';
  if (shipStats(content, state).boarding <= 0) return 'no-pod';
  return linkBlocker(content, state, enemy) ?? holdBlocker(content, state, enemy);
}

function linkBlocker(content: Content, state: GameState, enemy: EnemyState): 'shields-up' | 'out-of-range' | null {
  const def = content.enemies.get(enemy.def)!;
  if (enemy.shield > 0) return 'shields-up';
  if (Math.hypot(state.ship.x - enemy.x, state.ship.y - enemy.y) > BOARD_RANGE + def.collisionRadius) return 'out-of-range';
  return null;
}

function holdBlocker(content: Content, state: GameState, enemy: EnemyState): 'hangar-full' | 'too-strong' | 'no-charge' | null {
  if (state.hangar.length + 1 >= MAX_SHIPS) return 'hangar-full';
  const c = contest(content, state, enemy);
  if (c.outcome === 'impossible') return 'too-strong';
  if (c.outcome === 'needs-charge' && (state.cargo[CHARGE_RESOURCE] ?? 0) < 1) return 'no-charge';
  return null;
}

export function boardingBlockerText(blocker: BoardingBlocker): string {
  switch (blocker) {
    case 'already-boarding': return 'Boarding team already aboard';
    case 'docked': return 'Undock first';
    case 'no-hostile': return 'Select a hostile ship first';
    case 'no-pod': return 'Fit a boarding pod at Dock Nine';
    case 'shields-up': return 'Knock its shields down first';
    case 'out-of-range': return `Close to ${BOARD_RANGE} to attach the pod`;
    case 'hangar-full': return 'Your hangars are full: sell a ship';
    case 'too-strong': return 'Its crew is too strong: damage or disable it';
    case 'no-charge': return 'Needs a boarding charge';
  }
}

/** One tick of an attached boarding link. Runs after combat. Pure. */
export function stepBoarding(content: Content, state: GameState, events: GameEvent[]): GameState {
  const link = state.boarding;
  if (link === null) return state;
  const enemy = state.encounter.enemy;
  const broken = (reason: 'range' | 'shields' | 'docked' | 'gone'): GameState => {
    events.push({ type: 'BoardingBroken', enemy: link.enemy, reason });
    return { ...state, boarding: null };
  };
  if (enemy === null || enemy.id !== link.enemy) return broken('gone');
  if (state.dockedAt !== null) return broken('docked');
  const loose = linkBlocker(content, state, enemy);
  if (loose === 'shields-up') return broken('shields');
  if (loose === 'out-of-range') return broken('range');
  const ticks = link.ticks + 1;
  if (ticks < LINK_TICKS) return { ...state, boarding: { ...link, ticks } };

  // The team reaches the bridge: the contest decides it, as it stands now.
  const c = contest(content, state, enemy);
  const charges = state.cargo[CHARGE_RESOURCE] ?? 0;
  const useCharge = c.outcome === 'needs-charge';
  if (c.outcome === 'impossible' || (useCharge && charges < 1) || state.hangar.length + 1 >= MAX_SHIPS) {
    events.push({ type: 'BoardingRepelled', enemy: enemy.id });
    return { ...state, boarding: null };
  }
  return capture(content, state, enemy, content.enemies.get(enemy.def)!, useCharge, events);
}

function capture(content: Content, state: GameState, enemy: EnemyState, def: EnemyDef, useCharge: boolean, events: GameEvent[]): GameState {
  const sector = content.sectors.get(state.sectorId)!;
  const prize = content.hulls.get(def.captureHull)!;
  const { station } = homeStation(content, sector);
  // The prize keeps the damage it took, rescaled to its own hull; its guns and gear are wrecked in the fight.
  const hull = Math.max(1000, Math.min(prize.base.hull * 1000, Math.floor((prize.base.hull * enemy.hull) / def.hull)));
  const id = `ship.instance.${state.nextShip}`;
  const sameKind = 1 + state.hangar.filter((sh) => sh.hullId === prize.id).length + (state.hullId === prize.id ? 1 : 0);
  const stored = { id, hullId: prize.id, name: sameKind > 1 ? `${prize.name} ${sameKind}` : prize.name, fit: {}, fitVersion: 1, hull, station: station.id, job: null };
  const cargo = useCharge ? addUnits(state.cargo, { [CHARGE_RESOURCE]: 1 }, -1) : state.cargo;
  const threat = sector.threat;
  events.push({ type: 'ShipCaptured', enemy: enemy.id, ship: id, hull: prize.id, station: station.id, chargeUsed: useCharge });
  // Standing changes first, so a capture that makes a faction hostile already brings its raiders sooner.
  const after = changeReputation(state, def.faction, CAPTURE_REPUTATION, events);
  let next: GameState = {
    ...after,
    cargo,
    hangar: [...state.hangar, stored],
    nextShip: state.nextShip + 1,
    boarding: null,
    combat: { ...state.combat, firing: false },
    flags: { ...state.flags, 'did.first-capture': true },
    encounter: { ...state.encounter, enemy: null, defeated: state.encounter.defeated + 1, nextSpawnTick: threat ? state.tick + raidIntervalTicks(content, after, sector, threat.intervalSeconds * SIM_HZ) : null },
  };
  if (next.target === enemy.id) {
    next = { ...next, target: null };
    events.push({ type: 'TargetChanged', target: null });
  }
  return next;
}
