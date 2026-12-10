import { describe, expect, it } from 'vitest';
import type { RegistrySprite } from '../../src/render/asset-registry.ts';
import { CRADLE_RIG, cradleRigMoves, createCradleRig, holdJaw, openJaw, rockRim, stepCradleRig, type CradleRigInput, type CradleRigState } from '../../src/render/cradle-rig.ts';
import { atRest, composeLife, createLife, lifeMountShift, lifeOwners, poseKey, setLifeRig, type LifeLayer } from '../../src/render/ship-life.ts';
import { EMITTERS, STASIS_TONES, stasisFieldPixels } from '../../src/render/stasis-field.ts';
import { ASTEROID_KINDS } from '../../src/domain/sector.ts';
import { buildArt } from '../../tools/art/lib/build.ts';

// M7-SHIP-SCALE-CAPITAL (rock capture ticket 2), refitted in M7-WORLDBREAKER-LOOK: the Worldbreaker's cradle rig
// (src/render/cradle-rig.ts), the ship life's rigged moves that draw its open field-holder arms
// (src/render/ship-life.ts setLifeRig) and the stasis field between them (src/render/stasis-field.ts).

const IDLE: CradleRigInput = { held: null, jaws: { open: false, width: 0 }, docked: false, braking: 0, turnRate: 0, let: false, dtMs: 16, reducedMotion: false };
const RADII = ASTEROID_KINDS.map((k) => k.radius);

function run(s: CradleRigState, input: Partial<CradleRigInput>, ms: number): ReturnType<typeof stepCradleRig> {
  let pose = stepCradleRig(s, { ...IDLE, ...input });
  for (let t = 16; t < ms; t += 16) pose = stepCradleRig(s, { ...IDLE, ...input, let: false });
  return pose;
}

describe('cradle rig', () => {
  it('keeps the arms at rest with nothing near, and spreads them toward a rock that fits, wider for a bigger one', () => {
    const s = createCradleRig();
    expect(run(s, {}, 500)).toEqual({ jaw: 0, pin: 0, field: 0, rock: null, let: false });
    // A boulder (r 27): jaws width 56, each arm 7 px out; it takes a moment, then holds.
    const opening = stepCradleRig(s, { ...IDLE, jaws: { open: true, width: 56 } });
    expect(opening.jaw).toBeGreaterThanOrEqual(0);
    expect(opening.jaw).toBeLessThan(7);
    expect(run(s, { jaws: { open: true, width: 56 } }, 1000).jaw).toBe(7);
    expect([20, 34, 56].map(openJaw)).toEqual([3, 5, 7]);
    // Deselected: back to rest.
    expect(run(s, {}, 1000).jaw).toBe(0);
  });

  it('brings the arms in round a held rock, never into it: the lock pins stop the field gap off its rim, as far as the tips allow', () => {
    for (const radius of RADII) {
      const jaw = holdJaw(radius);
      expect(jaw).toBeLessThanOrEqual(0);
      expect(jaw).toBeGreaterThanOrEqual(-CRADLE_RIG.closeMax);
      // The lock pin's face, from the centre line, once locked.
      const face = CRADLE_RIG.emitterReach + jaw - CRADLE_RIG.pinTravel;
      expect(face - rockRim(radius), `r ${radius}`).toBeGreaterThanOrEqual(CRADLE_RIG.fieldGap);
    }
    // The boulder fills the ring: the arms come in less than for the small ones.
    expect(holdJaw(27)).toBeGreaterThan(holdJaw(9));
  });

  it('locks on a held rock: the arms come in, then the pins run in and the field comes up a step a pixel', () => {
    for (const radius of RADII) {
      const s = createCradleRig();
      run(s, { jaws: { open: true, width: Math.ceil(radius * 2) + 2 } }, 1000);
      const caught = stepCradleRig(s, { ...IDLE, held: { radius } });
      expect(caught.pin).toBe(0);
      expect(caught.field).toBe(1);
      expect(caught.rock).toEqual({ x: 0, y: 0 });
      const locked = run(s, { held: { radius } }, 1500);
      expect(locked.jaw).toBe(holdJaw(radius));
      expect(locked.pin).toBe(CRADLE_RIG.pinTravel);
      expect(locked.field).toBe(CRADLE_RIG.fieldFull);
    }
  });

  it('settles the rock forward on braking and lags it outside a turn, more for a big rock; none under Reduce motion', () => {
    const big = createCradleRig();
    run(big, { held: { radius: 27 } }, 600);
    expect(run(big, { held: { radius: 27 }, braking: 1 }, 1000).rock).toEqual({ x: 0, y: -CRADLE_RIG.settleBigPx });
    expect(run(big, { held: { radius: 27 }, turnRate: 1 }, 1000).rock).toEqual({ x: -1, y: 0 });
    expect(run(big, { held: { radius: 27 }, turnRate: -1 }, 1000).rock).toEqual({ x: 1, y: 0 });
    const small = createCradleRig();
    expect(run(small, { held: { radius: 9 }, braking: 1 }, 1000).rock).toEqual({ x: 0, y: -CRADLE_RIG.settleSmallPx });
    // Reduce motion: the information at once (in, locked, the field up), the rock still.
    const calm = createCradleRig();
    const still = stepCradleRig(calm, { ...IDLE, held: { radius: 27 }, braking: 1, turnRate: 2, reducedMotion: true });
    expect(still).toEqual({ jaw: holdJaw(27), pin: CRADLE_RIG.pinTravel, field: CRADLE_RIG.fieldFull, rock: { x: 0, y: 0 }, let: false });
  });

  it('hands the rock over at a dock: pins back, arms out past rest, the field fading, the rock pushed slowly out ahead', () => {
    const s = createCradleRig();
    run(s, { held: { radius: 16 } }, 1500);
    const start = stepCradleRig(s, { ...IDLE, held: { radius: 16 }, docked: true });
    expect(start.rock!.y).toBeGreaterThan(-CRADLE_RIG.handPushPx);
    expect(start.field).toBe(CRADLE_RIG.fieldFull);
    const half = run(s, { held: { radius: 16 }, docked: true }, CRADLE_RIG.handMs / 2);
    expect(half.field).toBeLessThan(CRADLE_RIG.fieldFull);
    expect(half.field).toBeGreaterThan(0);
    const pushed = run(s, { held: { radius: 16 }, docked: true }, CRADLE_RIG.handMs);
    expect(pushed).toEqual({ jaw: CRADLE_RIG.handOpenPx, pin: 0, field: 0, rock: { x: 0, y: -CRADLE_RIG.handPushPx }, let: false });
    // Delivered: the rock leaves (the scene drifts it off) and the arms go back to rest.
    const gone = stepCradleRig(s, { ...IDLE, docked: true, let: true });
    expect(gone.let).toBe(true);
    expect(gone.rock).toBeNull();
    expect(gone.field).toBe(0);
    expect(run(s, { docked: true }, 1500).jaw).toBe(0);
  });

  it('moves each arm out (or in) and each lock pin in from its arm', () => {
    expect(cradleRigMoves({ jaw: -11, pin: 2 })).toEqual([
      { part: 'clawL', dx: 11 },
      { part: 'clawR', dx: -11 },
      { part: 'pinL', dx: 13 },
      { part: 'pinR', dx: -13 },
    ]);
    expect(cradleRigMoves({ jaw: 7, pin: 0 })).toEqual([
      { part: 'clawL', dx: -7 },
      { part: 'clawR', dx: 7 },
      { part: 'pinL', dx: -7 },
      { part: 'pinR', dx: 7 },
    ]);
  });
});

describe('the stasis field', () => {
  const locked = { jaw: holdJaw(27), pin: CRADLE_RIG.pinTravel, field: CRADLE_RIG.fieldFull, rock: { x: 0, y: 0 } };
  const out: number[] = [];
  const pixels = (pose: Parameters<typeof stasisFieldPixels>[0], radius: number, ms: number, still: boolean): number[] => {
    stasisFieldPixels(pose, radius, ms, still, out);
    return out.slice();
  };

  it('is off with no rock or no strength, and drawn in whole pixels of the magic tones only', () => {
    expect(pixels({ ...locked, rock: null }, 27, 0, false)).toEqual([]);
    expect(pixels({ ...locked, field: 0 }, 27, 0, false)).toEqual([]);
    for (const radius of RADII) {
      const p = pixels({ ...locked, jaw: holdJaw(radius) }, radius, 480, false);
      expect(p.length).toBeGreaterThan(0);
      for (let i = 0; i < p.length; i += 3) {
        expect(Number.isInteger(p[i]) && Number.isInteger(p[i + 1])).toBe(true);
        expect(STASIS_TONES).toContain(p[i + 2]);
      }
    }
  });

  it('links all six emitter nodes to the rock: a beam leaves each node and none reaches inside the rock rim', () => {
    for (const radius of RADII) {
      const pose = { ...locked, jaw: holdJaw(radius) };
      const p = pixels(pose, radius, 0, true);
      const at = new Set<string>();
      for (let i = 0; i < p.length; i += 3) at.add(`${p[i]},${p[i + 1]}`);
      for (const e of EMITTERS) {
        const shift = e.pin ? -pose.jaw + pose.pin : -pose.jaw;
        expect(at.has(`${e.x + shift},${e.y}`), `port ${e.y}`).toBe(true);
        expect(at.has(`${-(e.x + shift) - 1},${e.y}`), `starboard ${e.y}`).toBe(true);
      }
      const [cx, cy] = CRADLE_RIG.rockAt;
      for (let i = 0; i < p.length; i += 3) expect(Math.hypot(p[i]! + 0.5 - cx, p[i + 1]! + 0.5 - cy)).toBeGreaterThan(rockRim(radius));
    }
  });

  it('runs its pulses and shimmer in time, and holds them still under Reduce motion', () => {
    expect(pixels(locked, 27, 0, false)).not.toEqual(pixels(locked, 27, 600, false));
    expect(pixels(locked, 27, 0, true)).toEqual(pixels(locked, 27, 99_999, true));
    // Weaker while the arms come in: fewer pixels at strength 1 than at full.
    expect(pixels({ ...locked, field: 1, pin: 0 }, 27, 0, true).length).toBeLessThan(pixels(locked, 27, 0, true).length);
  });
});

describe('the Worldbreaker arms drawn by rigged moves', () => {
  const art = buildArt();
  const registry = art.json.get('registry.json') as { sprites: Record<string, RegistrySprite> };
  const meta = registry.sprites['hull.union.worldbreaker']!;
  const layers: LifeLayer[] = meta.life!.parts.map((part) => {
    const f = art.life.frames.get(part.frame)!;
    return { part, colour: f.colour.data, light: f.light.data };
  });
  const pad = meta.life!.pad;
  const W = meta.size[0] + pad * 2;
  const compose = (rig: Int8Array | null): Uint8Array => {
    const colour = new Uint8Array(W * (meta.size[1] + pad * 2) * 4);
    composeLife(layers, meta.size, pad, new Int8Array(layers.length * 5), colour, new Uint8Array(colour.length), null, null, rig);
    return colour;
  };
  const alpha = (c: Uint8Array, x: number, y: number): number => c[((y + pad) * W + x + pad) * 4 + 3]!;
  const [px, py] = meta.pivot;
  const [rx, ry] = CRADLE_RIG.rockAt;
  /** The nearest drawn hull pixel left of the centre line on the grip row: the port lock pin's face. */
  const portFace = (c: Uint8Array): number => {
    for (let x = px + rx - 1; x >= 0; x--) if (alpha(c, x, py + ry) !== 0) return px - (x + 1);
    return -1;
  };

  it('has the arm and pin parts the rig moves', () => {
    for (const id of ['clawL', 'clawR', 'pinL', 'pinR']) expect(meta.life!.parts.some((p) => p.id === id), id).toBe(true);
  });

  it('shows the plain atlas pose with every rigged move at zero, and a new pose once the arms move', () => {
    const life = createLife(meta.life!);
    expect(atRest(life)).toBe(true);
    const key = poseKey(life);
    expect(compose(new Int8Array(layers.length * 2))).toEqual(compose(null));
    for (const m of cradleRigMoves({ jaw: -11, pin: 2 })) expect(setLifeRig(life, m.part, m.dx, 0)).toBe(true);
    expect(atRest(life)).toBe(false);
    expect(poseKey(life)).not.toBe(key);
    expect(setLifeRig(life, 'no-such-part', 1, 0)).toBe(false);
  });

  it('stands open round an empty ring at rest, its emitters where the rig says, and closes on a boulder with the field gap left', () => {
    const rest = compose(null);
    // The ring is open across the grip row and wider than any rock; the pin faces stand emitterReach from the centre.
    expect(portFace(rest)).toBe(CRADLE_RIG.emitterReach);
    for (let x = -CRADLE_RIG.emitterReach; x < CRADLE_RIG.emitterReach - 1; x++) expect(alpha(rest, px + rx + x, py + ry), `x ${x}`).toBe(0);
    // The open top of the ring: the tips stand apart (open arcs, not a closed disc).
    expect(alpha(rest, px, py - 130)).toBe(0);
    const life = createLife(meta.life!);
    for (const m of cradleRigMoves({ jaw: holdJaw(27), pin: CRADLE_RIG.pinTravel })) setLifeRig(life, m.part, m.dx, 0);
    const held = compose(life.rig);
    expect(portFace(held) - rockRim(27)).toBeGreaterThanOrEqual(CRADLE_RIG.fieldGap);
    // Even closed as far as they go, the tips do not meet.
    const most = createLife(meta.life!);
    for (const m of cradleRigMoves({ jaw: -CRADLE_RIG.closeMax, pin: 0 })) setLifeRig(most, m.part, m.dx, 0);
    const shut = compose(most.rig);
    for (let y = py - 135; y < py - 115; y++) expect(alpha(shut, px, y), `y ${y - py}`).toBe(0);
  });

  it('carries a gun or tool seated on an arm with it', () => {
    const life = createLife(meta.life!);
    const owner = lifeOwners(layers, meta.size);
    const clawL = meta.life!.parts.findIndex((p) => p.id === 'clawL');
    setLifeRig(life, 'clawL', -7, 0);
    // A point on the left arm's own pixels moves with it.
    let at = -1;
    for (let i = 0; i < owner.length && at < 0; i++) if (owner[i] === clawL) at = i;
    const x = (at % meta.size[0]) - px;
    const y = Math.floor(at / meta.size[0]) - py;
    expect(lifeMountShift(life, owner, meta.size, meta.pivot, x, y).dx).toBe(-7);
  });
});
