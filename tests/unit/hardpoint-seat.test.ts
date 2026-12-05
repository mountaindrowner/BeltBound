import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import type { RegistrySprite } from '../../src/render/asset-registry.ts';
import { barrelLength } from '../../src/render/weapon-fx.ts';
import { seatedKit, type KitPart, type KitSeat } from '../../src/render/weapon-mounts.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { maskOf, unionMask, type Mask } from '../../tools/art/lib/hardpoint-plan.ts';
import { checkSeat, findSeat, FORE_BASE, pairMasks, SEAT_SNAP, seatFootprint, SIDE_BASE, type EdgeSeat, type SeatAlign, type SeatHand } from '../../tools/art/lib/hardpoint-seat.ts';
import { GUN_KITS, TURRET_RING } from '../../tools/art/lib/kit-parts.ts';

/**
 * M6-HARDPOINTS-04, "guns sit on the hull": every gun kit docks flush on its hull (tools/art/lib/hardpoint-seat.ts), its
 * barrel hinged at the base's hull-side corner, mirrored pairs exact mirrors. Definitions the tests hold:
 * - **touches**: the base's hull-side outline (its seam) lies on the hull's own outline pixels along the base's whole
 *   length (one shared dark line); a `touch` seat on an outline with no straight run has each seam pixel on the hull or
 *   right against it, at least one on it.
 * - **no overhang**: no pixel of the base's body lies on the hull (it does not straddle the outline), and no seam pixel
 *   lies over empty space (it does not hang off the face's end); its other outline pixels are off the hull, except where
 *   the plan says it nests under a step.
 * - **aligned**: along its face the base sits exactly at the face's forward end (`tip`), rear end (`end`) or centre, on
 *   the mirror axis, or (a long face) at its hardpoint's height at least SEAT_SNAP px from each end and from the centre.
 * - **muzzle at the tip**: the muzzle (pivot + barrel along the gun + lateral across it) is on the top edge of the drawn
 *   barrel's top body row, within half a pixel of that row's middle.
 */

/** A mask from rows of '#' (opaque) and '.', the pivot given in pixel-edge coordinates. */
function rows(lines: readonly string[], pivot: readonly [number, number]): Mask {
  return { width: lines[0]!.length, height: lines.length, pivot, opaque: (x, y) => y >= 0 && y < lines.length && x >= 0 && x < lines[0]!.length && lines[y]![x] === '#' };
}

type Px = readonly [number, number];
const key = ([x, y]: Px): string => `${x},${y}`;

describe('seating on a hand-made hull', () => {
  // A body with a nub on its right shoulder (the Kestrel's shape, small): the nub's right face runs rows 2-7, free above.
  const NUB = rows(
    [
      '..........##....',
      '..........##....',
      '..........##....',
      '..........##....',
      '..........##....',
      '..........##....',
      '..#########.....',
      '..#########.....',
      '..#########.....',
      '..#########.....',
    ],
    [6, 5],
  );

  it('a gun beside a nub docks at the nub\'s free tip, its seam on the nub\'s outline and its body clear; the hinge is the top-left corner', () => {
    const seat = findSeat(NUB, [6, -2], ['starboard', 'fore', 'port'], { inward: 'port' })!;
    expect(seat).toMatchObject({ on: 'starboard', align: 'tip' });
    // The face is column 11; the base's body starts one right of it, at the face's top row, and the hinge is its top-left corner.
    expect(seat.at).toEqual([12 - 6, 0 - 5]);
    const f = seatFootprint(NUB, 'starboard', seat.at);
    expect(f.seam).toEqual([[11, 0], [11, 1], [11, 2]]);
    expect(checkSeat(NUB, f)).toMatchObject({ flush: true, clear: true, rimClear: true });
    expect(f.body).toHaveLength(SIDE_BASE.depth * SIDE_BASE.length);
  });

  it('port mirrors starboard; a fore seat sits on a forward face with its hinge on the body\'s top edge', () => {
    const port = seatFootprint(NUB, 'port', [-4, 0]);
    // The hinge is the body's top-right corner: the body is the 3 columns left of it, the seam the column right of it.
    expect(port.body.map(([x]) => x).sort((a, b) => a - b)[0]).toBe(-4 + 6 - SIDE_BASE.depth);
    expect(port.seam[0]).toEqual([2, 5]);
    const fore = seatFootprint(NUB, 'fore', [-1, 1]);
    expect(fore.seam).toEqual([[4, 8], [5, 8], [6, 8]]);
    expect(fore.body).toHaveLength(FORE_BASE.width * FORE_BASE.depth);
    // The centre hand's body is even-width, centred on the hinge.
    const wide = seatFootprint(NUB, 'fore', [0, 1], 'centre');
    expect(wide.seam.map(([x]) => x)).toEqual([4, 5, 6, 7]);
  });

  it('a base never straddles the outline: a seat whose body would cover hull is refused, and nothing in reach is null', () => {
    expect(checkSeat(NUB, seatFootprint(NUB, 'starboard', [4, 0])).clear).toBe(false);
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

describe('every gun on every hull docks flush (the tracked content and art)', () => {
  const art = buildArt();
  const content = bundledContent();
  const registry: Record<string, Pick<RegistrySprite, 'size' | 'pivot' | 'anchors'>> = {};
  for (const [id, s] of art.sprites) registry[id] = { size: [s.raster.width, s.raster.height], pivot: s.pivot, anchors: s.anchors };
  interface PlanPoint { id: string; at: [number, number]; mount: string; placed: string; seat: KitSeat; seated?: { align: SeatAlign; compromise?: string } }
  const plan = (JSON.parse(readFileSync('content/hardpoint-plan.json', 'utf8')) as { hulls: { hull: string; axis: number; symmetric: boolean; guns: PlanPoint[]; extras: PlanPoint[] }[] }).hulls;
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

  it('31 hulls; every gun and extra spot has a seat its mount allows, in the plan and in content alike', () => {
    expect(hulls).toHaveLength(31);
    let points = 0;
    for (const h of hulls) {
      const p = plan.find((x) => x.hull === h.id)!;
      for (const s of [...h.slots.filter((x) => x.type === 'weapon'), ...h.extraMounts]) {
        const q = [...p.guns, ...p.extras].find((x) => x.id === s.id)!;
        expect(s.seat, `${h.id} ${s.id}`).toEqual(q.seat);
        expect(s.at, `${h.id} ${s.id}`).toEqual(q.at);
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

  it('every edge mount\'s base touches the hull along its whole seam and does not overhang; the drawn base is exactly that footprint', () => {
    let edges = 0;
    for (const h of hulls) {
      const mask = maskOfHull(h);
      const p = plan.find((x) => x.hull === h.id)!;
      for (const q of [...p.guns, ...p.extras]) {
        if (q.seat.on === 'top') continue;
        const on = q.seat.on as EdgeSeat;
        const f = seatFootprint(mask, on, q.at, hand(q.seat));
        const c = checkSeat(mask, f);
        const what = `${h.id} ${q.id} ${on} at ${q.at.join(',')}`;
        if (q.seated!.align === 'touch') expect(c.touching, `${what}: touching`).toBe(true);
        else expect(c.flush, `${what}: flush`).toBe(true);
        expect(c.clear, `${what}: no base pixel on the hull`).toBe(true);
        if (q.seated!.compromise === undefined) {
          expect(c.rimClear, `${what}: rim off the hull`).toBe(true);
          expect(c.barrelClear, `${what}: barrel at rest off the hull`).toBe(true);
        }
        // The art drawn there is that footprint, for every gun kit (all share it).
        const want = new Set([...f.seam, ...f.body, ...f.rim].map(key));
        for (const gun of GUN_KITS) {
          const k = seatedKit(registry, `kit.module.${gun}`, q.seat, q.mount);
          expect(k.base?.sprite, `${what} ${gun}`).toMatch(new RegExp(`^kit\\.module\\.${gun}\\.base\\.`));
          expect([...placed(mask, k.base, q.at)].sort(), `${what} ${gun}`).toEqual([...want].sort());
        }
        edges++;
      }
    }
    expect(edges).toBeGreaterThanOrEqual(70);
  });

  it('every edge base is aligned to its face: at its tip, its end, its exact centre, the axis, or a held place clear of all three', () => {
    for (const h of hulls) {
      const mask = maskOfHull(h);
      const p = plan.find((x) => x.hull === h.id)!;
      for (const q of [...p.guns, ...p.extras]) {
        if (q.seat.on === 'top' || q.seated!.align === 'touch') continue;
        const on = q.seat.on as EdgeSeat;
        const pair = p.symmetric && q.placed === 'pair';
        const m = pair ? pairMasks(mask, p.axis) : { hull: mask, solid: mask };
        const f = seatFootprint(mask, on, q.at, hand(q.seat));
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
          default:
            throw new Error(`${what}: unknown alignment`);
        }
      }
    }
  });

  it('the Kestrel\'s gun sits beside its starboard nub at the nub\'s tip, the hinge on the base\'s hull side (the owner\'s note)', () => {
    const kestrel = content.hulls.get('hull.union.kestrel')!;
    const gun = kestrel.slots.find((s) => s.id === 'weapon-1')!;
    expect(gun.seat).toEqual({ on: 'starboard' });
    const q = plan.find((x) => x.hull === kestrel.id)!.guns[0]!;
    expect(q.seated!.align).toBe('tip');
    const mask = maskOfHull(kestrel);
    const f = seatFootprint(mask, 'starboard', gun.at!);
    // The seam on the nub's right outline; the pixel above the seam's top is off the hull (the free tip), the base's
    // body to its right off it; the barrel runs up the nub side of the base.
    expect(f.seam.every(([x, y]) => mask.opaque(x, y))).toBe(true);
    expect(mask.opaque(f.seam[0]![0], f.seam[0]![1] - 1)).toBe(false);
    const k = seatedKit(registry, 'kit.module.autocannon', gun.seat, gun.mount!);
    expect(k.gun!.sprite).toBe('kit.module.autocannon.barrel.starboard');
    expect(k.gun!.pivot[0]).toBe(1);
  });

  it('mirrored pairs are exact pixel mirrors: same seat, mirrored hinge, and the drawn kits (base and barrel at rest) mirror for every gun', () => {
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
          expect(a.mount === 'turret' ? 'top' : a.seat.on === 'fore' ? 'fore' : 'side', what).toBe(b.mount === 'turret' ? 'top' : b.seat.on === 'fore' ? 'fore' : 'side');
          if (a.seat.on === 'port') expect(b.seat.on, what).toBe('starboard');
          if (a.seat.on === 'fore' || a.seat.on === 'top') expect([a.seat.hand, b.seat.hand], what).toEqual([undefined, 'right']);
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

  it('every gun part\'s muzzle is at its drawn barrel tip, whatever the seat and hand', () => {
    const outline = '#080d19';
    const hex = (c: readonly number[]): string => `#${c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    const seats: (KitSeat | undefined)[] = [undefined, { on: 'top' }, { on: 'top', hand: 'right' }, { on: 'top', hand: 'centre' }, { on: 'starboard' }, { on: 'port' }, { on: 'fore' }, { on: 'fore', hand: 'right' }, { on: 'fore', hand: 'centre' }];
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
          const body = (x: number, y: number): boolean => r.alpha(x, y) !== 0 && hex(r.get(x, y)) !== outline;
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
    'kit.module.gun.base.starboard': s(5, 5, [1, 1]),
    'kit.module.gun.base.port': s(5, 5, [4, 1]),
    'kit.module.gun.base.fore': s(5, 4, [2, 1]),
    'kit.module.gun.base.fore.wide': s(6, 4, [3, 1]),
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

  it('a side seat: that side\'s base and edge-pivoted barrel, the muzzle from its anchor (lateral across the barrel)', () => {
    expect(seatedKit(sprites, 'kit.module.gun', { on: 'starboard' }, 'fixed')).toEqual({ base: { sprite: 'kit.module.gun.base.starboard', pivot: [1, 1], size: [5, 5] }, gun: { sprite: 'kit.module.gun.barrel.starboard', pivot: [1, 9], size: [5, 9] }, barrel: 8, lateral: 1 });
    expect(seatedKit(sprites, 'kit.module.gun', { on: 'port' }, 'port')).toMatchObject({ base: { sprite: 'kit.module.gun.base.port' }, gun: { sprite: 'kit.module.gun.barrel.port' }, lateral: -1 });
  });

  it('a fore seat: right hand mirrors both pivots (and the lateral); centre hand takes the even-width parts', () => {
    expect(seatedKit(sprites, 'kit.module.gun', { on: 'fore', hand: 'right' }, 'fixed')).toEqual({ base: { sprite: 'kit.module.gun.base.fore', pivot: [3, 1], size: [5, 4] }, gun: { sprite: 'kit.module.gun.barrel', pivot: [3, 9], size: [5, 9] }, barrel: 8, lateral: -0 });
    expect(seatedKit(sprites, 'kit.module.gun', { on: 'fore', hand: 'centre' }, 'fixed')).toMatchObject({ base: { sprite: 'kit.module.gun.base.fore.wide' }, gun: { sprite: 'kit.module.gun.barrel.wide' } });
  });

  it('a turret keeps its ring and centred swivel; the centre hand takes the even-width ring and kit, the right hand mirrors the pivots', () => {
    expect(seatedKit(sprites, 'kit.module.gun', { on: 'top', hand: 'centre' }, 'turret')).toMatchObject({ base: { sprite: `${TURRET_RING}.wide` }, gun: { sprite: 'kit.module.gun.wide' } });
    expect(seatedKit(sprites, 'kit.module.gun', { on: 'top', hand: 'right' }, 'turret')).toMatchObject({ base: { sprite: TURRET_RING, pivot: [6, 5] }, gun: { sprite: 'kit.module.gun', pivot: [3, 7] } });
  });
});
