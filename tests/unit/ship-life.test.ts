import { describe, expect, it } from 'vitest';
import type { RegistryLife, RegistrySprite } from '../../src/render/asset-registry.ts';
import { atRest, composeLife, createLife, lifeOwners, lifeReach, lifeShifts, stepLife, type LifeInput, type LifeLayer, type LifeState } from '../../src/render/ship-life.ts';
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

const partIndex = (life: RegistryLife, id: string): number => life.parts.findIndex((p) => p.id === id);
/** A part's shown dy (index 1 of its five pose components). */
const dyOf = (s: LifeState, life: RegistryLife, id: string): number => s.shown[partIndex(life, id) * 5 + 1]!;

describe('ship life part layers', () => {
  it('compiles without errors, for the four showcase hulls (and every loadout of the Kestrel)', () => {
    expect(art.life.errors).toEqual([]);
    const ids = living.map(([id]) => id);
    for (const id of ['ship.kestrel.base', 'hull.vela.needle', 'hull.pelagi.manta', 'hull.chantry.taproot']) expect(ids, id).toContain(id);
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

  it('moves the Kestrel the way it is written: pods lag back under thrust, push forward on the brake, both sides alike', () => {
    const life = registry.sprites['ship.kestrel.base']!.life!;
    const go = createLife(life);
    const cruising = fly(go, 400, (p) => ({ throttle: 1, vy: p.vy - 2.5 }));
    expect(dyOf(go, life, 'podL')).toBeGreaterThan(0);
    expect(dyOf(go, life, 'podR')).toBe(dyOf(go, life, 'podL'));
    fly(go, 300, (p) => ({ throttle: 0, braking: true, vy: Math.min(0, p.vy + 4) }), cruising);
    expect(dyOf(go, life, 'podL')).toBeLessThan(0);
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
});
