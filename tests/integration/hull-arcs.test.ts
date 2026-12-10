import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { gunArcs } from '../../src/content/hull-arcs.ts';
import { loadContent } from '../../src/content/load.ts';
import { cutterBears, miningEmitters } from '../../src/domain/arcs.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import { castArcs, hardpointArcs } from '../../tools/art/lib/hull-arcs.ts';
import { rawContent } from './helpers.ts';

/**
 * M6-COMBAT-05: guns (and the mining emitter) reach as far as their line of fire clears the hull. The arcs are cast
 * from the compiled hull art by tools/art/hull-arcs.ts into content/hull-arcs.json (npm run validate:content checks the
 * file still matches the art); the loader checks them against the hulls and widens each mount's base arcs with them,
 * inside the mount's cap.
 */

const content = bundledContent();

type Sprite = Parameters<typeof castArcs>[0][number];
/** A plain opaque rectangle `w` by `h` with its pivot in the middle, and these anchors. */
function slab(w: number, h: number, anchors: Sprite['anchors'] = []): Sprite {
  const raster = { width: w, height: h, alpha: (x: number, y: number): number => (x >= 0 && y >= 0 && x < w && y < h ? 255 : 0) };
  return { raster: raster as unknown as Sprite['raster'], pivot: [w / 2, h / 2], anchors };
}

type Raw = ReturnType<typeof rawContent> & { hullArcs: { hulls: Record<string, { guns: Record<string, { at: number[]; clear: { centre: number; width: number }[] }>; mining?: Record<string, { at: number[]; clear: { centre: number; width: number }[] }>; extras?: Record<string, { at: number[]; clear: { centre: number; width: number }[] }> }> } };

describe('hull-cast gun arcs (M6-COMBAT-05)', () => {
  it('casts a hardpoint\'s reach from the hull: open water ahead of a gun on the bow edge, the hull behind it', () => {
    // A gun on the middle of the top edge of a 40 by 10 slab: everything ahead and off to either side, nothing astern.
    const hull = [slab(40, 10)];
    const rim = castArcs(hull, [0, -5], false);
    expect(rim.clear).toHaveLength(1);
    const reach = rim.clear[0]!;
    expect(reach.centre).toBe(0);
    expect(reach.width).toBeGreaterThanOrEqual(150);
    expect(reach.width).toBeLessThanOrEqual(200);
    // Deterministic: the same art casts the same arcs.
    expect(castArcs(hull, [0, -5], false)).toEqual(rim);
    // A turret raised over the hull fires all round, except through its own engine's plume (an exhaust astern).
    expect(castArcs(hull, [0, 0], true).clear).toEqual([{ centre: 0, width: 360 }]);
    const engined = [slab(40, 10, [{ id: 'exhaust-1', type: 'exhaust', x: 0, y: 5 } as Sprite['anchors'][number]])];
    const turret = hardpointArcs(engined, [0, 0], 'turret', [{ centre: 0, width: 360 }]);
    expect(turret.raised).toBe(true);
    expect(turret.clear.some((a) => Math.abs(a.centre) === 180 && a.width > 0)).toBe(false);
    // A gun buried in the middle of the slab cannot see past it from the rim: it stands raised on a barbette instead.
    const buried = hardpointArcs([slab(80, 40)], [0, 0], 'fixed', [{ centre: 0, width: 180 }]);
    expect(buried.raised).toBe(true);
  });

  it('widens each gun to where its hull is clear, inside its mount\'s cap, never losing its base arcs', () => {
    const rules = content.combat;
    // The caps: a fixed gun gimbals at most 180° forward; a side gun covers its flank and round past the nose and stern;
    // a turret on top of the ship fires in any direction (M6-HARDPOINTS-01, the owner: "guns on top or in the center or
    // on solid parts of the ship ... are meant to be able to shoot in any direction").
    expect(rules.mounts.fixed.cap).toEqual([{ centre: 0, width: 180 }]);
    expect(rules.mounts.port.cap).toEqual([{ centre: -90, width: 300 }]);
    expect(rules.mounts.turret.cap).toEqual([{ centre: 0, width: 360 }]);
    expect(rules.mounts.turret.arcs).toEqual([{ centre: 0, width: 360 }]);
    expect(content.hulls.get('hull.helix.bastion')!.slots.find((s) => s.id === 'weapon-1')!.arcs).toEqual([{ centre: 0, width: 360 }]);
    // Clear all round: the cap. Clear nowhere: the base arcs (M6-COMBAT-01's).
    expect(gunArcs(rules, 'fixed', [{ centre: 0, width: 360 }])).toEqual([{ centre: 0, width: 180 }]);
    expect(gunArcs(rules, 'fixed', [])).toEqual(rules.mounts.fixed.arcs);
    // Kinds without a cap (a hostile broadside, a creature) keep their arcs.
    const byCentre = (l: readonly { centre: number; width: number }[]): { centre: number; width: number }[] => [...l].sort((a, b) => a.centre - b.centre);
    expect(byCentre(gunArcs(rules, 'broadside', [{ centre: 0, width: 360 }]))).toEqual(byCentre(rules.mounts.broadside.arcs));
    // Every hull gun covers at least its kind's base arcs and stays inside its cap; every gun reaches dead ahead.
    let guns = 0;
    for (const hull of content.hulls.values()) {
      for (const slot of hull.slots) {
        if (slot.type !== 'weapon') continue;
        guns++;
        const mount = rules.mounts[slot.mount!];
        expect(slot.arcs, `${hull.id} ${slot.id}`).toBeDefined();
        for (const a of mount.arcs) for (const d of [-a.width / 2, 0, a.width / 2]) expect(slot.arcs!.some((x) => Math.abs((((a.centre + d - x.centre) % 360) + 540) % 360 - 180) <= x.width / 2 + 1e-6), `${hull.id} ${slot.id} ${a.centre + d}`).toBe(true);
      }
    }
    expect(guns).toBeGreaterThanOrEqual(60);
    // The Kestrel's fixed gun sits starboard of its nose: it now gimbals round to dead abeam to starboard and 54° to port (seated flush on the starboard nose prong's outer wall, M6-HARDPOINTS-05).
    const kestrel = content.hulls.get('hull.union.kestrel')!;
    expect(kestrel.slots.find((s) => s.id === 'weapon-1')!.arcs).toEqual([{ centre: 18, width: 144 }]);
    // A fitted gun carries its hardpoint's arcs into the simulation: the starting gun is on the Kestrel's main mount
    // (M7-MAIN-GUNS), all round.
    expect(shipStats(content, createNewGame(content)).weapons.map((w) => [w.slot, w.arcs])).toEqual([['extra-2', [{ centre: 0, width: 360 }]]]);
    // Hostiles fly hulls by the same rule: a fixed-gun raider on a Jackal (whose guns the owner put on its starboard
    // flank, M6-HARDPOINTS-01) gimbals round to starboard as far as that flank clears, and keeps its base 20° to port.
    expect(content.enemies.get('enemy.red-wake.skirmisher')!.arcs).toEqual([{ centre: 35, width: 110 }]);
    expect(content.enemies.get('enemy.creature.comet-maw')!.arcs).toEqual([{ centre: 0, width: 360 }]);
  });

  it('the mining emitter reaches a rock only where its beam clears the hull', () => {
    const kestrel = content.hulls.get('hull.union.kestrel')!;
    expect(miningEmitters(kestrel).map((e) => e.slot)).toEqual(['mining-1']);
    const ship = { x: 0, y: 0, heading: 0 };
    expect(cutterBears(content, kestrel.id, 'mining-1', ship, 0, -200)).toBe(true);
    expect(cutterBears(content, kestrel.id, 'mining-1', ship, 0, 200)).toBe(false);
    // Turned round, the same rock astern is ahead.
    expect(cutterBears(content, kestrel.id, 'mining-1', { ...ship, heading: Math.PI }, 0, 200)).toBe(true);
    // A hull without a mining slot (the Gnat), a slot that is not one, or an unknown hull: no limit.
    expect(miningEmitters(content.hulls.get('hull.ragline.gnat')!)).toEqual([]);
    expect(cutterBears(content, 'hull.ragline.gnat', 'mining-1', ship, 0, 200)).toBe(true);
    expect(cutterBears(content, kestrel.id, 'mining-9', ship, 0, 200)).toBe(true);
    expect(cutterBears(content, 'hull.nope', 'mining-1', ship, 0, 200)).toBe(true);
    // M6-HARDPOINTS-01: one emitter per mining slot, each on its own point; every one reaches dead ahead and at least 90°.
    const hammerhead = miningEmitters(content.hulls.get('hull.union.hammerhead')!);
    expect(hammerhead).toHaveLength(4);
    expect(new Set(hammerhead.map((e) => e.at.join(','))).size).toBe(4);
    let emitters = 0;
    for (const hull of content.hulls.values()) {
      for (const e of miningEmitters(hull)) {
        emitters++;
        expect(e.arcs.reduce((n, a) => n + a.width, 0), `${hull.id} ${e.slot}`).toBeGreaterThanOrEqual(90);
        expect(e.arcs.some((a) => Math.abs(a.centre) <= a.width / 2), `${hull.id} ${e.slot}`).toBe(true);
      }
    }
    expect(emitters).toBeGreaterThanOrEqual(40);
    // Invalid input: a NaN rock position is never in reach.
    expect(cutterBears(content, kestrel.id, 'mining-1', ship, Number.NaN, 0)).toBe(false);
  });

  it('content refuses hull arcs that do not match the hulls', () => {
    const broken = (patch: (raw: Raw) => void): RegExp | string => {
      const raw = rawContent() as Raw;
      patch(raw);
      try {
        loadContent(raw);
        return 'loaded';
      } catch (e) {
        return (e as Error).message;
      }
    };
    expect(broken(() => undefined)).toBe('loaded');
    expect(broken((r) => delete r.hullArcs.hulls['hull.union.kestrel'])).toMatch(/hull\.union\.kestrel: no arcs in content\/hull-arcs\.json/);
    expect(broken((r) => { r.hullArcs.hulls['hull.union.kestrel']!.guns['weapon-1']!.at = [0, 0]; })).toMatch(/weapon-1 arcs were cast at 0,0, not at its hardpoint/);
    expect(broken((r) => { r.hullArcs.hulls['hull.union.kestrel']!.guns['weapon-9'] = { ...r.hullArcs.hulls['hull.union.kestrel']!.guns['weapon-1']! }; })).toMatch(/hull arcs list weapon-9, which is not one of its weapon slots/);
    expect(broken((r) => { r.hullArcs.hulls['hull.union.nope'] = r.hullArcs.hulls['hull.union.kestrel']!; })).toMatch(/hull-arcs: unknown hull\.union\.nope/);
    expect(broken((r) => { r.hullArcs.hulls['hull.union.kestrel']!.mining!['mining-1']!.clear = [{ centre: 0, width: 40 }]; })).toMatch(/mining emitter mining-1 reaches only 40°/);
    expect(broken((r) => { r.hullArcs.hulls['hull.union.kestrel']!.mining!['mining-1']!.clear = [{ centre: 180, width: 200 }]; })).toMatch(/must reach dead ahead/);
    expect(broken((r) => delete r.hullArcs.hulls['hull.union.kestrel']!.mining)).toMatch(/mining-1's mining emitter has no arcs/);
    expect(broken((r) => { r.hullArcs.hulls['hull.union.kestrel']!.mining!['mining-1']!.at = [0, 0]; })).toMatch(/mining-1 emitter arcs were cast at 0,0/);
    expect(broken((r) => { r.hullArcs.hulls['hull.union.kestrel']!.mining!['mining-7'] = { ...r.hullArcs.hulls['hull.union.kestrel']!.mining!['mining-1']! }; })).toMatch(/hull arcs list mining-7, which is not one of its mining slots/);
    // Planned extra spots (M6-HARDPOINTS-01) are cast and checked like guns.
    expect(broken((r) => delete r.hullArcs.hulls['hull.union.kestrel']!.extras)).toMatch(/extra spot extra-1 has no arcs/);
    expect(broken((r) => { r.hullArcs.hulls['hull.union.kestrel']!.extras!['extra-9'] = { ...r.hullArcs.hulls['hull.union.kestrel']!.extras!['extra-1']! }; })).toMatch(/hull arcs list extra-9, which is not one of its extra spots/);
    // Invalid numbers: a fractional width, a NaN centre.
    expect(broken((r) => { r.hullArcs.hulls['hull.union.kestrel']!.guns['weapon-1']!.clear = [{ centre: 0, width: 40.5 }]; })).not.toBe('loaded');
    expect(broken((r) => { r.hullArcs.hulls['hull.union.kestrel']!.guns['weapon-1']!.clear = [{ centre: Number.NaN, width: 40 }]; })).not.toBe('loaded');
    // A mount cap must contain its base arcs.
    expect(broken((r) => { (r.combat as { mounts: { fixed: { cap: unknown } } }).mounts.fixed.cap = [{ centre: 90, width: 20 }]; })).toMatch(/fixed mount's cap must contain its arcs/);
    // Without the file (some validation tests), hulls keep the caps' base arcs and no cutter limit.
    const raw = rawContent() as Partial<Raw>;
    delete raw.hullArcs;
    const bare = loadContent(raw as Raw);
    expect(bare.hulls.get('hull.union.kestrel')!.slots.find((s) => s.id === 'mining-1')!.arcs).toBeUndefined();
    expect(miningEmitters(bare.hulls.get('hull.union.kestrel')!)[0]!.arcs).toEqual([{ centre: 0, width: 360 }]);
  });
});
