import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { bearingInArc, hardpointOffset, HOSTILE_GUN_BEAT, hostileHardpoint, relativeBearing, slotHardpoint } from '../../src/domain/arcs.ts';
import { hostileLaunchPoint, playerLaunchPoint } from '../../src/domain/combat.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { escortHeading, escortQuarry, expeditionOf, formationSlot } from '../../src/domain/expeditions.ts';
import { ENEMY_EXTRAS } from '../../src/domain/hostiles.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { EnemyState, EscortShipState, GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { assertInvariants, must, openWorld, rawContent } from './helpers.ts';

/**
 * M6-FIX-02: the two combat follow-ups M6-COMBAT-01 left open. (1) Missiles leave their rack's hardpoint in the
 * simulation (content/hulls.json `at`, the art's slot anchor), not the ship's centre, so the simulation and the
 * drawing agree; hostiles flying a hull launch from theirs. (2) Hired escorts obey their mount's firing arcs and turn
 * to bring their guns to bear, as hostiles do.
 */

const content = bundledContent();
const HOLD = { thrust: { x: 0, y: 0 }, brake: true } as const;
const SECOND = 30;
const AC = 'module.weapon.autocannon-mk1';
const MSL = 'module.weapon.missile-rack-mk1';
const SHALE = 'sector.anchor.shale-belt';
const SKIRMISHER = 'enemy.red-wake.skirmisher';
const MISSILER = 'enemy.red-wake.missile-raider';
const EXP = 'expedition.great-haul';
const PICKETS = 'escort.union-pickets';
const KLYKK = 'escort.klykk-contract';

function pilot(fit: Readonly<Record<string, string>>, hull = 'hull.ragline.jackal', heading = 0): GameState {
  let s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  s = enterSector(content, s, SHALE, -1500, 1350, 0, []);
  const modules: Record<string, string> = {};
  const f: Record<string, string> = {};
  Object.entries(fit).forEach(([slot, m], i) => {
    modules[`module-instance.${100 + i}`] = m;
    f[slot] = `module-instance.${100 + i}`;
  });
  s = { ...s, hullId: hull, modules, fit: f, fitVersion: s.fitVersion + 1, asteroids: [], encounter: { ...s.encounter, nextSpawnTick: null }, ship: { ...s.ship, heading, vx: 0, vy: 0 } };
  const stats = shipStats(content, s);
  return { ...s, combat: { ...s.combat, hull: stats.hullMax * 1000, shield: stats.shieldMax * 1000, lastHitTick: 0, firing: false } };
}

/** A hostile in the lead slot at (dx, dy) from the ship, selected. */
function withRaider(s: GameState, def: string, dx: number, dy: number, patch: Partial<EnemyState> = {}): GameState {
  const d = content.enemies.get(def)!;
  const enemy: EnemyState = { id: 'enemy.instance.50', def, x: s.ship.x + dx, y: s.ship.y + dy, heading: 0, hull: d.hull * 1000, shield: d.shield * 1000, lastHitTick: 0, mode: 'attack', cycle: 0, disable: 0, disabledUntilTick: 0, phase: 0, regroupUntilTick: 0, encounter: null, ...ENEMY_EXTRAS, ...patch };
  return { ...s, target: enemy.id, encounter: { ...s.encounter, enemy, nextEnemy: 51 } };
}

/** Held still for the test: disabled (it neither moves nor shoots), and the escorts still fire on a selected hostile. */
const pinned = (s: GameState): GameState => ({ ...s, encounter: { ...s.encounter, enemy: { ...s.encounter.enemy!, disabledUntilTick: s.tick + 60 * SECOND, disable: 0 } } });

/** An escort contract flying with you (the great haul's offer), its ships in formation at the ship's heading. */
function withEscort(s: GameState, offerId: string): GameState {
  const offer = content.expeditions.get(EXP)!.escorts.find((o) => o.id === offerId)!;
  const ships: EscortShipState[] = Array.from({ length: offer.ships }, (_, i) => ({ id: `escort.${EXP}.${i + 1}`, ...formationSlot(s, i, offer.ships), hull: offer.hull * 1000, shield: offer.shield * 1000, lastHitTick: 0 }));
  const others = s.expeditions.filter((e) => e.id !== EXP);
  return { ...s, expeditions: [...others, { id: EXP, status: 'launched', launchedTick: s.tick, elapsed: 0, fired: 0, haul: { units: 0, value: 0, bought: {}, checkpoint: 0 }, escort: { offer: offerId, ships, escrow: offer.ships * offer.escrowPerShip, hired: offer.ships, lost: 0, hiredTick: s.tick } }] };
}

function run(start: GameState, ticks: number, c: Content = content): { state: GameState; events: GameEvent[]; trace: GameState[] } {
  let s = start;
  const events: GameEvent[] = [];
  const trace: GameState[] = [];
  for (let i = 0; i < ticks; i++) {
    const out = stepWorld(c, s, HOLD);
    s = out.state;
    events.push(...out.events);
    trace.push(s);
  }
  return { state: s, events, trace };
}

const life = (s: GameState): number => s.encounter.enemy!.hull + s.encounter.enemy!.shield;
const escortShips = (s: GameState): readonly EscortShipState[] => expeditionOf(s, EXP)!.escort!.ships;
const DEG = Math.PI / 180;

// ---------------------------------------------------------------------------------------------------

describe('missiles leave their rack\'s hardpoint in the simulation (M6-FIX-02)', () => {
  it('a player missile starts at its slot\'s hardpoint turned with the hull, heading from there at its target', () => {
    for (const heading of [0, Math.PI / 2, -2.2]) {
      // A rack on the Jackal's aft starboard mount (weapon-2, hardpoint 23,16: the owner's mark, re-seated flush on the flank's outer wall, M6-HARDPOINTS-05);
      // the raider ahead of the starboard bow.
      const bearing = heading + 60 * DEG;
      let s = must(content, withRaider(pilot({ 'weapon-1': AC, 'weapon-2': MSL }, 'hull.ragline.jackal', heading), SKIRMISHER, Math.sin(bearing) * 220, -Math.cos(bearing) * 220), { type: 'SetFiring', firing: true });
      s = pinned(s);
      expect(slotHardpoint(content, s.hullId, 'weapon-2')).toEqual([23, 16]);
      let found = false;
      for (let i = 0; i < 3 * SECOND && !found; i++) {
        const before = s;
        const out = stepWorld(content, s, HOLD);
        s = out.state;
        const e = out.events.find((x) => x.type === 'MissileLaunched' && x.from === 'player');
        if (!e || e.type !== 'MissileLaunched') continue;
        found = true;
        const m = s.systems.missiles.find((x) => x.id === e.missile)!;
        // Launched this tick, then flown nothing (missiles step before guns): exactly at the hardpoint, which is where
        // the ship stood this tick (it holds still) with the slot's offset turned by its heading.
        const at = playerLaunchPoint(content, s, 'weapon-2');
        const o = hardpointOffset([23, 16], s.ship.heading);
        expect(m.x).toBeCloseTo(s.ship.x + o.x, 9);
        expect(m.y).toBeCloseTo(s.ship.y + o.y, 9);
        expect({ x: m.x, y: m.y }).toEqual(at);
        expect(Math.hypot(m.x - s.ship.x, m.y - s.ship.y)).toBeCloseTo(Math.hypot(23, 16), 9);
        expect(m.heading).toBeCloseTo(Math.atan2(before.encounter.enemy!.x - m.x, -(before.encounter.enemy!.y - m.y)), 9);
      }
      expect(found).toBe(true);
      assertInvariants(content, s);
    }
  });

  it('hardpoints turn with the hull exactly as the renderer turns art anchors', () => {
    expect(hardpointOffset([16, -9], 0)).toEqual({ x: 16, y: -9 });
    // Facing east (+90°), the nose (0,-10) points along +x; the starboard side along +y.
    const east = hardpointOffset([0, -10], Math.PI / 2);
    expect(east.x).toBeCloseTo(10, 9);
    expect(east.y).toBeCloseTo(0, 9);
    const side = hardpointOffset([10, 0], Math.PI / 2);
    expect(side.x).toBeCloseTo(0, 9);
    expect(side.y).toBeCloseTo(10, 9);
    // An unknown hull or slot launches from the centre.
    expect(slotHardpoint(content, 'hull.nope', 'weapon-1')).toBeNull();
    expect(slotHardpoint(content, 'hull.ragline.jackal', 'utility-1')).toBeNull();
    expect(playerLaunchPoint(content, { ...pilot({}), hullId: 'hull.nope' }, 'weapon-1')).toEqual({ x: -1500, y: 1350 });
  });

  it('a hostile flying a hull launches from its gun\'s hardpoint; a broadside from the flank facing you; a creature from its centre', () => {
    // The missile raider flies the Sifter: one gun, on its starboard arm at 27,-25 (the owner's mark, re-seated flush on the arm's outer wall, M6-HARDPOINTS-05).
    expect(slotHardpoint(content, 'hull.ragline.sifter', 'weapon-1')).toEqual([27, -25]);
    let s = withRaider(pilot({ 'weapon-1': AC }), MISSILER, 180, 0, { heading: 0.4 });
    s = { ...s, target: null };
    let seen = 0;
    for (let i = 0; i < 20 * SECOND && seen < 2; i++) {
      const before = s;
      const out = stepWorld(content, s, HOLD);
      s = out.state;
      for (const e of out.events) {
        if (e.type !== 'MissileLaunched' || e.from === 'player') continue;
        const m = s.systems.missiles.find((x) => x.id === e.missile)!;
        const enemy = s.encounter.enemy!;
        const o = hardpointOffset([27, -25], enemy.heading);
        expect(m.x).toBeCloseTo(enemy.x + o.x, 9);
        expect(m.y).toBeCloseTo(enemy.y + o.y, 9);
        expect({ x: m.x, y: m.y }).toEqual(hostileLaunchPoint(content, content.enemies.get(MISSILER)!, enemy, before.ship.x, before.ship.y, s.tick));
        seen++;
      }
    }
    expect(seen).toBe(2);
    // The Crownbreaker (a broadside on the Leviathan): the starboard guns when you are to starboard, the port ones to
    // port, rippling down that flank beat by beat.
    const crown = content.enemies.get('enemy.red-wake.crownbreaker')!;
    const starboard = [0, 1, 2, 3].map((beat) => hostileHardpoint(content, crown, Math.PI / 2, beat)!);
    const port = [0, 1, 2, 3].map((beat) => hostileHardpoint(content, crown, -Math.PI / 2, beat)!);
    expect(starboard.every((a) => a[0] > 0)).toBe(true);
    expect(port.every((a) => a[0] < 0)).toBe(true);
    expect(new Set(starboard.map((a) => a.join())).size).toBe(4);
    const launchAt = hostileLaunchPoint(content, crown, { x: 0, y: 0, heading: 0 }, 100, 0, 3 * HOSTILE_GUN_BEAT);
    expect([launchAt.x, launchAt.y]).toEqual([...hostileHardpoint(content, crown, Math.PI / 2, 3)!]);
    // Creatures have no hull: the spore ray's burst leaves its centre.
    const ray = content.enemies.get('enemy.fauna.spore-ray')!;
    expect(hostileHardpoint(content, ray, 0, 0)).toBeNull();
    expect(hostileLaunchPoint(content, ray, { x: 5, y: 7, heading: 1 }, 100, 0, 0)).toEqual({ x: 5, y: 7 });
  });

  it('is deterministic and keeps the missile save shape (no schema change): a save mid-flight replays the same', () => {
    let s = must(content, withRaider(pilot({ 'weapon-1': MSL, 'weapon-2': MSL }), SKIRMISHER, 240, 0), { type: 'SetFiring', firing: true });
    s = pinned(s);
    const a = run(s, 2 * SECOND);
    const b = run(s, 2 * SECOND);
    expect(b.state).toEqual(a.state);
    expect(a.state.systems.missiles.length).toBeGreaterThan(0);
    const d = decodeSave(encodeSave(a.state, 9, 1), content);
    if (!d.ok) throw new Error(d.detail);
    expect(d.value.state.systems.missiles).toEqual(a.state.systems.missiles);
    expect(run(d.value.state, SECOND).state).toEqual(run(a.state, SECOND).state);
  });
});

describe('escorts obey firing arcs and turn to bring their guns to bear (M6-FIX-02)', () => {
  it('fixed-mount pickets hold fire on a hostile off their nose, turn onto it at their rate, then fire', () => {
    const offer = content.expeditions.get(EXP)!.escorts.find((o) => o.id === PICKETS)!;
    expect(offer.mount).toEqual({ kind: 'fixed', turnDegreesPerSecond: 160 });
    // Flying north; the raider abeam to starboard, inside the pickets' reach but 90° off their noses.
    const s = pinned(withEscort(withRaider(pilot({ 'weapon-1': AC }), SKIRMISHER, 200, 60), PICKETS));
    const start = life(s);
    for (const ship of escortShips(s)) expect(bearingInArc(content.combat, 'fixed', relativeBearing(ship.heading, ship.x, ship.y, s.encounter.enemy!.x, s.encounter.enemy!.y))).toBe(false);
    const first = run(s, 1);
    expect(life(first.state)).toBe(start);
    // One tick turns each hull at most 160°/s ÷ 30 toward the raider.
    for (const ship of escortShips(first.state)) {
      expect(ship.heading).toBeGreaterThan(0);
      expect(ship.heading).toBeLessThanOrEqual((160 / 30) * DEG + 1e-9);
    }
    // About 90° at 160°/s: under a second later every picket has it on the nose and the guns are working.
    const later = run(first.state, SECOND);
    const enemy = later.state.encounter.enemy!;
    for (const ship of escortShips(later.state)) expect(bearingInArc(content.combat, 'fixed', relativeBearing(ship.heading, ship.x, ship.y, enemy.x, enemy.y))).toBe(true);
    expect(life(later.state)).toBeLessThan(start);
    // They never fired while it was outside their arc: the hull held until the first picket came round.
    const firstHit = later.trace.findIndex((t) => life(t) < start);
    expect(firstHit).toBeGreaterThan(0);
    const t = later.trace[firstHit - 1]!;
    expect(escortShips(t).some((ship) => bearingInArc(content.combat, 'fixed', relativeBearing(ship.heading, ship.x, ship.y, t.encounter.enemy!.x, t.encounter.enemy!.y)))).toBe(true);
    assertInvariants(content, later.state);
  });

  it('a hostile dead ahead is under the pickets\' guns at once; with nothing to fight they come back to the formation heading', () => {
    let s = pinned(withEscort(withRaider(pilot({ 'weapon-1': AC }), SKIRMISHER, 0, -180), PICKETS));
    const start = life(s);
    expect(life(run(s, 1).state)).toBeLessThan(start);
    // Turned away (as after a fight), no target and no attacker: back onto the ship's heading.
    s = withEscort(pilot({ 'weapon-1': AC }), PICKETS);
    s = { ...s, expeditions: s.expeditions.map((e) => (e.id === EXP ? { ...e, escort: { ...e.escort!, ships: e.escort!.ships.map((x) => ({ ...x, heading: 1.2 })) } } : e)) };
    expect(escortQuarry(content, s)).toBeNull();
    const back = run(s, 2 * SECOND).state;
    for (const ship of escortShips(back)) expect(ship.heading).toBeCloseTo(back.ship.heading, 9);
  });

  it('a turret escort fires all round, astern too, and keeps the formation heading (M6-HARDPOINTS-01)', () => {
    const offer = content.expeditions.get(EXP)!.escorts.find((o) => o.id === KLYKK)!;
    expect(offer.mount.kind).toBe('turret');
    // Abeam: inside the turret's arc, it fires at once and keeps the formation heading.
    let s = pinned(withEscort(withRaider(pilot({ 'weapon-1': AC }), SKIRMISHER, 220, 60), KLYKK));
    const abeam = run(s, 1).state;
    expect(life(abeam)).toBeLessThan(life(s));
    for (const ship of escortShips(abeam)) expect(ship.heading).toBe(0);
    // Dead astern of the escorts: a turret on top fires in any direction (the owner's rule), so it fires at once without
    // turning.
    s = pinned(withEscort(withRaider(pilot({ 'weapon-1': AC }), SKIRMISHER, 0, 300), KLYKK));
    const ships = escortShips(s);
    for (const ship of ships) expect(bearingInArc(content.combat, 'turret', relativeBearing(ship.heading, ship.x, ship.y, s.encounter.enemy!.x, s.encounter.enemy!.y))).toBe(true);
    const astern = run(s, 1).state;
    expect(life(astern)).toBeLessThan(life(s));
    for (const ship of escortShips(astern)) expect(ship.heading).toBe(0);
  });

  it('a patrol that is not engaging is no quarry; a docked wing sits at the formation heading', () => {
    const patrol = 'enemy.helix.patrol-corvette';
    const s = withEscort(withRaider(pilot({}), patrol, 0, -200, { mode: 'approach' }), PICKETS);
    expect(escortQuarry(content, { ...s, target: null })).toBeNull();
    expect(escortQuarry(content, { ...s, dockedAt: 'station.anchor.dock-nine' })).toBeNull();
    const offer = content.expeditions.get(EXP)!.escorts.find((o) => o.id === PICKETS)!;
    // Far beyond reach, it does not turn; within it, a fixed gun's nose swings toward the quarry.
    expect(escortHeading(content, offer, { x: 0, y: 0, heading: 0 }, 0, { x: 2000, y: 0, radius: 10 })).toBe(0);
    expect(escortHeading(content, offer, { x: 0, y: 0, heading: 0 }, 0, { x: 200, y: 0, radius: 10 })).toBeCloseTo((160 / 30) * DEG, 9);
  });

  it('is deterministic, and a turned escort survives a save and replays the same', () => {
    const s = pinned(withEscort(withRaider(pilot({ 'weapon-1': AC }), SKIRMISHER, 200, 60), PICKETS));
    const a = run(s, 10);
    expect(run(s, 10).state).toEqual(a.state);
    expect(escortShips(a.state)[0]!.heading).not.toBe(0);
    const d = decodeSave(encodeSave(a.state, 9, 1), content);
    if (!d.ok) throw new Error(d.detail);
    expect(escortShips(d.value.state)).toEqual(escortShips(a.state));
    expect(run(d.value.state, 20).state).toEqual(run(a.state, 20).state);
  });
});

describe('content: hardpoints and escort mounts are validated', () => {
  const bad = (edit: (raw: ReturnType<typeof rawContent>) => void) => () => {
    const raw = rawContent();
    edit(raw);
    return loadContent(raw);
  };
  type Raw = Record<string, unknown>;
  const hulls = (raw: ReturnType<typeof rawContent>) => (raw.hulls as { hulls: Raw[] }).hulls;
  const offers = (raw: ReturnType<typeof rawContent>) => ((raw.expeditions as { expeditions: Raw[] }).expeditions.find((x) => x['id'] === EXP)!['escorts'] as Raw[]);

  it('every weapon slot has a hardpoint, nothing else does, and an escort needs a mount with arcs', () => {
    expect(bad((raw) => delete (hulls(raw)[0]!['slots'] as Raw[]).find((x) => x['type'] === 'weapon')!['at'])).toThrow(/weapon slot weapon-1 needs its hardpoint position/);
    expect(bad((raw) => ((hulls(raw)[0]!['slots'] as Raw[]).find((x) => x['type'] === 'utility')!['at'] = [0, 0]))).toThrow(/is a utility slot and has no hardpoint position/);
    expect(bad((raw) => ((hulls(raw)[0]!['slots'] as Raw[]).find((x) => x['type'] === 'weapon')!['at'] = [0, Number.NaN]))).toThrow();
    expect(bad((raw) => ((hulls(raw)[0]!['slots'] as Raw[]).find((x) => x['type'] === 'weapon')!['at'] = [0, 999]))).toThrow();
    expect(bad((raw) => ((hulls(raw)[0]!['slots'] as Raw[]).find((x) => x['type'] === 'weapon')!['at'] = [0.5, 1]))).toThrow();
    expect(bad((raw) => (offers(raw)[0]!['mount'] = { kind: 'omni', turnDegreesPerSecond: 90 }))).toThrow(/an escort's guns need a mount with arcs/);
    expect(bad((raw) => delete offers(raw)[0]!['mount'])).toThrow();
    expect(bad((raw) => (offers(raw)[0]!['mount'] = { kind: 'turret', turnDegreesPerSecond: 0 }))).toThrow();
  });
});
