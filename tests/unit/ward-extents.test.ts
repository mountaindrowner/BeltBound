import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { arcsContain, gunArcs } from '../../src/domain/arc-set.ts';
import type { AssetRegistry } from '../../src/render/asset-registry.ts';
import { gunPose } from '../../src/render/gun-pose.ts';
import { CONJURE, conjureReach, conjureSeat, drawConjure } from '../../src/render/magic-shapes.ts';
import { bubbleShape } from '../../src/render/shield-look.ts';
import { sheetPart, shipExtents, sweepAngles, WARD_MARGIN, wardEllipse, wardHex, type AlphaMask, type ExtentPart } from '../../src/render/ship-extents.ts';
import { magicLook, magicSheet } from '../../src/render/ship-magic.ts';
import { SPELL_FX } from '../../src/render/spell-fx.ts';
import { kitPlacements, seatedKit } from '../../src/render/weapon-mounts.ts';
import { buildArt } from '../../tools/art/lib/build.ts';

/**
 * Combat polish (owner, 2026-12-08): the ward "should be like 10% bigger than the ship … so that it's not clipping with
 * the ship. It should cover the whole ship"; and the conjured shapes in front of the guns were "a little bit too big …
 * you just can't see the guns because of them". The wards are fitted to the composed ship's opaque pixels
 * (src/render/ship-extents.ts); the conjure sits just past the muzzle at under half its old size.
 */

const art = buildArt();
const content = bundledContent();
const registry = art.json.get('registry.json') as AssetRegistry;

const maskOf = (id: string): AlphaMask => {
  const s = art.sprites.get(id);
  if (!s) throw new Error(`no sprite ${id}`);
  const r = s.raster;
  const opaque = new Uint8Array(r.width * r.height);
  for (let y = 0; y < r.height; y++) for (let x = 0; x < r.width; x++) opaque[y * r.width + x] = r.alpha(x, y) > 0 ? 1 : 0;
  return { w: r.width, h: r.height, opaque };
};

const autocannonKit = content.modules.get('module.weapon.autocannon-mk1')!.kit!;

/** A hull as the flight scene composes it: the hull sprite, an autocannon kit on every weapon slot (guns over their arcs), its magic piece. */
function composed(hullId: string, kit = autocannonKit): { parts: ExtentPart[]; rest: ExtentPart[] } {
  const hull = content.hulls.get(hullId)!;
  const meta = registry.sprites[hull.sprite]!;
  const parts: ExtentPart[] = [{ mask: maskOf(hull.sprite), pivot: meta.pivot, x: 0, y: 0, angles: [0] }];
  if (meta.magic) for (const fire of [undefined, 'ours', 'red', 'green'] as const) parts.push(sheetPart(magicSheet(meta.magic, magicLook(meta.magic, fire, fire === 'ours'))));
  const rest = [...parts];
  const weapons = hull.slots.filter((s) => s.type === 'weapon');
  for (const p of kitPlacements(meta, weapons.map((s) => ({ slot: s.id, kit, composite: false })))) {
    const slot = weapons.find((s) => s.id === p.slot)!;
    const seated = seatedKit(registry.sprites, p.kit, slot.seat, slot.mount ?? null);
    const arcs = slot.mount ? (slot.arcs ?? gunArcs(content.combat, slot.mount, slot.clear ?? content.combat.mounts[slot.mount].arcs)) : null;
    if (seated.base) {
      const base: ExtentPart = { mask: maskOf(seated.base.sprite), pivot: seated.base.pivot, x: p.x, y: p.y, angles: [0] };
      parts.push(base);
      rest.push(base);
    }
    if (seated.gun) {
      const restAngle = arcs ? gunPose(arcs, null).aim : 0;
      parts.push({ mask: maskOf(seated.gun.sprite), pivot: seated.gun.pivot, x: p.x, y: p.y, angles: arcs ? sweepAngles((a) => arcsContain(arcs, a), restAngle) : [0] });
      rest.push({ mask: maskOf(seated.gun.sprite), pivot: seated.gun.pivot, x: p.x, y: p.y, angles: [restAngle] });
    }
  }
  return { parts, rest };
}

const STARTERS = ['hull.union.kestrel', 'hull.union.burro', 'hull.vela.needle', 'hull.vela.pipit', 'hull.pelagi.manta'];
const HULLS = [...content.hulls.keys()];

/** Distance from the origin to the nearest edge of a convex polygon round it (x, y pairs). */
function inradius(poly: readonly number[]): number {
  let best = Infinity;
  const n = poly.length / 2;
  for (let i = 0; i < n; i++) {
    const ax = poly[i * 2]!;
    const ay = poly[i * 2 + 1]!;
    const bx = poly[((i + 1) % n) * 2]!;
    const by = poly[((i + 1) % n) * 2 + 1]!;
    best = Math.min(best, Math.abs(ax * by - ay * bx) / Math.hypot(bx - ax, by - ay));
  }
  return best;
}

describe('wards fitted to the whole ship', () => {
  it('knows the starter hulls', () => {
    for (const id of STARTERS) expect(content.hulls.has(id), id).toBe(true);
    expect(HULLS.length).toBeGreaterThanOrEqual(31);
  });

  it('the Arcshell bubble holds every opaque pixel of every hull, its guns over their arcs and its magic, with 10% to spare', () => {
    for (const id of HULLS) {
      const ext = shipExtents(composed(id).parts);
      const { cx, cy, rx, ry } = wardEllipse(ext);
      expect(Number.isInteger(cx) && Number.isInteger(cy), id).toBe(true);
      expect(Math.max(rx, ry) / Math.min(rx, ry), id).toBeLessThanOrEqual(1.5 + 0.1);
      for (let i = 0; i < ext.points.length; i += 2) {
        const n = Math.hypot((ext.points[i]! - cx) / rx, (ext.points[i + 1]! - cy) / ry);
        expect(n * (1 + WARD_MARGIN), `${id} corner ${ext.points[i]},${ext.points[i + 1]}`).toBeLessThanOrEqual(1 + 1e-9);
      }
      // Not a balloon either: the bubble's long axis is no more than about a third past the ship's own reach.
      expect(Math.max(rx, ry), id).toBeLessThanOrEqual(wardHex(ext, 0, 0).reach * 1.35 + 3);
    }
  });

  it('draws its rim clear of the hull: no rim pixel on an opaque pixel of a starter hull at rest, facing any way the grid allows', () => {
    for (const id of STARTERS) {
      const { parts, rest } = composed(id);
      const ext = shipExtents(parts);
      const { cx, cy, rx, ry } = wardEllipse(ext);
      // Opaque cells at rest (grid-aligned at heading 0), from the bubble's centre.
      const cells = new Set<string>();
      for (const p of rest) {
        const a = p.angles[0]!;
        for (let y = 0; y < p.mask.h; y++) {
          for (let x = 0; x < p.mask.w; x++) {
            if (p.mask.opaque[y * p.mask.w + x] !== 1) continue;
            // The cell's centre turned about its part's pivot, then the cell it lands in.
            const lx = x + 0.5 - p.pivot[0];
            const ly = y + 0.5 - p.pivot[1];
            cells.add(`${Math.floor(p.x + lx * Math.cos(a) - ly * Math.sin(a)) - cx},${Math.floor(p.y + lx * Math.sin(a) + ly * Math.cos(a)) - cy}`);
          }
        }
      }
      for (const heading of [0, Math.PI]) {
        const turned = heading === 0 ? (k: string) => k : (k: string) => k.split(',').map((v) => String(-Number(v) - 1)).join(',');
        const hull = new Set([...cells].map(turned));
        const rim = bubbleShape(rx, ry, heading).rim;
        for (const p of rim) expect(hull.has(`${p.x},${p.y}`), `${id} rim ${p.x},${p.y} at ${heading}`).toBe(false);
        // And the rim goes all the way round the hull (every hull cell is inside the bubble).
        for (const k of hull) {
          const [x, y] = k.split(',').map(Number) as [number, number];
          expect(Math.hypot(x / rx, y / ry), `${id} cell ${k}`).toBeLessThan(1);
        }
      }
    }
  });

  it('the ripple ward prism holds the disc the ship sweeps as it turns, with 10% to spare, at any spin', () => {
    const tilt = SPELL_FX.wardTilt;
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    for (const id of HULLS) {
      const ext = shipExtents(composed(id).parts);
      const { cx, cy, r, reach } = wardHex(ext, tilt, SPELL_FX.wardHeight);
      // The reach is the farthest corner from the ward's centre.
      let far = 0;
      for (let i = 0; i < ext.points.length; i += 2) far = Math.max(far, Math.hypot(ext.points[i]! - cx, ext.points[i + 1]! - cy));
      expect(far, id).toBeCloseTo(reach, 6);
      for (let spin = 0; spin < Math.PI / 3; spin += 0.05) {
        for (const lid of [SPELL_FX.wardHeight, -SPELL_FX.wardHeight]) {
          const poly: number[] = [];
          for (let i = 0; i < 6; i++) {
            const a = spin + (i * Math.PI) / 3;
            poly.push(Math.cos(a) * r, Math.sin(a) * r * ct - lid * st);
          }
          expect(inradius(poly), `${id} spin ${spin.toFixed(2)}`).toBeGreaterThanOrEqual(reach * (1 + WARD_MARGIN));
        }
      }
    }
  });

  it('reads extents from pixels: a lone pixel, a turning bar, a magic sheet', () => {
    const one: AlphaMask = { w: 1, h: 1, opaque: new Uint8Array([1]) };
    const e = shipExtents([{ mask: one, pivot: [0, 0], x: 0, y: 0, angles: [0] }]);
    expect([e.minX, e.minY, e.maxX, e.maxY]).toEqual([0, 0, 1, 1]);
    expect(wardHex(e, 0, 0).reach).toBeLessThanOrEqual(Math.SQRT2 + 1e-9);
    // A 1x4 bar pivoting on its bottom, swept to a quarter turn: it reaches 4 px right as well as up.
    const bar: AlphaMask = { w: 1, h: 4, opaque: new Uint8Array([1, 1, 1, 1]) };
    const swept = shipExtents([{ mask: bar, pivot: [0, 4], x: 0, y: 0, angles: [0, Math.PI / 2] }]);
    expect(swept.maxX).toBeCloseTo(4);
    expect(swept.minY).toBeCloseTo(-4);
    expect(shipExtents([]).points.length).toBe(0);
    expect(wardEllipse(shipExtents([]))).toEqual({ cx: 0, cy: 0, rx: 6, ry: 6 });
    expect(sweepAngles(() => false, 0.3)).toEqual([0.3]);
    expect(sweepAngles(() => true, 0, 4)).toHaveLength(5);
  });
});

describe('the conjured shapes at the muzzle', () => {
  it('are under half their R1 size (3.5 and 3) for ours and theirs', () => {
    expect(CONJURE.size).toBeLessThanOrEqual(3.5 / 2);
    expect(CONJURE.hostileSize).toBeLessThanOrEqual(3 / 2);
    expect(CONJURE.hostileSize).toBeLessThanOrEqual(CONJURE.size);
  });

  it('sit just past the muzzle tip: no pixel on or behind the tip, at any aim and turn, and no wider than 7 px', () => {
    for (const size of [CONJURE.size + CONJURE.pulse, CONJURE.hostileSize + CONJURE.pulse]) {
      for (let aim = 0; aim < Math.PI * 2; aim += Math.PI / 16) {
        for (let turn = 0; turn < 6; turn += 0.37) {
          const mx = 100.4;
          const my = 80.6;
          const seat = conjureSeat(mx, my, aim, size);
          const px: [number, number][] = [];
          drawConjure((_c, _a, x, y) => void px.push([x, y]), seat.x, seat.y, size, turn, turn * 1.7, 'ours', false, true);
          expect(px.length).toBeGreaterThan(0);
          const tx = Math.round(mx);
          const ty = Math.round(my);
          for (const [x, y] of px) {
            // Ahead of the tip pixel along the line of fire, and never the tip pixel itself.
            expect(Math.sin(aim) * (x - tx) - Math.cos(aim) * (y - ty), `aim ${aim.toFixed(2)} turn ${turn.toFixed(2)}`).toBeGreaterThan(0);
            expect(x === tx && y === ty).toBe(false);
          }
          const xs = px.map((p) => p[0]);
          const ys = px.map((p) => p[1]);
          expect(Math.max(...xs) - Math.min(...xs) + 1).toBeLessThanOrEqual(7);
          expect(Math.max(...ys) - Math.min(...ys) + 1).toBeLessThanOrEqual(7);
        }
      }
    }
    expect(conjureReach(1)).toBeCloseTo(1.9215, 3);
  });
});
