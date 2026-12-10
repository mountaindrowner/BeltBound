import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { CROSSING_CUSTOMS, CROSSING_CUSTOMS_KIT } from '../../src/render/ports/crossing-customs.ts';
import { CROWN_MARKS, CROWN_WATCH_KIT } from '../../src/render/ports/crown-watch.ts';
import { boomPose, craneWorks, cranePose, curtainWanted, hoseWanted, lampLit, markHolds, scanPose, shown, slitLevels, stationCues, type PlayerAtStation, type StationKit } from '../../src/render/station-life.ts';

/**
 * M7-STATION-01: the new kinds of moving part (Crown Watch and Crossing Customs) answer to the player's sequence and
 * the game's marks, and hold a still pose under Reduce motion. Render only: none of this writes state.
 */

const content = bundledContent();
const customs = content.sectors.get('sector.kepler.narrow-crossing')!.stations.find((x) => x.id === 'station.kepler.crossing-customs')!;
const crown = content.sectors.get('sector.kepler.ore-crown')!.stations.find((x) => x.id === 'station.kepler.crown-watch')!;
const LANE = 'berth.crossing-customs.lane';
const BOOM = 'berth.crossing-customs.boom';
const FAR = 'berth.crown-watch.far-clamp';
const lane = customs.berths.find((b) => b.id === LANE)!;

/** The player in the lane at world x (station-local x `lx`), nose east, a 40 x 80 hull. */
const inLane = (kind: PlayerAtStation['kind'], phase: string | null, u: number, lx: number): PlayerAtStation => ({ berth: LANE, kind, phase, u, heading: lane.heading, size: [40, 80], x: customs.x + lx, y: customs.y + lane.y });
const cuesAt = (kit: StationKit, st: typeof customs, player: PlayerAtStation | null, opts: { still?: boolean; t?: number; holds?: (m: string) => boolean; moored?: { berth: string; heading: number; size: readonly [number, number] }[] } = {}) =>
  stationCues(kit, st, opts.t ?? 3, opts.still ?? false, player, [], opts.moored ?? [], opts.holds ?? (() => false));

describe('marks (read from the state, never written)', () => {
  const state = { missions: { completed: ['mission.ch4.supply-line'] }, flags: { 'helix.permit': true, other: false } };
  it('a mission mark holds once it is done; a flag mark once it is set', () => {
    expect(markHolds(state, 'mission.ch4.supply-line')).toBe(true);
    expect(markHolds(state, 'mission.ch4.ore-crown-dispute')).toBe(false);
    expect(markHolds(state, 'helix.permit')).toBe(true);
    expect(markHolds(state, 'other')).toBe(false);
    expect(markHolds(state, 'nobody.set.this')).toBe(false);
    expect(markHolds(state, '')).toBe(false);
    // Crown Watch's marks are real missions (chapter 4: the deed won, the supply line landed).
    for (const m of Object.values(CROWN_MARKS)) expect(content.missions.has(m), m).toBe(true);
  });
  it('shows and cranes follow their marks: the shelves fill after the supply line, empty before', () => {
    const stock = CROWN_WATCH_KIT.shows!.find((s) => s.when === CROWN_MARKS.supplied)!;
    expect(shown(stock, { holds: () => false })).toBe(false);
    expect(shown(stock, { holds: (m) => m === CROWN_MARKS.supplied })).toBe(true);
    const hoist = CROWN_WATCH_KIT.cranes[0]!;
    expect(craneWorks(hoist, { holds: () => false })).toBe(false);
    expect(craneWorks(hoist, { holds: () => true })).toBe(true);
    // Parked, it rests at its start, empty.
    expect(cranePose(hoist, 7, true)).toEqual({ x: hoist.fromX, trolleyY: hoist.topY, carrying: false });
  });
  it("the filing beacon keeps its filing rhythm until the dispute is settled, then blinks plainly", () => {
    const [filing, plain] = CROWN_WATCH_KIT.lamps.filter((l) => l.at === CROWN_WATCH_KIT.lamps[0]!.at);
    const open: { holds: (m: string) => boolean; player: null } = { holds: () => false, player: null };
    const settled = { holds: (m: string) => m === CROWN_MARKS.settled, player: null };
    // The pattern over one cycle: 1101101110000000.
    const lit = (cues: typeof open) => Array.from({ length: 16 }, (_, i) => (lampLit(filing!, (i + 0.5) * (filing!.seconds / 16), false, cues) ? '1' : '0')).join('');
    expect(lit(open)).toBe(filing!.pattern);
    expect(lit(settled)).toBe('0000000000000000');
    expect(lampLit(plain!, 0.1, false, open)).toBe(false);
    expect(lampLit(plain!, 0.1, false, settled)).toBe(true);
    // Still (Reduce motion): lit, as its mark says.
    expect(lampLit(filing!, 2, true, open)).toBe(true);
    expect(lampLit(filing!, 2, true, settled)).toBe(false);
  });
  it("Banda's window lights only while the player is here", () => {
    const win = CROWN_WATCH_KIT.shows!.find((s) => s.forPlayer === true)!;
    expect(win).toBeDefined();
    const here = cuesAt(CROWN_WATCH_KIT, crown, { berth: 'berth.crown-watch.bay-one', kind: 'docked', phase: null, u: 1, heading: 0, size: [40, 43] });
    expect(here.player).not.toBeNull();
    expect(cuesAt(CROWN_WATCH_KIT, crown, null).player).toBeNull();
  });
});

describe('the lane (Crossing Customs)', () => {
  const north = CROSSING_CUSTOMS_KIT.slits![0]!;
  const scan = CROSSING_CUSTOMS_KIT.scans![0]!;
  const curtain = CROSSING_CUSTOMS_KIT.curtains![0]!;
  it('slits light beside the hull as it comes in, dim in the line-up and when nobody is in the lane', () => {
    expect(new Set(slitLevels(north, cuesAt(CROSSING_CUSTOMS_KIT, customs, null)))).toEqual(new Set([0.2]));
    expect(new Set(slitLevels(north, cuesAt(CROSSING_CUSTOMS_KIT, customs, inLane('dock', 'lineup', 0.5, -150))))).toEqual(new Set([0.2]));
    const levels = slitLevels(north, cuesAt(CROSSING_CUSTOMS_KIT, customs, inLane('dock', 'enter', 0.5, -100)));
    north.lamps.forEach(([x], i) => {
      // The hull is 80 long along x: lit within 40 of its centre, half within 48, dim beyond.
      const d = Math.abs(x + 100);
      expect(levels[i], `x ${x}`).toBe(d <= 40 ? 1 : d <= 48 ? 0.5 : 0.2);
    });
    // Still: all lit while the player is in the lane.
    expect(new Set(slitLevels(north, cuesAt(CROSSING_CUSTOMS_KIT, customs, inLane('dock', 'enter', 0.5, -100), { still: true })))).toEqual(new Set([1]));
  });
  it('the scan bar sweeps nose to tail through the enter and lock and is gone once moored; the bracket reads the length', () => {
    const at = (phase: string, u: number) => scanPose(scan, cuesAt(CROSSING_CUSTOMS_KIT, customs, inLane('dock', phase, u, lane.x)));
    expect(at('lineup', 0.9)).toBeNull();
    expect(at('enter', 0)).toEqual({ bar: 40, nose: 40, tail: -40, length: 80 });
    expect(at('enter', 1)!.bar).toBeCloseTo(40 - 80 * 0.65, 6);
    expect(at('lock', 1)!.bar).toBeCloseTo(-40, 6);
    const docked = scanPose(scan, cuesAt(CROSSING_CUSTOMS_KIT, customs, inLane('docked', null, 1, lane.x)))!;
    expect(docked).toEqual({ bar: null, nose: 40, tail: -40, length: 80 });
    expect(scanPose(scan, cuesAt(CROSSING_CUSTOMS_KIT, customs, inLane('undock', 'out', 0.5, 60)))).toBeNull();
    // Still: the bracket, no sweep.
    expect(scanPose(scan, cuesAt(CROSSING_CUSTOMS_KIT, customs, inLane('dock', 'enter', 0.5, lane.x), { still: true }))!.bar).toBeNull();
    expect(scanPose(scan, cuesAt(CROSSING_CUSTOMS_KIT, customs, null))).toBeNull();
  });
  it('the curtain is up (shut) until the lock, down while moored and leaving, up again once clear', () => {
    const want = (p: PlayerAtStation | null) => curtainWanted(curtain, cuesAt(CROSSING_CUSTOMS_KIT, customs, p));
    expect(want(null)).toBe(0);
    expect(want(inLane('dock', 'lineup', 0.5, -200))).toBe(0);
    expect(want(inLane('dock', 'enter', 0.5, -60))).toBe(0);
    expect(want(inLane('dock', 'lock', 0.5, lane.x))).toBe(1);
    expect(want(inLane('docked', null, 1, lane.x))).toBe(1);
    expect(want(inLane('undock', 'out', 0.5, 100))).toBe(1);
    expect(want(inLane('undock', 'done', 1, 240))).toBe(0);
    // It spans the lane at its east end, wall to wall.
    expect(curtain.from[0]).toBe(CROSSING_CUSTOMS.curtainX);
    expect(curtain.from[0]).toBeGreaterThan(lane.x);
    expect(curtain.from[0]).toBeLessThan(lane.exit!.x);
  });
  it('the boom runs along a capital while one is clamped, parked otherwise and under Reduce motion', () => {
    const boom = CROSSING_CUSTOMS_KIT.booms![0]!;
    const capital = { berth: BOOM, kind: 'docked' as const, phase: null, u: 1, heading: Math.PI / 2, size: [192, 288] as const };
    expect(boomPose(boom, cuesAt(CROSSING_CUSTOMS_KIT, customs, null, { t: 2.5 }))).toBe(0);
    expect(boomPose(boom, cuesAt(CROSSING_CUSTOMS_KIT, customs, capital, { t: boom.seconds / 2 }))).toBeCloseTo(1, 6);
    expect(boomPose(boom, cuesAt(CROSSING_CUSTOMS_KIT, customs, capital, { t: boom.seconds / 4 }))).toBeCloseTo(0.5, 6);
    expect(boomPose(boom, cuesAt(CROSSING_CUSTOMS_KIT, customs, capital, { t: boom.seconds / 2, still: true }))).toBe(0);
  });
});

describe('hoses (Crown Watch)', () => {
  const hose = CROWN_WATCH_KIT.hoses![0]!;
  const far = crown.berths.find((b) => b.id === FAR)!;
  it('stowed until a capital is at the far clamp, then reach toward its side, no further than they can', () => {
    expect(hoseWanted(hose, far, cuesAt(CROWN_WATCH_KIT, crown, null))).toEqual({ dir: hose.rest, length: hose.stowed });
    const wb = { berth: FAR, kind: 'docked' as const, phase: null, u: 1, heading: far.heading, size: [176, 276] as const };
    const w = hoseWanted(hose, far, cuesAt(CROWN_WATCH_KIT, crown, wb));
    expect(w.dir).toBeCloseTo(Math.atan2(far.x - hose.at[0], -(far.y - hose.at[1])), 6);
    expect(w.length).toBeGreaterThan(hose.stowed);
    expect(w.length).toBeLessThanOrEqual(hose.reach);
    // A berth the scene does not know: stowed.
    expect(hoseWanted(hose, undefined, cuesAt(CROWN_WATCH_KIT, crown, wb))).toEqual({ dir: hose.rest, length: hose.stowed });
  });
});
