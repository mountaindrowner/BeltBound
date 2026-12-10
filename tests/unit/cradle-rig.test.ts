import { describe, expect, it } from 'vitest';
import type { RegistrySprite } from '../../src/render/asset-registry.ts';
import { CRADLE_RIG, cradleRigMoves, createCradleRig, stepCradleRig, type CradleRigInput, type CradleRigState } from '../../src/render/cradle-rig.ts';
import { atRest, composeLife, createLife, lifeMountShift, lifeOwners, poseKey, setLifeRig, type LifeLayer } from '../../src/render/ship-life.ts';
import { buildArt } from '../../tools/art/lib/build.ts';

// M7-SHIP-SCALE-CAPITAL (rock capture ticket 2): the Worldbreaker's cradle rig (src/render/cradle-rig.ts) and the ship
// life's rigged moves (src/render/ship-life.ts setLifeRig) that draw it.

const IDLE: CradleRigInput = { held: null, jaws: { open: false, width: 0 }, docked: false, braking: 0, turnRate: 0, let: false, dtMs: 16, reducedMotion: false };

function run(s: CradleRigState, input: Partial<CradleRigInput>, ms: number): ReturnType<typeof stepCradleRig> {
  let pose = stepCradleRig(s, { ...IDLE, ...input });
  for (let t = 16; t < ms; t += 16) pose = stepCradleRig(s, { ...IDLE, ...input, let: false });
  return pose;
}

describe('cradle rig', () => {
  it('keeps the jaws shut with nothing near, and opens them to half the read model width toward a rock that fits', () => {
    const s = createCradleRig();
    expect(run(s, {}, 500)).toEqual({ jaw: 0, pin: 0, rock: null, let: false });
    // A boulder (r 27): jaws width 56, each jaw 28 px out; it takes a moment, then holds.
    const opening = stepCradleRig(s, { ...IDLE, jaws: { open: true, width: 56 } });
    expect(opening.jaw).toBeGreaterThan(0);
    expect(opening.jaw).toBeLessThan(28);
    expect(run(s, { jaws: { open: true, width: 56 } }, 1000).jaw).toBe(28);
    // Deselected: they close again.
    expect(run(s, {}, 1000).jaw).toBe(0);
  });

  it('closes on a held rock a pixel into its rim, then slides the lock pins in', () => {
    for (const radius of [9, 16, 27]) {
      const s = createCradleRig();
      run(s, { jaws: { open: true, width: Math.ceil(radius * 2) + 2 } }, 1000);
      const caught = stepCradleRig(s, { ...IDLE, held: { radius } });
      expect(caught.pin).toBe(0);
      expect(caught.rock).toEqual({ x: 0, y: 0 });
      const locked = run(s, { held: { radius } }, 1000);
      expect(locked.jaw).toBe(radius - CRADLE_RIG.bite);
      expect(locked.pin).toBe(CRADLE_RIG.pinTravel);
    }
  });

  it('springs the jaws straight to a rock caught while they were shut (no rock inside a jaw)', () => {
    const s = createCradleRig();
    expect(stepCradleRig(s, { ...IDLE, held: { radius: 16 } }).jaw).toBe(15);
  });

  it('settles the rock forward on braking and lags it outside a turn, more for a big rock; none under Reduce motion', () => {
    const big = createCradleRig();
    run(big, { held: { radius: 27 } }, 600);
    expect(run(big, { held: { radius: 27 }, braking: 1 }, 1000).rock).toEqual({ x: 0, y: -CRADLE_RIG.settleBigPx });
    expect(run(big, { held: { radius: 27 }, turnRate: 1 }, 1000).rock).toEqual({ x: -1, y: 0 });
    expect(run(big, { held: { radius: 27 }, turnRate: -1 }, 1000).rock).toEqual({ x: 1, y: 0 });
    const small = createCradleRig();
    expect(run(small, { held: { radius: 9 }, braking: 1 }, 1000).rock).toEqual({ x: 0, y: -CRADLE_RIG.settleSmallPx });
    const calm = createCradleRig();
    const still = run(calm, { held: { radius: 27 }, braking: 1, turnRate: 2, reducedMotion: true }, 200);
    expect(still).toEqual({ jaw: 26, pin: CRADLE_RIG.pinTravel, rock: { x: 0, y: 0 }, let: false });
  });

  it('hands the rock over at a dock: pins back, jaws off the rock, the rock pushed slowly out ahead', () => {
    const s = createCradleRig();
    run(s, { held: { radius: 16 } }, 1000);
    const start = stepCradleRig(s, { ...IDLE, held: { radius: 16 }, docked: true });
    expect(start.rock!.y).toBeGreaterThan(-CRADLE_RIG.handPushPx);
    const pushed = run(s, { held: { radius: 16 }, docked: true }, CRADLE_RIG.handMs + 200);
    expect(pushed).toEqual({ jaw: 16 + CRADLE_RIG.handOpenPx, pin: 0, rock: { x: 0, y: -CRADLE_RIG.handPushPx }, let: false });
    // Delivered: the rock leaves (the scene drifts it off) and the jaws close.
    const gone = stepCradleRig(s, { ...IDLE, docked: true, let: true });
    expect(gone.let).toBe(true);
    expect(gone.rock).toBeNull();
    expect(run(s, { docked: true }, 1500).jaw).toBe(0);
  });

  it('moves each jaw out and each lock pin in from its jaw', () => {
    expect(cradleRigMoves({ jaw: 26, pin: 2, rock: null, let: false })).toEqual([
      { part: 'clawL', dx: -26 },
      { part: 'clawR', dx: 26 },
      { part: 'pinL', dx: -24 },
      { part: 'pinR', dx: 24 },
    ]);
  });
});

describe('the Worldbreaker jaws drawn by rigged moves', () => {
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

  it('has the jaw and pin parts the rig moves', () => {
    for (const id of ['clawL', 'clawR', 'pinL', 'pinR']) expect(meta.life!.parts.some((p) => p.id === id), id).toBe(true);
  });

  it('shows the plain atlas pose with every rigged move at zero, and a new pose once the jaws move', () => {
    const life = createLife(meta.life!);
    expect(atRest(life)).toBe(true);
    const key = poseKey(life);
    expect(compose(new Int8Array(layers.length * 2))).toEqual(compose(null));
    for (const m of cradleRigMoves({ jaw: 26, pin: 2, rock: null, let: false })) expect(setLifeRig(life, m.part, m.dx, 0)).toBe(true);
    expect(atRest(life)).toBe(false);
    expect(poseKey(life)).not.toBe(key);
    expect(setLifeRig(life, 'no-such-part', 1, 0)).toBe(false);
  });

  it('shuts the grip line when empty and opens a gap as wide as the rock when it holds a boulder', () => {
    const shut = compose(null);
    expect(alpha(shut, px + rx, py + ry)).toBe(255);
    const life = createLife(meta.life!);
    for (const m of cradleRigMoves({ jaw: 26, pin: 0, rock: null, let: false })) setLifeRig(life, m.part, m.dx, 0);
    const open = compose(life.rig);
    // The grip line is open across the middle of the rock (the gap is the move itself), and the jaws stand round it.
    for (let x = -20; x < 20; x++) expect(alpha(open, px + rx + x, py + ry), `x ${x}`).toBe(0);
    let left = -1;
    for (let x = px; x >= 0 && left < 0; x--) if (alpha(open, x, py + ry) !== 0) left = x;
    expect(px - (left + 1)).toBeGreaterThanOrEqual(26);
  });

  it('carries a gun or tool seated on a jaw with it', () => {
    const life = createLife(meta.life!);
    const owner = lifeOwners(layers, meta.size);
    const clawL = meta.life!.parts.findIndex((p) => p.id === 'clawL');
    setLifeRig(life, 'clawL', -20, 0);
    // A point on the left jaw's own pixels moves with it.
    let at = -1;
    for (let i = 0; i < owner.length && at < 0; i++) if (owner[i] === clawL) at = i;
    const x = (at % meta.size[0]) - px;
    const y = Math.floor(at / meta.size[0]) - py;
    expect(lifeMountShift(life, owner, meta.size, meta.pivot, x, y).dx).toBe(-20);
  });
});
