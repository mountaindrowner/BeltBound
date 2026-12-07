import { SIM_HZ } from './clock.ts';
import { addUnits } from './colony.ts';
import { homeStation, isDisabled } from './combat.ts';
import type { Content, EnemyDef, HullClass } from './content-types.ts';
import { isBeaten, parkHull, protectedByPhase, resolveEncounter } from './encounters.ts';
import type { EnemyState, GameEvent, GameState } from './state.ts';
import { shipStats } from './stats.ts';
import { changeReputation, nextRaidTick } from './reputation.ts';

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
  const prize = content.hulls.get(def.captureHull!)!;
  const attacker = shipStats(content, state).boarding * 1000;
  const weaponsOnline = isDisabled(enemy, state.tick) ? 500 : 1000;
  const scaled = Math.floor((def.security * enemy.hull * weaponsOnline) / (def.hull * 1000));
  const defender = Math.max(1, scaled + SIZE_PENALTY[prize.class] * 1000);
  const oddsPermille = Math.floor((attacker * 1000) / defender);
  const outcome = oddsPermille >= 1000 ? 'certain' : oddsPermille >= MARGINAL_PERMILLE ? 'needs-charge' : 'impossible';
  return { attacker, defender, oddsPermille, outcome };
}

export type BoardingBlocker = 'docked' | 'no-hostile' | 'creature' | 'no-pod' | 'protected' | 'shields-up' | 'out-of-range' | 'hangar-full' | 'too-strong' | 'no-charge' | 'already-boarding';

/** Why a boarding cannot start right now, or null if it can. Used by the command and the HUD. */
export function boardingBlocker(content: Content, state: GameState): BoardingBlocker | null {
  if (state.boarding !== null) return 'already-boarding';
  if (state.dockedAt !== null) return 'docked';
  const enemy = state.encounter.enemy;
  if (!enemy || state.target !== enemy.id) return 'no-hostile';
  // A creature has no deck to board and no crew to take terms.
  if (content.enemies.get(enemy.def)!.creature) return 'creature';
  if (shipStats(content, state).boarding <= 0) return 'no-pod';
  if (protectedByPhase(content.enemies.get(enemy.def)!, enemy)) return 'protected';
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
    case 'creature': return 'A creature cannot be boarded';
    case 'no-pod': return 'Fit a boarding pod (Dock Nine and the Freeport sell them)';
    case 'protected': return 'Not while it still fights in earnest: wear it down to its last stand';
    case 'shields-up': return 'Knock its arcshell down first';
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

/**
 * A beaten enemy leaves the fight as your prize: parked at the system's first station, damaged and
 * empty (its guns and gear are wrecked in the fight), with the standing cost and no bounty. Shared by
 * a successful boarding and an accepted surrender.
 */
function takePrize(content: Content, state: GameState, enemy: EnemyState, def: EnemyDef, how: 'captured' | 'surrendered', reputation: number, chargeUsed: boolean, events: GameEvent[]): { state: GameState; ship: string; station: string } {
  const sector = content.sectors.get(state.sectorId)!;
  const prize = content.hulls.get(def.captureHull!)!;
  const { station } = homeStation(content, sector);
  // The prize keeps the damage it took, rescaled to its own hull.
  const parked = parkHull(content, state, prize.id, Math.floor((prize.base.hull * enemy.hull) / def.hull), station.id);
  events.push(
    how === 'captured'
      ? { type: 'ShipCaptured', enemy: enemy.id, ship: parked.ship, hull: prize.id, station: station.id, chargeUsed }
      : { type: 'EnemySurrendered', enemy: enemy.id, ship: parked.ship, hull: prize.id, station: station.id, credits: def.surrender?.credits ?? 0 },
  );
  // Standing changes first, so a prize that makes a faction hostile already brings its raiders sooner.
  let next = changeReputation(parked.state, def.faction, reputation, events);
  if (enemy.encounter !== null) next = resolveEncounter(next, enemy.encounter, how, events);
  next = {
    ...next,
    boarding: null,
    combat: { ...next.combat, firing: false },
    flags: { ...next.flags, [how === 'captured' ? 'did.first-capture' : 'did.first-surrender']: true },
    encounter: { ...next.encounter, enemy: null, defeated: next.encounter.defeated + 1, nextSpawnTick: nextRaidTick(content, next, sector) },
  };
  if (next.target === enemy.id) {
    next = { ...next, target: null };
    events.push({ type: 'TargetChanged', target: null });
  }
  return { state: next, ship: parked.ship, station: station.id };
}

function capture(content: Content, state: GameState, enemy: EnemyState, def: EnemyDef, useCharge: boolean, events: GameEvent[]): GameState {
  const charged = useCharge ? { ...state, cargo: addUnits(state.cargo, { [CHARGE_RESOURCE]: 1 }, -1) } : state;
  return takePrize(content, charged, enemy, def, 'captured', CAPTURE_REPUTATION, useCharge, events).state;
}

// ---------- Surrender (masterplan 3.2 "broker a surrender"; §9 "may surrender when approached") ----------

/** Standing lost with the owners when their crew takes your terms: less than a capture, since nobody was hurt taking it. */
export const SURRENDER_REPUTATION = -4;
/** Hailing range for terms: close enough to be heard, further than a boarding pod reaches. */
export const SURRENDER_RANGE = 240;

export type SurrenderBlocker = 'docked' | 'no-hostile' | 'no-terms' | 'protected' | 'not-beaten' | 'boarding' | 'out-of-range' | 'hangar-full' | 'insufficient-credits';

/** The credits its crew asks to abandon ship, or null when they never would. */
export function surrenderTerms(content: Content, enemy: EnemyState): number | null {
  return content.enemies.get(enemy.def)?.surrender?.credits ?? null;
}

/** Why terms cannot be offered right now, or null. The OfferSurrender command and the HUD's TERMS button share it. */
export function surrenderBlocker(content: Content, state: GameState): SurrenderBlocker | null {
  if (state.dockedAt !== null) return 'docked';
  const enemy = state.encounter.enemy;
  if (!enemy || state.target !== enemy.id) return 'no-hostile';
  const def = content.enemies.get(enemy.def)!;
  if (def.surrender === null) return 'no-terms';
  if (protectedByPhase(def, enemy)) return 'protected';
  if (!isBeaten(def, enemy, state.tick)) return 'not-beaten';
  if (state.boarding !== null) return 'boarding';
  if (Math.hypot(state.ship.x - enemy.x, state.ship.y - enemy.y) > SURRENDER_RANGE + def.collisionRadius) return 'out-of-range';
  if (state.hangar.length + 1 >= MAX_SHIPS) return 'hangar-full';
  if (state.credits < def.surrender.credits) return 'insufficient-credits';
  return null;
}

export function surrenderBlockerText(content: Content, state: GameState, blocker: SurrenderBlocker): string {
  const price = state.encounter.enemy === null ? null : surrenderTerms(content, state.encounter.enemy);
  switch (blocker) {
    case 'docked': return 'Undock first';
    case 'no-hostile': return 'Select a hostile ship first';
    case 'no-terms': return 'This crew will not take terms';
    case 'protected': return 'Not while it still fights in earnest';
    case 'not-beaten': return 'Not beaten yet: knock its arcshell down, then disable it or bring its hull under a quarter';
    case 'boarding': return 'Your boarding team is already aboard';
    case 'out-of-range': return `Close to ${SURRENDER_RANGE} to hail its crew`;
    case 'hangar-full': return 'Your hangars are full: sell a ship';
    case 'insufficient-credits': return `Their price is ${(price ?? 0).toLocaleString('en-US')} Cr (you have ${state.credits.toLocaleString('en-US')})`;
  }
}

/** The crew takes the credits and abandons ship; the hull is yours. Validated by the command first. */
export function acceptSurrender(content: Content, state: GameState, events: GameEvent[]): GameState {
  const enemy = state.encounter.enemy!;
  const def = content.enemies.get(enemy.def)!;
  const paid = { ...state, credits: state.credits - def.surrender!.credits };
  return takePrize(content, paid, enemy, def, 'surrendered', SURRENDER_REPUTATION, false, events).state;
}
