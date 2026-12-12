import { describe, expect, it } from 'vitest';
import { cueForEvent, MIN_GAP_MS, ROCK_BREAK_CUE, rockCues, SEAM_CRACK_CUE } from '../../src/audio/routing.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { MOON_ROCK } from '../../src/domain/falserocks.ts';
import { createNewGame } from '../../src/domain/new-game.ts';
import type { AsteroidState, EnemyState, GameEvent, GameState } from '../../src/domain/state.ts';
import { BreakPool, ChipPool, crackable, crackIndex, crackLength, crackOrder, crackStage, crackSteps, drawCrack, ROCK_BREAK, rockBreakEvents, rockFrame, rockTones, seamCount, seamLayout, splitPieces, type PixelSink, type RockFrame, type RockSize } from '../../src/render/rock-break.ts';

/**
 * M7-PHYS-01-ROCKS: rocks that crack along their seams and break apart (src/render/rock-break.ts). Deterministic: the
 * frames are drawn here (a lumpy disc with a dark outline, a body ramp lit from the upper left, an optional lode).
 */

const OUTLINE = 0x080d19;
const RAMP = [0x2a2530, 0x463b44, 0x6a5650, 0x927862, 0xbfa583];
const LODE = 0xffe1a0;

/** A rock frame: a disc of radius r (a little lumpy by `lump`), outlined, shaded from the upper left; a lode if `rich`. */
function disc(size: number, lump = 0, rich = false): { frame: RockFrame; rgba: Uint8Array; plain: Uint8Array } {
  const make = (withLode: boolean): Uint8Array => {
    const rgba = new Uint8Array(size * size * 4);
    const c = (size - 1) / 2;
    const r = size / 2 - 1.5;
    const inside = (x: number, y: number): boolean => Math.hypot(x - c, y - c) <= r + Math.sin(Math.atan2(y - c, x - c) * 5) * lump;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!inside(x, y)) continue;
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        const shade = Math.max(0, Math.min(4, Math.round(2 + ((c - x) + (c - y)) / r)));
        let col = edge ? OUTLINE : RAMP[shade]!;
        if (withLode && !edge && Math.abs(x - c - 2) <= 1 && Math.abs(y - c + 1) <= 1) col = LODE;
        const i = (y * size + x) * 4;
        rgba[i] = (col >> 16) & 255;
        rgba[i + 1] = (col >> 8) & 255;
        rgba[i + 2] = col & 255;
        rgba[i + 3] = 255;
      }
    }
    return rgba;
  };
  const plain = make(false);
  const rgba = make(rich);
  return { frame: rockFrame(size, size, rgba, rich ? plain : null), rgba, plain };
}

const SIZES: readonly [RockSize, number][] = [['small', 22], ['medium', 38], ['large', 62]];
const ids = Array.from({ length: 40 }, (_, i) => `asteroid.${String(i).padStart(3, '0')}`);

class Recorder implements PixelSink {
  readonly px: { c: number; x: number; y: number }[] = [];
  fill(c: number, x: number, y: number, w: number, h: number): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px.push({ c, x: x + i, y: y + j });
  }
  get count(): number {
    return this.px.length;
  }
  key(): string {
    return this.px.map((p) => `${p.c}@${p.x},${p.y}`).sort().join(';');
  }
}

describe('seams', () => {
  it('are stable for the same sector seed and rock id, and differ between rocks', () => {
    for (const [size, px] of SIZES) {
      const { frame } = disc(px, 1);
      const a = seamLayout(4242, 'asteroid.017', size, frame);
      const b = seamLayout(4242, 'asteroid.017', size, disc(px, 1).frame);
      expect(b).toEqual(a);
      expect(crackOrder(b, frame, 1.2)).toEqual(crackOrder(a, frame, 1.2));
    }
    const { frame } = disc(38, 1);
    const looks = new Set(ids.map((id) => Array.from(crackOrder(seamLayout(4242, id, 'medium', frame), frame, null)).join(',')));
    expect(looks.size).toBeGreaterThan(30);
    // Another sector's seed cracks the same id another way.
    expect(crackOrder(seamLayout(7, 'asteroid.017', 'medium', frame), frame, null)).not.toEqual(crackOrder(seamLayout(4242, 'asteroid.017', 'medium', frame), frame, null));
  });

  it('are two or three per rock, in whole pixels on the rock, each a joined line from the hub', () => {
    const counts = new Set<number>();
    for (const [size, px] of SIZES) {
      const { frame } = disc(px, 1.5);
      for (const id of ids) {
        const layout = seamLayout(99, id, size, frame);
        counts.add(layout.seams);
        expect(layout.seams).toBe(seamCount(99, id));
        expect(new Set(layout.rays.map((r) => r.seam)).size).toBe(layout.seams);
        expect(layout.rays.length).toBe(layout.seams + (size === 'large' ? 1 : 0));
        expect(frame.colour[layout.hubY * frame.w + layout.hubX]).toBeGreaterThanOrEqual(0);
        for (const ray of layout.rays) {
          expect(ray.path.length).toBeGreaterThan(2);
          let [lx, ly] = [layout.hubX, layout.hubY];
          for (let i = 0; i < ray.path.length; i += 2) {
            const [x, y] = [ray.path[i]!, ray.path[i + 1]!];
            expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
            expect(frame.colour[y * frame.w + x]).toBeGreaterThanOrEqual(0);
            // 8-connected: each pixel touches the one before (a straight break with at most one kink).
            expect(Math.max(Math.abs(x - lx), Math.abs(y - ly))).toBe(1);
            [lx, ly] = [x, y];
          }
        }
      }
    }
    expect([...counts].sort()).toEqual([2, 3]);
  });

  it('grow in from the rim on the side the beam touches, then out along the others', () => {
    const { frame } = disc(38);
    const layout = seamLayout(5, 'asteroid.003', 'medium', frame);
    for (const ray of layout.rays) {
      const order = crackOrder(layout, frame, ray.angle);
      const rim = [ray.path[ray.path.length - 2], ray.path[ray.path.length - 1]];
      expect([order[0], order[1]]).toEqual(rim);
    }
    // Every crack pixel once, the hub among them.
    const order = crackOrder(layout, frame, null);
    const seen = new Set<string>();
    for (let i = 0; i < order.length; i += 2) seen.add(`${order[i]},${order[i + 1]}`);
    expect(seen.size).toBe(order.length / 2);
    expect(seen.has(`${layout.hubX},${layout.hubY}`)).toBe(true);
  });
});

describe('crack stage', () => {
  it('follows the yield: whole when full, up by whole steps as it empties, fully cracked at the last unit, broken when empty', () => {
    for (const [size] of SIZES) {
      const steps = crackSteps(size);
      expect(crackStage(40, 40, size)).toBe(0);
      expect(crackStage(1, 40, size)).toBe(steps - 1);
      expect(crackStage(0, 40, size)).toBe(steps);
      let last = 0;
      for (let left = 40; left >= 0; left--) {
        const s = crackStage(left, 40, size);
        expect(Number.isInteger(s)).toBe(true);
        expect(s).toBeGreaterThanOrEqual(last);
        expect(s - last).toBeLessThanOrEqual(1);
        last = s;
      }
      expect(last).toBe(steps);
    }
    expect(crackSteps('small')).toBeLessThan(crackSteps('large'));
  });

  it('reads bad values as whole', () => {
    for (const [r, i] of [[NaN, 40], [10, NaN], [10, 0], [10, -5], [Infinity, 40]] as const) expect(crackStage(r, i, 'small')).toBe(0);
  });

  it('shows more of the crack at each step, all of it fully cracked, a few pixels a step on a meteoroid', () => {
    const { frame } = disc(22);
    const order = crackOrder(seamLayout(1, 'asteroid.001', 'small', frame), frame, null);
    const total = order.length / 2;
    const steps = crackSteps('small');
    expect(crackLength(total, 0, 'small')).toBe(0);
    expect(crackLength(total, steps - 1, 'small')).toBe(total);
    for (let s = 1; s < steps; s++) {
      const grow = crackLength(total, s, 'small') - crackLength(total, s - 1, 'small');
      expect(grow).toBeGreaterThan(0);
      expect(grow).toBeLessThanOrEqual(8);
    }
  });

  it('is drawn dark, in the rock outline, never over the lode, with the lip on the lower right', () => {
    const { frame } = disc(38, 0, true);
    const tones = rockTones(frame);
    expect(tones.crack).toBe(OUTLINE);
    expect(RAMP).toContain(tones.lip);
    expect(RAMP).toContain(tones.chip);
    expect(frame.lode!.some((v) => v === 1)).toBe(true);
    // A seam through the lode: every seed until one crosses it.
    let crossed = false;
    for (const id of ids) {
      const layout = seamLayout(3, id, 'medium', frame);
      const order = crackOrder(layout, frame, null);
      const index = crackIndex(order, frame);
      const rec = new Recorder();
      drawCrack(rec, frame, order, index, order.length / 2, tones, 100, 200, 0);
      const crackPx = rec.px.filter((p) => p.c === tones.crack);
      for (const p of rec.px) expect(frame.lode![(p.y - 200) * frame.w + (p.x - 100)]).toBe(0);
      for (const p of rec.px.filter((q) => q.c === tones.lip)) expect(crackPx.some((c) => c.x === p.x - 1 && c.y === p.y - 1)).toBe(true);
      if (crackPx.length < order.length / 2) crossed = true;
    }
    expect(crossed).toBe(true);
  });
});

describe('the break', () => {
  it('splits every rock into 2 to 4 pieces along its seams', () => {
    const seen = new Set<number>();
    for (const [size, px] of SIZES) {
      for (const lump of [0, 1, 2]) {
        const { frame } = disc(px, lump);
        for (const id of ids) {
          const layout = seamLayout(31, id, size, frame);
          const index = crackIndex(crackOrder(layout, frame, null), frame);
          const { piece, count } = splitPieces(frame, layout, index);
          expect(count).toBeGreaterThanOrEqual(2);
          expect(count).toBeLessThanOrEqual(4);
          seen.add(count);
          // No piece pixel sits on a seam, and every piece is there.
          for (let k = 0; k < piece.length; k++) if (piece[k]! >= 0) expect(index[k]).toBe(0);
          for (let p = 0; p < count; p++) expect(piece.includes(p)).toBe(true);
        }
      }
    }
    expect([...seen].sort()).toEqual([2, 3, 4]);
  });

  it('holds its caps: at most maxBreaks at once (the oldest goes), maxPieces each', () => {
    const pool = new BreakPool();
    const { frame } = disc(62, 1);
    for (let i = 0; i < 10; i++) {
      const layout = seamLayout(8, ids[i]!, 'large', frame);
      const index = crackIndex(crackOrder(layout, frame, null), frame);
      const out = pool.start(i * 10, frame, layout, index, i, 0, 0, false);
      expect(out.slot).toBeLessThan(ROCK_BREAK.maxBreaks);
      expect(pool.active(i * 10)).toBeLessThanOrEqual(ROCK_BREAK.maxBreaks);
      expect(pool.pieces(i * 10)).toBeLessThanOrEqual(ROCK_BREAK.maxBreaks * ROCK_BREAK.maxPieces);
    }
    expect(pool.active(100)).toBe(ROCK_BREAK.maxBreaks);
    const rec = new Recorder();
    pool.draw(100, rec);
    expect(rec.count).toBeLessThanOrEqual(ROCK_BREAK.maxBreaks * ROCK_BREAK.maxBreakPixels);
    // All gone after a second or so.
    expect(pool.active(100 + ROCK_BREAK.breakMs)).toBe(0);
    const late = new Recorder();
    pool.draw(100 + ROCK_BREAK.breakMs, late);
    expect(late.count).toBe(0);
    const chips = new ChipPool();
    for (let i = 0; i < 40; i++) chips.spawn(i, 0, 0, 1, 0, RAMP[2]!, OUTLINE, 2, false);
    expect(chips.count(40)).toBeLessThanOrEqual(ROCK_BREAK.maxChips);
    expect(chips.count(40 + ROCK_BREAK.chipMs)).toBe(0);
  });

  it('drifts apart, tumbles a step or two and crumbles away in whole pixels over about a second', () => {
    const { frame } = disc(38, 1);
    const layout = seamLayout(12, 'asteroid.009', 'medium', frame);
    const index = crackIndex(crackOrder(layout, frame, null), frame);
    const pool = new BreakPool();
    pool.start(0, frame, layout, index, 5, 500, 300, false);
    const counts: number[] = [];
    let first: Recorder | null = null;
    for (const t of [0, 200, 400, 500, 700, 900, 1050]) {
      const rec = new Recorder();
      pool.draw(t, rec);
      for (const p of rec.px) expect(Number.isInteger(p.x) && Number.isInteger(p.y)).toBe(true);
      // Only the rock's own colours.
      for (const p of rec.px) expect([OUTLINE, ...RAMP]).toContain(p.c);
      counts.push(rec.count);
      first ??= rec;
    }
    // Whole at the split (the seams are the gaps), fewer pixels at each crumble step, then nothing.
    const opaque = frame.colour.filter((c) => c >= 0).length;
    expect(counts[0]).toBeLessThan(opaque);
    expect(counts[0]).toBeGreaterThan(opaque * 0.8);
    for (let i = 1; i < counts.length; i++) expect(counts[i]).toBeLessThanOrEqual(counts[i - 1]!);
    expect(counts.at(-1)).toBeLessThan(counts[0]! / 3);
    // The pieces have moved off their places by then.
    const at400 = new Recorder();
    const fresh = new BreakPool();
    fresh.start(0, frame, layout, index, 5, 500, 300, false);
    fresh.draw(400, at400);
    const start = new Set(first!.px.map((p) => `${p.x},${p.y}`));
    expect(at400.px.filter((p) => !start.has(`${p.x},${p.y}`)).length).toBeGreaterThan(0);
    expect(BreakPool.pose(ROCK_BREAK.breakMs, false).level).toBe(4);
    expect(BreakPool.pose(ROCK_BREAK.tumbleAt[1]!, false).tumble).toBe(2);
  });

  it('under Reduce motion is a two-step crumble in place: no drift, no tumble', () => {
    const { frame } = disc(38, 1);
    const layout = seamLayout(12, 'asteroid.009', 'medium', frame);
    const index = crackIndex(crackOrder(layout, frame, null), frame);
    const pool = new BreakPool();
    pool.start(0, frame, layout, index, 5, 500, 300, true);
    const home = new Set<string>();
    for (let y = 0; y < frame.h; y++) for (let x = 0; x < frame.w; x++) if (frame.colour[y * frame.w + x]! >= 0) home.add(`${500 + x},${300 + y}`);
    const looks = new Set<string>();
    for (let t = 0; t < ROCK_BREAK.stillEndMs; t += 40) {
      const rec = new Recorder();
      pool.draw(t, rec);
      expect(rec.count).toBeGreaterThan(0);
      for (const p of rec.px) expect(home.has(`${p.x},${p.y}`)).toBe(true);
      // Each pixel in its own colour, where it was.
      for (const p of rec.px) expect(p.c).toBe(frame.colour[(p.y - 300) * frame.w + (p.x - 500)]);
      looks.add(rec.key());
    }
    expect(looks.size).toBe(2);
    const gone = new Recorder();
    pool.draw(ROCK_BREAK.stillEndMs, gone);
    expect(gone.count).toBe(0);
    for (const t of [0, 300, 600, 900]) {
      const p = BreakPool.pose(t, true);
      expect(p.drift).toBe(0);
      expect(p.tumble).toBe(0);
    }
  });

  it('chips fly off a crack step, and under Reduce motion sit still', () => {
    const chips = new ChipPool();
    chips.spawn(0, 10, 10, 1, 0, RAMP[2]!, OUTLINE, 1, false);
    chips.spawn(0, 10, 10, 1, 0, RAMP[2]!, OUTLINE, 1, true);
    expect(chips.at(0, 300)!.x).toBeGreaterThan(chips.at(0, 50)!.x);
    expect(chips.at(1, 300)).toEqual(chips.at(1, 50));
    expect(chips.at(0, ROCK_BREAK.chipMs)).toBeNull();
  });
});

describe('which rocks crack, and the sounds', () => {
  const content = bundledContent();
  const base = createNewGame(content);
  const rock = (over: Partial<AsteroidState> = {}): AsteroidState => ({ id: 'asteroid.900', kind: 'small', x: 0, y: 0, radius: 11, resource: 'resource.ferrite-ore', initialYield: 20, remaining: 20, ...over });
  const withRock = (r: AsteroidState, s: GameState = base): GameState => ({ ...s, asteroids: [...s.asteroids.filter((a) => a.id !== r.id), r] });
  const mined = (id: string, units: number): GameEvent => ({ type: 'OreExtracted', resource: 'resource.ferrite-ore', units, asteroid: id });

  it('the cue ids are exactly these, rate-limited like the others, and no event cues them on its own', () => {
    expect(SEAM_CRACK_CUE).toBe('mining.seam-crack');
    expect(ROCK_BREAK_CUE).toBe('mining.rock-break');
    expect(MIN_GAP_MS[SEAM_CRACK_CUE]).toBeGreaterThanOrEqual(150);
    expect(MIN_GAP_MS[ROCK_BREAK_CUE]).toBeGreaterThanOrEqual(150);
    expect(cueForEvent(mined('asteroid.900', 1))).toBe('mining.pickup');
    // Not the Worldbreaker cradle's crack.
    expect(SEAM_CRACK_CUE).not.toBe('mining.rock-crack');
    expect(ROCK_BREAK_CUE).not.toBe('mining.rock-crack');
  });

  it('a crack step sounds the soft crack; a cut that does not cross a step is silent; the last unit the break', () => {
    // 20 units, 5 steps: a step every 4 units.
    let s = withRock(rock({ remaining: 16 }));
    expect(rockBreakEvents(content, s, [mined('asteroid.900', 4)])).toEqual([{ kind: 'crack', rock: 'asteroid.900', stage: 1, by: 'ship' }]);
    expect(rockCues(content, s, [mined('asteroid.900', 4)])).toEqual([SEAM_CRACK_CUE]);
    s = withRock(rock({ remaining: 15 }));
    expect(rockCues(content, s, [mined('asteroid.900', 1)])).toEqual([]);
    s = withRock(rock({ remaining: 0 }));
    expect(rockBreakEvents(content, s, [mined('asteroid.900', 1)])).toEqual([{ kind: 'break', rock: 'asteroid.900', stage: 5, by: 'ship' }]);
    expect(rockCues(content, s, [mined('asteroid.900', 1)])).toEqual([ROCK_BREAK_CUE]);
    // Two cuts in one batch: each its own before and after (20 -> 17 -> 15 crosses the step at 16).
    s = withRock(rock({ remaining: 15 }));
    expect(rockBreakEvents(content, s, [mined('asteroid.900', 3), mined('asteroid.900', 2)]).map((e) => e.stage)).toEqual([1]);
  });

  it('never cracks a Falserock, the Worldbreaker held rock, or a drone cut elsewhere, and drones stay silent', () => {
    expect(crackable(content, withRock(rock()), rock())).toBe(true);
    const moon = rock({ id: MOON_ROCK, kind: 'large', remaining: 0, initialYield: 200 });
    expect(crackable(content, withRock(moon), moon)).toBe(false);
    expect(rockCues(content, withRock(moon), [mined(MOON_ROCK, 5)])).toEqual([]);
    // A rock whose creature is out (a woken Lurker).
    const lurk = rock({ remaining: 8 });
    const creature = { id: 'enemy.instance.1', group: `lurk:${lurk.id}` } as unknown as EnemyState;
    const awake = withRock(lurk, { ...base, encounter: { ...base.encounter, wing: [creature] } });
    expect(crackable(content, awake, lurk)).toBe(false);
    expect(rockCues(content, awake, [mined(lurk.id, 4)])).toEqual([]);
    // The held rock being crushed (its field record is empty; the cradle has its own sounds).
    const held = withRock(rock({ remaining: 0 }));
    const crushed: GameEvent[] = [mined('asteroid.900', 3), { type: 'RockCrushed', rock: 'asteroid.900', resource: 'resource.ferrite-ore', coreLost: false }];
    expect(rockBreakEvents(content, held, crushed)).toEqual([]);
    // A drone cut here cracks (drawn) but is silent; a drone cut at a site in another sector is not this rock at all.
    const here = content.sectors.get(base.sectorId)!.claimSites[0];
    const elsewhere = [...content.sectors.values()].find((x) => x.id !== base.sectorId && x.claimSites.length > 0)!.claimSites[0]!;
    const drone = (site: string): GameEvent => ({ type: 'DroneMined', site, drone: 'drone.1', asteroid: 'asteroid.900', resource: 'resource.ferrite-ore', units: 4 });
    const s = withRock(rock({ remaining: 16 }));
    if (here) {
      expect(rockBreakEvents(content, s, [drone(here.id)])).toEqual([{ kind: 'crack', rock: 'asteroid.900', stage: 1, by: 'drone' }]);
      expect(rockCues(content, s, [drone(here.id)])).toEqual([]);
    }
    expect(rockBreakEvents(content, s, [drone(elsewhere.id)])).toEqual([]);
  });
});
