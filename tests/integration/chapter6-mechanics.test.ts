import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { catalogueCount, facing, sensorsFouled } from '../../src/domain/fauna.ts';
import { applyEffects, choiceBlocker, objectiveStatus } from '../../src/domain/missions.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { beaconFlag, guardingLimb, limbFlag, limbsOut, noduleTarget, partOf } from '../../src/domain/parts.ts';
import { FOCUS_RANGE } from '../../src/domain/scanner.ts';
import { NO_FAUNA, type EnemyState, type GameEvent, type GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { consoleTarget, sealedDoors, vaultOf } from '../../src/domain/vaults.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { bossFight, pacifyFight, pilot as ttkPilot, type Loadout } from '../../tools/balance/ttk.ts';
import { assertInvariants, cmd, must, openWorld, rawContent } from './helpers.ts';

/**
 * M4-17b, the mechanics chapter 6 needs (masterplan 6.1-6.3; §9 Nacre fauna, Rogue Meridian, the Glassmother): wild
 * creatures at nests (heat, nests, shells, spores, leashes, regrowth, spoils), focused scans and the Farwatch
 * catalogue, a probe rescue, the Glassmother's limbs, telegraphs, beacons and the pacify route, vaults (a scanned
 * sequence, surges, sentries down for good), the advanced lab and its chain, and schema 19. Nacre's own nests and its
 * Silent Vault are dormant until Nacre's sectors exist, so these tests run test-local nests, a probe and a vault in the
 * Shale Belt, and check the bundled Nacre entries go live against stand-in sectors.
 */

const shipped = bundledContent();
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const SECOND = 30;
const SHALE = 'sector.anchor.shale-belt';
const STATION = 'station.anchor.dock-nine';
const SHARD = 'enemy.fauna.shardling';
const RAY = 'enemy.fauna.spore-ray';
const CRAWLER = 'enemy.fauna.armored-crawler';
const GLASS = 'enemy.creature.glassmother';
const SENTRY = 'enemy.meridian.sentry';
const ENC = 'encounter.test.glassmother';
const VAULT = 'vault.test.shale';
const PROBE = 'landmark.test.probe';
const R = (r: string): string => `resource.${r}`;

type Raw = RawContent & {
  fauna: { catalogue: Record<string, unknown>[]; nests: Record<string, unknown>[] };
  vaults: { vaults: Record<string, unknown>[] };
  missions: { missions: unknown[] };
  enemies: { enemies: Record<string, unknown>[] };
  resources: { resources: Record<string, unknown>[] };
  systems: { systems: { id: string; sectors: unknown[] }[] };
  sectors: { sectors: Record<string, unknown>[] };
};

const nest = (id: string, x: number, y: number, creatures: { enemy: string; count: number }[]) => ({ id, name: id, system: 'system.anchor', sector: SHALE, x, y, radius: 200, wake: 900, creatures, regrowSeconds: 60 });
const testVault = {
  id: VAULT, name: 'Test vault', system: 'system.anchor', sector: SHALE, x: 1200, y: -500, radius: 900,
  door: { name: 'Test seal', x: 1200, y: -1100, radius: 70 },
  consoles: [
    { id: 'west', name: 'West console', glyph: 'Tide', x: 700, y: -400 },
    { id: 'east', name: 'East console', glyph: 'Ember', x: 1700, y: -400 },
    { id: 'south', name: 'South console', glyph: 'Root', x: 1200, y: 100 },
  ],
  sequence: ['east', 'south', 'west'],
  reach: 150,
  sentries: [{ enemy: SENTRY, x: 1000, y: -700 }, { enemy: SENTRY, x: 1400, y: -700 }],
  surgeDamage: 40,
  description: 'A test vault.',
};
const probeLandmark = { id: PROBE, name: 'Stranded probe', kind: 'wreck', sprite: 'wreck.union.kestrel', rotation: 0, x: -1500, y: -900, collisionRadius: 0, description: 'A Farwatch probe, adrift.', salvage: { credits: 0, cargo: { [R('farwatch-probe')]: 1 } }, rescue: { item: R('farwatch-probe'), station: STATION } };
const glassPost = { type: 'encounter', id: ENC, enemy: GLASS, sector: SHALE, x: 0, y: 900, radius: 600, hullPermille: 1000 } as const;
const testMission = {
  id: 'mission.test.ch6', chapter: 6, code: '6.9', title: 'Chapter 6 hooks (test)', giver: 'Test', summary: 'Objectives reading chapter 6.', primary: false, start: 'auto',
  requires: { missions: [], flags: ['test.ch6'] }, minutes: [1, 2],
  startEffects: [glassPost, { type: 'vault', vault: VAULT, action: 'arm' }],
  stages: [
    { id: 'survey', text: 'Survey', objectives: [
      { id: 'three', kind: 'scanOrganism', count: 3, text: 'Scan three organisms' },
      { id: 'kinds', kind: 'scanOrganism', count: 2, distinct: true, text: 'Two kinds', optional: true },
      { id: 'codex', kind: 'catalogue', count: 2, text: 'Two catalogue entries', optional: true },
      { id: 'probe', kind: 'rescue', landmark: PROBE, text: 'Rescue the probe', optional: true },
    ] },
    { id: 'glass', text: 'The Glassmother', routes: [{ id: 'hunt', text: 'Hunt' }, { id: 'calm', text: 'Calm' }], objectives: [
      { id: 'limbs', kind: 'limbs', encounter: ENC, count: 4, route: 'hunt', text: 'Break its limbs' },
      { id: 'slain', kind: 'encounter', encounter: ENC, outcome: 'destroyed', route: 'hunt', text: 'Bring it down' },
      { id: 'nodules', kind: 'nodules', encounter: ENC, count: 3, route: 'calm', text: 'Scan its nodules' },
      { id: 'beacons', kind: 'beacons', encounter: ENC, count: 3, route: 'calm', text: 'Silence the beacons' },
      { id: 'calmed', kind: 'encounter', encounter: ENC, outcome: 'pacified', route: 'calm', text: 'Calm it' },
    ] },
    { id: 'vault', text: 'The vault', objectives: [
      { id: 'two-lit', kind: 'vault', vault: VAULT, consoles: 2, text: 'Light two consoles' },
      { id: 'sentries', kind: 'sentries', vault: VAULT, count: 1, text: 'Knock out a sentry', optional: true },
      { id: 'open', kind: 'vault', vault: VAULT, text: 'Open the seal' },
    ] },
  ],
  rewards: [{ type: 'credits', amount: 1 }], rewardText: '1 Cr',
};

function variant(edit: (raw: Raw) => void = () => {}): Content {
  const raw = rawContent() as Raw;
  raw.fauna.nests.push(
    nest('nest.test.shoal', -1200, 600, [{ enemy: SHARD, count: 3 }]),
    nest('nest.test.reef', 1400, 1000, [{ enemy: RAY, count: 1 }]),
    nest('nest.test.floor', -1800, -1100, [{ enemy: CRAWLER, count: 1 }]),
  );
  raw.vaults.vaults.push(structuredClone(testVault));
  raw.sectors.sectors.find((x) => x['id'] === SHALE)!['landmarks'] = [...(raw.sectors.sectors.find((x) => x['id'] === SHALE)!['landmarks'] as unknown[]), structuredClone(probeLandmark)];
  raw.missions.missions.push(structuredClone(testMission));
  edit(raw);
  return loadContent(raw);
}
const content = variant();

/** A pilot past onboarding in the Shale Belt at (x, y), flying `fit` on a Jackal (or the starter Kestrel), raids off. */
function pilot(c: Content, x: number, y: number, fit: Record<string, string> | null = null, hull = 'hull.ragline.jackal'): GameState {
  let s = must(c, openWorld(createNewGame(c)), { type: 'SkipTutorial' });
  s = enterSector(c, s, SHALE, x, y, 0, []);
  s = { ...s, asteroids: [], sectorRocks: {}, encounter: { ...s.encounter, nextSpawnTick: null } };
  if (fit !== null) {
    const modules: Record<string, string> = {};
    const slots: Record<string, string> = {};
    Object.entries(fit).forEach(([slot, m], i) => {
      modules[`module-instance.${300 + i}`] = m;
      slots[slot] = `module-instance.${300 + i}`;
    });
    s = { ...s, hullId: hull, modules, fit: slots, fitVersion: s.fitVersion + 1 };
  }
  const stats = shipStats(c, s);
  return { ...s, combat: { hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}
const AC = 'module.weapon.autocannon-mk1';
const PL = 'module.weapon.pulse-laser-mk1';
const ION = 'module.weapon.ion-cannon-mk1';

function run(c: Content, start: GameState, ticks: number, input: (s: GameState) => { thrust: { x: number; y: number }; brake: boolean } = () => HOLD, until: (s: GameState, e: readonly GameEvent[]) => boolean = () => false): { state: GameState; events: GameEvent[] } {
  let s = start;
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    const out = stepWorld(c, s, input(s));
    s = out.state;
    events.push(...out.events);
    if (until(s, out.events)) break;
  }
  return { state: s, events };
}

const roundTrip = (c: Content, s: GameState): GameState => {
  const d = decodeSave(encodeSave(s, 9, 1), c);
  if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
  return d.value.state;
};
const inNest = (s: GameState, nestId: string): EnemyState[] => s.encounter.wing.filter((e) => e.group === `nest:${nestId}`);
/** The test floor's crawler, out and placed at (x, y) facing `heading` (a fixed geometry for range and shell tests). */
function withCrawler(c: Content, start: GameState, x = -1800, y = -1100, heading = 0): { state: GameState; crawler: EnemyState } {
  const s = run(c, start, 1).state;
  const placed = { ...s, encounter: { ...s.encounter, wing: s.encounter.wing.map((e) => (e.group === 'nest:nest.test.floor' ? { ...e, x, y, heading } : e)) } };
  return { state: placed, crawler: inNest(placed, 'nest.test.floor')[0]! };
}
const toward = (s: GameState, x: number, y: number) => {
  const dx = x - s.ship.x;
  const dy = y - s.ship.y;
  const d = Math.hypot(dx, dy) || 1;
  return { thrust: { x: dx / d, y: dy / d }, brake: false };
};
// ---------------------------------------------------------------------------------------------------

describe('Nacre fauna: wildlife at nests', () => {
  it('come out resting as you near their nest (none from far off), and settle out again once you are well away', () => {
    const far = run(content, pilot(content, 1500, -1200), 30).state;
    expect(inNest(far, 'nest.test.shoal')).toHaveLength(0);
    const near = run(content, pilot(content, -1200, 1300), 2).state;
    const school = inNest(near, 'nest.test.shoal');
    expect(school.map((e) => e.def)).toEqual([SHARD, SHARD, SHARD]);
    expect(school.every((e) => e.mode === 'idle' && Math.hypot(e.x + 1200, e.y - 600) <= 200)).toBe(true);
    // Resting creatures never fire and never come for you.
    const quiet = run(content, near, 10 * SECOND);
    expect(quiet.events.some((e) => e.type === 'ShipHit' || e.type === 'FaunaRoused')).toBe(false);
    expect(inNest(quiet.state, 'nest.test.shoal').every((e) => Math.hypot(e.x + 1200, e.y - 600) <= 260)).toBe(true);
    // Far beyond the wake they settle out (still alive: they come back when you return).
    const gone = run(content, { ...quiet.state, ship: { ...quiet.state.ship, x: 1500, y: -1200 } }, 2).state;
    expect(inNest(gone, 'nest.test.shoal')).toHaveLength(0);
    const back = run(content, { ...gone, ship: { ...gone.ship, x: -1200, y: 1300 } }, 2).state;
    expect(inNest(back, 'nest.test.shoal')).toHaveLength(3);
    assertInvariants(content, back);
  });

  it('shardlings are drawn by heat: a hot hull rouses the school, a cool one is left alone; they calm and go home when it cools', () => {
    const cool = run(content, pilot(content, -1200, 1100), 2).state;
    expect(run(content, cool, 3 * SECOND).events.some((e) => e.type === 'FaunaRoused')).toBe(false);
    // Running hot (a ship that has been firing or cutting): 45 of 100 is over the shoal's 40.
    const hot = { ...cool, systems: { ...cool.systems, heat: 45_000 } };
    const roused = run(content, hot, 2);
    expect(roused.events.filter((e) => e.type === 'FaunaRoused').map((e) => e.type === 'FaunaRoused' && e.why)).toEqual(['heat', 'heat', 'heat']);
    // They close and bite.
    const keepHot = (s: GameState): GameState => ({ ...s, systems: { ...s.systems, heat: 45_000 } });
    let s = roused.state;
    const bites: GameEvent[] = [];
    for (let i = 0; i < 8 * SECOND; i++) {
      const out = stepWorld(content, keepHot(s), HOLD);
      s = out.state;
      bites.push(...out.events);
    }
    expect(bites.some((e) => e.type === 'ShipHit')).toBe(true);
    expect(inNest(s, 'nest.test.shoal').every((e) => e.mode === 'attack' || e.mode === 'approach')).toBe(true);
    // Cool again: they calm and swim home to rest.
    const calmed = run(content, { ...s, systems: { ...s.systems, heat: 0 } }, 20 * SECOND);
    expect(calmed.events.filter((e) => e.type === 'FaunaCalmed')).toHaveLength(3);
    expect(inNest(calmed.state, 'nest.test.shoal').every((e) => e.mode === 'idle')).toBe(true);
  });

  it('never follow past their leash: a provoked creature turns for home however hard you are shot at it', () => {
    const placed = withCrawler(content, pilot(content, -1800, -980, { 'weapon-1': AC }));
    const crawler = placed.crawler;
    let s = must(content, placed.state, { type: 'SelectTarget', target: crawler.id });
    s = must(content, s, { type: 'SetFiring', firing: true });
    const shot = run(content, s, 2 * SECOND);
    expect(shot.events.some((e) => e.type === 'FaunaRoused' && e.why === 'provoked')).toBe(true);
    // Run north-east, far past its 600 leash from the nest: it goes home instead of chasing.
    const fled = run(content, { ...shot.state, combat: { ...shot.state.combat, firing: false } }, 30 * SECOND, (x) => toward(x, 600, 1400));
    expect(fled.events.some((e) => e.type === 'FaunaCalmed')).toBe(true);
    const home = inNest(fled.state, 'nest.test.floor');
    for (const e of home) expect(Math.hypot(e.x + 1800, e.y + 1100)).toBeLessThanOrEqual(content.enemies.get(CRAWLER)!.wildlife!.leash + 40);
  });

  it('a docile crawler is harmless until shot; a territorial spore ray rises when you come near its reef', () => {
    // Beside the crawler, cool and peaceful: nothing happens.
    const beside = run(content, pilot(content, -1800, -900), 15 * SECOND);
    expect(beside.events.some((e) => e.type === 'FaunaRoused' || e.type === 'ShipHit')).toBe(false);
    // The reef: outside its guard the ray rests; inside, it rises to defend the nest.
    const outside = run(content, pilot(content, 1400, 1000 - 800), 3 * SECOND);
    expect(outside.events.some((e) => e.type === 'FaunaRoused')).toBe(false);
    const inside = run(content, pilot(content, 1400, 1000 - 500), 2);
    expect(inside.events.find((e) => e.type === 'FaunaRoused')).toMatchObject({ def: RAY, why: 'nest' });
  });

  it('a crawler\'s shell turns fire on its front arc (kinetic cracks it open); its flank takes the full hit; it turns too slowly to stop you getting round', () => {
    const def = content.enemies.get(CRAWLER)!;
    const base = run(content, pilot(content, -1800, -980, { 'weapon-1': PL }), 2).state;
    const facingNorth = (x: GameState): GameState => ({ ...x, encounter: { ...x.encounter, wing: x.encounter.wing.map((e) => (e.group === 'nest:nest.test.floor' ? { ...e, x: -1800, y: -1100, heading: 0, mode: 'attack' as const, provokedTick: x.tick } : e)) } });
    // A second of fire: at least one pulse-laser shot (cadence 20 ticks since M6-COMBAT-01), and half a second more for
    // it to get there (M7-COMBAT-PROJECTILES).
    const volley = (x: number, y: number, fit: Record<string, string>, ticks = SECOND + 15): { body: number; cracked: boolean } => {
      let s = run(content, pilot(content, x, y, fit), 1).state;
      s = facingNorth(s);
      const crawler = inNest(s, 'nest.test.floor')[0]!;
      s = must(content, s, { type: 'SelectTarget', target: crawler.id });
      s = must(content, s, { type: 'SetFiring', firing: true });
      const out = run(content, s, ticks);
      const after = out.state.encounter.wing.find((e) => e.id === crawler.id);
      return { body: def.hull * 1000 - (after?.hull ?? 0), cracked: out.events.some((e) => e.type === 'ShellCracked') };
    };
    expect(facing({ x: 0, y: 0, heading: 0 }, def.wildlife!.shell!.frontDegrees, 0, -100)).toBe(true);
    expect(facing({ x: 0, y: 0, heading: 0 }, def.wildlife!.shell!.frontDegrees, 0, 100)).toBe(false);
    // A laser from in front: a sliver gets through, the shell holds. The same laser from behind lands in full.
    const front = volley(-1800, -1100 - 110, { 'weapon-1': PL });
    const behind = volley(-1800, -1100 + 110, { 'weapon-1': PL });
    expect(front.cracked).toBe(false);
    expect(behind.body).toBeGreaterThan(front.body * 5);
    // Autocannons crack it from the front, and then the body is open. (Astern of the ship: before M6-HARDPOINTS-01 two of
    // the Jackal's three autocannons bore there, its side guns; now both of its two starboard guns do.)
    const cracked = volley(-1800, -1100 - 110, { 'weapon-1': AC, 'weapon-2': AC }, 3 * SECOND);
    expect(cracked.cracked).toBe(true);
    // Its turn rate: it cannot face a ship that circles it at speed.
    expect(def.wildlife!.shell!.turnDegreesPerSecond).toBeLessThan(90);
    expect(inNest(base, 'nest.test.floor')).toHaveLength(1);
  });

  it('spore bursts cling: they burn over time, foul the scanner (no pulse, no deep scan) and wash off in a dock; point defence can shoot them down', () => {
    let s = run(content, pilot(content, 1400, 1000 - 400), 2).state;
    let hit: GameEvent | undefined;
    for (let i = 0; i < 20 * SECOND && !hit; i++) {
      const out = stepWorld(content, s, HOLD);
      s = out.state;
      hit = out.events.find((e) => e.type === 'SporesHit');
    }
    expect(hit).toBeDefined();
    expect(sensorsFouled(s)).toBe(true);
    expect(applyCommand(content, { ...s, scanner: { ...s.scanner, readyTick: 0 } }, cmd({ type: 'ScanPulse' }))).toMatchObject({ ok: false, code: 'fouled' });
    // It burns on its own for its seconds, shields first, with no gun firing at you.
    const before = s.combat.shield + s.combat.hull;
    const away = { ...s, encounter: { ...s.encounter, wing: [] }, ship: { ...s.ship, x: -2000, y: -1500 } };
    const burned = run(content, away, 3 * SECOND).state;
    expect(burned.combat.shield + burned.combat.hull).toBeLessThan(before);
    const out = run(content, burned, 10 * SECOND);
    expect(out.events.some((e) => e.type === 'SporesCleared' && e.reason === 'burned-out')).toBe(true);
    expect(sensorsFouled(out.state)).toBe(false);
    // Docked: washed off at once.
    const docked = must(content, must(content, { ...s, sectorId: 'sector.anchor.dock-nine', encounter: { ...s.encounter, wing: [] }, asteroids: [], ship: { ...s.ship, x: 0, y: -40 } }, { type: 'Dock', station: STATION }), { type: 'SkipDocking' });
    const washed = run(content, docked, 1);
    expect(washed.events).toContainEqual({ type: 'SporesCleared', reason: 'docked' });
    expect(washed.state.systems.spores).toEqual({ untilTick: 0, sensorsUntilTick: 0, milliPerTick: 0 });
    // Point defence treats a spore burst like any missile.
    const pd = run(content, pilot(content, 1400, 600, { 'weapon-1': AC, 'utility-1': 'module.defence.point-defence' }), 20 * SECOND);
    expect(pd.events.some((e) => e.type === 'MissileIntercepted')).toBe(true);
  });

  it('kills leave biomass and chitin (hold first, the rest paid at reference); the nest is one short until it regrows; a grazer costs a little Farwatch standing, nothing else does', () => {
    const placed = withCrawler(content, pilot(content, -1800, -980, { 'weapon-1': AC, 'weapon-2': AC }));
    const crawler = placed.crawler;
    let s = must(content, placed.state, { type: 'SelectTarget', target: crawler.id });
    s = must(content, s, { type: 'SetFiring', firing: true });
    const kill = run(content, s, 60 * SECOND, () => HOLD, (_x, e) => e.some((y) => y.type === 'EnemyDestroyed'));
    expect(kill.events).toContainEqual({ type: 'SpoilsTaken', enemy: crawler.id, resource: R('chitin'), units: 2, credits: 0 });
    expect(kill.state.cargo[R('chitin')]).toBe(2);
    expect(kill.state.fauna.nests['nest.test.floor']).toEqual({ lost: 1, regrowTick: expect.any(Number) as number });
    expect(kill.state.reputation['faction.farwatch']).toBe(-1);
    expect(kill.events.some((e) => e.type === 'EnemyDestroyed' && e.bounty === 0)).toBe(true);
    // Nothing comes back out until it regrows (60 s of active time here)...
    const soon = run(content, kill.state, 10 * SECOND).state;
    expect(inNest(soon, 'nest.test.floor')).toHaveLength(0);
    const later = run(content, soon, 55 * SECOND).state;
    expect(later.fauna.nests['nest.test.floor']).toBeUndefined();
    expect(inNest(later, 'nest.test.floor')).toHaveLength(1);
    // A full hold: the chitin's worth in credits instead (never lost).
    let full = withCrawler(content, pilot(content, -1800, -980, { 'weapon-1': AC, 'weapon-2': AC })).state;
    full = { ...full, cargo: { [R('ferrite-ore')]: shipStats(content, full).cargoCapacity } };
    full = must(content, full, { type: 'SelectTarget', target: inNest(full, 'nest.test.floor')[0]!.id });
    full = must(content, full, { type: 'SetFiring', firing: true });
    const paid = run(content, full, 60 * SECOND, () => HOLD, (_x, e) => e.some((y) => y.type === 'SpoilsTaken'));
    expect(paid.events.find((e) => e.type === 'SpoilsTaken')).toMatchObject({ units: 0, credits: 2 * 80 });
    assertInvariants(content, paid.state);
  });
});

describe('organism scanning and the Farwatch catalogue', () => {
  it('a focused scan reads a creature (catalogued the first time ever); each creature once a visit; too far, fouled or docked is refused', () => {
    let s = run(content, pilot(content, -1200, 1000), 2).state;
    const [a, b] = inNest(s, 'nest.test.shoal');
    s = must(content, s, { type: 'SelectTarget', target: a!.id });
    s = must(content, s, { type: 'StartDeepScan' });
    const first = run(content, s, 2 * SECOND + 1);
    expect(first.events).toContainEqual({ type: 'OrganismScanned', enemy: a!.id, def: SHARD, entry: 'codex.shardling', first: true });
    expect(first.events).toContainEqual({ type: 'Catalogued', entry: 'codex.shardling', count: 1 });
    expect(first.state.flags['codex.shardling']).toBe(true);
    expect(applyCommand(content, first.state, cmd({ type: 'StartDeepScan' }))).toMatchObject({ ok: false, code: 'nothing-to-learn' });
    // Another of the same kind: read, not catalogued again.
    let t = must(content, first.state, { type: 'SelectTarget', target: b!.id });
    t = must(content, t, { type: 'StartDeepScan' });
    const second = run(content, t, 2 * SECOND + 1);
    expect(second.events).toContainEqual({ type: 'OrganismScanned', enemy: b!.id, def: SHARD, entry: 'codex.shardling', first: false });
    expect(second.events.some((e) => e.type === 'Catalogued')).toBe(false);
    expect(catalogueCount(content, second.state)).toBe(1);
    // Out of focus range.
    const far = run(content, pilot(content, -1200, 600 + FOCUS_RANGE + 250), 2).state;
    const target = inNest(far, 'nest.test.shoal')[0]!;
    const away = must(content, far, { type: 'SelectTarget', target: target.id });
    expect(applyCommand(content, away, cmd({ type: 'StartDeepScan' }))).toMatchObject({ ok: false, code: 'out-of-range', detail: 'too far: get within 600' });
    // Fouled by spores.
    const fouled = { ...s, systems: { ...s.systems, spores: { untilTick: s.tick + 60, sensorsUntilTick: s.tick + 90, milliPerTick: 100 } } };
    expect(applyCommand(content, { ...fouled, scanner: { ...fouled.scanner, deep: null } }, cmd({ type: 'StartDeepScan' }))).toMatchObject({ ok: false, code: 'fouled' });
    // A scan in progress breaks when spores land.
    const broken = run(content, { ...s, systems: { ...s.systems, spores: { untilTick: s.tick + 60, sensorsUntilTick: s.tick + 90, milliPerTick: 1 } } }, 1);
    expect(broken.events).toContainEqual({ type: 'DeepScanBroken', target: a!.id, reason: 'fouled' });
  });

  it('objectives count organisms scanned (and distinct kinds), catalogue entries, and a catalogue requirement says what is missing', () => {
    let s = run(content, pilot(content, -1200, 1000), 2).state;
    s = { ...s, flags: { ...s.flags, 'test.ch6': true as const } };
    s = run(content, s, 1).state;
    expect(s.missions.active['mission.test.ch6']).toBeDefined();
    const def = content.missions.get('mission.test.ch6')!;
    const status = (id: string) => objectiveStatus(content, s, s.missions.active['mission.test.ch6']!, def.stages[0]!.objectives.find((o) => o.id === id)!);
    const school = inNest(s, 'nest.test.shoal');
    for (const [i, e] of school.entries()) {
      s = must(content, s, { type: 'SelectTarget', target: e.id });
      s = must(content, s, { type: 'StartDeepScan' });
      s = run(content, s, 2 * SECOND + 1).state;
      if (i === 1) {
        // Two shardlings: two organisms, but one kind and one catalogue entry.
        expect(status('three')).toMatchObject({ done: false, have: 2, need: 3 });
        expect(status('kinds')).toMatchObject({ done: false, have: 1, need: 2 });
        expect(status('codex')).toMatchObject({ done: false, have: 1, need: 2 });
      }
    }
    // Three shardlings make three organisms: the stage's required objective is done (the optional ones are missed).
    expect(s.missions.active['mission.test.ch6']!.stage).toBe(1);
    expect(s.missions.active['mission.test.ch6']!.missed).toEqual(['kinds', 'codex', 'probe']);
    expect(choiceBlocker(content, s, [{ type: 'catalogue', count: 3, text: 'Dr. Quill wants three species' }])).toBe('Dr. Quill wants three species (1/3 catalogued)');
    const shared = applyEffects(content, s, [{ type: 'catalogue', entry: 'codex.spore-ray' }, { type: 'catalogue', entry: 'codex.comet-maw' }], []);
    expect(choiceBlocker(content, shared, [{ type: 'catalogue', count: 3, text: 'x' }])).toBeNull();
  });
});

describe('the stranded probe', () => {
  it('is salvaged aboard as quest cargo (it needs the space), cannot be sold, survives a tow, and is handed over at its station', () => {
    let s = pilot(content, -1500, -860);
    const full = { ...s, cargo: { [R('ferrite-ore')]: shipStats(content, s).cargoCapacity } };
    expect(applyCommand(content, full, cmd({ type: 'Salvage', landmark: PROBE }))).toMatchObject({ ok: false, code: 'cargo-full' });
    s = must(content, s, { type: 'Salvage', landmark: PROBE });
    expect(s.cargo[R('farwatch-probe')]).toBe(1);
    // Aboard, the probe has left the world (M4-17c: it is the thing itself, not a wreck to strip), so a second try finds nothing.
    expect(applyCommand(content, s, cmd({ type: 'Salvage', landmark: PROBE }))).toMatchObject({ ok: false, code: 'unknown-landmark' });
    // Towed home after a beating: the probe is protected cargo and arrives with you.
    const beaten = run(content, { ...s, combat: { ...s.combat, hull: 1, shield: 0 }, systems: { ...s.systems, spores: { untilTick: s.tick + 100, sensorsUntilTick: s.tick + 100, milliPerTick: 1000 } } }, 3);
    expect(beaten.events.some((e) => e.type === 'ShipDisabled')).toBe(true);
    expect(beaten.events).toContainEqual({ type: 'Rescued', landmark: PROBE, station: STATION, item: R('farwatch-probe') });
    expect(beaten.state.flags[`rescued.${PROBE}`]).toBe(true);
    expect(beaten.state.cargo[R('farwatch-probe')]).toBeUndefined();
    // No market anywhere buys it (it can never be sold for credits).
    expect([...content.sectors.values()].some((x) => x.stations.some((st) => st.market[R('farwatch-probe')] !== undefined))).toBe(false);
    // Docking hands it over just the same, once.
    const t = { ...s, sectorId: 'sector.anchor.dock-nine', asteroids: [], ship: { ...s.ship, x: 0, y: -40 } };
    const docked = applyCommand(content, must(content, t, { type: 'Dock', station: STATION }), cmd({ type: 'SkipDocking' }));
    if (!docked.ok) throw new Error(docked.detail);
    expect(docked.value.events.filter((e) => e.type === 'Rescued')).toHaveLength(1);
    expect(docked.value.state.cargo[R('farwatch-probe')]).toBeUndefined();
    const again = must(content, must(content, must(content, must(content, docked.value.state, { type: 'Undock' }), { type: 'SkipDocking' }), { type: 'Dock', station: STATION }), { type: 'SkipDocking' });
    expect(again.flags[`rescued.${PROBE}`]).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------------

/** Armed and engaged: the Glassmother at its post (0, 900) in the Shale Belt, the ship 300 south of it. */
function engaged(c: Content, fit: Record<string, string> = { 'weapon-1': AC, 'weapon-2': AC }): GameState {
  let s = pilot(c, 0, 1250, fit);
  s = applyEffects(c, s, [glassPost], []);
  s = run(c, s, 2).state;
  expect(s.encounter.enemy?.def).toBe(GLASS);
  return s;
}
const limbIds = (s: GameState): string[] => limbsOut(s, s.encounter.enemy!.id).map((e) => partOf(e.group)!.part).sort();
const beaconsIn = (s: GameState): EnemyState[] => s.encounter.wing.filter((e) => e.group?.startsWith('beacon:') === true);

describe('the Glassmother: limbs, telegraphs, beacons', () => {
  it('engages with its four armoured limbs on its body and the three Meridian beacons of its arena in the wing, all at their content offsets', () => {
    const s = engaged(content);
    const boss = s.encounter.enemy!;
    const def = content.enemies.get(GLASS)!;
    expect(limbIds(s)).toEqual(['aft-left', 'aft-right', 'fore-left', 'fore-right']);
    for (const l of limbsOut(s, boss.id)) {
      const at = def.parts!.limbs.find((x) => x.id === partOf(l.group)!.part)!;
      const c = Math.cos(boss.heading);
      const sn = Math.sin(boss.heading);
      expect(l.x).toBeCloseTo(boss.x + at.x * c - at.y * sn, 3);
      expect(l.y).toBeCloseTo(boss.y + at.x * sn + at.y * c, 3);
    }
    expect(beaconsIn(s).map((e) => [e.x, e.y])).toEqual(def.pacify!.beacons.map((b) => [glassPost.x + b.x, glassPost.y + b.y]));
    // Limbs ride along as it moves.
    const later = run(content, s, 3 * SECOND).state;
    const b2 = later.encounter.enemy!;
    const fl = limbsOut(later, b2.id).find((e) => partOf(e.group)!.part === 'fore-left')!;
    expect(Math.hypot(fl.x - b2.x, fl.y - b2.y)).toBeCloseTo(Math.hypot(58, 40), 3);
  });

  it('guards its core while a limb stands: guns aimed at the core strike the nearest limb; a broken limb is a flag that survives a retreat', () => {
    let s = engaged(content);
    const boss = s.encounter.enemy!;
    s = must(content, s, { type: 'SelectTarget', target: boss.id });
    s = must(content, s, { type: 'SetFiring', firing: true });
    const guard = guardingLimb(s, boss.id)!;
    // Close on the guarding limb, as the target card says.
    const fight = run(content, s, 25 * SECOND, (x) => {
      const l = guardingLimb(x, boss.id);
      return l && Math.hypot(l.x - x.ship.x, l.y - x.ship.y) > 120 ? toward(x, l.x, l.y) : HOLD;
    }, (_x, e) => e.some((y) => y.type === 'LimbBroken'));
    const broke = fight.events.find((e) => e.type === 'LimbBroken');
    expect(broke).toMatchObject({ encounter: ENC, broken: 1, of: 4 });
    const broken = broke?.type === 'LimbBroken' ? broke.limb : '';
    expect(fight.state.flags[limbFlag(ENC, broken)]).toBe(true);
    expect(['fore-left', 'fore-right', 'aft-left', 'aft-right']).toContain(partOf(guard.group)!.part);
    // The core itself did not lose a point to the guns while limbs stood (they struck limbs).
    expect(fight.state.encounter.enemy!.hull).toBe(boss.hull);
    // Retreat past the leash: it withdraws with its parts; back again, the broken limb stays broken.
    const away = run(content, { ...fight.state, combat: { ...fight.state.combat, firing: false } }, 40 * SECOND, (x) => toward(x, 0, -1500), (x) => x.encounter.enemy === null);
    expect(away.state.encounter.enemy).toBeNull();
    expect(away.state.encounter.wing.filter((e) => partOf(e.group) !== null)).toHaveLength(0);
    const back = run(content, { ...away.state, ship: { ...away.state.ship, x: 0, y: 1250, vx: 0, vy: 0 } }, 2).state;
    expect(limbIds(back)).toHaveLength(3);
    expect(limbIds(back)).not.toContain(broken);
  });

  it('missiles at a guarded core glance off (only the core pass gets through); a beacon standing makes it more dangerous', () => {
    const s = engaged(content);
    const def = content.enemies.get(GLASS)!;
    expect(def.parts!.corePassPermille).toBeLessThan(200);
    // Agitation: three beacons up, +100 each; every one down calms that much.
    const before = run(content, s, 1).state;
    expect(beaconsIn(before)).toHaveLength(3);
    const noBeacons = { ...before, flags: { ...before.flags, [beaconFlag(ENC, 'west')]: true as const, [beaconFlag(ENC, 'east')]: true as const, [beaconFlag(ENC, 'south')]: true as const } };
    const hurt = (x: GameState): number => {
      const out = run(content, { ...x, systems: { ...x.systems, phase: { untilTick: 0, readyTick: 0 } } }, 20 * SECOND, () => HOLD);
      return x.combat.hull + x.combat.shield - out.state.combat.hull - out.state.combat.shield;
    };
    expect(hurt(before)).toBeGreaterThan(hurt(noBeacons));
  });

  it('telegraphs three stages (chorus, lunge, shatter) as its core falls, each with its own words', () => {
    const def = content.enemies.get(GLASS)!;
    expect(def.boss!.phases.map((p) => [p.id, p.belowPermille])).toEqual([['chorus', 1000], ['lunge', 650], ['shatter', 300]]);
    expect(def.boss!.phases.every((p) => p.telegraph.length > 0 && p.rhythm.charge >= 30)).toBe(true);
    expect(def.boss!.phases[1]!.ram).not.toBeNull();
  });

  it('the hunt: limbs, then the core, in 5-8 minutes with the chapter 6 fit; it falls (destroyed, a win) and leaves its chitin', { timeout: 30_000 }, () => {
    // M6-HARDPOINTS-01: on a Jackal with its extra spot opened (owner: upgraded for a fee, M6-HARDPOINTS-02), the ion
    // there (its old third mount); the chapter 4-6 player the boss windows are measured with.
    const l: Loadout = { id: 't', chapter: 6, hull: 'hull.ragline.jackal', fit: { 'weapon-1': AC, 'weapon-2': 'module.weapon.railgun-mk1', 'extra-1': ION, 'utility-1': 'module.defence.thermal-sink', 'utility-2': 'module.defence.shield-booster', 'utility-3': 'module.defence.armour-tile' }, extraSpots: ['extra-1'] };
    const events: GameEvent[] = [];
    const p = ttkPilot(shipped, l)!; // opens extra-1 with the real OpenExtraSpot command at Dock Nine
    expect(p.openedSpots).toEqual(['extra-1']);
    const r = bossFight(shipped, p, GLASS, 14, 0.3, (_t, _s, e) => events.push(...e));
    // Masterplan §9: a boss runs 5-8 minutes (tools/balance/ttk.ts measures every fit; this is the chapter 6 baseline).
    expect(r.minutes).toBeGreaterThanOrEqual(5);
    expect(r.minutes).toBeLessThanOrEqual(8);
    expect(events.filter((e) => e.type === 'LimbBroken')).toHaveLength(4);
    expect(events).toContainEqual({ type: 'EncounterResolved', encounter: 'encounter.ttk-boss', outcome: 'destroyed' });
    expect(events.filter((e) => e.type === 'SpoilsTaken').map((e) => e.type === 'SpoilsTaken' && e.resource)).toEqual([R('chitin')]);
  });
});

describe('the Glassmother: the pacify route', () => {
  it('nodules ring only while it chimes: a focused scan holds between chimes and needs its seconds of ringing; out of focus range is refused', () => {
    let s = engaged(content);
    const nodule = noduleTarget(ENC, 'heart');
    s = must(content, s, { type: 'SelectTarget', target: nodule });
    s = must(content, s, { type: 'StartDeepScan' });
    const def = content.enemies.get(GLASS)!;
    const need = def.pacify!.resonanceSeconds * SECOND;
    // Hold close: it takes more than `need` ticks of time (it rings only in the charge of each cycle) and then it is read.
    const out = run(content, s, 60 * SECOND, (x) => (Math.hypot(x.encounter.enemy!.x - x.ship.x, x.encounter.enemy!.y - x.ship.y) > 300 ? toward(x, x.encounter.enemy!.x, x.encounter.enemy!.y) : HOLD), (_x, e) => e.some((y) => y.type === 'NoduleScanned'));
    const read = out.events.find((e) => e.type === 'NoduleScanned');
    expect(read).toMatchObject({ encounter: ENC, nodule: 'heart', scanned: 1, of: 3 });
    expect(out.state.tick - s.tick).toBeGreaterThan(need);
    expect(out.state.flags[`nodule.${ENC}.heart`]).toBe(true);
    expect(applyCommand(content, out.state, cmd({ type: 'StartDeepScan' }))).toMatchObject({ ok: false, code: 'nothing-to-learn' });
  });

  it('every nodule read and every beacon down: it calms (pacified, not a win), leaves no chitin but research samples of comparable value, and its parts go', () => {
    let s = engaged(content);
    s = { ...s, flags: { ...s.flags, [`nodule.${ENC}.crown`]: true as const, [`nodule.${ENC}.heart`]: true as const, [`nodule.${ENC}.tail`]: true as const, [beaconFlag(ENC, 'west')]: true as const, [beaconFlag(ENC, 'east')]: true as const } };
    // The last beacon: knocked dark by ion fire, it is down for good (a construct does not reboot).
    const last = beaconsIn(s).find((e) => partOf(e.group)!.part === 'south')!;
    s = must(content, s, { type: 'SelectTarget', target: last.id });
    s = must(content, s, { type: 'SetFiring', firing: true });
    const out = run(content, s, 90 * SECOND, (x) => {
      const b = beaconsIn(x).find((e) => partOf(e.group)?.part === 'south');
      return b && Math.hypot(b.x - x.ship.x, b.y - x.ship.y) > 130 ? toward(x, b.x, b.y) : HOLD;
    }, (_x, e) => e.some((y) => y.type === 'EncounterResolved'));
    expect(out.events.find((e) => e.type === 'BeaconDown')).toMatchObject({ encounter: ENC, beacon: 'south', down: 3, of: 3 });
    expect(out.events).toContainEqual({ type: 'EncounterResolved', encounter: ENC, outcome: 'pacified' });
    const f = out.state.flags;
    expect([f[`pacified.${ENC}`], f[`won.${ENC}`], f[`destroyed.${ENC}`]]).toEqual([true, undefined, undefined]);
    const samples = out.events.filter((e) => e.type === 'SpoilsTaken');
    expect(samples.map((e) => e.type === 'SpoilsTaken' && e.resource)).toEqual([R('research-sample')]);
    expect(out.state.encounter.enemy).toBeNull();
    expect(out.state.encounter.wing.filter((e) => partOf(e.group) !== null)).toHaveLength(0);
    // Comparable value (masterplan 6.2): the hunt's chitin and the calm route's samples within a third of each other.
    const def = content.enemies.get(GLASS)!;
    const worth = (bag: Readonly<Record<string, number>>): number => Object.entries(bag).reduce((n, [r, k]) => n + k * content.resources.get(r)!.referencePrice, 0);
    expect(worth(def.pacify!.reward)).toBe(worth(def.spoils));
    assertInvariants(content, out.state);
  });

  it('the pacify pilot calms it in the real simulation without ever shooting it', { timeout: 30_000 }, () => {
    const l: Loadout = { id: 't', chapter: 6, hull: 'hull.ragline.jackal', fit: { 'weapon-1': ION, 'weapon-2': ION, 'extra-1': AC, 'utility-1': 'module.defence.thermal-sink', 'utility-2': 'module.defence.shield-booster', 'utility-3': 'module.defence.armour-tile' }, extraSpots: ['extra-1'] };
    const r = pacifyFight(shipped, ttkPilot(shipped, l)!, GLASS); // extra-1 opened with the real command
    expect(r.outcome).toBe('pacified');
    expect(r.minutes).toBeGreaterThan(2);
    expect(r.minutes).toBeLessThan(8);
  });

  it('either way the stage completes by its route, with equal campaign access (the same next stage)', () => {
    const hunted = { ...engaged(content), flags: { ...engaged(content).flags, 'test.ch6': true as const } };
    let s = run(content, hunted, 1).state;
    s = { ...s, missions: { ...s.missions, active: { ...s.missions.active, 'mission.test.ch6': { ...s.missions.active['mission.test.ch6']!, stage: 1, counts: {}, done: [] } } } };
    const hunt = run(content, { ...s, flags: { ...s.flags, ...Object.fromEntries(['fore-left', 'fore-right', 'aft-left', 'aft-right'].map((l) => [limbFlag(ENC, l), true as const])), [`destroyed.${ENC}`]: true as const, [`won.${ENC}`]: true as const } }, 1);
    expect(hunt.events).toContainEqual({ type: 'MissionRouteTaken', mission: 'mission.test.ch6', stage: 'glass', route: 'hunt' });
    const calm = run(content, { ...s, flags: { ...s.flags, [`nodule.${ENC}.crown`]: true as const, [`nodule.${ENC}.heart`]: true as const, [`nodule.${ENC}.tail`]: true as const, [beaconFlag(ENC, 'west')]: true as const, [beaconFlag(ENC, 'east')]: true as const, [beaconFlag(ENC, 'south')]: true as const } }, 2);
    expect(calm.events).toContainEqual({ type: 'MissionRouteTaken', mission: 'mission.test.ch6', stage: 'glass', route: 'calm' });
    expect(hunt.state.missions.active['mission.test.ch6']!.stage).toBe(2);
    expect(calm.state.missions.active['mission.test.ch6']!.stage).toBe(2);
  });
});

// ---------------------------------------------------------------------------------------------------

/** In the test vault's south-west, armed (the mission's start effect). */
function inVault(c: Content, x = 1200, y = -300, fit: Record<string, string> = { 'weapon-1': ION, 'weapon-2': ION }): GameState {
  let s = pilot(c, x, y, fit);
  s = applyEffects(c, s, [{ type: 'vault', vault: VAULT, action: 'arm' }], []);
  return run(c, s, 1).state;
}
const sentries = (s: GameState): EnemyState[] => s.encounter.wing.filter((e) => e.group?.startsWith(`vault:${VAULT}:`) === true);
const route = (c: Content, s: GameState, console: string) => applyCommand(c, s, cmd({ type: 'RouteVaultPower', vault: VAULT, console }));

describe('the vault: consoles, the scanned sequence, sentries', () => {
  it('is armed by an effect; its sentries hold their slots while you are inside and leave when you go; its seal is solid until it opens', () => {
    const s = inVault(content);
    expect(vaultOf(s, VAULT)).toEqual({ id: VAULT, status: 'armed', lit: [], surges: 0, down: [] });
    expect(sentries(s).map((e) => [e.def, e.x, e.y])).toEqual([[SENTRY, 1000, -700], [SENTRY, 1400, -700]]);
    expect(sealedDoors(content, s)).toEqual([{ x: 1200, y: -1100, radius: 70 }]);
    // The seal blocks the ship.
    const pushed = run(content, { ...s, ship: { ...s.ship, x: 1200, y: -1000 } }, 2 * SECOND, () => ({ thrust: { x: 0, y: -1 }, brake: false })).state;
    expect(Math.hypot(pushed.ship.x - 1200, pushed.ship.y + 1100)).toBeGreaterThanOrEqual(70);
    const left = run(content, { ...s, ship: { ...s.ship, x: -1500, y: 1400 } }, 1).state;
    expect(sentries(left)).toHaveLength(0);
    // Sentries fire on a ship in range (survive or disable them).
    const shot = run(content, { ...s, ship: { ...s.ship, x: 1000, y: -450 } }, 6 * SECOND);
    expect(shot.events.some((e) => e.type === 'ShipHit')).toBe(true);
  });

  it('routes power only from within reach of a console, never docked or elsewhere; replaying a command id changes nothing', () => {
    const s = inVault(content);
    expect(route(content, s, 'east')).toMatchObject({ ok: false, code: 'cannot-route', detail: 'Fly within 150 of the East console' });
    expect(route(content, s, 'north')).toMatchObject({ ok: false, detail: 'No such console' });
    expect(applyCommand(content, s, cmd({ type: 'RouteVaultPower', vault: 'vault.test.nowhere', console: 'east' }))).toMatchObject({ ok: false, detail: 'No vault answers here' });
    const near = { ...s, ship: { ...s.ship, x: 1700, y: -330 } };
    const c = cmd({ type: 'RouteVaultPower', vault: VAULT, console: 'east' });
    const once = applyCommand(content, near, c);
    if (!once.ok) throw new Error(once.detail);
    expect(once.value.events).toContainEqual({ type: 'VaultConsolePowered', vault: VAULT, console: 'east', lit: 1, of: 3 });
    expect(applyCommand(content, once.value.state, c)).toMatchObject({ ok: true, value: { duplicate: true } });
    expect(route(content, once.value.state, 'east')).toMatchObject({ ok: false, detail: 'The East console is already lit' });
  });

  it('a deep scan of a console reveals its place; the wrong console surges (dark, sentries rebooted, a jolt) and a retry works at once, however many times', () => {
    let s = inVault(content, 700, -300);
    s = must(content, s, { type: 'SelectTarget', target: consoleTarget(VAULT, 'west') });
    s = must(content, s, { type: 'StartDeepScan' });
    const scanned = run(content, s, 2 * SECOND + 1);
    expect(scanned.events).toContainEqual({ type: 'GlyphRevealed', vault: VAULT, console: 'west', place: 3 });
    expect(scanned.state.flags[`revealed.${VAULT}.west`]).toBe(true);
    // Wrong: west is third. A surge, then again, then the right order.
    let t = scanned.state;
    for (let i = 1; i <= 3; i++) {
      const r = route(content, t, 'west');
      if (!r.ok) throw new Error(r.detail);
      expect(r.value.events).toContainEqual({ type: 'VaultSurge', vault: VAULT, console: 'west', surges: i });
      t = r.value.state;
      expect(vaultOf(t, VAULT)).toMatchObject({ lit: [], surges: i, down: [] });
      expect(t.combat.hull).toBeGreaterThan(0);
    }
    t = must(content, { ...t, ship: { ...t.ship, x: 1700, y: -330 } }, { type: 'RouteVaultPower', vault: VAULT, console: 'east' });
    // A surge after some progress: everything goes dark again (it never locks).
    const reset = must(content, { ...t, ship: { ...t.ship, x: 700, y: -330 } }, { type: 'RouteVaultPower', vault: VAULT, console: 'west' });
    expect(vaultOf(reset, VAULT)!.lit).toEqual([]);
    let u = must(content, { ...reset, ship: { ...reset.ship, x: 1700, y: -330 } }, { type: 'RouteVaultPower', vault: VAULT, console: 'east' });
    u = must(content, { ...u, ship: { ...u.ship, x: 1200, y: 30 } }, { type: 'RouteVaultPower', vault: VAULT, console: 'south' });
    const open = applyCommand(content, { ...u, ship: { ...u.ship, x: 700, y: -330 } }, cmd({ type: 'RouteVaultPower', vault: VAULT, console: 'west' }));
    if (!open.ok) throw new Error(open.detail);
    expect(open.value.events).toContainEqual({ type: 'VaultOpened', vault: VAULT });
    const opened = open.value.state;
    expect(vaultOf(opened, VAULT)).toMatchObject({ status: 'open', lit: ['east', 'south', 'west'] });
    expect(opened.flags[`opened.${VAULT}`]).toBe(true);
    expect(sentries(opened)).toHaveLength(0);
    expect(sealedDoors(content, opened)).toEqual([]);
    expect(route(content, opened, 'west')).toMatchObject({ ok: false, detail: 'The Test vault is already open' });
    // Open, its sentries never come back.
    expect(sentries(run(content, opened, 2).state)).toHaveLength(0);
  });

  it('a sentry EMP\'d dark stays down (Meridian cores do not reboot) until a surge; destroyed ones too; objectives count them', () => {
    let s = inVault(content, 1000, -570);
    const target = sentries(s)[0]!;
    s = must(content, s, { type: 'SelectTarget', target: target.id });
    s = must(content, s, { type: 'SetFiring', firing: true });
    const out = run(content, s, 60 * SECOND, () => HOLD, (_x, e) => e.some((y) => y.type === 'SentryDown'));
    const down = out.events.find((e) => e.type === 'SentryDown');
    expect(down).toMatchObject({ vault: VAULT, slot: 0, down: 1, of: 2 });
    expect(vaultOf(out.state, VAULT)!.down).toEqual([0]);
    // Leave and come back: only the other one stands.
    const away = run(content, { ...out.state, ship: { ...out.state.ship, x: -1500, y: 1400 }, combat: { ...out.state.combat, firing: false } }, 1).state;
    const back = run(content, { ...away, ship: { ...away.ship, x: 1200, y: -300 } }, 1).state;
    expect(sentries(back).map((e) => sentryOfSlot(e))).toEqual([1]);
    // A surge reboots it.
    const surged = must(content, { ...back, ship: { ...back.ship, x: 700, y: -330 } }, { type: 'RouteVaultPower', vault: VAULT, console: 'west' });
    expect(vaultOf(surged, VAULT)!.down).toEqual([]);
    expect(sentries(run(content, { ...surged, ship: { ...surged.ship, x: 1200, y: -300 } }, 1).state)).toHaveLength(2);
  });

  it('vault objectives: consoles lit at once (latched), sentries knocked out, the seal opened; a vault can be stood down', () => {
    let s: GameState = { ...inVault(content), flags: { ...inVault(content).flags, 'test.ch6': true as const } };
    s = run(content, s, 1).state;
    s = { ...s, missions: { ...s.missions, active: { ...s.missions.active, 'mission.test.ch6': { ...s.missions.active['mission.test.ch6']!, stage: 2, counts: {}, done: [] } } } };
    const def = content.missions.get('mission.test.ch6')!;
    const status = (x: GameState, id: string) => objectiveStatus(content, x, x.missions.active['mission.test.ch6']!, def.stages[2]!.objectives.find((o) => o.id === id)!);
    s = must(content, { ...s, ship: { ...s.ship, x: 1700, y: -330 } }, { type: 'RouteVaultPower', vault: VAULT, console: 'east' });
    expect(status(s, 'two-lit')).toMatchObject({ done: false, have: 1, need: 2 });
    // A surge sets it back (nothing lit), then two in a row latch it.
    s = must(content, { ...s, ship: { ...s.ship, x: 700, y: -330 } }, { type: 'RouteVaultPower', vault: VAULT, console: 'west' });
    expect(status(s, 'two-lit')).toMatchObject({ done: false, have: 0, need: 2 });
    s = must(content, { ...s, ship: { ...s.ship, x: 1700, y: -330 } }, { type: 'RouteVaultPower', vault: VAULT, console: 'east' });
    s = must(content, { ...s, ship: { ...s.ship, x: 1200, y: 30 } }, { type: 'RouteVaultPower', vault: VAULT, console: 'south' });
    expect(s.missions.active['mission.test.ch6']!.done).toContain('two-lit');
    expect(status(s, 'open')).toMatchObject({ done: false });
    s = must(content, { ...s, ship: { ...s.ship, x: 700, y: -330 } }, { type: 'RouteVaultPower', vault: VAULT, console: 'west' });
    // Opened: the stage completes (the optional sentry objective is missed) and the mission with it.
    expect(s.missions.completed).toContain('mission.test.ch6');
    const stood = applyEffects(content, inVault(content), [{ type: 'vault', vault: VAULT, action: 'stop' }], []);
    expect(vaultOf(stood, VAULT)).toBeNull();
    expect(sentries(stood)).toHaveLength(0);
  });
});
const sentryOfSlot = (e: EnemyState): number => Number(e.group!.slice(e.group!.lastIndexOf(':') + 1));

// ---------------------------------------------------------------------------------------------------

describe('the advanced lab and its chain', () => {
  const LAB = 'building.industry.advanced-lab';
  const CHEM = 'building.industry.chemical-plant';
  function colony(flags: string[], storage: Record<string, number>): GameState {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = { ...s, credits: 50_000, flags: { ...s.flags, 'licence.chemical': true, ...Object.fromEntries(flags.map((f) => [f, true as const])) }, ship: { ...s.ship, x: 660, y: -380 } };
    s = must(content, s, { type: 'Claim', site: 'site.anchor.first-claim' });
    s = { ...s, colonies: [{ ...s.colonies[0]!, storage: { ...s.colonies[0]!.storage, ...storage } }] };
    return s;
  }
  it('costs 9,000 Cr, 20 alloy and 4 shield coils, draws 30 power, and needs the lab plan', () => {
    const def = content.buildings.get(LAB)!;
    expect(def).toMatchObject({ cost: { credits: 9000, materials: { [R('alloy-plates')]: 20, [R('shield-coil')]: 4 } }, power: -30, machine: 'lab', requires: { flag: 'blueprint.plan.building.advanced-lab' } });
    const locked = colony([], { [R('alloy-plates')]: 20, [R('shield-coil')]: 4 });
    expect(applyCommand(content, locked, cmd({ type: 'Build', def: LAB, socket: 1 }))).toMatchObject({ ok: false });
    const built = must(content, colony(['blueprint.plan.building.advanced-lab'], { [R('alloy-plates')]: 20, [R('shield-coil')]: 4 }), { type: 'Build', def: LAB, socket: 1 });
    expect(built.colonies[0]!.buildings.some((b) => b.def === LAB)).toBe(true);
    expect(built.credits).toBe(50_000 - 9000);
  });

  it('bio-gel (chemical plant, the bio-gel plan), then adaptive plates and relic cores (the lab; relic cores need the relic plan): the masterplan recipes, run end to end', () => {
    expect(content.recipes.get('recipe.bio-gel')).toMatchObject({ machine: 'chemical', seconds: 25, inputs: { [R('biomass')]: 3, [R('coolant')]: 1 }, outputs: { [R('bio-gel')]: 2 }, requires: { flag: 'blueprint.plan.recipe.bio-gel' } });
    expect(content.recipes.get('recipe.adaptive-plate')).toMatchObject({ machine: 'lab', seconds: 45, inputs: { [R('chitin')]: 2, [R('alloy-plates')]: 2, [R('bio-gel')]: 1 }, outputs: { [R('adaptive-plate')]: 2 } });
    expect(content.recipes.get('recipe.relic-core')).toMatchObject({ machine: 'lab', seconds: 60, inputs: { [R('relic-fragment')]: 3, [R('optical-lattice')]: 2, [R('power-core')]: 1 }, outputs: { [R('relic-core')]: 1 }, requires: { flag: 'blueprint.plan.recipe.relic-core' } });
    const store = { [R('alloy-plates')]: 24, [R('shield-coil')]: 4, [R('ferrite-plates')]: 12, [R('glass')]: 4, [R('biomass')]: 6, [R('coolant')]: 2, [R('chitin')]: 2, [R('relic-fragment')]: 3, [R('optical-lattice')]: 2, [R('power-core')]: 1 };
    // Power: three solar arrays (+60) carry the lab (30) and the plant (15).
    let t = colony(['blueprint.plan.building.advanced-lab'], store);
    for (const socket of [0, 1, 2]) t = must(content, t, { type: 'Build', def: 'building.power.solar-array', socket });
    t = must(content, t, { type: 'Build', def: CHEM, socket: 3 });
    t = must(content, t, { type: 'Build', def: LAB, socket: 4 });
    const chem = t.colonies[0]!.buildings.find((b) => b.def === CHEM)!;
    const lab = t.colonies[0]!.buildings.find((b) => b.def === LAB)!;
    expect(applyCommand(content, t, cmd({ type: 'SetRecipe', building: chem.id, recipe: 'recipe.bio-gel' }))).toMatchObject({ ok: false });
    expect(applyCommand(content, t, cmd({ type: 'SetRecipe', building: lab.id, recipe: 'recipe.relic-core' }))).toMatchObject({ ok: false });
    t = { ...t, flags: { ...t.flags, 'blueprint.plan.recipe.bio-gel': true, 'blueprint.plan.recipe.relic-core': true } };
    t = must(content, t, { type: 'SetRecipe', building: chem.id, recipe: 'recipe.bio-gel' });
    const gel = run(content, t, 26 * SECOND).state;
    expect(gel.colonies[0]!.storage[R('bio-gel')]).toBe(2);
    let plates = must(content, gel, { type: 'SetRecipe', building: lab.id, recipe: 'recipe.adaptive-plate' });
    const made = run(content, plates, 46 * SECOND);
    expect(made.events.some((e) => e.type === 'BatchFinished' && e.recipe === 'recipe.adaptive-plate')).toBe(true);
    expect(made.state.colonies[0]!.storage[R('adaptive-plate')]).toBe(2);
    plates = must(content, made.state, { type: 'SetRecipe', building: lab.id, recipe: 'recipe.relic-core' });
    const core = run(content, plates, 61 * SECOND).state;
    expect(core.colonies[0]!.storage[R('relic-core')]).toBe(1);
    assertInvariants(content, core);
  });
});

// ---------------------------------------------------------------------------------------------------

describe('content validation of the chapter 6 hooks', () => {
  const bad = (edit: (raw: Raw) => void): (() => Content) => () => variant(edit);
  const enemy = (raw: Raw, id: string): Record<string, unknown> => raw.enemies.enemies.find((e) => e['id'] === id)!;
  it('wildlife, constructs, limbs and the pacify route are checked', () => {
    expect(bad((r) => { enemy(r, SHARD)['creature'] = false; })).toThrow(/wildlife is a creature/);
    expect(bad((r) => { (enemy(r, SHARD)['wildlife'] as Record<string, unknown>)['heat'] = null; })).toThrow(/a swarm is drawn by heat/);
    expect(bad((r) => { (enemy(r, RAY)['wildlife'] as Record<string, unknown>)['guard'] = 0; })).toThrow(/needs guard/);
    expect(bad((r) => { (enemy(r, RAY)['wildlife'] as Record<string, unknown>)['leash'] = 500; })).toThrow(/leash must reach past/);
    // (A gun that is not a missile states its accuracy, M6-COMBAT-04.)
    expect(bad((r) => { Object.assign(enemy(r, RAY)['weapon'] as Record<string, unknown>, { missile: null, accuracyPermille: 750 }); })).toThrow(/spores fly as bursts/);
    expect(bad((r) => { enemy(r, SENTRY)['construct'] = false; })).toThrow(/capture gives unknown nothing|not a construct/);
    expect(bad((r) => { enemy(r, SENTRY)['creature'] = true; })).toThrow(/a construct is a machine/);
    expect(bad((r) => { (enemy(r, GLASS)['parts'] as Record<string, unknown>)['enemy'] = SHARD; })).toThrow(/a limb is a plain creature part/);
    expect(bad((r) => { (enemy(r, GLASS)['pacify'] as Record<string, unknown>)['beacon'] = SHARD; })).toThrow(/its beacons are Meridian constructs/);
    expect(bad((r) => { (enemy(r, GLASS)['pacify'] as Record<string, unknown>)['reward'] = { [R('research-sample')]: 2 }; })).toThrow(/within a third of each other/);
    expect(bad((r) => { (enemy(r, GLASS)['spoils'] as Record<string, unknown>)[R('nothing')] = 1; })).toThrow(/leaves unknown resource\.nothing/);
  });

  it('nests, vaults, the catalogue, the rescue and every new objective are checked', () => {
    expect(bad((r) => { r.fauna.nests.push(nest('nest.test.bad', 0, 0, [{ enemy: SENTRY, count: 1 }])); })).toThrow(/is not wildlife/);
    expect(bad((r) => { r.fauna.nests.push({ ...nest('nest.test.bad', 0, 0, [{ enemy: SHARD, count: 1 }]), radius: 300, wake: 250 }); })).toThrow(/wake must be wider|wakes before/);
    expect(bad((r) => { r.fauna.nests.push(nest('nest.test.bad', 9000, 0, [{ enemy: SHARD, count: 1 }])); })).toThrow(/outside sector\.anchor\.shale-belt/);
    expect(bad((r) => { r.fauna.catalogue.push({ ...r.fauna.catalogue[0]!, id: 'codex.sentry', enemy: SENTRY }); })).toThrow(/is not a creature/);
    expect(bad((r) => { r.vaults.vaults.find((v) => v['id'] === VAULT)!['sequence'] = ['east', 'east', 'west']; })).toThrow(/the sequence must name every console once/);
    expect(bad((r) => { r.vaults.vaults.find((v) => v['id'] === VAULT)!['sentries'] = [{ enemy: SHARD, x: 1000, y: -700 }]; })).toThrow(/is not a construct/);
    expect(bad((r) => { (r.vaults.vaults.find((v) => v['id'] === VAULT)!['consoles'] as Record<string, unknown>[])[0]!['x'] = 1650; })).toThrow(/within reach of each other/);
    expect(bad((r) => { const p = r.resources.resources.find((x) => x['id'] === R('farwatch-probe'))!; p['protected'] = false; })).toThrow(/must be protected quest cargo/);
    const mission = (r: Raw): { stages: { objectives: Record<string, unknown>[] }[]; startEffects: Record<string, unknown>[] } => r.missions.missions.find((m) => (m as { id: string }).id === 'mission.test.ch6') as never;
    expect(bad((r) => { mission(r).stages[1]!.objectives[0]!['count'] = 5; })).toThrow(/has 4 limbs/);
    expect(bad((r) => { mission(r).stages[2]!.objectives[0]!['consoles'] = 5; })).toThrow(/has 3 consoles/);
    expect(bad((r) => { mission(r).startEffects = [glassPost]; })).toThrow(/no effect arms vault\.test\.shale/);
    expect(bad((r) => { mission(r).stages[0]!.objectives[3]!['landmark'] = 'landmark.anchor.nowhere'; })).toThrow(/has nothing to rescue/);
    expect(bad((r) => { mission(r).stages[0]!.objectives[1]!['count'] = 9; })).toThrow(/asks for 9 species/);
    expect(bad((r) => { mission(r).stages[0]!.objectives.push({ id: 'x', kind: 'scanOrganism', enemy: SENTRY, count: 1, text: 'x', optional: true }); })).toThrow(/has no catalogue entry/);
    expect(bad((r) => { mission(r).stages[0]!.objectives.push({ id: 'x', kind: 'catalogue', count: 1, entries: ['codex.nothing'], text: 'x', optional: true }); })).toThrow(/unknown codex\.nothing/);
  });

  it('the bundled content: the catalogue (five of the masterplan\'s six), and Nacre\'s nests and Silent Vault live on the built Nacre (M4-17a)', () => {
    // M6-FAUNA-MIMIC added the three Falserocks: eight, past the masterplan's six (DECISIONS, "Falserocks").
    expect([...shipped.fauna.catalogue.values()].map((c) => [c.enemy, c.sentient])).toEqual([[SHARD, false], [RAY, false], [CRAWLER, false], [GLASS, false], ['enemy.creature.comet-maw', false], ['enemy.fauna.lurker', false], ['enemy.fauna.pebble-mite', false], ['enemy.fauna.false-moon', false]]);
    // M8-ENDGAME C2: the spore ray that shadows the grazing floor's school (Song of the Nursery) is its own nest there.
    expect([...shipped.fauna.nests.keys()].sort()).toEqual(['nest.nacre.farwatch-reef', 'nest.nacre.farwatch-shoal', 'nest.nacre.nursery-grazing', 'nest.nacre.nursery-ray']);
    const vault = shipped.vaults.get('vault.nacre.silent')!;
    expect(vault).toMatchObject({ sector: 'sector.nacre.silent-vault', sequence: ['south-east', 'north', 'south-west'] });
    // The vault sits on the Nave M4-17a built: each console in one of its alcoves, the seal on the sealed Heart.
    const sector = shipped.sectors.get('sector.nacre.silent-vault')!;
    const clearing = (id: string) => sector.field.clearings.find((c) => c.id === id)!;
    const alcoves = ['clearing.vault-console-a', 'clearing.vault-console-b', 'clearing.vault-console-c'].map(clearing);
    for (const c of vault.consoles) expect(alcoves.some((a) => Math.hypot(a.x - c.x, a.y - c.y) < a.radius), `${c.id} stands in an alcove`).toBe(true);
    const heart = sector.landmarks.find((l) => l.id === 'landmark.vault-heart')!;
    expect([vault.door.x, vault.door.y]).toEqual([heart.x, heart.y]);
    const nave = clearing('clearing.vault-nave');
    for (const t of vault.sentries) expect(Math.hypot(t.x - nave.x, t.y - nave.y), 'sentries stand in the Nave').toBeLessThan(nave.radius);
  });
});

// ---------------------------------------------------------------------------------------------------

describe('save schema 19', () => {
  it('a v18 save written by the e4a81f6 build (chapter 5 done, a chemical plant mid-batch, a missile raider\'s missile in the air) loads with no nests, vaults or spores, every missile a missile, and plays on', () => {
    const text = readFileSync('tests/fixtures/save-v18-chapter5-done-missile-raider-in-flight.json', 'utf8').trim();
    const raw = JSON.parse(JSON.parse(text).payload) as { schemaVersion: number; ship: { x: number; y: number }; systems: { missiles: Record<string, unknown>[] } };
    expect(raw.schemaVersion).toBe(18);
    expect(raw.systems.missiles.length).toBeGreaterThan(0);
    const d = decodeSave(text, shipped);
    if (!d.ok) throw new Error(d.detail);
    const s = d.value.state;
    expect(s.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(SAVE_SCHEMA_VERSION).toBe(39);
    expect(s.edgeRecall).toBeNull();
    expect(s.messageLog).toEqual([]);
    expect(s.fauna).toEqual(NO_FAUNA);
    expect(s.vaults).toEqual([]);
    expect(s.scanner.organisms).toEqual([]);
    expect(s.systems.spores).toEqual({ untilTick: 0, sensorsUntilTick: 0, milliPerTick: 0 });
    expect(s.systems.missiles.map((m) => m.spores)).toEqual(raw.systems.missiles.map(() => null));
    // v22 (M6-WORLD-SCALE): the ship is at the same place in the doubled sector; the missile kept its offset from it.
    expect([s.ship.x, s.ship.y]).toEqual([raw.ship.x * 2, raw.ship.y * 2]);
    expect(s.systems.missiles.map((m) => ({ ...m, spores: undefined }))).toEqual(raw.systems.missiles.map((m) => ({ ...m, x: (m['x'] as number) + raw.ship.x, y: (m['y'] as number) + raw.ship.y, spores: undefined })));
    expect(s.flags['unlock.nacre']).toBe(true);
    // The fight goes on (the missile lands or is shot down) and the plant finishes its batch.
    const out = run(shipped, s, 20 * SECOND);
    expect(out.events.some((e) => e.type === 'MissileHit' || e.type === 'MissileIntercepted')).toBe(true);
    expect(out.events.some((e) => e.type === 'BatchFinished')).toBe(true);
    assertInvariants(shipped, out.state);
  });

  it('saves mid-boss (limbs broken, beacons, a nodule scan holding) and mid-vault (a console lit, a sentry down, spores burning) round-trip exactly and play on identically', () => {
    let boss = engaged(content);
    boss = { ...boss, flags: { ...boss.flags, [limbFlag(ENC, 'aft-left')]: true as const, [beaconFlag(ENC, 'west')]: true as const } };
    boss = must(content, boss, { type: 'SelectTarget', target: noduleTarget(ENC, 'crown') });
    boss = run(content, boss, 3 * SECOND).state;
    expect(roundTrip(content, boss)).toEqual(boss);
    const a = run(content, boss, 10 * SECOND).state;
    const b = run(content, roundTrip(content, boss), 10 * SECOND).state;
    expect(b).toEqual(a);
    let vault = inVault(content, 1700, -330);
    vault = must(content, vault, { type: 'RouteVaultPower', vault: VAULT, console: 'east' });
    vault = { ...vault, vaults: vault.vaults.map((v) => ({ ...v, down: [1] })), encounter: { ...vault.encounter, wing: vault.encounter.wing.filter((e) => sentryOfSlot(e) !== 1) }, systems: { ...vault.systems, spores: { untilTick: vault.tick + 90, sensorsUntilTick: vault.tick + 120, milliPerTick: 100 } } };
    expect(roundTrip(content, vault)).toEqual(vault);
    expect(run(content, roundTrip(content, vault), 5 * SECOND).state).toEqual(run(content, vault, 5 * SECOND).state);
    // A nest one short, mid-regrowth.
    const nestSave = { ...pilot(content, 0, 0), fauna: { ...NO_FAUNA, nests: { 'nest.test.floor': { lost: 1, regrowTick: 900 } } } };
    expect(roundTrip(content, nestSave).fauna).toEqual(nestSave.fauna);
  });

  it('refuses saves whose chapter 6 state does not add up', () => {
    const s = inVault(content, 1700, -330);
    const bad = (patch: (x: GameState) => GameState): ReturnType<typeof decodeSave> => decodeSave(encodeSave(patch(s), 3, 1), content);
    expect(bad((x) => ({ ...x, vaults: [{ id: VAULT, status: 'armed', lit: ['west'], surges: 0, down: [] }] }))).toMatchObject({ ok: false, detail: `vault ${VAULT} is inconsistent` });
    expect(bad((x) => ({ ...x, vaults: [{ id: VAULT, status: 'open', lit: ['east'], surges: 0, down: [] }] }))).toMatchObject({ ok: false, detail: `vault ${VAULT} is inconsistent` });
    expect(bad((x) => ({ ...x, vaults: [{ id: VAULT, status: 'armed', lit: [], surges: 0, down: [4] }] }))).toMatchObject({ ok: false });
    expect(bad((x) => ({ ...x, vaults: [{ id: 'vault.test.nowhere', status: 'armed', lit: [], surges: 0, down: [] }] }))).toMatchObject({ ok: false, code: 'unknown-content' });
    expect(bad((x) => ({ ...x, fauna: { ...NO_FAUNA, nests: { 'nest.test.floor': { lost: 3, regrowTick: 0 } } } }))).toMatchObject({ ok: false, detail: 'nest nest.test.floor is inconsistent' });
    expect(bad((x) => ({ ...x, fauna: { ...NO_FAUNA, nests: { 'nest.test.nowhere': { lost: 1, regrowTick: 0 } } } }))).toMatchObject({ ok: false, code: 'unknown-content' });
    expect(bad((x) => ({ ...x, systems: { ...x.systems, spores: { untilTick: x.tick + 10, sensorsUntilTick: 0, milliPerTick: 0 } } }))).toMatchObject({ ok: false, detail: 'spores are inconsistent' });
    expect(bad((x) => ({ ...x, scanner: { ...x.scanner, organisms: ['enemy.instance.99999'] } }))).toMatchObject({ ok: false, detail: 'scanned creatures are inconsistent' });
    expect(bad((x) => ({ ...x, encounter: { ...x.encounter, wing: x.encounter.wing.map((e) => ({ ...e, group: 'vault:vault.test.nowhere:0' })) } }))).toMatchObject({ ok: false, detail: 'a wing ship without its flagship or set piece' });
  });
});

describe('determinism and invalid input', () => {
  it('the same seed and the same commands give the same state through a fight with the Glassmother, its limbs and beacons, then a spore ray\'s reef', () => {
    const fixed = (s: GameState, id: string, body: Parameters<typeof cmd>[0]): GameState => {
      const r = applyCommand(content, s, { ...cmd(body), id });
      if (!r.ok) throw new Error(r.detail);
      return r.value.state;
    };
    const play = (): GameState => {
      let s = engaged(content);
      s = fixed(s, 'det.1', { type: 'SelectTarget', target: s.encounter.enemy!.id });
      s = fixed(s, 'det.2', { type: 'SetFiring', firing: true });
      s = run(content, s, 20 * SECOND).state;
      s = run(content, { ...s, ship: { ...s.ship, x: 1400, y: 500 } }, 15 * SECOND).state;
      return s;
    };
    // The helper names its setup commands uniquely per run (helpers.ts cmd); everything else must match exactly.
    const one = play();
    const two = play();
    expect(one.processedCommands.slice(-2)).toEqual(['det.1', 'det.2']);
    expect({ ...one, processedCommands: [] }).toEqual({ ...two, processedCommands: [] });
    expect(one.encounter.wing.length).toBeGreaterThan(0);
  });

  it('refuses malformed chapter 6 commands and leaves the state untouched', () => {
    const s = inVault(content, 1700, -330);
    for (const body of [{ type: 'RouteVaultPower', vault: 7, console: 'east' }, { type: 'RouteVaultPower', vault: VAULT }, { type: 'RouteVaultPower', vault: VAULT, console: null }] as never[]) {
      const r = applyCommand(content, s, cmd(body));
      expect(r.ok).toBe(false);
    }
    expect(applyCommand(content, s, cmd({ type: 'SelectTarget', target: noduleTarget(ENC, 'crown') }))).toMatchObject({ ok: false, code: 'unknown-target' });
    expect(applyCommand(content, s, cmd({ type: 'SelectTarget', target: consoleTarget(VAULT, 'nowhere') }))).toMatchObject({ ok: false, code: 'unknown-target' });
  });
});
