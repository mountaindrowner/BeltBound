import { describe, expect, it } from 'vitest';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { actionBar, chipHint, selectTarget } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content, HullClass, StationDef } from '../../src/domain/content-types.ts';
import { DOCKING, HAND, berthFor, dockPose, hullReach, sequenceTicks, stationCircles } from '../../src/domain/docking.ts';
import { SIM_HZ } from '../../src/domain/clock.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame, generateSectorRocks, liftedRocks } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { DOCK_NINE_KIT, STATION_KITS, kitBerths, kitSprites } from '../../src/render/station-life.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { assertInvariants, cmd, must, openWorld, rawContent } from './helpers.ts';

/**
 * M7-STATION-PILOT: docking as a sequence (src/domain/docking.ts). The DOCK command hands the helm to the station's
 * autopilot, which flies the ship round the hull to its class's berth, in, and locks it: 3 to 5 seconds. Flying slowly
 * into a berth's capture zone does the same by hand. SKIP (and a save) puts the ship at the end at once. Undocking is
 * the reverse.
 */

const content = bundledContent();
const DOCK = 'sector.anchor.dock-nine';
const sector = content.sectors.get(DOCK)!;
const nine = sector.stations[0]!;
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const BY_CLASS: Record<HullClass, string> = { S: 'hull.union.kestrel', M: 'hull.union.mule', H: 'hull.union.titan', C: 'hull.helix.dominion' };

function attempt(s: GameState, body: Parameters<typeof cmd>[0]): ReturnType<typeof applyCommand> {
  return applyCommand(content, s, cmd(body));
}

function run(s: GameState, ticks: number, events: GameEvent[] = [], input: FlightInput = HOLD): GameState {
  let out = s;
  for (let i = 0; i < ticks; i++) {
    const r = stepWorld(content, out, input);
    out = r.state;
    events.push(...r.events);
  }
  return out;
}

/** Past the tutorial at Dock Nine in a hull of `cls`, stopped at (x, y) nose north, no raids due. */
function flying(cls: HullClass, x: number, y: number, heading = 0): GameState {
  const s = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const hull = content.hulls.get(BY_CLASS[cls])!;
  return {
    ...s,
    hullId: hull.id,
    fit: {},
    combat: { ...s.combat, hull: hull.base.hull * 1000, shield: hull.base.shield * 1000 },
    encounter: { ...s.encounter, nextSpawnTick: null },
    ship: { x, y, vx: 0, vy: 0, heading, throttle: 0, spin: 0 },
  };
}

/** Open points inside the dock reach (clear of the hull by the ship's radius), round the station. */
function openPoints(st: StationDef, radius: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (const d of [st.dockRadius - 4, st.dockRadius * 0.8, hullReach(st) + radius + 6]) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const x = st.x + Math.cos(a) * d;
      const y = st.y + Math.sin(a) * d;
      if (Math.hypot(x - st.x, y - st.y) > st.dockRadius) continue;
      if (stationCircles(st).every((c) => Math.hypot(x - c.x, y - c.y) > c.radius + radius)) out.push({ x, y });
    }
  }
  return out;
}

describe('the autopilot docks every class at its own berth in 3 to 5 seconds', () => {
  const kinds: Record<HullClass, string[]> = { S: ['hangar'], M: ['hangar'], H: ['bay'], C: ['clamp'] };
  for (const cls of ['S', 'M', 'H', 'C'] as const) {
    it(`class ${cls}: ${kinds[cls].join(', ')}`, () => {
      const radius = content.hulls.get(BY_CLASS[cls])!.collisionRadius;
      const points = openPoints(nine, radius);
      expect(points.length).toBeGreaterThan(8);
      for (const p of points) {
        const s0 = flying(cls, p.x, p.y, Math.atan2(p.x - nine.x, -(p.y - nine.y)));
        const r = attempt(s0, { type: 'Dock', station: nine.id });
        if (!r.ok) throw new Error(`${r.code} at ${p.x.toFixed(0)},${p.y.toFixed(0)}`);
        const seq = r.value.state.docking!;
        expect(seq.kind).toBe('dock');
        expect(seq.mode).toBe('auto');
        expect(kinds[cls]).toContain(seq.berth.kind);
        expect(r.value.events).toContainEqual({ type: 'DockingStarted', station: nine.id, berth: seq.berth.id, mode: 'auto' });
        expect(sequenceTicks(seq) / SIM_HZ).toBeGreaterThanOrEqual(3);
        expect(sequenceTicks(seq) / SIM_HZ).toBeLessThanOrEqual(5);
        // It runs out on its own, through the door (enter) and the clamps (lock), and docks.
        const events: GameEvent[] = [];
        const end = run(r.value.state, sequenceTicks(seq) + 1, events);
        expect(end.dockedAt).toBe(nine.id);
        expect(end.docking).toBeNull();
        expect(events.filter((e) => e.type === 'DockingPhase').map((e) => (e as { phase: string }).phase)).toEqual(['enter', 'lock']);
        expect(events.filter((e) => e.type === 'Docked')).toHaveLength(1);
        expect([end.ship.x, end.ship.y, end.ship.heading]).toEqual([seq.berth.x, seq.berth.y, seq.berth.heading]);
        assertInvariants(content, end);
      }
    });
  }

  it('the line-up never takes the ship through the hull (the middle of each tick, every circle but the berth it enters)', () => {
    for (const cls of ['S', 'M', 'H', 'C'] as const) {
      const radius = content.hulls.get(BY_CLASS[cls])!.collisionRadius;
      for (const p of openPoints(nine, radius)) {
        const seq = attempt(flying(cls, p.x, p.y), { type: 'Dock', station: nine.id });
        if (!seq.ok) throw new Error(seq.code);
        const d = seq.value.state.docking!;
        for (let k = 0; k < d.lineupEnd; k++) {
          const at = dockPose(d, k);
          for (const c of stationCircles(nine)) expect(Math.hypot(at.x - c.x, at.y - c.y), `${cls} k=${k}`).toBeGreaterThan(c.radius + radius * 0.5);
        }
      }
    }
  });
});

describe('skip, the stick, and the commands that wait', () => {
  const start = (): GameState => must(content, flying('S', nine.x + 40, nine.y + 420), { type: 'Dock', station: nine.id });

  it('SKIP ends where letting it run ends', () => {
    const s = start();
    const ran = run(s, sequenceTicks(s.docking!) + 1);
    const r = attempt(s, { type: 'SkipDocking' });
    if (!r.ok) throw new Error(r.code);
    const skipped = r.value.state;
    expect(r.value.events[0]).toEqual({ type: 'DockingSkipped', station: nine.id, kind: 'dock' });
    expect(r.value.events).toContainEqual({ type: 'Docked', station: nine.id });
    expect(skipped.ship).toEqual(ran.ship);
    // What docking does (the board, the market seen, the racks, the flags) is the same; only the clock differs.
    for (const k of ['dockedAt', 'target', 'credits', 'cargo', 'flags', 'markets', 'contracts', 'missions', 'systems', 'mining', 'boarding', 'docking'] as const) expect(skipped[k], k).toEqual(ran[k]);
    assertInvariants(content, skipped);
  });

  it('the stick does nothing while it runs, and the same start gives the same flight', () => {
    const s = start();
    const pushed = run(s, 40, [], { thrust: { x: 1, y: -0.4 }, brake: false });
    expect(pushed.ship).toEqual(run(s, 40).ship);
    expect(run(s, 40)).toEqual(run(s, 40));
  });

  it('refuses what would fight the autopilot, lets the harmless through', () => {
    const s = start();
    for (const body of [{ type: 'StartMining' }, { type: 'Undock' }, { type: 'Dock', station: nine.id }] as const) {
      const r = attempt(s, body as Parameters<typeof cmd>[0]);
      expect(r).toMatchObject({ ok: false, code: 'docking' });
      expect(r.ok ? null : r).toBeTruthy();
    }
    expect(attempt(s, { type: 'SetFiring', firing: false })).toMatchObject({ ok: true });
  });

  it('refuses a skip with nothing to skip, a dock out of reach, and a station with no berth for the hull', () => {
    const far = flying('S', nine.x, nine.y + nine.dockRadius + 30);
    expect(attempt(far, { type: 'SkipDocking' })).toMatchObject({ ok: false, code: 'not-docking' });
    expect(attempt(far, { type: 'Dock', station: nine.id })).toMatchObject({ ok: false, code: 'out-of-range' });
    expect(attempt(far, { type: 'Dock', station: 'station.nowhere' })).toMatchObject({ ok: false, code: 'unknown-station' });
    // A content set with the capital berth taken away (the loader would refuse it; the command must too).
    const noClamp: Content = { ...content, sectors: new Map([...content.sectors].map(([id, x]) => [id, id === DOCK ? { ...x, stations: x.stations.map((st) => ({ ...st, berths: st.berths.filter((b) => b.kind !== 'clamp') })) } : x])) };
    const capital = flying('C', nine.x - 300, nine.y + 300);
    const r = applyCommand(noClamp, capital, cmd({ type: 'Dock', station: nine.id }));
    expect(r).toMatchObject({ ok: false, code: 'no-berth' });
  });
});

describe('by hand', () => {
  const bayOne = nine.berths.find((b) => b.id === 'berth.dock-nine.bay-one')!;
  const mouth = { x: nine.x + bayOne.mouthX, y: nine.y + bayOne.mouthY };

  it('flying slowly into a mouth, nose on, starts the enter and lock: docked in about two seconds', () => {
    const s = { ...flying('S', mouth.x, mouth.y + 30), ship: { x: mouth.x, y: mouth.y + 30, vx: 0, vy: -20, heading: 0, throttle: 0, spin: 0 } };
    const events: GameEvent[] = [];
    let t = s;
    let k = 0;
    while (t.docking === null && t.dockedAt === null && k++ < 60) t = run(t, 1, events, { thrust: { x: 0, y: 0 }, brake: false });
    expect(events).toContainEqual({ type: 'DockingStarted', station: nine.id, berth: bayOne.id, mode: 'hand' });
    expect(t.docking!.mode).toBe('hand');
    const end = run(t, sequenceTicks(t.docking!) + 1, events);
    expect(end.dockedAt).toBe(nine.id);
    expect(sequenceTicks(t.docking!) / SIM_HZ).toBeLessThanOrEqual(2.5);
    assertInvariants(content, end);
  });

  it('not too fast, not sideways, not backing out, not a berth for another class', () => {
    // Each ship starts just outside the capture zone and comes into it on its first tick (a ship already in the zone a
    // tick ago is not caught, M7-STATION-02).
    const at = (cls: HullClass, vx: number, vy: number, heading: number): GameState => {
      const speed = Math.hypot(vx, vy);
      const back = bayOne.captureRadius + Math.min(0.3, speed / SIM_HZ / 2);
      const x = mouth.x - (vx / speed) * back;
      const y = mouth.y - (vy / speed) * back;
      return { ...flying(cls, x, y), ship: { x, y, vx, vy, heading, throttle: 0, spin: 0 } };
    };
    const capture = (s: GameState): boolean => stepWorld(content, s, { thrust: { x: 0, y: 0 }, brake: false }).state.docking !== null;
    expect(capture(at('S', 0, -20, 0))).toBe(true);
    expect(capture(at('S', 0, -(HAND.maxSpeed + 15), 0))).toBe(false);
    expect(capture(at('S', 0, -1, 0))).toBe(false);
    expect(capture(at('S', 0, -20, Math.PI / 2))).toBe(false);
    expect(capture(at('S', 0, 20, 0))).toBe(false);
    expect(capture(at('C', 0, -20, 0))).toBe(false);
    // Already in the zone a tick ago (as a ship is when its undock ends): not caught, even nose on and moving in.
    const inside = flying('S', mouth.x, mouth.y);
    expect(capture({ ...inside, ship: { ...inside.ship, x: mouth.x, y: mouth.y, vx: 0, vy: -20, heading: 0 } })).toBe(false);
  });
});

describe('undocking', () => {
  for (const cls of ['S', 'H', 'C'] as const) {
    it(`class ${cls}: out of the berth the way it came, then the helm is the pilot's`, () => {
      const docked = must(content, must(content, flying(cls, nine.x - 30, nine.y + nine.dockRadius - 10), { type: 'Dock', station: nine.id }), { type: 'SkipDocking' });
      const r = attempt(docked, { type: 'Undock' });
      if (!r.ok) throw new Error(r.code);
      const seq = r.value.state.docking!;
      expect(seq.kind).toBe('undock');
      expect(r.value.state.dockedAt).toBeNull();
      expect(sequenceTicks(seq) / SIM_HZ).toBeLessThanOrEqual(3);
      const events: GameEvent[] = [];
      const out = run(r.value.state, sequenceTicks(seq), events);
      expect(out.docking).toBeNull();
      expect(events).toContainEqual({ type: 'BerthCleared', station: nine.id, berth: seq.berth.id });
      expect(events.filter((e) => e.type === 'DockingPhase').map((e) => (e as { phase: string }).phase)[0]).toBe('out');
      // Clear of the hull, and not caught again by the mouth it left (it is moving out).
      const radius = content.hulls.get(BY_CLASS[cls])!.collisionRadius;
      for (const c of stationCircles(nine)) expect(Math.hypot(out.ship.x - c.x, out.ship.y - c.y)).toBeGreaterThan(c.radius + radius - 1e-6);
      expect(run(out, 30).docking).toBeNull();
      // SKIP ends it at the same place.
      const skipped = must(content, r.value.state, { type: 'SkipDocking' });
      expect(skipped.ship).toEqual(out.ship);
      assertInvariants(content, out);
    });
  }
});

describe('saves, tows and the held rock', () => {
  it('a save made mid-sequence is the docked state, and the save format does not change', () => {
    const s = run(must(content, flying('M', nine.x + 100, nine.y + 400), { type: 'Dock', station: nine.id }), 20);
    expect(s.docking).not.toBeNull();
    expect(() => encodeSave(s, 1, 0)).toThrow(/content/);
    const d = decodeSave(encodeSave(s, 1, 0, content), content);
    if (!d.ok) throw new Error(d.code);
    const settled = must(content, s, { type: 'SkipDocking' });
    expect(d.value.state.dockedAt).toBe(nine.id);
    expect(d.value.state.docking).toBeNull();
    expect(d.value.state.ship).toEqual(settled.ship);
    // Mid-undock: out of the berth, flying.
    const leaving = run(must(content, settled, { type: 'Undock' }), 10);
    const u = decodeSave(encodeSave(leaving, 2, 0, content), content);
    if (!u.ok) throw new Error(u.code);
    expect(u.value.state.dockedAt).toBeNull();
    expect(u.value.state.ship).toEqual(must(content, leaving, { type: 'SkipDocking' }).ship);
  });

  it('being towed ends a sequence', () => {
    const s = run(must(content, flying('S', nine.x + 40, nine.y + 420), { type: 'Dock', station: nine.id }), 10);
    const events: GameEvent[] = [];
    const towed = run({ ...s, combat: { ...s.combat, hull: 0 } }, 1, events);
    expect(towed.docking).toBeNull();
    assertInvariants(content, towed);
  });

  it('a Worldbreaker docks with its rock still in the jaws', () => {
    const crown = content.sectors.get('sector.kepler.ore-crown')!;
    const st = crown.stations[0]!;
    const wb = content.hulls.get('hull.union.worldbreaker')!;
    let s = enterSector(content, flying('S', 0, 0), crown.id, 0, 0, 0, []);
    s = { ...s, hullId: wb.id, fit: {}, combat: { ...s.combat, hull: wb.base.hull * 1000, shield: wb.base.shield * 1000 }, encounter: { ...s.encounter, nextSpawnTick: null } };
    // Grab a whole rock the size of a boulder, nose on, stopped 10 units off its surface.
    const rock = [...s.asteroids].filter((a) => a.kind === 'large' && a.remaining === a.initialYield && a.id !== 'asteroid.false-moon').sort((a, b) => Math.hypot(a.x - st.x, a.y - st.y) - Math.hypot(b.x - st.x, b.y - st.y))[0]!;
    s = { ...s, ship: { x: rock.x, y: rock.y + rock.radius + wb.collisionRadius + 10, vx: 0, vy: 0, heading: 0, throttle: 0, spin: 0 }, target: rock.id };
    s = must(content, s, { type: 'GrabRock', rock: rock.id });
    const held = s.systems.cradle;
    expect(held).not.toBeNull();
    // Then at the station: Crown Watch (a port since M7-STATION-01) takes a capital to its far clamp, round the
    // station from the south apron, the rock still held.
    s = { ...s, ship: { ...s.ship, x: st.x, y: st.y + st.dockRadius - 10, vx: 0, vy: 0 } };
    const r = attempt(s, { type: 'Dock', station: st.id });
    if (!r.ok) throw new Error(r.code);
    expect(r.value.state.docking!.berth.kind).toBe('clamp');
    expect(r.value.state.docking!.berth.id).toBe('berth.crown-watch.far-clamp');
    const end = run(r.value.state, sequenceTicks(r.value.state.docking!) + 1);
    expect(end.dockedAt).toBe(st.id);
    expect(end.systems.cradle).toEqual(held);
  });
});

describe('the prompt and the SKIP button (selectors)', () => {
  it('DOCK in reach names the berth for the hull; out of reach it says fly closer', () => {
    const small = selectTarget(content, { ...flying('S', nine.x - 60, nine.y + 400), target: nine.id })!;
    expect(small.action).toMatchObject({ kind: 'dock', enabled: true, reason: 'Cleared for Bay One' });
    expect(small.berthLine).toBe('Cleared for Bay One');
    expect(chipHint(small, actionBar(small, null).primary)).toBe('Cleared for Bay One');
    expect(selectTarget(content, { ...flying('S', nine.x + 60, nine.y + 400), target: nine.id })!.action).toMatchObject({ reason: 'Cleared for Bay Two' });
    expect(selectTarget(content, { ...flying('H', nine.x + 100, nine.y + 400), target: nine.id })!.action).toMatchObject({ reason: 'Cleared for The Long Arm' });
    expect(selectTarget(content, { ...flying('C', nine.x - 360, nine.y + 300), target: nine.id })!.action).toMatchObject({ reason: 'Cleared for Breakwater Pier' });
    const far = selectTarget(content, { ...flying('S', nine.x, nine.y + nine.dockRadius + 50), target: nine.id })!;
    expect(far.action).toMatchObject({ kind: 'dock', enabled: false, reason: 'Fly closer' });
    expect(far.berthLine).toBeUndefined();
  });

  it('while it runs the card is the station whatever is selected, its button SKIP with the run so far', () => {
    let s = must(content, flying('S', nine.x - 60, nine.y + 400), { type: 'Dock', station: nine.id });
    s = run(s, 30);
    const card = selectTarget(content, { ...s, target: null })!;
    expect(card.id).toBe(nine.id);
    expect(card.action).toMatchObject({ kind: 'skip-dock', label: 'SKIP', enabled: true, reason: 'Docking at Bay One' });
    expect((card.action as { progress: number }).progress).toBeCloseTo(30 / sequenceTicks(s.docking!), 6);
    const bar = actionBar(card, null);
    expect(bar.primary?.word).toBe('SKIP');
    const leaving = must(content, must(content, s, { type: 'SkipDocking' }), { type: 'Undock' });
    expect(selectTarget(content, leaving)!.action).toMatchObject({ kind: 'skip-dock', reason: 'Leaving Bay One' });
  });
});

describe('content: berths and the rebuilt field', () => {
  it('every class has a berth at Dock Nine; stations without berths dock on the apron', () => {
    const classes = new Set(nine.berths.flatMap((b) => b.classes));
    expect([...classes].sort()).toEqual(['C', 'H', 'M', 'S']);
    for (const st of [...content.sectors.values()].flatMap((x) => x.stations).filter((x) => x.berths.length === 0)) {
      const s = { ...flying('S', st.x, st.y + st.dockRadius - 10), sectorId: [...content.sectors.values()].find((x) => x.stations.includes(st))!.id };
      expect(berthFor(content, s, st)!.kind, st.id).toBe('apron');
    }
  });

  it('the loader refuses a mouth inside the hull, a class with no berth, and a berth id used twice', () => {
    const raw = rawContent();
    const edit = (fn: (st: { berths: { id: string; classes: string[]; mouthX: number; mouthY: number }[] }) => void): unknown => {
      const sectors = JSON.parse(JSON.stringify(raw.sectors)) as { sectors: { id: string; stations: { berths: { id: string; classes: string[]; mouthX: number; mouthY: number }[] }[] }[] };
      fn(sectors.sectors.find((x) => x.id === DOCK)!.stations[0]!);
      return { ...raw, sectors };
    };
    expect(() => loadContent(edit((st) => (st.berths[0]!.mouthY = 160)) as typeof raw)).toThrow(/mouth/);
    expect(() => loadContent(edit((st) => (st.berths = st.berths.filter((b) => !b.classes.includes('C')))) as typeof raw)).toThrow(/class C/);
    expect(() => loadContent(edit((st) => (st.berths[1]!.id = st.berths[0]!.id)) as typeof raw)).toThrow(/berth/);
  });

  it('Dock Nine rebuilt keeps every rock id and place but the few lifted out of its approaches', () => {
    // The field as the old station laid it out: the station at its old place, with nothing lifted.
    const layout = nine.fieldLayout!;
    const before: Content = { ...content, sectors: new Map([...content.sectors].map(([id, x]) => [id, id === DOCK ? { ...x, stations: x.stations.map((st) => ({ ...st, x: layout.x, y: layout.y, collisionRadius: layout.r, scale: 1, fieldLayout: null, hull: [], berths: [] })) } : x])) };
    const old = generateSectorRocks(before, DOCK);
    const now = generateSectorRocks(content, DOCK);
    const byId = new Map(old.map((a) => [a.id, a]));
    for (const a of now) expect(a).toEqual(byId.get(a.id));
    const lifted = old.filter((a) => !now.some((b) => b.id === a.id));
    expect(lifted).toEqual(liftedRocks(content, DOCK));
    expect(lifted.length).toBeGreaterThan(0);
    expect(lifted.length).toBeLessThanOrEqual(8);
    for (const a of lifted) {
      expect(Number(a.id.split('.')[1])).toBeGreaterThanOrEqual(sector.fixedAsteroids.length);
      expect(Math.hypot(a.x - nine.x, a.y - nine.y)).toBeLessThan(nine.dockRadius + a.radius);
    }
    // No rock is left touching the hull; the start, the first tutorial rock and the contacts are where they were.
    for (const a of now) for (const c of stationCircles(nine)) expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThan(c.radius + a.radius);
    expect(now[0]).toEqual(old[0]);
  });

  it('the moving parts belong to berths that exist, and their art is compiled', () => {
    const art = buildArt();
    const used = new Set<string>();
    for (const sector of content.sectors.values()) {
      for (const st of sector.stations) {
        const kit = STATION_KITS[st.sprite];
        if (!kit) continue;
        used.add(st.sprite);
        expect(st.scale, st.id).toBe(1);
        const ids = new Set(st.berths.map((b) => b.id));
        for (const id of kitBerths(kit)) expect(ids.has(id), `${st.id}: ${id}`).toBe(true);
        for (const b of st.berths) {
          // Every berth has a part that answers it: a door for a hangar, clamps otherwise (or, at the Foundry, a Klykk
          // claw for either, M7-STATION-02; at the Freeport a mooring line from its spar, at the Ninth the ward gate's
          // aperture, M7-STATION-03; at a port with no doors, Procession Watch's open piers and Farwatch Lab's cradles,
          // the clamps at the pier's tip or the cradle's pads, M7-STATION-05), and a chase or slits to guide.
          const claw = (kit.claws ?? []).some((c) => c.berth === b.id);
          const held = [...(kit.lines ?? []), ...(kit.apertures ?? [])].some((p) => p.berth === b.id);
          const open = kit.doors.length === 0 && kit.clamps.some((c) => c.berth === b.id);
          if (b.kind === 'hangar') expect(kit.doors.some((d) => d.berth === b.id) || claw || held || open, b.id).toBe(true);
          // A capital on a tether (Procession Watch's Long Line, Farwatch Lab's standoff, M7-STATION-05) is held by its line.
          else expect(kit.clamps.some((c) => c.berth === b.id) || claw || held, b.id).toBe(true);
          expect(kit.chases.some((c) => c.berth === b.id) || (kit.slits ?? []).some((c) => c.berth === b.id), b.id).toBe(true);
        }
        for (const id of kitSprites(kit)) expect(art.sprites.has(id), id).toBe(true);
        for (const w of kit.work ?? []) expect(art.sprites.has(w.sprite), w.sprite).toBe(true);
        if (kit.moored) expect(ids.has(kit.moored.berth) && art.sprites.has(kit.moored.sprite), kit.moored.berth).toBe(true);
      }
    }
    // Every kit is used by a station, and Dock Nine's is its own.
    expect([...used].sort()).toEqual(Object.keys(STATION_KITS).sort());
    expect(STATION_KITS[nine.sprite]).toBe(DOCK_NINE_KIT);
    // M7-STATION-01: Crown Watch and Crossing Customs are ports with their own art now.
    const kepler = (sector: string, id: string) => content.sectors.get(sector)!.stations.find((x) => x.id === id)!;
    expect(kepler('sector.kepler.ore-crown', 'station.kepler.crown-watch').sprite).toBe('station.union.crown-watch-port');
    expect(kepler('sector.kepler.narrow-crossing', 'station.kepler.crossing-customs').sprite).toBe('station.helix.crossing-customs-port');
  }, 60_000);

  it('the timing constants keep a sequence within 3 to 5 seconds', () => {
    expect((DOCKING.lineupMinTicks + DOCKING.enterMinTicks + DOCKING.lockTicks) / SIM_HZ).toBeGreaterThanOrEqual(3);
    expect((DOCKING.lineupMaxTicks + DOCKING.enterMaxTicks + DOCKING.lockTicks) / SIM_HZ).toBeLessThanOrEqual(5);
  });
});

describe('M7-STATION-01: Crown Watch and Crossing Customs as ports', () => {
  const PORTS = [
    { sector: 'sector.kepler.ore-crown', id: 'station.kepler.crown-watch', kinds: { S: 'hangar', M: 'hangar', H: 'bay', C: 'clamp' } },
    { sector: 'sector.kepler.narrow-crossing', id: 'station.kepler.crossing-customs', kinds: { S: 'lane', M: 'lane', H: 'lane', C: 'clamp' } },
  ] as const;
  const stationOf = (p: (typeof PORTS)[number]): StationDef => content.sectors.get(p.sector)!.stations.find((x) => x.id === p.id)!;
  /** In that station's sector in a hull of `cls`, stopped at (x, y). */
  const at = (p: (typeof PORTS)[number], cls: HullClass, x: number, y: number, heading = 0): GameState => {
    const s = enterSector(content, flying(cls, 0, 0), p.sector, x, y, heading, []);
    return { ...s, ship: { x, y, vx: 0, vy: 0, heading, throttle: 0, spin: 0 }, encounter: { ...s.encounter, nextSpawnTick: null } };
  };

  for (const p of PORTS) {
    for (const cls of ['S', 'M', 'H', 'C'] as const) {
      it(`${p.id}: class ${cls} docks at its ${p.kinds[cls]} from all round in 3 to 5 seconds, never through the hull`, () => {
        const st = stationOf(p);
        const radius = content.hulls.get(BY_CLASS[cls])!.collisionRadius;
        const points = openPoints(st, radius);
        expect(points.length).toBeGreaterThan(8);
        for (const q of points) {
          const r = attempt(at(p, cls, q.x, q.y, Math.atan2(q.x - st.x, -(q.y - st.y))), { type: 'Dock', station: st.id });
          if (!r.ok) throw new Error(`${r.code} at ${q.x.toFixed(0)},${q.y.toFixed(0)}`);
          const seq = r.value.state.docking!;
          expect(seq.berth.kind).toBe(p.kinds[cls]);
          expect(sequenceTicks(seq) / SIM_HZ).toBeGreaterThanOrEqual(3);
          expect(sequenceTicks(seq) / SIM_HZ).toBeLessThanOrEqual(5);
          for (let k = 0; k < seq.lineupEnd; k++) {
            const pose = dockPose(seq, k);
            for (const c of stationCircles(st)) expect(Math.hypot(pose.x - c.x, pose.y - c.y), `${cls} k=${k}`).toBeGreaterThan(c.radius + radius * 0.5);
          }
          const events: GameEvent[] = [];
          const end = run(r.value.state, sequenceTicks(seq) + 1, events);
          expect(end.dockedAt).toBe(st.id);
          expect(events.filter((e) => e.type === 'DockingPhase').map((e) => (e as { phase: string }).phase)).toEqual(['enter', 'lock']);
          expect([end.ship.x, end.ship.y, end.ship.heading]).toEqual([seq.berth.x, seq.berth.y, seq.berth.heading]);
          assertInvariants(content, end);
        }
      });
    }

    it(`${p.id}: every class leaves its berth clear of the hull, the helm back in 3 seconds`, () => {
      const st = stationOf(p);
      for (const cls of ['S', 'M', 'H', 'C'] as const) {
        const docked = must(content, must(content, at(p, cls, st.x, st.y + st.dockRadius - 10), { type: 'Dock', station: st.id }), { type: 'SkipDocking' });
        const r = attempt(docked, { type: 'Undock' });
        if (!r.ok) throw new Error(r.code);
        const seq = r.value.state.docking!;
        expect(sequenceTicks(seq) / SIM_HZ).toBeLessThanOrEqual(3);
        const out = run(r.value.state, sequenceTicks(seq));
        expect(out.docking).toBeNull();
        const radius = content.hulls.get(BY_CLASS[cls])!.collisionRadius;
        for (const c of stationCircles(st)) expect(Math.hypot(out.ship.x - c.x, out.ship.y - c.y), `${cls}`).toBeGreaterThan(c.radius + radius - 1e-6);
        expect(run(out, 30).docking).toBeNull();
        expect(must(content, r.value.state, { type: 'SkipDocking' }).ship).toEqual(out.ship);
        assertInvariants(content, out);
      }
    });

    it(`${p.id}: rebuilt, it keeps every rock id and place (none lifted)`, () => {
      const st = stationOf(p);
      const layout = st.fieldLayout!;
      const before: Content = { ...content, sectors: new Map([...content.sectors].map(([id, x]) => [id, id === p.sector ? { ...x, stations: x.stations.map((s) => (s.id === st.id ? { ...s, x: layout.x, y: layout.y, collisionRadius: layout.r, scale: 1, fieldLayout: null, hull: [], berths: [] } : s)) } : x])) };
      expect(generateSectorRocks(content, p.sector)).toEqual(generateSectorRocks(before, p.sector));
      expect(liftedRocks(content, p.sector)).toEqual([]);
      for (const a of generateSectorRocks(content, p.sector)) for (const c of stationCircles(st)) expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThan(c.radius + a.radius);
    });
  }

  it('the lane: in from the west mouth, out forward through the exit past the curtain, nose still east', () => {
    const p = PORTS[1];
    const st = stationOf(p);
    const lane = st.berths.find((b) => b.kind === 'lane')!;
    expect(lane.exit).not.toBeNull();
    const docked = must(content, must(content, at(p, 'M', st.x - 380, st.y + 120, Math.PI / 2), { type: 'Dock', station: st.id }), { type: 'SkipDocking' });
    expect([docked.ship.x, docked.ship.y]).toEqual([st.x + lane.x, st.y + lane.y]);
    const r = attempt(docked, { type: 'Undock' });
    if (!r.ok) throw new Error(r.code);
    const seq = r.value.state.docking!;
    const xs: number[] = [];
    for (let k = 0; k <= sequenceTicks(seq); k++) {
      const pose = dockPose(seq, k);
      xs.push(pose.x);
      expect(pose.heading).toBeCloseTo(lane.heading, 6);
    }
    // Only ever east, ending past the exit.
    for (let i = 1; i < xs.length; i++) expect(xs[i]!).toBeGreaterThanOrEqual(xs[i - 1]! - 1e-9);
    const out = run(r.value.state, sequenceTicks(seq));
    expect(out.ship.x).toBeGreaterThanOrEqual(st.x + lane.exit!.x - 1e-6);
    expect(out.ship.heading).toBeCloseTo(lane.heading, 6);
  });

  it('by hand into the lane: slow, nose east at the west mouth', () => {
    const p = PORTS[1];
    const st = stationOf(p);
    const lane = st.berths.find((b) => b.kind === 'lane')!;
    const mx = st.x + lane.mouthX;
    const my = st.y + lane.mouthY;
    // Just outside the mouth's capture zone, coming into it on the first tick (a hand dock needs the ship to come in
    // from outside the zone, M7-STATION-02).
    const go = (vx: number, heading: number): boolean => {
      const x = mx - Math.sign(vx) * (lane.captureRadius + 0.3);
      return stepWorld(content, { ...at(p, 'S', x, my, heading), ship: { x, y: my, vx, vy: 0, heading, throttle: 0, spin: 0 } }, { thrust: { x: 0, y: 0 }, brake: false }).state.docking !== null;
    };
    expect(go(20, Math.PI / 2)).toBe(true);
    expect(go(-20, Math.PI / 2)).toBe(false);
    expect(go(20, 0)).toBe(false);
  });

  it('the loader refuses a lane with no exit, an exit on another kind, an exit short of the berth, and one in the hull', () => {
    const raw = rawContent();
    type RawBerth = { id: string; kind: string; x: number; y: number; mouthX: number; mouthY: number; exit?: { x: number; y: number } | null };
    const edit = (fn: (berths: RawBerth[]) => void): typeof raw => {
      const sectors = JSON.parse(JSON.stringify(raw.sectors)) as { sectors: { id: string; stations: { id: string; berths?: RawBerth[] }[] }[] };
      fn(sectors.sectors.find((x) => x.id === 'sector.kepler.narrow-crossing')!.stations.find((x) => x.id === 'station.kepler.crossing-customs')!.berths!);
      return { ...raw, sectors } as typeof raw;
    };
    const lane = (b: RawBerth[]): RawBerth => b.find((x) => x.kind === 'lane')!;
    expect(() => loadContent(edit((b) => (lane(b).exit = null)))).toThrow(/exit/);
    expect(() => loadContent(edit((b) => (b.find((x) => x.kind === 'clamp')!.exit = { x: 0, y: 500 })))).toThrow(/exit/);
    expect(() => loadContent(edit((b) => (lane(b).exit = { x: -300, y: 120 })))).toThrow(/exit/);
    expect(() => loadContent(edit((b) => (lane(b).exit = { x: 0, y: 195 })))).toThrow(/exit/);
    expect(() => loadContent(edit((b) => (lane(b).exit = { x: 5000, y: 120 })))).toThrow(/exit/);
    // Unchanged, it loads.
    expect(() => loadContent(edit(() => undefined))).not.toThrow();
  });
});
