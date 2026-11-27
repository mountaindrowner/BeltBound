import type { Content } from './content-types.ts';
import { SeededRandom } from './random.ts';
import { ASTEROID_KINDS } from './sector.ts';
import type { AsteroidState, GameState, MarketState } from './state.ts';

/** Build the initial state from content. Deterministic for a given content set. */
export function createNewGame(content: Content): GameState {
  const def = content.newGame;
  const sector = content.sectors.get(def.sector);
  if (!sector) throw new Error(`new game references unknown sector ${def.sector}`);
  const rng = new SeededRandom(sector.seed);
  const hullDef = content.hulls.get(def.hull);
  if (!hullDef) throw new Error(`new game references unknown hull ${def.hull}`);

  const radiusOf = (kind: AsteroidState['kind']): number => ASTEROID_KINDS.find((k) => k.kind === kind)!.radius;
  const asteroids: AsteroidState[] = sector.fixedAsteroids.map((a, i) => ({
    id: `asteroid.${String(i).padStart(3, '0')}`,
    kind: a.kind,
    x: a.x,
    y: a.y,
    radius: radiusOf(a.kind),
    resource: a.resource,
    initialYield: a.yield,
    remaining: a.yield,
  }));

  const obstacles = [...sector.stations.map((s) => ({ x: s.x, y: s.y, r: s.collisionRadius })), ...sector.contacts.map((c) => ({ x: c.x, y: c.y, r: c.collisionRadius })), ...sector.claimSites.map((c) => ({ x: c.x, y: c.y, r: c.collisionRadius + 40 }))];
  const totalWeight = sector.field.resources.reduce((sum, r) => sum + r.weight, 0);
  let attempts = 0;
  const wanted = sector.fixedAsteroids.length + sector.field.count;
  while (asteroids.length < wanted && attempts < sector.field.count * 60) {
    attempts++;
    const kind = ASTEROID_KINDS[rng.nextInt(ASTEROID_KINDS.length)]!;
    const margin = kind.radius + 8;
    const x = Math.round((rng.nextFloat() * 2 - 1) * (sector.halfWidth - margin));
    const y = Math.round((rng.nextFloat() * 2 - 1) * (sector.halfHeight - margin));
    let roll = rng.nextInt(totalWeight);
    let resource = sector.field.resources[0]!.resource;
    for (const r of sector.field.resources) {
      if (roll < r.weight) {
        resource = r.resource;
        break;
      }
      roll -= r.weight;
    }
    const units = sector.field.yieldMin + rng.nextInt(sector.field.yieldMax - sector.field.yieldMin + 1);
    if (Math.hypot(x - sector.start.x, y - sector.start.y) < sector.field.clearRadius + kind.radius) continue;
    if (obstacles.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + kind.radius + 60)) continue;
    if (asteroids.some((a) => Math.hypot(a.x - x, a.y - y) < a.radius + kind.radius + 14)) continue;
    // Bigger rocks hold proportionally more.
    const scaled = kind.kind === 'large' ? Math.round(units * 1.6) : kind.kind === 'small' ? Math.round(units * 0.6) : units;
    asteroids.push({ id: `asteroid.${String(asteroids.length).padStart(3, '0')}`, kind: kind.kind, x, y, radius: kind.radius, resource, initialYield: scaled, remaining: scaled });
  }

  const markets: Record<string, MarketState> = {};
  for (const s of sector.stations) {
    markets[s.id] = { version: 1, stock: Object.fromEntries(Object.entries(s.market).map(([id, m]) => [id, m.stock])) };
  }

  const modules: Record<string, string> = {};
  const fit: Record<string, string> = {};
  let next = 1;
  for (const [slot, moduleId] of Object.entries(def.fit)) {
    const instance = `module-instance.${next++}`;
    modules[instance] = moduleId;
    fit[slot] = instance;
  }

  return {
    schemaVersion: 5,
    contentVersion: def.contentVersion,
    revision: 0,
    tick: 0,
    sectorId: sector.id,
    rng: rng.getState(),
    wallClockMs: 0,
    credits: def.credits,
    hullId: def.hull,
    activeShipId: 'ship.instance.1',
    shipName: hullDef.name,
    hangar: [],
    nextShip: 2,
    ship: { x: sector.start.x, y: sector.start.y, vx: 0, vy: 0, heading: 0, throttle: 0 },
    combat: { hull: hullDef.base.hull * 1000, shield: hullDef.base.shield * 1000, lastHitTick: 0, firing: false },
    encounter: { enemy: null, nextSpawnTick: null, defeated: 0, nextEnemy: 1 },
    fit,
    fitVersion: 1,
    modules,
    nextInstance: next,
    cargo: {},
    asteroids,
    markets,
    colony: null,
    dockedAt: null,
    target: null,
    mining: { active: false, accumulator: 0 },
    flags: {},
    reputation: {},
    dialogue: null,
    resolvedChoices: {},
    tutorial: { step: 0, skipped: false },
    processedCommands: [],
  };
}
