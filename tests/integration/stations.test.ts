import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { generateSectorRocks, createNewGame } from '../../src/domain/new-game.ts';
import { hullReach, stationCircles } from '../../src/domain/docking.ts';
import { stationApron } from '../../src/domain/world.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { LANE_SPEED, MAX_LANES, TRAFFIC_SPRITES, trafficAt, trafficPlan } from '../../src/render/station-traffic.ts';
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
    expect(stations.length).toBe(9);
    for (const { st } of stations) {
      expect(st.dockRadius - st.collisionRadius, st.id).toBeGreaterThanOrEqual(widest);
      // A sigil sanctum (M7-SANCTUM-01) is its body at 1x inside a bubble drawn in code: the collision radius is the
      // bubble (src/render/sanctum-fx.ts SANCTUM.bubble), not the sprite.
      if (st.kind === 'sanctum') {
        expect(st.scale, st.id).toBe(1);
        expect(st.collisionRadius, st.id).toBe(88);
        continue;
      }
      const meta = art.sprites.get(st.sprite)!;
      // A port (M7-STATION-PILOT, berths per class) is drawn at its true size, 1x: every circle of its hull lies on its
      // sprite, and its dock reaches past the hull as far as any other's.
      if (st.berths.length > 0) {
        expect(st.scale, st.id).toBe(1);
        const [px, py] = meta.pivot;
        for (const c of st.hull) {
          expect(c.x - c.r, st.id).toBeGreaterThanOrEqual(-px - 2);
          expect(c.x + c.r, st.id).toBeLessThanOrEqual(meta.raster.width - px + 2);
          expect(c.y - c.r, st.id).toBeGreaterThanOrEqual(-py - 2);
          expect(c.y + c.r, st.id).toBeLessThanOrEqual(meta.raster.height - py + 2);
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
        // A trip is the lane's length at the cruise speed.
        expect(l.seconds).toBeCloseTo(Math.max(20, Math.hypot(l.bx - l.ax, l.by - l.ay) / LANE_SPEED), 6);
        expect(sector.gates.some((g) => Math.hypot(g.x - l.bx, g.y - l.by) <= 61)).toBe(true);
      }
      // Over a long stretch every ship is seen faded at its ends and whole in between.
      const seen = new Set<string>();
      for (let t = 0; t < 600; t += 0.5) for (const [i, x] of trafficAt(plan, t, false).slice(0, plan.lanes.length).entries()) seen.add(`${i}:${x.alpha === 1 ? 'whole' : 'fading'}`);
      for (let i = 0; i < plan.lanes.length; i++) expect(seen.has(`${i}:whole`), `${st.id} lane ${i}`).toBe(true);
    }
  });

  it('drones and berthed ships stay clear of the hull, berths off the south apron, and they drift only a little', () => {
    for (const { sector, st } of stations) {
      const plan = trafficPlan(sector);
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

  it('a frontier sector with no station has no traffic', () => {
    const frontier = [...content.sectors.values()].find((s) => s.stations.length === 0)!;
    expect(trafficAt(trafficPlan(frontier), 50, false)).toEqual([]);
  });
});
