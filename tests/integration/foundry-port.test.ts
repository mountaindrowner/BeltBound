import { describe, expect, it } from 'vitest';
import { EventNews } from '../../src/application/event-news.ts';
import { selectTarget } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content, HullClass, StationDef } from '../../src/domain/content-types.ts';
import { assignBerth, dockPose, hullReach, sequenceTicks, stationCircles } from '../../src/domain/docking.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame, generateSectorRocks, liftedRocks } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { enterSector, stationApron } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { FOUNDRY, FOUNDRY_KIT } from '../../src/render/ports/foundry-exchange.ts';
import { STATION_KITS, kitSprites } from '../../src/render/station-life.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { assertInvariants, cmd, must, openWorld, rawContent } from './helpers.ts';

/**
 * M7-STATION-02: the Foundry Exchange as a port, on the pilot's docking system (src/domain/docking.ts). Nine hex pods
 * for small and medium ships, three cradles for heavies, the Third Arm for capitals, and the Hopper, a berth that takes
 * a Worldbreaker's rock whole (`takesRock`): given only to a ship holding one, and left by the same berth after the sale.
 */

const content = bundledContent();
const SECTOR = 'sector.cinder.foundry-exchange';
const sector = content.sectors.get(SECTOR)!;
const fx = sector.stations.find((s) => s.id === 'station.cinder.foundry-exchange')!;
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const COAST: FlightInput = { thrust: { x: 0, y: 0 }, brake: false };
const BY_CLASS: Record<HullClass, string> = { S: 'hull.union.kestrel', M: 'hull.union.mule', H: 'hull.union.titan', C: 'hull.helix.dominion' };
const berth = (id: string) => fx.berths.find((b) => b.id === id)!;
const HOPPER = berth(FOUNDRY.hopper.berth);
const THIRD = berth(FOUNDRY.third.berth);

function run(s: GameState, ticks: number, events: GameEvent[] = [], input: FlightInput = HOLD): GameState {
  let out = s;
  for (let i = 0; i < ticks; i++) {
    const r = stepWorld(content, out, input);
    out = r.state;
    events.push(...r.events);
  }
  return out;
}

/** In the Foundry's sector in a hull, stopped at (x, y), no raids due. */
function flying(hullId: string, x: number, y: number, heading = 0): GameState {
  const s0 = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const s = enterSector(content, s0, SECTOR, x, y, heading, []);
  const hull = content.hulls.get(hullId)!;
  return {
    ...s,
    hullId: hull.id,
    fit: {},
    combat: { ...s.combat, hull: hull.base.hull * 1000, shield: hull.base.shield * 1000 },
    encounter: { ...s.encounter, nextSpawnTick: null },
    ship: { x, y, vx: 0, vy: 0, heading, throttle: 0, spin: 0 },
  };
}

/** A Worldbreaker in the Foundry's sector holding a whole large rock of a traded ore, stopped at (x, y). */
function holding(x: number, y: number, heading = 0): GameState {
  const wb = content.hulls.get('hull.union.worldbreaker')!;
  let s = flying(wb.id, 0, 0);
  const rock = s.asteroids.filter((a) => a.kind === 'large' && a.remaining === a.initialYield && fx.market[a.resource] !== undefined && a.id !== 'asteroid.false-moon')[0]!;
  s = { ...s, ship: { x: rock.x, y: rock.y + rock.radius + wb.collisionRadius + 10, vx: 0, vy: 0, heading: 0, throttle: 0, spin: 0 }, target: rock.id };
  s = must(content, s, { type: 'GrabRock', rock: rock.id });
  expect(s.systems.cradle).not.toBeNull();
  return { ...s, ship: { x, y, vx: 0, vy: 0, heading, throttle: 0, spin: 0 }, target: null };
}

/** Open points inside the dock reach, clear of the hull by the ship's radius, round the station. */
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

function dockFrom(s: GameState): { state: GameState; events: GameEvent[]; berth: string } {
  const r = applyCommand(content, s, cmd({ type: 'Dock', station: fx.id }));
  if (!r.ok) throw new Error(r.code);
  const seq = r.value.state.docking!;
  const events: GameEvent[] = [...r.value.events];
  const end = run(r.value.state, sequenceTicks(seq) + 1, events);
  return { state: end, events, berth: seq.berth.id! };
}

describe('the Foundry Exchange as a port: content and geometry', () => {
  it('is drawn at 1x as the port, and its berths are where its picture puts them', () => {
    expect(fx.sprite).toBe(FOUNDRY.sprite);
    expect(fx.scale).toBe(1);
    expect([...new Set(fx.berths.flatMap((b) => b.classes))].sort()).toEqual(['C', 'H', 'M', 'S']);
    expect(fx.berths).toHaveLength(14);
    for (const p of FOUNDRY.pods) {
      const b = berth(p.berth);
      expect(b).toMatchObject({ name: p.name, kind: 'hangar', classes: ['S', 'M'], takesRock: false });
      // The ship rests in the cup, its nose to the back wall; the mouth is out past the cup's open face.
      expect(Math.hypot(b.x - p.x, b.y - p.y)).toBeLessThanOrEqual(5);
      expect(Math.hypot(b.mouthX - p.x, b.mouthY - p.y)).toBeGreaterThan(FOUNDRY.podR + 30);
    }
    for (const c of FOUNDRY.cradles) expect(berth(c.berth)).toMatchObject({ name: c.name, kind: 'bay', classes: ['H'], x: c.x, y: c.y, takesRock: false });
    expect(THIRD).toMatchObject({ kind: 'clamp', classes: ['C'], x: FOUNDRY.third.x, y: FOUNDRY.third.y, takesRock: false });
    // The Worldbreaker lies east of the Hopper, nose west: the rock in its arms is in the claw's grip.
    expect(HOPPER).toMatchObject({ kind: 'clamp', classes: ['C'], takesRock: true, y: FOUNDRY.hopper.grip[1], heading: -1.5708 });
    expect(HOPPER.x - 81).toBe(FOUNDRY.hopper.grip[0]);
    expect(fx.berths.filter((b) => b.takesRock)).toEqual([HOPPER]);
  });

  it('rebuilt, it keeps every rock id and place but the one lifted off its south apron', () => {
    const layout = fx.fieldLayout!;
    expect(layout).toEqual({ x: 0, y: -120, r: 44 });
    // The field as the old station laid it out: 88 across at 2x, at the same place, nothing lifted.
    const before: Content = { ...content, sectors: new Map([...content.sectors].map(([id, x]) => [id, id === SECTOR ? { ...x, stations: x.stations.map((st) => ({ ...st, collisionRadius: 88, scale: 2, fieldLayout: null, hull: [], berths: [] })) } : x])) };
    const old = generateSectorRocks(before, SECTOR);
    const now = generateSectorRocks(content, SECTOR);
    const byId = new Map(old.map((a) => [a.id, a]));
    for (const a of now) expect(a).toEqual(byId.get(a.id));
    const lifted = old.filter((a) => !now.some((b) => b.id === a.id));
    expect(lifted.map((a) => a.id)).toEqual(['asteroid.209']);
    expect(liftedRocks(content, SECTOR)).toEqual(lifted);
    for (const a of now) for (const c of stationCircles(fx)) expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThan(c.radius + a.radius);
    // Tikk-of-Two's place is untouched and clear of the hull; a tow ends on the south apron, clear of it.
    const tikk = sector.contacts.find((c) => c.id === 'contact.tikk-of-two')!;
    expect([tikk.x, tikk.y]).toEqual([380, 220]);
    for (const c of stationCircles(fx)) expect(Math.hypot(tikk.x - c.x, tikk.y - c.y)).toBeGreaterThan(c.radius + tikk.collisionRadius);
    expect(stationApron(fx) - fx.y).toBeGreaterThanOrEqual(hullReach(fx) + 14);
  });

  it('the moving parts belong to its berths, every berth has its lights and its grip, and their art is compiled', () => {
    expect(STATION_KITS[fx.sprite]).toBe(FOUNDRY_KIT);
    const ids = new Set(fx.berths.map((b) => b.id));
    const k = FOUNDRY_KIT;
    for (const part of [...k.clamps, ...k.chases, ...(k.claws ?? [])]) expect(ids.has(part.berth), part.berth).toBe(true);
    for (const l of k.lamps) if (l.berth !== undefined) expect(ids.has(l.berth), l.berth).toBe(true);
    for (const b of fx.berths) {
      expect(k.chases.some((c) => c.berth === b.id), b.id).toBe(true);
      // Pods and the Third Arm take the ship with a claw, cradles with three clamps, the Hopper takes the rock.
      if (b.kind === 'bay') expect(k.clamps.filter((c) => c.berth === b.id), b.id).toHaveLength(3);
      else expect((k.claws ?? []).filter((c) => c.berth === b.id).map((c) => c.grips), b.id).toEqual([b.takesRock ? 'rock' : 'hull']);
    }
    expect(k.tugs?.pads).toHaveLength(3);
    const art = buildArt();
    for (const id of kitSprites(k)) expect(art.sprites.has(id), id).toBe(true);
    // The tally board and the belt are on the body.
    const meta = art.sprites.get(fx.sprite)!;
    for (const [x, y] of [[k.tally!.x0, k.tally!.y0], [k.tally!.x1, k.tally!.y1], k.conveyor!.from, k.conveyor!.to, ...k.tugs!.pads]) {
      expect(x + meta.pivot[0]).toBeGreaterThanOrEqual(0);
      expect(x + meta.pivot[0]).toBeLessThan(meta.raster.width);
      expect(y + meta.pivot[1]).toBeGreaterThanOrEqual(0);
      expect(y + meta.pivot[1]).toBeLessThan(meta.raster.height);
    }
  }, 60_000);
});

describe('every class docks at the Foundry', () => {
  const kinds: Record<HullClass, string> = { S: 'hangar', M: 'hangar', H: 'bay', C: 'clamp' };
  for (const cls of ['S', 'M', 'H', 'C'] as const) {
    it(`class ${cls}: the autopilot takes it to a ${kinds[cls]} in 3 to 5 seconds, never through the hull`, () => {
      const hull = content.hulls.get(BY_CLASS[cls])!;
      const points = openPoints(fx, hull.collisionRadius);
      expect(points.length).toBeGreaterThan(8);
      for (const p of points) {
        const s0 = flying(hull.id, p.x, p.y, Math.atan2(p.x - fx.x, -(p.y - fx.y)));
        const r = applyCommand(content, s0, cmd({ type: 'Dock', station: fx.id }));
        if (!r.ok) throw new Error(`${r.code} at ${p.x.toFixed(0)},${p.y.toFixed(0)}`);
        const seq = r.value.state.docking!;
        expect(seq.berth.kind).toBe(kinds[cls]);
        // Nobody without a rock is sent to the Hopper.
        expect(seq.berth.id).not.toBe(HOPPER.id);
        expect(sequenceTicks(seq) / 30).toBeGreaterThanOrEqual(3);
        expect(sequenceTicks(seq) / 30).toBeLessThanOrEqual(5);
        for (let k = 0; k < seq.lineupEnd; k++) {
          const at = dockPose(seq, k);
          for (const c of stationCircles(fx)) expect(Math.hypot(at.x - c.x, at.y - c.y), `${cls} k=${k}`).toBeGreaterThan(c.radius + hull.collisionRadius * 0.5);
        }
        const end = run(r.value.state, sequenceTicks(seq) + 1);
        expect(end.dockedAt).toBe(fx.id);
        expect([end.ship.x, end.ship.y, end.ship.heading]).toEqual([seq.berth.x, seq.berth.y, seq.berth.heading]);
        assertInvariants(content, end);
      }
    });
  }

  it('the pods are shared out by where the ship comes from: off each pod’s mouth, that pod', () => {
    for (const pod of FOUNDRY.pods) {
      const b = berth(pod.berth);
      const x = fx.x + b.mouthX + Math.cos(pod.out) * 30;
      const y = fx.y + b.mouthY + Math.sin(pod.out) * 30;
      for (const cls of ['S', 'M'] as const) expect(dockFrom(flying(BY_CLASS[cls], x, y)).berth, `${cls} ${pod.berth}`).toBe(pod.berth);
    }
  });

  it('a heavy leaves its cradle and a capital the Third Arm, clear of the hull', () => {
    for (const cls of ['H', 'C'] as const) {
      const docked = dockFrom(flying(BY_CLASS[cls], fx.x + 200, fx.y + 380)).state;
      const r = applyCommand(content, docked, cmd({ type: 'Undock' }));
      if (!r.ok) throw new Error(r.code);
      const out = run(r.value.state, sequenceTicks(r.value.state.docking!));
      const radius = content.hulls.get(BY_CLASS[cls])!.collisionRadius;
      for (const c of stationCircles(fx)) expect(Math.hypot(out.ship.x - c.x, out.ship.y - c.y)).toBeGreaterThan(c.radius + radius - 1e-6);
      assertInvariants(content, out);
    }
  });
});

describe('the Hopper takes a Worldbreaker’s rock whole', () => {
  it('holding a rock, a Worldbreaker is cleared for the Hopper, docks there, sells it and leaves by the Hopper', () => {
    const s = holding(fx.x + 420, fx.y + 200, -Math.PI / 2);
    const held = s.systems.cradle!;
    expect(selectTarget(content, { ...s, target: fx.id })!.action).toMatchObject({ kind: 'dock', enabled: true, reason: 'Cleared for The Hopper' });
    const { state: docked, events, berth: b } = dockFrom(s);
    expect(b).toBe(HOPPER.id);
    expect(events).toContainEqual({ type: 'DockingStarted', station: fx.id, berth: HOPPER.id, mode: 'auto' });
    expect(docked.dockedAt).toBe(fx.id);
    expect(docked.systems.cradle).toEqual(held);
    // Sold whole at the station's price, paid, the jaws empty.
    const sold = applyCommand(content, docked, cmd({ type: 'SellRock', quoteVersion: docked.markets[fx.id]!.version }));
    if (!sold.ok) throw new Error(sold.code);
    expect(sold.value.events.find((e) => e.type === 'RockDelivered')).toMatchObject({ station: fx.id, rock: held.rock });
    expect(sold.value.state.systems.cradle).toBeNull();
    // Out the way it came, from the Hopper, not the Third Arm (it holds no rock now).
    const out = applyCommand(content, sold.value.state, cmd({ type: 'Undock' }));
    if (!out.ok) throw new Error(out.code);
    expect(out.value.state.docking!.berth.id).toBe(HOPPER.id);
    const away = run(out.value.state, sequenceTicks(out.value.state.docking!));
    expect([away.ship.x, away.ship.y]).toEqual([fx.x + HOPPER.mouthX, fx.y + HOPPER.mouthY]);
    assertInvariants(content, away);
    // Docking again with empty arms: the Third Arm.
    expect(dockFrom({ ...away, ship: { ...away.ship, vx: 0, vy: 0 } }).berth).toBe(THIRD.id);
  });

  it('with empty arms a Worldbreaker docks at the Third Arm, and a save of it docked keeps its berth', () => {
    const wb = flying('hull.union.worldbreaker', fx.x + 420, fx.y + 200);
    const { state, berth: b } = dockFrom(wb);
    expect(b).toBe(THIRD.id);
    const out = applyCommand(content, state, cmd({ type: 'Undock' }));
    if (!out.ok) throw new Error(out.code);
    expect(out.value.state.docking!.berth.id).toBe(THIRD.id);
  });

  it('by hand: the Hopper takes only a ship holding a rock; the Third Arm takes a capital by hand', () => {
    const at = (s: GameState, b: typeof HOPPER, speed: number): GameState => {
      const len = Math.hypot(b.x - b.mouthX, b.y - b.mouthY);
      const ux = (b.x - b.mouthX) / len;
      const uy = (b.y - b.mouthY) / len;
      // Just outside the capture zone, coming into it on the first tick.
      const back = b.captureRadius + 0.3;
      return { ...s, ship: { x: fx.x + b.mouthX - ux * back, y: fx.y + b.mouthY - uy * back, vx: ux * speed, vy: uy * speed, heading: b.heading, throttle: 0, spin: 0 } };
    };
    const captured = (s: GameState): string | null => stepWorld(content, s, COAST).state.docking?.berth.id ?? null;
    expect(captured(at(holding(0, 0), HOPPER, 20))).toBe(HOPPER.id);
    expect(captured(at(flying('hull.union.worldbreaker', 0, 0), HOPPER, 20))).toBeNull();
    expect(captured(at(flying(BY_CLASS.C, 0, 0), HOPPER, 20))).toBeNull();
    expect(captured(at(flying(BY_CLASS.C, 0, 0), THIRD, 20))).toBe(THIRD.id);
    // Sideways, even holding a rock.
    const side = at(holding(0, 0), HOPPER, 20);
    expect(captured({ ...side, ship: { ...side.ship, heading: 0 } })).toBeNull();
    // A Worldbreaker that has just left the Hopper sits in its zone: turning back in does not catch it.
    const left = at(holding(0, 0), HOPPER, 20);
    expect(captured({ ...left, ship: { ...left.ship, x: fx.x + HOPPER.mouthX, y: fx.y + HOPPER.mouthY } })).toBeNull();
  });

  it('assignBerth: a rock berth only for a ship holding one, and first for it; none for a class it does not take', () => {
    const far = { x: fx.x - 400, y: fx.y };
    expect(assignBerth(fx, 'C', far.x, far.y, true)!.id).toBe(HOPPER.id);
    expect(assignBerth(fx, 'C', far.x, far.y, false)!.id).toBe(THIRD.id);
    expect(assignBerth(fx, 'C', far.x, far.y)!.id).toBe(THIRD.id);
    // A small ship holding a rock (not a thing a small ship can do, but the rule holds): the Hopper takes only capitals.
    expect(assignBerth(fx, 'S', far.x, far.y, true)!.kind).toBe('hangar');
    // A station whose only capital berth takes rocks gives an empty-armed capital none.
    const only: StationDef = { ...fx, berths: [HOPPER] };
    expect(assignBerth(only, 'C', 0, 0, false)).toBeNull();
    expect(assignBerth(only, 'C', 0, 0, true)!.id).toBe(HOPPER.id);
  });
});

describe('the loader and the words', () => {
  const edit = (fn: (st: { berths: Record<string, unknown>[] }) => void): unknown => {
    const raw = rawContent();
    const sectors = JSON.parse(JSON.stringify(raw.sectors)) as { sectors: { id: string; stations: { berths: Record<string, unknown>[] }[] }[] };
    fn(sectors.sectors.find((x) => x.id === SECTOR)!.stations[0]!);
    return { ...raw, sectors };
  };
  type Raw = ReturnType<typeof rawContent>;

  it('refuses a capital berth that only takes rocks, a bad takesRock, too many berths, and a hail too long', () => {
    expect(() => loadContent(edit((st) => (st.berths = st.berths.filter((b) => b.id !== THIRD.id))) as Raw)).toThrow(/class C/);
    expect(() => loadContent(edit((st) => (st.berths[0]!.takesRock = 'yes')) as Raw)).toThrow();
    // The berth hail limit is 160 since M7-WORLD-07 (Rill's sung hails); one past it is refused, the limit itself loads.
    expect(() => loadContent(edit((st) => (st.berths[0]!.hail = { text: 'x'.repeat(161), short: 'x' })) as Raw)).toThrow(/160/);
    expect(() => loadContent(edit((st) => (st.berths[0]!.hail = { text: 'x'.repeat(160), short: 'x' })) as Raw)).not.toThrow();
    expect(() => loadContent(edit((st) => (st.berths[0]!.hail = { text: 'x', short: 'x'.repeat(35) })) as Raw)).toThrow();
    expect(() => loadContent(edit((st) => (st.berths[0]!.hail = 'a bare line')) as Raw)).toThrow();
    expect(() => loadContent(edit((st) => st.berths.push(...st.berths.slice(0, 3).map((b, i) => ({ ...b, id: `berth.foundry.extra-${i}` })))) as Raw)).toThrow();
    // Sixteen is allowed (the Foundry has fourteen); the content as shipped loads.
    expect(() => loadContent(edit((st) => st.berths.push(...st.berths.slice(0, 2).map((b, i) => ({ ...b, id: `berth.foundry.extra-${i}` })))) as Raw)).not.toThrow();
  });

  it('the translator hails once a visit per line: the tugs at a pod or cradle, the intake crew at the Hopper', () => {
    const news = new EventNews(content);
    const s = flying(BY_CLASS.S, fx.x, fx.y + 400);
    const pod = FOUNDRY.pods[0]!.berth;
    const started = (b: string): GameEvent => ({ type: 'DockingStarted', station: fx.id, berth: b, mode: 'auto' });
    const tug = berth(pod).hail!;
    expect(tug.text).toMatch(/^\[TRANSLATOR: .*\]$/);
    // The log keeps the whole line; the toast shows the short one, which fits the HUD's toast.
    expect(news.read(s, [started(pod)], false).map((n) => [n.text, n.short])).toEqual([[tug.text, tug.short]]);
    expect(news.read(s, [started(FOUNDRY.cradles[0]!.berth)], false)).toEqual([]);
    expect(news.read(s, [started(HOPPER.id)], false).map((n) => n.text)).toEqual([HOPPER.hail!.text]);
    expect(news.read(s, [started(THIRD.id)], false)).toEqual([]);
    // A new visit: told again.
    news.read(s, [{ type: 'SectorChanged', from: SECTOR, to: SECTOR } as GameEvent], false);
    expect(news.read(s, [started(pod)], false).map((n) => n.text)).toEqual([tug.text]);
    for (const b of fx.berths) if (b.hail !== null) expect(`${b.hail.text} ${b.hail.short}`.includes(String.fromCharCode(0x2014))).toBe(false);
  });
});
