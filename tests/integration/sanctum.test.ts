import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeSave, SAVE_SCHEMA_VERSION } from '../../src/application/save-codec.ts';
import { selectSanctum, selectTarget, selectWorkshop } from '../../src/application/selectors.ts';
import { selectSectorMap } from '../../src/application/navigation.ts';
import { cueForEvent } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent, sanctumProblems } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import { homeStation } from '../../src/domain/combat.ts';
import type { StationDef } from '../../src/domain/content-types.ts';
import { createNewGame, generateSectorRocks } from '../../src/domain/new-game.ts';
import { isSanctum, portsOf, sanctumRefitBlocker, stationCharted, stepSanctums } from '../../src/domain/sanctum.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { SCANNER_RANGE, stepWorld } from '../../src/domain/world-step.ts';
import { stationCircles } from '../../src/domain/docking.ts';
import { assertInvariants, cmd, must, openWorld, rawContent } from './helpers.ts';

/**
 * The Ninth, the first sigil sanctum (M7-SANCTUM-01; owner 2026-12-07, docs/design/magitech/sanctums/README.md):
 * a station entry of kind "sanctum" in the Glass Shoal that sells and fits the four sigils, and only refits sigil
 * sockets; the Freeport no longer sells them and points you there; it is charted by the scanner or mission 3.2 and
 * its keeper hails you at the dock; old saves that bought sigils at the Freeport still load.
 */
const content = bundledContent();
const NINTH = 'station.drift.ninth';
const FREEPORT = 'station.drift.freeport';
const SHOAL = [...content.sectors.values()].find((x) => x.stations.some((st) => st.id === NINTH))!;
const ninth = SHOAL.stations.find((x) => x.id === NINTH)!;
const ARC = 'module.sigil.arc-chain';
const FOLD = 'module.sigil.fold';
const SIGILS = ['module.sigil.ripple-ward', ARC, 'module.sigil.sunseed', FOLD];
const HOLD = { thrust: { x: 0, y: 0 }, brake: true };

/** In the Glass Shoal on a Jackal, `distance` below the Ninth, still, with credits. */
function nearNinth(distance: number, flags: Record<string, true> = {}): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  s = enterSector(content, s, SHOAL.id, ninth.x, ninth.y + distance, 0, []);
  return { ...s, flags: { ...s.flags, ...flags }, hullId: 'hull.ragline.jackal', fit: {}, modules: {}, fitVersion: s.fitVersion + 1, credits: 20_000, ship: { ...s.ship, vx: 0, vy: 0 } };
}

function docked(): GameState {
  return must(content, must(content, nearNinth(ninth.collisionRadius + 40), { type: 'Dock', station: NINTH }), { type: 'SkipDocking' });
}

describe('the Ninth in content', () => {
  it('is a sanctum in the Glass Shoal at the concept position, kept by Held-Chord, selling exactly the four sigils', () => {
    expect(SHOAL.id).toBe('sector.drift.glass-shoal');
    // Built as a port (M7-STATION-03): moved 200 north into a clearer patch, its bubble twice the size, its content
    // sprite the ward gate (the turning body is drawn with it: src/render/ports/ninth.ts).
    expect(ninth).toMatchObject({ kind: 'sanctum', x: -700, y: -2000, collisionRadius: 176, sprite: 'station.sanctum.ninth-port', hangar: [], repairPricePerHull: 0 });
    expect(ninth.sanctum).toMatchObject({ keeper: 'Held-Chord', species: 'species.quor' });
    expect(ninth.moduleShop).toEqual(SIGILS);
    expect(Object.keys(ninth.market)).toEqual([]);
    expect(ninth.dockRadius).toBeGreaterThan(ninth.collisionRadius);
    // Every other station is an ordinary port with no keeper.
    for (const sec of content.sectors.values()) for (const st of sec.stations) if (st.id !== NINTH) expect(st).toMatchObject({ kind: 'station', sanctum: null });
  });

  it('the Freeport no longer sells sigils and its Workshop points to the Ninth', () => {
    const freeport = [...content.sectors.values()].flatMap((x) => x.stations).find((x) => x.id === FREEPORT)!;
    expect(freeport.moduleShop.some((m) => m.startsWith('module.sigil.'))).toBe(false);
    expect(content.sigils.pointers).toEqual([expect.objectContaining({ station: FREEPORT })]);
    const sector = [...content.sectors.values()].find((x) => x.stations.includes(freeport))!;
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = enterSector(content, s, sector.id, freeport.x, freeport.y + freeport.collisionRadius + 40, 0, []);
    s = { ...s, dockedAt: FREEPORT };
    const shop = selectWorkshop(content, s)!;
    expect(shop.sanctum).toBe(false);
    expect(shop.sigilPointer?.line).toMatch(/the Ninth/);
    expect(shop.sigilPointer?.line).not.toMatch(/—/);
    expect(applyCommand(content, { ...s, credits: 10_000 }, cmd({ type: 'BuyModule', module: ARC })).ok).toBe(false);
  });

  it('keeps the Glass Shoal rock fields where they were and the Ninth clear of rocks', () => {
    const rocks = generateSectorRocks(content, SHOAL.id);
    // As a port (M7-STATION-03) its dock reach is wider than the patch: every rock clears its hull, and every berth
    // and mouth by the widest ship it takes (two rocks lie inside the reach, well off every approach).
    const widest = { S: 17, M: 32, H: 58, C: 113 } as const;
    for (const r of rocks) {
      for (const c of stationCircles(ninth)) expect(Math.hypot(r.x - c.x, r.y - c.y), r.id).toBeGreaterThan(c.radius + r.radius + 40);
      for (const b of ninth.berths) {
        const w = Math.max(...b.classes.map((k) => widest[k]));
        for (const [x, y] of [[b.x, b.y], [b.mouthX, b.mouthY]] as const) expect(Math.hypot(r.x - ninth.x - x, r.y - ninth.y - y), `${r.id} ${b.id}`).toBeGreaterThan(w + r.radius + 30);
      }
    }
    expect(rocks.filter((r) => Math.hypot(r.x - ninth.x, r.y - ninth.y) < ninth.dockRadius).map((r) => r.id).sort()).toEqual(['asteroid.279', 'asteroid.604']);
    // The layout ignores sanctums: the same rocks as content without the Ninth (saves store rocks as changes to it).
    const raw = rawContent();
    const file = raw.sectors as { sectors: { stations: { id: string }[] }[] };
    const sectors = { ...file, sectors: file.sectors.map((sec) => ({ ...sec, stations: sec.stations.filter((st) => st.id !== NINTH) })) };
    const sig = raw.sigils as Record<string, unknown>;
    const before = loadContent({ ...raw, sectors, sigils: { ...sig, shops: [], pointers: [] } });
    expect(rocks).toEqual(generateSectorRocks(before, SHOAL.id));
  });

  it('refuses sanctum content that does not add up', () => {
    const slotTypeOf = (m: string): string | undefined => content.modules.get(m)?.slotType;
    const known = (x: string): boolean => content.species.has(x);
    expect(sanctumProblems(ninth, known, slotTypeOf)).toEqual([]);
    const bad = (patch: Partial<StationDef>): string[] => sanctumProblems({ ...ninth, ...patch } as StationDef, known, slotTypeOf);
    expect(bad({ sanctum: null }).join()).toMatch(/keeper/);
    expect(bad({ sanctum: { ...ninth.sanctum!, species: 'species.nobody' } }).join()).toMatch(/species/);
    expect(bad({ moduleShop: [...SIGILS, 'module.weapon.autocannon-mk1'] }).join()).toMatch(/sigil/);
    expect(bad({ hangar: ['hull.union.kestrel'] }).length).toBeGreaterThan(0);
    expect(bad({ repairPricePerHull: 10 }).length).toBeGreaterThan(0);
    expect(bad({ kind: 'station' }).join()).toMatch(/keeper/);
    // Through the loader: an unknown kind, and a pointer at a station that also sells sigils.
    const raw = rawContent();
    const file = raw.sectors as { sectors: { id: string; stations: Record<string, unknown>[] }[] };
    const odd = { ...file, sectors: file.sectors.map((sec) => ({ ...sec, stations: sec.stations.map((st) => (st['id'] === NINTH ? { ...st, kind: 'temple' } : st)) })) };
    expect(() => loadContent({ ...raw, sectors: odd })).toThrow();
    const sig = raw.sigils as { shops: { station: string; sigils: string[] }[] };
    expect(() => loadContent({ ...raw, sigils: { ...sig, shops: [...sig.shops, { station: FREEPORT, sigils: [FOLD] }] } })).toThrow(/pointer|sells/);
  });
});

describe('the Ninth in play', () => {
  it('docks, sells and fits a sigil with the ordinary commands, and refits only sigil sockets', () => {
    let s = docked();
    expect(s.dockedAt).toBe(NINTH);
    s = must(content, s, { type: 'BuyModule', module: ARC });
    const arc = Object.entries(s.modules).find(([, m]) => m === ARC)![0];
    s = must(content, s, { type: 'Install', instance: arc, slot: 'sigil-1', expectedFitVersion: s.fitVersion });
    expect(s.fit['sigil-1']).toBe(arc);
    assertInvariants(content, s);
    // A gun bought elsewhere sits in the locker: the sanctum will not fit it, nor take a weapon off, nor repair.
    const gun = 'module-instance.gun';
    const withGun: GameState = { ...s, modules: { ...s.modules, [gun]: 'module.weapon.autocannon-mk1' } };
    const install = applyCommand(content, withGun, cmd({ type: 'Install', instance: gun, slot: 'weapon-1', expectedFitVersion: withGun.fitVersion }));
    expect(install.ok ? null : install.code).toBe('sanctum');
    const fitted: GameState = { ...withGun, fit: { ...withGun.fit, 'weapon-1': gun } };
    const off = applyCommand(content, fitted, cmd({ type: 'Uninstall', slot: 'weapon-1', expectedFitVersion: fitted.fitVersion }));
    expect(off.ok ? null : off.code).toBe('sanctum');
    const hurt: GameState = { ...s, combat: { ...s.combat, hull: s.combat.hull - 5000 } };
    const repair = applyCommand(content, hurt, cmd({ type: 'Repair' }));
    expect(repair.ok ? null : repair.code).toBe('sanctum');
    // The sigil comes out again; undocking works as anywhere.
    s = must(content, s, { type: 'Uninstall', slot: 'sigil-1', expectedFitVersion: s.fitVersion });
    s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    expect(s.dockedAt).toBeNull();
  });

  it('shows the sigil sockets only, no repair, and the keeper page', () => {
    const s = docked();
    const shop = selectWorkshop(content, s)!;
    expect(shop.sanctum).toBe(true);
    expect(shop.slots.length).toBeGreaterThan(0);
    expect(shop.slots.every((x) => x.type === 'sigil')).toBe(true);
    expect(shop.repair).toBeNull();
    expect(shop.lockedSpots).toEqual([]);
    expect(shop.slots[0]!.offers.map((o) => o.module.id).sort()).toEqual([...SIGILS].sort());
    const keeper = selectSanctum(content, s)!;
    expect(keeper).toMatchObject({ station: 'The Ninth', keeper: 'Held-Chord', species: 'Quor' });
    expect(keeper.stock).toHaveLength(4);
    for (const words of [keeper.hail, keeper.bench, keeper.about]) expect(words).not.toMatch(/—/);
    expect(selectSanctum(content, nearNinth(500))).toBeNull();
  });

  it('is charted by the passive scanner, then hails you once each time you come into dock range', () => {
    // Far out: not on the map yet.
    let s = nearNinth(SCANNER_RANGE + 200);
    expect(stationCharted(s, ninth)).toBe(false);
    expect(selectSectorMap(content, s).places.some((p) => p.id === NINTH)).toBe(false);
    const chartsNinth = (e: GameEvent): boolean => e.type === 'Discovered' && e.landmark === NINTH;
    expect(stepWorld(content, s, HOLD).events.some(chartsNinth)).toBe(false);
    // Into scanner range: charted, with a Discovered event.
    const out = stepWorld(content, nearNinth(SCANNER_RANGE - 10), HOLD);
    expect(out.events).toContainEqual(expect.objectContaining({ type: 'Discovered', landmark: NINTH }));
    s = out.state;
    expect(stationCharted(s, ninth)).toBe(true);
    expect(selectSectorMap(content, s).places.find((p) => p.id === NINTH)?.note).toMatch(/Held-Chord/);
    // No second Discovered.
    expect(stepWorld(content, s, HOLD).events.some(chartsNinth)).toBe(false);
    // Crossing into dock range: the hail.
    const outside = { ...s, ship: { ...s.ship, y: ninth.y + ninth.dockRadius + 1 } };
    const inside = { ...s, ship: { ...s.ship, y: ninth.y + ninth.dockRadius - 20 } };
    const hail: GameEvent[] = [];
    expect(stepSanctums(SHOAL, outside, inside, SCANNER_RANGE, hail)).toEqual({});
    expect(hail).toEqual([{ type: 'SanctumHailed', station: NINTH }]);
    const again: GameEvent[] = [];
    stepSanctums(SHOAL, inside, inside, SCANNER_RANGE, again);
    expect(again).toEqual([]);
    expect(() => cueForEvent({ type: 'SanctumHailed', station: NINTH })).not.toThrow();
    // Docked: nothing.
    const quiet: GameEvent[] = [];
    stepSanctums(SHOAL, outside, { ...inside, dockedAt: NINTH }, SCANNER_RANGE, quiet);
    expect(quiet).toEqual([]);
    // A NaN position charts nothing.
    const nan: GameEvent[] = [];
    expect(stepSanctums(SHOAL, outside, { ...inside, ship: { ...inside.ship, x: Number.NaN } }, SCANNER_RANGE, nan)).toEqual({});
    expect(nan).toEqual([]);
  });

  it('mission 3.2 charts it (stage and reward), and the target line says what it is', () => {
    const m = content.missions.get('mission.ch3.no-captain')!;
    const flags = JSON.stringify(m);
    expect(flags.match(/seen\.station\.drift\.ninth/g)?.length).toBe(2);
    const s = nearNinth(500, { 'seen.station.drift.ninth': true });
    expect(stationCharted(s, ninth)).toBe(true);
    expect(selectTarget(content, { ...s, target: NINTH })?.detail).toBe('Sigil sanctum · Held-Chord, Quor tuner');
  });

  it('is never a port: tows, captures and yard deliveries go to a real station', () => {
    expect(isSanctum(ninth)).toBe(true);
    expect(portsOf(SHOAL).some((x) => x.id === NINTH)).toBe(false);
    expect(homeStation(content, SHOAL).station.id).not.toBe(NINTH);
    expect(sanctumRefitBlocker(ninth, 'weapon')).toMatch(/sigil sockets only/);
    expect(sanctumRefitBlocker(ninth, 'sigil')).toBeNull();
    expect(sanctumRefitBlocker(undefined, 'weapon')).toBeNull();
  });
});

describe('old saves', () => {
  it('a schema 31 save that bought sigils at the Freeport (afbdf3c) loads with its sigils and the Ninth added', () => {
    const text = readFileSync('tests/fixtures/save-v31-freeport-sigils-bought.json', 'utf8').trim();
    const raw = JSON.parse((JSON.parse(text) as { payload: string }).payload) as Record<string, unknown>;
    expect(raw['schemaVersion']).toBe(31);
    expect(SAVE_SCHEMA_VERSION).toBe(35);
    const d = decodeSave(text, content);
    if (!d.ok) throw new Error(`${d.code}: ${d.detail}`);
    const s = d.value.state;
    expect(s.dockedAt).toBe(FREEPORT);
    expect(s.fit['sigil-1']).toBeDefined();
    expect(s.modules[s.fit['sigil-1']!]).toBe(ARC);
    expect(Object.values(s.modules)).toContain(FOLD);
    expect(s.credits).toBe(raw['credits']);
    expect(s.markets[NINTH]).toBeDefined();
    assertInvariants(content, s);
    // It plays on: undock from the Freeport.
    expect(must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' }).dockedAt).toBeNull();
  });
});
