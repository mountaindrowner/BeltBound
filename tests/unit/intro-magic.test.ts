import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { AssetRegistry } from '../../src/render/asset-registry.ts';
import { introFrame, introLook, pieceStrip } from '../../src/render/intro-magic.ts';
import { GATE_ART, PAINTED_PIECES, TRANSIT_ART } from '../../src/render/intro-scenes.ts';
import { magicSheet, SIGNATURE, SIGNATURE_FRAMES, type MagicSheet } from '../../src/render/ship-magic.ts';
import { buildArt } from '../../tools/art/lib/build.ts';

/**
 * Magitech R2b in the opening scenes (owner, 2026-12-07): the title and story intro ships wear their hull's signature
 * piece, drawn from the same built frames as in flight (src/render/intro-magic.ts), and a painted ship in a bespoke
 * scene image wears it where its hull is painted.
 */

const art = buildArt();
/** A compiled scene image's pixel (RGBA). */
const pixel = (scene: string, x: number, y: number): readonly number[] => art.images.get(scenes[scene]!.file)!.get(x, y);
const registry = art.json.get('registry.json') as AssetRegistry;
const scenes = (registry as Partial<Pick<AssetRegistry, 'scenes'>>).scenes ?? {};

/** The Kestrel's composite: its piece is removed for now (owner, 2026-12-08). */
const KESTREL = 'ship.kestrel.base';

const hasCells = (frames: readonly Uint32Array[]): boolean => frames.some((f) => f.some((c) => c !== 0));

/** Pivot-relative cells of a layer in every frame, turned clockwise by quarter turns like the hull sprite. */
function cells(sheet: MagicSheet, layer: 'far' | 'near', quarter: number): [number, number][] {
  const out: [number, number][] = [];
  const q = ((quarter % 4) + 4) % 4;
  for (const f of layer === 'far' ? sheet.far : sheet.near)
    for (let i = 0; i < f.length; i++) {
      if (!f[i]) continue;
      // A cell's centre, turned about the pivot, then back to its top-left.
      const cx = sheet.x + (i % sheet.w) + 0.5;
      const cy = sheet.y + Math.floor(i / sheet.w) + 0.5;
      const [x, y] = q === 0 ? [cx, cy] : q === 1 ? [-cy, cx] : q === 2 ? [-cx, -cy] : [cy, -cx];
      out.push([Math.floor(x), Math.floor(y)]);
    }
  return out;
}

describe('Magitech R2b in the opening scenes', () => {
  it('every ship the procedural title and intro scenes fly has a signature piece, but the Kestrel for now', () => {
    const source = readFileSync(new URL('../../src/render/intro-scenes.ts', import.meta.url), 'utf8');
    const ids = [...source.matchAll(/\bship\(p, '([^']+)'/g)].map((m) => m[1]!);
    expect(new Set(ids)).toEqual(new Set(['ship.kestrel.base', 'hull.meridian.meridian-one', 'hull.meridian.reliquary', 'hull.union.burro', 'hull.union.mule', 'hull.ragline.jackal']));
    // Owner, 2026-12-08: the Kestrel's stone between its prongs is removed for now (a smaller one comes later); the
    // scenes draw nothing where a hull has no piece.
    for (const id of ids) expect(registry.sprites[id]?.magic, id)[id === KESTREL ? 'toBeUndefined' : 'toBeDefined']();
  });

  it('wears the look of who flies it: ours glints, civilians do not, the Red Wake is red and cracked', () => {
    const kestrel = registry.sprites['hull.union.burro']!.magic!;
    expect(introLook(kestrel, 'ours')).toMatchObject({ ramp: 'violet', glint: true, cracked: false });
    expect(introLook(kestrel, 'civilian')).toMatchObject({ ramp: 'violet', glint: false });
    expect(introLook(registry.sprites['hull.ragline.jackal']!.magic!, 'red')).toMatchObject({ ramp: 'red', glint: false, cracked: true, sputter: true });
  });

  it('runs the in-flight loop on the scene clock and holds the still frame under Reduce motion', () => {
    for (const t of [0, 0.35, 2.4, 9, 61.7]) expect(introFrame(t, 1700, true)).toBe(SIGNATURE.still);
    const seen = new Set<number>();
    for (let ms = 0; ms < SIGNATURE.loopMs; ms += 50) seen.add(introFrame(ms / 1000, 0, false));
    expect(seen.size).toBe(SIGNATURE.frames);
    expect(seen.has(SIGNATURE.still)).toBe(false);
    // The loop wraps cleanly, and a seed puts two ships of one hull out of step.
    expect(introFrame(SIGNATURE.loopMs / 1000, 0, false)).toBe(introFrame(0, 0, false));
    expect(introFrame(1, 900, false)).not.toBe(introFrame(1, 0, false));
  });

  it('lays the built frames out unchanged: frame n at x = n * w, hard alpha, the sheet colours only', () => {
    for (const id of ['hull.union.burro', 'hull.meridian.meridian-one', 'hull.ragline.jackal', 'hull.union.mule']) {
      const meta = registry.sprites[id]!.magic!;
      for (const who of ['ours', 'civilian', 'red'] as const) {
        const sheet = magicSheet(meta, introLook(meta, who));
        for (const layer of ['far', 'near'] as const) {
          const frames = layer === 'far' ? sheet.far : sheet.near;
          const strip = pieceStrip(sheet, layer);
          if (!hasCells(frames)) {
            expect(strip, `${id} ${who} ${layer}`).toBeNull();
            continue;
          }
          const W = sheet.w * SIGNATURE_FRAMES;
          expect(strip!.length).toBe(W * sheet.h * 4);
          for (let n = 0; n < SIGNATURE_FRAMES; n++)
            for (let i = 0; i < sheet.w * sheet.h; i++) {
              const c = frames[n]![i]!;
              const j = (Math.floor(i / sheet.w) * W + n * sheet.w + (i % sheet.w)) * 4;
              const got = [strip![j], strip![j + 1], strip![j + 2], strip![j + 3]];
              expect(got, `${id} ${layer} frame ${n} cell ${i}`).toEqual(c === 0 ? [0, 0, 0, 0] : [(c >> 16) & 255, (c >> 8) & 255, c & 255, 255]);
            }
        }
      }
    }
    // A ring has a far half (behind the hull) and a near half; a stone only a near half.
    const ring = registry.sprites['hull.meridian.meridian-one']!.magic!;
    expect(pieceStrip(magicSheet(ring, introLook(ring, 'civilian')), 'far')).not.toBeNull();
  });

  it('lines the overlays up with the M7-ART-01 paintings (owner: into the game, 2026-12-07)', () => {
    // Slide 02: the gate's two red side lamps (on the frame at 3 and 9 o'clock) sit either side of the ring's centre,
    // inside the radius the failure darkens.
    const lamps: [number, number][] = [];
    for (let y = 90; y < 130; y++)
      for (let x = 200; x < 380; x++) {
        const [r, g, b] = pixel('scene.intro.02-meridian', x, y);
        if (r! > 180 && g! < 80 && b! < 80) lamps.push([x, y]);
      }
    const left = lamps.filter(([x]) => x < GATE_ART.x);
    const right = lamps.filter(([x]) => x > GATE_ART.x);
    expect(left.length).toBeGreaterThan(0);
    expect(right.length).toBeGreaterThan(0);
    const mid = (ps: [number, number][], i: 0 | 1): number => ps.reduce((sum, p) => sum + p[i], 0) / ps.length;
    expect(Math.abs((mid(left, 0) + mid(right, 0)) / 2 - GATE_ART.x)).toBeLessThanOrEqual(2);
    expect(Math.abs((mid(left, 1) + mid(right, 1)) / 2 - GATE_ART.y)).toBeLessThanOrEqual(2);
    for (const [x, y] of lamps) expect(Math.hypot(x - GATE_ART.x, y - GATE_ART.y), `lamp ${x},${y}`).toBeLessThan(GATE_ART.r);
    // Slide 04: PIP's call-out lands on the teal dome, the transponder's on the steel core, and the brackets hold every
    // ochre hull pixel of the painted Kestrel (the Arcshell and the fire stay outside them).
    const [dr, dg, db] = pixel('scene.intro.04-transit', TRANSIT_ART.dome[0], TRANSIT_ART.dome[1]);
    expect(dg! - dr!, 'dome is teal').toBeGreaterThan(40);
    expect(db! - dr!, 'dome is teal').toBeGreaterThan(40);
    const [tr, tg, tb] = pixel('scene.intro.04-transit', TRANSIT_ART.transponder[0], TRANSIT_ART.transponder[1]);
    expect(tr! + tg! + tb!, 'transponder sits on the hull, not on space').toBeGreaterThan(150);
    const [hx, hy, hw, hh] = TRANSIT_ART.hull;
    let ochre = 0;
    for (let y = 90; y < 270; y++)
      for (let x = 140; x < 360; x++) {
        const [r, g, b] = pixel('scene.intro.04-transit', x, y);
        if (!(r! > 190 && g! > 110 && g! < 200 && b! < 110)) continue;
        ochre++;
        expect(x >= hx && x < hx + hw && y >= hy && y < hy + hh, `ochre ${x},${y} outside the brackets`).toBe(true);
      }
    expect(ochre).toBeGreaterThan(200);
  });

  it('puts painted pieces on a painted hull, with no far half, inside the bespoke image', () => {
    expect(Object.keys(PAINTED_PIECES)).toEqual(['scene.intro.04-transit']);
    for (const [scene, piece] of Object.entries(PAINTED_PIECES)) {
      const img = scenes[scene];
      expect(img, scene).toBeDefined();
      const meta = registry.sprites[piece.sprite]?.magic;
      // The painted transit Kestrel has no piece while the Kestrel's is removed (owner, 2026-12-08): nothing is drawn.
      if (piece.sprite === KESTREL) {
        expect(meta, piece.sprite).toBeUndefined();
        continue;
      }
      expect(meta, piece.sprite).toBeDefined();
      const sheet = magicSheet(meta!, introLook(meta!, piece.who));
      expect(hasCells(sheet.far), `${scene}: nothing can pass behind painted pixels`).toBe(false);
      const [hx, hy, hw, hh] = piece.hull;
      for (const [x, y] of cells(sheet, 'near', piece.quarter)) {
        const ix = piece.x + x;
        const iy = piece.y + y;
        expect(ix >= hx && ix < hx + hw && iy >= hy && iy < hy + hh, `${scene}: ${ix},${iy} off the painted hull`).toBe(true);
        expect(ix >= 0 && ix < img!.width && iy >= 0 && iy < img!.height).toBe(true);
      }
    }
  });
});
