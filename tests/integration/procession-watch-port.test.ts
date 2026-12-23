import { describe, expect, it } from 'vitest';
import { loadContent } from '../../src/content/load.ts';
import type { Content } from '../../src/domain/content-types.ts';
import { handCapture, hullReach, sequenceTicks, stationCircles } from '../../src/domain/docking.ts';
import { generateSectorRocks, liftedRocks } from '../../src/domain/new-game.ts';
import type { GameEvent } from '../../src/domain/state.ts';
import { stationApron } from '../../src/domain/world.ts';
import { PROCESSION_WATCH, PROCESSION_WATCH_DOCK, PROCESSION_WATCH_HULL, PROCESSION_WATCH_KIT, pierBerth } from '../../src/render/ports/procession-watch.ts';
import { STATION_KITS, kitBerths, kitSprites } from '../../src/render/station-life.ts';
import { trafficPlan } from '../../src/render/station-traffic.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { rawContent } from './helpers.ts';
import { BY_CLASS, COAST, atMouth, captured, content, dockFrom, everyBerthLeaves, everyClassDocks, flying, lampsOffStructure, room, run, runsKeepOff, station } from './port-checks.ts';

/**
 * M7-STATION-05: Procession Watch as a port (docs/design/stations/station-looks-2026-12.md §4.8), the Choir of Routes'
 * comet watch in the Pale. Six blessed piers, three a side, for small and medium ships (nose in to the pier's tip, out
 * backwards and round); two heavy places along the procession pier south (First in Line, Second in Line: nose up the
 * pier, out backwards); the Long Line north-east for a capital (nose to the sac, out backwards). Rebuilt in place: no
 * rock moves and none is lifted.
 */

const SECTOR = 'sector.pale.comet-approach';
const sector = content.sectors.get(SECTOR)!;
const pw = station(SECTOR, 'station.pale.procession-watch');
const PW = PROCESSION_WATCH;
const berth = (id: string) => pw.berths.find((b) => b.id === id)!;
const art = buildArt();

describe('Procession Watch as a port: content and geometry', () => {
  it('is drawn at 1x as the port, its nine berths where its picture puts them, its hull the geometry’s', () => {
    expect([pw.x, pw.y]).toEqual([-600, 300]);
    expect(pw.sprite).toBe(PW.sprite);
    expect(pw.scale).toBe(1);
    expect(pw.collisionRadius).toBe(PROCESSION_WATCH_DOCK.collisionRadius);
    expect(pw.dockRadius).toBe(PROCESSION_WATCH_DOCK.dockRadius);
    expect(pw.hull).toEqual(PROCESSION_WATCH_HULL);
    expect(pw.berths).toHaveLength(9);
    for (const p of PW.piers) {
      const want = pierBerth(p);
      expect(berth(want.id)).toMatchObject({ name: want.name, kind: 'hangar', classes: ['S', 'M'], takesRock: false, exit: null, x: want.x, y: want.y, mouthX: want.mouthX, mouthY: want.mouthY, heading: expect.closeTo(want.heading, 4) });
    }
    for (const h of [PW.first, PW.second]) expect(berth(h.berth)).toMatchObject({ name: h.name, kind: 'bay', classes: ['H'], x: h.x, y: h.y, heading: 0, mouthX: h.x, mouthY: h.mouthY });
    expect(berth(PW.line.berth)).toMatchObject({ name: PW.line.name, kind: 'clamp', classes: ['C'], x: PW.line.x, y: PW.line.y, heading: Math.PI, mouthX: PW.line.x, mouthY: PW.line.mouthY });
    // Lanes leave from the hangars in content order: the west piers first (the Kepler lane lies north-west).
    expect(pw.berths.slice(0, 6).map((b) => b.name)).toEqual(['Pier 6', 'Pier 5', 'Pier 1', 'Pier 2', 'Pier 4', 'Pier 3']);
    const widest = Math.max(...[...content.hulls.values()].map((h) => h.collisionRadius));
    expect(pw.dockRadius - hullReach(pw)).toBeGreaterThanOrEqual(widest);
    // The heavies lie one behind the other down the procession pier, either side of it.
    expect(PW.first.x).toBeLessThan(0);
    expect(PW.second.x).toBeGreaterThan(0);
    expect(PW.second.y).toBeGreaterThan(PW.first.y);
  });

  it('the art: 1x, under the station ceiling of 640; the pier tips, the procession pier and the sac crown are drawn', () => {
    const meta = art.sprites.get(pw.sprite)!;
    expect(Math.max(meta.raster.width, meta.raster.height)).toBeLessThanOrEqual(640);
    const opaque = (x: number, y: number): boolean => meta.raster.get(x + meta.pivot[0], y + meta.pivot[1])[3] > 0;
    // The pixel `d` out from the axis on a side (pixel-edge mirror: west of the axis, pixel -d-1).
    const out = (side: number, d: number): number => (side > 0 ? d : -d - 1);
    for (const p of PW.piers) {
      expect(opaque(out(p.side, PW.pier.tip - 1), p.y), `pier ${p.n} tip`).toBe(true);
      expect(opaque(out(p.side, PW.pier.tip + 2), p.y), `pier ${p.n} past its tip`).toBe(false);
    }
    for (let y = PW.procession.y0 + 4; y < PW.procession.y1; y += 8) expect(opaque(0, y), `procession pier ${y}`).toBe(true);
    expect(opaque(PW.line.fast[0], PW.line.fast[1])).toBe(true);
    for (const id of kitSprites(PROCESSION_WATCH_KIT)) expect(art.sprites.has(id), id).toBe(true);
    // Every lamp and chase lamp sits on the station, none hanging in space.
    expect(lampsOffStructure(art, PROCESSION_WATCH_KIT)).toEqual([]);
    // The body carries the humstone's violet (art/style/magitech.md); the turning telescope does not.
    expect(art.errors).toEqual([]);
  }, 60_000);

  it('rebuilt in place, it keeps every rock id and place (none lifted), and Auntie Ool and Rill where they were', () => {
    expect(pw.fieldLayout).toEqual({ x: -600, y: 300, r: 50 });
    const before: Content = { ...content, sectors: new Map([...content.sectors].map(([id, x]) => [id, id === SECTOR ? { ...x, stations: x.stations.map((st) => ({ ...st, collisionRadius: 100, scale: 2, fieldLayout: null, hull: [], berths: [] })) } : x])) };
    const old = generateSectorRocks(before, SECTOR);
    const now = generateSectorRocks(content, SECTOR);
    expect(now).toEqual(old);
    expect(liftedRocks(content, SECTOR)).toEqual([]);
    for (const a of now) for (const c of stationCircles(pw)) expect(Math.hypot(a.x - c.x, a.y - c.y)).toBeGreaterThan(c.radius + a.radius);
    const at = Object.fromEntries(sector.contacts.map((c) => [c.id, c]));
    expect([at['contact.auntie-ool']!.x, at['contact.auntie-ool']!.y]).toEqual([-1120, 720]);
    expect([at['contact.rill']!.x, at['contact.rill']!.y]).toEqual([-80, 760]);
    for (const c of sector.contacts) {
      for (const h of stationCircles(pw)) expect(Math.hypot(c.x - h.x, c.y - h.y), c.id).toBeGreaterThan(h.radius + c.collisionRadius);
      for (const b of pw.berths) {
        const w = b.classes.includes('C') ? 113 : b.classes.includes('H') ? 58 : 32;
        expect(Math.hypot(c.x - pw.x - b.mouthX, c.y - pw.y - b.mouthY), `${c.id} ${b.id}`).toBeGreaterThan(w + c.collisionRadius);
      }
    }
    expect(stationApron(pw) - pw.y).toBeGreaterThanOrEqual(hullReach(pw) + 14);
  });

  it('the moving parts belong to its berths: a clamp at each pier tip, two a heavy place, a line and its lamp for the Long Line', () => {
    expect(STATION_KITS[pw.sprite]).toBe(PROCESSION_WATCH_KIT);
    const k = PROCESSION_WATCH_KIT;
    const ids = new Set(pw.berths.map((b) => b.id));
    for (const id of kitBerths(k)) expect(ids.has(id), id).toBe(true);
    for (const b of pw.berths) {
      expect(k.chases.filter((c) => c.berth === b.id), b.id).toHaveLength(1);
      expect(k.clamps.filter((c) => c.berth === b.id), b.id).toHaveLength(b.kind === 'hangar' ? 1 : b.kind === 'bay' ? 2 : 0);
      // The flight sigil of the berth in use lights (the Choir blesses the pier it uses).
      expect(k.lamps.filter((l) => l.berth === b.id && l.onlyInUse === true), b.id).toHaveLength(1);
    }
    expect(k.lines).toEqual([{ berth: PW.line.berth, at: PW.line.fast }]);
    // No two strips share a lamp.
    const seen = new Set<string>();
    for (const c of k.chases) for (const [x, y] of c.lamps) {
      expect(seen.has(`${x},${y}`), `${c.berth} ${x},${y}`).toBe(false);
      seen.add(`${x},${y}`);
    }
    // Four sacs breathe, the lower two trail ribbons, the mast's feather fan sings, Nimbri cross the windows, the
    // telescope follows the comet; a Glubbi hearth-ship waits Second in Line.
    expect(k.breaths).toHaveLength(4);
    expect(k.ribbons).toHaveLength(4);
    expect(k.fans).toHaveLength(1);
    expect(k.walkers).toHaveLength(1);
    expect(k.dishes?.map((d) => d.aims !== undefined)).toEqual([true]);
    expect(k.moored).toEqual({ berth: PW.second.berth, sprite: 'hull.glubbi.hearth' });
  });
});

describe('every class docks at Procession Watch and leaves clear of the hull', () => {
  for (const cls of ['S', 'M', 'H', 'C'] as const) {
    it(`class ${cls}: from all round in 3 to 5 seconds, never through the hull`, () => {
      everyClassDocks(art, SECTOR, pw, cls);
    });
  }

  it('each berth and each class it takes: out of it (back out, and round from a pier), never touching the hull; SKIP the same', () => {
    everyBerthLeaves(art, SECTOR, pw);
  });

  it('the piers are shared out by where the ship comes from', () => {
    for (const p of PW.piers) {
      const b = pierBerth(p);
      for (const cls of ['S', 'M'] as const) expect(dockFrom(pw, flying(SECTOR, BY_CLASS[cls], pw.x + b.mouthX + p.side * 40, pw.y + b.mouthY)).berth, `${cls} ${b.id}`).toBe(b.id);
    }
    expect(dockFrom(pw, flying(SECTOR, BY_CLASS.H, pw.x - 62, pw.y + 380)).berth).toBe(PW.first.berth);
    expect(dockFrom(pw, flying(SECTOR, BY_CLASS.H, pw.x + 62, pw.y + 440)).berth).toBe(PW.second.berth);
    expect(dockFrom(pw, flying(SECTOR, 'hull.helix.leviathan', pw.x + 190, pw.y - 480)).berth).toBe(PW.line.berth);
  });
});

describe('docking by hand at Procession Watch', () => {
  it('a Kestrel into a pier, a Titan First in Line, a Dominion on the Long Line: coming into the zone from outside it', () => {
    const pier = berth('berth.procession-watch.pier-2');
    const first = berth(PW.first.berth);
    const line = berth(PW.line.berth);
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.S, 0, 0), pw, pier, 20))).toBe(pier.id);
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.M, 0, 0), pw, pier, 20))).toBe(pier.id);
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.H, 0, 0), pw, first, 20))).toBe(first.id);
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.C, 0, 0), pw, line, 20))).toBe(line.id);
    // The wrong class, too fast, sideways, or already inside the zone: no.
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.H, 0, 0), pw, pier, 20))).toBeNull();
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.S, 0, 0), pw, pier, 80))).toBeNull();
    expect(captured(atMouth(flying(SECTOR, BY_CLASS.S, 0, 0), pw, pier, 20, 0.3, 0))).toBeNull();
    const inside = atMouth(flying(SECTOR, BY_CLASS.S, 0, 0), pw, pier, 20, -6);
    expect(handCapture(content, inside, [pw], { x: inside.ship.x - inside.ship.vx / 30, y: inside.ship.y - inside.ship.vy / 30 })).toBeNull();
  });

  it('a hand dock into a pier ends at the berth like the autopilot', () => {
    const pier = berth('berth.procession-watch.pier-5');
    let s = atMouth(flying(SECTOR, BY_CLASS.S, 0, 0), pw, pier, 20);
    const events: GameEvent[] = [];
    s = run(s, 1, events, COAST);
    expect(s.docking).toMatchObject({ mode: 'hand' });
    s = run(s, sequenceTicks(s.docking!) + 1, events);
    expect(s.dockedAt).toBe(pw.id);
    expect([s.ship.x, s.ship.y]).toEqual([pw.x + pier.x, pw.y + pier.y]);
  });
});

describe('traffic round Procession Watch (render only)', () => {
  it('lane ships leave from the piers and fly round the hull, never over it; the procession keeps off the berths', () => {
    const plan = trafficPlan(sector);
    expect(plan.lanes.length).toBe(6);
    const piers = new Set(PW.piers.map((p) => pierBerth(p).id));
    for (const l of plan.lanes) {
      expect(piers.has(l.bay!.id)).toBe(true);
      for (let i = 1; i + 1 < l.pts.length; i++) {
        const [ax, ay] = l.pts[i]!;
        const [bx, by] = l.pts[i + 1]!;
        for (let k = 0; k <= 40; k++) expect(room(pw, ax + ((bx - ax) * k) / 40, ay + ((by - ay) * k) / 40, 0), `leg ${i}`).toBeGreaterThan(0);
      }
    }
    expect(plan.berths.map((b) => [b.berth, b.sprite])).toEqual([[PW.second.berth, 'hull.glubbi.hearth']]);
    runsKeepOff(pw, PROCESSION_WATCH_KIT.work!, 10);
    for (const r of PROCESSION_WATCH_KIT.work!) for (const [x, y] of r.pts) expect(room(pw, pw.x + x, pw.y + y, 30), r.sprite).toBeGreaterThan(0);
  });
});

describe('the loader keeps Procession Watch honest', () => {
  const edit = (fn: (st: { berths: Record<string, unknown>[]; hull: Record<string, unknown>[] }) => void): unknown => {
    const raw = rawContent();
    const sectors = JSON.parse(JSON.stringify(raw.sectors)) as { sectors: { id: string; stations: { berths: Record<string, unknown>[]; hull: Record<string, unknown>[] }[] }[] };
    fn(sectors.sectors.find((x) => x.id === SECTOR)!.stations[0]!);
    return { ...raw, sectors };
  };
  type Raw = ReturnType<typeof rawContent>;

  it('refuses the Long Line’s mouth on the sac, a port with no capital berth, and a pier mouth on the sacs', () => {
    expect(() => loadContent(rawContent())).not.toThrow();
    expect(() => loadContent(edit((st) => (st.berths.find((b) => b['id'] === PW.line.berth)!['mouthY'] = -260)) as Raw)).toThrow(/not clear of the hull/);
    expect(() => loadContent(edit((st) => (st.berths = st.berths.filter((b) => b['kind'] !== 'clamp'))) as Raw)).toThrow(/class C/);
    expect(() => loadContent(edit((st) => Object.assign(st.berths.find((b) => b['id'] === 'berth.procession-watch.pier-1')!, { mouthX: 180, mouthY: -120 })) as Raw)).toThrow(/not clear of the hull/);
  });

  it('every berth carries Rill’s sung hail (M7-WORLD-07, the station batch 5 drafts wired as text), and no name or hail has an em dash', () => {
    const after = " That one's free. The catchy ones cost.";
    for (const b of pw.berths) {
      expect(b.hail, b.id).not.toBeNull();
      expect(b.hail!.text.startsWith('Rill (sung): “'), b.id).toBe(true);
      expect(b.hail!.text.endsWith(after), b.id).toBe(true);
      expect(b.hail!.short.startsWith('Rill (sung): '), b.id).toBe(true);
      // The piers' hail names its pier; the heavies' the south pier; the capital's the Long Line.
      if (b.kind === 'hangar') expect(b.hail!.text).toContain(`“${b.name}, slow, and nose to the tip,`);
      if (b.kind === 'bay') expect(b.hail!.text).toContain('“South pier, slow, and keep to the line,');
      if (b.kind === 'clamp') expect(b.hail!.text).toContain('“Long Line, north-east, nose down to the sac,');
      for (const t of [b.name, b.hail!.text, b.hail!.short]) expect(t.includes(String.fromCharCode(0x2014)) || t.includes(String.fromCharCode(0x2013))).toBe(false);
    }
  });
});
