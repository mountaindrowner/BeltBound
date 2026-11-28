import type { ShipState } from './flight.ts';
import type { RandomState } from './random.ts';

export type Result<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly code: string; readonly detail: string };
export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = (code: string, detail: string): Result<never> => ({ ok: false, code, detail });

/** Credits and quantities are non-negative safe integers. */
export const MAX_CREDITS = 9_000_000_000_000;

export interface AsteroidState {
  readonly id: string;
  readonly kind: 'small' | 'medium' | 'large';
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly resource: string;
  readonly initialYield: number;
  readonly remaining: number;
}

export interface MarketState {
  /** Bumped by every transaction; quotes carry the version they were made against. */
  readonly version: number;
  readonly stock: Readonly<Record<string, number>>;
}

export interface BuildingState {
  readonly id: string;
  readonly def: string;
  readonly socket: number;
  /** Machines only: the recipe set to repeat, or null when idle by choice. */
  readonly recipe: string | null;
  /** Inputs taken out of storage for the batch in progress; returned on cancel. */
  readonly reserved: Readonly<Record<string, number>> | null;
  /** Ticks of powered work done on the current batch (a fuel burner: ticks the loaded fuel has burned). */
  readonly progress: number;
  /** A trade dock's standing order and its shuttle's trip; null for every other building, or a dock with no route. */
  readonly route: TradeRouteState | null;
}

/**
 * A trade dock's standing order (masterplan v1.0 §6 "automated route"): sell a colony good at a station in
 * the colony's system, keeping `keep` units back, or buy one there until storage holds `keep`.
 */
export interface TradeOrder {
  readonly kind: 'sell' | 'buy';
  readonly resource: string;
  readonly station: string;
  readonly keep: number;
}

/** The dock's shuttle: at home (loading or waiting), flying out, or flying back with what it carries. */
export interface TradeRouteState {
  readonly order: TradeOrder;
  readonly phase: 'home' | 'outbound' | 'returning';
  readonly ticks: number;
  readonly cargo: Readonly<Record<string, number>>;
}

export type DroneTask = { readonly kind: 'mine'; readonly resource: string } | { readonly kind: 'sell'; readonly resource: string; readonly station: string };

/** What the drone is doing, as a code; the UI turns it into one readable line. */
export type DroneStatus = 'idle' | 'outbound' | 'mining' | 'returning' | 'selling' | 'waiting-storage' | 'waiting-goods' | 'no-rock';

export interface DroneState {
  readonly id: string;
  readonly def: string;
  readonly task: DroneTask | null;
  readonly phase: 'home' | 'outbound' | 'working' | 'inbound';
  readonly status: DroneStatus;
  /** Asteroid being worked, for miners. */
  readonly rock: string | null;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly cargo: Readonly<Record<string, number>>;
  readonly accumulator: number;
}

export interface ColonyState {
  /** `colony.<n>` in claim order: the first claim is `colony.1`. Colonies are kept and stepped in this order. */
  readonly id: string;
  readonly site: string;
  readonly buildings: readonly BuildingState[];
  readonly storage: Readonly<Record<string, number>>;
  /** Free buildings still owed by the claim kit, by definition id. */
  readonly grants: Readonly<Record<string, number>>;
  readonly nextBuilding: number;
  readonly drones: readonly DroneState[];
  readonly nextDrone: number;
}

/** Hull and shield in milli-points (integers), so damage per tick never needs fractions. */
export interface CombatState {
  readonly hull: number;
  readonly shield: number;
  /** Tick of the last hit taken; shields recharge 5 s after it. */
  readonly lastHitTick: number;
  /** Auto-fire at the selected hostile while in range. */
  readonly firing: boolean;
}

export type EnemyMode = 'approach' | 'attack' | 'flee';

export interface EnemyState {
  readonly id: string;
  readonly def: string;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly hull: number;
  readonly shield: number;
  readonly lastHitTick: number;
  readonly mode: EnemyMode;
  /** Position in its firing rhythm: charge, fire, reposition (ticks). */
  readonly cycle: number;
  /** Disable meter in milli-points; at the enemy's full hull its engines and guns go dark. */
  readonly disable: number;
  /** Engines and guns are down until this tick (0 = never disabled). */
  readonly disabledUntilTick: number;
  /** Boss phase index (0 for ordinary raiders). */
  readonly phase: number;
  /** A boss regroups at the start of a phase until this tick: no fire, shields back up (0 = not regrouping). */
  readonly regroupUntilTick: number;
  /** The scripted encounter this ship belongs to, or null for an ordinary raid. */
  readonly encounter: string | null;
}

/**
 * A scripted encounter waiting in a sector (a boss challenge, a marked ship): armed by a mission
 * effect, engaged when the player comes within `radius` of its place. `phase` is the checkpoint a
 * retreat returns to.
 */
export interface ScriptedEncounter {
  readonly id: string;
  readonly enemy: string;
  readonly sector: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly hullPermille: number;
  readonly phase: number;
}

/** Prices last seen at a station: its stock when you were there (prices follow from stock), and when. */
export interface MarketMemory {
  readonly tick: number;
  readonly stock: Readonly<Record<string, number>>;
}

export type ContractTerms =
  | { readonly kind: 'deliver'; readonly resource: string; readonly units: number }
  | { readonly kind: 'bounty'; readonly sector: string; readonly count: number }
  | { readonly kind: 'survey'; readonly sector: string; readonly landmark: string };

/** A contract on a board or accepted. Terms and pay are fixed when it is offered. */
export interface ContractState {
  readonly id: string;
  readonly template: string;
  /** The station that issued it; hand it in there. */
  readonly station: string;
  readonly terms: ContractTerms;
  readonly reward: number;
  readonly reputation: number;
  /** Bounties: raiders destroyed or taken so far. */
  readonly progress: number;
}

export interface ContractBoardState {
  readonly offers: readonly ContractState[];
  /** Offers taken, declined or completed since the last refill. */
  readonly turnover: number;
  /** Tick the player undocked; null while docked or never left. */
  readonly leftTick: number | null;
}

export interface ContractsState {
  readonly boards: Readonly<Record<string, ContractBoardState>>;
  readonly accepted: readonly ContractState[];
  readonly nextSerial: number;
  /** Jobs completed per station, for lessons and records. */
  readonly completed: Readonly<Record<string, number>>;
}

/** The active scanner: pulse cooldown, a deep scan in progress, and rocks whose yield is known on this visit. */
export interface ScannerState {
  readonly readyTick: number;
  readonly deep: { readonly target: string; readonly ticks: number } | null;
  readonly knownRocks: readonly string[];
}

/** A boarding link in progress: the pod is attached and the team is working. */
export interface BoardingState {
  readonly enemy: string;
  readonly ticks: number;
}

export interface EncounterState {
  readonly enemy: EnemyState | null;
  /** Earliest tick for the next pirate; null until there is something worth raiding. */
  readonly nextSpawnTick: number | null;
  readonly defeated: number;
  readonly nextEnemy: number;
  /** Scripted encounters armed and not yet resolved, in the order they were armed. */
  readonly scripted: readonly ScriptedEncounter[];
}

/** A ship the player owns but is not flying, parked in a station hangar with its own fit and damage. */
export interface StoredShip {
  readonly id: string;
  readonly hullId: string;
  readonly name: string;
  readonly fit: Readonly<Record<string, string>>;
  readonly fitVersion: number;
  /** Hull in milli-points; shields are always full after a stay in the hangar. */
  readonly hull: number;
  readonly station: string;
  /** A remote job in progress (a hired captain is a `captain.<ship id>` flag). */
  readonly job: FleetJob | null;
}

/** What a parked ship has been told to do (masterplan fleet orders): mine a sector, or haul colony goods to its station. */
export type FleetOrder = { readonly kind: 'mine'; readonly sector: string; readonly resource: string } | { readonly kind: 'haul'; readonly resource: string; readonly site: string };

export interface FleetJob {
  readonly order: FleetOrder;
  readonly phase: 'outbound' | 'working' | 'returning' | 'unloading';
  readonly ticks: number;
  readonly cargo: Readonly<Record<string, number>>;
  /** Finish this trip, then stand down. */
  readonly recalled: boolean;
}

/** One mission in progress: which stage, what has been counted, which objectives are latched done. */
export interface MissionProgress {
  readonly stage: number;
  /** Counted objectives (mine, sell, produce, destroy): units or kills since the stage began. */
  readonly counts: Readonly<Record<string, number>>;
  /** Latched objectives of the current stage. */
  readonly done: readonly string[];
  /** Optional objectives of earlier stages that were left undone. */
  readonly missed: readonly string[];
  readonly startedTick: number;
}

export interface MissionsState {
  readonly active: Readonly<Record<string, MissionProgress>>;
  /** Completed mission ids, in order; a mission's rewards apply once, by id. */
  readonly completed: readonly string[];
  /** The one pinned mission the HUD follows (masterplan: at most one pinned primary). */
  readonly pinned: string | null;
}

/**
 * The five-minute onboarding (a step pointer driven by real state), the just-in-time lessons the
 * player has learned (done or dismissed; never offered again), and a coaching-only replay of the
 * onboarding (`replay` is its step, or null): the replay grants nothing and changes nothing else.
 */
export interface TutorialState {
  readonly step: number;
  readonly skipped: boolean;
  readonly lessons: readonly string[];
  readonly replay: number | null;
}

export interface GameState {
  readonly schemaVersion: 15;
  readonly contentVersion: string;
  /** Bumped by every accepted command; used to order saves. */
  readonly revision: number;
  readonly tick: number;
  readonly sectorId: string;
  readonly rng: RandomState;
  /** Real-world time (ms since epoch) up to which the colony has been accounted for. 0 = never recorded. */
  readonly wallClockMs: number;

  readonly credits: number;
  readonly hullId: string;
  /** The ship being flown: its id and name. Its hull, fit and combat state are the top-level fields. */
  readonly activeShipId: string;
  readonly shipName: string;
  readonly hangar: readonly StoredShip[];
  readonly nextShip: number;
  readonly ship: ShipState;
  readonly combat: CombatState;
  readonly encounter: EncounterState;
  readonly boarding: BoardingState | null;
  readonly contracts: ContractsState;
  readonly scanner: ScannerState;
  /** Learned phrase groups per language id (masterplan: a set, so repeated sources change nothing). */
  readonly lexicon: Readonly<Record<string, readonly string[]>>;
  /** slot id -> owned module instance id */
  readonly fit: Readonly<Record<string, string>>;
  readonly fitVersion: number;
  /** owned module instance id -> module definition id (fitted or in storage) */
  readonly modules: Readonly<Record<string, string>>;
  readonly nextInstance: number;
  readonly cargo: Readonly<Record<string, number>>;

  /** Rocks of the sector the ship is in. */
  readonly asteroids: readonly AsteroidState[];
  /** Rocks of other visited sectors, and when the player last left them. */
  readonly sectorRocks: Readonly<Record<string, { readonly asteroids: readonly AsteroidState[]; readonly leftTick: number }>>;
  readonly markets: Readonly<Record<string, MarketState>>;
  /** What the player last saw at each station they have docked at (masterplan 3.1: learn spreads). */
  readonly marketMemory: Readonly<Record<string, MarketMemory>>;
  /** Every claimed rock, in claim order (by id). At most `claimSlots`, one per claim site. */
  readonly colonies: readonly ColonyState[];
  readonly nextColony: number;
  /** How many claims the player's licence covers (masterplan v1.0 §7: one in chapter 1, two in chapter 4, three in chapter 7). */
  readonly claimSlots: number;

  readonly dockedAt: string | null;
  readonly target: string | null;
  readonly mining: { readonly active: boolean; readonly accumulator: number };

  readonly flags: Readonly<Record<string, true>>;
  readonly reputation: Readonly<Record<string, number>>;
  readonly dialogue: { readonly id: string; readonly node: string } | null;
  /** "<dialogue>/<node>" -> chosen choice id. A node's effects apply at most once, ever. */
  readonly resolvedChoices: Readonly<Record<string, string>>;
  readonly tutorial: TutorialState;
  readonly missions: MissionsState;
  /** Transmissions waiting to be read, oldest first (dialogue ids). */
  readonly comms: readonly string[];
  /** Ship-locker consumables by supply id (outside the cargo hold). */
  readonly supplies: Readonly<Record<string, number>>;

  /** Recently applied command ids, for idempotent replays. */
  readonly processedCommands: readonly string[];
}

export type GameEvent =
  | { readonly type: 'OreExtracted'; readonly resource: string; readonly units: number; readonly asteroid: string }
  | { readonly type: 'MiningStarted'; readonly asteroid: string }
  | { readonly type: 'MiningStopped'; readonly reason: 'manual' | 'cargo-full' | 'out-of-range' | 'depleted' | 'docked' | 'no-tool' }
  | { readonly type: 'Docked'; readonly station: string }
  | { readonly type: 'Undocked'; readonly station: string }
  /** `credits` is what reached you after the station's brokerage `fee`. */
  | { readonly type: 'Sold'; readonly station: string; readonly resource: string; readonly units: number; readonly credits: number; readonly fee: number }
  /** `credits` is what you paid, the station's brokerage `fee` included. */
  | { readonly type: 'Bought'; readonly station: string; readonly resource: string; readonly units: number; readonly credits: number; readonly fee: number }
  | { readonly type: 'ModuleBought'; readonly module: string; readonly instance: string; readonly credits: number }
  | { readonly type: 'ModuleInstalled'; readonly slot: string; readonly module: string }
  | { readonly type: 'ModuleRemoved'; readonly slot: string; readonly module: string }
  | { readonly type: 'DialogueOpened'; readonly dialogue: string }
  | { readonly type: 'ChoiceResolved'; readonly dialogue: string; readonly node: string; readonly choice: string }
  | { readonly type: 'DialogueClosed'; readonly dialogue: string }
  | { readonly type: 'TutorialAdvanced'; readonly step: number }
  /** A lesson is learned: by doing it, or dismissed by the player. Either way it is never offered again. */
  | { readonly type: 'LessonLearned'; readonly lesson: string; readonly dismissed: boolean }
  /** The coaching replay moved on (`step` null: it ended, `finished` says whether every step was done). */
  | { readonly type: 'TutorialReplayed'; readonly step: number | null; readonly finished: boolean }
  | { readonly type: 'TargetChanged'; readonly target: string | null }
  | { readonly type: 'Claimed'; readonly site: string; readonly colony: string }
  /** The claim licence now covers this many rocks. */
  | { readonly type: 'ClaimSlotsRaised'; readonly slots: number }
  | { readonly type: 'Built'; readonly site: string; readonly building: string; readonly def: string; readonly socket: number }
  | { readonly type: 'RecipeSet'; readonly site: string; readonly building: string; readonly recipe: string | null }
  | { readonly type: 'Transferred'; readonly site: string; readonly resource: string; readonly units: number; readonly direction: 'to-colony' | 'to-ship' }
  | { readonly type: 'BatchFinished'; readonly site: string; readonly building: string; readonly recipe: string }
  /** A fuel burner (fusion reactor) took fuel from colony storage and lit. */
  | { readonly type: 'FuelLoaded'; readonly site: string; readonly building: string; readonly resource: string; readonly units: number }
  /** Its fuel burned out and storage had none to load: it is dark until fuel arrives. */
  | { readonly type: 'FuelRanOut'; readonly site: string; readonly building: string }
  | { readonly type: 'RouteSet'; readonly site: string; readonly building: string; readonly order: TradeOrder | null }
  /** A trade dock's shuttle sold or bought a load at a station. `credits` is what was received or paid, brokerage included. */
  | { readonly type: 'DockTraded'; readonly site: string; readonly building: string; readonly kind: 'sell' | 'buy'; readonly station: string; readonly resource: string; readonly units: number; readonly credits: number }
  | { readonly type: 'DroneBought'; readonly site: string; readonly drone: string; readonly def: string; readonly credits: number }
  | { readonly type: 'DroneAssigned'; readonly site: string; readonly drone: string; readonly task: DroneTask | null }
  | { readonly type: 'DroneMined'; readonly site: string; readonly drone: string; readonly asteroid: string; readonly resource: string; readonly units: number }
  | { readonly type: 'EnemySpawned'; readonly enemy: string; readonly def: string }
  | { readonly type: 'EnemyDestroyed'; readonly enemy: string; readonly bounty: number }
  | { readonly type: 'EnemyLeft'; readonly enemy: string; readonly reason: 'fled' | 'broke-off' }
  /** A patrol checked your transponder and moved on; `warning` when your standing with its faction is low. */
  | { readonly type: 'PatrolHailed'; readonly enemy: string; readonly def: string; readonly warning: boolean }
  /** You fired on a patrol that was not engaging: it fights now, and its faction marks you down. */
  | { readonly type: 'PatrolProvoked'; readonly enemy: string; readonly faction: string }
  | { readonly type: 'ShipHit'; readonly shield: number; readonly hull: number }
  | { readonly type: 'ShipDisabled'; readonly station: string; readonly fee: number; readonly lost: Readonly<Record<string, number>> }
  | { readonly type: 'FiringChanged'; readonly firing: boolean }
  | { readonly type: 'EnemyDisabled'; readonly enemy: string; readonly untilTick: number }
  | { readonly type: 'BoardingStarted'; readonly enemy: string; readonly chancePermille: number }
  | { readonly type: 'BoardingBroken'; readonly enemy: string; readonly reason: 'range' | 'shields' | 'docked' | 'gone' | 'cancelled' }
  | { readonly type: 'BoardingRepelled'; readonly enemy: string }
  | { readonly type: 'ShipCaptured'; readonly enemy: string; readonly ship: string; readonly hull: string; readonly station: string; readonly chargeUsed: boolean }
  | { readonly type: 'ContractAccepted'; readonly contract: string }
  | { readonly type: 'ContractDeclined'; readonly contract: string }
  | { readonly type: 'ContractCompleted'; readonly contract: string; readonly credits: number; readonly faction: string; readonly reputation: number }
  | { readonly type: 'ContractAbandoned'; readonly contract: string; readonly faction: string; readonly reputation: number }
  | { readonly type: 'ReputationChanged'; readonly faction: string; readonly delta: number; readonly standing: number }
  | { readonly type: 'ReputationBandChanged'; readonly faction: string; readonly from: 'hostile' | 'restricted' | 'neutral' | 'trusted' | 'allied'; readonly to: 'hostile' | 'restricted' | 'neutral' | 'trusted' | 'allied' }
  | { readonly type: 'AmendsMade'; readonly faction: string; readonly credits: number }
  | { readonly type: 'ScanPulsed'; readonly signals: number; readonly newSignals: readonly string[] }
  | { readonly type: 'DeepScanStarted'; readonly target: string }
  | { readonly type: 'DeepScanned'; readonly target: string }
  | { readonly type: 'DeepScanBroken'; readonly target: string; readonly reason: 'range' | 'target' | 'docked' }
  | { readonly type: 'CaptainHired'; readonly ship: string; readonly credits: number }
  | { readonly type: 'JobAssigned'; readonly ship: string; readonly order: FleetOrder }
  | { readonly type: 'JobRecalled'; readonly ship: string }
  | { readonly type: 'FleetSold'; readonly ship: string; readonly site: string | null; readonly resource: string; readonly units: number; readonly credits: number }
  | { readonly type: 'FleetJobEnded'; readonly ship: string; readonly reason: 'recalled' | 'damaged' }
  | { readonly type: 'LaneJumped'; readonly gate: string; readonly fuel: number; readonly system: string }
  | { readonly type: 'HazardEntered'; readonly hazard: string }
  | { readonly type: 'PhraseLearned'; readonly language: string; readonly phrase: string; readonly source: 'dialogue' | 'phrasebook' | 'chatter' | 'salvage' | 'deep-scan' | 'contract'; readonly known: number }
  | { readonly type: 'FluencyReached'; readonly language: string; readonly rank: 'unfamiliar' | 'conversational' | 'fluent' | 'specialist' }
  | { readonly type: 'ChatterHeard'; readonly utterance: string }
  | { readonly type: 'PhrasebookBought'; readonly language: string; readonly credits: number }
  | { readonly type: 'ShipSold'; readonly ship: string; readonly hull: string; readonly credits: number; readonly modulesReturned: number }
  | { readonly type: 'HullBought'; readonly ship: string; readonly hull: string; readonly credits: number }
  | { readonly type: 'ShipSwitched'; readonly from: string; readonly to: string; readonly hull: string }
  | { readonly type: 'Repaired'; readonly hull: number; readonly credits: number }
  | { readonly type: 'SectorChanged'; readonly from: string; readonly to: string }
  | { readonly type: 'Discovered'; readonly landmark: string }
  | { readonly type: 'Salvaged'; readonly landmark: string; readonly credits: number; readonly cargo: Readonly<Record<string, number>> }
  | { readonly type: 'DroneSold'; readonly site: string; readonly drone: string; readonly resource: string; readonly units: number; readonly credits: number }
  | { readonly type: 'MissionStarted'; readonly mission: string }
  | { readonly type: 'ObjectiveCompleted'; readonly mission: string; readonly objective: string }
  | { readonly type: 'MissionStageCompleted'; readonly mission: string; readonly stage: string }
  | { readonly type: 'MissionCompleted'; readonly mission: string }
  | { readonly type: 'MissionPinned'; readonly mission: string | null }
  | { readonly type: 'TransmissionQueued'; readonly dialogue: string }
  | { readonly type: 'SupplyGiven'; readonly supply: string; readonly units: number }
  | { readonly type: 'SupplyUsed'; readonly supply: string; readonly hull: number }
  | { readonly type: 'ModuleGiven'; readonly module: string; readonly instance: string }
  | { readonly type: 'GoodsGiven'; readonly resource: string; readonly toStorage: number; readonly toHold: number }
  | { readonly type: 'CargoHandedOver'; readonly resource: string; readonly units: number }
  | { readonly type: 'MissionRouteTaken'; readonly mission: string; readonly stage: string; readonly route: string }
  | { readonly type: 'BuildingGranted'; readonly site: string; readonly building: string }
  /** `drone` is null when every cradle was full and its price was paid instead. */
  | { readonly type: 'DroneGiven'; readonly def: string; readonly site: string | null; readonly drone: string | null; readonly credits: number }
  | { readonly type: 'HullGiven'; readonly ship: string; readonly hull: string; readonly station: string; readonly credits: number }
  /** A reward hull: `ship` is null when one was already owned or no berth was free, and its price came as `credits` instead. */
  | { readonly type: 'HullGranted'; readonly hull: string; readonly ship: string | null; readonly station: string; readonly credits: number }
  | { readonly type: 'CreditsPaid'; readonly credits: number }
  /** A beaten crew took your terms and abandoned ship: the hull is yours, parked at `station`. */
  | { readonly type: 'EnemySurrendered'; readonly enemy: string; readonly ship: string; readonly hull: string; readonly station: string; readonly credits: number }
  /** A vacant wreck towed home whole. */
  | { readonly type: 'WreckRecovered'; readonly landmark: string; readonly ship: string; readonly hull: string; readonly station: string; readonly credits: number }
  | { readonly type: 'EncounterArmed'; readonly encounter: string; readonly sector: string }
  /** A scripted enemy engaged; `phase` is the checkpoint it starts from. */
  | { readonly type: 'EncounterEngaged'; readonly encounter: string; readonly enemy: string; readonly phase: number }
  /** It broke off (you retreated, docked or were towed); it waits again from `phase`. */
  | { readonly type: 'EncounterWithdrew'; readonly encounter: string; readonly phase: number }
  | { readonly type: 'EncounterResolved'; readonly encounter: string; readonly outcome: 'destroyed' | 'captured' | 'surrendered' | 'stood-down' }
  /** A boss entered a new phase (masterplan: telegraphed phases). */
  | { readonly type: 'BossPhaseChanged'; readonly enemy: string; readonly def: string; readonly phase: number };

export function cargoUsed(cargo: Readonly<Record<string, number>>): number {
  let total = 0;
  for (const units of Object.values(cargo)) total += units;
  return total;
}

export function isQuantity(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
}
