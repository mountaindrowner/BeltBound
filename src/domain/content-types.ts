/** Read-only content definitions. Parsed and validated in src/content; the domain only sees these types. */
import type { ElectiveCondition } from './state.ts';

export type HullClass = 'S' | 'M' | 'H' | 'C';

export interface ResourceDef {
  readonly id: string;
  readonly name: string;
  /** Neutral-market reference sale value in credits per unit. */
  readonly referencePrice: number;
  /** Extraction rate multiplier in permille (1000 = ordinary ore). */
  readonly hardnessPermille: number;
  /** Protected items are never included in "sell all". */
  readonly protected: boolean;
  /** Raw cargo can be lost when the ship is disabled; processed goods are packed securely. */
  readonly kind: 'raw' | 'processed';
  /** Sprite family for rocks bearing this resource: `<family>.<small|medium|large>`. */
  readonly asteroidSprite: string;
  /**
   * The living thing this is cut from, if any (biomass from reef growths, chitin from shed husks): a species in
   * content/species.json that is never sentient (masterplan v1.1 §10: Nacre's sentient species vs creatures;
   * nothing sentient is ever a mining target). Null = rock, ice, gas or a made good.
   */
  readonly organism: string | null;
}

/**
 * Who or what lives in the Reach (masterplan v1.1 §3 "twelve intelligent species" and §10 "Nacre introduces
 * sentient species vs non-sentient creatures distinction"). A scanner reading of a contact, a creature or a
 * living growth names one of these and says plainly whether it is a person.
 */
export interface SpeciesDef {
  readonly id: string;
  readonly name: string;
  /** A person: someone you talk to, never a target to hunt or harvest. */
  readonly sentient: boolean;
  /** people (sentient), an animal (a creature), or a growth (a living reef, a colony with no mind). */
  readonly form: 'people' | 'animal' | 'growth';
  /** One line on what they are. */
  readonly description: string;
  /** What a scanner says about one (the reading's second line). */
  readonly scan: string;
}

/**
 * A hull slot's kind. `sigil` (M7-SIGILS-01): an internal socket for a sigil, separate from the gun spots; every hull has
 * the sockets its class gives it (content/sigils.json `sockets`), added to its slots by `hullOf` (src/domain/extra-spots.ts).
 */
export type SlotType = 'mining' | 'weapon' | 'utility' | 'sigil';
export type HullRole = 'common' | 'industrial' | 'raider' | 'military';
export const HULL_ROLES: readonly HullRole[] = ['common', 'industrial', 'raider', 'military'];

/** Damage types (masterplan §13.3 "kinetic/energy/ion etc"; content/combat.json documents each). */
export type DamageType = 'kinetic' | 'energy' | 'ion' | 'explosive';
export const DAMAGE_TYPES: readonly DamageType[] = ['kinetic', 'energy', 'ion', 'explosive'];
/** A resistance by damage type, in permille (0 = none). */
export type TypeTable = Readonly<Record<DamageType, number>>;
/** Equipment size rating (masterplan §8: small ships S, medium S/M, heavy and capital all ratings). */
export type ModuleSize = 'S' | 'M' | 'L';
export type EditionId = 'standard' | 'efficient' | 'heavy' | 'precision';
export const EDITIONS: readonly EditionId[] = ['standard', 'efficient', 'heavy', 'precision'];

export interface WeaponDef {
  /** Nominal sustained damage per second (before heat, hit rate and resistances). */
  readonly dps: number;
  readonly range: number;
  /** The weapon's own multipliers against hull and shields, in permille (masterplan §9 weapon table "Special"). */
  readonly hullPermille: number;
  readonly shieldPermille: number;
  /** How fast it knocks out engines and guns, relative to its damage, in permille (ion cannons are high). */
  readonly disablePermille: number;
  /** Which resistance it meets (content/combat.json). */
  readonly type: DamageType;
  /** Heat it adds to the shared 0-100 budget per second while it fires (masterplan §9 weapon table). */
  readonly heatPerSecond: number;
  /** Hit rate against the smallest targets in permille (1000 = always on target; rails and lances turn slowly). */
  readonly trackingPermille: number;
  /** Ticks between shots: 1 = continuous; a railgun lands one heavy slug every `cadenceTicks`. */
  readonly cadenceTicks: number;
  /**
   * Share of its shots that hit a target holding its course, permille (M6-COMBAT-04; owner: "an accuracy percentage
   * miss"). The target's evasion lowers it (src/domain/accuracy.ts); `dps` is what it does to such a target, so a hit
   * lands `1000 / accuracyPermille` of a shot. Missile racks home instead (1000, never rolled).
   */
  readonly accuracyPermille: number;
  /** Homing missiles in flight that point defence can shoot down; null = it hits as it fires. */
  readonly missile: { readonly speed: number; readonly lifeSeconds: number } | null;
  /**
   * How fast its shots fly, units a second (M7-COMBAT-PROJECTILES: every gun's shot is a projectile in the simulation,
   * src/domain/shots.ts). Every gun module states it; a hostile gun without one flies at content/combat.json
   * `projectiles.hostileSpeed`. Missile racks fly their missiles instead (`missile.speed`).
   */
  readonly shotSpeed?: number | undefined;
}

/** Shield generator effect (a shield booster): extra capacity, and faster or earlier recharge. */
export interface ShieldEffect {
  readonly capacity: number;
  /** Recharge rate bonus, permille of the base rate (150 = 15% faster). */
  readonly rechargeBonusPermille: number;
  /** A shorter wait after a hit before recharge starts, permille of the base delay (150 = 15% sooner). */
  readonly delayCutPermille: number;
}

/** Armour plating: extra hull, a flat share of hull damage stopped, and resistance by damage type. */
export interface ArmourEffect {
  readonly hull: number;
  readonly armourPermille: number;
  readonly resist: TypeTable;
}

export interface ModuleDef {
  readonly id: string;
  readonly name: string;
  readonly slotType: SlotType;
  readonly power: number;
  readonly price: number;
  /** Size rating: S fits every hull, M medium and larger hulls, L heavy and capital hulls. */
  readonly size: ModuleSize;
  /** At most one of these on a ship (adaptive plating, a phase screen). */
  readonly unique: boolean;
  /** Manufacturer edition (v1.1 §6): standard, efficient, heavy-duty or precision. */
  readonly edition: EditionId;
  /** The standard module this edition is made from (itself for a standard one). */
  readonly family: string;
  /** Snap-on kit sprite drawn at the slot's anchor when fitted (art/recipes/kits), or null when it is internal. */
  readonly kit: string | null;
  readonly effects: {
    readonly miningRateMilli?: number | undefined;
    readonly cargo?: number | undefined;
    readonly speedPercent?: number | undefined;
    readonly scanRange?: number | undefined;
    readonly weapon?: WeaponDef | undefined;
    /** Boarding strength a pod adds. */
    readonly boarding?: number | undefined;
    /** Heat a mining tool adds per second while it cuts. */
    readonly heatPerSecond?: number | undefined;
    readonly shield?: ShieldEffect | undefined;
    readonly armour?: ArmourEffect | undefined;
    /** Adaptive plating: resistance that builds toward the damage type being taken, up to `maxPermille`. */
    readonly adaptive?: { readonly maxPermille: number; readonly perSecondPermille: number } | undefined;
    /** Point defence: shoots down one hostile missile within `range` every `everyTicks`. */
    readonly pointDefence?: { readonly range: number; readonly everyTicks: number } | undefined;
    /** A thermal sink: extra cooling in heat points per second, in use and idle. */
    readonly cooling?: number | undefined;
    /** Phase screen (an active module): incoming fire misses for `seconds`, then it recharges. */
    readonly phase?: { readonly seconds: number; readonly cooldownSeconds: number; readonly heat: number } | undefined;
    /** A sigil (M7-SIGILS-01, content/sigils.json): a spell on a spell button, or an aura that is always on. Sigil sockets only. */
    readonly sigil?: SigilDef | undefined;
    /** Adds to the hull's power budget (M8-ENDGAME E1a: the legacy core), 1 to 40. */
    readonly powerBonus?: number | undefined;
  };
  readonly description: string;
}

/**
 * Sigils (M7-SIGILS-01; owner 2026-12-07; docs/design/magitech/runes-and-spells.md): tuned stones in a ship's internal
 * sockets. A spell sigil gives a spell on one of the HUD's spell buttons, paid for with a slice of the shield; an aura
 * sigil is always on while socketed and adds a little heat. Each is a module of slot type `sigil` (content/sigils.json).
 */
export type SigilDef = SpellSigilDef | AuraSigilDef;

export interface SpellSigilDef {
  readonly kind: 'spell';
  /** The HUD icon name (art/recipes/icons `icon.hud.<icon>.24`, `sigil-*`). */
  readonly icon: string;
  /** What a cast takes from the shield, permille of the ship's full shield; never more than the shield holds. */
  readonly shieldCostPermille: number;
  readonly cooldownSeconds: number;
  /** A cast holds the shield's recharge this long. */
  readonly holdSeconds: number;
  readonly spell: SpellDef;
}

export interface AuraSigilDef {
  readonly kind: 'aura';
  readonly icon: string;
  /** Heat it adds every second while socketed (out of a dock). */
  readonly heatPerSecond: number;
  readonly aura: AuraDef;
}

export type SpellDef = ArcChainDef | SunseedDef | FoldDef;

/** Arc chain: ion damage to the locked target (or the nearest hostile in front), then on to more hostiles or missiles nearby, weaker each jump. */
export interface ArcChainDef {
  readonly kind: 'arc-chain';
  /** The first strike's damage (points) and each jump's share of the last, permille. */
  readonly damage: number;
  readonly jumpPermille: number;
  /** Further strikes after the first. */
  readonly jumps: number;
  /** How far the first strike reaches, and the cone in front of the nose (whole width, degrees) it looks in without a lock. */
  readonly reach: number;
  readonly coneDegrees: number;
  /** How far a jump reaches from the last thing struck. */
  readonly jumpRange: number;
  /** The ion profile it strikes with (content/combat.json's types and the ion cannon's ratings). */
  readonly hullPermille: number;
  readonly shieldPermille: number;
  readonly disablePermille: number;
}

/** Sunseed: thrown along the nose, it grows, collapses after its fuse or on contact (pulling hostiles in), then bursts. */
export interface SunseedDef {
  readonly kind: 'sunseed';
  /** Speed along the nose (units a second, on top of the ship's own) and the fuse before it collapses. */
  readonly speed: number;
  readonly fuseSeconds: number;
  /** It collapses early on touching a hostile within this many units of its hull. */
  readonly contactRange: number;
  /** The collapse: this long, pulling hostiles within `pullRadius` toward it at `pullSpeed` units a second. */
  readonly collapseSeconds: number;
  readonly pullRadius: number;
  readonly pullSpeed: number;
  /** The burst: explosive damage (points) to every hostile, and every hostile missile, within `burstRadius`. */
  readonly burstRadius: number;
  readonly damage: number;
  /** Its explosive profile against hull, shield and engines (as a missile's ratings). */
  readonly hullPermille: number;
  readonly shieldPermille: number;
  readonly disablePermille: number;
}

/** Fold: a short jump the way the stick points (forward if it is centred), keeping the nose; shots miss for a moment. */
export interface FoldDef {
  readonly kind: 'fold';
  /** How far: `lengths` ship lengths (two collision radii each), never under `minDistance` units. */
  readonly lengths: number;
  readonly minDistance: number;
  /** Fire at the ship misses for this long after the jump. */
  readonly immuneSeconds: number;
}

export type AuraDef = RippleWardAuraDef;

/** Ripple ward: every hit on the shield makes the next hit within `windowSeconds` `reducePermille` lighter. */
export interface RippleWardAuraDef {
  readonly kind: 'ripple-ward';
  readonly windowSeconds: number;
  readonly reducePermille: number;
}

/** Sigil rules (content/sigils.json): sockets by hull class, and how many spell sigils a ship may carry (one per spell button). */
export interface SigilRulesDef {
  readonly sockets: Readonly<Record<HullClass, number>>;
  readonly spellButtons: number;
  /** Which stations sell which sigils (added to their Workshop's list). */
  readonly shops: readonly { readonly station: string; readonly sigils: readonly string[] }[];
  /**
   * Where sigils used to be sold (M7-SANCTUM-01): a line in that Workshop telling the player where they went (the
   * Freeport's brokers point to the Ninth). Text only, unvoiced.
   */
  readonly pointers: readonly { readonly station: string; readonly speaker: string; readonly line: string }[];
}

export interface HullDef {
  readonly id: string;
  readonly name: string;
  readonly sprite: string;
  readonly collisionRadius: number;
  readonly manufacturer: string;
  /** Catalogue grouping: everyday ships, heavy industry, pirate hulls, warships. */
  readonly role: HullRole;
  /** Size class (masterplan §07.2): S 24–48 px long, M 48–72, H 72–112, C (capital) 112–192. */
  readonly class: HullClass;
  /** Bought in a hangar, or obtained another way (shown locked, with how). */
  readonly acquisition: { readonly kind: 'shop' } | { readonly kind: 'story' | 'capture'; readonly how: string };
  readonly price: number;
  readonly description: string;
  /** Composite sprites shown when a given module is fitted (e.g. the Kestrel's cargo rack). */
  readonly spriteByModule: Readonly<Record<string, string>>;
  /** speed: top speed in world units per second. */
  readonly base: { readonly cargo: number; readonly power: number; readonly hull: number; readonly shield: number; readonly speed: number };
  /**
   * Weapon slots carry their hardpoint's mount (content/combat.json `mounts`): where its gun can fire; and where the
   * hardpoint sits on the hull (`at`, world units from the hull's pivot with the ship facing north, x right, y down:
   * the art's slot anchor, kept equal to it by tests/unit/hardpoints.test.ts). Missiles leave from there (M6-FIX-02).
   */
  readonly slots: readonly HullSlotDef[];
  /**
   * Side thrusters (M6-COMBAT-04; owner: "some ships could come with ... a side boost, but not all"): STRAFE kicks the
   * ship `kick` units a second across its nose without turning it, then waits `cooldownSeconds`. Null = none.
   */
  readonly strafe: StrafeDef | null;
  /**
   * Extra spots (M6-HARDPOINTS-01, the owner's Hardpoint Grid "extra" marks): hardpoints a station shipyard opens for a
   * yard fee (M6-HARDPOINTS-02, src/domain/extra-spots.ts). Each ship keeps a record of the spots opened on it; an
   * opened spot is an ordinary weapon slot (`withOpenedSpots`, src/domain/arcs.ts).
   */
  readonly extraMounts: readonly ExtraMountDef[];
  /**
   * How the hull turns (M7-FLIGHT-TURN; owner 2026-12-11: about "the center of mass, near the center of the ship"): its
   * length and the point it turns about, measured from the art by tools/art/hull-turning.ts into content/hull-turning.json.
   */
  readonly turning: HullTurningDef;
  /**
   * Rock jaws (M7-WORLDBREAKER-02, src/domain/cradle.ts; docs/design/worldbreaker-rock-capture-2026-12.md): a hull with a
   * grip can take a whole, never-cut rock up to `largest` in its jaws and carry it. Null = none (every hull but the
   * Worldbreaker today; a smaller grip, a tug's or a sifter's, would set a smaller `largest`).
   */
  readonly grip: GripDef | null;
  /**
   * The hull's own rule (M7-ROSTER-02-BELL; owner 2026-12-11: "at most one own rule per ship", each tested and shown in
   * the Workshop): one small rule its job needs, read by the domain code it changes. Null = none (every hull but the
   * Bell today).
   */
  readonly ownRule: HullOwnRule | null;
}

/**
 * A hull's own rule (see `HullDef.ownRule`). One kind today:
 * - `quick-deep-scan` (the Quor Bell, a resonance scanner): a deep scan of a rock, wreck, ruin or creature takes
 *   `scanPermille` of the usual time (src/domain/scanner.ts `deepScanTicks`). A boss's resonant nodule keeps its own
 *   timing (it rings on its creature's chime, not the scanner's).
 */
export type HullOwnRule = { readonly kind: 'quick-deep-scan'; readonly scanPermille: number };

/** A rock size class by its state name: small (a meteoroid), medium (a rock), large (a boulder). */
export type RockKind = 'small' | 'medium' | 'large';

/** How a held rock of one size weighs on the flight: top speed and acceleration, and the top turn rate (permille). */
export interface GripCarryDef {
  readonly speedPermille: number;
  readonly turnPermille: number;
}

/** A hull's rock jaws (see `HullDef.grip`). Draft numbers for a balance run. */
export interface GripDef {
  /** The largest rock the jaws close on. */
  readonly largest: RockKind;
  /** How far the rock's surface may be from the jaws (the hull's collision edge), world units. */
  readonly reach: number;
  /** The ship must be moving at most this fast to grab (units/s). */
  readonly grabSpeed: number;
  /** Half-angle of the cone ahead of the nose, degrees: where a rock must lie to be grabbed, and the hits a held rock takes. */
  readonly aheadDegrees: number;
  /** The clamps' steady heat draw while a rock is held, heat points a second. */
  readonly heatPerSecond: number;
  /** Damage points of a hit from ahead that knock one unit off the held rock (at least one a hit). */
  readonly damagePerUnit: number;
  /** A held rock splits and is lost once this share of its captured units has been knocked off (permille). */
  readonly breakPermille: number;
  /** What a held rock of each size does to the flight. */
  readonly carry: Readonly<Record<RockKind, GripCarryDef>>;
}

/** A sealed core: the goods a cored rock of this system holds (M7-WORLDBREAKER-02, src/domain/cradle.ts). */
export interface RockCoreDef {
  readonly resource: string;
  readonly min: number;
  readonly max: number;
}

/** A hull's length nose to tail and its turn pivot, in pixels (world units) behind the ship's centre (src/domain/flight.ts). */
export interface HullTurningDef {
  readonly lengthPx: number;
  readonly pivotAftPx: number;
}

/**
 * An extra hardpoint (see `HullDef.extraMounts`): not a slot until a shipyard opens it on a ship (M6-HARDPOINTS-02,
 * owner 2026-12-05: "We should be able to upgrade it", for a fee). Then it is an ordinary weapon slot with this id,
 * mount, position and arcs (`withOpenedSpots`, src/domain/arcs.ts), which also takes the modules the yard rules list
 * (`ExtraSpotRulesDef.alsoTakes`).
 */
export interface ExtraMountDef {
  readonly id: string;
  readonly mount: HullMountKind;
  readonly at: readonly [number, number];
  /** The largest module size the hull's class takes (content/combat.json `sizes`), as for its own weapon slots. */
  readonly size: ModuleSize;
  /**
   * How its gun kit docks on the hull (M6-HARDPOINTS-04, owner 2026-12-05: "imagining these parts magnetically docking
   * with parts of the ship"), placed by tools/art/hardpoint-plan.ts: `port`/`starboard`, a base flush beside a side face
   * of the hull, `fore`, a base flush on a forward face, `top`, a turret on its ring. `at` is then the barrel's hinge on
   * the base's hull-side corner (a turret's swivel). `hand`: `right` mirrors the kit (the starboard partner of a mirrored
   * pair), `centre` draws the even-width kit centred on an integer mirror axis. Render only: no rule reads it.
   */
  readonly seat?: KitSeatDef | undefined;
  /** Bearings it clears the hull and where a gun there could fire (content/hull-arcs.json), as for a weapon slot. */
  readonly clear?: readonly ArcDef[] | undefined;
  readonly arcs?: readonly ArcDef[] | undefined;
}

export interface StrafeDef {
  readonly kick: number;
  readonly cooldownSeconds: number;
}

/** One slot of a hull. */
export interface HullSlotDef {
  readonly id: string;
  readonly type: SlotType;
  readonly mount?: HullMountKind | undefined;
  /**
   * Where the slot's hardpoint sits (world units from the pivot, ship facing north, x right, y down): a gun's mount, or
   * a mining slot's emitter (M6-HARDPOINTS-01: each fitted mining module cuts from its own emitter).
   */
  readonly at?: readonly [number, number] | undefined;
  /**
   * How its gun kit docks on the hull (M6-HARDPOINTS-04, owner 2026-12-05: "imagining these parts magnetically docking
   * with parts of the ship"), placed by tools/art/hardpoint-plan.ts: `port`/`starboard`, a base flush beside a side face
   * of the hull, `fore`, a base flush on a forward face, `top`, a turret on its ring. `at` is then the barrel's hinge on
   * the base's hull-side corner (a turret's swivel). `hand`: `right` mirrors the kit (the starboard partner of a mirrored
   * pair), `centre` draws the even-width kit centred on an integer mirror axis. Render only: no rule reads it.
   */
  readonly seat?: KitSeatDef | undefined;
  /**
   * Weapon slots (M6-COMBAT-05): the bearings its line of fire clears the hull (content/hull-arcs.json, cast from the
   * art by tools/art/hull-arcs.ts) and where its gun can fire: that clearance inside its mount kind's cap
   * (content/combat.json `mounts`). Absent for content loaded without hull arcs: the cap alone. Mining slots
   * (M6-HARDPOINTS-01): the bearings its emitter's beam clears the hull, which are also where it can cut (`arcs`).
   */
  readonly clear?: readonly ArcDef[] | undefined;
  readonly arcs?: readonly ArcDef[] | undefined;
  /**
   * An opened extra spot (M6-HARDPOINTS-02): module families it takes besides its own `type`'s (point defence on any
   * spot, a mining laser on a fixed spot near the nose; content/shipyard.json `extraSpots.alsoTakes`). Absent on a
   * hull's own slots.
   */
  readonly alsoTakes?: readonly string[] | undefined;
}

/**
 * What a station entry is (M7-SANCTUM-01). `station`: a port with a market, workshop, hangar and repairs. `sanctum`: a
 * sigil sanctum (docs/design/magitech/sanctums/README.md), a bubbled rock with an old wizard's house that its keeper
 * tunes sigils against: docking, Buy & fit and Install only on sigil sockets, no market, hangar, jobs or repairs, and it
 * is never where towed or captured ships are parked.
 */
export type StationKind = 'station' | 'sanctum';

/** A sanctum's keeper and words (player-facing, through the narrative pass; text only, unvoiced). */
export interface SanctumDef {
  readonly keeper: string;
  /** What the keeper is, shown beside the name ("Quor tuner"). */
  readonly role: string;
  readonly species: string;
  /** Said once each time you come into dock range. */
  readonly hail: string;
  /** Said at the bench (the Keeper tab). */
  readonly bench: string;
  /** About the place (the Keeper tab). */
  readonly about: string;
}

export interface StationDef {
  readonly id: string;
  readonly name: string;
  readonly kind: StationKind;
  /** The keeper and words of a sanctum; null on an ordinary station. */
  readonly sanctum: SanctumDef | null;
  readonly x: number;
  readonly y: number;
  /** The station as drawn: its sprite at `scale` (M6-WORLD-02, stations larger). */
  readonly collisionRadius: number;
  readonly sprite: string;
  readonly dockRadius: number;
  /** Drawn at this whole multiple of its sprite (1-3); the collision radius is already the drawn size. */
  readonly scale: number;
  readonly market: Readonly<Record<string, { readonly target: number; readonly stock: number }>>;
  readonly moduleShop: readonly string[];
  /** Credits per hull point repaired. */
  readonly repairPricePerHull: number;
  /** Hulls for sale in the station's hangar. */
  readonly hangar: readonly string[];
  /** Share of a hull's price the broker pays for a ship you sell, in percent. */
  readonly brokerPercent: number;
  /** Who runs the station: contract reputation goes to this faction. */
  readonly faction: string;
  /** The station's contract board, if it has one. */
  readonly contracts: { readonly size: number; readonly templates: readonly string[] } | null;
  /** The owners' own language: fluency unlocks favour clauses on their jobs, and they hail you in it. */
  readonly language: string | null;
  readonly hail: string | null;
  /** A phrasebook sold here (masterplan: trade manuals). */
  readonly phrasebook: { readonly name: string; readonly language: string; readonly phrases: readonly string[]; readonly price: number } | null;
  /** Phrases taught after the 1st, 2nd, ... completed job here. */
  readonly contractLessons: readonly (Lesson & { readonly after: number })[];
  /** A fee on every market trade here (masterplan: Freeport "brokerage fees"); see src/domain/trade.ts. */
  readonly brokerage: BrokerageDef;
  /** Goods, modules and hulls this station sells only to permit holders or trusted customers (masterplan: "restricted corporate markets"); null = no list. */
  readonly restricted: RestrictedListDef | null;
  /**
   * More of the station's hull than its main circle (M7-STATION-PILOT): circles as offsets from its centre. Ships
   * collide with them like the main circle, and the docking autopilot routes round them. Empty for a station whose
   * main circle is its whole hull.
   */
  readonly hull: readonly StationCircleDef[];
  /**
   * The station's berths (M7-STATION-PILOT, docs/design/stations/README.md): named entrances and moorings sized by hull
   * class, where the docking sequence ends. Empty: the station takes ships at its apron, on the side they come from.
   */
  readonly berths: readonly BerthDef[];
  /**
   * The clearing the sector's rock field was laid out round when this station was first placed (src/domain/new-game.ts):
   * its place then and its 1x footprint. Null: where it is now, `collisionRadius / scale`, as every field was laid out.
   * A station rebuilt bigger or moved after its field (M7-STATION-PILOT: Dock Nine) keeps the old clearing, so no other
   * rock moves (saves store rock fields as changes from this layout); the generated rocks in its new dock reach are
   * lifted out instead, so its hull, berths and approaches are clear.
   */
  readonly fieldLayout: StationCircleDef | null;
}

/** A circle of a station's hull, as an offset from the station's centre. */
export interface StationCircleDef {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/**
 * Where a berth takes a ship (M7-STATION-PILOT): `hangar` an internal hangar mouth (small and medium ships fly in),
 * `bay` an open bay or an external arm (heavies moor alongside), `clamp` an external clamp berth (capitals moor
 * alongside; nothing that big flies inside), `lane` a berth inside a lane the ship flies through (M7-STATION-01:
 * Crossing Customs' inspection lane): in by the mouth, nose first, and out forward by its `exit`, not back.
 */
export type BerthKind = 'hangar' | 'bay' | 'clamp' | 'lane';

/**
 * One berth of a station (M7-STATION-PILOT). Offsets are from the station's centre, in world units. A ship docks by
 * lining up at the mouth (`mouthX`, `mouthY`, outside the hull) facing `heading`, then moving in to the berth point
 * (`x`, `y`, where its centre rests) and being locked in. It undocks the same way out.
 */
export interface BerthDef {
  readonly id: string;
  /** Its name on the DOCK prompt ("Bay One"). */
  readonly name: string;
  readonly kind: BerthKind;
  /** The hull classes it takes. */
  readonly classes: readonly HullClass[];
  readonly x: number;
  readonly y: number;
  /** The ship's heading at rest in the berth (radians, 0 = north, clockwise). */
  readonly heading: number;
  readonly mouthX: number;
  readonly mouthY: number;
  /** Flying in by hand: inside this distance of the mouth, aligned and slow, the berth takes the ship. */
  readonly captureRadius: number;
  /**
   * A berth that takes a held rock whole (M7-STATION-02: the Foundry's Hopper): given only to a ship holding a rock in
   * its jaws (src/domain/cradle.ts), and to that ship first. Every other ship is given the station's other berths.
   */
  readonly takesRock: boolean;
  /**
   * A line the station says when a ship starts docking here, once a visit (M7-STATION-02): `text` in the message log,
   * `short` on the HUD's toast (src/application/hud-views.ts TOAST_MAX). Null: it says nothing.
   */
  readonly hail: { readonly text: string; readonly short: string } | null;
  /**
   * Where a ship leaving it comes out (M7-STATION-01), or null: back out of the mouth. A `lane` berth has one, past
   * the lane's far end, and the ship leaves forward through it, nose first.
   */
  readonly exit: { readonly x: number; readonly y: number } | null;
}

/**
 * A station's restricted list (src/domain/trade.ts `restrictedBlocker`): buying a listed item needs the
 * permit flag or standing with the owners of at least `minStanding`, and is closed to anyone the owners
 * hold restricted or hostile. Selling to the station is never restricted.
 */
export interface RestrictedListDef {
  readonly goods: readonly string[];
  readonly modules: readonly string[];
  readonly hulls: readonly string[];
  readonly permit: string;
  readonly minStanding: number;
  readonly lockedText: string;
}

/**
 * A station's trade fee, in permille of each sale's or purchase's total. A
 * registration, permit or membership is a flag: the lowest rate whose flag is
 * set applies. Standing with the owners scales it (masterplan: "cost of
 * opposition: higher brokerage fees").
 */
export interface BrokerageDef {
  readonly permille: number;
  readonly reductions: readonly { readonly flag: string; readonly permille: number; readonly label: string }[];
}

export type Range = readonly [number, number];

/** Fleet automation tuning (masterplan v1.0 §7). */
export interface FleetDef {
  readonly commandPointsByChapter: readonly number[];
  readonly commandCost: Readonly<Record<HullClass, number>>;
  readonly captainFee: Readonly<Record<HullClass, number>>;
  readonly travelSeconds: { readonly sameSector: number; readonly perGate: number };
  readonly unloadSeconds: number;
  /** Hull wear per trip where raiders operate, permille of max hull. */
  readonly raidWearPermille: number;
  /** A captain brings the ship home below this share of max hull, permille. */
  readonly returnBelowPermille: number;
}

/** A political or economic affiliation (masterplan Part II §5). Minor ones are local crews, not one of the ten. */
export interface FactionDef {
  readonly id: string;
  readonly name: string;
  readonly agenda: string;
  readonly benefit: string;
  readonly conflict: string;
  readonly minor: boolean;
}

/** A repeatable contract pattern (masterplan v1.0 "Repeatable contract system"). Briefs use {resource} {units} {station} {sector} {landmark} {count}. */
/** `requires` (M8-ENGINE): a flag the template is offered only while it is set; null = always. */
/** `volume` (M8-ENDGAME E1a): `high` marks a bulk job (the Commerce goal's `bulk` part); `normal` by default. */
export type ContractVolume = 'normal' | 'high';
export type ContractTemplateDef =
  | { readonly id: string; readonly kind: 'deliver'; readonly name: string; readonly brief: string; readonly resources: readonly string[]; readonly units: Range; readonly payPermille: Range; readonly reputation: number; readonly requires: string | null; readonly volume: ContractVolume }
  /** `targets`: the factions whose ships count (none listed: any ship not the issuer's own). */
  | { readonly id: string; readonly kind: 'bounty'; readonly name: string; readonly brief: string; readonly count: Range; readonly payPerTarget: Range; readonly reputation: number; readonly targets: readonly string[]; readonly requires: string | null; readonly volume: ContractVolume }
  | { readonly id: string; readonly kind: 'survey'; readonly name: string; readonly brief: string; readonly pay: Range; readonly reputation: number; readonly requires: string | null; readonly volume: ContractVolume };

export interface ContactDef {
  readonly id: string;
  readonly name: string;
  readonly sprite: string;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly collisionRadius: number;
  readonly talkRadius: number;
  readonly dialogue: string;
  /** Only present in the world once this flag is set (a character who arrives with a mission); null = always there. */
  readonly appearsWith: string | null;
  /** Gone from the world once this flag is set (a character who moves on); null = stays. */
  readonly leavesWith: string | null;
  /** Who is aboard (content/species.json): always people, never a creature. */
  readonly species: readonly string[];
}

export interface BuildingDef {
  readonly id: string;
  readonly name: string;
  readonly sprite: string;
  readonly cost: { readonly credits: number; readonly materials: Readonly<Record<string, number>> };
  /** Positive supplies power, negative draws it while working. */
  readonly power: number;
  readonly storage: number;
  readonly machine: string | null;
  /** How many drones this building can house. */
  readonly drones: number;
  readonly description: string;
  /** A licence the building needs (a flag), and the sentence the player sees until it is held; null = anyone may build it. */
  readonly requires: Lock | null;
  /**
   * A fuel burner (fusion reactor): its power comes only while fuel from colony storage burns, `units` at a
   * time, each load lasting `seconds` of active time; it burns only while something at the colony asks for
   * power. Closed-game time (offline credit) neither burns nor powers it unless `offline` is true.
   */
  readonly fuel: { readonly resource: string; readonly units: number; readonly seconds: number; readonly offline: boolean } | null;
  /** A colony gun: while powered it fires at a hostile within `range` of its socket (never one disabled or being boarded). */
  readonly turret: { readonly dps: number; readonly range: number; readonly hullPermille: number; readonly shieldPermille: number } | null;
  /** A shield projector: while powered, ships within `radius` of its socket take `reductionPermille` less damage from raiders. */
  readonly shield: { readonly radius: number; readonly reductionPermille: number } | null;
  /**
   * A trade dock: its own shuttle runs one standing order (sell or buy one good at a station in the colony's
   * system) while powered: `cargo` units a trip, `loadSeconds` at home, then the flight each way
   * (`sameSector` seconds inside the colony's sector, `perGate` seconds per gate crossed).
   */
  readonly trade: { readonly cargo: number; readonly loadSeconds: number; readonly sameSector: number; readonly perGate: number } | null;
  /**
   * A shipyard (masterplan v1.0 §7 "hull manufacture and restoration"; §8 manufacturing): one assembly line that
   * works its queue in order (at most `queue` jobs, the first in progress) while powered, like any machine. Build
   * plans and restoration rules are in content/shipyard.json; a finished hull is parked in the hangar of the
   * station that serves the colony (src/domain/shipyard.ts).
   */
  readonly shipyard: { readonly queue: number } | null;
  /** Command points this building adds to the fleet's cap while it stands (M8-ENGINE; the command center). 0 = none. */
  readonly commandPoints: number;
  /** While one stands, lane jumps cost no fuel cell (M8-ENGINE; the gate relay). */
  readonly travelPerk: boolean;
}

/** A content lock: a flag that opens something, and what to say until it is set. */
export interface Lock {
  readonly flag: string;
  readonly lockedText: string;
}

export interface DroneDef {
  readonly id: string;
  readonly name: string;
  readonly role: 'miner' | 'hauler';
  readonly sprite: string;
  readonly price: number;
  /** World units per second. */
  readonly speed: number;
  readonly cargo: number;
  readonly miningRateMilli: number;
  readonly description: string;
}

export interface RecipeDef {
  readonly id: string;
  readonly name: string;
  readonly machine: string;
  readonly seconds: number;
  readonly inputs: Readonly<Record<string, number>>;
  readonly outputs: Readonly<Record<string, number>>;
  /** A licence the recipe needs (a flag); null = any machine of its kind may run it. */
  readonly requires: Lock | null;
}

export interface ClaimSiteDef {
  readonly id: string;
  readonly name: string;
  readonly claimedName: string;
  readonly sprite: string;
  readonly x: number;
  readonly y: number;
  readonly collisionRadius: number;
  readonly manageRadius: number;
  readonly baseStorage: number;
  /** Buildings the claim kit provides free, by definition id. */
  readonly starterGrants: Readonly<Record<string, number>>;
  /** Socket positions relative to the site centre. */
  readonly sockets: readonly { readonly x: number; readonly y: number }[];
  /** A flag the claim needs (a deed), and what to say until it is set; null = anyone may claim. */
  readonly requires: { readonly flag: string; readonly lockedText: string } | null;
}

export interface EnemyDef {
  readonly id: string;
  readonly name: string;
  readonly faction: string;
  readonly sprite: string;
  readonly hull: number;
  readonly shield: number;
  readonly speed: number;
  readonly collisionRadius: number;
  readonly weapon: WeaponDef;
  /**
   * Where its guns sit (M6-COMBAT-01). Its `turnDegreesPerSecond` turns a hostile that does not fly a hull (a creature,
   * a construct); a hostile flying a hull turns at that hull's rate, as the player's ship would (M7-AI-FLIGHT).
   */
  readonly mount: EnemyMountDef;
  /**
   * Side thrusters of its own (M7-AI-FLIGHT, src/domain/hostile-flight.ts): a hostile may strafe only with these or with
   * its hull's (`HullDef.strafe`); null = its hull's, and a hostile whose hull has none cannot strafe.
   */
  readonly strafe: StrafeDef | null;
  /**
   * Where its guns can fire (M6-COMBAT-05): its mount kind's cap, inside the bearings its hull's gun hardpoints clear
   * (the hull whose art it flies, content/hull-arcs.json); the cap alone for a creature or a construct.
   */
  readonly arcs: readonly ArcDef[];
  readonly bounty: number;
  /** The hull a successful boarding adds to your hangar. */
  readonly captureHull: string | null;
  /** Crew security rating used in the boarding contest. */
  readonly security: number;
  readonly fleeBelowPercent: number;
  readonly fleeSpeedPercent: number;
  readonly description: string;
  /** Terms its crew accept to abandon ship once beaten (masterplan 3.2 "broker a surrender"); null = they never do. */
  readonly surrender: { readonly credits: number } | null;
  /** A named boss with telegraphed phases (masterplan §9 boss roster); null = an ordinary raider. */
  readonly boss: BossDef | null;
  /** A security patrol that checks papers before it shoots (masterplan §9 "Helix security"; v1.0 "checkpoints"); null = it attacks on sight. */
  readonly patrol: PatrolDef | null;
  /** Its armour and resistances (capped by content/combat.json), and any point defence. */
  readonly defence: EnemyDefenceDef;
  /** Snap-on kits drawn on its hull art (shield emitters, armour plates, missile pods): presentation only. */
  readonly kits: readonly { readonly anchor: string; readonly kit: string }[];
  /**
   * A creature, not a crewed ship (masterplan §9 "creatures respond to emissions"; the Comet Maw): it cannot be
   * boarded, takes no terms, carries no faction standing (killing one changes nobody's opinion of you) and
   * `captureHull` is unused.
   */
  readonly creature: boolean;
  /**
   * What it is (content/species.json): a creature names its non-sentient species, a crewed ship may name its
   * crew's people; null = not recorded (a crewed ship).
   */
  readonly species: string | null;
  /**
   * A lure that turns it away without a fight (masterplan 5.2 "Comet Maw optional fight or decoy"): release
   * `units` of `resource` from the hold within `range` of it (engaged) or of its post (armed) and it follows the
   * scent off and the encounter ends `decoyed`. Null = it cannot be decoyed.
   */
  readonly lure: { readonly resource: string; readonly units: number; readonly range: number; readonly text: string } | null;
  /**
   * An ancient machine, not a crewed ship (masterplan §9 "Rogue Meridian"; the Silent Vault's sentries, the
   * Glassmother's beacons): no crew to board or bargain with, no standing (nobody's ship), `captureHull` unused.
   * Meridian cores do not reboot: once its disable meter fills (ion fire, "EMP exposure") a construct in a vault
   * or an arena is down for good.
   */
  readonly construct: boolean;
  /**
   * What it leaves on a kill (chitin, biomass: masterplan "biomass/chitin mostly salvage"): scooped into the hold as
   * far as there is room, the rest paid at its reference price, so a full hold never loses the value. Empty = nothing.
   */
  readonly spoils: Readonly<Record<string, number>>;
  /** Wild behaviour (src/domain/fauna.ts): Nacre fauna live at nests and are not raiders. Null = it fights like a ship. */
  readonly wildlife: WildlifeDef | null;
  /** Armoured limbs to break before its core (src/domain/parts.ts; the Glassmother). Null = one body. */
  readonly parts: PartsDef | null;
  /** A nonlethal way to end the fight (src/domain/parts.ts; masterplan 6.2 "scan resonant nodules and disable nearby Meridian beacons to pacify it"). */
  readonly pacify: PacifyDef | null;
}

/**
 * How a wild creature behaves (masterplan §9 "Nacre fauna: heat attraction, projectiles, protective shells";
 * "creatures respond to emissions"). Every creature lives at a nest (content/fauna.json) and never pursues past its
 * `leash` from it; it attacks only while something sets it off, and calms `calmSeconds` after the last hit:
 * - `docile`: harmless until you shoot it;
 * - `territorial`: defends its nest while you are within `guard` of the nest's centre;
 * - `swarm`: drawn to a hot ship (`heat`: your heat at least `atHeat` of 100 within `range` of it).
 */
export interface WildlifeDef {
  readonly temper: 'docile' | 'territorial' | 'swarm';
  readonly heat: { readonly atHeat: number; readonly range: number } | null;
  readonly guard: number;
  readonly leash: number;
  readonly calmSeconds: number;
  /**
   * A protective shell (the armoured crawler): hits on its front arc (`frontDegrees` wide, centred on its heading)
   * crack the shell by each weapon's hull rating scaled by `typePermille` (kinetic and explosive crack it best) and
   * only `passPermille` reaches the body; hits from outside the arc (you got round it: it turns only
   * `turnDegreesPerSecond`) strike the body as usual. A cracked shell is open for `downSeconds`.
   */
  readonly shell: { readonly strength: number; readonly downSeconds: number; readonly passPermille: number; readonly frontDegrees: number; readonly turnDegreesPerSecond: number; readonly typePermille: TypeTable } | null;
  /** Its missiles are spore bursts: a hit burns `dps` a second for `seconds` (shields first) and fouls the scanner for `sensorSeconds`. */
  readonly spores: { readonly dps: number; readonly seconds: number; readonly sensorSeconds: number } | null;
  /** Farwatch standing for killing one (0 or less: a grazer shot for its chitin; never like piracy). */
  readonly cullStanding: number;
}

/** Armoured limbs (the Glassmother): wing parts carried at offsets from the body (facing north), each with its own hull. */
export interface PartsDef {
  /** The enemy definition each limb is fought as (its hull, defences, sprite). */
  readonly enemy: string;
  readonly limbs: readonly { readonly id: string; readonly name: string; readonly x: number; readonly y: number }[];
  /** While any limb stands, this share of a hit on the core reaches it (the rest glances off). */
  readonly corePassPermille: number;
}

/**
 * The pacify route (masterplan 6.2): scan every resonant nodule on its body (deep scan, at offsets from its centre,
 * facing north) and knock out every Meridian beacon in its arena (structures at offsets from the encounter post,
 * fought as `beacon`); a nodule can be read only while the creature chimes (`resonanceSeconds` of it). Each standing beacon makes it `agitationPermille` more dangerous (an environmental mechanic
 * that helps the hunt too). Once all are done the encounter ends `pacified` and `reward` is recovered (hold first,
 * the rest at reference price).
 */
export interface PacifyDef {
  readonly nodules: readonly { readonly id: string; readonly name: string; readonly x: number; readonly y: number }[];
  readonly beacon: string;
  readonly beacons: readonly { readonly id: string; readonly name: string; readonly x: number; readonly y: number }[];
  readonly agitationPermille: number;
  /**
   * A nodule only rings while the creature chimes (its telegraph, the charge before each attack): a focused scan of one
   * advances only then, and needs this many seconds of ringing (masterplan 6.2 "three-stage telegraph pattern": the
   * calm route is read off the same telegraphs the hunt dodges).
   */
  readonly resonanceSeconds: number;
  readonly reward: Readonly<Record<string, number>>;
  readonly text: string;
}

/** One Farwatch catalogue entry (masterplan §12 explorer goal "Farwatch specimen catalog of six creature variants"; "first scan of a new specimen unlocks its compendium entry"). */
export interface CatalogueEntryDef {
  readonly id: string;
  /** The creature a focused scan catalogues. */
  readonly enemy: string;
  readonly name: string;
  /** Masterplan v1.1 §10 "Nacre introduces sentient species vs non-sentient creatures distinction". */
  readonly sentient: boolean;
  readonly summary: string;
  readonly heat: string;
  readonly defences: string;
  readonly habitat: string;
}

/** Where wild creatures live (content/fauna.json): they appear as you come within `wake` of it and regrow one at a time. */
export interface NestDef {
  readonly id: string;
  readonly name: string;
  readonly system: string;
  readonly sector: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly wake: number;
  readonly creatures: readonly { readonly enemy: string; readonly count: number }[];
  /** Active seconds for one lost creature to come back. */
  readonly regrowSeconds: number;
}

/**
 * The Falserocks (M6-FAUNA-MIMIC, src/domain/falserocks.ts): ambush grazers that grow an iron crust and lie still among
 * real rocks, from `fromMission` (the end of chapter 1) on. Lurkers are chosen large rocks of the `crust` resource,
 * mite beds are gravel scatters beside small rocks (both picked per sector from its layout, `sectors`), and the false
 * moon is one extra rock in one sector. Each kind wakes on its own triggers and settles back into a rock when calm.
 */
export interface FalserocksDef {
  /** Completed, this mission lets them wake (chapter 2 on); before it every one of them is only a rock. */
  readonly fromMission: string;
  /** The resource their crust is (the rock family they pass for). */
  readonly crust: string;
  readonly lurker: {
    readonly enemy: string;
    /** Hovering within this of its surface for `dwellSeconds` wakes it. */
    readonly dwellRange: number;
    readonly dwellSeconds: number;
    /** Seconds it holds still while its crust cracks open (the wake telegraph). */
    readonly unfurlSeconds: number;
    /** Share of the rock's yield its broken crust leaves (permille). */
    readonly crustPermille: number;
    /** First wake of this kind: PIP's transmission. */
    readonly transmission: string;
  };
  readonly mites: {
    readonly enemy: string;
    readonly count: number;
    /** Flying within this of a bed's centre wakes it. */
    readonly radius: number;
    readonly latchRange: number;
    readonly feedSeconds: number;
    /** Heat (points a second) each latched mite drinks. */
    readonly heatPerSecond: number;
    /** Speed and thrust each latched mite costs (permille), and the most they can cost together. */
    readonly slowPermille: number;
    readonly maxSlowPermille: number;
    readonly maxLatched: number;
    readonly unfurlSeconds: number;
    /** A woken bed is empty gravel-free space for this long. */
    readonly regrowSeconds: number;
    readonly transmission: string;
  };
  readonly moon: {
    readonly enemy: string;
    readonly sector: string;
    readonly x: number;
    readonly y: number;
    readonly radius: number;
    readonly yield: number;
    /** Separate mining starts on it that wake it. */
    readonly hits: number;
    readonly unfurlSeconds: number;
    readonly crustUnits: number;
    readonly transmission: string;
  } | null;
  /** Where they live, per sector: how many Lurkers and mite beds (0 = none; unlisted sectors have none). */
  readonly sectors: ReadonlyMap<string, { readonly lurkers: number; readonly beds: number }>;
}

export interface FaunaDef {
  readonly catalogue: ReadonlyMap<string, CatalogueEntryDef>;
  readonly nests: ReadonlyMap<string, NestDef>;
  /** Null when content/fauna.json has no `falserocks` (none of them exist). */
  readonly falserocks: FalserocksDef | null;
}

/**
 * An ancient vault navigated by ship (masterplan 6.3 "ship-based navigation (no walkable interior); route power among
 * three consoles, use scanner to reveal sequence, survive or disable sentries"). Armed by an effect. Its consoles must
 * be powered in `sequence` (fly within `reach` of one and route power to it); a deep scan of a console reveals its
 * place in the sequence. The wrong console surges: every console goes dark, every sentry reboots and the ship takes
 * `surgeDamage`; you can try again at once (never timed, never a lock). Sentries (constructs) hold their slots and fire
 * while you are within `radius`; once knocked out they stay down until a surge. With every console lit the seal opens.
 */
export interface VaultDef {
  readonly id: string;
  readonly name: string;
  readonly system: string;
  readonly sector: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  /** The seal: an obstacle until it opens. */
  readonly door: { readonly name: string; readonly x: number; readonly y: number; readonly radius: number };
  readonly consoles: readonly { readonly id: string; readonly name: string; readonly glyph: string; readonly x: number; readonly y: number }[];
  readonly sequence: readonly string[];
  readonly reach: number;
  readonly sentries: readonly { readonly enemy: string; readonly x: number; readonly y: number }[];
  readonly surgeDamage: number;
  readonly description: string;
  /** The sprites of the seal (shut and open) and of each console (M8-WORLD-RED; a Meridian vault's by default). */
  readonly look: { readonly seal: string; readonly sealOpen: string; readonly console: string };
  /**
   * When its sentries wake (M8-ENDGAME B1): 'enter', as the ship comes inside (every vault before), or 'surge', only
   * once a wrong console has surged; a pilot who wakes the consoles in order meets no sentry at all.
   */
  readonly wake: 'enter' | 'surge';
}

export interface EnemyDefenceDef {
  readonly armourPermille: number;
  readonly shieldResist: TypeTable;
  readonly hullResist: TypeTable;
  readonly pointDefence: { readonly range: number; readonly everyTicks: number } | null;
}

export type SubsystemId = 'engines' | 'weapons' | 'shields';
export const SUBSYSTEMS: readonly SubsystemId[] = ['engines', 'weapons', 'shields'];

/** How an edition changes its standard module, each in permille of the standard value (1000 = unchanged). */
export interface EditionRuleDef {
  readonly name: string;
  /** The one plain line a module card shows for the edition. */
  readonly line: string;
  /** The module's main effect: damage, shield capacity, armour. */
  readonly primaryPermille: number;
  readonly powerPermille: number;
  readonly heatPermille: number;
  /** Speed lost to a passive module's mass (armour). */
  readonly massPermille: number;
  /** The role-specific quality: weapon range and tracking, shield recharge, armour resistances. */
  readonly precisionPermille: number;
  /** Ticks between a gun's shots, permille of the standard's (below 1000 fires faster: speed that is earned). */
  readonly cadencePermille: number;
  readonly pricePermille: number;
}

/**
 * The combat rule tables (content/combat.json; masterplan §9 combat rules, §13.3): damage types, the resistance
 * caps, shield recharge, the heat budget, subsystem damage, hit rate by target size, module size by hull class
 * and the manufacturer editions.
 */
export interface CombatRulesDef {
  readonly damageTypes: readonly { readonly id: DamageType; readonly name: string; readonly short: string; readonly summary: string }[];
  readonly caps: { readonly typeResistPermille: number; readonly armourPermille: number; readonly mitigationPermille: number };
  readonly shields: { readonly rechargePermillePerSecond: number; readonly delaySeconds: number };
  readonly heat: {
    readonly max: number;
    readonly softAt: number;
    readonly softOutputPermille: number;
    readonly lockSeconds: number;
    readonly resumeBelow: number;
    /** Cooling in heat points per second by hull class: while guns or tools run, and idle. */
    readonly cooling: Readonly<Record<HullClass, { readonly active: number; readonly idle: number }>>;
  };
  readonly subsystems: { readonly everyHullPermille: number; readonly playerSeconds: number; readonly enemySeconds: number; readonly order: readonly SubsystemId[]; readonly enginesSpeedPermille: number; readonly enginesThrustPermille: number };
  readonly tracking: { readonly smallRadius: number; readonly largeRadius: number };
  /** Hit chance rules (M6-COMBAT-04, src/domain/accuracy.ts). */
  readonly accuracy: AccuracyRulesDef;
  readonly sizes: Readonly<Record<HullClass, readonly ModuleSize[]>>;
  readonly editions: Readonly<Record<Exclude<EditionId, 'standard'>, EditionRuleDef>>;
  /** Firing arcs by mount kind (M6-COMBAT-01): a gun fires only at a target inside one of its mount's arcs. */
  readonly mounts: Readonly<Record<MountKind, MountRuleDef>>;
  /** Shots in flight, reach and damage falloff (M7-COMBAT-PROJECTILES, src/domain/shots.ts). */
  readonly projectiles: ProjectileRulesDef;
}

/**
 * Projectiles (M7-COMBAT-PROJECTILES; owner, 2026-12-13: "projectiles should have longer more obvious framerates and not
 * fly to fast, thy should all travel far and lose damage the farther it is near the edges"). A gun's `range` is its
 * full-damage range; it may fire out to `reachPermille` of it (its reach), its damage falling in a straight line from
 * full at `range` to `falloffFloorPermille` at the reach. Every shot flies at its gun's `shotSpeed` (hostile guns
 * without one at `hostileSpeed`) and lands when it arrives; a miss flies on to the reach.
 */
export interface ProjectileRulesDef {
  readonly reachPermille: number;
  readonly falloffFloorPermille: number;
  readonly hostileSpeed: number;
}

/**
 * How a shot's hit chance is made (M6-COMBAT-04, docs/design/combat-misses-and-dodging.md): the gun's accuracy times
 * one minus the target's evasion. Evasion grows with the target's own speed across the line of fire (full at
 * `fullCrossing` units a second), with how small it is (`evSmallPermille` at the tracking rule's small radius,
 * `evLargePermille` at its large one), with range (x`rangeNearPermille` point-blank to x`rangeFarPermille` at the gun's
 * reach) and with slow tracking (x(2000 - tracking)/1000). The chance stays inside `floorPermille`..`ceilingPermille`.
 */
export interface AccuracyRulesDef {
  readonly evSmallPermille: number;
  readonly evLargePermille: number;
  readonly fullCrossing: number;
  readonly rangeNearPermille: number;
  readonly rangeFarPermille: number;
  readonly floorPermille: number;
  readonly ceilingPermille: number;
  /** The evasion hostiles show flying their attack circle, which your guns' hits make up for (src/domain/accuracy.ts `referencePermille`). */
  readonly playerReferencePermille: number;
}

/**
 * Where a gun sits and so where it can fire (M6-COMBAT-01, owner: "a gun on the right side can't shoot straight
 * through our ship; on top it can shoot around"): a fixed forward mount (narrow), a side mount (that side only), a
 * turret on top (wide, tracking). Enemies may also carry a broadside (both flanks, blind fore and aft) and creatures
 * an omni mount (a pulse or a bite has no gun to point).
 */
export type MountKind = 'fixed' | 'port' | 'starboard' | 'turret' | 'main' | 'broadside' | 'omni';
/**
 * The mounts a hull's weapon slot may have (a player ship's guns are single guns). `main` (M7-MAIN-GUNS; owner
 * 2026-12-09: "main guns should always be mounted on top so that they can shoot from every direction ... every ship
 * should have like a middle section that is for main gun or main guns"): a ring on the hull's spine in its middle
 * section, all round, for the pilot's own guns (placed from the art by tools/art/main-mounts.ts; one on a class S or M
 * hull, two on H and C).
 */
export type HullMountKind = 'fixed' | 'port' | 'starboard' | 'turret' | 'main';
/** How a gun kit docks on its hull (`HullSlotDef.seat`, M6-HARDPOINTS-04). */
export interface KitSeatDef {
  readonly on: 'port' | 'starboard' | 'fore' | 'top';
  readonly hand?: 'right' | 'centre' | undefined;
  /**
   * An edge seat's base plate (M6-HARDPOINTS-05): absent the long one, `short` on a face too short for it, `tip` a
   * centred fore seat on a needle nose. Render only.
   */
  readonly plate?: 'short' | 'tip' | undefined;
}
export const HULL_MOUNTS: readonly HullMountKind[] = ['fixed', 'port', 'starboard', 'turret', 'main'];
export const MOUNT_KINDS: readonly MountKind[] = ['fixed', 'port', 'starboard', 'turret', 'main', 'broadside', 'omni'];
/** Mounts whose kit sits on a ring on top of the hull (a turret's, or a main mount's). */
export const isTopMount = (m: MountKind | null | undefined): boolean => m === 'turret' || m === 'main';

/** One arc: its centre in degrees from the nose (clockwise, so starboard is +90) and its whole width in degrees. */
export interface ArcDef {
  readonly centre: number;
  readonly width: number;
}

export interface MountRuleDef {
  readonly name: string;
  /** The reach every gun on this mount always has (M6-COMBAT-01); the whole reach of hired escorts and creatures. */
  readonly arcs: readonly ArcDef[];
  /** The widest a gun on this mount may swivel where its hardpoint clears the hull (M6-COMBAT-05); absent = `arcs`. */
  readonly cap?: readonly ArcDef[] | undefined;
  /** The gun swivels to follow its target inside its arcs (drawn turning); a fixed gun only nudges its bolts. */
  readonly tracks: boolean;
}

/** A hostile's guns: their mount, and how fast it can turn its hull to bring them to bear. */
export interface EnemyMountDef {
  readonly kind: MountKind;
  readonly turnDegreesPerSecond: number;
}

/**
 * How a patrol treats you, by your standing with its faction: at or below
 * `engagesAtOrBelow` it attacks on sight like any raider; otherwise it closes,
 * hails (with a warning at or below `warnsAtOrBelow`) and moves on. Fire on a
 * patrol that was not engaging and it fights, and its faction marks you down
 * by `provokedReputation` (once per ship).
 */
export interface PatrolDef {
  readonly engagesAtOrBelow: number;
  readonly warnsAtOrBelow: number;
  readonly hail: string;
  readonly warning: string;
  readonly provokedReputation: number;
}

/**
 * A boss fight in phases (masterplan §9: 2–3 clear telegraphs, checkpoints between phases).
 * Each phase begins once the hull falls to its threshold, regroups for a moment (holding fire,
 * shields restored: the checkpoint), then fights with its own weapon, speed and rhythm.
 */
export interface BossDef {
  /** Shown on the target card, e.g. "Kade's flagship". */
  readonly title: string;
  readonly phases: readonly BossPhaseDef[];
}

export interface BossPhaseDef {
  readonly id: string;
  /** Phase name on the target card, e.g. "Ram run". */
  readonly name: string;
  /** Starts once hull is at or below this share of the maximum, in permille (the first phase: 1000). */
  readonly belowPermille: number;
  readonly weapon: WeaponDef;
  readonly speedPercent: number;
  /** Its rhythm in ticks (30 per second): a charge (the telegraph), a burst of fire, a reposition. */
  readonly rhythm: { readonly charge: number; readonly fire: number; readonly reposition: number };
  /** What the target card says while it charges: the telegraph, and what to do about it. */
  readonly telegraph: string;
  /** The flight HUD's flashing warning banner while it charges ("LUNGE · GET OFF ITS LINE"); null: the telegraph's opening words. */
  readonly banner: string | null;
  /** The breather at the start of the phase: no fire, shields back up. */
  readonly regroupSeconds: number;
  /** Ships it launches as the phase opens (and again when a fight resumes in this phase): wing escorts, topped up to `count`. */
  readonly escorts: { readonly enemy: string; readonly count: number } | null;
  /**
   * A shield wall (a subsystem to break, masterplan §9): while its generator runs, hits do not lower its shield and
   * only `passPermille` of their hull damage gets through; they fill the generator meter by each weapon's disable
   * rating instead (ion cannons best). At `strength` points the generator is knocked out for `downSeconds`:
   * shield gone, hull open, no recharge.
   */
  readonly shieldWall: { readonly strength: number; readonly downSeconds: number; readonly passPermille: number } | null;
  /**
   * A ram (a telegraphed charge): it turns to face you while it charges, then drives straight along that line for
   * its fire window at `speedPercent` of its speed; contact deals `damage` points once per run (shields first).
   */
  readonly ram: { readonly speedPercent: number; readonly damage: number } | null;
  /**
   * Ice plates (an environmental and subsystem mechanic, the Comet Maw): while the plates hold, hits do not lower
   * its shield and only `passPermille` of their hull damage gets through; the rest cracks the plates, by each
   * weapon's hull rating scaled by `typePermille` for its damage type (kinetic and explosive fire breaks ice best).
   * At `strength` points the plates shatter for `downSeconds` (hull open, no shield recharge) and `shed` units of a
   * resource are scooped into your hold as far as it has room (rare specimens). Inside a sweeping hazard band
   * (src/domain/bands.ts) a feeding creature regrows its plates at once. Shares the shield-wall meter fields.
   */
  readonly plates: {
    readonly strength: number;
    readonly downSeconds: number;
    readonly passPermille: number;
    readonly typePermille: TypeTable;
    readonly shed: { readonly resource: string; readonly units: number } | null;
    readonly feedsOnBands: boolean;
  } | null;
}

/** Roaming pirates in a sector: who, how soon after a claim, how often, and where it is safe. */
export interface ThreatDef {
  /** Pirate types that take turns, in order. */
  readonly enemies: readonly string[];
  readonly firstDelaySeconds: number;
  readonly intervalSeconds: number;
  /** Around each station: pirates neither spawn nor follow you in here. */
  readonly safeRadius: number;
  readonly spawnDistance: number;
}

export interface GateDef {
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly to: { readonly sector: string; readonly gate: string };
  /** Fuel cells a jump costs: 0 inside a system, 1 on a lane between systems (masterplan §3). */
  readonly fuel: number;
  /** A flag the jump needs (a chapter unlock), and what to say until it is set; null = always open. */
  readonly requires: { readonly flag: string; readonly lockedText: string } | null;
}

/** An area that damages ships inside it: heat vents burn shields, then hull. */
export interface HazardDef {
  readonly id: string;
  readonly name: string;
  readonly kind: 'heat';
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly damagePerSecond: number;
}

export interface LandmarkDef {
  readonly id: string;
  readonly name: string;
  readonly kind: 'wreck' | 'ruin';
  readonly sprite: string;
  readonly rotation: number;
  readonly x: number;
  readonly y: number;
  /** 0 = you fly over it. */
  readonly collisionRadius: number;
  readonly description: string;
  /** One-time salvage, taken with SALVAGE when close. */
  readonly salvage: { readonly credits: number; readonly cargo: Readonly<Record<string, number>> } | null;
  /**
   * A vacant hull that can be towed home whole instead (masterplan 3.2 "recover a vacant wreck without
   * violence"). Stripping it and towing it are alternatives: either one uses the wreck up.
   * `credits` is the tow fee (0 = free); the hull arrives at `station` at `conditionPermille` of its hull.
   */
  readonly recover: { readonly hull: string; readonly conditionPermille: number; readonly station: string; readonly credits: number } | null;
  /**
   * Something stranded to bring home (masterplan 6.1 "rescue stranded probe"): SALVAGE takes `item` aboard (one unit
   * of quest cargo that no market lists, kept through a tow) and docking at `station` hands it over: `rescued.<id>`.
   */
  readonly rescue: { readonly item: string; readonly station: string } | null;
  /** A recording or log aboard that teaches a phrase when salvaged or deep scanned. */
  readonly teaches: Lesson | null;
  /**
   * An alien field round this landmark (M7-ALIEN-01, src/domain/alien-field.ts): a zone where one people's magic does
   * one thing to a ship inside it. Absent (null) for ordinary landmarks.
   */
  readonly alienField: AlienFieldDef | null;
  /**
   * Visibility (M8-ENDGAME E1a, src/domain/world.ts `landmarkShown`): shown only once `showWith` is set, hidden once
   * `hideWith` is set (null: no condition). A hidden landmark is not drawn, scanned, salvaged, rescued, targeted or
   * counted by the Explorer goal.
   */
  readonly showWith: string | null;
  readonly hideWith: string | null;
}

/**
 * An alien field (M7-ALIEN-01, docs/design/magitech/alien-magic/v2/README.md "the alien field helper"): a zone round a
 * landmark that switches one people's rule on. Only the Quor chord field exists so far: the landmark is a bell that
 * sweeps rings outward on its own beat (`beatSeconds`, offset by `phase` of a beat), each ring dying at `reach`
 * (world units in the field's tilted plane, src/domain/alien-field.ts `planeDistance`).
 */
export interface AlienFieldDef {
  readonly people: 'quor';
  readonly beatSeconds: number;
  /** 0 up to 1: where in its beat this bell starts, so two bells never ring in step. */
  readonly phase: number;
  readonly reach: number;
}

export interface ClusterDef {
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly count: number;
  /** Yield relative to the sector's normal range. */
  readonly yieldPercent: number;
  readonly resources: readonly { readonly resource: string; readonly weight: number }[];
}

/** A circle of open space inside a sector's field. */
export interface ClearingDef {
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface SystemDef {
  readonly id: string;
  readonly name: string;
  readonly chapter: number;
  /** Palette ramp for the star on the map. */
  readonly star: string;
  /** Position on the map of the Reach, 0..1. */
  readonly map: { readonly x: number; readonly y: number };
  readonly description: string;
  /** Sectors you can fly to, with their place on the system map (orbit 0..1 of the map radius, angle in radians). */
  readonly sectors: readonly { readonly sector: string; readonly orbit: number; readonly angle: number }[];
  /** Names of the zones the masterplan gives the system, shown before it is built. */
  readonly zones: readonly string[];
  /** What a sealed core in this system's rocks holds (M7-WORLDBREAKER-02), or null: no cores here. */
  readonly core: RockCoreDef | null;
}

export interface SectorDef {
  readonly id: string;
  readonly name: string;
  readonly system: string;
  readonly background: string;
  readonly description: string;
  readonly resourcesNote: string;
  readonly threatNote: string;
  /** Radio chatter an active pulse picks up here, and the phrase it teaches. */
  readonly chatter: { readonly utterance: string; readonly teaches: Lesson } | null;
  readonly hazards: readonly HazardDef[];
  readonly gates: readonly GateDef[];
  readonly landmarks: readonly LandmarkDef[];
  readonly seed: number;
  readonly halfWidth: number;
  readonly halfHeight: number;
  /**
   * The wilds band past the beacon net (M6-WORLD-01, src/domain/edge.ts): `depth` units deep, the autopilot turning
   * the ship back at its far side. `opensWith` is reserved for wild zones a mission may open later (a flag that would
   * lift the limit); the loader refuses anything but null until they are built.
   */
  readonly edge: { readonly depth: number; readonly opensWith: string | null };
  readonly start: { readonly x: number; readonly y: number };
  readonly miningRange: number;
  readonly stations: readonly StationDef[];
  readonly contacts: readonly ContactDef[];
  readonly claimSites: readonly ClaimSiteDef[];
  readonly threat: ThreatDef | null;
  readonly fixedAsteroids: readonly { readonly kind: 'small' | 'medium' | 'large'; readonly x: number; readonly y: number; readonly resource: string; readonly yield: number }[];
  readonly field: {
    readonly count: number;
    readonly clearRadius: number;
    readonly yieldMin: number;
    readonly yieldMax: number;
    readonly resources: readonly { readonly resource: string; readonly weight: number }[];
    readonly clusters: readonly ClusterDef[];
    /** Open water no rock is placed in: room kept for an encounter (an arena) or a route. */
    readonly clearings: readonly ClearingDef[];
  };
}

/**
 * The reviewed whitelist of things content may do (masterplan §12.1): dialogue
 * choices, mission stages and mission rewards all use it. Data, never code.
 */
export type Effect =
  | { readonly type: 'flag'; readonly key: string }
  | { readonly type: 'credits'; readonly amount: number }
  | { readonly type: 'reputation'; readonly faction: string; readonly amount: number }
  | { readonly type: 'learn'; readonly language: string; readonly phrase: string }
  | { readonly type: 'startMission'; readonly mission: string }
  | { readonly type: 'pin'; readonly mission: string | null }
  /** Queue a transmission: a conversation that arrives over comms instead of face to face. */
  | { readonly type: 'transmission'; readonly dialogue: string }
  /** Hand goods over from the hold (a delivery). The choice must also require them. */
  | { readonly type: 'takeCargo'; readonly resource: string; readonly units: number }
  /** Goods into colony storage, as far as it has room; the rest goes to the hold, as far as it has room. */
  | { readonly type: 'giveStorage'; readonly resource: string; readonly units: number; readonly site: string | null }
  /** A module into the ship's spare storage, unfitted. */
  | { readonly type: 'giveModule'; readonly module: string }
  /** Consumables kept in the ship's locker, outside the cargo hold. */
  | { readonly type: 'giveSupply'; readonly supply: string; readonly units: number }
  /** The sector's raiders come this many seconds from now (once onboarding is over and away from station guns). */
  | { readonly type: 'raid'; readonly delaySeconds: number }
  /**
   * One free building owed to a claim (a starter parts grant): the next one built there costs nothing. At the
   * claim on `site` (or, when that rock is not staked, at the first claim), else at the first claim (the oldest
   * colony); no claim at all, no grant.
   */
  | { readonly type: 'grantBuilding'; readonly building: string; readonly site: string | null }
  /** A drone into a free cradle at `site`'s colony (null: the first colony with a free cradle); with no free cradle, its price in credits instead. */
  | { readonly type: 'giveDrone'; readonly drone: string; readonly site: string | null }
  /** The claim licence covers at least `slots` rocks from now on (never lowers it; masterplan: two in chapter 4, three in chapter 7). */
  | { readonly type: 'claimSlots'; readonly slots: number }
  /** Goods into the hold, as far as it has room. Dialogue only: the choice must require the space. */
  | { readonly type: 'giveCargo'; readonly resource: string; readonly units: number }
  /**
   * A bare hull parked at a station's hangar, for this price (0 = a gift). Dialogue only: the choice must require the
   * credits and a free berth. `conditionPermille` (M8-ENDGAME E1a, 100 to 1000, default 1000): the share of its hull it
   * arrives with, so a gift can come damaged for a restore. The loader always fills it; optional so hand-built effects in
   * tests and tools stay valid.
   */
  | { readonly type: 'giveHull'; readonly hull: string; readonly station: string; readonly price: number; readonly conditionPermille?: number | undefined }
  /** A reward hull parked at a station; if you already own one of that hull or have no free berth, its price in credits instead (masterplan 3.2). */
  | { readonly type: 'grantHull'; readonly hull: string; readonly station: string }
  /** Pay credits away (a bribe, a share, a fee). Dialogue only: the choice must require the credits. */
  | { readonly type: 'pay'; readonly amount: number }
  /**
   * Arm a scripted encounter: this enemy waits at a place in a sector and engages when you come within
   * `radius`, starting at `hullPermille` of its hull (a damaged ship). Retreat and it waits again from
   * the phase it reached; it ends when beaten or stood down. Ordinary raids hold off inside its radius.
   */
  | { readonly type: 'encounter'; readonly id: string; readonly enemy: string; readonly sector: string; readonly x: number; readonly y: number; readonly radius: number; readonly hullPermille: number }
  /** Call off an armed encounter (a negotiated passage): it leaves without a fight, and its `stood-down` outcome is set. */
  | { readonly type: 'standDown'; readonly encounter: string }
  /** Start a convoy at the first point of its path (a fresh run, also after a loss), or call one off. */
  | { readonly type: 'convoy'; readonly convoy: string; readonly action: 'start' | 'stop' }
  /** Arm a defended zone (it starts when you enter it), or stand it down. */
  | { readonly type: 'defence'; readonly defence: string; readonly action: 'arm' | 'stop' }
  /** Arm an evasion run (it starts when you enter its start ring), or stand it down. */
  | { readonly type: 'evasion'; readonly run: string; readonly action: 'arm' | 'stop' }
  /**
   * Offer an expedition (its manifest can be inspected and it can be launched from then on; no clock runs until
   * the player launches), mark one complete, or stand it down (an offered expedition goes away; a launched one is
   * recalled: its clock stops, its haul progress is kept and any escort escrow is refunded).
   */
  | { readonly type: 'expedition'; readonly expedition: string; readonly action: 'offer' | 'complete' | 'stop' }
  /** An allied wing joins you (it flies with you, src/domain/expeditions.ts) or leaves (M8-ENGINE). */
  | { readonly type: 'wing'; readonly wing: string; readonly action: 'join' | 'leave' }
  /**
   * A build voucher (masterplan 5.2 "Hammerhead fabrication voucher covering 30% base parts", 5.3 "starter medium
   * build support grant"): the next shipyard build of `hull` (or of any hull of `hullClass`) has `partsPermille` of
   * every material and `assemblyPermille` of the assembly fee paid. Used once; granting the same id twice changes nothing.
   */
  | { readonly type: 'voucher'; readonly id: string; readonly hull: string | null; readonly hullClass: HullClass | null; readonly partsPermille: number; readonly assemblyPermille: number; readonly text: string }
  /** A blueprint learned (sets `blueprint.<plan>`, which build plans and recipes can require). */
  | { readonly type: 'blueprint'; readonly plan: string }
  /**
   * A contracted build at an allied yard (masterplan 5.3 "build or access allied shipyard"): the plan's bill (after a
   * matching voucher, which it spends) comes out of the hold, the yard's fee (`feePermille` of the assembly fee) out of
   * your credits, and the finished hull is parked at `station`. Dialogue only: the choice must require it (`contract`).
   */
  | { readonly type: 'contractHull'; readonly plan: string; readonly station: string; readonly feePermille: number }
  /**
   * Hand in a held voucher without a build (M8-CAMPAIGN, 7.2): a yard that assembled a hull from parts paid another way
   * (capital sections hauled in, shares bought) keeps the voucher, as a build would have spent it. Nothing when not held.
   */
  | { readonly type: 'spendVoucher'; readonly voucher: string }
  /** Arm a vault (content/vaults.json: its consoles answer and its sentries wake), or stand it down. Opening it is the player's work. */
  | { readonly type: 'vault'; readonly vault: string; readonly action: 'arm' | 'stop' }
  /** A Farwatch catalogue entry recorded without a scan (shared data): sets `codex.<entry>`. */
  | { readonly type: 'catalogue'; readonly entry: string };
export type DialogueEffect = Effect;

/** What a dialogue choice needs before it can be picked; the UI shows the reason instead of hiding the choice. */
export type ChoiceRequirement =
  | { readonly type: 'cargo'; readonly resource: string; readonly units: number }
  | { readonly type: 'flag'; readonly key: string; readonly text: string }
  | { readonly type: 'credits'; readonly amount: number }
  /** Free cargo space in the hold. */
  | { readonly type: 'space'; readonly units: number }
  /** A free berth: room for one more ship. */
  | { readonly type: 'berth' }
  /** Standing with a faction at least this high (a contact who will not deal with you while it is lower); `text` says why. */
  | { readonly type: 'standing'; readonly faction: string; readonly min: number; readonly text: string }
  /** The hold carries a plan's bill (after any matching voucher), the credits for the yard's fee, the plan's licence and a free berth (a contracted build). */
  | { readonly type: 'contract'; readonly plan: string; readonly feePermille: number }
  /** At least `count` Farwatch catalogue entries recorded (`text` says why it matters). */
  | { readonly type: 'catalogue'; readonly count: number; readonly text: string };

/** Ship-locker consumables (masterplan: repair kit). */
export interface SupplyDef {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Hull points restored when used in flight. */
  readonly repairHull: number;
}

/** How a scripted encounter ended. Each sets the flag `<outcome>.<encounter id>` (and `won.<id>` for the first three). */
export type EncounterOutcome = 'destroyed' | 'captured' | 'surrendered' | 'stood-down' | 'decoyed' | 'pacified';

/** Reusable objective nodes (masterplan §12.4). Counted objectives count from the moment their stage begins. */
export type ObjectiveKind =
  /** A story flag; `at` names the contact who sets it (a conversation), so the HUD can point at them. */
  | { readonly kind: 'flag'; readonly key: string; readonly at: string | null }
  /**
   * Units sold since the stage began, anywhere or at one station: from the hold (`hold`, the default), by
   * a colony trade dock's route (`dock`), by a fleet ship's job (`fleet`: a trade route's far end, or its
   * home station for mining and hauling), or any of them (`any`). `substitutes` are other goods that count
   * as the named one (masterplan 4.2 "deliver 100 alloy/plates mix (substitutes allowed)"); they need a named
   * `resource`.
   */
  | { readonly kind: 'sell'; readonly resource: string | null; readonly substitutes: readonly string[]; readonly units: number; readonly station: string | null; readonly via: 'hold' | 'dock' | 'fleet' | 'any' }
  /** Units bought since the stage began, anywhere or at one station. */
  | { readonly kind: 'buy'; readonly resource: string | null; readonly units: number; readonly station: string | null }
  /**
   * Profit from trade since the stage began (masterplan 3.1 "learn spreads"): goods bought (at `from`,
   * or anywhere) carry what they cost; each sale (at `to`, or anywhere) counts what it made over that
   * cost, fees included. Goods mined or given carry no cost and never count.
   */
  | { readonly kind: 'trade'; readonly resource: string | null; readonly from: string | null; readonly to: string | null; readonly profit: number }
  /** Docked at this station. */
  | { readonly kind: 'dock'; readonly station: string }
  /** Hulls taken since the stage began: by capture, by surrender or by towing a wreck home (null = any way). */
  | { readonly kind: 'acquire'; readonly hull: string | null; readonly via: 'capture' | 'surrender' | 'recover' | null; readonly count: number }
  /**
   * A scripted encounter's outcome: 'won' is any of destroyed, captured or surrendered; 'ended' is any outcome at all
   * (fought or decoyed); 'taken' (M8-ENDGAME B1) is its ship taken, by boarding or by its crew's surrender.
   */
  | { readonly kind: 'encounter'; readonly encounter: string; readonly outcome: EncounterOutcome | 'won' | 'ended' | 'taken' }
  | { readonly kind: 'mine'; readonly resource: string | null; readonly units: number }
  | { readonly kind: 'reach'; readonly sector: string; readonly x: number; readonly y: number; readonly radius: number }
  /** Live, not latched: the goods must be in the hold when the stage completes. */
  | { readonly kind: 'carry'; readonly resource: string; readonly units: number }
  /** Colony objectives name a claim `site`, or null for any colony (build and drones then count across every colony). */
  | { readonly kind: 'claim'; readonly site: string | null }
  | { readonly kind: 'build'; readonly building: string; readonly count: number; readonly site: string | null }
  | { readonly kind: 'produce'; readonly resource: string; readonly units: number; readonly site: string | null }
  | { readonly kind: 'salvage'; readonly landmark: string }
  | { readonly kind: 'destroy'; readonly count: number }
  /** Colony drones of a role (null = any) that have a task: drones at work, however they were acquired. */
  | { readonly kind: 'drones'; readonly role: 'miner' | 'hauler' | null; readonly count: number; readonly site: string | null }
  /** Ships owned: the one flown plus those parked in hangars. */
  | { readonly kind: 'ships'; readonly count: number }
  /** Parked ships with a hired captain. */
  | { readonly kind: 'captains'; readonly count: number }
  /** Parked ships out on a remote job of this kind (null = any). */
  | { readonly kind: 'fleetJob'; readonly order: 'mine' | 'haul' | 'trade' | null; readonly count: number }
  /**
   * Loads sold by automation since the stage began: cargo drones (DroneSold), fleet jobs (FleetSold) or a
   * trade dock's route (DockTraded sales). `site` limits it to one colony's drones, dock or hauled goods.
   */
  | { readonly kind: 'delivery'; readonly by: 'drone' | 'fleet' | 'dock'; readonly count: number; readonly site: string | null }
  /** A convoy's ending (src/domain/scenarios.ts): `arrived` with at least `minSurvivors` freighters (default 1), or `lost`. */
  | { readonly kind: 'convoy'; readonly convoy: string; readonly outcome: 'arrived' | 'lost'; readonly minSurvivors: number }
  /** A defended zone: `held` (every wave beaten with the structure standing) or `fell` (its integrity gone). */
  | { readonly kind: 'defend'; readonly defence: string; readonly outcome: 'held' | 'fell' }
  /** An evasion run: `escaped` (every waypoint reached) or `caught` (the interceptors' lock filled, or you were disabled). */
  | { readonly kind: 'evade'; readonly run: string; readonly outcome: 'escaped' | 'caught' }
  /** An expedition launched (its clock started) or complete (its haul target met, or completed by an effect). Live, from expedition state. */
  | { readonly kind: 'expedition'; readonly expedition: string; readonly status: 'launched' | 'complete' }
  /**
   * An expedition's haul (live from its books, never reset by a stage, so progress is never lost): delivered units
   * at least `units`, or delivered reference value at least `value`, whichever is given (both: either one), or a
   * checkpoint reached (1-based).
   */
  | { readonly kind: 'haul'; readonly expedition: string; readonly units: number | null; readonly value: number | null; readonly checkpoint: number | null }
  /** An escort contract on an expedition: `hired` (escrow paid in) or `settled` (paid out on arrival after a delivery). Latched flags. */
  | { readonly kind: 'escort'; readonly expedition: string; readonly outcome: 'hired' | 'settled' }
  /** Hulls finished since the stage began: built from a plan or restored at your shipyard, or built under contract at an allied yard; of a hull or class (null = any). */
  | { readonly kind: 'manufacture'; readonly hull: string | null; readonly hullClass: HullClass | null; readonly via: 'build' | 'restore' | 'contract' | null; readonly count: number }
  /**
   * Organisms given a focused scan since the stage began (masterplan 6.1 "scan three organisms"): any creature, or one
   * species (`enemy`); `distinct` counts species rather than individuals. Each creature counts once per visit.
   */
  | { readonly kind: 'scanOrganism'; readonly enemy: string | null; readonly count: number; readonly distinct: boolean }
  /** Farwatch catalogue entries recorded (live, from `codex.<entry>` flags): any of them, or among `entries`. */
  | { readonly kind: 'catalogue'; readonly count: number; readonly entries: readonly string[] }
  /** A stranded thing salvaged and handed over at its station (`rescued.<landmark>`). */
  | { readonly kind: 'rescue'; readonly landmark: string }
  /** A boss's armoured limbs broken (live; broken limbs stay broken through a retreat). */
  | { readonly kind: 'limbs'; readonly encounter: string; readonly count: number }
  /** A boss's resonant nodules scanned (the pacify route; live). */
  | { readonly kind: 'nodules'; readonly encounter: string; readonly count: number }
  /** Meridian beacons in a boss's arena knocked out (the pacify route; live). */
  | { readonly kind: 'beacons'; readonly encounter: string; readonly count: number }
  /** A vault: `consoles` powered in sequence at once (latched), or, with `consoles` null, its seal opened. */
  | { readonly kind: 'vault'; readonly vault: string; readonly consoles: number | null }
  /** A vault's sentries knocked out (EMP or destroyed) at once (latched). */
  | { readonly kind: 'sentries'; readonly vault: string; readonly count: number };

export type ObjectiveDef = ObjectiveKind & {
  readonly id: string;
  readonly text: string;
  /** A few words for the flight HUD's objective chip ("Scan creatures"); null: the chip uses the kind's words. */
  readonly short: string | null;
  /** Optional objectives never block the stage; missed ones stay visible as missed. */
  readonly optional: boolean;
  /** Belongs to one of the stage's alternative routes; null = needed whichever route is taken. */
  readonly route: string | null;
};

/** One way through a stage (masterplan: "deliver 80 copper OR perform salvage/recon"). */
export interface MissionRouteDef {
  readonly id: string;
  /** Shown above the route's objectives in the journal. */
  readonly text: string;
  /** A word or two for the objective chip while no route is started ("Hunt or Calm"); null: the chip counts the ways. */
  readonly short: string | null;
  /** Applied once, when this route is the one that completes the stage. */
  readonly effects: readonly Effect[];
}

export interface MissionStageDef {
  readonly id: string;
  /** One line for the journal: what this part of the job is. */
  readonly text: string;
  readonly objectives: readonly ObjectiveDef[];
  /** Alternative routes (none, or at least two): the stage completes when its shared objectives and any one route's required objectives are done. */
  readonly routes: readonly MissionRouteDef[];
  /** Applied once when the stage completes. */
  readonly effects: readonly Effect[];
  /**
   * A lead stage (M8-ENDGAME E1a): a side job offered, not yet taken. Only stage 0 of a non-primary mission whose one
   * objective is a `flag` at a contact. While on it the mission is a Lead: never pinned by itself.
   */
  readonly lead: boolean;
  /**
   * A pacifist stage (M8-ENDGAME E1a): `kills` = a hostile destroyed in the stage's sectors while it is current clears
   * its counts and latches (`StageReset`; src/domain/missions.ts `stageSectors`).
   */
  readonly forbid: 'kills' | null;
}

export interface MissionDef {
  readonly id: string;
  readonly chapter: number;
  /** Campaign numbering, e.g. "1.2". */
  readonly code: string;
  readonly title: string;
  readonly giver: string;
  readonly summary: string;
  /** Primary campaign missions take the pin by default. */
  readonly primary: boolean;
  /** "auto": starts by itself once its prerequisites are met; "effect": only a startMission effect starts it. */
  readonly start: 'auto' | 'effect';
  readonly requires: { readonly missions: readonly string[]; readonly flags: readonly string[] };
  /** Estimated active minutes, [min, max] (masterplan mission grammar). */
  readonly minutes: readonly [number, number];
  readonly startEffects: readonly Effect[];
  readonly stages: readonly MissionStageDef[];
  /** Applied once, by mission id, on completion. */
  readonly rewards: readonly Effect[];
  readonly rewardText: string;
}

/** A phrase group (masterplan: 12 categories per language). */
export interface PhraseDef {
  readonly id: string;
  readonly category: string;
  readonly glyphs: string;
  readonly meaning: string;
  /** Where to look for it, shown in the codex while it is unknown. */
  readonly hint: string;
}

export interface LanguageDef {
  readonly id: string;
  readonly name: string;
  readonly speakers: string;
  readonly style: string;
  /** Known from the start (Trade Basic). */
  readonly known: boolean;
  readonly phrases: readonly PhraseDef[];
}

export type FluencyRank = 'unfamiliar' | 'conversational' | 'fluent' | 'specialist';

/** A line in a learnable language, with a separately authored translation for each fluency rank. */
export interface UtteranceDef {
  readonly id: string;
  readonly language: string;
  readonly tokens: readonly string[];
  readonly text: Readonly<Record<FluencyRank, string>>;
}

/** A source of phrases: which language and phrase it teaches. */
export interface Lesson {
  readonly language: string;
  readonly phrase: string;
}

export interface DialogueDef {
  readonly id: string;
  readonly start: string;
  /** Node to open when the conversation has already been completed once. */
  readonly repeat: string | null;
  /** Checked first, in order: open this node when its flag is set (a conversation that moves on with the story). */
  readonly entries: readonly { readonly flag: string; readonly node: string }[];
  readonly nodes: Readonly<
    Record<
      string,
      {
        readonly speaker: string;
        /** The speaker's portrait expression for this line (one of their `PortraitDef.expressions`); null is neutral. Presentation only. */
        readonly expression: string | null;
        readonly text: string;
        /**
         * The spoken take of this line (M5-VOICE-01; every speaker since M5-VOICE-03): a clip id in audio/voice/
         * (`<conversation>.<node>`) for a one-page line, or one clip id per page (`<conversation>.<node>`, then
         * `<conversation>.<node>.p2`, ...) for a line the box pages; null for no voice. Presentation only: subtitles are
         * primary and the line works without it.
         */
        readonly voice: string | readonly string[] | null;
        /**
         * A translator still warming up (M5-VOICE-01): these frames show first, then the line settles into `text`, which
         * always carries the meaning. Each authored mistranslation (`wrong`, in a frame) names the word that replaces it
         * (`right`, in `text`). Presentation only; reduced motion and screen readers get `text` straight away.
         */
        readonly glitch: { readonly frames: readonly string[]; readonly fixes: readonly { readonly wrong: string; readonly right: string }[] } | null;
        /** A one-off flourish as the line appears: `smack` shakes the panel (not under reduced motion) and plays the clunk. */
        readonly fx: 'smack' | null;
        /**
         * A node pays out once: the first choice taken there that has effects (a choice without effects, asking more or
         * leaving, keeps the node open). A `repeatable` choice pays each time it is taken; the loader allows only flags,
         * a wing or a convoy on one (a lost wing mustered again, M8-CAMPAIGN-CH7).
         */
        readonly choices: readonly { readonly id: string; readonly text: string; readonly next: string | null; readonly effects: readonly DialogueEffect[]; readonly requires: readonly ChoiceRequirement[]; readonly repeatable?: true | undefined }[];
      }
    >
  >;
}

/**
 * Who wears which dialogue portrait (content/portraits.json). Presentation data: the simulation never reads it.
 * The art registry holds `<portrait>.<expression>` for each expression.
 */
export interface PortraitDef {
  /** The name exactly as dialogue nodes write it. */
  readonly speaker: string;
  /** Base portrait id (`portrait.<species>.<name>`), or null for a voice with no face. */
  readonly portrait: string | null;
  /** Expressions the art has for this speaker, neutral first (empty when there is no portrait). */
  readonly expressions: readonly string[];
  /** Centre of the face in portrait pixels, for small crops; null when there is no portrait. */
  readonly face: readonly [number, number] | null;
  /** Why a speaker has no portrait (null when they have one). */
  readonly reason: string | null;
  /**
   * Speaking frames per expression (M7-WORLD-SPEAK-01): frame names (`talk1`-`talk3`) whose art is
   * `<portrait>.<expression>.<frame>`. An expression not listed (or whose frames are missing from the build) stays
   * still while its speaker talks. Presentation only.
   */
  readonly talk: Readonly<Record<string, readonly string[]>>;
}

/**
 * What a coaching card points at (masterplan §06.3 onboarding). The application resolves each
 * name against the state and the open screen into a concrete highlight: a world object, a HUD
 * or panel element, or the thumbstick zone.
 */
export const COACH_TARGETS = ['none', 'stick', 'asteroid', 'mine', 'dock', 'sell', 'fit', 'talk', 'claim', 'manage', 'build', 'recipe', 'unload', 'advice', 'drones', 'attack', 'scan', 'deep-scan', 'map', 'jump', 'journal', 'comms', 'contracts', 'standing', 'hangar', 'best-run', 'terms', 'tow', 'boss', 'expedition', 'escrow', 'band', 'yard', 'extra-spot', 'sim'] as const;
export type CoachTarget = (typeof COACH_TARGETS)[number];

/** Named state tests a lesson is triggered or completed by (implemented in tutorial.ts; content may only name these). */
/** The most rocks a claim licence can cover (masterplan v1.0 §7: "up to three simultaneously"). */
export const MAX_CLAIM_SLOTS = 3;

export const LESSON_CONDITIONS = [
  'claim-ready', 'has-colony', 'built-any', 'has-power', 'has-machine', 'recipe-set', 'carrying-input', 'unloaded', 'has-drone-bay', 'drone-working',
  'hostile-near', 'fired', 'boss-engaged', 'enemy-beaten', 'took-ship', 'wreck-towable', 'towed',
  'uncharted-here', 'scanned', 'deep-scan-ready', 'deep-scanned', 'wider-reach', 'gate-targeted', 'jumped', 'lane-targeted', 'lane-jumped',
  'two-jobs', 'comms-waiting', 'comms-opened', 'board-here', 'contract-taken', 'standing-changed', 'second-ship', 'ship-crewed', 'markets-known',
  'second-claim-ready', 'has-second-colony', 'has-trade-dock', 'route-set', 'has-fusion',
  'expedition-offered', 'expedition-launched', 'band-incoming', 'escort-offered', 'escort-hired', 'has-shipyard', 'hull-queued',
  // M6-HARDPOINTS-02: docked at a station shipyard with a ship that has a locked extra spot; a spot opened.
  'spots-at-yard', 'spot-opened',
  // M6-SIM-01: docked at a station shipyard with a fight in PIP's log (the Workshop's battle sim is open).
  'sim-at-yard',
  // M7-WORDS-02: humstone in the hold (the opening's first-humstone beat).
  'carrying-humstone',
] as const;
export type LessonCondition = (typeof LESSON_CONDITIONS)[number];

export interface TutorialStepDef {
  readonly id: string;
  /** One short PIP line; `{stick}` names the thumbstick's side. */
  readonly text: string;
  /** The line while still docked, when the step starts with leaving the station (M5-F1); null: `text` throughout. */
  readonly dockedText: string | null;
  /** A few words for the objective chip when hints are off ("Mine 10 ore"); null: the chip shows the line. */
  readonly short: string | null;
  readonly target: CoachTarget;
  /** The optional "why", collapsed until asked for. */
  readonly detail: string | null;
}

export interface LessonDef {
  readonly id: string;
  /** Relevant now: the lesson is offered while this holds (and it is not learned yet). */
  readonly trigger: LessonCondition;
  /** Learned by doing: once this holds the lesson is recorded as done. null = learned only by acknowledging it. */
  readonly done: LessonCondition | null;
  readonly target: CoachTarget;
  readonly text: string;
  readonly detail: string | null;
}

// ---------- Scripted set pieces (content/scenarios.json; src/domain/scenarios.ts) ----------

export interface PointDef {
  readonly x: number;
  readonly y: number;
}

/** A point with an arrival radius. */
export interface RingDef extends PointDef {
  readonly radius: number;
}

/** A raider group: enemies by definition id, placed `distance` from what they are sent at (an ambush) or at `from`. */
export interface RaiderGroupDef {
  readonly enemies: readonly string[];
  /** For a convoy ambush: the path waypoint whose passing (by the lead freighter) springs it. */
  readonly atWaypoint: number;
  readonly distance: number;
}

/**
 * An allied convoy (masterplan v1.0 4.3 "an allied convoy"; §9 escorts): freighters in column that follow a
 * path in one sector at `speed`, holding while their escort (you) is farther than `escortRadius` from the lead
 * ship; raiders in `ambushes` are sprung as the lead passes waypoints. Raiders go for the nearest freighter
 * unless you have hit them in the last `aggroSeconds` (then they turn on you). Arrives when every freighter
 * still afloat reaches the last point; lost when none is left.
 */
export interface ConvoyDef {
  readonly id: string;
  readonly name: string;
  readonly sector: string;
  readonly faction: string;
  readonly ships: readonly { readonly name: string; readonly sprite: string; readonly hull: number; readonly shield: number; readonly collisionRadius: number }[];
  readonly path: readonly PointDef[];
  readonly speed: number;
  readonly spacing: number;
  readonly escortRadius: number;
  readonly arriveRadius: number;
  readonly aggroSeconds: number;
  readonly ambushes: readonly RaiderGroupDef[];
  readonly description: string;
}

/**
 * A fortified zone to hold (masterplan v1.0 4.3 "defend a fortified zone"; §9 raids): a structure with
 * `integrity` at the zone's centre (a claim site or a point). Entering `radius` starts it; waves of raiders
 * come `delaySeconds` after the previous wave is beaten (the first after the zone starts), from `from` points.
 * Raiders go for the structure unless you hit them in the last `aggroSeconds`. A powered colony shield array
 * over the structure takes its share of each hit and colony turrets fire on raiders in range. Held when the
 * last wave is beaten; fell when integrity reaches zero (it re-arms at full integrity, from the wave reached).
 */
export interface DefenceDef {
  readonly id: string;
  readonly name: string;
  readonly sector: string;
  /** The claim site whose colony is defended, or null for a point (`x`, `y`). */
  readonly site: string | null;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly structure: { readonly name: string; readonly integrity: number; readonly collisionRadius: number; readonly sprite: string | null };
  readonly aggroSeconds: number;
  readonly waves: readonly { readonly enemies: readonly string[]; readonly delaySeconds: number; readonly from: readonly PointDef[] }[];
  readonly description: string;
}

/**
 * An interception evasion run (masterplan v1.0 4.3 "noncombat route has an interception evasion sequence
 * rather than forced boss kill"): enter `start` to begin (carrying what `requires` names), then reach each
 * waypoint in order. Interceptors launch from their `from` points `delaySeconds` after the start and chase you;
 * while any is within `lock.range` the lock builds by `lock.perSecond` permille a second for each of them, and
 * bleeds off at `lock.decayPerSecond` when none is. A full lock, or being disabled, is caught: the run re-arms
 * at its start (retry; nothing is taken). Docking or leaving the sector mid-run abandons it (also re-armed).
 */
export interface RunDef {
  readonly id: string;
  readonly name: string;
  readonly sector: string;
  readonly start: RingDef;
  readonly waypoints: readonly (RingDef & { readonly name: string })[];
  /** What you carry, and the flag that says you do (null = nothing); the run will not start without it. */
  readonly requires: { readonly flag: string; readonly label: string; readonly lockedText: string } | null;
  readonly interceptors: readonly { readonly enemy: string; readonly delaySeconds: number; readonly from: PointDef }[];
  readonly lock: { readonly range: number; readonly perSecond: number; readonly decayPerSecond: number };
  readonly description: string;
}

/**
 * A moving hazard band (masterplan 5.1 "pilot through moving hazard bands"): a strip of comet ice or debris
 * `width` thick that sweeps right across its sector along `heading` (radians, 0 = north, clockwise) at `speed`,
 * once every `periodSeconds` of active time, `offsetSeconds` into its cycle at tick 0. It is telegraphed
 * `warnSeconds` before it enters. Inside it ships burn (shields, then hull) and are slowed; its `lanes` are safe
 * openings along its length (corridors parallel to its travel, `at` world units from the sector centre across
 * the band), so a way through always exists. Pure geometry of the tick: src/domain/bands.ts.
 * An `arc` (M8-ENGINE) is an energy arc drawn as a crackling line; it follows the same sweep rules.
 */
export type BandKind = 'ice' | 'debris' | 'arc';
export interface BandDef {
  readonly id: string;
  readonly name: string;
  readonly kind: BandKind;
  /** While this flag is set the band is quiet: it never sweeps, warns or burns (M8-ENGINE); null = always live. */
  readonly quietWith: string | null;
  /** The system it belongs to: while that system has no sectors yet the band is dormant (see content/expeditions.json). */
  readonly system: string;
  readonly sector: string;
  readonly heading: number;
  readonly width: number;
  readonly speed: number;
  readonly periodSeconds: number;
  readonly offsetSeconds: number;
  readonly warnSeconds: number;
  readonly damagePerSecond: number;
  /** Speed and thrust lost inside it, permille. */
  readonly slowPermille: number;
  readonly lanes: readonly { readonly at: number; readonly width: number }[];
  readonly description: string;
}

/** One line of an expedition's pre-launch manifest (masterplan 5.1 "fuel, cooling, cargo or allies"). */
export type ManifestItemDef = { readonly id: string; readonly text: string; readonly required: boolean } & (
  | { readonly kind: 'cargo'; readonly resource: string; readonly units: number }
  | { readonly kind: 'space'; readonly units: number }
  | { readonly kind: 'hull'; readonly permille: number }
  | { readonly kind: 'escort' }
  | { readonly kind: 'fleet'; readonly count: number }
);

/** A contract escort wing for hire, paid into escrow (masterplan 5.2 "contract cargo escorts with escrow"). */
export interface EscortOfferDef {
  readonly id: string;
  readonly name: string;
  readonly faction: string;
  readonly sprite: string;
  readonly ships: number;
  readonly escrowPerShip: number;
  readonly hull: number;
  readonly shield: number;
  readonly dps: number;
  readonly range: number;
  readonly damageType: DamageType;
  /** Share of hostile fire at you each escort ship within `range` of you takes instead, permille (capped at 600 for the wing). */
  readonly coverPermille: number;
  readonly collisionRadius: number;
  /** Its guns' mount and how fast an escort ship turns to bring them to bear (M6-FIX-02; arcs as for hostiles). */
  readonly mount: EnemyMountDef;
  readonly description: string;
}

/**
 * An allied wing (M8-ENGINE; masterplan 7.3 "allies provide the minimum required strength"): ships that join you by an
 * effect (`wing` join) and fly with you as hired escorts do (formation, guns inside their mount's arcs, a share of the
 * fire meant for you), with no escrow. They leave on a `wing` leave effect, when `mission` completes, or when you are
 * outside `system`. Kept in content/expeditions.json's `wings` list.
 */
export interface WingDef {
  readonly id: string;
  readonly name: string;
  readonly faction: string;
  readonly sprite: string;
  /** The system it flies in: anywhere else it leaves (reason `sector`). */
  readonly system: string;
  /** It leaves when this mission completes (reason `mission`); null = only by effect or system. */
  readonly mission: string | null;
  readonly ships: number;
  readonly dps: number;
  readonly range: number;
  readonly damageType: DamageType;
  /** Share of hostile fire at you each wing ship takes instead, permille (all wings and escorts together capped at 600). */
  readonly coverPermille: number;
  readonly hull: number;
  readonly shield: number;
  readonly collisionRadius: number;
  readonly mount: EnemyMountDef;
}

/** What a flying wing's guns and cover are read from: an escort offer or an allied wing. */
export type WingGunDef = Pick<EscortOfferDef, 'dps' | 'range' | 'damageType' | 'coverPermille' | 'hull' | 'shield' | 'mount' | 'sprite'>;

/**
 * An expedition (masterplan 5.1–5.2): offered by an effect, inspected and launched from a station, then its clock
 * runs only in its sectors while undocked. Timed `events` fire their effects once each at that much expedition
 * time. Its `haul` counts goods delivered after launch (sold at its stations, by hold, trade dock or fleet job),
 * by units and by reference value, with checkpoints; units bought at those stations after launch are netted off.
 */
export interface ExpeditionDef {
  readonly id: string;
  readonly name: string;
  readonly system: string;
  readonly sectors: readonly string[];
  /** Stations it is launched from and escorts are hired at (empty = any station). */
  readonly launchFrom: readonly string[];
  readonly manifest: readonly ManifestItemDef[];
  /** Coolant aboard vents an overheat at once inside its sectors (masterplan "cooling"); null = no venting. */
  readonly coolant: { readonly resource: string; readonly units: number } | null;
  readonly events: readonly { readonly atSeconds: number; readonly text: string; readonly effects: readonly Effect[] }[];
  readonly haul: {
    readonly goods: readonly string[];
    /** Stations that take delivery (empty = any station). */
    readonly to: readonly string[];
    readonly units: number;
    readonly value: number;
    readonly checkpoints: readonly { readonly units: number; readonly text: string; readonly effects: readonly Effect[] }[];
  };
  readonly escorts: readonly EscortOfferDef[];
  readonly description: string;
}

/** A size-scaled hull bill (masterplan §8 manufacturing): materials, assembly fee and active seconds. */
export interface HullBillDef {
  readonly materials: Readonly<Record<string, number>>;
  readonly credits: number;
  readonly seconds: number;
}

/**
 * A module plan (M8-ENDGAME E1a, content/shipyard.json `modules`): a yard job at a claim's shipyard that makes one
 * `module` from claim storage, credits and active seconds, behind a lock (a legacy blueprint's flag). As often as you like.
 */
export interface ModulePlanDef {
  readonly id: string;
  readonly module: string;
  readonly materials: Readonly<Record<string, number>>;
  readonly credits: number;
  readonly seconds: number;
  readonly requires: Lock | null;
}

/** A hull's build plan: its class bill plus its own extra materials (0–20% of the bill), behind a lock. */
export interface HullPlanDef {
  readonly id: string;
  readonly hull: string;
  readonly extra: Readonly<Record<string, number>>;
  readonly requires: Lock | null;
}

export interface ShipyardDef {
  readonly classes: Readonly<Partial<Record<HullClass, HullBillDef>>>;
  readonly plans: ReadonlyMap<string, HullPlanDef>;
  /** Masterplan §5 salvage: "common hulls require ~40% of normal parts value, rare hulls ~60%". */
  readonly restoration: { readonly belowPermille: number; readonly commonPermille: number; readonly rarePermille: number; readonly secondsPermille: number; readonly rare: readonly string[] };
  /** Opening extra spots at a station shipyard (M6-HARDPOINTS-02); null = no yard opens them. */
  readonly extraSpots: ExtraSpotRulesDef | null;
  /** Module plans a claim's shipyard can build (M8-ENDGAME E1a; empty until the legacy blueprints, B2). */
  readonly modules: ReadonlyMap<string, ModulePlanDef>;
}

/**
 * The yard fee for opening a hull's extra spot (M6-HARDPOINTS-02, src/domain/extra-spots.ts `extraSpotPrice`): the
 * larger of the class floor and `listPermille` of the hull's list price, times `stepPermille` for each spot already
 * opened on that ship, rounded to the nearest `roundTo`. Then the station's standing price, like every yard service.
 */
export interface ExtraSpotRulesDef {
  readonly listPermille: number;
  readonly floors: Readonly<Record<HullClass, number>>;
  readonly stepPermille: number;
  readonly roundTo: number;
  /**
   * The share of what was paid to open a ship's spots that the broker adds when the ship is sold (M6-HARDPOINTS-03;
   * owner 2026-12-05: "get half the extra-spot fees back"), in permille of the fees actually paid (`spotFees`).
   */
  readonly resalePermille: number;
  /** Module families an opened spot takes besides guns, and on which mounts. */
  readonly alsoTakes: readonly { readonly families: readonly string[]; readonly mounts: readonly HullMountKind[] }[];
}

export interface ScenariosDef {
  readonly convoys: ReadonlyMap<string, ConvoyDef>;
  readonly defences: ReadonlyMap<string, DefenceDef>;
  readonly runs: ReadonlyMap<string, RunDef>;
}

export interface NewGameDef {
  readonly contentVersion: string;
  readonly credits: number;
  readonly sector: string;
  readonly hull: string;
  readonly fit: Readonly<Record<string, string>>;
}

/**
 * A cockpit monitor theme (M6-UI-CRT-01, content/monitors.json): how the menu sheet looks on a ship's (or a station's)
 * own screen, from a patched-up tube to premium holo-glass. Presentation only: nothing in the simulation reads it.
 * Colours are `#RRGGBB` from the art palette; the loader checks text contrast against the screen.
 */
export interface MonitorThemeDef {
  readonly id: string;
  readonly name: string;
  /** 1 = oldest and cheapest … 5 = newest and most expensive. Unique. */
  readonly rank: number;
  readonly description: string;
  /** The housing around the screen: its look (a CSS skin), thickness in CSS px, and its colours. */
  readonly bezel: { readonly style: 'patched' | 'moulded' | 'industrial' | 'corporate' | 'holo'; readonly width: number; readonly colour: string; readonly light: string; readonly shade: string; readonly trim: string };
  /** The glass: corner radius (px), edge vignette (0..1), scanlines (or none), flicker (0..0.1) and text glow (0..1). */
  readonly screen: { readonly curve: number; readonly vignette: number; readonly scanlines: { readonly pitch: number; readonly strength: number } | null; readonly flicker: number; readonly glow: number };
  /** Colours of the sheet on this screen: background, panels, lines, disabled, secondary and main text, accents, gold, warnings. */
  readonly palette: { readonly screen: string; readonly panel: string; readonly line: string; readonly faint: string; readonly dim: string; readonly text: string; readonly accent: string; readonly bright: string; readonly gold: string; readonly warn: string };
  /** Opening: the effect, its length (the sheet is usable from the first frame), the typed boot line and the UI cue. */
  readonly boot: { readonly style: 'power-line' | 'typing' | 'glow-in' | 'scan'; readonly ms: number; readonly line: string | null; readonly cue: string };
  readonly close: { readonly style: 'power-off' | 'fade'; readonly ms: number };
}

/** A rule choosing a monitor theme; every criterion given must match (an empty list or null matches anything). */
export interface MonitorHullRuleDef {
  readonly note: string;
  readonly theme: string;
  readonly hulls: readonly string[];
  readonly manufacturers: readonly string[];
  readonly classes: readonly HullClass[];
  readonly roles: readonly HullRole[];
  readonly minPrice: number | null;
  readonly maxPrice: number | null;
}

export interface MonitorStationRuleDef {
  readonly note: string;
  readonly theme: string;
  readonly stations: readonly string[];
  readonly factions: readonly string[];
  readonly systems: readonly string[];
}

/** The monitor themes and which screen each hull and station has (rules resolved once by the loader; first match wins). */
export interface MonitorsDef {
  readonly themes: ReadonlyMap<string, MonitorThemeDef>;
  readonly hullRules: readonly MonitorHullRuleDef[];
  readonly stationRules: readonly MonitorStationRuleDef[];
  /** hull id -> theme id, for every hull. */
  readonly byHull: ReadonlyMap<string, string>;
  /** station id -> theme id, for every station: docked, the sheet is the station's own terminal. */
  readonly byStation: ReadonlyMap<string, string>;
}

/** PIP's lines in the boot sequence after the story intro (content/pilot.json; `{name}` is the pilot's name). */
export interface PilotLinesDef {
  readonly selfCheck: string;
  readonly record: string;
  readonly nameAsk: string;
  readonly confirm: string;
  readonly askName: string;
  readonly fly: string;
  readonly answer: string;
}

/** The player's pilot: the picker's faces, the defaults and the Random names (content/pilot.json, M6-PILOT-01). */
export interface PilotDef {
  /** Portrait base ids in picker order (registry `<id>.neutral`). */
  readonly portraits: readonly string[];
  readonly defaultPortrait: string;
  readonly defaultName: string;
  readonly randomNames: readonly string[];
  readonly lines: PilotLinesDef;
}

export interface Content {
  readonly resources: ReadonlyMap<string, ResourceDef>;
  readonly modules: ReadonlyMap<string, ModuleDef>;
  readonly hulls: ReadonlyMap<string, HullDef>;
  readonly sectors: ReadonlyMap<string, SectorDef>;
  readonly dialogues: ReadonlyMap<string, DialogueDef>;
  readonly buildings: ReadonlyMap<string, BuildingDef>;
  readonly recipes: ReadonlyMap<string, RecipeDef>;
  readonly drones: ReadonlyMap<string, DroneDef>;
  readonly enemies: ReadonlyMap<string, EnemyDef>;
  readonly contractTemplates: ReadonlyMap<string, ContractTemplateDef>;
  readonly factions: ReadonlyMap<string, FactionDef>;
  readonly fleet: FleetDef;
  readonly languages: ReadonlyMap<string, LanguageDef>;
  readonly utterances: ReadonlyMap<string, UtteranceDef>;
  /** Phrases needed for each fluency rank, ascending. */
  readonly fluency: readonly { readonly id: FluencyRank; readonly name: string; readonly phrases: number }[];
  readonly systems: ReadonlyMap<string, SystemDef>;
  readonly systemLinks: readonly (readonly [string, string])[];
  readonly tutorialSteps: readonly TutorialStepDef[];
  /** Just-in-time lessons after the onboarding (masterplan §06.3: one new concept at a time), in priority order. */
  readonly lessons: readonly LessonDef[];
  readonly missions: ReadonlyMap<string, MissionDef>;
  readonly supplies: ReadonlyMap<string, SupplyDef>;
  readonly newGame: NewGameDef;
  /** Dialogue portraits by speaker name (presentation only). */
  readonly portraits: ReadonlyMap<string, PortraitDef>;
  /** Convoys, defended zones and evasion runs that missions can start (content/scenarios.json). */
  readonly scenarios: ScenariosDef;
  /** Damage types, resistances, shields, heat, subsystems, sizes and editions (content/combat.json). */
  readonly combat: CombatRulesDef;
  /** Moving hazard bands and expeditions (content/expeditions.json). Dormant entries (a system not built yet) are left out. */
  readonly bands: ReadonlyMap<string, BandDef>;
  readonly expeditions: ReadonlyMap<string, ExpeditionDef>;
  /** Allied wings (content/expeditions.json `wings`, M8-ENGINE). */
  readonly wings: ReadonlyMap<string, WingDef>;
  /** Hull build plans and restoration (content/shipyard.json). */
  readonly shipyard: ShipyardDef;
  /** People, creatures and living growths (content/species.json): the sentient/non-sentient distinction. */
  readonly species: ReadonlyMap<string, SpeciesDef>;
  /** The Farwatch catalogue and the nests wild creatures live at (content/fauna.json). Dormant nests (a system not built yet) are left out. */
  readonly fauna: FaunaDef;
  /** Ancient vaults navigated by ship (content/vaults.json). Dormant ones are left out. */
  readonly vaults: ReadonlyMap<string, VaultDef>;
  /** Cockpit and terminal monitor themes for the menu sheets (content/monitors.json; presentation only). */
  readonly monitors: MonitorsDef;
  /** The player's pilot: faces, defaults, Random names and PIP's boot lines (content/pilot.json). */
  readonly pilot: PilotDef;
  /** Occasional encounters by area and the player's strength (content/random-encounters.json; absent = none). */
  readonly randomEncounters: RandomEncountersDef;
  /** Bespoke illustrations (M6-ART-WORLD, content/illustrations.json; presentation only, absent = none). */
  readonly illustrations: IllustrationsDef;
  /** Sigil sockets and where sigils are sold (M7-SIGILS-01, content/sigils.json; absent = no sockets). The sigils themselves are modules. */
  readonly sigils: SigilRulesDef;
  /** Ambient life by place (M7-WORLD-02, content/ambience.json; presentation only, absent = none). */
  readonly ambience: AmbienceDef;
  /** The five mastery goals (M8-ENDGAME E1a, content/mastery.json; empty until B2 fills it). */
  readonly mastery: MasteryDef;
  /** Passive standing discounts unlocked by flags (content/specialists.json; src/domain/specialists.ts). */
  readonly specialists: ReadonlyMap<string, SpecialistDef>;
  /** Liveries, titles, decals and monuments (content/cosmetics.json; src/domain/cosmetics.ts). */
  readonly cosmetics: CosmeticsDef;
  /** Elective events by id (M8-ENDGAME E1b, content/electives.json; src/domain/electives.ts; empty until B2 fills it). */
  readonly electives: ReadonlyMap<string, ElectiveDef>;
  /** The tier table, the first-clear bonus and the condition bonuses every elective shares (content/electives.json). */
  readonly electiveRules: ElectiveRulesDef;
}

// ---------- M8-ENDGAME E1b (docs/design/endgame-side-quests-2026-12.md §4.3, §9 "Code contracts") ----------

/** What an elective is, for the board, the conditions it offers and the mastery goals (`tierWin` reads `battle`). */
export type ElectiveTag = 'battle' | 'haul' | 'defence' | 'escort' | 'run' | 'rescue' | 'pacifist-ok';

/** A choice made at the board before the run (which claim, which flagship): its effects apply as their stage begins. */
export interface ElectiveOptionDef {
  readonly id: string;
  readonly label: string;
  /** The claim the option needs staked (null: none). */
  readonly requires: { readonly site: string | null };
  /** By stage id: effects applied when that stage begins (stage 0's at the start, after the elective's own start effects). */
  readonly effects: Readonly<Record<string, readonly Effect[]>>;
}

/**
 * The set-piece ids an elective owns (§8.1): the only hostiles tier scaling touches and the only outcome flags a new run
 * clears. The loader refuses a piece any mission, dialogue or expedition uses.
 */
export interface ElectivePiecesDef {
  readonly encounters: readonly string[];
  readonly convoys: readonly string[];
  readonly defences: readonly string[];
  readonly runs: readonly string[];
  readonly vaults: readonly string[];
  readonly landmarks: readonly string[];
}

/**
 * A replayable challenge picked at a board (src/domain/electives.ts). It runs its stages with the mission machinery
 * against its own progress (`GameState.electives.active`), never touching story flags.
 */
export interface ElectiveDef {
  readonly id: string;
  readonly name: string;
  readonly summary: string;
  /** The board's one line under the name (M8-ENDGAME B2, W1's words; U2 reads it). */
  readonly board: string;
  /** Why it is not open yet, in plain words (null: the generic refusal is enough). */
  readonly lockedText: string | null;
  /** What the recommended fit needs that its hull class and damage do not say, in plain words (null: nothing more). Words only. */
  readonly fitNote?: string | null;
  /** Stations whose Charter tab lists it (Dock Nine lists every elective as well). */
  readonly boards: readonly string[];
  /** Where it happens: the pacifist condition, escort-only's locked guns and the run's raids are judged here. */
  readonly sectors: readonly string[];
  readonly tags: readonly ElectiveTag[];
  /** Flags that must be set (every elective needs `charter.endgame`) and claims that must be staked. */
  readonly requires: { readonly flags: readonly string[]; readonly claims: number };
  readonly minutes: readonly [number, number];
  /** Its length's share of the tier's credits (800 to 1,200). */
  readonly payPermille: number;
  /** A recommended fit per tier (index 0 = tier 1): hull class and sustained damage per second. */
  readonly recommended: readonly { readonly hullClass: HullClass; readonly dps: number }[];
  readonly options: readonly ElectiveOptionDef[];
  /** The allied wing that joins at the start under the escort-only condition (null: escort-only is not offered). */
  readonly wing: string | null;
  /** The enemy sent as a tier's extra escorts beside an armed encounter (null: the boss phase's own escorts, else the encounter's enemy when it is no boss). */
  readonly escort: string | null;
  /** Applied at the start of every run, before the option's stage-0 effects (arms the first piece). */
  readonly startEffects: readonly Effect[];
  readonly pieces: ElectivePiecesDef;
  readonly stages: readonly MissionStageDef[];
}

/** One tier's danger and pay (§4.3 table). */
export interface ElectiveTierDef {
  /** Enemy hull: hostiles of the run take damage at 1000/hullPermille. */
  readonly hullPermille: number;
  readonly damagePermille: number;
  /** Extra escorts per armed encounter and extra enemies per wave. */
  readonly escorts: number;
  /** Haul targets (sell, buy, mine, produce, carry, trade, delivery objectives), rounded up. */
  readonly haulPermille: number;
  readonly credits: number;
  readonly goods: Readonly<Record<string, number>>;
}

export interface ElectiveRulesDef {
  /** Tiers 1 to 5 (index 0 = tier 1). */
  readonly tiers: readonly ElectiveTierDef[];
  /** The first clear of each tier of each elective pays its credits times this, once (1,500). */
  readonly firstClearPermille: number;
  /** Each condition's bonus on the credits, permille (max-threat 0: the tier's own pay). */
  readonly conditions: Readonly<Record<ElectiveCondition, number>>;
  /** Low-cost: credits spent during the run stay at or under this many times the tier. */
  readonly lowCostPerTier: number;
}

// ---------- M8-ENDGAME E1a (docs/design/endgame-side-quests-2026-12.md §4.4, §4.5, §9 "Code contracts") ----------

/** How a mastery part is measured (src/domain/mastery.ts `partStatus`). */
export type MasteryPartKind =
  | 'throughput' | 'capitalBuilt' | 'supplyChain' | 'hullsKnown' | 'hullsOwned' | 'tierWin' | 'capitalRecovered' | 'electiveWon'
  | 'sectorsSurveyed' | 'landmarksScanned' | 'catalogue' | 'highVolumeContract' | 'profitableRoutes' | 'turnover';

/**
 * A part's numbers (only those its kind reads; the loader fills the rest with these defaults):
 * `units` (throughput: processed units a minute, 100), `minutes` (throughput: minutes in a row, 5),
 * `hullClass` (capitalBuilt, capitalRecovered: 'C'), `systems` (supplyChain: 3), `permille` (hullsOwned: share of the
 * catalogue, 500 or 1000), `tier` and `tag` (tierWin: 5, 'battle'), `elective` (electiveWon), `count`
 * (profitableRoutes: 3), `credits` (turnover: 1,000,000).
 */
export interface MasteryParamsDef {
  readonly units: number;
  readonly minutes: number;
  readonly hullClass: HullClass;
  readonly systems: number;
  readonly permille: number;
  readonly tier: number;
  readonly tag: string;
  readonly elective: string | null;
  readonly count: number;
  readonly credits: number;
}

export interface MasteryPartDef {
  readonly id: string;
  readonly kind: MasteryPartKind;
  readonly params: MasteryParamsDef;
}

export interface MasteryGoalDef {
  readonly id: string;
  readonly name: string;
  readonly parts: readonly MasteryPartDef[];
}

export interface MasteryDef {
  readonly goals: readonly MasteryGoalDef[];
  /** The six relic sites the Explorer goal's `landmarksScanned` part reads (landmark ids). */
  readonly relicSites: readonly string[];
  /** The six specimens the Explorer goal's `catalogue` part reads (Farwatch catalogue entry ids). */
  readonly specimens: readonly string[];
}

/** Where a specialist's discount (or bonus) applies (src/domain/specialists.ts; read at nine sites). */
export type SpecialistKind = 'fleetMining' | 'towFee' | 'restoreParts' | 'restoreTime' | 'assembly' | 'hullPrice' | 'repair' | 'fuelPrice' | 'brokerage';

export interface SpecialistEffectDef {
  readonly kind: SpecialistKind;
  /** 500 to 1500: what the rule's number is multiplied by, in permille (a discount below 1000, a bonus above). */
  readonly permille: number;
  /** Only for hulls of this class (tow, restore, hull price); null for every hull. */
  readonly hullClass: HullClass | null;
}

export interface SpecialistDef {
  readonly id: string;
  readonly name: string;
  readonly unlockedBy: string;
  readonly effects: readonly SpecialistEffectDef[];
  readonly description: string;
}

export interface LiveryDef {
  readonly id: string;
  readonly name: string;
  /** null: always unlocked. */
  readonly unlockedBy: string | null;
  /** Palette ramp to palette ramp, applied by the renderer (A1). */
  readonly swaps: Readonly<Record<string, string>>;
}

export interface TitleDef {
  readonly id: string;
  readonly name: string;
  readonly unlockedBy: string;
}

export interface DecalDef {
  readonly id: string;
  readonly name: string;
  readonly sprite: string;
  readonly unlockedBy: string;
}

export interface MonumentDef {
  readonly id: string;
  readonly name: string;
  readonly sprite: string;
  readonly unlockedBy: string;
  /** Its place by the first claim's rock (0 to 5). */
  readonly slot: number;
}

export interface CosmeticsDef {
  readonly liveries: ReadonlyMap<string, LiveryDef>;
  readonly titles: ReadonlyMap<string, TitleDef>;
  readonly decals: ReadonlyMap<string, DecalDef>;
  readonly monuments: ReadonlyMap<string, MonumentDef>;
}

/**
 * Ambient life (M7-WORLD-02, content/ambience.json; format in docs/design/living-world/AMBIENCE_FORMAT.md). Presentation
 * data: the simulation never reads it, and nothing in it changes the game. Three channels of words and one of sound:
 * - `overheard`: an exchange between unnamed people, by role ("dock worker"), on a station's port board while docked;
 * - `notice`: printed port-board or public-address text at a station;
 * - `radio`: captioned traffic heard in flight in a sector, from a named source ("Dock Nine traffic");
 * - `sounds`: a sparse pool of one-shot cues heard in flight in a sector (a location's signature).
 */
export type AmbienceKind = 'overheard' | 'notice' | 'radio';
/** Knowledge tiers (docs/design/living-world/CANON_LEDGER.md). Anything but `public` names the gate that reveals it. */
export type SpoilerTier = 'public' | 'specialist' | 'contested' | 'rumour' | 'author-only';

export interface AmbienceLineDef {
  /** Who says it, as a role, never a name ("dock worker", "traffic control"). */
  readonly role: string;
  readonly text: string;
}

/** When an entry may be picked: every listed flag and finished mission, none of the forbidden ones, inside the chapters. */
export interface AmbienceGateDef {
  readonly flags: readonly string[];
  readonly missions: readonly string[];
  readonly notFlags: readonly string[];
  readonly notMissions: readonly string[];
  readonly minChapter: number;
  /** Null: no upper chapter. */
  readonly maxChapter: number | null;
}

/** What reveals a non-public entry: a chapter reached, a mission finished or a flag set (one of them). */
export type AmbienceRevealDef = { readonly chapter: number } | { readonly mission: string } | { readonly flag: string };

export interface AmbienceEntryDef {
  readonly id: string;
  readonly kind: AmbienceKind;
  /** A station id (`overheard`, `notice`) or a sector id (`radio`). */
  readonly location: string;
  /** A notice's heading ("Port notice"); empty for the other kinds. */
  readonly title: string;
  /** A radio line's caption label ("Dock Nine traffic"); empty for the other kinds. */
  readonly source: string;
  /** One line for a notice; 1-4 for an exchange; 1-3 for radio. Said in order, as one exchange, never split. */
  readonly lines: readonly AmbienceLineDef[];
  readonly gate: AmbienceGateDef;
  readonly spoiler: SpoilerTier;
  /** The gate that reveals a non-public entry (null for public ones); the entry's own gate must include it. */
  readonly reveal: AmbienceRevealDef | null;
  /** Relative chance among the eligible entries (1-10). */
  readonly weight: number;
  /** Game seconds before the same entry may come again. */
  readonly cooldownSeconds: number;
  /** At most once per visit (a dock, or a stay in a sector). */
  readonly oncePerVisit: boolean;
}

/** A sector's signature sound: one cue from the pool at a time, `gapSeconds` apart, at `level` of the Ambience volume. */
export interface AmbienceSoundDef {
  readonly sector: string;
  readonly cues: readonly string[];
  readonly gapSeconds: readonly [number, number];
  readonly level: number;
}

export interface AmbienceDef {
  readonly entries: ReadonlyMap<string, AmbienceEntryDef>;
  /** Entries by location id, in file order. */
  readonly byLocation: ReadonlyMap<string, readonly AmbienceEntryDef[]>;
  /** Signature sounds by sector id. */
  readonly sounds: ReadonlyMap<string, AmbienceSoundDef>;
  /**
   * A sector's radio pace (M7-WORLD-04, `radioPace`): silence's share at each radio opportunity, against the eligible
   * lines' weights summed. Absent: the default (1, about half quiet). A quiet place (the Broken Armada) sets more.
   */
  readonly radioQuiet: ReadonlyMap<string, number>;
}

/**
 * Which bespoke illustration belongs to what (M6-ART-WORLD, content/illustrations.json). Presentation data: the
 * simulation never reads it. Art ids name images (and fonts) in the compiled art registry.
 */
export interface IllustrationsDef {
  /** Station id -> its dock backdrop (`scene.dock.<name>`), shown behind the docked screens. */
  readonly dockBackdrops: ReadonlyMap<string, string>;
  /** Resource id -> its item illustration (`item.<name>`, 64x64), shown in item details. */
  readonly items: ReadonlyMap<string, string>;
  /** Species id (a people) -> its field-guide plate (`plate.<name>`, 128x128), shown in the Codex. */
  readonly plates: ReadonlyMap<string, string>;
  /** Glyph fonts: what each one writes (a language and the peoples who speak it, or a vault's relic glyphs). */
  readonly fonts: readonly GlyphFontDef[];
}

export interface GlyphFontDef {
  /** Registry id `font.<name>`. */
  readonly font: string;
  /** CSS font family the runtime registers it under. */
  readonly family: string;
  readonly language: string | null;
  /** Peoples whose translator garble is drawn in it. */
  readonly species: readonly string[];
  readonly vault: string | null;
}

/**
 * What a random encounter is (M6-WORLD-02): a raid, a trader in trouble, a salvage find or a wild creature; an old
 * Meridian machine waking (`machine`, M8-ENGINE: sends constructs) or a coalition checkpoint hailing you
 * (`checkpoint`, M8-ENGINE: nobody hostile, nothing to take; it is announced and that is all).
 */
export type RandomEncounterKind = 'raiders' | 'distress' | 'salvage' | 'creature' | 'machine' | 'checkpoint';

/** Who turns up for a player of at least `minTier` strength, and what clearing them pays (wing kills pay no bounty). */
export interface RandomLineupDef {
  readonly minTier: number;
  readonly enemies: readonly string[];
  readonly reward: number;
}

export interface RandomEncounterDef {
  readonly id: string;
  readonly kind: RandomEncounterKind;
  /** Relative chance among the entries that can happen where the player is. */
  readonly weight: number;
  readonly systems: readonly string[];
  /** Only in sectors without a station (the frontier). */
  readonly frontierOnly: boolean;
  /** Only while this flag is set (M8-ENGINE); null = always. */
  readonly requires: string | null;
  /** Hostile kinds: one lineup per strength tier, the strongest that fits is sent; none fits, nothing comes. */
  readonly lineups: readonly RandomLineupDef[];
  /** Salvage: credits, and units of the sector's commonest field resource. */
  readonly find: { readonly credits: number; readonly fieldUnits: number } | null;
  /** PIP's line when it happens (the toast and the log). */
  readonly announce: string;
  /** PIP's line when it is over, with `{credits}` (hostile kinds: cleared; salvage: taken); null says nothing more. */
  readonly done: string | null;
}

/** The player's strength (src/domain/random-encounters.ts `playerStrength`): hull class, guns and chapter, as points. */
export interface RandomStrengthDef {
  readonly classPoints: Readonly<Record<HullClass, number>>;
  /** One point per this much nominal weapon damage per second, up to `maxDpsPoints`. */
  readonly dpsPerPoint: number;
  readonly maxDpsPoints: number;
  /** One point per this many chapters past the first. */
  readonly chaptersPerPoint: number;
  /** The least score for tier 2, 3, ... (tier 1 is everything below the first). */
  readonly tierFrom: readonly number[];
}

export interface RandomEncountersDef {
  /** Time is cut into windows this long; at most one encounter per window, never in two windows running. */
  readonly windowSeconds: number;
  /** The chance a window rolls an encounter, in permille. */
  readonly chancePermille: number;
  /** Nothing hostile starts within this distance of a station's centre. */
  readonly stationClearance: number;
  /** Hostiles come in this far from the ship. */
  readonly spawnDistance: number;
  /** A salvage find drifts this long before it is gone. */
  readonly findSeconds: number;
  /** Flying this close to a find takes it aboard. */
  readonly pickupRadius: number;
  readonly strength: RandomStrengthDef;
  readonly encounters: ReadonlyMap<string, RandomEncounterDef>;
}
