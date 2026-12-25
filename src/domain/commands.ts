import { SIM_HZ } from './clock.ts';
import { awakeRocks, disturbMoon } from './falserocks.ts';
import { acceptSurrender, boardingBlocker, boardingBlockerText, contest, MAX_SHIPS, surrenderBlocker, surrenderBlockerText } from './boarding.ts';
import { parkHull, standDown } from './encounters.ts';
import { notePrices, restrictedBlocker, tradeBuyQuote, tradeSellQuote } from './trade.ts';
import { ABANDON_REPUTATION, completionBlocker, dockedBoardStation, markBoardLeft, MAX_ACCEPTED, refreshBoardOnDock, turnOver } from './contracts.ts';
import { assignBlocker, captainFee, hasCaptain } from './fleet.ts';
import { clauseBonusPermille, knownPhrases, learnPhrase } from './language.ts';
import { deepScanBlocker, deepScanRange, PULSE_COOLDOWN_TICKS, pulseReadyIn, pulseSignals } from './scanner.ts';
import { changeReputation, contractRefusal, priceAt, restitutionCost } from './reputation.ts';
import { addUnits, buildBlocker, buildingCost, claimBlocker, colonyAt, storageCapacity, storageUsed, withColony } from './colony.ts';
import { routeBlocker } from './trade-dock.ts';
import type { ClaimSiteDef, Content, LandmarkDef, SectorDef, StationDef } from './content-types.ts';
import { droneBuyBlocker } from './drones.ts';
import { arrivalAt, atTheDock, enterSector, gateOpen, laneFuel, presentLandmarks, visibleContacts } from './world.ts';
import { applyEffects, choiceBlocker, openingNode, stepMissions } from './missions.ts';
import { cargoUsed, type ElectiveCondition, fail, isQuantity, NO_PILOT_FIRE, NO_VOLLEY, STANDARD_LIVERY, type VolleySide, type ColonyState, type DroneTask, type FleetOrder, MAX_CREDITS, ok, type GameEvent, type GameState, type Result, type StoredShip, type TradeOrder } from './state.ts';
import { discounted, specialistPermille } from './specialists.ts';
import { evaluateFit, shipStats, slotBlocker } from './stats.ts';
import { openSpotQuote, shipHull, slotTakes, sortedSpots, spotRefund, spotShipById } from './extra-spots.ts';
import { isFireMode, weaponSlotIds, withFireMode, type FireMode } from './fire-modes.ts';
import { RESTOCKED } from './missile-racks.ts';
import { launchMissileSalvo, MISSILE_REFUSALS, missileSalvo } from './combat.ts';
import { CHARGE_REFUSALS, chargeHeld, chargeSides, releasedVolley, sidesProblem, withCharge, withoutCharge } from './volley.ts';
import { aimProblem, handsOnHostile } from './aim.ts';
import { addHeat, phaseBlocker, strafeBlocker } from './systems.ts';
import { castSpell, spellBlocker } from './sigils.ts';
import { driftSide, sideKick } from './flight.ts';
import { hostileById, withdrawWing } from './hostiles.ts';
import { convoyOfAlly } from './scenarios.ts';
import { advanceTutorial, firstReplayStep, isLearned, lastTutorialStep, replayBlocker } from './tutorial.ts';
import { dismissBlocker, dismissEscort, hireBlocker, hireEscort, launchBlocker, launchExpedition, noteExpeditionEvents, noteWingEvents } from './expeditions.ts';
import { buildQuote, cancelJob, inYard, moduleQuote, queueJob, restoreHeadStart, restoreQuote } from './shipyard.ts';
import { setDecal, setLivery, setTitle } from './cosmetics.ts';
import { stepMastery } from './mastery.ts';
import { abandonElective, FIT_LOCKED_TEXT, fitLocked, GUNS_LOCKED_TEXT, gunsLocked, startElective, stepElective } from './electives.ts';
import { lureBlocker, lureOf } from './lure.ts';
import { sensorsFouled } from './fauna.ts';
import { noduleAt } from './parts.ts';
import { consoleAt, powerBlocker, routePower } from './vaults.ts';
import { handOverRescues } from './rescue.ts';
import { checkPilotName } from './pilot.ts';
import { isSanctum, sanctumRefitBlocker } from './sanctum.ts';
import { STRIKE_REFUSALS, strikeBell, strikeBlocker } from './chord-bells.ts';
import { crushBlocker, grabBlocker, grabRock, releaseBlocker, releaseRock, sellRock, sellRockBlocker, stopCrush } from './cradle.ts';
import { ALLOWED_WHILE_DOCKING, berthFor, dockSequence, finalShip, undockSequence, type DockSequence } from './docking.ts';

export type Command =
  | { readonly id: string; readonly type: 'SelectTarget'; readonly target: string | null }
  | { readonly id: string; readonly type: 'StartMining' }
  | { readonly id: string; readonly type: 'StopMining' }
  | { readonly id: string; readonly type: 'Dock'; readonly station: string }
  | { readonly id: string; readonly type: 'Undock' }
  /** Finish a docking or undocking sequence at once (M7-STATION-PILOT): the same end state, now. */
  | { readonly id: string; readonly type: 'SkipDocking' }
  | { readonly id: string; readonly type: 'Sell'; readonly resource: string; readonly units: number; readonly quoteVersion: number }
  | { readonly id: string; readonly type: 'SellAll'; readonly quoteVersion: number }
  | { readonly id: string; readonly type: 'Buy'; readonly resource: string; readonly units: number; readonly quoteVersion: number }
  | { readonly id: string; readonly type: 'BuyModule'; readonly module: string }
  | { readonly id: string; readonly type: 'Install'; readonly slot: string; readonly instance: string; readonly expectedFitVersion: number }
  | { readonly id: string; readonly type: 'Uninstall'; readonly slot: string; readonly expectedFitVersion: number }
  /**
   * Have this station's shipyard open an extra spot on one of your ships for its yard fee (M6-HARDPOINTS-02): the ship
   * being flown or one parked here. Made against the ship's fit version and the fee the Workshop showed; refused if
   * either moved.
   */
  | { readonly id: string; readonly type: 'OpenExtraSpot'; readonly ship: string; readonly spot: string; readonly expectedFitVersion: number; readonly quotedPrice: number }
  | { readonly id: string; readonly type: 'Talk'; readonly contact: string }
  | { readonly id: string; readonly type: 'ResolveChoice'; readonly dialogue: string; readonly node: string; readonly choice: string }
  | { readonly id: string; readonly type: 'SkipTutorial' }
  /** Put a just-in-time lesson away ("Got it", or the player did what it pointed at): never offered again. Idempotent. */
  | { readonly id: string; readonly type: 'DismissLesson'; readonly lesson: string }
  /** Coach the onboarding's actions again. Coaching only: nothing is granted, reset or repeated. */
  | { readonly id: string; readonly type: 'ReplayTutorial' }
  | { readonly id: string; readonly type: 'EndTutorialReplay' }
  | { readonly id: string; readonly type: 'Claim'; readonly site: string }
  | { readonly id: string; readonly type: 'Build'; readonly def: string; readonly socket: number }
  | { readonly id: string; readonly type: 'SetRecipe'; readonly building: string; readonly recipe: string | null }
  | { readonly id: string; readonly type: 'SetFiring'; readonly firing: boolean }
  /** One shot at a Quor bell (M7-ALIEN-01, src/domain/chord-bells.ts): it answers at half the beat for the visit. */
  | { readonly id: string; readonly type: 'StrikeBell'; readonly landmark: string }
  | { readonly id: string; readonly type: 'Repair' }
  | { readonly id: string; readonly type: 'BuyHull'; readonly hull: string }
  | { readonly id: string; readonly type: 'Jump'; readonly gate: string }
  | { readonly id: string; readonly type: 'Salvage'; readonly landmark: string }
  | { readonly id: string; readonly type: 'SwitchShip'; readonly ship: string }
  | { readonly id: string; readonly type: 'SellShip'; readonly ship: string }
  | { readonly id: string; readonly type: 'StartBoarding' }
  | { readonly id: string; readonly type: 'AcceptContract'; readonly contract: string }
  | { readonly id: string; readonly type: 'DeclineContract'; readonly contract: string }
  | { readonly id: string; readonly type: 'CompleteContract'; readonly contract: string }
  | { readonly id: string; readonly type: 'AbandonContract'; readonly contract: string }
  | { readonly id: string; readonly type: 'MakeAmends' }
  | { readonly id: string; readonly type: 'ScanPulse' }
  | { readonly id: string; readonly type: 'StartDeepScan' }
  | { readonly id: string; readonly type: 'HireCaptain'; readonly ship: string }
  | { readonly id: string; readonly type: 'AssignJob'; readonly ship: string; readonly order: FleetOrder }
  | { readonly id: string; readonly type: 'RecallShip'; readonly ship: string }
  | { readonly id: string; readonly type: 'BuyPhrasebook' }
  | { readonly id: string; readonly type: 'CancelBoarding' }
  | { readonly id: string; readonly type: 'BuyDrone'; readonly def: string }
  | { readonly id: string; readonly type: 'AssignDrone'; readonly drone: string; readonly task: DroneTask | null }
  | { readonly id: string; readonly type: 'Transfer'; readonly resource: string; readonly units: number; readonly direction: 'to-colony' | 'to-ship' }
  /** Give a trade dock at the colony in reach its standing order, or clear it (null). Only while its shuttle is home. */
  | { readonly id: string; readonly type: 'SetRoute'; readonly building: string; readonly order: TradeOrder | null }
  | { readonly id: string; readonly type: 'OpenComms' }
  | { readonly id: string; readonly type: 'PinMission'; readonly mission: string | null }
  | { readonly id: string; readonly type: 'UseSupply'; readonly supply: string }
  /** Offer a beaten crew its terms (masterplan 3.2 "broker a surrender"): pay its price and the hull is yours. */
  | { readonly id: string; readonly type: 'OfferSurrender'; readonly enemy: string }
  /** Tow a vacant wreck home whole (masterplan 3.2 "recover a vacant equivalent wreck without violence"). */
  | { readonly id: string; readonly type: 'RecoverWreck'; readonly landmark: string }
  /** Trigger the fitted phase screen (masterplan defence "temporary evasion"): incoming fire misses for a few seconds. */
  | { readonly id: string; readonly type: 'ActivatePhase' }
  /**
   * Fire the hull's side thrusters (M6-COMBAT-04, STRAFE): a kick across the nose toward `side` without turning; null =
   * the way the ship already drifts across its nose (20 u/s or more), else the other side from the last kick. Only hulls with side thrusters (content/hulls.json `strafe`).
   */
  | { readonly id: string; readonly type: 'Strafe'; readonly side: 'left' | 'right' | null }
  /**
   * Cast the spell behind spell button `button` (1 or 2; M7-SIGILS-01, src/domain/sigils.ts): pays its share of the
   * shield. `direction`: where Fold goes (radians, 0 = north; the stick), null = along the nose; other spells ignore it.
   */
  | { readonly id: string; readonly type: 'CastSpell'; readonly button: number; readonly direction: number | null }
  /**
   * The MISSILE button (M7-COMBAT-HANDSON, src/domain/missile-racks.ts): one missile from every loaded rack with
   * missiles left that reaches and bears on the selected hostile (else the hands-on pick). Each rack then reloads for
   * its cadence; its magazine refills when the ship docks.
   */
  | { readonly id: string; readonly type: 'LaunchMissiles' }
  /**
   * Charge and release (M7-COMBAT-STYLES, src/domain/volley.ts): begin charging a volley on these sides (a phone's FIRE
   * names every side; a PC's mouse buttons name theirs), or add sides to the charge held. Heat climbs while it is held.
   */
  | { readonly id: string; readonly type: 'StartCharge'; readonly sides: readonly VolleySide[] }
  /**
   * Let the charge go toward a world point (null: the hands-on target, else ahead of the nose): a light shot, an early
   * volley or a full one by how long it was held; held past the band, the guns lock out instead.
   */
  | { readonly id: string; readonly type: 'ReleaseCharge'; readonly point: { readonly x: number; readonly y: number } | null }
  /** Start an offered expedition's clock (docked where it launches, every required manifest line ticked). */
  | { readonly id: string; readonly type: 'LaunchExpedition'; readonly expedition: string }
  /** Hire an expedition's escort wing: its escrow leaves your credits now and is paid out on arrival. */
  | { readonly id: string; readonly type: 'HireEscort'; readonly expedition: string; readonly offer: string }
  /** Release the escort while docked: every credit still in escrow comes back. */
  | { readonly id: string; readonly type: 'DismissEscort'; readonly expedition: string }
  /** Release a lure (cargo the creature wants) near a scripted creature: it follows the scent off (masterplan 5.2 decoy). */
  | { readonly id: string; readonly type: 'ReleaseLure'; readonly encounter: string }
  /** Queue a hull build from a plan at a shipyard of the colony in reach. */
  | { readonly id: string; readonly type: 'QueueHull'; readonly building: string; readonly plan: string }
  /** Queue the restoration of a damaged parked ship at a shipyard of the colony in reach. */
  | { readonly id: string; readonly type: 'QueueRestore'; readonly building: string; readonly ship: string }
  /** Cancel a shipyard job: its materials, fee and voucher come back. */
  | { readonly id: string; readonly type: 'CancelYardJob'; readonly building: string; readonly job: string }
  /** Route a vault's power to one of its consoles (masterplan 6.3): the next in its sequence lights; any other surges (src/domain/vaults.ts). */
  | { readonly id: string; readonly type: 'RouteVaultPower'; readonly vault: string; readonly console: string }
  /** Set the pilot's face and name (M6-PILOT-01): at a new game, or later from the Ship tab's Pilot card. Look only. */
  | { readonly id: string; readonly type: 'SetPilot'; readonly name: string; readonly portrait: string }
  /**
   * Set how the gun in a weapon slot of the flown ship fires under Aim per gun (M7-COMBAT-FIREMODES,
   * src/domain/fire-modes.ts): `auto` on its own at the target, `manual` at the reticle on its button. Docked or in
   * flight: it is a control choice like the Aim setting (no power, stats, price or fit version changes).
   */
  | { readonly id: string; readonly type: 'SetGunFireMode'; readonly slot: string; readonly mode: FireMode }
  /** Queue a module from a module plan at a shipyard of the colony in reach (M8-ENDGAME E1a): it joins the locker when done. */
  | { readonly id: string; readonly type: 'QueueModule'; readonly building: string; readonly plan: string }
  /** Paint a ship with an unlocked livery (M8-ENDGAME E1a, src/domain/cosmetics.ts): docked, the flown ship or one parked here. */
  | { readonly id: string; readonly type: 'SetLivery'; readonly ship: string; readonly livery: string }
  /** Show an earned title by the pilot's name, or none (M8-ENDGAME E1a). */
  | { readonly id: string; readonly type: 'SetTitle'; readonly title: string | null }
  /** Wear an unlocked hull decal, or none (M8-ENDGAME E1a). */
  | { readonly id: string; readonly type: 'SetDecal'; readonly decal: string | null }
  /**
   * Start an elective at the Charter board docked at (M8-ENDGAME E1b, src/domain/electives.ts): a tier 1 to 5, the
   * option where it has one (else null), and the challenge conditions taken. Refused while another runs.
   */
  | { readonly id: string; readonly type: 'StartElective'; readonly elective: string; readonly tier: number; readonly option: string | null; readonly conditions: readonly ElectiveCondition[] }
  /** End the elective under way, anywhere, with nothing lost (nothing is paid). */
  | { readonly id: string; readonly type: 'AbandonElective' }
  /**
   * Rock capture (M7-WORLDBREAKER-02, src/domain/cradle.ts), on a hull with a grip: close the jaws on a whole rock in
   * reach, let the held rock go (lost, in open space), start or stop the jaw cutters grinding it into the hold, and sell
   * it whole at the station docked at (a market command: it carries the quote version it was made against).
   */
  | { readonly id: string; readonly type: 'GrabRock'; readonly rock: string }
  | { readonly id: string; readonly type: 'ReleaseRock' }
  | { readonly id: string; readonly type: 'CrushRock'; readonly on: boolean }
  | { readonly id: string; readonly type: 'SellRock'; readonly quoteVersion: number };

export interface Outcome {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
  /** True when this command id was already applied; state is unchanged. */
  readonly duplicate: boolean;
}

const PROCESSED_LIMIT = 64;
export { MAX_SHIPS };
export const JUMP_RANGE = 70;
export const SALVAGE_RANGE = 70;
/** Lanes between systems burn these (masterplan: one per jump). */
export const FUEL_CELL = 'resource.fuel-cell';

export function sectorOf(content: Content, state: GameState): SectorDef {
  const sector = content.sectors.get(state.sectorId);
  if (!sector) throw new Error(`state references unknown sector ${state.sectorId}`);
  return sector;
}

export function distanceToAsteroidSurface(state: GameState, asteroidId: string): number | null {
  const a = state.asteroids.find((x) => x.id === asteroidId);
  if (!a) return null;
  return Math.hypot(state.ship.x - a.x, state.ship.y - a.y) - a.radius;
}

/**
 * The player's colony the ship is close enough to manage, with its site, or null. Orders (build, recipes,
 * drones, transfers, routes) go to this colony. Content keeps claim sites' manage radii apart, so at most
 * one is ever in reach; the nearest wins regardless.
 */
export function colonyInReach(content: Content, state: GameState): { readonly site: ClaimSiteDef; readonly colony: ColonyState } | null {
  if (state.colonies.length === 0 || state.dockedAt !== null) return null;
  let best: { site: ClaimSiteDef; colony: ColonyState; d: number } | null = null;
  for (const site of sectorOf(content, state).claimSites) {
    const colony = colonyAt(state, site.id);
    if (colony === null) continue;
    const d = Math.hypot(state.ship.x - site.x, state.ship.y - site.y);
    if (d <= site.manageRadius && (best === null || d < best.d)) best = { site, colony, d };
  }
  return best === null ? null : { site: best.site, colony: best.colony };
}

/** Why mining cannot start/continue right now, or null if it can. */
export function miningBlocker(content: Content, state: GameState): 'no-target' | 'docked' | 'no-tool' | 'depleted' | 'out-of-range' | 'cargo-full' | null {
  if (state.dockedAt !== null) return 'docked';
  const asteroid = state.asteroids.find((a) => a.id === state.target);
  if (!asteroid || awakeRocks(state).has(asteroid.id)) return 'no-target';
  const stats = shipStats(content, state);
  if (stats.miningRateMilli <= 0) return 'no-tool';
  if (asteroid.remaining <= 0) return 'depleted';
  if (Math.hypot(state.ship.x - asteroid.x, state.ship.y - asteroid.y) - asteroid.radius > sectorOf(content, state).miningRange) return 'out-of-range';
  if (cargoUsed(state.cargo) >= stats.cargoCapacity) return 'cargo-full';
  return null;
}

/**
 * Validate and apply one command atomically. On failure the state is
 * untouched. Re-sending an already applied command id is a no-op that
 * reports `duplicate`, so retries can never double-pay or double-charge.
 */
export function applyCommand(content: Content, state: GameState, command: Command): Result<Outcome> {
  if (typeof command.id !== 'string' || command.id.length === 0) return fail('bad-command', 'command id is required');
  if (state.processedCommands.includes(command.id)) return ok({ state, events: [], duplicate: true });

  const result = execute(content, state, command);
  if (!result.ok) return result;
  const events = [...result.value.events];
  const committed: GameState = {
    ...result.value.state,
    revision: state.revision + 1,
    processedCommands: [...state.processedCommands, command.id].slice(-PROCESSED_LIMIT),
  };
  const withExpeditions = noteExpeditionEvents(content, committed, events);
  const withMissions = noteWingEvents(content, stepMissions(content, withExpeditions, events), events);
  // The elective under way (M8-ENDGAME E1b): the credits this command itself spent count toward low-cost.
  const withElective = stepElective(content, withMissions, events, Math.max(0, state.credits - result.value.state.credits));
  const withTutorial = advanceTutorial(content, withElective, events);
  // The legacy record and mastery latches (M8-ENDGAME E1a, src/domain/mastery.ts).
  const withMastery = stepMastery(content, state, withTutorial, events, true);
  return ok({ state: withMastery, events, duplicate: false });
}

type Exec = Result<{ state: GameState; events: GameEvent[] }>;
/** Refused under an elective's fixed loadout (plan §4.3: fitting, switching ship and buying modules). */
const FIT_LOCKED_COMMANDS: ReadonlySet<Command['type']> = new Set(['BuyModule', 'Install', 'Uninstall', 'OpenExtraSpot', 'SwitchShip']);
/** Refused under an elective's escort-only condition (your own guns do not fire); `SetFiring` only when it would start firing. */
const GUNS_LOCKED_COMMANDS: ReadonlySet<Command['type']> = new Set(['LaunchMissiles', 'StartCharge', 'ReleaseCharge']);
const done = (state: GameState, ...events: GameEvent[]): Exec => ok({ state, events });
const setFlag = (state: GameState, key: string): GameState => (state.flags[key] ? state : { ...state, flags: { ...state.flags, [key]: true } });

/**
 * A docking sequence starts (M7-STATION-PILOT): the cutters, the boarding link and a deep scan break off at once, as
 * they did when docking was instant; the station is selected. The guns stay as they were until the clamps lock.
 */
function beginDock(state: GameState, seq: DockSequence, events: GameEvent[]): GameState {
  if (state.mining.active) events.push({ type: 'MiningStopped', reason: 'docked' });
  if (state.boarding) events.push({ type: 'BoardingBroken', enemy: state.boarding.enemy, reason: 'docked' });
  if (state.scanner.deep) events.push({ type: 'DeepScanBroken', target: state.scanner.deep.target, reason: 'docked' });
  if (state.target !== seq.station) events.push({ type: 'TargetChanged', target: seq.station });
  events.push({ type: 'DockingStarted', station: seq.station, berth: seq.berth.id, mode: seq.mode });
  return {
    ...state,
    docking: seq,
    boarding: null,
    scanner: { ...state.scanner, deep: null },
    target: seq.station,
    mining: { active: false, accumulator: 0 },
    // A held rock rides in with the ship; its cutters stop (M7-WORLDBREAKER-02).
    systems: stopCrush(state.systems, 'docked', events),
  };
}

/** Start a docking sequence flown into a berth's mouth by hand (stepWorld calls this; src/domain/docking.ts `handCapture`). */
export function beginHandDock(content: Content, state: GameState, station: StationDef, berth: Parameters<typeof dockSequence>[1], events: GameEvent[]): GameState {
  const radius = content.hulls.get(state.hullId)!.collisionRadius;
  return beginDock(state, dockSequence(station, berth, state.ship, radius, state.tick, 'hand'), events);
}

/**
 * The clamps lock (M7-STATION-PILOT): docked at `station`, everything the old instant dock did. The ship rests in its
 * berth, still.
 */
export function completeDock(content: Content, state: GameState, station: StationDef, events: GameEvent[]): GameState {
  // The wing breaks off as you dock (set pieces pause; src/domain/scenarios.ts).
  const clear = withdrawWing(state, events);
  events.push({ type: 'Docked', station: station.id });
  const next: GameState = {
    ...clear,
    docking: null,
    boarding: null,
    scanner: { ...state.scanner, deep: null },
    dockedAt: station.id,
    target: station.id,
    mining: { active: false, accumulator: 0 },
    combat: { ...state.combat, firing: false },
    ship: { ...state.ship, vx: 0, vy: 0, throttle: 0, spin: 0 },
    // Docking restocks every missile rack, free (M7-COMBAT-HANDSON, src/domain/missile-racks.ts).
    // A held rock comes into the dock with the ship; its cutters stop (M7-WORLDBREAKER-02).
    systems: { ...stopCrush(clear.systems, 'docked', events), racks: RESTOCKED, pilotFire: NO_PILOT_FIRE, volley: NO_VOLLEY },
  };
  // Docking shows the board and the market: both are remembered (masterplan 3.1: learn spreads).
  // Quest cargo due here is handed over (src/domain/rescue.ts: a rescued probe).
  const delivered = handOverRescues(content, next, station.id, events);
  return notePrices(setFlag(refreshBoardOnDock(content, delivered, station), 'did.dock'), station.id);
}

/**
 * Put the ship at the end of the sequence under way, now (M7-STATION-PILOT): docked in its berth, or out of it with the
 * helm handed back. The SKIP button and every save use it, so both end where letting it run would have.
 */
export function settleDocking(content: Content, state: GameState, events: GameEvent[]): GameState {
  const seq = state.docking;
  if (seq === null) return state;
  const ship = finalShip(seq, state.ship);
  if (seq.kind === 'undock') {
    events.push({ type: 'BerthCleared', station: seq.station, berth: seq.berth.id });
    return { ...state, docking: null, ship };
  }
  const station = sectorOf(content, state).stations.find((s) => s.id === seq.station);
  if (station === undefined) return { ...state, docking: null };
  return completeDock(content, { ...state, ship }, station, events);
}

function execute(content: Content, state: GameState, command: Command): Exec {
  const sector = sectorOf(content, state);

  // While a conversation is open the world is paused; only the answer is accepted.
  if (state.dialogue !== null && command.type !== 'ResolveChoice') return fail('in-dialogue', 'finish the conversation first');
  // While the autopilot docks or undocks the ship (M7-STATION-PILOT), only skipping it and a few harmless commands go through.
  if (state.docking !== null && !ALLOWED_WHILE_DOCKING.has(command.type)) return fail('docking', state.docking.kind === 'dock' ? 'Docking under way. Tap SKIP to finish it.' : 'Leaving the berth. Tap SKIP to finish it.');

  // Challenge conditions of the elective under way (M8-ENDGAME E1b): a fixed loadout, silent guns.
  if (FIT_LOCKED_COMMANDS.has(command.type) && fitLocked(state)) return fail('fit-locked', FIT_LOCKED_TEXT);
  if ((GUNS_LOCKED_COMMANDS.has(command.type) || (command.type === 'SetFiring' && command.firing)) && gunsLocked(state)) return fail('guns-locked', GUNS_LOCKED_TEXT);

  switch (command.type) {
    case 'SelectTarget': {
      if (command.target !== null) {
        const exists = state.asteroids.some((a) => a.id === command.target && a.remaining > 0 && !awakeRocks(state).has(a.id)) || sector.stations.some((s) => s.id === command.target) || visibleContacts(sector, state).some((c) => c.id === command.target) || sector.claimSites.some((c) => c.id === command.target) || hostileById(state, command.target) !== null || (convoyOfAlly(state, command.target) !== null && content.scenarios.convoys.get(convoyOfAlly(state, command.target)!.convoy.id)!.sector === state.sectorId) || sector.gates.some((g) => g.id === command.target) || presentLandmarks(sector, state).some((l) => l.id === command.target) || noduleAt(content, state, command.target) !== null || consoleAt(content, state, command.target) !== null;
        if (!exists) return fail('unknown-target', `nothing to select: ${String(command.target)}`);
      }
      if (command.target === state.target) return done(state);
      const mining = state.mining.active ? { active: false, accumulator: 0 } : state.mining;
      const events: GameEvent[] = [{ type: 'TargetChanged', target: command.target }];
      if (state.mining.active) events.push({ type: 'MiningStopped', reason: 'manual' });
      const combat = state.combat.firing ? { ...state.combat, firing: false } : state.combat;
      if (state.combat.firing) events.push({ type: 'FiringChanged', firing: false });
      if (state.scanner.deep) events.push({ type: 'DeepScanBroken', target: state.scanner.deep.target, reason: 'target' });
      // A new target: the turrets wait for your next shot (M7-COMBAT-HANDSON).
      const systems = state.systems.pilotFire.enemy === null ? state.systems : { ...state.systems, pilotFire: NO_PILOT_FIRE };
      return done({ ...state, target: command.target, mining, combat, systems, scanner: { ...state.scanner, deep: null } }, ...events);
    }

    case 'StartMining': {
      // The jaws hold a rock (M7-WORLDBREAKER-02): the tools only crush it (CrushRock).
      if (state.systems.cradle !== null) return fail('jaws-busy', 'cradle.jaws-busy');
      const blocker = miningBlocker(content, state);
      if (blocker !== null) return fail(blocker, miningBlockerText(blocker));
      if (state.mining.active) return done(state);
      // A dormant false moon counts each cut (src/domain/falserocks.ts); it wakes on the last one.
      const cut: GameEvent[] = [];
      const counted = disturbMoon(content, state, cut);
      return done({ ...counted, mining: { active: true, accumulator: 0 } }, { type: 'MiningStarted', asteroid: state.target! }, ...cut);
    }

    case 'StopMining': {
      if (!state.mining.active) return done(state);
      return done({ ...state, mining: { active: false, accumulator: 0 } }, { type: 'MiningStopped', reason: 'manual' });
    }

    case 'Dock': {
      if (state.dockedAt !== null) return fail('already-docked', 'already docked');
      const station = sector.stations.find((s) => s.id === command.station);
      if (!station) return fail('unknown-station', `no station ${command.station}`);
      if (Math.hypot(state.ship.x - station.x, state.ship.y - station.y) > station.dockRadius) return fail('out-of-range', 'fly closer to dock');
      // The autopilot takes the ship to its berth (M7-STATION-PILOT, src/domain/docking.ts); docked when it locks in.
      const berth = berthFor(content, state, station);
      if (berth === null) return fail('no-berth', 'No berth here takes your hull.');
      const radius = content.hulls.get(state.hullId)!.collisionRadius;
      const events: GameEvent[] = [];
      return done(beginDock(state, dockSequence(station, berth, state.ship, radius, state.tick, 'auto'), events), ...events);
    }

    case 'SkipDocking': {
      if (state.docking === null) return fail('not-docking', 'Nothing to skip.');
      const events: GameEvent[] = [{ type: 'DockingSkipped', station: state.docking.station, kind: state.docking.kind }];
      return done(settleDocking(content, state, events), ...events);
    }

    case 'Undock': {
      if (state.dockedAt === null) return fail('not-docked', 'not docked');
      const station = sector.stations.find((s) => s.id === state.dockedAt);
      // The ship leaves the berth it is in, the way it came (M7-STATION-PILOT): out of the mouth, then the helm is yours.
      const berth = station === undefined ? null : berthFor(content, state, station);
      const docking = berth === null ? null : undockSequence(state.dockedAt, berth, state.tick);
      const ship = berth === null ? state.ship : { ...state.ship, x: berth.x, y: berth.y, vx: 0, vy: 0, heading: berth.heading, throttle: 0, spin: 0 };
      // The prices you leave with (after your own trades) are the ones you remember.
      return done(notePrices(markBoardLeft({ ...state, dockedAt: null, ship, docking }, state.dockedAt), state.dockedAt), { type: 'Undocked', station: state.dockedAt });
    }

    case 'Sell':
    case 'SellAll': {
      const station = sector.stations.find((s) => s.id === state.dockedAt);
      if (!station) return fail('not-docked', 'dock to trade');
      const market = state.markets[station.id]!;
      if (command.quoteVersion !== market.version) return fail('stale-quote', 'prices changed; review the new quote');
      const lines: { resource: string; units: number }[] = [];
      if (command.type === 'Sell') {
        if (!isQuantity(command.units) || command.units === 0) return fail('bad-quantity', 'choose a whole number of units');
        if ((state.cargo[command.resource] ?? 0) < command.units) return fail('insufficient-cargo', 'you do not hold that many units');
        lines.push({ resource: command.resource, units: command.units });
      } else {
        for (const [resource, units] of Object.entries(state.cargo)) {
          const def = content.resources.get(resource);
          if (units > 0 && def && !def.protected && station.market[resource]) lines.push({ resource, units });
        }
        if (lines.length === 0) return fail('nothing-to-sell', 'no sellable cargo aboard');
      }
      const cargo = { ...state.cargo };
      const stock = { ...market.stock };
      let credits = state.credits;
      const events: GameEvent[] = [];
      for (const line of lines) {
        if (!content.resources.has(line.resource) || !station.market[line.resource]) return fail('not-traded', `${line.resource} is not traded here`);
        const quote = tradeSellQuote(content, state, station, line.resource, line.units, stock[line.resource] ?? 0);
        credits += quote.total;
        stock[line.resource] = quote.stockAfter;
        cargo[line.resource] = (cargo[line.resource] ?? 0) - line.units;
        events.push({ type: 'Sold', station: station.id, resource: line.resource, units: line.units, credits: quote.total, fee: quote.fee });
      }
      if (credits > MAX_CREDITS) return fail('credit-cap', 'credit balance limit reached');
      const held = Object.fromEntries(Object.entries(cargo).filter(([, units]) => units > 0));
      const next: GameState = { ...state, credits, cargo: held, markets: { ...state.markets, [station.id]: { version: market.version + 1, stock } } };
      return done(setFlag(next, 'did.sell'), ...events);
    }

    case 'Buy': {
      const station = sector.stations.find((s) => s.id === state.dockedAt);
      if (!station) return fail('not-docked', 'dock to trade');
      const market = state.markets[station.id]!;
      if (command.quoteVersion !== market.version) return fail('stale-quote', 'prices changed; review the new quote');
      if (!isQuantity(command.units) || command.units === 0) return fail('bad-quantity', 'choose a whole number of units');
      if (!content.resources.has(command.resource) || !station.market[command.resource]) return fail('not-traded', `${command.resource} is not traded here`);
      const restricted = restrictedBlocker(content, state, station, command.resource);
      if (restricted !== null) return fail('restricted', restricted);
      const quote = tradeBuyQuote(content, state, station, command.resource, command.units);
      if (quote.units < command.units) return fail('insufficient-stock', 'the station does not have that many units');
      if (quote.total > state.credits) return fail('insufficient-credits', 'not enough credits');
      if (cargoUsed(state.cargo) + command.units > shipStats(content, state).cargoCapacity) return fail('cargo-full', 'not enough cargo space');
      const next: GameState = {
        ...state,
        credits: state.credits - quote.total,
        cargo: { ...state.cargo, [command.resource]: (state.cargo[command.resource] ?? 0) + command.units },
        markets: { ...state.markets, [station.id]: { version: market.version + 1, stock: { ...market.stock, [command.resource]: quote.stockAfter } } },
      };
      return done(next, { type: 'Bought', station: station.id, resource: command.resource, units: command.units, credits: quote.total, fee: quote.fee });
    }

    case 'BuyModule': {
      const station = sector.stations.find((s) => s.id === state.dockedAt);
      if (!station) return fail('not-docked', 'dock to use the workshop');
      const def = content.modules.get(command.module);
      if (!def || !station.moduleShop.includes(command.module)) return fail('not-sold-here', 'this workshop does not sell that module');
      const restrictedModule = restrictedBlocker(content, state, station, def.id);
      if (restrictedModule !== null) return fail('restricted', restrictedModule);
      const price = priceAt(state, station, def.price);
      if (price > state.credits) return fail('insufficient-credits', `needs ${price} Cr`);
      const instance = `module-instance.${state.nextInstance}`;
      const next: GameState = { ...state, credits: state.credits - price, modules: { ...state.modules, [instance]: def.id }, nextInstance: state.nextInstance + 1 };
      return done(next, { type: 'ModuleBought', module: def.id, instance, credits: price });
    }

    case 'Install': {
      if (state.dockedAt === null) return fail('not-docked', 'dock to refit');
      if (command.expectedFitVersion !== state.fitVersion) return fail('stale-fit', 'the fit changed; review it again');
      const hull = shipHull(content, state);
      const slot = hull.slots.find((s) => s.id === command.slot);
      if (!slot) return fail('unknown-slot', `no slot ${command.slot}`);
      const sanctumInstall = sanctumRefitBlocker(sector.stations.find((s) => s.id === state.dockedAt), slot.type);
      if (sanctumInstall !== null) return fail('sanctum', sanctumInstall);
      const defId = state.modules[command.instance];
      const def = defId === undefined ? undefined : content.modules.get(defId);
      if (!def) return fail('not-owned', 'you do not own that module');
      if (Object.values(state.fit).includes(command.instance)) return fail('already-fitted', 'that module is already fitted');
      const elsewhere = state.hangar.find((sh) => Object.values(sh.fit).includes(command.instance));
      if (elsewhere) return fail('fitted-elsewhere', `that module is fitted to your ${elsewhere.name}; remove it there first`);
      if (!slotTakes(slot, def)) return fail('wrong-slot', `${def.name} needs a ${def.slotType} slot`);
      const others = Object.fromEntries(Object.entries(state.fit).map(([s, i]) => [s, state.modules[i]!]));
      const blocked = slotBlocker(content, state.hullId, slot.id, def.id, others, state.openedSpots);
      if (blocked !== null) return fail(def.unique && !blocked.startsWith('Size') ? 'unique-module' : 'wrong-size', blocked);
      const fit = { ...state.fit, [slot.id]: command.instance };
      const check = checkFit(content, state, fit);
      if (!check.ok) return check;
      const events: GameEvent[] = [];
      const previous = state.fit[slot.id];
      if (previous !== undefined) events.push({ type: 'ModuleRemoved', slot: slot.id, module: state.modules[previous]! });
      events.push({ type: 'ModuleInstalled', slot: slot.id, module: def.id });
      return done(setFlag(clampToFit(content, { ...state, fit, fitVersion: state.fitVersion + 1 }), 'did.fit'), ...events);
    }

    case 'Uninstall': {
      if (state.dockedAt === null) return fail('not-docked', 'dock to refit');
      if (command.expectedFitVersion !== state.fitVersion) return fail('stale-fit', 'the fit changed; review it again');
      const instance = state.fit[command.slot];
      if (instance === undefined) return fail('empty-slot', 'that slot is already empty');
      const sanctumRemove = sanctumRefitBlocker(sector.stations.find((s) => s.id === state.dockedAt), shipHull(content, state).slots.find((x) => x.id === command.slot)?.type ?? '');
      if (sanctumRemove !== null) return fail('sanctum', sanctumRemove);
      const fit = Object.fromEntries(Object.entries(state.fit).filter(([slot]) => slot !== command.slot));
      const check = checkFit(content, state, fit);
      if (!check.ok) return check;
      return done(clampToFit(content, { ...state, fit, fitVersion: state.fitVersion + 1 }), { type: 'ModuleRemoved', slot: command.slot, module: state.modules[instance]! });
    }

    case 'OpenExtraSpot': {
      if (typeof command.ship !== 'string' || typeof command.spot !== 'string' || !Number.isSafeInteger(command.quotedPrice) || command.quotedPrice < 0) return fail('bad-command', 'a ship, a spot and a price are required');
      const quote = openSpotQuote(content, state, command.ship, command.spot);
      if (quote.blocker !== null) return fail(quote.blocker.code, quote.blocker.text);
      const ship = spotShipById(state, command.ship)!;
      if (command.expectedFitVersion !== ship.fitVersion) return fail('stale-fit', 'the fit changed; review it again');
      if (quote.price !== command.quotedPrice) return fail('stale-quote', `the fee is now ${quote.price!.toLocaleString('en-US')} Cr; review it again`);
      const hull = content.hulls.get(ship.hullId)!;
      const openedSpots = sortedSpots(hull, [...(ship.openedSpots ?? []), command.spot]);
      // What was paid is kept with the ship (standing included): selling it refunds part of it (M6-HARDPOINTS-03).
      const spotFees = { ...ship.spotFees, [command.spot]: quote.price! };
      const event: GameEvent = { type: 'ExtraSpotOpened', ship: command.ship, hull: hull.id, spot: command.spot, credits: quote.price! };
      const paid = state.credits - quote.price!;
      // The ship's hardpoints changed, so its fit version moves (a fit made against the old slots is stale).
      if (ship.parked === null) return done(setFlag({ ...state, credits: paid, openedSpots, spotFees, fitVersion: state.fitVersion + 1 }, 'did.open-spot'), event);
      const hangar = state.hangar.map((sh) => (sh.id === command.ship ? { ...sh, openedSpots, spotFees, fitVersion: sh.fitVersion + 1 } : sh));
      return done(setFlag({ ...state, credits: paid, hangar }, 'did.open-spot'), event);
    }

    case 'Talk': {
      const contact = visibleContacts(sector, state).find((c) => c.id === command.contact);
      if (!contact) return fail('unknown-contact', `no contact ${command.contact}`);
      // From your berth: anyone at this dock (owner, 2026-12-24). In flight: beside their ship, as ever.
      const berth = state.dockedAt === null ? null : sector.stations.find((s) => s.id === state.dockedAt);
      if (berth === null ? Math.hypot(state.ship.x - contact.x, state.ship.y - contact.y) > contact.talkRadius : berth === undefined || !atTheDock(berth, contact)) return fail('out-of-range', berth === null ? 'fly closer to talk' : 'They are not at this dock. Undock and fly to them.');
      const dialogue = content.dialogues.get(contact.dialogue);
      if (!dialogue) return fail('unknown-dialogue', `missing dialogue ${contact.dialogue}`);
      const node = openingNode(dialogue, state);
      const events: GameEvent[] = [];
      if (state.mining.active) events.push({ type: 'MiningStopped', reason: 'manual' });
      events.push({ type: 'DialogueOpened', dialogue: dialogue.id });
      return done({ ...state, dialogue: { id: dialogue.id, node }, mining: { active: false, accumulator: 0 }, ship: { ...state.ship, vx: 0, vy: 0, throttle: 0, spin: 0 } }, ...events);
    }

    case 'ResolveChoice': {
      if (state.dialogue === null || state.dialogue.id !== command.dialogue || state.dialogue.node !== command.node) return fail('stale-choice', 'that conversation moved on');
      const dialogue = content.dialogues.get(command.dialogue)!;
      const node = dialogue.nodes[command.node]!;
      const choice = node.choices.find((c) => c.id === command.choice);
      if (!choice) return fail('unknown-choice', `no choice ${command.choice}`);
      const blocker = choiceBlocker(content, state, choice.requires);
      if (blocker !== null) return fail('choice-locked', blocker);
      const key = `${dialogue.id}/${command.node}`;
      let next: GameState = state;
      const events: GameEvent[] = [{ type: 'ChoiceResolved', dialogue: dialogue.id, node: command.node, choice: choice.id }];
      // A node pays out once: the first choice taken there that has effects. A choice without effects (asking more,
      // goodbye) is recorded but keeps the node open, so a later visit can still pledge, buy or land what it offers; a
      // repeatable choice pays each time (a lost wing mustered again). Replays and other repeat visits change nothing.
      const prior = state.resolvedChoices[key];
      const priorChoice = prior === undefined ? undefined : node.choices.find((c) => c.id === prior);
      const open = prior === undefined || (priorChoice !== undefined && priorChoice.effects.length === 0 && choice.effects.length > 0);
      if (open || (choice.repeatable === true && prior === choice.id)) {
        const credits = choice.effects.reduce((sum, e) => sum + (e.type === 'credits' ? e.amount : e.type === 'pay' ? -e.amount : 0), state.credits);
        if (credits < 0 || credits > MAX_CREDITS) return fail('credit-range', 'that would leave an invalid balance');
        next = applyEffects(content, { ...state, resolvedChoices: { ...state.resolvedChoices, [key]: choice.id } }, choice.effects, events);
      }
      if (choice.next === null) {
        events.push({ type: 'DialogueClosed', dialogue: dialogue.id });
        next = setFlag(setFlag({ ...next, dialogue: null }, `dialogue.done.${dialogue.id}`), 'did.talk');
      } else {
        if (!dialogue.nodes[choice.next]) return fail('broken-dialogue', `missing node ${choice.next}`);
        next = { ...next, dialogue: { id: dialogue.id, node: choice.next } };
      }
      return done(next, ...events);
    }

    case 'Claim': {
      if (state.dockedAt !== null) return fail('docked', 'undock first');
      const site = sector.claimSites.find((s) => s.id === command.site);
      if (!site) return fail('unknown-site', `no claim site ${command.site}`);
      const blocked = claimBlocker(state, site);
      if (blocked !== null) return fail(blocked.code === 'already-yours' ? 'already-claimed' : blocked.code, blocked.text);
      if (Math.hypot(state.ship.x - site.x, state.ship.y - site.y) > site.manageRadius) return fail('out-of-range', 'fly closer to claim');
      // Raids begin with the first claim (a sector's first raid after its delay); later claims leave the schedule as it is.
      const firstPirate = sector.threat ? state.tick + sector.threat.firstDelaySeconds * 30 : null;
      const id = `colony.${state.nextColony}`;
      const next: GameState = {
        ...state,
        colonies: [...state.colonies, { id, site: site.id, buildings: [], storage: {}, grants: { ...site.starterGrants }, nextBuilding: 1, drones: [], nextDrone: 1 }],
        nextColony: state.nextColony + 1,
        encounter: { ...state.encounter, nextSpawnTick: state.encounter.nextSpawnTick ?? firstPirate },
      };
      return done(setFlag(next, 'did.claim'), { type: 'Claimed', site: site.id, colony: id });
    }

    case 'Build': {
      if (state.colonies.length === 0) return fail('no-colony', 'claim a rock first');
      const reach = colonyInReach(content, state);
      if (!reach) return fail('out-of-range', 'fly to your rock to build');
      const { site, colony } = reach;
      const def = content.buildings.get(command.def);
      if (!def) return fail('unknown-building', `no building ${command.def}`);
      const licence = licenceBlocker(state, def);
      if (licence !== null) return fail('licence-locked', licence);
      const cost = buildingCost(def, colony);
      const blocker = buildBlocker(site, colony, state.credits, def, command.socket);
      if (blocker === 'bad-socket') return fail(blocker, 'no such socket');
      if (blocker === 'socket-occupied') return fail(blocker, 'that socket is already built on');
      if (blocker === 'insufficient-credits') return fail(blocker, `needs ${cost.credits} Cr`);
      if (blocker === 'insufficient-materials') return fail(blocker, 'the colony storage lacks the materials');
      const id = `building.instance.${colony.nextBuilding}`;
      const grants = cost.free ? addUnits(colony.grants, { [def.id]: 1 }, -1) : colony.grants;
      const next = withColony({ ...state, credits: state.credits - cost.credits }, {
        ...colony,
        grants,
        storage: addUnits(colony.storage, cost.materials, -1),
        buildings: [...colony.buildings, { id, def: def.id, socket: command.socket, recipe: null, reserved: null, progress: 0, route: null, yard: def.shipyard === null ? null : { jobs: [] } }],
        nextBuilding: colony.nextBuilding + 1,
      });
      return done(next, { type: 'Built', site: colony.site, building: id, def: def.id, socket: command.socket });
    }

    case 'SetRecipe': {
      if (state.colonies.length === 0) return fail('no-colony', 'claim a rock first');
      const reach = colonyInReach(content, state);
      if (!reach) return fail('out-of-range', 'fly to your rock to give orders');
      const colony = reach.colony;
      const building = colony.buildings.find((b) => b.id === command.building);
      if (!building) return fail('unknown-building', 'no such building');
      const machine = content.buildings.get(building.def)!.machine;
      if (machine === null) return fail('not-a-machine', 'that building does not run recipes');
      if (command.recipe !== null) {
        const recipe = content.recipes.get(command.recipe);
        if (!recipe || recipe.machine !== machine) return fail('wrong-recipe', 'that machine cannot run this recipe');
        const licence = licenceBlocker(state, recipe);
        if (licence !== null) return fail('licence-locked', licence);
      }
      if (command.recipe === building.recipe) return done(state);
      // Changing or clearing the order cancels the batch in progress and returns its reserved inputs.
      // Reserved inputs already count against capacity, so there is always room to put them back.
      const storage = building.reserved ? addUnits(colony.storage, building.reserved, 1) : colony.storage;
      const buildings = colony.buildings.map((b) => (b.id === building.id ? { ...b, recipe: command.recipe, reserved: null, progress: 0 } : b));
      return done(withColony(state, { ...colony, storage, buildings }), { type: 'RecipeSet', site: colony.site, building: building.id, recipe: command.recipe });
    }

    case 'SetRoute': {
      if (state.colonies.length === 0) return fail('no-colony', 'claim a rock first');
      const reach = colonyInReach(content, state);
      if (!reach) return fail('out-of-range', 'fly to your rock to give orders');
      const colony = reach.colony;
      const building = colony.buildings.find((b) => b.id === command.building);
      if (!building) return fail('unknown-building', 'no such building');
      if (content.buildings.get(building.def)!.trade === null) return fail('not-a-dock', 'only a trade dock runs routes');
      const order = command.order;
      if (order !== null) {
        const blocked = routeBlocker(content, colony, building, order);
        if (blocked !== null) return fail('bad-route', blocked);
      }
      if (JSON.stringify(order) === JSON.stringify(building.route?.order ?? null)) return done(state);
      if (building.route !== null && building.route.phase !== 'home') return fail('shuttle-out', 'the shuttle is out on a trip: change its order when it is home');
      const route = order === null ? null : { order: { kind: order.kind, resource: order.resource, station: order.station, keep: order.keep }, phase: 'home' as const, ticks: 0, cargo: {} };
      const buildings = colony.buildings.map((b) => (b.id === building.id ? { ...b, route } : b));
      return done(withColony(state, { ...colony, buildings }), { type: 'RouteSet', site: colony.site, building: building.id, order: route?.order ?? null });
    }

    case 'LaunchExpedition': {
      if (typeof command.expedition !== 'string') return fail('bad-command', 'which expedition?');
      const blocked = launchBlocker(content, state, command.expedition);
      if (blocked !== null) return fail('cannot-launch', blocked);
      const events: GameEvent[] = [];
      return done(launchExpedition(state, command.expedition, events), ...events);
    }

    case 'HireEscort': {
      if (typeof command.expedition !== 'string' || typeof command.offer !== 'string') return fail('bad-command', 'which escort?');
      const blocked = hireBlocker(content, state, command.expedition, command.offer);
      if (blocked !== null) return fail('cannot-hire', blocked);
      const events: GameEvent[] = [];
      return done(hireEscort(content, state, command.expedition, command.offer, events), ...events);
    }

    case 'DismissEscort': {
      if (typeof command.expedition !== 'string') return fail('bad-command', 'which escort?');
      const blocked = dismissBlocker(state, command.expedition);
      if (blocked !== null) return fail('cannot-dismiss', blocked);
      const events: GameEvent[] = [];
      return done(dismissEscort(state, command.expedition, events), ...events);
    }

    case 'ReleaseLure': {
      if (typeof command.encounter !== 'string') return fail('bad-command', 'which creature?');
      const blocked = lureBlocker(content, state, command.encounter);
      if (blocked !== null) return fail('cannot-lure', blocked.text);
      const lure = lureOf(content, state, command.encounter)!;
      const events: GameEvent[] = [{ type: 'LureReleased', encounter: command.encounter, resource: lure.resource, units: lure.units }];
      const fed = { ...state, cargo: addUnits(state.cargo, { [lure.resource]: lure.units }, -1) };
      return done(standDown(fed, command.encounter, events, 'decoyed'), ...events);
    }

    case 'QueueHull':
    case 'QueueRestore': {
      if (state.colonies.length === 0) return fail('no-colony', 'claim a rock first');
      const reach = colonyInReach(content, state);
      if (!reach) return fail('out-of-range', 'fly to your rock to give the yard orders');
      if (typeof command.building !== 'string') return fail('bad-command', 'which yard?');
      const colony = reach.colony;
      const isBuild = command.type === 'QueueHull';
      if (isBuild ? typeof command.plan !== 'string' : typeof command.ship !== 'string') return fail('bad-command', 'what should the yard work on?');
      const quote = isBuild ? buildQuote(content, state, colony, command.building, command.plan) : restoreQuote(content, state, colony, command.building, command.ship);
      if (quote === null) return fail(isBuild ? 'unknown-plan' : 'unknown-ship', isBuild ? 'no such build plan' : 'no such parked ship');
      if (quote.blocker !== null) return fail('yard-blocked', quote.blocker);
      const reserved = Object.fromEntries(quote.lines.map((l) => [l.resource, l.need]));
      const hull = isBuild ? content.shipyard.plans.get(command.plan)!.hull : state.hangar.find((sh) => sh.id === command.ship)!.hullId;
      const events: GameEvent[] = [];
      // A restoration-time specialist (M8-ENDGAME E1a) gives a restoration a head start.
      const headStart = isBuild ? 0 : restoreHeadStart(content, state, hull);
      const next = queueJob(content, state, colony, command.building, { kind: isBuild ? 'build' : 'restore', plan: isBuild ? command.plan : null, hull, ship: isBuild ? null : command.ship, reserved, credits: quote.credits, voucher: quote.voucher }, events, headStart);
      return done(next, ...events);
    }

    case 'QueueModule': {
      if (state.colonies.length === 0) return fail('no-colony', 'claim a rock first');
      const reach = colonyInReach(content, state);
      if (!reach) return fail('out-of-range', 'fly to your rock to give the yard orders');
      if (typeof command.building !== 'string' || typeof command.plan !== 'string') return fail('bad-command', 'what should the yard make?');
      // Refusal names from the plan's contract table (docs/design/endgame-side-quests-2026-12.md §9).
      const yardBuilding = reach.colony.buildings.find((b) => b.id === command.building);
      if (!yardBuilding || content.buildings.get(yardBuilding.def)?.shipyard == null) return fail('yard-missing', 'no shipyard there');
      const quote = moduleQuote(content, state, reach.colony, command.building, command.plan);
      if (quote === null) return fail('plan-unknown', 'no such module plan');
      if (quote.blocker !== null) return fail('yard-blocked', quote.blocker);
      const plan = content.shipyard.modules.get(command.plan)!;
      const reserved = Object.fromEntries(quote.lines.map((l) => [l.resource, l.need]));
      const events: GameEvent[] = [];
      return done(queueJob(content, state, reach.colony, command.building, { kind: 'module', plan: plan.id, hull: plan.module, ship: null, reserved, credits: quote.credits, voucher: null }, events), ...events);
    }

    case 'StartElective': {
      if (typeof command.elective !== 'string') return fail('bad-command', 'which elective?');
      const events: GameEvent[] = [];
      const r = startElective(content, state, command.elective, command.tier, command.option ?? null, command.conditions, events);
      return 'state' in r ? done(r.state, ...events) : fail(r.code, r.text);
    }

    case 'AbandonElective': {
      const events: GameEvent[] = [];
      const r = abandonElective(content, state, events);
      return 'state' in r ? done(r.state, ...events) : fail(r.code, r.text);
    }

    case 'SetLivery': {
      const r = setLivery(content, state, command.ship, command.livery);
      return r.ok ? done(r.value.state, ...r.value.events) : r;
    }

    case 'SetTitle': {
      const r = setTitle(content, state, command.title);
      return r.ok ? done(r.value.state, ...r.value.events) : r;
    }

    case 'SetDecal': {
      const r = setDecal(content, state, command.decal);
      return r.ok ? done(r.value.state, ...r.value.events) : r;
    }

    case 'RouteVaultPower': {
      if (typeof command.vault !== 'string' || typeof command.console !== 'string') return fail('bad-command', 'which console?');
      const blocked = powerBlocker(content, state, command.vault, command.console);
      if (blocked !== null) return fail('cannot-route', blocked);
      const events: GameEvent[] = [];
      return done(routePower(content, state, command.vault, command.console, events), ...events);
    }

    case 'CancelYardJob': {
      if (state.colonies.length === 0) return fail('no-colony', 'claim a rock first');
      const reach = colonyInReach(content, state);
      if (!reach) return fail('out-of-range', 'fly to your rock to give the yard orders');
      const building = reach.colony.buildings.find((b) => b.id === command.building);
      const job = building?.yard?.jobs.find((j) => j.id === command.job);
      if (!building || !job) return fail('unknown-job', 'no such shipyard job');
      const events: GameEvent[] = [];
      return done(cancelJob(state, reach.colony, building, job, events), ...events);
    }

    case 'ActivatePhase': {
      const stats = shipStats(content, state);
      const blocked = phaseBlocker(stats, state);
      if (blocked !== null) return fail('phase-unavailable', blocked);
      const phase = stats.phase!;
      const untilTick = state.tick + phase.seconds * 30;
      const systems = addHeat({ ...state.systems, phase: { untilTick, readyTick: state.tick + phase.cooldownSeconds * 30 } }, phase.heat * 1000, state.tick);
      return done({ ...state, systems }, { type: 'PhaseActivated', untilTick });
    }

    case 'Strafe': {
      if (command.side !== 'left' && command.side !== 'right' && command.side !== null) return fail('invalid-side', 'strafe left, right or to the other side');
      const blocked = strafeBlocker(content, state);
      if (blocked !== null) return fail('strafe-unavailable', blocked);
      const thrusters = content.hulls.get(state.hullId)!.strafe!;
      // No side asked: on across the nose the way the ship already drifts (a dodge keeps its crossing speed), else the
      // other side from last time.
      const side = command.side ?? driftSide(state.ship) ?? (state.systems.strafe.side === 'left' ? 'right' : 'left');
      const readyTick = state.tick + Math.round(thrusters.cooldownSeconds * SIM_HZ);
      const ship = sideKick(state.ship, side, thrusters.kick, shipStats(content, state).maxSpeed);
      return done({ ...state, ship, systems: { ...state.systems, strafe: { readyTick, side } } }, { type: 'Strafed', side, readyTick });
    }

    case 'CastSpell': {
      if (!Number.isInteger(command.button) || command.button < 1 || command.button > content.sigils.spellButtons) return fail('invalid-button', 'no such spell button');
      if (command.direction !== null && (typeof command.direction !== 'number' || !Number.isFinite(command.direction))) return fail('invalid-direction', 'fold toward a direction, or along the nose');
      const stats = shipStats(content, state);
      const blocked = spellBlocker(content, state, stats, command.button, command.direction);
      if (blocked !== null) return fail('spell-unavailable', blocked);
      const events: GameEvent[] = [];
      return done(castSpell(content, state, stats, command.button, command.direction, events), ...events);
    }

    case 'StartCharge': {
      const problem = sidesProblem(command.sides);
      if (problem !== null) return fail('invalid-sides', problem);
      const { sides, blocker } = chargeSides(content, state, shipStats(content, state), command.sides);
      if (blocker !== null) return fail(blocker, CHARGE_REFUSALS[blocker]);
      const volley = withCharge(state.systems.volley, sides, state.tick);
      if (volley.chargeTick === state.systems.volley.chargeTick && volley.charging.length === state.systems.volley.charging.length) return done(state);
      const begun = state.systems.volley.chargeTick === null;
      return done({ ...state, systems: { ...state.systems, volley } }, ...(begun ? [{ type: 'ChargeStarted', sides: volley.charging } as const] : []));
    }

    case 'ReleaseCharge': {
      const volley = state.systems.volley;
      const held = chargeHeld(volley, state.tick);
      if (held === null) return fail('not-charging', 'Not charging');
      if (command.point !== null && aimProblem({ x: command.point?.x, y: command.point?.y, held: [] }) !== null) return fail('invalid-point', 'aim at a point in the sector');
      const foe = command.point === null ? handsOnHostile(content, state) : null;
      const ship = state.ship;
      const point = command.point ?? (foe !== null ? { x: foe.x, y: foe.y } : { x: ship.x + Math.sin(ship.heading) * 120, y: ship.y - Math.cos(ship.heading) * 120 });
      const pending = releasedVolley(volley.charging, held, point.x, point.y);
      const idle = withoutCharge(volley);
      if (pending === null) {
        // Held past the bright band: the guns lock out (the heat lockout), nothing fires.
        return done({ ...state, systems: { ...state.systems, heat: content.combat.heat.max * 1000, heatedTick: state.tick, overheatedTick: state.tick, volley: idle } }, { type: 'ChargeLost', reason: 'overheld' }, { type: 'Overheated' });
      }
      return done({ ...state, systems: { ...state.systems, volley: { ...idle, pending } } });
    }

    case 'LaunchMissiles': {
      const salvo = missileSalvo(content, state);
      if (salvo.blocker !== null) return fail(salvo.blocker, MISSILE_REFUSALS[salvo.blocker]);
      const events: GameEvent[] = [];
      return done(launchMissileSalvo(content, state, salvo, events), ...events);
    }

    case 'SetFiring': {
      if (command.firing === state.combat.firing) return done(state);
      if (command.firing) {
        // Any hostile: the lead slot or a wing ship. Every fitted gun then fires at it while in its own range.
        if (hostileById(state, state.target) === null) return fail('no-hostile', 'select a hostile ship first');
        if (state.dockedAt !== null) return fail('docked', 'undock first');
        if (shipStats(content, state).weapons.length === 0) return fail('no-weapon', 'fit a weapon at a station workshop first');
      }
      return done({ ...state, combat: { ...state.combat, firing: command.firing } }, { type: 'FiringChanged', firing: command.firing });
    }

    case 'StrikeBell': {
      const blocker = strikeBlocker(content, state, command.landmark);
      if (blocker !== null) return fail(blocker, STRIKE_REFUSALS[blocker]);
      const events: GameEvent[] = [];
      return done(strikeBell(content, state, command.landmark, events), ...events);
    }

    case 'Repair': {
      const station = sector.stations.find((s) => s.id === state.dockedAt);
      if (!station) return fail('not-docked', 'dock to repair');
      if (isSanctum(station)) return fail('sanctum', 'a sanctum has no repair dock');
      const stats = shipStats(content, state);
      const missing = Math.ceil((stats.hullMax * 1000 - state.combat.hull) / 1000);
      if (missing <= 0) return fail('no-damage', 'the hull is already sound');
      const perHull = repairPrice(content, state, station);
      const affordable = perHull === 0 ? missing : Math.min(missing, Math.floor(state.credits / perHull));
      if (affordable <= 0) return fail('insufficient-credits', `needs ${perHull} Cr per hull point`);
      const cost = affordable * perHull;
      const hull = Math.min(stats.hullMax * 1000, state.combat.hull + affordable * 1000);
      return done({ ...state, credits: state.credits - cost, combat: { ...state.combat, hull } }, { type: 'Repaired', hull: affordable, credits: cost });
    }

    case 'Jump': {
      if (state.dockedAt !== null) return fail('docked', 'undock first');
      const gate = sector.gates.find((g) => g.id === command.gate);
      if (!gate) return fail('unknown-gate', `no gate ${command.gate} here`);
      if (Math.hypot(state.ship.x - gate.x, state.ship.y - gate.y) > JUMP_RANGE) return fail('out-of-range', 'fly into the gate ring');
      if (!gateOpen(gate, state.flags)) return fail('gate-locked', gate.requires!.lockedText);
      const fuel = state.cargo[FUEL_CELL] ?? 0;
      // A travel perk (M8-ENGINE: a gate relay standing at a claim) makes the lane free; it is still a lane transit.
      const burn = laneFuel(content, state, gate);
      if (burn > fuel) return fail('no-fuel', `the lane needs ${burn} fuel cell${burn === 1 ? '' : 's'}: buy them at a station`);
      const at = arrivalAt(content, gate.to.sector, gate.to.gate);
      const events: GameEvent[] = [];
      const fuelled = burn > 0 ? { ...state, cargo: addUnits(state.cargo, { [FUEL_CELL]: burn }, -1) } : state;
      if (gate.fuel > 0) events.push({ type: 'LaneJumped', gate: gate.id, fuel: burn, system: content.sectors.get(gate.to.sector)!.system });
      const next = enterSector(content, fuelled, gate.to.sector, at.x, at.y, at.heading, events);
      return done(next, ...events);
    }

    case 'Salvage': {
      if (state.dockedAt !== null) return fail('docked', 'undock first');
      const landmark = presentLandmarks(sector, state).find((l) => l.id === command.landmark);
      if (!landmark) return fail('unknown-landmark', `nothing called ${command.landmark} here`);
      if (!landmark.salvage) return fail('nothing-to-salvage', 'there is nothing to take here');
      if (state.flags[`salvaged.${landmark.id}`]) return fail('already-salvaged', 'already stripped');
      if (Math.hypot(state.ship.x - landmark.x, state.ship.y - landmark.y) > SALVAGE_RANGE + landmark.collisionRadius) return fail('out-of-range', 'fly closer to salvage');
      const units = Object.values(landmark.salvage.cargo).reduce((n, u) => n + u, 0);
      const space = shipStats(content, state).cargoCapacity - cargoUsed(state.cargo);
      if (units > space) return fail('cargo-full', `make room: needs ${units} cargo space`);
      if (state.credits + landmark.salvage.credits > MAX_CREDITS) return fail('credit-cap', 'credit balance limit reached');
      const next: GameState = {
        ...state,
        credits: state.credits + landmark.salvage.credits,
        cargo: addUnits(state.cargo, landmark.salvage.cargo, 1),
        // A rescue (the stranded probe) is the thing itself, now aboard: it leaves the world, as a towed wreck does.
        flags: { ...state.flags, [`salvaged.${landmark.id}`]: true, [`seen.${landmark.id}`]: true, ...(landmark.rescue ? { [`recovered.${landmark.id}`]: true as const } : {}) },
      };
      const events: GameEvent[] = [{ type: 'Salvaged', landmark: landmark.id, credits: landmark.salvage.credits, cargo: landmark.salvage.cargo }];
      return done(landmark.teaches ? learnPhrase(content, next, landmark.teaches, 'salvage', events) : next, ...events);
    }

    case 'BuyHull': {
      const station = sector.stations.find((s) => s.id === state.dockedAt);
      if (!station) return fail('not-docked', 'dock to visit the hangar');
      const hull = content.hulls.get(command.hull);
      if (!hull || !station.hangar.includes(hull.id)) return fail('not-sold-here', 'this hangar does not sell that hull');
      if (hull.acquisition.kind !== 'shop') return fail('not-for-sale', hull.acquisition.how);
      const restrictedHull = restrictedBlocker(content, state, station, hull.id);
      if (restrictedHull !== null) return fail('restricted', restrictedHull);
      if (state.hangar.length + 1 >= MAX_SHIPS) return fail('hangar-full', `you can own up to ${MAX_SHIPS} ships`);
      const price = hullPrice(content, state, station, hull.id);
      if (price > state.credits) return fail('insufficient-credits', `needs ${price} Cr`);
      const id = `ship.instance.${state.nextShip}`;
      const sameKind = 1 + state.hangar.filter((sh) => sh.hullId === hull.id).length + (state.hullId === hull.id ? 1 : 0);
      const stored = { id, hullId: hull.id, name: sameKind > 1 ? `${hull.name} ${sameKind}` : hull.name, fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: STANDARD_LIVERY, hull: hull.base.hull * 1000, station: station.id, job: null };
      return done({ ...state, credits: state.credits - price, hangar: [...state.hangar, stored], nextShip: state.nextShip + 1 }, { type: 'HullBought', ship: id, hull: hull.id, credits: price });
    }

    case 'SwitchShip': {
      const station = sector.stations.find((s) => s.id === state.dockedAt);
      if (!station) return fail('not-docked', 'dock to change ships');
      const target = state.hangar.find((sh) => sh.id === command.ship);
      if (!target) return fail('unknown-ship', 'you do not have that ship here');
      if (target.station !== station.id) return fail('elsewhere', 'that ship is parked at another station');
      if (target.job !== null) return fail('on-a-job', `the ${target.name} is out on a job: recall it first`);
      if (inYard(state, target.id)) return fail('in-yard', `the ${target.name} is in the shipyard`);
      // The rock is in this ship's jaws (M7-WORLDBREAKER-02): sell it or let it go first.
      if (state.systems.cradle !== null) return fail('rock-held', 'cradle.rock-held');
      const targetStats = evaluateFit(content, target.hullId, Object.values(target.fit).map((i) => state.modules[i]!), Object.keys(target.fit), target.openedSpots);
      if (cargoUsed(state.cargo) > targetStats.cargoCapacity) return fail('cargo-over-capacity', `sell cargo first: the ${target.name} holds ${targetStats.cargoCapacity}`);
      const parked: StoredShip = { id: state.activeShipId, hullId: state.hullId, name: state.shipName, fit: state.fit, fitVersion: state.fitVersion, openedSpots: state.openedSpots, spotFees: state.spotFees, fireModes: state.fireModes, livery: state.livery, hull: state.combat.hull, station: station.id, job: null };
      const next: GameState = {
        ...state,
        activeShipId: target.id,
        shipName: target.name,
        hullId: target.hullId,
        fit: target.fit,
        fitVersion: state.fitVersion + target.fitVersion + 1,
        openedSpots: target.openedSpots,
        spotFees: target.spotFees,
        fireModes: target.fireModes,
        livery: target.livery,
        hangar: state.hangar.map((sh) => (sh.id === target.id ? parked : sh)),
        combat: { hull: target.hull, shield: targetStats.shieldMax * 1000, lastHitTick: state.tick, firing: false },
        mining: { active: false, accumulator: 0 },
      };
      // Taking a ship out of your own yard (or an allied yard's contract) sets `did.fly-made` (5.3: keep the first hull).
      return done(state.flags[`made.${target.id}`] === true ? setFlag(next, 'did.fly-made') : next, { type: 'ShipSwitched', from: state.activeShipId, to: target.id, hull: target.hullId });
    }

    case 'SellShip': {
      const station = sector.stations.find((s) => s.id === state.dockedAt);
      if (!station) return fail('not-docked', 'dock to see the broker');
      const ship = state.hangar.find((sh) => sh.id === command.ship);
      if (!ship) return fail('unknown-ship', 'you can only sell a ship parked in a hangar');
      if (ship.station !== station.id) return fail('elsewhere', 'that ship is parked at another station');
      if (ship.job !== null) return fail('on-a-job', `the ${ship.name} is out on a job: recall it first`);
      if (inYard(state, ship.id)) return fail('in-yard', `the ${ship.name} is in the shipyard: cancel the job first`);
      const offer = saleOffer(content, station.brokerPercent, ship);
      const credits = offer.credits;
      if (state.credits + credits > MAX_CREDITS) return fail('credit-cap', 'credit balance limit reached');
      // Its modules come off first and go to your locker; the broker buys the hull and refunds part of its spot fees.
      // A ship out of your own yard (or an allied yard's contract) sets `did.sell-made` (5.3: sell the first hull or keep it).
      const sold: GameState = { ...state, credits: state.credits + credits, hangar: state.hangar.filter((sh) => sh.id !== ship.id) };
      return done(
        state.flags[`made.${ship.id}`] === true ? setFlag(sold, 'did.sell-made') : sold,
        { type: 'ShipSold', ship: ship.id, hull: ship.hullId, credits, spotRefund: offer.spots.credits, modulesReturned: Object.keys(ship.fit).length },
      );
    }

    case 'StartBoarding': {
      const blocker = boardingBlocker(content, state);
      if (blocker !== null) return fail(blocker, boardingBlockerText(blocker));
      const enemy = state.encounter.enemy!;
      const odds = contest(content, state, enemy).oddsPermille;
      return done({ ...state, boarding: { enemy: enemy.id, ticks: 0 }, combat: { ...state.combat, firing: false } }, { type: 'BoardingStarted', enemy: enemy.id, chancePermille: Math.min(1000, odds) });
    }

    case 'AcceptContract':
    case 'DeclineContract': {
      const station = dockedBoardStation(content, state);
      if (!station) return fail('not-docked', 'dock at a station with a contract board');
      const board = state.contracts.boards[station.id];
      const offer = board?.offers.find((c) => c.id === command.contract);
      if (!board || !offer) return fail('unknown-contract', 'that contract is no longer on the board');
      const refusal = command.type === 'AcceptContract' ? contractRefusal(content, state, station) : null;
      if (refusal !== null) return fail('refused', refusal);
      if (command.type === 'AcceptContract' && state.contracts.accepted.length >= MAX_ACCEPTED) return fail('too-many-contracts', `you can hold ${MAX_ACCEPTED} contracts at once`);
      const offers = board.offers.filter((c) => c.id !== offer.id);
      const accepted = command.type === 'AcceptContract' ? [...state.contracts.accepted, offer] : state.contracts.accepted;
      const next = turnOver(content, { ...state, contracts: { ...state.contracts, accepted, boards: { ...state.contracts.boards, [station.id]: { ...board, offers } } } }, station);
      return done(next, { type: command.type === 'AcceptContract' ? 'ContractAccepted' : 'ContractDeclined', contract: offer.id });
    }

    case 'CompleteContract': {
      const contract = state.contracts.accepted.find((c) => c.id === command.contract);
      if (!contract) return fail('unknown-contract', 'you have not accepted that contract');
      const blocker = completionBlocker(content, state, contract);
      if (blocker !== null) return fail('not-complete', blocker);
      const station = dockedBoardStation(content, state)!;
      if (state.credits + contract.reward > MAX_CREDITS) return fail('credit-cap', 'credit balance limit reached');
      const cargo = contract.terms.kind === 'deliver' ? addUnits(state.cargo, { [contract.terms.resource]: contract.terms.units }, -1) : state.cargo;
      const accepted = state.contracts.accepted.filter((c) => c.id !== contract.id);
      // A favour clause pays extra to those who can read it in the owners' language.
      const credits = contract.reward + Math.floor((contract.reward * clauseBonusPermille(content, state, station)) / 1000);
      if (state.credits + credits > MAX_CREDITS) return fail('credit-cap', 'credit balance limit reached');
      const count = (state.contracts.completed[station.id] ?? 0) + 1;
      const events: GameEvent[] = [{ type: 'ContractCompleted', contract: contract.id, credits, faction: station.faction, reputation: contract.reputation }];
      let paid = changeReputation({ ...state, credits: state.credits + credits, cargo, contracts: { ...state.contracts, accepted, completed: { ...state.contracts.completed, [station.id]: count } } }, station.faction, contract.reputation, events);
      for (const lesson of station.contractLessons) if (lesson.after === count) paid = learnPhrase(content, paid, lesson, 'contract', events);
      return done(setFlag(turnOver(content, paid, station), 'did.first-contract'), ...events);
    }

    case 'AbandonContract': {
      const contract = state.contracts.accepted.find((c) => c.id === command.contract);
      if (!contract) return fail('unknown-contract', 'you have not accepted that contract');
      const issuer = [...content.sectors.values()].flatMap((x) => x.stations).find((x) => x.id === contract.station)!;
      const events: GameEvent[] = [{ type: 'ContractAbandoned', contract: contract.id, faction: issuer.faction, reputation: ABANDON_REPUTATION }];
      const next = changeReputation({ ...state, contracts: { ...state.contracts, accepted: state.contracts.accepted.filter((c) => c.id !== contract.id) } }, issuer.faction, ABANDON_REPUTATION, events);
      return done(next, ...events);
    }

    case 'ScanPulse': {
      if (state.dockedAt !== null) return fail('docked', 'undock to scan');
      if (sensorsFouled(state)) return fail('fouled', `sensors fouled by spores: ${Math.ceil((state.systems.spores.sensorsUntilTick - state.tick) / 30)} s`);
      const wait = pulseReadyIn(state);
      if (wait > 0) return fail('cooling-down', `scanner recharging: ${Math.ceil(wait / 30)} s`);
      const signals = pulseSignals(content, state);
      const fresh = signals.filter((sig) => (sig.kind === 'wreck' || sig.kind === 'ruin') && !sig.charted && !state.flags[`signal.${sig.id}`]).map((sig) => sig.id);
      const flags = fresh.length === 0 ? state.flags : { ...state.flags, ...Object.fromEntries(fresh.map((id) => [`signal.${id}`, true as const])) };
      const events: GameEvent[] = [{ type: 'ScanPulsed', signals: signals.length, newSignals: fresh }];
      let next = setFlag({ ...state, flags, scanner: { ...state.scanner, readyTick: state.tick + PULSE_COOLDOWN_TICKS } }, 'did.scan');
      // Radio chatter (masterplan: phrases from radio scans): heard once per sector.
      if (sector.chatter && !next.flags[`chatter.${sector.id}`]) {
        events.push({ type: 'ChatterHeard', utterance: sector.chatter.utterance });
        next = learnPhrase(content, setFlag(next, `chatter.${sector.id}`), sector.chatter.teaches, 'chatter', events);
      }
      return done(next, ...events);
    }

    case 'StartDeepScan': {
      const blocker = deepScanBlocker(content, state, state.target);
      if (blocker !== null) return fail(blocker, { docked: 'undock to scan', 'no-target': 'select a wreck, ruin, rock, creature or console to scan', 'nothing-to-learn': 'already scanned', 'out-of-range': `too far: get within ${deepScanRange(content, state, state.target ?? '').toLocaleString('en-US')}`, fouled: `sensors fouled by spores: ${Math.ceil((state.systems.spores.sensorsUntilTick - state.tick) / 30)} s` }[blocker]);
      return done({ ...state, scanner: { ...state.scanner, deep: { target: state.target!, ticks: 0 } } }, { type: 'DeepScanStarted', target: state.target! });
    }

    case 'HireCaptain': {
      const ship = state.hangar.find((sh) => sh.id === command.ship);
      if (!ship) return fail('unknown-ship', 'only parked ships take a captain');
      if (state.dockedAt !== ship.station) return fail('not-docked', 'dock where the ship is parked');
      if (hasCaptain(state, ship.id)) return fail('has-captain', 'it already has a captain');
      const fee = captainFee(content, ship.hullId);
      if (fee > state.credits) return fail('insufficient-credits', `a captain costs ${fee} Cr`);
      return done({ ...state, credits: state.credits - fee, flags: { ...state.flags, [`captain.${ship.id}`]: true } }, { type: 'CaptainHired', ship: ship.id, credits: fee });
    }

    case 'AssignJob': {
      const ship = state.hangar.find((sh) => sh.id === command.ship);
      if (!ship) return fail('unknown-ship', 'only parked ships take jobs');
      if (inYard(state, ship.id)) return fail('in-yard', `the ${ship.name} is in the shipyard`);
      const order = command.order;
      if (!order || (order.kind !== 'mine' && order.kind !== 'haul' && order.kind !== 'trade') || typeof order.resource !== 'string' || (order.kind === 'mine' && typeof order.sector !== 'string') || (order.kind === 'haul' && typeof order.site !== 'string') || (order.kind === 'trade' && typeof order.to !== 'string')) return fail('bad-order', 'that is not a job');
      const blocker = assignBlocker(content, state, ship, order);
      if (blocker !== null) return fail('cannot-assign', blocker);
      // A trade route starts by loading at home; other jobs start by flying out.
      const job = { order, phase: order.kind === 'trade' ? ('working' as const) : ('outbound' as const), ticks: 0, cargo: {}, recalled: false, profit: 0 };
      return done({ ...state, hangar: state.hangar.map((sh) => (sh.id === ship.id ? { ...sh, job } : sh)) }, { type: 'JobAssigned', ship: ship.id, order });
    }

    case 'RecallShip': {
      const ship = state.hangar.find((sh) => sh.id === command.ship);
      if (!ship || ship.job === null) return fail('not-on-a-job', 'that ship is not out on a job');
      if (ship.job.recalled) return done(state);
      // A trade ship still loading at home stands down at once; one under way sells its load and comes home.
      if (ship.job.order.kind === 'trade' && ship.job.phase === 'working') return done({ ...state, hangar: state.hangar.map((sh) => (sh.id === ship.id ? { ...sh, job: null } : sh)) }, { type: 'JobRecalled', ship: ship.id }, { type: 'FleetJobEnded', ship: ship.id, reason: 'recalled' });
      // Ships still on the way out turn round at once; others finish the trip and sell what they carry.
      const job = ship.job.phase === 'outbound' && ship.job.order.kind !== 'trade' ? { ...ship.job, recalled: true, phase: 'returning' as const } : { ...ship.job, recalled: true };
      return done({ ...state, hangar: state.hangar.map((sh) => (sh.id === ship.id ? { ...sh, job } : sh)) }, { type: 'JobRecalled', ship: ship.id });
    }

    case 'BuyPhrasebook': {
      const station = sector.stations.find((s) => s.id === state.dockedAt);
      if (!station) return fail('not-docked', 'dock to buy a phrasebook');
      const book = station.phrasebook;
      if (!book) return fail('not-sold-here', 'no phrasebook for sale here');
      const known = knownPhrases(state, book.language);
      if (book.phrases.every((p) => known.includes(p))) return fail('nothing-new', 'you already know everything in it');
      if (book.price > state.credits) return fail('insufficient-credits', `needs ${book.price} Cr`);
      const events: GameEvent[] = [{ type: 'PhrasebookBought', language: book.language, credits: book.price }];
      let next: GameState = { ...state, credits: state.credits - book.price };
      for (const phrase of book.phrases) next = learnPhrase(content, next, { language: book.language, phrase }, 'phrasebook', events);
      return done(next, ...events);
    }

    case 'MakeAmends': {
      const station = sector.stations.find((s) => s.id === state.dockedAt);
      if (!station) return fail('not-docked', 'dock to make amends');
      const cost = restitutionCost(state, station);
      if (cost === null) return fail('no-grievance', 'your standing here does not need mending');
      if (cost > state.credits) return fail('insufficient-credits', `restitution is ${cost} Cr`);
      const events: GameEvent[] = [{ type: 'AmendsMade', faction: station.faction, credits: cost }];
      const next = changeReputation({ ...state, credits: state.credits - cost }, station.faction, -24 - (state.reputation[station.faction] ?? 0), events);
      return done(next, ...events);
    }

    case 'CancelBoarding': {
      if (state.boarding === null) return fail('not-boarding', 'no boarding team is out');
      return done({ ...state, boarding: null }, { type: 'BoardingBroken', enemy: state.boarding.enemy, reason: 'cancelled' });
    }

    case 'BuyDrone': {
      if (state.colonies.length === 0) return fail('no-colony', 'claim a rock first');
      const reach = colonyInReach(content, state);
      if (!reach) return fail('out-of-range', 'fly to your rock to buy drones');
      const { site, colony } = reach;
      const def = content.drones.get(command.def);
      if (!def) return fail('unknown-drone', `no drone ${command.def}`);
      const blocker = droneBuyBlocker(content, state, colony, def);
      if (blocker === 'no-bay') return fail(blocker, 'build a drone bay first: every cradle is full');
      if (blocker === 'insufficient-credits') return fail(blocker, `needs ${def.price} Cr`);
      const id = `drone.instance.${colony.nextDrone}`;
      const drone = { id, def: def.id, task: null, phase: 'home' as const, status: 'idle' as const, rock: null, x: site.x, y: site.y, heading: 0, cargo: {}, accumulator: 0 };
      return done(withColony({ ...state, credits: state.credits - def.price }, { ...colony, drones: [...colony.drones, drone], nextDrone: colony.nextDrone + 1 }), { type: 'DroneBought', site: colony.site, drone: id, def: def.id, credits: def.price });
    }

    case 'AssignDrone': {
      if (state.colonies.length === 0) return fail('no-colony', 'claim a rock first');
      const reach = colonyInReach(content, state);
      if (!reach) return fail('out-of-range', 'fly to your rock to give orders');
      const colony = reach.colony;
      const drone = colony.drones.find((d) => d.id === command.drone);
      if (!drone) return fail('unknown-drone', 'no such drone');
      const def = content.drones.get(drone.def)!;
      const task = command.task;
      if (task !== null) {
        if (task.kind === 'mine') {
          if (def.role !== 'miner') return fail('wrong-role', `a ${def.name.toLowerCase()} cannot mine`);
          if (!content.resources.has(task.resource) || !state.asteroids.some((a) => a.resource === task.resource)) return fail('unknown-resource', 'nothing of that kind to mine here');
        } else {
          if (def.role !== 'hauler') return fail('wrong-role', `a ${def.name.toLowerCase()} cannot haul`);
          const station = sector.stations.find((s) => s.id === task.station);
          if (!station || !station.market[task.resource]) return fail('not-traded', 'that station does not buy those goods');
        }
      }
      if (JSON.stringify(task) === JSON.stringify(drone.task)) return done(state);
      // A drone with cargo aboard brings it home before starting the new job.
      const phase: 'home' | 'inbound' = drone.phase === 'home' ? 'home' : 'inbound';
      const updated = { ...drone, task, phase, status: phase === 'home' ? ('idle' as const) : ('returning' as const), rock: null, accumulator: 0 };
      return done(withColony(state, { ...colony, drones: colony.drones.map((d) => (d.id === drone.id ? updated : d)) }), { type: 'DroneAssigned', site: colony.site, drone: drone.id, task });
    }

    case 'Transfer': {
      if (state.colonies.length === 0) return fail('no-colony', 'claim a rock first');
      const reach = colonyInReach(content, state);
      if (!reach) return fail('out-of-range', 'fly to your rock to move cargo');
      const colony = reach.colony;
      if (!isQuantity(command.units) || command.units === 0) return fail('bad-quantity', 'choose a whole number of units');
      if (!content.resources.has(command.resource)) return fail('unknown-resource', `no resource ${command.resource}`);
      if (command.direction === 'to-colony') {
        if ((state.cargo[command.resource] ?? 0) < command.units) return fail('insufficient-cargo', 'you do not hold that many units');
        if (storageUsed(colony) + command.units > storageCapacity(content, colony)) return fail('storage-full', 'colony storage is full');
        const next = withColony({ ...state, cargo: addUnits(state.cargo, { [command.resource]: command.units }, -1) }, { ...colony, storage: addUnits(colony.storage, { [command.resource]: command.units }, 1) });
        return done(next, { type: 'Transferred', site: colony.site, resource: command.resource, units: command.units, direction: 'to-colony' });
      }
      if ((colony.storage[command.resource] ?? 0) < command.units) return fail('insufficient-storage', 'the colony does not hold that many units');
      if (cargoUsed(state.cargo) + command.units > shipStats(content, state).cargoCapacity) return fail('cargo-full', 'not enough cargo space');
      const next = withColony({ ...state, cargo: addUnits(state.cargo, { [command.resource]: command.units }, 1) }, { ...colony, storage: addUnits(colony.storage, { [command.resource]: command.units }, -1) });
      return done(next, { type: 'Transferred', site: colony.site, resource: command.resource, units: command.units, direction: 'to-ship' });
    }

    case 'OpenComms': {
      const id = state.comms[0];
      if (id === undefined) return fail('no-comms', 'no transmissions waiting');
      const dialogue = content.dialogues.get(id);
      if (!dialogue) return fail('unknown-dialogue', `missing dialogue ${id}`);
      const events: GameEvent[] = [];
      if (state.mining.active) events.push({ type: 'MiningStopped', reason: 'manual' });
      events.push({ type: 'DialogueOpened', dialogue: id });
      // A transmission opens like a face-to-face talk: a flag-chosen entry (it can remember what you did) or its start.
      return done({ ...state, comms: state.comms.slice(1), dialogue: { id, node: openingNode(dialogue, state) }, mining: { active: false, accumulator: 0 } }, ...events);
    }

    case 'PinMission': {
      if (command.mission !== null && !state.missions.active[command.mission]) return fail('unknown-mission', 'that job is not in your journal');
      if (state.missions.pinned === command.mission) return done(state);
      return done({ ...state, missions: { ...state.missions, pinned: command.mission } }, { type: 'MissionPinned', mission: command.mission });
    }

    case 'UseSupply': {
      const def = content.supplies.get(command.supply);
      if (!def) return fail('unknown-supply', `no supply ${command.supply}`);
      if ((state.supplies[def.id] ?? 0) < 1) return fail('none-left', `no ${def.name.toLowerCase()} left`);
      if (state.dockedAt !== null) return fail('docked', 'the dock repairs for you: open Repair');
      const max = shipStats(content, state).hullMax * 1000;
      if (state.combat.hull >= max) return fail('no-damage', 'the hull is already sound');
      const hull = Math.min(max, state.combat.hull + def.repairHull * 1000);
      const left = (state.supplies[def.id] ?? 0) - 1;
      const supplies = Object.fromEntries(Object.entries({ ...state.supplies, [def.id]: left }).filter(([, n]) => n > 0));
      return done({ ...state, supplies, combat: { ...state.combat, hull } }, { type: 'SupplyUsed', supply: def.id, hull: Math.round((hull - state.combat.hull) / 1000) });
    }

    case 'OfferSurrender': {
      const enemy = state.encounter.enemy;
      if (enemy === null || enemy.id !== command.enemy) return fail('no-hostile', 'that ship is not here');
      const blocker = surrenderBlocker(content, state);
      if (blocker !== null) return fail(blocker, surrenderBlockerText(content, state, blocker));
      const events: GameEvent[] = [];
      return done(acceptSurrender(content, state, events), ...events);
    }

    case 'RecoverWreck': {
      if (state.dockedAt !== null) return fail('docked', 'undock first');
      const landmark = presentLandmarks(sector, state).find((l) => l.id === command.landmark);
      if (!landmark) return fail('unknown-landmark', `nothing called ${command.landmark} here`);
      const blocker = recoverBlocker(content, state, landmark);
      if (blocker !== null) return fail('cannot-recover', blocker);
      const tow = landmark.recover!;
      const hull = content.hulls.get(tow.hull)!;
      const fee = towFee(content, state, landmark);
      const parked = parkHull(content, { ...state, credits: state.credits - fee }, hull.id, hull.base.hull * tow.conditionPermille, tow.station);
      let next: GameState = { ...parked.state, flags: { ...parked.state.flags, [`recovered.${landmark.id}`]: true, [`seen.${landmark.id}`]: true, 'did.first-recovery': true } };
      const events: GameEvent[] = [{ type: 'WreckRecovered', landmark: landmark.id, ship: parked.ship, hull: hull.id, station: tow.station, credits: fee }];
      // The wreck has gone: anything aimed at it lets go.
      if (next.scanner.deep?.target === landmark.id) {
        events.push({ type: 'DeepScanBroken', target: landmark.id, reason: 'target' });
        next = { ...next, scanner: { ...next.scanner, deep: null } };
      }
      if (next.target === landmark.id) {
        events.push({ type: 'TargetChanged', target: null });
        next = { ...next, target: null };
      }
      return done(next, ...events);
    }

    case 'SetPilot': {
      if (typeof command.portrait !== 'string' || !content.pilot.portraits.includes(command.portrait)) return fail('unknown-portrait', `no pilot portrait ${String(command.portrait)}`);
      const name = checkPilotName(command.name);
      if (!name.ok) return name;
      if (state.pilot.name === name.value && state.pilot.portrait === command.portrait) return done(state);
      const pilot = { ...state.pilot, name: name.value, portrait: command.portrait };
      return done({ ...state, pilot }, { type: 'PilotSet', name: pilot.name, portrait: pilot.portrait });
    }

    case 'SetGunFireMode': {
      if (!isFireMode(command.mode)) return fail('bad-fire-mode', `unknown fire mode ${String(command.mode)}`);
      if (typeof command.slot !== 'string' || !weaponSlotIds(content, state).includes(command.slot)) return fail('unknown-slot', `no weapon slot ${String(command.slot)}`);
      const fireModes = withFireMode(state.fireModes, command.slot, command.mode);
      if (fireModes === state.fireModes) return done(state);
      return done({ ...state, fireModes }, { type: 'FireModeSet', slot: command.slot, mode: command.mode });
    }

    case 'GrabRock': {
      if (typeof command.rock !== 'string') return fail('no-rock', 'cradle.no-rock');
      const blocker = grabBlocker(content, state, command.rock);
      if (blocker !== null) return fail(blocker, `cradle.${blocker}`);
      const events: GameEvent[] = [];
      return done(setFlag(grabRock(content, state, command.rock, events), 'did.grab-rock'), ...events);
    }

    case 'ReleaseRock': {
      const blocker = releaseBlocker(state);
      if (blocker !== null) return fail(blocker, `cradle.${blocker}`);
      const events: GameEvent[] = [];
      return done(releaseRock(state, events), ...events);
    }

    case 'CrushRock': {
      if (typeof command.on !== 'boolean') return fail('bad-command', 'cradle.bad-command');
      const held = state.systems.cradle;
      if (!command.on) {
        if (held === null || !held.crushing) return done(state);
        const events: GameEvent[] = [];
        return done({ ...state, systems: stopCrush(state.systems, 'manual', events) }, ...events);
      }
      const blocker = crushBlocker(state, shipStats(content, state));
      if (blocker !== null) return fail(blocker, `cradle.${blocker}`);
      if (held!.crushing) return done(state);
      return done({ ...state, systems: { ...state.systems, cradle: { ...held!, crushing: true, accumulator: 0 } } }, { type: 'CrushStarted', rock: held!.rock });
    }

    case 'SellRock': {
      const market = state.dockedAt === null ? undefined : state.markets[state.dockedAt];
      if (market !== undefined && command.quoteVersion !== market.version) return fail('stale-quote', 'prices changed; review the new quote');
      const blocker = sellRockBlocker(content, state, shipStats(content, state).cargoCapacity);
      if (blocker !== null) return fail(blocker, `cradle.${blocker}`);
      const events: GameEvent[] = [];
      return done(setFlag(sellRock(content, state, events), 'did.sell'), ...events);
    }

    case 'SkipTutorial': {
      const last = lastTutorialStep(content);
      if (state.tutorial.step >= last) return done(state);
      return done({ ...state, tutorial: { ...state.tutorial, step: last, skipped: true } }, { type: 'TutorialAdvanced', step: last });
    }

    case 'DismissLesson': {
      if (typeof command.lesson !== 'string' || !content.lessons.some((l) => l.id === command.lesson)) return fail('unknown-lesson', `no lesson ${String(command.lesson)}`);
      if (isLearned(state, command.lesson)) return done(state);
      return done({ ...state, tutorial: { ...state.tutorial, lessons: [...state.tutorial.lessons, command.lesson] } }, { type: 'LessonLearned', lesson: command.lesson, dismissed: true });
    }

    case 'ReplayTutorial': {
      const blocker = replayBlocker(content, state);
      if (blocker !== null) return fail('cannot-replay', blocker);
      const step = firstReplayStep(content)!;
      return done({ ...state, tutorial: { ...state.tutorial, replay: step } }, { type: 'TutorialReplayed', step, finished: false });
    }

    case 'EndTutorialReplay': {
      if (state.tutorial.replay === null) return done(state);
      return done({ ...state, tutorial: { ...state.tutorial, replay: null } }, { type: 'TutorialReplayed', step: null, finished: false });
    }
  }
}

/** Shared by Install/Uninstall and by UI dry runs. */
/** Credits per hull point repaired here today (after a repair specialist, M8-ENDGAME E1a). */
export function repairPrice(content: Content, state: GameState, station: StationDef): number {
  return station.repairPricePerHull === 0 ? 0 : discounted(priceAt(state, station, station.repairPricePerHull), specialistPermille(content, state, 'repair'));
}

/** A hangar's price for a hull here today (after a hull-price specialist for its class, M8-ENDGAME E1a). BuyHull and the Hangar view share it. */
export function hullPrice(content: Content, state: GameState, station: StationDef, hullId: string): number {
  const hull = content.hulls.get(hullId)!;
  return discounted(priceAt(state, station, hull.price), specialistPermille(content, state, 'hullPrice', hull.class));
}

/** A wreck's tow fee (after a tow specialist for the wreck's class, M8-ENDGAME E1a). RecoverWreck and the target card share it. */
export function towFee(content: Content, state: GameState, landmark: LandmarkDef): number {
  const tow = landmark.recover;
  if (tow === null) return 0;
  return discounted(tow.credits, specialistPermille(content, state, 'towFee', content.hulls.get(tow.hull)?.class ?? null));
}

/** What the broker pays for a parked hull: its share of the price, scaled by condition (never below half). */
export function brokerOffer(content: Content, brokerPercent: number, hullId: string, hullMilli: number): number {
  const hull = content.hulls.get(hullId)!;
  const condition = Math.max(500, Math.floor(hullMilli / hull.base.hull));
  return Math.floor((hull.price * brokerPercent * condition) / 100_000);
}

/**
 * What the broker pays for a ship: the bare hull (`brokerOffer`) plus `resalePermille` of the fees paid to open its
 * extra spots (`spotRefund`, M6-HARDPOINTS-03). The SellShip command, the Hangar's sale line and net worth all use it.
 */
export function saleOffer(content: Content, brokerPercent: number, ship: Pick<StoredShip, 'hullId' | 'hull' | 'spotFees'>): { readonly credits: number; readonly hull: number; readonly spots: { readonly credits: number; readonly spots: number } } {
  const hull = brokerOffer(content, brokerPercent, ship.hullId, ship.hull);
  const spots = spotRefund(content, ship.spotFees);
  return { credits: hull + spots.credits, hull, spots };
}

/** Hull and shield within the new fit's maximums (taking armour or a shield booster off lowers them). */
function clampToFit(content: Content, state: GameState): GameState {
  const stats = shipStats(content, state);
  const hull = Math.min(state.combat.hull, stats.hullMax * 1000);
  const shield = Math.min(state.combat.shield, stats.shieldMax * 1000);
  return hull === state.combat.hull && shield === state.combat.shield ? state : { ...state, combat: { ...state.combat, hull, shield } };
}

export function checkFit(content: Content, state: GameState, fit: Readonly<Record<string, string>>): Result<null> {
  const stats = evaluateFit(content, state.hullId, Object.values(fit).map((instance) => state.modules[instance]!), Object.keys(fit), state.openedSpots);
  if (stats.powerUsed > stats.powerBudget) return fail('power-deficit', `needs ${stats.powerUsed} power, the core supplies ${stats.powerBudget}`);
  if (cargoUsed(state.cargo) > stats.cargoCapacity) return fail('cargo-over-capacity', 'sell or store cargo first: the hold would overflow');
  return ok(null);
}

export function miningBlockerText(blocker: NonNullable<ReturnType<typeof miningBlocker>>): string {
  switch (blocker) {
    case 'no-target': return 'Select an asteroid first';
    case 'docked': return 'Undock first';
    case 'no-tool': return 'No mining tool fitted';
    case 'depleted': return 'This rock is mined out';
    case 'out-of-range': return 'Fly closer';
    case 'cargo-full': return 'Cargo full — sell at a station';
  }
}

/** The licence sentence for a building or recipe the player may not use yet, or null. Build, SetRecipe and the colony sheet share it. */
export function licenceBlocker(state: GameState, def: { readonly requires: { readonly flag: string; readonly lockedText: string } | null }): string | null {
  return def.requires !== null && state.flags[def.requires.flag] !== true ? def.requires.lockedText : null;
}

/** Why this wreck cannot be towed home now, or null. The RecoverWreck command and the target card share it. */
export function recoverBlocker(content: Content, state: GameState, landmark: LandmarkDef): string | null {
  const tow = landmark.recover;
  if (tow === null) return 'Nothing here can be towed whole';
  if (state.flags[`recovered.${landmark.id}`]) return 'Already towed home';
  if (state.flags[`salvaged.${landmark.id}`]) return 'Stripped for parts: nothing left to tow';
  if (state.dockedAt !== null) return 'Undock first';
  if (Math.hypot(state.ship.x - landmark.x, state.ship.y - landmark.y) > SALVAGE_RANGE + landmark.collisionRadius) return 'Fly closer to attach the tow';
  if (state.hangar.length + 1 >= MAX_SHIPS) return 'Your hangars are full: sell a ship';
  const fee = towFee(content, state, landmark);
  if (state.credits < fee) return `The tow costs ${fee.toLocaleString('en-US')} Cr (you have ${state.credits.toLocaleString('en-US')})`;
  return null;
}
