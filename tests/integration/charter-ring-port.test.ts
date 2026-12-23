import { describe, expect, it } from 'vitest';
import { loadContent } from '../../src/content/load.ts';
import { hullReach, sequenceTicks, stationCircles } from '../../src/domain/docking.ts';
import { generateSectorRocks } from '../../src/domain/new-game.ts';
import type { GameEvent } from '../../src/domain/state.ts';
import { stationApron } from '../../src/domain/world.ts';
import { CHARTER_RING, CHARTER_RING_DOCK, CHARTER_RING_HULL, CHARTER_RING_KIT, bayBerth, pierBerth, slipBerth, tallyLamps } from '../../src/render/ports/charter-ring.ts';
import { STATION_KITS, kitBerths, kitSprites } from '../../src/render/station-life.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { rawContent } from './helpers.ts';
import { BY_CLASS, COAST, atMouth, captured, content, dockFrom, everyBerthLeaves, everyClassDocks, flying, lampsOffStructure, run, runsKeepOff, station } from './port-checks.ts';

/**
 * M8-WORLD-RED: the Charter Ring as a port (docs/design/campaign-ch7-8-2026-12.md §3.2, §3.4), the Klykk Mutual's hall
 * ring on the Siege Line. Four pier berths west of the ring for small and medium ships (nose in to the pier, out
 * backwards and round); the Muster Bay on the ring's north-east for a heavy; the Long Slip south, between Ivo's rails,
 * for a capital (in from the south, out the same way). New in M8: no rock was ever placed here before, so the port is
 * built at true size from the start.
 */

const SECTOR = 'sector.red-meridian.siege-line';
const cr = station(SECTOR, 'station.red-meridian.charter-ring');
const CR = CHARTER_RING;
const berth = (id: string) => cr.berths.find((b) => b.id === id)!;
const art = buildArt();

describe('the Charter Ring as a port: content and geometry', () => {
  it('is drawn at 1x as the port, its six berths where its picture puts them, its hull the geometry’s', () => {
    expect([cr.x, cr.y]).toEqual([-1800, 400]);
    expect(cr.sprite).toBe(CR.sprite);
    expect(cr.scale).toBe(1);
    expect(cr.faction).toBe('faction.klykk-mutual');
    expect(cr.collisionRadius).toBe(CHARTER_RING_DOCK.collisionRadius);
    expect(cr.dockRadius).toBe(CHARTER_RING_DOCK.dockRadius);
    expect(cr.hull).toEqual(CHARTER_RING_HULL);
    expect(cr.berths.map((b) => [b.name, b.kind, b.classes])).toEqual([
      ['Berth 1', 'hangar', ['S', 'M']],
      ['Berth 2', 'hangar', ['S', 'M']],
      ['Berth 3', 'hangar', ['S', 'M']],
      ['Berth 4', 'hangar', ['S', 'M']],
      ['Muster Bay', 'bay', ['H']],
      ['The Long Slip', 'clamp', ['C']],
    ]);
    for (const want of [...CR.berths.map(pierBerth), bayBerth(), slipBerth()]) {
      expect(berth(want.id)).toMatchObject({ x: want.x, y: want.y, mouthX: want.mouthX, mouthY: want.mouthY, heading: expect.closeTo(want.heading, 3), takesRock: false });
    }
    // The pier berths are two a side, mirrored about the pier; the slip runs south between its rails.
    for (const p of CR.berths) expect(CR.berths.some((o) => o.side === -p.side && o.x === p.x)).toBe(true);
    expect(slipBerth().y).toBeGreaterThan(CR.ring.outer);
    expect(Math.abs(slipBerth().x)).toBeLessThan(CR.slip.x - CR.slip.half);
    const widest = Math.max(...[...content.hulls.values()].map((h) => h.collisionRadius));
    expect(cr.dockRadius - hullReach(cr)).toBeGreaterThanOrEqual(widest);
    expect(stationApron(cr) - cr.y).toBeGreaterThanOrEqual(hullReach(cr) + 14);
  });

  it('the art: 1x, under the station ceiling of 640; the pier, the rails and the ring are drawn where the hull says', () => {
    const meta = art.sprites.get(cr.sprite)!;
    expect(Math.max(meta.raster.width, meta.raster.height)).toBeLessThanOrEqual(640);
    const opaque = (x: number, y: number): boolean => meta.raster.get(x + meta.pivot[0], y + meta.pivot[1])[3] > 0;
    for (const c of CHARTER_RING_HULL) expect(opaque(c.x, c.y), `hull ${c.x},${c.y}`).toBe(true);
    for (let deg = 0; deg < 360; deg += 10) {
      const a = (deg * Math.PI) / 180;
      const r = (CR.ring.inner + CR.ring.outer) / 2;
      expect(opaque(Math.round(Math.sin(a) * r), Math.round(-Math.cos(a) * r)), `ring ${deg}`).toBe(true);
    }
    // A moored hull rests its nose at the pier face: the pier is drawn up to it, nothing past it.
    for (const p of CR.berths) {
      expect(opaque(p.x, p.side * (CR.pier.half - 1))).toBe(true);
      expect(opaque(p.x, p.side * (CR.pier.half + 3))).toBe(false);
    }
    for (const id of kitSprites(CHARTER_RING_KIT)) expect(art.sprites.has(id), id).toBe(true);
    // Every lamp and chase lamp sits on the station (the welding arcs are on the moored Forge Ark, not the ring).
    expect(lampsOffStructure(art, { ...CHARTER_RING_KIT, lamps: CHARTER_RING_KIT.lamps.filter((l) => l.weld === undefined) })).toEqual([]);
    expect(art.errors).toEqual([]);
  }, 60_000);

  it('no generated rock lies on the hull, a berth or its way in', () => {
    for (const a of generateSectorRocks(content, SECTOR)) {
      for (const c of stationCircles(cr)) expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThan(c.radius + a.radius);
      for (const b of cr.berths) {
        const w = b.classes.includes('C') ? 113 : b.classes.includes('H') ? 58 : 32;
        expect(Math.hypot(a.x - cr.x - b.mouthX, a.y - cr.y - b.mouthY), b.id).toBeGreaterThan(w + a.radius);
        expect(Math.hypot(a.x - cr.x - b.x, a.y - cr.y - b.y), b.id).toBeGreaterThan(w + a.radius);
      }
    }
  });

  it('the moving parts: brass clamps, the berth lamps, the tally board counting in four colours, Ivo’s yard at work', () => {
    expect(STATION_KITS[cr.sprite]).toBe(CHARTER_RING_KIT);
    const k = CHARTER_RING_KIT;
    const ids = new Set(cr.berths.map((b) => b.id));
    for (const id of kitBerths(k)) expect(ids.has(id), id).toBe(true);
    for (const b of cr.berths) {
      expect(k.chases.filter((c) => c.berth === b.id).length, b.id).toBeGreaterThanOrEqual(1);
      expect(k.clamps.filter((c) => c.berth === b.id), b.id).toHaveLength(b.kind === 'clamp' ? 6 : 2);
    }
    expect(k.clamps.every((c) => c.ram === 'brass')).toBe(true);
    const seen = new Set<string>();
    for (const c of k.chases) for (const [x, y] of c.lamps) {
      expect(seen.has(`${x},${y}`), `${c.berth} ${x},${y}`).toBe(false);
      seen.add(`${x},${y}`);
    }
    // The tally board: twelve lamps, three to a side, one colour per side.
    const tally = tallyLamps();
    expect(tally).toHaveLength(12);
    for (const side of ['union', 'helix', 'red-wake', 'charter'] as const) expect(tally.filter((t) => t.side === side)).toHaveLength(3);
    expect(k.moored).toEqual({ berth: CR.slip.berth, sprite: 'hull.union.forge-ark' });
    expect(k.lamps.filter((l) => l.weld !== undefined).every((l) => l.weld === CR.slip.berth)).toBe(true);
    // The yard's work craft keep off every berth's ship and the hull.
    runsKeepOff(cr, k.work!, 6);
  });
});

describe('every class docks at the Charter Ring and leaves clear of the hull', () => {
  for (const cls of ['S', 'M', 'H', 'C'] as const) {
    it(`class ${cls}: from all round in 3 to 5 seconds, never through the hull`, () => {
      everyClassDocks(art, SECTOR, cr, cls);
    }, 120_000);
  }

  it('each berth and each class it takes: out of it, never touching the hull; SKIP the same', () => {
    everyBerthLeaves(art, SECTOR, cr);
  }, 120_000);

  it('the pier berths are shared out by where the ship comes from', () => {
    for (const p of CR.berths) {
      const b = pierBerth(p);
      for (const cls of ['S', 'M'] as const) expect(dockFrom(cr, flying(SECTOR, BY_CLASS[cls], cr.x + b.mouthX, cr.y + b.mouthY + p.side * 40)).berth, `${cls} ${b.id}`).toBe(b.id);
    }
    expect(dockFrom(cr, flying(SECTOR, 'hull.helix.leviathan', cr.x + 30, cr.y + 570)).berth).toBe(CR.slip.berth);
  });
});

describe('docking by hand at the Charter Ring', () => {
  it('a Kestrel into a pier berth, a Titan into the Muster Bay, a Dominion to the Long Slip: coming into the zone from outside', () => {
    const pier = berth('berth.charter-ring.berth-3');
    const bay = berth(CR.bay.berth);
    const slip = berth(CR.slip.berth);
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.S, 0, 0), cr, pier, 20))).toBe(pier.id);
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.H, 0, 0), cr, bay, 20))).toBe(bay.id);
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.C, 0, 0), cr, slip, 20))).toBe(slip.id);
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.H, 0, 0), cr, pier, 20))).toBeNull();
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.S, 0, 0), cr, pier, 80))).toBeNull();
  });

  it('a hand dock at the Long Slip ends at the berth like the autopilot', () => {
    const slip = berth(CR.slip.berth);
    let s = atMouth(flying(SECTOR, BY_CLASS.C, 0, 0), cr, slip, 20);
    const events: GameEvent[] = [];
    s = run(s, 1, events, COAST);
    expect(s.docking).toMatchObject({ mode: 'hand' });
    s = run(s, sequenceTicks(s.docking!) + 1, events);
    expect(s.dockedAt).toBe(cr.id);
    expect([s.ship.x, s.ship.y]).toEqual([cr.x + slip.x, cr.y + slip.y]);
  });
});

describe('the loader keeps the Charter Ring honest', () => {
  type Raw = ReturnType<typeof rawContent>;
  const edit = (fn: (st: { berths: Record<string, unknown>[] }) => void): Raw => {
    const raw = rawContent();
    const sectors = JSON.parse(JSON.stringify(raw.sectors)) as { sectors: { id: string; stations: { berths: Record<string, unknown>[] }[] }[] };
    fn(sectors.sectors.find((x) => x.id === SECTOR)!.stations[0]!);
    return { ...raw, sectors } as Raw;
  };

  it('refuses the slip’s mouth between the rails, a port with no capital berth, and a pier mouth on the pier', () => {
    expect(() => loadContent(rawContent())).not.toThrow();
    expect(() => loadContent(edit((st) => (st.berths.find((b) => b['id'] === CR.slip.berth)!['mouthY'] = 360)))).toThrow(/not clear of the hull/);
    expect(() => loadContent(edit((st) => (st.berths = st.berths.filter((b) => b['kind'] !== 'clamp'))))).toThrow(/class C/);
    expect(() => loadContent(edit((st) => (st.berths.find((b) => b['id'] === 'berth.charter-ring.berth-1')!['mouthY'] = -10)))).toThrow(/not clear of the hull/);
  });
});
