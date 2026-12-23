import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { Content, HullClass, StationDef } from '../../src/domain/content-types.ts';
import { dockPose, handCapture, hullReach, sequenceTicks, stationCircles } from '../../src/domain/docking.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame, generateSectorRocks, liftedRocks } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { enterSector, stationApron } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { HELIX_GATE, HELIX_GATE_KIT, gatePose, slipPose } from '../../src/render/ports/helix-gate.ts';
import { STATION_KITS, kitBerths, kitSprites } from '../../src/render/station-life.ts';
import { trafficPlan } from '../../src/render/station-traffic.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { assertInvariants, cmd, must, openWorld, rawContent } from './helpers.ts';

/**
 * M7-STATION-04: Helix Gate as a port, on the pilot's docking system (src/domain/docking.ts). Six slots on the south pier
 * for small and medium ships (an airport gate: nose to the door, out backwards and round), four heavy bays on the north
 * pier (nosed up to the pier and clamped, out backwards), and two capital slips off the gantries at the north tip
 * (crabbed in from the north, out the same way). Exactly symmetric east to west.
 */

const content = bundledContent();
const SECTOR = 'sector.kepler.helix-gate';
const sector = content.sectors.get(SECTOR)!;
const hg = sector.stations.find((s) => s.id === 'station.kepler.helix-gate')!;
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
const COAST: FlightInput = { thrust: { x: 0, y: 0 }, brake: false };
const BY_CLASS: Record<HullClass, string> = { S: 'hull.union.kestrel', M: 'hull.union.mule', H: 'hull.union.titan', C: 'hull.helix.dominion' };
const KINDS: Record<HullClass, string> = { S: 'hangar', M: 'hangar', H: 'bay', C: 'clamp' };
const berth = (id: string) => hg.berths.find((b) => b.id === id)!;

function run(s: GameState, ticks: number, events: GameEvent[] = [], input: FlightInput = HOLD): GameState {
  let out = s;
  for (let i = 0; i < ticks; i++) {
    const r = stepWorld(content, out, input);
    out = r.state;
    events.push(...r.events);
  }
  return out;
}

/** In Helix Gate's sector in a hull, stopped at (x, y), no raids due. */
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
  const r = applyCommand(content, s, cmd({ type: 'Dock', station: hg.id }));
  if (!r.ok) throw new Error(r.code);
  const seq = r.value.state.docking!;
  const events: GameEvent[] = [...r.value.events];
  const end = run(r.value.state, sequenceTicks(seq) + 1, events);
  return { state: end, events, berth: seq.berth.id! };
}

/** The least room between a ship of `radius` at (x, y) and the hull (negative: it touches). */
const room = (x: number, y: number, radius: number): number => Math.min(...stationCircles(hg).map((c) => Math.hypot(x - c.x, y - c.y) - c.radius - radius));

const art = buildArt();
/**
 * The least room between a ship's drawn hull (its sprite's rectangle, turned to its heading) and the station's hull
 * circles. A berth puts a ship's side or nose a few pixels off the pier or the gantry, closer than its collision circle
 * (a capital's circle is wider than its beam), so a moored ship is checked by its picture.
 */
function hullRoom(hullId: string, x: number, y: number, heading: number): number {
  const sprite = content.hulls.get(hullId)!.sprite;
  const meta = art.sprites.get(sprite)!;
  const hw = meta.raster.width / 2 - 1;
  const hl = meta.raster.height / 2 - 1;
  const fx = Math.sin(heading);
  const fy = -Math.cos(heading);
  return Math.min(
    ...stationCircles(hg).map((c) => {
      const dx = c.x - x;
      const dy = c.y - y;
      const along = dx * fx + dy * fy;
      const across = dx * -fy + dy * fx;
      const ex = Math.max(0, Math.abs(across) - hw);
      const ey = Math.max(0, Math.abs(along) - hl);
      return Math.hypot(ex, ey) - c.radius;
    }),
  );
}

describe('Helix Gate as a port: content and geometry', () => {
  it('is drawn at 1x as the port, its twelve berths where its picture puts them, and exactly symmetric', () => {
    // The berth board's drafted hails (narrative/passes/2026-12-10-station-batch-4-words.md), wired as text in M7-WORLD-06.
    const board = (name: string, turn: string, short: string) => ({ text: `Berth board: ${name}. Docking is free. ${turn}`, short });
    expect(hg.sprite).toBe(HELIX_GATE.sprite);
    expect(hg.scale).toBe(1);
    expect(hg.berths).toHaveLength(12);
    expect([...new Set(hg.berths.flatMap((b) => b.classes))].sort()).toEqual(['C', 'H', 'M', 'S']);
    for (const b of HELIX_GATE.slots) expect(berth(b.berth)).toMatchObject({ name: b.name, kind: 'hangar', classes: ['S', 'M'], takesRock: false, hail: board(b.name, 'Everything past the door has a price.', 'Board: past the door, a price'), exit: null, ...gatePose(b, 'slot'), heading: expect.closeTo(gatePose(b, 'slot').heading, 4) });
    for (const b of HELIX_GATE.bays) expect(berth(b.berth)).toMatchObject({ name: b.name, kind: 'bay', classes: ['H'], takesRock: false, hail: board(b.name, 'Everything past the clamp has a price.', 'Board: past the clamp, a price'), x: gatePose(b, 'bay').x, y: b.y, mouthX: gatePose(b, 'bay').mouthX });
    for (const s of HELIX_GATE.slips) expect(berth(s.berth)).toMatchObject({ name: s.name, kind: 'clamp', classes: ['C'], takesRock: false, hail: s.name === 'Slip A' ? board('Slip A', 'Welding resumes when you leave.', 'Board: welding resumes on leaving') : board(s.name, 'The capital beside you is not.', 'Board: the capital is not free'), x: slipPose(s.side).x, y: slipPose(s.side).y, mouthY: slipPose(s.side).mouthY });
    // Mirror pairs: every berth and every hull circle has its twin across the spine.
    for (const b of hg.berths) expect(hg.berths.some((o) => o.x === -b.x && o.y === b.y && o.mouthX === -b.mouthX && Math.abs(o.heading + b.heading) < 1e-9 && o.kind === b.kind), b.id).toBe(true);
    for (const c of hg.hull) expect(hg.hull.some((o) => o.x === -c.x && o.y === c.y && o.r === c.r)).toBe(true);
    // Every berth is free of the hull with its widest ship, and the dock reach leaves the widest hull room past it.
    const widest = Math.max(...[...content.hulls.values()].map((h) => h.collisionRadius));
    expect(hg.dockRadius - hullReach(hg)).toBeGreaterThanOrEqual(widest);
  });

  it('the art: 1x, under the station ceiling of 640, and the berths lie off the piers where they are drawn', () => {
    const meta = art.sprites.get(hg.sprite)!;
    expect(meta.raster.width).toBeGreaterThan(544);
    expect(meta.raster.height).toBeGreaterThan(544);
    expect(Math.max(meta.raster.width, meta.raster.height)).toBeLessThanOrEqual(640);
    // The pivot is the centre: the spine runs down the middle, the axis between two pixel columns.
    expect(meta.pivot[0] * 2).toBe(meta.raster.width);
    // Exactly symmetric: the body's outline is its own mirror (the painted words sit inside it).
    let odd = 0;
    for (let y = 0; y < meta.raster.height; y++)
      for (let x = 0; x < meta.raster.width / 2; x++) if ((meta.raster.get(x, y)[3] > 0) !== (meta.raster.get(meta.raster.width - 1 - x, y)[3] > 0)) odd++;
    expect(odd).toBe(0);
    for (const id of kitSprites(HELIX_GATE_KIT)) expect(art.sprites.has(id), id).toBe(true);
    // The pier faces are where the slots' and bays' ships rest their noses (a pixel of the body at the face, none past it).
    const opaque = (x: number, y: number): boolean => {
      const px = x + meta.pivot[0];
      const py = y + meta.pivot[1];
      return meta.raster.get(px, py)[3] > 0;
    };
    for (const b of [...HELIX_GATE.slots, ...HELIX_GATE.bays]) {
      const face = b.side > 0 ? HELIX_GATE.pier.half - 1 : -HELIX_GATE.pier.half;
      expect(opaque(face, b.y), b.berth).toBe(true);
    }
    expect(art.errors).toEqual([]);
  }, 60_000);

  it('rebuilt in place, it keeps every rock id and place but the three lifted from its new reach', () => {
    expect(hg.fieldLayout).toEqual({ x: 300, y: 0, r: 52 });
    expect([hg.x, hg.y]).toEqual([300, 0]);
    // The field as the old station laid it out: 208 across at 2x, at the same place, nothing lifted.
    const before: Content = { ...content, sectors: new Map([...content.sectors].map(([id, x]) => [id, id === SECTOR ? { ...x, stations: x.stations.map((st) => ({ ...st, collisionRadius: 104, scale: 2, fieldLayout: null, hull: [], berths: [] })) } : x])) };
    const old = generateSectorRocks(before, SECTOR);
    const now = generateSectorRocks(content, SECTOR);
    const byId = new Map(old.map((a) => [a.id, a]));
    for (const a of now) expect(a).toEqual(byId.get(a.id));
    const lifted = old.filter((a) => !now.some((b) => b.id === a.id));
    // The paper's two (one under the hull, one on the south apron) and asteroid.160, inside the new dock reach.
    expect(lifted.map((a) => a.id).sort()).toEqual(['asteroid.066', 'asteroid.154', 'asteroid.160']);
    expect(liftedRocks(content, SECTOR)).toEqual(lifted);
    for (const a of now) for (const c of stationCircles(hg)) expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThan(c.radius + a.radius);
    // Rook's place is untouched and stays 600 clear of the hull; a tow ends on the south apron, clear of it.
    const rook = sector.contacts.find((c) => c.id === 'contact.sable-rook')!;
    expect([rook.x, rook.y]).toEqual([-520, 380]);
    expect(Math.min(...stationCircles(hg).map((c) => Math.hypot(rook.x - c.x, rook.y - c.y) - c.radius))).toBeGreaterThanOrEqual(600);
    expect(stationApron(hg) - hg.y).toBeGreaterThanOrEqual(hullReach(hg) + 14);
  });

  it('the moving parts belong to its berths: a door, a collar and a strip per slot, two clamps a bay, three a slip', () => {
    expect(STATION_KITS[hg.sprite]).toBe(HELIX_GATE_KIT);
    const ids = new Set(hg.berths.map((b) => b.id));
    const k = HELIX_GATE_KIT;
    for (const id of kitBerths(k)) expect(ids.has(id), id).toBe(true);
    for (const b of hg.berths) {
      expect(k.chases.filter((c) => c.berth === b.id), b.id).toHaveLength(1);
      const clamps = k.clamps.filter((c) => c.berth === b.id);
      expect(clamps, b.id).toHaveLength(b.kind === 'hangar' ? 1 : b.kind === 'bay' ? 2 : 3);
      expect(k.doors.filter((d) => d.berth === b.id), b.id).toHaveLength(b.kind === 'hangar' ? 1 : 0);
    }
    // No two status strips share a lamp (each lights its own berth's way).
    const seen = new Set<string>();
    for (const c of k.chases) for (const [x, y] of c.lamps) {
      expect(seen.has(`${x},${y}`), `${c.berth} ${x},${y}`).toBe(false);
      seen.add(`${x},${y}`);
    }
    // A slot's door slides north into its pocket, clear of the next slot's doorway.
    for (const d of k.doors) for (const o of k.doors) if (o !== d && o.at[0] === d.at[0]) expect(Math.abs(o.at[1] - (d.at[1] - d.travel))).toBeGreaterThanOrEqual(d.size[1]);
    // The Leviathan for sale lies at Slip A, its welding arcs on it; the yard's work craft.
    expect(k.moored).toEqual({ berth: 'berth.helix-gate.slip-a', sprite: 'hull.helix.leviathan' });
    expect(k.lamps.filter((l) => l.weld !== undefined).every((l) => l.weld === 'berth.helix-gate.slip-a')).toBe(true);
    expect(k.work).toHaveLength(3);
  });
});

describe('every class docks at Helix Gate and leaves clear of the hull', () => {
  for (const cls of ['S', 'M', 'H', 'C'] as const) {
    it(`class ${cls}: the autopilot takes it to a ${KINDS[cls]} in 3 to 5 seconds, never through the hull, and it leaves clear`, () => {
      const hull = content.hulls.get(BY_CLASS[cls])!;
      const points = openPoints(hg, hull.collisionRadius);
      expect(points.length).toBeGreaterThan(8);
      for (const p of points) {
        const s0 = flying(hull.id, p.x, p.y, Math.atan2(p.x - hg.x, -(p.y - hg.y)));
        const r = applyCommand(content, s0, cmd({ type: 'Dock', station: hg.id }));
        if (!r.ok) throw new Error(`${r.code} at ${p.x.toFixed(0)},${p.y.toFixed(0)}`);
        const seq = r.value.state.docking!;
        expect(seq.berth.kind).toBe(KINDS[cls]);
        expect(sequenceTicks(seq) / 30).toBeGreaterThanOrEqual(3);
        expect(sequenceTicks(seq) / 30).toBeLessThanOrEqual(5);
        // The line-up keeps clear of the hull (by half the ship, as for every port); in the enter and the lock the drawn
        // hull never touches it.
        for (let k = 0; k <= seq.lockEnd; k++) {
          const at = dockPose(seq, k);
          if (k < seq.lineupEnd) expect(room(at.x, at.y, hull.collisionRadius * 0.5), `${cls} k=${k}`).toBeGreaterThan(0);
          else expect(hullRoom(hull.id, at.x, at.y, at.heading), `${cls} k=${k}`).toBeGreaterThan(0);
        }
        const end = run(r.value.state, sequenceTicks(seq) + 1);
        expect(end.dockedAt).toBe(hg.id);
        expect([end.ship.x, end.ship.y, end.ship.heading]).toEqual([seq.berth.x, seq.berth.y, seq.berth.heading]);
        assertInvariants(content, end);
      }
    });
  }

  it('each berth: docked there, the ship leaves from it (back out, and round from a slot), never touching the hull', () => {
    for (const b of hg.berths) {
      const cls = b.classes.includes('C') ? 'C' : b.classes.includes('H') ? 'H' : 'M';
      const hull = content.hulls.get(BY_CLASS[cls])!;
      // Start just off the berth's own mouth (a slip's mouth is near the edge of the dock reach): that berth is the nearest.
      const ox = b.mouthX - b.x;
      const oy = b.mouthY - b.y;
      const ol = Math.hypot(ox, oy);
      const off = b.kind === 'clamp' ? 8 : 20;
      const s = flying(hull.id, hg.x + b.mouthX + (ox / ol) * off, hg.y + b.mouthY + (oy / ol) * off);
      const docked = dockFrom(s);
      expect(docked.berth, b.id).toBe(b.id);
      const r = applyCommand(content, docked.state, cmd({ type: 'Undock' }));
      if (!r.ok) throw new Error(r.code);
      const seq = r.value.state.docking!;
      expect(seq.berth.id).toBe(b.id);
      expect(sequenceTicks(seq) / 30).toBeLessThanOrEqual(3);
      for (let k = 0; k <= seq.lockEnd; k++) {
        const at = dockPose(seq, k);
        expect(hullRoom(hull.id, at.x, at.y, at.heading), `${b.id} k=${k}`).toBeGreaterThan(0);
      }
      const out = run(r.value.state, sequenceTicks(seq));
      expect(out.docking).toBeNull();
      expect(out.dockedAt).toBeNull();
      // Out of a slot it has turned round, nose away from the pier; out of a bay or a slip it has not.
      const turned = Math.abs(Math.abs(out.ship.heading - b.heading) - Math.PI) < 1e-6;
      expect(turned, b.id).toBe(b.kind === 'hangar');
      expect(room(out.ship.x, out.ship.y, hull.collisionRadius), b.id).toBeGreaterThan(0);
      // SKIP ends in the same place.
      const skipped = must(content, r.value.state, { type: 'SkipDocking' });
      expect([skipped.ship.x, skipped.ship.y, skipped.ship.heading]).toEqual([out.ship.x, out.ship.y, out.ship.heading]);
      assertInvariants(content, out);
    }
  });

  it('the slots are shared out by where the ship comes from; a Leviathan takes a slip, a Worldbreaker too', () => {
    for (const b of HELIX_GATE.slots) {
      const p = gatePose(b, 'slot');
      for (const cls of ['S', 'M'] as const) expect(dockFrom(flying(BY_CLASS[cls], hg.x + p.mouthX + b.side * 40, hg.y + p.mouthY)).berth, `${cls} ${b.berth}`).toBe(b.berth);
    }
    for (const id of ['hull.helix.leviathan', 'hull.union.worldbreaker']) {
      const r = dockFrom(flying(id, hg.x + 200, hg.y - 470));
      expect(r.berth).toBe('berth.helix-gate.slip-b');
    }
  });
});

describe('docking by hand at Helix Gate', () => {
  const at = (s: GameState, b: ReturnType<typeof berth>, speed: number, outside = 0.3): GameState => {
    const len = Math.hypot(b.x - b.mouthX, b.y - b.mouthY);
    const ux = (b.x - b.mouthX) / len;
    const uy = (b.y - b.mouthY) / len;
    const back = b.captureRadius + outside;
    return { ...s, ship: { x: hg.x + b.mouthX - ux * back, y: hg.y + b.mouthY - uy * back, vx: ux * speed, vy: uy * speed, heading: b.heading, throttle: 0, spin: 0 } };
  };
  const captured = (s: GameState): string | null => stepWorld(content, s, COAST).state.docking?.berth.id ?? null;

  it('a Kestrel into a slot, a Titan into a bay, a Dominion into a slip: coming into the zone from outside it', () => {
    const slot = berth('berth.helix-gate.slot-s3');
    const bayN3 = berth('berth.helix-gate.bay-n3');
    const slipA = berth('berth.helix-gate.slip-a');
    expect(captured(at(flying(BY_CLASS.S, 0, 0), slot, 20))).toBe(slot.id);
    expect(captured(at(flying(BY_CLASS.H, 0, 0), bayN3, 20))).toBe(bayN3.id);
    expect(captured(at(flying(BY_CLASS.C, 0, 0), slipA, 20))).toBe(slipA.id);
    // The wrong class, too fast, sideways, or already inside the zone: no.
    expect(captured(at(flying(BY_CLASS.H, 0, 0), slot, 20))).toBeNull();
    expect(captured(at(flying(BY_CLASS.S, 0, 0), slot, 80))).toBeNull();
    const side = at(flying(BY_CLASS.S, 0, 0), slot, 20);
    expect(captured({ ...side, ship: { ...side.ship, heading: 0 } })).toBeNull();
    const inside = at(flying(BY_CLASS.S, 0, 0), slot, 20, -6);
    const from = { x: inside.ship.x - inside.ship.vx / 30, y: inside.ship.y - inside.ship.vy / 30 };
    expect(handCapture(content, inside, [hg], from)).toBeNull();
  });

  it('a hand dock into a slot ends at the berth like the autopilot', () => {
    const slot = berth('berth.helix-gate.slot-s2');
    let s = at(flying(BY_CLASS.S, 0, 0), slot, 20);
    const events: GameEvent[] = [];
    s = run(s, 1, events, COAST);
    expect(s.docking).toMatchObject({ mode: 'hand' });
    s = run(s, sequenceTicks(s.docking!) + 1, events);
    expect(s.dockedAt).toBe(hg.id);
    expect([s.ship.x, s.ship.y]).toEqual([hg.x + slot.x, hg.y + slot.y]);
    expect(events).toContainEqual({ type: 'DockingStarted', station: hg.id, berth: slot.id, mode: 'hand' });
  });
});

describe('traffic round Helix Gate (render only)', () => {
  it('lane ships leave from the slots and fly round the hull, never over it; the work craft keep off the berths', () => {
    const plan = trafficPlan(sector);
    expect(plan.lanes.length).toBe(6);
    const slots = new Set(HELIX_GATE.slots.map((b) => b.berth));
    for (const l of plan.lanes) {
      expect(slots.has(l.bay!.id)).toBe(true);
      for (let i = 1; i + 1 < l.pts.length; i++) {
        const [ax, ay] = l.pts[i]!;
        const [bx, by] = l.pts[i + 1]!;
        for (let k = 0; k <= 40; k++) expect(room(ax + ((bx - ax) * k) / 40, ay + ((by - ay) * k) / 40, 0), `leg ${i}`).toBeGreaterThan(0);
      }
    }
    // The Leviathan for sale is moored in Slip A; the work craft never fly over a berth's ship.
    expect(plan.berths.map((b) => [b.berth, b.sprite])).toEqual([['berth.helix-gate.slip-a', 'hull.helix.leviathan']]);
    const size = (id: string): [number, number] => (id.includes('slip') ? [192, 288] : id.includes('bay') ? [112, 148] : [72, 88]);
    for (const r of plan.runs) {
      for (let i = 0; i + 1 < r.pts.length; i++) {
        for (let k = 0; k <= 20; k++) {
          const x = r.pts[i]![0] + ((r.pts[i + 1]![0] - r.pts[i]![0]) * k) / 20 - hg.x;
          const y = r.pts[i]![1] + ((r.pts[i + 1]![1] - r.pts[i]![1]) * k) / 20 - hg.y;
          for (const b of hg.berths) {
            // The welding drone walks the Leviathan's flank in Slip A: it may be beside that hull, not over it.
            const [w, h] = size(b.id);
            const across = Math.abs(Math.sin(b.heading)) > 0.5 ? [h, w] : [w, h];
            const inside = Math.abs(x - b.x) < across[0]! / 2 && Math.abs(y - b.y) < across[1]! / 2;
            expect(inside && b.id !== 'berth.helix-gate.slip-a', `${r.sprite} over ${b.id}`).toBe(false);
          }
        }
      }
    }
  });
});

describe('the loader keeps Helix Gate honest', () => {
  const edit = (fn: (st: { berths: Record<string, unknown>[]; hull: Record<string, unknown>[] }) => void): unknown => {
    const raw = rawContent();
    const sectors = JSON.parse(JSON.stringify(raw.sectors)) as { sectors: { id: string; stations: { berths: Record<string, unknown>[]; hull: Record<string, unknown>[] }[] }[] };
    fn(sectors.sectors.find((x) => x.id === SECTOR)!.stations[0]!);
    return { ...raw, sectors };
  };
  type Raw = ReturnType<typeof rawContent>;

  it('refuses a slip mouth on the gantry, a port with no capital berth, and a lane exit on a slot', () => {
    expect(() => loadContent(rawContent())).not.toThrow();
    expect(() => loadContent(edit((st) => (st.berths.find((b) => b['id'] === 'berth.helix-gate.slip-b')!['mouthY'] = -340)) as Raw)).toThrow(/not clear of the hull/);
    expect(() => loadContent(edit((st) => (st.berths = st.berths.filter((b) => b['kind'] !== 'clamp'))) as Raw)).toThrow(/class C/);
    expect(() => loadContent(edit((st) => (st.berths[0]!['exit'] = { x: 0, y: 400 })) as Raw)).toThrow(/only a lane berth has an exit/);
  });
});
