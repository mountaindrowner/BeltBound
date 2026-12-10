import { describe, expect, it } from 'vitest';
import type { RegistrySprite } from '../../src/render/asset-registry.ts';
import { HOSTILE_CHARGE_HOLD_MS, hostileLifeCues, hostileLifeMemory, type HostileLifeRead } from '../../src/render/hostile-life.ts';
import { HEADING_STEPS, quantizeHeading } from '../../src/render/pixel-math.ts';
import { composeLife, createLife, lifeOwners, lifePixelShift, lifeShifts, lifeTilt, mountPixel, stepLife, type LifeInput, type LifeLayer } from '../../src/render/ship-life.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { magicLook, magicSheet } from '../../src/render/ship-magic.ts';

// M7-SHIP-LIFE-POLISH: hostile cues from hostile state (src/render/hostile-life.ts), and the joint and pinhole fill in
// composeLife (src/render/ship-life.ts).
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

/** A pose from `part move` pairs (dx, dy, lean, sweep, flare). */
function pose(meta: RegistrySprite, moves: Record<string, Partial<Record<'dx' | 'dy' | 'lean' | 'sweep' | 'flare', number>>>): Int8Array {
  const shown = new Int8Array(meta.life!.parts.length * 5);
  for (const [id, m] of Object.entries(moves)) {
    const i = meta.life!.parts.findIndex((p) => p.id === id);
    if (i < 0) throw new Error(`no part ${id}`);
    ['dx', 'dy', 'lean', 'sweep', 'flare'].forEach((k, j) => (shown[i * 5 + j] = m[k as 'dx'] ?? 0));
  }
  return shown;
}

/** Hull pixels (opaque at rest) left open with all four neighbours drawn: a see-through pinhole. */
function pinholes(meta: RegistrySprite, rest: Uint8Array, now: Uint8Array): number {
  const pad = meta.life!.pad;
  const W = meta.size[0] + pad * 2;
  const H = meta.size[1] + pad * 2;
  const on = (c: Uint8Array, x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && c[(y * W + x) * 4 + 3] !== 0;
  let n = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(rest, x, y) && !on(now, x, y) && on(now, x - 1, y) && on(now, x + 1, y) && on(now, x, y - 1) && on(now, x, y + 1)) n++;
  return n;
}

const read: HostileLifeRead = { share: 0.5, attacking: true, shield: 100_000, shieldMax: 200_000, launched: false, dead: false, paused: false, dtMs: 1000 / 60 };

describe('hostile ship life cues (M7-SHIP-LIFE-POLISH)', () => {
  it('reads speed and weapons hot as before, and leaves heat and cargo neutral (a hostile has neither)', () => {
    const cues = hostileLifeCues(hostileLifeMemory(), read);
    expect(cues.speedShare).toBe(0.5);
    expect(cues.combat).toBe(true);
    expect(cues.heat).toBe(0);
    expect(cues.cargo).toBe(0);
    expect(cues.launch).toBe(false);
    expect(hostileLifeCues(hostileLifeMemory(), { ...read, attacking: false }).combat).toBe(false);
  });

  it('holds the Arcshell refill while the shield rises, then lets go; not on the first frame or at full', () => {
    const mem = hostileLifeMemory();
    expect(hostileLifeCues(mem, read).wardCharging).toBe(false);
    expect(hostileLifeCues(mem, { ...read, shield: 101_000 }).wardCharging).toBe(true);
    // Between ticks the shield holds; the cue holds for a while.
    expect(hostileLifeCues(mem, { ...read, shield: 101_000, dtMs: HOSTILE_CHARGE_HOLD_MS / 2 }).wardCharging).toBe(true);
    expect(hostileLifeCues(mem, { ...read, shield: 101_000, dtMs: HOSTILE_CHARGE_HOLD_MS }).wardCharging).toBe(false);
    // Rising to full is the end of the refill, not more of it.
    const full = hostileLifeMemory();
    hostileLifeCues(full, { ...read, shield: 199_000 });
    expect(hostileLifeCues(full, { ...read, shield: 200_000 }).wardCharging).toBe(false);
    // Paused: nothing is measured and the hold does not run down.
    const held = hostileLifeMemory();
    hostileLifeCues(held, read);
    hostileLifeCues(held, { ...read, shield: 102_000 });
    expect(hostileLifeCues(held, { ...read, shield: 102_000, paused: true, dtMs: 10_000 }).wardCharging).toBe(true);
  });

  it('breaks the shell when the shield falls to nothing, once; a ship with no shield never does', () => {
    const mem = hostileLifeMemory();
    hostileLifeCues(mem, read);
    expect(hostileLifeCues(mem, { ...read, shield: 0 }).wardBroke).toBe(true);
    expect(hostileLifeCues(mem, { ...read, shield: 0 }).wardBroke).toBe(false);
    const bare = hostileLifeMemory();
    hostileLifeCues(bare, { ...read, shield: 0, shieldMax: 0 });
    expect(hostileLifeCues(bare, { ...read, shield: 0, shieldMax: 0 }).wardBroke).toBe(false);
  });

  it('passes a missile launch through, never while paused or disabled; a disabled ship shows no cue but its speed', () => {
    expect(hostileLifeCues(hostileLifeMemory(), { ...read, launched: true }).launch).toBe(true);
    expect(hostileLifeCues(hostileLifeMemory(), { ...read, launched: true, paused: true }).launch).toBe(false);
    const mem = hostileLifeMemory();
    hostileLifeCues(mem, read);
    const dead = hostileLifeCues(mem, { ...read, launched: true, shield: 150_000, dead: true });
    expect(dead).toMatchObject({ speedShare: 0.5, combat: false, launch: false, wardCharging: false, wardBroke: false });
  });

  it('plays the Bastion arc on a hostile refilling its shield and the Chimera reel on a hostile launch', () => {
    const still: LifeInput = { throttle: 0, braking: false, vx: 0, vy: 0, heading: 0, dock: 0, stage: 0, dead: false, hitFrom: null, shotAt: null, boost: false, dtMs: 1000 / 60, seed: 7, reducedMotion: false };
    // The Helix arcshell frigate's Bastion: its shield rises tick by tick and the projector arc sweeps.
    const bastion = registry.sprites['hull.helix.bastion']!;
    const b = createLife(bastion.life!);
    const mem = hostileLifeMemory();
    let peak = 0;
    for (let f = 0; f < 60; f++) {
      const cues = hostileLifeCues(mem, { ...read, attacking: false, share: 0, shield: 100_000 + Math.floor(f / 2) * 500 });
      stepLife(b, { ...still, ...cues });
      bastion.life!.parts.forEach((p, i) => {
        if (p.ward) peak = Math.max(peak, Math.abs(b.shown[i * 5 + 3]!));
      });
    }
    expect(peak).toBeGreaterThan(0);
    // The Breaker's Chimera: a launch jerks the reel.
    const chimera = registry.sprites['hull.ragline.chimera']!;
    const c = createLife(chimera.life!);
    let jerk = 0;
    // The reel lags 400 ms behind the launch.
    for (let f = 0; f < 60; f++) {
      stepLife(c, { ...still, ...hostileLifeCues(hostileLifeMemory(), { ...read, attacking: false, share: 0, launched: f === 0 }) });
      chimera.life!.parts.forEach((p, i) => {
        if (p.launch) jerk = Math.max(jerk, Math.abs(c.shown[i * 5]!));
      });
    }
    expect(jerk).toBeGreaterThan(0);
  });
});

describe('joints and pinholes (M7-SHIP-LIFE-POLISH)', () => {
  it('leaves every rest pose exactly as the atlas part layers compose it', () => {
    for (const [, meta] of living) {
      const layers = layersOf(meta);
      const rest = new Int8Array(meta.life!.parts.length * 5);
      const pad = meta.life!.pad;
      const a = compose(meta, layers, rest);
      // The same rest pose drawn layer by layer, with no fill at all.
      const W = meta.size[0] + pad * 2;
      const b = new Uint8Array(a.length);
      const owner = lifeOwners(layers, meta.size);
      for (let y = 0; y < meta.size[1]; y++)
        for (let x = 0; x < meta.size[0]; x++) {
          const n = owner[y * meta.size[0] + x]!;
          if (n < 0) continue;
          const p = layers[n]!.part;
          const s = ((y - p.y) * p.w + x - p.x) * 4;
          b.set(layers[n]!.colour.subarray(s, s + 4), ((y + pad) * W + x + pad) * 4);
        }
      expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
    }
  });

  it('stretches a leaning part across its joint: the Wasp mandibles, the Gnat boom and the damaged Jackal engine stay joined', () => {
    const cases: [string, Parameters<typeof pose>[1]][] = [
      ['hull.helix.wasp', { mandL: { lean: 1 }, mandR: { lean: -1 } }],
      ['hull.ragline.gnat', { boom: { lean: -1 } }],
      ['hull.ragline.jackal', { port: { dy: 1, lean: -1 } }],
      ['hull.union.mule', { rack4L: { dy: 1, lean: -1 } }],
    ];
    for (const [id, moves] of cases) {
      const meta = registry.sprites[id]!;
      const layers = layersOf(meta);
      const shown = pose(meta, moves);
      const rest = compose(meta, layers, new Int8Array(shown.length));
      const now = compose(meta, layers, shown);
      // No hull pixel left open between drawn hull on both sides of a row (the crack the lean used to open).
      const pad = meta.life!.pad;
      const W = meta.size[0] + pad * 2;
      const on = (c: Uint8Array, x: number, y: number): boolean => x >= 0 && x < W && c[(y * W + x) * 4 + 3] !== 0;
      let cracks = 0;
      for (let y = 0; y < meta.size[1] + pad * 2; y++)
        for (let x = 0; x < W; x++) if (on(rest, x, y) && !on(now, x, y) && on(now, x - 1, y) && (on(now, x + 1, y) || on(now, x + 2, y))) cracks++;
      expect(cracks, id).toBe(0);
    }
  });

  it('closes pinholes but keeps the Osprey seams opening on a stop (by design)', () => {
    const osprey = registry.sprites['hull.tessel.osprey']!;
    const layers = layersOf(osprey);
    const brake = pose(osprey, { sideL: { dy: 1 }, sideR: { dy: 1 }, wingL: { dx: -1, dy: 1 }, wingR: { dx: 1 }, sternL: { dy: 1 }, sternR: { dy: 1 }, sternC: { dy: 1 }, prow: { dy: 1 }, upL: { dy: 1 }, upR: { dy: 1 }, podL: { dy: 1 }, podR: { dy: 1 }, tipL: { dx: -1 } });
    const rest = compose(osprey, layers, new Int8Array(brake.length));
    const now = compose(osprey, layers, brake);
    let opened = 0;
    for (let i = 3; i < rest.length; i += 4) if (rest[i] !== 0 && now[i] === 0) opened++;
    // A seam several pixels long still opens.
    expect(opened).toBeGreaterThan(8);
    for (const [id, meta] of living) {
      const lay = layersOf(meta);
      const r = compose(meta, lay, new Int8Array(meta.life!.parts.length * 5));
      // A sample of hard poses: every part one pixel each way and leaning both ways.
      for (const v of [-1, 1]) {
        const shown = new Int8Array(meta.life!.parts.length * 5);
        meta.life!.parts.forEach((p, i) => {
          if (p.id === 'core') return;
          shown[i * 5 + (i % 2 === 0 ? 0 : 1)] = v;
          shown[i * 5 + 2] = v;
        });
        expect(pinholes(meta, r, compose(meta, lay, shown)), `${id} ${v}`).toBe(0);
      }
    }
  });
});

describe('attachments lean with their part (M7-SHIP-LIFE-POLISH)', () => {
  it('turns a plume with the leaning nacelle it leaves, one half heading step for a 1 px lean', () => {
    const meta = registry.sprites['ship.kestrel.base']!;
    const owner = lifeOwners(layersOf(meta), meta.size);
    const life = createLife(meta.life!);
    const nozzle = meta.engine!.nozzles[0]!;
    const at = mountPixel(owner, meta.size, meta.pivot, nozzle.x, nozzle.y);
    const n = owner[at]!;
    expect(lifeTilt(life, n)).toBe(0);
    // Lean the nacelle (its pod and the nozzle riding it) a pixel.
    meta.life!.parts.forEach((p, i) => {
      if (p.reach[1] === meta.life!.parts[n]!.reach[1] && p.pivot[0] === meta.life!.parts[n]!.pivot[0]) life.shown[i * 5 + 2] = 1;
    });
    const tilt = lifeTilt(life, n);
    expect(tilt).toBeCloseTo(-Math.atan(1 / meta.life!.parts[n]!.reach[1]), 6);
    // As the scene draws it: one 64th of a turn, toward the side the stern rows shift.
    expect(quantizeHeading(tilt, HEADING_STEPS * 2)).toBeCloseTo((-Math.PI * 2) / (HEADING_STEPS * 2), 6);
    // No part, or the core (never leans): no tilt.
    expect(lifeTilt(life, -1)).toBe(0);
  });

  it('moves the Chimera crystal with its leaning arm, which the part boxes did not', () => {
    const meta = registry.sprites['hull.ragline.chimera']!;
    const owner = lifeOwners(layersOf(meta), meta.size);
    const life = createLife(meta.life!);
    const arm = meta.life!.parts.findIndex((p) => p.id === 'armL');
    // Turning (lean 2) while sliding (lean 1): the arm at its most, 3 px.
    life.shown[arm * 5 + 2] = 3;
    // The piece's middle, pivot-relative, as src/render/ship-magic-layer.ts reads it.
    const sheet = magicSheet(meta.magic!, magicLook(meta.magic!, undefined, meta.magic!.glint));
    const ax = sheet.x + sheet.w / 2;
    const ay = sheet.y + sheet.h / 2;
    const at = mountPixel(owner, meta.size, meta.pivot, ax, ay);
    expect(owner[at]).toBe(arm);
    const moved = lifePixelShift(life, arm, at % meta.size[0], Math.floor(at / meta.size[0]));
    expect(Math.abs(moved.dx)).toBeGreaterThan(0);
    // The old box lookup: a lean alone moves no box.
    expect(lifeShifts(life, meta.pivot)).toEqual([]);
  });
});
