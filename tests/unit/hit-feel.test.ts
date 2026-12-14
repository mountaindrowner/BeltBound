import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../../src/domain/state.ts';
import {
  addNumber, CHIP, damageLook, edgeFlash, EDGE_FLASH_MS, FEEL_STOP, feelPool, feelStop, flamePixels, glyphCells, HIT_FEEL, hitKick, hitParts, hitShake, hitShare, hitTier, hullFlash, impactSpec,
  NO_CHIP, NO_FEEL_STOP, NUMBER_COLOURS, numberLook, numberText, NUMBERS, playerShare, pruneNumbers, RAMPS, ricochetSpec, shareFrames, shipHitSources, staggerOffset, staggerPixels, stepChip, stillCount, weaponOf,
  type DamageNumber, type HitWeapon,
} from '../../src/render/hit-feel.ts';
import { FEEL_CAPS, HitFeelFx, type FeelSink, type FeltHit } from '../../src/render/hit-feel-fx.ts';

/** M7-COMBAT-OOMPH: every hit should feel like it mattered. Pure rules and the pools; render only. */
const ON = { reducedMotion: false, screenEffects: true };
const CANNON = 'module.weapon.autocannon-mk1';
const RAIL = 'module.weapon.railgun-mk1';
const SKIRMISHER = 180_000; // full shield + hull, milli-points

const palette = new Set<number>(
  Object.values((JSON.parse(readFileSync(new URL('../../art/style/palette.json', import.meta.url), 'utf8')) as { ramps: Record<string, string[]> }).ramps)
    .flat()
    .map((h) => parseInt(h.slice(1), 16)),
);

/** A sink that records every draw call. */
function recorder(): FeelSink & { calls: { kind: string; colour: number; alpha: number; x: number; y: number; w: number; h: number }[] } {
  const calls: { kind: string; colour: number; alpha: number; x: number; y: number; w: number; h: number }[] = [];
  return {
    calls,
    fill: (colour, alpha, x, y, w, h) => void calls.push({ kind: 'fill', colour, alpha, x, y, w, h }),
    line: (colour, alpha, x0, y0, x1, y1) => void calls.push({ kind: 'line', colour, alpha, x: x0, y: y0, w: x1, h: y1 }),
    ring: (colour, alpha, x, y, r) => void calls.push({ kind: 'ring', colour, alpha, x, y, w: r, h: r }),
    disc: (colour, alpha, x, y, r) => void calls.push({ kind: 'disc', colour, alpha, x, y, w: r, h: r }),
  };
}

const hit = (over: Partial<FeltHit> = {}): FeltHit => ({ id: 'e1', x: 100, y: 50, radius: 10, angle: 0, parts: [{ weapon: 'autocannon', dealt: 9000, share: 0.05 }], shield: 0, hull: 9000, deflected: 0, share: 0.05, ...over });

describe('hit size and which gun', () => {
  it('names the six guns (editions too) and measures against a capped pool', () => {
    expect(weaponOf(CANNON)).toBe('autocannon');
    expect(weaponOf(`${RAIL}.precision`)).toBe('rail');
    expect(weaponOf('module.weapon.plasma-lance-mk1.heavy')).toBe('plasma');
    expect(weaponOf('module.weapon.pulse-laser-mk1')).toBe('pulse');
    expect(weaponOf('module.weapon.ion-cannon-mk1')).toBe('ion');
    expect(weaponOf('module.weapon.missile-rack-mk1.efficient')).toBe('missile');
    expect(weaponOf('module.utility.scanner')).toBe('other');
    expect(feelPool(3_220_000)).toBe(HIT_FEEL.poolCap);
    expect(feelPool(Number.NaN)).toBe(0);
    // A railgun slug (62 points) is a crit on a skirmisher and still big on a boss (the pool is capped).
    expect(hitTier(hitShare(62_000, SKIRMISHER))).toBe(4);
    expect(hitTier(hitShare(62_000, 3_220_000))).toBe(4);
    expect(hitShare(1000, 0)).toBe(0);
    expect(hitShare(-5, SKIRMISHER)).toBe(0);
    expect([0.001, 0.02, 0.05, 0.09, 0.2].map(hitTier)).toEqual([0, 1, 2, 3, 4]);
  });

  it('splits a hit into its guns, biggest first, at most three; a missile, a spell or a turret is one part', () => {
    const p = hitParts([1000, 0, 5000, 200, 300], [CANNON, CANNON, RAIL, CANNON, 'module.weapon.ion-cannon-mk1'], 'other', 6500, SKIRMISHER);
    expect(p.map((x) => x.weapon)).toEqual(['rail', 'autocannon', 'ion']);
    expect(p[0]!.share).toBeCloseTo(5000 / SKIRMISHER);
    expect(hitParts(undefined, [], 'missile', 33_000, SKIRMISHER)).toEqual([{ weapon: 'missile', dealt: 33_000, share: 33_000 / SKIRMISHER }]);
    expect(hitParts(undefined, [], 'spell', 4000, SKIRMISHER)[0]!.weapon).toBe('spell');
    expect(hitParts([0, 0], [CANNON, CANNON], 'other', 0, SKIRMISHER)).toEqual([]);
  });
});

describe('each gun hits differently, small hits small and big hits big', () => {
  const guns: HitWeapon[] = ['autocannon', 'pulse', 'ion', 'rail', 'plasma', 'missile'];
  it('every gun has its own signature', () => {
    const sig = guns.map((w) => {
      const s = impactSpec(w, 2);
      return [s.throw, s.streaks, s.chips > 0, s.flare > 0, s.glow > 0, s.arcMs > 0, s.ring > 0, s.scorchMs > 0, s.sparkRamp].map(String).join('|');
    });
    expect(new Set(sig).size).toBe(guns.length);
    expect(impactSpec('autocannon', 2).chips).toBeGreaterThan(0);
    expect(impactSpec('pulse', 2).scorchMs).toBeGreaterThan(0);
    expect(impactSpec('ion', 2).arcMs).toBeGreaterThan(0);
    expect(impactSpec('rail', 2).throw).toBe('through');
    expect(impactSpec('plasma', 2).glow).toBeGreaterThan(0);
    expect(impactSpec('missile', 2).ring).toBeGreaterThan(0);
    expect(ricochetSpec().throw).toBe('glance');
  });

  it('scales with the tier and stays on the palette', () => {
    for (const w of [...guns, 'spell', 'other'] as HitWeapon[]) {
      const tiny = impactSpec(w, 0);
      const crit = impactSpec(w, 4);
      expect(crit.sparks).toBeGreaterThan(tiny.sparks);
      expect(crit.chips).toBeGreaterThanOrEqual(tiny.chips);
      expect(crit.glow + crit.arcMs + crit.ring + crit.scorchMs).toBeGreaterThanOrEqual(tiny.glow + tiny.arcMs + tiny.ring + tiny.scorchMs);
      for (const c of [...crit.sparkRamp, ...crit.glowRamp]) expect(palette.has(c), `${w} ${c.toString(16)}`).toBe(true);
    }
    for (const ramp of Object.values(RAMPS)) for (const c of ramp) expect(palette.has(c), c.toString(16)).toBe(true);
    expect(stillCount(7, true)).toBe(3);
    expect(stillCount(1, true)).toBe(1);
    expect(stillCount(0, true)).toBe(0);
  });
});

describe('the struck hull', () => {
  it('flashes one pale frame, two white on a big hit, at most three a second, never under Reduce motion', () => {
    expect(hullFlash(-Infinity, 0, 0.01, false)).toEqual({ frames: 1, colour: 0xd7e0de });
    expect(hullFlash(-Infinity, 0, 0.05, false)).toEqual({ frames: 1, colour: 0xffffff });
    expect(hullFlash(-Infinity, 0, 0.1, false)).toEqual({ frames: 2, colour: 0xffffff });
    expect(hullFlash(1000, 1000 + HIT_FEEL.flashGapMs - 1, 0.3, false)).toBeNull();
    expect(hullFlash(1000, 1000 + HIT_FEEL.flashGapMs, 0.3, false)).not.toBeNull();
    expect(1000 / HIT_FEEL.flashGapMs).toBeLessThanOrEqual(3);
    expect(hullFlash(-Infinity, 0, 0.3, true)).toBeNull();
    expect(palette.has(0xd7e0de) && palette.has(0xffffff)).toBe(true);
  });

  it('staggers 1 to 3 whole pixels along the shot by share, heavy guns more, easing back; none under Reduce motion', () => {
    expect(staggerPixels(0.005, 'autocannon')).toBe(0);
    expect(staggerPixels(0.02, 'autocannon')).toBe(1);
    expect(staggerPixels(0.05, 'autocannon')).toBe(2);
    expect(staggerPixels(0.1, 'autocannon')).toBe(3);
    expect(staggerPixels(0.005, 'plasma')).toBe(1);
    expect(staggerPixels(0.05, 'rail')).toBe(3);
    expect(staggerPixels(0.5, 'missile')).toBe(3);
    expect(staggerOffset(0, 0, 3, false)).toEqual({ x: 3, y: 0 });
    expect(staggerOffset(0, Math.PI / 2, 2, false)).toEqual({ x: 0, y: 2 });
    const path = [0, 30, 60, 90, 120, 149, 150].map((t) => staggerOffset(t, 0, 3, false).x);
    expect(path).toEqual([...path].sort((a, b) => b - a));
    expect(path.at(-1)).toBe(0);
    for (const v of path) expect(Number.isInteger(v)).toBe(true);
    expect(staggerOffset(0, 0, 3, true)).toEqual({ x: 0, y: 0 });
  });

  it('shows smoke under 60% hull, sparks under 35%, fire under 15%', () => {
    expect([1, 0.6, 0.59, 0.35, 0.34, 0.15, 0.14, 0.01, 0].map(damageLook)).toEqual(['none', 'none', 'smoke', 'smoke', 'sparks', 'sparks', 'fire', 'fire', 'none']);
    const f = flamePixels(1234, 7, true);
    expect(flamePixels(9999, 7, true)).toEqual(f);
    for (const p of [...f, ...flamePixels(500, 3, false)]) {
      expect(Number.isInteger(p.x) && Number.isInteger(p.y)).toBe(true);
      expect(palette.has(p.colour)).toBe(true);
    }
  });
});

describe('damage numbers', () => {
  it('rapid hits on one target merge into a running tally; a pause starts a new number; capped', () => {
    const list: DamageNumber[] = [];
    addNumber(list, 'e1', 'hull', 9000, false, 0, 0, 0);
    addNumber(list, 'e1', 'hull', 9000, false, 300, 0, 0);
    addNumber(list, 'e1', 'shield', 4000, false, 320, 0, 0);
    expect(list.map((n) => [n.kind, numberText(n.milli)])).toEqual([['hull', '18'], ['shield', '4']]);
    addNumber(list, 'e1', 'hull', 1000, false, 300 + NUMBERS.mergeMs, 0, 0);
    expect(list.filter((n) => n.kind === 'hull').length).toBe(2);
    addNumber(list, 'e1', 'hull', 60_000, true, 300 + NUMBERS.mergeMs + 10, 0, 0);
    expect(list.at(-1)!.crit).toBe(true);
    for (let i = 0; i < 20; i++) addNumber(list, `e${i + 2}`, 'hull', 1000, false, 1000, 0, 0);
    expect(list.length).toBe(NUMBERS.cap);
    pruneNumbers(list, 1000 + NUMBERS.holdMs);
    expect(list.length).toBe(0);
    expect(numberText(400)).toBe('1');
    expect(numberText(62_400)).toBe('62');
  });

  it('crits are larger and gold; shield, hull and deflected in different colours; still under Reduce motion', () => {
    const base = { bornAt: 0, lastAt: 0 };
    expect(numberLook({ ...base, kind: 'hull', crit: true }, 100, false)).toMatchObject({ scale: 2, colour: NUMBER_COLOURS.crit });
    const colours = (['hull', 'shield', 'deflected'] as const).map((kind) => numberLook({ ...base, kind, crit: false }, 100, false)!.colour);
    expect(new Set([...colours, NUMBER_COLOURS.crit]).size).toBe(4);
    for (const c of Object.values(NUMBER_COLOURS)) expect(palette.has(c)).toBe(true);
    expect(numberLook({ ...base, kind: 'hull', crit: false }, 400, false)!.rise).toBeGreaterThan(0);
    expect(numberLook({ ...base, kind: 'hull', crit: false }, 400, true)!.rise).toBe(0);
    // A joining hit pops it a size up for a moment (not under Reduce motion).
    expect(numberLook({ kind: 'hull', crit: false, bornAt: 0, lastAt: 300 }, 320, false)!.scale).toBe(2);
    expect(numberLook({ kind: 'hull', crit: false, bornAt: 0, lastAt: 300 }, 320, true)!.scale).toBe(1);
    expect(numberLook({ ...base, kind: 'hull', crit: false }, NUMBERS.holdMs, false)).toBeNull();
    const g = glyphCells('108', 1);
    expect(g).toMatchObject({ w: 11, h: 5 });
    expect(glyphCells('8', 2).cells.length).toBe(glyphCells('8', 1).cells.length);
  });
});

describe('the chip on a bar', () => {
  it('drops at once, holds the old level, then drains; a burst keeps it up; rises carry no chip; Reduce motion snaps', () => {
    let m = stepChip(NO_CHIP, 1, 0, false);
    m = stepChip(m, 0.8, 100, false);
    expect(m).toMatchObject({ value: 0.8, chip: 1 });
    m = stepChip(m, 0.7, 300, false);
    expect(m.chip).toBe(1);
    m = stepChip(m, 0.7, 300 + CHIP.holdMs - 1, false);
    expect(m.chip).toBe(1);
    m = stepChip(m, 0.7, 300 + CHIP.holdMs + 100, false);
    expect(m.chip).toBeLessThan(1);
    expect(m.chip).toBeGreaterThan(0.7);
    for (let t = 300 + CHIP.holdMs + 100; t < 2000; t += 16) m = stepChip(m, 0.7, t, false);
    expect(m.chip).toBe(0.7);
    m = stepChip(m, 0.9, 2100, false);
    expect(m).toMatchObject({ value: 0.9, chip: 0.9 });
    let s = stepChip(stepChip(stepChip(NO_CHIP, 1, 0, true), 0.5, 10, true), 0.5, 10 + CHIP.holdMs - 1, true);
    expect(s.chip).toBe(1);
    s = stepChip(s, 0.5, 10 + CHIP.holdMs + 1, true);
    expect(s.chip).toBe(0.5);
  });
});

describe('a hit on you', () => {
  it('shakes by share within the settings, and flashes the edge toward the shooter', () => {
    expect(playerShare(10_000, 100_000, 100_000)).toBeCloseTo(0.05);
    expect(hitShake(0.01, true, true)).toEqual({ amp: 1, ms: 130 });
    expect(hitShake(0.12, true, true)!.amp).toBe(3);
    expect(hitShake(0.5, true, true)).toEqual({ amp: 4, ms: 320 });
    expect(hitShake(0.3, true, false)).toEqual({ amp: 1.5, ms: 120 });
    expect(hitShake(0.02, false, true)).toBeNull();
    expect(hitShake(0.1, false, true)!.amp).toBe(1);
    const right = edgeFlash(0, 0, 0.05, true, 480, 270, false);
    expect(right[0]).toMatchObject({ x: 477, w: 3, h: 108 });
    const up = edgeFlash(0, -Math.PI / 2, 0.2, false, 480, 270, false);
    expect(up[0]).toMatchObject({ y: 0, h: 5, w: 192 });
    expect(up[0]!.colour).not.toBe(right[0]!.colour);
    for (const r of [...right, ...up, ...edgeFlash(50, 2.5, 0.1, true, 480, 270, false)]) {
      expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= 480 && r.y + r.h <= 270).toBe(true);
      expect([r.x, r.y, r.w, r.h].every(Number.isInteger)).toBe(true);
      expect(palette.has(r.colour)).toBe(true);
    }
    expect(new Set([0, 100, 200].map((t) => edgeFlash(t, 0, 0.1, true, 480, 270, true)[0]!.alpha)).size).toBe(1);
    expect(edgeFlash(EDGE_FLASH_MS, 0, 0.1, true, 480, 270, false)).toEqual([]);
  });

  it('knows where each hit on you came from', () => {
    const shot: GameEvent[] = [
      { type: 'ShotLanded', shooter: 'enemy.instance.4', target: 'player', gun: 0, tick: 9 },
      { type: 'ShipHit', shield: 1000, hull: 0 },
      { type: 'ShipHit', shield: 0, hull: 1000 },
      { type: 'MissileHit', missile: 'm7', target: 'player', shield: 0, hull: 1000, x: 0, y: 0 },
    ];
    const got = shipHitSources(shot);
    expect(got.get(shot[1]!)).toEqual({ shooter: 'enemy.instance.4' });
    expect(got.get(shot[2]!)).toEqual({ missile: 'm7' });
    expect(shipHitSources([{ type: 'ShipHit', shield: 0, hull: 1 }]).size).toBe(0);
  });
});

describe('hitstop and kick, scaled', () => {
  it('none for tiny hits, 1 to 4 frames by share, at least 2 for a railgun, limits kept', () => {
    expect([0.01, 0.03, 0.05, 0.09, 0.13, 0.3].map(shareFrames)).toEqual([0, 0, 1, 2, 3, 4]);
    expect(feelStop(NO_FEEL_STOP, null, 0.01, 1000, ON).frames).toBe(0);
    expect(feelStop(NO_FEEL_STOP, null, 0.3, 1000, ON).frames).toBe(4);
    expect(feelStop(NO_FEEL_STOP, 'rail', 0.02, 1000, ON).frames).toBe(2);
    expect(feelStop(NO_FEEL_STOP, 'rail', 0.005, 1000, ON).frames).toBe(0);
    expect(feelStop(NO_FEEL_STOP, 'part', 0, 1000, ON).frames).toBe(3);
    const a = feelStop(NO_FEEL_STOP, null, 0.3, 1000, ON);
    expect(feelStop(a.memory, null, 0.3, 1000 + FEEL_STOP.gapMs - 1, ON).frames).toBe(0);
    const b = feelStop(a.memory, null, 0.3, 1000 + FEEL_STOP.gapMs, ON);
    expect(b.frames).toBe(FEEL_STOP.framesPerSecond - 4);
    expect(feelStop(b.memory, null, 0.3, 1000 + FEEL_STOP.gapMs * 2, ON).frames).toBe(0);
    expect(feelStop(b.memory, null, 0.3, 2001, ON).frames).toBe(4);
    // Plasma: only its first burn after quiet holds by kind.
    const p = feelStop(NO_FEEL_STOP, 'plasma', 0.02, 1000, ON);
    expect(p.frames).toBe(2);
    expect(feelStop(p.memory, 'plasma', 0.02, 1400, ON).frames).toBe(0);
    expect(feelStop(NO_FEEL_STOP, 'crit', 0.3, 1000, { reducedMotion: true, screenEffects: true }).frames).toBe(0);
    expect(feelStop(NO_FEEL_STOP, 'crit', 0.3, 1000, { reducedMotion: false, screenEffects: false }).frames).toBe(0);
    expect(hitKick(0, 0, 0.1, false, true)).toEqual({ x: 1, y: 0 });
    expect(hitKick(0, 0, 0.05, false, true)).toEqual({ x: 0, y: 0 });
    expect(hitKick(0, 0, 0.1, true, true)).toEqual({ x: 0, y: 0 });
    expect(hitKick(0, 0, 0.1, false, false)).toEqual({ x: 0, y: 0 });
    expect(hitKick(60, 0, 0.1, false, true)).toEqual({ x: 0, y: 0 });
  });
});

describe('the pools (phone budget) and the settings', () => {
  const where = (): { x: number; y: number; radius: number } => ({ x: 100, y: 50, radius: 10 });

  it('caps particles and numbers under a heavy fight, reusing the pool', () => {
    const fx = new HitFeelFx();
    for (let i = 0; i < 400; i++) {
      fx.hostileHit(hit({ id: `e${i % 12}`, parts: [{ weapon: 'rail', dealt: 62_000, share: 0.34 }, { weapon: 'missile', dealt: 33_000, share: 0.18 }, { weapon: 'plasma', dealt: 9000, share: 0.05 }], hull: 100_000, share: 0.5, deflected: 1000 }), false, true);
      fx.advance(4);
    }
    expect(fx.particleCount).toBeLessThanOrEqual(FEEL_CAPS.particles);
    expect(fx.seen.dropped).toBeGreaterThan(0);
    expect(fx.numberCount).toBeLessThanOrEqual(NUMBERS.cap);
    for (let i = 0; i < 100; i++) fx.advance(50);
    expect(fx.particleCount).toBe(0);
    fx.hostileHit(hit(), false, true);
    expect(fx.particleCount).toBeGreaterThan(0);
  });

  it('flashes and staggers a hull hit; a shield hit does not flash the hull; numbers follow the switch', () => {
    const fx = new HitFeelFx();
    fx.hostileHit(hit({ share: 0.1, hull: 18_000, parts: [{ weapon: 'autocannon', dealt: 18_000, share: 0.1 }] }), false, true);
    expect(fx.look('e1', false)).toEqual({ dx: 3, dy: 0, flash: 0xffffff });
    fx.frameDrawn();
    expect(fx.look('e1', false).flash).toBe(0xffffff);
    fx.frameDrawn();
    expect(fx.look('e1', false).flash).toBeNull();
    fx.advance(HIT_FEEL.staggerMs / 2);
    fx.advance(HIT_FEEL.staggerMs / 2);
    expect(fx.look('e1', false)).toEqual({ dx: 0, dy: 0, flash: null });
    expect(fx.numbersShown).toEqual([{ target: 'e1', kind: 'hull', text: '18', crit: false }]);

    const shield = new HitFeelFx();
    shield.hostileHit(hit({ hull: 0, shield: 9000 }), false, false);
    expect(shield.look('e1', false)).toEqual({ dx: 0, dy: 0, flash: null });
    expect(shield.numberCount).toBe(0);
  });

  it('Reduce motion: no flash, no stagger, fewer particles, numbers still', () => {
    const big = hit({ share: 0.2, parts: [{ weapon: 'autocannon', dealt: 36_000, share: 0.2 }] });
    const still = new HitFeelFx();
    still.hostileHit(big, true, true);
    const moving = new HitFeelFx();
    moving.hostileHit(big, false, true);
    expect(still.look('e1', true)).toEqual({ dx: 0, dy: 0, flash: null });
    expect(still.particleCount).toBeLessThan(moving.particleCount);
    const a = recorder();
    still.drawNumbers(a, where, true);
    still.advance(300);
    const b = recorder();
    still.drawNumbers(b, where, true);
    expect(b.calls.map((c) => c.y)).toEqual(a.calls.map((c) => c.y));
  });

  it('draws whole pixels in palette colours: every gun, a ricochet, numbers, fires and the edge flash', () => {
    const fx = new HitFeelFx();
    const guns: HitWeapon[] = ['autocannon', 'pulse', 'ion', 'rail', 'plasma', 'missile', 'spell', 'other'];
    guns.forEach((w, i) => fx.hostileHit(hit({ id: `e${i}`, parts: [{ weapon: w, dealt: 20_000, share: 0.11 }], hull: 20_000, share: 0.11, deflected: i === 0 ? 500 : 0 }), false, true));
    fx.playerHit(1, 0.1, true);
    const sink = recorder();
    for (let f = 0; f < 30; f++) {
      fx.advance(16);
      fx.drawDamage(sink, [{ id: 'e9', x: 40, y: 40, heading: 0.5, radius: 10, hullShare: 0.1, points: [[2, 3], [-3, 1]], ownSmoke: false }], 16, false);
      fx.drawParticles(sink, () => ({ x: 100, y: 50 }), false);
      fx.drawNumbers(sink, where, false);
      fx.drawEdges(sink, 0, 0, 480, 270, false);
    }
    expect(fx.seen.ricochets).toBe(1);
    expect(fx.seen.burning).toBe(1);
    expect(Object.keys(fx.seen.impacts).sort()).toEqual([...guns, 'ricochet'].sort());
    expect(sink.calls.length).toBeGreaterThan(100);
    for (const c of sink.calls) {
      expect(palette.has(c.colour), `${c.kind} ${c.colour.toString(16)}`).toBe(true);
      expect([c.x, c.y, c.w, c.h].every(Number.isInteger), JSON.stringify(c)).toBe(true);
    }
  });
});
