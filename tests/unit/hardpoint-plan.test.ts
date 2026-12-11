import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { applyAnchors, computePlan, formatJson, MARKS_PATH, PLAN_PATH, plannedHulls, readMarks, recipePath, spotSize, UNMARKED_MINING_KEPT, type applyPlan, type ClassSizes } from '../../tools/art/hardpoint-plan.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { INTERIOR_SOLIDITY, maskOf, mirrorAxis, mountKind, nearest, noteShift, onHull, planHull, solidity, SYMMETRIC_SCORE, unionMask, type Mask, type OwnerHullMarks } from '../../tools/art/lib/hardpoint-plan.ts';

/**
 * M6-HARDPOINTS-01: the owner's Hardpoint Grid marks become the hull hardpoints (tools/art/hardpoint-plan.ts and its
 * rules in tools/art/lib/hardpoint-plan.ts). The rules on small hand-made hulls, then the tracked plan, content and art
 * against a fresh run over the real marks and sprites.
 */

/** A mask from rows of '#' (opaque) and '.', the pivot given in pixel-edge coordinates. */
function rows(lines: readonly string[], pivot: readonly [number, number]): Mask {
  return {
    width: lines[0]!.length,
    height: lines.length,
    pivot,
    opaque: (x, y) => y >= 0 && y < lines.length && x >= 0 && x < lines[0]!.length && lines[y]![x] === '#',
  };
}

/** A symmetric 20×24 hull: a narrow nose, a broad solid body, two thin wings. Pivot at its centre (10, 12). */
const SHIP = rows(
  [
    '........####........',
    '........####........',
    '.......######.......',
    '.......######.......',
    '......########......',
    '......########......',
    '.....##########.....',
    '.....##########.....',
    '..################..',
    '.##################.',
    '####################',
    '####################',
    '####################',
    '####################',
    '.##################.',
    '..################..',
    '....############....',
    '....############....',
    '....############....',
    '....############....',
    '....############....',
    '....############....',
    '.....##########.....',
    '.....##########.....',
  ],
  [10, 12],
);

const marks = (cells: OwnerHullMarks['cells'], note = '', cellPx = 2): OwnerHullMarks => ({ hull: 'hull.test.ship', name: 'Test', cellPx, note, cells });

describe('the note shift', () => {
  it('reads a direction and a number; "2 to 3" and "3 or 4" are 3; no direction or no verb is no shift', () => {
    expect(noteShift('')).toBe(0);
    expect(noteShift('Shift everything 2 to 3 pixels to the right')).toBe(3);
    expect(noteShift('needs to move three or four to the left')).toBe(-3);
    expect(noteShift('shift 2 right')).toBe(2);
    expect(noteShift('nudge one left')).toBe(-1);
    expect(noteShift('the right wing looks good')).toBe(0);
    expect(noteShift('shift it a bit')).toBe(0);
  });
});

describe('the mask rules', () => {
  it('finds the mirror axis of a symmetric hull (score 1) and of a lopsided one (score under the symmetric mark)', () => {
    expect(mirrorAxis(SHIP)).toEqual({ axis: 0, score: 1 });
    const lopsided = rows(['######....', '######....', '##########', '######....'], [5, 2]);
    expect(mirrorAxis(lopsided).score).toBeLessThan(SYMMETRIC_SCORE);
    // An odd-width hull mirrors about a half pixel.
    expect(mirrorAxis(rows(['.###.', '#####', '#####'], [2, 1])).axis).toBe(0.5);
  });

  it('solidity, on-hull and the nearest solid point are measured on whole pixels, deterministically', () => {
    expect(solidity(SHIP, [0, 0])).toBe(1);
    expect(solidity(SHIP, [-10, -12])).toBe(0);
    expect(onHull(SHIP, [0, 0])).toBe(true);
    expect(onHull(SHIP, [-9, -12])).toBe(false);
    // The nearest point to an off-hull tap that is on the hull, the same every time.
    const a = nearest([-9, -4], 8, (q) => onHull(SHIP, q));
    expect(a).not.toBeNull();
    expect(onHull(SHIP, a!)).toBe(true);
    expect(nearest([-9, -4], 8, (q) => onHull(SHIP, q))).toEqual(a);
    expect(nearest([100, 100], 3, (q) => onHull(SHIP, q))).toBeNull();
  });

  it('the mount rule: solid interior is a turret, the nose on the axis is fixed, the outline is port or starboard by side', () => {
    const extent = { top: -12, bottom: 12, halfWidth: 10 };
    expect(solidity(SHIP, [0, 1])).toBeGreaterThanOrEqual(INTERIOR_SOLIDITY);
    expect(mountKind(SHIP, [0, 1], 0, extent)).toBe('turret');
    expect(mountKind(SHIP, [0, -10], 0, extent)).toBe('fixed');
    expect(mountKind(SHIP, [-8, -1], 0, extent)).toBe('port');
    expect(mountKind(SHIP, [8, -1], 0, extent)).toBe('starboard');
  });
});

describe('planning a hull', () => {
  it('a symmetric hull: near-mirror marks become an exact pair, a mark by the axis goes on it, ids front to back, port first', () => {
    const plan = planHull(marks([
      { cx: 1, cy: 5, what: 'gun', at: [-8, -1] },
      { cx: 8, cy: 5, what: 'gun', at: [6, 0] },
      { cx: 5, cy: 2, what: 'gun', at: [1, -9] },
      { cx: 5, cy: 6, what: 'extra', at: [-1, 4] },
    ]), SHIP);
    expect(plan.symmetric).toBe(true);
    const [nose, port, starboard] = plan.guns;
    expect(nose).toMatchObject({ id: 'weapon-1', placed: 'centre', mount: 'fixed' });
    expect(nose!.at[0]).toBe(0);
    expect(port).toMatchObject({ id: 'weapon-2', placed: 'pair', mount: 'port' });
    expect(starboard).toMatchObject({ id: 'weapon-3', placed: 'pair', mount: 'starboard' });
    expect(starboard!.at).toEqual([-port!.at[0], port!.at[1]]);
    expect(plan.extras).toEqual([expect.objectContaining({ id: 'extra-1', placed: 'centre', mount: 'turret', at: [0, 4] })]);
    for (const p of [...plan.guns, ...plan.extras]) expect(onHull(SHIP, p.at), p.id).toBe(true);
    expect(plan.remarks.some((r) => r.includes('off mirroring'))).toBe(true);
    // The same marks plan the same way every time.
    expect(planHull(marks([
      { cx: 1, cy: 5, what: 'gun', at: [-8, -1] },
      { cx: 8, cy: 5, what: 'gun', at: [6, 0] },
      { cx: 5, cy: 2, what: 'gun', at: [1, -9] },
      { cx: 5, cy: 6, what: 'extra', at: [-1, 4] },
    ]), SHIP)).toEqual(plan);
  });

  it('a pair too close for two kits is spread to the minimum gap; the note shift moves every tap first', () => {
    const close = planHull(marks([{ cx: 4, cy: 6, what: 'gun', at: [-1, 2] }, { cx: 5, cy: 6, what: 'gun', at: [1, 2] }]), SHIP);
    expect(close.guns.map((g) => g.at[0])).toEqual([-4, 4]);
    expect(close.remarks.some((r) => r.includes('spread'))).toBe(true);
    const shifted = planHull(marks([{ cx: 1, cy: 6, what: 'gun', at: [-9, 3] }], 'shift 3 right'), SHIP);
    expect(shifted.shift).toBe(3);
    expect(shifted.guns[0]!.marked).toEqual([-6, 3]);
  });

  it('an asymmetric hull keeps the owner layout: no pairing, each mark only moved onto solid hull', () => {
    const lopsided = rows(['############........', '############........', '####################', '####################', '############........', '############........'], [10, 3]);
    const plan = planHull(marks([{ cx: 1, cy: 1, what: 'gun', at: [-8, -1] }, { cx: 7, cy: 1, what: 'gun', at: [5, 0] }]), lopsided);
    expect(plan.symmetric).toBe(false);
    expect(plan.guns.map((g) => g.placed)).toEqual(['as-placed', 'as-placed']);
    // The first is on solid hull and stays; the second, on the thin bar, moves the least it can onto solid hull.
    expect(plan.guns.map((g) => g.at)).toEqual([[-8, -1], [2, 0]]);
    expect(plan.guns[1]!.moved).toBe(3);
  });
});

describe('the tracked plan, content and art agree with the marks (M6-HARDPOINTS-01)', () => {
  let art: ReturnType<typeof buildArt> | null = null;
  const built = (): ReturnType<typeof buildArt> => (art ??= buildArt());
  const content = bundledContent();
  const sizes = (JSON.parse(readFileSync('content/combat.json', 'utf8')) as { sizes: ClassSizes }).sizes;

  it('re-planning from the marks and the compiled sprites gives the tracked plan, content/hulls.json and the recipe anchors', { timeout: 60_000 }, () => {
    const a = built();
    expect(a.errors).toEqual([]);
    // The owner's marks for the 31 hulls of 2026-12-05 (untouched), then the agent-placed marks for hulls added since
    // (docs/design/hardpoints/new-hulls, one file per ship, sorted by file name; candidate).
    expect((JSON.parse(readFileSync(MARKS_PATH, 'utf8')) as { hulls: OwnerHullMarks[] }).hulls).toHaveLength(31);
    const ownerMarks = readMarks();
    const hulls = (JSON.parse(readFileSync('content/hulls.json', 'utf8')) as { hulls: Parameters<typeof applyPlan>[0] }).hulls;
    const errors: string[] = [];
    const plan = computePlan(ownerMarks, hulls, a.sprites, errors);
    expect(errors).toEqual([]);
    expect(formatJson(plan)).toBe(readFileSync(PLAN_PATH, 'utf8'));
    // The plan's hardpoints, with the main mounts on top (M7-MAIN-GUNS, content/main-mounts.json).
    expect(plannedHulls(hulls, plan, sizes)).toEqual(hulls);
    for (const p of plan.hulls) {
      const recipe = readFileSync(recipePath(p.hull), 'utf8');
      expect(applyAnchors(recipe, p), p.hull).toBe(recipe);
    }
    // Every hull with guns was marked; the one kept-mining exception is named.
    expect(plan.hulls).toHaveLength(34);
    expect(ownerMarks.slice(31).map((m) => m.hull)).toEqual(['hull.quor.bell', 'hull.morrow.murmur', 'hull.klykk.vow']);
    expect(Object.keys(UNMARKED_MINING_KEPT)).toEqual(['hull.union.mule']);
  });

  it('every mining emitter and turret extra spot sits on solid hull art (an edge spot docks beside it, M6-HARDPOINTS-04), each on its recipe anchor', { timeout: 60_000 }, () => {
    const a = built();
    let checked = 0;
    for (const hull of content.hulls.values()) {
      const sprites = [hull.sprite, ...new Set(Object.values(hull.spriteByModule))].map((id) => a.sprites.get(id)!);
      const mask = unionMask(sprites.map((s) => maskOf(s.raster, s.pivot)));
      // The bare hull's recipe anchors (a composite keeps only its gun and extra-spot anchors).
      const anchors = (a.sprites.get(hull.id) ?? a.sprites.get(hull.sprite)!).anchors;
      for (const slot of hull.slots.filter((s) => s.type === 'mining')) {
        expect(slot.at, `${hull.id} ${slot.id}`).toBeDefined();
        expect(onHull(mask, slot.at!), `${hull.id} ${slot.id} at ${slot.at!.join(',')}`).toBe(true);
        expect(anchors.find((x) => x.id === slot.id), `${hull.id} ${slot.id} anchor`).toMatchObject({ type: 'mining', x: slot.at![0], y: slot.at![1] });
        checked++;
      }
      for (const e of hull.extraMounts) {
        // A turret spot swivels on the deck; an edge spot's point is its seated barrel's hinge, beside the hull (tests/unit/hardpoint-seat.test.ts).
        expect(e.seat, `${hull.id} ${e.id} seat`).toBeDefined();
        if (e.seat!.on === 'top') expect(onHull(mask, e.at), `${hull.id} ${e.id} at ${e.at.join(',')}`).toBe(true);
        expect(anchors.find((x) => x.id === e.id), `${hull.id} ${e.id} anchor`).toMatchObject({ x: e.at[0], y: e.at[1] });
        // Sized for the hull's class: what its own weapon slots take (content/combat.json sizes).
        expect(e.size).toBe(spotSize(sizes, hull.class));
        checked++;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(100);
  });

  it('the spot size is the largest the class takes; an unknown class is an error', () => {
    expect(['S', 'M', 'H', 'C'].map((c) => spotSize(sizes, c))).toEqual(['S', 'M', 'L', 'L']);
    expect(() => spotSize(sizes, 'X')).toThrow(/no module sizes/);
  });
});
