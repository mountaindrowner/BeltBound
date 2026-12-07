import { SIM_HZ } from './clock.ts';
import type { AlienFieldDef, LandmarkDef, SectorDef } from './content-types.ts';

/**
 * Alien fields (M7-ALIEN-01; docs/design/magitech/alien-magic/v2/README.md, "the first slice": "an alien field helper
 * (a zone round a landmark that switches an effect on), which most of the others reuse"). The shared, people-neutral
 * part: which landmarks of a sector carry a field, whether a point lies in one, distances in the field's plane, and the
 * beat clock every field keeps. Each people's own rule lives in its own module (the Quor chord field:
 * src/domain/chord.ts).
 *
 * Pure and deterministic: everything follows from content and the sim tick. No state of its own, nothing random, no
 * clock but the tick, so a field reads the same in every replay and every save.
 *
 * **The tilted plane.** Alien fields are drawn as flat shells seen at a slant (art/style/depth-and-shapes.md §2: a
 * ring seen tilted is an ellipse, its far half behind). The rule uses the same ellipse the player sees, so a node is
 * where it looks to be: a field's "distance" is measured in its plane, with the screen's up-down squashed by
 * `FIELD_TILT` (a ring of radius r spans 2r across and 2r * FIELD_TILT up and down).
 */

/** The squash of a field's plane, up and down on screen (a circle seen tilted to an ellipse of this height share). */
export const FIELD_TILT = 0.62;

/** A landmark with a field, as the field's rules want it. */
export interface PlacedField {
  readonly landmark: LandmarkDef;
  readonly field: AlienFieldDef;
  readonly x: number;
  readonly y: number;
}

/** Distance from (dx, dy) to the origin in a field's tilted plane. */
export function planeDistance(dx: number, dy: number): number {
  return Math.hypot(dx, dy / FIELD_TILT);
}

const placed = new WeakMap<SectorDef, readonly PlacedField[]>();

/** Every landmark of a sector that carries a field, in content order (memoised per sector; content never changes). */
export function fieldsIn(sector: SectorDef): readonly PlacedField[] {
  let out = placed.get(sector);
  if (out === undefined) {
    out = sector.landmarks.filter((l) => l.alienField !== null).map((l) => ({ landmark: l, field: l.alienField!, x: l.x, y: l.y }));
    placed.set(sector, out);
  }
  return out;
}

/** Fields of one people in a sector. */
export function fieldsOf(sector: SectorDef, people: AlienFieldDef['people']): readonly PlacedField[] {
  return fieldsIn(sector).filter((f) => f.field.people === people);
}

/** Whether (x, y) lies inside a field's zone (its reach, in the plane). */
export function inField(f: PlacedField, x: number, y: number, reach = f.field.reach): boolean {
  return planeDistance(x - f.x, y - f.y) <= reach;
}

/** The first field of a sector whose zone holds (x, y), or null. Fields switch on only in range, so most of the game never pays for them. */
export function fieldAt(sector: SectorDef, x: number, y: number): PlacedField | null {
  for (const f of fieldsIn(sector)) if (inField(f, x, y)) return f;
  return null;
}

/** A field's beat in ticks (at least one). */
export function beatTicks(beatSeconds: number): number {
  return Math.max(1, Math.round(beatSeconds * SIM_HZ));
}

/**
 * The beat clock: the last beat at or before `tick` (an integer, negative before the field's first beat) and the
 * ticks since it. A beat falls on every tick where `(tick - offset)` is a whole number of beats.
 */
export function lastBeat(tick: number, beat: number, offset: number): { readonly index: number; readonly since: number } {
  const t = tick - offset;
  const index = Math.floor(t / beat);
  return { index, since: t - index * beat };
}

/** `lastBeat(...).index` without the object (for per-frame callers). */
export function beatIndex(tick: number, beat: number, offset: number): number {
  return Math.floor((tick - offset) / beat);
}

/** `lastBeat(...).since` without the object (for per-frame callers). */
export function sinceBeat(tick: number, beat: number, offset: number): number {
  const t = tick - offset;
  return t - Math.floor(t / beat) * beat;
}
