import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { audioManifest } from '../../src/audio/manifest.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import { buildQuote, planBill, withVoucher } from '../../src/domain/shipyard.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { enterSector, gateRoute, presentLandmarks } from '../../src/domain/world.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { withoutEndgameIn } from './endgame-helpers.ts';
import { assertInvariants, cmd, flyTo, must, openWorld, rawContent, steps } from './helpers.ts';

/**
 * M8-WORLD-RED (docs/design/campaign-ch7-8-2026-12.md §3.1, §3.2, §5.1): Red Meridian's three sectors, its gates, its
 * resources and recipe, the command centre, the capital bill and plans, the bosses, the convoy, the run and the relay
 * vault, as content the game loads and plays. No mission, contact or line of dialogue here: those are later tickets.
 */

const content = bundledContent();
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const SIEGE = 'sector.red-meridian.siege-line';
const DEN = 'sector.red-meridian.red-wake-den';
const GRAVE = 'sector.red-meridian.forge-graveyard';
const CROWN = 'sector.kepler.ore-crown';
const SECTORS = [SIEGE, DEN, GRAVE];
const R = (id: string): string => `resource.${id}`;

/** The starter ship in a sector at a point, the world open and raids held off. */
function at(sectorId: string, x: number, y: number, flags: Record<string, true> = {}): GameState {
  const events: GameEvent[] = [];
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  s = enterSector(content, s, sectorId, x, y, 0, events);
  return { ...s, credits: 50_000, flags: { ...s.flags, ...flags }, encounter: { ...s.encounter, nextSpawnTick: null } };
}

describe('Red Meridian: the system, its sectors and gates', () => {
  it('has its three sectors on the map, a tungsten core, and its own sequencer theme', () => {
    const sys = content.systems.get('system.red-meridian')!;
    expect(sys.sectors.map((x) => [x.sector, x.orbit, x.angle])).toEqual([[SIEGE, 0.44, 2.6], [DEN, 0.66, -2.2], [GRAVE, 0.86, 0.4]]);
    expect(sys.core).toEqual({ resource: R('tungsten-ore'), min: 4, max: 8 });
    for (const id of SECTORS) expect(content.sectors.get(id)!.system).toBe('system.red-meridian');
    const theme = audioManifest().music.find((m) => m.id === 'music.red-meridian')!;
    expect(theme).toMatchObject({ system: 'system.red-meridian', use: 'region', tempo: 92 });
    expect(theme.samples).toBeUndefined();
    expect(theme.scale).toEqual([0, 3, 5, 7, 10]);
  });

  it('every gate leads to a gate that leads back; the lane costs a fuel cell both ways, the local gates nothing', () => {
    const pairs: [string, string][] = [];
    for (const id of SECTORS) {
      for (const g of content.sectors.get(id)!.gates) {
        const back = content.sectors.get(g.to.sector)!.gates.find((x) => x.id === g.to.gate)!;
        expect(back.to, g.id).toEqual({ sector: id, gate: g.id });
        const lane = content.sectors.get(g.to.sector)!.system !== 'system.red-meridian';
        expect(g.fuel, g.id).toBe(lane ? 1 : 0);
        expect(back.fuel, back.id).toBe(g.fuel);
        pairs.push([g.id, back.id]);
      }
    }
    expect(pairs.map((p) => p[0]).sort()).toEqual(['gate.den.siege', 'gate.graveyard.siege', 'gate.siege.den', 'gate.siege.graveyard', 'gate.siege.kepler-lane', 'gate.siege.terminus-lane']);
    // Terminus's lane went in when T3 merged (both halves; tests/integration/terminus-world.test.ts flies it both ways).
    expect(pairs).toContainEqual(['gate.siege.terminus-lane', 'gate.broken.meridian-lane']);
  });

  it('Ore Crown’s new lane is shut until Red Meridian is unlocked, then flies to the Siege Line', () => {
    const lane = content.sectors.get(CROWN)!.gates.find((g) => g.id === 'gate.crown.meridian-lane')!;
    expect([lane.x, lane.y, lane.fuel]).toEqual([5300, -1500, 1]);
    expect(lane.requires).toEqual({ flag: 'unlock.red-meridian', lockedText: "Red Meridian's lane is sealed by Union and Helix order. The Silent Vault's findings open it (chapter 6)." });
    expect(gateRoute(content, CROWN, SIEGE, {})).toBeNull();
    expect(gateRoute(content, CROWN, GRAVE, { 'unlock.red-meridian': true })).toEqual(['gate.crown.meridian-lane', 'gate.siege.graveyard']);
    const here = at(CROWN, lane.x, lane.y);
    const shut = { ...here, ship: { ...here.ship, vx: 0, vy: 0 }, cargo: { ...here.cargo, [R('fuel-cell')]: 2 } };
    const refused = applyCommand(content, shut, cmd({ type: 'Jump', gate: lane.id }));
    expect(refused).toMatchObject({ ok: false });
    expect(JSON.stringify(refused)).toContain('sealed by Union and Helix order');
    const open = { ...shut, flags: { ...shut.flags, 'unlock.red-meridian': true as const } };
    const through = must(content, open, { type: 'Jump', gate: lane.id });
    expect(through.sectorId).toBe(SIEGE);
    assertInvariants(content, through);
  });

  it('adding the lane moved no rock anywhere in Kepler (or any other sector already built)', () => {
    const raw = rawContent();
    const old = JSON.parse(JSON.stringify(raw.sectors)) as { sectors: { id: string; gates: { id: string }[] }[] };
    const crown = old.sectors.find((x) => x.id === CROWN)!;
    crown.gates = crown.gates.filter((g) => g.id !== 'gate.crown.meridian-lane');
    // Terminus's half of the lane between the two systems leads into the Siege Line, so it goes with it.
    const broken = old.sectors.find((x) => x.id === 'sector.terminus.broken-gate')!;
    broken.gates = broken.gates.filter((g) => g.id !== 'gate.broken.meridian-lane');
    old.sectors = old.sectors.filter((x) => !SECTORS.includes(x.id));
    const systems = JSON.parse(JSON.stringify(raw.systems)) as { systems: { id: string; sectors: unknown[]; core?: unknown }[] };
    const red = systems.systems.find((x) => x.id === 'system.red-meridian')!;
    red.sectors = [];
    delete red.core;
    const scenarios = JSON.parse(JSON.stringify(raw.scenarios)) as { convoys: { sector: string }[]; runs: { sector: string }[] };
    scenarios.convoys = scenarios.convoys.filter((c) => !SECTORS.includes(c.sector));
    scenarios.runs = scenarios.runs.filter((c) => !SECTORS.includes(c.sector));
    // The campaign that plays there goes with it (M8-CAMPAIGN-CH7): chapter 7's missions, the dialogues its contacts and
    // missions open, its allied wings and the Red Meridian ambience.
    const placed = new Set((raw.sectors as { sectors: { id: string; contacts: { dialogue: string }[] }[] }).sectors.filter((x) => SECTORS.includes(x.id)).flatMap((x) => x.contacts.map((c) => c.dialogue)));
    const missions = JSON.parse(JSON.stringify(raw.missions)) as { missions: { id: string; chapter: number; requires: { missions: string[] }; stages: { objectives: { at?: string | null }[] }[] }[] };
    const ch7 = missions.missions.filter((m) => m.chapter === 7);
    for (const m of ch7) for (const d of JSON.stringify(m).match(/dialogue\.[a-z0-9.-]+/g) ?? []) placed.add(d);
    missions.missions = missions.missions.filter((m) => m.chapter !== 7);
    // Chapter 8 (Terminus) stays, without what it needs of Red Meridian (the M8-CAMPAIGN merge): 8.1's need for 7.3
    // (back to 6.3, the other way into Terminus) and the council objective's place at Zekk's chair.
    const gate = missions.missions.find((m) => m.id === 'mission.ch8.broken-gate')!;
    gate.requires.missions = ['mission.ch6.silent-vault'];
    for (const m of missions.missions) for (const st of m.stages) for (const o of st.objectives) if (o.at === 'contact.zekk-charter') o.at = null;
    const dialogues = (raw.dialogues as { id: string }[]).filter((d) => !placed.has(d.id));
    const expeditions = { ...(raw.expeditions as object), wings: [] };
    const ambience = JSON.parse(JSON.stringify(raw.ambience)) as { entries: { location: string }[]; sounds: { sector: string }[]; radioPace: { sector: string }[] };
    const inRed = (where: string): boolean => where.includes('.red-meridian.');
    ambience.entries = ambience.entries.filter((e) => !inRed(e.location));
    // Homecoming's party radio (M8-ENDGAME B1) remembers chapter 7 missions by name: those lines go with them.
    const kept = new Set(missions.missions.map((m) => m.id));
    ambience.entries = ambience.entries.filter((e) => ((e as { gate?: { missions?: string[] } }).gate?.missions ?? []).every((m) => kept.has(m)));
    ambience.sounds = ambience.sounds.filter((e) => !inRed(e.sector));
    ambience.radioPace = ambience.radioPace.filter((e) => !inRed(e.sector));
    // The endgame's pieces there (M8-ENDGAME B2: Range Trial, Two Fronts' shelf, the range crew) go with it.
    const before = loadContent(withoutEndgameIn({ ...raw, sectors: old, systems, scenarios, missions, dialogues, expeditions, ambience } as typeof raw, (id) => /^(sector|station)\.red-meridian\./.test(id)));
    for (const id of before.sectors.keys()) expect(generateSectorRocks(content, id), id).toEqual(generateSectorRocks(before, id));
  });

  it('each sector: its size, background, start, hazards and threat as designed, everything inside its edge', () => {
    const siege = content.sectors.get(SIEGE)!;
    expect([siege.halfWidth, siege.halfHeight, siege.background]).toEqual([6400, 4000, 'background.red-meridian.siege-line']);
    expect(siege.hazards.map((h) => [h.id, h.kind, h.x, h.y, h.radius, h.damagePerSecond])).toEqual([['hazard.siege.flare-shoal', 'heat', -4000, -2600, 900, 6]]);
    expect(siege.threat!.enemies).toEqual(['enemy.red-wake.skirmisher', 'enemy.red-wake.missile-raider', 'enemy.helix.patrol-corvette']);
    expect(siege.field.clearings.find((c) => c.id === 'clearing.siege.standoff')).toMatchObject({ x: 3800, y: 800, radius: 1600 });
    const den = content.sectors.get(DEN)!;
    expect([den.halfWidth, den.halfHeight]).toEqual([5600, 3800]);
    expect(den.hazards.map((h) => [h.id, h.x, h.y, h.radius, h.damagePerSecond])).toEqual([['hazard.den.scrap-burn', 3400, 2200, 700, 5]]);
    expect(den.threat!.enemies).toEqual(['enemy.scavenger.gnat']);
    const grave = content.sectors.get(GRAVE)!;
    expect([grave.halfWidth, grave.halfHeight, grave.stations.length]).toEqual([7200, 4400, 0]);
    expect(grave.hazards.map((h) => [h.id, h.x, h.y, h.radius, h.damagePerSecond])).toEqual([['hazard.graveyard.reactor-bloom', 2600, -2200, 1100, 8]]);
    expect(grave.threat!.enemies).toEqual(['enemy.scavenger.gnat', 'enemy.red-wake.breaker', 'enemy.red-wake.runner']);
    for (const id of SECTORS) {
      const s = content.sectors.get(id)!;
      for (const p of [s.start, ...s.gates, ...s.landmarks, ...s.stations, ...s.claimSites, ...s.contacts]) {
        expect(Math.abs(p.x), id).toBeLessThan(s.halfWidth);
        expect(Math.abs(p.y), id).toBeLessThan(s.halfHeight);
      }
    }
  });

  it('every sprite a Red Meridian sector names is built by the art pipeline', () => {
    const art = buildArt();
    for (const id of SECTORS) {
      const s = content.sectors.get(id)!;
      for (const l of s.landmarks) expect(art.sprites.has(l.sprite), l.sprite).toBe(true);
      for (const st of s.stations) expect(art.sprites.has(st.sprite), st.sprite).toBe(true);
      for (const c of s.claimSites) expect(art.sprites.has(c.sprite), c.sprite).toBe(true);
    }
    for (const id of ['station.siege-relay', 'station.farwatch.buoy', 'building.union.command-center', 'asteroid.tungsten.small', 'asteroid.tungsten.large-rich']) expect(art.sprites.has(id), id).toBe(true);
    expect(art.errors).toEqual([]);
  }, 60_000);
});

describe('Red Meridian: what is out there', () => {
  it('the four derelict capitals tow to the Charter Ring at 45% for 4,000 Cr', () => {
    const grave = content.sectors.get(GRAVE)!;
    const derelicts = grave.landmarks.filter((l) => l.recover !== null);
    expect(derelicts.map((l) => [l.id, l.recover!.hull])).toEqual([
      ['landmark.graveyard.unfinished-promise', 'hull.union.forge-ark'],
      ['landmark.graveyard.final-word', 'hull.helix.leviathan'],
      ['landmark.graveyard.long-memory', 'hull.tessel.mothership'],
      ['landmark.graveyard.open-hand', 'hull.union.worldbreaker'],
    ]);
    for (const l of derelicts) expect(l.recover).toMatchObject({ conditionPermille: 450, station: 'station.red-meridian.charter-ring', credits: 4000 });
    const wreck = derelicts[0]!;
    let s = at(GRAVE, wreck.x + 60, wreck.y);
    const credits = s.credits;
    const hangar = s.hangar.length;
    s = must(content, s, { type: 'RecoverWreck', landmark: wreck.id });
    expect(s.credits).toBe(credits - 4000);
    expect(s.hangar).toHaveLength(hangar + 1);
    expect(s.hangar.at(-1)).toMatchObject({ hullId: 'hull.union.forge-ark', station: 'station.red-meridian.charter-ring' });
    expect(presentLandmarks(grave, s).some((l) => l.id === wreck.id)).toBe(false);
    assertInvariants(content, s);
  });

  it('the Lantern Row lifepods are rescues for the Charter Ring; the relay drive and the picket wreck are there to find', () => {
    const siege = content.sectors.get(SIEGE)!;
    const pods = siege.landmarks.filter((l) => l.rescue !== null);
    expect(pods.map((l) => l.id)).toEqual(['landmark.lantern-row.pod-a', 'landmark.lantern-row.pod-b', 'landmark.lantern-row.pod-c']);
    for (const p of pods) {
      expect(p.sprite).toBe('station.lantern-pod');
      expect(p.rescue).toEqual({ item: R('lantern-pod'), station: 'station.red-meridian.charter-ring' });
      expect(p.salvage!.cargo).toEqual({ [R('lantern-pod')]: 1 });
    }
    expect(content.resources.get(R('lantern-pod'))!.protected).toBe(true);
    const drive = siege.landmarks.find((l) => l.id === 'landmark.siege-line.relay-log')!;
    expect([drive.kind, drive.sprite, drive.salvage]).toEqual(['wreck', 'station.siege-relay-drive', { credits: 0, cargo: {} }]);
    expect(siege.landmarks.find((l) => l.id === 'landmark.siege-line.picket-wreck')!.salvage!.cargo).toEqual({ [R('armour-tile')]: 4 });
  });

  it('the tungsten shelf is held for a pledged captain: no claim without the deed, a claim with it', () => {
    const site = content.sectors.get(GRAVE)!.claimSites.find((c) => c.id === 'site.red-meridian.forge-shelf')!;
    expect(site.sockets).toHaveLength(8);
    expect(site.requires).toEqual({ flag: 'deed.forge-shelf', lockedText: 'The Charter Ring holds this shelf for a pledged captain (chapter 7.1)' });
    const s = at(GRAVE, site.x, site.y + site.manageRadius - 25);
    const refused = applyCommand(content, s, cmd({ type: 'Claim', site: site.id }));
    expect(refused).toMatchObject({ ok: false });
    const claimed = must(content, { ...s, flags: { ...s.flags, 'deed.forge-shelf': true } }, { type: 'Claim', site: site.id });
    expect(claimed.colonies.some((c) => c.site === site.id)).toBe(true);
    assertInvariants(content, claimed);
  });

  it('tungsten comes off the rock with the starter laser, slower than ferrite', () => {
    const tungsten = content.resources.get(R('tungsten-ore'))!;
    expect(tungsten).toMatchObject({ kind: 'raw', referencePrice: 70, hardnessPermille: 550, asteroidSprite: 'asteroid.tungsten' });
    let s = at(SIEGE, -1800, -1800);
    const rock = s.asteroids.filter((a) => a.resource === tungsten.id && a.remaining > 10).sort((a, b) => Math.hypot(a.x - s.ship.x, a.y - s.ship.y) - Math.hypot(b.x - s.ship.x, b.y - s.ship.y))[0]!;
    s = must(content, s, { type: 'SelectTarget', target: rock.id });
    s = flyTo(content, s, rock.x, rock.y, rock.radius + 40);
    s = must(content, s, { type: 'StartMining' });
    for (let i = 0; i < 60 * 30 && (s.cargo[tungsten.id] ?? 0) < 3; i++) s = steps(content, s, HOLD, 1);
    expect(s.cargo[tungsten.id] ?? 0).toBeGreaterThanOrEqual(3);
    assertInvariants(content, s);
  }, 60_000);

  it('the convoy and the run lie inside the Siege Line; the run needs the relay’s log', () => {
    const siege = content.sectors.get(SIEGE)!;
    const convoy = content.scenarios.convoys.get('convoy.red-meridian.lantern-convoy')!;
    expect(convoy.sector).toBe(SIEGE);
    expect(convoy.ships.map((x) => x.sprite)).toEqual(['hull.union.mule', 'hull.union.mule', 'hull.glubbi.hearth']);
    const run = content.scenarios.runs.get('run.red-meridian.array-run')!;
    expect(run.requires).toMatchObject({ flag: 'relay.read', label: 'the relay’s log'.replace('’', "'") });
    expect(run.waypoints.at(-1)).toMatchObject({ x: 5000, y: 2400 });
    for (const p of [...convoy.path, run.start, ...run.waypoints]) {
      expect(Math.abs(p.x)).toBeLessThan(siege.halfWidth - 400);
      expect(Math.abs(p.y)).toBeLessThan(siege.halfHeight - 400);
    }
  });

  it('the relay vault: two junction buoys 1,500 out, woken in order, drawn as the relay and two buoys', () => {
    const v = content.vaults.get('vault.red-meridian.line-relay')!;
    expect([v.sector, v.x, v.y]).toEqual([SIEGE, 1400, -300]);
    expect(v.consoles.map((c) => Math.hypot(c.x - v.x, c.y - v.y))).toEqual([1500, 1500]);
    expect(v.sequence).toHaveLength(2);
    expect(v.sentries).toEqual([]);
    expect(v.look).toEqual({ seal: 'station.siege-relay', sealOpen: 'station.siege-relay', console: 'station.farwatch.buoy' });
    // Every other vault keeps the Meridian look it always had.
    for (const o of content.vaults.values()) if (o.id !== v.id) expect(o.look).toEqual({ seal: 'station.meridian.vault-seal', sealOpen: 'station.meridian.vault-seal.open', console: 'station.meridian.vault-console' });
  });
});

describe('Red Meridian: industry and bosses', () => {
  it('armour tiles from tungsten at a smelter; capital sections sold only at Helix Gate; the command centre without command points', () => {
    expect(content.recipes.get('recipe.armour-tile')).toMatchObject({ machine: 'smelter', seconds: 35, inputs: { [R('tungsten-ore')]: 2, [R('alloy-plates')]: 2 }, outputs: { [R('armour-tile')]: 2 } });
    const selling = [...content.sectors.values()].flatMap((s) => s.stations).filter((st) => st.market[R('capital-section')] !== undefined).map((st) => st.id);
    expect(selling).toEqual(['station.kepler.helix-gate']);
    const cc = content.buildings.get('building.industry.command-center')!;
    expect(cc).toMatchObject({ sprite: 'building.union.command-center', power: -15, cost: { credits: 15000, materials: { [R('alloy-plates')]: 40, [R('power-core')]: 6 } } });
    expect(cc.requires!.flag).toBe('blueprint.plan.building.command-center');
    // The loader gives every building `commandPoints` (0 unless authored, M8-ENGINE); chapter 7 (M8-CAMPAIGN-CH7, plan
    // D14) authors the centre's: 6, one capital's command cost, and no other building has any.
    expect(cc.commandPoints).toBe(6);
    expect(content.fleet.commandCost.C).toBe(6);
    const raw = JSON.parse(readFileSync('content/buildings.json', 'utf8')) as { buildings: Record<string, unknown>[] };
    expect(raw.buildings.filter((b) => 'commandPoints' in b).map((b) => b['id'])).toEqual([cc.id]);
  });

  it('the capital bill: six materials and 35,000 Cr over six minutes; five plans, each behind its blueprint', () => {
    expect(content.shipyard.classes.C).toEqual({ materials: { [R('alloy-plates')]: 220, [R('carbon-composite')]: 70, [R('circuit')]: 50, [R('power-core')]: 20, [R('shield-coil')]: 16, [R('armour-tile')]: 40 }, credits: 35000, seconds: 360 });
    const plans = ['plan.hull.union.forge-ark', 'plan.hull.helix.leviathan', 'plan.hull.tessel.mothership', 'plan.hull.union.worldbreaker', 'plan.hull.meridian.meridian-one'];
    for (const id of plans) {
      const plan = content.shipyard.plans.get(id)!;
      expect(plan.requires!.flag, id).toBe(`blueprint.${id}`);
      expect(planBill(content, plan).hullClass).toBe('C');
    }
    // Meridian One's extras (merge of T2 and T3, plan §5.1 "What T2 changed"): exotic matter 12, a phase matrix and
    // relic cores 3, 6,710 Cr of the class bill's 20% cap (6,854); T2 had relic cores 7 until Terminus's goods existed.
    const m1 = planBill(content, content.shipyard.plans.get('plan.hull.meridian.meridian-one')!).materials;
    expect([m1[R('exotic-matter')], m1[R('phase-matrix')], m1[R('relic-core')]]).toEqual([12, 1, 3]);
    const price = (r: string): number => content.resources.get(R(r))!.referencePrice;
    expect(12 * price('exotic-matter') + price('phase-matrix') + 3 * price('relic-core')).toBe(6710);
    // A capital voucher's share comes off every line and the fee, rounded in your favour.
    const bill = planBill(content, content.shipyard.plans.get('plan.hull.union.forge-ark')!);
    const half = withVoucher(bill, { id: 'voucher.test', hull: null, hullClass: 'C', partsPermille: 500, assemblyPermille: 500, text: 'test' });
    expect(half).toEqual({ materials: { [R('alloy-plates')]: 110, [R('carbon-composite')]: 35, [R('circuit')]: 25, [R('power-core')]: 10, [R('shield-coil')]: 8, [R('armour-tile')]: 20 }, credits: 17500 });
  });

  it('a shipyard quotes the capital bill: locked without the blueprint, short of storage with it', () => {
    const SITE = 'site.anchor.first-claim';
    const site = content.sectors.get('sector.anchor.dock-nine')!.claimSites[0]!;
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = { ...s, credits: 80_000, flags: { ...s.flags, 'licence.smelter': true, 'licence.assembler': true, 'shipyard.authorization': true }, encounter: { ...s.encounter, nextSpawnTick: null } };
    s = flyTo(content, s, site.x, site.y, site.manageRadius - 25);
    s = must(content, s, { type: 'Claim', site: SITE });
    const colony = s.colonies[0]!;
    s = { ...s, colonies: [{ ...colony, storage: { ...colony.storage, [R('alloy-plates')]: 36, [R('power-core')]: 4, [R('ferrite-plates')]: 28, [R('glass')]: 10 } }] };
    s = must(content, s, { type: 'Build', def: 'building.industry.shipyard', socket: 7 });
    const yard = s.colonies[0]!.buildings.find((b) => b.def === 'building.industry.shipyard')!.id;
    expect(buildQuote(content, s, s.colonies[0]!, yard, 'plan.hull.union.forge-ark')!.blocker).toBe("Needs the Forge Ark plan (Ivo's capital, chapter 7.2)");
    const planned = { ...s, flags: { ...s.flags, 'blueprint.plan.hull.union.forge-ark': true as const } };
    const quote = buildQuote(content, planned, planned.colonies[0]!, yard, 'plan.hull.union.forge-ark')!;
    expect(quote.blocker).toMatch(/^Storage is short/);
    expect(quote.lines.find((l) => l.resource === R('armour-tile'))).toEqual({ resource: R('armour-tile'), need: 40, have: 0, missing: 40 });
    expect(quote.seconds).toBe(360);
    expect(quote.credits).toBe(35000);
  });

  it('the Siege Ark, the Aegis and the line relay: three bosses on the encounter system', () => {
    const ark = content.enemies.get('enemy.red-wake.siege-ark')!;
    expect([ark.faction, ark.sprite]).toEqual(['faction.red-wake', 'hull.union.forge-ark']);
    expect(ark.boss!.phases.map((p) => [p.id, p.belowPermille])).toEqual([['ram-line', 1000], ['forge-broadside', 650], ['scuttle-crews', 300]]);
    expect(ark.boss!.phases[0]!.ram).not.toBeNull();
    expect(ark.boss!.phases[2]!.escorts).toEqual({ enemy: 'enemy.red-wake.missile-raider', count: 2 });
    // About 1.4 times the Crownbreaker's hull.
    expect(ark.hull / content.enemies.get('enemy.red-wake.crownbreaker')!.hull).toBeGreaterThan(1.2);
    const aegis = content.enemies.get('enemy.helix.aegis')!;
    expect([aegis.faction, aegis.sprite]).toEqual(['faction.helix-consortium', 'hull.helix.dominion']);
    expect(aegis.boss!.phases.map((p) => p.id)).toEqual(['shield-wall', 'battle-hulls', 'citadel-lance']);
    expect(aegis.boss!.phases[0]!.shieldWall).not.toBeNull();
    const relay = content.enemies.get('enemy.red-wake.line-relay')!;
    expect([relay.faction, relay.sprite, relay.construct, relay.captureHull]).toEqual(['faction.red-wake', 'station.siege-relay', true, null]);
    expect(relay.boss!.phases.map((p) => [p.escorts, p.telegraph, p.banner])).toEqual([
      [{ enemy: 'enemy.red-wake.skirmisher', count: 2 }, 'RELAY PULSES: pickets launch', 'PICKETS · CLEAR THEM'],
      [{ enemy: 'enemy.red-wake.skirmisher', count: 2 }, 'RELAY PULSES: pickets launch', 'PICKETS · CLEAR THEM'],
    ]);
  });

  it('no Red Meridian text has an em dash, and a missing far gate is refused by the loader', () => {
    const text = JSON.stringify([...SECTORS.map((id) => content.sectors.get(id)), content.enemies.get('enemy.red-wake.siege-ark'), content.enemies.get('enemy.helix.aegis'), content.enemies.get('enemy.red-wake.line-relay'), content.vaults.get('vault.red-meridian.line-relay')]);
    expect(text.includes(String.fromCharCode(0x2014))).toBe(false);
    const raw = rawContent();
    const sectors = JSON.parse(JSON.stringify(raw.sectors)) as { sectors: { id: string; gates: Record<string, unknown>[] }[] };
    expect(() => loadContent({ ...raw, sectors } as typeof raw)).not.toThrow();
    // The Terminus Lane without its far half (as it stood before T3 merged) is refused.
    const broken = sectors.sectors.find((x) => x.id === 'sector.terminus.broken-gate')!;
    broken.gates = broken.gates.filter((g) => g['id'] !== 'gate.broken.meridian-lane');
    expect(() => loadContent({ ...raw, sectors } as typeof raw)).toThrow();
  });
});
