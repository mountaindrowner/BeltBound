import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { hullReach } from '../../src/domain/docking.ts';
import { applyEffects } from '../../src/domain/missions.ts';
import { generateSectorRocks } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { vaultOf } from '../../src/domain/vaults.ts';
import { gateOpen } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { GATEWATCH, GATEWATCH_DOCK, GATEWATCH_HULL, GATEWATCH_KIT, gatewatchBerths } from '../../src/render/ports/gatewatch.ts';
import { STATION_KITS, kitBerths, kitSprites } from '../../src/render/station-life.ts';
import { buildArt, SCRIPT_PORTRAITS } from '../../tools/art/lib/build.ts';
import { ARCHIVIST_EXPRESSIONS, ARCHIVIST_PORTRAIT, archivistImages, MACHINE_PORTRAIT } from '../../tools/art/lib/machine-portrait.ts';
import { Palette } from '../../tools/art/lib/palette.ts';
import { talkFrameProblems } from '../../tools/art/lib/talk-frames.ts';
import { cmd, must } from './helpers.ts';
import { content, everyBerthLeaves, everyClassDocks, flying, lampsOffStructure, room, station } from './port-checks.ts';

/**
 * M8-WORLD-TERMINUS (docs/design/campaign-ch7-8-2026-12.md T3): the Terminus world. Three sectors behind the Silent
 * Vault's lane (the Broken Gate with the Choir's camp Gatewatch, the Archive, the Heart Chamber), their gates, the
 * Heart's vault, the Guardian's loader checks, exotic matter and its cutter, Gatewatch as a port for every class, and
 * Archivist-7's code-drawn portrait. The missions, contacts and lines came with T6b (tests/integration/chapter8.test.ts).
 */

const BROKEN = 'sector.terminus.broken-gate';
const ARCHIVE = 'sector.terminus.archive';
const HEART = 'sector.terminus.heart-chamber';
const VAULT_SECTOR = 'sector.nacre.silent-vault';
const GW = 'station.terminus.gatewatch';
const GUARDIAN = 'enemy.meridian.guardian';
const HEART_VAULT = 'vault.terminus.heart';
const art = buildArt();
const gw = station(BROKEN, GW);

/** In `sectorId` at the gate `gateId`'s ring with fuel aboard and the flags given. */
function atGate(sectorId: string, gateId: string, flags: Record<string, true>): GameState {
  const g = content.sectors.get(sectorId)!.gates.find((x) => x.id === gateId)!;
  const s = flying(sectorId, 'hull.union.mule', g.x, g.y);
  return { ...s, flags: { ...s.flags, ...flags }, cargo: { ...s.cargo, 'resource.fuel-cell': 4 } };
}
const jump = (s: GameState, gate: string) => applyCommand(content, s, cmd({ type: 'Jump', gate }));

describe('the Terminus world loads and its gates link', () => {
  it('fills system.terminus with its three sectors in order and a sealed exotic-matter core', () => {
    const sys = content.systems.get('system.terminus')!;
    expect(sys.sectors.map((x) => x.sector)).toEqual([BROKEN, ARCHIVE, HEART]);
    expect(sys.core).toMatchObject({ resource: 'resource.exotic-matter', min: 2, max: 4 });
    for (const id of [BROKEN, ARCHIVE, HEART]) {
      const sec = content.sectors.get(id)!;
      expect(sec.system, id).toBe('system.terminus');
      expect(sec.miningRange, id).toBe(70);
      expect(sec.edge, id).toEqual({ depth: 400, opensWith: null });
      // Contacts arrived with chapter 8 (M8-CAMPAIGN T6b): the Broken Gate's camp, the Archive's keeper, the Heart's; and
      // Ghost in the Gate's two givers (M8-ENDGAME B1), Rill's watch and Archivist-7's missing entry.
      expect(sec.contacts.map((c) => c.id).sort(), id).toEqual(({ [BROKEN]: ['contact.auntie-ool-gate', 'contact.quill-gate', 'contact.rill-gate', 'contact.rill-ghost'], [ARCHIVE]: ['contact.archivist-7', 'contact.archivist-7-ghost'], [HEART]: ['contact.archivist-7-heart', 'contact.prism-heart'] } as Record<string, string[]>)[id]);
      expect(generateSectorRocks(content, id).length, id).toBeGreaterThan(100);
    }
    expect(content.sectors.get(BROKEN)!.stations.map((s) => s.id)).toEqual([GW]);
    expect(content.sectors.get(ARCHIVE)!.stations).toEqual([]);
    expect(content.sectors.get(HEART)!.stations).toEqual([]);
    // Exotic matter is in the Broken Gate's field (a little) and is most of the Heart Chamber's.
    const exotic = (id: string) => generateSectorRocks(content, id).filter((r) => r.resource === 'resource.exotic-matter').length;
    expect(exotic(BROKEN)).toBeGreaterThan(0);
    expect(exotic(HEART)).toBeGreaterThan(exotic(BROKEN));
  });

  it('every Terminus gate (and the Silent Vault\'s new lane) points at a gate that points back', () => {
    const gates = [VAULT_SECTOR, BROKEN, ARCHIVE, HEART].flatMap((id) => content.sectors.get(id)!.gates.map((g) => ({ sector: id, g })));
    const terminus = gates.filter(({ sector, g }) => sector !== VAULT_SECTOR || g.id === 'gate.vault.terminus-lane');
    expect(terminus.map(({ g }) => g.id).sort()).toEqual(['gate.archive.broken', 'gate.broken.archive', 'gate.broken.heart', 'gate.broken.meridian-lane', 'gate.broken.nacre-lane', 'gate.heart.broken', 'gate.vault.terminus-lane']);
    for (const { sector, g } of terminus) {
      const back = content.sectors.get(g.to.sector)!.gates.find((x) => x.id === g.to.gate);
      expect(back, g.id).toBeDefined();
      expect(back!.to, g.id).toEqual({ sector, gate: g.id });
    }
    // The Silent Vault's nursery gate is untouched, and its rocks did not move for the new gate.
    expect(content.sectors.get(VAULT_SECTOR)!.gates.map((g) => g.id)).toEqual(['gate.vault.nursery', 'gate.vault.terminus-lane']);
    const without: Content = { ...content, sectors: new Map([...content.sectors].map(([id, x]) => [id, id === VAULT_SECTOR ? { ...x, gates: x.gates.filter((g) => g.id !== 'gate.vault.terminus-lane') } : x])) };
    expect(generateSectorRocks(content, VAULT_SECTOR)).toEqual(generateSectorRocks(without, VAULT_SECTOR));
  });

  it('the lane between Red Meridian and Terminus (added at the T2 and T3 merge) links both ways and moved no rock', () => {
    const SIEGE = 'sector.red-meridian.siege-line';
    const meridian = content.sectors.get(BROKEN)!.gates.find((g) => g.id === 'gate.broken.meridian-lane')!;
    const terminus = content.sectors.get(SIEGE)!.gates.find((g) => g.id === 'gate.siege.terminus-lane')!;
    // The Broken Gate's half sits where its clearing kept the place; the Siege Line's half is 100 north of the plan's
    // (6000, -400), where a rock already lay (DECISIONS 2026-12-23, the T2 and T3 merge).
    expect(content.sectors.get(BROKEN)!.field.clearings.find((c) => c.id === 'clearing.broken-gate.meridian-lane')).toMatchObject({ x: -5600, y: -1200 });
    expect(meridian).toMatchObject({ x: -5600, y: -1200, fuel: 1, to: { sector: SIEGE, gate: terminus.id }, requires: null });
    expect(terminus).toMatchObject({ x: 6000, y: -300, fuel: 1, to: { sector: BROKEN, gate: meridian.id } });
    expect(terminus.requires).toEqual({ flag: 'unlock.terminus', lockedText: 'The last lane. Its coordinates are behind the Siege Line (chapter 7).' });
    // Out of the Siege Line: sealed until unlock.terminus, then a fuel cell to the Broken Gate.
    expect(jump(atGate(SIEGE, terminus.id, {}), terminus.id)).toMatchObject({ ok: false, code: 'gate-locked', detail: terminus.requires!.lockedText });
    const into = jump(atGate(SIEGE, terminus.id, { 'unlock.terminus': true }), terminus.id);
    if (!into.ok) throw new Error(into.detail);
    expect(into.value.state.sectorId).toBe(BROKEN);
    expect(into.value.events).toContainEqual({ type: 'LaneJumped', gate: terminus.id, fuel: 1, system: 'system.terminus' });
    // And back: the Broken Gate's half has no lock of its own.
    const back = jump(atGate(BROKEN, meridian.id, {}), meridian.id);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state.sectorId).toBe(SIEGE);
    expect(back.value.events).toContainEqual({ type: 'LaneJumped', gate: meridian.id, fuel: 1, system: 'system.red-meridian' });
    // No rock moved in either sector for the two gates.
    const without: Content = { ...content, sectors: new Map([...content.sectors].map(([id, x]) => [id, id === BROKEN || id === SIEGE ? { ...x, gates: x.gates.filter((g) => g.id !== meridian.id && g.id !== terminus.id) } : x])) };
    for (const id of [BROKEN, SIEGE]) expect(generateSectorRocks(content, id), id).toEqual(generateSectorRocks(without, id));
  });

  it('the lane out of the Silent Vault opens with unlock.terminus; the ring to the Heart only with unlock.heart-chamber', () => {
    const lane = content.sectors.get(VAULT_SECTOR)!.gates.find((g) => g.id === 'gate.vault.terminus-lane')!;
    expect(lane.requires?.flag).toBe('unlock.terminus');
    expect(jump(atGate(VAULT_SECTOR, lane.id, {}), lane.id)).toMatchObject({ ok: false, code: 'gate-locked', detail: lane.requires!.lockedText });
    const into = jump(atGate(VAULT_SECTOR, lane.id, { 'unlock.terminus': true }), lane.id);
    if (!into.ok) throw new Error(into.detail);
    expect(into.value.state.sectorId).toBe(BROKEN);
    expect(into.value.events).toContainEqual({ type: 'LaneJumped', gate: lane.id, fuel: 1, system: 'system.terminus' });

    const ring = content.sectors.get(BROKEN)!.gates.find((g) => g.id === 'gate.broken.heart')!;
    expect(ring.requires).toEqual({ flag: 'unlock.heart-chamber', lockedText: 'The ring is dark. Power it with a gate relay (chapter 8.1).' });
    expect(gateOpen(ring, { 'unlock.terminus': true })).toBe(false);
    expect(gateOpen(ring, { 'unlock.heart-chamber': true })).toBe(true);
    expect(jump(atGate(BROKEN, ring.id, { 'unlock.terminus': true }), ring.id)).toMatchObject({ ok: false, code: 'gate-locked' });
    const heart = jump(atGate(BROKEN, ring.id, { 'unlock.terminus': true, 'unlock.heart-chamber': true }), ring.id);
    if (!heart.ok) throw new Error(heart.detail);
    expect(heart.value.state.sectorId).toBe(HEART);
    // The Archive is behind no lock once you are in Terminus; inner gates cost no fuel.
    const archive = jump(atGate(BROKEN, 'gate.broken.archive', {}), 'gate.broken.archive');
    if (!archive.ok) throw new Error(archive.detail);
    expect(archive.value.state.sectorId).toBe(ARCHIVE);
    expect(archive.value.state.cargo['resource.fuel-cell']).toBe(4);
  });

  it('the landmarks: the ring and its three masts, the first camp, the Choir buoys, the stacks with two caches and the reading room, the Heart\'s core and its first console', () => {
    const lm = (id: string) => content.sectors.get(id)!.landmarks.map((l) => [l.id, l.sprite]);
    expect(lm(BROKEN)).toEqual([
      ['landmark.broken-gate.ring', 'station.jump-gate-broken'],
      ['landmark.broken-gate.mast-north', 'station.meridian.vault-pylon'],
      ['landmark.broken-gate.mast-east', 'station.meridian.vault-pylon'],
      ['landmark.broken-gate.mast-south', 'station.meridian.vault-pylon'],
      ['landmark.broken-gate.first-camp', 'hull.vela.lantern'],
      ...[1, 2, 3, 4].map((n) => [`landmark.broken-gate.beacon-${n}`, 'station.choir-buoy']),
      // Survey Rescue's three pods (M8-ENDGAME B2), shown only while that elective runs.
      ...['a', 'b', 'c'].map((n) => [`landmark.broken-gate.survey-pod-${n}`, 'station.lantern-pod']),
    ]);
    expect(lm(ARCHIVE)).toEqual([
      ['landmark.archive.stacks', 'station.archive-stacks'],
      ['landmark.archive.cache-east', 'station.archive-cache'],
      ['landmark.archive.cache-west', 'station.archive-cache'],
      ['landmark.archive.reading-room', 'station.archive-index'],
    ]);
    expect(lm(HEART)).toEqual([
      ['landmark.heart.core', 'station.heart-core'],
      ['landmark.heart.first-console', 'station.meridian.vault-console'],
    ]);
    for (const id of [BROKEN, ARCHIVE, HEART]) for (const l of content.sectors.get(id)!.landmarks) expect(art.sprites.has(l.sprite), l.sprite).toBe(true);
    // The two caches hold relic cores and a phase matrix each; the ring sits on the locked gate.
    for (const c of ['landmark.archive.cache-east', 'landmark.archive.cache-west']) expect(content.sectors.get(ARCHIVE)!.landmarks.find((l) => l.id === c)!.salvage).toEqual({ credits: 0, cargo: { 'resource.relic-core': 2, 'resource.phase-matrix': 1 } });
    const ring = content.sectors.get(BROKEN)!.landmarks[0]!;
    expect([ring.x, ring.y]).toEqual([5200, 0]);
    // The core runs hot: a heat hazard over it.
    expect(content.sectors.get(HEART)!.hazards).toEqual([{ id: 'hazard.heart.core-heat', name: 'Core heat', kind: 'heat', x: 0, y: 0, radius: 260, damagePerSecond: 4 }]);
    // Each sector has its own compiled sky.
    const registry = art.json.get('registry.json') as { backgrounds: Record<string, unknown> };
    for (const id of [BROKEN, ARCHIVE, HEART]) expect(registry.backgrounds[content.sectors.get(id)!.background], id).toBeDefined();
  });

  it('the Archive\'s caches salvage once into the hold', () => {
    const cache = content.sectors.get(ARCHIVE)!.landmarks.find((l) => l.id === 'landmark.archive.cache-east')!;
    const s = flying(ARCHIVE, 'hull.union.mule', cache.x + 40, cache.y);
    const r = applyCommand(content, s, cmd({ type: 'Salvage', landmark: cache.id }));
    if (!r.ok) throw new Error(r.detail);
    expect(r.value.state.cargo['resource.relic-core']).toBe(2);
    expect(r.value.state.cargo['resource.phase-matrix']).toBe(1);
    expect(applyCommand(content, r.value.state, cmd({ type: 'Salvage', landmark: cache.id }))).toMatchObject({ ok: false, code: 'already-salvaged' });
  });
});

describe('the Heart Guardian: loader checks', () => {
  const g = content.enemies.get(GUARDIAN)!;
  it('a creature boss of three phases (warden, ward, unbound), four vanes, four nodules, three emitters within ±1,500', () => {
    expect(g).toMatchObject({ creature: true, species: 'species.heart-guardian', faction: 'faction.meridian-legacy', sprite: 'creature.heart-guardian' });
    expect(g.boss!.phases.map((p) => [p.id, p.belowPermille])).toEqual([['warden', 1000], ['ward', 650], ['unbound', 300]]);
    expect(g.boss!.phases[1]!.shieldWall).not.toBeNull();
    // One sentry (the plan's two, until M8-POLISH-01's balance pass: two sentries re-launched on every return drove a medium hull off for good).
    expect(g.boss!.phases[1]!.escorts).toEqual({ enemy: 'enemy.meridian.sentry', count: 1 });
    expect(g.boss!.phases[2]!.ram).not.toBeNull();
    expect(g.boss!.phases.every((p) => p.telegraph.length > 0 && p.banner !== null && !p.banner.includes(':'))).toBe(true);
    expect(g.parts!.enemy).toBe('enemy.meridian.guardian-vane');
    expect(g.parts!.corePassPermille).toBe(400);
    expect(g.parts!.limbs).toHaveLength(4);
    const p = g.pacify!;
    expect(p.nodules).toHaveLength(4);
    expect(p.beacon).toBe('enemy.meridian.emitter');
    expect(p.beacons).toHaveLength(3);
    for (const b of p.beacons) expect(Math.max(Math.abs(b.x), Math.abs(b.y)), b.id).toBeLessThanOrEqual(1500);
    // Agitation 300 per standing emitter (the plan's 600, until M8-POLISH-01's balance pass).
    expect([p.agitationPermille, p.resonanceSeconds]).toEqual([300, 4]);
    expect(p.text).toBe('It goes still at your pitch. Then one note back, and the chamber is quiet.');
    expect(content.enemies.get('enemy.meridian.guardian-vane')).toMatchObject({ creature: true, boss: null, parts: null });
    expect(content.enemies.get('enemy.meridian.emitter')).toMatchObject({ construct: true, creature: false });
    // Comparable value either way (masterplan 6.2): 30 exotic matter against 3 phase matrices.
    const price = (bag: Record<string, number>) => Object.entries(bag).reduce((n, [r, k]) => n + k * content.resources.get(r)!.referencePrice, 0);
    const ratio = price(p.reward) / price(g.spoils);
    expect(ratio).toBeGreaterThanOrEqual(0.75);
    expect(ratio).toBeLessThanOrEqual(4 / 3);
    for (const sprite of ['creature.heart-guardian', 'creature.heart-guardian.telegraph', 'creature.heart-guardian.damaged', 'creature.heart-guardian.pacified', 'creature.heart-guardian-vane', 'station.meridian-emitter']) expect(art.sprites.has(sprite), sprite).toBe(true);
  });

  it('the loader refuses more vanes than the wing holds beside its emitters, a beacon that is not a construct, and a reward far from the spoils', async () => {
    const { loadContent } = await import('../../src/content/load.ts');
    const { rawContent } = await import('./helpers.ts');
    const edit = (fn: (e: Record<string, unknown> & { pacify: { beacons: unknown[]; beacon: string; reward: Record<string, number> } }) => void) => {
      const raw = rawContent();
      const enemies = JSON.parse(JSON.stringify(raw.enemies)) as { enemies: (Record<string, unknown> & { id: string })[] };
      fn(enemies.enemies.find((e) => e.id === GUARDIAN) as never);
      return () => loadContent({ ...raw, enemies });
    };
    expect(edit((e) => { (e as unknown as { parts: { limbs: unknown[] } }).parts.limbs.push({ id: 'mid-left', name: 'Mid-left vane', x: -70, y: 4 }, { id: 'mid-right', name: 'Mid-right vane', x: 70, y: 4 }); })).toThrow(/limbs and beacons fill more than the wing holds/);
    expect(edit((e) => { e.pacify.beacon = 'enemy.meridian.guardian-vane'; })).toThrow(/its beacons are Meridian constructs/);
    expect(edit((e) => { e.pacify.reward = { 'resource.phase-matrix': 9 }; })).toThrow(/must be within a third of each other/);
  });
});

describe('the Heart\'s vault opens in glyph order', () => {
  const v = content.vaults.get(HEART_VAULT)!;
  const at = (s: GameState, c: string) => {
    const k = v.consoles.find((x) => x.id === c)!;
    return { ...s, ship: { ...s.ship, x: k.x + 60, y: k.y, vx: 0, vy: 0 } };
  };
  const armed = (): GameState => {
    let s = flying(HEART, 'hull.union.mule', -1200, 900);
    s = { ...s, combat: { ...s.combat, hull: 400_000 } };
    s = applyEffects(content, s, [{ type: 'vault', vault: HEART_VAULT, action: 'arm' }], []);
    return stepWorld(content, s, { thrust: { x: 0, y: 0 }, brake: true }).state;
  };
  it('three stabilisers round the core at 1,200, a sequence naming each once, two sentries, surge 50', () => {
    expect(v).toMatchObject({ sector: HEART, x: 0, y: 0, radius: 1500, reach: 150, surgeDamage: 50 });
    expect(v.consoles.map((c) => c.id)).toEqual(['north', 'south-east', 'south-west']);
    for (const c of v.consoles) expect(Math.hypot(c.x, c.y)).toBeCloseTo(1200, -1);
    expect([...v.sequence].sort()).toEqual(['north', 'south-east', 'south-west']);
    expect(v.sentries.map((s) => s.enemy)).toEqual(['enemy.meridian.sentry', 'enemy.meridian.sentry']);
  });

  it('the wrong order surges and goes dark; the glyph order opens the seal and sets opened.vault.terminus.heart', () => {
    let s = armed();
    expect(vaultOf(s, HEART_VAULT)).toMatchObject({ lit: [] });
    const wrong = v.consoles.find((c) => c.id !== v.sequence[0])!.id;
    const surge = applyCommand(content, at(s, wrong), cmd({ type: 'RouteVaultPower', vault: HEART_VAULT, console: wrong }));
    if (!surge.ok) throw new Error(surge.detail);
    expect(surge.value.events.some((e) => e.type === 'VaultSurge')).toBe(true);
    expect(vaultOf(surge.value.state, HEART_VAULT)!.lit).toEqual([]);
    s = surge.value.state;
    const events: GameEvent[] = [];
    for (const c of v.sequence) {
      const r = applyCommand(content, at(s, c), cmd({ type: 'RouteVaultPower', vault: HEART_VAULT, console: c }));
      if (!r.ok) throw new Error(`${c}: ${r.detail}`);
      events.push(...r.value.events);
      s = r.value.state;
    }
    expect(events).toContainEqual({ type: 'VaultOpened', vault: HEART_VAULT });
    expect(s.flags[`opened.${HEART_VAULT}`]).toBe(true);
  });
});

describe('exotic matter, the phase matrix and the exotic cutter', () => {
  it('the cutter is a mining module that out-cuts the Mk II on exotic matter in the real simulation', () => {
    const cutter = content.modules.get('module.mining.exotic-cutter')!;
    const mk2 = content.modules.get('module.mining.laser-mk2')!;
    expect(cutter.slotType).toBe('mining');
    const mined = (module: string): number => {
      const rocks = generateSectorRocks(content, HEART).filter((r) => r.resource === 'resource.exotic-matter');
      const rock = rocks.sort((a, b) => b.remaining - a.remaining)[0]!;
      let s = flying(HEART, 'hull.union.mule', rock.x - rock.radius - 30, rock.y);
      s = { ...s, modules: { 'module-instance.900': module }, fit: { 'mining-1': 'module-instance.900' }, fitVersion: s.fitVersion + 1 };
      s = must(content, s, { type: 'SelectTarget', target: rock.id });
      s = must(content, s, { type: 'StartMining' });
      const before = s.cargo['resource.exotic-matter'] ?? 0;
      for (let t = 0; t < 30 * 20; t++) s = stepWorld(content, s, { thrust: { x: 0, y: 0 }, brake: true }).state;
      return (s.cargo['resource.exotic-matter'] ?? 0) - before;
    };
    const withCutter = mined(cutter.id);
    const withMk2 = mined(mk2.id);
    expect(withMk2).toBeGreaterThan(0);
    expect(withCutter).toBeGreaterThan(withMk2);
  });

  it('exotic matter is raw and hard; the phase matrix is a lab recipe behind its plan; the gate relay carries the travel perk', () => {
    expect(content.resources.get('resource.exotic-matter')).toMatchObject({ kind: 'raw', referencePrice: 180, hardnessPermille: 300 });
    expect(content.resources.get('resource.phase-matrix')).toMatchObject({ kind: 'processed', referencePrice: 1700 });
    expect(content.recipes.get('recipe.phase-matrix')).toMatchObject({ machine: 'lab', outputs: { 'resource.phase-matrix': 1 }, requires: { flag: 'blueprint.plan.recipe.phase-matrix' } });
    const relay = content.buildings.get('building.industry.gate-relay')!;
    expect(relay.requires?.flag).toBe('blueprint.plan.building.gate-relay');
    expect(relay.cost.materials).toEqual({ 'resource.relic-core': 3, 'resource.phase-matrix': 2 });
    // The loader gives every building `travelPerk` (false unless authored, M8-ENGINE); T6b authored the relay's.
    expect(relay.travelPerk).toBe(true);
    const raw = JSON.parse(readFileSync('content/buildings.json', 'utf8')) as { buildings: Record<string, unknown>[] };
    expect(raw.buildings.find((b) => b['id'] === relay.id)!['travelPerk']).toBe(true);
    expect(art.sprites.has(relay.sprite)).toBe(true);
    for (const id of ['icon.res.exotic-matter.16', 'icon.res.phase-matrix.16']) expect(art.sprites.has(id), id).toBe(true);
  });
});

describe('Gatewatch as a port', () => {
  it('is drawn at 1x as the camp, its six berths and hull the geometry\'s, the cutter sold only once the ring is lit', () => {
    expect(gw).toMatchObject({ sprite: GATEWATCH.sprite, scale: 1, collisionRadius: GATEWATCH_DOCK.collisionRadius, dockRadius: GATEWATCH_DOCK.dockRadius, faction: 'faction.choir-of-routes' });
    expect(gw.hull).toEqual(GATEWATCH_HULL);
    // Where the picture puts them (the geometry), and what each takes: four tie-ups for S and M, the east tether for a
    // heavy, the north mooring for a capital.
    expect(gw.berths.map((b) => ({ id: b.id, name: b.name, x: b.x, y: b.y, mouthX: b.mouthX, mouthY: b.mouthY }))).toEqual(gatewatchBerths().map((b) => ({ id: b.id, name: b.name, x: b.x, y: b.y, mouthX: b.mouthX, mouthY: b.mouthY })));
    expect(gw.berths.map((b) => [b.kind, b.classes.join('')])).toEqual([...Array(4).fill(['hangar', 'SM']), ['bay', 'H'], ['clamp', 'C']]);
    for (const [b, want] of gw.berths.map((b, i) => [b, gatewatchBerths()[i]!] as const)) expect(b.heading, b.id).toBeCloseTo(want.heading, 4);
    const widest = Math.max(...[...content.hulls.values()].map((h) => h.collisionRadius));
    expect(gw.dockRadius - hullReach(gw)).toBeGreaterThanOrEqual(widest);
    expect(gw.restricted).toMatchObject({ modules: ['module.mining.exotic-cutter'], permit: 'unlock.heart-chamber' });
    expect(gw.moduleShop).toContain('module.mining.exotic-cutter');
    const docked = (flags: Record<string, true>): GameState => ({ ...flying(BROKEN, 'hull.union.mule', gw.x, gw.y + 300), dockedAt: GW, credits: 50_000, flags: { 'deed.first-claim': true, 'unlock.cinder': true, ...flags } });
    expect(applyCommand(content, docked({}), cmd({ type: 'BuyModule', module: 'module.mining.exotic-cutter' })).ok).toBe(false);
    expect(applyCommand(content, docked({ 'unlock.heart-chamber': true }), cmd({ type: 'BuyModule', module: 'module.mining.exotic-cutter' })).ok).toBe(true);
  });

  it('its kit: a guide for every berth, a line each, lamps on the structure, the horn and streamers; every sprite compiled', () => {
    expect(STATION_KITS[gw.sprite]).toBe(GATEWATCH_KIT);
    const ids = new Set(gw.berths.map((b) => b.id));
    for (const id of kitBerths(GATEWATCH_KIT)) expect(ids.has(id), id).toBe(true);
    for (const b of gw.berths) expect(GATEWATCH_KIT.chases.filter((c) => c.berth === b.id), b.id).toHaveLength(1);
    for (const id of kitSprites(GATEWATCH_KIT)) expect(art.sprites.has(id), id).toBe(true);
    expect(lampsOffStructure(art, GATEWATCH_KIT)).toEqual([]);
    for (const r of GATEWATCH_KIT.work ?? []) for (const [x, y] of r.pts) expect(room(gw, gw.x + x, gw.y + y, 20), r.sprite).toBeGreaterThan(0);
    expect(art.errors).toEqual([]);
  }, 60_000);

  for (const cls of ['S', 'M', 'H', 'C'] as const) {
    it(`class ${cls} docks from all round in 3 to 5 seconds, never through the hull`, () => {
      everyClassDocks(art, BROKEN, gw, cls);
    }, 60_000);
  }

  it('each berth and each class it takes leaves clear of the hull; SKIP the same', () => {
    everyBerthLeaves(art, BROKEN, gw);
  }, 60_000);
});

describe('Archivist-7: a code-drawn machine portrait', () => {
  const palette = Palette.load('art/style/palette.json');
  const drawn = archivistImages(palette);
  const allowed = new Set(Object.values(palette.data.ramps).flat().map((h) => h.toUpperCase()));
  const seam = new Set(palette.data.ramps['meridian-seam']!.map((h) => h.toUpperCase()));

  it('two faces and their speaking frames, 96x112, hard alpha, at most 32 palette colours, each frame a small change of its face', () => {
    expect(SCRIPT_PORTRAITS[ARCHIVIST_PORTRAIT]?.tool).toBe('tools/art/lib/machine-portrait.ts');
    expect([...drawn.keys()].sort()).toEqual(ARCHIVIST_EXPRESSIONS.flatMap((e) => ['', '.talk1', '.talk2'].map((f) => `${ARCHIVIST_PORTRAIT}.${e}${f}`)).sort());
    for (const [id, r] of drawn) {
      expect([r.width, r.height], id).toEqual([MACHINE_PORTRAIT.width, MACHINE_PORTRAIT.height]);
      expect(r.hasPartialAlpha(), id).toBe(false);
      expect(r.colours().size, id).toBeLessThanOrEqual(32);
      for (const c of r.colours()) expect(allowed.has(c.toUpperCase()), `${id} ${c}`).toBe(true);
      const base = id.replace(/\.talk[12]$/, '');
      if (base !== id) expect(talkFrameProblems(id, r, drawn.get(base)!), id).toEqual([]);
    }
  });

  it('a lit lens at the face point, a background clear round the panel, the registry entry and the speaker mapping', () => {
    const hex = (r: ReturnType<typeof drawn.get>, x: number, y: number): string => {
      const [cr, cg, cb] = r!.get(x, y);
      return `#${[cr, cg, cb].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
    };
    for (const e of ARCHIVIST_EXPRESSIONS) {
      const r = drawn.get(`${ARCHIVIST_PORTRAIT}.${e}`)!;
      const [fx, fy] = MACHINE_PORTRAIT.face;
      let lit = 0;
      for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) if (r.get(fx + dx, fy + dy)[3] > 0 && seam.has(hex(r, fx + dx, fy + dy))) lit++;
      expect(lit, e).toBeGreaterThan(20);
      expect(r.get(0, 0)[3], e).toBe(0);
    }
    const p = content.portraits.get('Archivist-7')!;
    expect(p).toMatchObject({ portrait: ARCHIVIST_PORTRAIT, expressions: ['neutral', 'answering'] });
    expect(p.talk).toEqual({ neutral: ['talk1', 'talk2'], answering: ['talk1', 'talk2'] });
    const registry = art.json.get('registry.json') as { portraits: Record<string, { source: string; approval: string }> };
    for (const id of drawn.keys()) expect(registry.portraits[id], id).toMatchObject({ source: 'script', approval: 'candidate' });
  });
});
