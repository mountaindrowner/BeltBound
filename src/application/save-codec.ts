import { z } from 'zod';
import { MAX_CLAIM_SLOTS, type Content } from '../domain/content-types.ts';
import { burnTicks, storageCapacity, storageUsed } from '../domain/colony.ts';
import { routeBlocker } from '../domain/trade-dock.ts';
import { SIM_HZ } from '../domain/clock.ts';
import { clearOfStation } from '../domain/docking.ts';
import { settleDocking } from '../domain/commands.ts';
import { cargoUsed, fail, freshLegacy, HOSTILE_AT_REST, MAX_CREDITS, NO_ELECTIVES, NO_FAUNA, NO_INDUSTRY, NO_PILOT_FIRE, ok, STANDARD_LIVERY, type AsteroidState, type GameState, type Result } from '../domain/state.ts';
import { evaluateFit } from '../domain/stats.ts';
import { extraSpotPrice, keptSpots, listSpotFees, shipHull, slotTakes, sortedSpots } from '../domain/extra-spots.ts';
import { keptFireModes, NO_FIRE_MODES, type FireModes } from '../domain/fire-modes.ts';
import { keptRacks, RACK_STOCK, racksProblem, RESTOCKED } from '../domain/missile-racks.ts';
import { withOpenedSpots } from '../domain/arcs.ts';
import { MAX_ACCEPTED } from '../domain/contracts.ts';
import { lessonsAlreadyLearned } from '../domain/tutorial.ts';
import { MAX_WING } from '../domain/hostiles.ts';
import { stationOf } from '../domain/fleet.ts';
import { jobTicks } from '../domain/shipyard.ts';
import { partOf } from '../domain/parts.ts';
import { sentryOf } from '../domain/vaults.ts';
import { randomGroupBelongs } from '../domain/random-encounters.ts';
import { MESSAGE_CATEGORIES, MESSAGE_LOG_SIZE, MESSAGE_TEXT_MAX, messageLogProblem } from '../domain/message-log.ts';
import { knocksLoose, MAX_DRIFT, MAX_DRIFT_SPEED } from '../domain/rocks.ts';
import { MAX_SHOTS } from '../domain/shots.ts';
import { generateSectorRocks, liftedRocks } from '../domain/new-game.ts';
import { defaultPilot, isPilotName } from '../domain/pilot.ts';
import { withKnownCosmetics } from '../domain/cosmetics.ts';
import { falserockGroup, falserockPlan, MOON_ROCK } from '../domain/falserocks.ts';
import { HOSTILE_LOG_MAX } from '../domain/hostile-log.ts';
import { outcomeFlag } from '../domain/encounters.ts';
import { CHARGE } from '../domain/volley.ts';
import { AIM_LIMIT } from '../domain/aim.ts';
import { fitsJaws } from '../domain/cradle.ts';

/**
 * 1 = M1 first loop. 2 = adds `colony`. 3 = adds drones and `wallClockMs` (offline production).
 * 4 = adds `combat` and `encounter` (pirates). 5 = adds owned ships in hangars.
 * 6 = adds `sectorRocks` (several sectors per system). 7 = adds the disable meter on pirates and `boarding`.
 * 8 = adds `contracts` (station boards and accepted contracts). 9 = adds the active `scanner`.
 * 10 = adds remote `job`s on parked ships. 11 = adds the `lexicon` and jobs completed per station.
 * 12 = adds `missions`, `comms` (waiting transmissions) and `supplies` (the ship's locker).
 * 13 = adds `marketMemory` (prices last seen per station), scripted encounters, and boss phases on enemies.
 * 14 = adds the lessons learned (`tutorial.lessons`) and the coaching replay (`tutorial.replay`).
 * 15 = several claims: `colony` becomes `colonies` (each with an `id`), with `nextColony` and the claim licence
 *      `claimSlots`; buildings gain a trade dock `route`; a fleet haul order names the colony `site` it hauls from.
 * 16 = several hostiles and set pieces: `encounter.wing` (escorts, convoy raiders, zone attackers, interceptors);
 *      enemies gain `group`, `provokedTick`, `aim`, a shield-wall `generator` and `generatorDownUntilTick`, and
 *      `rammedTick`; `scenarios` (convoys, defended zones, evasion runs, best arrivals); a fleet `trade` order.
 * 17 = combat depth (M4-13): the ship's `systems` (heat and the overheat lockout, subsystem outages, adaptive
 *      plating's hardening, the phase screen, missiles in flight); hostiles gain `subsystems`, `hullLoss` and
 *      `nextSubsystem`.
 * 18 = chapter 5 mechanics (M4-15b): `expeditions` (offered, launched or complete, each with its clock, its haul
 *      books and any escort contract in escrow), `industry` (shipyard job serials, build vouchers, hulls built and
 *      restored), and every building gains a shipyard `yard` (its queue; null for every other building).
 * 19 = chapter 6 mechanics (M4-17b): `fauna` (nest losses), `vaults` (armed or opened, consoles lit, surges, sentries
 *      down), the scanner's `organisms` (creatures read this visit), spores on the hull (`systems.spores`) and spore
 *      bursts among missiles (`spores`); hostiles may rest (`idle`) and fly in nest, limb, beacon and vault groups.
 * 20 = the saved message log (M5-HUD-02): `messageLog`, the newest MESSAGE_LOG_SIZE pieces of news, each with its tick,
 *      category, full text and place (sector, and station when docked).
 * 21 = sector edges and meteoroids (M6-WORLD-01): `edgeRecall` (the tick the autopilot took the helm at the wilds
 *      limit, or null), and a meteoroid knocked loose keeps `loose` (its home and drift velocity) until it settles.
 * 22 = every sector doubled (M6-WORLD-SCALE, docs/design/world-scale.md). No new field: the migration moves everything
 *      saved in world coordinates into the doubled sectors (WORLD_SCALE_V22) and lays out every rock field afresh.
 * 23 = the player's pilot (M6-PILOT-01): `pilot`, a portrait id from content/pilot.json and a name (1–16 characters,
 *      src/domain/pilot.ts). Older saves get the default pilot.
 * 24 = rock fields saved as changes (M6-FIX-01): the game state is the same, but on disk every rock list (`asteroids`
 *      and each parked sector's) holds only the rocks that differ from the sector's generated layout; the rest are
 *      laid out again from content on load. `wholeRocks` names the sectors whose list is stored whole instead (when
 *      a list cannot be rebuilt from its layout, or the save was written without content). A v23 save's lists are
 *      whole and load exactly as written.
 * 25 = the Falserocks (M6-FAUNA-MIMIC): `fauna` gains `beds` (mite beds woken, empty until a tick), `moonHits` (cuts
 *      on a dormant false moon), `dwell` (the Lurker a ship hovers by, and since when) and `latched` (mites on the
 *      hull: the tick each drops off). The false moon is a rock appended to its sector's layout; a list stored whole
 *      gains it in the migration. Wing ships may fly in `lurk:`, `moon:` and `bed:` groups.
 * 26 = side thrusters (M6-COMBAT-04): `systems.strafe` holds when STRAFE is ready again and the side of the last kick
 *      (null before the first). Older saves start ready, with no kick yet. Misses themselves save nothing: every roll
 *      is a stateless hash of the seed, the tick and the shooter.
 * 27 = the owner's hardpoints (M6-HARDPOINTS-01): same fields; a fit on a slot its hull lost goes to storage.
 * 28 = extra spots bought at a shipyard (M6-HARDPOINTS-02): `openedSpots` on the flown ship and on every hangar
 *      ship, the spot ids opened on it in the hull's order. Older saves have none opened.
 * 29 = half the spot fees back on resale (M6-HARDPOINTS-03): `spotFees` on the flown ship and on every hangar ship,
 *      the credits paid to open each opened spot, by spot id (standing included). A v28 save kept no record, so its
 *      opened spots are taken to have cost the list fee with no standing, in the hull's order (`listSpotFees`).
 * 30 = PIP's log of hostiles fought (M6-SIM-01): `hostileLog`, enemy definition ids, least recently fought first; the
 *      Workshop's battle sim picks its opponents from it. A v29 save kept no record of raiders by kind, so the log
 *      starts with the hostiles of the mission encounters the save shows were met (resolved other than stood down, or
 *      fought into a later phase), in content order (`metScripted`); random raiders are logged from the next fight.
 * 31 = sigils (M7-SIGILS-01): `systems.sigils` holds each spell's cooldown by socket, the shield hold after a cast,
 *      Fold's and Ripple ward's windows and the spells still resolving (Arc chain, Sunseed). Sigil sockets are hull
 *      slots (`sigil-<n>`) that every older save has empty; its systems start with nothing cast.
 *      Five fields were later added inside 31 without a bump, each optional in the v31 schema: a hostile's `lockTick`
 *      (M7-COMBAT-FEEL), `fireModes` on the flown ship and each parked ship (M7-COMBAT-FIREMODES), the ship's `spin`
 *      (M7-FLIGHT-TURN), and `systems.racks` and `systems.pilotFire` (M7-COMBAT-HANDSON). Schema 32 retires that pattern.
 * 32 = those five fields required (M7-SAVE-V32): a hostile's `lockTick` (the clean-dodge note), the flown ship's `spin`
 *      (its turn rate, rad/s), `fireModes` on the flown ship and on each parked ship (the pilot's Auto or Manual choice
 *      per gun slot), `systems.racks` (each missile rack's missiles fired since the last restock and its reload tick)
 *      and `systems.pilotFire` (the hostile the pilot last fired on, which the turrets follow). The v31 to v32 migration
 *      is the only place a missing one is filled in: lockTick 0, spin 0, fireModes {} (every gun on its mount's
 *      default), every rack full and loaded (`RESTOCKED`), the turrets waiting (`NO_PILOT_FIRE`). A v31 save that has
 *      them keeps them as written. Fire modes and racks on slots a ship no longer has as weapon slots are still dropped on
 *      every load (`withKeptSlots`), as content can change without a schema change.
 * 33 = the volley (M7-COMBAT-STYLES, src/domain/volley.ts): `systems.volley` holds a charge being held under Charge and
 *      release (the tick it began and the sides charging), each gun side's refill tick after a volley, and a volley let
 *      go and not yet fired. Required in 33. The v32 to v33 migration is the only filler: nothing charging, every side
 *      ready, nothing pending (`NO_VOLLEY`).
 * 34 = main mounts (M7-MAIN-GUNS): every hull comes with one or two main mounts on top. Eight of them were extra spots
 *      (the owner's turret marks on the spine), now built in under the same slot id. No field changes; the v33 to v34
 *      migration takes those spots off `openedSpots` on the flown ship and every parked ship and refunds their whole
 *      `spotFees` to the credits (capped at the credit limit), so a save that had opened one still loads. Fits, fire
 *      modes and racks keep their slot ids, so no gun moves. New main slots come empty.
 * 35 = rock capture (M7-WORLDBREAKER-02, src/domain/cradle.ts): `systems.cradle`, the rock held in a grip hull's jaws
 *      (a copy of its facts: id, sector, size, ore, radius, first yield, units when caught, now and knocked off, a sealed
 *      core taken with it, the cutters running and their accumulator, the tick it was caught) or null. Required in 35.
 *      The v34 to v35 migration is the only filler: the jaws empty (no save before 35 could hold a rock).
 * 36 = hostiles fly like a player (M7-AI-FLIGHT, src/domain/hostile-flight.ts): every hostile keeps `vx`, `vy` (u/s),
 *      `spin` (rad/s), `throttle` (the share of thrust applied, 0 to 1) and `strafe` (its side thrusters' ready tick and
 *      last side). Required in 36. The v35 to v36 migration is the only filler: at rest, thrusters ready (`HOSTILE_AT_REST`).
 * 37 = shots in flight (M7-COMBAT-PROJECTILES, src/domain/shots.ts): `systems.shots`, every gun shot in the air in the
 *      sector (both sides: who fired it at what, its gun and look, where it left and is aimed, where its target was,
 *      its speed, the ticks it was fired, arrives and is gone, hit or the way it misses, whether it has passed, and the
 *      damage and profile it lands with), and `systems.nextShot`, the next shot's serial. Required in 37. The v36 to v37
 *      migration is the only filler: nothing in flight (a v36 save resolved every shot as it was fired), serial 1.
 * 38 = the allied wing (M8-ENGINE, src/domain/expeditions.ts): `alliedWing`, the wing flying with you (its content id,
 *      the ships afloat in the escort ship model, ships lost, the tick it joined) or null. Required in 38. The v37 to
 *      v38 migration is the only filler: no wing (none existed before 38).
 * 39 = the endgame record (M8-ENDGAME E1a, docs/design/endgame-side-quests-2026-12.md §8.3): `legacy` (turnover, the
 *      throughput minute and streak, and each hull ever owned with how it came: src/domain/mastery.ts), `electives`
 *      (the run in progress, or null, and the record per elective: E1b fills it), the pilot's `title` and `decal`
 *      (or null), `livery` on the flown ship and on each parked ship, `profit` on each fleet job, and yard jobs of
 *      kind `module`. The v38 to v39 migration fills: turnover 0, the throughput minute starting now with no streak,
 *      every hull held now as `before-v39`, no elective run or record, no title or decal, the standard livery, profit 0.
 * A new state field bumps the schema, with a migration and a fixture (.claude/rules/domain.md); no more fields inside a
 * version without a bump.
 * Every shipped version keeps a migration and a fixture in tests/fixtures.
 */
export const SAVE_SCHEMA_VERSION = 39;

/** On-disk wrapper (masterplan §05.3). The checksum catches corruption, not tampering. */
export interface SnapshotEnvelope {
  readonly schemaVersion: number;
  readonly contentVersion: string;
  /** Monotonic save sequence; the highest valid one wins on load. */
  readonly revision: number;
  readonly savedAtUtcMs: number;
  readonly checksum: string;
  readonly payload: string;
}

/** FNV-1a 32-bit over UTF-16 code units; synchronous and dependency-free. */
export function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * Encode a save. With `content`, each rock field is written as its changes from the generated layout (schema 24);
 * without it (tools and tests that have no content at hand) every list is written whole, which loads the same.
 */
export function encodeSave(state: GameState, sequence: number, savedAtUtcMs: number, content?: Content): string {
  // A docking sequence is never saved (M7-STATION-PILOT): the ship is put at its end first, as SKIP would, so the save
  // format is unchanged and a loaded game is docked (or just out of its berth). That needs the content.
  if (state.docking !== null && content === undefined) throw new Error('encodeSave: a save during a docking sequence needs the content to settle it');
  const settled = state.docking === null ? state : settleDocking(content!, state, []);
  const saved: Record<string, unknown> = { ...settled };
  delete saved['docking'];
  const payload = JSON.stringify(content ? compactRocks(content, saved as unknown as GameState) : { ...saved, wholeRocks: [state.sectorId, ...Object.keys(state.sectorRocks)] });
  const envelope: SnapshotEnvelope = { schemaVersion: state.schemaVersion, contentVersion: state.contentVersion, revision: sequence, savedAtUtcMs, checksum: checksum(payload), payload };
  return JSON.stringify(envelope);
}

const q = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const finite = z.number().refine(Number.isFinite, 'must be finite');
const envelopeSchema = z.strictObject({ schemaVersion: z.number().int(), contentVersion: z.string(), revision: q, savedAtUtcMs: finite, checksum: z.string(), payload: z.string().max(4_000_000) });
const bag = z.record(z.string(), q);
const colonyV2Shape = {
  site: z.string(),
  buildings: z.array(z.strictObject({ id: z.string(), def: z.string(), socket: q, recipe: z.string().nullable(), reserved: bag.nullable(), progress: q })).max(64),
  storage: bag,
  grants: bag,
  nextBuilding: q,
};
const colonyV2Schema = z.strictObject(colonyV2Shape);
const droneTask = z.union([z.strictObject({ kind: z.literal('mine'), resource: z.string() }), z.strictObject({ kind: z.literal('sell'), resource: z.string(), station: z.string() })]);
const droneSchema = z.strictObject({
  id: z.string(),
  def: z.string(),
  task: droneTask.nullable(),
  phase: z.enum(['home', 'outbound', 'working', 'inbound']),
  status: z.enum(['idle', 'outbound', 'mining', 'returning', 'selling', 'waiting-storage', 'waiting-goods', 'no-rock']),
  rock: z.string().nullable(),
  x: finite,
  y: finite,
  heading: finite,
  cargo: bag,
  accumulator: q,
});
const colonySchema = z.strictObject({ ...colonyV2Shape, drones: z.array(droneSchema).max(64), nextDrone: q });
const stateV1Shape = {
  schemaVersion: z.literal(1),
  contentVersion: z.string(),
  revision: q,
  tick: q,
  sectorId: z.string(),
  rng: z.tuple([q, q, q, q]),
  credits: q,
  hullId: z.string(),
  ship: z.strictObject({ x: finite, y: finite, vx: finite, vy: finite, heading: finite, throttle: finite }),
  fit: z.record(z.string(), z.string()),
  fitVersion: q,
  modules: z.record(z.string(), z.string()),
  nextInstance: q,
  cargo: z.record(z.string(), q),
  asteroids: z.array(z.strictObject({ id: z.string(), kind: z.enum(['small', 'medium', 'large']), x: finite, y: finite, radius: finite, resource: z.string(), initialYield: q, remaining: q })).max(2000),
  markets: z.record(z.string(), z.strictObject({ version: q, stock: z.record(z.string(), q) })),
  dockedAt: z.string().nullable(),
  target: z.string().nullable(),
  mining: z.strictObject({ active: z.boolean(), accumulator: q }),
  flags: z.record(z.string(), z.literal(true)),
  reputation: z.record(z.string(), z.number().int().min(-100).max(100)),
  dialogue: z.strictObject({ id: z.string(), node: z.string() }).nullable(),
  resolvedChoices: z.record(z.string(), z.string()),
  tutorial: z.strictObject({ step: q, skipped: z.boolean() }),
  processedCommands: z.array(z.string()).max(256),
};
const stateV1Schema = z.strictObject(stateV1Shape);
const stateV2Schema = z.strictObject({ ...stateV1Shape, schemaVersion: z.literal(2), colony: colonyV2Schema.nullable() });
const stateV3Shape = { ...stateV1Shape, schemaVersion: z.literal(3), wallClockMs: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER), colony: colonySchema.nullable() };
const stateV3Schema = z.strictObject(stateV3Shape);
const enemySchema = z.strictObject({ id: z.string(), def: z.string(), x: finite, y: finite, heading: finite, hull: q, shield: q, lastHitTick: q, mode: z.enum(['approach', 'attack', 'flee']), cycle: q });
const stateV4Shape = {
  ...stateV3Shape,
  schemaVersion: z.literal(4),
  combat: z.strictObject({ hull: q, shield: q, lastHitTick: q, firing: z.boolean() }),
  encounter: z.strictObject({ enemy: enemySchema.nullable(), nextSpawnTick: q.nullable(), defeated: q, nextEnemy: q }),
};
const stateV4Schema = z.strictObject(stateV4Shape);
const storedShipSchema = z.strictObject({ id: z.string(), hullId: z.string(), name: z.string().min(1).max(40), fit: z.record(z.string(), z.string()), fitVersion: q, hull: q, station: z.string() });
const stateV5Shape = {
  ...stateV4Shape,
  schemaVersion: z.literal(5),
  activeShipId: z.string(),
  shipName: z.string().min(1).max(40),
  hangar: z.array(storedShipSchema).max(16),
  nextShip: q,
};
const stateV5Schema = z.strictObject(stateV5Shape);
const asteroidSchema = z.strictObject({ id: z.string(), kind: z.enum(['small', 'medium', 'large']), x: finite, y: finite, radius: finite, resource: z.string(), initialYield: q, remaining: q });
const stateV6Shape = {
  ...stateV5Shape,
  schemaVersion: z.literal(6),
  sectorRocks: z.record(z.string(), z.strictObject({ asteroids: z.array(asteroidSchema).max(2000), leftTick: q })),
};
const stateV6Schema = z.strictObject(stateV6Shape);
const enemyV7Schema = z.strictObject({ ...enemySchema.shape, disable: q, disabledUntilTick: q });
const stateV7Shape = {
  ...stateV6Shape,
  schemaVersion: z.literal(7),
  encounter: z.strictObject({ enemy: enemyV7Schema.nullable(), nextSpawnTick: q.nullable(), defeated: q, nextEnemy: q }),
  boarding: z.strictObject({ enemy: z.string(), ticks: q }).nullable(),
};
const stateV7Schema = z.strictObject(stateV7Shape);
const contractTerms = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('deliver'), resource: z.string(), units: z.number().int().min(1).max(10_000) }),
  z.strictObject({ kind: z.literal('bounty'), sector: z.string(), count: z.number().int().min(1).max(100) }),
  z.strictObject({ kind: z.literal('survey'), sector: z.string(), landmark: z.string() }),
]);
const contractSchema = z.strictObject({ id: z.string(), template: z.string(), station: z.string(), terms: contractTerms, reward: q, reputation: z.number().int().min(0).max(100), progress: q });
const stateV8Shape = {
  ...stateV7Shape,
  schemaVersion: z.literal(8),
  contracts: z.strictObject({
    boards: z.record(z.string(), z.strictObject({ offers: z.array(contractSchema).max(8), turnover: q, leftTick: q.nullable() })),
    accepted: z.array(contractSchema).max(8),
    nextSerial: q,
  }),
};
const stateV8Schema = z.strictObject(stateV8Shape);
const stateV9Shape = {
  ...stateV8Shape,
  schemaVersion: z.literal(9),
  scanner: z.strictObject({ readyTick: q, deep: z.strictObject({ target: z.string(), ticks: q }).nullable(), knownRocks: z.array(z.string()).max(2000) }),
};
const stateV9Schema = z.strictObject(stateV9Shape);
const fleetOrder = z.discriminatedUnion('kind', [z.strictObject({ kind: z.literal('mine'), sector: z.string(), resource: z.string() }), z.strictObject({ kind: z.literal('haul'), resource: z.string() })]);
const fleetJob = z.strictObject({ order: fleetOrder, phase: z.enum(['outbound', 'working', 'returning', 'unloading']), ticks: q, cargo: bag, recalled: z.boolean() });
const stateV10Shape = {
  ...stateV9Shape,
  schemaVersion: z.literal(10),
  hangar: z.array(z.strictObject({ ...storedShipSchema.shape, job: fleetJob.nullable() })).max(16),
};
const stateV10Schema = z.strictObject(stateV10Shape);
const stateV11Shape = {
  ...stateV10Shape,
  schemaVersion: z.literal(11),
  contracts: z.strictObject({ ...stateV8Shape.contracts.shape, completed: z.record(z.string(), q) }),
  lexicon: z.record(z.string(), z.array(z.string()).max(12)),
};
const stateV11Schema = z.strictObject(stateV11Shape);
const missionProgress = z.strictObject({ stage: q, counts: z.record(z.string(), q), done: z.array(z.string()).max(16), missed: z.array(z.string()).max(64), startedTick: q });
const stateV12Shape = {
  ...stateV11Shape,
  schemaVersion: z.literal(12),
  missions: z.strictObject({ active: z.record(z.string(), missionProgress), completed: z.array(z.string()).max(256), pinned: z.string().nullable() }),
  comms: z.array(z.string()).max(32),
  supplies: z.record(z.string(), q),
};
const stateV12Schema = z.strictObject(stateV12Shape);
const enemyV13Schema = z.strictObject({ ...enemyV7Schema.shape, phase: z.number().int().min(0).max(8), regroupUntilTick: q, encounter: z.string().nullable() });
const scriptedSchema = z.strictObject({ id: z.string(), enemy: z.string(), sector: z.string(), x: finite, y: finite, radius: z.number().int().min(1).max(5000), hullPermille: z.number().int().min(1).max(1000), phase: z.number().int().min(0).max(8) });
const stateV13Shape = {
  ...stateV12Shape,
  schemaVersion: z.literal(13),
  encounter: z.strictObject({ enemy: enemyV13Schema.nullable(), nextSpawnTick: q.nullable(), defeated: q, nextEnemy: q, scripted: z.array(scriptedSchema).max(16) }),
  marketMemory: z.record(z.string(), z.strictObject({ tick: q, stock: z.record(z.string(), q) })),
};
const stateV13Schema = z.strictObject(stateV13Shape);
const stateV14Shape = {
  ...stateV13Shape,
  schemaVersion: z.literal(14),
  tutorial: z.strictObject({ step: q, skipped: z.boolean(), lessons: z.array(z.string()).max(64), replay: q.nullable() }),
};
const stateV14Schema = z.strictObject(stateV14Shape);
const tradeOrderSchema = z.strictObject({ kind: z.enum(['sell', 'buy']), resource: z.string(), station: z.string(), keep: z.number().int().min(0).max(10_000) });
const buildingV15Schema = z.strictObject({
  ...colonyV2Shape.buildings.element.shape,
  route: z.strictObject({ order: tradeOrderSchema, phase: z.enum(['home', 'outbound', 'returning']), ticks: q, cargo: bag }).nullable(),
});
const colonyV15Schema = z.strictObject({ ...colonySchema.shape, id: z.string().regex(/^colony\.[1-9][0-9]{0,5}$/), buildings: z.array(buildingV15Schema).max(64) });
const fleetOrderV15 = z.discriminatedUnion('kind', [z.strictObject({ kind: z.literal('mine'), sector: z.string(), resource: z.string() }), z.strictObject({ kind: z.literal('haul'), resource: z.string(), site: z.string() })]);
const fleetJobV15 = z.strictObject({ ...fleetJob.shape, order: fleetOrderV15 });
const { colony: _singleColony, ...stateV14WithoutColony } = stateV14Shape;
void _singleColony;
const stateV15Shape = {
  ...stateV14WithoutColony,
  schemaVersion: z.literal(15),
  colonies: z.array(colonyV15Schema).max(MAX_CLAIM_SLOTS),
  nextColony: z.number().int().min(1).max(1_000_000),
  claimSlots: z.number().int().min(1).max(MAX_CLAIM_SLOTS),
  hangar: z.array(z.strictObject({ ...storedShipSchema.shape, job: fleetJobV15.nullable() })).max(16),
};
const stateV15Schema = z.strictObject(stateV15Shape);
const enemyV16Schema = z.strictObject({
  ...enemyV13Schema.shape,
  group: z.string().regex(/^(escort|convoy|defence|run):[a-z0-9.-]+$/).nullable(),
  provokedTick: q,
  aim: z.string().nullable(),
  generator: q,
  generatorDownUntilTick: q,
  rammedTick: q,
});
const allySchema = z.strictObject({ id: z.string(), x: finite, y: finite, heading: finite, hull: q, shield: q, lastHitTick: q, leg: z.number().int().min(0).max(16), arrived: z.boolean() });
const scenariosSchema = z.strictObject({
  convoys: z.array(z.strictObject({ id: z.string(), ships: z.array(allySchema).max(4), lost: z.number().int().min(0).max(4), ambush: z.number().int().min(0).max(6), wave: z.number().int().min(0).max(5).nullable(), startedTick: q })).max(8),
  defences: z.array(z.strictObject({ id: z.string(), status: z.enum(['armed', 'active']), wave: z.number().int().min(0).max(7), nextWaveTick: q.nullable(), integrity: q, lastHitTick: q })).max(8),
  runs: z.array(z.strictObject({ id: z.string(), status: z.enum(['armed', 'running']), waypoint: z.number().int().min(0).max(9), lock: z.number().int().min(0).max(1000), startedTick: q, launched: z.number().int().min(0).max(8) })).max(8),
  arrivals: z.record(z.string(), z.number().int().min(1).max(4)),
});
const fleetOrderV16 = z.discriminatedUnion('kind', [...fleetOrderV15.options, z.strictObject({ kind: z.literal('trade'), resource: z.string(), to: z.string() })]);
const stateV16Shape = {
  ...stateV15Shape,
  schemaVersion: z.literal(16),
  encounter: z.strictObject({ enemy: enemyV16Schema.nullable(), wing: z.array(enemyV16Schema).max(MAX_WING), nextSpawnTick: q.nullable(), defeated: q, nextEnemy: q, scripted: z.array(scriptedSchema).max(16) }),
  scenarios: scenariosSchema,
  hangar: z.array(z.strictObject({ ...storedShipSchema.shape, job: z.strictObject({ ...fleetJob.shape, order: fleetOrderV16 }).nullable() })).max(16),
};
const stateV16Schema = z.strictObject(stateV16Shape);
const subsystemsSchema = z.strictObject({ engines: q, weapons: q, shields: q });
const enemyV17Schema = z.strictObject({ ...enemyV16Schema.shape, subsystems: subsystemsSchema, hullLoss: q, nextSubsystem: z.number().int().min(0).max(2) });
const damageTypeSchema = z.enum(['kinetic', 'energy', 'ion', 'explosive']);
const missileSchema = z.strictObject({
  id: z.string().regex(/^missile\.[1-9][0-9]{0,9}$/),
  from: z.string(),
  target: z.string(),
  x: finite,
  y: finite,
  heading: finite,
  speed: z.number().int().min(1).max(2000),
  damage: z.number().int().min(0).max(10_000_000),
  type: damageTypeSchema,
  hullPermille: z.number().int().min(0).max(5000),
  shieldPermille: z.number().int().min(0).max(5000),
  disablePermille: z.number().int().min(0).max(5000),
  expiresTick: q,
});
const systemsSchema = z.strictObject({
  heat: z.number().int().min(0).max(100_000),
  overheatedTick: q.nullable(),
  heatedTick: q,
  subsystems: subsystemsSchema,
  hullLoss: q,
  nextSubsystem: z.number().int().min(0).max(2),
  adaptive: z.strictObject({ type: damageTypeSchema.nullable(), permille: z.number().int().min(0).max(1000) }),
  phase: z.strictObject({ untilTick: q, readyTick: q }),
  missiles: z.array(missileSchema).max(32),
  nextMissile: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER),
});
const stateV17Shape = {
  ...stateV16Shape,
  schemaVersion: z.literal(17),
  systems: systemsSchema,
  encounter: z.strictObject({ enemy: enemyV17Schema.nullable(), wing: z.array(enemyV17Schema).max(MAX_WING), nextSpawnTick: q.nullable(), defeated: q, nextEnemy: q, scripted: z.array(scriptedSchema).max(16) }),
};
const stateV17Schema = z.strictObject(stateV17Shape);
const voucherSchema = z.strictObject({ id: z.string(), hull: z.string().nullable(), hullClass: z.enum(['S', 'M', 'H', 'C']).nullable(), partsPermille: z.number().int().min(0).max(1000), assemblyPermille: z.number().int().min(0).max(1000), text: z.string().max(200) });
const yardJobSchema = z.strictObject({
  id: z.string().regex(/^yard-job\.[1-9][0-9]{0,9}$/),
  kind: z.enum(['build', 'restore']),
  plan: z.string().nullable(),
  hull: z.string(),
  ship: z.string().nullable(),
  reserved: bag,
  credits: q,
  voucher: voucherSchema.nullable(),
  progress: q,
  station: z.string(),
});
const buildingV18Schema = z.strictObject({ ...buildingV15Schema.shape, yard: z.strictObject({ jobs: z.array(yardJobSchema).max(6) }).nullable() });
const colonyV18Schema = z.strictObject({ ...colonyV15Schema.shape, buildings: z.array(buildingV18Schema).max(64) });
const escortShipSchema = z.strictObject({ id: z.string(), x: finite, y: finite, heading: finite, hull: q, shield: q, lastHitTick: q });
const expeditionSchema = z.strictObject({
  id: z.string(),
  status: z.enum(['offered', 'launched', 'complete']),
  launchedTick: q.nullable(),
  elapsed: q,
  fired: z.number().int().min(0).max(12),
  haul: z.strictObject({ units: q, value: q, bought: bag, checkpoint: z.number().int().min(0).max(8) }),
  escort: z.strictObject({ offer: z.string(), ships: z.array(escortShipSchema).max(4), escrow: q, hired: z.number().int().min(1).max(4), lost: z.number().int().min(0).max(4), hiredTick: q }).nullable(),
});
const industrySchema = z.strictObject({ nextJob: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER), vouchers: z.array(voucherSchema).max(16), vouchersSeen: z.array(z.string()).max(64), built: q, restored: q });
const stateV18Shape = {
  ...stateV17Shape,
  schemaVersion: z.literal(18),
  colonies: z.array(colonyV18Schema).max(MAX_CLAIM_SLOTS),
  expeditions: z.array(expeditionSchema).max(8),
  industry: industrySchema,
};
const stateV18Schema = z.strictObject(stateV18Shape);
const enemyV19Schema = z.strictObject({
  ...enemyV17Schema.shape,
  mode: z.enum(['approach', 'attack', 'flee', 'idle']),
  // `random` (M6-WORLD-02) widens the allowed groups; every older save is still valid as written.
  // `lurk:`, `moon:` and `bed:` (Falserocks) appear from schema 25 on; older saves never hold them.
  group: z.string().regex(/^(escort|convoy|defence|run|nest|limb|beacon|vault|random|lurk|moon|bed):[a-z0-9.:/-]+$/).nullable(),
});
const sporeLoad = z.strictObject({ dps: z.number().int().min(1).max(50), seconds: z.number().int().min(1).max(30), sensorSeconds: z.number().int().min(0).max(60) });
const systemsV19Schema = z.strictObject({
  ...systemsSchema.shape,
  missiles: z.array(z.strictObject({ ...missileSchema.shape, spores: sporeLoad.nullable() })).max(32),
  spores: z.strictObject({ untilTick: q, sensorsUntilTick: q, milliPerTick: z.number().int().min(0).max(100_000) }),
});
const vaultSchema = z.strictObject({ id: z.string(), status: z.enum(['armed', 'open']), lit: z.array(z.string()).max(6), surges: q, down: z.array(z.number().int().min(0).max(5)).max(6) });
const stateV19Shape = {
  ...stateV18Shape,
  schemaVersion: z.literal(19),
  encounter: z.strictObject({ enemy: enemyV19Schema.nullable(), wing: z.array(enemyV19Schema).max(MAX_WING), nextSpawnTick: q.nullable(), defeated: q, nextEnemy: q, scripted: z.array(scriptedSchema).max(16) }),
  systems: systemsV19Schema,
  scanner: z.strictObject({ readyTick: q, deep: z.strictObject({ target: z.string(), ticks: q }).nullable(), knownRocks: z.array(z.string()).max(2000), organisms: z.array(z.string()).max(64) }),
  fauna: z.strictObject({ nests: z.record(z.string(), z.strictObject({ lost: z.number().int().min(1).max(6), regrowTick: q })) }),
  vaults: z.array(vaultSchema).max(8),
};
const stateV19Schema = z.strictObject(stateV19Shape);
const messageSchema = z.strictObject({ tick: q, category: z.enum(MESSAGE_CATEGORIES), text: z.string().min(1).max(MESSAGE_TEXT_MAX), sector: z.string(), station: z.string().nullable() });
const stateV20Shape = {
  ...stateV19Shape,
  schemaVersion: z.literal(20),
  messageLog: z.array(messageSchema).max(MESSAGE_LOG_SIZE),
};
const stateV20Schema = z.strictObject(stateV20Shape);
const drift = z.number().refine((v) => Number.isFinite(v) && Math.abs(v) <= 1000, 'must be a finite drift speed');
const asteroidV21Schema = z.strictObject({ ...asteroidSchema.shape, loose: z.strictObject({ hx: finite, hy: finite, vx: drift, vy: drift }).optional() });
const stateV21Shape = {
  ...stateV20Shape,
  schemaVersion: z.literal(21),
  asteroids: z.array(asteroidV21Schema).max(2000),
  sectorRocks: z.record(z.string(), z.strictObject({ asteroids: z.array(asteroidSchema).max(2000), leftTick: q })),
  edgeRecall: q.nullable(),
};
const stateV21Schema = z.strictObject(stateV21Shape);
const stateV22Schema = z.strictObject({ ...stateV21Shape, schemaVersion: z.literal(22) });
const stateV23Shape = {
  ...stateV21Shape,
  schemaVersion: z.literal(23),
  // The name rule itself (canonical form, allowed characters) is checked after parsing, with the command's own function.
  pilot: z.strictObject({ name: z.string().min(1).max(64), portrait: z.string().regex(/^portrait\.pilot\.[a-z0-9]+([.-][a-z0-9]+)*$/) }),
};
const stateV23Schema = z.strictObject(stateV23Shape);
/** Schema 24 on disk: the v23 state, with rock lists that are changes unless their sector is in `wholeRocks`. */
const stateV24Shape = { ...stateV23Shape, schemaVersion: z.literal(24), wholeRocks: z.array(z.string()).max(64).optional() };
const stateV24Schema = z.strictObject(stateV24Shape);
/** Schema 25: the Falserocks' state in `fauna` (mite beds woken, cuts on the false moon, a Lurker stirring, mites on the hull). */
const stateV25Shape = {
  ...stateV24Shape,
  schemaVersion: z.literal(25),
  fauna: z.strictObject({
    nests: z.record(z.string(), z.strictObject({ lost: z.number().int().min(1).max(6), regrowTick: q })),
    beds: z.record(z.string(), q),
    moonHits: z.record(z.string(), z.number().int().min(1).max(5)),
    dwell: z.strictObject({ rock: z.string(), tick: q }).nullable(),
    latched: z.array(q).max(8),
  }),
};
const stateV25Schema = z.strictObject(stateV25Shape);
/** Schema 26: side thrusters' cooldown and last side in `systems.strafe` (M6-COMBAT-04). */
const stateV26Shape = {
  ...stateV25Shape,
  schemaVersion: z.literal(26),
  systems: z.strictObject({ ...systemsV19Schema.shape, strafe: z.strictObject({ readyTick: q, side: z.enum(['left', 'right']).nullable() }) }),
};
const stateV26Schema = z.strictObject(stateV26Shape);
/**
 * Schema 27 (M6-HARDPOINTS-01): the same fields. The owner's hardpoints changed how many gun and mining slots some
 * hulls have; a v26 fit may name a slot its hull no longer has, and the migration moves that module to storage.
 */
const stateV27Schema = z.strictObject({ ...stateV26Shape, schemaVersion: z.literal(27) });
/**
 * Schema 28 (M6-HARDPOINTS-02): the extra spots a shipyard opened on each ship (`openedSpots`, the flown ship's at the
 * top level, each parked ship's on it). Which ids a hull has is checked after parsing, against content.
 */
const openedSpotsSchema = z.array(z.string().regex(/^extra-\d+$/)).max(12);
const stateV28Shape = {
  ...stateV26Shape,
  schemaVersion: z.literal(28),
  openedSpots: openedSpotsSchema,
  hangar: z.array(z.strictObject({ ...storedShipSchema.shape, openedSpots: openedSpotsSchema, job: z.strictObject({ ...fleetJob.shape, order: fleetOrderV16 }).nullable() })).max(16),
};
const stateV28Schema = z.strictObject(stateV28Shape);
/**
 * Schema 29 (M6-HARDPOINTS-03): what was paid to open each opened spot (`spotFees`, by spot id), on the flown ship and
 * on each parked ship. That its keys are exactly the ship's opened spots is checked after parsing.
 */
const spotFeesSchema = z.record(z.string().regex(/^extra-\d+$/), z.number().int().min(0).max(MAX_CREDITS));
const stateV29Shape = {
  ...stateV28Shape,
  schemaVersion: z.literal(29),
  spotFees: spotFeesSchema,
  hangar: z.array(z.strictObject({ ...storedShipSchema.shape, openedSpots: openedSpotsSchema, spotFees: spotFeesSchema, job: z.strictObject({ ...fleetJob.shape, order: fleetOrderV16 }).nullable() })).max(16),
};
const stateV29Schema = z.strictObject(stateV29Shape);
/**
 * Schema 30 (M6-SIM-01): PIP's log of hostiles fought (`hostileLog`, enemy definition ids, each at most once). Ids this
 * build's content no longer has are dropped on load (`withNewContent`): it is only a log.
 */
const stateV30Shape = {
  ...stateV29Shape,
  schemaVersion: z.literal(30),
  hostileLog: z.array(z.string().min(1).max(120)).max(HOSTILE_LOG_MAX).refine((ids) => new Set(ids).size === ids.length, 'a hostile is logged twice'),
};
const stateV30Schema = z.strictObject(stateV30Shape);
/**
 * Schema 31 (M7-SIGILS-01): `systems.sigils` (src/domain/sigils.ts). Which sockets and spells exist is checked after
 * parsing, against content (`sigilsProblem`).
 */
const castSchema = z.strictObject({ id: z.string().regex(/^cast\.\d+$/), kind: z.enum(['arc-chain', 'sunseed']), module: z.string().min(1).max(120), sector: z.string().min(1).max(120), x: finite, y: finite, vx: finite, vy: finite, heading: finite, target: z.string().min(1).max(120).nullable(), bornTick: q, collapseTick: q.nullable() });
const sigilsSchema = z.strictObject({ ready: z.record(z.string().regex(/^sigil-\d+$/), q), holdUntilTick: q, foldUntilTick: q, wardUntilTick: q, casts: z.array(castSchema).max(8), nextCast: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER) });
/**
 * The rest of schema 31 as it was last written. Five fields were added inside 31 without a bump (the pattern retired by
 * schema 32), so each is optional here: a hostile's `lockTick` (M7-COMBAT-FEEL), the flown ship's `spin`
 * (M7-FLIGHT-TURN), `fireModes` on the flown ship and on each parked ship (M7-COMBAT-FIREMODES), and `systems.racks` and
 * `systems.pilotFire` (M7-COMBAT-HANDSON). The v31 to v32 migration fills whichever are absent (`migrateV31toV32`).
 */
const enemyV31Schema = z.strictObject({ ...enemyV19Schema.shape, lockTick: q.optional() });
/** The pilot's fire mode per gun slot (src/domain/fire-modes.ts). Entries that name no weapon slot of the ship are dropped on load (`withKeptSlots`). */
const fireModesSchema = z.record(z.string().min(1).max(120), z.enum(['auto', 'manual'])).refine((m) => Object.keys(m).length <= 64, 'too many fire modes');
/**
 * Each missile rack's missiles fired since the last restock and its reload tick (src/domain/missile-racks.ts). Racks on
 * slots that are not weapon slots of the ship are dropped on load (`withKeptSlots`); counts and ticks are checked after
 * (`checkHostilesAndScenarios`).
 */
const racksSchema = z.record(z.string().min(1).max(120), z.strictObject({ spent: z.number().int().min(0).max(RACK_STOCK), readyTick: q, rearmTick: q })).refine((m) => Object.keys(m).length <= 64, 'too many racks');
/** The hostile the pilot last fired on, which the turrets follow (src/domain/aim.ts). */
const pilotFireSchema = z.strictObject({ enemy: z.string().min(1).max(120).nullable(), tick: q });
const stateV31Shape = {
  ...stateV30Shape,
  schemaVersion: z.literal(31),
  ship: z.strictObject({ ...stateV30Shape.ship.shape, spin: finite.optional() }),
  fireModes: fireModesSchema.optional(),
  hangar: z.array(z.strictObject({ ...stateV30Shape.hangar.element.shape, fireModes: fireModesSchema.optional() })).max(16),
  systems: z.strictObject({ ...stateV30Shape.systems.shape, sigils: sigilsSchema, racks: racksSchema.optional(), pilotFire: pilotFireSchema.optional() }),
  encounter: z.strictObject({ ...stateV30Shape.encounter.shape, enemy: enemyV31Schema.nullable(), wing: z.array(enemyV31Schema).max(MAX_WING) }),
};
const stateV31Schema = z.strictObject(stateV31Shape);
/**
 * Schema 32 (M7-SAVE-V32): the same fields as the last v31 saves, every one required: a hostile's `lockTick`, the flown
 * ship's `spin`, `fireModes` on the flown ship and on each parked ship, `systems.racks` and `systems.pilotFire`.
 */
const enemyV32Schema = z.strictObject({ ...enemyV19Schema.shape, lockTick: q });
const stateV32Shape = {
  ...stateV31Shape,
  schemaVersion: z.literal(32),
  ship: z.strictObject({ ...stateV30Shape.ship.shape, spin: finite }),
  fireModes: fireModesSchema,
  hangar: z.array(z.strictObject({ ...stateV30Shape.hangar.element.shape, fireModes: fireModesSchema })).max(16),
  systems: z.strictObject({ ...stateV30Shape.systems.shape, sigils: sigilsSchema, racks: racksSchema, pilotFire: pilotFireSchema }),
  encounter: z.strictObject({ ...stateV30Shape.encounter.shape, enemy: enemyV32Schema.nullable(), wing: z.array(enemyV32Schema).max(MAX_WING) }),
};
const stateV32Schema = z.strictObject(stateV32Shape);
/**
 * Schema 33 (M7-COMBAT-STYLES): `systems.volley` (src/domain/volley.ts), required. Sides are listed in the fixed order
 * left, right, centre, each once; a charge has a start tick exactly when it has sides; a pending volley names at least
 * one side, a point inside the aim's bounds and a worth no longer than a full charge.
 */
const volleySideSchema = z.enum(['left', 'right', 'centre']);
const SIDE_ORDER = ['left', 'right', 'centre'] as const;
const sidesInOrder = (sides: readonly string[]): boolean => sides.every((side, i) => i === 0 || SIDE_ORDER.indexOf(side as (typeof SIDE_ORDER)[number]) > SIDE_ORDER.indexOf(sides[i - 1] as (typeof SIDE_ORDER)[number]));
const aimCoord = finite.refine((n) => Math.abs(n) <= AIM_LIMIT, 'out of bounds');
const volleySchema = z
  .strictObject({
    chargeTick: q.nullable(),
    charging: z.array(volleySideSchema).max(3).refine(sidesInOrder, 'sides out of order or repeated'),
    ready: z.strictObject({ left: q.optional(), right: q.optional(), centre: q.optional() }),
    pending: z
      .strictObject({
        sides: z.array(volleySideSchema).min(1).max(3).refine(sidesInOrder, 'sides out of order or repeated'),
        x: aimCoord,
        y: aimCoord,
        kind: z.enum(['light', 'early', 'full']),
        worthTicks: z.number().int().min(0).max(CHARGE.bandTo * 2),
        strengthPermille: z.number().int().min(0).max(1000),
      })
      .nullable(),
  })
  .refine((v) => (v.chargeTick === null) === (v.charging.length === 0), 'a charge needs both its tick and its sides');
const stateV33Shape = {
  ...stateV32Shape,
  schemaVersion: z.literal(33),
  systems: z.strictObject({ ...stateV32Shape.systems.shape, volley: volleySchema }),
};
const stateV33Schema = z.strictObject(stateV33Shape);
/** Schema 34 (M7-MAIN-GUNS): the same fields as 33; the extra spots that became main mounts are gone (see the history). */
const stateV34Shape = { ...stateV33Shape, schemaVersion: z.literal(34) };
const stateV34Schema = z.strictObject(stateV34Shape);
/**
 * Schema 35 (M7-WORLDBREAKER-02): `systems.cradle`, the rock held in the jaws or null. Whole units, at least one left
 * (an emptied cradle is null), never more in it plus knocked off than were caught; the cutters' accumulator under two
 * units' worth. Content checks (its ore, its sector, a hull with a grip big enough) are in `decodeSave`.
 */
const cradleSchema = z
  .strictObject({
    rock: z.string().min(1).max(120),
    sector: z.string().min(1).max(120),
    kind: z.enum(['small', 'medium', 'large']),
    resource: z.string().min(1).max(120),
    radius: z.number().positive().max(1000),
    initialYield: z.number().int().min(1).max(1_000_000),
    captured: z.number().int().min(1).max(1_000_000),
    units: z.number().int().min(1).max(1_000_000),
    chipped: q,
    core: z.strictObject({ resource: z.string().min(1).max(120), units: z.number().int().min(1).max(100) }).nullable(),
    crushing: z.boolean(),
    accumulator: z.number().int().min(0).max(2 * 1000 * SIM_HZ),
    grabbedTick: q,
  })
  .refine((c) => c.units + c.chipped <= c.captured && c.captured <= c.initialYield, 'a held rock holds more than it was caught with');
const stateV35Shape = { ...stateV34Shape, schemaVersion: z.literal(35), systems: z.strictObject({ ...stateV34Shape.systems.shape, cradle: cradleSchema.nullable() }) };
const stateV35Schema = z.strictObject(stateV35Shape);
/**
 * Schema 36 (M7-AI-FLIGHT, src/domain/hostile-flight.ts): every hostile's flight, required: velocity (u/s), turn rate
 * (rad/s), the share of thrust it applied, and its side thrusters (ready tick, last kick's side). Bounded so a broken
 * save cannot fling a ship across the sector: speed under 2,000 u/s, turn rate under 20 rad/s, thrust 0 to 1.
 */
const enemyV36Schema = z.strictObject({
  ...enemyV32Schema.shape,
  vx: finite.refine((n) => Math.abs(n) < 2000, 'too fast'),
  vy: finite.refine((n) => Math.abs(n) < 2000, 'too fast'),
  spin: finite.refine((n) => Math.abs(n) < 20, 'turning too fast'),
  throttle: z.number().min(0).max(1),
  strafe: z.strictObject({ readyTick: q, side: z.enum(['left', 'right']).nullable() }),
});
const stateV36Shape = {
  ...stateV35Shape,
  schemaVersion: z.literal(36),
  encounter: z.strictObject({ ...stateV35Shape.encounter.shape, enemy: enemyV36Schema.nullable(), wing: z.array(enemyV36Schema).max(MAX_WING) }),
};
const stateV36Schema = z.strictObject(stateV36Shape);
/**
 * Schema 37 (M7-COMBAT-PROJECTILES): a gun shot in flight (src/domain/shots.ts `ShotState`). Fired before it arrives, gone
 * no sooner; a hit that has not landed has no pass and has not passed; a miss that has not passed knows its way past.
 * Content and tick checks (its look, fired no later than now, serials below `nextShot`) are in `decodeSave`.
 */
const shotSchema = z
  .strictObject({
    id: z.string().regex(/^shot\.[1-9][0-9]{0,15}$/),
    from: z.string().min(1).max(120),
    target: z.string().max(120),
    gun: z.number().int().min(0).max(63),
    weapon: z.string().min(1).max(120),
    x: finite,
    y: finite,
    ax: finite,
    ay: finite,
    tx: finite,
    ty: finite,
    speed: z.number().int().min(1).max(2000),
    firedTick: q,
    arriveTick: q,
    endTick: q,
    hit: z.boolean(),
    pass: z.enum(['left', 'right', 'over', 'under']).nullable(),
    passed: z.boolean(),
    damage: z.number().int().min(0).max(10_000_000),
    type: damageTypeSchema,
    hullPermille: z.number().int().min(0).max(5000),
    shieldPermille: z.number().int().min(0).max(5000),
    disablePermille: z.number().int().min(0).max(5000),
  })
  .refine((x) => x.firedTick < x.arriveTick && x.arriveTick <= x.endTick, 'a shot arrives after it is fired and is gone no sooner')
  .refine((x) => !x.hit || (x.pass === null && !x.passed), 'a hit in flight has no way past and has not passed')
  .refine((x) => x.hit || x.passed || x.pass !== null, 'a miss in flight knows its way past');
const stateV37Shape = { ...stateV36Shape, schemaVersion: z.literal(37), systems: z.strictObject({ ...stateV36Shape.systems.shape, shots: z.array(shotSchema).max(MAX_SHOTS), nextShot: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER) }) };
const stateV37Schema = z.strictObject(stateV37Shape);
/**
 * Schema 38 (M8-ENGINE): the allied wing flying with you, or null. At most four ships afloat, lost and afloat no more
 * than four together, each a wing ship of its own wing. Content checks (a wing this build knows, ships within its hull
 * and shield, joined no later than now) are in `decodeSave`.
 */
const alliedWingSchema = z
  .strictObject({ wing: z.string().min(1).max(120), ships: z.array(escortShipSchema).min(1).max(4), lost: z.number().int().min(0).max(3), joinedTick: q })
  .refine((w) => w.ships.length + w.lost <= 4, 'a wing has at most four ships')
  .refine((w) => w.ships.every((sh) => sh.id.startsWith(`${w.wing}.ship-`)) && new Set(w.ships.map((sh) => sh.id)).size === w.ships.length, 'wing ships are its own, each once');
const stateV38Shape = { ...stateV37Shape, schemaVersion: z.literal(38), alliedWing: alliedWingSchema.nullable() };
const stateV38Schema = z.strictObject(stateV38Shape);
/**
 * Schema 39 (M8-ENDGAME E1a): the legacy record, electives, the pilot's title and decal, liveries, fleet job profit and
 * module yard jobs. Content checks (a livery, title or decal this build knows; module plans; hulls in the record) are
 * in `decodeSave`, with unknown looks put back to the standard paint or none (src/domain/cosmetics.ts).
 */
const cosmeticId = (prefix: string) => z.string().regex(new RegExp(`^${prefix}\\.[a-z0-9]+([.-][a-z0-9]+)*$`));
const hullSourceSchema = z.enum(['start', 'bought', 'built', 'restored', 'contracted', 'captured', 'recovered', 'granted', 'given', 'before-v39']);
const legacySchema = z.strictObject({
  turnover: q,
  throughput: z.strictObject({ minuteStartTick: q, units: q, streak: q }),
  hulls: z.record(z.string().min(1).max(120), hullSourceSchema).refine((h) => Object.keys(h).length <= 256, 'at most 256 hulls in the record'),
});
const electiveConditionSchema = z.enum(['max-threat', 'fixed-loadout', 'escort-only', 'pacifist', 'low-cost']);
const electiveRunSchema = z
  .strictObject({
    id: z.string().regex(/^elective\.[a-z0-9]+([.-][a-z0-9]+)*$/),
    tier: z.number().int().min(1).max(5),
    option: z.string().min(1).max(120).nullable(),
    conditions: z.array(electiveConditionSchema).max(5),
    broken: z.array(electiveConditionSchema).max(5),
    progress: missionProgress,
    startedTick: q,
    spent: q,
  })
  .refine((r) => new Set(r.conditions).size === r.conditions.length && r.broken.every((c) => r.conditions.includes(c)) && new Set(r.broken).size === r.broken.length, 'conditions once each; only chosen ones can break');
const electiveRecordSchema = z
  .strictObject({ runs: q, wins: q, bestTier: z.number().int().min(0).max(5), firstClears: z.array(z.number().int().min(1).max(5)).max(5) })
  .refine((r) => r.wins <= r.runs && new Set(r.firstClears).size === r.firstClears.length && r.firstClears.every((t) => t <= r.bestTier) && (r.wins > 0) === (r.bestTier > 0), 'a record adds up');
const electivesSchema = z.strictObject({ active: electiveRunSchema.nullable(), record: z.record(z.string().regex(/^elective\.[a-z0-9]+([.-][a-z0-9]+)*$/), electiveRecordSchema).refine((r) => Object.keys(r).length <= 64, 'at most 64 electives') });
const yardJobV39Schema = z.strictObject({ ...yardJobSchema.shape, kind: z.enum(['build', 'restore', 'module']) });
const buildingV39Schema = z.strictObject({ ...buildingV18Schema.shape, yard: z.strictObject({ jobs: z.array(yardJobV39Schema).max(6) }).nullable() });
const colonyV39Schema = z.strictObject({ ...colonyV18Schema.shape, buildings: z.array(buildingV39Schema).max(64) });
const profitSchema = z.number().int().min(-MAX_CREDITS).max(MAX_CREDITS);
const stateSchema = z.strictObject({
  ...stateV38Shape,
  schemaVersion: z.literal(39),
  livery: cosmeticId('livery'),
  pilot: z.strictObject({ ...stateV38Shape.pilot.shape, title: cosmeticId('title').nullable(), decal: cosmeticId('decal').nullable() }),
  hangar: z.array(z.strictObject({ ...stateV32Shape.hangar.element.shape, livery: cosmeticId('livery'), job: z.strictObject({ ...fleetJob.shape, order: fleetOrderV16, profit: profitSchema }).nullable() })).max(16),
  colonies: z.array(colonyV39Schema).max(MAX_CLAIM_SLOTS),
  legacy: legacySchema,
  electives: electivesSchema,
});

/**
 * Deterministic migrations, oldest first. Each takes a validated older payload
 * and returns the next version. Never reinterpret or drop a player's ids here.
 */
function migrateV1toV2(v1: z.infer<typeof stateV1Schema>): z.infer<typeof stateV2Schema> {
  // v2 adds the colony. The M1 tutorial ended at step 7 ("free"); in v2 the same
  // index is the new "claim" step, so finished players are led on to their first home.
  return { ...v1, schemaVersion: 2, colony: null };
}

function migrateV2toV3(v2: z.infer<typeof stateV2Schema>, savedAtUtcMs: number): z.infer<typeof stateV3Schema> {
  // v3 adds drones (none yet) and the wall-clock anchor for offline production,
  // which starts from the moment the old save was written.
  return { ...v2, schemaVersion: 3, wallClockMs: Math.max(0, Math.floor(savedAtUtcMs)), colony: v2.colony === null ? null : { ...v2.colony, drones: [], nextDrone: 1 } };
}

function migrateV3toV4(v3: z.infer<typeof stateV3Schema>, content: Content): z.infer<typeof stateV4Schema> {
  // v4 adds hull/shield (full on arrival) and pirates. A player who already owns a
  // colony gets their first pirate after the normal delay. Saves from before the
  // Kestrel carried its weapon receive the starter autocannon: fitted if the slot is
  // empty and the reactor can power it, otherwise kept in the locker.
  const hull = content.hulls.get(v3.hullId);
  const threat = content.sectors.get(v3.sectorId)?.threat ?? null;
  const starterWeapon = Object.entries(content.newGame.fit).find(([, m]) => content.modules.get(m)?.slotType === 'weapon');
  let { fit, modules, nextInstance } = v3;
  if (starterWeapon && hull && !Object.values(modules).includes(starterWeapon[1])) {
    const instance = `module-instance.${nextInstance}`;
    modules = { ...modules, [instance]: starterWeapon[1] };
    nextInstance += 1;
    const slot = hull.slots.find((x) => x.type === 'weapon' && fit[x.id] === undefined);
    const power = Object.values(fit).reduce((n, i) => n + (content.modules.get(modules[i] ?? '')?.power ?? 0), 0) + (content.modules.get(starterWeapon[1])?.power ?? 0);
    if (slot && power <= hull.base.power) fit = { ...fit, [slot.id]: instance };
  }
  return {
    ...v3,
    schemaVersion: 4,
    fit,
    modules,
    nextInstance,
    combat: { hull: (hull?.base.hull ?? 1) * 1000, shield: (hull?.base.shield ?? 0) * 1000, lastHitTick: 0, firing: false },
    encounter: { enemy: null, nextSpawnTick: v3.colony !== null && threat ? v3.tick + threat.firstDelaySeconds * SIM_HZ : null, defeated: 0, nextEnemy: 1 },
  };
}

function migrateV4toV5(v4: z.infer<typeof stateV4Schema>, content: Content): z.infer<typeof stateV5Schema> {
  // v5 lets the player own several ships. The ship they were flying becomes ship 1.
  return { ...v4, schemaVersion: 5, activeShipId: 'ship.instance.1', shipName: content.hulls.get(v4.hullId)?.name ?? 'Ship', hangar: [], nextShip: 2 };
}

function migrateV5toV6(v5: z.infer<typeof stateV5Schema>): z.infer<typeof stateV6Schema> {
  // v6 splits the world into sectors. The sector the save is in keeps its rocks
  // exactly as they were; other sectors are generated on first visit.
  return { ...v5, schemaVersion: 6, sectorRocks: {} };
}

function migrateV6toV7(v6: z.infer<typeof stateV6Schema>): z.infer<typeof stateV7Schema> {
  // v7 adds boarding: pirates get an empty disable meter, nobody is mid-boarding.
  const enemy = v6.encounter.enemy === null ? null : { ...v6.encounter.enemy, disable: 0, disabledUntilTick: 0 };
  return { ...v6, schemaVersion: 7, encounter: { ...v6.encounter, enemy }, boarding: null };
}

function migrateV7toV8(v7: z.infer<typeof stateV7Schema>): z.infer<typeof stateV8Schema> {
  // v8 adds contract boards. Boards are made on the next dock, so a save made
  // while docked gets its board then; nothing is accepted yet.
  return { ...v7, schemaVersion: 8, contracts: { boards: {}, accepted: [], nextSerial: 1 } };
}

function migrateV8toV9(v8: z.infer<typeof stateV8Schema>): z.infer<typeof stateV9Schema> {
  // v9 adds the active scanner: ready now, nothing being scanned, no rocks scanned yet.
  return { ...v8, schemaVersion: 9, scanner: { readyTick: 0, deep: null, knownRocks: [] } };
}

function migrateV9toV10(v9: z.infer<typeof stateV9Schema>): z.infer<typeof stateV10Schema> {
  // v10 adds fleet jobs: every parked ship starts idle, with no captain.
  return { ...v9, schemaVersion: 10, hangar: v9.hangar.map((sh) => ({ ...sh, job: null })) };
}

function migrateV10toV11(v10: z.infer<typeof stateV10Schema>): z.infer<typeof stateV11Schema> {
  // v11 adds languages. A save that already met Brrk keeps the greeting that exchange now teaches.
  const lexicon = v10.resolvedChoices['dialogue.brrk.first-contact/hail'] ? { 'language.clicktrade': ['greeting'] } : {};
  return { ...v10, schemaVersion: 11, contracts: { ...v10.contracts, completed: {} }, lexicon };
}

/** The old tutorial taught claim, build and refine (steps 7-9) before "free" (10); chapter 1 missions teach those now. */
const OLD_TUTORIAL_FREE = 7;

function migrateV11toV12(v11: z.infer<typeof stateV11Schema>): z.infer<typeof stateV12Schema> {
  // v12 adds missions. Saves from before the campaign keep everything they had: the claim deed and the
  // Cinder lane were open to everyone then, so both stay open. Chapter 1 starts at its first mission; a
  // save that already sold ore has that objective counted, and the rest are read from the state, so a
  // finished opening completes (and pays) on the first tick, once.
  const sold = v11.flags['did.sell'] === true;
  return {
    ...v11,
    schemaVersion: 12,
    tutorial: { ...v11.tutorial, step: Math.min(v11.tutorial.step, OLD_TUTORIAL_FREE) },
    flags: { ...v11.flags, 'deed.first-claim': true, 'unlock.cinder': true },
    missions: { active: { 'mission.ch1.broken-contract': { stage: 0, counts: sold ? { 'sell-ore': 10 } : {}, done: [], missed: [], startedTick: v11.tick } }, completed: [], pinned: 'mission.ch1.broken-contract' },
    comms: [],
    supplies: {},
  };
}

function migrateV12toV13(v12: z.infer<typeof stateV12Schema>): z.infer<typeof stateV13Schema> {
  // v13 adds market memory, scripted encounters and boss phases. Nothing has been remembered yet: a save
  // made while docked remembers that station now (it is on screen); everything else from the next dock.
  // A raider in the middle of a fight stays exactly where it was, as an ordinary raid at phase 0.
  const enemy = v12.encounter.enemy === null ? null : { ...v12.encounter.enemy, phase: 0, regroupUntilTick: 0, encounter: null };
  const docked = v12.dockedAt === null ? undefined : v12.markets[v12.dockedAt];
  const marketMemory = docked === undefined || v12.dockedAt === null ? {} : { [v12.dockedAt]: { tick: v12.tick, stock: docked.stock } };
  return { ...v12, schemaVersion: 13, encounter: { ...v12.encounter, enemy, scripted: [] }, marketMemory };
}

function migrateV13toV14(v13: z.infer<typeof stateV13Schema>, content: Content): z.infer<typeof stateV14Schema> {
  // v14 adds lessons. A lesson whose concept the save has clearly used already is learned (a colony
  // means the claim, a fight means the raider lesson, a call answered means COMMS), so an old pilot is
  // not taught what they know; the rest come up when they first matter. No replay is running.
  const tutorial = { ...v13.tutorial, lessons: [], replay: null };
  // The lesson rules read today's state shape: the one colony is shown to them as a one-element list.
  const colonies = v13.colony === null ? [] : [{ ...v13.colony, id: 'colony.1', buildings: v13.colony.buildings.map((b) => ({ ...b, route: null, yard: null })) }];
  // (The chapter 5 lessons read expeditions and the industry state, which v13 saves never had.)
  const lessons = lessonsAlreadyLearned(content, { ...(v13 as unknown as GameState), schemaVersion: 39, openedSpots: [], spotFees: {}, hostileLog: [], colonies, tutorial, expeditions: [], alliedWing: null, industry: NO_INDUSTRY, fauna: NO_FAUNA, vaults: [], messageLog: [], edgeRecall: null, pilot: defaultPilot(content.pilot), livery: STANDARD_LIVERY, legacy: freshLegacy(0, {}), electives: NO_ELECTIVES });
  return { ...v13, schemaVersion: 14, tutorial: { ...tutorial, lessons } };
}

function migrateV14toV15(v14: z.infer<typeof stateV14Schema>, content: Content): z.infer<typeof stateV15Schema> {
  // v15 holds several claims. The one colony becomes the first of a list (`colony.1`, its buildings and
  // drones untouched; no building has a trade route yet), and the claim licence covers one rock, as it
  // did. A ship hauling colony goods names the colony it hauls from: the one there was (a haul job could
  // not be given without one; if a save somehow has none, the first claim site keeps the job readable,
  // and the job then reports that there is no colony there).
  const { colony, ...rest } = v14;
  const colonies = colony === null ? [] : [{ ...colony, id: 'colony.1', buildings: colony.buildings.map((b) => ({ ...b, route: null })) }];
  const haulSite = colony?.site ?? [...content.sectors.values()].flatMap((x) => x.claimSites)[0]?.id ?? '';
  const hangar = v14.hangar.map((sh) => (sh.job === null ? { ...sh, job: null } : { ...sh, job: { ...sh.job, order: sh.job.order.kind === 'haul' ? { kind: 'haul' as const, resource: sh.job.order.resource, site: haulSite } : sh.job.order } }));
  return { ...rest, schemaVersion: 15, colonies, nextColony: colonies.length + 1, claimSlots: 1, hangar };
}

function migrateV15toV16(v15: z.infer<typeof stateV15Schema>): z.infer<typeof stateV16Schema> {
  // v16 adds the wing and set pieces. An enemy in the lead slot keeps everything it had and gains the new
  // fields at rest (no group or aim, generator untouched, never rammed); nothing is in the wing; no set piece
  // has started. Fleet jobs are unchanged (a trade order is new).
  const enemy = v15.encounter.enemy === null ? null : { ...v15.encounter.enemy, group: null, provokedTick: 0, aim: null, generator: 0, generatorDownUntilTick: 0, rammedTick: 0 };
  return { ...v15, schemaVersion: 16, encounter: { ...v15.encounter, enemy, wing: [] }, scenarios: { convoys: [], defences: [], runs: [], arrivals: {} } };
}

function migrateV16toV17(v16: z.infer<typeof stateV16Schema>): z.infer<typeof stateV17Schema> {
  // v17 adds combat depth. The ship starts cool, every subsystem working, adaptive plating unhardened, the phase
  // screen ready, nothing in flight; every hostile (lead and wing) keeps everything it had with its subsystems
  // working and no hull loss counted yet. Hull and shield are untouched (a fit could only get stronger since).
  const rest = { subsystems: { engines: 0, weapons: 0, shields: 0 }, hullLoss: 0, nextSubsystem: 0 };
  const enemy = v16.encounter.enemy === null ? null : { ...v16.encounter.enemy, ...rest };
  const wing = v16.encounter.wing.map((e) => ({ ...e, ...rest }));
  return {
    ...v16,
    schemaVersion: 17,
    encounter: { ...v16.encounter, enemy, wing },
    systems: { heat: 0, overheatedTick: null, heatedTick: 0, subsystems: { engines: 0, weapons: 0, shields: 0 }, hullLoss: 0, nextSubsystem: 0, adaptive: { type: null, permille: 0 }, phase: { untilTick: 0, readyTick: 0 }, missiles: [], nextMissile: 1 },
  };
}

function migrateV17toV18(v17: z.infer<typeof stateV17Schema>): z.infer<typeof stateV18Schema> {
  // v18 adds chapter 5's mechanics. No expedition has been offered and no shipyard work done; every building
  // keeps everything it had and has no yard queue (no shipyard existed before this version).
  return {
    ...v17,
    schemaVersion: 18,
    colonies: v17.colonies.map((c) => ({ ...c, buildings: c.buildings.map((b) => ({ ...b, yard: null })) })),
    expeditions: [],
    industry: { nextJob: 1, vouchers: [], vouchersSeen: [], built: 0, restored: 0 },
  };
}

function migrateV18toV19(v18: z.infer<typeof stateV18Schema>): z.infer<typeof stateV19Schema> {
  // v19 adds chapter 6's mechanics. No nest has lost a creature and no vault is armed; no creature has been read on
  // this visit; no spores burn; every missile in flight is a missile (not a spore burst). Hostiles keep everything
  // they had (their modes and groups are the old ones, which v19 still allows).
  return {
    ...v18,
    schemaVersion: 19,
    systems: { ...v18.systems, missiles: v18.systems.missiles.map((m) => ({ ...m, spores: null })), spores: { untilTick: 0, sensorsUntilTick: 0, milliPerTick: 0 } },
    scanner: { ...v18.scanner, organisms: [] },
    fauna: { nests: {} },
    vaults: [],
  };
}

function migrateV19toV20(v19: z.infer<typeof stateV19Schema>): z.infer<typeof stateV20Schema> {
  // v20 adds the saved message log. Older builds kept toasts for the session only, so the log starts empty.
  return { ...v19, schemaVersion: 20, messageLog: [] };
}

function migrateV20toV21(v20: z.infer<typeof stateV20Schema>): z.infer<typeof stateV21Schema> {
  // v21 adds the wilds edge and loose meteoroids. Older builds had a hard wall and fixed rocks: the pilot has the
  // helm and every rock is at home, exactly where it was saved.
  return { ...v20, schemaVersion: 21, edgeRecall: null };
}

/** How much every sector grew at schema 22 (M6-WORLD-SCALE): twice as wide and twice as tall. */
export const WORLD_SCALE_V22 = 2;

/**
 * A point saved in a v21 sector, in the doubled sector: inside the beacon net it doubles; past the net (in the wilds
 * band, where only ships fly) it keeps its depth past the net, since the band itself did not grow.
 */
export function scaledPointV22(content: Content, sectorId: string, x: number, y: number): { x: number; y: number } {
  const sector = content.sectors.get(sectorId);
  const axis = (v: number, half: number): number => {
    const old = half / WORLD_SCALE_V22;
    return Math.abs(v) <= old ? v * WORLD_SCALE_V22 : Math.sign(v) * (half + Math.abs(v) - old);
  };
  if (!sector) return { x: x * WORLD_SCALE_V22, y: y * WORLD_SCALE_V22 };
  return { x: axis(x, sector.halfWidth) + 0, y: axis(y, sector.halfHeight) + 0 };
}

function migrateV21toV22(v21: z.infer<typeof stateV21Schema>, content: Content): z.infer<typeof stateV22Schema> {
  // v22: every sector doubled (docs/design/world-scale.md). The ship goes to the same place in the doubled sector.
  // Everything flying round it in this sector (hostiles, convoy freighters, missiles, hired escorts) moves with it,
  // keeping its offset from the ship, so a fight, a boarding link, a missile on its way or an escort's formation
  // carries on exactly as saved. Things tied to authored places go to the same place in the doubled sector: colony
  // drones and armed encounter posts (a post's engagement radius is a range, which did not change). Speeds, hull,
  // cargo, clocks and every id the player holds are kept.
  //
  // Rocks are laid out afresh from this build's content, every sector the save holds: a doubled field has four times
  // the rocks, so doubling the old ones would leave a visited sector at a quarter of its density for good. What a
  // pilot loses is only how far some rocks had been mined (rocks grow back after SECTOR_REFRESH_TICKS anyway); a
  // knocked meteoroid is back home. Anything that named a rock by id (the target, the mining beam, a deep scan,
  // scanned yields, a drone's rock) lets go of it, so nothing points at a different rock under an old id.
  const here = v21.sectorId;
  const ship = { ...v21.ship, ...scaledPointV22(content, here, v21.ship.x, v21.ship.y) };
  const dx = ship.x - v21.ship.x;
  const dy = ship.y - v21.ship.y;
  const near = <T extends { x: number; y: number }>(o: T): T => ({ ...o, x: o.x + dx, y: o.y + dy });
  const placed = <T extends { x: number; y: number }>(sector: string, o: T): T => ({ ...o, ...scaledPointV22(content, sector, o.x, o.y) });
  const rockId = (id: string | null): boolean => id !== null && /^asteroid\./.test(id);
  const sectorRocks = Object.fromEntries(Object.entries(v21.sectorRocks).map(([id, stored]) => [id, { asteroids: content.sectors.has(id) ? generateSectorRocks(content, id) : stored.asteroids, leftTick: stored.leftTick }]));
  const colonySector = (site: string): string => [...content.sectors.values()].find((s) => s.claimSites.some((c) => c.id === site))?.id ?? here;
  return {
    ...v21,
    schemaVersion: 22,
    ship,
    asteroids: content.sectors.has(here) ? generateSectorRocks(content, here) : v21.asteroids,
    sectorRocks,
    target: rockId(v21.target) ? null : v21.target,
    mining: rockId(v21.target) ? { active: false, accumulator: 0 } : v21.mining,
    scanner: { ...v21.scanner, deep: v21.scanner.deep !== null && rockId(v21.scanner.deep.target) ? null : v21.scanner.deep, knownRocks: [] },
    colonies: v21.colonies.map((c) => ({ ...c, drones: c.drones.map((d) => ({ ...placed(colonySector(c.site), d), rock: null })) })),
    encounter: {
      ...v21.encounter,
      enemy: v21.encounter.enemy === null ? null : near(v21.encounter.enemy),
      wing: v21.encounter.wing.map(near),
      scripted: v21.encounter.scripted.map((e) => placed(e.sector, e)),
    },
    scenarios: { ...v21.scenarios, convoys: v21.scenarios.convoys.map((c) => ({ ...c, ships: c.ships.map(near) })) },
    systems: { ...v21.systems, missiles: v21.systems.missiles.map(near) },
    expeditions: v21.expeditions.map((e) => (e.escort === null ? e : { ...e, escort: { ...e.escort, ships: e.escort.ships.map(near) } })),
  };
}

function migrateV22toV23(v22: z.infer<typeof stateV22Schema>, content: Content): z.infer<typeof stateV23Schema> {
  // v23 adds the pilot (M6-PILOT-01). Older saves never chose one: they get the default face and name, which the
  // Ship tab's Pilot card can change at any time. Nothing else moves.
  return { ...v22, schemaVersion: 23, pilot: defaultPilot(content.pilot) };
}

function migrateV23toV24(v23: z.infer<typeof stateV23Schema>): z.infer<typeof stateV24Schema> {
  // v24 changes only how rock fields are written (M6-FIX-01). A v23 save holds every rock as it was, so its lists are
  // kept exactly (mined, emptied and loose rocks included); the next save writes them as changes.
  return { ...v23, schemaVersion: 24 };
}

function migrateV24toV25(v24: z.infer<typeof stateV24Schema>, content: Content): z.infer<typeof stateV25Schema> {
  // v25 adds the Falserocks' state (M6-FAUNA-MIMIC): nothing woken, cut, stirring or latched yet. The false moon is a
  // rock appended to its sector's layout: a compact v24 list was laid out with it already; a list stored whole (an
  // older save) gets it now, as first found, so every save meets the same moon.
  const moon = content.fauna.falserocks?.moon ?? null;
  const withMoon = <T extends { id: string }>(sectorId: string, list: readonly T[]): T[] => {
    if (moon === null || moon.sector !== sectorId || list.some((a) => a.id === MOON_ROCK) || !content.sectors.has(sectorId)) return [...list];
    const rock = layoutOf(content, sectorId).find((a) => a.id === MOON_ROCK);
    return rock ? [...list, rock as unknown as T] : [...list];
  };
  return {
    ...v24,
    schemaVersion: 25,
    asteroids: withMoon(v24.sectorId, v24.asteroids),
    sectorRocks: Object.fromEntries(Object.entries(v24.sectorRocks).map(([id, r]) => [id, { ...r, asteroids: withMoon(id, r.asteroids) }])),
    fauna: { nests: v24.fauna.nests, beds: {}, moonHits: {}, dwell: null, latched: [] },
  };
}

function migrateV25toV26(v25: z.infer<typeof stateV25Schema>): z.infer<typeof stateV26Schema> {
  // v26 adds side thrusters (M6-COMBAT-04): ready now, no kick yet. Hulls without them never use it.
  return { ...v25, schemaVersion: 26, systems: { ...v25.systems, strafe: { readyTick: 0, side: null } } };
}

/**
 * A fit without the slots its hull no longer has (M6-HARDPOINTS-01): those modules stay owned (`modules`) and so sit in
 * storage, unfitted; the fit version moves on when anything was taken off. Slots the hull gained start empty.
 */
export function fitOnHull(content: Content, hullId: string, fit: Readonly<Record<string, string>>, fitVersion: number): { fit: Record<string, string>; fitVersion: number; stored: string[] } {
  const hull = content.hulls.get(hullId);
  if (!hull) return { fit: { ...fit }, fitVersion, stored: [] };
  const kept: Record<string, string> = {};
  const stored: string[] = [];
  for (const [slot, instance] of Object.entries(fit)) {
    if (hull.slots.some((x) => x.id === slot)) kept[slot] = instance;
    else stored.push(instance);
  }
  return { fit: kept, fitVersion: stored.length > 0 ? fitVersion + 1 : fitVersion, stored };
}

function migrateV26toV27(v26: z.infer<typeof stateV26Schema>, content: Content): z.infer<typeof stateV27Schema> {
  // v27 (M6-HARDPOINTS-01): hulls take the owner's hardpoints. A gun or mining laser fitted to a slot its hull lost
  // (the Chimera's guns 3-6, the Worldbreaker's guns 3-4 and mining lasers 5-6, the Jackal's third gun...) is taken
  // off and kept in storage, on the ship being flown and on every ship in the hangar. Nothing is sold or lost.
  const flown = fitOnHull(content, v26.hullId, v26.fit, v26.fitVersion);
  const hangar = v26.hangar.map((sh) => {
    const f = fitOnHull(content, sh.hullId, sh.fit, sh.fitVersion);
    return { ...sh, fit: f.fit, fitVersion: f.fitVersion };
  });
  return { ...v26, schemaVersion: 27, fit: flown.fit, fitVersion: flown.fitVersion, hangar };
}

function migrateV27toV28(v27: z.infer<typeof stateV27Schema>): z.infer<typeof stateV28Schema> {
  // v28 (M6-HARDPOINTS-02): extra spots can be bought at a shipyard. No ship had any opened before.
  return { ...v27, schemaVersion: 28, openedSpots: [], hangar: v27.hangar.map((sh) => ({ ...sh, openedSpots: [] })) };
}

function migrateV28toV29(v28: z.infer<typeof stateV28Schema>, content: Content): z.infer<typeof stateV29Schema> {
  // v29 (M6-HARDPOINTS-03): selling a ship refunds half of what its opened spots cost, so each ship keeps the fee paid
  // per spot. A v28 save kept no record: each opened spot is taken to have cost the list fee with no standing, the
  // spots in the hull's order (the same total as any order). A hull the content lacks is refused after migration.
  return {
    ...v28,
    schemaVersion: 29,
    spotFees: listSpotFees(content, v28.hullId, v28.openedSpots),
    hangar: v28.hangar.map((sh) => ({ ...sh, spotFees: listSpotFees(content, sh.hullId, sh.openedSpots) })),
  };
}

function migrateV29toV30(v29: z.infer<typeof stateV29Schema>, content: Content): z.infer<typeof stateV30Schema> {
  // v30 (M6-SIM-01): PIP's log of hostiles fought. A v29 save recorded no random raider by kind, so only the mission
  // encounters it shows were met start the log; random raiders are logged from the next fight (no guessing which).
  return { ...v29, schemaVersion: 30, hostileLog: metScripted(content, v29) };
}

function migrateV30toV31(v30: z.infer<typeof stateV30Schema>): z.infer<typeof stateV31Schema> {
  // v31 (M7-SIGILS-01): every socket is empty, so nothing has been cast.
  return { ...v30, schemaVersion: 31, systems: { ...v30.systems, sigils: { ready: {}, holdUntilTick: 0, foldUntilTick: 0, wardUntilTick: 0, casts: [], nextCast: 1 } } };
}

type StateV31 = z.infer<typeof stateV31Schema>;

/** Every hostile without a clean-dodge note gets none (0). */
function withLockTicks(encounter: StateV31['encounter']): z.infer<typeof stateV32Schema>['encounter'] {
  const fill = (e: z.infer<typeof enemyV31Schema>): z.infer<typeof enemyV32Schema> => ({ ...e, lockTick: e.lockTick ?? 0 });
  return { ...encounter, enemy: encounter.enemy === null ? null : fill(encounter.enemy), wing: encounter.wing.map(fill) };
}

/** A ship without a turn rate is at rest (0): `stepShip` reads an absent one the same way. */
function withSpin(ship: StateV31['ship']): z.infer<typeof stateV32Schema>['ship'] {
  return { ...ship, spin: ship.spin ?? 0 };
}

/** A ship without fire modes has none chosen (`NO_FIRE_MODES`: every gun on its mount's default). */
function withFireModes(modes: FireModes | undefined): FireModes {
  return modes ?? NO_FIRE_MODES;
}

/** Without racks every rack is full and loaded (`RESTOCKED`); without a cue the turrets wait (`NO_PILOT_FIRE`). */
function withRacks(systems: StateV31['systems']): z.infer<typeof stateV32Schema>['systems'] {
  return { ...systems, racks: systems.racks ?? RESTOCKED, pilotFire: systems.pilotFire ?? NO_PILOT_FIRE };
}

function migrateV31toV32(v31: StateV31): z.infer<typeof stateV32Schema> {
  // v32 (M7-SAVE-V32): the five fields added inside 31 without a bump become required. A v31 save written before any
  // of them gets its default here, the only place they are filled in; one that has them keeps them as written.
  return {
    ...v31,
    schemaVersion: 32,
    ship: withSpin(v31.ship),
    fireModes: withFireModes(v31.fireModes),
    hangar: v31.hangar.map((sh) => ({ ...sh, fireModes: withFireModes(sh.fireModes) })),
    systems: withRacks(v31.systems),
    encounter: withLockTicks(v31.encounter),
  };
}

function migrateV32toV33(v32: z.infer<typeof stateV32Schema>): z.infer<typeof stateV33Schema> {
  // v33 (M7-COMBAT-STYLES): the volley. A v32 save was written before any charge or volley existed: nothing charging,
  // every side ready, nothing let go. This is the only place it is filled in.
  return { ...v32, schemaVersion: 33, systems: { ...v32.systems, volley: { chargeTick: null, charging: [], ready: {}, pending: null } } };
}

function migrateV33toV34(v33: z.infer<typeof stateV33Schema>, content: Content): z.infer<typeof stateV34Schema> {
  // v34 (M7-MAIN-GUNS): the extra spots that became main mounts are built in. Each ship loses them from its opened
  // spots and gets their fees back in full; the slot ids stay, so fits, fire modes and racks are kept as written.
  // A spot with no fee on record (a v28 save: its fees were listed from today's content) is refunded at its list fee.
  const listFee = (hullId: string) => (n: number): number => {
    const hull = content.hulls.get(hullId);
    return hull === undefined || content.shipyard.extraSpots === null ? 0 : extraSpotPrice(content.shipyard.extraSpots, hull, Math.max(0, n));
  };
  const flown = keptSpots(content.hulls.get(v33.hullId), v33.openedSpots, v33.spotFees, listFee(v33.hullId));
  const parked = v33.hangar.map((sh) => keptSpots(content.hulls.get(sh.hullId), sh.openedSpots, sh.spotFees, listFee(sh.hullId)));
  const refund = parked.reduce((sum, k) => sum + k.refund, flown.refund);
  return {
    ...v33,
    schemaVersion: 34,
    credits: Math.min(MAX_CREDITS, v33.credits + refund),
    openedSpots: [...flown.openedSpots],
    spotFees: { ...flown.spotFees },
    hangar: v33.hangar.map((sh, i) => ({ ...sh, openedSpots: [...parked[i]!.openedSpots], spotFees: { ...parked[i]!.spotFees } })),
  };
}

function migrateV34toV35(v34: z.infer<typeof stateV34Schema>): z.infer<typeof stateV35Schema> {
  // v35 (M7-WORLDBREAKER-02): the cradle. No save before 35 could hold a rock: the jaws are empty. The only filler.
  return { ...v34, schemaVersion: 35, systems: { ...v34.systems, cradle: null } };
}

function migrateV35toV36(v35: z.infer<typeof stateV35Schema>): z.infer<typeof stateV36Schema> {
  // v36 (M7-AI-FLIGHT): hostiles keep their flight. A hostile saved before it kept no velocity: it comes back at rest,
  // not turning, with no thrust and its side thrusters ready (`HOSTILE_AT_REST`), and flies on from there. The only filler.
  const fill = (e: z.infer<typeof enemyV32Schema>): z.infer<typeof enemyV36Schema> => ({ ...e, ...HOSTILE_AT_REST, strafe: { ...HOSTILE_AT_REST.strafe } });
  return { ...v35, schemaVersion: 36, encounter: { ...v35.encounter, enemy: v35.encounter.enemy === null ? null : fill(v35.encounter.enemy), wing: v35.encounter.wing.map(fill) } };
}

function migrateV36toV37(v36: z.infer<typeof stateV36Schema>): z.infer<typeof stateV37Schema> {
  // v37 (M7-COMBAT-PROJECTILES): shots in flight. A v36 build resolved every shot as it was fired: nothing is in the air. The only filler.
  return { ...v36, schemaVersion: 37, systems: { ...v36.systems, shots: [], nextShot: 1 } };
}

function migrateV37toV38(v37: z.infer<typeof stateV37Schema>): z.infer<typeof stateV38Schema> {
  // v38 (M8-ENGINE): the allied wing. No build before 38 had one: nobody flies with you. The only filler.
  return { ...v37, schemaVersion: 38, alliedWing: null };
}

function migrateV38toV39(v38: z.infer<typeof stateV38Schema>): z.infer<typeof stateSchema> {
  // v39 (M8-ENDGAME E1a): the legacy record starts now (no turnover counted, a fresh throughput minute, every hull
  // held now as `before-v39`); no elective was ever run; no title or decal; every ship in its standard paint; every
  // fleet job's profit counted from now. Yard jobs are unchanged (kind `module` is new).
  const hulls: Record<string, 'before-v39'> = {};
  for (const h of [v38.hullId, ...v38.hangar.map((sh) => sh.hullId)]) hulls[h] = 'before-v39';
  return {
    ...v38,
    schemaVersion: 39,
    livery: 'livery.standard',
    pilot: { ...v38.pilot, title: null, decal: null },
    hangar: v38.hangar.map((sh) => ({ ...sh, livery: 'livery.standard', job: sh.job === null ? null : { ...sh.job, profit: 0 } })),
    legacy: { turnover: 0, throughput: { minuteStartTick: v38.tick, units: 0, streak: 0 }, hulls },
    electives: { active: null, record: {} },
  };
}

/**
 * The hostile kinds of the scripted encounters a save shows were met, in content order (missions in order with their
 * stages, routes and rewards, then conversations' choices): a scripted encounter resolved (destroyed, captured, surrendered, decoyed or pacified;
 * not stood down, which can happen unmet) or still armed past its first phase.
 */
export function metScripted(content: Content, state: Pick<GameState, 'flags'> & { readonly encounter: { readonly scripted: readonly { readonly id: string; readonly phase: number }[] } }): string[] {
  const out: string[] = [];
  const effects = [
    ...[...content.missions.values()].flatMap((m) => [...m.startEffects, ...m.stages.flatMap((st) => [...st.effects, ...st.routes.flatMap((r) => r.effects)]), ...m.rewards]),
    ...[...content.dialogues.values()].flatMap((d) => Object.values(d.nodes).flatMap((n) => n.choices.flatMap((c) => c.effects))),
  ];
  for (const e of effects) {
    if (e.type !== 'encounter' || out.includes(e.enemy) || !content.enemies.has(e.enemy)) continue;
    const met = (['destroyed', 'captured', 'surrendered', 'decoyed', 'pacified'] as const).some((o) => state.flags[outcomeFlag(o, e.id)] === true) || state.encounter.scripted.some((x) => x.id === e.id && x.phase > 0);
    if (met) out.push(e.enemy);
  }
  return out.slice(-HOSTILE_LOG_MAX);
}

/** Generated rock layouts, once per content and sector (a save writes and reads them for every sector it holds). */
const layouts = new WeakMap<Content, Map<string, readonly AsteroidState[]>>();
function layoutOf(content: Content, sectorId: string): readonly AsteroidState[] {
  let book = layouts.get(content);
  if (!book) layouts.set(content, (book = new Map()));
  let rocks = book.get(sectorId);
  if (!rocks) book.set(sectorId, (rocks = generateSectorRocks(content, sectorId)));
  return rocks;
}

/** Whether two rocks are the same in every saved field (a loose meteoroid's drift included). */
export function sameRock(a: AsteroidState, b: AsteroidState | undefined): boolean {
  if (!b || a.id !== b.id || a.kind !== b.kind || a.x !== b.x || a.y !== b.y || a.radius !== b.radius || a.resource !== b.resource || a.initialYield !== b.initialYield || a.remaining !== b.remaining) return false;
  if (a.loose === undefined || b.loose === undefined) return a.loose === b.loose;
  return a.loose.hx === b.loose.hx && a.loose.hy === b.loose.hy && a.loose.vx === b.loose.vx && a.loose.vy === b.loose.vy;
}

/** A sector's rocks from its generated layout and the saved changes (a changed rock replaces the one with its id). */
export function rebuildRocks(layout: readonly AsteroidState[], changed: readonly AsteroidState[]): AsteroidState[] {
  const byId = new Map(changed.map((a) => [a.id, a]));
  const out = layout.map((a) => byId.get(a.id) ?? a);
  const known = new Set(layout.map((a) => a.id));
  for (const a of changed) if (!known.has(a.id)) out.push(a);
  return out;
}

/** The rocks of a sector that differ from its layout, or null when the list cannot be rebuilt from them exactly. */
export function rockChanges(layout: readonly AsteroidState[], rocks: readonly AsteroidState[]): AsteroidState[] | null {
  const byId = new Map(layout.map((a) => [a.id, a]));
  const changed = rocks.filter((a) => !sameRock(a, byId.get(a.id)));
  const rebuilt = rebuildRocks(layout, changed);
  return rebuilt.length === rocks.length && rebuilt.every((a, i) => sameRock(a, rocks[i])) ? changed : null;
}

/** The state as written at schema 24: rock lists cut down to their changes wherever that rebuilds them exactly. */
function compactRocks(content: Content, state: GameState): unknown {
  const whole: string[] = [];
  const cut = (id: string, rocks: readonly AsteroidState[]): readonly AsteroidState[] => {
    const changed = content.sectors.has(id) ? rockChanges(layoutOf(content, id), rocks) : null;
    if (changed === null) whole.push(id);
    return changed ?? rocks;
  };
  const asteroids = cut(state.sectorId, state.asteroids);
  const sectorRocks = Object.fromEntries(Object.entries(state.sectorRocks).map(([id, stored]) => [id, { asteroids: cut(id, stored.asteroids), leftTick: stored.leftTick }]));
  return { ...state, asteroids, sectorRocks, ...(whole.length > 0 ? { wholeRocks: whole } : {}) };
}

/** Lay out a schema 24 save's rock fields again: every sector not stored whole is its layout plus its changes. */
function expandRocks(content: Content, saved: z.infer<typeof stateSchema>): Result<z.infer<typeof stateSchema>> {
  const { wholeRocks, ...rest } = saved;
  const whole = new Set(wholeRocks ?? []);
  const sectors = [saved.sectorId, ...Object.keys(saved.sectorRocks)];
  for (const id of sectors) if (!whole.has(id) && !content.sectors.has(id)) return fail('unknown-content', `save references unknown sector ${id}`);
  const lists = [saved.asteroids, ...Object.values(saved.sectorRocks).map((r) => r.asteroids)];
  for (const [i, list] of lists.entries()) if (!whole.has(sectors[i]!) && new Set(list.map((a) => a.id)).size !== list.length) return fail('invalid', 'a rock is changed twice');
  // (zod types an absent `loose` as possibly undefined; the parsed rocks are the domain's.)
  const grow = <T,>(id: string, list: readonly T[]): T[] => (whole.has(id) ? [...list] : (rebuildRocks(layoutOf(content, id), list as readonly AsteroidState[]) as T[]));
  return ok({
    ...rest,
    asteroids: grow(saved.sectorId, saved.asteroids),
    sectorRocks: Object.fromEntries(Object.entries(saved.sectorRocks).map(([id, stored]) => [id, { asteroids: grow(id, stored.asteroids), leftTick: stored.leftTick }])),
  });
}

const SCHEMAS = { 1: stateV1Schema, 2: stateV2Schema, 3: stateV3Schema, 4: stateV4Schema, 5: stateV5Schema, 6: stateV6Schema, 7: stateV7Schema, 8: stateV8Schema, 9: stateV9Schema, 10: stateV10Schema, 11: stateV11Schema, 12: stateV12Schema, 13: stateV13Schema, 14: stateV14Schema, 15: stateV15Schema, 16: stateV16Schema, 17: stateV17Schema, 18: stateV18Schema, 19: stateV19Schema, 20: stateV20Schema, 21: stateV21Schema, 22: stateV22Schema, 23: stateV23Schema, 24: stateV24Schema, 25: stateV25Schema, 26: stateV26Schema, 27: stateV27Schema, 28: stateV28Schema, 29: stateV29Schema, 30: stateV30Schema, 31: stateV31Schema, 32: stateV32Schema, 33: stateV33Schema, 34: stateV34Schema, 35: stateV35Schema, 36: stateV36Schema, 37: stateV37Schema, 38: stateV38Schema, 39: stateSchema } as const;

/** One migration step from version `from` to `from + 1`. The input has been validated against its own version's schema. */
function migrateStep(from: number, s: unknown, savedAtUtcMs: number, content: Content): unknown {
  switch (from) {
    case 1: return migrateV1toV2(s as z.infer<typeof stateV1Schema>);
    case 2: return migrateV2toV3(s as z.infer<typeof stateV2Schema>, savedAtUtcMs);
    case 3: return migrateV3toV4(s as z.infer<typeof stateV3Schema>, content);
    case 4: return migrateV4toV5(s as z.infer<typeof stateV4Schema>, content);
    case 5: return migrateV5toV6(s as z.infer<typeof stateV5Schema>);
    case 6: return migrateV6toV7(s as z.infer<typeof stateV6Schema>);
    case 7: return migrateV7toV8(s as z.infer<typeof stateV7Schema>);
    case 8: return migrateV8toV9(s as z.infer<typeof stateV8Schema>);
    case 9: return migrateV9toV10(s as z.infer<typeof stateV9Schema>);
    case 10: return migrateV10toV11(s as z.infer<typeof stateV10Schema>);
    case 11: return migrateV11toV12(s as z.infer<typeof stateV11Schema>);
    case 12: return migrateV12toV13(s as z.infer<typeof stateV12Schema>);
    case 13: return migrateV13toV14(s as z.infer<typeof stateV13Schema>, content);
    case 14: return migrateV14toV15(s as z.infer<typeof stateV14Schema>, content);
    case 15: return migrateV15toV16(s as z.infer<typeof stateV15Schema>);
    case 16: return migrateV16toV17(s as z.infer<typeof stateV16Schema>);
    case 17: return migrateV17toV18(s as z.infer<typeof stateV17Schema>);
    case 18: return migrateV18toV19(s as z.infer<typeof stateV18Schema>);
    case 19: return migrateV19toV20(s as z.infer<typeof stateV19Schema>);
    case 20: return migrateV20toV21(s as z.infer<typeof stateV20Schema>);
    case 21: return migrateV21toV22(s as z.infer<typeof stateV21Schema>, content);
    case 22: return migrateV22toV23(s as z.infer<typeof stateV22Schema>, content);
    case 23: return migrateV23toV24(s as z.infer<typeof stateV23Schema>);
    case 24: return migrateV24toV25(s as z.infer<typeof stateV24Schema>, content);
    case 25: return migrateV25toV26(s as z.infer<typeof stateV25Schema>);
    case 26: return migrateV26toV27(s as z.infer<typeof stateV26Schema>, content);
    case 27: return migrateV27toV28(s as z.infer<typeof stateV27Schema>);
    case 28: return migrateV28toV29(s as z.infer<typeof stateV28Schema>, content);
    case 29: return migrateV29toV30(s as z.infer<typeof stateV29Schema>, content);
    case 30: return migrateV30toV31(s as z.infer<typeof stateV30Schema>);
    case 31: return migrateV31toV32(s as StateV31);
    case 32: return migrateV32toV33(s as z.infer<typeof stateV32Schema>);
    case 33: return migrateV33toV34(s as z.infer<typeof stateV33Schema>, content);
    case 34: return migrateV34toV35(s as z.infer<typeof stateV34Schema>);
    case 35: return migrateV35toV36(s as z.infer<typeof stateV35Schema>);
    case 36: return migrateV36toV37(s as z.infer<typeof stateV36Schema>);
    case 37: return migrateV37toV38(s as z.infer<typeof stateV37Schema>);
    case 38: return migrateV38toV39(s as z.infer<typeof stateV38Schema>);
    default: throw new Error(`no migration from save schema ${from}`);
  }
}

/**
 * Content grows between builds without a schema change: a new station gets
 * its opening market, and goods newly listed at an existing station start at
 * their listed stock, and flag rewards added to missions the save already
 * finished are set. Nothing the player owns is touched.
 */
/**
 * Fire modes and racks only for slots the ship still has as weapon slots (a content update can take a slot away), on
 * every load after the migrations. It fills nothing: from schema 32 every ship carries both.
 */
function withKeptSlots(content: Content, state: GameState): GameState {
  const fireModes = keptFireModes(content, state, state.fireModes);
  const racks = keptRacks(content, state, state.systems.racks);
  const hangar = state.hangar.map((sh) => {
    const kept = keptFireModes(content, sh, sh.fireModes);
    return kept === sh.fireModes ? sh : { ...sh, fireModes: kept };
  });
  if (fireModes === state.fireModes && racks === state.systems.racks && hangar.every((sh, i) => sh === state.hangar[i])) return state;
  return { ...state, fireModes, hangar, systems: { ...state.systems, racks } };
}

function withNewContent(content: Content, state: GameState): GameState {
  let markets = state.markets;
  let memory = state.marketMemory;
  for (const sector of content.sectors.values()) {
    for (const st of sector.stations) {
      const have = markets[st.id];
      const missing = Object.entries(st.market).filter(([id]) => have?.stock[id] === undefined);
      if (have && missing.length === 0) continue;
      markets = { ...markets, [st.id]: { version: have?.version ?? 1, stock: { ...(have?.stock ?? {}), ...Object.fromEntries(missing.map(([id, m]) => [id, m.stock])) } } };
      // Docked here, the player sees the newly listed goods at once, so they join what is remembered of this station.
      const seen = memory[st.id];
      if (state.dockedAt === st.id && seen) memory = { ...memory, [st.id]: { ...seen, stock: { ...seen.stock, ...Object.fromEntries(missing.map(([id, m]) => [id, m.stock])) } } };
    }
  }
  // A flag reward added to a mission after a save finished it (2.3 now opens the Drift lane) is set on
  // load. Flags only: they are idempotent, so nothing is paid twice; credits and goods never re-run.
  let flags = state.flags;
  for (const id of state.missions.completed) {
    for (const e of content.missions.get(id)?.rewards ?? []) if (e.type === 'flag' && flags[e.key] !== true) flags = { ...flags, [e.key]: true };
  }
  // A lesson this build no longer has is forgotten (it could only ever stop a hint from repeating).
  const known = state.tutorial.lessons.filter((l) => content.lessons.some((x) => x.id === l));
  const tutorial = known.length === state.tutorial.lessons.length ? state.tutorial : { ...state.tutorial, lessons: known };
  // A retune can lower a hostile's hull or shield (M4-13 rebalanced the Crownbreaker): one saved mid-fight comes
  // back at no more than its new full strength. Nothing the player owns is touched.
  const cap = (e: GameState['encounter']['wing'][number]): typeof e => {
    const def = content.enemies.get(e.def);
    if (!def || (e.hull <= def.hull * 1000 && e.shield <= def.shield * 1000)) return e;
    return { ...e, hull: Math.min(e.hull, def.hull * 1000), shield: Math.min(e.shield, def.shield * 1000), disable: Math.min(e.disable, def.hull * 1000) };
  };
  const lead = state.encounter.enemy === null ? null : cap(state.encounter.enemy);
  const wing = state.encounter.wing.map(cap);
  const encounter = lead === state.encounter.enemy && wing.every((e, i) => e === state.encounter.wing[i]) ? state.encounter : { ...state.encounter, enemy: lead, wing };
  // A pilot face this build no longer lists (the picker's art changed) falls back to the default face; the name stays.
  const pilot = content.pilot.portraits.includes(state.pilot.portrait) ? state.pilot : { ...state.pilot, portrait: content.pilot.defaultPortrait };
  // A hostile this build no longer has leaves PIP's log (M6-SIM-01): the log only picks the sim's opponents.
  const hostileLog = state.hostileLog.every((id) => content.enemies.has(id)) ? state.hostileLog : state.hostileLog.filter((id) => content.enemies.has(id));
  // A station built out since the save (M7-STATION-PILOT gave them solid arms) must not close a ship in: one saved in
  // flight where a wall now stands comes back at rest in the nearest open space.
  let ship = state.ship;
  if (state.dockedAt === null && state.docking === null) {
    const radius = content.hulls.get(state.hullId)?.collisionRadius ?? 0;
    for (const st of content.sectors.get(state.sectorId)?.stations ?? []) {
      const open = clearOfStation(st, ship.x, ship.y, radius);
      if (open !== null) ship = { ...ship, x: open.x, y: open.y, vx: 0, vy: 0 };
    }
  }
  if (ship === state.ship && markets === state.markets && flags === state.flags && memory === state.marketMemory && tutorial === state.tutorial && encounter === state.encounter && pilot === state.pilot && hostileLog === state.hostileLog) return withoutLiftedRocks(content, state);
  return withoutLiftedRocks(content, { ...state, ship, markets, flags, marketMemory: memory, tutorial, encounter, pilot, hostileLog });
}

/**
 * A station rebuilt after its field (M7-STATION-PILOT: Dock Nine as a port) lifted a few generated rocks out of its
 * approaches; every other rock kept its id. A save from before still holds them: the untouched ones go (as on a first
 * visit now) and one the player already worked stays where it is, last in the list, so the field writes as changes
 * again (rebuildRocks puts a rock the layout lacks last). The selection,
 * mining and a deep scan of a rock that went are let go.
 */
function withoutLiftedRocks(content: Content, state: GameState): GameState {
  const gone = new Set<string>();
  const prune = (sectorId: string, rocks: readonly AsteroidState[]): readonly AsteroidState[] => {
    const lifted = liftedRocks(content, sectorId);
    if (lifted.length === 0) return rocks;
    const byId = new Map(lifted.map((a) => [a.id, a]));
    if (!rocks.some((a) => byId.has(a.id))) return rocks;
    for (const a of rocks) if (sameRock(a, byId.get(a.id))) gone.add(a.id);
    // A worked one moves to the end of the list, where the layout puts a rock it does not have (rebuildRocks).
    return [...rocks.filter((a) => !byId.has(a.id)), ...rocks.filter((a) => byId.has(a.id) && !gone.has(a.id))];
  };
  const asteroids = prune(state.sectorId, state.asteroids);
  let changed = asteroids !== state.asteroids;
  const sectorRocks = Object.fromEntries(
    Object.entries(state.sectorRocks).map(([id, stored]) => {
      const rocks = prune(id, stored.asteroids);
      if (rocks === stored.asteroids) return [id, stored];
      changed = true;
      return [id, { ...stored, asteroids: rocks }];
    }),
  );
  if (!changed) return state;
  const lost = state.target !== null && gone.has(state.target);
  const deep = state.scanner.deep !== null && gone.has(state.scanner.deep.target) ? null : state.scanner.deep;
  return {
    ...state,
    asteroids,
    sectorRocks,
    target: lost ? null : state.target,
    mining: lost && state.mining.active ? { ...state.mining, active: false } : state.mining,
    scanner: deep === state.scanner.deep ? state.scanner : { ...state.scanner, deep },
  };
}

export interface DecodedSave {
  readonly state: GameState;
  readonly sequence: number;
  readonly savedAtUtcMs: number;
}

/**
 * Decode untrusted save text. Rejects corruption, unknown schema versions and
 * states that reference content that no longer exists or break invariants.
 */
export function decodeSave(text: string, content: Content): Result<DecodedSave> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return fail('corrupt', 'save is not valid JSON');
  }
  const envelope = envelopeSchema.safeParse(json);
  if (!envelope.success) return fail('corrupt', 'save envelope is malformed');
  if (envelope.data.schemaVersion < 1 || envelope.data.schemaVersion > SAVE_SCHEMA_VERSION) return fail('unsupported-version', `save schema ${envelope.data.schemaVersion} is not supported by this build`);
  if (checksum(envelope.data.payload) !== envelope.data.checksum) return fail('corrupt', 'save checksum does not match');
  let payload: unknown;
  try {
    payload = JSON.parse(envelope.data.payload);
  } catch {
    return fail('corrupt', 'save payload is not valid JSON');
  }
  const version = envelope.data.schemaVersion;
  // Parse at the version it was written with, then walk the migrations forward one step at a time.
  const parsed = SCHEMAS[version as keyof typeof SCHEMAS].safeParse(payload);
  if (!parsed.success) return fail('corrupt', 'save payload is malformed');
  let migrated: unknown = parsed.data;
  // Schema 24 on wrote rock fields as changes from the layout: lay them out again before migrating.
  if (version >= 24) {
    const expanded = expandRocks(content, parsed.data as z.infer<typeof stateSchema>);
    if (!expanded.ok) return expanded;
    migrated = expanded.value;
  }
  for (let v = version; v < SAVE_SCHEMA_VERSION; v++) migrated = migrateStep(v, migrated, envelope.data.savedAtUtcMs, content);
  // No save holds a docking sequence (M7-STATION-PILOT: settled on save).
  // A livery, title or decal this build does not know is put back to the standard paint or none (schema 39).
  const state = withKnownCosmetics(content, withKeptSlots(content, withNewContent(content, { ...(migrated as GameState), docking: null })));

  const sector = content.sectors.get(state.sectorId);
  const hull = content.hulls.get(state.hullId);
  if (!sector || !hull) return fail('unknown-content', 'save references a sector or hull this build does not have');
  for (const def of Object.values(state.modules)) if (!content.modules.has(def)) return fail('unknown-content', `save references unknown module ${def}`);
  for (const r of Object.keys(state.cargo)) if (!content.resources.has(r)) return fail('unknown-content', `save references unknown resource ${r}`);
  for (const a of state.asteroids) if (!content.resources.has(a.resource) || a.remaining > a.initialYield) return fail('invalid', 'asteroid data is inconsistent');
  // Only a meteoroid drifts, never far from home or faster than it can (src/domain/rocks.ts).
  for (const a of state.asteroids) {
    if (a.loose === undefined) continue;
    if (!knocksLoose(a) || Math.hypot(a.x - a.loose.hx, a.y - a.loose.hy) > MAX_DRIFT + 1 || Math.hypot(a.loose.vx, a.loose.vy) > MAX_DRIFT_SPEED + 1) return fail('invalid', 'a loose rock is out of bounds');
  }
  if (state.edgeRecall !== null && state.edgeRecall > state.tick) return fail('invalid', 'the autopilot took the helm in the future');
  // The endgame record (schema 39): a throughput minute that has started, a hull record of hulls this build knows,
  // profit only on trade routes, and an elective run started no later than now.
  if (state.legacy.throughput.minuteStartTick > state.tick) return fail('invalid', 'the throughput minute starts in the future');
  for (const h of Object.keys(state.legacy.hulls)) if (!content.hulls.has(h)) return fail('unknown-content', `the hull record names unknown ${h}`);
  if (state.hangar.some((sh) => sh.job !== null && sh.job.order.kind !== 'trade' && sh.job.profit !== 0)) return fail('invalid', 'profit on a job that is not a trade route');
  if (state.electives.active !== null && state.electives.active.startedTick > state.tick) return fail('invalid', 'an elective run started in the future');
  // The cradle (schema 35): a known ore and sector, held by a hull whose jaws take its size, caught no later than now.
  const held = state.systems.cradle;
  if (held !== null) {
    if (!content.resources.has(held.resource) || (held.core !== null && !content.resources.has(held.core.resource)) || !content.sectors.has(held.sector)) return fail('unknown-content', 'the rock in the jaws names unknown content');
    if (hull.grip === null || !fitsJaws(held.kind, hull.grip.largest)) return fail('invalid', 'a rock is held by a hull without jaws for it');
    if (held.grabbedTick > state.tick) return fail('invalid', 'a rock was caught in the future');
  }
  // Shots in flight (schema 37): fired no later than now, each serial once and below the next, a look this build knows.
  const shots = state.systems.shots;
  if (new Set(shots.map((x) => x.id)).size !== shots.length) return fail('invalid', 'a shot is in flight twice');
  for (const x of shots) {
    if (x.firedTick > state.tick) return fail('invalid', 'a shot was fired in the future');
    if (Number(x.id.slice('shot.'.length)) >= state.systems.nextShot) return fail('invalid', 'a shot serial is past the next one');
    if (!content.modules.has(x.weapon) && !content.enemies.has(x.weapon)) return fail('unknown-content', `a shot in flight names unknown gun ${x.weapon}`);
  }
  // The volley (schema 33): a charge cannot have begun after the save's own tick.
  if (state.systems.volley.chargeTick !== null && state.systems.volley.chargeTick > state.tick) return fail('invalid', 'a charge began in the future');
  if (!isPilotName(state.pilot.name)) return fail('invalid', 'the pilot name breaks the name rule');
  for (const [id, stored] of Object.entries(state.sectorRocks)) {
    if (!content.sectors.has(id)) return fail('unknown-content', `save references unknown sector ${id}`);
    if (id === state.sectorId) return fail('invalid', 'the current sector is also parked');
    if (stored.leftTick > state.tick) return fail('invalid', 'a sector was left in the future');
    for (const a of stored.asteroids) if (!content.resources.has(a.resource) || a.remaining > a.initialYield) return fail('invalid', 'asteroid data is inconsistent');
  }
  const fitted = Object.entries(state.fit);
  const everyFitted = [...fitted.map(([, i]) => i), ...state.hangar.flatMap((sh) => Object.values(sh.fit))];
  if (new Set(everyFitted).size !== everyFitted.length) return fail('invalid', 'a module is fitted twice');
  const shipIds = [state.activeShipId, ...state.hangar.map((sh) => sh.id)];
  if (new Set(shipIds).size !== shipIds.length) return fail('invalid', 'duplicate ship ids');
  // Opened extra spots (M6-HARDPOINTS-02): each one the hull's own, once, in the hull's order.
  const spotsOk = (hullId: string, ids: readonly string[]): boolean => {
    const h = content.hulls.get(hullId);
    return h !== undefined && withOpenedSpots(h, ids) !== null && sortedSpots(h, ids).join() === ids.join();
  };
  if (!spotsOk(state.hullId, state.openedSpots)) return fail('invalid', 'the extra spots of your ship do not match its hull');
  // Spot fees (M6-HARDPOINTS-03): one per opened spot, and none for a spot that is not open.
  const feesOk = (ids: readonly string[], fees: Readonly<Record<string, number>>): boolean => Object.keys(fees).length === ids.length && ids.every((id) => Number.isSafeInteger(fees[id]) && fees[id]! >= 0 && fees[id]! <= MAX_CREDITS);
  if (!feesOk(state.openedSpots, state.spotFees)) return fail('invalid', 'the spot fees of your ship do not match its extra spots');
  for (const sh of state.hangar) {
    const h0 = content.hulls.get(sh.hullId);
    if (!h0) return fail('unknown-content', `save references unknown hull ${sh.hullId}`);
    if (!spotsOk(sh.hullId, sh.openedSpots)) return fail('invalid', `the extra spots of your ${sh.name} do not match its hull`);
    if (!feesOk(sh.openedSpots, sh.spotFees)) return fail('invalid', `the spot fees of your ${sh.name} do not match its extra spots`);
    const h = shipHull(content, sh);
    if (![...content.sectors.values()].some((sec) => sec.stations.some((st) => st.id === sh.station))) return fail('invalid', 'a ship is parked at an unknown station');
    for (const [slot, instance] of Object.entries(sh.fit)) {
      const def = content.modules.get(state.modules[instance] ?? '');
      const sl = h.slots.find((x) => x.id === slot);
      if (!def || !sl || !slotTakes(sl, def)) return fail('invalid', `the fit of your ${sh.name} is inconsistent`);
    }
    const st = evaluateFit(content, sh.hullId, Object.values(sh.fit).map((i) => state.modules[i]!), Object.keys(sh.fit), sh.openedSpots);
    if (st.powerUsed > st.powerBudget) return fail('invalid', `the fit of your ${sh.name} exceeds its core`);
    if (sh.hull === 0 || sh.hull > st.hullMax * 1000) return fail('invalid', `the hull of your ${sh.name} is out of range`);
    if (sh.job !== null) {
      const j = sh.job;
      if (!state.flags[`captain.${sh.id}`]) return fail('invalid', `your ${sh.name} is on a job without a captain`);
      const haulsFrom = j.order.kind === 'haul' ? j.order.site : null;
      if (!content.resources.has(j.order.resource) || (j.order.kind === 'mine' && !content.sectors.has(j.order.sector)) || (haulsFrom !== null && ![...content.sectors.values()].some((x) => x.claimSites.some((c) => c.id === haulsFrom))) || (j.order.kind === 'trade' && stationOf(content, j.order.to) === null)) return fail('unknown-content', `the job of your ${sh.name} names unknown content`);
      if (j.order.kind === 'trade' && Object.keys(j.cargo).some((r) => r !== j.order.resource)) return fail('invalid', `your ${sh.name} carries goods its route does not trade`);
      for (const r of Object.keys(j.cargo)) if (!content.resources.has(r)) return fail('unknown-content', `save references unknown resource ${r}`);
      if (Object.values(j.cargo).reduce((a, b) => a + b, 0) > st.cargoCapacity) return fail('invalid', `your ${sh.name} carries more than it can`);
    }
  }
  const flownHull = shipHull(content, state);
  for (const [slot, instance] of fitted) {
    const s = flownHull.slots.find((x) => x.id === slot);
    const def = content.modules.get(state.modules[instance] ?? '');
    if (!s || !def || !slotTakes(s, def)) return fail('invalid', 'fit is inconsistent with the hull');
  }
  const stats = evaluateFit(content, state.hullId, fitted.map(([, i]) => state.modules[i]!), fitted.map(([s]) => s), state.openedSpots);
  if (stats.powerUsed > stats.powerBudget || cargoUsed(state.cargo) > stats.cargoCapacity) return fail('invalid', 'fit or cargo exceeds ship limits');
  if (state.dockedAt !== null && !sector.stations.some((s) => s.id === state.dockedAt)) return fail('invalid', 'docked at an unknown station');
  for (const s of [...content.sectors.values()].flatMap((x) => x.stations)) if (!state.markets[s.id]) return fail('invalid', 'market data is missing');
  if (state.dialogue !== null && !content.dialogues.get(state.dialogue.id)?.nodes[state.dialogue.node]) return fail('invalid', 'conversation state is inconsistent');
  // Several claims: within the licence, one colony per site, ids in claim order below the next serial.
  if (state.colonies.length > state.claimSlots) return fail('invalid', 'more claims than the claim licence covers');
  if (new Set(state.colonies.map((c) => c.site)).size !== state.colonies.length) return fail('invalid', 'a rock is claimed twice');
  const serials = state.colonies.map((c) => Number(c.id.slice('colony.'.length)));
  if (serials.some((n, i) => n >= state.nextColony || (i > 0 && n <= serials[i - 1]!))) return fail('invalid', 'colony ids are out of order');
  for (const colony of state.colonies) {
    const site = [...content.sectors.values()].flatMap((x) => x.claimSites).find((s) => s.id === colony.site);
    if (!site) return fail('unknown-content', 'save references an unknown claim site');
    const sockets = new Set<number>();
    if (new Set(colony.buildings.map((b) => b.id)).size !== colony.buildings.length) return fail('invalid', 'duplicate building ids');
    for (const b of colony.buildings) {
      const def = content.buildings.get(b.def);
      if (!def) return fail('unknown-content', `save references unknown building ${b.def}`);
      if (b.socket >= site.sockets.length || sockets.has(b.socket)) return fail('invalid', 'colony sockets are inconsistent');
      sockets.add(b.socket);
      if (b.recipe !== null && content.recipes.get(b.recipe)?.machine !== def.machine) return fail('invalid', 'a building runs a recipe it cannot run');
      for (const r of Object.keys(b.reserved ?? {})) if (!content.resources.has(r)) return fail('unknown-content', `save references unknown resource ${r}`);
      if (def.fuel !== null) {
        // A fuel burner holds exactly one load while lit, burned for less than its burn time.
        const fuel = def.fuel;
        if (b.reserved !== null && (Object.keys(b.reserved).length !== 1 || b.reserved[fuel.resource] !== fuel.units)) return fail('invalid', 'a reactor holds the wrong fuel');
        if (b.progress >= burnTicks(def) || (b.reserved === null && b.progress !== 0)) return fail('invalid', 'a reactor burn is inconsistent');
      } else if (b.reserved !== null && b.recipe === null) return fail('invalid', 'a building holds inputs without a recipe');
      if (b.route !== null) {
        const problem = def.trade === null ? 'a route on a building that is not a trade dock' : routeBlocker(content, colony, b, b.route.order);
        if (problem !== null) return fail('invalid', `a trade route is inconsistent: ${problem}`);
        for (const r of Object.keys(b.route.cargo)) if (r !== b.route.order.resource) return fail('invalid', 'a shuttle carries goods its route does not trade');
        if (Object.values(b.route.cargo).reduce((x, y) => x + y, 0) > def.trade!.cargo) return fail('invalid', 'a shuttle carries more than it can');
        if (b.route.phase === 'home' && Object.keys(b.route.cargo).length > 0) return fail('invalid', 'a shuttle at home with goods aboard');
      }
    }
    for (const r of Object.keys(colony.storage)) if (!content.resources.has(r)) return fail('unknown-content', `save references unknown resource ${r}`);
    if (storageUsed(colony) > storageCapacity(content, colony)) return fail('invalid', 'colony storage exceeds capacity');
    const bays = colony.buildings.reduce((n, b) => n + content.buildings.get(b.def)!.drones, 0);
    if (colony.drones.length > bays) return fail('invalid', 'more drones than drone bays can hold');
    if (new Set(colony.drones.map((d) => d.id)).size !== colony.drones.length) return fail('invalid', 'duplicate drone ids');
    for (const d of colony.drones) {
      const def = content.drones.get(d.def);
      if (!def) return fail('unknown-content', `save references unknown drone ${d.def}`);
      if (Object.values(d.cargo).reduce((a, b) => a + b, 0) > def.cargo) return fail('invalid', 'a drone carries more than it can');
      for (const r of Object.keys(d.cargo)) if (!content.resources.has(r)) return fail('unknown-content', `save references unknown resource ${r}`);
      if (d.task !== null && !content.resources.has(d.task.resource)) return fail('unknown-content', 'a drone works an unknown resource');
      if (d.task !== null && (d.task.kind === 'mine') !== (def.role === 'miner')) return fail('invalid', 'a drone has a job it cannot do');
    }
  }
  if (state.combat.hull > stats.hullMax * 1000 || state.combat.shield > stats.shieldMax * 1000) return fail('invalid', 'hull or arcshell above maximum');
  if (state.combat.hull === 0 && state.dockedAt === null) return fail('invalid', 'a wrecked ship cannot be in flight');
  const enemy = state.encounter.enemy;
  if (enemy !== null) {
    const def = content.enemies.get(enemy.def);
    if (!def) return fail('unknown-content', `save references unknown enemy ${enemy.def}`);
    if (enemy.hull > def.hull * 1000 || enemy.shield > def.shield * 1000 || enemy.hull === 0) return fail('invalid', 'enemy state is inconsistent');
    if (enemy.disable > def.hull * 1000 || enemy.disabledUntilTick > state.tick + 60 * SIM_HZ) return fail('invalid', 'enemy disable state is inconsistent');
    if (enemy.phase >= Math.max(1, def.boss?.phases.length ?? 1) || enemy.regroupUntilTick > state.tick + 60 * SIM_HZ) return fail('invalid', 'enemy phase is inconsistent');
    if (enemy.encounter !== null && !state.encounter.scripted.some((e) => e.id === enemy.encounter && e.enemy === enemy.def)) return fail('invalid', 'a scripted enemy without its encounter');
  }
  if (state.boarding !== null && (enemy === null || state.boarding.enemy !== enemy.id || state.dockedAt !== null)) return fail('invalid', 'boarding a ship that is not there');
  const chapterFive = checkExpeditionsAndYards(content, state);
  if (chapterFive !== null) return fail(chapterFive.startsWith('unknown') ? 'unknown-content' : 'invalid', chapterFive);
  const chapterSix = checkWilds(content, state);
  if (chapterSix !== null) return fail(chapterSix.startsWith('unknown') ? 'unknown-content' : 'invalid', chapterSix);
  const scenarioProblem = checkHostilesAndScenarios(content, state);
  if (scenarioProblem !== null) return fail(scenarioProblem.startsWith('unknown') ? 'unknown-content' : 'invalid', scenarioProblem);
  if (new Set(state.encounter.scripted.map((e) => e.id)).size !== state.encounter.scripted.length) return fail('invalid', 'an encounter is armed twice');
  for (const e of state.encounter.scripted) {
    const def = content.enemies.get(e.enemy);
    if (!def || !content.sectors.has(e.sector)) return fail('unknown-content', `encounter ${e.id} names unknown content`);
    if (e.phase >= Math.max(1, def.boss?.phases.length ?? 1)) return fail('invalid', `encounter ${e.id} is past its last phase`);
  }
  for (const [id, memory] of Object.entries(state.marketMemory)) {
    const st = [...content.sectors.values()].flatMap((x) => x.stations).find((x) => x.id === id);
    if (!st) return fail('unknown-content', `save remembers unknown station ${id}`);
    if (memory.tick > state.tick) return fail('invalid', 'a price remembered from the future');
  }
  if (state.scanner.readyTick > state.tick + 8 * SIM_HZ) return fail('invalid', 'scanner cooldown is inconsistent');
  if (state.scanner.deep !== null && (state.scanner.deep.target !== state.target || state.dockedAt !== null)) return fail('invalid', 'a deep scan without its target');
  for (const id of state.scanner.knownRocks) if (!state.asteroids.some((a) => a.id === id)) return fail('invalid', 'a scanned rock that is not here');
  for (const [lang, phrases] of Object.entries(state.lexicon)) {
    const def = content.languages.get(lang);
    if (!def) return fail('unknown-content', `save references unknown language ${lang}`);
    if (new Set(phrases).size !== phrases.length || phrases.some((p) => !def.phrases.some((x) => x.id === p))) return fail('invalid', `${def.name} knowledge is inconsistent`);
  }
  for (const f of Object.keys(state.reputation)) if (!content.factions.has(f)) return fail('unknown-content', `save references unknown faction ${f}`);
  const allStations = [...content.sectors.values()].flatMap((x) => x.stations);
  for (const id of Object.keys(state.contracts.completed)) if (!allStations.some((st) => st.id === id)) return fail('unknown-content', `save references unknown station ${id}`);
  const contractProblem = (c: GameState['contracts']['accepted'][number]): string | null => {
    if (!content.contractTemplates.has(c.template)) return `unknown contract template ${c.template}`;
    if (!allStations.some((st) => st.id === c.station && st.contracts)) return `a contract from unknown station ${c.station}`;
    const t = c.terms;
    if (t.kind === 'deliver' && !content.resources.has(t.resource)) return `a contract wants unknown ${t.resource}`;
    if (t.kind !== 'deliver' && !content.sectors.has(t.sector)) return `a contract points at unknown ${t.sector}`;
    if (t.kind === 'survey' && !content.sectors.get(t.sector)!.landmarks.some((l) => l.id === t.landmark)) return `a contract points at unknown ${t.landmark}`;
    if (t.kind === 'bounty' ? c.progress > t.count : c.progress !== 0) return 'contract progress is inconsistent';
    return null;
  };
  for (const [stationId, board] of Object.entries(state.contracts.boards)) {
    if (!allStations.some((st) => st.id === stationId && st.contracts)) return fail('unknown-content', `save has a contract board for unknown ${stationId}`);
    for (const c of board.offers) {
      const problem = c.station === stationId ? contractProblem(c) : 'an offer is on the wrong board';
      if (problem) return fail('invalid', problem);
    }
  }
  if (state.contracts.accepted.length > MAX_ACCEPTED) return fail('invalid', 'too many accepted contracts');
  for (const c of state.contracts.accepted) {
    const problem = contractProblem(c);
    if (problem) return fail('invalid', problem);
  }
  const contractIds = [...state.contracts.accepted, ...Object.values(state.contracts.boards).flatMap((b) => b.offers)].map((c) => c.id);
  if (new Set(contractIds).size !== contractIds.length) return fail('invalid', 'duplicate contract ids');
  if (state.tutorial.step >= content.tutorialSteps.length) return fail('invalid', 'tutorial step out of range');
  if (new Set(state.tutorial.lessons).size !== state.tutorial.lessons.length) return fail('invalid', 'a lesson is learned twice');
  // Lessons removed from a later build are dropped rather than refusing the save (they only stop a hint repeating).
  const replay = state.tutorial.replay;
  if (replay !== null && (replay >= content.tutorialSteps.length || state.tutorial.step < content.tutorialSteps.length - 1)) return fail('invalid', 'tutorial replay is inconsistent');
  for (const [id, progress] of Object.entries(state.missions.active)) {
    const def = content.missions.get(id);
    if (!def) return fail('unknown-content', `save references unknown mission ${id}`);
    const stage = def.stages[progress.stage];
    if (!stage) return fail('invalid', `${def.title}: stage out of range`);
    const objectives = new Set(def.stages.flatMap((x) => x.objectives.map((o) => o.id)));
    // A count names an objective of the stage, or one of a trade objective's books: `<id>.units.<resource>`, `<id>.cost.<resource>`,
    // or a species a distinct organism-scan objective has counted: `<id>.<enemy>` (src/domain/missions.ts stepMissions).
    const countKey = (k: string): boolean =>
      stage.objectives.some(
        (x) =>
          x.id === k ||
          (x.kind === 'trade' && (k.startsWith(`${x.id}.units.`) || k.startsWith(`${x.id}.cost.`)) && content.resources.has(k.slice(k.indexOf('.', x.id.length + 1) + 1))) ||
          (x.kind === 'scanOrganism' && x.distinct && k.startsWith(`${x.id}.`) && content.enemies.has(k.slice(x.id.length + 1)) && progress.counts[k] === 1),
      );
    if (progress.done.some((o) => !stage.objectives.some((x) => x.id === o)) || progress.missed.some((o) => !objectives.has(o)) || Object.keys(progress.counts).some((o) => !countKey(o))) return fail('invalid', `${def.title}: progress names unknown objectives`);
    if (progress.startedTick > state.tick) return fail('invalid', `${def.title}: started in the future`);
  }
  if (new Set(state.missions.completed).size !== state.missions.completed.length) return fail('invalid', 'a mission completed twice');
  for (const id of state.missions.completed) {
    if (!content.missions.has(id)) return fail('unknown-content', `save references unknown mission ${id}`);
    if (state.missions.active[id]) return fail('invalid', 'a mission both active and completed');
  }
  if (state.missions.pinned !== null && !state.missions.active[state.missions.pinned]) return fail('invalid', 'the pinned mission is not active');
  for (const d of state.comms) if (!content.dialogues.has(d)) return fail('unknown-content', `save references unknown transmission ${d}`);
  if (new Set(state.comms).size !== state.comms.length) return fail('invalid', 'a transmission is queued twice');
  for (const id of Object.keys(state.supplies)) if (!content.supplies.has(id)) return fail('unknown-content', `save references unknown supply ${id}`);
  // The message log (schema 20): bounded, oldest first, never ahead of the clock, every place known.
  const logProblem = messageLogProblem(content, state);
  if (logProblem !== null) return fail(logProblem.code, logProblem.detail);

  return ok({ state, sequence: envelope.data.revision, savedAtUtcMs: envelope.data.savedAtUtcMs });
}

/**
 * The wing and the set pieces, checked against content and each other: every wing ship belongs to a group that
 * exists (its flagship in the lead slot, or a set piece under way in this sector), aims at nothing that is not
 * there, and has sane damage; each convoy, zone and run names content, appears once and is in range.
 */
/** Expeditions (their books and escort escrow) and shipyard queues are consistent with content and with each other. */
function checkExpeditionsAndYards(content: Content, state: GameState): string | null {
  if (new Set(state.expeditions.map((e) => e.id)).size !== state.expeditions.length) return 'an expedition is listed twice';
  for (const e of state.expeditions) {
    const def = content.expeditions.get(e.id);
    if (!def) return `unknown expedition ${e.id}`;
    if (e.status === 'launched' && e.launchedTick === null) return `expedition ${e.id} is under way without a launch`;
    if ((e.launchedTick ?? 0) > state.tick || e.elapsed > state.tick) return `expedition ${e.id} has a clock from the future`;
    if (e.fired > def.events.length || e.haul.checkpoint > def.haul.checkpoints.length) return `expedition ${e.id} is past its own events`;
    for (const r of Object.keys(e.haul.bought)) if (!content.resources.has(r)) return `unknown resource ${r}`;
    if (e.escort !== null) {
      const offer = def.escorts.find((o) => o.id === e.escort!.offer);
      if (!offer) return `unknown escort ${e.escort.offer}`;
      if (e.status === 'complete') return `a completed expedition still has an escort`;
      if (e.escort.ships.length + e.escort.lost !== e.escort.hired || e.escort.hired !== offer.ships || e.escort.ships.length === 0) return 'an escort contract counts its ships wrong';
      if (e.escort.escrow > e.escort.ships.length * offer.escrowPerShip) return 'an escort holds more escrow than its ships are owed';
      for (const sh of e.escort.ships) if (sh.hull === 0 || sh.hull > offer.hull * 1000 || sh.shield > offer.shield * 1000) return 'an escort ship is out of range';
      if (e.escort.hiredTick > state.tick) return 'an escort hired in the future';
    }
  }
  if (state.expeditions.filter((e) => e.escort !== null).length > 1) return 'two escorts fly at once';
  // The allied wing (schema 38): a wing this build knows, its ship count, ships within its hull and shield, joined no later than now.
  const wing = state.alliedWing;
  if (wing !== null) {
    const def = content.wings.get(wing.wing);
    if (!def) return `unknown wing ${wing.wing}`;
    if (wing.ships.length + wing.lost > def.ships) return 'an allied wing counts more ships than it has';
    for (const sh of wing.ships) if (sh.hull === 0 || sh.hull > def.hull * 1000 || sh.shield > def.shield * 1000) return 'an allied wing ship is out of range';
    if (wing.joinedTick > state.tick) return 'an allied wing joined in the future';
  }
  const jobIds = new Set<string>();
  for (const colony of state.colonies) {
    for (const b of colony.buildings) {
      const def = content.buildings.get(b.def)!;
      if (b.yard === null) {
        if (def.shipyard !== null) return 'a shipyard without its queue';
        continue;
      }
      if (def.shipyard === null) return 'a yard queue on a building that is not a shipyard';
      if (b.yard.jobs.length > def.shipyard.queue) return 'a shipyard queue is over its length';
      for (const j of b.yard.jobs) {
        if (jobIds.has(j.id) || Number(j.id.slice('yard-job.'.length)) >= state.industry.nextJob) return 'shipyard job ids are inconsistent';
        jobIds.add(j.id);
        if (j.kind === 'module') {
          // A module job (schema 39): a module plan this build knows, making its module; no ship.
          const plan = j.plan === null ? undefined : content.shipyard.modules.get(j.plan);
          if (!plan || plan.module !== j.hull || j.ship !== null || j.voucher !== null) return 'a module job names the wrong plan';
          for (const r of Object.keys(j.reserved)) if (!content.resources.has(r)) return `unknown resource ${r}`;
          if (j.progress > jobTicks(content, j)) return 'a shipyard job is past done';
          continue;
        }
        const hull = content.hulls.get(j.hull);
        if (!hull || content.shipyard.classes[hull.class] === undefined) return `unknown hull ${j.hull} in a shipyard`;
        if (j.kind === 'build' && (j.plan === null || content.shipyard.plans.get(j.plan)?.hull !== j.hull || j.ship !== null)) return 'a build job names the wrong plan';
        if (j.kind === 'restore' && (j.plan !== null || !state.hangar.some((sh) => sh.id === j.ship && sh.hullId === j.hull))) return 'a restoration of a ship you do not have';
        if (![...content.sectors.values()].some((x) => x.stations.some((st) => st.id === j.station))) return 'unknown station for a shipyard delivery';
        for (const r of Object.keys(j.reserved)) if (!content.resources.has(r)) return `unknown resource ${r}`;
        if (j.progress > jobTicks(content, j)) return 'a shipyard job is past done';
      }
    }
  }
  for (const v of state.industry.vouchers) if (!state.industry.vouchersSeen.includes(v.id)) return 'a voucher that was never granted';
  return null;
}

/** A Falserock in the wing (schema 25): the right creature for its kind, at a Lurker rock, the false moon or a bed of this sector. */
function falserockBelongs(content: Content, state: GameState, group: string, def: string): boolean {
  const fr = content.fauna.falserocks;
  const g = falserockGroup(group);
  if (!fr || g === null) return false;
  if (g.kind === 'bed') return def === fr.mites.enemy && falserockPlan(content, state.sectorId).beds.some((b) => b.key === g.ref);
  if (g.kind === 'moon') return fr.moon !== null && def === fr.moon.enemy && fr.moon.sector === state.sectorId && g.ref === MOON_ROCK && state.asteroids.some((a) => a.id === g.ref);
  return def === fr.lurker.enemy && falserockPlan(content, state.sectorId).lurkers.has(g.ref) && state.asteroids.some((a) => a.id === g.ref);
}

/** Chapter 6 (M4-17b): nests, vaults, the creatures read this visit and spores are consistent with content. */
function checkWilds(content: Content, state: GameState): string | null {
  for (const [id, rec] of Object.entries(state.fauna.nests)) {
    const def = content.fauna.nests.get(id);
    if (!def) return `unknown nest ${id}`;
    if (rec.lost > def.creatures.reduce((n, c) => n + c.count, 0) || rec.regrowTick > state.tick + def.regrowSeconds * SIM_HZ) return `nest ${id} is inconsistent`;
  }
  // Falserocks (schema 25): beds that exist and regrow within their time, cuts below the waking count, a stir by a
  // Lurker that is here, mites dropping off within a feed.
  const fr = content.fauna.falserocks;
  for (const [key, until] of Object.entries(state.fauna.beds)) {
    const sector = key.slice(0, key.indexOf('/'));
    if (!fr || !falserockPlan(content, sector).beds.some((b) => b.key === key) || until > state.tick + fr.mites.regrowSeconds * SIM_HZ) return `mite bed ${key} is inconsistent`;
  }
  for (const [rock, hits] of Object.entries(state.fauna.moonHits)) if (!fr?.moon || rock !== MOON_ROCK || hits > fr.moon.hits) return 'cuts on the false moon are inconsistent';
  if (state.fauna.dwell !== null && (!falserockPlan(content, state.sectorId).lurkers.has(state.fauna.dwell.rock) || state.fauna.dwell.tick > state.tick)) return 'a stirring Lurker that is not here';
  if (state.fauna.latched.length > (fr?.mites.maxLatched ?? 0) || state.fauna.latched.some((t) => t > state.tick + (fr?.mites.feedSeconds ?? 0) * SIM_HZ)) return 'mites on the hull are inconsistent';
  if (new Set(state.vaults.map((v) => v.id)).size !== state.vaults.length) return 'a vault is listed twice';
  for (const v of state.vaults) {
    const def = content.vaults.get(v.id);
    if (!def) return `unknown vault ${v.id}`;
    // Lit consoles are always the start of the sequence; an open vault has them all.
    if (v.lit.some((c, i) => def.sequence[i] !== c) || (v.status === 'open') !== (v.lit.length === def.sequence.length)) return `vault ${v.id} is inconsistent`;
    if (new Set(v.down).size !== v.down.length || v.down.some((i) => i >= def.sentries.length)) return `vault ${v.id} sentries are inconsistent`;
  }
  if (new Set(state.scanner.organisms).size !== state.scanner.organisms.length || state.scanner.organisms.some((id) => !/^enemy\.instance\.[1-9][0-9]*$/.test(id) || Number(id.slice('enemy.instance.'.length)) >= state.encounter.nextEnemy)) return 'scanned creatures are inconsistent';
  const sp = state.systems.spores;
  if (sp.untilTick > state.tick + 30 * SIM_HZ || sp.sensorsUntilTick > state.tick + 60 * SIM_HZ || (sp.untilTick > state.tick && sp.milliPerTick === 0)) return 'spores are inconsistent';
  if (state.dockedAt !== null && (sp.untilTick > state.tick || sp.sensorsUntilTick > state.tick)) return 'spores burning while docked';
  return null;
}

/** Sigils in flight (schema 31): cooldowns on the flown ship's own sockets, short windows, casts of socketable spells here. */
function sigilsProblem(content: Content, state: GameState): string | null {
  const g = state.systems.sigils;
  const sockets = new Set(shipHull(content, state).slots.filter((x) => x.type === 'sigil').map((x) => x.id));
  for (const [slot, tick] of Object.entries(g.ready)) if (!sockets.has(slot) || tick > state.tick + 120 * SIM_HZ) return 'a spell cooldown is inconsistent';
  if ([g.holdUntilTick, g.foldUntilTick, g.wardUntilTick].some((t) => t > state.tick + 10 * SIM_HZ)) return 'a sigil window is inconsistent';
  if (state.dockedAt !== null && g.casts.length > 0) return 'spells in flight while docked';
  const ids = new Set<string>();
  for (const c of g.casts) {
    const sigil = content.modules.get(c.module)?.effects.sigil;
    if (ids.has(c.id) || Number(c.id.slice('cast.'.length)) >= g.nextCast) return 'spell ids are inconsistent';
    ids.add(c.id);
    if (sigil?.kind !== 'spell' || sigil.spell.kind !== c.kind || c.sector !== state.sectorId) return 'a spell in flight that is not there';
    if (c.bornTick > state.tick || (c.collapseTick !== null && (c.kind !== 'sunseed' || c.collapseTick < c.bornTick || c.collapseTick > state.tick))) return 'a spell in flight is inconsistent';
  }
  return null;
}

function checkHostilesAndScenarios(content: Content, state: GameState): string | null {
  const ids = new Set<string>();
  const lead = state.encounter.enemy;
  // The lead flies in no wing group; a random encounter's lead (M6-WORLD-02) carries its own mark.
  if (lead !== null && ((lead.group !== null && !randomGroupBelongs(content, lead.group, lead.def)) || lead.aim !== null || (lead.group !== null && lead.encounter !== null))) return 'the lead hostile cannot fly in a wing';
  if (lead !== null) ids.add(lead.id);
  if (state.encounter.wing.length > 0 && state.dockedAt !== null) return 'hostiles in the wing while docked';
  for (const e of [...(lead ? [lead] : []), ...state.encounter.wing]) {
    const def = content.enemies.get(e.def);
    if (!def) return `unknown enemy ${e.def} in the save`;
    const phase = def.boss?.phases[e.phase] ?? null;
    // The meter is a shield wall's generator or (M4-15b) a creature's ice plates: the same fields.
    const meter = phase?.shieldWall ?? phase?.plates ?? null;
    // A crawler's shell (M4-17b) uses the same meter.
    const shell = meter ?? def.wildlife?.shell ?? null;
    if (e.generator > 0 && shell === null) return 'an arcwall generator meter on a ship without an arcwall';
    if (shell !== null && e.generator >= shell.strength * 1000) return 'an arcwall generator meter past its strength';
    if (e.mode === 'idle' && def.wildlife === null && !def.construct && !def.creature) return 'a ship at rest that is not a creature or a construct';
    if (e.generatorDownUntilTick > state.tick + 60 * SIM_HZ || e.rammedTick > state.tick || e.lockTick > state.tick || e.provokedTick > state.tick) return 'enemy timers are inconsistent';
    // Side thrusters (M7-AI-FLIGHT): recharging no longer than the slowest cooldown content allows, and only on a ship.
    if (e.strafe.readyTick > state.tick + 20 * SIM_HZ || ((def.creature || def.construct) && (e.strafe.side !== null || e.strafe.readyTick > 0))) return 'enemy side thrusters are inconsistent';
    if (Object.values(e.subsystems).some((until) => until > state.tick + 60 * SIM_HZ) || e.hullLoss > def.hull * 1000) return 'enemy subsystem damage is inconsistent';
  }
  const sys = state.systems;
  if (Object.values(sys.subsystems).some((until) => until > state.tick + 60 * SIM_HZ) || sys.overheatedTick !== null && sys.overheatedTick > state.tick || sys.heatedTick > state.tick) return 'ship systems are inconsistent';
  if (sys.phase.untilTick > state.tick + 60 * SIM_HZ || sys.phase.readyTick > state.tick + 600 * SIM_HZ) return 'the phase screen is inconsistent';
  if (sys.strafe.readyTick > state.tick + 60 * SIM_HZ) return 'the side thrusters are inconsistent';
  const racks = racksProblem(content, state, sys.racks, state.tick);
  if (racks !== null) return `the missile racks are inconsistent: ${racks}`;
  if (sys.pilotFire.tick > state.tick) return 'the turrets were cued in the future';
  const sigils = sigilsProblem(content, state);
  if (sigils !== null) return sigils;
  if (state.dockedAt !== null && sys.missiles.length > 0) return 'missiles in flight while docked';
  const hostileIds = new Set([...(lead ? [lead.id] : []), ...state.encounter.wing.map((e) => e.id)]);
  const missileIds = new Set<string>();
  for (const m of sys.missiles) {
    if (missileIds.has(m.id) || Number(m.id.slice('missile.'.length)) >= sys.nextMissile) return 'missile ids are inconsistent';
    missileIds.add(m.id);
    const ends = [m.from, m.target];
    if (!ends.includes('player') || ends.every((x) => x === 'player') || ends.some((x) => x !== 'player' && !hostileIds.has(x) && x !== m.from)) return 'a missile between ships that are not there';
    if (m.target !== 'player' && !hostileIds.has(m.target)) return 'a missile chasing a ship that is not there';
    if (m.expiresTick > state.tick + 30 * SIM_HZ) return 'a missile with too long a life';
  }
  const sc = state.scenarios;
  for (const e of state.encounter.wing) {
    const def = content.enemies.get(e.def)!;
    if (ids.has(e.id)) return 'two hostiles share an id';
    ids.add(e.id);
    if (e.encounter !== null || e.group === null || def.boss !== null || e.phase !== 0) return 'a wing ship is inconsistent';
    if (e.hull === 0 || e.hull > def.hull * 1000 || e.shield > def.shield * 1000 || e.disable > def.hull * 1000 || e.disabledUntilTick > state.tick + 60 * SIM_HZ) return 'a wing ship is inconsistent';
    const [kind, ref] = [e.group.slice(0, e.group.indexOf(':')), e.group.slice(e.group.indexOf(':') + 1)];
    const here = (sector: string | undefined): boolean => sector === state.sectorId;
    const part = partOf(e.group);
    const belongs =
      kind === 'nest' ? content.fauna.nests.get(ref)?.sector === state.sectorId && def.wildlife !== null
      : kind === 'lurk' || kind === 'moon' || kind === 'bed' ? falserockBelongs(content, state, e.group, def.id)
      : kind === 'limb' || kind === 'beacon' ? part !== null && lead?.id === part.boss && (kind === 'limb' ? content.enemies.get(lead.def)?.parts?.limbs.some((l) => l.id === part.part) === true : content.enemies.get(lead.def)?.pacify?.beacons.some((b) => b.id === part.part) === true)
      : kind === 'vault' ? sentryOf(e.group) !== null && state.vaults.some((v) => v.id === sentryOf(e.group)!.vault && v.status === 'armed') && here(content.vaults.get(sentryOf(e.group)!.vault)?.sector)
      : kind === 'escort' ? lead?.id === ref
      : kind === 'convoy' ? sc.convoys.some((c) => c.id === ref) && here(content.scenarios.convoys.get(ref)?.sector)
      : kind === 'defence' ? sc.defences.some((d) => d.id === ref && d.status === 'active') && here(content.scenarios.defences.get(ref)?.sector)
      : sc.runs.some((r) => r.id === ref && r.status === 'running') && here(content.scenarios.runs.get(ref)?.sector);
    if (!belongs) return 'a wing ship without its flagship or set piece';
    if (e.aim !== null && !sc.convoys.some((c) => c.ships.some((x) => x.id === e.aim)) && !sc.defences.some((d) => `structure.${d.id}` === e.aim)) return 'a wing ship aims at something that is not there';
  }
  if (state.encounter.wing.length > MAX_WING) return 'too many wing ships';
  if (new Set([...sc.convoys.map((c) => c.id), ...sc.defences.map((d) => d.id), ...sc.runs.map((r) => r.id)]).size !== sc.convoys.length + sc.defences.length + sc.runs.length) return 'a set piece is under way twice';
  for (const c of sc.convoys) {
    const def = content.scenarios.convoys.get(c.id);
    if (!def) return `unknown convoy ${c.id} in the save`;
    if (c.ships.length + c.lost > def.ships.length || c.ambush > def.ambushes.length || (c.wave !== null && c.wave >= c.ambush)) return `convoy ${c.id} is inconsistent`;
    const seen = new Set<string>();
    for (const sh of c.ships) {
      const n = Number(sh.id.slice(`ally.${c.id}.`.length));
      const ship = sh.id.startsWith(`ally.${c.id}.`) ? def.ships[n - 1] : undefined;
      if (!ship || seen.has(sh.id) || sh.hull === 0 || sh.hull > ship.hull * 1000 || sh.shield > ship.shield * 1000 || sh.leg < 1 || sh.leg >= def.path.length || sh.lastHitTick > state.tick) return `convoy ${c.id} is inconsistent`;
      seen.add(sh.id);
    }
  }
  for (const d of sc.defences) {
    const def = content.scenarios.defences.get(d.id);
    if (!def) return `unknown defence ${d.id} in the save`;
    // Active: the next wave within its delay. Armed: `nextWaveTick` is the earliest restart after a fall (within a minute).
    const late = d.nextWaveTick !== null && d.nextWaveTick > state.tick + 600 * SIM_HZ;
    if (d.wave >= def.waves.length || d.integrity > def.structure.integrity * 1000 || d.lastHitTick > state.tick || late) return `defence ${d.id} is inconsistent`;
  }
  for (const r of sc.runs) {
    const def = content.scenarios.runs.get(r.id);
    if (!def) return `unknown run ${r.id} in the save`;
    // Running: started in the past. Armed: back at the start, `startedTick` the earliest restart (within a minute).
    const timing = r.status === 'running' ? r.startedTick > state.tick : r.startedTick > state.tick + 60 * SIM_HZ;
    if (r.waypoint >= def.waypoints.length || r.launched > def.interceptors.length || timing || (r.status === 'armed' && (r.waypoint !== 0 || r.lock !== 0 || r.launched !== 0))) return `run ${r.id} is inconsistent`;
  }
  for (const [id, n] of Object.entries(sc.arrivals)) {
    const def = content.scenarios.convoys.get(id);
    if (!def) return `unknown convoy ${id} in the save`;
    if (n > def.ships.length) return `convoy ${id} arrivals are inconsistent`;
  }
  return null;
}
