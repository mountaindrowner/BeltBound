import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import type { RegistrySprite } from '../../src/render/asset-registry.ts';
import { barrelLength } from '../../src/render/weapon-fx.ts';
import { seatedKit, type KitPart, type KitSeat } from '../../src/render/weapon-mounts.ts';
import { OWNER_SEATS, ringShapes } from '../../tools/art/hardpoint-plan.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { maskOf, unionMask, type HullPlan, type Mask, type PlannedPoint } from '../../tools/art/lib/hardpoint-plan.ts';
import { checkSeat, findSeat, FORE_BASE, pairMasks, RACK_FORE, RACK_SIDE, RING_GAP, ringFootprint, roundRing, SEAT_SNAP, seatFootprint, seatHull, SIDE_BASE, type EdgeSeat, type SeatAlign, type SeatHand, type SeatPlate } from '../../tools/art/lib/hardpoint-seat.ts';
import { GUN_KITS, TURRET_RING } from '../../tools/art/lib/kit-parts.ts';

/**
 * Guns dock on the hull: M6-HARDPOINTS-04, re-seated to the owner's confirmed rules in M6-HARDPOINTS-05
 * (docs/design/hardpoints/gun-placer/owner-rules.md; tools/art/lib/hardpoint-seat.ts). Definitions the tests hold:
 * - **flush, full edge**: every pixel of the base's wide edge (its seam) lies on the hull's outline along one straight
 *   face (the pixel beyond it is off the hull), never a corner and never past the face's end; no other base pixel is on
 *   the hull (it does not straddle the outline). There are no `touch` seats.
 * - **aligned**: along its face the base sits exactly at the face's forward end (`tip`), rear end (`end`) or centre, on
 *   the mirror axis, at a held place on a long face at least SEAT_SNAP px from each end and from the centre, or where
 *   the owner put it (`owner`).
 * - **racks built in**: every edge seat leaves room for a missile rack set into the hull there (every rack pixel on the
 *   hull, clear of every ring and every other kit).
 * - **turrets**: every ring pixel on the hull, rings at least RING_GAP px apart, never under another kit.
 * - **mirror symmetry**: a mirrored pair's drawn kits are exact pixel mirrors about the hull's mirror line, for every gun.
 * - **outlines**: turret kits and rings keep the dark outline; edge bases, barrels and racks have none.
 * - **muzzle at the tip**: the muzzle (pivot + barrel along the gun + lateral across it) is on the top edge of the drawn
 *   barrel's top body row, within half a pixel of that row's middle.
 */

/** A mask from rows of '#' (opaque) and '.', the pivot given in pixel-edge coordinates. */
function rows(lines: readonly string[], pivot: readonly [number, number]): Mask {
  return { width: lines[0]!.length, height: lines.length, pivot, opaque: (x, y) => y >= 0 && y < lines.length && x >= 0 && x < lines[0]!.length && lines[y]![x] === '#' };
}

type Px = readonly [number, number];
const key = ([x, y]: Px): string => `${x},${y}`;
const OUTLINE = '#080d19';
const hex = (c: readonly number[]): string => `#${c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')}`;

describe('seating on hand-made hulls', () => {
  // A body with a nub on its right shoulder (the Kestrel's prong, small): the right wall runs rows 0-11, free above.
  const NUB = rows(
    [
      '.......#####....',
      '.......#####....',
      '.......#####....',
      '.......#####....',
      '.......#####....',
      '.......#####....',
      '.......#####....',
      '.###########....',
      '.###########....',
      '.###########....',
      '.###########....',
      '.###########....',
    ],
    [6, 6],
  );

  it('a side gun docks the long plate\'s wide edge on the wall at the nub\'s free tip; the hinge is on the middle of its outer edge', () => {
    const seat = findSeat(NUB, [7, -4], ['starboard', 'fore', 'port'], { inward: 'port' })!;
    expect(seat).toMatchObject({ on: 'starboard', align: 'tip', plate: 'long' });
    // The wall is column 11; the seam covers its top five rows, the plate's outer column is 12, the hinge on its outer
    // edge (column 13's left edge) at the middle row.
    expect(seat.at).toEqual([13 - 6, 2 - 6]);
    const f = seatFootprint(NUB, 'starboard', seat.at);
    expect(f.seam).toEqual([[11, 0], [11, 1], [11, 2], [11, 3], [11, 4]]);
    expect(f.body).toEqual([[12, 0], [12, 1], [12, 2], [12, 3], [12, 4]]);
    expect(f.seam).toHaveLength(SIDE_BASE.length);
    expect(f.body).toHaveLength((SIDE_BASE.depth - 1) * SIDE_BASE.length);
    expect(checkSeat(NUB, f)).toEqual({ flush: true, clear: true, rimClear: true, barrelClear: true, rackInside: true });
    // The rack set in there: RACK_SIDE deep from the wall, as long as the plate, centred on the joint row.
    expect(f.rack).toHaveLength(RACK_SIDE.depth * RACK_SIDE.length);
    expect(new Set(f.rack.map(([x]) => x))).toEqual(new Set([8, 9, 10, 11]));
  });

  it('port mirrors starboard; a fore seat lies on a forward face; the plates\' widths per hand', () => {
    const port = seatFootprint(NUB, 'port', [0, -4]);
    expect(port.seam).toEqual([[7, 0], [7, 1], [7, 2], [7, 3], [7, 4]]);
    expect(port.body.every(([x]) => x === 6)).toBe(true);
    expect(checkSeat(NUB, port)).toMatchObject({ flush: true, clear: true, rackInside: true });
    const fore = seatFootprint(NUB, 'fore', [3, -7]);
    expect(fore.seam).toEqual([[7, 0], [8, 0], [9, 0], [10, 0], [11, 0]]);
    expect(fore.body).toHaveLength(FORE_BASE.width * (FORE_BASE.depth - 1));
    expect(fore.rack).toHaveLength(RACK_FORE.width * RACK_FORE.depth);
    expect(checkSeat(NUB, fore)).toMatchObject({ flush: true, clear: true, rackInside: true });
    // Even-width plates (the centre hand) are centred on the hinge; the short plate drops the long one's end columns.
    const cols = (hand: SeatHand, plate: SeatPlate): number[] => seatFootprint(NUB, 'fore', [3, -7], hand, plate).seam.map(([x]) => x);
    expect(cols('centre', 'long')).toEqual([6, 7, 8, 9, 10, 11]);
    expect(cols('centre', 'short')).toEqual([7, 8, 9, 10]);
    expect(cols('centre', 'tip')).toEqual([8, 9]);
    expect(cols('left', 'short')).toEqual([8, 9, 10]);
    expect(cols('right', 'long')).toEqual([6, 7, 8, 9, 10]);
  });

  it('the short plate docks where the long one cannot: a wall three rows long', () => {
    const pod = rows(['..........', '...####...', '...####...', '...####...', '..........'], [5, 2]);
    expect(findSeat(pod, [3, 0], ['starboard'], { plate: 'long' })).toBeNull();
    const seat = findSeat(pod, [3, 0], ['starboard'], { plate: 'short' })!;
    expect(seat).toMatchObject({ on: 'starboard', plate: 'short', at: [3, 0] });
    const f = seatFootprint(pod, 'starboard', seat.at, 'left', 'short');
    expect(f.seam).toEqual([[6, 1], [6, 2], [6, 3]]);
    expect(checkSeat(pod, f)).toMatchObject({ flush: true, clear: true, rackInside: true });
  });

  it('the tip plate seats a centred gun on a needle nose too narrow for the short plate', () => {
    const needle = rows(['....##....', '....##....', '....##....', '....##....', '...####...', '...####...'], [5, 4]);
    expect(findSeat(needle, [0, -3], ['fore'], { hand: 'centre', plate: 'short' })).toBeNull();
    const seat = findSeat(needle, [0, -3], ['fore'], { hand: 'centre', plate: 'tip' })!;
    expect(seat).toMatchObject({ on: 'fore', plate: 'tip', align: 'axis', at: [0, -5] });
    const f = seatFootprint(needle, 'fore', seat.at, 'centre', 'tip');
    expect(f.seam).toEqual([[4, 0], [5, 0]]);
    expect(checkSeat(needle, f)).toMatchObject({ flush: true, clear: true, rackInside: true });
  });

  it('a base never straddles the outline or covers a corner; a rack never leaves the hull or covers what is reserved; nothing in reach is null', () => {
    expect(checkSeat(NUB, seatFootprint(NUB, 'starboard', [6, -4])).clear).toBe(false);
    // Past the face's end: the seam's top pixel would be in space (a corner contact).
    expect(checkSeat(NUB, seatFootprint(NUB, 'starboard', [7, -5])).flush).toBe(false);
    // A seat on the nub's outer wall whose rack would cover a reserved pixel goes to the next clean place on the wall.
    expect(findSeat(NUB, [7, -4], ['starboard'], { rackBlocked: new Set(['9,2']) })).toMatchObject({ on: 'starboard', align: 'end' });
    // A prong two pixels wide has no room for a rack four deep: no seat there.
    const thin = rows(['.....##.....', '.....##.....', '.....##.....', '.....##.....', '.....##.....', '.....##.....'], [6, 3]);
    expect(checkSeat(thin, seatFootprint(thin, 'starboard', [2, -1])).rackInside).toBe(false);
    expect(findSeat(thin, [2, -1], ['starboard'])).toBeNull();
    expect(findSeat(NUB, [40, 40], ['starboard'], { radius: 3 })).toBeNull();
  });

  it('a mirrored pair\'s masks: the seam holds where both sides are hull, the base clears either side', () => {
    const lopsided = rows(['##..', '###.', '####'], [2, 1]);
    const { hull, solid } = pairMasks(lopsided, 0);
    expect(hull.opaque(0, 0)).toBe(false);
    expect(solid.opaque(3, 0)).toBe(true);
    expect(hull.opaque(0, 2)).toBe(true);
  });
});

describe('seatHull on hand-made hulls: turrets inside, apart and mirrored, or a mirrored pair of side guns', () => {
  const rings = { ring: roundRing(11), wide: roundRing(12) };
  const point = (id: string, at: Px, mount: 'turret' | 'fixed' | 'port' | 'starboard'): PlannedPoint => ({ id, what: 'gun', at, mount, marked: at, placed: 'pair', moved: 0, solidity: 1 });
  const block = (w: number, h: number): Mask => rows(Array.from({ length: h }, () => '#'.repeat(w)), [w / 2, h / 2]);
  const plan = (mask: Mask, guns: PlannedPoint[]): HullPlan => ({ hull: 'hull.test', name: 'Test', cellPx: 2, shift: 0, axis: 0, mirrorScore: 1, symmetric: true, extent: { top: -mask.pivot[1], bottom: mask.height - mask.pivot[1], halfWidth: mask.width / 2 }, guns, mining: [], extras: [], remarks: [] });

  it('two turrets too close are moved apart: both 12 px rings wholly on the hull, at least RING_GAP apart, exact mirrors', () => {
    const wide = block(30, 14);
    const s = seatHull(plan(wide, [point('weapon-1', [-6, 0], 'turret'), point('weapon-2', [6, 0], 'turret')]), wide, rings);
    expect(s.converted).toBeUndefined();
    const [a, b] = s.guns;
    expect([a!.seat, b!.seat]).toEqual([{ on: 'top', hand: 'centre' }, { on: 'top', hand: 'centre' }]);
    expect(a!.at[0] + b!.at[0]).toBe(0);
    const ra = ringFootprint(wide, a!.at, 'centre', rings);
    const rb = ringFootprint(wide, b!.at, 'centre', rings);
    expect([...ra, ...rb].every(([x, y]) => wide.opaque(x, y))).toBe(true);
    const gap = Math.min(...ra.flatMap(([x1, y1]) => rb.map(([x2, y2]) => Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2)))));
    expect(gap).toBeGreaterThan(RING_GAP);
    expect(rb.map(key).sort()).toEqual(ra.map(([x, y]) => key([2 * wide.pivot[0] - 1 - x, y])).sort());
  });

  it('two turrets with no room for two rings, side by side or on the mirror line, become a mirrored port and starboard pair (ids kept)', () => {
    const small = block(14, 14);
    const s = seatHull(plan(small, [point('weapon-1', [-3, 0], 'turret'), point('weapon-2', [3, 0], 'turret')]), small, rings);
    expect(s.converted?.map((c) => [c.id, c.from, c.to])).toEqual([['weapon-1', 'turret', 'port'], ['weapon-2', 'turret', 'starboard']]);
    expect(s.guns.map((g) => [g.id, g.mount, g.seat.on])).toEqual([['weapon-1', 'port', 'port'], ['weapon-2', 'starboard', 'starboard']]);
    expect(s.guns[0]!.at[0] + s.guns[1]!.at[0]).toBe(0);
    for (const g of s.guns) expect(checkSeat(small, seatFootprint(small, g.seat.on as EdgeSeat, g.at))).toMatchObject({ flush: true, clear: true, rackInside: true });
  });
});

describe('every gun on every hull (the tracked content and art)', () => {
  const art = buildArt();
  const content = bundledContent();
  const registry: Record<string, Pick<RegistrySprite, 'size' | 'pivot' | 'anchors'>> = {};
  for (const [id, s] of art.sprites) registry[id] = { size: [s.raster.width, s.raster.height], pivot: s.pivot, anchors: s.anchors };
  const rings = ringShapes(art.sprites);
  interface PlanPoint { id: string; at: [number, number]; mount: string; placed: string; seat: KitSeat; seated?: { align: SeatAlign; compromise?: string } }
  interface PlanHull { hull: string; axis: number; symmetric: boolean; guns: PlanPoint[]; extras: PlanPoint[]; converted?: { id: string; from: string; to: string }[] }
  const plan = (JSON.parse(readFileSync('content/hardpoint-plan.json', 'utf8')) as { hulls: PlanHull[] }).hulls;
  const hulls = [...content.hulls.values()].filter((h) => h.slots.some((s) => s.type === 'weapon'));
  const maskOfHull = (h: (typeof hulls)[number]): Mask => unionMask([h.sprite, ...new Set(Object.values(h.spriteByModule))].map((id) => art.sprites.get(id)!).map((s) => maskOf(s.raster, s.pivot)));
  /** A part's opaque pixels placed with its pivot on `at` (hull raster coordinates). */
  const placed = (mask: Mask, part: KitPart | null, at: Px): Set<string> => {
    const out = new Set<string>();
    if (part === null) return out;
    const r = art.sprites.get(part.sprite)!.raster;
    for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) if (r.alpha(x, y) !== 0) out.add(key([at[0] + mask.pivot[0] + x - part.pivot[0], at[1] + mask.pivot[1] + y - part.pivot[1]]));
    return out;
  };
  const hand = (s: KitSeat): SeatHand => s.hand ?? 'left';
  const plate = (s: KitSeat): SeatPlate => s.plate ?? 'long';
  const footprint = (mask: Mask, q: PlanPoint) => seatFootprint(mask, q.seat.on as EdgeSeat, q.at, hand(q.seat), plate(q.seat));

  it('34 hulls (31, the Bell, the Murmur and the Vow, M7-ROSTER-02); every gun and extra spot has a seat its mount allows, in the plan and in content alike', () => {
    expect(hulls).toHaveLength(34);
    let points = 0;
    for (const h of hulls) {
      const p = plan.find((x) => x.hull === h.id)!;
      for (const s of [...h.slots.filter((x) => x.type === 'weapon'), ...h.extraMounts]) {
        const found = [...p.guns, ...p.extras].find((x) => x.id === s.id);
        // A main mount (M7-MAIN-GUNS, tools/art/main-mounts.ts) is on top. A new one is not in the plan (the main
        // mount tests check it); one promoted from an owner turret mark keeps the plan's place and seat unmoved.
        if (s.mount === 'main') {
          expect(s.seat!.on, `${h.id} ${s.id}`).toBe('top');
          if (found !== undefined) {
            expect(found.mount, `${h.id} ${s.id} promoted from a turret`).toBe('turret');
            expect([s.at, s.seat], `${h.id} ${s.id}`).toEqual([found.at, found.seat]);
          }
          points++;
          continue;
        }
        const q = found!;
        expect(s.seat, `${h.id} ${s.id}`).toEqual(q.seat);
        expect(s.at, `${h.id} ${s.id}`).toEqual(q.at);
        expect(s.mount, `${h.id} ${s.id}`).toBe(q.mount);
        if (s.mount === 'turret') expect(s.seat!.on).toBe('top');
        else {
          expect(s.seat!.on, `${h.id} ${s.id} (${s.mount}) is never left unseated`).not.toBe('top');
          expect(q.seated, `${h.id} ${s.id}`).toBeDefined();
        }
        points++;
      }
    }
    expect(points).toBeGreaterThanOrEqual(140);
  });

  it('every edge base lies flush along a full edge of a straight face and does not straddle it; the drawn base is exactly that plate', () => {
    let edges = 0;
    for (const h of hulls) {
      const mask = maskOfHull(h);
      const p = plan.find((x) => x.hull === h.id)!;
      for (const q of [...p.guns, ...p.extras]) {
        if (q.seat.on === 'top') continue;
        const on = q.seat.on as EdgeSeat;
        const f = footprint(mask, q);
        const c = checkSeat(mask, f);
        const what = `${h.id} ${q.id} ${on} at ${q.at.join(',')}`;
        expect(c.flush, `${what}: every seam pixel on the hull`).toBe(true);
        expect(c.clear, `${what}: no other base pixel on the hull`).toBe(true);
        // The seam lies on the outline along one face: the pixel beyond each seam pixel, outward, is off the hull.
        const out = ([x, y]: Px): Px => (on === 'fore' ? [x, y - 1] : on === 'starboard' ? [x + 1, y] : [x - 1, y]);
        expect(f.seam.every((px) => !mask.opaque(...out(px))), `${what}: seam on a face`).toBe(true);
        expect(f.seam).toHaveLength(f.body.length);
        if (q.seated!.compromise === undefined) {
          expect(c.rimClear, `${what}: not nested under a step`).toBe(true);
          expect(c.barrelClear, `${what}: barrel at rest off the hull`).toBe(true);
        }
        const want = new Set([...f.seam, ...f.body].map(key));
        for (const gun of GUN_KITS) {
          const k = seatedKit(registry, `kit.module.${gun}`, q.seat, q.mount);
          if (gun === 'missile-pod') continue; // its rack: next test
          expect(k.base?.sprite, `${what} ${gun}`).toMatch(new RegExp(`^kit\\.module\\.${gun}\\.base\\.`));
          expect([...placed(mask, k.base, q.at)].sort(), `${what} ${gun}`).toEqual([...want].sort());
        }
        edges++;
      }
    }
    expect(edges).toBeGreaterThanOrEqual(70);
  });

  it('a missile rack is built into the hull at every edge seat: the drawn rack is the footprint\'s rack, all of it on the hull, clear of rings and other kits', () => {
    let racks = 0;
    for (const h of hulls) {
      const mask = maskOfHull(h);
      const p = plan.find((x) => x.hull === h.id)!;
      const all = [...p.guns, ...p.extras];
      const ringPx = new Set(all.filter((q) => q.seat.on === 'top').flatMap((q) => ringFootprint(mask, q.at, hand(q.seat), rings)).map(key));
      for (const q of all) {
        if (q.seat.on === 'top') continue;
        const f = footprint(mask, q);
        const what = `${h.id} ${q.id}`;
        expect(checkSeat(mask, f).rackInside, `${what}: rack on the hull`).toBe(true);
        const k = seatedKit(registry, 'kit.module.missile-pod', q.seat, q.mount);
        expect(k.gun, what).toBeNull();
        expect(k.base?.sprite, what).toMatch(/^kit\.module\.missile-pod\.rack\./);
        expect([...placed(mask, k.base, q.at)].sort(), what).toEqual(f.rack.map(key).sort());
        expect(f.rack.some((px) => ringPx.has(key(px))), `${what}: rack clear of every ring`).toBe(false);
        for (const o of all) {
          if (o === q || o.seat.on === 'top') continue;
          const g = footprint(mask, o);
          const other = new Set([...g.seam, ...g.body, ...g.rack].map(key));
          expect(f.rack.some((px) => other.has(key(px))), `${what}: rack clear of ${o.id}`).toBe(false);
        }
        racks++;
      }
    }
    expect(racks).toBeGreaterThanOrEqual(70);
  });

  it('every turret ring is wholly inside the hull\'s outline, at least RING_GAP px from every other ring and under no edge kit', () => {
    let turrets = 0;
    for (const h of hulls) {
      const mask = maskOfHull(h);
      const p = plan.find((x) => x.hull === h.id)!;
      const all = [...p.guns, ...p.extras];
      const tops = all.filter((q) => q.seat.on === 'top');
      const edgePx = new Set(all.filter((q) => q.seat.on !== 'top').flatMap((q) => { const f = footprint(mask, q); return [...f.seam, ...f.body, ...f.barrel]; }).map(key));
      for (const [i, a] of tops.entries()) {
        const ra = ringFootprint(mask, a.at, hand(a.seat), rings);
        expect(ra.every(([x, y]) => mask.opaque(x, y)), `${h.id} ${a.id}: ring inside the hull`).toBe(true);
        expect(ra.some((px) => edgePx.has(key(px))), `${h.id} ${a.id}: under no edge kit`).toBe(false);
        for (const b of tops.slice(i + 1)) {
          const rb = ringFootprint(mask, b.at, hand(b.seat), rings);
          const gap = Math.min(...ra.flatMap(([x1, y1]) => rb.map(([x2, y2]) => Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2)))));
          expect(gap, `${h.id} ${a.id}/${b.id}: rings apart`).toBeGreaterThan(RING_GAP);
        }
        turrets++;
      }
    }
    expect(turrets).toBeGreaterThanOrEqual(60);
  });

  it('every edge base is aligned to its face: at its tip, its end, its exact centre, the axis, a held place clear of all three, or where the owner put it', () => {
    for (const h of hulls) {
      const mask = maskOfHull(h);
      const p = plan.find((x) => x.hull === h.id)!;
      for (const q of [...p.guns, ...p.extras]) {
        if (q.seat.on === 'top') continue;
        const on = q.seat.on as EdgeSeat;
        const pair = p.symmetric && q.placed === 'pair';
        const m = pair ? pairMasks(mask, p.axis) : { hull: mask, solid: mask };
        const f = footprint(mask, q);
        const what = `${h.id} ${q.id} (${q.seated!.align})`;
        let start: number;
        let size: number;
        let from: number;
        let to: number;
        if (on === 'fore') {
          const [, sy] = f.seam[0]!;
          const face = (x: number): boolean => m.hull.opaque(x, sy) && !m.solid.opaque(x, sy - 1);
          start = f.seam[0]![0];
          size = f.seam.length;
          from = start;
          to = start + size - 1;
          while (face(from - 1)) from--;
          while (face(to + 1)) to++;
        } else {
          const [sx] = f.seam[0]!;
          const dir = on === 'starboard' ? 1 : -1;
          const face = (y: number): boolean => m.hull.opaque(sx, y) && !m.solid.opaque(sx + dir, y);
          start = f.seam[0]![1];
          size = f.seam.length;
          from = start;
          to = start + size - 1;
          while (face(from - 1)) from--;
          while (face(to + 1)) to++;
        }
        // A mirrored pair's right-hand fore base is its partner's mirror: its ends swap.
        const swap = on === 'fore' && q.seat.hand === 'right';
        const before = swap ? to - (start + size - 1) : start - from;
        const after = swap ? start - from : to - (start + size - 1);
        expect(before, what).toBeGreaterThanOrEqual(0);
        expect(after, what).toBeGreaterThanOrEqual(0);
        switch (q.seated!.align) {
          case 'tip':
            expect(before, what).toBe(0);
            break;
          case 'end':
            expect(after, what).toBe(0);
            break;
          case 'centre':
            expect(before, what).toBe(after);
            break;
          case 'axis':
            // The even-width base centred on the axis: its seam's middle is the axis.
            expect(start + size / 2 - mask.pivot[0], what).toBe(p.axis);
            break;
          case 'held':
            expect(Math.min(before, after), what).toBeGreaterThanOrEqual(SEAT_SNAP);
            if ((before + after) % 2 === 0) expect(Math.abs(before - after) / 2, `${what}: not a pixel or two off the centre`).toBeGreaterThanOrEqual(SEAT_SNAP);
            break;
          case 'owner':
            expect((OWNER_SEATS as Record<string, Record<string, unknown>>)[h.id]?.[q.id], `${what}: an owner seat`).toBeDefined();
            break;
          default:
            throw new Error(`${what}: unknown alignment`);
        }
      }
    }
  });

  it('the owner\'s Kestrel (docs/design/hardpoints/gun-placer/owner-sends.json): a side gun on each nose prong\'s outer wall, mirrored on the owner\'s row, and one 12 px turret centred on the mirror line', () => {
    const kestrel = content.hulls.get('hull.union.kestrel')!;
    const p = plan.find((x) => x.hull === kestrel.id)!;
    expect(p.axis).toBe(0);
    const spot = (id: string) => [...kestrel.slots, ...kestrel.extraMounts].find((s) => s.id === id)!;
    const gun = spot('weapon-1');
    const left = spot('extra-1');
    const turret = spot('extra-2');
    expect([gun.mount, gun.seat]).toEqual(['fixed', { on: 'starboard' }]);
    expect([left.mount, left.seat]).toEqual(['port', { on: 'port' }]);
    // The owner's bases sit on rows -20..-16, centred on row -18 (the lead's check of the owner's sends): mirrored.
    expect(gun.at).toEqual([9, -18]);
    expect(left.at).toEqual([-9, -18]);
    const mask = maskOfHull(kestrel);
    for (const [s, on] of [[gun, 'starboard'], [left, 'port']] as const) {
      const f = seatFootprint(mask, on, s.at!);
      expect(f.seam.map(([, y]) => y - mask.pivot[1])).toEqual([-20, -19, -18, -17, -16]);
      expect(checkSeat(mask, f)).toMatchObject({ flush: true, clear: true, barrelClear: true, rackInside: true });
    }
    // The two prong guns are drawn as exact mirrors, for every gun.
    for (const g of GUN_KITS) {
      const draw = (s: typeof gun): string[] => {
        const k = seatedKit(registry, `kit.module.${g}`, s.seat, s.mount!);
        return [...placed(mask, k.base, s.at!), ...placed(mask, k.gun, s.at!)].sort();
      };
      expect(draw(gun), g).toEqual(draw(left).map((k) => k.split(',').map(Number) as [number, number]).map(([x, y]) => key([2 * mask.pivot[0] - 1 - x, y])).sort());
    }
    // One turret, its ring the even-width one centred on the mirror line (the owner's x -1 with an 11 px ring was
    // a pixel off-centre). From M7-MAIN-GUNS it is the Kestrel's main mount, built in, in the same place.
    expect([turret.mount, turret.at, turret.seat]).toEqual(['main', [0, 7], { on: 'top', hand: 'centre' }]);
    expect(seatedKit(registry, 'kit.module.autocannon', turret.seat, 'turret').base?.sprite).toBe(`${TURRET_RING}.wide`);
  });

  it('the owner\'s Hammerhead: missile racks built into both ends of the rear bar, flush with its outer edge, exact mirrors', () => {
    const hh = content.hulls.get('hull.union.hammerhead')!;
    const mask = maskOfHull(hh);
    const port = hh.extraMounts.find((e) => e.id === 'extra-3')!;
    const star = hh.extraMounts.find((e) => e.id === 'extra-4')!;
    expect([port.mount, port.seat, star.mount, star.seat]).toEqual(['port', { on: 'port' }, 'starboard', { on: 'starboard' }]);
    expect(port.at[0] + star.at[0]).toBe(0);
    expect(port.at[1]).toBe(star.at[1]);
    const draw = (s: typeof port): string[] => [...placed(mask, seatedKit(registry, 'kit.module.missile-pod', s.seat, s.mount).base, s.at)].sort();
    expect(draw(star)).toEqual(draw(port).map((k) => k.split(',').map(Number) as [number, number]).map(([x, y]) => key([2 * mask.pivot[0] - 1 - x, y])).sort());
    for (const [s, on] of [[port, 'port'], [star, 'starboard']] as const) {
      const f = seatFootprint(mask, on, s.at);
      // The bar's end wall (rows 42..54 from the pivot on the M7-SHIP-SCALE-HEAVY redraw) is thirteen rows; the rack is
      // centred on it, its outer column on the wall.
      expect(f.seam.map(([, y]) => y - mask.pivot[1])).toEqual([46, 47, 48, 49, 50]);
      expect(checkSeat(mask, f).rackInside).toBe(true);
    }
  });

  it('the owner\'s Meridian One (2026-12-07): the two nose guns are a mirrored pair of side guns on the nose\'s two flat side faces, not two turrets stacked on its tip', () => {
    const mo = content.hulls.get('hull.meridian.meridian-one')!;
    const mask = maskOfHull(mo);
    const port = mo.slots.find((s) => s.id === 'weapon-1')!;
    const star = mo.slots.find((s) => s.id === 'weapon-2')!;
    expect([port.mount, port.seat, port.at, star.mount, star.seat, star.at]).toEqual(['port', { on: 'port' }, [-16, -92], 'starboard', { on: 'starboard' }, [16, -92]]);
    // No turret is left on the hull (the two nose guns were its only turrets).
    expect([...mo.slots, ...mo.extraMounts].filter((s) => s.mount === 'turret')).toEqual([]);
    // Redrawn at 246 px (M7-SHIP-SCALE-CAPITAL): the same faces on the new spire, rows -94..-85, outline columns -15 and 14.
    for (const [s, on, col] of [[port, 'port', -15], [star, 'starboard', 14]] as const) {
      const f = seatFootprint(mask, on, s.at!);
      // The nose's widest run (rows -94..-85) is its flat side face; the long plate's seam on its outline column, at its front end.
      expect(f.seam.map(([x, y]) => [x - mask.pivot[0], y - mask.pivot[1]])).toEqual([-94, -93, -92, -91, -90].map((y) => [col, y]));
      expect(checkSeat(mask, f)).toMatchObject({ flush: true, clear: true, rimClear: true, barrelClear: true, rackInside: true });
    }
    for (const g of GUN_KITS) {
      const draw = (s: typeof port): string[] => {
        const k = seatedKit(registry, `kit.module.${g}`, s.seat, s.mount!);
        return [...placed(mask, k.base, s.at!), ...placed(mask, k.gun, s.at!)].sort();
      };
      expect(draw(star), g).toEqual(draw(port).map((k) => k.split(',').map(Number) as [number, number]).map(([x, y]) => key([2 * mask.pivot[0] - 1 - x, y])).sort());
    }
  });

  it('spots the rules could not keep as they were change mount kind, listed, ids and counts kept: turret pairs with no room for two rings become mirrored side guns, a lone side gun with no clean seat a centred turret', () => {
    const converted = Object.fromEntries(plan.filter((p) => p.converted !== undefined).map((p) => [p.hull, p.converted!.map((c) => [c.id, c.from, c.to])]));
    // The Reliquary's two extras (converted before M7-SHIP-SCALE-HEAVY) now land on the redrawn ring's side faces as
    // port and starboard guns by the plain rules: same ids, same kinds, nothing left to convert.
    expect(content.hulls.get('hull.meridian.reliquary')!.extraMounts.map((e) => [e.id, e.mount])).toEqual([['extra-1', 'port'], ['extra-2', 'starboard']]);
    expect(converted).toEqual({
      'hull.vela.needle': [['extra-1', 'turret', 'port'], ['extra-2', 'turret', 'starboard']],
      'hull.vela.lantern': [['extra-1', 'starboard', 'turret']],
    });
    // The Lantern's centred turret is its main mount from M7-MAIN-GUNS (a built-in slot, same place and seat).
    const promoted = (hull: string, id: string): boolean => content.hulls.get(hull)!.slots.some((x) => x.id === id && x.mount === 'main');
    for (const [hull, list] of Object.entries(converted)) {
      const h = content.hulls.get(hull)!;
      for (const [id, , to] of list) expect(promoted(hull, id!) ? 'turret' : h.extraMounts.find((e) => e.id === id)?.mount).toBe(to);
    }
    expect(promoted('hull.vela.lantern', 'extra-1')).toBe(true);
    const lantern = content.hulls.get('hull.vela.lantern')!.slots.find((e) => e.id === 'extra-1')!;
    expect([lantern.at![0], lantern.seat]).toEqual([0, { on: 'top', hand: 'centre' }]);
  });

  it('mirrored pairs are exact pixel mirrors: same seat, mirrored hinge, and the drawn kits (base, barrel at rest, rack) mirror for every gun', () => {
    let pairs = 0;
    for (const h of hulls) {
      const p = plan.find((x) => x.hull === h.id)!;
      const all = [...p.guns, ...p.extras];
      const mask = maskOfHull(h);
      const partners: [PlanPoint, PlanPoint][] = [];
      if (p.symmetric) {
        for (const a of all) for (const b of all) if (a.placed === 'pair' && b.placed === 'pair' && a.at[0] < b.at[0] && a.at[1] === b.at[1] && a.at[0] + b.at[0] === 2 * p.axis) partners.push([a, b]);
      } else {
        // On an asymmetric hull, two turrets or two fixed guns at one height are a local pair about their midpoint.
        for (const a of all) for (const b of all) if (a.at[0] < b.at[0] && a.at[1] === b.at[1] && a.mount === b.mount && (a.mount === 'turret' || a.mount === 'fixed')) partners.push([a, b]);
      }
      for (const [a, b] of partners) {
        const axis = p.symmetric ? p.axis : (a.at[0] + b.at[0]) / 2;
        const what = `${h.id} ${a.id}/${b.id}`;
        if (p.symmetric) {
          expect(a.seat.on === 'fore' ? 'fore' : a.seat.on === 'top' ? 'top' : 'side', what).toBe(b.seat.on === 'fore' ? 'fore' : b.seat.on === 'top' ? 'top' : 'side');
          if (a.seat.on === 'port') expect(b.seat.on, what).toBe('starboard');
          if (a.seat.on === 'fore') expect([a.seat.hand, b.seat.hand], what).toEqual([undefined, 'right']);
          // Turrets: a pair of even-width rings on an integer mirror line, a left and a right hand on a half-pixel one.
          if (a.seat.on === 'top') expect([a.seat.hand, b.seat.hand], what).toEqual(p.axis % 1 === 0 ? ['centre', 'centre'] : [undefined, 'right']);
          expect(a.seat.plate, what).toBe(b.seat.plate);
          expect(a.seated?.align, what).toBe(b.seated?.align);
        }
        if (!p.symmetric && a.seat.on !== b.seat.on) continue; // a fixed local pair may dock on different faces (reported).
        for (const gun of GUN_KITS) {
          const draw = (q: PlanPoint): Set<string> => {
            const k = seatedKit(registry, `kit.module.${gun}`, q.seat, q.mount);
            return new Set([...placed(mask, k.base, q.at), ...placed(mask, k.gun, q.at)]);
          };
          const left = draw(a);
          const right = draw(b);
          const mirrored = [...left].map((k) => k.split(',').map(Number) as [number, number]).map(([x, y]) => `${2 * (axis + mask.pivot[0]) - 1 - x},${y}`).sort();
          expect([...right].sort(), `${what} ${gun}`).toEqual(mirrored);
        }
        pairs++;
      }
    }
    expect(pairs).toBeGreaterThanOrEqual(50);
  });

  it('a lone gun on the mirror axis is centred on it exactly (its drawn kit is its own mirror)', () => {
    let lone = 0;
    for (const h of hulls) {
      const p = plan.find((x) => x.hull === h.id)!;
      if (!p.symmetric) continue;
      const mask = maskOfHull(h);
      for (const q of [...p.guns, ...p.extras]) {
        if (q.placed !== 'centre') continue;
        for (const gun of GUN_KITS) {
          const k = seatedKit(registry, `kit.module.${gun}`, q.seat, q.mount);
          const drawn = new Set([...placed(mask, k.base, q.at), ...placed(mask, k.gun, q.at)]);
          const mirrored = [...drawn].map((s) => s.split(',').map(Number) as [number, number]).map(([x, y]) => `${2 * (p.axis + mask.pivot[0]) - 1 - x},${y}`).sort();
          expect([...drawn].sort(), `${h.id} ${q.id} ${gun}`).toEqual(mirrored);
        }
        lone++;
      }
    }
    expect(lone).toBeGreaterThanOrEqual(8);
  });

  it('turret kits and rings keep the dark outline; edge bases, edge barrels and racks have none (the owner: "For the turrets an outline is good")', () => {
    const hasOutline = (id: string): boolean => {
      const r = art.sprites.get(id)!.raster;
      for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) if (r.alpha(x, y) !== 0 && hex(r.get(x, y)) === OUTLINE) return true;
      return false;
    };
    expect(hasOutline(TURRET_RING)).toBe(true);
    expect(hasOutline(`${TURRET_RING}.wide`)).toBe(true);
    let edgeParts = 0;
    for (const gun of GUN_KITS) {
      expect(hasOutline(`kit.module.${gun}`), gun).toBe(true);
      for (const id of [...art.sprites.keys()].filter((x) => x.startsWith(`kit.module.${gun}.base.`) || x.startsWith(`kit.module.${gun}.barrel`) || (x.startsWith(`kit.module.${gun}.rack.`) && !x.includes('.rack.top')))) {
        expect(hasOutline(id), id).toBe(false);
        edgeParts++;
      }
    }
    expect(edgeParts).toBeGreaterThanOrEqual(8 * 9);
  });

  it('every gun part\'s muzzle is at its drawn barrel tip, whatever the seat, hand and plate', () => {
    const seats: (KitSeat | undefined)[] = [undefined, { on: 'top' }, { on: 'top', hand: 'right' }, { on: 'top', hand: 'centre' }, { on: 'starboard' }, { on: 'port' }, { on: 'starboard', plate: 'short' }, { on: 'fore' }, { on: 'fore', hand: 'right' }, { on: 'fore', hand: 'centre' }, { on: 'fore', plate: 'short' }, { on: 'fore', hand: 'centre', plate: 'tip' }];
    let checked = 0;
    for (const gun of GUN_KITS) {
      for (const seat of seats) {
        for (const mount of ['turret', 'fixed']) {
          const k = seatedKit(registry, `kit.module.${gun}`, seat, mount);
          if (k.gun === null) continue;
          const r = art.sprites.get(k.gun.sprite)!.raster;
          // A mirrored pivot draws the same art one pixel over: its muzzle is measured on the art as drawn.
          const px = k.gun.pivot[0];
          const py = k.gun.pivot[1];
          const body = (x: number, y: number): boolean => r.alpha(x, y) !== 0 && hex(r.get(x, y)) !== OUTLINE;
          let top = -1;
          for (let y = 0; y < r.height && top < 0; y++) for (let x = 0; x < r.width; x++) if (body(x, y)) top = y;
          const cols = Array.from({ length: r.width }, (_, x) => x).filter((x) => body(x, top));
          const mid = (cols[0]! + cols[cols.length - 1]! + 1) / 2;
          const what = `${k.gun.sprite} ${JSON.stringify(seat)} ${mount}`;
          expect(py - k.barrel, `${what}: the muzzle on the tip row's top edge`).toBe(top);
          expect(Math.abs(px + k.lateral - mid), `${what}: within half a pixel of the tip's middle`).toBeLessThanOrEqual(0.5);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThanOrEqual(100);
  });
});

describe('seatedKit (src/render/weapon-mounts.ts), pure', () => {
  const s = (w: number, h: number, pivot: Px, muzzle?: Px): Pick<RegistrySprite, 'size' | 'pivot' | 'anchors'> => ({ size: [w, h], pivot, anchors: muzzle ? [{ id: 'muzzle', type: 'beam', x: muzzle[0], y: muzzle[1], layer: 50 }] : [] });
  const sprites = {
    'kit.module.gun': s(5, 9, [2, 7]),
    'kit.module.gun.wide': s(6, 9, [3, 7]),
    'kit.module.gun.barrel': s(5, 9, [2, 9], [0, -8]),
    'kit.module.gun.barrel.wide': s(6, 9, [3, 9], [0, -8]),
    'kit.module.gun.barrel.starboard': s(5, 9, [1, 9], [1, -8]),
    'kit.module.gun.barrel.port': s(5, 9, [4, 9], [-1, -8]),
    'kit.module.gun.base.starboard': s(2, 5, [2, 2]),
    'kit.module.gun.base.starboard.short': s(2, 3, [2, 1]),
    'kit.module.gun.base.port': s(2, 5, [0, 2]),
    'kit.module.gun.base.fore': s(5, 2, [2, 0]),
    'kit.module.gun.base.fore.short': s(3, 2, [1, 0]),
    'kit.module.gun.base.fore.wide': s(6, 2, [3, 0]),
    'kit.module.gun.base.fore.wide.tip': s(2, 2, [1, 0]),
    'kit.module.pod': s(5, 9, [2, 7]),
    'kit.module.pod.rack.starboard': s(5, 5, [5, 2]),
    'kit.module.pod.rack.starboard.short': s(4, 3, [4, 1]),
    'kit.module.pod.rack.fore': s(5, 5, [2, 0]),
    'kit.module.pod.rack.fore.wide': s(6, 5, [3, 0]),
    'kit.module.pod.rack.top': s(7, 7, [3, 3]),
    [TURRET_RING]: s(11, 11, [5, 5]),
    [`${TURRET_RING}.wide`]: s(12, 11, [6, 5]),
    'kit.module.plate': s(4, 4, [2, 2]),
  };

  it('no seat: the whole kit on its own pivot, on a ring if its mount is a turret (as before M6-HARDPOINTS-04)', () => {
    expect(seatedKit(sprites, 'kit.module.gun', undefined, 'turret')).toEqual({ base: { sprite: TURRET_RING, pivot: [5, 5], size: [11, 11] }, gun: { sprite: 'kit.module.gun', pivot: [2, 7], size: [5, 9] }, barrel: barrelLength({ pivot: [2, 7] }), lateral: 0 });
    expect(seatedKit(sprites, 'kit.module.gun', undefined, 'fixed').base).toBeNull();
    // A kit without the parts its seat needs (a plate) is drawn whole.
    expect(seatedKit(sprites, 'kit.module.plate', { on: 'starboard' }, 'starboard')).toMatchObject({ base: null, gun: { sprite: 'kit.module.plate' } });
  });

  it('a side seat: that side\'s base and edge-pivoted barrel, the muzzle from its anchor (lateral across the barrel); the short plate when the seat says so', () => {
    expect(seatedKit(sprites, 'kit.module.gun', { on: 'starboard' }, 'fixed')).toEqual({ base: { sprite: 'kit.module.gun.base.starboard', pivot: [2, 2], size: [2, 5] }, gun: { sprite: 'kit.module.gun.barrel.starboard', pivot: [1, 9], size: [5, 9] }, barrel: 8, lateral: 1 });
    expect(seatedKit(sprites, 'kit.module.gun', { on: 'port' }, 'port')).toMatchObject({ base: { sprite: 'kit.module.gun.base.port' }, gun: { sprite: 'kit.module.gun.barrel.port' }, lateral: -1 });
    expect(seatedKit(sprites, 'kit.module.gun', { on: 'starboard', plate: 'short' }, 'fixed').base?.sprite).toBe('kit.module.gun.base.starboard.short');
    // A kit with no short plate falls back to its long one.
    expect(seatedKit(sprites, 'kit.module.gun', { on: 'port', plate: 'short' }, 'port').base?.sprite).toBe('kit.module.gun.base.port');
  });

  it('a fore seat: right hand mirrors both pivots (and the lateral); centre hand takes the even-width parts; short and tip plates', () => {
    expect(seatedKit(sprites, 'kit.module.gun', { on: 'fore', hand: 'right' }, 'fixed')).toEqual({ base: { sprite: 'kit.module.gun.base.fore', pivot: [3, 0], size: [5, 2] }, gun: { sprite: 'kit.module.gun.barrel', pivot: [3, 9], size: [5, 9] }, barrel: 8, lateral: -0 });
    expect(seatedKit(sprites, 'kit.module.gun', { on: 'fore', hand: 'centre' }, 'fixed')).toMatchObject({ base: { sprite: 'kit.module.gun.base.fore.wide' }, gun: { sprite: 'kit.module.gun.barrel.wide' } });
    expect(seatedKit(sprites, 'kit.module.gun', { on: 'fore', plate: 'short' }, 'fixed').base?.sprite).toBe('kit.module.gun.base.fore.short');
    expect(seatedKit(sprites, 'kit.module.gun', { on: 'fore', hand: 'centre', plate: 'tip' }, 'fixed')).toMatchObject({ base: { sprite: 'kit.module.gun.base.fore.wide.tip' }, gun: { sprite: 'kit.module.gun.barrel.wide' } });
  });

  it('a turret keeps its ring and centred swivel; the centre hand takes the even-width ring and kit, the right hand mirrors the pivots', () => {
    expect(seatedKit(sprites, 'kit.module.gun', { on: 'top', hand: 'centre' }, 'turret')).toMatchObject({ base: { sprite: `${TURRET_RING}.wide` }, gun: { sprite: 'kit.module.gun.wide' } });
    expect(seatedKit(sprites, 'kit.module.gun', { on: 'top', hand: 'right' }, 'turret')).toMatchObject({ base: { sprite: TURRET_RING, pivot: [6, 5] }, gun: { sprite: 'kit.module.gun', pivot: [3, 7] } });
  });

  it('a missile rack is built in on any seat: the rack alone (no ring, nothing turns), for its side, hand and plate; the muzzle on the hardpoint', () => {
    expect(seatedKit(sprites, 'kit.module.pod', { on: 'starboard' }, 'starboard')).toEqual({ base: { sprite: 'kit.module.pod.rack.starboard', pivot: [5, 2], size: [5, 5] }, gun: null, barrel: 0, lateral: 0 });
    expect(seatedKit(sprites, 'kit.module.pod', { on: 'starboard', plate: 'short' }, 'starboard').base?.sprite).toBe('kit.module.pod.rack.starboard.short');
    expect(seatedKit(sprites, 'kit.module.pod', { on: 'fore', hand: 'right' }, 'fixed').base).toEqual({ sprite: 'kit.module.pod.rack.fore', pivot: [3, 0], size: [5, 5] });
    expect(seatedKit(sprites, 'kit.module.pod', { on: 'fore', hand: 'centre' }, 'fixed').base?.sprite).toBe('kit.module.pod.rack.fore.wide');
    expect(seatedKit(sprites, 'kit.module.pod', { on: 'top' }, 'turret')).toMatchObject({ base: { sprite: 'kit.module.pod.rack.top' }, gun: null });
    // A seat whose rack the kit lacks (the port rack here) draws the kit as a gun kit would: here, whole.
    expect(seatedKit(sprites, 'kit.module.pod', { on: 'port' }, 'port')).toMatchObject({ base: null, gun: { sprite: 'kit.module.pod' } });
  });
});
