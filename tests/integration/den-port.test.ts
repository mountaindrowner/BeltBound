import { describe, expect, it } from 'vitest';
import { loadContent } from '../../src/content/load.ts';
import { hullReach, sequenceTicks, stationCircles } from '../../src/domain/docking.ts';
import { generateSectorRocks } from '../../src/domain/new-game.ts';
import type { GameEvent } from '../../src/domain/state.ts';
import { stationApron } from '../../src/domain/world.ts';
import { DEN, DEN_DOCK, DEN_HULL, DEN_KIT, bayBerth, harbourBerth, jawsBerth } from '../../src/render/ports/den.ts';
import { STATION_KITS, kitBerths, kitSprites } from '../../src/render/station-life.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { rawContent } from './helpers.ts';
import { BY_CLASS, COAST, atMouth, captured, content, dockFrom, everyBerthLeaves, everyClassDocks, flying, lampsOffStructure, run, runsKeepOff, station } from './port-checks.ts';

/**
 * M8-WORLD-RED: the Den as a port (docs/design/campaign-ch7-8-2026-12.md §3.2, §3.4), the Red Wake's hollowed rock.
 * Four harbour berths between the horns for small and medium ships (nose in to the rock face, out backwards and
 * round); the Lookout on the keep's north-west for a heavy; the Jaws across the harbour mouth for a capital, broadside,
 * held by a jaw off each horn's tip (in from the south, out the same way).
 */

const SECTOR = 'sector.red-meridian.red-wake-den';
const den = station(SECTOR, 'station.red-meridian.den');
const D = DEN;
const berth = (id: string) => den.berths.find((b) => b.id === id)!;
const art = buildArt();

describe('the Den as a port: content and geometry', () => {
  it('is drawn at 1x as the port, its six berths where its picture puts them, its hull the geometry’s', () => {
    expect([den.x, den.y]).toEqual([1200, -400]);
    expect(den.sprite).toBe(D.sprite);
    expect(den.scale).toBe(1);
    expect(den.faction).toBe('faction.red-wake');
    expect(den.collisionRadius).toBe(DEN_DOCK.collisionRadius);
    expect(den.dockRadius).toBe(DEN_DOCK.dockRadius);
    expect(den.hull).toEqual(DEN_HULL);
    expect(den.berths.map((b) => [b.name, b.kind, b.classes])).toEqual([
      ['Berth 1', 'hangar', ['S', 'M']],
      ['Berth 2', 'hangar', ['S', 'M']],
      ['Berth 3', 'hangar', ['S', 'M']],
      ['Berth 4', 'hangar', ['S', 'M']],
      ['The Lookout', 'bay', ['H']],
      ['The Jaws', 'clamp', ['C']],
    ]);
    for (const want of [...D.berths.map((_, i) => harbourBerth(i)), bayBerth(), jawsBerth()]) {
      expect(berth(want.id)).toMatchObject({ x: want.x, y: want.y, mouthX: want.mouthX, mouthY: want.mouthY, heading: expect.closeTo(want.heading, 3), takesRock: false });
    }
    // The harbour berths are mirrored about the axis; the Jaws lie past the harbour, between the horn tips.
    for (const x of D.berths) expect(D.berths.includes(-x)).toBe(true);
    expect(jawsBerth().y).toBeGreaterThan(Math.max(...DEN_HULL.map((c) => c.y)));
    const widest = Math.max(...[...content.hulls.values()].map((h) => h.collisionRadius));
    expect(den.dockRadius - hullReach(den)).toBeGreaterThanOrEqual(widest);
    expect(stationApron(den) - den.y).toBeGreaterThanOrEqual(hullReach(den) + 14);
  });

  it('the art: 1x, under the station ceiling of 640; the keep and both horns are drawn where the hull says', () => {
    const meta = art.sprites.get(den.sprite)!;
    expect(Math.max(meta.raster.width, meta.raster.height)).toBeLessThanOrEqual(640);
    const opaque = (x: number, y: number): boolean => meta.raster.get(x + meta.pivot[0], y + meta.pivot[1])[3] > 0;
    for (const c of DEN_HULL) expect(opaque(c.x, c.y), `hull ${c.x},${c.y}`).toBe(true);
    for (let deg = 0; deg < 360; deg += 15) {
      const a = (deg * Math.PI) / 180;
      expect(opaque(Math.round(Math.sin(a) * (D.keep.r - 8)), Math.round(-Math.cos(a) * (D.keep.r - 8))), `keep ${deg}`).toBe(true);
    }
    // The rock face a harbour ship noses in to: rock behind the face, open water where the ship rests.
    for (const x of D.berths) {
      expect(opaque(x, D.face.y - 6), `face ${x}`).toBe(true);
      expect(opaque(x, D.berth.y), `berth ${x}`).toBe(false);
    }
    for (const id of kitSprites(DEN_KIT)) expect(art.sprites.has(id), id).toBe(true);
    expect(lampsOffStructure(art, DEN_KIT)).toEqual([]);
    expect(art.errors).toEqual([]);
  }, 60_000);

  it('no generated rock lies on the hull, a berth or its way in', () => {
    for (const a of generateSectorRocks(content, SECTOR)) {
      for (const c of stationCircles(den)) expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThan(c.radius + a.radius);
      for (const b of den.berths) {
        const w = b.classes.includes('C') ? 113 : b.classes.includes('H') ? 58 : 32;
        expect(Math.hypot(a.x - den.x - b.mouthX, a.y - den.y - b.mouthY), b.id).toBeGreaterThan(w + a.radius);
        expect(Math.hypot(a.x - den.x - b.x, a.y - den.y - b.y), b.id).toBeGreaterThan(w + a.radius);
      }
    }
  });

  it('the moving parts: scrap jaws, the berth lamps, the house lamp, a prize in the Lookout', () => {
    expect(STATION_KITS[den.sprite]).toBe(DEN_KIT);
    const k = DEN_KIT;
    const ids = new Set(den.berths.map((b) => b.id));
    for (const id of kitBerths(k)) expect(ids.has(id), id).toBe(true);
    for (const b of den.berths) {
      expect(k.chases.filter((c) => c.berth === b.id).length, b.id).toBeGreaterThanOrEqual(1);
      expect(k.clamps.filter((c) => c.berth === b.id), b.id).toHaveLength(2);
    }
    expect(k.clamps.every((c) => c.sprite === `${D.sprite}.jaw`)).toBe(true);
    const seen = new Set<string>();
    for (const c of k.chases) for (const [x, y] of c.lamps) {
      expect(seen.has(`${x},${y}`), `${c.berth} ${x},${y}`).toBe(false);
      seen.add(`${x},${y}`);
    }
    expect(k.lamps.filter((l) => l.pattern !== undefined)).toHaveLength(1);
    expect(k.moored).toEqual({ berth: D.bay.berth, sprite: 'hull.ragline.chimera' });
    runsKeepOff(den, k.work!, 6);
  });
});

describe('every class docks at the Den and leaves clear of the hull', () => {
  for (const cls of ['S', 'M', 'H', 'C'] as const) {
    it(`class ${cls}: from all round in 3 to 5 seconds, never through the hull`, () => {
      everyClassDocks(art, SECTOR, den, cls);
    }, 120_000);
  }

  it('each berth and each class it takes: out of it, never touching the hull; SKIP the same', () => {
    everyBerthLeaves(art, SECTOR, den);
  }, 120_000);

  it('the harbour berths are shared out by where the ship comes from', () => {
    for (let i = 0; i < D.berths.length; i++) {
      const b = harbourBerth(i);
      for (const cls of ['S', 'M'] as const) expect(dockFrom(den, flying(SECTOR, BY_CLASS[cls], den.x + b.mouthX, den.y + b.mouthY + 30)).berth, `${cls} ${b.id}`).toBe(b.id);
    }
    expect(dockFrom(den, flying(SECTOR, 'hull.helix.leviathan', den.x + 20, den.y + 540)).berth).toBe(D.mouth.berth);
  });
});

describe('docking by hand at the Den', () => {
  it('a Kestrel into a harbour berth, a Titan into the Lookout, a Dominion to the Jaws: coming into the zone from outside', () => {
    const harbour = berth('berth.den.berth-2');
    const bay = berth(D.bay.berth);
    const jaws = berth(D.mouth.berth);
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.S, 0, 0), den, harbour, 20))).toBe(harbour.id);
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.H, 0, 0), den, bay, 20))).toBe(bay.id);
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.C, 0, 0), den, jaws, 20))).toBe(jaws.id);
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.H, 0, 0), den, harbour, 20))).toBeNull();
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.S, 0, 0), den, harbour, 80))).toBeNull();
  });

  it('a hand dock at the Jaws ends at the berth like the autopilot', () => {
    const jaws = berth(D.mouth.berth);
    let s = atMouth(flying(SECTOR, BY_CLASS.C, 0, 0), den, jaws, 20);
    const events: GameEvent[] = [];
    s = run(s, 1, events, COAST);
    expect(s.docking).toMatchObject({ mode: 'hand' });
    s = run(s, sequenceTicks(s.docking!) + 1, events);
    expect(s.dockedAt).toBe(den.id);
    expect([s.ship.x, s.ship.y]).toEqual([den.x + jaws.x, den.y + jaws.y]);
  });
});

describe('the loader keeps the Den honest', () => {
  type Raw = ReturnType<typeof rawContent>;
  const edit = (fn: (st: { berths: Record<string, unknown>[] }) => void): Raw => {
    const raw = rawContent();
    const sectors = JSON.parse(JSON.stringify(raw.sectors)) as { sectors: { id: string; stations: { berths: Record<string, unknown>[] }[] }[] };
    fn(sectors.sectors.find((x) => x.id === SECTOR)!.stations[0]!);
    return { ...raw, sectors } as Raw;
  };

  it('refuses the Jaws’ mouth between the horns, a port with no heavy berth, and a harbour mouth in the rock', () => {
    expect(() => loadContent(rawContent())).not.toThrow();
    expect(() => loadContent(edit((st) => (st.berths.find((b) => b['id'] === D.mouth.berth)!['mouthY'] = 200)))).toThrow(/not clear of the hull/);
    expect(() => loadContent(edit((st) => (st.berths = st.berths.filter((b) => b['kind'] !== 'bay'))))).toThrow(/class H/);
    expect(() => loadContent(edit((st) => (st.berths.find((b) => b['id'] === 'berth.den.berth-1')!['mouthY'] = 120)))).toThrow(/not clear of the hull/);
  });
});
