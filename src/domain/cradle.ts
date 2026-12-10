import { SIM_HZ } from './clock.ts';
import type { Content, GripDef, RockKind, StationDef } from './content-types.ts';
import { awakeRocks, mimicOf, MOON_ROCK } from './falserocks.ts';
import type { FlightProfile } from './flight.ts';
import { isRich, SIZE_YIELD_PERMILLE } from './rock-looks.ts';
import { settled } from './rocks.ts';
import { cargoUsed, MAX_CREDITS, type AsteroidState, type GameEvent, type GameState, type HeldRockState, type ShipSystemsState } from './state.ts';
import type { ShipStats } from './stats.ts';
import { addHeat, heatOutputPermille, heatPerTick, isOverheated } from './systems.ts';
import { tradeSellQuote } from './trade.ts';

/**
 * Rock capture (M7-WORLDBREAKER-02, the first version's game rules; docs/design/worldbreaker-rock-capture-2026-12.md).
 * A hull with a grip (content/hulls.json `grip`; only the Worldbreaker today) takes a whole, never-cut rock up to its
 * largest size in its jaws and carries it: through flight, gates and docking. Then the pilot sells it whole at a
 * station (exactly its ore at that market's sale quote, the price dropping as the buyer fills, as ore does), crushes it
 * into the hold with the jaw cutters at the tools' mining rate, or lets it go (lost, in this first version).
 *
 * Costs while holding: top speed, thrust and the turn rate drop by the rock's weight (the turn rate more, so turns are
 * wider), the clamps draw heat, the mining tools only crush the held rock, hits from ahead land on the rock and knock
 * units off it until it splits, and one rock at a time.
 *
 * Nothing is duplicated: the rock leaves its field exactly as a mined-out rock does (remaining 0, back in orbit if it
 * was drifting), so the field refills on the same rule as after mining (src/domain/world.ts `SECTOR_REFRESH_TICKS`),
 * and the held record is a copy of the rock's facts (`ShipSystemsState.cradle`), never a link to it. Sold, crushed,
 * cracked or let go, its units count once.
 *
 * Sealed cores (the second draft's idea): some rocks hide a pocket of goods that only a deep scan finds. Which rocks
 * have one comes from a hash of the sector seed and rock id (it never touches the sector's random stream); what it
 * holds is the system's (content/systems.json `core`). A core goes with the grab only if the rock was deep-scanned this
 * visit; it is then taken for good (the flag `core.<sector>.<rock>`), comes out as goods in the hold when the rock is
 * sold whole, and is lost if the rock is crushed, cracks or is let go. Each core once only, so it is never a money loop.
 *
 * Hooks left for the full idea (not built here): mooring at the claim, whole-rock contracts, a released rock left
 * drifting to be fetched, the Lurker waking in the jaws (a dormant Falserock is refused today: `grabBlocker` 'alive'),
 * knocks when the held rock rams something, and the ship's collision growing forward while it holds a rock.
 *
 * Pure: content and state in, state and events out. Reached only through `applyCommand` (GrabRock, ReleaseRock,
 * CrushRock, SellRock) and `stepWorld` (the crush, the heat draw, the weight, hits).
 */

/** One unit is cut each time the accumulator reaches this (the same rule as mining, src/domain/world-step.ts). */
const UNIT_THRESHOLD = 1000 * SIM_HZ;
/** Sealed cores: one rock in this many holds one, one in `RICH_CORE_ODDS` among rich rocks. Meteoroids never. Draft. */
export const CORE_ODDS = 50;
export const RICH_CORE_ODDS = 15;

/** Smallest first: whether a rock of `kind` fits jaws whose largest is `largest`. */
const KIND_ORDER: readonly RockKind[] = ['small', 'medium', 'large'];
export const fitsJaws = (kind: RockKind, largest: RockKind): boolean => KIND_ORDER.indexOf(kind) <= KIND_ORDER.indexOf(largest);

/** The flown hull's grip, or null. */
export function gripOf(content: Content, state: Pick<GameState, 'hullId'>): GripDef | null {
  return content.hulls.get(state.hullId)?.grip ?? null;
}

/** The rock in the jaws, or null. */
export const heldRock = (state: Pick<GameState, 'systems'>): HeldRockState | null => state.systems.cradle;

/**
 * The size the held rock is now: it steps down as it is crushed or chipped (boulder to rock to meteoroid) once it holds
 * no more than a smaller size's share of what it held when caught (`SIZE_YIELD_PERMILLE`). Its weight and its look.
 */
export function heldKind(held: Pick<HeldRockState, 'kind' | 'captured' | 'units'>): RockKind {
  let kind = held.kind;
  const own = SIZE_YIELD_PERMILLE[held.kind];
  for (const smaller of ['medium', 'small'] as const) {
    if (KIND_ORDER.indexOf(smaller) >= KIND_ORDER.indexOf(kind)) continue;
    if (held.units * own <= held.captured * SIZE_YIELD_PERMILLE[smaller]) kind = smaller;
  }
  return kind;
}

/** The flight while holding: top speed and thrust, and the turn rate and its ramp, by the rock's weight now. */
export function carryProfile(profile: FlightProfile, grip: GripDef | null, held: HeldRockState | null): FlightProfile {
  if (grip === null || held === null) return profile;
  const carry = grip.carry[heldKind(held)];
  const speed = carry.speedPermille / 1000;
  const turn = carry.turnPermille / 1000;
  return { ...profile, maxSpeed: profile.maxSpeed * speed, acceleration: profile.acceleration * speed, turnRate: profile.turnRate * turn, turnAcceleration: profile.turnAcceleration * turn };
}

/** Whether (x, y) lies inside the cone `degrees` either side of the ship's nose (a point on the ship counts as ahead). */
export function aheadOf(ship: Pick<GameState['ship'], 'x' | 'y' | 'heading'>, x: number, y: number, degrees: number): boolean {
  const dx = x - ship.x;
  const dy = y - ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-6) return true;
  // The nose points along (sin h, -cos h): 0 = north, clockwise.
  const cos = (dx * Math.sin(ship.heading) - dy * Math.cos(ship.heading)) / d;
  return cos >= Math.cos((degrees * Math.PI) / 180) - 1e-9;
}

/** FNV-1a over a key: a stable pick that does not touch any random stream. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** The flag that records a sealed core as taken, for good. */
export const coreFlag = (sectorId: string, rockId: string): string => `core.${sectorId}.${rockId}`;

/**
 * The sealed core a rock of this sector's layout holds, or null: rocks and boulders only, one in `CORE_ODDS` (one in
 * `RICH_CORE_ODDS` rich ones), by a hash of the sector seed and rock id; its goods are its system's. Whether it is still
 * there (not taken) is `coreFound`'s business.
 */
export function rockCore(content: Content, sectorId: string, rock: Pick<AsteroidState, 'id' | 'kind' | 'initialYield'>): { readonly resource: string; readonly units: number } | null {
  if (rock.kind === 'small' || rock.id === MOON_ROCK) return null;
  const sector = content.sectors.get(sectorId);
  const core = sector === undefined ? null : (content.systems.get(sector.system)?.core ?? null);
  if (sector === undefined || core === null) return null;
  const odds = isRich(sector, rock) ? RICH_CORE_ODDS : CORE_ODDS;
  if (hash(`core|${sector.seed}|${rock.id}`) % odds !== 0) return null;
  return { resource: core.resource, units: core.min + (hash(`core-units|${sector.seed}|${rock.id}`) % (core.max - core.min + 1)) };
}

/** The core a deep scan has found in this rock of the current sector and that is still in it, or null. */
export function coreFound(content: Content, state: GameState, rockId: string): { readonly resource: string; readonly units: number } | null {
  const rock = state.asteroids.find((a) => a.id === rockId);
  if (!rock || rock.remaining <= 0 || !state.scanner.knownRocks.includes(rockId) || state.flags[coreFlag(state.sectorId, rockId)] === true) return null;
  return rockCore(content, state.sectorId, rock);
}

export type GrabBlocker = 'no-grip' | 'docked' | 'jaws-full' | 'no-rock' | 'alive' | 'cut' | 'too-big' | 'too-fast' | 'out-of-reach' | 'not-ahead';

/**
 * Why the jaws cannot close on this rock now, or null. The GrabRock command and the target card share it. In order: a
 * hull with jaws, flying, jaws empty, a rock here, not a dormant Falserock (an animal: hook for the Lurker ticket), whole
 * (never cut: a cut face cracks in the jaws), not bigger than the jaws, the ship slow enough, close enough, and ahead.
 */
export function grabBlocker(content: Content, state: GameState, rockId: string): GrabBlocker | null {
  const grip = gripOf(content, state);
  if (grip === null) return 'no-grip';
  if (state.dockedAt !== null) return 'docked';
  if (state.systems.cradle !== null) return 'jaws-full';
  const rock = state.asteroids.find((a) => a.id === rockId);
  if (!rock || rock.remaining <= 0 || awakeRocks(state).has(rock.id)) return 'no-rock';
  if (mimicOf(content, state, rock) !== null) return 'alive';
  if (rock.remaining !== rock.initialYield) return 'cut';
  if (rock.id === MOON_ROCK || !fitsJaws(rock.kind, grip.largest)) return 'too-big';
  if (Math.hypot(state.ship.vx, state.ship.vy) > grip.grabSpeed) return 'too-fast';
  const hull = content.hulls.get(state.hullId)!;
  if (Math.hypot(rock.x - state.ship.x, rock.y - state.ship.y) - rock.radius - hull.collisionRadius > grip.reach) return 'out-of-reach';
  if (!aheadOf(state.ship, rock.x, rock.y, grip.aheadDegrees)) return 'not-ahead';
  return null;
}

/**
 * Close the jaws on a rock `grabBlocker` allows. The rock leaves its field as a mined-out rock does; a mining cut, a deep
 * scan or the selection on it ends. A sealed core the deep scan found goes with it and is taken for good.
 */
export function grabRock(content: Content, state: GameState, rockId: string, events: GameEvent[]): GameState {
  const rock = state.asteroids.find((a) => a.id === rockId)!;
  const core = coreFound(content, state, rockId);
  const held: HeldRockState = { rock: rock.id, sector: state.sectorId, kind: rock.kind, resource: rock.resource, radius: rock.radius, initialYield: rock.initialYield, captured: rock.remaining, units: rock.remaining, chipped: 0, core, crushing: false, accumulator: 0, grabbedTick: state.tick };
  let next: GameState = {
    ...state,
    asteroids: state.asteroids.map((a) => (a.id === rock.id ? { ...settled(a), remaining: 0 } : a)),
    systems: { ...state.systems, cradle: held },
  };
  if (state.mining.active) {
    events.push({ type: 'MiningStopped', reason: 'manual' });
    next = { ...next, mining: { active: false, accumulator: 0 } };
  }
  if (state.scanner.deep !== null && state.scanner.deep.target === rock.id) {
    events.push({ type: 'DeepScanBroken', target: rock.id, reason: 'target' });
    next = { ...next, scanner: { ...next.scanner, deep: null } };
  }
  if (state.target === rock.id) {
    events.push({ type: 'TargetChanged', target: null });
    next = { ...next, target: null };
  }
  if (core !== null) next = { ...next, flags: { ...next.flags, [coreFlag(state.sectorId, rock.id)]: true } };
  events.push({ type: 'RockGrabbed', rock: rock.id, resource: rock.resource, kind: rock.kind, units: rock.remaining, core: core !== null });
  return next;
}

/** Why the jaws cannot let go now, or null: something held, and in open space (at a dock it is sold, not dropped). */
export function releaseBlocker(state: GameState): 'no-rock' | 'docked' | null {
  if (state.systems.cradle === null) return 'no-rock';
  if (state.dockedAt !== null) return 'docked';
  return null;
}

/** Let go of the held rock in open space: lost, with its core (first version: nothing is left drifting to fetch). */
export function releaseRock(state: GameState, events: GameEvent[]): GameState {
  const held = state.systems.cradle!;
  events.push({ type: 'RockReleased', rock: held.rock, resource: held.resource, units: held.units, reason: 'let-go' });
  return { ...state, systems: { ...state.systems, cradle: null } };
}

/** Why the jaw cutters cannot start crushing now, or null: a rock held, flying, cutters fitted, room in the hold. */
export function crushBlocker(state: GameState, stats: Pick<ShipStats, 'miningRateMilli' | 'cargoCapacity'>): 'no-rock' | 'docked' | 'no-tool' | 'cargo-full' | null {
  if (state.systems.cradle === null) return 'no-rock';
  if (state.dockedAt !== null) return 'docked';
  if (stats.miningRateMilli <= 0) return 'no-tool';
  if (cargoUsed(state.cargo) >= stats.cargoCapacity) return 'cargo-full';
  return null;
}

/** The held rock with its cutters stopped, and the event, or the systems unchanged when they were not running. */
export function stopCrush(systems: ShipSystemsState, reason: 'manual' | 'cargo-full' | 'docked' | 'no-tool', events: GameEvent[]): ShipSystemsState {
  const held = systems.cradle;
  if (held === null || !held.crushing) return systems;
  events.push({ type: 'CrushStopped', rock: held.rock, reason });
  return { ...systems, cradle: { ...held, crushing: false, accumulator: 0 } };
}

/** The clamps' heat this tick, milli-points, plus the cutters' (the tools' mining heat) while they crush and are not locked out. */
export function cradleHeatMilli(content: Content, state: GameState, stats: Pick<ShipStats, 'heat'>): number {
  const held = state.systems.cradle;
  const grip = gripOf(content, state);
  if (held === null || grip === null || state.dockedAt !== null) return 0;
  return heatPerTick(grip.heatPerSecond) + (held.crushing && !isOverheated(state) ? heatPerTick(stats.heat.mining) : 0);
}

/**
 * One flying tick of the cradle. The clamps (and the cutters while crushing) draw heat; it counts as the ship's systems
 * in use, so it cools at the slower rate (src/domain/systems.ts `stepHeat` runs later this tick). Then the jaw cutters
 * grind the held rock into the hold at the tools' mining rate, by the ore's hardness and the heat output, as mining
 * does. Locked out by heat they hold. The hold full, they stop; the rock ground away, the jaws are empty (a core in it
 * is lost).
 */
export function stepCradle(content: Content, state0: GameState, stats: Pick<ShipStats, 'miningRateMilli' | 'cargoCapacity' | 'heat'>, events: GameEvent[]): GameState {
  if (state0.systems.cradle === null || state0.dockedAt !== null) return state0;
  const heat = cradleHeatMilli(content, state0, stats);
  const state: GameState = heat > 0 ? { ...state0, systems: addHeat(state0.systems, heat, state0.tick) } : state0;
  const held = state.systems.cradle!;
  if (!held.crushing) return state;
  if (stats.miningRateMilli <= 0) return { ...state, systems: stopCrush(state.systems, 'no-tool', events) };
  if (isOverheated(state)) return state;
  const space = stats.cargoCapacity - cargoUsed(state.cargo);
  if (space <= 0) return { ...state, systems: stopCrush(state.systems, 'cargo-full', events) };
  const hardness = content.resources.get(held.resource)!.hardnessPermille;
  const output = heatOutputPermille(content.combat, state.systems);
  let accumulator = held.accumulator + Math.floor((Math.floor((stats.miningRateMilli * hardness) / 1000) * output) / 1000);
  let cut = 0;
  while (accumulator >= UNIT_THRESHOLD && cut < held.units && cut < space) {
    accumulator -= UNIT_THRESHOLD;
    cut++;
  }
  if (cut === 0) return { ...state, systems: { ...state.systems, cradle: { ...held, accumulator } } };
  const units = held.units - cut;
  const cargo = { ...state.cargo, [held.resource]: (state.cargo[held.resource] ?? 0) + cut };
  events.push({ type: 'OreExtracted', resource: held.resource, units: cut, asteroid: held.rock });
  if (units === 0) {
    events.push({ type: 'CrushStopped', rock: held.rock, reason: 'manual' }, { type: 'RockCrushed', rock: held.rock, resource: held.resource, coreLost: held.core !== null });
    return { ...state, cargo, systems: { ...state.systems, cradle: null } };
  }
  const after: GameState = { ...state, cargo, systems: { ...state.systems, cradle: { ...held, units, accumulator } } };
  return cut >= space ? { ...after, systems: stopCrush(after.systems, 'cargo-full', events) } : after;
}

/**
 * A hit of `damageMilli` (before the ship's defences) arriving from `from`: when a rock is held and the shot comes from
 * the cone ahead, the rock takes it whole and the ship nothing. Every `damagePerUnit` points knock a unit off it (at least
 * one a hit); once `breakPermille` of what it held when caught is knocked off, it splits and is lost (with its core).
 * Returns the new systems, or null when the rock does not take this hit (the ship does, as before).
 */
export function chipHeld(content: Content, state: GameState, systems: ShipSystemsState, from: { readonly x: number; readonly y: number } | null, damageMilli: number, events: GameEvent[]): ShipSystemsState | null {
  const held = systems.cradle;
  const grip = gripOf(content, state);
  if (held === null || grip === null || from === null || damageMilli <= 0 || !aheadOf(state.ship, from.x, from.y, grip.aheadDegrees)) return null;
  const knocked = Math.min(held.units, Math.max(1, Math.floor(damageMilli / (grip.damagePerUnit * 1000))));
  const chipped = held.chipped + knocked;
  const units = held.units - knocked;
  if (units === 0 || chipped * 1000 >= held.captured * grip.breakPermille) {
    events.push({ type: 'RockChipped', rock: held.rock, units: knocked, left: units }, { type: 'RockCracked', rock: held.rock, resource: held.resource, units });
    return { ...systems, cradle: null };
  }
  events.push({ type: 'RockChipped', rock: held.rock, units: knocked, left: units });
  return { ...systems, cradle: { ...held, units, chipped } };
}

/** Towed home disabled: the jaws open and the rock is lost (the tow takes the ship, not what it held). */
export function dropOnTow(systems: ShipSystemsState, events: GameEvent[]): ShipSystemsState {
  const held = systems.cradle;
  if (held === null) return systems;
  events.push({ type: 'RockReleased', rock: held.rock, resource: held.resource, units: held.units, reason: 'towed' });
  return { ...systems, cradle: null };
}

/** What selling the held rock whole here would pay: its units at this market's sale quote, brokerage off, and its core. */
export interface RockSaleQuote {
  readonly station: string;
  readonly resource: string;
  readonly units: number;
  readonly gross: number;
  readonly fee: number;
  readonly total: number;
  readonly stockAfter: number;
  readonly core: { readonly resource: string; readonly units: number } | null;
}

/** The station docked at, or null. */
function dockedStation(content: Content, state: GameState): StationDef | null {
  return content.sectors.get(state.sectorId)?.stations.find((s) => s.id === state.dockedAt) ?? null;
}

export type SellRockBlocker = 'no-rock' | 'not-docked' | 'not-traded' | 'cargo-full' | 'credit-cap';

/** Why the held rock cannot be sold whole here now, or null. The SellRock command and the dock's quote share it. */
export function sellRockBlocker(content: Content, state: GameState, cargoCapacity: number): SellRockBlocker | null {
  const held = state.systems.cradle;
  if (held === null) return 'no-rock';
  const station = dockedStation(content, state);
  if (station === null) return 'not-docked';
  if (!station.market[held.resource] || !content.resources.has(held.resource)) return 'not-traded';
  if (held.core !== null && cargoUsed(state.cargo) + held.core.units > cargoCapacity) return 'cargo-full';
  if (state.credits + rockSaleQuote(content, state)!.total > MAX_CREDITS) return 'credit-cap';
  return null;
}

/**
 * The quote for selling the held rock whole at the station docked at, or null when nothing is held, not docked, or the
 * ore is not traded here. Exactly the Sell quote for its units of ore (src/domain/trade.ts `tradeSellQuote`): no
 * premium, the price dropping as the buyer's stock fills. The core's goods come on top, into the hold.
 */
export function rockSaleQuote(content: Content, state: GameState): RockSaleQuote | null {
  const held = state.systems.cradle;
  const station = dockedStation(content, state);
  if (held === null || station === null || !station.market[held.resource] || !content.resources.has(held.resource)) return null;
  const q = tradeSellQuote(content, state, station, held.resource, held.units);
  return { station: station.id, resource: held.resource, units: q.units, gross: q.gross, fee: q.fee, total: q.total, stockAfter: q.stockAfter, core: held.core };
}

/** Sell the held rock whole (`sellRockBlocker` null): paid, the market's stock and version move, the core's goods aboard. */
export function sellRock(content: Content, state: GameState, events: GameEvent[]): GameState {
  const held = state.systems.cradle!;
  const quote = rockSaleQuote(content, state)!;
  const market = state.markets[quote.station]!;
  const cargo = held.core === null ? state.cargo : { ...state.cargo, [held.core.resource]: (state.cargo[held.core.resource] ?? 0) + held.core.units };
  events.push(
    { type: 'Sold', station: quote.station, resource: held.resource, units: quote.units, credits: quote.total, fee: quote.fee },
    { type: 'RockDelivered', station: quote.station, rock: held.rock, resource: held.resource, units: quote.units, credits: quote.total, core: held.core },
  );
  return {
    ...state,
    credits: state.credits + quote.total,
    cargo,
    markets: { ...state.markets, [quote.station]: { version: market.version + 1, stock: { ...market.stock, [held.resource]: quote.stockAfter } } },
    systems: { ...state.systems, cradle: null },
  };
}
