import { SIM_HZ } from './clock.ts';
import { addUnits, siteOf, storageCapacity, storageUsed, sumUnits } from './colony.ts';
import type { Content, DroneDef } from './content-types.ts';
import { quoteSell } from './market.ts';
import { rocksIn, sectorOfSite, withRocks } from './world.ts';
import { MAX_CREDITS, type AsteroidState, type DroneState, type GameEvent, type GameState } from './state.ts';

/**
 * Drone behaviour: a small state machine per drone (home -> outbound ->
 * working -> inbound -> home). Every unit a drone moves is taken from a real
 * source (rock, colony storage) and put into a real sink (colony storage,
 * station market). Pure and deterministic; runs once per fixed tick.
 */

const UNIT_THRESHOLD = 1000 * SIM_HZ;
/** A cargo drone waits for at least this share of a full load before flying. */
const MIN_LOAD_DIVISOR = 3;

export function droneCapacity(content: Content, state: GameState): number {
  if (state.colony === null) return 0;
  return state.colony.buildings.reduce((n, b) => n + content.buildings.get(b.def)!.drones, 0);
}

/** Nearest live rock of a resource to the colony; ties broken by id so the choice is stable. */
export function nearestRock(state: { readonly asteroids: readonly AsteroidState[] }, resource: string, fromX: number, fromY: number): AsteroidState | null {
  let best: AsteroidState | null = null;
  let bestD = Infinity;
  for (const a of state.asteroids) {
    if (a.resource !== resource || a.remaining <= 0) continue;
    const d = Math.hypot(a.x - fromX, a.y - fromY);
    if (d < bestD - 1e-9 || (Math.abs(d - bestD) <= 1e-9 && best !== null && a.id < best.id)) {
      best = a;
      bestD = d;
    }
  }
  return best;
}

/** Move toward a point at the drone's speed; returns the new drone and whether it arrived. */
function moveToward(d: DroneState, def: DroneDef, x: number, y: number): { drone: DroneState; arrived: boolean } {
  const dx = x - d.x;
  const dy = y - d.y;
  const dist = Math.hypot(dx, dy);
  const step = def.speed / SIM_HZ;
  if (dist <= step) return { drone: { ...d, x, y }, arrived: true };
  return { drone: { ...d, x: d.x + (dx / dist) * step, y: d.y + (dy / dist) * step, heading: Math.atan2(dx, -dy) + 0 }, arrived: false };
}

/** Point just off a rock's surface, on the side facing the colony. */
function standOff(rock: AsteroidState, homeX: number, homeY: number): { x: number; y: number } {
  const dx = homeX - rock.x;
  const dy = homeY - rock.y;
  const d = Math.hypot(dx, dy) || 1;
  return { x: rock.x + (dx / d) * (rock.radius + 6), y: rock.y + (dy / d) * (rock.radius + 6) };
}

export function stepDrones(content: Content, state: GameState, events: GameEvent[]): GameState {
  const colony = state.colony;
  if (colony === null || colony.drones.length === 0) return state;
  const site = siteOf(content, colony);
  const home = { x: site.x, y: site.y };
  // Drones work in their colony's sector, wherever the player is.
  const where = sectorOfSite(content, colony.site);
  let s = state;
  const rocks = (): readonly AsteroidState[] => rocksIn(content, s, where);

  for (let i = 0; i < colony.drones.length; i++) {
    let d = s.colony!.drones[i]!;
    const def = content.drones.get(d.def)!;
    const task = d.task;

    switch (d.phase) {
      case 'home': {
        // Anything aboard goes into storage first, whatever the task.
        if (sumUnits(d.cargo) > 0) {
          const c = s.colony!;
          const room = storageCapacity(content, c) - storageUsed(c);
          const moved: Record<string, number> = {};
          let left = room;
          for (const [id, units] of Object.entries(d.cargo).sort(([a], [b]) => a.localeCompare(b))) {
            const n = Math.min(units, left);
            if (n > 0) moved[id] = n;
            left -= n;
          }
          if (sumUnits(moved) > 0) {
            s = { ...s, colony: { ...c, storage: addUnits(c.storage, moved, 1) } };
            d = { ...d, cargo: addUnits(d.cargo, moved, -1) };
          }
          if (sumUnits(d.cargo) > 0) {
            d = { ...d, status: 'waiting-storage' };
            break;
          }
        }
        if (task === null) {
          d = { ...d, status: 'idle', rock: null };
          break;
        }
        if (task.kind === 'mine') {
          const rock = nearestRock({ asteroids: rocks() }, task.resource, home.x, home.y);
          d = rock === null ? { ...d, status: 'no-rock', rock: null } : { ...d, phase: 'outbound', status: 'outbound', rock: rock.id, accumulator: 0 };
          break;
        }
        // Cargo drone: load a worthwhile batch of the chosen goods.
        const c = s.colony!;
        const available = c.storage[task.resource] ?? 0;
        const load = Math.min(def.cargo, available);
        if (load < Math.ceil(def.cargo / MIN_LOAD_DIVISOR)) {
          d = { ...d, status: 'waiting-goods' };
          break;
        }
        s = { ...s, colony: { ...c, storage: addUnits(c.storage, { [task.resource]: load }, -1) } };
        d = { ...d, cargo: { [task.resource]: load }, phase: 'outbound', status: 'outbound' };
        break;
      }

      case 'outbound': {
        if (task === null) {
          d = { ...d, phase: 'inbound', status: 'returning' };
          break;
        }
        if (task.kind === 'mine') {
          const rock = rocks().find((a) => a.id === d.rock);
          if (!rock || rock.remaining <= 0) {
            const next = nearestRock({ asteroids: rocks() }, task.resource, home.x, home.y);
            d = next === null ? { ...d, phase: 'inbound', status: 'returning', rock: null } : { ...d, rock: next.id };
            break;
          }
          const goal = standOff(rock, home.x, home.y);
          const m = moveToward(d, def, goal.x, goal.y);
          d = m.arrived ? { ...m.drone, phase: 'working', status: 'mining', accumulator: 0 } : m.drone;
          break;
        }
        const station = content.sectors.get(where)!.stations.find((st) => st.id === task.station);
        if (!station) {
          d = { ...d, phase: 'inbound', status: 'returning' };
          break;
        }
        const m = moveToward(d, def, station.x, station.y + station.dockRadius * 0.5);
        d = m.drone;
        if (!m.arrived) break;
        // Sell everything aboard at the live price; the market moves exactly as for the player.
        const market = s.markets[station.id]!;
        let credits = s.credits;
        const stock = { ...market.stock };
        for (const [id, units] of Object.entries(d.cargo)) {
          const res = content.resources.get(id);
          const entry = station.market[id];
          if (!res || !entry || units <= 0) continue;
          const quote = quoteSell(res, { target: entry.target, stock: stock[id] ?? 0 }, units);
          if (credits + quote.total > MAX_CREDITS) continue;
          credits += quote.total;
          stock[id] = quote.stockAfter;
          d = { ...d, cargo: addUnits(d.cargo, { [id]: units }, -1) };
          events.push({ type: 'DroneSold', drone: d.id, resource: id, units, credits: quote.total });
        }
        s = { ...s, credits, markets: { ...s.markets, [station.id]: { version: market.version + 1, stock } } };
        d = { ...d, phase: 'inbound', status: 'returning' };
        break;
      }

      case 'working': {
        const rock = rocks().find((a) => a.id === d.rock);
        const space = def.cargo - sumUnits(d.cargo);
        if (task === null || task.kind !== 'mine' || !rock || rock.remaining <= 0 || space <= 0) {
          if (sumUnits(d.cargo) > 0 || task === null || task.kind !== 'mine') d = { ...d, phase: 'inbound', status: 'returning', accumulator: 0 };
          else {
            const next = nearestRock({ asteroids: rocks() }, task.resource, home.x, home.y);
            d = next === null ? { ...d, phase: 'inbound', status: 'returning', rock: null } : { ...d, phase: 'outbound', status: 'outbound', rock: next.id, accumulator: 0 };
          }
          break;
        }
        const hardness = content.resources.get(rock.resource)!.hardnessPermille;
        let acc = d.accumulator + Math.floor((def.miningRateMilli * hardness) / 1000);
        let units = 0;
        while (acc >= UNIT_THRESHOLD && units < rock.remaining && units < space) {
          acc -= UNIT_THRESHOLD;
          units++;
        }
        if (units > 0) {
          const remaining = rock.remaining - units;
          s = withRocks(s, where, rocks().map((a) => (a.id === rock.id ? { ...a, remaining } : a)));
          d = { ...d, cargo: addUnits(d.cargo, { [rock.resource]: units }, 1) };
          events.push({ type: 'DroneMined', drone: d.id, asteroid: rock.id, resource: rock.resource, units });
        }
        d = { ...d, accumulator: acc };
        if (sumUnits(d.cargo) >= def.cargo) d = { ...d, phase: 'inbound', status: 'returning', accumulator: 0 };
        break;
      }

      case 'inbound': {
        const m = moveToward(d, def, home.x, home.y);
        d = m.arrived ? { ...m.drone, phase: 'home', status: 'idle' } : m.drone;
        break;
      }
    }

    const c = s.colony!;
    s = { ...s, colony: { ...c, drones: c.drones.map((x, j) => (j === i ? d : x)) } };
  }
  return s;
}
