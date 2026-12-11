import { expect } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyCommand } from '../../src/domain/commands.ts';
import type { HullClass, StationDef } from '../../src/domain/content-types.ts';
import { dockPose, hullReach, sequenceTicks, stationCircles } from '../../src/domain/docking.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import type { StationKit } from '../../src/render/station-life.ts';
import type { ArtBuild } from '../../tools/art/lib/build.ts';
import { assertInvariants, cmd, must, openWorld } from './helpers.ts';

/**
 * Shared checks for a port's docking (M7-STATION-05, Procession Watch and Farwatch Lab), the same ones the earlier ports'
 * tests make inline (tests/integration/helix-gate-port.test.ts): every class from all round, each berth out again,
 * SKIP, and the drawn hull of a ship against the station's circles.
 */

export const content = bundledContent();
export const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
export const COAST: FlightInput = { thrust: { x: 0, y: 0 }, brake: false };
export const BY_CLASS: Record<HullClass, string> = { S: 'hull.union.kestrel', M: 'hull.union.mule', H: 'hull.union.titan', C: 'hull.helix.dominion' };
export const KINDS: Record<HullClass, string> = { S: 'hangar', M: 'hangar', H: 'bay', C: 'clamp' };

export function station(sectorId: string, stationId: string): StationDef {
  return content.sectors.get(sectorId)!.stations.find((s) => s.id === stationId)!;
}

export function run(s: GameState, ticks: number, events: GameEvent[] = [], input: FlightInput = HOLD): GameState {
  let out = s;
  for (let i = 0; i < ticks; i++) {
    const r = stepWorld(content, out, input);
    out = r.state;
    events.push(...r.events);
  }
  return out;
}

/** In the sector in a hull, stopped at (x, y), no raids due. */
export function flying(sectorId: string, hullId: string, x: number, y: number, heading = 0): GameState {
  const s0 = must(content, openWorld(createNewGame(content)), { type: 'SkipTutorial' });
  const s = enterSector(content, s0, sectorId, x, y, heading, []);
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
export function openPoints(st: StationDef, radius: number): { x: number; y: number }[] {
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

/** The least room between a ship of `radius` at (x, y) and the hull (negative: it touches). */
export const room = (st: StationDef, x: number, y: number, radius: number): number => Math.min(...stationCircles(st).map((c) => Math.hypot(x - c.x, y - c.y) - c.radius - radius));

/** The least room between a ship's drawn hull (its sprite's rectangle, turned to its heading) and the hull's circles. */
export function hullRoom(art: ArtBuild, st: StationDef, hullId: string, x: number, y: number, heading: number): number {
  const meta = art.sprites.get(content.hulls.get(hullId)!.sprite)!;
  const hw = meta.raster.width / 2 - 1;
  const hl = meta.raster.height / 2 - 1;
  const fx = Math.sin(heading);
  const fy = -Math.cos(heading);
  return Math.min(
    ...stationCircles(st).map((c) => {
      const dx = c.x - x;
      const dy = c.y - y;
      const along = dx * fx + dy * fy;
      const across = dx * -fy + dy * fx;
      return Math.hypot(Math.max(0, Math.abs(across) - hw), Math.max(0, Math.abs(along) - hl)) - c.radius;
    }),
  );
}

export function dockFrom(st: StationDef, s: GameState): { state: GameState; events: GameEvent[]; berth: string } {
  const r = applyCommand(content, s, cmd({ type: 'Dock', station: st.id }));
  if (!r.ok) throw new Error(r.code);
  const seq = r.value.state.docking!;
  const events: GameEvent[] = [...r.value.events];
  const end = run(r.value.state, sequenceTicks(seq) + 1, events);
  return { state: end, events, berth: seq.berth.id! };
}

/** Every class from all round: to a berth of its kind in 3 to 5 seconds, the line-up clear, the drawn hull never on the hull. */
export function everyClassDocks(art: ArtBuild, sectorId: string, st: StationDef, cls: HullClass): void {
  const hull = content.hulls.get(BY_CLASS[cls])!;
  const points = openPoints(st, hull.collisionRadius);
  expect(points.length).toBeGreaterThan(8);
  for (const p of points) {
    const s0 = flying(sectorId, hull.id, p.x, p.y, Math.atan2(p.x - st.x, -(p.y - st.y)));
    const r = applyCommand(content, s0, cmd({ type: 'Dock', station: st.id }));
    if (!r.ok) throw new Error(`${r.code} at ${p.x.toFixed(0)},${p.y.toFixed(0)}`);
    const seq = r.value.state.docking!;
    expect(seq.berth.kind).toBe(KINDS[cls]);
    expect(sequenceTicks(seq) / 30).toBeGreaterThanOrEqual(3);
    expect(sequenceTicks(seq) / 30).toBeLessThanOrEqual(5);
    for (let k = 0; k <= seq.lockEnd; k++) {
      const at = dockPose(seq, k);
      if (k < seq.lineupEnd) expect(room(st, at.x, at.y, hull.collisionRadius * 0.5), `${cls} from ${p.x.toFixed(0)},${p.y.toFixed(0)} k=${k}`).toBeGreaterThan(0);
      else expect(hullRoom(art, st, hull.id, at.x, at.y, at.heading), `${cls} k=${k}`).toBeGreaterThan(0);
    }
    const end = run(r.value.state, sequenceTicks(seq) + 1);
    expect(end.dockedAt).toBe(st.id);
    expect([end.ship.x, end.ship.y, end.ship.heading]).toEqual([seq.berth.x, seq.berth.y, seq.berth.heading]);
    assertInvariants(content, end);
  }
}

/** Each berth, each class it takes: docked there, the ship leaves from it never touching the hull; SKIP ends the same. */
export function everyBerthLeaves(art: ArtBuild, sectorId: string, st: StationDef): void {
  for (const b of st.berths) {
    for (const cls of b.classes) {
      const hull = content.hulls.get(BY_CLASS[cls])!;
      const ox = b.mouthX - b.x;
      const oy = b.mouthY - b.y;
      const ol = Math.hypot(ox, oy);
      const off = b.kind === 'clamp' ? 6 : 20;
      const s = flying(sectorId, hull.id, st.x + b.mouthX + (ox / ol) * off, st.y + b.mouthY + (oy / ol) * off);
      const docked = dockFrom(st, s);
      expect(docked.berth, `${b.id} ${cls}`).toBe(b.id);
      const r = applyCommand(content, docked.state, cmd({ type: 'Undock' }));
      if (!r.ok) throw new Error(r.code);
      const seq = r.value.state.docking!;
      expect(seq.berth.id).toBe(b.id);
      expect(sequenceTicks(seq) / 30).toBeLessThanOrEqual(3);
      for (let k = 0; k <= seq.lockEnd; k++) {
        const at = dockPose(seq, k);
        expect(hullRoom(art, st, hull.id, at.x, at.y, at.heading), `${b.id} ${cls} k=${k}`).toBeGreaterThan(0);
      }
      const out = run(r.value.state, sequenceTicks(seq));
      expect(out.docking).toBeNull();
      expect(out.dockedAt).toBeNull();
      // Out of a hangar it has turned round, nose away; out of a bay or a clamp it has not.
      const turned = Math.abs(Math.abs(out.ship.heading - b.heading) - Math.PI) < 1e-6;
      expect(turned, b.id).toBe(b.kind === 'hangar');
      expect(room(st, out.ship.x, out.ship.y, hull.collisionRadius), b.id).toBeGreaterThan(0);
      const skipped = must(content, r.value.state, { type: 'SkipDocking' });
      expect([skipped.ship.x, skipped.ship.y, skipped.ship.heading]).toEqual([out.ship.x, out.ship.y, out.ship.heading]);
      assertInvariants(content, out);
    }
  }
}

/** A ship placed just outside a berth's capture zone, moving into it along the berth's way in. */
export function atMouth(s: GameState, st: StationDef, b: StationDef['berths'][number], speed: number, outside = 0.3, heading = b.heading): GameState {
  const len = Math.hypot(b.x - b.mouthX, b.y - b.mouthY);
  const ux = (b.x - b.mouthX) / len;
  const uy = (b.y - b.mouthY) / len;
  const back = b.captureRadius + outside;
  return { ...s, ship: { x: st.x + b.mouthX - ux * back, y: st.y + b.mouthY - uy * back, vx: ux * speed, vy: uy * speed, heading, throttle: 0, spin: 0 } };
}

export const captured = (s: GameState): string | null => stepWorld(content, s, COAST).state.docking?.berth.id ?? null;

/** Each point of each work run, against every berth's ship (its class's widest hull, with `margin`) and the hull. */
export function runsKeepOff(st: StationDef, runs: readonly { sprite: string; pts: readonly (readonly [number, number])[] }[], margin: number): void {
  const size = (b: StationDef['berths'][number]): [number, number] => (b.classes.includes('C') ? [192, 288] : b.classes.includes('H') ? [112, 148] : [72, 88]);
  for (const r of runs) {
    for (let i = 0; i + 1 < r.pts.length; i++) {
      for (let k = 0; k <= 20; k++) {
        const x = r.pts[i]![0] + ((r.pts[i + 1]![0] - r.pts[i]![0]) * k) / 20;
        const y = r.pts[i]![1] + ((r.pts[i + 1]![1] - r.pts[i]![1]) * k) / 20;
        for (const b of st.berths) {
          const [w, h] = size(b);
          const fx = Math.sin(b.heading);
          const fy = -Math.cos(b.heading);
          const along = (x - b.x) * fx + (y - b.y) * fy;
          const across = (x - b.x) * -fy + (y - b.y) * fx;
          expect(Math.abs(along) < h / 2 + margin && Math.abs(across) < w / 2 + margin, `${r.sprite} over ${b.id}`).toBe(false);
        }
      }
    }
  }
}

/**
 * The kit's lamps and chase lamps that do not sit wholly on drawn structure (each lamp is 3x3 round its point): on the
 * body sprite, or on an always-shown part. Empty when every light is on the station, none hanging in space.
 */
export function lampsOffStructure(art: ArtBuild, kit: StationKit): string[] {
  const body = art.sprites.get(kit.sprite)!;
  const on = (x: number, y: number): boolean => {
    const hit = (meta: NonNullable<ReturnType<ArtBuild['sprites']['get']>>, ox: number, oy: number): boolean => {
      const X = x - ox + meta.pivot[0];
      const Y = y - oy + meta.pivot[1];
      return X >= 0 && Y >= 0 && X < meta.raster.width && Y < meta.raster.height && meta.raster.get(X, Y)[3] > 0;
    };
    return hit(body, 0, 0) || (kit.shows ?? []).some((s) => hit(art.sprites.get(s.sprite)!, s.at[0], s.at[1]));
  };
  const lit = (at: readonly [number, number]): boolean => [-1, 0, 1].every((dy) => [-1, 0, 1].every((dx) => on(at[0] + dx, at[1] + dy)));
  return [...kit.lamps.map((l) => l.at), ...kit.chases.flatMap((c) => c.lamps)].filter((a) => !lit(a)).map((a) => `${a[0]},${a[1]}`);
}
