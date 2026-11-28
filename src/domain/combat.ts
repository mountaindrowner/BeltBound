import { SIM_HZ } from './clock.ts';
import type { Content, EnemyDef, SectorDef, StationDef, WeaponDef } from './content-types.ts';
import { advancePhase, enemyRhythm, enemySpeed, enemyWeapon, encounterHere, isRegrouping, LEASH_MARGIN, nextPhaseDue, resolveEncounter, scriptedEnemy, scriptedSafe, withdrawn } from './encounters.ts';
import { resolveCollisions } from './sector.ts';
import { shieldCover, turretShots } from './defence.ts';
import { enterSector, presentLandmarks, visibleContacts } from './world.ts';
import type { CombatState, EnemyState, GameEvent, GameState } from './state.ts';
import { shipStats } from './stats.ts';
import { refreshBoardOnDock } from './contracts.ts';
import { changeReputation, KILL_REPUTATION, nextRaidTick } from './reputation.ts';
import { notePrices } from './trade.ts';
import { engages, hailOf, provoked } from './patrols.ts';

/**
 * Real-time combat, deliberately small (masterplan Part IV §9): auto-aimed
 * weapons within range, shields that absorb first and recharge 4%/s after 5 s
 * without a hit, a pirate with a readable rhythm (charge, fire, reposition),
 * retreat at low hull, a safe zone around stations, and recovery instead of
 * game over. Hull and shield are integer milli-points. Bosses fight in phases
 * with their own weapon and rhythm (src/domain/encounters.ts).
 */

const RECHARGE_DELAY_TICKS = 5 * SIM_HZ;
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

/**
 * Damage one tick of a weapon does, split across shield then hull. Pure integer maths. `scalePermille`
 * scales the tick's damage first (a colony shield field over the target passes 600 of every 1000).
 */
export function applyHit(weapon: WeaponDef, target: { shield: number; hull: number }, scalePermille = 1000): { shield: number; hull: number; toShield: number; toHull: number } {
  const base = Math.floor((Math.floor((weapon.dps * 1000) / SIM_HZ) * scalePermille) / 1000);
  const vsShield = Math.floor((base * weapon.shieldPermille) / 1000);
  if (target.shield >= vsShield) return { shield: target.shield - vsShield, hull: target.hull, toShield: vsShield, toHull: 0 };
  // Whatever the shield could not stop reaches the hull at the hull multiplier.
  const leftover = vsShield === 0 ? base : Math.floor(((vsShield - target.shield) * base) / vsShield);
  const vsHull = Math.max(1, Math.floor((leftover * weapon.hullPermille) / 1000));
  return { shield: 0, hull: Math.max(0, target.hull - vsHull), toShield: target.shield, toHull: Math.min(target.hull, vsHull) };
}

function recharge(shield: number, shieldMax: number, lastHitTick: number, tick: number): number {
  if (tick - lastHitTick < RECHARGE_DELAY_TICKS || shield >= shieldMax * 1000) return shield;
  // 4% of max per second.
  return Math.min(shieldMax * 1000, shield + Math.max(1, Math.floor((shieldMax * 1000 * 4) / (100 * SIM_HZ))));
}

export function isDisabled(enemy: EnemyState, tick: number): boolean {
  return tick < enemy.disabledUntilTick;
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

function obstacles(sector: SectorDef, state: GameState): { x: number; y: number; radius: number }[] {
  return [
    ...state.asteroids.filter((a) => a.remaining > 0),
    ...sector.stations.map((s) => ({ x: s.x, y: s.y, radius: s.collisionRadius })),
    ...visibleContacts(sector, state).map((c) => ({ x: c.x, y: c.y, radius: c.collisionRadius })),
    ...sector.claimSites.map((c) => ({ x: c.x, y: c.y, radius: c.collisionRadius })),
    ...presentLandmarks(sector, state).filter((l) => l.collisionRadius > 0).map((l) => ({ x: l.x, y: l.y, radius: l.collisionRadius })),
  ];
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
    { halfWidth: sector.halfWidth, halfHeight: sector.halfHeight, asteroids: obstacles(sector, state) },
  );
  return { id: `enemy.instance.${state.encounter.nextEnemy}`, def: def.id, x: placed.x, y: placed.y, heading: Math.atan2(-dx, dy) + 0, hull: def.hull * 1000, shield: def.shield * 1000, lastHitTick: 0, mode: 'approach', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null };
}

function moveEnemy(sector: SectorDef, state: GameState, def: EnemyDef, e: EnemyState, vx: number, vy: number): EnemyState {
  const moved = resolveCollisions({ x: e.x + vx / SIM_HZ, y: e.y + vy / SIM_HZ, vx, vy, heading: e.heading, throttle: 0 }, def.collisionRadius, { halfWidth: sector.halfWidth, halfHeight: sector.halfHeight, asteroids: obstacles(sector, state) });
  const heading = Math.hypot(vx, vy) > 1 ? Math.atan2(vx, -vy) + 0 : e.heading;
  return { ...e, x: moved.x, y: moved.y, heading };
}

/** Selecting the newcomer makes ATTACK one tap away, unless that would cut off mining or a deep scan. */
function takeSelection(state: GameState, enemy: EnemyState, events: GameEvent[]): GameState {
  if (state.target !== null && (state.mining.active || state.scanner.deep !== null)) return state;
  events.push({ type: 'TargetChanged', target: enemy.id });
  return { ...state, target: enemy.id };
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
  // A scripted encounter takes a free slot first; inside its radius ordinary raids hold off.
  const armed = canEngage ? encounterHere(s) : null;
  if (armed !== null && !scriptedSafe(sector, s.ship.x, s.ship.y)) {
    const enemy = scriptedEnemy(content, s, armed);
    encounter = { ...encounter, enemy, nextEnemy: encounter.nextEnemy + 1 };
    events.push({ type: 'EnemySpawned', enemy: enemy.id, def: enemy.def }, { type: 'EncounterEngaged', encounter: armed.id, enemy: enemy.id, phase: enemy.phase });
    s = takeSelection(s, enemy, events);
  } else if (armed === null && canEngage && threat && encounter.nextSpawnTick !== null && s.tick >= encounter.nextSpawnTick && !inSafeZone(sector, s.ship.x, s.ship.y)) {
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
    if (disabled) {
      vx = 0;
      vy = 0;
    } else if (mode === 'approach') {
      vx = ux * speedNow;
      vy = uy * speedNow;
      cycle = 0;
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
    enemy = moveEnemy(sector, s, def, { ...enemy, mode, cycle }, vx, vy);
    if (!disabled) enemy = { ...enemy, shield: recharge(enemy.shield, def.shield, enemy.lastHitTick, s.tick) };

    // Enemy fire: only in the firing part of its rhythm, in range, and never at a docked ship.
    const range = Math.hypot(s.ship.x - enemy.x, s.ship.y - enemy.y);
    if (!disabled && mode === 'attack' && enemyIntent(enemy, def, s.tick) === 'firing' && range <= weaponNow.range && s.dockedAt === null && s.dialogue === null) {
      // A colony shield field over the ship takes its share of every hit.
      const cover = shieldCover(content, s, s.ship.x, s.ship.y);
      const hit = applyHit(weaponNow, combat, 1000 - (cover?.reductionPermille ?? 0));
      combat = { ...combat, shield: hit.shield, hull: hit.hull, lastHitTick: s.tick };
      events.push({ type: 'ShipHit', shield: hit.toShield, hull: hit.toHull });
    }

    // Player fire: auto-aimed at the selected hostile while in range.
    let struck = false;
    if (combat.firing && s.target === enemy.id && stats.weapon !== null && range <= stats.weapon.range && s.dockedAt === null) {
      // The first shot at a patrol that was not engaging is an attack on its faction.
      if (def.patrol !== null && !fights) {
        events.push({ type: 'PatrolProvoked', enemy: enemy.id, faction: def.faction });
        s = changeReputation(s, def.faction, def.patrol.provokedReputation, events);
      }
      const hit = applyHit(stats.weapon, enemy);
      struck = true;
      enemy = { ...enemy, shield: hit.shield, hull: hit.hull, lastHitTick: s.tick };
      // Once the shield is down, every hit also works on its engines and guns.
      if (!disabled && hit.shield === 0 && hit.hull > 0) {
        const disable = enemy.disable + Math.floor((Math.floor((stats.weapon.dps * 1000) / SIM_HZ) * stats.weapon.disablePermille) / 1000);
        if (disable >= def.hull * 1000) {
          enemy = { ...enemy, disable: 0, disabledUntilTick: s.tick + DISABLE_TICKS };
          combat = { ...combat, firing: false };
          events.push({ type: 'EnemyDisabled', enemy: enemy.id, untilTick: enemy.disabledUntilTick });
        } else enemy = { ...enemy, disable };
      }
    }

    // Colony turrets in range fire too (src/domain/defence.ts), whether or not the player is.
    for (const shot of turretShots(content, s, enemy)) {
      if (enemy.hull <= 0) break;
      const hit = applyHit(shot.weapon, enemy);
      struck = true;
      enemy = { ...enemy, shield: hit.shield, hull: hit.hull, lastHitTick: s.tick };
    }
    // A boss that falls to its next threshold regroups into the next phase (a checkpoint).
    if (struck && enemy.hull > 0 && nextPhaseDue(def, enemy)) {
      const advanced = advancePhase({ ...s, encounter }, def, enemy, events);
      s = advanced.state;
      encounter = s.encounter;
      enemy = advanced.enemy;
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
  if (combat.hull <= 0) s = disableShip(content, sector, s, events);
  return s;
}

/**
 * Emergency recovery (masterplan Part IV §9): never game over. Towed to the
 * station with a damaged hull, up to 10% of raw cargo lost, a capped fee.
 * A scripted enemy withdraws to its post and can be fought again.
 */
function disableShip(content: Content, sector: SectorDef, state: GameState, events: GameEvent[]): GameState {
  // Towed to a station in this sector, or else to the first station in the system.
  const { sector: homeSector, station } = homeStation(content, sector);
  const enemy = state.encounter.enemy;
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
    encounter: { ...state.encounter, enemy: null, nextSpawnTick: nextRaidTick(content, state, sector) },
    boarding: null,
    scanner: { ...state.scanner, deep: null },
  };
  return notePrices(refreshBoardOnDock(content, towed, station), station.id);
}
