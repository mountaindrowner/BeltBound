import { defaultPilot } from './pilot.ts';
import type { Content } from './content-types.ts';
import { SeededRandom } from './random.ts';
import { ASTEROID_KINDS } from './sector.ts';
import { freshLegacy, NO_ELECTIVES, NO_FAUNA, NO_INDUSTRY, QUIET_SYSTEMS, STANDARD_LIVERY, type AsteroidState, type GameState, type MarketState } from './state.ts';

/** Build the initial state from content. Deterministic for a given content set. */
export function createNewGame(content: Content): GameState {
  const def = content.newGame;
  const sector = content.sectors.get(def.sector);
  if (!sector) throw new Error(`new game references unknown sector ${def.sector}`);
  const hullDef = content.hulls.get(def.hull);
  if (!hullDef) throw new Error(`new game references unknown hull ${def.hull}`);

  const asteroids = generateSectorRocks(content, sector.id);
  // The player's own RNG stream is separate from world generation.
  const rng = new SeededRandom(sector.seed);

  const markets: Record<string, MarketState> = {};
  for (const s of [...content.sectors.values()].flatMap((x) => x.stations)) {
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

  // Missions with no prerequisites are in the journal from the first moment (started quietly: no event at launch).
  const opening = [...content.missions.values()].filter((m) => m.start === 'auto' && m.requires.missions.length === 0 && m.requires.flags.length === 0 && m.startEffects.length === 0);
  const active = Object.fromEntries(opening.map((m) => [m.id, { stage: 0, counts: {}, done: [], missed: [], startedTick: 0 }]));

  return {
    schemaVersion: 39,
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
    ship: { x: sector.start.x, y: sector.start.y, vx: 0, vy: 0, heading: 0, throttle: 0, spin: 0 },
    combat: { hull: hullDef.base.hull * 1000, shield: hullDef.base.shield * 1000, lastHitTick: 0, firing: false },
    systems: QUIET_SYSTEMS,
    encounter: { enemy: null, wing: [], nextSpawnTick: null, defeated: 0, nextEnemy: 1, scripted: [] },
    scenarios: { convoys: [], defences: [], runs: [], arrivals: {} },
    boarding: null,
    contracts: { boards: {}, accepted: [], nextSerial: 1, completed: {} },
    lexicon: {},
    scanner: { readyTick: 0, deep: null, knownRocks: [], organisms: [] },
    fit,
    fitVersion: 1,
    openedSpots: [], spotFees: {}, fireModes: {}, livery: STANDARD_LIVERY,
    modules,
    nextInstance: next,
    cargo: {},
    asteroids,
    sectorRocks: {},
    markets,
    marketMemory: {},
    colonies: [],
    nextColony: 1,
    claimSlots: 1,
    dockedAt: null,
    target: null,
    mining: { active: false, accumulator: 0 },
    flags: {},
    reputation: {},
    dialogue: null,
    resolvedChoices: {},
    tutorial: { step: 0, skipped: false, lessons: [], replay: null },
    missions: { active, completed: [], pinned: opening.find((m) => m.primary)?.id ?? null },
    comms: [],
    supplies: {},
    expeditions: [],
    alliedWing: null,
    industry: NO_INDUSTRY,
    fauna: NO_FAUNA,
    vaults: [],
    messageLog: [],
    edgeRecall: null,
    docking: null,
    pilot: defaultPilot(content.pilot),
    hostileLog: [],
    // The legacy record starts with the hull you begin in (M8-ENDGAME E1a, schema 39).
    legacy: freshLegacy(0, { [def.hull]: 'start' }),
    electives: NO_ELECTIVES,
    processedCommands: [],
  };
}

/**
 * The rocks of a sector as first found: authored fixed rocks, then authored
 * clusters, then a scattered field. Depends only on content (the sector's
 * seed), so a sector looks the same on every first visit.
 */
export function generateSectorRocks(content: Content, sectorId: string): AsteroidState[] {
  return placeRocks(content, sectorId, true);
}

/**
 * The generated rocks a rebuilt station (M7-STATION-PILOT, `fieldLayout`) lifted out of its sector's field, as they were
 * placed (empty for most sectors). A save written before the rebuild still holds them; the codec drops those untouched.
 */
export function liftedRocks(content: Content, sectorId: string): AsteroidState[] {
  const sector = content.sectors.get(sectorId);
  if (!sector || !sector.stations.some((s) => s.fieldLayout !== null)) return [];
  const kept = new Set(placeRocks(content, sectorId, true).map((a) => a.id));
  return placeRocks(content, sectorId, false).filter((a) => !kept.has(a.id));
}

function placeRocks(content: Content, sectorId: string, lift: boolean): AsteroidState[] {
  const sector = content.sectors.get(sectorId);
  if (!sector) throw new Error(`unknown sector ${sectorId}`);
  const rng = new SeededRandom(sector.seed);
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
  const obstacles = [
    // A station's sprite footprint at 1x: stations were drawn larger (M6-WORLD-02, `scale`) after every field was
    // laid out round them, and the fields stay exactly where they were (saves, missions and tests name their rocks).
    // Every rock still clears the larger hull (tests/integration/stations.test.ts).
    // A sigil sanctum (M7-SANCTUM-01) came after the fields and is placed in a clear patch instead of clearing one, so
    // no field moves (tests/integration/sanctum.test.ts checks the patch is clear).
    ...sector.stations.filter((s) => s.kind !== 'sanctum').map((s) => (s.fieldLayout ?? { x: s.x, y: s.y, r: s.collisionRadius / s.scale })),
    ...sector.contacts.map((c) => ({ x: c.x, y: c.y, r: c.collisionRadius })),
    ...sector.claimSites.map((c) => ({ x: c.x, y: c.y, r: c.collisionRadius + 40 })),
    ...sector.gates.map((g) => ({ x: g.x, y: g.y, r: 70 })),
    ...sector.landmarks.map((l) => ({ x: l.x, y: l.y, r: Math.max(40, l.collisionRadius + 30) })),
  ];
  const pick = (list: readonly { resource: string; weight: number }[]): string => {
    let roll = rng.nextInt(list.reduce((n, r) => n + r.weight, 0));
    for (const r of list) {
      if (roll < r.weight) return r.resource;
      roll -= r.weight;
    }
    return list[0]!.resource;
  };
  const place = (count: number, where: () => { x: number; y: number }, resources: readonly { resource: string; weight: number }[], yieldPercent: number): void => {
    const target = asteroids.length + count;
    let attempts = 0;
    while (asteroids.length < target && attempts < count * 60) {
      attempts++;
      const kind = ASTEROID_KINDS[rng.nextInt(ASTEROID_KINDS.length)]!;
      const margin = kind.radius + 8;
      const p = where();
      // + 0 turns a rounded -0 into 0, so a rock survives a save (JSON has no -0) exactly.
      const x = Math.round(Math.max(-sector.halfWidth + margin, Math.min(sector.halfWidth - margin, p.x))) + 0;
      const y = Math.round(Math.max(-sector.halfHeight + margin, Math.min(sector.halfHeight - margin, p.y))) + 0;
      const resource = pick(resources);
      const units = sector.field.yieldMin + rng.nextInt(sector.field.yieldMax - sector.field.yieldMin + 1);
      if (Math.hypot(x - sector.start.x, y - sector.start.y) < sector.field.clearRadius + kind.radius) continue;
      if (obstacles.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + kind.radius + 60)) continue;
      if (sector.field.clearings.some((c) => Math.hypot(c.x - x, c.y - y) < c.radius + kind.radius)) continue;
      if (asteroids.some((a) => Math.hypot(a.x - x, a.y - y) < a.radius + kind.radius + 14)) continue;
      // Bigger rocks hold proportionally more; rich clusters more again.
      const sized = kind.kind === 'large' ? units * 1.6 : kind.kind === 'small' ? units * 0.6 : units;
      const amount = Math.max(1, Math.round((sized * yieldPercent) / 100));
      asteroids.push({ id: `asteroid.${String(asteroids.length).padStart(3, '0')}`, kind: kind.kind, x, y, radius: kind.radius, resource, initialYield: amount, remaining: amount });
    }
  };
  for (const c of sector.field.clusters) {
    place(c.count, () => {
      const a = rng.nextFloat() * Math.PI * 2;
      const r = Math.sqrt(rng.nextFloat()) * c.radius;
      return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
    }, c.resources, c.yieldPercent);
  }
  place(sector.field.count, () => ({ x: (rng.nextFloat() * 2 - 1) * sector.halfWidth, y: (rng.nextFloat() * 2 - 1) * sector.halfHeight }), sector.field.resources, 100);
  // A station rebuilt after its field (M7-STATION-PILOT, `fieldLayout`) keeps its approaches clear: the generated rocks
  // inside its dock reach are lifted out. Every other rock keeps its id and place; authored rocks stay where written.
  const rebuilt = sector.stations.filter((s) => s.fieldLayout !== null);
  if (lift && rebuilt.length > 0) {
    const fixed = sector.fixedAsteroids.length;
    const kept = asteroids.filter((a, i) => i < fixed || !rebuilt.some((s) => Math.hypot(a.x - s.x, a.y - s.y) < s.dockRadius + a.radius));
    asteroids.length = 0;
    asteroids.push(...kept);
  }
  // The false moon (M6-FAUNA-MIMIC, src/domain/falserocks.ts): one extra rock after the field, so no other rock's id
  // or place changes. It is drawn as a moonlet; its place is chosen clear of the field (tests/unit/falserocks.test.ts).
  const moon = content.fauna.falserocks?.moon;
  if (moon && moon.sector === sectorId) {
    asteroids.push({ id: 'asteroid.false-moon', kind: 'large', x: moon.x, y: moon.y, radius: moon.radius, resource: content.fauna.falserocks!.crust, initialYield: moon.yield, remaining: moon.yield });
  }
  return asteroids;
}
