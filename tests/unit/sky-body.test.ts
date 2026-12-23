import { describe, expect, it } from 'vitest';
import { buildArt } from '../../tools/art/lib/build.ts';
import type { AssetRegistry, RegistryBackgroundLayer } from '../../src/render/asset-registry.ts';
import {
  advanceSkyClock, driftOffset, lightAt, packColour, renderSkyFrame, rimPulse, SkyBody, skyColours, SkyScheduler, skyWindow, type SkyBodySpec, type SkyGiantSpec,
} from '../../src/render/sky-body.ts';

const build = buildArt();
const registry = build.json.get('registry.json') as AssetRegistry;
const skyLayers: (RegistryBackgroundLayer & { sky: SkyBodySpec })[] = Object.values(registry.backgrounds).flatMap((bg) => bg.layers.filter((l): l is RegistryBackgroundLayer & { sky: SkyBodySpec } => l.sky !== undefined));

/** Opaque pixels and the set of colours (as #RRGGBB) of a packed frame; also checks hard alpha. */
function inspect(pixels: Uint32Array): { opaque: number; colours: Set<string>; partial: number } {
  const bytes = new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength);
  const colours = new Set<string>();
  let opaque = 0;
  let partial = 0;
  for (let i = 0; i < bytes.length; i += 4) {
    const a = bytes[i + 3]!;
    if (a === 0) continue;
    if (a !== 255) partial++;
    opaque++;
    colours.add('#' + [bytes[i]!, bytes[i + 1]!, bytes[i + 2]!].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase());
  }
  return { opaque, colours, partial };
}

function changed(a: Uint32Array, b: Uint32Array): number {
  let n = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++;
  return n;
}

describe('living sky bodies', () => {
  it('every sector has a living sky, each with a massive body (a planet or sun at least 160 px across)', () => {
    for (const bg of Object.values(registry.backgrounds)) {
      const bodies = bg.layers.filter((l) => l.sky);
      expect(bodies.length, bg.id).toBeGreaterThan(0);
      expect(Math.max(...bodies.map((l) => l.sky!.radius)), bg.id).toBeGreaterThanOrEqual(80);
    }
    // Four systems of three sectors, Pale's three (whose massive body is the comet: its coma radius), and Nacre's three
    // (M4-17a: the gas shell, and in the Nursery the leviathan, half its length), Red Meridian's three (M8-WORLD-RED:
    // the red sun itself, vast, rising out of a corner), and Terminus's three (M8-WORLD-TERMINUS: the eclipsed white star,
    // a sun behind a dark disc).
    expect(Object.keys(registry.backgrounds).length).toBe(18 + 3 + 3);
  });

  it('compiles frame t = 0 of the same model the renderer animates (PNG pixels match the runtime model exactly)', () => {
    for (const layer of skyLayers) {
      const png = build.images.get(layer.file)!;
      const frame = renderSkyFrame(layer.sky, 0);
      expect([frame.width, frame.height], layer.id).toEqual([png.width, png.height]);
      expect(Buffer.from(new Uint8Array(frame.pixels.buffer)).equals(Buffer.from(png.data)), layer.id).toBe(true);
    }
  });

  it('is deterministic: the same spec and time give the same pixels, built in one go or a few rows at a time', () => {
    for (const layer of skyLayers.slice(0, 6)) {
      const whole = renderSkyFrame(layer.sky, 41.5).pixels;
      const body = new SkyBody(layer.sky);
      body.renderFrame(3);
      let done = false;
      for (let k = 0; k < 10_000 && !done; k++) done = body.work(41.5, 777);
      expect(done, layer.id).toBe(true);
      expect(changed(whole, body.pixels), layer.id).toBe(0);
    }
  });

  // Renders every sky four times: its own timeout (a loaded machine), the assertions unchanged.
  it('draws only palette colours with hard alpha at every moment', { timeout: 30_000 }, () => {
    const allowed = build.palette.allColours();
    for (const layer of skyLayers) {
      for (const c of skyColours(layer.sky)) expect(allowed.has(c), `${layer.id} spec ${c}`).toBe(true);
      for (const t of [0, 13.25, 287, 3600.5]) {
        const { colours, partial } = inspect(renderSkyFrame(layer.sky, t).pixels);
        expect(partial, `${layer.id} t=${t}`).toBe(0);
        for (const c of colours) expect(allowed.has(c), `${layer.id} t=${t} ${c}`).toBe(true);
      }
    }
  });

  it('moves, calmly: every giant and sun changes over half a minute, but only a small share of pixels flips in a second', { timeout: 30_000 }, () => {
    for (const layer of skyLayers) {
      const a = renderSkyFrame(layer.sky, 20).pixels;
      const b = renderSkyFrame(layer.sky, 21).pixels;
      const c = renderSkyFrame(layer.sky, 50).pixels;
      const { opaque } = inspect(a);
      if (layer.sky.kind !== 'moon') expect(changed(a, c), layer.id).toBeGreaterThan(opaque * 0.02);
      expect(changed(a, b) / opaque, layer.id).toBeLessThan(0.2);
    }
  });

  it('keeps the brightest ramp tone off the planets (bands and rings stay low-contrast behind play)', () => {
    for (const layer of skyLayers) {
      if (layer.sky.kind !== 'giant') continue;
      const spec: SkyGiantSpec = layer.sky;
      const top = spec.ramp[spec.ramp.length - 1]!;
      const ringTop = spec.ring ? spec.ring.ramp[spec.ring.ramp.length - 1]! : null;
      const limb = spec.atmosphere[1];
      for (const t of [0, 90]) {
        const { colours } = inspect(renderSkyFrame(spec, t).pixels);
        if (top !== limb) expect(colours.has(top), `${layer.id} surface top tone`).toBe(false);
        if (ringTop && ringTop !== limb && ringTop !== top) expect(colours.has(ringTop), `${layer.id} ring top tone`).toBe(false);
      }
    }
  });

  it('places a cropped body by its centre', () => {
    for (const layer of skyLayers) {
      const win = skyWindow(layer.sky);
      expect(layer.size, layer.id).toEqual([win.w, win.h]);
      const origin = layer.origin!;
      expect(origin[0] * win.w + win.x, layer.id).toBe(win.box.cx);
      expect(origin[1] * win.h + win.y, layer.id).toBe(win.box.cy);
    }
  });
});

describe('sky timing', () => {
  it('cycles: the rim pulse, the terminator swing and moon drift come back to where they started', () => {
    expect(rimPulse(3.1)).toBeCloseTo(rimPulse(3.1 + 7.5), 9);
    const light = { azimuth: -135, elevation: 30, sway: 7, period: 300 };
    const [x0, y0, z0] = lightAt(light, 12);
    const [x1, y1, z1] = lightAt(light, 312);
    expect([x1, y1, z1].map((v, i) => Math.abs(v - [x0, y0, z0][i]!))).toEqual([expect.closeTo(0, 9), expect.closeTo(0, 9), expect.closeTo(0, 9)]);
    // Light from the upper-left: negative x and y on screen.
    expect(x0).toBeLessThan(0);
    expect(y0).toBeLessThan(0);
    const drift = { amplitude: [12, 4] as const, period: 300 };
    expect(driftOffset(drift, 0)).toEqual([0, 0]);
    expect(driftOffset(drift, 300)).toEqual([0, 0]);
    expect(driftOffset(undefined, 99)).toEqual([0, 0]);
    expect(Math.abs(driftOffset(drift, 75)[0])).toBe(12);
  });

  it('follows the game ticks, starts at the compiled frame and freezes (without a jump afterwards) under Reduce motion or pause', () => {
    let clock = advanceSkyClock(null, 900, false);
    expect(clock).toEqual({ t: 0, tick: 900 });
    clock = advanceSkyClock(clock, 960, false);
    expect(clock.t).toBe(2);
    clock = advanceSkyClock(clock, 1500, true);
    expect(clock.t).toBe(2);
    clock = advanceSkyClock(clock, 1530, false);
    expect(clock.t).toBe(3);
    // A tick counter that went backwards (a loaded save) never runs time backwards.
    expect(advanceSkyClock(clock, 10, false).t).toBe(3);
  });

  it('shares a bounded pixel budget per frame and refreshes every body in turn', () => {
    const bodies = skyLayers.filter((l) => l.id.startsWith('bg.anchor.')).map((l) => new SkyBody(l.sky));
    const scheduler = new SkyScheduler(bodies);
    const budget = 5000;
    const completions: number[] = [];
    let steps = 0;
    while (completions.length < bodies.length * 2 && steps < 2000) {
      const t = steps / 60;
      completions.push(...scheduler.step(t, budget));
      const spent = bodies.reduce((sum, b) => sum + b.spent, 0);
      // A row at a time: the budget can be passed by at most one row's work (geometry, pixels, new surface cells).
      expect(spent).toBeLessThanOrEqual(budget + Math.max(...bodies.map((b) => b.width)) * 6);
      for (const b of bodies) b.spent = 0;
      steps++;
    }
    expect(completions).toEqual([0, 1, 0, 1]);
    const pixels = bodies.reduce((sum, b) => sum + b.width * b.height, 0);
    // Steady state: a full refresh of the sector's sky takes about pixels / budget frames (here a few per second at 60 fps).
    expect(steps).toBeLessThan((pixels / budget) * 2 * 2.5 + 10);
  });

  it('packs colours in memory order, whatever the platform', () => {
    const bytes = new Uint8Array(Uint32Array.of(packColour('#12AB3C')).buffer);
    expect([...bytes]).toEqual([0x12, 0xab, 0x3c, 255]);
  });
});
