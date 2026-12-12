import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { LIFE_MODES, type LifeModeName, type RegistryLife, type RegistrySprite } from '../../src/render/asset-registry.ts';
import { atRest, composeLife, createLife, forEachPuff, LIFE, lifeMode, lifeMountShift, lifeOwners, lifeReach, lifeShifts, modeCurve, mountPixel, pixelShift, puffCount, startMode, stepLife, type LifeInput, type LifeLayer, type LifeState } from '../../src/render/ship-life.ts';
import { buildArt } from '../../tools/art/lib/build.ts';
import { buildShipLife, LIFE_MAX_PARTS, lifeManifestSchema } from '../../tools/art/lib/ship-life.ts';
import { paletteSlots, spriteLight } from '../../tools/art/lib/sprite-light.ts';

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
    // v2 (M7-SHIP-LIFE-V2): the four showcase hulls have modes and vents; every manifest has at least one mode now.
    for (const id of SHOWCASE) expect(registry.sprites[id]!.life!.vents.length, id).toBeGreaterThan(0);
    for (const [id, meta] of living) expect(meta.life!.parts.some((p) => p.modes.some((m) => m !== null)), id).toBe(true);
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

  it('a flare opens the part (or just its mouth rows) a pixel each side with no hole in the middle (the Kestrel nozzle no longer reads as two lobes)', () => {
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
          // v2 (M7-SHIP-LIFE-V2): with `flareRows` only the mouth (the last rows) opens; the rows above hold still.
          if (part.flareRows > 0 && y < part.y + part.h - part.flareRows) {
            expect(open, `${id} ${part.id} row ${y} (above the mouth)`).toEqual(rest);
            continue;
          }
          expect(open.length, `${id} ${part.id} row ${y}`).toBe(rest.length + 2);
          expect(open[open.length - 1]! - open[0]! + 1, `${id} ${part.id} row ${y} has a hole`).toBe(open.length);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

// Ship life v2 (M7-SHIP-LIFE-V2, docs/design/ship-life/motion-vocabulary.md): modes, new channels, reflexes and puffs.
const SHOWCASE = ['ship.kestrel.base', 'hull.vela.needle', 'hull.pelagi.manta', 'hull.chantry.taproot'] as const;
const lifeOf = (id: string): RegistryLife => registry.sprites[id]!.life!;

/** The cues that wish each mode (cruise and park need flying and waiting, see their own test). */
const WISH: Partial<Record<LifeModeName, Partial<LifeInput>>> = { warp: { warp: true }, dock: { dock: 1 }, mining: { mining: true }, scan: { scanning: true }, combat: { combat: true } };

/** The pixel a part should show in a mode once reached (its pulse may add to it), clamped as the runtime clamps. */
function modeTarget(life: RegistryLife, n: number, mode: LifeModeName, pulsed: boolean): number[] {
  const p = life.parts[n]!;
  const pose = p.modes[LIFE_MODES.indexOf(mode)];
  return [0, 1, 2, 3, 4].map((k) => {
    const v = (pose?.move[k] ?? 0) + (pulsed ? (pose?.pulse?.move[k] ?? 0) : 0);
    return Math.min(k === 4 ? Math.min(2, p.max) : p.max, Math.max(k === 4 ? 0 : -p.max, Math.round(v)));
  });
}

/** Hold a mode's wish `ms`, recording every frame's shown pose. */
function intoMode(life: RegistryLife, mode: LifeModeName, ms: number, reducedMotion: boolean): { s: LifeState; frames: Int8Array[] } {
  const s = createLife(life);
  const frames: Int8Array[] = [];
  fly(s, ms, () => {
    frames.push(s.shown.slice());
    return {};
  }, { ...still, ...WISH[mode], reducedMotion });
  frames.push(s.shown.slice());
  return { s, frames };
}

describe('ship life v2: modes, channels, reflexes and puffs', () => {
  it('reaches every mode pose and settles there, on every living hull (the eight v1-made ones too), with and without Reduce motion', () => {
    for (const [id] of living) {
      const life = lifeOf(id);
      for (const mode of Object.keys(WISH) as LifeModeName[]) {
        for (const reduced of [false, true]) {
          // Long enough for the slowest maker (Taproot: 900 ms plus its lag), short of the idle breath. M7-SHIP-LIFE-05: a
          // capital's own shift and its latest part's lag are longer still, so it gets that long plus the same margin.
          const lagMs = Math.max(...life.parts.map((p) => p.lagMs));
          const { s, frames } = intoMode(life, mode, Math.max(1300, LIFE.modeDwellMs + life.feel.modeMs + lagMs + 300), reduced);
          expect(lifeMode(s), `${id} ${mode}`).toBe(mode);
          life.parts.forEach((p, n) => {
            if (p.id === 'core') return;
            const now = [...s.shown.subarray(n * 5, n * 5 + 5)];
            const pulse = p.modes[LIFE_MODES.indexOf(mode)]?.pulse;
            const ok = [modeTarget(life, n, mode, false), ...(pulse && !reduced ? [modeTarget(life, n, mode, true)] : [])];
            expect(ok.map(String), `${id} ${p.id} in ${mode}${reduced ? ' (reduced)' : ''}`).toContain(String(now));
            if (!reduced) return;
            // Reduce motion: the pose changes, but never swings past its mark on the way.
            const goal = modeTarget(life, n, mode, false);
            for (const f of frames) for (let k = 0; k < 5; k++) {
              const v = f[n * 5 + k]!;
              expect(Math.min(0, goal[k]!) <= v && v <= Math.max(0, goal[k]!), `${id} ${p.id} ${mode} k${k} reduced swings to ${v}`).toBe(true);
            }
          });
        }
      }
    }
  });

  it('settles past the mark and back when a maker asks for it (the Kestrel lifts its plates for a fight)', () => {
    // The curve: eased out, arrived by 65%, a bump between half and the end.
    expect(modeCurve(0).e).toBe(0);
    expect(modeCurve(0.65).e).toBeCloseTo(1, 6);
    expect(modeCurve(1).e).toBe(1);
    expect(modeCurve(0.4).bump).toBe(0);
    expect(modeCurve(0.75).bump).toBeCloseTo(1, 6);
    expect(modeCurve(1).bump).toBe(0);
    const life = lifeOf('ship.kestrel.base');
    expect(life.feel.settle).toBeGreaterThan(0.5);
    let passed = false;
    for (const mode of Object.keys(WISH) as LifeModeName[]) {
      const { frames } = intoMode(life, mode, 1300, false);
      life.parts.forEach((_p, n) => {
        const goal = modeTarget(life, n, mode, false);
        for (const f of frames) for (let k = 0; k < 4; k++) if (goal[k] !== 0 && Math.sign(f[n * 5 + k]!) === Math.sign(goal[k]!) && Math.abs(f[n * 5 + k]!) > Math.abs(goal[k]!)) passed = true;
      });
    }
    expect(passed).toBe(true);
  });

  it('shifts into cruise at speed, parks when long still, and unfolds after a Fold or a lane arrival', () => {
    const life = lifeOf('ship.kestrel.base');
    const go = createLife(life);
    fly(go, 900, (p) => ({ throttle: 1, vy: p.vy - 2, speedShare: 0.9 }));
    expect(lifeMode(go)).toBe('cruise');
    const still6 = createLife(life);
    fly(still6, LIFE.parkAfterMs + 400, () => ({}));
    expect(lifeMode(still6)).toBe('park');
    const fold = createLife(life);
    fly(fold, 50, (p) => ({ fold: p.fold === undefined }));
    expect(lifeMode(fold)).toBe('warp');
    fly(fold, LIFE.foldHoldMs + 1200, () => ({ fold: false }));
    expect(lifeMode(fold)).toBe(null);
    expect(atRest(fold)).toBe(true);
    const lane = createLife(life);
    startMode(lane, 'warp');
    stepLife(lane, still);
    expect(lifeMode(lane)).toBe('warp');
    expect(atRest(lane)).toBe(false);
    fly(lane, 1300, () => ({}));
    expect(lifeMode(lane)).toBe(null);
    expect(atRest(lane)).toBe(true);
  });

  /** A busy minute: every v2 cue at least once. */
  const busy = (i: number): Partial<LifeInput> => ({
    throttle: i % 90 < 40 ? 1 : 0,
    braking: i % 90 > 60,
    heading: Math.sin(i / 25) * 1.4,
    speedShare: (i % 90) / 90,
    heat: (i % 200) / 200,
    heatLocked: i % 200 > 185,
    heatRecovered: i % 200 === 199,
    cargo: Math.min(1, i / 300),
    wardCharging: i % 150 > 100,
    wardBroke: i === 140,
    mining: i > 200 && i < 260,
    scanning: i > 270 && i < 300,
    combat: i > 300,
    strafeKick: i === 210 ? 1 : 0,
    strafeReady: i === 260,
    cast: i === 230,
    launch: i === 320,
    dodge: i === 330 ? -1 : 0,
    bumpFrom: i === 340 ? 0.5 : null,
    bumpPower: 0.8,
    flinchFrom: i === 350 ? 2 : null,
    hitFrom: i === 360 ? -1 : null,
    shotAt: i % 30 === 0 ? 0 : null,
    fold: i === 380,
  });

  it('is deterministic through every v2 channel, reflex, mode and puff, and every living hull animates', () => {
    for (const [id] of living) {
      const run = (): string[] => {
        const s = createLife(lifeOf(id));
        const out: string[] = [];
        let input = still;
        for (let i = 0; i < 420; i++) {
          input = { ...input, ...busy(i) };
          stepLife(s, input);
          const puffs: number[] = [];
          forEachPuff(s, (_v, x, y, cells) => puffs.push(x, y, cells.length));
          out.push(`${s.shown.join(',')}|${lifeMode(s)}|${puffs.join(',')}`);
        }
        return out;
      };
      const a = run();
      expect(run(), id).toEqual(a);
      // Something moved, and the moves differ over time.
      expect(new Set(a).size, id).toBeGreaterThan(10);
    }
  });

  it('under Reduce motion: reflexes one pixel at most, puffs kept', () => {
    for (const [id] of living) {
      const life = lifeOf(id);
      const s = createLife(life);
      let input: LifeInput = { ...still, reducedMotion: true };
      let puffs = 0;
      for (let i = 0; i < 240; i++) {
        input = {
          ...input,
          hitFrom: i === 10 ? 0.7 : null,
          shotAt: i % 20 === 0 ? 0 : null,
          launch: i === 40,
          dodge: i === 60 ? 1 : 0,
          bumpFrom: i === 80 ? 2 : null,
          flinchFrom: i === 100 ? -2 : null,
          cast: i === 120,
          boost: i === 140,
          strafeKick: i === 160 ? -1 : 0,
          heatRecovered: i === 180,
          wardBroke: i === 200,
        };
        stepLife(s, input);
        for (let j = 0; j < s.shown.length; j++) expect(Math.abs(s.shown[j]!), `${id} step ${i}`).toBeLessThanOrEqual(1);
        puffs = Math.max(puffs, puffCount(s));
      }
      if (life.vents.length > 0) expect(puffs, id).toBeGreaterThan(0);
    }
  });

  it('puts every vent on its own part, and a puff blows from the side away from a STRAFE', () => {
    let vents = 0;
    for (const [id, meta] of living) {
      const life = meta.life!;
      const owner = lifeOwners(layersOf(meta), meta.size);
      for (const v of life.vents) {
        vents++;
        const n = owner[v.y * meta.size[0] + v.x]!;
        // On the bare hull a vent's pixel is its part's; on a loadout a kit may cover it, then it is still the part's nearest.
        if (n >= 0 && id.startsWith('hull.')) expect(life.parts[n]!.id, `${id} vent ${v.x},${v.y}`).toBe(v.part);
        // (mountPixel takes a pivot-relative point: the vent pixel's own corner.)
        expect(mountPixel(owner, meta.size, meta.pivot, v.x - meta.pivot[0], v.y - meta.pivot[1]), `${id} vent ${v.x},${v.y}`).toBeGreaterThanOrEqual(0);
      }
    }
    expect(vents).toBeGreaterThan(0);
    const life = lifeOf('hull.vela.needle');
    const s = createLife(life);
    stepLife(s, { ...still, strafeKick: 1 });
    const dirs = new Set<string>();
    forEachPuff(s, (v) => dirs.add(v.dir));
    expect([...dirs]).toEqual(['left']);
  });

  it('keeps guns and tools seated on the part they are mounted on, through every mode', () => {
    for (const id of ['ship.kestrel.base', 'hull.chantry.taproot']) {
      const meta = registry.sprites[id]!;
      const life = meta.life!;
      const layers = layersOf(meta);
      const owner = lifeOwners(layers, meta.size);
      const W = meta.size[0] + life.pad * 2;
      let moved = 0;
      for (const mode of Object.keys(WISH) as LifeModeName[]) {
        const { frames } = intoMode(life, mode, 1300, false);
        // Every fifth frame of the shift and the pulse.
        for (let f = 0; f < frames.length; f += 5) {
          const shown = frames[f]!;
          const colour = compose(meta, layers, shown);
          for (const a of meta.anchors) {
            if (a.type === 'exhaust') continue;
            // The pixel the mount is seated on (as ShipFx.mountShift finds it), and its part.
            const at = mountPixel(owner, meta.size, meta.pivot, a.x, a.y);
            if (at < 0) continue;
            const n = owner[at]!;
            const x = at % meta.size[0];
            const y = Math.floor(at / meta.size[0]);
            if (life.parts[n]!.id === 'core') continue;
            const [dx, dy] = pixelShift(life.parts[n]!, shown, n, x, y);
            if (dx !== 0 || dy !== 0) moved++;
            // The seat pixel moved by the same shift and is still drawn there (the gun is still on its part).
            const o = ((y + dy + life.pad) * W + x + dx + life.pad) * 4;
            expect(colour[o + 3], `${id} ${a.id} in ${mode}`).toBeGreaterThan(0);
          }
        }
      }
      expect(moved, id).toBeGreaterThan(0);
    }
  });

  it('reads hit, bump and near-miss angles as the scene measures them (atan2: 0 is east)', () => {
    const life = lifeOf('ship.kestrel.base');
    const n = life.parts.findIndex((p) => p.hit > 0 && p.id !== 'core');
    const first = (hitFrom: number, heading: number): [number, number] => {
      const s = createLife(life);
      const input = { ...still, heading };
      stepLife(s, { ...input, hitFrom });
      for (let i = 0; i < 20; i++) {
        const d: [number, number] = [s.shown[n * 5]!, s.shown[n * 5 + 1]!];
        if (d[0] !== 0 || d[1] !== 0) return d;
        stepLife(s, input);
      }
      return [0, 0];
    };
    // Shot from the east, facing north: knocked west. From the south (y down): knocked forward (toward the nose).
    expect(first(0, 0)[0]).toBeLessThan(0);
    expect(first(Math.PI / 2, 0)[1]).toBeLessThan(0);
    // Facing east, a shot from the east comes at the nose: knocked toward the stern.
    expect(first(0, Math.PI / 2)[1]).toBeGreaterThan(0);
  });

  it('covers every mode and pulse in the ward extents (reach within the pad)', () => {
    for (const [id, meta] of living) {
      for (const p of meta.life!.parts) {
        for (const pose of p.modes) {
          if (!pose) continue;
          for (let k = 0; k < 4; k++) expect(Math.abs(pose.move[k]! + (pose.pulse?.move[k] ?? 0)), `${id} ${p.id}`).toBeLessThanOrEqual(p.max);
        }
        expect(Math.max(lifeReach(p).x, lifeReach(p).y)).toBeLessThanOrEqual(meta.life!.pad);
      }
    }
  });

  it('still loads and animates an old (v1) manifest: its dock move becomes the dock mode, no vents', () => {
    const v1 = {
      approval: 'candidate',
      hull: 'hull.vela.needle',
      feel: { hz: 6.5, damping: 0.45, hold: 1, stick: 0, turnFull: 2.4, accelFull: 180 },
      parts: [
        { id: 'spike', rects: [[13, 0, 18, 6]], z: 1, pivot: [16, 7], max: 1, gap: 'stretch', brake: { dy: 1 }, hit: 1 },
        { id: 'nozL', rects: [[0, 41, 5, 44]], mirror: 'nozR', with: 'nacL', z: 2, boost: { flare: 1 } },
        { id: 'pylonL', rects: [[6, 24, 9, 28], [6, 34, 10, 37]], mirror: 'pylonR', with: 'nacL', z: 0, gap: 'stretch' },
        { id: 'nacL', rects: [[0, 19, 5, 44]], mirror: 'nacR', mirrorLagMs: 30, z: 1, pivot: [3, 30], max: 2, surge: { dy: -1 }, brake: { dx: 1, dy: 1 }, turn: { dx: -1, lean: 1 }, dock: { dx: 1, dy: -1 }, hit: 1, idle: { move: { dy: 1 }, periodMs: 2200, phase: 0 } },
      ],
    };
    const noted = { note: 'v1 Needle', ...v1, feel: { note: 'v1', ...v1.feel }, parts: v1.parts.map((p) => ({ note: p.id, ...p })) };
    const manifest = lifeManifestSchema.parse(noted);
    const sprite = art.sprites.get('hull.vela.needle')!;
    const recipe = art.recipes.get('hull.vela.needle')!;
    const slots = paletteSlots(art.palette);
    const built = buildShipLife([manifest], [{ id: sprite.id, hull: sprite.id, raster: sprite.raster, light: spriteLight(sprite.raster, 'ship', slots), pivot: sprite.pivot }], new Map([[recipe.id, { size: recipe.size, pivot: recipe.pivot }]]), slots);
    expect(built.errors).toEqual([]);
    const life = built.life.get('hull.vela.needle')!;
    expect(life.vents).toEqual([]);
    const nac = life.parts.findIndex((p) => p.id === 'nacL');
    expect(life.parts[nac]!.modes[LIFE_MODES.indexOf('dock')]?.move).toEqual([1, -1, 0, 0, 0]);
    const s = createLife(life);
    fly(s, 1300, () => ({}), { ...still, dock: 1 });
    expect(lifeMode(s)).toBe('dock');
    expect([s.shown[nac * 5], s.shown[nac * 5 + 1]]).toEqual([1, -1]);
    const go = createLife(life);
    fly(go, 400, (p) => ({ throttle: 1, vy: p.vy - 2.5 }));
    expect(go.shown[nac * 5 + 1]).toBeLessThan(0);
  });
});

/** M7-SHIP-LIFE-03: the four medium hulls, made with the v2 vocabulary from the start. */
const MEDIUM = ['hull.union.mole', 'hull.ragline.sifter', 'hull.ragline.shade', 'hull.helix.tern'];
/** A part's shown pose component k (0 dx, 1 dy, 2 lean, 3 sweep, 4 flare). */
const poseOf = (s: LifeState, life: RegistryLife, id: string, k: number): number => s.shown[partIndex(life, id) * 5 + k]!;

describe('ship life v2 finished on the next eight, and the four medium hulls (M7-SHIP-LIFE-03)', () => {
  it('compiles the four medium hulls as candidates, and every one of the twelve has side jets and a retro port on its parts', () => {
    const ids = living.map(([id]) => id);
    for (const id of MEDIUM) {
      expect(ids, id).toContain(id);
      expect(registry.sprites[id]!.life!.parts.length, id).toBeGreaterThanOrEqual(4);
      expect(registry.sprites[id]!.approval, id).toBe('candidate');
    }
    for (const id of [...SECOND_BATCH, ...MEDIUM]) {
      const vents = lifeOf(id).vents;
      expect(vents.some((v) => v.dir === 'left' || v.dir === 'right'), `${id} side jet`).toBe(true);
      expect(vents.some((v) => v.dir === 'fore'), `${id} retro port`).toBe(true);
      expect(vents.every((v) => v.part !== 'core'), `${id} vents ride parts`).toBe(true);
    }
  });

  it('holds a target lock and a boarding link on the parts that answer them, Reduce motion too, and lets go after', () => {
    const cases: [string, string, number, number, Partial<LifeInput>][] = [
      ['hull.ragline.gnat', 'plate', 1, -1, { locked: true }],
      ['hull.ragline.gnat', 'plate', 0, -1, { locked: true }],
      ['hull.helix.tern', 'gunL', 0, 1, { locked: true }],
      ['hull.helix.tern', 'gunR', 0, -1, { locked: true }],
      ['hull.ragline.jackal', 'claw', 1, -2, { boarding: true }],
      ['hull.ragline.jackal', 'jawL', 0, 1, { boarding: true }],
    ];
    for (const [id, part, k, want, cue] of cases) {
      const life = lifeOf(id);
      for (const reducedMotion of [false, true]) {
        const s = createLife(life);
        const held = fly(s, 1200, () => ({}), { ...still, ...cue, reducedMotion });
        expect(poseOf(s, life, part, k), `${id} ${part}${reducedMotion ? ' (reduced)' : ''}`).toBe(want);
        fly(s, 1500, () => ({ locked: false, boarding: false }), held);
        // Let go (the Gnat's plate may be breathing again once the ship is quiet, so only: no longer held).
        expect(poseOf(s, life, part, k), `${id} ${part} lets go`).not.toBe(want);
      }
      // Nothing else on a hull with no lock or boarding move answers them.
      const none = createLife(lifeOf('hull.union.mole'));
      fly(none, 1200, () => ({}), { ...still, ...cue });
      expect(atRest(none)).toBe(true);
    }
  });

  it("makes each hull's own move: the Mole's cutters alternate, the Wasp's flats open two detents, the Lantern's dish leads the turn", () => {
    const mole = lifeOf('hull.union.mole');
    const { frames } = intoMode(mole, 'mining', 2400, false);
    const L = partIndex(mole, 'cutterL');
    const R = partIndex(mole, 'cutterR');
    expect(frames.some((f) => f[L * 5 + 1] !== f[R * 5 + 1]), 'cutters out of step').toBe(true);
    expect(frames.some((f) => f[L * 5 + 1] === -2 || f[R * 5 + 1] === -2), 'a cutter bites').toBe(true);

    const wasp = lifeOf('hull.helix.wasp');
    const hot = createLife(wasp);
    fly(hot, 1500, () => ({}), { ...still, heat: 1 });
    expect(poseOf(hot, wasp, 'flatL', 0)).toBe(-2);
    expect(poseOf(hot, wasp, 'flatR', 0)).toBe(2);

    const lantern = lifeOf('hull.vela.lantern');
    const right = createLife(lantern);
    fly(right, 400, (p) => ({ heading: p.heading + 0.04 }));
    const left = createLife(lantern);
    fly(left, 400, (p) => ({ heading: p.heading - 0.04 }));
    expect(poseOf(right, lantern, 'dish', 0)).toBeGreaterThan(0);
    expect(poseOf(left, lantern, 'dish', 0)).toBe(-poseOf(right, lantern, 'dish', 0));
  });

  it("the Shade folds only its original nacelle at cruise; the Mule's dock wave runs fore to aft; the Burro forks at the dock; the Sifter's crane hauls", () => {
    const shade = lifeOf('hull.ragline.shade');
    const go = createLife(shade);
    fly(go, 2100, (p) => ({ throttle: 1, vy: p.vy - 2, speedShare: 0.9 }));
    expect(lifeMode(go)).toBe('cruise');
    expect(poseOf(go, shade, 'nacelle', 0)).toBe(1);
    // The welded pylon cannot fold (and has no thrust move): it stays put.
    for (let k = 0; k < 5; k++) expect(poseOf(go, shade, 'pylon', k), `pylon k${k}`).toBe(0);

    const mule = lifeOf('hull.union.mule');
    const docking = intoMode(mule, 'dock', 1300, false);
    const firstDown = (id: string): number => docking.frames.findIndex((f) => f[partIndex(mule, id) * 5 + 1] === 1);
    expect(firstDown('rack1L')).toBeGreaterThanOrEqual(0);
    expect(firstDown('rack1L')).toBeLessThan(firstDown('rack5L'));

    const burro = lifeOf('hull.union.burro');
    const forks = intoMode(burro, 'dock', 2400, false).frames.map((f) => f[partIndex(burro, 'prongL') * 5 + 1]);
    expect(forks).toContain(-1);
    expect(forks.slice(80)).toContain(0);

    const sifter = lifeOf('hull.ragline.sifter');
    const hauls = intoMode(sifter, 'mining', 2400, false).frames.map((f) => String([f[partIndex(sifter, 'clamp') * 5], f[partIndex(sifter, 'clamp') * 5 + 1]]));
    expect(hauls).toContain('1,-1');
    expect(hauls).toContain('0,0');
  });
});

/** M7-SHIP-LIFE-04: the ten heavy hulls (the two hostiles fly first), each with the mode its signature move lives in. */
const HEAVY: readonly (readonly [string, LifeModeName])[] = [
  ['hull.ragline.chimera', 'combat'], ['hull.helix.bastion', 'combat'], ['hull.union.dredger', 'mining'], ['hull.klykk.atlas', 'dock'], ['hull.helix.specter', 'scan'],
  ['hull.union.hammerhead', 'mining'], ['hull.glubbi.hearth', 'mining'], ['hull.vela.nomad', 'scan'], ['hull.meridian.reliquary', 'scan'], ['hull.union.titan', 'mining'],
];

describe('ship life on the heavy hulls (M7-SHIP-LIFE-04)', () => {
  it('compiles all ten as candidates, with vents, and moves parts in each signature mode', () => {
    for (const [id, mode] of HEAVY) {
      const meta = registry.sprites[id]!;
      expect(meta.approval, id).toBe('candidate');
      const life = meta.life!;
      expect(life.parts.length, id).toBeGreaterThanOrEqual(4);
      expect(life.vents.length, id).toBeGreaterThan(0);
      const { frames } = intoMode(life, mode, 2400, false);
      expect(frames.some((f) => f.some((v) => v !== 0)), `${id} ${mode}`).toBe(true);
    }
  });

  it('stages its heavy moves: the Bastion wall locks bow to stern, the Titan hoppers kick down the line in turn', () => {
    const bastion = lifeOf('hull.helix.bastion');
    const wall = intoMode(bastion, 'combat', 1600, false).frames;
    const firstOut = (id: string): number => wall.findIndex((f) => f[partIndex(bastion, id) * 5]! !== 0);
    expect(firstOut('tier1L')).toBeGreaterThanOrEqual(0);
    expect(firstOut('tier1L')).toBeLessThan(firstOut('tier2L'));
    expect(firstOut('tier2L')).toBeLessThan(firstOut('tier3L'));

    const titan = lifeOf('hull.union.titan');
    const line = intoMode(titan, 'mining', 4000, false).frames.slice(-150);
    const dy = (f: Int8Array, id: string): number => f[partIndex(titan, id) * 5 + 1]!;
    expect(line.some((f) => dy(f, 'hopper1L') === 1 && dy(f, 'hopper3L') === 0)).toBe(true);
    expect(line.some((f) => dy(f, 'hopper1L') === 0 && dy(f, 'hopper3L') === 1)).toBe(true);
  });
});

/**
 * M7-SHIP-LIFE-05: the six capital hulls (the one hostiles fly first, then by price), each with a mode it moves in (the
 * Meridian One's signature is on the Arcshell cue, tested below; its mode here is the jump, where its ring closes).
 */
const CAPITAL: readonly (readonly [string, LifeModeName])[] = [
  ['hull.helix.leviathan', 'combat'], ['hull.union.forge-ark', 'mining'], ['hull.tessel.mothership', 'combat'],
  ['hull.union.worldbreaker', 'mining'], ['hull.helix.dominion', 'combat'], ['hull.meridian.meridian-one', 'warp'],
];

describe('ship life on the capital hulls (M7-SHIP-LIFE-05)', () => {
  const first = (frames: Int8Array[], life: RegistryLife, id: string, k: number, v: number): number => frames.findIndex((f) => f[partIndex(life, id) * 5 + k] === v);

  it("compiles all six as candidates, with vents, and moves parts in each one's mode", () => {
    for (const [id, mode] of CAPITAL) {
      const meta = registry.sprites[id]!;
      expect(meta.approval, id).toBe('candidate');
      const life = meta.life!;
      expect(life.parts.length, id).toBeGreaterThanOrEqual(4);
      expect(life.vents.length, id).toBeGreaterThan(0);
      const { frames } = intoMode(life, mode, 2400, false);
      expect(frames.some((f) => f.some((v) => v !== 0)), `${id} ${mode}`).toBe(true);
    }
  });

  it('stages the warship moves: the Leviathan ram runs out before its flats fold back, inner then outer; the Dominion hulls click out a pixel at a time, port first', () => {
    const lev = lifeOf('hull.helix.leviathan');
    const dart = intoMode(lev, 'combat', 2400, false).frames;
    expect(first(dart, lev, 'ram', 1, -1)).toBeGreaterThanOrEqual(0);
    expect(first(dart, lev, 'ram', 1, -1)).toBeLessThan(first(dart, lev, 'flatQL', 1, 1));
    expect(first(dart, lev, 'flatQL', 1, 1)).toBeLessThan(first(dart, lev, 'flatUL', 1, 2));
    // Redrawn at 210 px (M7-SHIP-SCALE-PILOT): the ram runs three pixels out (was two at 145 px).
    expect(dart.at(-1)![partIndex(lev, 'ram') * 5 + 1]).toBe(-3);

    const dom = lifeOf('hull.helix.dominion');
    const line = intoMode(dom, 'combat', 2400, false).frames;
    expect(first(line, dom, 'hullL', 0, -1)).toBeGreaterThanOrEqual(0);
    expect(first(line, dom, 'hullL', 0, -1)).toBeLessThan(first(line, dom, 'hullL', 0, -2));
    expect(first(line, dom, 'hullL', 0, -1)).toBeLessThan(first(line, dom, 'hullR', 0, 1));
    expect(line.at(-1)![partIndex(dom, 'hullR') * 5]).toBe(2);
  });

  it('works its tools in turn: the Forge Ark arms rake port then starboard under the drill mast, the Mothership doors open fore to aft', () => {
    const ark = lifeOf('hull.union.forge-ark');
    const rake = intoMode(ark, 'mining', 5000, false).frames.slice(-160);
    const dy = (f: Int8Array, id: string): number => f[partIndex(ark, id) * 5 + 1]!;
    expect(rake.every((f) => dy(f, 'mast') === -2)).toBe(true);
    expect(rake.some((f) => dy(f, 'armL') === 1 && dy(f, 'armR') === 0)).toBe(true);
    expect(rake.some((f) => dy(f, 'armL') === 0 && dy(f, 'armR') === 1)).toBe(true);

    const carrier = lifeOf('hull.tessel.mothership');
    const doors = intoMode(carrier, 'combat', 3000, false).frames;
    const open = (id: string): number => first(doors, carrier, id, 0, 1);
    expect(open('bay1L')).toBeGreaterThanOrEqual(0);
    expect(open('bay1L')).toBeLessThan(open('bay2L'));
    expect(open('bay2L')).toBeLessThan(open('bay3L'));
    // The doors only ever slide inward, over their own deck.
    expect(doors.every((f) => f[partIndex(carrier, 'bay1L') * 5]! >= 0 && f[partIndex(carrier, 'bay3L') * 5]! >= 0)).toBe(true);
  });

  it('works its jaws: the Worldbreaker mandibles open and clamp, the lock pins ride them, and the rock is no part of the hull (M7-SHIP-SCALE-CAPITAL)', () => {
    const wb = lifeOf('hull.union.worldbreaker');
    const dx = (f: Int8Array, id: string): number => f[partIndex(wb, id) * 5]!;
    // The held rock is its own sprite now, placed by src/render/cradle-rig.ts (tests/unit/cradle-rig.test.ts).
    expect(wb.parts.some((p) => p.id === 'rock')).toBe(false);
    const bite = intoMode(wb, 'mining', 6000, false).frames.slice(-200);
    expect(bite.some((f) => dx(f, 'clawL') === -1 && dx(f, 'clawR') === 1)).toBe(true);
    expect(bite.some((f) => dx(f, 'clawL') === 1 && dx(f, 'clawR') === -1)).toBe(true);
    expect(bite.every((f) => dx(f, 'pinL') === dx(f, 'clawL') && dx(f, 'pinR') === dx(f, 'clawR'))).toBe(true);

    const dock = intoMode(wb, 'dock', 3000, false).frames;
    const end = dock.at(-1)!;
    expect([dx(end, 'clawL'), dx(end, 'clawR')]).toEqual([-1, 1]);
    expect([dx(end, 'pinL'), dx(end, 'pinR')]).toEqual([-1, 1]);
  });

  it('winds the Meridian One Arcshell: the outer ring turns clockwise slab by slab while the inner arcs turn the other way', () => {
    const m1 = lifeOf('hull.meridian.meridian-one');
    const s = createLife(m1);
    const frames: Int8Array[] = [];
    fly(s, 1500, () => (frames.push(s.shown.slice()), { wardCharging: true }));
    const moved = (id: string): number => frames.findIndex((f) => f[partIndex(m1, id) * 5] !== 0 || f[partIndex(m1, id) * 5 + 1] !== 0);
    const ring = ['slabNE', 'slabE', 'slabSE', 'slabWS', 'slabWN', 'slabNW'].map(moved);
    expect(ring[0]).toBeGreaterThanOrEqual(0);
    for (let i = 1; i < ring.length; i++) expect(ring[i - 1]!, String(i)).toBeLessThan(ring[i]!);
    const end = frames.at(-1)!;
    const at = (id: string): number[] => [end[partIndex(m1, id) * 5]!, end[partIndex(m1, id) * 5 + 1]!];
    // Clockwise on screen: the top slab runs right, the bottom slab left; the fore arc runs left, the aft arc right.
    expect(at('slabNE')[0]).toBeGreaterThan(0);
    expect(at('slabSW')[0]).toBeLessThan(0);
    expect(at('arcFore')).toEqual([-1, 0]);
    expect(at('arcAft')).toEqual([1, 0]);
  });
});

/**
 * M7-ROSTER-02: the Murmur (Morrow quiet-hulls scout) and its listening horns (art/recipes/ship-life/murmur.json): on a
 * scan pulse they rise and spread, then turn toward each other and back; at cruise they fold flat; a near miss flicks the
 * horn on that side flat; parked, the intakes close and the horns lie down. Morrow feel: nothing else moves.
 */
describe('ship life on the Murmur (M7-ROSTER-02)', () => {
  const ID = 'hull.morrow.murmur';
  const pose = (s: LifeState, life: RegistryLife, id: string): number[] => [...s.shown.subarray(partIndex(life, id) * 5, partIndex(life, id) * 5 + 5)];
  const moving = (s: LifeState): boolean => s.shown.some((v) => v !== 0);

  it('compiles as a candidate with horns, roots and intake lids, its side ports on the roots', () => {
    const meta = registry.sprites[ID]!;
    expect(meta.approval).toBe('candidate');
    const life = meta.life!;
    expect(life.parts.map((p) => p.id).sort()).toEqual(['core', 'hornL', 'hornR', 'lid1L', 'lid1R', 'lid2L', 'lid2R', 'lid3L', 'lid3R', 'rootL', 'rootR'].sort());
    expect(life.vents.length).toBe(4);
    // The roots ride their horns, so they take the flick too.
    expect(life.parts.filter((p) => p.flinch).map((p) => p.id).sort()).toEqual(['hornL', 'hornR', 'rootL', 'rootR']);
  });

  it('scanning, the horns rise and spread, then turn toward each other and back, mirrored', () => {
    const life = lifeOf(ID);
    const { frames } = intoMode(life, 'scan', 4000, false);
    const tail = frames.slice(-120);
    const at = (f: Int8Array, id: string, k: number): number => f[partIndex(life, id) * 5 + k]!;
    // Risen two pixels and spread a pixel apart the whole time (M7-ROSTER-03: the rise was one pixel before the redraw).
    for (const f of tail) {
      expect([at(f, 'hornL', 0), at(f, 'hornL', 1)]).toEqual([-1, -2]);
      expect([at(f, 'hornR', 0), at(f, 'hornR', 1)]).toEqual([1, -2]);
      expect(at(f, 'hornL', 2) + at(f, 'hornR', 2)).toBe(0);
    }
    // The lean swings three pixels in and back with the pulse (two before the M7-ROSTER-03 redraw).
    expect(new Set(tail.map((f) => at(f, 'hornL', 2))).size).toBeGreaterThan(1);
    expect(tail.some((f) => at(f, 'hornL', 2) === 0)).toBe(true);
    expect(tail.some((f) => at(f, 'hornL', 2) === -3)).toBe(true);
  });

  it('at cruise the horns fold flat, and parked the lids close fore to aft and the horns lie down', () => {
    const life = lifeOf(ID);
    const go = createLife(life);
    fly(go, 1800, (p) => ({ throttle: 1, vy: p.vy - 2, speedShare: 0.9 }));
    expect(lifeMode(go)).toBe('cruise');
    expect(pose(go, life, 'hornL')[1]).toBeGreaterThan(0);
    expect(pose(go, life, 'hornL')[2]).toBe(1);
    expect(pose(go, life, 'hornR')[2]).toBe(-1);
    expect(pose(go, life, 'lid1L')).toEqual([0, 0, 0, 0, 0]);

    const park = createLife(life);
    const frames: Int8Array[] = [];
    fly(park, LIFE.parkAfterMs + 2000, () => (frames.push(park.shown.slice()), {}));
    expect(lifeMode(park)).toBe('park');
    for (const id of ['lid1L', 'lid2L', 'lid3L', 'lid1R', 'lid2R', 'lid3R']) expect(dyOf(park, life, id), id).toBe(1);
    expect(dyOf(park, life, 'hornL')).toBe(2);
    expect(dyOf(park, life, 'hornR')).toBe(2);
    const shut = (id: string): number => frames.findIndex((f) => f[partIndex(life, id) * 5 + 1] === 1);
    expect(shut('lid1L')).toBeGreaterThanOrEqual(0);
    expect(shut('lid1L')).toBeLessThan(shut('lid2L'));
    expect(shut('lid2L')).toBeLessThan(shut('lid3L'));
  });

  it('a near miss flicks only the horn on that side flat, then lets it back; one pixel at most under Reduce motion', () => {
    const life = lifeOf(ID);
    for (const [from, near, far] of [[0, 'hornR', 'hornL'], [Math.PI, 'hornL', 'hornR']] as const) {
      for (const heading of [0, Math.PI / 2]) {
        const s = createLife(life);
        let peak = 0;
        let other = 0;
        let tip = 0;
        fly(s, 300, (p) => {
          peak = Math.max(peak, dyOf(s, life, near));
          tip = Math.max(tip, Math.abs(pose(s, life, near)[2]!));
          other = Math.max(other, Math.abs(dyOf(s, life, far)));
          // Facing east, a shot passing to the south is on the starboard side.
          return { flinchFrom: p.flinchFrom === undefined ? from + heading : null };
        }, { ...still, heading });
        expect(peak, `${near} from ${from} facing ${heading}`).toBe(2);
        // M7-ROSTER-03: the flick throws the horn's tip three pixels out (two before the redraw), to read on a phone.
        expect(tip, `${near} tip from ${from} facing ${heading}`).toBe(3);
        expect(other, `${far} from ${from} facing ${heading}`).toBeLessThanOrEqual(1);
        fly(s, 1200, () => ({}));
        expect(atRest(s), `${near} back`).toBe(true);
      }
      const r = createLife(life);
      let most = 0;
      let hit = 0;
      fly(r, 600, (p) => {
        for (const v of r.shown) most = Math.max(most, Math.abs(v));
        hit = Math.max(hit, Math.abs(dyOf(r, life, near)));
        return { flinchFrom: p.flinchFrom === undefined ? from : null };
      }, { ...still, reducedMotion: true });
      expect(most).toBeLessThanOrEqual(1);
      expect(hit, `${near} reduced`).toBe(1);
    }
    // A miss dead ahead or astern passes neither side: no flick.
    const ahead = createLife(life);
    let flicked = 0;
    fly(ahead, 300, (p) => ((flicked = Math.max(flicked, dyOf(ahead, life, 'hornL'), dyOf(ahead, life, 'hornR'))), { flinchFrom: p.flinchFrom === undefined ? -Math.PI / 2 : null }));
    expect(flicked).toBeLessThan(2);
  });

  it('stays quiet: braking, turning and idling move no part', () => {
    const life = lifeOf(ID);
    const s = createLife(life);
    let moved = false;
    fly(s, 2000, (p) => ((moved ||= moving(s)), { braking: true, heading: p.heading + 0.04 }));
    expect(moved).toBe(false);
  });
});
