import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { hardpointOffset, HOSTILE_GUN_BEAT, hostileHardpoint } from '../../src/domain/arcs.ts';
import { rotateAnchor } from '../../src/render/pixel-math.ts';
import { HOSTILE_BOLT_EVERY, hostileGunAnchor } from '../../src/render/weapon-fx.ts';
import { weaponMounts } from '../../src/render/weapon-mounts.ts';
import { buildArt } from '../../tools/art/lib/build.ts';

/**
 * M6-FIX-02: the simulation's hardpoints (content/hulls.json `at`) are the art's slot anchors, so a missile the
 * simulation launches from a rack leaves the point the renderer draws the rack at, on every hull and every composite
 * sprite it switches to, and a hostile's gun is the same one in both.
 */

const content = bundledContent();
let built: ReturnType<typeof buildArt> | null = null;
/** The whole art set, built once (slow: the first test that needs it has its own time budget). */
const artSet = (): ReturnType<typeof buildArt> => (built ??= buildArt());

describe('hardpoints match the art (M6-FIX-02)', () => {
  it('every hull weapon slot sits on its art anchor, on the base sprite and every composite', { timeout: 30_000 }, () => {
    const art = artSet();
    expect(art.errors).toEqual([]);
    let checked = 0;
    for (const hull of content.hulls.values()) {
      const weapons = hull.slots.filter((s) => s.type === 'weapon');
      for (const sprite of [hull.sprite, ...Object.values(hull.spriteByModule)]) {
        const meta = art.sprites.get(sprite);
        expect(meta, sprite).toBeDefined();
        const mounts = weaponMounts(meta!, weapons.map((s) => s.id));
        weapons.forEach((slot, i) => {
          expect(mounts[i]!.anchored, `${hull.id} ${slot.id} on ${sprite}`).toBe(true);
          expect(slot.at, `${hull.id} ${slot.id} on ${sprite}`).toEqual([mounts[i]!.x, mounts[i]!.y]);
          checked++;
        });
      }
    }
    expect(checked).toBeGreaterThanOrEqual(98);
  });

  it('a hostile\'s gun is the same hardpoint in the simulation and the drawing, on every bearing and beat', { timeout: 30_000 }, () => {
    const art = artSet();
    expect(HOSTILE_BOLT_EVERY).toBe(HOSTILE_GUN_BEAT);
    let flying = 0;
    for (const def of content.enemies.values()) {
      const at = hostileHardpoint(content, def, 0, 0);
      const hull = [...content.hulls.values()].find((h) => h.sprite === def.sprite);
      if (hull === undefined) {
        expect(at, def.id).toBeNull();
        continue;
      }
      flying++;
      const meta = art.sprites.get(def.sprite)!;
      const clears = hull.slots.filter((s) => s.type === 'weapon').map((s) => s.clear);
      for (const bearing of [-2.5, -Math.PI / 2, -0.1, 0, 0.3, Math.PI / 2, 3]) {
        for (let beat = 0; beat < 6; beat++) {
          const a = hostileHardpoint(content, def, bearing, beat)!;
          expect({ x: a[0], y: a[1] }, `${def.id} ${bearing} ${beat}`).toEqual(hostileGunAnchor(meta, def.mount.kind, bearing, beat, clears));
        }
      }
    }
    expect(flying).toBeGreaterThanOrEqual(8);
  });

  it('turns a hardpoint exactly as the renderer turns an anchor', () => {
    for (const h of [0, 0.3, Math.PI / 2, -2, Math.PI]) {
      for (const at of [[16, -9], [-30, 4], [0, -25]] as const) {
        const a = hardpointOffset(at, h);
        const b = rotateAnchor(at[0], at[1], h);
        expect(a.x).toBeCloseTo(b.x, 12);
        expect(a.y).toBeCloseTo(b.y, 12);
      }
    }
  });
});
