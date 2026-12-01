import { describe, expect, it } from 'vitest';
import { buildArt } from '../../tools/art/lib/build.ts';
import { Palette } from '../../tools/art/lib/palette.ts';
import { Raster } from '../../tools/art/lib/raster.ts';
import { LIGHT_PROFILES, paletteSlots, rampTable, spriteLamps, spriteLight } from '../../tools/art/lib/sprite-light.ts';
import { depthBlur, softenRows } from '../../src/render/depth-blur.ts';
import type { AssetRegistry } from '../../src/render/asset-registry.ts';
import { flicker, lampLights, MAX_LOCAL_LIGHTS, pickLights, sunVector, type LocalLight } from '../../src/render/sprite-light.ts';
import { renderSkyFrame, SkyBody, type SkyGiantSpec } from '../../src/render/sky-body.ts';

const palette = Palette.load('art/style/palette.json');
const slots = paletteSlots(palette);
const rampNames = Object.keys(palette.data.ramps);
const hex = (ramp: string, tone: number): [number, number, number, number] => {
  const c = palette.colour(ramp, tone);
  return [c[0], c[1], c[2], 255];
};

/** A 9×9 steel block with a navy outline, a glow pixel in the middle and transparent surroundings. */
function block(): Raster {
  const r = new Raster(11, 11);
  for (let y = 1; y < 10; y++) for (let x = 1; x < 10; x++) r.set(x, y, x === 1 || y === 1 || x === 9 || y === 9 ? hex('space-navy', 0) : hex('steel', 2));
  r.set(5, 5, hex('coolant-teal', palette.data.ramps['coolant-teal']!.length - 1));
  return r;
}

const tilt = (light: Raster, x: number, y: number): [number, number] => {
  const [r, g] = light.get(x, y);
  return [(r - 128) / 127, (g - 128) / 127];
};

describe('sprite light data (compiler)', () => {
  it('codes each lit pixel with its own ramp and tone, and leaves outlines, glows and empty pixels unlit', () => {
    const light = spriteLight(block(), 'station', slots);
    const steel = rampNames.indexOf('steel');
    expect(light.get(3, 3)[2]).toBe(1 + steel * 8 + 2);
    expect(light.get(1, 1)[2]).toBe(0); // outline
    expect(light.get(5, 5)[2]).toBe(0); // glow
    expect(light.get(0, 0)[2]).toBe(0); // transparent
    // Always opaque, so no browser alpha handling can touch the data.
    for (let i = 3; i < light.data.length; i += 4) expect(light.data[i]).toBe(255);
  });

  it('tilts edges outward (a lit rim on the side toward the light) and keeps a ship rim to the first pixels', () => {
    const light = spriteLight(block(), 'ship', slots);
    expect(tilt(light, 2, 5)[0]).toBeLessThan(-0.4); // left edge faces left
    expect(tilt(light, 8, 5)[0]).toBeGreaterThan(0.4); // right edge faces right
    expect(tilt(light, 5, 2)[1]).toBeLessThan(-0.4); // top edge faces up
    const mid = tilt(light, 4, 4);
    expect(Math.hypot(mid[0], mid[1])).toBeLessThan(0.45);
    for (let y = 0; y < 11; y++)
      for (let x = 0; x < 11; x++) {
        const [nx, ny] = tilt(light, x, y);
        expect(Math.hypot(nx, ny)).toBeLessThanOrEqual(LIGHT_PROFILES.ship.strength + 0.02);
      }
  });

  it('marks unlit kinds (effects, icons) unlit everywhere and lights only a rock body ramp, never its ore marks', () => {
    const fx = spriteLight(block(), 'unlit', slots);
    for (let i = 2; i < fx.data.length; i += 4) expect(fx.data[i]).toBe(0);
    const rock = spriteLight(block(), 'rock', slots, 'belt-rock');
    expect(rock.get(3, 3)[2]).toBe(0); // steel is not this rock's body
  });

  it('builds a ramp table with each ramp in its row and the last tone repeated', () => {
    const t = rampTable(palette);
    rampNames.forEach((name, row) => {
      const ramp = palette.data.ramps[name]!;
      for (let x = 0; x < 8; x++) expect(t.get(x, row)).toEqual(hex(name, Math.min(ramp.length - 1, x)));
    });
  });

  it('finds lamps from emission anchors first, then glowing pixels spread apart', () => {
    const r = block();
    expect(spriteLamps(r, [5.5, 5.5], [{ type: 'emission', x: 0, y: 4 }], slots, 4, 3)).toEqual([[0, 4], [0, 0]]);
    expect(spriteLamps(r, [5.5, 5.5], [{ type: 'emission', x: 0, y: 4 }], slots)).toEqual([[0, 4]]); // too close to the anchor
    expect(spriteLamps(r, [5.5, 5.5], [], slots, 4, 100)).toEqual([[0, 0]]);
  });

  // Compiles the whole art set inside the test: its own timeout.
  it('lays the light data out exactly like the atlas, gives every station lamps data and every sector a star', { timeout: 60_000 }, () => {
    const build = buildArt();
    expect(build.errors).toEqual([]);
    const atlas = build.images.get('sprites.png')!;
    const light = build.images.get('sprites-light.png')!;
    expect([light.width, light.height]).toEqual([atlas.width, atlas.height]);
    for (let i = 0; i < atlas.data.length; i += 4) if (atlas.data[i + 3] === 0) expect(light.data[i + 2]).toBe(0);
    const registry = build.json.get('registry.json') as AssetRegistry;
    expect(registry.atlas.light).toBe('sprites-light.png');
    for (const [id, s] of Object.entries(registry.sprites)) if (id.startsWith('station.')) expect(Array.isArray(s.lamps), id).toBe(true);
    for (const bg of Object.values(registry.backgrounds)) {
      expect(bg.light.strength, bg.id).toBeGreaterThan(0);
      for (const l of bg.layers) {
        if (!l.sky || l.sky.kind === 'sun' || l.sky.kind === 'leviathan') continue;
        const off = Math.abs((((l.sky.light.azimuth - bg.light.azimuth) % 360) + 540) % 360 - 180);
        expect(off, `${l.id} terminator against the sector's star`).toBeLessThanOrEqual(50);
      }
    }
  });
});

describe('sprite light (runtime, pure half)', () => {
  it('points toward the star, scaled by its strength', () => {
    const [x, y] = sunVector({ azimuth: -135, strength: 0.8 });
    expect(x).toBeCloseTo(-0.8 / Math.SQRT2);
    expect(y).toBeCloseTo(-0.8 / Math.SQRT2);
    expect(sunVector({ azimuth: 0, strength: 2 })[0]).toBeCloseTo(1);
  });

  it('keeps only lights that reach the view, the strongest first, at most the shader limit, stably', () => {
    const view = { x: 0, y: 0, w: 100, h: 100 };
    const lights: LocalLight[] = [
      { x: 50, y: 50, radius: 20, strength: 0.5 },
      { x: 300, y: 50, radius: 20, strength: 1 }, // far off screen
      { x: 115, y: 50, radius: 20, strength: 1 }, // reaches in from the right
      { x: 50, y: 50, radius: 0, strength: 1 },
      { x: 10, y: 10, radius: 20, strength: 0.5 },
    ];
    expect(pickLights(lights, view)).toEqual([lights[2], lights[0], lights[4]]);
    const many = Array.from({ length: 20 }, (_, i) => ({ x: 50, y: 50, radius: 10 + i, strength: 1 }));
    const picked = pickLights(many, view);
    expect(picked).toHaveLength(MAX_LOCAL_LIGHTS);
    expect(picked[0]!.radius).toBe(29);
  });

  it('turns lamp points with their station', () => {
    const [l] = lampLights(100, 100, Math.PI / 2, [[10, 0]], 30, 0.4);
    expect(l!.x).toBeCloseTo(100);
    expect(l!.y).toBeCloseTo(110);
    expect(l!.radius).toBe(30);
  });

  it('never flickers with Reduce motion', () => {
    for (let f = 0; f < 50; f++) expect(flicker(f, 3, true)).toBe(1);
    const values = new Set(Array.from({ length: 24 }, (_, f) => flicker(f, 0, false)));
    expect(values.size).toBeGreaterThan(1);
    for (const v of values) expect(v).toBeGreaterThanOrEqual(0.85);
  });
});

describe('background planets (M6-ART-LIGHT-01)', () => {
  const giant: SkyGiantSpec = {
    kind: 'giant', seed: 77, radius: 40, ramp: palette.data.ramps['industrial-ochre']!, maxTone: 3, night: palette.data.ramps['space-navy']![1]!,
    storms: null, aurora: null, atmosphere: [palette.data.ramps['industrial-ochre']![1]!, palette.data.ramps['industrial-ochre']![4]!], ring: null,
    roll: 0, pitch: 10, light: { azimuth: -135, elevation: 20, sway: 0, period: 0 }, spin: 2, crop: null, clouds: { cover: 0.3, drift: 1.6 },
  };

  it('draws a cloud deck that slides over the bands at its own rate, and nothing moves when time stands still', () => {
    const clear = renderSkyFrame({ ...giant, clouds: null }, 0).pixels;
    const cloudy = renderSkyFrame(giant, 0).pixels;
    expect(cloudy).not.toEqual(clear);
    // Same frame at the same time (Reduce motion freezes the clock): identical.
    expect(renderSkyFrame(giant, 12).pixels).toEqual(renderSkyFrame(giant, 12).pixels);
    // Clouds faster than the surface: the clouds' frame-to-frame change exceeds the clear planet's.
    const diff = (a: Uint32Array, b: Uint32Array): number => a.reduce((n, v, i) => n + (v !== b[i] ? 1 : 0), 0);
    expect(diff(renderSkyFrame(giant, 0).pixels, renderSkyFrame(giant, 20).pixels)).toBeGreaterThan(diff(clear, renderSkyFrame({ ...giant, clouds: null }, 20).pixels));
  });

  it('softens a living frame like the far sky, inside its budget, without touching the hard-pixel frame', () => {
    const body = new SkyBody(giant, { soften: 0.6 });
    let steps = 0;
    while (!body.work(0, 2000)) {
      expect(body.spent).toBeLessThanOrEqual(2000 + body.width * 6);
      steps++;
    }
    expect(steps).toBeGreaterThan(1);
    expect(body.pixels).toEqual(renderSkyFrame(giant, 0).pixels);
    const bytes = new Uint8Array(body.display.buffer);
    const want = depthBlur(new Uint8Array(body.pixels.buffer), body.width, body.height, false, { passes: 1, mix: 0.6 });
    let worst = 0;
    for (let i = 0; i < bytes.length; i++) worst = Math.max(worst, Math.abs(bytes[i]! - want[i]!));
    expect(worst).toBeLessThanOrEqual(1);
  });

  it('softens rows in bands that join without seams', () => {
    const w = 7;
    const h = 6;
    const src = new Uint8Array(w * h * 4).map((_, i) => (i % 4 === 3 ? (i % 3 === 0 ? 0 : 255) : (i * 37) % 256));
    const whole = new Uint8Array(src.length);
    softenRows(src, whole, w, h, 0, h, 0.6);
    const parts = new Uint8Array(src.length);
    softenRows(src, parts, w, h, 0, 2, 0.6);
    softenRows(src, parts, w, h, 2, h, 0.6);
    expect(parts).toEqual(whole);
  });
});

describe('pose frames are lit like their ship (M6-SHIP-ANIM-01 with M6-ART-LIGHT-01)', () => {
  type Frames = { frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }> };
  const cut = (atlas: Raster, f: { x: number; y: number; w: number; h: number }): Raster => {
    const r = new Raster(f.w, f.h);
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) r.set(x, y, atlas.get(f.x + x, f.y + y));
    return r;
  };
  const build = buildArt();

  it('gives every pose frame ship light data in poses-light.png, laid out like poses.png', () => {
    expect(build.errors).toEqual([]);
    const poses = build.images.get('poses.png')!;
    const light = build.images.get('poses-light.png')!;
    expect([light.width, light.height]).toEqual([poses.width, poses.height]);
    const registry = build.json.get('registry.json') as AssetRegistry;
    expect(registry.poses?.light).toBe('poses-light.png');
    const frames = (build.json.get('poses.json') as Frames).frames;
    expect(Object.keys(frames).length).toBeGreaterThan(0);
    for (const [id, f] of Object.entries(frames)) expect(cut(light, f.frame).data, id).toEqual(spriteLight(cut(poses, f.frame), 'ship', slots).data);
  });

  it('lights a posed Kestrel exactly like its rest frame wherever the pose left the pixels around it alone (thrust, brake, dock, hit, loose)', () => {
    const registry = build.json.get('registry.json') as AssetRegistry;
    const spriteFrames = (build.json.get('sprites.json') as Frames).frames;
    const poseFrames = (build.json.get('poses.json') as Frames).frames;
    const restMeta = registry.sprites['ship.kestrel.base']!;
    const restLight = cut(build.images.get('sprites-light.png')!, spriteFrames['ship.kestrel.base']!.frame);
    const rest = cut(build.images.get('sprites.png')!, spriteFrames['ship.kestrel.base']!.frame);
    const poses = Object.entries(restMeta.anim!.poses);
    expect(poses.map(([name]) => name)).toEqual(expect.arrayContaining(['thrust-1', 'dock-1', 'hit', 'loose']));
    const margin = LIGHT_PROFILES.ship.depth + 1;
    for (const [name, pose] of poses) {
      const f = poseFrames[pose.frame];
      if (!f) continue; // a pose identical to the rest frame shares it
      const light = cut(build.images.get('poses-light.png')!, f.frame);
      const posed = cut(build.images.get('poses.png')!, f.frame);
      // The posed pixel over a rest pixel (pivots aligned); outside the frame reads as empty.
      const at = (rx: number, ry: number): string => posed.get(rx + pose.pivot[0], ry + pose.pivot[1]).join();
      const same = (rx: number, ry: number): boolean => at(rx, ry) === rest.get(rx + restMeta.pivot[0], ry + restMeta.pivot[1]).join();
      let compared = 0;
      for (let y = 0; y < restMeta.size[1]; y++)
        for (let x = 0; x < restMeta.size[0]; x++) {
          const rx = x - restMeta.pivot[0];
          const ry = y - restMeta.pivot[1];
          // Light is worked out from the pixels around each pixel: where the pose changed none of them, it must match.
          let near = false;
          for (let j = -margin; j <= margin && !near; j++) for (let k = -margin; k <= margin && !near; k++) near = !same(rx + k, ry + j);
          if (near) continue;
          const px = rx + pose.pivot[0];
          const py = ry + pose.pivot[1];
          if (px < 0 || py < 0 || px >= f.frame.w || py >= f.frame.h) continue;
          expect(light.get(px, py), `${name} at ${rx},${ry}`).toEqual(restLight.get(x, y));
          compared++;
        }
      expect(compared, name).toBeGreaterThan(50);
    }
  });
});
