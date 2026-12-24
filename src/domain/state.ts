import type { FlownShipState } from './flight.ts';
import type { RandomState } from './random.ts';
import type { DamageType, RandomEncounterKind, SpellDef, SubsystemId } from './content-types.ts';
import type { MessageEntry } from './message-log.ts';
import type { FireMode, FireModes } from './fire-modes.ts';
import type { DockSequence } from './docking.ts';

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
  /**
   * A meteoroid (the small size class) knocked loose by the ship (M6-WORLD-01, src/domain/rocks.ts): its home in
   * orbit and its drift velocity; `x`/`y` are where it is now. Absent while it sits at home, and on every larger rock.
   */
  readonly loose?: { readonly hx: number; readonly hy: number; readonly vx: number; readonly vy: number };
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
  /** A shipyard's queue (schema 18); null for every other building. */
  readonly yard: YardState | null;
}

/**
 * One shipyard job (src/domain/shipyard.ts): build a hull from a plan, or restore a parked ship. Materials and the
 * assembly fee are taken when it is queued (held in `reserved`, so a cancel returns them); it works in active time
 * while the yard has power, and the finished hull is parked at `station`.
 */
export interface YardJob {
  readonly id: string;
  /** `module` (M8-ENDGAME E1a, schema 39): a module made from a module plan (content/shipyard.json `modules`). */
  readonly kind: 'build' | 'restore' | 'module';
  /** The plan built (build: a hull plan; module: a module plan) or null (restore). */
  readonly plan: string | null;
  /** What the job makes: the hull (build, restore), or for a module job the module definition id. */
  readonly hull: string;
  /** The parked ship being restored (restore) or null. */
  readonly ship: string | null;
  readonly reserved: Readonly<Record<string, number>>;
  readonly credits: number;
  /** The voucher spent on it (given back with a cancel), or null. */
  readonly voucher: VoucherState | null;
  readonly progress: number;
  readonly station: string;
}

export interface YardState {
  readonly jobs: readonly YardJob[];
}

/** A build voucher held (masterplan 5.2–5.3; content effect `voucher`). */
export interface VoucherState {
  readonly id: string;
  readonly hull: string | null;
  readonly hullClass: 'S' | 'M' | 'H' | 'C' | null;
  readonly partsPermille: number;
  readonly assemblyPermille: number;
  readonly text: string;
}

/** Shipyard bookkeeping (schema 18): job serials, vouchers held and spent, and hulls finished. */
export interface IndustryState {
  readonly nextJob: number;
  readonly vouchers: readonly VoucherState[];
  /** Voucher ids ever granted, so a repeated grant changes nothing. */
  readonly vouchersSeen: readonly string[];
  readonly built: number;
  readonly restored: number;
}

/** One hired escort ship flying with you (milli-points), placed in formation each tick. */
export interface EscortShipState {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly hull: number;
  readonly shield: number;
  readonly lastHitTick: number;
}

/** An escort contract (masterplan 5.2): credits in escrow, paid out on arrival after a delivery; a lost ship's share is refunded. */
export interface EscortState {
  readonly offer: string;
  readonly ships: readonly EscortShipState[];
  /** Escrow still held for the ships afloat. */
  readonly escrow: number;
  readonly hired: number;
  readonly lost: number;
  readonly hiredTick: number;
}

/**
 * An allied wing flying with you (M8-ENGINE, schema 38; src/domain/expeditions.ts): its content id, the ships still
 * afloat (the escort ship model, no escrow), how many were lost and the tick it joined.
 */
export interface AlliedWingState {
  readonly wing: string;
  readonly ships: readonly EscortShipState[];
  readonly lost: number;
  readonly joinedTick: number;
}

/** An expedition offered, under way or complete (src/domain/expeditions.ts). */
export interface ExpeditionState {
  readonly id: string;
  readonly status: 'offered' | 'launched' | 'complete';
  readonly launchedTick: number | null;
  /** Active ticks counted while launched, in its sectors and undocked: the expedition clock. */
  readonly elapsed: number;
  /** Timed events already fired, in order. */
  readonly fired: number;
  /** Goods delivered (units and reference value), units bought back at haul stations not yet netted, checkpoints reached. */
  readonly haul: { readonly units: number; readonly value: number; readonly bought: Readonly<Record<string, number>>; readonly checkpoint: number };
  readonly escort: EscortState | null;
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

/** `idle`: a wild creature at rest at its nest (src/domain/fauna.ts); never used by ships. */
export type EnemyMode = 'approach' | 'attack' | 'flee' | 'idle';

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
  /**
   * Wing ships only (`encounter.wing`): what launched it, as `<kind>:<id>`: `escort:<boss instance id>`,
   * `convoy:<convoy id>`, `defence:<defence id>` or `run:<run id>`. Null for the lead slot.
   */
  readonly group: string | null;
  /** Tick the player's guns last hit it (0 = never): a wing raider turns on you for a while after (content `aggroSeconds`). */
  readonly provokedTick: number;
  /** What it is attacking: null = the player's ship; otherwise an allied freighter or a defended structure id (src/domain/scenarios.ts). */
  readonly aim: string | null;
  /** A boss's shield generator meter in milli-points (a shield-wall phase), and when the knocked-out generator comes back (0 = never down). */
  readonly generator: number;
  readonly generatorDownUntilTick: number;
  /** Tick its ram last connected (a ram phase hits at most once per run; 0 = never). */
  readonly rammedTick: number;
  /**
   * The clean-dodge note (M7-COMBAT-FEEL, src/domain/dodge.ts): `lock tick - code` written at its charge lock (code 0
   * to 32, the ship's speed across its line), then the volley's first tick once a clean dodge is judged; 0 = none.
   * Required on disk from schema 32 (a v31 save without it is migrated to 0); never above the current tick.
   */
  readonly lockTick: number;
  /** Subsystem damage (masterplan §9): engines, guns and shield generator each down until a tick (0 = working). */
  readonly subsystems: SubsystemsState;
  /** Hull lost since its last subsystem was knocked out, milli-points; and which subsystem goes next. */
  readonly hullLoss: number;
  readonly nextSubsystem: number;
  /**
   * Its flight (M7-AI-FLIGHT, src/domain/hostile-flight.ts; save schema 36): velocity (u/s), turn rate (rad/s, clockwise
   * positive) and the share of thrust applied last tick, as the player's ship keeps them. A hostile flying a hull moves
   * by them like a player would; a creature or a construct records the velocity it moved at, with no spin or thrust.
   */
  readonly vx: number;
  readonly vy: number;
  readonly spin: number;
  readonly throttle: number;
  /** Its side thrusters, the player's `systems.strafe` shape: the tick they are ready again and the last kick's side (null = never). */
  readonly strafe: HostileStrafeState;
}

/** A hostile's side thrusters (M7-AI-FLIGHT): ready again at `readyTick`; `side` of its last kick, null before any. */
export interface HostileStrafeState {
  readonly readyTick: number;
  readonly side: 'left' | 'right' | null;
}

/** Each subsystem's outage: down until this tick (0, or a tick already past, = working). */
export interface SubsystemsState {
  readonly engines: number;
  readonly weapons: number;
  readonly shields: number;
}

/** A homing missile in flight (src/domain/missiles.ts). `from` and `target` are 'player' or a hostile instance id. */
export interface MissileState {
  readonly id: string;
  readonly from: string;
  readonly target: string;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly speed: number;
  /** Damage it lands, milli-points before the target's resistances, and the gun's multipliers and type. */
  readonly damage: number;
  readonly type: DamageType;
  readonly hullPermille: number;
  readonly shieldPermille: number;
  readonly disablePermille: number;
  readonly expiresTick: number;
  /** A spore burst (a spore ray's, schema 19): its hit also burns `dps` for `seconds` and fouls the scanner for `sensorSeconds`; null for a missile. */
  readonly spores: { readonly dps: number; readonly seconds: number; readonly sensorSeconds: number } | null;
}

/**
 * A gun's shot in flight (M7-COMBAT-PROJECTILES, src/domain/shots.ts; schema 37). Its hit or miss and its damage were
 * decided when it was fired (the same roll as before, src/domain/accuracy.ts); it lands, or passes its target, on
 * `arriveTick`, and a miss (or a hit whose target has gone) flies on in a straight line to its gun's reach, gone on
 * `endTick`. It flies from (x, y) toward (ax, ay) at `speed` units a second: for a hit, the near edge of where the target
 * will be (led by its velocity when fired); for a miss, the point it passes beside, over or under the target.
 * (tx, ty) is where the target was when it was fired, so a renderer can keep a hit on a target that turns away.
 */
export interface ShotState {
  readonly id: string;
  /** `player` or the hostile's id. */
  readonly from: string;
  /** `player` or the hostile's id. */
  readonly target: string;
  /** The player's gun by fitting index; 0 for a hostile's one gun. */
  readonly gun: number;
  /** What fired it, for its look: the player's gun module id, or the hostile's enemy id. */
  readonly weapon: string;
  readonly x: number;
  readonly y: number;
  readonly ax: number;
  readonly ay: number;
  readonly tx: number;
  readonly ty: number;
  readonly speed: number;
  readonly firedTick: number;
  readonly arriveTick: number;
  readonly endTick: number;
  /** Rolled a hit and not yet landed. False for a miss, and for a hit whose target was gone when it arrived. */
  readonly hit: boolean;
  /** A miss: the way it goes past (drawn only). Null for a hit, and for a hit flying on past a target that is gone. */
  readonly pass: 'left' | 'right' | 'over' | 'under' | null;
  /** It has reached its target's distance (a miss's ShotMissed is out); it only flies on now. */
  readonly passed: boolean;
  /** Damage it lands, milli-points before the target's resistances (falloff and heat already in), and the gun's multipliers and type. */
  readonly damage: number;
  readonly type: DamageType;
  readonly hullPermille: number;
  readonly shieldPermille: number;
  readonly disablePermille: number;
}

/** Spores on the hull (schema 19): burning until `untilTick` (milli-points a tick, shields first), the scanner fouled until `sensorsUntilTick`. */
export interface SporesState {
  readonly untilTick: number;
  readonly sensorsUntilTick: number;
  readonly milliPerTick: number;
}

/**
 * The player's ship systems in a fight (M4-13; masterplan §8 "weapon and mining heat share a real-time heat budget
 * (0-100)", §9 subsystem damage): heat in milli-points, an overheat lockout, subsystem outages, adaptive plating's
 * current hardening, the phase screen, and every missile in flight in the sector (both sides).
 */
export interface ShipSystemsState {
  readonly heat: number;
  /** Tick the lockout began, or null while guns and tools may run. */
  readonly overheatedTick: number | null;
  /** Tick heat was last added (guns firing or a tool cutting): cooling is slower while in use. */
  readonly heatedTick: number;
  readonly subsystems: SubsystemsState;
  readonly hullLoss: number;
  readonly nextSubsystem: number;
  /** Adaptive plating: the damage type it has hardened against and how far, permille. */
  readonly adaptive: { readonly type: DamageType | null; readonly permille: number };
  /** Phase screen: incoming fire misses until `untilTick`; it can be used again from `readyTick`. */
  readonly phase: { readonly untilTick: number; readonly readyTick: number };
  /** Side thrusters (schema 26, M6-COMBAT-04): STRAFE can fire again from `readyTick`; `side` the last kick's (null = none yet). */
  readonly strafe: { readonly readyTick: number; readonly side: 'left' | 'right' | null };
  readonly missiles: readonly MissileState[];
  readonly nextMissile: number;
  /** Gun shots in flight in the sector, both sides (M7-COMBAT-PROJECTILES, schema 37; a v36 save has none), and the next shot's serial. */
  readonly shots: readonly ShotState[];
  readonly nextShot: number;
  /** Spores burning on the hull and fouling the scanner (schema 19). */
  readonly spores: SporesState;
  /** Sigils (schema 31, M7-SIGILS-01): spell cooldowns, the shield hold, Fold's and Ripple ward's windows, spells in flight. */
  readonly sigils: SigilsState;
  /**
   * Missile racks (M7-COMBAT-HANDSON, src/domain/missile-racks.ts), by weapon slot id: missiles fired since the last
   * restock and the tick the rack is loaded again. A rack not listed is full and loaded. Saved from schema 32 (a v31 save
   * without it is migrated with every rack full and loaded).
   */
  readonly racks: Readonly<Record<string, RackState>>;
  /**
   * The hostile the pilot last fired on with a main gun or a missile, and when (M7-COMBAT-HANDSON): under hands-on aim
   * the Auto guns (turrets) follow it for `TURRET_FOLLOW_TICKS` (src/domain/aim.ts). Saved from schema 32 (a v31 save
   * without it is migrated with no cue).
   */
  readonly pilotFire: PilotFireState;
  /**
   * The volley (M7-COMBAT-STYLES, src/domain/volley.ts; schema 33): a charge being held (Charge and release), each gun
   * side's refill after a volley, and a volley released and waiting for the next combat step to fire. Shared with the
   * planned Gun buttons and Broadside styles. A v32 save is migrated with nothing charging and every side ready.
   */
  readonly volley: VolleyState;
  /**
   * The rock held in the jaws (M7-WORLDBREAKER-02, src/domain/cradle.ts; schema 35), or null: the jaws are empty. Only a
   * hull with a grip ever holds one. A copy of the rock's facts, not a link to it: the rock left its field as mined out
   * when it was grabbed, and this record travels with the ship between sectors. A v34 save is migrated with null.
   */
  readonly cradle: HeldRockState | null;
}

/** A rock held in the jaws (M7-WORLDBREAKER-02, src/domain/cradle.ts). Units are whole ore units of `resource`. */
export interface HeldRockState {
  /** The rock's id in the field it came from, and that field's sector. */
  readonly rock: string;
  readonly sector: string;
  /** Its size class as caught (its look steps down as it is crushed: `heldKind`). */
  readonly kind: 'small' | 'medium' | 'large';
  readonly resource: string;
  readonly radius: number;
  /** The rock's first yield in its field (what its rich look is judged by). */
  readonly initialYield: number;
  /** Units when grabbed (a whole rock: its first yield), units in it now, and units knocked off it by hits. */
  readonly captured: number;
  readonly units: number;
  readonly chipped: number;
  /** A sealed core found by a deep scan before the grab and taken with it, or null. Comes out as goods when sold whole. */
  readonly core: { readonly resource: string; readonly units: number } | null;
  /** The jaw cutters are grinding it into the hold, and the ore accumulator (as mining's). */
  readonly crushing: boolean;
  readonly accumulator: number;
  /** The tick the jaws closed on it (for the clamp cue). */
  readonly grabbedTick: number;
}

/** A side of the hull whose guns volley together (a weapon group without the missile racks). */
export type VolleySide = 'left' | 'right' | 'centre';

/** A volley released, fired by the next combat step (src/domain/combat.ts `stepVolley`). */
export interface PendingVolley {
  readonly sides: readonly VolleySide[];
  /** Where it was aimed: a world point (the hostile on it, or on the line to it, takes the shots). */
  readonly x: number;
  readonly y: number;
  /** How it was let go: a tap, before the band, or in it. */
  readonly kind: VolleyKind;
  /** What it is worth, in ticks of the guns' steady fire (a gun's shot is its dps over this many ticks). */
  readonly worthTicks: number;
  /** Its strength against a full volley, permille (for the event and the sound). */
  readonly strengthPermille: number;
}

/** How a volley was let go: a tap, before the bright band, or in it. */
export type VolleyKind = 'light' | 'early' | 'full';

/** The volley state (src/domain/volley.ts). */
export interface VolleyState {
  /** The tick the pilot began charging, or null while not charging. */
  readonly chargeTick: number | null;
  /** The sides charging (in the fixed order left, right, centre); empty while not charging. */
  readonly charging: readonly VolleySide[];
  /** Per side, the tick its guns can volley again; a side not listed is ready. */
  readonly ready: Readonly<Partial<Record<VolleySide, number>>>;
  readonly pending: PendingVolley | null;
}

/** Nothing charging, every side ready, nothing released. */
export const NO_VOLLEY: VolleyState = Object.freeze({ chargeTick: null, charging: Object.freeze([]) as readonly VolleySide[], ready: Object.freeze({}), pending: null });

/** One missile rack's magazine and reload (M7-COMBAT-HANDSON). */
export interface RackState {
  /** Missiles gone from the magazine as of the last launch (0 to `RACK_STOCK`). */
  readonly spent: number;
  /** The tick the rack can launch again. */
  readonly readyTick: number;
  /** The tick the rack's next missile is rebuilt in flight (while `spent` is above 0); one more every `REARM_TICKS` after. */
  readonly rearmTick: number;
}

/** The pilot's last shot at a hostile with a main gun or a missile (`enemy` null: none yet, or the target changed). */
export interface PilotFireState {
  readonly enemy: string | null;
  readonly tick: number;
}

/** Nothing fired yet. */
export const NO_PILOT_FIRE: PilotFireState = Object.freeze({ enemy: null, tick: 0 });

/**
 * The ship's sigils in flight (schema 31, M7-SIGILS-01; src/domain/sigils.ts). `ready`: each spell's socket (a hull
 * slot id) can cast again from that tick. A cast holds the shield's recharge until `holdUntilTick`; fire at the ship
 * misses until `foldUntilTick` (Fold); while `wardUntilTick` runs, Ripple ward makes the next hit lighter. `casts`:
 * spells still resolving (an Arc chain on the next tick, a Sunseed flying or collapsing), ids `cast.<n>`.
 */
export interface SigilsState {
  readonly ready: Readonly<Record<string, number>>;
  readonly holdUntilTick: number;
  readonly foldUntilTick: number;
  readonly wardUntilTick: number;
  readonly casts: readonly SpellCastState[];
  readonly nextCast: number;
}

/** A spell resolving: thrown from (x, y) along `heading`; a Sunseed's place and drift, and the tick it began to collapse. */
export interface SpellCastState {
  readonly id: string;
  readonly kind: 'arc-chain' | 'sunseed';
  /** The sigil module it came from (its numbers). */
  readonly module: string;
  /** The sector it was cast in (a jump or a tow leaves it behind). */
  readonly sector: string;
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly heading: number;
  /** An Arc chain's first target, chosen when cast (null: the nearest hostile ahead when it lands). */
  readonly target: string | null;
  readonly bornTick: number;
  readonly collapseTick: number | null;
}

export const NO_SIGILS_STATE: SigilsState = Object.freeze({ ready: Object.freeze({}), holdUntilTick: 0, foldUntilTick: 0, wardUntilTick: 0, casts: Object.freeze([]) as readonly SpellCastState[], nextCast: 1 });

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

/** An allied freighter in a convoy (masterplan §9 "pirate AI prioritizes vulnerable cargo ships"). Hull and shield in milli-points. */
export interface AllyState {
  /** `ally.<convoy id>.<n>`, n from 1 in column order. */
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly hull: number;
  readonly shield: number;
  readonly lastHitTick: number;
  /** The index of the path waypoint it is steering for; past the last one it has arrived. */
  readonly leg: number;
  readonly arrived: boolean;
}

/** A convoy under way (content `convoys`): its freighters still afloat, the ambushes sprung and the one being fought. */
export interface ConvoyState {
  readonly id: string;
  readonly ships: readonly AllyState[];
  /** Freighters lost so far on this run. */
  readonly lost: number;
  /** Next ambush to spring, and the ambush whose raiders are out now (null when none is). */
  readonly ambush: number;
  readonly wave: number | null;
  readonly startedTick: number;
}

/** A fortified zone to hold (content `defences`): armed and waiting for the player, or holding against its waves. */
export interface DefenceState {
  readonly id: string;
  readonly status: 'armed' | 'active';
  /** The next wave to launch (a checkpoint: waves already beaten stay beaten after a retreat). */
  readonly wave: number;
  /** Tick the next wave launches while active; null while a wave is being fought. */
  readonly nextWaveTick: number | null;
  /** The structure's integrity in milli-points and when it was last hit. */
  readonly integrity: number;
  readonly lastHitTick: number;
}

/** An interception evasion run (content `runs`): armed at its start, or running with the waypoints passed and the lock building. */
export interface RunState {
  readonly id: string;
  readonly status: 'armed' | 'running';
  /** Waypoints passed. */
  readonly waypoint: number;
  /** Interceptor lock on the ship, 0..1000 permille; at 1000 you are caught. */
  readonly lock: number;
  readonly startedTick: number;
  /** Interceptors launched so far on this run. */
  readonly launched: number;
}

/** Scripted set pieces in progress (src/domain/scenarios.ts). Outcomes are flags: `arrived.<id>`, `lost.<id>`, `held.<id>`, `fell.<id>`, `escaped.<id>`, `caught.<id>`. */
export interface ScenariosState {
  readonly convoys: readonly ConvoyState[];
  readonly defences: readonly DefenceState[];
  readonly runs: readonly RunState[];
  /** Most freighters that ever arrived, by convoy id. */
  readonly arrivals: Readonly<Record<string, number>>;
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
  /** Creatures (hostile instance ids) given a focused scan on this visit (schema 19); cleared on a jump. */
  readonly organisms: readonly string[];
}

/** One nest's losses (schema 19): creatures killed and not yet regrown, and the tick the next one comes back. */
export interface NestState {
  readonly lost: number;
  readonly regrowTick: number;
}

/** Wild creatures (src/domain/fauna.ts): nest losses by nest id. A nest with none lost has no record. */
export interface FaunaState {
  readonly nests: Readonly<Record<string, NestState>>;
  /** Falserocks (schema 25, src/domain/falserocks.ts): mite beds woken and empty until a tick, by `<sector>/<bed>`. */
  readonly beds: Readonly<Record<string, number>>;
  /** Mining starts on a dormant false moon (by rock id) since it last woke. */
  readonly moonHits: Readonly<Record<string, number>>;
  /** The dormant Lurker the ship has been hovering by, and since when (null: none). */
  readonly dwell: { readonly rock: string; readonly tick: number } | null;
  /** Pebble mites latched on the hull: the tick each one drops off, fed. */
  readonly latched: readonly number[];
}

/** A vault armed or opened (src/domain/vaults.ts, schema 19). */
export interface VaultState {
  readonly id: string;
  readonly status: 'armed' | 'open';
  /** Consoles powered so far, in order. */
  readonly lit: readonly string[];
  /** Wrong consoles chosen (each one a surge). */
  readonly surges: number;
  /** Sentry slots (indices into the definition) knocked out for good, until a surge reboots them. */
  readonly down: readonly number[];
}

/** A boarding link in progress: the pod is attached and the team is working. */
export interface BoardingState {
  readonly enemy: string;
  readonly ticks: number;
}

export interface EncounterState {
  /** The lead hostile slot: an ordinary raid, a patrol or a scripted encounter (a boss). */
  readonly enemy: EnemyState | null;
  /**
   * Further hostiles fighting alongside (masterplan §9 escorts, formations; v1.0 4.3): a boss's escorts,
   * raiders sent at a convoy or a defended zone, interceptors on an evasion run. Each is an ordinary enemy
   * the player can select and fight; none is ever boarded. Ids share `nextEnemy` with the lead.
   */
  readonly wing: readonly EnemyState[];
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
  /** Extra spots a shipyard opened on this ship, in the hull's order (M6-HARDPOINTS-02, schema 28; src/domain/extra-spots.ts). */
  readonly openedSpots: readonly string[];
  /** What was paid to open each of those spots, by spot id (M6-HARDPOINTS-03, schema 29): the broker refunds half on sale. */
  readonly spotFees: Readonly<Record<string, number>>;
  /** The pilot's fire mode choices for this ship's guns (M7-COMBAT-FIREMODES, src/domain/fire-modes.ts); {}: every default. Saved from schema 32. */
  readonly fireModes: FireModes;
  /** The ship's livery (M8-ENDGAME E1a, schema 39; content/cosmetics.json, src/domain/cosmetics.ts); `livery.standard` is its own paint. */
  readonly livery: string;
  /** Hull in milli-points; shields are always full after a stay in the hangar. */
  readonly hull: number;
  readonly station: string;
  /** A remote job in progress (a hired captain is a `captain.<ship id>` flag). */
  readonly job: FleetJob | null;
}

/** What a parked ship has been told to do (masterplan fleet orders): mine a sector, or haul colony goods to its station. */
export type FleetOrder =
  | { readonly kind: 'mine'; readonly sector: string; readonly resource: string }
  | { readonly kind: 'haul'; readonly resource: string; readonly site: string }
  /** A trade route (masterplan v1.0 §7 fleet orders): buy `resource` at the ship's home station, sell it at `to` (same system), and back. */
  | { readonly kind: 'trade'; readonly resource: string; readonly to: string };

export interface FleetJob {
  readonly order: FleetOrder;
  readonly phase: 'outbound' | 'working' | 'returning' | 'unloading';
  readonly ticks: number;
  readonly cargo: Readonly<Record<string, number>>;
  /** Finish this trip, then stand down. */
  readonly recalled: boolean;
  /**
   * Trade routes (M8-ENDGAME E1a, schema 39): credits from sales minus credits spent on purchases since the order was
   * assigned (may be negative). 0 for mining and hauling. Commerce mastery reads it (src/domain/mastery.ts).
   */
  readonly profit: number;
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

/** The player's pilot: a portrait id from content/pilot.json and a name that passes `checkPilotName`. */
export interface PilotState {
  readonly name: string;
  readonly portrait: string;
  /** A title shown on the pilot card (M8-ENDGAME E1a, schema 39; content/cosmetics.json `titles`), or none. Set only by SetTitle. */
  readonly title: string | null;
  /** A decal drawn on the flown ship (schema 39; content/cosmetics.json `decals`), or none. Set only by SetDecal. */
  readonly decal: string | null;
}

/**
 * How a hull first came to you (M8-ENDGAME E1a, schema 39): the Collection view's "first source" and the Collector
 * goal's count. `before-v39`: owned when an older save was loaded (its first source was never recorded).
 */
export type HullSource = 'start' | 'bought' | 'built' | 'restored' | 'contracted' | 'captured' | 'recovered' | 'granted' | 'given' | 'before-v39';

/**
 * The legacy record (M8-ENDGAME E1a, schema 39; src/domain/mastery.ts): what the mastery goals count that no other state
 * keeps. `turnover`: credits received for goods and contract pay, ever (capped at MAX_CREDITS). `throughput`: the
 * current active minute (its first tick, the processed units finished in it so far) and how many minutes in a row
 * before it reached the goal's threshold. `hulls`: every hull ever owned, once, with its first source.
 */
export interface LegacyState {
  readonly turnover: number;
  readonly throughput: { readonly minuteStartTick: number; readonly units: number; readonly streak: number };
  readonly hulls: Readonly<Record<string, HullSource>>;
}

/** A challenge condition on an elective run (docs/design/endgame-side-quests-2026-12.md §4.3; rules in E1b). */
export type ElectiveCondition = 'max-threat' | 'fixed-loadout' | 'escort-only' | 'pacifist' | 'low-cost';

/**
 * The elective being run (M8-ENDGAME, schema 39; runtime in src/domain/electives.ts, ticket E1b): its content id, tier
 * 1 to 5, the option picked, the conditions taken and those broken, its own mission progress, when it began, and the
 * credits spent during it (the low-cost condition).
 */
export interface ElectiveRun {
  readonly id: string;
  readonly tier: number;
  readonly option: string | null;
  readonly conditions: readonly ElectiveCondition[];
  readonly broken: readonly ElectiveCondition[];
  readonly progress: MissionProgress;
  readonly startedTick: number;
  readonly spent: number;
}

/** One elective's record: runs started, wins, the best tier won and the tiers whose first-clear bonus was paid. */
export interface ElectiveRecord {
  readonly runs: number;
  readonly wins: number;
  readonly bestTier: number;
  readonly firstClears: readonly number[];
}

/** Electives (schema 39): the run under way, or null, and every elective's record by id. */
export interface ElectivesState {
  readonly active: ElectiveRun | null;
  readonly record: Readonly<Record<string, ElectiveRecord>>;
}

export interface GameState {
  readonly schemaVersion: 39;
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
  readonly ship: FlownShipState;
  readonly combat: CombatState;
  /** Heat, subsystems, adaptive plating, the phase screen and missiles in flight (schema 17). */
  readonly systems: ShipSystemsState;
  readonly encounter: EncounterState;
  readonly scenarios: ScenariosState;
  readonly boarding: BoardingState | null;
  readonly contracts: ContractsState;
  readonly scanner: ScannerState;
  /** Learned phrase groups per language id (masterplan: a set, so repeated sources change nothing). */
  readonly lexicon: Readonly<Record<string, readonly string[]>>;
  /** slot id -> owned module instance id */
  readonly fit: Readonly<Record<string, string>>;
  readonly fitVersion: number;
  /**
   * Extra spots a shipyard opened on the ship being flown, in the hull's order (M6-HARDPOINTS-02, schema 28): each is
   * a weapon slot of this ship from then on (src/domain/extra-spots.ts `shipHull`). Moves with the ship to the hangar.
   */
  readonly openedSpots: readonly string[];
  /**
   * Credits paid to open each of the flown ship's spots, by spot id (M6-HARDPOINTS-03, schema 29; standing included).
   * Selling the ship refunds `resalePermille` of their sum (src/domain/extra-spots.ts `spotRefund`). Moves with the ship.
   */
  readonly spotFees: Readonly<Record<string, number>>;
  /**
   * The pilot's fire mode for each gun slot of the flown ship they have set (M7-COMBAT-FIREMODES, src/domain/fire-modes.ts):
   * Auto guns fire on their own at the target, Manual guns at the reticle on their button, under Aim per gun. A slot not
   * listed takes its mount's default. Saved from schema 32 (a v31 save without it is migrated with {}). Moves with the ship.
   */
  readonly fireModes: FireModes;
  /** The flown ship's livery (M8-ENDGAME E1a, schema 39): moves with the ship to the hangar, like `openedSpots`. */
  readonly livery: string;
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
  /** "<dialogue>/<node>" -> chosen choice id: the one that paid, or the last without effects (src/domain/commands.ts ResolveChoice). */
  readonly resolvedChoices: Readonly<Record<string, string>>;
  readonly tutorial: TutorialState;
  readonly missions: MissionsState;
  /** Transmissions waiting to be read, oldest first (dialogue ids). */
  readonly comms: readonly string[];
  /** Ship-locker consumables by supply id (outside the cargo hold). */
  readonly supplies: Readonly<Record<string, number>>;

  /** Expeditions offered or under way, in the order offered (schema 18). */
  readonly expeditions: readonly ExpeditionState[];
  /** The allied wing flying with you, or null (M8-ENGINE, schema 38; a v37 save has none). */
  readonly alliedWing: AlliedWingState | null;
  /** Shipyard bookkeeping: job serials, vouchers, hulls built and restored (schema 18). */
  readonly industry: IndustryState;
  /** Nest losses (schema 19). */
  readonly fauna: FaunaState;
  /** Vaults armed or opened, in the order armed (schema 19). */
  readonly vaults: readonly VaultState[];
  /** The saved message log, oldest first, the newest MESSAGE_LOG_SIZE kept (src/domain/message-log.ts, schema 20). */
  readonly messageLog: readonly MessageEntry[];
  /** The tick the autopilot took the helm at the wilds limit (M6-WORLD-01, src/domain/edge.ts), or null: the pilot flies. */
  readonly edgeRecall: number | null;
  /**
   * A docking or undocking sequence under way (M7-STATION-PILOT, src/domain/docking.ts), or null. The autopilot has the
   * helm while it runs. Never written to a save: saving puts the ship at the sequence's end first (`settleDocking`), so
   * a loaded game always has null here and the save format is unchanged.
   */
  readonly docking: DockSequence | null;
  /** The player's pilot: a face and a name (M6-PILOT-01, schema 23). Set only by the SetPilot command (src/domain/pilot.ts). */
  readonly pilot: PilotState;
  /**
   * PIP's log of hostiles fought (M6-SIM-01, schema 30; src/domain/hostile-log.ts): enemy definition ids, least recently
   * fought first. The Workshop's battle sim picks its opponents from it. Written only by stepWorld (`noteFought`).
   */
  readonly hostileLog: readonly string[];
  /** The legacy record the mastery goals count (M8-ENDGAME E1a, schema 39; src/domain/mastery.ts). */
  readonly legacy: LegacyState;
  /** Elective events (M8-ENDGAME, schema 39): the run under way and each elective's record (filled by E1b). */
  readonly electives: ElectivesState;

  /** Recently applied command ids, for idempotent replays. */
  readonly processedCommands: readonly string[];
}

export type GameEvent =
  /** The pilot's face or name changed (M6-PILOT-01). */
  | { readonly type: 'PilotSet'; readonly name: string; readonly portrait: string }
  /** A gun slot's fire mode was set (M7-COMBAT-FIREMODES): Auto fires on its own at the target, Manual on its button. */
  | { readonly type: 'FireModeSet'; readonly slot: string; readonly mode: FireMode }
  | { readonly type: 'OreExtracted'; readonly resource: string; readonly units: number; readonly asteroid: string }
  /** The jaws closed on a whole rock (M7-WORLDBREAKER-02): it left its field; `core` a sealed core went with it. */
  | { readonly type: 'RockGrabbed'; readonly rock: string; readonly resource: string; readonly kind: 'small' | 'medium' | 'large'; readonly units: number; readonly core: boolean }
  /** A hit from ahead knocked `units` off the held rock; `left` remain in it. */
  | { readonly type: 'RockChipped'; readonly rock: string; readonly units: number; readonly left: number }
  /** The held rock split under fire and is lost, with the `units` still in it (and its core, if it had one). */
  | { readonly type: 'RockCracked'; readonly rock: string; readonly resource: string; readonly units: number }
  /** The jaws let the held rock go: by the pilot in open space (lost, first version) or when the ship was towed. */
  | { readonly type: 'RockReleased'; readonly rock: string; readonly resource: string; readonly units: number; readonly reason: 'let-go' | 'towed' }
  /** The jaw cutters started or stopped grinding the held rock into the hold. */
  | { readonly type: 'CrushStarted'; readonly rock: string }
  | { readonly type: 'CrushStopped'; readonly rock: string; readonly reason: 'manual' | 'cargo-full' | 'docked' | 'no-tool' }
  /** The held rock was ground away to nothing; `coreLost` a sealed core went with it. */
  | { readonly type: 'RockCrushed'; readonly rock: string; readonly resource: string; readonly coreLost: boolean }
  /** The held rock sold whole at a station (a `Sold` event carries the ore); `core` the goods its sealed core gave. */
  | { readonly type: 'RockDelivered'; readonly station: string; readonly rock: string; readonly resource: string; readonly units: number; readonly credits: number; readonly core: { readonly resource: string; readonly units: number } | null }
  | { readonly type: 'MiningStarted'; readonly asteroid: string }
  | { readonly type: 'MiningStopped'; readonly reason: 'manual' | 'cargo-full' | 'out-of-range' | 'depleted' | 'docked' | 'no-tool' | 'woke' }
  | { readonly type: 'Docked'; readonly station: string }
  | { readonly type: 'Undocked'; readonly station: string }
  /** A docking sequence began (M7-STATION-PILOT): the autopilot flies to `berth` (null: the station's apron), or the pilot flew into its mouth by hand. */
  | { readonly type: 'DockingStarted'; readonly station: string; readonly berth: string | null; readonly mode: 'auto' | 'hand' }
  /** A part of a docking or undocking sequence began: `enter` the mouth, `lock` the clamps, `out` leaving, `turn` swinging round. */
  | { readonly type: 'DockingPhase'; readonly station: string; readonly berth: string | null; readonly phase: 'enter' | 'lock' | 'out' | 'turn' }
  /** The pilot skipped the sequence: the ship is at its end at once. */
  | { readonly type: 'DockingSkipped'; readonly station: string; readonly kind: 'dock' | 'undock' }
  /** An undocking sequence finished: the pilot has the helm, just outside `berth`. */
  | { readonly type: 'BerthCleared'; readonly station: string; readonly berth: string | null }
  /** `credits` is what reached you after the station's brokerage `fee`. */
  | { readonly type: 'Sold'; readonly station: string; readonly resource: string; readonly units: number; readonly credits: number; readonly fee: number }
  /** `credits` is what you paid, the station's brokerage `fee` included. */
  | { readonly type: 'Bought'; readonly station: string; readonly resource: string; readonly units: number; readonly credits: number; readonly fee: number }
  | { readonly type: 'ModuleBought'; readonly module: string; readonly instance: string; readonly credits: number }
  | { readonly type: 'ModuleInstalled'; readonly slot: string; readonly module: string }
  | { readonly type: 'ModuleRemoved'; readonly slot: string; readonly module: string }
  /** A shipyard opened an extra spot on one of your ships for `credits` (M6-HARDPOINTS-02). */
  | { readonly type: 'ExtraSpotOpened'; readonly ship: string; readonly hull: string; readonly spot: string; readonly credits: number }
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
  /**
   * Your ship took a hit: what the shields took and what reached the hull. A hostile gun's shot pushes it when it arrives
   * (M7-COMBAT-PROJECTILES, src/domain/shots.ts), one per shot; missiles, rams and spores when they hit.
   */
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
  | { readonly type: 'DeepScanBroken'; readonly target: string; readonly reason: 'range' | 'target' | 'docked' | 'fouled' }
  | { readonly type: 'CaptainHired'; readonly ship: string; readonly credits: number }
  | { readonly type: 'JobAssigned'; readonly ship: string; readonly order: FleetOrder }
  | { readonly type: 'JobRecalled'; readonly ship: string }
  /** A fleet ship sold a load at `station` (its home, or a trade route's far end). `credits` is what reached you, brokerage taken. */
  | { readonly type: 'FleetSold'; readonly ship: string; readonly station: string; readonly site: string | null; readonly resource: string; readonly units: number; readonly credits: number }
  /** A trade-route ship bought its load at its home station; `credits` is what it paid, brokerage included. */
  | { readonly type: 'FleetBought'; readonly ship: string; readonly station: string; readonly resource: string; readonly units: number; readonly credits: number }
  | { readonly type: 'FleetJobEnded'; readonly ship: string; readonly reason: 'recalled' | 'damaged' }
  | { readonly type: 'LaneJumped'; readonly gate: string; readonly fuel: number; readonly system: string }
  | { readonly type: 'HazardEntered'; readonly hazard: string }
  | { readonly type: 'PhraseLearned'; readonly language: string; readonly phrase: string; readonly source: 'dialogue' | 'phrasebook' | 'chatter' | 'salvage' | 'deep-scan' | 'contract'; readonly known: number }
  | { readonly type: 'FluencyReached'; readonly language: string; readonly rank: 'unfamiliar' | 'conversational' | 'fluent' | 'specialist' }
  | { readonly type: 'ChatterHeard'; readonly utterance: string }
  | { readonly type: 'PhrasebookBought'; readonly language: string; readonly credits: number }
  | { readonly type: 'ShipSold'; readonly ship: string; readonly hull: string; readonly credits: number; readonly spotRefund: number; readonly modulesReturned: number }
  | { readonly type: 'HullBought'; readonly ship: string; readonly hull: string; readonly credits: number }
  | { readonly type: 'ShipSwitched'; readonly from: string; readonly to: string; readonly hull: string }
  | { readonly type: 'Repaired'; readonly hull: number; readonly credits: number }
  | { readonly type: 'SectorChanged'; readonly from: string; readonly to: string }
  /** A landmark, or a sigil sanctum (M7-SANCTUM-01: `landmark` is then the station id), charted by the passive scanner. */
  | { readonly type: 'Discovered'; readonly landmark: string }
  /** The ship came into a sigil sanctum's dock range: its keeper hails (M7-SANCTUM-01; words in the station's `sanctum`). */
  | { readonly type: 'SanctumHailed'; readonly station: string }
  | { readonly type: 'Salvaged'; readonly landmark: string; readonly credits: number; readonly cargo: Readonly<Record<string, number>> }
  /** A random encounter began (M6-WORLD-02): hostiles launched, or a find adrift at (x, y); for a trader in trouble, where the trader is. */
  | { readonly type: 'RandomEncounter'; readonly encounter: string; readonly kind: RandomEncounterKind; readonly tier: number; readonly x: number; readonly y: number }
  /** A random encounter's hostiles were cleared with a kill: its reward paid. */
  | { readonly type: 'RandomEncounterCleared'; readonly encounter: string; readonly credits: number }
  /** A random salvage find taken aboard: credits, and goods held (the rest paid at reference). */
  | { readonly type: 'RandomFindTaken'; readonly encounter: string; readonly credits: number; readonly cargo: Readonly<Record<string, number>> }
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
  | { readonly type: 'EncounterResolved'; readonly encounter: string; readonly outcome: 'destroyed' | 'captured' | 'surrendered' | 'stood-down' | 'decoyed' | 'pacified' }
  /** A boss entered a new phase (masterplan: telegraphed phases). */
  | { readonly type: 'BossPhaseChanged'; readonly enemy: string; readonly def: string; readonly phase: number }
  /** A boss put escorts into the fight (a phase's `escorts`): `count` wing ships launched. */
  | { readonly type: 'EscortsLaunched'; readonly enemy: string; readonly def: string; readonly count: number }
  /** A shield-wall boss's generator was knocked out: shields down and hull open until `untilTick`. */
  | { readonly type: 'GeneratorDown'; readonly enemy: string; readonly untilTick: number }
  | { readonly type: 'GeneratorRestored'; readonly enemy: string }
  /** A ramming boss connected (the damage itself is a ShipHit). */
  | { readonly type: 'RamHit'; readonly enemy: string }
  /** Heat reached the top of the budget: guns and cutters lock out until it falls below the resume mark. */
  | { readonly type: 'Overheated' }
  /** The pilot began charging a volley (M7-COMBAT-STYLES, Charge and release) on these sides. */
  | { readonly type: 'ChargeStarted'; readonly sides: readonly VolleySide[] }
  /**
   * A charge ended without a volley: `overheld` (held past the bright band: the guns lock out), or `dropped` (the guns
   * went down, the ship docked or a conversation began).
   */
  | { readonly type: 'ChargeLost'; readonly reason: 'overheld' | 'dropped' }
  /**
   * A volley fired (src/domain/volley.ts): `kind` light (a tap), early (let go before the band) or full (in the band);
   * `guns` the fitting indexes that fired; `target` the hostile it was on, else null; (x, y) where it was aimed.
   */
  | { readonly type: 'VolleyFired'; readonly kind: VolleyKind; readonly strengthPermille: number; readonly guns: readonly number[]; readonly target: string | null; readonly x: number; readonly y: number }
  | { readonly type: 'HeatRecovered' }
  /** Sustained hull damage knocked a subsystem out until `untilTick` (`ship` 'player' or a hostile instance id). */
  | { readonly type: 'SubsystemDown'; readonly ship: string; readonly subsystem: SubsystemId; readonly untilTick: number }
  /** `gun`: the player's rack that fired it, by fitting index (M6-SIM-01); absent for a hostile's missile. */
  | { readonly type: 'MissileLaunched'; readonly missile: string; readonly from: string; readonly target: string; readonly gun?: number }
  /** Shot down by point defence (`by` is whose point defence: 'player' or a hostile id). */
  | { readonly type: 'MissileIntercepted'; readonly missile: string; readonly by: string; readonly x: number; readonly y: number }
  | { readonly type: 'MissileHit'; readonly missile: string; readonly target: string; readonly shield: number; readonly hull: number; readonly x: number; readonly y: number }
  /** A hit on a hostile: what the shields took, what reached the hull, what armour turned aside (for sparks and shimmer). */
  /**
   * `guns` (M6-SIM-01) only on your own guns' volley: what each of your guns (by fitting index, ShipStats.weapons) put
   * into its shield and hull this tick, in milli-points. Absent on missiles, escorts and turrets.
   */
  /** `spell` (M7-SIGILS-01): the hit was a spell's (Arc chain, Sunseed), for the battle sim's count. */
  /**
   * Your gun shots' HostileHit is pushed when they arrive (M7-COMBAT-PROJECTILES, src/domain/shots.ts): one a tick per
   * hostile for every shot of yours landing on it that tick, `guns` by the gun that fired each. Missiles, spells,
   * escorts and turrets push theirs when they hit, as before.
   */
  | { readonly type: 'HostileHit'; readonly enemy: string; readonly shield: number; readonly hull: number; readonly deflected: number; readonly damageType: DamageType; readonly guns?: readonly number[]; readonly spell?: true }
  | { readonly type: 'PhaseActivated'; readonly untilTick: number }
  /** Incoming fire passed through the phase screen. */
  | { readonly type: 'PhaseEvaded' }
  /**
   * A shot that missed (M6-COMBAT-04): fired on `tick` by `shooter` (`player` or a hostile's id) with its gun `gun` (the
   * player's fitting index; 0 for a hostile's one gun) at `target`; `pass` is the way the renderer draws it going by.
   * Since M7-COMBAT-PROJECTILES (src/domain/shots.ts) it is pushed when the shot passes the target (its `arriveTick`),
   * not when it is fired; `tick` is still the tick it was fired on. Not pushed if the target is gone by then.
   */
  | { readonly type: 'ShotMissed'; readonly shooter: string; readonly target: string; readonly gun: number; readonly tick: number; readonly pass: 'left' | 'right' | 'over' | 'under' }
  /**
   * A rolled shot that hit (M6-COMBAT-04): the counterpart of ShotMissed, for hit rates (the damage itself is ShipHit or
   * HostileHit). Since M7-COMBAT-PROJECTILES it is pushed when the shot arrives, on the same tick as its ShipHit or
   * HostileHit and just before it; `tick` is still the tick it was fired on. A hit whose target is gone by then
   * (destroyed, jumped, docked) flies on with no event.
   */
  | { readonly type: 'ShotLanded'; readonly shooter: string; readonly target: string; readonly gun: number; readonly tick: number }
  /**
   * A clean dodge through a hostile's charge telegraph (M7-COMBAT-FEEL, src/domain/dodge.ts): the ship crossed the line
   * it locked on, sliding to `side` of it, so every shot of this volley misses.
   */
  | { readonly type: 'VolleyDodged'; readonly enemy: string; readonly side: 'left' | 'right' }
  /** Side thrusters fired (M6-COMBAT-04): the ship kicked toward `side` of its nose; STRAFE is ready again from `readyTick`. */
  | { readonly type: 'Strafed'; readonly side: 'left' | 'right'; readonly readyTick: number }
  /** A spell cast from spell button `button` (M7-SIGILS-01): what it took from the shield (milli-points), and ready again from `readyTick`. */
  | { readonly type: 'SpellCast'; readonly button: number; readonly slot: string; readonly module: string; readonly spell: SpellDef['kind']; readonly shieldCost: number; readonly readyTick: number; readonly x: number; readonly y: number; readonly heading: number }
  /** An Arc chain landed: each link from the last thing struck to the next (a hostile or a hostile missile), with its damage in milli-points. */
  | { readonly type: 'ArcChained'; readonly cast: string; readonly links: readonly { readonly target: string; readonly missile: boolean; readonly fromX: number; readonly fromY: number; readonly x: number; readonly y: number; readonly damage: number }[] }
  /** A Sunseed began to collapse (its fuse ran out or it touched a hostile), pulling hostiles in. */
  | { readonly type: 'SeedCollapsed'; readonly cast: string; readonly x: number; readonly y: number; readonly radius: number }
  /** A Sunseed burst: `hits` hostiles and `missiles` hostile missiles inside `radius`. */
  | { readonly type: 'SeedBurst'; readonly cast: string; readonly x: number; readonly y: number; readonly radius: number; readonly hits: number; readonly missiles: number }
  /** Fold: the ship jumped from one place to another, nose unchanged; fire misses it until `untilTick`. */
  | { readonly type: 'Folded'; readonly fromX: number; readonly fromY: number; readonly x: number; readonly y: number; readonly untilTick: number }
  /** Ripple ward took `reduced` milli-points off a hit on the shield. */
  | { readonly type: 'WardRippled'; readonly reduced: number }
  /** A set piece is armed (waiting for the player) or under way: a convoy, a defended zone, an evasion run. */
  | { readonly type: 'ScenarioArmed'; readonly kind: ScenarioKind; readonly id: string }
  | { readonly type: 'ScenarioStarted'; readonly kind: ScenarioKind; readonly id: string }
  /** It stopped for now because you left (docked, jumped, towed): a convoy holds, a defence and a run wait at their checkpoint. */
  | { readonly type: 'ScenarioPaused'; readonly kind: ScenarioKind; readonly id: string; readonly reason: 'docked' | 'left' | 'towed' }
  /** It ended: `survivors` counts a convoy's freighters that arrived (0 otherwise). `stopped` = called off by content. */
  | { readonly type: 'ScenarioEnded'; readonly kind: ScenarioKind; readonly id: string; readonly outcome: ScenarioOutcome | 'stopped'; readonly survivors: number }
  /** Raiders sent at a convoy (an ambush) or a zone (a wave), or interceptors launched on a run. `wave` counts from 0. */
  | { readonly type: 'WaveLaunched'; readonly kind: ScenarioKind; readonly id: string; readonly wave: number; readonly raiders: number }
  | { readonly type: 'AllyHit'; readonly convoy: string; readonly ship: string; readonly shield: number; readonly hull: number }
  | { readonly type: 'AllyLost'; readonly convoy: string; readonly ship: string }
  | { readonly type: 'StructureHit'; readonly defence: string; readonly hull: number }
  | { readonly type: 'RunWaypoint'; readonly run: string; readonly waypoint: number; readonly of: number }
  /** A moving hazard band will sweep this sector in `seconds` (the telegraph), from `from` (a compass word). */
  | { readonly type: 'BandWarning'; readonly band: string; readonly seconds: number; readonly from: string }
  | { readonly type: 'BandEntered'; readonly band: string }
  /** The ship left the beacon net into the wilds band; `first`: the first time in this sector (PIP's warning). */
  | { readonly type: 'EdgeEntered'; readonly sector: string; readonly first: boolean }
  /** At the wilds limit: the autopilot has the helm and is turning back. */
  | { readonly type: 'EdgeRecall'; readonly sector: string }
  /** The Quor chord field (M7-ALIEN-01, src/domain/chord.ts): the ship came into a node; `first`: the first time ever. */
  | { readonly type: 'ChordNodeEntered'; readonly first: boolean }
  /** A Quor bell struck by your guns (src/domain/chord-bells.ts): it answers at half the beat for the rest of the visit. */
  | { readonly type: 'BellStruck'; readonly landmark: string; readonly x: number; readonly y: number }
  /** Every Quor bell of the sector struck: their answers meet at a standing node. */
  | { readonly type: 'StandingNode'; readonly sector: string; readonly x: number; readonly y: number }
  /** A humstone seam showed at the standing node: a rock added to the field. */
  | { readonly type: 'SeamShown'; readonly asteroid: string; readonly x: number; readonly y: number }
  /** Back inside, the autopilot hands the helm back. */
  | { readonly type: 'EdgeReleased'; readonly sector: string }
  /** The ship knocked a meteoroid loose; `speed` is the closing speed in units a second. */
  | { readonly type: 'RockBumped'; readonly asteroid: string; readonly speed: number }
  | { readonly type: 'BandCleared'; readonly band: string }
  /** A creature with ice plates fed in a band: its plates are whole again. */
  | { readonly type: 'PlatesRegrown'; readonly enemy: string; readonly band: string }
  | { readonly type: 'PlatesBroken'; readonly enemy: string; readonly untilTick: number; readonly shed: string | null; readonly units: number }
  /** A lure released: the creature follows it off (the encounter ends `decoyed`). */
  | { readonly type: 'LureReleased'; readonly encounter: string; readonly resource: string; readonly units: number }
  | { readonly type: 'ExpeditionOffered'; readonly expedition: string }
  | { readonly type: 'ExpeditionLaunched'; readonly expedition: string }
  /** A timed expedition event fired (its effects applied). */
  | { readonly type: 'ExpeditionEvent'; readonly expedition: string; readonly index: number; readonly text: string }
  | { readonly type: 'ExpeditionCompleted'; readonly expedition: string }
  | { readonly type: 'ExpeditionRecalled'; readonly expedition: string }
  | { readonly type: 'HaulDelivered'; readonly expedition: string; readonly resource: string; readonly units: number; readonly value: number }
  | { readonly type: 'HaulCheckpoint'; readonly expedition: string; readonly checkpoint: number; readonly text: string }
  | { readonly type: 'CoolantVented'; readonly expedition: string; readonly units: number }
  | { readonly type: 'EscortHired'; readonly expedition: string; readonly offer: string; readonly ships: number; readonly escrow: number }
  /** An escort ship went down: its share of the escrow comes back to you at once. */
  | { readonly type: 'EscortLost'; readonly expedition: string; readonly ship: string; readonly refund: number }
  | { readonly type: 'EscortHit'; readonly ship: string; readonly shield: number; readonly hull: number }
  /** An allied wing joined you (M8-ENGINE). */
  | { readonly type: 'WingJoined'; readonly wing: string }
  /** The allied wing left: a `wing` leave effect, outside its system, or its mission complete. */
  | { readonly type: 'WingLeft'; readonly wing: string; readonly reason: 'effect' | 'sector' | 'mission' }
  /** One of the allied wing's ships went down (the last one gone, the wing is gone; its contact can send it again). */
  | { readonly type: 'WingShipLost'; readonly wing: string; readonly ship: string }
  /** Hostile fire an escort ship took instead of you (milli-points before its own shields). */
  | { readonly type: 'EscortCovered'; readonly ship: string; readonly damage: number }
  /** Escrow paid to the escorts on arrival (`paid`), and any returned to you (`refunded`). */
  | { readonly type: 'EscrowSettled'; readonly expedition: string; readonly paid: number; readonly refunded: number; readonly reason: 'delivered' | 'dismissed' | 'towed' | 'recalled' | 'wiped-out' }
  | { readonly type: 'YardQueued'; readonly site: string; readonly building: string; readonly job: string; readonly kind: 'build' | 'restore' | 'module'; readonly hull: string; readonly credits: number; readonly voucher: string | null }
  | { readonly type: 'YardCancelled'; readonly site: string; readonly building: string; readonly job: string }
  /** A shipyard finished a hull and parked it (`ship`) at `station`. */
  | { readonly type: 'HullManufactured'; readonly site: string; readonly job: string; readonly kind: 'build' | 'restore'; readonly hull: string; readonly ship: string; readonly station: string; readonly voucher: string | null }
  /** A hull built under contract at an allied yard (the `contractHull` effect): parked at `station`, the fee paid, any voucher spent. */
  | { readonly type: 'HullContracted'; readonly plan: string; readonly hull: string; readonly ship: string; readonly station: string; readonly credits: number; readonly voucher: string | null }
  | { readonly type: 'VoucherGranted'; readonly voucher: string }
  | { readonly type: 'BlueprintLearned'; readonly plan: string }
  /** A focused scan of a creature finished (`entry`: its catalogue entry; `first`: the first of its kind ever). */
  | { readonly type: 'OrganismScanned'; readonly enemy: string; readonly def: string; readonly entry: string; readonly first: boolean }
  /** A Farwatch catalogue entry recorded (by a scan or shared data). */
  | { readonly type: 'Catalogued'; readonly entry: string; readonly count: number }
  /** A wild creature was set off (`why`: shot, its nest approached, drawn by heat). */
  | { readonly type: 'FaunaRoused'; readonly enemy: string; readonly def: string; readonly why: 'provoked' | 'nest' | 'heat' }
  /** A Falserock woke (M6-FAUNA-MIMIC): `kind`, what woke it, the creature (or for mites the first of them) and where it lay. */
  | { readonly type: 'FalserockWoke'; readonly kind: 'lurker' | 'mites' | 'moon'; readonly why: 'mined' | 'dwell' | 'drones' | 'passed'; readonly enemy: string; readonly def: string; readonly at: string; readonly count: number }
  /** A dormant Lurker began to stir under a hovering ship (it wakes if the ship stays). */
  | { readonly type: 'FalserockStirred'; readonly rock: string }
  /** A dormant false moon was cut into: `hits` of the `of` that wake it. */
  | { readonly type: 'FalserockDisturbed'; readonly rock: string; readonly hits: number; readonly of: number }
  /** A calm Falserock settled back into a rock. */
  | { readonly type: 'FalserockSettled'; readonly kind: 'lurker' | 'moon'; readonly enemy: string; readonly rock: string }
  /** A deep scan of a rock found it alive. */
  | { readonly type: 'BioReading'; readonly rock: string; readonly kind: 'lurker' | 'moon' }
  /** A pebble mite latched on (`latched`: how many now); mites dropped off fed, or were scraped off at a dock. */
  | { readonly type: 'MiteLatched'; readonly enemy: string; readonly latched: number }
  | { readonly type: 'MitesDropped'; readonly count: number; readonly reason: 'fed' | 'docked' }
  /** It calmed and went home. */
  | { readonly type: 'FaunaCalmed'; readonly enemy: string; readonly def: string }
  /** A creature's shell cracked open for a while (hits reach the body). */
  | { readonly type: 'ShellCracked'; readonly enemy: string; readonly untilTick: number }
  | { readonly type: 'ShellClosed'; readonly enemy: string }
  /** A spore burst hit: burning until `untilTick`, the scanner fouled until `sensorsUntilTick`. */
  | { readonly type: 'SporesHit'; readonly untilTick: number; readonly sensorsUntilTick: number }
  | { readonly type: 'SporesCleared'; readonly reason: 'burned-out' | 'docked' | 'towed' }
  /** What a kill or a pacified creature left: units scooped into the hold, the rest paid at reference (`credits`). */
  | { readonly type: 'SpoilsTaken'; readonly enemy: string; readonly resource: string; readonly units: number; readonly credits: number }
  | { readonly type: 'LimbBroken'; readonly encounter: string; readonly limb: string; readonly broken: number; readonly of: number }
  | { readonly type: 'NoduleScanned'; readonly encounter: string; readonly nodule: string; readonly scanned: number; readonly of: number }
  | { readonly type: 'BeaconDown'; readonly encounter: string; readonly beacon: string; readonly down: number; readonly of: number }
  /** A stranded thing handed over at its station. */
  | { readonly type: 'Rescued'; readonly landmark: string; readonly station: string; readonly item: string }
  | { readonly type: 'VaultArmed'; readonly vault: string }
  | { readonly type: 'VaultConsolePowered'; readonly vault: string; readonly console: string; readonly lit: number; readonly of: number }
  /** The wrong console: every console dark, every sentry rebooted, the ship struck. Try again at once. */
  | { readonly type: 'VaultSurge'; readonly vault: string; readonly console: string; readonly surges: number }
  | { readonly type: 'VaultOpened'; readonly vault: string }
  | { readonly type: 'VaultStood'; readonly vault: string }
  /** A vault's sentry knocked out for good (EMP or destroyed). */
  | { readonly type: 'SentryDown'; readonly vault: string; readonly slot: number; readonly down: number; readonly of: number; readonly how: 'emp' | 'destroyed' }
  /** A console's place in the sequence read by a deep scan. */
  | { readonly type: 'GlyphRevealed'; readonly vault: string; readonly console: string; readonly place: number }
  // ---------- M8-ENDGAME (docs/design/endgame-side-quests-2026-12.md §9 "Code contracts") ----------
  /** A pacifist stage (`forbid: 'kills'`) lost its counts and latches: a hostile was destroyed in its sectors (E1a). */
  | { readonly type: 'StageReset'; readonly mission: string; readonly stage: string }
  /** A mastery goal's part was met (E1a, src/domain/mastery.ts; only once `charter.endgame` is set). */
  | { readonly type: 'MasteryPartDone'; readonly goal: string; readonly part: string }
  /** A mastery goal's three parts are met (only once `charter.endgame` is set). */
  | { readonly type: 'MasteryGoalDone'; readonly goal: string }
  /** The charter opened: the parts met silently before it, once (`<goal>.<part>` ids). */
  | { readonly type: 'MasterySummary'; readonly parts: readonly string[] }
  /** A module plan's yard job finished: the module is in your locker (E1a, src/domain/shipyard.ts). */
  | { readonly type: 'ModuleManufactured'; readonly site: string; readonly job: string; readonly module: string; readonly instance: string }
  /** A ship's livery was set (E1a, src/domain/cosmetics.ts). */
  | { readonly type: 'LiverySet'; readonly ship: string; readonly livery: string }
  | { readonly type: 'TitleSet'; readonly title: string | null }
  | { readonly type: 'DecalSet'; readonly decal: string | null }
  /** Elective runs (the runtime is E1b's, src/domain/electives.ts; the shapes are fixed here so mastery can read them). */
  | { readonly type: 'ElectiveStarted'; readonly elective: string; readonly tier: number; readonly option: string | null; readonly conditions: readonly ElectiveCondition[] }
  | { readonly type: 'ElectiveConditionBroken'; readonly elective: string; readonly condition: ElectiveCondition }
  | { readonly type: 'ElectiveCompleted'; readonly elective: string; readonly tier: number; readonly credits: number; readonly goods: Readonly<Record<string, number>>; readonly firstClear: boolean }
  | { readonly type: 'ElectiveEnded'; readonly elective: string; readonly reason: 'abandoned' | 'defeated' };

export type ScenarioKind = 'convoy' | 'defence' | 'run';

/** Fresh systems: cool, every subsystem working, nothing in flight. */
export const QUIET_SYSTEMS: ShipSystemsState = Object.freeze({ heat: 0, overheatedTick: null, heatedTick: 0, subsystems: Object.freeze({ engines: 0, weapons: 0, shields: 0 }), hullLoss: 0, nextSubsystem: 0, adaptive: Object.freeze({ type: null, permille: 0 }), phase: Object.freeze({ untilTick: 0, readyTick: 0 }), strafe: Object.freeze({ readyTick: 0, side: null }), missiles: Object.freeze([]) as readonly MissileState[], nextMissile: 1, shots: Object.freeze([]) as readonly ShotState[], nextShot: 1, spores: Object.freeze({ untilTick: 0, sensorsUntilTick: 0, milliPerTick: 0 }), sigils: NO_SIGILS_STATE, racks: Object.freeze({}), pilotFire: NO_PILOT_FIRE, volley: NO_VOLLEY, cradle: null });
export type ScenarioOutcome = 'arrived' | 'lost' | 'held' | 'fell' | 'escaped' | 'caught';

export function cargoUsed(cargo: Readonly<Record<string, number>>): number {
  let total = 0;
  for (const units of Object.values(cargo)) total += units;
  return total;
}

export function isQuantity(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
}

/** The subsystem fields every fresh hostile starts with: all working, no hull lost yet. */
export const ENEMY_SYSTEMS = Object.freeze({ subsystems: Object.freeze({ engines: 0, weapons: 0, shields: 0 }), hullLoss: 0, nextSubsystem: 0 });

/** A hostile at rest (M7-AI-FLIGHT): still, not turning, no thrust, side thrusters ready and never fired. */
export const HOSTILE_AT_REST = Object.freeze({ vx: 0, vy: 0, spin: 0, throttle: 0, strafe: Object.freeze({ readyTick: 0, side: null }) as HostileStrafeState });

/** No shipyard work yet: no jobs, no vouchers, nothing built. */
export const NO_INDUSTRY: IndustryState = Object.freeze({ nextJob: 1, vouchers: Object.freeze([]) as readonly VoucherState[], vouchersSeen: Object.freeze([]) as readonly string[], built: 0, restored: 0 });

/** The ship's own paint (M8-ENDGAME E1a): every ship starts in it, and it is always unlocked. */
export const STANDARD_LIVERY = 'livery.standard';

/** No elective run and no records (M8-ENDGAME, schema 39). */
export const NO_ELECTIVES: ElectivesState = Object.freeze({ active: null, record: Object.freeze({}) });

/** A fresh legacy record at `tick` (M8-ENDGAME E1a): nothing sold, the throughput minute starting now, the given hulls. */
export function freshLegacy(tick: number, hulls: Readonly<Record<string, HullSource>>): LegacyState {
  return { turnover: 0, throughput: { minuteStartTick: tick, units: 0, streak: 0 }, hulls };
}

/** No nests touched, no vaults armed. */
export const NO_FAUNA: FaunaState = Object.freeze({ nests: Object.freeze({}), beds: Object.freeze({}), moonHits: Object.freeze({}), dwell: null, latched: Object.freeze([]) as readonly number[] });
