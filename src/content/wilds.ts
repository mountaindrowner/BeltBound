import { z } from 'zod';
import type { CatalogueEntryDef, EnemyDef, FalserocksDef, FaunaDef, NestDef, ResourceDef, SectorDef, SystemDef, VaultDef } from '../domain/content-types.ts';

/**
 * content/fauna.json (the Farwatch catalogue, the nests wild creatures live at) and content/vaults.json (ancient vaults
 * navigated by ship), chapter 6's content (M4-17b). Like content/expeditions.json, a nest or a vault belongs to a
 * `system`: while that system has no sectors yet it is **dormant** (checked, but left out of the loaded content), so
 * these can be authored before Nacre's sectors exist. Once the system has sectors, every sector named must exist and
 * belong to it. Also the enemy-level checks for wildlife, constructs, limbs and the pacify route.
 */

const id = (prefix: string) => z.string().regex(new RegExp(`^${prefix}\\.[a-z0-9]+([.-][a-z0-9]+)*$`));
const slug = z.string().regex(/^[a-z0-9-]+$/);

const faunaSchema = z.strictObject({
  note: z.string().optional(),
  catalogue: z.array(
    z.strictObject({
      id: id('codex'),
      enemy: id('enemy'),
      name: z.string().min(1).max(40),
      sentient: z.boolean(),
      summary: z.string().min(1).max(200),
      heat: z.string().min(1).max(140),
      defences: z.string().min(1).max(140),
      habitat: z.string().min(1).max(100),
    }),
  ).default([]),
  nests: z.array(
    z.strictObject({
      id: id('nest'),
      name: z.string().min(1).max(40),
      system: id('system'),
      sector: id('sector'),
      x: z.number(),
      y: z.number(),
      radius: z.number().int().min(40).max(800),
      wake: z.number().int().min(200).max(2500),
      creatures: z.array(z.strictObject({ enemy: id('enemy'), count: z.number().int().min(1).max(6) })).min(1).max(3),
      regrowSeconds: z.number().int().min(10).max(1800),
    }),
  ).default([]),
  /** The Falserocks (M6-FAUNA-MIMIC, src/domain/falserocks.ts). */
  falserocks: z.strictObject({
    note: z.string().optional(),
    fromMission: id('mission'),
    crust: id('resource'),
    lurker: z.strictObject({
      enemy: id('enemy'),
      dwellRange: z.number().int().min(20).max(400),
      dwellSeconds: z.number().min(1).max(30),
      unfurlSeconds: z.number().min(0.2).max(5),
      crustPermille: z.number().int().min(0).max(1000),
      transmission: id('dialogue'),
    }),
    mites: z.strictObject({
      enemy: id('enemy'),
      count: z.number().int().min(1).max(6),
      radius: z.number().int().min(20).max(300),
      latchRange: z.number().int().min(8).max(120),
      feedSeconds: z.number().int().min(1).max(60),
      heatPerSecond: z.number().int().min(0).max(20),
      slowPermille: z.number().int().min(0).max(300),
      maxSlowPermille: z.number().int().min(0).max(700),
      maxLatched: z.number().int().min(1).max(8),
      unfurlSeconds: z.number().min(0.2).max(5),
      regrowSeconds: z.number().int().min(30).max(3600),
      transmission: id('dialogue'),
    }),
    moon: z.strictObject({
      enemy: id('enemy'),
      sector: id('sector'),
      x: z.number().int(),
      y: z.number().int(),
      radius: z.number().int().min(28).max(90),
      yield: z.number().int().min(1).max(2000),
      hits: z.number().int().min(1).max(5),
      unfurlSeconds: z.number().min(0.2).max(6),
      crustUnits: z.number().int().min(0).max(500),
      transmission: id('dialogue'),
    }).nullable(),
    sectors: z.array(z.strictObject({ sector: id('sector'), lurkers: z.number().int().min(0).max(12), beds: z.number().int().min(0).max(12) })).max(64),
  }).optional(),
});

const vaultsSchema = z.strictObject({
  note: z.string().optional(),
  vaults: z.array(
    z.strictObject({
      id: id('vault'),
      name: z.string().min(1).max(40),
      system: id('system'),
      sector: id('sector'),
      x: z.number(),
      y: z.number(),
      radius: z.number().int().min(300).max(3000),
      door: z.strictObject({ name: z.string().min(1).max(30), x: z.number(), y: z.number(), radius: z.number().int().min(20).max(200) }),
      consoles: z.array(z.strictObject({ id: slug, name: z.string().min(1).max(30), glyph: z.string().min(1).max(20), x: z.number(), y: z.number() })).min(2).max(6),
      sequence: z.array(slug).min(2).max(6),
      reach: z.number().int().min(60).max(400),
      sentries: z.array(z.strictObject({ enemy: id('enemy'), x: z.number(), y: z.number() })).max(6).default([]),
      surgeDamage: z.number().int().min(0).max(300),
      description: z.string().min(1).max(240),
      // M8-WORLD-RED: what the seal and the consoles look like; a Meridian vault's by default. Line Relay Ninety is a
      // relay with two junction buoys, not a Meridian seal.
      look: z
        .strictObject({ seal: z.string().min(1), sealOpen: z.string().min(1), console: z.string().min(1) })
        .default({ seal: 'station.meridian.vault-seal', sealOpen: 'station.meridian.vault-seal.open', console: 'station.meridian.vault-console' }),
      // M8-ENDGAME B1: sentries wake as the ship enters (default), or only after a surge (the ring's last handshake).
      wake: z.enum(['enter', 'surge']).default('enter'),
    }),
  ).default([]),
});

/** Is the entry's system built (has sectors), and are its named sectors real and in it? Errors go to `errors`. */
function liveIn(where: string, system: string, sector: string, sectors: ReadonlyMap<string, SectorDef>, systems: ReadonlyMap<string, SystemDef>, errors: string[]): SectorDef | null {
  const sys = systems.get(system);
  if (!sys) {
    errors.push(`${where}: unknown ${system}`);
    return null;
  }
  if (sys.sectors.length === 0) return null;
  const sec = sectors.get(sector);
  if (!sec) errors.push(`${where}: unknown ${sector}`);
  else if (sec.system !== system) errors.push(`${where}: ${sector} is not in ${system}`);
  return sec && sec.system === system ? sec : null;
}

const inside = (sec: SectorDef, x: number, y: number, margin: number): boolean => Math.abs(x) <= sec.halfWidth - margin && Math.abs(y) <= sec.halfHeight - margin;

/**
 * The Falserocks block: every creature is wildlife (it calms and goes home), the crust is a real resource, the false moon
 * sits inside its sector clear of stations, gates and the start, and no Falserock lives in the first field (the new-game
 * sector, where the tutorial runs).
 */
function loadFalserocks(raw: z.infer<typeof faunaSchema>['falserocks'], enemies: ReadonlyMap<string, EnemyDef>, sectors: ReadonlyMap<string, SectorDef>, systems: ReadonlyMap<string, SystemDef>, resources: ReadonlyMap<string, ResourceDef>, firstSector: string, errors: string[]): FalserocksDef | null {
  if (raw === undefined) return null;
  const where = 'fauna falserocks';
  if (!resources.has(raw.crust)) errors.push(`${where}: unknown crust ${raw.crust}`);
  const creatures: [string, string][] = [['lurker', raw.lurker.enemy], ['mites', raw.mites.enemy], ...(raw.moon ? [['moon', raw.moon.enemy] as [string, string]] : [])];
  for (const [kind, e] of creatures) {
    const def = enemies.get(e);
    if (!def) errors.push(`${where}: ${kind} fought as unknown ${e}`);
    else if (!def.creature || def.wildlife === null || def.boss !== null) errors.push(`${where}: ${e} must be a wild creature (creature, wildlife, no boss)`);
  }
  if (raw.mites.maxSlowPermille < raw.mites.slowPermille) errors.push(`${where}: mites' slow cap is below one mite's slow`);
  const seen = new Set<string>();
  const table = new Map<string, { lurkers: number; beds: number }>();
  for (const s of raw.sectors) {
    if (seen.has(s.sector)) errors.push(`${where}: ${s.sector} listed twice`);
    seen.add(s.sector);
    if (!sectors.has(s.sector)) {
      // Like a nest, an entry in a system with no sectors yet is dormant (left out); anywhere else it is an error.
      const system = systems.get(`system.${s.sector.split('.')[1] ?? ''}`);
      if (!system || system.sectors.length > 0) errors.push(`${where}: unknown ${s.sector}`);
      continue;
    }
    if (s.sector === firstSector && (s.lurkers > 0 || s.beds > 0)) errors.push(`${where}: none may live in the first field (${s.sector})`);
    table.set(s.sector, { lurkers: s.lurkers, beds: s.beds });
  }
  const moon = raw.moon;
  if (moon) {
    const sec = sectors.get(moon.sector);
    if (!sec) errors.push(`${where}: the false moon is in unknown ${moon.sector}`);
    else {
      if (moon.sector === firstSector) errors.push(`${where}: the false moon may not be in the first field`);
      if (!inside(sec, moon.x, moon.y, moon.radius + 60)) errors.push(`${where}: the false moon is outside ${moon.sector}`);
      for (const st of sec.stations) if (Math.hypot(st.x - moon.x, st.y - moon.y) < moon.radius + st.collisionRadius + (sec.threat?.safeRadius ?? 600) + 400) errors.push(`${where}: the false moon is too close to ${st.id}`);
      for (const g of sec.gates) if (Math.hypot(g.x - moon.x, g.y - moon.y) < moon.radius + 400) errors.push(`${where}: the false moon is too close to ${g.id}`);
      if (Math.hypot(sec.start.x - moon.x, sec.start.y - moon.y) < moon.radius + sec.field.clearRadius) errors.push(`${where}: the false moon sits in the arrival clearing`);
    }
  }
  return { fromMission: raw.fromMission, crust: raw.crust, lurker: raw.lurker, mites: raw.mites, moon, sectors: table };
}

export function loadFauna(raw: unknown, enemies: ReadonlyMap<string, EnemyDef>, sectors: ReadonlyMap<string, SectorDef>, systems: ReadonlyMap<string, SystemDef>, errors: string[], resources: ReadonlyMap<string, ResourceDef> = new Map(), firstSector = ''): FaunaDef {
  const parsed = faunaSchema.parse(raw ?? {});
  const catalogue = new Map<string, CatalogueEntryDef>();
  const catalogued = new Set<string>();
  for (const c of parsed.catalogue) {
    if (catalogue.has(c.id)) errors.push(`duplicate catalogue entry ${c.id}`);
    catalogue.set(c.id, c);
    const e = enemies.get(c.enemy);
    if (!e) errors.push(`${c.id}: unknown ${c.enemy}`);
    else if (!e.creature) errors.push(`${c.id}: ${c.enemy} is not a creature (the catalogue is of living things)`);
    if (catalogued.has(c.enemy)) errors.push(`${c.id}: ${c.enemy} already has an entry`);
    catalogued.add(c.enemy);
  }
  const nests = new Map<string, NestDef>();
  for (const n of parsed.nests) {
    if (nests.has(n.id)) errors.push(`duplicate nest id ${n.id}`);
    if (n.wake <= n.radius) errors.push(`${n.id}: it wakes before you reach it (wake must be wider than its radius)`);
    for (const c of n.creatures) {
      const e = enemies.get(c.enemy);
      if (!e) errors.push(`${n.id}: unknown ${c.enemy}`);
      else if (e.wildlife === null) errors.push(`${n.id}: ${c.enemy} is not wildlife`);
    }
    if (n.creatures.reduce((a, c) => a + c.count, 0) > 6) errors.push(`${n.id}: at most six creatures to a nest (the wing holds eight)`);
    const sec = liveIn(n.id, n.system, n.sector, sectors, systems, errors);
    if (sec === null) continue;
    if (!inside(sec, n.x, n.y, n.radius)) errors.push(`${n.id}: outside ${n.sector}`);
    for (const st of sec.stations) if (Math.hypot(st.x - n.x, st.y - n.y) < n.wake + (sec.threat?.safeRadius ?? 600) / 2) errors.push(`${n.id}: wakes too close to ${st.id}`);
    nests.set(n.id, n);
  }
  return { catalogue, nests, falserocks: loadFalserocks(parsed.falserocks, enemies, sectors, systems, resources, firstSector, errors) };
}

export function loadVaults(raw: unknown, enemies: ReadonlyMap<string, EnemyDef>, sectors: ReadonlyMap<string, SectorDef>, systems: ReadonlyMap<string, SystemDef>, errors: string[]): Map<string, VaultDef> {
  const parsed = vaultsSchema.parse(raw ?? {});
  const vaults = new Map<string, VaultDef>();
  const seen = new Set<string>();
  for (const v of parsed.vaults) {
    if (seen.has(v.id)) errors.push(`duplicate vault id ${v.id}`);
    seen.add(v.id);
    const ids = v.consoles.map((c) => c.id);
    if (new Set(ids).size !== ids.length) errors.push(`${v.id}: duplicate console ids`);
    // The sequence is every console once: a puzzle with one answer, and no console that can never be lit.
    if (v.sequence.length !== ids.length || [...v.sequence].sort().join() !== [...ids].sort().join()) errors.push(`${v.id}: the sequence must name every console once`);
    for (const s of v.sentries) {
      const e = enemies.get(s.enemy);
      if (!e) errors.push(`${v.id}: unknown ${s.enemy}`);
      else if (!e.construct) errors.push(`${v.id}: ${s.enemy} is not a construct (vault sentries are Meridian machines)`);
    }
    for (const c of v.consoles) {
      if (Math.hypot(c.x - v.x, c.y - v.y) > v.radius - v.reach) errors.push(`${v.id}/${c.id}: outside the vault`);
      for (const d of v.consoles) if (d.id < c.id && Math.hypot(c.x - d.x, c.y - d.y) < 2 * v.reach) errors.push(`${v.id}: ${c.id} and ${d.id} are within reach of each other (one console at a time)`);
      if (Math.hypot(c.x - v.door.x, c.y - v.door.y) < v.door.radius + 60) errors.push(`${v.id}/${c.id}: buried in the seal`);
    }
    if (Math.hypot(v.door.x - v.x, v.door.y - v.y) > v.radius) errors.push(`${v.id}: the seal is outside the vault`);
    if (v.wake === 'surge' && v.sentries.length === 0) errors.push(`${v.id}: wakes its sentries on a surge but has none`);
    const sec = liveIn(v.id, v.system, v.sector, sectors, systems, errors);
    if (sec === null) continue;
    for (const p of [v, v.door, ...v.consoles, ...v.sentries]) if (!inside(sec, p.x, p.y, 60)) errors.push(`${v.id}: a point (${p.x}, ${p.y}) is outside ${v.sector}`);
    for (const st of sec.stations) if (Math.hypot(st.x - v.x, st.y - v.y) < v.radius + (sec.threat?.safeRadius ?? 600)) errors.push(`${v.id}: overlaps ${st.id}'s safe zone`);
    vaults.set(v.id, v);
  }
  return vaults;
}

/** The MAX_WING bound (src/domain/hostiles.ts): a boss's limbs and beacons share the wing with what else comes. */
const WING = 8;

/** Enemy-level checks for chapter 6's mechanics. */
export function checkWildEnemies(enemies: ReadonlyMap<string, EnemyDef>, resources: ReadonlyMap<string, ResourceDef>, errors: string[]): void {
  for (const e of enemies.values()) {
    for (const r of Object.keys(e.spoils)) if (!resources.has(r)) errors.push(`${e.id}: leaves unknown ${r}`);
    if (e.construct && (e.creature || e.surrender !== null || e.patrol !== null || e.lure !== null)) errors.push(`${e.id}: a construct is a machine: no creature, terms, papers or lure`);
    const w = e.wildlife;
    if (w !== null) {
      if (!e.creature) errors.push(`${e.id}: wildlife is a creature`);
      if (e.boss !== null) errors.push(`${e.id}: a boss is not wildlife (it waits at a post)`);
      if (w.temper === 'swarm' && w.heat === null) errors.push(`${e.id}: a swarm is drawn by heat (needs heat)`);
      if (w.temper === 'territorial' && w.guard === 0) errors.push(`${e.id}: a territorial creature guards something (needs guard)`);
      if (w.guard >= w.leash) errors.push(`${e.id}: its leash must reach past what it guards`);
      if (w.spores !== null && e.weapon.missile === null) errors.push(`${e.id}: spores fly as bursts (its weapon needs a missile)`);
      if (e.fleeBelowPercent !== 0) errors.push(`${e.id}: wildlife goes home, it does not flee on hull (fleeBelowPercent 0)`);
    }
    if (e.parts !== null) {
      const limb = enemies.get(e.parts.enemy);
      if (e.boss === null || !e.creature) errors.push(`${e.id}: limbs belong to a creature boss`);
      if (!limb) errors.push(`${e.id}: limbs fought as unknown ${e.parts.enemy}`);
      else if (!limb.creature || limb.boss !== null || limb.wildlife !== null || limb.parts !== null) errors.push(`${e.id}: a limb is a plain creature part (no boss, wildlife or parts)`);
      if (new Set(e.parts.limbs.map((l) => l.id)).size !== e.parts.limbs.length) errors.push(`${e.id}: duplicate limb ids`);
    }
    const p = e.pacify;
    if (p !== null) {
      const beacon = enemies.get(p.beacon);
      if (e.boss === null || !e.creature) errors.push(`${e.id}: only a creature boss is pacified`);
      if (!beacon) errors.push(`${e.id}: beacons fought as unknown ${p.beacon}`);
      else if (!beacon.construct) errors.push(`${e.id}: its beacons are Meridian constructs`);
      if (new Set(p.nodules.map((n) => n.id)).size !== p.nodules.length) errors.push(`${e.id}: duplicate nodule ids`);
      if (new Set(p.beacons.map((n) => n.id)).size !== p.beacons.length) errors.push(`${e.id}: duplicate beacon ids`);
      for (const r of Object.keys(p.reward)) if (!resources.has(r)) errors.push(`${e.id}: pacify reward unknown ${r}`);
      // Masterplan 6.2: the hunt and the pacify route pay "comparable value".
      const value = (bag: Readonly<Record<string, number>>): number => Object.entries(bag).reduce((n, [r, k]) => n + k * (resources.get(r)?.referencePrice ?? 0), 0);
      const hunt = value(e.spoils);
      const calm = value(p.reward);
      if (hunt > 0 && (calm * 4 < hunt * 3 || calm * 3 > hunt * 4)) errors.push(`${e.id}: the pacify reward (${calm} Cr) and the hunt's spoils (${hunt} Cr) must be within a third of each other`);
    }
    if ((e.parts?.limbs.length ?? 0) + (p?.beacons.length ?? 0) > WING) errors.push(`${e.id}: limbs and beacons fill more than the wing holds`);
  }
}
