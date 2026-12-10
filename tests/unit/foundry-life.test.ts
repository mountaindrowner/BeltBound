import { describe, expect, it } from 'vitest';
import { bundledContent } from '../../src/content/bundled.ts';
import { FOUNDRY, FOUNDRY_KIT } from '../../src/render/ports/foundry-exchange.ts';
import {
  clawFingers,
  clawWanted,
  conveyorChunks,
  INTAKE,
  intakePose,
  lampLit,
  lampOn,
  pourLevel,
  poursBy,
  pourSparks,
  stationCues,
  tallyMarks,
  tugTargets,
  type PlayerAtStation,
} from '../../src/render/station-life.ts';

/** M7-STATION-02: the Foundry's moving parts (claws, tugs, the pour, the tally, the belt, lamps in threes). Render only. */

const content = bundledContent();
const fx = content.sectors.get('sector.cinder.foundry-exchange')!.stations[0]!;
const POD = FOUNDRY.pods[0]!.berth;
const THIRD = FOUNDRY.third.berth;
const HOPPER = FOUNDRY.hopper.berth;
const k = FOUNDRY_KIT;
const claw = (berth: string) => k.claws!.find((c) => c.berth === berth)!;
const at = (berth: string, kind: PlayerAtStation['kind'], phase: string | null, u = 0.5, extra: Partial<PlayerAtStation> = {}): PlayerAtStation => ({ berth, kind, phase, u, heading: 0, size: [32, 34], ...extra });
const cues = (player: PlayerAtStation | null, still = false, t = 3) => stationCues(k, fx, t, still, player, []);

describe('claws', () => {
  it('fold back with nobody coming, open as a ship nears, close on its nose as it locks (no further than they reach)', () => {
    const pod = claw(POD);
    expect(clawWanted(pod, cues(null))).toEqual({ reach: pod.rest, open: 0, grip: null });
    expect(clawWanted(pod, cues(at(POD, 'dock', 'lineup', 0.2)))).toEqual({ reach: pod.rest, open: 0, grip: null });
    expect(clawWanted(pod, cues(at(POD, 'dock', 'lineup', 0.6)))).toEqual({ reach: pod.rest, open: 1, grip: null });
    const b = fx.berths.find((x) => x.id === POD)!;
    const locked = clawWanted(pod, cues(at(POD, 'dock', 'lock', 0.5, { heading: b.heading })));
    expect(locked.open).toBe(0);
    expect(locked.reach).toBeGreaterThanOrEqual(pod.rest);
    expect(locked.reach).toBeLessThanOrEqual(pod.reach);
    expect(clawWanted(pod, cues(at(POD, 'docked', null, 1, { heading: b.heading })))).toEqual(locked);
    // The Third Arm reaches for a capital's nose: further for a shorter hull.
    const third = claw(THIRD);
    const dominion = clawWanted(third, cues(at(THIRD, 'docked', null, 1, { heading: Math.PI, size: [192, 288] }))).reach;
    const forge = clawWanted(third, cues(at(THIRD, 'docked', null, 1, { heading: Math.PI, size: [120, 160] }))).reach;
    expect(forge).toBeGreaterThan(dominion);
    expect(forge).toBeLessThanOrEqual(third.reach);
  });

  it('the Hopper closes round the rock a ship brings, not on the ship, and stays shut on empty arms', () => {
    const hop = claw(HOPPER);
    const rock = { x: fx.x + 246, y: fx.y + 103, r: 28 };
    const bring = (kind: PlayerAtStation['kind'], phase: string | null, u = 0.5) => clawWanted(hop, cues(at(HOPPER, kind, phase, u, { heading: -Math.PI / 2, size: [176, 276], rock })));
    expect(bring('dock', 'lineup', 0.6)).toEqual({ reach: hop.rest, open: 1, grip: null });
    const shut = bring('dock', 'lock');
    expect(shut.grip).toBe(28);
    // The hub sits short of the rock's centre by about half its radius, the fingers round it.
    expect(shut.reach).toBeCloseTo(246 - (hop.at[0]) - 28 * 0.55, 6);
    expect(clawWanted(hop, cues(at(HOPPER, 'docked', null, 1, { heading: -Math.PI / 2, size: [176, 276] })))).toEqual({ reach: hop.rest, open: 0, grip: null });
    // Fingers: three, each root, knuckle and tip; gripping, the outer tips curl in past the hub's line.
    const { hub, fingers } = clawFingers(hop, shut.reach, 0, 28);
    expect(fingers).toHaveLength(3);
    expect(hub[0]).toBeCloseTo(hop.at[0] + shut.reach, 6);
    for (const f of fingers) expect(f).toHaveLength(3);
    const open = clawFingers(hop, shut.reach, 1, null).fingers;
    expect(Math.abs(open[0]![2]![1] - open[2]![2]![1])).toBeGreaterThan(Math.abs(clawFingers(hop, shut.reach, 0, null).fingers[0]![2]![1] - clawFingers(hop, shut.reach, 0, null).fingers[2]![2]![1]));
  });
});

describe('tugs', () => {
  const tugs = k.tugs!;
  const ship = (phase: string, u: number, kind: PlayerAtStation['kind'] = 'dock') => at(POD, kind, phase, u, { x: fx.x - 60, y: fx.y + 200, heading: 0 });
  it('stay on their pads until a ship is a third of the way through its line-up into a pod or cradle', () => {
    const parked = tugs.pads.map(([x, y]) => ({ x: fx.x + x, y: fx.y + y, heading: 0 }));
    expect(tugTargets(tugs, fx, null, null, false)).toEqual({ targets: parked, pushing: false });
    expect(tugTargets(tugs, fx, ship('lineup', 0.2), 'hangar', false).pushing).toBe(false);
    for (const phase of ['enter', 'lock']) expect(tugTargets(tugs, fx, ship(phase, 0.5), 'hangar', false).pushing).toBe(true);
    expect(tugTargets(tugs, fx, ship('lineup', 0.6), 'bay', false).pushing).toBe(true);
    // Capitals get none; nor does a ship leaving or moored; nor anything under Reduce motion.
    expect(tugTargets(tugs, fx, ship('lineup', 0.6), 'clamp', false).pushing).toBe(false);
    expect(tugTargets(tugs, fx, ship('out', 0.5, 'undock'), 'hangar', false).pushing).toBe(false);
    expect(tugTargets(tugs, fx, ship('lineup', 0.6), 'hangar', true)).toEqual({ targets: parked, pushing: false });
  });

  it('pushing, one sits at the stern and one at each flank, facing the hull', () => {
    const { targets } = tugTargets(tugs, fx, ship('enter', 0.5), 'hangar', false);
    const [sx, sy] = [fx.x - 60, fx.y + 200];
    // Nose north: the stern tug is below the ship facing north; the flank tugs left and right of it, facing in.
    expect(targets[0]).toMatchObject({ x: sx, y: sy + 17 + 8, heading: 0 });
    expect(targets[1]!.x).toBeGreaterThan(sx + 16);
    expect(targets[2]!.x).toBeLessThan(sx - 16);
    expect(targets[1]!.heading).toBeCloseTo(-Math.PI / 2, 6);
    expect(targets[2]!.heading).toBeCloseTo(Math.PI / 2, 6);
  });
});

describe('the crucible, the tally, the belt and the lamps', () => {
  const f = k.furnace!;
  it('pours for a few seconds in each cycle, throwing sparks, and the tally counts the pours in threes', () => {
    const levels = Array.from({ length: 140 }, (_, i) => pourLevel(f, (i * f.seconds) / 140, false));
    expect(Math.max(...levels)).toBe(1);
    expect(levels.filter((v) => v > 0).length / levels.length).toBeCloseTo(f.pour / f.seconds, 1);
    expect(pourSparks(f, 1, false, 20).length).toBeGreaterThan(0);
    expect(pourSparks(f, f.pour + 1, false, 20)).toEqual([]);
    expect(poursBy(f, 0)).toBe(0);
    expect(poursBy(f, f.pour)).toBe(1);
    expect(poursBy(f, f.seconds * 3 + f.pour)).toBe(4);
    const marks = tallyMarks(k.tally!, 7);
    expect(marks).toHaveLength(7);
    // Groups of three: a wider gap after every third mark.
    expect(marks[3]![0] - marks[2]![0]).toBeGreaterThan(marks[1]![0] - marks[0]![0]);
    for (const [x, y, w, h] of marks) {
      expect(x).toBeGreaterThanOrEqual(k.tally!.x0);
      expect(x + w - 1).toBeLessThanOrEqual(k.tally!.x1);
      expect(y).toBeGreaterThanOrEqual(k.tally!.y0);
      expect(y + h - 1).toBeLessThanOrEqual(k.tally!.y1);
    }
    // A full board is wiped.
    expect(tallyMarks(k.tally!, 44)).toHaveLength(44);
    expect(tallyMarks(k.tally!, 45)).toEqual([]);
  });

  it('the belt carries a chunk now and then, a stream after a delivery; the lamps blink in threes, steady in use', () => {
    const belt = k.conveyor!;
    const quiet = conveyorChunks(belt, 50, false, null).length;
    expect(quiet).toBeGreaterThan(0);
    expect(conveyorChunks(belt, 50, false, 47).length).toBeGreaterThan(quiet + 3);
    expect(conveyorChunks(belt, 50, false, 20)).toHaveLength(quiet);
    const eye = k.lamps.find((l) => l.berth === POD)!;
    let flips = 0;
    let was = lampLit(eye, 0, false);
    for (let i = 1; i < 300; i++) {
      const now = lampLit(eye, (i * eye.seconds) / 300, false);
      if (now && !was) flips++;
      was = now;
    }
    expect(flips + (lampLit(eye, 0, false) ? 1 : 0)).toBe(3);
    expect(lampOn(eye, cues(at(POD, 'dock', 'lineup', 0.1)))).toBe(true);
    expect(lampOn(eye, cues(at(POD, 'docked', null, 1)))).toBe(true);
  });

  it('Reduce motion: no pour, no sparks, no chunks, lamps lit, the hand-over done at once', () => {
    for (const t of [0, 1, 7.7, 100]) {
      expect(pourLevel(f, t, true)).toBe(0);
      expect(pourSparks(f, t, true, 20)).toEqual([]);
      expect(conveyorChunks(k.conveyor!, t, true, t - 1)).toEqual([]);
      for (const l of k.lamps) expect(lampLit(l, t, true)).toBe(true);
    }
    expect(intakePose(0, true)).toEqual({ draw: 1, bite: 3, gone: true });
  });

  it('the intake: held, drawn back, bitten down through three sizes, gone', () => {
    expect(intakePose(0, false)).toEqual({ draw: 0, bite: 0, gone: false });
    expect(intakePose(INTAKE.holdMs, false).draw).toBe(0);
    expect(intakePose(INTAKE.holdMs + INTAKE.drawMs / 2, false).draw).toBeCloseTo(0.5, 6);
    expect(intakePose(INTAKE.holdMs + INTAKE.drawMs, false)).toMatchObject({ draw: 1, gone: false });
    const bites = [0.1, 0.4, 0.8].map((p) => intakePose(INTAKE.holdMs + INTAKE.drawMs + INTAKE.biteMs * p, false).bite);
    expect(bites).toEqual([1, 2, 3]);
    expect(intakePose(INTAKE.holdMs + INTAKE.drawMs + INTAKE.biteMs, false).gone).toBe(true);
  });
});
