import { describe, expect, it } from 'vitest';
import { loadContent } from '../../src/content/load.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { handCapture, hullReach, sequenceTicks, stationCircles } from '../../src/domain/docking.ts';
import { generateSectorRocks, liftedRocks } from '../../src/domain/new-game.ts';
import type { GameEvent } from '../../src/domain/state.ts';
import { stationApron } from '../../src/domain/world.ts';
import { FARWATCH_LAB, FARWATCH_LAB_DOCK, FARWATCH_LAB_HULL, FARWATCH_LAB_KIT, bayBerth, cradleBerth, standoffBerth } from '../../src/render/ports/farwatch-lab.ts';
import { STATION_KITS, dishWant, kitBerths, kitSprites, stationCues } from '../../src/render/station-life.ts';
import { trafficPlan } from '../../src/render/station-traffic.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { rawContent } from './helpers.ts';
import { BY_CLASS, COAST, atMouth, captured, content, dockFrom, everyBerthLeaves, everyClassDocks, flying, lampsOffStructure, room, run, runsKeepOff, station } from './port-checks.ts';

/**
 * M7-STATION-05: Farwatch Lab as a port (docs/design/stations/station-looks-2026-12.md §4.9), Farwatch's research station
 * on Nacre's gas shell. Four soft cradles on the docking arm south for small and medium ships (nose in sideways, padded
 * arms close round it; out backwards and round); the padded bay on the ring's south-east for a heavy (nose in, out
 * backwards); the standoff for a capital, broadside below a buoy off the arm's end (crabbed in from the south, out the
 * same way). No clamps anywhere: clamps are loud. Rebuilt in place: no rock moves and none is lifted.
 */

const SECTOR = 'sector.nacre.farwatch';
const sector = content.sectors.get(SECTOR)!;
const fw = station(SECTOR, 'station.nacre.farwatch-lab');
const FW = FARWATCH_LAB;
const berth = (id: string) => fw.berths.find((b) => b.id === id)!;
const art = buildArt();

describe('Farwatch Lab as a port: content and geometry', () => {
  it('is drawn at 1x as the port, its six berths where its picture puts them, its hull the geometry’s', () => {
    expect([fw.x, fw.y]).toEqual([-500, -200]);
    expect(fw.sprite).toBe(FW.sprite);
    expect(fw.scale).toBe(1);
    expect(fw.collisionRadius).toBe(FARWATCH_LAB_DOCK.collisionRadius);
    expect(fw.dockRadius).toBe(FARWATCH_LAB_DOCK.dockRadius);
    expect(fw.hull).toEqual(FARWATCH_LAB_HULL);
    expect(fw.berths.map((b) => [b.name, b.kind, b.classes])).toEqual([
      ['Cradle 1', 'hangar', ['S', 'M']],
      ['Cradle 2', 'hangar', ['S', 'M']],
      ['Cradle 3', 'hangar', ['S', 'M']],
      ['Cradle 4', 'hangar', ['S', 'M']],
      ['Padded Bay', 'bay', ['H']],
      ['The Standoff', 'clamp', ['C']],
    ]);
    for (const want of [...FW.cradles.map(cradleBerth), bayBerth(), standoffBerth()]) {
      expect(berth(want.id)).toMatchObject({ x: want.x, y: want.y, mouthX: want.mouthX, mouthY: want.mouthY, heading: expect.closeTo(want.heading, 4), takesRock: false });
    }
    // The cradles are two a side of the arm, mirrored; the bay lies on the south-east; the standoff is south of the
    // buoy, which is south of the arm's end.
    for (const c of FW.cradles) expect(FW.cradles.some((o) => o.side === -c.side && o.y === c.y)).toBe(true);
    const bay = bayBerth();
    expect(bay.x).toBeGreaterThan(0);
    expect(bay.y).toBeGreaterThan(0);
    expect(FW.buoy.y).toBeGreaterThan(FW.arm.y1);
    expect(FW.standoff.y).toBeGreaterThan(FW.buoy.y);
    const widest = Math.max(...[...content.hulls.values()].map((h) => h.collisionRadius));
    expect(fw.dockRadius - hullReach(fw)).toBeGreaterThanOrEqual(widest);
  });

  it('the art: 1x, under the station ceiling of 640; the arm, the beams and the tanks are drawn where the hull says', () => {
    const meta = art.sprites.get(fw.sprite)!;
    expect(Math.max(meta.raster.width, meta.raster.height)).toBeLessThanOrEqual(640);
    const opaque = (x: number, y: number): boolean => meta.raster.get(x + meta.pivot[0], y + meta.pivot[1])[3] > 0;
    for (let y = FW.ring.outer; y < FW.arm.y1; y += 8) expect(opaque(0, y), `arm ${y}`).toBe(true);
    for (const y of FW.cradle.beams) for (const side of [-1, 1]) expect(opaque(side * (FW.cradle.beamX - 4), y), `beam ${side} ${y}`).toBe(true);
    // The arm's face is where a cradled ship rests its nose: drawn up to it, nothing past it.
    // The pixel `d` out from the axis on a side (pixel-edge mirror: west of the axis, pixel -d-1).
    const out = (side: number, d: number): number => (side > 0 ? d : -d - 1);
    for (const c of FW.cradles) {
      expect(opaque(out(c.side, FW.arm.half - 1), c.y)).toBe(true);
      expect(opaque(out(c.side, FW.arm.half + 1), c.y)).toBe(false);
    }
    for (const id of kitSprites(FARWATCH_LAB_KIT)) expect(art.sprites.has(id), id).toBe(true);
    // Every lamp and chase lamp sits on the station, none hanging in space.
    expect(lampsOffStructure(art, FARWATCH_LAB_KIT)).toEqual([]);
    expect(art.errors).toEqual([]);
  }, 60_000);

  it('rebuilt in place, it keeps every rock id and place (none lifted), and Quill where she was', () => {
    expect(fw.fieldLayout).toEqual({ x: -500, y: -200, r: 56 });
    const before: Content = { ...content, sectors: new Map([...content.sectors].map(([id, x]) => [id, id === SECTOR ? { ...x, stations: x.stations.map((st) => ({ ...st, collisionRadius: 112, scale: 2, fieldLayout: null, hull: [], berths: [] })) } : x])) };
    expect(generateSectorRocks(content, SECTOR)).toEqual(generateSectorRocks(before, SECTOR));
    expect(liftedRocks(content, SECTOR)).toEqual([]);
    for (const a of generateSectorRocks(content, SECTOR)) for (const c of stationCircles(fw)) expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThan(c.radius + a.radius);
    const quill = sector.contacts.find((c) => c.id === 'contact.lian-quill')!;
    expect([quill.x, quill.y]).toEqual([-1120, 360]);
    for (const c of sector.contacts) {
      for (const h of stationCircles(fw)) expect(Math.hypot(c.x - h.x, c.y - h.y), c.id).toBeGreaterThan(h.radius + c.collisionRadius);
      for (const b of fw.berths) {
        const w = b.classes.includes('C') ? 113 : b.classes.includes('H') ? 58 : 32;
        expect(Math.hypot(c.x - fw.x - b.mouthX, c.y - fw.y - b.mouthY), `${c.id} ${b.id}`).toBeGreaterThan(w + c.collisionRadius);
      }
    }
    expect(stationApron(fw) - fw.y).toBeGreaterThanOrEqual(hullReach(fw) + 14);
  });

  it('the moving parts: soft padded arms (no clamps), the cradle lamps, the buoy’s tether, hydrophones that listen', () => {
    expect(STATION_KITS[fw.sprite]).toBe(FARWATCH_LAB_KIT);
    const k = FARWATCH_LAB_KIT;
    const ids = new Set(fw.berths.map((b) => b.id));
    for (const id of kitBerths(k)) expect(ids.has(id), id).toBe(true);
    for (const b of fw.berths) {
      expect(k.chases.filter((c) => c.berth === b.id), b.id).toHaveLength(1);
      expect(k.clamps.filter((c) => c.berth === b.id), b.id).toHaveLength(b.kind === 'clamp' ? 0 : 2);
    }
    // Every hold is a padded arm.
    expect(k.clamps.every((c) => c.ram === 'soft' && c.sprite === `${FW.sprite}.pad`)).toBe(true);
    expect(k.lines).toEqual([{ berth: FW.standoff.berth, at: [FW.buoy.x, FW.buoy.y + 16] }]);
    expect(k.shows).toEqual([{ sprite: 'station.farwatch.buoy', at: [FW.buoy.x, FW.buoy.y] }]);
    const seen = new Set<string>();
    for (const c of k.chases) for (const [x, y] of c.lamps) {
      expect(seen.has(`${x},${y}`), `${c.berth} ${x},${y}`).toBe(false);
      seen.add(`${x},${y}`);
    }
    // The hydrophones turn to the player's ship when it is near; still, they rest.
    const hydro = k.dishes!.filter((d) => d.listen !== undefined);
    expect(hydro).toHaveLength(2);
    for (const d of hydro) {
      const want = dishWant(d, [], [d.at[0] + 100, d.at[1]], 0, false);
      expect(want).toBeCloseTo(Math.PI / 2, 6);
      expect(dishWant(d, [], [d.at[0] + 100, d.at[1]], 0, true)).toBe(0);
    }
    expect(k.moored).toEqual({ berth: FW.bay.berth, sprite: 'hull.vela.nomad' });
    // The cradle lamps stay dark until a cradle is offered or in use.
    const cues = stationCues(k, { x: fw.x, y: fw.y, berths: fw.berths }, 0, false, null, []);
    expect(cues.offered ?? null).toBeNull();
  });
});

describe('every class docks at Farwatch Lab and leaves clear of the hull', () => {
  for (const cls of ['S', 'M', 'H', 'C'] as const) {
    it(`class ${cls}: from all round in 3 to 5 seconds, never through the hull`, () => {
      everyClassDocks(art, SECTOR, fw, cls);
    });
  }

  it('each berth and each class it takes: out of it (back out, and round from a cradle), never touching the hull; SKIP the same', () => {
    everyBerthLeaves(art, SECTOR, fw);
  });

  it('the cradles are shared out by where the ship comes from', () => {
    for (const c of FW.cradles) {
      const b = cradleBerth(c);
      for (const cls of ['S', 'M'] as const) expect(dockFrom(fw, flying(SECTOR, BY_CLASS[cls], fw.x + b.mouthX + c.side * 40, fw.y + b.mouthY)).berth, `${cls} ${b.id}`).toBe(b.id);
    }
    expect(dockFrom(fw, flying(SECTOR, 'hull.helix.leviathan', fw.x + 40, fw.y + 560)).berth).toBe(FW.standoff.berth);
  });
});

describe('docking by hand at Farwatch Lab', () => {
  it('a Kestrel into a cradle, a Titan into the padded bay, a Dominion to the standoff: coming into the zone from outside it', () => {
    const cradle = berth('berth.farwatch-lab.cradle-3');
    const bay = berth(FW.bay.berth);
    const standoff = berth(FW.standoff.berth);
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.S, 0, 0), fw, cradle, 20))).toBe(cradle.id);
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.H, 0, 0), fw, bay, 20))).toBe(bay.id);
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.C, 0, 0), fw, standoff, 20))).toBe(standoff.id);
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.H, 0, 0), fw, cradle, 20))).toBeNull();
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.S, 0, 0), fw, cradle, 80))).toBeNull();
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.S, 0, 0), fw, cradle, 20, 0.3, 0))).toBeNull();
    const inside = atMouth(flying(SECTOR, BY_CLASS.S, 0, 0), fw, cradle, 20, -6);
    expect(handCapture(content, inside, [fw], { x: inside.ship.x - inside.ship.vx / 30, y: inside.ship.y - inside.ship.vy / 30 })).toBeNull();
  });

  it('a hand dock into a cradle ends at the berth like the autopilot', () => {
    const cradle = berth('berth.farwatch-lab.cradle-2');
    let s = atMouth(flying(SECTOR, BY_CLASS.M, 0, 0), fw, cradle, 20);
    const events: GameEvent[] = [];
    s = run(s, 1, events, COAST);
    expect(s.docking).toMatchObject({ mode: 'hand' });
    s = run(s, sequenceTicks(s.docking!) + 1, events);
    expect(s.dockedAt).toBe(fw.id);
    expect([s.ship.x, s.ship.y]).toEqual([fw.x + cradle.x, fw.y + cradle.y]);
  });
});

describe('traffic round Farwatch Lab (render only)', () => {
  it('lane ships leave from the cradles, west ones west and east ones east, never over the hull; the work keeps off the berths', () => {
    const plan = trafficPlan(sector);
    expect(plan.lanes.length).toBe(4);
    for (const l of plan.lanes) {
      const from = berth(l.bay!.id);
      expect(from.kind).toBe('hangar');
      // The Pale lane is west, the Nursery east: each leaves from its own side of the arm.
      expect(Math.sign(from.x)).toBe(Math.sign(l.bx - fw.x));
      for (let i = 1; i + 1 < l.pts.length; i++) {
        const [ax, ay] = l.pts[i]!;
        const [bx, by] = l.pts[i + 1]!;
        for (let k = 0; k <= 40; k++) expect(room(fw, ax + ((bx - ax) * k) / 40, ay + ((by - ay) * k) / 40, 0), `leg ${i}`).toBeGreaterThan(0);
      }
    }
    expect(plan.berths.map((b) => [b.berth, b.sprite])).toEqual([[FW.bay.berth, 'hull.vela.nomad']]);
    runsKeepOff(fw, FARWATCH_LAB_KIT.work!, 6);
  });
});

describe('the loader keeps Farwatch Lab honest', () => {
  const edit = (fn: (st: { berths: Record<string, unknown>[] }) => void): unknown => {
    const raw = rawContent();
    const sectors = JSON.parse(JSON.stringify(raw.sectors)) as { sectors: { id: string; stations: { berths: Record<string, unknown>[] }[] }[] };
    fn(sectors.sectors.find((x) => x.id === SECTOR)!.stations[0]!);
    return { ...raw, sectors };
  };
  type Raw = ReturnType<typeof rawContent>;

  it('refuses the standoff’s mouth on the buoy, a port with no heavy berth, and a cradle mouth on the arm', () => {
    expect(() => loadContent(rawContent())).not.toThrow();
    expect(() => loadContent(edit((st) => (st.berths.find((b) => b['id'] === FW.standoff.berth)!['mouthY'] = 420)) as Raw)).toThrow(/not clear of the hull/);
    expect(() => loadContent(edit((st) => (st.berths = st.berths.filter((b) => b['kind'] !== 'bay'))) as Raw)).toThrow(/class H/);
    expect(() => loadContent(edit((st) => (st.berths.find((b) => b['id'] === 'berth.farwatch-lab.cradle-1')!['mouthX'] = -30)) as Raw)).toThrow(/not clear of the hull/);
  });

  it('every berth hails in Quill’s drafted words, its own berth named (wired M7-WORLD-08), and no name has an em dash', () => {
    // narrative/passes/2026-12-10-station-batch-5-words.md, wired as text like Banda's, Varga's and Sorrel's (DECISIONS
    // 2026-12-11); the bay and standoff lines cut to the hail's 120 characters (narrative/passes/2026-12-23-world-08-words.md).
    const want: Record<string, { text: string; short: string }> = {
      'Padded Bay': { text: 'Quill: “Farwatch Lab. Padded Bay. Nose to the green strip, please. It is padded for the samples. You may also benefit.”', short: 'Quill: Padded for the samples.' },
      'The Standoff': { text: 'Quill: “Farwatch Lab. The Standoff. Engines away from the hydrophones, please. Capitals are loud. We have measured.”', short: 'Quill: Capitals are loud.' },
    };
    for (const b of fw.berths) {
      const hail = want[b.name] ?? { text: `Quill: “Farwatch Lab. ${b.name}. Engines to idle, please. The hydrophones are listening, and so is the reef.”`, short: 'Quill: Engines to idle, please.' };
      expect(b.hail, b.id).toEqual(hail);
      expect(b.name.includes(String.fromCharCode(0x2014))).toBe(false);
      expect(`${hail.text}${hail.short}`.includes(String.fromCharCode(0x2014))).toBe(false);
    }
  });
});
