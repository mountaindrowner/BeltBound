import { z } from 'zod';
import { expandEditions } from './editions.ts';
import { checkWildEnemies, loadFauna, loadVaults } from './wilds.ts';
import { loadMonitors } from './monitors.ts';
import { loadPilot } from './pilot.ts';
import { loadRandomEncounters } from './random-encounters.ts';
import { loadIllustrations } from './illustrations.ts';
import { loadAmbience } from './ambience.ts';
import { loadSigils, withSigilShops, withSockets } from './sigils.ts';
import { enemyArcs, withHullArcs } from './hull-arcs.ts';
import { withHullTurning } from './hull-turning.ts';
import { arcsSpan, intersectArcs } from '../domain/arc-set.ts';
import { pageCount } from '../application/text-layout.ts';
import { berthProblems } from '../domain/docking.ts';
import { insideNet } from '../domain/edge.ts';
import { stageSectors } from '../domain/missions.ts';
import { ASTEROID_KINDS } from '../domain/sector.ts';
import { COACH_TARGETS, LESSON_CONDITIONS, MAX_CLAIM_SLOTS, type BandDef, type CosmeticsDef, type ElectiveDef, type ElectiveRulesDef, type FaunaDef, type MasteryDef, type MasteryParamsDef, type ModulePlanDef, type SpecialistDef, type ExpeditionDef, type WingDef, type HullBillDef, type HullClass, type HullPlanDef, type ShipyardDef, type CombatRulesDef, type TypeTable, type BuildingDef, type Content, type Effect, type LessonDef, type MissionDef, type PortraitDef, type SupplyDef, type ContractTemplateDef, type FactionDef, type FleetDef, type FluencyRank, type LanguageDef, type UtteranceDef, type DroneDef, type EnemyDef, type ConvoyDef, type DefenceDef, type RunDef, type ScenariosDef, type SystemDef, type DialogueDef, type HullDef, type ModuleDef, type RecipeDef, type ResourceDef, type SectorDef, type SpeciesDef, type StationDef, type TutorialStepDef, type WeaponDef } from '../domain/content-types.ts';

/**
 * Parse and cross-check raw content JSON. Used at boot, by tests and by
 * `npm run validate:content`. Content is data only: nothing here is evaluated.
 */
const id = (prefix: string) => z.string().regex(new RegExp(`^${prefix}\\.[a-z0-9]+([.-][a-z0-9]+)*$`));
const quantity = z.number().int().min(0).max(1_000_000);
const flagKey = z.string().regex(/^[a-z0-9.-]+$/);
/** A content lock: a flag that opens something, and the sentence the player sees until then. */
const lock = z.strictObject({ flag: flagKey, lockedText: z.string().min(1).max(160) }).nullable().default(null);

const resourceSchema = z.strictObject({ id: id('resource'), name: z.string().min(1), referencePrice: z.number().int().min(1), hardnessPermille: z.number().int().min(100).max(2000), protected: z.boolean(), kind: z.enum(['raw', 'processed']), asteroidSprite: z.string().regex(/^asteroid\.[a-z-]+$/), organism: id('species').nullable().default(null) });
const slotType = z.enum(['mining', 'weapon', 'utility']);
const damageType = z.enum(['kinetic', 'energy', 'ion', 'explosive']);
const permille = z.number().int().min(0).max(1000);

/**
 * The flight HUD's objective chip (M5-HUD-01): a few words of its own (the chip adds the count and the way), never a
 * cut-down sentence. Optional in the schema so new content still loads (the chip then falls back to the kind's words);
 * tests/unit/hud-text.test.ts holds every shipped objective, route, tutorial step and boss telegraph to having one.
 */
export const HUD_SHORT_MAX = 24;
/** A route's word or two for the chip ("Hunt or Calm"). */
export const ROUTE_SHORT_MAX = 12;
/** The flight HUD's boss warning banner (M5-HUD-01). */
export const BANNER_MAX = 28;
const hudShort = (max: number) => z.string().min(2).max(max).regex(/^[^{}:\n]+$/, 'a few plain words: no placeholders, colons or line breaks').nullable().default(null);
/** Resistance by damage type in permille; types left out resist nothing. */
const typeTable = z.strictObject({ kinetic: permille.default(0), energy: permille.default(0), ion: permille.default(0), explosive: permille.default(0) }).default({ kinetic: 0, energy: 0, ion: 0, explosive: 0 });
/**
 * A gun. The M4-13 fields default to the M4-09c behaviour (kinetic, no heat, always on target, continuous fire),
 * so enemy weapons and turrets written before damage types keep their numbers.
 */
const weaponSchema = z.strictObject({
  dps: z.number().int().min(1).max(500),
  range: z.number().int().min(20).max(2000),
  hullPermille: z.number().int().min(100).max(3000),
  shieldPermille: z.number().int().min(100).max(3000),
  disablePermille: z.number().int().min(0).max(5000),
  type: damageType.default('kinetic'),
  heatPerSecond: z.number().int().min(0).max(60).default(0),
  trackingPermille: z.number().int().min(100).max(1000).default(1000),
  cadenceTicks: z.number().int().min(1).max(300).default(1),
  missile: z.strictObject({ speed: z.number().int().min(60).max(800), lifeSeconds: z.number().int().min(1).max(10) }).nullable().default(null),
  /**
   * Its share of shots on a target holding course, permille (M6-COMBAT-04). Every gun states it; a missile rack never
   * does (missiles home: point defence and the phase screen are their counters) and is given 1000. The accuracy
   * rule's floor and ceiling are checked against content/combat.json after parsing.
   */
  accuracyPermille: z.number().int().min(100).max(1000).optional(),
  /**
   * How fast its shots fly, units a second (M7-COMBAT-PROJECTILES, src/domain/shots.ts). Every gun module states it
   * (checked after parsing); a hostile gun may leave it out and fly at content/combat.json `projectiles.hostileSpeed`.
   * A missile rack never does: its missiles fly at `missile.speed`.
   */
  shotSpeed: z.number().int().min(60).max(1000).optional(),
})
  .superRefine((w, ctx) => {
    if (w.missile !== null && w.shotSpeed !== undefined) ctx.addIssue({ code: 'custom', path: ['shotSpeed'], message: 'a missile rack flies its missiles (missile.speed), not shots' });
    if (w.missile === null && w.accuracyPermille === undefined) ctx.addIssue({ code: 'custom', path: ['accuracyPermille'], message: 'every gun states its accuracy (accuracyPermille, M6-COMBAT-04)' });
    if (w.missile !== null && w.accuracyPermille !== undefined) ctx.addIssue({ code: 'custom', path: ['accuracyPermille'], message: 'a missile rack homes and has no accuracy' });
  })
  .transform((w) => ({ ...w, accuracyPermille: w.accuracyPermille ?? 1000 }));
const editionId = z.enum(['efficient', 'heavy', 'precision']);
const moduleSchema = z.strictObject({
  id: id('module'),
  name: z.string().min(1),
  slotType,
  power: quantity,
  price: quantity,
  size: z.enum(['S', 'M', 'L']).default('S'),
  unique: z.boolean().default(false),
  kit: z.string().regex(/^kit\.[a-z0-9.-]+$/).nullable().default(null),
  editions: z.array(editionId).max(3).default([]),
  effects: z.strictObject({
    miningRateMilli: quantity.optional(),
    cargo: z.number().int().optional(),
    speedPercent: z.number().int().min(-60).max(100).optional(),
    scanRange: quantity.optional(),
    weapon: weaponSchema.optional(),
    boarding: quantity.optional(),
    heatPerSecond: z.number().int().min(0).max(60).optional(),
    shield: z.strictObject({ capacity: z.number().int().min(1).max(2000), rechargeBonusPermille: z.number().int().min(0).max(1000).default(0), delayCutPermille: z.number().int().min(0).max(800).default(0) }).optional(),
    armour: z.strictObject({ hull: z.number().int().min(0).max(2000), armourPermille: permille, resist: typeTable }).optional(),
    adaptive: z.strictObject({ maxPermille: permille, perSecondPermille: z.number().int().min(1).max(1000) }).optional(),
    pointDefence: z.strictObject({ range: z.number().int().min(20).max(400), everyTicks: z.number().int().min(3).max(120) }).optional(),
    cooling: z.number().int().min(1).max(60).optional(),
    phase: z.strictObject({ seconds: z.number().int().min(1).max(10), cooldownSeconds: z.number().int().min(5).max(120), heat: z.number().int().min(0).max(60) }).optional(),
    // M8-ENDGAME E1a: adds to the hull's power budget (the legacy core).
    powerBonus: z.number().int().min(1).max(40).optional(),
  }),
  description: z.string().min(1),
});
const coolingSchema = z.strictObject({ active: z.number().int().min(0).max(100), idle: z.number().int().min(0).max(100) });
const editionRuleSchema = z.strictObject({ name: z.string().min(1).max(20), line: z.string().min(1).max(100), primaryPermille: z.number().int().min(500).max(1500), powerPermille: z.number().int().min(500).max(1500), heatPermille: z.number().int().min(500).max(1500), massPermille: z.number().int().min(500).max(1500), precisionPermille: z.number().int().min(500).max(1500), cadencePermille: z.number().int().min(500).max(1500), pricePermille: z.number().int().min(500).max(2000) });
/** A firing arc: centre in degrees from the nose (clockwise), whole width in degrees (M6-COMBAT-01). */
const arcSchema = z.strictObject({ centre: z.number().int().min(-180).max(180), width: z.number().int().min(1).max(360) });
/**
 * A mount kind (M6-COMBAT-05): `arcs` is the reach every gun on it always has (M6-COMBAT-01's arcs, and the whole reach
 * of hired escorts and creatures); `cap` is the widest it may swivel where its hardpoint's line of fire clears the hull
 * (content/hull-arcs.json). No cap: the arcs are the cap.
 */
const mountRuleSchema = z.strictObject({ name: z.string().min(1).max(24), arcs: z.array(arcSchema).min(1).max(4), cap: z.array(arcSchema).min(1).max(4).optional(), tracks: z.boolean() });
const mountKind = z.enum(['fixed', 'port', 'starboard', 'turret', 'main', 'broadside', 'omni']);
const combatSchema = z.strictObject({
  note: z.string().optional(),
  damageTypes: z.array(z.strictObject({ id: damageType, name: z.string().min(1).max(20), short: z.string().min(2).max(4), summary: z.string().min(1).max(120) })).length(4),
  caps: z.strictObject({ typeResistPermille: permille, armourPermille: permille, mitigationPermille: permille }),
  shields: z.strictObject({ rechargePermillePerSecond: z.number().int().min(1).max(500), delaySeconds: z.number().int().min(0).max(30) }),
  heat: z.strictObject({
    max: z.literal(100),
    softAt: z.number().int().min(1).max(99),
    softOutputPermille: permille,
    lockSeconds: z.number().int().min(0).max(20),
    resumeBelow: z.number().int().min(0).max(99),
    cooling: z.strictObject({ S: coolingSchema, M: coolingSchema, H: coolingSchema, C: coolingSchema }),
  }),
  subsystems: z.strictObject({ everyHullPermille: z.number().int().min(50).max(1000), playerSeconds: z.number().int().min(1).max(30), enemySeconds: z.number().int().min(1).max(30), order: z.array(z.enum(['engines', 'weapons', 'shields'])).min(1).max(3), enginesSpeedPermille: permille, enginesThrustPermille: permille }),
  tracking: z.strictObject({ smallRadius: z.number().int().min(1).max(100), largeRadius: z.number().int().min(2).max(400) }),
  accuracy: z
    .strictObject({ evSmallPermille: permille, evLargePermille: permille, fullCrossing: z.number().int().min(10).max(1000), rangeNearPermille: z.number().int().min(100).max(3000), rangeFarPermille: z.number().int().min(100).max(3000), floorPermille: z.number().int().min(0).max(1000), ceilingPermille: z.number().int().min(100).max(1000), playerReferencePermille: z.number().int().min(0).max(500) })
    .refine((a) => a.floorPermille <= a.ceilingPermille && a.evLargePermille <= a.evSmallPermille, 'accuracy: floor at most the ceiling, small ships at least as evasive as large ones'),
  sizes: z.strictObject({ S: z.array(z.enum(['S', 'M', 'L'])).min(1), M: z.array(z.enum(['S', 'M', 'L'])).min(1), H: z.array(z.enum(['S', 'M', 'L'])).min(1), C: z.array(z.enum(['S', 'M', 'L'])).min(1) }),
  editions: z.strictObject({ efficient: editionRuleSchema, heavy: editionRuleSchema, precision: editionRuleSchema }),
  mounts: z.strictObject({ fixed: mountRuleSchema, port: mountRuleSchema, starboard: mountRuleSchema, turret: mountRuleSchema, main: mountRuleSchema, broadside: mountRuleSchema, omni: mountRuleSchema }),
  /** Shots in flight (M7-COMBAT-PROJECTILES, src/domain/shots.ts): the reach past a gun's range, the damage left at the reach, the hostile shot speed. */
  projectiles: z.strictObject({ note: z.string().optional(), reachPermille: z.number().int().min(1000).max(3000), falloffFloorPermille: z.number().int().min(0).max(1000), hostileSpeed: z.number().int().min(60).max(1000) }),
});
/** What a held rock of one size does to the flight (M7-WORLDBREAKER-02): permille of top speed and of the turn rate. */
const gripCarry = z.strictObject({ speedPermille: z.number().int().min(100).max(1000), turnPermille: z.number().int().min(100).max(1000) });
/** A hull's rock jaws (M7-WORLDBREAKER-02, `HullDef.grip`): heavier rocks never weigh less on the flight than lighter ones. */
const gripSchema = z
  .strictObject({
    largest: z.enum(['small', 'medium', 'large']),
    reach: z.number().int().min(1).max(200),
    grabSpeed: z.number().int().min(1).max(100),
    aheadDegrees: z.number().int().min(10).max(90),
    heatPerSecond: z.number().int().min(0).max(50),
    damagePerUnit: z.number().int().min(1).max(100),
    breakPermille: z.number().int().min(100).max(1000),
    carry: z.strictObject({ small: gripCarry, medium: gripCarry, large: gripCarry }),
  })
  .refine((g) => g.carry.small.speedPermille >= g.carry.medium.speedPermille && g.carry.medium.speedPermille >= g.carry.large.speedPermille && g.carry.small.turnPermille >= g.carry.medium.turnPermille && g.carry.medium.turnPermille >= g.carry.large.turnPermille, 'grip: a heavier rock must not weigh less on the flight');
/** How a gun kit docks on the hull (M6-HARDPOINTS-04, `HullSlotDef.seat`). */
const kitSeat = z.strictObject({ on: z.enum(['port', 'starboard', 'fore', 'top']), hand: z.enum(['right', 'centre']).optional(), plate: z.enum(['short', 'tip']).optional() });
const hullSchema = z.strictObject({
  id: id('hull'),
  name: z.string().min(1),
  manufacturer: z.string().regex(/^[a-z-]+$/),
  role: z.enum(['common', 'industrial', 'raider', 'military']),
  class: z.enum(['S', 'M', 'H', 'C']),
  acquisition: z.discriminatedUnion('kind', [z.strictObject({ kind: z.literal('shop') }), z.strictObject({ kind: z.enum(['story', 'capture']), how: z.string().min(1).max(160) })]).default({ kind: 'shop' }),
  sprite: z.string().min(1),
  price: quantity,
  description: z.string().min(1),
  spriteByModule: z.record(id('module'), z.string().min(1)).default({}),
  collisionRadius: z.number().positive(),
  base: z.strictObject({ cargo: quantity, power: quantity, hull: z.number().int().min(1).max(100_000), shield: z.number().int().min(0).max(100_000), speed: z.number().positive().max(400) }),
  slots: z.array(z.strictObject({ id: z.string().regex(/^[a-z]+-\d+$/), type: slotType, mount: z.enum(['fixed', 'port', 'starboard', 'turret', 'main']).optional(), at: z.tuple([z.number().int().min(-200).max(200), z.number().int().min(-200).max(200)]).optional(), seat: kitSeat.optional() })).min(1),
  /** Extra spots (M6-HARDPOINTS-01): planned hardpoints a shipyard could fit later. Not purchasable yet. */
  extraMounts: z.array(z.strictObject({ id: z.string().regex(/^extra-\d+$/), mount: z.enum(['fixed', 'port', 'starboard', 'turret']), at: z.tuple([z.number().int().min(-200).max(200), z.number().int().min(-200).max(200)]), size: z.enum(['S', 'M', 'L']), seat: kitSeat.optional() })).max(12).default([]),
  /** Side thrusters (M6-COMBAT-04): STRAFE's kick across the nose (units a second) and its wait. Absent = none. */
  strafe: z.strictObject({ kick: z.number().int().min(20).max(300), cooldownSeconds: z.number().min(0.5).max(20) }).nullable().default(null),
  /** Rock jaws (M7-WORLDBREAKER-02, src/domain/cradle.ts). Absent = none. */
  grip: gripSchema.nullable().default(null),
  /**
   * The hull's own rule (M7-ROSTER-02-BELL, `HullDef.ownRule`): at most one per hull (one field), and it must change
   * something (a quicker deep scan, a quarter of the time at the quickest). Absent = none.
   */
  ownRule: z.discriminatedUnion('kind', [z.strictObject({ kind: z.literal('quick-deep-scan'), scanPermille: z.number().int().min(250).max(999) })]).nullable().default(null),
});
const weighted = z.array(z.strictObject({ resource: id('resource'), weight: z.number().int().min(1) })).min(1);
const sectorSchema = z.strictObject({
  id: id('sector'),
  name: z.string().min(1),
  system: id('system'),
  background: z.string().min(1),
  description: z.string().min(1).max(300),
  resourcesNote: z.string().min(1).max(160),
  threatNote: z.string().min(1).max(160),
  gates: z.array(z.strictObject({ id: id('gate'), name: z.string().min(1), x: z.number(), y: z.number(), fuel: z.number().int().min(0).max(10).default(0), to: z.strictObject({ sector: id('sector'), gate: id('gate') }), requires: lock })).default([]),
  chatter: z.strictObject({ utterance: id('utterance'), teaches: z.strictObject({ language: id('language'), phrase: z.string() }) }).nullable().default(null),
  hazards: z.array(z.strictObject({ id: id('hazard'), name: z.string().min(1).max(40), kind: z.literal('heat'), x: z.number(), y: z.number(), radius: z.number().positive().max(2000), damagePerSecond: z.number().int().min(1).max(200) })).default([]),
  landmarks: z
    .array(
      z.strictObject({
        id: id('landmark'),
        name: z.string().min(1),
        kind: z.enum(['wreck', 'ruin']),
        sprite: z.string().min(1),
        rotation: z.number(),
        x: z.number(),
        y: z.number(),
        collisionRadius: z.number().min(0).default(0),
        description: z.string().min(1).max(200),
        salvage: z.strictObject({ credits: z.number().int().min(0).max(100_000), cargo: z.record(id('resource'), z.number().int().min(1).max(500)) }).nullable().default(null),
        teaches: z.strictObject({ language: id('language'), phrase: z.string() }).nullable().default(null),
        recover: z.strictObject({ hull: id('hull'), conditionPermille: z.number().int().min(100).max(1000), station: id('station'), credits: z.number().int().min(0).max(1_000_000) }).nullable().default(null),
        rescue: z.strictObject({ item: id('resource'), station: id('station') }).nullable().default(null),
        // M7-ALIEN-01: an alien field round the landmark (src/domain/alien-field.ts); the Quor chord field only so far.
        alienField: z.strictObject({ people: z.literal('quor'), beatSeconds: z.number().min(1).max(20), phase: z.number().min(0).max(1), reach: z.number().int().min(60).max(1200) }).nullable().default(null),
        // M8-ENDGAME E1a: shown only once `showWith` is set, hidden once `hideWith` is set (src/domain/world.ts `landmarkShown`).
        showWith: flagKey.nullable().default(null),
        hideWith: flagKey.nullable().default(null),
      }),
    )
    .default([]),
  seed: z.number().int(),
  halfWidth: z.number().int().positive(),
  halfHeight: z.number().int().positive(),
  // M6-WORLD-01: the wilds band past the beacon net (src/domain/edge.ts). `opensWith` is reserved for later wild zones.
  edge: z.strictObject({ depth: z.number().int().min(200).max(800), opensWith: flagKey.nullable() }),
  start: z.strictObject({ x: z.number(), y: z.number() }),
  miningRange: z.number().positive(),
  stations: z.array(
    z.strictObject({
      id: id('station'),
      name: z.string().min(1),
      // M7-SANCTUM-01: a sigil sanctum is a station entry of its own kind, with its keeper's words.
      kind: z.enum(['station', 'sanctum']).default('station'),
      sanctum: z
        .strictObject({ keeper: z.string().min(1).max(40), role: z.string().min(1).max(40), species: id('species'), hail: z.string().min(1).max(160), bench: z.string().min(1).max(240), about: z.string().min(1).max(320) })
        .nullable()
        .default(null),
      x: z.number(),
      y: z.number(),
      collisionRadius: z.number().positive(),
      sprite: z.string().min(1),
      dockRadius: z.number().positive(),
      // Drawn at this whole multiple of its sprite (M6-WORLD-02: stations larger); collisionRadius is the drawn size.
      scale: z.number().int().min(1).max(3).default(1),
      market: z.record(id('resource'), z.strictObject({ target: z.number().int().min(1), stock: quantity })),
      moduleShop: z.array(id('module')),
      repairPricePerHull: z.number().int().min(0).max(1000),
      hangar: z.array(id('hull')).default([]),
      brokerPercent: z.number().int().min(0).max(100).default(40),
      faction: id('faction').default('faction.belt-union'),
      contracts: z.strictObject({ size: z.number().int().min(1).max(6), templates: z.array(id('contract')).min(1) }).nullable().default(null),
      language: id('language').nullable().default(null),
      hail: id('utterance').nullable().default(null),
      phrasebook: z.strictObject({ name: z.string().min(1).max(40), language: id('language'), phrases: z.array(z.string()).min(1).max(12), price: z.number().int().min(1).max(100_000) }).nullable().default(null),
      contractLessons: z.array(z.strictObject({ language: id('language'), phrase: z.string(), after: z.number().int().min(1).max(100) })).default([]),
      brokerage: z
        .strictObject({ permille: z.number().int().min(0).max(300), reductions: z.array(z.strictObject({ flag: flagKey, permille: z.number().int().min(0).max(300), label: z.string().min(1).max(60) })).max(4).default([]) })
        .default({ permille: 0, reductions: [] }),
      restricted: z
        .strictObject({ goods: z.array(id('resource')).default([]), modules: z.array(id('module')).default([]), hulls: z.array(id('hull')).default([]), permit: flagKey, minStanding: z.number().int().min(-100).max(100), lockedText: z.string().min(1).max(160) })
        .nullable()
        .default(null),
      // M7-STATION-PILOT (docs/design/stations/README.md): more hull circles, the berths, the field's old clearing.
      hull: z.array(z.strictObject({ x: z.number(), y: z.number(), r: z.number().positive().max(400) })).max(32).default([]),
      berths: z
        .array(
          z.strictObject({
            id: id('berth'),
            name: z.string().min(1).max(24),
            kind: z.enum(['hangar', 'bay', 'clamp', 'lane']),
            classes: z.array(z.enum(['S', 'M', 'H', 'C'])).min(1).max(4),
            x: z.number(),
            y: z.number(),
            heading: z.number().min(-Math.PI).max(Math.PI),
            mouthX: z.number(),
            mouthY: z.number(),
            captureRadius: z.number().min(8).max(80),
            takesRock: z.boolean().default(false),
            // 160 like the sanctum and patrol hails (M7-WORLD-07: Rill's sung pier hails and her after line run to 144); the toast shows `short`.
            hail: z.strictObject({ text: z.string().min(1).max(160), short: z.string().min(1).max(34) }).nullable().default(null),
            exit: z.strictObject({ x: z.number(), y: z.number() }).nullable().default(null),
          }),
        )
        .max(16)
        .default([]),
      fieldLayout: z.strictObject({ x: z.number(), y: z.number(), r: z.number().positive() }).nullable().default(null),
    }),
  ),
  claimSites: z.array(
    z.strictObject({
      id: id('site'),
      name: z.string().min(1),
      claimedName: z.string().min(1),
      sprite: z.string().min(1),
      x: z.number(),
      y: z.number(),
      collisionRadius: z.number().positive(),
      manageRadius: z.number().positive(),
      baseStorage: quantity,
      starterGrants: z.record(id('building'), z.number().int().min(1).max(9)),
      sockets: z.array(z.strictObject({ x: z.number().int(), y: z.number().int() })).min(1).max(24),
      requires: lock,
    }),
  ).default([]),
  threat: z.strictObject({ enemies: z.array(id('enemy')).min(1), firstDelaySeconds: z.number().int().min(0), intervalSeconds: z.number().int().min(30), safeRadius: z.number().positive(), spawnDistance: z.number().positive() }).nullable().default(null),
  contacts: z.array(z.strictObject({ id: id('contact'), name: z.string().min(1), sprite: z.string().min(1), x: z.number(), y: z.number(), heading: z.number(), collisionRadius: z.number().positive(), talkRadius: z.number().positive(), dialogue: id('dialogue'), appearsWith: flagKey.nullable().default(null), leavesWith: flagKey.nullable().default(null), species: z.array(id('species')).min(1).max(4) })),
  fixedAsteroids: z.array(z.strictObject({ kind: z.enum(['small', 'medium', 'large']), x: z.number(), y: z.number(), resource: id('resource'), yield: z.number().int().min(1) })),
  field: z.strictObject({
    count: quantity,
    clearRadius: z.number().min(0),
    yieldMin: z.number().int().min(1),
    yieldMax: z.number().int().min(1),
    resources: weighted,
    clusters: z.array(z.strictObject({ id: id('cluster'), name: z.string().min(1), x: z.number(), y: z.number(), radius: z.number().positive(), count: quantity, yieldPercent: z.number().int().min(10).max(1000), resources: weighted })).default([]),
    clearings: z.array(z.strictObject({ id: id('clearing'), name: z.string().min(1).max(40), x: z.number(), y: z.number(), radius: z.number().positive().max(2000) })).default([]),
  }),
});
const buildingSchema = z.strictObject({
  id: id('building'),
  name: z.string().min(1),
  sprite: z.string().min(1),
  cost: z.strictObject({ credits: quantity, materials: z.record(id('resource'), z.number().int().min(1)) }),
  power: z.number().int().min(-1000).max(1000),
  storage: quantity,
  machine: z.string().regex(/^[a-z-]+$/).nullable(),
  drones: z.number().int().min(0).max(8).default(0),
  description: z.string().min(1),
  requires: lock,
  fuel: z.strictObject({ resource: id('resource'), units: z.number().int().min(1).max(20), seconds: z.number().int().min(30).max(3600), offline: z.boolean().default(false) }).nullable().default(null),
  turret: z.strictObject({ dps: z.number().positive().max(200), range: z.number().positive().max(800), hullPermille: z.number().int().min(0).max(3000), shieldPermille: z.number().int().min(0).max(3000) }).nullable().default(null),
  shield: z.strictObject({ radius: z.number().positive().max(800), reductionPermille: z.number().int().min(1).max(750) }).nullable().default(null),
  trade: z.strictObject({ cargo: z.number().int().min(1).max(500), loadSeconds: z.number().int().min(0).max(120), sameSector: z.number().int().min(1).max(600), perGate: z.number().int().min(1).max(600) }).nullable().default(null),
  shipyard: z.strictObject({ queue: z.number().int().min(1).max(6) }).nullable().default(null),
  /** M8-ENGINE: command points added to the fleet's cap while it stands (the command center). */
  commandPoints: z.number().int().min(0).max(12).default(0),
  /** M8-ENGINE: while one stands, lane jumps cost no fuel cell (the gate relay). */
  travelPerk: z.boolean().default(false),
});
const enemySchema = z.strictObject({
  id: id('enemy'),
  name: z.string().min(1),
  faction: id('faction'),
  sprite: z.string().min(1),
  hull: z.number().int().min(1),
  shield: z.number().int().min(0),
  speed: z.number().positive().max(400),
  collisionRadius: z.number().positive(),
  weapon: weaponSchema,
  mount: z.strictObject({ kind: mountKind, turnDegreesPerSecond: z.number().int().min(10).max(720) }),
  /** Side thrusters of its own (M7-AI-FLIGHT): a strafe kick even on a hull without them; null = its hull's, if any. */
  strafe: z.strictObject({ kick: z.number().int().min(20).max(300), cooldownSeconds: z.number().min(0.5).max(20) }).nullable().default(null),
  bounty: quantity,
  captureHull: id('hull').nullable().default(null),
  security: z.number().int().min(0).max(500),
  fleeBelowPercent: z.number().int().min(0).max(90),
  fleeSpeedPercent: z.number().int().min(10).max(200),
  description: z.string().min(1),
  surrender: z.strictObject({ credits: z.number().int().min(1).max(1_000_000) }).nullable().default(null),
  defence: z
    .strictObject({ armourPermille: permille.default(0), shieldResist: typeTable, hullResist: typeTable, pointDefence: z.strictObject({ range: z.number().int().min(20).max(400), everyTicks: z.number().int().min(3).max(120) }).nullable().default(null) })
    .default({ armourPermille: 0, shieldResist: { kinetic: 0, energy: 0, ion: 0, explosive: 0 }, hullResist: { kinetic: 0, energy: 0, ion: 0, explosive: 0 }, pointDefence: null }),
  kits: z.array(z.strictObject({ anchor: z.string().regex(/^[a-z0-9-]+$/), kit: z.string().regex(/^kit\.[a-z0-9.-]+$/) })).max(12).default([]),
  creature: z.boolean().default(false),
  species: id('species').nullable().default(null),
  construct: z.boolean().default(false),
  spoils: z.record(id('resource'), z.number().int().min(1).max(200)).default({}),
  wildlife: z
    .strictObject({
      temper: z.enum(['docile', 'territorial', 'swarm']),
      heat: z.strictObject({ atHeat: z.number().int().min(1).max(100), range: z.number().int().min(50).max(2000) }).nullable().default(null),
      guard: z.number().int().min(0).max(2000).default(0),
      leash: z.number().int().min(100).max(3000),
      calmSeconds: z.number().int().min(1).max(120),
      shell: z
        .strictObject({
          strength: z.number().int().min(10).max(5000),
          downSeconds: z.number().int().min(2).max(60),
          passPermille: z.number().int().min(0).max(500),
          frontDegrees: z.number().int().min(30).max(300),
          turnDegreesPerSecond: z.number().int().min(5).max(360),
          typePermille: z.strictObject({ kinetic: z.number().int().min(0).max(3000).default(1000), energy: z.number().int().min(0).max(3000).default(1000), ion: z.number().int().min(0).max(3000).default(1000), explosive: z.number().int().min(0).max(3000).default(1000) }).default({ kinetic: 1000, energy: 1000, ion: 1000, explosive: 1000 }),
        })
        .nullable()
        .default(null),
      spores: z.strictObject({ dps: z.number().int().min(1).max(50), seconds: z.number().int().min(1).max(30), sensorSeconds: z.number().int().min(0).max(60) }).nullable().default(null),
      cullStanding: z.number().int().min(-5).max(0).default(0),
    })
    .nullable()
    .default(null),
  parts: z
    .strictObject({
      enemy: id('enemy'),
      limbs: z.array(z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), name: z.string().min(1).max(30), x: z.number().int().min(-200).max(200), y: z.number().int().min(-200).max(200) })).min(1).max(6),
      corePassPermille: z.number().int().min(0).max(500),
    })
    .nullable()
    .default(null),
  pacify: z
    .strictObject({
      nodules: z.array(z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), name: z.string().min(1).max(30), x: z.number().int().min(-200).max(200), y: z.number().int().min(-200).max(200) })).min(1).max(6),
      beacon: id('enemy'),
      beacons: z.array(z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), name: z.string().min(1).max(30), x: z.number().int().min(-1500).max(1500), y: z.number().int().min(-1500).max(1500) })).min(1).max(4),
      agitationPermille: z.number().int().min(0).max(1000),
      resonanceSeconds: z.number().int().min(1).max(20),
      reward: z.record(id('resource'), z.number().int().min(1).max(200)),
      text: z.string().min(1).max(140),
    })
    .nullable()
    .default(null),
  lure: z.strictObject({ resource: id('resource'), units: z.number().int().min(1).max(500), range: z.number().int().min(60).max(1500), text: z.string().min(1).max(120) }).nullable().default(null),
  patrol: z
    .strictObject({ engagesAtOrBelow: z.number().int().min(-100).max(100), warnsAtOrBelow: z.number().int().min(-100).max(100), hail: z.string().min(1).max(160), warning: z.string().min(1).max(160), provokedReputation: z.number().int().min(-25).max(0) })
    .nullable()
    .default(null),
  boss: z
    .strictObject({
      title: z.string().min(1).max(40),
      phases: z
        .array(
          z.strictObject({
            id: z.string().regex(/^[a-z0-9-]+$/),
            name: z.string().min(1).max(30),
            belowPermille: z.number().int().min(50).max(1000),
            weapon: weaponSchema,
            speedPercent: z.number().int().min(20).max(300),
            rhythm: z.strictObject({ charge: z.number().int().min(6).max(300), fire: z.number().int().min(1).max(300), reposition: z.number().int().min(0).max(300) }),
            telegraph: z.string().min(1).max(70),
            /** The flight HUD's warning banner while it charges (M5-HUD-01): a few words, e.g. "LUNGE · GET OFF ITS LINE". */
            banner: z.string().min(2).max(BANNER_MAX).regex(/^[^{}:\n]+$/, 'a few plain words: no placeholders, colons or line breaks').nullable().default(null),
            regroupSeconds: z.number().int().min(0).max(20),
            escorts: z.strictObject({ enemy: id('enemy'), count: z.number().int().min(1).max(4) }).nullable().default(null),
            shieldWall: z.strictObject({ strength: z.number().int().min(10).max(5000), downSeconds: z.number().int().min(3).max(60), passPermille: z.number().int().min(0).max(500).default(0) }).nullable().default(null),
            ram: z.strictObject({ speedPercent: z.number().int().min(150).max(600), damage: z.number().int().min(1).max(500) }).nullable().default(null),
            plates: z
              .strictObject({
                strength: z.number().int().min(10).max(5000),
                downSeconds: z.number().int().min(3).max(60),
                passPermille: z.number().int().min(0).max(500).default(0),
                typePermille: z.strictObject({ kinetic: z.number().int().min(0).max(3000).default(1000), energy: z.number().int().min(0).max(3000).default(1000), ion: z.number().int().min(0).max(3000).default(1000), explosive: z.number().int().min(0).max(3000).default(1000) }).default({ kinetic: 1000, energy: 1000, ion: 1000, explosive: 1000 }),
                shed: z.strictObject({ resource: id('resource'), units: z.number().int().min(1).max(50) }).nullable().default(null),
                feedsOnBands: z.boolean().default(false),
              })
              .nullable()
              .default(null),
          }),
        )
        .min(2)
        .max(4),
    })
    .nullable()
    .default(null),
});
const droneSchema = z.strictObject({
  id: id('drone'),
  name: z.string().min(1),
  role: z.enum(['miner', 'hauler']),
  sprite: z.string().min(1),
  price: quantity,
  speed: z.number().positive().max(400),
  cargo: z.number().int().min(1).max(500),
  miningRateMilli: quantity,
  description: z.string().min(1),
});
const recipeSchema = z.strictObject({
  id: id('recipe'),
  name: z.string().min(1),
  machine: z.string().regex(/^[a-z-]+$/),
  seconds: z.number().int().min(1).max(600),
  inputs: z.record(id('resource'), z.number().int().min(1)),
  outputs: z.record(id('resource'), z.number().int().min(1)),
  requires: lock,
});
const units = z.number().int().min(1).max(10_000);
const effectSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('startMission'), mission: id('mission') }),
  z.strictObject({ type: z.literal('pin'), mission: id('mission').nullable() }),
  z.strictObject({ type: z.literal('transmission'), dialogue: id('dialogue') }),
  z.strictObject({ type: z.literal('takeCargo'), resource: id('resource'), units }),
  z.strictObject({ type: z.literal('giveStorage'), resource: id('resource'), units, site: id('site').nullable().default(null) }),
  z.strictObject({ type: z.literal('giveModule'), module: id('module') }),
  z.strictObject({ type: z.literal('giveSupply'), supply: id('supply'), units: z.number().int().min(1).max(20) }),
  z.strictObject({ type: z.literal('raid'), delaySeconds: z.number().int().min(0).max(600) }),
  z.strictObject({ type: z.literal('flag'), key: flagKey }),
  z.strictObject({ type: z.literal('credits'), amount: z.number().int().min(0).max(100_000) }),
  z.strictObject({ type: z.literal('reputation'), faction: id('faction'), amount: z.number().int().min(-100).max(100) }),
  z.strictObject({ type: z.literal('learn'), language: id('language'), phrase: z.string().regex(/^[a-z0-9-]+$/) }),
  z.strictObject({ type: z.literal('grantBuilding'), building: id('building'), site: id('site').nullable().default(null) }),
  z.strictObject({ type: z.literal('giveDrone'), drone: id('drone'), site: id('site').nullable().default(null) }),
  z.strictObject({ type: z.literal('claimSlots'), slots: z.number().int().min(1).max(MAX_CLAIM_SLOTS) }),
  z.strictObject({ type: z.literal('giveCargo'), resource: id('resource'), units }),
  // `conditionPermille` (M8-ENDGAME E1a): the share of its hull it arrives with (a damaged gift for a restore).
  z.strictObject({ type: z.literal('giveHull'), hull: id('hull'), station: id('station'), price: z.number().int().min(0).max(1_000_000), conditionPermille: z.number().int().min(100).max(1000).default(1000) }),
  z.strictObject({ type: z.literal('grantHull'), hull: id('hull'), station: id('station') }),
  z.strictObject({ type: z.literal('pay'), amount: z.number().int().min(1).max(1_000_000) }),
  z.strictObject({ type: z.literal('encounter'), id: id('encounter'), enemy: id('enemy'), sector: id('sector'), x: z.number(), y: z.number(), radius: z.number().int().min(150).max(2000), hullPermille: z.number().int().min(100).max(1000).default(1000) }),
  z.strictObject({ type: z.literal('standDown'), encounter: id('encounter') }),
  z.strictObject({ type: z.literal('convoy'), convoy: id('convoy'), action: z.enum(['start', 'stop']) }),
  z.strictObject({ type: z.literal('defence'), defence: id('defence'), action: z.enum(['arm', 'stop']) }),
  z.strictObject({ type: z.literal('evasion'), run: id('run'), action: z.enum(['arm', 'stop']) }),
  z.strictObject({ type: z.literal('expedition'), expedition: id('expedition'), action: z.enum(['offer', 'complete', 'stop']) }),
  z.strictObject({ type: z.literal('wing'), wing: id('wing'), action: z.enum(['join', 'leave']) }),
  z.strictObject({ type: z.literal('voucher'), id: id('voucher'), hull: id('hull').nullable().default(null), hullClass: z.enum(['S', 'M', 'H', 'C']).nullable().default(null), partsPermille: z.number().int().min(0).max(1000), assemblyPermille: z.number().int().min(0).max(1000).default(0), text: z.string().min(1).max(120) }),
  z.strictObject({ type: z.literal('blueprint'), plan: z.string().regex(/^[a-z0-9]+([.-][a-z0-9]+)*$/) }),
  z.strictObject({ type: z.literal('contractHull'), plan: id('plan'), station: id('station'), feePermille: z.number().int().min(0).max(5000) }),
  z.strictObject({ type: z.literal('spendVoucher'), voucher: id('voucher') }),
  z.strictObject({ type: z.literal('vault'), vault: id('vault'), action: z.enum(['arm', 'stop']) }),
  z.strictObject({ type: z.literal('catalogue'), entry: id('codex') }),
]);
const requirementSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('cargo'), resource: id('resource'), units }),
  z.strictObject({ type: z.literal('flag'), key: flagKey, text: z.string().min(1).max(120) }),
  z.strictObject({ type: z.literal('credits'), amount: z.number().int().min(1).max(1_000_000) }),
  z.strictObject({ type: z.literal('space'), units }),
  z.strictObject({ type: z.literal('berth') }),
  z.strictObject({ type: z.literal('standing'), faction: id('faction'), min: z.number().int().min(-100).max(100), text: z.string().min(1).max(120) }),
  z.strictObject({ type: z.literal('contract'), plan: id('plan'), feePermille: z.number().int().min(0).max(5000) }),
  z.strictObject({ type: z.literal('catalogue'), count: z.number().int().min(1).max(24), text: z.string().min(1).max(120) }),
]);
const objectiveBase = { id: z.string().regex(/^[a-z0-9-]+$/), text: z.string().min(1).max(90), short: hudShort(HUD_SHORT_MAX), optional: z.boolean().default(false), route: z.string().regex(/^[a-z0-9-]+$/).nullable().default(null) };
const fewCount = z.number().int().min(1).max(24);
const objectiveSchema = z.discriminatedUnion('kind', [
  z.strictObject({ ...objectiveBase, kind: z.literal('flag'), key: flagKey, at: id('contact').nullable().default(null) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('sell'), resource: id('resource').nullable(), substitutes: z.array(id('resource')).max(4).default([]), units, station: id('station').nullable().default(null), via: z.enum(['hold', 'dock', 'fleet', 'any']).default('hold') }),
  z.strictObject({ ...objectiveBase, kind: z.literal('buy'), resource: id('resource').nullable(), units, station: id('station').nullable().default(null) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('trade'), resource: id('resource').nullable(), from: id('station').nullable().default(null), to: id('station').nullable().default(null), profit: z.number().int().min(1).max(1_000_000) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('dock'), station: id('station') }),
  z.strictObject({ ...objectiveBase, kind: z.literal('acquire'), hull: id('hull').nullable().default(null), via: z.enum(['capture', 'surrender', 'recover']).nullable().default(null), count: z.number().int().min(1).max(5) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('encounter'), encounter: id('encounter'), outcome: z.enum(['won', 'ended', 'taken', 'destroyed', 'captured', 'surrendered', 'stood-down', 'decoyed', 'pacified']) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('mine'), resource: id('resource').nullable(), units }),
  z.strictObject({ ...objectiveBase, kind: z.literal('reach'), sector: id('sector'), x: z.number(), y: z.number(), radius: z.number().positive().max(2000) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('carry'), resource: id('resource'), units }),
  z.strictObject({ ...objectiveBase, kind: z.literal('claim'), site: id('site').nullable().default(null) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('build'), building: id('building'), count: z.number().int().min(1).max(24), site: id('site').nullable().default(null) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('produce'), resource: id('resource'), units, site: id('site').nullable().default(null) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('salvage'), landmark: id('landmark') }),
  z.strictObject({ ...objectiveBase, kind: z.literal('destroy'), count: z.number().int().min(1).max(50) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('drones'), role: z.enum(['miner', 'hauler']).nullable(), count: fewCount, site: id('site').nullable().default(null) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('ships'), count: z.number().int().min(2).max(6) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('captains'), count: z.number().int().min(1).max(5) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('fleetJob'), order: z.enum(['mine', 'haul', 'trade']).nullable(), count: z.number().int().min(1).max(5) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('delivery'), by: z.enum(['drone', 'fleet', 'dock']), count: fewCount, site: id('site').nullable().default(null) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('convoy'), convoy: id('convoy'), outcome: z.enum(['arrived', 'lost']), minSurvivors: z.number().int().min(1).max(4).default(1) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('defend'), defence: id('defence'), outcome: z.enum(['held', 'fell']) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('evade'), run: id('run'), outcome: z.enum(['escaped', 'caught']) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('expedition'), expedition: id('expedition'), status: z.enum(['launched', 'complete']) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('haul'), expedition: id('expedition'), units: z.number().int().min(1).max(100_000).nullable().default(null), value: z.number().int().min(1).max(10_000_000).nullable().default(null), checkpoint: z.number().int().min(1).max(8).nullable().default(null) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('escort'), expedition: id('expedition'), outcome: z.enum(['hired', 'settled']) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('manufacture'), hull: id('hull').nullable().default(null), hullClass: z.enum(['S', 'M', 'H', 'C']).nullable().default(null), via: z.enum(['build', 'restore', 'contract']).nullable().default(null), count: z.number().int().min(1).max(5) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('scanOrganism'), enemy: id('enemy').nullable().default(null), count: z.number().int().min(1).max(12), distinct: z.boolean().default(false) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('catalogue'), count: z.number().int().min(1).max(24), entries: z.array(id('codex')).max(24).default([]) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('rescue'), landmark: id('landmark') }),
  z.strictObject({ ...objectiveBase, kind: z.literal('limbs'), encounter: id('encounter'), count: z.number().int().min(1).max(6) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('nodules'), encounter: id('encounter'), count: z.number().int().min(1).max(6) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('beacons'), encounter: id('encounter'), count: z.number().int().min(1).max(4) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('vault'), vault: id('vault'), consoles: z.number().int().min(1).max(6).nullable().default(null) }),
  z.strictObject({ ...objectiveBase, kind: z.literal('sentries'), vault: id('vault'), count: z.number().int().min(1).max(8) }),
]);
const routeSchema = z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), text: z.string().min(1).max(90), short: hudShort(ROUTE_SHORT_MAX), effects: z.array(effectSchema).default([]) });
// `lead` and `forbid` (M8-ENDGAME E1a): a side job's offer stage, and a pacifist stage (rules in missionRuleProblems).
// Electives (M8-ENDGAME E1b) use the same stage schema.
const stageSchema = z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), text: z.string().min(1).max(120), objectives: z.array(objectiveSchema).min(1).max(8), routes: z.array(routeSchema).max(4).default([]), effects: z.array(effectSchema).default([]), lead: z.boolean().default(false), forbid: z.literal('kills').nullable().default(null) });
const missionSchema = z.strictObject({
  id: id('mission'),
  chapter: z.number().int().min(1).max(8),
  code: z.string().regex(/^\d\.\d$/),
  title: z.string().min(1).max(40),
  giver: z.string().min(1).max(40),
  summary: z.string().min(1).max(320),
  primary: z.boolean(),
  start: z.enum(['auto', 'effect']),
  requires: z.strictObject({ missions: z.array(id('mission')).default([]), flags: z.array(flagKey).default([]) }),
  minutes: z.tuple([z.number().int().min(1), z.number().int().min(1)]).refine(([a, b]) => a <= b, 'minutes must be [min, max]'),
  startEffects: z.array(effectSchema).default([]),
  stages: z.array(stageSchema).min(1).max(12),
  rewards: z.array(effectSchema),
  rewardText: z.string().min(1).max(160),
});
const supplySchema = z.strictObject({ id: id('supply'), name: z.string().min(1).max(40), description: z.string().min(1).max(160), repairHull: z.number().int().min(1).max(10_000) });
/** A voice clip id (M5-VOICE-01; per page since M5-VOICE-03): `<conversation>.<node>`, page 2 on as `.p2`...`.p12`. */
const VOICE_ID = /^[a-z0-9-]+\.[a-z0-9-]+(\.p([2-9]|1[0-2]))?$/;
const dialogueSchema = z.strictObject({
  id: id('dialogue'),
  start: z.string(),
  repeat: z.string().nullable().default(null),
  entries: z.array(z.strictObject({ flag: flagKey, node: z.string() })).max(8).default([]),
  nodes: z.record(
    z.string().regex(/^[a-z0-9-]+$/),
    z.strictObject({
      speaker: z.string().min(1),
      expression: z.string().regex(/^[a-z]+$/).nullable().default(null),
      text: z.string().min(1).max(600),
      // One clip id for a one-page line, or one per page (M5-VOICE-03): `<conversation>.<node>`, then `.p2`, `.p3`...
      voice: z.union([z.string().regex(VOICE_ID), z.array(z.string().regex(VOICE_ID)).min(2).max(12)]).nullable().default(null),
      glitch: z.strictObject({ frames: z.array(z.string().min(1).max(600)).min(1).max(4), fixes: z.array(z.strictObject({ wrong: z.string().min(1).max(40), right: z.string().min(1).max(40) })).max(4).default([]) }).nullable().default(null),
      fx: z.enum(['smack']).nullable().default(null),
      choices: z.array(z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), text: z.string().min(1).max(120), next: z.string().nullable(), effects: z.array(effectSchema), requires: z.array(requirementSchema).max(4).default([]), repeatable: z.literal(true).optional() })).min(1).max(4),
    }),
  ),
});
const coachTarget = z.enum(COACH_TARGETS);
const tutorialSchema = z.strictObject({
  steps: z.array(z.strictObject({ id: z.enum(['move', 'select', 'mine', 'dock', 'sell', 'fit', 'talk', 'claim', 'build', 'refine', 'free']), text: z.string().min(1).max(140), dockedText: z.string().min(1).max(140).nullable().default(null), short: hudShort(HUD_SHORT_MAX), target: coachTarget.default('none'), detail: z.string().min(1).max(280).nullable().default(null) })).min(1),
  lessons: z.array(z.strictObject({ id: id('lesson'), trigger: z.enum(LESSON_CONDITIONS), done: z.enum(LESSON_CONDITIONS).nullable(), target: coachTarget, text: z.string().min(1).max(140), detail: z.string().min(1).max(280).nullable().default(null) })).max(64).default([]),
});
const portraitFace = z.tuple([z.number().int().min(0).max(95), z.number().int().min(0).max(111)]);
const portraitsSchema = z.strictObject({
  note: z.string(),
  speakers: z
    .array(
      z.union([
        z.strictObject({
          speaker: z.string().min(1).max(40),
          portrait: z.string().regex(/^portrait\.[a-z0-9-]+\.[a-z0-9-]+$/),
          expressions: z.array(z.string().regex(/^[a-z]+$/)).min(1).max(8),
          face: portraitFace,
          // Speaking frames (M7-WORLD-SPEAK-01): per expression, the frames of its talk cycle (art `<portrait>.<expression>.talkN`).
          talk: z.record(z.string().regex(/^[a-z]+$/), z.array(z.enum(['talk1', 'talk2', 'talk3'])).min(1).max(3)).default({}),
        }),
        z.strictObject({ speaker: z.string().min(1).max(40), portrait: z.null(), reason: z.string().min(1).max(160) }),
      ]),
    )
    .min(1),
  // Player pilot portraits (M6-ART-PILOT): not dialogue speakers; listed so the compiled faces are checked and none is an orphan.
  pilots: z.array(z.strictObject({ portrait: z.string().regex(/^portrait\.pilot\.[0-9]{2}$/), expressions: z.array(z.string().regex(/^[a-z]+$/)).min(1).max(8), face: portraitFace })).max(32).default([]),
});
const point = z.strictObject({ x: z.number(), y: z.number() });
const ring = z.strictObject({ x: z.number(), y: z.number(), radius: z.number().int().min(30).max(1500) });
const scenarioText = z.string().min(1).max(240);
const scenariosSchema = z.strictObject({
  note: z.string().default(''),
  convoys: z
    .array(
      z.strictObject({
        id: id('convoy'),
        name: z.string().min(1).max(40),
        sector: id('sector'),
        faction: id('faction'),
        ships: z.array(z.strictObject({ name: z.string().min(1).max(30), sprite: z.string().min(1), hull: z.number().int().min(1).max(20_000), shield: z.number().int().min(0).max(20_000), collisionRadius: z.number().positive().max(80) })).min(1).max(4),
        path: z.array(point).min(2).max(16),
        speed: z.number().positive().max(200),
        spacing: z.number().int().min(20).max(200),
        escortRadius: z.number().int().min(150).max(2000),
        arriveRadius: z.number().int().min(20).max(400),
        aggroSeconds: z.number().int().min(1).max(30),
        ambushes: z.array(z.strictObject({ enemies: z.array(id('enemy')).min(1).max(6), atWaypoint: z.number().int().min(0).max(15), distance: z.number().int().min(80).max(1500) })).max(6).default([]),
        description: scenarioText,
      }),
    )
    .default([]),
  defences: z
    .array(
      z.strictObject({
        id: id('defence'),
        name: z.string().min(1).max(40),
        sector: id('sector'),
        site: id('site').nullable().default(null),
        x: z.number().default(0),
        y: z.number().default(0),
        radius: z.number().int().min(150).max(2000),
        structure: z.strictObject({ name: z.string().min(1).max(40), integrity: z.number().int().min(1).max(50_000), collisionRadius: z.number().positive().max(200), sprite: z.string().min(1).nullable().default(null) }),
        aggroSeconds: z.number().int().min(1).max(30),
        waves: z.array(z.strictObject({ enemies: z.array(id('enemy')).min(1).max(6), delaySeconds: z.number().int().min(3).max(600), from: z.array(point).min(1).max(6) })).min(1).max(8),
        description: scenarioText,
      }),
    )
    .default([]),
  runs: z
    .array(
      z.strictObject({
        id: id('run'),
        name: z.string().min(1).max(40),
        sector: id('sector'),
        start: ring,
        waypoints: z.array(z.strictObject({ x: z.number(), y: z.number(), radius: z.number().int().min(30).max(1500), name: z.string().min(1).max(30) })).min(1).max(10),
        requires: z.strictObject({ flag: flagKey, label: z.string().min(1).max(40), lockedText: z.string().min(1).max(160) }).nullable().default(null),
        interceptors: z.array(z.strictObject({ enemy: id('enemy'), delaySeconds: z.number().int().min(0).max(600), from: point })).min(1).max(8),
        lock: z.strictObject({ range: z.number().int().min(40).max(600), perSecond: z.number().int().min(1).max(1000), decayPerSecond: z.number().int().min(0).max(1000) }),
        description: scenarioText,
      }),
    )
    .default([]),
});
const newGameSchema = z.strictObject({ contentVersion: z.string().regex(/^\d+\.\d+\.\d+$/), credits: quantity, sector: id('sector'), hull: id('hull'), fit: z.record(z.string(), id('module')) });

export interface RawContent {
  readonly resources: unknown;
  readonly modules: unknown;
  readonly hulls: unknown;
  readonly sectors: unknown;
  readonly dialogues: readonly unknown[];
  readonly buildings: unknown;
  readonly recipes: unknown;
  readonly drones: unknown;
  readonly enemies: unknown;
  readonly contracts: unknown;
  readonly factions: unknown;
  readonly fleet: unknown;
  readonly languages: unknown;
  readonly systems: unknown;
  readonly tutorial: unknown;
  readonly missions: unknown;
  readonly supplies: unknown;
  readonly newGame: unknown;
  readonly portraits: unknown;
  /** content/scenarios.json: convoys, defended zones and evasion runs (absent = none). */
  readonly scenarios?: unknown;
  /** content/combat.json: damage types, resistances, shields, heat, subsystems, sizes and editions. */
  readonly combat: unknown;
  /** content/expeditions.json: moving hazard bands and expeditions (absent = none). */
  readonly expeditions?: unknown;
  /** content/shipyard.json: hull build plans and restoration (absent = no shipyard work). */
  readonly shipyard?: unknown;
  /** content/species.json: people, creatures and living growths (absent = none recorded). */
  readonly species?: unknown;
  /** content/fauna.json: the Farwatch catalogue and the nests wild creatures live at (absent = none). */
  readonly fauna?: unknown;
  /** content/vaults.json: ancient vaults navigated by ship (absent = none). */
  readonly vaults?: unknown;
  /** content/monitors.json: cockpit monitor themes for the menu sheets (absent = the plain frame). */
  readonly monitors?: unknown;
  /** content/pilot.json: the pilot picker's faces, the default pilot, Random names and PIP's boot lines. */
  readonly pilot: unknown;
  /** content/random-encounters.json: occasional encounters by area and strength (absent = none). */
  readonly randomEncounters?: unknown;
  /** content/illustrations.json: bespoke dock backdrops, item art, species plates and glyph fonts (absent = none). */
  readonly illustrations?: unknown;
  /** content/hull-arcs.json: the bearings each hull's hardpoints clear its own hull (M6-COMBAT-05; absent = mount caps only). */
  readonly hullArcs?: unknown;
  /** content/hull-turning.json: each hull's length and turn pivot, measured from the art (M7-FLIGHT-TURN). */
  readonly hullTurning: unknown;
  /** content/sigils.json: sigil sockets by hull class and the sigils (M7-SIGILS-01; absent = no sockets). */
  readonly sigils?: unknown;
  /** content/ambience.json: overheard talk, notices, radio and signature sounds by place (M7-WORLD-02; absent = none). */
  readonly ambience?: unknown;
  /** content/mastery.json: the five mastery goals (M8-ENDGAME E1a; absent = none). */
  readonly mastery?: unknown;
  /** content/specialists.json: passive discounts unlocked by flags (M8-ENDGAME E1a; absent = none). */
  readonly specialists?: unknown;
  /** content/cosmetics.json: liveries, titles, decals and monuments (M8-ENDGAME E1a; absent = none). */
  readonly cosmetics?: unknown;
  /** content/electives.json: the elective events, their tier table and condition bonuses (M8-ENDGAME E1b; absent = none, draft tiers). */
  readonly electives?: unknown;
}

/** People, creatures and growths (masterplan v1.1 §3 and §10): `sentient` is the flag; `form` must agree with it. */
const speciesSchema = z.strictObject({
  note: z.string().optional(),
  species: z.array(z.strictObject({ id: id('species'), name: z.string().min(1).max(40), sentient: z.boolean(), form: z.enum(['people', 'animal', 'growth']), description: z.string().min(1).max(200), scan: z.string().min(1).max(200) })),
});

const range = z.tuple([z.number().int().min(1), z.number().int().min(1)]).refine(([a, b]) => a <= b, 'range must be [min, max]');
/** `requires` (M8-ENGINE): the template is offered only while this flag is set. */
/** `volume` (M8-ENDGAME E1a): `high` marks a bulk job (the Commerce goal's `bulk` part). */
const contractBase = { id: id('contract'), name: z.string().min(1).max(40), brief: z.string().min(1).max(240), reputation: z.number().int().min(0).max(25), requires: flagKey.nullable().default(null), volume: z.enum(['normal', 'high']).default('normal') };
const contractSchema = z.discriminatedUnion('kind', [
  z.strictObject({ ...contractBase, kind: z.literal('deliver'), resources: z.array(id('resource')).min(1), units: range, payPermille: range }),
  z.strictObject({ ...contractBase, kind: z.literal('bounty'), count: range, payPerTarget: range, targets: z.array(id('faction')).max(6).default([]) }),
  z.strictObject({ ...contractBase, kind: z.literal('survey'), pay: range }),
]);

/**
 * Content that would sit outside the beacon net, in the wilds band (M6-WORLD-01): everything a sector places must lie
 * wholly inside its `halfWidth` x `halfHeight`, so no mission, rock, gate or station is ever past the edge.
 */
function netProblems(sector: SectorDef): string[] {
  const out: string[] = [];
  const check = (what: string, x: number, y: number, r: number): void => {
    if (!insideNet(sector, x, y, r)) out.push(`${what}: reaches past the beacon net of ${sector.id} into the wilds band`);
  };
  check(`${sector.id} start`, sector.start.x, sector.start.y, 0);
  for (const st of sector.stations) check(st.id, st.x, st.y, st.collisionRadius);
  for (const c of sector.contacts) check(c.id, c.x, c.y, c.collisionRadius);
  for (const c of sector.claimSites) check(c.id, c.x, c.y, c.collisionRadius);
  for (const g of sector.gates) check(g.id, g.x, g.y, 30);
  for (const l of sector.landmarks) check(l.id, l.x, l.y, l.collisionRadius);
  for (const hz of sector.hazards) check(hz.id, hz.x, hz.y, hz.radius);
  for (const [i, a] of sector.fixedAsteroids.entries()) check(`${sector.id} fixed asteroid ${i}`, a.x, a.y, ASTEROID_KINDS.find((k) => k.kind === a.kind)!.radius);
  for (const c of sector.field.clusters) check(c.id, c.x, c.y, 0);
  return out;
}

function index<T extends { id: string }>(kind: string, items: readonly T[], errors: string[]): Map<string, T> {
  const map = new Map<string, T>();
  for (const item of items) {
    if (map.has(item.id)) errors.push(`duplicate ${kind} id ${item.id}`);
    map.set(item.id, item);
  }
  return map;
}

/** Throws with every problem listed if content is malformed or inconsistent. */
export function loadContent(raw: RawContent): Content {
  const berthIds = new Set<string>();
  const errors: string[] = [];
  const resources = index<ResourceDef>('resource', z.strictObject({ resources: z.array(resourceSchema) }).parse(raw.resources).resources, errors);
  const combat = combatSchema.parse(raw.combat) as unknown as CombatRulesDef;
  const authored = z.strictObject({ note: z.string().optional(), modules: z.array(moduleSchema) }).parse(raw.modules).modules.map((m) => ({ ...m, edition: 'standard' as const, family: m.id }));
  const sigilsLoaded = loadSigils(raw.sigils, errors);
  const sigils = sigilsLoaded.rules;
  const modules = index<ModuleDef>('module', [...expandEditions(authored as Parameters<typeof expandEditions>[0], combat), ...sigilsLoaded.modules], errors);
  errors.push(...checkCombatContent(combat, authored as unknown as (ModuleDef & { editions: readonly string[] })[]));
  const hulls = index<HullDef>('hull', withHullArcs(withHullTurning(z.strictObject({ hulls: z.array(hullSchema) }).parse(raw.hulls).hulls, raw.hullTurning, errors), raw.hullArcs, combat, errors), errors);
  const sectors = index<SectorDef>('sector', withSigilShops(z.strictObject({ sectors: z.array(sectorSchema) }).parse(raw.sectors).sectors as SectorDef[], sigils, errors), errors);
  const dialogues = index<DialogueDef>('dialogue', raw.dialogues.map((d) => dialogueSchema.parse(d)), errors);
  const buildings = index<BuildingDef>('building', z.strictObject({ buildings: z.array(buildingSchema) }).parse(raw.buildings).buildings, errors);
  const recipes = index<RecipeDef>('recipe', z.strictObject({ recipes: z.array(recipeSchema) }).parse(raw.recipes).recipes, errors);
  const drones = index<DroneDef>('drone', z.strictObject({ drones: z.array(droneSchema) }).parse(raw.drones).drones, errors);
  const species = index<SpeciesDef>('species', raw.species === undefined ? [] : speciesSchema.parse(raw.species).species, errors);
  const enemies = index<EnemyDef>('enemy', z.strictObject({ enemies: z.array(enemySchema) }).parse(raw.enemies).enemies.map((e) => ({ ...e, arcs: enemyArcs(e as Omit<EnemyDef, 'arcs'>, hulls, combat) })), errors);
  const factions = index<FactionDef>(
    'faction',
    z.strictObject({ factions: z.array(z.strictObject({ id: id('faction'), name: z.string().min(1).max(40), agenda: z.string().min(1).max(160), benefit: z.string().min(1).max(160), conflict: z.string().min(1).max(160), minor: z.boolean() })) }).parse(raw.factions).factions,
    errors,
  );
  const byClass = z.strictObject({ S: z.number().int().min(0), M: z.number().int().min(0), H: z.number().int().min(0), C: z.number().int().min(0) });
  const fleet: FleetDef = z
    .strictObject({
      commandPointsByChapter: z.array(z.number().int().min(0).max(100)).length(8),
      commandCost: byClass,
      captainFee: byClass,
      travelSeconds: z.strictObject({ sameSector: z.number().int().min(1).max(600), perGate: z.number().int().min(1).max(600) }),
      unloadSeconds: z.number().int().min(1).max(120),
      raidWearPermille: z.number().int().min(0).max(500),
      returnBelowPermille: z.number().int().min(0).max(1000),
    })
    .parse(raw.fleet);
  const langRaw = z
    .strictObject({
      ranks: z.array(z.strictObject({ id: z.enum(['unfamiliar', 'conversational', 'fluent', 'specialist']), name: z.string().min(1), phrases: z.number().int().min(0).max(100) })).length(4),
      languages: z.array(
        z.strictObject({
          id: id('language'),
          name: z.string().min(1).max(30),
          speakers: z.string().min(1).max(80),
          style: z.string().min(1).max(200),
          known: z.boolean(),
          phrases: z.array(z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), category: z.string().min(1).max(30), glyphs: z.string().min(1).max(30), meaning: z.string().min(1).max(160), hint: z.string().min(1).max(120) })).max(12),
        }),
      ),
      utterances: z.array(
        z.strictObject({
          id: id('utterance'),
          language: id('language'),
          tokens: z.array(z.string().min(1)).min(1).max(8),
          text: z.strictObject({ unfamiliar: z.string().min(1), conversational: z.string().min(1), fluent: z.string().min(1), specialist: z.string().min(1) }),
        }),
      ),
    })
    .parse(raw.languages);
  const languages = index<LanguageDef>('language', langRaw.languages, errors);
  const utterances = index<UtteranceDef>('utterance', langRaw.utterances, errors);
  const fluency = langRaw.ranks as { id: FluencyRank; name: string; phrases: number }[];
  if (fluency.map((r) => r.id).join() !== 'unfamiliar,conversational,fluent,specialist' || fluency.some((r, i) => i > 0 && r.phrases <= fluency[i - 1]!.phrases)) errors.push('fluency ranks must ascend: unfamiliar, conversational, fluent, specialist');
  const phraseKnown = (l: { language: string; phrase: string }): boolean => languages.get(l.language)?.phrases.some((p) => p.id === l.phrase) ?? false;
  for (const lang of languages.values()) {
    if (new Set(lang.phrases.map((p) => p.id)).size !== lang.phrases.length) errors.push(`${lang.id}: duplicate phrase ids`);
    if (!lang.known && lang.phrases.length !== 12) errors.push(`${lang.id}: a learnable language has 12 phrase groups (has ${lang.phrases.length})`);
  }
  for (const u of utterances.values()) {
    const lang = languages.get(u.language);
    if (!lang) errors.push(`${u.id}: unknown ${u.language}`);
    else for (const t of u.tokens) if (!lang.phrases.some((p) => p.glyphs === t)) errors.push(`${u.id}: token "${t}" is not a ${lang.name} phrase`);
  }
  const contractTemplates = index<ContractTemplateDef>('contract', z.strictObject({ templates: z.array(contractSchema) }).parse(raw.contracts).templates, errors);
  const systemsRaw = z
    .strictObject({
      systems: z.array(
        z.strictObject({
          id: id('system'),
          name: z.string().min(1),
          chapter: z.number().int().min(1).max(8),
          star: z.string().min(1),
          map: z.strictObject({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }),
          description: z.string().min(1),
          sectors: z.array(z.strictObject({ sector: id('sector'), orbit: z.number().min(0.1).max(1), angle: z.number() })),
          zones: z.array(z.string().min(1)).min(1),
          /** Sealed cores (M7-WORLDBREAKER-02, src/domain/cradle.ts): the goods a cored rock here holds. Absent = none. */
          core: z
            .strictObject({ resource: id('resource'), min: z.number().int().min(1).max(100), max: z.number().int().min(1).max(100) })
            .refine((c) => c.min <= c.max, 'core: min above max')
            .nullable()
            .default(null),
        }),
      ),
      links: z.array(z.tuple([id('system'), id('system')])),
    })
    .parse(raw.systems);
  const systems = index<SystemDef>('system', systemsRaw.systems, errors);
  for (const [a, b] of systemsRaw.links) if (!systems.has(a) || !systems.has(b)) errors.push(`system link ${a}-${b} names an unknown system`);
  for (const sys of systems.values()) if (sys.core !== null && !resources.has(sys.core.resource)) errors.push(`${sys.id}: its core holds unknown ${sys.core.resource}`);
  for (const t of contractTemplates.values()) {
    if (t.kind === 'deliver') for (const r of t.resources) if (!resources.has(r)) errors.push(`${t.id}: unknown ${r}`);
    // A normal order fits an ordinary hold (200); a high-volume one (M8-ENDGAME B2, §5.2: 200-400 units) fits the
    // biggest hold there is, so a capital hauler or a fleet's run can fill it.
    const holdMax = t.volume === 'high' ? Math.max(...[...hulls.values()].map((h) => h.base.cargo)) : 200;
    if (t.kind === 'deliver' && t.units[1] > holdMax) errors.push(`${t.id}: more units than any hold carries`);
    if (t.kind === 'bounty') for (const f of t.targets) if (!factions.has(f)) errors.push(`${t.id}: targets unknown ${f}`);
  }
  for (const e of enemies.values()) if (!factions.has(e.faction)) errors.push(`${e.id}: unknown ${e.faction}`);
  // Sentient species vs creatures (masterplan v1.1 §10): `form` agrees with the flag; a creature is never a person
  // and always says what it is; a crewed ship's people are people; nothing sentient is ever cut for cargo.
  for (const sp of species.values()) if (sp.sentient !== (sp.form === 'people')) errors.push(`${sp.id}: sentient ${String(sp.sentient)} with form ${sp.form} (people, and only people, are sentient)`);
  for (const e of enemies.values()) {
    const sp = e.species === null ? null : species.get(e.species);
    if (e.species !== null && !sp) errors.push(`${e.id}: unknown ${e.species}`);
    if (e.creature && e.species === null) errors.push(`${e.id}: a creature names its species (content/species.json)`);
    if (e.creature && sp?.sentient) errors.push(`${e.id}: ${sp.id} is sentient; a person is never a creature to fight`);
    if (!e.creature && sp && !sp.sentient) errors.push(`${e.id}: a crewed ship's crew are people, not ${sp.id}`);
  }
  for (const r of resources.values()) {
    if (r.organism === null) continue;
    const sp = species.get(r.organism);
    if (!sp) errors.push(`${r.id}: cut from unknown ${r.organism}`);
    else if (sp.sentient) errors.push(`${r.id}: cut from ${sp.id}, who are people; nothing sentient is ever a mining target`);
  }
  for (const e of enemies.values()) if (e.captureHull === null ? !e.creature && !e.construct : !hulls.has(e.captureHull)) errors.push(`${e.id}: capture gives unknown ${e.captureHull ?? "nothing (only a creature or a construct has no hull to take)"}`);
  for (const e of enemies.values()) {
    if (e.boss === null) continue;
    // Phases open at falling hull thresholds, the first at full hull; a boss stands its ground (retreat is the player's choice).
    const ph = e.boss.phases;
    if (ph[0]!.belowPermille !== 1000 || ph.some((p, i) => i > 0 && p.belowPermille >= ph[i - 1]!.belowPermille)) errors.push(`${e.id}: boss phases must start at 1000 and fall`);
    if (new Set(ph.map((p) => p.id)).size !== ph.length) errors.push(`${e.id}: duplicate boss phase ids`);
    if (e.fleeBelowPercent !== 0) errors.push(`${e.id}: a boss does not flee on low hull`);
    if (JSON.stringify(ph[0]!.weapon) !== JSON.stringify(e.weapon)) errors.push(`${e.id}: its weapon must be its first phase's weapon`);
    for (const p of ph) {
      if (p.escorts !== null) {
        const escort = enemies.get(p.escorts.enemy);
        if (!escort) errors.push(`${e.id}/${p.id}: launches unknown ${p.escorts.enemy}`);
        else if (escort.boss !== null || escort.patrol !== null) errors.push(`${e.id}/${p.id}: an escort is an ordinary raider, not a boss or a patrol`);
      }
      // A shield wall needs shields to wall with; a ram drives through its fire window, so it needs one.
      if (p.shieldWall !== null && e.shield === 0) errors.push(`${e.id}/${p.id}: a shield wall needs a shield`);
      if (p.ram !== null && p.rhythm.fire < 6) errors.push(`${e.id}/${p.id}: a ram needs a fire window of at least 6 ticks`);
      if ([p.ram, p.shieldWall, p.plates].filter((x) => x !== null).length > 1) errors.push(`${e.id}/${p.id}: one mechanic per phase (ram, shield wall or ice plates)`);
      if (p.plates?.shed && !resources.has(p.plates.shed.resource)) errors.push(`${e.id}/${p.id}: plates shed unknown ${p.plates.shed.resource}`);
    }
  }
  for (const e of enemies.values()) {
    // A creature is nobody's ship: no terms, no patrol papers; a lure names real cargo.
    if (e.creature && (e.surrender !== null || e.patrol !== null)) errors.push(`${e.id}: a creature takes no terms and checks no papers`);
    if (e.lure !== null && !resources.has(e.lure.resource)) errors.push(`${e.id}: lure uses unknown ${e.lure.resource}`);
    if (e.lure !== null && !e.creature) errors.push(`${e.id}: only a creature follows a lure`);
    if (!e.creature && e.boss?.phases.some((p) => p.plates !== null)) errors.push(`${e.id}: ice plates belong to a creature`);
  }
  for (const e of enemies.values()) {
    if (e.patrol === null) continue;
    // A patrol warns before it fights, and never patrols as a boss.
    if (e.patrol.warnsAtOrBelow <= e.patrol.engagesAtOrBelow) errors.push(`${e.id}: a patrol must warn (warnsAtOrBelow) above the standing it engages at`);
    if (e.boss !== null) errors.push(`${e.id}: a boss cannot be a patrol`);
  }
  for (const d of drones.values()) if (d.role === 'miner' && d.miningRateMilli === 0) errors.push(`${d.id}: a mining drone needs a mining rate`);
  checkWildEnemies(enemies, resources, errors);
  const scenarios = loadScenarios(raw.scenarios, sectors, enemies, factions, errors);
  const shipyard = loadShipyard(raw.shipyard, hulls, resources, modules, errors);
  const expeditionsRaw = loadExpeditions(raw.expeditions, sectors, systems, resources, factions, hulls, errors);
  const bands = expeditionsRaw.bands;
  const expeditions = expeditionsRaw.expeditions;
  const wings = expeditionsRaw.wings;
  for (const b of buildings.values()) if (b.shipyard !== null && b.power >= 0) errors.push(`${b.id}: a shipyard draws power`);
  const fauna = loadFauna(raw.fauna, enemies, sectors, systems, errors, resources, newGameSchema.safeParse(raw.newGame).data?.sector ?? '');
  const vaults = loadVaults(raw.vaults, enemies, sectors, systems, errors);
  const tutorialRaw = tutorialSchema.parse(raw.tutorial);
  const tutorialSteps: TutorialStepDef[] = tutorialRaw.steps;
  const lessons: LessonDef[] = tutorialRaw.lessons;
  const missions = index<MissionDef>('mission', z.strictObject({ missions: z.array(missionSchema) }).parse(raw.missions).missions, errors);
  // Electives (M8-ENDGAME E1b): parsed here so their stages and effects go through the same checks as missions' below.
  const electivesLoaded = parseElectives(raw.electives, errors);
  const supplies = index<SupplyDef>('supply', z.strictObject({ supplies: z.array(supplySchema) }).parse(raw.supplies).supplies, errors);
  const newGame = newGameSchema.parse(raw.newGame);
  const portraits = new Map<string, PortraitDef>();
  const portraitsRaw = portraitsSchema.parse(raw.portraits);
  const pilotIds = new Set<string>();
  for (const p of portraitsRaw.pilots) {
    if (pilotIds.has(p.portrait)) errors.push(`portraits: pilot ${p.portrait} is listed twice`);
    pilotIds.add(p.portrait);
    if (p.expressions[0] !== 'neutral') errors.push(`portraits: pilot ${p.portrait} must list "neutral" first`);
  }
  for (const p of portraitsRaw.speakers) {
    if (portraits.has(p.speaker)) errors.push(`portraits: ${p.speaker} is listed twice`);
    if (p.portrait !== null) {
      if (p.expressions[0] !== 'neutral') errors.push(`portraits: ${p.speaker} must list "neutral" first`);
      if (new Set(p.expressions).size !== p.expressions.length) errors.push(`portraits: ${p.speaker} lists an expression twice`);
      for (const [e, frames] of Object.entries(p.talk)) {
        if (!p.expressions.includes(e)) errors.push(`portraits: ${p.speaker} has talk frames for "${e}", which is not one of their expressions`);
        if (new Set(frames).size !== frames.length) errors.push(`portraits: ${p.speaker} lists a "${e}" talk frame twice`);
      }
    }
    portraits.set(p.speaker, p.portrait === null ? { speaker: p.speaker, portrait: null, expressions: [], face: null, reason: p.reason, talk: {} } : { speaker: p.speaker, portrait: p.portrait, expressions: p.expressions, face: p.face, reason: null, talk: p.talk });
  }
  // Every voice in every conversation has a portrait entry (or an explicit "no portrait"), and an expression tag names one it has.
  for (const d of dialogues.values()) {
    for (const [nodeId, node] of Object.entries(d.nodes)) {
      const who = portraits.get(node.speaker);
      if (!who) errors.push(`${d.id}/${nodeId}: speaker "${node.speaker}" has no entry in content/portraits.json`);
      else if (node.expression !== null && !who.expressions.includes(node.expression)) errors.push(`${d.id}/${nodeId}: ${node.speaker} has no "${node.expression}" portrait (${who.expressions.join(', ') || 'no portrait'})`);
    }
  }

  for (const m of modules.values()) if ((m.slotType === 'weapon') !== (m.effects.weapon !== undefined)) errors.push(`${m.id}: weapon modules, and only they, need weapon stats`);
  for (const m of modules.values()) if ((m.slotType === 'sigil') !== (m.effects.sigil !== undefined)) errors.push(`${m.id}: sigils, and only they, go in sigil sockets`);
  for (const m of modules.values()) if (m.slotType !== 'utility' && (m.effects.shield || m.effects.armour || m.effects.adaptive || m.effects.pointDefence || m.effects.cooling || m.effects.phase)) errors.push(`${m.id}: shields, armour, point defence, sinks and screens go in utility slots`);
  for (const m of modules.values()) if (m.effects.adaptive && !m.effects.armour) errors.push(`${m.id}: adaptive plating is armour (needs armour stats)`);
  for (const m of modules.values()) if (!Object.values(combat.sizes).some((sizes) => sizes.includes(m.size))) errors.push(`${m.id}: size ${m.size} fits no hull class`);
  // Resistances and plating within the masterplan caps (stacking is clamped again in play).
  const overCap = (where: string, armour: number, ...tables: TypeTable[]): void => {
    if (armour > combat.caps.armourPermille) errors.push(`${where}: armour ${armour} is over the ${combat.caps.armourPermille} cap`);
    for (const tbl of tables) for (const [k, v] of Object.entries(tbl)) if (v > combat.caps.typeResistPermille) errors.push(`${where}: ${k} resistance ${v} is over the ${combat.caps.typeResistPermille} cap`);
  };
  for (const m of modules.values()) if (m.effects.armour) overCap(m.id, m.effects.armour.armourPermille, m.effects.armour.resist);
  for (const e of enemies.values()) overCap(e.id, e.defence.armourPermille, e.defence.shieldResist, e.defence.hullResist);
  for (const hull of hulls.values()) {
    if (new Set(hull.slots.map((s) => s.id)).size !== hull.slots.length) errors.push(`${hull.id}: duplicate slot ids`);
    // Every gun sits on a hardpoint with a firing arc (M6-COMBAT-01); nothing else has one.
    for (const slot of hull.slots) {
      if (slot.type === 'weapon' && slot.mount === undefined) errors.push(`${hull.id}: weapon slot ${slot.id} needs a mount (fixed, port, starboard, turret or main)`);
      if (slot.type !== 'weapon' && slot.mount !== undefined) errors.push(`${hull.id}: ${slot.id} is not a weapon slot and cannot have a mount`);
      // Its hardpoint's place on the hull (M6-FIX-02): missiles leave from it.
      if (slot.type === 'weapon' && slot.at === undefined) errors.push(`${hull.id}: weapon slot ${slot.id} needs its hardpoint position (at)`);
      // A mining slot's emitter (M6-HARDPOINTS-01) has a place too; a utility slot has none.
      if (slot.type === 'utility' && slot.at !== undefined) errors.push(`${hull.id}: ${slot.id} is a utility slot and has no hardpoint position`);
      if (slot.seat !== undefined && slot.type !== 'weapon') errors.push(`${hull.id}: ${slot.id} is not a weapon slot and has no kit seat`);
    }
    // A gun kit docks where its mount can (M6-HARDPOINTS-04): a turret on top, an edge mount on a side or forward face.
    for (const s of [...hull.slots, ...hull.extraMounts]) {
      if (s.seat === undefined || s.mount === undefined) continue;
      const ok = s.mount === 'turret' || s.mount === 'main' ? s.seat.on === 'top' : s.seat.on !== 'top' && !(s.mount === 'port' && s.seat.on === 'starboard') && !(s.mount === 'starboard' && s.seat.on === 'port');
      if (!ok) errors.push(`${hull.id}: ${s.id} is a ${s.mount} mount and cannot dock its kit on ${s.seat.on}`);
      if (s.seat.hand !== undefined && (s.seat.on === 'port' || s.seat.on === 'starboard')) errors.push(`${hull.id}: ${s.id} docks on a side face, which has no hand`);
      if (s.seat.plate !== undefined && s.seat.on === 'top') errors.push(`${hull.id}: ${s.id} is a turret, which has no base plate`);
      if (s.seat.plate === 'tip' && !(s.seat.on === 'fore' && s.seat.hand === 'centre')) errors.push(`${hull.id}: ${s.id} takes the tip plate only on a centred fore seat`);
    }
    // Main mounts (M7-MAIN-GUNS, placed from the art by tools/art/main-mounts.ts, which npm run validate:content
    // re-runs against the art): one on a class S or M hull, two on H and C, each on a ring on top.
    const mains = hull.slots.filter((s) => s.mount === 'main');
    const wantMains = hull.class === 'H' || hull.class === 'C' ? 2 : 1;
    if (mains.length !== wantMains) errors.push(`${hull.id}: a class ${hull.class} hull has ${wantMains} main mount${wantMains > 1 ? 's' : ''}, not ${mains.length} (run node tools/art/main-mounts.ts --apply)`);
    for (const s of mains) if (s.seat?.on !== 'top') errors.push(`${hull.id}: main mount ${s.id} sits on a ring on top`);
    const extraIds = hull.extraMounts.map((e) => e.id);
    if (new Set(extraIds).size !== extraIds.length) errors.push(`${hull.id}: duplicate extra spot ids`);
    for (const e of hull.extraMounts) if (hull.slots.some((x) => x.at !== undefined && x.at[0] === e.at[0] && x.at[1] === e.at[1])) errors.push(`${hull.id}: extra spot ${e.id} sits on a slot's hardpoint`);
    // An opened spot (M6-HARDPOINTS-02) takes what the hull's own weapon slots take: the largest size its class takes.
    const largest = combat.sizes[hull.class].at(-1);
    for (const e of hull.extraMounts) if (e.size !== largest) errors.push(`${hull.id}: extra spot ${e.id} is size ${e.size}; a class ${hull.class} hull's spots are size ${largest ?? '?'} (content/combat.json sizes)`);
  }
  // A creature's bite or a construct's pulse has no gun to point; a crewed ship's guns always do.
  // Every gun's accuracy inside the rule's floor and ceiling (M6-COMBAT-04); a missile rack is 1000 and never rolled.
  const aimOk = (w: WeaponDef): boolean => w.missile !== null || (w.accuracyPermille >= combat.accuracy.floorPermille && w.accuracyPermille <= combat.accuracy.ceilingPermille);
  for (const e of enemies.values()) for (const w of [e.weapon, ...(e.boss?.phases.map((p) => p.weapon) ?? [])]) if (!aimOk(w)) errors.push(`${e.id}: accuracy ${w.accuracyPermille} outside ${combat.accuracy.floorPermille}-${combat.accuracy.ceilingPermille}`);
  // Every gun module states its shot speed (M7-COMBAT-PROJECTILES); hostile guns may fly at the rule's hostile speed.
  for (const m of modules.values()) if (m.effects.weapon && m.effects.weapon.missile === null && m.effects.weapon.shotSpeed === undefined) errors.push(`${m.id}: every gun states its shotSpeed (M7-COMBAT-PROJECTILES)`);
  for (const m of modules.values()) if (m.effects.weapon && !aimOk(m.effects.weapon)) errors.push(`${m.id}: accuracy ${m.effects.weapon.accuracyPermille} outside ${combat.accuracy.floorPermille}-${combat.accuracy.ceilingPermille}`);
  for (const e of enemies.values()) if (e.strafe !== null && (e.creature || e.construct)) errors.push(`${e.id}: side thrusters (strafe) are for ships; a creature or a construct keeps its own movement`);
  for (const e of enemies.values()) if (e.mount.kind === 'omni' && !e.creature && !e.construct) errors.push(`${e.id}: only a creature or a construct fires all round (omni); a ship's guns need a mount with arcs`);
  const allStationDefs = [...sectors.values()].flatMap((x) => x.stations);
  for (const x of expeditions.values()) {
    for (const st of [...x.launchFrom, ...x.haul.to]) if (!allStationDefs.some((d) => d.id === st)) errors.push(`${x.id}: unknown station ${st}`);
    for (const r of x.haul.goods) {
      const tradedAt = x.haul.to.length === 0 ? allStationDefs : allStationDefs.filter((d) => x.haul.to.includes(d.id));
      // A rescue item counts where it is handed over (src/domain/expeditions.ts noteExpeditionEvents).
      const rescuedAt = (station: string): boolean => [...sectors.values()].some((sec) => sec.landmarks.some((l) => l.rescue?.item === r && l.rescue.station === station));
      if (resources.has(r) && !tradedAt.some((d) => d.market[r] || rescuedAt(d.id))) errors.push(`${x.id}: no haul station buys ${r}`);
    }
  }
  const allSites = [...sectors.values()].flatMap((x) => x.claimSites);
  const siteIds = new Set(allSites.map((x) => x.id));
  if (siteIds.size !== allSites.length) errors.push('claim site ids must be unique across sectors');
  for (const sector of sectors.values()) {
    for (const station of sector.stations) {
      for (const r of Object.keys(station.market)) if (!resources.has(r)) errors.push(`${station.id}: market lists unknown ${r}`);
      for (const m of station.moduleShop) if (!modules.has(m)) errors.push(`${station.id}: shop lists unknown ${m}`);
      for (const h of station.hangar) if (!hulls.has(h)) errors.push(`${station.id}: hangar lists unknown ${h}`);
      // A restricted list names only what the station actually sells.
      const r = station.restricted;
      if (r) {
        for (const g of r.goods) if (!station.market[g]) errors.push(`${station.id}: restricts ${g}, which its market does not list`);
        for (const m of r.modules) if (!station.moduleShop.includes(m)) errors.push(`${station.id}: restricts ${m}, which its workshop does not sell`);
        for (const h of r.hulls) if (!station.hangar.includes(h)) errors.push(`${station.id}: restricts ${h}, which its hangar does not sell`);
        if (r.goods.includes('resource.fuel-cell')) errors.push(`${station.id}: fuel cells cannot be restricted (a pilot must always be able to fly home)`);
      }
    }
    for (const e of sector.threat?.enemies ?? []) if (!enemies.has(e)) errors.push(`${sector.id}: threat uses unknown ${e}`);
    for (const st of sector.stations) if (!factions.has(st.faction)) errors.push(`${st.id}: unknown ${st.faction}`);
    const widestHull = Math.max(...[...hulls.values()].map((h) => h.collisionRadius));
    // Every hull can reach the dock: the dock reaches past the station's hull by at least the widest ship (M6-WORLD-02).
    for (const st of sector.stations) if (st.dockRadius - st.collisionRadius < widestHull) errors.push(`${st.id}: dock radius ${st.dockRadius} leaves less than the widest hull (${widestHull}) beyond its ${st.collisionRadius} hull`);
    // Berths (M7-STATION-PILOT, src/domain/docking.ts): every class taken, mouths in reach and clear of the hull.
    const widestByClass: Partial<Record<HullClass, number>> = {};
    for (const h of hulls.values()) widestByClass[h.class] = Math.max(widestByClass[h.class] ?? 0, h.collisionRadius);
    for (const st of sector.stations) errors.push(...berthProblems(st, widestByClass));
    for (const st of sector.stations) for (const b of st.berths) {
      if (berthIds.has(b.id)) errors.push(`duplicate berth id ${b.id}`);
      berthIds.add(b.id);
    }
    for (const st of sector.stations) {
      if (st.language !== null && !languages.has(st.language)) errors.push(`${st.id}: unknown ${st.language}`);
      if (st.hail !== null && !utterances.has(st.hail)) errors.push(`${st.id}: unknown ${st.hail}`);
      if (st.phrasebook) for (const ph of st.phrasebook.phrases) if (!phraseKnown({ language: st.phrasebook.language, phrase: ph })) errors.push(`${st.id}: phrasebook teaches unknown ${ph}`);
      for (const l of st.contractLessons) if (!phraseKnown(l)) errors.push(`${st.id}: contract lesson teaches unknown ${l.phrase}`);
      for (const r of st.brokerage.reductions) if (r.permille >= st.brokerage.permille) errors.push(`${st.id}: brokerage reduction "${r.label}" does not reduce it`);
      errors.push(...sanctumProblems(st, (x) => species.has(x), (m) => modules.get(m)?.slotType));
    }
    if (sector.chatter && (!utterances.has(sector.chatter.utterance) || !phraseKnown(sector.chatter.teaches))) errors.push(`${sector.id}: chatter is inconsistent`);
    for (const l of sector.landmarks) if (l.teaches && !phraseKnown(l.teaches)) errors.push(`${l.id}: teaches unknown ${l.teaches.phrase}`);
    for (const st of sector.stations) for (const t of st.contracts?.templates ?? []) if (!contractTemplates.has(t)) errors.push(`${st.id}: board uses unknown ${t}`);
    if (!systems.has(sector.system)) errors.push(`${sector.id}: unknown system ${sector.system}`);
    else if (!systems.get(sector.system)!.sectors.some((x) => x.sector === sector.id)) errors.push(`${sector.id}: not placed on the ${sector.system} map`);
    for (const g of sector.gates) {
      const other = sectors.get(g.to.sector);
      const back = other?.gates.find((x) => x.id === g.to.gate);
      if (!back) errors.push(`${g.id}: leads to a missing gate ${g.to.gate}`);
      else if (back.to.gate !== g.id || back.to.sector !== sector.id) errors.push(`${g.id}: ${back.id} does not lead back`);
      if (Math.abs(g.x) > sector.halfWidth - 30 || Math.abs(g.y) > sector.halfHeight - 30) errors.push(`${g.id}: outside the sector`);
      // Lanes between systems cost fuel both ways; gates inside a system never do.
      if (other && (other.system !== sector.system) !== g.fuel > 0) errors.push(`${g.id}: fuel ${g.fuel} does not match a ${other.system === sector.system ? 'local gate' : 'lane'}`);
      if (back && back.fuel !== g.fuel) errors.push(`${g.id}: costs ${g.fuel} fuel one way and ${back.fuel} the other`);
    }
    for (const hz of sector.hazards) {
      if (Math.abs(hz.x) > sector.halfWidth || Math.abs(hz.y) > sector.halfHeight) errors.push(`${hz.id}: outside the sector`);
      for (const st of sector.stations) if (Math.hypot(st.x - hz.x, st.y - hz.y) < hz.radius + st.dockRadius) errors.push(`${hz.id}: too close to ${st.id}`);
      for (const g of sector.gates) if (Math.hypot(g.x - hz.x, g.y - hz.y) < hz.radius + 120) errors.push(`${hz.id}: too close to ${g.id}`);
      if (Math.hypot(sector.start.x - hz.x, sector.start.y - hz.y) < hz.radius + 120) errors.push(`${hz.id}: too close to the sector start`);
    }
    for (const l of sector.landmarks) {
      for (const r of Object.keys(l.salvage?.cargo ?? {})) if (!resources.has(r)) errors.push(`${l.id}: salvage gives unknown ${r}`);
      if (l.recover) {
        const towTo = allStationDefs.find((x) => x.id === l.recover!.station);
        if (!hulls.has(l.recover.hull)) errors.push(`${l.id}: tows unknown ${l.recover.hull}`);
        if (!towTo) errors.push(`${l.id}: tows to unknown ${l.recover.station}`);
        else if (towTo.hangar.length === 0) errors.push(`${l.id}: ${l.recover.station} has no hangar`);
        if (l.kind !== 'wreck') errors.push(`${l.id}: only a wreck can be towed`);
      }
      if (l.rescue) {
        // The thing rescued is quest cargo: it keeps through a tow and no market can buy it (no credits to farm).
        const item = resources.get(l.rescue.item);
        if (!item) errors.push(`${l.id}: rescues unknown ${l.rescue.item}`);
        else if (!item.protected) errors.push(`${l.id}: ${l.rescue.item} must be protected quest cargo`);
        if (allStationDefs.some((x) => x.market[l.rescue!.item])) errors.push(`${l.id}: a market lists ${l.rescue.item}; rescued things are not for sale`);
        if (!allStationDefs.some((x) => x.id === l.rescue!.station)) errors.push(`${l.id}: hands over at unknown ${l.rescue.station}`);
        if (!l.salvage) errors.push(`${l.id}: a rescue is taken aboard with SALVAGE (needs salvage)`);
        else if (l.salvage.cargo[l.rescue.item] !== 1) errors.push(`${l.id}: its salvage carries the ${l.rescue.item} (one unit)`);
        if (l.recover) errors.push(`${l.id}: rescued or towed, not both`);
      }
      if (Math.abs(l.x) > sector.halfWidth || Math.abs(l.y) > sector.halfHeight) errors.push(`${l.id}: outside the sector`);
    }
    for (const c of sector.field.clusters) for (const r of c.resources) if (!resources.has(r.resource)) errors.push(`${c.id}: unknown ${r.resource}`);
    for (const c of sector.field.clearings) {
      if (Math.abs(c.x) > sector.halfWidth || Math.abs(c.y) > sector.halfHeight) errors.push(`${c.id}: outside the sector`);
      // A clearing that swallows a rich cluster would silently empty it.
      for (const k of sector.field.clusters) if (Math.hypot(k.x - c.x, k.y - c.y) < c.radius) errors.push(`${c.id}: covers the centre of ${k.id}`);
    }
    for (const site of sector.claimSites) for (const b of Object.keys(site.starterGrants)) if (!buildings.has(b)) errors.push(`${site.id}: starter kit lists unknown ${b}`);
    // Several claims may share a sector, but never their reach: the colony in reach must be one rock, never two.
    for (const [i, a] of sector.claimSites.entries()) for (const b of sector.claimSites.slice(i + 1)) if (Math.hypot(a.x - b.x, a.y - b.y) < a.manageRadius + b.manageRadius) errors.push(`${a.id} and ${b.id}: their manage radii overlap`);
    for (const c of sector.contacts) if (!dialogues.has(c.dialogue)) errors.push(`${c.id}: unknown ${c.dialogue}`);
    // Masterplan v1.1 §10: a contact is someone you talk to, so everyone aboard is a person.
    for (const c of sector.contacts) for (const sp of c.species) {
      const def = species.get(sp);
      if (!def) errors.push(`${c.id}: unknown ${sp}`);
      else if (!def.sentient) errors.push(`${c.id}: ${sp} is not a person; a contact is someone you talk to`);
    }
    for (const a of sector.fixedAsteroids) if (!resources.has(a.resource)) errors.push(`${sector.id}: fixed asteroid uses unknown ${a.resource}`);
    // M6-WORLD-01: wild zones that open a sector's edge for a mission are designed (docs/design/world-edges-and-rocks.md), not built.
    if (sector.edge.opensWith !== null) errors.push(`${sector.id}: edge.opensWith is reserved for wild zones, which are not built yet; leave it null`);
    for (const problem of netProblems(sector)) errors.push(problem);
    for (const r of sector.field.resources) if (!resources.has(r.resource)) errors.push(`${sector.id}: field uses unknown ${r.resource}`);
    if (sector.field.yieldMax < sector.field.yieldMin) errors.push(`${sector.id}: yieldMax < yieldMin`);
  }
  const machines = new Set([...buildings.values()].map((b) => b.machine).filter((m) => m !== null));
  for (const b of buildings.values()) for (const r of Object.keys(b.cost.materials)) if (!resources.has(r)) errors.push(`${b.id}: cost uses unknown ${r}`);
  for (const b of buildings.values()) {
    // One job per building: a machine, a fuel burner, a gun, a shield projector or a trade dock (or none of them).
    const roles = [b.machine !== null, b.fuel !== null, b.turret !== null, b.shield !== null, b.trade !== null].filter(Boolean).length;
    if (roles > 1) errors.push(`${b.id}: a building does one job (machine, fuel, turret, shield or trade)`);
    if (b.fuel !== null && !resources.has(b.fuel.resource)) errors.push(`${b.id}: burns unknown ${b.fuel.resource}`);
    if (b.fuel !== null && b.power <= 0) errors.push(`${b.id}: a fuel burner must supply power`);
    if ((b.turret !== null || b.shield !== null || b.trade !== null) && b.power > 0) errors.push(`${b.id}: a gun, shield or dock draws power, it cannot supply it`);
  }
  for (const r of recipes.values()) {
    if (!machines.has(r.machine)) errors.push(`${r.id}: no building provides machine "${r.machine}"`);
    for (const x of [...Object.keys(r.inputs), ...Object.keys(r.outputs)]) if (!resources.has(x)) errors.push(`${r.id}: unknown ${x}`);
  }
  const voiceIds = new Map<string, string>();
  for (const d of dialogues.values()) {
    for (const node of Object.values(d.nodes)) for (const c of node.choices) for (const e of c.effects) if (e.type === 'reputation' && !factions.has(e.faction)) errors.push(`${d.id}: choice "${c.id}" changes unknown ${e.faction}`);
    for (const node of Object.values(d.nodes)) for (const c of node.choices) for (const e of c.effects) if (e.type === 'learn' && !phraseKnown(e)) errors.push(`${d.id}: choice "${c.id}" teaches unknown ${e.phrase}`);
    if (!d.nodes[d.start]) errors.push(`${d.id}: start node "${d.start}" missing`);
    if (d.repeat !== null && !d.nodes[d.repeat]) errors.push(`${d.id}: repeat node "${d.repeat}" missing`);
    for (const e of d.entries) if (!d.nodes[e.node]) errors.push(`${d.id}: entry node "${e.node}" missing`);
    const reachable = new Set<string>([d.start, ...(d.repeat ? [d.repeat] : []), ...d.entries.map((e) => e.node)]);
    const queue = [...reachable];
    let canEnd = false;
    while (queue.length > 0) {
      const node = d.nodes[queue.pop()!];
      if (!node) continue;
      if (new Set(node.choices.map((c) => c.id)).size !== node.choices.length) errors.push(`${d.id}: duplicate choice ids in a node`);
      for (const c of node.choices) {
        // A repeatable choice pays every time it is taken, so it may only call something back (a wing, a convoy, a
        // transmission) or set flags: nothing that pays, charges or hands over goods twice (M8-CAMPAIGN-CH7, a lost wing
        // mustered again; the M8-CAMPAIGN merge, Zekk's council heard again: a transmission only queues a conversation,
        // never twice at once).
        if (c.repeatable && (c.effects.length === 0 || c.effects.some((e) => e.type !== 'flag' && e.type !== 'wing' && e.type !== 'convoy' && e.type !== 'transmission'))) errors.push(`${d.id}: repeatable choice "${c.id}" may only set flags, call a wing, start a convoy or send a transmission`);
        if (c.next === null) canEnd = true;
        else if (!d.nodes[c.next]) errors.push(`${d.id}: choice "${c.id}" points to missing node "${c.next}"`);
        else if (!reachable.has(c.next)) {
          reachable.add(c.next);
          queue.push(c.next);
        }
      }
    }
    for (const n of Object.keys(d.nodes)) if (!reachable.has(n)) errors.push(`${d.id}: node "${n}" is unreachable`);
    // Translator voices and warm-up text (M5-VOICE-01): a glitch always resolves to the real line.
    for (const [nodeId, node] of Object.entries(d.nodes)) {
      const where = `${d.id}/${nodeId}`;
      if (node.voice !== null) {
        const clips = typeof node.voice === 'string' ? [node.voice] : node.voice;
        // Playback follows the pages (M5-VOICE-03): a paged line has exactly one clip per page, in order.
        const pages = pageCount(node.text);
        if (clips.length !== pages) errors.push(`${where}: ${pages} page(s) but ${clips.length} voice clip(s); a paged line needs one clip per page`);
        if (typeof node.voice !== 'string' && pages < 2) errors.push(`${where}: a one-page line names its clip as a string, not a list`);
        for (const clip of clips) {
          const other = voiceIds.get(clip);
          if (other !== undefined) errors.push(`${where}: voice ${clip} is already used by ${other}`);
          voiceIds.set(clip, where);
        }
      }
      if (node.glitch === null) continue;
      for (const frame of node.glitch.frames) if (frame === node.text) errors.push(`${where}: a glitch frame repeats the settled line`);
      for (const fix of node.glitch.fixes) {
        if (!node.glitch.frames.some((f) => f.toLowerCase().includes(fix.wrong.toLowerCase()))) errors.push(`${where}: mistranslation "${fix.wrong}" appears in no glitch frame`);
        if (!node.text.toLowerCase().includes(fix.right.toLowerCase())) errors.push(`${where}: correction "${fix.right}" is not in the settled line`);
        if (fix.wrong.toLowerCase() === fix.right.toLowerCase()) errors.push(`${where}: mistranslation "${fix.wrong}" corrects to itself`);
      }
    }
    if (!canEnd) errors.push(`${d.id}: conversation can never end`);
  }
  const sector = sectors.get(newGame.sector);
  const hull = hulls.get(newGame.hull);
  if (!sector) errors.push(`new game: unknown ${newGame.sector}`);
  if (!hull) errors.push(`new game: unknown ${newGame.hull}`);
  else {
    let power = 0;
    for (const [slot, moduleId] of Object.entries(newGame.fit)) {
      const s = hull.slots.find((x) => x.id === slot);
      const m = modules.get(moduleId);
      if (!s) errors.push(`new game: hull has no slot ${slot}`);
      if (!m) errors.push(`new game: unknown ${moduleId}`);
      if (s && m && s.type !== m.slotType) errors.push(`new game: ${moduleId} does not fit ${slot}`);
      power += m?.power ?? 0;
    }
    if (power > hull.base.power) errors.push('new game: starting fit exceeds reactor power');
  }
  if (tutorialSteps.at(-1)?.id !== 'free') errors.push('tutorial: last step must be "free"');
  // The HUD fills in only `{stick}` (the thumbstick's side, which mirrors); anything else would show raw.
  for (const step of [...tutorialSteps, ...lessons]) for (const p of `${step.text} ${'dockedText' in step ? (step.dockedText ?? '') : ''} ${step.detail ?? ''}`.match(/\{[^}]*\}/g) ?? []) if (p !== '{stick}') errors.push(`tutorial ${step.id}: unknown placeholder ${p}`);
  if (new Set(lessons.map((l) => l.id)).size !== lessons.length) errors.push('tutorial: duplicate lesson ids');
  // A lesson whose trigger is its own completion could never be seen.
  for (const l of lessons) if (l.done === l.trigger) errors.push(`${l.id}: its trigger and its completion are the same test`);
  for (const l of lessons) if (l.target === 'none' || l.target === 'stick') errors.push(`${l.id}: a lesson points at something the player uses`);

  // Effects anywhere (dialogue choices, mission stages and rewards) must point at real things.
  const landmarks = new Set([...sectors.values()].flatMap((x) => x.landmarks.map((l) => l.id)));
  const allLandmarks = [...sectors.values()].flatMap((x) => x.landmarks);
  /**
   * Scripted encounters by id, as armed: one place each, so an outcome objective always means one fight there. The enemy
   * may differ between the effects that arm it, one per story branch (M8-CAMPAIGN: the Siege Line's flagship is the
   * Siege Ark or the Aegis by the player's pledge), and every enemy armed under the id is checked.
   */
  const encounterDefs = new Map<string, Effect & { type: 'encounter' }>();
  const encounterEnemies = new Map<string, Set<string>>();
  /** Vouchers some effect grants, so a spendVoucher always names one that can be held. */
  const vouchersGranted = new Set<string>();
  const vouchersSpent: { where: string; id: string }[] = [];
  const stoodDown: { where: string; id: string }[] = [];
  /** Convoys started, zones and runs armed by some effect, so an outcome objective can always come about. */
  const scenarioStarts = new Set<string>();
  const scenarioObjectives: { where: string; id: string; known: boolean }[] = [];
  /** Vaults some effect arms, so a vault objective can always come about. */
  const vaultArms = new Set<string>();
  const vaultObjectives: { where: string; id: string }[] = [];
  /** Boss-part objectives (limbs, nodules, beacons, pacified), checked once every effect is known. */
  const partObjectives: { where: string; encounter: string; kind: 'limbs' | 'nodules' | 'beacons' | 'pacified'; count: number }[] = [];
  const stationIds = new Set(allStationDefs.map((x) => x.id));
  const contactIds = new Set([...sectors.values()].flatMap((x) => x.contacts.map((c) => c.id)));
  const checkEffects = (where: string, effects: readonly Effect[]): void => {
    for (const e of effects) {
      if (e.type === 'startMission' && !missions.has(e.mission)) errors.push(`${where}: starts unknown ${e.mission}`);
      if (e.type === 'pin' && e.mission !== null && !missions.has(e.mission)) errors.push(`${where}: pins unknown ${e.mission}`);
      if (e.type === 'transmission' && !dialogues.has(e.dialogue)) errors.push(`${where}: transmits unknown ${e.dialogue}`);
      if ((e.type === 'takeCargo' || e.type === 'giveStorage') && !resources.has(e.resource)) errors.push(`${where}: unknown ${e.resource}`);
      if (e.type === 'giveModule' && !modules.has(e.module)) errors.push(`${where}: gives unknown ${e.module}`);
      if (e.type === 'giveSupply' && !supplies.has(e.supply)) errors.push(`${where}: gives unknown ${e.supply}`);
      if (e.type === 'reputation' && !factions.has(e.faction)) errors.push(`${where}: changes unknown ${e.faction}`);
      if (e.type === 'learn' && !phraseKnown(e)) errors.push(`${where}: teaches unknown ${e.phrase}`);
      if (e.type === 'grantBuilding' && !buildings.has(e.building)) errors.push(`${where}: grants unknown ${e.building}`);
      if (e.type === 'giveDrone' && !drones.has(e.drone)) errors.push(`${where}: gives unknown ${e.drone}`);
      if ((e.type === 'grantBuilding' || e.type === 'giveDrone' || e.type === 'giveStorage') && e.site !== null && !siteIds.has(e.site)) errors.push(`${where}: names unknown claim site ${e.site}`);
      if (e.type === 'giveCargo' && !resources.has(e.resource)) errors.push(`${where}: unknown ${e.resource}`);
      if (e.type === 'standDown') stoodDown.push({ where, id: e.encounter });
      if (e.type === 'convoy' && !scenarios.convoys.has(e.convoy)) errors.push(`${where}: names unknown ${e.convoy}`);
      if (e.type === 'defence' && !scenarios.defences.has(e.defence)) errors.push(`${where}: names unknown ${e.defence}`);
      if (e.type === 'evasion' && !scenarios.runs.has(e.run)) errors.push(`${where}: names unknown ${e.run}`);
      if (e.type === 'expedition' && !expeditions.has(e.expedition)) errors.push(`${where}: names unknown ${e.expedition}`);
      if (e.type === 'wing' && !wings.has(e.wing)) errors.push(`${where}: names unknown ${e.wing}`);
      if (e.type === 'vault') {
        if (!vaults.has(e.vault)) errors.push(`${where}: names unknown ${e.vault}`);
        if (e.action === 'arm') vaultArms.add(e.vault);
      }
      if (e.type === 'catalogue' && !fauna.catalogue.has(e.entry)) errors.push(`${where}: records unknown ${e.entry}`);
      if (e.type === 'voucher') vouchersGranted.add(e.id);
      if (e.type === 'spendVoucher') vouchersSpent.push({ where, id: e.voucher });
      if (e.type === 'voucher') {
        if ((e.hull === null) === (e.hullClass === null)) errors.push(`${where}: a voucher names a hull or a hull class, not both or neither`);
        if (e.hull !== null && ![...shipyard.plans.values()].some((p) => p.hull === e.hull)) errors.push(`${where}: no build plan for ${e.hull}`);
        if (e.hullClass !== null && shipyard.classes[e.hullClass] === undefined) errors.push(`${where}: no bill for class ${e.hullClass} hulls`);
        if (e.partsPermille === 0 && e.assemblyPermille === 0) errors.push(`${where}: a voucher that pays nothing`);
      }
      if ((e.type === 'convoy' && e.action === 'start') || (e.type === 'defence' && e.action === 'arm') || (e.type === 'evasion' && e.action === 'arm')) scenarioStarts.add(e.type === 'convoy' ? e.convoy : e.type === 'defence' ? e.defence : e.run);
      if (e.type === 'contractHull') {
        const station = allStationDefs.find((x) => x.id === e.station);
        if (!shipyard.plans.has(e.plan)) errors.push(`${where}: contracts unknown build plan ${e.plan}`);
        if (!station) errors.push(`${where}: parks a hull at unknown ${e.station}`);
        else if (station.hangar.length === 0) errors.push(`${where}: ${e.station} has no hangar`);
      }
      if (e.type === 'giveHull' || e.type === 'grantHull') {
        const station = allStationDefs.find((x) => x.id === e.station);
        if (!hulls.has(e.hull)) errors.push(`${where}: gives unknown ${e.hull}`);
        if (!station) errors.push(`${where}: parks a hull at unknown ${e.station}`);
        else if (station.hangar.length === 0) errors.push(`${where}: ${e.station} has no hangar`);
      }
      if (e.type === 'encounter') {
        const sec = sectors.get(e.sector);
        const enemy = enemies.get(e.enemy);
        if (!enemy) errors.push(`${where}: arms unknown ${e.enemy}`);
        if (!sec) errors.push(`${where}: arms an encounter in unknown ${e.sector}`);
        else {
          if (Math.abs(e.x) > sec.halfWidth - 100 || Math.abs(e.y) > sec.halfHeight - 100) errors.push(`${where}: encounter post outside ${e.sector}`);
          // It must be possible to fight it: its post and the edge of its radius stay clear of station guns.
          const safe = sec.threat?.safeRadius ?? 600;
          for (const st of sec.stations) if (Math.hypot(st.x - e.x, st.y - e.y) < safe + e.radius) errors.push(`${where}: encounter ${e.id} overlaps ${st.id}'s safe zone`);
        }
        const declared = encounterDefs.get(e.id);
        if (declared && JSON.stringify({ ...declared, enemy: '' }) !== JSON.stringify({ ...e, enemy: '' })) errors.push(`${where}: encounter ${e.id} is armed differently elsewhere`);
        if (!declared) encounterDefs.set(e.id, e);
        encounterEnemies.set(e.id, new Set([...(encounterEnemies.get(e.id) ?? []), e.enemy]));
      }
    }
  };
  // Effects that need a check the player can see first: only dialogue choices can carry them.
  const dialogueOnly = (where: string, effects: readonly Effect[]): void => {
    for (const e of effects) if (e.type === 'giveCargo' || e.type === 'giveHull' || e.type === 'pay' || e.type === 'contractHull') errors.push(`${where}: ${e.type} belongs on a dialogue choice that requires it`);
  };
  for (const d of dialogues.values()) {
    for (const [nodeId, node] of Object.entries(d.nodes)) {
      for (const c of node.choices) {
        checkEffects(`${d.id}/${nodeId}/${c.id}`, c.effects);
        for (const r of c.requires) if (r.type === 'cargo' && !resources.has(r.resource)) errors.push(`${d.id}/${nodeId}/${c.id}: requires unknown ${r.resource}`);
        for (const r of c.requires) if (r.type === 'standing' && !factions.has(r.faction)) errors.push(`${d.id}/${nodeId}/${c.id}: requires standing with unknown ${r.faction}`);
        // A delivery must check the goods before taking them.
        for (const e of c.effects) if (e.type === 'takeCargo' && !c.requires.some((r) => r.type === 'cargo' && r.resource === e.resource && r.units >= e.units)) errors.push(`${d.id}/${nodeId}/${c.id}: takes ${e.resource} without requiring it`);
        // Goods and hulls handed over must fit, and a priced hull must be affordable, before the choice can be picked.
        for (const e of c.effects) if (e.type === 'giveCargo' && !c.requires.some((r) => r.type === 'space' && r.units >= e.units)) errors.push(`${d.id}/${nodeId}/${c.id}: gives ${e.resource} without requiring the space`);
        // A payment must be affordable before the choice can be picked: every pay on the choice, together.
        const paid = c.effects.reduce((n, e) => n + (e.type === 'pay' ? e.amount : 0), 0) + c.effects.reduce((n, e) => n + (e.type === 'giveHull' ? e.price : 0), 0);
        if (c.effects.some((e) => e.type === 'pay') && !c.requires.some((r) => r.type === 'credits' && r.amount >= paid)) errors.push(`${d.id}/${nodeId}/${c.id}: pays without requiring the credits`);
        for (const e of c.effects) {
          if (e.type !== 'giveHull') continue;
          if (!c.requires.some((r) => r.type === 'berth')) errors.push(`${d.id}/${nodeId}/${c.id}: gives a hull without requiring a berth`);
          if (e.price > 0 && !c.requires.some((r) => r.type === 'credits' && r.amount >= e.price)) errors.push(`${d.id}/${nodeId}/${c.id}: sells a hull without requiring the credits`);
        }
        if (c.effects.filter((e) => e.type === 'giveHull' || e.type === 'contractHull').length > 1) errors.push(`${d.id}/${nodeId}/${c.id}: one hull per choice`);
        for (const r of c.requires) if (r.type === 'contract' && !shipyard.plans.has(r.plan)) errors.push(`${d.id}/${nodeId}/${c.id}: requires unknown build plan ${r.plan}`);
        for (const r of c.requires) if (r.type === 'catalogue' && r.count > fauna.catalogue.size) errors.push(`${d.id}/${nodeId}/${c.id}: asks for ${r.count} catalogue entries; there are ${fauna.catalogue.size}`);
        // A contracted build checks the hold, the fee, the licence and a berth first: the same plan at the same fee.
        for (const e of c.effects) if (e.type === 'contractHull' && !c.requires.some((r) => r.type === 'contract' && r.plan === e.plan && r.feePermille === e.feePermille)) errors.push(`${d.id}/${nodeId}/${c.id}: builds ${e.plan} without requiring the contract`);
      }
    }
  }
  const encounterObjectives: { where: string; id: string; outcome: string }[] = [];
  // An elective's stages and effects are checked as a mission's (its start and option effects as start effects).
  for (const m of [...missions.values(), ...[...electivesLoaded.electives.values()].map(electiveAsMission)]) {
    checkEffects(`${m.id} start`, m.startEffects);
    checkEffects(`${m.id} rewards`, m.rewards);
    dialogueOnly(`${m.id} start`, m.startEffects);
    dialogueOnly(`${m.id} rewards`, m.rewards);
    for (const r of m.requires.missions) if (!missions.has(r)) errors.push(`${m.id}: requires unknown ${r}`);
    const ids = new Set<string>();
    for (const stage of m.stages) {
      checkEffects(`${m.id}/${stage.id}`, stage.effects);
      dialogueOnly(`${m.id}/${stage.id}`, stage.effects);
      if (stage.objectives.every((o) => o.optional)) errors.push(`${m.id}/${stage.id}: every objective is optional`);
      // Routes are alternatives: none, or at least two, each with something required, and every routed objective names one.
      if (stage.routes.length === 1) errors.push(`${m.id}/${stage.id}: a single route is not an alternative`);
      const routeIds = new Set<string>();
      for (const r of stage.routes) {
        if (routeIds.has(r.id)) errors.push(`${m.id}/${stage.id}: duplicate route ${r.id}`);
        routeIds.add(r.id);
        checkEffects(`${m.id}/${stage.id}/${r.id}`, r.effects);
        dialogueOnly(`${m.id}/${stage.id}/${r.id}`, r.effects);
        if (!stage.objectives.some((o) => o.route === r.id && !o.optional)) errors.push(`${m.id}/${stage.id}: route ${r.id} has no required objective`);
      }
      for (const o of stage.objectives) {
        if (ids.has(o.id)) errors.push(`${m.id}: duplicate objective id ${o.id}`);
        ids.add(o.id);
        if (o.route !== null && !routeIds.has(o.route)) errors.push(`${m.id}/${o.id}: unknown route ${o.route}`);
        if ((o.kind === 'sell' || o.kind === 'mine') && o.resource !== null && !resources.has(o.resource)) errors.push(`${m.id}/${o.id}: unknown ${o.resource}`);
        if (o.kind === 'sell' && o.substitutes.length > 0) {
          if (o.resource === null) errors.push(`${m.id}/${o.id}: substitutes stand in for a named resource`);
          for (const r of o.substitutes) {
            if (!resources.has(r)) errors.push(`${m.id}/${o.id}: unknown substitute ${r}`);
            else if (r === o.resource || o.substitutes.indexOf(r) !== o.substitutes.lastIndexOf(r)) errors.push(`${m.id}/${o.id}: ${r} is listed twice`);
            else if (o.station !== null && !allStationDefs.find((x) => x.id === o.station)?.market[r]) errors.push(`${m.id}/${o.id}: ${o.station} does not trade ${r}`);
          }
        }
        if ((o.kind === 'carry' || o.kind === 'produce') && !resources.has(o.resource)) errors.push(`${m.id}/${o.id}: unknown ${o.resource}`);
        if (o.kind === 'build' && !buildings.has(o.building)) errors.push(`${m.id}/${o.id}: unknown ${o.building}`);
        if ((o.kind === 'claim' || o.kind === 'build' || o.kind === 'produce' || o.kind === 'drones' || o.kind === 'delivery') && o.site !== null && !siteIds.has(o.site)) errors.push(`${m.id}/${o.id}: unknown claim site ${o.site}`);
        if (((o.kind === 'delivery' && o.by === 'dock') || (o.kind === 'sell' && o.via === 'dock')) && ![...buildings.values()].some((b) => b.trade !== null)) errors.push(`${m.id}/${o.id}: no building runs a trade route`);
        // Automation objectives must be reachable with the content that exists.
        if (o.kind === 'drones' && o.role !== null && ![...drones.values()].some((d) => d.role === o.role)) errors.push(`${m.id}/${o.id}: no drone has the role ${o.role}`);
        if ((o.kind === 'drones' || (o.kind === 'delivery' && o.by === 'drone')) && ![...buildings.values()].some((b) => b.drones > 0)) errors.push(`${m.id}/${o.id}: no building houses drones`);
        if (o.kind === 'delivery' && o.by === 'drone' && ![...drones.values()].some((d) => d.role === 'hauler')) errors.push(`${m.id}/${o.id}: no drone can deliver`);
        if (o.kind === 'salvage' && !landmarks.has(o.landmark)) errors.push(`${m.id}/${o.id}: unknown ${o.landmark}`);
        if (o.kind === 'flag' && o.at !== null && !contactIds.has(o.at)) errors.push(`${m.id}/${o.id}: points at unknown ${o.at}`);
        if (o.kind === 'reach') {
          const sec = sectors.get(o.sector);
          if (!sec) errors.push(`${m.id}/${o.id}: unknown ${o.sector}`);
          else if (Math.abs(o.x) > sec.halfWidth || Math.abs(o.y) > sec.halfHeight) errors.push(`${m.id}/${o.id}: waypoint outside ${o.sector}`);
        }
        if (o.kind === 'produce' && ![...recipes.values()].some((r) => (r.outputs[o.resource] ?? 0) > 0)) errors.push(`${m.id}/${o.id}: no recipe makes ${o.resource}`);
        if ((o.kind === 'buy' || o.kind === 'trade') && o.resource !== null && !resources.has(o.resource)) errors.push(`${m.id}/${o.id}: unknown ${o.resource}`);
        for (const st of o.kind === 'sell' || o.kind === 'buy' ? [o.station] : o.kind === 'trade' ? [o.from, o.to] : o.kind === 'dock' ? [o.station] : []) if (st !== null && !stationIds.has(st)) errors.push(`${m.id}/${o.id}: unknown ${st}`);
        // A station must trade the goods it is asked to buy or sell.
        if ((o.kind === 'sell' || o.kind === 'buy') && o.station !== null && o.resource !== null && !allStationDefs.find((x) => x.id === o.station)?.market[o.resource]) errors.push(`${m.id}/${o.id}: ${o.station} does not trade ${o.resource}`);
        if (o.kind === 'trade' && o.from !== null && o.from === o.to) errors.push(`${m.id}/${o.id}: a trade needs two stations`);
        if (o.kind === 'trade' && o.resource !== null) for (const st of [o.from, o.to]) if (st !== null && !allStationDefs.find((x) => x.id === st)?.market[o.resource]) errors.push(`${m.id}/${o.id}: ${st} does not trade ${o.resource}`);
        if (o.kind === 'acquire' && o.hull !== null && !hulls.has(o.hull)) errors.push(`${m.id}/${o.id}: unknown ${o.hull}`);
        if (o.kind === 'encounter') encounterObjectives.push({ where: `${m.id}/${o.id}`, id: o.encounter, outcome: o.outcome });
        if (o.kind === 'encounter' && o.outcome === 'pacified') partObjectives.push({ where: `${m.id}/${o.id}`, encounter: o.encounter, kind: 'pacified', count: 1 });
        if (o.kind === 'limbs' || o.kind === 'nodules' || o.kind === 'beacons') partObjectives.push({ where: `${m.id}/${o.id}`, encounter: o.encounter, kind: o.kind, count: o.count });
        if (o.kind === 'scanOrganism' && o.enemy !== null && ![...fauna.catalogue.values()].some((c) => c.enemy === o.enemy)) errors.push(`${m.id}/${o.id}: ${o.enemy} has no catalogue entry to scan for`);
        if (o.kind === 'scanOrganism' && fauna.catalogue.size === 0) errors.push(`${m.id}/${o.id}: nothing in the catalogue to scan`);
        if (o.kind === 'scanOrganism' && o.distinct && o.enemy !== null) errors.push(`${m.id}/${o.id}: distinct species of one species`);
        if (o.kind === 'scanOrganism' && o.distinct && o.count > fauna.catalogue.size) errors.push(`${m.id}/${o.id}: asks for ${o.count} species; the catalogue has ${fauna.catalogue.size}`);
        if (o.kind === 'catalogue') {
          for (const c of o.entries) if (!fauna.catalogue.has(c)) errors.push(`${m.id}/${o.id}: unknown ${c}`);
          if (o.count > (o.entries.length > 0 ? o.entries.length : fauna.catalogue.size)) errors.push(`${m.id}/${o.id}: asks for more entries than it can count`);
        }
        if (o.kind === 'rescue' && !allLandmarks.find((l) => l.id === o.landmark)?.rescue) errors.push(`${m.id}/${o.id}: ${o.landmark} has nothing to rescue`);
        if (o.kind === 'vault' || o.kind === 'sentries') {
          const v = vaults.get(o.vault);
          if (!v) errors.push(`${m.id}/${o.id}: unknown ${o.vault}`);
          else {
            vaultObjectives.push({ where: `${m.id}/${o.id}`, id: o.vault });
            if (o.kind === 'vault' && o.consoles !== null && o.consoles > v.consoles.length) errors.push(`${m.id}/${o.id}: ${o.vault} has ${v.consoles.length} consoles`);
            if (o.kind === 'sentries' && o.count > v.sentries.length) errors.push(`${m.id}/${o.id}: ${o.vault} has ${v.sentries.length} sentries`);
          }
        }
        if (o.kind === 'convoy') {
          scenarioObjectives.push({ where: `${m.id}/${o.id}`, id: o.convoy, known: scenarios.convoys.has(o.convoy) });
          const c = scenarios.convoys.get(o.convoy);
          if (c && o.minSurvivors > c.ships.length) errors.push(`${m.id}/${o.id}: asks for ${o.minSurvivors} freighters; ${o.convoy} has ${c.ships.length}`);
        }
        if (o.kind === 'defend') scenarioObjectives.push({ where: `${m.id}/${o.id}`, id: o.defence, known: scenarios.defences.has(o.defence) });
        if (o.kind === 'evade') scenarioObjectives.push({ where: `${m.id}/${o.id}`, id: o.run, known: scenarios.runs.has(o.run) });
        if ((o.kind === 'expedition' || o.kind === 'haul' || o.kind === 'escort') && !expeditions.has(o.expedition)) errors.push(`${m.id}/${o.id}: unknown ${o.expedition}`);
        if (o.kind === 'haul') {
          const x = expeditions.get(o.expedition);
          if ([o.units, o.value, o.checkpoint].every((v) => v === null)) errors.push(`${m.id}/${o.id}: a haul objective needs units, value or a checkpoint`);
          if (o.checkpoint !== null && (o.units !== null || o.value !== null)) errors.push(`${m.id}/${o.id}: a checkpoint objective counts nothing else`);
          if (x && o.checkpoint !== null && o.checkpoint > x.haul.checkpoints.length) errors.push(`${m.id}/${o.id}: ${o.expedition} has ${x.haul.checkpoints.length} checkpoints`);
        }
        if (o.kind === 'escort' && expeditions.get(o.expedition)?.escorts.length === 0) errors.push(`${m.id}/${o.id}: ${o.expedition} offers no escorts`);
        if (o.kind === 'manufacture') {
          if (o.hull !== null && !(o.via === 'restore' ? hulls.has(o.hull) : [...shipyard.plans.values()].some((p) => p.hull === o.hull))) errors.push(`${m.id}/${o.id}: no way to manufacture ${o.hull}`);
          if (o.hullClass !== null && shipyard.classes[o.hullClass] === undefined) errors.push(`${m.id}/${o.id}: no bill for class ${o.hullClass}`);
          if (![...buildings.values()].some((b) => b.shipyard !== null)) errors.push(`${m.id}/${o.id}: no building is a shipyard`);
        }
      }
    }
  }
  // An outcome objective or a stand-down must name an encounter some effect arms, and an outcome it can have.
  for (const o of encounterObjectives) {
    const e = encounterDefs.get(o.id);
    if (!e) errors.push(`${o.where}: no effect arms ${o.id}`);
    else {
      for (const id of encounterEnemies.get(o.id) ?? [e.enemy]) {
        const enemy = enemies.get(id);
        if (o.outcome === 'surrendered' && enemy && enemy.surrender === null) errors.push(`${o.where}: ${id} never surrenders`);
        // Taken by boarding or by surrender (M8-ENDGAME B1): a ship that leaves no hull to take can never be taken.
        if (o.outcome === 'taken' && enemy && enemy.captureHull === null) errors.push(`${o.where}: ${id} leaves no hull to take`);
      }
    }
  }
  for (const v of vouchersSpent) if (!vouchersGranted.has(v.id)) errors.push(`${v.where}: spends ${v.id}, which no effect grants`);
  for (const sd of stoodDown) if (!encounterDefs.has(sd.id)) errors.push(`${sd.where}: stands down unknown ${sd.id}`);
  for (const o of vaultObjectives) if (!vaultArms.has(o.id)) errors.push(`${o.where}: no effect arms ${o.id}`);
  for (const o of partObjectives) {
    const enemy = enemies.get(encounterDefs.get(o.encounter)?.enemy ?? '');
    if (!enemy) continue; // reported above as an unarmed encounter (or below for part objectives)
    const have = o.kind === 'limbs' ? (enemy.parts?.limbs.length ?? 0) : o.kind === 'nodules' ? (enemy.pacify?.nodules.length ?? 0) : o.kind === 'beacons' ? (enemy.pacify?.beacons.length ?? 0) : enemy.pacify === null ? 0 : 1;
    if (o.count > have) errors.push(`${o.where}: ${enemy.id} has ${have} ${o.kind === 'pacified' ? 'pacify route' : o.kind}`);
  }
  for (const o of partObjectives) if (!encounterDefs.has(o.encounter)) errors.push(`${o.where}: no effect arms ${o.encounter}`);
  for (const o of scenarioObjectives) {
    if (!o.known) errors.push(`${o.where}: unknown ${o.id}`);
    else if (!scenarioStarts.has(o.id)) errors.push(`${o.where}: no effect starts or arms ${o.id}`);
  }

  // Mandatory prerequisites must not loop (masterplan §12.1), and every mission must be startable.
  const visiting = new Set<string>();
  const settled = new Set<string>();
  const cycle = (m: string): boolean => {
    if (settled.has(m)) return false;
    if (visiting.has(m)) return true;
    visiting.add(m);
    const found = (missions.get(m)?.requires.missions ?? []).some(cycle);
    visiting.delete(m);
    settled.add(m);
    return found;
  };
  for (const m of missions.keys()) if (cycle(m)) errors.push(`${m}: mission prerequisites form a cycle`);
  const startedBy = new Set<string>();
  for (const d of dialogues.values()) for (const n of Object.values(d.nodes)) for (const c of n.choices) for (const e of c.effects) if (e.type === 'startMission') startedBy.add(e.mission);
  for (const m of missions.values()) for (const e of [...m.startEffects, ...m.rewards, ...m.stages.flatMap((x) => x.effects)]) if (e.type === 'startMission') startedBy.add(e.mission);
  for (const m of missions.values()) if (m.start === 'effect' && !startedBy.has(m.id)) errors.push(`${m.id}: nothing ever starts it`);
  // Expedition events and checkpoints act through the same whitelist (and the same checks) as missions.
  for (const x of expeditions.values()) {
    x.events.forEach((ev, i) => {
      checkEffects(`${x.id} event ${i + 1}`, ev.effects);
      dialogueOnly(`${x.id} event ${i + 1}`, ev.effects);
    });
    x.haul.checkpoints.forEach((cp, i) => {
      checkEffects(`${x.id} checkpoint ${i + 1}`, cp.effects);
      dialogueOnly(`${x.id} checkpoint ${i + 1}`, cp.effects);
    });
  }

  const monitors = loadMonitors(raw.monitors, hulls, sectors, factions, systems, errors);
  const pilot = loadPilot(raw.pilot, errors);
  const randomEncounters = loadRandomEncounters(raw.randomEncounters, sectors, systems, enemies, errors);
  const illustrations = loadIllustrations(raw.illustrations, { sectors, resources, species, languages, vaults }, errors);
  const ambience = loadAmbience(raw.ambience, { sectors, missions, dialogues, expeditions, more: [scenarios, fauna] }, errors);

  // The Falserocks (M6-FAUNA-MIMIC): their gate mission and their first-meeting transmissions exist.
  const fr = fauna.falserocks;
  if (fr !== null) {
    if (!missions.has(fr.fromMission)) errors.push(`fauna falserocks: unknown ${fr.fromMission}`);
    for (const t of [fr.lurker.transmission, fr.mites.transmission, ...(fr.moon ? [fr.moon.transmission] : [])]) if (!dialogues.has(t)) errors.push(`fauna falserocks: unknown ${t}`);
  }
  for (const [k, h] of hulls) hulls.set(k, withSockets(h, sigils, errors));
  // Allied wings (M8-ENGINE): the mission a wing ends with must exist.
  for (const w of wings.values()) if (w.mission !== null && !missions.has(w.mission)) errors.push(`${w.id}: leaves with unknown ${w.mission}`);
  // M8-ENDGAME E1a: lead and pacifist stages, landmark visibility flags, module plans, mastery, specialists, cosmetics.
  errors.push(...missionRuleProblems(missions, sectors));
  errors.push(...modulePlanProblems(shipyard, modules, resources));
  const mastery = loadMastery(raw.mastery, sectors, fauna, errors);
  const specialists = loadSpecialists(raw.specialists, errors);
  const cosmetics = loadCosmetics(raw.cosmetics, errors);
  for (const [i, t] of electivesLoaded.rules.tiers.entries()) for (const r of Object.keys(t.goods)) if (!resources.has(r)) errors.push(`electives: tier ${i + 1} pays unknown ${r}`);
  if (electivesLoaded.rules.tiers.some((t, i) => i > 0 && t.credits < electivesLoaded.rules.tiers[i - 1]!.credits)) errors.push('electives: tier credits must not fall as the tier rises');
  errors.push(...electiveProblems(electivesLoaded.electives, { missions, dialogues, expeditions, sectors, scenarios, vaults, wings, enemies, mastery }));
  if (errors.length > 0) throw new Error(`content validation failed:\n  ${errors.join('\n  ')}`);
  return { resources, modules, hulls, sectors, dialogues, buildings, recipes, drones, enemies, contractTemplates, factions, fleet, languages, utterances, fluency, systems, systemLinks: systemsRaw.links, tutorialSteps, lessons, missions, supplies, newGame, portraits, scenarios, combat, bands, expeditions, wings, shipyard, species, fauna, vaults, monitors, pilot, randomEncounters, illustrations, sigils, ambience, mastery, specialists, cosmetics, electives: electivesLoaded.electives, electiveRules: electivesLoaded.rules };
}

const shipyardSchema = z.strictObject({
  note: z.string().optional(),
  classes: z.strictObject({
    S: z.strictObject({ materials: z.record(id('resource'), z.number().int().min(1).max(1000)), credits: quantity, seconds: z.number().int().min(10).max(3600) }).optional(),
    M: z.strictObject({ materials: z.record(id('resource'), z.number().int().min(1).max(1000)), credits: quantity, seconds: z.number().int().min(10).max(3600) }).optional(),
    H: z.strictObject({ materials: z.record(id('resource'), z.number().int().min(1).max(1000)), credits: quantity, seconds: z.number().int().min(10).max(3600) }).optional(),
    C: z.strictObject({ materials: z.record(id('resource'), z.number().int().min(1).max(1000)), credits: quantity, seconds: z.number().int().min(10).max(3600) }).optional(),
  }),
  plans: z.array(z.strictObject({ id: id('plan'), hull: id('hull'), extra: z.record(id('resource'), z.number().int().min(1).max(200)).default({}), requires: lock })),
  restoration: z.strictObject({ belowPermille: z.number().int().min(100).max(1000), commonPermille: z.number().int().min(100).max(1000), rarePermille: z.number().int().min(100).max(1000), secondsPermille: z.number().int().min(100).max(1000), rare: z.array(id('hull')).default([]) }),
  // Module plans (M8-ENDGAME E1a): a claim's shipyard makes one module from storage, credits and active seconds.
  modules: z
    .array(z.strictObject({ id: id('plan'), module: id('module'), materials: z.record(id('resource'), z.number().int().min(1).max(1000)), credits: quantity, seconds: z.number().int().min(10).max(3600), requires: lock }))
    .max(32)
    .default([]),
  extraSpots: z
    .strictObject({
      note: z.string().optional(),
      listPermille: z.number().int().min(1).max(1000),
      floors: z.strictObject({ S: quantity, M: quantity, H: quantity, C: quantity }),
      stepPermille: z.number().int().min(1000).max(5000),
      roundTo: z.number().int().min(1).max(1000),
      resalePermille: z.number().int().min(0).max(1000),
      alsoTakes: z.array(z.strictObject({ families: z.array(z.string()).min(1), mounts: z.array(z.enum(['fixed', 'port', 'starboard', 'turret'])).min(1) })).default([]),
    })
    .optional(),
});

/** content/shipyard.json: class bills and plans (masterplan §8 manufacturing). Absent = no plans at all. */
function loadShipyard(raw: unknown, hulls: ReadonlyMap<string, HullDef>, resources: ReadonlyMap<string, ResourceDef>, modules: ReadonlyMap<string, ModuleDef>, errors: string[]): ShipyardDef {
  if (raw === undefined) return { classes: {}, plans: new Map(), restoration: { belowPermille: 600, commonPermille: 400, rarePermille: 600, secondsPermille: 500, rare: [] }, extraSpots: null, modules: new Map() };
  const parsed = shipyardSchema.parse(raw);
  const modulePlans = index<ModulePlanDef>('plan', parsed.modules, errors);
  for (const p of parsed.plans) if (modulePlans.has(p.id)) errors.push(`${p.id}: a hull plan and a module plan share the id`);
  const classes = parsed.classes as Partial<Record<HullClass, HullBillDef>>;
  const plans = index<HullPlanDef>('plan', parsed.plans, errors);
  const value = (bag: Readonly<Record<string, number>>): number => Object.entries(bag).reduce((n, [r, k]) => n + k * (resources.get(r)?.referencePrice ?? 0), 0);
  for (const [cls, bill] of Object.entries(classes)) for (const r of Object.keys(bill!.materials)) if (!resources.has(r)) errors.push(`shipyard: class ${cls} uses unknown ${r}`);
  // Masterplan: 1/2/4/6 active minutes light through capital, never hours.
  const minutes: Record<HullClass, number> = { S: 1, M: 2, H: 4, C: 6 };
  for (const [cls, bill] of Object.entries(classes)) if (bill!.seconds !== minutes[cls as HullClass] * 60) errors.push(`shipyard: class ${cls} takes ${minutes[cls as HullClass]} active minutes (has ${bill!.seconds} s)`);
  const planned = new Set<string>();
  for (const p of plans.values()) {
    const hull = hulls.get(p.hull);
    if (!hull) {
      errors.push(`${p.id}: unknown ${p.hull}`);
      continue;
    }
    if (planned.has(p.hull)) errors.push(`${p.id}: ${p.hull} has two plans`);
    planned.add(p.hull);
    const bill = classes[hull.class];
    if (!bill) errors.push(`${p.id}: no bill for class ${hull.class} hulls`);
    for (const r of Object.keys(p.extra)) if (!resources.has(r)) errors.push(`${p.id}: extra uses unknown ${r}`);
    // Masterplan: "a model's additional materials are 0–20% of base bill for standard hulls".
    if (bill && value(p.extra) * 5 > value(bill.materials)) errors.push(`${p.id}: extras are more than 20% of the class bill`);
  }
  for (const h of parsed.restoration.rare) if (!hulls.has(h)) errors.push(`shipyard: restoration lists unknown ${h}`);
  if (parsed.restoration.rarePermille < parsed.restoration.commonPermille) errors.push('shipyard: restoring a rare hull costs at least a common one');
  // Extra spots (M6-HARDPOINTS-02): floors rise with the class; what else a spot takes must be a real family that is
  // not a gun (guns already fit) and fits every spot's size.
  let extraSpots: ShipyardDef['extraSpots'] = null;
  if (parsed.extraSpots !== undefined) {
    const { note, ...x } = parsed.extraSpots;
    void note;
    const f = x.floors;
    if (!(f.S <= f.M && f.M <= f.H && f.H <= f.C)) errors.push('shipyard: extra spot floors must rise with the class (S ≤ M ≤ H ≤ C)');
    for (const t of x.alsoTakes) {
      for (const fam of t.families) {
        const def = modules.get(fam);
        if (!def || def.family !== fam) errors.push(`shipyard: extra spots take unknown module family ${fam}`);
        else if (def.slotType === 'weapon') errors.push(`shipyard: ${fam} is a gun; every opened spot takes guns already`);
        else if (def.size !== 'S') errors.push(`shipyard: ${fam} is size ${def.size}; extras listed here must fit the smallest spot (S)`);
      }
    }
    extraSpots = x;
  }
  return { classes, plans, restoration: parsed.restoration, extraSpots, modules: modulePlans };
}

const manifestBase = { id: z.string().regex(/^[a-z0-9-]+$/), text: z.string().min(1).max(80), required: z.boolean() };
const expeditionsSchema = z.strictObject({
  note: z.string().optional(),
  bands: z.array(
    z.strictObject({
      id: id('band'),
      name: z.string().min(1).max(40),
      kind: z.enum(['ice', 'debris', 'arc']),
      /** M8-ENGINE: quiet (no sweep, warning or burn) while this flag is set. */
      quietWith: flagKey.nullable().default(null),
      system: id('system'),
      sector: id('sector'),
      heading: z.number().min(-7).max(7),
      width: z.number().int().min(60).max(1200),
      speed: z.number().int().min(20).max(400),
      periodSeconds: z.number().int().min(20).max(1800),
      offsetSeconds: z.number().int().min(0).max(1800),
      warnSeconds: z.number().int().min(3).max(60),
      damagePerSecond: z.number().int().min(0).max(100),
      slowPermille: z.number().int().min(0).max(700),
      lanes: z.array(z.strictObject({ at: z.number(), width: z.number().int().min(60).max(1500) })).min(1).max(4),
      description: z.string().min(1).max(200),
    }),
  ).default([]),
  expeditions: z.array(
    z.strictObject({
      id: id('expedition'),
      name: z.string().min(1).max(40),
      system: id('system'),
      sectors: z.array(id('sector')).min(1).max(6),
      launchFrom: z.array(id('station')).max(6).default([]),
      manifest: z.array(
        z.discriminatedUnion('kind', [
          z.strictObject({ ...manifestBase, kind: z.literal('cargo'), resource: id('resource'), units: z.number().int().min(1).max(1000) }),
          z.strictObject({ ...manifestBase, kind: z.literal('space'), units: z.number().int().min(1).max(2000) }),
          z.strictObject({ ...manifestBase, kind: z.literal('hull'), permille: z.number().int().min(100).max(1000) }),
          z.strictObject({ ...manifestBase, kind: z.literal('escort') }),
          z.strictObject({ ...manifestBase, kind: z.literal('fleet'), count: z.number().int().min(1).max(5) }),
        ]),
      ).min(1).max(8),
      coolant: z.strictObject({ resource: id('resource'), units: z.number().int().min(1).max(20) }).nullable().default(null),
      events: z.array(z.strictObject({ atSeconds: z.number().int().min(1).max(7200), text: z.string().min(1).max(120), effects: z.array(effectSchema).min(1) })).max(12).default([]),
      haul: z.strictObject({
        goods: z.array(id('resource')).min(1).max(8),
        to: z.array(id('station')).max(6).default([]),
        units: z.number().int().min(1).max(100_000),
        value: z.number().int().min(1).max(10_000_000),
        checkpoints: z.array(z.strictObject({ units: z.number().int().min(1).max(100_000), text: z.string().min(1).max(120), effects: z.array(effectSchema).default([]) })).max(8).default([]),
      }),
      escorts: z.array(
        z.strictObject({
          id: id('escort'),
          name: z.string().min(1).max(40),
          faction: id('faction'),
          sprite: z.string().min(1),
          ships: z.number().int().min(1).max(4),
          escrowPerShip: z.number().int().min(1).max(100_000),
          hull: z.number().int().min(1).max(5000),
          shield: z.number().int().min(0).max(5000),
          dps: z.number().int().min(1).max(100),
          range: z.number().int().min(60).max(800),
          damageType: z.enum(['kinetic', 'energy', 'ion', 'explosive']).default('kinetic'),
          coverPermille: z.number().int().min(0).max(300),
          collisionRadius: z.number().positive().max(80),
          mount: z.strictObject({ kind: mountKind, turnDegreesPerSecond: z.number().int().min(10).max(720) }),
          description: z.string().min(1).max(200),
        }),
      ).max(4).default([]),
      description: z.string().min(1).max(320),
    }),
  ).default([]),
  /** Allied wings (M8-ENGINE): the escort format without escrow, plus the system they fly in and the mission that ends them. */
  wings: z.array(
    z.strictObject({
      id: id('wing'),
      name: z.string().min(1).max(40),
      faction: id('faction'),
      sprite: z.string().min(1),
      system: id('system'),
      mission: id('mission').nullable().default(null),
      ships: z.number().int().min(1).max(4),
      dps: z.number().int().min(1).max(100),
      range: z.number().int().min(60).max(800),
      damageType: z.enum(['kinetic', 'energy', 'ion', 'explosive']).default('kinetic'),
      coverPermille: z.number().int().min(0).max(300),
      hull: z.number().int().min(1).max(5000),
      shield: z.number().int().min(0).max(5000),
      collisionRadius: z.number().positive().max(80),
      mount: z.strictObject({ kind: mountKind, turnDegreesPerSecond: z.number().int().min(10).max(720) }),
    }),
  ).max(16).default([]),
});

/**
 * content/expeditions.json: moving hazard bands and expeditions. An entry belongs to a `system`; while that system
 * has no sectors yet (it is listed on the map of the Reach but not built: Pale before its sectors exist) the entry
 * is **dormant**: everything else in it is checked, but its sector references wait, and it is left out of the
 * loaded content (it can do nothing: no one can fly there). Once the system has any sectors, every sector it names
 * must exist and belong to it, and the entry is live. Other content cannot point at a dormant entry.
 * Allied wings (M8-ENGINE) are always live: they name no sector. Their faction and system must exist, and their guns
 * sit on a mount with arcs, as an escort's do (the mission they end with is checked once missions are loaded).
 */
function loadExpeditions(raw: unknown, sectors: ReadonlyMap<string, SectorDef>, systems: ReadonlyMap<string, SystemDef>, resources: ReadonlyMap<string, ResourceDef>, factions: ReadonlyMap<string, FactionDef>, hulls: ReadonlyMap<string, HullDef>, errors: string[]): { bands: Map<string, BandDef>; expeditions: Map<string, ExpeditionDef>; wings: Map<string, WingDef> } {
  const bands = new Map<string, BandDef>();
  const expeditions = new Map<string, ExpeditionDef>();
  const wings = new Map<string, WingDef>();
  if (raw === undefined) return { bands, expeditions, wings };
  const parsed = expeditionsSchema.parse(raw);
  const live = (where: string, system: string, named: readonly string[]): boolean => {
    const sys = systems.get(system);
    if (!sys) {
      errors.push(`${where}: unknown ${system}`);
      return false;
    }
    if (sys.sectors.length === 0) return false;
    let ok = true;
    for (const sec of named) {
      if (!sectors.has(sec)) {
        errors.push(`${where}: unknown ${sec}`);
        ok = false;
      } else if (sectors.get(sec)!.system !== system) {
        errors.push(`${where}: ${sec} is not in ${system}`);
        ok = false;
      }
    }
    return ok;
  };
  // A lane must let the largest hull through with room to steer.
  const widest = Math.max(...[...hulls.values()].map((h) => h.collisionRadius));
  const seen = new Set<string>();
  for (const b of parsed.bands as BandDef[]) {
    if (seen.has(b.id)) errors.push(`duplicate band id ${b.id}`);
    seen.add(b.id);
    for (const l of b.lanes) if (l.width < 2 * widest + 40) errors.push(`${b.id}: a lane ${l.width} wide is too narrow for the largest hull (needs ${2 * widest + 40})`);
    if (!live(b.id, b.system, [b.sector])) continue;
    const sector = sectors.get(b.sector)!;
    const along = Math.abs(Math.sin(b.heading)) * sector.halfWidth + Math.abs(Math.cos(b.heading)) * sector.halfHeight;
    const across = Math.abs(Math.cos(b.heading)) * sector.halfWidth + Math.abs(Math.sin(b.heading)) * sector.halfHeight;
    const sweep = (2 * along + b.width) / b.speed;
    if (b.warnSeconds + sweep > b.periodSeconds) errors.push(`${b.id}: its warning and sweep (${Math.ceil(b.warnSeconds + sweep)} s) do not fit its ${b.periodSeconds} s period`);
    for (const l of b.lanes) if (Math.abs(l.at) + l.width / 2 > across) errors.push(`${b.id}: a lane lies outside ${b.sector}`);
    bands.set(b.id, b);
  }
  for (const x of parsed.expeditions as unknown as ExpeditionDef[]) {
    if (expeditions.has(x.id) || seen.has(x.id)) errors.push(`duplicate expedition id ${x.id}`);
    seen.add(x.id);
    for (const r of [...x.haul.goods, ...(x.coolant ? [x.coolant.resource] : []), ...x.manifest.flatMap((m) => (m.kind === 'cargo' ? [m.resource] : []))]) if (!resources.has(r)) errors.push(`${x.id}: unknown ${r}`);
    if (new Set(x.manifest.map((m) => m.id)).size !== x.manifest.length) errors.push(`${x.id}: duplicate manifest lines`);
    if (x.manifest.some((m) => m.kind === 'escort') && x.escorts.length === 0) errors.push(`${x.id}: the manifest asks for escorts nobody offers`);
    if (x.manifest.some((m) => m.kind === 'escort' && m.required)) errors.push(`${x.id}: escorts are a choice, never required to launch`);
    for (const o of x.escorts) if (!factions.has(o.faction)) errors.push(`${x.id}/${o.id}: unknown ${o.faction}`);
    if (new Set(x.escorts.map((o) => o.id)).size !== x.escorts.length) errors.push(`${x.id}: duplicate escort ids`);
    // Escort ships are crewed ships: their guns sit on a mount with arcs (M6-FIX-02), never all round.
    for (const o of x.escorts) if (o.mount.kind === 'omni') errors.push(`${x.id}/${o.id}: an escort's guns need a mount with arcs, not omni`);
    if (x.events.some((e, i) => i > 0 && e.atSeconds < x.events[i - 1]!.atSeconds)) errors.push(`${x.id}: timed events run in order`);
    const cps = x.haul.checkpoints;
    if (cps.some((c, i) => i > 0 && c.units <= cps[i - 1]!.units)) errors.push(`${x.id}: checkpoints rise`);
    if (cps.some((c) => c.units > x.haul.units)) errors.push(`${x.id}: a checkpoint past the haul target`);
    if (!live(x.id, x.system, x.sectors)) continue;
    expeditions.set(x.id, x);
  }
  for (const w of parsed.wings as WingDef[]) {
    if (wings.has(w.id) || seen.has(w.id)) errors.push(`duplicate wing id ${w.id}`);
    seen.add(w.id);
    if (!factions.has(w.faction)) errors.push(`${w.id}: unknown ${w.faction}`);
    if (!systems.has(w.system)) errors.push(`${w.id}: unknown ${w.system}`);
    // Wing ships are crewed ships: their guns sit on a mount with arcs, never all round (as escorts, M6-FIX-02).
    if (w.mount.kind === 'omni') errors.push(`${w.id}: a wing's guns need a mount with arcs, not omni`);
    wings.set(w.id, w);
  }
  return { bands, expeditions, wings };
}

/** The combat tables hold together, and only weapons, shields and armour have editions. */
function checkCombatContent(combat: CombatRulesDef, authored: readonly (ModuleDef & { readonly editions: readonly string[] })[]): string[] {
  const errors: string[] = [];
  const types = combat.damageTypes.map((d) => d.id);
  if (new Set(types).size !== types.length) errors.push('combat: each damage type once');
  if (combat.heat.resumeBelow >= combat.heat.max) errors.push('combat: heat must resume below its maximum');
  if (combat.tracking.smallRadius >= combat.tracking.largeRadius) errors.push('combat: tracking small radius must be below the large radius');
  if (!combat.sizes.S.includes('S')) errors.push('combat: small hulls must take S modules');
  for (const m of authored) {
    if (m.editions.length > 0 && !(m.effects.weapon || m.effects.shield || m.effects.armour)) errors.push(`${m.id}: editions are for weapons, shields and armour`);
    if (new Set(m.editions).size !== m.editions.length) errors.push(`${m.id}: an edition listed twice`);
    const w = m.effects.weapon;
    if (w?.missile && w.cadenceTicks < 10) errors.push(`${m.id}: missiles fire in salvos (cadence at least 10 ticks)`);
  }
  errors.push(...checkMounts(combat.mounts));
  return errors;
}

/**
 * Firing arcs (M6-COMBAT-01; caps since M6-COMBAT-05): each mount kind's arcs are the cap on its guns, inside which the
 * hull's own art decides (src/content/hull-arcs.ts). Every hull mount's cap covers the nose; a side mount's cap covers
 * its own flank and never the other one; a fixed mount is narrower than a turret; a broadside covers both flanks and
 * not the nose; omni covers everything.
 */
function checkMounts(mounts: CombatRulesDef['mounts']): string[] {
  const errors: string[] = [];
  const covers = (kind: keyof CombatRulesDef['mounts'], degrees: number): boolean => mounts[kind].arcs.some((a) => Math.abs((((degrees - a.centre) % 360) + 540) % 360 - 180) <= a.width / 2);
  const span = (kind: keyof CombatRulesDef['mounts']): number => mounts[kind].arcs.reduce((n, a) => n + a.width, 0);
  for (const kind of ['fixed', 'port', 'starboard', 'turret', 'main'] as const) if (!covers(kind, 0)) errors.push(`combat: the ${kind} mount must cover the nose (0°)`);
  if (!covers('port', -90) || covers('port', 90)) errors.push('combat: a port mount covers its own flank (-90°) and never starboard (+90°)');
  if (!covers('starboard', 90) || covers('starboard', -90)) errors.push('combat: a starboard mount covers its own flank (+90°) and never port (-90°)');
  if (span('fixed') >= span('turret')) errors.push('combat: a fixed mount must be narrower than a turret');
  if (!covers('broadside', 90) || !covers('broadside', -90) || covers('broadside', 0)) errors.push('combat: a broadside covers both flanks and not the nose');
  if (span('omni') < 360) errors.push('combat: an omni mount covers all round (360°)');
  // A cap only widens: every bearing in a kind's arcs is inside its cap (M6-COMBAT-05).
  for (const [kind, m] of Object.entries(mounts)) if (m.cap !== undefined && arcsSpan(intersectArcs(m.arcs, m.cap)) < arcsSpan(m.arcs)) errors.push(`combat: the ${kind} mount's cap must contain its arcs`);
  if (mounts.fixed.tracks) errors.push('combat: a fixed mount does not track');
  if (!mounts.turret.tracks) errors.push('combat: a turret tracks');
  // A main mount (M7-MAIN-GUNS; owner 2026-12-09: "so that they can shoot from every direction") bears all round and tracks.
  if (span('main') < 360 || arcsSpan(mounts.main.cap ?? mounts.main.arcs) < 360 || !mounts.main.tracks) errors.push('combat: a main mount covers all round (360°) and tracks');
  return errors;
}

/**
 * content/scenarios.json (src/domain/scenarios.ts): convoys, defended zones and evasion runs. Every point lies
 * inside its sector; raiders are ordinary enemies (no bosses or patrols); a convoy's ambushes fall on its path;
 * a zone's site belongs to its sector.
 */
function loadScenarios(raw: unknown, sectors: ReadonlyMap<string, SectorDef>, enemies: ReadonlyMap<string, EnemyDef>, factions: ReadonlyMap<string, FactionDef>, errors: string[]): ScenariosDef {
  const parsed = scenariosSchema.parse(raw ?? {});
  const convoys = index<ConvoyDef>('convoy', parsed.convoys, errors);
  const defences = index<DefenceDef>('defence', parsed.defences, errors);
  const runs = index<RunDef>('run', parsed.runs, errors);
  const inside = (where: string, sectorId: string, pts: readonly { x: number; y: number }[]): void => {
    const sec = sectors.get(sectorId);
    if (!sec) return;
    for (const p of pts) if (Math.abs(p.x) > sec.halfWidth - 40 || Math.abs(p.y) > sec.halfHeight - 40) errors.push(`${where}: point (${p.x}, ${p.y}) outside ${sectorId}`);
  };
  const raider = (where: string, enemy: string): void => {
    const e = enemies.get(enemy);
    if (!e) errors.push(`${where}: unknown ${enemy}`);
    else if (e.boss !== null || e.patrol !== null) errors.push(`${where}: ${enemy} is a boss or a patrol; set pieces send ordinary raiders`);
  };
  for (const c of convoys.values()) {
    if (!sectors.has(c.sector)) errors.push(`${c.id}: unknown ${c.sector}`);
    if (!factions.has(c.faction)) errors.push(`${c.id}: unknown ${c.faction}`);
    inside(c.id, c.sector, c.path);
    c.ambushes.forEach((a, i) => {
      if (a.atWaypoint >= c.path.length - 1) errors.push(`${c.id}: ambush ${i} springs at waypoint ${a.atWaypoint}, past the path's last leg`);
      for (const e of a.enemies) raider(`${c.id}: ambush ${i}`, e);
      if (i > 0 && a.atWaypoint < c.ambushes[i - 1]!.atWaypoint) errors.push(`${c.id}: ambushes must be in path order`);
    });
  }
  for (const d of defences.values()) {
    const sec = sectors.get(d.sector);
    if (!sec) errors.push(`${d.id}: unknown ${d.sector}`);
    else if (d.site !== null && !sec.claimSites.some((x) => x.id === d.site)) errors.push(`${d.id}: ${d.site} is not in ${d.sector}`);
    if (d.site === null) inside(d.id, d.sector, [d]);
    d.waves.forEach((w, i) => {
      for (const e of w.enemies) raider(`${d.id}: wave ${i}`, e);
      inside(`${d.id}: wave ${i}`, d.sector, w.from);
    });
  }
  for (const r of runs.values()) {
    if (!sectors.has(r.sector)) errors.push(`${r.id}: unknown ${r.sector}`);
    inside(r.id, r.sector, [r.start, ...r.waypoints, ...r.interceptors.map((x) => x.from)]);
    for (const it of r.interceptors) raider(`${r.id}: interceptor`, it.enemy);
    if (r.interceptors.some((x, i) => i > 0 && x.delaySeconds < r.interceptors[i - 1]!.delaySeconds)) errors.push(`${r.id}: interceptors must launch in order`);
  }
  return { convoys, defences, runs };
}

/**
 * A sanctum (M7-SANCTUM-01) carries its keeper and sells only sigils; it has no market, hangar, job board, repairs,
 * language or restricted list (it is not a port). An ordinary station has no keeper block. Pure; exported for tests.
 */
export function sanctumProblems(st: StationDef, speciesKnown: (id: string) => boolean, slotTypeOf: (module: string) => string | undefined): string[] {
  const out: string[] = [];
  if (st.kind === 'station') {
    if (st.sanctum !== null) out.push(`${st.id}: only a sanctum has a keeper`);
    return out;
  }
  if (st.sanctum === null) out.push(`${st.id}: a sanctum needs its keeper`);
  else if (!speciesKnown(st.sanctum.species)) out.push(`${st.id}: keeper of unknown ${st.sanctum.species}`);
  if (Object.keys(st.market).length > 0 || st.hangar.length > 0 || st.contracts !== null || st.repairPricePerHull !== 0 || st.language !== null || st.hail !== null || st.phrasebook !== null || st.restricted !== null || st.brokerPercent !== 0) out.push(`${st.id}: a sanctum has no market, hangar, ship broker, jobs, repairs, language or restricted list`);
  for (const m of st.moduleShop) if (slotTypeOf(m) !== 'sigil') out.push(`${st.id}: a sanctum sells only sigils (not ${m})`);
  return out;
}

// ---------- M8-ENDGAME E1a (docs/design/endgame-side-quests-2026-12.md §8.2, §9 "Code contracts") ----------

/**
 * Lead stages (§8.2): only stage 0 of a `primary: false` mission, with exactly one objective, a `flag` at a contact, and
 * no routes. Pacifist stages (`forbid: 'kills'`): the stage must name its sectors (a `reach`, or a `flag` at a contact)
 * and cannot also be a lead. Landmark visibility: `showWith` and `hideWith` differ.
 */
function missionRuleProblems(missions: ReadonlyMap<string, MissionDef>, sectors: ReadonlyMap<string, SectorDef>): string[] {
  const out: string[] = [];
  for (const m of missions.values()) {
    m.stages.forEach((st, i) => {
      const where = `${m.id}/${st.id}`;
      if (st.lead) {
        if (i !== 0) out.push(`${where}: only stage 0 can be a lead stage`);
        if (m.primary) out.push(`${where}: a lead stage belongs to a side job (primary: false)`);
        const only = st.objectives[0];
        if (st.objectives.length !== 1 || only?.kind !== 'flag' || only.at === null) out.push(`${where}: a lead stage has exactly one flag objective at a contact`);
        if (st.routes.length > 0) out.push(`${where}: a lead stage has no routes`);
        if (st.forbid !== null) out.push(`${where}: a lead stage cannot be a pacifist stage`);
      }
      if (st.forbid === 'kills' && stageSectors(st, sectors).length === 0) out.push(`${where}: a pacifist stage names its sectors (a reach objective, or a flag at a contact)`);
    });
  }
  for (const sec of sectors.values()) for (const l of sec.landmarks) if (l.showWith !== null && l.showWith === l.hideWith) out.push(`${l.id}: showWith and hideWith are the same flag`);
  return out;
}

/** Module plans (§8.1): a real module and real materials, a positive bill. */
function modulePlanProblems(shipyard: ShipyardDef, modules: ReadonlyMap<string, ModuleDef>, resources: ReadonlyMap<string, ResourceDef>): string[] {
  const out: string[] = [];
  const made = new Set<string>();
  for (const p of shipyard.modules.values()) {
    if (!modules.has(p.module)) out.push(`${p.id}: makes unknown ${p.module}`);
    if (made.has(p.module)) out.push(`${p.id}: ${p.module} has two module plans`);
    made.add(p.module);
    if (Object.keys(p.materials).length === 0) out.push(`${p.id}: a module plan needs materials`);
    for (const r of Object.keys(p.materials)) if (!resources.has(r)) out.push(`${p.id}: uses unknown ${r}`);
  }
  return out;
}

const MASTERY_KINDS = ['throughput', 'capitalBuilt', 'supplyChain', 'hullsKnown', 'hullsOwned', 'tierWin', 'capitalRecovered', 'electiveWon', 'sectorsSurveyed', 'landmarksScanned', 'catalogue', 'highVolumeContract', 'profitableRoutes', 'turnover'] as const;
/** The draft numbers of §4.4: what a part's kind reads when the file leaves it out. */
export const MASTERY_DEFAULTS: MasteryParamsDef = { units: 100, minutes: 5, hullClass: 'C', systems: 3, permille: 500, tier: 5, tag: 'battle', elective: null, count: 3, credits: 1_000_000 };
const masteryParams = z
  .strictObject({
    units: z.number().int().min(1).max(10_000).optional(),
    minutes: z.number().int().min(1).max(60).optional(),
    hullClass: z.enum(['S', 'M', 'H', 'C']).optional(),
    systems: z.number().int().min(1).max(8).optional(),
    permille: z.number().int().min(1).max(1000).optional(),
    tier: z.number().int().min(1).max(5).optional(),
    tag: z.enum(['battle', 'haul', 'defence', 'escort', 'run', 'rescue', 'pacifist-ok']).optional(),
    elective: id('elective').optional(),
    count: z.number().int().min(1).max(16).optional(),
    credits: z.number().int().min(1).max(1_000_000_000).optional(),
  })
  .default({});
const masterySchema = z.strictObject({
  note: z.string().optional(),
  goals: z.array(z.strictObject({ id: id('mastery'), name: z.string().min(1).max(30), parts: z.array(z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), kind: z.enum(MASTERY_KINDS), params: masteryParams })).length(3) })).max(5),
  relicSites: z.array(id('landmark')).max(6).default([]),
  specimens: z.array(id('codex')).max(6).default([]),
});

/** A part's params with the draft numbers filled in where the file leaves them out. */
function withDefaults(given: Partial<Record<keyof MasteryParamsDef, unknown>>): MasteryParamsDef {
  const kept = Object.fromEntries(Object.entries(given).filter(([, v]) => v !== undefined));
  return { ...MASTERY_DEFAULTS, ...kept } as MasteryParamsDef;
}

/** content/mastery.json (§4.4): at most five goals of three parts each; every landmark and specimen it names exists. Absent = none. */
function loadMastery(raw: unknown, sectors: ReadonlyMap<string, SectorDef>, fauna: FaunaDef, errors: string[]): MasteryDef {
  if (raw === undefined) return { goals: [], relicSites: [], specimens: [] };
  const parsed = masterySchema.parse(raw);
  const goals = parsed.goals.map((g) => ({ id: g.id, name: g.name, parts: g.parts.map((p) => ({ id: p.id, kind: p.kind, params: withDefaults(p.params) })) }));
  index('mastery goal', goals, errors);
  for (const g of goals) {
    if (new Set(g.parts.map((p) => p.id)).size !== g.parts.length) errors.push(`${g.id}: two parts share an id`);
    for (const p of g.parts) if (p.kind === 'electiveWon' && p.params.elective === null) errors.push(`${g.id}/${p.id}: an electiveWon part names its elective`);
  }
  const landmarks = new Set([...sectors.values()].flatMap((s) => s.landmarks.map((l) => l.id)));
  for (const l of parsed.relicSites) if (!landmarks.has(l)) errors.push(`mastery: relic site ${l} is not a landmark`);
  for (const c of parsed.specimens) if (!fauna.catalogue.has(c)) errors.push(`mastery: specimen ${c} is not a catalogue entry`);
  if (new Set(parsed.relicSites).size !== parsed.relicSites.length || new Set(parsed.specimens).size !== parsed.specimens.length) errors.push('mastery: a relic site or specimen is listed twice');
  return { goals, relicSites: parsed.relicSites, specimens: parsed.specimens };
}

const SPECIALIST_KINDS = ['fleetMining', 'towFee', 'restoreParts', 'restoreTime', 'assembly', 'hullPrice', 'repair', 'fuelPrice', 'brokerage'] as const;
const specialistsSchema = z.strictObject({
  note: z.string().optional(),
  specialists: z
    .array(
      z.strictObject({
        id: id('specialist'),
        name: z.string().min(1).max(40),
        unlockedBy: flagKey,
        effects: z.array(z.strictObject({ kind: z.enum(SPECIALIST_KINDS), permille: z.number().int().min(500).max(1500), hullClass: z.enum(['S', 'M', 'H', 'C']).nullable().default(null) })).min(1).max(3),
        description: z.string().min(1).max(160),
      }),
    )
    .max(16),
});

/** content/specialists.json (§4.5): at most sixteen, each one to three effects. Absent = none. */
function loadSpecialists(raw: unknown, errors: string[]): Map<string, SpecialistDef> {
  if (raw === undefined) return new Map();
  return index<SpecialistDef>('specialist', specialistsSchema.parse(raw).specialists, errors);
}

const rampId = z.string().regex(/^[a-z0-9-]+$/);
const cosmeticsSchema = z.strictObject({
  note: z.string().optional(),
  liveries: z.array(z.strictObject({ id: id('livery'), name: z.string().min(1).max(40), unlockedBy: flagKey.nullable(), swaps: z.record(rampId, rampId) })).max(16).default([]),
  titles: z.array(z.strictObject({ id: id('title'), name: z.string().min(1).max(30), unlockedBy: flagKey })).max(16).default([]),
  decals: z.array(z.strictObject({ id: id('decal'), name: z.string().min(1).max(40), sprite: z.string().min(1).max(120), unlockedBy: flagKey })).max(16).default([]),
  monuments: z.array(z.strictObject({ id: id('monument'), name: z.string().min(1).max(40), sprite: z.string().min(1).max(120), unlockedBy: flagKey, slot: z.number().int().min(0).max(5) })).max(6).default([]),
});

/**
 * content/cosmetics.json (§4.5). `livery.standard` (every ship's own paint) is always unlocked whether or not it is
 * listed; listed, it has no lock and swaps nothing. Monuments each take their own slot. Absent = none.
 */
function loadCosmetics(raw: unknown, errors: string[]): CosmeticsDef {
  if (raw === undefined) return { liveries: new Map(), titles: new Map(), decals: new Map(), monuments: new Map() };
  const parsed = cosmeticsSchema.parse(raw);
  const liveries = index('livery', parsed.liveries, errors);
  const standard = liveries.get('livery.standard');
  if (standard && (standard.unlockedBy !== null || Object.keys(standard.swaps).length > 0)) errors.push('livery.standard: the standard livery has no lock and swaps nothing');
  const monuments = index('monument', parsed.monuments, errors);
  if (new Set(parsed.monuments.map((m) => m.slot)).size !== parsed.monuments.length) errors.push('cosmetics: two monuments share a slot');
  return { liveries, titles: index('title', parsed.titles, errors), decals: index('decal', parsed.decals, errors), monuments };
}

// ---------- M8-ENDGAME E1b (docs/design/endgame-side-quests-2026-12.md §4.3, §8.1, §9 "Code contracts") ----------

const ELECTIVE_TAGS = ['battle', 'haul', 'defence', 'escort', 'run', 'rescue', 'pacifist-ok'] as const;
const bonus = z.number().int().min(0).max(1000);
const electiveTierSchema = z.strictObject({
  hullPermille: z.number().int().min(1000).max(4000),
  damagePermille: z.number().int().min(1000).max(4000),
  escorts: z.number().int().min(0).max(3),
  haulPermille: z.number().int().min(1000).max(5000),
  credits: z.number().int().min(0).max(1_000_000),
  goods: z.record(id('resource'), z.number().int().min(1).max(100)),
});
const pieceList = <P extends string>(prefix: P) => z.array(id(prefix)).max(8).default([]);
const electiveSchema = z.strictObject({
  id: id('elective'),
  name: z.string().min(1).max(40),
  summary: z.string().min(1).max(240),
  // M8-ENDGAME B2: the board's line and the plain-words reason it is not open yet (W1's words; U2 reads both).
  board: z.string().min(1).max(90),
  lockedText: z.string().min(1).max(120).nullable().default(null),
  // M8-ENDGAME-POLISH-01: what the recommended fit needs that its hull class and damage do not say (words only, no rule).
  fitNote: z.string().min(1).max(90).nullable().default(null),
  boards: z.array(id('station')).min(1).max(3),
  sectors: z.array(id('sector')).min(1).max(3),
  tags: z.array(z.enum(ELECTIVE_TAGS)).min(1).max(ELECTIVE_TAGS.length),
  requires: z.strictObject({ flags: z.array(flagKey).max(8).default([]), claims: z.number().int().min(0).max(MAX_CLAIM_SLOTS).default(0) }),
  minutes: z.tuple([z.number().int().min(1), z.number().int().min(1)]).refine(([a, b]) => a <= b, 'minutes must be [min, max]'),
  payPermille: z.number().int().min(800).max(1200),
  recommended: z.array(z.strictObject({ hullClass: z.enum(['S', 'M', 'H', 'C']), dps: z.number().int().min(1).max(100_000) })).length(5),
  options: z.array(z.strictObject({ id: z.string().regex(/^[a-z0-9-]+$/), label: z.string().min(1).max(40), requires: z.strictObject({ site: id('site').nullable().default(null) }).default({ site: null }), effects: z.record(z.string().regex(/^[a-z0-9-]+$/), z.array(effectSchema)).default({}) })).max(3).default([]),
  wing: id('wing').nullable().default(null),
  escort: id('enemy').nullable().default(null),
  startEffects: z.array(effectSchema).default([]),
  pieces: z.strictObject({ encounters: pieceList('encounter'), convoys: pieceList('convoy'), defences: pieceList('defence'), runs: pieceList('run'), vaults: pieceList('vault'), landmarks: pieceList('landmark') }),
  stages: z.array(stageSchema).min(1).max(6),
});
const electivesFileSchema = z.strictObject({
  note: z.string().optional(),
  tiers: z.array(electiveTierSchema).length(5),
  firstClearPermille: z.number().int().min(1000).max(3000),
  conditions: z.strictObject({ 'max-threat': bonus, 'fixed-loadout': bonus, 'escort-only': bonus, pacifist: bonus, 'low-cost': bonus }),
  lowCostPerTier: z.number().int().min(0).max(1_000_000),
  electives: z.array(electiveSchema).max(16).default([]),
});

/** The plan's draft numbers (§4.3): what the rules are when content/electives.json is absent. */
export const ELECTIVE_RULE_DEFAULTS: ElectiveRulesDef = {
  tiers: [
    { hullPermille: 1000, damagePermille: 1000, escorts: 0, haulPermille: 1000, credits: 8000, goods: { 'resource.exotic-matter': 2, 'resource.relic-core': 1 } },
    { hullPermille: 1250, damagePermille: 1100, escorts: 1, haulPermille: 1500, credits: 14_000, goods: { 'resource.exotic-matter': 4, 'resource.relic-core': 2 } },
    { hullPermille: 1500, damagePermille: 1250, escorts: 1, haulPermille: 2000, credits: 22_000, goods: { 'resource.exotic-matter': 6, 'resource.relic-core': 3, 'resource.phase-matrix': 1 } },
    { hullPermille: 2000, damagePermille: 1500, escorts: 2, haulPermille: 2500, credits: 32_000, goods: { 'resource.exotic-matter': 9, 'resource.relic-core': 4, 'resource.phase-matrix': 1 } },
    { hullPermille: 2500, damagePermille: 1800, escorts: 3, haulPermille: 3000, credits: 45_000, goods: { 'resource.exotic-matter': 12, 'resource.relic-core': 6, 'resource.phase-matrix': 2 } },
  ],
  firstClearPermille: 1500,
  conditions: { 'max-threat': 0, 'fixed-loadout': 150, 'escort-only': 200, pacifist: 250, 'low-cost': 150 },
  lowCostPerTier: 1000,
};

/** content/electives.json, parsed (cross-checks come later, in `electiveProblems` and the mission checks). Absent = none. */
function parseElectives(raw: unknown, errors: string[]): { readonly electives: Map<string, ElectiveDef>; readonly rules: ElectiveRulesDef } {
  if (raw === undefined) return { electives: new Map(), rules: ELECTIVE_RULE_DEFAULTS };
  const parsed = electivesFileSchema.parse(raw);
  const electives = index<ElectiveDef>('elective', parsed.electives as ElectiveDef[], errors);
  return { electives, rules: { tiers: parsed.tiers, firstClearPermille: parsed.firstClearPermille, conditions: parsed.conditions, lowCostPerTier: parsed.lowCostPerTier } };
}

/** An elective seen as a mission, for the shared stage and effect checks: its start and option effects are its start effects. */
function electiveAsMission(e: ElectiveDef): MissionDef {
  const optionEffects = e.options.flatMap((o) => Object.values(o.effects).flat());
  return { id: e.id, chapter: 8, code: '8.0', title: e.name, giver: 'Charter', summary: e.summary, primary: false, start: 'effect', requires: { missions: [], flags: [...e.requires.flags] }, minutes: e.minutes, startEffects: [...e.startEffects, ...optionEffects], stages: e.stages, rewards: [], rewardText: 'Charter pay' };
}

/** The effects an elective may carry: its own flags and pieces, its wing, a raid and a transmission (nothing that pays or grants). */
const ELECTIVE_EFFECTS: ReadonlySet<Effect['type']> = new Set(['flag', 'encounter', 'standDown', 'convoy', 'defence', 'evasion', 'vault', 'wing', 'raid', 'transmission']);

/** Set-piece ids an effect or objective names, by kind. */
interface PieceRefs {
  readonly encounters: Set<string>;
  readonly convoys: Set<string>;
  readonly defences: Set<string>;
  readonly runs: Set<string>;
  readonly vaults: Set<string>;
  readonly landmarks: Set<string>;
}
const noRefs = (): PieceRefs => ({ encounters: new Set(), convoys: new Set(), defences: new Set(), runs: new Set(), vaults: new Set(), landmarks: new Set() });
function effectRefs(refs: PieceRefs, effects: readonly Effect[]): void {
  for (const e of effects) {
    if (e.type === 'encounter') refs.encounters.add(e.id);
    if (e.type === 'standDown') refs.encounters.add(e.encounter);
    if (e.type === 'convoy') refs.convoys.add(e.convoy);
    if (e.type === 'defence') refs.defences.add(e.defence);
    if (e.type === 'evasion') refs.runs.add(e.run);
    if (e.type === 'vault') refs.vaults.add(e.vault);
  }
}
function stageRefs(refs: PieceRefs, stages: readonly MissionDef['stages'][number][]): void {
  for (const st of stages) {
    effectRefs(refs, st.effects);
    for (const r of st.routes) effectRefs(refs, r.effects);
    for (const o of st.objectives) {
      if (o.kind === 'encounter' || o.kind === 'limbs' || o.kind === 'nodules' || o.kind === 'beacons') refs.encounters.add(o.encounter);
      if (o.kind === 'convoy') refs.convoys.add(o.convoy);
      if (o.kind === 'defend') refs.defences.add(o.defence);
      if (o.kind === 'evade') refs.runs.add(o.run);
      if (o.kind === 'vault' || o.kind === 'sentries') refs.vaults.add(o.vault);
      if (o.kind === 'salvage' || o.kind === 'rescue') refs.landmarks.add(o.landmark);
    }
  }
}
const PIECE_KINDS = ['encounters', 'convoys', 'defences', 'runs', 'vaults', 'landmarks'] as const;

/**
 * Electives' own rules (§4.3, §8.1): real boards, sectors, wing, escort and pieces; every elective needs the charter;
 * options with unique ids whose effects name this elective's stages and whose sites are claim sites; no lead stage. An
 * elective acts only on itself: effects from the short list, flags inside its own `<elective id>.` namespace, and every
 * piece it arms, stops or reads is listed in its `pieces`. And the reset rule: no piece is used by a mission, a
 * dialogue or an expedition, and no listed landmark is a mastery relic site, so a new run never clears a story flag.
 */
function electiveProblems(electives: ReadonlyMap<string, ElectiveDef>, c: { missions: ReadonlyMap<string, MissionDef>; dialogues: ReadonlyMap<string, DialogueDef>; expeditions: ReadonlyMap<string, ExpeditionDef>; sectors: ReadonlyMap<string, SectorDef>; scenarios: ScenariosDef; vaults: ReadonlyMap<string, unknown>; wings: ReadonlyMap<string, WingDef>; enemies: ReadonlyMap<string, EnemyDef>; mastery: MasteryDef }): string[] {
  const out: string[] = [];
  if (electives.size === 0) return out;
  const stations = new Set([...c.sectors.values()].flatMap((s) => s.stations.map((st) => st.id)));
  const sites = new Set([...c.sectors.values()].flatMap((s) => s.claimSites.map((x) => x.id)));
  const landmarks = new Set([...c.sectors.values()].flatMap((s) => s.landmarks.map((l) => l.id)));
  const known: Record<(typeof PIECE_KINDS)[number], (id: string) => boolean> = {
    encounters: () => true, // checked by the mission checks: some effect must arm each one
    convoys: (x) => c.scenarios.convoys.has(x),
    defences: (x) => c.scenarios.defences.has(x),
    runs: (x) => c.scenarios.runs.has(x),
    vaults: (x) => c.vaults.has(x),
    landmarks: (x) => landmarks.has(x),
  };
  // What the story uses (missions, dialogues, expeditions): no elective may own any of it.
  const story = noRefs();
  for (const m of c.missions.values()) {
    effectRefs(story, [...m.startEffects, ...m.rewards]);
    stageRefs(story, m.stages);
  }
  for (const d of c.dialogues.values()) for (const n of Object.values(d.nodes)) for (const ch of n.choices) effectRefs(story, ch.effects);
  for (const x of c.expeditions.values()) {
    for (const ev of x.events) effectRefs(story, ev.effects);
    for (const cp of x.haul.checkpoints) effectRefs(story, cp.effects);
  }
  for (const e of electives.values()) {
    const where = e.id;
    for (const b of e.boards) if (!stations.has(b)) out.push(`${where}: board ${b} is not a station`);
    for (const sec of e.sectors) if (!c.sectors.has(sec)) out.push(`${where}: unknown ${sec}`);
    if (new Set(e.tags).size !== e.tags.length) out.push(`${where}: a tag is listed twice`);
    if (!e.requires.flags.includes('charter.endgame')) out.push(`${where}: an elective requires charter.endgame`);
    if (e.wing !== null && !c.wings.has(e.wing)) out.push(`${where}: unknown ${e.wing}`);
    if (e.escort !== null) {
      const enemy = c.enemies.get(e.escort);
      if (!enemy) out.push(`${where}: unknown escort ${e.escort}`);
      else if (enemy.boss !== null) out.push(`${where}: a boss cannot fly as an escort`);
    }
    const stageIds = new Set(e.stages.map((st) => st.id));
    if (stageIds.size !== e.stages.length) out.push(`${where}: duplicate stage id`);
    for (const st of e.stages) if (st.lead) out.push(`${where}/${st.id}: an elective has no lead stage`);
    const optionIds = new Set<string>();
    for (const o of e.options) {
      if (optionIds.has(o.id)) out.push(`${where}: duplicate option ${o.id}`);
      optionIds.add(o.id);
      if (o.requires.site !== null && !sites.has(o.requires.site)) out.push(`${where}/${o.id}: unknown claim site ${o.requires.site}`);
      for (const stage of Object.keys(o.effects)) if (!stageIds.has(stage)) out.push(`${where}/${o.id}: effects for unknown stage ${stage}`);
    }
    if (e.options.length === 1) out.push(`${where}: a single option is not a choice`);
    for (const kind of PIECE_KINDS) {
      const listed = e.pieces[kind];
      if (new Set(listed).size !== listed.length) out.push(`${where}: a piece is listed twice in ${kind}`);
      for (const x of listed) {
        if (!known[kind](x)) out.push(`${where}: unknown ${x}`);
        if (story[kind].has(x)) out.push(`${where}: ${x} is used by the story; an elective resets only its own pieces`);
      }
    }
    for (const l of e.pieces.landmarks) if (c.mastery.relicSites.includes(l)) out.push(`${where}: ${l} is a mastery relic site; an elective cannot reset its scan`);
    // It acts only on itself.
    const all = [...e.startEffects, ...e.options.flatMap((o) => Object.values(o.effects).flat()), ...e.stages.flatMap((st) => [...st.effects, ...st.routes.flatMap((r) => r.effects)])];
    for (const ef of all) {
      if (!ELECTIVE_EFFECTS.has(ef.type)) out.push(`${where}: ${ef.type} effects do not belong on an elective (its pay is the tier table)`);
      if (ef.type === 'flag' && !ef.key.startsWith(`${e.id}.`)) out.push(`${where}: flag ${ef.key} is outside ${e.id}.*`);
      if (ef.type === 'wing' && ef.wing !== e.wing) out.push(`${where}: names a wing that is not its own (${ef.wing})`);
    }
    const used = noRefs();
    effectRefs(used, all);
    stageRefs(used, e.stages);
    for (const kind of PIECE_KINDS) for (const x of used[kind]) if (!e.pieces[kind].includes(x)) out.push(`${where}: ${x} is not listed in its pieces`);
  }
  return out;
}
