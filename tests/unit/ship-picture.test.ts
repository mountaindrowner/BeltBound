import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { aimWithin } from '../../src/domain/arc-set.ts';
import { hullOf } from '../../src/domain/extra-spots.ts';
import type { RegistrySprite } from '../../src/render/asset-registry.ts';
import { CUTTER_KIT, pictureBox, shipPicture, spotAt, type FitModules } from '../../src/render/ship-picture.ts';
import { clearRoom, spreadMarks } from '../../src/ui/ship-stage.ts';
import { buildArt } from '../../tools/art/lib/build.ts';

/**
 * The menus' picture of a ship (M6-UI-STATION): what is fitted is drawn on it, where flight draws it, for every hull with
 * every extra spot open. And the bay's layout sums: the ship's clear room, and markers that never sit on each other.
 */
const content = bundledContent();
const sprites = (buildArt().json.get('registry.json') as { sprites: Record<string, RegistrySprite> }).sprites;
const HULLS = [...content.hulls.values()];
const open = (id: string): ReturnType<typeof hullOf> => hullOf(content, id, content.hulls.get(id)!.extraMounts.map((e) => e.id));
/** A gun with a kit that a weapon spot of this mount takes: small ones for the edges and turrets, a big one for a main. */
const PULSE = 'module.weapon.pulse-laser-mk1';
const CANNON = 'module.weapon.autocannon-mk1';

describe('what is fitted is on the picture', () => {
  it.each(HULLS.map((h) => [h.id] as const))('%s: every weapon and cutter spot shows its part, touching its spot', (id) => {
    const hull = open(id);
    const spots = hull.slots.filter((s) => s.type === 'weapon' || s.type === 'mining');
    const fit: FitModules = Object.fromEntries(spots.map((s) => [s.id, s.type === 'mining' ? 'module.mining.laser-mk1' : PULSE]));
    const p = shipPicture(content, sprites, hull, fit);
    const meta = sprites[p.hull]!;
    for (const s of spots) {
      const at = spotAt(hull, meta, s.id);
      expect(at, `${s.id} has a place on the hull`).not.toBeNull();
      const mine = p.parts.filter((q) => q.slot === s.id);
      expect(mine.length, `${s.id} shows its part`).toBeGreaterThan(0);
      // Its art reaches the spot (within the two pixels a seat may shift it).
      const near = mine.some((q) => at![0] >= q.x - 2 && at![0] <= q.x + q.w + 2 && at![1] >= q.y - 2 && at![1] <= q.y + q.h + 2);
      expect(near, `${s.id}'s part is at its spot`).toBe(true);
    }
    // Whole pixels: nothing is turned or resampled.
    for (const q of p.parts) expect([q.x, q.y, q.w, q.h].every(Number.isInteger)).toBe(true);
  });

  it('a different gun is a different picture ("it’s still the same looking gun")', () => {
    const hull = hullOf(content, 'hull.ragline.jackal', []);
    const gun = (m: string): string[] => shipPicture(content, sprites, hull, { 'weapon-1': m }).parts.map((q) => q.sprite);
    expect(gun(PULSE)).not.toEqual(gun(CANNON));
    expect(shipPicture(content, sprites, hull, {}).parts).toEqual([]);
  });

  it('the Kestrel’s cargo rack changes the hull itself, and a cutter is drawn full size', () => {
    const hull = hullOf(content, 'hull.union.kestrel', []);
    const bare = shipPicture(content, sprites, hull, {});
    const rack = shipPicture(content, sprites, hull, { 'utility-1': 'module.utility.cargo-rack', 'mining-1': 'module.mining.laser-mk1' });
    expect(rack.hull).not.toBe(bare.hull);
    expect(rack.parts.map((q) => q.sprite)).toContain(CUTTER_KIT);
    const box = pictureBox(rack);
    for (const q of rack.parts) {
      expect(rack.pivot[1] + q.y).toBeGreaterThanOrEqual(box.y);
      expect(rack.pivot[0] + q.x + q.w).toBeLessThanOrEqual(box.x + box.w);
    }
  });
});

describe('the bay', () => {
  const bay = { left: 100, top: 50, right: 900, bottom: 450 };

  it('leaves the ship the room between the numbers, the tray and the row of spots', () => {
    const stats = { left: 110, top: 58, right: 250, bottom: 300 };
    const tray = { left: 600, top: 50, right: 900, bottom: 450 };
    const chips = { left: 108, top: 390, right: 590, bottom: 444, bar: true };
    expect(clearRoom(bay, [stats, chips])).toEqual({ x: 150, y: 0, w: 650, h: 340 });
    expect(clearRoom(bay, [stats, chips, tray])).toEqual({ x: 150, y: 0, w: 350, h: 340 });
    // Mirrored controls: the same room, the other way round; and a narrow row of spots is still a row.
    expect(clearRoom(bay, [{ left: 750, top: 58, right: 890, bottom: 300 }, { left: 100, top: 50, right: 400, bottom: 450 }, { ...chips, left: 410, right: 700 }])).toEqual({ x: 300, y: 0, w: 350, h: 340 });
    // Filters along the top, in the Hangar.
    expect(clearRoom(bay, [{ left: 108, top: 56, right: 892, bottom: 100, bar: true }])).toEqual({ x: 0, y: 50, w: 800, h: 350 });
    // Nothing shown takes nothing.
    expect(clearRoom(bay, [{ left: 0, top: 0, right: 0, bottom: 0 }])).toEqual({ x: 0, y: 0, w: 800, h: 400 });
  });

  it('keeps every marker clear of the others and inside the room, the same way every time', () => {
    const within = { left: 0, top: 0, right: 300, bottom: 260 };
    const crowd = Array.from({ length: 12 }, (_, i) => ({ x: 140 + (i % 3) * 12, y: 4 + Math.floor(i / 3) * 15 }));
    const out = spreadMarks(crowd, 42, within);
    expect(spreadMarks(crowd, 42, within)).toEqual(out);
    out.forEach((a, i) => {
      expect(a.x >= 0 && a.x <= 300 && a.y >= 0 && a.y <= 260).toBe(true);
      for (const b of out.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(36);
    });
    // Markers with room are not moved, and two on one point part.
    expect(spreadMarks([{ x: 10, y: 10 }, { x: 100, y: 10 }], 42)).toEqual([{ x: 10, y: 10 }, { x: 100, y: 10 }]);
    const [a, b] = spreadMarks([{ x: 50, y: 50 }, { x: 50, y: 50 }], 42);
    expect(b!.x - a!.x).toBeCloseTo(42);
  });
});

describe('at rest', () => {
  it('every gun on every hull points dead ahead, so no picture needs turning', () => {
    let guns = 0;
    for (const h of HULLS) {
      for (const s of open(h.id).slots) {
        if (s.type !== 'weapon' || s.mount === undefined) continue;
        expect(aimWithin(s.arcs ?? content.combat.mounts[s.mount].arcs, 0), `${h.id} ${s.id}`).toBe(0);
        guns++;
      }
    }
    expect(guns).toBeGreaterThan(200);
  });
});
