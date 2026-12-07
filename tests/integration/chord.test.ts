import { describe, expect, it } from 'vitest';
import { bellReadout, CHORD_WORDS, chordSeconds, chordTag, strikeAction } from '../../src/application/chord-views.ts';
import { CHORD_NEWS, EventNews } from '../../src/application/event-news.ts';
import { decodeSave, encodeSave } from '../../src/application/save-codec.ts';
import { selectTarget } from '../../src/application/selectors.ts';
import { bundledContent } from '../../src/content/bundled.ts';
import { loadContent } from '../../src/content/load.ts';
import { beatIndex, beatTicks, FIELD_TILT, fieldAt, fieldsIn, fieldsOf, inField, lastBeat, planeDistance, sinceBeat } from '../../src/domain/alien-field.ts';
import { applyCommand, type Command } from '../../src/domain/commands.ts';
import {
  bellBeat,
  bellReach,
  bellsIn,
  CHORD,
  chordTouch,
  crossings,
  isStruck,
  NODE_MET_FLAG,
  nextNode,
  nodeBleedPerTick,
  nodeRecharge,
  nodesInto,
  ringLife,
  ringRadius,
  standingNode,
  standingPoint,
  struckFlag,
  touchAt,
} from '../../src/domain/chord.ts';
import { forgetChord, SEAM_RESOURCE, SEAM_YIELD, seamId, STRIKE_REFUSALS, strikeBlocker } from '../../src/domain/chord-bells.ts';
import type { FlightInput } from '../../src/domain/flight.ts';
import type { GameEvent, GameState } from '../../src/domain/state.ts';
import { shipStats } from '../../src/domain/stats.ts';
import { enterSector } from '../../src/domain/world.ts';
import { stepWorld } from '../../src/domain/world-step.ts';
import { shoalPilot } from '../../tools/balance/chord.ts';
import { LOADOUTS, NEW_LOADOUTS } from '../../tools/balance/ttk.ts';
import { rawContent } from './helpers.ts';

/** The Quor chord field (M7-ALIEN-01): the field math, nodes, the Arcshell and Heat in them, striking the bells. */
const content = bundledContent();
const SHOAL = 'sector.drift.glass-shoal';
const shoal = content.sectors.get(SHOAL)!;
const bells = bellsIn(shoal);
const KESTREL = [...LOADOUTS, ...NEW_LOADOUTS].find((l) => l.id === 'ch2 Kestrel AC+shield')!;
const HOLD: FlightInput = { thrust: { x: 0, y: 0 }, brake: true };
/** A tick where nodes are laid down, well into the game. */
const T = CHORD.nodeEveryTicks * 1000;
const none = (): boolean => false;
let serial = 0;
const cmd = (body: Record<string, unknown>): Command => ({ ...body, id: `chord-test.${serial++}` }) as Command;

function pilotAt(x: number, y: number, tick = T): GameState {
  const s = shoalPilot(content, KESTREL, x, y, tick);
  if (s === null) throw new Error('the Kestrel fit is over its power budget');
  return s;
}

/** The nodes alive at `tick` with no bell struck, as (x, y, born). */
function nodesAt(tick: number, struck: (i: number) => boolean = none): { x: number; y: number; born: number }[] {
  const out = new Float64Array(CHORD.maxNodes * 3);
  const n = nodesInto(bells, struck, tick, out);
  return Array.from({ length: n }, (_, i) => ({ x: out[i * 3]!, y: out[i * 3 + 1]!, born: out[i * 3 + 2]! }));
}

function run(s0: GameState, n: number, events: GameEvent[] = [], input: FlightInput = HOLD): GameState {
  let s = s0;
  for (let i = 0; i < n; i++) {
    const r = stepWorld(content, s, input);
    events.push(...r.events);
    s = r.state;
  }
  return s;
}

/** A point on bell 0's newest ring at `tick`, away from every node, where the field touches with a lone ring. */
function ringPoint(tick: number): { x: number; y: number } {
  const b = bells[0]!;
  const r = ringRadius(b, false, tick, 0);
  for (let a = 0; a < 2 * Math.PI; a += 0.05) {
    const x = b.x + r * Math.cos(a);
    const y = b.y + r * FIELD_TILT * Math.sin(a);
    if (touchAt(shoal, {}, tick, x, y) === 'ring') return { x, y };
  }
  throw new Error('no lone ring point');
}

describe('the alien field helper (src/domain/alien-field.ts)', () => {
  it('measures distance on the tilted plane', () => {
    expect(planeDistance(3, 0)).toBe(3);
    expect(planeDistance(0, 62)).toBeCloseTo(100, 9);
    expect(planeDistance(-30, -40 * FIELD_TILT)).toBeCloseTo(50, 9);
  });

  it('finds the Shoal’s two Quor bells, the same list every call, and no field in a sector without one', () => {
    expect(bells.map((b) => b.landmark.id)).toEqual(['landmark.tuning-fork', 'landmark.overtone']);
    expect(fieldsIn(shoal)).toBe(fieldsIn(shoal));
    expect(fieldsOf(shoal, 'quor')).toHaveLength(2);
    expect(fieldsIn(content.sectors.get('sector.anchor.dock-nine')!)).toEqual([]);
    const b = bells[0]!;
    expect(inField(b, b.x + b.field.reach, b.y)).toBe(true);
    expect(inField(b, b.x + b.field.reach + 1, b.y)).toBe(false);
    expect(inField(b, b.x, b.y - b.field.reach * FIELD_TILT)).toBe(true);
    expect(fieldAt(shoal, b.x, b.y)?.landmark.id).toBe(b.landmark.id);
    expect(fieldAt(shoal, 0, 0)).toBeNull();
  });

  it('keeps a beat clock that agrees with itself, before and after the first beat', () => {
    expect(beatTicks(4)).toBe(120);
    expect(beatTicks(0.001)).toBe(1);
    for (const tick of [-250, -1, 0, 1, 119, 120, 121, 99_999]) {
      const { index, since } = lastBeat(tick, 120, 7);
      expect(index).toBe(beatIndex(tick, 120, 7));
      expect(since).toBe(sinceBeat(tick, 120, 7));
      expect(since).toBeGreaterThanOrEqual(0);
      expect(since).toBeLessThan(120);
      expect(index * 120 + 7 + since).toBe(tick);
    }
  });
});

describe('rings and nodes (src/domain/chord.ts)', () => {
  it('sends a ring out on every beat at ringStart, growing at ringSpeed, gone at the reach', () => {
    const b = bells[0]!;
    const beat = bellBeat(b, false);
    expect(beat).toBe(120);
    const on = beat * 500; // the Tuning Fork's phase is 0: a beat falls here
    expect(ringRadius(b, false, on, 0)).toBe(CHORD.ringStart);
    expect(ringRadius(b, false, on + 30, 0)).toBe(CHORD.ringStart + CHORD.ringSpeed);
    expect(ringRadius(b, false, on, 1)).toBe(CHORD.ringStart + CHORD.ringSpeed * 4);
    const life = ringLife(b, false);
    expect(CHORD.ringStart + (CHORD.ringSpeed * life) / 30).toBeGreaterThanOrEqual(b.field.reach);
    expect(ringRadius(b, false, on, Math.ceil(life / beat) + 1)).toBe(-1);
  });

  it('struck, a bell answers at half the beat, its rings reaching further', () => {
    const b = bells[1]!;
    expect(bellBeat(b, true)).toBe(2 * bellBeat(b, false));
    expect(bellReach(b, true)).toBe(Math.round(b.field.reach * 1.4));
    expect(ringLife(b, true)).toBeGreaterThan(ringLife(b, false));
  });

  it('finds where two rings cross on the plane, and nothing when they do not', () => {
    const out = new Float64Array(4);
    expect(crossings(0, 0, 50, 60, 0, 50, out, 0)).toBe(2);
    for (const k of [0, 1]) {
      const x = out[k * 2]!;
      const y = out[k * 2 + 1]!;
      expect(planeDistance(x, y)).toBeCloseTo(50, 9);
      expect(planeDistance(x - 60, y)).toBeCloseTo(50, 9);
    }
    // Tilted: the bells one above the other on screen still meet on the plane.
    expect(crossings(0, 0, 40, 0, 40 * FIELD_TILT, 40, out, 0)).toBe(2);
    expect(planeDistance(out[0]!, out[1]!)).toBeCloseTo(40, 9);
    expect(crossings(0, 0, 10, 100, 0, 10, out, 0)).toBe(0); // too far apart
    expect(crossings(0, 0, 50, 5, 0, 10, out, 0)).toBe(0); // one inside the other
    expect(crossings(0, 0, 10, 0, 0, 10, out, 0)).toBe(0); // the same circle
    expect(crossings(0, 0, 50, 100, 0, 50, out, 0)).toBe(1); // touching
    expect(crossings(0, 0, 50, 60, 0, 50, new Float64Array(3), 0)).toBe(0); // no room in the buffer
  });

  it('lays nodes every two seconds where a ring of each bell crosses, and holds each for two seconds', () => {
    const laid = nodesAt(T);
    expect(laid.length).toBeGreaterThan(0);
    for (const n of laid) {
      expect(n.born % CHORD.nodeEveryTicks).toBe(0);
      // Each node sits on a ring of both bells as they were when it was laid.
      for (const [i, b] of bells.entries()) {
        const radii = [0, 1, 2, 3].map((k) => ringRadius(b, false, n.born, k)).filter((r) => r >= 0);
        expect(radii.some((r) => Math.abs(planeDistance(n.x - b.x, n.y - b.y) - r) < 1e-6), `bell ${i}`).toBe(true);
      }
    }
    const fresh = laid.filter((n) => n.born === T);
    expect(fresh.length).toBeGreaterThan(0);
    // Held for nodeHoldTicks: still there a tick before, gone on the tick it ends.
    const key = (n: { x: number; y: number }): string => `${n.x.toFixed(6)},${n.y.toFixed(6)}`;
    const at = new Set(nodesAt(T + CHORD.nodeHoldTicks - 1).map(key));
    for (const n of fresh) expect(at.has(key(n))).toBe(true);
    const after = new Set(nodesAt(T + CHORD.nodeHoldTicks).filter((n) => n.born === T).map(key));
    expect(after.size).toBe(0);
    // Every node ever reported was laid on a node beat, within the last two seconds.
    for (let t = T; t < T + 3 * CHORD.nodeEveryTicks; t += 7) for (const n of nodesAt(t)) expect(t - n.born).toBeLessThan(CHORD.nodeHoldTicks);
  });

  it('writes at most what the buffer holds, and nothing with fewer than two bells', () => {
    const small = new Float64Array(6);
    expect(nodesInto(bells, none, T, small)).toBeLessThanOrEqual(2);
    expect(nodesInto([bells[0]!], none, T, new Float64Array(30))).toBe(0);
  });

  it('touches a ship in a node, under a lone ring, or not at all', () => {
    const node = nodesAt(T).find((n) => n.born === T)!;
    expect(touchAt(shoal, {}, T, node.x, node.y)).toBe('node');
    const ring = ringPoint(T);
    expect(touchAt(shoal, {}, T, ring.x, ring.y)).toBe('ring');
    expect(touchAt(shoal, {}, T, -1800, -2600)).toBeNull();
    const docked = { ...pilotAt(node.x, node.y), dockedAt: 'station.x' };
    expect(chordTouch(content, docked)).toBeNull();
    expect(chordTouch(content, pilotAt(node.x, node.y))).toBe('node');
  });

  it('charts the next node: laid after now, within three seconds, the nearest to the ship', () => {
    const tick = T + 5;
    const next = nextNode(shoal, {}, tick, bells[0]!.x + 100, bells[0]!.y)!;
    expect(next).not.toBeNull();
    expect(next.inTicks).toBe(CHORD.nodeEveryTicks - 5);
    const laid = nodesAt(tick + next.inTicks).filter((n) => n.born === tick + next.inTicks);
    const best = Math.min(...laid.map((n) => planeDistance(n.x - bells[0]!.x - 100, n.y - bells[0]!.y)));
    expect(planeDistance(next.x - bells[0]!.x - 100, next.y - bells[0]!.y)).toBeCloseTo(best, 0);
    expect(nextNode(shoal, {}, tick, -1800, -2600)).toBeNull();
  });
});

describe('the Arcshell and Heat in the field', () => {
  const node = nodesAt(T).find((n) => n.born === T)!;

  it('in a node the Arcshell recharges three times as fast', () => {
    const drained = (s: GameState): GameState => ({ ...s, combat: { ...s.combat, shield: 0, lastHitTick: -10_000 } });
    const open = run(drained(pilotAt(-1800, -2600)), 30);
    const inNode = run(drained(pilotAt(node.x, node.y)), 30);
    const gainOpen = open.combat.shield;
    expect(gainOpen).toBeGreaterThan(0);
    expect(inNode.combat.shield).toBeGreaterThanOrEqual(3 * gainOpen - 30);
    expect(inNode.combat.shield).toBeLessThanOrEqual(3 * gainOpen + 30);
    expect(nodeRecharge(400)).toEqual({ ratePermille: 1200, delayTicks: 0 });
  });

  it('in a node the recharge does not wait after a hit; in open space it does', () => {
    const hit = (s: GameState): GameState => ({ ...s, combat: { ...s.combat, shield: 0, lastHitTick: s.tick - 1 } });
    const stats = shipStats(content, pilotAt(0, 0));
    expect(stats.shieldDelayTicks).toBeGreaterThan(5);
    expect(run(hit(pilotAt(-1800, -2600)), 5).combat.shield).toBe(0);
    expect(run(hit(pilotAt(node.x, node.y)), 5).combat.shield).toBeGreaterThan(0);
  });

  it('a lone ring holds the recharge while it passes', () => {
    const ring = ringPoint(T);
    const drained = (s: GameState): GameState => ({ ...s, combat: { ...s.combat, shield: 1000, lastHitTick: -10_000 } });
    expect(run(drained(pilotAt(ring.x, ring.y)), 1).combat.shield).toBe(1000);
    expect(run(drained(pilotAt(-1800, -2600)), 1).combat.shield).toBeGreaterThan(1000);
  });

  it('in a node Heat bleeds off on top of the ship’s own cooling', () => {
    const hot = (s: GameState): GameState => ({ ...s, systems: { ...s.systems, heat: 60_000 } });
    const open = run(hot(pilotAt(-1800, -2600)), 30).systems.heat;
    const inNode = run(hot(pilotAt(node.x, node.y)), 30).systems.heat;
    expect(open - inNode).toBe(30 * nodeBleedPerTick());
    expect(nodeBleedPerTick() * 30).toBe(CHORD.heatBleedPerSecond * 1000);
  });

  it('PIP names the node the first time only (the flag remembers it)', () => {
    const before = pilotAt(node.x + 200, node.y + 200, T - 1);
    expect(chordTouch(content, before)).not.toBe('node');
    const into = { ...before, ship: { ...before.ship, x: node.x, y: node.y } };
    const first: GameEvent[] = [];
    const s1 = run(into, 1, first);
    expect(first).toContainEqual({ type: 'ChordNodeEntered', first: true });
    expect(s1.flags[NODE_MET_FLAG]).toBe(true);
    const again: GameEvent[] = [];
    run({ ...into, flags: s1.flags }, 1, again);
    expect(again).toContainEqual({ type: 'ChordNodeEntered', first: false });
    // Sitting on in the node says nothing more.
    const sat: GameEvent[] = [];
    run(s1, 10, sat);
    expect(sat.filter((e) => e.type === 'ChordNodeEntered')).toEqual([]);
  });

  it('is deterministic: the same start and inputs give the same state', () => {
    const start = pilotAt(bells[0]!.x - 150, bells[0]!.y + 40, T - 17);
    const thrust: FlightInput = { thrust: { x: 0.6, y: -0.3 }, brake: false };
    const a = run(start, 240, [], thrust);
    const b = run(start, 240, [], thrust);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});

describe('striking the bells (StrikeBell, src/domain/chord-bells.ts)', () => {
  const [fork, overtone] = bells as [(typeof bells)[0], (typeof bells)[0]];
  /** At rest `d` units south of a bell, facing it. */
  const facing = (b: { x: number; y: number }, d = 120): GameState => {
    const s = pilotAt(b.x, b.y + d);
    return { ...s, ship: { ...s.ship, heading: 0 } };
  };
  const strike = (s: GameState, landmark: string) => applyCommand(content, s, cmd({ type: 'StrikeBell', landmark }));

  it('refuses what is not a bell, docked, without a gun, out of range, out of arc, with guns down, and twice', () => {
    const s = facing(fork);
    expect(strikeBlocker(content, s, fork.landmark.id)).toBeNull();
    const cases: [GameState, string, keyof typeof STRIKE_REFUSALS][] = [
      [s, 'landmark.clearwater', 'not-a-bell'],
      [s, 'landmark.nowhere', 'not-a-bell'],
      [{ ...s, dockedAt: 'station.shoal.freeport' }, fork.landmark.id, 'docked'],
      [{ ...s, fit: {}, fitVersion: s.fitVersion + 1 }, fork.landmark.id, 'no-weapon'],
      [facing(fork, 2000), fork.landmark.id, 'out-of-range'],
      [{ ...s, ship: { ...s.ship, heading: Math.PI } }, fork.landmark.id, 'no-arc'],
      [{ ...s, systems: { ...s.systems, overheatedTick: s.tick } }, fork.landmark.id, 'guns-down'],
      [{ ...s, flags: { ...s.flags, [struckFlag(fork.landmark.id)]: true } }, fork.landmark.id, 'struck'],
    ];
    for (const [state, landmark, why] of cases) {
      expect(strikeBlocker(content, state, landmark), why).toBe(why);
      const r = strike(state, landmark);
      expect(r.ok, why).toBe(false);
      if (!r.ok) expect(r.detail).toBe(STRIKE_REFUSALS[why]);
    }
    for (const words of Object.values(STRIKE_REFUSALS)) expect(words).not.toMatch(/—/);
  });

  it('one bell struck: its flag, BellStruck, no standing node yet', () => {
    const r = strike(facing(fork), fork.landmark.id);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(isStruck(r.value.state.flags, fork)).toBe(true);
    expect(r.value.events.filter((e) => e.type !== 'LessonLearned')).toEqual([{ type: 'BellStruck', landmark: fork.landmark.id, x: fork.x, y: fork.y }]);
    expect(standingNode(shoal, r.value.state.flags)).toBeNull();
    expect(r.value.state.asteroids.some((a) => a.id === seamId(SHOAL))).toBe(false);
  });

  it('both bells struck: a standing node over a humstone seam, shown once per visit', () => {
    const one = strike(facing(fork), fork.landmark.id);
    if (!one.ok) throw new Error(one.detail);
    const there = { ...one.value.state, ship: { ...one.value.state.ship, x: overtone.x, y: overtone.y + 120, heading: 0 } };
    const two = strike(there, overtone.landmark.id);
    if (!two.ok) throw new Error(two.detail);
    const node = standingPoint(bells);
    expect(standingNode(shoal, two.value.state.flags)).toEqual(node);
    expect(two.value.events.map((e) => e.type).filter((t) => t !== 'LessonLearned')).toEqual(['BellStruck', 'StandingNode', 'SeamShown']);
    const seam = two.value.state.asteroids.find((a) => a.id === seamId(SHOAL))!;
    expect(seam).toMatchObject({ x: node.x, y: node.y, resource: SEAM_RESOURCE, initialYield: SEAM_YIELD, remaining: SEAM_YIELD });
    // The target card names it for what it is.
    expect(selectTarget(content, { ...two.value.state, target: seam.id })?.name).toBe('Humstone seam');
    // The standing node marks the seam; it does not recharge (only rings' crossings do).
    expect(touchAt(shoal, two.value.state.flags, T + 7, node.x, node.y)).not.toBe('node');
    // A replayed id is a no-op; the seam is not added twice.
    const replay = applyCommand(content, two.value.state, cmd({ type: 'StrikeBell', landmark: overtone.landmark.id }));
    expect(replay.ok).toBe(false);
    expect(two.value.state.asteroids.filter((a) => a.id === seamId(SHOAL))).toHaveLength(1);
  });

  it('leaving the Shoal forgets the struck bells and closes the seam; coming back, they can be struck again', () => {
    const one = strike(facing(fork), fork.landmark.id);
    if (!one.ok) throw new Error(one.detail);
    const two = strike({ ...one.value.state, ship: { ...one.value.state.ship, x: overtone.x, y: overtone.y + 120, heading: 0 } }, overtone.landmark.id);
    if (!two.ok) throw new Error(two.detail);
    const away = enterSector(content, two.value.state, 'sector.drift.broken-armada', 0, 0, 0, []);
    expect(Object.keys(away.flags).filter((k) => k.startsWith('chord.struck.'))).toEqual([]);
    const back = enterSector(content, away, SHOAL, fork.x, fork.y + 120, 0, []);
    expect(back.asteroids.some((a) => a.id === seamId(SHOAL))).toBe(false);
    expect(strikeBlocker(content, { ...back, tick: T }, fork.landmark.id)).toBeNull();
    // Nothing to forget: the same state back.
    const plain = pilotAt(0, 0);
    expect(forgetChord(shoal, plain)).toBe(plain);
    expect(forgetChord(undefined, plain)).toBe(plain);
  });

  it('a save with the bells struck and the seam out round-trips', () => {
    const one = strike(facing(fork), fork.landmark.id);
    if (!one.ok) throw new Error(one.detail);
    const two = strike({ ...one.value.state, ship: { ...one.value.state.ship, x: overtone.x, y: overtone.y + 120, heading: 0 } }, overtone.landmark.id);
    if (!two.ok) throw new Error(two.detail);
    const decoded = decodeSave(encodeSave(two.value.state, 3, 0, content), content);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.value.state.flags).toEqual(two.value.state.flags);
    expect(decoded.value.state.asteroids.find((a) => a.id === seamId(SHOAL))).toEqual(two.value.state.asteroids.find((a) => a.id === seamId(SHOAL)));
  });
});

describe('the HUD, the scanner and the news', () => {
  const node = nodesAt(T).find((n) => n.born === T)!;

  it('tags the Arcshell bar in a node, under a lone ring, with the next node, and not at all elsewhere', () => {
    expect(chordTag(content, pilotAt(node.x, node.y))).toEqual({ kind: 'node', text: 'RECHARGE x3' });
    const ring = ringPoint(T);
    expect(chordTag(content, pilotAt(ring.x, ring.y))).toEqual({ kind: 'ring', text: 'RECHARGE ON HOLD' });
    const near = chordTag(content, pilotAt(fork().x + 100, fork().y, T + 5));
    expect(near?.kind).toBe('next');
    expect(near?.text).toMatch(/^NODE \d+(\.5)?S$/);
    expect(chordTag(content, pilotAt(-1800, -2600))).toBeNull();
    expect(chordTag(content, { ...pilotAt(node.x, node.y), dockedAt: 'station.x' })).toBeNull();
    expect(chordSeconds(1)).toBe('0.5S');
    expect(chordSeconds(30)).toBe('1S');
    expect(chordSeconds(45)).toBe('1.5S');
    for (const w of Object.values(CHORD_WORDS)) expect(w).not.toMatch(/—/);
  });

  it('reads a bell: its beat, measured, the pitch it cannot read, and the standing node once both are struck', () => {
    const s = pilotAt(0, 0);
    expect(bellReadout(content, s, 'landmark.tuning-fork')).toEqual(['BEAT 4S', 'PITCH: OFF SCALE']);
    expect(bellReadout(content, s, 'landmark.overtone')).toEqual(['BEAT 3.5S', 'PITCH: OFF SCALE']);
    const both = { ...s, flags: { ...s.flags, [struckFlag('landmark.tuning-fork')]: true, [struckFlag('landmark.overtone')]: true } } as GameState;
    expect(bellReadout(content, both, 'landmark.tuning-fork')).toEqual(['BEAT 2:1', 'PITCH: OFF SCALE', 'STANDING NODE: SEAM']);
    expect(bellReadout(content, s, 'landmark.clearwater')).toBeNull();
  });

  it('offers STRIKE on a bell not yet struck, greyed with the reason when it cannot land', () => {
    const f = fork();
    const ready = { ...pilotAt(f.x, f.y + 120), ship: { ...pilotAt(f.x, f.y + 120).ship, heading: 0 } };
    expect(strikeAction(content, ready, f.landmark.id)).toEqual({ kind: 'strike', label: 'STRIKE', enabled: true, reason: 'One shot: it answers at half the beat' });
    expect(strikeAction(content, pilotAt(f.x, f.y + 2000), f.landmark.id)).toMatchObject({ enabled: false, reason: 'Out of range: fly closer' });
    expect(strikeAction(content, { ...ready, flags: { ...ready.flags, [struckFlag(f.landmark.id)]: true } }, f.landmark.id)).toBeNull();
    expect(strikeAction(content, ready, 'landmark.clearwater')).toBeNull();
  });

  it('PIP says the first node and the seam; a strike is a plain toast', () => {
    const news = new EventNews(content);
    const s = pilotAt(0, 0);
    const out = news.read(s, [
      { type: 'ChordNodeEntered', first: true },
      { type: 'ChordNodeEntered', first: false },
      { type: 'BellStruck', landmark: 'landmark.tuning-fork', x: 0, y: 0 },
      { type: 'StandingNode', sector: SHOAL, x: 0, y: 0 },
      { type: 'SeamShown', asteroid: seamId(SHOAL), x: 0, y: 0 },
    ], false);
    expect(out.map((n) => [n.text, n.pip === true, n.short])).toEqual([
      ['PIP: Node. Arcshell recharge 300%, heat bleeding off. Nodes hold about two seconds. The Quor call this a chord. I log it as 300%.', true, CHORD_NEWS.firstNodeShort],
      [CHORD_NEWS.struck, false, 'Bell struck'],
      ['PIP: Both bells answering. Their rings cross on one fixed point, and there is a HUMSTONE seam on it. It was not on the chart a minute ago. I have updated the chart.', true, CHORD_NEWS.seamShort],
    ]);
    for (const t of Object.values(CHORD_NEWS)) expect(t).not.toMatch(/—/);
  });

  function fork(): (typeof bells)[0] {
    return bells[0]!;
  }
});

describe('the field in content', () => {
  it('rejects a field that is not Quor, has no beat, or an unreadable reach', () => {
    const bad = (field: unknown): boolean => {
      const raw = rawContent();
      const sector = (raw.sectors as { sectors: { id: string; landmarks: Record<string, unknown>[] }[] }).sectors.find((x) => x.id === SHOAL)!;
      sector.landmarks.find((l) => l['id'] === 'landmark.tuning-fork')!['alienField'] = field;
      try {
        loadContent(raw);
        return false;
      } catch {
        return true;
      }
    };
    expect(bad({ people: 'quor', beatSeconds: 4, phase: 0, reach: 300 })).toBe(false);
    expect(bad(null)).toBe(false);
    expect(bad({ people: 'eidu', beatSeconds: 4, phase: 0, reach: 300 })).toBe(true);
    expect(bad({ people: 'quor', beatSeconds: 0, phase: 0, reach: 300 })).toBe(true);
    expect(bad({ people: 'quor', beatSeconds: 4, phase: 1.5, reach: 300 })).toBe(true);
    expect(bad({ people: 'quor', beatSeconds: 4, phase: 0, reach: 10 })).toBe(true);
    expect(bad({ people: 'quor', beatSeconds: Number.NaN, phase: 0, reach: 300 })).toBe(true);
    expect(bad({ people: 'quor', beatSeconds: 4, phase: 0, reach: 300, extra: 1 })).toBe(true);
  });

  it('every sector with Quor bells has them close enough for their rings to cross', () => {
    for (const sector of content.sectors.values()) {
      const quor = bellsIn(sector);
      if (quor.length === 0) continue;
      expect(quor.length, sector.id).toBeGreaterThanOrEqual(2);
      for (const a of quor) {
        const nearest = Math.min(...quor.filter((b) => b !== a).map((b) => planeDistance(a.x - b.x, a.y - b.y)));
        expect(nearest, `${sector.id} ${a.landmark.id}`).toBeLessThan(a.field.reach + quor.find((b) => planeDistance(a.x - b.x, a.y - b.y) === nearest)!.field.reach);
      }
    }
  });
});
