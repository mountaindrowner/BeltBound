import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { generateSectorRocks, createNewGame } from '../../src/domain/new-game.ts';
import { hullReach, stationCircles } from '../../src/domain/docking.ts';
import { stationApron } from '../../src/domain/world.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { DEPTH_SPAN, LANE_SPEED, MAX_LANES, pathLength, TRAFFIC_SPRITES, trafficAt, trafficPlan } from '../../src/render/station-traffic.ts';
import { STATION_KITS } from '../../src/render/station-life.ts';
import { SANCTUM_PORTS } from '../../src/render/ports/ninth.ts';
import { must, rawContent } from './helpers.ts';

/**
 * M6-WORLD-02, stations larger and life round them (owner, 2026-11-30). Stations are drawn at a whole multiple of
 * their sprite (`scale`); the collision radius is the drawn size and the dock reaches past the hull as far as before.
 * The traffic round them is render only (src/render/station-traffic.ts): a pure function of the sector and the time.
 */

const content = bundledContent();
const stations = [...content.sectors.values()].flatMap((s) => s.stations.map((st) => ({ sector: s, st })));
const widest = Math.max(...[...content.hulls.values()].map((h) => h.collisionRadius));
const art = buildArt();

describe('stations drawn larger, with matching collision and docking', () => {
  it('every station is drawn at 2x, its collision radius the drawn size, its dock reach past the hull as before', () => {
    // Nine, M8-WORLD-RED's Charter Ring and Den, and M8-WORLD-TERMINUS's Gatewatch.
    expect(stations.length).toBe(9 + 2 + 1);
    for (const { st } of stations) {
      expect(st.dockRadius - st.collisionRadius, st.id).toBeGreaterThanOrEqual(widest);
      // A sigil sanctum (M7-SANCTUM-01) is its body at 1x inside a bubble drawn in code: the collision radius is the
      // bubble (src/render/sanctum-fx.ts SANCTUM.bubble), not the sprite; the Ninth as a port (M7-STATION-03) is its
      // fixture's sprite and a bubble twice the size (src/render/ports/ninth.ts NINTH_GEOM).
      if (st.kind === 'sanctum') {
        expect(st.scale, st.id).toBe(1);
        expect(st.collisionRadius, st.id).toBe(SANCTUM_PORTS[st.sprite]?.geom.bubble ?? 88);
        if (st.berths.length > 0) expect(st.dockRadius - hullReach(st), st.id).toBeGreaterThanOrEqual(widest);
        continue;
      }
      const meta = art.sprites.get(st.sprite)!;
      // A port (M7-STATION-PILOT, berths per class) is drawn at its true size, 1x: every circle of its hull lies on its
      // sprite (or on a part its kit always shows past the body, M7-STATION-03: the Freeport's yoke and bollards), and
      // its dock reaches past the hull as far as any other's.
      if (st.berths.length > 0) {
        expect(st.scale, st.id).toBe(1);
        const boxes = [{ meta, at: [0, 0] }, ...(STATION_KITS[st.sprite]?.shows ?? []).filter((p) => p.when === undefined && p.unless === undefined && p.forPlayer !== true).map((p) => ({ meta: art.sprites.get(p.sprite)!, at: p.at }))];
        const x0 = Math.min(...boxes.map((b) => b.at[0]! - b.meta.pivot[0]));
        const x1 = Math.max(...boxes.map((b) => b.at[0]! - b.meta.pivot[0] + b.meta.raster.width));
        const y0 = Math.min(...boxes.map((b) => b.at[1]! - b.meta.pivot[1]));
        const y1 = Math.max(...boxes.map((b) => b.at[1]! - b.meta.pivot[1] + b.meta.raster.height));
        for (const c of st.hull) {
          expect(c.x - c.r, st.id).toBeGreaterThanOrEqual(x0 - 2);
          expect(c.x + c.r, st.id).toBeLessThanOrEqual(x1 + 2);
          expect(c.y - c.r, st.id).toBeGreaterThanOrEqual(y0 - 2);
          expect(c.y + c.r, st.id).toBeLessThanOrEqual(y1 + 2);
        }
        expect(st.dockRadius - hullReach(st), st.id).toBeGreaterThanOrEqual(widest);
        continue;
      }
      expect(st.scale, st.id).toBe(2);
      // The sprite's footprint at 1x times the scale (the 1x radius sits inside the 1x sprite's half-width).
      expect(st.collisionRadius / st.scale, st.id).toBeLessThanOrEqual(meta.raster.width / 2);
      // Every hull fits between the hull and the edge of the dock reach.
      expect(st.dockRadius - st.collisionRadius, st.id).toBeGreaterThanOrEqual(widest);
    }
  });

  it('the loader refuses a dock that leaves the widest hull no room past the station', () => {
    const raw = rawContent();
    const sectors = JSON.parse(JSON.stringify(raw.sectors)) as { sectors: { stations: { dockRadius: number; collisionRadius: number }[] }[] };
    const st = sectors.sectors.find((s) => s.stations.length > 0)!.stations[0]!;
    st.dockRadius = st.collisionRadius + widest - 1;
    expect(() => loadContent({ ...raw, sectors })).toThrow(/leaves less than the widest hull/);
  });

  it('every rock field stays where it was, and no rock touches a larger station', () => {
    for (const { sector, st } of stations) {
      for (const a of generateSectorRocks(content, sector.id)) {
        for (const c of stationCircles(st)) expect(Math.hypot(a.x - c.x, a.y - c.y), `${a.id} by ${st.id}`).toBeGreaterThan(c.radius + a.radius);
      }
    }
    // Dock Nine's first rocks are the ones every save and mission knows (the generator keeps the 1x footprint).
    const rocks = generateSectorRocks(content, 'sector.anchor.dock-nine');
    expect(rocks.length).toBeGreaterThan(400);
  });

  it('the largest hull docks at every station from just outside its hull', () => {
    const heavy = [...content.hulls.values()].find((h) => h.collisionRadius === widest)!;
    for (const { sector, st } of stations) {
      let s = must(content, createNewGame(content), { type: 'SkipTutorial' });
      s = { ...s, sectorId: sector.id, hullId: heavy.id, fit: {}, ship: { x: st.x, y: st.y + st.collisionRadius + heavy.collisionRadius + 1, vx: 0, vy: 0, heading: 0, throttle: 0, spin: 0 } };
      expect(must(content, must(content, s, { type: 'Dock', station: st.id }), { type: 'SkipDocking' }).dockedAt, st.id).toBe(st.id);
    }
  });

  it('a tow leaves the ship on the apron: clear of the hull, inside the dock reach', () => {
    const kestrel = content.hulls.get('hull.union.kestrel')!;
    for (const { st } of stations) {
      const y = stationApron(st);
      expect(y - st.y, st.id).toBeGreaterThanOrEqual(hullReach(st) + kestrel.collisionRadius);
      expect(y - st.y, st.id).toBeLessThan(st.dockRadius);
    }
  });
});

describe('traffic round the stations (render only)', () => {
  it('uses only compiled art', () => {
    for (const id of TRAFFIC_SPRITES) expect(art.sprites.has(id), id).toBe(true);
  });

  it('is the same for the same sector and time, and moves with the time', () => {
    for (const { sector } of stations) {
      const plan = trafficPlan(sector);
      expect(trafficPlan(sector)).toEqual(plan);
      expect(trafficAt(plan, 123.4, false)).toEqual(trafficAt(plan, 123.4, false));
      expect(trafficAt(plan, 10, false)).not.toEqual(trafficAt(plan, 20, false));
    }
  });

  it('Reduce motion: a still picture, the same at every moment', () => {
    for (const { sector } of stations) {
      const plan = trafficPlan(sector);
      expect(trafficAt(plan, 0, true)).toEqual(trafficAt(plan, 987.6, true));
    }
  });

  it('shuttles fly each station to its nearest gates, two to a lane, fading in and out at the ends', () => {
    for (const { sector, st } of stations) {
      const plan = trafficPlan(sector);
      const lanes = Math.min(MAX_LANES, sector.gates.length);
      expect(plan.lanes.length, sector.id).toBe(lanes * sector.stations.length * 2);
      for (const l of plan.lanes) {
        // A trip is the lane's length at the cruise speed (a port's lane bends out of its hangar: M7-STATION-PILOT).
        expect(l.seconds).toBeCloseTo(Math.max(20, pathLength(l.pts) / LANE_SPEED), 6);
        expect(sector.gates.some((g) => Math.hypot(g.x - l.bx, g.y - l.by) <= 61)).toBe(true);
      }
      // A port's lanes start inside a hangar bay, under the roof, and never cross the port's hull on the way out.
      if (st.berths.some((b) => b.kind === 'hangar')) {
        for (const l of plan.lanes) {
          expect(st.berths.some((b) => b.kind === 'hangar' && st.x + b.x === l.ax && st.y + b.y === l.ay), st.id).toBe(true);
          expect(l.fadeAtStation).toBe(false);
          // It names its hangar and that hangar's mouth, so the scene can hold it back while the player uses that bay.
          const bay = st.berths.find((b) => b.id === l.bay?.id)!;
          expect(bay.kind).toBe('hangar');
          expect(st.x + bay.x === l.ax && st.y + bay.y === l.ay).toBe(true);
          expect(l.bay).toMatchObject({ x: st.x + bay.mouthX, y: st.y + bay.mouthY });
          for (let i = 2; i + 1 < l.pts.length; i++) {
            const [ax, ay] = l.pts[i]!;
            const [bx, by] = l.pts[i + 1]!;
            for (let k = 0; k <= 40; k++) {
              const x = ax + ((bx - ax) * k) / 40;
              const y = ay + ((by - ay) * k) / 40;
              for (const c of stationCircles(st)) expect(Math.hypot(x - c.x, y - c.y), `${st.id} lane leg ${i}`).toBeGreaterThan(c.radius);
            }
          }
        }
      }
      // A lane port (M7-STATION-01): outbound ships fly the lane from the queue, mouth, berth, exit, and on clear of the hull;
      // inbound ships end at the queue (they fade there, waiting). Neither crosses the hull.
      const lane = st.berths.find((b) => b.kind === 'lane');
      if (lane !== undefined && !st.berths.some((b) => b.kind === 'hangar')) {
        for (const l of plan.lanes) {
          expect(l.fadeAtStation).toBe(true);
          const [qx, qy] = l.pts[0]!;
          expect(Math.hypot(qx - st.x - lane.mouthX, qy - st.y - lane.mouthY)).toBeCloseTo(90, 6);
          if (l.inbound) expect(l.bay).toBeUndefined();
          else {
            expect(l.pts.slice(1, 4)).toEqual([[st.x + lane.mouthX, st.y + lane.mouthY], [st.x + lane.x, st.y + lane.y], [st.x + lane.exit!.x, st.y + lane.exit!.y]]);
            expect(l.bay).toMatchObject({ id: lane.id, x: st.x + lane.mouthX, y: st.y + lane.mouthY });
          }
          for (let i = 0; i + 1 < l.pts.length - 1; i++) {
            const [ax, ay] = l.pts[i]!;
            const [bx, by] = l.pts[i + 1]!;
            for (let k = 0; k <= 40; k++) {
              const x = ax + ((bx - ax) * k) / 40;
              const y = ay + ((by - ay) * k) / 40;
              for (const c of stationCircles(st)) expect(Math.hypot(x - c.x, y - c.y), `${st.id} lane leg ${i}`).toBeGreaterThan(c.radius);
            }
          }
        }
      }
      // Over a long stretch every ship is seen faded at its ends and whole in between.
      const seen = new Set<string>();
      for (let t = 0; t < 600; t += 0.5) for (const [i, x] of trafficAt(plan, t, false).slice(0, plan.lanes.length).entries()) seen.add(`${i}:${x.alpha === 1 ? 'whole' : 'fading'}`);
      for (let i = 0; i < plan.lanes.length; i++) expect(seen.has(`${i}:whole`), `${st.id} lane ${i}`).toBe(true);
      // Each port lane ship says how far it is from its bay's mouth (none elsewhere).
      for (const [i, x] of trafficAt(plan, 3, false).slice(0, plan.lanes.length).entries()) {
        const l = plan.lanes[i]!;
        if (l.bay === undefined) expect(x.bay).toBeUndefined();
        else expect(Math.abs(x.bay!.fromMouth - Math.hypot(x.x - l.bay.x, x.y - l.bay.y))).toBeLessThanOrEqual(9); // the sway
      }
    }
  });

  it('drones and berthed ships stay clear of the hull, berths off the south apron, and they drift only a little', () => {
    for (const { sector, st } of stations) {
      const plan = trafficPlan(sector);
      // A port's work craft fly over it (drones) or round its apron (a tug), and its one moored hull is in its heavy bay,
      // held still by the clamps (M7-STATION-PILOT).
      if (st.berths.length > 0) {
        // Its own work and moored hull when its kit names them (M7-STATION-01), else Dock Nine's.
        const kit = st.scale === 1 ? STATION_KITS[st.sprite] : undefined;
        const own = kit !== undefined && (kit.work !== undefined || kit.moored !== undefined);
        expect(plan.drones).toEqual([]);
        const moored = own ? (kit.moored ? [kit.moored.berth] : []) : [st.berths.find((b) => b.kind === 'bay')!.id];
        expect(plan.berths.map((b) => b.berth)).toEqual(moored);
        if (own && kit.moored) expect(plan.berths[0]!.sprite).toBe(kit.moored.sprite);
        const held = trafficAt(plan, 0, false).find((x) => x.berth !== undefined);
        expect(trafficAt(plan, 37, false).find((x) => x.berth !== undefined)).toEqual(held);
        expect(plan.runs.length).toBe(own ? (kit.work ?? []).length : 3);
        continue;
      }
      for (let t = 0; t < 300; t += 7) {
        const now = trafficAt(plan, t, false);
        const rest = now.slice(plan.lanes.length);
        for (const x of rest) expect(Math.hypot(x.x - st.x, x.y - st.y), st.id).toBeGreaterThan(st.collisionRadius + 10);
      }
      for (const b of plan.berths) expect(b.y, `${st.id} berth`).toBeLessThan(st.y + 20);
      const at0 = trafficAt(plan, 0, false).slice(plan.lanes.length + plan.drones.length);
      const at1 = trafficAt(plan, 50, false).slice(plan.lanes.length + plan.drones.length);
      at0.forEach((b, i) => {
        expect(Math.hypot(b.x - at1[i]!.x, b.y - at1[i]!.y)).toBeLessThanOrEqual(5);
        expect(Math.abs(b.heading - at1[i]!.heading)).toBeLessThanOrEqual(0.25);
      });
    }
  });

  it('depth: a lane ship far from its station is far below, coming up to the play plane as it nears', () => {
    for (const { sector, st } of stations) {
      const plan = trafficPlan(sector);
      for (let t = 0; t < 400; t += 3) {
        trafficAt(plan, t, false).slice(0, plan.lanes.length).forEach((x) => {
          const d = Math.hypot(x.x - st.x, x.y - st.y);
          expect(x.depth).toBeGreaterThanOrEqual(0);
          expect(x.depth).toBeLessThanOrEqual(1);
          // (The sway puts a ship up to 8 units off its lane.)
          if (d <= hullReach(st) + 110) expect(x.depth, st.id).toBe(0);
          if (d > hullReach(st) + 130 + DEPTH_SPAN) expect(x.depth, st.id).toBe(1);
        });
      }
      for (const x of trafficAt(plan, 50, false).slice(plan.lanes.length)) expect(x.depth).toBe(0);
    }
  });

  it('a frontier sector with no station has no traffic', () => {
    const frontier = [...content.sectors.values()].find((s) => s.stations.length === 0)!;
    expect(trafficAt(trafficPlan(frontier), 50, false)).toEqual([]);
  });
});
