import { SIM_HZ } from './clock.ts';
import type { BossPhaseDef, Content, EnemyDef, SectorDef, StationDef, WeaponDef } from './content-types.ts';
import { chordTouch, nodeRecharge } from './chord.ts';
import { applyBlow, applyDamage, applyHit, firesOn, recharge, shotDamage, tickDamage } from './damage.ts';
import { gunSeed, hitDamage, missPass, shotChance, shotRoll, type MissPass } from './accuracy.ts';
import { addShots, aimShot, fallenOff, flyOn, gunReach, ledDistance, shotEvery, shotOn, shotSpeedOf, type ShotOut } from './shots.ts';
import { addHeat, adapt, enemyDefences, evading, heatOutputPermille, heatPerTick, playerDefences, stepHeat, subsystemDown, takeHullLoss } from './systems.ts';
import { chipHeld, dropOnTow } from './cradle.ts';
import { stepSpells, wardAfterHit, wardScaled, type SpellStrike } from './sigils.ts';
import { advancePhase, bossPhase, enemyRhythm, enemySpeed, enemyWeapon, encounterHere, isRegrouping, LEASH_MARGIN, nextPhaseDue, resolveEncounter, scriptedEnemy, scriptedSafe, withdrawn } from './encounters.ts';
import { resolveCollisions } from './sector.ts';
import { edgeBounds } from './edge.ts';
import { shieldCover, turretShots } from './defence.ts';
import { groupKey, hostileById, hostiles, launchWing, obstaclesOf, withdrawGroup, withdrawWing } from './hostiles.ts';
import { aimPoint, chooseAim, hitAim, scenarioActiveHere } from './scenarios.ts';
import { enterSector, stationApron } from './world.ts';
import { ENEMY_SYSTEMS, HOSTILE_AT_REST, NO_PILOT_FIRE, NO_VOLLEY, type VolleyState, type CombatState, type EnemyState, type GameEvent, type GameState, type MissileState, type ShipSystemsState, type ShotState } from './state.ts';
import { shipStats, type FittedWeapon, type ShipStats } from './stats.ts';
import { aimedHostile, autoMayFire, handsOnHostile, manualGuns, notePilotFire, type AimInput } from './aim.ts';
import { missileRacks, rackLeft, rackReady, RESTOCKED, spendRack } from './missile-racks.ts';
import { arcsContain } from './arc-set.ts';
import { stepDodge, volleyDodged } from './dodge.ts';
import { fliesLikeAShip, hostileFlightTick, type FlightOrders } from './hostile-flight.ts';
import { CHARGE, chargeHeatPerTick, chargeHeld, volleyGuns, volleyRound, withRefill } from './volley.ts';
import { refreshBoardOnDock } from './contracts.ts';
import { changeReputation, KILL_REPUTATION, nextRaidTick } from './reputation.ts';
import { notePrices } from './trade.ts';
import { engages, hailOf, provoked } from './patrols.ts';
import { portsOf } from './sanctum.ts';
import { coveringShip, escortCoverPermille, flyingWings } from './expeditions.ts';
import { addUnits } from './colony.ts';
import { facing, nestOfGroup, shellUp, sporeHit, stepSpores, takeSpoils, wildKilled, wildMove, NO_SPORES } from './fauna.ts';
import { falserockHome, falserockKilled, falserockMove } from './falserocks.ts';
import { agitationPermille, aimedAt, coreGuarded, launchParts, partDown, partOf, partPlace } from './parts.ts';
import { electiveBlow, electiveEscorts, electiveTaken, electiveWeapon, gunsLocked } from './electives.ts';
import { sentryDown, sentryOf } from './vaults.ts';
import { handOverRescues } from './rescue.ts';
import { bearingInArc, gunsToBear, hardpointOffset, HOSTILE_GUN_BEAT, hostileBears, hostileFacing, hostileHardpoint, hostileTurn, relativeBearing, slotHardpoint } from './arcs.ts';

export { applyHit } from './damage.ts';

/**
 * Real-time combat, deliberately small (masterplan Part IV §9): auto-aimed
 * weapons within range, shields that absorb first and recharge 4%/s after 5 s
 * without a hit, a pirate with a readable rhythm (charge, fire, reposition),
 * retreat at low hull, a safe zone around stations, and recovery instead of
 * game over. Hull and shield are integer milli-points. Bosses fight in phases
 * with their own weapon and rhythm (src/domain/encounters.ts), and some phases
 * launch escorts, raise a shield wall broken through its generator, or ram.
 *
 * Every fitted weapon fires (masterplan §8 "many weapon mounts ... edited as a
 * group"): each gun hits the selected hostile while that hostile is inside the
 * gun's own range and inside its mount's firing arc (M6-COMBAT-01, src/domain/arcs.ts),
 * at its own damage profile; hostiles obey their own mount's arcs and turn to bring their guns to bear; the reactor's power budget is
 * the cost, paid at fitting time, and heat the running cost (src/domain/systems.ts): guns add heat while they
 * fire, lock out at the top of the budget and give 80% from the soft mark.
 *
 * M4-13 combat depth: every gun has a damage type that meets the target's shield resistance, then armour and
 * hull resistance (src/domain/damage.ts, content/combat.json); every shot can miss (M6-COMBAT-04, src/domain/accuracy.ts:
 * the gun's accuracy less the target's evasion from its speed across the line of fire, its size and the range; slow-tracking
 * guns miss small, quick ships more often);
 * railguns land one slug per cadence; missile racks launch homing salvos that point defence can shoot down;
 * sustained hull damage knocks subsystems out for a few seconds on both sides; a phase screen makes incoming
 * fire miss for a moment.
 *
 * The lead slot (`encounter.enemy`) holds a raid, a patrol or a scripted
 * encounter; the wing (`encounter.wing`) holds escorts and set-piece raiders
 * (src/domain/hostiles.ts, src/domain/scenarios.ts). Both are fought alike.
 */

/** An ordinary raider's rhythm: charge 0.7 s (telegraph), fire 2.5 s, reposition 0.8 s. */
export const CYCLE = { charge: 21, fire: 75, total: 120 } as const;
const LEAVE_DISTANCE = 460;
/** How long engines and guns stay down once the disable meter fills. */
export const DISABLE_TICKS = 20 * SIM_HZ;
const TOW_FEE_CAP = 300;

export type Intent = 'closing' | 'charging' | 'firing' | 'repositioning' | 'fleeing' | 'regrouping' | 'resting';

/** What it is doing now. Pass its definition for a boss's own rhythm, and the tick to see a regroup. */
export function enemyIntent(enemy: EnemyState, def?: EnemyDef, tick?: number): Intent {
  if (enemy.mode === 'flee') return 'fleeing';
  // A wild creature at its nest, a limb, a beacon, a sentry with nothing in range (M4-17b).
  if (enemy.mode === 'idle') return 'resting';
  if (tick !== undefined && isRegrouping(enemy, tick)) return 'regrouping';
  if (enemy.mode === 'approach') return 'closing';
  const rhythm = enemyRhythm(def, enemy);
  if (enemy.cycle < rhythm.charge) return 'charging';
  if (enemy.cycle < rhythm.charge + rhythm.fire) return 'firing';
  return 'repositioning';
}

export function isDisabled(enemy: EnemyState, tick: number): boolean {
  return tick < enemy.disabledUntilTick;
}

/** A shield-wall phase with its generator running: hits fill the generator meter and nothing else. */
export function wallUp(def: EnemyDef, enemy: EnemyState, tick: number): boolean {
  return bossPhase(def, enemy)?.shieldWall != null && tick >= enemy.generatorDownUntilTick;
}

/** An ice-plate phase with its plates whole: hits crack the plates (the same meter as a shield wall) and little reaches the hull. */
export function platesUp(def: EnemyDef, enemy: EnemyState, tick: number): boolean {
  return bossPhase(def, enemy)?.plates != null && tick >= enemy.generatorDownUntilTick;
}

/** Standing changes for a kill: none for a creature or an ancient construct (nobody's ship, nobody's crew). */
const killReputation = (def: EnemyDef): number => (def.creature || def.construct ? 0 : KILL_REPUTATION);

/**
 * Where towed and captured ships end up: a port in this sector, or else the first port in the system. A sigil sanctum
 * is never a port (M7-SANCTUM-01: no hangar, no repairs).
 */
export function homeStation(content: Content, sector: SectorDef): { sector: SectorDef; station: StationDef } {
  const system = content.systems.get(sector.system);
  const home = portsOf(sector).length > 0 ? sector : (system?.sectors.map((x) => content.sectors.get(x.sector)!).find((x) => portsOf(x).length > 0) ?? sector);
  return { sector: home, station: portsOf(home)[0] ?? home.stations[0]! };
}

export function inSafeZone(sector: SectorDef, x: number, y: number): boolean {
  if (!sector.threat) return true;
  return sector.stations.some((s) => Math.hypot(s.x - x, s.y - y) <= sector.threat!.safeRadius);
}

function spawnEnemy(sector: SectorDef, state: GameState, def: EnemyDef): EnemyState {
  const threat = sector.threat!;
  // Come in from the side away from the station (or the gate home), so the way out is behind the player.
  const station = portsOf(sector)[0] ?? sector.gates[0] ?? { x: 0, y: 0 };
  let dx = state.ship.x - station.x;
  let dy = state.ship.y - station.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  const margin = def.collisionRadius + 10;
  const raw = { x: state.ship.x + dx * threat.spawnDistance, y: state.ship.y + dy * threat.spawnDistance, vx: 0, vy: 0, heading: 0, throttle: 0 };
  const placed = resolveCollisions(
    { ...raw, x: Math.max(-sector.halfWidth + margin, Math.min(sector.halfWidth - margin, raw.x)), y: Math.max(-sector.halfHeight + margin, Math.min(sector.halfHeight - margin, raw.y)) },
    def.collisionRadius,
    { halfWidth: sector.halfWidth, halfHeight: sector.halfHeight, asteroids: obstaclesOf(sector, state) },
  );
  return { id: `enemy.instance.${state.encounter.nextEnemy}`, def: def.id, x: placed.x, y: placed.y, heading: Math.atan2(-dx, dy) + 0, hull: def.hull * 1000, shield: def.shield * 1000, lastHitTick: 0, mode: 'approach', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, group: null, provokedTick: 0, aim: null, generator: 0, generatorDownUntilTick: 0, rammedTick: 0, lockTick: 0, ...ENEMY_SYSTEMS, ...HOSTILE_AT_REST };
}

function moveEnemy(sector: SectorDef, state: GameState, def: EnemyDef, e: EnemyState, vx: number, vy: number, lockHeading = false): EnemyState {
  // Hostiles may follow a ship into the wilds band (M6-WORLD-01): it is no hiding place from a raider's guns.
  const moved = resolveCollisions({ x: e.x + vx / SIM_HZ, y: e.y + vy / SIM_HZ, vx, vy, heading: e.heading, throttle: 0 }, def.collisionRadius, { ...edgeBounds(sector), asteroids: obstaclesOf(sector, state) });
  const heading = !lockHeading && Math.hypot(vx, vy) > 1 ? Math.atan2(vx, -vy) + 0 : e.heading;
  return { ...e, x: moved.x, y: moved.y, heading, vx: moved.vx, vy: moved.vy };
}

/** Selecting the newcomer makes FIRE one tap away, unless that would cut off mining or a deep scan. */
export function takeSelection(state: GameState, enemy: EnemyState, events: GameEvent[]): GameState {
  if (state.target !== null && (state.mining.active || state.scanner.deep !== null)) return state;
  events.push({ type: 'TargetChanged', target: enemy.id });
  return { ...state, target: enemy.id };
}

/**
 * Auto-targeting (M6-COMBAT-03; owner: "you see that you're targeting the enemy and firing"): a hostile shooting at a
 * ship with nothing selected becomes its target, so the lock-on reticle and FIRE are on it at once. It never takes the
 * selection from anything the pilot chose (a rock being mined, a station, another hostile), and never while docked.
 * Opening fire stays the pilot's choice (FIRE). Pure: the new state and a TargetChanged event, or the state untouched.
 */
export function autoTarget(state: GameState, enemyId: string, events: GameEvent[]): GameState {
  if (state.target !== null || state.dockedAt !== null) return state;
  events.push({ type: 'TargetChanged', target: enemyId });
  return { ...state, target: enemyId };
}

/** A boss phase's escorts: launched as the phase opens or a fight resumes in it, topped up to the phase's count. */
function launchEscorts(content: Content, state: GameState, def: EnemyDef, enemy: EnemyState, phase: BossPhaseDef | null, events: GameEvent[]): GameState {
  // An elective's tier adds escorts beside its own encounters (M8-ENDGAME E1b, src/domain/electives.ts).
  const extra = electiveEscorts(content, state, enemy, def, phase?.escorts?.enemy ?? null);
  const own = phase?.escorts?.count ?? 0;
  if (own + (extra?.count ?? 0) === 0) return state;
  const group = groupKey('escort', enemy.id);
  const have = state.encounter.wing.filter((e) => e.group === group).length;
  let s = state;
  let launched = 0;
  for (let i = have; i < own + (extra?.count ?? 0); i++) {
    // Out of its flanks, alternating sides, behind its heading.
    const side = i % 2 === 0 ? 1 : -1;
    const r = def.collisionRadius + 34 + 12 * Math.floor(i / 2);
    const ax = Math.cos(enemy.heading) * side * r - Math.sin(enemy.heading) * 20;
    const ay = Math.sin(enemy.heading) * side * r + Math.cos(enemy.heading) * 20;
    const before = s;
    s = launchWing(content, s, i < own ? phase!.escorts!.enemy : extra!.enemy, enemy.x + ax, enemy.y + ay, group, null, events);
    if (s !== before) launched++;
  }
  if (launched > 0) events.push({ type: 'EscortsLaunched', enemy: enemy.id, def: def.id, count: launched });
  return s;
}

/** Guns that reach the target this tick: every fitted weapon whose own reach covers the distance (M7-COMBAT-PROJECTILES: past its full-damage range). */
export function weaponsInRange(stats: ShipStats, distance: number): ShipStats['weapons'] {
  return stats.weapons.filter((w) => distance <= w.reach);
}

/** The player's guns that bear on a hostile now: in its reach and inside their mounts' arcs (src/domain/arcs.ts). */
export function playerGunsOn(content: Content, state: Pick<GameState, 'ship'>, stats: ShipStats, target: { readonly x: number; readonly y: number }): ShipStats['weapons'] {
  return gunsToBear(content, stats, state.ship, target.x, target.y, Math.hypot(target.x - state.ship.x, target.y - state.ship.y));
}

/** The player's guns may fire at all: not locked out by heat, the weapons subsystem working. Combat, audio and the renderer share it. */
export function gunsLive(state: Pick<GameState, 'systems' | 'tick'> & { readonly electives?: GameState['electives'] }): boolean {
  // An elective's escort-only condition keeps them silent while its run is on (M8-ENDGAME E1b, src/domain/electives.ts).
  return state.systems.overheatedTick === null && !subsystemDown(state.systems.subsystems, 'weapons', state.tick) && !gunsLocked(state);
}

/** Several guns of one ship with the same cadence ripple instead of firing as one. */
export const GUN_STAGGER = 7;

/** Damage a hostile took this tick, summed for one event (sparks, shimmer, the deflection). */
interface Tally {
  shield: number;
  hull: number;
  deflected: number;
  type: WeaponDef['type'];
}

/**
 * `base` milli-points of one gun (or missile) landing on a hostile: a shield wall soaks it into the generator; otherwise
 * shields, armour and resistances (src/domain/damage.ts); hull lost counts toward its next subsystem outage; once its
 * shield is down the hit also works the disable meter by the gun's rating. `ceaseFire` once it is disabled.
 */
function strikeHostile(content: Content, def: EnemyDef, enemy: EnemyState, base: number, weapon: Pick<WeaponDef, 'type' | 'hullPermille' | 'shieldPermille' | 'disablePermille'>, tick: number, disabledAtStart: boolean, tally: Tally, events: GameEvent[], from: { readonly x: number; readonly y: number } | null = null, guarded = false, state: GameState | null = null): { enemy: EnemyState; ceaseFire: boolean } {
  // An elective's tier makes its own hostiles tougher (M8-ENDGAME E1b): they take its share of every hit.
  if (state !== null) base = electiveTaken(content, state, enemy, base);
  const rules = content.combat;
  let e = enemy;
  const shell = def.wildlife?.shell ?? null;
  // A shelled creature's front arc takes the hit on its shell (cracking it); fire from its flank reaches the body.
  if (shell !== null && shellUp(def, e, tick) && (from === null || facing(e, shell.frontDegrees, from.x, from.y))) return { enemy: crackShell(def, e, base, weapon, tick, tally, events), ceaseFire: false };
  // Limbs still stand: most of a hit on the core glances off (src/domain/parts.ts).
  if (guarded && def.parts !== null) {
    const glance = Math.floor((base * def.parts.corePassPermille) / 1000);
    tally.deflected += base - glance;
    base = glance;
    if (base <= 0) return { enemy: e, ceaseFire: false };
  }
  const wall = bossPhase(def, e)?.shieldWall ?? null;
  if (wall !== null && wallUp(def, e, tick)) {
    // The generator soaks it (ion fire knocks it out fastest); a little gets through to the hull.
    const generator = e.generator + Math.floor((base * weapon.disablePermille) / 1000);
    const through = Math.floor((Math.floor((base * weapon.hullPermille) / 1000) * wall.passPermille) / 1000);
    e = { ...e, hull: Math.max(0, e.hull - through) };
    tally.hull += through;
    if (generator >= wall.strength * 1000) {
      e = { ...e, generator: 0, generatorDownUntilTick: tick + wall.downSeconds * SIM_HZ, shield: 0 };
      events.push({ type: 'GeneratorDown', enemy: e.id, untilTick: e.generatorDownUntilTick });
    } else e = { ...e, generator };
    return { enemy: e, ceaseFire: false };
  }
  if (platesUp(def, e, tick)) return { enemy: crackPlates(def, e, base, weapon, tick, tally, events), ceaseFire: false };
  const hit = applyDamage(base, weapon, e, enemyDefences(content, def));
  e = { ...e, shield: hit.shield, hull: hit.hull };
  tally.shield += hit.toShield;
  tally.hull += hit.toHull;
  tally.deflected += hit.deflected;
  tally.type = weapon.type;
  if (hit.hull <= 0) return { enemy: e, ceaseFire: false };
  const knocked = takeHullLoss(rules, e, hit.toHull, def.hull, tick, rules.subsystems.enemySeconds);
  e = knocked.record;
  if (knocked.down !== null) events.push({ type: 'SubsystemDown', ship: e.id, subsystem: knocked.down, untilTick: knocked.untilTick });
  // Once the shield is down, every hit also works on its engines and guns.
  if (!disabledAtStart && hit.shield === 0) {
    const disable = e.disable + Math.floor((base * weapon.disablePermille) / 1000);
    if (disable >= def.hull * 1000) {
      e = { ...e, disable: 0, disabledUntilTick: tick + DISABLE_TICKS };
      events.push({ type: 'EnemyDisabled', enemy: e.id, untilTick: e.disabledUntilTick });
      return { enemy: e, ceaseFire: true };
    }
    e = { ...e, disable };
  }
  return { enemy: e, ceaseFire: false };
}

/**
 * One hit on whole ice plates (the Comet Maw): a little gets through to the hull; the rest cracks the plates by the
 * weapon's hull rating and the plates' liking for its damage type (kinetic and explosive best, ion barely). At the
 * plates' strength they shatter: hull open, no shield, for their down time; stepCombat scoops up the shed.
 */
function crackPlates(def: EnemyDef, enemy: EnemyState, base: number, weapon: Pick<WeaponDef, 'type' | 'hullPermille'>, tick: number, tally: Tally, events: GameEvent[]): EnemyState {
  const plates = bossPhase(def, enemy)!.plates!;
  const hullShare = Math.floor((base * weapon.hullPermille) / 1000);
  const through = Math.floor((hullShare * plates.passPermille) / 1000);
  const crack = Math.floor((hullShare * plates.typePermille[weapon.type]) / 1000);
  let e: EnemyState = { ...enemy, hull: Math.max(0, enemy.hull - through) };
  tally.hull += through;
  tally.deflected += hullShare - through;
  tally.type = weapon.type;
  const meter = e.generator + crack;
  if (meter >= plates.strength * 1000) {
    e = { ...e, generator: 0, generatorDownUntilTick: tick + plates.downSeconds * SIM_HZ, shield: 0 };
    events.push({ type: 'PlatesBroken', enemy: e.id, untilTick: e.generatorDownUntilTick, shed: plates.shed?.resource ?? null, units: plates.shed?.units ?? 0 });
  } else e = { ...e, generator: meter };
  return e;
}

/** One hit on a whole shell: a little reaches the body, the rest cracks it (kinetic and explosive best); cracked, it is open for its down time. */
function crackShell(def: EnemyDef, enemy: EnemyState, base: number, weapon: Pick<WeaponDef, 'type' | 'hullPermille'>, tick: number, tally: Tally, events: GameEvent[]): EnemyState {
  const shell = def.wildlife!.shell!;
  const hullShare = Math.floor((base * weapon.hullPermille) / 1000);
  const through = Math.floor((hullShare * shell.passPermille) / 1000);
  const crack = Math.floor((hullShare * shell.typePermille[weapon.type]) / 1000);
  let e: EnemyState = { ...enemy, hull: Math.max(0, enemy.hull - through) };
  tally.hull += through;
  tally.deflected += hullShare - through;
  tally.type = weapon.type;
  const meter = e.generator + crack;
  if (meter >= shell.strength * 1000) {
    e = { ...e, generator: 0, generatorDownUntilTick: tick + shell.downSeconds * SIM_HZ };
    events.push({ type: 'ShellCracked', enemy: e.id, untilTick: e.generatorDownUntilTick });
  } else e = { ...e, generator: meter };
  return e;
}

/** Shattered plates scattered specimens: scoop what the hold has room for (the event is rewritten to say what reached you). */
function scoopShed(content: Content, state: GameState, events: GameEvent[], from: number): GameState {
  let s = state;
  for (let i = from; i < events.length; i++) {
    const e = events[i]!;
    if (e.type !== 'PlatesBroken' || e.shed === null || e.units === 0) continue;
    const room = Math.max(0, shipStats(content, s).cargoCapacity - Object.values(s.cargo).reduce((a, b) => a + b, 0));
    const units = s.dockedAt === null ? Math.min(room, e.units) : 0;
    events[i] = { ...e, units };
    if (units > 0) s = { ...s, cargo: addUnits(s.cargo, { [e.shed]: units }, 1) };
  }
  return s;
}

/**
 * The escort wing's guns (src/domain/expeditions.ts) on one hostile this tick: every escort ship within its range
 * whose guns bear (inside its mount's arcs at its heading, src/domain/arcs.ts) fires continuously at the offer's
 * damage type, through the same shields, walls, plates and armour as your guns.
 * They engage what you have selected, and the lead hostile while it is attacking; never a patrol that is not.
 * An allied wing (M8-ENGINE) fires after the hired escort, on the same rules, with its own guns.
 */
function escortVolley(content: Content, state: GameState, def: EnemyDef, enemy: EnemyState, events: GameEvent[]): { enemy: EnemyState; struck: boolean } {
  const wings = state.dockedAt === null ? flyingWings(content, state) : [];
  if (wings.length === 0 || enemy.hull <= 0 || (def.patrol !== null && !engages(def, enemy, state))) return { enemy, struck: false };
  if (state.target !== enemy.id && enemy.mode !== 'attack') return { enemy, struck: false };
  let e = enemy;
  let struck = false;
  const disabledAtStart = isDisabled(enemy, state.tick);
  for (const { ships, gun } of wings) {
    const weapon = { type: gun.damageType, hullPermille: 1000, shieldPermille: 1000, disablePermille: 0 } as const;
    const tally: Tally = { shield: 0, hull: 0, deflected: 0, type: gun.damageType };
    const base = Math.max(1, Math.floor((gun.dps * 1000) / SIM_HZ));
    for (const ship of ships) {
      if (e.hull <= 0) break;
      if (Math.hypot(ship.x - e.x, ship.y - e.y) > gun.range + def.collisionRadius) continue;
      // Its guns fire only inside their mount's arcs (M6-FIX-02); the ship turns to bring them to bear (stepEscort).
      if (!bearingInArc(content.combat, gun.mount.kind, relativeBearing(ship.heading, ship.x, ship.y, e.x, e.y))) continue;
      e = strikeHostile(content, def, e, base, weapon, state.tick, disabledAtStart, tally, events, ship, false, state).enemy;
      struck = true;
    }
  }
  if (struck) e = { ...e, lastHitTick: state.tick };
  return { enemy: e, struck };
}

/** A missile a gun is putting into the air this tick. */
interface Launch {
  readonly weapon: WeaponDef;
  readonly base: number;
  /** A spore burst (a spore ray's), else null. */
  readonly spores?: { readonly dps: number; readonly seconds: number; readonly sensorSeconds: number } | null;
  /** Where it leaves from: the launching gun's hardpoint (M6-FIX-02); the launcher's centre when absent. */
  readonly origin?: { readonly x: number; readonly y: number };
  /** The player's rack that fired it, by fitting index (M6-SIM-01: the battle sim's damage per gun); absent for hostiles. */
  readonly gun?: number;
  /** The player's rack's weapon slot (M7-COMBAT-HANDSON): the launch spends a missile from its magazine and reloads it. */
  readonly slot?: string;
}

/**
 * Under Aim per gun (M7-COMBAT-FIREMODES), the guns that fire on this hostile this tick, in slot order: the held Manual
 * guns bearing on the reticle when the reticle is on it (`aimedId`), and the Auto guns in range and arc when it is the
 * auto-aim's hostile (src/domain/aim.ts `autoMayFire`). `autoHeat`: what those Auto guns add to the crystal this tick
 * (the Manual guns' heat is counted once for the whole tick, at a hostile or into open space).
 */
function perGunOn(content: Content, now: GameState, stats: ShipStats, aim: AimInput, enemy: EnemyState, aimedId: string | null): { guns: FittedWeapon[]; autoHeat: number; pilot: boolean } {
  const auto = autoMayFire(content, now, enemy) ? enemy : null;
  if (aimedId !== enemy.id && auto === null) return { guns: [], autoHeat: 0, pilot: false };
  const all = manualGuns(content, now, stats, aim, gunsLive(now), aimedId === enemy.id ? enemy : null, auto);
  const on = all.filter((g) => g.firing && g.target?.id === enemy.id);
  // `pilot`: a Manual gun of the pilot's is on it this tick (M7-COMBAT-HANDSON: the turrets follow that).
  return { guns: on.map((g) => g.weapon), autoHeat: on.filter((g) => g.mode === 'auto').reduce((n, g) => n + heatPerTick(g.weapon.def.heatPerSecond), 0), pilot: on.some((g) => g.mode === 'manual') };
}

/**
 * The player's guns on one hostile for one tick. Each weapon in reach and in arc fires in slot order on its own cadence
 * (a lance on its beat), its damage scaled by heat (80% from the soft mark); missile racks launch instead. Each shot is
 * rolled as it is fired (M6-COMBAT-04) and put into the air (M7-COMBAT-PROJECTILES, src/domain/shots.ts): a hit led onto
 * where the hostile will be, carrying its damage with the falloff for the distance, a miss aimed past it. Nothing lands
 * here: `stepShots` lands them when they arrive. Nothing fires while locked out or with the weapons subsystem down.
 * Returns the hostile (marked as under fire), the heat the guns made, any launches and the shots fired.
 */
function playerVolley(content: Content, def: EnemyDef, enemy: EnemyState, stats: ShipStats, state: GameState, moving: { readonly vx: number; readonly vy: number }, chosen: readonly FittedWeapon[] | null = null): { enemy: EnemyState; heat: number; launches: Launch[]; shots: ShotOut[] } {
  // Only the guns in reach and in arc fire (and heat up); the rest hold. Under manual aim (src/domain/aim.ts) the
  // caller names the guns: those held, bearing on the reticle and in reach of this hostile.
  const guns = chosen ?? playerGunsOn(content, state, stats, enemy);
  if (guns.length === 0 || !gunsLive(state)) return { enemy, heat: 0, launches: [], shots: [] };
  const tick = state.tick;
  const rules = content.combat;
  const output = heatOutputPermille(rules, state.systems);
  const e: EnemyState = { ...enemy, lastHitTick: tick, provokedTick: tick };
  const heat = guns.reduce((n, g) => n + heatPerTick(g.def.heatPerSecond), 0);
  const launches: Launch[] = [];
  const shots: ShotOut[] = [];
  const target = { x: enemy.x, y: enemy.y, vx: moving.vx, vy: moving.vy, radius: def.collisionRadius };
  const distance = Math.hypot(enemy.x - state.ship.x, enemy.y - state.ship.y);
  for (const g of guns) {
    const index = stats.weapons.indexOf(g);
    if (g.def.missile !== null) {
      // A rack launches whenever it is loaded and has missiles left (M7-COMBAT-HANDSON, src/domain/missile-racks.ts):
      // its reload is its cadence. From its rack's hardpoint on the hull, turned with the ship (M6-FIX-02), as the
      // renderer draws it. Missiles home: no roll.
      if (!rackReady(state.systems.racks, g.slot, tick)) continue;
      launches.push({ weapon: g.def, base: Math.floor((shotDamage(g.def) * output) / 1000), origin: playerLaunchPoint(content, state, g.slot), gun: index, slot: g.slot });
      continue;
    }
    if (!shotOn(g.def, tick, index * GUN_STAGGER)) continue;
    const every = shotEvery(g.def);
    const nominal = Math.floor((shotDamage({ dps: g.def.dps, cadenceTicks: every }) * output) / 1000);
    // M6-COMBAT-04: a shot hits or misses as it is fired (the same roll as ever); it lands when it arrives.
    const seed = gunSeed(state.rng, 'player', g.slot);
    const shot = Math.floor((tick + index * GUN_STAGGER) / every);
    const miss = shotRoll(seed, shot) >= shotChance(rules, g.def, state.ship, target) ? missPass(seed, shot) : null;
    const origin = playerLaunchPoint(content, state, g.slot);
    const speed = shotSpeedOf(rules, g.def);
    // Its damage falls off over the distance it is fired at (src/domain/shots.ts `falloffPermille`).
    const damage = miss === null ? fallenOff(rules, g.def, hitDamage(nominal, g.def.accuracyPermille, rules.accuracy.playerReferencePermille), distance) : 0;
    shots.push(aimShot({ from: 'player', target: enemy.id, gun: index, weapon: g.module, origin, at: target, speed, reach: g.reach, tick, miss, damage, profile: g.def }));
  }
  return { enemy: e, heat, launches, shots };
}

/**
 * A shot from one of your guns into open space toward (x, y): manual aim at nothing, or at a hostile past the gun's
 * reach (M7-COMBAT-PROJECTILES). It hits nothing and flies on to its gun's reach, so every round fired is seen.
 */
function openShot(content: Content, state: Pick<GameState, 'ship' | 'hullId' | 'openedSpots'>, g: FittedWeapon, index: number, x: number, y: number, tick: number): ShotOut {
  return flyOn(aimShot({ from: 'player', target: '', gun: index, weapon: g.module, origin: playerLaunchPoint(content, state, g.slot), at: { x, y, vx: 0, vy: 0, radius: 0 }, speed: shotSpeedOf(content.combat, g.def), reach: g.reach, tick, miss: null, damage: 0, profile: g.def }));
}

/**
 * Where a missile from the player's gun in `slot` leaves: that slot's hardpoint on the hull (content/hulls.json `at`),
 * turned with the ship; the ship's centre if the slot has none. Missiles launch from their rack, not the hull's middle
 * (M6-FIX-02; the renderer draws them from the rack's muzzle and eases the barrel's few pixels onto this point).
 */
export function playerLaunchPoint(content: Content, state: Pick<GameState, 'ship' | 'hullId'> & { readonly openedSpots?: readonly string[] | undefined }, slot: string): { x: number; y: number } {
  const at = slotHardpoint(content, state.hullId, slot, state.openedSpots ?? []);
  if (at === null) return { x: state.ship.x, y: state.ship.y };
  const o = hardpointOffset(at, state.ship.heading);
  return { x: state.ship.x + o.x, y: state.ship.y + o.y };
}

/**
 * Where a hostile's missile leaves when launched on `tick` at (tx, ty): the hardpoint its gun fires from on that beat
 * (src/domain/arcs.ts `hostileHardpoint`), turned with its hull; its centre if it has no hull hardpoints (a creature).
 */
export function hostileLaunchPoint(content: Content, def: EnemyDef, enemy: Pick<EnemyState, 'x' | 'y' | 'heading'>, tx: number, ty: number, tick: number): { x: number; y: number } {
  const at = hostileHardpoint(content, def, relativeBearing(enemy.heading, enemy.x, enemy.y, tx, ty), Math.floor(tick / HOSTILE_GUN_BEAT));
  if (at === null) return { x: enemy.x, y: enemy.y };
  const o = hardpointOffset(at, enemy.heading);
  return { x: enemy.x + o.x, y: enemy.y + o.y };
}

/** Put missiles into the air toward `target`, each from its own origin (else from (x, y), the launcher). */
function launch(state: GameState, systems: ShipSystemsState, from: string, target: string, cx: number, cy: number, tx: number, ty: number, shots: readonly Launch[], events: GameEvent[]): ShipSystemsState {
  if (shots.length === 0) return systems;
  let next = systems.nextMissile;
  let racks = systems.racks;
  const added: MissileState[] = [];
  for (const shot of shots) {
    if (shot.slot !== undefined) racks = spendRack(racks, shot.slot, shot.weapon, state.tick);
    const m = shot.weapon.missile!;
    const id = `missile.${next++}`;
    const x = shot.origin?.x ?? cx;
    const y = shot.origin?.y ?? cy;
    added.push({ id, from, target, x, y, heading: Math.atan2(tx - x, -(ty - y)) + 0, speed: m.speed, damage: shot.base, type: shot.weapon.type, hullPermille: shot.weapon.hullPermille, shieldPermille: shot.weapon.shieldPermille, disablePermille: shot.weapon.disablePermille, expiresTick: state.tick + m.lifeSeconds * SIM_HZ, spores: shot.spores ?? null });
    events.push({ type: 'MissileLaunched', missile: id, from, target, ...(shot.gun === undefined ? {} : { gun: shot.gun }) });
  }
  // A bounded sky: the oldest missiles give way past 32.
  return { ...systems, missiles: [...systems.missiles, ...added].slice(-32), nextMissile: next, racks };
}

/**
 * The MISSILE button (M7-COMBAT-HANDSON): why a salvo cannot go now, if it cannot. `empty`: every rack has fired its
 * magazine (the next missile is being rebuilt; docking refills them all); `reloading`: racks have missiles but none has reloaded; `out-of-range` and `no-arc`: a
 * loaded rack cannot reach or bear on the hostile.
 */
export type MissileBlocker = 'docked' | 'dialogue' | 'no-rack' | 'overheated' | 'guns-down' | 'empty' | 'no-target' | 'reloading' | 'out-of-range' | 'no-arc';

/** The refusal each blocker gives (a toast when the button or F is pressed anyway). */
export const MISSILE_REFUSALS: Readonly<Record<MissileBlocker, string>> = {
  docked: 'Undock first',
  dialogue: 'Finish the conversation first',
  'no-rack': 'No missile rack fitted',
  overheated: 'Guns locked: the crystal is cooling',
  'guns-down': 'Guns offline',
  empty: 'Racks empty. Rearming',
  'no-target': 'Select a hostile first',
  reloading: 'Reloading',
  'out-of-range': 'Out of range: close in',
  'no-arc': 'No rack can bear: turn toward it',
};

/** What a press of MISSILE would do now: the hostile it goes for, the racks that would launch, or why none can. */
export interface MissileSalvo {
  readonly target: EnemyState | null;
  readonly racks: readonly FittedWeapon[];
  readonly blocker: MissileBlocker | null;
}

/**
 * The salvo a press of MISSILE launches (M7-COMBAT-HANDSON): one missile from every rack that is loaded, has missiles
 * left, reaches the hostile and bears on it, at the selected hostile (else the hands-on pick, src/domain/aim.ts
 * `handsOnHostile`). The `LaunchMissiles` command and the HUD's button both read it.
 */
export function missileSalvo(content: Content, state: GameState, stats: ShipStats = shipStats(content, state)): MissileSalvo {
  const none = (blocker: MissileBlocker, target: EnemyState | null = null): MissileSalvo => ({ target, racks: [], blocker });
  if (state.dockedAt !== null) return none('docked');
  if (state.dialogue !== null) return none('dialogue');
  const racks = missileRacks(stats);
  if (racks.length === 0) return none('no-rack');
  if (state.systems.overheatedTick !== null) return none('overheated');
  if (!gunsLive(state)) return none('guns-down');
  if (racks.every((r) => rackLeft(state.systems.racks, r.slot, state.tick) === 0)) return none('empty');
  const target = handsOnHostile(content, state);
  if (target === null) return none('no-target');
  const loaded = racks.filter((r) => rackReady(state.systems.racks, r.slot, state.tick));
  if (loaded.length === 0) return none('reloading', target);
  const d = Math.hypot(target.x - state.ship.x, target.y - state.ship.y);
  const reach = loaded.filter((r) => d <= r.def.range);
  if (reach.length === 0) return none('out-of-range', target);
  const bearing = relativeBearing(state.ship.heading, state.ship.x, state.ship.y, target.x, target.y);
  const bear = reach.filter((r) => arcsContain(r.arcs, bearing));
  if (bear.length === 0) return none('no-arc', target);
  return { target, racks: bear, blocker: null };
}

/**
 * Launch the salvo (`missileSalvo`, which must have no blocker): each rack puts one missile into the air from its
 * hardpoint, spends one from its magazine and starts its reload; the racks' heat for one reload goes on the crystal; the
 * turrets follow the shot (`notePilotFire`); a patrol that was not fighting you takes it as an attack. Pure.
 */
export function launchMissileSalvo(content: Content, state: GameState, salvo: MissileSalvo, events: GameEvent[]): GameState {
  const target = salvo.target;
  if (target === null || salvo.blocker !== null || salvo.racks.length === 0) return state;
  const stats = shipStats(content, state);
  const output = heatOutputPermille(content.combat, state.systems);
  const shots: Launch[] = salvo.racks.map((r) => ({ weapon: r.def, base: Math.floor((shotDamage(r.def) * output) / 1000), origin: playerLaunchPoint(content, state, r.slot), gun: stats.weapons.findIndex((w) => w.slot === r.slot), slot: r.slot }));
  const heat = salvo.racks.reduce((n, r) => n + heatPerTick(r.def.heatPerSecond) * Math.max(1, r.def.cadenceTicks), 0);
  let s: GameState = state;
  const def = content.enemies.get(target.def);
  if (def !== undefined && def.patrol !== null && !engages(def, target, s)) {
    events.push({ type: 'PatrolProvoked', enemy: target.id, faction: def.faction });
    s = changeReputation(s, def.faction, def.patrol.provokedReputation, events);
  }
  const provokedEnemy: EnemyState = { ...target, provokedTick: s.tick };
  const encounter = s.encounter.enemy?.id === target.id ? { ...s.encounter, enemy: provokedEnemy } : { ...s.encounter, wing: s.encounter.wing.map((e) => (e.id === target.id ? provokedEnemy : e)) };
  const systems = launch(s, addHeat(s.systems, heat, s.tick), 'player', target.id, s.ship.x, s.ship.y, target.x, target.y, shots, events);
  s = { ...s, encounter, systems: notePilotFire(systems, target.id, s.tick) };
  return autoTarget(s, target.id, events);
}

/** Colony turrets on one hostile this tick (they hold their fire on a shield wall: it would only be wasted). */
function turretVolley(content: Content, state: GameState, def: EnemyDef, enemy: EnemyState): { enemy: EnemyState; struck: boolean } {
  let e = enemy;
  let struck = false;
  const others = hostiles(state).filter((x) => x.id !== enemy.id);
  if (wallUp(def, e, state.tick)) return { enemy: e, struck };
  for (const shot of turretShots(content, state, e, others)) {
    if (e.hull <= 0) break;
    if (platesUp(def, e, state.tick)) {
      // Ice plates take a turret's hits like any gun's (they crack; little reaches the hull).
      e = crackPlates(def, e, tickDamage(shot.weapon), shot.weapon, state.tick, { shield: 0, hull: 0, deflected: 0, type: shot.weapon.type }, []);
      struck = true;
      continue;
    }
    const hit = applyHit(shot.weapon, e, electiveTaken(content, state, e, 1000), enemyDefences(content, def));
    struck = true;
    e = { ...e, shield: hit.shield, hull: hit.hull, lastHitTick: state.tick };
  }
  return { enemy: e, struck };
}

/** The player's hull and shield with the ship systems they move together with. */
interface PlayerSide {
  readonly combat: CombatState;
  readonly systems: ShipSystemsState;
}

/**
 * Hostile fire (`base` milli-points) landing on the player's ship: missed entirely while the phase screen runs; a
 * colony shield field over the ship takes its share; then the fit's shields, armour, resistances and adaptive
 * plating. Hull lost counts toward the next subsystem outage. A rock held in the jaws takes a hit arriving `from` the
 * cone ahead of the nose whole, before anything else (M7-WORLDBREAKER-02, src/domain/cradle.ts `chipHeld`).
 */
function hitPlayer(content: Content, state: GameState, side: PlayerSide, weapon: Pick<WeaponDef, 'type' | 'hullPermille' | 'shieldPermille'>, base: number, stats: ShipStats, events: GameEvent[], from: { readonly x: number; readonly y: number } | null = null): PlayerSide {
  if (evading(state)) {
    if (state.tick % 10 === 0) events.push({ type: 'PhaseEvaded' });
    return side;
  }
  const shielded = chipHeld(content, state, side.systems, from, base, events);
  if (shielded !== null) return { ...side, systems: shielded };
  const rules = content.combat;
  const cover = shieldCover(content, state, state.ship.x, state.ship.y);
  let scaled = Math.floor((base * (1000 - (cover?.reductionPermille ?? 0))) / 1000);
  // Hired escorts put themselves in the way of a share of it (src/domain/expeditions.ts applies it to them).
  const escort = escortCoverPermille(content, state);
  if (escort > 0) {
    const taken = Math.floor((scaled * escort) / 1000);
    const ship = coveringShip(content, state);
    if (taken > 0 && ship !== null) {
      events.push({ type: 'EscortCovered', ship, damage: taken });
      scaled -= taken;
    }
  }
  // A ringing Ripple ward takes its share off; a hit that reaches the shield sets it ringing again (M7-SIGILS-01).
  scaled = wardScaled(stats, side.systems, state.tick, scaled, events);
  const hit = applyDamage(scaled, weapon, side.combat, playerDefences(content, stats, side.systems));
  events.push({ type: 'ShipHit', shield: hit.toShield, hull: hit.toHull });
  const knocked = takeHullLoss(rules, adapt(stats, wardAfterHit(stats, side.systems, state.tick, hit.toShield), weapon.type), hit.toHull, stats.hullMax, state.tick, rules.subsystems.playerSeconds);
  if (knocked.down !== null) events.push({ type: 'SubsystemDown', ship: 'player', subsystem: knocked.down, untilTick: knocked.untilTick });
  return { combat: { ...side.combat, shield: hit.shield, hull: hit.hull, lastHitTick: state.tick }, systems: knocked.record };
}

/**
 * A hostile's gun this tick at the player. A missile gun launches on its cadence. Any other gun fires one shot on its
 * beat (a continuous gun every HOSTILE_GUN_BEAT ticks at the same damage per second: each drawn bolt is one shot,
 * M6-COMBAT-04) that hits or misses by its accuracy and your evasion (src/domain/accuracy.ts): your own speed across
 * its line of fire, your hull's size, the range. A hit lands the shot over the gun's accuracy, so a ship holding course
 * takes the gun's `dps`; a miss is a ShotMissed event (drawn flying past, with a near-miss sound). The phase screen
 * makes every shot miss.
 */
function enemyFireAtPlayer(content: Content, state: GameState, side: PlayerSide, enemy: EnemyState, weapon: WeaponDef, events: GameEvent[], spores: Launch['spores'] = null, dodged = false): PlayerSide {
  if (weapon.missile !== null) {
    if (!firesOn(weapon, state.tick, Number(enemy.id.slice(enemy.id.lastIndexOf('.') + 1)) * 5)) return side;
    const def = content.enemies.get(enemy.def);
    const origin = def ? hostileLaunchPoint(content, def, enemy, state.ship.x, state.ship.y, state.tick) : { x: enemy.x, y: enemy.y };
    return { ...side, systems: launch(state, side.systems, enemy.id, 'player', enemy.x, enemy.y, state.ship.x, state.ship.y, [{ weapon, base: shotDamage(weapon), spores, origin }], events) };
  }
  if (!shotOn(weapon, state.tick)) return side;
  const every = shotEvery(weapon);
  const seed = gunSeed(state.rng, enemy.id, '0');
  const shot = Math.floor(state.tick / every);
  const radius = content.hulls.get(state.hullId)?.collisionRadius ?? 14;
  const at = { x: state.ship.x, y: state.ship.y, vx: state.ship.vx, vy: state.ship.vy, radius };
  // A volley dodged cleanly through its telegraph (src/domain/dodge.ts) misses with every shot; a phase screen too.
  const chance = dodged || evading(state) ? 0 : shotChance(content.combat, weapon, enemy, at);
  let miss: MissPass | null = null;
  if (shotRoll(seed, shot) >= chance) {
    if (!dodged && evading(state)) events.push({ type: 'PhaseEvaded' });
    miss = missPass(seed, shot);
  }
  // Into the air (M7-COMBAT-PROJECTILES, src/domain/shots.ts): it lands, or flies past, when it arrives (`stepShots`).
  const rules = content.combat;
  const def = content.enemies.get(enemy.def);
  const origin = def ? hostileLaunchPoint(content, def, enemy, state.ship.x, state.ship.y, state.tick) : { x: enemy.x, y: enemy.y };
  // It opens fire inside its range (`stepEnemy`); its shot loses damage over the distance it meets you at, so one sent
  // as you break away lands weaker past that range, and is gone at its reach.
  const speed = shotSpeedOf(rules, weapon);
  const distance = ledDistance(enemy, origin, at, speed);
  const damage = miss === null ? fallenOff(rules, weapon, hitDamage(shotDamage({ dps: weapon.dps, cadenceTicks: every }), weapon.accuracyPermille), distance) : 0;
  return { ...side, systems: addShots(side.systems, [aimShot({ from: enemy.id, target: 'player', gun: 0, weapon: enemy.def, origin, at, speed, reach: gunReach(rules, weapon), tick: state.tick, miss, damage, profile: weapon })]) };
}

/** Did a shooter put anything into the air between these two systems (a shot or a missile)? */
const putUp = (before: ShipSystemsState, after: ShipSystemsState): boolean => after.nextShot !== before.nextShot || after.nextMissile !== before.nextMissile;

/** A hostile's speed now: its phase speed, crawling while its engines are knocked out. */
function hostileSpeed(content: Content, def: EnemyDef, enemy: EnemyState, tick: number): number {
  const base = enemySpeed(def, enemy);
  return subsystemDown(enemy.subsystems, 'engines', tick) ? (base * content.combat.subsystems.enginesThrustPermille) / 1000 : base;
}

/** Shield recharge for a hostile: content rate and delay; none while its shield generator is knocked out. */
function hostileRecharge(content: Content, def: EnemyDef, enemy: EnemyState, tick: number): EnemyState {
  if (subsystemDown(enemy.subsystems, 'shields', tick)) return enemy;
  const r = content.combat.shields;
  const shield = recharge(enemy.shield, def.shield, enemy.lastHitTick, tick, r.rechargePermillePerSecond, r.delaySeconds * SIM_HZ);
  return shield === enemy.shield ? enemy : { ...enemy, shield };
}

/**
 * A spell's hit on a hostile (M7-SIGILS-01): the same rules as a missile's (shells, walls, guarded cores, shields,
 * armour, the disable meter), a HostileHit for the sparks, and the guns stop on a target it knocks dark.
 */
function spellStrike(content: Content): SpellStrike {
  return (state, enemyId, base, profile, from, events) => {
    const enemy = hostileById(state, enemyId);
    if (enemy === null) return state;
    const def = content.enemies.get(enemy.def)!;
    const tally: Tally = { shield: 0, hull: 0, deflected: 0, type: profile.type };
    const r = strikeHostile(content, def, { ...enemy, lastHitTick: state.tick, provokedTick: state.tick }, base, profile, state.tick, isDisabled(enemy, state.tick), tally, events, from, coreGuarded(def, state, enemy), state);
    events.push({ type: 'HostileHit', enemy: enemy.id, shield: tally.shield, hull: tally.hull, deflected: tally.deflected, damageType: profile.type, spell: true });
    let s: GameState = state.encounter.enemy?.id === enemy.id ? { ...state, encounter: { ...state.encounter, enemy: r.enemy } } : { ...state, encounter: { ...state.encounter, wing: state.encounter.wing.map((w) => (w.id === enemy.id ? r.enemy : w)) } };
    if (r.ceaseFire && s.target === enemy.id) s = { ...s, combat: { ...s.combat, firing: false } };
    return s;
  };
}

/**
 * Missiles in flight, one tick (before guns): point defence on each side shoots down the nearest incoming missile in
 * its reach on its own beat; the rest home on their targets and land through the same damage rules as guns, or
 * expire. A missile whose target is gone falls away. Returns the hostiles a missile struck (for boss phases).
 */
function stepMissiles(content: Content, state: GameState, stats: ShipStats, events: GameEvent[]): { state: GameState; struck: Set<string> } {
  const struck = new Set<string>();
  if (state.systems.missiles.length === 0) return { state, struck };
  let s = state;
  const intercepted = new Set<string>();
  const shipRadius = content.hulls.get(s.hullId)!.collisionRadius;
  const nearestIncoming = (target: string, x: number, y: number, range: number): MissileState | null => {
    let best: MissileState | null = null;
    let bestD = Infinity;
    for (const m of s.systems.missiles) {
      if (m.target !== target || intercepted.has(m.id)) continue;
      const d = Math.hypot(m.x - x, m.y - y);
      if (d <= range && d < bestD) {
        best = m;
        bestD = d;
      }
    }
    return best;
  };
  stats.pointDefence.forEach((pd, i) => {
    if ((s.tick + i * 5) % pd.everyTicks !== 0) return;
    const m = nearestIncoming('player', s.ship.x, s.ship.y, pd.range);
    if (m === null) return;
    intercepted.add(m.id);
    events.push({ type: 'MissileIntercepted', missile: m.id, by: 'player', x: m.x, y: m.y });
  });
  for (const h of hostiles(s)) {
    const pd = content.enemies.get(h.def)!.defence.pointDefence;
    if (pd === null || isDisabled(h, s.tick) || (s.tick + 3) % pd.everyTicks !== 0) continue;
    const m = nearestIncoming(h.id, h.x, h.y, pd.range);
    if (m === null) continue;
    intercepted.add(m.id);
    events.push({ type: 'MissileIntercepted', missile: m.id, by: h.id, x: m.x, y: m.y });
  }
  let side: PlayerSide = { combat: s.combat, systems: s.systems };
  const flying: MissileState[] = [];
  for (const m of s.systems.missiles) {
    if (intercepted.has(m.id) || s.tick >= m.expiresTick) continue;
    const enemy = m.target === 'player' ? null : hostileById(s, m.target);
    if (m.target !== 'player' && enemy === null) continue;
    const tx = enemy?.x ?? s.ship.x;
    const ty = enemy?.y ?? s.ship.y;
    const radius = enemy === null ? shipRadius : content.enemies.get(enemy.def)!.collisionRadius;
    const d = Math.hypot(tx - m.x, ty - m.y);
    const step = m.speed / SIM_HZ;
    if (d > step + radius) {
      flying.push({ ...m, x: m.x + ((tx - m.x) / d) * step, y: m.y + ((ty - m.y) / d) * step, heading: Math.atan2(tx - m.x, -(ty - m.y)) + 0 });
      continue;
    }
    if (enemy === null) {
      const before = side.combat;
      side = hitPlayer(content, s, side, m, m.damage, stats, events, { x: m.x, y: m.y });
      // A spore burst sticks: it burns on and fouls the scanner (a phase screen lets it pass through).
      if (m.spores !== null && !evading(s)) side = { ...side, systems: sporeHit(side.systems, s.tick, m.spores, events) };
      events.push({ type: 'MissileHit', missile: m.id, target: 'player', shield: before.shield - side.combat.shield, hull: before.hull - side.combat.hull, x: tx, y: ty });
      continue;
    }
    const def = content.enemies.get(enemy.def)!;
    const tally: Tally = { shield: 0, hull: 0, deflected: 0, type: m.type };
    const r = strikeHostile(content, def, { ...enemy, lastHitTick: s.tick, provokedTick: s.tick }, m.damage, m, s.tick, isDisabled(enemy, s.tick), tally, events, { x: m.x, y: m.y }, coreGuarded(def, s, enemy), s);
    events.push({ type: 'MissileHit', missile: m.id, target: enemy.id, shield: tally.shield, hull: tally.hull, x: tx, y: ty });
    events.push({ type: 'HostileHit', enemy: enemy.id, shield: tally.shield, hull: tally.hull, deflected: tally.deflected, damageType: m.type });
    struck.add(enemy.id);
    s = s.encounter.enemy?.id === enemy.id ? { ...s, encounter: { ...s.encounter, enemy: r.enemy } } : { ...s, encounter: { ...s.encounter, wing: s.encounter.wing.map((w) => (w.id === enemy.id ? r.enemy : w)) } };
    if (r.ceaseFire && s.target === enemy.id) side = { ...side, combat: { ...side.combat, firing: false } };
  }
  return { state: { ...s, combat: side.combat, systems: { ...side.systems, missiles: flying } }, struck };
}

/**
 * Gun shots in flight, one tick (M7-COMBAT-PROJECTILES, src/domain/shots.ts), after missiles and before spells and guns:
 * each shot reaching its target's distance this tick lands or passes by. A hit lands through the same rules as ever
 * (shells, walls, plates, guarded cores, shields, armour, the disable meter; on you the phase screen, the jaws, cover,
 * wards and shields), with a ShotLanded just before its HostileHit or ShipHit: one HostileHit a tick per hostile,
 * summed, `guns` by the gun that fired each. A miss pushes its ShotMissed as it goes by. A hit whose target is gone
 * (destroyed, left, docked) flies on with no event. Once a shot knocks a hostile dark, your other shots at it fly on
 * past (a prize is not shot to pieces, as the guns stopping did before), unless it is a construct (down for good).
 * Shots flying on are gone at their gun's reach. Returns the hostiles struck, for kills and boss phases this tick.
 */
function stepShots(content: Content, state: GameState, stats: ShipStats, events: GameEvent[]): { state: GameState; struck: Set<string> } {
  const struck = new Set<string>();
  if (state.systems.shots.length === 0) return { state, struck };
  const tick = state.tick;
  let s = state;
  let side: PlayerSide = { combat: s.combat, systems: s.systems };
  const kept: ShotState[] = [];
  const hits = new Map<string, { tally: Tally; byGun: number[] }>();
  const spared = new Set<string>();
  for (const shot of state.systems.shots) {
    if (shot.passed || tick < shot.arriveTick) {
      if (tick < shot.endTick) kept.push(shot);
      continue;
    }
    const passing = (): void => {
      if (tick < shot.endTick) kept.push({ ...shot, passed: true });
    };
    if (shot.target === 'player') {
      const here = s.dockedAt === null;
      if (!shot.hit) {
        if (here && shot.pass !== null) events.push({ type: 'ShotMissed', shooter: shot.from, target: 'player', gun: shot.gun, tick: shot.firedTick, pass: shot.pass });
        passing();
      } else if (!here) kept.push(flyOn(shot));
      else {
        events.push({ type: 'ShotLanded', shooter: shot.from, target: 'player', gun: shot.gun, tick: shot.firedTick });
        side = hitPlayer(content, s, side, shot, shot.damage, stats, events, { x: shot.x, y: shot.y });
      }
      continue;
    }
    const enemy = hostileById(s, shot.target);
    if (!shot.hit) {
      if (enemy !== null && shot.pass !== null) events.push({ type: 'ShotMissed', shooter: shot.from, target: shot.target, gun: shot.gun, tick: shot.firedTick, pass: shot.pass });
      passing();
      continue;
    }
    if (enemy === null || enemy.hull <= 0 || spared.has(enemy.id)) {
      kept.push(flyOn(shot));
      continue;
    }
    const def = content.enemies.get(enemy.def)!;
    const hit = hits.get(enemy.id) ?? { tally: { shield: 0, hull: 0, deflected: 0, type: shot.type }, byGun: stats.weapons.map(() => 0) };
    hits.set(enemy.id, hit);
    events.push({ type: 'ShotLanded', shooter: shot.from, target: enemy.id, gun: shot.gun, tick: shot.firedTick });
    const dealt = hit.tally.shield + hit.tally.hull;
    const r = strikeHostile(content, def, { ...enemy, lastHitTick: tick, provokedTick: tick }, shot.damage, shot, tick, isDisabled(enemy, tick), hit.tally, events, { x: shot.x, y: shot.y }, coreGuarded(def, s, enemy), s);
    if (shot.from === 'player' && shot.gun >= 0 && shot.gun < hit.byGun.length) hit.byGun[shot.gun] = hit.byGun[shot.gun]! + hit.tally.shield + hit.tally.hull - dealt;
    struck.add(enemy.id);
    s = s.encounter.enemy?.id === enemy.id ? { ...s, encounter: { ...s.encounter, enemy: r.enemy } } : { ...s, encounter: { ...s.encounter, wing: s.encounter.wing.map((w) => (w.id === enemy.id ? r.enemy : w)) } };
    // Knocked dark: the guns stop on it (a construct is down for good, so they need not), and your other shots fly past.
    if (r.ceaseFire && !def.construct) {
      spared.add(enemy.id);
      if (s.target === enemy.id) side = { ...side, combat: { ...side.combat, firing: false } };
    }
  }
  for (const [id, hit] of hits) {
    const t = hit.tally;
    if (t.shield + t.hull + t.deflected > 0) events.push({ type: 'HostileHit', enemy: id, shield: t.shield, hull: t.hull, deflected: t.deflected, damageType: t.type, guns: hit.byGun });
  }
  const shots = spared.size === 0 ? kept : kept.map((x) => (x.hit && x.from === 'player' && spared.has(x.target) ? flyOn(x) : x));
  return { state: { ...s, combat: side.combat, systems: { ...side.systems, shots } }, struck };
}

/**
 * A released volley fires (M7-COMBAT-STYLES, src/domain/volley.ts): each of the pilot's own guns on its sides that can
 * bear on the aim point puts one round toward it, worth the volley's ticks of its steady fire, scaled by heat output and
 * rolled once for a hit with its own accuracy. The hostile on the point (or first on the line to it) is fired on,
 * inside each gun's reach; into open space, or past a gun's reach, a round flies on to its reach. Since
 * M7-COMBAT-PROJECTILES the rounds fly (src/domain/shots.ts) and land in `stepShots` when they arrive. The sides then
 * refill, the turrets follow the shot, and nothing fires while the guns are down. Its struck set is empty now (kept for
 * the step's shape): hits land as they arrive.
 */
function stepVolley(content: Content, state: GameState, stats: ShipStats, events: GameEvent[]): { state: GameState; struck: Set<string> } {
  const struck = new Set<string>();
  const v = state.systems.volley.pending;
  if (v === null) return { state, struck };
  const tick = state.tick;
  let systems: ShipSystemsState = { ...state.systems, volley: { ...state.systems.volley, pending: null } };
  let s: GameState = { ...state, systems };
  if (s.dockedAt !== null || s.dialogue !== null || !gunsLive(s)) return { state: s, struck };
  const rules = content.combat;
  const aimed = aimedHostile(content, s, v);
  const ship = s.ship;
  const bearing = relativeBearing(ship.heading, ship.x, ship.y, v.x, v.y);
  const guns = volleyGuns(content, s, stats, v.sides).filter((g) => arcsContain(g.arcs, bearing));
  const fired = guns.map((g) => stats.weapons.indexOf(g));
  systems = { ...systems, volley: withRefill(systems.volley, v.sides, tick + CHARGE.refillTicks) };
  // A light shot heats its guns as the steady fire it is worth would (M7-MAIN-GUNS balance): a tap barely charges, so
  // without this a row of taps fired nearly cool and outran held fire on a hot fit.
  if (v.kind === 'light') systems = addHeat(systems, guns.reduce((n, g) => n + heatPerTick(g.def.heatPerSecond), 0) * v.worthTicks, tick);
  s = { ...s, systems };
  events.push({ type: 'VolleyFired', kind: v.kind, strengthPermille: v.strengthPermille, guns: fired, target: aimed?.id ?? null, x: v.x, y: v.y });
  // Rounds with nothing in reach fly on into open space toward the aim point.
  const open = (rounds: readonly FittedWeapon[]): ShotOut[] => rounds.filter((g) => g.def.missile === null).map((g) => openShot(content, s, g, stats.weapons.indexOf(g), v.x, v.y, tick));
  if (aimed === null || guns.length === 0) return { state: { ...s, systems: addShots(s.systems, open(guns)) }, struck };
  const def = content.enemies.get(aimed.def)!;
  const distance = Math.hypot(aimed.x - ship.x, aimed.y - ship.y);
  const inReach = guns.filter((g) => distance <= g.reach + def.collisionRadius);
  s = { ...s, systems: addShots(s.systems, open(guns.filter((g) => !inReach.includes(g)))) };
  if (inReach.length === 0) return { state: s, struck };
  // The first shot at a patrol that was not engaging is an attack on its faction.
  if (def.patrol !== null && !engages(def, aimed, s)) {
    events.push({ type: 'PatrolProvoked', enemy: aimed.id, faction: def.faction });
    s = changeReputation(s, def.faction, def.patrol.provokedReputation, events);
  }
  // Its motion as it flies (M7-AI-FLIGHT keeps each hostile's velocity; the volley fires before it moves this tick):
  // the rounds are led by it and judged against it, as steady fire is (M7-COMBAT-PROJECTILES).
  const drifting = isDisabled(aimed, tick);
  const target = { x: aimed.x, y: aimed.y, vx: drifting ? 0 : aimed.vx, vy: drifting ? 0 : aimed.vy, radius: def.collisionRadius };
  const output = heatOutputPermille(rules, s.systems);
  const e: EnemyState = { ...aimed, lastHitTick: tick, provokedTick: tick };
  // Each round rolled as it is fired and put into the air (M7-COMBAT-PROJECTILES): it lands in `stepShots` when it arrives.
  const rounds: ShotOut[] = [];
  for (const g of inReach) {
    const index = stats.weapons.indexOf(g);
    const seed = gunSeed(s.rng, 'player', `${g.slot}.volley`);
    const miss = shotRoll(seed, tick) >= shotChance(rules, g.def, ship, target) ? missPass(seed, tick) : null;
    const origin = playerLaunchPoint(content, s, g.slot);
    const speed = shotSpeedOf(rules, g.def);
    const damage = miss === null ? fallenOff(rules, g.def, hitDamage(Math.floor((volleyRound(g.def.dps, v.worthTicks) * output) / 1000), g.def.accuracyPermille, rules.accuracy.playerReferencePermille), distance) : 0;
    rounds.push(aimShot({ from: 'player', target: aimed.id, gun: index, weapon: g.module, origin, at: target, speed, reach: g.reach, tick, miss, damage, profile: g.def }));
  }
  s = { ...s, systems: addShots(s.systems, rounds) };
  s = s.encounter.enemy?.id === e.id ? { ...s, encounter: { ...s.encounter, enemy: e } } : { ...s, encounter: { ...s.encounter, wing: s.encounter.wing.map((w) => (w.id === e.id ? e : w)) } };
  // Your own shot at it: the turrets follow it (M7-COMBAT-HANDSON), and with nothing selected it becomes the target.
  s = autoTarget({ ...s, systems: notePilotFire(s.systems, e.id, tick) }, e.id, events);
  return { state: s, struck };
}

/**
 * A charge held (M7-COMBAT-STYLES, Charge and release): heat climbs at the charging guns' rate (`chargeHeatPerTick`),
 * the ship cooling as it does in use; held past the bright band
 * the guns lock out (the heat lockout: heat to the top, `Overheated`) and the charge is lost; the guns going down, a
 * dock or a conversation drops it. Runs before the end-of-tick heat step.
 */
function stepCharge(content: Content, state: GameState, stats: ShipStats, events: GameEvent[]): GameState {
  const volley = state.systems.volley;
  const held = chargeHeld(volley, state.tick);
  if (held === null) return state;
  const idle: VolleyState = { ...volley, chargeTick: null, charging: [] };
  if (state.dockedAt !== null || state.dialogue !== null || !gunsLive(state)) {
    events.push({ type: 'ChargeLost', reason: 'dropped' });
    return { ...state, systems: { ...state.systems, volley: idle } };
  }
  if (held > CHARGE.bandTo) {
    events.push({ type: 'ChargeLost', reason: 'overheld' }, { type: 'Overheated' });
    return { ...state, systems: { ...state.systems, heat: content.combat.heat.max * 1000, heatedTick: state.tick, overheatedTick: state.tick, volley: idle } };
  }
  // Heat climbs as the guns' own fire heats them (times `CHARGE.heatPermille`), and the ship cools as it does in use.
  const heat = chargeHeatPerTick(volleyGuns(content, state, stats, volley.charging));
  return heat > 0 ? { ...state, systems: addHeat(state.systems, heat, state.tick) } : state;
}

/**
 * The shield-wall generator comes back on line when its time is up: the wall stands again (hits feed the meter),
 * but the shield itself starts from where it is and recharges as usual. No recharge while the generator is down.
 */
function generatorTick(def: EnemyDef, enemy: EnemyState, tick: number, events: GameEvent[]): EnemyState {
  if (enemy.generatorDownUntilTick > 0 && tick >= enemy.generatorDownUntilTick) {
    events.push(bossPhase(def, enemy)?.plates != null ? { type: 'PlatesRegrown', enemy: enemy.id, band: '' } : { type: 'GeneratorRestored', enemy: enemy.id });
    return { ...enemy, generatorDownUntilTick: 0, generator: 0 };
  }
  return enemy;
}

/** The hull the tester's "can't die" holds a breaking ship at: 1 point, in milli-points. */
export const KEPT_HULL = 1000;

/**
 * One combat tick. Runs after the player's ship has moved. Pure.
 * Docked or talking: the encounter ends or pauses as appropriate.
 * `keepHull`: the combat tester's "can't die" (src/domain/tester.ts; never set by the game or carried by a save): a
 * hull that would break holds at 1 point instead, with no tow.
 */
export function stepCombat(content: Content, state: GameState, events: GameEvent[], aim: AimInput | null = null, keepHull = false): GameState {
  const sector = content.sectors.get(state.sectorId)!;
  const eventsFrom = events.length;
  const stats = shipStats(content, state);
  // Missiles first: this tick's hits are in before guns, kills and phase changes are judged.
  const missiled = stepMissiles(content, state, stats, events);
  // Gun shots arriving (M7-COMBAT-PROJECTILES, src/domain/shots.ts): after missiles, before spells and guns.
  const shot = stepShots(content, missiled.state, stats, events);
  // Spells resolving (M7-SIGILS-01, src/domain/sigils.ts): after missiles, before guns, through the same damage rules.
  const spelled = stepSpells(content, shot.state, spellStrike(content), events);
  // A released volley (M7-COMBAT-STYLES, src/domain/volley.ts): after spells, before guns, as a missile's hit is.
  const volleyed = stepVolley(content, spelled.state, stats, events);
  const flown = { state: volleyed.state, struck: new Set([...missiled.struck, ...shot.struck, ...spelled.struck, ...volleyed.struck]) };
  // Spores burning on the hull (src/domain/fauna.ts), before shields recharge.
  let s = stepSpores(content, flown.state, stats, events);
  // Manual aim (src/domain/aim.ts): the hostile under the reticle as the tick starts (where the pilot saw it), and the
  // heat of every gun firing this tick, at a hostile or into open space. Null aim: Auto, exactly as before.
  const aimedId = aim === null ? null : (aimedHostile(content, s, aim)?.id ?? null);
  // Hands-on (M7-COMBAT-HANDSON): a gun group held on a hostile is the pilot opening fire on it, so the turrets follow
  // (src/domain/aim.ts `turretsFollow`), even on a ship whose only guns are turrets.
  if (aim !== null && aimedId !== null && aim.held.some((g) => g !== 'missiles') && s.dockedAt === null && s.dialogue === null && gunsLive(s)) s = autoTarget({ ...s, systems: notePilotFire(s.systems, aimedId, s.tick) }, aimedId, events);
  // Only the Manual guns here (M7-COMBAT-FIREMODES): an Auto gun heats as the auto-aim's guns do, when it fires on its hostile.
  const manualHeat = aim === null ? 0 : manualGuns(content, s, stats, aim, gunsLive(s)).filter((g) => g.firing && g.mode === 'manual').reduce((n, g) => n + heatPerTick(g.weapon.def.heatPerSecond), 0);
  // A cast holds the shield's recharge for a moment (its sigil's hold). The Quor chord field (src/domain/chord.ts): in a
  // node the Arcshell recharges three times as fast, under fire too; a lone ring passing over the ship holds it.
  const touch = chordTouch(content, s);
  const noRecharge = subsystemDown(s.systems.subsystems, 'shields', s.tick) || s.tick < s.systems.sigils.holdUntilTick || touch === 'ring';
  const tuned = touch === 'node' ? nodeRecharge(stats.shieldRechargePermille) : { ratePermille: stats.shieldRechargePermille, delayTicks: stats.shieldDelayTicks };
  let combat: CombatState = noRecharge ? s.combat : { ...s.combat, shield: recharge(s.combat.shield, stats.shieldMax, s.combat.lastHitTick, s.tick, tuned.ratePermille, tuned.delayTicks) };
  // Manual guns firing at nothing (open space, or a hostile past their reach): their rounds fly on to their reach.
  let systems = aim === null || s.dockedAt !== null ? s.systems : addShots(s.systems, manualGuns(content, s, stats, aim, gunsLive(s)).filter((g) => g.firing && g.mode === 'manual' && g.target === null && g.weapon.def.missile === null && shotOn(g.weapon.def, s.tick, g.index * GUN_STAGGER)).map((g) => openShot(content, s, g.weapon, g.index, aim.x, aim.y, s.tick)));
  let encounter = s.encounter;
  const threat = sector.threat;

  // Spawning: only once onboarding is over, out in open space, away from the station's guns.
  const tutorialDone = s.tutorial.step >= content.tutorialSteps.length - 1;
  const canEngage = encounter.enemy === null && s.dockedAt === null && tutorialDone;
  // A scripted encounter takes a free slot first; inside its radius, and while a set piece runs here, ordinary raids hold off.
  const armed = canEngage ? encounterHere(s) : null;
  if (armed !== null && !scriptedSafe(sector, s.ship.x, s.ship.y)) {
    const enemy = scriptedEnemy(content, s, armed);
    encounter = { ...encounter, enemy, nextEnemy: encounter.nextEnemy + 1 };
    events.push({ type: 'EnemySpawned', enemy: enemy.id, def: enemy.def }, { type: 'EncounterEngaged', encounter: armed.id, enemy: enemy.id, phase: enemy.phase });
    s = takeSelection({ ...s, encounter }, enemy, events);
    // A fight resumed in an escorted phase brings its escorts back out.
    const def = content.enemies.get(enemy.def)!;
    s = launchEscorts(content, s, def, enemy, bossPhase(def, enemy), events);
    // Its standing limbs and the beacons in its arena come with it (src/domain/parts.ts).
    s = launchParts(content, s, def, enemy, events);
    encounter = s.encounter;
  } else if (armed === null && canEngage && threat && encounter.nextSpawnTick !== null && s.tick >= encounter.nextSpawnTick && !inSafeZone(sector, s.ship.x, s.ship.y) && !scenarioActiveHere(content, s)) {
    // Pirate types take turns, so the first is always the gentlest of the list.
    const def = content.enemies.get(threat.enemies[(encounter.nextEnemy - 1) % threat.enemies.length]!)!;
    const enemy = spawnEnemy(sector, s, def);
    encounter = { ...encounter, enemy, nextEnemy: encounter.nextEnemy + 1, nextSpawnTick: null };
    events.push({ type: 'EnemySpawned', enemy: enemy.id, def: def.id });
    // A patrol that only means to check your papers is not put under your guns.
    if (engages(def, enemy, s)) s = takeSelection(s, enemy, events);
  }

  let enemy = encounter.enemy;
  if (enemy !== null) {
    const def = content.enemies.get(enemy.def)!;
    const post = enemy.encounter === null ? null : (encounter.scripted.find((e) => e.id === enemy!.encounter) ?? null);
    const dx = s.ship.x - enemy.x;
    const dy = s.ship.y - enemy.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const disabled = isDisabled(enemy, s.tick);
    // Beacons still standing in its arena make it more dangerous (src/domain/parts.ts).
    const agitation = agitationPermille(content, s, def, enemy);
    const phaseWeapon = enemyWeapon(def, enemy);
    // An elective's tier makes its own hostiles hit harder (M8-ENDGAME E1b, src/domain/electives.ts).
    const weaponNow = electiveWeapon(content, s, enemy, agitation === 1000 ? phaseWeapon : { ...phaseWeapon, dps: Math.max(1, Math.round((phaseWeapon.dps * agitation) / 1000)) });
    const speedNow = hostileSpeed(content, def, enemy, s.tick);
    const rhythm = enemyRhythm(def, enemy);
    const phaseNow = bossPhase(def, enemy);
    const safe = post !== null ? scriptedSafe(sector, s.ship.x, s.ship.y) : inSafeZone(sector, s.ship.x, s.ship.y);
    // A scripted enemy will not be dragged across the sector: past its leash it returns to its post.
    const leashed = post !== null && Math.hypot(s.ship.x - post.x, s.ship.y - post.y) > post.radius + LEASH_MARGIN;
    let mode = enemy.mode;
    const low = def.fleeBelowPercent > 0 && enemy.hull * 100 < def.hull * 1000 * def.fleeBelowPercent;
    const fights = engages(def, enemy, s);
    if (disabled) {
      // Engines and guns dark: it drifts in place and cannot fire, recharge or run.
    } else if (mode !== 'flee' && (s.dockedAt !== null || safe || leashed)) mode = 'flee';
    else if (mode !== 'flee' && low) mode = 'flee';
    // Back to the fight once nothing keeps it away (M7-COMBAT-FIXES): a ship that broke off for where you were (docked, in
    // the safe zone, past a scripted post's leash) returns when that clears. Derived, not saved: low hull never mends, so
    // one that ran for low hull keeps running. A patrol keeps its own rule: it comes back only once you have fired on it
    // (one that hailed and moved on stays gone). Before this, only patrols could return, so a scripted boss brought back
    // inside its leash stayed in flee and never fired again.
    else if (mode === 'flee' && fights && (def.patrol === null || provoked(enemy)) && !low && s.dockedAt === null && !safe && !leashed) mode = 'approach';
    // A patrol that is not after you closes to hailing range, says its piece and moves on (masterplan: checkpoints).
    if (!disabled && !fights && mode === 'attack') mode = 'flee';
    if (!disabled && !fights && mode === 'approach' && dist <= weaponNow.range * 0.85) {
      mode = 'flee';
      events.push({ type: 'PatrolHailed', enemy: enemy.id, def: def.id, warning: hailOf(def, s)?.warning === true });
    }
    if (!disabled && mode === 'approach' && dist <= weaponNow.range * 0.85) mode = 'attack';
    if (!disabled && mode === 'attack' && dist > weaponNow.range * 1.4) mode = 'approach';

    let vx: number;
    let vy: number;
    let cycle = enemy.cycle;
    let lockHeading = false;
    const ram = phaseNow?.ram ?? null;
    // A hostile flying a hull flies like a player, by heading, thrust and momentum (M7-AI-FLIGHT, src/domain/hostile-flight.ts).
    const piloted = fliesLikeAShip(content, def);
    if (piloted) {
      vx = 0;
      vy = 0;
      cycle = disabled || mode === 'flee' ? cycle : mode === 'approach' || isRegrouping(enemy, s.tick) ? 0 : (cycle + 1) % rhythm.total;
    } else if (disabled) {
      vx = 0;
      vy = 0;
    } else if (mode === 'approach') {
      vx = ux * speedNow;
      vy = uy * speedNow;
      cycle = 0;
    } else if (mode === 'attack' && ram !== null && !isRegrouping(enemy, s.tick)) {
      // A ram: lines up on you while it charges (the telegraph), then drives straight down that line.
      cycle = (cycle + 1) % rhythm.total;
      if (enemy.cycle < rhythm.charge) {
        vx = 0;
        vy = 0;
        enemy = { ...enemy, heading: Math.atan2(dx, -dy) + 0 };
        lockHeading = true;
      } else if (enemy.cycle < rhythm.charge + rhythm.fire) {
        const speed = (speedNow * ram.speedPercent) / 100;
        vx = Math.sin(enemy.heading) * speed;
        vy = -Math.cos(enemy.heading) * speed;
        lockHeading = true;
      } else {
        // Coming about for the next run: back out to its preferred ring.
        const ideal = weaponNow.range * 0.7;
        const radial = Math.max(-1, Math.min(1, (dist - ideal) / 40));
        vx = (-uy * 0.8 + ux * radial) * speedNow;
        vy = (ux * 0.8 + uy * radial) * speedNow;
      }
    } else if (mode === 'attack') {
      // Circle at about 70% of weapon range: tangent plus a correction toward that ring.
      const ideal = weaponNow.range * 0.7;
      const radial = Math.max(-1, Math.min(1, (dist - ideal) / 40));
      vx = (-uy * 0.8 + ux * radial) * speedNow;
      vy = (ux * 0.8 + uy * radial) * speedNow;
      // A regrouping boss keeps station but holds its rhythm at the start.
      cycle = isRegrouping(enemy, s.tick) ? 0 : (cycle + 1) % rhythm.total;
      // It turns its hull to bring its guns to bear as it circles (src/domain/arcs.ts): a fixed gun's nose on you, a broadside's flank.
      const along = Math.hypot(vx, vy) > 1 ? Math.atan2(vx, -vy) : enemy.heading;
      enemy = { ...enemy, heading: hostileTurn(def, enemy.heading, hostileFacing(content.combat, def, enemy, along, s.ship.x, s.ship.y)) };
      lockHeading = true;
    } else {
      const speed = (speedNow * def.fleeSpeedPercent) / 100;
      vx = -ux * speed;
      vy = -uy * speed;
    }
    if (isRegrouping(enemy, s.tick) && ram !== null) cycle = 0;
    if (piloted) {
      const orders: FlightOrders = { mode: disabled ? 'drift' : mode === 'attack' || mode === 'flee' ? mode : 'approach', tx: s.ship.x, ty: s.ship.y, tvx: s.ship.vx, tvy: s.ship.vy, targetRadius: content.hulls.get(s.hullId)?.collisionRadius ?? 0, top: speedNow, fleeTop: (speedNow * def.fleeSpeedPercent) / 100, range: weaponNow.range, ram, cycle: enemy.cycle, rhythm, regrouping: isRegrouping(enemy, s.tick) };
      enemy = hostileFlightTick(content, sector, s, def, { ...enemy, mode, cycle }, orders, true, subsystemDown(enemy.subsystems, 'engines', s.tick));
      ({ vx, vy } = enemy);
    } else enemy = moveEnemy(sector, s, def, { ...enemy, mode, cycle }, vx, vy, lockHeading);
    enemy = generatorTick(def, enemy, s.tick, events);
    // No recharge while disabled, while a knocked-out generator is down, or while its shield subsystem is out.
    if (!disabled && enemy.generatorDownUntilTick === 0) enemy = hostileRecharge(content, def, enemy, s.tick);
    // Its charge telegraph (src/domain/dodge.ts): the lock, and on the volley's first tick whether you crossed its line.
    if (mode === 'attack') enemy = stepDodge(content, s, def, enemy, rhythm, !disabled && enemy.hull > 0 && s.dockedAt === null && s.dialogue === null && !subsystemDown(enemy.subsystems, 'weapons', s.tick), events);

    // Enemy fire: only in the firing part of its rhythm, in range, with its guns working, and never at a docked ship.
    const range = Math.hypot(s.ship.x - enemy.x, s.ship.y - enemy.y);
    const firing = !disabled && enemy.hull > 0 && !subsystemDown(enemy.subsystems, 'weapons', s.tick) && mode === 'attack' && enemyIntent(enemy, def, s.tick) === 'firing' && s.dockedAt === null && s.dialogue === null;
    if (firing && ram !== null) {
      // Contact during the run: one blow per run, shields first (a phase screen lets it pass through).
      const reach = def.collisionRadius + content.hulls.get(s.hullId)!.collisionRadius + 6;
      const runStart = s.tick - (enemy.cycle - rhythm.charge);
      if (range <= reach && enemy.rammedTick < runStart) {
        enemy = { ...enemy, rammedTick: s.tick };
        if (evading(s)) events.push({ type: 'PhaseEvaded' });
        else {
          // A rock held in the jaws takes a ram from ahead whole (M7-WORLDBREAKER-02, src/domain/cradle.ts).
          const shielded = chipHeld(content, s, systems, { x: enemy.x, y: enemy.y }, electiveBlow(content, s, enemy, Math.floor((ram.damage * agitation) / 1000)), events);
          if (shielded !== null) {
            systems = shielded;
            events.push({ type: 'RamHit', enemy: enemy.id });
          } else {
            const cover = shieldCover(content, s, s.ship.x, s.ship.y);
            const blow = applyBlow(Math.floor((electiveBlow(content, s, enemy, Math.floor((ram.damage * agitation) / 1000)) * (1000 - (cover?.reductionPermille ?? 0))) / 1000), combat, playerDefences(content, stats, systems));
            combat = { ...combat, shield: blow.shield, hull: blow.hull, lastHitTick: s.tick };
            events.push({ type: 'ShipHit', shield: blow.toShield, hull: blow.toHull }, { type: 'RamHit', enemy: enemy.id });
          }
        }
        s = autoTarget(s, enemy.id, events);
      }
    } else if (firing && range <= weaponNow.range && hostileBears(content.combat, def, enemy, s.ship.x, s.ship.y)) {
      // Inside its range (M7-COMBAT-PROJECTILES): it opens fire only there, so a telegraph's "get beyond 150" holds; the
      // shot flies on to its reach, losing damage past its range if you are breaking away when it meets you.
      const before = systems;
      ({ combat, systems } = enemyFireAtPlayer(content, s, { combat, systems }, enemy, weaponNow, events, null, volleyDodged(def, enemy, rhythm, s.tick)));
      // Shooting at a ship with nothing selected makes it the target (M6-COMBAT-03): from its first shot, hit or miss.
      if (putUp(before, systems)) s = autoTarget(s, enemy.id, events);
    }

    // Player fire: every gun in range, auto-aimed at the selected hostile; under manual aim (Aim per gun), the held
    // Manual guns that bear on the reticle when it is on this hostile (or on the line to it), and the Auto guns on their
    // own when it is the auto-aim's hostile (M7-COMBAT-FIREMODES).
    let struck = flown.struck.has(enemy.id);
    if (enemy.hull <= 0) {
      // Already broken by a shot, missile or spell landing this tick: nothing more is fired at it.
    } else if (aim !== null) {
      const now: GameState = { ...s, systems, encounter: { ...encounter, enemy } };
      const picked = perGunOn(content, now, stats, aim, enemy, aimedId);
      const guns = picked.guns;
      if (guns.length > 0) {
        if (def.patrol !== null && !fights) {
          events.push({ type: 'PatrolProvoked', enemy: enemy.id, faction: def.faction });
          s = changeReputation(s, def.faction, def.patrol.provokedReputation, events);
        }
        // Limbs still standing: a hit on the core glances off as ever (strikeHostile); aim at a limb to break it.
        const volley = playerVolley(content, def, enemy, stats, { ...s, systems, encounter: { ...encounter, enemy } }, { vx, vy }, guns);
        enemy = volley.enemy;
        // The Auto guns heat the crystal after their volley, as the auto-aim's guns do; the shots go up (they land in `stepShots`).
        systems = addShots(launch(s, picked.autoHeat > 0 ? addHeat(systems, picked.autoHeat, s.tick) : systems, 'player', enemy.id, s.ship.x, s.ship.y, enemy.x, enemy.y, volley.launches, events), volley.shots);
        // Your own shot at it: the turrets follow it from the next tick (M7-COMBAT-HANDSON).
        if (picked.pilot) systems = notePilotFire(systems, enemy.id, s.tick);
        s = autoTarget(s, enemy.id, events);
      }
    } else if (combat.firing && s.target === enemy.id && stats.weapons.length > 0 && s.dockedAt === null && playerGunsOn(content, s, stats, enemy).length > 0 && !coreGuarded(def, { ...s, encounter }, enemy)) {
      // The first shot at a patrol that was not engaging is an attack on its faction.
      if (def.patrol !== null && !fights) {
        events.push({ type: 'PatrolProvoked', enemy: enemy.id, faction: def.faction });
        s = changeReputation(s, def.faction, def.patrol.provokedReputation, events);
      }
      const volley = playerVolley(content, def, enemy, stats, { ...s, systems }, { vx, vy });
      enemy = volley.enemy;
      systems = addShots(launch(s, addHeat(systems, volley.heat, s.tick), 'player', enemy.id, s.ship.x, s.ship.y, enemy.x, enemy.y, volley.launches, events), volley.shots);
    }

    // Colony turrets in range fire too (src/domain/defence.ts), whether or not the player is.
    const turrets = turretVolley(content, { ...s, encounter: { ...encounter, enemy } }, def, enemy);
    enemy = turrets.enemy;
    struck ||= turrets.struck;
    // Hired escorts fire too (they fly with you, so they are where you are).
    const escorts = escortVolley(content, s, def, enemy, events);
    enemy = escorts.enemy;
    struck ||= escorts.struck;
    // A boss that falls to its next threshold regroups into the next phase (a checkpoint), escorts and all.
    if (struck && enemy.hull > 0 && nextPhaseDue(def, enemy)) {
      const advanced = advancePhase({ ...s, encounter }, def, enemy, events);
      s = advanced.state;
      encounter = s.encounter;
      // The regroup is a checkpoint: knocked-out subsystems come back with the shields.
      enemy = { ...advanced.enemy, generator: 0, generatorDownUntilTick: 0, ...ENEMY_SYSTEMS };
      s = launchEscorts(content, { ...s, combat, systems, encounter: { ...encounter, enemy } }, def, enemy, bossPhase(def, enemy), events);
      encounter = s.encounter;
    }

    const clearTarget = (id: string): void => {
      if (s.target === id) {
        s = { ...s, target: null };
        events.push({ type: 'TargetChanged', target: null });
      }
    };
    if (enemy.hull <= 0) {
      s = { ...s, credits: s.credits + def.bounty, flags: { ...s.flags, 'did.first-pirate': true } };
      events.push({ type: 'EnemyDestroyed', enemy: enemy.id, bounty: def.bounty });
      s = changeReputation(s, def.faction, killReputation(def), events);
      if (enemy.encounter !== null) {
        s = resolveEncounter({ ...s, encounter }, enemy.encounter, 'destroyed', events);
        encounter = s.encounter;
      }
      // What it leaves (the Glassmother's chitin): hold first, the rest at reference.
      if (Object.keys(def.spoils).length > 0) s = takeSpoils(content, { ...s, combat, encounter }, enemy.id, def.spoils, events);
      encounter = { ...encounter, enemy: null, defeated: encounter.defeated + 1, nextSpawnTick: nextRaidTick(content, s, sector) };
      combat = { ...combat, firing: false };
      clearTarget(enemy.id);
    } else if (!disabled && mode === 'flee' && range > LEAVE_DISTANCE) {
      events.push({ type: 'EnemyLeft', enemy: enemy.id, reason: def.fleeBelowPercent > 0 && enemy.hull * 100 < def.hull * 1000 * def.fleeBelowPercent ? 'fled' : 'broke-off' });
      withdrawn(enemy, events);
      // A scripted ship returns to its post; ordinary raids resume their schedule (a scripted one does not reset it).
      encounter = { ...encounter, enemy: null, nextSpawnTick: enemy.encounter === null ? nextRaidTick(content, s, sector) : encounter.nextSpawnTick };
      combat = { ...combat, firing: false };
      clearTarget(enemy.id);
    } else {
      encounter = { ...encounter, enemy };
    }
  }

  // Manual aim: every firing gun heats the crystal, on a hostile or not (the auto-aim heats only guns on the target).
  if (manualHeat > 0) systems = addHeat(systems, manualHeat, s.tick);
  s = { ...s, combat, systems, encounter };
  if (s.encounter.wing.length > 0) s = stepWing(content, sector, stats, s, events, aim, aimedId);
  s = scoopShed(content, s, events, eventsFrom);
  if (s.combat.hull <= 0) s = keepHull ? { ...s, combat: { ...s.combat, hull: KEPT_HULL } } : disableShip(content, sector, s, events);
  s = stepCharge(content, s, stats, events);
  return stepHeat(content, s, stats, events);
}

/**
 * The wing: escorts, convoy raiders, zone attackers and interceptors, one after another in launch order. Each
 * flies the ordinary raider rhythm at whatever it aims at (src/domain/scenarios.ts `chooseAim`), takes the
 * player's guns when selected and the colony's turrets in range, and leaves when beaten, when its flagship is
 * gone, or when it has broken off far enough.
 */
function stepWing(content: Content, sector: SectorDef, stats: ShipStats, state: GameState, events: GameEvent[], pilotAim: AimInput | null = null, aimedId: string | null = null): GameState {
  let s = state;
  for (const original of state.encounter.wing) {
    let enemy = s.encounter.wing.find((e) => e.id === original.id);
    if (!enemy) continue;
    const def = content.enemies.get(enemy.def)!;
    // Escorts serve their flagship, and a boss's limbs and beacons belong to it: with it gone (beaten, taken, calmed, withdrawn), they leave.
    const part = partOf(enemy.group);
    const flagship = enemy.group?.startsWith('escort:') ? enemy.group.slice('escort:'.length) : part?.boss ?? null;
    if (flagship !== null && s.encounter.enemy?.id !== flagship) {
      s = withdrawGroup(s, enemy.group!, events);
      continue;
    }
    const nestId = nestOfGroup(enemy.group);
    const nest = nestId === null ? undefined : content.fauna.nests.get(nestId);
    // A Falserock (src/domain/falserocks.ts) lives at its rock or gravel bed: wildlife round that home.
    const rockHome = nest ? null : falserockHome(content, s, enemy);
    const sentry = sentryOf(enemy.group);
    const anchored = part !== null || sentry !== null;
    const aim = anchored || nest || rockHome ? null : chooseAim(content, s, enemy);
    const point = aim === null ? null : aimPoint(content, s, aim);
    const tx = point?.x ?? s.ship.x;
    const ty = point?.y ?? s.ship.y;
    const dx = tx - enemy.x;
    const dy = ty - enemy.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const disabled = isDisabled(enemy, s.tick);
    const weapon = electiveWeapon(content, s, enemy, def.weapon);
    const rhythm = enemyRhythm(undefined, enemy);
    const speed = hostileSpeed(content, def, enemy, s.tick);
    // Going for you, it will not follow into a station's guns; going for a freighter or a structure, it does not care where you are.
    const safe = point === null && (s.dockedAt !== null || scriptedSafe(sector, s.ship.x, s.ship.y));
    const low = def.fleeBelowPercent > 0 && enemy.hull * 100 < def.hull * 1000 * def.fleeBelowPercent;
    let mode = enemy.mode;
    let vx = 0;
    let vy = 0;
    let cycle = enemy.cycle;
    let lockHeading = false;
    let flew = false;
    if (part !== null) {
      // A limb rides on its body; a beacon holds its place. Neither moves nor fires on its own.
      const at = partPlace(content, s, enemy);
      if (at !== null) enemy = { ...enemy, x: at.x, y: at.y, heading: at.heading };
      mode = 'idle';
    } else if (sentry !== null) {
      // A vault sentry holds its slot and turns its guns on a ship in range.
      const inRange = !disabled && s.dockedAt === null && dist <= weapon.range;
      mode = inRange ? 'attack' : 'idle';
      cycle = inRange ? (cycle + 1) % rhythm.total : 0;
      if (!disabled) enemy = { ...enemy, heading: Math.atan2(dx, -dy) + 0 };
    } else if (nest) {
      // Wildlife (src/domain/fauna.ts): roused, calming, going home or resting at its nest.
      if (enemy.generatorDownUntilTick > 0 && s.tick >= enemy.generatorDownUntilTick) {
        enemy = { ...enemy, generatorDownUntilTick: 0, generator: 0 };
        events.push({ type: 'ShellClosed', enemy: enemy.id });
      }
      if (!disabled) {
        const move = wildMove(s, def, enemy, nest, events);
        mode = move.mode;
        vx = move.vx;
        vy = move.vy;
        cycle = move.cycle;
        if (move.heading !== null) {
          enemy = { ...enemy, heading: move.heading };
          lockHeading = true;
        }
      }
    } else if (rockHome) {
      if (!disabled) {
        const move = falserockMove(content, s, def, enemy, rockHome, events);
        mode = move.mode;
        vx = move.vx;
        vy = move.vy;
        cycle = move.cycle;
        if (move.heading !== null) {
          enemy = { ...enemy, heading: move.heading };
          lockHeading = true;
        }
      }
    } else {
      if (!disabled) {
        if (mode !== 'flee' && (safe || low)) mode = 'flee';
        else if (mode === 'flee' && !safe && !low) mode = 'approach';
        if (mode === 'approach' && dist <= weapon.range * 0.85) mode = 'attack';
        if (mode === 'attack' && dist > weapon.range * 1.4) mode = 'approach';
      }
      if (fliesLikeAShip(content, def)) {
        // Flown like a player (M7-AI-FLIGHT, src/domain/hostile-flight.ts): it flies at what it aims at, or away from you.
        cycle = disabled || mode === 'flee' ? cycle : mode === 'approach' ? 0 : (cycle + 1) % rhythm.total;
        const fleeing = !disabled && mode === 'flee';
        const orders: FlightOrders = { mode: disabled ? 'drift' : mode === 'attack' || mode === 'flee' ? mode : 'approach', tx: fleeing ? s.ship.x : tx, ty: fleeing ? s.ship.y : ty, tvx: point === null ? s.ship.vx : 0, tvy: point === null ? s.ship.vy : 0, targetRadius: point?.radius ?? content.hulls.get(s.hullId)?.collisionRadius ?? 0, top: speed, fleeTop: (speed * def.fleeSpeedPercent) / 100, range: weapon.range, ram: null, cycle: enemy.cycle, rhythm, regrouping: false };
        enemy = hostileFlightTick(content, sector, s, def, { ...enemy, mode, cycle, aim }, orders, aim === null, subsystemDown(enemy.subsystems, 'engines', s.tick));
        ({ vx, vy } = enemy);
        flew = true;
      } else if (disabled) {
        // Dark: it drifts.
      } else if (mode === 'approach') {
        vx = ux * speed;
        vy = uy * speed;
        cycle = 0;
      } else if (mode === 'attack') {
        const ideal = weapon.range * 0.7;
        const radial = Math.max(-1, Math.min(1, (dist - ideal) / 40));
        vx = (-uy * 0.8 + ux * radial) * speed;
        vy = (ux * 0.8 + uy * radial) * speed;
        cycle = (cycle + 1) % rhythm.total;
        // Guns to bear on what it is after (src/domain/arcs.ts).
        const along = Math.hypot(vx, vy) > 1 ? Math.atan2(vx, -vy) : enemy.heading;
        enemy = { ...enemy, heading: hostileTurn(def, enemy.heading, hostileFacing(content.combat, def, enemy, along, tx, ty)) };
        lockHeading = true;
      } else {
        const away = Math.hypot(s.ship.x - enemy.x, s.ship.y - enemy.y) || 1;
        const flee = (speed * def.fleeSpeedPercent) / 100;
        vx = (-(s.ship.x - enemy.x) / away) * flee;
        vy = (-(s.ship.y - enemy.y) / away) * flee;
      }
    }
    enemy = anchored || flew ? { ...enemy, mode, cycle, aim } : moveEnemy(sector, s, def, { ...enemy, mode, cycle, aim }, vx, vy, lockHeading);
    if (!disabled) enemy = hostileRecharge(content, def, enemy, s.tick);
    // Going for you: its charge telegraph can be dodged (src/domain/dodge.ts).
    if (aim === null && mode === 'attack') enemy = stepDodge(content, s, def, enemy, rhythm, !disabled && enemy.hull > 0 && s.dockedAt === null && s.dialogue === null && !subsystemDown(enemy.subsystems, 'weapons', s.tick), events);

    // Its fire: at the player, or at its freighter or structure (guns working, not already wrecked by a missile).
    const toAim = Math.hypot(tx - enemy.x, ty - enemy.y);
    if (!disabled && enemy.hull > 0 && !subsystemDown(enemy.subsystems, 'weapons', s.tick) && mode === 'attack' && enemyIntent(enemy, def, s.tick) === 'firing' && toAim <= weapon.range + (point?.radius ?? 0) && hostileBears(content.combat, def, enemy, tx, ty) && s.dialogue === null) {
      // At you inside its range (M7-COMBAT-PROJECTILES: a shot in flight to its reach, losing damage past its range if you
      // are breaking away); at a freighter or structure within its range, struck at once as before (scenarios.ts `hitAim`).
      if (aim === null) {
        if (s.dockedAt === null) {
          const before = s.systems;
          s = { ...s, ...enemyFireAtPlayer(content, s, { combat: s.combat, systems: s.systems }, enemy, weapon, events, def.wildlife?.spores ?? null, volleyDodged(def, enemy, rhythm, s.tick)) };
          if (putUp(before, s.systems)) s = autoTarget(s, enemy.id, events);
        }
      } else s = hitAim(content, s, aim, weapon, events);
    }

    // The player's guns, when it is the one selected (or the limb guarding a selected core).
    const range = Math.hypot(s.ship.x - enemy.x, s.ship.y - enemy.y);
    if (enemy.hull <= 0) {
      // Already broken by something landing this tick: nothing more is fired at it.
    } else if (pilotAim !== null) {
      // Manual aim: the held Manual guns that bear on the reticle, when it is on this one (a limb, a beacon, an escort),
      // and the Auto guns when it is the auto-aim's hostile (M7-COMBAT-FIREMODES).
      const here = enemy;
      const now: GameState = { ...s, encounter: { ...s.encounter, wing: s.encounter.wing.map((e) => (e.id === here.id ? here : e)) } };
      const picked = perGunOn(content, now, stats, pilotAim, enemy, aimedId);
      const guns = picked.guns;
      if (guns.length > 0) {
        const volley = playerVolley(content, def, enemy, stats, now, { vx, vy }, guns);
        enemy = volley.enemy;
        s = { ...s, systems: addShots(launch(s, picked.autoHeat > 0 ? addHeat(s.systems, picked.autoHeat, s.tick) : s.systems, 'player', enemy.id, s.ship.x, s.ship.y, enemy.x, enemy.y, volley.launches, events), volley.shots) };
        if (picked.pilot) s = { ...s, systems: notePilotFire(s.systems, enemy.id, s.tick) };
        s = autoTarget(s, enemy.id, events);
      }
    } else if (s.combat.firing && aimedAt(s, enemy) && stats.weapons.length > 0 && s.dockedAt === null && playerGunsOn(content, s, stats, enemy).length > 0) {
      const volley = playerVolley(content, def, enemy, stats, s, { vx, vy });
      enemy = volley.enemy;
      s = { ...s, systems: addShots(launch(s, addHeat(s.systems, volley.heat, s.tick), 'player', enemy.id, s.ship.x, s.ship.y, enemy.x, enemy.y, volley.launches, events), volley.shots) };
    }
    enemy = turretVolley(content, s, def, enemy).enemy;
    if (s.target === enemy.id) enemy = escortVolley(content, s, def, enemy, events).enemy;

    const id = enemy.id;
    // Meridian cores do not reboot (masterplan "EMP exposure"): a vault sentry or an arena beacon knocked dark is down for good.
    const empd = def.construct && (sentry !== null || part !== null) && isDisabled(enemy, s.tick) && enemy.hull > 0;
    if (enemy.hull <= 0 || empd) {
      // No bounty on wing ships: escorts come back with their flagship and set-piece raiders with a retried
      // wave, so paying for them could be farmed (masterplan §9: "enemy kills ... do not duplicate when retrying").
      if (enemy.hull <= 0) {
        events.push({ type: 'EnemyDestroyed', enemy: id, bounty: 0 });
        s = changeReputation(s, def.faction, killReputation(def), events);
      } else events.push({ type: 'EnemyLeft', enemy: id, reason: 'broke-off' });
      s = { ...s, encounter: { ...s.encounter, wing: s.encounter.wing.filter((e) => e.id !== id), defeated: s.encounter.defeated + (enemy.hull <= 0 ? 1 : 0) } };
      if (part !== null) s = partDown(content, s, enemy, events);
      if (sentry !== null) s = sentryDown(s, enemy, enemy.hull <= 0 ? 'destroyed' : 'emp', content, events);
      if (nest && enemy.hull <= 0) s = wildKilled(content, s, def, enemy, events);
      if (rockHome && enemy.hull <= 0) s = falserockKilled(content, s, def, enemy, events);
      if (enemy.hull <= 0 && Object.keys(def.spoils).length > 0) s = takeSpoils(content, s, id, def.spoils, events);
      if (s.target === id) {
        s = { ...s, target: null, combat: { ...s.combat, firing: false } };
        events.push({ type: 'TargetChanged', target: null });
      }
    } else if (!disabled && !anchored && !nest && !rockHome && mode === 'flee' && range > LEAVE_DISTANCE) {
      events.push({ type: 'EnemyLeft', enemy: id, reason: low ? 'fled' : 'broke-off' });
      s = { ...s, encounter: { ...s.encounter, wing: s.encounter.wing.filter((e) => e.id !== id) } };
      if (s.target === id) {
        s = { ...s, target: null, combat: { ...s.combat, firing: false } };
        events.push({ type: 'TargetChanged', target: null });
      }
    } else {
      const updated = enemy;
      s = { ...s, encounter: { ...s.encounter, wing: s.encounter.wing.map((e) => (e.id === id ? updated : e)) } };
    }
  }
  return s;
}

/**
 * Emergency recovery (masterplan Part IV §9): never game over. Towed to the
 * station with a damaged hull, up to 10% of raw cargo lost, a capped fee.
 * A scripted enemy withdraws to its post and can be fought again; the wing breaks off.
 */
function disableShip(content: Content, sector: SectorDef, state: GameState, events: GameEvent[]): GameState {
  // Towed to a station in this sector, or else to the first station in the system.
  const { sector: homeSector, station } = homeStation(content, sector);
  const enemy = state.encounter.enemy;
  state = withdrawWing(state, events);
  if (homeSector.id !== state.sectorId) state = enterSector(content, state, homeSector.id, station.x, stationApron(station), 0, events);
  else if (enemy !== null) withdrawn(enemy, events);
  const stats = shipStats(content, state);
  const lost: Record<string, number> = {};
  const cargo: Record<string, number> = {};
  for (const [id, units] of Object.entries(state.cargo)) {
    const raw = content.resources.get(id)?.kind === 'raw';
    const loss = raw ? Math.floor(units / 10) : 0;
    if (loss > 0) lost[id] = loss;
    if (units - loss > 0) cargo[id] = units - loss;
  }
  const fee = Math.min(TOW_FEE_CAP, Math.floor(state.credits / 10));
  events.push({ type: 'ShipDisabled', station: station.id, fee, lost });
  if (state.systems.spores.untilTick > state.tick || state.systems.spores.sensorsUntilTick > state.tick) events.push({ type: 'SporesCleared', reason: 'towed' });
  if (state.mining.active) events.push({ type: 'MiningStopped', reason: 'docked' });
  // A rock in the jaws is lost: the tow takes the ship, not what it held (M7-WORLDBREAKER-02).
  const released = dropOnTow(state.systems, events);
  events.push({ type: 'Docked', station: station.id });
  const towed: GameState = {
    ...state,
    credits: state.credits - fee,
    cargo,
    dockedAt: station.id,
    // A docking sequence under way ends with the tow (M7-STATION-PILOT).
    docking: null,
    target: station.id,
    mining: { active: false, accumulator: 0 },
    ship: { ...state.ship, x: station.x, y: stationApron(station), vx: 0, vy: 0, throttle: 0 },
    combat: { hull: Math.floor(stats.hullMax * 1000 * 0.3), shield: stats.shieldMax * 1000, lastHitTick: state.tick, firing: false },
    // Towed home: cooled, systems repaired, nothing left in flight.
    systems: { ...released, heat: 0, overheatedTick: null, subsystems: { engines: 0, weapons: 0, shields: 0 }, hullLoss: 0, adaptive: { type: null, permille: 0 }, missiles: [], shots: [], spores: NO_SPORES, racks: RESTOCKED, pilotFire: NO_PILOT_FIRE, volley: NO_VOLLEY },
    encounter: { ...state.encounter, enemy: null, wing: [], nextSpawnTick: nextRaidTick(content, state, sector) },
    boarding: null,
    scanner: { ...state.scanner, deep: null },
  };
  // Quest cargo kept through the tow is handed over if this is where it was due (src/domain/rescue.ts).
  return handOverRescues(content, notePrices(refreshBoardOnDock(content, towed, station), station.id), station.id, events);
}
