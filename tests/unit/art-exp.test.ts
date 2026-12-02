import { describe, expect, it } from 'vitest';
import { Palette } from '../../tools/art/lib/palette.ts';
import { Raster } from '../../tools/art/lib/raster.ts';
import { LIGHT_PROFILES, paletteSlots, spriteLight, spriteLightFromNormal } from '../../tools/art/lib/sprite-light.ts';
import { CLIP_TICKS_PER_FRAME, creatureClipFrame } from '../../src/render/creature-clip.ts';

const palette = Palette.load('art/style/palette.json');
const slots = paletteSlots(palette);
const hex = (ramp: string, tone: number): [number, number, number, number] => {
  const c = palette.colour(ramp, tone);
  return [c[0], c[1], c[2], 255];
};

/** A 9x9 steel block with a navy outline in an 11x11 frame. */
function block(): Raster {
  const r = new Raster(11, 11);
  for (let y = 1; y < 10; y++) for (let x = 1; x < 10; x++) r.set(x, y, x === 1 || y === 1 || x === 9 || y === 9 ? hex('space-navy', 0) : hex('steel', 2));
  return r;
}

describe('normal-map light data (M6-ART-EXP experiment)', () => {
  it('takes the tilt from the map (green up becomes sprite y down) and keeps which pixels are lit and their slots', () => {
    const base = spriteLight(block(), 'station', slots);
    const map = new Raster(11, 11);
    // Every pixel faces right and up, 45 degrees off the viewer.
    map.fill([128 + 90, 128 + 90, 128 + 90, 255]);
    const out = spriteLightFromNormal(base, map, 'station');
    const s = LIGHT_PROFILES.station.strength;
    const [r, g, b] = out.get(5, 5);
    expect(b).toBe(base.get(5, 5)[2]);
    expect((r - 128) / 127).toBeCloseTo(s / Math.sqrt(3), 1);
    expect((g - 128) / 127).toBeCloseTo(-s / Math.sqrt(3), 1);
    // Outline and transparent pixels stay unlit and untouched.
    expect(out.get(1, 1)).toEqual(base.get(1, 1));
    expect(out.get(0, 0)).toEqual(base.get(0, 0));
  });

  it('leaves a pixel as the silhouette had it where the map is empty, and refuses a map of another size', () => {
    const base = spriteLight(block(), 'station', slots);
    const empty = new Raster(11, 11);
    expect(spriteLightFromNormal(base, empty, 'station').data).toEqual(base.data);
    expect(() => spriteLightFromNormal(base, new Raster(10, 11), 'station')).toThrow();
  });
});

describe('creature clips (M6-ART-EXP)', () => {
  const clips = { idle: ['i0', 'i1', 'i2'], attack: ['a0', 'a1'] };

  it('loops idle, switches to attack while attacking, and steps every few ticks', () => {
    const at = (tick: number, attacking = false): string | null => creatureClipFrame(clips, attacking, tick, 'x', false);
    const first = at(0);
    expect(clips.idle).toContain(first);
    expect(at(CLIP_TICKS_PER_FRAME * 3)).toBe(first);
    expect(at(CLIP_TICKS_PER_FRAME)).not.toBe(first);
    expect(clips.attack).toContain(at(5, true));
  });

  it('keeps the still sprite with no clips, under Reduce motion, or for a bad tick; falls back to idle without an attack clip', () => {
    expect(creatureClipFrame(undefined, false, 10, 'x', false)).toBeNull();
    expect(creatureClipFrame(clips, true, 10, 'x', true)).toBeNull();
    expect(creatureClipFrame(clips, false, Number.NaN, 'x', false)).toBeNull();
    expect(['i0', 'i1']).toContain(creatureClipFrame({ idle: ['i0', 'i1'] }, true, 4, 'x', false));
  });

  it('offsets creatures by id so a school does not move in step', () => {
    const ids = ['enemy.instance.1', 'enemy.instance.2', 'enemy.instance.3', 'enemy.instance.4'];
    const frames = new Set(ids.map((id) => creatureClipFrame(clips, false, 0, id, false)));
    expect(frames.size).toBeGreaterThan(1);
  });
});
