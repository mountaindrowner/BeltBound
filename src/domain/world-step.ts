import { stepMastery } from './mastery.ts';
import { stepElective } from './electives.ts';
import { SIM_HZ } from './clock.ts';
import { stepColony } from './colony.ts';
import { stepBoarding } from './boarding.ts';
import { stepCombat } from './combat.ts';
import { sanitizeAim } from './aim.ts';
import { stepContracts } from './contracts.ts';
import { stepScanner } from './scanner.ts';
import { stepFleet } from './fleet.ts';
import { stepHazards } from './hazards.ts';
import { beginHandDock, completeDock, miningBlocker, sectorOf } from './commands.ts';
import { finalShip, handCapture, phaseEvents, sequenceShip, sequenceTicks, stationCircles, worldBerth } from './docking.ts';

/** Passive scanner range in world units. */
export const SCANNER_RANGE = 600;
import { stepDrones } from './drones.ts';
import { stepTradeDocks } from './trade-dock.ts';
import { stepScenarios } from './scenarios.ts';
import type { Content } from './content-types.ts';
import { stepShip, type FlightInput } from './flight.ts';
import { resolveCollisions } from './sector.ts';
import { cargoUsed, type GameEvent, type GameState } from './state.ts';
import { flightProfile, shipStats } from './stats.ts';
import { advanceTutorial } from './tutorial.ts';
import { heatOutputPermille, isOverheated, subsystemDown } from './systems.ts';
import { stepMissions } from './missions.ts';
import { bandSlowPermille, stepBands } from './bands.ts';
import { noteExpeditionEvents, noteWingEvents, stepAlliedWing, stepExpeditions } from './expeditions.ts';
import { stepYards } from './shipyard.ts';
import { presentLandmarks, visibleContacts } from './world.ts';
import { stepNests } from './fauna.ts';
import { awakeRocks, mitesSlowPermille, stepFalserocks } from './falserocks.ts';
import { stepPacify } from './parts.ts';
import { sealedDoors, stepVaults } from './vaults.ts';
import { edgeBounds, recallInput, stepEdge } from './edge.ts';
import { knocksLoose, stepMeteoroids } from './rocks.ts';
import { stepRandomEncounters } from './random-encounters.ts';
import { noteFought } from './hostile-log.ts';
import { stepSanctums } from './sanctum.ts';
import { stepChord } from './chord.ts';
import { carryProfile, gripOf, stepCradle } from './cradle.ts';

/** One unit of ore is extracted each time the accumulator reaches this. */
const UNIT_THRESHOLD = 1000 * SIM_HZ;

/**
 * Rules a tick can run under besides the game's own. Only the combat tester (src/domain/tester.ts) passes anything but
 * `GAME_RULES`; nothing here is part of the state, so no save can carry it.
 */
export interface WorldRules {
  /** "Can't die": the hull holds at 1 point instead of breaking (src/domain/combat.ts `stepCombat`). */
  readonly keepHull: boolean;
}

/** The game's own rules: every tick the game and the battle sim run. */
export const GAME_RULES: WorldRules = Object.freeze({ keepHull: false });

/**
 * Advance the world by one fixed tick. Pure. Ore quantities move in whole
 * units through an integer accumulator, never from frame time.
 */
export function stepWorld(content: Content, state: GameState, input: FlightInput, rules: WorldRules = GAME_RULES): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  // Conversations pause the world so nothing happens behind the text.
  if (state.dialogue !== null) return { state, events };

  let next: GameState = { ...state, tick: state.tick + 1 };

  // A docking or undocking sequence (M7-STATION-PILOT, src/domain/docking.ts): the autopilot flies the ship along it;
  // the pilot's stick waits. The rest of the tick (combat, missions, colonies) runs as ever.
  if (next.docking !== null && next.dockedAt === null) next = stepDocking(content, next, events);
  else if (next.dockedAt === null) {
    const sector = sectorOf(content, next);
    const stats = shipStats(content, next);
    const hull = content.hulls.get(next.hullId)!;
    // A knocked-out engine subsystem (masterplan: thrust -75%) slows the ship until it comes back.
    const rules = content.combat.subsystems;
    const down = subsystemDown(next.systems.subsystems, 'engines', next.tick);
    // Inside a moving hazard band (src/domain/bands.ts) the ship is slowed too; the two multiply.
    // Pebble mites latched on the hull drink heat and drag on the engines too (src/domain/falserocks.ts).
    const slow = Math.floor((bandSlowPermille(content, state, state.ship.x, state.ship.y) * mitesSlowPermille(content, state)) / 1000);
    const engines = down || slow < 1000 ? { speedPermille: Math.floor(((down ? rules.enginesSpeedPermille : 1000) * slow) / 1000), thrustPermille: Math.floor(((down ? rules.enginesThrustPermille : 1000) * slow) / 1000) } : null;
    // At the wilds limit the autopilot has the helm (src/domain/edge.ts): the pilot's stick waits until it hands back.
    const helm = next.edgeRecall !== null ? recallInput(sector, next.ship) : input;
    // A rock held in the jaws weighs on the flight (M7-WORLDBREAKER-02, src/domain/cradle.ts): slower, wider turns.
    const profile = carryProfile(flightProfile(stats, engines), gripOf(content, next), next.systems.cradle);
    // Turning is fully manual (owner, M6-COMBAT-01b): the pilot steers to bring guns to bear; guns out of arc hold.
    const moved = stepShip(next.ship, helm, profile);
    // Meteoroids are not walls: they are knocked loose below (src/domain/rocks.ts). Every larger rock is.
    const fixed = [
      ...sector.stations.flatMap(stationCircles),
      ...visibleContacts(sector, next).map((c) => ({ x: c.x, y: c.y, radius: c.collisionRadius })),
      ...sector.claimSites.map((c) => ({ x: c.x, y: c.y, radius: c.collisionRadius })),
      ...presentLandmarks(sector, next).filter((l) => l.collisionRadius > 0).map((l) => ({ x: l.x, y: l.y, radius: l.collisionRadius })),
      // A vault's seal is solid until it opens (src/domain/vaults.ts).
      ...sealedDoors(content, next),
    ];
    // A Falserock's rock is not there while its creature is out (src/domain/falserocks.ts).
    const awake = awakeRocks(next);
    const solid = [...next.asteroids.filter((a) => a.remaining > 0 && !knocksLoose(a) && !awake.has(a.id)), ...fixed];
    const placed = resolveCollisions(moved, hull.collisionRadius, { ...edgeBounds(sector), asteroids: solid });
    const knocked = stepMeteoroids(next.asteroids, solid, placed, hull.collisionRadius, events);
    next = { ...next, ship: knocked.ship!, ...(knocked.asteroids === next.asteroids ? {} : { asteroids: knocked.asteroids }) };
    next = stepEdge(sector, state, next, events);
    // Flown slowly into a berth's mouth, nose on its heading, the berth takes the ship (M7-STATION-PILOT): by hand.
    if (next.edgeRecall === null) {
      const caught = handCapture(content, next, sector.stations, state.ship);
      if (caught !== null) next = beginHandDock(content, next, caught.station, worldBerth(caught.station, caught.berth), events);
    }

    if (next.mining.active) {
      const blocker = miningBlocker(content, next);
      if (blocker !== null) {
        next = { ...next, mining: { active: false, accumulator: 0 } };
        events.push({ type: 'MiningStopped', reason: blocker === 'no-target' ? 'manual' : blocker });
      } else if (isOverheated(next)) {
        // Locked out by heat (src/domain/systems.ts): the cutter holds until the ship cools; mining resumes by itself.
      } else {
        const asteroid = next.asteroids.find((a) => a.id === next.target)!;
        const hardness = content.resources.get(asteroid.resource)!.hardnessPermille;
        // From the soft mark the cutter gives the soft output, like the guns.
        const output = heatOutputPermille(content.combat, next.systems);
        let accumulator = next.mining.accumulator + Math.floor((Math.floor((stats.miningRateMilli * hardness) / 1000) * output) / 1000);
        let extracted = 0;
        const space = stats.cargoCapacity - cargoUsed(next.cargo);
        while (accumulator >= UNIT_THRESHOLD && extracted < asteroid.remaining && extracted < space) {
          accumulator -= UNIT_THRESHOLD;
          extracted++;
        }
        if (extracted > 0) {
          const remaining = asteroid.remaining - extracted;
          next = {
            ...next,
            asteroids: next.asteroids.map((a) => (a.id === asteroid.id ? { ...a, remaining } : a)),
            cargo: { ...next.cargo, [asteroid.resource]: (next.cargo[asteroid.resource] ?? 0) + extracted },
          };
          events.push({ type: 'OreExtracted', resource: asteroid.resource, units: extracted, asteroid: asteroid.id });
          if (remaining === 0) {
            next = { ...next, mining: { active: false, accumulator: 0 }, target: null };
            events.push({ type: 'MiningStopped', reason: 'depleted' }, { type: 'TargetChanged', target: null });
          } else if (extracted >= space) {
            next = { ...next, mining: { active: false, accumulator: 0 } };
            events.push({ type: 'MiningStopped', reason: 'cargo-full' });
          } else {
            next = { ...next, mining: { active: true, accumulator } };
          }
        } else {
          next = { ...next, mining: { active: true, accumulator } };
        }
      }
    }
    // The jaw cutters grind a held rock into the hold (M7-WORLDBREAKER-02).
    next = stepCradle(content, next, stats, events);
  }

  // Docked, a knocked meteoroid still drifts home.
  if (next.dockedAt !== null && next.asteroids.some((a) => a.loose !== undefined)) {
    const sector = sectorOf(content, next);
    const solid = [...next.asteroids.filter((a) => a.remaining > 0 && !knocksLoose(a)), ...sector.stations.flatMap(stationCircles)];
    next = { ...next, asteroids: stepMeteoroids(next.asteroids, solid, null, 0, events).asteroids };
  }

  // Passive scanner (masterplan: 600 units): landmarks are charted the first time they come in range. A scanner that
  // reaches further (the Collector's eye, M8-ENDGAME C2) charts ruins out to its own range.
  if (next.dockedAt === null) {
    let ruinReach: number | null = null;
    for (const l of presentLandmarks(sectorOf(content, next), next)) {
      if (next.flags[`seen.${l.id}`]) continue;
      const d = Math.hypot(next.ship.x - l.x, next.ship.y - l.y);
      if (d <= SCANNER_RANGE || (l.kind === 'ruin' && d <= (ruinReach ??= Math.max(SCANNER_RANGE, shipStats(content, next).scanRange)))) {
        next = { ...next, flags: { ...next.flags, [`seen.${l.id}`]: true } };
        events.push({ type: 'Discovered', landmark: l.id });
      }
    }
    // Sigil sanctums (M7-SANCTUM-01): charted the same way; the keeper hails as you come into dock range.
    const charted = stepSanctums(sectorOf(content, next), state, next, SCANNER_RANGE, events);
    if (Object.keys(charted).length > 0) next = { ...next, flags: { ...next.flags, ...charted } };
  }

  // Heat before combat, so a hull burned out in a vent is towed by the same recovery path.
  next = stepHazards(content, state, next, events);
  next = stepBands(content, state, next, events);
  // The one enemy in the sector before combat is the one any kill or capture this tick happened to.
  const engaged = next.encounter.enemy;
  // Wild creatures come out at their nests and vault sentries at their slots before the fight is judged (M4-17b).
  next = stepNests(content, next, events);
  // Falserocks wake, latch, settle (M6-FAUNA-MIMIC).
  next = stepFalserocks(content, next, events);
  next = stepVaults(content, next, events);
  const combatFrom = events.length;
  next = stepCombat(content, next, events, sanitizeAim(input.aim), rules.keepHull);
  // PIP logs what was fought this tick (M6-SIM-01): the Workshop's battle sim plays the log back.
  next = noteFought(content, state, next, events, combatFrom);
  // The Quor chord field's news: coming into a node (src/domain/chord.ts; its effects ran inside combat and heat).
  next = stepChord(content, state, next, events);
  next = stepBoarding(content, next, events);
  // Random encounters after the fight is judged (a group cleared this tick is paid) and before missions (src/domain/random-encounters.ts).
  next = stepRandomEncounters(content, next, engaged, events, combatFrom);
  // Expeditions after combat: this tick's covered fire, overheat and losses are in (src/domain/expeditions.ts).
  next = stepExpeditions(content, next, events);
  // The allied wing likewise (M8-ENGINE): this tick's covered fire and band burns are in.
  next = stepAlliedWing(content, next, events);
  // Set pieces after combat (this tick's hits and kills are in) and before missions (an outcome counts at once).
  next = stepScenarios(content, next, events);
  next = stepContracts(content, next, events, engaged === null ? null : (content.enemies.get(engaged.def)?.faction ?? null));
  next = stepScanner(content, next, events);
  // A creature whose nodules are read and whose beacons are down calms (src/domain/parts.ts).
  next = stepPacify(content, next, events);
  next = stepFleet(content, next, events);

  // Every colony works whether the ship is near, far or docked, in claim order.
  if (next.colonies.length > 0) {
    const colonies = next.colonies.map((c) => stepColony(content, c, events));
    if (colonies.some((c, i) => c !== next.colonies[i])) {
      next = { ...next, colonies };
      if (events.some((e) => e.type === 'BatchFinished') && !next.flags['did.refine']) next = { ...next, flags: { ...next.flags, 'did.refine': true } };
    }
    next = stepTradeDocks(content, next, events);
    next = stepDrones(content, next, events);
    next = stepYards(content, next, events);
  }

  // A rock emptied by a drone stops being a target for the player too.
  if (next.target !== null && next.asteroids.some((a) => a.id === next.target && a.remaining <= 0)) {
    if (next.mining.active) {
      next = { ...next, mining: { active: false, accumulator: 0 } };
      events.push({ type: 'MiningStopped', reason: 'depleted' });
    }
    next = { ...next, target: null };
    events.push({ type: 'TargetChanged', target: null });
  }

  next = noteExpeditionEvents(content, next, events);
  next = stepMissions(content, next, events);
  // The allied wing leaves with its mission, or outside its system (M8-ENGINE).
  next = noteWingEvents(content, next, events);
  // The elective under way (M8-ENDGAME E1b, src/domain/electives.ts): after missions, before mastery reads its record.
  next = stepElective(content, next, events, 0);
  next = advanceTutorial(content, next, events);
  // The legacy record and mastery latches (M8-ENDGAME E1a, src/domain/mastery.ts): online ticks feed throughput.
  next = stepMastery(content, state, next, events, true);
  return { state: next, events };
}

/**
 * One tick of a docking or undocking sequence (M7-STATION-PILOT): the ship's pose from the sequence, the part's event
 * as it starts, and its end (docked, or the helm handed back). Nothing collides with the ship on the autopilot's path:
 * it was laid clear of the hull, and the berth itself lies inside it.
 */
function stepDocking(content: Content, state: GameState, events: GameEvent[]): GameState {
  const seq = state.docking!;
  const k = state.tick - seq.startTick;
  phaseEvents(seq, k, events);
  if (k < sequenceTicks(seq)) return { ...state, ship: sequenceShip(seq, k, state.ship) };
  if (seq.kind === 'undock') {
    events.push({ type: 'BerthCleared', station: seq.station, berth: seq.berth.id });
    return { ...state, docking: null, ship: finalShip(seq, state.ship) };
  }
  const station = sectorOf(content, state).stations.find((s) => s.id === seq.station);
  if (station === undefined) return { ...state, docking: null };
  return completeDock(content, { ...state, ship: finalShip(seq, state.ship) }, station, events);
}
