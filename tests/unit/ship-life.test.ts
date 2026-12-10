import { describe, expect, it } from 'vitest';
import type { RegistryLife, RegistrySprite } from '../../src/render/asset-registry.ts';
import { readFileSync } from 'node:fs';
import { atRest, composeLife, createLife, lifeMountShift, lifeOwners, lifeReach, lifeShifts, mountPixel, pixelShift, stepLife, type LifeInput, type LifeLayer, type LifeState } from '../../src/render/ship-life.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { LIFE_MAX_PARTS } from '../../tools/art/lib/ship-life.ts';

// Ship life (M7-SHIP-LIFE): moving part layers cut at compile time from the hull sprite (tools/art/lib/ship-life.ts),
// stepped and composed by the render rules the game runs (src/render/ship-life.ts).
const art = buildArt();
const registry = art.json.get('registry.json') as { sprites: Record<string, RegistrySprite> };
const living = Object.entries(registry.sprites).filter(([, s]) => s.life !== undefined);

function layersOf(meta: RegistrySprite): LifeLayer[] {
  return meta.life!.parts.map((part) => {
    const f = art.life.frames.get(part.frame);
    if (!f) throw new Error(`no frame ${part.frame}`);
    return { part, colour: f.colour.data, light: f.light.data };
  });
}

function compose(meta: RegistrySprite, layers: readonly LifeLayer[], shown: Int8Array): Uint8Array {
  const pad = meta.life!.pad;
  const colour = new Uint8Array((meta.size[0] + pad * 2) * (meta.size[1] + pad * 2) * 4);
  composeLife(layers, meta.size, pad, shown, colour, new Uint8Array(colour.length));
  return colour;
}

const still: LifeInput = { throttle: 0, braking: false, vx: 0, vy: 0, heading: 0, dock: 0, stage: 0, dead: false, hitFrom: null, shotAt: null, boost: false, dtMs: 1000 / 60, seed: 7, reducedMotion: false };

/** Fly `ms` at 60 fps; `beat` gives each frame's input from the last (speed builds under thrust, turns change heading). */
function fly(s: LifeState, ms: number, beat: (prev: LifeInput) => Partial<LifeInput>, from: LifeInput = still): LifeInput {
  let input = from;
  for (let t = 0; t < ms; t += 1000 / 60) {
    input = { ...input, ...beat(input) };
    stepLife(s, input);
  }
  return input;
}

/** M7-SHIP-LIFE-02: the next eight flown hulls, small and medium first. */
const SECOND_BATCH = ['hull.union.burro', 'hull.ragline.gnat', 'hull.vela.pipit', 'hull.ragline.jackal', 'hull.vela.lantern', 'hull.union.mule', 'hull.helix.wasp', 'hull.tessel.osprey'];
/** Anchors a snap-on kit (a gun, a tool, a pod) may be drawn on: everything but engine, exhaust, lamp and beam points. */
const KIT_ANCHOR = (type: string): boolean => type === 'utility' || type === 'mining';

const partIndex = (life: RegistryLife, id: string): number => life.parts.findIndex((p) => p.id === id);
/** A part's shown dy (index 1 of its five pose components). */
const dyOf = (s: LifeState, life: RegistryLife, id: string): number => s.shown[partIndex(life, id) * 5 + 1]!;

describe('ship life part layers', () => {
  it('compiles without errors, for the four showcase hulls (and every loadout of the Kestrel) and the next eight flown hulls', () => {
    expect(art.life.errors).toEqual([]);
    const ids = living.map(([id]) => id);
    for (const id of ['ship.kestrel.base', 'hull.vela.needle', 'hull.pelagi.manta', 'hull.chantry.taproot', ...SECOND_BATCH]) expect(ids, id).toContain(id);
    for (const id of SECOND_BATCH) expect(registry.sprites[id]?.life?.parts.length, id).toBeGreaterThanOrEqual(4);
    expect(registry.sprites['hull.chantry.taproot']?.approval).toBe('candidate');
  });

  it('composes the rest pose pixel-identical to the plain hull sprite, every opaque pixel in exactly one part', () => {
    expect(living.length).toBeGreaterThan(0);
    for (const [id, meta] of living) {
      const sprite = art.sprites.get(id)!.raster;
      const layers = layersOf(meta);
      const pad = meta.life!.pad;
      const rest = compose(meta, layers, new Int8Array(meta.life!.parts.length * 5));
      const W = meta.size[0] + pad * 2;
      let opaque = 0;
      for (let y = 0; y < meta.size[1]; y++) {
        for (let x = 0; x < meta.size[0]; x++) {
          const o = ((y + pad) * W + x + pad) * 4;
          expect([...rest.subarray(o, o + 4)], `${id} at ${x},${y}`).toEqual([...sprite.get(x, y)]);
          if (sprite.alpha(x, y) > 0) opaque++;
        }
      }
      // Nothing drawn in the padding at rest.
      let drawn = 0;
      for (let i = 3; i < rest.length; i += 4) if (rest[i]! > 0) drawn++;
      expect(drawn, id).toBe(opaque);
      // Each opaque pixel is owned by one part: the parts' pixels add up to the sprite's.
      const owned = layers.reduce((n, l) => n + l.colour.filter((_, i) => i % 4 === 3 && l.colour[i]! > 0).length, 0);
      expect(owned, id).toBe(opaque);
      const owner = lifeOwners(layers, meta.size);
      for (let y = 0; y < meta.size[1]; y++) for (let x = 0; x < meta.size[0]; x++) expect(owner[y * meta.size[0] + x]! >= 0, `${id} at ${x},${y}`).toBe(sprite.alpha(x, y) > 0);
    }
  });

  it('keeps the phone budget: at most 16 parts, 3 px of reach, light data the size of the colour', () => {
    expect(LIFE_MAX_PARTS).toBe(16);
    for (const [id, meta] of living) {
      const life = meta.life!;
      expect(life.parts.length, id).toBeLessThanOrEqual(LIFE_MAX_PARTS);
      expect(life.pad, id).toBeLessThanOrEqual(3);
      for (const p of life.parts) {
        expect(p.max, `${id} ${p.id}`).toBeLessThanOrEqual(3);
        const reach = lifeReach(p);
        expect(Math.max(reach.x, reach.y), `${id} ${p.id}`).toBeLessThanOrEqual(life.pad);
        const f = art.life.frames.get(p.frame)!;
        expect([f.light.width, f.light.height]).toEqual([f.colour.width, f.colour.height]);
      }
    }
  });

  it('is deterministic, holds the rest pose under Reduce motion and when nothing happens', () => {
    const meta = registry.sprites['ship.kestrel.base']!;
    const thrust = (s: LifeState, reducedMotion: boolean): string[] => {
      const out: string[] = [];
      let input = { ...still, reducedMotion };
      for (let i = 0; i < 120; i++) {
        input = { ...input, throttle: 1, vy: input.vy - 3, heading: input.heading + (i > 60 ? 0.03 : 0), hitFrom: i === 90 ? 1.2 : null };
        stepLife(s, input);
        out.push(s.shown.join(','));
      }
      return out;
    };
    expect(thrust(createLife(meta.life!), false)).toEqual(thrust(createLife(meta.life!), false));
    const reduced = createLife(meta.life!);
    thrust(reduced, true);
    expect(atRest(reduced)).toBe(true);
    const calm = createLife(meta.life!);
    fly(calm, 1000, () => ({}));
    expect(atRest(calm)).toBe(true);
    expect(lifeShifts(calm, meta.pivot)).toEqual([]);
  });

  it("moves the Kestrel in the owner's words: pods push forward speeding up and back slowing down, both sides alike", () => {
    const life = registry.sprites['ship.kestrel.base']!.life!;
    const go = createLife(life);
    const cruising = fly(go, 400, (p) => ({ throttle: 1, vy: p.vy - 2.5 }));
    expect(dyOf(go, life, 'podL')).toBeLessThan(0);
    expect(dyOf(go, life, 'podR')).toBe(dyOf(go, life, 'podL'));
    fly(go, 300, (p) => ({ throttle: 0, braking: true, vy: Math.min(0, p.vy + 4) }), cruising);
    expect(dyOf(go, life, 'podL')).toBeGreaterThan(0);
    // A moved part moves its mounts (engine nozzles, ports, lamps) with it.
    expect(lifeShifts(go, registry.sprites['ship.kestrel.base']!.pivot).length).toBeGreaterThan(0);
  });

  it('bends the Manta tail into a turn and back', () => {
    const life = registry.sprites['hull.pelagi.manta']!.life!;
    const left = createLife(life);
    fly(left, 400, (p) => ({ heading: p.heading - 0.04 }));
    const right = createLife(life);
    fly(right, 400, (p) => ({ heading: p.heading + 0.04 }));
    const lean = (s: LifeState): number => s.shown[partIndex(life, 'tail') * 5 + 2]!;
    expect(lean(left)).toBeLessThan(0);
    expect(lean(right)).toBe(-lean(left));
  });

  it("moves the next eight hulls in the owner's words: parts push forward speeding up and back slowing down", () => {
    for (const id of SECOND_BATCH) {
      const life = registry.sprites[id]!.life!;
      const go = createLife(life);
      const cruising = fly(go, 700, (p) => ({ throttle: 1, vy: p.vy - 2.5 }));
      const forward = life.parts.filter((p) => p.surge !== null && p.surge[1] < 0);
      expect(forward.length, id).toBeGreaterThan(0);
      // Every part that pushes forward is forward (or still on its way), none is pushed back.
      for (const p of forward) expect(dyOf(go, life, p.id), `${id} ${p.id} under thrust`).toBeLessThanOrEqual(0);
      expect(forward.some((p) => dyOf(go, life, p.id) < 0), id).toBe(true);
      fly(go, 700, (p) => ({ throttle: 0, braking: true, vy: Math.min(0, p.vy + 4) }), cruising);
      expect(life.parts.some((p) => p.brake !== null && p.brake[1] > 0 && dyOf(go, life, p.id) > 0), `${id} braking`).toBe(true);
    }
  });

  describe('guns stay seated on the part they are mounted on (M7-SHIP-LIFE-02)', () => {
    const hulls = JSON.parse(readFileSync('content/hulls.json', 'utf8')) as { hulls: { id: string; sprite: string; slots: { id: string; mount?: string }[] }[] };
    const mainsOf = (spriteId: string): string[] => hulls.hulls.filter((h) => h.sprite === spriteId || (spriteId === 'ship.kestrel.base' && h.id === 'hull.union.kestrel')).flatMap((h) => h.slots.filter((x) => x.mount === 'main').map((x) => x.id));

    it('every kit anchor lies on a part of the hull (on it, or flush against a face within reach)', () => {
      for (const [id, meta] of living) {
        const owner = lifeOwners(layersOf(meta), meta.size);
        for (const a of meta.anchors.filter((x) => KIT_ANCHOR(x.type))) {
          const at = mountPixel(owner, meta.size, meta.pivot, a.x, a.y);
          expect(at, `${id} ${a.id} at ${a.x},${a.y}`).toBeGreaterThanOrEqual(0);
        }
      }
    });

    it('every main mount sits on the core, which never moves', () => {
      let checked = 0;
      for (const [id, meta] of living) {
        const life = meta.life!;
        const owner = lifeOwners(layersOf(meta), meta.size);
        for (const slot of mainsOf(id)) {
          const a = meta.anchors.find((x) => x.id === slot);
          expect(a, `${id} ${slot}`).toBeDefined();
          const part = life.parts[owner[mountPixel(owner, meta.size, meta.pivot, a!.x, a!.y)]!]!;
          expect(part.id, `${id} ${slot}`).toBe('core');
          checked++;
        }
      }
      expect(checked).toBeGreaterThanOrEqual(SECOND_BATCH.length + 3);
    });

    it("a gun follows its part's offset in every pose, lean and sweep included, and lands where the composed part's pixel does", () => {
      for (const [id, meta] of living) {
        const life = meta.life!;
        const layers = layersOf(meta);
        const owner = lifeOwners(layers, meta.size);
        const s = createLife(life);
        for (const a of meta.anchors.filter((x) => KIT_ANCHOR(x.type))) {
          const at = mountPixel(owner, meta.size, meta.pivot, a.x, a.y);
          const n = owner[at]!;
          const part = life.parts[n]!;
          const sx = at % meta.size[0];
          const sy = Math.floor(at / meta.size[0]);
          // Each pose: the part alone moved by up to its max on each component in turn (a flare splits it), all else at rest.
          for (const pose of [[1, 0, 0, 0, 0], [0, -1, 0, 0, 0], [0, 0, 1, 0, 0], [0, 0, 0, 1, 0], [-1, 1, -1, -1, 0], [0, 0, 0, 0, 1]]) {
            s.shown.fill(0);
            if (part.id !== 'core') for (let k = 0; k < 5; k++) s.shown[n * 5 + k] = Math.max(-part.max, Math.min(part.max, pose[k]!));
            const moved = lifeMountShift(s, owner, meta.size, meta.pivot, a.x, a.y);
            const [ex, ey] = pixelShift(part, s.shown, n, sx, sy);
            expect(moved, `${id} ${a.id} on ${part.id}, pose ${pose}`).toEqual({ dx: ex, dy: ey });
            if (part.id === 'core') expect(moved, `${id} ${a.id} on the core`).toEqual({ dx: 0, dy: 0 });
            // The part composed in this pose has that very pixel where the gun now sits.
            if (part.id === 'core') continue;
            const img = compose(meta, [layers[n]!], s.shown.slice(n * 5, n * 5 + 5));
            const pad = life.pad;
            const o = ((sy + moved.dy + pad) * (meta.size[0] + pad * 2) + sx + moved.dx + pad) * 4;
            expect([...img.subarray(o, o + 4)], `${id} ${a.id} pixel under the gun`).toEqual([...art.sprites.get(id)!.raster.get(sx, sy)]);
          }
        }
      }
    });

    it('in flight a gun on a moving part moves with it and the main gun holds still (Jackal pod, Lantern feed horn and fin, Osprey wingtip)', () => {
      const cases: [string, string][] = [['hull.ragline.jackal', 'weapon-1'], ['hull.vela.lantern', 'utility-1'], ['hull.vela.lantern', 'utility-2'], ['hull.tessel.osprey', 'weapon-1']];
      for (const [id, anchor] of cases) {
        const meta = registry.sprites[id]!;
        const owner = lifeOwners(layersOf(meta), meta.size);
        const s = createLife(meta.life!);
        fly(s, 900, (p) => ({ throttle: 1, vy: p.vy - 2.5 }));
        const a = meta.anchors.find((x) => x.id === anchor)!;
        const moved = lifeMountShift(s, owner, meta.size, meta.pivot, a.x, a.y);
        expect(moved.dx !== 0 || moved.dy !== 0, `${id} ${anchor} rides its part`).toBe(true);
        for (const slot of mainsOf(id)) {
          const m = meta.anchors.find((x) => x.id === slot)!;
          expect(lifeMountShift(s, owner, meta.size, meta.pivot, m.x, m.y), `${id} ${slot}`).toEqual({ dx: 0, dy: 0 });
        }
      }
    });
  });

  it('a flare opens the part a pixel each side with no hole in the middle (the Kestrel nozzle no longer reads as two lobes)', () => {
    let checked = 0;
    for (const [id, meta] of living) {
      const life = meta.life!;
      const layers = layersOf(meta);
      for (const [n, part] of life.parts.entries()) {
        if (![part.surge, part.brake, part.boost].some((m) => m !== null && m[4] > 0)) continue;
        const one = [layers[n]!];
        const pad = life.pad;
        const W = meta.size[0] + pad * 2;
        const row = (shown: number[], y: number): number[] => {
          const img = compose(meta, one, Int8Array.from(shown));
          const xs: number[] = [];
          for (let x = 0; x < W; x++) if (img[((y + pad) * W + x) * 4 + 3]! > 0) xs.push(x);
          return xs;
        };
        for (let y = part.y; y < part.y + part.h; y++) {
          const rest = row([0, 0, 0, 0, 0], y);
          if (rest.length === 0 || rest[rest.length - 1]! - rest[0]! + 1 !== rest.length) continue;
          const open = row([0, 0, 0, 0, 1], y);
          expect(open.length, `${id} ${part.id} row ${y}`).toBe(rest.length + 2);
          expect(open[open.length - 1]! - open[0]! + 1, `${id} ${part.id} row ${y} has a hole`).toBe(open.length);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
