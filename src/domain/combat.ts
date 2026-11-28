import { SIM_HZ } from './clock.ts';
import type { BossPhaseDef, Content, EnemyDef, SectorDef, StationDef } from './content-types.ts';
import { applyBlow, applyHit, recharge, tickDamage } from './damage.ts';
import { advancePhase, bossPhase, enemyRhythm, enemySpeed, enemyWeapon, encounterHere, isRegrouping, LEASH_MARGIN, nextPhaseDue, resolveEncounter, scriptedEnemy, scriptedSafe, withdrawn } from './encounters.ts';
import { resolveCollisions } from './sector.ts';
import { shieldCover, turretShots } from './defence.ts';
import { groupKey, hostiles, launchWing, obstaclesOf, withdrawGroup, withdrawWing } from './hostiles.ts';
import { aimPoint, chooseAim, hitAim, scenarioActiveHere } from './scenarios.ts';
import { enterSector } from './world.ts';
import type { CombatState, EnemyState, GameEvent, GameState } from './state.ts';
import { shipStats, type ShipStats } from './stats.ts';
import { refreshBoardOnDock } from './contracts.ts';
import { changeReputation, KILL_REPUTATION, nextRaidTick } from './reputation.ts';
import { notePrices } from './trade.ts';
import { engages, hailOf, provoked } from './patrols.ts';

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
 * gun's own range, at its own damage profile; the reactor's power budget is
 * the cost, paid at fitting time. Heat is not modelled yet.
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

export type Intent = 'closing' | 'charging' | 'firing' | 'repositioning' | 'fleeing' | 'regrouping';

/** What it is doing now. Pass its definition for a boss's own rhythm, and the tick to see a regroup. */
export function enemyIntent(enemy: EnemyState, def?: EnemyDef, tick?: number): Intent {
  if (enemy.mode === 'flee') return 'fleeing';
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

/** Where towed and captured ships end up: a station in this sector, or else the first station in the system. */
export function homeStation(content: Content, sector: SectorDef): { sector: SectorDef; station: StationDef } {
  const system = content.systems.get(sector.system);
  const home = sector.stations.length > 0 ? sector : (system?.sectors.map((x) => content.sectors.get(x.sector)!).find((x) => x.stations.length > 0) ?? sector);
  return { sector: home, station: home.stations[0]! };
}

export function inSafeZone(sector: SectorDef, x: number, y: number): boolean {
  if (!sector.threat) return true;
  return sector.stations.some((s) => Math.hypot(s.x - x, s.y - y) <= sector.threat!.safeRadius);
}

function spawnEnemy(sector: SectorDef, state: GameState, def: EnemyDef): EnemyState {
  const threat = sector.threat!;
  // Come in from the side away from the station (or the gate home), so the way out is behind the player.
  const station = sector.stations[0] ?? sector.gates[0] ?? { x: 0, y: 0 };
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
  return { id: `enemy.instance.${state.encounter.nextEnemy}`, def: def.id, x: placed.x, y: placed.y, heading: Math.atan2(-dx, dy) + 0, hull: def.hull * 1000, shield: def.shield * 1000, lastHitTick: 0, mode: 'approach', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, group: null, provokedTick: 0, aim: null, generator: 0, generatorDownUntilTick: 0, rammedTick: 0 };
}

function moveEnemy(sector: SectorDef, state: GameState, def: EnemyDef, e: EnemyState, vx: number, vy: number, lockHeading = false): EnemyState {
  const moved = resolveCollisions({ x: e.x + vx / SIM_HZ, y: e.y + vy / SIM_HZ, vx, vy, heading: e.heading, throttle: 0 }, def.collisionRadius, { halfWidth: sector.halfWidth, halfHeight: sector.halfHeight, asteroids: obstaclesOf(sector, state) });
  const heading = !lockHeading && Math.hypot(vx, vy) > 1 ? Math.atan2(vx, -vy) + 0 : e.heading;
  return { ...e, x: moved.x, y: moved.y, heading };
}

/** Selecting the newcomer makes ATTACK one tap away, unless that would cut off mining or a deep scan. */
function takeSelection(state: GameState, enemy: EnemyState, events: GameEvent[]): GameState {
  if (state.target !== null && (state.mining.active || state.scanner.deep !== null)) return state;
  events.push({ type: 'TargetChanged', target: enemy.id });
  return { ...state, target: enemy.id };
}

/** A boss phase's escorts: launched as the phase opens or a fight resumes in it, topped up to the phase's count. */
function launchEscorts(content: Content, state: GameState, def: EnemyDef, enemy: EnemyState, phase: BossPhaseDef | null, events: GameEvent[]): GameState {
  if (phase?.escorts == null) return state;
  const group = groupKey('escort', enemy.id);
  const have = state.encounter.wing.filter((e) => e.group === group).length;
  let s = state;
  let launched = 0;
  for (let i = have; i < phase.escorts.count; i++) {
    // Out of its flanks, alternating sides, behind its heading.
    const side = i % 2 === 0 ? 1 : -1;
    const r = def.collisionRadius + 34 + 12 * Math.floor(i / 2);
    const ax = Math.cos(enemy.heading) * side * r - Math.sin(enemy.heading) * 20;
    const ay = Math.sin(enemy.heading) * side * r + Math.cos(enemy.heading) * 20;
    const before = s;
    s = launchWing(content, s, phase.escorts.enemy, enemy.x + ax, enemy.y + ay, group, null, events);
    if (s !== before) launched++;
  }
  if (launched > 0) events.push({ type: 'EscortsLaunched', enemy: enemy.id, def: def.id, count: launched });
  return s;
}

/** Guns that reach the target this tick: every fitted weapon whose own range covers the distance. */
export function weaponsInRange(stats: ShipStats, distance: number): ShipStats['weapons'] {
  return stats.weapons.filter((w) => distance <= w.def.range);
}

/**
 * The player's guns on one hostile for one tick. Each weapon in range hits in slot order: shields first, then
 * hull; once the shield is down each hit also works the disable meter by its own rating. A boss behind a shield
 * wall takes nothing but generator damage. Returns the hostile after the volley and whether the guns should
 * stop (a disabled prize is not shot to pieces).
 */
function playerVolley(def: EnemyDef, enemy: EnemyState, stats: ShipStats, distance: number, tick: number, events: GameEvent[]): { enemy: EnemyState; struck: boolean; ceaseFire: boolean } {
  const guns = weaponsInRange(stats, distance);
  if (guns.length === 0) return { enemy, struck: false, ceaseFire: false };
  let e: EnemyState = { ...enemy, lastHitTick: tick, provokedTick: tick };
  const disabledAtStart = isDisabled(enemy, tick);
  const wall = bossPhase(def, enemy)?.shieldWall ?? null;
  if (wall !== null && wallUp(def, enemy, tick)) {
    // The generator soaks it (ion fire knocks it out fastest); a little gets through to the hull.
    let generator = e.generator;
    let through = 0;
    for (const g of guns) {
      generator += Math.floor((tickDamage(g.def) * g.def.disablePermille) / 1000);
      through += Math.floor((Math.floor((tickDamage(g.def) * g.def.hullPermille) / 1000) * wall.passPermille) / 1000);
    }
    e = { ...e, hull: Math.max(0, e.hull - through) };
    if (generator >= wall.strength * 1000) {
      e = { ...e, generator: 0, generatorDownUntilTick: tick + wall.downSeconds * SIM_HZ, shield: 0 };
      events.push({ type: 'GeneratorDown', enemy: e.id, untilTick: e.generatorDownUntilTick });
    } else e = { ...e, generator };
    return { enemy: e, struck: true, ceaseFire: false };
  }
  for (const g of guns) {
    const hit = applyHit(g.def, e);
    e = { ...e, shield: hit.shield, hull: hit.hull };
    if (hit.hull <= 0) break;
    // Once the shield is down, every hit also works on its engines and guns.
    if (!disabledAtStart && hit.shield === 0) {
      const disable = e.disable + Math.floor((tickDamage(g.def) * g.def.disablePermille) / 1000);
      if (disable >= def.hull * 1000) {
        e = { ...e, disable: 0, disabledUntilTick: tick + DISABLE_TICKS };
        events.push({ type: 'EnemyDisabled', enemy: e.id, untilTick: e.disabledUntilTick });
        return { enemy: e, struck: true, ceaseFire: true };
      }
      e = { ...e, disable };
    }
  }
  return { enemy: e, struck: true, ceaseFire: false };
}

/** Colony turrets on one hostile this tick (they hold their fire on a shield wall: it would only be wasted). */
function turretVolley(content: Content, state: GameState, def: EnemyDef, enemy: EnemyState): { enemy: EnemyState; struck: boolean } {
  let e = enemy;
  let struck = false;
  const others = hostiles(state).filter((x) => x.id !== enemy.id);
  if (wallUp(def, e, state.tick)) return { enemy: e, struck };
  for (const shot of turretShots(content, state, e, others)) {
    if (e.hull <= 0) break;
    const hit = applyHit(shot.weapon, e);
    struck = true;
    e = { ...e, shield: hit.shield, hull: hit.hull, lastHitTick: state.tick };
  }
  return { enemy: e, struck };
}

/** A hostile's fire landing on the player's ship: a colony shield field over the ship takes its share. */
function hitPlayer(content: Content, state: GameState, combat: CombatState, weapon: EnemyDef['weapon'], events: GameEvent[]): CombatState {
  const cover = shieldCover(content, state, state.ship.x, state.ship.y);
  const hit = applyHit(weapon, combat, 1000 - (cover?.reductionPermille ?? 0));
  events.push({ type: 'ShipHit', shield: hit.toShield, hull: hit.toHull });
  return { ...combat, shield: hit.shield, hull: hit.hull, lastHitTick: state.tick };
}

/**
 * The shield-wall generator comes back on line when its time is up: the wall stands again (hits feed the meter),
 * but the shield itself starts from where it is and recharges as usual. No recharge while the generator is down.
 */
function generatorTick(enemy: EnemyState, tick: number, events: GameEvent[]): EnemyState {
  if (enemy.generatorDownUntilTick > 0 && tick >= enemy.generatorDownUntilTick) {
    events.push({ type: 'GeneratorRestored', enemy: enemy.id });
    return { ...enemy, generatorDownUntilTick: 0, generator: 0 };
  }
  return enemy;
}

/**
 * One combat tick. Runs after the player's ship has moved. Pure.
 * Docked or talking: the encounter ends or pauses as appropriate.
 */
export function stepCombat(content: Content, state: GameState, events: GameEvent[]): GameState {
  const sector = content.sectors.get(state.sectorId)!;
  const stats = shipStats(content, state);
  let s = state;
  let combat: CombatState = { ...s.combat, shield: recharge(s.combat.shield, stats.shieldMax, s.combat.lastHitTick, s.tick) };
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
    const weaponNow = enemyWeapon(def, enemy);
    const speedNow = enemySpeed(def, enemy);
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
    else if (mode === 'flee' && def.patrol !== null && fights && provoked(enemy) && !low && s.dockedAt === null && !safe && !leashed) mode = 'approach';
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
    if (disabled) {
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
    } else {
      const speed = (speedNow * def.fleeSpeedPercent) / 100;
      vx = -ux * speed;
      vy = -uy * speed;
    }
    if (isRegrouping(enemy, s.tick) && ram !== null) cycle = 0;
    enemy = moveEnemy(sector, s, def, { ...enemy, mode, cycle }, vx, vy, lockHeading);
    enemy = generatorTick(enemy, s.tick, events);
    // No recharge while disabled or while a knocked-out generator is down.
    if (!disabled && enemy.generatorDownUntilTick === 0) enemy = { ...enemy, shield: recharge(enemy.shield, def.shield, enemy.lastHitTick, s.tick) };

    // Enemy fire: only in the firing part of its rhythm, in range, and never at a docked ship.
    const range = Math.hypot(s.ship.x - enemy.x, s.ship.y - enemy.y);
    const firing = !disabled && mode === 'attack' && enemyIntent(enemy, def, s.tick) === 'firing' && s.dockedAt === null && s.dialogue === null;
    if (firing && ram !== null) {
      // Contact during the run: one blow per run, shields first.
      const reach = def.collisionRadius + content.hulls.get(s.hullId)!.collisionRadius + 6;
      const runStart = s.tick - (enemy.cycle - rhythm.charge);
      if (range <= reach && enemy.rammedTick < runStart) {
        const cover = shieldCover(content, s, s.ship.x, s.ship.y);
        const blow = applyBlow(Math.floor((ram.damage * (1000 - (cover?.reductionPermille ?? 0))) / 1000), combat);
        combat = { ...combat, shield: blow.shield, hull: blow.hull, lastHitTick: s.tick };
        enemy = { ...enemy, rammedTick: s.tick };
        events.push({ type: 'ShipHit', shield: blow.toShield, hull: blow.toHull }, { type: 'RamHit', enemy: enemy.id });
      }
    } else if (firing && range <= weaponNow.range) {
      combat = hitPlayer(content, s, combat, weaponNow, events);
    }

    // Player fire: every gun in range, auto-aimed at the selected hostile.
    let struck = false;
    if (combat.firing && s.target === enemy.id && stats.weapons.length > 0 && s.dockedAt === null && weaponsInRange(stats, range).length > 0) {
      // The first shot at a patrol that was not engaging is an attack on its faction.
      if (def.patrol !== null && !fights) {
        events.push({ type: 'PatrolProvoked', enemy: enemy.id, faction: def.faction });
        s = changeReputation(s, def.faction, def.patrol.provokedReputation, events);
      }
      const volley = playerVolley(def, enemy, stats, range, s.tick, events);
      enemy = volley.enemy;
      struck = volley.struck;
      if (volley.ceaseFire) combat = { ...combat, firing: false };
    }

    // Colony turrets in range fire too (src/domain/defence.ts), whether or not the player is.
    const turrets = turretVolley(content, { ...s, encounter: { ...encounter, enemy } }, def, enemy);
    enemy = turrets.enemy;
    struck ||= turrets.struck;
    // A boss that falls to its next threshold regroups into the next phase (a checkpoint), escorts and all.
    if (struck && enemy.hull > 0 && nextPhaseDue(def, enemy)) {
      const advanced = advancePhase({ ...s, encounter }, def, enemy, events);
      s = advanced.state;
      encounter = s.encounter;
      enemy = { ...advanced.enemy, generator: 0, generatorDownUntilTick: 0 };
      s = launchEscorts(content, { ...s, combat, encounter: { ...encounter, enemy } }, def, enemy, bossPhase(def, enemy), events);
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
      s = changeReputation(s, def.faction, KILL_REPUTATION, events);
      if (enemy.encounter !== null) {
        s = resolveEncounter({ ...s, encounter }, enemy.encounter, 'destroyed', events);
        encounter = s.encounter;
      }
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

  s = { ...s, combat, encounter };
  if (s.encounter.wing.length > 0) s = stepWing(content, sector, stats, s, events);
  if (s.combat.hull <= 0) s = disableShip(content, sector, s, events);
  return s;
}

/**
 * The wing: escorts, convoy raiders, zone attackers and interceptors, one after another in launch order. Each
 * flies the ordinary raider rhythm at whatever it aims at (src/domain/scenarios.ts `chooseAim`), takes the
 * player's guns when selected and the colony's turrets in range, and leaves when beaten, when its flagship is
 * gone, or when it has broken off far enough.
 */
function stepWing(content: Content, sector: SectorDef, stats: ShipStats, state: GameState, events: GameEvent[]): GameState {
  let s = state;
  for (const original of state.encounter.wing) {
    let enemy = s.encounter.wing.find((e) => e.id === original.id);
    if (!enemy) continue;
    const def = content.enemies.get(enemy.def)!;
    // Escorts serve their flagship: with it gone (beaten, taken, withdrawn), they leave.
    if (enemy.group?.startsWith('escort:') && s.encounter.enemy?.id !== enemy.group.slice('escort:'.length)) {
      s = withdrawGroup(s, enemy.group, events);
      continue;
    }
    const aim = chooseAim(content, s, enemy);
    const point = aimPoint(content, s, aim);
    const tx = point?.x ?? s.ship.x;
    const ty = point?.y ?? s.ship.y;
    const dx = tx - enemy.x;
    const dy = ty - enemy.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const disabled = isDisabled(enemy, s.tick);
    const weapon = def.weapon;
    const rhythm = enemyRhythm(undefined, enemy);
    // Going for you, it will not follow into a station's guns; going for a freighter or a structure, it does not care where you are.
    const safe = point === null && (s.dockedAt !== null || scriptedSafe(sector, s.ship.x, s.ship.y));
    const low = def.fleeBelowPercent > 0 && enemy.hull * 100 < def.hull * 1000 * def.fleeBelowPercent;
    let mode = enemy.mode;
    if (!disabled) {
      if (mode !== 'flee' && (safe || low)) mode = 'flee';
      else if (mode === 'flee' && !safe && !low) mode = 'approach';
      if (mode === 'approach' && dist <= weapon.range * 0.85) mode = 'attack';
      if (mode === 'attack' && dist > weapon.range * 1.4) mode = 'approach';
    }
    let vx = 0;
    let vy = 0;
    let cycle = enemy.cycle;
    if (disabled) {
      // Dark: it drifts.
    } else if (mode === 'approach') {
      vx = ux * def.speed;
      vy = uy * def.speed;
      cycle = 0;
    } else if (mode === 'attack') {
      const ideal = weapon.range * 0.7;
      const radial = Math.max(-1, Math.min(1, (dist - ideal) / 40));
      vx = (-uy * 0.8 + ux * radial) * def.speed;
      vy = (ux * 0.8 + uy * radial) * def.speed;
      cycle = (cycle + 1) % rhythm.total;
    } else {
      const away = Math.hypot(s.ship.x - enemy.x, s.ship.y - enemy.y) || 1;
      const speed = (def.speed * def.fleeSpeedPercent) / 100;
      vx = (-(s.ship.x - enemy.x) / away) * speed;
      vy = (-(s.ship.y - enemy.y) / away) * speed;
    }
    enemy = moveEnemy(sector, s, def, { ...enemy, mode, cycle, aim }, vx, vy);
    if (!disabled) enemy = { ...enemy, shield: recharge(enemy.shield, def.shield, enemy.lastHitTick, s.tick) };

    // Its fire: at the player, or at its freighter or structure.
    const toAim = Math.hypot(tx - enemy.x, ty - enemy.y);
    if (!disabled && mode === 'attack' && enemyIntent(enemy, def, s.tick) === 'firing' && toAim <= weapon.range + (point?.radius ?? 0) && s.dialogue === null) {
      if (aim === null) {
        if (s.dockedAt === null) s = { ...s, combat: hitPlayer(content, s, s.combat, weapon, events) };
      } else s = hitAim(content, s, aim, weapon, events);
    }

    // The player's guns, when it is the one selected.
    const range = Math.hypot(s.ship.x - enemy.x, s.ship.y - enemy.y);
    if (s.combat.firing && s.target === enemy.id && stats.weapons.length > 0 && s.dockedAt === null && weaponsInRange(stats, range).length > 0) {
      const volley = playerVolley(def, enemy, stats, range, s.tick, events);
      enemy = volley.enemy;
      if (volley.ceaseFire) s = { ...s, combat: { ...s.combat, firing: false } };
    }
    enemy = turretVolley(content, s, def, enemy).enemy;

    const id = enemy.id;
    if (enemy.hull <= 0) {
      // No bounty on wing ships: escorts come back with their flagship and set-piece raiders with a retried
      // wave, so paying for them could be farmed (masterplan §9: "enemy kills ... do not duplicate when retrying").
      events.push({ type: 'EnemyDestroyed', enemy: id, bounty: 0 });
      s = changeReputation(s, def.faction, KILL_REPUTATION, events);
      s = { ...s, encounter: { ...s.encounter, wing: s.encounter.wing.filter((e) => e.id !== id), defeated: s.encounter.defeated + 1 } };
      if (s.target === id) {
        s = { ...s, target: null, combat: { ...s.combat, firing: false } };
        events.push({ type: 'TargetChanged', target: null });
      }
    } else if (!disabled && mode === 'flee' && range > LEAVE_DISTANCE) {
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
  if (homeSector.id !== state.sectorId) state = enterSector(content, state, homeSector.id, station.x, station.y + station.dockRadius * 0.6, 0, events);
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
  if (state.mining.active) events.push({ type: 'MiningStopped', reason: 'docked' });
  events.push({ type: 'Docked', station: station.id });
  const towed: GameState = {
    ...state,
    credits: state.credits - fee,
    cargo,
    dockedAt: station.id,
    target: station.id,
    mining: { active: false, accumulator: 0 },
    ship: { ...state.ship, x: station.x, y: station.y + station.dockRadius * 0.6, vx: 0, vy: 0, throttle: 0 },
    combat: { hull: Math.floor(stats.hullMax * 1000 * 0.3), shield: stats.shieldMax * 1000, lastHitTick: state.tick, firing: false },
    encounter: { ...state.encounter, enemy: null, wing: [], nextSpawnTick: nextRaidTick(content, state, sector) },
    boarding: null,
    scanner: { ...state.scanner, deep: null },
  };
  return notePrices(refreshBoardOnDock(content, towed, station), station.id);
}
