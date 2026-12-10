import { applyCommand, type Command } from './commands.ts';
import type { Content, EnemyDef } from './content-types.ts';
import { slotTakes, shipHull } from './extra-spots.ts';
import type { FlightInput } from './flight.ts';
import { simBlocker, simOpponents, type SimOpponent, type SimTier } from './hostile-log.ts';
import { freshEnemy, hostiles } from './hostiles.ts';
import { applyEffects } from './missions.ts';
import { SeededRandom } from './random.ts';
import { FOUND_PREFIX, windowOf } from './random-encounters.ts';
import { fail, ok, QUIET_SYSTEMS, type EnemyState, type GameEvent, type GameState, type Result } from './state.ts';
import { evaluateFit, shipStats, slotBlocker } from './stats.ts';
import { lastTutorialStep } from './tutorial.ts';
import { stepWorld } from './world-step.ts';

/**
 * The Workshop's battle sim (M6-SIM-01; docs/design/ship-builder.md §10; owner, 2026-12-05: "a battle sim where your ship
 * can fight in a simulated arena against different enemies, basic, harder, and then harder, just so that we can try the
 * weapons and stuff").
 *
 * A round flies a sandbox: a copy of the player's state, set up as an arena, stepped by the same `stepWorld` and
 * commands as the real game. The real state is never written: nothing a round does (damage, kills, bounties, captures,
 * reputation, missions, saves) reaches it, and a trial fit is fitted to the copy only. Pure: the application layer
 * (src/application/game.ts) hosts one round at a time and throws the sandbox away when it ends.
 *
 * The arena is open Shale space with its rocks cleared (the balance harness's duel ground, tools/balance/ttk.ts, which
 * posts its hostiles with the helpers below): the ship starts at full hull and shield, cold, with no cargo, supplies,
 * hangar, colonies, missions, contracts or lessons in the copy, raids and salvage finds held off, and the opponents'
 * factions hostile so a patrol fights. The opponents come from PIP's log (src/domain/hostile-log.ts). The sandbox's
 * random seed mixes the real seed with the round number the caller counts, never the clock.
 */

/** The arena: open Shale space (the ttk harness's duel ground, M4-13). */
export const SIM_SECTOR = 'sector.anchor.shale-belt';
export const SIM_START = { x: -3500, y: 600, heading: Math.PI / 2 } as const;
/** An ordinary hostile starts this far ahead (east) of the ship, closing (the ttk duel distance). */
export const DUEL_DISTANCE = 260;
/** Wingmates of a pair or a three start beside the lead, this far apart north and south. */
export const WING_SPACING = 90;
/** A boss is posted this far ahead of the ship with this radius, so it engages within a second or two. */
export const SIM_BOSS_DISTANCE = 500;
export const SIM_BOSS_RADIUS = 600;
/** The sim's scripted encounter id for a boss round (never a mission's: nothing in content waits on it). */
export const SIM_BOSS_ENCOUNTER = 'encounter.sim-boss';

/**
 * The commands a round takes: flying a fight (target, guns, strafe, phase screen, scans, boarding and surrender, a
 * lure). Everything else (trading, fitting, docking, jumping, talking, supplies) is refused while a round runs.
 */
export const SIM_COMMANDS: ReadonlySet<Command['type']> = new Set(['SelectTarget', 'SetFiring', 'LaunchMissiles', 'StartCharge', 'ReleaseCharge', 'Strafe', 'ActivatePhase', 'CastSpell', 'ScanPulse', 'StartDeepScan', 'StartBoarding', 'CancelBoarding', 'OfferSurrender', 'ReleaseLure']);

/** A trial fit: slot id to module id, fitted to the sandbox's copy only (never bought). */
export type TrialFit = Readonly<Record<string, string>>;

export type SimOutcome = 'beaten' | 'driven-off' | 'lost' | 'timeout' | 'stopped';

/** What a round has counted so far. Damage in milli-points. */
export interface SimTally {
  readonly ticks: number;
  readonly shieldTaken: number;
  readonly hullTaken: number;
  /** Your rolled shots (guns that fire shells; beams do not roll) and how many landed. */
  readonly shots: number;
  readonly hits: number;
  /** Damage your fit put into the opponents' shields and hulls, per fitting index (stats.weapons order). */
  readonly byGun: readonly number[];
  /** Highest heat seen, milli-points (100,000 = full). */
  readonly peakHeat: number;
  /** Ticks spent locked out by heat. */
  readonly lockedTicks: number;
  /** Your missiles in the air, by id, to the rack that fired them. */
  readonly missiles: Readonly<Record<string, number>>;
  /** Damage your spells put into the opponents' shields and hulls (M7-SIGILS-01), and how many you cast. */
  readonly spellDamage: number;
  readonly casts: number;
}

/** One round in progress (or just ended): the sandbox and what it is counting. */
export interface SimRound {
  readonly opponent: SimOpponent;
  readonly trial: TrialFit;
  /** The round number this seed came from (the caller's counter). */
  readonly round: number;
  readonly state: GameState;
  /** The opponents' instance ids as posted (a boss round lists the boss; its escorts are its own). */
  readonly foes: readonly string[];
  readonly capTicks: number;
  readonly tally: SimTally;
  /** Opponents that left the arena (fled or broke off) rather than being beaten. */
  readonly left: readonly string[];
  readonly outcome: SimOutcome | null;
}

/** The card at the end of a round (§10), numbers only: the UI words it. */
export interface SimResult {
  readonly opponent: SimOpponent;
  readonly trial: TrialFit;
  readonly outcome: SimOutcome;
  readonly seconds: number;
  readonly capSeconds: number;
  readonly shieldTaken: number;
  readonly hullTaken: number;
  readonly shieldMax: number;
  readonly hullMax: number;
  /** Damage dealt per second over the round, whole points. */
  readonly dps: number;
  /** Percent of rolled shots that landed, or null with no rolled shots (beams only). */
  readonly accuracy: number | null;
  /** Per weapon fitted: slot, module and whole points dealt. */
  readonly guns: readonly { readonly slot: string; readonly module: string; readonly damage: number }[];
  /** What spells dealt (whole points) and how many were cast (M7-SIGILS-01). */
  readonly spellDamage: number;
  readonly casts: number;
  readonly peakHeatPercent: number;
  readonly lockedSeconds: number;
  readonly powerUsed: number;
  readonly powerBudget: number;
}

const NO_TALLY: SimTally = { ticks: 0, shieldTaken: 0, hullTaken: 0, shots: 0, hits: 0, byGun: [], peakHeat: 0, lockedTicks: 0, missiles: {}, spellDamage: 0, casts: 0 };

/** A stable string hash (FNV-1a) for the sandbox seed. */
function hashText(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * Why this trial fit cannot be flown on the ship as it is now, or null: each module sold at this station or owned (what
 * the Workshop offers), then the same slot, size, one-per-ship and power rules as Install. Price and standing are not
 * checked: the trial is not bought (Buy & fit after the round is the ordinary quote and command).
 */
export function trialBlocker(content: Content, state: GameState, trial: TrialFit): string | null {
  const hull = shipHull(content, state);
  const station = content.sectors.get(state.sectorId)?.stations.find((s) => s.id === state.dockedAt);
  const owned = new Set(Object.values(state.modules));
  const fitted: Record<string, string> = Object.fromEntries(Object.entries(state.fit).map(([s, i]) => [s, state.modules[i]!]));
  for (const [slotId, moduleId] of Object.entries(trial)) {
    const slot = hull.slots.find((s) => s.id === slotId);
    if (!slot) return `No slot ${slotId} on this ship`;
    const def = content.modules.get(moduleId);
    if (!def) return 'Unknown module';
    if (!owned.has(moduleId) && !(station?.moduleShop.includes(moduleId) ?? false)) return `${def.name} is not sold here`;
    if (!slotTakes(slot, def)) return `${def.name} needs a ${def.slotType} slot`;
    fitted[slotId] = moduleId;
  }
  for (const slotId of Object.keys(trial)) {
    const others = Object.fromEntries(Object.entries(fitted).filter(([s]) => s !== slotId));
    const blocked = slotBlocker(content, state.hullId, slotId, fitted[slotId]!, others, state.openedSpots);
    if (blocked !== null) return blocked;
  }
  const stats = evaluateFit(content, state.hullId, Object.values(fitted), Object.keys(fitted), state.openedSpots);
  if (stats.powerUsed > stats.powerBudget) return `Power deficit: needs ${stats.powerUsed}/${stats.powerBudget}`;
  return null;
}

/** An ordinary hostile posted for a duel `distance` ahead of the ship (east), closing; it becomes the lead. Shared with ttk. */
export function postDuel(state: GameState, def: EnemyDef, id: string, distance = DUEL_DISTANCE, dy = 0, group: string | null = null): EnemyState {
  return { ...freshEnemy(def, id, state.ship.x + distance, state.ship.y + dy, -Math.PI / 2, null, group, null), mode: 'approach' as const };
}

/** A boss posted as a scripted encounter at (x, y) with `radius`, at its real stats (full hull). Shared with ttk. */
export function postBoss(content: Content, state: GameState, enemy: string, id: string, x: number, y: number, radius: number): GameState {
  return applyEffects(content, state, [{ type: 'encounter', id, enemy, sector: state.sectorId, x, y, radius, hullPermille: 1000 }], []);
}

/**
 * Set up the arena for a round: the sandbox copy of `real` with `trial` fitted, the opponents posted. Refused when the
 * sim is not open here (simBlocker), the tier has no opponent yet, or the trial fit cannot be flown.
 */
export function startSimRound(content: Content, real: GameState, tier: SimTier, trial: TrialFit, round: number): Result<SimRound> {
  const blocked = simBlocker(content, real);
  if (blocked !== null) return fail('sim-unavailable', blocked);
  if (!Number.isSafeInteger(round) || round < 0) return fail('bad-command', 'bad round number');
  const opponent = simOpponents(content, real)[tier];
  if (!opponent) return fail('sim-no-opponent', 'Nothing in the log for this tier yet');
  const trialBlocked = trialBlocker(content, real, trial);
  if (trialBlocked !== null) return fail('sim-bad-trial', trialBlocked);
  return ok(arena(content, real, opponent, trial, round));
}

/** What an arena is laid out with (`arenaGround`): the sandbox seed, the fit, flags, standing, and the rocks left in it. */
export interface ArenaGroundSpec {
  readonly seed: number;
  readonly modules: Readonly<Record<string, string>>;
  readonly fit: Readonly<Record<string, string>>;
  readonly flags: Readonly<Record<string, true>>;
  readonly reputation: Readonly<Record<string, number>>;
  /** The rocks in the arena (none for the battle sim). */
  readonly asteroids?: GameState['asteroids'];
}

/**
 * The arena's ground, shared by the battle sim and the combat tester (src/domain/tester.ts): `base` moved to open Shale
 * space with everything that is not the fight cleared (hangar, cargo, colonies, missions, contracts, lessons, comms,
 * set pieces, scripted encounters), the ship at full hull and shield, cold, with `spec`'s fit, flags and standing.
 */
export function arenaGround(content: Content, base: GameState, spec: ArenaGroundSpec): GameState {
  const s: GameState = {
    ...base,
    revision: 0,
    tick: 0,
    sectorId: SIM_SECTOR,
    rng: new SeededRandom(spec.seed).getState(),
    hangar: [],
    ship: { x: SIM_START.x, y: SIM_START.y, vx: 0, vy: 0, heading: SIM_START.heading, throttle: 0, spin: 0 },
    systems: QUIET_SYSTEMS,
    encounter: { enemy: null, wing: [], nextSpawnTick: null, defeated: 0, nextEnemy: 1, scripted: [] },
    scenarios: { convoys: [], defences: [], runs: [], arrivals: {} },
    boarding: null,
    contracts: { ...base.contracts, accepted: [] },
    scanner: { readyTick: 0, deep: null, knownRocks: [], organisms: [] },
    fit: spec.fit,
    modules: spec.modules,
    fitVersion: base.fitVersion + 1,
    cargo: {},
    asteroids: spec.asteroids ?? [],
    sectorRocks: {},
    colonies: [],
    dockedAt: null,
    target: null,
    mining: { active: false, accumulator: 0 },
    flags: spec.flags,
    reputation: spec.reputation,
    dialogue: null,
    tutorial: { step: lastTutorialStep(content), skipped: true, lessons: content.lessons.map((l) => l.id), replay: null },
    missions: { active: {}, completed: [...content.missions.keys()], pinned: null },
    comms: [],
    supplies: {},
    expeditions: [],
    vaults: [],
    messageLog: [],
    edgeRecall: null,
    docking: null,
    processedCommands: [],
  };
  const stats = shipStats(content, s);
  return { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

function arena(content: Content, real: GameState, opponent: SimOpponent, trial: TrialFit, round: number): SimRound {
  const capTicks = opponent.capSeconds * 30;
  const modules: Record<string, string> = { ...real.modules };
  const fit: Record<string, string> = { ...real.fit };
  for (const [slot, module] of Object.entries(trial).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const instance = `module-instance.sim.${slot}`;
    modules[instance] = module;
    fit[slot] = instance;
  }
  // Raids and salvage finds held off for the whole round (and a minute over), whatever the seed rolls.
  const flags: Record<string, true> = { ...real.flags };
  for (let w = 0; w <= windowOf(content, capTicks + 60 * 30) + 1; w++) flags[`${FOUND_PREFIX}${w}`] = true;
  const reputation: Record<string, number> = { ...real.reputation };
  for (const id of opponent.enemies) reputation[content.enemies.get(id)!.faction] = -100;
  let s = arenaGround(content, real, { seed: hashText(`${real.rng.join(',')}|sim|${round}`), modules, fit, flags, reputation });
  const stats = shipStats(content, s);
  let foes: string[];
  if (opponent.boss) {
    s = postBoss(content, s, opponent.enemies[0]!, SIM_BOSS_ENCOUNTER, s.ship.x + SIM_BOSS_DISTANCE, s.ship.y, SIM_BOSS_RADIUS);
    foes = [];
  } else {
    const lead = postDuel(s, content.enemies.get(opponent.enemies[0]!)!, 'enemy.instance.1');
    const wing = opponent.enemies.slice(1).map((id, i) => postDuel(s, content.enemies.get(id)!, `enemy.instance.${i + 2}`, DUEL_DISTANCE + 40, (i % 2 === 0 ? 1 : -1) * WING_SPACING * (Math.floor(i / 2) + 1), `sim:${lead.id}`));
    s = { ...s, encounter: { ...s.encounter, enemy: lead, wing, nextEnemy: opponent.enemies.length + 1 }, target: lead.id };
    foes = [lead.id, ...wing.map((w) => w.id)];
  }
  return { opponent, trial, round, state: s, foes, capTicks, tally: { ...NO_TALLY, byGun: stats.weapons.map(() => 0) }, left: [], outcome: null };
}

/**
 * What the arena keeps as it was whatever happens: no rewards (a bounty, a cleared group's pay, a boss's spoils in the
 * hold) and no raids (a beaten lead reschedules them). The real state never sees any of it; this keeps the HUD honest.
 */
export function pinned(before: GameState, after: GameState): GameState {
  if (after.credits === before.credits && after.cargo === before.cargo && after.encounter.nextSpawnTick === null) return after;
  return { ...after, credits: before.credits, cargo: before.cargo, encounter: after.encounter.nextSpawnTick === null ? after.encounter : { ...after.encounter, nextSpawnTick: null } };
}

/** The opponents still in the arena (a boss round: the boss while its encounter stands). */
function foesLeft(round: SimRound, s: GameState): number {
  if (round.opponent.boss) return s.encounter.enemy !== null || s.encounter.scripted.some((e) => e.id === SIM_BOSS_ENCOUNTER) ? 1 : 0;
  const here = new Set(hostiles(s).map((e) => e.id));
  return round.foes.filter((id) => here.has(id)).length;
}

/** Count one tick's events into the tally. */
function count(tally: SimTally, s: GameState, events: readonly GameEvent[]): SimTally {
  let { shieldTaken, hullTaken, shots, hits } = tally;
  const byGun = [...tally.byGun];
  let missiles = tally.missiles;
  let spellDamage = tally.spellDamage;
  for (const e of events) {
    if (e.type === 'ShipHit') {
      shieldTaken += e.shield;
      hullTaken += e.hull;
    } else if ((e.type === 'ShotLanded' || e.type === 'ShotMissed') && e.shooter === 'player') {
      shots++;
      if (e.type === 'ShotLanded') hits++;
    } else if (e.type === 'HostileHit' && e.spell === true) {
      spellDamage += e.shield + e.hull;
    } else if (e.type === 'HostileHit' && e.guns !== undefined) {
      e.guns.forEach((d, i) => (byGun[i] = (byGun[i] ?? 0) + d));
    } else if (e.type === 'MissileLaunched' && e.from === 'player' && e.gun !== undefined) {
      missiles = { ...missiles, [e.missile]: e.gun };
    } else if (e.type === 'MissileHit' && e.target !== 'player' && missiles[e.missile] !== undefined) {
      const gun = missiles[e.missile]!;
      byGun[gun] = (byGun[gun] ?? 0) + e.shield + e.hull;
      const { [e.missile]: _gone, ...rest } = missiles;
      void _gone;
      missiles = rest;
    }
  }
  return { ticks: tally.ticks + 1, shieldTaken, hullTaken, shots, hits, byGun, peakHeat: Math.max(tally.peakHeat, s.systems.heat), lockedTicks: tally.lockedTicks + (s.systems.overheatedTick !== null ? 1 : 0), missiles, spellDamage, casts: tally.casts };
}

/**
 * One tick of a round: the sandbox steps through `stepWorld` with the pilot's input, raids stay off, and the round ends
 * when every opponent is beaten (or driven off), the ship is disabled, or the time cap is reached. A round that has
 * ended does not step. The disabled ship's tow is never shown: the sandbox stops on the tick before it.
 */
export function stepSimRound(content: Content, round: SimRound, input: FlightInput): { round: SimRound; events: GameEvent[] } {
  if (round.outcome !== null) return { round, events: [] };
  const out = stepWorld(content, round.state, input);
  const events = out.events;
  const s = pinned(round.state, out.state);
  const tally = count(round.tally, s, events);
  // Disabled: the round ends on the hit, before the tow (its docking, fee and trip home are the real game's, not the arena's).
  const disabled = events.findIndex((e) => e.type === 'ShipDisabled');
  if (disabled >= 0) {
    // The tow's own events come just before ShipDisabled (combat.ts disableShip: the wing breaking off, the target
    // cleared, the trip to the station's sector, the boss withdrawing); none of them happened in the arena.
    let cut = disabled;
    while (cut > 0 && towEvent(events[cut - 1]!)) cut--;
    const shown = events.slice(0, cut);
    const wreck: GameState = { ...round.state, tick: round.state.tick + 1, combat: { ...round.state.combat, hull: 0, shield: 0, firing: false } };
    return { round: { ...round, state: wreck, tally: count(round.tally, round.state, shown), outcome: 'lost' }, events: shown };
  }
  const left = [...round.left, ...events.flatMap((e) => (e.type === 'EnemyLeft' && round.foes.includes(e.enemy) ? [e.enemy] : []))];
  let outcome: SimOutcome | null = null;
  if (foesLeft(round, s) === 0) {
    const resolved = events.find((e) => e.type === 'EncounterResolved' && e.encounter === SIM_BOSS_ENCOUNTER);
    const beaten = round.opponent.boss ? resolved?.type === 'EncounterResolved' && resolved.outcome !== 'stood-down' : left.length === 0;
    outcome = beaten ? 'beaten' : 'driven-off';
  } else if (tally.ticks >= round.capTicks) outcome = 'timeout';
  return { round: { ...round, state: s, tally, left, outcome }, events };
}

/** An event the tow emits ahead of ShipDisabled (src/domain/combat.ts disableShip, world.ts enterSector). */
export function towEvent(e: GameEvent): boolean {
  return (
    (e.type === 'EnemyLeft' && e.reason === 'broke-off') ||
    (e.type === 'TargetChanged' && e.target === null) ||
    e.type === 'SectorChanged' ||
    e.type === 'EncounterWithdrew' ||
    e.type === 'MiningStopped' ||
    e.type === 'BoardingBroken'
  );
}

/** A player command in the round: only the fight's commands (SIM_COMMANDS); the rest is refused with `sim-open`. */
export function simCommand(content: Content, round: SimRound, command: Command): Result<{ round: SimRound; events: readonly GameEvent[] }> {
  if (round.outcome !== null) return fail('sim-over', 'The round is over');
  if (!SIM_COMMANDS.has(command.type)) return fail('sim-open', 'Leave the sim first');
  const r = applyCommand(content, round.state, command);
  if (!r.ok) return r;
  // A cast is a command, not a tick: counted here (M7-SIGILS-01).
  const casts = round.tally.casts + r.value.events.filter((e) => e.type === 'SpellCast').length;
  return ok({ round: { ...round, state: pinned(round.state, r.value.state), tally: { ...round.tally, casts } }, events: r.value.events });
}

/** End a round early (the player stops it). */
export function stopSimRound(round: SimRound): SimRound {
  return round.outcome !== null ? round : { ...round, outcome: 'stopped' };
}

/** The result card's numbers for a round that has ended. */
export function simResult(content: Content, round: SimRound): SimResult {
  const stats = shipStats(content, round.state);
  const t = round.tally;
  const seconds = t.ticks / 30;
  const dealt = t.byGun.reduce((a, b) => a + b, 0) + t.spellDamage;
  return {
    opponent: round.opponent,
    trial: round.trial,
    outcome: round.outcome ?? 'stopped',
    seconds,
    capSeconds: round.opponent.capSeconds,
    shieldTaken: Math.round(t.shieldTaken / 1000),
    hullTaken: Math.round(t.hullTaken / 1000),
    shieldMax: stats.shieldMax,
    hullMax: stats.hullMax,
    dps: seconds === 0 ? 0 : Math.round(dealt / 1000 / seconds),
    accuracy: t.shots === 0 ? null : Math.round((t.hits * 100) / t.shots),
    guns: stats.weapons.map((w, i) => ({ slot: w.slot, module: w.module, damage: Math.round((t.byGun[i] ?? 0) / 1000) })),
    spellDamage: Math.round(t.spellDamage / 1000),
    casts: t.casts,
    peakHeatPercent: Math.round(t.peakHeat / 1000),
    lockedSeconds: Math.round(t.lockedTicks / 30),
    powerUsed: stats.powerUsed,
    powerBudget: stats.powerBudget,
  };
}

const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
type CommandBody = Command extends infer C ? (C extends { id: string } ? Omit<C, 'id'> : never) : never;

/** Holding station and steering to aim (no turn assist): a light touch on the stick toward (dx, dy), braking. Shared with ttk. */
export function aim(dx: number, dy: number): FlightInput {
  const d = Math.hypot(dx, dy);
  return d === 0 ? HOLD : { thrust: { x: (dx / d) * 0.2, y: (dy / d) * 0.2 }, brake: true };
}

/**
 * The ttk harness's "holds" pilot (M4-13): close on the target to just inside your shortest gun's range, then hold and
 * steer the nose onto it. Shared by tools/balance/ttk.ts duels and headless sim rounds.
 */
export function holdingInput(content: Content, s: GameState, target: Pick<EnemyState, 'x' | 'y'>): FlightInput {
  const dx = target.x - s.ship.x;
  const dy = target.y - s.ship.y;
  const d = Math.hypot(dx, dy) || 1;
  return d > shipStats(content, s).weaponMinRange - 15 ? { thrust: { x: dx / d, y: dy / d }, brake: false } : aim(dx, dy);
}

/**
 * A whole round with no player at the stick (tests and tools): the holding pilot picks the nearest opponent, fires,
 * and flies until the round ends. Deterministic for the same real state, tier, trial and round number.
 */
export function simRoundHeadless(content: Content, real: GameState, tier: SimTier, trial: TrialFit, roundNo: number): Result<SimResult> {
  const started = startSimRound(content, real, tier, trial, roundNo);
  if (!started.ok) return started;
  let round = started.value;
  let serial = 0;
  const say = (body: CommandBody): void => {
    const r = simCommand(content, round, { ...body, id: `sim.${serial++}` } as Command);
    if (r.ok) round = r.value.round;
  };
  while (round.outcome === null) {
    const s = round.state;
    const foes = hostiles(s).filter((e) => !e.group?.startsWith('part:') && !e.group?.startsWith('beacon:'));
    const near = foes.sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0] ?? null;
    let input = HOLD;
    if (near !== null) {
      if (s.target !== near.id) say({ type: 'SelectTarget', target: near.id });
      if (!round.state.combat.firing) say({ type: 'SetFiring', firing: true });
      input = holdingInput(content, round.state, near);
    } else {
      const post = round.state.encounter.scripted.find((e) => e.id === SIM_BOSS_ENCOUNTER);
      if (post) input = holdingInput(content, round.state, post);
    }
    round = stepSimRound(content, round, input).round;
  }
  return ok(simResult(content, round));
}
