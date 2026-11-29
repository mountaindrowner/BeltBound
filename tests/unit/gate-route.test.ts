import { describe, expect, it } from 'vitest';
import { courseBlocker, courseWaypoint } from '../../src/application/navigation.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand, FUEL_CELL } from '../../src/domain/commands.ts';
import type { Content, GateDef, SectorDef } from '../../src/domain/content-types.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { enterSector, gateOpen, gateRoute, routeLockText, type GateFlags } from '../../src/domain/world.ts';

/**
 * M4-21: the course planner routes only through open gates. A route through a gate whose lock is not set is never
 * offered, whatever order the content lists sectors and gates in, and where nothing open leads there the planner
 * gives the lock's own words as the reason.
 */
const content = bundledContent();
const FREEPORT = 'sector.drift.freeport';
const APPROACH = 'sector.pale.comet-approach';
const HELIX = 'sector.kepler.helix-gate';
const CROSSING = 'sector.kepler.narrow-crossing';
const FARWATCH = 'sector.nacre.farwatch';
const DOCK = 'sector.anchor.dock-nine';
const lockText = (sector: string, gate: string): string => content.sectors.get(sector)!.gates.find((g) => g.id === gate)!.requires!.lockedText;

/** The gate defs a route takes, in order. */
function gatesOn(c: Content, from: string, route: readonly string[]): GateDef[] {
  let at = from;
  return route.map((id) => {
    const g = c.sectors.get(at)!.gates.find((x) => x.id === id)!;
    at = g.to.sector;
    return g;
  });
}

/** A tiny hand-made chart: sectors with gates `[id, to, fuel, lock flag | null]`. */
function chart(spec: Record<string, readonly (readonly [string, string, number, string | null])[]>): Content {
  const sectors = new Map<string, SectorDef>();
  for (const [id, gates] of Object.entries(spec)) {
    const defs: GateDef[] = gates.map(([gid, to, fuel, flag]) => ({ id: gid, name: gid, x: 0, y: 0, to: { sector: to, gate: `${to}.back` }, fuel, requires: flag === null ? null : { flag, lockedText: `${gid} is locked.` } }));
    sectors.set(id, { id, gates: defs } as unknown as SectorDef);
  }
  return { sectors } as unknown as Content;
}

/** Deterministic shuffles (mulberry32), so a failure names its seed. */
function shuffled<T>(items: readonly T[], seed: number): T[] {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** The same content with its sectors and every sector's gates listed in another order. */
function reordered(c: Content, seed: number): Content {
  const entries = shuffled([...c.sectors.entries()], seed).map(([id, s], i): [string, SectorDef] => [id, { ...s, gates: shuffled(s.gates, seed * 31 + i) }]);
  return { ...c, sectors: new Map(entries) };
}

describe('gate routes respect gate locks (M4-21)', () => {
  it('never takes a locked short cut, whichever end of the list it is on; takes it once its lock is set', () => {
    for (const first of [true, false]) {
      const shortCut = ['a.c', 'c', 1, 'unlock.c'] as const;
      const long = ['a.b', 'b', 0, null] as const;
      const c = chart({ a: first ? [shortCut, long] : [long, shortCut], b: [['b.a', 'a', 0, null], ['b.c', 'c', 0, null]], c: [['c.a', 'a', 1, null]] });
      expect(gateRoute(c, 'a', 'c', {})).toEqual(['a.b', 'b.c']);
      expect(gateRoute(c, 'a', 'c', { 'unlock.c': true })).toEqual(['a.c']);
      // Without flags it plans over the whole chart, locks and all.
      expect(gateRoute(c, 'a', 'c')).toEqual(['a.c']);
      expect(routeLockText(c, 'a', 'c', {})).toBeNull();
    }
  });

  it('is the same route whatever order sectors and gates are listed in: fewest jumps, then least fuel, then gate id', () => {
    // a → d three ways in two jumps: via b (2 fuel), via c (1 fuel), via e (1 fuel, ids sort after c's).
    const c = chart({
      a: [['a.b', 'b', 1, null], ['a.e', 'e', 0, null], ['a.c', 'c', 0, null], ['a.d', 'd', 0, 'unlock.d']],
      b: [['b.d', 'd', 1, null]],
      c: [['c.d', 'd', 1, null]],
      e: [['e.d', 'd', 1, null]],
      d: [],
    });
    for (let seed = 1; seed <= 40; seed++) {
      const r = reordered(c, seed);
      expect(gateRoute(r, 'a', 'd', {}), `seed ${seed}`).toEqual(['a.c', 'c.d']);
      expect(gateRoute(r, 'a', 'd', { 'unlock.d': true }), `seed ${seed}`).toEqual(['a.d']);
    }
  });

  it('says which lock is in the way: the gate that leaves the space these flags reach, not an earlier locked short cut', () => {
    // a ⇒(locked, short) b, a → x → b open; b ⇒(locked) c is the real wall.
    const c = chart({
      a: [['a.b', 'b', 0, 'unlock.short'], ['a.x', 'x', 0, null]],
      x: [['x.b', 'b', 0, null]],
      b: [['b.c', 'c', 0, 'unlock.c']],
      c: [],
      island: [],
    });
    expect(gateRoute(c, 'a', 'c', {})).toBeNull();
    expect(gateRoute(c, 'a', 'c')).toEqual(['a.b', 'b.c']);
    expect(routeLockText(c, 'a', 'c', {})).toBe('b.c is locked.');
    expect(routeLockText(c, 'a', 'c', { 'unlock.short': true })).toBe('b.c is locked.');
    expect(routeLockText(c, 'a', 'c', { 'unlock.c': true })).toBeNull();
    // Nothing at all leads there; unknown sectors are refused, not thrown on.
    expect(routeLockText(c, 'a', 'island', {})).toBe('No gate leads there.');
    expect(gateRoute(c, 'a', 'nowhere', {})).toBeNull();
    expect(gateRoute(c, 'nowhere', 'a', {})).toBeNull();
    expect(routeLockText(c, 'a', 'nowhere', {})).toBe('That sector is not on the chart.');
    expect(gateRoute(c, 'a', 'a', {})).toEqual([]);
    expect(routeLockText(c, 'a', 'a', {})).toBeNull();
  });

  it('gateOpen is the Jump rule: no lock, or its flag set', () => {
    const [locked, open] = [content.sectors.get(FREEPORT)!.gates.find((g) => g.id === 'gate.freeport.pale-lane')!, content.sectors.get(FREEPORT)!.gates.find((g) => g.id === 'gate.freeport.armada')!];
    expect(gateOpen(locked, {})).toBe(false);
    expect(gateOpen(locked, { 'unlock.pale': true })).toBe(true);
    expect(gateOpen(open, {})).toBe(true);
  });

  it('in the Reach: Pale, Kepler and Nacre stay off the route until their lanes open, with the lane office\'s words as the reason', () => {
    const early: GateFlags = { 'unlock.cinder': true, 'unlock.drift': true };
    expect(gateRoute(content, FREEPORT, APPROACH, early)).toBeNull();
    expect(routeLockText(content, FREEPORT, APPROACH, early)).toBe(lockText(FREEPORT, 'gate.freeport.pale-lane'));
    expect(gateRoute(content, FREEPORT, CROSSING, early)).toBeNull();
    expect(routeLockText(content, FREEPORT, CROSSING, early)).toBe(lockText(FREEPORT, 'gate.freeport.kepler-lane'));
    expect(routeLockText(content, DOCK, FARWATCH, {})).toBe(lockText('sector.anchor.shale-belt', 'gate.shale.cinder-lane'));
    // Kepler open, Pale not: Helix Gate back to the Freeport goes by the Crossing, never through Pale's lane.
    const kepler: GateFlags = { ...early, 'unlock.kepler': true };
    expect(gateRoute(content, HELIX, FREEPORT, kepler)).toEqual(['gate.helix.crossing', 'gate.crossing.drift-lane']);
    const pale: GateFlags = { ...kepler, 'unlock.pale': true };
    expect(gateRoute(content, FREEPORT, FARWATCH, pale)).toBeNull();
    expect(routeLockText(content, FREEPORT, FARWATCH, pale)).toBe(lockText(APPROACH, 'gate.approach.nacre-lane'));
    expect(gateRoute(content, FREEPORT, FARWATCH, { ...pale, 'unlock.nacre': true })).toEqual(['gate.freeport.pale-lane', 'gate.approach.nacre-lane']);
  });

  it('every route offered in the Reach goes only through open gates, and the same for any listing order', () => {
    const flagSets: GateFlags[] = [{}, { 'unlock.cinder': true }, { 'unlock.cinder': true, 'unlock.drift': true }, { 'unlock.cinder': true, 'unlock.drift': true, 'unlock.kepler': true }, { 'unlock.cinder': true, 'unlock.drift': true, 'unlock.kepler': true, 'unlock.pale': true }, { 'unlock.cinder': true, 'unlock.drift': true, 'unlock.kepler': true, 'unlock.pale': true, 'unlock.nacre': true }, { 'unlock.pale': true }];
    const shuffles = [7, 1234, 99991].map((seed) => reordered(content, seed));
    const ids = [...content.sectors.keys()];
    for (const flags of flagSets) {
      for (const from of ids) {
        for (const to of ids) {
          const route = gateRoute(content, from, to, flags);
          const why = routeLockText(content, from, to, flags);
          if (route === null) expect(why, `${from} → ${to}`).not.toBeNull();
          else {
            expect(why).toBeNull();
            const gates = gatesOn(content, from, route);
            expect(gates.every((g) => gateOpen(g, flags)), `${from} → ${to}: ${route.join(', ')}`).toBe(true);
            expect(gates.at(-1)?.to.sector ?? from).toBe(to);
          }
          for (const r of shuffles) {
            expect(gateRoute(r, from, to, flags)).toEqual(route);
            expect(routeLockText(r, from, to, flags)).toBe(why);
          }
        }
      }
    }
  });

  it('a route the planner offers is one the Jump command lets you fly, gate by gate', () => {
    let s: GameState = createNewGame(content);
    const skipped = applyCommand(content, s, { type: 'SkipTutorial', id: 'route.t0' });
    if (!skipped.ok) throw new Error(skipped.detail);
    s = { ...skipped.value.state, flags: { ...skipped.value.state.flags, 'unlock.cinder': true, 'unlock.drift': true, 'unlock.kepler': true }, cargo: { [FUEL_CELL]: 9 } };
    // Out to Helix Gate and back to Dock Nine (Pale shut all the while).
    for (const [i, to] of [HELIX, DOCK].entries()) {
      for (const [j, id] of gateRoute(content, s.sectorId, to, s.flags)!.entries()) {
        const g = content.sectors.get(s.sectorId)!.gates.find((x) => x.id === id)!;
        const r = applyCommand(content, { ...s, ship: { ...s.ship, x: g.x, y: g.y, vx: 0, vy: 0 } }, { type: 'Jump', gate: id, id: `route.j${i}.${j}` });
        if (!r.ok) throw new Error(`${id}: ${r.detail}`);
        s = r.value.state;
      }
      expect(s.sectorId).toBe(to);
    }
  });

  it('the course planner: no waypoint through a locked lane, and the reason the map shows', () => {
    const s0 = createNewGame(content);
    const s = enterSector(content, { ...s0, flags: { ...s0.flags, 'unlock.cinder': true, 'unlock.drift': true } }, FREEPORT, 0, 0, 0, []);
    const course = { sector: APPROACH, x: 0, y: 0, label: 'Comet Approach' };
    expect(courseWaypoint(content, s, course)).toBeNull();
    expect(courseBlocker(content, s, APPROACH)).toBe(lockText(FREEPORT, 'gate.freeport.pale-lane'));
    expect(courseBlocker(content, s, FREEPORT)).toBeNull();
    const open = { ...s, flags: { ...s.flags, 'unlock.pale': true as const } };
    const lane = content.sectors.get(FREEPORT)!.gates.find((g) => g.id === 'gate.freeport.pale-lane')!;
    expect(courseWaypoint(content, open, course)).toMatchObject({ viaGate: true, x: lane.x, y: lane.y, label: `Comet Approach via ${lane.name}` });
    expect(courseBlocker(content, open, APPROACH)).toBeNull();
  });
});
