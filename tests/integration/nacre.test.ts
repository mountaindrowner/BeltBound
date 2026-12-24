import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gateRoute, selectReachMap, selectSectorMap, selectSystemMap } from '../../src/application/navigation.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectHangar, selectTarget, selectTrade } from '../../src/application/selectors.ts';
import { loopLevels } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, type RawContent } from '../../src/content/load.ts';
import { homeStation } from '../../src/domain/combat.ts';
import { applyCommand, FUEL_CELL } from '../../src/domain/commands.ts';
import type { Content } from '../../src/domain/content-types.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { quoteBuy, quoteSell } from '../../src/domain/market.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import { stationBand } from '../../src/domain/reputation.ts';
import { pulseSignals } from '../../src/domain/scanner.ts';
import { contactReadings, isSentient, organismReading, speciesReading } from '../../src/domain/species.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { visibleContacts } from '../../src/domain/world.ts';
import { renderSkyFrame, type SkyBodySpec, type SkyGiantSpec, type SkyLeviathanSpec } from '../../src/render/sky-body.ts';
import { ROCK_COLOUR } from '../../src/ui/map-draw.ts';
import { bespokeProvenance, buildArt } from '../../tools/art/lib/build.ts';
import { withoutEndgameIn } from './endgame-helpers.ts';
import { assertInvariants, cmd, must, openWorld, rawContent, steps } from './helpers.ts';

/**
 * M4-17a: Nacre, the sixth system (masterplan v1.0 §3: "Nacre / Ch6 | Farwatch Lab, Nursery, Silent Vault |
 * biomass, chitin, relic cores | creatures and anomaly puzzles"; graph Pale—Nacre, Nacre—Terminus; v1.1 §10
 * "Nacre introduces sentient species vs non-sentient creatures distinction"). Chapter 6's mechanics (fauna,
 * organism scanning, the Glassmother, the vault's consoles, the advanced lab) and missions build on it.
 */
const content = bundledContent();
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const NACRE = 'system.nacre';
const FARWATCH = 'sector.nacre.farwatch';
const NURSERY = 'sector.nacre.nursery';
const VAULT = 'sector.nacre.silent-vault';
const SECTORS = [FARWATCH, NURSERY, VAULT];
const APPROACH = 'sector.pale.comet-approach';
const TAIL = 'sector.pale.tail-field';
const CORE = 'sector.pale.deep-core';
const HELIX = 'sector.kepler.helix-gate';
const FREEPORT = 'sector.drift.freeport';
const DOCK = 'sector.anchor.dock-nine';
const BIOMASS = 'resource.biomass';
const CHITIN = 'resource.chitin';
const RELIC = 'resource.relic-fragment';
const BIOGEL = 'resource.bio-gel';
const lane = content.sectors.get(APPROACH)!.gates.find((g) => g.id === 'gate.approach.nacre-lane')!;
const station = (sector: string) => content.sectors.get(sector)!.stations[0]!;
const lab = station(FARWATCH);
const sector = (id: string) => content.sectors.get(id)!;

function through(s: GameState, gateId: string, c: Content = content): GameState {
  const g = c.sectors.get(s.sectorId)!.gates.find((x) => x.id === gateId)!;
  return must(c, { ...s, ship: { ...s.ship, x: g.x, y: g.y, vx: 0, vy: 0 } }, { type: 'Jump', gate: g.id });
}

function travel(s: GameState, to: string): GameState {
  let t = s;
  for (const g of gateRoute(content, t.sectorId, to)!) t = { ...through(t, g), cargo: { ...t.cargo, [FUEL_CELL]: Math.max(4, t.cargo[FUEL_CELL] ?? 0) } };
  return t;
}

/** A pilot past the onboarding with every lane up to Pale open, Nacre's too unless `nacre` is false. */
function pilot(nacre = true): GameState {
  const s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const flags = { ...s.flags, 'unlock.drift': true as const, 'unlock.kepler': true as const, 'unlock.pale': true as const, ...(nacre ? { 'unlock.nacre': true as const } : {}) };
  return { ...s, flags, cargo: { [FUEL_CELL]: 6 } };
}

/** Parked beside the Nacre lane in Comet Approach with `fuel` cells. */
function atLane(fuel: number, nacre: boolean): GameState {
  const s = travel(pilot(nacre), APPROACH);
  return { ...s, cargo: fuel > 0 ? { [FUEL_CELL]: fuel } : {}, ship: { ...s.ship, x: lane.x - 20, y: lane.y, vx: 0, vy: 0 } };
}

function inFarwatch(): GameState {
  return must(content, atLane(3, true), { type: 'Jump', gate: lane.id });
}

function dockAt(s: GameState, sectorId: string): GameState {
  const st = station(sectorId);
  return must(content, must(content, { ...s, ship: { ...s.ship, x: st.x, y: st.y + st.collisionRadius + 30, vx: 0, vy: 0 } }, { type: 'Dock', station: st.id }), { type: 'SkipDocking' });
}

/** Beside a large rock of `resource`, mining it. */
function miningAt(s: GameState, resource: string): GameState {
  const rock = s.asteroids.find((a) => a.resource === resource && a.kind === 'large' && a.remaining >= 40)!;
  let t = { ...s, ship: { ...s.ship, x: rock.x + rock.radius + 30, y: rock.y, vx: 0, vy: 0 } };
  t = must(content, t, { type: 'SelectTarget', target: rock.id });
  return must(content, t, { type: 'StartMining' });
}

const count = (id: string, r: string): number => generateSectorRocks(content, id).filter((a) => a.resource === r).length;

/** The parts of raw content the refusal tests break. */
interface RawLike {
  readonly resources: { resources: { id: string; organism?: string | null }[] };
  readonly enemies: { enemies: { id: string; species?: string | null }[] };
  readonly sectors: { sectors: { id: string; contacts: { species: string[]; dialogue: string }[]; stations: { market: Record<string, unknown> }[]; gates: { id: string; fuel?: number }[] }[] };
  readonly species: { species: { id: string; name: string; sentient: boolean; form: string; description: string; scan: string }[] };
}

function refusal(mutate: (raw: RawLike) => void): string {
  const raw = rawContent() as unknown as RawLike;
  mutate(raw);
  try {
    loadContent(raw as unknown as RawContent);
    return '';
  } catch (e) {
    return String(e);
  }
}

describe('the Nacre system', () => {
  it('is on the Reach map with its three masterplan zones, joined to Pale by a lane out of Comet Approach that costs a fuel cell', () => {
    const nacre = content.systems.get(NACRE)!;
    expect(nacre.sectors.map((x) => sector(x.sector).name)).toEqual(['Farwatch Lab', 'Nursery', 'Silent Vault']);
    expect(nacre.zones).toEqual(['Farwatch Lab', 'Nursery', 'Silent Vault']);
    expect(selectReachMap(content, createNewGame(content)).systems.find((x) => x.id === NACRE)).toMatchObject({ open: true, chapter: 6 });
    // The masterplan graph: Pale—Nacre, Nacre—Terminus (Terminus is not built: no lane yet).
    for (const other of ['system.pale', 'system.terminus']) expect(content.systemLinks.some(([a, b]) => (a === other && b === NACRE) || (a === NACRE && b === other))).toBe(true);
    expect(lane).toMatchObject({ fuel: 1, requires: { flag: 'unlock.nacre' }, to: { sector: FARWATCH, gate: 'gate.farwatch.pale-lane' } });
    const back = sector(FARWATCH).gates.find((g) => g.id === lane.to.gate)!;
    expect(back).toMatchObject({ fuel: 1, requires: null, to: { sector: APPROACH, gate: lane.id } });
    // Inside the system the gates are free and run in a chain: the Vault is reached only through the Nursery.
    for (const id of SECTORS) for (const g of sector(id).gates) if (sector(g.to.sector).system === NACRE) expect(g.fuel).toBe(0);
    // Its only other gate is the Terminus Lane out of the system, locked until chapter 7 opens it (M8-WORLD-TERMINUS).
    expect(sector(VAULT).gates.map((g) => g.to.sector)).toEqual([NURSERY, 'sector.terminus.broken-gate']);
    expect(sector(VAULT).gates[1]).toMatchObject({ id: 'gate.vault.terminus-lane', fuel: 1, requires: { flag: 'unlock.terminus' } });
    expect(gateRoute(content, FARWATCH, VAULT)).toEqual(['gate.farwatch.nursery', 'gate.nursery.vault']);
    // Big, explorable zones with real fields.
    for (const id of SECTORS) {
      const s = sector(id);
      expect(s.halfWidth * s.halfHeight).toBeGreaterThanOrEqual(2800 * 1800);
      expect(s.field.count + s.field.clusters.reduce((n, c) => n + c.count, 0)).toBeGreaterThanOrEqual(150);
    }
    // Courses from home reach the Vault through Pale while Terminus is shut (every other lock open); the routes Pale
    // already had are unchanged. (Once unlock.terminus opens chapter 8's lanes, the way through Red Meridian and the
    // Broken Gate is fewer jumps: M8-WORLD merge.)
    const allButTerminus = Object.fromEntries([...content.sectors.values()].flatMap((s) => s.gates).flatMap((g) => (g.requires && g.requires.flag !== 'unlock.terminus' ? [[g.requires.flag, true]] : [])));
    expect(gateRoute(content, DOCK, VAULT, allButTerminus)!.slice(-3)).toEqual(['gate.approach.nacre-lane', 'gate.farwatch.nursery', 'gate.nursery.vault']);
    expect(gateRoute(content, DOCK, VAULT, { ...allButTerminus, 'unlock.terminus': true })!.slice(-2)).toEqual(['gate.siege.terminus-lane', 'gate.broken.nacre-lane']);
    expect(gateRoute(content, APPROACH, CORE)).toEqual(['gate.approach.tail', 'gate.tail.core']);
  });

  it('adding the lane left Pale exactly as it was: the same rocks in all three sectors, the Sweep and the Hollow', () => {
    // The Pale gate stands in the Procession roadstead, so far inside the open water that no rock was ever placed
    // where its exclusion reaches: Comet Approach's seeded field (and saves made in it) is unchanged.
    const raw = rawContent() as unknown as { sectors: { sectors: { id: string; gates: { id: string }[] }[] } };
    // Terminus lies past Nacre (its only way in is the Silent Vault's lane, M8-WORLD-TERMINUS), so it goes with it.
    raw.sectors.sectors = raw.sectors.sectors.filter((s) => !s.id.startsWith('sector.nacre.') && !s.id.startsWith('sector.terminus.'));
    // And Red Meridian's half of the lane to Terminus (added at the T2 and T3 merge) with it.
    const siege = raw.sectors.sectors.find((s) => s.id === 'sector.red-meridian.siege-line')!;
    siege.gates = siege.gates.filter((g) => g.id !== 'gate.siege.terminus-lane');
    (raw as unknown as { systems: { systems: { id: string; sectors: unknown[] }[] } }).systems.systems.find((s) => s.id === 'system.terminus')!.sectors = [];
    const vaults = (raw as unknown as { vaults: { vaults: { sector: string }[] } }).vaults;
    vaults.vaults = vaults.vaults.filter((v) => !v.sector.startsWith('sector.terminus.'));
    raw.sectors.sectors.find((s) => s.id === APPROACH)!.gates = raw.sectors.sectors.find((s) => s.id === APPROACH)!.gates.filter((g) => g.id !== lane.id);
    const sys = (raw as unknown as { systems: { systems: { id: string; sectors: unknown[] }[] } }).systems.systems.find((s) => s.id === NACRE)!;
    sys.sectors = [];
    // Chapter 6's missions are set in Nacre (its contacts, probe, Glassmother and vault), so they go with it, and with them
    // 7.1's need for the Silent Vault (M8-CAMPAIGN-CH7; chapter 7 itself is in Red Meridian). Chapter 8's are set in
    // Terminus (M8-CAMPAIGN T6b), whose lane runs through the Silent Vault: they go too.
    const missions = (raw as unknown as { missions: { missions: { id: string; chapter: number; requires: { missions: string[] } }[] } }).missions;
    missions.missions = missions.missions.filter((m) => m.chapter !== 6 && m.chapter !== 8);
    const vote = missions.missions.find((m) => m.id === 'mission.ch7.vote-of-captains')!;
    vote.requires.missions = vote.requires.missions.filter((m) => !m.startsWith('mission.ch6.'));
    // So does Nacre's ambient life (M7-WORLD-08): its entries, sound pools and radio pace all live in Nacre.
    const ambience = (raw as unknown as { ambience: { entries: { location: string }[]; sounds: { sector: string }[]; radioPace: { sector: string }[] } }).ambience;
    // Terminus's (M8-CAMPAIGN T6b) go with its sectors.
    const inNacre = (id: string): boolean => /^(sector|station)\.(nacre|terminus)\./.test(id);
    ambience.entries = ambience.entries.filter((e) => !inNacre(e.location));
    // Homecoming's party radio (M8-ENDGAME B1) remembers chapter 6 and 8 missions by name: those lines go with them.
    const kept = new Set(missions.missions.map((m) => m.id));
    ambience.entries = ambience.entries.filter((e) => ((e as { gate?: { missions?: string[] } }).gate?.missions ?? []).every((m) => kept.has(m)));
    ambience.sounds = ambience.sounds.filter((p) => !inNacre(p.sector));
    ambience.radioPace = ambience.radioPace.filter((p) => !inNacre(p.sector));
    // The endgame's pieces in Nacre and Terminus (M8-ENDGAME B2: Nursery Watch's sled, the Broken Gate's lane and pods,
    // the Heart Chamber's survey, three relic sites) go with them.
    const without = loadContent(withoutEndgameIn(raw as unknown as RawContent, (id) => /^(sector|station)\.(nacre|terminus)\./.test(id)));
    for (const id of [APPROACH, TAIL, CORE]) expect(generateSectorRocks(content, id), id).toEqual(generateSectorRocks(without, id));
    for (const id of [TAIL, CORE]) expect(sector(id).field.clearings).toEqual(without.sectors.get(id)!.field.clearings);
    const roadstead = sector(APPROACH).field.clearings.find((c) => c.id === 'clearing.procession-roadstead')!;
    // Rocks keep 130 units plus their radius from a gate: inside the roadstead that ring never reaches past its edge.
    expect(Math.hypot(lane.x - roadstead.x, lane.y - roadstead.y) + 130).toBeLessThanOrEqual(roadstead.radius);
    expect(sector(APPROACH).field.clearings.map((c) => c.id)).toEqual(without.sectors.get(APPROACH)!.field.clearings.map((c) => c.id));
  });

  it('the lane stays closed until chapter 5 ends, saying why on the target card and in the refusal; 5.3 opens it and PIP says so', () => {
    const closed = atLane(2, false);
    expect(applyCommand(content, closed, cmd({ type: 'Jump', gate: lane.id }))).toMatchObject({ ok: false, code: 'gate-locked', detail: lane.requires!.lockedText });
    expect(selectTarget(content, must(content, closed, { type: 'SelectTarget', target: lane.id }))!.action).toMatchObject({ enabled: false, reason: lane.requires!.lockedText });
    expect(content.missions.get('mission.ch5.rock-to-ship')!.rewards).toContainEqual({ type: 'flag', key: 'unlock.nacre' });
    expect(content.missions.get('mission.ch5.rock-to-ship')!.rewardText).not.toMatch(/not yet charted/);
    const note = content.dialogues.get('dialogue.pip.chapter-five')!.nodes['note']!.text;
    expect(note).not.toMatch(/dark: nobody has charted/);
    expect(note).toMatch(/Nacre lane leaves Comet Approach/);
  });

  it('once open, a jump needs a cell and burns one, arrives clear of rock, and the chain works both ways; burned out anywhere, you are towed to Farwatch Lab', () => {
    expect(applyCommand(content, atLane(0, true), cmd({ type: 'Jump', gate: lane.id }))).toMatchObject({ ok: false, code: 'no-fuel' });
    const r = applyCommand(content, atLane(2, true), cmd({ type: 'Jump', gate: lane.id }));
    if (!r.ok) throw new Error(r.detail);
    let s = r.value.state;
    expect(s.sectorId).toBe(FARWATCH);
    expect(s.cargo[FUEL_CELL]).toBe(1);
    expect(r.value.events).toContainEqual({ type: 'LaneJumped', gate: lane.id, fuel: 1, system: NACRE });
    for (const a of s.asteroids) expect(Math.hypot(a.x - s.ship.x, a.y - s.ship.y)).toBeGreaterThan(a.radius + 40);
    s = through(s, 'gate.farwatch.nursery');
    expect(s.sectorId).toBe(NURSERY);
    expect(s.cargo[FUEL_CELL]).toBe(1);
    s = through(s, 'gate.nursery.vault');
    expect(s.sectorId).toBe(VAULT);
    for (const a of s.asteroids) expect(Math.hypot(a.x - s.ship.x, a.y - s.ship.y)).toBeGreaterThan(a.radius + 40);
    s = through(through(s, 'gate.vault.nursery'), 'gate.nursery.farwatch');
    s = through(s, 'gate.farwatch.pale-lane');
    expect(s.sectorId).toBe(APPROACH);
    expect(s.cargo[FUEL_CELL] ?? 0).toBe(0);
    assertInvariants(content, s);
    for (const id of SECTORS) expect(homeStation(content, sector(id)).station.id).toBe(lab.id);
    let v = travel(inFarwatch(), VAULT);
    v = { ...v, combat: { ...v.combat, shield: 0, hull: 0 } };
    const events: GameEvent[] = [];
    v = steps(content, v, HOLD, 5, events);
    expect(events.find((e) => e.type === 'ShipDisabled')).toMatchObject({ station: lab.id });
    expect(v.sectorId).toBe(FARWATCH);
    assertInvariants(content, v);
  });
});

describe('Farwatch Lab and the markets (research goods, specimens, bio gear)', () => {
  const s0 = createNewGame(content);
  const sell = (sectorId: string, resource: string, units = 1) => {
    const st = station(sectorId);
    return quoteSell(content.resources.get(resource)!, { target: st.market[resource]!.target, stock: s0.markets[st.id]!.stock[resource]! }, units).total;
  };
  const buy = (sectorId: string, resource: string, units = 1) => {
    const st = station(sectorId);
    const q = quoteBuy(content.resources.get(resource)!, { target: st.market[resource]!.target, stock: s0.markets[st.id]!.stock[resource]! }, units);
    expect(q.units).toBe(units);
    return q.total;
  };

  it('Farwatch Lab is Farwatch’s research station: dockable, a survey hangar, bio gear and the gentle gun, a specimen and buoy board', () => {
    expect(lab).toMatchObject({ id: 'station.nacre.farwatch-lab', name: 'Farwatch Lab', faction: 'faction.farwatch', sprite: 'station.farwatch.lab-port' });
    expect(lab.hangar).toEqual(expect.arrayContaining(['hull.vela.lantern', 'hull.vela.nomad']));
    // Masterplan: "research scanners and bio gear".
    expect(lab.moduleShop).toEqual(expect.arrayContaining(['module.utility.survey-scanner', 'module.defence.adaptive-plating', 'module.weapon.ion-cannon-mk1', 'module.defence.thermal-sink']));
    // Farwatch protects strange life: it sells no gun built to kill (the ion cannon disables).
    for (const m of lab.moduleShop) if (content.modules.get(m)!.slotType === 'weapon') expect(m).toMatch(/ion-cannon/);
    // The fourth, the Heart survey, offers only after the seal ending (M8-CAMPAIGN T6b), so the board still shows three.
    expect(lab.contracts!.templates).toEqual(['contract.template.farwatch-specimens', 'contract.template.farwatch-buoy', 'contract.template.farwatch-poachers', 'contract.template.farwatch-heart-survey']);
    let s = dockAt(inFarwatch(), FARWATCH);
    expect(s.dockedAt).toBe(lab.id);
    expect(stationBand(s, lab)).toBe('neutral');
    expect(s.contracts.boards[lab.id]!.offers.length).toBe(3);
    for (const c of s.contracts.boards[lab.id]!.offers) if (c.terms.kind !== 'deliver') expect(SECTORS).toContain(c.terms.sector);
    expect(selectHangar(content, { ...s, credits: 10_000 })!.forSale.find((h) => h.hull === 'hull.vela.lantern')!.blocked).toBeNull();
    expect(selectTrade(content, s)!.brokerage).toBeNull();
    const cells = s.cargo[FUEL_CELL] ?? 0;
    s = must(content, { ...s, credits: 2000 }, { type: 'Buy', resource: FUEL_CELL, units: 2, quoteVersion: s.markets[lab.id]!.version });
    expect(s.cargo[FUEL_CELL]).toBe(cells + 2);
    assertInvariants(content, s);
  });

  it('the Lab buys specimens, biomass and chitin and sells bio-gel; hubs pay more for Nacre goods, so a hold of them is worth the lanes', () => {
    // Research samples too: the Glassmother's calm route leaves them (chapter 6.2), so they must sell somewhere.
    for (const r of [BIOMASS, CHITIN, RELIC, 'resource.comet-specimen', BIOGEL, 'resource.research-sample']) expect(lab.market[r], r).toBeDefined();
    // Comet specimens from Pale fetch as much here as at the Helix Gate (Farwatch studies them).
    expect(sell(FARWATCH, 'resource.comet-specimen')).toBeGreaterThanOrEqual(sell(HELIX, 'resource.comet-specimen'));
    const cells = 4 * buy(FARWATCH, FUEL_CELL);
    // The Lab makes bio-gel and has plenty: a hold of it to the Helix Gate pays for the lanes several times over.
    expect(sell(HELIX, BIOGEL, 30) - buy(FARWATCH, BIOGEL, 30) - cells).toBeGreaterThan(500);
    // The Lab buys what it studies (it is short of it), so a miner's shed shell and relic stone fetch a little
    // more at the hubs: chitin at the Helix Gate (armour research), relics at the Freeport's auctions.
    expect(sell(FARWATCH, CHITIN)).toBeLessThan(sell(HELIX, CHITIN));
    expect(sell(FARWATCH, RELIC)).toBeLessThan(sell(FREEPORT, RELIC));
    expect(sell(FARWATCH, BIOMASS)).toBeGreaterThan(content.resources.get(BIOMASS)!.referencePrice);
    expect(sell(FARWATCH, 'resource.glass')).toBeGreaterThan(sell(DOCK, 'resource.glass'));
    expect(buy(FARWATCH, FUEL_CELL)).toBeGreaterThan(buy(HELIX, FUEL_CELL));
    // No round trip at one station makes money, here or where the new goods are listed.
    for (const r of Object.keys(lab.market)) expect(buy(FARWATCH, r), r).toBeGreaterThan(sell(FARWATCH, r));
    for (const [id, r] of [[HELIX, CHITIN], [HELIX, RELIC], [HELIX, BIOGEL], [FREEPORT, RELIC]] as const) expect(buy(id, r), `${id} ${r}`).toBeGreaterThan(sell(id, r));
    // Nacre is the source: nowhere else stocks more than a few samples.
    for (const s of content.sectors.values()) if (s.system !== NACRE) for (const st of s.stations) for (const r of [BIOMASS, CHITIN, RELIC, BIOGEL]) expect(st.market[r]?.stock ?? 0, `${st.id} ${r}`).toBeLessThanOrEqual(6);
  });
});

describe('biomass, chitin and relic fragments (masterplan: biomass 45, chitin 80, relic fragments 110; relic-bearing rock 0.4)', () => {
  it('are the masterplan goods; biomass and chitin are cut from living things that are not people; Nacre is the only source', () => {
    expect(content.resources.get(BIOMASS)).toMatchObject({ name: 'Biomass', referencePrice: 45, kind: 'raw', asteroidSprite: 'asteroid.reef', organism: 'species.nacre-reef' });
    expect(content.resources.get(CHITIN)).toMatchObject({ name: 'Chitin', referencePrice: 80, kind: 'raw', asteroidSprite: 'asteroid.husk', organism: 'species.armored-crawler' });
    expect(content.resources.get(RELIC)).toMatchObject({ name: 'Relic fragment', referencePrice: 110, hardnessPermille: 400, kind: 'raw', asteroidSprite: 'asteroid.relic', organism: null });
    expect(content.resources.get(BIOGEL)).toMatchObject({ referencePrice: 85, kind: 'processed' });
    for (const r of content.resources.values()) if (r.organism !== null) expect(isSentient(content, r.organism), r.id).toBe(false);
    expect(organismReading(content, content.resources.get(BIOMASS)!)).toMatchObject({ name: 'Living reef', label: 'Living growth', sentient: false });
    expect(organismReading(content, content.resources.get(CHITIN)!)).toMatchObject({ label: 'Creature', sentient: false });
    expect(organismReading(content, content.resources.get(RELIC)!)).toBeNull();
    for (const s of content.sectors.values()) if (s.system !== NACRE) for (const r of [BIOMASS, CHITIN]) expect(count(s.id, r), `${s.id} ${r}`).toBe(0);
    // Relic-bearing rock is ruin rock (masterplan: "rare ruins"): round the Vault, and in the Meridian ruins of Terminus at
    // the end of the lanes, the Broken Gate and the Archive (plan campaign-ch7-8 §3.3, M8-WORLD-TERMINUS). Nowhere else.
    const TERMINUS = 'system.terminus';
    for (const s of content.sectors.values()) if (s.system !== NACRE && s.system !== TERMINUS) expect(count(s.id, RELIC), `${s.id} ${RELIC}`).toBe(0);
    for (const id of ['sector.terminus.broken-gate', 'sector.terminus.archive']) expect(count(id, RELIC), id).toBeGreaterThan(0);
    for (const id of SECTORS) expect(count(id, BIOMASS), id).toBeGreaterThan(0);
    // Small harvestable sources (the masterplan: "mostly from creature encounters"): reef in all three, the Nursery's
    // reef the richest; shed shells in Farwatch and the Nursery; relic-bearing rock only round the Vault.
    expect(count(NURSERY, BIOMASS)).toBeGreaterThan(count(FARWATCH, BIOMASS) * 2);
    expect(count(NURSERY, CHITIN)).toBeGreaterThan(count(FARWATCH, CHITIN));
    expect(count(FARWATCH, CHITIN)).toBeGreaterThan(0);
    expect(count(VAULT, RELIC)).toBeGreaterThan(30);
    for (const id of [FARWATCH, NURSERY]) expect(count(id, RELIC), id).toBe(0);
    // The Reef Wall is a rich biomass cluster; the Rubble a rich relic one.
    const rich = (sectorId: string, cluster: string, r: string) => {
      const c = sector(sectorId).field.clusters.find((k) => k.id === cluster)!;
      return generateSectorRocks(content, sectorId).filter((a) => Math.hypot(a.x - c.x, a.y - c.y) <= c.radius && a.resource === r).length / c.count;
    };
    expect(rich(NURSERY, 'cluster.reef-wall', BIOMASS)).toBeGreaterThan(0.6);
    expect(rich(VAULT, 'cluster.vault-rubble', RELIC)).toBeGreaterThan(0.45);
  });

  it('the beam cuts reef at 0.7, shed shell at 0.55 and relic stone at 0.4 of the ore rate, each with its own sound; the card says what it is cut from', () => {
    let s = travel(inFarwatch(), NURSERY);
    s = miningAt(s, BIOMASS);
    s = steps(content, s, HOLD, 30 * 10);
    // A Mk I laser cuts 2 units a second of ordinary ore: 14 of biomass in ten seconds.
    expect(s.cargo[BIOMASS]).toBe(14);
    expect(loopLevels(content, s, 0, false).mining).toBe('loop.mining.biomass');
    expect(selectTarget(content, s)).toMatchObject({ name: 'Living reef', reading: { label: 'Living growth', sentient: false } });
    expect(selectTarget(content, s)!.detail).toMatch(/^Biomass \(living reef\) · \d+ left$/);
    s = must(content, s, { type: 'StopMining' });
    s = miningAt(s, CHITIN);
    s = steps(content, s, HOLD, 30 * 10);
    expect(s.cargo[CHITIN]).toBe(11);
    expect(loopLevels(content, s, 0, false).mining).toBe('loop.mining.nickel');
    expect(selectTarget(content, s)!.detail).toMatch(/^Chitin \(armoured crawler\) · \d+ left$/);
    s = must(content, s, { type: 'StopMining' });
    s = travel(s, VAULT);
    s = miningAt(s, RELIC);
    s = steps(content, s, HOLD, 30 * 10);
    expect(s.cargo[RELIC]).toBe(8);
    expect(loopLevels(content, s, 0, false).mining).toBe('loop.mining.relic');
    // Relic stone is plain rock to the scanner: named by its size class (M6-WORLD-01), drawn in the relic family.
    expect(selectTarget(content, s)!.name).toMatch(/^(Boulder|Rock|Meteoroid|Rich (boulder|rock|meteoroid))$/);
    expect(selectTarget(content, s)!.sprite).toMatch(/^asteroid\.relic\.(small|medium|large)(-[bc])?(-rich)?$/);
    expect(selectTarget(content, s)!.reading).toBeUndefined();
    assertInvariants(content, s);
  });

  it('the bio-gel plan runs at last: biomass from Nacre through a chemical plant into bio-gel, refused without the plan', () => {
    let s = pilot();
    s = { ...s, credits: 50_000, flags: { ...s.flags, 'licence.chemical': true } };
    s = travel(s, NURSERY);
    s = miningAt(s, BIOMASS);
    s = steps(content, s, HOLD, 30 * 14);
    s = must(content, s, { type: 'StopMining' });
    const bio = s.cargo[BIOMASS]!;
    expect(bio).toBeGreaterThanOrEqual(18);
    s = travel(s, DOCK);
    const site = sector(DOCK).claimSites[0]!;
    s = { ...s, ship: { ...s.ship, x: site.x, y: site.y + 30 } };
    s = must(content, s, { type: 'Claim', site: site.id });
    s = { ...s, colonies: [{ ...s.colonies[0]!, storage: { 'resource.ferrite-plates': 40, 'resource.glass': 12, 'resource.coolant': 20 } }] };
    for (let i = 0; i < 2; i++) s = must(content, s, { type: 'Build', def: 'building.power.solar-array', socket: s.colonies[0]!.buildings.length });
    s = must(content, s, { type: 'Build', def: 'building.industry.chemical-plant', socket: s.colonies[0]!.buildings.length });
    const plant = s.colonies[0]!.buildings.at(-1)!;
    s = must(content, s, { type: 'Transfer', resource: BIOMASS, units: bio, direction: 'to-colony' });
    expect(applyCommand(content, s, cmd({ type: 'SetRecipe', building: plant.id, recipe: 'recipe.bio-gel' }))).toMatchObject({ ok: false, code: 'licence-locked', detail: content.recipes.get('recipe.bio-gel')!.requires!.lockedText });
    // Chapter 5.1's reward (Auntie Ool's plan) is the flag the recipe needs.
    expect(content.missions.get('mission.ch5.tail-of-the-giant')!.rewards).toContainEqual({ type: 'blueprint', plan: 'plan.recipe.bio-gel' });
    s = { ...s, flags: { ...s.flags, 'blueprint.plan.recipe.bio-gel': true } };
    s = must(content, s, { type: 'SetRecipe', building: plant.id, recipe: 'recipe.bio-gel' });
    s = steps(content, s, HOLD, 25 * 30 * 3 + 4);
    // Masterplan: bio-gel ×2 from biomass ×3 and coolant ×1, 25 s, chemical plant.
    expect(content.recipes.get('recipe.bio-gel')).toMatchObject({ machine: 'chemical', seconds: 25, inputs: { [BIOMASS]: 3, 'resource.coolant': 1 }, outputs: { [BIOGEL]: 2 } });
    expect(s.colonies[0]!.storage[BIOGEL]).toBe(6);
    assertInvariants(content, s);
  });
});

describe('people and creatures (masterplan v1.1 §10: sentient species vs non-sentient creatures)', () => {
  it('every species says whether it is a person; every contact in the Reach is people; every creature is not', () => {
    expect(content.species.size).toBeGreaterThanOrEqual(19);
    for (const id of ['species.human', 'species.klykk', 'species.glubbi', 'species.varkuun', 'species.ool', 'species.nimbri', 'species.thrum', 'species.quor', 'species.tessel', 'species.morrow', 'species.pelagi', 'species.eidu']) {
      expect(content.species.get(id), id).toMatchObject({ sentient: true, form: 'people' });
      expect(speciesReading(content, id)!.label).toBe('Person');
    }
    for (const id of ['species.shardling', 'species.spore-ray', 'species.armored-crawler', 'species.glassmother', 'species.comet-maw']) {
      expect(content.species.get(id), id).toMatchObject({ sentient: false, form: 'animal' });
      expect(speciesReading(content, id)!.label).toBe('Creature');
      expect(speciesReading(content, id)!.text).toMatch(/^Creature: .*not a person/);
    }
    expect(speciesReading(content, 'species.nacre-reef')).toMatchObject({ label: 'Living growth', sentient: false });
    for (const s of content.sectors.values()) for (const c of s.contacts) {
      expect(c.species.length, c.id).toBeGreaterThan(0);
      for (const sp of c.species) expect(isSentient(content, sp), `${c.id} ${sp}`).toBe(true);
    }
    for (const e of content.enemies.values()) if (e.creature) expect(e.species !== null && !isSentient(content, e.species), e.id).toBe(true);
    expect(content.enemies.get('enemy.creature.comet-maw')!.species).toBe('species.comet-maw');
    // Thrum grow like reef, but they are people: the scan says so in as many words.
    expect(speciesReading(content, 'species.thrum')!.text).toMatch(/^Person: .*never cut it/);
  });

  it('the target card reads a contact as a person and a creature as a creature', () => {
    const tuesday = sector(NURSERY).contacts.find((c) => c.id === 'contact.tuesday')!;
    let s = travel(inFarwatch(), NURSERY);
    s = { ...s, flags: { ...s.flags, 'nacre.tuesday': true }, ship: { ...s.ship, x: tuesday.x + 60, y: tuesday.y, vx: 0, vy: 0 } };
    s = must(content, s, { type: 'SelectTarget', target: tuesday.id });
    expect(selectTarget(content, s)).toMatchObject({ detail: 'Person · Thrum · signalling', reading: { species: 'species.thrum', label: 'Person', sentient: true } });
    // An Eidu pair is two people.
    expect(contactReadings(content, sector(TAIL).contacts.find((c) => c.id === 'contact.nim-tave')!).map((r) => r.label)).toEqual(['Person', 'Person']);
    // The Comet Maw, met in the Hollow: its card opens with what it is.
    const maw = content.enemies.get('enemy.creature.comet-maw')!;
    expect(speciesReading(content, maw.species!)).toMatchObject({ label: 'Creature', sentient: false });
  });

  it('nothing sentient is ever a mining target: Tuesday’s garden and the Accord buffer hold no rock, and content refuses a person cut for cargo', () => {
    const nursery = sector(NURSERY);
    const rocks = generateSectorRocks(content, NURSERY);
    for (const id of ['clearing.thrum-garden', 'clearing.accord-buffer']) {
      const c = nursery.field.clearings.find((k) => k.id === id)!;
      for (const a of rocks) expect(Math.hypot(a.x - c.x, a.y - c.y), id).toBeGreaterThanOrEqual(c.radius + a.radius);
    }
    // Tuesday lives in the garden.
    const tuesday = nursery.contacts.find((c) => c.id === 'contact.tuesday')!;
    const garden = nursery.field.clearings.find((k) => k.id === 'clearing.thrum-garden')!;
    expect(Math.hypot(tuesday.x - garden.x, tuesday.y - garden.y)).toBeLessThan(garden.radius);
    const refused = refusal((raw) => {
      raw.resources.resources.find((r) => r.id === BIOMASS)!.organism = 'species.thrum';
      raw.enemies.enemies.find((e) => e.id === 'enemy.creature.comet-maw')!.species = 'species.ool';
      const crewed = raw.enemies.enemies.find((e) => e.id === 'enemy.red-wake.skirmisher')!;
      crewed.species = 'species.shardling';
      raw.sectors.sectors.find((x) => x.id === NURSERY)!.contacts[0]!.species = ['species.spore-ray'];
      raw.species.species.find((x) => x.id === 'species.glassmother')!.sentient = true;
      raw.species.species.push({ id: 'species.mystery', name: 'Mystery', sentient: false, form: 'people', description: 'd', scan: 's' });
    });
    expect(refused).toMatch(/resource\.biomass: cut from species\.thrum, who are people; nothing sentient is ever a mining target/);
    expect(refused).toMatch(/enemy\.creature\.comet-maw: species\.ool is sentient; a person is never a creature to fight/);
    expect(refused).toMatch(/enemy\.red-wake\.skirmisher: a crewed ship's crew are people, not species\.shardling/);
    expect(refused).toMatch(/contact\.tuesday: species\.spore-ray is not a person; a contact is someone you talk to/);
    expect(refused).toMatch(/species\.glassmother: sentient true with form animal/);
    expect(refused).toMatch(/species\.mystery: sentient false with form people/);
    // A creature must say what it is.
    expect(refusal((raw) => { raw.enemies.enemies.find((e) => e.id === 'enemy.creature.comet-maw')!.species = null; })).toMatch(/enemy\.creature\.comet-maw: a creature names its species/);
    expect(refusal((raw) => { raw.sectors.sectors.find((x) => x.id === FARWATCH)!.contacts[0]!.species = ['species.nobody']; })).toMatch(/contact\.lian-quill: unknown species\.nobody/);
  });
});

describe('the three zones', () => {
  it('Farwatch keeps quiet water: the Lab’s roads, a road from each gate and the Shallows for docile grazers, watched by three buoys', () => {
    const fw = sector(FARWATCH);
    const rocks = generateSectorRocks(content, FARWATCH);
    expect(fw.field.clearings.map((c) => c.id)).toEqual(['clearing.lab-waters', 'clearing.pale-road', 'clearing.farwatch-shallows', 'clearing.nursery-road']);
    for (const c of fw.field.clearings) for (const a of rocks) expect(Math.hypot(a.x - c.x, a.y - c.y), c.id).toBeGreaterThanOrEqual(c.radius + a.radius);
    expect(fw.field.clearings.find((c) => c.id === 'clearing.farwatch-shallows')!.radius).toBeGreaterThanOrEqual(500);
    const buoys = fw.landmarks.filter((l) => l.sprite === 'station.farwatch.buoy');
    expect(buoys.length).toBe(3);
    // The Lab's raiders come late and few: poachers, never missile ships.
    expect(fw.threat!.firstDelaySeconds).toBeGreaterThan(sector(VAULT).threat!.firstDelaySeconds);
    expect(fw.threat!.enemies).not.toContain('enemy.red-wake.missile-raider');
  });

  it('the Nursery keeps the Cradle clear for the Glassmother, with the reef, the spore meadow and the moulting grounds round it', () => {
    const nursery = sector(NURSERY);
    const cradle = nursery.field.clearings.find((c) => c.id === 'clearing.nursery-cradle')!;
    // Doubled with its sector (M6-WORLD-SCALE): 1000, 200, radius 800 before.
    expect(cradle).toMatchObject({ name: 'The Cradle', x: 2000, y: 400, radius: 1600 });
    for (const a of generateSectorRocks(content, NURSERY)) expect(Math.hypot(a.x - cradle.x, a.y - cradle.y)).toBeGreaterThanOrEqual(cradle.radius + a.radius);
    // Nothing solid stands in it: no gate, contact or landmark.
    for (const p of [...nursery.gates, ...nursery.contacts, ...nursery.landmarks]) expect(Math.hypot(p.x - cradle.x, p.y - cradle.y), p.id).toBeGreaterThan(cradle.radius);
    // The glass moult lies at its rim (within 400 of it; 200 before the sector doubled).
    const moult = nursery.landmarks.find((l) => l.id === 'landmark.glass-moult')!;
    expect(Math.hypot(moult.x - cradle.x, moult.y - cradle.y)).toBeLessThan(cradle.radius + 400);
    // The Shell Drift filled the doubled sector's empty north-east (M6-WORLD-SCALE).
    expect(nursery.field.clusters.map((c) => c.id)).toEqual(['cluster.reef-wall', 'cluster.spore-meadow', 'cluster.moulting-grounds', 'cluster.shell-drift']);
  });

  it('the Silent Vault: eighteen pylons ring the Nave with three doors, the sealed Heart at its centre, three console alcoves inside and a causeway of open water from the gate', () => {
    const vault = sector(VAULT);
    const nave = vault.field.clearings.find((c) => c.id === 'clearing.vault-nave')!;
    // The vault moved whole when the sector doubled (M6-WORLD-SCALE): its centre from 900, -100; nothing inside resized.
    expect(nave).toMatchObject({ x: 1800, y: -200, radius: 720 });
    const rocks = generateSectorRocks(content, VAULT);
    for (const c of vault.field.clearings) for (const a of rocks) expect(Math.hypot(a.x - c.x, a.y - c.y), c.id).toBeGreaterThanOrEqual(c.radius + a.radius);
    const pylons = vault.landmarks.filter((l) => l.id.startsWith('landmark.vault-pylon-'));
    expect(pylons.length).toBe(18);
    for (const p of pylons) {
      expect(Math.round(Math.hypot(p.x - nave.x, p.y - nave.y))).toBe(820);
      expect(p.collisionRadius).toBeGreaterThan(30);
    }
    // A colonnade every 15 degrees with three doorways: the gaps at 180 (west, toward the gate), 300 and 60 degrees.
    const angles = pylons.map((p) => (((Math.atan2(p.y - nave.y, p.x - nave.x) * 180) / Math.PI) + 360) % 360).sort((a, b) => a - b);
    const ring = Array.from({ length: 24 }, (_, k) => k * 15 + 7.5).filter((d) => ![52.5, 67.5, 172.5, 187.5, 292.5, 307.5].includes(d));
    expect(angles.map((a) => Math.round(a * 2) / 2)).toEqual(ring);
    for (const door of [60, 180, 300]) for (const a of angles) expect(Math.abs(((a - door + 540) % 360) - 180), `door ${door}`).toBeGreaterThan(20);
    const heart = vault.landmarks.find((l) => l.id === 'landmark.vault-heart')!;
    expect([heart.x, heart.y]).toEqual([nave.x, nave.y]);
    const consoles = vault.field.clearings.filter((c) => c.id.startsWith('clearing.vault-console-'));
    expect(consoles.length).toBe(3);
    for (const c of consoles) expect(Math.hypot(c.x - nave.x, c.y - nave.y) + c.radius).toBeLessThan(nave.radius);
    // The causeway is unbroken from the approach by the gate to the threshold of the west door and into the Nave (the
    // doubled causeway meets the vault, which kept its size, through its east reach).
    const chain = ['clearing.vault-approach', 'clearing.vault-causeway-mid', 'clearing.vault-causeway', 'clearing.vault-causeway-east', 'clearing.vault-threshold', 'clearing.vault-nave'].map((id) => vault.field.clearings.find((c) => c.id === id)!);
    for (let i = 1; i < chain.length; i++) expect(Math.hypot(chain[i]!.x - chain[i - 1]!.x, chain[i]!.y - chain[i - 1]!.y), chain[i]!.id).toBeLessThan(chain[i]!.radius + chain[i - 1]!.radius);
    const gate = vault.gates[0]!;
    // Within 1400 of the approach's rim (700 before the sector doubled).
    expect(Math.hypot(gate.x - chain[0]!.x, gate.y - chain[0]!.y)).toBeLessThan(chain[0]!.radius + 1400);
    // A pilot cannot fly through a pylon, but can fly through a door.
    let s = travel(inFarwatch(), VAULT);
    const p0 = pylons[0]!;
    s = { ...s, ship: { ...s.ship, x: p0.x + 200, y: p0.y, vx: -200, vy: 0 } };
    s = steps(content, s, { thrust: { x: -1, y: 0 }, brake: false }, 60);
    expect(Math.hypot(s.ship.x - p0.x, s.ship.y - p0.y)).toBeGreaterThanOrEqual(p0.collisionRadius);
    // Danger: the vault's relic hunters carry missiles.
    expect(vault.threat!.enemies).toContain('enemy.red-wake.missile-raider');
  });

  it('salvage in Nacre gives Nacre goods, and pulses find the rich clusters', () => {
    const salvage = SECTORS.flatMap((id) => sector(id).landmarks).filter((l) => l.salvage !== null);
    expect(salvage.length).toBeGreaterThanOrEqual(4);
    for (const r of [BIOMASS, CHITIN, RELIC]) expect(salvage.some((l) => (l.salvage!.cargo[r] ?? 0) > 0), r).toBe(true);
    let s = travel(inFarwatch(), NURSERY);
    const wall = sector(NURSERY).field.clusters.find((c) => c.id === 'cluster.reef-wall')!;
    s = { ...s, ship: { ...s.ship, x: wall.x + 300, y: wall.y - 700 } };
    expect(pulseSignals(content, s)).toEqual(expect.arrayContaining([expect.objectContaining({ id: 'cluster.reef-wall', kind: 'ore' })]));
  });
});

describe('people Nacre is waiting for (chapter 6 casts them)', () => {
  const people = [
    { sector: FARWATCH, contact: 'contact.lian-quill', flag: 'nacre.quill', speakers: ['Dr. Lian Quill'], met: 'quill.met', species: 'species.human' },
    { sector: NURSERY, contact: 'contact.tuesday', flag: 'nacre.tuesday', speakers: ['Tuesday'], met: 'tuesday.met', species: 'species.thrum' },
    { sector: NURSERY, contact: 'contact.ink-in-a-cup', flag: 'nacre.ink-in-a-cup', speakers: ['Ink-in-a-Cup'], met: 'ink-in-a-cup.met', species: 'species.pelagi' },
    { sector: VAULT, contact: 'contact.prism-under-rain', flag: 'nacre.prism', speakers: ['Prism-Under-Rain'], met: 'prism.met', species: 'species.quor' },
  ];

  it('stay hidden until a mission calls them, then appear on the chart and talk; their conversations set story flags (the met flag first) and never pay', () => {
    for (const p of people) {
      const s = travel(inFarwatch(), p.sector);
      const sec = sector(p.sector);
      const c = sec.contacts.find((x) => x.id === p.contact)!;
      expect(c.appearsWith).toBe(p.flag);
      expect(c.species).toEqual([p.species]);
      const near = { ...s, ship: { ...s.ship, x: c.x + c.collisionRadius + 20, y: c.y, vx: 0, vy: 0 } };
      expect(visibleContacts(sec, near).some((x) => x.id === c.id)).toBe(false);
      expect(selectSectorMap(content, near).places.some((x) => x.id === c.id)).toBe(false);
      expect(applyCommand(content, near, cmd({ type: 'Talk', contact: c.id }))).toMatchObject({ ok: false, code: 'unknown-contact' });
      const called = { ...near, flags: { ...near.flags, [p.flag]: true as const } };
      expect(selectSectorMap(content, called).places.find((x) => x.id === c.id)).toMatchObject({ kind: 'contact' });
      const d = content.dialogues.get(c.dialogue)!;
      expect(new Set(Object.values(d.nodes).map((n) => n.speaker))).toEqual(new Set(p.speakers));
      // Chapter 6 (M4-17c) now casts them (tests/integration/chapter6.test.ts plays their scenes): a conversation only
      // sets story flags and Farwatch catalogue entries, never credits, cargo, standing or anything else, and the
      // first node sets the met flag whichever way it is answered.
      for (const n of Object.values(d.nodes)) for (const ch of n.choices) expect(ch.effects.every((e) => e.type === 'flag' || e.type === 'catalogue'), `${d.id} ${ch.id}`).toBe(true);
      for (const ch of d.nodes[d.start]!.choices) expect(ch.effects, `${d.id} ${ch.id}`).toContainEqual({ type: 'flag', key: p.met });
      for (let visit = 0; visit < 2; visit++) {
        let talk = must(content, visit === 0 ? called : { ...called, flags: { ...called.flags, [p.met]: true } }, { type: 'Talk', contact: c.id });
        for (let guard = 0; guard < 12 && talk.dialogue !== null; guard++) {
          const node = d.nodes[talk.dialogue.node]!;
          const pick = node.choices.find((x) => x.next !== null && x.requires.length === 0) ?? node.choices.find((x) => x.requires.length === 0)!;
          talk = must(content, talk, { type: 'ResolveChoice', dialogue: d.id, node: talk.dialogue.node, choice: pick.id });
        }
        expect(talk.dialogue).toBeNull();
        expect(talk.flags[p.met]).toBe(true);
        expect(talk.credits).toBe(called.credits);
        expect(talk.cargo).toEqual(called.cargo);
        expect(talk.reputation).toEqual(called.reputation);
        assertInvariants(content, talk);
      }
    }
  });

  it('every chapter 6 speaker wears their M5-ART-04 portrait, with the expressions chapter 6 dialogue uses', () => {
    // Batch M5-ART-04 part 1 made Quill's face; part 2 made Tuesday's, Ink-in-a-Cup's and Prism-Under-Rain's.
    const faces: Record<string, { portrait: string; species: string; expressions: string[] }> = {
      'Dr. Lian Quill': { portrait: 'portrait.human.quill', species: 'species.human', expressions: ['neutral', 'fascinated', 'alarmed', 'grave'] },
      Tuesday: { portrait: 'portrait.thrum.tuesday', species: 'species.thrum', expressions: ['neutral', 'cooking', 'sleuthing'] },
      'Ink-in-a-Cup': { portrait: 'portrait.pelagi.ink-in-a-cup', species: 'species.pelagi', expressions: ['neutral', 'polite', 'alarmed'] },
      'Prism-Under-Rain': { portrait: 'portrait.quor.prism-under-rain', species: 'species.quor', expressions: ['neutral', 'listening', 'resonant'] },
    };
    const speakers = people.flatMap((p) => p.speakers);
    expect(new Set(speakers)).toEqual(new Set(Object.keys(faces)));
    for (const p of people) {
      for (const speaker of p.speakers) {
        const want = faces[speaker]!;
        const entry = content.portraits.get(speaker)!;
        expect(entry.portrait, speaker).toBe(want.portrait);
        expect(entry.reason, speaker).toBeNull();
        expect(entry.expressions, speaker).toEqual(want.expressions);
        expect(entry.face, speaker).not.toBeNull();
        // The portrait id names the speaker's species, as the contact does.
        expect(p.species, speaker).toBe(want.species);
        expect(`species.${want.portrait.split('.')[1]}`, speaker).toBe(p.species);
        // Each expression is a cleaned PixelLab candidate with its provenance record (the compiler serves exactly these).
        for (const e of want.expressions) {
          const id = `${want.portrait}.${e}`;
          expect(existsSync(`art/pixellab/clean/${id}.png`), id).toBe(true);
          expect(bespokeProvenance(id), id).toMatchObject({ approval: 'candidate', tool: expect.stringMatching(/PixelLab/) });
        }
      }
    }
  });
});

describe('saves in Nacre', () => {
  it('round-trip in the Nursery mid-mining with parked sectors, the Lab market and a hold of biomass', () => {
    let s = travel(inFarwatch(), NURSERY);
    s = miningAt(s, BIOMASS);
    s = steps(content, s, HOLD, 90);
    expect(s.cargo[BIOMASS]).toBeGreaterThan(0);
    const back = decodeSave(encodeSave(s, 7, 1_800_000_000_000), content);
    if (!back.ok) throw new Error(back.detail);
    expect(back.value.state).toEqual(s);
    expect(Object.keys(back.value.state.sectorRocks)).toEqual(expect.arrayContaining([FARWATCH, APPROACH]));
    expect(back.value.state.markets[lab.id]!.stock[BIOMASS]).toBe(150);
  });

  it('a save from before Nacre existed (schema unchanged) opens the Lab at its content stock and lists the new goods at the Helix Gate and the Freeport', () => {
    const s = openWorld(createNewGame(content));
    const helix = station(HELIX).id;
    const free = station(FREEPORT).id;
    const strip = (stock: Record<string, number>) => Object.fromEntries(Object.entries(stock).filter(([r]) => ![CHITIN, RELIC, BIOGEL].includes(r)));
    const rest = Object.fromEntries(Object.entries(s.markets).filter(([id]) => id !== lab.id));
    const old: GameState = { ...s, markets: { ...rest, [helix]: { ...rest[helix]!, stock: strip(rest[helix]!.stock) }, [free]: { ...rest[free]!, stock: strip(rest[free]!.stock) } } };
    const d = decodeSave(encodeSave(old, 3, 1_800_000_000_000), content);
    if (!d.ok) throw new Error(d.detail);
    expect(d.value.state.markets[lab.id]!.stock[BIOMASS]).toBe(150);
    expect(d.value.state.markets[helix]!.stock[CHITIN]).toBe(6);
    expect(d.value.state.markets[free]!.stock[RELIC]).toBe(3);
  });
});

describe('Nacre maps, determinism, validation, art and theme', () => {
  it('the system chart shows three zones and the two local gates; the sector chart names the lane; the legend names the new goods', () => {
    const s = inFarwatch();
    const view = selectSystemMap(content, s);
    expect(view.name).toBe('Nacre');
    expect(view.sectors.map((x) => [x.name, x.here])).toEqual([['Farwatch Lab', true], ['Nursery', false], ['Silent Vault', false]]);
    // Its chart shows the two local gates (lanes to other systems belong on the Reach map); Pale's chart is unchanged.
    expect(view.lanes.length).toBe(2);
    expect(selectSystemMap(content, travel(s, APPROACH)).lanes.length).toBe(2);
    const chart = selectSectorMap(content, s);
    expect(chart.places.filter((p) => p.kind === 'gate').map((p) => p.note)).toEqual(expect.arrayContaining([expect.stringMatching(/Comet Approach in Pale · 1 fuel cell/)]));
    expect(chart.places.some((p) => p.kind === 'station' && p.name === 'Farwatch Lab')).toBe(true);
    const colours = new Set(Object.values(ROCK_COLOUR));
    expect(colours.size).toBe(Object.keys(ROCK_COLOUR).length);
    for (const r of [BIOMASS, CHITIN, RELIC]) expect(ROCK_COLOUR[r], r).toMatch(/^#[0-9A-F]{6}$/);
  });

  it('the same seeds give the same Nacre, and the same commands the same state', () => {
    for (const id of SECTORS) expect(generateSectorRocks(content, id)).toEqual(generateSectorRocks(content, id));
    const run = (): GameState => {
      let s = steps(content, inFarwatch(), { thrust: { x: 1, y: 0 }, brake: false }, 90);
      s = through(s, 'gate.farwatch.nursery');
      return steps(content, s, HOLD, 60);
    };
    const a = run();
    const b = run();
    expect({ ...a, processedCommands: [] }).toEqual({ ...b, processedCommands: [] });
    expect(a.sectorId).toBe(NURSERY);
  });

  it('content refuses a free lane into Nacre, a Lab market listing an unknown good, and a hidden contact with no conversation', () => {
    const refused = refusal((raw) => {
      raw.sectors.sectors.find((x) => x.id === APPROACH)!.gates.find((g) => g.id === lane.id)!.fuel = 0;
      raw.sectors.sectors.find((x) => x.id === FARWATCH)!.stations[0]!.market['resource.spores'] = { target: 10, stock: 10 };
      raw.sectors.sectors.find((x) => x.id === VAULT)!.contacts[0]!.dialogue = 'dialogue.prism.missing';
    });
    expect(refused).toMatch(/station\.nacre\.farwatch-lab: market lists unknown resource\.spores\b/);
    expect(refused).toMatch(/gate\.approach\.nacre-lane: fuel 0 does not match a lane/);
    expect(refused).toMatch(/gate\.approach\.nacre-lane: costs 0 fuel one way and 1 the other/);
    expect(refused).toMatch(/contact\.prism-under-rain: unknown dialogue\.prism\.missing/);
  });

  // Compiles the whole art set (seconds, more on a loaded machine): its own timeout, the assertions unchanged.
  it('art: reef, shell and relic stone read by their own marks; the Lab, the buoys and the vault are candidate art; the skies live; Nacre has its theme', { timeout: 30_000 }, async () => {
    const art = buildArt();
    expect(art.errors).toEqual([]);
    for (const family of ['reef', 'husk', 'relic']) for (const size of ['small', 'medium', 'large']) expect(art.sprites.get(`asteroid.${family}.${size}`)!.approval).toBe('candidate');
    for (const id of ['station.farwatch.lab', 'station.farwatch.buoy', 'station.meridian.vault-pylon', 'station.meridian.vault-heart']) expect(art.sprites.get(id)!.approval, id).toBe('candidate');
    const has = (id: string, colours: string[]): number => [...art.sprites.get(id)!.raster.colours()].filter((c) => colours.includes(c.toUpperCase().slice(0, 7))).length;
    // Reef fronds end in emerald polyp lights; relic stone carries gold Meridian inlays no other rock uses.
    expect(has('asteroid.reef.large', ['#EEFFC8'])).toBeGreaterThan(0);
    const gold = ['#FFE66B', '#D9A21E', '#FFFBD0'];
    expect(has('asteroid.relic.large', gold)).toBeGreaterThan(0);
    for (const other of ['ferrite', 'silicate', 'ice', 'carbon', 'quartz', 'nickel', 'volatile', 'xenon', 'reef', 'husk']) expect(has(`asteroid.${other}.large`, gold), other).toBe(0);
    // A shed shell is chitin brass; the reef is violet.
    expect(has('asteroid.husk.large', ['#A27A2E', '#D4AE4C'])).toBeGreaterThan(0);
    expect(has('asteroid.reef.large', ['#59458A', '#8770C1'])).toBeGreaterThan(0);
    const registry = art.json.get('registry.json') as { backgrounds: Record<string, { approval: string; layers: { id: string; kind: string; sky?: SkyBodySpec }[] }> };
    const skies = SECTORS.map((id) => registry.backgrounds[sector(id).background]!);
    for (const bg of skies) expect(bg.approval).toBe('candidate');
    // The nacreous gas shell is over Farwatch and the Vault; the Nursery's sky has the leviathan.
    for (const bg of [skies[0]!, skies[2]!]) expect(bg.layers.some((l) => l.sky?.kind === 'giant' && (l.sky as SkyGiantSpec).ramp[3] === '#E0CBE2'), bg.layers[0]!.id).toBe(true);
    const leviathan = skies[1]!.layers.find((l) => l.sky?.kind === 'leviathan')!.sky as SkyLeviathanSpec;
    expect(leviathan.radius).toBeGreaterThanOrEqual(120);
    expect(skies[1]!.layers.filter((l) => l.id.includes('reef')).length).toBe(2);
    for (const bg of skies) expect(bg.layers.some((l) => l.id.includes('spores') || l.id.includes('ribbon')), bg.layers[0]!.id).toBe(true);
    // It swims: frames a few seconds apart differ, its photophores pulse, and it never uses a colour outside its spec.
    const a = renderSkyFrame(leviathan, 10).pixels;
    const b = renderSkyFrame(leviathan, 14).pixels;
    let moved = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) moved++;
    expect(moved).toBeGreaterThan(400);
    const { audioManifest } = await import('../../src/audio/manifest.ts');
    expect(audioManifest().music.find((t) => t.system === NACRE)).toMatchObject({ id: 'music.nacre-gardens', title: 'Nacre Gardens', use: 'region' });
    for (const id of ['loop.mining.biomass', 'loop.mining.relic']) expect(audioManifest().loops.some((l) => l.id === id), id).toBe(true);
  });
});
