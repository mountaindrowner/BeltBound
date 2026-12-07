import { SIM_HZ } from './clock.ts';
import type { Content, SectorDef } from './content-types.ts';
import { beatTicks, FIELD_TILT, fieldsOf, inField, planeDistance, sinceBeat, type PlacedField } from './alien-field.ts';
import type { GameEvent, GameState } from './state.ts';

/**
 * The Quor chord field (M7-ALIEN-01; docs/design/magitech/alien-magic/v2/README.md, "Quor: the answer"). The first
 * alien magic that does something in play, built on the shared alien field helper (src/domain/alien-field.ts).
 *
 * Each Quor bell sweeps rings outward on its own beat. A ring leaves the bell at `ringStart`, grows at `ringSpeed` and
 * is gone at the bell's reach. Every two seconds (`nodeEveryTicks`) light is left wherever a ring of one bell crosses a
 * ring of another: a **node**, which holds for `nodeHoldTicks` (2 s) where it was laid down. So:
 *
 * - **in a node** the Arcshell recharges three times as fast and keeps recharging under fire (its rate times
 *   `rechargeTimes`, no wait after a hit) and Heat bleeds off (`heatBleedPerSecond` on top of the ship's own cooling);
 * - **a lone ring crossing you** outside a node holds the Arcshell's recharge while it passes (it tunes the Arcshell
 *   to its own pitch): the cost of standing in the field without reading it;
 * - a bell **struck** (src/domain/chord-bells.ts) answers at half the beat (`struckBeatTimes`) with bigger rings
 *   (`struckReachPermille`), and when every bell of a sector is struck their answers meet over one fixed point between
 *   them, the **standing node**, where a humstone seam shows. The standing node marks the seam; it does not recharge.
 *
 * Pure: rings are a function of the tick, nodes are geometry, and the struck bells are flags (`chord.struck.<id>`,
 * cleared when the ship leaves the sector). No save field, nothing random, nothing from frame time. The functions that
 * the renderer calls every frame fill caller-owned buffers (`nodesInto`) and allocate nothing.
 */

export const CHORD = {
  /** A ring leaves the bell this far out (plane units) and grows this fast (units a second). */
  ringStart: 14,
  ringSpeed: 60,
  /**
   * Light is left where rings cross once every this many ticks, and holds this long: one set of nodes at a time, each
   * lit for 2 s (playtest: laid every second, two sets overlapped and a pilot riding them sat in a node 40% of a fight).
   */
  nodeEveryTicks: 2 * SIM_HZ,
  nodeHoldTicks: 2 * SIM_HZ,
  /** Inside a node: within this many plane units of its centre. */
  nodeRadius: 26,
  /** A ring is passing over the ship while the ship is within this many plane units of it. */
  ringBand: 8,
  /** In a node: the Arcshell's recharge rate times this, with no wait after a hit (`nodeRecharge`). */
  rechargeTimes: 3,
  /** In a node: Heat lost per second on top of the ship's own cooling. */
  heatBleedPerSecond: 12,
  /** A struck bell answers at half the beat (its beat times this) with rings reaching this per mille of its reach. */
  struckBeatTimes: 2,
  struckReachPermille: 1400,
  /** At most this many nodes are reported at once (the renderer's pool and the HUD's search). */
  maxNodes: 48,
} as const;

/** The flag that marks a bell struck this visit. */
export const struckFlag = (landmark: string): string => `chord.struck.${landmark}`;
/** The flag set the first time the ship sits in a node (PIP says his line once). */
export const NODE_MET_FLAG = 'chord.node-met';

/** The Quor bells of a sector (landmarks with a Quor field). */
export function bellsIn(sector: SectorDef): readonly PlacedField[] {
  return fieldsOf(sector, 'quor');
}

export function isStruck(flags: Readonly<Record<string, true>>, bell: PlacedField): boolean {
  return flags[struckFlag(bell.landmark.id)] === true;
}

/** A bell's beat in ticks: half the beat (twice as long) once struck. */
export function bellBeat(bell: PlacedField, struck: boolean): number {
  return beatTicks(bell.field.beatSeconds) * (struck ? CHORD.struckBeatTimes : 1);
}

/** Where in its beat a bell starts (ticks). */
export function bellOffset(bell: PlacedField): number {
  return Math.round(bell.field.phase * beatTicks(bell.field.beatSeconds));
}

/** How far a bell's rings reach (plane units): further once struck. */
export function bellReach(bell: PlacedField, struck: boolean): number {
  return struck ? Math.round((bell.field.reach * CHORD.struckReachPermille) / 1000) : bell.field.reach;
}

/** Ticks a ring lives, from the bell to its reach. */
export function ringLife(bell: PlacedField, struck: boolean): number {
  return Math.ceil(((bellReach(bell, struck) - CHORD.ringStart) / CHORD.ringSpeed) * SIM_HZ);
}

/** How many of a bell's rings can be out at once. */
export function ringsOut(bell: PlacedField, struck: boolean): number {
  return Math.floor(ringLife(bell, struck) / bellBeat(bell, struck)) + 1;
}

/** The radius (plane units) of a bell's k-th newest ring at `tick` (k = 0 the newest), or -1 when that ring is gone. */
export function ringRadius(bell: PlacedField, struck: boolean, tick: number, k: number): number {
  const beat = bellBeat(bell, struck);
  const since = sinceBeat(tick, beat, bellOffset(bell));
  const age = since + k * beat;
  if (age > ringLife(bell, struck)) return -1;
  return CHORD.ringStart + (CHORD.ringSpeed * age) / SIM_HZ;
}

/**
 * Where two rings cross, in world units: the two crossings of circles round (ax, ay) and (bx, by) in the tilted plane.
 * Writes up to two points (x, y) at `out[at..]` and returns how many.
 */
export function crossings(ax: number, ay: number, ra: number, bx: number, by: number, rb: number, out: Float64Array, at: number): number {
  const py = ay / FIELD_TILT;
  const qy = by / FIELD_TILT;
  const dx = bx - ax;
  const dy = qy - py;
  const d = Math.hypot(dx, dy);
  if (d === 0 || d > ra + rb || d < Math.abs(ra - rb)) return 0;
  const a = (ra * ra - rb * rb + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, ra * ra - a * a));
  const mx = ax + (a * dx) / d;
  const my = py + (a * dy) / d;
  const ox = (-dy * h) / d;
  const oy = (dx * h) / d;
  if (at + 4 > out.length) return 0;
  out[at] = mx + ox;
  out[at + 1] = (my + oy) * FIELD_TILT;
  if (h === 0) return 1;
  out[at + 2] = mx - ox;
  out[at + 3] = (my - oy) * FIELD_TILT;
  return 2;
}

/** Scratch for crossings (two points of x, y). Module-level, only ever written and read inside one call. */
const pair = new Float64Array(4);

/**
 * Every node alive at `tick` in a sector's chord field, written to `out` as (x, y, bornTick) triples, oldest first;
 * returns how many. `struck(i)` says whether bell i of `bells` is struck. At most `out.length / 3` (and `maxNodes`).
 * Allocates nothing.
 */
export function nodesInto(bells: readonly PlacedField[], struck: (i: number) => boolean, tick: number, out: Float64Array): number {
  let n = 0;
  const cap = Math.min(CHORD.maxNodes, Math.floor(out.length / 3));
  if (bells.length < 2) return 0;
  const every = CHORD.nodeEveryTicks;
  const newest = Math.floor(tick / every);
  const oldest = Math.floor((tick - CHORD.nodeHoldTicks) / every) + 1;
  for (let m = oldest; m <= newest; m++) {
    const born = m * every;
    for (let i = 0; i < bells.length; i++) {
      const a = bells[i]!;
      const sa = struck(i);
      const ka = ringsOut(a, sa);
      for (let j = i + 1; j < bells.length; j++) {
        const b = bells[j]!;
        const sb = struck(j);
        const kb = ringsOut(b, sb);
        for (let p = 0; p < ka; p++) {
          const ra = ringRadius(a, sa, born, p);
          if (ra < 0) continue;
          for (let q = 0; q < kb; q++) {
            const rb = ringRadius(b, sb, born, q);
            if (rb < 0) continue;
            const c = crossings(a.x, a.y, ra, b.x, b.y, rb, pair, 0);
            for (let k = 0; k < c && n < cap; k++) {
              out[n * 3] = pair[k * 2]!;
              out[n * 3 + 1] = pair[k * 2 + 1]!;
              out[n * 3 + 2] = born;
              n++;
            }
          }
        }
      }
    }
  }
  return n;
}

/** The standing node of a sector (every bell struck, at least two): the bells' centre, where their answers meet. Else null. */
export function standingNode(sector: SectorDef, flags: Readonly<Record<string, true>>): { readonly x: number; readonly y: number } | null {
  const bells = bellsIn(sector);
  if (bells.length < 2 || !bells.every((b) => isStruck(flags, b))) return null;
  return standingPoint(bells);
}

/** Where a sector's bells' answers meet: the centre of the bells. */
export function standingPoint(bells: readonly PlacedField[]): { readonly x: number; readonly y: number } {
  let x = 0;
  let y = 0;
  for (const b of bells) {
    x += b.x;
    y += b.y;
  }
  return { x: Math.round(x / bells.length), y: Math.round(y / bells.length) };
}

/** What the chord field is doing to a ship at (x, y): sitting in a node, a lone ring passing over it, or nothing. */
export type ChordTouch = 'node' | 'ring' | null;

const scratch = new Float64Array(CHORD.maxNodes * 3);

/** The chord field's touch on a point at `tick`, for the bells of `sector` with the struck flags in `flags`. */
export function touchAt(sector: SectorDef, flags: Readonly<Record<string, true>>, tick: number, x: number, y: number): ChordTouch {
  const bells = bellsIn(sector);
  if (bells.length === 0) return null;
  let near = false;
  for (const b of bells) if (inField(b, x, y, bellReach(b, isStruck(flags, b)) + CHORD.nodeRadius)) near = true;
  if (!near) return null;
  const n = nodesInto(bells, (i) => isStruck(flags, bells[i]!), tick, scratch);
  for (let i = 0; i < n; i++) if (planeDistance(x - scratch[i * 3]!, y - scratch[i * 3 + 1]!) <= CHORD.nodeRadius) return 'node';
  for (const b of bells) {
    const struck = isStruck(flags, b);
    const d = planeDistance(x - b.x, y - b.y);
    for (let k = 0; k < ringsOut(b, struck); k++) {
      const r = ringRadius(b, struck, tick, k);
      if (r >= 0 && Math.abs(d - r) <= CHORD.ringBand) return 'ring';
    }
  }
  return null;
}

/** The chord field's touch on the player's ship now (none while docked). */
export function chordTouch(content: Content, state: Pick<GameState, 'sectorId' | 'flags' | 'tick' | 'ship' | 'dockedAt'>): ChordTouch {
  if (state.dockedAt !== null) return null;
  const sector = content.sectors.get(state.sectorId);
  if (!sector) return null;
  return touchAt(sector, state.flags, state.tick, state.ship.x, state.ship.y);
}

/**
 * The Arcshell's recharge in a node: the rate times `rechargeTimes`, and no wait after a hit (the node feeds it through
 * fire). Tuned in the playtest (tools/balance/chord.ts): with the usual wait kept, or even cut to a sixth, a node did
 * nothing while two raiders kept hitting, and riding the nodes only cost firing time.
 */
export function nodeRecharge(ratePermille: number): { readonly ratePermille: number; readonly delayTicks: number } {
  return { ratePermille: ratePermille * CHORD.rechargeTimes, delayTicks: 0 };
}

/** Heat (milli-points) a node bleeds off in one tick. */
export const nodeBleedPerTick = (): number => Math.floor((CHORD.heatBleedPerSecond * 1000) / SIM_HZ);

/**
 * The next node the instruments chart: of the nodes laid down after `tick` and within `aheadTicks`, the one nearest
 * (x, y), with how many ticks until it forms. Null outside a chord field or with none coming. The scanner readout and
 * the HUD bracket share it.
 */
export function nextNode(sector: SectorDef, flags: Readonly<Record<string, true>>, tick: number, x: number, y: number, aheadTicks = 3 * SIM_HZ): { readonly x: number; readonly y: number; readonly inTicks: number } | null {
  const bells = bellsIn(sector);
  if (bells.length < 2) return null;
  let near = false;
  for (const b of bells) if (inField(b, x, y, bellReach(b, isStruck(flags, b)) + 120)) near = true;
  if (!near) return null;
  const every = CHORD.nodeEveryTicks;
  let best: { x: number; y: number; inTicks: number } | null = null;
  let bestD = Infinity;
  for (let born = (Math.floor(tick / every) + 1) * every; born <= tick + aheadTicks; born += every) {
    // Nodes laid down at `born` are the newest ones alive then.
    const n = nodesInto(bells, (i) => isStruck(flags, bells[i]!), born, scratch);
    for (let i = 0; i < n; i++) {
      if (scratch[i * 3 + 2] !== born) continue;
      const d = planeDistance(x - scratch[i * 3]!, y - scratch[i * 3 + 1]!);
      if (d < bestD) {
        bestD = d;
        best = { x: Math.round(scratch[i * 3]!), y: Math.round(scratch[i * 3 + 1]!), inTicks: born - tick };
      }
    }
    if (best !== null) break;
  }
  return best;
}

/**
 * One tick of the chord field's news (after combat, so the touch is the one combat just applied): `ChordNodeEntered`
 * as the ship comes into a node, `first` the first time ever (the flag `chord.node-met` remembers it).
 */
export function stepChord(content: Content, before: GameState, state: GameState, events: GameEvent[]): GameState {
  if (state.dockedAt !== null || before.sectorId !== state.sectorId) return state;
  const now = chordTouch(content, state);
  if (now !== 'node' || chordTouch(content, before) === 'node') return state;
  const first = state.flags[NODE_MET_FLAG] !== true;
  events.push({ type: 'ChordNodeEntered', first });
  return first ? { ...state, flags: { ...state.flags, [NODE_MET_FLAG]: true } } : state;
}
