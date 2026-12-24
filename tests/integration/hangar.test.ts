import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectHangar, selectWorkshop } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, MAX_SHIPS } from '../../src/domain/commands.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { enterSector, stationApron } from '../../src/domain/world.ts';
import type { StationDef } from '../../src/domain/content-types.ts';
import type { GameState } from '../../src/domain/state.ts';
import { flightProfile, shipStats } from '../../src/domain/stats.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { assertInvariants, cmd, flyTo, must, steps, openWorld } from './helpers.ts';

const content = bundledContent();
const dock = content.sectors.get('sector.anchor.dock-nine')!.stations[0]!;
const NEEDLE = 'hull.vela.needle';
const JACKAL = 'hull.ragline.jackal';
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;

function docked(credits = 30_000): GameState {
  const s = flyTo(content, openWorld(createNewGame(content)), dock.x, dock.y, dock.dockRadius - 20);
  return must(content, must(content, { ...s, credits }, { type: 'Dock', station: dock.id }), { type: 'SkipDocking' });
}

/**
 * Docked at `station` with `credits` (M7-ROSTER-02: not every hull is sold at Dock Nine; the Murmur and the Bell are
 * sold at the Freeport only, the Vow at the Foundry Exchange only), arrived from its apron as a pilot would.
 */
function dockedAt(station: StationDef, credits: number): GameState {
  if (station.id === dock.id) return docked(credits);
  const sector = [...content.sectors.values()].find((x) => x.stations.some((st) => st.id === station.id))!;
  const there = enterSector(content, openWorld(createNewGame(content)), sector.id, station.x, stationApron(station) + 200, 0, []);
  const s = flyTo(content, there, station.x, stationApron(station), 20);
  return must(content, must(content, { ...s, credits }, { type: 'Dock', station: station.id }), { type: 'SkipDocking' });
}

/** The hulls sold at the Freeport and nowhere else (M7-ROSTER-02, owner 2026-12-11). */
const FREEPORT_ONLY = new Set(['hull.morrow.murmur', 'hull.quor.bell']);
/** The hulls sold at the Foundry Exchange and nowhere else (M7-ROSTER-02-VOW, owner 2026-12-11: not at Dock Nine). */
const FOUNDRY_ONLY = new Set(['hull.klykk.vow']);

/** Every station with a hangar that sells `hull`, Dock Nine first. */
const sellers = (hull: string): StationDef[] => [...content.sectors.values()].flatMap((x) => x.stations).filter((st) => st.hangar.includes(hull)).sort((a, b) => (a.id === dock.id ? -1 : b.id === dock.id ? 1 : 0));

const inst = (s: GameState, def: string): string => Object.keys(s.modules).find((i) => s.modules[i] === def && !Object.values(s.fit).includes(i))!;

describe('buying ships', () => {
  it('sells the hangar hulls at their price, parks them with an empty fit, and names repeats', () => {
    let s = docked();
    s = must(content, s, { type: 'BuyHull', hull: NEEDLE });
    expect(s.credits).toBe(30_000 - 5500);
    expect(s.hangar).toEqual([{ id: 'ship.instance.2', hullId: NEEDLE, name: 'Needle', fit: {}, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: 115_000, station: dock.id, job: null }]);
    s = must(content, s, { type: 'BuyHull', hull: NEEDLE });
    expect(s.hangar[1]!.name).toBe('Needle 2');
    expect(applyCommand(content, s, cmd({ type: 'BuyHull', hull: 'hull.none.none' }))).toMatchObject({ ok: false, code: 'not-sold-here' });
    // A second Kestrel is for sale too, and is named as such.
    expect(must(content, s, { type: 'BuyHull', hull: 'hull.union.kestrel' }).hangar.at(-1)!.name).toBe('Kestrel 2');
    expect(applyCommand(content, { ...s, credits: 100 }, cmd({ type: 'BuyHull', hull: JACKAL }))).toMatchObject({ ok: false, code: 'insufficient-credits' });
    const undocked = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    expect(applyCommand(content, undocked, cmd({ type: 'BuyHull', hull: NEEDLE }))).toMatchObject({ ok: false, code: 'not-docked' });
  });

  it(`caps the fleet at ${MAX_SHIPS} ships`, () => {
    let s = docked(100_000);
    for (let i = 1; i < MAX_SHIPS; i++) s = must(content, s, { type: 'BuyHull', hull: NEEDLE });
    expect(applyCommand(content, s, cmd({ type: 'BuyHull', hull: NEEDLE }))).toMatchObject({ ok: false, code: 'hangar-full' });
  });
});

describe('switching ships', () => {
  it('swaps the active ship with a parked one; each keeps its own fit and hull damage', () => {
    let s = docked();
    s = { ...s, combat: { ...s.combat, hull: 90_000 } };
    s = must(content, s, { type: 'BuyHull', hull: NEEDLE });
    const kestrelFit = s.fit;
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.2' });
    expect(s).toMatchObject({ activeShipId: 'ship.instance.2', shipName: 'Needle', hullId: NEEDLE, fit: {} });
    expect(s.combat).toMatchObject({ hull: 115_000, shield: 85_000, firing: false });
    expect(s.hangar).toEqual([{ id: 'ship.instance.1', hullId: 'hull.union.kestrel', name: 'Kestrel', fit: kestrelFit, fitVersion: 1, openedSpots: [], spotFees: {}, fireModes: {}, livery: 'livery.standard', hull: 90_000, station: dock.id, job: null }]);
    expect(shipStats(content, s)).toMatchObject({ cargoCapacity: 25, powerBudget: 40 + 5, hullMax: 115, shieldMax: 85, weapon: null, miningRateMilli: 0 });
    // Faster hull, faster flight.
    expect(flightProfile(shipStats(content, s)).maxSpeed).toBe(165);
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.1' });
    expect(s).toMatchObject({ activeShipId: 'ship.instance.1', hullId: 'hull.union.kestrel', fit: kestrelFit });
    expect(s.combat.hull).toBe(90_000);
    assertInvariants(content, s);
  });

  it('a module fitted to one ship cannot be fitted to another until it is removed there', () => {
    let s = must(content, docked(), { type: 'BuyHull', hull: NEEDLE });
    const cannon = Object.keys(s.modules).find((i) => s.modules[i] === 'module.weapon.autocannon-mk1')!;
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.2' });
    expect(applyCommand(content, s, cmd({ type: 'Install', slot: 'weapon-1', instance: cannon, expectedFitVersion: s.fitVersion }))).toMatchObject({ ok: false, code: 'fitted-elsewhere' });
    expect(selectWorkshop(content, s)!.slots.find((x) => x.slot === 'weapon-1')!.offers.some((o) => o.instance === cannon)).toBe(false);
    // Move it properly: back to the Kestrel, remove it, then fit it to the Needle.
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.1' });
    s = must(content, s, { type: 'Uninstall', slot: 'extra-2', expectedFitVersion: s.fitVersion });
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.2' });
    s = must(content, s, { type: 'Install', slot: 'weapon-1', instance: cannon, expectedFitVersion: s.fitVersion });
    s = must(content, s, { type: 'BuyModule', module: 'module.weapon.pulse-laser-mk1' });
    s = must(content, s, { type: 'Install', slot: 'weapon-2', instance: inst(s, 'module.weapon.pulse-laser-mk1'), expectedFitVersion: s.fitVersion });
    expect(shipStats(content, s)).toMatchObject({ powerUsed: 24, weapon: { dps: 16 } });
    assertInvariants(content, s);
  });

  it('refuses a switch the new hold cannot take, and refuses stale fit commands across a switch', () => {
    let s = must(content, docked(), { type: 'BuyHull', hull: NEEDLE });
    const loaded = { ...s, cargo: { 'resource.ferrite-ore': 40 } };
    expect(applyCommand(content, loaded, cmd({ type: 'SwitchShip', ship: 'ship.instance.2' }))).toMatchObject({ ok: false, code: 'cargo-over-capacity' });
    const version = s.fitVersion;
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.2' });
    expect(s.fitVersion).not.toBe(version);
    expect(applyCommand(content, s, cmd({ type: 'Uninstall', slot: 'mining-1', expectedFitVersion: version })).ok).toBe(false);
    expect(applyCommand(content, s, cmd({ type: 'SwitchShip', ship: 'ship.instance.9' }))).toMatchObject({ ok: false, code: 'unknown-ship' });
    expect(applyCommand(content, must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' }), cmd({ type: 'SwitchShip', ship: 'ship.instance.1' }))).toMatchObject({ ok: false, code: 'not-docked' });
  });

  it('flies, collides and fights with the new hull', () => {
    let s = must(content, docked(), { type: 'BuyHull', hull: JACKAL });
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.2' });
    s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
    s = steps(content, s, { thrust: { x: 1, y: 0 }, brake: false }, 120);
    expect(Math.hypot(s.ship.vx, s.ship.vy)).toBeGreaterThan(115);
    expect(Math.hypot(s.ship.vx, s.ship.vy)).toBeLessThanOrEqual(139 + 1e-9);
    // Mining needs a mining slot this hull does not have.
    s = must(content, s, { type: 'SelectTarget', target: s.asteroids[0]!.id });
    expect(applyCommand(content, s, cmd({ type: 'StartMining' }))).toMatchObject({ ok: false });
    s = steps(content, s, HOLD, 30);
    assertInvariants(content, s);
  });
});

describe('hangar view and saves', () => {
  it('lists owned ships and hulls for sale with what blocks each action', () => {
    let s = docked(6000);
    let view = selectHangar(content, s)!;
    expect(view.owned.map((o) => [o.name, o.active])).toEqual([['Kestrel', true]]);
    // Grouped by role (common, industrial, raider, military), then by price; affordability marked.
    const roles = view.forSale.map((f) => f.role);
    expect(roles).toEqual([...roles].sort((a, b) => ['common', 'industrial', 'raider', 'military'].indexOf(a) - ['common', 'industrial', 'raider', 'military'].indexOf(b)));
    for (const role of new Set(roles)) {
      const prices = view.forSale.filter((f) => f.role === role && content.hulls.get(f.hull)!.acquisition.kind === 'shop').map((f) => content.hulls.get(f.hull)!.price);
      expect(prices).toEqual([...prices].sort((a, b) => a - b));
    }
    expect(view.forSale.length).toBe(dock.hangar.length);
    expect(view.forSale.find((f) => f.hull === JACKAL)).toMatchObject({ role: 'raider', className: 'Medium', blocked: 'Needs 14,000 Cr' });
    expect(view.forSale.find((f) => f.hull === NEEDLE)!.blocked).toBeNull();
    s = must(content, s, { type: 'BuyHull', hull: NEEDLE });
    s = { ...s, cargo: { 'resource.ferrite-ore': 30 } };
    view = selectHangar(content, s)!;
    expect(view.owned.find((o) => o.id === 'ship.instance.2')).toMatchObject({ active: false, blocked: 'Hold too small for your cargo (25)' });
  });

  it('a parked fleet survives save/reload; impossible fleets are rejected', () => {
    let s = must(content, docked(), { type: 'BuyHull', hull: NEEDLE });
    s = must(content, s, { type: 'SwitchShip', ship: 'ship.instance.2' });
    const decoded = decodeSave(encodeSave(s, 3, 0), content);
    expect(decoded.ok && decoded.value.state).toEqual(s);
    const twice = { ...s, fit: { 'weapon-1': s.hangar[0]!.fit['mining-1']! } };
    expect(decodeSave(encodeSave(twice, 3, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
    const dup = { ...s, hangar: [{ ...s.hangar[0]!, id: s.activeShipId }] };
    expect(decodeSave(encodeSave(dup, 3, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
    const wrecked = { ...s, hangar: [{ ...s.hangar[0]!, hull: 0 }] };
    expect(decodeSave(encodeSave(wrecked, 3, 0), content)).toMatchObject({ ok: false, code: 'invalid' });
  });
});

describe('standardized catalogue', () => {
  it('every hull has a role, class, price, working slots and handling derived from its stats', () => {
    for (const hull of content.hulls.values()) {
      expect(['common', 'industrial', 'raider', 'military']).toContain(hull.role);
      expect(['S', 'M', 'H', 'C']).toContain(hull.class);
      expect(hull.slots.length).toBeGreaterThan(0);
      expect(new Set(hull.slots.map((s) => s.id)).size).toBe(hull.slots.length);
    }
    // Industrial hulls are slower and hold more than common ones on average; raiders and warships are faster.
    const avg = (role: string, f: (h: { base: { speed: number; cargo: number } }) => number): number => {
      const xs = [...content.hulls.values()].filter((h) => h.role === role);
      return xs.reduce((n, h) => n + f(h), 0) / xs.length;
    };
    expect(avg('industrial', (h) => h.base.speed)).toBeLessThan(avg('common', (h) => h.base.speed));
    expect(avg('industrial', (h) => h.base.cargo)).toBeGreaterThan(avg('common', (h) => h.base.cargo));
    expect(avg('military', (h) => h.base.speed)).toBeGreaterThan(avg('industrial', (h) => h.base.speed));
  });

  // Compiles the whole art set (seconds, more on a loaded machine): its own timeout, the assertions unchanged.
  // The owner's ship scale (2026-12-10, docs/design/ship-scale/README.md): medium 62–84, heavy 104–146 and capital 210–280
  // drawn px, reached hull by hull (M7-SHIP-SCALE-PILOT: Mole, Specter, Leviathan). Until every hull is redrawn a class
  // spans its old and its new range; the canvas is a few px longer than the drawn ship.
  it('size class matches the sprite length (S 24–48, M 48–88, H 72–152, C 112–288)', { timeout: 30_000 }, () => {
    const bounds = { S: [24, 48], M: [48, 88], H: [72, 152], C: [112, 288] } as const;
    const recipes = new Map(buildArt().recipes);
    for (const hull of content.hulls.values()) {
      const length = recipes.get(hull.sprite)?.size[1] ?? recipes.get(content.hulls.get(hull.id)!.id)!.size[1];
      const [lo, hi] = bounds[hull.class];
      expect(length, `${hull.id} (${hull.class})`).toBeGreaterThanOrEqual(lo);
      expect(length, `${hull.id} (${hull.class})`).toBeLessThanOrEqual(hi);
    }
  });

  it('ships obtained another way are listed but cannot be bought', () => {
    const story = [...content.hulls.values()].filter((h) => h.acquisition.kind === 'story');
    const s = docked(10_000_000);
    for (const h of story) {
      if (!dock.hangar.includes(h.id)) continue;
      expect(applyCommand(content, s, cmd({ type: 'BuyHull', hull: h.id }))).toMatchObject({ ok: false, code: 'not-for-sale' });
      expect(selectHangar(content, s)!.forSale.find((f) => f.hull === h.id)!.blocked).toMatch(/^Not for sale/);
    }
  });

  it('mining rate scales with the number of tools fitted to a multi-tool hull', () => {
    let s = docked(200_000);
    s = must(content, s, { type: 'BuyHull', hull: 'hull.union.titan' });
    s = must(content, s, { type: 'SwitchShip', ship: s.hangar.at(-1)!.id });
    // Four mining emitters on the Titan's prow (the owner's marks, M6-HARDPOINTS-01; it had five slots before).
    for (let i = 1; i <= 4; i++) {
      s = must(content, s, { type: 'BuyModule', module: 'module.mining.laser-mk2' });
      s = must(content, s, { type: 'Install', slot: `mining-${i}`, instance: inst(s, 'module.mining.laser-mk2'), expectedFitVersion: s.fitVersion });
    }
    expect(applyCommand(content, s, { id: 'fifth', type: 'Install', slot: 'mining-5', instance: Object.keys(s.modules)[0]!, expectedFitVersion: s.fitVersion })).toMatchObject({ ok: false });
    expect(shipStats(content, s)).toMatchObject({ miningRateMilli: 12_000, cargoCapacity: 850, powerUsed: 72, powerBudget: 235, maxSpeed: 55 });
    assertInvariants(content, s);
  });

  it('every hull can be bought, flown out of the dock and back without breaking anything', () => {
    for (const hull of content.hulls.values()) {
      if (hull.acquisition.kind !== 'shop') continue;
      // Bought where it is sold, arrived at from its apron: Dock Nine sells every shop hull but the two sold at the
      // Freeport only and the one sold at the Foundry Exchange only (owner 2026-12-11, M7-ROSTER-02: the Murmur and the
      // Bell; the Vow).
      const at = sellers(hull.id)[0];
      expect(at, `${hull.id} is sold somewhere`).toBeDefined();
      if (FREEPORT_ONLY.has(hull.id)) expect(sellers(hull.id).map((x) => x.id), hull.id).toEqual(['station.drift.freeport']);
      else if (FOUNDRY_ONLY.has(hull.id)) expect(sellers(hull.id).map((x) => x.id), hull.id).toEqual(['station.cinder.foundry-exchange']);
      else expect(at!.id, hull.id).toBe(dock.id);
      let s = must(content, dockedAt(at!, 500_000), { type: 'BuyHull', hull: hull.id });
      s = must(content, s, { type: 'SwitchShip', ship: s.hangar.at(-1)!.id });
      s = must(content, must(content, s, { type: 'Undock' }), { type: 'SkipDocking' });
      s = steps(content, s, { thrust: { x: 0, y: 1 }, brake: false }, 60);
      expect(Math.hypot(s.ship.vx, s.ship.vy), hull.id).toBeLessThanOrEqual(hull.base.speed + 1e-9);
      // Back to the apron below the port (flying at its centre would run into its arms and piers).
      s = flyTo(content, s, at!.x, stationApron(at!), 20);
      s = must(content, must(content, s, { type: 'Dock', station: at!.id }), { type: 'SkipDocking' });
      assertInvariants(content, s);
    }
  });
});

describe('pirate rotation', () => {
  it('pirate types take turns: skirmisher, scavenger skiff, blockade runner', () => {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = flyTo(content, s, 520, 260, 20);
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      s = { ...s, encounter: { ...s.encounter, enemy: null, nextSpawnTick: s.tick + 1 } };
      s = steps(content, s, HOLD, 2);
      seen.push(s.encounter.enemy!.def);
    }
    expect(seen).toEqual(['enemy.red-wake.skirmisher', 'enemy.scavenger.gnat', 'enemy.red-wake.runner', 'enemy.red-wake.skirmisher']);
  });

  it('a scavenger skiff never flees and dies to the starter autocannon', () => {
    let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
    s = flyTo(content, s, 520, 260, 20);
    s = { ...s, encounter: { ...s.encounter, nextEnemy: 2, nextSpawnTick: s.tick + 1 } };
    s = steps(content, s, HOLD, 2);
    expect(s.encounter.enemy!.def).toBe('enemy.scavenger.gnat');
    s = must(content, s, { type: 'SetFiring', firing: true });
    for (let i = 0; i < 60 * 30 && s.encounter.enemy; i++) {
      const e = s.encounter.enemy;
      const d = Math.hypot(e.x - s.ship.x, e.y - s.ship.y) || 1;
      // Close in, then keep the nose on it with a light touch and the brake (turning is manual and builds up, M7-FLIGHT-TURN).
      const to = { x: (e.x - s.ship.x) / d, y: (e.y - s.ship.y) / d };
      s = steps(content, s, d > 80 ? { thrust: to, brake: false } : { thrust: { x: to.x * 0.2, y: to.y * 0.2 }, brake: true }, 1);
      if (s.encounter.enemy) expect(s.encounter.enemy.mode).not.toBe('flee');
    }
    expect(s.encounter.defeated).toBe(1);
  });
});
