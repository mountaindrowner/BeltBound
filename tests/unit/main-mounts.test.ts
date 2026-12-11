import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { mainSlots, weaponGroup } from '../../src/domain/aim.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import type { Mask } from '../../tools/art/lib/hardpoint-plan.ts';
import { ringFootprint, roundRing, type RingShapes, type SeatHand } from '../../tools/art/lib/hardpoint-seat.ts';
import { BAND, mainCount, planMainMounts, type MainMountInput } from '../../tools/art/lib/main-mounts.ts';
import { rawContent } from '../integration/helpers.ts';

/**
 * Main mounts (M7-MAIN-GUNS; owner 2026-12-09: "main guns should always be mounted on top so that they can shoot from
 * every direction ... every ship should have like a middle section that is for main gun or main guns"). The placement
 * rule (tools/art/lib/main-mounts.ts) on small made-up hulls, then the tracked content: every hull's main mounts.
 */

type Px = readonly [number, number];
const key = (x: number, y: number): string => `${x},${y}`;
function rows(lines: readonly string[], pivot: readonly [number, number]): Mask {
  return { width: lines[0]!.length, height: lines.length, pivot, opaque: (x, y) => y >= 0 && y < lines.length && x >= 0 && x < lines[0]!.length && lines[y]![x] === '#' };
}
const RINGS: RingShapes = { ring: roundRing(11), wide: roundRing(12) };
/** A solid symmetric block `w` wide and `h` long, pivot at its centre. */
const block = (w: number, h: number): Mask => rows(Array.from({ length: h }, () => '#'.repeat(w)), [w / 2, h / 2]);
const box = (mask: Mask, at: Px, x0: number, y0: number, w: number, h: number): Px[] => {
  const out: Px[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.push([at[0] + mask.pivot[0] + x0 + x, at[1] + mask.pivot[1] + y0 + y]);
  return out;
};
function input(mask: Mask, over: Partial<MainMountInput> = {}): MainMountInput {
  return {
    mask,
    hullClass: 'S',
    symmetric: true,
    axis: 0,
    rings: RINGS,
    avoid: new Set(),
    signature: new Set(),
    floating: false,
    soft: new Set(),
    taken: new Set(),
    ringZone: new Set(),
    marks: [],
    // The seat is the ring's box; a gun at rest adds a barrel 2 px wide reaching 8 px forward.
    seatBox: (at: Px) => box(mask, at, -6, -6, 12, 12),
    gunBox: (at: Px) => [...box(mask, at, -6, -6, 12, 12), ...box(mask, at, -1, -14, 2, 8)],
    ...over,
  };
}
const ringOn = (mask: Mask, at: Px, hand: SeatHand): boolean => ringFootprint(mask, at, hand, RINGS).every(([x, y]) => mask.opaque(x, y));

describe('the placement rule (tools/art/lib/main-mounts.ts)', () => {
  it('one main on a small or medium hull, two on a heavy or capital one', () => {
    expect(['S', 'M', 'H', 'C'].map(mainCount)).toEqual([1, 1, 2, 2]);
  });

  it('one main: on the spine, at the mass centre in the middle section, the ring wholly on the hull', () => {
    const mask = block(24, 60);
    const plan = planMainMounts(input(mask));
    expect(plan.mains).toHaveLength(1);
    const [m] = plan.mains;
    expect(m).toMatchObject({ id: 'main-1', place: 'only', level: 'clean', promotes: null, seat: { on: 'top', hand: 'centre' } });
    expect(m!.at[0]).toBe(0);
    expect(m!.at[1]).toBe(plan.centre);
    expect(m!.at[1]).toBeGreaterThanOrEqual(plan.band[0]);
    expect(m!.at[1]).toBeLessThanOrEqual(plan.band[1]);
    expect(plan.band).toEqual([Math.round(-30 + BAND[0] * 60), Math.round(-30 + BAND[1] * 60)]);
    expect(ringOn(mask, m!.at, 'centre')).toBe(true);
  });

  it('two mains on a heavy hull: fore and aft of the centre on the spine, their rings apart', () => {
    const mask = block(24, 80);
    const plan = planMainMounts(input(mask, { hullClass: 'H' }));
    expect(plan.mains.map((m) => [m.id, m.place, m.at[0]])).toEqual([['main-1', 'fore', 0], ['main-2', 'aft', 0]]);
    const [fore, aft] = plan.mains;
    expect(fore!.at[1]).toBeLessThan(plan.centre);
    expect(aft!.at[1]).toBeGreaterThanOrEqual(plan.centre);
    const a = new Set(ringFootprint(mask, fore!.at, 'centre', RINGS).map(([x, y]) => key(x, y)));
    expect(ringFootprint(mask, aft!.at, 'centre', RINGS).some(([x, y]) => a.has(key(x, y)))).toBe(false);
    expect(plan.mains.every((m) => m.level === 'clean')).toBe(true);
  });

  it('keeps off the cockpit glass, other guns and a floating signature piece (with every gun at rest), and says nothing is wrong', () => {
    const mask = block(24, 60);
    const free = planMainMounts(input(mask)).mains[0]!.at;
    // Glass across the rows the ring would take.
    const glass = new Set<string>();
    for (let x = 0; x < 24; x++) glass.add(key(x, free[1] + 30));
    const offGlass = planMainMounts(input(mask, { avoid: glass })).mains[0]!;
    expect(offGlass.level).toBe('clean');
    expect(ringFootprint(mask, offGlass.at, 'centre', RINGS).some(([x, y]) => glass.has(key(x, y)))).toBe(false);
    // Another gun's base there instead.
    const onBase = planMainMounts(input(mask, { taken: glass })).mains[0]!;
    expect(ringFootprint(mask, onBase.at, 'centre', RINGS).some(([x, y]) => glass.has(key(x, y)))).toBe(false);
    // A floating stone just ahead of the free spot: the gun's barrel at rest must clear it too.
    const stone = new Set([key(12, free[1] + 30 - 10)]);
    const clearStone = planMainMounts(input(mask, { signature: stone, floating: true })).mains[0]!;
    expect(input(mask).gunBox(clearStone.at, 'centre').some(([x, y]) => stone.has(key(x, y)))).toBe(false);
    expect(clearStone.at).not.toEqual(free);
  });

  it('promotes an owner turret mark on the spine in place instead of adding a ring beside it', () => {
    const mask = block(24, 60);
    const target = planMainMounts(input(mask)).centre;
    const plan = planMainMounts(input(mask, { marks: [{ id: 'extra-2', kind: 'extra', at: [0, target + 3], hand: 'centre' }] }));
    expect(plan.mains[0]).toMatchObject({ promotes: { kind: 'extra', id: 'extra-2' }, at: [0, target + 3], seat: { on: 'top', hand: 'centre' } });
    expect(plan.remarks.join(' ')).toMatch(/extra spot extra-2.*becomes the main mount in place/);
    // A mark off the spine is not promoted.
    const off = planMainMounts(input(mask, { marks: [{ id: 'extra-1', kind: 'extra', at: [-7, target], hand: 'centre' }] }));
    expect(off.mains[0]!.promotes).toBeNull();
  });

  it('steps down and says so: a flat inlay under the seat only when nothing clean fits; a hull too narrow overhangs', () => {
    const mask = block(24, 60);
    // A flat seam down the whole spine: nothing clean, so the ring lies over it and the plan says how much.
    const seam = new Set<string>();
    for (let y = 0; y < 60; y++) seam.add(key(12, y));
    const inlaid = planMainMounts(input(mask, { signature: seam }));
    expect(inlaid.mains[0]).toMatchObject({ level: 'inlay' });
    expect(inlaid.mains[0]!.inlay).toBeGreaterThan(0);
    expect(inlaid.remarks.join(' ')).toMatch(/inlay/);
    // A hull 8 px wide: no ring fits on it, so it overhangs (counted).
    const narrow = planMainMounts(input(block(8, 60)));
    expect(narrow.mains[0]).toMatchObject({ level: 'overhang' });
    expect(narrow.mains[0]!.overhang).toBeGreaterThan(0);
    expect(narrow.remarks.join(' ')).toMatch(/overhangs the hull edge/);
  });

  it('is deterministic', () => {
    const mask = block(30, 90);
    expect(planMainMounts(input(mask, { hullClass: 'C' }))).toEqual(planMainMounts(input(mask, { hullClass: 'C' })));
  });
});

describe('the tracked main mounts (content/hulls.json, content/main-mounts.json)', () => {
  const content = bundledContent();
  const file = JSON.parse(readFileSync('content/main-mounts.json', 'utf8')) as { hulls: Record<string, { mounts: { id: string; at: [number, number]; promotes: { id: string } | null }[] }> };

  it('every hull has one main mount (S, M) or two (H, C), on top, with a full circle of fire, as main-mounts.json places them', () => {
    // 34 with the Quor Bell, the Morrow Murmur and the Klykk Vow (M7-ROSTER-02).
    expect(content.hulls.size).toBe(34);
    let two = 0;
    for (const h of content.hulls.values()) {
      const mains = h.slots.filter((s) => s.mount === 'main');
      expect(mains, h.id).toHaveLength(mainCount(h.class));
      if (mains.length === 2) two++;
      for (const s of mains) {
        expect(s.type, `${h.id} ${s.id}`).toBe('weapon');
        expect(s.seat?.on, `${h.id} ${s.id}`).toBe('top');
        expect(s.arcs, `${h.id} ${s.id}`).toEqual([{ centre: 0, width: 360 }]);
      }
      const entry = file.hulls[h.id]!;
      expect(entry.mounts.map((m) => [m.id, m.at]), h.id).toEqual(mains.map((s) => [s.id, s.at]).sort((a, b) => entry.mounts.findIndex((m) => m.id === a[0]) - entry.mounts.findIndex((m) => m.id === b[0])));
      // A promoted mark keeps its own id; a new ring is main-N. No promoted extra spot is still a spot.
      for (const m of entry.mounts) {
        expect(m.id === m.promotes?.id || (m.promotes === null && /^main-\d+$/.test(m.id)), `${h.id} ${m.id}`).toBe(true);
        expect(h.extraMounts.some((e) => e.id === m.id), `${h.id} ${m.id}`).toBe(false);
      }
    }
    expect(two).toBe([...content.hulls.values()].filter((h) => h.class === 'H' || h.class === 'C').length);
    expect(two).toBeGreaterThan(0);
  });

  it('the bindings: a one-main hull\'s main gun is centre (both side buttons fire it); a two-main hull\'s fore main is left, its aft main right', () => {
    const AC = 'module.weapon.autocannon-mk1';
    const fly = (hull: string): GameState => {
      const s = createNewGame(content);
      const mains = mainSlots(content, hull);
      const fit = Object.fromEntries(mains.map((slot, i) => [slot, `module-instance.${700 + i}`]));
      const modules = Object.fromEntries(mains.map((_, i) => [`module-instance.${700 + i}`, AC]));
      return { ...s, hullId: hull, fit, modules: { ...s.modules, ...modules }, openedSpots: [], spotFees: {}, fireModes: {} };
    };
    for (const h of content.hulls.values()) {
      const s = fly(h.id);
      const order = mainSlots(content, h.id);
      const ats = order.map((id) => h.slots.find((x) => x.id === id)!.at![1]);
      expect([...ats].sort((a, b) => a - b), h.id).toEqual(ats);
      const groups = shipStats(content, s).weapons.map((w) => [w.slot, weaponGroup(content, s, w)]);
      expect(Object.fromEntries(groups), h.id).toEqual(order.length === 1 ? { [order[0]!]: 'centre' } : { [order[0]!]: 'left', [order[1]!]: 'right' });
    }
  });

  it('content refuses a hull with the wrong number of main mounts, a main mount off the top, and a main rule that does not go all round', () => {
    type Raw = { hulls: { hulls: { id: string; class: string; slots: { id: string; type: string; mount?: string; seat?: { on: string } }[] }[] }; combat: { mounts: Record<string, { arcs: { centre: number; width: number }[]; tracks?: boolean }> } };
    const edited = (edit: (raw: Raw) => void): (() => unknown) => () => {
      const raw = structuredClone(rawContent()) as unknown as Raw;
      edit(raw);
      return loadContent(raw as never);
    };
    const small = (raw: Raw) => raw.hulls.hulls.find((h) => h.class === 'S')!;
    const big = (raw: Raw) => raw.hulls.hulls.find((h) => h.class === 'C')!;
    expect(edited(() => {})).not.toThrow();
    expect(edited((r) => { const h = small(r); h.slots = h.slots.filter((s) => s.mount !== 'main'); })).toThrow(/has 1 main mount, not 0/);
    expect(edited((r) => { const h = big(r); const m = h.slots.find((s) => s.mount === 'main')!; h.slots = h.slots.filter((s) => s.id !== m.id); })).toThrow(/has 2 main mounts, not 1/);
    expect(edited((r) => { const m = small(r).slots.find((s) => s.mount === 'main')!; m.seat = { on: 'port' }; })).toThrow(/main mount/);
    expect(edited((r) => { r.combat.mounts['main']!.arcs = [{ centre: 0, width: 180 }]; })).toThrow(/main mount covers all round/);
    expect(edited((r) => { r.combat.mounts['main']!.tracks = false; })).toThrow(/main mount covers all round/);
  });
});
